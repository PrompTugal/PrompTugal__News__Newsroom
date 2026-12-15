import { ageDays, html, raw, time } from './lib/html.mjs';

// Refresh summaries and pins together after checking for later answers.
// Do not render raw messages, names, contact details or vault identifiers.
const checked = '2026-12-14';
const review = 'https://github.com/PrompTugal/PrompTugal__Agent__Security/blob/4809205ccd4835962221bcae12a4241c5ca56be8/docs/security/reviews/2026-12-14-2047-wake-review.md';
const questions = [
  ['Publication', [
    'Can s50 go live?', 'Can s51 go live?', 'Can s52 go live?',
    'Use the UK correspondent byline?',
    'Confirm Cyber editorial sign-off and credit wording.',
  ]],
  ['Data and operations', [
    'If the contracts figure remains unchanged, how should the paper present it?',
    'Confirm the outstanding Newsroom push permission.',
    'Withdraw the earlier public vault?',
    'Confirm the public data vault.',
    'Retire the earlier image artefact version?',
    'Run a city and country collector?',
  ]],
];

export function waitingPage(builtOn, shell) {
  const days = ageDays(checked, builtOn);
  const age = days > 0 ? `At least ${days} day${days === 1 ? '' : 's'} since review` : 'Original age unknown';
  const groups = questions.map(([heading, items]) => {
    const rows = items.map(q => html`    <li>${q} <span class="meta">${age} · <a href="${review}">Security review</a></span></li>`);
    return html`  <h2>${heading}</h2>
  <ul class="links pages">
${raw(rows.join('\n'))}
  </ul>`;
  });
  return shell({ path: 'waiting.html', title: 'Waiting on Dinis', sources: [],
    crumbs: [['index.html', 'Home']], description: 'Outstanding editorial questions from the latest reviewed snapshot.',
    updatedHtml: html`<p class="updated">Data as of ${raw(time(checked))}. Source licence unknown.</p>`,
    body: html`  <p class="lead">${raw(days > 0 ? '<strong>Older snapshot.</strong> ' : '')}Questions reported on ${raw(time(checked))}. Coverage is partial. Original request dates are unknown.</p>
  <p>Check <a href="decisions.html">recorded decisions</a> for later answers. Ages count UTC days to the build on ${raw(time(builtOn))}.</p>
${raw(groups.join('\n'))}` });
}

// Compare the Newsroom feed with a dated Website lock, without a live fetch.
export const websitePin = '3084bd43be39f3e15faf0eb6d8b5f0e4c138b01c';
export function compareData(src) {
  const lock = 'https://github.com/PrompTugal/PrompTugal__News__Website/blob/c830a67dcdac6ee84e8669587266866f5ec13491/content.lock.json';
  if (src.fixture || src.repo !== 'PrompTugal/PrompTugal__News__Data' || !/^[a-f0-9]{40}$/.test(src.commit))
    return '<p class="meta">Website comparison unknown.</p>';
  return html`<p><strong>${src.commit === websitePin ? 'Same data revision.' : 'Different data revisions. Check dates before comparing counts.'}</strong>
    <a href="${lock}">Website snapshot ${websitePin.slice(0, 7)}</a> (14 Dec 2026) · Newsroom ${src.commit.slice(0, 7)} (${raw(time(src.as_of) || 'date unknown')}).</p>`;
}

export function proofNote(source) {
  const edition = source?.repo === 'PrompTugal/PrompTugal__News__Website__WebSumit-Edition' ? 'Earlier edition' : 'Edition unknown';
  return html` <span class="meta">${edition} · Proof feed ${raw(time(source?.as_of) || 'date unknown')}</span>`;
}
