import { WEREWOLF_ROLES, type RoleId } from "@/lib/roles";
import { PHONE_MODE, type PhoneMode } from "@/lib/phoneActionModes";

export interface ScriptLine {
  text: string;
  /** Stable v11 checklist position: deleting a step must not retick a different action after refresh. */
  checkpointIndex?: number;
  /** GM-controlled phone interaction; independent of the translated wording. */
  phoneMode?: PhoneMode;
  requires?: readonly RoleId[];
  conditionKey?: string;
}

export type NightScriptPhase = "firstNight" | "secondNight" | "normalNight";

type ScriptStep = ScriptLine & { id: string };
type ScriptDefinition<Id extends string = string> = {
  id: Id;
  requires?: readonly RoleId[];
  conditionKey?: string;
  phoneMode?: PhoneMode;
};

// Array order also defines the existing GM checklist indices stored in snapshots.
const NIGHT_SCRIPT_STEPS = {
  firstNight: [
    { id: "first-general.1" },
    { id: "first-t08", requires: ["t08"], phoneMode: PHONE_MODE.HARLOT_CONVERT },
    { id: "first-s01", requires: ["s01"], phoneMode: PHONE_MODE.CUPID_PAIR },
    { id: "first-m05", requires: ["m05"], phoneMode: PHONE_MODE.EVIL_CUPID_PAIR },
    { id: "first-l03", requires: ["l03"] },
    { id: "first-l04", requires: ["l04"] },
    { id: "first-a04", requires: ["a04"], phoneMode: PHONE_MODE.ACTOR_CHOOSE_IDOL },
    { id: "first-v23", requires: ["v23"], phoneMode: PHONE_MODE.SPIDER_TAMER_WEB },
    { id: "first-m07", requires: ["m07"], phoneMode: PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE },
    { id: "first-v03", requires: ["v03"] },
    { id: "first-v28", requires: ["v28"] },
    { id: "first-v04", requires: ["v04"], phoneMode: PHONE_MODE.FOX_TAMER_CHECK },
    { id: "first-v02", requires: ["v02"] },
    { id: "first-v26", requires: ["v26"] },
    { id: "first-v11", requires: ["v11"], phoneMode: PHONE_MODE.VILLAGE_ELDER_ASSIGN_VOTES },
    { id: "first-t04", requires: ["t04"], phoneMode: PHONE_MODE.DEVIL_ADVOCATE_PROTECT },
    { id: "first-v29", requires: ["v29"], phoneMode: PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK },
    { id: "first-general.3" },
  ],
  secondNight: [
    { id: "second-f01", requires: ["f01"] },
    { id: "second-f02", requires: ["f02"] },
    { id: "second-a02", requires: ["a02"], phoneMode: PHONE_MODE.WOLF_DOG_CHOOSE_OWNER },
    { id: "second-l02", requires: ["l02"], phoneMode: PHONE_MODE.WILD_CHILD_CHOOSE_PARENT },
    { id: "second-general", phoneMode: PHONE_MODE.WEREWOLF_ALLIES },
  ],
  normalNight: [
    { id: "normal-t02", requires: ["t02"], phoneMode: PHONE_MODE.GAMBLER_GUESS },
    { id: "normal-t08", requires: ["t08"], phoneMode: PHONE_MODE.HARLOT_CONVERT },
    { id: "normal-v23.1", requires: ["v23"], conditionKey: "spiderWebbedDied", phoneMode: PHONE_MODE.SPIDER_TAMER_WEB },
    { id: "normal-v08.1", requires: ["v08"], conditionKey: "redHoodExecuted", phoneMode: PHONE_MODE.HUNTER_ASSASSINATION },
    { id: "normal-v08.2", requires: ["v08"], conditionKey: "hunterDied", phoneMode: PHONE_MODE.HUNTER_ASSASSINATION },
    { id: "normal-v09.1", conditionKey: "soldierDied", phoneMode: PHONE_MODE.SOLDIER_ASSASSINATION },
    { id: "normal-a04", requires: ["a04"], phoneMode: PHONE_MODE.ACTOR_CHANGE_IDOL },
    { id: "normal-m05", requires: ["m05"], conditionKey: "enemyDied", phoneMode: PHONE_MODE.EVIL_CUPID_REPLACE },
    { id: "normal-v16", requires: ["v16"], phoneMode: PHONE_MODE.SLEEPWALKER_VISIT },
    { id: "normal-m07.1", requires: ["m07"], phoneMode: PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE },
    { id: "normal-v15", requires: ["v15"], conditionKey: "pyromaniacVisible", phoneMode: PHONE_MODE.PYROMANIAC_BURN },
    { id: "normal-e02", requires: ["e02"], phoneMode: PHONE_MODE.EVIL_WITCH_POISON },
    { id: "normal-v24", requires: ["v24"], phoneMode: PHONE_MODE.VINTNER_POISON },
    { id: "normal-v20", requires: ["v20"], conditionKey: "houseMaidVisible" },
    { id: "normal-v12", requires: ["v12"], conditionKey: "poisonedCharacterPresent", phoneMode: PHONE_MODE.GYPSY_POISON_CHECK },
    { id: "normal-a06", requires: ["a06"], phoneMode: PHONE_MODE.ILLUSIONIST_HIDE },
    { id: "normal-e04", requires: ["e04"] },
    { id: "normal-f02", requires: ["f02"], conditionKey: "spyHasUnseen" },
    { id: "normal-v03", requires: ["v03"] },
    { id: "normal-v28", requires: ["v28"] },
    { id: "normal-v04", requires: ["v04"], phoneMode: PHONE_MODE.FOX_TAMER_CHECK },
    { id: "normal-v02", requires: ["v02"] },
    { id: "normal-v11", requires: ["v11"], phoneMode: PHONE_MODE.VILLAGE_ELDER_ASSIGN_VOTES },
    { id: "normal-t04", requires: ["t04"], phoneMode: PHONE_MODE.DEVIL_ADVOCATE_PROTECT },
    { id: "normal-f01", requires: ["f01"], phoneMode: PHONE_MODE.THIEF_REVOKE_VOTE },
    { id: "normal-v09.2", requires: ["v09"], phoneMode: PHONE_MODE.CAPTAIN_APPOINT_SOLDIER },
    { id: "normal-s01", requires: ["s01"], conditionKey: "cupidHasCharges" },
    { id: "normal-as01b", requires: ["as01b"], phoneMode: PHONE_MODE.SECRET_LOVER_CHECK },
    { id: "normal-v17", requires: ["v17"], phoneMode: PHONE_MODE.SAVIOUR_PROTECT },
    { id: "normal-v22", requires: ["v22"] },
    { id: "normal-e01", requires: WEREWOLF_ROLES, phoneMode: PHONE_MODE.WEREWOLF_HUNT },
    { id: "normal-m08", requires: WEREWOLF_ROLES, conditionKey: "cubSecondHunt", phoneMode: PHONE_MODE.WEREWOLF_HUNT },
    { id: "normal-m01", requires: ["m01"], conditionKey: "bigBadWolfHasCharges" },
    { id: "normal-m02", requires: ["m02"], conditionKey: "werewolfSeerHasCharges" },
    { id: "normal-m03", requires: ["m03"], conditionKey: "vampireWolfHasCharges" },
    { id: "normal-s02", requires: ["s02"], conditionKey: "whitewolfNight", phoneMode: PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION },
    { id: "normal-v27", requires: ["v27"], conditionKey: "colossusAttacked", phoneMode: PHONE_MODE.COLOSSUS_RETALIATION },
    { id: "normal-v05", requires: ["v05"] },
    { id: "normal-v26", requires: ["v26"] },
    { id: "normal-v25", requires: ["v25"], phoneMode: PHONE_MODE.PRIEST_CONFESSION },
    { id: "normal-a03", requires: ["a03"] },
    { id: "normal-e03", requires: ["e03"], conditionKey: "hasRedXPlayers", phoneMode: PHONE_MODE.SHAMAN_SAVE },
    { id: "normal-l06", requires: ["l06"], conditionKey: "hasRedXPlayers", phoneMode: PHONE_MODE.DEVOUT_SERVANT_SAVE },
    { id: "normal-v21", requires: ["v21"] },
    { id: "normal-a05", requires: ["a05"], conditionKey: "graveRobberHasTargets", phoneMode: PHONE_MODE.GRAVE_ROBBER_SWAP },
    { id: "normal-a07", requires: ["a07"], phoneMode: PHONE_MODE.WASHERWOMAN_CHECK },
    { id: "normal-v01", requires: ["v01"], conditionKey: "hasRedXPlayers" },
    { id: "normal-v19", requires: ["v19"], conditionKey: "hasRedXPlayers", phoneMode: PHONE_MODE.PROPHET_MARK },
    { id: "normal-v23.2", requires: ["v23"], conditionKey: "spiderHasCaught" },
    { id: "normal-v29", requires: ["v29"], phoneMode: PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK },
  ],
} as const satisfies Record<NightScriptPhase, readonly ScriptDefinition[]>;

type NightScriptText = {
  [Phase in NightScriptPhase]: Record<(typeof NIGHT_SCRIPT_STEPS)[Phase][number]["id"], string>;
};

export type LocalizedNightScripts = Record<NightScriptPhase, ScriptStep[]>;

function localizeSteps<Id extends string>(steps: readonly ScriptDefinition<Id>[], text: Record<Id, string>, gap = Infinity): ScriptStep[] {
  return steps.map((step, index) => ({ ...step, text: text[step.id], checkpointIndex: index + (index >= gap ? 1 : 0) }));
}

export function localizeNightScripts(text: NightScriptText): LocalizedNightScripts {
  return {
    firstNight: localizeSteps(NIGHT_SCRIPT_STEPS.firstNight, text.firstNight, 1),
    secondNight: localizeSteps(NIGHT_SCRIPT_STEPS.secondNight, text.secondNight),
    normalNight: localizeSteps(NIGHT_SCRIPT_STEPS.normalNight, text.normalNight,
      NIGHT_SCRIPT_STEPS.normalNight.findIndex(step => step.id === "normal-v17")),
  };
}

/** Render script text with character names wrapped in blue spans. */
export function parseScriptText(text: string): { segments: Array<{ text: string; isRole: boolean }> } {
  const segments: Array<{ text: string; isRole: boolean }> = [];
  const regex = /\{([^}]+)\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), isRole: false });
    }
    segments.push({ text: match[1], isRole: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), isRole: false });
  }

  return { segments };
}

export function getScriptOrderIndex(roleId: RoleId): number {
  const steps: readonly ScriptDefinition[] = NIGHT_SCRIPT_STEPS.normalNight;
  const index = steps.findIndex((step) => step.requires?.includes(roleId));
  const gap = steps.findIndex(step => step.id === "normal-v17");
  return index < 0 ? steps.length + 1 : index + (index >= gap ? 1 : 0);
}

/** Contextual new actions follow the same first-night power availability as the script. */
export function hasFirstNightAction(roleId: RoleId): boolean {
  return (NIGHT_SCRIPT_STEPS.firstNight as readonly ScriptDefinition[]).some(step => step.requires?.includes(roleId));
}
