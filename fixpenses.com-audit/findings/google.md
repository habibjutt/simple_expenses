# Google API Field Data - fixpenses.com
Collected 2026-12-10. Tier 2 (PSI, CrUX, GSC, URL Inspection, Sitemaps, GA4 all authorised). GSC property: `sc-domain:fixpenses.com` (data 2026-09-11 to 2026-12-07; GSC data only starts ~Sep 11, so 90 days is the full history). Raw data: `google-data.json`.

## 1. Core Web Vitals
| Source | Result |
|---|---|
| CrUX origin (field) | **No data - insufficient Chrome traffic** (404 on origin and on homepage URL) |
| CrUX History (25 weeks) | **No data - not eligible**, no trend available |
| PSI mobile lab, homepage (Lighthouse) | Perf 100, A11y 100, BP 96, SEO 100; LCP 1.5s, CLS 0.021, TBT 20ms, FCP 1.2s - all Good |

CWV field status: not assessable. Lab data is excellent. Not a ranking problem; revisit once traffic grows.

## 2. Search Console (90 days)
| Clicks | Impressions | CTR | Avg position |
|---|---|---|---|
| 43 | 9,101 | 0.47% | 11.4 |

Monthly: Sep (from 11th) 6 clicks / 724 impr; Oct 21 / 3,679; Nov 14 / 3,311; Dec (1-7) 2 / 1,387. Impressions grew quickly, clicks did not.

Device: Mobile 27 clicks / 5,769 impr / pos 9.7; Desktop 16 / 3,268 / pos 14.2; Tablet 0 / 64.
Country: UAE 33 clicks / 6,021 impr (pos 11.9); Pakistan 7 / 124; India 1 / 228; Egypt 1 / 59; Oman 1 / 37.

### Top pages (by impressions)
| Page | Clicks | Impr | CTR % | Pos |
|---|---|---|---|---|
| /blog/tabby-vs-tamara-vs-bank-installments | 19 | 6,477 | 0.29 | 8.2 |
| /blog/best-expense-tracker-apps-uae | 9 | 1,104 | 0.82 | 18.3 |
| /blog/credit-card-statement-cycle-uae | 0 | 448 | 0 | 8.6 |
| / | 9 | 248 | 3.63 | 24.4 |
| /blog/0-installment-plans-uae | 2 | 186 | 1.08 | 12.2 |
| /features/expense-tracking | 0 | 169 | 0 | 48.4 |
| /blog/emergency-fund-uae | 0 | 166 | 0 | 34.0 |
| /features | 1 | 122 | 0.82 | 23.0 |
| /blog/budget-aed-10000-salary-dubai | 0 | 69 | 0 | 6.1 |
| /blog/how-to-create-a-monthly-budget-uae | 0 | 62 | 0 | 6.2 |
| /pricing | 0 | 42 | 0 | 5.7 |

Also appearing: www.fixpenses.com/ (16 impr, 3 clicks), www.fixpenses.com/features, /features/credit-cards, /features/bank-accounts (legacy URLs).

### Top queries (by impressions)
| Query | Clicks | Impr | Pos |
|---|---|---|---|
| expense tracking uae | 0 | 657 | 19.5 |
| tabby vs tamara | 1 | 173 | 8.9 |
| does tamara have card like tabby | 0 | 141 | 9.2 |
| tamara vs tabby | 2 | 120 | 8.9 |
| tabby vs tamara which is better | 0 | 119 | 8.4 |
| tabby or tamara which is better | 1 | 115 | 9.7 |
| which is better tabby or tamara | 0 | 73 | 10.1 |
| money management uae | 0 | 52 | 67.9 |

### Striking distance (position 5-20)
167 queries sit at positions 5-20 (of 330 total). Biggest: "expense tracking uae" (657 impr, pos 19.5), and a cluster of ~20 Tabby/Tamara variants at pos 8-10 (each 30-170 impr, near-zero clicks). Full list in google-data.json (gsc.query).

### Low-CTR pages with impressions
Tabby-vs-Tamara post 6,477 impr at pos 8.2 gets 0.29% CTR (expect ~2-3%); credit-card-statement-cycle 448 impr / 0 clicks at pos 8.6; /pricing pos 5.7 and budget posts pos 6 with 0 clicks (low volume).

### Sitemap
https://fixpenses.com/sitemap.xml: 28 URLs submitted, 0 errors, 0 warnings, last submitted 2026-09-24.

## 3. URL Inspection
| URL | Status | Coverage | Last crawl | Google canonical |
|---|---|---|---|---|
| / | PASS | Submitted and indexed | 2026-12-06 | self |
| /pricing | PASS | Submitted and indexed | 2026-11-22 | self |
| /features/expense-tracking | PASS | Submitted and indexed | 2026-09-24 | self |
| **/blog** | **NEUTRAL** | **URL is unknown to Google** | never | n/a |
| /blog/budget-aed-10000-salary-dubai | PASS | Indexed | 2026-11-27 | self |
| /blog/rent-cheques-dubai | PASS | Indexed | 2026-11-21 | self |
| /blog/gratuity-calculation-uae | PASS | Indexed | 2026-11-14 | self |
| /blog/emergency-fund-uae | PASS | Indexed | 2026-12-02 | self |
| /blog/sinking-funds-uae-rent-cheques-school-fees | PASS | Indexed | 2026-11-26 | self |
| /blog/how-to-create-a-monthly-budget-uae | PASS | Indexed | 2026-11-29 | self |
| /blog/best-expense-tracker-apps-uae | PASS | Indexed | 2026-11-14 | self |
| /blog/credit-card-statement-cycle-uae | PASS | Indexed | 2026-11-27 | self |
| /blog/tabby-vs-tamara-vs-bank-installments | PASS | Indexed | 2026-12-02 | self |
| /blog/0-installment-plans-uae | PASS | Indexed | 2026-12-02 | self |

Indexed: 13 of 14 inspected. No canonical mismatches. Nothing was submitted to the Indexing API.

## 4. GA4
Configured property 527750473 is accessible but **does not appear to be fixpenses**: its organic landing pages are /resources/blog/how-ai-analyzes-sales-calls, /platform/call-center-qa, etc. (a different site). Only 33 organic sessions in 90 days, none on fixpenses paths. GA4 results are therefore not usable for this audit; raw output kept in google-data.json for reference. Need the correct fixpenses GA4 property ID (or access granted to the service account).

## Findings
| # | Severity | Finding | Evidence | Fix |
|---|---|---|---|---|
| 1 | High | /blog hub unknown to Google | URL Inspection: "URL is unknown to Google", never crawled, though it is in the crawl/internal links | Confirm it is in sitemap.xml (28 URLs submitted), check it returns 200 and is not noindex/redirected, then request indexing in Search Console UI. It is the hub for all 10 posts. |
| 2 | High | Very low CTR on the best-ranking page | Tabby vs Tamara: 6,477 impr, pos 8.2, 0.29% CTR; whole site 0.47% | Rewrite title/meta to match the "tabby vs tamara which is better" intent (verdict, year, comparison table); add FAQ/comparison schema; push into top 5. |
| 3 | High | Striking-distance queries | 167 queries at pos 5-20; "expense tracking uae" 657 impr at pos 19.5 | Target that query on the homepage / features/expense-tracking (currently pos 48) and best-expense-tracker-apps-uae; add internal links with that anchor. |
| 4 | Medium | Traffic is thin and concentrated | 43 clicks; one URL gives 19 clicks / 71% of impressions | Expand Tabby/Tamara cluster (e.g. Tamara card guide), build more links to money pages. |
| 5 | Medium | Product pages barely visible | /features/expense-tracking pos 48, 169 impr, 0 clicks; /pricing 42 impr | Strengthen on-page content and link from top blog posts. |
| 6 | Medium | www and legacy URLs in Google | www.fixpenses.com/, /features/credit-cards, /features/bank-accounts get impressions | Verify 301s to canonical non-www and current feature URLs; check no duplicates in the index. |
| 7 | Medium | GA4 property misconfigured | Property 527750473 reports another site's pages | Provide the correct fixpenses GA4 property ID and grant access. |
| 8 | Low | No CrUX data | Origin and URL not eligible | Expected at this traffic; lab CWV is Good (LCP 1.5s, CLS 0.02). Re-check later. |
| 9 | Low | Sitemap stale | Last submitted 2026-09-24 | Resubmit after content changes (posts are crawled fine regardless). |

Data freshness: GSC has a 2-3 day lag (ends 2026-12-07); CrUX is a 28-day rolling window; GA4 1 day lag.
