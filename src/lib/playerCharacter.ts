import { isRoleId, type RoleId } from "@/lib/roles";
import { normalizeStatusEffect } from "@/lib/effects";
import { isObjectiveRef, type EffectiveObjective } from "./objectives";

const METADATA_SEPARATOR = "|";
const OWNER_ROLE_KEY = "owner";
const OWNER_PLAYER_KEY = "ownerPlayer";
const OBJECTIVE_ROLE_KEY = "objectiveRole";
const OBJECTIVE_EFFECTS_KEY = "objectives";
const DOG_ACTOR_COPY_KEY = "dogActorCopy";
const MIME_COPY_KEY = "mimeCopy";
const BONE_COLLECTOR_COPY_KEY = "boneCollectorCopy";
const PROPHECY_UNTIL_KEY = "prophecyUntil";
const KNOWN_WEREWOLVES_KEY = "knownWerewolves";

export const OBJECTIVE_EFFECT_IDS = ["lover", "evil_being", "werewolf_turned", "villager_aligned"] as const;
export type ObjectiveEffectId = typeof OBJECTIVE_EFFECT_IDS[number];
const objectiveEffectsSet = new Set<string>(OBJECTIVE_EFFECT_IDS);

function isObjectiveEffect(effect: unknown): effect is ObjectiveEffectId {
  return typeof effect === "string" && objectiveEffectsSet.has(effect);
}

export type PlayerCharacterMetadata = {
  cupidCoupleNames?: string[];
  effectiveObjective?: EffectiveObjective;
  objectiveSourceName?: string;
  powersDisabled?: boolean;
  advancedEnabled?: boolean;
  ownerRole: RoleId | null;
  ownerPlayerId: string | null;
  objectiveRole: RoleId | null;
  objectiveEffects: ObjectiveEffectId[];
  dogActorCopiedRole: RoleId | null;
  mimeCopiedRole?: RoleId | null;
  boneCollectorCopiedRole?: RoleId | null;
  prophecyRetainedUntilNight?: number | null;
  knownWerewolfPlayerIds: string[];
};

export function stripPlayerCharacterMetadata(character: string | null | undefined): string | null {
  if (!character) return null;
  return character.split(METADATA_SEPARATOR, 1)[0] || null;
}

export function parsePlayerCharacterMetadata(character: string | null | undefined): PlayerCharacterMetadata {
  const metadata: PlayerCharacterMetadata = {
    ownerRole: null,
    ownerPlayerId: null,
    objectiveRole: null,
    objectiveEffects: [],
    dogActorCopiedRole: null,
    knownWerewolfPlayerIds: [],
  };
  if (!character?.includes(METADATA_SEPARATOR)) return metadata;
  const rawMetadata = character.slice(character.indexOf(METADATA_SEPARATOR) + 1);
  const params = new URLSearchParams(rawMetadata);
  try {
    const names: unknown = JSON.parse(params.get("cupidCouple") ?? "null");
    if (Array.isArray(names) && names.length <= 2 && names.every(n => typeof n === "string" && n.length <= 200)) metadata.cupidCoupleNames = names;
  } catch { /* Optional private pair projection. */ }
  const objectiveValue = params.get("objective");
  if (objectiveValue) {
    try {
      const value: unknown = JSON.parse(objectiveValue);
      if (value && typeof value === "object" && "ref" in value && isObjectiveRef(value.ref)
        && "supporter" in value && typeof value.supporter === "boolean") metadata.effectiveObjective = { ref: value.ref, supporter: value.supporter };
    } catch { /* Ignore malformed optional phone metadata. */ }
  }
  metadata.objectiveSourceName = params.get("objectiveSource") ?? undefined;
  if (params.has("powersDisabled")) metadata.powersDisabled = params.get("powersDisabled") === "1";
  if (params.has("advanced")) metadata.advancedEnabled = params.get("advanced") === "1";
  const ownerRole = params.get(OWNER_ROLE_KEY);
  if (isRoleId(ownerRole)) metadata.ownerRole = ownerRole;
  metadata.ownerPlayerId = params.get(OWNER_PLAYER_KEY);
  const objectiveRole = params.get(OBJECTIVE_ROLE_KEY);
  if (isRoleId(objectiveRole)) metadata.objectiveRole = objectiveRole;
  const objectiveEffects = params.get(OBJECTIVE_EFFECTS_KEY)?.split(",") ?? [];
  metadata.objectiveEffects = objectiveEffects
    .map((effect) => normalizeStatusEffect(effect))
    .filter(isObjectiveEffect);
  const dogActorCopiedRole = params.get(DOG_ACTOR_COPY_KEY);
  if (isRoleId(dogActorCopiedRole)) metadata.dogActorCopiedRole = dogActorCopiedRole;
  const mimeCopiedRole = params.get(MIME_COPY_KEY);
  if (isRoleId(mimeCopiedRole)) metadata.mimeCopiedRole = mimeCopiedRole;
  const boneCollectorCopiedRole = params.get(BONE_COLLECTOR_COPY_KEY);
  if (isRoleId(boneCollectorCopiedRole)) metadata.boneCollectorCopiedRole = boneCollectorCopiedRole;
  const prophecyUntil = Number(params.get(PROPHECY_UNTIL_KEY));
  if (Number.isInteger(prophecyUntil) && prophecyUntil >= 1) metadata.prophecyRetainedUntilNight = prophecyUntil;
  metadata.knownWerewolfPlayerIds = params.get(KNOWN_WEREWOLVES_KEY)?.split(",").filter(Boolean) ?? [];
  return metadata;
}

export function encodePlayerCharacterMetadata(
  identity: string,
  metadata: Partial<PlayerCharacterMetadata>,
): string {
  const params = new URLSearchParams();
  if (metadata.cupidCoupleNames) params.set("cupidCouple", JSON.stringify(metadata.cupidCoupleNames));
  if (metadata.effectiveObjective) params.set("objective", JSON.stringify(metadata.effectiveObjective));
  if (metadata.objectiveSourceName) params.set("objectiveSource", metadata.objectiveSourceName);
  if (metadata.powersDisabled) params.set("powersDisabled", "1");
  if (metadata.advancedEnabled) params.set("advanced", "1");
  if (metadata.ownerRole) params.set(OWNER_ROLE_KEY, metadata.ownerRole);
  if (metadata.ownerPlayerId) params.set(OWNER_PLAYER_KEY, metadata.ownerPlayerId);
  if (metadata.objectiveRole) params.set(OBJECTIVE_ROLE_KEY, metadata.objectiveRole);
  if (metadata.dogActorCopiedRole) params.set(DOG_ACTOR_COPY_KEY, metadata.dogActorCopiedRole);
  if (metadata.mimeCopiedRole) params.set(MIME_COPY_KEY, metadata.mimeCopiedRole);
  if (metadata.boneCollectorCopiedRole) params.set(BONE_COLLECTOR_COPY_KEY, metadata.boneCollectorCopiedRole);
  const prophecyUntil = metadata.prophecyRetainedUntilNight;
  if (typeof prophecyUntil === "number" && Number.isInteger(prophecyUntil) && prophecyUntil >= 1) {
    params.set(PROPHECY_UNTIL_KEY, String(prophecyUntil));
  }
  const objectiveEffects = metadata.objectiveEffects?.filter(isObjectiveEffect);
  if (objectiveEffects?.length) params.set(OBJECTIVE_EFFECTS_KEY, [...new Set(objectiveEffects)].join(","));
  if (metadata.knownWerewolfPlayerIds?.length) {
    params.set(KNOWN_WEREWOLVES_KEY, [...new Set(metadata.knownWerewolfPlayerIds)].join(","));
  }
  const encoded = params.toString();
  return encoded ? `${identity}${METADATA_SEPARATOR}${encoded}` : identity;
}
