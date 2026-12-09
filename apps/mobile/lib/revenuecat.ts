import { Linking, Platform } from "react-native";
import { STORE_MANAGE_URLS } from "./subscription-state";
import Purchases, { LOG_LEVEL } from "react-native-purchases";

const API_KEY =
  process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ?? "";
const IOS_API_KEY =
  process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? API_KEY;
const ANDROID_API_KEY =
  process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? API_KEY;

/**
 * RevenueCat entitlement identifiers. Premium products grant BOTH entitlements.
 * Override with EXPO_PUBLIC_REVENUECAT_PRO_ENTITLEMENT / ..._PREMIUM_ENTITLEMENT
 * if the dashboard names them differently (keep in sync with the server's
 * REVENUECAT_PRO_ENTITLEMENT / REVENUECAT_PREMIUM_ENTITLEMENT).
 */
export const ENTITLEMENTS = {
  pro: process.env.EXPO_PUBLIC_REVENUECAT_PRO_ENTITLEMENT || "Simple Expenses Pro",
  premium:
    process.env.EXPO_PUBLIC_REVENUECAT_PREMIUM_ENTITLEMENT || "Simple Expenses Premium",
} as const;

export type StoreTier = "premium" | "pro";

function tierFromActive(active: Record<string, unknown>): StoreTier | null {
  if (typeof active[ENTITLEMENTS.premium] !== "undefined") return "premium";
  if (typeof active[ENTITLEMENTS.pro] !== "undefined") return "pro";
  return null;
}

let isConfigured = false;
let starting: Promise<void> | null = null;

/**
 * Initialize the RevenueCat SDK. Call once on app startup; calls that overlap
 * or repeat share one run, so the SDK is configured at most once. Never throws
 * and never blocks app start: without an API key, or if configuring fails,
 * purchases just stay unavailable.
 */
export function initRevenueCat(): Promise<void> {
  starting ??= (async () => {
    if (isConfigured) return;

    const apiKey = Platform.OS === "ios" ? IOS_API_KEY : ANDROID_API_KEY;
    if (!apiKey) {
      console.warn("RevenueCat API key not configured — skipping init");
      starting = null; // let a later call retry
      return;
    }

    try {
      if (__DEV__) await Purchases.setLogLevel(LOG_LEVEL.DEBUG);
      Purchases.configure({ apiKey });
      isConfigured = true;
    } catch (err) {
      console.error("RevenueCat configure failed:", err);
      starting = null; // let a later call retry
    }
  })();
  return starting;
}

/**
 * Whether in-app purchases can run in this build: an API key is set and the
 * SDK configured. False in Expo Go without a key, so screens can say so
 * instead of offering a purchase that can only fail.
 */
export async function purchasesAvailable(): Promise<boolean> {
  await initRevenueCat();
  return isConfigured;
}

/**
 * Identify the current user to RevenueCat after login.
 * Uses the backend user ID so store purchases link to the correct account.
 */
export async function loginRevenueCat(userId: string): Promise<void> {
  // Wait for startup's configure, so a quick sign-in can't race it
  await initRevenueCat();
  if (!isConfigured) return;
  try {
    await Purchases.logIn(userId);
  } catch (err) {
    console.error("RevenueCat logIn failed:", err);
  }
}

/**
 * Log out the current user from RevenueCat on sign-out.
 */
export async function logoutRevenueCat(): Promise<void> {
  if (!isConfigured) return;
  try {
    await Purchases.logOut();
  } catch (err) {
    console.error("RevenueCat logOut failed:", err);
  }
}

/**
 * The tier the store says the user holds ("premium" wins when both entitlements
 * are active), or null with none or when purchases are unavailable.
 */
export async function checkEntitlement(): Promise<StoreTier | null> {
  if (!isConfigured) return null;
  try {
    const customerInfo = await Purchases.getCustomerInfo();
    return tierFromActive(customerInfo.entitlements.active);
  } catch {
    return null;
  }
}

/**
 * Restore purchases (required by App Store guidelines).
 * Returns true if the user now has an active entitlement.
 */
export async function restorePurchases(): Promise<boolean> {
  if (!isConfigured) return false;
  try {
    const customerInfo = await Purchases.restorePurchases();
    return tierFromActive(customerInfo.entitlements.active) !== null;
  } catch (err) {
    console.error("RevenueCat restore failed:", err);
    throw err;
  }
}

/**
 * Get available offerings for the paywall.
 */
export async function getOfferings() {
  if (!isConfigured) return null;
  try {
    const offerings = await Purchases.getOfferings();
    return offerings.current;
  } catch (err) {
    console.error("RevenueCat getOfferings failed:", err);
    return null;
  }
}

/**
 * Open the store's own subscription management screen. Falls back to the
 * store's web page if the SDK can't (e.g. not configured).
 */
export async function openStoreManagement(provider: "apple" | "google"): Promise<void> {
  if (isConfigured) {
    try {
      await Purchases.showManageSubscriptions();
      return;
    } catch (err) {
      console.error("RevenueCat showManageSubscriptions failed:", err);
    }
  }
  await Linking.openURL(STORE_MANAGE_URLS[provider]);
}
