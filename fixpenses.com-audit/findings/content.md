# Content Quality and E-E-A-T: fixpenses.com

**Audit date:** 2026-12-10
**Scope:** 25 pages fetched live (raw HTML via `render_page.py --mode never`, about 1 request per second). Pages: home, /about, /pricing, /contact, /terms, /features plus its 6 sub-pages, /blog, all 10 posts, and both /blog/category/* pages. Page inventory comes from `crawl-data.json`.
**Classification:** YMYL (Your Money or Your Life). The site covers personal finance, employment-law entitlements, tenancy and credit. Trust and expertise are weighted heavily.
**Method:** E-E-A-T scoring on trafilatura `extracted_text`. Readability is Flesch and Flesch-Kincaid, computed locally. Overlap uses TF-IDF cosine plus 5-gram shingle Jaccard. Metadata templating uses `metadata_template.py` on 30 title/description pairs. Every AED worked example in the blog was recalculated by hand. Spot fact-checks were made against UAE law and provider terms from knowledge; items that could not be confirmed live are marked "verify".

---

## Content Quality Score: 66 / 100

| Component | Score | Notes |
|---|---|---|
| E-E-A-T (weighted, see below) | 52 | Accurate, well-sourced writing, but the author identity is weak and nothing has expert review |
| Depth and topical coverage | 82 | All 10 posts are 1,700 to 2,200 words of UAE-specific content with worked AED examples |
| Factual accuracy | 78 | Core legal and financial facts are correct; a few arithmetic and internal inconsistencies |
| Readability | 85 | Blog FKGL 4.6 to 6.6 (FRE 73 to 80); feature pages FKGL 6.9 to 8.4 |
| Freshness signals | 65 | Some posts carry "Figures checked September 2026"; no visible "Updated" dates; "2026" titles go stale in three weeks |
| Thin or templated pages | 55 | Thin features hub and category pages; templated, keyword-stuffed feature pages |
| AI citation readiness | 72 | Question H2s, FAQs, tables and dated figures, but no author entity and inconsistent answer-first intros |

### E-E-A-T breakdown (internal model; Google publishes no numeric weights)

| Factor | Weight | Score | Rationale |
|---|---|---|---|
| Experience | 20% | 55 | Strong local texture (taksit, DEWA deposit, Ejari, Salik, rent-cheque mechanics, worked AED budgets). However, the illustrations are composite personas ("Picture a couple in Abu Dhabi…", "An engineer in Dubai Marina…", "Imagine you are a marketing manager…"). There is no first-hand founder or user evidence, no product screenshots in posts, and no proprietary data. |
| Expertise | 25% | 55 | The content is technically accurate: correct statute articles, ILOE parameters, KFS (Key Facts Statement) fees, VAT and corporate-tax thresholds. But the byline is just "Habib", with no bio or credentials and no reviewer, on legal and credit topics. |
| Authoritativeness | 25% | 30 | The only off-site signal is a LinkedIn company page. There are no press mentions, testimonials, reviews, user numbers or expert contributors. The founder's LinkedIn appears only on /about. |
| Trustworthiness | 30% | 65 | Positives: legal entity named (Devtrone FZE LLC), Dubai Internet City address, support hours, email, Privacy and Terms pages, transparent AED pricing, Stripe disclosure. The comparison post opens with a conflict-of-interest disclosure, and three posts say "Figures checked September 2026". Gaps: no on-page financial or legal disclaimer on posts, no phone number or trade-licence number, and an unsubstantiated superlative in metadata. |
| **Weighted** | | **52** | |

### AI citation readiness: 72 / 100
- **Strengths:** 6 to 10 question-form H2s per post (gratuity has 10). Each post ends with an FAQ (5 to 15 Q&As). The posts contain quotable, self-contained facts ("ILOE pays 60% of average basic salary for up to 3 months", "Gratuity = (basic/30) × (21 × years up to 5 + 30 × years after 5)") and comparison tables. There is an "On this page" table of contents, and the dated "Figures checked" lines help models judge recency.
- **Weaknesses:** The Article author is a bare `{"@type":"Person","name":"Habib"}` with no `url`, `sameAs` or `@id` linking to the founder entity. Posts have no FAQPage markup, although their FAQ sections are real. Several intros open with a narrative hook rather than the answer (rent cheques, sinking funds, 0% plans). The visible date is the publish date only.

---

## What works

1. **Core facts are correct and mostly sourced to primary sources.** Spot checks matched:
   - Gratuity under Art. 51 of Federal Decree-Law 33/2021: 21 days for years 1 to 5, 30 days after, capped at 2 years' wage. Payment within 14 days under Art. 53. The old 1/3 and 2/3 resignation reduction was removed in Feb 2022.
   - Cabinet Resolution 96/2023 (voluntary savings scheme), with DEWS (DIFC) contributions of 5.83% and 8.33%.
   - ILOE: AED 5 or AED 10 premium at the AED 16,000 basic threshold; pays 60% of basic, capped at AED 10k or 20k; 3 months per claim; 12-month subscription; no payout on resignation; 30-day claim window.
   - VAT mandatory registration at AED 375k; corporate tax 9% above AED 375k.
   - Dubai housing fee 5% of annual rent; DEWA deposit about AED 2,000.
   - Bounced cheques decriminalised from 2 Jan 2022.
   - Links go to u.ae, mohre.gov.ae, gdrfad.gov.ae, iloe.ae, the Emirates NBD and CBI KFS PDFs, and the Tabby and Tamara help/terms pages.
2. **The worked examples add up.** All three AED 10,000 budgets sum to exactly 10,000. The AED 15,000 sample budget sums correctly for both drafts. The sinking-fund tables (AED 14,800, 53%) and the credit-card 55-day and 26-day examples are correct.
3. **The comparison post is honest.** /blog/best-expense-tracker-apps-uae opens with "this article is published by Fixpenses, and Fixpenses is one of the apps below", names Fixpenses' weakness ("a real disadvantage if you want transactions to appear on their own"), and recommends competitors where they fit.
4. **Product plugs are restrained.** Each post has one or two short, relevant Fixpenses mentions near the end, not CTA spam.
5. **Readability suits a mass audience.** Short sentences (blog average 9 to 15 words), plain English, and tables that work as answer units.
6. **Metadata is clean.** `metadata_template.py`: `site_risk: low`, `templated_ratio: 0.0`, `shared_cta_phrases: {}`. Every blog description is distinct and benefit-led.
7. **Internal linking is strong.** Every post cross-links to 3 to 6 related guides with descriptive anchors.

---

## Findings

### Critical
None. No page contains a factual error serious enough to cause financial harm, and the site does not hide its operator.

### High

#### C-01. YMYL posts have a first-name-only byline, no author page and no credentials
- **Evidence:** Every post (for example https://fixpenses.com/blog/gratuity-calculation-uae) shows only `Habib · November 12, 2026 · 9 min read`. The Article schema on all 10 posts has `"author":{"@type":"Person","name":"Habib"}` with no `url`, `jobTitle` or `sameAs`. The full name "Habib Abdul Qadoos, Founder" and a LinkedIn link exist only on https://fixpenses.com/about and in the Organization `founder` node. Nothing links the byline to that entity, and no finance, HR or legal background is stated anywhere.
- **Why it matters:** On YMYL topics (employment-law entitlements, credit, tenancy), the Quality Rater Guidelines expect raters to be able to tell who wrote the content and why they are qualified. An unlinked first name is the weakest form of attribution.
- **Fix:** Create `/blog/author/habib-abdul-qadoos` with a photo, a 100 to 150 word bio (years in the UAE, relevant background, why he built Fixpenses), LinkedIn, and a list of posts. Use the full name in the byline and link it to that page. In Article schema, set `author` to `{"@type":"Person","@id":"https://fixpenses.com/#founder","name":"Habib Abdul Qadoos","url":".../author/...","sameAs":["https://www.linkedin.com/in/habibq/"],"jobTitle":"Founder"}` and give the Organization `founder` node the same `@id`. State plainly in the bio that he is not a licensed financial adviser.

#### C-02. No expert review on legal and regulated topics
- **Evidence:**
  - https://fixpenses.com/blog/gratuity-calculation-uae interprets Art. 51 and 53, the unlimited-contract transition, DEWS and CR 96/2023.
  - https://fixpenses.com/blog/rent-cheques-dubai states "Under Dubai's tenancy law, the landlord can seek eviction if you don't pay within 30 days of a formal notice" and "can ask the court to enforce the cheque directly".
  - https://fixpenses.com/blog/how-to-create-a-monthly-budget-uae covers VAT and corporate-tax thresholds.
  - None of these shows a reviewer, a credential or a review date.
- **Fix:** Have the gratuity, emergency-fund and rent-cheques posts reviewed by a UAE employment or real-estate lawyer or a qualified HR/payroll professional. Have the tax section reviewed by an FTA-registered tax agent or a chartered accountant. Add "Reviewed by [Name], [credential], on [date]" under the byline and `reviewedBy` / `lastReviewed` in the schema. Even one reviewer across the legal posts materially lifts Expertise.

#### C-03. No financial or legal disclaimer on any post
- **Evidence:** The only general disclaimer is in https://fixpenses.com/terms: "Fixpenses does not provide financial, investment, tax, or legal advice." The only in-article version is one line in the monthly-budget post: "This section isn't tax advice." The gratuity post tells readers how much their employer owes them and the credit-card post recommends debt strategies, but neither has a disclaimer.
- **Fix:** Add a standard callout box to every post template, near the top or just above the FAQ: "This guide is general information for UAE residents, not financial, legal or tax advice. Rules and fees change; check with MOHRE, your bank's Key Facts Statement or a licensed adviser before acting. Fixpenses makes a budgeting app mentioned in this article." The last sentence also covers the commercial-interest disclosure on posts other than the comparison post.

#### C-04. Sourcing is uneven, and rent and market figures carry vague attributions
- **Evidence:**
  - https://fixpenses.com/blog/rent-cheques-dubai: "Recent reporting puts the single-cheque discount at roughly 3% to 7%…" has no link. "Fee tables published in 2026 show: Property Finder's Rent in 12: about 11.8%… Engel & Völkers… 4.75%" has no link to either provider. The bounced-cheque decriminalisation and the 30-day eviction rule cite no law. The only external link is a bare `https://dubailand.gov.ae`.
  - https://fixpenses.com/blog/how-to-create-a-monthly-budget-uae: "In Dubai and Abu Dhabi, rent often takes 35 to 45 percent of a salary" is unsourced, and the post has zero external links.
  - https://fixpenses.com/blog/sinking-funds-uae-rent-cheques-school-fees links only to the ENBD KFS.
  - Contrast: the credit-card, Tabby/Tamara and 0% posts link directly to KFS PDFs and provider help pages. That is the standard the rest should meet.
- **Fix:** Link every specific number to its source:
  - The Property Finder and Engel & Völkers fee pages.
  - The news or report behind the 3 to 7% discount.
  - Federal Decree-Law 14/2020 (penal code amendment, bounced cheques) and Federal Decree-Law 50/2022 (Commercial Transactions, cheque enforcement).
  - Dubai Law 26/2007 Art. 25(1)(a) (30-day notice).
  - The RERA/DLD deposit guidance.
  - For the 35 to 45% claim, link a source or reword it as an estimate based on the example. Add a short "Sources" list at the end of each post.

### Medium

#### C-05. Freshness signals are incomplete and some will go stale in about three weeks
- **Evidence:**
  - "Figures checked September 2026…" appears on only 3 posts (credit-card cycle, Tabby/Tamara, 0% plans). The rent-cheques, gratuity, emergency-fund, AED 10k and monthly-budget posts contain equally volatile figures (rent-platform fees, ILOE caps, DEWA costs) without it.
  - The visible date is the publish date only. https://fixpenses.com/blog/emergency-fund-uae shows "October 23, 2026" although `dateModified` is 2026-11-12. The sinking-funds post shows "September 24, 2026" although `dateModified` is 2026-10-23.
  - No `<time datetime>` element is used.
  - Titles "How to Create a Monthly Budget in the UAE (2026 Guide)" and "Best Expense Tracker Apps in the UAE (2026)" will look outdated on 1 Jan 2027.
- **Fix:** Show "Published X · Updated Y" with `<time datetime>` and only bump "Updated" on substantive edits. Add a "Figures checked [Month Year]" line to every post that quotes fees, caps or prices. Before January, re-verify the two "2026" posts and retitle them to 2027 or drop the year. Set a quarterly review for the three fee-heavy posts.

#### C-06. Arithmetic and internal inconsistencies in YMYL worked examples
- **Evidence:**
  - Gratuity, Example 4: "4 - (60 / 365) = 3.84 … 3.84 x 21 = 80.5 … 80.5 x 333.33 = AED 26,850". In fact 3.84 × 21 = 80.64, and 80.5 × 333.33 = 26,833. The final figure is only right using the unrounded 3.836 → 80.55.
  - Tabby/Tamara: "Together that's AED 200, AED 800 and AED 250 a month, AED 1,250 in all…" is followed by "That's how people end up with AED 1,500 a month going out…".
  - Monthly budget: "Half the gap closed by cutting delivery in half". The delivery cut is AED 600 of a AED 1,625 gap (37%).
  - Credit-card cycle FAQ: "[Paying only the minimum] won't damage your credit score as long as you pay on time". This contradicts the same post's utilisation section ("Using AED 9,000 of a AED 10,000 limit looks riskier…").
- **Fix:** Example 4: write "3.836 years × 21 = 80.55 days × AED 333.33 = AED 26,850". Tabby: change "AED 1,500" to "AED 1,250" or explain the difference. Monthly budget: change to "Over a third of the gap…". Credit-card FAQ: reword to "Paying the minimum on time avoids late marks, but a high balance raises your utilisation, which can lower your AECB score." Precision is the trust currency of a finance calculator brand.

#### C-07. Topical overlap between 0% installment plans and Tabby vs Tamara (cannibalisation risk)
- **Evidence:** The highest pairwise TF-IDF cosine on the site is 0.60, between https://fixpenses.com/blog/0-installment-plans-uae and https://fixpenses.com/blog/tabby-vs-tamara-vs-bank-installments. Verbatim overlap is only 1.0% (5-gram), so this is not duplicate content. However, the Tabby post repeats the full bank-plan cost model: "AED 51.45 including VAT per plan", "AED 241.50 at Emirates NBD", "1.05 percent of the remaining balance", lost rewards, blocked limit, and the "Set a cap… Ten percent" stacking advice. Both posts compete for "0% installment plan UAE" and "taksit".
- **Fix:** Make the 0% post the canonical owner of bank-plan costs. In the Tabby post, cut the "Bank 0% installment plans" and early-settlement paragraphs to 2 or 3 sentences that link to the 0% post, and spend the freed words on BNPL-specific depth: CBUAE BNPL rules, AECB reporting of BNPL, Tabby's longer "pay over time" fees, merchant surcharging. Move the duplicated "stacking problem" section to one post and link to it from the other.
- **Other pairs checked (acceptable):**
  - Rent cheques vs sinking funds (cos 0.47, 0.3% verbatim) target different intents (choosing a cheque count vs a saving method) and already cross-link.
  - Monthly budget vs AED 10k budget (0.53) is fine: one is a method, the other a salary-specific example.
  - Emergency fund vs gratuity (0.48): the emergency post restates the gratuity rules in a full paragraph. Trim it to one sentence plus a link.

#### C-08. Feature pages use a templated, keyword-stuffed structure with padding and unsupported social proof
- **Evidence:**
  - The same H2 skeleton appears on 3 pages: "What Is Expense Tracking Software?", "Digital vs. Manual Expense Tracking: Which Costs You More?", "Guessing vs. Tracked Budgets: Which Costs You More?", "Spreadsheets vs. Live Reports: Which Costs You More?", "Why UAE People Choose Our Expense Management Software", "Why People Choose Our Budgeting Software", "How Our Expense Tracking System Works", "Everything You Can Budget With Our Software".
  - Keyword-insertion headings: "Budgets & Spending Limits: Fixpenses Expense Tracker App", "How Fixpenses Works as Your Budget & Expenditure Tracker".
  - On https://fixpenses.com/features/budget-spending-limits (2,090 words), the 80% amber warning is explained at least 7 times.
  - "Which Costs You More?" sections never quantify a cost.
  - Social-proof headings have no proof behind them: "People across the UAE pick Fixpenses…", "Why People Trust Fixpenses Reports".
  - Inconsistent claims: the feature page says "A spreadsheet you stop updating by day three", while the blog and About say people abandon it "by March".
- **Fix:** Cut the budget and reports pages by 30 to 40%: one explanation of the 80% warning, one "how it works", one FAQ. Replace "Our ___ Software" headings with plain-language user questions. Either add a real cost comparison under "Which Costs You More?" or rename the section. Remove "Why people choose / trust" headings until testimonials or usage data exist. Hand off to `seo-programmatic` if more feature pages are planned from this template.

#### C-09. Thin hub and category pages
- **Evidence:**
  - https://fixpenses.com/features: 260 words (123 in the main content), generic copy such as "Beautiful charts and breakdowns that turn raw transactions into actionable financial insights" and "celebrate every milestone along the way". The /features/custom-categories link target is robots-blocked (/categories).
  - https://fixpenses.com/blog/category/credit-cards: 242 words with no introduction. Meta description: "Posts about Credit Cards on the Fixpenses blog."
  - https://fixpenses.com/blog/category/budgeting: 444 words, also with no introduction.
- **Fix:** Add a 150 to 300 word UAE-specific intro to each category page. Example for Credit Cards: how statement cycles, KFS fees, taksit and BNPL interact, with links to each post. Rewrite the credit-cards meta description, e.g. "Guides to UAE credit card statement cycles, interest, 0% taksit plans and Tabby/Tamara, with real AED fees." Expand /features to about 500 words, with one UAE-specific paragraph per feature and no generic adjectives.

#### C-10. Few authority or third-party trust signals, plus one unsubstantiated superlative
- **Evidence:**
  - No testimonials, app-store ratings, user counts, press mentions, trade-licence number or phone number anywhere. The only `sameAs` is the LinkedIn company page.
  - The /request-feature meta description says "the UAE's favourite personal finance app", with nothing to support it.
  - The homepage gives a full H2 ("Fixpenses in your pocket.") to mobile apps that are "coming soon".
- **Fix:**
  - Remove "the UAE's favourite" now.
  - Add the trade licence number and issuing authority (DIC / DDA) to /about and the footer.
  - Collect 3 to 5 named testimonials with permission and add them to the homepage and feature pages.
  - Pursue earned mentions: Gulf News / Khaleej Times money desks, UAE personal-finance newsletters, Product Hunt.
  - Shrink the mobile-app section until the apps ship.

### Low

#### C-11. Experience is simulated, not first-hand
- **Evidence:** "Picture a couple in Abu Dhabi who decide in January…" (/blog/best-expense-tracker-apps-uae); "Picture a common case. An engineer in Dubai Marina earns AED 18,000…" (/blog/sinking-funds-uae-rent-cheques-school-fees); "Imagine you are a marketing manager in Dubai…" (/blog/emergency-fund-uae). There are no product screenshots in posts, no "when I moved to Dubai" founder notes, and no aggregate data.
- **Fix:** Add one genuine first-hand element per post. Options: the founder's own rent-cheque or taksit experience; anonymised aggregate Fixpenses data (e.g. "Among Fixpenses users tracking installments, the median user has N active plans"); real annotated screenshots of a KFS page or the Fixpenses card view. This is the cheapest way to raise Experience and to give AI engines unique, citable facts.

#### C-12. Inconsistent voice and copy-editing in the November posts
- **Evidence:** /blog/emergency-fund-uae: "Having 4 months of essentials saved will make the first week look completely different to if you had everything on a credit card"; "get your standing order back going"; frequent "Whilst". /blog/gratuity-calculation-uae: "and still believing that resigning will affect your gratuity. However, this is not the case currently." These two posts read noticeably less polished than the September posts.
- **Fix:** Copy-edit both posts to the house style used in the credit-card and 0% posts: active voice, no "whilst", answer-first sentences.

#### C-13. Volatile third-party claims to re-verify
- **Evidence and actions:**
  - The Tabby post says UAE Pay in 4 "adds a charge" on late payment, yet it also links `tabby.ai/en-AE/newsroom/no-late-fees`. Confirm whether the no-late-fee change now applies in the UAE.
  - "Tamara… no late fees" and "up to four payments": confirm against the current UAE terms, since longer plans exist in some markets.
  - ENBD purchase rate "3.25 to 3.49 percent" is reused in 3 posts. Re-check the current KFS and keep one source of truth.
  - Gratuity post: "calling 80084". Verify the MOHRE number (the commonly published call centre is 80060 / 600 590000).
  - Gratuity "Who is excluded?" mentions DIFC/DEWS but omits ADGM, which has its own employment regulations. Add a line about ADGM.
- **Fix:** Re-verify these claims and add the source link inline.

#### C-14. Category taxonomy misfiles YMYL posts
- **Evidence:** /blog/category/budgeting lists "Gratuity Calculation UAE" and "How to Build an Emergency Fund". Its description promises guides "for UAE residents and businesses".
- **Fix:** Add "Saving" (emergency fund, sinking funds) and "Work & Visa" (gratuity, ILOE) categories. Remove "and businesses" unless business content is planned.

#### C-15. "Invoice" used where users say "statement"
- **Evidence:**
  - /features/credit-card-management H2: "Get an Auto-Generated Invoice for Every Billing Cycle". Its meta description uses "statement".
  - /pricing lists "Invoice management".
  - The /signup description says "Track credit cards, bank accounts, and invoices".
- **Fix:** Use "statement" for card cycles, matching the blog and UAE bank terminology. Reserve "invoice" for freelancer billing if that feature exists.

### Info

#### C-16. Metadata templating check: pass
`metadata_template.py` on 30 pairs: `site_risk: low`, `templated_ratio: 0.0`, `shared_cta_phrases: {}`. The `brand_suffix_in_description` flags on /signup, /features, /contact, /login and others are natural sentences, not generation artefacts, so no action is needed. "Free to start." closes 3 feature descriptions; it is not shared widely enough to count as a bulk CTA.

#### C-17. Word counts against topical floors
- Homepage 802 (floor 500): pass.
- Pricing 867 and About 843: pass.
- Feature (service) pages 922 to 2,090: pass. /features/credit-card-management falls to about 765 words of main content, slightly under the 800 floor; add an FAQ block, as the bank-account page has.
- All 10 posts are 1,700 to 2,375 words of main content against a 1,500 floor: pass.
- /features (260) and the category pages (242 and 444) are thin (see C-09).

#### C-18. Readability

| Page group | FKGL | Flesch Reading Ease |
|---|---|---|
| Blog posts | 4.6 to 6.6 | 72.8 to 80.2 |
| Feature pages | 6.9 to 8.4 | 61 to 69 |

Both groups are appropriate for the audience. The higher feature-page scores come from long marketing sentences and stacked keyword phrases, so trimming per C-08 will improve them.

#### C-19. AI-typical phrasing
- **Blog:** low incidence. No "delve", "navigate the landscape" or "in today's fast-paced world". The recurring patterns are structural: every post has the same skeleton (hook, why the UAE differs, steps, table, FAQ, "The bottom line" or "Start with…" close), plus the composite personas in C-11.
- **Feature pages:** this is where generic SaaS and AI phrasing concentrates (C-08).
- **Verdict per the Sept 2025 QRG:** the blog shows genuine specificity and accuracy and is acceptable; the feature pages lean toward low-effort templated copy.

#### C-20. FAQ markup handoff
All 10 posts have FAQ sections but only Article and BreadcrumbList schema. FAQPage rich results are restricted for most sites, but the markup still helps machine parsing. Leave the decision to the schema audit.

---

## Structured findings (for audit-data.json, Content Quality category)

```json
{
  "category": "Content Quality",
  "score": 66,
  "eeat": {"experience": 55, "expertise": 55, "authoritativeness": 30, "trustworthiness": 65, "weighted": 52},
  "ai_citation_readiness": 72,
  "metadata_template": {"site_risk": "low", "templated_ratio": 0.0, "shared_cta_phrases": {}},
  "findings": [
    {"id": "C-01", "severity": "High", "title": "First-name-only byline, no author page or credentials on YMYL posts", "urls": ["https://fixpenses.com/blog/*"]},
    {"id": "C-02", "severity": "High", "title": "No expert review on legal/regulated topics (gratuity, tenancy, tax)", "urls": ["https://fixpenses.com/blog/gratuity-calculation-uae", "https://fixpenses.com/blog/rent-cheques-dubai", "https://fixpenses.com/blog/how-to-create-a-monthly-budget-uae"]},
    {"id": "C-03", "severity": "High", "title": "No on-page financial/legal disclaimer on posts", "urls": ["https://fixpenses.com/blog/*"]},
    {"id": "C-04", "severity": "High", "title": "Uneven sourcing; rent and market figures attributed to unnamed 'reporting'", "urls": ["https://fixpenses.com/blog/rent-cheques-dubai", "https://fixpenses.com/blog/how-to-create-a-monthly-budget-uae"]},
    {"id": "C-05", "severity": "Medium", "title": "Incomplete freshness signals; '2026' titles go stale Jan 2027", "urls": ["https://fixpenses.com/blog/*"]},
    {"id": "C-06", "severity": "Medium", "title": "Arithmetic/internal inconsistencies in worked examples", "urls": ["https://fixpenses.com/blog/gratuity-calculation-uae", "https://fixpenses.com/blog/tabby-vs-tamara-vs-bank-installments", "https://fixpenses.com/blog/how-to-create-a-monthly-budget-uae", "https://fixpenses.com/blog/credit-card-statement-cycle-uae"]},
    {"id": "C-07", "severity": "Medium", "title": "0% plans vs Tabby/Tamara topical overlap (cos 0.60)", "urls": ["https://fixpenses.com/blog/0-installment-plans-uae", "https://fixpenses.com/blog/tabby-vs-tamara-vs-bank-installments"]},
    {"id": "C-08", "severity": "Medium", "title": "Templated, keyword-stuffed feature pages with padding and unsupported social proof", "urls": ["https://fixpenses.com/features/budget-spending-limits", "https://fixpenses.com/features/expense-reports-analytics", "https://fixpenses.com/features/expense-tracking"]},
    {"id": "C-09", "severity": "Medium", "title": "Thin /features hub and category pages", "urls": ["https://fixpenses.com/features", "https://fixpenses.com/blog/category/credit-cards", "https://fixpenses.com/blog/category/budgeting"]},
    {"id": "C-10", "severity": "Medium", "title": "Few authority/third-party trust signals; 'UAE's favourite' superlative", "urls": ["https://fixpenses.com/", "https://fixpenses.com/about", "https://fixpenses.com/request-feature"]},
    {"id": "C-11", "severity": "Low", "title": "Composite personas instead of first-hand experience", "urls": ["https://fixpenses.com/blog/best-expense-tracker-apps-uae", "https://fixpenses.com/blog/sinking-funds-uae-rent-cheques-school-fees", "https://fixpenses.com/blog/emergency-fund-uae"]},
    {"id": "C-12", "severity": "Low", "title": "Inconsistent voice/copy-editing in November posts", "urls": ["https://fixpenses.com/blog/emergency-fund-uae", "https://fixpenses.com/blog/gratuity-calculation-uae"]},
    {"id": "C-13", "severity": "Low", "title": "Volatile third-party claims to re-verify (Tabby late fee, Tamara terms, ENBD rate, MOHRE number, ADGM)", "urls": ["https://fixpenses.com/blog/tabby-vs-tamara-vs-bank-installments", "https://fixpenses.com/blog/gratuity-calculation-uae"]},
    {"id": "C-14", "severity": "Low", "title": "Gratuity and emergency-fund posts misfiled under Budgeting", "urls": ["https://fixpenses.com/blog/category/budgeting"]},
    {"id": "C-15", "severity": "Low", "title": "'Invoice' used for card statements", "urls": ["https://fixpenses.com/features/credit-card-management", "https://fixpenses.com/pricing"]},
    {"id": "C-16", "severity": "Info", "title": "Metadata templating: low risk", "urls": []},
    {"id": "C-17", "severity": "Info", "title": "Word counts meet floors except hub/category pages", "urls": []},
    {"id": "C-18", "severity": "Info", "title": "Readability good (blog FKGL 4.6-6.6)", "urls": []},
    {"id": "C-19", "severity": "Info", "title": "AI-typical phrasing concentrated in feature pages, not blog", "urls": []},
    {"id": "C-20", "severity": "Info", "title": "Posts have FAQ sections without FAQPage markup (schema handoff)", "urls": []}
  ]
}
```
