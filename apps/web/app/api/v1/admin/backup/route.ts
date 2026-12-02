import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { headers } from "next/headers";
import { testUtilsBlocked } from "@/app/api/test-utils/guard";

/**
 * How recently the admin must have signed in. Not exported: a route file may
 * only export its handlers and route config, or `next build` fails.
 */
const BACKUP_MAX_SESSION_AGE_MS = 10 * 60 * 1000;

// HEAD would otherwise run as GET: the whole dump, and an audit row for it.
export async function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET" } });
}

// GET /api/v1/admin/backup  — admin only
// The backup holds every user's data, so a stolen or leaked token must not be
// enough: it needs a browser cookie session (a bearer token is refused) that
// was created in the last 10 minutes. Every download is written to audit_log.
export async function GET(request: Request) {
  // Better Auth's bearer plugin turns this header into a session, so refuse it
  // before looking up the session.
  if (request.headers.has("authorization")) {
    return Response.json(
      {
        error:
          "The backup can only be downloaded from a signed-in browser session, not with an API token.",
      },
      { status: 403 },
    );
  }

  const session = await auth.api.getSession({
    headers: request.headers,
    query: { disableCookieCache: true },
  });
  const user = session?.user;
  if (!session || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const banned =
    user.banned &&
    (!user.banExpires || new Date(user.banExpires).getTime() > Date.now());
  if (banned) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if ((user as { role?: string }).role !== "admin") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  if (
    Date.now() - new Date(session.session.createdAt).getTime() >
    BACKUP_MAX_SESSION_AGE_MS
  ) {
    return Response.json(
      {
        error:
          "Please sign out and sign in again, then download the backup within 10 minutes of signing in.",
      },
      { status: 403 },
    );
  }

  const [
    users,
    creditCards,
    bankAccounts,
    transactions,
    categories,
    spendingLimits,
    savingsGoals,
    invoices,
    featureFlags,
    auditLogs,
  ] = await Promise.all([
    db.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
        role: true,
        banned: true,
        banReason: true,
        banExpires: true,
        subscriptionStatus: true,
        trialEndsAt: true,
        currentPeriodEnd: true,
        preferredCurrency: true,
        onboardingCompleted: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    db.credit_card.findMany(),
    db.bank_account.findMany(),
    db.transaction.findMany(),
    db.category.findMany(),
    db.spending_limit.findMany(),
    db.savings_goal.findMany(),
    db.invoice.findMany(),
    db.feature_flag.findMany(),
    db.audit_log.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  // Record the download before sending it, and fail closed: logAuditEvent
  // swallows errors, so write the row here and refuse if it can't be saved.
  try {
    const reqHeaders = await headers();
    // Lets an e2e test check the failure path; only when test utils are on
    if (reqHeaders.get("x-test-fail-audit") && !testUtilsBlocked()) {
      throw new Error("audit write failed (test)");
    }
    await db.audit_log.create({
      data: {
        userId: user.id,
        action: "admin.backup_downloaded",
        entityType: "system",
        ipAddress:
          reqHeaders.get("x-forwarded-for") ||
          reqHeaders.get("x-real-ip") ||
          undefined,
        userAgent: reqHeaders.get("user-agent") || undefined,
        metadata: {
          rowCounts: {
            users: users.length,
            creditCards: creditCards.length,
            bankAccounts: bankAccounts.length,
            transactions: transactions.length,
            categories: categories.length,
            spendingLimits: spendingLimits.length,
            savingsGoals: savingsGoals.length,
            invoices: invoices.length,
            featureFlags: featureFlags.length,
            auditLogs: auditLogs.length,
          },
        },
      },
    });
  } catch (e) {
    console.error("[audit] Backup download not recorded:", e);
    return Response.json(
      { error: "Couldn't record the download; try again." },
      { status: 503 },
    );
  }

  const backup = {
    exportedAt: new Date().toISOString(),
    version: "1",
    data: {
      users,
      creditCards,
      bankAccounts,
      transactions,
      categories,
      spendingLimits,
      savingsGoals,
      invoices,
      featureFlags,
      auditLogs,
    },
  };

  const date = new Date().toISOString().slice(0, 10);
  const filename = `backup-${date}.json`;

  return new Response(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
