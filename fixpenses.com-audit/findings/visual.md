# Visual / Mobile Rendering Audit - fixpenses.com
Date: 2026-12-10. Chromium via Playwright; desktop 1440x900, mobile 390x844 (DPR 2, touch). Full-page screenshots in `screenshots/` (`<slug>-desktop.png`, `<slug>-mobile.png`; nested: `features_expense-tracking-*`, `blog_how-to-create-a-monthly-budget-uae-*`). All 7 URLs returned 200.

## Score: 84 / 100

## What works
- No horizontal overflow at 390px on any page (scrollWidth = 390 everywhere); wide pricing/blog tables are contained.
- Exactly one H1 per page, visible above the fold on mobile (top 152-189px, 30px font; home 41px). Desktop H1 48-60px.
- Primary CTA above the fold on mobile: header "Get started" (88x44) on every page; home hero "Create a free account" + "See how it works" visible without scrolling (home-mobile.png).
- Layout shift negligible: CLS 0 on mobile, <=0.004 on desktop.
- No cookie banner, modal or blocking interstitial. Only a dismissible top announcement strip ("iPhone & Android coming soon").
- Mobile nav: hamburger (44x44) opens a full-width list, items 354x44 each; "Skip to content" link present; viewport meta present.
- Body text 14-17px; blog body 17px; hero/product imagery renders crisply (home-mobile.png).

## Findings

### M1 (Medium) Small tap targets
Measured on mobile (<44px):
- Announcement link "Use it on the web today" 144x17.
- Footer links Pricing 43x44, Sign in 40x44, About 38x44, Blog 29x44, Terms 37x44 - width is small and the links sit adjacent.
- Blog filter chips ("All posts", "Budgeting", "Credit Cards") 36px tall.
- Inline body links in the blog post ~22px tall; "Back to blog" 104x20; "<- Back to all features" 143x20; "See all features" 125x20; "Ask us directly" 21px; LinkedIn links 24px; "Create your free account" 218x21 text link.
Evidence: home-mobile.png, blog-mobile.png, pricing-mobile.png, about-mobile.png.
Fix: give text links `min-h-11 inline-flex items-center` / padding to reach 44-48px; add spacing between footer links; make chips h-11.

### M2 (Medium) Lazy images do not load in full-page captures / below-fold lazy images stay empty until scrolled
Blog cards and phone mockups use `loading="lazy"` with empty currentSrc until scrolled (home phone mockups 114x247, blog post related-card images 356x187). Real users scrolling will see them, but fast scrolling or crawlers that do not scroll may see blanks; on the blog list only the first card image loaded. Verify these load on scroll and that width/height are set (no CLS observed, so dimensions look reserved).
Evidence: home-mobile.png, blog-mobile.png, blog_how-to-create-a-monthly-budget-uae-mobile.png.
Fix: keep lazy only for truly below-fold images; ensure width/height/aspect-ratio; consider `fetchpriority=high` for the hero.

### L1 (Low) Logo images lack alt text
`fixpenses-logo-primary.svg` / `-white.svg` have no alt on all pages (header and footer). Also a duplicate footer logo URL begins with `//fixpenses.com/...` (protocol-relative). Fix: `alt="Fixpenses"` (or alt="" if adjacent to text link name) and absolute/relative URLs.

### L2 (Low) Pricing page has no primary CTA above the fold on mobile
Only the header "Get started" is visible; first screen is two stacked headline blocks (light hero, then dark "Start free. Upgrade when you need more." section) so plan cards start below ~800px. Evidence: pricing-mobile.png. Fix: merge the two intros, put plan cards/CTA within the first viewport.

### L3 (Low) Small font sizes
10-12px text exists on mobile (home: 17 elements at <=12px, blog: 30; footer/labels/captions e.g. eyebrow labels, "Fixpenses dashboards with demo data" caption). Fix: raise to >=12px minimum, ideally 14px for functional text.

### L4 (Low) Decorative blobs exceed viewport
Absolute decorative divs (`-right-24`, `-right-40`) extend past 390px on features_expense-tracking, blog and blog post pages. No scrollbar results (clipped by overflow-hidden), but confirm `overflow-x: clip` on the ancestors so iOS Safari does not allow sideways pan. Evidence: features_expense-tracking-mobile.png.

### L5 (Low) Announcement bar consumes ~48px on first mobile screen
Dismissible and non-blocking, but pushes the H1 to ~173px. Acceptable; consider shorter copy or enlarging its link/close target.

## Not tested
Real-device Safari rendering, throttled-network load shift (CLS measured on fast connection only), dark mode.
