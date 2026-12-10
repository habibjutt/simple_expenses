# On-Page SEO — fixpenses.com

**Score: 74/100**
Source: crawl of 30 unique public URLs on 2026-12-10 (`../crawl-data.json`).

## What works
- Every indexable page has exactly one H1, a unique title and a unique meta description.
- Self-referencing canonicals on every page; `index, follow` on public pages; `/login` and `/forgot-password` correctly `noindex`.
- Blog posts have strong, query-matched titles and H1s ("Gratuity Calculation UAE…", "Tabby vs Tamara vs Bank Installments…") and question-style H2s.
- Feature page titles target clear commercial terms ("Expense Tracking App for the UAE", "Track Credit Card Balances, Limits & Due Dates").
- Open Graph + `twitter:card=summary_large_image` on every page; blog posts have per-post OG images.
- Blog posts are long-form (2,250–2,700 words) with 17–26 internal links each.

## Findings

### High — /pricing is not in the site navigation
**Evidence:** Only 2 pages link to `/pricing`: `/blog/best-expense-tracker-apps-uae` and `/blog/how-to-create-a-monthly-budget-uae`. Home, `/features`, all six feature pages and the footer do not. Compare `/features`, `/about`, `/contact`, which have 30 inlinks each (global nav/footer).
**Fix:** Add "Pricing" to the header nav and footer. It is the main commercial page and a common branded query ("fixpenses pricing").

### High — Feature pages are weakly linked internally
**Evidence (inlinks excluding self):** `/features/expense-reports-analytics` 1 (only `/features`); `/features/bank-account-management` 2; `/features/expense-tracking` 3; `/features/credit-card-management` 5. 8 of 10 blog posts link to only one feature page, mostly `/features/financial-savings-goals`.
**Fix:** Add feature links to the footer (or a nav "Features" dropdown). In posts, link contextually: credit-card posts → `/features/credit-card-management`; budgeting posts → `/features/budget-spending-limits` and `/features/expense-reports-analytics`; `best-expense-tracker-apps-uae` → `/features/expense-tracking` + `/pricing`.

### Medium — Public /features page links to an app route blocked by robots.txt
**Evidence:** A feature card on `/features` links to `/categories`, which is `Disallow`ed in robots.txt and requires login.
**Fix:** Point the card to a public page (e.g. `/features/expense-tracking#categories`) or create a public `/features/categories` page.

### Medium — Three blog titles exceed ~60 characters and will truncate in SERPs
| URL | Length | Title |
|---|---|---|
| /blog/gratuity-calculation-uae | 78 | Gratuity Calculation UAE: How to Calculate Your End-of-Service Pay \| Fixpenses |
| /blog/rent-cheques-dubai | 71 | Rent Cheques in Dubai: 1, 2, 4 or 12, Which Saves You More? \| Fixpenses |
| /blog/how-to-create-a-monthly-budget-uae | 66 | How to Create a Monthly Budget in the UAE (2026 Guide) \| Fixpenses |

**Fix:** e.g. "UAE Gratuity Calculation: End-of-Service Pay Guide | Fixpenses" (58), "Rent Cheques Dubai: 1 vs 4 vs 12, Real Cost | Fixpenses" (54), "Monthly Budget UAE: Step-by-Step 2026 Guide | Fixpenses" (55). Or drop the "| Fixpenses" suffix on long blog titles.

### Medium — Homepage H1 has no target keyword
**Evidence:** H1 is "Know what's due. Track every dirham." The title targets "Personal Finance Software for UAE Residents", but neither "expense tracker", "personal finance" nor "UAE" is in the H1.
**Fix:** Keep the tagline as a visual headline but add the keyword. For example, an eyebrow line marked up as H1, "Expense tracker & personal finance app for the UAE", with the tagline as a styled `<p>`. Or work the keyword into the H1 itself.

### Low — Blog category pages have thin, generic metadata
**Evidence:** `/blog/category/credit-cards` description "Posts about Credit Cards on the Fixpenses blog." (47 chars); title "Credit Cards Guides…" (grammar). `/blog/category/budgeting` description 63 chars. Both have a bare one-word H1, and the credit-cards page has 242 words.
**Fix:** Write a 120–155-character description and a 100–200-word intro per category; rename to "Credit Card Guides for UAE Residents"; use a descriptive H1 ("UAE credit card guides").

### Low — /pricing meta description is 181 characters
**Fix:** Trim to ≤155: "Fixpenses pricing in AED: free Starter plan, Pro and Premium monthly or yearly. Compare limits and features. 14-day free trial, no card needed." (148)

### Low — Non-blog pages share one generic OG image
**Evidence:** Home, features, pricing and about all use `/og-default.png`.
**Fix:** Create per-page OG images for home, `/pricing` and the six feature pages. This improves click-through on shares (WhatsApp/LinkedIn are major channels in the UAE).

### Low — /blog and /privacy, /terms descriptions are short (89–98 chars)
**Fix:** Expand `/blog` to ~150 characters with topic keywords (rent cheques, gratuity, credit cards, budgeting in AED). Legal pages are low priority.

### Info — /signup is indexable and in the sitemap
Thin (168 words). This is acceptable, but it competes weakly with the home page. Consider `noindex` and removing it from the sitemap, or leave it; it is low impact.
