// The build: node tools/build.mjs [--feeds <file>]. For each feed in feeds/feeds.json (kind "dir"): lists the dir at the
// pinned commit, reads each record and its .sig there (raw GitHub, cached), refuses records whose signature fails,
// checks the rest, projects them through the feed's allow-list and writes site/. It never copies a feed.
// Exit 0 = built; 1 = error, nothing trusted; 3 = built, but summaries carry phrases for review (see review/names.json).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fetchBlob, pool } from './lib/fetch.mjs';
import { treePaths, commitTime } from './lib/tree.mjs';
import { history, blobId } from './lib/history.mjs';
import { verify } from './lib/sig.mjs';
import { page, html, raw, time, badge, esc, wbr } from './lib/html.mjs';
import * as decisions from './feeds/decisions.mjs';
import * as vaults from './feeds/vaults.mjs';
import * as agents from './feeds/agents.mjs';
import * as stories from './feeds/stories.mjs';
import * as proof from './feeds/proof.mjs';
import * as data from './feeds/data.mjs';
import { markdown } from './lib/markdown.mjs';
import { waitingPage } from './editor.mjs';
import { setTeam, dataSection, dataDeskPage, boardPage, teamPages, homePage, vaultsPage, vaultPages, howItWorksPage, storiesPage, proofPage } from './pages.mjs';
import { phraseFlags } from './lib/names.mjs';
import { redact } from './lib/redact.mjs';
import { execFileSync } from 'node:child_process';

const ROOT = process.env.NEWSROOM_ROOT || join(dirname(new URL(import.meta.url).pathname), '..');
const FEEDS = { decisions, vaults, agents, stories, proof, data };
const READ_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/;
const DIR = /^(?!\/)(?!.*\.\.)[A-Za-z0-9_./-]+$/;
const args = process.argv.slice(2);
const feedsFile = args.includes('--feeds') ? args[args.indexOf('--feeds') + 1] : 'feeds/feeds.json';
const fail = (m) => { console.error(`build: ${m}`); process.exit(1); };
const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
const out = (rel, body) => { const p = join(ROOT, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body); };
const config = readJson('site.config.json');
let builtAt = null; // set below to the latest read_at of all feeds
// The build day (UTC), for the age of each feed. NEWSROOM_BUILT_ON pins it (tests; rebuilding a past commit's pages).
const builtOn = process.env.NEWSROOM_BUILT_ON || new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(builtOn)) { console.error('build: NEWSROOM_BUILT_ON must be YYYY-MM-DD'); process.exit(1); }

// The data's own date (the pinned commit's time) and how the "Data as of" line treats it: "frozen": true for a source
// that no longer changes; "old_after_days" (default 2) before the line says "Old data.".
function ageInfo(f, asOf) {
  if (f.frozen !== undefined && typeof f.frozen !== 'boolean') throw new Error(`${f.id}: frozen must be true or false`);
  if (f.old_after_days !== undefined && !(Number.isInteger(f.old_after_days) && f.old_after_days >= 0)) throw new Error(`${f.id}: old_after_days must be a whole number`);
  if (f.licence !== undefined && !(f.licence && typeof f.licence.name === 'string' && /^[A-Za-z0-9 .-]{1,40}$/.test(f.licence.name) && /^https:\/\/[^\s"'<>]+$/.test(f.licence.url || '') && ['content', 'code'].includes(f.licence.covers) && (f.licence.content === undefined || /^[A-Za-z0-9 ,.'-]{1,80}$/.test(f.licence.content)))) throw new Error(`${f.id}: licence must be { name, url, covers: "content" or "code" }`);
  return { as_of: asOf, frozen: f.frozen === true, old_after_days: f.old_after_days ?? 2, ...(f.licence ? { licence: { name: f.licence.name, url: f.licence.url, covers: f.licence.covers, ...(f.licence.content ? { content: f.licence.content } : {}) } } : {}) };
}

// Where a feed's files come from: the source repository at the pinned commit, or (tests only) a local fixture
// folder laid out like that repository.
function source(f) {
  if (f.fixture_root !== undefined) {
    const base = normalize(f.fixture_root);
    if (!/^feeds\/fixtures\/[A-Za-z0-9_-]+$/.test(base)) throw new Error(`${f.id}: fixture_root must be feeds/fixtures/<name>`);
    const walk = (d) => readdirSync(join(ROOT, base, d), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`.replace(/^\//, '')]);
    return { fixture: true, paths: new Set(walk('')), read: async (p) => readFileSync(join(ROOT, base, p)), label: { id: f.id, fixture: base, read_at: f.read_at, ...ageInfo(f, f.as_of || f.read_at) } };
  }
  if (f.repo === 'self') {
    // This repository, at a pinned commit of ours (files other agents commit here, e.g. cl-6.vault's vaults.json).
    if (!/^[0-9a-f]{40}$/.test(f.commit || '')) throw new Error(`${f.id}: commit must be a full 40-hex SHA`);
    const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { maxBuffer: 64 << 20 });
    const paths = new Set(git('ls-tree', '-r', '--name-only', f.commit).toString('utf8').split('\n').filter(Boolean));
    return { fixture: false, paths, read: async (p) => git('show', `${f.commit}:${p}`), label: { id: f.id, self: true, path: f.path || f.dir, commit: f.commit, read_at: f.read_at, ...ageInfo(f, commitTime(ROOT, config.repo, f.commit, join(ROOT, '.git'))) } };
  }
  return { fixture: false, paths: treePaths(ROOT, f.repo, f.commit), read: (p) => fetchBlob({ repo: f.repo, commit: f.commit, path: p }, { cacheRoot: ROOT }),
    label: { id: f.id, repo: f.repo, path: f.dir, commit: f.commit, read_at: f.read_at, ...ageInfo(f, commitTime(ROOT, f.repo, f.commit)) } };
}

async function loadDir(f) {
  if (!READ_AT.test(f.read_at || '')) throw new Error(`${f.id}: read_at must be a UTC time`);
  if (!DIR.test(f.dir || '') || !DIR.test(f.signer_key || '')) throw new Error(`${f.id}: dir and signer_key must be plain paths`);
  const src = source(f);
  const keyFile = JSON.parse((await src.read(f.signer_key)).toString('utf8'));
  // A repository may keep the signer's earlier keys as one file each (superseded_dir). Each must be byte-identical to
  // the version first committed, and is valid only for a record made before its superseded_at AND found, with its .sig,
  // byte-identical in history_repo just before its superseded_in commit (cl-6.security, 12 Dec 2026: a record's own
  // date alone could be backdated by a holder of an old key).
  let olderKeys = [];
  if (f.superseded_dir !== undefined) {
    if (src.fixture) throw new Error(`${f.id}: superseded_dir needs a real repository`);
    if (!DIR.test(f.superseded_dir)) throw new Error(`${f.id}: superseded_dir must be a plain path`);
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(f.history_repo || '') || !/^[0-9a-f]{40}$/.test(f.history_commit || '')) throw new Error(`${f.id}: superseded_dir needs history_repo and a full history_commit`);
    const here = history(ROOT, f.repo, f.commit), old = history(ROOT, f.history_repo, f.history_commit);
    const olds = [...src.paths].filter((p) => p.startsWith(f.superseded_dir + '/') && /^[0-9a-f]{16}\.json$/.test(p.slice(f.superseded_dir.length + 1))).sort();
    for (const p of olds) {
      const k = JSON.parse((await src.read(p)).toString('utf8'));
      if (k.status !== 'superseded' || typeof k.ssh !== 'string' || !READ_AT.test((k.superseded_at || '').replace(/(\d{2}:\d{2}):\d{2}Z$/, '$1Z'))) throw new Error(`${f.id}: ${p} is not a superseded key`);
      if (k.agent !== keyFile.agent) throw new Error(`${f.id}: ${p} is for ${k.agent}, not ${keyFile.agent}`);
      if (`sha256:${p.split('/').pop().replace('.json', '')}` !== k.signing_fingerprint) throw new Error(`${f.id}: ${p} is not named for its signing key`);
      const first = here.firstAdd(p);
      if (!first || here.blobAt(first, p) !== here.blobAt(f.commit, p)) throw new Error(`${f.id}: ${p} changed after it was first committed`);
      if (!old.isAncestor(k.superseded_in, f.history_commit)) throw new Error(`${f.id}: ${p}: superseded_in is not in ${f.history_repo} at ${f.history_commit.slice(0, 7)}`);
      // The old key must be one the old repository's own key file listed just before superseded_in (cl-6.security).
      const at = old.commitOf(`${k.superseded_in}^`);
      if (!at) throw new Error(`${f.id}: ${p}: no parent of superseded_in in ${f.history_repo}`);
      const oldFile = JSON.parse((await fetchBlob({ repo: f.history_repo, commit: at, path: f.signer_key }, { cacheRoot: ROOT })).toString('utf8'));
      if (![oldFile.ssh, ...(oldFile.superseded || []).map((x) => x.ssh)].includes(k.ssh)) throw new Error(`${f.id}: ${p}: key not in ${f.history_repo}'s ${f.signer_key} at ${at.slice(0, 7)}`);
      olderKeys.push({ ssh: k.ssh, superseded_at: k.superseded_at, before: `${k.superseded_in}^`, old });
    }
  }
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
    const viaOlder = () => olderKeys.some((k) => decisions.before(doc.at, k.superseded_at) && verify(bytes, sig, k.ssh, f.sig_namespace)
      && k.old.blobAt(k.before, path) === blobId(bytes) && k.old.blobAt(k.before, path + '.sig') === blobId(sig));
    const ok = decisions.keysFor(keyFile, doc.at).some((k) => verify(bytes, sig, k, f.sig_namespace)) || viaOlder();
    if (!ok) { refused.push({ id: doc.id, why: 'signature does not verify' }); return; }
    rows.push({ doc, path, signed: true });
  });
  if (errs.length) throw new Error(`${f.id}: ${errs.length} schema error(s): ${errs.slice(0, 10).join('; ')}`);
  rows.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)); // reads finish in any order; keep the log stable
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
  // The file's own date for its data (vaults.json "updated") is closer to the data's age than the commit's time.
  const own = typeof doc.updated === 'string' && READ_AT.test(doc.updated) ? { as_of: doc.updated } : {};
  return { projected: FEEDS[f.id].project(doc), doc, howto, source: { ...src.label, ...own }, fixture: src.fixture };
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

async function readStories(src, dir) {
  const files = [...src.paths].filter((p) => p.startsWith(dir + '/') && /^[^/]+\/story\.json$/.test(p.slice(dir.length + 1))).sort();
  if (!files.length) throw new Error(`no story.json under ${dir}`);
  const docs = [], errs = [];
  await pool(files, 16, async (path) => {
    let doc; try { doc = JSON.parse((await src.read(path)).toString('utf8')); } catch { errs.push(`${path}: not JSON`); return; }
    const e = stories.check(doc, path); if (e.length) errs.push(...e); else docs.push(doc);
  });
  if (errs.length) throw new Error(`${errs.length} schema error(s): ${errs.slice(0, 10).join('; ')}`);
  return docs;
}

async function loadStories(f) {
  if (!READ_AT.test(f.read_at || '') || !DIR.test(f.dir || '')) throw new Error(`${f.id}: read_at and dir needed`);
  const src = source(f);
  const docs = await readStories(src, f.dir);
  return { projected: stories.project(docs), doc: docs, source: src.label, fixture: src.fixture };
}

async function loadProof(f) {
  if (!READ_AT.test(f.read_at || '')) throw new Error(`${f.id}: read_at must be a UTC time`);
  for (const k of ['captures', 'connections', 'stories_dir']) if (!DIR.test(f[k] || '')) throw new Error(`${f.id}: ${k} must be a plain path`);
  const src = source(f);
  const read = async (p) => { if (!src.paths.has(p)) throw new Error(`${f.id}: ${p} is not in the source`); return JSON.parse((await src.read(p)).toString('utf8')); };
  const caps = await read(f.captures), conn = await read(f.connections);
  const errs = proof.check(caps, conn);
  if (errs.length) throw new Error(`${f.id}: schema error(s): ${errs.slice(0, 10).join('; ')}`);
  const docs = await readStories(src, f.stories_dir);
  const slugToStory = new Map(docs.filter((d) => !stories.isWithdrawn(d.status)).map((d) => [stories.articleSlug(d), d.id]).filter(([s]) => s));
  return { projected: proof.project(caps, conn, slugToStory), doc: null, source: { ...src.label, path: f.captures.replace(/\/[^/]+$/, '') === f.connections.replace(/\/[^/]+$/, '') ? f.captures.replace(/\/[^/]+$/, '') : 'data' }, fixture: src.fixture };
}

// The data desk (cl-6.data's release): four files at one commit; only counts and times are kept.
async function loadData(f) {
  if (!READ_AT.test(f.read_at || '')) throw new Error(`${f.id}: read_at must be a UTC time`);
  for (const k of ['dir', 'run', 'status', 'register', 'cards_dir']) if (!DIR.test(f[k] || '')) throw new Error(`${f.id}: ${k} must be a plain path`);
  const src = source(f);
  const read = async (p) => { if (!src.paths.has(p)) throw new Error(`${f.id}: ${p} is not in the source`); try { return JSON.parse((await src.read(p)).toString('utf8')); } catch { throw new Error(`${f.id}: ${p} is not JSON`); } };
  const doc = { run: await read(f.run), status: await read(f.status), register: await read(f.register),
    cards: [] };
  // Each card is read only for its id and whether cl-6.data withholds it ("withheld": built sources only are counted).
  for (const p of [...src.paths].filter((p) => p.startsWith(f.cards_dir + '/') && /^[^/]+\/card\.json$/.test(p.slice(f.cards_dir.length + 1))).sort()) {
    let card; try { card = JSON.parse((await src.read(p)).toString('utf8')); } catch { throw new Error(`${f.id}: ${p} is not JSON`); }
    doc.cards.push({ id: p.split('/').slice(-2)[0], withheld: card.withheld !== undefined && card.withheld !== null && card.withheld !== false });
  }
  const errs = data.check(doc);
  if (errs.length) throw new Error(`${f.id}: ${errs.length} schema error(s): ${errs.slice(0, 10).join('; ')}`);
  // The release's own time (the last run) is the data's date, not the commit's.
  const allowed = readJson('feeds/names-allow.json');
  for (const id of data.heldIds(doc, allowed)) console.log(`build: data: held for name review: ${id}`);
  const projected = data.project(doc, { ...(src.fixture ? {} : { repo: f.repo, commit: f.commit }), allowed });
  // Public contracts line (cl-6.newsroom, 15 Dec 2026): only when the feed names contracts_latest.
  if (f.contracts_reads !== undefined) throw new Error(`${f.id}: contracts_reads is no longer read; latest_file_refused in contracts_latest carries the refusals`);
  if (f.contracts_latest !== undefined) {
    if (!DIR.test(f.contracts_latest || '')) throw new Error(`${f.id}: contracts_latest must be a plain path`);
    const latest = await read(f.contracts_latest);
    const ce = data.checkContracts(latest);
    if (ce.length) throw new Error(`${f.id}: ${ce.join('; ')}`);
    projected.contracts = { ...data.projectContracts(latest), latest_path: f.contracts_latest };
  }
  return { projected, doc, source: { ...src.label, as_of: doc.run.at }, fixture: src.fixture };
}

// ---------- Pages ----------
const shell = (o) => page({ ...o, builtAt, builtOn, config });
const counts = (items) => `<ul class="counts">\n${items.map(([n, label]) => html`  <li><span class="n">${n}</span> <span class="label">${label}</span></li>`).join('\n')}\n</ul>`;

// Decisions (designer rev 4): Open, In force, Done or superseded; a page per kind under decisions/.
function decisionsPages(p, source) {
  const status = (w) => { const [cls, word] = decisions.STATUS[w] || ['idle', w]; return badge(cls, word); };
  const slug = (id) => { const [date, rest] = id.split('__'); return html`<span class="mono slug"><span class="date">${date}</span>__<wbr>${raw(esc(rest).replace(/-/g, '-<wbr>'))}</span>`; };
  const sig = (r) => (r.signed === true ? '<span class="sig yes">Signed</span>' : r.signed === false ? '<span class="sig no">Not signed</span>' : '<span class="sig unknown">Not checked</span>');
  const page1 = (kind) => {
    const up = kind ? '../' : '';
    const keep = (rows) => (kind ? rows.filter((r) => r.kind === kind) : rows);
    const row = (r) => html`      <tr id="d-${r.id}">
        <th scope="row">${raw(slug(r.id))}</th>
        <td data-label="Item">${raw(wbr(r.item))}</td>
        <td data-label="Kind"><a href="${up}decisions/kind-${r.kind}.html">${raw(esc(r.kind).replace(/-/g, '-<wbr>'))}</a></td>
        <td data-label="Status">${raw(status(r.status))}</td>
        <td data-label="At (UTC)">${raw(time(r.at, { utc: false }))}</td>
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
    <p class="meta"><a href="${up}waiting.html">Waiting on Dinis</a> · Jump to: <a href="#open">Open</a>, <a href="#in-force">In force</a>, <a href="#past">Done or superseded</a></p>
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

const PLACEHOLDERS = [['decisions.html', 'Decisions'], ['board.html', 'Board'], ['team/index.html', 'Team'], ['stories.html', 'Stories'], ['proof.html', 'Proof'], ['vaults.html', 'Vaults']].filter(([p]) => true);

// ---------- Run ----------
{ const all = readJson(feedsFile); builtAt = Array.isArray(all) ? all.map((f) => f.read_at).filter(Boolean).sort().pop() || null : null; }
// Generated output only; site/keys, site/assets and site/vaults belong to others and are never touched.
for (const p of ['site/data', 'site/decisions', 'site/team']) rmSync(join(ROOT, p), { recursive: true, force: true });
const feeds = readJson(feedsFile);
if (!Array.isArray(feeds)) fail(`${feedsFile} must be a list`);
const built = {};
const flags = [];
for (const f of feeds) {
  const loader = { dir: loadDir, file: loadFile, agents: loadAgents, stories: loadStories, proof: loadProof, data: loadData }[f.kind];
  if (!FEEDS[f.id] || !loader) fail(`${f.id}: unknown feed or kind`);
  let r;
  try { r = await loader(f); } catch (e) { fail(e.message); }
  const allowed = readJson('feeds/names-allow.json');
  flags.push(...FEEDS[f.id].nameFlags(f.kind === 'dir' ? r.rows : (r.doc || []), allowed).map((x) => ({ feed: f.id, ...x })));
  if (r.howto) flags.push(...phraseFlags([['howto', r.howto.replace(/```[\s\S]*?```/g, '')]], allowed).map((x) => ({ feed: f.id, ...x })));
  out(`site/data/${f.id}.json`, JSON.stringify({ source: r.source, data: r.projected }, null, 2) + '\n');
  built[f.id] = { projected: r.projected, source: r.source };
  for (const w of r.projected.unknownStatus || []) console.log(`build: ${f.id}: status word not yet mapped: "${w}"`);
  built[f.id].howto = r.howto;
  console.log(`build: ${f.id} ok${r.projected.refused ? `, ${r.projected.total} records, ${r.projected.refused.length} refused` : r.projected.total !== undefined ? `, ${r.projected.total} items` : ''} (${r.fixture ? 'fixture ' + r.source.fixture : (r.source.repo || 'this repository') + '@' + r.source.commit.slice(0, 7)})`);
}

setTeam(built.agents ? built.agents.projected.agents.map((a) => a.short) : []);
if (built.decisions) decisionsPages(built.decisions.projected, built.decisions.source);
if (built.vaults) {
  out('site/vaults.html', vaultsPage(built.vaults.projected, built.vaults.source, shell, { howto: built.vaults.howto }));
  for (const [path, body] of vaultPages(built.vaults.projected, built.vaults.source, shell)) out(`site/${path}`, body);
  if (built.vaults.howto) out('site/vaults/howto.html', shell({ path: 'vaults/howto.html', title: 'How to store data in a vault', crumbs: [['index.html', 'Home'], ['vaults.html', 'Vaults']], sources: [built.vaults.source],
    description: 'How to store data in a vault, kept by cl-6.vault.', body: markdown(redact(built.vaults.howto.replace(/^#\s+.*\n/, ''))) }));
}
if (built.agents) {
  out('site/board.html', boardPage(built.agents.projected, built.agents.source, shell, built.data ? { data: built.data.projected, dataSource: built.data.source } : {}));
  for (const [path, body] of teamPages(built.agents.projected, built.agents.source, shell)) out(`site/${path}`, body);
}
if (built.data) out('site/data-desk.html', dataDeskPage(built.data.projected, built.data.source, shell));
if (built.stories) out('site/stories.html', storiesPage(built.stories.projected, built.stories.source, shell, { proofSource: built.proof?.source, proofIds: new Set((built.proof?.projected.stories || []).map((x) => x.id)) }));
if (built.proof) out('site/proof.html', proofPage(built.proof.projected, built.proof.source, shell));
const fed = { 'decisions.html': built.decisions, 'vaults.html': built.vaults, 'board.html': built.agents, 'team/index.html': built.agents, 'stories.html': built.stories, 'proof.html': built.proof };
for (const [path, title] of PLACEHOLDERS.filter(([p]) => !fed[p])) out(`site/${path}`, shell({ path, title, crumbs: [['index.html', 'Home']], body: '  <p>No feed yet.</p>' }));
out('site/how-it-works.html', howItWorksPage({ decisionsSource: built.decisions?.source, storiesSource: built.stories?.source, proofSource: built.proof?.source, config }, shell));
out('site/waiting.html', waitingPage(builtOn, shell));
out('site/index.html', homePage({ agents: built.agents?.projected, decisions: built.decisions?.projected, vaults: built.vaults?.projected, stories: built.stories?.projected, proof: built.proof?.projected, sources: Object.values(built).map((b) => b.source) }, shell));

out('review/names.json', JSON.stringify(flags, null, 2) + '\n');
if (flags.length) {
  for (const x of flags) console.error(`REVIEW ${x.feed} ${x.id}: "${x.phrase}"`);
  console.error(`build: done, but ${flags.length} phrase(s) need review before publishing (add reviewed ones to feeds/names-allow.json)`);
  process.exit(3);
}
console.log('build: done');
