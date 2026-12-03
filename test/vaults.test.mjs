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
  assert.ok(!JSON.stringify(p).includes('not shown'), 'custody is not carried');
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

test('end to end on the vaults fixture: build, then gate', () => {
  const root = mkdtempSync(join(tmpdir(), 'nr-'));
  try {
    for (const p of ['tools', 'feeds', 'site/assets', 'site.config.json']) cpSync(join(ROOT, p), join(root, p), { recursive: true });
    const r = spawnSync('node', [join(root, 'tools/build.mjs'), '--feeds', 'feeds/fixtures/vaults-feeds.json'], { env: { ...process.env, NEWSROOM_ROOT: root }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const v = readFileSync(join(root, 'site/vaults.html'), 'utf8');
    assert.match(v, /aria-current="page">Vaults/);
    assert.match(v, /<code>pending<\/code>/);
    assert.match(readFileSync(join(root, 'site/vaults/howto.html'), 'utf8'), /&lt;script&gt;/);
    assert.deepEqual(gate(join(root, 'site')).findings, []);
  } finally { rmSync(root, { recursive: true }); }
});
