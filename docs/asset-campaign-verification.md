# Skin and asset delivery — 2026-12-22

PR #51 merged as fe74d7d. Both Cloudflare production checks and GitHub Pages passed.
Slice 2 integration evidence remains in the PR and continuation handoff; this campaign
rechecked 14 checkpoint tests, 45 phone tests, all three builds and rulebook browser.
No backend or protocol changes were needed. The owner-applied revision SQL remains the prerequisite.

The skin/assets boundary incorporates the owner's seasonal directory moves byte-for-byte,
new seasonal cards, optimized v24 and previously missing Miller's Hollow display copies.
No new playable characters are registered. Seasonal and flexible preferences default on,
persist independently and synchronize across tabs. Miller's Hollow's base art precedes
default-pack fallback if its requested flexible variant is absent. Actor and supported Solo
objectives use available art; private alignment context remains withheld on public surfaces.

The asset inventory records source and output hashes plus conversion recipe. A fresh optimizer
run seeded 305 pairs; the next run processed zero images. Node regression checks source integrity,
changed content with unchanged/old timestamps, damaged output, regeneration and no-op processing.
The lightweight PR/main inventory job needs no dependency installation or image processing.

Validation: integrated suite passed 1,188 tests before the final Actor/Solo case; final focused
skin/circle/player and static checks are recorded in the PR. Production, prepared LAN and standalone
rulebook builds passed. Chromium checked standalone Pages paths, all languages, all lazy artwork,
320px preference controls and persistence, and phone seasonal notice/privacy behavior. Screenshots
are local ignored artifacts. No physical-device test or production SQL was performed.

The broader script/modal/phone/phase and victory redesigns remain outside this campaign.
The existing root owner checkout and stash are preserved until final main synchronization.
