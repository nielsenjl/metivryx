// Static site builder (no dependencies). Run: node scripts/build-site.mjs
// Reads site/ (CSS, partials) and writes HTML into public/. Output is committed, so
// Cloudflare needs no build step. Copy source: Drive COPY-DRAFT-v0.2.md (approved services).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { checkRelease } from './release.mjs';
import { CONSENT_VERSION, CONSENT_TEXT } from '../src/assessment.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.env.OUT || join(root, 'public');
const out = (p) => join(outDir, p);
// site/release.json is the one switch for release. While "operator" (the registered company name) or
// "effective" (YYYY-MM-DD) is empty, Privacy stays a marked draft and Contact and Privacy stay noindex.
// scripts/release.mjs stops the build if only one is filled in or either is invalid.
// Rehearse without touching public/:  OUT=/tmp/x RELEASE='{"operator":"Example LLC","effective":"2027-01-01"}' node scripts/build-site.mjs
if (process.env.RELEASE && !process.env.OUT) throw new Error('RELEASE is for rehearsals: set OUT too');
const REL = checkRelease({ ...JSON.parse(readFileSync(join(root, 'site/release.json'), 'utf8')), ...JSON.parse(process.env.RELEASE || '{}') }, { rehearsal: !!process.env.OUT });
const RELEASED = REL.released;
const OPERATOR = REL.operator ? REL.operator.replace(/&/g, '&amp;').replace(/</g, '&lt;') : '[registered company name]';
const EFFECTIVE = REL.effective ? new Date(`${REL.effective}T12:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' }) : '[release date]';
const ORIGIN = 'https://metivryx.com';
const TAG = 'Intelligent Optimization. Measurable Results.';
const DATE = REL.effective || '2026-12-23';
const CSS_V = createHash('sha256').update(readFileSync(join(root, 'site/site.css'))).digest('hex').slice(0, 10);
const JS_V = createHash('sha256').update(readFileSync(join(root, 'site/contact.js'))).digest('hex').slice(0, 10);
const ASK = 'Request a Free Website Check';
const core = readFileSync(join(root, 'site/partials/core.html'), 'utf8');
const wordmark = readFileSync(join(root, 'site/partials/wordmark.svg'), 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const NAV = [['/services/', 'Services'], ['/methodology/', 'Methodology'], ['/about/', 'About'], ['/contact/', 'Contact']];

const FAQ = {
  audit: ['What is a website audit?', "A website audit is a structured review of a website's technical health, discoverability, usability and other agreed areas. It identifies documented problems and opportunities and explains what to address first."],
  looks: ['Do I need an audit if my website already looks good?', 'Appearance is only one part of website quality. A visually polished site can still have slow loading, inaccessible controls, indexing problems or confusing customer journeys. An audit helps identify issues that may not be obvious from appearance alone.'],
  ai: ['Can you help my business appear in ChatGPT or other AI search tools?', 'AI visibility work focuses on making accurate business information easier to access and understand, and checking how selected platforms respond to relevant queries. No consultancy can guarantee that ChatGPT, Claude, Perplexity or Google AI Overviews will mention or cite a website.'],
  aiseo: ['Is AI visibility different from SEO?', 'They overlap. Technical SEO supports crawlability and search discovery; AI visibility also considers whether information is clear, attributable and useful in generated answers. Different platforms use different retrieval and citation methods.'],
  fix: ['Will an audit fix my website automatically?', 'An audit identifies issues and recommends actions. METIVRYX offers hands-on implementation and repairs as well as advisory support for your existing developer. Implementation requires authorization and an agreed scope.'],
  access: ['Do you need access to my website or hosting account?', 'Many initial checks can be performed on public pages within an agreed scope. Owner data, private areas and implementation may require additional authorized access. Never send passwords through an inquiry form.'],
  cost: ['How much does an audit cost and how long does it take?', 'Cost and timing depend on the website size, scope, access and deliverables. These should be agreed before work begins. We do not publish a price or promise a timeline before scope is agreed.'],
  worked: ['How will I know whether changes worked?', 'Compare the original baseline with repeatable follow-up tests under comparable conditions. Technical improvements can often be measured directly; search traffic and business outcomes may take longer and can be influenced by other factors.'],
};
const faqHtml = (keys) => `<section class="faq" aria-labelledby="faq"><h2 id="faq">Frequently asked questions</h2>${keys.map((k) => `<h3>${FAQ[k][0]}</h3><p>${FAQ[k][1]}</p>`).join('')}</section>`;
const faqLd = (keys) => ({ '@type': 'FAQPage', mainEntity: keys.map((k) => ({ '@type': 'Question', name: FAQ[k][0], acceptedAnswer: { '@type': 'Answer', text: FAQ[k][1] } })) });

const cta = (href, label, ghost) => `<a class="btn${ghost ? ' ghost' : ''}" href="${href}">${label}</a>`;

const SERVICES = [
  ['Technical SEO and indexing', 'Help search engines find and understand the pages that matter. Review crawl access, indexing directives, sitemaps, redirects, canonical URLs, internal links and page metadata. Where authorized, review Search Console data to distinguish indexing problems from content or discovery opportunities.', 'Help search engines find and understand the pages that matter.'],
  ['Website performance optimization', 'Identify what slows down the experience. Review loading behavior, responsiveness, layout stability, images, scripts and other resources. Use repeatable lab tests and available real-user Core Web Vitals data, clearly distinguishing the two.', 'Find what slows the experience, using repeatable tests.'],
  ['Accessibility and usability audits', 'Look for barriers that make a website harder to use, including keyboard navigation, contrast, form labels, mobile layouts and key customer journeys. Use applicable WCAG 2.2 AA criteria as a review target. A sampled review is not a legal compliance certification.', 'Find barriers that make a website harder to use.'],
  ['AI search visibility optimization', 'Review whether public information is accessible, understandable and consistent for search and AI-powered discovery. Examine content structure, entity information, crawler access and relevant structured data. Where feasible, record dated observations from selected AI search platforms. Results vary by platform, query and time; inclusion is not guaranteed.', 'Make public information clear to search and AI tools.'],
  ['Security and configuration review', 'Review observable HTTPS, redirects, response headers and other agreed configuration checks. This is a scoped review, not penetration testing, a vulnerability-free guarantee or a security certification.', 'A scoped check of HTTPS, headers and configuration.'],
  ['Optimization roadmap', 'Turn findings into a practical backlog with supporting evidence, impact, estimated effort, dependencies and a suggested order of work. Separate confirmed defects from hypotheses and untested areas.', 'A prioritized plan, with evidence for every item.'],
  ['Hands-on implementation and repairs', 'Choose advisory support for your existing developer or engage METIVRYX to implement agreed improvements. Changes require authorization, appropriate access, controlled testing and release approval.', 'Advisory support, or we make the agreed fixes.'],
  ['Ongoing monitoring and retesting', 'Ongoing monitoring is planned. You can request a one-time retest of an agreed change.', 'Ongoing monitoring is planned. You can request a one-time retest of an agreed change.'],
];

const STEPS = [
  ['Discover', 'Understand your business, audience, website goals and constraints. Agree on scope, access, representative pages, customer journeys and what success means before testing begins.'],
  ['Analyze', 'Examine the agreed website sample using appropriate tools, manual checks and AI-assisted review where useful. Capture reproducible evidence and baseline measurements. Identify what passed, failed, was blocked or remains untested.'],
  ['Prioritize', 'Explain why each finding matters. Rank work by likely impact, severity, effort and dependencies. Separate urgent blockers from longer-term opportunities and make uncertainty explicit.'],
  ['Optimize', 'Translate the findings into an actionable plan. Where implementation is agreed, make approved changes in a controlled environment and check for unintended effects. An audit alone does not authorize changes to your website.'],
  ['Validate', 'Repeat comparable tests, check related journeys for regressions and document what changed. Report remaining risks and unavailable measurements. Review longer-term search or business outcomes only when relevant data and scope permit.'],
];

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const PAGES = [];

PAGES.push({
  path: '/', home: true,
  title: 'Small Business Website Audits | METIVRYX',
  desc: "Find out what makes it hard for customers to find your services, call or request a quote on a phone. Start with a Free Website Check of one public page.",
  body: `
<section class="hero" aria-label="METIVRYX">
  <div class="pitch">
  <h1>Can customers request an estimate from their phone?</h1>
  <p class="soon">We help small businesses find what gets in the way, from a service page that's hard to find in search to a quote form that's hard to use. We'll show you what we found and what to fix first.</p>
  <div class="btns">${cta('/contact/', ASK)}${cta('/services/', 'Explore our services', true)}</div>
  <p class="limits">One public page. One customer action. Up to two findings by email.</p>
  </div>
  <div class="art">
  ${core}
  <div class="brand" role="img" aria-label="METIVRYX">${wordmark.replace('role="img" aria-label="METIVRYX"', 'aria-hidden="true"')}</div>
  <p class="tag">${TAG}</p>
  <button type="button" class="pause" id="pause">Pause animation</button>
  </div>
</section>
<div class="wrap home-body">
  <h2>See what is holding your website back</h2>
  <p>Your website should work as hard as your business does. It should load quickly, communicate clearly and make it easy for customers to take the next step. When something gets in the way, you deserve to know what it is, why it matters and what to do about it.</p>
  <p>A website can look impressive and still have problems that visitors or search engines encounter. We look beyond appearance to examine the foundations: discoverability, performance, accessibility, content clarity and the path from visitor to customer.</p>

  <h2>Built for a changing search landscape</h2>
  <p>People discover businesses through traditional search engines and increasingly through AI-powered answers. Clear, accessible, trustworthy information helps both people and machines understand what a business offers. No technique guarantees a ranking or an AI citation.</p>
  <p>Read how we approach <a href="/services/">website audit services</a>, including technical SEO, performance, accessibility and AI visibility.</p>

  <h2>From findings to a plan</h2>
  <p>Discover your goals. Analyze the evidence. Prioritize the work. Optimize with approval. Validate the changes. Our <a href="/methodology/">five-step approach</a> connects technical findings to practical business decisions.</p>
  <p>We do not sell scores. We identify problems, prioritize solutions and verify improvements.</p>

  <h2>Our first case study is our own website</h2>
  <p>We are applying the same audit framework to metivryx.com. <a href="/case-study/">Our test plan</a> explains how we will document the testing conditions, findings and measured outcomes when the audit is complete.</p>
  <p>We can give your developer a repair plan or make an agreed fix and check it again.</p>
  <div class="btns">${cta('/contact/', ASK)}${cta('/about/', 'About METIVRYX', true)}</div>
</div>`,
  ld: [],
});

PAGES.push({
  path: '/services/',
  title: 'Website Audit Services | METIVRYX',
  desc: 'Explore website audit services covering technical SEO, speed, accessibility, AI visibility and configuration, with a prioritized improvement plan.',
  h1: 'Website audits and repairs',
  lede: 'A METIVRYX website audit is designed to identify problems affecting website discovery, performance and usability, then translate documented findings into a prioritized plan for improvement.',
  crumb: 'Services',
  body: () => `
<p>Choose the issue you want us to check. A Free Website Check covers one page and one customer action. We agree on any wider work with you first.</p>
<ul class="card-grid" id="top-services">${SERVICES.map(([n, , s]) => `<li><a class="card" href="#${slug(n)}"><span class="card-title">${n}</span><span class="card-text">${s}</span><span class="card-more" aria-hidden="true">Read more ↓</span></a></li>`).join('')}</ul>
${SERVICES.map(([n, d]) => `<h2 id="${slug(n)}">${n}</h2><p>${d}</p><p class="back"><a href="#top-services">Back to all services ↑</a></p>`).join('')}
<h2>Choose the support that fits your business</h2>
<p>We offer both audit and advisory engagements and hands-on implementation, depending on your requirements. See <a href="/methodology/">how we work</a>, then <a href="/contact/">discuss your website</a>.</p>
${faqHtml(['audit', 'looks', 'ai', 'aiseo', 'fix'])}
<div class="btns">${cta('/contact/', ASK)}${cta('/methodology/', 'Our methodology', true)}</div>`,
  faq: ['audit', 'looks', 'ai', 'aiseo', 'fix'],
});

PAGES.push({
  path: '/methodology/',
  title: 'Our Website Audit Methodology | METIVRYX',
  desc: 'Discover the five-step METIVRYX audit method: Discover, Analyze, Prioritize, Optimize and Validate, with evidence and human review.',
  h1: 'How we audit a website',
  lede: 'The METIVRYX methodology follows five steps: Discover, Analyze, Prioritize, Optimize and Validate. It connects business goals to documented findings, approved improvements and repeatable verification. An assessment ends with a prioritized report. If you approve a repair, we make the agreed change and repeat the relevant checks.',
  crumb: 'Methodology',
  body: () => `
<ol class="steps">${STEPS.map(([n, d], i) => `<li><h2>${i + 1}. ${n}</h2><p>${d}</p></li>`).join('')}</ol>
<h2>AI assists. People remain accountable.</h2>
<p>AI can help organize observations and identify patterns worth investigating. It does not replace evidence, judgment or approval. Findings should be traceable to a test or observation, not simply a model's opinion.</p>
<p>Every finding separates what we observed, what we infer from it, and what we could not test. See the <a href="/services/">services</a> this method supports, or read <a href="/case-study/">our test plan</a>.</p>
${faqHtml(['access', 'cost', 'worked'])}
<div class="btns">${cta('/contact/', ASK)}${cta('/services/', 'Explore services', true)}</div>`,
  faq: ['access', 'cost', 'worked'],
});

PAGES.push({
  path: '/case-study/', noindex: true,
  title: 'METIVRYX Website Audit Case Study',
  desc: 'See how METIVRYX plans to test its own website, record changes and report limitations. Testing is in progress.',
  h1: 'Our first case study: metivryx.com',
  lede: 'METIVRYX is applying its own website audit framework to metivryx.com. The case study will document the baseline, approved changes and follow-up measurements once testing is complete.',
  crumb: 'Case study',
  body: () => `
<div class="notice"><strong>Status: testing in progress.</strong> No results are published yet. We will not show scores, rankings or before-and-after figures until the tests are complete and reviewed.</div>
<h2>Objective and scope</h2>
<p>Test the website's technical quality, discoverability, accessibility and performance, including the cost of the Neural Core animation. Record exclusions and test limitations.</p>
<h2>What we will publish</h2>
<ul class="plain">
<li>The test conditions: date, version, pages sampled, browsers, devices, network settings and tool versions.</li>
<li>Lab results from repeated Lighthouse runs, reported as medians and ranges, on mobile and desktop, with the animation on and off.</li>
<li>Real-user field data, reported separately from lab data, or stated as unavailable when there is not enough of it.</li>
<li>The audit checklist ledger: what passed, failed, was blocked, was untested or did not apply.</li>
<li>Search visibility observations (indexing, impressions, clicks and any AI-answer observations), with dates and sources.</li>
<li>Findings, the changes made and the retest, including unfavorable results and open items.</li>
</ul>
<p>Search traffic can change for reasons unrelated to our work, so we will not infer cause from traffic alone. Read the <a href="/methodology/">methodology</a> this audit follows.</p>
<div class="btns">${cta('/methodology/', 'Our methodology')}${cta('/services/', 'Explore services', true)}</div>`,
});

PAGES.push({
  path: '/about/',
  title: 'About METIVRYX | Evidence-Led Optimization',
  desc: 'Learn why METIVRYX puts evidence, clear recommendations and measurable improvement at the center of website optimization.',
  h1: 'About METIVRYX',
  lede: 'METIVRYX was created around a simple principle: website optimization should be guided by evidence, explained in plain language and evaluated against meaningful results.',
  crumb: 'About',
  body: () => `
<h2>Why METIVRYX exists</h2>
<p>Businesses should not have to interpret a confusing technical report to understand whether their website is working. Our purpose is to make website quality and digital discoverability easier to understand, prioritize and improve.</p>
<h2>What we believe</h2>
<p>Evidence comes before claims. Technology should serve people. AI should support careful analysis rather than substitute for it. Improvements should be tested, limitations acknowledged and decisions explained.</p>
<h2>Holding ourselves to the same standard</h2>
<p>We help small businesses find and fix website problems. Read our <a href="/methodology/">audit method</a> now. We'll share results from our own site after testing and review.</p>
<div class="btns">${cta('/methodology/', 'Learn how we work')}${cta('/services/', 'Explore services', true)}</div>`,
});

// name, label, input attributes, hint
const FIELDS = [
  ['name', 'Your name', 'type="text" autocomplete="name" maxlength="100" required'],
  ['email', 'Email address', 'type="email" autocomplete="email" maxlength="254" required'],
  ['website', 'Page address', 'type="text" inputmode="url" autocomplete="url" autocapitalize="none" spellcheck="false" maxlength="500" required', 'The one public page you want us to look at. For example, https://example.com/quote'],
  ['business', 'Business name (optional)', 'type="text" autocomplete="organization" maxlength="150"'],
  ['goals', 'What should a customer be able to do on that page? (optional)', 'rows="5" maxlength="2000"', 'For example, find your phone number or reach your quote form. Do not include passwords, access tokens, customer records or other sensitive information.'],
];
const field = ([n, label, attrs, hint]) => {
  const common = `id="f-${n}" name="${n}" aria-describedby="${hint ? `${n}-hint ` : ''}${n}-error" ${attrs}`;
  return `<div class="field"><label for="f-${n}">${label}</label>${hint ? `<p class="hint" id="${n}-hint">${hint}</p>` : ''}${n === 'goals' ? `<textarea ${common}></textarea>` : `<input ${common}>`}<p class="field-error" id="${n}-error"></p></div>`;
};

// Contact and Privacy become indexable and join the sitemap only when site/release.json is filled in.
PAGES.push({
  path: '/contact/', noindex: !RELEASED, script: `/contact.js?v=${JS_V}`,
  title: 'Request a Free Website Check | METIVRYX',
  desc: 'Request a Free Website Check of one public page and one customer action. METIVRYX replies with up to two findings by email.',
  h1: 'Request a Free Website Check',
  lede: "Choose one public page and one action, such as finding your phone number or reaching your quote form. We'll email up to two findings in one reply. The Free Website Check excludes calls, form submissions, repairs and a full audit.",
  crumb: 'Contact',
  body: () => `
<noscript><style>#assess{display:none!important}</style><div class="notice"><strong>This form needs JavaScript.</strong> You can email <a href="mailto:contact@metivryx.com">contact@metivryx.com</a> instead.</div></noscript>
<div class="notice" id="assess-closed" tabindex="-1" hidden><strong>Free Website Check requests are not open yet.</strong> In the meantime, explore our <a href="/services/">services</a> and learn <a href="/methodology/">how we approach website optimization</a>.</div>
<div id="assess-trouble" role="status"></div>
<form id="assess" class="form" method="post" action="/api/assessment" novalidate>
<div class="notice bad" id="assess-errors" role="group" aria-labelledby="assess-errors-title" tabindex="-1" hidden><strong id="assess-errors-title">Please check these fields</strong><ul class="plain"></ul></div>
${FIELDS.map(field).join('\n')}
<div class="field check"><input type="checkbox" id="f-consent" name="consent" value="${CONSENT_VERSION}" aria-describedby="consent-error" required><label for="f-consent">${CONSENT_TEXT}</label><p class="field-error" id="consent-error"></p></div>
<div id="assess-check"></div>
<p class="hint">We use the information you submit to respond to your inquiry and discuss potential services. Read our <a href="/privacy/">Privacy Policy</a>.</p>
<button type="submit" class="btn">Send request</button>
<p id="assess-status" class="form-status" role="status"></p>
</form>
<div class="notice" id="assess-done" tabindex="-1" hidden><strong>Thank you. Your Free Website Check request has been received.</strong> Nothing is tested automatically, and no changes will be made to your website.</div>
<h2>What happens next</h2>
<p>Sending the form doesn't start any testing. The box you tick permits a limited, non-intrusive review of the one public page you give us, never changes to your website. We'll confirm the page and action with you by email before we begin. We'll agree on the scope and cost of any paid work before it begins.</p>`,
});

PAGES.push({
  path: '/privacy/', noindex: !RELEASED,
  title: 'Privacy Policy | METIVRYX',
  desc: 'Learn how METIVRYX handles website inquiries, technical information, service providers and privacy requests.',
  h1: 'Privacy Policy',
  lede: `Effective ${EFFECTIVE}. ${OPERATOR}, trading as METIVRYX, uses the information you send to answer your request and discuss services you ask about.`,
  crumb: 'Privacy',
  body: () => `
${RELEASED ? '' : '<div class="notice"><strong>Draft for review.</strong> This policy is not final. The company name and the effective date are still to be confirmed before release.</div>'}
<h2>Information we collect</h2>
<p>When you request a Free Website Check, we collect your name, email address and the page address you want checked, and your business name and goals if you choose to give them. We also record which permission wording you accepted and when. Please do not send passwords, access tokens, customer records or other sensitive information.</p>
<p>Hosting and security systems process technical information, such as IP addresses, browser details and request logs, to deliver and protect the website. To limit repeated submissions, we store a coded form of your IP address with your request and remove it within about two days. We do not store the IP address itself with your request.</p>
<h2>How information is used</h2>
<p>We use your request to respond to you, carry out the Free Website Check you permit and discuss potential services. We use technical information to operate, protect and troubleshoot the website. The permission you give on the form covers only a limited, non-intrusive review of the public page you provide. It does not cover a full audit, account access or changes to your website.</p>
<h2>Service providers</h2>
<p>Cloudflare hosts this website, stores Free Website Check requests and delivers our request alerts. The request form uses Cloudflare Turnstile to tell people from automated spam, which involves processing technical information such as your IP address and browser details. Request alerts and our replies are also handled by our email provider. We may disclose information where the law requires it.</p>
<h2>Cookies and analytics</h2>
<p>We do not use advertising or analytics cookies. The security check on the request form may use technologies it needs to detect automated activity.</p>
<h2>Retention and security</h2>
<p>If your Free Website Check request doesn't lead to paid work, we keep it in our website database for ${REL.retentionDays} days. Each day we delete requests more than ${REL.retentionDays} days old. If you become a client, we keep the records we need for that work separately. We remove the coded address used to limit repeat requests within about two days. Emails, including the alert we receive about your request, are stored separately. This automatic deletion does not cover them, and they may be kept longer when needed to provide services or meet legal obligations. No online system can guarantee absolute security.</p>
<h2>Your choices and rights</h2>
<p>Depending on applicable law, you may have rights to access, correct or delete personal information or object to certain uses. Contact us to make a privacy request, including asking us to delete your request sooner.</p>
<h2>Contact and updates</h2>
<p>For privacy questions, email us at <a href="mailto:contact@metivryx.com">contact@metivryx.com</a>. We will update this policy when our practices change and show the effective date.</p>`,
});

// Approved for the private review branch only (G02.1 Draft 2). Always noindex, so never in the sitemap, and src/index.js
// answers 404 for it outside the review copy. Publishing it is a separate release: see docs/RELEASE-1.0.md.
const askBtn = `<div class="btns"><a class="btn" href="/contact/">${ASK}</a></div>`;
PAGES.push({
  path: '/website-repair-utah/', noindex: true,
  title: 'Utah Website Repair for Small Businesses | METIVRYX',
  desc: 'Does your estimate button lead to a missing page? Request a Free Website Check for one public page on your Utah business website.',
  social: ['Is your estimate button working?', 'Show us where customers get stuck. We’ll check one action on one public page and email you up to two findings.'],
  h1: 'Website repair for Utah small businesses',
  lede: 'Does your estimate button open a “Page not found” message? Show us where it happens.',
  crumb: 'Utah Website Repair',
  body: () => `
<div class="repair">
${askBtn}
<p class="limits">One public page. One customer action. Up to two findings in one email.</p>
<h2>What a repair looks like</h2>
<p>Picture a homeowner in Lehi comparing concrete contractors on a phone. They like the driveway photos on your site and tap <strong>Request an Estimate</strong>. The page they need is gone.</p>
<p>The form may still work at a different address. Before replacing it, we’d check where the button sends customers.</p>
<ol class="steps">
<li><p><strong>Trace the link.</strong> We’d record the page with the button, the address it opens and the error a customer sees.</p></li>
<li><p><strong>Confirm the fix.</strong> You’d tell us which form your office uses for driveway estimates. We’d agree on the change, the cost and who will publish it before any work begins.</p></li>
<li><p><strong>Check the result.</strong> You or your developer publishes the approved change. If a live retest is included, we’d repeat the steps on a phone and a computer and show you where the button opens now.</p></li>
</ol>
<p>Opening the right form answers one question. Confirming that a request reaches your office takes a separate, authorized test.</p>
${askBtn}
<h2>Other problems you can spot on a phone</h2>
<h3>The call button opens the wrong number</h3>
<p>If your phone asks you to confirm a call, compare the number on that screen with your office number, then cancel. The number behind the link can differ from the one printed on the page.</p>
<h3>Something covers the quote button</h3>
<p>A chat bubble can sit over the button on a small screen. A menu can stay open over the form. Send us the page address and tell us which button you’re trying to reach.</p>
<h3>Your form says “Sent,” but no email arrives</h3>
<p>A customer sees a confirmation, yet your inbox stays empty. With separate permission, we can arrange a clearly labeled test with someone at your office who can confirm whether it arrived. We’ll agree on the test and its cost first.</p>
<h2>Already have a developer?</h2>
<p>We can give your developer the page address, steps to reproduce the issue and a way to verify the repair. If you’d like us to make the change, we’ll check what your platform allows and agree on the work with you first.</p>
<p class="related"><a href="/methodology/">See how we check a website</a></p>
<p class="related"><a href="/services/">Explore website audit and repair services</a></p>
<h2>Questions about website repairs</h2>
<h3>Can you fix my website without rebuilding it?</h3>
<p>A broken estimate link may need just one edit. If the same button appears on every service page, we’ll check whether one shared template controls it and explain what else the change could affect.</p>
<h3>Can you find out why my website is slow on a phone?</h3>
<p>The Free Website Check covers one action, such as reaching an estimate button. Finding out why a page loads slowly takes separate performance testing.</p>
<h3>What does a website repair cost?</h3>
<p>The cost depends on what’s broken, how your website is built and how we’ll verify the change. We’ll explain the proposed work and cost before you decide.</p>
<h3>What’s included in the Free Website Check?</h3>
<p>We’ll confirm the page, the action and your permission by email before we begin. We’ll send one results email with up to two findings. If we can’t reproduce the problem, we’ll explain what we could check.</p>
<p>The free check excludes calls, form submissions, account access, repairs and a full audit. Please leave passwords and customer information out of your request.</p>
<h2>Which page should we check?</h2>
<p>Send the address of the page with the button. A short description is enough.</p>
<blockquote class="example"><p>On our driveway page, I tap “Request an Estimate” and get “Page not found.”</p></blockquote>
${askBtn}
</div>`,
});

function shell(p) {
  const url = ORIGIN + p.path;
  const nav = NAV.map(([h, l]) => `<li><a href="${h}"${p.path === h ? ' aria-current="page"' : ''}>${l}</a></li>`).join('');
  const graph = [];
  if (p.home) {
    graph.push({ '@type': 'Organization', '@id': ORIGIN + '/#org', name: 'METIVRYX', url: ORIGIN + '/', logo: ORIGIN + '/apple-touch-icon.png', slogan: TAG, description: 'AI-powered website intelligence and optimization consultancy.' });
    graph.push({ '@type': 'WebSite', '@id': ORIGIN + '/#website', name: 'METIVRYX', url: ORIGIN + '/', publisher: { '@id': ORIGIN + '/#org' }, inLanguage: 'en' });
  } else {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: ORIGIN + '/' }, { '@type': 'ListItem', position: 2, name: p.crumb, item: url }] });
    graph.push({ '@type': 'WebPage', '@id': url + '#webpage', url, name: p.title, description: p.desc, isPartOf: { '@id': ORIGIN + '/#website' }, inLanguage: 'en' });
    if (p.faq) graph.push(faqLd(p.faq));
  }
  const inner = p.home ? p.body : `<div class="wrap"><header class="page-head"><h1>${p.h1}</h1><p class="lede">${p.lede}</p></header>${p.body()}</div>`;
  const headerLogo = `<a class="logo" href="/" aria-label="METIVRYX home">${wordmark.replace('role="img" aria-label="METIVRYX"', 'aria-hidden="true"')}</a>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="${url}">${p.noindex ? '\n<meta name="robots" content="noindex, follow">' : ''}
<meta property="og:title" content="${esc(p.social?.[0] ?? p.title)}">
<meta property="og:description" content="${esc(p.social?.[1] ?? p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="METIVRYX">
<meta property="og:image" content="${ORIGIN}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="METIVRYX Neural Core: a blue and violet 3D particle sphere above the METIVRYX wordmark">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#030611">
<link rel="stylesheet" href="/site.css?v=${CSS_V}">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
</head>
<body${p.home ? ' class="home"' : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">${headerLogo || '<span></span>'}<nav class="nav" aria-label="Main"><ul>${p.home ? '' : `<li><a href="/">Home</a></li>`}${nav}</ul></nav></header>
<main id="main">${inner}</main>
<footer class="site-footer"><div class="inner">
<nav aria-label="Footer"><ul><li><a href="/">Home</a></li>${nav}<li><a href="/privacy/"${p.path === '/privacy/' ? ' aria-current="page"' : ''}>Privacy</a></li></ul></nav>
<p>METIVRYX · ${TAG}</p>
<p>We do not guarantee search rankings, AI citations or business outcomes.</p>
</div></footer>${p.script ? `
<script type="module" src="${p.script}"></script>` : ''}${p.home ? `
<script type="module">
import '/neural-core.js';
{
  // Follows what the visitor chose, not whether the sphere is on screen right now (it also rests while scrolled away).
  const host = document.querySelector('metivryx-neural-core'), b = document.getElementById('pause');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !reduce.matches;
  const label = () => { b.textContent = playing ? 'Pause animation' : 'Play animation'; };
  b.addEventListener('click', () => { if (!host.core) return; playing = !playing; playing ? host.core.resume() : host.core.pause(); label(); });
  reduce.addEventListener('change', () => { playing = !reduce.matches; label(); });
  label();
}
</script>` : ''}
</body>
</html>
`;
}

// Checks: titles/descriptions length, one H1 per page
for (const p of PAGES) {
  const html = shell(p);
  const h1s = (html.match(/<h1[ >]/g) || []).length;
  if (h1s !== 1) throw new Error(`${p.path}: ${h1s} h1`);
  if (RELEASED && /\[(registered|release)|Draft for review/.test(html)) throw new Error(`${p.path}: placeholder left in a release build`);
  if (p.title.length > 60) console.warn(`title too long (${p.title.length}): ${p.path}`);
  if (p.desc.length > 160) console.warn(`description too long (${p.desc.length}): ${p.path}`);
  const dir = p.path === '/' ? out('') : out(p.path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
}
// A rehearsal build gets the rest of the site too, so it can be served and tested.
if (process.env.OUT) cpSync(join(root, 'public'), outDir, { recursive: true, filter: (f) => !f.endsWith('.html') || f.endsWith('404.html') });
copyFileSync(join(root, 'site/site.css'), out('site.css'));
copyFileSync(join(root, 'site/contact.js'), out('contact.js'));

// Sitemap lists only pages that are indexable
const urls = PAGES.filter((p) => !p.noindex).map((p) => `  <url><loc>${ORIGIN}${p.path}</loc><lastmod>${DATE}</lastmod></url>`).join('\n');
writeFileSync(out('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
console.log('built', PAGES.length, 'pages');
