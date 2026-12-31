import type { InformationCard } from "./information";
import { format, getTranslation, getRoleLabel, type Language } from "./i18n";
import type { PhoneSession } from "./phoneActions";
import { resolveKillerCard } from "./killerCard";
import { ROLES } from "./roles";
import type { GMGameState } from "./gmGameState";

/** Format the final saved answer, including corrections made while sealing the command. */
export function reconcilePhoneInformationLogs(state: GMGameState, language: Language,
  playerName: (id: string) => string | undefined): GMGameState {
  const answers = Object.values(state.phoneSessions).flatMap(session => {
    const detail = phoneInformationLogDetail(session, language, playerName);
    return detail === undefined ? [] : [{ session, detail }];
  });
  return { ...state, gameLogEvents: state.gameLogEvents.map(event => {
    if (event.action !== "role_action" && event.action !== "traveller_power") return event;
    const answer = answers.find(({ session }) => session.sourcePlayerId === event.actor?.id && session.logIds?.includes(event.id));
    return answer ? { ...event, detail: answer.detail } : event;
  }) };
}

export function phoneInformationLogDetail(result: Pick<PhoneSession, "washerwomanReveal" | "investigatorReveal" | "gamblerReveal" | "shepherdReveal">,
  language: Language, playerName: (id: string) => string | undefined): string | undefined {
  const ui = getTranslation(language).ui;
  if (result.shepherdReveal) return `${result.shepherdReveal.playerIds.map(id => playerName(id) ?? ui.gameLog.unknownPlayer).join(", ")}: ${result.shepherdReveal.confused ? ui.information.confused : result.shepherdReveal.sameAlignment ? ui.actions.yes : ui.actions.no}`;
  if (result.washerwomanReveal) return format(ui.gameLog.washerwomanResult, {
    numbers: result.washerwomanReveal.confused ? ui.information.confused : result.washerwomanReveal.numbers.join(", ") || "0",
  });
  if (result.investigatorReveal) return format(ui.gameLog.investigatorCount, {
    count: result.investigatorReveal.confused ? ui.information.confused : result.investigatorReveal.count,
  });
  if (result.gamblerReveal) return format(ui.gameLog.travellerGamblerGuess, {
    role: getRoleLabel(result.gamblerReveal.roleId, language),
    players: result.gamblerReveal.playerIds.map(id => playerName(id) ?? ui.gameLog.unknownPlayer).join(", "),
    result: result.gamblerReveal.correct ? ui.gameLog.travellerGuessCorrect : ui.gameLog.travellerGuessIncorrect,
  });
  return undefined;
}

export function presentInformationCard(card: InformationCard, language: Language) {
  const source = card.answer === "soldier" ? "soldier" : card.answer === "suicide" ? `${card.roleId}-suicide`
    : card.answer === "werewolves" ? "e01" : card.answer === "manual" ? "manual" : card.answer === "execution" ? "executado" : card.answer === "unknown" ? "unknown" : null;
  return { ...card, ...(source ? resolveKillerCard(source, {}, null, language)
    : { image: ROLES[card.roleId].image, label: getRoleLabel(card.roleId, language) }),
    ...(card.answer === "manual" || card.answer === "execution" || card.answer === "unknown" ? { roleId: undefined } : {}) };
}
