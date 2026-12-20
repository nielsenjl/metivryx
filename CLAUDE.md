# METIVRYX — Claude development instructions

Read METIVRYX-DESIGN.md, Web-Audit.md and Brand/Logo-Concept-*.png before implementation. Treat them as shared project references. Jason approves design and architecture; Claude and ChatGPT collaborate through version-controlled specifications.

## Mission
Build a premium AI-powered website auditing and intelligent optimization consultancy. Our own website must demonstrate the quality we sell. Do not invent testimonials, audit results, certifications or AI capabilities.

## Neural Core
Build a standalone prototype first: a blue/violet 3D particle sphere, neural connections, orbiting nodes, restrained scan beams and premium stationary METIVRYX wordmark. Use Three.js/WebGL with a lightweight static fallback. States: idle, analyzing, optimizing, complete, error. Smooth transitions; actual backend events drive production states. Demo states must be labeled. Provide pause and reduced-motion support. Never block navigation or content while rendering. Use adaptive particle counts, capped device pixel ratio, batched geometry, pause offscreen/hidden, dispose resources and handle context loss. Load graphics asynchronously after essential content. Test on mobile and low-power devices.

## Website architecture
Propose Astro or another static-first TypeScript stack and Cloudflare deployment; explain tradeoffs before committing. Keep animation isolated from semantic HTML. Homepage: clear value proposition, Neural Core, audit CTA, services, methodology, contact. Add services, about, contact, privacy and methodology pages. No fake claims. Build a staging preview before production.

## Optimization acceptance criteria
- Target field Core Web Vitals at 75th percentile: LCP <=2.5s, INP <=200ms, CLS <=0.1. Use lab tests before launch and field monitoring when available. Report actual results, not assumed scores.
- Set performance budgets; compare with animation enabled and disabled. Optimize images (AVIF/WebP), responsive sizes, font subsets, caching, compression, code splitting and third-party scripts.
- SEO: semantic headings, unique titles/descriptions, canonical URLs, XML sitemap, robots rules, valid structured data, internal links, redirects and crawlable server-rendered content. Keep staging out of search indexes; verify production indexing configuration.
- Accessibility: target WCAG 2.2 AA; keyboard navigation, visible focus, contrast, labels, reduced motion, meaningful status text, screen-reader testing. Animation is not the sole status indicator.
- Security: HTTPS, appropriate CSP and headers, server-side validation, rate limits, secret management, dependency checks, privacy-minimizing analytics. For URL audit endpoints prevent SSRF, including private/link-local addresses, redirects and DNS rebinding; enforce scope and resource limits.
- Audit workflow: authorized scope, baseline evidence, prioritized findings, remediation plan, approved changes, regression tests, before/after measurement. Use Web-Audit.md as the checklist; distinguish observed evidence from inference and unavailable data. Never claim a live audit when showing mock data.
- Conversion: clear request-an-audit CTA, accessible contact form, minimal friction, meaningful privacy-respecting analytics. No guaranteed rankings or outcomes.

## Delivery gates
1. Review references and propose architecture, budget and risks.
2. Deliver interactive Neural Core prototype with state controls for Jason's approval.
3. Build responsive homepage and static pages in a feature branch.
4. Audit using Web-Audit.md; provide reproducible Lighthouse, accessibility and browser test evidence.
5. Integrate real audit services only after scope, access and security approval.
6. Open PR with screenshots, test results, rollback plan and documented changes. Do not deploy without approval.

Maintain a changelog and update shared specifications after approved decisions. GitHub should be the source of truth for code and versioned specifications; Google Drive holds shared reference copies. Do not silently diverge from the brand or overwrite approved assets.
