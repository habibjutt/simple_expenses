import { DEFAULT_CURRENCY } from "@simple-expenses/types";
import { db } from "@/lib/db";

/**
 * The user's preferred currency, for anything not tied to one card or account
 * (totals, exports, a new card or account created without a currency).
 */
export async function getPreferredCurrency(userId: string): Promise<string> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { preferredCurrency: true },
  });
  return user?.preferredCurrency ?? DEFAULT_CURRENCY;
}
