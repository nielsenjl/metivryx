// Free Website Check requests: POST /api/assessment (submit), GET (is the form open?).
// Order: check input, verify Turnstile, limit repeats, save to D1, then email an alert.
// The submitted website address is stored as text only. Nothing here ever fetches it.
//
// Needs, all set in Cloudflare and never in this public repo:
//   DB (D1), EMAIL (send_email), TURNSTILE_SITE_KEY, TURNSTILE_SECRET, ALERT_TO, REQUESTS_OPEN="true"
// If the database, Turnstile or REQUESTS_OPEN is missing, the form reports that requests are closed.
const FROM = { email: 'contact@metivryx.com', name: 'METIVRYX website' };
const MAX_BODY = 12_000;
const HOURLY_LIMIT = 5;
const HOUR = 3600;
const DAY = 24 * HOUR;
export const RETENTION_DAYS = 90; // the Privacy Policy states this number: keep site/release.json the same
const RETENTION = RETENTION_DAYS * DAY;
// The permission a visitor gives on the form, approved word for word by Jason (2026-12-24).
// Change the wording only with approval, and give it a new version: the version is saved with each request.
export const CONSENT_VERSION = '2026-12-24';
export const CONSENT_TEXT = 'I confirm that I own or am authorized to represent this website. I authorize METIVRYX to perform a limited, non-intrusive review of the public page provided, including automated checks. No changes will be made to my website.';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const now = () => Math.floor(Date.now() / 1000);
const isOpen = (env) => env.REQUESTS_OPEN === 'true' && !!(env.DB && env.TURNSTILE_SECRET && env.TURNSTILE_SITE_KEY);
const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' },
});

// One line of text: control characters and runs of spaces become a single space.
const line = (v) => (typeof v === 'string' ? v.replace(/[\s\p{Cc}]+/gu, ' ').trim() : '');
// Several lines of text: keep line breaks, drop other control characters.
const block = (v) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim() : '');

export function parseWebsite(value) {
  const text = line(value);
  if (!text || text.length > 500) return null;
  let url;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
  if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/i.test(url.hostname)) return null;
  return url.href.length <= 600 ? url.href : null;
}

export function validate(input) {
  const errors = {};
  const data = { name: line(input.name), email: line(input.email), business: line(input.business), goals: block(input.goals) };
  if (!data.name) errors.name = 'required';
  else if (data.name.length > 100) errors.name = 'long';
  if (!data.email) errors.email = 'required';
  else if (data.email.length > 254 || !/^[^\s@<>()[\]\\,;:"]+@([a-z0-9-]+\.)+[a-z0-9-]{2,}$/i.test(data.email)) errors.email = 'invalid';
  if (!line(input.website)) errors.website = 'required';
  else if (!(data.website = parseWebsite(input.website))) errors.website = 'invalid';
  if (data.business.length > 150) errors.business = 'long';
  if (data.goals.length > 2000) errors.goals = 'long';
  // The ticked box sends the version of the wording that was on the page.
  if (input.consent !== CONSENT_VERSION) errors.consent = 'required';
  return { data, errors };
}

async function passesTurnstile(env, token, ip, hostname) {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip || undefined }),
    signal: AbortSignal.timeout(8000),
  });
  const out = await res.json();
  return out.success === true && out.hostname === hostname && out.action === 'assessment';
}

async function hashIp(env, ip, day) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(env.TURNSTILE_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`assessment-limit|${day}|${ip}`));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Sends one alert and records it. A failure leaves notified_at empty, so the daily job tries again.
async function sendAlert(env, row) {
  if (!env.EMAIL || !env.ALERT_TO) return;
  try {
    await env.EMAIL.send({
      to: env.ALERT_TO,
      from: FROM,
      replyTo: row.email,
      subject: `New Free Website Check request: ${new URL(row.website).hostname}`,
      text: [
        `Name: ${row.name}`, `Email: ${row.email}`, `Website: ${row.website}`, `Business: ${row.business || '(not given)'}`,
        '', 'Goals:', row.goals || '(not given)', '',
        row.consent_at
          ? `Permission box ticked ${new Date(row.consent_at * 1000).toISOString()} (wording ${row.consent_version}).`
          : 'No permission recorded. Do not test.',
        'Nothing has been scanned. Jason approves each check before it runs. It covers a limited review of this one page and no changes.', `Reference: ${row.id}`,
      ].join('\n'),
    });
    await env.DB.prepare('UPDATE assessment_requests SET notified_at = ? WHERE id = ?').bind(now(), row.id).run();
  } catch (e) {
    console.error('assessment alert failed', row.id, e?.code || e?.name); // no personal data in logs
  }
}

async function submit(request, env, ctx, url) {
  if (request.headers.get('Origin') !== url.origin) return json(403, { error: 'failed' });
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') || '')) return json(415, { error: 'failed' });
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) return json(413, { error: 'long' });
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json(413, { error: 'long' });
  let input;
  try { input = JSON.parse(raw); } catch { return json(400, { error: 'failed' }); }
  if (!input || typeof input !== 'object' || !UUID.test(input.id)) return json(400, { error: 'failed' });

  const { data, errors } = validate(input);
  if (Object.keys(errors).length) return json(422, { error: 'fields', fields: errors });

  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (!(await passesTurnstile(env, input.token, ip, url.hostname))) return json(403, { error: 'challenge' });

  const id = input.id.toLowerCase();
  if (await env.DB.prepare('SELECT 1 FROM assessment_requests WHERE id = ?').bind(id).first()) return json(200, { ok: true });

  const t = now();
  const ipHash = await hashIp(env, ip, Math.floor(t / DAY));
  const row = { id, ...data, consent_version: CONSENT_VERSION, consent_at: t };
  // Count and insert in one statement, so requests sent at the same moment cannot slip past the limit.
  const saved = await env.DB.prepare(
    `INSERT INTO assessment_requests (id, created_at, name, email, website, business, goals, ip_hash, consent_version, consent_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?11, ?2
     WHERE (SELECT COUNT(*) FROM assessment_requests WHERE ip_hash = ?8 AND created_at > ?9) < ?10
     ON CONFLICT (id) DO NOTHING`,
  ).bind(id, t, row.name, row.email, row.website, row.business || null, row.goals || null, ipHash, t - HOUR, HOURLY_LIMIT, CONSENT_VERSION).run();
  if (!saved.meta.changes) {
    const twin = await env.DB.prepare('SELECT 1 FROM assessment_requests WHERE id = ?').bind(id).first();
    return twin ? json(200, { ok: true }) : json(429, { error: 'rate' });
  }
  ctx.waitUntil(sendAlert(env, row));
  return json(201, { ok: true });
}

export async function handleAssessment(request, env, ctx, url) {
  const open = isOpen(env);
  if (request.method === 'GET') {
    return json(200, { open, siteKey: open ? env.TURNSTILE_SITE_KEY : null, review: url.hostname.endsWith('.workers.dev') });
  }
  if (request.method !== 'POST') return json(405, { error: 'failed' });
  if (!open) return json(503, { error: 'closed' });
  try {
    return await submit(request, env, ctx, url);
  } catch (e) {
    console.error('assessment request failed', e?.name);
    return json(500, { error: 'failed' });
  }
}

// Daily: delete requests older than RETENTION_DAYS, clear limit hashes after 24 hours, retry unsent alerts.
export async function dailyJob(env) {
  if (!env.DB) return;
  const t = now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM assessment_requests WHERE created_at < ?').bind(t - RETENTION),
    env.DB.prepare('UPDATE assessment_requests SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < ?').bind(t - DAY),
  ]);
  const { results } = await env.DB.prepare('SELECT * FROM assessment_requests WHERE notified_at IS NULL AND created_at < ? ORDER BY created_at LIMIT 20').bind(t - 300).all();
  for (const row of results) await sendAlert(env, row);
}
