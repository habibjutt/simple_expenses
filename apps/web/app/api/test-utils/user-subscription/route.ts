import { NextResponse } from "next/server";
import { z } from "zod";
import { testUtilsBlocked } from "@/app/api/test-utils/guard";
import { db } from "@/lib/db";
import { getActivePaidProvider } from "@/lib/subscription";

// Dates travel as ISO strings (or null). Unknown names are errors.
const date = z.iso.datetime().nullable();

const SetSchema = z.strictObject({
  planTier: z.string().optional(),
  subscriptionStatus: z.string().nullable().optional(),
  subscriptionProvider: z.string().nullable().optional(),
  stripeCustomerId: z.string().nullable().optional(),
  stripeSubscriptionId: z.string().nullable().optional(),
  subscriptionCancelAtPeriodEnd: z.boolean().optional(),
  trialEndsAt: date.optional(),
  currentPeriodEnd: date.optional(),
  lastTrialReminderAt: date.optional(),
  createdAt: z.iso.datetime().optional(),
});

const BodySchema = z.strictObject({
  userId: z.string(),
  set: SetSchema.optional(),
});

const DATE_FIELDS = [
  "trialEndsAt",
  "currentPeriodEnd",
  "lastTrialReminderAt",
  "createdAt",
] as const;

/**
 * POST /api/test-utils/user-subscription   body: { userId, set? }
 *
 * Sets the user's subscription columns (and createdAt, which decides when the
 * default trial ends) and returns the row as it is afterwards. Without `set`
 * it only reads. Lets tests put a user in a billing state without Stripe or a
 * store, and check what the webhooks and crons wrote.
 *
 * Off unless ENABLE_TEST_UTILS=1, and always off in production (see ../guard.ts).
 */
export async function POST(request: Request) {
  const blocked = testUtilsBlocked();
  if (blocked) return blocked;

  const parsed = BodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }
  const { userId, set } = parsed.data;

  const select = {
    planTier: true,
    subscriptionStatus: true,
    subscriptionProvider: true,
    stripeCustomerId: true,
    stripeSubscriptionId: true,
    subscriptionCancelAtPeriodEnd: true,
    trialEndsAt: true,
    currentPeriodEnd: true,
    lastTrialReminderAt: true,
    createdAt: true,
  } as const;

  if (set) {
    const data: Record<string, unknown> = { ...set };
    for (const field of DATE_FIELDS) {
      const value = set[field];
      if (typeof value === "string") data[field] = new Date(value);
    }
    await db.user.update({ where: { id: userId }, data });
  }

  const user = await db.user.findUnique({ where: { id: userId }, select });
  // How many double-subscription notes support would see for this user
  const doubleSubscriptionAudits = await db.audit_log.count({
    where: { userId, action: "billing.double_subscription" },
  });
  // What the checkout guard sees, so tests needn't reach Stripe to check it
  const activePaidProvider = await getActivePaidProvider(userId);
  const audits = await db.audit_log.findMany({
    where: { userId },
    select: { action: true },
  });
  return NextResponse.json({
    ...user,
    doubleSubscriptionAudits,
    activePaidProvider,
    auditActions: audits.map((a) => a.action),
  });
}
