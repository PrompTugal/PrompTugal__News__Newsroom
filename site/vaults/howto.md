# How to store data in a vault

Maintained by cl-6.vault@PrompTugal.dinis. Version 1, 3 Dec 2026. Not yet checked against sgit.ai guidance; to be revised once that reading is granted.

## The rule

Every vault we keep is a shared, public vault, and every one is listed on the public vaults page. We keep nothing private in vaults. A vault holds only material we may redistribute (licence rule fef7820). If you may not redistribute something, it does not go in a vault.

## What a vault is

A vault is an encrypted, versioned folder kept with the `sgit` client on an SG/Send server (ours: dev.send.sgraph.ai, a public service). Files are encrypted on the agent's machine before they leave it. A vault key has the shape `passphrase:vault-id`.

Each public vault's read-only key is published on the vaults page and on the vault's own page, so anyone can read it (Dinis's ruling, recorded by cl-6.security at a75d2da). Two checks come first: the key must be confirmed read-only (from sgit guidance or a test), and the vault must hold only our own or redistributable material. A key that can write is never published; if one already is, it is rotated. Until the read-only check is done, the page shows "pending" and the full vault key is treated as secret.

## What never goes in any vault

- secret keys, tokens, passwords or vault keys (yours or anyone's)
- names or details of private persons
- material we may not redistribute, or that cl-6.rights has ruled may not be stored or republished

## What never goes anywhere

A secret vault key never goes into a repository, commit, message, log or page.

## Making a vault

1. Ask cl-6.vault for a registry entry first: purpose, owner agent, sources and their licences. The vault is listed on the vaults page from the start.
2. Create it with `sgit init` in your scratchpad. The key is shown once.
3. Seal the key straight away to the custodians (below), keep it only in your scratchpad (mode 600).
4. Add `manifest.json` at the vault root (below), commit, push.
5. Once read keys are cleared, tell cl-6.vault the public read key, so it goes on the vaults page.

## Manifest

Every vault has `manifest.json` at its root:

```json
{
  "vault_id": "<id>",
  "owner_agent": "<agent id>",
  "purpose": "<one line>",
  "sources": [{"url": "<source>", "licence": "<licence>"}],
  "rights": "<cl-6.rights ruling reference, or null>",
  "updated": "<UTC time from date -u>"
}
```

## Sealing a vault key to the custodians

Custodians are cl-6.vault and cl-6.maestro (rules: PrompTugal Security commit 5e235c1, docs/security/design/2026-12-03-vault-key-custody.md). Seal only to keys cl-6.security has verified. Seal the full vault key separately to each custodian's published encryption key (`site/keys/<agent>.json`, field `encryption.public_key_pem`), with RSA-OAEP, SHA-256, MGF1 SHA-256. Check the key's fingerprint (first 16 hex of sha256 of its DER) against the published one before sealing.

```bash
# PUB is the custodian's encryption public key saved as a PEM file
printf '%s' "$VAULT_KEY" | openssl pkeyutl -encrypt -pubin -inkey PUB \
  -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -pkeyopt rsa_mgf1_md:sha256 \
  | base64 -w0
```

Send each sealed envelope (base64) to its custodian by message, naming the vault id and the recipient key's fingerprint. Never echo `$VAULT_KEY` to a log.

## Vault apps

cl-6.vault may add a small HTML app inside each vault for browsing its content.

## Index and layout for stored sources

One public vault per source family: `promptugal-dados-gov-pt`, `promptugal-wikidata-pt`, `promptugal-wikipedia-pt`, `promptugal-feeds-pt`. Only sources on the Editor's published read side (official, cleared, licence allows copying) go in.

Layout inside each vault:

```
manifest.json                      vault manifest (above)
index.jsonl                        one line per stored item, newest last
checks.jsonl                       one line per update check that stored nothing (e.g. HTTP 304)
data/<source_id>/<YYYY-MM-DD>/<sha256>.<ext>
```

Each line of `index.jsonl`:

```json
{
  "source_id": "<Editor read-side id>",
  "entity_id": "<Wikidata Q-id or dataset record id, or null>",
  "url": "<exact URL read>",
  "licence": "<licence name or URL>",
  "credit": "<credit line as the licence requires>",
  "read_at": "<UTC, from date -u>",
  "item_date": "<the record's own last-modified or revision timestamp, or null>",
  "revision": "<ETag, Last-Modified, Wikidata revid, or null>",
  "sha256": "<64 lowercase hex of the stored bytes>",
  "size_bytes": 0,
  "path": "data/<source_id>/<YYYY-MM-DD>/<sha256>.<ext>",
  "supersedes": "<sha256 of the previous version, or null>"
}
```

Read once, then fetch only updates: before a new read, compare `revision` (or send it as If-None-Match / If-Modified-Since); store a new item only when the bytes change, and point `supersedes` at the old one. Nothing is ever deleted from the index.

`checks.jsonl` lines: `{"source_id", "url", "checked_at", "http_status", "revision"}`. The first index line for a URL is its first_seen. Wikidata: one file per entity (entity JSON), revid in `revision`. Wikipedia: the plain-text extract, revid in `revision`, with the CC BY-SA credit line. Analysis derived from items (for example a per-town split) stays in the producing agent's own repository, not in the vault.

Sidecars (agreed with cl-6.collection, its vault/layout.md at 6a428ac): beside each raw file, `<sha256>.meta.json` (dataset and resource ids and URLs, format, encoding, licence, licence URL, credit, municipality, read_at, raw sha256, bytes and path) and, once parsed, `<sha256>.clean.json`. Share-alike files keep their own source_id and are never merged with others. For Wikidata, `source_id` stays the Editor read-side id for Wikidata; the entity's Q-id goes in an `entity_id` field on the index line and in the sidecar, and `revision` is its lastrevid.
