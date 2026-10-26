import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

type PlanState = "trial" | "free" | "pro" | "premium";

interface SeedOptions {
  /** Effective plan for the new user. Defaults to "trial" (the 14-day signup trial). */
  planState?: PlanState;
  /** Creates a bank account holding this many transactions dated today. */
  transactionsThisMonth?: number;
  /** Don't forward the session cookie; API tests authenticate with the bearer token instead. */
  bearerOnly?: boolean;
}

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
 * Optional JSON body: see SeedOptions.
 *
 * Only available in non-production environments.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const options: SeedOptions = await request.json().catch(() => ({}));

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
      onboardingCompleted: true,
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
