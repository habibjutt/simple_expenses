import { z } from "zod";
import { sanitizeString } from "@/lib/sanitize";
import { MAX_AMOUNT, plainNumber } from "./credit-card";

export const BankAccountSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100, "Name is too long")
    .transform(sanitizeString),
  initialBalance: plainNumber("Initial balance").pipe(
    z
      .number()
      .min(0, "Initial balance cannot be negative")
      .max(MAX_AMOUNT, "Initial balance is too large"),
  ),
  currency: z.string().default("AED"),
});

export type BankAccountInput = z.infer<typeof BankAccountSchema>;
