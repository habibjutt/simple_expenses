import type { QueryClient } from "@tanstack/react-query";

/**
 * Every TanStack Query key the app uses. Keys are nested under a root per
 * resource, so invalidating a root (e.g. `qk.transactions.all`) refreshes
 * every query below it. Never write a key array inline in a screen: add it
 * here so invalidation can find it.
 */
export const qk = {
  me: ["me"] as const,
  dashboard: ["dashboard"] as const,
  subscription: ["subscription"] as const,

  creditCards: {
    all: ["credit-cards"] as const,
    detail: (id: string | undefined) => ["credit-cards", id] as const,
  },
  bankAccounts: {
    all: ["bank-accounts"] as const,
    detail: (id: string | undefined) => ["bank-accounts", id] as const,
  },
  transactions: {
    all: ["transactions"] as const,
    month: (month: number, year: number) => ["transactions", "month", month, year] as const,
    account: (id: string | undefined, month: number, year: number) =>
      ["transactions", "account", id, month, year] as const,
    /** A card's purchases inside one bill window (after, upTo]. */
    cardWindow: (cardId: string | undefined, after: string | null, upTo: string | null) =>
      ["transactions", "card-window", cardId, after, upTo] as const,
  },
  invoices: {
    all: ["invoices"] as const,
    /** The bill list, for one card or (undefined) every card. */
    list: (cardId?: string) => ["invoices", "list", cardId ?? null] as const,
    detail: (id: string | undefined, cardId: string | null, periodEnd: string | null) =>
      ["invoices", "detail", id, cardId, periodEnd] as const,
  },
  categories: {
    all: ["categories"] as const,
    /** undefined = every type */
    byType: (type?: string) => ["categories", type ?? "all"] as const,
  },
  goals: { all: ["goals"] as const },
  spendingLimits: {
    all: ["spending-limits"] as const,
    month: (month: number, year: number) => ["spending-limits", month, year] as const,
  },
  budget: {
    all: ["budget"] as const,
    month: (month: number, year: number) => ["budget", month, year] as const,
  },
  reports: {
    all: ["reports"] as const,
    summary: (month: number, year: number) => ["reports", "summary", month, year] as const,
    trend: (year: number) => ["reports", "trend", year] as const,
    budget: (month: number, year: number) => ["reports", "budget", month, year] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    bills: ["notifications", "bills"] as const,
  },
  revenuecat: {
    offerings: ["revenuecat", "offerings"] as const,
    entitlement: ["revenuecat", "entitlement"] as const,
  },
} as const;

/**
 * After anything that moves money or changes what is owed: a transaction
 * added, edited or deleted, a transfer, a bill paid or unpaid, an invoice
 * deleted, a card or account created, edited or deleted.
 */
export function invalidateMoney(queryClient: QueryClient): Promise<void> {
  const roots = [
    qk.creditCards.all,
    qk.bankAccounts.all,
    qk.transactions.all,
    qk.invoices.all,
    qk.dashboard,
    qk.reports.all,
    qk.budget.all,
    qk.spendingLimits.all,
    qk.notifications.all,
  ];
  return Promise.all(roots.map((queryKey) => queryClient.invalidateQueries({ queryKey }))).then(
    () => undefined,
  );
}

/** After a category is created, renamed or deleted (names show on transactions and budgets too). */
export function invalidateCategories(queryClient: QueryClient): Promise<void> {
  const roots = [
    qk.categories.all,
    qk.transactions.all,
    qk.spendingLimits.all,
    qk.budget.all,
    qk.reports.all,
  ];
  return Promise.all(roots.map((queryKey) => queryClient.invalidateQueries({ queryKey }))).then(
    () => undefined,
  );
}
