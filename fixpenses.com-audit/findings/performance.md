# Performance Findings: fixpenses.com (PSI v5, run 2026-12-10)

**Performance score: 93/100** (lab; all 10 runs score 93-100, no CrUX field data returned by PSI)

## Lab metrics

| URL | Dev | Perf | FCP | LCP | TBT | CLS | SI |
|---|---|---|---|---|---|---|---|
| / | M | 99 | 1.2s | 2.1s | 0ms | 0.021 | 2.1s |
| / | D | 99 | 0.3s | 0.4s | 90ms | 0.001 | 0.7s |
| /pricing | M | 100 | 1.2s | 1.2s | 60ms | 0.029 | 2.3s |
| /pricing | D | 93 | 0.3s | 0.3s | 200ms | 0.004 | 1.4s |
| /features/expense-tracking | M | 98 | 1.2s | 1.2s | 140ms | 0 | 2.6s |
| /features/expense-tracking | D | 96 | 0.3s | 0.3s | 160ms | 0 | 0.7s |
| /blog | M | 96 | 0.8s | 1.6s | 210ms | 0.044 | 1.8s |
| /blog | D | 100 | 0.2s | 0.5s | 30ms | 0.001 | 0.9s |
| /blog/how-to-create-a-monthly-budget-uae | M | 99 | 0.9s | 2.0s | 70ms | 0.027 | 2.1s |
| /blog/how-to-create-a-monthly-budget-uae | D | 100 | 0.2s | 0.6s | 60ms | 0 | 0.8s |

## Comparison with previous crawl (perf.json, different method, unthrottled/real fetch)
- Home LCP 6288ms -> 2.1s mobile lab; FCP 4344ms -> 1.2s; the old TTFB 2823ms was not reproduced (likely cold cache/one-off). Re-check TTFB on / from several regions.
- Blog CLS 0.048 / 0.032 earlier; now 0.044 / 0.027 mobile. Still passing, but unchanged.
- Payload: JS ~230-250KB across 15-17 files on every page (unchanged).

## What works
- All pages pass lab LCP (<=2.5s), CLS (<0.1), and TBT is low (all <250ms; 0-210ms) on mobile and desktop.
- No render-blocking resource, image-delivery, or font opportunities flagged by PSI. Total weight 623-632KiB on most pages (/blog 963KiB).
- Accessibility 100, SEO 100 on home; best-practices 96.

## Findings

| # | Sev | Finding | Evidence | Fix |
|---|---|---|---|---|
| 1 | Medium | Unused JavaScript on every page | unused-javascript score 0.5; ~123-125KiB savings (151KiB on /blog); 15-17 JS files per page | Route-level code splitting, dynamic import of below-fold/interactive widgets, drop unused libs; audit GTM/analytics tags |
| 2 | Low | Long tasks / TBT on /blog mobile (210ms) and /pricing desktop (200ms) | long-tasks audit: 2-3 long tasks per page; bootup 0.6s on /blog | Defer non-critical JS, split large bundles, load GTM after interaction/idle; matters for INP in field |
| 3 | Low | Small layout shifts, 1 shift per page; blog highest (0.044 / 0.027) | layout-shifts audit; crawl noted blog images lacking width/height | Add width/height (or aspect-ratio) to blog images and embeds; reserve space for late content. Currently passing, but is the only CLS risk |
| 4 | Low | /blog page heavy (963KiB vs ~630KiB elsewhere) | total-byte-weight | Serve responsive AVIF/WebP, lazy-load below-fold card images, add srcset |
| 5 | Low | Earlier crawl showed TTFB 2.8s on / | perf.json | Not reproduced in PSI; monitor TTFB, ensure edge caching of HTML |

Notes: PSI flagged no font-loading, render-blocking, or image-format opportunities in this run; third-party (GTM) was not itemised as a failing audit. Verify with CrUX (handled separately) since lab TBT is only an INP proxy. Scores vary between runs (e.g. /pricing desktop 93 is the low point).
