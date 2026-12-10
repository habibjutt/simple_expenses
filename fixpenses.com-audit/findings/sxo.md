# SXO (Search Experience) Findings: fixpenses.com

**Date:** 2026-12-10
**Scope:** 8 target URLs × their intended queries (10 queries)
**Method:** All 8 pages fetched with `render_page.py --mode auto --json` (none were detected as SPAs, so the raw HTML and rendered HTML are the same). Cross-checked against `crawl-data.json` (31 URLs). Google SERPs were sampled with WebSearch (US-based index, see Limitations). Page types were classified with the claude-seo SXO taxonomy.

## SXO Gap Score: 58 / 100

This score is separate from the SEO Health Score (59). It is the average of the per-page gap scores below.

| Page | Query | Type | Depth | UX | Schema | Media | Authority | Fresh | **Total** |
|---|---|---|---|---|---|---|---|---|---|
| `/` | expense tracker app uae / personal finance app uae | 6 | 8 | 11 | 11 | 8 | 4 | 6 | **54** |
| `/pricing` | fixpenses pricing | 13 | 11 | 12 | 10 | 6 | 4 | 7 | **63** |
| `/features/credit-card-management` | credit card due date tracker uae | 9 | 7 | 11 | 6 | 9 | 4 | 6 | **52** |
| `/features/budget-spending-limits` | budget app uae | 6 | 11 | 8 | 6 | 8 | 4 | 6 | **49** |
| `/blog/best-expense-tracker-apps-uae` | best expense tracker app uae | 13 | 10 | 11 | 9 | 5 | 6 | 7 | **61** |
| `/blog/gratuity-calculation-uae` | gratuity calculation uae | 3 | 13 | 9 | 8 | 4 | 7 | 8 | **52** |
| `/blog/tabby-vs-tamara-vs-bank-installments` | tabby vs tamara | 11 | 13 | 12 | 8 | 6 | 8 | 8 | **66** |
| `/blog/budget-aed-10000-salary-dubai` | how to budget 10000 aed salary dubai | 14 | 14 | 12 | 8 | 6 | 7 | 9 | **70** |

Maximum points per column: Type, Depth, UX, Schema, Media and Authority 15 each, Freshness 10.

---

## Per-page mismatch table (reading the SERP backwards)

| Page | What the SERP rewards (top results) | Dominant type (consensus) | Fixpenses page type | Mismatch |
|---|---|---|---|---|
| `/` for "expense tracker app uae" / "personal finance app uae" | About 13 of 19 results are App Store listings (Monee.ae in many storefronts, Crunch, Walletry). The rest are vendor listicles (pocketclear, fueler) and news roundups (The National, Gulf News, fintechfutures on Lune). | Product (app store listing), ~65% | Landing page, web-only ("iPhone & Android coming soon · Web app available now") | **CRITICAL.** There is no installable app listing to compete in the format Google ranks. |
| `/pricing` for "fixpenses pricing" | **No Fixpenses result at all.** Google treats "fixpenses" as a misspelling of "fixed expenses" and returns YNAB, QuickBooks and a "Fixed Expenses" App Store app. | n/a (brand not recognised as an entity) | Pricing page (well built) | **HIGH** (brand entity, not page type). The page is fine, but the query does not resolve to it. |
| `/features/credit-card-management` for "credit card due date tracker uae" | Bank help pages (Emirates NBD, Emirates Islamic, ADCB, Standard Chartered) explain how due dates and billing cycles work. App Store reminder apps (Credit Card Cut & Due Reminder, DueDate, Duenut, KasKas Savvy). Gulf News and Paisabazaar explainers. | Mixed: informational (~45%) and app listing (~40%) | Feature landing page, about 800 words, with no bank specifics and no FAQ | **MEDIUM.** The page answers "track", but not "when is my ENBD/ADCB card due". |
| `/features/budget-spending-limits` for "budget app uae" | Editorial roundups: Gulf News "5 popular budgeting applications", The National "six apps" and "best financial apps", Khaleej Times, Nukta, SoftwareSuggest, pyypl. Monee.ae on the App Store. | Listicle/roundup (~70%) | Single-product feature page (2,090 words) | **HIGH.** Google wants a choice of apps, and the page offers one product. |
| `/blog/best-expense-tracker-apps-uae` for "best expense tracker app uae" | App Store listings (Monee.ae), vendor listicles (pocketclear, qashio, pemo, fueler, zimyo). The SERP splits between personal and business use. | Listicle (~55%) and app listing (~40%) | Listicle | **ALIGNED** in type. There is a content-set gap (see F5). |
| `/blog/gratuity-calculation-uae` for "gratuity calculation uae" | Khaleej Times, Gulf News, The National, Zoho Payroll and greytHR all rank dedicated **calculators**. Guides rank alongside them (Xero, Zoho People, Keka, Edenred, Emirates247, whatson), and most of those embed or link a calculator. | Tool/calculator (~50%) | Blog post, with **0 `<input>` elements** | **CRITICAL.** Searchers want to enter their basic salary and get a number. |
| `/blog/tabby-vs-tamara-vs-bank-installments` for "tabby vs tamara" | Merchant/B2B comparisons dominate: CB Insights, G2, rfp.wiki, paymentproviders.io, checkoutflow, Owler, Sacra. Only one consumer page (travorio, travel BNPL). | Comparison page, merchant intent (~75%) | Consumer comparison post | **MEDIUM.** Google is serving merchant intent, and consumer intent is under-served. This is an opportunity, not a defect. |
| `/blog/budget-aed-10000-salary-dubai` for "how to budget 10000 aed salary dubai" | News guides (Gulf News, Khaleej Times ×3, Remitly, mymoneysouq, policybazaar), expat.com forum threads ("can a couple live on 10000"), JobXDubai "is 10,000 a good salary", Gulf News cost-of-living calculator. | Blog/guide (~75%) | Blog post with 3 worked budgets, 4 tables and an FAQ | **ALIGNED.** |

Mismatch summary: 2 CRITICAL, 2 HIGH (including the brand-entity issue), 2 MEDIUM, 2 ALIGNED.

---

## Findings

### F1. The gratuity article needs to be a calculator (CRITICAL)
- **Evidence:** About half of the top results for "gratuity calculation uae" are interactive tools (khaleejtimes.com/uae/jobs/gratuity-calculator, gulfnews.com/gratuity-calculator-uae, thenationalnews.com/business/gratuity-calculator, zoho.com/en-ae/payroll/gratuity-calculator, greythr.com/.../uae-gratuity-calculator). The Fixpenses page has 0 inputs, 0 forms and 0 tables. Its own FAQ even sends readers elsewhere: "Some government bodies ... offer an online gratuity calculator. There are also many news and HR sites."
- **Impact:** The page's strengths are worth keeping: the divide-by-30 vs 12/365 explanation, the unpaid-leave example and the resignation clarification. But the searcher has to do the arithmetic themselves, and four competitors do it for them.
- **Fix:** Put a client-side calculator above the fold with these inputs: basic salary (AED), start date, end date, unpaid leave days, a contract-type toggle, and a 30-day vs 365-day toggle. Output the gratuity days, the amount, the 2-year cap check and a line-by-line breakdown that matches the 4 steps. Keep the article below the calculator. Rename the title and H1 to "UAE Gratuity Calculator 2026 (with Worked Examples)". Then add a contextual CTA: "Set a Fixpenses savings goal for your gratuity." Optionally move the tool to `/tools/gratuity-calculator` and keep the guide as its explainer.

### F2. The homepage competes for "app" queries with no installable app (CRITICAL)
- **Evidence:** For "expense tracker app uae" and "personal finance app uae", about 13 of 19 results are apps.apple.com listings (Monee.ae appears in more than 10 storefronts, plus Crunch and Walletry). The homepage says "iPhone & Android coming soon · Web app available now". The SoftwareApplication schema has `operatingSystem: "Web"` and no aggregateRating.
- **Contradiction (trust issue):** The homepage and `/pricing` also say "Pro and Premium are also available in the iPhone and Android apps", while the same pages call the apps "coming soon". A user who arrives from an app-store-heavy SERP notices this.
- **Fix:**
  1. Ship the mobile apps, or at least an installable PWA, and get App Store and Play listings titled "Fixpenses: UAE Expense Tracker". The SERP rewards app listings, so that listing is the page that will rank.
  2. Until then, remove the "available in the iPhone and Android apps" sentence.
  3. Add a "Get the app" block with store badges once the apps are live, and add AggregateRating once you have genuine reviews.
  4. Change the homepage title to lead with the head term ("Expense Tracker App for the UAE | Fixpenses"). The current title uses "Personal Finance Software".

### F3. The brand query does not resolve: Google reads "fixpenses" as "fixed expenses" (HIGH)
- **Evidence:** "fixpenses pricing" returned 19 results about fixed pricing, Fixel and Fixify, with no fixpenses.com URL. "fixpenses" alone returned YNAB, QuickBooks and the "Fixed Expenses" app.
- **Fix:** Build the entity:
  - Add `sameAs` links in the Organization schema (LinkedIn, X, Instagram, Product Hunt, and later the App Store and Play listings).
  - Get press mentions on Gulf News, Khaleej Times and Wamda. These outlets already cover UAE finance apps such as Monee and Lune.
  - Submit to directories (SoftwareSuggest UAE, G2, Capterra).
  - Remove the legacy "simpleexpenses" and "Smart Expenses" names flagged in the main audit.
  - Monitor Search Console for brand impressions.
  - The `/pricing` page itself is in good shape: a full AED comparison table, annual prices, and free-plan and trial terms.

### F4. The budget feature page targets a roundup SERP (HIGH)
- **Evidence:** The "budget app uae" results are editorial roundups (Gulf News, The National ×2, Khaleej Times, Nukta, SoftwareSuggest, pyypl) plus Monee.ae. `/features/budget-spending-limits` is a single-product page with 14 H2s. Some are keyword-stuffed ("Budgets & Spending Limits: Fixpenses Expense Tracker App", "Why People Choose Our Budgeting Software"), and the page has 7 different CTA phrasings. It also has only 4 inlinks.
- **Fix:**
  - Retarget the feature page to "spending limit app" / "category budget tracker UAE".
  - Give "budget app uae" to the listicle (F5) by adding "budget" to its title and H2s, or create `/blog/best-budget-apps-uae`.
  - Cut the feature page to about 8 H2s, remove the self-referential H2s, and use one primary CTA ("Set your first budget").

### F5. The "best apps" listicle leaves out the apps the SERP names (MEDIUM)
- **Evidence:** The SERP and AI summaries name Monee.ae, Crunch, Pocket Clear, Wally, Lune, Liv and Sav MyMoney. The Fixpenses listicle covers Fixpenses, YNAB, Spendee, Wallet, Money Manager/Monefy and generic categories ("SMS readers", "bank apps"), and names **none** of the UAE-specific apps. Other gaps:
  - The title says "(2026)", but dateModified is 2026-09-24.
  - There are no app screenshots.
  - The author is "Habib" (first name only).
  - The page has only 3 inlinks.
  - The disclosure paragraph and comparison table are real strengths. Keep them.
- **Fix:**
  - Add named entries for Monee.ae, Crunch, Pocket Clear and Wally, with how transactions get in, the bank login requirement, price and a "best for" line.
  - Add a "Personal vs business" note, because the SERP mixes in Pemo, Qashio and Zoho Expense.
  - Add one screenshot per app, a full author name, bio and LinkedIn, and a visible "Updated" date.
  - Link to the page from the homepage and from `/features/*`.

### F6. The credit card page does not answer due-date questions (MEDIUM)
- **Evidence:** Bank help pages rank for "credit card due date tracker uae" because they state the rules (ENBD: due 25 days after the statement date; Emirates Islamic: statement date changeable every 6 months). The Fixpenses page (about 800 words) mentions no bank by name and none of: statement date, grace period, minimum payment, late fee. It has no FAQ and no SoftwareApplication or FAQ schema, and only 5 inlinks. The Fixpenses post `/blog/credit-card-statement-cycle-uae` already covers most of this ground.
- **Fix:**
  - Add a "Typical due-date rules at UAE banks" table (ENBD, ADCB, FAB, Mashreq, Emirates Islamic, with source links).
  - Add a "how Fixpenses calculates your next due date" walkthrough and a 5-question FAQ.
  - Cross-link to the statement-cycle post.
  - Retitle to "Credit Card Due Date Tracker for UAE Cards".
  - Add SoftwareApplication schema with featureList.

### F7. "Tabby vs Tamara": the consumer gap is real, so claim it (MEDIUM, opportunity)
- **Evidence:** About 75% of the top results serve merchants (CB Insights, G2, paymentproviders, rfp.wiki: settlement times, merchant fees). The Fixpenses post is consumer-first: a "figures checked September 2026" stamp, a side-by-side table, a worked AED 2,400 example, and late-payment differences sourced from provider pages. Google has few consumer answers to rank.
- **Fix:**
  - Lead with a 40-word answer box ("For shoppers: ...") so the page can take a snippet.
  - Add the consumer angle to the title: "Tabby vs Tamara for Shoppers in the UAE (vs Bank 0% Plans)".
  - Add a short "If you're a merchant" line linking out, to absorb mixed intent without bouncing users.
  - Refresh the figures quarterly and update dateModified each time.

### F8. Family persona under-served across the money pages (MEDIUM)
- **Evidence:** School fees and rent cheques appear only in blog posts (`/blog/sinking-funds-uae-rent-cheques-school-fees`, `/blog/rent-cheques-dubai`). The homepage, pricing and feature pages never mention school fees, rent cheques or a shared household. The AED 10,000 post tells families to go elsewhere ("very tight ... our guide on how to create a monthly budget is a better starting point"). expat.com threads in that SERP ask "can a couple live on 10,000".
- **Fix:**
  - Add a "Rent cheques & school terms" use-case block on the homepage that links to savings goals and sinking funds.
  - Add a "Couple on one income" budget table to the AED 10,000 post.
  - State clearly whether shared/household accounts are supported. Families will look for that next.

### F9. Thin authorship on a YMYL topic (MEDIUM, site-wide)
- **Evidence:** All 8 blog posts list the Article author as `{"@type":"Person","name":"Habib"}`, with no surname, bio, credentials or profile URL. Competitors are news brands and regulated HR/payroll vendors.
- **Fix:** Give the author a full name, a bio page (`/authors/...`) with a relevant background, and `sameAs` links. Add a "Reviewed by" line on gratuity and BNPL content. For the deeper E-E-A-T work, run `/seo content`.

---

## User stories (derived from SERP signals)

1. **Awareness, salaried expat:** "As an employee leaving my job, I want to enter my basic salary and dates and see my gratuity instantly, so I can check my employer's settlement." *Signal: 5 calculator results for "gratuity calculation uae"; AI overview gives a worked AED 10,000 example.*
2. **Consideration, app shopper:** "As a UAE resident comparing apps, I want to see which trackers work with UAE banks or without a bank login, and what they cost in AED, so I can pick one I'll keep using." *Signal: the SERP is App Store listings plus "best X apps" listicles, and the AI summary splits apps by bank linking vs SMS vs manual entry.*
3. **Decision, multi-card holder:** "As someone with cards at 2-3 banks, I want every due date in one place, with reminders, so I never pay a late fee." *Signal: bank help pages and "Credit Card Cut & Due Reminder"/"Duenut" apps both rank; the AI summary advises setting a reminder when your card and salary are at different banks.*
4. **Consideration, shopper at checkout:** "As a shopper offered Tabby, Tamara or a 0% bank plan, I want to know which costs least if I pay late, so I can choose at checkout." *Signal: the "tabby vs tamara" SERP has almost no consumer pages, and the AI summary notes conflicting fee data.*
5. **Awareness, new joiner or family:** "As someone on AED 10,000 (possibly supporting a partner), I want a realistic budget split with rent and remittances, so I know if I can save." *Signal: expat.com forum threads ("couple", "comfortably") and "is 10,000 a good salary" pages rank alongside Gulf News and Khaleej Times guides.*

---

## Persona scoring (site-level, across the 8 pages)

| Persona | Relevance /25 | Clarity /25 | Trust /25 | Action /25 | **Total** |
|---|---|---|---|---|---|
| **C. Family managing school fees and rent cheques** | 13 | 13 | 11 | 12 | **49** |
| B. Multi-card holder | 20 | 15 | 11 | 16 | **62** |
| A. UAE expat salaried professional | 21 | 18 | 12 | 15 | **66** |

The table is sorted weakest first, and recommendations follow the same order.

**C. Family (49):** Relevance and clarity are low because school fees and rent cheques never appear on the money pages (see F8). Trust and action suffer because the site doesn't say whether two adults can share an account.
- **Improvements:**
  - Add a homepage use-case block: "Rent cheques and school terms: plan them as savings goals".
  - Add a "Couple/one income" table to the AED 10,000 post.
  - Add a pricing FAQ: "Can my spouse use the same account?"
  - Link to the sinking-funds post from `/features/financial-savings-goals`.

**B. Multi-card holder (62):** The credit card page is relevant, but the free Starter plan allows **1 credit card**. This persona, by definition, has more than one, so the free plan cannot show them the core benefit, and the 14-day Premium trial is the only route in. Clarity is held back because bank-specific due-date rules are missing (F6).
- **Improvements:**
  - Say "Track 3+ cards free for 14 days" near the card CTA on `/features/credit-card-management`.
  - Consider allowing 2 cards on Starter.
  - Add the bank due-date table and FAQ.
  - Show a reminder-notification mockup with the actual reminder timing.

**A. Salaried expat (66):** The AED-first framing, the "no bank login" privacy stance, and the worked salary and gratuity examples fit this persona well. Trust falls on the app contradiction (F2), the first-name-only author (F9) and the absence of reviews. Action falls because these users search for an app and land on a web-only product.
- **Improvements:**
  - Fix the "available in the apps" copy.
  - Add the gratuity calculator with a goal CTA.
  - Add real user testimonials with first name and emirate.
  - Add a "Use it on your phone's home screen" PWA install prompt until the apps ship.

---

## What works
- The informational posts are genuinely strong. The AED 10,000 budget post (3 budgets, 4 tables, FAQ, refreshed 2026-11-27) and the Tabby vs Tamara post (dated figures, provider-sourced fees, worked example) are aligned with or better than the SERP.
- The best-apps listicle opens with an honest disclosure paragraph, which is a trust differentiator against self-promoting vendor listicles.
- `/pricing` shows a transparent AED table with annual prices. Home and pricing carry SoftwareApplication schema with AED Offers.
- Internal linking between blog posts is consistent ("Keep reading" and contextual links).

## Cross-skill recommendations
- `/seo content`: E-E-A-T and author entity work for YMYL posts (F9).
- `/seo schema`: SoftwareApplication with featureList on feature pages, Person author with `sameAs`, and WebApplication for the gratuity calculator.
- `/seo page`: `/features/credit-card-management` (800 words, no FAQ) and `/features/budget-spending-limits` (heading bloat).
- PDF report: run `/seo google report`.

## Limitations
- The SERPs came from WebSearch, which uses a US-based index and returns no rank positions, ads, PAA boxes or live AI Overview data. UAE-localised Google results (google.ae, en-AE) may differ, especially for app-pack and local-news ordering. Type percentages are estimates from 14-22 returned results per query, not a strict top 10.
- No Search Console, ranking or click data was available, so the scores measure alignment with search experience, not measured performance.
- Competitor pages were classified from SERP titles, URLs and snippets. They were not fetched or rendered.
- Above-the-fold and mobile layout were inferred from the DOM order, without a visual screenshot review.
- Persona scores are heuristic judgments against the persona-scoring rubric.

---

## Structured findings (for audit-data.json, category "Search Experience")

```json
{
  "name": "Search Experience (SXO)",
  "score": 58,
  "what_works": ["AED 10,000 budget post aligned with SERP", "Tabby vs Tamara post fills consumer gap with dated, sourced figures", "Honest disclosure in best-apps listicle", "Transparent AED pricing table"],
  "findings": [
    {"title": "Gratuity article where SERP wants a calculator", "severity": "Critical", "description": "About 50% of top results for 'gratuity calculation uae' are calculators (Khaleej Times, Gulf News, The National, Zoho, greytHR); the page has 0 inputs.", "recommendation": "Embed a client-side gratuity calculator above the fold; retitle 'UAE Gratuity Calculator 2026'."},
    {"title": "Homepage targets app queries without an installable app", "severity": "Critical", "description": "About 65% of the SERP is App Store listings; the site is web-only and says 'available in the iPhone and Android apps' while also saying 'coming soon'.", "recommendation": "Ship app/PWA store listings; remove the contradictory copy; lead the title with 'Expense Tracker App'."},
    {"title": "Brand query not recognised", "severity": "High", "description": "'fixpenses pricing' and 'fixpenses' return 'fixed expenses' results; no fixpenses.com URL.", "recommendation": "Organization sameAs, press/directory mentions, remove legacy brand names."},
    {"title": "Budget feature page targets a listicle SERP", "severity": "High", "description": "'budget app uae' SERP is editorial roundups; page is single-product with 14 H2s and 7 CTA variants.", "recommendation": "Retarget the feature page to 'spending limit app'; let a listicle own 'budget app uae'."},
    {"title": "Listicle misses SERP-named UAE apps", "severity": "Medium", "description": "No Monee.ae, Crunch, Pocket Clear, Wally; no screenshots; 3 inlinks.", "recommendation": "Add UAE apps, screenshots, author bio, homepage link."},
    {"title": "Credit card page lacks due-date answers", "severity": "Medium", "description": "Bank help pages rank with due-date rules; page names no bank and has no FAQ.", "recommendation": "Add UAE bank due-date table, FAQ, SoftwareApplication schema, link to the statement-cycle post."},
    {"title": "Tabby vs Tamara consumer intent under-served", "severity": "Medium", "description": "About 75% of results are merchant/B2B comparisons.", "recommendation": "Answer box for shoppers, consumer-framed title, quarterly refresh."},
    {"title": "Family persona under-served", "severity": "Medium", "description": "School fees and rent cheques only appear in blog posts; family persona scores 49/100.", "recommendation": "Homepage use-case block, couple budget in the AED 10k post, shared-account FAQ."},
    {"title": "First-name-only author on YMYL posts", "severity": "Medium", "description": "Article author is 'Habib' with no bio or sameAs.", "recommendation": "Full name, author page, reviewed-by line."}
  ]
}
```
