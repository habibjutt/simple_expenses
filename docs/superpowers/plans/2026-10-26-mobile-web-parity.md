# Mobile ↔ Web Parity: Implementation Plan

> **For agentic workers:** work through the phases in order. Tasks inside a phase are independent unless a task says otherwise. Steps use checkbox (`- [ ]`) syntax for tracking. Finding IDs (SEC-1, MOB-3, …) refer to `docs/superpowers/specs/2026-10-26-mobile-web-parity-audit.md`, which has the evidence for each one.

**Goal:**
1. Close the security holes in the v1 API.
2. Make every mobile screen work for a user who never opens the web app.
3. Make web and mobile show the same numbers.
4. Add the web features mobile is missing.

**Architecture:**
- **Today:** every operation is implemented twice, as a Server Action for web (`apps/web/app/api/*-action.ts`) and as a v1 route for mobile (`apps/web/app/api/v1/**`). The two copies have drifted apart.
- **Target:** as each area is touched, move its logic into `apps/web/lib/services/<area>.ts`. A service function:
  - is a plain function that takes a `userId` and input validated with the existing zod schemas in `apps/web/lib/validations/`
  - returns plain data
  - throws a typed `ServiceError`: `ValidationError`, `NotFoundError`, or `PlanLimitError` carrying the `GuardResult`
- **Server actions** keep their session check, `revalidatePath` calls, and their current `{ error, planLimitReached, requiredPlan }` return shape.
- **v1 routes** keep `getApiUser` and map each `ServiceError` to an HTTP status.
- **Exception:** Phase 1 patches the security holes in place first, because they can't wait for the refactor.

**Tech Stack:** Next.js 16 App Router, Prisma 7 (`@prisma/adapter-pg`), Better Auth 1.7 (bearer + admin plugins), zod 4, Expo SDK 55 / expo-router 55, TanStack Query 5, RevenueCat, Playwright.

## Global Constraints

- **Prisma** (run from `apps/web/`): edit `schema.prisma` → `npx prisma migrate dev --name <name>` → `npx prisma generate`. **Never** `prisma db push`.
- **Next.js:** read the relevant guide in `node_modules/next/dist/docs/` before writing Next-specific code (`apps/web/AGENTS.md`).
- **Testing:** there is no unit test runner; don't add one.
  - Server changes are verified with Playwright API tests (the `api` project from Task 0.3).
  - Mobile changes are verified with `npm run typecheck -w @simple-expenses/mobile`, `npx expo export --platform ios` (from `apps/mobile/`), and a check in the iOS simulator.
- **v1 error bodies** are `{ error: string }`, plus optional fields.
  - A plan-limit failure is `403 { error, planLimitReached: true, requiredPlan }`. This is the shape the export routes and server actions already use.
- **Mobile:**
  - Colors come from `apps/mobile/lib/theme.ts`.
  - Money is shown with `formatCurrency(amount, currency)` using the user's `preferredCurrency`. Never hardcode `"AED"`.
  - Add native dependencies with `npx expo install`, so they match SDK 55.
- **Shipping:**
  - Phase 1 is server-only and can go to production on its own.
  - Mobile isn't in the stores yet (its release API URLs are placeholders, MOB-7), so the Phase 2 mobile changes can ship together as the first store release.
- **Decisions needed** before the tasks that depend on them are listed at the end of this plan.

---

## Phase 0: Baseline

### Task 0.1: Commit the Expo SDK 55 upgrade

**Files:** `apps/mobile/package.json`, `apps/mobile/app.json`, `apps/mobile/metro.config.js`, `apps/mobile/tailwind-v3-resolve.js` (new), `package.json`, `package-lock.json`

- [ ] Stage only these six files and commit them as `chore(mobile): upgrade to Expo SDK 55 and give NativeWind its own Tailwind v3`.
- [ ] Verify:
  - `cd apps/mobile && npx expo install --check` prints "Dependencies are up to date".
  - `npx expo export --platform ios` succeeds.

### Task 0.2: Mobile typecheck in CI

**Files:**
- Modify: `apps/mobile/package.json`
- Create: `.github/workflows/mobile-ci.yml`

`mobile-build.yml` is a manual EAS build, and `web-ci.yml` only watches `apps/web/**` and `packages/**`. Mobile needs its own check.

- [ ] Add `"typecheck": "tsc --noEmit"` to the mobile scripts.
- [ ] Create `mobile-ci.yml`:
  - Trigger: pushes and PRs that touch `apps/mobile/**` or `packages/**`.
  - Steps: Node 22, `npm install`, `npm run typecheck -w @simple-expenses/mobile`.
  - Set `continue-on-error: true` until Task 6.1 brings the errors to zero. The baseline today is 11 errors.

### Task 0.3: Playwright API test harness

**Files:**
- Modify: `apps/web/app/api/test-utils/seed-user/route.ts`, `apps/web/playwright.config.ts`
- Create: `apps/web/e2e/fixtures/api.ts`, `apps/web/e2e/api/smoke.spec.ts`

- [ ] Let `seed-user` accept an optional JSON body: `{ planState?: "trial" | "free" | "pro" | "premium", categories?: boolean }`.
  - `free`: set `trialEndsAt` to yesterday.
  - `pro` / `premium`: set `subscriptionProvider: "stripe"`, a dummy `stripeSubscriptionId`, `subscriptionStatus: "active"` and `planTier`.
  - Keep the existing `NODE_ENV === "production"` guard.
  - Return the email and password alongside what it returns today.
- [ ] `e2e/fixtures/api.ts`: `seedApiUser(request, opts)` calls `seed-user`, then `POST /api/v1/auth/login`, and returns `{ email, password, token, authHeaders }`.
- [ ] Add an `api` project to `playwright.config.ts`: `testMatch: /api\/.*\.spec\.ts/`, no storage state, no `setup` dependency.
- [ ] `smoke.spec.ts`: seed a user, then `GET /api/v1/auth/me` should return 200 with the same email.
- [ ] Verify: `npx playwright test --project=api` passes.

---

## Phase 1: Security fixes (server only, ship first)

### Task 1.1: Stop users writing their own subscription fields (SEC-2)

**Files:**
- Modify: `apps/web/lib/auth.ts`
- Create: `apps/web/e2e/api/auth-fields.spec.ts`

- [ ] In `user.additionalFields`, add `input: false` to `subscriptionStatus` and `onboardingCompleted`:
  ```ts
  subscriptionStatus: { type: "string", required: false, input: false },
  onboardingCompleted: { type: "boolean", defaultValue: false, input: false },
  ```
  Server code that sets these fields writes through Prisma (webhooks, `billing-action.ts`, `completeOnboarding`), so it isn't affected. Confirm with `grep -rn "subscriptionStatus\|onboardingCompleted" apps/web/app apps/web/lib`.
- [ ] Check whether `components/signup-form.tsx` or the onboarding flow sends `preferredCurrency` through Better Auth.
  - If nothing does, set `input: false` on it too. Currency changes already go through `updatePreferredCurrency` and `PUT /api/v1/auth/currency`, which both validate against `SUPPORTED_CURRENCIES`.
  - If something does, keep it writable and validate it in a `databaseHooks.user.update.before` hook instead.
- [ ] Test:
  - Seed a `pro` user and `POST /api/auth/update-user` with the bearer token and `{ "subscriptionStatus": "trialing" }`.
  - `GET /api/v1/billing/subscription` should still report `pro`, and the DB value should be unchanged.
- [ ] Ops: list users with a provider whose `subscriptionStatus` disagrees with Stripe or RevenueCat, and correct them from the provider's data.

### Task 1.2: Enforce plan limits on v1 creates (SEC-1)

**Files:**
- Modify: `apps/web/lib/api-auth.ts`, `apps/web/app/api/v1/transactions/route.ts`, `apps/web/app/api/v1/credit-cards/route.ts`, `apps/web/app/api/v1/bank-accounts/route.ts`
- Create: `apps/web/e2e/api/plan-limits.spec.ts`

- [ ] Add a helper to `api` in `lib/api-auth.ts`:
  ```ts
  planLimit: (guard: GuardResult) =>
    Response.json(
      {
        error: guard.reason ?? "Plan limit reached.",
        planLimitReached: true,
        requiredPlan: guard.requiredPlan,
      },
      { status: 403 },
    ),
  ```
- [ ] In each POST handler, right after `getApiUser` and before any write, call the matching guard. Use the same calls as `credit-card-action.ts:24`, `bank-account-action.ts:23` and `transaction-action.ts:48`:
  ```ts
  const guard = await checkCanAddCreditCard(user.id); // or checkCanAddBankAccount / checkCanAddTransaction
  if (!guard.allowed) return api.planLimit(guard);
  ```
- [ ] Leave transfers unguarded. Web doesn't guard them either; note this in the PR.
- [ ] Test with a seeded `free` user:
  - A second card returns 403 with `planLimitReached: true`.
  - A second account returns 403.
  - The 101st transaction in a month returns 403.
  - A `trial` user gets 201 for all three.

### Task 1.3: Rate-limit v1 login, signup and password reset (SEC-3, SEC-9)

**Files:**
- Modify: `apps/web/app/api/v1/auth/login/route.ts`, `apps/web/app/api/v1/auth/signup/route.ts`, `apps/web/lib/auth.ts`
- Create: `apps/web/e2e/api/auth-rate-limit.spec.ts`

- [ ] **Preferred:** make the v1 login route forward to Better Auth's own HTTP handler, so its limiter applies:
  - Build a `Request` to `/api/auth/sign-in/email` that carries the incoming IP headers, pass it to `auth.handler()`, and read the token from the `set-auth-token` response header (set by the bearer plugin).
  - Do the same for sign-up.
  - Confirm in `node_modules/better-auth` that the limiter counts these calls and which header it reads the IP from.
  - **Fallback**, if forwarding doesn't trigger the limiter: add a limiter backed by the existing `rateLimit` table, keyed by IP + email, with the same window as web (5 per 15 minutes, `auth.ts:51-54`).
- [ ] Read the client IP from a trusted source.
  - On Vercel, use the platform header.
  - For the Docker setup, document that the app must run behind a reverse proxy that overwrites `X-Forwarded-For`.
- [ ] `auth.ts:60`: rename the rule key from `/forget-password` to `/request-password-reset`.
- [ ] Test: 6 wrong passwords for one email from one IP. The 6th returns 429.

### Task 1.4: Revoke sessions on password change and ban (SEC-4, SEC-6)

**Files:** `apps/web/app/api/v1/auth/change-password/route.ts`, `apps/web/lib/api-auth.ts`, `apps/web/app/api/admin-action.ts`

- [ ] **change-password:**
  - Pass `revokeOtherSessions: true`.
  - Set `passwordChangedAt` the same way `recordPasswordChanged` does (`user-action.ts:52-63`).
  - Return `{ success: true, token }` with the new session token Better Auth issues, so mobile can store it (Task 2.7).
  - Map Better Auth error codes: an invalid password returns 400 "Current password is incorrect"; anything else returns 400 with its own message.
- [ ] **`getApiUser`:** return `null` for a banned user whose ban hasn't expired (`banned` / `banExpires`).
- [ ] **`banUser`:** also run `db.session.deleteMany({ where: { userId } })`.
- [ ] Tests:
  - After change-password, the old token gets 401 from `/api/v1/auth/me` and the returned token gets 200.
  - After a ban, the user's token gets 401.

### Task 1.5: Make cron routes fail closed (SEC-7)

**Files:**
- Create: `apps/web/lib/cron-auth.ts`
- Modify: the three routes under `apps/web/app/api/cron/`

- [ ] Write one helper and use it in all three routes:
  ```ts
  export function isCronAuthorized(request: Request) {
    const secret = env.CRON_SECRET;
    return !!secret && request.headers.get("authorization") === `Bearer ${secret}`;
  }
  ```
- [ ] Confirm `CRON_SECRET` is set in production. Vercel cron sends it automatically when it's defined.

### Task 1.6: Fix the date picker saving the previous day (NUM-3)

**Files:** `apps/web/components/transaction-modal.tsx`, `apps/mobile/app/add-transaction.tsx`, `apps/mobile/app/edit-transaction.tsx`, and any other hit from the grep below

- [ ] Find every place a picked date is turned into a UTC string:
  ```bash
  grep -rn "toISOString().split(\"T\")\[0\]\|toISOString().slice(0, 10)" apps/web/components apps/web/app apps/mobile/app
  ```
- [ ] Replace each one that formats a user-picked or "today" date with `toLocalISODate(date)` from `@simple-expenses/utils`. This includes the default date at `transaction-modal.tsx:78`.
- [ ] Verify:
  - Add a Playwright test with `timezoneId: "Asia/Dubai"` that picks the 15th in the modal and checks the saved row shows the 15th.
  - On mobile, add a transaction at 01:00 simulator time and check it shows today's date.
- [ ] There is no backfill. Rows saved a day early can't be told apart from correct ones, so mention the fix in the release notes.

### Task 1.7: Small hardening (SEC-10, SEC-12, SEC-13, QA-6)

**Files:** `apps/web/proxy.ts`, `apps/web/lib/email.ts`, `apps/web/lib/csv.ts`, `docker-compose.yml`

- [ ] `proxy.ts`: add `PATCH` to `ALLOWED_METHODS`, and count it as a write.
- [ ] `email.ts`: HTML-escape the user's name and any other user text before inserting it into templates.
- [ ] `csv.ts`: prefix any cell that starts with `=`, `+`, `-`, `@`, tab or carriage return with `'`.
- [ ] `docker-compose.yml:21`: change the healthcheck to `http://localhost:3000/api/health`.

---

## Phase 2: Make mobile work end to end

**Done when:** a brand-new user who only has the app can sign up, verify their email, add an account, record expenses, income, transfers and installments, see and pay a bill, sign out, and delete their account.

### Task 2.1: Seed default categories on the server (MOB-1)

**Files:**
- Create: `apps/web/lib/services/categories.ts`, `apps/web/scripts/backfill-default-categories.ts`
- Modify: `apps/web/app/api/category-action.ts`, `apps/web/lib/auth.ts`, `apps/web/app/api/v1/categories/seed/route.ts`

- [ ] Move the body of `seedDefaultCategories` (`category-action.ts:88-98`) into `services/categories.ts` as `seedDefaultCategories(userId)`. It should do nothing if the user already has categories, and otherwise `createMany` from `DEFAULT_CATEGORIES` (`lib/category-data.ts:165`). The server action calls the service.
- [ ] In `lib/auth.ts`, add a `databaseHooks.user.create.after` hook that calls `seedDefaultCategories(user.id)`. Check the hook signature in the installed Better Auth version. The dashboard and categories pages can keep their calls, because the service is idempotent.
- [ ] Rewrite `v1/categories/seed/route.ts` to call the service and return `200 { seeded: number }`. Delete its separate emoji list.
- [ ] Write the backfill script: for every user with zero categories, call the service. Run it once in production after deploy.
- [ ] Test: sign up through `/api/v1/auth/signup`, verify the user in the DB, log in. `GET /api/v1/categories` returns the web defaults, including "Transfer".

### Task 2.2: Sign-up with email verification on mobile (MOB-4, MOB-8, GAP-10 resend)

**Files:**
- Modify: `apps/web/app/api/v1/auth/signup/route.ts`, `packages/api/src/index.ts`, `apps/mobile/app/(auth)/signup.tsx`, `apps/mobile/app/(auth)/login.tsx`, `apps/mobile/app/(auth)/_layout.tsx`
- Create: `apps/web/app/api/v1/auth/resend-verification/route.ts`, `apps/mobile/app/(auth)/verify-email.tsx`

- [ ] **signup route:**
  - Call only `auth.api.signUpEmail`, with `callbackURL` set to a web page that tells the user to go back to the app.
  - Return `201 { requiresVerification: true }` whether or not the email already exists, so the response doesn't reveal which emails are registered.
- [ ] **resend-verification route:** call `auth.api.sendVerificationEmail({ body: { email, callbackURL } })`. Always return 200, rate-limited like Task 1.3.
- [ ] **`request()` in `packages/api`:**
  - Build the error message as `body.error ?? body.message ?? \`Request failed: ${status}\``.
  - Attach `status` and `code` to the thrown error.
  - Call `onUnauthorized` only when the request carried a token. Login and signup use `skipAuth`, so they no longer trigger it.
- [ ] **Client:**
  - `auth.signup` returns `{ requiresVerification: boolean }`.
  - Add `auth.resendVerification(email)`.
- [ ] **Mobile:**
  - After signup, go to `verify-email` (text "Check your inbox", a Resend button, and a Back to login button).
  - When login fails with code `EMAIL_NOT_VERIFIED`, go to the same screen.
  - A wrong password shows the server's message and stays on the screen.
- [ ] Tests:
  - signup returns 201 `requiresVerification`.
  - login before verifying returns 403 with code `EMAIL_NOT_VERIFIED`.
  - In the simulator, a wrong password shows a message and doesn't bounce the screen.

### Task 2.3: Forgot password (MOB-5)

**Files:**
- Create: `apps/web/app/api/v1/auth/forgot-password/route.ts`

- [ ] Call `auth.api.requestPasswordReset({ body: { email, redirectTo: \`${env.BETTER_AUTH_URL}/reset-password\` } })`. Always return 200, and rate-limit it (Task 1.3).
- [ ] The mobile screen and client method already exist; check that the success message reads well.
- [ ] Test: POST returns 200. Locally, the reset email appears in Mailpit (`http://localhost:8025`), and its link opens the web reset page.

### Task 2.4: Add, edit and delete cards and accounts on mobile (MOB-2, GAP-2, part of NUM-10)

**Files:**
- Create: `apps/web/lib/services/credit-cards.ts`, `apps/web/lib/services/bank-accounts.ts`, `apps/mobile/app/(app)/credit-cards/form.tsx`, `apps/mobile/app/(app)/bank-accounts/form.tsx`
- Modify: `credit-card-action.ts`, `bank-account-action.ts`, the v1 `credit-cards` and `bank-accounts` routes (both list and `[id]`), the mobile list and detail screens for cards and accounts, `apps/mobile/app/(app)/dashboard.tsx`

- [ ] **Services:**
  - Create, update and delete validate with `lib/validations/credit-card.ts` / `bank-account.ts`.
  - They save `currency`, run the plan guard (throwing `PlanLimitError`), and apply the same balance deltas as today's actions.
  - The server actions and v1 routes both call the services. This replaces the inline guard from Task 1.2.
- [ ] **Mobile forms:**
  - Cards: name, limit, bill-generation day, payment day, currency.
  - Accounts: name, initial balance, currency.
  - Currencies come from `SUPPORTED_CURRENCIES`.
  - Pass `?id=` to open a form in edit mode.
- [ ] **Entry points:**
  - A "+" in the headers of the card and account lists, and on their empty states.
  - Edit and Delete in the headers of the `[id]` screens. Delete asks for confirmation and warns that the card's transactions and bills are deleted too.
  - Dashboard "Add" buttons when the lists are empty.
- [ ] **Plan limits:** a 403 with `planLimitReached` shows an alert with an "Upgrade" button that opens `/(app)/subscription`.
- [ ] After each change, invalidate the `credit-cards`, `bank-accounts` and dashboard query keys (see Task 6.2 for the key factory).
- [ ] Verify in the simulator, as a new user: add an account, then add an expense.

### Task 2.5: Invoices on one billing service (MOB-3, NUM-5, SEC-8, SEC-15, QA-8)

Depends on decision D1 (the billing-period rule).

**Files:**
- Create: `apps/web/lib/services/invoices.ts`, `apps/web/app/api/v1/invoices/route.ts`, `apps/web/app/api/v1/invoices/pay/route.ts`
- Modify: `credit-card-action.ts`, `invoice-action.ts`, `dashboard-action.ts`, `v1/invoices/[id]/route.ts`, `v1/invoices/[id]/unpay/route.ts`, `packages/types/src/index.ts`, `packages/api/src/index.ts`, `apps/mobile/app/(app)/invoices.tsx`, `apps/mobile/app/(app)/dashboard.tsx`, `apps/mobile/app/(app)/credit-cards/[id].tsx`
- Delete: `v1/credit-cards/[id]/invoice/route.ts`, `v1/credit-cards/[id]/pay-invoice/route.ts` (nothing calls them)

- [ ] **Document today's rules.** Write down the rules web uses now in the PR description:
  - the card page: `credit-card-action.ts:226-349`
  - payment: `credit-card-action.ts:404-657`
  - unpay and delete: `invoice-action.ts`
  - the dashboard: `dashboard-action.ts:250-266`
  Choose one period rule (decision D1), because the web dashboard numbers will change.
- [ ] **Write `services/invoices.ts`:**
  - `getBillingPeriod(card, date)`, with all date math in UTC.
  - `listInvoices(userId, { creditCardId? })`, which merges computed periods with stored `invoice` rows and includes `previousBalanceOwed` and `creditFromPreviousMonth`.
  - `payInvoice(userId, { creditCardId, periodEnd, bankAccountId, amount? })`. The server computes the total and the amount still owed, and `amount` defaults to the full remainder. It updates the bank balance, card availability and invoice state exactly as web does today.
  - `unpayInvoice` and `deleteInvoice`, which reverse `paidAmount`. They must also work when the invoice is only partially paid (`paidAmount > 0` with `isPaid` false): refund the bank account and reverse the card balance. Today both platforms skip the refund (SEC-15).
- [ ] **Web:** the actions and the dashboard call the service. The invoice page (`invoice/[id]/page.tsx:105-111`) pays the remaining amount, not `inv.totalAmount`.
- [ ] **v1 routes:**
  - `GET /api/v1/invoices?creditCardId=` lists invoices.
  - `POST /api/v1/invoices/pay` pays one.
  - `POST /api/v1/invoices/[id]/unpay` and `DELETE /api/v1/invoices/[id]` call the service.
  - Remove `PUT /api/v1/invoices/[id]`, which nothing calls and which doesn't validate.
- [ ] **`packages/types` `invoiceSchema`:** add `previousBalanceOwed`, and make sure responses include `creditCard.currency`.
- [ ] **Client:**
  - `invoices.list(creditCardId?)`
  - `invoices.pay({ creditCardId, periodEnd, bankAccountId, amount? })`
- [ ] **Mobile:**
  - The invoices screen, the dashboard's unpaid alert and the card detail screen use the new list.
  - Pay asks for an account and an amount, prefilled with the remainder.
- [ ] Tests:
  - Paying in full increases the card's `availableBalance` by the amount paid and reduces the bank balance by the same.
  - Unpaying restores both exactly.
  - Deleting or unpaying a partially paid invoice refunds the partial amount.
  - The web card page and `GET /api/v1/invoices` report the same total for the same period.

### Task 2.6: Fix transaction edit, delete and display on mobile (MOB-6, MOB-9, MOB-10, MOB-11)

**Files:** `apps/mobile/app/(app)/transactions/index.tsx`, `apps/mobile/app/edit-transaction.tsx`, `apps/mobile/app/(app)/credit-cards/[id].tsx`, `apps/mobile/app/(app)/bank-accounts/[id].tsx`, `apps/web/app/api/v1/transactions/[id]/route.ts`, `apps/web/app/api/v1/transactions/route.ts`

- [ ] **Transfers:** hide Edit for transfer legs on mobile, and make `PUT /api/v1/transactions/[id]` return 400 for transfer legs, as web does.
- [ ] **Installments:**
  - Deleting an installment deletes the whole plan, using its `parentTransactionId` (follow `transaction-action.ts:524-563`).
  - Add `onError` alerts to every delete mutation.
- [ ] **Edit screen:**
  - Use the `label` prop on the Save button.
  - Send `notes: ""` to clear notes; the route stores `""` as `null`.
  - Allow future dates, as the add screen does.
  - PUT accepts `type` and checks it agrees with the amount's sign.
- [ ] **List:**
  - Show `tx.creditCard?.name ?? tx.bankAccount?.name`.
  - v1 GET selects the account's `currency`, and the list passes it to `formatCurrency`.
- [ ] Verify in the simulator:
  - An incoming transfer has no Edit button.
  - Deleting an installment removes the whole plan and restores the card balance.
  - Saving an unchanged expense leaves the balance unchanged.

### Task 2.7: Sign-out and session handling on mobile (SEC-5, mobile part of SEC-4)

**Files:** `apps/mobile/app/_layout.tsx`, `apps/mobile/lib/api.ts`, `apps/mobile/app/(app)/settings.tsx`

- [ ] Export the `QueryClient` from `app/_layout.tsx`, or move it to `lib/query-client.ts`.
- [ ] Sign out runs, in order:
  1. `await auth.logout().catch(() => {})`
  2. `logoutRevenueCat()`
  3. `tokenManager.deleteToken()`
  4. `queryClient.clear()`
  5. `router.replace("/(auth)/login")`
- [ ] `onUnauthorized` also calls `queryClient.clear()`.
- [ ] After a password change, store the token the route returns (Task 1.4).
- [ ] Verify: sign out, then calling the old token with curl against `/api/v1/auth/me` returns 401.

### Task 2.8: Account deletion (GAP-1, BIL-6)

**Files:**
- Create: `apps/web/lib/services/account.ts`, `apps/web/app/api/v1/user/route.ts`
- Modify: `apps/web/app/api/user-action.ts`, `packages/api/src/index.ts`, `apps/mobile/app/(app)/settings.tsx`

- [ ] Move `deleteAccount` (`user-action.ts:98-131`) into the service.
- [ ] Add `DELETE /api/v1/user`. It requires the current password for users who have one, and email confirmation for social-only users.
- [ ] Apple and Google subscriptions can't be cancelled from the server. Before deleting, both web and mobile tell those users to cancel in the App Store or Google Play, with a link to the store's subscription settings.
- [ ] Mobile: add a "Delete account" row in settings with a confirmation modal. After deletion, run the Task 2.7 sign-out steps.
- [ ] Test: after deletion, the token gets 401 and the user's rows are gone.

### Task 2.9: Release blockers (MOB-7, MOB-13, BIL-2 copy)

**Files:** `apps/mobile/eas.json`, `apps/mobile/lib/api.ts`, `apps/mobile/app/(app)/_layout.tsx`, `apps/mobile/app/(app)/subscription.tsx`, `apps/web/app/pricing/page.tsx`

- [ ] **`eas.json`:** set the real staging and production URLs (decision D3) and the real `submit` values (`appleId`, …).
- [ ] **`lib/api.ts`:** throw at startup if `EXPO_PUBLIC_API_URL` is missing in a non-development build, instead of falling back to `localhost`.
- [ ] **`(app)/_layout.tsx`:** add `<Tabs.Screen name="subscription" options={{ href: null }} />`.
- [ ] **Subscription screen:** list only what the store plan actually unlocks (`lib/plans.ts`). Until decision D2, that excludes CSV and PDF exports.
- [ ] **Pricing page:** remove the PDF export claims (`pricing/page.tsx:97,114,140`) until PDF export exists.

---

## Phase 3: Same numbers everywhere

### Task 3.1: Shared reporting rules (NUM-1, NUM-2)

**Files:**
- Create: `apps/web/lib/services/reports.ts`
- Modify: `apps/web/app/api/reports-action.ts`, `v1/reports/summary/route.ts`, `v1/reports/trend/route.ts`, `v1/reports/budget/route.ts`, `v1/reports/export/route.ts`, `v1/transactions/export/route.ts`, `apps/web/app/api/dashboard-action.ts`

- [ ] Define one filter in `services/reports.ts`, following `docs/expense-income-calculations.md`:
  ```ts
  export function reportableTransactions(userId: string, start: Date, end: Date) {
    return {
      date: { gte: start, lte: end },
      NOT: { category: "Transfer" },
      AND: [
        { OR: [{ creditCard: { userId } }, { bankAccount: { userId } }] },
        { OR: [{ installmentNumber: null }, { installmentNumber: { gt: 0 } }] },
      ],
    };
  }
  ```
- [ ] Move the three report calculations (`getReportData`, `getMonthlyTrend`, `getBudgetVsActual`) into the service. Both the web actions and the v1 routes call them.
- [ ] `reports/export` uses the same filter.
- [ ] `transactions/export` keeps transfers, because it is a transaction list, but drops installment parent rows.
- [ ] The dashboard's income and expense figures use the same filter.
- [ ] Test with one transfer and one 12-installment purchase: the web action result, `GET /api/v1/reports/summary` and the CSV totals all match.
- [ ] Release note: web report totals go down for users with installment purchases, because the double counting is fixed.

### Task 3.2: One dashboard calculation (NUM-6)

**Files:**
- Create: `apps/web/lib/services/dashboard.ts`, `apps/web/app/api/v1/dashboard/route.ts`
- Modify: `apps/web/app/api/dashboard-action.ts`, `packages/api/src/index.ts`, `packages/types/src/index.ts`, `apps/mobile/app/(app)/dashboard.tsx`

- [ ] Move `getDashboardData` into the service.
- [ ] Add `GET /api/v1/dashboard`, which returns that data plus `preferredCurrency`.
- [ ] Mobile renders the server's numbers and drops its own calculations (`dashboard.tsx:43-65`).
- [ ] Rename "Net Worth" to "Bank balance", or subtract card debt so it really is net worth.

### Task 3.3: Transactions on one service (NUM-4, NUM-7, NUM-8, MOB-14, part of SEC-11)

**Files:**
- Create: `apps/web/lib/services/transactions.ts`
- Modify: `apps/web/app/api/transaction-action.ts`, `v1/transactions/route.ts`, `v1/transactions/[id]/route.ts`, `v1/transactions/transfer/route.ts`, `apps/web/app/api/cron/recurring-transactions/route.ts`, `apps/mobile/app/(app)/transactions/index.tsx`

- [ ] **Create:**
  - Validate with `lib/validations/transaction.ts` and run the plan guard.
  - Installments use web's first-cycle rule (`>`), capped at a maximum (proposed: 60). Create them inside one DB transaction, parent included.
  - Apply the cashback-over-limit check.
  - Derive `type` from the amount's sign rather than trusting the client.
  - Apply length limits.
  - For an installment plan, return the created parent transaction so the response matches `transactionSchema`. Today it returns `{ id, message }`.
- [ ] **Transfer:** require `from ≠ to` and that both accounts belong to the user. Accept a description and name the two legs the way web does. Add the description field to the mobile transfer form (MOB-14).
- [ ] **Update:** apply web's balance checks and update `type`. Use one cashback rule for create and update: today web allows cashback on a card when creating a transaction but rejects it when editing (`transaction-action.ts:131-147` vs `655-657`).
- [ ] **Delete:** deleting any installment removes the whole plan.
- [ ] The server action and v1 routes all call the service.
- [ ] The recurring cron copies `type` from the template.
- [ ] Mobile list totals are calculated by sign and exclude "Transfer", as on web.

### Task 3.4: Use the user's currency on mobile (NUM-10, MOB-11)

**Files:**
- Create: `apps/mobile/hooks/useCurrency.ts`
- Modify: every mobile screen that formats money

- [ ] `useCurrency()` reads `preferredCurrency` from a cached `auth.me` query.
- [ ] Pass it to every `formatCurrency` call:
  - `reports.tsx` (7 calls)
  - `goals.tsx` (3)
  - `spending-limits.tsx` (3)
  - the dashboard
  - invoices
  - transactions
- [ ] Use an account's own currency where the row has one.
- [ ] Remove every `"AED"` literal, including "AMOUNT (AED)" in the limit form.
- [ ] Verify: `grep -rn '"AED"' apps/mobile/app` returns nothing.

### Task 3.5: Validate every v1 body (SEC-11)

**Files:** v1 routes for `goals`, `spending-limits`, `categories` (list and `[id]`)

- [ ] Parse each body with the schema from `lib/validations/*`, and return 400 with the first issue's message.
- [ ] A duplicate category name returns 409.
- [ ] **Mobile goal deadline:**
  - Replace the free-text field with a date picker.
  - Show the deadline with `formatDate` instead of the raw ISO string.

### Task 3.6: Bill notifications on one service (NUM-11, API part of GAP-7)

**Files:**
- Create: `apps/web/lib/services/notifications.ts`, `apps/web/app/api/v1/notifications/dismiss/route.ts`
- Modify: `apps/web/app/api/notification-action.ts`, `v1/notifications/bills/route.ts`, `packages/api/src/index.ts`

- [ ] Move `getUpcomingBills`, `dismissNotification` and `dismissAllNotifications` into the service, so v1 uses web's rules:
  - a 14-day window
  - dismissed notifications are respected
  - bills computed from transactions when no invoice row exists
  - bills due today are included
  - currency is returned
- [ ] Add `POST /api/v1/notifications/dismiss` with body `{ id } | { all: true }`, and `notifications.dismiss` in the client.

### Task 3.7: Smaller parity fixes (NUM-9, NUM-12, NUM-13, NUM-14)

- [ ] **Installment edits** (decision D5): either block amount edits on installment rows on both platforms, or make plan deletion refund the sum of the remaining installments instead of the parent's original amount.
- [ ] **Goals:** set `isCompleted = currentAmount >= targetAmount` on every update and contribution, and use `{ increment }` for contributions.
- [ ] **Categories:**
  - Renaming updates transactions and spending limits that use the old name, in the same DB transaction.
  - Deleting shows how many transactions use the category and asks for confirmation, on both platforms.
- [ ] **Spending limits:** lock the category field when editing on mobile. The web upsert writes `parse.data`, not the raw input.

---

## Phase 4: Billing and subscriptions

### Task 4.1: One active provider at a time (BIL-1)

**Files:** `apps/web/app/api/webhooks/revenuecat/route.ts`, `apps/web/app/api/webhooks/stripe/route.ts`, `apps/web/app/api/billing-action.ts`, `apps/web/app/(protected)/billing/billing-content.tsx`, `apps/mobile/app/(app)/subscription.tsx`

- [ ] **RevenueCat** EXPIRATION, CANCELLATION and PAUSED only downgrade the user when `subscriptionProvider` is `apple` or `google`.
- [ ] **Stripe** `customer.subscription.deleted` and the sync only touch users whose provider is `stripe`.
- [ ] **Web billing page:**
  - When the provider is apple or google, show "Managed in the App Store / Google Play" instead of the plan picker.
  - `createCheckoutSession` refuses if any active subscription exists.
- [ ] **Mobile paywall:** when an active Stripe subscription exists, show "Managed on the web" instead of the purchase buttons.
- [ ] Later (decision D6): store each provider's state separately, so that one provider's events can't erase the other's.

### Task 4.2: Store plan tiers (BIL-2)

Depends on decision D2.

- [ ] **If Premium is sold in the stores:**
  - Create the products and a Premium entitlement in App Store Connect, Google Play and RevenueCat.
  - Map the entitlement in `resolvePlanTier` in `webhooks/revenuecat/route.ts`.
  - Show both tiers on the paywall.
- [ ] **Otherwise:** keep Pro only on mobile, and make the paywall copy match `PLAN_LIMITS.pro`.

### Task 4.3: Store trials and grace periods (BIL-3)

**Files:** `apps/web/app/api/webhooks/revenuecat/route.ts`, `apps/web/lib/subscription.ts`, `apps/mobile/app/(app)/subscription.tsx`, `apps/mobile/app/(app)/dashboard.tsx`

- [ ] On a RevenueCat purchase with `period_type: "TRIAL"`, set `trialEndsAt` from `expiration_at_ms`.
- [ ] On `BILLING_ISSUE` for apple/google, keep the stored tier until EXPIRATION arrives, instead of dropping to free immediately.
- [ ] **Mobile:**
  - A **store trial** (`trial` with provider apple or google) counts as subscribed: show Manage and hide Upgrade.
  - The **default 14-day trial** (no provider) keeps showing Upgrade, because the user hasn't bought anything yet.
  - The trial banner shows the real number of days left, and doesn't say "ending soon" from day one.

### Task 4.4: Trial-expiry email for the default trial (BIL-4)

**Files:** `apps/web/app/api/cron/trial-expiry-reminders/route.ts`

- [ ] Also select users without a provider whose `createdAt + 14 days` falls inside the reminder window.
- [ ] Make sure each user gets the email once. Reuse however the existing path avoids repeats; if it doesn't, record the send in `audit_log`.

### Task 4.5: Fresh store status (BIL-5)

- [ ] Store the RevenueCat "cancelled but not yet expired" state, and return `cancelAtPeriodEnd: true` for it from `GET /api/v1/billing/subscription`.
- [ ] After a purchase, mobile re-checks `billing.subscription` every 2 seconds for up to 20 seconds, until the webhook has landed.

---

## Phase 5: Remaining mobile features

Each task here adds a screen on top of API work done earlier. Verify each one in the simulator.

- [x] **Task 5.1: Categories (GAP-3).**
  - A create/edit screen reached from settings, with fields for name, type (expense/income/both), icon and color.
  - Extend the mobile icon mapping so it covers the Lucide names in `lib/category-data.ts`.
  - Deleting shows the in-use warning from Task 3.7.
- [x] **Task 5.2: Edit a goal (GAP-4).** An Edit action on each goal card opens the create form prefilled, and saves with `goals.update`.
- [x] **Task 5.3: Invoice detail (GAP-5).**
  - Turn `invoices.tsx` into an `invoices/` folder with `_layout.tsx`, `index.tsx` and `[id].tsx`.
  - The detail screen shows the invoice's transactions, the account it was paid from, and actions to pay a partial amount, unpay and delete.
- [x] **Task 5.4: Recurring transactions (GAP-6).**
  1. Fix web first: `updateTransaction` saves the recurring fields, and the transactions page gets a pause/resume toggle that uses `toggleRecurringStatus`.
  2. Add recurring fields to the transactions service (Task 3.3), plus `PATCH /api/v1/transactions/[id]/recurring`.
  3. Mobile: frequency and end-date fields on add/edit, a recurring badge in the list, and a pause toggle.
- [x] **Task 5.5: Notifications bell (GAP-7).** A bell in the dashboard header with a badge count. The list comes from `notifications.bills`, and items can be dismissed.
- [x] **Task 5.6: CSV export (GAP-8).**
  - Add `expo-file-system` and `expo-sharing` with `npx expo install`.
  - Download `/api/v1/transactions/export` with the bearer token and open the share sheet.
  - A 403 opens the paywall.
- [x] **Task 5.7: Onboarding (GAP-9).**
  - On first run, show currency selection and the "add your first account or card" forms from Task 2.4.
  - Mark it done through a new `POST /api/v1/user/onboarding`, which calls `completeOnboarding` from a service.
- [x] **Task 5.8: Apple, Google and GitHub sign-in (MOB-12, GAP-10). Done 2026-12-09 (decision D4).**
  - Server: `@better-auth/expo` plugin, `fixpenses://` in `trustedOrigins`, `apple` social provider (native id-token verification, bundle id `com.fixpenses.app`), `apple` in `trustedProviders`. Default categories are seeded by the existing user-create hook for every sign-up method.
  - Mobile: `lib/social-auth.ts` and `components/SocialAuthButtons.tsx` on the login and sign-up screens. The session token goes to `tokenManager`, the same as the email login.
  - Needs a new native build (`expo-apple-authentication`, `expo-web-browser`, `expo-crypto`) and the owner's Apple Developer setup; see the owner tasks.

---

## Phase 6: Mobile code quality

- [x] **Task 6.1: Zero TypeScript errors (QA-1).**
  - Fix the login/signup `ControlledInput` generics and the `marginVertical` web style.
  - The runtime ones are already fixed in Task 2.6.
  - Then remove `continue-on-error` from `mobile-ci.yml`.
- [x] **Task 6.2: Query keys (QA-2).**
  - Create `apps/mobile/lib/query-keys.ts` with a key factory.
  - Every mutation that moves money invalidates cards, accounts, invoices, dashboard, reports and budget.
  - Category changes invalidate every category key.
- [x] **Task 6.3: Error states (QA-3).**
  - Each screen shows an error message with Retry when `isError` is true.
  - Replace `Promise.all` with `Promise.allSettled` where one failure shouldn't blank the screen.
- [x] **Task 6.4: Theme colors (QA-4).**
  - Replace color literals with tokens from `lib/theme.ts`, adding tokens where none fits.
  - Remove the leftover indigo palette.
- [x] **Task 6.5: Robustness (QA-5).**
  - Give `request()` a 15-second timeout with `AbortController`.
  - Add `catch` to the SecureStore reads in both layouts, falling back to login.
  - Await `initRevenueCat()`, and guard `Purchases.configure`.
- [x] **Task 6.6: Dead code (QA-7).** Delete `app/(app)/transactions/add.tsx`, `App.tsx` and `index.ts` in mobile, `components/BackupDownloadButton.tsx` in web, and any v1 route that no client calls after Phase 2.
- [x] **Task 6.7: Admin backup (SEC-14).** Require a fresh sign-in, or allow cookie sessions only, for `/api/v1/admin/backup`. Log every download to `audit_log`.

---

## Phase 1 status (2026-10-30)

Phases 0 and 1 (Tasks 0.1–0.3 and 1.1–1.7) are done and committed on `feat/mobile-web-parity`, along with fixes for the 12 bugs QA found while testing them (QA-1 to QA-12). QA re-tested everything:
- The `api`, `transaction-date` and `billing` Playwright projects pass.
- Web `tsc` is clean.
- The mobile typecheck is at its 11-error baseline.
- The iOS bundle builds.

**Changes beyond the tasks as written.** Later tasks should rely on these:
- **Per-user lock:** plan limits are checked and applied under a per-user advisory lock (`withUserPlanLock` in `apps/web/lib/plan-guards.ts`), both in v1 and in the web create actions. Any new create that counts against a limit, such as Task 2.4's services, must use it.
- **Monthly cap:** it counts transactions created this month (`createdAt`), not by their date, and an installment purchase counts once.
- **Test routes:** the routes under `app/api/test-utils/` only work with `ENABLE_TEST_UTILS=1`. Playwright sets it for servers it starts; add it to `apps/web/.env.local` for a server you start yourself.
- **Reverse proxies:** there is an optional `TRUSTED_PROXIES` env var, and the README documents the reverse-proxy setup.
- **Dates:** stored transaction and bill dates are UTC-midnight calendar days. Display them with `toUTCISODate` / `formatShortDateUTC` from `@simple-expenses/utils`, not with local-time formatters.

**Open items found during Phase 1**

| ID | Item | Goes to |
|---|---|---|
| QA-13 | Web pages and server actions trust Better Auth's 5-minute session cookie cache, so a banned user keeps web access for up to 5 minutes. v1 is immediate. | Decision D8 |
| QA-14 | The dashboard's "Due" labels and the notifications bell show UTC-midnight due dates a day early west of UTC. Also, `getCurrentMonthInvoices` builds some due dates in server-local time. | Task 2.5 |
| — | Other stored dates shown or computed in local time: the mobile invoices month label (`invoices.tsx:119`); server month windows built with `new Date(y, m, 1)`, correct only on a UTC server; local `setMonth` on UTC dates in `invoice-action.ts`. | Phase 3 (add a dates task) |
| — | If the server stalls for more than 10 s, queued creates fail with Prisma P2028 (a 500) instead of waiting. Consider returning 503 with `Retry-After`. | Task 3.3 |
| — | `installments` has no upper bound, so a huge value holds the user's plan lock until the 10 s timeout (SEC-11). | Task 3.3 |
| — | ESLint crashes on every file because of the root `brace-expansion` override. This predates the branch and also breaks CI lint. | Decision D9 |
| — | `docker-compose.yml` and `docker-compose.dev.yml` publish port 3000 on all interfaces. | Infra (the README documents the risk) |

## Phase 2 status (2026-10-30)

Tasks 2.1, 2.2, 2.3, 2.4, 2.6, 2.7 and 2.8 are done and committed, along with fixes for the 14 bugs QA found (P2-1 to P2-14). QA re-tested everything:
- The `api` project gives 116 passed and 6 skipped. The skipped tests are the Mailpit-gated email tests.
- The `transaction-date` and `billing` projects pass.
- Web `tsc` is clean, and the mobile typecheck has **0 errors**, so Task 6.1 can make it blocking in CI.
- The iOS bundle builds.

**Update 2026-12-01: Phase 2 is complete.** Task 2.9 is committed (D2, D3), and so is Task 2.5 (D1, D7), together with fixes for the bugs QA found in them (P2-18 to P2-34). QA re-tested everything:
- The `api` project gives 183 passed and 6 skipped. `invoices.spec.ts` has 18 tests.
- `billing` passes, and web `tsc` and the mobile typecheck have 0 errors.
- A random-sequence test passed 22 runs of 50 steps with no balance drift. Its steps were pay, unpay, delete, change account, add, edit, re-date and delete purchases, installments, cashback, and bill-day edits, on bill days 1–31.
- The new web pay dialog and the new mobile bill screens have not been tried in a browser or on a device.

**How bills work now (Task 2.5).** Later tasks should rely on these:
- **One service:** `lib/services/invoices.ts` serves web actions, v1, the dashboard, notifications and the reminder cron. Pay, unpay, delete and change-account run under `withUserPlanLock`. The billing-period date math lives in `lib/services/billing-periods.ts`, which clamps bill and payment days of 29–31 to the month's last day.
- **The ledger:** a bill's total is always the live sum of its purchases (D1 window: after the previous period's start, up to and including the bill's start).
  - A card's payments form one pool that settles the oldest debt first.
  - `remainingAmount` and `isPaid` come only from this ledger.
  - `previousBalanceOwed` is the earlier purchases minus the payments on other invoices, so `total + previousBalanceOwed − creditFromPreviousMonth − paidAmount == remainingAmount` whenever something is owed.
  - The stored `invoice.isPaid`, `totalAmount` and `previousBalanceOwed` are a write-only cache. Never read them for a decision.
  - Clients show and pay `remainingAmount`.
- **Bill payment rows (D7):** a payment adds a bank row "Bill payment: <card>", with category "Transfer", type "transfer", `paidInvoiceId` and `isBillPayment = true`.
  - The row can't be edited or deleted. Unpay or delete the invoice instead; both refund the payment, including part-payments.
  - It stays as history (still protected) after its card is deleted.
  - It doesn't count toward the Free monthly limit or reports. It is included in the CSV export, like other transfers.
  - Paying from an account in another currency is refused.
- **v1 changes:**
  - New: `GET /invoices` and `POST /invoices/pay`.
  - Removed: `PUT /invoices/:id`, `/credit-cards/:id/invoice` and `/credit-cards/:id/pay-invoice`.
  - v1 transactions now carry `paidInvoiceId` and `isBillPayment`.

**Open items found in Tasks 2.5 and 2.9**

| ID | Item | Goes to |
|---|---|---|
| — | The bill-reminder cron only looks at cards with a stored invoice row, so a bill that is only a carried balance gets no email. Notifications and the dashboard do show it. | Task 3.6 follow-up |
| P2-35 | A payment made on a newer bill shows up as "credit from previous month" on the oldest bill when that bill is reopened. The numbers are right, but the label reads oddly. | Informational |
| P2-36 | Deleting purchases after they were paid leaves the card's available balance above its limit: a credit, the same as P2-15. | Accept |

**Changes beyond the tasks as written.** Later tasks should rely on these:
- **Transactions service:** update, delete and transfer moved into `lib/services/transactions.ts`, which runs under `withUserPlanLock` and uses increment/decrement. This is part of Task 3.3, done early. Any other code that changes a balance should join that lock.
- **Decided rules:**
  - Installment amounts can't be edited (D5).
  - Card cashback is allowed on create and edit, but the available balance may not go above the card limit.
  - "Transfer" can't be used as an ordinary category.
  - A card or account's currency is locked once it has transactions.
- **Background emails:** verification and reset emails are sent as Better Auth background tasks through Next `after()`. In-process test scripts that import `lib/auth` must set `globalThis.AsyncLocalStorage` first.

**Open items found during Phase 2**

| ID | Item | Goes to |
|---|---|---|
| P2-15 | Deleting an expense on a card that has cashback can leave the available balance above the limit. That is effectively a credit balance, which banks allow. | Recommendation: accept it |
| P2-16 | The per-email limit (3 per hour on resend-verification and forgot-password) lets anyone block a victim's verification or reset emails for an hour. | Decision D10 |
| P2-17 | A sign-up still takes about 45 ms longer for a new email than for an existing one, because of the database work (user insert and category seeding). | Informational |
| — | Invoice payment, unpay and delete, and the recurring cron, still change balances outside the user lock. | Invoices: done in Task 2.5. Cron: Task 3.3 |
| — | `app/api/v1/openapi/route.ts` still describes `/categories/seed` as returning 201 and only working when there are no categories. | Task 6.6 |

## Phase 3 status (2026-10-30)

Tasks 3.1–3.7 are done and committed, along with fixes for the 13 bugs QA found (P3-1 to P3-14, except P3-10, which waits for D11). QA re-tested everything:
- The `api` project gives 165 passed and 6 skipped (the Mailpit-gated tests).
- The `transaction-date` and `billing` projects pass.
- Web `tsc` is clean and the mobile typecheck has 0 errors.
- The web flows were checked in a browser in Asia/Karachi and America/Los_Angeles.

**Changes beyond the tasks as written**
- **Services:** reports, the dashboard, goals, spending limits, category CRUD and notifications all live in `lib/services/` and are shared by web and v1.
- **Headline totals:** net worth is the bank balance minus card debt. Headline totals count the preferred currency only, on both platforms; bills in other currencies are shown separately.
- **Categories:** "Transfer" is a reserved category, and names are unique regardless of case. A spending limit needs an existing expense category.
- **Recurring transactions:** they keep their original day of the month, and the cron creates each instance on its date.
- **Query values:** month and year must be plain integers, and must be sent together where both apply.
- **Lock timeouts:** v1 returns 503 with `Retry-After` when the per-user lock times out.

**Open items found during Phase 3**

| ID | Item | Goes to |
|---|---|---|
| P3-10 | A transfer between accounts in different currencies moves the same number on both sides, with no conversion. | Decision D11 |
| — | The dashboard's monthly income and expense still add every currency together, with a note shown. It needs a currency-aware reporting query. | Phase 3 follow-up |
| — | `credit-card-action.ts` and `invoice-action.ts` still build some invoice dates in server-local time (`getUpcomingInvoice`, local `setMonth`). | Task 2.5 |
| — | The OpenAPI document is out of date for `/categories/seed`, `/categories/:id`, `/dashboard` and `/notifications/dismiss`, and for the 400, 409 and 503 responses. `docs/expense-income-calculations.md` doesn't mention installment parents. `ConflictError` lives in `category-crud.ts` instead of `errors.ts`. | Task 6.6 |

## Phase 4 status (2026-12-01)

Tasks 4.1–4.5 are done, together with fixes for the bugs QA found in them (P4-0 to P4-20). P4-15 is accepted as it is. QA re-tested everything:
- The `api` project gives 230 passed. `billing-webhooks.spec.ts` has 43 tests, and its email tests assert in Mailpit.
- `billing` passes, and web `tsc` and the mobile typecheck have 0 errors.
- The web billing page and the new mobile subscription screens have not been tried in a browser, in the simulator, or with real store purchases.

**How subscriptions work now.** Later tasks should rely on these:
- **One provider at a time:** each webhook only acts on users whose stored provider it owns.
  - RevenueCat events must come from the store that holds the subscription (APP_STORE or MAC_APP_STORE map to apple, PLAY_STORE to google). Events from STRIPE, RC_BILLING, PROMOTIONAL, AMAZON or an unknown store are ignored.
  - Stripe `created`, `updated` and `deleted` events only apply to the stored subscription id, or to a replacement when the stored subscription has ended.
- **First active subscription wins (part of D6):**
  - Stripe against a store: a second purchase while the other subscription is live is ignored and logged as `billing.double_subscription` in `audit_log`, so support can refund it.
  - Store to store: the newest store purchase wins (for example, moving from iPhone to Android), and the switch is logged.
  - Checkout returns 409 `{ error, provider }` while any paid subscription is live.
- **Store events:**
  - Granting events need an expiry in the future. NON_RENEWING_PURCHASE is ignored.
  - A TRIAL purchase sets `trialEndsAt`.
  - BILLING_ISSUE sets `past_due` and keeps the tier, storing the grace end when the store sends one.
  - CANCELLATION with a future expiry sets `subscriptionCancelAtPeriodEnd`.
  - TRANSFER moves the subscription inside a transaction that locks both users, unless the destination already has a live subscription (`billing.transfer_conflict`).
  - Bad payloads get 400.
- **Missed expiry safety net:** a store subscription stops counting 2 days after `currentPeriodEnd`, or 16 days after it when `past_due`. It is then reported as `provider: null`, `status: "expired"`, `free`. The DB row is not changed on read. `isStoreSubscriptionLive` in `lib/subscription.ts` is the one rule; account deletion uses it too.
- **Trial reminder cron:**
  - It covers default-trial users (`trialEndsAt` or `createdAt` + 14 days).
  - Each user is reminded once per trial (`lastTrialReminderAt`). It used to remind daily for 3 days.
  - It skips store trials and Stripe trials that will convert on their own.
- **Mobile:** the rules live in `apps/mobile/lib/subscription-state.ts`.
  - Stripe subscribers see "Managed on the web".
  - Store subscribers see Manage in the App Store or Google Play.
  - After a purchase, the app re-checks every 2 s for up to 20 s.

**Open items found in Phase 4**

| ID | Item | Goes to |
|---|---|---|
| D6 | A store purchase made while Stripe is live, past_due or set to cancel is charged by the store but grants nothing until Stripe ends. It is only logged in `audit_log`, and mobile hides the purchase UI in those states. If a Stripe `deleted` webhook is lost, a stale live Stripe subscription blocks store purchases. Storing each provider's state separately would fix both. | Decision D6 |
| — | A `past_due` store subscription always gets 16 days past `currentPeriodEnd`, even when the store sent its own grace end. If EXPIRATION is then missed, access can run up to 16 days past the grace end. Telling the two cases apart needs a column. | Accept, or do it with D6 |
| — | Confirm that the RevenueCat dashboard's current offering holds only Pro products (D2). The code can't check it. | Owner, before the store release |
| P4-15 | When a store purchase made during the default trial is refunded or ends early, the remaining default trial days come back. | Accepted |

## Phase 5 status (2026-12-01)

Tasks 5.1–5.7 are done, together with fixes for the bugs QA found (P5-1 to P5-6). Task 5.8 has only the interim login hint, because social sign-in waits for D4. QA re-tested everything:
- The `api` project gives 247 passed. New specs: `transactions-recurring.spec.ts` (11 tests) and `onboarding.spec.ts` (5).
- `billing` passes, web `tsc` and the mobile typecheck have 0 errors, and the iOS bundle builds.
- **Not verified in the simulator yet:** every Phase 5 screen. QA could only read the mobile code against real API responses. See "Simulator checklist" below.

**Changes beyond the tasks as written.** Later tasks should rely on these:
- **Recurring transactions:**
  - The recurring fields live only on the original. A generated repeat is an ordinary row (`parentRecurringId` set) that can be edited, but can't be made recurring or paused.
  - Turning recurring off keeps the existing repeats.
  - Turning it back on, or resuming, continues from the latest repeat and skips the dates that were missed (`firstDateFromToday`, keeping the day-of-month anchor), so nothing is back-filled or created twice.
  - Resume is refused when no scheduled date is left before the end date.
  - A frequency or end date without `isRecurring` is a 400.
  - v1: `PATCH /api/v1/transactions/:id/recurring` `{ active }`, and PUT accepts the recurring fields.
- **Onboarding:**
  - `lib/services/onboarding.ts` serves `POST /api/v1/user/onboarding` `{ currency? }` and the web action.
  - Mobile shows onboarding only to users whose flag is false and who have no accounts or cards. Existing users with data are marked complete silently.
- **Bill detail:** `/(app)/invoices/[id]`, where `id` is the invoice id or "open" with `cardId` and `periodEnd` (`lib/bill-route.ts`). The bell opens a stored bill there, and an unstored one on its card.
- **Native modules:** `expo-file-system` and `expo-sharing` (with the config plugin) were added for CSV export. A new development build is needed; an existing dev client won't have them.

**Simulator checklist (owner, on a fresh dev build)**
1. **Sign-up and onboarding:**
   - A new user sees onboarding: currency, then add an account or card, then Done or Skip.
   - An existing user with data never sees it, and there is no dashboard flash.
2. **Categories** (Settings → Categories):
   - Create, edit and delete a category.
   - A duplicate name or "Transfer" shows an error.
   - Delete shows the counts.
   - The icon picker scrolls smoothly.
3. **Goals:** edit prefills the form. Clearing the deadline works, and the deadline keeps the same day.
4. **Bell:**
   - The badge count is right.
   - Dismiss and Dismiss all work.
   - Tapping a bill opens its detail or its card.
   - The badge drops after you pay a bill.
5. **Bill detail:**
   - Stored, open and part-paid bills all display correctly.
   - Pay part of a bill, undo the payment, and delete the invoice.
   - Back navigation returns to where you came from.
6. **Recurring transactions:**
   - Add one with a frequency and end date.
   - The list shows the frequency, Paused and Auto badges.
   - Pause and resume work.
   - Editing an original and editing a repeat both behave.
   - The end-date picker works on iOS and Android.
7. **CSV export** (Reports): export the shown month and all transactions; the share sheet opens. A non-Premium user sees the Premium-on-web message.
8. **Login:** the "Signed up with Google or GitHub?" link opens the website.
9. **Narrow screens:** the row actions (pause, edit, delete) fit.

## Phase 6 status (2026-12-01)

Tasks 6.1–6.7 are done, together with fixes for the 6 Low bugs QA found (P6-1 to P6-6). QA found no regressions. It diffed every mobile mutation's invalidation against the previous commit, and none was dropped.

**Checks:**
- The `api` project gives 255 passed, `billing` gives 4 passed, web `tsc` and the mobile typecheck have 0 errors, and the iOS bundle builds.
- Mobile CI now fails on a type error.

**Changes beyond the tasks as written.** Later work should rely on these:
- **Query keys:** every mobile query key comes from `apps/mobile/lib/query-keys.ts` (`qk`).
  - Anything that moves money calls `invalidateMoney(queryClient)`.
  - Category changes call `invalidateCategories(queryClient)`.
  - Never write a key array inline.
- **Error states:** screens show `components/ErrorState.tsx` (message and Retry) when a query fails with no data.
- **Colours:** they come from `lib/theme.ts` (`colors` and `gradients`). Only the goal and category colour palettes that users pick from are literal values.
- **Request timeout:** `request()` (`packages/api`) times out after 15 s, body read included. A write that times out tells the user it may still have been saved. CSV export has its own 60 s limit.
- **Admin backup:**
  - It accepts only a browser cookie session younger than 10 minutes. Any `Authorization` header gets a 403, and HEAD gets a 405.
  - Every download is written to `audit_log` before any data is sent. If that write fails, the route returns 503.
  - The admin page has the download button (`BackupDownloadButton`), which the plan had listed as dead code.
- **v1 routes:** none were deleted. `GET /api/v1/invoices/current` has no caller but is documented as public API. It is a candidate for removal.

**Open items found in Phase 6**

| ID | Item | Goes to |
|---|---|---|
| — | 11 browser tests in the `chromium` and `auth-flows` projects fail. They also fail on `main`: the spec files and the pages they test are unchanged by this branch.<br>• `ui-consistency.spec.ts` looks for a `<footer>` the protected pages don't render, and calls the non-existent `page.viewport()`.<br>• `blog.spec.ts` and the admin tests in `auth.spec.ts` need `TEST_USER` to be an admin.<br>• The sign-up tests expect a redirect to the dashboard, but sign-up requires email verification.<br>The default `TEST_USER` in `e2e/fixtures/auth.ts` is a real personal account; use a seeded test admin instead. | Follow-up: fix or delete these specs |
| — | A write that times out after 15 s may still have been saved, and a retry can duplicate it. Idempotency keys on create, transfer and pay would remove the risk. | Later |

## Release steps (run once per environment after deploying this branch)

1. **Default categories for existing users:** from `apps/web`, run `npx tsx scripts/backfill-default-categories.ts`. It is safe to re-run.
2. **Recurring income stored as "expense"** (before NUM-7 was fixed):
   ```sql
   UPDATE transaction SET type = 'income'
   WHERE "parentRecurringId" IS NOT NULL AND amount < 0 AND type = 'expense';
   ```
3. **Release notes:**
   - Web report and dashboard totals go down for users with installment purchases, which used to be counted twice.
   - Transfers no longer count as income or expense on mobile or in CSV exports.
   - Dates picked in UTC+ time zones are no longer saved a day early.
   - Paying a card bill now adds a "Bill payment" row to the paying bank account's history. Bills include any unpaid amount carried from earlier bills, and a payment settles the oldest debt first.
   - Bills for cards with a bill day of 29–31 now end on the month's last day in short months.
4. **Migrations:** `npx prisma migrate deploy` applies these. The second one backfills existing rows.
   - `add_transaction_paid_invoice_id`
   - `add_transaction_is_bill_payment`
   - `add_subscription_cancel_at_period_end`
5. **Billing env and dashboards:**
   - Set `REVENUECAT_WEBHOOK_SECRET`, `STRIPE_WEBHOOK_SECRET` and `CRON_SECRET` in production.
   - In RevenueCat, enable the webhook for all event types, including TRANSFER and BILLING_ISSUE.
   - Check that the current offering holds only Pro.
6. **More release notes:**
   - Default-trial users now get one trial-ending email, 3 days before the end. Before, nobody got it, and Stripe trials got one every day for 3 days.
   - App Store and Google Play subscribers are shown as store-managed on the web.
7. **Mobile release:** build a new binary, since Phase 5 adds the native modules `expo-file-system` and `expo-sharing`. Existing mobile users will be marked as onboarded on their first visit to the dashboard if they have an account or card.

## Decisions needed

| # | Decision | Needed by | Recommendation |
|---|---|---|---|
| D1 | Which billing-period rule invoices use. This changes the web dashboard's numbers. | Task 2.5 | **Decided 2026-12-01:** the card page's rule (bill the previous window, UTC). The dashboard follows it. |
| D2 | Whether Premium is sold in the App Store and Google Play | Tasks 2.9, 4.2 | **Reversed 2026-12-09:** Pro and Premium both sold in the app. (Earlier, 2026-12-01: Pro only.) |
| D3 | Staging and production API URLs for `eas.json` | Task 2.9 | **Decided 2026-12-01:** production `https://fixpenses.com`; staging stays a placeholder until it is deployed. |
| D4 | GitHub/Google sign-in on mobile | Task 5.8 | **Decided 2026-12-09:** Apple, Google and GitHub sign-in in the app. Apple App Store Guideline 4.8 requires Sign in with Apple once an app offers social login. Google and GitHub run in the system browser through Better Auth's Expo plugin (iOS and Android); Apple is native on iOS (`expo-apple-authentication`, identity token verified by Better Auth). |
| D5 | What editing an installment's amount should do | Task 3.7 | Block it, and let users delete and re-create the plan. |
| D6 | Store each provider's subscription state separately | Task 4.1 | Do it after Task 4.1's guards. It needs a schema migration. **2026-12-01:** Phase 4 added a stopgap: the first active subscription wins, and overlaps are logged to `audit_log`. The remaining gaps are listed under Phase 4 status. |
| D7 | Should paying a bill add a transaction to the bank account's history? Today neither platform does. | Task 2.5 | **Decided 2026-12-01:** yes. |
| D8 | Should web sessions see a ban immediately (QA-13)? | Before the next release | Keep the 5-minute cookie cache. Bans are rare and done by an admin. |
| D9 | How to fix ESLint (the `brace-expansion` override) | Now, since CI lint is affected | Find which advisory the `>=5.0.5` pin addresses, then either scope the override so `minimatch@3` gets a patched 1.x, or upgrade ESLint's dependencies. |
| D10 | The per-email limit window for resend-verification and forgot-password (P2-16) | Before the first store release | Shorten it to 15 minutes, so a blocked owner can try again soon while a flood stays capped. |
| D11 | Transfers between accounts in different currencies (P3-10) | Before the first store release | Refuse them ("Transfers between currencies aren't supported yet") until conversion exists. The alternative is letting the user enter the amount received. |

## Final verification

- [ ] `npx playwright test` passes for every project, including `api` (run from `apps/web/`). As of 2026-12-01: `api`, `billing`, `transaction-date` and `setup` pass. The 11 failures in `chromium` and `auth-flows` also fail on `main` (see Phase 6 status).
- [x] `npm run typecheck -w @simple-expenses/mobile` reports 0 errors, and `npx expo export --platform ios` succeeds. (2026-12-01)
- [ ] In the simulator, a fresh mobile-only user can:
  1. sign up, verify the email and log in
  2. add an account and a card
  3. add an expense, income, a transfer and an installment purchase
  4. pay a bill
  5. see the same report totals as the web app for the same month
  6. sign out, then sign back in
  7. delete the account
