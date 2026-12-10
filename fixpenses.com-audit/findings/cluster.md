# Semantic Topic Clusters, Cannibalisation and Internal Links: fixpenses.com

**Date:** 2026-12-10
**Scope:** 10 live blog posts, 2 blog category pages, `/features` and 6 feature pages, plus 9 files in `blog-drafts/`
**Inputs:** `crawl-data.json` (headings, internal links, inlinks), the draft frontmatter (primary and secondary keywords), and 34 keyword SERPs (561 pairwise comparisons)
**Category for audit-data.json:** Content Architecture

---

## 0. Method and caveats (read first)

- **SERP source.** The search tool can only query a US-located index. Every query carried a UAE or Dubai modifier, and the results were overwhelmingly UAE domains (gulfnews, khaleejtimes, thenationalnews, UAE banks, policybazaar.ae). Even so, these are **proxy SERPs, not google.ae results**. Re-check the top three cannibalisation pairs in a UAE-located rank tracker before merging or redirecting anything.
- **Overlap scoring.** I took each keyword's top 10 URLs and normalised them: AMP and non-AMP versions, gulfnews `1.xxxx` article IDs, and the many App Store country mirrors each count once. Then I counted shared URLs for each pair. Thresholds: 7-10 = same post, 4-6 = same cluster, 2-3 = interlink, 0-1 = separate.
- **Result.** UAE personal-finance SERPs are very fragmented. Only **1 of 561 pairs** reached the "same cluster" band (5 shared), and **5 pairs** reached the interlink band (2-3). Everything else scored 0-1. This tells us two things:
  1. Google is **not** merging the intents behind the existing posts, so true SERP-level cannibalisation is low.
  2. Overlap alone cannot justify the clusters. They are built on topic and user journey, with overlap used only to rule out merges. This fails the checklist rule "no spoke with < 4 overlap to cluster peers" by design, and is stated openly here rather than hidden.
- **Drafts.** All 9 files in `blog-drafts/` (`01`-`09`) are the source copies of posts that are **already live**. Their slugs and H2s match the crawl one-for-one. There are no unpublished topics. `how-to-create-a-monthly-budget-uae` is live but has no draft file. I used the drafts' `primary_keyword` and `secondary_keywords` frontmatter for the keyword-collision checks in section 3.
- **No volume data.** I had no keyword-volume API, so the pillar and opportunity rankings rely on SERP weakness, product fit, timing, and how broad the query is.

---

## 1. SERP overlap matrix

Every pair with 1 or more shared URLs is listed. All other pairs scored 0.

| Shared | Keyword A | Keyword B | Band | Implication |
|---|---|---|---|---|
| **5** | rent cheques Dubai 1 vs 4 | how many cheques for rent in Dubai | Same cluster (near same post) | Both belong in `/blog/rent-cheques-dubai`. It already covers both (H2 "How many cheques for rent in Dubai?"). |
| 3 | expense tracker app UAE | budgeting app Dubai AED | Interlink | Both go to `best-expense-tracker-apps-uae`. The feature page must not target the same terms (see C-1). |
| 2 | how to create a monthly budget UAE | budget planner Dubai salary | Interlink | The pillar can absorb "budget planner". |
| 2 | how to create a monthly budget UAE | budgeting app Dubai AED | Interlink | The pillar's "Choosing a budget planner" H2 should link to the apps post, not compete with it. |
| 2 | budget planner Dubai salary | save from salary UAE | Interlink | Same cluster family (budget by salary). |
| 2 | budget planner Dubai salary | cost of living Dubai single | Interlink | Cost-of-living data supports the salary-budget spokes. |
| 1 | how to create a monthly budget UAE | AED 10,000 salary Dubai | Separate | **Low SERP cannibalisation** between the pillar and the 10k post. The shared URL is a Khaleej Times "under Dh10,000" article. |
| 1 | AED 10,000 salary Dubai | AED 15,000 salary family | Separate | Each salary band needs its own post (supports new spoke N2). |
| 1 | AED 10,000 salary Dubai | save from salary UAE | Separate | |
| 1 | 50/30/20 rule UAE | save from salary UAE / budget planner | Separate | |
| 1 | emergency fund UAE | best savings account UAE / save from salary | Separate | The savings-account post is a separate spoke if built. |
| 1 | credit card billing cycle UAE | credit card minimum payment UAE | Separate | Minimum payment is **its own SERP**, so it supports new spoke N5. |
| 1 | credit card minimum payment UAE | pay off credit card debt UAE | Separate | Debt payoff is **its own SERP**, so it supports new spoke N1. |
| 1 | credit card interest-free period UAE | credit card late payment fee UAE | Separate | |
| 1 | Tabby vs Tamara | BNPL late fee / credit score UAE | Separate | Supports new spoke N4. |
| 0 | sinking fund UAE | emergency fund UAE | Separate | No cannibalisation. The "sinking fund UAE" SERP is mostly **property reserve funds** (RERA), which is an intent mismatch (see C-3). |
| 0 | credit card installment plan UAE | Tabby vs Tamara / buy now pay later UAE | Separate | Google keeps bank EPPs and BNPL apart, so the two posts can coexist (see C-2). |
| 0 | gratuity calculation UAE | emergency fund UAE / ILOE | Separate | |

The 34 keywords tested were: monthly budget UAE, budget planner Dubai salary, AED 10,000 salary Dubai, 50/30/20 rule UAE, save money Dubai, sinking fund UAE, emergency fund UAE, rent cheques Dubai 1 vs 4, how many cheques rent Dubai, gratuity calculation UAE, ILOE job loss UAE, save for school fees UAE, expense tracker app UAE, budgeting app Dubai AED, credit card billing cycle UAE, credit card interest-free period UAE, credit card minimum payment UAE, credit card late payment fee UAE, pay off credit card debt UAE, credit card installment plan UAE, Tabby vs Tamara, buy now pay later UAE, BNPL late fee credit score UAE, AECB credit score UAE, rent affordability Dubai salary, AED 15,000 salary Dubai family, cost of living Dubai single, multiple credit cards UAE, remittance budget UAE, Ramadan Eid budget UAE, personal loan vs credit card UAE, best savings account UAE, budget spreadsheet UAE, save from salary UAE.

**Intent classification:** all informational except the following. Commercial: expense tracker app UAE, budgeting app Dubai AED, best savings account UAE, personal loan vs credit card UAE, Tabby vs Tamara. Navigational or business noise, excluded: "Tabby vs Tamara" bare query (half the SERP is cats, makeup and G2 merchant reviews; the shopper intent only appears with a "UAE" modifier), "save money Dubai" (tourist intent dominates).

---

## 2. Hub-and-spoke architecture

**Principle.** The informational SERPs are dominated by news sites and bank education pages, with no product pages ranking. So each cluster's **editorial hub is a blog post**, and each cluster has a **feature page as its conversion endpoint**. Feature pages should not be informational pillars, because the intent doesn't match. They should be fed by and link back to their cluster.

**Site pillar:** `/blog/how-to-create-a-monthly-budget-uae` (2,589 words; broadest query; already links to 15 internal URLs). `/features` is the product pillar.

| Cluster | Editorial hub | Feature hub (conversion endpoint) | Existing spokes | New spokes (planned, at most 4 per cluster) |
|---|---|---|---|---|
| **C1 Budget by salary** | `how-to-create-a-monthly-budget-uae` (site pillar) | `/features/budget-spending-limits` (secondary: `/features/expense-reports-analytics`, `/features/expense-tracking`) | `budget-aed-10000-salary-dubai`, `best-expense-tracker-apps-uae` | N2 AED 15,000 family budget; N7 rent affordability by salary |
| **C2 Big annual bills** | `sinking-funds-uae-rent-cheques-school-fees` | `/features/financial-savings-goals` | `rent-cheques-dubai` | N3 Ramadan and Eid budget; N8 school fees saving plan |
| **C3 Safety net** | `emergency-fund-uae` | `/features/financial-savings-goals` (secondary: `/features/bank-account-management`) | `gratuity-calculation-uae` | N9 ILOE claim and a job-loss budget |
| **C4 Credit cards** | `credit-card-statement-cycle-uae` (2,533 words; later promote `/blog/category/credit-cards` with an intro) | `/features/credit-card-management` | (none yet) | N1 pay off card debt; N5 minimum payment trap; N6 AECB credit score; N10 managing multiple cards |
| **C5 Installments and BNPL** | `0-installment-plans-uae` (2,499 words; just under the 2,500 pillar floor, so add about 150 words when you add spoke links) | `/features/credit-card-management` (installment tracking section) | `tabby-vs-tamara-vs-bank-installments` | N4 BNPL late fees and AECB reporting; N11 personal loan vs card installment |

**Templates per post**

| Post | Intent | Template |
|---|---|---|
| Monthly budget pillar | Informational | Ultimate guide |
| Sinking funds, emergency fund, statement cycle, 0% plans (hubs) | Informational | Pillar guide |
| 10k, N2 15k | Informational | Worked-example budget |
| Rent cheques, N11 | Informational, decision | Comparison or cost calculator |
| Gratuity | Informational | Calculator how-to |
| Best expense tracker apps | Commercial | Listicle or comparison |
| Tabby vs Tamara | Commercial | X vs Y |
| N1, N5, N6, N9 | Informational | How-to |
| N3, N8 | Informational, seasonal | Checklist or planner |
| N4 | Informational, news-led | Explainer |
| N7 | Informational | Calculator or table |
| N10 | Informational | How-to |

**Word counts.** All hubs except `0-installment-plans-uae` meet the 2,500-4,000 pillar range. Existing spokes run 2,250-2,470 words, above the 1,200-1,800 spoke spec. For YMYL topics that is acceptable and **not a reason to cut**. New spokes should aim for 1,400-1,800 words.

---

## 3. Cannibalisation risks (existing pages)

| ID | Pages | Evidence | Severity | Fix |
|---|---|---|---|---|
| **C-1** | `/blog/best-expense-tracker-apps-uae` vs `/features/expense-tracking` (and the `/features/budget-spending-limits` H2) | Draft primary keyword "expense tracker app UAE". Feature title "Expense Tracking **App** for the UAE". The budget-limits H2 is "Fixpenses **Expense Tracker App**". Three URLs compete for one commercial query. The blog post has only **1 contextual inlink** and links to **no feature page**. | **High** | Blog post owns "best expense tracker apps UAE" and "budget app UAE" (comparison). `/features/expense-tracking` owns "expense tracking app/software UAE" (product). Remove "Expense Tracker App" from the budget-limits H2 and use "Spending Limits" phrasing. Cross-link the blog post and the feature page. |
| **C-2** | `/blog/tabby-vs-tamara-vs-bank-installments` vs `/blog/0-installment-plans-uae` | The Tabby draft's `secondary_keywords` include "credit card installment UAE", which is effectively the 0% post's primary ("credit card installment plan UAE"). The SERPs share **0 URLs**, so Google separates them, but the on-page signals blur. | Medium | Drop "credit card installment UAE" from the Tabby post's targeting. Keep the bank-EPP column in its table, but anchor "bank installment" mentions to the 0% post. |
| **C-3** | `/blog/sinking-funds-uae-rent-cheques-school-fees` vs `/blog/rent-cheques-dubai` vs the pillar's H2 "How to handle rent cheques, school fees and other big payments" | Three pages answer "how to save for a rent cheque". The rent post's H2 is "How to move to fewer cheques without borrowing", and the sinking-fund secondary keyword is "save for rent cheque". The "sinking fund UAE" SERP is also mostly about **property reserve funds**, so its primary keyword is weak. | Medium | The sinking-fund post owns "save for rent cheque / school fees / annual expenses UAE". Re-point its primary to "how to save for rent cheques and school fees" and keep "sinking fund" as a concept. Cut the rent post's saving section to a summary plus a link, and make the pillar's H2 a short summary plus a link. |
| **C-4** | `/blog/how-to-create-a-monthly-budget-uae` vs `/blog/budget-aed-10000-salary-dubai` | Both contain full sample budgets (AED 15,000 and AED 10,000) and both discuss budget splits. SERP overlap is only 1. | Low-Medium | Keep. The pillar's AED 15,000 sample should be a compact example that links to N2 (15k family) once it exists. Do not publish a standalone "50/30/20 rule UAE" post: the 10k post already has the "60/20/20 vs 50/30/20" H2, and the SERP is owned by banks. Expand that H2 instead. |
| **C-5** | `/features/budget-spending-limits` vs `/features/expense-reports-analytics` | Titles "Set Spending Limits and Track Your **Budget**" vs "Spending Analytics & **Budget Reports**". The analytics H2 is "Budgets, Reports & Analytics". Both target "budget" terms. Analytics has **0 contextual inlinks**. | Medium | Analytics page owns "spending report / expense analytics"; remove "Budget" from its H1/H2s. Limits page owns "budget / spending limit". Link analytics to limits. |
| **C-6** | `/blog/credit-card-statement-cycle-uae` (scope creep) | It has H2s on the minimum payment trap, paying off card debt, and credit score. Each is a **separate SERP** (overlap 0-1). This isn't cannibalisation yet, but it will compete with N1, N5 and N6 once they are written. | Low now, Medium later | When N1, N5 and N6 publish, cut those H2s to 2-3 sentences plus a link to the spoke. |
| **C-7** | `/blog/category/budgeting` vs the pillar | The category page (444 words) could pick up "budgeting UAE". | Low | Give the category page a short intro and a prominent link to the pillar. Do not target "monthly budget". |

**No action needed:** emergency fund vs sinking fund (0 overlap; the sinking post already explains the difference), gratuity vs emergency fund (0), statement cycle vs 0% plans (different SERPs).

---

## 4. Missing spokes, ranked by opportunity

Score = SERP weakness (how dated, forum-heavy or aggregator-heavy the results are) × product fit × timing, with an overlap check against existing pages.

| Rank | ID | Working title and primary keyword | Cluster | Why it ranks here | Feature link |
|---|---|---|---|---|---|
| 1 | **N1** | How to pay off credit card debt in the UAE: "pay off credit card debt UAE" | C4 | The SERP is old (Gulf News 2010s, The National 2018) and aggregator-heavy (paisabazaar, policybazaar). It is high-intent, with 0-1 overlap with existing posts. Fits card balance tracking directly. | credit-card-management |
| 2 | **N2** | How to budget on AED 15,000 in Dubai (single, couple, family of 4): "AED 15000 salary Dubai" | C1 | The SERP is weak: a paywalled jobxdubai page, expat.com forum threads, a 2023 blog. It reuses the proven 10k template, and overlap with the 10k SERP is only 1. | budget-spending-limits |
| 3 | **N3** | Ramadan and Eid budget planner (UAE 2027): "Ramadan budget UAE" | C2 | **Time-sensitive.** Ramadan 2027 starts around mid-February, so publish by mid-January. The SERP is 2021-2024 news. It is a natural sinking-fund use case. | financial-savings-goals |
| 4 | **N4** | Tabby and Tamara late fees and your AECB credit report: "Tabby late fee" / "BNPL credit score UAE" | C5 | News-led and fresh: the SERP reports BNPL data flowing into UAE credit reports in 2026. Current results are help-centre pages and one aggregator. Fits Fixpenses' installment tracking. | credit-card-management |
| 5 | **N6** | AECB credit score: how to check and improve it: "AECB credit score UAE" | C4 | Evergreen demand, but the SERP is all bank education pages, Remitly and StashAway. That is beatable with UAE worked examples, and on-time card and bill payment is the core of the product. | credit-card-management |
| 6 | N5 | The minimum payment trap on UAE cards: "credit card minimum payment UAE" | C4 | The SERP is mostly bank KFS PDFs plus one Khaleej Times article. Needs C-6 trimming first. | credit-card-management |
| 7 | N7 | How much rent can I afford in Dubai on my salary?: "rent affordability Dubai salary" | C1 | Strong demand, but property portals (Bayut, Dubizzle, Property Finder) dominate. Differentiate with the cheque-count cash-flow angle. | budget-spending-limits |
| 8 | N10 | How to manage multiple credit cards in the UAE: "multiple credit cards UAE" | C4 | Aggregator SERP (policybazaar, paisabazaar). It is the **strongest product fit**: all cards and due dates on one dashboard. | credit-card-management |
| 9 | N8 | School fees saving plan UAE: "save for school fees UAE" | C2 | News-only SERP. Seasonal (term fees in Apr, Aug and Dec). Watch the overlap with the sinking-fund hub; make this a planner with a monthly table. | financial-savings-goals |
| 10 | N11 | Personal loan vs credit card installment UAE | C5 | Aggregator SERP. Commercial-adjacent. | credit-card-management |
| 11 | N9 | Lost your job in the UAE: ILOE, gratuity and a 90-day budget | C3 | The SERP is dominated by government sites and Gulf News, so it is hard. Use the budget angle, not a claim how-to. | financial-savings-goals |
| Backlog | - | Best savings accounts UAE (rates need constant upkeep, YMYL); late payment fee UAE (merge into N5); remittance budget; expense tracking without bank login / spreadsheet vs app (C1, supports the "no bank login" USP); credit card late fee | - | Lower fit, or needs ongoing maintenance | - |

**Not recommended:** a standalone "50/30/20 rule UAE" post (see C-4), and "how to save money in Dubai" (tourist intent dominates the SERP).

---

## 5. Internal-link matrix (existing pages)

Status comes from `crawl-data.json` internal links. The crawl does not separate body links from "Keep reading" blocks.
**27 of 50 planned links are missing.** The biggest gap: **feature pages link to no blog posts at all**, so the hubs never link out to their spokes.

### 5a. Links to ADD (source → target, anchor)

| # | Source | Target | Anchor text | Priority |
|---|---|---|---|---|
| 1 | /blog/how-to-create-a-monthly-budget-uae | /blog/emergency-fund-uae | build an emergency fund in the UAE | Mandatory (pillar to hub) |
| 2 | /blog/how-to-create-a-monthly-budget-uae | /features/expense-reports-analytics | monthly spending reports | Recommended |
| 3 | /blog/budget-aed-10000-salary-dubai | /features/budget-spending-limits | set category spending limits | Mandatory |
| 4 | /blog/budget-aed-10000-salary-dubai | /blog/best-expense-tracker-apps-uae | expense tracker apps that work in AED | Recommended |
| 5 | /blog/best-expense-tracker-apps-uae | /features/expense-tracking | expense tracking without a bank login | Mandatory |
| 6 | /blog/best-expense-tracker-apps-uae | /features/credit-card-management | track every card's balance and due date | Recommended |
| 7 | /blog/best-expense-tracker-apps-uae | /features/bank-account-management | track all your UAE bank accounts | Optional |
| 8 | /blog/best-expense-tracker-apps-uae | /blog/credit-card-statement-cycle-uae | line up card due dates with payday | Optional |
| 9 | /blog/sinking-funds-uae-rent-cheques-school-fees | /blog/best-expense-tracker-apps-uae | apps that track several savings pots (in H2 "How to track several sinking funds") | Recommended |
| 10 | /blog/emergency-fund-uae | /features/bank-account-management | keep the fund in a separate account | Recommended |
| 11 | /blog/credit-card-statement-cycle-uae | /blog/emergency-fund-uae | an emergency fund so the card is not your safety net | Recommended (cross-cluster) |
| 12 | /blog/0-installment-plans-uae | /blog/sinking-funds-uae-rent-cheques-school-fees | save up first with a sinking fund | Optional (cross-cluster) |
| 13 | /blog/tabby-vs-tamara-vs-bank-installments | /features/credit-card-management | see every installment in one place | Mandatory |
| 14 | /blog/tabby-vs-tamara-vs-bank-installments | /blog/sinking-funds-uae-rent-cheques-school-fees | save for big purchases instead of splitting them | Optional |
| 15 | /features/expense-tracking | /blog/best-expense-tracker-apps-uae | compare UAE expense tracker apps | Mandatory |
| 16 | /features/expense-tracking | /blog/how-to-create-a-monthly-budget-uae | how to create a monthly budget in the UAE | Recommended |
| 17 | /features/budget-spending-limits | /blog/how-to-create-a-monthly-budget-uae | step-by-step UAE monthly budget guide | Mandatory |
| 18 | /features/budget-spending-limits | /blog/budget-aed-10000-salary-dubai | sample budget on AED 10,000 | Recommended |
| 19 | /features/expense-reports-analytics | /blog/how-to-create-a-monthly-budget-uae | turn your report into next month's budget | Recommended |
| 20 | /features/expense-reports-analytics | /features/budget-spending-limits | compare spending against your limits | Recommended |
| 21 | /features/financial-savings-goals | /blog/sinking-funds-uae-rent-cheques-school-fees | sinking funds for rent cheques and school fees | Mandatory |
| 22 | /features/financial-savings-goals | /blog/emergency-fund-uae | how big your emergency fund should be | Mandatory |
| 23 | /features/financial-savings-goals | /blog/rent-cheques-dubai | save for fewer rent cheques | Recommended |
| 24 | /features/credit-card-management | /blog/credit-card-statement-cycle-uae | how statement cycles and due dates work | Mandatory |
| 25 | /features/credit-card-management | /blog/0-installment-plans-uae | the real cost of 0% installment plans | Mandatory |
| 26 | /features/credit-card-management | /blog/tabby-vs-tamara-vs-bank-installments | Tabby vs Tamara vs bank installments | Recommended |
| 27 | /features/bank-account-management | /blog/emergency-fund-uae | where to keep your emergency fund | Recommended |
| 28 | /features/bank-account-management | /features/expense-reports-analytics | reports across all your accounts | Optional |

Use a "Guides" block on each feature page for links 15-27. It keeps the product copy clean and gives every hub link in one place.

### 5b. Links already in place (keep; check anchors are descriptive)

Pillar to sinking funds, statement cycle, 0% plans, 10k, and apps. Pillar to `budget-spending-limits`, `expense-tracking`, `credit-card-management`, `bank-account-management` and `financial-savings-goals`. 10k to pillar. Apps to pillar. Sinking funds to pillar, rent cheques and `financial-savings-goals`. Rent cheques to sinking funds and `financial-savings-goals`. Emergency fund to pillar, gratuity and `financial-savings-goals`. Gratuity to emergency fund. Statement cycle to pillar, 0% plans and `credit-card-management`. 0% plans to statement cycle, Tabby and `credit-card-management`. Tabby to 0% plans and `expense-tracking`.

### 5c. "Keep reading" blocks

Every budgeting post shows the same generic trio (10k, rent cheques, gratuity), and every card post shows the same card trio. Replace these with **cluster-topical** related posts:

| Post | Related posts |
|---|---|
| Emergency fund | Gratuity, sinking funds, statement cycle |
| Gratuity | Emergency fund, (N9), 10k |
| Rent cheques | Sinking funds, (N7), 10k |
| Apps | Pillar, 10k, statement cycle |

### 5d. Contextual inlinks before and after section 5a

(Counts are from blog and feature body pages only, excluding nav, `/blog` and category pages.)

| Page | Now | After |
|---|---|---|
| best-expense-tracker-apps-uae | **1** | 4 |
| /features/expense-reports-analytics | **0** | 2 |
| /features/bank-account-management | 1 | 3 |
| /features/expense-tracking | 2 | 3 |
| tabby-vs-tamara-vs-bank-installments | 4 | 5 |
| emergency-fund-uae | 4 | 8 |
| sinking-funds-uae-rent-cheques-school-fees | 6 | 9 |
| credit-card-statement-cycle-uae | 8 | 10 |
| how-to-create-a-monthly-budget-uae | 9 | 12 |
| others | 6-9 | 6-10 |

After section 5a, every existing spoke has at least 3 contextual inlinks, and every spoke links to its hub and its feature page. No orphans remain.

---

## 6. Pre-delivery validation

| Check | Result |
|---|---|
| No two posts share a primary keyword | **Fail today** (C-1: apps post vs expense-tracking feature). Passes after the C-1 fix. C-2 is a secondary-keyword collision only. |
| Every spoke has 3 or more incoming links planned | Pass after section 5a. |
| Every spoke links to its hub, and every hub links to every spoke | Pass for existing pages, except that feature hubs need links 15-27. |
| No orphans | Pass after section 5a (`expense-reports-analytics` is currently 0). |
| Template matches intent | Pass. |
| Word counts | Hubs pass except `0-installment-plans-uae` (2,499). Spokes are over 1,800, which is acceptable for YMYL. |
| 2-5 clusters of 2-4 posts | Pass. 5 clusters. Hubs and existing spokes plus at most 4 new spokes each. Backlog is separate. |
| SERP overlap of 4 or more between cluster peers | **Fail by design.** UAE SERPs are fragmented (1 of 561 pairs scored 4 or more). Clusters are built on topic and journey. Overlap was used to rule out merges and confirm that new spokes don't duplicate existing posts. |

---

## 7. Structured cluster plan (JSON, for cluster-plan.json and audit-data.json)

```json
{
  "site": "fixpenses.com",
  "generated": "2026-12-10",
  "category": "Content Architecture",
  "method": {"serp_source": "US-index proxy with UAE/Dubai modifiers; not google.ae", "keywords": 34, "pairs": 561, "pairs_ge4": 1, "pairs_2_3": 5},
  "pillar": {"url": "/blog/how-to-create-a-monthly-budget-uae", "keyword": "how to create a monthly budget UAE", "words": 2589},
  "product_pillar": "/features",
  "serp_overlap": [
    {"a": "rent cheques Dubai 1 vs 4", "b": "how many cheques for rent in Dubai", "shared": 5},
    {"a": "expense tracker app UAE", "b": "budgeting app Dubai AED", "shared": 3},
    {"a": "how to create a monthly budget UAE", "b": "budget planner Dubai salary", "shared": 2},
    {"a": "how to create a monthly budget UAE", "b": "budgeting app Dubai AED", "shared": 2},
    {"a": "budget planner Dubai salary", "b": "save from salary UAE", "shared": 2},
    {"a": "budget planner Dubai salary", "b": "cost of living Dubai single", "shared": 2},
    {"a": "how to create a monthly budget UAE", "b": "AED 10000 salary Dubai", "shared": 1},
    {"a": "AED 10000 salary Dubai", "b": "AED 15000 salary Dubai family", "shared": 1},
    {"a": "credit card billing cycle UAE", "b": "credit card minimum payment UAE", "shared": 1},
    {"a": "credit card minimum payment UAE", "b": "pay off credit card debt UAE", "shared": 1},
    {"a": "Tabby vs Tamara", "b": "BNPL late fee credit score UAE", "shared": 1},
    {"a": "sinking fund UAE", "b": "emergency fund UAE", "shared": 0},
    {"a": "credit card installment plan UAE", "b": "Tabby vs Tamara", "shared": 0}
  ],
  "clusters": [
    {"id": "C1", "name": "Budget by salary", "hub": "/blog/how-to-create-a-monthly-budget-uae", "feature_hub": "/features/budget-spending-limits",
     "spokes": [
       {"url": "/blog/budget-aed-10000-salary-dubai", "status": "live", "keyword": "AED 10000 salary Dubai", "intent": "informational", "template": "worked-example budget"},
       {"url": "/blog/best-expense-tracker-apps-uae", "status": "live", "keyword": "best expense tracker apps UAE", "intent": "commercial", "template": "listicle"},
       {"id": "N2", "status": "new", "keyword": "AED 15000 salary Dubai", "intent": "informational", "template": "worked-example budget", "words": 1800},
       {"id": "N7", "status": "new", "keyword": "how much rent can I afford Dubai", "intent": "informational", "template": "calculator/table", "words": 1600}]},
    {"id": "C2", "name": "Big annual bills", "hub": "/blog/sinking-funds-uae-rent-cheques-school-fees", "feature_hub": "/features/financial-savings-goals",
     "spokes": [
       {"url": "/blog/rent-cheques-dubai", "status": "live", "keyword": "rent cheques Dubai", "intent": "informational", "template": "comparison"},
       {"id": "N3", "status": "new", "keyword": "Ramadan budget UAE", "intent": "informational", "template": "checklist/planner", "words": 1500, "deadline": "2027-01-15"},
       {"id": "N8", "status": "new", "keyword": "save for school fees UAE", "intent": "informational", "template": "planner", "words": 1500}]},
    {"id": "C3", "name": "Safety net", "hub": "/blog/emergency-fund-uae", "feature_hub": "/features/financial-savings-goals",
     "spokes": [
       {"url": "/blog/gratuity-calculation-uae", "status": "live", "keyword": "gratuity calculation UAE", "intent": "informational", "template": "calculator how-to"},
       {"id": "N9", "status": "new", "keyword": "lost job UAE ILOE budget", "intent": "informational", "template": "how-to", "words": 1600}]},
    {"id": "C4", "name": "Credit cards", "hub": "/blog/credit-card-statement-cycle-uae", "feature_hub": "/features/credit-card-management",
     "spokes": [
       {"id": "N1", "status": "new", "keyword": "pay off credit card debt UAE", "intent": "informational", "template": "how-to", "words": 1800},
       {"id": "N5", "status": "new", "keyword": "credit card minimum payment UAE", "intent": "informational", "template": "explainer", "words": 1400},
       {"id": "N6", "status": "new", "keyword": "AECB credit score UAE", "intent": "informational", "template": "how-to", "words": 1700},
       {"id": "N10", "status": "new", "keyword": "manage multiple credit cards UAE", "intent": "informational", "template": "how-to", "words": 1400}]},
    {"id": "C5", "name": "Installments and BNPL", "hub": "/blog/0-installment-plans-uae", "feature_hub": "/features/credit-card-management",
     "spokes": [
       {"url": "/blog/tabby-vs-tamara-vs-bank-installments", "status": "live", "keyword": "Tabby vs Tamara", "intent": "commercial", "template": "x-vs-y"},
       {"id": "N4", "status": "new", "keyword": "Tabby Tamara late fee credit score UAE", "intent": "informational", "template": "explainer", "words": 1400},
       {"id": "N11", "status": "new", "keyword": "personal loan vs credit card installment UAE", "intent": "commercial", "template": "comparison", "words": 1500}]}
  ],
  "cannibalisation": [
    {"id": "C-1", "pages": ["/blog/best-expense-tracker-apps-uae", "/features/expense-tracking", "/features/budget-spending-limits"], "keyword": "expense tracker app UAE", "severity": "high"},
    {"id": "C-2", "pages": ["/blog/tabby-vs-tamara-vs-bank-installments", "/blog/0-installment-plans-uae"], "keyword": "credit card installment UAE", "severity": "medium"},
    {"id": "C-3", "pages": ["/blog/sinking-funds-uae-rent-cheques-school-fees", "/blog/rent-cheques-dubai", "/blog/how-to-create-a-monthly-budget-uae"], "keyword": "save for rent cheque", "severity": "medium"},
    {"id": "C-4", "pages": ["/blog/how-to-create-a-monthly-budget-uae", "/blog/budget-aed-10000-salary-dubai"], "keyword": "monthly budget / 50-30-20 UAE", "severity": "low-medium"},
    {"id": "C-5", "pages": ["/features/budget-spending-limits", "/features/expense-reports-analytics"], "keyword": "budget reports", "severity": "medium"},
    {"id": "C-6", "pages": ["/blog/credit-card-statement-cycle-uae"], "keyword": "minimum payment / card debt / credit score", "severity": "low (rises when N1/N5/N6 publish)"},
    {"id": "C-7", "pages": ["/blog/category/budgeting", "/blog/how-to-create-a-monthly-budget-uae"], "keyword": "budgeting UAE", "severity": "low"}
  ],
  "opportunities_ranked": ["N1", "N2", "N3", "N4", "N6", "N5", "N7", "N10", "N8", "N11", "N9"],
  "links_to_add": 28,
  "links_existing_checked": 23,
  "audit_findings": [
    {"severity": "high", "title": "Feature pages link to zero blog posts", "detail": "All six feature pages lack hub-to-spoke links; add a Guides block (links 15-27)."},
    {"severity": "high", "title": "Expense tracker keyword cannibalisation", "detail": "C-1"},
    {"severity": "medium", "title": "Weakly linked pages", "detail": "expense-reports-analytics has 0 contextual inlinks; best-expense-tracker-apps-uae has 1; bank-account-management has 1"},
    {"severity": "medium", "title": "Rent cheque saving intent split across 3 pages", "detail": "C-3"},
    {"severity": "medium", "title": "Generic Keep reading blocks", "detail": "Replace with cluster-topical related posts"},
    {"severity": "info", "title": "Drafts folder contains no unpublished topics", "detail": "01-09 all map to live slugs"}
  ]
}
```
