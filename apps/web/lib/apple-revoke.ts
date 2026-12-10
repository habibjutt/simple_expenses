/**
 * lib/apple-revoke.ts
 *
 * Revoking a user's Sign in with Apple tokens when they delete their account,
 * which App Review requires (5.1.1(v)). The app signs in with an identity
 * token only, so the server holds no Apple tokens: the app asks the user to
 * confirm with Apple once more when deleting, and sends the authorization code
 * from that. Here it is exchanged for a refresh token, which is then revoked.
 *
 * Needs APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY (a key with Sign in
 * with Apple enabled). The client is the app's bundle id, the audience the
 * code was issued for.
 */

import { createPrivateKey, sign } from "node:crypto";
import { env } from "@/lib/env";

const APPLE = "https://appleid.apple.com";
const TIMEOUT_MS = 8_000;

export function appleRevokeConfigured(): boolean {
  return !!(env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY);
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

/** The ES256 client secret Apple's token endpoints take, valid for five minutes. */
function clientSecret(clientId: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "ES256", kid: env.APPLE_KEY_ID }));
  const payload = b64url(
    JSON.stringify({
      iss: env.APPLE_TEAM_ID,
      iat: now,
      exp: now + 300,
      aud: APPLE,
      sub: clientId,
    }),
  );
  const key = createPrivateKey(env.APPLE_PRIVATE_KEY!.replace(/\\n/g, "\n"));
  const signature = sign("sha256", Buffer.from(`${header}.${payload}`), {
    key,
    dsaEncoding: "ieee-p1363",
  });
  return `${header}.${payload}.${b64url(signature)}`;
}

async function post(path: string, form: Record<string, string>): Promise<Response> {
  return fetch(`${APPLE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/**
 * Exchanges the authorization code for the user's tokens and revokes them,
 * which also removes the app from the user's "Sign in with Apple" list.
 * Throws if Apple refuses either step.
 */
export async function revokeAppleSignIn(authorizationCode: string): Promise<void> {
  if (!appleRevokeConfigured()) throw new Error("Apple sign-in key is not configured");
  const clientId = env.APPLE_APP_BUNDLE_IDENTIFIER;
  const secret = clientSecret(clientId);

  const tokenRes = await post("/auth/token", {
    client_id: clientId,
    client_secret: secret,
    code: authorizationCode,
    grant_type: "authorization_code",
  });
  if (!tokenRes.ok) {
    throw new Error(`Apple token exchange failed (${tokenRes.status}): ${await tokenRes.text()}`);
  }
  const tokens = (await tokenRes.json()) as { refresh_token?: string; access_token?: string };
  const token = tokens.refresh_token ?? tokens.access_token;
  if (!token) throw new Error("Apple returned no token to revoke");

  const revokeRes = await post("/auth/revoke", {
    client_id: clientId,
    client_secret: secret,
    token,
    token_type_hint: tokens.refresh_token ? "refresh_token" : "access_token",
  });
  if (!revokeRes.ok) {
    throw new Error(`Apple token revoke failed (${revokeRes.status}): ${await revokeRes.text()}`);
  }
}
