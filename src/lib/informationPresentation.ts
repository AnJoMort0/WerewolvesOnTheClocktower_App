import type { InformationCard } from "./information";
import { getRoleLabel, type Language } from "./i18n";
import { resolveKillerCard } from "./killerCard";
import { ROLES } from "./roles";

export function presentInformationCard(card: InformationCard, language: Language) {
  const source = card.answer === "soldier" ? "soldier" : card.answer === "suicide" ? `${card.roleId}-suicide`
    : card.answer === "werewolves" ? "e01" : card.answer === "manual" ? "manual" : card.answer === "execution" ? "executado" : card.answer === "unknown" ? "unknown" : null;
  return { ...card, ...(source ? resolveKillerCard(source, {}, null, language)
    : { image: ROLES[card.roleId].image, label: getRoleLabel(card.roleId, language) }),
    ...(card.answer === "manual" || card.answer === "execution" || card.answer === "unknown" ? { roleId: undefined } : {}) };
}
