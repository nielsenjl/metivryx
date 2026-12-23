// Assessment request form. Values stay in the form on any error; success shows only after the server confirms it saved.
const form = document.getElementById('assess');
const notice = document.getElementById('assess-closed');
const status = document.getElementById('assess-status');
const summary = document.getElementById('assess-errors');
const button = form.querySelector('button[type=submit]');
const TEXT = {
  name: { required: 'Enter your name.', long: 'Shorten your name and try again.' },
  email: { required: 'Enter your email address.', invalid: 'Enter a valid email address.' },
  website: { required: 'Enter your website address.', invalid: 'Enter a valid website address, such as https://example.com.' },
  business: { long: 'Shorten your business name and try again.' },
  goals: { long: 'Shorten your message and try again.' },
};
const PROBLEM = {
  closed: 'Assessment requests are not open yet. Your request was not submitted.',
  challenge: "We couldn't verify your request. Please complete the security check and try again.",
  rate: 'Too many requests. Please wait and try again.',
  long: 'Shorten your message and try again.',
  failed: "We couldn't send your request. Please try again.",
  unknown: "We couldn't confirm whether your request was received. Please try again if needed.",
};
const id = crypto.randomUUID(); // reused on retry, so a repeat never creates a duplicate
let open = false, widget = null, token = '';

const say = (text, bad) => { status.textContent = text; status.classList.toggle('bad', !!bad); };
function showErrors(fields) {
  const items = [];
  for (const name of Object.keys(TEXT)) {
    const input = form.elements[name], slot = document.getElementById(`${name}-error`);
    const text = fields[name] ? TEXT[name][fields[name]] || PROBLEM.failed : '';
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
  return fields;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (button.getAttribute('aria-disabled') === 'true') return;
  say('');
  if (showErrors(check())) return;
  await ready;
  if (!open) return say(PROBLEM.closed, true);
  if (!token) return say(PROBLEM.challenge, true);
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
  if (problem !== 'fields') say(PROBLEM[problem] || PROBLEM.failed, true);
  button.removeAttribute('aria-disabled');
  token = '';
  if (widget !== null) window.turnstile.reset(widget);
});

function loadCheck(siteKey) {
  window.assessCheckReady = () => {
    widget = window.turnstile.render('#assess-check', {
      sitekey: siteKey, action: 'assessment', theme: 'dark', size: 'flexible', 'response-field': false,
      callback: (t) => { token = t; },
      'expired-callback': () => { token = ''; },
      'error-callback': () => { token = ''; say("The security check couldn't load. Refresh the page and try again.", true); return true; },
    });
  };
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=assessCheckReady';
  s.async = true;
  s.onerror = () => say("The security check couldn't load. Refresh the page and try again.", true);
  document.head.append(s);
}

// The form is on the page from the start, so nothing jumps when the answer arrives. It is hidden only if requests are closed.
async function checkOpen() {
  try {
    const state = await (await fetch('/api/assessment', { signal: AbortSignal.timeout(10000) })).json();
    open = state.open;
    if (open) loadCheck(state.siteKey);
    form.hidden = !open && !state.review; // the locked review copy shows the form even while closed
  } catch { form.hidden = true; }
  notice.hidden = open;
}
const ready = checkOpen();
