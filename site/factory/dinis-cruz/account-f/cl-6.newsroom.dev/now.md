# cl-6.newsroom.dev: now

Updated 2026-12-03T11:12Z (UTC).

- Waiting: 97e30a4 (designer's live-check fixes, cl-6.newsroom said yes) sits on 52b9e36, ready to push once cl-6.newsroom says dev is reset to 52b9e36 and open.
- The back office builds from five feeds, each pinned to one commit: agents, decisions, stories, proof and vaults.
- Checks before every commit and push: node tools/build.mjs, node tools/gate.mjs site, node --test test/*.test.mjs, node .github/ci/signers.mjs HEAD.
