// Release switch regression tests (L08-01). All names and dates are made up; output goes to a temporary folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRelease } from '../scripts/release.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
function build(release) {
  const dir = mkdtempSync(join(tmpdir(), 'rel-'));
  const out = join(dir, 'site');
  const run = spawnSync(process.execPath, ['scripts/build-site.mjs'], { cwd: root, encoding: 'utf8', env: { ...process.env, OUT: out, RELEASE: JSON.stringify(release) } });
  const sitemap = existsSync(join(out, 'sitemap.xml')) ? readFileSync(join(out, 'sitemap.xml'), 'utf8') : '';
  const page = (p) => readFileSync(join(out, p, 'index.html'), 'utf8');
  return { run, dir, out, urls: [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]), page, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test('both fields empty builds a draft: four sitemap pages, Contact and Privacy hidden', () => {
  const b = build({ operator: '', effective: '' });
  assert.equal(b.run.status, 0, b.run.stderr);
  assert.equal(b.urls.length, 4);
  for (const p of ['contact', 'privacy']) assert.match(b.page(p), /name="robots" content="noindex/);
  assert.match(b.page('privacy'), /Draft for review/);
  b.done();
});

test('a valid name and date build a release: six sitemap pages, no placeholders, Case Study still hidden', () => {
  const b = build({ operator: '  Example LLC ', effective: '2028-02-29' });
  assert.equal(b.run.status, 0, b.run.stderr);
  assert.equal(b.urls.length, 6);
  assert.ok(!b.urls.some((u) => /case-study|website-repair/.test(u)));
  for (const p of ['', 'services', 'methodology', 'about', 'contact', 'privacy']) assert.doesNotMatch(b.page(p), /\[registered|\[release|Draft for review|Invalid Date|name="robots" content="noindex/, p);
  assert.match(b.page('privacy'), /February 29, 2028\. Example LLC, trading as/);
  assert.match(b.page('case-study'), /name="robots" content="noindex/);
  b.done();
});

const BAD = {
  'name only spaces': { operator: ' ', effective: '2027-01-01' },
  'name is tabs and new lines': { operator: '\t\n', effective: '2027-01-01' },
  'name is invisible characters': { operator: '\u200b\u200b', effective: '2027-01-01' },
  'name with a line break': { operator: 'Real\nName', effective: '2027-01-01' },
  'name is one letter': { operator: 'x', effective: '2027-01-01' },
  'name is punctuation': { operator: '---', effective: '2027-01-01' },
  'name is too long': { operator: 'a'.repeat(101), effective: '2027-01-01' },
  'name is the page placeholder': { operator: '[registered company name]', effective: '2027-01-01' },
  'name is TBD': { operator: 'TBD', effective: '2027-01-01' },
  'name is N/A': { operator: 'n/a', effective: '2027-01-01' },
  'name is not text': { operator: true, effective: '2027-01-01' },
  'name is null': { operator: null, effective: '2027-01-01' },
  'name missing': { operator: '', effective: '2027-01-01' },
  'date missing': { operator: 'Example LLC', effective: '' },
  'date is only spaces': { operator: 'Example LLC', effective: '  ' },
  'date is a word': { operator: 'Example LLC', effective: 'bad' },
  '30 February': { operator: 'Example LLC', effective: '2026-02-30' },
  '29 February, not a leap year': { operator: 'Example LLC', effective: '2027-02-29' },
  'month 13': { operator: 'Example LLC', effective: '2027-13-01' },
  'day 0': { operator: 'Example LLC', effective: '2027-01-00' },
  'date in US order': { operator: 'Example LLC', effective: '01/02/2027' },
  'date without leading zeros': { operator: 'Example LLC', effective: '2027-1-1' },
  'date with a time': { operator: 'Example LLC', effective: '2027-01-01T00:00:00Z' },
  'date with a space': { operator: 'Example LLC', effective: '2027-01-01 ' },
  'date before 2026': { operator: 'Example LLC', effective: '1999-01-01' },
  'misspelled field': { operater: 'Example LLC' },
  'bad retention': { retentionDays: 0 },
};
test('invalid or partial details stop the build before anything is written', () => {
  for (const [name, release] of Object.entries(BAD)) {
    const b = build(release);
    assert.notEqual(b.run.status, 0, name);
    assert.match(b.run.stderr, /Nothing was built/, name);
    assert.ok(!existsSync(b.out), `${name}: output was written`);
    b.done();
  }
});

test('missing fields and made-up names are refused for the real site', () => {
  for (const rel of [{}, { operator: 'Real Name', retentionDays: 90 }, { effective: '2027-01-01', retentionDays: 90 }, { operator: '', effective: '' }])
    assert.throws(() => checkRelease(rel), /Nothing was built/, JSON.stringify(rel));
  for (const operator of ['Example LLC', 'Test Company', 'Acme Co'])
    assert.throws(() => checkRelease({ operator, effective: '2027-01-01', retentionDays: 90 }), /made-up/);
  assert.equal(checkRelease({ operator: ' Northwind Digital LLC ', effective: '2027-01-01', retentionDays: 90 }).operator, 'Northwind Digital LLC');
});

test('the committed release.json passes', () => {
  checkRelease(JSON.parse(readFileSync(join(root, 'site/release.json'), 'utf8')));
});

test('a rehearsal cannot write into public/', () => {
  const env = { ...process.env, RELEASE: '{"operator":"Example LLC","effective":"2027-01-01"}' };
  delete env.OUT;
  const run = spawnSync(process.execPath, ['scripts/build-site.mjs'], { cwd: root, encoding: 'utf8', env });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /set OUT too/);
});
