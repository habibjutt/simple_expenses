# Sitemap Audit: fixpenses.com

Score: 88/100

Source: apps/web/app/sitemap.ts (dynamic, force-dynamic); robots at apps/web/app/robots.ts. Live: https://fixpenses.com/sitemap.xml (28 URLs). Crawl: fixpenses.com-audit/crawl-data.json.

## What works
- Valid XML, correct namespace, 28 URLs (limit 50,000 / 50MB; no index needed).
- All 28 URLs return 200, no redirects, meta robots "index, follow", no X-Robots-Tag, and canonical equals the sitemap URL (self-canonical) in the crawl.
- No indexable crawled page is missing from the sitemap. The only crawled in_sitemap=false entries are `https://fixpenses.com/` (trailing-slash duplicate of the homepage, which is listed) and the noindex /login and /forgot-password (correctly excluded).
- robots.txt declares `Sitemap: https://fixpenses.com/sitemap.xml`. Only robots_blocked URL is /categories (an app route, correctly not in the sitemap).
- Static pages deliberately omit lastmod (comment in sitemap.ts) instead of emitting a build-time/request-time date. Blog lastmod values come from real post updatedAt and vary (2026-09-23 to 2026-11-27).
- Blog posts and categories are generated from the database, so new posts appear automatically.

## Findings

### 1. Low: priority and changefreq emitted on every URL
Evidence: all 28 entries carry `<changefreq>` and `<priority>` (sitemap.ts, e.g. lines for staticRoutes, postRoutes, categoryRoutes). Google ignores both.
Fix: remove `changeFrequency` and `priority` from all entries. It reduces file noise and avoids implying false signals.

### 2. Low/Medium: /blog lastmod is derived from posts[0]?.updatedAt
Evidence: /blog and /blog/budget-aed-10000-salary-dubai share 2026-11-27T07:48:27.707Z. This assumes posts[0] is the most recently updated; if the list is sorted by publish date, an edited older post would not bump /blog. Category lastmod (2026-09-23/24) also may not reflect new posts added to the category.
Fix: use max(updatedAt) across posts for /blog and across posts in each category for category pages. Confirm updatedAt only changes on significant edits (not on view-count or other boilerplate writes).

### 3. Low: no lastmod on 15 static pages
Evidence: home, /signup, /features*, /pricing, /about, /contact, /request-feature, /privacy, /terms have no lastmod. This is better than a fake date, but a real date helps recrawl of key pages.
Fix: set lastModified to a hardcoded constant or git commit date per page, updated only when the content changes (e.g. pricing, features, legal).

### 4. Info: /signup in sitemap
Evidence: crawl shows /signup 200, "index, follow", self-canonical, and robots.txt has `Allow: /signup`. It is indexable, so it is consistent, not an error. It is a conversion page with little content and a 0.9 priority (ignored anyway).
Recommendation: acceptable to keep as a branded/transactional landing target. If the page is only a form with thin copy, consider removing it from the sitemap (keep indexable) to focus crawl signals on content pages. If it is set to noindex in the future, remove it from sitemap.ts at the same time.

### 5. Info: blog category pages in sitemap
/blog/category/budgeting and /credit-cards are indexable and self-canonical, so they are valid. Confirm they have unique intro copy, not just post lists, to avoid thin-page signals.

### 6. Opportunity: image sitemap for blog
Evidence: no `<image:image>` entries. Next.js MetadataRoute.Sitemap supports an `images` array per entry (Next 14.2+/15). Blog posts with hero images/og images could list them.
Fix: add `images: [post.coverImageUrl]` (absolute URLs) in postRoutes if posts have cover images. Impact is modest (Google deprecated most image-sitemap tags, only `image:loc` is used), so priority is low. Ensure images are crawlable (not blocked by robots).

### 7. Info: robots.txt hygiene
- `Sitemap:` directive present with an absolute URL. Good.
- Allow list omits /pricing, /about, /blog but `Allow: /` covers them; the explicit Allow lines are redundant. /login and /forgot-password are crawlable (Allow) but noindex, which is correct (noindex must be crawlable to work).
- Homepage URL in sitemap has no trailing slash and matches the canonical; the crawler also saw `/` as a separate entry, which is a normalization artifact only.

## Checks summary
| Check | Result |
|---|---|
| XML valid | Pass |
| <=50k URLs / 50MB | Pass (28) |
| All URLs 200 | Pass |
| No noindex URLs included | Pass |
| No redirects / non-canonical | Pass |
| Indexable pages missing | Pass (none) |
| lastmod accuracy | Mostly pass (see #2, #3) |
| Deprecated tags | Fail, low (#1) |
| robots Sitemap directive | Pass |
| Image sitemap | Not present (#6) |
| Location page gates | N/A (no location pages) |
