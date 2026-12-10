# Technical SEO findings: fixpenses.com (2026-12-10)

Method: read crawl-data.json and homepage-render.json, plus live checks (about 30 requests at 1 req/sec or slower).

## Technical score: 82 / 100

| Category | Status | Notes |
|---|---|---|
| Crawlability | Pass with issues | robots.txt valid; sitemap valid; /categories linked but blocked |
| Indexability | Pass | All 30 public pages 200, self-canonical, index,follow |
| Security | Pass (strong) | HSTS preload, CSP, XFO, nosniff, Referrer-Policy, Permissions-Policy |
| URL structure / redirects | Pass | No trailing slash; 308s; one 2-hop chain on http://www |
| Mobile | Pass | viewport + theme-color + manifest |
| JS rendering | Pass | SSR/RSC; content, titles, canonicals and JSON-LD in raw HTML |
| Soft-404 | Pass with issue | Real 404 status; duplicate robots meta on 404 page |
| IndexNow | Not implemented | No key file or endpoint found |
| Internal linking | Pass with issues | Shallow depth, but 3 feature pages have 1 to 3 inlinks |

## What works
- Every crawled public page returns 200 with a self-referencing canonical, a single H1 (except forgot-password), a unique title and a description. Titles are 22-78 chars and descriptions are 47-181 chars.
- https is enforced. http and www both 308 to the https apex. Trailing-slash URLs 308 to the slashless canonical (/features/ and /about/ checked), so the site is consistent.
- Security headers on the homepage: HSTS (1y, includeSubDomains, preload), a strict CSP (frame-ancestors 'none', object-src 'none', base-uri 'self'), X-Frame-Options DENY, nosniff, strict-origin-when-cross-origin, and a Permissions-Policy.
- robots.txt (591 bytes) declares the sitemap. The sitemap returns 200 as application/xml with 28 URLs, and every sitemap URL is indexable. noindex pages (/login, /forgot-password) are correctly absent from the sitemap.
- Nonexistent URLs (/this-page-does-not-exist-xyz, /blog/nope-xyz) return a true HTTP 404 with a "Page not found" H1 and noindex. There are no soft-404s.
- The site is server-rendered. The raw HTML contains the title, meta, canonical, OG tags, preloaded hero images and JSON-LD, so no JS is needed for indexing.
- Schema coverage: Organization, WebSite, SoftwareApplication, FAQPage on home, BreadcrumbList on inner pages. All images have alt text and width/height attributes, which helps CLS.
- llms.txt (200, text/plain) and site.webmanifest (200) exist.

## Findings

### High
None confirmed.

### Medium
**M1. Internal link to a blocked, auth-gated URL (/categories).**
- Evidence: /features contains `<a href="/categories">`. robots.txt has `Disallow: /categories`. A live request to /categories returns 307 to /login.
- Impact: Googlebot cannot crawl it (so it sees no redirect), which wastes crawl and link equity. It is also a confusing user and bot path, and it likely points at an app route instead of marketing content.
- Fix: Remove or repoint the link, for example to /features/expense-tracking or the signed-in app via a button with rel="nofollow". If it is meant to be a public marketing page, create one at a different path, such as /features/categories, and drop the Disallow.

**M2. Sitemap lastmod is missing or build-time only.**
- Evidence: Only 13 of 28 `<url>` entries have `<lastmod>`. The ones that do show the identical value 2026-11-27T07:48:27.707Z, which is a deploy timestamp. The top static pages have none. changefreq and priority are included, but Google ignores both.
- Fix: Emit lastmod only for real content changes. For blog posts use the post's updatedAt. For static pages use a constant per-page date, or omit lastmod. Drop changefreq and priority.

**M3. Three feature pages are weakly linked internally.**
- Evidence (inlinks): expense-reports-analytics 1, bank-account-management 2, expense-tracking 3, pricing 2. The site-wide nav links reach only /features, /about, /blog, /contact, /login and /signup, since inlinks for those equal 30. Feature pages are reached only from /features and some blog posts. Nothing is orphaned and depth is at most 2 clicks.
- Fix: Add a Features dropdown or footer column listing all 6 feature pages, and link /pricing from the global nav and footer. Add contextual links from relevant blog posts to the matching feature pages and back.

### Low
**L1. 404 page emits two conflicting robots meta tags.**
- Evidence: Live 404 HTML has `<meta name="robots" content="noindex"/>` and also `<meta name="robots" content="index, follow"/>`. The title is the bare "Fixpenses".
- Impact: Google applies the most restrictive directive, so it works today. It is fragile and signals the root layout robots are leaking into not-found.
- Fix: In app/not-found.tsx export `metadata = { title: 'Page not found | Fixpenses', robots: { index: false, follow: false } }`. Make sure the root layout robots do not merge in, or set robots per route instead of in the root layout.

**L2. Redirect chain on http://www (2 hops).**
- Evidence: http://www.fixpenses.com/blog goes to https://www.fixpenses.com/blog and then to https://fixpenses.com/blog.
- Fix: In Vercel domain settings, redirect www directly to the apex. Vercel redirects http to https first, so one extra hop remains; this is minor and acceptable. Fix it only if cheap.

**L3. The homepage is crawled as two URL forms, and the canonical has no slash.**
- Evidence: Canonical and the sitemap `<loc>` are `https://fixpenses.com` (no slash). Internal links use `https://fixpenses.com/`. Both resolve 200. Browsers and Google normalize them to the same URL, so there is no real duplicate.
- Fix: Optional. Use one form consistently (`https://fixpenses.com/`) in canonical, og:url and the sitemap.

**L4. robots.txt has redundant and mixed rules.**
- Evidence: `Allow: /` is followed by many redundant explicit Allows (/features, /contact and so on). `Allow: /login` and `Allow: /forgot-password` are paired with noindex meta tags. The robots rules allow crawling, which is required for the noindex to be seen, so this is correct. Only a cleanup is needed.
- Fix: Remove the redundant Allows. Keep /login and /forgot-password crawlable. If the intent is to deindex them, noindex is the right tool, not Disallow. Consider adding `Disallow: /login` only after they are deindexed (not recommended).
- Also: the file names the app routes (/dashboard, /admin/, /api-docs/). Disallow is not security, so make sure these require auth. Other app routes (/transactions, /goals and so on) should also return noindex or redirect to login, in case they are linked externally.

**L5. Title/description length outliers.**
- Titles over 60 chars (may truncate): rent-cheques-dubai (71), gratuity-calculation-uae (78), how-to-create-a-monthly-budget-uae (66).
- Descriptions: privacy 98 and terms 89 are short. Blog category pages are 47 and 63 chars (thin). The pricing description is 181 chars and will truncate.
- Fix: Shorten the three titles to about 60 chars. Expand the two category descriptions to 120-155 chars and trim the pricing one.

**L6. Thin and utility pages in the index.**
- Evidence: /signup (168 words), /contact (187), /request-feature (226), /blog/category/credit-cards (242). /signup is in the sitemap with priority 0.9.
- Fix: Keep them (they are legitimate), but consider noindex for /request-feature and a short intro on the category pages. Remove /signup from the sitemap, or lower its priority, as it is a conversion page, not a search landing page. Add noindex,follow to category pages only if they stay at roughly 1 post.

**L7. CSP allows 'unsafe-inline' for script-src and style-src; `img-src` allows any https.**
- Evidence: Header content-security-policy shown above.
- Impact: This is common for Next.js, but it weakens XSS protection.
- Fix: Move to nonce-based CSP via Next.js middleware (`'nonce-...' 'strict-dynamic'`) when practical. Note that this makes pages dynamic, which loses static caching, so weigh the trade-off. Also, the earlier audit's note that img-src is too narrow is outdated, as `https:` is now allowed.

**L8. /forgot-password has no H1 and is noindex,nofollow.**
- Evidence: crawl-data shows h1 = []. It is correctly noindex.
- Fix: Add an H1 for accessibility. There is no SEO impact. Also note it receives 1 inlink only. Fine.

### Info
**I1. IndexNow is not implemented.**
- Evidence: /indexnow.txt, /indexnow and /api/indexnow all return 404. No `<key>.txt` found at the root.
- Impact: Bing, Yandex and Naver will discover new posts only via sitemap crawl. Google does not use IndexNow.
- Fix: Generate a key, host it at `https://fixpenses.com/<key>.txt` (public/ folder), and POST changed URLs to `https://api.indexnow.org/indexnow` on publish (a blog publish hook). This is low effort and worth it for a blog-driven site. Note that /api/ is disallowed in robots.txt, so host the key file at the root, not under /api.

**I2. No RSS/Atom feed, no security.txt.**
- Evidence: /rss.xml, /feed.xml, /blog/rss.xml and /.well-known/security.txt all return 404.
- Fix: Optional. Add an RSS feed for the blog (`app/blog/feed.xml/route.ts`) and `/.well-known/security.txt` (the site handles financial data, so a disclosure contact is advisable).

**I3. Mobile.**
- `viewport: width=device-width, initial-scale=1` (no zoom lock), theme-color #169F60, web manifest present. No issues found from source. Touch-target sizes were not measured. Verify them in Lighthouse.

**I4. Core Web Vitals potential (source inspection only).**
- Positive: hero images preloaded with fetchPriority=high in webp 1x/2x, all images have dimensions, and HTML is served from the Vercel edge cache (x-vercel-cache: HIT; server region bom1).
- Watch: 4 image preloads, including two SVG logos, plus 12+ async JS chunks and GTM/GA4 loaded on every page. This can hurt INP and LCP on mid-range phones. Load GA with `next/script strategy="afterInteractive"` or lazyOnload, and drop the logo preloads if the logos are not LCP. See findings/performance.md for field and lab data.

**I5. Cache headers.** HTML is `public, max-age=0, must-revalidate` with a Vercel cache HIT, which is fine. 404 pages differ (public for the first, private/no-store for /blog/*), which is harmless.

**I6. Sitemap discovery.** robots.txt declares /sitemap.xml and it validates (200, XML, 28 URLs, all canonical, all 200). No sitemap index needed at this size.

## Prioritized fix list
1. Remove the /categories link from /features (M1).
2. Fix sitemap lastmod, and drop changefreq and priority (M2).
3. Strengthen internal links to feature pages and pricing in the nav and footer (M3).
4. Clean up the 404 metadata (L1).
5. Add IndexNow (I1), shorten long titles (L5), and unify the homepage URL form (L3).
