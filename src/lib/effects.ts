const STATUS_EFFECTS = [
  "will_resurrect",
  "soldier",
  "vote_against",
  "vote_double",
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
] as const;

export type StatusEffect = typeof STATUS_EFFECTS[number];

export type PlayerStatus = "alive" | "poisoned" | "dead-this-night" | "dead";

const STATUS_EFFECT_SET = new Set<string>(STATUS_EFFECTS);

const LEGACY_STATUS_EFFECT_ALIASES: Record<string, StatusEffect> = {
  soldado: "soldier",
  inocentado: "acquitted",
  anfitrião: "host",
  profecia: "prophecy",
  acusado: "accused",
  acusado_next: "accused_next",
  namorado: "lover",
  incendiado: "burned",
};

export function normalizeStatusEffect(value: unknown): StatusEffect | null {
  if (typeof value !== "string") return null;
  const normalized = LEGACY_STATUS_EFFECT_ALIASES[value] ?? value;
  return STATUS_EFFECT_SET.has(normalized) ? normalized as StatusEffect : null;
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
