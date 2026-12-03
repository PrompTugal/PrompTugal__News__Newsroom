import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { check, project } from '../tools/feeds/vaults.mjs';
import { markdown } from '../tools/lib/markdown.mjs';
import { phraseFlags } from '../tools/lib/names.mjs';
import { gate } from '../tools/gate.mjs';

const ROOT = join(dirname(new URL(import.meta.url).pathname), '..');
const doc = () => JSON.parse(readFileSync(join(ROOT, 'feeds/fixtures/vaults-repo/site/vaults/vaults.json'), 'utf8'));

test('vaults: schema, projection, pending read keys', () => {
  assert.deepEqual(check(doc()), []);
  const p = project(doc());
  assert.equal(p.vaults[0].public_read_key, 'pending');
  assert.equal(project({ ...doc(), read_keys_listed: true }).vaults[0].public_read_key, 'fixture-read-key-1');
  assert.deepEqual(Object.keys(p.vaults[0]).sort(), ['health', 'id', 'last_checked', 'name', 'owner_agent', 'public_read_key', 'purpose', 'size_bytes']);
  assert.ok(!JSON.stringify(p).includes('dropped by the projection'));
  assert.equal(p.custody, 'not shown', 'custody is carried only to name custodians; the page never prints it');
  assert.match(p.vaults[0].purpose, /\[amount removed\]/);
  for (const patch of [{ maintainer: 'someone@example.com' }, { server: 'http://x' }, { read_keys_listed: 'no' }, { vaults: [{ id: '../x', name: 'n', purpose: 'p', owner_agent: null }] }])
    assert.ok(check({ ...doc(), ...patch }).length, JSON.stringify(patch));
});

test('markdown: escapes everything, renders the basics', () => {
  const h = markdown('## Head\n\nA `x<y>` and **b** and [l](https://e.org/a) and [bad](javascript:alert(1)) <b>raw</b>\n\n- a\n- b\n\n1. one\n\n```bash\necho "<tag>"\n```');
  assert.match(h, /<h2>Head<\/h2>/);
  assert.match(h, /<code>x&lt;y&gt;<\/code>/);
  assert.match(h, /<strong>b<\/strong>/);
  assert.match(h, /<a class="external" href="https:\/\/e.org\/a">l<\/a>/);
  assert.doesNotMatch(h, /href="javascript/);
  assert.match(h, /&lt;b&gt;raw&lt;\/b&gt;/);
  assert.match(h, /<ul>\n  <li>a<\/li>\n  <li>b<\/li>\n<\/ul>/);
  assert.match(h, /<ol>\n  <li>one<\/li>\n<\/ol>/);
  assert.match(h, /<pre><code class="language-bash">echo &quot;&lt;tag&gt;&quot;<\/code><\/pre>/);
});

test('name check: overlapping pairs, same line only, no repeats', () => {
  assert.deepEqual(phraseFlags([['x', 'Ask Jane Doe']]).map((f) => f.phrase), ['Ask Jane', 'Jane Doe']);
  assert.deepEqual(phraseFlags([['x', '## Manifest\n\nEvery vault']]), []);
  assert.equal(phraseFlags([['x', 'Vertex AI and Vertex AI']]).length, 1);
});

test('vaults page: empty list, custodians only when the file names them', async () => {
  const { vaultsPage } = await import('../tools/pages.mjs');
  const { page } = await import('../tools/lib/html.mjs');
  const shell = (o) => page({ ...o, config: {} });
  const base = { ...project(doc()), vaults: [] };
  const h = vaultsPage({ ...base, custody: 'custodians cl-6.vault and cl-6.maestro; rules elsewhere' }, { id: 'vaults', fixture: 'f', read_at: '2026-01-01T00:00Z' }, shell, { howto: null });
  assert.match(h, /<p class="empty">No vaults yet\.<\/p>/);
  assert.match(h, /Custodians<\/dt><dd><a class="mono" href="team\/cl-6\.vault\.html"[^>]*>cl-6\.vault<\/a>, <a class="mono" href="team\/cl-6\.maestro\.html"/);
  assert.doesNotMatch(vaultsPage({ ...base, custody: 'kept by someone' }, { id: 'vaults', fixture: 'f' }, shell, { howto: null }), /Custodians/);
});

test('vaults: read keys appear only once listed, on both pages', async () => {
  const { vaultsPage, vaultPages } = await import('../tools/pages.mjs');
  const { page } = await import('../tools/lib/html.mjs');
  const shell = (o) => page({ ...o, config: {} });
  const src = { id: 'vaults', fixture: 'f', read_at: '2026-01-01T00:00Z' };
  const listed = project({ ...doc(), read_keys_listed: true });
  assert.match(vaultsPage(listed, src, shell, { howto: null }), /<code>fixture-read-key-1<\/code>/);
  assert.match(vaultPages(listed, src, shell)[0][1], /<code>fixture-read-key-1<\/code>/);
  assert.doesNotMatch(vaultPages(project(doc()), src, shell)[0][1], /fixture-read-key-1/);
  for (const id of ['howto', 'index', 'vaults']) assert.ok(check({ ...doc(), vaults: [{ ...doc().vaults[0], id }] }).length, id);
});

test('end to end on the vaults fixture: build, then gate', () => {
  const root = mkdtempSync(join(tmpdir(), 'nr-'));
  try {
    for (const p of ['tools', 'feeds', 'site/assets', 'site.config.json']) cpSync(join(ROOT, p), join(root, p), { recursive: true });
    const r = spawnSync('node', [join(root, 'tools/build.mjs'), '--feeds', 'feeds/fixtures/vaults-feeds.json'], { env: { ...process.env, NEWSROOM_ROOT: root }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const v = readFileSync(join(root, 'site/vaults.html'), 'utf8');
    assert.match(v, /aria-current="page">Vaults/);
    assert.match(v, /<span class="state wait">Pending<\/span>/);
    assert.doesNotMatch(v, /fixture-read-key-1/, 'never print a key');
    assert.doesNotMatch(v, /not shown/, 'custody text is not printed');
    assert.match(v, /title="2048 bytes">2\.0 kB/);
    assert.match(v, /<span class="state ok">ok<\/span>/);
    assert.match(v, /No owner yet\./);
    assert.match(v, /href="vaults\/fixture-vault-1\.html"/);
    assert.match(v, /Fixture private vault/);
    assert.doesNotMatch(v, /FIXTURE-HIDDEN/, 'a vault that is not public shows name and note only');
    const one = readFileSync(join(root, 'site/vaults/fixture-vault-1.html'), 'utf8');
    assert.match(one, /<span class="state wait">Pending<\/span>/);
    assert.match(one, /Fixture note: keys show as pending\./);
    assert.doesNotMatch(one, /fixture-read-key-1|dropped by the projection/);
    assert.match(one, /aria-current="page">Vaults/);
    assert.match(readFileSync(join(root, 'site/vaults/howto.html'), 'utf8'), /&lt;script&gt;/);
    assert.deepEqual(gate(join(root, 'site')).findings, []);
  } finally { rmSync(root, { recursive: true }); }
});
