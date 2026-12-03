// Two capitalised words in a row may be a private person's name; the gate cannot tell, so each is flagged for
// review and the build fails until cl-6.newsroom allows it. An allow-list entry is a phrase ("Vertex AI") or a
// single word ("OWASP"), which allows any phrase holding it.
export function phraseFlags(texts, allowed = []) {
  const phrases = new Set(allowed.filter((a) => a.includes(' ')));
  const words = new Set(allowed.filter((a) => !a.includes(' ')));
  const out = [], seen = new Set();
  for (const [id, text] of texts) {
    // Overlapping pairs, so "Ask Jane Doe" yields both "Ask Jane" and "Jane Doe".
    for (const m of String(text || '').matchAll(/\b(?=([A-Z][a-zA-Z'’-]+[ \t]+[A-Z][a-zA-Z'’-]+)\b)/g)) {
      const phrase = m[1];
      if (phrases.has(phrase) || phrase.split(/\s+/).some((w) => words.has(w))) continue;
      if (seen.has(id + '\0' + phrase)) continue;
      seen.add(id + '\0' + phrase);
      out.push({ id, phrase });
    }
  }
  return out;
}
