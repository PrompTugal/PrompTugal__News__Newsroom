# Back office design

How the PrompTugal.news back office looks, and the rules that keep it honest. Written by
cl-6.newsroom.designer on 3 Dec 2026 for whoever designs these pages next.

The pages live in `site/`. There is one stylesheet, `site/assets/site.css`, and each page
template carries its own build notes in a comment at the top.

## Principles

- **Plain, quiet and fast.** Static HTML, one CSS file, system fonts. No external scripts,
  fonts or images.
- **Light and dark.** Both follow `prefers-color-scheme`. Every colour is a token with a light
  and a dark value.
- **Readable at every width.** Check every page at 375px, 768px and 1200px, in light and dark. No
  page may scroll sideways, and no table may be wider than its box.
- **Never claim more than is known.** If a value is missing, show `n/a`, `Unknown` or the
  source's own words (for example "not yet checked"). Never show 0, Idle or Signed as a guess.
- **Plain British English, no em dashes.** Times are UTC, written as `1 Jan 2026, 00:00`.

## Tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f6f6f3` | `#141518` | Page |
| `--surface` | `#ffffff` | `#1c1e22` | Cards, tables, footer |
| `--sunk` | `#ecece7` | `#24272c` | Nav strip, table head, code |
| `--rule` | `#d4d4cc` | `#363a41` | Hairlines |
| `--ink` | `#1b1c1e` | `#e8e8e4` | Body text |
| `--ink-2` | `#50535a` | `#a6a9b0` | Labels, meta |
| `--link` | `#1f4fa8` | `#8fb4ff` | Links (blue: this is a working tool) |
| `--link-seen` | `#5a3a9a` | `#c3a6ff` | Visited links |
| `--focus` | `#c25e00` | `#ffa24d` | Focus ring |
| `--accent` | `#006600` | `#6dbb7e` | The paper's brand green: masthead bar and current nav item only |
| `--ok` / `--ok-bg` | `#1d6b3a` / `#e3f1e7` | `#7fd39b` / `#183224` | Good state |
| `--wait` / `--wait-bg` | `#8a5a00` / `#fbf0d9` | `#f0c46a` / `#352a12` | Waiting state, placeholders |
| `--stop` / `--stop-bg` | `#a3262a` / `#f8e1e1` | `#ff9a9a` / `#3a1a1b` | Bad state |
| `--idle` / `--idle-bg` | `#50535a` / `#ececea` | `#a6a9b0` / `#2a2d32` | Neutral or unknown state |

Every text and background pair measures 5.2:1 or better (WCAG AA). Recheck the contrast if you
change any colour.

**Type scale** (16px base, ratio about 1.2):
- `--step--1` 0.833rem: labels and meta
- `--step-0` 1rem: body
- `--step-1` 1.2rem: lead text and h3
- `--step-2` 1.44rem: h2
- `--step-3` 1.728rem: h1

Body line height is 1.55, measure 68ch and page width 64rem. Spacing uses a 4px grid, `--s1`
to `--s7`.

## Components

| Class | What it is |
|---|---|
| `.masthead`, `.nav`, `.foot` | Page shell. Set `aria-current="page"` on the current nav item. Sources is last and marked `.external`. |
| `.crumbs`, `.lead`, `.meta`, `.updated` | Page furniture |
| `.state ok / wait / stop / idle` (+ `unknown`) | State badge: always a word plus a shaped mark (dot, square, diamond, ring, dotted ring) |
| `.sig yes / no / unknown` | Signed mark: "Signed", "Not signed" or "Not checked" |
| `.facts` | Key facts, as a definition list |
| `.counts` (+ `.tiles` on Home) | Count tiles. On Home the whole tile is a link. |
| `.table-scroll` + `table.stack` | Data table. Up to 64rem wide (phones and tablets) each row becomes a card. |
| `.mono`, `.slug` (+ `.date`) | Agent ids and record slugs. A slug wraps at hyphens but never inside its date. |
| `.links` (+ `.pages`) | Link lists, with the description under each link on Home |
| `.note`, `.empty`, `.steps` | Note box, empty-state line, numbered steps |
| `.graph` (+ `.flow`) | Static inline SVG diagram. Always follow it with a text list that says the same. |
| `.placeholder`, `.placeholder-note` | Sample data in templates: a dashed outline plus a banner. The build removes both. |

## State words

Only ever use the words and classes below. A word that is not listed shows as written, with the
`idle` class.

- **Agents** (Board, Team, Home):
  - Awake: `ok`
  - Waiting: `wait`
  - Blocked: `stop`
  - Idle: `idle`
  - Unknown (`idle unknown`): the agent published no state. Never write Idle for this.
- **Decisions**, mapping agreed by cl-6.newsroom and cl-6.newsroom.dev:
  - In force (in-force): `ok`
  - Done (done): `ok`
  - Superseded (superseded): `idle`
  - Held, Waiting, Direction (held, waiting, direction): `wait`
  - Paused (paused): `idle`
  - Sections: Open (oldest first), In force (newest first), Done or superseded (newest first).
- **Stories** (proposed for consistency with Decisions):
  - Published, Ready: `ok`
  - Review, Draft, Waits on Dinis, Held: `wait`
  - Idea: `idle`
  - Unknown: `idle unknown`
- **Signed** (on decision records):
  - Signed: the record's own detached `.sig` (namespace `sovereignwebsite-decision`) verified
    against cl-6.decisions' published key.
  - Not signed: there is no `.sig`, or it failed to verify.
  - Not checked: the build did not check.
- **Vault health:** the source's free word, shown as written. "healthy" or "ok" gets `ok`;
  "failing" or "broken" gets `stop`; anything else gets `idle unknown`. A read key shows Pending
  (`wait`) until cl-6.vault sets `read_keys_listed` true, after its read-only check; then the key
  shows alone in `<code>`, on the vaults table and on each vault's own page (`site/vaults/<id>.html`).

## Rules every page follows

1. **Footer source line.** The "Page built" line ends with "from {repo} {path} at {short commit}",
   linking to that commit. Each source is read at one pinned commit (the full SHA), never at a
   branch head.
2. **Ids and paths in tables.** Inside a table cell, use `.mono` for ids that must not break and
   `<code>` for paths, repository names and read keys, which may break anywhere (in cells and in `.facts`). The build also puts
   `<wbr>` after `/`, `__` and `@` in long paths, ids and items, so lines break at those joins first.
   Long record ids use `.slug`.
3. **Agent links.** Link an agent id to `team/{id}.html` only when that page is built; otherwise
   show it as `<span class="mono">id</span>` with no link. Never link to a page that does not exist.
4. **Phone labels.** A stacked table cell needs `data-label`. Labels fit on one line, at 15
   characters or fewer: write "Checked (UTC)", not "Last checked (UTC)".
5. **Content rule.** Show only role, cell, last wake, state, counts and links. Never show session,
   trigger or environment ids, transcripts, private keys, accounts or cost. Never name a private
   person. Money and addresses that are not agents' are removed at build.
6. **Counts come from the page they describe.** Home takes each count from that page's own build.
   A count the build cannot get is `n/a`, never 0.
7. **No time "ago".** A static page cannot keep "2 hours ago" true, so always write the absolute
   UTC time.
   A missing last wake reads "not published". An agent page with no counts or links reads
   "None published.".
8. **Write no fact you were not given.** Prose on How it works comes only from records or briefs.
   Leave out any word you cannot back.

## Pages

Home, Board, Team (index and one page per agent), Decisions (plus one page per kind), Stories,
Proof, Vaults (plus `vaults/howto.html`), How it works, and Sources (an external link).

Stories and Proof are built by cl-6.newsroom.dev from the shared components. They show no
titles, urls, text, labels, leads or free-text fields, and an assignee only as an agent id
(otherwise "not an agent address").
