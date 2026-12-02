import { db } from "@/lib/db";
import { TRIAL_DAYS } from "@/lib/stripe-config";
import {
  type EffectivePlan,
  type PlanLimits,
  getPlanLimits,
} from "@/lib/plans";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "expired";

export interface SubscriptionInfo {
  status: SubscriptionStatus;
  isActive: boolean;
  hasStripeSubscription: boolean;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  daysLeftInTrial: number | null;
  provider: string | null;
  /** The plan the subscription is for ("free" when there is none). */
  planTier: string;
  /** Store subscription cancelled but still running until currentPeriodEnd. */
  cancelAtPeriodEnd: boolean;
}

/** True for the App Store and Google Play, the providers RevenueCat reports. */
export function isStoreProvider(provider: string | null | undefined): boolean {
  return provider === "apple" || provider === "google";
}

/** The message shown when a user who already pays tries to start a checkout. */
export function alreadySubscribedMessage(
  provider: "apple" | "google" | "stripe",
): string {
  switch (provider) {
    case "apple":
      return "You already have an active subscription through the App Store. Manage it there.";
    case "google":
      return "You already have an active subscription through Google Play. Manage it there.";
    default:
      return "You already have an active subscription. Manage it from the billing page.";
  }
}

const STORE_END_GRACE_MS = 2 * 86_400_000;
const STORE_BILLING_RETRY_MS = 16 * 86_400_000;

/**
 * Whether a store subscription still counts. EXPIRATION is what ends one, but
 * if that webhook is missed the period end is a safety net: active and
 * trialing stop counting 2 days after it, past_due (the store's billing retry)
 * 16 days after it.
 */
export function isStoreSubscriptionLive(
  user: {
    subscriptionStatus: string | null;
    currentPeriodEnd: Date | null;
  },
  now: Date = new Date(),
): boolean {
  const status = user.subscriptionStatus;
  if (status !== "active" && status !== "trialing" && status !== "past_due") {
    return false;
  }
  if (!user.currentPeriodEnd) return true;
  const slack = status === "past_due" ? STORE_BILLING_RETRY_MS : STORE_END_GRACE_MS;
  return now.getTime() <= user.currentPeriodEnd.getTime() + slack;
}

function daysUntil(date: Date, now: Date): number {
  return Math.max(0, Math.ceil((date.getTime() - now.getTime()) / 86_400_000));
}

/**
 * The provider of a paid subscription the user already has (active, trialing
 * or past_due, from a store or Stripe), or null. The default 14-day trial has
 * no provider and does not count.
 */
export async function getActivePaidProvider(
  userId: string,
): Promise<"apple" | "google" | "stripe" | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      stripeSubscriptionId: true,
      subscriptionStatus: true,
      subscriptionProvider: true,
      currentPeriodEnd: true,
    },
  });
  if (!user) return null;
  const live =
    user.subscriptionStatus === "active" ||
    user.subscriptionStatus === "trialing" ||
    user.subscriptionStatus === "past_due";
  if (!live) return null;
  if (isStoreProvider(user.subscriptionProvider)) {
    return isStoreSubscriptionLive(user)
      ? (user.subscriptionProvider as "apple" | "google")
      : null;
  }
  // Any user with a Stripe subscription id and a running status, whatever the
  // provider column says (fields can be mixed by an earlier store event)
  if (user.stripeSubscriptionId) return "stripe";
  return null;
}

export async function getSubscriptionInfo(
  userId: string,
): Promise<SubscriptionInfo | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      stripeCustomerId: true,
      stripeSubscriptionId: true,
      subscriptionStatus: true,
      subscriptionProvider: true,
      trialEndsAt: true,
      currentPeriodEnd: true,
      createdAt: true,
      planTier: true,
      subscriptionCancelAtPeriodEnd: true,
    },
  });

  if (!user) return null;

  const now = new Date();
  const isStoreSubscription =
    user.subscriptionProvider === "apple" || user.subscriptionProvider === "google";

  // Store subscription (Apple/Google via RevenueCat). past_due is the store's
  // billing-retry grace period: access stays until EXPIRATION arrives.
  if (isStoreSubscription && !isStoreSubscriptionLive(user, now)) {
    // The subscription ran out and the EXPIRATION webhook never arrived
    return {
      status: "expired",
      isActive: false,
      hasStripeSubscription: false,
      trialEndsAt: user.trialEndsAt,
      currentPeriodEnd: user.currentPeriodEnd,
      daysLeftInTrial: 0,
      // No longer a store subscription as far as callers are concerned: the
      // user can subscribe again. The DB row is left as it is.
      provider: null,
      planTier: "free",
      cancelAtPeriodEnd: false,
    };
  }

  if (isStoreSubscription) {
    const trialEnd = user.trialEndsAt ?? user.currentPeriodEnd;
    return {
      status: user.subscriptionStatus as SubscriptionStatus,
      isActive: true,
      hasStripeSubscription: false,
      trialEndsAt: user.subscriptionStatus === "trialing" ? trialEnd : user.trialEndsAt,
      currentPeriodEnd: user.currentPeriodEnd,
      daysLeftInTrial:
        user.subscriptionStatus === "trialing" && trialEnd
          ? daysUntil(trialEnd, now)
          : null,
      provider: user.subscriptionProvider,
      planTier: user.planTier,
      cancelAtPeriodEnd: user.subscriptionCancelAtPeriodEnd,
    };
  }

  // Active Stripe subscription
  if (
    user.stripeSubscriptionId &&
    (user.subscriptionStatus === "active" ||
      user.subscriptionStatus === "trialing")
  ) {
    return {
      status: user.subscriptionStatus as SubscriptionStatus,
      isActive: true,
      hasStripeSubscription: true,
      trialEndsAt: user.trialEndsAt,
      currentPeriodEnd: user.currentPeriodEnd,
      daysLeftInTrial:
        user.subscriptionStatus === "trialing" && user.trialEndsAt
          ? Math.max(
              0,
              Math.ceil(
                (user.trialEndsAt.getTime() - now.getTime()) / 86_400_000,
              ),
            )
          : null,
      provider: user.subscriptionProvider,
      planTier: user.planTier,
      cancelAtPeriodEnd: false,
    };
  }

  // Past due or other non-active Stripe statuses
  if (user.stripeSubscriptionId && user.subscriptionStatus) {
    return {
      status: user.subscriptionStatus as SubscriptionStatus,
      isActive: false,
      hasStripeSubscription: true,
      trialEndsAt: user.trialEndsAt,
      currentPeriodEnd: user.currentPeriodEnd,
      daysLeftInTrial: null,
      provider: user.subscriptionProvider,
      planTier: user.planTier,
      cancelAtPeriodEnd: false,
    };
  }

  // No Stripe subscription — check local 14-day trial
  const trialEnd =
    user.trialEndsAt ??
    new Date(user.createdAt.getTime() + TRIAL_DAYS * 86_400_000);

  if (now < trialEnd) {
    const daysLeft = Math.max(
      0,
      Math.ceil((trialEnd.getTime() - now.getTime()) / 86_400_000),
    );
    return {
      status: "trialing",
      isActive: true,
      hasStripeSubscription: false,
      trialEndsAt: trialEnd,
      currentPeriodEnd: null,
      daysLeftInTrial: daysLeft,
      provider: null,
      planTier: "free",
      cancelAtPeriodEnd: false,
    };
  }

  return {
    status: "expired",
    isActive: false,
    hasStripeSubscription: false,
    trialEndsAt: trialEnd,
    currentPeriodEnd: null,
    daysLeftInTrial: 0,
    provider: null,
    planTier: "free",
    cancelAtPeriodEnd: false,
  };
}

export async function hasActiveSubscription(userId: string): Promise<boolean> {
  const info = await getSubscriptionInfo(userId);
  return info?.isActive ?? false;
}

/**
 * Returns the user's *effective* plan:
 * - "trial"   → within the 14-day free trial or a Stripe/store trial
 * - "pro"     → active Pro subscription (Stripe or store IAP)
 * - "premium" → active Premium subscription
 * - "free"    → expired trial, canceled, or no subscription
 */
export async function getEffectivePlan(userId: string): Promise<EffectivePlan> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      stripeSubscriptionId: true,
      subscriptionStatus: true,
      subscriptionProvider: true,
      trialEndsAt: true,
      currentPeriodEnd: true,
      planTier: true,
      createdAt: true,
    },
  });

  if (!user) return "free";

  const now = new Date();

  // Store subscription (Apple/Google via RevenueCat): the purchased tier's
  // limits, also during the store trial and the billing-retry grace period.
  if (isStoreProvider(user.subscriptionProvider)) {
    if (isStoreSubscriptionLive(user, now)) {
      const tier = user.planTier as EffectivePlan;
      return tier === "pro" || tier === "premium" ? tier : "free";
    }
    return "free";
  }

  // Active Stripe subscription
  if (user.subscriptionProvider === "stripe" && user.stripeSubscriptionId) {
    const status = user.subscriptionStatus;
    if (status === "trialing") return "trial";
    if (status === "active") {
      const tier = user.planTier as EffectivePlan;
      return tier === "pro" || tier === "premium" ? tier : "free";
    }
    // past_due, canceled, incomplete, etc. → free limits
    return "free";
  }

  // No active subscription — check local 14-day trial
  const trialEnd =
    user.trialEndsAt ??
    new Date(user.createdAt.getTime() + TRIAL_DAYS * 86_400_000);

  if (now < trialEnd) return "trial";

  return "free";
}

/** Returns the PlanLimits object for the user's current effective plan. */
export async function getUserPlanLimits(userId: string): Promise<PlanLimits> {
  const plan = await getEffectivePlan(userId);
  return getPlanLimits(plan);
}
