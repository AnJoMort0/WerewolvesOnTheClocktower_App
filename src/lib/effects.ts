const STATUS_EFFECTS = [
  "will_resurrect",
  "coal",
  "will_immunity_full",
  "will_coal",
  "soldier",
  "vote_against",
  "vote_double",
  "vote_jester",
  "acquitted",
  "host",
  "immunity_full",
  "prophecy",
  "accused",
  "accused_next",
  "werewolf_turned",
  "enemy",
  "immunity_onetime",
  "lover",
  "immunity_cupid",
  "villager_aligned",
  "evil_being",
  "vote_revoked",
  "adoptive_dad",
  "burned",
  "immunity_werewolf",
  "tetanus",
  "webbed",
  "cursed",
  "disguise",
  "caught",
  "spied_on",
  "acted_tonight",
  "alert",
  "accused_dog",
  "accused_next_dog",
  "clothes_bloodied",
  "clothes_stained",
  "clothes_charred",
  "clothes_damaged",
  "immunity_execution",
  "devil_advocate_execution",
  "devil_advocate_used",
  "dug_up",
  "idol",
  "idol_dog",
  "adoptive_dad_dog",
  "enemy_dog",
  "dug_up_dog",
  "dug_up_mime",
  "webbed_dog",
  "caught_dog",
  "devil_advocate_used_dog",
  "owner",
  "master",
] as const;

export type StatusEffect = typeof STATUS_EFFECTS[number];

export type PlayerStatus = "alive" | "poisoned" | "dead-this-night" | "dead";

const STATUS_EFFECT_SET = new Set<string>(STATUS_EFFECTS);

export function normalizeStatusEffect(value: unknown): StatusEffect | null {
  if (typeof value !== "string") return null;
  return STATUS_EFFECT_SET.has(value) ? value as StatusEffect : null;
}

export function normalizeStatusEffectSet(values: Iterable<unknown> | null | undefined): Set<StatusEffect> {
  const normalized = new Set<StatusEffect>();
  if (!values) return normalized;
  for (const value of values) {
    const effect = normalizeStatusEffect(value);
    if (effect) normalized.add(effect);
  }
  return normalized;
}
