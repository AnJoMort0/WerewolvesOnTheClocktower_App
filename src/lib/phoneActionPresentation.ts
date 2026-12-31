import {
  Baby,
  BadgeMinus,
  Bone,
  Church,
  Crosshair,
  Dices,
  Eye,
  Flame,
  FlaskConical,
  Heart,
  HeartCrack,
  Moon,
  PawPrint,
  SearchCheck,
  Shirt,
  ShieldCheck,
  ShieldPlus,
  Shovel,
  Star,
  Telescope,
  Users,
  Vote,
  WandSparkles,
  Skull,
  Waypoints,
  Wine,
  type LucideIcon,
} from "lucide-react";
import { PHONE_MODE, type PhoneMode } from "@/lib/phoneActionModes";
import { getRoleActionPhoneConfig, isRoleActionPhoneMode, type RoleActionPhoneMode } from "@/lib/phoneActions";
import type { Translation } from "@/lib/i18n";
import adoptiveDadIcon from "@/assets/display/icons/adoptive_dad.webp";
import asleepIcon from "@/assets/display/icons/asleep.webp";
import assassinateIcon from "@/assets/display/icons/assassinate.webp";
import burnedIcon from "@/assets/display/icons/burned.webp";
import cardSwitchIcon from "@/assets/display/icons/card_switch.webp";
import cursedIcon from "@/assets/display/icons/cursed.webp";
import dugUpIcon from "@/assets/display/icons/dug_up.webp";
import enemyIcon from "@/assets/display/icons/enemy.webp";
import evilBeingIcon from "@/assets/display/icons/evil_being.webp";
import ghostProphecyIcon from "@/assets/display/icons/ghost_prophecy.webp";
import ghostResurrectIcon from "@/assets/display/icons/ghost_resurrect.webp";
import idolIcon from "@/assets/display/icons/idol.webp";
import illusionIcon from "@/assets/display/icons/illusion.webp";
import immunityExecutionIcon from "@/assets/display/icons/immunity_execution.webp";
import immunityFullIcon from "@/assets/display/icons/immunity_full.webp";
import inspectIcon from "@/assets/display/icons/inspect.webp";
import loverIcon from "@/assets/display/icons/lover.webp";
import ownerIcon from "@/assets/display/icons/owner.webp";
import pointIcon from "@/assets/display/icons/point.webp";
import poisonedIcon from "@/assets/display/icons/poisoned.webp";
import soldierIcon from "@/assets/display/icons/soldier.webp";
import voteAgainstIcon from "@/assets/display/icons/vote_against.webp";
import voteRevokedIcon from "@/assets/display/icons/vote_revoked.webp";
import webbedIcon from "@/assets/display/icons/webbed.webp";
import werewolfIcon from "@/assets/display/icons/werewolf.webp";

type PhoneActionPresentation = {
  icon: LucideIcon;
  iconClass: string;
  artwork?: string;
};

/** Shared visual language for night-script buttons and their action screens. */
export const PHONE_ACTION_PRESENTATION: Record<PhoneMode, PhoneActionPresentation> = {
  [PHONE_MODE.SANTA_DELIVER]: { icon: ShieldPlus, iconClass: "text-gold", artwork: pointIcon },
  [PHONE_MODE.SHEPHERD_COMPARE]: { icon: Eye, iconClass: "text-sky-300", artwork: inspectIcon },
  [PHONE_MODE.WEREWOLF_SEER_SAVE]: { icon: Eye, iconClass: "text-blue-400", artwork: inspectIcon },
  [PHONE_MODE.VAMPIRE_WEREWOLF_TURN]: { icon: Moon, iconClass: "text-red-400", artwork: werewolfIcon },
  [PHONE_MODE.HARLOT_CONVERT]: { icon: Heart, iconClass: "text-pink-400", artwork: cardSwitchIcon },
  [PHONE_MODE.WEREWOLF_HUNT]: { icon: Crosshair, iconClass: "text-red-400", artwork: assassinateIcon },
  [PHONE_MODE.WEREWOLF_ALLIES]: { icon: Users, iconClass: "text-gold", artwork: evilBeingIcon },
  [PHONE_MODE.EVIL_WITCH_POISON]: { icon: FlaskConical, iconClass: "text-green-400", artwork: poisonedIcon },
  [PHONE_MODE.SHAMAN_SAVE]: { icon: ShieldPlus, iconClass: "text-moon", artwork: ghostResurrectIcon },
  [PHONE_MODE.MONKEY_TAMER_REVEAL]: { icon: Eye, iconClass: "text-sky-300", artwork: inspectIcon },
  [PHONE_MODE.FOX_TAMER_CHECK]: { icon: PawPrint, iconClass: "text-amber-400", artwork: inspectIcon },
  [PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK]: { icon: SearchCheck, iconClass: "text-sky-300", artwork: inspectIcon },
  [PHONE_MODE.WASHERWOMAN_CHECK]: { icon: Shirt, iconClass: "text-cyan-300", artwork: inspectIcon },
  [PHONE_MODE.GYPSY_POISON_CHECK]: { icon: SearchCheck, iconClass: "text-purple-300", artwork: inspectIcon },
  [PHONE_MODE.PYROMANIAC_BURN]: { icon: Flame, iconClass: "text-orange-400", artwork: burnedIcon },
  [PHONE_MODE.SPIDER_TAMER_WEB]: { icon: Waypoints, iconClass: "text-cyan-400", artwork: webbedIcon },
  [PHONE_MODE.MOTHER_OF_WEREWOLVES_CURSE]: { icon: Skull, iconClass: "text-fuchsia-300", artwork: cursedIcon },
  [PHONE_MODE.PRIEST_CONFESSION]: { icon: Church, iconClass: "text-amber-200", artwork: inspectIcon },
  [PHONE_MODE.SLEEPWALKER_VISIT]: { icon: Moon, iconClass: "text-blue-300", artwork: asleepIcon },
  [PHONE_MODE.COLOSSUS_RETALIATION]: { icon: Crosshair, iconClass: "text-red-400", artwork: assassinateIcon },
  [PHONE_MODE.HUNTER_ASSASSINATION]: { icon: Crosshair, iconClass: "text-red-400", artwork: assassinateIcon },
  [PHONE_MODE.SOLDIER_ASSASSINATION]: { icon: Crosshair, iconClass: "text-red-400", artwork: assassinateIcon },
  [PHONE_MODE.WHITE_WEREWOLF_ASSASSINATION]: { icon: Crosshair, iconClass: "text-red-400", artwork: assassinateIcon },
  [PHONE_MODE.JESTER_ASSASSINATION]: { icon: Crosshair, iconClass: "text-red-400", artwork: assassinateIcon },
  [PHONE_MODE.VIGILANTE_ASSASSINATION]: { icon: Crosshair, iconClass: "text-red-400", artwork: assassinateIcon },
  [PHONE_MODE.CAPTAIN_APPOINT_SOLDIER]: { icon: ShieldPlus, iconClass: "text-blue-300", artwork: soldierIcon },
  [PHONE_MODE.VILLAGE_ELDER_ASSIGN_VOTES]: { icon: Vote, iconClass: "text-amber-300", artwork: voteAgainstIcon },
  [PHONE_MODE.SAVIOUR_PROTECT]: { icon: ShieldCheck, iconClass: "text-emerald-300", artwork: immunityFullIcon },
  [PHONE_MODE.PROPHET_MARK]: { icon: Telescope, iconClass: "text-violet-300", artwork: ghostProphecyIcon },
  [PHONE_MODE.VINTNER_POISON]: { icon: Wine, iconClass: "text-purple-300", artwork: poisonedIcon },
  [PHONE_MODE.EVIL_CUPID_PAIR]: { icon: HeartCrack, iconClass: "text-rose-400", artwork: enemyIcon },
  [PHONE_MODE.EVIL_CUPID_REPLACE]: { icon: HeartCrack, iconClass: "text-rose-400", artwork: enemyIcon },
  [PHONE_MODE.CUPID_PAIR]: { icon: Heart, iconClass: "text-pink-300", artwork: loverIcon },
  [PHONE_MODE.THIEF_REVOKE_VOTE]: { icon: BadgeMinus, iconClass: "text-slate-300", artwork: voteRevokedIcon },
  [PHONE_MODE.WOLF_DOG_CHOOSE_OWNER]: { icon: Bone, iconClass: "text-orange-200", artwork: ownerIcon },
  [PHONE_MODE.ACTOR_CHOOSE_IDOL]: { icon: Star, iconClass: "text-yellow-300", artwork: idolIcon },
  [PHONE_MODE.ACTOR_CHANGE_IDOL]: { icon: Star, iconClass: "text-yellow-300", artwork: idolIcon },
  [PHONE_MODE.GRAVE_ROBBER_SWAP]: { icon: Shovel, iconClass: "text-stone-300", artwork: dugUpIcon },
  [PHONE_MODE.ILLUSIONIST_HIDE]: { icon: WandSparkles, iconClass: "text-fuchsia-300", artwork: illusionIcon },
  [PHONE_MODE.SECRET_LOVER_CHECK]: { icon: Heart, iconClass: "text-pink-300", artwork: inspectIcon },
  [PHONE_MODE.WILD_CHILD_CHOOSE_PARENT]: { icon: Baby, iconClass: "text-lime-300", artwork: adoptiveDadIcon },
  [PHONE_MODE.DEVOUT_SERVANT_SAVE]: { icon: ShieldCheck, iconClass: "text-emerald-300", artwork: ghostResurrectIcon },
  [PHONE_MODE.GAMBLER_GUESS]: { icon: Dices, iconClass: "text-violet-300", artwork: inspectIcon },
  [PHONE_MODE.DEVIL_ADVOCATE_PROTECT]: { icon: ShieldCheck, iconClass: "text-indigo-300", artwork: immunityExecutionIcon },
};

export function getPhoneActionTitle(mode: PhoneMode, { roleLabels, ui }: Translation): string {
  if (mode === PHONE_MODE.SOLDIER_ASSASSINATION) return ui.phoneActions.soldier;
  if (isRoleActionPhoneMode(mode)) return roleLabels[getRoleActionPhoneConfig(mode).roleId];
  const titles: Record<Exclude<PhoneMode, RoleActionPhoneMode>, string> = {
    [PHONE_MODE.WEREWOLF_HUNT]: ui.phoneActions.hunt,
    [PHONE_MODE.WEREWOLF_ALLIES]: ui.phoneActions.allies,
    [PHONE_MODE.EVIL_WITCH_POISON]: ui.phoneActions.poison,
    [PHONE_MODE.SHAMAN_SAVE]: ui.phoneActions.shaman,
    [PHONE_MODE.MONKEY_TAMER_REVEAL]: roleLabels.v26,
    [PHONE_MODE.FOX_TAMER_CHECK]: roleLabels.v04,
    [PHONE_MODE.PRIVATE_INVESTIGATOR_CHECK]: roleLabels.v29,
    [PHONE_MODE.WASHERWOMAN_CHECK]: roleLabels.a07,
    [PHONE_MODE.GYPSY_POISON_CHECK]: roleLabels.v12,
    [PHONE_MODE.SPIDER_TAMER_WEB]: roleLabels.v23,
    [PHONE_MODE.PRIEST_CONFESSION]: roleLabels.v25,
    [PHONE_MODE.SLEEPWALKER_VISIT]: roleLabels.v16,
    [PHONE_MODE.COLOSSUS_RETALIATION]: roleLabels.v27,
    [PHONE_MODE.GAMBLER_GUESS]: roleLabels.t02,
  };
  return titles[mode];
}
