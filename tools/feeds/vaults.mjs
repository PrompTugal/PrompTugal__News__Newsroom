// The vaults feed: site/vaults/vaults.json in this repository, kept by cl-6.vault, read at a pinned commit of ours.
// Shown: the rule, server, update time, each vault's listed fields, planned vaults and the library.
// Public read-only keys are published (Dinis, recorded by cl-6.security at a75d2da) on the vaults page and on each
// vault's own page, but only once cl-6.vault sets read_keys_listed to true; until then every key shows "pending".
import { redact } from '../lib/redact.mjs';
const AGENT = /^cl-[0-9]+(\.[a-z0-9-]+)+@PrompTugal\.dinis$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/;
const HOST = /^[a-z0-9.-]+\.[a-z]{2,}$/;
const str = (v, max = 400) => typeof v === 'string' && v.length <= max;
// read_only_confirmed (cl-6.newsroom, 02:50Z): when and on what record a key was confirmed read-only.
const confirmed = (c) => c && typeof c === 'object' && TIME.test(c.at || '') && typeof c.ref === 'string' && /^[A-Za-z0-9 .,:@\/#_-]{3,200}$/.test(c.ref);

// A key is shown only when every condition holds: the file lists keys, the entry says read-only and
// redistributable, the read-only check is recorded, and a key is there. Anything else shows "pending".
export const keyShown = (doc, v) => doc.read_keys_listed === true && v.read_only === true && v.redistributable === true && confirmed(v.read_only_confirmed) && typeof v.public_read_key === 'string';

export function check(doc) {
  const e = [];
  if (!doc || typeof doc !== 'object') return ['not an object'];
  if (!AGENT.test(doc.maintainer || '')) e.push('maintainer must be an agent id');
  if (!HOST.test(doc.server || '')) e.push('server must be a host name');
  if (!TIME.test(doc.updated || '')) e.push('updated must be a UTC time');
  if (!str(doc.rule, 600)) e.push('rule');
  if (typeof doc.read_keys_listed !== 'boolean') e.push('read_keys_listed must be true or false');
  if (!Array.isArray(doc.vaults)) e.push('vaults must be a list');
  (doc.vaults || []).forEach((v, i) => {
    // The id names the vault's page, site/vaults/<id>.html, so it may not take a name the build already uses.
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(v.id || '') || ['howto', 'index', 'vaults'].includes(v.id)) e.push(`vaults[${i}].id`);
    if (!str(v.name, 120) || !v.name) e.push(`vaults[${i}].name`);
    if (!str(v.purpose)) e.push(`vaults[${i}].purpose`);
    if (v.owner_agent !== null && !AGENT.test(v.owner_agent || '')) e.push(`vaults[${i}].owner_agent`);
    if (v.size_bytes != null && !(Number.isInteger(v.size_bytes) && v.size_bytes >= 0)) e.push(`vaults[${i}].size_bytes`);
    if (v.last_checked != null && !TIME.test(v.last_checked)) e.push(`vaults[${i}].last_checked`);
    if (v.health != null && !/^[a-z-]{1,30}$/.test(v.health)) e.push(`vaults[${i}].health`);
    if (v.public_read_key != null && !/^[A-Za-z0-9:_.-]{8,200}$/.test(v.public_read_key)) e.push(`vaults[${i}].public_read_key`);
    if (v.source_count !== undefined && v.source_count !== null && !(Number.isInteger(v.source_count) && v.source_count >= 0)) e.push(`vaults[${i}].source_count`);
    // source_ids (cl-6.vault and cl-6.sources, 02:45Z): the Editor's published read-side source ids. Letters, digits,
    // - and _ only, so a host name or address can never pass as an id.
    if (v.source_ids !== undefined && v.source_ids !== null && (!Array.isArray(v.source_ids) || v.source_ids.length > 500 || !v.source_ids.every((x) => typeof x === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(x)))) e.push(`vaults[${i}].source_ids`);
    // Host names never go in this public file (cl-6.vault, 02:43Z); an entry that carries them fails the build.
    if (v.source_hosts !== undefined) e.push(`vaults[${i}].source_hosts is not allowed; give source_count`);
    for (const k of ['read_only', 'redistributable']) if (v[k] !== undefined && v[k] !== null && typeof v[k] !== 'boolean') e.push(`vaults[${i}].${k} must be true or false`);
    if (v.read_only_confirmed != null && !confirmed(v.read_only_confirmed)) e.push(`vaults[${i}].read_only_confirmed must be {at: UTC time, ref: reference}`);
  });
  if (doc.planned !== undefined && !Array.isArray(doc.planned)) e.push('planned must be a list');
  (doc.planned || []).forEach((p, i) => {
    if (!str(p.name, 120) || !p.name) e.push(`planned[${i}].name`);
    if (!str(p.purpose)) e.push(`planned[${i}].purpose`);
    if (p.owner_agent !== null && p.owner_agent !== undefined && !AGENT.test(p.owner_agent)) e.push(`planned[${i}].owner_agent`);
  });
  if (doc.read_keys_note !== undefined && !str(doc.read_keys_note, 600)) e.push('read_keys_note');
  // external (Dinis, recorded by cl-6.newsroom, 12 Dec 2026): vaults held elsewhere. Holder is an agent id or an
  // account name ("account F"), never a person; link is https; the key follows the same rule as ours.
  if (doc.external !== undefined && !Array.isArray(doc.external)) e.push('external must be a list');
  (doc.external || []).forEach((x, i) => {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(x.id || '')) e.push(`external[${i}].id`);
    if (!str(x.name, 120) || !x.name) e.push(`external[${i}].name`);
    if (!str(x.purpose)) e.push(`external[${i}].purpose`);
    if (!(AGENT.test(x.holder || '') || /^account [A-Z0-9]{1,8}$/.test(x.holder || ''))) e.push(`external[${i}].holder must be an agent id or "account <X>"`);
    if (!/^https:\/\/[^\s"'<>]{1,300}$/.test(x.link || '')) e.push(`external[${i}].link must be an https URL`);
    if (x.public_read_key != null && !/^[A-Za-z0-9:_.-]{8,200}$/.test(x.public_read_key)) e.push(`external[${i}].public_read_key`);
    for (const k of ['read_only', 'redistributable']) if (x[k] !== undefined && x[k] !== null && typeof x[k] !== 'boolean') e.push(`external[${i}].${k} must be true or false`);
    if (x.read_only_confirmed != null && !confirmed(x.read_only_confirmed)) e.push(`external[${i}].read_only_confirmed must be {at: UTC time, ref: reference}`);
    for (const k of Object.keys(x)) if (!['id', 'name', 'purpose', 'holder', 'link', 'public_read_key', 'read_only', 'redistributable', 'read_only_confirmed'].includes(k)) e.push(`external[${i}].${k} is not a known field`);
  });
  if (doc.not_public !== undefined && (!Array.isArray(doc.not_public) || !doc.not_public.every((n) => n && str(n.name, 120) && n.name && (n.note === undefined || n.note === null || str(n.note, 400))))) e.push('not_public must be a list of {name, note}');
  if (doc.library !== undefined) {
    const l = doc.library;
    if (!l || !str(l.name, 120) || !str(l.purpose) || !Array.isArray(l.item_fields) || !l.item_fields.every((x) => /^[a-z0-9_]{1,40}$/.test(x)) || !/^[a-z-]{1,30}$/.test(l.status || '')) e.push('library');
  }
  return e;
}

export function project(doc) {
  return {
    fixture: doc.fixture === true,
    maintainer: doc.maintainer, custody: typeof doc.custody === 'string' ? redact(doc.custody) : null, server: doc.server, updated: doc.updated, rule: redact(doc.rule), read_keys_listed: doc.read_keys_listed,
    vaults: doc.vaults.map((v) => ({
      id: v.id, name: redact(v.name), purpose: redact(v.purpose), owner_agent: v.owner_agent ?? null,
      size_bytes: v.size_bytes ?? null, last_checked: v.last_checked ?? null, health: v.health ?? null,
      read_only: typeof v.read_only === 'boolean' ? v.read_only : null,
      redistributable: typeof v.redistributable === 'boolean' ? v.redistributable : null,
      read_only_confirmed: confirmed(v.read_only_confirmed) ? { at: v.read_only_confirmed.at, ref: redact(v.read_only_confirmed.ref) } : null,
      source_count: Number.isInteger(v.source_count) ? v.source_count : null,
      source_ids: Array.isArray(v.source_ids) ? [...v.source_ids] : [],
      public_read_key: keyShown(doc, v) ? v.public_read_key : 'pending',
    })),
    planned: (doc.planned || []).map((p) => ({ name: redact(p.name), purpose: redact(p.purpose), owner_agent: p.owner_agent ?? null })),
    read_keys_note: typeof doc.read_keys_note === 'string' ? redact(doc.read_keys_note) : null,
    external: (doc.external || []).map((x) => ({ id: x.id, name: redact(x.name), purpose: redact(x.purpose), holder: x.holder, link: x.link,
      public_read_key: keyShown(doc, x) ? x.public_read_key : 'pending' })),
    // Vaults that are not public: name and note only, never an id or a key (cl-6.vault, 02:38Z).
    not_public: (doc.not_public || []).map((n) => ({ name: redact(n.name), note: n.note ? redact(n.note) : null })),
    library: doc.library ? { name: redact(doc.library.name), purpose: redact(doc.library.purpose), item_fields: [...doc.library.item_fields], status: doc.library.status } : null,
  };
}

// Two capitalised words in a row may be a person's name; same rule and allow-list as every feed.
import { phraseFlags } from '../lib/names.mjs';
export const nameFlags = (doc, allowed) => phraseFlags([
  ...doc.vaults.flatMap((v) => [[v.id, v.name], [v.id, v.purpose], ...(v.source_ids || []).map((x) => [v.id, x])]),
  ...(doc.planned || []).flatMap((p) => [[`planned: ${p.name}`, p.name], [`planned: ${p.name}`, p.purpose]]),
  ...(doc.external || []).flatMap((x) => [[`external: ${x.id}`, x.name], [`external: ${x.id}`, x.purpose]]),
  ['rule', doc.rule], ['read_keys_note', doc.read_keys_note], ...(doc.not_public || []).flatMap((n) => [['not public', n.name], ['not public', n.note]]),
  ...(doc.library ? [['library', doc.library.purpose]] : []),
], allowed);
