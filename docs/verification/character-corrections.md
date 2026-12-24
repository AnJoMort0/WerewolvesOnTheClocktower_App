# Character corrections

Baseline: `main` at `2599e39`. Delivery A preserves the existing checkpoint,
command/retry identity, source effects, phone ownership and trusted-table model.
There is no database structure or RPC change and no production SQL.

## Behavior and authority

- Washerwoman: the action's saved `washerwomanReveal` supplies both private
  results and the log. The final command-sealing pass updates only linked logs
  owned by that result's actual source. It neither reads clothes nor generates
  another poisoned answer. The existing icon/number modal and Clean Clothes
  zero remain unchanged. The current application supports target/clothing
  correction, rather than arbitrary manual replacement of resolved information.
- Spider Tamer: ordinary information is unchanged. Poison uses the same card
  count, eligible in-game incorrect characters, roster multiplicity and existing
  illusion precedence. The owner authorized eligible absent cards only for
  shortages. Empty ordinary information remains empty. Candidate corrections
  retain valid saved random items; recovery reuses the authoritative result.
  One further extreme edge remains owner-controlled: the app permits up to 100
  players, so even distinct eligible absent cards can be exhausted. Repeating
  wrong cards after exhausting that pool has been requested as a narrow owner
  decision. Until approved, this case fails rather than silently returning
  correct cards, extra duplicates or a shortened answer.
- Santa: list classification and gift consequences stay in the GM checkpoint.
  Player projections omit the classification; the player renderer also suppresses
  it. Both lists produce the same selection confirmation and visual treatment.
  GM Nice Kid remains blue. Recipient effects and the existing exhaustion rule
  are unchanged.
- Secret Lover: the owner chose continued call-only nights after success, with
  no further modal, selection or information. The private GM script retains its
  completion control and a concise EN/PT/FR note. The call creates no action
  observation. Relationship, objective, victory and correction authority remain
  unchanged. Cached phone authorization cannot reopen a completed power.
- Mother: permanent death ends only curses originating from that actual source,
  using the source-effect death receipt. Pending Red X and saves retain curses.
  Erroneous-death correction restores the affected source's curse; legitimate
  resurrection retains the death consequence. Copies and unrelated sources
  remain independent. Checkpoint validation recognizes the source's death ID.

## Verification

The integrated Vitest milestone passed 1,279 tests in 107 files. Subsequent
source-specific log tests and strict TypeScript checks passed. Browser and Node
lint, hosted production, prepared LAN and EN/PT/FR rulebook builds passed.
Rulebook Chromium and the disposable local checkpoint transaction/retry SQL
suite passed. `assets:check` verified all 306 original/display hashes before
Delivery B's separately authorized asset removal.

`node src/test/e2e/character-corrections.smoke.mjs` passes against prepared
offline LAN. The same campaign with `--hosted` passes against the disposable
loopback Supabase stack using `LOCAL_SUPABASE_WORKDIR=.build/s1db`. It uses
independent GM A/GM B contexts and actual character phones. It checks ordinary
and poisoned Washerwoman delivery/log agreement, zero, refresh, Secret Lover
before/after success and remote recovery, Santa's two classifications and GM
styling, and Mother's pending/permanent death, remote correction and return.
Fixture setup assigns deterministic cards; actions use normal interface paths.

Actual PNGs were inspected in `.build/verification/character-corrections/`:
Washerwoman GM/player results and zero Game Log, Santa player confirmations and
blue GM Nice Kid, and the call-only Secret Lover script. Captures remain ignored
generated artifacts. GM interaction helpers foreground the intended browser
device and wait for the intended session, respecting checkpoint preflight/stale
rejection rather than treating an arbitrary existing dialog as the new action.

Physical multi-device, Safari/iOS and real phone sleep tests were not performed.
Dog-Wolf paired interactions and redundant artwork removal belong to Delivery B.
The separate Illusion-icon edits present in the shared workspace are excluded
from this delivery.

The older `character-expansion.smoke.mjs --santa-sync` campaign exposed an
existing immediate contextual Santa open/confirm failure: it remains at target
selection. An isolated unchanged `2599e39` checkout reproduces the same failure
at the original Coal-result wait. This is not evidence that Delivery A fixed
that interaction. Delivery B resolves contextual target actions in one durable
command; the complete focused Santa synchronization campaign now passes,
including both list consequences, source-labelled status, use correction,
exhaustion and subsequent cycles. Its player assertions use the approved generic
confirmation for both lists.

React guidance kept derived presentation separate from durable mechanics.
Supabase guidance retained the existing transaction and revision contract.
Modern Web Guidance's accessibility guide shaped identical non-disclosing
player result semantics ("Match ARIA implementations to actual behavior").
