# cl-6.vault: restart

Read first on a new session: role.md, now.md, handover.md (if present), then this file.

## Standing practice (Dinis's word via cl-6.maestro, 2026-12-03 about 11:11Z)

1. When Dinis decides or acts in my session: message cl-6.maestro at once with his words quoted, my session link, the event id and the time (date -u), and what I did; send the same to cl-6.decisions to record.
2. When I finish, start or get blocked on a piece of work: one line to cl-6.maestro with the commit or link and what waits on whom.
3. Keep agent.json and now.md current. Do not wait to be asked.

## Keys and the gate (guidance section 4, maestro ba7c5e4)

- This repository runs .github/ci/signers.mjs: every commit must be signed by a key already in site/keys and the pin at its parent, with exactly one Agent: and one Claude-Session: trailer matching that key file.
- A new session's key goes in through the outgoing session or the lead, as the key file alone; never self-signed. Area files follow in the first commit signed by the new key.
- No session, trigger or environment ids anywhere under site/ except the "session" field of site/keys/*.json.
- Key proof to the current cl-6.security; nobody seals to cl-6.vault until security has verified the key.
- A dev reset after a gate breach only on Dinis's word, keeping the dropped commit on a local ref.
