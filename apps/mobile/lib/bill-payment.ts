/** The account-side row of a credit card bill payment; the server refuses to edit or delete it on its own. */
export function isBillPayment(tx: { paidInvoiceId?: string | null; isBillPayment?: boolean }): boolean {
  // isBillPayment stays true after the card is deleted; paidInvoiceId covers an older server
  return tx.isBillPayment === true || !!tx.paidInvoiceId;
}

export const BILL_PAYMENT_NOTE = "This is a bill payment. To undo it, undo the payment on the bill.";
