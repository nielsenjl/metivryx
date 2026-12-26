// Free Website Check request form. Values stay in the form on any error; success shows only after the server confirms it saved.
const form = document.getElementById('assess');
const notice = document.getElementById('assess-closed');
const status = document.getElementById('assess-status');
const summary = document.getElementById('assess-errors');
const trouble = document.getElementById('assess-trouble');
const EMAIL = 'contact@metivryx.com';
const button = form.querySelector('button[type=submit]');
const TEXT = {
  name: { required: 'Enter your name.', long: 'Shorten your name and try again.' },
  email: { required: 'Enter your email address.', invalid: 'Enter a valid email address.' },
  website: { required: 'Enter the page address.', invalid: 'Enter a valid page address, such as https://example.com/quote.' },
  business: { long: 'Shorten your business name and try again.' },
  goals: { long: 'Shorten your message and try again.' },
  consent: { required: 'Tick the permission box to send your request.' },
};
const PROBLEM = {
  closed: 'Free Website Check requests are not open yet. Your request was not submitted.',
  challenge: "We couldn't verify your request. Complete the security check and try again",
  rate: 'Too many requests. Please wait and try again.',
  long: 'Shorten your message and try again.',
  failed: "We couldn't send your request. Try again",
  unknown: "We couldn't confirm whether your request was received. Try again",
};
const id = crypto.randomUUID(); // reused on retry, so a repeat never creates a duplicate
const OR_EMAIL = new Set(['challenge', 'failed', 'unknown']); // these sentences end with "or email us"
let open = false, widget = null, token = '', loading = null;

const mailLink = () => Object.assign(document.createElement('a'), { href: `mailto:${EMAIL}`, textContent: EMAIL });
const say = (text, bad) => { status.textContent = text; status.classList.toggle('bad', !!bad); };
function sayProblem(name) {
  say(PROBLEM[name] || PROBLEM.failed, true);
  if (OR_EMAIL.has(name) || !PROBLEM[name]) status.append(' or email ', mailLink(), '.');
}

// The form or its security check could not load. Different from "closed": the form and anything typed stay on the page.
function showTrouble() {
  open = false; token = '';
  if (trouble.firstChild) return;
  const box = document.createElement('div'), text = document.createElement('p'), retry = document.createElement('button');
  box.className = 'notice bad';
  text.append("We couldn't load the request form. Try again or email ", mailLink(), '.');
  Object.assign(retry, { type: 'button', className: 'btn ghost', textContent: 'Try again' });
  retry.addEventListener('click', async () => {
    if (retry.getAttribute('aria-disabled') === 'true') return;
    retry.setAttribute('aria-disabled', 'true');
    retry.textContent = 'Trying again…';
    if (await load()) (form.hidden ? notice : [...form.elements].find((e) => e.required && !e.value) || button).focus();
  });
  box.append(text, retry);
  trouble.replaceChildren(box);
}
function showErrors(fields) {
  const items = [];
  for (const name of Object.keys(TEXT)) {
    const input = form.elements[name], slot = document.getElementById(`${name}-error`);
    const text = fields[name] ? TEXT[name][fields[name]] || 'Check this field and try again.' : '';
    slot.textContent = text;
    input.toggleAttribute('aria-invalid', false);
    if (text) { input.setAttribute('aria-invalid', 'true'); items.push([input.id, text]); }
  }
  summary.hidden = !items.length;
  summary.querySelector('ul').replaceChildren(...items.map(([target, text]) => {
    const li = document.createElement('li'), a = document.createElement('a');
    a.href = `#${target}`; a.textContent = text;
    a.addEventListener('click', (e) => { e.preventDefault(); document.getElementById(target).focus(); });
    li.append(a);
    return li;
  }));
  if (items.length) summary.focus();
  return items.length;
}
function check() {
  const v = (n) => form.elements[n].value.trim(), fields = {};
  if (!v('name')) fields.name = 'required';
  if (!v('email')) fields.email = 'required'; else if (!/^\S+@\S+\.\S{2,}$/.test(v('email'))) fields.email = 'invalid';
  if (!v('website')) fields.website = 'required'; else if (!/^\S+\.\S{2,}$/.test(v('website'))) fields.website = 'invalid';
  if (!form.elements.consent.checked) fields.consent = 'required';
  return fields;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (button.getAttribute('aria-disabled') === 'true') return;
  say('');
  if (showErrors(check())) return;
  await loading;
  if (trouble.firstChild) return trouble.querySelector('button').focus();
  if (!open) return sayProblem('closed');
  if (!token) return sayProblem('challenge');
  button.setAttribute('aria-disabled', 'true');
  say('Sending your request…');
  let problem = 'unknown';
  try {
    const res = await fetch('/api/assessment', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), id, token }),
    });
    const out = await res.json();
    if (res.ok && out.ok) {
      form.hidden = true;
      const done = document.getElementById('assess-done');
      done.hidden = false;
      done.focus();
      return;
    }
    problem = out.error;
    if (problem === 'fields') { say(''); showErrors(out.fields); }
  } catch { problem = 'unknown'; }
  if (problem !== 'fields') sayProblem(problem);
  button.removeAttribute('aria-disabled');
  token = '';
  if (widget !== null) window.turnstile.reset(widget);
});

// Resolves once the security check is on the page; rejects if it cannot load.
function loadCheck(siteKey) {
  if (widget !== null) { window.turnstile.reset(widget); return Promise.resolve(); }
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    const fail = () => { clearTimeout(timer); s.remove(); reject(new Error('security check')); };
    const timer = setTimeout(fail, 15000);
    window.assessCheckReady = () => {
      clearTimeout(timer);
      try {
        widget = window.turnstile.render('#assess-check', {
          sitekey: siteKey, action: 'assessment', theme: 'dark', size: 'flexible', 'response-field': false,
          callback: (t) => { token = t; open = true; trouble.replaceChildren(); },
          'expired-callback': () => { token = ''; },
          'error-callback': () => { showTrouble(); return true; },
          'unsupported-callback': showTrouble,
        });
        resolve();
      } catch (e) { reject(e); }
    };
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=assessCheckReady';
    s.async = true;
    s.onerror = fail;
    document.head.append(s);
  });
}

// The form is on the page from the start, so nothing jumps when the answer arrives. It is hidden only if requests are closed.
async function start() {
  try {
    const res = await fetch('/api/assessment', { signal: AbortSignal.timeout(10000) });
    const state = await res.json();
    if (!res.ok || typeof state.open !== 'boolean') throw new Error('bad answer');
    form.hidden = !state.open && !state.review; // the locked review copy shows the form even while closed
    notice.hidden = state.open;
    if (state.open) await loadCheck(state.siteKey);
    open = state.open;
    trouble.replaceChildren();
    return true;
  } catch {
    trouble.replaceChildren(); // so a repeated failure is announced again
    showTrouble();
    return false;
  }
}
const load = () => (loading = start());
load();
