import { toUTCISODate } from "@simple-expenses/utils";
import { colors } from "./theme";

/** The account-side row of a credit card bill payment; the server refuses to edit or delete it on its own. */
export function isBillPayment(tx: { paidInvoiceId?: string | null; isBillPayment?: boolean }): boolean {
  // isBillPayment stays true after the card is deleted; paidInvoiceId covers an older server
  return tx.isBillPayment === true || !!tx.paidInvoiceId;
}

export const BILL_PAYMENT_NOTE = "This is a bill payment. To undo it, undo the payment on the bill.";

/**
 * Whether a bill is a statement to pay yet. A bill's purchases are those of
 * the window that ends on its start date (the server's rule, also behind the
 * dashboard and notifications), so before that day the bill is only "Open".
 * `todayISO` is today's UTC calendar day (yyyy-mm-dd).
 */
export function isStatementIssued(inv: { billStartDate: string | Date }, todayISO: string): boolean {
  return toUTCISODate(inv.billStartDate) <= todayISO;
}

/** A bill that is owed now: its statement is out and something remains. */
export function isBillDue(inv: { billStartDate: string | Date; remainingAmount: number; isPaid: boolean }, todayISO: string): boolean {
  return !inv.isPaid && inv.remainingAmount > 0 && isStatementIssued(inv, todayISO);
}

/** The pill for a bill, the same on the list, the card page and the bill itself. */
export function billStatus(
  inv: { isPaid: boolean; remainingAmount: number; billStartDate: string | Date; paymentDueDate: string | Date },
  todayISO: string,
): { label: string; color: string; bg: string } {
  if (inv.isPaid) return { label: "Paid", color: colors.success, bg: colors.successDim };
  if (inv.remainingAmount <= 0) return { label: "Open", color: colors.textSub, bg: colors.surface2 };
  if (toUTCISODate(inv.paymentDueDate) < todayISO) return { label: "Overdue", color: colors.danger, bg: colors.dangerDim };
  if (!isStatementIssued(inv, todayISO)) return { label: "Open", color: colors.primary, bg: colors.primaryDim };
  return { label: "Due", color: colors.warning, bg: colors.warningDim };
}
