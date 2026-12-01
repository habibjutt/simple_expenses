/**
 * lib/services/onboarding.ts
 *
 * Finishing the first-run setup. The server action (app/api/user-action.ts)
 * and the v1 route (app/api/v1/user/onboarding) both call this, so web and
 * mobile mark it done the same way. Failures are thrown as the ServiceErrors
 * in ./errors.
 */

import { SUPPORTED_CURRENCIES } from "@simple-expenses/types";
import { db } from "@/lib/db";
import { ValidationError } from "./errors";

/**
 * Marks the user's onboarding done, and sets their preferred currency if one is
 * given. Safe to call again: it just sets the flag once more.
 */
export async function completeOnboarding(
  userId: string,
  input: { currency?: unknown } = {},
): Promise<{ onboardingCompleted: true; preferredCurrency: string }> {
  let currency: string | undefined;
  if (input.currency !== undefined && input.currency !== null) {
    if (
      typeof input.currency !== "string" ||
      !SUPPORTED_CURRENCIES.some((c) => c.code === input.currency)
    ) {
      throw new ValidationError("Invalid currency code");
    }
    currency = input.currency;
  }

  const user = await db.user.update({
    where: { id: userId },
    data: {
      onboardingCompleted: true,
      ...(currency ? { preferredCurrency: currency } : {}),
    },
    select: { preferredCurrency: true },
  });
  return {
    onboardingCompleted: true,
    preferredCurrency: user.preferredCurrency,
  };
}
