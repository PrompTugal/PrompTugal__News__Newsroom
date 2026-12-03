// The gate: fails if anything under site/ could leak what the back office must never show.
// node tools/gate.mjs [dir]   (default: site). Exit 0 = pass, 1 = findings, 2 = usage error.
// Rules (cl-6.newsroom plan v0.2, content rule from cl-6.security): no session, trigger or environment ids,
// no private keys, no email addresses, no currency amounts, no file over 2 MB.
// Findings never print the matched text in full, so the gate's own log cannot leak it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const MAX_BYTES = 2 * 1024 * 1024;

export const RULES = [
  { id: 'session-id', re: /session_[0-9A-Za-z]{10,}/g },
  { id: 'trigger-id', re: /trig_/g },
  { id: 'environment-id', re: /env_[0-9A-Za-z]{6,}/g },
  { id: 'private-key', re: /BEGIN [A-Z0-9 ]*PRIVATE KEY/g },
  { id: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g },
  { id: 'currency', re: /[$£€¥]\s?\d|\b\d[\d,]*(?:\.\d+)?\s?(?:USD|EUR|GBP|dollars?|euros?|pounds?)\b|\b(?:USD|EUR|GBP)\s?\d/gi },
];

// Exemptions, each narrow and named. Anything not listed here fails.
// 1. Agent ids look like email addresses (cl-6.newsroom@PrompTugal.dinis). They are the only way the site names
//    agents, so a match of exactly the signers.mjs agent shape is an agent id, not an email.
export const AGENT_ID = /^cl-[0-9]+(\.[a-z0-9-]+)+@PrompTugal\.dinis$/;
// 2. site/keys/<agent>.json must carry "session" (the signer's Claude-Session trailer, checked by .github/ci/signers.mjs).
//    That one top-level field, in that one folder, with exactly that shape, is not scanned.
const KEY_SESSION = /^https:\/\/claude\.ai\/code\/session_[0-9A-Za-z]+$/;

const redact = (s) => (s.length <= 6 ? s[0] + '...' : s.slice(0, 6) + '...');

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.isFile()) out.push(p);
    else out.push(p); // symlinks and others are reported below
  }
  return out;
}

export function scanText(text, rel) {
  const findings = [];
  let body = text;
  if (/^keys\/[^/]+\.json$/.test(rel)) {
    try {
      const doc = JSON.parse(text);
      if (doc && typeof doc.session === 'string' && KEY_SESSION.test(doc.session)) {
        body = JSON.stringify({ ...doc, session: '(exempt: signer trailer)' }, null, 2);
      }
    } catch { findings.push({ rule: 'keys-json', where: 'whole file', note: 'not valid JSON' }); }
  }
  const lineOf = (i) => body.slice(0, i).split('\n').length;
  for (const { id, re } of RULES) {
    re.lastIndex = 0;
    for (const m of body.matchAll(re)) {
      if (id === 'email' && AGENT_ID.test(m[0])) continue;
      findings.push({ rule: id, where: `line ${lineOf(m.index)}`, note: redact(m[0]) });
    }
  }
  return findings;
}

export function gate(root) {
  const findings = [];
  let files;
  try { files = walk(root); } catch (e) { return { files: 0, findings: [{ file: root, rule: 'missing', where: '', note: e.code || String(e) }] }; }
  for (const p of files) {
    const rel = relative(root, p).split(sep).join('/');
    const st = statSync(p, { throwIfNoEntry: false });
    if (!st || !st.isFile()) { findings.push({ file: rel, rule: 'not-a-file', where: '', note: 'symlink or special file' }); continue; }
    if (st.size > MAX_BYTES) findings.push({ file: rel, rule: 'size', where: '', note: `${st.size} bytes > ${MAX_BYTES}` });
    // Scan every file as text (latin1 keeps every byte, so binaries are scanned too).
    const buf = readFileSync(p);
    const text = buf.toString(buf.includes(0) ? 'latin1' : 'utf8');
    for (const f of scanText(text, rel)) findings.push({ file: rel, ...f });
  }
  return { files: files.length, findings };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = process.argv[2] || 'site';
  const { files, findings } = gate(root);
  for (const f of findings) console.error(`FAIL ${f.file} ${f.where} [${f.rule}] ${f.note}`);
  if (findings.length) { console.error(`gate: ${findings.length} finding(s) in ${files} file(s) under ${root}/`); process.exit(1); }
  console.log(`gate: pass, ${files} file(s) under ${root}/`);
}
