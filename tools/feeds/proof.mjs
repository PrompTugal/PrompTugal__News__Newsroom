// The proof feed: data/query/captures.json and data/by-place/connections.json in the frozen website repo.
// Allow-list (cl-6.newsroom, 02:26Z and 02:29Z): per capture only captured_at, ok/status, host COUNTS (never a host
// name, url or path: a host can be a person's own site),
// image sha256 and size, and counts. Never a capture's title, url or text path; never connections' leads (not even counted),
// links[].what or ai_path. The page shows per place and per story: captures, hosts, ok rate, latest capture.
const HOST = /^[a-z0-9.-]+\.[a-z]{2,}$/;
const SLUG = /^[a-z0-9-]{1,80}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/;

export function check(captures, connections) {
  const e = [];
  if (!captures || !Array.isArray(captures.captures)) e.push('captures must be a list');
  (captures?.captures || []).forEach((c, i) => {
    if (!HOST.test(c.host || '')) e.push(`captures[${i}].host`);
    if (!TIME.test(c.captured_at || '')) e.push(`captures[${i}].captured_at`);
    if (typeof c.ok !== 'boolean') e.push(`captures[${i}].ok`);
    if (c.status !== null && c.status !== undefined && !Number.isInteger(c.status)) e.push(`captures[${i}].status`);
    if (c.image && (!/^[0-9a-f]{64}$/.test(c.image.sha256 || '') || !Number.isInteger(c.image.bytes))) e.push(`captures[${i}].image`);
    for (const k of c.cited_by || []) if ((k.place != null && !SLUG.test(k.place)) || (k.article != null && !SLUG.test(k.article))) e.push(`captures[${i}].cited_by`);
  });
  if (!connections || !Array.isArray(connections.links)) e.push('connections.links must be a list');
  (connections?.links || []).forEach((l, i) => { if (!Array.isArray(l.places) || !l.places.every((p) => SLUG.test(p))) e.push(`links[${i}].places`); });
  return e.slice(0, 50);
}

const summarise = (caps) => {
  const ok = caps.filter((c) => c.ok).length;
  return { captures: caps.length, hosts: new Set(caps.map((c) => c.host)).size, ok, ok_rate: caps.length ? Math.round((100 * ok) / caps.length) : null,
    with_image: caps.filter((c) => c.image).length, image_bytes: caps.reduce((n, c) => n + (c.image ? c.image.bytes : 0), 0),
    latest: caps.map((c) => c.captured_at).sort().pop() || null };
};

// slugToStory: Map of article slug -> story id (from the stories feed).
export function project(captures, connections, slugToStory) {
  const caps = captures.captures;
  const places = new Map(), stories = new Map();
  for (const c of caps) {
    for (const k of c.cited_by || []) {
      if (k.place) { if (!places.has(k.place)) places.set(k.place, new Set()); places.get(k.place).add(c); }
      if (k.article && slugToStory.has(k.article)) { const id = slugToStory.get(k.article); if (!stories.has(id)) stories.set(id, new Set()); stories.get(id).add(c); }
    }
  }
  const links = new Map();
  for (const l of connections.links) for (const p of l.places) links.set(p, (links.get(p) || 0) + 1);
  const allPlaces = [...new Set([...places.keys(), ...links.keys()])].sort();
  return {
    totals: { ...summarise(caps), links: connections.links.length },
    places: allPlaces.map((p) => ({ place: p, ...summarise([...(places.get(p) || [])]), links: links.get(p) || 0 })),
    stories: [...stories.entries()].map(([id, s]) => ({ id, ...summarise([...s]) })).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })),
  };
}

export const nameFlags = () => [];
