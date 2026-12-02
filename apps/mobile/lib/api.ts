import { configureApiClient, auth } from "@simple-expenses/api";
import { tokenManager } from "./auth-token";
import { logoutRevenueCat } from "./revenuecat";
import { queryClient } from "./query-client";
import { router } from "expo-router";

/** Release builds must name their server (eas.json); only development falls back to localhost. */
function apiUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL;
  if (url) {
    // The preview profile still points at the placeholder staging server
    if (!__DEV__ && url.includes("your-staging-domain")) {
      throw new Error(
        `EXPO_PUBLIC_API_URL is still the placeholder (${url}). Set the real server URL in eas.json before building.`,
      );
    }
    return url;
  }
  if (__DEV__) return "http://localhost:3000";
  throw new Error("EXPO_PUBLIC_API_URL is not set for this build (see eas.json)");
}

export const API_URL = apiUrl();

/** The web billing page, where Stripe subscriptions are managed. */
export const WEB_BILLING_URL = `${API_URL.replace(/\/+$/, "")}/billing`;

/** The web forgot-password page, for accounts that signed up with Google or GitHub. */
export const WEB_FORGOT_PASSWORD_URL = `${API_URL.replace(/\/+$/, "")}/forgot-password`;

let ending: Promise<void> | null = null;

/**
 * Forgets the signed-in user on this device: their RevenueCat identity, token
 * and cached data, then back to the login screen. Called once the server has
 * ended the session (sign-out, account deletion, a 401). Calls that overlap
 * share one run, e.g. a sign-out whose own request got the 401.
 */
export function endSession(): Promise<void> {
  ending ??= (async () => {
    try {
      await logoutRevenueCat();
      await tokenManager.deleteToken();
      queryClient.clear();
      router.replace("/(auth)/login");
    } finally {
      ending = null;
    }
  })();
  return ending;
}

/** Ends the session on the server, so the token stops working, then on this device. */
export async function signOut(): Promise<void> {
  // Offline or already expired: sign out locally anyway
  await auth.logout().catch(() => {});
  await endSession();
}

export function initApiClient() {
  configureApiClient({
    baseUrl: API_URL,
    getToken: () => tokenManager.getToken(),
    onUnauthorized: () => {
      void endSession();
    },
  });
}
