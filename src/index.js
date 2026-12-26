// Edge entry for metivryx.com. Runs before static assets.
// 1. 301-redirects alternate hostnames and plain http to the canonical https://metivryx.com (keeps path + query).
// 2. Marks workers.dev preview addresses noindex so test copies stay out of search results.
// 3. Handles assessment requests at /api/assessment (src/assessment.js).
// Pages in HELD answer 404 everywhere except the review copy, so they can't go out with a release by accident.
// Everything else is served straight from ./public.
import { handleAssessment, dailyJob } from './assessment.js';

const CANONICAL = 'metivryx.com';
const ALIASES = new Set(['www.metivryx.com', 'metivryx.ai', 'www.metivryx.ai']);
const HELD = ['/website-repair-utah']; // built and approved for review only

// Compares what the file server would look up, so encoded letters, capitals or doubled slashes don't slip past.
const isHeld = (pathname) => {
  let p = pathname;
  try { p = decodeURIComponent(p); } catch { /* keep as sent */ }
  p = p.toLowerCase().replace(/[\\/]+/g, '/');
  return HELD.some((h) => p.startsWith(h));
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (ALIASES.has(url.hostname) || (url.hostname === CANONICAL && url.protocol === 'http:')) {
      url.hostname = CANONICAL;
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/api/assessment') return handleAssessment(request, env, ctx, url);
    let res;
    if (env.SHOW_HELD !== 'true' && isHeld(url.pathname)) {
      const missing = await env.ASSETS.fetch(new Request(new URL('/__not-found__', url), request));
      res = new Response(missing.body, { status: 404, headers: missing.headers });
    } else res = await env.ASSETS.fetch(request);
    if (url.hostname.endsWith('.workers.dev')) {
      const out = new Response(res.body, res);
      out.headers.set('X-Robots-Tag', 'noindex');
      return out;
    }
    return res;
  },
  async scheduled(event, env) {
    await dailyJob(env);
  },
};
