import { z } from "zod";
import { sanitizeString } from "@/lib/sanitize";

/** The largest amount a card limit or account balance may hold. */
export const MAX_AMOUNT = 1e12;

/**
 * A number from a JSON number or a plain decimal string ("100", "-5.25",
 * ".5"), which is what the web forms send. Everything else is refused rather
 * than coerced: arrays, booleans, null, "", " 100 ", "0x10", "1e3".
 */
export function plainNumber(label: string) {
  return z.preprocess(
    (value) => {
      if (typeof value === "number") return value;
      if (typeof value === "string" && /^-?(\d+\.?\d*|\.\d+)$/.test(value)) {
        return Number(value);
      }
      return Number.NaN;
    },
    // z.number() also refuses NaN and Infinity, such as 1e999
    z.number({ error: `${label} must be a number` }),
  );
}

export const CreditCardSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name is too long")
    .transform(sanitizeString),
  billGenerationDate: plainNumber("Bill generation date").pipe(
    z
      .number()
      .int("Bill generation date must be a whole number")
      .min(1, "Bill generation date must be between 1 and 31")
      .max(31, "Bill generation date must be between 1 and 31"),
  ),
  paymentDate: plainNumber("Payment date").pipe(
    z
      .number()
      .int("Payment date must be a whole number")
      .min(1, "Payment date must be between 1 and 31")
      .max(31, "Payment date must be between 1 and 31"),
  ),
  cardLimit: plainNumber("Card limit").pipe(
    z
      .number()
      .positive("Card limit must be greater than 0")
      .max(MAX_AMOUNT, "Card limit is too large"),
  ),
  // Create fills in the user's preferred currency when it is left out
  currency: z.string(),
});

export type CreditCardInput = z.infer<typeof CreditCardSchema>;
