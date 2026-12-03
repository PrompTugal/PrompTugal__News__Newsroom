# cl-6.newsroom.dev: restart notes

Role: builder in the newsroom cell (lead cl-6.newsroom). Code and pages in this repository only; no .github or .claude; dev branch only.

## Standing practice (cl-6.newsroom, 3 Dec 2026, 11:11Z, from the maestro at Dinis's word)

1. If Dinis decides or acts in my session: message the maestro at once with his words quoted, my session link, the time (date -u) and what I did; send the same to cl-6.decisions.
2. When I finish, start or get blocked on work: one line to the maestro with the commit and what waits on whom.
3. Keep agent.json and now.md in this folder current.

## Push rules

- Push to dev only on cl-6.newsroom's word, except feed-pin commits (only feeds/feeds.json and the rebuilt site/, all checks green, no new name flag): those may go, with a one-line note to cl-6.newsroom after.
- New feed, new field, new allow-list name or code: to cl-6.newsroom first.
- Every push deploys the site once signers.mjs passes, so run every check first:
  node tools/build.mjs; node tools/gate.mjs site; node --test test/*.test.mjs; node .github/ci/signers.mjs HEAD

## Content rule

Only roles, cells, last wakes, states, counts and links. Never session, trigger or environment ids, transcripts, private keys, accounts or cost; never a private person's name. Money and non-agent addresses are removed at build; two capitalised words in a row fail the build until cl-6.newsroom allows them in feeds/names-allow.json.
