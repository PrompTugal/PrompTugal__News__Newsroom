// The agents feed: <dir>/<short name>/agent.json, one per agent (shape from cl-6.newsroom, 02:16Z).
// Only agent, short, cell, role, role_line, lead, state, last_wake, counts and links reach the site.
// now.md beside it is the agent's own notes: never published, only linked to.
import { redact } from '../lib/redact.mjs';
import { phraseFlags } from '../lib/names.mjs';
const AGENT = /^cl-[0-9]+(\.[a-z0-9-]+)+@PrompTugal\.dinis$/;
const SHORT = /^cl-[0-9]+(\.[a-z0-9-]+)+$/;
const WORD = /^[a-z][a-z0-9-]{0,40}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/;
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const LABEL = /^[A-Za-z0-9 ,.()'-]{1,40}$/;
const REL = /^(?!\/)(?!.*\.\.)[A-Za-z0-9_./-]{1,200}$/;
export const STATES = { awake: ['ok', 'Awake'], waiting: ['wait', 'Waiting'], blocked: ['stop', 'Blocked'], idle: ['idle', 'Idle'], unknown: ['idle unknown', 'Unknown'] };

export function check(doc, file) {
  const e = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return [`${file}: not an object`];
  if (!AGENT.test(doc.agent || '')) e.push(`${file}: agent`);
  if (!SHORT.test(doc.short || '') || `${doc.short}@PrompTugal.dinis` !== doc.agent) e.push(`${file}: short must be the agent id before @`);
  if (!WORD.test(doc.cell || '')) e.push(`${file}: cell`);
  if (typeof doc.role !== 'string' || !doc.role || doc.role.length > 60) e.push(`${file}: role`);
  if (doc.role_line !== undefined && (typeof doc.role_line !== 'string' || doc.role_line.length > 300)) e.push(`${file}: role_line`);
  if (doc.lead !== undefined && !AGENT.test(doc.lead)) e.push(`${file}: lead`);
  if (doc.repo !== undefined && !REPO.test(doc.repo)) e.push(`${file}: repo`);
  if (doc.counts !== undefined && (typeof doc.counts !== 'object' || Array.isArray(doc.counts) || !Object.entries(doc.counts).every(([k, v]) => LABEL.test(k) && Number.isInteger(v) && v >= 0))) e.push(`${file}: counts must be {label: whole number}`);
  if (doc.links !== undefined && (typeof doc.links !== 'object' || Array.isArray(doc.links) || !Object.entries(doc.links).every(([k, v]) => LABEL.test(k) && typeof v === 'string' && (/^https:\/\/[^\s"<>]{1,300}$/.test(v) || REL.test(v))))) e.push(`${file}: links must be {label: https URL or repo path}`);
  return e;
}

// src: { repo, commit } of the source, to turn repo paths into links at the pinned commit. notes: path of now.md or null.
export function projectOne(doc, { repo, commit, notes = null } = {}) {
  const at = (p) => (repo && commit ? `https://github.com/${repo}/blob/${commit}/${p}` : null);
  const links = Object.entries(doc.links || {}).map(([label, v]) => ({ label: redact(label), url: v.startsWith('https://') ? v : at(v) })).filter((l) => l.url);
  // now.md is linked once: the agent's own link to it counts, else the build adds one.
  if (notes && at(notes) && !Object.values(doc.links || {}).includes(notes)) links.push({ label: 'Notes (now.md)', url: at(notes) });
  return {
    agent: doc.agent, short: doc.short, cell: doc.cell, role: redact(doc.role), role_line: doc.role_line ? redact(doc.role_line) : null,
    lead: doc.lead || null,
    state: Object.hasOwn(STATES, doc.state) && doc.state !== 'unknown' ? doc.state : 'unknown',
    last_wake: TIME.test(doc.last_wake || '') ? doc.last_wake : null,
    counts: Object.entries(doc.counts || {}).map(([label, n]) => ({ label: redact(label), n })),
    links,
  };
}

export function project(agents) {
  const list = [...agents].sort((a, b) => a.short.localeCompare(b.short));
  const cells = [...new Set(list.map((a) => a.cell))].sort();
  const byState = Object.fromEntries(Object.keys(STATES).map((s) => [s, list.filter((a) => a.state === s).length]));
  return { total: list.length, cells, byState, agents: list };
}

export const nameFlags = (docs, allowed) => phraseFlags(docs.flatMap((d) => [[d.short, d.role], [d.short, d.role_line], ...Object.keys(d.counts || {}).map((k) => [d.short, k]), ...Object.keys(d.links || {}).map((k) => [d.short, k])]), allowed);
