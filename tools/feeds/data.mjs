// The data desk feed: cl-6.data's PrompTugal/PrompTugal__News__Data at a pinned release (cl-6.newsroom, 12 Dec 2026).
// Shown, and nothing else: the last run's time and how many sources ran clean or failed (data/run.json); the status
// file's time, its collection commit and file counts (src/status/files.json); the hand-kept register's entries
// counted by status and kind (register/sources.json); the number of collected sources cl-6.data builds (cards without
// "withheld"; withheld ones are never listed). Per hand-kept entry (cl-6.newsroom, 12 Dec 07:14Z, after cl-6.rights
// removed the row that named a person): id, name, status and an https url only, never contact_channel, notes or any
// other field. An entry whose name trips the name check is left out until cl-6.newsroom allows the phrase; an entry
// whose id is a withheld source's is left out.
// Public contracts (cl-6.newsroom, 15 Dec 2026, option b), when the feed names contracts_latest: the parsed IMPIC
// file's date and counts, and, when cl-6.data records that the publisher's newer file could not be used
// (latest_file_refused), that file's date and size and how many times, from when to when, it was refused. Nothing
// else from latest.json reaches the site (no address, place list, hash or reason text).
import { redact } from '../lib/redact.mjs';
import { phraseFlags } from '../lib/names.mjs';
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/;
const ID = /^[a-z0-9][a-z0-9-]{0,119}$/;
const LABEL = /^[A-Za-z0-9 ,.'()-]{1,80}$/;
const count = (n) => Number.isInteger(n) && n >= 0;

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(\+00:00|Z)$/;
export function checkContracts(latest) {
  const e = [];
  const files = latest?.dataset?.files;
  if (!Array.isArray(files) || files.length !== 1) e.push('contracts latest.dataset.files must hold one file');
  else if (!ISO.test(files[0].resource_modified || '')) e.push('contracts latest file resource_modified');
  if (!count(latest?.counts?.contracts) || !count(latest?.counts?.places)) e.push('contracts latest.counts');
  const r = latest?.latest_file_refused;
  if (r !== undefined && r !== null) {
    if (!ISO.test(r.resource_modified || '') || !count(r.bytes) || !TIME.test(r.first_refused || '') || !TIME.test(r.last_refused || '') || !Number.isInteger(r.times) || r.times < 1) e.push('contracts latest_file_refused');
  }
  return e;
}

export function projectContracts(latest) {
  const r = latest.latest_file_refused;
  return {
    file_date: latest.dataset.files[0].resource_modified.slice(0, 10), contracts: latest.counts.contracts, places: latest.counts.places,
    refused: r ? { file_date: r.resource_modified.slice(0, 10), bytes: r.bytes, first: r.first_refused, last: r.last_refused, times: r.times } : null,
  };
}

export function check({ run, status, register, cards }) {
  const e = [];
  if (!run || !TIME.test(run.at || '')) e.push('run.at must be a UTC time');
  if (!Array.isArray(run?.sources)) e.push('run.sources must be a list');
  (run?.sources || []).forEach((s, i) => { if (!ID.test(s.id || '') || !count(s.ok) || !count(s.failed)) e.push(`run.sources[${i}]`); });
  if (!status || !TIME.test(status.generated_utc || '')) e.push('status.generated_utc must be a UTC time');
  if (!/^[0-9a-f]{7,40}$/.test(status?.last_collection_commit || '')) e.push('status.last_collection_commit must be a commit');
  if (!Array.isArray(status?.sources)) e.push('status.sources must be a list');
  (status?.sources || []).forEach((s, i) => { if (!ID.test(s.id || '') || !count(s.files_data) || !count(s.files_vault)) e.push(`status.sources[${i}]`); });
  if (!Array.isArray(register?.entries)) e.push('register.entries must be a list');
  (register?.entries || []).forEach((x, i) => { if (!ID.test(x.id || '') || !/^[a-z-]{1,30}$/.test(x.status || '') || !LABEL.test(x.kind || '')) e.push(`register.entries[${i}]`); });
  if (!Array.isArray(cards) || !cards.every((c) => c && ID.test(c.id) && typeof c.withheld === 'boolean')) e.push('cards must be a list of { id, withheld }');
  (register?.entries || []).forEach((x, i) => { if (typeof x.name !== 'string' || !x.name || x.name.length > 200) e.push(`register.entries[${i}].name`); });
  return e;
}

const tally = (xs) => Object.entries(xs.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, n]) => ({ k: redact(k), n }));

export function project({ run, status, register, cards }, { repo, commit, allowed = [] } = {}) {
  const lc = status.last_collection_commit;
  const withheld = new Set(cards.filter((c) => c.withheld).map((c) => c.id));
  const flagged = new Set(phraseFlags(register.entries.map((x) => [x.id, x.name]), allowed).map((f) => f.id));
  const https = (u) => (typeof u === 'string' && /^https:\/\/[^\s"'<>]{1,300}$/.test(u) ? u : null);
  const listed = register.entries.filter((x) => !flagged.has(x.id) && !withheld.has(x.id))
    .map((x) => ({ id: x.id, name: redact(x.name), status: x.status, url: https(x.url) })).sort((a, b) => a.id.localeCompare(b.id));
  return {
    total: register.entries.length + cards.length,
    run: { at: run.at, sources: run.sources.length, clean: run.sources.filter((s) => s.failed === 0).length, failed: run.sources.filter((s) => s.failed > 0).length },
    status: { generated_utc: status.generated_utc, last_collection_commit: lc, ...(repo ? { last_collection_link: `https://github.com/${repo}/commit/${lc}` } : {}),
      sources: status.sources.length, files_data: status.sources.reduce((a, s) => a + s.files_data, 0), files_vault: status.sources.reduce((a, s) => a + s.files_vault, 0) },
    register: { entries: register.entries.length, byStatus: tally(register.entries.map((x) => x.status)), byKind: tally(register.entries.map((x) => x.kind)),
      listed, held_for_review: register.entries.filter((x) => flagged.has(x.id) && !withheld.has(x.id)).length, held_withheld: register.entries.filter((x) => withheld.has(x.id)).length },
    collected: cards.filter((c) => !c.withheld).length,
  };
}

// Entries held back by the name check, for cl-6.newsroom's review (ids only reach the build log, never the site).
export const heldIds = ({ register, cards }, allowed = []) => {
  const withheld = new Set(cards.filter((c) => c.withheld).map((c) => c.id));
  return [...new Set(phraseFlags(register.entries.map((x) => [x.id, x.name]), allowed).map((f) => f.id))].filter((id) => !withheld.has(id)).sort();
};

// Only status words and kinds reach the page, all lower-case labels; they are still checked.
export const nameFlags = (doc, allowed = []) => phraseFlags((doc?.register?.entries || []).map((x) => [x.id, `${x.status} ${x.kind}`]), allowed);
