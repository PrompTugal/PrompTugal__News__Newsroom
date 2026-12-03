// Escaping and the page shell (cl-6.newsroom.designer's template, brief 1 rev 2). Every value goes through esc().
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const raw = (s) => ({ __raw: String(s) });
export const html = (strings, ...vals) => strings.reduce((a, s, i) => a + s + (i < vals.length ? (vals[i] && vals[i].__raw !== undefined ? vals[i].__raw : esc(vals[i])) : ''), '');

export const NAV = [
  ['index.html', 'Home'], ['board.html', 'Board'], ['team/index.html', 'Team'], ['decisions.html', 'Decisions'],
  ['stories.html', 'Stories'], ['proof.html', 'Proof'], ['vaults.html', 'Vaults'], ['how-it-works.html', 'How it works'],
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "2026-11-23T14:02:37Z" -> <time datetime="...">23 Nov 2026, 14:02 UTC</time>
// utc: false drops " UTC" for table cells whose column header already says (UTC) (designer rev 10).
export function time(iso, { dateOnly = false, utc = true } = {}) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || '');
  if (!m) return esc(iso);
  const day = `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
  return html`<time datetime="${iso}">${dateOnly ? day : `${day}, ${m[4]}:${m[5]}${utc ? ' UTC' : ''}`}</time>`;
}

// Long paths and addresses: let them break after each slash, double underscore or @, so phones never scroll sideways.
export const wbr = (s) => esc(s).replace(/(\/|__|@)/g, '$1<wbr>');

export const badge = (cls, word) => html`<span class="state ${cls}">${word}</span>`;

export function page({ path, title, documentTitle = null, description = '', crumbs = [], body, sources = [], builtAt, config = {}, updatedHtml = null }) {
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
    return html`<span class="mono">${raw(wbr(repo || ''))}</span> <span class="mono">${raw(wbr(s.path))}</span> at <a class="mono" href="https://github.com/${repo}/tree/${s.commit}/${s.path}">${s.commit.slice(0, 7)}</a>`;
  });
  // Stamp: when the data was read (the latest read_at of this page's sources), not when the build ran.
  const stamp = sources.map((s) => s.read_at).filter(Boolean).sort().pop() || builtAt;
  const updated = updatedHtml ?? `<p class="updated">Page built ${stamp ? time(stamp) : ''}${from.length ? ` from ${from.join('; ')}` : ''}.</p>`;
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
${body}
  ${updated}
</main>

<footer class="foot">
  <div class="wrap">
    <p>PrompTugal.news back office. Working pages for the team${footPaper}.</p>${footSources}
    <p>Times are UTC.</p>
  </div>
</footer>
</body>
</html>
`;
}
