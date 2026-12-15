import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { checkRecord, keysFor, project, nameFlags, statusWord, isOpen } from '../tools/feeds/decisions.mjs';
import { redact } from '../tools/lib/redact.mjs';
import { feedUrl, fetchBlob, fetchFeed } from '../tools/lib/fetch.mjs';
import { verify } from '../tools/lib/sig.mjs';
import { html, time } from '../tools/lib/html.mjs';
import { gate } from '../tools/gate.mjs';

const ROOT = join(dirname(new URL(import.meta.url).pathname), '..');
const FX = join(ROOT, 'feeds/fixtures/decisions-repo');
const rec = (n) => readFileSync(join(FX, 'records', n));
const key = JSON.parse(readFileSync(join(FX, 'site/keys/fixture.json'), 'utf8'));
const ok = { id: '2026-01-01__x', at: '2026-01-01T10:00:00Z', kind: 'choice', status: 'in-force', item: 'An item' };

test('record schema', () => {
  assert.deepEqual(checkRecord(ok, '2026-01-01__x.json'), []);
  assert.deepEqual(checkRecord({ ...ok, at: '2026-01-01T10:00Z' }, '2026-01-01__x.json'), [], 'minute precision is fine');
  assert.ok(checkRecord(ok, 'other.json').length, 'id must match file name');
  for (const patch of [{ id: '../x' }, { at: 'yesterday' }, { kind: 'Choice!' }, { status: 'In force' }, { item: '' }])
    assert.ok(checkRecord({ ...ok, ...patch }, `${patch.id || ok.id}.json`).length, JSON.stringify(patch));
});

test('status: leading word only; open and closed', () => {
  assert.equal(statusWord("in-force: design reviewed; build may start"), 'in-force');
  assert.equal(statusWord('superseded for the start by 2026-12-01__x (in force)'), 'superseded');
  assert.deepEqual(['in-force', 'done', 'superseded'].map(isOpen), [false, false, false]);
  assert.deepEqual(['held', 'waiting', 'direction', 'paused', 'something-new'].map(isOpen), [true, true, true, true, true]);
});

test('signatures: current key always, retired key only before it was retired', () => {
  assert.deepEqual(keysFor(key, '2026-01-01T10:00:00Z').length, 2);
  assert.deepEqual(keysFor(key, '2026-01-06T10:00:00Z'), [key.ssh]);
  assert.deepEqual(keysFor(key, '2026-01-04T23:59Z').length, 2, 'minute precision compares correctly');
  const sig = (n) => rec(n + '.sig');
  assert.ok(verify(rec('2026-01-01__fixture-old-key.json'), sig('2026-01-01__fixture-old-key.json'), key.superseded[0].ssh, 'sovereignwebsite-decision'));
  assert.ok(!verify(rec('2026-01-01__fixture-old-key.json'), sig('2026-01-01__fixture-old-key.json'), key.ssh, 'sovereignwebsite-decision'));
  assert.ok(!verify(rec('2026-01-01__fixture-old-key.json'), sig('2026-01-01__fixture-old-key.json'), key.superseded[0].ssh, 'other-namespace'));
  assert.ok(!verify(Buffer.concat([rec('2026-01-01__fixture-old-key.json'), Buffer.from(' ')]), sig('2026-01-01__fixture-old-key.json'), key.superseded[0].ssh, 'sovereignwebsite-decision'), 'one byte changed');
});

test('projection keeps only id, kind, status word, at, item, signed, link', () => {
  const doc = JSON.parse(rec('2026-01-02__fixture-held.json'));
  const p = project([{ doc, path: 'records/2026-01-02__fixture-held.json', signed: true }], { repo: 'o/r', commit: 'a'.repeat(40) });
  const r = p.open[0];
  assert.deepEqual(Object.keys(r).sort(), ['at', 'id', 'item', 'kind', 'link', 'signed', 'status']);
  assert.equal(r.status, 'held');
  assert.equal(r.link, `https://github.com/o/r/blob/${'a'.repeat(40)}/records/2026-01-02__fixture-held.json`);
  assert.ok(!JSON.stringify(p).includes('dropped by the projection'));
  assert.ok(!JSON.stringify(p).includes('fixture-not-a-session'));
});

test('name check flags two capitalised words unless allowed', () => {
  const rows = [{ doc: JSON.parse(rec('2026-01-03__fixture-new-key.json')) }];
  assert.deepEqual(nameFlags(rows), [{ id: '2026-01-03__fixture-new-key', phrase: 'Example Phrase' }]);
  assert.deepEqual(nameFlags(rows, ['Example Phrase']), []);
  assert.deepEqual(nameFlags(rows, ['Example']), [], 'a single word allows any phrase holding it');
  assert.deepEqual(nameFlags(rows, ['Example Other']).length, 1);
});

test('every feed: money and non-agent addresses are marked, agent ids stay', () => {
  assert.equal(redact('Launch offer: £50 (€50 on European sites), 12 USD'), 'Launch offer: [amount removed] ([amount removed] on European sites), [amount removed]');
  assert.equal(redact('Who holds observability@PrompTugal.dinis, ask cl-6.vault@PrompTugal.dinis or a@b.com'), 'Who holds [address removed], ask cl-6.vault@PrompTugal.dinis or [address removed]');
});

test('fetch: only a full SHA, only https raw GitHub, exact bytes', async () => {
  assert.throws(() => feedUrl({ repo: 'o/r', path: 'a.json', commit: 'main' }));
  assert.throws(() => feedUrl({ repo: 'o/r', path: '../a.json', commit: 'a'.repeat(40) }));
  assert.equal(feedUrl({ repo: 'o/r', path: 'd/a.json', commit: 'b'.repeat(40) }), `https://raw.githubusercontent.com/o/r/${'b'.repeat(40)}/d/a.json`);
  const fake = async (url) => ({ ok: true, url, arrayBuffer: async () => new TextEncoder().encode('{"a":1}\n').buffer });
  assert.equal((await fetchBlob({ repo: 'o/r', path: 'a.json', commit: 'c'.repeat(40) }, { fetchImpl: fake })).toString(), '{"a":1}\n');
  assert.deepEqual(await fetchFeed({ id: 'x', repo: 'o/r', path: 'a.json', commit: 'c'.repeat(40) }, { fetchImpl: fake }), { a: 1 });
  const off = async () => ({ ok: true, url: 'http://x', arrayBuffer: async () => new ArrayBuffer(0) });
  await assert.rejects(fetchBlob({ repo: 'o/r', path: 'a.json', commit: 'c'.repeat(40) }, { fetchImpl: off }));
});

test('html escapes every value; times read in UTC', () => {
  assert.equal(html`<td>${'<script>"x"</script>'}</td>`, '<td>&lt;script&gt;&quot;x&quot;&lt;/script&gt;</td>');
  assert.equal(time('2026-11-23T14:02:37Z'), '<time datetime="2026-11-23T14:02:37Z">23 Nov 2026, 14:02 UTC</time>');
});

test('end to end on the signed fixture: build refuses bad records, then the gate passes', () => {
  const root = mkdtempSync(join(tmpdir(), 'nr-'));
  try {
    for (const p of ['tools', 'feeds', 'site/assets', 'site.config.json']) cpSync(join(ROOT, p), join(root, p), { recursive: true });
    const r = spawnSync('node', [join(root, 'tools/build.mjs'), '--feeds', 'feeds/fixtures/feeds.json'], { env: { ...process.env, NEWSROOM_ROOT: root }, encoding: 'utf8' });
    assert.equal(r.status, 3, r.stderr);
    assert.match(r.stderr, /REFUSED decisions 2026-01-04__fixture-bad-sig: signature does not verify/);
    assert.match(r.stderr, /REFUSED decisions 2026-01-05__fixture-no-sig: no signature/);
    assert.match(r.stderr, /REFUSED decisions 2026-01-06__fixture-old-key-late: signature does not verify/);
    const data = JSON.parse(readFileSync(join(root, 'site/data/decisions.json'), 'utf8')).data;
    assert.deepEqual(data.open.map((x) => x.id), ['2026-01-02__fixture-held']);
    assert.deepEqual(data.inForce.map((x) => x.id), ['2026-01-01__fixture-old-key']);
    assert.deepEqual(data.past.map((x) => x.id), ['2026-01-03__fixture-new-key']);
    assert.ok(existsSync(join(root, 'site/decisions/kind-agent-start.html')));
    assert.deepEqual(data.refused, ['2026-01-04__fixture-bad-sig', '2026-01-05__fixture-no-sig', '2026-01-06__fixture-old-key-late']);
    for (const f of ['index.html', 'decisions.html', 'board.html', 'team/index.html', 'stories.html', 'proof.html', 'vaults.html', 'how-it-works.html']) assert.ok(existsSync(join(root, 'site', f)), f);
    const page = readFileSync(join(root, 'site/decisions.html'), 'utf8');
    assert.match(page, /Fixture\.<\/strong>/);
    assert.match(page, /aria-current="page">Decisions/);
    assert.deepEqual(gate(join(root, 'site')).findings, []);
  } finally { rmSync(root, { recursive: true }); }
});

test('a long item is never refused: it shows its first 600 characters and "...", and the row links to the record', () => {
  assert.deepEqual(checkRecord({ ...ok, item: 'x'.repeat(5000) }, '2026-01-01__x.json'), []);
  const all = JSON.stringify(project([{ doc: { ...ok, item: 'y'.repeat(601) }, path: 'r/2026-01-01__x.json', signed: true }], { repo: 'o/r', commit: 'a'.repeat(40) }));
  assert.ok(all.includes('y'.repeat(600) + '...') && !all.includes('y'.repeat(601)), 'cut at 600');
  assert.ok(all.includes('https://github.com/o/r/blob/' + 'a'.repeat(40) + '/r/2026-01-01__x.json'), 'linked');
  const short = JSON.stringify(project([{ doc: { ...ok, item: 'z'.repeat(600) }, path: 'r/x.json', signed: true }], {}));
  assert.ok(short.includes('z'.repeat(600)) && !short.includes('z'.repeat(600) + '...'), '600 exactly is kept whole');
});

test('status words: "in force ..." with a space is in force; "open" is Open', () => {
  assert.equal(statusWord('in force as stated; more'), 'in-force');
  assert.equal(statusWord('in-force'), 'in-force');
  assert.equal(statusWord('open'), 'open');
  assert.equal(isOpen('open'), true);
  assert.equal(isOpen('in-force'), false);
});

test('history helpers: blob ids match git; "rule ..." is in force', async () => {
  const { blobId } = await import('../tools/lib/history.mjs');
  assert.equal(blobId(Buffer.from('hello\n')), 'ce013625030ba8dba906f756967f9e9ca394464a');
  assert.equal(statusWord('rule in force (3); directions recorded (1, 2)'), 'rule');
  assert.equal(isOpen('rule'), false);
});

test('decisions: the same records in any order give the same projection (security S-2026-12-15-a)', () => {
  const rec = (id, status, at) => ({ doc: { id, kind: 'decision', status, at, item: 'x' }, path: `r/${id}.json`, signed: true });
  const rows = [rec('2026-01-01__p10', 'in-force', '2026-01-01T00:00Z'), rec('2026-01-01__p3', 'in-force', '2026-01-01T00:00Z'),
    rec('2026-01-01__q', 'done', '2026-01-01T00:00Z'), rec('2026-01-01__r', 'held', '2026-01-01T00:00Z')];
  const a = JSON.stringify(project(rows, {}));
  const b = JSON.stringify(project([...rows].reverse(), {}));
  const c = JSON.stringify(project([rows[2], rows[0], rows[3], rows[1]], {}));
  assert.equal(a, b);
  assert.equal(a, c);
  assert.deepEqual(Object.keys(project(rows, {}).counts), ['done', 'held', 'in-force']);
});
