# Roadmap

This file is intentionally human-owned. Codex can add items, reorganize items, or add notes, but only the human owner should remove items after real playtests or direct confirmation. Only human should add things to "Human Tests to Do", "Other changes Outside of the Repo" and "Future Plans".

## Human Tests to Do

* [ ] Touch screen compatibility
* [ ] Find out what "Clear previous rooms" button does.
* [ ] Check if the disappearing timer fix worked

## Decisions

* [ ] 

## Critical Fixes

* [ ] 

## Fixes

* [x] When Harlot is in game, add a "Turn Evil"/"Turn Villager"/"Turn Solo" status effect, similar to the Sister's, or flexible characters that have that option, so that it's easier for GM to make manual fixes, etc, this will be applied with the Harlot power — manual controls and power resolution share the existing alignment overrides/effects and checkpoint; Solo options follow characters in play, and healthy Solo Harlots pass on their objective. Verified with regression tests, LAN browser reload/projection checks, and checkpoint SQL against fresh local migrations. Hosted timer smoke remains blocked loading the GM room against the older local backend; physical-device confirmation remains pending.
* [x] Distinguishing the "good" character overline and the "poisoned" overline is a little hard, they should be two more distinct visual effects — poison now uses a separate dashed outline alongside solid alignment borders; verified with component tests and built LAN browser checks across three skins at 390px and 1280px. Physical-device confirmation remains pending.

## Balance Changes

* [ ] 

## Additions

* [ ] 
  
## Future Plans

* [ ] Add the new 25th aniversary WoMH cards
  * [x] Singe Savant
  * [ ] Marionnettiste
  * [x] Colosse
  * [x] Puissante Mère des Loups
* [ ] New characters as the art is created
* [ ] Small beautifying of the page: Make all the pages (GM and Players) change colours during the day/night (at night keep the current dark theme, during the day change it to light theme but in the same aesthetic and during the Tribunal change it to a more mysterious late of day type vibe), make the code future proof so we can also add small features to it in the future (for example, if there are no deaths in the morning, it's more bright, but if there were deaths in the morning, it becomes more dark/bloodied/bad weather, stuff like that, to make it fun and dynamic)

## Human Playtest Notes

Add playtest notes below. Do not delete old notes until the issue is clearly fixed and tested again.

* Date: 20.06.2026
  * App version: Still in the Lovable app
  * Player count: 14
  * Language: PT
  * What went well:
  * What broke or felt confusing:
    * Players did not always see the timer on their screens.
    * Some players who initially joined through the iPhone Camera app could not reconnect after disconnecting. The Camera app sometimes did not open the link in the default browser, so the reconnecting session did not have access to the original persistent `localStorage` data.
  * Follow-up items:
    * Verify that timer updates reliably reach every connected player.
    * Make player reconnection less dependent on browser-specific `localStorage`.
    * Consider a recoverable player token, reconnect code, or another method that works when the join link opens in a different browser context.

* Date:

  * App version:
  * Player count:
  * Language:
  * What went well:
  * What broke or felt confusing:
  * Follow-up items:
