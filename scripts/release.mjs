// Checks site/release.json before the build writes anything. Both fields empty means a draft. Both valid means release.
// Anything in between stops the build, so a half-filled or mistyped file can't switch on indexing.
const KEYS = ['operator', 'effective', 'retentionDays'];
const PLACEHOLDER = /[[\]{}<>]|\b(tbd|tba|todo|xxx+|placeholder|unknown|none|null|undefined|company name|registered name|your name)\b|^n\/?a$/i;
const MADE_UP = /\b(example|test|sample|acme)\b/i; // fine for a rehearsal, never for public/

export function checkRelease(rel, { rehearsal = false } = {}) {
  const errors = [];
  for (const k of Object.keys(rel)) if (!KEYS.includes(k)) errors.push(`unknown field "${k}"`);
  for (const k of ['operator', 'effective']) if (typeof rel[k] !== 'string') errors.push(`"${k}" is missing or is not text`);
  if (!Number.isInteger(rel.retentionDays) || rel.retentionDays < 1) errors.push('"retentionDays" must be a whole number above 0');
  if (errors.length) fail(errors);

  const { operator, effective, retentionDays } = rel;
  if (operator === '' && effective === '') return { released: false, operator: '', effective: '', retentionDays };
  if (operator === '' || effective === '') fail([`only one of "operator" and "effective" is filled in`]);

  const name = operator.trim();
  if (!name) errors.push('"operator" is only spaces');
  else if (!/\p{L}.*\p{L}/u.test(name) || /[\p{Cc}\p{Cf}]/u.test(name) || name.length > 100) errors.push('"operator" is not a usable company name');
  else if (PLACEHOLDER.test(name)) errors.push('"operator" looks like a placeholder');
  else if (!rehearsal && MADE_UP.test(name)) errors.push('"operator" looks like a made-up name');

  // A real calendar date: it must come back unchanged, so 2026-02-30 is refused.
  const day = /^\d{4}-\d{2}-\d{2}$/.test(effective) ? new Date(`${effective}T12:00:00Z`) : null;
  if (!day || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== effective) errors.push('"effective" must be a real date written YYYY-MM-DD');
  else if (effective < '2026-01-01' || effective > '2099-12-31') errors.push('"effective" is outside 2026 to 2099');

  if (errors.length) fail(errors);
  return { released: true, operator: name, effective, retentionDays };
}

function fail(errors) {
  throw new Error(`site/release.json: ${errors.join('; ')}. Nothing was built.`);
}
