// The decisions feed (kind "dir"): one signed record per file, <dir>/<id>.json with <id>.json.sig beside it,
// in the repository feeds.json names (PrompTugal/PrompTugal__Agent__Decisions; until 7 Dec 2026
// SovereignWebsite/Site__Agent__Decisions, which build.mjs reads as history for earlier keys). Only id, kind, status (its leading word), at and item reach the site,
// with "signed" and a link to the record at the pinned commit. No other field is carried: summaries and the rest
// name events and session details (cl-6.newsroom, 02:00Z).
import { redact } from '../lib/redact.mjs';
const ID = /^\d{4}-\d{2}-\d{2}__[a-z0-9-]{1,80}$/;
const AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/;
// Records give times to the minute or the second; compare them all as ...:ssZ.
export const norm = (t) => (/T\d{2}:\d{2}Z$/.test(t) ? t.replace(/Z$/, ':00Z') : t);
const WORD = /^[a-z][a-z0-9-]{0,40}$/;

// Status words seen at 9bccbba, with the page's state class and section (designer rev 4; split confirmed by
// cl-6.newsroom 02:10Z). Settled: in-force, done, superseded. Open: held, paused, waiting, direction, and any
// word not listed here (shown as written, class idle, and printed by the build).
export const STATUS = {
  'in-force': ['ok', 'In force', 'in-force'], rule: ['ok', 'In force', 'in-force'], done: ['ok', 'Done', 'past'], superseded: ['idle', 'Superseded', 'past'],
  held: ['wait', 'Held', 'open'], open: ['wait', 'Open', 'open'], waiting: ['wait', 'Waiting', 'open'], direction: ['wait', 'Direction', 'open'], paused: ['idle', 'Paused', 'open'],
};
export const section = (w) => (STATUS[w] ? STATUS[w][2] : 'open');
// "in force ..." (with a space, as later records write it) is the same word as "in-force".
export const statusWord = (s) => (/^[a-z][a-z-]*/.exec(String(s || '').replace(/^in force\b/, 'in-force')) || [''])[0];
export const isOpen = (w) => section(w) === 'open';

export function checkRecord(doc, file) {
  const errs = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return [`${file}: not an object`];
  if (!ID.test(doc.id || '')) errs.push(`${file}: id`);
  else if (`${doc.id}.json` !== file) errs.push(`${file}: id does not match the file name`);
  if (!AT.test(doc.at || '')) errs.push(`${file}: at`);
  if (!WORD.test(doc.kind || '')) errs.push(`${file}: kind`);
  if (typeof doc.status !== 'string' || !statusWord(doc.status)) errs.push(`${file}: status must start with a word`);
  if (typeof doc.item !== 'string' || !doc.item) errs.push(`${file}: item`);
  return errs;
}

// Items over ITEM_MAX characters show their start and "..."; every row links to its full record (cl-6.newsroom, 12 Dec 2026).
export const ITEM_MAX = 600;
export const cut = (s) => (s.length > ITEM_MAX ? s.slice(0, ITEM_MAX).trimEnd() + '...' : s);

// Which signer keys may have signed a record made at `at`: the current key always; a superseded key only for
// records made before it was superseded (the key file's own rule).
export const before = (at, cut) => norm(at) < norm(cut);
export function keysFor(keyFile, at) {
  const keys = [keyFile.ssh];
  for (const old of keyFile.superseded || []) if (old.ssh && old.superseded_at && norm(at) < norm(old.superseded_at)) keys.push(old.ssh);
  return keys;
}

// rows: [{ doc, path, signed }] for records that passed check and signature. refused: [{ id, why }].
export function project(rows, { repo, commit, refused = [] } = {}) {
  // Rows arrive in whatever order the reads finish, so sort by id first: the same records give the same output.
  const records = [...rows].sort((a, b) => (a.doc.id < b.doc.id ? -1 : a.doc.id > b.doc.id ? 1 : 0)).map(({ doc, path, signed }) => ({
    id: doc.id, kind: doc.kind, status: statusWord(doc.status), at: doc.at, item: cut(redact(doc.item)), signed: signed === true,
    ...(repo && commit ? { link: `https://github.com/${repo}/blob/${commit}/${path}` } : {}),
  }));
  const tally = {};
  for (const r of records) tally[r.status] = (tally[r.status] || 0) + 1;
  const counts = Object.fromEntries(Object.keys(tally).sort().map((k) => [k, tally[k]]));
  const byAt = (a, b) => norm(a.at).localeCompare(norm(b.at));
  const open = records.filter((r) => section(r.status) === 'open').sort(byAt);              // oldest first: longest waiting on top
  const inForce = records.filter((r) => section(r.status) === 'in-force').sort(byAt).reverse(); // newest first
  const past = records.filter((r) => section(r.status) === 'past').sort(byAt).reverse();         // newest first
  const unknownStatus = [...new Set(records.map((r) => r.status).filter((w) => !STATUS[w]))].sort();
  const kinds = [...new Set(records.map((r) => r.kind))].sort();
  return { total: records.length, counts, open, inForce, past, kinds, unknownStatus, refused: refused.map((x) => x.id) };
}

// Two capitalised words in a row may be a person's name. Flag each for review unless allowed.
import { phraseFlags } from '../lib/names.mjs';
export const nameFlags = (rows, allowed = []) => phraseFlags(rows.map(({ doc }) => [doc.id, doc.item]), allowed);
