import coalIcon from "@/assets/display/icons/coal.webp";
import ghostResurrectIcon from "@/assets/display/icons/ghost_resurrect.webp";
import villagerIcon from "@/assets/display/icons/villager.webp";
import adoptiveDadIcon from "@/assets/display/icons/adoptive_dad.webp";
import asleepIcon from "@/assets/display/icons/asleep.webp";
import burnedIcon from "@/assets/display/icons/burned.webp";
import caughtIcon from "@/assets/display/icons/caught.webp";
import cursedIcon from "@/assets/display/icons/cursed.webp";
import disguiseIcon from "@/assets/display/icons/disguise.webp";
import dugUpIcon from "@/assets/display/icons/dug_up.webp";
import mimeDugUpIcon from "@/assets/display/icons/dug_up_mime.webp";
import enemyIcon from "@/assets/display/icons/enemy.webp";
import evilBeingIcon from "@/assets/display/icons/evil_being.webp";
import ghostProphecyIcon from "@/assets/display/icons/ghost_prophecy.webp";
import idolIcon from "@/assets/display/icons/idol.webp";
import immunityCupidIcon from "@/assets/display/icons/immunity_cupid.webp";
import immunityFullIcon from "@/assets/display/icons/immunity_full.webp";
import immunityOnetimeIcon from "@/assets/display/icons/immunity_onetime.webp";
import immunityWerewolfIcon from "@/assets/display/icons/immunity_werewolf.webp";
import immunityExecutionIcon from "@/assets/display/icons/immunity_execution.webp";
import loverIcon from "@/assets/display/icons/lover.webp";
import ownerIcon from "@/assets/display/icons/owner.webp";
import masterIcon from "@/assets/display/icons/master.webp";
import soldierIcon from "@/assets/display/icons/soldier.webp";
import spiedOnIcon from "@/assets/display/icons/spied_on.webp";
import actedTonightIcon from "@/assets/display/icons/acted_tonight.webp";
import alertIcon from "@/assets/display/icons/alert.webp";
import clothesBloodiedIcon from "@/assets/display/icons/clothes_bloodied.webp";
import clothesStainedIcon from "@/assets/display/icons/clothes_stained.webp";
import clothesCharredIcon from "@/assets/display/icons/clothes_charred.webp";
import clothesDamagedIcon from "@/assets/display/icons/clothes_damaged.webp";
import tetanusIcon from "@/assets/display/icons/tetanus.webp";
import voteAccusedIcon from "@/assets/display/icons/vote_accused.webp";
import voteAccusedLastTribunalIcon from "@/assets/display/icons/vote_accused_last_tribunal.webp";
import voteAgainstIcon from "@/assets/display/icons/vote_against.webp";
import voteDoubleIcon from "@/assets/display/icons/vote_double.webp";
import voteJesterIcon from "@/assets/display/icons/vote_jester.webp";
import voteInnocentIcon from "@/assets/display/icons/vote_innocent.webp";
import voteRevokedIcon from "@/assets/display/icons/vote_revoked.webp";
import webbedIcon from "@/assets/display/icons/webbed.webp";
import devilAdvocateUsedIcon from "@/assets/display/icons/devil_advocate_used.webp";
import werewolfIcon from "@/assets/display/icons/werewolf.webp";
import type { StatusEffect } from "@/lib/effects";
import { EVIL_ROLES, WEREWOLF_ROLES, type RoleId } from "./roles";

export type PlayerStatusIndicator = StatusEffect | "poison" | "illusion" | "pending_death" | "permanent_death";

/** GM reading order only. Attack resolution and protection precedence live in gameplay selectors. */
const STATUS_PRESENTATION_PRIORITY: Record<PlayerStatusIndicator, number> = {
  // Identity/objective changes, then power blockers and death.
  werewolf_turned: 0, evil_being: 1, villager_aligned: 2,
  coal: 10, burned: 11, cursed: 12, host: 13,
  pending_death: 20, permanent_death: 21, tetanus: 22,
  // Conditions that change results, followed by available protection.
  poison: 30, illusion: 31, disguise: 31.5,
  immunity_full: 40, immunity_cupid: 41, immunity_execution: 42,
  immunity_werewolf: 43, immunity_onetime: 44,
  // Relationships and acquired powers; copied variants stay beside their originals.
  lover: 50, owner: 51, master: 51.5, adoptive_dad: 52, adoptive_dad_dog: 53,
  idol: 54, idol_dog: 55, enemy: 56, enemy_dog: 57,
  dug_up: 58, dug_up_dog: 59, dug_up_mime: 60,
  soldier: 61, prophecy: 62, webbed: 63, webbed_dog: 64, caught: 65, caught_dog: 66,
  // Current Tribunal, next Tribunal, then observations and queued changes.
  devil_advocate_execution: 70, accused: 71, accused_dog: 72, acquitted: 73,
  vote_revoked: 74, vote_against: 75, vote_double: 76, vote_jester: 76.5,
  devil_advocate_used: 77, devil_advocate_used_dog: 78, accused_next: 79, accused_next_dog: 80,
  alert: 90, acted_tonight: 91, spied_on: 92,
  clothes_bloodied: 93, clothes_charred: 94, clothes_damaged: 95, clothes_stained: 96,
  will_resurrect: 100, will_coal: 101, will_immunity_full: 102,
};

export function orderStatusIndicators<T extends PlayerStatusIndicator>(indicators: Iterable<T>): T[] {
  return [...indicators].sort((a, b) => STATUS_PRESENTATION_PRIORITY[a] - STATUS_PRESENTATION_PRIORITY[b]);
}

export function visiblePlayerIndicators(baseRole: RoleId | undefined, effects: ReadonlySet<StatusEffect>,
  poisoned = false, illusion = false): PlayerStatusIndicator[] {
  const indicators: PlayerStatusIndicator[] = visibleEffectIcons(baseRole, effects);
  if (poisoned) indicators.push("poison");
  if (illusion) indicators.push("illusion");
  return orderStatusIndicators(indicators);
}

/** Printed alignment needs no extra icon; changed and flexible alignments do. */
export function visibleEffectIcons(baseRole: RoleId | undefined, effects: ReadonlySet<StatusEffect>): StatusEffect[] {
  return orderStatusIndicators(effects).filter(effect => {
    if (effect === "werewolf_turned") return !baseRole || !WEREWOLF_ROLES.includes(baseRole);
    if (effect === "evil_being") return !baseRole || !EVIL_ROLES.includes(baseRole) && !effects.has("werewolf_turned");
    if (effect === "villager_aligned") return !!baseRole && (EVIL_ROLES.includes(baseRole) || ["f01", "f02", "a02", "s01", "s02", "as01b"].includes(baseRole));
    return true;
  });
}

/** One visual source for effects shown in the circle, player list, popover, and log. */
export const STATUS_EFFECT_ICONS: Record<StatusEffect, string> = {
  coal: coalIcon,
  will_coal: coalIcon,
  will_immunity_full: immunityFullIcon,
  soldier: soldierIcon,
  vote_against: voteAgainstIcon,
  vote_double: voteDoubleIcon,
  vote_jester: voteJesterIcon,
  acquitted: voteInnocentIcon,
  host: asleepIcon,
  immunity_full: immunityFullIcon,
  prophecy: ghostProphecyIcon,
  accused: voteAccusedIcon,
  accused_next: voteAccusedLastTribunalIcon,
  werewolf_turned: werewolfIcon,
  enemy: enemyIcon,
  immunity_onetime: immunityOnetimeIcon,
  lover: loverIcon,
  immunity_cupid: immunityCupidIcon,
  villager_aligned: villagerIcon,
  evil_being: evilBeingIcon,
  vote_revoked: voteRevokedIcon,
  adoptive_dad: adoptiveDadIcon,
  burned: burnedIcon,
  immunity_werewolf: immunityWerewolfIcon,
  tetanus: tetanusIcon,
  webbed: webbedIcon,
  caught: caughtIcon,
  immunity_execution: immunityExecutionIcon,
  devil_advocate_execution: immunityExecutionIcon,
  devil_advocate_used: devilAdvocateUsedIcon,
  cursed: cursedIcon,
  disguise: disguiseIcon,
  spied_on: spiedOnIcon,
  acted_tonight: actedTonightIcon,
  alert: alertIcon,
  accused_dog: voteAccusedIcon,
  accused_next_dog: voteAccusedLastTribunalIcon,
  clothes_bloodied: clothesBloodiedIcon,
  clothes_stained: clothesStainedIcon,
  clothes_charred: clothesCharredIcon,
  clothes_damaged: clothesDamagedIcon,
  dug_up: dugUpIcon,
  idol: idolIcon,
  idol_dog: idolIcon,
  adoptive_dad_dog: adoptiveDadIcon,
  enemy_dog: enemyIcon,
  dug_up_dog: dugUpIcon,
  dug_up_mime: mimeDugUpIcon,
  will_resurrect: ghostResurrectIcon,
  owner: ownerIcon,
  master: masterIcon,
  webbed_dog: webbedIcon,
  caught_dog: caughtIcon,
  devil_advocate_used_dog: devilAdvocateUsedIcon,
};

export const isPendingEffect = (effect: StatusEffect) => effect.startsWith("will_");
export const PENDING_EFFECT_CLASS = "rounded-sm border border-muted-foreground/40 bg-muted/70 p-0.5";
