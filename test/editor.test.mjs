import test from 'node:test';
import assert from 'node:assert/strict';
import { waitingPage, compareData, websitePin } from '../tools/editor.mjs';
import { homePage, storiesPage } from '../tools/pages.mjs';
import { page } from '../tools/lib/html.mjs';

test('Home prioritises questions and distinguishes the register', () => {
  const home = homePage({ sources: [] }, page);
  assert.match(home, /href="waiting.html"/);
  assert.ok(home.indexOf('id="attention"') < home.indexOf('id="usage"'));
  assert.match(home, /href="decisions.html"/);
  assert.doesNotMatch(home, /board.html#data-desk/);
});

test('Questions are dated, read-only and labelled stale after review', () => {
  const result = waitingPage('2026-12-15', page);
  assert.match(result, /Older snapshot/);
  assert.match(result, /At least 1 day since review/);
  assert.match(result, /Security review/);
  assert.doesNotMatch(result, /<script|<form|mailto:|<button/i);
  assert.doesNotMatch(waitingPage('2026-12-14', page), /Older snapshot/);
});

test('Data comparisons require known provenance and a full pin', () => {
  const src = { repo: 'PrompTugal/PrompTugal__News__Data', commit: websitePin };
  assert.match(compareData(src), /Same data revision/);
  assert.match(compareData({ ...src, commit: 'a'.repeat(40) }), /Different data revisions/);
  assert.match(compareData({ ...src, fixture: true }), /unknown/);
  assert.match(compareData({ ...src, commit: 'short' }), /unknown/);
});

test('Evidence date comes from Proof and appears only beside linked captures', () => {
  const story = { id: 'example', counts: {}, status: 'draft' };
  const render = proofIds => storiesPage({ stories: [story], total: 1, byStatus: {} }, {}, o => o.body, {
    proofIds, proofSource: { repo: 'PrompTugal/PrompTugal__News__Website__WebSumit-Edition', as_of: '2026-12-03' }
  });
  assert.match(render(new Set(['example'])), /captures<\/a>.*Earlier edition.*3 Dec 2026/);
  assert.doesNotMatch(render(new Set()), /Earlier edition/);
});
