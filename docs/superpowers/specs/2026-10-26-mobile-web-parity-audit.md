# Mobile ↔ Web Parity Audit

Date: 2026-10-26
Status: Complete. Implementation plan: `docs/superpowers/plans/2026-10-26-mobile-web-parity.md`

## Scope and method

The audit covers all of `apps/mobile` and `packages/api`, every route under `apps/web/app/api/v1`, and the web server actions, libraries and pages those routes mirror (`apps/web/app/api/*-action.ts`, `apps/web/lib`, `apps/web/app/(protected)`).

- Five audit passes ran in parallel, one per area:
  - auth and account
  - transactions and categories
  - cards, accounts, invoices and dashboard
  - goals, limits, reports, notifications and billing
  - API contract, v1 security and mobile code quality
- Each pass traced every operation through four layers: web server action → v1 route → `packages/api` client method → mobile screen. It compared validation, ownership checks, plan guards and side effects (balances, invoices).
- Findings marked ✔ were re-checked afterwards by reading the code directly. These include every Critical finding and most High ones. Unmarked findings come from a single audit pass that cited file:line evidence.
- Route existence was checked against the local dev server with unauthenticated GET requests. A 404 means there is no route; a 401 or 405 means the route exists.
- `tsc --noEmit` was run on `apps/mobile`.

Path shorthand below: `web/` = `apps/web/`, `mob/` = `apps/mobile/`, `client` = `packages/api/src/index.ts`, `v1/` = `apps/web/app/api/v1/`.

## Does mobile use the same API as web?

No. The two apps share the database and Better Auth, but not the code that does the work.

| | Web | Mobile |
|---|---|---|
| Entry point | Server Actions in `web/app/api/*-action.ts` (17 files), called directly from pages | REST routes in `v1/**` (40 route files), called through `packages/api` |
| Auth | Better Auth cookie session | Better Auth bearer token (`web/lib/api-auth.ts`) |
| Validation | zod schemas in `web/lib/validations/*` | Hand-written checks per route; most routes skip the zod schemas |
| Plan limits | `web/lib/plan-guards.ts` on every create | Only on the two CSV export routes |

Code that both apps really do share:
- the Prisma client
- Better Auth sign-in and sessions
- `web/lib/sanitize.ts` and `web/lib/category-validation.ts`
- the two CSV export routes. The web Export buttons call `/api/v1/transactions/export` and `/api/v1/reports/export` with cookie auth.

Everything else is written twice: every create, update and delete, and every calculation (reports, dashboard, invoice periods, bill notifications). The two copies have drifted apart, and that drift causes most of the findings below. The plan therefore moves each area's logic into one shared service that both the server action and the v1 route call.

## Summary

| Severity | Count | IDs |
|---|---|---|
| Critical | 4 | SEC-1, SEC-2, MOB-1, MOB-2 |
| High | 13 | SEC-3, SEC-4, MOB-3–MOB-7, NUM-1–NUM-3, BIL-1, BIL-2, GAP-1 |
| Medium | 21 | SEC-5–SEC-8, SEC-15, MOB-8–MOB-13, NUM-4–NUM-11, BIL-3, BIL-4 |
| Low | 12 | SEC-9–SEC-14, MOB-14, NUM-12–NUM-14, BIL-5, BIL-6 |

Plus 9 more missing features (GAP-2–GAP-10) and 8 code-quality items (QA-1–QA-8).

The headline problems:
1. **A user who only uses the mobile app can't record anything.** New accounts get no categories, and mobile has no way to add a card or account (MOB-1, MOB-2).
2. **Mobile bypasses the plan limits.** A Free user gets unlimited cards, accounts and transactions through the API (SEC-1).
3. **Any paying user can give themselves Premium.** Better Auth lets users write their own `subscriptionStatus` (SEC-2).
4. **Bills don't work on mobile at all.** The client calls invoice routes that don't exist (MOB-3).
5. **The web app has number bugs of its own:**
   - Installment purchases are counted twice in reports (NUM-1).
   - Every date picked from the calendar is saved one day early in the UAE (NUM-3).

## Findings

### Security and money integrity

**SEC-1 · Critical · Plan limits are not enforced on v1 creates** ✔
- Evidence: `v1/transactions/route.ts:74`, `v1/credit-cards/route.ts:19` and `v1/bank-accounts/route.ts:19` never call `checkCanAdd*`. The web actions do (`credit-card-action.ts:24`, `bank-account-action.ts:23`, `transaction-action.ts:48`).
- Effect: on the Free plan (1 card, 1 account, 100 transactions/month) anyone with a bearer token can create unlimited cards, accounts and transactions. Any web user can get a token from `/api/v1/auth/login`.

**SEC-2 · Critical · Users can set their own `subscriptionStatus`** ✔
- Evidence: `web/lib/auth.ts:17-23` declares `subscriptionStatus`, `onboardingCompleted` and `preferredCurrency` as Better Auth `additionalFields` without `input: false`. So `POST /api/auth/update-user` accepts them from the signed-in user, with either a cookie or a bearer token.
- `getEffectivePlan` (`web/lib/subscription.ts:169-184`) trusts that field whenever a provider is set:
  - `"trialing"` returns `trial`, which gets Premium limits.
  - `"active"` returns the stored tier.
- Effect:
  - A paying Pro user can give themselves Premium.
  - A `past_due` user can restore paid access.
  - `preferredCurrency` accepts unsupported codes.

**SEC-3 · High · v1 login and signup bypass Better Auth rate limiting**
- Evidence: `v1/auth/login/route.ts:19` and `v1/auth/signup/route.ts:21,34` call `auth.api.*` in-process. Better Auth's limiter only runs in its HTTP router; `web/app/api/test-utils/seed-user/route.ts` even relies on this.
- The only limit left is in `web/proxy.ts`:
  - It is an in-memory counter of 40 writes per minute per IP, per server instance, shared with every other write.
  - It is keyed on the first `X-Forwarded-For` value, which can be spoofed wherever the app is reached directly (`docker-compose.yml` exposes port 3000).
- Web allows 5 sign-in attempts per 15 minutes (`auth.ts:51-54`).
- Signup also reveals whether an email is already registered: the chained sign-in returns 401 for an existing email and 403 for a new one.

**SEC-4 · High · Changing the password on mobile keeps every other session alive**
- Evidence: `v1/auth/change-password/route.ts:24-31` passes `revokeOtherSessions: false` and never sets `passwordChangedAt`. Web does both (`components/change-password-modal.tsx:64-72`, `user-action.ts:52-63`).
- Every error is reported as "Current password is incorrect".

**SEC-5 · Medium · Mobile sign-out doesn't end the server session or clear cached data**
- Evidence: `mob/app/(app)/settings.tsx:338-349` deletes only the local token; `auth.logout()` has no callers.
- Sessions last 7 days and are extended on use (`auth.ts:26-28`).
- The React Query cache (`mob/app/_layout.tsx:27-31`) is never cleared, so the next person to use the device briefly sees the previous user's data.

**SEC-6 · Medium · Banning a user doesn't revoke their sessions**
- Evidence: `web/app/api/admin-action.ts:97-111` only sets the flag, and `getApiUser` doesn't check `banned`.
- Effect: a banned user keeps API access until their session expires.

**SEC-7 · Medium · Cron routes accept `Bearer undefined` when `CRON_SECRET` is unset** ✔
- Evidence: all three cron routes compare the header against `` `Bearer ${env.CRON_SECRET}` ``, and the variable is optional (`web/lib/env.ts:56`).
- Action: confirm production has it set.

**SEC-8 · Medium · v1 invoice money routes trust the client** ✔
- `v1/credit-cards/[id]/pay-invoice/route.ts:26-58` takes `totalAmount`, the bill dates and the paid amount from the request body, and NaN gets past its checks.
- `v1/invoices/[id]/unpay/route.ts:42-45` and `v1/invoices/[id]/route.ts:89-92` reverse `totalAmount` instead of `paidAmount`. Web reverses `paidAmount` (`invoice-action.ts:61-68,333-340`).
- `PUT v1/invoices/[id]` overwrites dates and totals with no validation and no balance update.
- Effect: only the user's own records are affected, but card balances are left permanently wrong.

**SEC-9 · Low · The password-reset rate-limit rule never matches**
- Evidence: `auth.ts:60` targets `/forget-password`, but Better Auth 1.7 uses `/request-password-reset`.
- Effect: the default 3 per minute applies instead of the intended 5 per hour.

**SEC-10 · Low · `proxy.ts` ignores PATCH.** PATCH is missing from `ALLOWED_METHODS` and is rate-limited as a read (`proxy.ts:11,89`).

**SEC-11 · Low · v1 input validation gaps**
- No zod schemas are used for goals, spending limits, cards, accounts or invoices.
- The installment count has no upper bound.
- NaN amounts get through.
- Text fields have no length limits.
- A transfer to the same account is allowed (`v1/transactions/transfer/route.ts:30-38`; web blocks it at `transaction-action.ts:333-335`).
- A duplicate category name causes an unhandled 500.

**SEC-12 · Low · User names go into HTML emails unescaped** (`web/lib/email.ts:185,231,402`). Web also saves names unsanitized, while v1 sanitizes them.

**SEC-13 · Low · CSV exports don't neutralize formula cells** (`web/lib/csv.ts:2-8`).

**SEC-14 · Low · `admin/backup` returns every table to any admin bearer token.** The token lasts 7 days, there is no re-authentication, and the output is unpaginated (`v1/admin/backup/route.ts:26-56`).

**SEC-15 · Medium · Partial invoice payments are lost on delete, and can't be undone (both platforms)** ✔
- Deleting an invoice refunds the payment only when `isPaid` is true (`web/app/api/invoice-action.ts:43`; v1 does the same at `v1/invoices/[id]/route.ts:81`). A partially paid invoice is deleted without returning the paid amount to the bank account or reversing the card's balance.
- Unpay refuses any invoice that isn't fully paid (`invoice-action.ts:308-310`, `v1/invoices/[id]/unpay/route.ts:18`), so a partial payment can't be undone either.
- The web invoice page always pays `inv.totalAmount`, even after a partial payment (`web/app/(protected)/invoice/[id]/page.tsx:105-111`).

**No IDOR found:**
- Every v1 `[id]` route checks ownership.
- Create, transfer and pay verify that the card or account belongs to the user.
- PUT bodies only accept a whitelisted set of fields.

### Broken on mobile

**MOB-1 · Critical · New mobile users have no categories** ✔
- Default categories are seeded only when the web dashboard or categories page loads (`web/app/(protected)/dashboard/page.tsx:194`, `categories/page.tsx:250`).
- Nothing seeds them on signup, `packages/api` has no seed method, and mobile can't create categories.
- Adding income or an expense requires a category (`mob/app/add-transaction.tsx:277`, `v1/transactions/route.ts:122-127`).
- `v1/categories/seed` also uses a different list from `web/lib/category-data.ts`: emoji icons that render as a generic tag on web, and no "Transfer" category.

**MOB-2 · Critical · Mobile can't create, edit or delete cards or accounts** ✔
- The client has the methods, but no screen calls them.
- The empty state "Add a card to start tracking expenses" has no button (`mob/app/(app)/credit-cards/index.tsx:35-41`).
- Every transaction needs a card or account (`v1/transactions/route.ts:99-100`).
- Effect, together with MOB-1: a user who only uses the app can't record anything.

**MOB-3 · High · Bills don't work at all on mobile** ✔
- Evidence: `invoices.list` calls `GET /api/v1/invoices` and `invoices.pay` calls `POST /api/v1/invoices/:id/pay` (`client:434-447`). Neither route exists, so both return 404.
- The errors are swallowed, so:
  - the Invoices screen says "All invoices paid"
  - the dashboard never shows unpaid bills
  - card detail always says "No invoice for this month"
- The existing `v1/credit-cards/[id]/invoice` and `/pay-invoice` routes aren't a drop-in fix, because they compute billing periods and amounts differently from web:
  - server-local dates with the period ending on day g−1, versus UTC ending on day g
  - the open cycle versus the previous window
  - `previousBalanceOwed` is ignored
- See also NUM-5.

**MOB-4 · High · Every mobile signup ends in an error** ✔
- `v1/auth/signup/route.ts:34` signs in right after creating the account, but `requireEmailVerification` is on (`auth.ts:71`). The sign-in fails with 403 EMAIL_NOT_VERIFIED.
- The account exists and the verification email is sent, but the screen shows an error.
- There is no resend-verification endpoint, and later sign-ins don't resend the email.

**MOB-5 · High · Forgot password always fails** ✔
- Evidence: `client:195-204` posts to `/api/v1/auth/forgot-password`, which doesn't exist (404).

**MOB-6 · High · Editing an incoming transfer deducts twice its amount** ✔
- The list's edit action passes `type: "transfer"` and `Math.abs(amount)` (`mob/app/(app)/transactions/index.tsx:73-86`).
- The edit screen treats anything that isn't income as an expense, so it saves a positive amount (`mob/app/edit-transaction.tsx:45-47,101`).
- `v1/transactions/[id]/route.ts:58-83` then decrements the balance by the difference, which is twice the amount.
- Web doesn't allow editing transfers (`web/app/(protected)/transactions/page.tsx:752`).

**MOB-7 · High · Release builds point at placeholder servers** ✔
- `mob/eas.json:17,23` use `your-staging-domain.com` and `your-production-domain.com`.
- `mob/lib/api.ts:5` falls back to `localhost:3000`.

**MOB-8 · Medium · Error messages are lost, and a wrong password looks like an expired session**
- Better Auth errors come back as `{ code, message }`, but `request()` reads `body.error` (`client:108-116`). Users see "Request failed: 403".
- Every 401 triggers `onUnauthorized` (`client:103-106` → `mob/lib/api.ts:11-14`), including a wrong password on the login screen. That deletes the token and navigates to login.

**MOB-9 · Medium · Installment plans can't be deleted on mobile**
- The list hides parent rows, and deleting an installment returns 400 (`v1/transactions/[id]/route.ts:111-115`).
- The Transactions tab has no `onError`, so nothing happens.
- Web deletes the whole plan from any installment (`transaction-action.ts:524-563`).

**MOB-10 · Medium · Edit transaction screen**
- The Save button is blank: `edit-transaction.tsx:257` passes `title`, but `AuthButton` expects `label`.
- `type` is sent but PUT ignores it, so switching between expense and income leaves a stale type.
- Notes can't be cleared, because `notes: undefined` is dropped from the request.
- Future dates are blocked here but allowed on the add screen.

**MOB-11 · Medium · The transaction list never shows the account and always shows AED**
- The list reads `tx.creditCardName` / `bankAccountName` (`transactions/index.tsx:197-198`), but the API returns `creditCard.name`.
- Amounts are hardcoded to "AED" (`:120,124,128,203`), and v1 doesn't return the account currency.

**MOB-12 · Medium · Users who signed up with GitHub or Google can't sign in on mobile.** Mobile has no social sign-in, these users have no password, and the reset flow is broken (MOB-5).

**MOB-13 · Medium · `subscription` shows up as an extra tab** ✔. It isn't declared in `mob/app/(app)/_layout.tsx:57-65`, and expo-router adds undeclared routes as tabs.

**MOB-14 · Low · The mobile transfer form drops the description.** The form has no description field (`mob/app/add-transaction.tsx:290-297`), and v1 names both legs after the notes (`v1/transactions/transfer/route.ts:51-53,64-66`), unlike web.

### Numbers that differ between web and mobile

**NUM-1 · High · Web reports count installment purchases twice** ✔
- An installment purchase stores a parent row with the full amount (`installmentNumber: 0`) plus one row per installment (`transaction-action.ts:171-205`).
- The transaction list and the v1 reports exclude the parent; web `reports-action.ts:41-48,134-140,174-181` doesn't.
- Effect: a 1,200 purchase over 12 months adds 2,400 to web reports, dashboard income/expense and spending-limit progress (`dashboard/page.tsx:163`, `spending-limits/page.tsx:72`).
- This is a web bug in its own right.

**NUM-2 · High · Mobile reports count transfers as both income and expense** ✔
- Web excludes the "Transfer" category (`reports-action.ts:45,138,179`), as documented in `docs/expense-income-calculations.md`.
- v1 summary, trend and budget don't, and neither do the two CSV exports.
- Effect: a 5,000 transfer adds 5,000 to both sides on mobile. The web Export CSV button calls v1, so the exported file disagrees with the web screen.

**NUM-3 · High · Web saves every calendar-picked date one day early in UTC+ time zones** ✔
- `web/components/transaction-modal.tsx:488-492` stores `d.toISOString().split("T")[0]` for a local-midnight date. In the UAE that is the previous day.
- Mobile does the same with `toISOString().slice(0, 10)` (`add-transaction.tsx:267`, `edit-transaction.tsx:105`), which shifts entries made between midnight and 04:00.
- `packages/utils` already has `toLocalISODate`.

**NUM-4 · Medium · The installment first-cycle rule differs**
- Web uses `>` (`transaction-action.ts:163`); v1 uses `>=` (`v1/transactions/route.ts:146`).
- Effect: a purchase made on the bill-generation day lands on a different invoice depending on the platform.

**NUM-5 · Medium · Invoice periods and amounts disagree three ways**
- The v1 card invoice routes, the web card page and the web dashboard each calculate differently (`dashboard-action.ts:250-266` vs `credit-card-action.ts:226-349`).
- Effect: the same card already shows different amounts on the web dashboard and the card page.

**NUM-6 · Medium · The two dashboards are calculated differently**
- Web uses `getDashboardData` on the server; mobile does its own math on the device (`mob/app/(app)/dashboard.tsx:43-65`).
- Due dates differ: mobile uses the next calendar occurrence, web uses the billing cycle.
- Mobile adds up mixed currencies and labels the total with the first card's currency.
- Mobile labels the bank total "Net Worth" without subtracting card debt.

**NUM-7 · Medium · Totals by `type` versus by sign**
- Mobile sums by `type` (`transactions/index.tsx:64-71`); web sums by the amount's sign.
- The recurring cron never copies `type`, so recurring income is stored as "expense" (`cron/recurring-transactions/route.ts:94-105,128-139`).

**NUM-8 · Medium · v1 transaction update skips web's balance checks**
- No credit-limit or available-funds checks, and no "cards can't receive income" rule.
- It never updates `type` (`v1/transactions/[id]/route.ts:39-86` vs `transaction-action.ts:650-721`).
- Web isn't consistent with itself either ✔: creating cashback (income) on a card is allowed (`transaction-action.ts:131-147`), but editing that transaction later fails with "Credit cards cannot receive income" (`transaction-action.ts:655-657`).

**NUM-9 · Medium · Editing one installment makes balances drift (both platforms).** Edits adjust the balance by the difference, but deleting the plan refunds the parent's original amount.

**NUM-10 · Medium · Mobile shows AED everywhere**
- Reports, goals and limits call `formatCurrency` without a currency, which defaults to AED.
- The limit form says "AMOUNT (AED)".
- v1 card and account create/update ignore `currency`, so everything created through the API is in AED.

**NUM-11 · Medium · Bill notifications follow different rules.** `v1/notifications/bills/route.ts`:
- looks 7 days ahead instead of 14
- ignores dismissed notifications
- lists only invoice rows that already exist
- drops bills due today
- returns no currency
- has no matching dismiss endpoint

**NUM-12 · Low · "Goal completed" is decided differently**
- Web uses the stored `isCompleted` flag; mobile also treats `current >= target` as done.
- Contributions read the amount and then write it back, so concurrent contributions can be lost.

**NUM-13 · Low · Renaming or deleting a category orphans history**
- Transactions and limits store the category name, and nothing updates them when it changes.
- Mobile deletes a category on tap with no warning.

**NUM-14 · Low · Editing a spending limit's category on mobile creates a second limit.** The web upsert also stores the unsanitized input (`spending-limit-action.ts:47,53`).

### Billing and subscriptions

**BIL-1 · High · Stripe and RevenueCat overwrite each other** ✔
- Both providers write to the same user columns.
- RevenueCat EXPIRATION sets the plan to free and the provider to null without checking anything (`webhooks/revenuecat/route.ts:196-208`).
- The Stripe sync forces the provider to "stripe".
- Web shows Stripe checkout to Apple/Google subscribers, and checkout has no active-subscription guard (`billing-action.ts:59-88`).
- Effect: a user can end up paying twice, then lose access when one subscription expires.

**BIL-2 · High · The mobile paywall promises features subscribers don't get**
- `mob/app/(app)/subscription.tsx:219-235` lists CSV & PDF exports.
- The only store entitlement ("Simple Expenses Pro", `mob/lib/revenuecat.ts:11`) maps to Pro, which has `csvExport: false` (`web/lib/plans.ts:39-45`).
- PDF export doesn't exist anywhere, yet `web/app/pricing/page.tsx:97,114,140` advertises it.
- Risk: App Store accuracy rules and refund requests.

**BIL-3 · Medium · Store trials and billing problems are mishandled**
- RevenueCat trials never set `trialEndsAt`.
- Mobile treats "trial" as unsubscribed: it shows Upgrade and hides Manage.
- A billing issue sets `past_due`, which drops the user to free immediately, so paying users lose features during the store's grace period.

**BIL-4 · Medium · The trial-expiry email is never sent for the default 14-day trial.** The cron only selects users with status `trialing` and a `trialEndsAt` (`cron/trial-expiry-reminders/route.ts:27-38`). The default trial is computed from `createdAt`, with both fields empty.

**BIL-5 · Low · Store-cancelled subscriptions still show "Renews on".** The status is refreshed only once after a purchase (`billing/subscription/route.ts:21-33`, `useSubscription.ts:48-55`).

**BIL-6 · Low · Web account deletion only cancels Stripe** (`user-action.ts:109-125`). Apple/Google subscribers aren't told to cancel in the store.

### Missing on mobile

| ID | Feature | Web | v1 route | Client method |
|---|---|---|---|---|
| GAP-1 · High | Delete account (App Store guideline 5.1.1(v) requires it) | `user-action.ts:98-131` | none | none |
| GAP-2 | Add, edit and delete cards and accounts (see MOB-2) | modals | yes | yes, unused |
| GAP-3 | Create and edit categories | categories page | yes | yes, unused |
| GAP-4 | Edit a goal | goals page | PUT | yes, unused |
| GAP-5 | Invoice detail, unpay, delete, partial payment | card and invoice pages | partly, and diverges | unpay only |
| GAP-6 | Recurring transactions | create only | none | none |
| GAP-7 | Bill notifications bell and dismiss | `NotificationsBell` | bills only | yes, unused |
| GAP-8 | CSV export | Premium | yes | none |
| GAP-9 | Onboarding (currency, first account) | onboarding page | none | none |
| GAP-10 | GitHub/Google sign-in, resend verification email | yes | none | none |

Recurring transactions (GAP-6) are half-built on web too: `updateTransaction` ignores the recurring fields, and nothing calls `toggleRecurringStatus`.

### Code quality

- **QA-1:** mobile has 11 TypeScript errors, and two of them show at runtime (MOB-10, MOB-11). There is no mobile typecheck script, and CI doesn't check mobile.
- **QA-2:** React Query invalidation has gaps.
  - Deletes only refresh `["transactions"]`, so card and account balances, invoices, categories and reports go stale.
  - There is no shared query-key factory.
- **QA-3:** no screen renders an error state.
  - Card and account detail render nothing on error.
  - `Promise.all` blanks whole screens when one request fails.
- **QA-4:** about 96 hex and 62 `rgba()` color literals live outside `lib/theme.ts`, against the project rule. There is also a leftover indigo palette.
- **QA-5:** smaller robustness issues:
  - `request()` has no timeout.
  - SecureStore `.then` has no `catch` in either layout.
  - `initRevenueCat()` isn't awaited.
  - The goal deadline is free text and is shown as a raw ISO string.
- **QA-6:** the `docker-compose.yml:21` healthcheck calls `/api/v1/health`, which returns 404. The real route is `/api/health`.
- **QA-7:** dead code:
  - `mob/app/(app)/transactions/add.tsx`
  - `mob/App.tsx`
  - `mob/index.ts`
  - `web/components/BackupDownloadButton.tsx`
  - v1 routes that nothing calls
- **QA-8:** some responses don't match their schemas. `request()` only logs a warning and returns the raw data, so nothing crashes:
  - Installment creation returns `{ id, message }`.
  - `invoiceSchema` lacks `previousBalanceOwed`.
  - Invoice responses omit `creditCard.currency`.

## Already at parity

These already work the same on web and mobile:
- transaction suggestions
- category listing
- currency and bill-reminder settings
- goal contributions
- the spending-limit upsert key
- card and account listing and balances
- bank-account history
