# Images — fixpenses.com

**Score: 78/100**
Source: crawl of 30 public URLs plus direct fetches on 2026-12-10.

## What works
- No `<img>` is missing an `alt` attribute anywhere on the site. Decorative logos correctly use `alt=""`.
- Blog cover images have descriptive alt text matching the post title.
- The homepage hero is a preloaded WebP with a 1x/2x `srcset` (`/home/hero-web-1x.webp`, 11.8 KB).
- Blog images reserve space with a CSS `aspect-[1200/630]`, so missing width/height attributes should not cause layout shift. See performance.md for measured CLS.
- Below-the-fold blog cards use `loading="lazy"`.

## Findings

### Medium — Blog images bypass Next.js image optimisation and ship full-size JPEGs
**Evidence:** Blog covers are plain `<img src="/images/blog/*.jpg">` at 54–58 KB each. The same file through `/_next/image?…&w=1200&q=75` is served as WebP at 22 KB (about 60% smaller). `/blog` renders 9 of these, and each post renders its cover plus related-post cards.
**Fix:** Render blog covers and cards with `next/image` (`<Image src=… width={1200} height={630} sizes="(max-width:768px) 100vw, 768px">`), with `priority` on the post's hero image. This gives AVIF/WebP, responsive sizes and intrinsic dimensions.

### Low — Post hero image is not marked as high priority
**Evidence:** On `/blog/rent-cheques-dubai` the cover `<img>` (likely the LCP element) has no `fetchpriority="high"` and no preload. Related-post images are lazy, which is correct.
**Fix:** Use `priority` with `next/image`, or `fetchpriority="high"` on the hero.

### Low — Alt text duplicates the H1 verbatim
**Evidence:** Each cover's alt equals the post title, which is already the H1.
**Fix:** Describe the image instead (e.g. "Stack of post-dated rent cheques on a Dubai lease"). Accessibility gains slightly, and so does image search.

### Low — og-default.png is a 92 KB PNG
**Fix:** Re-export as an optimised PNG or JPEG under 60 KB. It is used on every non-blog page share.

### Info — No image sitemap entries
See sitemap.md. Low impact for this site.
