/**
 * lib/plan-guards.ts
 *
 * Reusable guard functions that check whether a user is allowed to perform
 * a given action based on their current plan tier.
 *
 * Each guard returns a GuardResult. Server actions should call the guard and
 * return { error, planLimitReached: true, requiredPlan } when !allowed.
 *
 * A guard only checks. Parallel creates all pass it before any of them
 * inserts, so a create that counts against a limit runs its guard and its
 * inserts inside withUserPlanLock.
 */

import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { getEffectivePlan } from "@/lib/subscription";
import { getPlanLimits, type EffectivePlan, type PlanTier } from "@/lib/plans";
import { LockTimeoutError } from "@/lib/services/errors";

export interface GuardResult {
  allowed: boolean;
  /** Human-readable reason shown to the user (only set when !allowed) */
  reason?: string;
  /** How many the user currently has (for count-based limits) */
  currentCount?: number;
  /** The plan's limit (null = unlimited) */
  limit?: number | null;
  /** The minimum plan tier required to perform this action */
  requiredPlan?: PlanTier;
}

// ─── Plan lock ────────────────────────────────────────────────────────────────

/** What withUserPlanLock hands to its callback, and what the guards accept. */
export interface PlanLock {
  /** The transaction that holds the lock. Run every query of the callback on it. */
  tx: Prisma.TransactionClient;
  /** The user's effective plan, looked up before the transaction opened. */
  plan: EffectivePlan;
}

/** What the guards count with: `db`, or the transaction of a PlanLock. */
type GuardDb = Pick<typeof db, "credit_card" | "bank_account" | "transaction">;

/**
 * Runs `fn` in a transaction that holds a per-user Postgres advisory lock, so
 * a create can check a plan limit and insert as one step. Without it, parallel
 * requests all count the same rows before any of them inserts, and all pass.
 *
 * A request for the same user waits here until the transaction ahead of it
 * ends, then counts what that one inserted (READ COMMITTED: each statement
 * sees whatever has been committed by then). Throwing from `fn` rolls
 * everything back and releases the lock.
 *
 * Inside `fn`:
 *  - Run every query on `lock.tx` and pass `lock` to the guards. A query on
 *    `db` needs a second pooled connection, but waiting requests hold the
 *    connections, so the one that holds the lock can't get one and every
 *    request times out. That is why the plan is looked up here, before the
 *    transaction opens.
 *  - Don't open a nested `$transaction`; `lock.tx` is already one.
 *  - Don't await anything slow (a request body, the network): the lock and a
 *    connection are held until `fn` returns.
 *
 * If the lock or a connection can't be had within the timeout, or `fn` runs
 * past it (Prisma P2028), nothing is changed and a LockTimeoutError is thrown
 * (v1: 503 with Retry-After) instead of a raw Prisma error.
 */
export async function withUserPlanLock<T>(
  userId: string,
  fn: (lock: PlanLock) => Promise<T>,
): Promise<T> {
  const plan = await getEffectivePlan(userId);

  try {
    return await db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`plan-limits:${userId}`}, 0))`;
        return fn({ tx, plan });
      },
      // Time spent waiting for the lock counts towards the timeout, and a burst
      // queues for pooled connections too. The defaults (2s and 5s) are too short
      // for a large one.
      { maxWait: 10_000, timeout: 10_000 },
    );
  } catch (error) {
    // P2028: the transaction couldn't start in time, or ran out of time
    if ((error as { code?: unknown } | null)?.code === "P2028") {
      throw new LockTimeoutError();
    }
    throw error;
  }
}

// ─── Credit Cards ─────────────────────────────────────────────────────────────

export async function checkCanAddCreditCard(
  userId: string,
  lock?: PlanLock,
): Promise<GuardResult> {
  const plan = lock?.plan ?? (await getEffectivePlan(userId));
  const limits = getPlanLimits(plan);

  if (limits.creditCards === null) return { allowed: true };

  const client: GuardDb = lock?.tx ?? db;
  const count = await client.credit_card.count({ where: { userId } });

  if (count >= limits.creditCards) {
    return {
      allowed: false,
      reason: `Your ${plan === "free" ? "Free" : "current"} plan allows up to ${limits.creditCards} credit card${limits.creditCards === 1 ? "" : "s"}. You already have ${count}.`,
      currentCount: count,
      limit: limits.creditCards,
      requiredPlan: "pro",
    };
  }

  return { allowed: true, currentCount: count, limit: limits.creditCards };
}

// ─── Bank Accounts ────────────────────────────────────────────────────────────

export async function checkCanAddBankAccount(
  userId: string,
  lock?: PlanLock,
): Promise<GuardResult> {
  const plan = lock?.plan ?? (await getEffectivePlan(userId));
  const limits = getPlanLimits(plan);

  if (limits.bankAccounts === null) return { allowed: true };

  const client: GuardDb = lock?.tx ?? db;
  const count = await client.bank_account.count({ where: { userId } });

  if (count >= limits.bankAccounts) {
    return {
      allowed: false,
      reason: `Your ${plan === "free" ? "Free" : "current"} plan allows up to ${limits.bankAccounts} bank account${limits.bankAccounts === 1 ? "" : "s"}. You already have ${count}.`,
      currentCount: count,
      limit: limits.bankAccounts,
      requiredPlan: "pro",
    };
  }

  return { allowed: true, currentCount: count, limit: limits.bankAccounts };
}

// ─── Transactions ─────────────────────────────────────────────────────────────

/**
 * Counts the user-initiated transactions created in the current calendar
 * month (UTC), whatever date each one carries. Counting by `date` instead
 * would let a user create entries back-dated to last month, which don't count
 * yet, and then edit their dates into this month to go over the cap.
 * Excludes:
 *  - Cron-generated recurring instances (parentRecurringId IS NOT NULL)
 *  - Installment child records (installmentNumber > 0 AND parentTransactionId IS NOT NULL),
 *    so an installment purchase counts once, through its parent row
 */
async function countMonthlyTransactions(
  userId: string,
  client: GuardDb = db,
): Promise<number> {
  const now = new Date();
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const monthEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  );

  // Get user's account IDs for join-free counting
  const [cardIds, accountIds] = await Promise.all([
    client.credit_card.findMany({ where: { userId }, select: { id: true } }),
    client.bank_account.findMany({ where: { userId }, select: { id: true } }),
  ]);

  const cardIdList = cardIds.map((c) => c.id);
  const accountIdList = accountIds.map((a) => a.id);

  return client.transaction.count({
    where: {
      createdAt: { gte: monthStart, lt: monthEnd },
      // Belongs to the user (at least one account matches)
      OR: [
        cardIdList.length > 0 ? { creditCardId: { in: cardIdList } } : {},
        accountIdList.length > 0
          ? { bankAccountId: { in: accountIdList } }
          : {},
      ],
      // Exclude cron-generated recurring instances
      parentRecurringId: null,
      // Bill payments are records of a payment, not something the user added
      isBillPayment: false,
      // Exclude installment child records; the parent row stands for the purchase
      NOT: {
        AND: [
          { parentTransactionId: { not: null } },
          { installmentNumber: { gt: 0 } },
        ],
      },
    },
  });
}

export async function checkCanAddTransaction(
  userId: string,
  lock?: PlanLock,
): Promise<GuardResult> {
  const plan = lock?.plan ?? (await getEffectivePlan(userId));
  const limits = getPlanLimits(plan);

  if (limits.transactionsPerMonth === null) return { allowed: true };

  const client: GuardDb = lock?.tx ?? db;

  // Block transactions if the user has exceeded their account or card limits.
  // They must delete the excess data before they can add new transactions.
  const [cardCount, accountCount] = await Promise.all([
    limits.creditCards !== null
      ? client.credit_card.count({ where: { userId } })
      : Promise.resolve(0),
    limits.bankAccounts !== null
      ? client.bank_account.count({ where: { userId } })
      : Promise.resolve(0),
  ]);

  if (limits.creditCards !== null && cardCount > limits.creditCards) {
    return {
      allowed: false,
      reason: `You have ${cardCount} credit card${cardCount === 1 ? "" : "s"} but the Free plan allows ${limits.creditCards}. Delete the excess card${cardCount - limits.creditCards === 1 ? "" : "s"} to continue adding transactions.`,
      currentCount: cardCount,
      limit: limits.creditCards,
      requiredPlan: "pro",
    };
  }

  if (limits.bankAccounts !== null && accountCount > limits.bankAccounts) {
    return {
      allowed: false,
      reason: `You have ${accountCount} bank account${accountCount === 1 ? "" : "s"} but the Free plan allows ${limits.bankAccounts}. Delete the excess account${accountCount - limits.bankAccounts === 1 ? "" : "s"} to continue adding transactions.`,
      currentCount: accountCount,
      limit: limits.bankAccounts,
      requiredPlan: "pro",
    };
  }

  const count = await countMonthlyTransactions(userId, client);

  if (count >= limits.transactionsPerMonth) {
    return {
      allowed: false,
      reason: `Your Free plan allows up to ${limits.transactionsPerMonth} transactions per month. You've used ${count} this month.`,
      currentCount: count,
      limit: limits.transactionsPerMonth,
      requiredPlan: "pro",
    };
  }

  return {
    allowed: true,
    currentCount: count,
    limit: limits.transactionsPerMonth,
  };
}

// ─── Exports ─────────────────────────────────────────────────────────────────

export async function checkCanExport(
  userId: string,
  format: "csv" | "pdf",
): Promise<GuardResult> {
  const plan = await getEffectivePlan(userId);
  const limits = getPlanLimits(plan);

  const allowed = format === "csv" ? limits.csvExport : limits.pdfExport;

  if (!allowed) {
    return {
      allowed: false,
      reason: `${format.toUpperCase()} export is available on the Premium plan. Upgrade to download your data.`,
      requiredPlan: "premium",
    };
  }

  return { allowed: true };
}

// ─── Composite: "Is user over limits?" ───────────────────────────────────────

/**
 * Returns whether a user currently exceeds the limits of their plan in *any* dimension.
 * Useful for the subscription banner and blocking status.
 */
export async function getUserOverLimitStatus(userId: string): Promise<{
  overCreditCards: boolean;
  overBankAccounts: boolean;
  overTransactions: boolean;
  creditCardCount: number;
  bankAccountCount: number;
  transactionCount: number;
  creditCardLimit: number | null;
  bankAccountLimit: number | null;
  transactionLimit: number | null;
}> {
  const plan = await getEffectivePlan(userId);
  const limits = getPlanLimits(plan);

  const [creditCardCount, bankAccountCount, transactionCount] =
    await Promise.all([
      db.credit_card.count({ where: { userId } }),
      db.bank_account.count({ where: { userId } }),
      countMonthlyTransactions(userId),
    ]);

  return {
    overCreditCards:
      limits.creditCards !== null && creditCardCount > limits.creditCards,
    overBankAccounts:
      limits.bankAccounts !== null && bankAccountCount > limits.bankAccounts,
    overTransactions:
      limits.transactionsPerMonth !== null &&
      transactionCount > limits.transactionsPerMonth,
    creditCardCount,
    bankAccountCount,
    transactionCount,
    creditCardLimit: limits.creditCards,
    bankAccountLimit: limits.bankAccounts,
    transactionLimit: limits.transactionsPerMonth,
  };
}
