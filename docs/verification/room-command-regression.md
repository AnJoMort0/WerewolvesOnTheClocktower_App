# Room command and seating regressions — 2026-12-23

## Confirmed causes

Accepting a native browser `confirm()` can dispatch window focus while a GM command awaits its checkpoint preflight. `useGMCheckpoint.recover()` clears readiness and queues recovery behind the executing command. Previously `persist()` then rejected that already acquired command because readiness was false. No commit RPC was sent, but its resolved pending intent remained; other intents subsequently returned null. Reroll repeatedly encountered the same dialog/focus race. Character changes, Send Roles, Reset and Stop share this command authority and could therefore all show `errRoomAction` ("The room could not be updated."). Network inspection showed successful recovery reads and no failed write request for this reproduction.

The correction lets the acquired command reach the existing atomic expected-revision check, then performs queued recovery. New commands and autosaves still require readiness. Changed checkpoints still reject stale preflight; racing writes still encounter the backend revision check. Command/retry identity and failed-write retention are unchanged. Safe console diagnostics distinguish readiness, recovery, concurrent-command and pending-intent rejection without printing IDs, gameplay payloads or backend credentials.

The seating warning is independent: `PlayerCircle` writes responsive `left: calc(...)` expressions. `useSeatingMotion` parsed that authored CSS with `parseFloat`, producing NaN horizontal offsets. Vertical movement still animated, so the old browser assertion accepted the animation. The hook now reads browser-resolved coordinates before changing animations, rejects non-finite positions and offsets, and retains drag cancellation and reduced-motion behavior. This does not alter room persistence.

## Hosted inspection

Both sites were inspected independently with fresh disposable rooms:

| Cloudflare site | Supabase projects inspected |
| --- | --- |
| `https://wotct.pages.dev` | `ahbkwclivorvwndnmblz`, `rpyvtgprvuuapywbwfiv` |
| `https://werewolvesontheclocktower.pages.dev` | Same two production projects; each browser run records its actual API origin |

Read-only live inspection found all 15 public function definitions matching the disposable local `slice1local1221` database after whitespace normalization, including RPC signatures, checkpoint validation, timer/player-action operations, Reset and expiry. Both browser roles have required table and RPC privileges. Both projects have the enabled invoker checkpoint revision trigger, non-null bigint signal with default zero, zero room/checkpoint revision mismatches, public room/player Realtime membership and private checkpoints excluded. Reset/expiry definition checks pass in both projects. No missing owner-applied prerequisite or production contract drift was found; no production SQL change is required or was applied. Historical migration records were not read or modified. Log inspection returned no matching PostgreSQL error entries in its available 24-hour window; this is not evidence about events outside that window.

## Why previous verification missed it

The previous browser lifecycle tests replaced native `confirm()` with `window.confirm = () => true`, bypassing the focus events. Unit tests covered recovery during a commit but not the gap between acquiring the command and submitting its write. Disposable hosted storage was not missing an infrastructure difference that explained this failure: the same native-dialog failure also reproduced on prepared LAN. The new acceptance test uses real confirmation dialogs handled through Chromium's dialog protocol, not a JavaScript replacement.

Seating checks previously required an animation and a nonzero computed translation; a valid vertical component satisfied them even with invalid horizontal keyframes. They now reject NaN/Infinity frames explicitly. Room setup coverage also checks finite frames while the roster and viewport change. Older LAN/session browser checks also needed to wait for command readiness/durable assignment rather than a fixed delay; the LAN smoke's obsolete assertion forbidding Minimize was brought into line with the already approved shared-modal requirement.

## Verification workflow

`npm run test:room-management-browser` uses prepared LAN and disposable storage. Add `-- --phone` for eight test players plus a phone joining through the real form; the default adds 16 through the owner's development controls. Add `-- --hosted` for disposable local Supabase (`LOCAL_SUPABASE_WORKDIR` selects the local stack). The test creates the room, changes configuration, seats players, refreshes the lobby, generates/rerolls roles, changes a role manually, recovers an independent GM, changes a role from that GM, starts Night 1, Resets and Stops. It reads persistence to verify results without injecting checkpoints. Revision conflicts during simultaneous timer initialization are recorded and must recover; unexpected RPC errors fail verification.

Deployed verification is explicitly opt-in:

```sh
npm run test:room-management-browser -- --deployed=https://wotct.pages.dev
npm run test:room-management-browser -- --deployed=https://werewolvesontheclocktower.pages.dev --phone
```

Only those two owner-approved deployed origins are accepted. These runs create test rooms through the app and retain closed records under normal cleanup policy; they do not run production SQL or delete unrelated rooms. Sanitized network receipts, revision observations, native-dialog counts and invalid frames are written under ignored `.build/verification/room-management/`. Temporary LAN saves and browser profiles are removed; hosted test rooms are left closed.

The owner's preceding Easter artwork update left one stale generated copy and one obsolete display image, causing inventory/GitHub Pages checks to fail. Refreshing those generated files preserves source artwork byte-for-byte and restores the 304-image inventory.

## Integrated results before deployment

Passed: all 1,253 tests in 106 files; TypeScript and ESLint; production, prepared-LAN and rulebook builds; all 304 display/source hashes; rulebook browser; real mouse/touch seating; 16-player and eight-test-player/phone setup flows on LAN and disposable hosted storage; full LAN gameplay smoke; phase/session failed/lost-response recovery on both transports; and additional-player multi-GM browser flows on both transports, including simultaneous approvals, a lost response/disconnected writer, correction, reconnect/refresh and LAN server restart. Timer, player-action and checkpoint SQL contracts and hosted timer/phase browsers passed against disposable Supabase.

The LAN smoke also retained short-hold privacy and verified the approved 0.5-second deliberate reveal instead of its superseded two-second expectation. The player-preview recovery test now waits until its real submit button is enabled before submitting a name after the hosted room read.

Post-deployment results remain pending. Physical devices have not been tested.
