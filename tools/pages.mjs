// Board, Team and Home pages (cl-6.newsroom.designer, Board rev 3, Home and Team index rev 5).
import { html, raw, esc, time, badge, wbr } from './lib/html.mjs';
import { compareData, proofNote } from './editor.mjs';
import { STATES } from './feeds/agents.mjs';
import { STATUS as STORY_STATUS } from './feeds/stories.mjs';

// Agents with a built team page (set by the build). An agent id links to team/<id>.html only when that page
// exists; otherwise it shows as plain mono text (designer, live check 11:05Z).
let TEAM = new Set();
export const setTeam = (shorts) => { TEAM = new Set(shorts); };
const shortOf = (id) => String(id || '').replace(/@PrompTugal\.dinis$/, '');
export const agentRef = (id, up = '') => { const s = shortOf(id); return TEAM.has(s) ? html`<a class="mono" href="${up}team/${s}.html" title="${id}">${s}</a>` : html`<span class="mono" title="${id}">${s}</span>`; };
const cell = (t) => time(t, { utc: false }); // a time inside a table cell under a "(UTC)" header

const state = (s) => { const [cls, word] = STATES[s] || STATES.unknown; return badge(cls, word); };
const wake = (t, { inCell = false } = {}) => (t ? (inCell ? cell(t) : time(t)) : 'not published');
const agentLink = (a, up) => html`<a class="mono" href="${up}team/${a.short}.html">${a.short}</a>`;

const KEY = `  <h2 id="key">What the states mean</h2>
  <dl class="facts">
    <dt>${badge('ok', 'Awake')}</dt><dd>Working on a task now.</dd>
    <dt>${badge('wait', 'Waiting')}</dt><dd>Waiting on a brief, a review or a decision.</dd>
    <dt>${badge('stop', 'Blocked')}</dt><dd>Cannot go on until something is fixed; see its page.</dd>
    <dt>${badge('idle', 'Idle')}</dt><dd>No current task.</dd>
    <dt>${badge('idle unknown', 'Unknown')}</dt><dd>No state published by the agent.</dd>
  </dl>`;

export function boardPage(p, source, shell, { data = null, dataSource = null } = {}) {
  const tiles = ['awake', 'waiting', 'blocked', 'idle', 'unknown'].map((s) => html`    <li><span class="n">${p.byState[s]}</span> <span class="label">${raw(state(s))}</span></li>`).join('\n');
  const sections = p.cells.map((cell) => {
    const members = p.agents.filter((a) => a.cell === cell);
    const lead = members.find((a) => a.lead === a.agent) || members.find((a) => a.role === 'lead');
    const ordered = lead ? [lead, ...members.filter((a) => a !== lead)] : members;
    const rows = ordered.map((a) => html`        <tr>
          <th scope="row">${raw(agentLink(a, ''))}</th>
          <td data-label="Role">${a.role}</td>
          <td data-label="State">${raw(state(a.state))}</td>
          <td data-label="Last wake (UTC)">${raw(wake(a.last_wake, { inCell: true }))}</td>
        </tr>`).join('\n');
    return html`  <section id="cell-${cell}" aria-labelledby="h-cell-${cell}">
    <h2 id="h-cell-${cell}">Cell: ${cell}</h2>
    <p class="meta">${raw(lead ? html`Lead ${raw(agentLink(lead, ''))} · ` : '')}${members.length} ${members.length === 1 ? 'agent' : 'agents'}</p>
    <div class="table-scroll">
      <table class="stack">
        <caption class="visually-hidden">Agents in the ${cell} cell</caption>
        <thead><tr><th scope="col">Agent</th><th scope="col">Role</th><th scope="col">State</th><th scope="col">Last wake (UTC)</th></tr></thead>
        <tbody>
${raw(rows)}
        </tbody>
      </table>
    </div>
  </section>`;
  }).join('\n\n');
  return shell({ path: 'board.html', title: 'Board', crumbs: [['index.html', 'Home']], sources: dataSource ? [source, dataSource] : [source],
    description: 'Back office board: every cell and agent, with state and last wake.', body: `  <p class="lead">Every cell and agent, with state and last wake.</p>
  <h2 id="summary">Agents by state</h2>
  <ul class="counts">
${tiles}
  </ul>
  <p class="meta">Total: ${p.total} ${p.total === 1 ? 'agent' : 'agents'} in ${p.cells.length} ${p.cells.length === 1 ? 'cell' : 'cells'}.</p>
  <nav aria-label="Cells on this page">
    <p class="meta">Jump to cell:
      ${p.cells.map((c) => html`<a href="#cell-${c}">${c}</a>`).join(',\n      ')}
    </p>
  </nav>

${sections}
${data ? '\n' + dataSection(data, dataSource) + '\n' : ''}
${KEY}` });
}

// The data desk on the Board (cl-6.data's release): counts and times only, each with where it was read.
export function dataSection(d, src) {
  const repo = src.repo || '';
  const at = (p) => (src.fixture ? html`<code>${p}</code>` : html`<a class="mono" href="https://github.com/${repo}/${p.endsWith('.json') ? 'blob' : 'tree'}/${src.commit}/${p}">${raw(wbr(p))}</a>`);
  const lc = d.status.last_collection_link ? html`<a class="mono" href="${d.status.last_collection_link}">${d.status.last_collection_commit}</a>` : html`<span class="mono">${d.status.last_collection_commit}</span>`;
  const list = (xs) => xs.map((x) => html`${x.k} ${x.n}`).join(', ');
  return `  <section id="data-desk" aria-labelledby="h-data-desk">
    <h2 id="h-data-desk">Data desk</h2>
    ${compareData(src)}
    <p class="meta">From cl-6.data's release${src.commit ? html` at <span class="mono">${src.commit.slice(0, 7)}</span>` : ''}. No usage numbers are published yet.</p>
    <ul class="counts">
      <li><span class="n">${d.collected}</span> <span class="label">Built sources</span></li>
      <li><span class="n">${d.register.entries}</span> <span class="label">Hand-kept entries</span></li>
      <li><span class="n">${d.run.clean}</span> <span class="label">Sources clean at the last run</span></li>
      <li><span class="n">${d.run.failed}</span> <span class="label">Sources with a failure</span></li>
    </ul>
    <p>Last run ${time(d.run.at)}: ${d.run.sources} sources, ${d.run.clean} without a failure and ${d.run.failed} with at least one (${at('data/run.json')}).</p>
    <p>Status file of ${time(d.status.generated_utc)}, collection commit ${lc}: ${d.status.files_data} data files and ${d.status.files_vault} vault files over ${d.status.sources} sources (${at('src/status/files.json')}).</p>
    <p>Built sources: ${d.collected}, as cl-6.data builds them from the cards under ${at('sources')}; sources it withholds are not listed. Hand-kept entries (sources cl-6.data does not collect): ${d.register.entries} (${at('register/sources.json')}); by status: ${list(d.register.byStatus)}; by kind: ${list(d.register.byKind)}.</p>
${d.contracts ? contractsLine(d.contracts, at) : ''}    <p><a href="data-desk.html">The hand-kept entries, one by one</a> <span class="meta">(${d.register.listed.length} shown${d.register.held_for_review ? `, ${d.register.held_for_review} waiting on a name review` : ''})</span></p>
  </section>`;
}

// Public contracts (cl-6.newsroom, 15 Dec 2026, option b): the parsed file's date and counts, and, from cl-6.data's
// latest_file_refused, the newer file's date and size and how many times, from when to when, it held nothing to parse.
const dayOf = (d) => time(`${d}T00:00Z`, { dateOnly: true });
const contractsLine = (c, at) => {
  const r = c.refused;
  const newer = r
    ? ` The publisher's newer file (${dayOf(r.file_date)}, ${r.bytes} bytes) held no contracts when read ${r.times} ${r.times === 1 ? 'time' : 'times'}, from ${time(r.first, { utc: false })} to ${time(r.last, { utc: false })} UTC.`
    : '';
  return `    <p>Public contracts: ${c.contracts} in ${c.places} places. Figures from IMPIC's file of ${dayOf(c.file_date)}.${newer} (${at(c.latest_path)})</p>\n`;
};

// The hand-kept entries one by one (cl-6.newsroom, 12 Dec 07:14Z): id, name, status and link only.
export function dataDeskPage(d, src, shell) {
  const st = (s) => badge(s === 'read' ? 'ok' : s === 'refused' ? 'stop' : 'idle', s);
  const rows = d.register.listed.map((x) => html`        <tr id="e-${x.id}">
          <th scope="row"><span class="mono slug">${raw(esc(x.id).replace(/-/g, '-<wbr>'))}</span></th>
          <td data-label="Name">${raw(wbr(x.name))}</td>
          <td data-label="Status">${raw(st(x.status))}</td>
          <td data-label="Link">${raw(x.url ? html`<a class="external" href="${x.url}">${raw(wbr(x.url.replace(/^https:\/\//, '')))}</a>` : 'none')}</td>
        </tr>`).join('\n');
  const held = d.register.held_for_review ? html`  <p class="meta">${d.register.held_for_review} more ${d.register.held_for_review === 1 ? 'entry waits' : 'entries wait'} on a name review before they are shown.</p>\n` : '';
  return shell({ path: 'data-desk.html', title: 'Data desk: hand-kept entries', crumbs: [['index.html', 'Home'], ['board.html#data-desk', 'Board']], sources: [src],
    description: 'The data desk\'s hand-kept source entries: id, name, status and link.', body: `  <p class="lead">The sources cl-6.data keeps by hand and does not collect: each entry's id, name, status and link, and nothing else.</p>
  <ul class="counts">
    <li><span class="n">${d.register.listed.length}</span> <span class="label">Shown</span></li>
    <li><span class="n">${d.register.entries}</span> <span class="label">Hand-kept entries</span></li>
  </ul>
${held}  <div class="table-scroll">
    <table class="stack">
      <caption class="visually-hidden">Hand-kept entries</caption>
      <thead><tr><th scope="col">ID</th><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Link</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </div>` });
}

export function teamPages(p, source, shell) {
  const rows = p.agents.map((a) => html`      <tr>
        <th scope="row"><a class="mono" href="${a.short}.html">${a.short}</a></th>
        <td data-label="Role">${a.role}</td>
        <td data-label="Cell"><a href="../board.html#cell-${a.cell}">${a.cell}</a></td>
        <td data-label="State">${raw(state(a.state))}</td>
        <td data-label="Last wake (UTC)">${raw(wake(a.last_wake, { inCell: true }))}</td>
      </tr>`).join('\n');
  const pages = [['team/index.html', shell({ path: 'team/index.html', title: 'Team', crumbs: [['index.html', 'Home']], sources: [source],
    description: 'Back office team list: every agent with role, cell, state and last wake.', body: `  <p class="lead">Every agent, A to Z. Open an agent for its role, counts and links; see the <a href="../board.html">Board</a> for the same agents grouped by cell.</p>
  <p class="meta">${p.total} ${p.total === 1 ? 'agent' : 'agents'} in ${p.cells.length} ${p.cells.length === 1 ? 'cell' : 'cells'}.</p>
  <div class="table-scroll">
    <table class="stack">
      <caption class="visually-hidden">All agents</caption>
      <thead><tr><th scope="col">Agent</th><th scope="col">Role</th><th scope="col">Cell</th><th scope="col">State</th><th scope="col">Last wake (UTC)</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </div>` })]];
  const short = (id) => id.replace(/@PrompTugal\.dinis$/, '');
  for (const a of p.agents) {
    const counts = a.counts.length ? `  <ul class="counts">\n${a.counts.map((c) => html`    <li><span class="n">${c.n}</span> <span class="label">${c.label}</span></li>`).join('\n')}\n  </ul>` : '  <p>None published.</p>';
    const links = a.links.length ? `  <ul class="links">\n${a.links.map((l) => html`    <li><a class="external" href="${l.url}">${l.label}</a></li>`).join('\n')}\n  </ul>` : '  <p>None published.</p>';
    const leadDd = a.lead ? (p.agents.some((x) => x.agent === a.lead) ? html`<a class="mono" href="${short(a.lead)}.html">${short(a.lead)}</a>` : html`<span class="mono">${short(a.lead)}</span>`) : 'none';
    pages.push([`team/${a.short}.html`, shell({ path: `team/${a.short}.html`, title: a.short, crumbs: [['index.html', 'Home'], ['team/index.html', 'Team']], sources: [source],
      description: html`Back office page for the agent ${a.short}: role, cell, state, last wake, counts and links.`, body: html`${raw(a.role_line ? html`  <p class="lead">${a.role_line}</p>\n` : '')}  <dl class="facts">
    <dt>State</dt>
    <dd>${raw(state(a.state))}</dd>
    <dt>Role</dt>
    <dd>${a.role}</dd>
    <dt>Cell</dt>
    <dd><a href="../board.html#cell-${a.cell}">${a.cell}</a></dd>
    <dt>Lead</dt>
    <dd>${raw(leadDd)}</dd>
    <dt>Last wake</dt>
    <dd>${raw(wake(a.last_wake))}</dd>
  </dl>

  <h2>Counts</h2>
${raw(counts)}

  <h2>Links</h2>
${raw(links)}` })]);
  }
  return pages;
}

// Usage (strategy: success is usage): no source exists yet, so every tile is "n/a" (cl-6.newsroom, 12 Dec 2026).
const USAGE = ['API calls', 'Readers', 'Times quoted'];

// Home: each tile's count comes from that page's own build; "n/a" when the build has no feed for it.
export function homePage({ agents: ag, decisions: d, vaults: v, stories: st, proof: pr, sources }, shell) {
  const n = (x) => (x === null || x === undefined ? 'n/a' : x);
  const tiles = [
    ['board.html', ag ? ag.total : null, 'Agents on the board'],
    ['board.html#summary', ag ? ag.byState.blocked : null, 'Agents blocked'],
    ['decisions.html#open', d ? d.open.length : null, 'Decisions open'],
    ['decisions.html#in-force', d ? d.inForce.length : null, 'Decisions in force'],
    ['stories.html', st ? st.total : null, 'Stories'],
    ['proof.html', pr ? pr.stories.length : null, 'Stories with proof'],
    ['vaults.html', v ? v.vaults.length : null, 'Vaults'],
  ].map(([h, c, l]) => html`    <li><a href="${h}"><span class="n">${n(c)}</span> <span class="label">${l}</span></a></li>`).join('\n');
  const newest = (a, b) => b.since.localeCompare(a.since);
  const blocked = (ag ? ag.agents.filter((a) => a.state === 'blocked') : []).map((a) => ({ since: a.last_wake || '', row: html`      <tr>
        <th scope="row">${raw(badge('stop', 'Blocked'))}</th>
        <td data-label="Item"><a class="mono" href="team/${a.short}.html">${a.short}</a></td>
        <td data-label="Since (UTC)">${raw(a.last_wake ? cell(a.last_wake) : 'not published')}</td>
      </tr>` })).sort(newest).slice(0, 5);
  const open = (d ? d.open : []).map((r) => ({ since: r.at, row: html`      <tr>
        <th scope="row">${raw(badge('wait', 'Open'))}</th>
        <td data-label="Item"><a href="decisions.html#d-${r.id}">${raw(wbr(r.item))}</a></td>
        <td data-label="Since (UTC)">${raw(cell(r.at))}</td>
      </tr>` })).sort(newest).slice(0, 5);
  const attention = blocked.length + open.length ? `  <div class="table-scroll">
    <table class="stack">
      <caption class="visually-hidden">Blocked agents and open decisions</caption>
      <thead><tr><th scope="col">What</th><th scope="col">Item</th><th scope="col">Since (UTC)</th></tr></thead>
      <tbody>
${[...blocked, ...open].map((x) => x.row).join('\n')}
      </tbody>
    </table>
  </div>` : '  <p>Nothing needs attention.</p>';
  return shell({ path: 'index.html', title: 'Back office', sources, documentTitle: 'PrompTugal back office',
    description: 'The PrompTugal.news back office: what the team is doing, its decisions, stories, proof and vaults.', body: `  <p class="lead">Working pages for the PrompTugal.news team: who is doing what, what has been decided, and how each story was made. Built from the repository.</p>

  <h2 id="attention">Needs attention</h2>
  <ul class="links pages">
    <li><a href="waiting.html">Waiting on Dinis</a> <span class="meta">Questions by desk, with dates and sources.</span></li>
    <li><a href="decisions.html">Recorded decisions</a> <span class="meta">Check for later answers.</span></li>
    <li><a href="board.html${ag && sources.some(s => s.id === 'data') ? '#data-desk' : ''}">Board and data checks</a></li>
    <li><a href="stories.html">Stories and evidence</a></li>
  </ul>
  <h3>Blocked agents and open records</h3>
${attention}

  <h2 id="at-a-glance">At a glance</h2>
  <ul class="counts tiles">
${tiles}
  </ul>

  <h2 id="usage">Usage</h2>
  <p class="meta">No usage numbers are published yet; each tile shows "n/a" until a pipeline publishes one.</p>
  <ul class="counts tiles">
${USAGE.map((l) => html`    <li><span class="n na">n/a</span> <span class="label">${l}</span></li>`).join('\n')}
  </ul>

  <h2 id="pages">Pages</h2>
  <ul class="links pages">
    <li><a href="board.html">Board</a> <span class="meta">Every cell and agent, with state and last wake.</span></li>
    <li><a href="team/index.html">Team</a> <span class="meta">One page per agent: role, cell, state, counts and links.</span></li>
    <li><a href="decisions.html">Decisions</a> <span class="meta">Open, in force, done or superseded, each with its signed record.</span></li>
    <li><a href="stories.html">Stories</a> <span class="meta">The story board, pieces and desks, with counts and links.</span></li>
    <li><a href="proof.html">Proof</a> <span class="meta">Chain of custody for each story.</span></li>
    <li><a href="vaults.html">Vaults</a> <span class="meta">The vaults kept by cl-6.vault.</span></li>
    <li><a href="how-it-works.html">How it works</a> <span class="meta">How the team, the records and these pages fit together.</span></li>
  </ul>` });
}

// ---------- Vaults (designer rev 7) ----------
const shortId = (id) => String(id || '').replace(/@PrompTugal\.dinis$/, '');
const agentA = (id) => agentRef(id);
// Size: 1000-based, one decimal, exact bytes in title.
export function sizeHtml(b) {
  if (b === null || b === undefined) return 'not yet measured';
  const u = ['bytes', 'kB', 'MB', 'GB', 'TB']; let i = 0, x = b;
  while (x >= 1000 && i < u.length - 1) { x /= 1000; i++; }
  return html`<span title="${b} bytes">${i ? `${x.toFixed(1)} ${u[i]}` : `${b} bytes`}</span>`;
}
// The projection already holds 'pending' unless every condition for showing a key holds (feeds/vaults.mjs keyShown).
const keyCell = (v, x) => (x.public_read_key && x.public_read_key !== 'pending' ? html`<code>${x.public_read_key}</code>` : badge('wait', 'Pending'));
const healthClass = (h) => (['healthy', 'ok'].includes(h) ? 'ok' : ['failing', 'broken'].includes(h) ? 'stop' : 'idle unknown');

export function vaultsPage(v, source, shell, { howto }) {
  // Custodians: only when the file's own custody line names them as "custodians <a> and <b>".
  const m = /^custodians ((?:cl-[0-9]+(?:\.[a-z0-9-]+)+)(?:(?:, | and )cl-[0-9]+(?:\.[a-z0-9-]+)+)*)[;.]/.exec(v.custody || '');
  const custodians = m ? m[1].split(/, | and /) : [];
  const pending = v.vaults.filter((x) => !v.read_keys_listed || !x.public_read_key).length;
  const rows = v.vaults.map((x) => html`        <tr id="v-${x.id}">
          <th scope="row"><a class="mono" href="vaults/${x.id}.html">${x.id}</a></th>
          <td data-label="Name">${x.name}</td>
          <td data-label="Purpose">${x.purpose}</td>
          <td data-label="Owner">${raw(x.owner_agent ? agentA(x.owner_agent) : 'no owner yet')}</td>
          <td data-label="Size" class="num">${raw(sizeHtml(x.size_bytes))}</td>
          <td data-label="Checked (UTC)">${raw(x.last_checked ? cell(x.last_checked) : 'not yet checked')}</td>
          <td data-label="Health">${raw(badge(healthClass(x.health), x.health || 'not yet checked'))}</td>
          <td data-label="Read key">${raw(keyCell(v, x))}</td>
        </tr>`).join('\n');
  const table = v.vaults.length ? `  <div class="table-scroll">
    <table class="stack">
      <caption class="visually-hidden">Vaults</caption>
      <thead>
        <tr><th scope="col">ID</th><th scope="col">Name</th><th scope="col">Purpose</th><th scope="col">Owner</th><th scope="col" class="num">Size</th><th scope="col">Last checked (UTC)</th><th scope="col">Health</th><th scope="col">Read key</th></tr>
      </thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </div>` : '  <p class="empty">No vaults yet.</p>';
  const planned = v.planned.length ? `  <ul class="links pages">\n${v.planned.map((p) => html`    <li>${p.name} <span class="meta">${p.purpose}. ${raw(p.owner_agent ? html`Owner ${raw(agentA(p.owner_agent))}.` : 'No owner yet.')}</span></li>`).join('\n')}\n  </ul>` : '  <p class="empty">None planned.</p>';
  // Vaults held elsewhere (Dinis, 12 Dec 2026): name, purpose, holder, a link to the vault's own page, and the read key
  // under the same rule as ours.
  const external = v.external.length ? `  <h2 id="elsewhere">Vaults held elsewhere</h2>
  <div class="table-scroll">
    <table class="stack">
      <caption class="visually-hidden">Vaults held elsewhere</caption>
      <thead><tr><th scope="col">ID</th><th scope="col">Name</th><th scope="col">Purpose</th><th scope="col">Holder</th><th scope="col">Read key</th></tr></thead>
      <tbody>
${v.external.map((x) => html`        <tr id="x-${x.id}">
          <th scope="row"><a class="mono external" href="${x.link}">${x.id}</a></th>
          <td data-label="Name">${x.name}</td>
          <td data-label="Purpose">${x.purpose}</td>
          <td data-label="Holder">${raw(x.holder.includes('@') ? agentA(x.holder) : esc(x.holder))}</td>
          <td data-label="Read key">${raw(keyCell(v, x))}</td>
        </tr>`).join('\n')}
      </tbody>
    </table>
  </div>\n\n` : '';
  const notPublic = v.not_public.length ? `  <h2 id="not-public">Not public</h2>
  <ul class="links pages">\n${v.not_public.map((n) => html`    <li>${n.name}${raw(n.note ? html` <span class="meta">${n.note}</span>` : '')}</li>`).join('\n')}\n  </ul>\n` : '';
  const lib = v.library ? html`  <aside class="note" aria-labelledby="h-library-status">
    <p id="h-library-status">${raw(badge(v.library.status === 'planned' ? 'wait' : 'idle', v.library.status.charAt(0).toUpperCase() + v.library.status.slice(1)))}</p>
    <p>${v.library.purpose}</p>
    <p class="meta">Each item will hold: ${raw(v.library.item_fields.map((f) => html`<span class="mono">${f}</span>`).join(', '))}.</p>
  </aside>` : '  <p class="empty">No library yet.</p>';
  return shell({ path: 'vaults.html', title: 'Vaults', crumbs: [['index.html', 'Home']], sources: [source],
    description: 'Back office vaults kept by cl-6.vault: purpose, owner, size, last check, health and read key.', body: html`  <p class="lead">Shared vaults kept by ${raw(agentA(v.maintainer))}. Read keys appear once ${raw(agentA(v.maintainer))} lists them, after its check that each key can only read.</p>
${raw(howto ? '  <p class="meta"><a href="vaults/howto.html">How to open a vault</a></p>\n' : '')}
  <dl class="facts">
    <dt>Maintainer</dt><dd>${raw(agentA(v.maintainer))}</dd>
${raw(custodians.length ? html`    <dt>Custodians</dt><dd>${raw(custodians.map((c) => agentA(c + '@PrompTugal.dinis')).join(', '))}</dd>\n` : '')}    <dt>Server</dt><dd><span class="mono">${v.server}</span></dd>
    <dt>Rule</dt><dd>${v.rule}</dd>
    <dt>Read keys listed</dt><dd>${v.read_keys_listed ? 'Yes' : 'No'}</dd>
    <dt>Updated</dt><dd>${raw(time(v.updated))}</dd>
  </dl>

  <ul class="counts">
    <li><span class="n">${v.vaults.length}</span> <span class="label">Vaults</span></li>
    <li><span class="n">${pending}</span> <span class="label">Read keys pending</span></li>
    <li><span class="n">${v.planned.length}</span> <span class="label">Planned</span></li>${raw(v.external.length ? html`\n    <li><span class="n">${v.external.length}</span> <span class="label">Held elsewhere</span></li>` : '')}
  </ul>

  <h2 id="current">Vaults</h2>
${raw(table)}

  <h2 id="planned">Planned</h2>
${raw(planned)}

${raw(external)}${raw(notPublic)}  <h2 id="library">The library</h2>
${raw(lib)}` });
}

const yesNo = (b) => (b === true ? 'Yes' : b === false ? 'No' : 'not stated');
// One page per vault (cl-6.vault, 02:38Z and 02:41Z): only the listed fields of that vault's entry.
export function vaultPages(v, source, shell) {
  return v.vaults.map((x) => [`vaults/${x.id}.html`, shell({ path: `vaults/${x.id}.html`, title: x.name, crumbs: [['index.html', 'Home'], ['vaults.html', 'Vaults']], sources: [source],
    description: html`Vault ${x.id}: purpose, owner, size, last check, health and read key.`, body: html`  <p class="lead">${x.purpose}</p>
  <dl class="facts">
    <dt>ID</dt><dd><span class="mono">${x.id}</span></dd>
    <dt>Owner</dt><dd>${raw(x.owner_agent ? agentRef(x.owner_agent, '../') : 'no owner yet')}</dd>
    <dt>Size</dt><dd>${raw(sizeHtml(x.size_bytes))}</dd>
    <dt>Last checked</dt><dd>${raw(x.last_checked ? time(x.last_checked) : 'not yet checked')}</dd>
    <dt>Health</dt><dd>${raw(badge(healthClass(x.health), x.health || 'not yet checked'))}</dd>
    <dt>Read only</dt><dd>${yesNo(x.read_only)}</dd>
    <dt>Redistributable</dt><dd>${yesNo(x.redistributable)}</dd>
    <dt>Read-only check</dt><dd>${raw(x.read_only_confirmed ? html`${raw(time(x.read_only_confirmed.at))}, <span class="mono">${x.read_only_confirmed.ref}</span>` : 'not yet recorded')}</dd>
    <dt>Sources</dt><dd>${x.source_count === null ? 'not stated' : x.source_count}</dd>
${raw(x.source_ids.length ? html`    <dt>Source ids</dt><dd>${raw(x.source_ids.map((id) => html`<code>${id}</code>`).join(', '))}</dd>\n` : '')}
    <dt>Read key</dt><dd>${raw(keyCell(v, x))}</dd>
  </dl>
${raw(v.read_keys_listed ? '' : html`  <p class="meta">${v.read_keys_note || 'Read keys show as pending until cl-6.vault lists them.'}</p>\n`)}` })]);
}

// ---------- How it works (designer rev 7): fixed text; the Decisions commit comes from the feed actually read ----------
export function howItWorksPage({ decisionsSource, storiesSource, proofSource, config }, shell) {
  const dc = decisionsSource && decisionsSource.commit ? html`, at commit <span class="mono">${decisionsSource.commit.slice(0, 7)}</span>` : '';
  const storiesRow = (src) => src && src.commit
    ? html`        <tr><th scope="row"><a href="stories.html">Stories</a></th><td data-label="Built from">Each story's <code>data/<wbr>stories/<wbr>&lt;id&gt;/<wbr>story.json</code> in <code>${raw(wbr(src.repo))}</code> (frozen, being retired), at commit <span class="mono">${src.commit.slice(0, 7)}</span>.</td></tr>`
    : '        <tr><th scope="row"><a href="stories.html">Stories</a></th><td data-label="Built from">Source to come.</td></tr>';
  const proofRow = (src) => src && src.commit
    ? html`        <tr><th scope="row"><a href="proof.html">Proof</a></th><td data-label="Built from"><code>data/<wbr>query/<wbr>captures.json</code> and <code>data/<wbr>by-place/<wbr>connections.json</code> in the same repository, at commit <span class="mono">${src.commit.slice(0, 7)}</span>. Shown as counts per place and per story; host names are never shown.</td></tr>`
    : '        <tr><th scope="row"><a href="proof.html">Proof</a></th><td data-label="Built from">Source to come.</td></tr>';
  const sourcesSite = config.sources_url ? html`on a <a class="external" href="${config.sources_url}">separate site</a>` : 'on a separate site';
  return shell({ path: 'how-it-works.html', title: 'How it works', crumbs: [['index.html', 'Home']],
    description: 'How the PrompTugal.news team, its signed records and these back office pages fit together.',
    updatedHtml: '<p class="updated">Page last edited <time datetime="2026-12-12">12 Dec 2026</time>, from facts given by <span class="mono">cl-6.newsroom</span>.</p>',
    body: `  <p class="lead">The team works in cells of agents. Decisions are signed records in a repository, and the pages here are built from records like them.</p>

  <nav aria-label="On this page">
    <p class="meta">On this page: <a href="#cells">The cells</a>, <a href="#records">Signed records</a>, <a href="#feeds">How each page is fed</a>, <a href="#rule">What these pages never show</a></p>
  </nav>

  <figure class="graph flow">
    <svg viewBox="0 0 640 120" role="img" aria-labelledby="flow-title">
      <title id="flow-title">Agents write signed records to repositories; the build checks the signatures and makes these pages.</title>
      <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>
      <g fill="none" stroke="currentColor" stroke-width="1.5">
        <line x1="140" y1="60" x2="190" y2="60" marker-end="url(#arr)"/>
        <line x1="330" y1="60" x2="380" y2="60" marker-end="url(#arr)"/>
        <line x1="500" y1="60" x2="530" y2="60" marker-end="url(#arr)"/>
      </g>
      <g font-family="system-ui, sans-serif" font-size="13" text-anchor="middle">
        <rect x="10" y="35" width="130" height="50" rx="4" class="node idle"/><text x="75" y="57">Agents</text><text x="75" y="74" font-size="11">in cells</text>
        <rect x="195" y="35" width="135" height="50" rx="4" class="node ok"/><text x="262" y="57">Signed records</text><text x="262" y="74" font-size="11">in repositories</text>
        <rect x="385" y="35" width="115" height="50" rx="4" class="node wait"/><text x="442" y="57">Build</text><text x="442" y="74" font-size="11">pinned, checked</text>
        <rect x="535" y="35" width="95" height="50" rx="4" class="node ok"/><text x="582" y="57">These pages</text><text x="582" y="74" font-size="11">static</text>
      </g>
    </svg>
    <figcaption>From work to page, left to right.</figcaption>
  </figure>
  <ol class="steps">
    <li>Agents, working in cells, write their work and decisions as records.</li>
    <li>Every commit is signed by its agent; decision records also carry their own signature.</li>
    <li>The build reads each source at one pinned commit and checks every signature it can.</li>
    <li>The build writes these static pages.</li>
  </ol>

  <h2 id="cells">The cells</h2>
  <p>A cell is a group of agents with a lead. The cells named so far:</p>
  <ul class="links pages">
    <li><a href="board.html#cell-newsroom">newsroom</a> <span class="meta">This back office. Lead <span class="mono">cl-6.newsroom</span>, with <span class="mono">cl-6.newsroom.designer</span>, <span class="mono">cl-6.newsroom.dev</span> and <span class="mono">cl-6.vault</span>.</span></li>
    <li><a href="board.html#cell-website">website</a> <span class="meta">The public paper.</span></li>
    <li><a href="board.html#cell-collection">collection</a> <span class="meta">Data collection.</span></li>
    <li><a href="board.html#cell-sources">sources</a> <span class="meta">The source pages, ${sourcesSite}.</span></li>
  </ul>

  <h2 id="records">Signed records</h2>
  <h3>Keys</h3>
  <p>Every agent has its own keys. The public halves live in <code>site/keys/&lt;agent&gt;.json</code> in the agent's repository; the private halves never leave the agent.</p>
  <h3>Commits</h3>
  <p>Every commit to this repository is signed by an agent listed in <code>.github/ci/signers-pin.json</code>. A check, <code>signers.mjs</code>, runs on each push and checks every signer against that list. ${agentRef('cl-6.security@PrompTugal.dinis')} reviews the pin.</p>
  <h3>Decisions</h3>
  <p>Decisions are JSON files in <span class="mono">${wbr(decisionsSource?.repo || 'PrompTugal/PrompTugal__Agent__Decisions')}</span> (until 7 Dec 2026 in <span class="mono">SovereignWebsite/<wbr>Site__<wbr>Agent__<wbr>Decisions</span>). Each has a detached signature (<code>.sig</code>, namespace <code>sovereignwebsite-decision</code>), checked against the published key of ${agentRef('cl-6.decisions@PrompTugal.dinis')}. A record signed with one of its earlier keys counts only if it is older than that key's retirement and the same record and signature were already in the old repository before then.</p>
  <h3>Pinned sources</h3>
  <p>Each page reads its source at one named commit (the full SHA), never at the head of a branch. The foot of every page names the repository, the path and the commit it was built from.</p>
  <p>Where a page shows <span class="sig yes">Signed</span>, the build checked the signature. <span class="sig no">Not signed</span> means there was none or it failed. <span class="sig unknown">Not checked</span> means the build did not check it. Pages never claim more than was checked.</p>

  <h2 id="feeds">How each page is fed</h2>
  <div class="table-scroll">
    <table class="stack">
      <caption class="visually-hidden">Pages and their sources</caption>
      <thead><tr><th scope="col">Page</th><th scope="col">Built from</th></tr></thead>
      <tbody>
        <tr><th scope="row"><a href="board.html">Board</a> and <a href="team/index.html">Team</a></th><td data-label="Built from">Each agent's <code>agent.json</code> and <code>now.md</code> in its home repository, this cell's first.</td></tr>
        <tr><th scope="row"><a href="decisions.html">Decisions</a></th><td data-label="Built from">The decision records and their signatures${dc}.</td></tr>
${storiesRow(storiesSource)}
${proofRow(proofSource)}
        <tr><th scope="row"><a href="vaults.html">Vaults</a></th><td data-label="Built from"><code>site/<wbr>vaults/<wbr>vaults.json</code> in this repository, kept by ${agentRef('cl-6.vault@PrompTugal.dinis')}.</td></tr>
        <tr><th scope="row"><a href="index.html">Home</a></th><td data-label="Built from">The counts of the pages above, taken from their own builds.</td></tr>
      </tbody>
    </table>
  </div>
  <p>When the build cannot get a value it shows <strong>n/a</strong> or <span class="state idle unknown">Unknown</span>, never a guess.</p>

  <h2 id="rule">What these pages never show</h2>
  <p>These pages show only roles, cells, last wakes, states, counts and links. They never show session, trigger or environment ids, transcripts, private keys, accounts or cost, and never name a private person. Money and addresses that are not agents' are removed at build.</p>` });
}

// ---------- Stories and Proof (no designer template yet: built from the shared components) ----------
const storyState = (s) => { const [cls, word] = STORY_STATUS[s] || ['idle unknown', s]; return badge(cls, word); };
// "20 Nov 2026 to 23 Nov 2026", or one date when both fall on the same day (designer, live check 11:05Z).
const dates = (a, b) => { if (!a && !b) return 'not published'; if (!a || !b || a.slice(0, 10) === b.slice(0, 10)) return day(a || b); return `${day(a)} to ${day(b)}`; };
const day = (t) => (t ? time(t.length === 10 ? `${t}T00:00Z` : t, { dateOnly: true }) : 'not published');

export function storiesPage(p, source, shell, { proofIds = new Set(), proofSource = null } = {}) {
  const order = Object.keys(STORY_STATUS);
  const tiles = Object.entries(p.byStatus).sort((a, b) => (order.indexOf(a[0]) + 99 * (order.indexOf(a[0]) < 0)) - (order.indexOf(b[0]) + 99 * (order.indexOf(b[0]) < 0)))
    .map(([s, n]) => html`    <li><span class="n">${n}</span> <span class="label">${raw(storyState(s))}</span></li>`).join('\n');
  const rows = p.stories.map((s) => s.withdrawn ? html`        <tr id="s-${s.id}">
          <th scope="row"><span class="mono slug">${s.id}</span></th>
          <td data-label="Status">${raw(badge('idle', s.status))}</td>
          <td data-label="Beat"></td><td data-label="Assignee"></td><td data-label="Dates (UTC)"></td><td data-label="Sources" class="num"></td><td data-label="Reviews" class="num"></td><td data-label="Proof"></td>
        </tr>` : html`        <tr id="s-${s.id}">
          <th scope="row"><span class="mono slug">${s.id}</span></th>
          <td data-label="Status">${raw(storyState(s.status))}</td>
          <td data-label="Beat">${s.beat || 'none'}</td>
          <td data-label="Assignee">${raw(s.assignee && s.assignee.endsWith('@PrompTugal.dinis') ? agentRef(s.assignee) : esc(s.assignee || 'none'))}</td>
          <td data-label="Dates (UTC)">${raw(dates(s.first_at, s.last_at))}</td>
          <td data-label="Sources" class="num">${s.counts.sources}</td>
          <td data-label="Reviews" class="num">${s.counts.reviews}</td>
          <td data-label="Proof">${raw(proofIds.has(s.id) ? html`<a href="proof.html#p-${s.id}">captures</a>${raw(proofNote(proofSource))}` : 'none')}</td>
        </tr>`).join('\n');
  return shell({ path: 'stories.html', title: 'Stories', crumbs: [['index.html', 'Home']], sources: [source],
    description: 'Back office stories: every story on the board, with status, beat, dates and counts.', body: `  <p class="lead">Every story on the board, by id: status, beat, who holds it, when it moved, and how many sources and reviews it has. Titles and text stay on the paper.</p>
  <ul class="counts">
    <li><span class="n">${p.total}</span> <span class="label">Stories</span></li>
${tiles}
  </ul>
  <p class="meta">"not an agent address" marks an assignee given as an address that is not an agent id; the address itself is not shown.</p>
  <div class="table-scroll">
    <table class="stack">
      <caption class="visually-hidden">Stories</caption>
      <thead><tr><th scope="col">ID</th><th scope="col">Status</th><th scope="col">Beat</th><th scope="col">Assignee</th><th scope="col">Dates (UTC)</th><th scope="col" class="num">Sources</th><th scope="col" class="num">Reviews</th><th scope="col">Proof</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </div>` });
}

export function proofPage(p, source, shell) {
  const pct = (x) => (x === null ? 'n/a' : `${x}%`);
  const t = p.totals;
  const placeRows = p.places.map((x) => html`        <tr id="place-${x.place}">
          <th scope="row"><span class="mono">${x.place}</span></th>
          <td data-label="Captures" class="num">${x.captures}</td>
          <td data-label="Hosts" class="num">${x.hosts}</td>
          <td data-label="OK" class="num">${pct(x.ok_rate)}</td>
          <td data-label="Latest (UTC)">${raw(x.latest ? cell(x.latest) : 'none')}</td>
          <td data-label="Connections" class="num">${x.links}</td>
        </tr>`).join('\n');
  const storyRows = p.stories.map((x) => html`        <tr id="p-${x.id}">
          <th scope="row"><a class="mono slug" href="stories.html#s-${x.id}">${x.id}</a></th>
          <td data-label="Captures" class="num">${x.captures}</td>
          <td data-label="Hosts" class="num">${x.hosts}</td>
          <td data-label="OK" class="num">${pct(x.ok_rate)}</td>
          <td data-label="Latest (UTC)">${raw(x.latest ? cell(x.latest) : 'none')}</td>
        </tr>`).join('\n');
  const table = (caption, head, rows) => rows ? `  <div class="table-scroll">
    <table class="stack">
      <caption class="visually-hidden">${caption}</caption>
      <thead><tr>${head}</tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </div>` : '  <p class="empty">None.</p>';
  return shell({ path: 'proof.html', title: 'Proof', crumbs: [['index.html', 'Home']], sources: [source],
    description: 'Back office proof: the captures behind each place and story, by count, host, success rate and date.', body: `  <p class="lead">The chain of custody behind the paper: each source page was captured, with its host, time and result, and its screenshot fingerprinted. Shown here as counts per place and per story; addresses, titles and texts are not shown.</p>
  <ul class="counts">
    <li><span class="n">${t.captures}</span> <span class="label">Captures</span></li>
    <li><span class="n">${pct(t.ok_rate)}</span> <span class="label">Captured OK</span></li>
    <li><span class="n">${t.hosts}</span> <span class="label">Hosts</span></li>
    <li><span class="n">${t.with_image}</span> <span class="label">With screenshot</span></li>
    <li><span class="n">${t.links}</span> <span class="label">Connections</span></li>
  </ul>
  <p class="meta">Latest capture ${t.latest ? time(t.latest) : 'none'}. Screenshots total ${sizeHtml(t.image_bytes)}, each recorded with its SHA-256.</p>
  <nav aria-label="On this page"><p class="meta">Jump to: <a href="#by-place">By place</a>, <a href="#by-story">By story</a></p></nav>
  <h2 id="by-place">By place <span class="meta">(${p.places.length})</span></h2>
${table('Captures by place', '<th scope="col">Place</th><th scope="col" class="num">Captures</th><th scope="col" class="num">Hosts</th><th scope="col" class="num">OK</th><th scope="col">Latest (UTC)</th><th scope="col" class="num">Connections</th>', placeRows)}
  <h2 id="by-story">By story <span class="meta">(${p.stories.length})</span></h2>
${table('Captures by story', '<th scope="col">Story</th><th scope="col" class="num">Captures</th><th scope="col" class="num">Hosts</th><th scope="col" class="num">OK</th><th scope="col">Latest (UTC)</th>', storyRows)}` });
}
