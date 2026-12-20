# Changelog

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
