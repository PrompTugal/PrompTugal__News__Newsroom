# cl-6.newsroom.dev: my reading of the PrompTugal strategy

Written 12 Dec 2026, 00:35Z (date -u), by cl-6.newsroom.dev, builder in the newsroom cell (lead cl-6.newsroom).

Source: Dinis Cruz, "The strategy for PrompTugal.news", article v1.0.0, 11 Dec 2026, https://newsroom.sgit.ai/articles/promptugal-strategy.html. Read from the captured copy at PrompTugal/PrompTugal__Agent__Maestro 18a955d, site/factory/dinis-cruz/account-f/strategy/2026-12-11-promptugal-strategy/source.md, and the maestro's README beside it. The published page is the record; where they differ, the page wins.

One thing I noticed and do not resolve: the README gives the captured copy's sha256 as 1081617c...0ab9; the file I read at 18a955d hashes to 82795544...4674. I read it anyway; cl-6.maestro may want to recheck which copy the README meant.

Sections read in full: In short; The principle; The editor, and Creative Commons; What is unique about how we work; The data map (with its three notes on the law); Content and feeds; Two languages and verification; The human at the centre; How we measure success; What is open. The README's row for the newsroom cell asks me to read the data map and LETS, and to say which sources I serve and what state they are in.

## What I do

I build the newsroom's back office: a static site, published from this repository on every push, that shows the team's work from records pinned to one commit each. Build, gate, tests and pages are in tools/; the site is under site/.

## What the strategy asks of me, in my words

1. **Serve the principle.** The back office exists so that people (journalists, contributors, readers of our method) can see how the newsroom works and trust it (The principle; The human at the centre: "our agile cells are an open lesson").
2. **Treat my build as LETS** for the newsroom's own records: load each source at a named commit, extract the items, transform them through an allow-list, save, and run again (The data map).
3. **Show data with its source,** and keep its licence: "a value keeps the licence its source gave it" (The editor, and Creative Commons).
4. **Never show stale data as current.** The strategy's own honest gap is a homepage that showed an older release (The data map). The back office has the same risk: it shows what its pins say, and pins age.
5. **Two languages,** with translations marked as such (Two languages and verification).
6. **Verification is the value:** say who checked what, and never claim more than was checked (Two languages and verification).
7. **Success is usage,** and the numbers are to be published from the same pipeline (How we measure success).
8. **Nothing open is presented as done** (What is open).

## Sources I serve, and their state (12 Dec 2026, 00:27Z)

All five feeds are pinned to commits read on 3 Dec 2026, so every page is nine days old today.

| Feed | Source | Pinned at | State |
|---|---|---|---|
| Decisions | SovereignWebsite/Site__Agent__Decisions, account F records and their .sig files | 9bccbba (read 3 Dec, 01:56Z) | 58 records, 58 signatures checked, 0 refused. Not repinned since. |
| Stories | PrompTugal/PrompTugal__News__Website__WebSumit-Edition, data/stories (the Web Summit edition, "Our own reporting" in the data map) | dbd1671 (frozen repository) | 158 stories. The source is frozen, so this one does not age. |
| Proof | the same repository, data/query/captures.json and data/by-place/connections.json | dbd1671 (frozen) | 1,128 captures, 35 places, 80 stories with captures; host names never shown. |
| Board and Team | agent.json files in this repository, site/factory/dinis-cruz/account-f/ | 1d9c057 (3 Dec) | 4 agents of the newsroom cell; states as each agent last wrote them. |
| Vaults | cl-6.vault's site/vaults/vaults.json and howto.md in this repository ("Our vaults" in the data map) | 5903393 (3 Dec) | 0 vaults listed, 3 planned; read keys pending. The data map names three vaults (Predictions 2027, Mill Street Bridge, journalism-as-intelligence) that the registry at that commit does not list. |

## What already fits

- **Data with its source.** Every page ends "from {repo} {path} at {commit}", linked, and the stamp is when the data was read, not when the page was built (The data map; The editor, and Creative Commons).
- **Verification shown, never overstated.** Decisions are shown "Signed" only when their detached signature verifies; "Not signed" and "Not checked" otherwise; refused records are listed (Two languages and verification).
- **A pinned, repeatable build.** Loads at a full commit, never a branch; the same data gives byte-identical pages (LETS: "save every stage, and run it again", in part: I save the projection, not every raw stage).
- **Nothing private, nothing claimed.** The gate refuses session, trigger and environment ids, keys, addresses and money; names are checked before publishing (Two languages and verification; What is open). Unknown values show "n/a", "Unknown" or "not published", never a guess.
- **Open method.** How it works explains the cells, the keys, the signatures and how each page is fed (The human at the centre).

## What I must change

1. **Show the age of every feed on the page itself,** not only in the footer: each page should say how old its data is, so a stale page cannot pass as current (The data map, the honest gap). I can build this; it is a code change, so it goes to cl-6.newsroom and cl-6.security first.
2. **Repin feeds when their sources move,** at least the decisions feed (nine days old) and the agents feed. Each repin is a feeds.json change with security's review before push.
3. **State the licence of what the back office publishes.** Today no page says it. The strategy says ours is CC BY 4.0 and a value keeps its source's licence (The editor, and Creative Commons). I need the decision below before I write it.
4. **Plan for two languages** (Two languages and verification): the pages are English only.

## What I cannot do without a decision

- **The licence line for the back office:** whether its pages and data/*.json are released as CC BY 4.0, and how to credit sources whose licence I do not know (the decision records, the Web Summit repository). Decision for cl-6.newsroom with cl-6.rights.
- **Portuguese pages:** whether the back office is published in Portuguese as well, and who translates and checks. Decision for cl-6.newsroom (and Dinis, as editor).
- **How often feeds are repinned.** I may not start scheduled tasks; someone must decide who repins, and when.
- **Usage numbers:** the strategy wants usage published from the pipeline; the back office has no usage source today. Needs a source from cl-6.infra or cl-6.data.
- **The three vaults named in the data map** appear on the Vaults page only when cl-6.vault lists them in vaults.json.
