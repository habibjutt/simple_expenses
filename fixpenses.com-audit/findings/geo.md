# GEO / AI Search Readiness: fixpenses.com

Audit date: 2026-12-10. Method: I fetched the raw HTML of 17 URLs without JavaScript (render_page.py, `--mode never`): the homepage, about, pricing, /features, 2 feature pages, the blog index and all 10 posts. I also checked robots.txt and llms.txt, requested a post with 13 crawler user-agents, and looked for brand mentions on Wikipedia, Bing, LinkedIn, Trustpilot and YouTube.

## GEO Readiness Score: 63 / 100

| Dimension | Weight | Score | Weighted |
|---|---|---|---|
| Citability | 25% | 72 | 18.0 |
| Structural readability | 20% | 78 | 15.6 |
| Multi-modal content | 15% | 35 | 5.3 |
| Authority and brand signals | 20% | 35 | 7.0 |
| Technical accessibility | 20% | 88 | 17.6 |
| **Total** | | | **63** |

### Platform estimates (based on the signals above; not measured with live queries, because DataForSEO/LLM tracking was not used)

| Platform | Score | Main limit |
|---|---|---|
| Google AI Overviews | 58 | Depends on organic rank (follows Googlebot). The domain is young, so it has little authority yet |
| ChatGPT Search | 50 | Uses the Bing index. Almost no third-party mentions of the brand |
| Perplexity | 62 | Favours fresh, well-sourced pages. The posts cite government and provider sources |
| Bing Copilot | 50 | Same weakness as ChatGPT: thin entity footprint in the Bing index |

## What works

- **Server-side rendering is complete.** `is_spa: false` on every page. The full article text, tables and FAQ answers are in the initial HTML. A request to /blog/gratuity-calculation-uae returned 200 with the full body (103 KB, "Article 51" present) for GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User, CCBot, Bytespider, Googlebot, bingbot and Applebot. There is no WAF or bot challenge.
- **robots.txt allows every AI crawler.** The single `User-Agent: *` group has `Allow: /` and only blocks app routes (/dashboard, /api/, /billing and so on).
- **Several posts open with a direct answer.** /blog/budget-aed-10000-salary-dubai starts: "AED 10,000 a month is enough to live in Dubai and save, but only if two decisions go the right way..." The gratuity and rent-cheque posts also answer in the first 40-60 words.
- **Facts cite primary sources.** The gratuity post cites Federal Decree-Law 33/2021 Art. 51/53 and links u.ae and mohre.gov.ae. The emergency-fund post links iloe.ae, u.ae and gdrfad.gov.ae. The card-cycle post links aecb.gov.ae and Emirates NBD/CBI key-facts statements. Tabby vs Tamara links 6 Tabby/Tamara help pages. Three posts carry a "Figures checked September 2026" freshness note.
- **The posts are easy for AI to extract.** Every post has an "On this page" TOC, a "Frequently asked questions" H2 with question H3s, and a "Bottom line" summary. 7 of 10 posts have markdown-clean `<table>`s (Tabby vs Tamara has an 8-row side-by-side table). About 25-35% of H2/H3 headings are phrased as questions.
- **The schema stack is now present on every page.** This fixes a gap from the earlier audit. Pages carry Organization (`@id` #organization, founder Person with LinkedIn sameAs, parentOrganization Devtrone FZE LLC, areaServed UAE) and WebSite. Posts add Article and BreadcrumbList. The homepage adds SoftwareApplication (3 AED Offers) and FAQPage (9 Q&As). Articles carry ISO datePublished/dateModified and a visible date and read time.
- **Legacy brand names are gone from the crawled pages.** I found no hits for "Simple Expenses", "Smart Expenses" or "@simpleexpenses" in the 17 pages. Naming is consistently "Fixpenses".
- **The best-apps post has an honest disclosure.** It says up front that Fixpenses is one of the apps reviewed. This kind of trust signal helps YMYL comparison content.

## Findings

### 1. Thin brand and entity footprint off-site (High)
- **Evidence:**
  - Wikipedia full-text search for "fixpenses" returned no results, and there is no Wikidata item.
  - The Trustpilot page trustpilot.com/review/fixpenses.com returns 404.
  - YouTube search showed no videos about the brand.
  - Bing for `"fixpenses"` surfaced no third-party coverage in the captured results.
  - The LinkedIn company page exists (2-10 employees, one-line tagline, no About text).
  - Organization `sameAs` lists only LinkedIn.
  - Reddit could not be queried from this environment (the fetch was refused). Check it manually with site:reddit.com "fixpenses" in r/dubai, r/UAE and r/abudhabi.
- **Why it matters:** For AI citations, YouTube mentions (~0.74 correlation), Reddit and Wikipedia/Wikidata matter far more than backlinks (~0.27). ChatGPT and Copilot will not recommend a brand they cannot verify elsewhere, even when its own pages rank.
- **Fix:**
  - (a) Publish 3-5 short YouTube walkthroughs that match the blog topics, such as "UAE gratuity calculation in 2 minutes" and "Tabby vs Tamara vs 0% plan". Embed each one in its post.
  - (b) Answer questions in r/dubai and r/UAE on gratuity, rent cheques and BNPL from a disclosed founder account. Link to the guide only when it helps.
  - (c) Claim profiles on Trustpilot, Product Hunt, G2/Capterra and AlternativeTo, and add each URL to `Organization.sameAs`.
  - (d) Create a Wikidata item for Fixpenses (instance of: software / mobile app, developer Devtrone FZE LLC, country UAE, official website) once at least one independent source exists. Add a Crunchbase profile.
  - (e) Pitch the data-led posts (rent-cheque cost gap, AED 10k budgets) to UAE outlets such as Gulf News, Khaleej Times and The National for independent mentions.
- **Effort:** Ongoing; 2-4 weeks to set up profiles and the first videos.

### 2. Author entity is weak for YMYL money content (High)
- **Evidence:** Every Article has `"author":{"@type":"Person","name":"Habib"}`, with a first name only, no `url`, no `sameAs` and no link to the founder entity. The visible byline is just "Habib" and is not linked to a bio page. The Organization schema calls him "Habib Abdul Qadoos", Founder, with a LinkedIn sameAs, so the two Person records are not connected. The posts give UAE labour-law, credit and BNPL guidance with no stated credentials or review process.
- **Fix:**
  - Use the full name in the byline and link it to an author page such as /about#habib or /authors/habib.
  - In Article schema, reference the founder entity: `"author":{"@type":"Person","@id":"https://fixpenses.com/#founder","name":"Habib Abdul Qadoos","url":"https://fixpenses.com/about","sameAs":["https://www.linkedin.com/in/habibq/"]}`, and give the founder Person in the Organization block the same `@id`.
  - Add a one-line "How we check figures" note linking to an editorial-policy section on /about. For gratuity and card-interest posts, consider a "Reviewed by" line from a named HR or finance professional.
- **Effort:** 2-3 hours.

### 3. Comparison and cost posts open with a disclaimer or a story instead of the answer (Medium)
- **Evidence:** The first 60 words of /blog/tabby-vs-tamara-vs-bank-installments are "Figures checked September 2026. Bank and provider fees change... At most UAE checkouts you now get three ways..." The verdict only arrives at the "Which should you choose?" H2, about halfway down. /blog/0-installment-plans-uae and /blog/credit-card-statement-cycle-uae have the same pattern. The best-apps post opens with the disclosure, then a story. No paragraph in any post falls in the 134-167-word passage range that AI systems cite most (average 36-43 words, max 117). Answers are spread over several short paragraphs, so no single block stands on its own.
- **Fix:**
  - Move the freshness note below the intro, or into the date line.
  - Add a 40-60 word "Short answer" block right under the H1. Example for Tabby vs Tamara: "For a 4-payment plan paid on time, Tabby and Tamara both cost AED 0; Tamara charges no late fees while Tabby's UAE Pay in 4 can add a late charge. A bank 0% plan suits purchases you need 6-24 months to repay, but usually adds a processing fee (e.g. AED 51.45 at Emirates NBD)."
  - Under each key H2, merge the 2-4 related short paragraphs into one self-contained 130-170 word passage that names the subject explicitly ("UAE gratuity", not "it").
- **Effort:** 3-4 hours across 10 posts.

### 4. Little multi-modal content (Medium)
- **Evidence:** Each post has 1 hero image (alt text = title) plus related-post thumbnails. There are no charts, diagrams, video, or interactive tools. The gratuity post has 0 tables, even though it has 6 worked examples. Formulas sit in a blockquote (`Gratuity = ((basic / 30) x ...)`).
- **Fix:**
  - Build an SSR-rendered gratuity calculator at /tools/gratuity-calculator, with the formula and its result visible in the HTML, and a rent-cheque cost calculator. Calculators attract links and citations for the "how to calculate" queries this blog targets.
  - Put the 6 gratuity examples in a table (scenario | basic | years | days | gratuity AED).
  - Add one annotated chart per post, such as a statement-cycle timeline or a cheque-count cost bar. Use descriptive alt text and a caption that states the takeaway.
  - Embed the YouTube videos from finding 1.
- **Effort:** Tables 1 hour; calculators 1-2 days each.

### 5. A feature page implies automatic sync, which contradicts the no-bank-login positioning (Medium)
- **Evidence:** /features/credit-card-management says "Fixpenses pulls every card into one dashboard... without logging into each bank separately" and "Add your cards once, and Fixpenses keeps the details current from there". The homepage, llms.txt and FAQ say the user adds balances manually and that Fixpenses never connects to banks. The H2 "Never Miss a Bill Date with Automatic Payment Reminders" adds to the ambiguity. AI answers summarise across pages and may tell users Fixpenses syncs with UAE banks. That is a factual error about a finance product.
- **Fix:** Reword to "Add each card once with its limit and billing dates; Fixpenses calculates the due date and amount from the transactions you log." Use the same manual-entry wording on every feature page, in the SoftwareApplication `description` and in llms.txt.
- **Effort:** 30 minutes.

### 6. Homepage has no plain definition of what Fixpenses is (Medium)
- **Evidence:** The H1 is a slogan ("Know what's due. Track every dirham."). "Fixpenses is..." does not appear anywhere in the homepage's visible text. The definition exists only in meta and schema descriptions, and on /about ("Fixpenses is personal finance management software for people living and earning in the Emirates..."). The /features/expense-tracking H2 "What Is Expense Tracking Software?" is answered with "Fixpenses replaces scattered notes..." instead of a definition.
- **Fix:**
  - Add a visible one-sentence entity definition under the homepage H1: "Fixpenses is a personal finance app for UAE residents that tracks credit cards, bank accounts, bills and taksit installments in AED, without connecting to your bank."
  - Start each "What is X?" section with a real definition ("Expense tracking software is...").
- **Effort:** 30 minutes.

### 7. robots.txt makes no explicit choice per AI crawler (Low-Medium)
- **Evidence:** There is a single `User-Agent: *` group, so every AI bot is allowed implicitly. The table shows what each crawler controls and its status today.

| Crawler | Controls | Status now |
|---|---|---|
| OAI-SearchBot | ChatGPT Search citations | Allowed (implicit) |
| ChatGPT-User | Live fetches when a user asks ChatGPT | Allowed |
| GPTBot | OpenAI model training only (not ChatGPT Search) | Allowed |
| Claude-SearchBot / Claude-User | Claude search and user fetches | Allowed |
| ClaudeBot | Anthropic training only | Allowed |
| PerplexityBot / Perplexity-User | Perplexity index and live fetch | Allowed |
| Google-Extended | Gemini/Vertex training and grounding only. Does not affect Google Search or AI Overviews (those follow Googlebot) | Allowed |
| Applebot-Extended | Apple Intelligence training only. Siri/Spotlight follow Applebot | Allowed |
| CCBot | Common Crawl (training corpora) | Allowed |
| Bytespider | ByteDance training | Allowed |

- **Fix:** The current setup is not harmful. For a young brand, allowing training crawlers helps the brand enter model knowledge, so keeping GPTBot, ClaudeBot, Google-Extended and CCBot allowed is reasonable. Still, make the policy explicit. Add named groups for the search bots (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User) and consider blocking Bytespider. It brings no search visibility and crawls heavily.
- **Caution:** A crawler that matches a named group ignores the `*` group completely. Every named group must repeat all the `Disallow:` lines (/dashboard, /api/, /billing and so on), or app routes become crawlable for that bot.
- **Effort:** 30 minutes.

### 8. llms.txt is valid but stale and incomplete (Low)
- **Evidence:** /llms.txt returns 200 text/plain, 1,303 bytes, and follows the spec: H1, blockquote summary, H2 link sections. Problems:
  - The "Guides" section lists only 1 of 10 posts. Gratuity, rent cheques, Tabby vs Tamara, AED 10k budget, emergency fund, sinking funds, card cycle, 0% plans and best apps are missing.
  - Feature links have no descriptions.
  - Important facts are missing: web app only today, iOS/Android coming soon, manual entry, 14-day Premium trial, 17 currencies.
  - /llms-full.txt returns 404 (optional).
- **Context:** Google does not use llms.txt for Search or AI Overviews. Other AI platforms make limited, unconfirmed use of it. Expect little impact, but keep it accurate because it is cheap to maintain.
- **Fix:** Generate llms.txt from the CMS or post list at build time so new posts appear automatically. Give each link a one-line description that answers its question, for example "Gratuity calculation UAE: 21 days' basic per year for years 1-5, 30 days after, capped at 2 years' wages". Add a "Key facts" section.
- **Effort:** 1 hour (build-time generation).

### 9. A fact-checking control is worth formalising (Low)
- **Evidence:** I spot-checked the Tabby late-fee claim. The post correctly says that Tabby's December 2023 no-late-fee change applied only to Saudi Arabia, which matches the linked Tabby newsroom page. The posts are accurate, but provider fees change often. Only 3 posts carry a "Figures checked" date, and `dateModified` equals `datePublished` on most posts.
- **Fix:** Use the same visible "Last reviewed: <date>" line on every post. Update `dateModified` only after a real review, and re-check fee tables every quarter: Tabby, Tamara, Emirates NBD KFS, and AECB.
- **Effort:** Process; 15 minutes per post per quarter.

### 10. Pages are uncacheable, which slows crawler responses (Low for GEO)
- **Evidence:** `cache-control: private, no-cache, no-store`, `x-vercel-cache: MISS` (region iad1). Already reported in the technical findings. Every AI crawler request triggers a full server render.
- **Fix:** See the technical findings: move the session-dependent SubscriptionBanner out of the root layout so marketing and blog routes can be static or ISR.

## Top 5 highest-impact changes

| # | Change | Impact | Effort |
|---|---|---|---|
| 1 | Build off-site entity presence: YouTube walkthroughs, disclosed Reddit answers, Trustpilot/Product Hunt/Crunchbase/Wikidata, all added to `sameAs` | High | Ongoing; 2-4 weeks to set up |
| 2 | Full-name author entity linked to the founder `@id` and a bio/editorial-policy page | High | 2-3 hours |
| 3 | 40-60 word "Short answer" blocks plus 130-170 word self-contained passages under key H2s | Medium-High | 3-4 hours |
| 4 | SSR gratuity and rent-cheque calculators, plus example tables and charts | Medium-High | 1-2 days each |
| 5 | Fix the "pulls every card / keeps details current" wording and add a visible homepage definition | Medium | 1 hour |

## Structured findings (for audit-data.json, category "AI Search Readiness")

```json
{
  "name": "AI Search Readiness",
  "score": 63,
  "what_works": [
    "Full SSR: article text, tables and FAQs in initial HTML; all 13 tested AI/search user-agents get 200 with full content",
    "robots.txt allows all AI crawlers; only app routes disallowed",
    "Direct answers in opening lines of budget, rent-cheque and gratuity posts",
    "Primary-source citations (UAE labour law articles, u.ae, mohre.gov.ae, aecb.gov.ae, bank KFS, Tabby/Tamara help pages)",
    "TOC, FAQ H2s with question H3s, bottom-line summaries, tables in 7 of 10 posts",
    "Organization, WebSite, Article, BreadcrumbList, SoftwareApplication and FAQPage schema now present",
    "Legacy brand names no longer found on crawled pages"
  ],
  "findings": [
    {"title": "Thin off-site brand/entity footprint", "severity": "High", "description": "No Wikipedia/Wikidata entity, no Trustpilot profile (404), no YouTube coverage found, Organization sameAs lists only LinkedIn; Reddit could not be checked automatically.", "recommendation": "YouTube walkthroughs embedded in posts, disclosed Reddit participation, review-site/Crunchbase/Wikidata profiles added to sameAs, UAE press pitches."},
    {"title": "Weak author entity on YMYL posts", "severity": "High", "description": "Article author is Person name 'Habib' with no url/sameAs and is not linked to the founder Person in the Organization schema; byline is not linked to a bio.", "recommendation": "Full-name byline linked to a bio page; Article author references the founder @id with LinkedIn sameAs; editorial-policy and reviewed-by lines."},
    {"title": "Comparison posts open with a disclaimer or story, not the answer", "severity": "Medium", "description": "Tabby vs Tamara, 0% plans and card-cycle posts start with 'Figures checked...' plus narrative; verdict appears mid-article; no passages in the 134-167 word range.", "recommendation": "40-60 word Short answer block under H1; consolidate key sections into self-contained 130-170 word passages."},
    {"title": "Little multi-modal content", "severity": "Medium", "description": "One hero image per post; no charts, video or calculators; gratuity post has 0 tables despite 6 worked examples.", "recommendation": "SSR gratuity and rent-cheque calculators, example tables, annotated charts, embedded videos."},
    {"title": "Credit-card feature page implies automatic sync", "severity": "Medium", "description": "'Fixpenses pulls every card into one dashboard' and 'keeps the details current' contradict the manual-entry, no-bank-login positioning; risks AI misstatements.", "recommendation": "Reword to describe manual entry consistently across feature pages, schema and llms.txt."},
    {"title": "No visible entity definition on homepage", "severity": "Medium", "description": "H1 is a slogan; 'Fixpenses is...' is absent from homepage visible text; 'What is expense tracking software?' is not answered with a definition.", "recommendation": "Add a one-sentence definition under the H1; open 'What is' sections with definitions."},
    {"title": "robots.txt has no explicit AI-crawler policy", "severity": "Low", "description": "A single User-Agent * group allows all search and training bots implicitly, including Bytespider.", "recommendation": "Add explicit groups for the search bots, decide on training bots, consider blocking Bytespider; repeat all Disallow lines in each named group."},
    {"title": "llms.txt stale and incomplete", "severity": "Low", "description": "Lists 1 of 10 posts; links have no descriptions; key product facts missing; llms-full.txt 404. Google ignores llms.txt.", "recommendation": "Generate at build time from the post list with one-line answer descriptions and a Key facts section."},
    {"title": "Freshness and review process not uniform", "severity": "Low", "description": "Only 3 posts show 'Figures checked'; dateModified equals datePublished on most posts; fee data changes often.", "recommendation": "Visible Last reviewed date on every post; quarterly fee re-check; update dateModified only after a real review."}
  ]
}
```
