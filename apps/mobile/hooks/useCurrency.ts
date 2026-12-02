import { useQuery } from "@tanstack/react-query";
import { auth } from "@simple-expenses/api";
import { qk } from "../lib/query-keys";

/** Shown until the profile loads; also formatCurrency's own default. */
const FALLBACK_CURRENCY = "AED";

/**
 * The signed-in user's preferred currency, for totals that aren't tied to one
 * account (reports, budgets, goals). A row that belongs to a card or account
 * should use that account's own currency instead.
 *
 * Shares the qk.me query with the screens that already read the profile, so
 * after changing the currency, invalidate qk.me to update every screen.
 */
export function useCurrency(): string {
  const { data: me } = useQuery({
    queryKey: qk.me,
    queryFn: () => auth.me(),
  });
  return me?.preferredCurrency ?? FALLBACK_CURRENCY;
}
