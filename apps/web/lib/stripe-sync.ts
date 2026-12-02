import "server-only";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { STRIPE_PRICE_TO_PLAN, type EffectivePlan } from "@/lib/plans";
import { isStoreProvider, isStoreSubscriptionLive } from "@/lib/subscription";

/** Resolves the planTier from the first price item on a subscription */
export function resolvePlanTier(subscription: Stripe.Subscription): EffectivePlan {
  const priceId = subscription.items?.data?.[0]?.price?.id;
  return priceId && STRIPE_PRICE_TO_PLAN[priceId]
    ? STRIPE_PRICE_TO_PLAN[priceId]
    : "pro";
}

const LIVE = ["active", "trialing"];

/**
 * The end of the current billing period. Older API versions put it on the
 * subscription, newer ones (the one the client is pinned to) on its items.
 */
function periodEndOf(subscription: Stripe.Subscription): Date | null {
  const raw =
    (subscription as unknown as { current_period_end?: number })
      .current_period_end ?? subscription.items?.data?.[0]?.current_period_end;
  return raw ? new Date(raw * 1000) : null;
}

/**
 * Applies a Stripe subscription to its user. Shared by the Stripe webhook and
 * the in-app plan change, so both write the same thing and running them twice
 * is harmless. Returns false when it was ignored:
 * - the user has a live store subscription (first active provider wins; a
 *   Stripe subscription that went live next to it is logged for support), or
 * - the event is for a different subscription than the stored one, and isn't
 *   a live replacement for one that has ended.
 */
export async function syncStripeSubscription(
  subscription: Stripe.Subscription,
  overrideUserId?: string,
): Promise<boolean> {
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  const userId =
    overrideUserId ??
    subscription.metadata?.userId ??
    (
      await db.user.findFirst({
        where: { stripeCustomerId: customerId },
        select: { id: true },
      })
    )?.id;

  if (!userId) return false;

  const existing = await db.user.findUnique({
    where: { id: userId },
    select: {
      subscriptionProvider: true,
      subscriptionStatus: true,
      stripeSubscriptionId: true,
      currentPeriodEnd: true,
    },
  });

  // A live App Store / Google Play subscription owns the account
  if (
    existing &&
    isStoreProvider(existing.subscriptionProvider) &&
    isStoreSubscriptionLive(existing)
  ) {
    if (LIVE.includes(subscription.status)) {
      await db.audit_log.create({
        data: {
          userId,
          action: "billing.double_subscription",
          entityType: "subscription",
          entityId: subscription.id,
          metadata: {
            note: "double subscription: Stripe subscription while a store subscription is active",
            store: existing.subscriptionProvider,
            stripeSubscriptionId: subscription.id,
            eventStatus: subscription.status,
          },
        },
      });
    }
    return false;
  }

  // A different subscription than the stored one only applies as a live
  // replacement for one that is no longer running
  const storedId = existing?.stripeSubscriptionId ?? null;
  if (storedId && storedId !== subscription.id) {
    const storedLive = LIVE.includes(existing?.subscriptionStatus ?? "");
    if (!LIVE.includes(subscription.status) || storedLive) return false;
  }

  const trialEnd = subscription.trial_end
    ? new Date(subscription.trial_end * 1000)
    : null;

  await db.user.update({
    where: { id: userId },
    data: {
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      subscriptionProvider: "stripe",
      currentPeriodEnd: periodEndOf(subscription),
      planTier: resolvePlanTier(subscription),
      subscriptionCancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,
      ...(trialEnd ? { trialEndsAt: trialEnd } : {}),
    },
  });
  return true;
}
