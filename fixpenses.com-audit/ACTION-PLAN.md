# Action Plan: fixpenses.com (2026-12-10)

Current score **74/100**. Items are ordered by impact and then effort. File references are under `apps/web/` and point to where the code most likely lives. See `findings/*.md` for evidence.

There are no Critical *technical* issues: nothing blocks indexing or risks a penalty. The "Critical" items below are search-intent mismatches that cap rankings for core queries.

## Phase 1: This week (quick wins, mostly under 1 hour each)
- [ ] **High:** Add **Pricing** to the header nav and footer. Add a footer "Features" column linking all six feature pages.
- [ ] **High:** Rewrite the Tabby vs Tamara title and description for the "which is better" queries (6,477 impressions, 0.29% CTR). For example: "Tabby vs Tamara: Which Is Better in the UAE? (Fees Compared)", with a description that gives the verdict.
- [ ] **High:** Search Console, then URL Inspection on `https://fixpenses.com/blog`, then Request indexing. It is currently "unknown to Google".
- [ ] **Medium:** Repoint the `/features` card that links to `/categories` (robots-blocked, redirects to `/login`).
- [ ] **Medium:** Fix the mobile-app copy conflict: "available" vs "coming soon" in the FAQ and schema. Make both match reality.
- [ ] **Medium:** Fix the "pulls every card" wording on `/features/credit-card-management`. It contradicts "no bank login".
- [ ] **Medium:** Shorten three blog titles to 60 characters or fewer (gratuity, rent cheques, monthly budget). Wording is in `findings/onpage.md`.
- [ ] **Medium:** Correct the maths and consistency slips: gratuity Example 4, Tabby AED 1,250 vs 1,500, the credit-score FAQ (`findings/content.md`).
- [ ] **Low:** Trim the `/pricing` description to 155 characters or fewer. Rename "Credit Cards Guides" to "Credit Card Guides" and write category descriptions.
- [ ] **Low:** Fix the 404 page's conflicting robots metas and give it a "Page not found" title.

## Phase 2: Weeks 2–3 (E-E-A-T and internal linking)
- [ ] **High:** Create an author page for the founder: full name, photo, background and LinkedIn. Use the full name in bylines. In `app/blog/[slug]/page.tsx:78`, change the Article `author` to reference the founder Person `@id` with a `url`, and remove the "Fixpenses" Person fallback.
- [ ] **High:** Add a standard disclaimer box to every post ("General information, not financial or legal advice. Fixpenses is a budgeting app; we may mention our own product.").
- [ ] **High:** Get an expert reviewer (UAE lawyer or accountant) for the gratuity, rent-cheques and tax posts. Show "Reviewed by … on …" and add `reviewedBy` to the schema.
- [ ] **High:** Add primary-source links for every unsourced figure in the rent-cheques post.
- [ ] **High:** Apply the internal-link matrix in `findings/cluster.md`: each feature page links to its two or three hub posts, and posts link contextually to the matching feature page and `/pricing`.
- [ ] **Medium:** Upgrade the SoftwareApplication schema (add `@id`, yearly offers, trial, a screenshot image). Add Article `@id`/`isPartOf`, CollectionPage for `/blog`, and AboutPage. Ready-to-use JSON-LD is in `findings/schema.md`. Store a real `updatedAt` so `dateModified` is accurate.
- [ ] **Medium:** Switch blog cover images to `next/image` with `width`/`height`/`sizes`, and `priority` on the post hero (about 60% smaller files).
- [ ] **Medium:** Add a keyword-bearing home H1 or eyebrow ("Expense tracker & personal finance app for the UAE") and a definitional "Fixpenses is…" sentence.
- [ ] **Medium:** Enlarge tap targets to at least 44 px (announcement link, footer links, blog chips). Put a CTA above the fold on mobile `/pricing`.

## Phase 3: Month 2 (intent match, content, authority)
- [ ] **Critical (intent):** Build a UAE gratuity calculator at the top of `/blog/gratuity-calculation-uae` (or at `/tools/gratuity-calculator` linked from the post). About half of the SERP is calculators.
- [ ] **Critical (intent):** Publish the iOS and Android apps (Expo app in `apps/mobile`) and link the store listings. The "expense tracker app uae" SERP is about 65% App Store results.
- [ ] **High:** Build brand entity signals:
  - Claim Trustpilot, Product Hunt, X, Instagram and YouTube profiles, and add them to Organization `sameAs`.
  - Get listed in UAE app directories and "best budgeting apps UAE" roundups.
  - Pitch a data-led piece (for example, "what AED 10,000 buys in Dubai") to UAE finance media.
- [ ] **Medium:** Separate the 0% installments and Tabby/Tamara posts. Give each a distinct primary query and cross-link them.
- [ ] **Medium:** Add Monee.ae, Crunch and Pocket Clear to the best-apps listicle. Make it the target for "budget app uae" and retarget `/features/budget-spending-limits`.
- [ ] **Medium:** Add an answer-first block (2–3 sentences) under each post's H1, and keep each section's answer to about 130–170 words.
- [ ] **Medium:** Reduce unused JS: load GTM `lazyOnload` and code-split heavy client components.
- [ ] **Content:** new posts, in this order:
  1. **Ramadan/Eid budget UAE (publish by mid-January)**
  2. Pay off credit card debt UAE
  3. AED 15,000 family budget
  4. Tabby/Tamara late fees and AECB
  5. AECB credit score explained

## Phase 4: Ongoing
- [ ] Give the SEO tooling the correct GA4 property ID. The current one (527750473) belongs to another site.
- [ ] Resolve the DataForSEO account pause (support@dataforseo.com) to get rank tracking and LLM-mention data.
- [ ] Add a Moz API key or Bing Webmaster to get backlink data.
- [ ] Add IndexNow (key file, plus a ping when a post is published).
- [ ] Generate `llms.txt` from the post list. It currently lists 1 of 10.
- [ ] Track monthly: GSC clicks and CTR on the Tabby post, "expense tracking uae" position (19.5 now), striking-distance queries (167), and the indexed count.
- [ ] Re-run this audit in about 60 days to measure progress.
