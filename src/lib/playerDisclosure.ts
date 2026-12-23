import type { PhoneView } from "./phoneActions";
import { PHONE_MODE } from "./phoneActionModes";

/** Only an unfinished requested action may interrupt the hidden public screen. */
export function isPendingNightAction(session: PhoneView | null): session is PhoneView {
  return !!session && session.visible !== false && session.mode !== PHONE_MODE.WEREWOLF_ALLIES
    && !session.completed && !session.approvalResult
    && !session.santaReveal && !session.shepherdReveal && !session.monkeyReveal && !session.foxReveal
    && !session.investigatorReveal && !session.washerwomanReveal && !session.gypsyReveal
    && !session.priestReveal && !session.gamblerReveal;
}
