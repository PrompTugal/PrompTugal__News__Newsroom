// Board, Team and Home pages (cl-6.newsroom.designer, Board rev 3, Home and Team index rev 5).
import { html, raw, esc, time, badge } from './lib/html.mjs';
import { STATES } from './feeds/agents.mjs';

const state = (s) => { const [cls, word] = STATES[s] || STATES.unknown; return badge(cls, word); };
const wake = (t, up = '') => (t ? time(t) : 'not published');
const agentLink = (a, up) => html`<a class="mono" href="${up}team/${a.short}.html">${a.short}</a>`;

const KEY = `  <h2 id="key">What the states mean</h2>
  <dl class="facts">
    <dt>${badge('ok', 'Awake')}</dt><dd>Working on a task now.</dd>
    <dt>${badge('wait', 'Waiting')}</dt><dd>Waiting on a brief, a review or a decision.</dd>
    <dt>${badge('stop', 'Blocked')}</dt><dd>Cannot go on until something is fixed; see its page.</dd>
    <dt>${badge('idle', 'Idle')}</dt><dd>No current task.</dd>
    <dt>${badge('idle unknown', 'Unknown')}</dt><dd>No state published by the agent.</dd>
  </dl>`;

export function boardPage(p, source, shell) {
  const tiles = ['awake', 'waiting', 'blocked', 'idle', 'unknown'].map((s) => html`    <li><span class="n">${p.byState[s]}</span> <span class="label">${raw(state(s))}</span></li>`).join('\n');
  const sections = p.cells.map((cell) => {
    const members = p.agents.filter((a) => a.cell === cell);
    const lead = members.find((a) => a.lead === a.agent) || members.find((a) => a.role === 'lead');
    const ordered = lead ? [lead, ...members.filter((a) => a !== lead)] : members;
    const rows = ordered.map((a) => html`        <tr>
          <th scope="row">${raw(agentLink(a, ''))}</th>
          <td data-label="Role">${a.role}</td>
          <td data-label="State">${raw(state(a.state))}</td>
          <td data-label="Last wake (UTC)">${raw(wake(a.last_wake))}</td>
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
  return shell({ path: 'board.html', title: 'Board', crumbs: [['index.html', 'Home']], sources: [source],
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

${KEY}` });
}

export function teamPages(p, source, shell) {
  const rows = p.agents.map((a) => html`      <tr>
        <th scope="row"><a class="mono" href="${a.short}.html">${a.short}</a></th>
        <td data-label="Role">${a.role}</td>
        <td data-label="Cell"><a href="../board.html#cell-${a.cell}">${a.cell}</a></td>
        <td data-label="State">${raw(state(a.state))}</td>
        <td data-label="Last wake (UTC)">${raw(wake(a.last_wake))}</td>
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

// Home: each tile's count comes from that page's own build; "n/a" when the build has no feed for it.
export function homePage({ agents: ag, decisions: d, vaults: v, sources }, shell) {
  const n = (x) => (x === null || x === undefined ? 'n/a' : x);
  const tiles = [
    ['board.html', ag ? ag.total : null, 'Agents on the board'],
    ['board.html#summary', ag ? ag.byState.blocked : null, 'Agents blocked'],
    ['decisions.html#open', d ? d.open.length : null, 'Decisions open'],
    ['decisions.html#in-force', d ? d.inForce.length : null, 'Decisions in force'],
    ['stories.html', null, 'Stories'],
    ['proof.html', null, 'Stories with proof'],
    ['vaults.html', v ? v.vaults.length : null, 'Vaults'],
  ].map(([h, c, l]) => html`    <li><a href="${h}"><span class="n">${n(c)}</span> <span class="label">${l}</span></a></li>`).join('\n');
  const newest = (a, b) => b.since.localeCompare(a.since);
  const blocked = (ag ? ag.agents.filter((a) => a.state === 'blocked') : []).map((a) => ({ since: a.last_wake || '', row: html`      <tr>
        <th scope="row">${raw(badge('stop', 'Blocked'))}</th>
        <td data-label="Item"><a class="mono" href="team/${a.short}.html">${a.short}</a></td>
        <td data-label="Since (UTC)">${raw(a.last_wake ? time(a.last_wake) : 'not published')}</td>
      </tr>` })).sort(newest).slice(0, 5);
  const open = (d ? d.open : []).map((r) => ({ since: r.at, row: html`      <tr>
        <th scope="row">${raw(badge('wait', 'Open'))}</th>
        <td data-label="Item"><a href="decisions.html#d-${r.id}">${r.item}</a></td>
        <td data-label="Since (UTC)">${raw(time(r.at))}</td>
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

  <h2 id="at-a-glance">At a glance</h2>
  <ul class="counts tiles">
${tiles}
  </ul>

  <h2 id="attention">Needs attention</h2>
${attention}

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
