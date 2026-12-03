// node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gate, MAX_BYTES } from '../tools/gate.mjs';

function site(files) {
  const root = mkdtempSync(join(tmpdir(), 'gate-'));
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(join(root, p, '..'), { recursive: true });
    writeFileSync(join(root, p), body);
  }
  return root;
}
const rules = (files) => { const r = site(files); try { return gate(r).findings.map((f) => f.rule).sort(); } finally { rmSync(r, { recursive: true }); } };

test('clean site passes', () => {
  assert.deepEqual(rules({ 'index.html': '<p>cl-6.newsroom@PrompTugal.dinis woke at 01:44Z, 3 open decisions</p>' }), []);
});

test('each rule fires', () => {
  const S = 'session' + '_016CrbJKu2n6ZS5sYMThXRgi', T = 'tr' + 'ig_01abc', E = 'env' + '_01abcdef';
  const K = '-----BEGIN EC ' + 'PRIVATE KEY-----';
  assert.deepEqual(rules({ 'a.json': JSON.stringify({ s: S }) }), ['session-id']);
  assert.deepEqual(rules({ 'a.json': T }), ['trigger-id']);
  assert.deepEqual(rules({ 'a.json': E }), ['environment-id']);
  assert.deepEqual(rules({ 'a.txt': K }), ['private-key']);
  assert.deepEqual(rules({ 'a.txt': 'write to someone@example.com' }), ['email']);
  for (const c of ['cost $12.40', '£3', '€ 5', '12 USD', 'EUR 7', '40 dollars']) assert.deepEqual(rules({ 'a.txt': c }), ['currency'], c);
});

test('size limit', () => {
  assert.deepEqual(rules({ 'big.bin': Buffer.alloc(MAX_BYTES + 1, 32) }), ['size']);
  assert.deepEqual(rules({ 'ok.bin': Buffer.alloc(MAX_BYTES, 32) }), []);
});

test('key file session field is exempt, only there and only in that shape', () => {
  const key = { agent: 'cl-6.newsroom.dev@PrompTugal.dinis', session: 'https://claude.ai/code/' + 'session' + '_016CrbJKu2n6ZS5sYMThXRgi', ssh: 'ecdsa-sha2-nistp256 AAAA' };
  assert.deepEqual(rules({ 'keys/x.json': JSON.stringify(key) }), []);
  assert.deepEqual(rules({ 'data/x.json': JSON.stringify(key) }), ['session-id']);
  assert.deepEqual(rules({ 'keys/x.json': JSON.stringify({ ...key, note: key.session }) }), ['session-id']);
  assert.deepEqual(rules({ 'keys/x.json': JSON.stringify({ ...key, session: 'see ' + key.session }) }), ['session-id']);
});

test('agent-id exemption does not cover real addresses', () => {
  assert.deepEqual(rules({ 'a.txt': 'cl-6.vault@PrompTugal.dinis' }), []);
  assert.deepEqual(rules({ 'a.txt': 'x@PrompTugal.com.evil.org' }), ['email']);
  assert.deepEqual(rules({ 'a.txt': 'cl-6.vault@PrompTugal.other' }), ['email']);
  assert.deepEqual(rules({ 'a.txt': 'someone@PrompTugal.dinis' }), ['email']);
});

test('findings never echo the full match', () => {
  const r = site({ 'a.txt': 'session' + '_016CrbJKu2n6ZS5sYMThXRgi' });
  try { const [f] = gate(r).findings; assert.ok(!f.note.includes('016CrbJK')); } finally { rmSync(r, { recursive: true }); }
});

test('each exempt string still fails anywhere else', () => {
  const url = 'https://claude.ai/code/' + 'session' + '_016CrbJKu2n6ZS5sYMThXRgi';
  const key = { agent: 'cl-6.newsroom.dev@PrompTugal.dinis', session: url, ssh: 'ecdsa-sha2-nistp256 AAAA' };
  // the session URL: any other file, folder, field, nesting or spelling fails
  for (const [file, body] of [
    ['index.html', `<a href="${url}">x</a>`],
    ['keys/x.html', url],
    ['keys/sub/x.json', JSON.stringify(key)],
    ['keyring/x.json', JSON.stringify(key)],
    ['keys/x.json.bak', JSON.stringify(key)],
    ['keys/x.json', JSON.stringify({ ...key, nested: { session: url } })],
    ['keys/x.json', JSON.stringify({ ...key, session: url + '/extra' })],
    ['keys/x.json', JSON.stringify({ ...key, session: url.replace('https', 'http') })],
    ['keys/x.json', JSON.stringify({ ...key, sessions: [url] })],
    ['keys/x.json', JSON.stringify(key) + url],
  ]) assert.ok(rules({ [file]: body }).includes('session-id'), file + ' ' + body.slice(-40));
  // agent-id shape: near misses fail as addresses
  for (const a of ['cl-6@PrompTugal.dinis', 'CL-6.x@PrompTugal.dinis', 'cl-6.x@PrompTugal.dinis.com', 'cl-6.x@promptugal.dinis', 'cl6.x@PrompTugal.dinis', 'cl-6.x_y@PrompTugal.dinis'])
    assert.deepEqual(rules({ 'a.txt': a }), ['email'], a);
});
