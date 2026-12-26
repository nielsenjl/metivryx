# Changelog

## 2026-12-25 · Claude · branch `feature/full-site` (review only; Jason approved the wording 2026-12-24)
- Required, unticked permission box on the request form, in Jason's approved words. The browser and server both require it. Each request saves the wording version and time (`migrations/0002_consent.sql`, already run on the review database).
- Contact, the confirmation message, Privacy and the alert email now agree with that permission. Sending the form still starts no scan.

## 2026-12-23 · Claude · branch `feature/full-site` (review only)
- L08-01: the build refuses incomplete or invalid release details before writing anything (`scripts/release.mjs`, tests in `test/release.test.mjs`). The built pages did not change.

## 2026-12-23 · Claude · branch `feature/full-site` (review only; Jason approved building G02.1 Draft 2)
- New page `/website-repair-utah/`. Long words now wrap when text is enlarged (all pages). It is `noindex`, not in the sitemap, not linked from other pages, and `src/index.js` answers 404 for it everywhere except the review copy (`SHOW_HELD` is set only in the `previews` block).

## 2026-12-23 · Claude · branch `feature/full-site` (review only; Jason approved these changes)
- L05 findings 09 to 13 applied. Home opens with the small-business message, with the sphere, wordmark and tagline beside it (below it on phones). Home title: "Small Business Website Audits | METIVRYX". Case study left the menus and is linked in context as "our test plan". New headings on Services, Methodology and About.
- The offer is called "Free Website Check" everywhere a visitor sees it, and in the alert email. Internal names (`/api/assessment`, the table, the Turnstile action) are unchanged.
- Requests are deleted after 90 days instead of 365. The Privacy Policy says so, and says that emails are not covered by the automatic deletion.

## 2026-12-23 · Claude · branch `feature/full-site` (review only)
- `http://metivryx.com` now redirects to `https://`. Found in the L02.2 rehearsal: the live site answers plain http with the page itself. The live site changes only when this branch is released.
- L06, corrections from ChatGPT's L05 audit: monitoring is described as planned, not offered; Contact states what the free assessment covers and excludes; Case study description no longer promises results.
- Contact: if the form or its security check cannot load, visitors get their own message with a Try again button and the email address, and keep what they typed. This is separate from "not open yet".
- `site/release.json` is the single release switch for Privacy (company name, date, retention) and for indexing Contact and Privacy. Until it is filled in, Privacy names no company.
- Release checklist: the site can be released with the form closed, then opened after the email and form checks pass.

## 2026-12-22 · Claude · branch `feature/full-site` (review only; Jason approved building it)
- Free preliminary assessment request form on Contact: `src/assessment.js` (`/api/assessment`), `site/contact.js`, `migrations/0001_assessment_requests.sql`. Turnstile, server checks, hourly limit, saved to D1 first, then an email alert. Submitted website addresses are never fetched. Tests: `node --test test/*.mjs`.
- **Closed on production.** To open, it needs D1 `DB`, `send_email` binding `EMAIL`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET`, `ALERT_TO` and `REQUESTS_OPEN=true`. Set `ALERT_TO` and the secret in Cloudflare, not in this public repo.
- Main buttons now say "Request a free assessment". The content security policy allows Turnstile.
- Phones: smaller sphere so the request button is on the first screen; the pause button no longer covers text, and works while the sphere is scrolled away.
- Review copy connected to its own D1 database, Turnstile widget and email alert (Jason approved). Production has none of these.
- Contact page no longer jumps while loading. Test results, release checklist and undo plan: docs/RELEASE-1.0.md.
- Privacy draft names Metivryx LLC (registration pending) as operator and contact@metivryx.com. Contact and Privacy stay `noindex` until release. 12-month retention is proposed, not confirmed.

## 2026-12-19 · Claude · branch `feature/full-site` (review only, not on main)
- Built Home, Services, Methodology, Case study, About, Contact and Privacy from COPY-DRAFT-v0.2 via `scripts/build-site.mjs`. Shared `site.css`, one H1 per page, unique titles and descriptions, breadcrumb and FAQ structured data, internal links, updated llms.txt.
- Case study, Contact and Privacy are `noindex` and not in the sitemap until ready. No case study numbers; no contact form (nonfunctional form not shown).
- Initial Lighthouse results and open issues in docs/PREVIEW-REVIEW.md. Added docs/STATUS.md and approved decisions in CLAUDE.md.

## 2026-12-20 · Claude · branch `preview`
- Imported shared specs from Google Drive: CLAUDE.md, METIVRYX-DESIGN.md v0.1, Web-Audit.md v1.0.
- Added docs/ARCHITECTURE.md (proposal: Astro static + Cloudflare Pages, performance budgets, security headers). **Pending approval.**
- Added Neural Core prototype v0.1 (`prototype/neural-core/`): dependency-free WebGL, 5 states, adaptive quality, reduced-motion still frame, static SVG fallback, pause control, offscreen pause, context-loss handling. **Pending approval.**
- Cloudflare: Worker `metivryx` (Workers Builds, static assets via `wrangler.jsonc`). Builds branch is `preview` for now; switch the production branch to `main` before launch. Added a 404 page.

## 2026-12-20 · Claude · branch `main` (approved by Jason: "make it live")
- Live landing page in `public/`: Neural Core hero (idle state, no demo controls), wordmark, tagline, "full site coming soon" line, pause button. Canonical https://metivryx.com/, robots.txt, sitemap.xml, security headers.
- wrangler.jsonc on main serves `./public`; the `preview` branch keeps the prototype with demo controls.
- Cloudflare production branch switched from preview to main.

## 2026-12-20 · Claude · `main` (Jason approved SEO phase 1)
- `src/index.js` edge worker: 301 www.metivryx.com, metivryx.ai, www.metivryx.ai → https://metivryx.com (path + query kept); workers.dev preview addresses get `X-Robots-Tag: noindex`.
- Homepage: Organization + WebSite JSON-LD, favicon.svg, apple-touch-icon.png, 1200×630 og-image.png, Open Graph/Twitter tags, theme-color. Added llms.txt (experiment).
- IndexNow key file public/696fb2dc13d771f59fd2da1342e26ddf.txt (lets Bing, Yandex and others be pinged on updates).
