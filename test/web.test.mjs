import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { gate } from '../tools/gate.mjs';

const ROOT = join(dirname(new URL(import.meta.url).pathname), '..');

test('stories and proof end to end on the fixture: allow-lists hold', () => {
  const root = mkdtempSync(join(tmpdir(), 'nr-'));
  try {
    for (const p of ['tools', 'feeds', 'site/assets', 'site.config.json']) cpSync(join(ROOT, p), join(root, p), { recursive: true });
    const r = spawnSync('node', [join(root, 'tools/build.mjs'), '--feeds', 'feeds/fixtures/web-feeds.json'], { env: { ...process.env, NEWSROOM_ROOT: root }, encoding: 'utf8' });
    assert.equal(r.status, 3, r.stderr); // "Fixture beat" is flagged for review
    assert.match(r.stderr, /REVIEW stories S1: "Fixture Beat"/);
    const read = (f) => readFileSync(join(root, 'site', f), 'utf8');
    const all = ['stories.html', 'proof.html', 'data/stories.json', 'data/proof.json', 'index.html'].map(read).join('\n');
    for (const never of ['FIXTURE TITLE', 'secret-path', 'FIXTURE CAPTURE TITLE', 'FIXTURE LABEL', 'FIXTURE WHAT', 'FIXTURE AI PATH', 'FIXTURE LEAD', 'FIXTURE-VAULT-ID', 'someone@', 'articles/fixture', 'fixture.example.org', 'other.example.org'])
      assert.ok(!all.includes(never), never);
    const st = JSON.parse(read('data/stories.json')).data;
    assert.deepEqual(st.stories.find((s) => s.id === 'S2'), { id: 'S2', status: 'withdrawn', withdrawn: true });
    const s1 = st.stories.find((s) => s.id === 'S1');
    assert.equal(s1.assignee, 'cl-6.fixture@PrompTugal.dinis');
    assert.equal(s1.first_at, '2026-01-01T09:00Z');
    assert.equal(s1.last_at, '2026-01-04T09:00Z');
    assert.deepEqual(s1.counts, { sources: 2, desk_files: 1, reviews: 1, steps: 2 });
    assert.equal(st.stories.find((s) => s.id === 'S3').assignee, 'not an agent address');
    const pr = JSON.parse(read('data/proof.json')).data;
    assert.deepEqual(pr.places.find((x) => x.place === 'faro'), { place: 'faro', captures: 2, hosts: 2, ok: 1, ok_rate: 50, with_image: 1, image_bytes: 1500, latest: '2026-01-03T10:00:00Z', links: 1 });
    assert.deepEqual(pr.places.find((x) => x.place === 'lagoa').captures, 0);
    assert.deepEqual(pr.stories.map((x) => [x.id, x.captures]), [['S1', 1]]);
    assert.match(read('stories.html'), /href="proof\.html#p-S1">captures/);
    assert.match(read('index.html'), /<span class="n">3<\/span> <span class="label">Stories<\/span>/);
    assert.match(read('index.html'), /<span class="n">1<\/span> <span class="label">Stories with proof/);
    assert.deepEqual(gate(join(root, 'site')).findings, []);
  } finally { rmSync(root, { recursive: true }); }
});
