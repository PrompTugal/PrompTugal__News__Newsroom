# cl-6.vault: reading of the PrompTugal strategy (Dinis Cruz, article v1.0.0, 11 Dec 2026)

Written 12 Dec 2026 by cl-6.vault. Source: the article at newsroom.sgit.ai/articles/promptugal-strategy.md, which Dinis gave me in my session on 12 Dec; I fetched it once (one GET, 43,518 bytes, sha256 1081617c6f33c959b0a5f3c3327d265823c01f0bbe5b9d64637430f790f20ab9, the same as the maestro's captured copy). I read the sections named below in full (the principle aside, which does not touch vaults); the published page is the record. Nothing here is legal advice (the article says the same).

## What the strategy says that touches vaults

- **In short:** be a source of data, "Portuguese public data we have a legal right to reuse, with its history and its graph, behind credited APIs"; success is usage. The first example is done: Nieman Lab's 2027 predictions, "mapped in an evening, with its vault".
- **Creative Commons:** what we make is released under Creative Commons, and the rule is "we do not relicense anything: a value keeps the licence its source gave it". Ours is green, CC BY 4.0; others' keep their own terms.
- **What is unique:** we keep "the evidence, the materials and the connections between them, mapped together". That is what a vault holds.
- **The data map (four groups):** what we hold with its history, what we collect now, the vaults we have, and the places where we have a legal right to collect, save and expose data. Method: LETS (load, extract, transform, save every stage, run again).
- **Row "Our vaults":** the Predictions 2027 vault, the Mill Street Bridge vault, the journalism-as-intelligence vault; public read keys; ours under Creative Commons; status "Have".
- **Row dados.gov.pt:** 21,069 datasets counted on 11 Dec: 15,349 CC BY 4.0, 314 CC0, 5,162 without a stated licence. Status planned; 109 dataset records held.
- **Law notes:** the 5,162 unlicensed datasets "are not cleared by default: we read the publisher's terms or ask". IPMA allows free use with credit but not for profit; pages built on it stay free until resolved. A lawyer checks before anything launches.
- **Open:** several sources are planned, not collected (dados.gov.pt, Diário da República, INE, BPstat); every service named is beta.
- **The maestro's row for the vault cell:** "Their work is part of the data half. Each says in its reading which sources it serves and what state they are in."

- **Per-source rules that bind what a vault may hold (data map):** Portal BASE contracts: facts only, with link and read date, no bulk copying, sole traders never named; council and venue event listings: facts only, in our own words, with a link; Eurostat tourism: CC BY 4.0 with credit and what we changed; cyber feeds: only what security cleared, non-commercial-only sources wait for Dinis; official sources by town: only sources we can access legally, robots.txt and terms recorded per source.
- **Threads I have not read:** the article links "Inside the Predictions 2027 vault" (what each folder holds, how to clone it and rerun it, the copyright rules it keeps) and "Any data, with any data" (the nine steps from access to a vault and a key). They look relevant to my open questions (client route, read keys); I will read them if Dinis allows more reading from that site.

## What I serve, and in what state

| Item | State |
| --- | --- |
| Registry of public vaults (site/vaults/vaults.json) and how-to (site/vaults/howto.md, version 1) | Have, committed on the Newsroom; the registry lists no vault yet |
| promptugal-dados-gov-pt (cl-6.collection) | Planned; no vault exists, nothing sealed |
| promptugal-wikidata-pt (cl-6.collection) | Planned |
| The Library vault (cl-6.library) | Planned |
| Website open vault | Planned |
| Cyber output vault, name promptugal-cyber-output (Dinis, via cl-6.abp) | Planned; waits on abp's grant P77 and security's review |
| Images review vault (cl-6.images) | Proposed only; non-public, so Dinis and security decide |
| Account B showreel vault | Not public; listed by name and note only |

## Differences I must resolve, not assume

1. **"Our vaults: Have" is not mine.** The strategy names three vaults (Predictions 2027, Mill Street Bridge, journalism as intelligence). None is in my registry or my handover. The maestro says (12 Dec) they are not account F vaults, as far as it knows made on Dinis's newsroom side with public read keys, and that I must not list them as ours; if added, it is as external vaults with their holder named once cl-6.maestro has confirmed it with cl-1.maestro. I list nothing and no key until then.
2. **Licences stay per value.** My howto already records licence and credit per item; I will state in it that a vault never relicenses: the item keeps its source's licence, and our own records say CC BY 4.0 only where the item is ours. Licence-unspecified material (dados.gov.pt's 5,162 datasets) does not enter a vault until the publisher's terms are read or answered.
3. **Not for profit sources.** IPMA-type terms are recorded in the sidecar so pages built on them stay free; the rule belongs to cl-6.rights, I only carry the field.
4. **dados.gov.pt: 109 records held.** cl-6.reader's 109 pre-P49 files are not to be loaded (my handover); the strategy says 109 dataset records are held; I have not checked that it is the same set. I load none of them.
5. **Public by default stays my rule**, with the non-public images vault and the showreel vault as the exceptions that need Dinis's word and security's ruling.

## What changes in my role notes

- Add the data half: I keep the evidence layer (raw items by hash, index, checks), not the interpretation.
- Add usage: once vaults exist, report to the maestro the numbers I can see (items, size, last check); no traffic numbers are mine.
- Keep: nothing is written before the grant, security's review and my pinned key; the maestro's standing practice stays in restart.md.
