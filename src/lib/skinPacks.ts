/*
 * Skin packs:
 * - default: original artwork, all year.
 * - seasonal: default artwork with active seasonal overrides, all year.
 * - thiercelieux: Miller's Hollow artwork, all year.
 * - dynamic_flexibles: alignment variants (good / evil / solo), no date restriction.
 *
 * Seasons (inclusive dates, using the device's local calendar):
 * - new_years: December 25–January 8.
 * - christmas: Advent start–January 6 (start = Sunday on/before December 25 minus 21 days).
 * - easter: Palm Sunday–49 days after Easter Sunday (Easter Sunday minus 7 / plus 49 days).
 * - mayforth: May 4 only.
 * - halloween: October 24–November 7.
 * - carnival: 54–40 days before Easter Sunday (Shrove Tuesday minus/plus 7 days).
 * - advent: Advent start through December 24 (purple Priest).
 * - lent: Ash Wednesday through Holy Thursday (Easter minus 46 through minus 3 days).
 * - passion: Palm Sunday and Good Friday (Easter minus 7 and minus 2 days).
 * - pentecost: Easter Sunday plus 49 days.
 * - Priest white/gold uses christmas and easter outside the above overrides.
 * - gaudete: Third Sunday of Advent (Advent start plus 14 days; rose Priest).
 * - laetare: Fourth Sunday of Lent (Easter minus 21 days; rose Priest).
 * - Overlap priority: gaudete > laetare > passion > pentecost > advent > lent > new_years > christmas > easter > mayforth > halloween > carnival.
 */
import { isRoleId, ROLES, TRAVELLER_ROLES, type RoleId } from "@/lib/roles";
import { getTranslation, type Language } from "@/lib/i18n";
import { normalizeStatusEffectSet } from "@/lib/effects";
import { hasEvilObjective, hasEvilObjectiveMarker } from "@/lib/gameRules";

export const SKIN_PACK_ORDER = ["seasonal", "default", "thiercelieux"] as const;
export type SkinPackId = typeof SKIN_PACK_ORDER[number];
const SKIN_PACK_IDS = new Set<string>(SKIN_PACK_ORDER);

const FLEXIBLE_VARIANTS = ["good", "evil", "solo"] as const;
type FlexibleSkinVariant = typeof FLEXIBLE_VARIANTS[number];
const FLEXIBLE_VARIANT_IDS = new Set<string>(FLEXIBLE_VARIANTS);

const SEASONAL_EVENT_ORDER = [
  "gaudete", "laetare", "passion", "pentecost", "advent", "lent",
  "new_years", "christmas", "easter", "mayforth", "halloween", "carnival",
] as const;
export type SeasonalEventId = typeof SEASONAL_EVENT_ORDER[number];
const SEASONAL_EVENT_IDS = new Set<string>(SEASONAL_EVENT_ORDER);

export type RulebookSkinPreviewValue =
  | "device"
  | "default"
  | "thiercelieux"
  | `seasonal:${SeasonalEventId}`
  | `dynamic:${FlexibleSkinVariant}`;

type RoleImageMap = Partial<Record<RoleId, string>>;
type FlexibleRoleImageMap = Partial<Record<RoleId, Partial<Record<FlexibleSkinVariant, string>>>>;
type RulebookSkinOption = { value: RulebookSkinPreviewValue; label: string };

export interface ResolvedRoleImage {
  src: string;
  source: "default" | "seasonal" | "skinpack" | "dynamic";
  variant?: string;
}

export interface ResolveRoleImageOptions {
  skinPackId?: SkinPackId;
  date?: Date;
  flexible?: {
    objectiveRoleId?: RoleId | null;
    effects?: Iterable<string> | null;
    nightNumber?: number;
  };
}

export const SKIN_PACK_STORAGE_KEY = "preferred_skin_pack";
const DEFAULT_GM_SKIN_PACK: SkinPackId = "default";
const DEFAULT_PLAYER_SKIN_PACK: SkinPackId = "seasonal";

const SKIN_PACK_IMAGE_MODULES = import.meta.glob<string>(
  "/src/assets/display/roles/skin_packs/**/*.webp",
  { eager: true, import: "default" },
);

const seasonalImages: Partial<Record<SeasonalEventId, RoleImageMap>> = {};
const thiercelieuxImages: RoleImageMap = {};
const flexibleImages: FlexibleRoleImageMap = {};

for (const [path, src] of Object.entries(SKIN_PACK_IMAGE_MODULES)) {
  const parts = path.split("/");
  const folder = parts[parts.length - 2];
  const filename = parts[parts.length - 1]?.replace(/\.webp$/, "") ?? "";
  const separatorIndex = filename.indexOf("_");
  if (!folder || separatorIndex < 0) continue;

  const roleId = filename.slice(0, separatorIndex);
  const variant = filename.slice(separatorIndex + 1);
  if (!isRoleId(roleId)) continue;

  if (folder === "thiercelieux") {
    thiercelieuxImages[roleId] = src;
  } else if (folder === "dynamic_flexibles") {
    if (isFlexibleSkinVariant(variant)) {
      flexibleImages[roleId] = { ...flexibleImages[roleId], [variant]: src };
    }
  } else if (isSeasonalEventId(folder)) {
    const images = seasonalImages[folder] ??= {};
    images[roleId] = src;
  }
}

export function isSkinPackId(value: string | null | undefined): value is SkinPackId {
  return typeof value === "string" && SKIN_PACK_IDS.has(value);
}

function isSeasonalEventId(value: string | undefined): value is SeasonalEventId {
  return value !== undefined && SEASONAL_EVENT_IDS.has(value);
}

function isFlexibleSkinVariant(value: string | undefined): value is FlexibleSkinVariant {
  return value !== undefined && FLEXIBLE_VARIANT_IDS.has(value);
}

export function getSkinPackLabel(skinPackId: SkinPackId, language: Language): string {
  return getTranslation(language).ui.skinPacks.packs[skinPackId];
}

export function getSkinPackIcon(skinPackId: SkinPackId): string {
  if (skinPackId === "seasonal") return seasonalImages.halloween?.e04 ?? ROLES.e04.image;
  if (skinPackId === "thiercelieux") return thiercelieuxImages.e04 ?? ROLES.e04.image;
  return ROLES.e04.image;
}

export function getDefaultSkinPackForPath(pathname: string): SkinPackId {
  return pathname.startsWith("/gm/") || pathname.startsWith("/host/")
    ? DEFAULT_GM_SKIN_PACK
    : DEFAULT_PLAYER_SKIN_PACK;
}

export function getActiveSeasonalEvents(date: Date = new Date()): SeasonalEventId[] {
  const day = startOfDay(date);
  const year = day.getFullYear();
  const events: SeasonalEventId[] = [];

  const easter = getEasterSunday(year);
  if (+day === +addDays(getAdventStart(year), 14)) events.push("gaudete");
  if (+day === +addDays(easter, -21)) events.push("laetare");
  if (day >= getAdventStart(year) && day < new Date(year, 11, 25)) events.push("advent");
  if (isWithinDays(day, easter, 46, -3)) events.push("lent");
  if (+day === +addDays(easter, -7) || +day === +addDays(easter, -2)) events.push("passion");
  if (+day === +addDays(easter, 49)) events.push("pentecost");

  if (isNewYearsSeason(day)) events.push("new_years");
  if (isChristmasSeason(day)) events.push("christmas");
  if (isWithinDays(day, new Date(year, 9, 31), 7, 7)) events.push("halloween");
  if (isWithinDays(day, addDays(easter, -7), 0, 56)) events.push("easter");
  if (isWithinDays(day, addDays(easter, -47), 7, 7)) events.push("carnival");
  if (day.getMonth() === 4 && day.getDate() === 4) events.push("mayforth");

  return SEASONAL_EVENT_ORDER.filter((eventId) => events.includes(eventId));
}

export function hasActiveSeasonalSkins(date: Date = new Date()): boolean {
  return getActiveSeasonalEvents(date).some((eventId) => seasonalImages[eventId] !== undefined);
}

/** Prefer only cards whose seasonal artwork is actually active on this device. */
export function getActiveSeasonalRoleIds(skinPackId: SkinPackId, date: Date = new Date()): RoleId[] {
  if (skinPackId !== "seasonal") return [];
  return Array.from(new Set(getActiveSeasonalEvents(date)
    .flatMap((eventId) => Object.keys(seasonalImages[eventId] ?? {}).filter(isRoleId))));
}

export function resolveRoleImage(roleId: RoleId, options: ResolveRoleImageOptions = {}): ResolvedRoleImage {
  const skinPackId = options.skinPackId ?? "default";
  const fallback = ROLES[roleId].image;

  if (skinPackId === "thiercelieux") {
    const image = thiercelieuxImages[roleId];
    return image
      ? { src: image, source: "skinpack", variant: "thiercelieux" }
      : { src: fallback, source: "default" };
  }

  if (skinPackId === "seasonal") {
    for (const eventId of getActiveSeasonalEvents(options.date)) {
      const image = seasonalImages[eventId]?.[roleId];
      if (image) return { src: image, source: "seasonal", variant: eventId };
    }
  }

  const flexibleVariant = resolveFlexibleVariant(roleId, options.flexible);
  if (flexibleVariant) {
    const image = flexibleImages[roleId]?.[flexibleVariant];
    if (image) return { src: image, source: "dynamic", variant: flexibleVariant };
  }

  return { src: fallback, source: "default" };
}

export function resolveRulebookRoleImage(
  roleId: RoleId,
  skinPackId: SkinPackId,
  previewValue: RulebookSkinPreviewValue = "device",
): ResolvedRoleImage {
  if (previewValue === "device") return resolveRoleImage(roleId, { skinPackId });
  if (previewValue === "thiercelieux") return resolveRoleImage(roleId, { skinPackId: previewValue });
  const [kind, variant] = previewValue.split(":");
  if (kind === "seasonal" && isSeasonalEventId(variant)) {
    const src = seasonalImages[variant]?.[roleId];
    if (src) return { src, source: "seasonal", variant };
  } else if (kind === "dynamic" && isFlexibleSkinVariant(variant)) {
    const src = flexibleImages[roleId]?.[variant];
    if (src) return { src, source: "dynamic", variant };
  }
  return { src: ROLES[roleId].image, source: "default" };
}

export function getRulebookSkinOptions(
  roleId: RoleId,
  language: Language,
  skinPackId: SkinPackId = "default",
): RulebookSkinOption[] {
  const labels = getTranslation(language).ui.skinPacks;
  const seasonalOptions = SEASONAL_EVENT_ORDER
    .filter((eventId) => !!seasonalImages[eventId]?.[roleId])
    .map<RulebookSkinOption>((eventId) => ({
      value: `seasonal:${eventId}`,
      label: labels.seasonals[eventId],
    }));
  const flexibleOptions = Object.keys(flexibleImages[roleId] ?? {}).filter(isFlexibleSkinVariant)
    .map<RulebookSkinOption>((variant) => ({
      value: `dynamic:${variant}`,
      label: labels.flexible[variant],
    }));
  const options: RulebookSkinOption[] = [{ value: "device", label: labels.packs[skinPackId] }];
  if (skinPackId !== "default") options.push({ value: "default", label: labels.packs.default });
  options.push(...seasonalOptions);
  if (thiercelieuxImages[roleId] && skinPackId !== "thiercelieux") {
    options.push({ value: "thiercelieux", label: labels.packs.thiercelieux });
  }
  options.push(...flexibleOptions);
  return options.length > 1 ? options : [];
}

function resolveFlexibleVariant(
  roleId: RoleId,
  flexible: ResolveRoleImageOptions["flexible"],
): FlexibleSkinVariant | null {
  if (!flexible || !flexibleImages[roleId]) return null;
  const effects = normalizeStatusEffectSet(flexible.effects);
  const objectiveRoleId = flexible.objectiveRoleId ?? null;
  const isEvil = hasEvilObjective(objectiveRoleId, effects);

  // Traveller alignment is private. A dynamic card is therefore returned only
  // when the caller deliberately supplies private flexible-role context.
  if (TRAVELLER_ROLES.includes(roleId)) return isEvil ? "evil" : "good";

  // These characters choose their side on night two. Their own role ID (or
  // missing phone metadata) does not mean they have already joined Villagers.
  const isPendingObjective = objectiveRoleId === "a02"
    || ((objectiveRoleId === "f01" || objectiveRoleId === "f02") && (flexible.nightNumber ?? 1) < 2);
  const hasGoodObjective = !!objectiveRoleId && !isPendingObjective;

  if (roleId === "a02") {
    if (objectiveRoleId === "s02") return "solo";
    if (isEvil) return "evil";
    return hasGoodObjective ? "good" : null;
  }

  if (roleId === "f01" || roleId === "f02") {
    if (isEvil) return "evil";
    return hasGoodObjective || (flexible.nightNumber ?? 1) >= 2 ? "good" : null;
  }

  if (roleId === "l03") {
    // A corrupted Sister's art represents her transformation history.
    return hasEvilObjectiveMarker(objectiveRoleId, effects) ? "evil" : null;
  }

  return null;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return startOfDay(next);
}

function isWithinDays(day: Date, center: Date, daysBefore: number, daysAfter: number): boolean {
  return day >= addDays(center, -daysBefore) && day <= addDays(center, daysAfter);
}

function isNewYearsSeason(day: Date): boolean {
  return (day.getMonth() === 11 && day.getDate() >= 25) || (day.getMonth() === 0 && day.getDate() <= 8);
}

function isChristmasSeason(day: Date): boolean {
  if (day.getMonth() === 0 && day.getDate() <= 6) return true;
  if (day.getMonth() !== 11) return false;
  return day >= getAdventStart(day.getFullYear());
}

function getAdventStart(year: number): Date {
  const christmas = new Date(year, 11, 25);
  const lastSundayBeforeChristmas = addDays(christmas, -christmas.getDay());
  return addDays(lastSundayBeforeChristmas, -21);
}

function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month, day);
}
