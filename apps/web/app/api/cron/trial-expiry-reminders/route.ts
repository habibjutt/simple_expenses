import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isCronAuthorized } from "@/lib/cron-auth";
import { sendTrialExpiringEmail } from "@/lib/email";
import { TRIAL_DAYS } from "@/lib/stripe-config";

/** How many days before a trial ends the reminder goes out. */
const REMINDER_DAYS = 3;

// Vercel Cron: runs daily at 09:00 UTC
// Configured in vercel.json: /api/cron/trial-expiry-reminders
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const DAY = 86_400_000;
  const windowEnd = new Date(now.getTime() + REMINDER_DAYS * DAY);
  // The default trial (no provider, trialEndsAt unset) ends at createdAt +
  // TRIAL_DAYS, the same rule as getSubscriptionInfo in lib/subscription.ts.
  const defaultCreatedAfter = new Date(now.getTime() - TRIAL_DAYS * DAY);
  const defaultCreatedBefore = new Date(
    now.getTime() - (TRIAL_DAYS - REMINDER_DAYS) * DAY,
  );

  // Store trials (apple/google) are reminded by the stores, so they are never selected.
  const candidates = await db.user.findMany({
    where: {
      banned: false,
      OR: [
        // Stripe trials, and any other trial with a recorded end date
        {
          subscriptionStatus: "trialing",
          subscriptionProvider: { notIn: ["apple", "google"] },
          trialEndsAt: { gt: now, lte: windowEnd },
        },
        // Default trial with an explicit end date and no provider
        {
          subscriptionProvider: null,
          trialEndsAt: { gt: now, lte: windowEnd },
        },
        // Default trial: createdAt + TRIAL_DAYS falls inside the window
        {
          subscriptionProvider: null,
          trialEndsAt: null,
          createdAt: { gt: defaultCreatedAfter, lte: defaultCreatedBefore },
        },
      ],
    },
    select: {
      id: true,
      email: true,
      name: true,
      trialEndsAt: true,
      createdAt: true,
      lastTrialReminderAt: true,
      subscriptionProvider: true,
      subscriptionStatus: true,
      subscriptionCancelAtPeriodEnd: true,
    },
  });

  const results = { sent: 0, errors: 0 };
  let checked = 0;

  for (const user of candidates) {
    // A Stripe trial that converts to a paid plan on its own isn't ending
    if (
      user.subscriptionProvider === "stripe" &&
      user.subscriptionStatus === "trialing" &&
      !user.subscriptionCancelAtPeriodEnd
    ) {
      continue;
    }
    const trialEnd =
      user.trialEndsAt ?? new Date(user.createdAt.getTime() + TRIAL_DAYS * DAY);
    // One reminder per trial: a reminder sent inside this trial's window means done
    const windowStart = new Date(trialEnd.getTime() - REMINDER_DAYS * DAY);
    if (user.lastTrialReminderAt && user.lastTrialReminderAt >= windowStart) {
      continue;
    }
    checked++;

    try {
      // Claim the reminder first so two overlapping runs can't both send it
      const claimed = await db.user.updateMany({
        where: {
          id: user.id,
          lastTrialReminderAt: user.lastTrialReminderAt,
        },
        data: { lastTrialReminderAt: now },
      });
      if (claimed.count === 0) continue;

      try {
        await sendTrialExpiringEmail({
          to: user.email,
          name: user.name || "there",
          daysLeft: Math.max(1, Math.ceil((trialEnd.getTime() - now.getTime()) / DAY)),
          trialEndsAt: trialEnd,
        });
      } catch (err) {
        // Release the claim so the next run retries
        await db.user.update({
          where: { id: user.id },
          data: { lastTrialReminderAt: user.lastTrialReminderAt },
        });
        throw err;
      }

      results.sent++;
    } catch {
      results.errors++;
    }
  }

  return NextResponse.json({
    success: true,
    ...results,
    checked,
    processedAt: new Date().toISOString(),
  });
}
