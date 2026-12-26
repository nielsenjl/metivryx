// Run: node --test test/*.mjs   (Node 22.5+, no packages needed). All data is made up; nothing leaves this machine.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker from '../src/index.js';
import { parseWebsite, RETENTION_DAYS, CONSENT_VERSION, CONSENT_TEXT } from '../src/assessment.js';

const schema = ['0001_assessment_requests', '0002_consent'].map((n) => readFileSync(new URL(`../migrations/${n}.sql`, import.meta.url), 'utf8')).join('\n');
const ORIGIN = 'https://metivryx.com';
let db, env, sent, emailFails, turnstile, verifyCalls, waits;

// Small stand-in for the D1 calls the worker uses.
const d1 = (sql) => ({
  prepare: (q) => {
    const make = (args) => ({
      bind: (...a) => make(a),
      first: async () => sql.prepare(q).get(...args) ?? null,
      all: async () => ({ results: sql.prepare(q).all(...args) }),
      run: async () => ({ meta: { changes: Number(sql.prepare(q).run(...args).changes) } }),
    });
    return make([]);
  },
  batch: async (list) => { for (const s of list) await s.run(); },
});
const rows = () => db.prepare('SELECT * FROM assessment_requests').all();
const body = (over = {}) => ({ id: randomUUID(), token: 'ok', name: 'Test Person', email: 'person@example.com', website: 'example.com', business: '', goals: 'Faster\npages', consent: CONSENT_VERSION, ...over });
async function post(data, { headers = {}, origin = ORIGIN, ip = '203.0.113.5', raw } = {}) {
  const res = await worker.fetch(new Request(`${ORIGIN}/api/assessment`, {
    method: 'POST', body: raw ?? JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': ip, ...headers },
  }), env, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  return [res.status, await res.json()];
}

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec(schema);
  sent = []; waits = []; verifyCalls = 0; emailFails = false;
  turnstile = { success: true, hostname: 'metivryx.com', action: 'assessment' };
  env = {
    DB: d1(db), TURNSTILE_SECRET: 'test-secret', TURNSTILE_SITE_KEY: 'test-site', REQUESTS_OPEN: 'true', ALERT_TO: 'owner@example.com',
    EMAIL: { send: async (m) => { if (emailFails) throw Object.assign(new Error('x'), { code: 'E_DELIVERY_FAILED' }); sent.push(m); return { messageId: '1' }; } },
    ASSETS: { fetch: async () => new Response('page') },
  };
  globalThis.fetch = async (url) => {
    assert.equal(String(url), 'https://challenges.cloudflare.com/turnstile/v0/siteverify', 'only Turnstile may be contacted');
    verifyCalls++;
    return Response.json(turnstile);
  };
});

test('saves a request, then emails an alert', async () => {
  assert.deepEqual(await post(body()), [201, { ok: true }]);
  const [row] = rows();
  assert.equal(row.website, 'https://example.com/');
  assert.equal(row.goals, 'Faster\npages');
  assert.ok(row.notified_at);
  assert.ok(!JSON.stringify(row).includes('203.0.113.5'), 'raw IP must not be stored');
  assert.equal(sent[0].to, 'owner@example.com');
  assert.equal(sent[0].replyTo, 'person@example.com');
});
test('records which permission wording was accepted, and when', async () => {
  await post(body());
  const [row] = rows();
  assert.equal(row.consent_version, CONSENT_VERSION);
  assert.equal(row.consent_at, row.created_at);
  assert.match(sent[0].text, /Permission box ticked/);
  assert.match(sent[0].text, /Nothing has been scanned/);
});
test('refuses a request without permission, saving and sending nothing', async () => {
  for (const consent of [undefined, '', false, true, 'on', '2026-01-01']) {
    assert.deepEqual(await post(body({ consent })), [422, { error: 'fields', fields: { consent: 'required' } }], String(consent));
  }
  assert.deepEqual([rows().length, sent.length, verifyCalls], [0, 0, 0]);
});
test('a saved request with no permission is flagged in its alert', async () => {
  db.exec("INSERT INTO assessment_requests (id, created_at, name, email, website) VALUES ('old', unixepoch() - 600, 'Old', 'o@example.com', 'https://example.com/')");
  await worker.scheduled({}, env);
  assert.match(sent[0].text, /No permission recorded\. Do not test\./);
});
test('the contact page shows the approved wording, unticked', () => {
  const html = readFileSync(new URL('../public/contact/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(`<label for="f-consent">${CONSENT_TEXT}</label>`));
  const box = html.match(/<input type="checkbox"[^>]*>/)[0];
  assert.ok(box.includes(`value="${CONSENT_VERSION}"`) && box.includes(' required') && !/\schecked/.test(box));
});
test('a failed alert keeps the request, and the daily job sends it later', async () => {
  emailFails = true;
  assert.equal((await post(body()))[0], 201);
  assert.equal(rows()[0].notified_at, null);
  emailFails = false;
  db.exec('UPDATE assessment_requests SET created_at = created_at - 600');
  await worker.scheduled({}, env);
  assert.equal(sent.length, 1);
  assert.ok(rows()[0].notified_at);
});
test('a retry with the same id does not duplicate', async () => {
  const b = body();
  await post(b);
  assert.deepEqual(await post(b), [200, { ok: true }]);
  assert.equal(rows().length, 1);
  assert.equal(sent.length, 1);
});
test('limits one address to five an hour, others unaffected', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await post(body()))[0], 201);
  assert.deepEqual(await post(body()), [429, { error: 'rate' }]);
  assert.equal((await post(body(), { ip: '203.0.113.6' }))[0], 201);
});
test('rejects a failed, wrong-site or wrong-form security check', async () => {
  for (const bad of [{ success: false }, { ...turnstile, hostname: 'evil.example' }, { ...turnstile, action: 'other' }]) {
    turnstile = bad;
    assert.deepEqual(await post(body()), [403, { error: 'challenge' }]);
  }
  assert.deepEqual(await post(body({ token: '' })), [403, { error: 'challenge' }]);
  assert.equal(rows().length, 0);
});
test('reports each bad field before using the security check', async () => {
  const [status, out] = await post(body({ name: ' ', email: 'nope', website: 'javascript:alert(1)', business: 'x'.repeat(151), goals: 'x'.repeat(2001) }));
  assert.equal(status, 422);
  assert.deepEqual(out.fields, { name: 'required', email: 'invalid', website: 'invalid', business: 'long', goals: 'long' });
  assert.equal(verifyCalls, 0);
});
test('line breaks in the name cannot add lines to the alert', async () => {
  await post(body({ name: 'A\r\nBcc: x@example.com' }));
  assert.equal(rows()[0].name, 'A Bcc: x@example.com');
});
test('rejects other origins, wrong types, oversized and malformed bodies', async () => {
  assert.equal((await post(body(), { origin: 'https://evil.example' }))[0], 403);
  assert.equal((await post(body(), { headers: { 'Content-Type': 'text/plain' } }))[0], 415);
  assert.equal((await post(null, { raw: 'x'.repeat(12001) }))[0], 413);
  assert.equal((await post(null, { raw: '{' }))[0], 400);
  assert.equal((await post(null, { raw: 'null' }))[0], 400);
  assert.equal((await post(body({ id: 'abc' })))[0], 400);
});
test('stays closed until everything is connected', async () => {
  for (const key of ['DB', 'TURNSTILE_SECRET', 'TURNSTILE_SITE_KEY', 'REQUESTS_OPEN']) {
    const saved = env[key];
    delete env[key];
    assert.deepEqual(await post(body()), [503, { error: 'closed' }]);
    env[key] = saved;
  }
});
test('database trouble is reported as a failure, never as success', async () => {
  db.exec('DROP TABLE assessment_requests');
  assert.deepEqual(await post(body()), [500, { error: 'failed' }]);
});
test('daily job deletes after 90 days, not before, and clears hashes after a day', async () => {
  await post(body()); await post(body()); await post(body());
  const [old, kept, day] = rows();
  const age = (id, seconds) => db.prepare('UPDATE assessment_requests SET created_at = created_at - ? WHERE id = ?').run(seconds, id);
  age(old.id, 90 * 86400 + 60); age(kept.id, 90 * 86400 - 60); age(day.id, 90000);
  await worker.scheduled({}, env);
  assert.deepEqual(rows().map((r) => r.id).sort(), [kept.id, day.id].sort());
  assert.ok(rows().every((r) => r.ip_hash === null));
  await worker.scheduled({}, {}); // no database connected: does nothing
});
test('website addresses', () => {
  for (const ok of ['example.com', 'http://example.com/a?b=1', 'https://shop.example.co.uk']) assert.ok(parseWebsite(ok), ok);
  for (const bad of ['', 'localhost', 'http://127.0.0.1', 'http://[::1]', 'ftp://example.com', 'https://u:p@example.com', 'two words.com']) assert.equal(parseWebsite(bad), null, bad);
});
test('other hostnames and plain http still redirect and pages still load', async () => {
  const plain = await worker.fetch(new Request('http://metivryx.com/services/?a=1'), env, {});
  assert.deepEqual([plain.status, plain.headers.get('location')], [301, 'https://metivryx.com/services/?a=1']);
  for (const host of ['www.metivryx.com', 'metivryx.ai', 'www.metivryx.ai']) for (const scheme of ['http', 'https']) {
    const alias = await worker.fetch(new Request(`${scheme}://${host}/about/?a=1`), env, {});
    assert.deepEqual([alias.status, alias.headers.get('location')], [301, 'https://metivryx.com/about/?a=1']);
  }
  const page = await worker.fetch(new Request(`${ORIGIN}/about/?a=1`), env, {});
  assert.deepEqual([page.status, page.headers.get('X-Robots-Tag')], [200, null]); // no loop, and not hidden from search
  const review = await worker.fetch(new Request('https://x-metivryx.nielsenj.workers.dev/'), env, {});
  assert.equal(review.headers.get('X-Robots-Tag'), 'noindex');
  const r = await worker.fetch(new Request('https://www.metivryx.com/contact/?a=1'), env, {});
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), 'https://metivryx.com/contact/?a=1');
  assert.equal(await (await worker.fetch(new Request(`${ORIGIN}/`), env, {})).text(), 'page');
});
test('the repair page is served only on the review copy', async () => {
  const get = (u) => worker.fetch(new Request(u), env, {});
  const paths = ['/website-repair-utah/', '/website-repair-utah', '/website-repair-utah/index.html', '/Website-Repair-Utah/', '/website%2Drepair-utah/', '//website-repair-utah/', '/website-repair-utah%2Findex.html'];
  for (const host of [ORIGIN, 'https://metivryx.nielsenj.workers.dev']) for (const p of paths) assert.equal((await get(host + p)).status, 404, host + p);
  env.SHOW_HELD = 'true';
  const res = await get('https://x-metivryx.nielsenj.workers.dev/website-repair-utah/');
  assert.deepEqual([res.status, res.headers.get('X-Robots-Tag')], [200, 'noindex']);
  const html = readFileSync(new URL('../public/website-repair-utah/index.html', import.meta.url), 'utf8');
  assert.match(html, /<meta name="robots" content="noindex, follow">/);
  assert.doesNotMatch(readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8'), /website-repair/);
  for (const f of ['index.html', 'services/index.html', 'llms.txt']) assert.doesNotMatch(readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8'), /website-repair/);
});
test('the privacy policy states the retention the daily job uses', () => {
  const { retentionDays } = JSON.parse(readFileSync(new URL('../site/release.json', import.meta.url), 'utf8'));
  assert.equal(retentionDays, RETENTION_DAYS);
  assert.match(readFileSync(new URL('../public/privacy/index.html', import.meta.url), 'utf8'), new RegExp(`more than ${RETENTION_DAYS} days old`));
});
