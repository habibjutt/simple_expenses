# Full SEO Audit: fixpenses.com

**Date:** 2026-12-10 · **Scope:** 30 public URLs crawled (28 in sitemap), plus Google Search Console, PageSpeed Insights, URL Inspection and live SERPs
**Business type:** B2C SaaS, personal-finance / expense-tracking web app for UAE residents (AED). YMYL (finance) content.
**Previous audit:** 59/100 (earlier version of this folder in git history)

## Executive summary

### SEO Health Score: **74 / 100** (up from 59)

| Category | Weight | Score | Change | Detail |
|---|---|---|---|---|
| Technical SEO | 22% | 82 | +12 | [findings/technical.md](findings/technical.md), [sitemap.md](findings/sitemap.md) (88) |
| Content Quality | 23% | 66 | +6 | [findings/content.md](findings/content.md) |
| On-Page SEO | 20% | 74 | +9 | [findings/onpage.md](findings/onpage.md) |
| Schema / Structured Data | 10% | 66 | +41 | [findings/schema.md](findings/schema.md) |
| Performance (CWV) | 10% | 93 | +33 | [findings/performance.md](findings/performance.md). Lab data only; no CrUX field data |
| AI Search Readiness | 10% | 63 | +3 | [findings/geo.md](findings/geo.md) |
| Images | 5% | 78 | +23 | [findings/images.md](findings/images.md) |

These scores do not count toward the total:
- **Search Experience (SXO) gap:** 58 ([sxo.md](findings/sxo.md))
- **Visual/mobile:** 84 ([visual.md](findings/visual.md))
- **Backlinks:** insufficient data ([backlinks.md](findings/backlinks.md))
- **Topic clusters:** [cluster.md](findings/cluster.md)
- **Google field data:** [google.md](findings/google.md)

**What this means:** the technical foundation is solid. The site is server-rendered, fast, indexable and has clean canonicals and security headers. Rankings are limited by trust and authority (thin author identity on finance content, almost no off-site presence or backlinks), weak internal linking to commercial pages, and pages that don't match the intent behind their queries (the gratuity post has no calculator). The site already earns impressions: 9,101 in 90 days at an average position of 11.4. It converts very few of them: 43 clicks, a 0.47% CTR.

### Search performance snapshot (Search Console, 2026-09-11 to 12-07)
- 43 clicks · 9,101 impressions · 0.47% CTR · avg position 11.4. UAE accounts for 77% of clicks and 66% of impressions. Mobile accounts for 63% of clicks.
- Impressions grew from 724 (part of Sept) to about 3,300–3,700 a month, but clicks stayed flat.
- 71% of impressions come from one page: `/blog/tabby-vs-tamara-vs-bank-installments` (6,477 impressions, position 8.2, CTR 0.29%).
- 167 of 330 queries are in striking distance (positions 5–20).
- 13 of 14 inspected URLs are indexed. **`/blog` is "URL is unknown to Google".**

### Top 5 issues
1. **The author of finance content is just "Habib".** There is no author page, credentials, reviewer or link to the founder on /about. Posts carry no disclaimers either, and this is YMYL content. *(Content, Schema, GEO: High)*
2. **Commercial pages are poorly linked.** `/pricing` has 2 internal links pointing to it and isn't in the nav. `/features/expense-reports-analytics` has 1. Feature pages link to no blog posts. *(On-page, Technical, Cluster: High)*
3. **Pages don't match search intent.** About half of the "gratuity calculation uae" SERP is calculators, but the post has none. The "expense tracker app uae" SERP is dominated by App Store listings. *(SXO: Critical)*
4. **The best-performing page has very low CTR.** Tabby vs Tamara is at position 8.2 but gets 0.29% CTR from 6,477 impressions. Its title doesn't match the dominant "which is better" queries. *(Google: High)*
5. **Almost no brand presence off the site.** Google reads "fixpenses" as "fixed expenses". There are no review-site, Wikipedia or YouTube mentions, `sameAs` lists only LinkedIn, and the domain isn't in the Common Crawl link graph. *(GEO, SXO, Backlinks: High)*

### Top 5 quick wins
1. Add **Pricing** to the header nav and footer, plus a footer "Features" column linking all six feature pages. *(~1 hour)*
2. Rewrite the Tabby vs Tamara title and description to match "which is better" queries. *(~15 min)*
3. Request indexing for `/blog` in Search Console URL Inspection. *(~2 min)*
4. Repoint the `/features` card that links to `/categories`. That route is robots-blocked and redirects to `/login`. *(~10 min)*
5. Fix the mobile-app copy conflict. The visible copy says the apps are "available" while the FAQ and schema say "coming soon". *(~15 min)*

---

## Technical SEO: 82
**Works:** HTTPS with HSTS preload, CSP, X-Frame-Options and nosniff. http→https and www→apex 308 redirects. Trailing slashes 308 to the slashless URL. Every page is self-canonical. Fully server-rendered (Next.js prerender, Vercel cache HIT). Real 404 status (no soft-404s). robots.txt and the sitemap agree. Legacy `/features/credit-cards` and `/features/bank-accounts` 301/308 to the new URLs.

| Severity | Finding | Fix |
|---|---|---|
| Medium | `/features` links to `/categories`, which is disallowed in robots.txt and 307s to `/login` | Link to a public page instead |
| Medium | Thin internal linking to `/pricing` (2 inlinks), `/features/expense-reports-analytics` (1), `/features/bank-account-management` (2) | Add them to the nav and footer, plus contextual links from posts |
| Low | The 404 page outputs two conflicting robots metas (`noindex` and `index, follow`) and a bare "Fixpenses" title | Render one `noindex` and a "Page not found" title |
| Low | `http://www.` takes 2 redirect hops | Redirect straight to `https://fixpenses.com` |
| Low | CSP allows `'unsafe-inline'` scripts | Move to nonces when practical |
| Info | No IndexNow | Add a key file and ping when posts are published (Bing/Yandex) |
| Info | Legacy URLs and `www` still show impressions in GSC | Redirects are already correct, so no action is needed |

*Correction to technical.md:* it says the sitemap lastmods are all one deploy timestamp. A direct check shows the 13 blog lastmods are real and vary (Sept to Nov 2026), and static pages leave lastmod out. See sitemap.md.

## Content quality: 66
**Works:** the core facts are accurate (gratuity rules, ILOE, the voluntary end-of-service scheme, VAT and corporate-tax thresholds, bounced cheques). The worked AED budgets add up exactly. Readability is around grade 5–7. Primary sources are cited (UAE labour law, u.ae, AECB, bank fee sheets). Posts run 2,250–2,700 words and each has a table of contents, FAQs and tables.

| Severity | Finding | Fix |
|---|---|---|
| High | Every post is bylined only "Habib", with no author page, bio or credentials | Author page, full-name byline, Person schema linked to the founder |
| High | No expert review on gratuity, tenancy and tax content | "Reviewed by [lawyer/accountant]" with a review date and `reviewedBy` |
| High | No "not financial advice" disclaimer and no commercial-interest disclosure on posts | Standard disclaimer box on every post |
| High | Uneven sourcing: the rent-cheques post cites "Recent reporting" and "Fee tables published in 2026" with no links | Link a primary source for every figure |
| Medium | Maths slips: gratuity Example 4 rounding; Tabby post says AED 1,250 in one place and 1,500 in another; a credit-score FAQ contradicts the post's own advice | Correct each one (details in content.md) |
| Medium | The 0% installment and Tabby/Tamara posts overlap heavily (similarity 0.60) | Give each a distinct angle and cross-link them (see cluster.md) |
| Medium | The best-apps listicle leaves out Monee.ae, Crunch and Pocket Clear, which rank in the UAE SERP | Add them for completeness and credibility |

## On-page SEO: 74
**Works:** every page has one H1 and a unique title and description. Blog titles and H1s match their queries, with question-style H2s. OG and Twitter cards are sitewide, and posts have their own OG images.

| Severity | Finding | Fix |
|---|---|---|
| High | `/pricing` is missing from the nav and footer | Add it |
| High | 8 of 10 posts link to only one feature page, and feature pages link to no posts | Use the internal-link matrix in cluster.md |
| Medium | Three titles over 60 characters (gratuity 78, rent cheques 71, monthly budget 66) | Shorter rewrites are in onpage.md |
| Medium | Home H1 "Know what's due. Track every dirham." has no keyword | Add "expense tracker / personal finance app for the UAE" |
| Low | Category pages: generic descriptions (47–63 chars), one-word H1s, "Credit Cards Guides" grammar | Write descriptions and intros |
| Low | `/pricing` description is 181 characters | Trim to 155 or fewer |
| Low | Non-blog pages share `og-default.png` | Per-page OG images for home, pricing and features |

## Schema and structured data: 66
**Works:** JSON-LD is server-rendered and valid. Organization and WebSite are linked by `@id`. There's BreadcrumbList on features and posts, Article on posts, SoftwareApplication with Offers matching the visible prices, and the FAQ markup matches the visible FAQ.

| Severity | Finding | Fix |
|---|---|---|
| High | Article `author` is `{"@type":"Person","name":"Habib"}` with no url or `@id`, and it falls back to a Person named "Fixpenses" (`apps/web/app/blog/[slug]/page.tsx:78`) | Founder Person with `@id` and `url`, referenced from each Article |
| Medium | SoftwareApplication has no `@id`, uses the logo as its image, and leaves out the yearly prices (AED 99/299), the trial and availability | Corrected block is in schema.md. Don't add aggregateRating without real reviews |
| Medium | Copy conflict: the visible text says the iOS/Android apps are available, but the FAQ and schema say "coming soon" | Make them consistent with reality |
| Low | Article has no `@id` or `isPartOf`, and `dateModified` is 3 ms after `datePublished` | Track real update dates |
| Low | No CollectionPage (`/blog`), AboutPage or ContactPage | Ready-to-use JSON-LD is in schema.md |
| Info | Google retired FAQ rich results for all sites (May 2026) | Keeping the markup is harmless, but don't expand it |

## Performance: 93 (lab)
**Works:** mobile LCP 1.2–2.1 s, desktop 0.3–0.6 s. CLS 0–0.044. FCP 0.8–1.2 s. The homepage scores Lighthouse 100/100/96/100. Nothing is render-blocking, and the hero is a preloaded WebP.
**No CrUX field data** (not enough Chrome traffic), so the score is based on lab data only.

| Severity | Finding | Fix |
|---|---|---|
| Medium | About 124 KiB of unused JS on every page (151 KiB on `/blog`) across 15–17 chunks | Code-split client components and load GTM `afterInteractive`/`lazyOnload` |
| Low | 2–3 long tasks per page; TBT up to 210 ms (`/blog` mobile), 200 ms (`/pricing` desktop) | Defer non-critical hydration |
| Low | `/blog` is 963 KiB, compared with about 630 KiB for other pages | Use `next/image` for covers (see Images) |

## Images: 78
**Works:** no missing `alt` attributes. Decorative images use `alt=""`. The hero is a WebP with srcset. Below-the-fold images lazy-load, and an `aspect-ratio` prevents layout shift.

| Severity | Finding | Fix |
|---|---|---|
| Medium | Blog covers are plain `<img>` JPEGs (54–58 KB). Through `/_next/image` they come out as 22 KB WebP, about 60% smaller | Switch to `next/image` with width/height and `sizes` |
| Low | The post hero image isn't prioritised | `priority` / `fetchpriority="high"` |
| Low | Alt text repeats the H1 word for word | Describe what the image shows |
| Low | `og-default.png` is 92 KB | Re-export under 60 KB |

## AI search readiness: 63
**Works:** all 13 AI crawler user-agents tested received a 200 with the full content, and robots.txt allows all of them. Posts have tables, FAQs, contents lists and primary-source citations. `llms.txt` exists.

| Severity | Finding | Fix |
|---|---|---|
| High | Almost no off-site brand presence: no Wikipedia, Trustpilot (404) or YouTube results; `sameAs` lists only LinkedIn | Claim profiles (Trustpilot, Product Hunt, app stores, X, Instagram, YouTube) and add them to `sameAs`. Check Reddit by hand |
| High | Author entity is weak (see Content) | Same fix as Content |
| Medium | Cost posts open with disclaimers, and the verdict comes mid-article | Put a 2–3 sentence answer under the H1 and a 130–170-word answer block per section |
| Medium | The credit-card feature page says Fixpenses "pulls every card", which contradicts the "no bank login" pitch | Fix the wording |
| Medium | No calculators, charts or video. The homepage never states "Fixpenses is…" | Add a definitional sentence and interactive tools |
| Low | `llms.txt` lists 1 of 10 posts | Generate it from the post list |

## Search experience (SXO): gap score 58
| Page | Query | Ranking page type | Mismatch |
|---|---|---|---|
| /blog/gratuity-calculation-uae | gratuity calculation uae | Calculators (about half the results) | **Critical:** add a calculator above the fold |
| / | expense tracker app uae | App Store listings (about 65%) | **Critical:** depends on publishing the mobile apps (Expo app in `apps/mobile`) |
| (brand) | fixpenses, fixpenses pricing | Google rewrites to "fixed expenses" | **High:** build brand entity signals |
| /features/budget-spending-limits | budget app uae | Roundup articles | **High:** let a listicle target this query |
| /blog/best-expense-tracker-apps-uae | best expense tracker app uae | Listicles | Medium: add the missing competitors |
| /blog/tabby-vs-tamara-vs-bank-installments | tabby vs tamara | Mostly merchant-focused | Medium: room for a shopper-focused angle (already ranking) |

The SERPs came from a US index with UAE modifiers, so check them against google.ae.

## Topic clusters
There are five hubs, each feeding a feature page: budgeting by salary (pillar: monthly-budget post), big annual bills (sinking funds), safety net (emergency fund), credit cards (statement cycle) and installments (0% plans). **27 of the 50 planned internal links are missing.**

Content cannibalisation, where pages compete for the same query:
- **High:** best-apps post vs `/features/expense-tracking` for "expense tracker app".
- **Medium:** Tabby post vs "credit card installment".
- **Medium:** three pages answer "save for rent cheque".
- **Medium:** spending-limits vs reports feature pages for "budget".

Top new posts:
1. Pay off credit card debt UAE
2. AED 15,000 family budget
3. **Ramadan/Eid budget (publish by mid-January)**
4. Tabby/Tamara late fees and AECB
5. AECB credit score

## Visual and mobile: 84
**Works:** no horizontal overflow; H1 and CTA above the fold; CLS about 0; no intrusive interstitials; the mobile menu works. Screenshots are in `screenshots/`.
Issues:
- Tap targets under 44 px: announcement link (17 px), footer links, blog chips (36 px), inline links.
- `/pricing` on mobile has no CTA above the fold.
- Some text is 10–12 px.

## Backlinks: insufficient data
The domain isn't in the Common Crawl Jan–Mar 2026 web graph, and there are no Moz or Bing keys, so no link metrics are available. See backlinks.md for outreach targets: app directories, UAE finance media, expat communities and "best apps UAE" roundups.

## Data gaps and limitations
- **GA4:** the configured property (527750473) belongs to a different site, so there's no organic traffic data from Analytics. Provide the Fixpenses GA4 property ID to fix this.
- **DataForSEO:** the account is paused ("unusual activity", HTTP 402), so there's no ranked-keyword, competitor or LLM-mention data.
- **CrUX:** there isn't enough traffic for field Core Web Vitals.
- **Backlinks:** see above.
- **SERPs:** read from a US index.
