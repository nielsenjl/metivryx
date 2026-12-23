# Release 1.0: checklist and undo plan

Status: **draft, not approved.** Nothing here happens without Jason's explicit approval of the exact commit.

## Still needed from Jason
- [ ] Metivryx LLC registered with Utah (name chosen by Jason 2026-12-22; do not publish it as an LLC before the filing is approved)
- [ ] 12-month retention confirmed
- [ ] contact@metivryx.com receives mail sent from another address
- [ ] ChatGPT's independent check reviewed
- [ ] Starter price, one-page agreement and payment method (needed before the first paid job, not to open the site)

## Final edits on the branch, once the above is settled
- [ ] Privacy: remove the draft notice, match the exact registered name, add the effective date
- [ ] Remove `noindex` from Contact and Privacy, rebuild, and check both appear in `sitemap.xml`. Case study stays `noindex`.
- [ ] `wrangler.jsonc`: add top-level `vars`, `d1_databases` and `send_email` for the live site. The `previews` block does not apply to it.

## Live setup in Cloudflare (needs approval)
- [ ] New D1 database for live requests, separate from `metivryx-review`; run `migrations/0001_assessment_requests.sql`
- [ ] New Turnstile widget for `metivryx.com` only
- [ ] Production secrets: `TURNSTILE_SECRET` (Jason pastes it) and `ALERT_TO`

## Release
- [ ] Record the approved commit and the current live commit (`ad508fc` when this was written)
- [ ] Merge to `main`. Cloudflare deploys it automatically.
- [ ] Check every page, the redirects (including `http://metivryx.com` to `https://`), security headers, sitemap and the pause button on metivryx.com
- [ ] Send one test request, confirm the alert arrives, then delete that row
- [ ] Submit the sitemap in Search Console

## Undo plan
1. Fastest: Cloudflare > Workers & Pages > metivryx > Deployments > roll back to the previous version.
2. Then revert the merge on `main` so the next build does not bring the problem back.
3. To close only the form: set `REQUESTS_OPEN` to `false`. The rest of the site keeps working.

Rolling back does not delete saved requests.

## Test results, 2026-12-22
Local server with the site's headers and gzip, Lighthouse 13, headless Chromium with **software** graphics, median of three runs. These are lab numbers, not real-visitor data.

| Page | Phone | Desktop | Accessibility | Largest paint (phone) | Layout shift |
|---|---|---|---|---|---|
| Home, animation on | 87 (85 to 87) | 100 (98 to 100) | 100 | 0.75 s | 0 |
| Home, reduced motion | 87 (85 to 88) | 100 | 100 | 0.75 s | 0 |
| Services, Methodology, About, Case study, Privacy | 100 | 100 | 100 | 0.75 s | 0 |
| Contact | 100 | 100 | 100 | 0.75 s | 0 (was 0.16 on desktop, fixed) |

- Home on phone: blocking time 528 ms (509 to 599), about the same with reduced motion. Most of it is the sphere's first draw on software graphics, so it needs a real phone's measurement.
- SEO scores 66 on Contact, Case study and Privacy because they are deliberately `noindex`.
- axe-core (WCAG 2.2 A and AA plus best practices), all pages at 390 and 1366 px: no violations. It could not judge contrast on the gradient buttons by itself.
- Keyboard: every control on Contact is reachable in order with a visible focus ring. No sideways scrolling from 320 to 1366 px.
- Form: 13 server tests pass (`node --test test/*.mjs`). Jason's request on the review copy was accepted and the alert reached his inbox.
- Not done: screen reader testing, real-visitor speed data, and a speed test of the deployed copy.
