# METIVRYX: architecture, performance and security plan

Status: **proposal v0.1, waiting for Jason's approval** (2026-12-20, Claude).
Read with `METIVRYX-DESIGN.md` (design baseline), `../CLAUDE.md` (build rules) and `Web-Audit.md` (audit checklist).

## 1. Recommended architecture

| Layer | Choice | Why |
|---|---|---|
| Site framework | **Astro (static output), TypeScript** | Every page is plain HTML at build time, so it is fast, crawlable and good for search and AI readers. It ships no JavaScript unless a component needs it. |
| Neural Core | **Dependency-free WebGL module + `<metivryx-neural-core>` custom element** (see `prototype/neural-core/`) | About 7 KB gzipped, compared with about 170 KB gzipped for Three.js. It loads as an Astro island (`client:visible`) after the text, so the headline and the "Request an audit" button never wait for 3D. |
| Styling | Plain CSS with custom properties (brand tokens) | No CSS framework to download. Critical CSS is inlined by Astro. |
| Fonts | The wordmark is inline SVG. Body text uses system fonts at launch, or one self-hosted, subset variable font if we pick one later. | No font request blocks the first paint, and there is no layout shift from font swaps. |
| Hosting | **Cloudflare Pages, free plan** | Global CDN, HTTPS, preview URLs for every branch, `_headers` and `_redirects` files. |
| Forms (later) | Pages Function (`/functions/api/audit-request.ts`) + **Cloudflare Turnstile** (free) + **Resend** (free tier) for email | Server-side validation, rate limiting and spam protection, with no third-party form scripts. |
| Analytics (later) | **Cloudflare Web Analytics** (free, cookieless) | Privacy-friendly with no consent banner needed for this tool. Google Search Console for indexing. |
| Domains | Pick **one canonical domain**; the other 301-redirects to it. Recommendation: `metivryx.com` canonical, `metivryx.ai` redirects (keeps the full path). | Prevents duplicate content and splits in search ranking. Decision for Jason. |

### Branches and environments
- `main` = production. Nothing is merged without Jason's approval.
- `preview` (and feature branches) = Cloudflare preview at `<branch>.<project>.pages.dev`. Preview responses send `X-Robots-Tag: noindex`.
- GitHub is the source of truth for code and specs. Google Drive holds reference copies and the raster logo concepts.

### Proposed repo layout (after prototype approval)
```
/CLAUDE.md                 shared build rules (Claude + ChatGPT)
/docs/                     METIVRYX-DESIGN.md, ARCHITECTURE.md, Web-Audit.md, CHANGELOG.md
/prototype/neural-core/    standalone prototype (this review)
/site/                     Astro project (added in delivery gate 3)
  src/components/NeuralCore.astro   wraps the approved module
  src/pages/ index, services, methodology, about, contact, privacy
  public/_headers, _redirects, robots.txt
  functions/api/           Pages Functions (forms, later)
```

## 2. Performance plan

Budgets per page (mobile, compressed): **HTML+CSS ≤ 35 KB, JS ≤ 25 KB before the Neural Core, Neural Core ≤ 12 KB, LCP image none (text is the LCP).** Targets: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75.

How the Neural Core stays fast:
- One WebGL context, batched points and lines (5 draw calls). No per-particle objects, no post-processing.
- Adaptive quality: low/medium/high tiers picked from device hints (Save-Data, memory, cores, touch). If frames run slower than ~38 fps, it draws fewer particles and lowers resolution.
- Pixel ratio capped (1 / 1.5 / 2 by tier).
- Stops completely when off screen (IntersectionObserver), when the tab is hidden, when paused, and under `prefers-reduced-motion` (shows one still frame).
- Fixed `aspect-ratio` box plus an inline SVG poster, so there is no layout shift and something shows before the script runs.
- Loaded as a module after the content (`client:visible` on the real site).
- Handles WebGL context loss and restore, and frees all GPU buffers on removal.

Measured so far (prototype, headless Chrome with a *software* renderer, 1280×900): steady 60 fps at the medium tier (900 particles, 137 connections). The module is 26 KB raw, 9 KB gzipped, ~7 KB minified and gzipped. **Not yet measured:** real phones, low-end Android, Safari/iOS, Lighthouse on the deployed preview. These are required before launch (Web-Audit PERF-03/04).

## 3. Security plan

- **Headers** (Cloudflare `_headers`): strict CSP (`default-src 'self'`, no inline scripts on the real site), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` denying camera, mic, location and similar, `frame-ancestors 'none'`.
- **No secrets in the repo.** Resend and Turnstile keys live in Cloudflare encrypted environment variables.
- **Forms:** validate on the server, rate limit per IP, use Turnstile, store nothing we don't need, and send a privacy notice with consent wording.
- **Future "scan my site" feature:** must block SSRF: no private, loopback or link-local IPs, re-check after every redirect and DNS lookup, time and size limits, only authorized scope. Not part of the launch.
- **Dependencies:** keep them minimal, Dependabot alerts on, and lockfile committed.
- **Repository visibility:** the repo is currently **public**. CLAUDE.md and Web-Audit.md are internal playbooks. Recommendation: make the repo private (Cloudflare Pages works with private repos on the free plan).
- **Honest claims:** no fake testimonials, scores, certifications or "live audit" visuals. Demo states are labeled as demos.

## 4. Open decisions for Jason
1. Approve or change the Neural Core look and motion (prototype).
2. Approve Astro + Cloudflare Pages.
3. Canonical domain: `.com` (recommended) or `.ai`.
4. Final logo direction (Concept 01 matches the spec best: the sphere sits above a separate stationary wordmark).
5. Repo public or private.
