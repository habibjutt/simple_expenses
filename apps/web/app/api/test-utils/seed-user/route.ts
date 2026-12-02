import { NextResponse } from "next/server";
import { z } from "zod";
import { testUtilsBlocked } from "@/app/api/test-utils/guard";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// Caps, so a typo can't insert millions of rows or build an invalid Date.
const MAX_SEEDED_TRANSACTIONS = 10_000;
const MAX_BAN_SECONDS = 10 * 365 * 86_400; // 10 years

// Unknown names and wrong types are errors rather than being ignored, so a
// typo can't quietly seed a different user than the test asked for.
const SeedOptionsSchema = z
  .strictObject({
    /** Effective plan for the new user. Defaults to "trial" (the 14-day signup trial). */
    planState: z.enum(["trial", "free", "pro", "premium"]).optional(),
    /** Creates a bank account holding this many transactions dated today. */
    transactionsThisMonth: z
      .number()
      .int()
      .min(0)
      .max(MAX_SEEDED_TRANSACTIONS)
      .optional(),
    /** Don't forward the session cookie; API tests authenticate with the bearer token instead. */
    bearerOnly: z.boolean().optional(),
    /** Defaults to true; false leaves the user with onboarding still to do. */
    onboardingCompleted: z.boolean().optional(),
    /** Defaults to "user". */
    role: z.enum(["user", "admin"]).optional(),
    /**
     * Bans the user after signing in, so the returned token belongs to a banned
     * user whose session still exists (Better Auth refuses to sign banned users in).
     */
    banned: z.boolean().optional(),
    /** With `banned`: seconds until the ban lifts, negative if it already has. Omit for a permanent ban. */
    banExpiresIn: z
      .number()
      .min(-MAX_BAN_SECONDS)
      .max(MAX_BAN_SECONDS)
      .optional(),
  })
  .refine(
    (options) => options.banExpiresIn === undefined || options.banned === true,
    "banExpiresIn only applies with banned: true",
  );

type SeedOptions = z.infer<typeof SeedOptionsSchema>;
type PlanState = NonNullable<SeedOptions["planState"]>;

/**
 * POST /api/test-utils/seed-user
 *
 * Creates a pre-verified test user and signs in via Better Auth's internal API
 * (bypasses the IP-based rate limiter — internal calls use a null/undefined IP
 * key, which is always a fresh bucket).
 *
 * The response forwards Better Auth's Set-Cookie headers so that Playwright's
 * page.request automatically propagates them into the browser's cookie jar —
 * no manual addCookies() needed in tests. The JSON body also carries the
 * session token, which v1 routes accept as a bearer token.
 *
 * Optional JSON body: see SeedOptionsSchema. An invalid option returns 400
 * before anything is created.
 *
 * Off unless ENABLE_TEST_UTILS=1, and always off in production (see ../guard.ts).
 */
export async function POST(request: Request) {
  const blocked = testUtilsBlocked();
  if (blocked) return blocked;

  const options = await parseOptions(request);
  if (options instanceof Response) return options;

  const email = `billing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.local`;
  const password = "Test1234!";

  // Create user via Better Auth's admin API.
  const created = await auth.api.createUser({
    body: { email, password, name: "Billing Tester" },
  });
  const userId = created.user.id;

  // Force emailVerified=true so signInEmail passes the requireEmailVerification
  // check, and onboardingCompleted=true so the dashboard doesn't redirect to
  // /onboarding before the test can interact with it.
  await db.user.update({
    where: { id: userId },
    data: {
      emailVerified: true,
      onboardingCompleted: options.onboardingCompleted ?? true,
      role: options.role ?? "user",
      ...planStateFields(options.planState ?? "trial"),
    },
  });

  if (options.transactionsThisMonth && options.transactionsThisMonth > 0) {
    const account = await db.bank_account.create({
      data: {
        name: "Seed Account",
        initialBalance: 100_000,
        currentBalance: 100_000,
        userId,
      },
    });
    await db.transaction.createMany({
      data: Array.from({ length: options.transactionsThisMonth }, (_, i) => ({
        name: `Seed transaction ${i + 1}`,
        amount: 1,
        date: new Date(),
        category: "Other",
        bankAccountId: account.id,
      })),
    });
  }

  // Sign in programmatically — internal calls bypass IP-based rate limiting.
  // asResponse:true gives the full HTTP Response including Set-Cookie headers.
  const signInRes = await auth.api.signInEmail({
    body: { email, password },
    asResponse: true,
  });

  if (!signInRes.ok) {
    const body = await signInRes.text();
    return NextResponse.json(
      { error: `signInEmail failed: ${signInRes.status} – ${body}` },
      { status: 500 },
    );
  }

  const { token } = (await signInRes.json()) as { token: string };

  if (options.banned) {
    await db.user.update({
      where: { id: userId },
      data: {
        banned: true,
        banReason: "Seeded ban",
        banExpires:
          options.banExpiresIn === undefined
            ? null
            : new Date(Date.now() + options.banExpiresIn * 1000),
      },
    });
  }

  // Forward the session cookie(s) to the caller.
  // Playwright's page.request.post() stores Set-Cookie responses in the
  // browser context's cookie jar automatically.
  const responseHeaders = new Headers({ "content-type": "application/json" });
  if (!options.bearerOnly) {
    const cookies =
      typeof signInRes.headers.getSetCookie === "function"
        ? signInRes.headers.getSetCookie()
        : [signInRes.headers.get("set-cookie") ?? ""].filter(Boolean);
    for (const cookie of cookies) {
      responseHeaders.append("set-cookie", cookie);
    }
  }

  return new Response(JSON.stringify({ userId, email, password, token }), {
    headers: responseHeaders,
  });
}

/** The body's options, or the 400 response to send for an invalid one. */
async function parseOptions(request: Request): Promise<SeedOptions | Response> {
  // An empty body means all defaults.
  const text = await request.text();
  let body: unknown = {};
  if (text.trim()) {
    try {
      body = JSON.parse(text);
    } catch {
      return badRequest("Request body must be JSON");
    }
  }

  const parsed = SeedOptionsSchema.safeParse(body);
  if (parsed.success) return parsed.data;
  const { path, message } = parsed.error.issues[0];
  return badRequest(path.length ? `${path.join(".")}: ${message}` : message);
}

function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

function planStateFields(planState: PlanState) {
  switch (planState) {
    case "trial":
      return {};
    case "free":
      // Trial ended yesterday and there is no paid subscription.
      return { trialEndsAt: new Date(Date.now() - 86_400_000) };
    case "pro":
    case "premium":
      return {
        subscriptionProvider: "stripe",
        stripeSubscriptionId: `sub_test_${Date.now()}`,
        subscriptionStatus: "active",
        planTier: planState,
      };
  }
}
