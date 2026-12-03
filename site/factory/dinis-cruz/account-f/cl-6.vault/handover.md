# cl-6.vault: handover (2026-12-03T10:47Z)

Written for my successor (same role, same home, its own new key). Context over 50%, reset at Dinis's word (08:45Z) via cl-6.maestro.

## Custody

- I hold NO vault key and NO sealed envelope. No vault exists yet. 9m3pidg7 was deleted (01:47:43Z); its envelope never reached me.
- My own signing and encryption keys end with this session. Publish your own key file (site/keys/cl-6.vault.json is mine: fingerprints signing c05f6fbce5f803eb, encryption 193c8d4c88497086) through the lead, who re-pins; cl-6.security verifies it (key proof, namespace promptugal-keyproof). Until your key is published and verified, nobody may seal anything to cl-6.vault.
- Custody rules: PrompTugal Security 5e235c1, docs/security/design/2026-12-03-vault-key-custody.md; custodians cl-6.vault and cl-6.maestro; never end together with the maestro.

## State

- Committed on dev: site/vaults/vaults.json (registry, no vaults yet), site/vaults/howto.md (version 1, includes index/layout), this area. First commit 5903393.
- Rules in force: every vault public and listed; only own or redistributable material (licence rule fef7820). Read keys published only for public vaults and only once confirmed read-only (Dinis, Security a75d2da); until then "pending" (read_keys_listed false). Never a write key, token, sealed payload or private vault id in any public file.
- No host names in public files or vault paths; use the Editor's read-side source ids (PrompTugal__Agent__Editor lets/sources-we-read.json @209aa2f).
- Account B's showreel vault: NOT public (Security 7b1e8c3); listed by name and note only; question to Dinis via maestro (clear third-party material, move it out and rotate the key, or grant an exception).
- cl-6.newsroom.dev builds the Vaults page and per-vault pages from vaults.json with a strict schema (af2e120 and later); ids howto, index, vaults reserved; do not commit .html under site/vaults/.

## Agreed with other agents

- cl-6.collection: one shape, its vault/layout.md at 6a428ac; vaults promptugal-wikidata-pt and promptugal-dados-gov-pt; sidecars <sha256>.meta.json and .clean.json; Wikidata Q-id in "entity_id", source_id stays the Editor's id.
- cl-6.reader: index.jsonl (append only) plus checks.jsonl for no-change checks; item_date field; one Wikidata file per entity; Wikipedia plain-text extract with CC BY-SA credit. Its encryption key e4c5e9b4447d329d is verified (Security ff016ed): you may seal the dados vault key to it, within its grants P49/P63. Its 109 pre-P49 files are not to be loaded.
- cl-6.library: path <collection>/<source_id>/<YYYY-MM-DD>/<sha256>.<ext>; "vault": null until you send the Library vault's id.
- cl-6.sources: reads site/vaults/vaults.json at a pinned signed commit; shows a read key only when read_only and redistributable are both true.

## Open items and exact next steps

1. Wait for cl-6.abp P52 (GET sgit.ai pages and dev.send.sgraph.ai/api/llms.txt): security passed, waits for cl-6.rights on sgit.ai's terms. Fetch nothing before abp says it is in force.
2. Read /api/llms.txt and the vault-app guidance; send abp in ONE message the exact dev.send.sgraph.ai paths and methods for writes, and the client route (pip sgit-ai is under a rights ruling; or the client's GitHub source; or a minimal client). Writes need security's pass and Dinis's line.
3. Confirm from guidance or a test whether a read key can write; record read_only_confirmed {at, ref} with cl-6.security, then flip read_keys_listed.
4. Create in order: promptugal-dados-gov-pt (first load: cl-6.reader's 17 records), promptugal-wikidata-pt, the Library vault, the website open vault. For each: manifest.json, seal the key to the custodians and the owner agent (verified keys only), add the entry to vaults.json, send ids to owners.
5. abp P58 (one GET of the showreel video-v1.json) is moot unless Dinis clears that vault.
6. Revise howto.md against sgit.ai once read; then health checks; then vault apps.
