# Changelog

## 2026-12-20 · Claude · branch `preview`
- Imported shared specs from Google Drive: CLAUDE.md, METIVRYX-DESIGN.md v0.1, Web-Audit.md v1.0.
- Added docs/ARCHITECTURE.md (proposal: Astro static + Cloudflare Pages, performance budgets, security headers). **Pending approval.**
- Added Neural Core prototype v0.1 (`prototype/neural-core/`): dependency-free WebGL, 5 states, adaptive quality, reduced-motion still frame, static SVG fallback, pause control, offscreen pause, context-loss handling. **Pending approval.**
- Cloudflare: Worker `metivryx` (Workers Builds, static assets via `wrangler.jsonc`). Builds branch is `preview` for now; switch the production branch to `main` before launch. Added a 404 page.
