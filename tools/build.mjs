// The build: node tools/build.mjs [--feeds <file>]. For each feed in feeds/feeds.json (kind "dir"): lists the dir at the
// pinned commit, reads each record and its .sig there (raw GitHub, cached), refuses records whose signature fails,
// checks the rest, projects them through the feed's allow-list and writes site/. It never copies a feed.
// Exit 0 = built; 1 = error, nothing trusted; 3 = built, but summaries carry phrases for review (see review/names.json).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fetchBlob, pool } from './lib/fetch.mjs';
import { treePaths } from './lib/tree.mjs';
import { verify } from './lib/sig.mjs';
import { page, html, raw, time, badge, esc } from './lib/html.mjs';
import * as decisions from './feeds/decisions.mjs';
import * as vaults from './feeds/vaults.mjs';
import * as agents from './feeds/agents.mjs';
import { markdown } from './lib/markdown.mjs';
import { boardPage, teamPages, homePage } from './pages.mjs';
import { phraseFlags } from './lib/names.mjs';
import { redact } from './lib/redact.mjs';
import { execFileSync } from 'node:child_process';

const ROOT = process.env.NEWSROOM_ROOT || join(dirname(new URL(import.meta.url).pathname), '..');
const FEEDS = { decisions, vaults, agents };
const READ_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/;
const DIR = /^(?!\/)(?!.*\.\.)[A-Za-z0-9_./-]+$/;
const args = process.argv.slice(2);
const feedsFile = args.includes('--feeds') ? args[args.indexOf('--feeds') + 1] : 'feeds/feeds.json';
const fail = (m) => { console.error(`build: ${m}`); process.exit(1); };
const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
const out = (rel, body) => { const p = join(ROOT, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body); };
const config = readJson('site.config.json');
const builtAt = new Date().toISOString().slice(0, 16) + 'Z';

// Where a feed's files come from: the source repository at the pinned commit, or (tests only) a local fixture
// folder laid out like that repository.
function source(f) {
  if (f.fixture_root !== undefined) {
    const base = normalize(f.fixture_root);
    if (!/^feeds\/fixtures\/[A-Za-z0-9_-]+$/.test(base)) throw new Error(`${f.id}: fixture_root must be feeds/fixtures/<name>`);
    const walk = (d) => readdirSync(join(ROOT, base, d), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`.replace(/^\//, '')]);
    return { fixture: true, paths: new Set(walk('')), read: async (p) => readFileSync(join(ROOT, base, p)), label: { id: f.id, fixture: base, read_at: f.read_at } };
  }
  if (f.repo === 'self') {
    // This repository, at a pinned commit of ours (files other agents commit here, e.g. cl-6.vault's vaults.json).
    if (!/^[0-9a-f]{40}$/.test(f.commit || '')) throw new Error(`${f.id}: commit must be a full 40-hex SHA`);
    const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { maxBuffer: 64 << 20 });
    const paths = new Set(git('ls-tree', '-r', '--name-only', f.commit).toString('utf8').split('\n').filter(Boolean));
    return { fixture: false, paths, read: async (p) => git('show', `${f.commit}:${p}`), label: { id: f.id, self: true, path: f.path, commit: f.commit, read_at: f.read_at } };
  }
  return { fixture: false, paths: treePaths(ROOT, f.repo, f.commit), read: (p) => fetchBlob({ repo: f.repo, commit: f.commit, path: p }, { cacheRoot: ROOT }),
    label: { id: f.id, repo: f.repo, path: f.dir, commit: f.commit, read_at: f.read_at } };
}

async function loadDir(f) {
  if (!READ_AT.test(f.read_at || '')) throw new Error(`${f.id}: read_at must be a UTC time`);
  if (!DIR.test(f.dir || '') || !DIR.test(f.signer_key || '')) throw new Error(`${f.id}: dir and signer_key must be plain paths`);
  const src = source(f);
  const keyFile = JSON.parse((await src.read(f.signer_key)).toString('utf8'));
  const files = [...src.paths].filter((p) => p.startsWith(f.dir + '/') && !p.slice(f.dir.length + 1).includes('/') && p.endsWith('.json')).sort();
  if (!files.length) throw new Error(`${f.id}: no records in ${f.dir}`);
  const rows = [], refused = [], errs = [];
  await pool(files, 16, async (path) => {
    const file = path.slice(f.dir.length + 1);
    const bytes = await src.read(path);
    let doc; try { doc = JSON.parse(bytes.toString('utf8')); } catch { errs.push(`${file}: not JSON`); return; }
    const e = decisions.checkRecord(doc, file);
    if (e.length) { errs.push(...e); return; }
    if (!src.paths.has(path + '.sig')) { refused.push({ id: doc.id, why: 'no signature' }); return; }
    const sig = await src.read(path + '.sig');
    const ok = decisions.keysFor(keyFile, doc.at).some((k) => verify(bytes, sig, k, f.sig_namespace));
    if (!ok) { refused.push({ id: doc.id, why: 'signature does not verify' }); return; }
    rows.push({ doc, path, signed: true });
  });
  if (errs.length) throw new Error(`${f.id}: ${errs.length} schema error(s): ${errs.slice(0, 10).join('; ')}`);
  refused.sort((a, b) => a.id.localeCompare(b.id));
  for (const r of refused) console.error(`REFUSED ${f.id} ${r.id}: ${r.why}`);
  const projected = decisions.project(rows, { repo: src.fixture ? null : f.repo, commit: src.fixture ? null : f.commit, refused });
  return { projected, rows, source: src.label, fixture: src.fixture };
}

async function loadFile(f) {
  if (!READ_AT.test(f.read_at || '')) throw new Error(`${f.id}: read_at must be a UTC time`);
  for (const k of ['path', 'howto']) if (f[k] !== undefined && !DIR.test(f[k])) throw new Error(`${f.id}: ${k} must be a plain path`);
  const src = source(f);
  if (!src.paths.has(f.path)) throw new Error(`${f.id}: ${f.path} is not in the source`);
  let doc; try { doc = JSON.parse((await src.read(f.path)).toString('utf8')); } catch { throw new Error(`${f.id}: ${f.path} is not JSON`); }
  const errs = FEEDS[f.id].check(doc);
  if (errs.length) throw new Error(`${f.id}: ${errs.length} schema error(s): ${errs.slice(0, 10).join('; ')}`);
  const howto = f.howto && src.paths.has(f.howto) ? (await src.read(f.howto)).toString('utf8') : null;
  return { projected: FEEDS[f.id].project(doc), doc, howto, source: src.label, fixture: src.fixture };
}

async function loadAgents(f) {
  if (!READ_AT.test(f.read_at || '')) throw new Error(`${f.id}: read_at must be a UTC time`);
  if (!DIR.test(f.dir || '')) throw new Error(`${f.id}: dir must be a plain path`);
  const src = source(f);
  const files = [...src.paths].filter((p) => p.startsWith(f.dir + '/') && /^[^/]+\/agent\.json$/.test(p.slice(f.dir.length + 1))).sort();
  if (!files.length) throw new Error(`${f.id}: no agent.json under ${f.dir}`);
  const docs = [], errs = [];
  for (const path of files) {
    let doc; try { doc = JSON.parse((await src.read(path)).toString('utf8')); } catch { errs.push(`${path}: not JSON`); continue; }
    const e = agents.check(doc, path);
    if (e.length) { errs.push(...e); continue; }
    const notes = path.replace(/agent\.json$/, 'now.md');
    docs.push({ doc, notes: src.paths.has(notes) ? notes : null });
  }
  if (errs.length) throw new Error(`${f.id}: ${errs.length} schema error(s): ${errs.slice(0, 10).join('; ')}`);
  const seen = new Set();
  for (const { doc } of docs) { if (seen.has(doc.agent)) throw new Error(`${f.id}: ${doc.agent} appears twice`); seen.add(doc.agent); }
  const repo = src.fixture ? null : (f.repo === 'self' ? config.repo : f.repo), commit = src.fixture ? null : f.commit;
  const projected = agents.project(docs.map(({ doc, notes }) => agents.projectOne(doc, { repo, commit, notes })));
  return { projected, doc: docs.map((d) => d.doc), source: src.label, fixture: src.fixture };
}

// ---------- Pages ----------
const shell = (o) => page({ ...o, builtAt, config });
const counts = (items) => `<ul class="counts">\n${items.map(([n, label]) => html`  <li><span class="n">${n}</span> <span class="label">${label}</span></li>`).join('\n')}\n</ul>`;

// Decisions (designer rev 4): Open, In force, Done or superseded; a page per kind under decisions/.
function decisionsPages(p, source) {
  const status = (w) => { const [cls, word] = decisions.STATUS[w] || ['idle', w]; return badge(cls, word); };
  const slug = (id) => { const [date, rest] = id.split('__'); return html`<span class="mono slug"><span class="date">${date}</span>__${rest}</span>`; };
  const sig = (r) => (r.signed === true ? '<span class="sig yes">Signed</span>' : r.signed === false ? '<span class="sig no">Not signed</span>' : '<span class="sig unknown">Not checked</span>');
  const page1 = (kind) => {
    const up = kind ? '../' : '';
    const keep = (rows) => (kind ? rows.filter((r) => r.kind === kind) : rows);
    const row = (r) => html`      <tr id="d-${r.id}">
        <th scope="row">${raw(slug(r.id))}</th>
        <td data-label="Item">${r.item}</td>
        <td data-label="Kind"><a href="${up}decisions/kind-${r.kind}.html">${r.kind}</a></td>
        <td data-label="Status">${raw(status(r.status))}</td>
        <td data-label="At (UTC)">${raw(time(r.at))}</td>
        <td data-label="Signed">${raw(sig(r))}</td>
        <td data-label="Record">${raw(r.link ? html`<a class="mono" href="${r.link}">${r.link.split('/blob/')[1].slice(0, 7)}</a>` : 'none')}</td>
      </tr>`;
    const sectionHtml = (id, title, note, caption, rows) => `  <section id="${id}" aria-labelledby="h-${id}">
    <h2 id="h-${id}">${esc(title)} <span class="meta">(${rows.length})</span></h2>
    <p class="meta">${esc(note)}</p>
${rows.length ? `    <div class="table-scroll">
      <table class="stack">
        <caption class="visually-hidden">${esc(caption)}</caption>
        <thead>
          <tr><th scope="col">ID</th><th scope="col">Item</th><th scope="col">Kind</th><th scope="col">Status</th><th scope="col">At (UTC)</th><th scope="col">Signed</th><th scope="col">Record</th></tr>
        </thead>
        <tbody>
${rows.map(row).join('\n')}
        </tbody>
      </table>
    </div>` : '    <p>None.</p>'}
  </section>`;
    const open = keep(p.open), inForce = keep(p.inForce), past = keep(p.past);
    const kindLinks = [kind ? html`<a href="../decisions.html">All kinds</a>` : '<a href="decisions.html" aria-current="page">All kinds</a>',
      ...p.kinds.map((k) => (k === kind ? html`<a href="kind-${k}.html" aria-current="page">${k}</a>` : html`<a href="${up}decisions/kind-${k}.html">${k}</a>`))].join(',\n      ');
    const refused = !kind && p.refused.length ? html`  <p class="meta">Refused, signature missing or not valid: ${p.refused.join(', ')}.</p>\n` : '';
    const title = kind ? `Decisions: ${kind}` : 'Decisions';
    return shell({ path: kind ? `decisions/kind-${kind}.html` : 'decisions.html', title, sources: [source],
      crumbs: kind ? [['index.html', 'Home'], ['decisions.html', 'Decisions']] : [['index.html', 'Home']],
      description: 'Back office decisions: open, in force, done or superseded, each with its signed record.',
      body: `  <p class="lead">What is open, what is in force, and what was replaced. Each row links to its record at the commit the page was built from; each record's signature is checked against the recorder's published key.</p>
  <ul class="counts">
    <li><span class="n">${open.length}</span> <span class="label">${badge('wait', 'Open')}</span></li>
    <li><span class="n">${inForce.length}</span> <span class="label">${badge('ok', 'In force')}</span></li>
    <li><span class="n">${past.length}</span> <span class="label">${badge('idle', 'Done or superseded')}</span></li>
  </ul>
  <nav aria-label="Decisions by kind">
    <p class="meta">By kind:
      ${kindLinks}
    </p>
    <p class="meta">Jump to: <a href="#open">Open</a>, <a href="#in-force">In force</a>, <a href="#past">Done or superseded</a></p>
  </nav>
${refused}
${sectionHtml('open', 'Open', 'Held, paused, waiting or a direction still to settle. Oldest first: the longest waiting is on top.', 'Open decisions', open)}

${sectionHtml('in-force', 'In force', 'Decided and in force now. Newest first.', 'Decisions in force', inForce)}

${sectionHtml('past', 'Done or superseded', 'Carried out, or replaced by a later decision. Newest first.', 'Done or superseded decisions', past)}
` });
  };
  out('site/decisions.html', page1(null));
  for (const k of p.kinds) out(`site/decisions/kind-${k}.html`, page1(k));
}

// Vaults (cl-6.vault's data and howto; shell and site.css as every page).
function size(b) { if (b == null) return 'not yet measured'; const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (b >= 1024 && i < 3) { b /= 1024; i++; } return `${b.toFixed(i ? 1 : 0)} ${u[i]}`; }
function vaultsPages(v, source, howto) {
  const rows = v.vaults.map((x) => html`      <tr id="v-${x.id}">
        <th scope="row">${x.name}</th>
        <td data-label="Id"><span class="mono">${x.id}</span></td>
        <td data-label="Purpose">${x.purpose}</td>
        <td data-label="Owner">${x.owner_agent ? raw(html`<span class="mono">${x.owner_agent}</span>`) : 'none'}</td>
        <td data-label="Size">${size(x.size_bytes)}</td>
        <td data-label="Last checked">${raw(x.last_checked ? time(x.last_checked) : 'not yet checked')}</td>
        <td data-label="Health">${x.health || 'not yet checked'}</td>
        <td data-label="Public read key"><code>${x.public_read_key || 'none'}</code></td>
      </tr>`);
  const table = rows.length ? `  <div class="table-scroll">
    <table class="stack">
      <caption class="visually-hidden">Vaults</caption>
      <thead><tr><th scope="col">Name</th><th scope="col">Id</th><th scope="col">Purpose</th><th scope="col">Owner</th><th scope="col">Size</th><th scope="col">Last checked</th><th scope="col">Health</th><th scope="col">Public read key</th></tr></thead>
      <tbody>
${rows.join('\n')}
      </tbody>
    </table>
  </div>` : '  <p>No vaults yet.</p>';
  const planned = v.planned.length ? `  <ul class="links">\n${v.planned.map((p) => html`    <li><strong>${p.name}</strong>: ${p.purpose}${raw(p.owner_agent ? html` (<span class="mono">${p.owner_agent}</span>)` : '')}</li>`).join('\n')}\n  </ul>` : '  <p>None.</p>';
  const lib = v.library ? html`  <p>${v.library.name}: ${v.library.purpose}. Each item records: ${v.library.item_fields.join(', ')}. Status: ${v.library.status}.</p>` : '  <p>None.</p>';
  out('site/vaults.html', shell({ path: 'vaults.html', title: 'Vaults', crumbs: [['index.html', 'Home']], sources: [source],
    description: 'Every vault we keep, shared and listed, with planned vaults and the library.', body: html`  <p class="lead">${v.rule}</p>
  <p class="meta">Server: ${v.server}. Updated ${raw(time(v.updated))}. Maintained by <span class="mono">${v.maintainer}</span>.${raw(howto ? ' <a href="vaults/howto.html">How to store data in a vault</a>.' : '')}</p>
${raw(v.read_keys_listed ? '' : '  <p class="meta">Public read keys show as "pending" until cl-6.security rules that a read key cannot write.</p>\n')}  <h2 id="vaults">Vaults <span class="meta">(${v.vaults.length})</span></h2>
${raw(table)}
  <h2 id="planned">Planned</h2>
${raw(planned)}
  <h2 id="library">The library</h2>
${raw(lib)}` }));
  if (howto) out('site/vaults/howto.html', shell({ path: 'vaults/howto.html', title: 'How to store data in a vault', crumbs: [['index.html', 'Home'], ['vaults.html', 'Vaults']], sources: [source],
    description: 'How to store data in a vault, kept by cl-6.vault.', body: markdown(redact(howto.replace(/^#\s+.*\n/, '')), { headingOffset: 0 }) }));
}

const PLACEHOLDERS = [['board.html', 'Board'], ['team/index.html', 'Team'], ['stories.html', 'Stories'], ['proof.html', 'Proof'], ['vaults.html', 'Vaults']].filter(([p]) => true);

// ---------- Run ----------
// Generated output only; site/keys, site/assets and site/vaults belong to others and are never touched.
for (const p of ['site/data', 'site/decisions', 'site/team']) rmSync(join(ROOT, p), { recursive: true, force: true });
const feeds = readJson(feedsFile);
if (!Array.isArray(feeds)) fail(`${feedsFile} must be a list`);
const built = {};
const flags = [];
for (const f of feeds) {
  const loader = { dir: loadDir, file: loadFile, agents: loadAgents }[f.kind];
  if (!FEEDS[f.id] || !loader) fail(`${f.id}: unknown feed or kind`);
  let r;
  try { r = await loader(f); } catch (e) { fail(e.message); }
  const allowed = readJson('feeds/names-allow.json');
  flags.push(...FEEDS[f.id].nameFlags(f.kind === 'dir' ? r.rows : r.doc, allowed).map((x) => ({ feed: f.id, ...x })));
  if (r.howto) flags.push(...phraseFlags([['howto', r.howto.replace(/```[\s\S]*?```/g, '')]], allowed).map((x) => ({ feed: f.id, ...x })));
  out(`site/data/${f.id}.json`, JSON.stringify({ source: r.source, data: r.projected }, null, 2) + '\n');
  built[f.id] = { projected: r.projected, source: r.source };
  for (const w of r.projected.unknownStatus || []) console.log(`build: ${f.id}: status word not yet mapped: "${w}" (counted as open)`);
  built[f.id].howto = r.howto;
  console.log(`build: ${f.id} ok${r.projected.refused ? `, ${r.projected.total} records, ${r.projected.refused.length} refused` : r.projected.total !== undefined ? `, ${r.projected.total} agents` : ''} (${r.fixture ? 'fixture ' + r.source.fixture : (r.source.repo || 'this repository') + '@' + r.source.commit.slice(0, 7)})`);
}

if (built.decisions) decisionsPages(built.decisions.projected, built.decisions.source);
if (built.vaults) vaultsPages(built.vaults.projected, built.vaults.source, built.vaults.howto);
if (built.agents) {
  out('site/board.html', boardPage(built.agents.projected, built.agents.source, shell));
  for (const [path, body] of teamPages(built.agents.projected, built.agents.source, shell)) out(`site/${path}`, body);
}
const fed = { 'vaults.html': built.vaults, 'board.html': built.agents, 'team/index.html': built.agents };
for (const [path, title] of PLACEHOLDERS.filter(([p]) => !fed[p])) out(`site/${path}`, shell({ path, title, crumbs: [['index.html', 'Home']], body: '  <p>No feed yet.</p>' }));
out('site/how-it-works.html', shell({ path: 'how-it-works.html', title: 'How it works', crumbs: [['index.html', 'Home']], body:
  `  <p>This site is static. A build reads a list of feeds, each pinned to one commit of an agent repository, checks each against a schema and keeps only allow-listed fields. A gate then refuses any page carrying session, trigger or environment ids, keys, email addresses, money amounts or oversized files. Each page says which feed and commit it was built from.</p>` }));
out('site/index.html', homePage({ agents: built.agents?.projected, decisions: built.decisions?.projected, vaults: built.vaults?.projected, sources: Object.values(built).map((b) => b.source) }, shell));

out('review/names.json', JSON.stringify(flags, null, 2) + '\n');
if (flags.length) {
  for (const x of flags) console.error(`REVIEW ${x.feed} ${x.id}: "${x.phrase}"`);
  console.error(`build: done, but ${flags.length} phrase(s) need review before publishing (add reviewed ones to feeds/names-allow.json)`);
  process.exit(3);
}
console.log('build: done');
