import "server-only";
import Stripe from "stripe";
import { db } from "@/lib/db";
import { getStripe } from "@/lib/stripe";
import { STRIPE_PRICES } from "@/lib/stripe-config";
import { STRIPE_PRICE_TO_PLAN, getPlanDisplayName } from "@/lib/plans";
import { syncStripeSubscription } from "@/lib/stripe-sync";
import { isStoreProvider, isStoreSubscriptionLive } from "@/lib/subscription";

export type PlanKey =
  | "pro-monthly"
  | "pro-yearly"
  | "premium-monthly"
  | "premium-yearly";

export const PLAN_KEYS: readonly PlanKey[] = [
  "pro-monthly",
  "pro-yearly",
  "premium-monthly",
  "premium-yearly",
];

export function isPlanKey(value: unknown): value is PlanKey {
  return typeof value === "string" && (PLAN_KEYS as readonly string[]).includes(value);
}

/**
 * A plan change that was refused. `status` is the HTTP status the v1 route
 * answers with: 400 bad plan, 402 card declined, 403 store subscriber,
 * 409 the subscription isn't in a state that can change.
 */
export class PlanChangeError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 402 | 403 | 409,
    readonly provider?: "apple" | "google",
  ) {
    super(message);
  }
}

export interface PlanChangeResult {
  planTier: "pro" | "premium";
  direction: "upgrade" | "downgrade";
  message: string;
}

function parseKey(planKey: PlanKey) {
  const [tier, interval] = planKey.split("-") as [
    "pro" | "premium",
    "monthly" | "yearly",
  ];
  return { tier, interval };
}

const TIER_RANK = { pro: 0, premium: 1 } as const;

function formatDate(d: Date) {
  return d.toLocaleDateString("en-AE", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function cardMessage(err: Stripe.errors.StripeError): string | null {
  if (err.type === "StripeCardError") {
    return `${err.message} Your plan was not changed.`;
  }
  if (
    err.type === "StripeInvalidRequestError" &&
    err.code === "subscription_payment_intent_requires_action"
  ) {
    return "Your bank needs to confirm this payment. Your plan was not changed. Update your card in Manage Billing and try again.";
  }
  return null;
}

/**
 * Moves a Stripe subscriber to another plan (Pro/Premium, monthly/yearly).
 * Upgrades and any change of interval are charged now (prorated) and fail
 * without changing anything if the charge fails; a same-interval downgrade
 * takes effect now with the unused part credited to the next invoice. Throws PlanChangeError for every refusal.
 */
export async function changeSubscriptionPlan(
  userId: string,
  planKey: PlanKey,
): Promise<PlanChangeResult> {
  const target = parseKey(planKey);
  const targetPriceId = STRIPE_PRICES[target.tier][target.interval];
  if (!targetPriceId) {
    throw new PlanChangeError("That plan is not available right now.", 400);
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      stripeSubscriptionId: true,
      subscriptionStatus: true,
      subscriptionProvider: true,
      currentPeriodEnd: true,
      planTier: true,
    },
  });
  if (!user) throw new PlanChangeError("User not found.", 409);

  const provider = user.subscriptionProvider;
  if (isStoreProvider(provider) && isStoreSubscriptionLive(user)) {
    const store = provider === "apple" ? "the App Store" : "Google Play";
    throw new PlanChangeError(
      `Your plan is managed in ${store}. Change it there.`,
      403,
      provider as "apple" | "google",
    );
  }
  if (!user.stripeSubscriptionId || !user.subscriptionStatus) {
    throw new PlanChangeError("Choose a plan to subscribe.", 409);
  }
  if (user.subscriptionStatus === "past_due") {
    throw new PlanChangeError(
      "Your last payment failed. Fix your payment first in Manage Billing.",
      409,
    );
  }
  if (
    provider !== "stripe" ||
    (user.subscriptionStatus !== "active" &&
      user.subscriptionStatus !== "trialing")
  ) {
    throw new PlanChangeError("Choose a plan to subscribe.", 409);
  }

  const stripe = getStripe();
  let sub: Stripe.Subscription;
  try {
    sub = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
  } catch (err) {
    if (err instanceof Stripe.errors.StripeError && err.statusCode === 404) {
      throw new PlanChangeError("Choose a plan to subscribe.", 409);
    }
    throw err;
  }
  if (sub.status !== "active" && sub.status !== "trialing") {
    throw new PlanChangeError(
      sub.status === "past_due"
        ? "Your last payment failed. Fix your payment first in Manage Billing."
        : "Choose a plan to subscribe.",
      409,
    );
  }
  if (sub.items.data.length !== 1) {
    throw new PlanChangeError(
      "This subscription can't be changed here. Use Manage Billing.",
      409,
    );
  }

  const item = sub.items.data[0];
  if (item.price.id === targetPriceId) {
    throw new PlanChangeError("You're already on this plan.", 409);
  }

  const currentTier =
    (STRIPE_PRICE_TO_PLAN[item.price.id] as "pro" | "premium" | undefined) ??
    (user.planTier === "premium" ? "premium" : "pro");
  const currentInterval =
    item.price.recurring?.interval === "year" ? "yearly" : "monthly";

  const isUpgrade =
    target.tier !== currentTier
      ? TIER_RANK[target.tier] > TIER_RANK[currentTier]
      : target.interval === "yearly" && currentInterval === "monthly";

  // A change of interval resets the billing cycle and invoices straight away
  // (even a tier downgrade), and a higher price is charged now: both must be
  // paid or refused, never leave the plan changed with a failed payment.
  // Only a same-interval downgrade is credited to the next invoice.
  const intervalChanges = target.interval !== currentInterval;
  const invoiceNow = isUpgrade || intervalChanges;

  let updated: Stripe.Subscription;
  try {
    updated = await stripe.subscriptions.update(sub.id, {
      items: [{ id: item.id, price: targetPriceId }],
      ...(invoiceNow
        ? {
            proration_behavior: "always_invoice" as const,
            payment_behavior: "error_if_incomplete" as const,
          }
        : { proration_behavior: "create_prorations" as const }),
    });
  } catch (err) {
    if (err instanceof Stripe.errors.StripeError) {
      const message = cardMessage(err);
      if (message) throw new PlanChangeError(message, 402);
    }
    throw err;
  }

  // Stripe has changed the plan by now. Apply it here; the
  // customer.subscription.updated webhook writes the same, so if this fails
  // the webhook heals it and the customer is still told it worked.
  let synced = false;
  try {
    synced = await syncStripeSubscription(updated, userId);
  } catch (err) {
    console.error("Plan change: could not save the new plan", err);
  }

  const newTier = target.tier;
  await db.audit_log.create({
    data: {
      userId,
      action: synced ? "billing.plan_changed" : "billing.plan_changed_sync_failed",
      entityType: "subscription",
      entityId: sub.id,
      metadata: {
        direction: isUpgrade ? "upgrade" : "downgrade",
        fromPriceId: item.price.id,
        toPriceId: targetPriceId,
        fromTier: currentTier,
        toTier: newTier,
        fromInterval: currentInterval,
        toInterval: target.interval,
        synced,
      },
    },
  }).catch((err) => console.error("Plan change: audit log failed", err));

  const name = getPlanDisplayName(newTier);
  const intervalWord = target.interval === "yearly" ? "yearly" : "monthly";
  let message: string;
  if (updated.status === "trialing") {
    message = `You're now on ${name} (${intervalWord}). Billing starts when your trial ends.`;
  } else if (isUpgrade) {
    message = `You're now on ${name} (${intervalWord}). The prorated difference was charged.`;
  } else if (intervalChanges) {
    message = `You're now on ${name} (${intervalWord}). Your new billing cycle started today and the unused part of your old plan was applied to the first invoice.`;
  } else {
    message = `You're now on ${name} (${intervalWord}). The unused part of your old plan is credited to your next invoice.`;
  }
  if (!synced) {
    message += " It may take a minute to show on your account.";
  }
  if (updated.cancel_at_period_end) {
    const end = (
      updated as unknown as { cancel_at?: number | null }
    ).cancel_at;
    const endDate = end
      ? new Date(end * 1000)
      : (await db.user.findUnique({
          where: { id: userId },
          select: { currentPeriodEnd: true },
        }))?.currentPeriodEnd;
    message += ` Your subscription still ends${endDate ? ` on ${formatDate(endDate)}` : " at the end of the period"}. You can resume it in Manage Billing.`;
  }

  return { planTier: newTier, direction: isUpgrade ? "upgrade" : "downgrade", message };
}
