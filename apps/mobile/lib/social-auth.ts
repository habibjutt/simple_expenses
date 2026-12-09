import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import { createAuthClient } from "better-auth/client";
import { expoClient } from "@better-auth/expo/client";
import { auth } from "@simple-expenses/api";
import type { User } from "@simple-expenses/types";
import { API_URL } from "./api";
import { tokenManager } from "./auth-token";
import { loginRevenueCat } from "./revenuecat";

/**
 * Sign in with Google, GitHub and Apple, through Better Auth.
 *
 * The app's own session token lives in tokenManager only. Better Auth's Expo
 * client needs somewhere to keep the session cookie while a sign-in is running
 * (it holds the OAuth state between the request and the browser's return), so
 * it gets this in-memory store instead of SecureStore: nothing is persisted,
 * the token is copied to tokenManager, and the store is emptied right after.
 */
const memory = new Map<string, string>();
const memoryStorage = {
  getItem: (key: string) => memory.get(key) ?? null,
  getItemAsync: async (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => void memory.set(key, value),
  setItemAsync: async (key: string, value: string) => void memory.set(key, value),
};

const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({
      scheme: "fixpenses",
      storagePrefix: "fixpenses",
      storage: memoryStorage,
      disableCache: true,
    }),
  ],
});

export type SocialProvider = "google" | "github";

/** The user cancelled (closed the browser or the Apple sheet): not an error to show. */
export class SocialSignInCancelled extends Error {
  constructor() {
    super("cancelled");
  }
}

/**
 * The session token Better Auth issued, in the signed form the bearer plugin
 * accepts (the same value as the `set-auth-token` header), or null.
 */
async function takeSessionToken(): Promise<string | null> {
  const cookie = await authClient.getCookie();
  memory.clear();
  for (const part of cookie.split(";")) {
    const pair = part.trim();
    const eq = pair.indexOf("=");
    if (eq > 0 && pair.slice(0, eq).endsWith("session_token")) {
      return pair.slice(eq + 1) || null;
    }
  }
  return null;
}

/**
 * What the email sign-in does after success: keep the token, load the user
 * (this also proves the token works), tell RevenueCat who they are. The
 * caller navigates; the app layout then sends new users to onboarding.
 */
async function finishSignIn(token: string): Promise<User> {
  await tokenManager.setToken(token);
  let user: User;
  try {
    user = await auth.me();
  } catch (error) {
    await tokenManager.deleteToken();
    throw error;
  }
  loginRevenueCat(user.id).catch((err) =>
    console.warn("RevenueCat login failed — purchases may not sync:", err),
  );
  return user;
}

/** Google or GitHub: opens the provider's page in the system browser sheet. */
export async function signInWithProvider(provider: SocialProvider): Promise<User> {
  memory.clear();
  const { error } = await authClient.signIn.social({ provider, callbackURL: "/" });
  if (error) throw new Error(error.message || "Could not start sign-in.");
  // No cookie when the user closed the browser before finishing
  const token = await takeSessionToken();
  if (!token) throw new SocialSignInCancelled();
  return finishSignIn(token);
}

export function isAppleSignInAvailable(): Promise<boolean> {
  return AppleAuthentication.isAvailableAsync().catch(() => false);
}

/** Sign in with Apple (iOS): the system sheet gives an identity token, Better Auth verifies it. */
export async function signInWithApple(): Promise<User> {
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    rawNonce,
  );
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
  } catch (error) {
    if ((error as { code?: string }).code === "ERR_REQUEST_CANCELED") {
      throw new SocialSignInCancelled();
    }
    throw error;
  }
  if (!credential.identityToken) throw new Error("Apple did not return an identity token.");

  // Apple sends the name only the first time, so pass it on now
  const { givenName, familyName } = credential.fullName ?? {};
  memory.clear();
  const { error } = await authClient.signIn.social({
    provider: "apple",
    idToken: {
      token: credential.identityToken,
      nonce: rawNonce,
      user: {
        ...(givenName || familyName
          ? { name: { firstName: givenName ?? undefined, lastName: familyName ?? undefined } }
          : {}),
        ...(credential.email ? { email: credential.email } : {}),
      },
    },
  });
  if (error) throw new Error(error.message || "Could not sign in with Apple.");
  const token = await takeSessionToken();
  if (!token) throw new Error("Could not sign in with Apple.");
  return finishSignIn(token);
}
