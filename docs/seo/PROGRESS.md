# SEO work log: fixpenses.com

Running record of SEO work, so any session (human or Claude) can pick up where the last one stopped.
**Update this file whenever SEO work is done, decided or deferred.** Newest entries first in the log.

- Full audit (2026-12-10): `fixpenses.com-audit/FULL-AUDIT-REPORT.md`. Score **74/100** (previous 59). **The audit folder is gitignored** (team decision, commit 726fb23), so it exists only on the machine where the audit ran. Re-run `/claude-seo:seo-audit` if it's missing.
- Prioritised plan: [`fixpenses.com-audit/ACTION-PLAN.md`](../../fixpenses.com-audit/ACTION-PLAN.md)
- Per-area findings: `fixpenses.com-audit/findings/*.md`. The calculator research is in `findings/calculators.md`. The local copies were deleted when the folder was untracked; recover any of them from git history, e.g. `git show a94882e:fixpenses.com-audit/findings/calculators.md`.

## Things to know before changing anything

- **Blog posts and categories live in the production database** (Neon Postgres, tables `blog_post`, `blog_category`), not in the repo. The local `apps/web/.env` points at that same production database. Writing to it changes live data, so get the owner's OK first. Use one transaction with exact-match `replace()` and a guard that aborts if the expected text is missing. `blog_post.metaTitle` / `metaDescription` override the title and excerpt; the layout appends ` | Fixpenses`, so keep `metaTitle` ≤ 48 characters.
- **Live blog pages are statically cached on Vercel.** Direct DB edits appear only after a redeploy, or after the post is saved in the admin blog editor (which calls `revalidatePath`).
- **Public marketing nav and footer:** `apps/web/components/LandingNav.tsx`, `LandingFooter.tsx`. `components/Header.tsx` is the logged-in app header, not the marketing one.
- **Mobile-app wording** is driven by `apps/web/lib/launch.ts` (`LAUNCH_STATE`). Don't hardcode app availability anywhere else.
- **Sitemap:** `apps/web/app/sitemap.ts`. Static routes are listed by hand, so add new public pages there.
- **Next.js 16:** read `node_modules/next/dist/docs/` before using unfamiliar APIs (see `apps/web/AGENTS.md`).
- **Tooling:** the claude-seo plugin, with Google APIs (GSC, PSI, CrUX) working. **GA4 is misconfigured:** property 527750473 belongs to another site. **DataForSEO** is paused (HTTP 402). **Ahrefs** (Lite plan) works via MCP; watch the unit budget.

## Calculator conventions

| Piece | Location |
|---|---|
| Pure calculation logic (no imports, unit-checkable) | `apps/web/lib/calculators/<name>.ts` |
| Interactive client component (`variant="full" \| "compact"`) | `apps/web/components/calculators/<Name>Calculator.tsx` |
| Page (server-rendered explanation, formula, examples, FAQ, sources, "rules last checked" date) | `apps/web/app/calculators/<slug>/page.tsx` |
| Embed in a blog post | Add the slug to `POST_WIDGETS` in `apps/web/app/blog/[slug]/post-widgets.tsx` |
| Check script | `docs/seo/checks/<name>.check.mts` (run with `node`) |

Also, for each calculator:
- Add it to `CALCULATORS` in `apps/web/lib/calculators/registry.ts`. The `/calculators` hub and the sitemap read from that list, so no separate sitemap or footer edit is needed (the footer and header link to the hub).
- Use `WebApplication` + `BreadcrumbList` JSON-LD. Don't add FAQPage (Google retired FAQ rich results in May 2026).
- Shareable inputs go in the URL query; the canonical stays the clean URL.
- Never export plain values from a `"use client"` file for use in server components. Put shared constants in `lib/calculators/*`.
- Featured image: add an entry to the `calculators` map in `apps/web/scripts/content/make-blog-images.js` (same template as blog images; example figures must match the calculator logic), run `node scripts/content/make-blog-images.js <slug>` from `apps/web`, and set `image` in the registry. The page uses it in `CalculatorHeader` (desktop only, so the calculator stays first on phones), as `og:image`/`twitter:image`, and in the `WebApplication` schema; the hub card shows it too.
- Use the shared `components/calculators/CalculatorHeader.tsx` for the page hero.
- Breadcrumbs (visible and JSON-LD) are Home / Calculators / <calculator>.
- Cross-link related calculators in the page body.

## Status

### Phase 1 quick wins (merged to `main` as PR #122 on 2026-12-10)
| Item | Status |
|---|---|
| Header nav: Features/Pricing pointed to `/#features`, `/#pricing` anchors; now `/features`, `/pricing` | Done (code) |
| Footer: Pricing → `/pricing`; new "Features" column (all 6 feature pages) | Done (code) |
| `/features` "Custom Categories" card linked to robots-blocked `/categories`; now `/features/expense-tracking` | Done (code) |
| Pricing-board app sentence hardcoded "available"; now follows `LAUNCH_STATE` | Done (code) |
| Credit-card feature page "pulls every card" → no-bank-login wording | Done (code) |
| 404: conflicting robots metas + bare title → `noindex` + "Page not found" | Done (code) |
| `/pricing` meta description 181 → 148 chars | Done (code) |
| Category page title grammar ("Credit Cards: Guides for UAE Residents") + fallback description | Done (code) |
| Blog `metaTitle`/`metaDescription` (Tabby, gratuity, rent cheques, monthly budget) + content fixes (Tabby AED 1,250; gratuity Ex. 4 rounding; budget "over a third"; credit-card FAQ on AECB) + both category descriptions | **Done in production DB 2026-12-10** (live after next deploy) |
| Request indexing for `https://fixpenses.com/blog` in GSC | **Owner to do** (GSC UI) |

### Calculators (see `fixpenses.com-audit/findings/calculators.md`)
| # | Calculator | Status |
|---|---|---|
| 1 | UAE gratuity: `/calculators/gratuity-uae` + compact embed in `/blog/gratuity-calculation-uae` | **Built 2026-12-10**, merged to `main` in PR #122. Check script passes. Needs a lawyer review of the rules before or soon after launch |
| 2 | Dubai rent increase (RERA): `/calculators/dubai-rent-increase` + compact embed in `/blog/rent-cheques-dubai` | **Live 2026-12-10** (commit 6e8aca0). Check script passes (17 cases) |
| — | `/calculators` hub + "Calculators" in header nav and footer | **Live 2026-12-10** (commit 6e8aca0) |
| 3a | UAE leave salary: `/calculators/leave-salary-uae` (leave pay on full wage, unused-leave cash on basic, balance helper) | **Live 2026-12-10** (commit 785e9cd). Check script passes (21 cases). No blog embed (no matching post yet) |
| 3b | UAE overtime: `/calculators/overtime-uae` (+25% normal, +50% 10pm–4am and rest day, on basic salary) | **Live 2026-12-10** (commit b859be4). Check script passes (12 cases) |
| 3c | Final settlement: `/calculators/final-settlement-uae` (unpaid salary + gratuity + unused leave + notice pay in lieu − deductions, 14-day payment date) | **Live 2026-12-11** (commit 77df9c8). Check script passes (18 cases) |
| 4 | Tabby/BNPL true-cost widget in the Tabby post | Planned |
| 5 | Zakat: `/calculators/zakat-uae` (gold 85 g / silver 595 g nisab, gold by karat, debts due deducted, 2.5%) | **Live 2026-12-10** (commit 67231ef). Check script passes (15 cases). Ramadan budget post still planned |
| 6 | DBR → EMI; VAT; ILOE | Planned |
| 7 | Other post widgets (rent cheques, credit card cycle, 0% plans, emergency fund, sinking funds, budget builder) | Planned |

### Open questions / pending approvals
- Correct GA4 property ID for fixpenses.com (needed to measure calculator use and signups).
- Mobile apps: still `coming-soon` in `launch.ts`.

## Log
- **2026-12-11.** Built the UAE final settlement calculator (logic `lib/calculators/final-settlement.ts`, component, page, featured image `final-settlement-uae`, registry entry placed second after gratuity, so the hub shows 6 cards). Rules checked on u.ae "Terminating employment contracts" (Article 43: notice 30–90 days, in writing; paid on the last full wage; the side that skips notice pays the other "even if no harm was caused"; one unpaid job-search day a week when the employer terminates) and u.ae "End of service benefits" (all wages, entitlements and gratuity due within 14 days of the contract ending; employer may deduct amounts the worker owes). Salary days and notice use basic + allowances; gratuity and leave cash use basic only. `final-settlement.ts` stays import-free: the component runs `calculateGratuity` and passes the amount in, and the check script composes both modules. The "use N days" shortcut caps the final month at 30 days on the ÷30 method. Cross-linked from the gratuity and leave salary pages. URL params are shared like gratuity (`basic, allow, from, to, unpaid, leave, sdays, notice, ndays, other, deduct, rate`). Verified with Playwright: all three worked examples match (19,100 / 28,100 / owes 2,666.67), leave-balance helper (16 earned − 4 = 12), hub card, sitemap, cross-links, image hidden on mobile, no console errors. Titles use "2026"; refresh calculator titles to 2027 in January. Pushed in 77df9c8; production verified (page, canonical, og:image, WebApplication, image 200, hub card, sitemap, link from gratuity). Owner to do: request indexing in GSC.
- **2026-12-10.** Built the UAE zakat calculator (logic, component, page, featured image `zakat-uae`, registry). Rules from UAE Awqaf as quoted in the Khaleej Times zakat guide: nisab = 85 g pure gold (Awqaf's basis for cash and trade assets) or 595 g silver; 2.5% after a full lunar year (hawl); bank accounts, shares/funds and trade goods included; home excluded; some debts deductible. Authority's full name per Federal Law No. 2 of 2024. User enters today's gold/silver price (no live feed). Choices where scholars differ (gold vs silver nisab, worn jewellery, which debts) are left to the user and explained on the page. **Inputs are not synced to the URL on purpose** (wealth is more private than salary). Full variant only (no matching post yet). Hub back to 3 columns (5 cards). Verified with Playwright: all three worked examples match (1,125 / 875 / 0 vs 500), price-missing errors, no console errors. Pushed in 67231ef; production verified (page, canonical, image, hub card, sitemap). Owner to do: request indexing in GSC. Owner may want an Islamic finance scholar to review the page, as with the gratuity lawyer review.
- **2026-12-10.** Built the UAE overtime calculator (logic, component, page with `CalculatorHeader`, featured image `overtime-uae`, registry entry so hub and sitemap pick it up). Rules from the u.ae "Working hours and overtime" page (updated 12 Aug 2026) and the DDA law summary: hourly pay is based on basic salary; overtime +25%; 10pm–4am +50% (not for shift workers); rest day = substitute day or +50%; max 2 overtime hours a day; 144 hours per 3 weeks; Ramadan hours 2 shorter a day. Hourly rate = basic ÷ 30 (or ×12÷365) ÷ normal daily hours (8, editable). Hub grid back to 2 columns (4 cards). Leave salary page links to it. Verified with Playwright: shared URL (AED 1,150 for 20/6/8 hours on 6,000 basic), ÷365 and 9-hour day (AED 1,008.22), hub, no console errors. Pushed in b859be4; production verified (page, canonical, image, hub card, sitemap, link from leave salary). Owner to do: request indexing in GSC. Next up: zakat (must be live by mid-January for Ramadan 2027).
- **2026-12-10.** Owner asked for featured images on every calculator. Added the three calculators to `scripts/content/make-blog-images.js` (output `public/images/calculators/*.jpg`, blog template). New shared `CalculatorHeader` (image beside the intro on desktop, hidden below `lg` so the calculator stays first on phones). Images also used for each page's Open Graph/Twitter image, `WebApplication.image`, and the `/calculators` hub cards (now 3 columns). Verified with Playwright: images load on all pages, OG tags point at them, no console errors. Pushed in 50d64d7; production verified (images 200, og:image on all three pages, hub cards).
- **2026-12-10.** Pushed the leave salary calculator (785e9cd, rebased onto the team's PR #123 store-readiness merge). Production verified: page 200 with the right title, canonical and WebApplication schema; listed on the hub; linked from the gratuity page; in the sitemap. Owner to do: request indexing for `/calculators/leave-salary-uae` in GSC.
- **2026-12-10.** Built the UAE leave salary calculator (logic, component, page, registry entry, so the hub and sitemap pick it up) and cross-linked it from the gratuity page's settlement section. Rules checked against the official u.ae "Types of leaves" page and the DDA summary of Decree-Law 33/2021: 2 days per month of service for >6 months to <1 year; 30 days a year after; part last year pro rata; leave fully paid (calculator uses basic + allowances, and the page notes some employers pay basic + housing); unused leave paid on basic salary "regardless of its duration"; carry-over only with employer consent; employer can't block accrued leave for more than 2 consecutive years. "Exactly 6 months" counts as no entitlement ("exceeds six months"). Picked this over the Tabby widget (research doc order) because it has standalone search volume and strengthens the gratuity page. Verified with Playwright: shared URL, ÷365 switch, balance helper, hub, no console errors.
- **2026-12-10.** Pushed the rent increase calculator and hub to `main` (6e8aca0). Production verified: `/calculators`, `/calculators/dubai-rent-increase` (right title and canonical), the `/blog/rent-cheques-dubai` embed, all three URLs in the sitemap, "Calculators" in the nav. Owner to do: request indexing for `/calculators` and `/calculators/dubai-rent-increase` in GSC.
- **2026-12-10.** Built the Dubai rent increase calculator, the `/calculators` hub (`lib/calculators/registry.ts`, ItemList + breadcrumb JSON-LD), the "Calculators" header-nav link, and the footer link to the hub (replaces the single gratuity link). The sitemap now reads from the registry. The gratuity page gained a Calculators breadcrumb level and a cross-link. Rules used: Decree 43/2013 bands (≤10% gap → 0%, ≤20% → 5%, ≤30% → 10%, ≤40% → 15%, >40% → 20%; exactly 10% = no increase, following the DLD table, with a caveat on the page because some news sites say "less than 10%"), 90-day written notice (Law 26/2007 as amended), Smart Rental Index since January 2025 (changes how the average is set, not the bands). Dubai only; Abu Dhabi rules were not stated because the sources disagreed. Checked with Playwright (Chrome extension was not connected): shared URL, live recalculation, blog embed, hub, no console errors.
- **2026-12-10.** Production deploy verified on fixpenses.com: `/calculators/gratuity-uae` returns 200 with the right title, canonical and WebApplication schema; the blog embed renders; the nav and footer link to `/pricing`, `/features` and the calculator; the calculator is in the sitemap; the 404 page returns 404. Owner to do: request indexing for `/blog` and `/calculators/gratuity-uae` in GSC.
- **2026-12-10.** Habib merged `seo/phase-1-quick-wins` into `main` as PR #122. Production deploy triggered. The team also gitignored `fixpenses.com-audit/`. From now on, commit SEO work directly on `main` (owner's request).
- **2026-12-10.** Vercel preview of `seo/phase-1-quick-wins` built successfully: https://simple-expenses-3cj3l3sxq-habibjutts-projects.vercel.app (behind Vercel login). Waiting on the owner to merge into `main` (deploys to production). Owner wants future work committed directly on `main`.
- **2026-12-10.** Committed (audit docs + code) and pushed branch `seo/phase-1-quick-wins` to GitHub. The repo is **public**, so raw data dumps (`findings/google-data.json`, `crawl-data.json`, `homepage-render.json`) were deliberately left uncommitted. Next: open a PR and merge to deploy; the production DB edits go live with that deploy.
- **2026-12-10.** With owner approval, updated the gratuity post FAQ "Is there an official calculator…" in the production DB to link to `/calculators/gratuity-uae` (guarded transaction, `updatedAt` bumped). Live after the next deploy. Original text: "…There are also many news and HR sites. Most use the divide by 30 method. Using the 4 steps above will give the same answer. All the numbers can be checked."
- **2026-12-10.** Recommended to the owner (not yet decided): launch with the disclaimer, then add a "Reviewed by" line and `reviewedBy` schema once a UAE employment lawyer has checked the rules (pre-2022 unlimited-contract split, ADGM, counting part years by day, part-time, probation).
- **2026-12-10.** Built the UAE gratuity calculator (logic, component, page, blog embed via `POST_WIDGETS`, sitemap, footer link). Verified in the browser: shared URL loads, live recalculation, ÷365 method, DIFC notice, no console errors.
- **2026-12-10.** Ahrefs calculator research → `findings/calculators.md` (about 7.6k units). Top picks: gratuity (~85k/mo, KD ~10) and RERA rent increase (~9.5k/mo, KD 0–2). fixpenses.com has DR 0.
- **2026-12-10.** Phase 1 code fixes on branch `seo/phase-1-quick-wins`. Applied the blog SQL (`UPDATE` × 7) to production after owner approval.
- **2026-12-10.** Full SEO audit (12 specialist reviews) → score 74/100. Files in `fixpenses.com-audit/`.
