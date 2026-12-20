# METIVRYX — Website & Neural Core Design Specification

Version 0.1 — proposed design baseline, December 19, 2026

## 1. Mission
Build a premium AI-powered website auditing and intelligent optimization consultancy website. The brand should communicate strategic intelligence, precision, continuous improvement and measurable results. Expandable to AI automation and technology consulting. Do not invent client results, certifications, testimonials or capabilities.

## 2. Visual identity
- Brand: METIVRYX (exact spelling).
- Proposed tagline: Intelligent Optimization. Measurable Results.
- Signature element: METIVRYX Neural Core, an abstract three-dimensional neural particle sphere with orbital paths and interconnected nodes.
- Reference: supplied METIVRYX logo images. Preserve the deep blue/violet identity and premium bold lettering. Treat cinematic glow as inspiration, not a requirement for every UI element.
- Palette: Deep Space #030611; Neural Blue #2455FF; Quantum Violet #873BFF; Platinum #E6EBFF.
- Typography: bold, clean, premium sans-serif wordmark; restrained modern sans-serif body. Use licensed or system fonts.
- Style: futuristic intelligent command interface, inspired by cinematic AI HUDs, but original and restrained. No copied franchise marks or interface assets. Avoid excessive neon, clutter, fake telemetry and unreadable text.
- Keep the wordmark stationary and separate from the animated sphere. Provide simplified icon and monochrome variants later.

## 3. Neural Core component
Implement a genuine 3D particle sphere, not a rotating flat logo or prerecorded video. Use Three.js/WebGL, or React Three Fiber if the existing stack is React and it is justified. Keep rendering independent from business logic.

### Geometry and motion
- Distribute approximately 650–1200 particles using a Fibonacci sphere; tune counts after profiling.
- Use depth-dependent brightness and size, sparse nearest-neighbor connections, and three tilted orbital paths with moving luminous nodes.
- Use blue-to-violet gradients, subtle additive glow and restrained scanning pulses. Avoid heavy postprocessing on mobile.
- Use delta-time-based rotation and smoothly interpolate between states. Orbit paths may rotate independently. Do not rotate text.
- Optional subtle pointer parallax on desktop; never interfere with scrolling or touch.

### State contract
Expose a controlled `state` property with values `idle`, `analyzing`, `optimizing`, `complete`, `error`. Optionally expose actual progress (0–1), accessible status text, and quality settings. State is supplied by the application; the animation must not fabricate progress.

| State | Visual behavior |
| --- | --- |
| Startup | Brief assembly of scattered particles into the sphere; skip for reduced motion |
| idle | Slow rotation, subtle breathing glow, sparse orbital motion |
| analyzing | Scanning band traverses the sphere; nodes illuminate in sequences |
| optimizing | Faster rotation, controlled pulses, particles tighten into a structured arrangement |
| complete | One outward pulse, then settle; show completion only on real success |
| error | Calm stationary sphere and accessible error text; no alarming flashing |

Suggested initial timing: idle revolution 30–45 seconds, analyzing 15–25 seconds, optimizing 8–15 seconds; transitions 400–800 ms. These are starting points, not fixed requirements. Avoid rapid flashing.

### Performance and accessibility
- Use BufferGeometry and batched points/lines; avoid individual mesh per particle.
- Cap device pixel ratio at 2, reduce particle counts and effects on low-powered devices.
- Pause when hidden or offscreen; dispose GPU resources, listeners and animation loops on unmount.
- Respect prefers-reduced-motion; offer a pause control for persistent animation. Provide a static fallback if WebGL fails or is unavailable.
- Canvas is decorative; accessible text communicates real application status via a polite live region. Ensure contrast, keyboard navigation and responsive layout.
- Lazy-load nonessential 3D code and preserve layout space to prevent shifts. Aim for smooth 60 fps desktop and usable 30 fps mobile; measure rather than claim results.

## 4. Proposed website structure
- Home: hero with wordmark, concise value proposition, Neural Core and primary Request an Audit CTA.
- Services: technical SEO/indexing, performance, accessibility, UX, security/configuration review, AI visibility and optimization roadmap. Confirm actual service scope before publishing.
- Methodology: Discover → Analyze → Prioritize → Optimize → Validate. Explain human oversight and evidence-based findings.
- About: mission and expertise; use only verified credentials.
- Contact / Request an Audit: accessible form with website URL, contact details and goals; server-side validation, rate limiting, privacy notice and consent as appropriate.
- Future client dashboard: real audit jobs, status, evidence and reports; do not imply it exists at launch.

## 5. Technical architecture and quality
Inspect the repository and existing stack first. If greenfield, propose a lightweight static-first TypeScript site (Astro or existing React framework), with a client-only Neural Core island. Cloudflare deployment is a proposed option, not a confirmed requirement. Avoid unnecessary dependencies. Keep secrets server-side, use HTTPS, validate inputs, and do not expose private audit data. If adding URL scanning, enforce SSRF protections and authorization boundaries.

Use semantic HTML, descriptive titles and metadata, canonical URLs, sitemap, robots.txt, truthful structured data, social preview assets, and accessible forms. Target WCAG 2.2 AA and good Core Web Vitals (LCP <=2.5s, INP <=200ms, CLS <=0.1 at p75 when field data exists). Test desktop/mobile, keyboard, reduced motion, WebGL failure, and slow connections. Do not sacrifice content visibility for animation.

## 6. Implementation sequence
1. Inspect repository and report proposed stack, file structure and assumptions. Do not overwrite existing work.
2. Build isolated Neural Core demo with manual state selector, then review appearance and motion with Jason.
3. Build responsive landing page and integrate the approved component. Keep demo controls out of production hero unless explicitly wanted.
4. Add approved service content and contact flow. Integrate real job state only when backend exists.
5. Run lint, type checks, build, accessibility and performance tests; provide screenshots and measured results, noting untested items.
6. Prepare preview deployment for review before production release.

## 7. Collaboration rules
This Markdown file is the shared design baseline for Claude and ChatGPT. Update it when decisions are approved; record changes below. Do not silently change brand spelling, palette, core motion or scope. Flag conflicts and propose alternatives. Domain, trademark, hosting, final copy and logo production files are not yet confirmed. The generated logo is a raster concept, not a vector master or implemented animation.

## 8. Acceptance criteria
- Correct METIVRYX spelling and premium blue/violet design.
- Sphere is visibly three-dimensional with independent orbital motion and fixed wordmark.
- All states demonstrable, smoothly transitioning and accurately tied to real status when integrated.
- Static and reduced-motion fallbacks work; no animation-related layout shift or blocked navigation.
- Mobile and desktop tested; build passes; no fabricated claims or fake progress.

## Change log
- v0.1: Initial design and engineering specification; pending user review.
