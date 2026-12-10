/**
 * lib/services/credit-cards.ts
 *
 * Creating, editing and deleting a user's credit cards. The server actions
 * (app/api/credit-card-action.ts) and the v1 routes (app/api/v1/credit-cards)
 * both call these, so the two can't drift apart. Failures are thrown as the
 * ServiceErrors in ./errors.
 */

import { checkCanAddCreditCard, withUserPlanLock } from "@/lib/plan-guards";
import { CreditCardSchema } from "@/lib/validations/credit-card";
import { SUPPORTED_CURRENCIES } from "@simple-expenses/types";
import { getPreferredCurrency } from "@/lib/preferred-currency";
import { NotFoundError, PlanLimitError, ValidationError } from "./errors";

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new ValidationError("Invalid JSON body");
  }
  return input as Record<string, unknown>;
}

/** Checks a card's fields the way the web form is checked. */
function parseCreditCard(fields: Record<string, unknown>) {
  const parse = CreditCardSchema.safeParse(fields);
  if (!parse.success) throw new ValidationError(parse.error.issues[0].message);
  const data = parse.data;

  // The schema checks the length before it strips tags and trims, so a name of
  // only spaces or tags gets through as ""
  if (!data.name) throw new ValidationError("Name is required");
  if (!SUPPORTED_CURRENCIES.some((c) => c.code === data.currency)) {
    throw new ValidationError("Invalid currency code");
  }
  return data;
}

/** Adds a card for the user. Throws PlanLimitError at the plan's card limit. */
export async function createCreditCard(userId: string, input: unknown) {
  // Checked before the input, so a user at the limit is told so whatever they send
  const guard = await checkCanAddCreditCard(userId);
  if (!guard.allowed) throw new PlanLimitError(guard);

  const fields = asRecord(input);
  const data = parseCreditCard({
    ...fields,
    currency: fields.currency ?? (await getPreferredCurrency(userId)),
  });

  // Parallel requests all pass the check above before any of them inserts, so
  // check again, and insert, under the user's plan lock
  return withUserPlanLock(userId, async (lock) => {
    const lockedGuard = await checkCanAddCreditCard(userId, lock);
    if (!lockedGuard.allowed) throw new PlanLimitError(lockedGuard);

    return lock.tx.credit_card.create({
      // A new card has all of its limit available
      data: { ...data, availableBalance: data.cardLimit, userId },
    });
  });
}

/**
 * Edits a card. Fields missing from `input` keep their value, so the v1 API
 * can send only the ones that change.
 */
export async function updateCreditCard(
  userId: string,
  cardId: string,
  input: unknown,
) {
  // Under the user's lock because creating a transaction reads the card's
  // available balance and writes it back, which would undo a limit change made
  // in between
  return withUserPlanLock(userId, async ({ tx }) => {
    const card = await tx.credit_card.findFirst({
      where: { id: cardId, userId },
    });
    if (!card) throw new NotFoundError("Credit card not found");

    const data = parseCreditCard({
      name: card.name,
      billGenerationDate: card.billGenerationDate,
      paymentDate: card.paymentDate,
      cardLimit: card.cardLimit,
      currency: card.currency,
      ...asRecord(input),
    });

    // What's been spent on the card so far. A limit under that would leave the
    // available balance negative.
    const used = card.cardLimit - card.availableBalance;
    if (Math.round(data.cardLimit * 100) < Math.round(used * 100)) {
      throw new ValidationError(
        "Limit can't be lower than the amount already used",
      );
    }
    // Its transactions are in the old currency and nothing converts them
    if (
      data.currency !== card.currency &&
      (await tx.transaction.count({ where: { creditCardId: cardId } })) > 0
    ) {
      throw new ValidationError(
        "Currency can't be changed once the card has transactions",
      );
    }

    return tx.credit_card.update({
      where: { id: cardId },
      data: {
        ...data,
        // A higher limit makes that much more available, a lower one that much less
        availableBalance: { increment: data.cardLimit - card.cardLimit },
      },
    });
  });
}

/** Deletes a card and, with it, its transactions and invoices (onDelete: Cascade). */
export async function deleteCreditCard(userId: string, cardId: string) {
  // Under the user's lock, so it can't race a transaction being written
  const count = await withUserPlanLock(userId, async ({ tx }) => {
    const result = await tx.credit_card.deleteMany({
      where: { id: cardId, userId },
    });
    return result.count;
  });
  if (count === 0) throw new NotFoundError("Credit card not found");
}
