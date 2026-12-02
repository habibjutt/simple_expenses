import { NextResponse } from "next/server";

const RECURRING_PROPS = {
  isRecurring: { type: "boolean" },
  recurringFrequency: {
    type: "string",
    enum: ["daily", "weekly", "monthly", "yearly"],
    description: "Required when isRecurring is true",
  },
  recurringEndDate: {
    type: "string",
    format: "date",
    nullable: true,
    description: "Optional; not before the date. null clears it on an update",
  },
} as const;

const spec = {
  openapi: "3.0.3",
  info: {
    title: "Fixpenses API",
    description:
      "REST API for the Fixpenses app. Authenticate via `POST /api/auth/sign-in/email` and use the returned `token` as a Bearer token in the `Authorization` header.",
    version: "1.0.0",
  },
  servers: [{ url: "/api/v1", description: "API v1" }],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: "http",
        scheme: "bearer",
        description: "Session token from Better Auth sign-in response",
      },
    },
    schemas: {
      Error: {
        type: "object",
        properties: { error: { type: "string" } },
      },
      CreditCard: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          billGenerationDate: { type: "integer" },
          paymentDate: { type: "integer" },
          cardLimit: { type: "number" },
          availableBalance: { type: "number" },
          userId: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      BankAccount: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          initialBalance: { type: "number" },
          currentBalance: { type: "number" },
          userId: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      Transaction: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          amount: {
            type: "number",
            description: "Positive = expense, negative = income/cashback",
          },
          date: { type: "string", format: "date-time" },
          category: { type: "string" },
          notes: { type: "string", nullable: true },
          installments: { type: "integer" },
          installmentNumber: { type: "integer", nullable: true },
          creditCardId: { type: "string", nullable: true },
          bankAccountId: { type: "string", nullable: true },
          isRecurring: {
            type: "boolean",
            description: "True on the original of a recurring series",
          },
          recurringFrequency: {
            type: "string",
            enum: ["daily", "weekly", "monthly", "yearly"],
            nullable: true,
          },
          recurringEndDate: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          isRecurringActive: {
            type: "boolean",
            description: "False while a recurring transaction is paused",
          },
          parentRecurringId: {
            type: "string",
            nullable: true,
            description: "Set on repeats the cron created: the original's id",
          },
        },
      },
      Invoice: {
        type: "object",
        properties: {
          id: { type: "string" },
          creditCardId: { type: "string" },
          billStartDate: { type: "string", format: "date-time" },
          billEndDate: { type: "string", format: "date-time" },
          paymentDueDate: { type: "string", format: "date-time" },
          totalAmount: { type: "number" },
          isPaid: { type: "boolean" },
          paidAt: { type: "string", format: "date-time", nullable: true },
          paidAmount: { type: "number", nullable: true },
          bankAccountId: { type: "string", nullable: true },
          previousBalanceOwed: {
            type: "number",
            description:
              "What earlier bills still owe, before this bill's own payments. totalAmount + previousBalanceOwed - creditFromPreviousMonth - paidAmount equals remainingAmount whenever remainingAmount > 0.",
          },
          creditFromPreviousMonth: { type: "number" },
          remainingAmount: {
            type: "number",
            description:
              "What is still owed on this bill (never negative); the amount the Pay button asks for.",
          },
        },
      },
      Category: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          color: { type: "string" },
          icon: { type: "string" },
          type: { type: "string", enum: ["expense", "income", "both"] },
        },
      },
      SpendingLimit: {
        type: "object",
        properties: {
          id: { type: "string" },
          categoryName: { type: "string" },
          amount: { type: "number" },
          month: { type: "integer" },
          year: { type: "integer" },
        },
      },
      SavingsGoal: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          targetAmount: { type: "number" },
          currentAmount: { type: "number" },
          color: { type: "string" },
          deadline: { type: "string", format: "date-time", nullable: true },
          isCompleted: { type: "boolean" },
        },
      },
    },
  },
  security: [{ BearerAuth: [] }],
  paths: {
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Sign in with email and password",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string", format: "password" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Signed in. The `token` field is your Bearer token for subsequent requests.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    token: {
                      type: "string",
                      description:
                        "Bearer token — include as `Authorization: Bearer <token>`",
                    },
                    user: {
                      type: "object",
                      properties: {
                        id: { type: "string" },
                        email: { type: "string" },
                        name: { type: "string" },
                      },
                    },
                  },
                },
              },
            },
          },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/auth/signup": {
      post: {
        tags: ["Auth"],
        summary: "Create a new account",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password", "name"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string", format: "password" },
                  name: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Account created. Returns user and token same as login.",
          },
          "400": { description: "Validation error or email already in use" },
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Sign out (invalidates the current session)",
        responses: {
          "200": { description: "Signed out" },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get current authenticated user",
        responses: {
          "200": {
            description: "Current user",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    email: { type: "string" },
                    name: { type: "string" },
                  },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/credit-cards": {
      get: {
        tags: ["Credit Cards"],
        summary: "List credit cards",
        responses: {
          "200": {
            description: "List of credit cards",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/CreditCard" },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Credit Cards"],
        summary: "Create a credit card",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: [
                  "name",
                  "billGenerationDate",
                  "paymentDate",
                  "cardLimit",
                ],
                properties: {
                  name: { type: "string" },
                  billGenerationDate: {
                    type: "integer",
                    minimum: 1,
                    maximum: 31,
                  },
                  paymentDate: { type: "integer", minimum: 1, maximum: 31 },
                  cardLimit: { type: "number" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Created credit card",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreditCard" },
              },
            },
          },
        },
      },
    },
    "/credit-cards/{id}": {
      get: {
        tags: ["Credit Cards"],
        summary: "Get credit card with recent transactions",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Credit card detail" } },
      },
      put: {
        tags: ["Credit Cards"],
        summary: "Update credit card",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  billGenerationDate: { type: "integer" },
                  paymentDate: { type: "integer" },
                  cardLimit: { type: "number" },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Updated" } },
      },
      delete: {
        tags: ["Credit Cards"],
        summary: "Delete credit card",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "204": { description: "Deleted" } },
      },
    },
    "/bank-accounts": {
      get: {
        tags: ["Bank Accounts"],
        summary: "List bank accounts",
        responses: {
          "200": {
            description: "List",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/BankAccount" },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Bank Accounts"],
        summary: "Create bank account",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "initialBalance"],
                properties: {
                  name: { type: "string" },
                  initialBalance: { type: "number" },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Created" },
          "400": { description: "Invalid body" },
          "403": { description: "Plan limit reached" },
          "503": { description: "The server is busy; retry after the Retry-After seconds. Nothing was changed" },
        },
      },
    },
    "/bank-accounts/{id}": {
      get: {
        tags: ["Bank Accounts"],
        summary: "Get account with transactions",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Account detail" } },
      },
      put: {
        tags: ["Bank Accounts"],
        summary: "Update account",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  initialBalance: { type: "number" },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Updated" } },
      },
      delete: {
        tags: ["Bank Accounts"],
        summary: "Delete account",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "204": { description: "Deleted" } },
      },
    },
    "/transactions": {
      get: {
        tags: ["Transactions"],
        summary: "List transactions",
        parameters: [
          { name: "creditCardId", in: "query", schema: { type: "string" } },
          { name: "bankAccountId", in: "query", schema: { type: "string" } },
          {
            name: "cardId",
            in: "query",
            description: "Alias for creditCardId",
            schema: { type: "string" },
          },
          {
            name: "accountId",
            in: "query",
            description: "Alias for bankAccountId",
            schema: { type: "string" },
          },
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "year", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          "200": {
            description: "List",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Transaction" },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ["Transactions"],
        summary: "Create transaction",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "amount", "date", "category"],
                properties: {
                  name: { type: "string" },
                  amount: {
                    type: "number",
                    description:
                      "Positive = expense, negative = income/cashback",
                  },
                  date: { type: "string", format: "date" },
                  category: { type: "string" },
                  notes: { type: "string" },
                  creditCardId: { type: "string" },
                  bankAccountId: { type: "string" },
                  installments: { type: "integer", minimum: 1, default: 1 },
                  ...RECURRING_PROPS,
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Created" },
          "400": { description: "Invalid body" },
          "403": { description: "Plan limit reached" },
          "503": { description: "The server is busy; retry after the Retry-After seconds. Nothing was changed" },
        },
      },
    },
    "/transactions/export": {
      get: {
        tags: ["Transactions"],
        summary: "Export transactions as CSV",
        parameters: [
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "creditCardId", in: "query", schema: { type: "string" } },
          { name: "bankAccountId", in: "query", schema: { type: "string" } },
          {
            name: "cardId",
            in: "query",
            description: "Alias for creditCardId",
            schema: { type: "string" },
          },
          {
            name: "accountId",
            in: "query",
            description: "Alias for bankAccountId",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "CSV file",
            content: {
              "text/csv": { schema: { type: "string", format: "binary" } },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/transactions/transfer": {
      post: {
        tags: ["Transactions"],
        summary: "Transfer between bank accounts",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: [
                  "fromBankAccountId",
                  "toBankAccountId",
                  "amount",
                  "date",
                ],
                properties: {
                  fromBankAccountId: { type: "string" },
                  toBankAccountId: { type: "string" },
                  amount: { type: "number" },
                  date: { type: "string", format: "date" },
                  notes: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Transfer complete" },
          "400": { description: "Invalid body" },
          "404": { description: "Account not found" },
          "503": { description: "The server is busy; retry after the Retry-After seconds. Nothing was changed" },
        },
      },
    },
    "/transactions/{id}": {
      put: {
        tags: ["Transactions"],
        summary: "Update transaction",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  amount: { type: "number" },
                  date: { type: "string" },
                  category: { type: "string" },
                  notes: { type: "string" },
                  ...RECURRING_PROPS,
                },
                description:
                  "Recurring fields can only be set on the original, not on a repeat the cron made (parentRecurringId set), and not on installments.",
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated" },
          "400": { description: "Invalid body" },
          "404": { description: "Transaction not found" },
        },
      },
      delete: {
        tags: ["Transactions"],
        summary: "Delete transaction",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "204": { description: "Deleted" } },
      },
    },
    "/transactions/{id}/recurring": {
      patch: {
        tags: ["Transactions"],
        summary: "Pause or resume a recurring transaction",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["active"],
                properties: { active: { type: "boolean" } },
              },
            },
          },
        },
        responses: {
          "200": { description: "The updated transaction" },
          "400": {
            description:
              "Invalid body, or resuming after the end date has passed",
          },
          "404": { description: "Not found, or not a recurring original" },
        },
      },
    },
    "/invoices": {
      get: {
        tags: ["Invoices"],
        summary:
          "List bills (stored invoices plus the open one) with remainingAmount and creditCard.currency",
        parameters: [
          { name: "creditCardId", in: "query", schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "List of bills, newest first" },
          "404": { description: "Card not found" },
        },
      },
    },
    "/invoices/pay": {
      post: {
        tags: ["Invoices"],
        summary:
          "Pay (part of) a bill from a bank account; adds a 'Bill payment' row to the account",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["creditCardId", "periodEnd", "bankAccountId"],
                properties: {
                  creditCardId: { type: "string" },
                  periodEnd: {
                    type: "string",
                    description: "billEndDate of the bill, e.g. 2026-12-31",
                  },
                  bankAccountId: { type: "string" },
                  amount: {
                    type: "number",
                    description:
                      "Defaults to what is still owed; can't be more",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "{ success, amount, invoice }" },
          "400": { description: "Invalid body, amount or funds" },
          "404": { description: "Card or account not found" },
          "503": { description: "The server is busy; retry after the Retry-After seconds. Nothing was changed" },
        },
      },
    },
    "/invoices/current": {
      get: {
        tags: ["Invoices"],
        summary: "The bill open on each card now",
        responses: { "200": { description: "List of bills" } },
      },
    },
    "/invoices/{id}": {
      get: {
        tags: ["Invoices"],
        summary: "Get invoice detail",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Invoice" } },
      },
      delete: {
        tags: ["Invoices"],
        summary:
          "Delete invoice (refunds any payment, removes its account rows)",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "204": { description: "Deleted" } },
      },
    },
    "/invoices/{id}/unpay": {
      post: {
        tags: ["Invoices"],
        summary: "Undo every payment on the invoice, whole or partial",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Unpaid" } },
      },
    },
    "/categories": {
      get: {
        tags: ["Categories"],
        summary: "List categories",
        parameters: [
          {
            name: "type",
            in: "query",
            schema: { type: "string", enum: ["expense", "income", "both"] },
          },
        ],
        responses: { "200": { description: "List" } },
      },
      post: {
        tags: ["Categories"],
        summary: "Create category",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "color", "icon", "type"],
                properties: {
                  name: { type: "string" },
                  color: { type: "string" },
                  icon: { type: "string" },
                  type: { type: "string", enum: ["expense", "income", "both"] },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Created" },
          "400": { description: "Invalid body" },
          "409": { description: "The user already has a category with that name" },
        },
      },
    },
    "/categories/seed": {
      post: {
        tags: ["Categories"],
        summary: "Add the default categories if the user has none (sign-up already does; a fallback)",
        responses: { "200": { description: "{ seeded } - how many categories were added; 0 if the user already has categories" } },
      },
    },
    "/categories/{id}": {
      get: {
        tags: ["Categories"],
        summary:
          "Get a category with how many transactions and spending limits use its name",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description:
              "The category plus transactionCount and spendingLimitCount",
          },
          "404": { description: "Category not found" },
        },
      },
      put: {
        tags: ["Categories"],
        summary: "Update category",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  color: { type: "string" },
                  icon: { type: "string" },
                  type: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated" },
          "400": { description: "Invalid body" },
          "404": { description: "Category not found" },
          "409": { description: "The user already has a category with that name" },
        },
      },
      delete: {
        tags: ["Categories"],
        summary: "Delete category",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "204": { description: "Deleted" },
          "400": { description: "The Transfer category can't be deleted" },
          "404": { description: "Category not found" },
        },
      },
    },
    "/spending-limits": {
      get: {
        tags: ["Spending Limits"],
        summary: "List spending limits",
        parameters: [
          {
            name: "month",
            in: "query",
            required: true,
            schema: { type: "integer" },
          },
          {
            name: "year",
            in: "query",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { "200": { description: "List" } },
      },
      post: {
        tags: ["Spending Limits"],
        summary: "Create or update spending limit",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["categoryName", "amount", "month", "year"],
                properties: {
                  categoryName: { type: "string" },
                  amount: { type: "number" },
                  month: { type: "integer" },
                  year: { type: "integer" },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Upserted" } },
      },
    },
    "/spending-limits/{id}": {
      delete: {
        tags: ["Spending Limits"],
        summary: "Delete spending limit",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "204": { description: "Deleted" } },
      },
    },
    "/goals": {
      get: {
        tags: ["Savings Goals"],
        summary: "List savings goals",
        responses: { "200": { description: "List" } },
      },
      post: {
        tags: ["Savings Goals"],
        summary: "Create savings goal",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "targetAmount", "color"],
                properties: {
                  name: { type: "string" },
                  targetAmount: { type: "number" },
                  color: { type: "string" },
                  deadline: { type: "string", format: "date" },
                },
              },
            },
          },
        },
        responses: { "201": { description: "Created" } },
      },
    },
    "/goals/{id}": {
      get: {
        tags: ["Savings Goals"],
        summary: "Get savings goal",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Goal" } },
      },
      put: {
        tags: ["Savings Goals"],
        summary: "Update savings goal",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  targetAmount: { type: "number" },
                  color: { type: "string" },
                  deadline: { type: "string" },
                  isCompleted: { type: "boolean" },
                },
              },
            },
          },
        },
        responses: { "200": { description: "Updated" } },
      },
      delete: {
        tags: ["Savings Goals"],
        summary: "Delete savings goal",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { "204": { description: "Deleted" } },
      },
    },
    "/goals/{id}/contribute": {
      post: {
        tags: ["Savings Goals"],
        summary: "Add contribution to goal",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["amount"],
                properties: { amount: { type: "number" } },
              },
            },
          },
        },
        responses: { "200": { description: "Updated goal" } },
      },
    },
    "/reports/summary": {
      get: {
        tags: ["Reports"],
        summary: "Expense/income summary by category",
        parameters: [
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "year", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Summary data" } },
      },
    },
    "/reports/trend": {
      get: {
        tags: ["Reports"],
        summary: "Monthly income/expense trend",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Monthly trend data" } },
      },
    },
    "/reports/budget": {
      get: {
        tags: ["Reports"],
        summary: "Budget vs actual spending",
        parameters: [
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "year", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Budget data" } },
      },
    },
    "/reports/export": {
      get: {
        tags: ["Reports"],
        summary: "Export report data as CSV",
        parameters: [
          {
            name: "tab",
            in: "query",
            required: true,
            schema: { type: "string", enum: ["categories", "trend", "budget"] },
          },
          {
            name: "month",
            in: "query",
            schema: {
              type: "integer",
              description: "Required for categories and budget",
            },
          },
          {
            name: "year",
            in: "query",
            schema: { type: "integer", description: "Required for all tabs" },
          },
        ],
        responses: {
          "200": {
            description: "CSV file",
            content: {
              "text/csv": { schema: { type: "string", format: "binary" } },
            },
          },
          "400": { description: "Bad request" },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/dashboard": {
      get: {
        tags: ["Dashboard"],
        summary:
          "Cards, accounts, bills due this month and upcoming bills, with the preferred currency and headline totals",
        responses: { "200": { description: "Dashboard data" } },
      },
    },
    "/notifications/dismiss": {
      post: {
        tags: ["Notifications"],
        summary: "Mark one bill notification, or all of them, as read",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                description: "Send either id or all, not both",
                properties: {
                  id: {
                    type: "string",
                    description: "A bill's notificationKey",
                  },
                  all: { type: "boolean", enum: [true] },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "{ success: true }" },
          "400": { description: "Invalid body" },
          "404": { description: "The id isn't one of the user's notifications" },
        },
      },
    },
    "/notifications/bills": {
      get: {
        tags: ["Notifications"],
        summary: "Upcoming bills (due within 7 days)",
        responses: { "200": { description: "Upcoming invoices" } },
      },
    },
    "/billing/subscription": {
      get: {
        tags: ["Billing"],
        summary: "Get current subscription status",
        responses: { "200": { description: "Subscription info" } },
      },
    },
    "/billing/checkout": {
      post: {
        tags: ["Billing"],
        summary: "Create Stripe checkout session",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["priceId"],
                properties: {
                  priceId: {
                    type: "string",
                    description: "Stripe price ID (monthly or yearly)",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Checkout URL",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { url: { type: "string" } },
                },
              },
            },
          },
        },
      },
    },
    "/billing/change-plan": {
      post: {
        tags: ["Billing"],
        summary: "Change a Stripe subscription to another plan",
        description:
          "Only for users with a live (active or trialing) Stripe subscription. Upgrades are charged now (prorated) and leave the plan unchanged if the charge fails; downgrades apply now and the unused part is credited to the next invoice. Errors: 400 invalid plan, 402 card declined, 403 store subscriber, 409 no subscription / past due / already on that plan.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["planKey"],
                properties: {
                  planKey: {
                    type: "string",
                    enum: [
                      "pro-monthly",
                      "pro-yearly",
                      "premium-monthly",
                      "premium-yearly",
                    ],
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Plan changed",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    ok: { type: "boolean" },
                    planTier: { type: "string", enum: ["pro", "premium"] },
                    direction: {
                      type: "string",
                      enum: ["upgrade", "downgrade"],
                    },
                    message: { type: "string" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/billing/portal": {
      post: {
        tags: ["Billing"],
        summary: "Create Stripe billing portal session",
        responses: {
          "200": {
            description: "Portal URL",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { url: { type: "string" } },
                },
              },
            },
          },
        },
      },
    },
  },
};

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return Response.json(spec, {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
