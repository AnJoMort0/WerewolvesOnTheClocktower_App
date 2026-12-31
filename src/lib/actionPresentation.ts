import { getEffectLabel, getRoleLabel, getTranslation, type Language } from "./i18n";
import { STATUS_EFFECT_ICONS } from "./effectPresentation";
import type { ContextControl } from "./contextualControls";
import type { GameLogEvent } from "./gameLog";
import { getPhoneActionTitle, PHONE_ACTION_PRESENTATION } from "./phoneActionPresentation";
import { PHONE_MODE } from "./phoneActionModes";
import ghostIcon from "@/assets/display/icons/ghost.webp";
import executedIcon from "@/assets/display/icons/ghost_executed.webp";
import exiledIcon from "@/assets/display/icons/ghost_exiled.webp";
import resurrectIcon from "@/assets/display/icons/ghost_resurrect.webp";
import poisonedIcon from "@/assets/display/icons/poisoned.webp";
import illusionIcon from "@/assets/display/icons/illusion.webp";
import inspectIcon from "@/assets/display/icons/inspect.webp";
import pointIcon from "@/assets/display/icons/point.webp";
import flexibleIcon from "@/assets/display/icons/flexible.webp";
import cardSwitchIcon from "@/assets/display/icons/card_switch.webp";
import soloIcon from "@/assets/display/icons/solo.webp";

/** Operation/category IDs address mechanics; visible identities use the established artwork and vocabulary. */
export function contextActionPresentation(control: ContextControl, language: Language): { name: string; artwork?: string } {
  if (control.id === "objective:reset") return { name: getTranslation(language).ui.removeAlignmentChange, artwork: flexibleIcon };
  const translation = getTranslation(language), copy = translation.ui;
  if (control.id === "s01-suicide") return { name: copy.loverSuicide, artwork: STATUS_EFFECT_ICONS.lover };
  if (control.pending) {
    const effect = control.effect === "coal" ? "will_coal" : control.effect === "immunity_full" ? "will_immunity_full"
      : control.category === "resurrect" ? "will_resurrect" : null;
    if (effect) return { name: getEffectLabel(effect, language), artwork: STATUS_EFFECT_ICONS[effect] };
  }
  if (control.presentation?.kind === "phone" && control.presentation.mode === PHONE_MODE.SANTA_DELIVER && control.effect
    && control.effect !== "poison" && control.effect !== "illusion") return { name: getEffectLabel(control.effect, language), artwork: STATUS_EFFECT_ICONS[control.effect] };
  if (control.presentation) {
    const presentation = control.presentation;
    return { name: presentation.kind === "information" ? getRoleLabel(presentation.role, language)
      : getPhoneActionTitle(presentation.kind === "phone" ? presentation.mode : PHONE_MODE.GYPSY_POISON_CHECK, translation),
      artwork: presentation.kind === "information" ? inspectIcon
        : presentation.kind === "phone" ? PHONE_ACTION_PRESENTATION[presentation.mode].artwork
          : inspectIcon };
  }
  if (control.effect === "poison") return { name: copy.actionPoison, artwork: poisonedIcon };
  if (control.effect === "illusion") return { name: copy.actionIllusion, artwork: illusionIcon };
  if (control.effect) return { name: control.id.startsWith("alignment:")
    ? control.effect === "evil_being" ? copy.turnEvil : copy.turnVillager
    : getEffectLabel(control.effect, language), artwork: STATUS_EFFECT_ICONS[control.effect] };
  if (control.id.startsWith("drag:illusion:")) return { name: copy.actionIllusion, artwork: illusionIcon };
  switch (control.category) {
    case "kill": return { name: copy.actionKill, artwork: ghostIcon };
    case "permanent": return { name: copy.contextPermaKill, artwork: ghostIcon };
    case "poison": return { name: copy.actionPoison, artwork: poisonedIcon };
    case "resurrect": return { name: copy.actionResurrect, artwork: resurrectIcon };
    case "tribunal": return control.id === "exile" ? { name: copy.travellers.actionExile, artwork: exiledIcon }
      : { name: copy.actionExecute, artwork: executedIcon };
    case "protection": return { name: getEffectLabel("immunity_full", language), artwork: STATUS_EFFECT_ICONS.immunity_full };
    case "relationship": return { name: copy.contextRelationship };
    case "copy": return { name: copy.contextCopy, artwork: cardSwitchIcon };
    case "objective": return { name: copy.contextObjective, artwork: soloIcon };
    case "effect": return { name: copy.revertAction };
  }
}

export function logActionPresentation(event: GameLogEvent, language: Language): { name: string; artwork?: string } {
  const copy = getTranslation(language).ui.gameLog;
  if (event.action === "traveller_join") return { name: copy.actionLabels.traveller_join, artwork: flexibleIcon };
  if (event.action === "exile") return { name: copy.actionLabels.exile, artwork: exiledIcon };
  if (event.effect) return { name: getEffectLabel(event.effect, language), artwork: STATUS_EFFECT_ICONS[event.effect] };
  if (event.source === "s01-suicide") return contextActionPresentation({ id: event.source, category: "kill" }, language);
  if (event.attackOutcome) return contextActionPresentation({ id: event.action === "execute" ? "execute" : "kill",
    category: event.action === "execute" ? "tribunal" : "kill" }, language);
  if (event.action === "role_action" && (event.actorRole === "v18" || event.actorRole === "t09"))
    return contextActionPresentation({ id: "resurrect", category: "resurrect" }, language);
  if (event.action === "role_action" && event.actorRole === "m03")
    return contextActionPresentation({ id: "turn", category: "effect", effect: "werewolf_turned" }, language);
  if (event.action === "role_action" && event.actorRole === "t05")
    return contextActionPresentation({ id: "copy", category: "copy" }, language);
  if (event.action === "role_action" && event.actorRole &&
    ["e04", "v01", "v21", "m02", "v23", "f02", "a03", "v04", "v12", "v25", "v28", "v29", "v30", "a07"].includes(event.actorRole)) {
    return { name: event.title ?? copy.actionLabels.role_action, artwork: inspectIcon };
  }
  const categories = { kill: "kill", execute: "tribunal", resurrect: "resurrect", poison: "poison", illusion: "effect" } as const;
  if (event.action in categories) {
    const action = event.action as keyof typeof categories;
    return { ...contextActionPresentation({ id: action === "execute" ? "execute" : action === "illusion" ? "drag:illusion:" : action, category: categories[action] }, language), name: copy.actionLabels[action] };
  }
  if (event.action === "role_action" || event.action === "traveller_power") {
    return { name: event.title ?? copy.actionLabels[event.action], artwork: pointIcon };
  }
  return { name: event.title ?? copy.actionLabels[event.action] };
}
