// The stories feed: data/stories/<id>/story.json in the frozen website repo, read at one pinned commit.
// Allow-list (cl-6.newsroom, 02:26Z): id, type, status, beat, assignee (agent ids only; any other address is
// marked), dates and counts. No titles, no text, no desk files, no history prose. A withdrawn story shows
// only its id and status.
import { redact } from '../lib/redact.mjs';
import { phraseFlags } from '../lib/names.mjs';
const ID = /^[A-Za-z0-9._-]{1,80}$/;
const WORD = /^[a-z][a-z0-9-]{0,40}$/;
const TIME = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?Z)?$/;
export const STATUS = {
  published: ['ok', 'Published'], ready: ['ok', 'Ready'], review: ['wait', 'Review'], draft: ['wait', 'Draft'],
  idea: ['idle', 'Idea'], held: ['wait', 'Held'], 'waits-on-dinis': ['wait', 'waits-on-dinis'],
};
export const isWithdrawn = (s) => /^withdrawn/.test(s || '');

export function check(doc, file) {
  const e = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return [`${file}: not an object`];
  if (!ID.test(doc.id || '')) e.push(`${file}: id`);
  if (!WORD.test(doc.status || '')) e.push(`${file}: status`);
  if (doc.type !== undefined && !WORD.test(doc.type)) e.push(`${file}: type`);
  if (doc.beat !== undefined && doc.beat !== null && (typeof doc.beat !== 'string' || doc.beat.length > 80)) e.push(`${file}: beat`);
  if (doc.assignee !== undefined && doc.assignee !== null && typeof doc.assignee !== 'string') e.push(`${file}: assignee`);
  for (const k of ['rests_on', 'desk_files', 'reviews', 'history']) if (doc[k] !== undefined && doc[k] !== null && !Array.isArray(doc[k])) e.push(`${file}: ${k} must be a list`);
  return e;
}

const times = (doc) => [...(doc.history || []), ...(doc.reviews || [])].map((h) => h && h.at).filter((t) => typeof t === 'string' && TIME.test(t)).sort();
// The article slug (basename of article.path) is kept only to join captures to stories; it is never published.
export const articleSlug = (doc) => (doc.article && typeof doc.article.path === 'string' ? doc.article.path.replace(/^.*\//, '').replace(/\.[a-z]+$/, '') : null);

export function projectOne(doc) {
  if (isWithdrawn(doc.status)) return { id: doc.id, status: doc.status, withdrawn: true };
  const t = times(doc);
  const assignee = doc.assignee ? redact(doc.assignee) : null;
  return {
    id: doc.id, type: doc.type || null, status: doc.status, beat: doc.beat ? redact(doc.beat) : null,
    assignee: assignee && /@PrompTugal\.dinis$/.test(assignee) ? assignee : (assignee ? 'not an agent address' : null),
    first_at: t[0] || null, last_at: t[t.length - 1] || null,
    counts: { sources: (doc.rests_on || []).length, desk_files: (doc.desk_files || []).length, reviews: (doc.reviews || []).length, steps: (doc.history || []).length },
  };
}

export function project(docs) {
  const stories = docs.map(projectOne).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  const byStatus = {};
  for (const s of stories) byStatus[s.status] = (byStatus[s.status] || 0) + 1;
  const unknownStatus = [...new Set(stories.map((s) => s.status).filter((w) => !STATUS[w] && !isWithdrawn(w)))].sort();
  return { total: stories.length, byStatus, unknownStatus, stories };
}

export const nameFlags = (docs, allowed) => phraseFlags(docs.filter((d) => !isWithdrawn(d.status)).map((d) => [d.id, d.beat]), allowed);
