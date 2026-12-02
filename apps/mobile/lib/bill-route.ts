import type { Invoice } from "@simple-expenses/types";

/**
 * The invoice detail screen's route for a bill. A stored bill is addressed by
 * its id; a bill nothing has been paid on has no id yet, so it is the route
 * "open" with the card and period in the query. The card and period go along
 * either way so the screen can fall back to them.
 */
export function billHref(bill: Pick<Invoice, "id" | "creditCardId" | "billEndDate">) {
  return {
    pathname: "/(app)/invoices/[id]" as const,
    params: {
      id: bill.id ?? "open",
      cardId: bill.creditCardId,
      periodEnd: bill.billEndDate,
    },
  };
}
