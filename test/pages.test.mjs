import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { check, projectOne } from '../tools/feeds/agents.mjs';
import { gate } from '../tools/gate.mjs';

const ROOT = join(dirname(new URL(import.meta.url).pathname), '..');
const A = (n) => JSON.parse(readFileSync(join(ROOT, 'feeds/fixtures/agents-repo/site/factory/dinis-cruz/account-f', n, 'agent.json'), 'utf8'));

test('agents: schema and projection', () => {
  assert.deepEqual(check(A('fixture-lead'), 'x'), []);
  const p = projectOne(A('fixture-lead'), { repo: 'o/r', commit: 'a'.repeat(40), notes: 'd/now.md' });
  assert.deepEqual(Object.keys(p).sort(), ['agent', 'cell', 'counts', 'last_wake', 'lead', 'links', 'role', 'role_line', 'short', 'state']);
  assert.deepEqual(p.links.map((l) => l.url), [`https://github.com/o/r/blob/${'a'.repeat(40)}/site/factory/dinis-cruz/account-f/fixture-lead/role.md`, 'https://example.org/fixture', `https://github.com/o/r/blob/${'a'.repeat(40)}/d/now.md`]);
  const b = projectOne(A('fixture-b'));
  assert.equal(b.state, 'unknown', 'a word outside the four shows Unknown');
  assert.equal(b.last_wake, null);
  assert.equal(b.role_line, 'Costs [amount removed] to run, ask [address removed].');
  for (const patch of [{ agent: 'x@example.com' }, { short: 'cl-6.other' }, { counts: { a: -1 } }, { links: { a: 'javascript:alert(1)' } }, { links: { a: '../x' } }, { lead: 'boss' }])
    assert.ok(check({ ...A('fixture-a'), ...patch }, 'x').length, JSON.stringify(patch));
});

test('end to end, all fixtures: board, team, agent pages, home', () => {
  const root = mkdtempSync(join(tmpdir(), 'nr-'));
  try {
    for (const p of ['tools', 'feeds', 'site/assets', 'site.config.json']) cpSync(join(ROOT, p), join(root, p), { recursive: true });
    const r = spawnSync('node', [join(root, 'tools/build.mjs'), '--feeds', 'feeds/fixtures/all-feeds.json'], { env: { ...process.env, NEWSROOM_ROOT: root }, encoding: 'utf8' });
    assert.equal(r.status, 3, r.stderr); // the decisions fixture carries one phrase for review
    const read = (f) => readFileSync(join(root, 'site', f), 'utf8');
    const board = read('board.html');
    assert.match(board, /id="cell-fixture"/);
    assert.match(board, /Total: 3 agents in 2 cells\./);
    assert.match(board, /state idle unknown">Unknown/);
    assert.ok(board.indexOf('cl-6.fixture.html') < board.indexOf('cl-6.fixture.a.html'), 'lead first');
    assert.match(board, /not published/);
    for (const f of ['team/index.html', 'team/cl-6.fixture.html', 'team/cl-6.fixture.a.html', 'team/cl-6.fixture.b.html']) assert.ok(existsSync(join(root, 'site', f)), f);
    const lead = read('team/cl-6.fixture.html');
    assert.match(lead, /aria-current="page">Team/);
    assert.match(lead, /href="https:\/\/example\.org\/fixture">Elsewhere/);
    assert.doesNotMatch(lead, /Notes \(now\.md\)/, 'a fixture has no commit to link repo paths at');
    assert.doesNotMatch(lead, /Fixture notes: never published/);
    assert.doesNotMatch(read('data/agents.json'), /dropped by the projection/);
    const home = read('index.html');
    assert.match(home, /<title>PrompTugal back office<\/title>/);
    assert.match(home, /<span class="n">3<\/span> <span class="label">Agents on the board/);
    assert.match(home, /<span class="n">1<\/span> <span class="label">Agents blocked/);
    assert.match(home, /<span class="n">n\/a<\/span> <span class="label">Stories<\/span>/);
    assert.match(home, /<span class="n">1<\/span> <span class="label">Vaults/);
    assert.match(home, /team\/cl-6\.fixture\.a\.html/);
    assert.match(home, /decisions\.html#d-2026-01-02__fixture-held/);
    assert.deepEqual(gate(join(root, 'site')).findings, []);
  } finally { rmSync(root, { recursive: true }); }
});

test('home with no feeds shows incomplete coverage', async () => {
  const { homePage } = await import('../tools/pages.mjs');
  const { page } = await import('../tools/lib/html.mjs');
  const h = homePage({ sources: [] }, (o) => page({ ...o, config: {} }));
  assert.equal((h.match(/>n\/a</g) || []).length, 10, 'seven tiles and three usage tiles');
  assert.match(h, /<h2 id="usage">Usage<\/h2>[^]*<span class="n na">n\/a<\/span> <span class="label">API calls<\/span>/);
  assert.match(h, /<p class="licence">Our pages are released under <a href="https:\/\/creativecommons.org\/licenses\/by\/4.0\/">CC BY 4.0<\/a>\. Each source keeps its own licence, linked where its values are shown\.<\/p>\n    <p>Times are UTC\.<\/p>/);
  assert.match(h, /Coverage incomplete. Missing agent and decision feeds/);
  assert.doesNotMatch(h, /Nothing needs attention/);
  assert.ok(h.indexOf('id="attention"') < h.indexOf('id="usage"'));
  for (const [k, value, missing] of [
    ['agents', {agents: [], byState: {}}, 'decision'],
    ['decisions', {open: [], inForce: []}, 'agent']
  ]) {
    const partial = homePage({sources: [], [k]: value}, (o) => page({...o, config: {}}));
    assert.ok(partial.includes('Missing ' + missing + ' feed'));
  }
});

test('Data as of: the data date, where from, its age against the build; Old data past the threshold; Frozen apart', async () => {
  const { ageDays, asOfLine } = await import('../tools/lib/html.mjs');
  assert.equal(ageDays('2026-12-03T01:56:00Z', '2026-12-12'), 9);
  assert.equal(ageDays('2026-12-12T23:59:00Z', '2026-12-12'), 0);
  assert.equal(ageDays(null, '2026-12-12'), null);
  const S = (o) => ({ id: 'd', repo: 'o/r', path: 'p/q', commit: 'a'.repeat(40), as_of: '2026-12-03T01:50:30Z', frozen: false, old_after_days: 2, ...o });
  const one = asOfLine([S()], '2026-12-12');
  assert.match(one, /^  <p class="asof old"><span class="flag">Old data\.<\/span> Data as of <time datetime="2026-12-03T01:50:30Z"><strong>3 Dec 2026, 01:50 UTC<\/strong><\/time>, from <code>o\/<wbr>r<\/code> <code>p\/<wbr>q<\/code> at <a class="mono" href="https:\/\/github.com\/o\/r\/tree\/a{40}\/p\/q">aaaaaaa<\/a> <span class="lic unknown">\(licence not stated\)<\/span>\. 9 days old when this page was built\.<\/p>\n$/);
  assert.match(asOfLine([S({ as_of: '2026-12-10T00:00:00Z' })], '2026-12-12'), /<p class="asof">Data as of .*2 days old when/, 'two days is not old');
  assert.match(asOfLine([S({ as_of: '2026-12-10T00:00:00Z', old_after_days: 1 })], '2026-12-12'), /class="asof old"/, 'the data release is old after one day');
  assert.match(asOfLine([S({ as_of: '2026-12-12T00:00:00Z' })], '2026-12-12'), /From the day this page was built\./);
  const fr = asOfLine([S({ frozen: true })], '2026-12-12');
  assert.match(fr, /class="asof frozen"><span class="flag">Frozen\.<\/span> Data as of/);
  assert.doesNotMatch(fr, /Old data/, 'never both');
  assert.match(asOfLine([S({ licence: { name: 'CC BY 4.0', url: 'https://x.test/L', covers: 'content' } })], '2026-12-12'), /<\/a> <a class="lic" href="https:\/\/x.test\/L">\(CC BY 4.0\)<\/a>\./);
  assert.match(asOfLine([S({ licence: { name: 'Apache 2.0', url: 'https://x.test/L', covers: 'code' } })], '2026-12-12'), /<\/a> <span class="lic-code">\(repository licence <a href="https:\/\/x.test\/L">Apache 2.0<\/a> \(code\); content licence not stated\)<\/span>\./, 'a code licence never passes as the content licence');
  assert.match(asOfLine([S({ licence: { name: 'Apache 2.0', url: 'https://x.test/L', covers: 'code', content: 'data licences per source, not stated here' } })], '2026-12-12'), /\(code\); data licences per source, not stated here\)<\/span>\./);
  const home = asOfLine([S({ id: 'a', as_of: '2026-12-11T00:00:00Z' }), S({ id: 'b' }), S({ id: 's', frozen: true, as_of: '2026-11-01T00:00:00Z' })], '2026-12-12');
  assert.match(home, /3 Dec 2026, 01:50 UTC<\/strong><\/time>, the oldest of this page's 2 changing sources \(1 more is frozen\): <code>o\/<wbr>r<\/code> at /);
  assert.doesNotMatch(home, /ago/);
  assert.equal(asOfLine([], '2026-12-12'), '');
  const root = mkdtempSync(join(tmpdir(), 'nr-'));
  try {
    for (const p of ['tools', 'feeds', 'site/assets', 'site.config.json']) cpSync(join(ROOT, p), join(root, p), { recursive: true });
    const r = spawnSync('node', [join(root, 'tools/build.mjs'), '--feeds', 'feeds/fixtures/all-feeds.json'], { env: { ...process.env, NEWSROOM_ROOT: root, NEWSROOM_BUILT_ON: '2030-01-01' }, encoding: 'utf8' });
    assert.equal(r.status, 3, r.stderr);
    const board = readFileSync(join(root, 'site/board.html'), 'utf8');
    assert.match(board, /<p class="lead">[^]*?<\/p>\n  <p class="asof old"><span class="flag">Old data\.<\/span> Data as of [^]*?fixture <code>/, 'right after the lead');
    assert.match(board, /Page built <time datetime="2030-01-01">1 Jan 2030<\/time>/);
    const bad = spawnSync('node', [join(root, 'tools/build.mjs'), '--feeds', 'feeds/fixtures/all-feeds.json'], { env: { ...process.env, NEWSROOM_ROOT: root, NEWSROOM_BUILT_ON: 'soon' }, encoding: 'utf8' });
    assert.equal(bad.status, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('data desk: counts and times only; never contact_channel, notes or entry names; bad shapes refused', async () => {
  const data = await import('../tools/feeds/data.mjs');
  const { dataSection } = await import('../tools/pages.mjs');
  const doc = {
    run: { at: '2026-12-11T18:18:29Z', sources: [{ id: 'a', ok: 1, failed: 0, wrote: true }, { id: 'b', ok: 5, failed: 5 }] },
    status: { generated_utc: '2026-12-11T18:18:39Z', last_collection_commit: '256ab26', sources: [{ id: 'a', files_data: 3, files_vault: 0, title: 'T' }, { id: 'b', files_data: 2, files_vault: 7 }] },
    register: { entries: [{ id: 'x', name: 'Jane Doe Newsletter', status: 'not-read', kind: 'newsletter', url: 'https://jane.example.org', contact_channel: 'jane@example.org', notes: 'secret' }, { id: 'y', name: 'Y blog', status: 'read', kind: 'blog', url: 'https://y.example.org/', notes: 'n' }, { id: 'c', name: 'C', status: 'read', kind: 'blog', url: 'http://c.example.org' }] },
    cards: [{ id: 'a', withheld: false }, { id: 'b', withheld: false }, { id: 'c', withheld: true }],
  };
  assert.deepEqual(data.check(doc), []);
  const p = data.project(doc, { repo: 'o/r', commit: 'c'.repeat(40) });
  const all = JSON.stringify(p);
  for (const bad of ['Jane', 'jane.example.org', 'secret', 'contact', 'notes', 'c.example.org']) assert.ok(!all.includes(bad), bad);
  assert.equal(p.run.clean, 1); assert.equal(p.run.failed, 1); assert.equal(p.collected, 2, 'withheld cards are not counted'); assert.equal(p.register.entries, 3);
  assert.deepEqual(p.register.listed, [{ id: 'y', name: 'Y blog', status: 'read', url: 'https://y.example.org/' }], 'name-flagged and withheld entries are left out');
  assert.equal(p.register.held_for_review, 1); assert.equal(p.register.held_withheld, 1);
  assert.deepEqual(data.heldIds(doc), ['x']);
  assert.equal(data.project(doc, { allowed: ['Jane Doe', 'Doe Newsletter'] }).register.listed.length, 2, 'an allowed phrase lets the entry show');
  assert.equal(p.status.files_data, 5); assert.equal(p.status.files_vault, 7);
  assert.equal(p.status.last_collection_link, 'https://github.com/o/r/commit/256ab26');
  const h = dataSection(p, { repo: 'o/r', commit: 'c'.repeat(40) });
  assert.match(h, /<span class="n">2<\/span> <span class="label">Built sources<\/span>/);
  assert.match(h, /<span class="n">3<\/span> <span class="label">Hand-kept entries<\/span>/);
  assert.match(h, /1 shown, 1 waiting on a name review/);
  const { dataDeskPage } = await import('../tools/pages.mjs');
  const { page } = await import('../tools/lib/html.mjs');
  const dp = dataDeskPage(p, { id: 'data', fixture: 'f', read_at: '2026-01-01T00:00Z' }, (o) => page({ ...o, config: {} }));
  assert.match(dp, /<a class="external" href="https:\/\/y.example.org\/">y\.<wbr>example\.<wbr>org\/<wbr><\/a>/);
  assert.doesNotMatch(dp, /Jane|secret|c\.example/);
  assert.match(dp, /1 more entry waits on a name review/);
  assert.doesNotMatch(h, /object Object|Jane/);
  for (const patch of [{ run: { at: 'x', sources: [] } }, { status: { ...doc.status, last_collection_commit: 'main' } }, { register: { entries: [{ id: 'Bad Id', status: 'read', kind: 'blog' }] } }, { cards: [{ id: '../x', withheld: false }] }, { cards: ['a'] }, { register: { entries: [{ id: 'z', status: 'read', kind: 'blog' }] } }])
    assert.ok(data.check({ ...doc, ...patch }).length, JSON.stringify(patch));
});

test('public contracts line: parsed file date and counts; latest_file_refused only as date, size, count and span', async () => {
  const data = await import('../tools/feeds/data.mjs');
  const { dataSection } = await import('../tools/pages.mjs');
  const refused = { about: 'text', file: 'contratos2026.zip', resource: 'https://x.test/secret.zip', resource_modified: '2026-12-13T10:02:36.948000+00:00', bytes: 172, sha256_prefix: 'd29a15174d3d898b', why: 'no plain deflated .json entry in the zip', first_refused: '2026-12-13T18:03:45Z', last_refused: '2026-12-15T18:04:14Z', times: 5 };
  const latest = { dataset: { files: [{ resource_modified: '2026-12-06T10:06:33.109000+00:00', resource: 'https://x.test/old.zip' }] }, counts: { contracts: 1506, places: 17, by_place: { a: 1 } }, latest_file_refused: refused };
  assert.deepEqual(data.checkContracts(latest), []);
  const c = data.projectContracts(latest);
  assert.deepEqual(c, { file_date: '2026-12-06', contracts: 1506, places: 17, refused: { file_date: '2026-12-13', bytes: 172, first: '2026-12-13T18:03:45Z', last: '2026-12-15T18:04:14Z', times: 5 } });
  assert.ok(!/x\.test|d29a15|deflated|text/.test(JSON.stringify(c)), 'no address, hash or reason text');
  for (const l of [{ ...latest, counts: { contracts: -1, places: 1 } }, { ...latest, dataset: { files: [] } }, { ...latest, latest_file_refused: { ...refused, times: 0 } }, { ...latest, latest_file_refused: { ...refused, first_refused: 'now' } }])
    assert.ok(data.checkContracts(l).length);
  assert.equal(data.projectContracts({ ...latest, latest_file_refused: undefined }).refused, null);
  const base = data.project({ run: { at: '2026-12-15T07:04:18Z', sources: [] }, status: { generated_utc: '2026-12-15T07:04:18Z', last_collection_commit: 'abc1234', sources: [] }, register: { entries: [] }, cards: [] });
  const h = dataSection({ ...base, contracts: { ...c, latest_path: 'data/base-gov-pt/latest.json' } }, { repo: 'o/r', commit: 'c'.repeat(40) });
  assert.match(h, /Public contracts: 1506 in 17 places\. Figures from IMPIC's file of <time datetime="2026-12-06T00:00Z">6 Dec 2026<\/time>\./);
  assert.match(h, /The publisher's newer file \(<time[^>]*>13 Dec 2026<\/time>, 172 bytes\) held no contracts when read 5 times, from <time[^>]*>13 Dec 2026, 18:03<\/time> to <time[^>]*>15 Dec 2026, 18:04<\/time> UTC\./);
  assert.match(h, /href="https:\/\/github.com\/o\/r\/blob\/c{40}\/data\/base-gov-pt\/latest.json"/);
  assert.doesNotMatch(h, /x\.test|secret|deflated/);
  const one = dataSection({ ...base, contracts: { ...c, refused: { ...c.refused, times: 1 }, latest_path: 'l.json' } }, { repo: 'o/r', commit: 'c'.repeat(40) });
  assert.match(one, /read 1 time, from/);
  assert.doesNotMatch(dataSection({ ...base, contracts: { ...c, refused: null, latest_path: 'l.json' } }, { repo: 'o/r', commit: 'c'.repeat(40) }), /newer file/);
  assert.doesNotMatch(dataSection(base, { repo: 'o/r', commit: 'c'.repeat(40) }), /Public contracts/, 'no line without the file');
});
