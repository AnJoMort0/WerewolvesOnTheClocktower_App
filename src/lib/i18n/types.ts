import type { RoleId } from "@/lib/roles";
import type { StatusEffect } from "@/lib/effects";
import type { LocalizedNightScripts, ScriptLine } from "@/lib/nightScript";

export const SUPPORTED_LANGUAGES = [
  { code: "pt", label: "Português" },
  { code: "fr", label: "Français" },
  { code: "en", label: "English" },
] as const;

export type Language = typeof SUPPORTED_LANGUAGES[number]["code"];

const SUPPORTED_LANGUAGE_CODES = new Set<string>(SUPPORTED_LANGUAGES.map(({ code }) => code));

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && SUPPORTED_LANGUAGE_CODES.has(value);
}

export function coerceLanguage(value: unknown, fallback: Language = "pt"): Language {
  return isLanguage(value) ? value : fallback;
}

/** All status effect IDs known to the app. */
export type EffectKey = StatusEffect;

export type WinKind = "village" | "werewolves" | "lovers" | "whiteWolf" | "secretLover" | "tie";

export interface ToastStrings {
  /** Templates support {name}, {n} */
  errAddPlayer: string;
  errRemovePlayer: string;
  okPlayerRemoved: string;
  okRolesAssigned: string;
  okRolesSent: string;
  okChangesSent: string;
  okNightEnded: string;        // "Noite {n} terminada. Amanheceu!"
  errAllSeated: string;
  errMinPlayers: string;
  warnDuplicateName: string;
  genericError: string;
  warnHunterMissing: string;
  warnSecretLoverMissing: string;
  warnLittleRedWithoutHunter: string;
  warnSecretLoverWithoutCupid: string;
  warnWitchPoisonedImmune: string;
  warnWolvesPoisoned: string;
  warnShamanPoisoned: string;
  warnShamanUsedAll: string;
  warnAngelUsedAll: string;
  warnParanoidUsedAll: string;
  warnLittleRedImmune: string;
  warnImmune: string;          // "{name} está imune!"
  infoUsedOnetime: string;     // "{name} usou a Imunidade Única!"
  warn2Lovers: string;
  warn2Enemies: string;
  warnCupidPoisoned: string;
  warnThiefPoisoned: string;
  warnProphetPoisoned: string;
  warnShamanOnlyDead: string;
  warnDevoutServantPoisoned: string;
  infoKnightPoisoned: string;  // "...{name} foi infetado com Tétano."
  infoKnightDied: string;
  infoKnightExecuted: string;
  infoExecuted: string;           // "{name} foi executado!"
  infoSleepwalkerPoisoned: string;  // "O Sonâmbulo está envenenado. Hóspede aplicado a {name}."
  infoSaviourPoisoned: string;
  infoPiromaniacPoisoned: string;
  infoAngelPoisoned: string;
  infoParanoidPoisoned: string;
  infoVintnerPoisoned: string;
  infoBornFireWolf: string;       // "{name} (Lobisomem) foi incendiado e morreu!"
  infoAdoptiveDadDied: string;
  infoBrothersSaved: string;
  okGraveRobber: string;
  errGraveRobberOnlyRedX: string;
  warnGraveRobberPoisoned: string;
  warnAllSpied: string;
  warnNoLimitedRoles: string;
  warnNoTargets: string;
  okShamanResurrected: string;
  errShamanDragOnlyDead: string;
  okDevoutServantResurrected: string;
  errDevoutServantDragOnlyDead: string;
  okJoinLinkCopied: string;
  okRoomReset: string;
  okRoomEnded: string;
  okCleanupOldRooms: string;
  errRoomAction: string;
  errClipboard: string;
  errGraveRobberOnlyGhost: string;
}

export interface ValidationWarningStrings {
  spyNeedsAbsentRole: string;
  essentialMissing: string;     // "{label} em falta!"
  fewWerewolves: string;        // "Poucos Lobisomens ({n}/{expected})"
  duplicateRole: string;
  littleRedNeedsHunter: string;
  secretLoverNeedsCupid: string;
  sistersCount: string;           // "Irmãs precisam de exatamente 2 jogadoras (tem {n})!"
  brothersCount: string;
  tooManyEnemies: string;
  tooManyLovers: string;
}

interface WinLabelStrings {
  village: string;
  werewolves: string;
  lovers: string;
  whiteWolf: string;
  secretLover: string;
  tie: string;
}

export interface GameOverStrings {
  victory: string;
  defeat: string;
  winTitle: string;          // "Fim de Jogo"
  winSubtitlePrefix: string; // "Vitória de: "
  confirmEndGame: string;
  endGameQuestion: string;   // "A condição '{label}' foi atingida. Terminar o jogo?"
  accept: string;
  decline: string;
  manualGameOver: string;
  selectWinCondition: string;
  selectTieWinners: string;
}

interface CharacterGeneratorStrings {
  open: string;
  title: string;
  subtitle: string;
  players: string;
  previewMessage: string;
  backToCards: string;
  lockHint: string;
  generate: string;
  regenerate: string;
  autoFix: string;
  copyAllRich: string;
  copyAllText: string;
  copyRich: string;
  copyText: string;
  copied: string;
  copiedFallback: string;
  seatConflict: string;
  removeGroup: string;
  addSeats: string;
  empty: string;
  invalid: string;
  ready: string;                  // Supports {count}
  player: string;                 // Supports {index}
  message: string;                // Supports {id}, {name}
  messageWithRulebook: string;    // Supports {id}, {name}, {url}
  rulebook: string;
  richMessagePrefix: string;
  scriptTitle: string;
  clearScript: string;
  permanentScriptLine: string;
  noScriptLines: string;
  firstNight: string;
  secondNight: string;
  normalNight: string;
  warnings: string;
}

type GameLogPhaseKey = "setup" | "night" | "day" | "tribunal" | "game-over";
type GameLogActionKey =
  | "phase"
  | "kill"
  | "execute"
  | "resurrect"
  | "poison"
  | "illusion"
  | "effect_add"
  | "role_change"
  | "traveller_join"
  | "traveller_power"
  | "role_action"
  | "game_over";

interface GameLogStrings {
  title: string;
  runtime: string;
  finalCircle: string;
  empty: string;
  clearHighlight: string;
  selected: string;
  system: string;
  village: string;
  hideEvent: string;
  unknownPlayer: string;
  noRole: string;
  permanentDeath: string;
  gypsyPoisonStolen: string;      // Supports {name}
  travellerGamblerGuess: string; // Supports {role}, {players}, and {result}
  travellerGuessCorrect: string;
  travellerGuessIncorrect: string;
  cubSecondHunt: string;
  travellerGunslingerShot: string;
  travellerDevilsAdvocate: string;
  travellerBoneCollectorCopy: string;
  investigatorCount: string;
  washerwomanResult: string;
  swanCount: string;
  bureaucratUse: string;
  bureaucratUseReversed: string;
  phaseLabels: Record<GameLogPhaseKey, string>;
  actionLabels: Record<GameLogActionKey, string>;
}

interface RoomDisplayStrings {
  showAllRoles: string;
  hideAllRoles: string;
  title: string;
  waiting: string;
  log: string;
  rulebook: string;
  fullscreen: string;
  exitFullscreen: string;
  night: string;
  day: string;
  tribunal: string;
}

type SkinPackLabelKey = "default" | "thiercelieux";
type SeasonalLabelKey = "valentines" | "gaudete" | "laetare" | "advent" | "lent" | "passion" | "pentecost" | "carnival" | "christmas" | "easter" | "mayforth" | "halloween" | "new_years";
type FlexibleSkinLabelKey = "good" | "evil" | "solo";

interface SkinPackStrings {
  seasonalToggle: string;
  flexibleToggle: string;
  selector: string;
  packs: Record<SkinPackLabelKey, string>;
  seasonals: Record<SeasonalLabelKey, string>;
  flexible: Record<FlexibleSkinLabelKey, string>;
}

interface RulebookUiStrings {
  fallbackMessage: string;
  objectiveLabel: string;
  skinPreviewLabel: string;
  currentSkin: string;
  nightScript: {
    title: string;
    firstNight: string;
    secondNight: string;
    normalNight: string;
  };
}

interface NightScriptUiStrings {
  dogArticle: string;
  dogHousemaidDistance: string;
  boyIllusion: string;
  mimeOnlyLines: Partial<Record<RoleId, ScriptLine>>;
}

interface GMRoomStrings {
  gameLog: string;
  roomDisplay: string;
  checkpointIncompatible: string;
  checkpointStale: string;
  checkpointUpdated: string;
  recoverGM: string;
}

interface TravellerUiStrings {
  joinTitle: string;
  joinDescription: string;
  requestJoin: string;
  requestPending: string;
  requestDenied: string;
  add: string;
  qrTitle: string;
  qrDescription: string;
  requestTitle: string;
  requestDescription: string;
  setupTitle: string;
  alignmentVillager: string;
  chooseAlignment: string;
  alignmentEvil: string;
  revealVillagerTitle: string;
  revealEvilTitle: string;
  revealVillagerBody: string;
  revealEvilBody: string;
  revealWerewolves: string;
  understood: string;
  waitingPlacement: string;
  placeInstruction: string;
  publicRole: string;
  exileVotes: string;
  actionExile: string;
  infoExiled: string;
}

/** Short reusable labels for buttons and binary results. */
export interface CommonActionStrings {
  expand: string;
  collapse: string;
  open: string;
  close: string;
  reopen: string;
  minimize: string;
  yes: string;
  no: string;
  see: string;
  choose: string;
  confirm: string;
  accept: string;
  deny: string;
  ignore: string;
  save: string;
  enter: string;
  exit: string;
}

/** Static translatable UI strings. */
export interface UIStrings {
  beginnerPlayer: { toggle: string; warning: string; conflict: string };
  gmControls: { room: string; presentation: string; victory: string; reference: string; pendingAssignments: string; playerDevice: string };
  information: { cleanClothes: string; confused: string; nonePoisoned: string };
  actions: CommonActionStrings;
  monkeyReveal: { noCard: string };
  foxReveal: {
    ranAway: string;
    confused: string;
  };
  // GM script phone controls, player night modes, and hunt approval dialog.
  phoneActions: {
    niceKid: string; naughtyKid: string;
    alignmentChanged: string; alignmentUnchanged: string;
    colossusInstructions: string;
    huntVotes: string;
    killManually: string;
    hunt: string;
    allies: string;
    poison: string;
    shaman: string;
    web: string;
    curse: string;
    priest: string;
    sleepwalker: string;
    soldier: string;
    chooseOnePlayer: string;
    chooseTwoPlayers: string;
    chooseOneOrTwoPlayers: string;
    chooseCharacter: string;
    selectedTarget: string;
    resolvedTarget: string;
    noTargetSelected: string;
    noCharacterSelected: string;
    waiting: string;
    reconnecting: string;
    huntRequest: string;
    soloHuntRequest: string;
    priestRequest: string;
    selection: string;
    assassinationComplete: string;
    huntComplete: string;
    selectionComplete: string;
    ignoredComplete: string;
    gamblerWrong: string;
    gamblerLongPath: string;
    cursedNotice: string;
  };
  travellers: TravellerUiStrings;
  appTitle: string;
  appTagline: string;
  byline: string;
  playerRecovery: {
    returnPlayer: string;
    newPlayer: string;
    instructions: string;
    confirmTitle: string;
    confirmDescription: string;
    notFound: string;
    ambiguous: string;
  };
  home: {
    joinRoom: string;
    createBeginnerRoom: string;
    skins: string;
    playWithoutDevices: string;
    analogDescription: string;
    recoverDescription: string;
    cancel: string;
  };
  createRoom: string;
  installApp: string;
  installAppUnavailable: string;
  scanQr: string;
  qrScannerTitle: string;
  qrScannerInstructions: string;
  qrScannerUpload: string;
  qrScannerCameraError: string;
  qrScannerInvalid: string;
  orJoin: string;
  roomCode: string;
  language: string;
  loading: string;
  players: string;
  night: string;
  day: string;
  tribunal: string;
  nightFalls: string;
  scriptOfNight: string;
  endNight: string;
  nextNight: string;
  startTribunal: string;
  firstNight: string;
  secondNightStart: string;
  yourRole: string;
  keepSecret: string;
  showRole: string;
  holdToShowRole: string;
  hideRole: string;
  assassinate: string;
  resurrectPlayer: string;
  changeWeb: string;
  copyLastDeadPlayer: string;
  stopCopying: string;
  assassinationMode: string;
  resurrectionMode: string;
  webMode: string;
  assassinationChooseTarget: string;
  resurrectionChooseTarget: string;
  webChooseTarget: string;
  assassinationRequestPending: string;
  assassinationRequestError: string;
  gmPlayerActionTitle: string;
  gmT11AssassinationRequest: string;
  gmT11AssassinationComplete: string;
  doomsayerConfirm: string;
  gmV10AssassinationRequest: string;
  gmV18ResurrectionRequest: string;
  gmT09ResurrectionRequest: string;
  gmT09ResurrectionComplete: string;
  gmV23WebRequest: string;
  gmT05CopyRequest: string;
  gmV10AssassinationComplete: string;
  gmV18ResurrectionComplete: string;
  gmV23WebComplete: string;
  gmT05CopyComplete: string;
  gmPlayerActionDenied: string;
  gmT05CopyDenied: string;
  sessionEnded: string;
  sessionEndedDesc: string;
  roomClosed: string;
  backHome: string;
  waitingGame: string;
  gmAssigning: string;
  diedTonightSingular: string;
  diedTonightPlural: string;
  votesNeeded: string;
  alivePlayers: string;
  eligibleVoters: string;
  dayTimerEnded: string;
  tribunalTimerEnded: string;
  timeUp: string;
  startTimer: string;
  timerPaused: string;
  pauseTimer: string;
  resetTimer: string;
  addMinute: string;
  subtractMinute: string;
  completeScriptLine: string;
  revealVampireWolfTitle: string;
  revealVampireWolfSubtitle: string;
  revealLittleGirlTitle: string;
  revealLittleGirlSubtitle: string;
  revealLamplighterTitle: string;
  revealLamplighterSubtitle: string;
  revealFortuneTellerTitle: string;
  revealFortuneTellerSubtitle: string;
  revealManual: string;
  unknown: string;
  execution: string;
  littleGirlSoldier: string;
  loverSuicide: string;
  littleGirlSuicide: string;
  littleGirlWerewolves: string;
  gameMaster: string;
  playersInRoom: string;
  playersHeader: string;
  rolesAssignmentHeader: string;
  confirmAndAssign: string;
  rerollRoster: string;
  rerollConfirm: string;
  sendRolesToPlayers: string;
  confirmChanges: string;
  advancedCharacters: string;
  addPreferredRole: string;
  preferredRoleHint: string;
  normalMode: string;
  gameMode: string;
  gameModeDragHint: string;
  beginnerMode: string;
  completeRulebook: string;
  inspectObservations: string;
  devTestPlayers: string;
  developmentMode: string;
  disableDevelopmentMode: string;
  narratorEmblem: string;
  waitingForPlayers: string;
  devTestPlayersAdded: string;
  rulebook: string;
  spiderEyeReveal: string;
  spyEyeReveal: string;
  secretLoverCheckboxLabel: string;
  spiderConfused: string;       // "A {Aranha} está confusa." / "L'{Araignée} est confuse."
  shareCodeOrAdd: string;
  allSeated: string;
  emptySeat: string;
  insertAfterSeat: string;
  showQR: string;
  roomLabel: string;
  yourName: string;
  roomNotFound: string;
  roomLoadError: string;
  retry: string;
  gameAlreadyStarted: string;
  copyJoinLink: string;
  resetRoom: string;
  resetRoomConfirm: string;
  endRoom: string;
  endRoomConfirm: string;
  cleanupConfirm: string;
  cleanupOldRooms: string;
  secretModeActive: string;
  appearsGood: string;
  hideScreen: string;
  showSensitiveScreen: string;
  ready: string;
  connected: string;
  disconnected: string;
  addPlayer: string;
  seatNext: string;
  addPlayerPlaceholder: string;
  actionPoison: string;
  turnEvil: string;
  turnVillager: string;
  turnSolo: string;
  removeAlignmentChange: string;
  actionKill: string;
  deathCorrectionNeeded: string;
  relationshipCorrectionNeeded: string;
  attackSave: string;
  attackOutcomes: Record<"prevented" | "successful" | "saved" | "reverted", string>;
  manualOverride: string;
  contextActions: string;
  contextManual: string;
  contextPermaKill: string;
  contextProtection: string;
  contextRelationship: string;
  contextEffects: string;
  contextPowerBlockers: string;
  contextClothing: string;
  contextVotes: string;
  contextSpider: string;
  contextCopy: string;
  contextObjective: string;
  contextTribunal: string;
  revertAction: string;
  executionRedHoodContext: string;
  jesterVoters: string;
  jesterAccuser: string;
  jesterNoAccuser: string;
  jesterEligible: string;
  finalizedCorrectionPending: string;
  actionExecute: string;
  actionIllusion: string;
  actionPermaDeath: string;
  actionResurrect: string;
  removePrefix: string;
  removePoison: string;
  removeIllusion: string;
  /** Status effect labels */
  effectLabels: Record<EffectKey, string>;
  toasts: ToastStrings;
  validations: ValidationWarningStrings;
  winLabels: WinLabelStrings;
  gameOver: GameOverStrings;
  uses: string;             // "Usos:" / "Utilisations :"
  powerExhausted: string;   // "Poder esgotado" / "Pouvoir épuisé"
  powerUsed: string;
  keepsPowers: string;      // "Mantém os poderes"
  angelReturnQueued: string;
  diedOfTetanus: string;    // "morreu de Tétano." (used in tribunal lines)
  diedSimple: string;       // "morreu."
  has2VotesAgainst: string; // "tem 2 votos contra."
  votesDouble: string;      // "vota a dobrar."
  noVote: string;           // "não tem voto."
  bureaucratPoisoned: string;
  currentObjective: string;
  objectiveSupportWhiteWolf: string;
  objectiveSupportSecretLover: string;
  objectiveLovers: string;
  objectiveEvilBeing: string;
  objectiveWerewolf: string;
  objectiveVillage: string;
  objectiveWhiteWolf: string;
  objectiveSecretLover: string;
  dogCopyLabel: string;
  dogActorChooseIdolNotice: string;

  // Larger UI groups. These keep component/page copy in i18n instead of local maps.
  characterGenerator: CharacterGeneratorStrings;
  gameLog: GameLogStrings;
  roomDisplay: RoomDisplayStrings;
  skinPacks: SkinPackStrings;
  rulebookUi: RulebookUiStrings;
  nightScript: NightScriptUiStrings;
  gmRoom: GMRoomStrings;
}

export interface ScriptDynamicStrings {
  secretLoverCallOnly: string;
  secretLoverBetrayed: string;
  bearGrowl: string;
  bearSilent: string;
  bearConfused: string;
  crowReveal: string;
  crowConfused: string;
  bunnyHeard: string;
  bunnyNothing: string;
  bunnyConfused: string;
  werewolvesAttackFails: string;
  whiteWolfSoloKill: string;
  priestAsleep: string;
}

export interface Translation {
  roleLabels: Record<RoleId, string>;
  scripts: LocalizedNightScripts;
  scriptDynamic: ScriptDynamicStrings;
  ui: UIStrings;
}
