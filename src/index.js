// Edge entry for metivryx.com. Runs before static assets.
// 1. 301-redirects alternate hostnames to the canonical https://metivryx.com (keeps path + query).
// 2. Marks workers.dev preview addresses noindex so test copies stay out of search results.
// Everything else is served straight from ./public.
const CANONICAL = 'metivryx.com';
const ALIASES = new Set(['www.metivryx.com', 'metivryx.ai', 'www.metivryx.ai']);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (ALIASES.has(url.hostname)) {
      url.hostname = CANONICAL;
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    const res = await env.ASSETS.fetch(request);
    if (url.hostname.endsWith('.workers.dev')) {
      const out = new Response(res.body, res);
      out.headers.set('X-Robots-Tag', 'noindex');
      return out;
    }
    return res;
  },
};
