# Schema / Structured Data Audit: fixpenses.com

Date: 2026-12-10. Pages fetched (raw HTML, server-rendered, no Playwright needed): `/`, `/pricing`, `/features/expense-tracking`, `/blog/rent-cheques-dubai`, `/blog/best-expense-tracker-apps-uae`, `/blog`, `/about`. Source reviewed read-only (no edits).

## Score: 66 / 100

| Area | Score |
|---|---|
| Detection / delivery (JSON-LD, SSR, valid JSON, escaping) | 9/10 |
| Organization / WebSite / entity graph | 11/20 |
| Article (blog) | 12/20 |
| SoftwareApplication + Offers | 12/20 |
| BreadcrumbList | 10/10 |
| FAQPage (no SERP value now) | 3/5 |
| Coverage gaps (blog index, about, contact, features Service/WebPage) | 5/10 |
| Schema vs visible content consistency | 4/5 |

## What works

- All JSON-LD is server-rendered (present in raw HTML), valid JSON, uses `https://schema.org`, absolute URLs, `<` escaped in `components/JsonLd.tsx`.
- Stable `@id`s for Organization (`https://fixpenses.com/#organization`) and WebSite (`/#website`); WebSite.publisher and Article.publisher reference the org @id.
- Organization: logo as ImageObject 512x512 (file returns 200, 12.7 KB), sameAs LinkedIn, ContactPoint, founder, areaServed. No placeholder text.
- BreadcrumbList is correct on features, pricing, blog posts (4 levels, with category), positions sequential, absolute URLs.
- Article has headline, description, image (200 OK jpg), datePublished, dateModified, publisher with logo. Dates match the visible date (November 20, 2026).
- Offer prices (0 / 9.99 / 29 AED) match visible pricing page and home pricing section. No fabricated aggregateRating or reviews (good; none is visible on page).
- `/login` and `/forgot-password` are noindex; schema there is harmless.
- Home FAQPage content matches the 9 visible FAQ items exactly.

## Findings

### HIGH

**H1. Article author is a bare Person with no url, and name is inconsistent with the Organization founder.**
Evidence: blog JSON-LD `"author":{"@type":"Person","name":"Habib"}`; Organization founder is "Habib Abdul Qadoos" with LinkedIn sameAs. Source: `apps/web/app/blog/[slug]/page.tsx` line 78. Google's Article guidance recommends author `url` (or sameAs) so the author can be disambiguated; this is also the main E-E-A-T signal for finance (YMYL) content. There is no author page or bio on the site.
Fallback bug: `post.author?.name || SITE_NAME` emits a Person named "Fixpenses" when a post has no author. An organisation must not be typed Person.
Fix: give the founder an `@id` in `lib/structured-data.ts`, reference it from Article.author, and add `url` (an author page such as `/authors/habib` is best, or LinkedIn at minimum). If no author, use `{"@type":"Organization","@id":ORGANIZATION_ID}`.

```json
{
  "@type": "Person",
  "@id": "https://fixpenses.com/#founder",
  "name": "Habib Abdul Qadoos",
  "jobTitle": "Founder",
  "url": "https://fixpenses.com/about",
  "sameAs": ["https://www.linkedin.com/in/habibq/"],
  "worksFor": {"@id": "https://fixpenses.com/#organization"}
}
```
Article: `"author": {"@id": "https://fixpenses.com/#founder"}` (or store per-author `url` on the author record and emit `{"@type":"Person","name":..., "url":...}`).

**H2. FAQPage on home has no Google SERP value (info for deprecation; flagged High only because it is the sole home-page rich-result candidate and is carrying maintenance weight).**
Correction to the brief: the 2023 gov/health restriction is superseded. Google retired FAQ rich results for all sites on May 7, 2026. Fixpenses is neither gov nor health, so it was never eligible after 2023 and is not eligible now. See I1 for the recommended handling. Severity downgraded to Info in the table below; kept here for traceability.

### MEDIUM

**M1. SoftwareApplication is not eligible for the Software App rich result (no aggregateRating or review).**
Google requires `name`, `offers.price`, and one of `aggregateRating` or `review`. Fixpenses has none, which is correct while there are no real, visible reviews. Do not add made-up ratings. Valid on its own as a descriptive entity, but no rich result. Re-add `aggregateRating` only once genuine ratings are collected and displayed on the page (e.g. App Store / Google Play when the apps launch).

**M2. SoftwareApplication has no `@id`, and is a different entity from page to page.**
Evidence: home and pricing both emit an identical SoftwareApplication without `@id`; `url` is the homepage. Source: `lib/structured-data.ts` lines 63-82. The graph cannot merge them, and WebSite/Organization do not point to it.
Fix: add `"@id": "https://fixpenses.com/#software"`, `"provider"`/`"publisher"` already reference the org; also add `"offers"` per-plan `@id`s optionally. Add `screenshot` or a real product image (currently `image` is the 512px logo, which is weak for an app).

**M3. Offers are incomplete and omit the annual plans and trial.**
Evidence: Offer has name/price/priceCurrency/url only. Visible pricing includes Pro AED 99/yr, Premium AED 299/yr, and a 14-day free Premium trial. Missing: `availability`, `priceSpecification` (billing period), annual price. Prices are strings (acceptable). Suggest `priceSpecification` with `UnitPriceSpecification` and `billingDuration`/`unitCode`. Also consider wrapping in `AggregateOffer` (`lowPrice` 0, `highPrice` 29, `offerCount` 3).

```json
"offers": {
  "@type": "AggregateOffer",
  "priceCurrency": "AED",
  "lowPrice": "0",
  "highPrice": "29",
  "offerCount": 3,
  "offers": [
    {"@type":"Offer","name":"Starter","price":"0","priceCurrency":"AED","availability":"https://schema.org/InStock","url":"https://fixpenses.com/pricing"},
    {"@type":"Offer","name":"Pro (monthly)","price":"9.99","priceCurrency":"AED","availability":"https://schema.org/InStock","url":"https://fixpenses.com/pricing",
     "priceSpecification":{"@type":"UnitPriceSpecification","price":"9.99","priceCurrency":"AED","billingDuration":"P1M"}},
    {"@type":"Offer","name":"Pro (yearly)","price":"99","priceCurrency":"AED","availability":"https://schema.org/InStock","url":"https://fixpenses.com/pricing",
     "priceSpecification":{"@type":"UnitPriceSpecification","price":"99","priceCurrency":"AED","billingDuration":"P1Y"}},
    {"@type":"Offer","name":"Premium (monthly)","price":"29","priceCurrency":"AED","availability":"https://schema.org/InStock","url":"https://fixpenses.com/pricing",
     "priceSpecification":{"@type":"UnitPriceSpecification","price":"29","priceCurrency":"AED","billingDuration":"P1M"}},
    {"@type":"Offer","name":"Premium (yearly)","price":"299","priceCurrency":"AED","availability":"https://schema.org/InStock","url":"https://fixpenses.com/pricing",
     "priceSpecification":{"@type":"UnitPriceSpecification","price":"299","priceCurrency":"AED","billingDuration":"P1Y"}}
  ]
}
```
Drive the values from `PRICES` in `lib/pricing.ts` so schema cannot drift from the UI.

**M4. Visible-content inconsistency about mobile apps.**
Evidence: the visible pricing/home text says "Pro and Premium are also available in the iPhone and Android apps", while the FAQ (and its JSON-LD) says the apps are "coming soon". Schema `operatingSystem: "Web"` matches the FAQ. Fix the copy (the contradiction is in visible text, not schema), then add `iOS`/`Android` to operatingSystem only after launch.

**M5. Article not tied into the site graph.**
Article has no `@id`, no `isPartOf` WebSite, no `inLanguage`, and publisher is a full re-declared Organization (name+logo) instead of a clean `@id` reference. Fine for Google, but weak for entity consolidation. Suggested Article additions: `"@id": ".../blog/<slug>#article"`, `"isPartOf":{"@id":".../#website"}`, `"inLanguage":"en-AE"`, `"articleSection"` (category), and publisher reduced to `{"@id":"https://fixpenses.com/#organization"}`.

### LOW

**L1. Dates carry milliseconds and datePublished equals dateModified.**
`2026-11-20T12:58:09.762Z` / `...765Z` (3 ms apart) and `2026-09-24T12:35:02.439Z` / `.440Z`. Valid ISO 8601, but dateModified appears to be a DB timestamp set at insert, not a real edit date. Emit `dateModified` only on genuine content edits and consider dropping ms (`toISOString().replace(/\.\d{3}Z$/, "Z")`). Source: `blog/[slug]/page.tsx` lines 76-77. No visible "updated" date is shown, so any later dateModified should also be displayed.

**L2. Article image is a single URL, no dimensions.**
Google recommends multiple aspect ratios (16:9, 4:3, 1:1) at 1200px+ wide. Provide an array of ImageObjects or at least verify the jpg is >=1200px wide.

**L3. Organization data thin for a finance company.**
`parentOrganization` Devtrone FZE LLC has no url/address; no `address`/`legalName`/`foundingDate`; `sameAs` only LinkedIn (add X/Instagram/App Store/Google Play when real). ContactPoint has `email` only; add `areaServed: "AE"`. `description` is identical across Organization, SoftwareApplication and visible meta (fine).

**L4. Organization+WebSite emitted on every page including noindex and utility pages.**
Harmless; keep (layout-level). Optionally add `WebPage` nodes (`@id` = page URL + `#webpage`, `isPartOf` WebSite, `about` Organization) so pages join the graph.

### Missing opportunities

- `/blog`: no `Blog` / `CollectionPage` + `ItemList` and no BreadcrumbList (only Org + WebSite). Blog category pages do have breadcrumbs.
- `/about`: no `AboutPage` (with `mainEntity` = Organization/founder) and no BreadcrumbList. `/contact`: no `ContactPage`.
- Features pages: BreadcrumbList only. Consider `WebPage` with `about` the SoftwareApplication `@id`. Do NOT add HowTo (deprecated). Avoid per-feature `Product`/`Service` unless sold separately.
- Home: no `WebPage`. Sitelinks SearchBox is retired; do not add SearchAction.

Ready-to-use blog index block:
```json
{
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "@id": "https://fixpenses.com/blog#webpage",
  "url": "https://fixpenses.com/blog",
  "name": "Fixpenses Blog: Personal Finance in the UAE",
  "isPartOf": {"@id": "https://fixpenses.com/#website"},
  "publisher": {"@id": "https://fixpenses.com/#organization"},
  "inLanguage": "en-AE",
  "mainEntity": {
    "@type": "ItemList",
    "itemListElement": [
      {"@type":"ListItem","position":1,"url":"https://fixpenses.com/blog/rent-cheques-dubai"}
    ]
  }
}
```
(generate `itemListElement` from the published posts list; add the BreadcrumbList via existing `breadcrumbSchema([["Blog","/blog"]])`.)

About page:
```json
{
  "@context": "https://schema.org",
  "@type": "AboutPage",
  "@id": "https://fixpenses.com/about#webpage",
  "url": "https://fixpenses.com/about",
  "name": "About Fixpenses",
  "isPartOf": {"@id": "https://fixpenses.com/#website"},
  "about": {"@id": "https://fixpenses.com/#organization"},
  "mainEntity": {"@id": "https://fixpenses.com/#organization"}
}
```

### INFO

**I1. Existing FAQPage on home (`apps/web/lib/home-faq.ts` line 44).** Google retired FAQ rich results for all sites on May 7, 2026 (this supersedes the Aug 2023 gov/health-only restriction mentioned in the brief). No Google SERP benefit; any AI/GEO benefit is unconfirmed. The markup is valid and matches visible content, so it is harmless to keep at low maintenance cost. Do not expand it to other pages. If real user Q&A pages are ever created, use QAPage. If you remove it, no ranking loss is expected.

**I2. Checked, no action:** Offer priceCurrency AED (valid ISO 4217), applicationCategory `FinanceApplication` (valid), operatingSystem `Web` (acceptable free text), logo/ImageObject URLs resolve, Breadcrumb `item` URLs absolute.

## Summary table

| ID | Severity | Issue | File |
|---|---|---|---|
| H1 | High | Article author lacks url; name mismatch; falls back to Person "Fixpenses" | `app/blog/[slug]/page.tsx:78` |
| M1 | Medium | SoftwareApplication not rich-result eligible (no rating/review); do not fake | `lib/structured-data.ts` |
| M2 | Medium | SoftwareApplication has no @id, weak image | `lib/structured-data.ts:63` |
| M3 | Medium | Offers omit annual prices, trial, availability | `lib/structured-data.ts:57` |
| M4 | Medium | Visible copy says apps available vs FAQ "coming soon" | pricing/home copy |
| M5 | Medium | Article not linked to graph (@id, isPartOf) | `app/blog/[slug]/page.tsx:70` |
| L1 | Low | dateModified == datePublished, ms precision | `app/blog/[slug]/page.tsx:76` |
| L2 | Low | Single article image | same |
| L3 | Low | Thin Organization data | `lib/structured-data.ts:17` |
| L4 | Low | No WebPage nodes | sitewide |
| Gap | Low | No CollectionPage (/blog), AboutPage, ContactPage | pages |
| I1 | Info | FAQPage: no SERP value since May 7, 2026 | `lib/home-faq.ts` |
