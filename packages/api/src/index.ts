import type {
  User,
  CreditCard,
  BankAccount,
  Transaction,
  Invoice,
  Category,
  CreateCreditCardInput,
  UpdateCreditCardInput,
  CreateBankAccountInput,
  UpdateBankAccountInput,
  CreateTransactionInput,
  UpdateTransactionInput,
  CreateCategoryInput,
  UpdateCategoryInput,
  LoginInput,
  SignupInput,
  SpendingLimit,
  CreateSpendingLimitInput,
  SavingsGoal,
  CreateSavingsGoalInput,
  UpdateSavingsGoalInput,
  ReportSummary,
  ReportTrend,
  ReportBudget,
  BillNotifications,
  Dashboard,
  Subscription,
} from "@simple-expenses/types";

import {
  userSchema,
  creditCardSchema,
  bankAccountSchema,
  transactionSchema,
  invoiceSchema,
  categorySchema,
  spendingLimitSchema,
  savingsGoalSchema,
  reportSummarySchema,
  reportTrendSchema,
  reportBudgetSchema,
  billNotificationsSchema,
  dashboardSchema,
  subscriptionSchema,
} from "@simple-expenses/types";

import { z } from "zod";

// ---------------------------------------------------------------------------
// Client configuration
// ---------------------------------------------------------------------------

export interface ApiClientConfig {
  baseUrl: string;
  getToken: () => Promise<string | null>;
  onUnauthorized?: () => void;
}

let _config: ApiClientConfig | null = null;

export function configureApiClient(config: ApiClientConfig) {
  _config = config;
}

function getConfig(): ApiClientConfig {
  if (!_config)
    throw new Error(
      "API client not configured. Call configureApiClient() first.",
    );
  return _config;
}

// ---------------------------------------------------------------------------
// Core fetch wrapper
// ---------------------------------------------------------------------------

interface RequestOptions<T> extends RequestInit {
  schema?: z.ZodType<T>;
}

/** How long a request may take, from sending it to its body being read. */
export const REQUEST_TIMEOUT_MS = 15_000;

export const TIMEOUT_MESSAGE =
  "The server took too long to respond. Check your connection and try again.";

/** For a change (POST, PUT...) the server may have received and saved. */
export const WRITE_TIMEOUT_MESSAGE =
  "The server took too long to respond. Your change may still have been saved — check before trying again.";

async function request<T>(
  path: string,
  options: RequestOptions<T> = {},
  skipAuth = false,
): Promise<T> {
  const { schema, ...fetchOptions } = options;
  const config = getConfig();
  const token = skipAuth ? null : await config.getToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(fetchOptions.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // One timer covers sending the request and reading its body. It aborts the
  // fetch, or the caller's own signal does.
  const { signal: callerSignal, ...rest } = fetchOptions;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener("abort", onCallerAbort, { once: true });
  }

  try {
    return await send();
  } catch (error) {
    if (timedOut) {
      const method = (rest.method ?? "GET").toUpperCase();
      throw new Error(
        method === "GET" || method === "HEAD"
          ? TIMEOUT_MESSAGE
          : WRITE_TIMEOUT_MESSAGE,
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener("abort", onCallerAbort);
  }

  async function send(): Promise<T> {
    const response = await fetch(`${config.baseUrl}${path}`, {
      ...rest,
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      let message = `Request failed: ${response.status}`;
      const details: ApiErrorDetails = {};
      try {
        // v1 routes answer { error, code? }; Better Auth answers { message, code }
        const body = (await response.json()) as Record<string, unknown>;
        const text = body?.error ?? body?.message;
        if (typeof text === "string" && text) message = text;
        if (typeof body?.code === "string") details.code = body.code;
        if (body?.planLimitReached === true) {
          details.planLimitReached = true;
          if (typeof body.requiredPlan === "string") {
            details.requiredPlan = body.requiredPlan;
          }
        }
      } catch {
        // ignore parse error
      }

      // A 401 on a request that carried a token means the session has ended. One
      // without a token, such as a wrong password at login, is just an error to show.
      if (response.status === 401 && token) config.onUnauthorized?.();
      throw new ApiError(message, response.status, details);
    }

    // 204 No Content
    if (response.status === 204) return undefined as T;

    const data = await response.json();

    // Runtime validation when a Zod schema is provided
    if (schema) {
      const result = schema.safeParse(data);
      if (!result.success) {
        console.warn(
          `[API] Response validation failed for ${path}:`,
          result.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join(", "),
        );
        // Return raw data as fallback — don't crash the app for validation mismatches
        return data as T;
      }
      return result.data;
    }

    return data as T;
  }
}

/** What a failed response carries besides its message. */
export interface ApiErrorDetails {
  /** A machine-readable reason, such as EMAIL_NOT_VERIFIED at login. */
  code?: string;
  /** The 403 a plan limit gives; requiredPlan is the plan that lifts it. */
  planLimitReached?: boolean;
  requiredPlan?: string;
}

export class ApiError extends Error {
  readonly code?: string;
  readonly planLimitReached: boolean;
  readonly requiredPlan?: string;

  constructor(
    message: string,
    public readonly status: number,
    details: ApiErrorDetails = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.code = details.code;
    this.planLimitReached = details.planLimitReached ?? false;
    this.requiredPlan = details.requiredPlan;
  }
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

const loginResponseSchema = z.object({ user: userSchema, token: z.string() });
const signupResponseSchema = z.object({ requiresVerification: z.boolean() });
const deleteAccountInfoSchema = z.object({
  hasPassword: z.boolean(),
  storeSubscription: z.enum(["apple", "google"]).nullable(),
  // Older servers don't send it
  appleSignIn: z.boolean().optional().default(false),
});

export interface LoginResponse {
  user: User;
  token: string;
}

/** Signing up gives no session: the user verifies their email, then logs in. */
export interface SignupResponse {
  requiresVerification: boolean;
}

/** What deleting the account asks for. */
export interface DeleteAccountInfo {
  /** The account has a password, so deleting needs it; otherwise the email. */
  hasPassword: boolean;
  /**
   * The store the user's subscription is with, if it's the App Store or Google
   * Play. Deleting the account doesn't cancel it; they do that in the store.
   */
  storeSubscription: "apple" | "google" | null;
  /** The account uses Sign in with Apple, so deleting it revokes that (iOS asks Apple for a code). */
  appleSignIn: boolean;
}

export interface DeleteAccountInput {
  password?: string;
  email?: string;
  /** From a fresh Sign in with Apple, so the server can revoke the user's Apple tokens. */
  appleAuthorizationCode?: string;
}

export const auth = {
  async login(input: LoginInput): Promise<LoginResponse> {
    return request<LoginResponse>(
      "/api/v1/auth/login",
      {
        method: "POST",
        body: JSON.stringify(input),
        schema: loginResponseSchema,
      },
      true,
    );
  },

  async signup(input: SignupInput): Promise<SignupResponse> {
    return request<SignupResponse>(
      "/api/v1/auth/signup",
      {
        method: "POST",
        body: JSON.stringify(input),
        schema: signupResponseSchema,
      },
      true,
    );
  },

  async resendVerification(email: string): Promise<void> {
    return request<void>(
      "/api/v1/auth/resend-verification",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      },
      true,
    );
  },

  async forgotPassword(email: string): Promise<void> {
    return request<void>(
      "/api/v1/auth/forgot-password",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      },
      true,
    );
  },

  async me(): Promise<User> {
    return request<User>("/api/v1/auth/me", { schema: userSchema });
  },

  async updateProfile(data: { name: string }): Promise<{ name: string }> {
    return request<{ name: string }>("/api/v1/auth/profile", {
      method: "PUT",
      body: JSON.stringify(data),
      schema: z.object({ name: z.string() }),
    });
  },

  /**
   * Changing the password signs out every session, this one included. The
   * token returned belongs to the new session; store it in place of the old one.
   */
  async changePassword(data: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ success: boolean; token: string | null }> {
    return request<{ success: boolean; token: string | null }>(
      "/api/v1/auth/change-password",
      {
        method: "POST",
        body: JSON.stringify(data),
        schema: z.object({
          success: z.boolean(),
          token: z.string().nullable(),
        }),
      },
    );
  },

  async updateCurrency(
    currency: string,
  ): Promise<{ preferredCurrency: string }> {
    return request<{ preferredCurrency: string }>("/api/v1/auth/currency", {
      method: "PUT",
      body: JSON.stringify({ currency }),
      schema: z.object({ preferredCurrency: z.string() }),
    });
  },

  /** Marks the first-run setup done, optionally setting the preferred currency. */
  async completeOnboarding(
    currency?: string,
  ): Promise<{ onboardingCompleted: boolean; preferredCurrency: string }> {
    return request<{ onboardingCompleted: boolean; preferredCurrency: string }>(
      "/api/v1/user/onboarding",
      {
        method: "POST",
        body: JSON.stringify(currency ? { currency } : {}),
        schema: z.object({
          onboardingCompleted: z.boolean(),
          preferredCurrency: z.string(),
        }),
      },
    );
  },

  async updateBillReminderDays(
    days: number,
  ): Promise<{ billReminderDays: number }> {
    return request<{ billReminderDays: number }>("/api/v1/user/preferences", {
      method: "PATCH",
      body: JSON.stringify({ billReminderDays: days }),
      schema: z.object({ billReminderDays: z.number() }),
    });
  },

  async logout(): Promise<void> {
    return request<void>("/api/v1/auth/logout", { method: "POST" });
  },

  async deleteAccountInfo(): Promise<DeleteAccountInfo> {
    return request<DeleteAccountInfo>("/api/v1/user", {
      schema: deleteAccountInfoSchema,
    });
  },

  /**
   * Permanently deletes the account and all its data, which ends every
   * session. Needs the password if the account has one, else its email.
   */
  async deleteAccount(
    input: DeleteAccountInput,
  ): Promise<{ success: boolean }> {
    return request<{ success: boolean }>("/api/v1/user", {
      method: "DELETE",
      body: JSON.stringify(input),
      schema: z.object({ success: z.boolean() }),
    });
  },
};

// ---------------------------------------------------------------------------
// Credit Cards
// ---------------------------------------------------------------------------

export const creditCards = {
  async list(): Promise<CreditCard[]> {
    return request<CreditCard[]>("/api/v1/credit-cards", {
      schema: z.array(creditCardSchema),
    });
  },

  async get(id: string): Promise<CreditCard> {
    return request<CreditCard>(`/api/v1/credit-cards/${id}`, {
      schema: creditCardSchema,
    });
  },

  async create(input: CreateCreditCardInput): Promise<CreditCard> {
    return request<CreditCard>("/api/v1/credit-cards", {
      method: "POST",
      body: JSON.stringify(input),
      schema: creditCardSchema,
    });
  },

  async update(id: string, input: UpdateCreditCardInput): Promise<CreditCard> {
    return request<CreditCard>(`/api/v1/credit-cards/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
      schema: creditCardSchema,
    });
  },

  async delete(id: string): Promise<void> {
    return request<void>(`/api/v1/credit-cards/${id}`, { method: "DELETE" });
  },
};

// ---------------------------------------------------------------------------
// Bank Accounts
// ---------------------------------------------------------------------------

export const bankAccounts = {
  async list(): Promise<BankAccount[]> {
    return request<BankAccount[]>("/api/v1/bank-accounts", {
      schema: z.array(bankAccountSchema),
    });
  },

  async get(id: string): Promise<BankAccount> {
    return request<BankAccount>(`/api/v1/bank-accounts/${id}`, {
      schema: bankAccountSchema,
    });
  },

  async create(input: CreateBankAccountInput): Promise<BankAccount> {
    return request<BankAccount>("/api/v1/bank-accounts", {
      method: "POST",
      body: JSON.stringify(input),
      schema: bankAccountSchema,
    });
  },

  async update(
    id: string,
    input: UpdateBankAccountInput,
  ): Promise<BankAccount> {
    return request<BankAccount>(`/api/v1/bank-accounts/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
      schema: bankAccountSchema,
    });
  },

  async delete(id: string): Promise<void> {
    return request<void>(`/api/v1/bank-accounts/${id}`, { method: "DELETE" });
  },
};

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export interface TransactionFilters {
  creditCardId?: string;
  bankAccountId?: string;
  month?: number;
  year?: number;
}

export interface TransferInput {
  fromBankAccountId: string;
  toBankAccountId: string;
  amount: number;
  date: string;
  /** Names both legs ("Transfer to X: description"), as on web. */
  description?: string;
  notes?: string;
}

export interface TransactionSuggestion {
  name: string;
  category: string | null;
  creditCardId: string | null;
  creditCardName: string | null;
  bankAccountId: string | null;
  bankAccountName: string | null;
}

const transactionSuggestionSchema = z.object({
  name: z.string(),
  category: z.string().nullable(),
  creditCardId: z.string().nullable(),
  creditCardName: z.string().nullable(),
  bankAccountId: z.string().nullable(),
  bankAccountName: z.string().nullable(),
});

export const transactions = {
  async list(filters?: TransactionFilters): Promise<Transaction[]> {
    const params = new URLSearchParams();
    if (filters?.creditCardId) params.set("creditCardId", filters.creditCardId);
    if (filters?.bankAccountId)
      params.set("bankAccountId", filters.bankAccountId);
    if (filters?.month) params.set("month", String(filters.month));
    if (filters?.year) params.set("year", String(filters.year));
    const qs = params.toString();
    return request<Transaction[]>(`/api/v1/transactions${qs ? `?${qs}` : ""}`, {
      schema: z.array(transactionSchema),
    });
  },

  async create(input: CreateTransactionInput): Promise<Transaction> {
    return request<Transaction>("/api/v1/transactions", {
      method: "POST",
      body: JSON.stringify(input),
      schema: transactionSchema,
    });
  },

  async update(
    id: string,
    input: UpdateTransactionInput,
  ): Promise<Transaction> {
    return request<Transaction>(`/api/v1/transactions/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
      schema: transactionSchema,
    });
  },

  async transfer(
    input: TransferInput,
  ): Promise<{ success: boolean; amount: number }> {
    return request<{ success: boolean; amount: number }>(
      "/api/v1/transactions/transfer",
      {
        method: "POST",
        body: JSON.stringify(input),
        schema: z.object({ success: z.boolean(), amount: z.number() }),
      },
    );
  },

  /** Pauses or resumes a recurring transaction (the original, not a repeat). */
  async setRecurringActive(id: string, active: boolean): Promise<Transaction> {
    return request<Transaction>(`/api/v1/transactions/${id}/recurring`, {
      method: "PATCH",
      body: JSON.stringify({ active }),
      schema: transactionSchema,
    });
  },

  async delete(id: string): Promise<void> {
    return request<void>(`/api/v1/transactions/${id}`, { method: "DELETE" });
  },

  async getSuggestions(query: string): Promise<TransactionSuggestion[]> {
    const qs = new URLSearchParams({ q: query }).toString();
    return request<TransactionSuggestion[]>(
      `/api/v1/transactions/suggestions?${qs}`,
      { schema: z.array(transactionSuggestionSchema) },
    );
  },
};

// ---------------------------------------------------------------------------
// Invoices
// ---------------------------------------------------------------------------

export const invoices = {
  async list(creditCardId?: string): Promise<Invoice[]> {
    const qs = creditCardId
      ? `?creditCardId=${encodeURIComponent(creditCardId)}`
      : "";
    return request<Invoice[]>(`/api/v1/invoices${qs}`, {
      schema: z.array(invoiceSchema),
    });
  },

  async get(invoiceId: string): Promise<Invoice> {
    return request<Invoice>(`/api/v1/invoices/${invoiceId}`, {
      schema: invoiceSchema,
    });
  },

  async delete(invoiceId: string): Promise<void> {
    return request<void>(`/api/v1/invoices/${invoiceId}`, { method: "DELETE" });
  },

  async pay(input: {
    creditCardId: string;
    /** The bill's billEndDate */
    periodEnd: string;
    bankAccountId: string;
    /** Defaults to what is still owed */
    amount?: number;
  }): Promise<{ success: boolean; amount: number; invoice: Invoice }> {
    return request<{ success: boolean; amount: number; invoice: Invoice }>(
      `/api/v1/invoices/pay`,
      {
        method: "POST",
        body: JSON.stringify(input),
        schema: z.object({
          success: z.boolean(),
          amount: z.number(),
          invoice: invoiceSchema,
        }),
      },
    );
  },

  async unpay(invoiceId: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>(
      `/api/v1/invoices/${invoiceId}/unpay`,
      {
        method: "POST",
        schema: z.object({ success: z.boolean() }),
      },
    );
  },
};

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export const categories = {
  async list(type?: string): Promise<Category[]> {
    const qs = type ? `?type=${encodeURIComponent(type)}` : "";
    return request<Category[]>(`/api/v1/categories${qs}`, {
      schema: z.array(categorySchema),
    });
  },

  async create(input: CreateCategoryInput): Promise<Category> {
    return request<Category>("/api/v1/categories", {
      method: "POST",
      body: JSON.stringify(input),
      schema: categorySchema,
    });
  },

  async update(id: string, input: UpdateCategoryInput): Promise<Category> {
    return request<Category>(`/api/v1/categories/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
      schema: categorySchema,
    });
  },

  async delete(id: string): Promise<void> {
    return request<void>(`/api/v1/categories/${id}`, { method: "DELETE" });
  },

  /** How many transactions and spending limits use the category. */
  async usage(
    id: string,
  ): Promise<{ transactionCount: number; spendingLimitCount: number }> {
    return request(`/api/v1/categories/${id}`, {
      schema: z.object({
        transactionCount: z.number(),
        spendingLimitCount: z.number(),
      }),
    });
  },
};

// ---------------------------------------------------------------------------
// Spending Limits
// ---------------------------------------------------------------------------

export const spendingLimits = {
  async list(month?: number, year?: number): Promise<SpendingLimit[]> {
    const params = new URLSearchParams();
    if (month) params.set("month", String(month));
    if (year) params.set("year", String(year));
    const qs = params.toString();
    return request<SpendingLimit[]>(
      `/api/v1/spending-limits${qs ? `?${qs}` : ""}`,
      {
        schema: z.array(spendingLimitSchema),
      },
    );
  },

  async create(input: CreateSpendingLimitInput): Promise<SpendingLimit> {
    return request<SpendingLimit>("/api/v1/spending-limits", {
      method: "POST",
      body: JSON.stringify(input),
      schema: spendingLimitSchema,
    });
  },

  async delete(id: string): Promise<void> {
    return request<void>(`/api/v1/spending-limits/${id}`, { method: "DELETE" });
  },
};

// ---------------------------------------------------------------------------
// Savings Goals
// ---------------------------------------------------------------------------

export const goals = {
  async list(): Promise<SavingsGoal[]> {
    return request<SavingsGoal[]>("/api/v1/goals", {
      schema: z.array(savingsGoalSchema),
    });
  },

  async get(id: string): Promise<SavingsGoal> {
    return request<SavingsGoal>(`/api/v1/goals/${id}`, {
      schema: savingsGoalSchema,
    });
  },

  async create(input: CreateSavingsGoalInput): Promise<SavingsGoal> {
    return request<SavingsGoal>("/api/v1/goals", {
      method: "POST",
      body: JSON.stringify(input),
      schema: savingsGoalSchema,
    });
  },

  async update(
    id: string,
    input: UpdateSavingsGoalInput,
  ): Promise<SavingsGoal> {
    return request<SavingsGoal>(`/api/v1/goals/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
      schema: savingsGoalSchema,
    });
  },

  async delete(id: string): Promise<void> {
    return request<void>(`/api/v1/goals/${id}`, { method: "DELETE" });
  },

  async contribute(id: string, amount: number): Promise<SavingsGoal> {
    return request<SavingsGoal>(`/api/v1/goals/${id}/contribute`, {
      method: "POST",
      body: JSON.stringify({ amount }),
      schema: savingsGoalSchema,
    });
  },
};

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export const reports = {
  async summary(month?: number, year?: number): Promise<ReportSummary> {
    const params = new URLSearchParams();
    if (month) params.set("month", String(month));
    if (year) params.set("year", String(year));
    const qs = params.toString();
    return request<ReportSummary>(
      `/api/v1/reports/summary${qs ? `?${qs}` : ""}`,
      {
        schema: reportSummarySchema,
      },
    );
  },

  async trend(year?: number): Promise<ReportTrend> {
    const qs = year ? `?year=${year}` : "";
    return request<ReportTrend>(`/api/v1/reports/trend${qs}`, {
      schema: reportTrendSchema,
    });
  },

  async budget(month?: number, year?: number): Promise<ReportBudget> {
    const params = new URLSearchParams();
    if (month) params.set("month", String(month));
    if (year) params.set("year", String(year));
    const qs = params.toString();
    return request<ReportBudget>(
      `/api/v1/reports/budget${qs ? `?${qs}` : ""}`,
      {
        schema: reportBudgetSchema,
      },
    );
  },
};

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export const dashboard = {
  /** Cards, accounts, bills and totals, calculated by the server as on web. */
  async get(): Promise<Dashboard> {
    return request<Dashboard>("/api/v1/dashboard", {
      schema: dashboardSchema,
    });
  },
};

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export const notifications = {
  async bills(): Promise<BillNotifications> {
    return request<BillNotifications>("/api/v1/notifications/bills", {
      schema: billNotificationsSchema,
    });
  },

  /** Hides one bill (its notificationKey) or every bill currently showing. */
  async dismiss(
    target: { id: string } | { all: true },
  ): Promise<{ success: boolean }> {
    return request("/api/v1/notifications/dismiss", {
      method: "POST",
      body: JSON.stringify(target),
      schema: z.object({ success: z.boolean() }),
    });
  },
};

// ---------------------------------------------------------------------------
// Billing
// ---------------------------------------------------------------------------

export const billing = {
  async subscription(): Promise<Subscription> {
    return request<Subscription>("/api/v1/billing/subscription", {
      schema: subscriptionSchema,
    });
  },

  async checkout(priceId: string): Promise<{ url: string }> {
    return request<{ url: string }>("/api/v1/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ priceId }),
      schema: z.object({ url: z.string() }),
    });
  },

  async portal(): Promise<{ url: string }> {
    return request<{ url: string }>("/api/v1/billing/portal", {
      method: "POST",
      schema: z.object({ url: z.string() }),
    });
  },
};
