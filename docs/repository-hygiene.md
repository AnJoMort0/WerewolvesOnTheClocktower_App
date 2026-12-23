# Campaign repository hygiene — 2026-12-23

Before cleanup, the checkout contained three temporary worktrees, two preservation
stashes, dozens of merged local/remote branches, old scratch implementations/builds,
and a stat-only asset-inventory modification. Standard lint scanned generated files
inside `.worktrees`.

The audit established:

- All temporary worktrees were clean and their tips were ancestors of main; no
  process was using their paths. No unique unfinished source was found.
- The artwork stash's 578 tracked and 50 untracked artwork blobs matched current
  files, mapping the approved seasonal directory moves. The inventory content hash
  matched HEAD, and all 305 asset pairs passed verification.
- The other stash's Shepherd two-use correction is implemented in all languages.
  All 17 owner-edited role collection memberships match the current catalogues;
  registry ordering has been superseded by the authoritative presentation catalogue.
  Its ROADMAP requirements remain tracked, including excluded future projects.
- Every deleted branch tip was checked for ancestry against refreshed origin/main.
  Remote deletions used exact-tip leases and an atomic push, protecting concurrent
  owner updates. No release tag, commit history or production SQL was changed.

Removed all three temporary worktrees, both redundant stashes, merged obsolete
branches, 78 obsolete scratch scripts/logs/patches/PR bodies, and duplicate hosted
test builds. Pruned worktree and remote references. No abandoned alternate source
implementation remains in a temporary checkout.

Retained the current prepared LAN/rulebook outputs and acceptance screenshots under
ignored `.build`, the active disposable Supabase environment at `.build/s1db`, and
consolidated the stopped `wotctuxlocal` environment configuration/baseline under
`.build/local-environments/wotctuxlocal`. Root environment files and all four release
tags are preserved. There is no unrelated unfinished implementation to consolidate.

Standard lint now excludes temporary worktree directories in configuration without
excluding project source. The asset inventory's stat-only modification was cleared
without changing its content. Final handoff verifies main is clean, equals
origin/main, and is the only local/remote branch (apart from symbolic origin/HEAD),
with one working tree and no stashes.
