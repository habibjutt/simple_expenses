import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { isStoreSubscriptionLive } from "@/lib/subscription";
import {
  isRevenueCatTestEvent,
  isSandboxTester,
  resolveStorePlanTier,
} from "@/lib/revenuecat-config";

// RevenueCat webhook event types
// https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields
type RevenueCatEventType =
  | "INITIAL_PURCHASE"
  | "RENEWAL"
  | "CANCELLATION"
  | "UNCANCELLATION"
  | "EXPIRATION"
  | "PRODUCT_CHANGE"
  | "BILLING_ISSUE"
  | "BILLING_ISSUE_DETECTED"
  | "SUBSCRIBER_ALIAS"
  | "TRANSFER"
  | "NON_RENEWING_PURCHASE"
  | "SUBSCRIPTION_PAUSED"
  | "SUBSCRIPTION_EXTENDED"
  | "TEST";

interface RevenueCatEvent {
  type: RevenueCatEventType;
  app_user_id: string;
  original_app_user_id: string;
  product_id: string;
  /** PRODUCT_CHANGE: the product the user moved to (product_id is the old one). */
  new_product_id?: string;
  entitlement_ids: string[] | null;
  period_type: "TRIAL" | "INTRO" | "NORMAL";
  purchased_at_ms: number;
  expiration_at_ms: number | null;
  store:
    | "APP_STORE"
    | "MAC_APP_STORE"
    | "PLAY_STORE"
    | "AMAZON"
    | "STRIPE"
    | "PROMOTIONAL"
    | "RC_BILLING"
    | "TEST_STORE";
  grace_period_expiration_at_ms?: number | null;
  aliases?: string[];
  transferred_from?: string[];
  transferred_to?: string[];
  environment: "SANDBOX" | "PRODUCTION";
  is_family_share?: boolean;
  currency?: string;
  price_in_purchased_currency?: number;
  cancel_reason?:
    | "UNSUBSCRIBE"
    | "BILLING_ERROR"
    | "DEVELOPER_INITIATED"
    | "PRICE_INCREASE"
    | "CUSTOMER_SUPPORT"
    | "UNKNOWN";
}

interface RevenueCatWebhookPayload {
  api_version: string;
  event: RevenueCatEvent;
}

/**
 * The provider a store event belongs to. Only the App Store and Google Play are
 * sold; every other store (Stripe has its own webhook) maps to null and the
 * event is ignored.
 */
function resolveProvider(store: string | undefined): "apple" | "google" | null {
  switch (store) {
    case "APP_STORE":
    case "MAC_APP_STORE":
      return "apple";
    case "PLAY_STORE":
      return "google";
    case "TEST_STORE":
      // RevenueCat's Test Store has no real store behind it. It is recorded
      // as an App Store subscription so the usual store rules apply; only
      // sandbox testers ever get here (see isSandboxTester).
      return "apple";
    default:
      return null;
  }
}

function isStore(provider: string | null): boolean {
  return provider === "apple" || provider === "google";
}

async function downgradeStoreUser(userId: string, periodEnd: Date | null) {
  await db.user.update({
    where: { id: userId },
    data: {
      subscriptionStatus: "canceled",
      planTier: "free",
      subscriptionProvider: null,
      subscriptionCancelAtPeriodEnd: false,
      ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
    },
  });
}

const ok = () => NextResponse.json({ received: true });
const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function stringList(v: unknown): string[] {
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];
}

/** A finite number of milliseconds as a Date, null when absent, undefined when invalid. */
function parseMs(v: unknown): Date | null | undefined {
  if (v === undefined || v === null) return null;
  if (typeof v !== "number" || !Number.isFinite(v)) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

const isAnonymous = (id: string) => id.startsWith("$RCAnonymousID");

const SELECT = {
  id: true,
  email: true,
  role: true,
  subscriptionProvider: true,
  subscriptionStatus: true,
  stripeSubscriptionId: true,
  planTier: true,
  trialEndsAt: true,
  currentPeriodEnd: true,
  subscriptionCancelAtPeriodEnd: true,
} as const;

type SubUser = {
  subscriptionProvider: string | null;
  subscriptionStatus: string | null;
  stripeSubscriptionId: string | null;
};

/** A Stripe subscription that is still running and not replaced by a store one. */
function hasLiveStripe(user: SubUser): boolean {
  return (
    !isStore(user.subscriptionProvider) &&
    !!user.stripeSubscriptionId &&
    (user.subscriptionStatus === "active" ||
      user.subscriptionStatus === "trialing" ||
      user.subscriptionStatus === "past_due")
  );
}

async function auditDoubleSubscription(
  userId: string,
  event: RevenueCatEvent,
  note: string,
) {
  try {
    await db.audit_log.create({
      data: {
        userId,
        action: "billing.double_subscription",
        entityType: "subscription",
        entityId: event.product_id ?? null,
        metadata: {
          note,
          store: event.store ?? null,
          productId: event.product_id ?? null,
          eventType: event.type,
        },
      },
    });
  } catch (err) {
    console.error("RevenueCat webhook: audit log failed:", err);
  }
}

/** The first of the ids that belongs to a real user. */
async function findRealUser(ids: string[]) {
  const real = ids.filter((id) => id && !isAnonymous(id));
  for (const id of real) {
    const user = await db.user.findUnique({ where: { id }, select: SELECT });
    if (user) return user;
  }
  return null;
}

/** True when the user has a subscription of their own that is still running. */
function hasLiveSubscription(user: {
  subscriptionProvider: string | null;
  subscriptionStatus: string | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: Date | null;
}): boolean {
  if (isStore(user.subscriptionProvider)) return isStoreSubscriptionLive(user);
  return hasLiveStripe(user);
}

async function handleTransfer(event: RevenueCatEvent) {
  const fromIds = stringList(event.transferred_from).filter(
    (id) => !isAnonymous(id),
  );
  const toUser = await findRealUser([
    ...stringList(event.transferred_to),
    event.app_user_id,
    event.original_app_user_id,
    ...stringList(event.aliases),
  ]);
  if (!toUser) {
    console.warn(
      "RevenueCat webhook: TRANSFER without a real destination user",
    );
    return;
  }

  for (const fromId of fromIds) {
    if (fromId === toUser.id) continue;
    await db.$transaction(async (tx) => {
      // Lock both rows in a fixed order so opposite transfers (P to Q and Q
      // to P) racing each other run one after the other, not interleaved.
      const ids = [fromId, toUser.id].sort();
      await tx.$queryRaw`SELECT id FROM "user" WHERE id IN (${ids[0]}, ${ids[1]}) ORDER BY id FOR UPDATE`;

      const from = await tx.user.findUnique({
        where: { id: fromId },
        select: SELECT,
      });
      const to = await tx.user.findUnique({
        where: { id: toUser.id },
        select: SELECT,
      });
      if (!from || !to || !isStore(from.subscriptionProvider)) return;

      const audit = (userId: string, action: string, note: string) =>
        tx.audit_log.create({
          data: {
            userId,
            action,
            entityType: "subscription",
            metadata: {
              note,
              from: from.id,
              to: to.id,
              store: event.store ?? null,
              productId: event.product_id ?? null,
            },
          },
        });

      if (!isStoreSubscriptionLive(from)) {
        // Nothing worth moving: the source subscription already ran out
        await audit(
          from.id,
          "billing.transfer_skipped",
          `lapsed store subscription not transferred to ${to.id}`,
        );
        return;
      }
      if (hasLiveSubscription(to)) {
        // Both sides have a subscription: leave both for support to resolve
        const note = `transfer from ${from.id} to ${to.id} not applied: destination already has a live subscription`;
        await audit(from.id, "billing.transfer_conflict", note);
        await audit(to.id, "billing.transfer_conflict", note);
        return;
      }

      await tx.user.update({
        where: { id: to.id },
        data: {
          planTier: from.planTier,
          subscriptionStatus: from.subscriptionStatus,
          subscriptionProvider: from.subscriptionProvider,
          currentPeriodEnd: from.currentPeriodEnd,
          trialEndsAt: from.trialEndsAt,
          subscriptionCancelAtPeriodEnd: from.subscriptionCancelAtPeriodEnd,
        },
      });
      await tx.user.update({
        where: { id: from.id },
        data: {
          subscriptionStatus: "canceled",
          planTier: "free",
          subscriptionProvider: null,
          subscriptionCancelAtPeriodEnd: false,
        },
      });
      await audit(
        from.id,
        "billing.subscription_transferred",
        `store subscription transferred to ${to.id}`,
      );
      await audit(
        to.id,
        "billing.subscription_transferred",
        `store subscription transferred from ${from.id}`,
      );
    });
  }
}

export async function POST(req: NextRequest) {
  // Verify webhook authorization
  const authHeader = req.headers.get("authorization");
  const expectedSecret = env.REVENUECAT_WEBHOOK_SECRET;

  if (!expectedSecret) {
    console.error(
      "RevenueCat webhook: REVENUECAT_WEBHOOK_SECRET not configured",
    );
    return NextResponse.json(
      { error: "Webhook not configured" },
      { status: 503 },
    );
  }

  if (authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return bad("Invalid JSON body");
  }

  // Validate the shape before anything reads it
  if (!isRecord(raw) || !isRecord(raw.event))
    return bad("event must be an object");
  const e = raw.event;
  if (typeof e.type !== "string") return bad("event.type must be a string");
  if (e.type !== "TRANSFER" && typeof e.app_user_id !== "string") {
    return bad("event.app_user_id must be a string");
  }
  if (e.app_user_id !== undefined && typeof e.app_user_id !== "string") {
    return bad("event.app_user_id must be a string");
  }
  const expiresAt = parseMs(e.expiration_at_ms);
  if (expiresAt === undefined)
    return bad("event.expiration_at_ms must be a number or null");
  const graceEnd = parseMs(e.grace_period_expiration_at_ms);
  if (graceEnd === undefined) {
    return bad("event.grace_period_expiration_at_ms must be a number or null");
  }
  if (e.product_id !== undefined && typeof e.product_id !== "string") {
    return bad("event.product_id must be a string");
  }

  const event = {
    ...e,
    app_user_id: (e.app_user_id as string | undefined) ?? "",
    original_app_user_id:
      typeof e.original_app_user_id === "string" ? e.original_app_user_id : "",
    entitlement_ids: Array.isArray(e.entitlement_ids)
      ? stringList(e.entitlement_ids)
      : null,
  } as unknown as RevenueCatEvent;

  try {
    if (event.type === "TEST") {
      console.log("RevenueCat test webhook received");
      return ok();
    }
    if (event.type === "TRANSFER") {
      await handleTransfer(event);
      return ok();
    }

    // app_user_id is our user id. An anonymous or unknown id falls back to the
    // original id and the aliases of the same RevenueCat customer.
    const user = await findRealUser([
      event.app_user_id,
      event.original_app_user_id,
      ...stringList(e.aliases),
    ]);
    if (!user) {
      console.warn(`RevenueCat webhook: no user for ${event.app_user_id}`);
      return ok();
    }
    // Test Store and sandbox purchases charge nobody: only testers' plans change
    if (isRevenueCatTestEvent(event) && !isSandboxTester(user)) {
      console.warn(
        `RevenueCat webhook: ignoring ${event.type} test purchase (${event.environment}, ${event.store}) for non-tester ${user.id}`,
      );
      return ok();
    }

    const userId = user.id;
    const provider = resolveProvider(event.store);

    switch (event.type) {
      case "INITIAL_PURCHASE":
      case "RENEWAL":
      case "UNCANCELLATION":
      case "SUBSCRIPTION_EXTENDED":
      case "PRODUCT_CHANGE": {
        if (!provider) {
          console.warn(
            `RevenueCat webhook: ignoring ${event.type} from store ${event.store}`,
          );
          break;
        }
        // Never grant access without a future end: a past expiry is a late or
        // replayed event, a missing one would be permanent access.
        if (!expiresAt || expiresAt.getTime() <= Date.now()) {
          console.warn(
            `RevenueCat webhook: ignoring ${event.type}, expiry missing or past`,
          );
          break;
        }
        // First active provider wins: a live Stripe subscription is not overwritten
        if (hasLiveStripe(user)) {
          await auditDoubleSubscription(
            userId,
            event,
            "double subscription: store purchase while Stripe active",
          );
          break;
        }
        // Newest store purchase wins (iPhone to Android), but note the overlap
        if (
          isStore(user.subscriptionProvider) &&
          user.subscriptionProvider !== provider &&
          isStoreSubscriptionLive(user)
        ) {
          await auditDoubleSubscription(
            userId,
            event,
            `double subscription: ${provider} purchase while ${user.subscriptionProvider} is still active`,
          );
        }
        const isTrial = event.period_type === "TRIAL";

        await db.user.update({
          where: { id: userId },
          data: {
            // PRODUCT_CHANGE carries the old product in product_id; the new one decides the tier
            planTier: resolveStorePlanTier(
              event.entitlement_ids,
              event.type === "PRODUCT_CHANGE"
                ? (event.new_product_id ?? event.product_id)
                : event.product_id,
            ),
            subscriptionStatus: isTrial ? "trialing" : "active",
            subscriptionProvider: provider,
            currentPeriodEnd: expiresAt,
            // A store trial ends when the period does
            ...(isTrial ? { trialEndsAt: expiresAt } : {}),
            // A purchase, renewal or uncancellation means it will renew
            subscriptionCancelAtPeriodEnd: false,
          },
        });
        break;
      }

      // The events below only change a store subscription, and only one from
      // the same store. A Stripe subscriber, or one on the other store, keeps
      // what they have.
      case "CANCELLATION": {
        if (!provider || user.subscriptionProvider !== provider) break;
        if (expiresAt && expiresAt > new Date()) {
          // Still has access until expiration: keep tier and status, flag it
          await db.user.update({
            where: { id: userId },
            data: {
              currentPeriodEnd: expiresAt,
              subscriptionCancelAtPeriodEnd: true,
            },
          });
        } else {
          await downgradeStoreUser(userId, expiresAt);
        }
        break;
      }

      case "EXPIRATION":
      case "SUBSCRIPTION_PAUSED": {
        if (!provider || user.subscriptionProvider !== provider) break;
        await downgradeStoreUser(userId, null);
        break;
      }

      case "BILLING_ISSUE":
      case "BILLING_ISSUE_DETECTED": {
        if (!provider || user.subscriptionProvider !== provider) break;
        // Grace period: keep the tier (see getEffectivePlan) until EXPIRATION
        await db.user.update({
          where: { id: userId },
          data: {
            subscriptionStatus: "past_due",
            ...(graceEnd ? { currentPeriodEnd: graceEnd } : {}),
          },
        });
        break;
      }

      default:
        // NON_RENEWING_PURCHASE (not sold) and unhandled types are ignored
        break;
    }
  } catch (err) {
    console.error("RevenueCat webhook handler error:", err);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 },
    );
  }

  return ok();
}
