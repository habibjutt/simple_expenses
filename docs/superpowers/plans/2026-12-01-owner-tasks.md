# Owner tasks: mobile-web parity

Everything on the `feat/mobile-web-parity` branch that needs you rather than code. Do it once development is finished (after Phase 6). The full detail is in [the plan](2026-10-26-mobile-web-parity.md); this list says what to do and in which order. Last updated 2026-12-01.

## 1. Decisions still open

Each one blocks or shapes later work. The plan's "Decisions needed" table has the background.

| # | Decision | My recommendation |
|---|---|---|
| D4 | ~~GitHub/Google sign-in on mobile~~ **Decided 2026-12-09:** Apple, Google and GitHub sign-in in the app (Apple requires it, Guideline 4.8). Built; see section 3, item 7 for your setup. | Done. |
| D6 | Keep each subscription provider's state separately. Today the first active subscription wins and overlaps are only logged in `audit_log`. | Do it before marketing the store subscription widely. Until then, someone who buys in the store while their Stripe plan is still running is charged but gets nothing extra until Stripe ends. Support can see these in `audit_log` (`billing.double_subscription`). |
| D8 | Should web sessions see a ban immediately? Today it takes up to 5 minutes. | Keep the 5-minute cache. |
| D9 | How to fix ESLint, which crashes on every file because of the root `brace-expansion` override. It also breaks CI lint. | Find which advisory the `>=5.0.5` pin addresses, then either scope the override or upgrade ESLint's dependencies. |
| D10 | The window of the per-email limit on resend-verification and forgot-password. Today, anyone can block a person's emails for an hour. | Shorten it to 15 minutes. |
| D11 | Transfers between accounts in different currencies. Today the same number moves on both sides, with no conversion. | Refuse them until conversion exists. |

## 2. Check the app by hand

The automated tests cover the API and the server. Nobody has tried these screens yet.

### 2a. Run the app in the simulator
**Quickest: Expo Go.** It covers every check below except real purchases.
1. Start the web server.
2. From `apps/mobile`, run `EXPO_PUBLIC_API_URL=http://localhost:3002 npx expo start --ios`.
   - The simulator can always reach `localhost`. Your Mac's LAN IP changes, and the IP in `apps/mobile/.env.local` is already out of date.
   - Expo installs Expo Go on the simulator and opens the app inside it, so you won't see a separate "Fixpenses" icon.
3. Verification emails go to Mailpit at http://localhost:8025 when the server is started with the overrides in section 5.

**To test purchases, or a standalone app:** build a development app with `npx expo run:ios` (it needs CocoaPods: `brew install cocoapods`), or run `eas build --profile simulator`. Phase 5 added native modules, so an older dev build won't work.

### 2b. Mobile, in the simulator (Phase 5 screens)
1. **Sign-up and onboarding:**
   - A new user sees the onboarding flow: currency, then add an account or card, then Done or Skip.
   - An existing user with data never sees it, and there is no flash of the dashboard before the redirect.
2. **Categories** (Settings → Categories):
   - Create, edit and delete work.
   - A duplicate name or "Transfer" shows an error.
   - Delete shows how many transactions and budgets use the category.
   - The icon picker scrolls smoothly.
3. **Goals:** editing prefills the form. Clearing the deadline works, and the deadline keeps the same day.
4. **Notifications bell:**
   - The badge count is right.
   - Dismiss and Dismiss all work.
   - Tapping a bill opens its detail or its card.
   - The badge drops after you pay that bill.
5. **Bill detail:**
   - Stored, open and part-paid bills all display correctly.
   - Pay part of a bill, undo the payment, and delete the invoice.
   - Back navigation returns to where you came from.
6. **Recurring transactions:**
   - Add one with a frequency and an end date.
   - The list shows the frequency, "Paused" and "Auto" badges.
   - Pause and resume work.
   - Editing an original and editing a repeat both behave.
   - The end-date picker works on iOS (and Android if you have an emulator).
7. **CSV export** (Reports):
   - Exporting the shown month and exporting all transactions both open the share sheet.
   - A non-Premium user sees "CSV export is part of Premium on the web".
8. **Login:** the "Signed up with Google or GitHub?" link opens the website.
9. **Narrow screens:** the transaction row actions (pause, edit, delete) fit.

### 2c. Mobile: bills and subscriptions (Phases 2 and 4)
1. **Card detail:**
   - It opens on the bill that's still owed, and you can step back and forward through bills.
   - The status pill is correct.
   - "Carried from previous bill" shows when it applies.
   - Pay and Undo payment work.
2. **Subscription screen:** as a free user, a default-trial user, and (with sandbox purchases) a store subscriber, check the "Upgrade" button (free and trial), "Upgrade to Premium" (store Pro), the "Manage subscription" button, the trial text and the "Activating your subscription…" state after a purchase.
3. **Stripe subscriber:** seen from mobile, the screen shows "Your plan is active. It's billed through your Fixpenses account." and no purchase or manage button.

### 2d. Web, in a browser
1. **Card page** (`/credit-card/[id]`):
   - The pay dialog prefills the remaining amount, in the card's currency.
   - "Remaining" agrees with the dialog.
   - A bill covered by earlier payments shows "Paid".
2. **Transactions page:**
   - A "Bill payment" row can't be deleted, and hovering it shows the hint.
   - The recurring pause/resume button and the "auto" badge appear.
   - Editing a recurring original changes its frequency and end date.
3. **Billing page:**
   - Free, trial and Stripe subscribers see the right state.
   - An App Store or Google Play subscriber sees "Managed in the App Store / Google Play" and no plan picker.
4. **Banners and limit alerts:** a store subscriber is never told to "Subscribe now". Hitting the Premium-only limit explains that Premium is on the web.

### 2e. The plan's final run-through
On a fresh mobile-only user, check each of these:
1. sign up, verify the email and log in;
2. add an account and a card;
3. add an expense, an income, a transfer and an installment purchase;
4. pay a bill;
5. see the same report totals as on web for the same month;
6. sign out, then sign back in;
7. delete the account.

### 2f. Phase 6 checks (quick)
1. **Error states:** with the web server stopped, open the mobile app. Each screen should show an error with Retry, not a blank screen. Start the server again and tap Retry.
2. **Admin backup:** sign in on the web as an admin within the last 10 minutes, open `/admin` and click the backup button; a file downloads. After 10 minutes it should ask you to sign in again.
3. **Colours:** look through the app for any colour that seems off. Purple (indigo) leftovers were replaced with the app's green.

## 3. Before the store release

1. **Store accounts:** fill in the submit placeholders in `apps/mobile/eas.json`:
   - `appleId`, `ascAppId`, `appleTeamId`;
   - `google-service-account.json`.
   
   The bundle id and package are `com.fixpenses.app`.
2. **Staging:** when a staging server exists, replace `https://your-staging-domain.com` in the `preview` profile of `eas.json`. Preview builds refuse to start while the placeholder is there.
3. **RevenueCat dashboard (Pro and Premium are both sold in the app):**
   - **Entitlements:** create two, named exactly `Simple Expenses Pro` and `Simple Expenses Premium`. If you pick other names, set `EXPO_PUBLIC_REVENUECAT_PRO_ENTITLEMENT` / `EXPO_PUBLIC_REVENUECAT_PREMIUM_ENTITLEMENT` for the app builds and `REVENUECAT_PRO_ENTITLEMENT` / `REVENUECAT_PREMIUM_ENTITLEMENT` on the server.
   - **Products:** four (Pro monthly, Pro yearly, Premium monthly, Premium yearly). Product ids should contain `pro` or `premium` (for example `fixpenses_pro_monthly`, `fixpenses_premium_yearly`); the server uses that as a fallback when an event has no entitlements.
   - **Attach products:** Pro products to `Simple Expenses Pro` only. Premium products to BOTH `Simple Expenses Pro` and `Simple Expenses Premium`.
   - **Offering:** make one offering current and put all four packages in it.
   - **Paywall:** build a paywall for that offering that shows both plans. The app shows it with `presentPaywall()`, so its content comes from the dashboard.
   - **SDK keys:** copy the public SDK keys (iOS and Android) and set `EXPO_PUBLIC_REVENUECAT_IOS_KEY` and `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` in the `env` of each profile in `apps/mobile/eas.json` for EAS builds, or in `apps/mobile/.env.local` for local builds.
   - **Webhook:** point it at `https://fixpenses.com/api/webhooks/revenuecat` with all event types enabled (including TRANSFER, BILLING_ISSUE and PRODUCT_CHANGE), and set its authorization header to `Bearer <REVENUECAT_WEBHOOK_SECRET>`.
4. **App Store Connect / Google Play:**
   - **iOS:** create the four subscriptions in ONE subscription group, so a Pro user can upgrade to Premium (and downgrade) inside the store. Rank Premium above Pro, with monthly and yearly levels as you prefer.
   - **Google Play:** create one subscription with base plans (monthly and yearly) for Pro and another for Premium, or separate subscriptions for each of the four; either works as long as RevenueCat has all four products and the upgrade path is allowed.
   - Add the products to RevenueCat and complete store review metadata. Reviewers must be able to buy both plans in the app; the app contains no link to the website for payment.
5. **Build:** run `eas build --profile production` for both platforms. This must be a new binary, because of the Phase 5 native modules.

7. **Social sign-in (Apple, Google, GitHub) in the app:**
   - **Apple Developer account:** Sign in with Apple needs the paid Apple Developer Program (US$99/year). A free personal team cannot use the capability, so a build signed with one fails and the Apple button cannot work.
   - **App ID:** in Certificates, Identifiers & Profiles, open the App ID `com.fixpenses.app` (create it if missing) and enable the "Sign in with Apple" capability. EAS builds sync this automatically from `ios.usesAppleSignIn` in `app.json` when you let EAS manage credentials; if you manage them yourself, regenerate the provisioning profile after enabling it.
   - **Apple env vars:** none are needed for the app. The server checks Apple's identity token against the bundle id `com.fixpenses.app` (override with `APPLE_APP_BUNDLE_IDENTIFIER` only if the id changes).
   - **Web Sign in with Apple (optional, no web button exists yet):** create a Services ID and a Sign in with Apple key, then set `APPLE_CLIENT_ID` (the Services ID) and `APPLE_CLIENT_SECRET` (a JWT generated from the key, valid at most 6 months, so it must be renewed). Skip this unless you add a web button.
   - **Google and GitHub consoles:** nothing new. The apps reuse the website's OAuth clients, whose callback stays `https://fixpenses.com/api/auth/callback/google` and `/github`. The app only needs `fixpenses://` as a trusted origin, which the server already sets.
   - **Vercel env vars:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` must be set in production (Google and GitHub buttons do nothing without them). `BETTER_AUTH_URL` must be `https://fixpenses.com`.
   - **App Review:** it will test Sign in with Apple; a private-relay email address is fine. Test accounts for email login still work.

6. **Homepage launch switch:** on launch day, open `apps/web/lib/launch.ts`.
   - Set `LAUNCH_STATE` to `"live"`. If only one store is live, use `"ios-only"` or `"android-only"`.
   - Fill in `IOS_URL` and `ANDROID_URL`.
   - The banner, hero badge, app section, app FAQs and final call to action all update from this file.
   - Add the official store badges only after the listings are live, and follow each store's badge guidelines.

## 4. Deploying the web app

Follow "Release steps" in the plan. In short:
1. **Production env vars:** set `REVENUECAT_WEBHOOK_SECRET`, `STRIPE_WEBHOOK_SECRET` (`whsec_…`) and `CRON_SECRET`.
2. **Migrations:** run `npx prisma migrate deploy` from `apps/web`. It applies `add_transaction_paid_invoice_id`, `add_transaction_is_bill_payment` and `add_subscription_cancel_at_period_end`.
3. **Backfill:** run `npx tsx scripts/backfill-default-categories.ts` once.
4. **Recurring-income fix:** run the SQL from the plan's release steps once.
5. **Crons:** check that the cron jobs call the routes with `CRON_SECRET`: bill reminders, trial-expiry reminders and recurring transactions.
6. **Release notes:** publish them (they're in the plan).

## 5. Housekeeping

- **Stale browser tests:** 11 tests in the `chromium` and `auth-flows` projects fail on `main` too. They expect a footer, an admin `TEST_USER` and sign-up without email verification. Decide whether to fix or delete them; it's in the plan's Phase 6 open items. Also change the default `TEST_USER` in `apps/web/e2e/fixtures/auth.ts`: it is your real email and password, committed in the repo. Rotate that password if the account is real.
- **Committed session file:** `apps/web/playwright/.auth/user.json` is in `.gitignore` but was committed on `main` (in `d607f40` and `69746da`). It likely holds a login session for the test account.
  - Run `git rm --cached apps/web/playwright/.auth/user.json` and commit.
  - Sign that account out of all sessions, or change its password, so the session in git history stops working.
- **Unused route:** `GET /api/v1/invoices/current` has no caller. Remove it, or keep it as public API.

- **Push the branch:** `feat/mobile-web-parity` has not been pushed. Push it and open a PR to `main` when you're ready to review.
- **Resend bounces:** check your Resend dashboard for bounces to `@test.local` addresses. These are from one QA run on 2026-12-01, before test mail was routed to Mailpit.
- **Running the e2e tests locally:** your `apps/web/.env.local` sends real email through Resend and has no webhook or cron secrets. Start the test server with the overrides below rather than editing the file:
  ```
  EMAIL_PROVIDER=smtp SMTP_HOST=localhost SMTP_PORT=1025 SMTP_SECURE=false \
  STRIPE_WEBHOOK_SECRET=whsec_local_test_billing \
  REVENUECAT_WEBHOOK_SECRET=local-test-revenuecat-secret \
  CRON_SECRET=local-test-cron-secret npx next dev -p 3002
  ```
  Then run the tests from `apps/web`:
  ```
  MAILPIT_URL=http://localhost:8025 \
  BILLING_TEST_STRIPE_WEBHOOK_SECRET=whsec_local_test_billing \
  BILLING_TEST_PRICE_ID=<your STRIPE_PRO_MONTHLY_PRICE_ID> \
  PLAYWRIGHT_BASE_URL=http://localhost:3002 \
  npx playwright test --project=api
  ```

## 6. App Store and Google Play launch (added 2026-12-10)

The code side is done: Privacy Policy and Terms links in the app (Settings, login, signup, subscription screen), the auto-renew wording, a rewritten privacy policy and terms (with the app EULA), a public `/delete-account` page, Apple sign-in revoked when an account is deleted, iPad support off, the unused Face ID and Android permissions removed, and the encryption export declaration. What's left is yours.

### 6a. Accounts and money
- [ ] Join the **Apple Developer Program** ($99/year). Sign in with Apple, push notifications and store release all need it.
- [ ] Open a **Google Play Console** account ($25 once) and finish identity verification.
- [ ] App Store Connect → Business: sign the **Paid Apps Agreement** and add your **bank and tax** details. Subscriptions can't be sold without them.
- [ ] Play Console → **Payments profile**: add your bank and tax details.

### 6b. Leave out the EU for now
- [ ] App Store Connect → the app → **Pricing and Availability**: untick every EU country. Without a "trader" declaration, Apple won't list the app in the EU.
- [ ] Play Console → **Production → Countries/regions**: leave out the EU countries too.

### 6c. Apple setup
- [ ] Create the app in App Store Connect: bundle ID `com.fixpenses.app`, name "Fixpenses".
- [ ] Turn on **Sign in with Apple** for App ID `com.fixpenses.app`.
- [ ] Create a **key** with Sign in with Apple. In Vercel (Production), set `APPLE_TEAM_ID`, `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY` (the .p8 contents). Without these, an Apple account can still be deleted, but Apple's access isn't revoked.
- [ ] **Subscriptions**: put Pro and Premium (monthly and yearly) in **one subscription group**. Add each product's name, price and a review screenshot (a screenshot of the in-app paywall).
- [ ] In RevenueCat, add the **App Store app** and send me its **`appl_…` public key**. It goes in the production build. Without it, the iPhone app can't sell anything and will be rejected.
- [ ] RevenueCat paywall: make sure the price, period, **Restore** and the **Terms and Privacy links** are shown.
- [ ] App Information:
  - Privacy Policy URL `https://fixpenses.com/privacy`
  - Support URL `https://fixpenses.com/contact`
  - Licence Agreement: the custom EULA `https://fixpenses.com/terms`, or Apple's standard one
- [ ] **App Privacy** labels:
  - Collected: Contact Info (name, email), Financial Info (what the user enters), User ID, Purchases.
  - All of it is "linked to the user", "App Functionality", and **not** used for tracking.
- [ ] Age rating questionnaire. Category: Finance.
- [ ] Screenshots: **6.9" iPhone (1320×2868)**. The demo data (Aisha) is fine. iPad is off, so no iPad screenshots.
- [ ] **App Review Information**: give the demo account's email and password, plus this note: "Manual expense tracker: no bank connection, no money movement; subscriptions via in-app purchase."

### 6d. Google Play setup
- [ ] Create the app (`com.fixpenses.app`). Add the subscriptions (Pro and Premium, monthly and yearly base plans) and the license testers.
- [ ] **Closed testing: 12 testers for 14 days in a row** (personal account). Only then can you apply for Production. Allow 3–4 weeks.
- [ ] App content:
  - Privacy policy `https://fixpenses.com/privacy`
  - **Data deletion URL** `https://fixpenses.com/delete-account`
  - **Data safety**: name, email, user IDs, financial info, purchase history. Encrypted in transit; users can delete; nothing sold or shared for ads.
  - **Financial features**: "My app doesn't provide any financial features".
  - Ads: none
  - Content rating
  - Target audience: 18+
  - **App access**: the demo account
- [ ] Store listing: 512×512 icon, 1024×500 feature graphic, phone screenshots, short and full descriptions. Don't say "bank" or "investment".
- [ ] A Play **service account JSON** for `eas submit`.

### 6e. Demo account for the reviewers (both stores)
- [ ] On **live**, make a demo account that is **already verified**, with a few cards, transactions and goals, and on the **Free** plan so the reviewer can see the purchase. Put its details in both stores. I can make it for you.

### 6f. Before the build
- [ ] Fill in `eas.json` → `submit.production`: your Apple ID, App Store Connect app ID and team ID, and the path to the Play service account JSON.
- [ ] Vercel: `REVENUECAT_WEBHOOK_SECRET`, `REVENUECAT_SANDBOX_TESTERS`, the `APPLE_*` values from 6c, `GOOGLE_CLIENT_ID/SECRET`, and `BETTER_AUTH_URL=https://fixpenses.com`. You can remove `GITHUB_CLIENT_ID/SECRET`.
- [ ] RevenueCat: the webhook `https://fixpenses.com/api/webhooks/revenuecat` with the `Bearer <secret>` header.
