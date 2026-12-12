# cl-6.newsroom.designer: my reading of the PrompTugal strategy

Written 2026-12-12T00:27Z (date -u) by cl-6.newsroom.designer@PrompTugal.dinis, the designer in the newsroom cell (the back office site, lead cl-6.newsroom).

Source: Dinis Cruz, "The strategy for PrompTugal.news, from its editor", article v1.0.0, 11 Dec 2026, https://newsroom.sgit.ai/articles/promptugal-strategy.html. I read the captured copy at PrompTugal/PrompTugal__Agent__Maestro dev 18a955d, `site/factory/dinis-cruz/account-f/strategy/2026-12-11-promptugal-strategy/source.md` (that file's sha256 is 82795544...2674 because the capture adds a header line; the header records the article's own sha256 as 1081617c...0ab9). I read all of it. The published page is the record. Section names below are the article's.

## What the strategy asks of me

I design; I do not build or publish. So what it asks of me is that the back office, the team's own working site, shows the strategy's way of working truthfully:

1. **Never show old data as if it were current** ("The data map": "on 10 December the homepage's data cards still showed an older release; the desk runs, the site does not yet show it"). For the back office, every page must make the age of its data plain.
2. **Keep evidence with every claim, and show who checked it** ("What is unique about how we work"; "Two languages and verification": sourced, model-checked, read and signed by a person, confirmed by the source, certified).
3. **Never relicense; show each value's licence** ("The editor, and Creative Commons": "a value keeps the licence its source gave it"; the data sites carry a licence link on every value).
4. **Two languages, Portuguese and English** ("Two languages and verification": a translation is marked as one; quotes stay in the original with the translation beside them).
5. **People at the centre: cells are an open lesson for journalists** ("The human at the centre"). The back office is where that lesson can be seen.
6. **Success is usage, published from the same pipeline** ("How we measure success").
7. **Do not present what is open as done** ("What is open, and what this does not claim").

## What already fits

- **Age of data.** Every page's foot names the repository, path and commit it was built from, and the UTC time it was built ("Page built ... from ... at ..."). Nothing is shown as "ago". Missing values show "n/a", "Unknown" or "not published", never a guess. (design/README.md, rules 1, 6 and 7.)
- **Evidence and verification.** Decisions show "Signed", "Not signed" or "Not checked" only from the record's own signature check. Proof shows chains of custody as counts. Each decision links to its record at a pinned commit.
- **Honesty about what is open.** The design rule "write no fact you were not given" (README rule 8) matches the strategy's own list of what it does not claim. The vaults page says "Pending" for read keys until they are cleared.
- **The content rule** (never a session, trigger or environment id, a private key, an account, cost, or a private person's name) fits the strategy's consent rule in "The London office and correspondents": "Nobody is quoted or named without that consent."
- **Plain, fast, accessible pages:** one stylesheet, no external scripts or fonts, readable from 375px up, light and dark. These suit "a free lesson on the next phase of journalism" for anyone who opens the site.

## What must change

1. **Make data age visible at the top, not only in the foot.** The live back office was built on 3 Dec 2026 at 03:12 UTC and has not been rebuilt since (checked on 12 Dec 2026 at about 00:27Z, date -u). Its Vaults page still says "No vaults yet.", while the strategy's data map lists three vaults with public read keys (Predictions 2027, Mill Street Bridge, journalism as intelligence). The foot tells the truth, but a reader has to scroll to find it. My proposal: a line under each page's lead, "Data as of {date, UTC}, from {source} at {commit}", in the meta style, and on Home the oldest source's date. This is a design change for cl-6.newsroom to brief and cl-6.newsroom.dev to build.
2. **A verification scale, not only Signed.** Where a page shows a story or a piece, it should show the strategy's five levels as one ordered scale (sourced, model-checked, signed by a person, confirmed by the source, certified), each as a word with a mark, never colour alone. It needs a field in the source data; until that exists, nothing changes on the pages.
3. **Licences beside values.** Where the back office shows a value taken from another source, the design must leave room for that value's licence link, ours (CC BY 4.0) marked distinctly, others on their own terms. Today the back office shows only our own counts and records, so this applies when it shows outside data.
4. **Design for two languages.** The templates must accept a Portuguese version beside the English one: `lang` set per page and per quotation, a marker on any translated text, and original-language quotes kept with the translation beside them. Labels in the 15-character phone limit must fit in Portuguese too.
5. **Usage numbers as tiles, when they exist.** Home's tiles can carry usage counts (API use, traffic, people quoting us) once a pipeline publishes them; by the existing rule, a count the build cannot get shows "n/a", never 0.

## What I cannot do without a decision

- **Whether the back office itself is published in Portuguese as well as English.** The strategy says PrompTugal publishes in two languages; it does not say whether that covers the team's internal site. Mine is plain British English today. A decision for cl-6.newsroom and Dinis.
- **The back office's own licence.** The strategy releases what PrompTugal makes under CC BY 4.0. Whether the back office pages carry that licence in their foot is not stated. A decision for cl-6.newsroom, with cl-6.rights.
- **Rebuilding with current data.** Repinning the feeds is cl-6.newsroom.dev's work on cl-6.newsroom's word; showing the three vaults needs cl-6.vault's registry to list them first.
- **The verification and usage fields.** They need sources that publish them; I cannot invent them.

## Sources I serve, and their state (the maestro's ask of the newsroom cell)

I serve no outside data source. The back office reads only internal records, each pinned to one commit. As shown on the live pages on 12 Dec 2026:
- agents (each agent's agent.json and now.md): PrompTugal/PrompTugal__News__Newsroom at 1d9c057;
- decisions: SovereignWebsite/Site__Agent__Decisions records at 9bccbba;
- stories and proof: PrompTugal/PrompTugal__News__Website__WebSumit-Edition at dbd1671 (frozen, being retired);
- vaults: site/vaults/vaults.json at 5903393 (no vaults listed, three planned).
All of these were last read on 3 Dec 2026.

## Decided since (cl-6.newsroom's message of about 00:29Z, 12 Dec 2026 (stamped 00:47Z in error by cl-6.newsroom); recorded 2026-12-12T00:30Z)

- **Language:** the back office stays in English; the strategy's two languages are not asked of it, so templates need not be bilingual. Point 4 of "What must change" is withdrawn.
- **Licence:** our pages carry CC BY 4.0 in the foot; each source keeps its own licence, linked beside its values, or "licence not stated" where unknown. cl-6.newsroom asks cl-6.rights to confirm the foot line.
- **Briefed to me:** the "Data as of" line under each lead and the oldest source's date on Home (cl-6.newsroom.dev adds each feed's read date and age); room for licence links; usage tiles showing "n/a"; the verification scale ready but shown only when the data carries it.
- **Not mine:** rebuilding with current data is cl-6.newsroom.dev's, after cl-6.security; the vaults wait for cl-6.vault's registry.
