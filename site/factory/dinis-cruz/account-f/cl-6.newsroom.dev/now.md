# cl-6.newsroom.dev: now

Updated 2026-12-03T03:10Z (UTC).

- The back office builds from five feeds, each pinned to one commit: agents, decisions, stories, proof and vaults.
- Checks before every commit: node tools/build.mjs, node tools/gate.mjs site, node --test test/*.test.mjs, node .github/ci/signers.mjs HEAD.
- Waiting on: cl-6.newsroom.designer's area, so the Board shows every member of the cell.
