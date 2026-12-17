// Escaping and the page shell (cl-6.newsroom.designer's template, brief 1 rev 2). Every value goes through esc().
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const raw = (s) => ({ __raw: String(s) });
export const html = (strings, ...vals) => strings.reduce((a, s, i) => a + s + (i < vals.length ? (vals[i] && vals[i].__raw !== undefined ? vals[i].__raw : esc(vals[i])) : ''), '');

export const NAV = [
  ['index.html', 'Home'], ['waiting.html', 'Waiting on Dinis'], ['board.html', 'Board'], ['team/index.html', 'Team'], ['decisions.html', 'Decisions'],
  ['stories.html', 'Stories'], ['proof.html', 'Proof'], ['vaults.html', 'Vaults'], ['how-it-works.html', 'How it works'],
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "2026-11-23T14:02:37Z" -> <time datetime="...">23 Nov 2026, 14:02 UTC</time>
// utc: false drops " UTC" for table cells whose column header already says (UTC) (designer rev 10).
export function time(iso, { dateOnly = false, utc = true } = {}) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso || '');
  if (!m) return esc(iso);
  const day = `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
  return html`<time datetime="${iso}">${dateOnly || m[4] === undefined ? day : `${day}, ${m[4]}:${m[5]}${utc ? ' UTC' : ''}`}</time>`;
}

// Long paths and addresses: let them break after each slash, double underscore or @, so phones never scroll sideways.
export const wbr = (s) => esc(s).replace(/(\/|__|@|:(?=[0-9a-f]{8})|\.(?=[a-z]{2,}))/g, '$1<wbr>');

// A source's licence beside its values (designer rev 11), exactly as the source states it, never assumed: the feed
// names it (licence: { name, url, covers }). covers "content": "(Apache 2.0)", linked. covers "code": a repository's
// LICENSE file covers its code, so the content's licence stays unstated (cl-6.newsroom, 12 Dec 2026). None: "(licence
// not stated)". A feed may word the content part ("content", e.g. the data desk: data licences per source). We never relicense; class "ours" is for our own sources that state CC BY 4.0, and none does yet.
export const lic = (s) => {
  if (!s.licence) return '<span class="lic unknown">(licence not stated)</span>';
  if (s.licence.covers === 'code') return html`<span class="lic-code">(repository licence <a href="${s.licence.url}">${s.licence.name}</a> (code); ${s.licence.content || 'content licence not stated'})</span>`;
  return html`<a class="lic" href="${s.licence.url}">(${s.licence.name})</a>`;
};

export const badge = (cls, word) => html`<span class="state ${cls}">${word}</span>`;

// Whole days from the date of a read_at to the build day ("YYYY-MM-DD"); null when either is missing.
export function ageDays(readAt, builtOn) {
  const d = (x) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(x || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };
  const a = d(readAt), b = d(builtOn);
  return a === null || b === null ? null : Math.round((b - a) / 86400000);
}
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

// "Data as of" (designer rev 11, from the PrompTugal strategy): the date of the data read (its pinned commit's time),
// where from, and its age against the build, never "ago". "Old data." past the feed's threshold; "Frozen." for a source
// that no longer changes, never both. Several sources: the oldest one that still changes; frozen ones are counted apart.
export function asOfLine(sources, builtOn, config = {}) {
  const real = sources.filter((s) => s.as_of && !s.fixture);
  const fx = sources.filter((s) => s.as_of && s.fixture);
  const all = real.length ? real : fx;
  if (!all.length || !builtOn) return '';
  const live = all.filter((s) => !s.frozen);
  const pick = (live.length ? live : all).slice().sort((a, b) => a.as_of.localeCompare(b.as_of))[0];
  const n = Math.max(0, ageDays(pick.as_of, builtOn));
  const frozen = pick.frozen, old = !frozen && n > pick.old_after_days;
  const where = pick.fixture ? html`fixture <code>${pick.fixture}</code>`
    : (() => { const repo = pick.self ? config.repo : pick.repo; return html`<code>${raw(wbr(repo || ''))}</code>` + (all.length === 1 ? html` <code>${raw(wbr(pick.path || ''))}</code>` : '') + html` at <a class="mono" href="https://github.com/${repo}/tree/${pick.commit}/${pick.path}">${pick.commit.slice(0, 7)}</a>`; })();
  const flag = frozen ? '<span class="flag">Frozen.</span> ' : old ? '<span class="flag">Old data.</span> ' : '';
  const when = `<time datetime="${esc(pick.as_of)}"><strong>${time(pick.as_of).replace(/<[^>]+>/g, '')}</strong></time>`;
  const nFrozen = all.length - live.length;
  const which = all.length === 1 ? '' : live.length
    ? `, the oldest of this page's ${live.length === 1 ? 'one changing source' : `${live.length} changing sources`}${nFrozen ? ` (${nFrozen} more ${nFrozen === 1 ? 'is' : 'are'} frozen)` : ''}:`
    : `, the oldest of this page's ${all.length} sources:`;
  const cls = frozen ? 'asof frozen' : old ? 'asof old' : 'asof';
  return `  <p class="${cls}">${flag}Data as of ${when}${which ? `${which} ${where}` : `, from ${where}`} ${lic(pick)}. ${n === 0 ? 'From the day this page was built' : `${days(n)} old when this page was built`}.</p>\n`;
}

// The line goes right after the page's lead paragraph, or first when there is none.
const withAsOf = (body, line) => { if (!line) return body; const i = body.indexOf('<p class="lead">'); const j = i < 0 ? -1 : body.indexOf('</p>', i); return j < 0 ? line + body : body.slice(0, j + 4) + '\n' + line.replace(/\n$/, '') + body.slice(j + 4); };

export function page({ path, title, documentTitle = null, description = '', crumbs = [], body, sources = [], builtAt, builtOn = null, config = {}, updatedHtml = null }) {
  const depth = path.split('/').length - 1;
  const up = '../'.repeat(depth);
  const current = path.startsWith('team/') ? 'team/index.html' : path.startsWith('decisions/') ? 'decisions.html' : path.startsWith('vaults/') ? 'vaults.html' : path;
  const nav = NAV.map(([h, t]) => html`<li><a href="${up + h}"${raw(h === current ? ' aria-current="page"' : '')}>${t}</a></li>`).join('\n      ');
  const sourcesNav = config.sources_url ? html`\n      <li><a class="external" href="${config.sources_url}">Sources</a></li>` : '';
  const toPaper = config.paper_url ? html`\n    <a class="to-paper" href="${config.paper_url}">Go to the paper</a>` : '';
  const crumb = crumbs.length ? `<p class="crumbs">${[...crumbs.map(([h, t]) => html`<a href="${up + h}">${t}</a>`), esc(title)].join(' / ')}</p>\n  ` : '';
  const fixture = sources.some((s) => s.fixture) ? '<p class="placeholder-note"><strong>Fixture.</strong> This page is built from a hand-written fixture. Nothing on it is real.</p>\n  ' : '';
  // The source line (designer rev 7): "from {repo} {path} at {short commit, linked}" for each source read.
  const from = sources.map((s) => {
    if (s.fixture) return html`fixture <span class="mono">${raw(wbr(s.fixture))}</span>`;
    const repo = s.self ? config.repo : s.repo;
    return html`<span class="mono">${raw(wbr(repo || ''))}</span> <span class="mono">${raw(wbr(s.path))}</span> at <a class="mono" href="https://github.com/${repo}/tree/${s.commit}/${s.path}">${s.commit.slice(0, 7)}</a> ${raw(lic(s))}`;
  });
  // Stamp: the build day; the read line above gives when each source was read.
  const stamp = builtOn || sources.map((s) => s.read_at).filter(Boolean).sort().pop() || builtAt;
  const updated = updatedHtml ?? `<p class="updated">Page built ${stamp ? time(stamp, { dateOnly: true }) : ''}${from.length ? ` from ${from.join('; ')}` : ''}.</p>`;
  const footPaper = config.paper_url && config.paper_name ? html`; the paper is at <a href="${config.paper_url}">${config.paper_name}</a>` : '';
  const footSources = config.sources_url ? html`\n    <p><a href="${config.sources_url}">Sources</a>: the source pages kept by cl-6.sources.</p>` : '';
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(documentTitle || `${title} · PrompTugal back office`)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="noindex">
<link rel="stylesheet" href="${up}assets/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<header class="masthead">
  <div class="wrap">
    <a class="brand" href="${up}index.html">PrompTugal.news <small>Back office</small></a>${toPaper}
  </div>
</header>

<nav class="nav" aria-label="Back office">
  <div class="wrap">
    <ul>
      ${nav}${sourcesNav}
    </ul>
  </div>
</nav>

<main id="main" class="wrap">
  ${crumb}${fixture}<h1>${esc(title)}</h1>
${updatedHtml ? body : withAsOf(body, asOfLine(sources, builtOn, config))}
  ${updated}
</main>

<footer class="foot">
  <div class="wrap">
    <p>PrompTugal.news back office. Working pages for the team${footPaper}.</p>${footSources}
    <p class="licence">Our pages are released under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Each source keeps its own licence, linked where its values are shown.</p>
    <p>Times are UTC.</p>
  </div>
</footer>
</body>
</html>
`;
}
