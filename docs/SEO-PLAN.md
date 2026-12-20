# METIVRYX SEO and AI-visibility plan (proof of concept)

Status: proposal v0.1 (2026-12-20, Claude). Built from CLAUDE.md (SEO, Performance, Audit workflow), METIVRYX-DESIGN.md §5 and Web-Audit.md (check IDs in brackets).

## The idea: metivryx.com is our first case study
We don't claim "#1". Nobody can promise rankings, and CLAUDE.md forbids guaranteed outcomes. Instead we **prove it with public evidence**: we audit our own site with Web-Audit.md, fix it, measure it, and publish the before and after numbers. Prospects can check every number themselves. That is what sets us apart from agencies that only make claims.

## Where we are today (observed 2026-12-20)
| Check | Result |
|---|---|
| Live on metivryx.com and metivryx.ai over HTTPS | PASS |
| robots.txt allows all crawlers; sitemap listed | PASS |
| Cloudflare AI Crawl Control: AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google, Bing) not blocked | PASS |
| Canonical tag → https://metivryx.com/ | PASS |
| metivryx.ai and www show the same page instead of redirecting [HTTP-01, INDEX-12] | FAIL, fix in phase 1 |
| Only one page with about 20 words of text: nothing to rank for yet [COPY-01] | Expected at this stage |
| No structured data, social image or favicon [DATA-01, COPY-15, COPY-16] | Missing |
| Not yet in Google Search Console or Bing Webmaster Tools [INDEX-15] | Missing |
| Lab speed (Lighthouse) and field Core Web Vitals [PERF-01..04] | Not measured yet |

## Phase 1: technical foundation (about 1 day, all free)
1. 301-redirect metivryx.ai, www.metivryx.ai and www.metivryx.com to https://metivryx.com (keep the path).
2. Verify the domain in **Google Search Console** and **Bing Webmaster Tools** (DNS record in Cloudflare) and submit the sitemap. Bing also feeds ChatGPT search and Copilot.
3. Add **Organization + WebSite JSON-LD**: name, URL, logo, and description, with only true facts. Add `sameAs` only for profiles that really exist.
4. Add a favicon and app icons from the logo, plus a 1200×630 social preview image.
5. Turn on **Cloudflare Web Analytics** (free, no cookies) to get real-visitor Core Web Vitals.
6. Add `llms.txt`: a plain summary of who we are and our key pages for AI assistants. It's low cost, but its effect is unproven, so we label it as an experiment.

## Phase 2: content that can rank and be cited (the full site, gate 3)
Static, server-rendered HTML pages (Astro). Each answers one real question, has its own title, description and H1, and links to the others:
- **Home**: what we do, the Neural Core, and a "Request an audit" button.
- **Services**: one section each for Technical SEO & indexing, Performance (Core Web Vitals), Accessibility (WCAG 2.2), AI visibility (being found and cited by ChatGPT, Claude, Perplexity and Google AI Overviews), and Security/configuration review.
- **Methodology**: Discover → Analyze → Prioritize → Optimize → Validate, with human oversight. This comes from Web-Audit.md.
- **Case study: metivryx.com**: our own audit with real Lighthouse runs, Core Web Vitals and checklist results. This is the proof of concept.
- **About**, **Contact / Request an audit** (Turnstile and server-side checks), **Privacy**.
- Write for AI answers [COPY-17]: short, quotable answers near the top of each page, clear definitions, FAQ sections built from real questions, and authorship and dates.

## Phase 3: prove it (ongoing)
- Run Web-Audit.md on metivryx.com in **Baseline** mode, with three Lighthouse runs per page on mobile and desktop and the animation on vs. off [PERF-03/04].
- Publish the result ledger summary on the case-study page. Update it after each release (**Retest** mode).
- Track monthly in Search Console: indexed pages, impressions, clicks and average position for target searches, such as "AI SEO audit", "AI visibility consultant" and "Core Web Vitals audit". Also check whether ChatGPT, Claude and Perplexity name or cite us when asked. Report real numbers only.
- Off-site trust: a LinkedIn company page, a Google Business Profile if it fits (service-area business), and a few honest directory and partner listings. No bought links.

## Targets (measured, not promised)
- Lighthouse: aim for 100 in Performance, Accessibility, Best Practices and SEO on every page, mobile and desktop.
- Field Core Web Vitals at p75: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.
- 100% of intended pages indexed within 4 weeks of launch.
- WCAG 2.2 AA with zero known failures.

## Decisions for Jason
1. Approve phase 1 (it changes the live site: redirects, icons, structured data).
2. Confirm the services list and any real credentials or experience to show on About. We publish nothing unverified.
3. Which Google account to use for Search Console.
