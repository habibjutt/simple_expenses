import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isCronAuthorized } from "@/lib/cron-auth";
import { withUserPlanLock } from "@/lib/plan-guards";
import { ServiceError } from "@/lib/services/errors";
import {
  assertAccountCanChange,
  assertCardCanChange,
  computeNextRecurDate,
} from "@/lib/services/transactions";

// Vercel Cron: runs daily at 00:00 UTC
// Configured in vercel.json: /api/cron/recurring-transactions
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  // Validate cron secret to prevent unauthorized invocations
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Stored dates are UTC-midnight calendar days
  const now = new Date();
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

  // Find all active recurring templates due today or overdue (nextRecurDate
  // before the start of tomorrow, i.e. on or before today)
  const dueTemplates = await db.transaction.findMany({
    where: {
      isRecurring: true,
      isRecurringActive: true,
      nextRecurDate: { lt: tomorrow },
    },
    select: {
      id: true,
      creditCard: { select: { userId: true } },
      bankAccount: { select: { userId: true } },
    },
  });

  const results = { created: 0, paused: 0, errors: 0 };

  for (const due of dueTemplates) {
    const userId = due.creditCard?.userId ?? due.bankAccount?.userId;
    if (!userId) continue;

    try {
      // Each instance and its balance change run under the user's plan lock,
      // the same one their own creates, edits and deletes take, so the cron
      // can't race them. The template and the account are read inside it.
      const outcome = await withUserPlanLock(userId, async ({ tx }) => {
        const template = await tx.transaction.findUnique({
          where: { id: due.id },
          include: { creditCard: true, bankAccount: true },
        });
        // Deleted, paused or already handled while this run waited
        if (
          !template ||
          !template.isRecurring ||
          !template.isRecurringActive ||
          !template.recurringFrequency ||
          (template.nextRecurDate && template.nextRecurDate >= tomorrow)
        ) {
          return "skipped" as const;
        }

        const pause = async () => {
          await tx.transaction.update({
            where: { id: template.id },
            data: { isRecurringActive: false },
          });
          return "paused" as const;
        };

        // Check if end date has passed
        if (template.recurringEndDate && template.recurringEndDate < today) {
          return pause();
        }

        const instanceDate = template.nextRecurDate ?? today;
        const nextDate = computeNextRecurDate(
          instanceDate,
          template.recurringFrequency,
          template.date.getUTCDate(),
        );

        // Deactivate if next date would exceed end date
        const willExpire = !!(
          template.recurringEndDate && nextDate > template.recurringEndDate
        );

        // The repeat takes the template's type, so recurring income stays income
        const instance = {
          name: template.name,
          amount: template.amount,
          date: instanceDate,
          category: template.category,
          notes: template.notes,
          type: template.type,
          installments: 1,
          parentRecurringId: template.id,
        };

        if (template.creditCardId && template.creditCard) {
          try {
            assertCardCanChange(template.creditCard, template.amount);
          } catch (error) {
            if (error instanceof ServiceError) return pause();
            throw error;
          }
          await tx.transaction.create({
            data: { ...instance, creditCardId: template.creditCardId },
          });
          await tx.credit_card.update({
            where: { id: template.creditCardId },
            data: { availableBalance: { decrement: template.amount } },
          });
        } else if (template.bankAccountId && template.bankAccount) {
          try {
            assertAccountCanChange(template.bankAccount, template.amount);
          } catch (error) {
            if (error instanceof ServiceError) return pause();
            throw error;
          }
          await tx.transaction.create({
            data: { ...instance, bankAccountId: template.bankAccountId },
          });
          await tx.bank_account.update({
            where: { id: template.bankAccountId },
            data: { currentBalance: { decrement: template.amount } },
          });
        } else {
          return "skipped" as const;
        }

        await tx.transaction.update({
          where: { id: template.id },
          data: { nextRecurDate: nextDate, isRecurringActive: !willExpire },
        });
        return "created" as const;
      });

      if (outcome === "created") results.created++;
      else if (outcome === "paused") results.paused++;
    } catch {
      results.errors++;
    }
  }

  return NextResponse.json({
    success: true,
    ...results,
    processedAt: new Date().toISOString(),
  });
}
