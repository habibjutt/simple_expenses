import { DEFAULT_CURRENCY } from "@simple-expenses/types";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { bearer } from "better-auth/plugins/bearer";
import { admin } from "better-auth/plugins/admin";
import { expo } from "@better-auth/expo";
import { after } from "next/server";
import { db } from "./db";
import { sendPasswordResetEmail, sendVerificationEmail } from "./email";
import { env } from "./env";
import { seedDefaultCategories } from "./services/categories";

/**
 * Where Better Auth reads the client IP from, for rate limiting and the
 * session record. This is its default; callAuthHandler copies these headers.
 */
const IP_ADDRESS_HEADERS = ["x-forwarded-for"];

/**
 * Reverse proxies in front of the app (TRUSTED_PROXIES, comma-separated IPs or
 * CIDR ranges). With none, Better Auth only trusts an X-Forwarded-For that
 * holds a single address; any other request shares one rate-limit bucket in
 * production. With some, it skips them at the right-hand end of the chain and
 * takes the next address as the client. Invalid entries are ignored, with a
 * warning in the log.
 */
const TRUSTED_PROXIES = (env.TRUSTED_PROXIES ?? "")
  .split(",")
  .map((entry) => entry.trim())
  .filter(Boolean);

/**
 * Hands the verification and reset emails to Next's `after`, so the response
 * doesn't wait for the mail provider. Better Auth otherwise awaits them, and
 * they are only sent for an email that is registered (and unverified), so how
 * long sign-up, forgot-password and resend took gave away which emails exist.
 * Better Auth catches and logs a failure of the promise it passes here, and the
 * callbacks below log theirs too.
 *
 * `after` only works inside a request; elsewhere (a script) the promise is
 * simply left to finish on its own.
 */
function runInBackground(promise: Promise<unknown>) {
  try {
    after(promise);
  } catch {
    promise.catch(() => {});
  }
}

/** Runs an email send for a callback below; a failure is logged, never thrown. */
async function sendInBackground(
  kind: string,
  to: string,
  send: () => Promise<unknown>,
) {
  try {
    await send();
  } catch (error) {
    console.error(`[auth] could not send the ${kind} email to ${to}`, error);
  }
}

export const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,

  // ── Extra user columns exposed on session.user ─────────────────
  // input: false stops sign-up and /update-user from setting them. Only
  // server code writes these, through Prisma (user-action.ts, billing
  // webhooks, PUT /api/v1/auth/currency).
  user: {
    additionalFields: {
      preferredCurrency: {
        type: "string",
        defaultValue: DEFAULT_CURRENCY,
        input: false,
      },
      onboardingCompleted: {
        type: "boolean",
        defaultValue: false,
        input: false,
      },
      subscriptionStatus: { type: "string", required: false, input: false },
    },
  },

  // ── Session ──────────────────────────────────────────────────────
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh token once per day
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5-minute client-side cache to cut DB round-trips
    },
  },

  // ── CSRF / open-redirect protection ─────────────────────────────
  // fixpenses:// is the mobile app's URL scheme: Better Auth only redirects an
  // OAuth sign-in back to the app (with the session) if it is trusted. The expo
  // plugin adds exp:// for Expo Go by itself, in development only.
  trustedOrigins: [env.BETTER_AUTH_URL, "fixpenses://"],

  // ── Cookie security, client IP ───────────────────────────────────
  advanced: {
    useSecureCookies: env.NODE_ENV === "production",
    ipAddress: {
      ipAddressHeaders: IP_ADDRESS_HEADERS,
      trustedProxies: TRUSTED_PROXIES,
    },
    backgroundTasks: { handler: runInBackground },
  },

  // ── Rate limiting (stored in DB — survives serverless restarts) ──
  // Applies only to requests through auth.handler, not to auth.api calls;
  // v1 routes reach these endpoints through callAuthHandler below.
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    storage: "database",
    customRules: {
      // 5 attempts per 15 min in production; relaxed in development/test
      "/sign-in/email": {
        window: 900,
        max: process.env.NODE_ENV === "production" ? 5 : 100,
      },
      // 10 sign-ups per hour in production; relaxed in development/test
      "/sign-up/email": {
        window: 3600,
        max: process.env.NODE_ENV === "production" ? 10 : 100,
      },
      "/request-password-reset": { window: 3600, max: 5 },
      "/reset-password": { window: 3600, max: 5 },
      "/send-verification-email": { window: 3600, max: 5 },
    },
  },

  // ── Email + password ─────────────────────────────────────────────
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: true,
    resetPasswordTokenExpiresIn: 3600,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendInBackground("password reset", user.email, () =>
        sendPasswordResetEmail({ to: user.email, url }),
      );
    },
  },

  // ── Email verification ───────────────────────────────────────────
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendInBackground("verification", user.email, () =>
        sendVerificationEmail({ to: user.email, url }),
      );
    },
  },

  // ── Account linking ──────────────────────────────────────────────
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["github", "google", "apple", "credential"],
    },
  },

  // ── Social providers (only registered when credentials are set) ──
  socialProviders: {
    ...(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
      ? {
          github: {
            clientId: env.GITHUB_CLIENT_ID,
            clientSecret: env.GITHUB_CLIENT_SECRET,
          },
        }
      : {}),
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {}),
    // Sign in with Apple. Registered always: the iOS app's identity token is
    // verified against the bundle ID (audience) and Apple's public keys, which
    // needs no secret. A Services ID (APPLE_CLIENT_ID) and its client secret
    // would only be for a web flow, which has no button yet.
    apple: {
      clientId: env.APPLE_CLIENT_ID ?? env.APPLE_APP_BUNDLE_IDENTIFIER,
      ...(env.APPLE_CLIENT_SECRET
        ? { clientSecret: env.APPLE_CLIENT_SECRET }
        : {}),
      appBundleIdentifier: env.APPLE_APP_BUNDLE_IDENTIFIER,
      audience: [
        env.APPLE_APP_BUNDLE_IDENTIFIER,
        ...(env.APPLE_CLIENT_ID ? [env.APPLE_CLIENT_ID] : []),
      ],
      // Apple sends the name only on the first sign-in, and the id token has
      // none; the mobile app passes it along, else this is the fallback.
      mapProfileToUser: (profile) => ({
        name: profile.name?.trim() || "Fixpenses user",
      }),
    },
  },

  // ── Database hooks ───────────────────────────────────────────────
  // Runs for every way a user is created: email sign-up, GitHub/Google, and the
  // admin createUser. Mobile users never open the web dashboard, so this is
  // where they get their categories. A failure is logged and swallowed, not
  // thrown, so it can't fail the sign-up; the dashboard and categories pages
  // seed again when they load.
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            await seedDefaultCategories(user.id);
          } catch (error) {
            console.error(
              `[auth] could not seed default categories for user ${user.id}`,
              error,
            );
          }
        },
      },
    },
  },

  plugins: [bearer(), admin(), expo()],
});

/**
 * Calls one of Better Auth's endpoints (e.g. "/sign-in/email") for a v1 route,
 * through Better Auth's HTTP handler instead of auth.api, so that the rate
 * limits above apply.
 *
 * The limiter keys on the client IP, so the IP_ADDRESS_HEADERS are copied from
 * the v1 request, along with User-Agent for the session record. Cookie,
 * Origin, Referer and Sec-Fetch-* are not copied: Better Auth's CSRF check
 * only runs on requests that carry them, and mobile clients send none.
 *
 * A successful response is returned as is. A failure is converted to the v1
 * error shape, { error, code }, keeping Better Auth's status, plus Retry-After
 * on a 429, so the route can return it directly.
 */
export async function callAuthHandler(
  request: Request,
  path: `/${string}`,
  body: Record<string, unknown>,
): Promise<Response> {
  const headers = new Headers({ "content-type": "application/json" });
  for (const name of [...IP_ADDRESS_HEADERS, "user-agent"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const response = await auth.handler(
    new Request(new URL(`/api/auth${path}`, request.url), {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
  if (response.ok) return response;

  const error = (await response.json().catch(() => null)) as {
    message?: string;
    code?: string;
  } | null;
  const retryAfter = response.headers.get("x-retry-after");
  return Response.json(
    { error: error?.message ?? "Authentication failed", code: error?.code },
    {
      status: response.status,
      headers: retryAfter ? { "Retry-After": retryAfter } : undefined,
    },
  );
}
