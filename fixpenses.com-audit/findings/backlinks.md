# Backlink Profile: fixpenses.com (2026-12-10)

**Score: INSUFFICIENT DATA** (no numeric score). Tier 0 only (Common Crawl + verify crawler). 0 of 7 scoring factors have data; the minimum is 4. A number would be misleading.

## Sources
| Source | Result | Confidence |
|---|---|---|
| Common Crawl web graph (release cc-main-2026-jan-feb-mar) | Domain NOT found: in_crawl=false, in_rankings=false, PageRank/harmonic centrality null | 0.50, domain-level, quarterly |
| Verify crawler | Not run: no known backlink list supplied | n/a |
| Moz / Bing / DataForSEO / Keywords Everywhere | No keys configured | unavailable |
| Homepage HTTP check | 200 OK | direct |

## Unavailable (do not guess)
Referring domain count, anchor text, spam score/toxic ratio, link velocity, follow/nofollow ratio, geo distribution: all unavailable.

## What works
- Site is live (HTTP 200).
- Clean slate: nothing observed suggests a toxic legacy profile. Absence from the graph is not evidence of cleanliness, only of no data.

## Findings
**1. HIGH: No measurable link authority.**
Evidence: absent from the Jan-Mar 2026 Common Crawl graph (no PageRank or harmonic centrality). It is probably too new or has too few inbound links, but this is an inference. The graph is about 9 months old, so newer links would not appear.
Fix: build links (see below), then re-check the next CC release.

**2. HIGH: Backlink monitoring is blind.**
Evidence: only Tier 0 available. Toxicity cannot be assessed.
Fix: add a free Moz API key (2,500 rows/month) to `~/.config/claude-seo/backlinks-api.json`. Register fixpenses.com in Bing Webmaster Tools and Google Search Console (Links report is free and the most accurate source for your own site). Then rerun.

**3. MEDIUM: Toxic-link signals unknown.**
Evidence: no spam score or referring-domain data.
Fix: after the GSC/Moz setup, review for spammy TLDs, foreign-language casinos or pharma, and PBN patterns. Disavow only if clearly manipulative.

**4. MEDIUM: Verification not exercised.**
Fix: when any placements are secured, save the URLs to a file and run `verify_backlinks.py --target https://fixpenses.com --links <file>` to confirm live, dofollow status and anchor.

## Link-building opportunities (UAE fintech; suggestions, not verified for current acceptance)
- **App and software directories:** Product Hunt, AlternativeTo, G2, Capterra, GetApp, SaaSHub, Crunchbase, and the App Store / Google Play listings linking to the site. Check Gulf startup lists such as MENAbytes and Wamda.
- **UAE finance blogs and media:** guest posts or expert quotes for outlets like Wamda, Arabian Business, Gulf News personal-finance sections, Khaleej Times, and finance blogs such as YallaCompare, Souqalmal and Bayut/Dubizzle lifestyle pieces. Pitch data-led content (e.g. "average monthly expenses in Dubai by emirate/nationality").
- **Expat communities:** Reddit r/dubai and r/UAE (genuine participation), Dubai Expats and Expat Woman forums, Facebook groups, and nationality-specific communities (Indian, Pakistani, Filipino, British). Mostly nofollow, but they bring referral traffic and brand mentions.
- **Comparison and roundup sites:** request inclusion in "best budgeting/expense apps in UAE" lists. Find them by searching `best expense tracker app UAE` and `budgeting apps Dubai`, then email the authors.
- **Digital PR and resource pages:** original salary, cost-of-living or remittance data; HARO-style requests (Qwoted, Featured); relocation-guide resource pages; UAE fintech ecosystem lists (DIFC FinTech Hive, Dubai Silicon Oasis, Hub71 mentions where eligible).
- **Own assets:** link from social profiles, GitHub and the founder's LinkedIn.

## Priority actions
1. Set up GSC links, Bing Webmaster and Moz (Critical for visibility).
2. Submit to 10 to 15 directories (quick wins).
3. Publish one linkable data asset and pitch 20 UAE outlets.
4. Re-run Common Crawl next quarter and compare.

Note: automated validator not run, since no numeric score or report data was produced. Related: run `/seo technical` for crawlability and `/seo content` for E-E-A-T.
