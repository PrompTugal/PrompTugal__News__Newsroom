// Fetch feed blobs at a named commit from raw GitHub. Never a branch head: the commit must be a full 40-hex SHA.
// Blobs at a commit never change, so they are cached under .cache/blobs/ (not committed, never published).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const PATH = /^(?!\/)(?!.*\.\.)[A-Za-z0-9_./-]+$/;
const SHA = /^[0-9a-f]{40}$/;
export const MAX_FEED_BYTES = 5 * 1024 * 1024;

export function feedUrl({ repo, path, commit }) {
  if (!REPO.test(repo || '')) throw new Error(`repo "${repo}" must be owner/name`);
  if (!PATH.test(path || '')) throw new Error(`path "${path}" must be a plain relative path`);
  if (!SHA.test(commit || '')) throw new Error(`commit "${commit}" must be a full 40-hex SHA, never a branch`);
  return `https://raw.githubusercontent.com/${repo}/${commit}/${path}`;
}

// Returns the exact bytes (a Buffer), so signatures can be checked over them.
export async function fetchBlob({ repo, path, commit }, { fetchImpl = fetch, cacheRoot = null } = {}) {
  const url = feedUrl({ repo, path, commit });
  const cached = cacheRoot && join(cacheRoot, '.cache', 'blobs', repo.replace('/', '__'), commit, path);
  if (cached && existsSync(cached)) return readFileSync(cached);
  const r = await fetchImpl(url, { redirect: 'follow' });
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  if (r.url && !r.url.startsWith('https://')) throw new Error(`${url}: redirected away from https`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAX_FEED_BYTES) throw new Error(`${url}: over ${MAX_FEED_BYTES} bytes`);
  if (cached) { mkdirSync(dirname(cached), { recursive: true }); writeFileSync(cached, buf); }
  return buf;
}

export async function fetchFeed(feed, opts) {
  const buf = await fetchBlob(feed, opts);
  try { return JSON.parse(buf.toString('utf8')); } catch { throw new Error(`${feed.id}: not JSON`); }
}

// Run fn over items with at most n in flight.
export async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}
