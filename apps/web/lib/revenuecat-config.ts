import { env } from "@/lib/env";

/**
 * RevenueCat identifiers the server understands. Premium products are attached
 * to BOTH entitlements in RevenueCat, so Premium is checked first. Override the
 * names with REVENUECAT_PRO_ENTITLEMENT / REVENUECAT_PREMIUM_ENTITLEMENT when
 * the dashboard uses different ones.
 */
export const REVENUECAT_PRO_ENTITLEMENT =
  env.REVENUECAT_PRO_ENTITLEMENT ?? "Simple Expenses Pro";
export const REVENUECAT_PREMIUM_ENTITLEMENT =
  env.REVENUECAT_PREMIUM_ENTITLEMENT ?? "Simple Expenses Premium";

/**
 * The plan tier a store event grants. Premium wins when its entitlement is
 * present (or, with no entitlements, when the product id says "premium").
 * Anything unknown falls back to Pro, so a store purchase never grants less
 * than the paid plan it was, and Premium needs an explicit signal.
 */
export function resolveStorePlanTier(
  entitlementIds: string[] | null,
  productId?: string | null,
): "pro" | "premium" {
  const ids = (entitlementIds ?? []).map((i) => i.toLowerCase());
  const premium = REVENUECAT_PREMIUM_ENTITLEMENT.toLowerCase();
  const pro = REVENUECAT_PRO_ENTITLEMENT.toLowerCase();
  if (ids.includes(premium)) return "premium";
  if (ids.includes(pro)) return "pro";
  if (ids.length === 0) {
    const product = (productId ?? "").toLowerCase();
    if (product.includes("premium")) return "premium";
    if (product.includes("pro")) return "pro";
  }
  if (ids.length > 0) {
    console.warn(
      `RevenueCat webhook: unknown entitlements ${JSON.stringify(entitlementIds)}, treating as pro`,
    );
  }
  return "pro";
}
