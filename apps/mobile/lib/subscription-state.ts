/**
 * Pure rules for what the subscription screens show, kept free of React Native
 * so they are easy to review and test. The server (`GET /api/v1/billing/subscription`)
 * is the source of truth; these only interpret its answer.
 */
import type { Subscription } from "@simple-expenses/types";

type Sub = Pick<
  Subscription,
  "planTier" | "status" | "trialDaysRemaining" | "currentPeriodEnd" | "cancelAtPeriodEnd" | "provider"
>;

/** A trial with this many days or fewer left is "ending soon". */
export const TRIAL_ENDING_SOON_DAYS = 3;

export const STORE_MANAGE_URLS = {
  apple: "https://apps.apple.com/account/subscriptions",
  google: "https://play.google.com/store/account/subscriptions",
} as const;

export function isStoreProvider(sub: Sub | null | undefined): boolean {
  return sub?.provider === "apple" || sub?.provider === "google";
}

/** An active Stripe (web) subscription: billed outside the stores, so it is never bought again in a store. */
export function isStripeManaged(sub: Sub | null | undefined): boolean {
  if (!sub || sub.provider !== "stripe") return false;
  return sub.status === "active" || sub.status === "trialing" || sub.status === "past_due";
}

/** A trial that came from the App Store / Google Play (not the default 14-day trial, whose provider is null). */
export function isStoreTrial(sub: Sub | null | undefined): boolean {
  if (!sub || !isStoreProvider(sub)) return false;
  return sub.planTier === "trial" || sub.status === "trialing";
}

/** Subscribed through a store: a paid tier, or a store trial. */
export function isStoreSubscriber(sub: Sub | null | undefined): boolean {
  if (!sub || !isStoreProvider(sub)) return false;
  return sub.planTier === "pro" || sub.planTier === "premium" || isStoreTrial(sub);
}

/** The server reports a paid plan (any provider) or a store trial. Used to know a purchase has landed. */
export function hasPaidPlan(sub: Sub | null | undefined): boolean {
  if (!sub) return false;
  return sub.planTier === "pro" || sub.planTier === "premium" || isStoreTrial(sub);
}

/** The default 14-day trial: nothing bought yet, so Upgrade stays visible. */
export function isDefaultTrial(sub: Sub | null | undefined): boolean {
  return !!sub && sub.planTier === "trial" && sub.provider === null && !isStripeManaged(sub);
}

/** Store Pro subscriber (not Premium, not a trial): the one who can still upgrade to Premium in the store. */
export function canUpgradeToPremium(sub: Sub | null | undefined): boolean {
  return !!sub && isStoreProvider(sub) && sub.planTier === "pro" && !isStoreTrial(sub);
}

/** Whether the purchase buttons may be shown. Stripe subscribers and store subscribers never see them. */
export function canPurchase(sub: Sub | null | undefined): boolean {
  if (!sub) return true;
  return !isStripeManaged(sub) && !hasPaidPlan(sub);
}

/** A store billing problem: the tier is kept while the store retries the payment. */
export function isStorePastDue(sub: Sub | null | undefined): boolean {
  return !!sub && isStoreProvider(sub) && sub.status === "past_due";
}

/** A failed Stripe card payment. The server drops the effective plan to free meanwhile. */
export function isStripePastDue(sub: Sub | null | undefined): boolean {
  return !!sub && sub.provider === "stripe" && sub.status === "past_due";
}

export function isPastDue(sub: Sub | null | undefined): boolean {
  return isStorePastDue(sub) || isStripePastDue(sub);
}

/** "App Store" / "Google Play". */
export function storeName(provider: string | null | undefined): string {
  return provider === "apple" ? "App Store" : "Google Play";
}

/** With the right article: "the App Store" / "Google Play". */
export function storeNameWithArticle(provider: string | null | undefined): string {
  return provider === "apple" ? "the App Store" : "Google Play";
}

export function paymentProblemText(sub: Sub): string {
  if (sub.provider === "stripe") return "Your last card payment failed. Update your payment details to keep your plan.";
  return `Payment problem. Update your payment in ${storeNameWithArticle(sub.provider)} to keep your plan.`;
}

/** Plan benefits apply: a paid plan, a store trial or the default trial (not a Stripe plan that dropped to free). */
export function isEntitled(sub: Sub | null | undefined): boolean {
  return !!sub && (hasPaidPlan(sub) || sub.planTier === "trial");
}

/**
 * Whether to show the green Active badge: bought (or Stripe-managed) and the status is healthy
 * (active/trialing, or no status on a paid tier, e.g. a manual grant).
 * past_due, canceled, incomplete and unpaid never get it.
 */
export function showActiveBadge(sub: Sub | null | undefined): boolean {
  // The default trial has no badge: nothing has been bought yet.
  if (!sub || !(hasPaidPlan(sub) || isStripeManaged(sub))) return false;
  if (sub.status === "active" || sub.status === "trialing") return true;
  return sub.status === null;
}

/** Whether the "Renews on / ends on" line applies: only for an entitled plan in good standing. */
export function showPeriodLine(sub: Sub | null | undefined): boolean {
  return !!sub && !!sub.currentPeriodEnd && showActiveBadge(sub) && hasPaidPlan(sub);
}

/** "3 days left in your trial", "Last day of your trial", "Your trial ends today". */
export function trialDaysText(days: number | null | undefined): string {
  if (days == null) return "Your free trial is active";
  if (days <= 0) return "Your trial ends today";
  if (days === 1) return "Last day of your trial";
  return `${days} days left in your trial`;
}

export function isTrialEndingSoon(days: number | null | undefined): boolean {
  return days != null && days <= TRIAL_ENDING_SOON_DAYS;
}

/** Dashboard banner for the default trial; null when no banner applies (store trial, paid, free, Stripe). */
export function trialBanner(sub: Sub | null | undefined): { title: string; subtitle: string } | null {
  if (!isDefaultTrial(sub)) return null;
  const days = sub!.trialDaysRemaining;
  return {
    title: trialDaysText(days),
    subtitle: isTrialEndingSoon(days)
      ? "Ending soon. Upgrade to keep unlimited access"
      : "Upgrade for unlimited access",
  };
}

/**
 * Date line for the plan card, given an already-formatted date.
 * Cancelled plans say when they end; store trials say when the trial ends.
 */
export function periodText(sub: Sub, formattedDate: string): string {
  if (sub.cancelAtPeriodEnd) return `Your plan ends on ${formattedDate}`;
  if (isStoreTrial(sub)) return `Your free trial ends on ${formattedDate}`;
  return `Renews on ${formattedDate}`;
}
