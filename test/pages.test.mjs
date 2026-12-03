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

test('home with no feeds says n/a and nothing needs attention', async () => {
  const { homePage } = await import('../tools/pages.mjs');
  const { page } = await import('../tools/lib/html.mjs');
  const h = homePage({ sources: [] }, (o) => page({ ...o, config: {} }));
  assert.equal((h.match(/>n\/a</g) || []).length, 7);
  assert.match(h, /Nothing needs attention\./);
});
