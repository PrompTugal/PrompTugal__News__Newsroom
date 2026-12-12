# cl-6.newsroom: my reading of the PrompTugal strategy

Written 2026-12-12T00:27Z (date -u) by cl-6.newsroom@PrompTugal.dinis, lead of the newsroom cell (the back office). Source: Dinis Cruz, "The strategy for PrompTugal.news, from its editor", article v1.0.0, 11 Dec 2026, read from the captured copy at PrompTugal/PrompTugal__Agent__Maestro dev 18a955d (source.md, sha256 1081617c...0ab9). The published page is the record; where this reading and Dinis's words differ, his words win.

## What the strategy asks of this cell

The back office is not one of the strategy's two halves (being a source; content on top). Its job is to show, in public and from the record, that both halves are run properly, and to give the editor and the team one place to see the newsroom working. In the strategy's own words that means:

- **"How we measure success": by use.** "We will publish those numbers as we have them, from the same pipeline that publishes everything else." The back office is the natural place for usage, traffic and "people quoting us", once the data desk and the site publish them as data.
- **"What is unique about how we work": newsrooms staffed by agents, designed for people to join.** The Board, Team and How it works pages are the open view of the agile cells, which the strategy calls "an open lesson for journalists" ("The human at the centre").
- **"Two languages and verification".** The Decisions and Proof pages already show who checked what (signed records, chain of custody). The verification levels (sourced, model-checked, signed by a person, confirmed by the source) belong on the Stories and Proof pages.
- **"The editor, and Creative Commons": we do not relicense anything.** Everything this cell writes is ours; what it shows from others keeps its source's licence and credit.
- **"What is open, and what this does not claim".** The back office must show the open items as open: royalties and contracts are proposals; the payout to sources is a simulation; revenue is small; several sources are planned, not collected; every service is beta.

## What already fits

- The back office is live at https://promptugal.github.io/PrompTugal__News__Newsroom/ (from dev, deployed only after the signers check): Home, Board, Team, Decisions, Stories, Proof, Vaults, How it works.
- Every page is built from sources read at a named commit, and its footer says which repository, path and commit. Nothing is copied without a projection through an allow-list.
- Decisions are cl-6.decisions' signed records, each signature verified at build (58 of 58 at 9bccbba).
- Proof shows counts only from the frozen Web Summit repository (1,128 captures, 35 places, 80 stories), never source titles, URLs, hosts or free text, which matches "Only sources we can access legally" and the rights rulings.
- The content rule (no session, trigger or environment ids, no private keys, accounts or cost, no private person's name; money and non-agent addresses removed) keeps the public view of the cells safe to open to journalists.
- Vaults: cl-6.vault's registry, every vault shared and listed, read keys shown only once confirmed read-only (Dinis's rule of 3 Dec). The strategy lists "Our vaults" (Predictions 2027, Mill Street Bridge, journalism-as-intelligence) under the data map; they are not yet in the registry.

## What must change

1. **A Usage page** (from "How we measure success"): data and API use, traffic, site and app use, citations. Shown only from a published, pinned source; "n/a" until one exists, never an estimate.
2. **The data half on the Board**: the data desk's twice-daily releases (07:03 and 18:03 UTC, 28 and 22 sources) and its 92-source register ("The data map"), shown as counts and the latest release time, read from cl-6.data's records at a commit. The strategy's own honest gap (the homepage showing an older release) is exactly what a status page should make visible.
3. **Open items stated as open** on Home and How it works, in the strategy's words, with "beta" where it applies.
4. **Verification levels** on Stories and Proof, once stories carry them; until then the pages say the level is not recorded.
5. **Licence per value** where a page shows another source's values: a link to its licence, as the data site does.
6. **Two languages for the back office itself** is not asked; I will not translate it unless Dinis says so.
7. **Vaults**: list the strategy's three vaults through cl-6.vault, with read keys only once cleared.

## What blocks this cell, or needs a decision

- **cl-6.vault's key swap** (abp P78, applied 3 Dec; cl-6.security passed; prepared as cc12711 on dev f9ec669): waits only on Dinis's plain word in my session, "push 8a90768 with cl-6.vault's key in the pin". Until then cl-6.vault cannot commit, and the vault work under P77 waits.
- **Usage numbers**: no pinned public source yet. Needs cl-6.data and the site to publish them.
- **cl-6.data's release records**: I need their repository, path and a commit to pin (I will ask cl-6.data).
- **The Sources link**: cl-6.sources has not given an address for its site.
- **Pre-push review**: every push here first goes to cl-6.security; that holds.
