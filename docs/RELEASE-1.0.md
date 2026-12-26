# Release 1.0: checklist and undo plan

Status: **draft, not approved.** Nothing here happens without Jason's explicit approval of the exact commit.

## Still needed from Jason
- [ ] Metivryx LLC registered with Utah (name chosen by Jason 2026-12-22; do not publish it as an LLC before the filing is approved)
- [x] 90-day retention for requests that do not lead to paid work (Jason, 2026-12-23)
- [ ] Who deletes the alert emails of those requests, and when. The daily job covers only the website database.
- [ ] Where client records are kept. Copy a new client's details there before day 90: the daily job deletes every website request at 90 days, including ones that became paid work.
- [ ] contact@metivryx.com receives mail sent from another address
- [ ] ChatGPT's independent check reviewed
- [ ] Starter price, one-page agreement and payment method (needed before the first paid job, not to open the site)

## Final edits on the branch, once the above is settled
- [ ] Fill in `site/release.json`: `operator` (the exact registered name) and `effective` (the release date, YYYY-MM-DD). Then run `node scripts/build-site.mjs`. This one step removes the Privacy draft notice, removes `noindex` from Contact and Privacy, and lists both in `sitemap.xml`. Case study stays `noindex`. If only one is filled in, the name is blank or a placeholder, or the date does not exist, the build stops and writes nothing. It cannot tell whether a name is really registered, so check the spelling against the Utah filing.
- [ ] To change the 90-day retention period, edit `retentionDays` in `site/release.json` and `RETENTION_DAYS` in `src/assessment.js` together. A test fails if they differ.
- [ ] `wrangler.jsonc`: add top-level `vars`, `d1_databases` and `send_email` for the live site. The `previews` block does not apply to it. Leave `REQUESTS_OPEN` at `"false"` for the first release.
- [ ] `node --test test/*.mjs`

## Live setup in Cloudflare (needs approval)
- [ ] New D1 database for live requests, separate from `metivryx-review`; run `migrations/0001_assessment_requests.sql`, then `migrations/0002_consent.sql`
- [ ] New Turnstile widget for `metivryx.com` only
- [ ] Production secrets: `TURNSTILE_SECRET` (Jason pastes it) and `ALERT_TO`

## Release, with the form still closed
- [ ] Record the approved commit and the current live commit (`ad508fc` when this was written)
- [ ] Merge to `main`. Cloudflare deploys it automatically.
- [ ] Every page answers 200 over https. Check security headers and the pause button.
- [ ] `http://metivryx.com/services/?a=1`, and the same path on `www.metivryx.com`, `metivryx.ai` and `www.metivryx.ai` over http and https, each give one 301 to `https://metivryx.com/services/?a=1`. That address answers 200 with no further redirect.
- [ ] No `X-Robots-Tag` header on metivryx.com. `sitemap.xml` parses and lists six pages, each 200, self-canonical and without `noindex`.
- [ ] Contact shows "not open yet".

## Prove the form and email, then open
Email first. These two steps do not need the release.
- [ ] Inbound: Jason sends a message to contact@metivryx.com from an address that is not his own Gmail. Note the time sent, the time it arrived, and whether it was in the inbox or spam.
- [ ] Reply: answer it so the outside person sees contact@metivryx.com as the sender, not a personal address. They confirm it arrived. **A sending route for replies is not set up yet.**

Then the form. Jason approves one made-up request.
- [ ] Set `REQUESTS_OPEN` to `"true"` and deploy
- [ ] Jason sends one request with the name `TEST L08`, an outside email address he controls, and `https://example.com/` as the page
- [ ] One saved row: `npx wrangler d1 execute <live database> --remote --command "SELECT id, created_at, notified_at FROM assessment_requests WHERE name = 'TEST L08'"`. Expect one row with `notified_at` filled in.
- [ ] One alert in the inbox, and its reply address is the outside one
- [ ] Reply to the alert and confirm it arrives outside
- [ ] Remove the test row (`DELETE ... WHERE name = 'TEST L08'`), confirm zero rows, and delete the test emails
- [ ] If any step fails, set `REQUESTS_OPEN` back to `"false"` until it is fixed
- [ ] Next day: confirm the daily job ran (Cloudflare > Workers > metivryx > Logs, 09:17 UTC)
- [ ] Submit the sitemap in Search Console

## Later, separate release: the Utah repair page
Not part of release 1.0. The page ships with the code but answers 404 on the live site.
Needs, in order: the main site released, live form and an outside reply working, confirmed Utah coverage and repair availability, and Jason's approval of the page and offer. Then:
- [ ] Remove `/website-repair-utah` from `HELD` in `src/index.js` and `noindex: true` from the page in `scripts/build-site.mjs`; update the test
- [ ] Add links from Home's repair paragraph and Services > Hands-on implementation and repairs; update `public/llms.txt`
- [ ] Rebuild. Expect seven sitemap entries if nothing else changed. Confirm 200 over https and no `noindex`
- [ ] 30 days later, review Search Console data for this page. Clicks are not leads.

## Undo plan
1. Fastest: Cloudflare > Workers & Pages > metivryx > Deployments > roll back to the previous version.
2. Then revert the merge on `main` so the next build does not bring the problem back.
3. To close only the form: set `REQUESTS_OPEN` to `false`. The rest of the site keeps working.

Rolling back does not delete saved requests.

## Test results, 2026-12-23, approved L06 changes
Same lab setup, median of three runs, software graphics.
- Home, new layout: phone 86 (86 to 87), desktop 99 (98 to 100), accessibility 100, layout shift 0, largest paint on phone 0.76 s, blocking time on phone 550 ms.
- 14 server tests, including deletion just after 90 days and not just before. 27 form checks. axe-core on all 7 pages at 390 and 1366 px: no violations. No sideways scrolling from 320 to 1366 px.
- Release rehearsal with a made-up company name: six sitemap pages, each self-canonical, without `noindex` or placeholders.
- Not done: real phone, real screen reader, live form and email.

## Test results, 2026-12-22 (before the new Home layout)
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
