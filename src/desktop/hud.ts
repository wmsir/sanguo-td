import {
  ACHIEVEMENT_DEFS,
  AchievementCategory,
  AchievementDef
} from '../data/achievements';
import {
  BUILDING_DEFS,
  BUILDING_LIST,
  DifficultyMode,
  getBuildingTierSpec,
  getDifficultyConfig
} from '../data/buildings';
import {
  ALL_HERO_IDS,
  ALL_STORY_CAMPAIGN_IDS,
  CAMPAIGNS,
  MAP_THEME_LIST,
  TERRAIN_META
} from '../data/campaigns';
import { COMBO_DEFS } from '../data/combos';
import { ENDGAME_CHALLENGES } from '../data/endgameChallenges';
import { getStreakDamageBonusPct } from '../hud/viewModel';
import {
  CONCRETE_DEV_MAP_ARCHETYPES,
  DEV_MAP_ARCHETYPE_MAP,
  DEV_MAP_ARCHETYPES,
  formatMapSeed,
  randomDevMapSeed
} from '../data/devMapGenerator';
import {
  FORGE_COST_COINS,
  formatGearStats,
  GEAR_LIST,
  GEAR_RARITY_META,
  GearSlot
} from '../data/equipment';
import { HERO_DEFS, HERO_LIST } from '../data/heroes';
import { HeroVoiceDef } from '../data/heroVoices';
import {
  getSiegeScenario,
  SIEGE_SCENARIO_LIST,
  SiegeRole,
  SiegeScenarioId
} from '../data/siegeScenarios';
import { STRATAGEM_POOL } from '../data/stratagems';
import { BGM_THEME_LABELS, BgmTheme, resolveStageBgmTheme, sound } from '../engine/audio';
import {
  FORMATION_PRESETS,
  FORMATION_PRESET_LIST,
  GameEngine,
  TROOP_CLASS_META,
  TROOP_ORDER_META,
  TROOP_QUICK_ACTION_OPTIONS,
  TROOP_SAFE_HOTKEYS
} from '../engine/game';
import {
  isOnlinePvpMode,
  isPvpMode,
  PVP_EMOTE_LIST,
  PvpEmoteId,
  PvpModeVariant,
  RAID_LIST
} from '../engine/pvpProtocol';
import {
  BRIDGE_REPAIR_GRAIN,
  BRIDGE_REPAIR_IRON,
  DIPLOMACY_CONFIG,
  MANDATE_DEFS
} from '../engine/rivalAi';
import {
  DAILY_SUPPLY_BASE_COINS,
  DAILY_SUPPLY_BASE_IRON,
  exportSaveJsonFileContent,
  getAchievementProgress,
  importSaveJsonFileContent,
  RenderQuality,
  resetActiveProfileSave,
  saveStore
} from '../engine/storage';
import { applyI18nToDocument, getLocale, Locale, setLocale, t } from '../i18n';
import {
  formatLocalizedGearStats,
  getBuildingText,
  getCampaignText,
  getComboText,
  getEndgameText,
  getEnemyKindLabel,
  getGearRarityLabel,
  getGearSlotLabel,
  getGearText,
  getHeroText,
  getStratagemText,
  getTerrainText,
  localizeRuntimeText
} from '../i18n/dataLocale';
import { AuthStatus, fwptAuth } from '../net/fwptAuth';
import type { ConnectionStatus, MultiplayerManager } from '../net/p2p';
import { steamBridge } from '../platform/steamBridge';
import type { EndgameChallengeId } from '../platform/wxBridge';
import { assets } from '../render/assets';
import {
  ArmySelectClassId,
  BuildingId,
  CampaignId,
  ComboId,
  DevMapArchetypeId,
  DiplomaticFactionId,
  HeroId,
  MandatePickerOption,
  MapTheme,
  TroopClassId,
  TroopOrder,
  TroopQuickActionKind
} from '../types';

const CLASSIC_LORD_NAMES_ZH = [
  '逍遥侯',
  '破虏将军',
  '锦帆游侠',
  '卧龙居士',
  '镇北将军',
  '沧海霸主',
  '铁血都督',
  '凌烟阁主'
] as const;

const CLASSIC_LORD_NAMES_EN = [
  'Free Marquis',
  'Storm Lord',
  'Jade Corsair',
  'Dragon Sage',
  'North Marshal',
  'Sea Sovereign',
  'Iron Viceroy',
  'Cloud Regent'
] as const;

const ELEMENT_LABELS: Record<string, string> = {
  wind: '风',
  fire: '火',
  water: '水',
  lightning: '雷',
  support: '统帅',
  physical: '破甲'
};

const ELEMENT_LABELS_EN: Record<string, string> = {
  wind: 'Wind',
  fire: 'Fire',
  water: 'Water',
  lightning: 'Volt',
  support: 'Support',
  physical: 'Break'
};

function getElementLabel(element: string): string {
  return getLocale() === 'en-US'
    ? ELEMENT_LABELS_EN[element] ?? element
    : ELEMENT_LABELS[element] ?? element;
}

const MODE_GUIDE_STORAGE_PREFIX = 'sanguo_td_v4_guide_seen_';
type CodexTabId = 'elements' | 'boss' | 'specialists' | 'hotkeys';

function formatMinSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export class HudManager {
  private activeTab: 'buildings' | 'heroes' | 'raids' = 'buildings';
  private mpDifficulty: 'normal' | 'hard' = 'normal';
  private mpVariant: PvpModeVariant = 'skirmish';
  private mpMapTheme: MapTheme = 'frontier_bastion';
  private devMapArchetype: DevMapArchetypeId = 'random';
  private devMapSeed: number | null = null;
  private armoryHeroId: HeroId = 'guanyu';
  private armoryFilter: 'all' | GearSlot = 'all';
  private mp: MultiplayerManager | null = null;
  private mpLoadPromise: Promise<MultiplayerManager> | null = null;
  private codexTab: CodexTabId = 'elements';
  private lastUndoBuildKey = '';
  private lastKillSpreeShown = 0;
  private modeGuideMode: 'development' | 'siege' | null = null;
  private modeGuideHideAtMs = 0;
  private lastModeGuideSec = -1;
  private lastDeckKey = '';
  private lastComboKey = '';
  private lastInspKey = '';
  private lastRatesKey = '';
  private lastQuickKey = '__init__';
  private lastStratKey = '__init__';
  private lastEmoteKey = '';
  private lastSquadKey = '';
  private lastGroupCountsKey = '';
  private lastBattleLogKey = '';
  private lastDevEraKey = '';
  private lastArtisanKey = '';
  private lastTutorialKey = '';
  private lastQuickHealKey = '';
  private lastEarlyKey = '';
  private lastTrialKey = '';
  private lastAutoUpKey = '';
  private lastRaidLaneKey = '';
  private lastSiegeKey = '';
  private lastBossHudKey = '';
  private lastRadarMetaKey = '';
  private lastEnemyDiscoveredState: boolean | null = null;
  private lastReconStatusKey = '';
  private lastSovereignKey = '';
  private lastBgmLabelKey = '';
  private lastDiplomacyKey = '';
  private lastWorldEventKey = '';
  private lastDeployHoldKey = '';
  private titleLockToastTimer: number | null = null;
  private pendingTrialMapTheme: MapTheme | undefined = undefined;
  private preferredMandate: MandatePickerOption = 'random';
  private lastRadarAlertKey = '';
  private lastSpyIntelKey = '';
  private lastStrategyKey = '';
  private lastPlacementKey = '';
  private lastTroopBarKey = '';
  private lastFormationPopKey = '';
  private formationPopOpen = false;
  private dismissedSpyReportAt = -1;
  private achCategoryFilter: 'all' | AchievementCategory = 'all';
  private settingsTab: 'audio' | 'display' | 'save' | 'about' = 'audio';
  private activeAchToast: { def: AchievementDef; hideAtMs: number } | null = null;
  private siegeScenarioId: SiegeScenarioId = 'hefei_215';
  private siegeRole: SiegeRole = 'defender';
  private siegePlayKind: 'pvc' | 'pvp' = 'pvc';
  private showcaseMode: 'defense' | 'siege' | 'development' | 'pvp' | 'trial' = 'defense';
  private lastZoomPct = -1;
  private lastZoomOverview = false;
  private lastDpsRenderMs = 0;
  private lastStreakShown = 0;
  private resetConfirmArmed = false;
  private tooltipSource: 'none' | 'ui' | 'field' = 'none';

  // Cached DOM refs — Top HUD
  private elGrain = document.getElementById('hud-grain')!;
  private elGrainRate = document.getElementById('hud-grain-rate')!;
  private elIron = document.getElementById('hud-iron')!;
  private elIronRate = document.getElementById('hud-iron-rate')!;
  private elCoins = document.getElementById('hud-coins')!;
  private elBtnArtisans = document.getElementById('btn-artisans') as HTMLButtonElement;
  private elArtisans = document.getElementById('hud-artisans')!;
  private elArtisanHire = document.getElementById('hud-artisan-hire')!;
  private elBtnAutoCollect = document.getElementById('btn-autocollect') as HTMLButtonElement;
  private elBtnTech = document.getElementById('btn-tech') as HTMLButtonElement;
  private elTechLabel = document.getElementById('tech-label')!;
  private elTechCost = document.getElementById('tech-cost')!;
  private elCampName = document.getElementById('hud-campaign-name')!;
  private elWave = document.getElementById('hud-wave')!;
  private elOwnBar = document.getElementById('bar-own-hp')!;
  private elOwnTxt = document.getElementById('txt-own-hp')!;
  private elEnemyBar = document.getElementById('bar-enemy-hp')!;
  private elEnemyTxt = document.getElementById('txt-enemy-hp')!;
  private elBtnZoomOut = document.getElementById('btn-zoom-out') as HTMLButtonElement;
  private elBtnZoom = document.getElementById('btn-zoom') as HTMLButtonElement;
  private elZoomPctTxt = document.getElementById('zoom-pct-txt')!;
  private elBtnZoomIn = document.getElementById('btn-zoom-in') as HTMLButtonElement;
  private elBtnZoomOverview = document.getElementById('btn-zoom-overview') as HTMLButtonElement;
  private elRadarTitle = document.getElementById('radar-title')!;
  private elRadarZoomTxt = document.getElementById('radar-zoom-txt')!;
  private elRadarAlertPill = document.getElementById('radar-alert-pill') as HTMLButtonElement;
  private elRadarAlertTxt = document.getElementById('radar-alert-txt')!;
  private elBtnCamEnemy = document.getElementById('btn-cam-enemy') as HTMLButtonElement;
  private elBtnCamExtra = document.getElementById('btn-cam-extra') as HTMLButtonElement;
  private elBtnDps = document.getElementById('btn-dps') as HTMLButtonElement;
  private elBtnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
  private elBtnPause = document.getElementById('btn-pause') as HTMLButtonElement;

  // Sidebar Production & Combos & Chronicle
  private elDockTabs = document.getElementById('dock-tabs')!;
  private elTabBuildings = document.getElementById('tab-buildings') as HTMLButtonElement;
  private elTabHeroes = document.getElementById('tab-heroes') as HTMLButtonElement;
  private elTabRaids = document.getElementById('tab-raids') as HTMLButtonElement;
  private elCardDeck = document.getElementById('card-deck')!;
  private elComboTxt = document.getElementById('combo-energy-txt')!;
  private elComboFill = document.getElementById('combo-energy-fill')!;
  private elComboSlots = document.getElementById('combo-slots')!;
  private elBattleLog = document.getElementById('battle-log')!;

  // PC RTS Squad Bar, Squad Control Groups, DPS Overlay, Hover Tooltip
  private elSquadGroups = document.getElementById('squad-groups')!;
  private elSquadBar = document.getElementById('squad-bar')!;
  private elSquadCountLabel = document.getElementById('squad-count-label')!;
  private elSquadAvatars = document.getElementById('squad-avatars')!;
  private elBtnSqAmove = document.getElementById('btn-sq-amove') as HTMLButtonElement;
  private elBtnSqAssault = document.getElementById('btn-sq-assault') as HTMLButtonElement;
  private elBtnSqGuard = document.getElementById('btn-sq-guard') as HTMLButtonElement;
  private elBtnSqDefend = document.getElementById('btn-sq-defend') as HTMLButtonElement;
  private elBtnSqSkills = document.getElementById('btn-sq-skills') as HTMLButtonElement;
  private elPlacementHintBar = document.getElementById('placement-hint-bar')!;
  private elPlacementHintText = document.getElementById('placement-hint-text')!;
  private elBtnPlacementCancel = document.getElementById('btn-placement-cancel') as HTMLButtonElement;
  private elTroopCmdBar = document.getElementById('troop-cmd-bar')!;
  private elBtnTroopSelectAll = document.getElementById('btn-troop-select-all') as HTMLButtonElement;
  private elBtnTroopDefendBase = document.getElementById('btn-troop-defend-base') as HTMLButtonElement;
  private elBtnTroopCav = document.getElementById('btn-troop-cav') as HTMLButtonElement;
  private elBtnTroopInf = document.getElementById('btn-troop-inf') as HTMLButtonElement;
  private elBtnTroopRng = document.getElementById('btn-troop-rng') as HTMLButtonElement;
  private elBtnRallyCav = document.getElementById('btn-rally-cav') as HTMLButtonElement;
  private elBtnRallyInf = document.getElementById('btn-rally-inf') as HTMLButtonElement;
  private elBtnRallyRng = document.getElementById('btn-rally-rng') as HTMLButtonElement;
  private elBtnTroopFormation = document.getElementById('btn-troop-formation') as HTMLButtonElement;
  private elBtnTroopConfig = document.getElementById('btn-troop-config') as HTMLButtonElement;
  private elTroopFormationPop = document.getElementById('troop-formation-pop')!;
  private elBtnFormationPopClose = document.getElementById('btn-formation-pop-close') as HTMLButtonElement;
  private elTroopFormationGrid = document.getElementById('troop-formation-grid')!;
  private elTroopOrdersMatrix = document.getElementById('troop-orders-matrix')!;
  private elModalTroopConfig = document.getElementById('modal-troop-config')!;
  private elTroopClassSelectBtns = document.getElementById('troop-class-select-btns')!;
  private elTroopCfgCards = document.getElementById('troop-cfg-cards')!;
  private elBtnTroopCfgReset = document.getElementById('btn-troop-cfg-reset') as HTMLButtonElement;
  private elBtnTroopCfgSave = document.getElementById('btn-troop-cfg-save') as HTMLButtonElement;
  private elCloseTroopConfig = document.getElementById('close-troop-config') as HTMLButtonElement;
  private elDpsOverlay = document.getElementById('dps-overlay')!;
  private elDpsHeroList = document.getElementById('dps-hero-list')!;
  private elDpsReactions = document.getElementById('dps-reactions')!;
  private elTooltip = document.getElementById('pc-tooltip')!;

  // PvP Rival Bar & Emote Popup
  private elBtnPvp = document.getElementById('btn-pvp') as HTMLButtonElement;
  private elRivalBar = document.getElementById('rival-bar')!;
  private elRivalName = document.getElementById('rival-name')!;
  private elRivalMeta = document.getElementById('rival-meta')!;
  private elRivalPing = document.getElementById('rival-ping')!;
  private elRivalHpFill = document.getElementById('rival-hp-fill')!;
  private elRivalHpTxt = document.getElementById('rival-hp-txt')!;
  private elReconStatusPill = document.getElementById('recon-status-pill')!;
  private elSovereignStatusRow = document.getElementById('sovereign-status-row')!;
  private elBtnSovereignJump = document.getElementById('btn-sovereign-jump') as HTMLButtonElement;
  private elCounterReconPill = document.getElementById('counter-recon-pill')!;
  private elRivalEmotes = document.getElementById('rival-emotes')!;
  private elEmotePopup = document.getElementById('emote-popup')!;

  // Multiplayer Modal
  private elModalMp = document.getElementById('modal-multiplayer')!;
  private elMpVarSkirmish = document.getElementById('mp-var-skirmish') as HTMLButtonElement;
  private elMpVarDev = document.getElementById('mp-var-dev') as HTMLButtonElement;
  private elMpVarSiege = document.getElementById('mp-var-siege') as HTMLButtonElement;
  private elMpSiegeBar = document.getElementById('mp-siege-bar')!;
  private elMpSiegeSelector = document.getElementById('mp-siege-selector')!;
  private elMpSiegeDef = document.getElementById('mp-siege-def') as HTMLButtonElement;
  private elMpSiegeAtk = document.getElementById('mp-siege-atk') as HTMLButtonElement;
  private elMpDevMapBar = document.getElementById('mp-dev-map-bar')!;
  private elMpDevMapSelector = document.getElementById('mp-dev-map-selector')!;
  private elBtnMpDevReroll = document.getElementById('btn-mp-dev-reroll') as HTMLButtonElement;
  private elMpDevSeedLabel = document.getElementById('mp-dev-seed-label')!;
  private elMpMapBarWrap = document.getElementById('mp-map-bar-wrap')!;
  private elMpMapSelector = document.getElementById('mp-map-selector')!;
  private elBtnStartPvpAi = document.getElementById('btn-start-pvp-ai') as HTMLButtonElement;
  private elMpTabAi = document.getElementById('mp-tab-ai') as HTMLButtonElement;
  private elMpTabOnline = document.getElementById('mp-tab-online') as HTMLButtonElement;
  private elMpPanelAi = document.getElementById('mp-panel-ai')!;
  private elMpPanelOnline = document.getElementById('mp-panel-online')!;
  private elBtnAiNormal = document.getElementById('btn-ai-normal') as HTMLButtonElement;
  private elBtnAiHard = document.getElementById('btn-ai-hard') as HTMLButtonElement;
  private elBtnMpCreate = document.getElementById('btn-mp-create') as HTMLButtonElement;
  private elBtnMpCancel = document.getElementById('btn-mp-cancel') as HTMLButtonElement;
  private elMpRoomCodeBox = document.getElementById('mp-room-code-box')!;
  private elMpRoomCode = document.getElementById('mp-room-code')!;
  private elBtnMpCopy = document.getElementById('btn-mp-copy') as HTMLButtonElement;
  private elMpRoomInput = document.getElementById('mp-room-input') as HTMLInputElement;
  private elBtnMpJoin = document.getElementById('btn-mp-join') as HTMLButtonElement;
  private elMpStatusDot = document.getElementById('mp-status-dot')!;
  private elMpStatusText = document.getElementById('mp-status-text')!;
  private elMpPingBadge = document.getElementById('mp-ping-badge')!;
  private elBtnMpDisconnect = document.getElementById('btn-mp-disconnect') as HTMLButtonElement;

  // Zero-Occlusion Stage Top Bar & Dedicated Boss HUD Bar
  private elStageTopBar = document.getElementById('stage-top-bar')!;
  private elBossHudBar = document.getElementById('boss-hud-bar')!;
  private elBhbName = document.getElementById('bhb-name')!;
  private elBhbAnchor = document.getElementById('bhb-anchor')!;
  private elBhbFill = document.getElementById('bhb-fill')!;
  private elBhbHp = document.getElementById('bhb-hp')!;
  private elBhbStatuses = document.getElementById('bhb-statuses')!;

  // Development Era Milestone Banner
  private elDevEraBanner = document.getElementById('dev-era-banner')!;
  private elDevEraBadge = document.getElementById('dev-era-badge')!;
  private elDevMapPill = document.getElementById('dev-map-pill')!;
  private elDevEraGoal = document.getElementById('dev-era-goal')!;
  private elDevEraRival = document.getElementById('dev-era-rival')!;
  private elBtnDevReclaim = document.getElementById('btn-dev-reclaim') as HTMLButtonElement;
  private elDevIntelGroup = document.getElementById('dev-intel-group')!;
  private elBtnDevScoutCav = document.getElementById('btn-dev-scout-cav') as HTMLButtonElement;
  private elBtnDevSpy = document.getElementById('btn-dev-spy') as HTMLButtonElement;
  private elBtnDevHound = document.getElementById('btn-dev-hound') as HTMLButtonElement;
  private elBtnRecruitSkyKite = document.getElementById('btn-recruit-sky-kite') as HTMLButtonElement;
  private elBtnOpenDiplomacy = document.getElementById('btn-open-diplomacy') as HTMLButtonElement;
  private elBtnDevAdvance = document.getElementById('btn-dev-advance') as HTMLButtonElement;
  private elDevMandatePills = document.getElementById('dev-mandate-pills')!;
  private elMpMandatePills = document.getElementById('mp-mandate-pills')!;
  private elInputLordNameTitle = document.getElementById('input-lord-name-title') as HTMLInputElement;
  private elBtnLordRandTitle = document.getElementById('btn-lord-name-rand-title') as HTMLButtonElement;
  private elInputLordNameSettings = document.getElementById('input-lord-name-settings') as HTMLInputElement;
  private elBtnLordRandSettings = document.getElementById('btn-lord-name-rand-settings') as HTMLButtonElement;
  private elModalDiplomacy = document.getElementById('modal-diplomacy')!;
  private elDiplomacyRuleBanner = document.getElementById('diplomacy-rule-banner')!;
  private elDiplomacyDepsStrip = document.getElementById('diplomacy-deps-strip')!;
  private elDiplomacyFactionsGrid = document.getElementById('diplomacy-factions-grid')!;
  private elBtnReopenCharter = document.getElementById('btn-reopen-charter') as HTMLButtonElement;
  private elModalMandateBriefing = document.getElementById('modal-mandate-briefing')!;
  private elCharterTitleTxt = document.getElementById('charter-title-txt')!;
  private elCharterPhasePill = document.getElementById('charter-phase-pill')!;
  private elCharterTimerPill = document.getElementById('charter-timer-pill')!;
  private elCharterMandateCard = document.getElementById('charter-mandate-card')!;
  private elCharterDefeatHead = document.getElementById('charter-defeat-head')!;
  private elCharterDefeatList = document.getElementById('charter-defeat-list')!;
  private elCharterDepsHead = document.getElementById('charter-deps-head')!;
  private elCharterDepsGrid = document.getElementById('charter-deps-grid')!;
  private elCharterFootHint = document.getElementById('charter-foot-hint')!;
  private elBtnDismissCharter = document.getElementById('btn-dismiss-charter') as HTMLButtonElement;
  private elWorldEventBar = document.getElementById('world-event-bar')!;
  private elWorldEventBadge = document.getElementById('world-event-badge')!;
  private elWorldEventDesc = document.getElementById('world-event-desc')!;
  private elWorldEventTimer = document.getElementById('world-event-timer')!;
  private elWorldEventChoices = document.getElementById('world-event-choices')!;
  private elDeployHoldBar = document.getElementById('deploy-hold-bar')!;
  private elDeployHoldTxt = document.getElementById('deploy-hold-txt')!;
  private elBtnReleaseDeployHold = document.getElementById('btn-release-deploy-hold') as HTMLButtonElement;
  private elModalTrialBriefing = document.getElementById('modal-trial-briefing')!;
  private elTrialBriefBest = document.getElementById('trial-brief-best')!;
  private elBtnTrialBriefStart = document.getElementById('btn-trial-brief-start') as HTMLButtonElement;
  private elBtnTrialBriefCancel = document.getElementById('btn-trial-brief-cancel') as HTMLButtonElement;
  private elTitleLockToast = document.getElementById('title-lock-toast')!;
  private elResultStarBreakdown = document.getElementById('result-star-breakdown')!;
  private elResultPostChibiReco = document.getElementById('result-post-chibi-reco')!;

  // Dual-Base Silk-Scroll Recon Intel Dispatch & Active Stage Strategy Pill
  private elSpyIntelCard = document.getElementById('spy-intel-card')!;
  private elSpyCardTitle = document.getElementById('spy-card-title')!;
  private elSpyCardReliability = document.getElementById('spy-card-reliability')!;
  private elSpyCardSource = document.getElementById('spy-card-source')!;
  private elSpyCardMeta = document.getElementById('spy-card-meta')!;
  private elSpyCardCounts = document.getElementById('spy-card-counts')!;
  private elSpyCardCounter = document.getElementById('spy-card-counter')!;
  private elSpyCardHeroes = document.getElementById('spy-card-heroes')!;
  private elSpyCardWeak = document.getElementById('spy-card-weak')!;
  private elSpyCardOutcome = document.getElementById('spy-card-outcome')!;
  private elSpyCardSabotage = document.getElementById('spy-card-sabotage')!;
  private elBtnSpyIntelClose = document.getElementById('btn-spy-intel-close') as HTMLButtonElement;
  private elBtnSpyJump = document.getElementById('btn-spy-jump') as HTMLButtonElement;
  private elBtnSpyRaidWeak = document.getElementById('btn-spy-raid-weak') as HTMLButtonElement;
  private elStrategyPill = document.getElementById('strategy-pill')!;
  private elStrategyPillName = document.getElementById('strategy-pill-name')!;
  private elStrategyPillMult = document.getElementById('strategy-pill-mult')!;
  private elStrategyPillAlert = document.getElementById('strategy-pill-alert')!;

  // Historical Siege Mode Banner & Lobby Controls
  private elSiegeBanner = document.getElementById('siege-banner')!;
  private elSiegeCityBadge = document.getElementById('siege-city-badge')!;
  private elSiegeTimerTxt = document.getElementById('siege-timer-txt')!;
  private elSiegeSuspicionPill = document.getElementById('siege-suspicion-pill')!;
  private elBtnSiegeTactic = document.getElementById('btn-siege-tactic') as HTMLButtonElement;
  private elBtnSiegeFortify = document.getElementById('btn-siege-fortify') as HTMLButtonElement;
  private elSiegeShowcaseBar = document.getElementById('siege-showcase-bar')!;
  private elBtnSiegePvc = document.getElementById('btn-siege-pvc') as HTMLButtonElement;
  private elBtnSiegePvp = document.getElementById('btn-siege-pvp') as HTMLButtonElement;
  private elBtnSiegeDef = document.getElementById('btn-siege-def') as HTMLButtonElement;
  private elBtnSiegeAtk = document.getElementById('btn-siege-atk') as HTMLButtonElement;
  private elBtnSiegeLaunch = document.getElementById('btn-siege-launch') as HTMLButtonElement;
  private elDevMapPicker = document.getElementById('dev-map-picker')!;
  private elDevMapChips = document.getElementById('dev-map-chips')!;
  private elBtnDevSeedReroll = document.getElementById('btn-dev-seed-reroll') as HTMLButtonElement;
  private elDevSeedLabel = document.getElementById('dev-seed-label')!;
  private elBtnDevShowcasePvp = document.getElementById('btn-dev-showcase-pvp') as HTMLButtonElement;
  private elBtnDevShowcaseLaunch = document.getElementById('btn-dev-showcase-launch') as HTMLButtonElement;
  private elBtnAutoUpgrade = document.getElementById('btn-auto-upgrade') as HTMLButtonElement;
  private elPvpRaidBar = document.getElementById('pvp-raid-bar')!;
  private elRaidFogLockBanner = document.getElementById('raid-fog-lock-banner')!;
  private elRaidLaneBtns = document.getElementById('raid-lane-btns')!;
  private elRaidEmoteBtns = document.getElementById('raid-emote-btns')!;
  private elTrialTimerPill = document.getElementById('trial-timer-pill')!;
  private elWavePreviewPill = document.getElementById('wave-preview-pill')!;
  private elWavePreviewHead = document.getElementById('wave-preview-head')!;
  private elWavePreviewTip = document.getElementById('wave-preview-tip')!;
  private elResultRecordBadge = document.getElementById('result-record-badge')!;
  private elResultMvp = document.getElementById('result-mvp')!;

  // Three Kingdoms Divine Armory Modal
  private elTitleArmoryBadge = document.getElementById('title-armory-badge')!;
  private elModalArmory = document.getElementById('modal-armory')!;
  private elArmoryCoins = document.getElementById('armory-coins')!;
  private elArmoryRefined = document.getElementById('armory-refined')!;
  private elArmoryOwnedCnt = document.getElementById('armory-owned-cnt')!;
  private elArmoryHeroList = document.getElementById('armory-hero-list')!;
  private elArmorySelAvatar = document.getElementById('armory-sel-avatar') as HTMLImageElement;
  private elArmorySelName = document.getElementById('armory-sel-name')!;
  private elArmorySelBonuses = document.getElementById('armory-sel-bonuses')!;
  private elArmorySlots = document.getElementById('armory-slots')!;
  private elBtnArmoryForge = document.getElementById('btn-armory-forge') as HTMLButtonElement;
  private elArmoryForgeResult = document.getElementById('armory-forge-result')!;
  private elArmoryFilterTabs = document.getElementById('armory-filter-tabs')!;
  private elArmoryInventory = document.getElementById('armory-inventory')!;
  private elResultLoot = document.getElementById('result-loot')!;

  private elTutorialBar = document.getElementById('tutorial-bar')!;
  private elTutDots = document.getElementById('tut-dots')!;
  private elTutBadge = document.getElementById('tut-step-badge')!;
  private elTutText = document.getElementById('tut-text')!;
  private elStratStrip = document.getElementById('stratagem-strip')!;
  private elBtnEarlyWave = document.getElementById('btn-early-wave') as HTMLButtonElement;
  private elStreakBadge = document.getElementById('streak-badge')!;
  private elKillSpreeBadge = document.getElementById('kill-spree-badge')!;
  private elBtnUndoBuild = document.getElementById('btn-undo-build') as HTMLButtonElement;
  private elModeGuideBanner = document.getElementById('mode-guide-banner')!;
  private elModeGuideText = document.getElementById('mode-guide-text')!;
  private elModeGuideTimer = document.getElementById('mode-guide-timer')!;
  private elBtnModeGuideClose = document.getElementById('btn-mode-guide-close') as HTMLButtonElement;
  private elBtnArtillery = document.getElementById('btn-cmd-artillery') as HTMLButtonElement;
  private elCdArtillery = document.getElementById('cd-artillery')!;
  private elBtnReinforce = document.getElementById('btn-cmd-reinforce') as HTMLButtonElement;
  private elCdReinforce = document.getElementById('cd-reinforce')!;
  private elQuickSkills = document.getElementById('quick-skills')!;
  private elBtnQuickHeal = document.getElementById('btn-quick-heal') as HTMLButtonElement;
  private elQuickHealAvatar = document.getElementById('quick-heal-avatar') as HTMLImageElement;
  private elQuickHealName = document.getElementById('quick-heal-name')!;
  private elQuickHealSub = document.getElementById('quick-heal-sub')!;
  private elBtnFullscreen = document.getElementById('btn-fullscreen') as HTMLButtonElement;
  private elBtnMenu = document.getElementById('btn-menu') as HTMLButtonElement;

  private elInspector = document.getElementById('inspector')!;
  private elInspAvatar = document.getElementById('insp-avatar') as HTMLImageElement;
  private elInspTitle = document.getElementById('insp-title')!;
  private elInspBadge = document.getElementById('insp-badge')!;
  private elInspSub = document.getElementById('insp-sub')!;
  private elInspHpFill = document.getElementById('insp-hp-fill')!;
  private elInspHpTxt = document.getElementById('insp-hp-txt')!;
  private elInspRageRow = document.getElementById('insp-rage-row')!;
  private elInspRageFill = document.getElementById('insp-rage-fill')!;
  private elInspRageTxt = document.getElementById('insp-rage-txt')!;
  private elInspUpgradeProg = document.getElementById('insp-upgrade-prog')!;
  private elInspUpLabel = document.getElementById('insp-up-label')!;
  private elInspUpPct = document.getElementById('insp-up-pct')!;
  private elInspUpFill = document.getElementById('insp-up-fill')!;
  private elInspTierCompare = document.getElementById('insp-tier-compare')!;
  private elInspActions = document.getElementById('insp-actions')!;
  private elToast = document.getElementById('stage-toast')!;
  private elVoiceSub = document.getElementById('voice-subtitle')!;
  private elVoiceSubAvatar = document.getElementById('voice-sub-avatar') as HTMLImageElement;
  private elVoiceSubName = document.getElementById('voice-sub-name')!;
  private elVoiceSubLine = document.getElementById('voice-sub-line')!;
  private voiceSubTimer: number | null = null;

  // Title Screen & Difficulty Bars
  private elTitleScreen = document.getElementById('title-screen')!;
  private elTitleHeroes = document.getElementById('title-heroes-strip')!;
  private elTitleLoadWrap = document.getElementById('title-load-wrap')!;
  private elTitleLoadFill = document.getElementById('title-load-fill')!;
  private elTitleLoadTxt = document.getElementById('title-load-txt')!;
  private elTitleRecord = document.getElementById('title-record')!;
  private elTitleDiffBar = document.getElementById('title-difficulty-bar')!;
  private elTitleDiffDesc = document.getElementById('title-diff-desc')!;
  private elTitleAudio = document.getElementById('btn-title-audio') as HTMLButtonElement;
  private elBtnTitleAccount = document.getElementById('btn-title-account') as HTMLButtonElement;
  private elTitleAccountLabel = document.getElementById('title-account-label')!;
  private elModalAccount = document.getElementById('modal-account')!;
  private elCloseAccount = document.getElementById('close-account') as HTMLButtonElement;
  private elAccountHealthBadge = document.getElementById('account-health-badge')!;
  private elAccountError = document.getElementById('account-error')!;
  private elAccountGuestView = document.getElementById('account-guest-view')!;
  private elAccountUserView = document.getElementById('account-user-view')!;
  private elBtnAccountLogin = document.getElementById('btn-account-login') as HTMLButtonElement;
  private elBtnAccountGuest = document.getElementById('btn-account-guest') as HTMLButtonElement;
  private elAccountUserAvatar = document.getElementById('account-user-avatar')!;
  private elAccountUserName = document.getElementById('account-user-name')!;
  private elAccountUserRole = document.getElementById('account-user-role')!;
  private elAccountUserSub = document.getElementById('account-user-sub')!;
  private elAccountUserProgress = document.getElementById('account-user-progress')!;
  private elBtnAccountRefresh = document.getElementById('btn-account-refresh') as HTMLButtonElement;
  private elBtnAccountLogout = document.getElementById('btn-account-logout') as HTMLButtonElement;
  private elBtnBackupExport = document.getElementById('btn-backup-export') as HTMLButtonElement;
  private elBtnBackupCopy = document.getElementById('btn-backup-copy') as HTMLButtonElement;
  private elAccountBackupInput = document.getElementById('account-backup-input') as HTMLInputElement;
  private elBtnBackupImport = document.getElementById('btn-backup-import') as HTMLButtonElement;
  private elAccountBackupMsg = document.getElementById('account-backup-msg')!;
  private elAccountSwitchHint = document.getElementById('account-switch-hint')!;
  private authInitialized = false;
  private elShowcaseTabs = document.getElementById('showcase-tabs')!;
  private elShowcaseBgmHint = document.getElementById('showcase-bgm-hint')!;
  private elShowcaseGrid = document.getElementById('title-showcase-grid')!;
  private elMpDiffBar = document.getElementById('mp-difficulty-bar')!;
  private elSettingsDiffBar = document.getElementById('settings-difficulty-bar')!;

  // Pause & Exit Menu Modal
  private elModalPause = document.getElementById('modal-pause')!;
  private elPauseBgmName = document.getElementById('pause-bgm-name')!;
  private elPauseOptBgm = document.getElementById('pause-opt-bgm') as HTMLButtonElement;
  private elPauseOptSfx = document.getElementById('pause-opt-sfx') as HTMLButtonElement;
  private elPauseOptAuto = document.getElementById('pause-opt-autocollect') as HTMLButtonElement;
  private elBtnPauseSettings = document.getElementById('btn-pause-settings') as HTMLButtonElement;
  private elBtnPauseAchievements = document.getElementById('btn-pause-achievements') as HTMLButtonElement;
  private elBtnPauseRerollMap = document.getElementById('btn-pause-reroll-map') as HTMLButtonElement;
  private elBtnPauseQuitApp = document.getElementById('btn-pause-quit-app') as HTMLButtonElement;
  private elBtnResultRerollMap = document.getElementById('btn-result-reroll-map') as HTMLButtonElement;

  // Lobby v3.0 Studio Chrome
  private elBtnTitleAchievements = document.getElementById('btn-title-achievements') as HTMLButtonElement;
  private elTitleAchBadge = document.getElementById('title-ach-badge')!;
  private elBtnTitleSettings = document.getElementById('btn-title-settings') as HTMLButtonElement;
  private elBtnTitleQuit = document.getElementById('btn-title-quit') as HTMLButtonElement;
  private elBtnTitleResume = document.getElementById('btn-title-resume') as HTMLButtonElement;
  private elTitleResumeLabel = document.getElementById('title-resume-label')!;
  private elTitleResumeSub = document.getElementById('title-resume-sub')!;
  private elBtnTitleReplayLast = document.getElementById('btn-title-replay-last') as HTMLButtonElement;
  private elBtnTitleTrial = document.getElementById('btn-title-trial') as HTMLButtonElement;
  private elBtnTitleEndless = document.getElementById('btn-title-endless') as HTMLButtonElement;

  // Achievements Hall & Steam Unlock Toast
  private elModalAchievements = document.getElementById('modal-achievements')!;
  private elAchProgressTxt = document.getElementById('ach-progress-txt')!;
  private elAchPointsTxt = document.getElementById('ach-points-txt')!;
  private elAchProgressFill = document.getElementById('ach-progress-fill')!;
  private elAchCareerStrip = document.getElementById('ach-career-strip')!;
  private elAchFilterTabs = document.getElementById('ach-filter-tabs')!;
  private elAchGrid = document.getElementById('ach-grid')!;
  private elAchToast = document.getElementById('achievement-toast')!;
  private elAchToastIcon = document.getElementById('ach-toast-icon')!;
  private elAchToastRarity = document.getElementById('ach-toast-rarity')!;
  private elAchToastPts = document.getElementById('ach-toast-pts')!;
  private elAchToastName = document.getElementById('ach-toast-name')!;
  private elAchToastDesc = document.getElementById('ach-toast-desc')!;
  private elBtnAchToastClose = document.getElementById('btn-ach-toast-close') as HTMLButtonElement;

  // Modals & Commercial 4-Ch Settings Suite
  private elModalCamp = document.getElementById('modal-campaigns')!;
  private elCampList = document.getElementById('campaign-list')!;
  private elModalSettings = document.getElementById('modal-settings')!;
  private elSettingsTabs = document.getElementById('settings-tabs')!;
  private elSettingsNowPlaying = document.getElementById('settings-now-playing')!;
  private elOptVolume = document.getElementById('opt-volume') as HTMLInputElement;
  private elOptVolumeTxt = document.getElementById('opt-volume-txt')!;
  private elOptBgmVol = document.getElementById('opt-bgm-vol') as HTMLInputElement;
  private elOptBgmVolTxt = document.getElementById('opt-bgm-vol-txt')!;
  private elOptSfxVol = document.getElementById('opt-sfx-vol') as HTMLInputElement;
  private elOptSfxVolTxt = document.getElementById('opt-sfx-vol-txt')!;
  private elOptVoiceVol = document.getElementById('opt-voice-vol') as HTMLInputElement;
  private elOptVoiceVolTxt = document.getElementById('opt-voice-vol-txt')!;
  private elOptBgm = document.getElementById('opt-bgm') as HTMLButtonElement;
  private elOptSfx = document.getElementById('opt-sfx') as HTMLButtonElement;
  private elOptVoice = document.getElementById('opt-voice') as HTMLButtonElement;
  private elOptFullscreen = document.getElementById('opt-fullscreen') as HTMLButtonElement;
  private elOptQualityBar = document.getElementById('opt-quality-bar')!;
  private elOptScreenShake = document.getElementById('opt-screen-shake') as HTMLButtonElement;
  private elOptDamageNumbers = document.getElementById('opt-damage-numbers') as HTMLButtonElement;
  private elOptShowFps = document.getElementById('opt-show-fps') as HTMLButtonElement;
  private elOptColorblind = document.getElementById('opt-colorblind') as HTMLButtonElement;
  private elOptLangBar = document.getElementById('opt-lang-bar')!;
  private elOptAutoCollect = document.getElementById('opt-autocollect') as HTMLButtonElement;
  private elBtnSaveExportJson = document.getElementById('btn-save-export-json') as HTMLButtonElement;
  private elBtnSaveImportJson = document.getElementById('btn-save-import-json') as HTMLButtonElement;
  private elInputSaveImportJson = document.getElementById('input-save-import-json') as HTMLInputElement;
  private elBtnSaveCopyCode = document.getElementById('btn-save-copy-code') as HTMLButtonElement;
  private elInputSaveBackupCode = document.getElementById('input-save-backup-code') as HTMLInputElement;
  private elBtnSaveImportCode = document.getElementById('btn-save-import-code') as HTMLButtonElement;
  private elSettingsCloudNote = document.getElementById('settings-cloud-note')!;
  private elSettingsSaveFeedback = document.getElementById('settings-save-feedback')!;
  private elBtnResetSave = document.getElementById('btn-reset-save') as HTMLButtonElement;
  private elBtnOpenCredits = document.getElementById('btn-open-credits') as HTMLButtonElement;
  private elModalCredits = document.getElementById('modal-credits')!;
  private elCreditsPlatformInfo = document.getElementById('credits-platform-info')!;
  private elModalStrat = document.getElementById('modal-stratagem')!;
  private elStratTitle = document.getElementById('stratagem-title')!;
  private elStratDesc = document.getElementById('stratagem-desc')!;
  private elStratChoices = document.getElementById('stratagem-choices')!;
  private elBtnStratReroll = document.getElementById('btn-stratagem-reroll') as HTMLButtonElement;
  private elModalCodex = document.getElementById('modal-codex')!;
  private elCodexTitle = document.getElementById('codex-title')!;
  private elCodexTabs = document.getElementById('codex-tabs')!;
  private elCodexBody = document.getElementById('codex-body')!;
  private elBtnTitleDailySupply = document.getElementById('btn-title-daily-supply') as HTMLButtonElement;
  private elTitleDailyLabel = document.getElementById('title-daily-label')!;
  private elBtnTitleEndgame = document.getElementById('btn-title-endgame') as HTMLButtonElement;
  private elTitleEndgameBadge = document.getElementById('title-endgame-badge')!;
  private elModalEndgame = document.getElementById('modal-endgame')!;
  private elEndgameTitle = document.getElementById('endgame-modal-title')!;
  private elEndgameSub = document.getElementById('endgame-modal-sub')!;
  private elEndgameGrid = document.getElementById('endgame-grid')!;
  private elModalResult = document.getElementById('modal-result')!;
  private elResultStars = document.getElementById('result-stars')!;
  private elResultTitle = document.getElementById('result-title')!;
  private elResultDesc = document.getElementById('result-desc')!;
  private elResultStats = document.getElementById('result-stats')!;
  private elBtnNextCamp = document.getElementById('btn-next-campaign') as HTMLButtonElement;

  onStartCardDrag?: (ev: PointerEvent, kind: 'building' | 'hero', id: BuildingId | HeroId) => void;
  onDisplaySettingsChanged?: () => void;

  constructor(private game: GameEngine) {
    this.bindStaticControls();
    this.bindArmoryControls();
    this.bindAccountControls();
    this.bindMultiplayer();
    this.buildMpMapSelector();
    this.buildMpSiegeSelector();
    this.buildDevMapPickers();
    this.buildRivalEmotes();
    this.buildTitleHeroStrip();
    this.buildCodex();
    this.buildCampaignList();
    this.renderTitleShowcase();
    this.syncDifficultyUi();
    this.syncSettingsUi();
    this.updateTitleRecord();
    this.syncDailyAndEndgameBadges();
    this.syncSystemPause();
    this.game.onDisconnectMultiplayer = () => {
      if (this.mp && this.mp.status !== 'idle') {
        this.mp.disconnect(true);
        this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
      }
    };
    this.game.onExitToTitle = () => {
      this.hideAllOverlaysForBattle();
      this.hideVoiceSubtitle();
      this.hideModeGuide();
      this.lastUndoBuildKey = '';
      this.elBtnUndoBuild.classList.add('hidden');
      this.lastKillSpreeShown = 0;
      this.elKillSpreeBadge.classList.add('hidden');
      this.lastQuickKey = '__dirty__';
      this.elQuickSkills.innerHTML = '';
      this.lastQuickHealKey = '__dirty__';
      this.elBtnQuickHeal.classList.add('hidden');
      this.lastStratKey = '__dirty__';
      this.elStratStrip.innerHTML = '';
      this.elStratStrip.classList.add('hidden');
      this.elTitleScreen.classList.remove('hidden');
      this.renderTitleShowcase();
      this.updateTitleRecord();
      this.syncDailyAndEndgameBadges();
      this.syncPvpChrome();
      this.syncSystemPause();
    };
    sound.onHeroVoiceStart = (voice) => {
      this.showVoiceSubtitle(voice);
    };
    this.game.onModalStateChange = () => {
      this.buildCampaignList();
      this.renderTitleShowcase();
      this.updateTitleRecord();
      this.syncDailyAndEndgameBadges();
      this.syncPvpChrome();
      this.syncModals();
    };
  }

  togglePauseMenu(): void {
    if (this.isTitleVisible()) return;
    if (this.elModalPause.classList.contains('hidden')) {
      this.openPauseMenu();
    } else {
      this.closePauseMenu();
    }
  }

  openPauseMenu(): void {
    if (this.isTitleVisible() || this.game.outcome !== 'playing') return;
    this.syncPauseModalUi();
    this.elModalPause.classList.remove('hidden');
    this.syncSystemPause();
    sound.playClick();
  }

  closePauseMenu(): void {
    this.elModalPause.classList.add('hidden');
    this.syncSystemPause();
    sound.playClick();
  }

  toggleCodex(tab?: CodexTabId): void {
    sound.unlock();
    if (this.elModalCodex.classList.contains('hidden')) {
      if (tab) this.codexTab = tab;
      this.buildCodex();
      this.elModalCodex.classList.remove('hidden');
      this.syncSystemPause();
    } else {
      this.elModalCodex.classList.add('hidden');
      this.syncSystemPause();
    }
    sound.playClick();
  }

  private triggerFirstMatchModeGuide(mode: 'development' | 'siege'): void {
    const key = `${MODE_GUIDE_STORAGE_PREFIX}${mode}`;
    try {
      if (localStorage.getItem(key) === '1') return;
      localStorage.setItem(key, '1');
    } catch {
      // Allow guide to display even in restricted storage
    }
    this.modeGuideMode = mode;
    this.modeGuideHideAtMs = performance.now() + 30_000;
    this.lastModeGuideSec = -1;
    this.updateModeGuideBanner();
  }

  private hideModeGuide(): void {
    this.modeGuideMode = null;
    this.modeGuideHideAtMs = 0;
    this.lastModeGuideSec = -1;
    this.elModeGuideBanner.classList.add('hidden');
  }

  private updateModeGuideBanner(): void {
    if (!this.modeGuideMode || this.isTitleVisible() || this.game.outcome !== 'playing') {
      if (!this.elModeGuideBanner.classList.contains('hidden')) {
        this.elModeGuideBanner.classList.add('hidden');
      }
      return;
    }
    const remSec = Math.ceil((this.modeGuideHideAtMs - performance.now()) / 1000);
    if (remSec <= 0) {
      this.hideModeGuide();
      return;
    }
    const en = getLocale() === 'en-US';
    const sig = remSec * 2 + (en ? 1 : 0);
    if (sig === this.lastModeGuideSec) return;
    this.lastModeGuideSec = sig;
    this.elModeGuideText.textContent =
      this.modeGuideMode === 'development'
        ? en
          ? '🧭 Conquest Guide: Scout Fog → Build [Barracks] for Engineers/Scouts → Capture Outposts (+1 Granary Cap) → Protect Your Sovereign!'
          : '🧭 发展争霸速通指南：探索迷雾 → 建【行军兵营】出工程兵/斥候 → 占领据点 (+1粮仓) → 保护主公！'
        : en
        ? '🏯 Siege Guide: Defender press [V] for Historical Tactic / Artisan Fortify; Attacker pick lanes & launch full assault!'
        : '🏯 名城攻防速通指南：守城按 [V] 施放史实秘计 / 工匠固城；攻城选路派兵总攻！';
    this.elModeGuideTimer.textContent = `${remSec}s`;
    this.elModeGuideBanner.classList.remove('hidden');
  }

  private showVoiceSubtitle(voice: HeroVoiceDef): void {
    const def = HERO_DEFS[voice.heroId];
    if (!def) return;
    const ht = getHeroText(voice.heroId);
    const base = import.meta.env.BASE_URL || './';
    this.elVoiceSubAvatar.src = `${base}assets/portraits/${voice.heroId}.png`;
    this.elVoiceSubName.textContent = `🎙 ${ht.name}：`;
    this.elVoiceSubLine.textContent = `「${localizeRuntimeText(voice.line)}」`;
    this.elVoiceSub.classList.remove('hidden');
    if (this.voiceSubTimer !== null) {
      window.clearTimeout(this.voiceSubTimer);
    }
    this.voiceSubTimer = window.setTimeout(() => {
      this.elVoiceSub.classList.add('hidden');
      this.voiceSubTimer = null;
    }, 3400);
  }

  private hideVoiceSubtitle(): void {
    if (this.voiceSubTimer !== null) {
      window.clearTimeout(this.voiceSubTimer);
      this.voiceSubTimer = null;
    }
    this.elVoiceSub.classList.add('hidden');
  }

  private syncPauseModalUi(): void {
    this.elPauseBgmName.textContent = sound.getBgmThemeLabel();
    const bgmOn = !sound.isBgmMuted();
    const sfxOn = !sound.isSfxMuted();
    this.elPauseOptBgm.textContent = bgmOn ? '🎵 音乐：开' : '🔇 音乐：关';
    this.elPauseOptBgm.classList.toggle('active', bgmOn);
    this.elPauseOptSfx.textContent = sfxOn ? '⚔ 音效：开' : '🔇 音效：关';
    this.elPauseOptSfx.classList.toggle('active', sfxOn);
    this.elPauseOptAuto.textContent = this.game.autoCollect ? '🧲 自动拾取：开' : '🧲 自动拾取：关';
    this.elPauseOptAuto.classList.toggle('active', this.game.autoCollect);
    const isTauri = steamBridge.isTauriDesktop();
    this.elBtnPauseQuitApp.classList.toggle('hidden', !isTauri);
    this.elBtnTitleQuit.classList.toggle('hidden', !isTauri);
    const canRerollDevMap = this.game.gameMode === 'development' && this.game.pvpMode === 'pvp_ai';
    this.elBtnPauseRerollMap.classList.toggle('hidden', !canRerollDevMap);
  }

  refreshSettingsView(): void {
    this.syncSettingsUi();
  }

  refreshAfterProfileSync(): void {
    this.syncSettingsUi();
    this.updateTitleRecord();
    this.renderTitleShowcase();
    this.buildCampaignList();
    if (!this.elModalAchievements.classList.contains('hidden')) {
      this.renderAchievementsModal();
    }
    if (!this.elModalArmory.classList.contains('hidden')) {
      this.renderArmory();
    }
    applyI18nToDocument(document);
  }

  isTitleVisible(): boolean {
    return !this.elTitleScreen.classList.contains('hidden');
  }

  toggleDpsOverlay(): void {
    const show = this.elDpsOverlay.classList.contains('hidden');
    this.elDpsOverlay.classList.toggle('hidden', !show);
    this.elBtnDps.classList.toggle('active', show);
    if (show) {
      this.lastDpsRenderMs = 0;
      this.updateDpsOverlay(true);
    }
    sound.playClick();
  }

  closeDpsOverlay(): void {
    this.elDpsOverlay.classList.add('hidden');
    this.elBtnDps.classList.remove('active');
  }

  closeTopModal(): boolean {
    if (!this.elModalAccount.classList.contains('hidden')) {
      if (this.isAccountGateLocked()) {
        return true;
      }
      this.elModalAccount.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
      return true;
    }
    const modals = [
      this.elModalCredits,
      this.elModalAchievements,
      this.elModalPause,
      this.elModalTrialBriefing,
      this.elModalMandateBriefing,
      this.elModalDiplomacy,
      this.elModalTroopConfig,
      this.elModalArmory,
      this.elModalMp,
      this.elModalSettings,
      this.elModalEndgame,
      this.elModalCodex,
      this.elModalCamp
    ];
    for (const m of modals) {
      if (!m.classList.contains('hidden')) {
        m.classList.add('hidden');
        if (m === this.elModalMandateBriefing && this.game.openingCharterPending) {
          this.game.dismissOpeningCharter();
        }
        if (m === this.elModalArmory) {
          this.elArmoryForgeResult.classList.add('hidden');
          if (!this.isTitleVisible() && this.game.outcome !== 'playing') {
            this.elModalResult.classList.remove('hidden');
          }
          this.updateTitleRecord();
        }
        this.syncSystemPause();
        sound.playClick();
        return true;
      }
    }
    if (this.formationPopOpen) {
      this.formationPopOpen = false;
      this.elTroopFormationPop.classList.add('hidden');
      this.elBtnTroopFormation.classList.remove('active');
      sound.playClick();
      return true;
    }
    return false;
  }

  hideTooltip(source?: 'ui' | 'field'): void {
    if (source && this.tooltipSource !== source) return;
    this.tooltipSource = 'none';
    this.elTooltip.classList.add('hidden');
  }

  private showTooltipAt(clientX: number, clientY: number, html: string, source: 'ui' | 'field'): void {
    if (this.isTitleVisible() || this.game.systemPaused) {
      this.hideTooltip();
      return;
    }
    this.tooltipSource = source;
    if (this.elTooltip.innerHTML !== html) {
      this.elTooltip.innerHTML = html;
    }
    this.elTooltip.classList.remove('hidden');

    const pad = 14;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tw = this.elTooltip.offsetWidth || 268;
    const th = this.elTooltip.offsetHeight || 130;

    let left = clientX + pad;
    if (left + tw + 10 > vw) {
      left = clientX - tw - pad;
    }
    left = Math.max(10, Math.min(vw - tw - 10, left));

    let top = clientY - 12;
    if (top + th + 10 > vh) {
      top = vh - th - 10;
    }
    top = Math.max(10, top);

    this.elTooltip.style.left = `${Math.round(left)}px`;
    this.elTooltip.style.top = `${Math.round(top)}px`;
  }

  updateFieldTooltip(clientX: number, clientY: number, worldX: number, worldY: number): void {
    if (this.tooltipSource === 'ui') return;
    const hit = this.game.getHoverEntityAt(worldX, worldY);
    if (!hit) {
      // Hovering a live destructible/repairable bridge, carved void tile, special terrain tile, or wasteland/fertile plot!
      const cell = this.game.worldToCell(worldX, worldY);
      const tile = cell ? this.game.tiles[cell.row]?.[cell.col] : undefined;
      const en = getLocale() === 'en-US';
      const bridge =
        this.game.getBridgeAtWorld(worldX, worldY) ??
        (cell ? this.game.getBridgeAtCell(cell.row, cell.col) : null);
      const bridgeFog = bridge
        ? this.game.isFogActive()
          ? this.game.getFogAtCell(bridge.row, bridge.col)
          : 2
        : 0;
      if (bridge && bridgeFog >= 1) {
        const effState =
          bridge.state === 'repairing' && bridge.repairingSide === 'enemy' && bridgeFog < 2
            ? 'destroyed'
            : bridge.state;
        const pct = Math.min(100, Math.round(bridge.repairProgress * 100));
        const stateTag =
          effState === 'intact'
            ? en
              ? 'Intact'
              : '完好通车'
            : effState === 'damaged'
            ? en
              ? 'Damaged'
              : '受损警戒'
            : effState === 'repairing'
            ? en
              ? `Repairing ${pct}%`
              : `抢修中 ${pct}%`
            : en
            ? 'Destroyed'
            : '💥 已断桥';
        const hintLine =
          effState === 'destroyed'
            ? en
              ? `Bridge severed! Ground troops cannot cross river. Click to send an Engineer Soldier (${BRIDGE_REPAIR_GRAIN}G/${BRIDGE_REPAIR_IRON}I) to rebuild.`
              : `河道已断绝，陆军无法渡河！左键点击可派【👷 工程兵】(${BRIDGE_REPAIR_GRAIN}粮/${BRIDGE_REPAIR_IRON}铁) 抵岸抢修；🦅 天工火鸢可飞越。`
            : effState === 'repairing'
            ? en
              ? `Engineers are reconstructing this crossing (${pct}%). Enemy repairs can be disrupted by firepower.`
              : `工程兵正在搭架抢修桥梁（${pct}%）；敌方修桥可被我方火力或飞鸢打断！`
            : en
            ? 'Key river crossing. Select troops and right-click (or click to inspect) to bombard & sever enemy advance!'
            : '战略渡河咽喉：左键点击可检视/修桥，选中部队右键集火（或派 🦅 天工火鸢投弹 1.6× 伤）可炸毁断路！';
        const html = `
          <div class="tt-head">
            <span class="tt-title">🌉 ${en ? bridge.nameEn : bridge.nameZh}</span>
            <span class="tt-tag">${stateTag}</span>
          </div>
          <div class="tt-stats">
            <span>${en ? 'Durability' : '桥体耐久'} <b>${Math.max(0, Math.round(bridge.hp))}/${bridge.maxHp}</b></span>
            <span>${en ? 'Crossing' : '桥向'} <b>${bridge.orientation === 'v' ? (en ? 'North-South' : '南北渡') : en ? 'West-East' : '东西渡'}</b></span>
          </div>
          <div class="tt-desc">· ${hintLine}</div>
        `;
        this.showTooltipAt(clientX, clientY, html, 'field');
        return;
      }
      if (tile && tile.playable === false) {
        const vk = tile.voidKind ?? 'cliff';
        const title =
          vk === 'deep_sea'
            ? en
              ? '🌊 Vast Ocean'
              : '🌊 浩瀚沧海'
            : vk === 'deep_water'
            ? en
              ? '🌊 Deep River Bay'
              : '🌊 深水江湾'
            : vk === 'ravine'
            ? en
              ? '🌲 Deep Forest Ravine'
              : '🌲 密林深涧'
            : en
            ? '⛰ Sheer Cliff Wall'
            : '⛰ 险峻绝壁';
        const tag =
          vk === 'deep_sea'
            ? en
              ? 'Impassable Sea'
              : '天险海域'
            : vk === 'deep_water'
            ? en
              ? 'Water Barrier'
              : '天然水障'
            : vk === 'ravine'
            ? en
              ? 'Natural Barrier'
              : '天然险障'
            : en
            ? 'Impassable'
            : '不可通行/建造';
        const desc =
          vk === 'deep_sea'
            ? `${t('hud.voidDeepSea')} — ${
                en
                  ? 'Natural coastal ocean boundary surrounding the continent. Impassable and non-buildable.'
                  : '环绕大陆的天然沧海天险，不可通行、不可建造，塑造真实半岛与海湾格局。'
              }`
            : vk === 'deep_water'
            ? en
              ? 'Natural deep-water boundary shaping this historical war map. Ground units cannot cross and structures cannot be built here.'
              : '构成非矩形历史古战图的天然水域边界：不可建造设施，陆军需经由古渡桥道绕行渡越。'
            : vk === 'ravine'
            ? en
              ? 'Dense valley ravine that naturally divides battle fronts. Impassable and non-buildable.'
              : '天然险峻林涧沟壑，自然分割各路战线：不可通行亦不可建造。'
            : en
            ? 'Steep mountain cliff wall forming natural choke points. Impassable and non-buildable.'
            : '天然绝壁关隘，不可通行或建造，利用峡口高地与咽喉布阵可一夫当关！';
        const html = `
          <div class="tt-head">
            <span class="tt-title">${title}</span>
            <span class="tt-tag">${tag}</span>
          </div>
          <div class="tt-desc">· ${desc}</div>
        `;
        this.showTooltipAt(clientX, clientY, html, 'field');
      } else if (tile && tile.hasBridge) {
        const meta = TERRAIN_META[tile.terrain];
        const html = `
          <div class="tt-head">
            <span class="tt-title">${en ? '🌉 Ancient Bridge Crossing' : '🌉 古渡桥道'}</span>
            <span class="tt-tag">${en ? '+8% Move Speed' : '全速通行 +8%'}</span>
          </div>
          <div class="tt-desc">· ${
            en
              ? 'Key strategic crossing: infantry, cavalry, and siege units march across at +8% movement speed.'
              : '兵家必争咽喉渡桥：步骑全军可全速畅行过桥（移速 +8%），桥头设伏极易重创敌军！'
          }</div>
          ${meta.rules.map((r) => `<div class="tt-desc">· ${r}</div>`).join('')}
        `;
        this.showTooltipAt(clientX, clientY, html, 'field');
      } else if (tile && (tile.wasteland || tile.fertile || tile.terrain !== 'plain')) {
        const meta = TERRAIN_META[tile.terrain];
        const tLoc = getTerrainText(tile.terrain);
        const extraHtml = tile.wasteland
          ? en
            ? `<div class="tt-synergy">🌱 Wasteland: Left-click to reclaim for free (+45 Grain/+15 Iron) and convert to Fertile Farmland (+35% output)!</div>`
            : `<div class="tt-synergy">🌱 荒地待开垦：左键直接点击免费开垦，立即获得 +45粮/+15铁 并化为【沃土良田 (+35%产)】！</div>`
          : tile.fertile
          ? en
            ? `<div class="tt-synergy">🌾 Fertile Farmland: Granaries and Foundries built here gain +35% output permanently!</div>`
            : `<div class="tt-synergy">🌾 沃土良田：建造【屯田粮仓】或【铁匠工坊】在此处产速永久 +35%！</div>`
          : '';
        const html = `
          <div class="tt-head">
            <span class="tt-title">${
              tile.wasteland
                ? en
                  ? '🌱 Unreclaimed Wasteland'
                  : '🌱 荒地待开垦'
                : tile.fertile
                ? en
                  ? '🌾 Fertile Farmland'
                  : '🌾 沃土良田'
                : `${meta.icon} ${tLoc.name}`
            }</span>
            <span class="tt-tag">${
              tile.wasteland
                ? en
                  ? 'Reclaimable'
                  : '发展开垦'
                : tile.fertile
                ? en
                  ? '+35% Output'
                  : '+35%产出'
                : tLoc.badge
            }</span>
          </div>
          ${tLoc.rules.map((r) => `<div class="tt-desc">· ${r}</div>`).join('')}
          ${extraHtml}
        `;
        this.showTooltipAt(clientX, clientY, html, 'field');
      } else {
        this.hideTooltip('field');
      }
      return;
    }

    const en = getLocale() === 'en-US';
    if (hit.kind === 'hero') {
      const h = hit.hero;
      const ht = getHeroText(h.defId);
      const aliveSec = Math.max(1, this.game.getElapsedSec() - h.deployTime);
      const dps = Math.round(h.damageDealt / aliveSec);
      const stanceLabel = h.stance === 'guard' ? (en ? '🛡 Hold' : '🛡 固守') : en ? '⚔ Assault' : '⚔ 突击';
      const html = `
        <div class="tt-head">
          <span class="tt-title">${ht.name} · ${ht.title}</span>
          <span class="tt-tag">${stanceLabel}</span>
        </div>
        <div class="tt-stats">
          <span>${en ? 'HP' : '耐久'} <b>${Math.round(h.hp)}/${h.maxHp}</b></span>
          <span>${en ? 'Rage' : '怒气'} <b>${Math.floor(h.rage)}/100</b></span>
          <span>${en ? 'ATK' : '攻击'} <b>${h.atk}</b></span>
          <span>${en ? 'DPS' : '秒伤'} <b>${dps}/s</b></span>
          <span>${en ? 'Total DMG' : '累计伤害'} <b>${Math.round(h.damageDealt)}</b></span>
          <span>${en ? 'Kills' : '歼敌'} <b>${h.kills}</b></span>
        </div>
        <div class="tt-desc">${
          en
            ? 'Right-click to toggle [Hold/Assault]; Left-drag to marquee-select squads.'
            : '右键单击可秒切【固守/突击】；左键拖拽可框选编队。'
        }</div>
      `;
      this.showTooltipAt(clientX, clientY, html, 'field');
    } else if (hit.kind === 'enemy') {
      const e = hit.enemy;
      const statuses: string[] = [];
      if (e.statuses.fire > 0) statuses.push(`${en ? '🔥Burn' : '🔥灼烧'}(${e.statuses.fire.toFixed(1)}s)`);
      if (e.statuses.water > 0) statuses.push(`${en ? '💧Wet' : '💧潮湿'}(${e.statuses.water.toFixed(1)}s)`);
      if (e.statuses.wind > 0) statuses.push(`${en ? '🌪Wind' : '🌪附风'}(${e.statuses.wind.toFixed(1)}s)`);
      if (e.statuses.lightning > 0) statuses.push(`${en ? '⚡Shock' : '⚡感电'}(${e.statuses.lightning.toFixed(1)}s)`);
      if (e.statuses.armorBreak > 0) statuses.push(`${en ? '🛡Break' : '🛡破甲'}(${e.statuses.armorBreak.toFixed(1)}s)`);
      if (e.statuses.charm > 0) statuses.push(`${en ? '🌸Charm' : '🌸魅惑'}(${e.statuses.charm.toFixed(1)}s)`);
      const enemyTitle = en ? getEnemyKindLabel(e.kind) : e.name;
      const html = `
        <div class="tt-head">
          <span class="tt-title">${enemyTitle}</span>
          <span class="tt-tag">${e.isBoss ? (en ? 'Warlord Boss' : '强敌 Boss') : en ? 'Enemy Unit' : '敌军单位'}</span>
        </div>
        <div class="tt-stats">
          <span>${en ? 'HP' : '生命'} <b>${Math.round(e.hp)}/${e.maxHp}</b></span>
          <span>${en ? 'ATK' : '攻击'} <b>${e.atk}</b></span>
          <span>${en ? 'SPD' : '移速'} <b>${Math.round(e.speed)}</b></span>
          <span>${en ? 'Bounty' : '悬赏'} <b>${en ? `${e.grainReward}G/${e.ironReward}I` : `${e.grainReward}粮/${e.ironReward}铁`}</b></span>
        </div>
        <div class="tt-desc">${
          statuses.length > 0
            ? `${en ? 'Active Statuses: ' : '当前状态：'}${statuses.join(' · ')}`
            : en
            ? 'No active status (apply Wind/Fire/Water/Lightning for combos)'
            : '当前无异常状态（可附着风/火/水/雷触发反应）'
        }</div>
      `;
      this.showTooltipAt(clientX, clientY, html, 'field');
    } else if (hit.kind === 'building') {
      const b = hit.building;
      const bt = getBuildingText(b.defId);
      const spec = getBuildingTierSpec(b.defId, b.level);
      const tierTitle = bt.tierNames[Math.max(0, Math.min(3, b.level - 1))] ?? bt.name;
      const html = `
        <div class="tt-head">
          <span class="tt-title">${tierTitle}</span>
          <span class="tt-tag">Lv.${b.level}/4 · ${bt.roleTag}</span>
        </div>
        <div class="tt-stats">
          <span>${en ? 'HP' : '耐久'} <b>${Math.round(b.hp)}/${b.maxHp}</b></span>
          <span>${en ? 'Output' : '当前产出'} <b>${localizeRuntimeText(spec.outputBadge)}</b></span>
        </div>
        <div class="tt-desc">${localizeRuntimeText(spec.outputDetail)}${spec.auraDetail ? ` · ${localizeRuntimeText(spec.auraDetail)}` : ''}</div>
      `;
      this.showTooltipAt(clientX, clientY, html, 'field');
    } else {
      const op = hit.outpost;
      const ownerTxt =
        op.owner === 'player'
          ? en
            ? 'Allied Outpost (+4G/+1.5I/s)'
            : '汉军已占领 (+4粮/+1.5铁/s)'
          : op.owner === 'enemy'
          ? en
            ? 'Enemy Controlled'
            : '敌军占据中'
          : en
          ? 'Neutral Stronghold'
          : '中立待争夺';
      const pct = Math.round(Math.abs(op.progress) * 100);
      const html = `
        <div class="tt-head">
          <span class="tt-title">🚩 ${localizeRuntimeText(op.label)}</span>
          <span class="tt-tag">${en ? 'Strategic Outpost' : '战略据点'}</span>
        </div>
        <div class="tt-stats">
          <span>${en ? 'Control' : '控制权'} <b>${ownerTxt}</b></span>
          <span>${en ? 'Progress' : '进度'} <b>${pct}%</b></span>
        </div>
        <div class="tt-desc">${
          en
            ? 'Send Assault Heroes or Barracks troops into range to capture for ongoing Grain/Iron income (+1 Granary Cap)!'
            : '派遣突击名将或兵营士卒前压至据点范围即可夺取，持续提供屯田粮铁产速！'
        }</div>
      `;
      this.showTooltipAt(clientX, clientY, html, 'field');
    }
  }

  private buildBuildingTooltipHtml(id: BuildingId, hotkeyIdx: number): string {
    const en = getLocale() === 'en-US';
    const b = BUILDING_DEFS[id];
    const bt = getBuildingText(id);
    const t1 = getBuildingTierSpec(id, 1);
    const t4 = getBuildingTierSpec(id, 4);
    const keyHint = hotkeyIdx < 9 ? (en ? `Key ${hotkeyIdx + 1}` : `快捷键 ${hotkeyIdx + 1}`) : `T${b.tier}`;
    return `
      <div class="tt-head">
        <span class="tt-title">${bt.name}</span>
        <span class="tt-tag">${bt.roleTag} · ${keyHint}</span>
      </div>
      <div class="tt-stats">
        <span>${en ? 'Cost' : '造价'} <b>${
          en
            ? `${b.grainCost}G${b.ironCost > 0 ? ` / ${b.ironCost}I` : ''}`
            : `${b.grainCost}粮${b.ironCost > 0 ? ` / ${b.ironCost}铁` : ''}`
        }</b></span>
        <span>${en ? 'Req' : '需主营'} <b>T${b.tier}</b></span>
        <span>${en ? 'Lv.1' : '1阶'} <b>${bt.tierNames[0]}</b></span>
        <span>${en ? 'Max Lv.4' : '终阶4级'} <b>${bt.tierNames[3]}</b></span>
      </div>
      <div class="tt-desc">${bt.desc}</div>
      <div class="tt-synergy">✨ ${en ? '4-Tier Growth' : '4阶进阶'}：${localizeRuntimeText(t1.outputBadge)} → ${localizeRuntimeText(t4.outputBadge)}</div>
      ${
        id === 'granary' && this.game.isRts2DMap()
          ? (() => {
              const gCap = this.game.getGranaryCapInfo();
              return en
                ? `<div class="tt-synergy">🌾 Territory Granary Cap: <b>${gCap.current}/${gCap.maxCap}</b> (Base ${gCap.baseCap} · Outposts ${gCap.capturedTerritories}/${gCap.totalTerritories}, +1 cap per captured outpost!)</div>`
                : `<div class="tt-synergy">🌾 领地粮仓上限：<b>${gCap.current}/${gCap.maxCap}</b>（本土上限 ${gCap.baseCap} · 已占领地 ${gCap.capturedTerritories}/${gCap.totalTerritories}，每占领 1 处中立领地 +1 粮仓上限！）</div>`;
            })()
          : ''
      }
      ${
        id === 'barracks'
          ? en
            ? '<div class="tt-synergy">👷 Conquest Core: Automatically trains your first [Engineer Soldier] and unlocks Scouts [C], Spies [I], Guard Hounds [B] & building upgrades!</div>'
            : '<div class="tt-synergy">👷 发展模式核心：建成自动出营首位【工程士兵】，并解锁轻骑斥候 [C]、密探步兵 [I]、营哨军犬 [B] 与全图建筑升阶！</div>'
          : ''
      }
    `;
  }

  private buildHeroTooltipHtml(id: HeroId, hotkeyIdx: number): string {
    const en = getLocale() === 'en-US';
    const h = HERO_DEFS[id];
    const ht = getHeroText(id);
    const elem = getElementLabel(h.element);
    const combos = COMBO_DEFS.filter((c) => c.heroes.includes(id));
    const synHtml =
      combos.length > 0
        ? `<div class="tt-synergy">⚡ ${en ? 'Bond Combos: ' : '羁绊合体：'}${combos
            .map((c) => `${getComboText(c.id).name}(${c.heroes.map((hid) => getHeroText(hid).name).join('+')})`)
            .join(' · ')}</div>`
        : '';
    const keyHint = hotkeyIdx < 9 ? (en ? `Key ${hotkeyIdx + 1}` : `快捷键 ${hotkeyIdx + 1}`) : `T${h.tier}`;
    return `
      <div class="tt-head">
        <span class="tt-title">${ht.name} · ${ht.title}</span>
        <span class="tt-tag">T${h.tier}·${elem} · ${keyHint}</span>
      </div>
      <div class="tt-stats">
        <span>${en ? 'Cost' : '消耗'} <b>${en ? `${h.grainCost}G / ${h.ironCost}I` : `${h.grainCost}粮 / ${h.ironCost}铁`}</b></span>
        <span>${en ? 'HP' : '生命'} <b>${h.maxHp}</b></span>
        <span>${en ? 'ATK' : '攻击'} <b>${h.atk}</b> (${h.attackInterval}s)</span>
        <span>${en ? 'Range/Block' : '射程/阻挡'} <b>${h.rangeTiles}${en ? 't' : '格'} / ${h.blockCount}</b></span>
      </div>
      <div class="tt-stance">🛡 ${ht.guardDesc}</div>
      <div class="tt-stance assault">⚔ ${ht.assaultDesc}</div>
      <div class="tt-desc"><b>${en ? `Ult [${ht.skillName}]: ` : `绝技「${ht.skillName}」：`}</b>${ht.skillDesc}</div>
      ${synHtml}
    `;
  }

  private buildRaidTooltipHtml(raidIdx: number): string {
    const en = getLocale() === 'en-US';
    const r = RAID_LIST[raidIdx];
    const keyHint = raidIdx < 9 ? (en ? `Key ${raidIdx + 1}` : `快捷键 ${raidIdx + 1}`) : en ? 'Raid' : '奇袭';
    return `
      <div class="tt-head">
        <span class="tt-title">⚔ ${localizeRuntimeText(r.name)}</span>
        <span class="tt-tag">${localizeRuntimeText(r.incomeBadge)} · ${keyHint}</span>
      </div>
      <div class="tt-stats">
        <span>${en ? 'Cost' : '消耗'} <b>${en ? `${r.grainCost}G / ${r.ironCost}I` : `${r.grainCost}粮 / ${r.ironCost}铁`}</b></span>
        <span>${en ? 'CD' : '冷却'} <b>${r.cooldownSec}s</b></span>
        <span>${en ? '+Grain/s' : '永久产粮'} <b>+${r.incomeGrainBonus}/s</b></span>
        <span>${en ? '+Iron/s' : '永久产铁'} <b>+${r.incomeIronBonus}/s</b></span>
      </div>
      <div class="tt-desc">${localizeRuntimeText(r.desc)}</div>
    `;
  }

  private syncSystemPause(): void {
    const anyBlockingModal =
      !this.elTitleScreen.classList.contains('hidden') ||
      !this.elModalAccount.classList.contains('hidden') ||
      !this.elModalPause.classList.contains('hidden') ||
      !this.elModalCamp.classList.contains('hidden') ||
      !this.elModalCodex.classList.contains('hidden') ||
      !this.elModalEndgame.classList.contains('hidden') ||
      !this.elModalSettings.classList.contains('hidden') ||
      !this.elModalTrialBriefing.classList.contains('hidden') ||
      !this.elModalMandateBriefing.classList.contains('hidden') ||
      !this.elModalDiplomacy.classList.contains('hidden') ||
      !this.elModalTroopConfig.classList.contains('hidden') ||
      !this.elModalAchievements.classList.contains('hidden') ||
      !this.elModalCredits.classList.contains('hidden') ||
      !this.elModalMp.classList.contains('hidden') ||
      !this.elModalArmory.classList.contains('hidden');
    this.game.systemPaused = anyBlockingModal;
    if (anyBlockingModal) {
      this.hideTooltip();
    }
  }

  private hideAllOverlaysForBattle(): void {
    this.elTitleScreen.classList.add('hidden');
    this.elModalAccount.classList.add('hidden');
    this.elModalPause.classList.add('hidden');
    this.elModalCamp.classList.add('hidden');
    this.elModalSettings.classList.add('hidden');
    this.elModalTrialBriefing.classList.add('hidden');
    this.elModalMandateBriefing.classList.add('hidden');
    this.elModalDiplomacy.classList.add('hidden');
    this.elModalTroopConfig.classList.add('hidden');
    this.elModalAchievements.classList.add('hidden');
    this.elModalCredits.classList.add('hidden');
    this.elModalCodex.classList.add('hidden');
    this.elModalEndgame.classList.add('hidden');
    this.elModalMp.classList.add('hidden');
    this.elModalArmory.classList.add('hidden');
    this.elModalResult.classList.add('hidden');
    this.lastQuickKey = '__dirty__';
    this.lastQuickHealKey = '__dirty__';
    this.lastStratKey = '__dirty__';
    this.lastBossHudKey = '__dirty__';
    this.lastDevEraKey = '';
    this.lastRadarMetaKey = '';
    this.lastRadarAlertKey = '';
    this.lastSpyIntelKey = '';
    this.lastStrategyKey = '';
    this.lastPlacementKey = '';
    this.lastTroopBarKey = '';
    this.lastFormationPopKey = '';
    this.lastDiplomacyKey = '';
    this.lastWorldEventKey = '';
    this.lastDeployHoldKey = '';
    this.elWorldEventBar.classList.add('hidden');
    this.elDeployHoldBar.classList.add('hidden');
    this.formationPopOpen = false;
    this.dismissedSpyReportAt = -1;
    this.elSpyIntelCard.classList.add('hidden');
    this.elStrategyPill.classList.add('hidden');
    this.elPlacementHintBar.classList.add('hidden');
    this.elTroopFormationPop.classList.add('hidden');
    this.elTroopCmdBar.classList.add('hidden');
    this.elInspector.classList.remove('above-troop-bar');
    this.elSquadBar.classList.remove('above-troop-bar');
    this.elTutorialBar.classList.remove('above-troop-bar');
    this.elVoiceSub.classList.remove('above-troop-bar');
  }

  private enterBattle(campaignId?: string): void {
    sound.unlock();
    sound.startBgm();
    if (this.mp && this.mp.status !== 'idle') {
      this.mp.disconnect(true);
      this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
    }
    this.hideAllOverlaysForBattle();
    this.hideModeGuide();
    if (campaignId) {
      const camp = CAMPAIGNS.find((c) => c.id === campaignId);
      if (camp) this.game.startCampaign(camp, true);
    } else {
      sound.playDrum();
    }
    this.syncPvpChrome();
    this.syncSystemPause();
    this.syncTutorialBanner();
  }

  private enterTrialBattle(mapTheme?: MapTheme): void {
    sound.unlock();
    sound.startBgm();
    if (this.mp && this.mp.status !== 'idle') {
      this.mp.disconnect(true);
      this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
    }
    this.hideAllOverlaysForBattle();
    this.hideModeGuide();
    this.game.startTrialMode(mapTheme ?? this.mpMapTheme);
    this.syncPvpChrome();
    this.syncSystemPause();
    this.syncTutorialBanner();
  }

  private enterDevelopmentBattle(
    rival: 'ai' | 'p2p_host' | 'p2p_guest',
    opts?: {
      difficulty?: 'normal' | 'hard';
      rivalName?: string;
      mapTheme?: MapTheme;
      devMapArchetype?: DevMapArchetypeId;
      devMapSeed?: number | null;
    }
  ): void {
    sound.unlock();
    sound.startBgm();
    this.hideAllOverlaysForBattle();
    const arch = opts?.devMapArchetype ?? this.devMapArchetype;
    const seed = opts?.devMapSeed !== undefined ? opts.devMapSeed : this.devMapSeed;
    this.game.setDevMapSelection(arch, seed);
    this.game.setPreferredMandate(this.preferredMandate);
    this.game.startDevelopmentMode(rival, opts?.difficulty ?? this.mpDifficulty, {
      rivalName: opts?.rivalName,
      mapTheme: opts?.mapTheme ?? this.mpMapTheme,
      devMapArchetype: arch,
      ...(seed !== null ? { devMapSeed: seed } : {})
    });
    this.lastDevEraKey = '';
    this.lastRadarMetaKey = '';
    this.lastDiplomacyKey = '';
    this.lastWorldEventKey = '';
    this.syncPvpChrome();
    this.syncOpeningCharterModal();
    this.syncSystemPause();
    this.syncTutorialBanner();
    this.triggerFirstMatchModeGuide('development');
  }

  private restartDevWithFreshMap(): void {
    sound.unlock();
    const prevSeed = this.game.activeDevMap?.seed ?? -1;
    let nextSeed = randomDevMapSeed();
    for (let i = 0; i < 6 && nextSeed === prevSeed; i++) {
      nextSeed = randomDevMapSeed();
    }
    this.devMapSeed = null;
    this.buildDevMapPickers();
    this.enterDevelopmentBattle('ai', {
      difficulty: this.game.pvpDifficulty,
      devMapArchetype: this.devMapArchetype,
      devMapSeed: nextSeed
    });
    // Keep selection seed auto-random so future restarts continue rolling fresh maps
    this.game.setDevMapSelection(this.devMapArchetype, null);
    sound.playDrum();
  }

  private enterPvpBattle(
    mode: 'pvp_ai' | 'pvp_host' | 'pvp_guest',
    opts?: { difficulty?: 'normal' | 'hard'; rivalName?: string; mapTheme?: MapTheme }
  ): void {
    sound.unlock();
    sound.startBgm();
    this.hideAllOverlaysForBattle();
    this.hideModeGuide();
    this.game.startPvpMatch(mode, { ...opts, mapTheme: opts?.mapTheme ?? this.mpMapTheme });
    this.syncPvpChrome();
    this.syncSystemPause();
    this.syncTutorialBanner();
  }

  private enterSiegeBattle(
    scenarioId: SiegeScenarioId,
    opts: {
      rival: 'ai' | 'p2p_host' | 'p2p_guest';
      role: SiegeRole;
      difficulty?: 'normal' | 'hard';
      rivalName?: string;
    }
  ): void {
    sound.unlock();
    sound.startBgm();
    if (opts.rival === 'ai' && this.mp && this.mp.status !== 'idle') {
      this.mp.disconnect(true);
      this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
    }
    this.hideAllOverlaysForBattle();
    this.game.startSiegeMode(scenarioId, {
      rival: opts.rival,
      role: opts.role,
      difficulty: opts.difficulty ?? this.mpDifficulty,
      rivalName: opts.rivalName
    });
    this.lastSiegeKey = '';
    this.syncPvpChrome();
    // Attacker immediately opens the Send-Raid / Lane-Picker tab for crisp breaching!
    if (opts.role === 'attacker') {
      this.switchTab('raids');
    } else {
      this.switchTab('buildings');
    }
    this.syncSystemPause();
    this.syncTutorialBanner();
    this.triggerFirstMatchModeGuide('siege');
  }

  private syncPvpChrome(): void {
    const inPvp = isPvpMode(this.game.pvpMode);
    this.elTabRaids.classList.toggle('hidden', !inPvp);
    this.elDockTabs.classList.toggle('has-raids', inPvp);
    this.elRivalBar.classList.toggle('hidden', !inPvp);
    this.elDpsOverlay.classList.toggle('below-rival', inPvp);
    this.elBtnPvp.classList.toggle('live', inPvp);
    if ((!inPvp || (this.game.gameMode === 'development' && this.game.developmentEra < 2)) && this.activeTab === 'raids') {
      this.switchTab('buildings');
    }
    this.elPvpRaidBar.classList.toggle('hidden', !inPvp || this.activeTab !== 'raids');
    this.lastRaidLaneKey = '';
    this.lastDeckKey = '';
  }

  switchTab(tab: 'buildings' | 'heroes' | 'raids'): void {
    if (tab === 'raids' && !isPvpMode(this.game.pvpMode)) return;
    this.activeTab = tab;
    this.elTabBuildings.classList.toggle('active', tab === 'buildings');
    this.elTabHeroes.classList.toggle('active', tab === 'heroes');
    this.elTabRaids.classList.toggle('active', tab === 'raids');
    this.elPvpRaidBar.classList.toggle('hidden', tab !== 'raids' || !isPvpMode(this.game.pvpMode));
    if (tab === 'raids') {
      this.game.selection = null;
    }
    this.hideTooltip('ui');
    this.lastRaidLaneKey = '';
    this.lastDeckKey = '';
  }

  cycleDockTab(): void {
    if (isPvpMode(this.game.pvpMode)) {
      const next =
        this.activeTab === 'buildings'
          ? 'heroes'
          : this.activeTab === 'heroes'
          ? 'raids'
          : 'buildings';
      this.switchTab(next);
    } else {
      this.switchTab(this.activeTab === 'buildings' ? 'heroes' : 'buildings');
    }
  }

  selectSlotByIndex(idx: number): void {
    if (this.activeTab === 'buildings') {
      const b = BUILDING_LIST[idx];
      if (b) this.selectBuildingCard(b.id);
    } else if (this.activeTab === 'heroes') {
      const h = HERO_LIST[idx];
      if (h) this.selectHeroCard(h.id);
    } else if (this.activeTab === 'raids') {
      const r = RAID_LIST[idx];
      if (r) {
        this.game.sendRaid(r.id);
        this.lastDeckKey = '';
      }
    }
  }

  private syncDifficultyUi(): void {
    const mode = this.game.difficulty;
    const cfg = getDifficultyConfig(mode);
    const bars = [this.elTitleDiffBar, this.elMpDiffBar, this.elSettingsDiffBar];
    for (const bar of bars) {
      bar.querySelectorAll<HTMLButtonElement>('.diff-pill').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.diff === mode);
      });
    }
    this.elTitleDiffDesc.textContent = cfg.desc;
    this.elBtnAutoCollect.classList.toggle('active', this.game.autoCollect);
    this.elOptAutoCollect.textContent = this.game.autoCollect ? '开启' : '关闭';
    this.elOptAutoCollect.classList.toggle('active', this.game.autoCollect);
  }

  private syncTutorialBanner(): void {
    const hint = this.isTitleVisible() ? null : this.game.getTutorialHint();
    const key = hint ? `${hint.step}:${hint.badge}` : 'hidden';
    if (key === this.lastTutorialKey) return;
    this.lastTutorialKey = key;

    this.elTutorialBar.classList.toggle('hidden', !hint);
    if (hint) {
      this.elTutBadge.textContent = hint.badge;
      this.elTutText.textContent = hint.text;
      const dots = this.elTutDots.querySelectorAll<HTMLElement>('.tut-dot');
      dots.forEach((dot, idx) => {
        dot.classList.toggle('done', idx < hint.step);
        dot.classList.toggle('active', idx === hint.step);
      });
    }
  }

  private bindStaticControls(): void {
    // Title Screen 5-Mode & Armory buttons
    document.getElementById('btn-title-start')!.addEventListener('click', () => {
      const reco = saveStore.getRecommendedContinueTarget();
      const campId = reco.mode === 'campaign' && reco.campaignId ? reco.campaignId : 'hulao';
      this.tryEnterCampaign(campId);
    });
    document.getElementById('btn-title-siege')!.addEventListener('click', () => {
      sound.unlock();
      this.showcaseMode = 'siege';
      this.renderTitleShowcase();
      this.elSiegeShowcaseBar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      sound.sfxUiClick();
    });
    this.elBtnSiegePvc.addEventListener('click', () => {
      this.siegePlayKind = 'pvc';
      this.renderTitleShowcase();
      sound.sfxUiClick();
    });
    this.elBtnSiegePvp.addEventListener('click', () => {
      this.siegePlayKind = 'pvp';
      this.renderTitleShowcase();
      sound.sfxUiClick();
    });
    this.elBtnSiegeDef.addEventListener('click', () => {
      this.siegeRole = 'defender';
      this.syncSiegeRoleButtons();
      this.renderTitleShowcase();
      sound.sfxUiClick();
    });
    this.elBtnSiegeAtk.addEventListener('click', () => {
      this.siegeRole = 'attacker';
      this.syncSiegeRoleButtons();
      this.renderTitleShowcase();
      sound.sfxUiClick();
    });
    this.elBtnSiegeLaunch.addEventListener('click', () => {
      sound.unlock();
      if (this.siegePlayKind === 'pvp') {
        this.openMultiplayerModal('online', 'siege');
      } else {
        this.enterSiegeBattle(this.siegeScenarioId, {
          rival: 'ai',
          role: this.siegeRole,
          difficulty: this.mpDifficulty
        });
      }
    });
    this.elBtnSiegeTactic.addEventListener('click', () => {
      sound.unlock();
      this.game.castSiegeTactic();
      this.lastSiegeKey = '';
    });
    this.elBtnSiegeFortify.addEventListener('click', () => {
      sound.unlock();
      this.game.fortifySiegeWall();
      this.lastSiegeKey = '';
    });
    this.elBossHudBar.addEventListener('click', () => {
      const boss = this.game.getActiveBoss();
      if (!boss) return;
      sound.unlock();
      this.game.focusEnemyUid = boss.uid;
      this.game.setCameraX(boss.x - 640);
      sound.playClick();
    });
    document.getElementById('btn-title-dev')!.addEventListener('click', () => {
      this.openMultiplayerModal('ai', 'development');
    });
    document.getElementById('btn-title-pvp')!.addEventListener('click', () => {
      this.openMultiplayerModal('ai', 'skirmish');
    });
    this.elBtnTitleTrial.addEventListener('click', () => {
      this.tryOpenTrialBriefing();
    });
    this.elBtnTrialBriefStart.addEventListener('click', () => {
      sound.unlock();
      this.elModalTrialBriefing.classList.add('hidden');
      this.enterTrialBattle(this.pendingTrialMapTheme);
    });
    this.elBtnTrialBriefCancel.addEventListener('click', () => {
      this.elModalTrialBriefing.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    document.getElementById('close-trial-briefing')!.addEventListener('click', () => {
      this.elModalTrialBriefing.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    this.elBtnReleaseDeployHold.addEventListener('click', () => {
      sound.unlock();
      this.game.releaseDeploymentHold();
      this.lastDeployHoldKey = '';
      this.updateDeployHoldBar();
      this.syncStageTopBarVisibility();
    });
    document.getElementById('btn-title-armory')!.addEventListener('click', () => {
      this.openArmoryModal();
    });
    this.elBtnTitleDailySupply.addEventListener('click', () => {
      this.claimDailySupplyFromLobby();
    });
    this.elBtnTitleEndgame.addEventListener('click', () => {
      sound.unlock();
      this.openEndgameModal();
      sound.playClick();
    });
    document.getElementById('close-endgame')!.addEventListener('click', () => {
      this.elModalEndgame.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    this.elModalEndgame.addEventListener('click', (ev) => {
      if (ev.target === this.elModalEndgame) {
        this.elModalEndgame.classList.add('hidden');
        this.syncSystemPause();
        sound.playClick();
      }
    });
    // Consistent backdrop click-to-close across all remaining dismissible modals
    for (const modalEl of [
      this.elModalCodex,
      this.elModalCamp,
      this.elModalMp,
      this.elModalPause,
      this.elModalTrialBriefing,
      this.elModalDiplomacy,
      this.elModalMandateBriefing
    ]) {
      modalEl.addEventListener('click', (ev) => {
        if (ev.target !== modalEl) return;
        modalEl.classList.add('hidden');
        if (modalEl === this.elModalMandateBriefing && this.game.openingCharterPending) {
          this.game.dismissOpeningCharter();
        }
        this.syncSystemPause();
        sound.playClick();
      });
    }
    this.elModalArmory.addEventListener('click', (ev) => {
      if (ev.target !== this.elModalArmory) return;
      this.elModalArmory.classList.add('hidden');
      this.elArmoryForgeResult.classList.add('hidden');
      if (!this.isTitleVisible() && this.game.outcome !== 'playing') {
        this.elModalResult.classList.remove('hidden');
      }
      this.updateTitleRecord();
      this.syncSystemPause();
      sound.playClick();
    });
    document.getElementById('btn-armory')!.addEventListener('click', () => {
      this.openArmoryModal();
    });
    document.getElementById('btn-result-armory')!.addEventListener('click', () => {
      this.elModalResult.classList.add('hidden');
      this.openArmoryModal();
    });
    this.elBtnDevReclaim.addEventListener('click', () => {
      sound.unlock();
      this.game.reclaimNextWasteland();
      this.lastDevEraKey = '';
    });
    this.elBtnDevScoutCav.addEventListener('click', () => {
      sound.unlock();
      this.game.deployScout('scout_cavalry');
      this.lastDevEraKey = '';
      this.lastRadarMetaKey = '';
    });
    this.elBtnDevSpy.addEventListener('click', () => {
      sound.unlock();
      this.game.deployScout('scout_infantry');
      this.lastDevEraKey = '';
      this.lastRadarMetaKey = '';
    });
    this.elBtnDevHound.addEventListener('click', () => {
      sound.unlock();
      this.game.deployPlayerHound();
      this.lastDevEraKey = '';
    });
    this.elBtnRecruitSkyKite.addEventListener('click', () => {
      sound.unlock();
      this.game.recruitSkyKite();
      this.lastDevEraKey = '';
    });
    this.elBtnOpenDiplomacy.addEventListener('click', () => {
      sound.unlock();
      this.openDiplomacyModal();
    });
    document.getElementById('close-diplomacy')!.addEventListener('click', () => {
      this.elModalDiplomacy.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    this.elBtnReopenCharter.addEventListener('click', () => {
      sound.unlock();
      this.elModalDiplomacy.classList.add('hidden');
      this.openVictoryCharterModal(false);
      sound.playClick();
    });
    this.elBtnDismissCharter.addEventListener('click', () => {
      sound.unlock();
      this.elModalMandateBriefing.classList.add('hidden');
      if (this.game.openingCharterPending) {
        this.game.dismissOpeningCharter();
      } else {
        sound.playClick();
      }
      this.syncSystemPause();
    });
    const bindMandateBar = (container: HTMLElement): void => {
      container.querySelectorAll<HTMLButtonElement>('.mandate-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          sound.unlock();
          const opt = (btn.dataset.mandate || 'random') as MandatePickerOption;
          this.preferredMandate = opt;
          this.game.setPreferredMandate(opt);
          this.syncMandatePickerUi();
          sound.playClick();
        });
      });
    };
    bindMandateBar(this.elDevMandatePills);
    bindMandateBar(this.elMpMandatePills);
    this.bindLordNameInputs();
    this.elBtnDevAdvance.addEventListener('click', () => {
      sound.unlock();
      this.game.advanceDevelopmentEra();
      this.lastDevEraKey = '';
    });
    this.elRadarAlertPill.addEventListener('click', () => {
      sound.unlock();
      const ping = this.game.getLatestRadarAlert();
      if (ping) {
        this.game.centerCameraOnWorldPos(ping.x, ping.y, false);
        sound.playClick();
      }
    });
    this.elBtnSpyIntelClose.addEventListener('click', () => {
      sound.unlock();
      if (this.game.spyIntel) {
        this.dismissedSpyReportAt = this.game.spyIntel.updatedAtSec;
      }
      this.lastSpyIntelKey = '';
      this.elSpyIntelCard.classList.add('hidden');
      sound.playClick();
    });
    this.elBtnPlacementCancel.addEventListener('click', () => {
      sound.unlock();
      this.game.cancelTargeting();
      this.lastPlacementKey = '';
      this.lastTroopBarKey = '';
      this.lastDeckKey = '';
      sound.playClick();
    });

    // Development Mode Per-Unit-Class Quick Command Bar, Formation Popover & Custom Settings Modal
    const bindTroopClassBtn = (btn: HTMLButtonElement, cls: TroopClassId): void => {
      const buildTip = (): string => {
        const s = this.game.getTroopClassSummaries().find((x) => x.classId === cls);
        if (!s) return '';
        const meta = TROOP_CLASS_META[cls];
        const ord = TROOP_ORDER_META[s.order];
        const actOpt = TROOP_QUICK_ACTION_OPTIONS[cls].find((o) => o.kind === s.quickAction);
        const rallyStr = s.rallyActive
          ? `第 ${s.rallyRow + 1} 路 · 第 ${s.rallyCol + 1} 列`
          : `默认阵位（第 ${s.rallyRow + 1} 路 · 第 ${s.rallyCol + 1} 列）`;
        const altKey = cls === 'cavalry' ? 'Alt+1' : cls === 'infantry' ? 'Alt+2' : 'Alt+3';
        return `
          <div class="tt-head"><b>${meta.icon} ${meta.label} · ${ord.icon} ${ord.label}</b><span class="tt-tag">指令 ${s.hotkey} · 选兵 ${altKey}</span></div>
          <div class="tt-stats">
            <span>在阵士兵 <b>${s.allyCount}</b></span>
            <span>同系名将 <b>${s.heroCount}</b></span>
          </div>
          <div class="tt-desc">${ord.desc}</div>
          <div class="tt-tip">⚡ 点击 / 按 [${s.hotkey}]：<b>${actOpt?.label ?? s.quickActionLabel}</b> — ${actOpt?.desc ?? ''}</div>
          <div class="tt-tip">🎯 <b>Shift+点击 / 按 [${altKey}]</b>：全选场上全部【${meta.label}】</div>
          <div class="tt-meta">🚩 集结旗位：${rallyStr}</div>
        `;
      };
      btn.addEventListener('click', (ev) => {
        sound.unlock();
        if (ev.shiftKey || ev.altKey) {
          this.game.selectArmyByClass(cls);
          this.lastSquadKey = '';
          return;
        }
        this.game.executeTroopQuickAction(cls);
        this.lastTroopBarKey = '';
        this.lastFormationPopKey = '';
      });
      btn.addEventListener('pointerenter', (ev) => {
        if (ev.pointerType === 'mouse') {
          this.showTooltipAt(ev.clientX, ev.clientY, buildTip(), 'ui');
        }
      });
      btn.addEventListener('pointermove', (ev) => {
        if (ev.pointerType === 'mouse' && this.tooltipSource === 'ui') {
          this.showTooltipAt(ev.clientX, ev.clientY, buildTip(), 'ui');
        }
      });
      btn.addEventListener('pointerleave', () => this.hideTooltip('ui'));
    };
    bindTroopClassBtn(this.elBtnTroopCav, 'cavalry');
    bindTroopClassBtn(this.elBtnTroopInf, 'infantry');
    bindTroopClassBtn(this.elBtnTroopRng, 'ranged');

    const bindRallyBtn = (btn: HTMLButtonElement, cls: TroopClassId): void => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        sound.unlock();
        if (this.game.rallyPlacementClass === cls) {
          this.game.cancelTargeting();
        } else {
          this.game.armRallyPlacement(cls);
        }
        this.lastTroopBarKey = '';
        this.lastPlacementKey = '';
        sound.playClick();
      });
    };
    bindRallyBtn(this.elBtnRallyCav, 'cavalry');
    bindRallyBtn(this.elBtnRallyInf, 'infantry');
    bindRallyBtn(this.elBtnRallyRng, 'ranged');

    this.elBtnTroopFormation.addEventListener('click', (ev) => {
      ev.stopPropagation();
      sound.unlock();
      this.formationPopOpen = !this.formationPopOpen;
      this.elTroopFormationPop.classList.toggle('hidden', !this.formationPopOpen);
      this.elBtnTroopFormation.classList.toggle('active', this.formationPopOpen);
      if (this.formationPopOpen) {
        this.lastFormationPopKey = '';
        this.renderFormationPopover();
      }
      sound.playClick();
    });
    this.elBtnFormationPopClose.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.formationPopOpen = false;
      this.elTroopFormationPop.classList.add('hidden');
      this.elBtnTroopFormation.classList.remove('active');
      sound.playClick();
    });
    document.addEventListener('pointerdown', (ev) => {
      if (!this.formationPopOpen) return;
      const target = ev.target as Node | null;
      if (
        target &&
        !this.elTroopFormationPop.contains(target) &&
        !this.elBtnTroopFormation.contains(target)
      ) {
        this.formationPopOpen = false;
        this.elTroopFormationPop.classList.add('hidden');
        this.elBtnTroopFormation.classList.remove('active');
      }
    });

    this.elBtnTroopConfig.addEventListener('click', () => {
      sound.unlock();
      this.openTroopConfigModal();
    });
    const closeTroopCfg = (showSavedToast: boolean): void => {
      this.elModalTroopConfig.classList.add('hidden');
      this.syncSystemPause();
      this.lastTroopBarKey = '';
      this.lastFormationPopKey = '';
      sound.playClick();
      if (showSavedToast) {
        this.game.showToast('✅ 分兵种快捷指挥与热键配置已保存并生效！', 2.2);
      }
    };
    this.elCloseTroopConfig.addEventListener('click', () => closeTroopCfg(false));
    this.elBtnTroopCfgSave.addEventListener('click', () => closeTroopCfg(true));
    this.elModalTroopConfig.addEventListener('click', (ev) => {
      if (ev.target === this.elModalTroopConfig) closeTroopCfg(false);
    });
    this.elBtnTroopCfgReset.addEventListener('click', () => {
      sound.unlock();
      this.game.resetTroopClassConfigs();
      this.renderTroopConfigModal();
      this.lastTroopBarKey = '';
      this.lastFormationPopKey = '';
      sound.playClick();
    });
    this.elBtnSpyJump.addEventListener('click', () => {
      sound.unlock();
      this.game.jumpToEnemyBase();
      sound.playClick();
    });
    this.elBtnSpyRaidWeak.addEventListener('click', () => {
      sound.unlock();
      const intel = this.game.spyIntel;
      if (intel) {
        this.game.setPvpRaidLane(intel.weakestRow);
        if (this.game.gameMode === 'development' && this.game.developmentEra < 2) {
          this.game.toastText = `已预选敌方最薄弱第 ${intel.weakestRow + 1} 路，升至发展阶段 2 后即可奇袭出兵！`;
          this.game.toastTimer = 2.6;
        } else {
          this.switchTab('raids');
        }
        this.lastRaidLaneKey = '';
        sound.playClick();
      }
    });
    const buildStrategyTipHtml = (): string => {
      const st = this.game.getActiveStrategy();
      const nextLine =
        st.cooldownSec > 0 ? `<div class="tt-meta">⏱ 预计下次兵法发动：约 ${st.cooldownSec}s</div>` : '';
      return `
        <div class="tt-head"><b>${st.name}</b><span class="tt-tag">${st.difficultyLabel} ×${st.stagePowerMult.toFixed(2)}</span></div>
        <div class="tt-desc">${st.desc}</div>
        <div class="tt-tip">💡 破阵要诀：${st.counterTip}</div>
        ${nextLine}
      `;
    };
    this.elStrategyPill.addEventListener('pointerenter', (ev) => {
      if (ev.pointerType === 'mouse') {
        this.showTooltipAt(ev.clientX, ev.clientY, buildStrategyTipHtml(), 'ui');
      }
    });
    this.elStrategyPill.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'mouse' && this.tooltipSource === 'ui') {
        this.showTooltipAt(ev.clientX, ev.clientY, buildStrategyTipHtml(), 'ui');
      }
    });
    this.elStrategyPill.addEventListener('pointerleave', () => this.hideTooltip('ui'));
    this.elBtnAutoUpgrade.addEventListener('click', () => {
      sound.unlock();
      this.game.autoUpgradeBestBuilding();
      this.lastAutoUpKey = '';
      this.lastInspKey = '';
    });
    this.elRaidLaneBtns.querySelectorAll<HTMLButtonElement>('.raid-lane-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.unlock();
        const lane = Number(btn.dataset.lane);
        this.game.setPvpRaidLane(Number.isFinite(lane) ? lane : -1);
        this.lastRaidLaneKey = '';
      });
    });
    document.getElementById('btn-title-sandbox')!.addEventListener('click', () => {
      this.enterBattle('sandbox');
    });
    this.elBtnTitleEndless.addEventListener('click', () => {
      this.tryEnterCampaign('endless');
    });
    this.elBtnPvp.addEventListener('click', () => {
      const variant =
        this.game.gameMode === 'siege'
          ? 'siege'
          : this.game.gameMode === 'development'
          ? 'development'
          : 'skirmish';
      this.openMultiplayerModal(undefined, variant);
    });

    // PC Comfortable Zoom Group (－ / 100% / ＋ / 全景) & DPS Telemetry Overlay
    this.elBtnZoomOut.addEventListener('click', () => {
      sound.unlock();
      this.game.zoomCameraBy(1 / 1.14);
      sound.playClick();
    });
    this.elBtnZoom.addEventListener('click', () => {
      sound.unlock();
      this.game.resetZoom();
      sound.playClick();
    });
    this.elBtnZoomIn.addEventListener('click', () => {
      sound.unlock();
      this.game.zoomCameraBy(1.14);
      sound.playClick();
    });
    this.elBtnZoomOverview.addEventListener('click', () => {
      sound.unlock();
      this.game.toggleCameraOverview();
      sound.playClick();
    });
    this.elBtnSovereignJump.addEventListener('click', () => {
      sound.unlock();
      const s = this.game.playerSovereign;
      if (s && s.hp > 0) {
        this.game.centerCameraOnWorldPos(s.x, s.y, false);
      } else {
        this.game.jumpToHomeBase(false);
      }
      sound.playClick();
    });
    this.elBtnDps.addEventListener('click', () => {
      sound.unlock();
      this.toggleDpsOverlay();
    });
    document.getElementById('dps-close')!.addEventListener('click', () => {
      this.closeDpsOverlay();
      sound.playClick();
    });

    // Squad Control Group Pills (Click = Recall, Shift+Click = Assign)
    this.elSquadGroups.querySelectorAll<HTMLButtonElement>('.squad-pill').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        sound.unlock();
        const slot = Number(btn.dataset.slot) as 1 | 2 | 3;
        if (ev.shiftKey || ev.ctrlKey) {
          this.game.assignSquadGroup(slot);
        } else {
          this.game.recallSquadGroup(slot);
        }
        this.lastSquadKey = '';
        this.lastGroupCountsKey = '';
      });
    });

    // Unified Hero + Soldier Army Command Bar Actions
    this.elBtnSqAmove.addEventListener('click', () => {
      sound.unlock();
      this.game.armAttackMove();
      this.lastSquadKey = '';
      this.lastPlacementKey = '';
    });
    this.elBtnSqGuard.addEventListener('click', () => {
      sound.unlock();
      this.game.commandSelectedArmyHold();
      this.lastSquadKey = '';
    });
    this.elBtnSqAssault.addEventListener('click', () => {
      sound.unlock();
      this.game.commandSelectedArmyAssaultEnemy();
      this.lastSquadKey = '';
    });
    this.elBtnSqDefend.addEventListener('click', () => {
      sound.unlock();
      this.game.commandArmyDefendBase();
      this.lastSquadKey = '';
    });
    this.elBtnSqSkills.addEventListener('click', () => {
      sound.unlock();
      this.game.triggerSelectedHeroesSkills();
      this.lastSquadKey = '';
      this.lastQuickKey = '__dirty__';
    });
    document.getElementById('btn-sq-clear')!.addEventListener('click', () => {
      this.game.clearSquadSelection();
      sound.playClick();
    });
    this.elBtnTroopSelectAll.addEventListener('click', () => {
      sound.unlock();
      this.game.selectAllFieldArmy();
      this.lastSquadKey = '';
    });
    this.elBtnTroopDefendBase.addEventListener('click', () => {
      sound.unlock();
      this.game.commandArmyDefendBase();
      this.lastSquadKey = '';
    });
    this.elSquadBar.querySelectorAll<HTMLButtonElement>('.sq-save-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.unlock();
        const slot = Number(btn.dataset.save) as 1 | 2 | 3;
        this.game.assignSquadGroup(slot);
        this.lastGroupCountsKey = '';
      });
    });

    this.elBtnEarlyWave.addEventListener('click', () => {
      sound.unlock();
      this.game.callNextWaveEarly();
      this.lastEarlyKey = '';
    });
    this.elBtnArtillery.addEventListener('click', () => {
      sound.unlock();
      this.game.armCommanderSkill('artillery');
    });
    this.elBtnReinforce.addEventListener('click', () => {
      sound.unlock();
      this.game.armCommanderSkill('reinforce');
    });
    document.getElementById('btn-title-campaigns')!.addEventListener('click', () => {
      sound.unlock();
      this.buildCampaignList();
      this.elModalCamp.classList.remove('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    document.getElementById('btn-title-codex')!.addEventListener('click', () => {
      this.toggleCodex();
    });

    // Top HUD Menu / Pause-Exit Modal Controls
    this.elBtnMenu.addEventListener('click', () => {
      sound.unlock();
      this.openPauseMenu();
    });
    document.getElementById('close-pause')!.addEventListener('click', () => {
      this.closePauseMenu();
    });
    document.getElementById('btn-pause-resume')!.addEventListener('click', () => {
      this.closePauseMenu();
    });
    document.getElementById('btn-pause-restart')!.addEventListener('click', () => {
      sound.unlock();
      this.hideAllOverlaysForBattle();
      this.game.restartCurrentMatch();
      this.lastDevEraKey = '';
      this.lastRadarMetaKey = '';
      this.syncPvpChrome();
      this.syncSystemPause();
      this.syncTutorialBanner();
      sound.playDrum();
    });
    this.elBtnPauseRerollMap.addEventListener('click', () => {
      this.restartDevWithFreshMap();
    });
    this.elBtnResultRerollMap.addEventListener('click', () => {
      this.restartDevWithFreshMap();
    });
    const handleDevSeedReroll = (): void => {
      sound.unlock();
      let next = randomDevMapSeed();
      if (this.devMapSeed !== null && next === this.devMapSeed) {
        next = randomDevMapSeed();
      }
      this.devMapSeed = next;
      this.game.setDevMapSelection(this.devMapArchetype, this.devMapSeed);
      this.buildDevMapPickers();
      sound.playClick();
    };
    this.elBtnDevSeedReroll.addEventListener('click', handleDevSeedReroll);
    this.elBtnMpDevReroll.addEventListener('click', handleDevSeedReroll);
    this.elBtnDevShowcaseLaunch.addEventListener('click', () => {
      this.enterDevelopmentBattle('ai', { difficulty: this.mpDifficulty });
    });
    this.elBtnDevShowcasePvp.addEventListener('click', () => {
      this.openMultiplayerModal('online', 'development');
    });
    document.getElementById('btn-pause-exit')!.addEventListener('click', () => {
      sound.unlock();
      this.game.exitToTitle();
      sound.playClick();
    });
    this.elBtnPauseSettings.addEventListener('click', () => {
      sound.unlock();
      this.elModalPause.classList.add('hidden');
      this.openSettingsModal();
    });
    this.elBtnPauseAchievements.addEventListener('click', () => {
      sound.unlock();
      this.elModalPause.classList.add('hidden');
      this.openAchievementsModal();
    });
    this.elBtnPauseQuitApp.addEventListener('click', () => {
      sound.playClick();
      void steamBridge.exitDesktopApp();
    });
    this.elBtnTitleQuit.addEventListener('click', () => {
      sound.playClick();
      void steamBridge.exitDesktopApp();
    });
    this.elBtnTitleAchievements.addEventListener('click', () => {
      sound.unlock();
      this.openAchievementsModal();
    });
    this.elBtnTitleSettings.addEventListener('click', () => {
      sound.unlock();
      this.openSettingsModal();
    });
    this.elBtnTitleResume.addEventListener('click', () => {
      sound.unlock();
      const reco = saveStore.getRecommendedContinueTarget();
      if (reco.mode === 'trial') {
        this.tryOpenTrialBriefing(this.mpMapTheme);
      } else if (reco.mode === 'endless') {
        this.tryEnterCampaign('endless');
      } else {
        this.tryEnterCampaign(reco.campaignId ?? 'hulao');
      }
    });
    this.elBtnTitleReplayLast.addEventListener('click', () => {
      sound.unlock();
      const reco = saveStore.getRecommendedContinueTarget();
      if (reco.replayLastCampaignId) {
        this.tryEnterCampaign(reco.replayLastCampaignId);
      }
    });
    document.getElementById('close-achievements')!.addEventListener('click', () => {
      this.elModalAchievements.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    this.elModalAchievements.addEventListener('click', (ev) => {
      if (ev.target === this.elModalAchievements) {
        this.elModalAchievements.classList.add('hidden');
        this.syncSystemPause();
        sound.playClick();
      }
    });
    this.elAchFilterTabs.querySelectorAll<HTMLButtonElement>('.ach-flt').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.achCategoryFilter = (btn.dataset.cat as 'all' | AchievementCategory) || 'all';
        this.elAchFilterTabs.querySelectorAll('.ach-flt').forEach((x) => x.classList.remove('active'));
        btn.classList.add('active');
        this.renderAchievementsModal();
        sound.playClick();
      });
    });
    this.elBtnAchToastClose.addEventListener('click', () => {
      this.activeAchToast = null;
      this.elAchToast.classList.add('hidden');
      sound.playClick();
    });
    this.elPauseOptBgm.addEventListener('click', () => {
      sound.unlock();
      sound.setBgmMuted(!sound.isBgmMuted());
      this.syncSettingsUi();
      sound.playClick();
    });
    this.elPauseOptSfx.addEventListener('click', () => {
      sound.unlock();
      sound.setSfxMuted(!sound.isSfxMuted());
      this.syncSettingsUi();
      sound.playClick();
    });
    this.elPauseOptAuto.addEventListener('click', () => {
      sound.unlock();
      this.game.toggleAutoCollect();
      this.syncDifficultyUi();
      this.syncPauseModalUi();
    });

    // Title Audio Quick Toggle + 4-Mode Interactive Showcase Strip
    this.elTitleAudio.addEventListener('click', () => {
      sound.unlock();
      const nextMute = !sound.isMuted();
      sound.setMuted(nextMute);
      if (!nextMute) {
        sound.setBgmTheme('title');
        sound.startBgm();
      }
      this.syncSettingsUi();
      sound.sfxUiClick();
    });
    this.elShowcaseTabs.querySelectorAll<HTMLButtonElement>('.sc-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        sound.unlock();
        const sc = tab.dataset.sc as 'defense' | 'siege' | 'development' | 'pvp' | 'trial';
        if (sc) {
          this.showcaseMode = sc;
          this.renderTitleShowcase();
          sound.sfxUiClick();
        }
      });
    });
    document.querySelectorAll<HTMLButtonElement>('.mode-card-btn').forEach((btn) => {
      btn.addEventListener('pointerenter', () => {
        const sc = btn.dataset.showcase as 'defense' | 'siege' | 'development' | 'pvp' | 'trial' | undefined;
        if (sc && sc !== this.showcaseMode) {
          this.showcaseMode = sc;
          this.renderTitleShowcase();
        }
      });
    });

    // Emergency Critical-Hero 1-Tap Quick-Heal Pill
    this.elBtnQuickHeal.addEventListener('click', () => {
      sound.unlock();
      const wounded = this.game.getMostWoundedHero();
      if (wounded) {
        this.game.inspect = { kind: 'hero', uid: wounded.uid };
        this.game.healHero(wounded.uid);
        this.lastQuickHealKey = '';
        this.lastInspKey = '';
      }
    });

    // Result Modal Return to Mode Lobby
    document.getElementById('btn-result-title')!.addEventListener('click', () => {
      sound.unlock();
      this.game.exitToTitle();
      sound.playClick();
    });

    // Difficulty 3-Tier Switchers (Title Screen, Multiplayer Lobby & Settings Modal)
    const bindDiffBar = (bar: HTMLElement) => {
      bar.querySelectorAll<HTMLButtonElement>('.diff-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          sound.unlock();
          const d = btn.dataset.diff as DifficultyMode;
          if (d === 'easy' || d === 'normal' || d === 'hard') {
            this.game.setDifficulty(d);
            this.syncDifficultyUi();
            sound.playClick();
          }
        });
      });
    };
    bindDiffBar(this.elTitleDiffBar);
    bindDiffBar(this.elMpDiffBar);
    bindDiffBar(this.elSettingsDiffBar);

    // Top HUD Artisan Quick-Hire & Magnet Auto-Collect Toggle
    this.elBtnArtisans.addEventListener('click', () => {
      sound.unlock();
      this.game.hireArtisan();
      this.lastArtisanKey = '';
      this.lastInspKey = '';
    });
    this.elBtnAutoCollect.addEventListener('click', () => {
      sound.unlock();
      this.game.toggleAutoCollect();
      this.syncDifficultyUi();
    });
    this.elOptAutoCollect.addEventListener('click', () => {
      sound.unlock();
      this.game.toggleAutoCollect();
      this.syncDifficultyUi();
    });

    // Tutorial skip
    document.getElementById('tut-skip')!.addEventListener('click', () => {
      this.game.skipTutorial();
      this.lastTutorialKey = '';
      this.syncTutorialBanner();
    });

    this.elBtnTech.addEventListener('click', () => {
      sound.unlock();
      this.game.upgradeTech();
    });

    this.elBtnSpeed.addEventListener('click', () => {
      sound.unlock();
      this.game.cycleTimeScale();
      sound.playClick();
    });

    this.elBtnPause.addEventListener('click', () => {
      sound.unlock();
      this.game.paused = !this.game.paused;
      sound.playClick();
    });

    const toggleFs = (): void => {
      sound.unlock();
      void steamBridge.toggleFullscreen().then((fs) => {
        this.game.applyDisplaySettings({ fullscreen: fs });
        this.syncSettingsUi();
      });
      sound.playClick();
    };
    this.elBtnFullscreen.addEventListener('click', toggleFs);
    this.elOptFullscreen.addEventListener('click', toggleFs);

    document.getElementById('btn-all-guard')!.addEventListener('click', () => {
      sound.unlock();
      this.game.setSelectedHeroesStance('guard');
      this.lastInspKey = '';
      this.lastSquadKey = '';
    });

    document.getElementById('btn-all-assault')!.addEventListener('click', () => {
      sound.unlock();
      this.game.setSelectedHeroesStance('assault');
      this.lastInspKey = '';
      this.lastSquadKey = '';
    });

    document.getElementById('btn-settings')!.addEventListener('click', () => {
      sound.unlock();
      this.openSettingsModal();
    });
    document.getElementById('close-settings')!.addEventListener('click', () => {
      this.elModalSettings.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    this.elModalSettings.addEventListener('click', (ev) => {
      if (ev.target === this.elModalSettings) {
        this.elModalSettings.classList.add('hidden');
        this.syncSystemPause();
        sound.playClick();
      }
    });

    this.elSettingsTabs.querySelectorAll<HTMLButtonElement>('.settings-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = (btn.dataset.stab as 'audio' | 'display' | 'save' | 'about') || 'audio';
        this.switchSettingsTab(tab);
        sound.playClick();
      });
    });

    // 4-Channel Commercial Audio Mixer Sliders & Mute Toggles
    this.elOptVolume.addEventListener('input', () => {
      const val = Number(this.elOptVolume.value) / 100;
      sound.applyAudioSettings({ volume: val }, true);
      this.elOptVolumeTxt.textContent = `${this.elOptVolume.value}%`;
    });
    this.elOptBgmVol.addEventListener('input', () => {
      const val = Number(this.elOptBgmVol.value) / 100;
      sound.applyAudioSettings({ bgmVolume: val }, true);
      this.elOptBgmVolTxt.textContent = `${this.elOptBgmVol.value}%`;
    });
    this.elOptSfxVol.addEventListener('input', () => {
      const val = Number(this.elOptSfxVol.value) / 100;
      sound.applyAudioSettings({ sfxVolume: val }, true);
      this.elOptSfxVolTxt.textContent = `${this.elOptSfxVol.value}%`;
    });
    this.elOptVoiceVol.addEventListener('input', () => {
      const val = Number(this.elOptVoiceVol.value) / 100;
      sound.applyAudioSettings({ voiceVolume: val }, true);
      this.elOptVoiceVolTxt.textContent = `${this.elOptVoiceVol.value}%`;
    });
    this.elOptBgm.addEventListener('click', () => {
      sound.unlock();
      sound.applyAudioSettings({ bgmMuted: !sound.isBgmMuted() }, true);
      this.syncSettingsUi();
      sound.playClick();
    });
    this.elOptSfx.addEventListener('click', () => {
      sound.unlock();
      sound.applyAudioSettings({ sfxMuted: !sound.isSfxMuted() }, true);
      this.syncSettingsUi();
      sound.playClick();
    });
    this.elOptVoice.addEventListener('click', () => {
      sound.unlock();
      sound.applyAudioSettings({ voiceMuted: !sound.isVoiceMuted() }, true);
      this.syncSettingsUi();
      sound.playClick();
    });

    // Graphics Quality, Screen Shake, Damage Numbers, FPS Monitor & Colorblind Palette
    this.elOptQualityBar.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.unlock();
        const q = btn.dataset.quality as RenderQuality;
        if (q === 'ultra' || q === 'high' || q === 'medium') {
          this.game.applyDisplaySettings({ quality: q });
          this.onDisplaySettingsChanged?.();
          this.syncSettingsUi();
          sound.playClick();
        }
      });
    });
    this.elOptScreenShake.addEventListener('click', () => {
      sound.unlock();
      this.game.applyDisplaySettings({ screenShake: !this.game.displaySettings.screenShake });
      this.syncSettingsUi();
      sound.playClick();
    });
    this.elOptDamageNumbers.addEventListener('click', () => {
      sound.unlock();
      this.game.applyDisplaySettings({ damageNumbers: !this.game.displaySettings.damageNumbers });
      this.syncSettingsUi();
      sound.playClick();
    });
    this.elOptShowFps.addEventListener('click', () => {
      sound.unlock();
      this.game.applyDisplaySettings({ showFps: !this.game.displaySettings.showFps });
      this.syncSettingsUi();
      sound.playClick();
    });
    this.elOptColorblind.addEventListener('click', () => {
      sound.unlock();
      this.game.applyDisplaySettings({ colorblindMode: !this.game.displaySettings.colorblindMode });
      this.onDisplaySettingsChanged?.();
      this.syncSettingsUi();
      sound.playClick();
    });

    // Bilingual EN / ZH Language Switcher
    this.elOptLangBar.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.unlock();
        const loc = (btn.dataset.lang === 'en-US' ? 'en-US' : 'zh-CN') as Locale;
        setLocale(loc);
        this.game.applyDisplaySettings({ language: loc });
        applyI18nToDocument(document);
        this.syncSettingsUi();
        this.updateTitleRecord();
        this.syncDailyAndEndgameBadges();
        this.buildDevMapPickers();
        this.buildTitleHeroStrip();
        this.buildCampaignList();
        this.buildCodex();
        if (!this.elModalEndgame.classList.contains('hidden')) {
          this.renderEndgameModal();
        }
        this.renderTitleShowcase();
        this.lastDevEraKey = '';
        this.lastRadarMetaKey = '';
        this.lastReconStatusKey = '';
        this.lastSovereignKey = '';
        this.lastBgmLabelKey = '';
        this.lastDiplomacyKey = '';
        this.lastWorldEventKey = '';
        this.lastRaidLaneKey = '';
        this.lastDeckKey = '';
        this.lastComboKey = '';
        this.lastInspKey = '';
        this.lastBattleLogKey = '';
        this.lastStratKey = '__dirty__';
        this.lastStrategyKey = '';
        this.lastBossHudKey = '';
        this.lastQuickKey = '__dirty__';
        this.lastQuickHealKey = '__dirty__';
        this.lastEarlyKey = '';
        this.lastAutoUpKey = '';
        this.lastUndoBuildKey = '';
        this.lastKillSpreeShown = 0;
        this.lastStreakShown = 0;
        this.lastModeGuideSec = -1;
        this.syncLordNameInputs();
        this.lastSquadKey = '';
        this.lastArtisanKey = '';
        if (!this.elModalArmory.classList.contains('hidden')) {
          this.renderArmory();
        }
        if (!this.elModalStrat.classList.contains('hidden')) {
          this.syncModals();
        }
        if (!this.elModalAchievements.classList.contains('hidden')) {
          this.renderAchievementsModal();
        }
        sound.playClick();
      });
    });

    // JSON Save File Export / Import & SGTD1 Backup Code
    const showSaveFb = (msg: string, isErr = false): void => {
      this.elSettingsSaveFeedback.textContent = msg;
      this.elSettingsSaveFeedback.classList.remove('hidden', 'err');
      this.elSettingsSaveFeedback.classList.toggle('err', isErr);
    };
    this.elBtnSaveExportJson.addEventListener('click', () => {
      sound.unlock();
      try {
        const json = exportSaveJsonFileContent();
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'sanguo-td-save-v3.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showSaveFb('✅ 已导出校验和存档文件 sanguo-td-save-v3.json！');
      } catch {
        showSaveFb('⚠ 导出存档失败，请改用备份码复制。', true);
      }
      sound.playClick();
    });
    this.elBtnSaveImportJson.addEventListener('click', () => {
      sound.unlock();
      this.elInputSaveImportJson.value = '';
      this.elInputSaveImportJson.click();
    });
    this.elInputSaveImportJson.addEventListener('change', async () => {
      const file = this.elInputSaveImportJson.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const res = importSaveJsonFileContent(text);
        if (!res.ok) {
          showSaveFb(`⚠ 导入失败：${res.error ?? '文件格式或校验和无效'}`, true);
          return;
        }
        this.game.setDifficulty(saveStore.getDifficulty());
        this.game.applyDisplaySettings(saveStore.getDisplaySettings());
        sound.applyAudioSettings(saveStore.data.audio, false);
        setLocale(saveStore.getDisplaySettings().language);
        this.onDisplaySettingsChanged?.();
        this.refreshAfterProfileSync();
        showSaveFb(`✅ 导入存档成功（累计 ${res.importedStars ?? 0} 星）！`);
        sound.playCombo();
      } catch {
        showSaveFb('⚠ 读取存档文件失败。', true);
      }
    });
    this.elBtnSaveCopyCode.addEventListener('click', async () => {
      sound.unlock();
      const code = saveStore.exportBackupCode();
      try {
        await navigator.clipboard.writeText(code);
        showSaveFb('✅ 已复制 SGTD1: 跨设备存档备份码到剪贴板！');
      } catch {
        this.elInputSaveBackupCode.value = code;
        this.elInputSaveBackupCode.select();
        showSaveFb('📋 已将备份码填入输入框，请按 Ctrl+C 复制。');
      }
      sound.playClick();
    });
    this.elBtnSaveImportCode.addEventListener('click', () => {
      sound.unlock();
      const raw = this.elInputSaveBackupCode.value.trim();
      const res = saveStore.importBackupCode(raw);
      if (!res.ok) {
        showSaveFb(`⚠ 备份码恢复失败：${res.message || '格式无效'}`, true);
        return;
      }
      this.elInputSaveBackupCode.value = '';
      this.refreshAfterProfileSync();
      showSaveFb(`✅ ${res.message || '备份码恢复成功！'}`);
      sound.playCombo();
    });

    // Credits Modal
    this.elBtnOpenCredits.addEventListener('click', () => {
      sound.unlock();
      this.openCreditsModal();
    });
    document.getElementById('close-credits')!.addEventListener('click', () => {
      this.elModalCredits.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    this.elModalCredits.addEventListener('click', (ev) => {
      if (ev.target === this.elModalCredits) {
        this.elModalCredits.classList.add('hidden');
        this.syncSystemPause();
        sound.playClick();
      }
    });

    document.getElementById('btn-back-title')!.addEventListener('click', () => {
      this.game.exitToTitle();
      sound.playClick();
    });

    this.elBtnResetSave.addEventListener('click', () => {
      if (!this.resetConfirmArmed) {
        this.resetConfirmArmed = true;
        this.elBtnResetSave.textContent =
          getLocale() === 'en-US' ? 'Click Again to Confirm Reset' : '再点一次确认重置';
        return;
      }
      resetActiveProfileSave();
      this.game.setDifficulty(saveStore.getDifficulty());
      this.game.applyDisplaySettings(saveStore.getDisplaySettings());
      sound.applyAudioSettings(saveStore.data.audio, false);
      this.onDisplaySettingsChanged?.();
      this.resetConfirmArmed = false;
      this.elBtnResetSave.textContent = getLocale() === 'en-US' ? 'Profile Reset ✓' : '已清空存档 ✓';
      this.refreshAfterProfileSync();
      showSaveFb('✅ 已安全重置本地档案。');
      sound.playClick();
    });

    this.elTabBuildings.addEventListener('click', () => {
      sound.unlock();
      this.switchTab('buildings');
      sound.playClick();
    });

    this.elTabHeroes.addEventListener('click', () => {
      sound.unlock();
      this.switchTab('heroes');
      sound.playClick();
    });

    this.elTabRaids.addEventListener('click', () => {
      sound.unlock();
      this.switchTab('raids');
      sound.playClick();
    });

    document.getElementById('insp-close')!.addEventListener('click', () => {
      this.game.inspect = null;
      this.game.selectedHeroUids.clear();
      this.lastSquadKey = '';
      sound.playClick();
    });

    document.getElementById('btn-campaigns')!.addEventListener('click', () => {
      sound.unlock();
      this.buildCampaignList();
      this.elModalCamp.classList.remove('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    document.getElementById('close-campaigns')!.addEventListener('click', () => {
      this.elModalCamp.classList.add('hidden');
      this.syncSystemPause();
    });

    this.elBtnUndoBuild.addEventListener('click', () => {
      sound.unlock();
      if (this.game.getUndoBuildInfo()) {
        this.game.undoLastBuild();
        this.lastUndoBuildKey = '';
        this.lastDeckKey = '';
      }
    });

    this.elBtnModeGuideClose.addEventListener('click', () => {
      this.hideModeGuide();
      sound.playClick();
    });

    this.elBtnStratReroll.addEventListener('click', () => {
      sound.unlock();
      if (this.game.canRerollStratagems() && this.game.rerollStratagems()) {
        this.syncModals();
      }
    });

    document.getElementById('btn-codex')!.addEventListener('click', () => {
      this.toggleCodex();
    });
    document.getElementById('close-codex')!.addEventListener('click', () => {
      this.elModalCodex.classList.add('hidden');
      this.syncSystemPause();
    });

    document.getElementById('btn-retry')!.addEventListener('click', () => {
      if (this.game.gameMode === 'trial') {
        this.enterTrialBattle(this.game.selectedMapTheme);
      } else if (this.game.gameMode === 'siege') {
        if (this.game.pvpMode === 'pvp_ai') {
          this.enterSiegeBattle(this.game.siegeScenarioId, {
            rival: 'ai',
            role: this.game.siegeRole,
            difficulty: this.game.pvpDifficulty
          });
        } else if (this.game.pvpMode === 'pvp_host' || this.game.pvpMode === 'pvp_guest') {
          if (this.mp?.isConnected) {
            this.mp.sendCommand({ type: 'rematch', sentAt: Date.now() });
            this.enterSiegeBattle(this.game.siegeScenarioId, {
              rival: this.game.pvpMode === 'pvp_host' ? 'p2p_host' : 'p2p_guest',
              role: this.game.siegeRole,
              rivalName: this.game.rivalState.commanderName
            });
          } else {
            this.openMultiplayerModal('online', 'siege');
          }
        }
      } else if (this.game.gameMode === 'development') {
        if (this.game.pvpMode === 'pvp_ai') {
          this.enterDevelopmentBattle('ai', {
            difficulty: this.game.pvpDifficulty,
            mapTheme: this.game.selectedMapTheme
          });
        } else if (this.game.pvpMode === 'pvp_host' || this.game.pvpMode === 'pvp_guest') {
          if (this.mp?.isConnected) {
            this.mp.sendCommand({ type: 'rematch', sentAt: Date.now() });
            this.enterDevelopmentBattle(this.game.pvpMode === 'pvp_host' ? 'p2p_host' : 'p2p_guest', {
              rivalName: this.game.rivalState.commanderName,
              mapTheme: this.game.selectedMapTheme
            });
          } else {
            this.elModalResult.classList.add('hidden');
            this.openMultiplayerModal('online', 'development');
          }
        }
      } else if (this.game.pvpMode === 'pvp_ai') {
        this.enterPvpBattle('pvp_ai', {
          difficulty: this.game.pvpDifficulty,
          mapTheme: this.game.selectedMapTheme
        });
      } else if (this.game.pvpMode === 'pvp_host' || this.game.pvpMode === 'pvp_guest') {
        if (this.mp?.isConnected) {
          this.mp.sendCommand({ type: 'rematch', sentAt: Date.now() });
          this.enterPvpBattle(this.game.pvpMode, {
            rivalName: this.game.rivalState.commanderName,
            mapTheme: this.game.selectedMapTheme
          });
        } else {
          this.elModalResult.classList.add('hidden');
          this.openMultiplayerModal('online', 'skirmish');
        }
      } else {
        this.game.startCampaign(this.game.campaign, true);
        this.elModalResult.classList.add('hidden');
        this.syncTutorialBanner();
      }
    });
    document.getElementById('btn-open-campaigns')!.addEventListener('click', () => {
      this.elModalResult.classList.add('hidden');
      this.buildCampaignList();
      this.elModalCamp.classList.remove('hidden');
      this.syncSystemPause();
    });
    this.elBtnNextCamp.addEventListener('click', () => {
      const nextEgId = this.game.activeEndgameChallengeId
        ? this.game.getNextEndgameChallengeId()
        : null;
      if (nextEgId) {
        this.enterEndgameChallenge(nextEgId);
        return;
      }
      const nextId = this.game.getNextStoryCampaignId();
      if (nextId) {
        this.game.startCampaign(nextId, true);
      } else {
        const next = CAMPAIGNS.find((c) => c.index === this.game.campaign.index + 1);
        if (next) this.game.startCampaign(next, true);
      }
      this.elModalResult.classList.add('hidden');
      this.lastDeployHoldKey = '';
      this.syncTutorialBanner();
      this.updateDeployHoldBar();
      this.syncStageTopBarVisibility();
    });
  }

  private syncDailyAndEndgameBadges(): void {
    const en = getLocale() === 'en-US';
    const canClaim = saveStore.canClaimDailySupply();
    this.elBtnTitleDailySupply.classList.toggle('claimable', canClaim);
    this.elBtnTitleDailySupply.classList.toggle('claimed', !canClaim);
    this.elTitleDailyLabel.textContent = canClaim
      ? en
        ? `Daily +${DAILY_SUPPLY_BASE_COINS}`
        : `每日军需 +${DAILY_SUPPLY_BASE_COINS}`
      : en
      ? 'Claimed'
      : '今日已领';
    this.elBtnTitleDailySupply.title = canClaim
      ? en
        ? `Free Daily Supply: +${DAILY_SUPPLY_BASE_COINS} Coins & +${DAILY_SUPPLY_BASE_IRON} Refined Iron (Zero IAP)`
        : `每日免费军需补给：+${DAILY_SUPPLY_BASE_COINS} 铜钱 & +${DAILY_SUPPLY_BASE_IRON} 精铁（纯免费）`
      : t('daily.claimed');

    const cleared = saveStore.getEndgameClearedCount();
    this.elTitleEndgameBadge.textContent = `${cleared}/${ENDGAME_CHALLENGES.length}`;
  }

  private claimDailySupplyFromLobby(): void {
    sound.unlock();
    if (!saveStore.canClaimDailySupply()) {
      const en = getLocale() === 'en-US';
      this.showLobbyLockToast(en ? '✅ Daily Supply already claimed today — return tomorrow!' : '✅ 今日免费军需已领取，明日再来！');
      sound.playClick();
      return;
    }
    const res = saveStore.claimDailySupply(false);
    if (res.claimed) {
      sound.playCombo();
      this.syncDailyAndEndgameBadges();
      this.updateTitleRecord();
      this.showLobbyLockToast(
        t('daily.rewardToast', { coins: res.coinsGranted, iron: res.refinedIronGranted })
      );
    }
  }

  private openEndgameModal(): void {
    this.renderEndgameModal();
    this.elModalEndgame.classList.remove('hidden');
    this.syncSystemPause();
  }

  private renderEndgameModal(): void {
    const en = getLocale() === 'en-US';
    const clearedTotal = saveStore.getEndgameClearedCount();
    this.elEndgameTitle.textContent = `${t('endgame.title')} (${clearedTotal}/${ENDGAME_CHALLENGES.length})`;
    this.elEndgameSub.textContent = t('endgame.subtitle');
    this.elEndgameGrid.innerHTML = '';

    for (const eg of ENDGAME_CHALLENGES) {
      const loc = getEndgameText(eg.id);
      const rec = saveStore.getEndgameClear(eg.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `endgame-card${rec ? ' cleared' : ''}`;
      const hpPct = Math.round(eg.citadelHpRatio * 100);
      card.innerHTML = `
        <div class="eg-card-top">
          <span class="eg-card-title">${rec ? '🏆' : '🔥'} ${loc.shortTitle}</span>
          <span class="eg-status-pill${rec ? ' cleared' : ''}">${
            rec ? t('endgame.cleared', { pct: rec.bestHpPct }) : t('endgame.unclaimed')
          }</span>
        </div>
        <div class="eg-meta-row">
          <span class="eg-meta-chip danger">🏯 ${en ? `${hpPct}% Citadel` : `主城 ${hpPct}% 残血`}</span>
          <span class="eg-meta-chip">🌾 ${eg.startGrain} · 🔩 ${eg.startIron}</span>
          <span class="eg-meta-chip gold">⚡ ${eg.startComboEnergy}% ${en ? 'Combo' : '战意'}</span>
        </div>
        <div class="eg-card-desc">${loc.hookLine}</div>
        <div class="eg-card-cta">${t('endgame.launch')} ▶</div>
      `;
      card.addEventListener('click', () => {
        sound.unlock();
        this.enterEndgameChallenge(eg.id);
      });
      this.elEndgameGrid.appendChild(card);
    }
  }

  private enterEndgameChallenge(challengeId: EndgameChallengeId): void {
    sound.unlock();
    sound.startBgm();
    if (this.mp && this.mp.status !== 'idle') {
      this.mp.disconnect(true);
      this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
    }
    this.hideAllOverlaysForBattle();
    this.game.startEndgameChallenge(challengeId, true);
    this.syncPvpChrome();
    this.syncSystemPause();
    this.lastDeployHoldKey = '';
    this.syncTutorialBanner();
    this.updateDeployHoldBar();
    this.syncStageTopBarVisibility();
  }

  private showLobbyLockToast(msg: string): void {
    this.game.showToast(msg, 2.8);
    if (this.titleLockToastTimer !== null) {
      window.clearTimeout(this.titleLockToastTimer);
    }
    this.elTitleLockToast.textContent = msg;
    this.elTitleLockToast.classList.remove('hidden');
    this.titleLockToastTimer = window.setTimeout(() => {
      this.elTitleLockToast.classList.add('hidden');
      this.titleLockToastTimer = null;
    }, 2800);
  }

  private tryEnterCampaign(id: CampaignId): void {
    if (!saveStore.isCampaignUnlocked(id)) {
      sound.unlock();
      const hint = saveStore.getCampaignUnlockHint(id);
      const en = getLocale() === 'en-US';
      this.showLobbyLockToast(`🔒 ${en ? hint.en : hint.zh}`);
      sound.playClick();
      return;
    }
    this.enterBattle(id);
  }

  private tryOpenTrialBriefing(mapTheme?: MapTheme): void {
    sound.unlock();
    if (!saveStore.isTrialUnlocked()) {
      const en = getLocale() === 'en-US';
      this.showLobbyLockToast(
        en
          ? '🔒 Clear Stage 1 (Hulao Pass) to unlock Musou Boss Trial!'
          : '🔒 通关第1关【虎牢关前哨】即可解锁【🔥 无双试炼】！'
      );
      sound.playClick();
      return;
    }
    this.pendingTrialMapTheme = mapTheme;
    const best = saveStore.getBestTrialTimeSec();
    const en = getLocale() === 'en-US';
    this.elTrialBriefBest.textContent =
      best !== null
        ? en
          ? `⏱ Best Time: ${formatMinSec(best)}`
          : `⏱ 历史最快：${formatMinSec(best)}`
        : en
        ? '⏱ Best Time: --:--'
        : '⏱ 历史最快：尚未留名';
    this.elModalTrialBriefing.classList.remove('hidden');
    this.syncSystemPause();
    sound.playClick();
  }

  private openMultiplayerModal(initialTab?: 'ai' | 'online', variant?: PvpModeVariant): void {
    sound.unlock();
    if (variant) {
      this.setMpVariant(variant);
    }
    this.elModalMp.classList.remove('hidden');
    if (initialTab) {
      this.switchMpTab(initialTab);
    }
    if (initialTab === 'online') {
      void this.ensureMultiplayerManager();
    }
    this.syncSystemPause();
    sound.playClick();
  }

  private setMpVariant(variant: PvpModeVariant): void {
    this.mpVariant = variant;
    this.elMpVarSkirmish.classList.toggle('active', variant === 'skirmish');
    this.elMpVarDev.classList.toggle('active', variant === 'development');
    this.elMpVarSiege.classList.toggle('active', variant === 'siege');
    this.elMpSiegeBar.classList.toggle('hidden', variant !== 'siege');
    this.elMpDevMapBar.classList.toggle('hidden', variant !== 'development');
    this.elMpMapBarWrap.classList.toggle('hidden', variant !== 'skirmish');
    this.syncSiegeRoleButtons();
    const sc = getSiegeScenario(this.siegeScenarioId);
    const devMeta = DEV_MAP_ARCHETYPE_MAP[this.devMapArchetype];
    const en = getLocale() === 'en-US';
    const devLabel = en ? devMeta.nameEn : devMeta.nameZh;
    this.elBtnStartPvpAi.textContent =
      variant === 'siege'
        ? `🏯 立即出征 · ${sc.shortName}（${this.siegeRole === 'defender' ? '我守城' : '我攻城'}）`
        : variant === 'development'
        ? en
          ? `🌾 Launch · ${devLabel} (vs AI)`
          : `🌾 立即开局 · ${devLabel}（vs 电脑）`
        : '⚔ 立即开战 · 1v1 人机对决';
  }

  private buildDevMapPickers(): void {
    const en = getLocale() === 'en-US';
    const seedTxt =
      this.devMapSeed !== null
        ? `#${formatMapSeed(this.devMapSeed)}`
        : en
        ? t('lobby.devMapRandom')
        : '每局随机';
    this.elDevSeedLabel.textContent = seedTxt;
    this.elMpDevSeedLabel.textContent = seedTxt;
    const selMeta = DEV_MAP_ARCHETYPE_MAP[this.devMapArchetype];
    const selName = en ? selMeta.nameEn : selMeta.nameZh;
    this.elBtnDevShowcaseLaunch.textContent = en
      ? `🌾 Start · ${selName}`
      : `🌾 立即开局 · ${selName}`;
    this.elBtnDevShowcasePvp.textContent = en ? '🌐 Online Room' : '🌐 联机大厅';

    const renderContainer = (container: HTMLElement, isLobby: boolean): void => {
      container.innerHTML = '';
      for (const def of DEV_MAP_ARCHETYPES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `${isLobby ? 'dev-map-chip' : 'mp-map-btn dev-mp-chip'}${
          this.devMapArchetype === def.id ? ' active' : ''
        }`;
        btn.dataset.arch = def.id;
        btn.title = `${en ? def.nameEn : def.nameZh}：${en ? def.descEn : def.descZh}`;
        btn.textContent = `${def.icon} ${en ? def.shortEn : def.nameZh}`;
        btn.addEventListener('click', () => {
          sound.unlock();
          this.devMapArchetype = def.id;
          if (def.id === 'random') {
            this.devMapSeed = null;
          }
          this.game.setDevMapSelection(this.devMapArchetype, this.devMapSeed);
          this.buildDevMapPickers();
          if (this.mpVariant === 'development') {
            this.setMpVariant('development');
          }
          if (this.showcaseMode === 'development') {
            this.renderTitleShowcase();
          }
          sound.playClick();
        });
        container.appendChild(btn);
      }
    };

    renderContainer(this.elDevMapChips, true);
    renderContainer(this.elMpDevMapSelector, false);
  }

  private syncSiegeRoleButtons(): void {
    this.elBtnSiegeDef.classList.toggle('active', this.siegeRole === 'defender');
    this.elBtnSiegeAtk.classList.toggle('active', this.siegeRole === 'attacker');
    this.elMpSiegeDef.classList.toggle('active', this.siegeRole === 'defender');
    this.elMpSiegeAtk.classList.toggle('active', this.siegeRole === 'attacker');
    if (this.mpVariant === 'siege') {
      const sc = getSiegeScenario(this.siegeScenarioId);
      this.elBtnStartPvpAi.textContent = `🏯 立即出征 · ${sc.shortName}（${this.siegeRole === 'defender' ? '我守城' : '我攻城'}）`;
    }
  }

  private buildMpSiegeSelector(): void {
    this.elMpSiegeSelector.innerHTML = '';
    for (const sc of SIEGE_SCENARIO_LIST) {
      const btn = document.createElement('button');
      btn.className = `mp-map-btn${this.siegeScenarioId === sc.id ? ' active' : ''}`;
      btn.title = `${sc.name} (${sc.yearLabel})：${sc.historicalSummary}`;
      btn.textContent = `🏯 ${sc.cityBadge}`;
      btn.addEventListener('click', () => {
        this.siegeScenarioId = sc.id;
        this.buildMpSiegeSelector();
        this.setMpVariant(this.mpVariant);
        if (this.showcaseMode === 'siege') {
          this.renderTitleShowcase();
        }
        sound.playClick();
      });
      this.elMpSiegeSelector.appendChild(btn);
    }
  }

  private buildMpMapSelector(): void {
    this.elMpMapSelector.innerHTML = '';
    for (const m of MAP_THEME_LIST) {
      const btn = document.createElement('button');
      btn.className = `mp-map-btn${this.mpMapTheme === m.id ? ' active' : ''}`;
      btn.title = `${m.name}：${m.desc}`;
      btn.textContent = `${m.icon} ${m.shortName}`;
      btn.addEventListener('click', () => {
        this.mpMapTheme = m.id;
        this.game.setMapTheme(m.id);
        this.buildMpMapSelector();
        sound.playClick();
      });
      this.elMpMapSelector.appendChild(btn);
    }
  }

  private bindArmoryControls(): void {
    document.getElementById('close-armory')!.addEventListener('click', () => {
      this.elModalArmory.classList.add('hidden');
      this.elArmoryForgeResult.classList.add('hidden');
      if (!this.isTitleVisible() && this.game.outcome !== 'playing') {
        this.elModalResult.classList.remove('hidden');
      }
      this.syncSystemPause();
      this.updateTitleRecord();
      sound.playClick();
    });

    document.getElementById('btn-armory-auto-all')!.addEventListener('click', () => {
      sound.unlock();
      saveStore.autoEquipAll(ALL_HERO_IDS);
      this.game.refreshDeployedHeroGear();
      this.game.checkArmoryAchievements();
      this.renderArmory();
      this.game.showToast('✨ 已为全军 12 位名将智能分配最强神兵！', 2.2);
      sound.playCombo();
    });

    document.getElementById('btn-armory-auto-one')!.addEventListener('click', () => {
      sound.unlock();
      saveStore.autoEquipHero(this.armoryHeroId);
      this.game.refreshDeployedHeroGear();
      this.game.checkArmoryAchievements();
      this.renderArmory();
      sound.playBuild();
    });

    this.elBtnArmoryForge.addEventListener('click', () => {
      sound.unlock();
      const res = saveStore.forgeGear();
      if (!res.ok || !res.gear) {
        this.elArmoryForgeResult.classList.remove('hidden');
        this.elArmoryForgeResult.textContent = `⚠ ${res.reason ?? '铜钱不足，通关或游玩无双试炼即可自动获得丰厚铜钱！'}`;
        sound.playClick();
        return;
      }
      const meta = GEAR_RARITY_META[res.gear.rarity];
      this.elArmoryForgeResult.classList.remove('hidden');
      this.elArmoryForgeResult.innerHTML = res.duplicate
        ? `🔨 锻出已有神兵 ${res.gear.icon} <b>【${res.gear.name}】</b>（${meta.label}），自动熔铸返还 <b>+${res.refundCoins ?? 90} 铜钱</b>！`
        : `✨ 锻造大捷！获得新藏品 ${res.gear.icon} <b>【${res.gear.name}】</b>（${meta.label}）· ${formatGearStats(res.gear).join(' / ')}`;
      this.game.checkArmoryAchievements();
      this.renderArmory();
      this.updateTitleRecord();
      sound.playCombo();
    });

    this.elArmoryFilterTabs.querySelectorAll<HTMLButtonElement>('.arm-flt').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.armoryFilter = (btn.dataset.flt as 'all' | GearSlot) || 'all';
        this.elArmoryFilterTabs.querySelectorAll('.arm-flt').forEach((x) => x.classList.remove('active'));
        btn.classList.add('active');
        this.renderArmory();
        sound.playClick();
      });
    });
  }

  openArmoryModal(): void {
    sound.unlock();
    this.elArmoryForgeResult.classList.add('hidden');
    this.renderArmory();
    this.elModalArmory.classList.remove('hidden');
    this.syncSystemPause();
    sound.playClick();
  }

  private renderArmory(): void {
    const base = import.meta.env.BASE_URL || './';
    const en = getLocale() === 'en-US';
    const { coins, refinedIron } = saveStore.data.treasury;
    const ownedDefs = saveStore.getOwnedGearDefs();

    this.elArmoryCoins.textContent = String(coins);
    this.elArmoryRefined.textContent = String(refinedIron);
    this.elArmoryOwnedCnt.textContent = `${ownedDefs.length}/${GEAR_LIST.length}`;
    this.elBtnArmoryForge.textContent = en
      ? `🔨 Forge Relic (${FORGE_COST_COINS}C)`
      : `🔨 锻造神兵 (${FORGE_COST_COINS}铜钱)`;
    this.elBtnArmoryForge.disabled = coins < FORGE_COST_COINS;

    // 1. Left 12-Hero Roster
    this.elArmoryHeroList.innerHTML = '';
    for (const h of HERO_LIST) {
      const ht = getHeroText(h.id);
      const eq = saveStore.getHeroEquipped(h.id);
      const slots: GearSlot[] = ['weapon', 'armor', 'relic'];
      const dots = slots
        .map((s) => {
          const gid = eq[s];
          const g = gid ? ownedDefs.find((x) => x.id === gid) : undefined;
          return `<span class="arm-dot${g ? ` ${g.rarity}` : ''}"></span>`;
        })
        .join('');
      const btn = document.createElement('button');
      btn.className = `arm-hero-btn${this.armoryHeroId === h.id ? ' active' : ''}`;
      btn.innerHTML = `
        <div class="arm-hero-ident">
          <img src="${base}assets/portraits/${h.id}.png" alt="${ht.name}" />
          <span>${ht.name}</span>
        </div>
        <div class="arm-hero-dots">${dots}</div>
      `;
      btn.addEventListener('click', () => {
        this.armoryHeroId = h.id;
        this.renderArmory();
        sound.playClick();
        sound.playHeroVoice(h.id);
      });
      this.elArmoryHeroList.appendChild(btn);
    }

    // 2. Selected Hero Header & Stat Summary
    const selDef = HERO_DEFS[this.armoryHeroId];
    const selHt = getHeroText(this.armoryHeroId);
    const bonuses = saveStore.getHeroBonuses(this.armoryHeroId);
    this.elArmorySelAvatar.src = `${base}assets/portraits/${selDef.id}.png`;
    this.elArmorySelName.textContent = `${selHt.name} · ${selHt.title}`;

    const parts: string[] = [];
    if (bonuses.atkPct > 0) parts.push(`${en ? 'ATK' : '攻击'} +${Math.round(bonuses.atkPct * 100)}%`);
    if (bonuses.hpFlat > 0) parts.push(`${en ? 'HP' : '生命'} +${bonuses.hpFlat}`);
    if (bonuses.blockBonus > 0) parts.push(`${en ? 'Block' : '阻挡'} +${bonuses.blockBonus}`);
    if (bonuses.critBonus > 0) parts.push(`${en ? 'Crit' : '暴击'} +${Math.round(bonuses.critBonus * 100)}%`);
    if (bonuses.speedPct > 0) parts.push(`${en ? 'ASPD' : '攻速'} +${Math.round(bonuses.speedPct * 100)}%`);
    if (bonuses.ragePct > 0) parts.push(`${en ? 'Rage' : '蓄怒'} +${Math.round(bonuses.ragePct * 100)}%`);
    if (bonuses.reactionPct > 0) parts.push(`${en ? 'Reaction' : '元素反应'} +${Math.round(bonuses.reactionPct * 100)}%`);
    if (bonuses.lifestealPct > 0) parts.push(`${en ? 'Lifesteal' : '吸血'} ${Math.round(bonuses.lifestealPct * 100)}%`);
    if (bonuses.comboChargePct > 0) parts.push(`${en ? 'Combo' : '战意'} +${Math.round(bonuses.comboChargePct * 100)}%`);
    this.elArmorySelBonuses.textContent =
      parts.length > 0
        ? en
          ? `Active Relic Bonuses: ${parts.join(' · ')}`
          : `当前神兵加成：${parts.join(' · ')}`
        : en
        ? 'Active Relic Bonuses: None equipped (click a relic below or click Auto-Equip)'
        : '当前神兵加成：未佩戴装备（点击下方宝库装备或点右上【一键配装】）';

    // 3. Three Equipment Slots
    const equippedMap = saveStore.getHeroEquipped(this.armoryHeroId);
    const slotOrder: GearSlot[] = ['weapon', 'armor', 'relic'];
    this.elArmorySlots.innerHTML = '';
    for (const slot of slotOrder) {
      const gid = equippedMap[slot];
      const def = gid ? ownedDefs.find((x) => x.id === gid) : undefined;
      const gt = def ? getGearText(def.id) : null;
      const slotLbl = getGearSlotLabel(slot);
      const card = document.createElement('button');
      card.className = `arm-slot-card${def ? ` filled ${def.rarity}` : ''}`;
      card.innerHTML =
        def && gt
          ? `
          <div class="arm-slot-label"><span>${slotLbl}</span><span>${en ? 'Click to unequip' : '点击卸下'}</span></div>
          <div class="arm-slot-name">${def.icon} ${gt.name}</div>
          <div class="arm-slot-desc">${formatLocalizedGearStats(def).join(' · ')}</div>
        `
          : `
          <div class="arm-slot-label"><span>${slotLbl}</span><span>${en ? 'Empty' : '空槽位'}</span></div>
          <div class="arm-slot-name" style="opacity:0.55">${en ? 'Unequipped' : '未佩戴'}</div>
          <div class="arm-slot-desc">${en ? 'Click a matching relic below to equip' : '在下方点击同类藏品装备'}</div>
        `;
      if (def) {
        card.addEventListener('click', () => {
          saveStore.unequipSlot(this.armoryHeroId, slot);
          this.game.refreshDeployedHeroGear();
          this.renderArmory();
          sound.playClick();
        });
      }
      this.elArmorySlots.appendChild(card);
    }

    // 4. Owned Gear Inventory Grid
    this.elArmoryInventory.innerHTML = '';
    const filtered = ownedDefs.filter(
      (g) => this.armoryFilter === 'all' || g.slot === this.armoryFilter
    );
    if (filtered.length === 0) {
      this.elArmoryInventory.innerHTML = `<div class="dps-empty">${
        en
          ? 'No relics in this slot yet. Clear campaigns, play Warlord Trial, or click Forge Relic above!'
          : '该槽位暂无藏品，通关、玩【神兵无双试炼】或点击上方【锻造神兵】获取！'
      }</div>`;
      return;
    }
    for (const g of filtered) {
      const gt = getGearText(g.id);
      const owner = saveStore.getGearOwner(g.id);
      const isHere = owner === this.armoryHeroId;
      const card = document.createElement('button');
      card.className = `arm-gear-card ${g.rarity}${isHere ? ' equipped-here' : ''}`;
      card.innerHTML = `
        <div class="arm-gear-top">
          <span>${g.icon} ${gt.name}</span>
          <span class="arm-rarity-tag ${g.rarity}">${getGearRarityLabel(g.rarity)}·${getGearSlotLabel(g.slot)}</span>
        </div>
        <div class="arm-gear-desc">${formatLocalizedGearStats(g).join(' · ')}</div>
        <div class="arm-gear-desc" style="opacity:0.85">${gt.desc}</div>
        <div class="arm-gear-owner">${
          isHere
            ? en
              ? '✓ Equipped on this Hero (click to unequip)'
              : '✓ 当前名将佩戴中（点击卸下）'
            : owner
            ? en
              ? `⚡ Equipped by ${getHeroText(owner).name} (click to swap to ${selHt.name})`
              : `⚡ ${HERO_DEFS[owner].name} 佩戴中（点击换给${selDef.name}）`
            : en
            ? `Available · Click to equip on ${selHt.name}`
            : `空闲 · 点击装备给 ${selDef.name}`
        }</div>
      `;
      card.addEventListener('click', () => {
        if (isHere) {
          saveStore.unequipSlot(this.armoryHeroId, g.slot);
        } else {
          saveStore.equipGear(this.armoryHeroId, g.id);
        }
        this.game.refreshDeployedHeroGear();
        this.game.checkArmoryAchievements();
        this.renderArmory();
        sound.playBuild();
      });
      this.elArmoryInventory.appendChild(card);
    }
  }

  async initAuth(): Promise<void> {
    if (this.authInitialized) return;
    this.authInitialized = true;

    fwptAuth.subscribe((status) => {
      this.applyAuthStatus(status);
    });

    saveStore.subscribe(() => {
      this.syncLordNameInputs();
      this.updateTitleRecord();
      this.renderTitleShowcase();
      this.buildCampaignList();
      if (!this.elModalArmory.classList.contains('hidden')) {
        this.renderArmory();
      }
      if (!this.elModalAccount.classList.contains('hidden')) {
        this.renderAccountModal(fwptAuth.getStatus());
      }
    });

    const status = await fwptAuth.init();
    this.applyAuthStatus(status);

    if (status.enabled && status.mode === 'required' && !status.authenticated && this.isTitleVisible()) {
      this.openAccountModal();
    }
  }

  private bindAccountControls(): void {
    this.elBtnTitleAccount.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      this.openAccountModal();
    });

    this.elCloseAccount.addEventListener('click', () => {
      this.closeAccountModal();
    });

    this.elBtnAccountGuest.addEventListener('click', () => {
      sound.unlock();
      this.closeAccountModal();
    });

    this.elBtnAccountLogin.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      this.elBtnAccountLogin.disabled = true;
      void fwptAuth.startLogin().finally(() => {
        this.elBtnAccountLogin.disabled = false;
      });
    });

    this.elBtnAccountRefresh.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      this.elBtnAccountRefresh.disabled = true;
      void (async () => {
        await fwptAuth.checkHealth();
        if (fwptAuth.getStatus().authenticated) {
          await fwptAuth.refreshUserInfo();
        }
        this.renderAccountModal(fwptAuth.getStatus());
      })().finally(() => {
        this.elBtnAccountRefresh.disabled = false;
      });
    });

    this.elBtnAccountLogout.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      void fwptAuth.logout({ ssoRedirect: true }).then(() => {
        this.renderAccountModal(fwptAuth.getStatus());
        this.showBackupMsg(true, '✅ 已退出 FWPT 通行证，切换回本地游客存档槽。');
      });
    });

    this.elBtnBackupExport.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      const code = saveStore.exportBackupCode();
      this.elAccountBackupInput.value = code;
      this.elBtnBackupCopy.classList.remove('hidden');
      try {
        void navigator.clipboard?.writeText(code);
      } catch {
        // Ignore clipboard denial on non-HTTPS previews
      }
      this.showBackupMsg(true, `✅ 已生成存档备份码（${code.length} 字符，已尝试复制到剪贴板）！`);
    });

    this.elBtnBackupCopy.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      const code = this.elAccountBackupInput.value.trim();
      if (!code) return;
      try {
        void navigator.clipboard?.writeText(code);
        this.showBackupMsg(true, '📋 已复制存档备份码到剪贴板！');
      } catch {
        this.elAccountBackupInput.select();
        this.showBackupMsg(true, '请按 Ctrl+C 复制输入框中的备份码。');
      }
    });

    this.elBtnBackupImport.addEventListener('click', () => {
      sound.unlock();
      const raw = this.elAccountBackupInput.value.trim();
      if (!raw) {
        this.showBackupMsg(false, '请先粘贴 SGTD1:... 存档备份码后再点击导入。');
        return;
      }
      const res = saveStore.importBackupCode(raw);
      if (res.ok) {
        sound.playBuild();
        this.game.refreshDeployedHeroGear();
        this.updateTitleRecord();
        this.renderTitleShowcase();
        this.buildCampaignList();
        this.renderAccountModal(fwptAuth.getStatus());
        this.showBackupMsg(true, `✅ ${res.message}`);
      } else {
        sound.playClick();
        this.showBackupMsg(false, `⚠ ${res.message}`);
      }
    });
  }

  private isAccountGateLocked(): boolean {
    const st = fwptAuth.getStatus();
    return st.enabled && st.mode === 'required' && !st.authenticated && !st.allowGuest;
  }

  private openAccountModal(): void {
    const status = fwptAuth.getStatus();
    this.elAccountBackupMsg.classList.add('hidden');
    this.renderAccountModal(status);
    this.elModalAccount.classList.remove('hidden');
    this.syncSystemPause();
    if (status.enabled && status.health === 'unknown') {
      void fwptAuth.checkHealth();
    }
  }

  private closeAccountModal(): void {
    if (this.isAccountGateLocked()) return;
    this.elModalAccount.classList.add('hidden');
    this.syncSystemPause();
    sound.playClick();
  }

  private showBackupMsg(ok: boolean, text: string): void {
    this.elAccountBackupMsg.textContent = text;
    this.elAccountBackupMsg.className = `account-backup-msg ${ok ? 'ok' : 'err'}`;
  }

  private applyAuthStatus(status: AuthStatus): void {
    const acctName = status.authenticated && status.user ? status.user.name : '';
    this.game.setLocalCommanderName(acctName || null);
    this.game.setFallbackAccountLordName(acctName);
    this.syncLordNameInputs();

    // Strictly hidden when authEnabled === false (0 UI disturbance)
    this.elBtnTitleAccount.classList.toggle('hidden', !status.enabled);
    if (status.enabled) {
      this.elBtnTitleAccount.classList.toggle('logged-in', status.authenticated);
      this.elTitleAccountLabel.textContent =
        status.authenticated && status.user ? `👤 ${status.user.name}` : '👤 通行证登录';
    }

    this.updateTitleRecord();
    if (!this.elModalAccount.classList.contains('hidden')) {
      this.renderAccountModal(status);
    }
  }

  private renderAccountModal(status: AuthStatus): void {
    // Health badge
    if (!status.enabled) {
      this.elAccountHealthBadge.textContent = '⚪ 未开启';
      this.elAccountHealthBadge.className = 'account-health-badge';
    } else if (status.health === 'online') {
      this.elAccountHealthBadge.textContent = '🟢 在线';
      this.elAccountHealthBadge.className = 'account-health-badge online';
    } else if (status.health === 'unreachable') {
      this.elAccountHealthBadge.textContent = '🟡 待服务端放行';
      this.elAccountHealthBadge.className = 'account-health-badge unreachable';
    } else {
      this.elAccountHealthBadge.textContent = '🟡 检测中...';
      this.elAccountHealthBadge.className = 'account-health-badge';
    }

    // Error banner
    if (status.lastError) {
      this.elAccountError.textContent = `⚠ ${status.lastError}`;
      this.elAccountError.classList.remove('hidden');
    } else {
      this.elAccountError.classList.add('hidden');
    }

    // Close button & guest button respect required + !allowGuest hard gate
    const hardGate = status.enabled && status.mode === 'required' && !status.authenticated && !status.allowGuest;
    this.elCloseAccount.classList.toggle('hidden', hardGate);
    this.elBtnAccountGuest.classList.toggle('hidden', hardGate);

    const loggedIn = Boolean(status.authenticated && status.user);
    this.elAccountGuestView.classList.toggle('hidden', loggedIn);
    this.elAccountUserView.classList.toggle('hidden', !loggedIn);

    this.elBtnAccountLogin.textContent = status.allowRegister
      ? '🔐 前往 FWPT 登录 / 注册'
      : '🔐 前往 FWPT 登录';

    if (loggedIn && status.user) {
      const u = status.user;
      this.elAccountUserAvatar.textContent = (u.name.trim()[0] || '将').toUpperCase();
      this.elAccountUserName.textContent = u.name;
      this.elAccountUserRole.textContent = u.role ? u.role : 'FWPT 通行证';
      this.elAccountUserSub.textContent = `ID: ${u.sub}${u.email ? ` · ${u.email}` : ''}`;

      const starCampaigns = CAMPAIGNS.filter((c) => !c.isEndless);
      const totalStars = starCampaigns.reduce((acc, c) => acc + saveStore.getRecord(c.id).stars, 0);
      const { coins, refinedIron } = saveStore.data.treasury;
      const owned = saveStore.data.ownedGear.length;
      this.elAccountUserProgress.textContent = `⭐ ${totalStars}/${starCampaigns.length * 3} · 💰 ${coins} · 🔩 ${refinedIron} · ⚔ ${owned}/${GEAR_LIST.length}`;
    }

    const srcMap: Record<string, string> = {
      default: '默认配置',
      config: 'config.json',
      url: 'URL 参数',
      local: '本地覆写'
    };
    const srcTxt = srcMap[status.config.overrideSource] ?? status.config.overrideSource;
    const modeTxt = status.mode === 'required' ? '强制门禁' : '可选登录';
    this.elAccountSwitchHint.textContent = `开关来源：${srcTxt} · 模式：${modeTxt} · client_id: ${status.config.clientId} · ${status.config.authBaseUrl}`;
  }

  private switchMpTab(tab: 'ai' | 'online'): void {
    this.elMpTabAi.classList.toggle('active', tab === 'ai');
    this.elMpTabOnline.classList.toggle('active', tab === 'online');
    this.elMpPanelAi.classList.toggle('hidden', tab !== 'ai');
    this.elMpPanelOnline.classList.toggle('hidden', tab !== 'online');
  }

  private buildRivalEmotes(): void {
    this.elRivalEmotes.innerHTML = '';
    this.elRaidEmoteBtns.innerHTML = '';
    const compactLabels: Record<PvpEmoteId, string> = {
      challenge: '⚔放马',
      raid: '🔥奇袭',
      respect: '👏佩服',
      defend: '🛡死守'
    };
    for (const em of PVP_EMOTE_LIST) {
      const btn = document.createElement('button');
      btn.className = 'emote-btn';
      btn.title = `军令传话：${em.text}`;
      btn.textContent = em.shortLabel;
      btn.addEventListener('click', () => {
        sound.unlock();
        this.game.sendPvpEmote(em.id);
      });
      this.elRivalEmotes.appendChild(btn);

      const barBtn = document.createElement('button');
      barBtn.className = 'raid-emote-btn';
      barBtn.title = `军令传话：${em.text}`;
      barBtn.textContent = compactLabels[em.id] ?? em.shortLabel;
      barBtn.addEventListener('click', () => {
        sound.unlock();
        this.game.sendPvpEmote(em.id);
      });
      this.elRaidEmoteBtns.appendChild(barBtn);
    }
  }

  private updateMpStatusUi(status: ConnectionStatus, message: string): void {
    this.elMpStatusDot.className = `mp-dot ${status}`;
    this.elMpStatusText.textContent = localizeRuntimeText(message);

    const isWaitingOrCreating = status === 'creating' || status === 'waiting';
    const isConnected = status === 'connected';
    const isJoining = status === 'joining';

    this.elBtnMpCreate.disabled = isWaitingOrCreating || isJoining || isConnected;
    this.elBtnMpJoin.disabled = isWaitingOrCreating || isJoining || isConnected;
    this.elBtnMpCancel.classList.toggle('hidden', !isWaitingOrCreating);
    this.elBtnMpDisconnect.classList.toggle('hidden', !isConnected);
    this.elMpPingBadge.classList.toggle('hidden', !isConnected);

    const roomCode = this.mp?.roomCode ?? '';
    if (roomCode && (isWaitingOrCreating || isConnected)) {
      this.elMpRoomCode.textContent = roomCode;
      this.elMpRoomCodeBox.classList.remove('hidden');
    } else if (status === 'idle' || status === 'disconnected' || status === 'error') {
      this.elMpRoomCodeBox.classList.add('hidden');
    }
  }

  private async ensureMultiplayerManager(): Promise<MultiplayerManager> {
    if (this.mp) return this.mp;
    if (!this.mpLoadPromise) {
      this.mpLoadPromise = import('../net/p2p')
        .then(({ MultiplayerManager }) => {
          const mgr = new MultiplayerManager();
          this.attachMultiplayerHandlers(mgr);
          this.mp = mgr;
          return mgr;
        })
        .catch((err) => {
          this.mpLoadPromise = null;
          throw err;
        });
    }
    return this.mpLoadPromise;
  }

  private attachMultiplayerHandlers(mgr: MultiplayerManager): void {
    mgr.onStatusChange = (status, msg) => {
      this.updateMpStatusUi(status, msg);
    };

    mgr.onPingUpdate = (pingMs) => {
      this.game.pvpPingMs = pingMs;
      this.elMpPingBadge.textContent = `${pingMs} ms`;
    };

    mgr.onConnected = (info) => {
      this.updateMpStatusUi('connected', `已直连房间 ${info.roomCode}，正在进入战场！`);
      const isHost = info.role === 'host';
      const rivalName = isHost ? '好友统帅 (客)' : '房主统帅 (主)';
      const siegeSc = getSiegeScenario(this.siegeScenarioId);
      const devSyncSeed =
        this.mpVariant === 'development' && isHost
          ? this.devMapSeed ?? randomDevMapSeed()
          : this.devMapSeed;
      mgr.sendCommand({
        type: 'ready',
        playerName: this.game.localCommanderName || (isHost ? '房主统帅' : '好友统帅'),
        modeVariant: this.mpVariant,
        mapTheme: this.mpVariant === 'siege' ? siegeSc.mapTheme : this.mpMapTheme,
        ...(this.mpVariant === 'siege'
          ? {
              siegeScenarioId: this.siegeScenarioId,
              siegeHostRole: this.siegeRole
            }
          : {}),
        ...(this.mpVariant === 'development'
          ? {
              devMapArchetype: this.devMapArchetype,
              ...(devSyncSeed !== null ? { devMapSeed: devSyncSeed } : {})
            }
          : {}),
        sentAt: Date.now()
      });
      if (this.mpVariant === 'siege') {
        const myRole: SiegeRole = isHost
          ? this.siegeRole
          : this.siegeRole === 'defender'
          ? 'attacker'
          : 'defender';
        this.enterSiegeBattle(this.siegeScenarioId, {
          rival: isHost ? 'p2p_host' : 'p2p_guest',
          role: myRole,
          rivalName
        });
      } else if (this.mpVariant === 'development') {
        this.enterDevelopmentBattle(isHost ? 'p2p_host' : 'p2p_guest', {
          rivalName,
          mapTheme: this.mpMapTheme,
          devMapArchetype: this.devMapArchetype,
          devMapSeed: devSyncSeed
        });
      } else {
        this.enterPvpBattle(isHost ? 'pvp_host' : 'pvp_guest', {
          rivalName,
          mapTheme: this.mpMapTheme
        });
      }
    };

    mgr.onCommand = (cmd) => {
      this.game.receiveRemoteCommand(cmd);
    };

    mgr.onStateSync = (sync) => {
      this.game.receiveRemoteState(sync);
    };

    mgr.onDisconnected = (reason) => {
      this.game.pvpPingMs = 0;
      this.updateMpStatusUi('disconnected', reason);
      if (isOnlinePvpMode(this.game.pvpMode) && this.game.outcome === 'playing') {
        this.game.showToast(`⚠ 联机已断开：${reason}`, 4.0);
      }
    };

    mgr.onError = (message) => {
      this.elMpStatusText.textContent = localizeRuntimeText(message);
    };
  }

  private bindMultiplayer(): void {
    this.game.onSendPvpCommand = (cmd) => {
      this.mp?.sendCommand(cmd);
    };
    this.game.onSyncPvpState = (state) => {
      this.mp?.sendStateThrottled(state, 180);
    };

    document.getElementById('close-multiplayer')!.addEventListener('click', () => {
      this.elModalMp.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
    });

    this.elMpTabAi.addEventListener('click', () => {
      this.switchMpTab('ai');
      sound.playClick();
    });

    this.elMpTabOnline.addEventListener('click', () => {
      this.switchMpTab('online');
      void this.ensureMultiplayerManager();
      sound.playClick();
    });

    this.elBtnAiNormal.addEventListener('click', () => {
      this.mpDifficulty = 'normal';
      this.elBtnAiNormal.classList.add('active');
      this.elBtnAiHard.classList.remove('active');
      sound.playClick();
    });

    this.elBtnAiHard.addEventListener('click', () => {
      this.mpDifficulty = 'hard';
      this.elBtnAiHard.classList.add('active');
      this.elBtnAiNormal.classList.remove('active');
      sound.playClick();
    });

    this.elMpVarSkirmish.addEventListener('click', () => {
      this.setMpVariant('skirmish');
      sound.playClick();
    });
    this.elMpVarDev.addEventListener('click', () => {
      this.setMpVariant('development');
      sound.playClick();
    });
    this.elMpVarSiege.addEventListener('click', () => {
      this.setMpVariant('siege');
      sound.playClick();
    });
    this.elMpSiegeDef.addEventListener('click', () => {
      this.siegeRole = 'defender';
      this.syncSiegeRoleButtons();
      sound.playClick();
    });
    this.elMpSiegeAtk.addEventListener('click', () => {
      this.siegeRole = 'attacker';
      this.syncSiegeRoleButtons();
      sound.playClick();
    });

    this.elBtnStartPvpAi.addEventListener('click', () => {
      if (this.mp && this.mp.status !== 'idle') {
        this.mp.disconnect(true);
        this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
      }
      if (this.mpVariant === 'siege') {
        this.enterSiegeBattle(this.siegeScenarioId, {
          rival: 'ai',
          role: this.siegeRole,
          difficulty: this.mpDifficulty
        });
      } else if (this.mpVariant === 'development') {
        this.enterDevelopmentBattle('ai', {
          difficulty: this.mpDifficulty,
          mapTheme: this.mpMapTheme
        });
      } else {
        this.enterPvpBattle('pvp_ai', {
          difficulty: this.mpDifficulty,
          mapTheme: this.mpMapTheme
        });
      }
    });

    this.elBtnMpCreate.addEventListener('click', async () => {
      sound.unlock();
      sound.playClick();
      try {
        this.updateMpStatusUi('creating', getLocale() === 'en-US' ? 'Loading P2P engine...' : '正在加载联机模块并创建房间...');
        const mp = await this.ensureMultiplayerManager();
        const code = await mp.createRoom();
        this.elMpRoomCode.textContent = code;
        this.elMpRoomCodeBox.classList.remove('hidden');
      } catch {
        // Error surfaced via onStatusChange / onError
      }
    });

    this.elBtnMpCancel.addEventListener('click', () => {
      this.mp?.disconnect(true);
      this.updateMpStatusUi('idle', '已取消房间 · 可重新创建或加入好友房间');
      sound.playClick();
    });

    this.elBtnMpCopy.addEventListener('click', async () => {
      const code = this.mp?.roomCode || this.elMpRoomCode.textContent || '';
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        this.elBtnMpCopy.textContent = '✓ 已复制';
        setTimeout(() => {
          this.elBtnMpCopy.textContent = '📋 复制';
        }, 1600);
      } catch {
        this.elMpStatusText.textContent = `请手动复制房间号：${code}`;
      }
      sound.playClick();
    });

    const triggerJoin = async () => {
      sound.unlock();
      sound.playClick();
      const raw = this.elMpRoomInput.value.trim();
      if (!raw) {
        this.updateMpStatusUi('error', '请先输入好友分享的 6 位房间号（如 SG-A7K2）');
        return;
      }
      try {
        this.updateMpStatusUi('joining', getLocale() === 'en-US' ? 'Loading P2P engine...' : '正在加载联机模块并加入房间...');
        const mp = await this.ensureMultiplayerManager();
        await mp.joinRoom(raw);
      } catch {
        // Error surfaced cleanly via onStatusChange / onError
      }
    };

    this.elBtnMpJoin.addEventListener('click', () => {
      void triggerJoin();
    });
    this.elMpRoomInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        void triggerJoin();
      }
    });

    this.elBtnMpDisconnect.addEventListener('click', () => {
      this.mp?.disconnect(false);
      this.updateMpStatusUi('idle', '已断开联机连接');
      sound.playClick();
    });
  }

  private switchSettingsTab(tab: 'audio' | 'display' | 'save' | 'about'): void {
    this.settingsTab = tab;
    this.elSettingsTabs.querySelectorAll<HTMLButtonElement>('.settings-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.stab === tab);
    });
    this.elModalSettings.querySelectorAll<HTMLElement>('.settings-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.dataset.spanel !== tab);
    });
  }

  private openSettingsModal(tab?: 'audio' | 'display' | 'save' | 'about'): void {
    this.resetConfirmArmed = false;
    this.elBtnResetSave.textContent = t('settings.resetSave');
    this.elSettingsSaveFeedback.classList.add('hidden');
    this.switchSettingsTab(tab ?? this.settingsTab);
    this.syncSettingsUi();
    this.elModalSettings.classList.remove('hidden');
    this.syncSystemPause();
    void steamBridge.getPlatformInfo().then((info) => {
      this.elSettingsCloudNote.textContent = info.steamCloudDir
        ? `☁ ${t('settings.steamCloudDir')}：${info.steamCloudDir}`
        : `☁ ${t('lobby.cloudSynced')}（Web LocalStorage）`;
    });
    sound.playClick();
  }

  private openAchievementsModal(): void {
    this.renderAchievementsModal();
    this.elModalAchievements.classList.remove('hidden');
    this.syncSystemPause();
    sound.playClick();
  }

  private renderAchievementsModal(): void {
    const prog = getAchievementProgress();
    const en = getLocale() === 'en-US';
    this.elAchProgressTxt.textContent = t('ach.progress', {
      unlocked: prog.unlockedCount,
      total: prog.totalCount,
      pct: prog.pct
    });
    this.elAchPointsTxt.textContent = t('ach.points', {
      earned: prog.pointsEarned,
      total: prog.totalPoints
    });
    this.elAchProgressFill.style.width = `${prog.pct}%`;

    const cs = saveStore.data.career;
    const totals = saveStore.data.totals;
    const hrs = Math.floor(cs.totalPlaySec / 3600);
    const mins = Math.floor((cs.totalPlaySec % 3600) / 60);
    const playStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
    const statItems: Array<[string, string | number]> = [
      [en ? 'Wins' : '胜场', totals.wins],
      [en ? 'Kills' : '歼敌', totals.kills],
      [en ? 'Bosses' : '斩将Boss', cs.bossesSlain],
      [en ? 'Reactions' : '五行联动', totals.reactions],
      [en ? 'Combos' : '合体技', totals.combos],
      [en ? 'Spies Caught' : '缉拿细作', cs.spiesCaptured],
      [en ? 'Formations' : '排兵布阵', cs.formationsUsed],
      [en ? 'Flawless' : '零伤完胜', cs.flawlessWins],
      [en ? 'Playtime' : '征战时长', playStr]
    ];
    this.elAchCareerStrip.innerHTML = statItems
      .map(([k, v]) => `<div class="ach-stat-chip"><span>${k}</span><b>${v}</b></div>`)
      .join('');

    const list =
      this.achCategoryFilter === 'all'
        ? ACHIEVEMENT_DEFS
        : ACHIEVEMENT_DEFS.filter((d) => d.category === this.achCategoryFilter);

    this.elAchGrid.innerHTML = list
      .map((def) => {
        const unlockedTs = prog.records[def.id];
        const unlocked = typeof unlockedTs === 'number';
        const isMasked = Boolean(def.secret) && !unlocked;
        const name = isMasked ? `🔒 ${t('ach.secret')} · ???` : en ? def.nameEn : def.nameZh;
        const desc = isMasked ? (en ? 'Discover a hidden battlefield feat to reveal.' : '在战场上完成隐秘奇谋即可揭晓。') : en ? def.descEn : def.descZh;
        const rarityTxt = t(`ach.rarity.${def.rarity}`);
        const dateStr = unlocked
          ? new Date(unlockedTs).toLocaleDateString(en ? 'en-US' : 'zh-CN', { month: 'short', day: 'numeric' })
          : t('ach.locked');
        return `
          <div class="ach-card ${unlocked ? 'unlocked' : 'locked'} rarity-${def.rarity}">
            <div class="ach-card-ico">${isMasked ? '🔒' : def.icon}</div>
            <div class="ach-card-body">
              <div class="ach-card-top">
                <b class="ach-card-name">${name}</b>
                <span class="ach-rarity-pill ${def.rarity}">${rarityTxt} · +${def.points}</span>
              </div>
              <div class="ach-card-desc">${desc}</div>
              <div class="ach-card-foot">
                <span>${t(`ach.cat.${def.category}`)}</span>
                <span>${unlocked ? `✓ ${dateStr}` : dateStr}</span>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  private openCreditsModal(): void {
    this.elModalCredits.classList.remove('hidden');
    this.syncSystemPause();
    this.elCreditsPlatformInfo.textContent = '正在读取运行环境信息...';
    void steamBridge.getPlatformInfo().then((info) => {
      const runtime = info.isTauri ? `Tauri v2 Native Desktop (${info.os} / ${info.arch})` : `Browser Web Edition (${info.os})`;
      const cloudLine = info.steamCloudDir ? `\nSteam Auto-Cloud: ${info.steamCloudDir}` : '\nSave Storage: Browser LocalStorage + JSON Export';
      const steamLine = info.steamAppIdPresent ? ' · steam_appid.txt Detected' : '';
      this.elCreditsPlatformInfo.textContent = `Runtime: ${runtime}${steamLine}\nBuild Version: v${info.version} Gold Master${cloudLine}`;
    });
    sound.playClick();
  }

  private updateAchievementToast(): void {
    const now = performance.now();
    if (this.activeAchToast && now >= this.activeAchToast.hideAtMs) {
      this.activeAchToast = null;
      this.elAchToast.classList.add('hidden');
    }
    if (!this.activeAchToast) {
      const next = this.game.consumeAchievementToast();
      if (next) {
        const en = getLocale() === 'en-US';
        this.activeAchToast = { def: next, hideAtMs: now + 4200 };
        this.elAchToastIcon.textContent = next.icon;
        this.elAchToastRarity.textContent = t(`ach.rarity.${next.rarity}`);
        this.elAchToastRarity.className = `ach-rarity-pill ${next.rarity}`;
        this.elAchToastPts.textContent = `+${next.points}`;
        this.elAchToastName.textContent = en ? next.nameEn : next.nameZh;
        this.elAchToastDesc.textContent = en ? next.descEn : next.descZh;
        this.elAchToast.classList.remove('hidden');
        this.updateTitleRecord();
        if (!this.elModalAchievements.classList.contains('hidden')) {
          this.renderAchievementsModal();
        }
      }
    }
  }

  private syncSettingsUi(): void {
    const audio = sound.getAudioSettings();
    const disp = this.game.displaySettings;
    const en = getLocale() === 'en-US';
    const onTxt = en ? 'ON' : '开启';
    const offTxt = en ? 'OFF' : '关闭';
    const muteTxt = en ? 'Muted' : '已静音';

    const volPct = Math.round(audio.volume * 100);
    const bgmPct = Math.round(audio.bgmVolume * 100);
    const sfxPct = Math.round(audio.sfxVolume * 100);
    const voicePct = Math.round(audio.voiceVolume * 100);

    this.elOptVolume.value = String(volPct);
    this.elOptVolumeTxt.textContent = `${volPct}%`;
    this.elOptBgmVol.value = String(bgmPct);
    this.elOptBgmVolTxt.textContent = `${bgmPct}%`;
    this.elOptSfxVol.value = String(sfxPct);
    this.elOptSfxVolTxt.textContent = `${sfxPct}%`;
    this.elOptVoiceVol.value = String(voicePct);
    this.elOptVoiceVolTxt.textContent = `${voicePct}%`;

    const bgmOn = !audio.bgmMuted;
    const sfxOn = !audio.sfxMuted;
    const voiceOn = !audio.voiceMuted;
    this.elOptBgm.textContent = bgmOn ? onTxt : muteTxt;
    this.elOptBgm.classList.toggle('active', bgmOn);
    this.elOptSfx.textContent = sfxOn ? onTxt : muteTxt;
    this.elOptSfx.classList.toggle('active', sfxOn);
    this.elOptVoice.textContent = voiceOn ? onTxt : muteTxt;
    this.elOptVoice.classList.toggle('active', voiceOn);

    this.elOptFullscreen.textContent = disp.fullscreen ? (en ? 'Windowed' : '退出全屏') : (en ? 'Fullscreen' : '进入全屏');
    this.elOptFullscreen.classList.toggle('active', Boolean(disp.fullscreen));

    this.elOptQualityBar.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.quality === disp.quality);
    });
    this.elOptLangBar.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === disp.language);
    });

    this.elOptScreenShake.textContent = disp.screenShake ? onTxt : offTxt;
    this.elOptScreenShake.classList.toggle('active', Boolean(disp.screenShake));
    this.elOptDamageNumbers.textContent = disp.damageNumbers ? onTxt : offTxt;
    this.elOptDamageNumbers.classList.toggle('active', Boolean(disp.damageNumbers));
    this.elOptShowFps.textContent = disp.showFps ? onTxt : offTxt;
    this.elOptShowFps.classList.toggle('active', Boolean(disp.showFps));
    this.elOptColorblind.textContent = disp.colorblindMode ? onTxt : offTxt;
    this.elOptColorblind.classList.toggle('active', Boolean(disp.colorblindMode));

    const bgmMeta = sound.getBgmMetadata();
    const overdriveSuffix = bgmMeta.overdrive ? (en ? ' · 🔥Overdrive' : ' · 🔥危机加速') : '';
    this.elSettingsNowPlaying.textContent = en
      ? `🎵 Now Playing: ${bgmMeta.label} · ${bgmMeta.bpm} BPM${overdriveSuffix}`
      : `🎵 当前曲目：${bgmMeta.label} · ${bgmMeta.bpm} BPM${overdriveSuffix}`;
    this.elOptBgm.title = en ? `Now Playing: ${bgmMeta.label}` : `当前配乐：${bgmMeta.label}`;

    this.elTitleAudio.textContent = sound.isMuted() ? (en ? '🔇 Muted' : '🔇 静音') : (en ? '🔊 Audio' : '🔊 音律');
    this.elTitleAudio.title = en
      ? `Toggle Audio · Now Playing: ${bgmMeta.label}`
      : `开启或静音古风配乐与音效 · 当前曲目：${bgmMeta.label}`;
    this.elTitleAudio.classList.toggle('muted', sound.isMuted());
    this.syncLordNameInputs();
    this.syncDifficultyUi();
    this.syncPauseModalUi();
  }

  private bindLordNameInputs(): void {
    const commitFromInput = (inp: HTMLInputElement): void => {
      const nextRaw = inp.value;
      const prev = this.game.getPlayerLordName();
      const committed = this.game.setPlayerLordName(nextRaw, {
        silent: nextRaw.trim() === prev
      });
      this.lastSovereignKey = '';
      this.lastDiplomacyKey = '';
      this.syncLordNameInputs(true);
      if (inp.value !== committed) {
        inp.value = committed;
      }
    };

    const wireInput = (inp: HTMLInputElement): void => {
      inp.addEventListener('keydown', (ev) => {
        ev.stopPropagation();
        if (ev.key === 'Enter') {
          ev.preventDefault();
          sound.unlock();
          commitFromInput(inp);
          inp.blur();
          sound.playClick();
        } else if (ev.key === 'Escape') {
          ev.preventDefault();
          inp.value = this.game.getPlayerLordName();
          inp.blur();
        }
      });
      inp.addEventListener('blur', () => {
        commitFromInput(inp);
      });
    };

    const pickRandomLordName = (): void => {
      sound.unlock();
      const pool = getLocale() === 'en-US' ? CLASSIC_LORD_NAMES_EN : CLASSIC_LORD_NAMES_ZH;
      const cur = this.game.getPlayerLordName();
      const candidates = pool.filter((n) => n !== cur);
      const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
      this.game.setPlayerLordName(chosen);
      this.lastSovereignKey = '';
      this.lastDiplomacyKey = '';
      this.syncLordNameInputs(true);
      sound.playClick();
    };

    wireInput(this.elInputLordNameTitle);
    wireInput(this.elInputLordNameSettings);
    this.elBtnLordRandTitle.addEventListener('click', pickRandomLordName);
    this.elBtnLordRandSettings.addEventListener('click', pickRandomLordName);
    this.syncLordNameInputs(true);
  }

  private syncLordNameInputs(force = false): void {
    const effective = this.game.getPlayerLordName();
    for (const inp of [this.elInputLordNameTitle, this.elInputLordNameSettings]) {
      if (force || document.activeElement !== inp) {
        if (inp.value !== effective) {
          inp.value = effective;
        }
      }
    }
  }

  private renderTitleShowcase(): void {
    const base = import.meta.env.BASE_URL || './';
    const mapFile = (theme: MapTheme): string =>
      theme === 'loess_pass' ? 'battlefield_base.jpg' : `${theme}.jpg`;

    this.elShowcaseTabs.querySelectorAll<HTMLButtonElement>('.sc-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.sc === this.showcaseMode);
    });
    document.querySelectorAll<HTMLButtonElement>('.mode-card-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.showcase === this.showcaseMode);
    });

    this.elShowcaseGrid.innerHTML = '';
    this.elShowcaseGrid.classList.toggle(
      'dev-6col',
      this.showcaseMode === 'development' || this.showcaseMode === 'defense'
    );
    this.elSiegeShowcaseBar.classList.toggle('hidden', this.showcaseMode !== 'siege');
    this.elDevMapPicker.classList.toggle('hidden', this.showcaseMode !== 'development');

    if (this.showcaseMode === 'development') {
      const en = getLocale() === 'en-US';
      this.elShowcaseBgmHint.textContent = en
        ? '🦅 16×28 Continent: Destructible/Repairable Bridges, Sky-Kites (Alt+5, cap 3), Asymmetric Mandates & 3-Faction Alliances!'
        : '🦅 16×28 宏大环海大陆：可炸可修古渡桥 · 🦅 天工火鸢(限3) · 三方非对称天命任务与赠粮停战结盟！';
      this.syncMandatePickerUi();
      this.buildDevMapPickers();

      for (const archId of CONCRETE_DEV_MAP_ARCHETYPES) {
        const def = DEV_MAP_ARCHETYPE_MAP[archId];
        const card = document.createElement('button');
        const isSelected = this.devMapArchetype === archId;
        card.className = `sc-map-card sc-dev-card${isSelected ? ' selected' : ''}`;
        card.title = `${en ? def.nameEn : def.nameZh}：${en ? def.descEn : def.descZh}`;
        card.innerHTML = `
          <div class="sc-thumb-wrap">
            <img src="${base}assets/map/${mapFile(def.mapTheme)}" alt="${en ? def.nameEn : def.nameZh}" loading="lazy" />
            <span class="sc-badge">${def.icon} ${en ? def.shortEn : def.shortZh}</span>
          </div>
          <div class="sc-body">
            <div class="sc-title">${en ? def.nameEn : def.nameZh}</div>
            <div class="sc-bgm">${en ? def.descEn : def.descZh}</div>
          </div>
        `;
        card.addEventListener('click', () => {
          this.devMapArchetype = archId;
          this.game.setDevMapSelection(this.devMapArchetype, this.devMapSeed);
          this.buildDevMapPickers();
          this.enterDevelopmentBattle('ai', {
            difficulty: this.mpDifficulty,
            devMapArchetype: archId,
            devMapSeed: this.devMapSeed
          });
        });
        this.elShowcaseGrid.appendChild(card);
      }
      return;
    }

    if (this.showcaseMode === 'siege') {
      const selSc = getSiegeScenario(this.siegeScenarioId);
      this.elBtnSiegePvc.classList.toggle('active', this.siegePlayKind === 'pvc');
      this.elBtnSiegePvp.classList.toggle('active', this.siegePlayKind === 'pvp');
      this.syncSiegeRoleButtons();
      this.elBtnSiegeLaunch.textContent =
        this.siegePlayKind === 'pvp'
          ? `🌐 联机大厅 · ${selSc.shortName}（${this.siegeRole === 'defender' ? '守' : '攻'}）`
          : `🏯 立即出征 · ${selSc.shortName}（${this.siegeRole === 'defender' ? '守城' : '攻城'}）`;
      this.elShowcaseBgmHint.textContent = `🏯 真实史实攻守名战 · 选【守城/攻城】与【单人/联机】，点击名战卡即刻出征`;

      for (const sc of SIEGE_SCENARIO_LIST) {
        const rec = saveStore.getSiegeRecord(sc.id);
        const starsVal = this.siegeRole === 'defender' ? rec.defenderBestStars : rec.attackerBestStars;
        const stars = starsVal > 0 ? '★'.repeat(starsVal) + '☆'.repeat(3 - starsVal) : '☆☆☆';
        const tacticBadge =
          this.siegeRole === 'defender'
            ? `${sc.tactic.icon} ${sc.tactic.name}`
            : `${sc.attackerTactic.icon} ${sc.attackerTactic.name}`;
        const card = document.createElement('button');
        card.className = `sc-map-card sc-siege-card${this.siegeScenarioId === sc.id ? ' selected' : ''}`;
        card.title = `${sc.name} (${sc.yearLabel})：${sc.historicalSummary}`;
        card.innerHTML = `
          <div class="sc-thumb-wrap">
            <img src="${base}assets/map/${mapFile(sc.mapTheme)}" alt="${sc.name}" loading="lazy" />
            <span class="sc-badge">${sc.yearLabel.split('·')[1]?.trim() || sc.cityBadge}</span>
            <span class="sc-stars">${stars}</span>
          </div>
          <div class="sc-body">
            <div class="sc-title">🏯 ${sc.shortName}</div>
            <div class="sc-bgm">${tacticBadge} · ${sc.quote.replace(/[“”]/g, '')}</div>
          </div>
        `;
        card.addEventListener('click', () => {
          this.siegeScenarioId = sc.id;
          this.buildMpSiegeSelector();
          if (this.siegePlayKind === 'pvp') {
            this.openMultiplayerModal('online', 'siege');
          } else {
            this.enterSiegeBattle(sc.id, {
              rival: 'ai',
              role: this.siegeRole,
              difficulty: this.mpDifficulty
            });
          }
        });
        this.elShowcaseGrid.appendChild(card);
      }
      return;
    }

    if (this.showcaseMode === 'defense') {
      const en = getLocale() === 'en-US';
      this.elShowcaseBgmHint.textContent = en
        ? '🏰 6-Stage Main Story: Hulao → Bowang → Changban → Chibi → Guandu → Yiling — Slay Boss + ≥80% Citadel HP for ★★★!'
        : '🏰 六大主线名战：虎牢关 → 博望坡 → 长坂坡 → 赤壁 → 官渡粮道 → 夷陵连营（斩将三星，速推两星）';
      for (const cid of ALL_STORY_CAMPAIGN_IDS) {
        const c = CAMPAIGNS.find((x) => x.id === cid);
        if (!c) continue;
        const ct = getCampaignText(c.id);
        const unlocked = saveStore.isCampaignUnlocked(c.id as CampaignId);
        const unlockHint = saveStore.getCampaignUnlockHint(c.id as CampaignId);
        const rec = saveStore.getRecord(c.id);
        const stars = unlocked
          ? '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars)
          : en
          ? '🔒 Locked'
          : '🔒 未解锁';
        const stageTheme = resolveStageBgmTheme({
          mode: 'defense',
          campaignId: c.id,
          mapTheme: c.mapTheme
        });
        const bgmLabel =
          BGM_THEME_LABELS[stageTheme] ??
          BGM_THEME_LABELS[c.mapTheme as BgmTheme] ??
          BGM_THEME_LABELS.loess_pass;
        const ruleLbl = ct.victoryRuleLabel;
        const starHint = ct.threeStarHint;
        const card = document.createElement('button');
        card.className = `sc-map-card${unlocked ? '' : ' locked'}`;
        card.title = unlocked
          ? `${ct.name} · ${ruleLbl} · ${starHint} · 🎵 ${bgmLabel}`
          : `🔒 ${en ? unlockHint.en : unlockHint.zh}`;
        card.innerHTML = `
          <div class="sc-thumb-wrap">
            <img src="${base}assets/map/${mapFile(c.mapTheme)}" alt="${ct.name}" loading="lazy" />
            <span class="sc-badge">${ct.difficulty}</span>
            <span class="sc-stars${unlocked ? '' : ' locked'}">${stars}</span>
          </div>
          <div class="sc-body">
            <div class="sc-title">${ct.name}</div>
            ${
              unlocked
                ? `<div class="sc-rule-pill">${ruleLbl}</div><div class="sc-star-hint">${starHint}</div>`
                : `<div class="sc-lock-hint">🔒 ${en ? unlockHint.en : unlockHint.zh}</div>`
            }
          </div>
        `;
        card.addEventListener('click', () => {
          this.tryEnterCampaign(c.id as CampaignId);
        });
        this.elShowcaseGrid.appendChild(card);
      }
      return;
    }

    const bestTrialSec = saveStore.getBestTrialTimeSec();
    const trialBestStr = bestTrialSec !== null ? ` · ⏱ 最快 ${formatMinSec(bestTrialSec)}` : '';
    const modeHintMap = {
      development: '🦅 16×28 宏大环海争霸：炸桥断敌/修桥通车、打造限量【🦅 天工火鸢】、完成非对称天命或合纵结盟共赢天下！',
      pvp: '🤝 择一河山开启诸侯 1v1 双雄对弈与战线奇袭（支持 AI 与 PC↔手机跨端 WebRTC P2P）',
      trial: `🔥 全 12 名将上阵挑战四大名将 Boss 极限速通冲榜，双倍神兵掉率${trialBestStr}`
    };
    this.elShowcaseBgmHint.textContent = modeHintMap[this.showcaseMode];

    for (const m of MAP_THEME_LIST) {
      const bgmLabel =
        this.showcaseMode === 'trial'
          ? BGM_THEME_LABELS.boss_trial
          : BGM_THEME_LABELS[m.id as BgmTheme] ?? BGM_THEME_LABELS.frontier_bastion;
      const trialStarBadge =
        this.showcaseMode === 'trial' && bestTrialSec !== null
          ? `<span class="sc-stars">⏱ ${formatMinSec(bestTrialSec)}</span>`
          : '';
      const card = document.createElement('button');
      card.className = `sc-map-card${this.mpMapTheme === m.id ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="sc-thumb-wrap">
          <img src="${base}assets/map/${mapFile(m.id)}" alt="${m.name}" loading="lazy" />
          <span class="sc-badge">${m.shortName}</span>
          ${trialStarBadge}
        </div>
        <div class="sc-body">
          <div class="sc-title">${m.icon} ${m.name}</div>
          <div class="sc-bgm">🎵 ${bgmLabel}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        this.mpMapTheme = m.id;
        this.game.setMapTheme(m.id);
        if (this.showcaseMode === 'trial') {
          this.tryOpenTrialBriefing(m.id);
        } else if (this.showcaseMode === 'development') {
          this.openMultiplayerModal('ai', 'development');
        } else {
          this.openMultiplayerModal('ai', 'skirmish');
        }
      });
      this.elShowcaseGrid.appendChild(card);
    }
  }

  private buildTitleHeroStrip(): void {
    const base = import.meta.env.BASE_URL || './';
    const backdrop = document.querySelector<HTMLElement>('.title-backdrop');
    if (backdrop) {
      backdrop.style.backgroundImage = `linear-gradient(180deg, rgba(14, 9, 6, 0.72) 0%, rgba(16, 10, 7, 0.88) 100%), url('${base}assets/map/battlefield_base.jpg')`;
    }
    this.elTitleHeroes.innerHTML = HERO_LIST.map((h) => {
      const ht = getHeroText(h.id);
      return `
      <div class="title-hero-chip" title="${ht.name} · ${ht.title}">
        <img src="${base}assets/portraits/${h.id}.png" alt="${ht.name}" />
        <span>${ht.name}</span>
      </div>
    `;
    }).join('');
  }

  private updateTitleRecord(): void {
    const totals = saveStore.data.totals;
    const { coins } = saveStore.data.treasury;
    const ownedCount = saveStore.data.ownedGear.length;
    this.elTitleArmoryBadge.textContent = `💰 ${coins} · ${ownedCount}/${GEAR_LIST.length}`;

    const achProg = getAchievementProgress();
    this.elTitleAchBadge.textContent = `${achProg.unlockedCount}/${achProg.totalCount}`;

    const starCampaigns = CAMPAIGNS.filter((c) => !c.isEndless);
    const totalStars = starCampaigns.reduce((acc, c) => acc + saveStore.getRecord(c.id).stars, 0);
    const maxStars = starCampaigns.length * 3;
    const bestEndless = saveStore.getBestEndlessWave();
    const bestTrial = saveStore.getBestTrialTimeSec();
    const lastMode = saveStore.getLastMode();
    const hasHistory = Boolean(
      lastMode ||
        totals.wins > 0 ||
        totals.kills > 0 ||
        bestEndless > 0 ||
        bestTrial !== null ||
        saveStore.data.devWins > 0
    );
    const en = getLocale() === 'en-US';
    const reco = saveStore.getRecommendedContinueTarget();
    const trialUnlocked = saveStore.isTrialUnlocked();
    const endlessUnlocked = saveStore.isCampaignUnlocked('endless');
    this.elBtnTitleTrial.classList.toggle('locked-mode', !trialUnlocked);
    this.elBtnTitleEndless.classList.toggle('locked-mode', !endlessUnlocked);
    this.elBtnTitleEndless.textContent = endlessUnlocked
      ? en
        ? '♾ Endless'
        : '♾ 无尽守关'
      : en
      ? '🔒 Endless'
      : '🔒 无尽守关';

    this.elBtnTitleResume.classList.toggle('hidden', !hasHistory);
    if (hasHistory) {
      this.elTitleResumeLabel.textContent = en ? reco.labelEn : reco.labelZh;
      this.elTitleResumeSub.textContent = `· ${en ? reco.subEn : reco.subZh}`;
    }
    const showReplayLast = hasHistory && Boolean(reco.replayLastCampaignId);
    this.elBtnTitleReplayLast.classList.toggle('hidden', !showReplayLast);
    if (showReplayLast && reco.replayLastCampaignId) {
      const lastCamp = CAMPAIGNS.find((c) => c.id === reco.replayLastCampaignId);
      const lastCampName = lastCamp ? getCampaignText(lastCamp.id).name : '';
      this.elBtnTitleReplayLast.textContent = en ? '🔄 Replay Last' : '🔄 重打上关';
      this.elBtnTitleReplayLast.title = lastCamp
        ? en
          ? `Replay previous stage: ${lastCampName}`
          : `重打上一关：${lastCampName}`
        : en
        ? 'Replay previous stage'
        : '重打上一局战役';
    }

    if (!hasHistory) {
      this.elTitleRecord.textContent = en
        ? 'First sortie · Try Campaign Defense or Dual-Base Conquest, and equip relics in Divine Armory!'
        : '首次出征 · 推荐【🛡 战役守关】或【🌾 发展争霸】，随时进【⚔ 神兵宝库】为名将配装！';
    } else if (en) {
      const endlessTag = bestEndless > 0 ? ` · <span>Endless W${bestEndless}</span>` : '';
      const trialTag = bestTrial !== null ? ` · <span>Trial ${formatMinSec(bestTrial)}</span>` : '';
      const devTag = saveStore.data.devWins > 0 ? ` · <span>Conquest ${saveStore.data.devWins}W</span>` : '';
      this.elTitleRecord.innerHTML = `Record: <span>⭐ ${totalStars}/${maxStars}</span>${endlessTag}${trialTag}${devTag} · <span>🏆 ${achProg.unlockedCount}/${achProg.totalCount}</span> · <span>Wins ${totals.wins}</span> · <span>Kills ${totals.kills}</span> · <span>💰 ${coins}C</span>`;
    } else {
      const endlessTag = bestEndless > 0 ? ` · <span>无尽 第${bestEndless}波</span>` : '';
      const trialTag = bestTrial !== null ? ` · <span>试炼最快 ${formatMinSec(bestTrial)}</span>` : '';
      const devTag = saveStore.data.devWins > 0 ? ` · <span>发展胜 ${saveStore.data.devWins}</span>` : '';
      this.elTitleRecord.innerHTML = `累计战绩：<span>⭐ ${totalStars}/${maxStars}</span>${endlessTag}${trialTag}${devTag} · <span>🏆 ${achProg.unlockedCount}/${achProg.totalCount}</span> · <span>胜场 ${totals.wins}</span> · <span>歼敌 ${totals.kills}</span> · <span>💰 ${coins}铜钱</span>`;
    }
  }

  private buildCampaignList(): void {
    this.elCampList.innerHTML = '';
    const en = getLocale() === 'en-US';
    for (const c of CAMPAIGNS) {
      const cid = c.id as CampaignId;
      const ct = getCampaignText(c.id);
      const unlocked = saveStore.isCampaignUnlocked(cid);
      const unlockHint = saveStore.getCampaignUnlockHint(cid);
      const rec = saveStore.getRecord(c.id);
      const starStr = !unlocked
        ? en
          ? '🔒 Locked'
          : '🔒 未解锁'
        : c.isEndless
        ? en
          ? `🏆 Wave ${saveStore.data.bestEndlessWave}`
          : `🏆 第${saveStore.data.bestEndlessWave}波`
        : '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars);
      const timeStr =
        rec.bestTimeSec !== null
          ? en
            ? ` · Best ${rec.bestTimeSec}s`
            : ` · 最快 ${rec.bestTimeSec}s`
          : '';
      const badgeText = c.isEndless
        ? en
          ? `${ct.difficulty} · All 12 Heroes · Infinite Waves`
          : `${ct.difficulty} · 全12名将 · 无限波次`
        : en
        ? `${ct.difficulty} · Enemy Camp ${c.enemyFortressHp} HP${timeStr}`
        : `${ct.difficulty} · 敌营 ${c.enemyFortressHp} 耐久${timeStr}`;
      const ruleText = ct.victoryRuleLabel;
      const starHint = ct.threeStarHint;
      const ruleHtml =
        unlocked && ruleText
          ? `<div class="camp-rule-row"><span class="camp-rule-pill">${ruleText}</span>${
              starHint ? `<span class="camp-star-hint">${starHint}</span>` : ''
            }</div>`
          : !unlocked
          ? `<div class="camp-lock-row">🔒 ${en ? unlockHint.en : unlockHint.zh}</div>`
          : '';
      const stratHtml = ct.strategyName
        ? `<div class="camp-strategy"><span class="camp-strat-name">${ct.strategyName}</span>${
            ct.counterTip ? `<span class="camp-strat-tip">💡 ${ct.counterTip}</span>` : ''
          }</div>`
        : '';
      const btn = document.createElement('button');
      btn.className = `camp-card${this.game.campaign.id === c.id ? ' current' : ''}${unlocked ? '' : ' locked'}`;
      btn.innerHTML = `
        <div class="camp-head-row">
          <div class="camp-title">${ct.name}</div>
          <span class="camp-stars${unlocked ? '' : ' locked'}">${starStr}</span>
        </div>
        <span class="camp-badge">${badgeText}</span>
        ${ruleHtml}
        <div class="camp-sub">${ct.subtitle}</div>
        ${stratHtml}
      `;
      btn.addEventListener('click', () => {
        this.tryEnterCampaign(cid);
      });
      this.elCampList.appendChild(btn);
    }
  }

  private buildCodex(): void {
    const base = import.meta.env.BASE_URL || './';
    const en = getLocale() === 'en-US';
    this.elCodexTitle.textContent = en
      ? `📖 ${t('codex.title')} · ${t('codex.subtitle')} [?]`
      : `📖 ${t('codex.title')} · ${t('codex.subtitle')} [?]`;

    const tabs: Array<{ id: CodexTabId; label: string }> = [
      { id: 'elements', label: `🔥 ${t('codex.tabElements')}` },
      { id: 'boss', label: `💥 ${t('codex.tabBoss')}` },
      { id: 'specialists', label: `⚔ ${t('codex.tabHeroes')}` },
      { id: 'hotkeys', label: `⌨ ${t('codex.tabHotkeys')}` }
    ];
    this.elCodexTabs.innerHTML = '';
    for (const tab of tabs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `codex-tab-btn${this.codexTab === tab.id ? ' active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this.codexTab === tab.id));
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        if (this.codexTab !== tab.id) {
          this.codexTab = tab.id;
          this.buildCodex();
          sound.playClick();
        }
      });
      this.elCodexTabs.appendChild(btn);
    }

    if (this.codexTab === 'elements') {
      this.elCodexBody.innerHTML = `
        <div class="codex-sec">
          <h3>${t('codex.elementsTitle')}</h3>
          <p class="codex-lead">${t('codex.elementsDesc')}</p>
          <div class="codex-react-grid">
            <div class="codex-react-card fire">
              <div class="crc-head">${t('codex.elemWildfire')}</div>
              <div class="crc-desc">${t('codex.elemWildfireDesc')}</div>
            </div>
            <div class="codex-react-card volt">
              <div class="crc-head">${t('codex.elemElectro')}</div>
              <div class="crc-desc">${t('codex.elemElectroDesc')}</div>
            </div>
            <div class="codex-react-card steam">
              <div class="crc-head">${t('codex.elemSteam')}</div>
              <div class="crc-desc">${t('codex.elemSteamDesc')}</div>
            </div>
            <div class="codex-react-card vortex">
              <div class="crc-head">${t('codex.elemVortex')}</div>
              <div class="crc-desc">${t('codex.elemVortexDesc')}</div>
            </div>
          </div>
          <ul class="codex-extra-list">
            <li>${
              en
                ? '<b>🌸 Diaochan [Charm]</b>: Enemy Move Speed -75%, ATK -60%, Damage Taken +25%!'
                : '<b>🌸 貂蝉【魅惑】</b>：敌军移速 -75%、伤害 -60%、受到伤害 +25%！'
            }</li>
            <li>${
              en
                ? '<b>💥 Armor Break + [Assault] → Execution Crit</b>: Assault Heroes hitting Armor-Broken foes deal +45% bonus critical burst!'
                : '<b>💥 破甲 + 【突击】→ 斩将破阵</b>：突击武将命中破甲目标造成 +45% 斩杀暴击！'
            }</li>
          </ul>
        </div>
        <div class="codex-sec">
          <h3>${en ? '⚡ Eight Hero Bond Combos (12 Warlords)' : '⚡ 八大名将羁绊与合体技（12 位名将）'}</h3>
          <ul class="codex-combo-list">
            ${COMBO_DEFS.map((c) => {
              const ct = getComboText(c.id);
              return `<li>
                <div class="codex-combo-head">
                  <span class="codex-mini-avatars">${c.heroes
                    .map(
                      (id) =>
                        `<img src="${base}assets/portraits/${id}.png" alt="${getHeroText(id).name}" />`
                    )
                    .join('')}</span>
                  <b>${ct.name} · ${ct.ultName}</b>
                </div>
                <div class="codex-combo-desc">${ct.ultDesc}</div>
              </li>`;
            }).join('')}
          </ul>
        </div>
      `;
      return;
    }

    if (this.codexTab === 'boss') {
      const bossCards = [
        {
          img: 'boss_huaxiong',
          name: getEnemyKindLabel('boss_huaxiong'),
          skill: en ? 'Warm-Wine Cleave (2.4s charge, R145)' : '温酒破阵斩（蓄力 2.4s · 半径145）',
          effect: en
            ? 'Massive melee shockwave dealing 68 Hero / 95 Building AoE damage.'
            : '猛烈破阵斩击，对周围名将造成 68 伤、建筑造成 95 重伤。',
          counter: en
            ? 'Interrupt with Zhang Fei Roar, Guan Yu Slash, Electro-Chain stun, or Artillery [E]!'
            : '对策：张飞怒吼/水雷感电眩晕、蒸汽破甲或统帅炮火 [E] 立即破招打断！'
        },
        {
          img: 'boss_xiahoudun',
          name: getEnemyKindLabel('boss_xiahoudun'),
          skill: en ? 'Fierce Eye-Arrow Rush (2.3s charge, R155)' : '刚烈拔矢冲（蓄力 2.3s · 半径155）',
          effect: en
            ? 'Heavy slam + grants himself a 3.5s damage-mitigating shield.'
            : '刚烈重撞并激活 3.5 秒护体坚盾，大幅拖延输出节奏。',
          counter: en
            ? 'Break charge early with Diaochan Charm, Water+Fire Steam Break, or Hero Ult!'
            : '对策：蓄力金圈出现时即刻用貂蝉魅惑、水火破甲或满怒大招打断！'
        },
        {
          img: 'boss_caoren',
          name: getEnemyKindLabel('boss_caoren'),
          skill: en ? 'Eight-Gates Golden Lock (2.5s charge, R175)' : '八门金锁阵（蓄力 2.5s · 半径175）',
          effect: en
            ? 'Shockwave + fortifies nearby enemy squad within R195 with heavy armor.'
            : '大范围震荡并强化半径 195 内敌军护甲，极易形成推进铁桶阵。',
          counter: en
            ? 'Tap [`] Smart Ult or Storm Vortex / Electro-Chain to cancel the aura & expose Cao Ren!'
            : '对策：按 [`] 一键绝技、风雷聚怪或水雷感电打断，防止敌军集体减伤！'
        },
        {
          img: 'boss_caocao_ship',
          name: getEnemyKindLabel('boss_caocao_ship'),
          skill: en ? 'Chained-Fleet Broadside (2.4s charge, R220)' : '横槊铁索炮（蓄力 2.4s · 半径220）',
          effect: en
            ? 'Devastating 220-radius naval bombardment dealing 105 building siege damage!'
            : '超广域舰炮齐射（105 建筑重伤），瞬间轰毁前排工事与拒马！',
          counter: en
            ? 'Counter with Red Cliffs Fire Combo, Artillery Volley [E], or Zhuge+Zhou Yu burst!'
            : '对策：火烧赤壁合体技、统帅炮火 [E] 或水雷链破招反伤 +40粮/+18%战意！'
        }
      ];
      this.elCodexBody.innerHTML = `
        <div class="codex-sec codex-sec-full">
          <h3>${t('codex.bossInterruptTitle')}</h3>
          <p class="codex-lead">${t('codex.bossInterruptDesc')}</p>
          <div class="codex-highlight-tip">🏆 ${t('codex.bossInterruptTip')}</div>
          <div class="codex-boss-grid">
            ${bossCards
              .map(
                (b) => `
              <div class="codex-boss-card">
                <img class="cbc-avatar" src="${base}assets/bosses/${b.img}.png" alt="${b.name}" />
                <div class="cbc-info">
                  <div class="cbc-name">${b.name}</div>
                  <div class="cbc-skill">⚠ ${b.skill}</div>
                  <div class="cbc-desc">${b.effect}</div>
                  <div class="cbc-counter">💡 ${b.counter}</div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
      return;
    }

    if (this.codexTab === 'specialists') {
      const terrainKeys = ['plain', 'mountain', 'water', 'grass_oil', 'highland'] as const;
      this.elCodexBody.innerHTML = `
        <div class="codex-sec">
          <h3>${t('codex.specialistTitle')}</h3>
          <div class="codex-spec-list">
            <div class="codex-spec-card banner">
              <div class="csc-title">🚩 ${getEnemyKindLabel('banner_bearer')}</div>
              <div class="csc-desc">${t('codex.specialistBanner')}</div>
            </div>
            <div class="codex-spec-card shield">
              <div class="csc-title">🛡 ${getEnemyKindLabel('shield_guard')}</div>
              <div class="csc-desc">${t('codex.specialistShield')}</div>
            </div>
            <div class="codex-spec-card sapper">
              <div class="csc-title">💣 ${getEnemyKindLabel('fire_sapper')}</div>
              <div class="csc-desc">${t('codex.specialistSapper')}</div>
            </div>
          </div>
        </div>
        <div class="codex-sec">
          <h3>${en ? '🗺 Terrain & Building Tactics' : '🗺 河山地形 × 设施进阶规则'}</h3>
          <ul>
            ${terrainKeys
              .map((tk) => {
                const tm = TERRAIN_META[tk];
                const tl = getTerrainText(tk);
                return `<li><b>${tm.icon} ${tl.name} (${tl.badge})</b>：${tl.rules.join(en ? '; ' : '；')}</li>`;
              })
              .join('')}
            <li>${
              en
                ? '<b>🌊 Vast Ocean & Bridges</b>: 16×28 Conquest maps feature destructible/repairable bridges & 🦅 Sky War Kites (Alt+5, max 3, countered by Arrow Towers/ranged).'
                : '<b>🌊 浩瀚沧海与可炸桥梁</b>：16×28 发展古战图设有可炸可修古渡桥与 🦅 天工火鸢（Alt+5，上限3架，惧箭塔/弓将防空）。'
            }</li>
          </ul>
        </div>
      `;
      return;
    }

    // Interactive PC Hotkeys Reference Tab
    const hkGroups: Array<{ title: string; items: Array<[string, string]> }> = [
      {
        title: en ? '⚡ Core Combat & v4.0 Quick Actions' : '⚡ 核心战斗与 v4.0 快捷操作',
        items: [
          ['`', en ? 'Smart Ultimate (Combo Ult → Full-Rage Hero Ult)' : '一键智能绝技（优先合体技 / 满怒名将大招）'],
          ['Backspace', en ? '3-Second Free Build Undo (100% Grain/Iron refund)' : '3秒免费无损撤回刚建建筑/名将（100% 返粮铁）'],
          ['Space / Enter', en ? 'Start Pre-Battle Hold / Toggle Pause' : '解除战前冻结立即开战 / 暂停与继续'],
          ['?', en ? 'Toggle Quick-Reference Codex & Hotkey Guide' : '打开 / 关闭兵法图鉴与快捷键速查'],
          ['E / R', en ? 'Commander Artillery Volley / Reinforce Vanguard' : '统帅炮火齐射 [E] / 急援先锋 [R]'],
          ['U / N / V', en ? 'Quick Upgrade [U] · Early Wave [N] · Siege Tactic [V]' : '快捷升阶 [U] · 提前迎战 [N] · 史实秘计/姿态 [V]'],
          ['F / Tab / Esc', en ? 'Speed 1x-3x [F] · Live DPS [Tab] · Cancel/Menu [Esc]' : '切倍速 [F] · 实时DPS战报 [Tab] · 取消/菜单 [Esc]']
        ]
      },
      {
        title: en ? '🗺 Camera, Cards & RTS Army Control' : '🗺 视野镜头、卡槽与全模式 RTS 军令',
        items: [
          ['WASD / ↑↓←→', en ? 'Smooth 2D Battlefield Camera Pan' : '平滑移动 2D 河山战场视角（亦支持右键拖拽）'],
          ['Wheel / + - 0 M', en ? 'Cursor Zoom · Reset 100% [0] · Grand Overview [M]' : '滚轮缩放 · 恢复100% [0] · 一键全景沙盘 [M]'],
          ['1~9 / Q', en ? 'Select Deck Card [1-9] · Cycle Build/Hero/Raid Tab [Q]' : '快选建筑/名将/奇袭卡槽 [1~9] · 切页签 [Q]'],
          ['Ctrl+A', en ? 'Select All Field Army (Heroes + Soldiers)' : '全选场上全部野战大军（名将 + 士兵）'],
          ['Alt+1~5', en ? 'Select Class: 1 Cav · 2 Inf · 3 Rng · 4 Heroes · 5 Kites' : '分兵全选：1骑 · 2步 · 3弓 · 4名将 · 5天工火鸢'],
          ['F1~F3 / Shift+F1~F3', en ? 'Recall / Assign Mixed Squad Control Groups 1-3' : '召唤 / 编入混合野战编队 1~3（亦支持 Ctrl+1~3）'],
          ['F4~F6 / P', en ? 'Custom Troop Hotkeys [F4-F6] · Cycle Formation [P]' : '自定义兵种热键 [F4~F6] · 循环切换古阵 [P]'],
          ['Shift+A / G / X / Shift+D', en ? 'Attack-Move · Hold [G] · Assault [X] · Defend Base [Shift+D]' : '进军强攻 [Shift+A] · 固守 [G] · 攻敌 [X] · 回防 [Shift+D]'],
          ['C / I / B / H / J / K', en ? 'Scout [C] · Spy [I] · Hound [B] · Heal/Home [H] · Front [J] · Enemy [K]' : '斥候 [C] · 密探 [I] · 军犬 [B] · 急治/回城 [H] · 前线 [J] · 敌营 [K]']
        ]
      }
    ];
    this.elCodexBody.innerHTML = hkGroups
      .map(
        (grp) => `
      <div class="codex-sec">
        <h3>${grp.title}</h3>
        <div class="codex-hk-list">
          ${grp.items
            .map(
              ([k, desc]) => `
            <div class="codex-hk-row">
              <kbd class="codex-kbd">${k}</kbd>
              <span class="codex-hk-desc">${desc}</span>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `
      )
      .join('');
  }

  syncModals(): void {
    if (this.isTitleVisible()) {
      this.elModalStrat.classList.add('hidden');
      this.elModalResult.classList.add('hidden');
      this.elModalMandateBriefing.classList.add('hidden');
      return;
    }

    this.syncOpeningCharterModal();

    if (this.game.awaitingStratagem && this.game.stratagemChoices.length > 0) {
      const en = getLocale() === 'en-US';
      this.elStratTitle.textContent = t('stratagem.title');
      this.elStratDesc.textContent = en
        ? 'Wave cleared! Pick 1 tactical stratagem to empower your formation & combos:'
        : '击退本波敌军！择一奇谋强化本局阵线与组合技：';
      this.elStratChoices.innerHTML = '';
      for (const s of this.game.stratagemChoices) {
        const st = getStratagemText(s.id);
        const card = document.createElement('button');
        card.className = 'strat-card';
        card.innerHTML = `
          <div class="strat-title">${st.name}</div>
          <span class="strat-tag">${st.tag}</span>
          <div class="strat-desc">${st.desc}</div>
        `;
        card.addEventListener('click', () => {
          sound.unlock();
          this.game.pickStratagem(s.id);
        });
        this.elStratChoices.appendChild(card);
      }
      const canReroll = this.game.canRerollStratagems();
      this.elBtnStratReroll.disabled = !canReroll;
      this.elBtnStratReroll.textContent = canReroll
        ? en
          ? '🎲 Free Reroll (1x)'
          : '🎲 换一批 (免费1次)'
        : en
        ? `🎲 ${t('stratagem.rerollUsed')}`
        : `🎲 ${t('stratagem.rerollUsed')}`;
      this.elModalStrat.classList.remove('hidden');
    } else {
      this.elModalStrat.classList.add('hidden');
    }

    if (this.game.outcome !== 'playing') {
      const won = this.game.outcome === 'won';
      const inPvp = isPvpMode(this.game.pvpMode);
      const isSiege = this.game.gameMode === 'siege';
      const isDev = this.game.gameMode === 'development';
      const isTrial = this.game.gameMode === 'trial';
      const isEndless = Boolean(this.game.campaign.isEndless);
      const siegeSc = isSiege ? getSiegeScenario(this.game.siegeScenarioId) : null;
      const showStars = won && !isEndless && (!inPvp || isSiege);
      this.elResultStars.textContent = showStars
        ? '★'.repeat(this.game.lastStars) + '☆'.repeat(3 - this.game.lastStars)
        : '';
      this.elResultStars.classList.toggle('hidden', !showStars);

      if (this.game.isNewRecord) {
        this.elResultRecordBadge.classList.remove('hidden');
        this.elResultRecordBadge.textContent = isTrial
          ? `🏆 刷新无双试炼最快纪录！⏱ ${formatMinSec(this.game.trialElapsedSec)}`
          : isEndless
          ? `🏆 刷新无尽守关最高纪录！第 ${this.game.endlessWaveNum} 波`
          : '🏆 打破历史纪录！';
      } else {
        this.elResultRecordBadge.classList.add('hidden');
      }

      this.elResultTitle.textContent =
        isSiege && siegeSc
          ? won
            ? this.game.siegeRole === 'defender'
              ? `🏯 【${siegeSc.cityBadge}】守城大捷！`
              : `🔥 【${siegeSc.cityBadge}】攻城拔寨大捷！`
            : this.game.siegeRole === 'defender'
            ? `🏯 【${siegeSc.cityBadge}】城破惜败`
            : `🔥 【${siegeSc.cityBadge}】攻城未克`
          : isDev
          ? won
            ? '🌾 发展征伐大获全胜！'
            : '🌾 发展征伐惜败'
          : isTrial
          ? won
            ? '🔥 神兵无双试炼通关！'
            : '🔥 无双试炼惜败'
          : inPvp
          ? won
            ? '1v1 对决大获全胜！'
            : '1v1 对决惜败'
          : isEndless
          ? `无尽烽火 · 止步第 ${this.game.endlessWaveNum} 波`
          : won
          ? '大获全胜！'
          : '主城失守';
      this.elResultDesc.textContent =
        isSiege && siegeSc
          ? this.game.pvpOutcomeReason || `${siegeSc.yearLabel} · ${siegeSc.quote}`
          : inPvp
          ? this.game.pvpOutcomeReason ||
            (won
              ? `历时 ${Math.round(this.game.getElapsedSec())} 秒压制对手，累计奇袭 ${this.game.raidsSent} 次！`
              : `历时 ${Math.round(this.game.getElapsedSec())} 秒防线被破，调整发育与固守节奏再战！`)
          : isTrial
          ? won
            ? `用时 ${formatMinSec(this.game.trialElapsedSec)} 连破四大名将 Boss！已自动结算高阶神兵宝藏！`
            : `虽未通关但已自动清扫全部战利品，前往【⚔ 军库神兵】强化名将后再战！`
          : isEndless
          ? `成功坚守至第 ${this.game.endlessWaveNum} 波（历史最高纪录：第 ${saveStore.getBestEndlessWave()} 波），历时 ${Math.round(this.game.getElapsedSec())} 秒！`
          : won
          ? `成功平定【${this.game.campaign.name}】，耗时 ${Math.round(this.game.getElapsedSec())} 秒，获得 ${this.game.lastStars} 星评价！`
          : `防线已被击溃，建议前置拒马与张飞阻挡敌骑、利用河山地形克制并引爆元素反应！`;
      const bestTrialRec = saveStore.getBestTrialTimeSec();
      this.elResultStats.innerHTML =
        isSiege && siegeSc
          ? `
        <span>史实战役：<b>${siegeSc.shortName}</b></span>
        <span>扮演阵营：<b>${this.game.siegeRole === 'defender' ? '🛡 守城方' : '🔥 攻城方'}</b></span>
        <span>${
          siegeSc.hasSuspicionWin && this.game.siegeRole === 'defender'
            ? `司马懿疑虑：<b>${Math.round(this.game.siegeSuspicion)}%</b>`
            : this.game.siegeRole === 'defender'
            ? `城防加固：<b>Lv.${this.game.siegeFortifyLevel}/3</b>`
            : `剩余时限：<b>${formatMinSec(this.game.siegeTimeRemaining)}</b>`
        }</span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
      `
          : isDev
        ? (() => {
            const devInfo = this.game.getActiveDevMapInfo();
            const en = getLocale() === 'en-US';
            const mapChip = devInfo
              ? `<span>${en ? 'War Map' : '古战图'}：<b>🗺 ${en ? devInfo.nameEn : devInfo.nameZh} #${devInfo.seedCode}</b></span>`
              : '';
            return `
        ${mapChip}
        <span>发展阶段：<b>阶段 ${this.game.developmentEra}/3</b></span>
        <span>开垦沃土：<b>${this.game.reclaimedCount} 块</b></span>
        <span>派兵奇袭：<b>${this.game.raidsSent}</b></span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
      `;
          })()
        : isTrial
        ? `
        <span>试炼计时：<b>⏱ ${formatMinSec(this.game.trialElapsedSec)}</b></span>
        <span>历史最快：<b>${bestTrialRec !== null ? `⏱ ${formatMinSec(bestTrialRec)}` : '--:--'}</b></span>
        <span>斩将 Boss：<b>${this.game.bossesKilled}/${this.game.trialBossesTotal}</b></span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
      `
        : inPvp
        ? `
        <span>派兵奇袭：<b>${this.game.raidsSent}</b></span>
        <span>奇袭产粮：<b>+${this.game.raidIncomeGrain.toFixed(1)}/s</b></span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
        <span>对手残血：<b>${Math.round(this.game.rivalState.citadelHp)}</b></span>
      `
        : isEndless
        ? `
        <span>抵达波次：<b>第 ${this.game.endlessWaveNum} 波</b></span>
        <span>最高纪录：<b>第 ${saveStore.getBestEndlessWave()} 波</b></span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
        <span>元素反应：<b>${this.game.totalReactions}</b></span>
      `
        : `
        <span>歼敌：<b>${this.game.totalKills}</b></span>
        <span>斩将 Boss：<b>${this.game.bossesKilled}</b></span>
        <span>元素反应：<b>${this.game.totalReactions}</b></span>
        <span>合体技：<b>${this.game.totalCombosUsed}</b></span>
      `;

      // Post-Battle MVP Hero Showcase Card (👑 本场 MVP 名将)
      const mvp = this.game.getMvpHero();
      if (mvp) {
        const base = import.meta.env.BASE_URL || './';
        this.elResultMvp.classList.remove('hidden');
        this.elResultMvp.innerHTML = `
          <img class="result-mvp-avatar" src="${base}assets/portraits/${mvp.defId}.png" alt="${mvp.name}" />
          <div class="result-mvp-body">
            <div class="result-mvp-head">
              <span class="result-mvp-tag">👑 本场 MVP 名将</span>
              <strong class="result-mvp-name">${mvp.name} · ${mvp.title}</strong>
            </div>
            <div class="result-mvp-metrics">
              <span>⚔ 累计输出 <b>${mvp.damageDealt.toLocaleString()}</b></span>
              <span>💀 亲手斩敌 <b>${mvp.kills}</b></span>
            </div>
          </div>
        `;
      } else {
        this.elResultMvp.classList.add('hidden');
      }

      // Auto-Loot Settlement Panel (🏆 战利品自动结算)
      const loot = this.game.lastBattleLoot;
      if (loot) {
        this.elResultLoot.classList.remove('hidden');
        const sweptHtml =
          loot.sweptOrbs > 0 || loot.sweptCrates > 0 || loot.sweptBonusCoins > 0
            ? `<span class="loot-chip">📦 自动清扫 (${loot.sweptOrbs}粮包/${loot.sweptCrates}宝箱) <b>+${loot.sweptBonusCoins}铜钱</b></span>`
            : '';
        const gearHtml = loot.droppedGear
          ? `<div class="loot-gear-drop ${loot.droppedGear.rarity}">
              ${
                loot.droppedGearDuplicate
                  ? `🔨 掉落已有藏品 ${loot.droppedGear.icon} <b>【${loot.droppedGear.name}】</b> → 自动折算 <b>+${loot.duplicateBonusCoins} 铜钱</b>！`
                  : `✨ 战利品掉落神兵 ${loot.droppedGear.icon} <b>【${loot.droppedGear.name}】</b>（${GEAR_RARITY_META[loot.droppedGear.rarity].label}）· ${formatGearStats(loot.droppedGear).join(' / ')}`
              }
            </div>`
          : '';
        this.elResultLoot.innerHTML = `
          <div class="loot-head">
            <span>🏆 战利品自动结算</span>
            <span>军库余额：💰 ${loot.totalCoinsAfter} · 🔩 ${loot.totalRefinedIronAfter}</span>
          </div>
          <div class="loot-row">
            <span class="loot-chip">💰 铜钱 <b>+${loot.coinsEarned}</b></span>
            <span class="loot-chip">🔩 精铁 <b>+${loot.refinedIronEarned}</b></span>
            ${sweptHtml}
          </div>
          ${gearHtml}
        `;
      } else {
        this.elResultLoot.classList.add('hidden');
      }

      // v3.8.0 Star-Achievement Breakdown & One-Time Post-Chibi Recommendation
      const enRes = getLocale() === 'en-US';
      const isMainStory =
        !inPvp && !isTrial && !isEndless && !isSiege && !isDev && this.game.campaign.victoryRule !== 'sandbox';
      const bd = isMainStory ? this.game.getStarBreakdown() : null;
      if (bd && won) {
        const hpPct = Math.round(bd.citadelHpRatio * 100);
        const bossName = enRes ? bd.stageBossNameEn : bd.stageBossNameZh;
        const capReason = enRes ? bd.capReasonEn : bd.capReasonZh;
        this.elResultStarBreakdown.classList.remove('hidden');
        this.elResultStarBreakdown.innerHTML = `
          <div class="rsb-row">
            <span class="rsb-check ${bd.citadelOk80 ? 'ok' : 'miss'}">${bd.citadelOk80 ? '✓' : '✗'} ${enRes ? `Citadel ≥ 80% (${hpPct}%)` : `我城耐久 ≥ 80% (${hpPct}%)`}</span>
            ${
              bd.hasStageBoss
                ? `<span class="rsb-check ${bd.stageBossSlain ? 'ok' : 'miss'}">${bd.stageBossSlain ? '✓' : '✗'} ${enRes ? `Slay ${bossName}` : `斩杀主将【${bossName}】`}</span>`
                : ''
            }
            <span class="rsb-ach-tag">⚡ ${enRes ? 'Combos' : '合体'} ${bd.combosTriggered} · 🔥 ${enRes ? 'React' : '元素'} ${bd.elementalReactions}</span>
          </div>
          ${capReason ? `<div class="rsb-cap-note">⚠ ${capReason}</div>` : ''}
        `;
      } else {
        this.elResultStarBreakdown.classList.add('hidden');
      }

      if (isMainStory && won && saveStore.shouldShowPostCampaignReco()) {
        saveStore.markPostCampaignRecoShown();
        this.elResultPostChibiReco.classList.remove('hidden');
        this.elResultPostChibiReco.innerHTML = `
          <div class="reco-card-head">
            <b>👑 ${enRes ? 'Main Campaign Mastered! Next Recommended Mode' : '主线大捷！为您推荐进阶新玩法'}</b>
          </div>
          <p class="reco-card-desc">${
            enRes
              ? 'Grand Conquest: 16×28 sea-bound continent, destructible bridges, Sky-Kites & 3-faction Diplomacy (≥10 min strategic arc)!'
              : '【发展争霸】：16×28 环海大舆图、断桥修桥、天工火鸢与三方天命外交，体验 ≥10 分钟完整大战略博弈！'
          }</p>
          <div class="reco-card-actions">
            <button id="btn-reco-enter-dev" type="button" class="btn-gold">${enRes ? '👑 Try Grand Conquest' : '👑 体验发展争霸'}</button>
            <button id="btn-reco-enter-siege" type="button" class="reco-link-btn">${enRes ? 'or Historical Siege →' : '或体验 ⚔ 名城攻防 →'}</button>
          </div>
        `;
        this.elResultPostChibiReco.querySelector('#btn-reco-enter-dev')?.addEventListener('click', () => {
          this.elModalResult.classList.add('hidden');
          this.openMultiplayerModal('ai', 'development');
        });
        this.elResultPostChibiReco.querySelector('#btn-reco-enter-siege')?.addEventListener('click', () => {
          this.elModalResult.classList.add('hidden');
          this.enterSiegeBattle(this.siegeScenarioId, {
            rival: 'ai',
            role: this.siegeRole,
            difficulty: this.mpDifficulty
          });
        });
      } else {
        this.elResultPostChibiReco.classList.add('hidden');
      }

      const nextEgId =
        won && this.game.activeEndgameChallengeId ? this.game.getNextEndgameChallengeId() : null;
      const nextStoryId =
        won && !this.game.activeEndgameChallengeId ? this.game.getNextStoryCampaignId() : null;
      const hasNext = Boolean(nextEgId) || (isMainStory && won && Boolean(nextStoryId));
      this.elBtnNextCamp.classList.toggle('hidden', !hasNext);
      if (nextEgId) {
        this.elBtnNextCamp.textContent = t('endgame.nextBtn');
      } else if (hasNext) {
        this.elBtnNextCamp.textContent = enRes ? '⚔ Next Stage (Same Gear)' : '⚔ 同构筑再开下一关';
      }

      const retryBtn = document.getElementById('btn-retry') as HTMLButtonElement;
      const armoryResBtn = document.getElementById('btn-result-armory') as HTMLButtonElement;
      const openCampResBtn = document.getElementById('btn-open-campaigns') as HTMLButtonElement;
      if (isTrial) {
        retryBtn.textContent = enRes ? '⚡ Retry Speedrun' : '⚡ 再刷最快';
        armoryResBtn.textContent = enRes ? '⚒ Armory' : '⚒ 前往军库';
        openCampResBtn.classList.add('hidden');
      } else if (isMainStory) {
        retryBtn.textContent =
          won && bd && bd.stars < 3
            ? enRes
              ? '🔄 Replay for ★★★'
              : '🔄 重打补三星'
            : enRes
            ? '🔄 Replay Stage'
            : '🔄 重打本关';
        armoryResBtn.textContent = enRes ? '⚔ Armory' : '⚔ 神兵宝库';
        openCampResBtn.classList.remove('hidden');
      } else {
        retryBtn.textContent = enRes ? '🔄 Play Again' : '🔄 再战一回';
        armoryResBtn.textContent = enRes ? '⚔ Armory' : '⚔ 神兵宝库';
        openCampResBtn.classList.remove('hidden');
      }

      this.elBtnResultRerollMap.classList.toggle('hidden', !(isDev && this.game.pvpMode === 'pvp_ai'));
      this.elModalResult.classList.remove('hidden');
      this.syncTutorialBanner();
    } else {
      this.elModalResult.classList.add('hidden');
    }
  }

  update(): void {
    // Title Screen Asset Loading Progress
    if (this.isTitleVisible()) {
      const prog = Math.round(assets.getProgress() * 100);
      this.elTitleLoadFill.style.width = `${prog}%`;
      if (prog >= 100) {
        this.elTitleLoadTxt.textContent = '全部写实 2.5D 战场材质与 12 位名将立绘已就绪 ✓';
        this.elTitleLoadWrap.classList.add('done');
      } else {
        this.elTitleLoadTxt.textContent = `正在加载写实战场资源... ${prog}%`;
      }
    }

    // Free Zoom Pill Group (22%..400%), Overview Active State & Radar Zoom Readout
    const zoomPct = Math.round(this.game.cameraZoom * 100);
    const isOverview = this.game.isOverviewZoom();
    if (zoomPct !== this.lastZoomPct || isOverview !== this.lastZoomOverview) {
      this.lastZoomPct = zoomPct;
      this.lastZoomOverview = isOverview;
      this.elZoomPctTxt.textContent = `${zoomPct}%`;
      this.elBtnZoom.classList.toggle('zoomed', Math.abs(zoomPct - 100) >= 2);
      this.elBtnZoomOverview.classList.toggle('active', isOverview);
      this.elRadarZoomTxt.textContent = `${zoomPct}%`;
    }

    // Speed (1x/2x/3x) & Pause button states
    const spdTxt = `${this.game.timeScale}x`;
    if (this.elBtnSpeed.textContent !== spdTxt) {
      this.elBtnSpeed.textContent = spdTxt;
      this.elBtnSpeed.classList.toggle('active', this.game.timeScale > 1);
    }
    const pauseTxt = this.game.paused ? '▶' : '⏸';
    if (this.elBtnPause.textContent !== pauseTxt) {
      this.elBtnPause.textContent = pauseTxt;
      this.elBtnPause.classList.toggle('active', this.game.paused);
    }

    // Top resource, coins, artisans, magnet auto-collect & live income rates (dirty-checked to eliminate 60Hz DOM churn)
    const grainTxt = String(Math.floor(this.game.grain));
    if (this.elGrain.textContent !== grainTxt) this.elGrain.textContent = grainTxt;
    const ironTxt = String(Math.floor(this.game.iron));
    if (this.elIron.textContent !== ironTxt) this.elIron.textContent = ironTxt;
    const coinsTxt = String(this.game.getAvailableCoins());
    if (this.elCoins.textContent !== coinsTxt) this.elCoins.textContent = coinsTxt;

    const idleArt = this.game.getIdleArtisanCount();
    const maxArt = this.game.maxArtisans;
    const hireInfo = this.game.getArtisanHireInfo();
    const reqBarracks = this.game.isBarracksRequiredForEngineers();
    const hasBarracks = this.game.hasPlayerBarracks();
    const enArt = getLocale() === 'en-US';
    const artKey = `${idleArt}/${maxArt}|${reqBarracks ? 1 : 0}|${hasBarracks ? 1 : 0}|${hireInfo.canHire ? 1 : 0}|${hireInfo.affordable ? 1 : 0}|${hireInfo.grain}|${hireInfo.coins}|${enArt ? 'en' : 'zh'}`;
    if (artKey !== this.lastArtisanKey) {
      this.lastArtisanKey = artKey;
      const lockedByBarracks = reqBarracks && !hasBarracks;
      this.elBtnArtisans.classList.toggle('needs-barracks', lockedByBarracks);
      if (lockedByBarracks) {
        this.elArtisans.innerHTML = enArt
          ? '<span class="art-req-full">Need Barracks</span><span class="art-req-short">Barracks</span>'
          : '<span class="art-req-full">需行军兵营</span><span class="art-req-short">需兵营</span>';
        this.elArtisanHire.textContent = '🔒';
        this.elBtnArtisans.classList.add('busy');
        this.elBtnArtisans.classList.remove('can-hire');
        this.elBtnArtisans.title = t('barracks.needForUpgrade');
      } else if (reqBarracks) {
        this.elArtisans.innerHTML = `<span class="art-eng-lbl">${enArt ? 'Eng ' : '工程兵 '}</span>${idleArt}/${maxArt}`;
        this.elArtisanHire.textContent = hireInfo.canHire ? (enArt ? '+Eng' : '+工程兵') : (enArt ? 'MAX' : '满');
        this.elBtnArtisans.classList.toggle('busy', idleArt === 0);
        this.elBtnArtisans.classList.toggle('can-hire', hireInfo.affordable);
        this.elBtnArtisans.title = hireInfo.canHire
          ? `工程士兵队列：${idleArt} 空闲 / 共 ${maxArt} 名 · 点击从行军兵营招募第 ${hireInfo.nextCount} 名工程士兵（${hireInfo.grain}粮 / ${hireInfo.coins}钱）`
          : `工程士兵队列：${idleArt} 空闲 / 共 ${maxArt} 名（已满编 5/5）`;
      } else {
        this.elArtisans.textContent = `${idleArt}/${maxArt}`;
        this.elArtisanHire.textContent = hireInfo.canHire ? '+雇' : '满';
        this.elBtnArtisans.classList.toggle('busy', idleArt === 0);
        this.elBtnArtisans.classList.toggle('can-hire', hireInfo.affordable);
        this.elBtnArtisans.title = hireInfo.canHire
          ? `工匠队列：${idleArt} 空闲 / 共 ${maxArt} 名 · 点击招募第 ${hireInfo.nextCount} 名工匠（${hireInfo.grain}粮 / ${hireInfo.coins}钱）`
          : `工匠队列：${idleArt} 空闲 / 共 ${maxArt} 名（已满编 5/5）`;
      }
    }
    this.elBtnAutoCollect.classList.toggle('active', this.game.autoCollect);

    const rates = this.game.getIncomeRates();
    const rateKey = `${rates.grainPerSec}|${rates.ironPerSec}`;
    if (rateKey !== this.lastRatesKey) {
      this.lastRatesKey = rateKey;
      this.elGrainRate.textContent = `+${rates.grainPerSec}/s`;
      this.elIronRate.textContent = `+${rates.ironPerSec}/s`;
    }

    const techCost = this.game.getTechUpgradeCost();
    const techLbl = `T${this.game.techLevel}`;
    if (this.elTechLabel.textContent !== techLbl) this.elTechLabel.textContent = techLbl;
    if (techCost) {
      const tcTxt = `↑T${techCost.next} ${techCost.grain}/${techCost.iron}`;
      if (this.elTechCost.textContent !== tcTxt) {
        this.elTechCost.textContent = tcTxt;
        this.elBtnTech.title = `升级主营至 T${techCost.next}：消耗 ${techCost.grain} 粮草 / ${techCost.iron} 铁矿，解锁高阶建筑（3/4阶）与名将并增加主城耐久 +300`;
      }
      const techDis = this.game.grain < techCost.grain || this.game.iron < techCost.iron;
      if (this.elBtnTech.disabled !== techDis) this.elBtnTech.disabled = techDis;
    } else {
      if (this.elTechCost.textContent !== '满阶') {
        this.elTechCost.textContent = '满阶';
        this.elBtnTech.title = '主营科技已达最高阶 (T3)';
      }
      if (!this.elBtnTech.disabled) this.elBtnTech.disabled = true;
    }

    const enLoc = getLocale() === 'en-US';
    const campLocName = getCampaignText(this.game.campaign.id).name;
    if (this.elCampName.textContent !== campLocName) {
      this.elCampName.textContent = campLocName;
    }
    const remEnemies = this.game.getRemainingWaveEnemies();
    let waveTxt: string;
    if (this.game.gameMode === 'siege') {
      const sc = getSiegeScenario(this.game.siegeScenarioId);
      waveTxt = enLoc
        ? `${localizeRuntimeText(sc.cityBadge)}·${this.game.siegeRole === 'defender' ? 'DEF' : 'ATK'} ${formatMinSec(this.game.siegeTimeRemaining)}`
        : `${sc.cityBadge}·${this.game.siegeRole === 'defender' ? '守' : '攻'} ${formatMinSec(this.game.siegeTimeRemaining)}`;
    } else if (isPvpMode(this.game.pvpMode)) {
      waveTxt = enLoc
        ? `W${this.game.pvpWaveNumber}·Raids ${this.game.raidsSent}`
        : `第${this.game.pvpWaveNumber}波·袭${this.game.raidsSent}`;
    } else if (this.game.campaign.isEndless) {
      waveTxt = enLoc
        ? `Endless W${this.game.endlessWaveNum}·${remEnemies}`
        : `无尽${this.game.endlessWaveNum}波·剩${remEnemies}`;
    } else {
      waveTxt = enLoc
        ? `W${this.game.currentWaveIdx + 1}/${this.game.campaign.waves.length}·${remEnemies}`
        : `${this.game.currentWaveIdx + 1}/${this.game.campaign.waves.length}波·剩${remEnemies}`;
    }
    if (this.elWave.textContent !== waveTxt) this.elWave.textContent = waveTxt;

    const ownPctStr = `${Math.max(0, Math.round((this.game.ownHp / this.game.ownMaxHp) * 1000) / 10)}%`;
    if (this.elOwnBar.style.width !== ownPctStr) this.elOwnBar.style.width = ownPctStr;
    const ownTxt = String(Math.round(this.game.ownHp));
    if (this.elOwnTxt.textContent !== ownTxt) this.elOwnTxt.textContent = ownTxt;
    const enemyPctStr = `${Math.max(0, Math.round((this.game.enemyFortressHp / this.game.enemyFortressMaxHp) * 1000) / 10)}%`;
    if (this.elEnemyBar.style.width !== enemyPctStr) this.elEnemyBar.style.width = enemyPctStr;
    const enemyTxt = String(Math.round(this.game.enemyFortressHp));
    if (this.elEnemyTxt.textContent !== enemyTxt) this.elEnemyTxt.textContent = enemyTxt;

    // Trial Mode Speedrun Timer Pill (⏱ MM:SS · Boss X/4)
    const showTrialTimer = !this.isTitleVisible() && this.game.gameMode === 'trial';
    const trialSecInt = Math.floor(this.game.trialElapsedSec);
    const trialKey = showTrialTimer ? `${trialSecInt}|${this.game.bossesKilled}|${enLoc ? 'en' : 'zh'}` : 'hidden';
    if (trialKey !== this.lastTrialKey) {
      this.lastTrialKey = trialKey;
      this.elTrialTimerPill.classList.toggle('hidden', !showTrialTimer);
      if (showTrialTimer) {
        const bestSec = saveStore.getBestTrialTimeSec();
        const bestSuffix =
          bestSec !== null
            ? enLoc
              ? ` · Best ${formatMinSec(bestSec)}`
              : ` · 最佳 ${formatMinSec(bestSec)}`
            : '';
        this.elTrialTimerPill.textContent = `⏱ ${formatMinSec(trialSecInt)} · Boss ${this.game.bossesKilled}/${this.game.trialBossesTotal}${bestSuffix}`;
      }
    }

    // Call Wave Early + Next Wave Preview Strip
    const early = this.game.canCallWaveEarly();
    const showEarly = !this.isTitleVisible() && early.ok;
    const preview = showEarly ? this.game.getNextWavePreview() : null;
    const earlyKey = showEarly
      ? `1|${early.bonusGrain}|${early.bonusCoins}|${preview?.waveNum ?? 0}|${preview?.summary ?? ''}|${enLoc ? 'en' : 'zh'}`
      : '0';
    if (earlyKey !== this.lastEarlyKey) {
      this.lastEarlyKey = earlyKey;
      this.elBtnEarlyWave.classList.toggle('hidden', !showEarly);
      if (showEarly) {
        this.elBtnEarlyWave.textContent = enLoc
          ? `⚡ Call Wave (+${early.bonusGrain}G/+${early.bonusCoins}C) [N]`
          : `⚡ 提前迎战 (+${early.bonusGrain}粮/+${early.bonusCoins}钱) [N]`;
      }
      if (showEarly && preview) {
        this.elWavePreviewPill.classList.remove('hidden');
        this.elWavePreviewPill.classList.toggle('has-boss', preview.hasBoss);
        this.elWavePreviewHead.textContent = enLoc
          ? `🔭 Wave ${preview.waveNum}: ${localizeRuntimeText(preview.summary)}`
          : `🔭 第${preview.waveNum}波：${preview.summary}`;
        this.elWavePreviewTip.textContent = `💡 ${localizeRuntimeText(preview.tip)}`;
      } else {
        this.elWavePreviewPill.classList.add('hidden');
      }
    }

    // Smart Auto-Upgrade Best Building Button (⬆ 快捷升阶 [U])
    const upCand = !this.isTitleVisible() ? this.game.getBestAutoUpgradeCandidate() : null;
    const autoUpKey = upCand
      ? `${upCand.building.uid}:${upCand.building.level}:${enLoc ? 'en' : 'zh'}`
      : `none:${enLoc ? 'en' : 'zh'}`;
    if (autoUpKey !== this.lastAutoUpKey) {
      this.lastAutoUpKey = autoUpKey;
      if (upCand) {
        const bt = getBuildingText(upCand.building.defId);
        this.elBtnAutoUpgrade.disabled = false;
        this.elBtnAutoUpgrade.classList.add('ready');
        this.elBtnAutoUpgrade.textContent = enLoc
          ? `⬆ Upgrade ${bt.name}→Lv.${upCand.building.level + 1} [U]`
          : `⬆ 升阶 ${bt.name}→Lv.${upCand.building.level + 1} [U]`;
      } else {
        this.elBtnAutoUpgrade.disabled = true;
        this.elBtnAutoUpgrade.classList.remove('ready');
        this.elBtnAutoUpgrade.textContent = enLoc ? '⬆ Quick Upgrade [U]' : '⬆ 快捷升阶 [U]';
      }
    }

    // PvP Exact Lane Selector Active State & 2D RTS Fog Discovery Raid Lock Notice
    const showRaidBar = isPvpMode(this.game.pvpMode) && this.activeTab === 'raids';
    const isRts2D = this.game.isRts2DMap();
    const raidFogLocked = showRaidBar && isRts2D && !this.game.enemyBaseDiscovered;
    const raidLaneKey = showRaidBar
      ? `${this.game.pvpRaidLane}|${raidFogLocked ? 1 : 0}|${enLoc ? 'en' : 'zh'}`
      : 'hidden';
    if (raidLaneKey !== this.lastRaidLaneKey) {
      this.lastRaidLaneKey = raidLaneKey;
      this.elPvpRaidBar.classList.toggle('hidden', !showRaidBar);
      this.elRaidFogLockBanner.classList.toggle('hidden', !raidFogLocked);
      if (raidFogLocked) {
        this.elRaidFogLockBanner.textContent = enLoc
          ? '🧭 Enemy base hidden in fog — scout or march to discover it and unlock Raids!'
          : '🧭 尚未探明敌营方位 · 请先派斥候/密探或率军探索迷雾，发现敌营后解锁奇袭派兵！';
      }
      if (showRaidBar) {
        this.elRaidLaneBtns.querySelectorAll<HTMLButtonElement>('.raid-lane-btn').forEach((btn) => {
          btn.classList.toggle('active', Number(btn.dataset.lane) === this.game.pvpRaidLane);
        });
      }
    }

    const streak = this.game.reactionStreak;
    if (streak >= 2 && !this.isTitleVisible()) {
      this.elStreakBadge.classList.remove('hidden');
      if (streak !== this.lastStreakShown) {
        this.lastStreakShown = streak;
        const bonusPct = getStreakDamageBonusPct(this.game);
        this.elStreakBadge.textContent = enLoc
          ? bonusPct > 0
            ? `🔥 Chain ×${streak} · Elem+${bonusPct}%`
            : `🔥 Chain ×${streak}`
          : bonusPct > 0
          ? `🔥 连携 ×${streak} · 元素+${bonusPct}%`
          : `🔥 连携 ×${streak}`;
        this.elStreakBadge.classList.remove('pop');
        void this.elStreakBadge.offsetWidth;
        this.elStreakBadge.classList.add('pop');
      }
    } else {
      this.lastStreakShown = 0;
      this.elStreakBadge.classList.add('hidden');
    }

    // v4.0 Kill Spree Badge (⚔ N连斩! / ⚔ N Kill Spree!)
    const spree = this.game.killSpreeCount;
    if (spree >= 3 && !this.isTitleVisible()) {
      this.elKillSpreeBadge.classList.remove('hidden');
      if (spree !== this.lastKillSpreeShown) {
        this.lastKillSpreeShown = spree;
        this.elKillSpreeBadge.textContent = enLoc ? `⚔ ${spree} Kill Spree!` : `⚔ ${spree}连斩!`;
        this.elKillSpreeBadge.classList.toggle('tier-5', spree >= 5 && spree < 10);
        this.elKillSpreeBadge.classList.toggle('tier-10', spree >= 10 && spree < 15);
        this.elKillSpreeBadge.classList.toggle('tier-15', spree >= 15);
        this.elKillSpreeBadge.classList.remove('pop');
        void this.elKillSpreeBadge.offsetWidth;
        this.elKillSpreeBadge.classList.add('pop');
      }
    } else if (this.lastKillSpreeShown !== 0 || !this.elKillSpreeBadge.classList.contains('hidden')) {
      this.lastKillSpreeShown = 0;
      this.elKillSpreeBadge.classList.add('hidden');
    }

    // v4.0 3-Second Free Build Undo Floating Pill (Backspace)
    const undoInfo = !this.isTitleVisible() ? this.game.getUndoBuildInfo() : null;
    const undoKey = undoInfo
      ? `${undoInfo.uid}:${undoInfo.remainingSec.toFixed(1)}:${enLoc ? 'en' : 'zh'}`
      : 'none';
    if (undoKey !== this.lastUndoBuildKey) {
      this.lastUndoBuildKey = undoKey;
      if (undoInfo) {
        const secStr = undoInfo.remainingSec.toFixed(1);
        const unitLbl = enLoc ? localizeRuntimeText(undoInfo.label) : undoInfo.label;
        this.elBtnUndoBuild.textContent = enLoc
          ? `↩ Free Undo ${unitLbl} (${secStr}s) [Backspace]`
          : `↩ 免费撤回 ${unitLbl} (${secStr}s) [Backspace]`;
        this.elBtnUndoBuild.classList.remove('hidden');
      } else {
        this.elBtnUndoBuild.classList.add('hidden');
      }
    }

    // Commander Skills (dirty-checked to avoid redundant 60Hz textContent/class writes)
    const artCd = this.game.commanderCooldowns.artillery;
    const artTxt = artCd > 0.05 ? `${Math.ceil(artCd)}s` : enLoc ? 'Ready' : '就绪';
    if (this.elCdArtillery.textContent !== artTxt) this.elCdArtillery.textContent = artTxt;
    this.elBtnArtillery.classList.toggle('cooling', artCd > 0.05);
    this.elBtnArtillery.classList.toggle('armed', this.game.activeCommanderSkill === 'artillery');

    const reinCd = this.game.commanderCooldowns.reinforce;
    const reinTxt = reinCd > 0.05 ? `${Math.ceil(reinCd)}s` : enLoc ? 'Ready' : '就绪';
    if (this.elCdReinforce.textContent !== reinTxt) this.elCdReinforce.textContent = reinTxt;
    this.elBtnReinforce.classList.toggle('cooling', reinCd > 0.05);
    this.elBtnReinforce.classList.toggle('armed', this.game.activeCommanderSkill === 'reinforce');

    // PvP Rival Bar & Emotes
    if (isPvpMode(this.game.pvpMode)) {
      const r = this.game.rivalState;
      this.elRivalName.textContent = r.commanderName;
      this.elRivalMeta.textContent = `T${r.techLevel} · 奇袭${r.raidsSent}`;
      this.elRivalPing.textContent = isOnlinePvpMode(this.game.pvpMode)
        ? this.game.pvpPingMs > 0
          ? `${this.game.pvpPingMs}ms`
          : 'P2P'
        : 'AI';
      const rPct = Math.max(0, Math.min(100, (r.citadelHp / Math.max(1, r.citadelMaxHp)) * 100));
      this.elRivalHpFill.style.width = `${rPct}%`;
      this.elRivalHpTxt.textContent = String(Math.round(r.citadelHp));
    }

    // Mutual Recon Stealth / Alert Pill inside #rival-bar (2D RTS Development Mode only)
    const showRecon = !this.isTitleVisible() && isPvpMode(this.game.pvpMode) && isRts2D;
    this.elSpyIntelCard.classList.toggle('with-recon', showRecon);
    if (!showRecon) {
      if (this.lastReconStatusKey !== 'hidden') {
        this.lastReconStatusKey = 'hidden';
        this.elReconStatusPill.classList.add('hidden');
      }
    } else {
      const st = this.game.getMutualReconStatus();
      const graceInt = Math.ceil(st.graceRemainingSec);
      const musterInt = Math.ceil(st.aiMusterCountdownSec);
      const reconKey = `${st.playerBaseStatus}|${graceInt}|${musterInt}|${enLoc ? 'en' : 'zh'}`;
      if (reconKey !== this.lastReconStatusKey) {
        this.lastReconStatusKey = reconKey;
        this.elReconStatusPill.classList.remove('hidden', 'recon-hidden', 'recon-scout', 'recon-mustering', 'recon-discovered');
        if (st.playerBaseStatus === 'discovered') {
          if (musterInt > 0) {
            this.elReconStatusPill.classList.add('recon-mustering');
            this.elReconStatusPill.textContent = t('recon.mustering', { sec: musterInt });
            this.elReconStatusPill.title = enLoc
              ? 'Your citadel was discovered! Enemy troops are mustering for a full assault.'
              : '我方主城坐标已暴露！敌军正在集结兵马准备发起进攻，请速布防！';
          } else {
            this.elReconStatusPill.classList.add('recon-discovered');
            this.elReconStatusPill.textContent = enLoc
              ? `${t('recon.discovered')} · Under Attack`
              : `${t('recon.discovered')} · 敌军来袭`;
            this.elReconStatusPill.title = enLoc
              ? 'Enemy knows your citadel position and is launching raids & assaults.'
              : '敌方已锁定我营坐标，正持续发兵攻打与奇袭！';
          }
        } else if (st.playerBaseStatus === 'scout_spotted') {
          this.elReconStatusPill.classList.add('recon-scout');
          this.elReconStatusPill.textContent = enLoc
            ? `${t('recon.scoutSpotted')} Intercept!`
            : `${t('recon.scoutSpotted')} 快拦截`;
          this.elReconStatusPill.title = enLoc
            ? 'Enemy recon scout entered your vision! Intercept it within 2.4s to stay hidden.'
            : '发现敌方轻骑斥候逼近我营！在 2.4 秒内击杀可赢赏金并保持我营隐蔽！';
        } else {
          this.elReconStatusPill.classList.add('recon-hidden');
          this.elReconStatusPill.textContent =
            graceInt > 0
              ? `${t('recon.gracePeace')} ${graceInt}s`
              : enLoc
              ? `${t('recon.hidden')} · Concealed`
              : `${t('recon.hidden')} · 敌未察觉`;
          this.elReconStatusPill.title = t('recon.hiddenTip');
        }
      }
    }

    // Live Now-Playing Track Badge sync (Audio Settings tab, Pause Modal & Title Audio tooltip)
    const bgmMeta = sound.getBgmMetadata();
    const bgmKey = `${bgmMeta.theme}|${bgmMeta.label}|${bgmMeta.bpm}|${bgmMeta.overdrive ? 1 : 0}|${enLoc ? 'en' : 'zh'}`;
    if (bgmKey !== this.lastBgmLabelKey) {
      this.lastBgmLabelKey = bgmKey;
      const odTxt = bgmMeta.overdrive ? (enLoc ? ' · 🔥Overdrive' : ' · 🔥危机加速') : '';
      this.elSettingsNowPlaying.textContent = enLoc
        ? `🎵 Now Playing: ${bgmMeta.label} · ${bgmMeta.bpm} BPM${odTxt}`
        : `🎵 当前曲目：${bgmMeta.label} · ${bgmMeta.bpm} BPM${odTxt}`;
      this.elPauseBgmName.textContent = bgmMeta.label;
      this.elOptBgm.title = enLoc ? `Now Playing: ${bgmMeta.label}` : `当前配乐：${bgmMeta.label}`;
      this.elTitleAudio.title = enLoc
        ? `Toggle Audio · Now Playing: ${bgmMeta.label}`
        : `开启或静音古风配乐与音效 · 当前曲目：${bgmMeta.label}`;
    }

    // Capture-the-Sovereign (👑 主公) & Symmetric Counter-Recon (🛡 截探) Status inside #rival-bar
    const pSov = this.game.playerSovereign;
    const eSov = this.game.enemySovereign;
    const showSovRow = showRecon && Boolean(pSov);
    if (!showSovRow) {
      if (this.lastSovereignKey !== 'hidden') {
        this.lastSovereignKey = 'hidden';
        this.elSovereignStatusRow.classList.add('hidden');
      }
    } else if (pSov) {
      const cr = this.game.getCounterReconSnapshot();
      const pHp = Math.max(0, Math.round(pSov.hp));
      const pHpPct = Math.max(0, Math.min(100, Math.round((pSov.hp / Math.max(1, pSov.maxHp)) * 100)));
      const pName = pSov.name || this.game.getPlayerLordName();
      const pNameChars = Array.from(pName);
      const shortLord = pNameChars.length > 6 ? `${pNameChars.slice(0, 5).join('')}…` : pName;
      const pCapPct =
        pSov.captureProgress > 1
          ? Math.min(100, Math.round(pSov.captureProgress))
          : Math.min(100, Math.round(pSov.captureProgress * 100));
      const pDanger =
        pSov.status === 'capturing' || pSov.status === 'vulnerable' || pSov.underAttackTimer > 0;
      const eDisc = this.game.enemyBaseDiscovered;
      const eTargetReady =
        Boolean(eSov) &&
        eDisc &&
        (eSov!.status === 'vulnerable' || eSov!.status === 'capturing');
      const eCapPct = eSov
        ? eSov.captureProgress > 1
          ? Math.min(100, Math.round(eSov.captureProgress))
          : Math.min(100, Math.round(eSov.captureProgress * 100))
        : 0;
      const sovKey = `${pName}|${pSov.status}|${pHp}|${pCapPct}|${pDanger ? 1 : 0}|${eTargetReady ? eSov!.status : 'ok'}|${eCapPct}|${cr.playerInterceptKills}|${cr.playerHounds}|${cr.watchtowerCount}|${enLoc ? 'en' : 'zh'}`;
      if (sovKey !== this.lastSovereignKey) {
        this.lastSovereignKey = sovKey;
        this.elSovereignStatusRow.classList.remove('hidden');
        this.elBtnSovereignJump.classList.toggle('danger', pDanger);
        if (pSov.status === 'capturing') {
          this.elBtnSovereignJump.textContent = enLoc
            ? `🚨 ${shortLord} ${pCapPct}%!`
            : `🚨 生擒${pCapPct}%! 护驾`;
          this.elBtnSovereignJump.title = enLoc
            ? `Enemy is capturing Sovereign ${pName}! Click to jump and press Shift+D to rescue!`
            : `敌军正在生擒主公【${pName}】！点击定位并按 Shift+D 全军火速回援护驾！`;
        } else if (pDanger) {
          this.elBtnSovereignJump.textContent = enLoc
            ? `🚨 ${shortLord} Danger!`
            : `🚨 ${shortLord}遇险! 护驾`;
          this.elBtnSovereignJump.title = enLoc
            ? `Sovereign ${pName} (${pHp}/${pSov.maxHp}) is exposed or under attack! Click to jump.`
            : `我方主公【${pName}】（${pHp}/${pSov.maxHp}）已暴露或遇袭！点击定位并按 Shift+D 护驾！`;
        } else {
          this.elBtnSovereignJump.textContent = `👑 ${shortLord} ${pHpPct}%`;
          this.elBtnSovereignJump.title = enLoc
            ? `Sovereign ${pName} (${pHp}/${pSov.maxHp} · ${pHpPct}%) guarded inside citadel · Click to center camera`
            : `我方主公【${pName}】（${pHp}/${pSov.maxHp} · ${pHpPct}%）由大营守卫 · 点击定位镜头 · 可在设置中随时更名`;
        }

        this.elCounterReconPill.classList.toggle('target-ready', eTargetReady);
        if (eTargetReady && eSov) {
          this.elCounterReconPill.textContent =
            eSov.status === 'capturing'
              ? enLoc
                ? `⛓ ${eCapPct}%`
                : `⛓ 擒王 ${eCapPct}%`
              : enLoc
              ? `👑 Capture!`
              : `👑 敌王可擒`;
          this.elCounterReconPill.title = enLoc
            ? `Enemy citadel breached! Send troops to capture ${eSov.name} (${Math.round(eSov.hp)} HP) for instant Victory!`
            : `敌军大营已破！派兵贴近生擒敌方主公【${eSov.name}】（剩余血量 ${Math.round(eSov.hp)}）立即获胜！`;
        } else {
          this.elCounterReconPill.textContent = enLoc
            ? `🛡 Intc ${cr.playerInterceptKills}`
            : `🛡 截探 ${cr.playerInterceptKills}`;
          this.elCounterReconPill.title = enLoc
            ? `Counter-Recon: ${cr.playerInterceptKills} enemy scouts/spies intercepted (+60 coins each) · Active Hounds ${cr.playerHounds}/3 · Lv.2+ Watchtowers ${cr.watchtowerCount}`
            : `对称反侦察战绩：已截杀敌探 ${cr.playerInterceptKills} 名（每次赏 +60 铜钱）· 在岗军犬 ${cr.playerHounds}/3 · 2阶瞭望箭塔 ${cr.watchtowerCount} 座`;
        }
      }
    }

    const em = this.game.activeEmoteBanner ? null : this.game.activeEmotePopup;
    const emKey = em ? `${em.from}|${em.text}` : '';
    if (emKey !== this.lastEmoteKey) {
      this.lastEmoteKey = emKey;
      if (em && !this.isTitleVisible()) {
        this.elEmotePopup.textContent = `${em.from === 'rival' ? `${this.game.rivalState.commanderName}：` : '我方：'}${em.text}`;
        this.elEmotePopup.className = `emote-popup${em.from === 'rival' ? ' from-rival' : ''}`;
      } else {
        this.elEmotePopup.classList.add('hidden');
      }
    }

    // Toast
    if (this.game.toastTimer > 0 && !this.isTitleVisible()) {
      this.elToast.textContent = localizeRuntimeText(this.game.toastText);
      this.elToast.classList.remove('hidden');
    } else {
      this.elToast.classList.add('hidden');
    }

    // 30s Dev/Siege First-Match Guide Banner
    this.updateModeGuideBanner();

    // Combo Energy
    const pct = Math.floor(this.game.comboEnergy);
    this.elComboTxt.textContent = `${pct}%`;
    this.elComboFill.style.width = `${pct}%`;

    this.updateDevelopmentBanner();
    this.updateWorldEventBar();
    this.updateDeployHoldBar();
    this.updateSiegeBanner();
    this.updateBossHudBar();
    this.syncStageTopBarVisibility();
    this.syncOpeningCharterModal();
    this.updateRadarChrome();
    this.updateSpyIntelCard();
    this.updateStrategyPill();
    this.syncTutorialBanner();
    this.updateQuickHeal();
    this.updateQuickSkills();
    this.updateStratagemStrip();
    this.updateDeck();
    this.updateComboSlots();
    this.updateSquadUi();
    this.updateBattleLog();
    this.updateDpsOverlay(false);
    this.updateInspector();
    if (!this.elModalDiplomacy.classList.contains('hidden')) {
      this.renderDiplomacyModal(false);
    }
    this.updateTroopCommandBar();
    this.updatePlacementHintBar();
    this.updateAchievementToast();
  }

  private updateDevelopmentBanner(): void {
    const show = !this.isTitleVisible() && this.game.gameMode === 'development';
    if (!show) {
      if (this.lastDevEraKey !== 'hidden') {
        this.lastDevEraKey = 'hidden';
        this.elDevEraBanner.classList.add('hidden');
      }
      return;
    }
    const info = this.game.getDevelopmentEraInfo();
    const rivalEra = this.game.rivalState.developmentEra ?? 1;
    const remWaste = this.game.getRemainingWastelandCount();
    const showReclaim = info.era === 1 && remWaste > 0;
    const dualBase = this.game.isDualBaseMode();
    const cavChk = dualBase ? this.game.canDeployScout('scout_cavalry') : null;
    const spyChk = dualBase ? this.game.canDeployScout('scout_infantry') : null;
    const houndChk = dualBase ? this.game.canDeployPlayerHound() : null;
    const spyRevealInt = dualBase ? Math.ceil(this.game.spyRevealTimer) : 0;
    const cavCdInt = cavChk ? Math.ceil(cavChk.cooldown) : 0;
    const spyCdInt = spyChk ? Math.ceil(spyChk.cooldown) : 0;
    const houndCdInt = houndChk ? Math.ceil(houndChk.cooldown) : 0;
    const cavOk = cavChk ? cavChk.ok : false;
    const spyOk = spyChk ? spyChk.ok : false;
    const houndOk = houndChk ? houndChk.ok : false;
    const cavReqB = Boolean(cavChk?.requiresBarracks);
    const spyReqB = Boolean(spyChk?.requiresBarracks);
    const houndReqB = Boolean(houndChk?.requiresBarracks);
    const houndCnt = houndChk ? houndChk.activeCount : 0;
    const houndMax = houndChk ? houndChk.maxCount : 3;
    const flyInfo = dualBase ? this.game.getFlyingCapInfo() : null;
    const playerMandate = dualBase ? this.game.getPlayerMandate() : null;
    const allMandates = dualBase ? this.game.getFactionMandates() : [];
    const hasAlliance = allMandates.some((f) => f.factionId !== 'player' && f.relation === 'allied');
    const hasTruce = allMandates.some((f) => f.factionId !== 'player' && f.relation === 'truce');
    const briefing = dualBase ? this.game.getDevVictoryBriefing() : null;
    const lockSecInt = briefing ? Math.max(0, Math.ceil(briefing.remainingLockSec)) : 0;
    const victoryUnlocked = briefing ? briefing.victoryUnlocked : false;
    const devInfo = this.game.getActiveDevMapInfo();
    const en = getLocale() === 'en-US';
    const mapKey = devInfo
      ? `${devInfo.archetype}:${devInfo.seedCode}:${devInfo.playerCorner}:${devInfo.enemyBaseDiscovered ? 1 : 0}:${en ? 'en' : 'zh'}`
      : '';
    const flyKey = flyInfo
      ? `${flyInfo.current}/${flyInfo.maxCap}:${flyInfo.unlocked ? 1 : 0}:${flyInfo.canRecruit ? 1 : 0}`
      : '';
    const mandKey = playerMandate
      ? `${playerMandate.mandate}:${Math.floor(playerMandate.currentValue)}/${playerMandate.targetValue}:${lockSecInt}:${victoryUnlocked ? 1 : 0}:${hasAlliance ? 'A' : hasTruce ? 'T' : 'W'}`
      : '';
    const key = `${info.era}|${info.goalText}|${info.canAdvance}|${rivalEra}|${remWaste}|${dualBase ? 1 : 0}|${spyRevealInt}|${cavCdInt}|${cavOk ? 1 : 0}|${cavReqB ? 1 : 0}|${spyCdInt}|${spyOk ? 1 : 0}|${spyReqB ? 1 : 0}|${houndCdInt}|${houndOk ? 1 : 0}|${houndReqB ? 1 : 0}|${houndCnt}/${houndMax}|${flyKey}|${mandKey}|${mapKey}`;
    if (key === this.lastDevEraKey) return;
    this.lastDevEraKey = key;

    this.elDevEraBanner.classList.remove('hidden');
    this.elDevEraBanner.classList.toggle('era-3', info.era === 3);
    this.elDevEraBadge.textContent = `🌾 ${info.title}`;
    if (devInfo) {
      const compactEn = devInfo.nameEn
        .replace(/\b(Hourglass|Slanted|Serpentine)\s+/g, '')
        .replace('River Archipelago', 'Shoals')
        .replace('River Bend', 'Bend')
        .replace('Twin Passes', 'Passes');
      const enemyHintZh = devInfo.enemyBaseDiscovered && devInfo.rivalCornerZh
        ? `敌营已探明：${devInfo.rivalCornerZh}`
        : '敌营方位未知（探索迷雾寻敌）';
      const enemyHintEn = devInfo.enemyBaseDiscovered && devInfo.rivalCornerEn
        ? `Enemy Base: ${devInfo.rivalCornerEn}`
        : 'Enemy Base Unknown (Scout Fog)';
      this.elDevMapPill.classList.remove('hidden');
      this.elDevMapPill.textContent = en
        ? `🗺 ${compactEn} #${devInfo.seedCode}`
        : `🗺 ${devInfo.nameZh} #${devInfo.seedCode}`;
      this.elDevMapPill.title = en
        ? `${devInfo.nameEn} (#${devInfo.seedCode}) · ${devInfo.gridRows}×${devInfo.gridCols} 2D RTS · Spawn: ${devInfo.playerCornerEn} · ${enemyHintEn} — ${devInfo.subtitleEn}`
        : `${devInfo.nameZh}（图号 #${devInfo.seedCode} · ${devInfo.gridRows}×${devInfo.gridCols} 真2D古战图 · 我营${devInfo.playerCornerZh} · ${enemyHintZh}）— ${devInfo.subtitleZh}`;
    } else {
      this.elDevMapPill.classList.add('hidden');
    }
    this.elDevEraGoal.textContent = info.goalText;
    this.elDevEraRival.classList.remove('hidden');
    this.elDevEraRival.textContent = `对手 E${rivalEra}`;
    this.elBtnDevReclaim.classList.toggle('hidden', !showReclaim);
    if (showReclaim) {
      this.elBtnDevReclaim.textContent = `🌱 一键开荒 (${remWaste})`;
    }
    this.elDevIntelGroup.classList.toggle('hidden', !dualBase);
    if (dualBase && cavChk && spyChk && houndChk) {
      // 1. Scout Cavalry [C]
      if (cavReqB) {
        this.elBtnDevScoutCav.textContent = en ? '🔒Scout [C]' : '🔒🐎斥候 [C]';
        this.elBtnDevScoutCav.classList.add('needs-barracks');
        this.elBtnDevScoutCav.classList.remove('ready', 'cooling');
        this.elBtnDevScoutCav.disabled = false;
        this.elBtnDevScoutCav.title = en
          ? 'Build a Marching Barracks first to train Scout Cavalry (Click for guidance)'
          : '需先建造【行军兵营】方可派遣轻骑斥候（点击查看指引）';
      } else if (cavCdInt > 0) {
        this.elBtnDevScoutCav.textContent = `🐎 备马 ${cavCdInt}s`;
        this.elBtnDevScoutCav.classList.add('cooling');
        this.elBtnDevScoutCav.classList.remove('ready', 'needs-barracks');
        this.elBtnDevScoutCav.disabled = true;
        this.elBtnDevScoutCav.title = `轻骑斥候冷却中（${cavCdInt}s），消耗 ${cavChk.grainCost}粮/${cavChk.ironCost}铁`;
      } else {
        this.elBtnDevScoutCav.textContent = en ? '🐎 Scout [C]' : '🐎 斥候 [C]';
        this.elBtnDevScoutCav.classList.toggle('ready', cavOk);
        this.elBtnDevScoutCav.classList.remove('cooling', 'needs-barracks');
        this.elBtnDevScoutCav.disabled = !cavOk;
        this.elBtnDevScoutCav.title = cavOk
          ? `派遣轻骑斥候高速突进侦察敌营（${cavChk.grainCost}粮/${cavChk.ironCost}铁，快捷键 C）：快马大视野可绕军犬，但易受敌方疑兵假营欺骗！`
          : `${cavChk.reason ?? '资源不足'}（需要 ${cavChk.grainCost}粮/${cavChk.ironCost}铁）`;
      }

      // 2. Scout Infantry [I]
      if (spyReqB) {
        this.elBtnDevSpy.textContent = en ? '🔒Spy [I]' : '🔒🗡密探 [I]';
        this.elBtnDevSpy.classList.add('needs-barracks');
        this.elBtnDevSpy.classList.remove('ready', 'cooling', 'revealing');
        this.elBtnDevSpy.disabled = false;
        this.elBtnDevSpy.title = en
          ? 'Build a Marching Barracks first to deploy Stealth Spy Infantry (Click for guidance)'
          : '需先建造【行军兵营】方可派遣隐身密探步兵（点击查看指引）';
      } else if (spyRevealInt > 0) {
        this.elBtnDevSpy.textContent = `👁 明视 ${spyRevealInt}s`;
        this.elBtnDevSpy.classList.add('revealing');
        this.elBtnDevSpy.classList.remove('ready', 'cooling', 'needs-barracks');
        this.elBtnDevSpy.disabled = !spyOk;
        this.elBtnDevSpy.title = `敌营战争迷雾已破除（剩余 ${spyRevealInt}s）${spyOk ? ' · 可再派密探步兵识疑兵并窃粮瘫痪敌塔' : ''}`;
      } else if (spyCdInt > 0) {
        this.elBtnDevSpy.textContent = `🗡 整备 ${spyCdInt}s`;
        this.elBtnDevSpy.classList.add('cooling');
        this.elBtnDevSpy.classList.remove('ready', 'revealing', 'needs-barracks');
        this.elBtnDevSpy.disabled = true;
        this.elBtnDevSpy.title = `密探步兵冷却中（${spyCdInt}s），消耗 ${spyChk.grainCost}粮/${spyChk.ironCost}铁`;
      } else {
        this.elBtnDevSpy.textContent = en ? '🗡 Spy [I]' : '🗡 密探 [I]';
        this.elBtnDevSpy.classList.toggle('ready', spyOk);
        this.elBtnDevSpy.classList.remove('revealing', 'cooling', 'needs-barracks');
        this.elBtnDevSpy.disabled = !spyOk;
        this.elBtnDevSpy.title = spyOk
          ? `派遣密探步兵潜行渗透敌营（${spyChk.grainCost}粮/${spyChk.ironCost}铁，快捷键 I）：隐身识破疑兵假营、核实真情报并窃粮瘫痪敌塔，但畏惧敌营军犬！`
          : `${spyChk.reason ?? '资源不足'}（需要 ${spyChk.grainCost}粮/${spyChk.ironCost}铁）`;
      }

      // 3. Camp Guard Hound [B]
      if (houndReqB) {
        this.elBtnDevHound.textContent = en ? '🔒Hound [B]' : '🔒🐕军犬 [B]';
        this.elBtnDevHound.classList.add('needs-barracks');
        this.elBtnDevHound.classList.remove('ready', 'cooling', 'full');
        this.elBtnDevHound.disabled = false;
        this.elBtnDevHound.title = en
          ? 'Build a Marching Barracks first to train Camp Guard Hounds (Click for guidance)'
          : '需先建造【行军兵营】方可训练营哨军犬反侦察（点击查看指引）';
      } else if (houndCnt >= houndMax) {
        this.elBtnDevHound.textContent = en ? `🐕 Hound ${houndCnt}/${houndMax}` : `🐕 军犬 ${houndCnt}/${houndMax}`;
        this.elBtnDevHound.classList.add('full');
        this.elBtnDevHound.classList.remove('ready', 'cooling', 'needs-barracks');
        this.elBtnDevHound.disabled = true;
        this.elBtnDevHound.title = `我方营哨军犬已满编（${houndCnt}/${houndMax}），正在巡逻警戒敌方隐身密探！`;
      } else if (houndCdInt > 0) {
        this.elBtnDevHound.textContent = `🐕 整备 ${houndCdInt}s`;
        this.elBtnDevHound.classList.add('cooling');
        this.elBtnDevHound.classList.remove('ready', 'full', 'needs-barracks');
        this.elBtnDevHound.disabled = true;
        this.elBtnDevHound.title = `军犬冷却中（${houndCdInt}s），当前 ${houndCnt}/${houndMax} 只`;
      } else {
        this.elBtnDevHound.textContent = en ? `🐕 Hound ${houndCnt}/${houndMax} [B]` : `🐕 军犬 ${houndCnt}/${houndMax} [B]`;
        this.elBtnDevHound.classList.toggle('ready', houndOk);
        this.elBtnDevHound.classList.remove('cooling', 'full', 'needs-barracks');
        this.elBtnDevHound.disabled = !houndOk;
        this.elBtnDevHound.title = houndOk
          ? `部署我方营哨巡逻军犬（${houndChk.grainCost}粮/${houndChk.ironCost}铁，${houndCnt}/${houndMax}，快捷键 B）：自动嗅探识破并擒获敌方隐身密探，防窃粮！`
          : `${houndChk.reason ?? '资源不足'}（需要 ${houndChk.grainCost}粮/${houndChk.ironCost}铁）`;
      }

      // 4. Ancient Flying War Kite (天工火鸢, cap 3, unlocked by Barracks + Foundry)
      if (flyInfo) {
        if (!flyInfo.unlocked) {
          this.elBtnRecruitSkyKite.textContent = en ? '🔒🦅Kite' : '🔒🦅火鸢';
          this.elBtnRecruitSkyKite.classList.add('needs-barracks');
          this.elBtnRecruitSkyKite.classList.remove('ready', 'full');
          this.elBtnRecruitSkyKite.disabled = false;
          this.elBtnRecruitSkyKite.title = en
            ? 'Build BOTH Marching Barracks and Blacksmith Foundry to unlock Sky-Kites (Click for guidance)'
            : '需先建造【行军兵营】与【铁匠工坊】方可打造天工火鸢（点击查看指引）';
        } else if (flyInfo.current >= flyInfo.maxCap) {
          this.elBtnRecruitSkyKite.textContent = en
            ? `🦅Kite ${flyInfo.current}/${flyInfo.maxCap}`
            : `🦅火鸢 ${flyInfo.current}/${flyInfo.maxCap}`;
          this.elBtnRecruitSkyKite.classList.add('full');
          this.elBtnRecruitSkyKite.classList.remove('ready', 'needs-barracks');
          this.elBtnRecruitSkyKite.disabled = false;
          this.elBtnRecruitSkyKite.title = en
            ? `Sky-Kites at cap (${flyInfo.current}/${flyInfo.maxCap}) · Press Alt+5 to select all flying kites`
            : `天工火鸢已满编（${flyInfo.current}/${flyInfo.maxCap}）· 按 Alt+5 一键全选出击！`;
        } else {
          this.elBtnRecruitSkyKite.textContent = en
            ? `🦅Kite ${flyInfo.current}/${flyInfo.maxCap}`
            : `🦅火鸢 ${flyInfo.current}/${flyInfo.maxCap}`;
          this.elBtnRecruitSkyKite.classList.toggle('ready', flyInfo.canRecruit);
          this.elBtnRecruitSkyKite.classList.remove('full', 'needs-barracks');
          this.elBtnRecruitSkyKite.disabled = false;
          this.elBtnRecruitSkyKite.title = en
            ? `Launch Sky-Kite (${flyInfo.grainCost}G/${flyInfo.ironCost}I, ${flyInfo.current}/${flyInfo.maxCap}, Alt+5): Flies over rivers & cliffs, 1.6x vs bridges/buildings, countered by Watchtowers & Archers`
            : `打造【天工火鸢】（${flyInfo.grainCost}粮/${flyInfo.ironCost}铁，${flyInfo.current}/${flyInfo.maxCap}，Alt+5全选）：无视江河断桥绝壁，炸桥建筑1.6×伤，畏箭塔与远程弓将防空！`;
        }
      }
    }

    // Compact Mandate + 10:00 Chronometer + Diplomacy Chip inside #dev-era-banner (0 extra floating bars!)
    const showDiploBtn = dualBase && Boolean(playerMandate);
    this.elBtnOpenDiplomacy.classList.toggle('hidden', !showDiploBtn);
    if (showDiploBtn && playerMandate && briefing) {
      const mDef = MANDATE_DEFS[playerMandate.mandate];
      const curVal = Math.floor(playerMandate.currentValue);
      const timerTxt = victoryUnlocked
        ? en
          ? '✅Open'
          : '✅决胜'
        : `⏳${formatMinSec(lockSecInt)}`;
      this.elBtnOpenDiplomacy.textContent = `${mDef.icon}${timerTxt}·🤝`;
      this.elBtnOpenDiplomacy.classList.toggle('allied', hasAlliance);
      this.elBtnOpenDiplomacy.classList.toggle('truce', !hasAlliance && hasTruce);
      this.elBtnOpenDiplomacy.classList.toggle('unlocked', victoryUnlocked);
      const phaseLbl = en ? briefing.phaseNameEn : briefing.phaseNameZh;
      this.elBtnOpenDiplomacy.title = en
        ? `${phaseLbl} · Mandate: ${mDef.nameEn} (${curVal}/${playerMandate.targetValue} ${mDef.unitEn}) · ${victoryUnlocked ? 'Victory Unlocked!' : `Min 10:00 Victory Lock: ${formatMinSec(lockSecInt)} left`} — Click for Diplomacy & Dependencies`
        : `${phaseLbl} · 己方天命：【${mDef.nameZh}】（${curVal}/${playerMandate.targetValue} ${mDef.unitZh}）· ${victoryUnlocked ? '已满10:00霸业大限，决胜已解封！' : `距10:00霸业大限解封还剩 ${formatMinSec(lockSecInt)}`} · 点击打开外交与依存面板`;
    }
    this.elBtnDevAdvance.classList.toggle('hidden', !info.canAdvance);
  }

  private syncOpeningCharterModal(): void {
    if (this.isTitleVisible() || this.game.gameMode !== 'development') return;
    if (this.game.openingCharterPending && this.elModalMandateBriefing.classList.contains('hidden')) {
      this.openVictoryCharterModal(true);
    }
  }

  private openVictoryCharterModal(isOpening: boolean): void {
    const briefing = this.game.getDevVictoryBriefing();
    const en = getLocale() === 'en-US';
    const pm = briefing.playerMandate;
    const mDef = MANDATE_DEFS[pm.mandate];
    const pct = Math.max(0, Math.min(100, Math.round(pm.progress * 100)));
    const lockStr = briefing.victoryUnlocked
      ? en
        ? '✅ Victory Unlocked (≥10:00)'
        : '✅ 已满10:00 · 决胜已解封'
      : en
      ? `⏳ Min 10:00 Lock · ${formatMinSec(Math.ceil(briefing.remainingLockSec))}`
      : `⏳ 霸业大限 ≥ 10:00（余 ${formatMinSec(Math.ceil(briefing.remainingLockSec))}）`;

    this.elCharterTitleTxt.textContent = en
      ? 'Imperial Victory Charter · Grand Strategy'
      : '天命诏书 · 发展争霸胜利条件';
    this.elCharterPhasePill.textContent = en ? briefing.phaseNameEn : briefing.phaseNameZh;
    this.elCharterTimerPill.textContent = lockStr;
    this.elCharterTimerPill.classList.toggle('unlocked', briefing.victoryUnlocked);

    const depHint = en ? pm.dependencyHintEn : pm.dependencyHintZh;
    const lordName = this.game.getPlayerLordName();
    this.elCharterMandateCard.innerHTML = `
      <div class="charter-sec-title">👑 <span class="charter-lord-name"></span> · <span style="color:${mDef.color}">${mDef.icon} ${en ? mDef.nameEn : mDef.nameZh}</span></div>
      <div class="charter-m-desc">${en ? mDef.descEn : mDef.descZh}</div>
      <div class="charter-prog-row">
        <span>${en ? 'Progress' : '当前进度'}</span>
        <b>${Math.floor(pm.currentValue)} / ${pm.targetValue} ${en ? mDef.unitEn : mDef.unitZh} (${pct}%)</b>
      </div>
      <div class="diplo-prog-track"><div class="diplo-prog-fill" style="width:${pct}%;background:${mDef.color}"></div></div>
      ${depHint ? `<div class="charter-dep-note">🔗 ${depHint}</div>` : ''}
      <div class="charter-time-note">${
        en
          ? '⏳ Victory requires ≥ 10:00 match time: early mandate holds in Safeguard state, and early Enemy Sovereign breach grants +200G/+80I/+150C bounty & weakens royal guard!'
          : '⏳ 须历经 ≥ 10:00 完整大战略博弈：10:00 前达成天命进入「霸业守成」，提前击破敌主公御阵可夺 +200粮/+80铁/+150钱【破阵重赏】并永久削弱敌御卫！'
      }</div>
    `;
    const lordSpan = this.elCharterMandateCard.querySelector('.charter-lord-name');
    if (lordSpan) lordSpan.textContent = lordName;

    this.elCharterDefeatHead.textContent = en
      ? 'Elimination & Defeat Lines (Active Immediately!)'
      : '灭亡与败北红线（无视10分钟大限随时触发）';
    const rules = en ? briefing.defeatRulesEn : briefing.defeatRulesZh;
    this.elCharterDefeatList.innerHTML = rules.map((r) => `<li>${r}</li>`).join('');

    this.elCharterDepsHead.textContent = en
      ? '3-Faction Interdependence Links (Trade, Coalition & Balance)'
      : '三方彼此依存关系（商路互市 · 合纵缓冲 · 争锋制衡）';
    this.elCharterDepsGrid.innerHTML = briefing.dependencies
      .map((d) => {
        const icon = d.kind === 'trade_synergy' ? '🚢' : d.kind === 'coalition_buffer' ? '🛡' : '⚔';
        const statusTxt = d.active
          ? en
            ? 'Active'
            : '已生效'
          : en
          ? 'Dormant'
          : '待激活';
        return `
          <div class="charter-dep-item kind-${d.kind}${d.active ? ' active' : ''}">
            <div class="cdi-head">
              <b>${icon} ${en ? d.labelEn : d.labelZh}</b>
              <span class="cdi-pill${d.active ? ' active' : ''}">${statusTxt}</span>
            </div>
            <div class="cdi-bonus">${en ? d.bonusEn : d.bonusZh}</div>
          </div>
        `;
      })
      .join('');

    this.elCharterFootHint.textContent = en
      ? '💡 Re-open this Charter anytime from the top Diplomacy [🤝] button.'
      : '💡 局内可随时点击上方【🤝】外交按钮重览本诏书与三方天命进度';
    this.elBtnDismissCharter.textContent = isOpening
      ? en
        ? '⚔ Sound the Drums & March!'
        : '⚔ 擂鼓出征'
      : en
      ? '⚔ Resume Campaign'
      : '⚔ 继续征战';

    this.elModalMandateBriefing.classList.remove('hidden');
    this.syncSystemPause();
  }

  private updateWorldEventBar(): void {
    const ev =
      !this.isTitleVisible() && this.game.gameMode === 'development'
        ? this.game.getActiveWorldEvent()
        : null;
    if (!ev || ev.resolved) {
      if (this.lastWorldEventKey !== 'hidden') {
        this.lastWorldEventKey = 'hidden';
        this.elWorldEventBar.classList.add('hidden');
      }
      return;
    }
    const en = getLocale() === 'en-US';
    const secInt = Math.max(0, Math.ceil(ev.remainingSec));
    const key = `${ev.id}|${secInt}|${en ? 'en' : 'zh'}`;
    if (key === this.lastWorldEventKey) return;
    const prevId = this.lastWorldEventKey.split('|')[0];
    this.lastWorldEventKey = key;

    this.elWorldEventBar.classList.remove('hidden');
    this.elWorldEventBadge.textContent = `${ev.icon} ${en ? ev.titleEn : ev.titleZh}`;
    this.elWorldEventDesc.textContent = en ? ev.descEn : ev.descZh;
    this.elWorldEventTimer.textContent = `⏳ ${secInt}s`;

    if (prevId !== ev.id || this.elWorldEventChoices.children.length !== ev.options.length) {
      this.elWorldEventChoices.innerHTML = '';
      for (const opt of ev.options) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'we-opt-btn';
        btn.textContent = en ? opt.labelEn : opt.labelZh;
        btn.title = en ? opt.descEn : opt.descZh;
        btn.addEventListener('click', () => {
          sound.unlock();
          this.game.resolveWorldEventChoice(opt.id);
          this.lastWorldEventKey = '';
          this.lastDiplomacyKey = '';
          this.lastDevEraKey = '';
          this.updateWorldEventBar();
          this.syncStageTopBarVisibility();
          sound.playClick();
        });
        this.elWorldEventChoices.appendChild(btn);
      }
    }
  }

  private syncMandatePickerUi(): void {
    const bars = [this.elDevMandatePills, this.elMpMandatePills];
    for (const bar of bars) {
      bar.querySelectorAll<HTMLButtonElement>('.mandate-pill').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mandate === this.preferredMandate);
      });
    }
  }

  private openDiplomacyModal(): void {
    this.lastDiplomacyKey = '';
    this.renderDiplomacyModal(true);
    this.elModalDiplomacy.classList.remove('hidden');
    this.syncSystemPause();
    sound.playClick();
  }

  private renderDiplomacyModal(force = false): void {
    const factions = this.game.getFactionMandates();
    const deps = this.game.getFactionDependencies();
    const briefing = this.game.getDevVictoryBriefing();
    const en = getLocale() === 'en-US';
    const g = Math.floor(this.game.grain);
    const coins = Math.floor(this.game.getAvailableCoins());
    const lockInt = Math.max(0, Math.ceil(briefing.remainingLockSec));
    const sig = `${en ? 'en' : 'zh'}|${this.game.getPlayerLordName()}|${briefing.victoryUnlocked ? 1 : 0}|${lockInt}|${g >= DIPLOMACY_CONFIG.giftGrain ? 1 : 0}|${coins >= DIPLOMACY_CONFIG.truceCoins ? 1 : 0}|${deps
      .map((d) => `${d.kind}:${d.active ? 1 : 0}`)
      .join(',')}|${factions
      .map(
        (f) =>
          `${f.factionId}:${f.nameZh}:${f.nameEn}:${f.mandate}:${Math.floor(f.currentValue)}/${f.targetValue}:${Math.floor(f.population)}/${Math.floor(f.popCap)}:${f.strongholds}:${Math.floor(f.peaceSeconds)}:${f.relation}:${Math.round(f.goodwill)}:${Math.ceil(f.truceTimer)}:${f.completed ? 1 : 0}:${f.eliminated ? 1 : 0}:${f.tradeBonusActive ? 1 : 0}:${f.allianceSatisfied ? 1 : 0}`
      )
      .join('|')}`;
    if (!force && sig === this.lastDiplomacyKey) return;
    this.lastDiplomacyKey = sig;

    const timeBadgeTxt = briefing.victoryUnlocked
      ? en
        ? '✅ Victory Unlocked (≥10:00)'
        : '✅ 已满 10:00 霸业大限 · 决胜已解封'
      : en
      ? `⏳ Victory Unlock in ${formatMinSec(lockInt)} (Min 10:00)`
      : `⏳ 距 10:00 霸业大限解封还剩 ${formatMinSec(lockInt)}`;
    this.elDiplomacyRuleBanner.textContent = en
      ? `${timeBadgeTxt} · ${briefing.phaseNameEn} — Complete your Mandate + dependency OR win via Coalition; elimination loses immediately!`
      : `${timeBadgeTxt} · ${briefing.phaseNameZh} — 满10分钟后率先达成己方天命与依存条件或【🤝盟约共赢】即胜；主公被俘或城毁营亡随时败北！`;

    this.elDiplomacyDepsStrip.innerHTML = deps
      .map((d) => {
        const icon = d.kind === 'trade_synergy' ? '🚢' : d.kind === 'coalition_buffer' ? '🛡' : '⚔';
        return `<span class="diplo-dep-chip kind-${d.kind}${d.active ? ' active' : ''}" title="${en ? d.bonusEn : d.bonusZh}">${icon} <b>${en ? d.labelEn : d.labelZh}</b> · ${d.active ? (en ? d.bonusEn : d.bonusZh) : en ? 'Dormant' : '待激活'}</span>`;
      })
      .join('');

    this.elDiplomacyFactionsGrid.innerHTML = '';
    for (const f of factions) {
      const mDef = MANDATE_DEFS[f.mandate];
      const isPlayer = f.factionId === 'player';
      const pct = Math.max(0, Math.min(100, Math.round(f.progress * 100)));
      const gwPct = Math.max(0, Math.min(100, Math.round(f.goodwill)));
      const relLabel = f.eliminated
        ? en
          ? '💀 Eliminated'
          : '💀 已覆灭'
        : isPlayer
        ? en
          ? '👑 Player'
          : '👑 我方主公'
        : f.relation === 'allied'
        ? en
          ? '🤝 Sworn Ally'
          : '🤝 缔结同盟'
        : f.relation === 'truce'
        ? en
          ? `🕊 Truce ${Math.ceil(f.truceTimer)}s`
          : `🕊 停战 ${Math.ceil(f.truceTimer)}s`
        : f.relation === 'neutral'
        ? en
          ? '⚖ Neutral'
          : '⚖ 观望中立'
        : en
        ? '⚔ At War'
        : '⚔ 兵戎交战';

      const depText = en ? f.dependencyHintEn : f.dependencyHintZh;
      const depMet =
        (f.mandate === 'peacekeeper' && Boolean(f.allianceSatisfied)) ||
        (f.mandate === 'prosperity' && Boolean(f.tradeBonusActive));
      const depRowHtml = depText
        ? `<div class="diplo-dep-hint${depMet ? ' met' : ''}">${depMet ? '✅' : '🔗'} ${depText}</div>`
        : '';

      const card = document.createElement('div');
      card.className = `diplo-card ${f.factionId} rel-${f.relation}${f.completed ? ' completed' : ''}${f.eliminated ? ' eliminated' : ''}`;
      card.innerHTML = `
        <div class="diplo-card-head">
          <div class="diplo-faction-title">
            <span class="diplo-dot" style="background:${f.color}"></span>
            <b class="diplo-faction-name"></b>
          </div>
          <span class="diplo-rel-badge rel-${f.eliminated ? 'eliminated' : isPlayer ? 'player' : f.relation}">${relLabel}</span>
        </div>
        <div class="diplo-mandate-box">
          <div class="diplo-mandate-top">
            <span class="diplo-m-name" style="color:${mDef.color}">${mDef.icon} ${en ? mDef.nameEn : mDef.nameZh}</span>
            <span class="diplo-m-val">${Math.floor(f.currentValue)} / ${f.targetValue} ${en ? mDef.unitEn : mDef.unitZh}</span>
          </div>
          <div class="diplo-prog-track"><div class="diplo-prog-fill" style="width:${pct}%;background:${mDef.color}"></div></div>
          <div class="diplo-m-desc">${en ? mDef.descEn : mDef.descZh}</div>
          ${depRowHtml}
        </div>
        <div class="diplo-stats-row">
          <span>🏘 ${en ? 'Pop' : '人口'} <b>${Math.floor(f.population)}/${Math.floor(f.popCap)}</b></span>
          <span>🏯 ${en ? 'Cities' : '城寨'} <b>${Math.floor(f.strongholds)}</b></span>
          <span>🕊 ${en ? 'Peace' : '和平'} <b>${Math.floor(f.peaceSeconds)}s</b></span>
        </div>
      `;
      const nameEl = card.querySelector('.diplo-faction-name');
      if (nameEl) {
        nameEl.textContent = isPlayer ? this.game.getPlayerLordName() : en ? f.nameEn : f.nameZh;
      }

      if (!isPlayer) {
        const targetId = f.factionId as Exclude<DiplomaticFactionId, 'player'>;
        const gwRow = document.createElement('div');
        gwRow.className = 'diplo-goodwill-row';
        gwRow.innerHTML = `
          <div class="diplo-gw-head">
            <span>💛 ${en ? 'Goodwill' : '外交好感'}</span>
            <b>${gwPct} / 100 ${gwPct >= DIPLOMACY_CONFIG.allianceMinGoodwill ? (en ? '(Ally Ready)' : '(可结盟)') : `(${en ? 'Need' : '结盟需'} ≥${DIPLOMACY_CONFIG.allianceMinGoodwill})`}</b>
          </div>
          <div class="diplo-gw-track"><div class="diplo-gw-fill" style="width:${gwPct}%"></div></div>
        `;
        card.appendChild(gwRow);

        const acts = document.createElement('div');
        acts.className = 'diplo-actions';

        // 1. Send Grain Gift
        const giftBtn = document.createElement('button');
        giftBtn.type = 'button';
        giftBtn.className = 'diplo-act-btn gift';
        giftBtn.disabled = g < DIPLOMACY_CONFIG.giftGrain;
        giftBtn.textContent = en
          ? `🎁 Gift (${DIPLOMACY_CONFIG.giftGrain}G)`
          : `🎁 赠粮 (${DIPLOMACY_CONFIG.giftGrain}粮)`;
        giftBtn.title = en
          ? `Send ${DIPLOMACY_CONFIG.giftGrain} Grain to gain +${DIPLOMACY_CONFIG.giftGoodwill} Goodwill`
          : `赠送 ${DIPLOMACY_CONFIG.giftGrain} 粮草，立即提升 +${DIPLOMACY_CONFIG.giftGoodwill} 好感`;
        giftBtn.addEventListener('click', () => {
          sound.unlock();
          this.game.sendDiplomaticGift(targetId);
          this.lastDiplomacyKey = '';
          this.lastDevEraKey = '';
          this.renderDiplomacyModal(true);
        });
        acts.appendChild(giftBtn);

        // 2. Propose Truce (when not already allied)
        if (f.relation !== 'allied') {
          const truceBtn = document.createElement('button');
          truceBtn.type = 'button';
          truceBtn.className = 'diplo-act-btn truce';
          truceBtn.disabled = coins < DIPLOMACY_CONFIG.truceCoins || f.relation === 'truce';
          truceBtn.textContent =
            f.relation === 'truce'
              ? en
                ? `🕊 ${Math.ceil(f.truceTimer)}s`
                : `🕊 停战 ${Math.ceil(f.truceTimer)}s`
              : en
              ? `🕊 Truce (${DIPLOMACY_CONFIG.truceCoins}C)`
              : `🕊 停战 (${DIPLOMACY_CONFIG.truceCoins}钱)`;
          truceBtn.title = en
            ? `Pay ${DIPLOMACY_CONFIG.truceCoins} Coins for a ${DIPLOMACY_CONFIG.truceDurationSec}s Truce`
            : `消耗 ${DIPLOMACY_CONFIG.truceCoins} 铜钱签订 ${DIPLOMACY_CONFIG.truceDurationSec} 秒停战盟约，暂停攻袭并累计和平时长`;
          truceBtn.addEventListener('click', () => {
            sound.unlock();
            this.game.proposeTruce(targetId);
            this.lastDiplomacyKey = '';
            this.lastDevEraKey = '';
            this.renderDiplomacyModal(true);
          });
          acts.appendChild(truceBtn);

          // 3. Propose Alliance (requires goodwill >= 60)
          const allyBtn = document.createElement('button');
          allyBtn.type = 'button';
          allyBtn.className = 'diplo-act-btn ally';
          allyBtn.disabled = f.goodwill < DIPLOMACY_CONFIG.allianceMinGoodwill;
          allyBtn.textContent = en
            ? `🤝 Ally (≥${DIPLOMACY_CONFIG.allianceMinGoodwill})`
            : `🤝 结盟 (≥${DIPLOMACY_CONFIG.allianceMinGoodwill})`;
          allyBtn.title = en
            ? `Forge a Sworn Alliance (Requires Goodwill ≥ ${DIPLOMACY_CONFIG.allianceMinGoodwill}) for Coalition Victory & Wu reinforcements`
            : `缔结三方同盟（需好感 ≥ ${DIPLOMACY_CONFIG.allianceMinGoodwill}）：开启盟约共赢，与吴结盟定时获赠粮草与援军骑兵`;
          allyBtn.addEventListener('click', () => {
            sound.unlock();
            this.game.proposeAlliance(targetId);
            this.lastDiplomacyKey = '';
            this.lastDevEraKey = '';
            this.renderDiplomacyModal(true);
          });
          acts.appendChild(allyBtn);
        }

        // 4. Declare War (when not already at war)
        if (f.relation !== 'war') {
          const warBtn = document.createElement('button');
          warBtn.type = 'button';
          warBtn.className = 'diplo-act-btn war';
          warBtn.textContent = en ? '⚔ Declare War' : '⚔ 宣战';
          warBtn.addEventListener('click', () => {
            sound.unlock();
            this.game.declareWarOnFaction(targetId);
            this.lastDiplomacyKey = '';
            this.lastDevEraKey = '';
            this.renderDiplomacyModal(true);
          });
          acts.appendChild(warBtn);
        }

        card.appendChild(acts);
      } else {
        const selfFoot = document.createElement('div');
        selfFoot.className = 'diplo-self-note';
        selfFoot.textContent = en
          ? '💡 Forge an alliance with Wu for periodic +55 Grain & allied cavalry reinforcements, or sign a truce with Wei to advance Peacekeeper!'
          : '💡 与江东吴结盟每 ~38 秒获赠 +55粮与援军骑兵；与魏停战可止戈休兵并助推【太平盛世】天命！';
        card.appendChild(selfFoot);
      }

      this.elDiplomacyFactionsGrid.appendChild(card);
    }
  }

  private updateRadarChrome(): void {
    const dualBase = this.game.isDualBaseMode();
    const isOverview = this.game.isOverviewZoom();
    const spyChk = dualBase ? this.game.canDeployScout('scout_infantry') : null;
    const spyRevealInt = dualBase ? Math.ceil(this.game.spyRevealTimer) : 0;
    const spyCdInt = spyChk ? Math.ceil(spyChk.cooldown) : 0;
    const spyOk = spyChk ? spyChk.ok : false;
    const devInfo = this.game.getActiveDevMapInfo();
    const isRts2D = this.game.isRts2DMap();
    const enemyFound = !isRts2D || this.game.enemyBaseDiscovered;
    const en = getLocale() === 'en-US';
    const mapTag = devInfo
      ? `${devInfo.archetype}:${devInfo.seedCode}:${devInfo.playerCorner}:${enemyFound ? 1 : 0}:${en ? 'en' : 'zh'}`
      : `${isRts2D ? 1 : 0}:${enemyFound ? 1 : 0}:${en ? 'en' : 'zh'}`;
    const metaKey = `${this.game.gridCols}|${dualBase ? 1 : 0}|${isOverview ? 1 : 0}|${spyRevealInt}|${spyCdInt}|${spyOk ? 1 : 0}|${mapTag}`;
    if (metaKey !== this.lastRadarMetaKey) {
      this.lastRadarMetaKey = metaKey;
      if (devInfo) {
        const compactEn = devInfo.nameEn
          .replace(/\b(Hourglass|Slanted|Serpentine)\s+/g, '')
          .replace('River Archipelago', 'Shoals')
          .replace('River Bend', 'Bend')
          .replace('Twin Passes', 'Passes');
        const enemyNoteZh =
          devInfo.enemyBaseDiscovered && devInfo.rivalCornerZh
            ? `敌营：${devInfo.rivalCornerZh}`
            : '敌营未知';
        const enemyNoteEn =
          devInfo.enemyBaseDiscovered && devInfo.rivalCornerEn
            ? `Enemy: ${devInfo.rivalCornerEn}`
            : 'Enemy Unknown';
        this.elRadarTitle.textContent = en
          ? `🗺 ${compactEn} · ${devInfo.playerCornerEn} #${devInfo.seedCode}`
          : `🗺 ${devInfo.nameZh} · ${devInfo.playerCornerZh} #${devInfo.seedCode}`;
        this.elRadarTitle.title = en
          ? `${devInfo.nameEn} (#${devInfo.seedCode}) · ${devInfo.gridRows}×${devInfo.gridCols} · Spawn ${devInfo.playerCornerEn} · ${enemyNoteEn} — ${devInfo.subtitleEn}`
          : `${devInfo.nameZh}（#${devInfo.seedCode} · ${devInfo.gridRows}×${devInfo.gridCols} · 我营${devInfo.playerCornerZh} · ${enemyNoteZh}）— ${devInfo.subtitleZh}`;
      } else {
        this.elRadarTitle.textContent = dualBase
          ? en
            ? `🗺 War Map · ${this.game.gridCols}c`
            : `🗺 实景舆图 · ${this.game.gridCols}格双营`
          : en
          ? `🗺 Sandtable · ${this.game.gridCols}c`
          : `🗺 实景舆图 · ${this.game.gridCols}格沙盘`;
        this.elRadarTitle.title = '';
      }

      if (isRts2D && !enemyFound) {
        this.elBtnCamEnemy.textContent = en ? '❓ Find K' : '❓ 寻敌 K';
        this.elBtnCamEnemy.title = en
          ? 'Enemy base hidden in fog — send scouts or march your army to discover it! (K)'
          : '敌军大营方位尚未探明，请派斥候或大军探索迷雾！(快捷键 K)';
        this.elBtnCamEnemy.classList.add('enemy-unknown');
        this.elBtnCamEnemy.classList.remove('enemy-found-pulse');
      } else {
        this.elBtnCamEnemy.textContent = en ? '🚩 Base K' : '🚩 敌营 K';
        this.elBtnCamEnemy.title = en
          ? 'Jump camera to Enemy Base (K)'
          : '视野推至敌方大营 (快捷键 K)';
        this.elBtnCamEnemy.classList.remove('enemy-unknown');
        if (isRts2D && this.lastEnemyDiscoveredState === false && enemyFound) {
          this.elBtnCamEnemy.classList.remove('enemy-found-pulse');
          void this.elBtnCamEnemy.offsetWidth;
          this.elBtnCamEnemy.classList.add('enemy-found-pulse');
        }
      }
      this.lastEnemyDiscoveredState = isRts2D ? enemyFound : null;

      if (dualBase && spyChk) {
        this.elBtnCamExtra.classList.remove('active');
        if (spyRevealInt > 0) {
          this.elBtnCamExtra.textContent = `👁明视${spyRevealInt}s`;
          this.elBtnCamExtra.classList.add('spy-revealing');
          this.elBtnCamExtra.classList.remove('spy-ready', 'cooling');
          this.elBtnCamExtra.title = `敌营迷雾已破除（剩余 ${spyRevealInt}s），点按派密探 I / Shift+点派轻骑 C`;
        } else if (spyCdInt > 0) {
          this.elBtnCamExtra.textContent = `🗡${spyCdInt}s`;
          this.elBtnCamExtra.classList.add('cooling');
          this.elBtnCamExtra.classList.remove('spy-ready', 'spy-revealing');
          this.elBtnCamExtra.title = `密探整备冷却中（${spyCdInt}s），Shift+点可派轻骑斥候`;
        } else {
          this.elBtnCamExtra.textContent = '🗡密探 I';
          this.elBtnCamExtra.classList.toggle('spy-ready', spyOk);
          this.elBtnCamExtra.classList.remove('spy-revealing', 'cooling');
          this.elBtnCamExtra.title = spyOk
            ? `派遣密探步兵潜入东营破雾识疑兵（${spyChk.grainCost}粮/${spyChk.ironCost}铁，快捷键 I；Shift+点击派轻骑斥候 C）`
            : `${spyChk.reason ?? '资源不足'}（需 ${spyChk.grainCost}粮/${spyChk.ironCost}铁）`;
        }
      } else {
        this.elBtnCamExtra.textContent = '🗺全景 M';
        this.elBtnCamExtra.classList.toggle('active', isOverview);
        this.elBtnCamExtra.classList.remove('spy-ready', 'spy-revealing', 'cooling');
        this.elBtnCamExtra.title = '一键切换全图俯瞰视野 / 恢复局部视野 (快捷键 M)';
      }
    }

    const ping = !this.isTitleVisible() ? this.game.getLatestRadarAlert() : null;
    const alertKey = ping ? `${ping.id}|${ping.label}|${ping.color}` : 'hidden';
    if (alertKey !== this.lastRadarAlertKey) {
      this.lastRadarAlertKey = alertKey;
      this.elRadarAlertPill.classList.toggle('hidden', !ping);
      if (ping) {
        this.elRadarAlertTxt.textContent = `🔔 ${ping.label}`;
        this.elRadarAlertPill.style.setProperty('--alert-color', ping.color);
      }
    }
  }

  private updateSpyIntelCard(): void {
    const intel = !this.isTitleVisible() && this.game.isDualBaseMode() ? this.game.spyIntel : null;
    const suppressed = intel !== null && this.dismissedSpyReportAt === intel.updatedAtSec;
    if (!intel || suppressed) {
      if (this.lastSpyIntelKey !== 'hidden') {
        this.lastSpyIntelKey = 'hidden';
        this.elSpyIntelCard.classList.add('hidden');
      }
      return;
    }

    const revealInt = Math.ceil(this.game.spyRevealTimer);
    const key = `${intel.updatedAtSec}|${intel.scoutedCount}|${intel.sourceKind}|${intel.reliability}|${intel.rivalEra}|${intel.rivalTech}|${Math.round(intel.rivalCitadelHp)}|${intel.granaries}|${intel.foundries}|${intel.barracks}|${intel.towers}|${intel.barricades}|${intel.decoyCount}|${intel.houndCount}|${intel.weakestRow}|${intel.strongestRow}|${intel.heroes.length}|${intel.outcomeNote}|${revealInt}`;
    if (key === this.lastSpyIntelKey) return;
    this.lastSpyIntelKey = key;

    this.elSpyIntelCard.classList.remove('hidden', 'rel-verified', 'rel-uncertain', 'rel-forged');
    this.elSpyIntelCard.classList.add(`rel-${intel.reliability}`);
    const revealTag = revealInt > 0 ? ` · 👁明视${revealInt}s` : '';
    this.elSpyCardTitle.textContent = `📜 敌营密报 #${intel.scoutedCount}${revealTag}`;

    const relLabel =
      intel.reliability === 'verified'
        ? '✅ 密探核实'
        : intel.reliability === 'forged'
        ? '🎭 疑似反间假情报!'
        : '⚠ 轻骑略窥·恐有疑兵';
    this.elSpyCardReliability.textContent = relLabel;
    this.elSpyCardReliability.className = `spy-rel-badge ${intel.reliability}`;
    this.elSpyCardSource.textContent =
      intel.sourceKind === 'scout_cavalry' ? '🐎 轻骑斥候' : '🗡 密探步兵';

    this.elSpyCardMeta.textContent = `阶段 E${intel.rivalEra} · 主营 T${intel.rivalTech} · 敌城 ${Math.round(intel.rivalCitadelHp)}/${Math.round(intel.rivalCitadelMaxHp)}`;
    this.elSpyCardCounts.textContent = `粮仓${intel.granaries} · 工坊${intel.foundries} · 兵营${intel.barracks} · 箭塔${intel.towers} · 拒马${intel.barricades}`;
    this.elSpyCardCounter.textContent = `🐕 敌犬 ${intel.houndCount}只 · 🎭 识破疑兵 ${intel.decoyCount}座`;
    this.elSpyCardHeroes.textContent =
      intel.heroes.length > 0
        ? `守将：${intel.heroes.map((h) => `${h.name}(${h.row + 1}路)`).join('、')}`
        : '守将：暂未侦测到敌方名将';
    this.elSpyCardWeak.textContent = `🎯 最薄弱战线：第 ${intel.weakestRow + 1} 路（最强第 ${intel.strongestRow + 1} 路）`;
    const hasOutcome = Boolean(intel.outcomeNote);
    this.elSpyCardOutcome.classList.toggle('hidden', !hasOutcome);
    if (hasOutcome) {
      this.elSpyCardOutcome.textContent = intel.outcomeNote;
    }
    const hasSab = Boolean(intel.sabotageText);
    this.elSpyCardSabotage.classList.toggle('hidden', !hasSab);
    if (hasSab) {
      this.elSpyCardSabotage.textContent = intel.sabotageText.startsWith('⚡')
        ? intel.sabotageText
        : `⚡ ${intel.sabotageText}`;
    }
  }

  private updateStrategyPill(): void {
    const show = !this.isTitleVisible() && this.game.outcome === 'playing';
    if (!show) {
      if (this.lastStrategyKey !== 'hidden') {
        this.lastStrategyKey = 'hidden';
        this.elStrategyPill.classList.add('hidden');
        this.elStrategyPill.classList.remove('alert');
      }
      return;
    }

    const st = this.game.getActiveStrategy();
    const en = getLocale() === 'en-US';
    const hasAlert = st.activeAlertTimer > 0 && st.activeAlertText.length > 0;
    const key = `${st.id}|${st.name}|${st.difficultyLabel}|${st.stagePowerMult}|${hasAlert ? st.activeAlertText : ''}|${en ? 'en' : 'zh'}`;
    if (key === this.lastStrategyKey) return;
    this.lastStrategyKey = key;

    const stName = en ? localizeRuntimeText(st.name) : st.name;
    const stDiff = en ? localizeRuntimeText(st.difficultyLabel) : st.difficultyLabel;
    this.elStrategyPill.classList.remove('hidden');
    this.elStrategyPill.classList.toggle('alert', hasAlert);
    this.elStrategyPillName.textContent = stName;
    this.elStrategyPillMult.textContent = `${stDiff} ×${st.stagePowerMult.toFixed(2)}`;
    this.elStrategyPillAlert.classList.toggle('hidden', !hasAlert);
    if (hasAlert) {
      this.elStrategyPillAlert.textContent = `⚡ ${localizeRuntimeText(st.activeAlertText)}`;
    }
    this.elStrategyPill.title = en
      ? `${stName} (${stDiff} ×${st.stagePowerMult.toFixed(2)}): ${localizeRuntimeText(st.desc)} | Counter: ${localizeRuntimeText(st.counterTip)}`
      : `${st.name}（${st.difficultyLabel} ×${st.stagePowerMult.toFixed(2)}）：${st.desc}｜破阵要诀：${st.counterTip}`;
  }

  private updateTroopCommandBar(): void {
    const show = !this.isTitleVisible();
    if (!show) {
      if (this.lastTroopBarKey !== 'hidden') {
        this.lastTroopBarKey = 'hidden';
        this.elTroopCmdBar.classList.add('hidden');
        this.elTroopFormationPop.classList.add('hidden');
        this.elBtnTroopFormation.classList.remove('active');
        this.formationPopOpen = false;
        this.elInspector.classList.remove('above-troop-bar');
        this.elSquadBar.classList.remove('above-troop-bar');
        this.elTutorialBar.classList.remove('above-troop-bar');
        this.elVoiceSub.classList.remove('above-troop-bar');
      }
      return;
    }

    this.elInspector.classList.add('above-troop-bar');
    this.elSquadBar.classList.add('above-troop-bar');
    this.elTutorialBar.classList.add('above-troop-bar');
    this.elVoiceSub.classList.add('above-troop-bar');

    const summaries = this.game.getTroopClassSummaries();
    const activeForm = this.game.activeFormation;
    const arming = this.game.rallyPlacementClass ?? '';
    const isRts2D = this.game.isRts2DMap();
    const en = getLocale() === 'en-US';
    const key = `${activeForm ?? 'custom'}|${arming}|${isRts2D ? 1 : 0}|${en ? 'en' : 'zh'}|${this.formationPopOpen ? 1 : 0}|${summaries
      .map((s) => `${s.classId}:${s.order}:${s.hotkey}:${s.allyCount}:${s.heroCount}:${s.readySkills}:${s.rallyActive ? 1 : 0}`)
      .join('|')}`;
    if (key !== this.lastTroopBarKey) {
      this.lastTroopBarKey = key;
      this.elTroopCmdBar.classList.remove('hidden');
      this.elBtnTroopSelectAll.classList.remove('hidden');
      this.elBtnTroopDefendBase.classList.remove('hidden');
      this.elBtnTroopSelectAll.textContent = en ? '⚔All' : '⚔全军';
      this.elBtnTroopDefendBase.textContent = en ? '🏯Def' : '🏯回防';

      const shortTag: Record<TroopClassId, string> = {
        cavalry: '骑',
        infantry: '步',
        ranged: '弓'
      };
      const btnMap: Record<TroopClassId, HTMLButtonElement> = {
        cavalry: this.elBtnTroopCav,
        infantry: this.elBtnTroopInf,
        ranged: this.elBtnTroopRng
      };
      const rallyMap: Record<TroopClassId, HTMLButtonElement> = {
        cavalry: this.elBtnRallyCav,
        infantry: this.elBtnRallyInf,
        ranged: this.elBtnRallyRng
      };

      for (const s of summaries) {
        const meta = TROOP_CLASS_META[s.classId];
        const ord = TROOP_ORDER_META[s.order];
        const total = s.allyCount + s.heroCount;
        const mainBtn = btnMap[s.classId];
        mainBtn.textContent = `${meta.icon} ${shortTag[s.classId]}(${total})·${ord.shortLabel} [${s.hotkey}]`;
        const isOffensive =
          s.order === 'charge' ||
          s.order === 'flank' ||
          s.order === 'advance' ||
          s.order === 'volley';
        mainBtn.classList.toggle('active', isOffensive);
        mainBtn.classList.toggle('has-ult', s.readySkills > 0);

        const rBtn = rallyMap[s.classId];
        rBtn.classList.toggle('arming', this.game.rallyPlacementClass === s.classId);
        rBtn.classList.toggle('planted', s.rallyActive);
      }

      const formShort = activeForm
        ? FORMATION_PRESETS[activeForm].name.replace(/(固守|突击|包抄|决战)/, '')
        : '阵型';
      this.elBtnTroopFormation.textContent = `⚔ ${formShort} [P]`;
      this.elBtnTroopFormation.classList.toggle('active', this.formationPopOpen);
    }

    if (this.formationPopOpen) {
      this.renderFormationPopover();
    }
  }

  private renderFormationPopover(): void {
    const summaries = this.game.getTroopClassSummaries();
    const activeForm = this.game.activeFormation ?? 'custom';
    const arming = this.game.rallyPlacementClass ?? '';
    const popKey = `${activeForm}|${arming}|${summaries.map((s) => `${s.classId}:${s.order}:${s.rallyActive ? 1 : 0}`).join('|')}`;
    if (popKey === this.lastFormationPopKey) return;
    this.lastFormationPopKey = popKey;

    this.elTroopFormationGrid.innerHTML = '';
    for (const preset of FORMATION_PRESET_LIST) {
      const btn = document.createElement('button');
      btn.className = `formation-preset-btn${this.game.activeFormation === preset.id ? ' active' : ''}`;
      btn.title = preset.desc;
      btn.innerHTML = `
        <span class="fp-title">${preset.icon} ${preset.name}</span>
        <span class="fp-desc">${preset.desc}</span>
      `;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        sound.unlock();
        this.game.applyFormationPreset(preset.id);
        this.lastTroopBarKey = '';
        this.lastFormationPopKey = '';
      });
      this.elTroopFormationGrid.appendChild(btn);
    }

    this.elTroopOrdersMatrix.innerHTML = '';
    for (const s of summaries) {
      const meta = TROOP_CLASS_META[s.classId];
      const row = document.createElement('div');
      row.className = `troop-order-row ${s.classId}`;

      const lbl = document.createElement('span');
      lbl.className = 'tor-label';
      lbl.textContent = `${meta.icon} ${meta.shortLabel}`;
      row.appendChild(lbl);

      const chips = document.createElement('div');
      chips.className = 'tor-chips';
      for (const ordId of meta.orders) {
        const om = TROOP_ORDER_META[ordId];
        const chip = document.createElement('button');
        chip.className = `troop-order-chip${s.order === ordId ? ' active' : ''}`;
        chip.textContent = `${om.icon}${om.shortLabel}`;
        chip.title = `${om.label}：${om.desc}`;
        chip.addEventListener('click', (ev) => {
          ev.stopPropagation();
          sound.unlock();
          this.game.setTroopClassOrder(s.classId, ordId);
          this.lastTroopBarKey = '';
          this.lastFormationPopKey = '';
        });
        chips.appendChild(chip);
      }
      row.appendChild(chips);

      const flagBtn = document.createElement('button');
      flagBtn.className = `troop-order-flag${this.game.rallyPlacementClass === s.classId ? ' arming' : ''}`;
      flagBtn.textContent = '🚩设旗';
      flagBtn.title = `点击战场任意格设立【${meta.shortLabel}】集结战旗`;
      flagBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        sound.unlock();
        this.formationPopOpen = false;
        this.elTroopFormationPop.classList.add('hidden');
        this.elBtnTroopFormation.classList.remove('active');
        this.game.armRallyPlacement(s.classId);
        this.lastTroopBarKey = '';
        this.lastPlacementKey = '';
        sound.playClick();
      });
      row.appendChild(flagBtn);

      this.elTroopOrdersMatrix.appendChild(row);
    }
  }

  private openTroopConfigModal(): void {
    this.formationPopOpen = false;
    this.elTroopFormationPop.classList.add('hidden');
    this.elBtnTroopFormation.classList.remove('active');
    this.renderTroopConfigModal();
    this.elModalTroopConfig.classList.remove('hidden');
    this.syncSystemPause();
    sound.playClick();
  }

  private renderTroopConfigModal(): void {
    // 0. Render 1-Tap Full Army & Per-Class Selection Buttons with Live Field Counts
    const counts = this.game.getArmyClassCounts();
    const en = getLocale() === 'en-US';
    this.elTroopClassSelectBtns.innerHTML = '';
    const selectItems: Array<{
      cls: 'all' | ArmySelectClassId;
      label: string;
      keyTag: string;
      count: number;
      styleCls: string;
    }> = [
      { cls: 'all', label: en ? '⚔ All Army' : '⚔ 全选大军', keyTag: 'Ctrl+A', count: counts.total, styleCls: 'all' },
      { cls: 'cavalry', label: en ? '🐎 Cavalry' : '🐎 全选骑兵', keyTag: 'Alt+1', count: counts.cavalry, styleCls: 'cav' },
      { cls: 'infantry', label: en ? '🛡 Infantry' : '🛡 全选步兵', keyTag: 'Alt+2', count: counts.infantry, styleCls: 'inf' },
      { cls: 'ranged', label: en ? '🏹 Ranged' : '🏹 全选弓弩', keyTag: 'Alt+3', count: counts.ranged, styleCls: 'rng' },
      { cls: 'heroes', label: en ? '👑 Heroes' : '👑 全选名将', keyTag: 'Alt+4', count: counts.heroes, styleCls: 'hero' },
      { cls: 'flying', label: en ? '🦅 Sky Kites' : '🦅 全选飞鸢', keyTag: 'Alt+5', count: counts.flying, styleCls: 'fly' }
    ];
    for (const item of selectItems) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tcsp-btn ${item.styleCls}`;
      b.innerHTML = `<span>${item.label} (<b>${item.count}</b>)</span><kbd>${item.keyTag}</kbd>`;
      b.addEventListener('click', () => {
        sound.unlock();
        if (item.cls === 'all') {
          this.game.selectAllFieldArmy();
        } else {
          this.game.selectArmyByClass(item.cls, { focusCamera: true });
        }
        this.elModalTroopConfig.classList.add('hidden');
        this.lastSquadKey = '';
        this.syncSystemPause();
      });
      this.elTroopClassSelectBtns.appendChild(b);
    }

    const classes: TroopClassId[] = ['cavalry', 'infantry', 'ranged'];
    const summaries = this.game.getTroopClassSummaries();
    this.elTroopCfgCards.innerHTML = '';

    for (const cls of classes) {
      const meta = TROOP_CLASS_META[cls];
      const cfg = this.game.getTroopClassConfig(cls);
      const sum = summaries.find((x) => x.classId === cls);
      const opts = TROOP_QUICK_ACTION_OPTIONS[cls];
      const curOpt = opts.find((o) => o.kind === cfg.quickAction) ?? opts[0];

      const card = document.createElement('div');
      card.className = `troop-cfg-card ${cls}`;

      const head = document.createElement('div');
      head.className = 'tcc-head';
      head.innerHTML = `
        <span class="tcc-title">${meta.icon} ${meta.label}（${meta.shortLabel}）</span>
        <span class="tcc-count">在阵 ${(sum?.allyCount ?? 0) + (sum?.heroCount ?? 0)}</span>
      `;
      card.appendChild(head);

      // 1. Hotkey selector
      const fKey = document.createElement('label');
      fKey.className = 'tcc-field';
      const fKeyLbl = document.createElement('span');
      fKeyLbl.textContent = '⌨ 快捷按键（冲突自动对调）';
      const keySel = document.createElement('select');
      keySel.className = 'tcc-select';
      for (const hk of TROOP_SAFE_HOTKEYS) {
        const o = document.createElement('option');
        o.value = hk;
        o.textContent = hk;
        if (cfg.hotkey === hk) o.selected = true;
        keySel.appendChild(o);
      }
      keySel.addEventListener('change', () => {
        this.game.updateTroopClassConfig(cls, { hotkey: keySel.value });
        this.renderTroopConfigModal();
        this.lastTroopBarKey = '';
        sound.playClick();
      });
      fKey.appendChild(fKeyLbl);
      fKey.appendChild(keySel);
      card.appendChild(fKey);

      // 2. Quick action selector + live description
      const fAct = document.createElement('label');
      fAct.className = 'tcc-field';
      const fActLbl = document.createElement('span');
      fActLbl.textContent = '⚡ 快捷键 / 按钮触发动作';
      const actSel = document.createElement('select');
      actSel.className = 'tcc-select';
      for (const opt of opts) {
        const o = document.createElement('option');
        o.value = opt.kind;
        o.textContent = opt.label;
        if (cfg.quickAction === opt.kind) o.selected = true;
        actSel.appendChild(o);
      }
      const actDesc = document.createElement('div');
      actDesc.className = 'tcc-desc';
      actDesc.textContent = curOpt.desc;
      actSel.addEventListener('change', () => {
        const nextKind = actSel.value as TroopQuickActionKind;
        this.game.updateTroopClassConfig(cls, { quickAction: nextKind });
        const matched = opts.find((o) => o.kind === nextKind);
        actDesc.textContent = matched?.desc ?? '';
        this.lastTroopBarKey = '';
        sound.playClick();
      });
      fAct.appendChild(fActLbl);
      fAct.appendChild(actSel);
      card.appendChild(fAct);
      card.appendChild(actDesc);

      // 3. Default starting order selector
      const fDef = document.createElement('label');
      fDef.className = 'tcc-field';
      const fDefLbl = document.createElement('span');
      fDefLbl.textContent = '📜 开局默认军令';
      const defSel = document.createElement('select');
      defSel.className = 'tcc-select';
      for (const ordId of meta.orders) {
        const om = TROOP_ORDER_META[ordId];
        const o = document.createElement('option');
        o.value = ordId;
        o.textContent = `${om.icon} ${om.label}`;
        if (cfg.defaultOrder === ordId) o.selected = true;
        defSel.appendChild(o);
      }
      defSel.addEventListener('change', () => {
        this.game.updateTroopClassConfig(cls, { defaultOrder: defSel.value as TroopOrder });
        this.lastTroopBarKey = '';
        sound.playClick();
      });
      fDef.appendChild(fDefLbl);
      fDef.appendChild(defSel);
      card.appendChild(fDef);

      // 4. Cavalry water-avoid toggle
      if (cls === 'cavalry') {
        const chkWrap = document.createElement('label');
        chkWrap.className = 'tcc-check';
        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.checked = cfg.autoAvoidWater !== false;
        chk.addEventListener('change', () => {
          this.game.updateTroopClassConfig('cavalry', { autoAvoidWater: chk.checked });
          sound.playClick();
        });
        const chkTxt = document.createElement('span');
        chkTxt.textContent = '🌊 侧翼包抄自动绕开水域（避开骑兵浅滩减速）';
        chkWrap.appendChild(chk);
        chkWrap.appendChild(chkTxt);
        card.appendChild(chkWrap);
      }

      // 5. Immediate live order pills + plant rally flag button
      const liveWrap = document.createElement('div');
      liveWrap.className = 'tcc-live';
      const liveLbl = document.createElement('div');
      liveLbl.className = 'tcc-live-lbl';
      liveLbl.textContent = '当前立即切换军令：';
      liveWrap.appendChild(liveLbl);

      const pillRow = document.createElement('div');
      pillRow.className = 'tcc-pills';
      for (const ordId of meta.orders) {
        const om = TROOP_ORDER_META[ordId];
        const pBtn = document.createElement('button');
        pBtn.type = 'button';
        pBtn.className = `tcc-order-pill${sum?.order === ordId ? ' active' : ''}`;
        pBtn.textContent = `${om.icon} ${om.shortLabel}`;
        pBtn.title = `${om.label}：${om.desc}`;
        pBtn.addEventListener('click', () => {
          this.game.setTroopClassOrder(cls, ordId);
          this.renderTroopConfigModal();
          this.lastTroopBarKey = '';
          this.lastFormationPopKey = '';
        });
        pillRow.appendChild(pBtn);
      }
      liveWrap.appendChild(pillRow);

      const plantBtn = document.createElement('button');
      plantBtn.type = 'button';
      plantBtn.className = 'tcc-plant-btn';
      plantBtn.textContent = `🚩 点图设【${meta.shortLabel}】集结旗`;
      plantBtn.addEventListener('click', () => {
        this.elModalTroopConfig.classList.add('hidden');
        this.syncSystemPause();
        this.game.armRallyPlacement(cls);
        this.lastTroopBarKey = '';
        this.lastPlacementKey = '';
        sound.playClick();
      });
      liveWrap.appendChild(plantBtn);
      card.appendChild(liveWrap);

      this.elTroopCfgCards.appendChild(card);
    }
  }

  private updatePlacementHintBar(): void {
    const sel = !this.isTitleVisible() ? this.game.selection : null;
    const rallyCls = !this.isTitleVisible() ? this.game.rallyPlacementClass : null;
    const amoveArmed = !this.isTitleVisible() && this.game.attackMoveArmed;
    if (!sel && !rallyCls && !amoveArmed) {
      if (this.lastPlacementKey !== 'hidden') {
        this.lastPlacementKey = 'hidden';
        this.elPlacementHintBar.classList.add('hidden');
        this.elPlacementHintBar.classList.remove(
          'above-squad',
          'above-tutorial',
          'avoid-inspector',
          'above-troop-bar'
        );
      }
      return;
    }

    const squadVisible = !this.elSquadBar.classList.contains('hidden');
    const tutVisible = !this.elTutorialBar.classList.contains('hidden');
    const inspVisible = !this.elInspector.classList.contains('hidden');
    const troopVisible = !this.elTroopCmdBar.classList.contains('hidden');
    const isRts2D = this.game.isRts2DMap();
    const en = getLocale() === 'en-US';
    const modeSig = amoveArmed
      ? 'amove'
      : rallyCls
      ? `rally:${rallyCls}`
      : `${sel!.kind}:${sel!.id}:${isRts2D ? 1 : 0}`;
    const key = `${modeSig}|${en ? 'en' : 'zh'}|${squadVisible ? 1 : 0}|${tutVisible ? 1 : 0}|${inspVisible ? 1 : 0}|${troopVisible ? 1 : 0}`;
    if (key === this.lastPlacementKey) return;
    this.lastPlacementKey = key;

    this.elPlacementHintBar.classList.remove('hidden');
    this.elPlacementHintBar.classList.toggle('above-troop-bar', troopVisible);
    this.elPlacementHintBar.classList.toggle('above-squad', squadVisible);
    this.elPlacementHintBar.classList.toggle('above-tutorial', !squadVisible && tutVisible);
    this.elPlacementHintBar.classList.toggle('avoid-inspector', !squadVisible && inspVisible);
    if (amoveArmed) {
      this.elPlacementHintText.textContent = en
        ? '⚔ Attack-Move · Left-click map or enemy to march & engage · Right-click/Esc cancel'
        : '⚔ 进军模式 · 左键点击地图或敌军率部出击 · 右键/Esc 取消';
    } else if (rallyCls) {
      const meta = TROOP_CLASS_META[rallyCls];
      this.elPlacementHintText.textContent = `🚩 点击战场任意格设立【${meta.shortLabel}】集结阵位 · 右键/Esc 取消`;
    } else if (sel!.kind === 'building') {
      const name = BUILDING_DEFS[sel!.id].name;
      this.elPlacementHintText.textContent = isRts2D
        ? en
          ? `🔨 Build ${name} · Only near your Citadel or captured Outposts · Shift chain · Right-click/Esc cancel`
          : `🔨 放置【${name}】 · 仅可建在我营或已占烽火据点附近 · Shift 连建 · 右键/Esc 取消`
        : `🔨 放置【${name}】 · 左键落子 · Shift 连建 · 右键/Esc 取消`;
    } else {
      const name = HERO_DEFS[sel!.id].name;
      this.elPlacementHintText.textContent = isRts2D
        ? en
          ? `⚔ Deploy ${name} · Place near Citadel/Outposts · Right-click map to march · Esc cancel`
          : `⚔ 部署【${name}】 · 可部署在我营或已占据点附近 · 右键/Esc 取消`
        : `⚔ 部署【${name}】 · 左键落子 · 右键/Esc 取消`;
    }
  }

  private updateSiegeBanner(): void {
    const show = !this.isTitleVisible() && this.game.gameMode === 'siege';
    if (!show) {
      if (this.lastSiegeKey !== 'hidden') {
        this.lastSiegeKey = 'hidden';
        this.elSiegeBanner.classList.add('hidden');
      }
      return;
    }
    const info = this.game.getSiegeHudInfo();
    const secInt = Math.ceil(info.timeRemaining);
    const cdInt = Math.ceil(info.tacticCooldown);
    const key = `${info.scenario.id}|${info.role}|${secInt}|${cdInt}|${info.tacticReady}|${info.fortifyLevel}|${info.canFortify}|${info.suspicion}`;
    if (key === this.lastSiegeKey) return;
    this.lastSiegeKey = key;

    this.elSiegeBanner.classList.remove('hidden');
    this.elSiegeBanner.classList.toggle('role-attacker', info.role === 'attacker');
    this.elSiegeCityBadge.textContent = `🏯 ${info.scenario.cityBadge} · ${
      info.role === 'defender' ? '守城' : '攻城'
    }`;
    this.elSiegeTimerTxt.textContent = `⏳ ${formatMinSec(secInt)}`;
    this.elSiegeTimerTxt.classList.toggle('urgent', secInt <= 30);

    this.elSiegeSuspicionPill.classList.toggle('hidden', !info.hasSuspicionWin);
    if (info.hasSuspicionWin) {
      this.elSiegeSuspicionPill.textContent = `🎵 疑虑 ${info.suspicion}%`;
    }

    this.elBtnSiegeTactic.disabled = !info.tacticReady;
    this.elBtnSiegeTactic.classList.toggle('ready', info.tacticReady);
    this.elBtnSiegeTactic.textContent = info.tacticReady
      ? `${info.tacticIcon} ${info.tacticName} [V]`
      : `${info.tacticIcon} ${info.tacticName} (${cdInt}s)`;
    this.elBtnSiegeTactic.title =
      info.role === 'defender'
        ? `${info.scenario.tactic.name} (快捷键 V)：${info.scenario.tactic.desc}`
        : `${info.scenario.attackerTactic.name} (快捷键 V)：${info.scenario.attackerTactic.desc}`;

    const showFortify = info.role === 'defender';
    this.elBtnSiegeFortify.classList.toggle('hidden', !showFortify);
    if (showFortify) {
      if (info.fortifyLevel >= 3) {
        this.elBtnSiegeFortify.disabled = true;
        this.elBtnSiegeFortify.classList.remove('ready');
        this.elBtnSiegeFortify.textContent = '🔨 满级 3/3';
        this.elBtnSiegeFortify.title = '城防加固已达最高等级（Lv.3 永久减伤 32%）';
      } else {
        this.elBtnSiegeFortify.disabled = !info.canFortify;
        this.elBtnSiegeFortify.classList.toggle('ready', info.canFortify);
        this.elBtnSiegeFortify.textContent = `🔨 固城 ${info.fortifyLevel}/3`;
        this.elBtnSiegeFortify.title = `消耗 ${info.fortifyGrain}粮/${info.fortifyIron}铁 + 1空闲工匠，城墙回血+18%并永久提升城墙护甲！`;
      }
    }
  }

  private updateBossHudBar(): void {
    const boss =
      !this.isTitleVisible() && this.game.outcome === 'playing'
        ? this.game.getActiveBoss()
        : null;
    if (!boss) {
      if (this.lastBossHudKey !== 'hidden') {
        this.lastBossHudKey = 'hidden';
        this.elBossHudBar.classList.add('hidden');
        this.elBossHudBar.classList.remove('enraged');
      }
      return;
    }

    const hpCur = Math.max(0, Math.ceil(boss.hp));
    const hpMax = Math.max(1, Math.ceil(boss.maxHp));
    const hpPct = Math.max(0, Math.min(100, (boss.hp / hpMax) * 100));
    const enraged = hpPct < 30 || Boolean(boss.bossChargeTimer && boss.bossChargeTimer > 0);
    const anchored = Boolean(boss.anchoredAtShore);
    const chargingName =
      boss.bossChargeTimer && boss.bossChargeTimer > 0 ? boss.bossChargeSkillName ?? '蓄力绝技' : '';
    const en = getLocale() === 'en-US';
    const bossTitle = en ? getEnemyKindLabel(boss.kind) : boss.name;
    const subtitle = chargingName
      ? en
        ? ` · ⚠ Charging [${localizeRuntimeText(chargingName)}] INTERRUPT!`
        : ` · ⚠ 蓄力【${chargingName}】可打断!`
      : this.game.campaign.isEndless
      ? en
        ? ` · Endless W${this.game.endlessWaveNum}`
        : ` · 无尽第${this.game.endlessWaveNum}波`
      : this.game.gameMode === 'trial'
      ? en
        ? ` · Trial ${Math.min(this.game.trialBossesTotal, this.game.bossesKilled + 1)}/${this.game.trialBossesTotal}`
        : ` · 试炼 ${Math.min(this.game.trialBossesTotal, this.game.bossesKilled + 1)}/${this.game.trialBossesTotal}`
      : '';

    let statusIcons = '';
    if (boss.statuses.fire > 0.1) statusIcons += '🔥';
    if (boss.statuses.lightning > 0.1) statusIcons += '⚡';
    if (boss.statuses.water > 0.1) statusIcons += '💧';
    if (boss.statuses.wind > 0.1) statusIcons += '🌪';
    if (boss.statuses.armorBreak > 0.1) statusIcons += '🛡';
    if (boss.statuses.charm > 0.1) statusIcons += '💖';

    const key = `${boss.uid}|${bossTitle}|${hpCur}|${hpMax}|${anchored}|${enraged}|${statusIcons}|${subtitle}`;
    if (key === this.lastBossHudKey) return;
    this.lastBossHudKey = key;

    this.elBossHudBar.classList.remove('hidden');
    this.elBossHudBar.classList.toggle('enraged', enraged);
    this.elBhbName.textContent = `${bossTitle}${subtitle}`;
    this.elBhbAnchor.classList.toggle('hidden', !anchored);
    this.elBhbFill.style.width = `${hpPct.toFixed(1)}%`;
    this.elBhbHp.textContent = `${hpCur}/${hpMax}`;
    this.elBhbStatuses.textContent = statusIcons;
    this.elBhbStatuses.classList.toggle('hidden', statusIcons.length === 0);
  }

  private updateDeployHoldBar(): void {
    const show = !this.isTitleVisible() && this.game.deploymentHoldActive;
    const en = getLocale() === 'en-US';
    const key = show ? (en ? 'en' : 'zh') : 'hidden';
    if (key === this.lastDeployHoldKey) return;
    this.lastDeployHoldKey = key;

    this.elDeployHoldBar.classList.toggle('hidden', !show);
    if (show) {
      this.elDeployHoldTxt.textContent = en
        ? '🛡 Pre-Battle Deployment Frozen · Place your first building, press Space/Enter, or click Start Now!'
        : '🛡 战前部署已冻结 · 放置首座建筑即开波，或按空格/回车/点击【⚔ 立即开战】随时迎敌！';
      this.elBtnReleaseDeployHold.textContent = en ? '⚔ Start Battle' : '⚔ 立即开战';
    }
  }

  private syncStageTopBarVisibility(): void {
    const anyVisible =
      !this.elDevEraBanner.classList.contains('hidden') ||
      !this.elWorldEventBar.classList.contains('hidden') ||
      !this.elDeployHoldBar.classList.contains('hidden') ||
      !this.elSiegeBanner.classList.contains('hidden') ||
      !this.elBossHudBar.classList.contains('hidden');
    this.elStageTopBar.classList.toggle('hidden', !anyVisible);
  }

  private updateSquadUi(): void {
    // 1. Update Control Group Pill Counts (F1 / F2 / F3 — counts BOTH living heroes + living soldiers!)
    const aliveHeroSet = new Set(this.game.heroes.filter((h) => h.hp > 0).map((h) => h.uid));
    const aliveAllySet = new Set(this.game.allies.filter((a) => a.hp > 0).map((a) => a.uid));
    const c1 =
      this.game.squadGroups[1].filter((uid) => aliveHeroSet.has(uid)).length +
      this.game.squadAllyGroups[1].filter((uid) => aliveAllySet.has(uid)).length;
    const c2 =
      this.game.squadGroups[2].filter((uid) => aliveHeroSet.has(uid)).length +
      this.game.squadAllyGroups[2].filter((uid) => aliveAllySet.has(uid)).length;
    const c3 =
      this.game.squadGroups[3].filter((uid) => aliveHeroSet.has(uid)).length +
      this.game.squadAllyGroups[3].filter((uid) => aliveAllySet.has(uid)).length;
    const cntKey = `${c1}|${c2}|${c3}`;
    if (cntKey !== this.lastGroupCountsKey) {
      this.lastGroupCountsKey = cntKey;
      const counts = [c1, c2, c3];
      counts.forEach((cnt, idx) => {
        const slot = idx + 1;
        const elCnt = document.getElementById(`sq-cnt-${slot}`);
        if (elCnt) elCnt.textContent = String(cnt);
        const pill = this.elSquadGroups.querySelector<HTMLButtonElement>(`.squad-pill[data-slot="${slot}"]`);
        if (pill) pill.classList.toggle('has-units', cnt > 0);
      });
    }

    // 2. Unified Hero + Soldier Army Command Bar (available across ALL modes when total >= 1)
    const isRts2D = this.game.isRts2DMap();
    const selectedHeroes = this.game.getSelectedHeroes();
    const selectedAllies = this.game.getSelectedAllies();
    const totalSel = selectedHeroes.length + selectedAllies.length;
    const shouldShow = !this.isTitleVisible() && totalSel >= 1;
    if (!shouldShow) {
      if (this.lastSquadKey !== '') {
        this.lastSquadKey = '';
        this.elSquadBar.classList.add('hidden');
      }
      return;
    }

    let infCnt = 0;
    let cavCnt = 0;
    let flyCnt = 0;
    for (const a of selectedAllies) {
      if (a.kind === 'sky_kite') flyCnt++;
      else if (a.kind === 'cavalry') cavCnt++;
      else infCnt++;
    }
    const en = getLocale() === 'en-US';
    const inspVisible = !this.elInspector.classList.contains('hidden');
    const enemyFound = !isRts2D || this.game.enemyBaseDiscovered;
    const sig = `${isRts2D ? 1 : 0}|${enemyFound ? 1 : 0}|${en ? 'en' : 'zh'}|${inspVisible ? 1 : 0}|${this.game.attackMoveArmed ? 1 : 0}|${infCnt}:${cavCnt}:${flyCnt}|${selectedHeroes
      .map((h) => `${h.uid}:${h.stance}:${h.rage >= 100 ? 1 : 0}`)
      .join(',')}`;
    if (sig === this.lastSquadKey) return;
    this.lastSquadKey = sig;

    this.elSquadBar.classList.remove('hidden');
    this.elSquadBar.classList.toggle('avoid-inspector', inspVisible);
    if (selectedHeroes.length > 0 && selectedAllies.length > 0) {
      this.elSquadCountLabel.textContent = en
        ? `🎖 ${selectedHeroes.length}H · ${selectedAllies.length}S`
        : `🎖 已选 ${selectedHeroes.length}将 · ${selectedAllies.length}兵`;
    } else if (selectedAllies.length > 0) {
      this.elSquadCountLabel.textContent = en
        ? `🎖 ${selectedAllies.length} Soldiers`
        : `🎖 已选 ${selectedAllies.length}名士兵`;
    } else {
      this.elSquadCountLabel.textContent = en
        ? `🎖 ${selectedHeroes.length} Heroes`
        : `🎖 已选 ${selectedHeroes.length}位名将`;
    }

    const base = import.meta.env.BASE_URL || './';
    const heroChips = selectedHeroes
      .slice(0, 4)
      .map((h) => {
        const def = HERO_DEFS[h.defId];
        return `<span class="squad-avatar-chip${h.stance === 'assault' ? ' assault' : ''}">
          <img src="${base}assets/portraits/${h.defId}.png" alt="${def.name}" />
          <span>${def.name}</span>
        </span>`;
      })
      .join('');
    const extraHeroesChip =
      selectedHeroes.length > 4
        ? `<span class="squad-soldier-pill">+${selectedHeroes.length - 4}将</span>`
        : '';
    const soldierParts: string[] = [];
    if (infCnt > 0) soldierParts.push(`🛡${infCnt}`);
    if (cavCnt > 0) soldierParts.push(`🐎${cavCnt}`);
    if (flyCnt > 0) soldierParts.push(`🦅${flyCnt}`);
    const soldierChip =
      soldierParts.length > 0
        ? `<span class="squad-soldier-pill">${soldierParts.join(' ')}</span>`
        : '';
    this.elSquadAvatars.innerHTML = `${heroChips}${extraHeroesChip}${soldierChip}`;

    this.elBtnSqAmove.classList.remove('hidden');
    this.elBtnSqAmove.classList.toggle('active', this.game.attackMoveArmed);
    this.elBtnSqAmove.textContent = en ? '⚔ Move' : '⚔ 进军';
    this.elBtnSqDefend.classList.remove('hidden');
    this.elBtnSqDefend.textContent = en ? '🏯 Defend' : '🏯 回防';
    this.elBtnSqAssault.classList.toggle('explore', isRts2D && !enemyFound);
    this.elBtnSqAssault.textContent = isRts2D
      ? enemyFound
        ? en
          ? '🔥 Assault'
          : '🔥 攻敌'
        : en
        ? '🧭 Explore Fog'
        : '🧭 探雾'
      : en
      ? '🔥 Charge K'
      : '🔥 冲锋 K';
    this.elBtnSqAssault.title = isRts2D
      ? enemyFound
        ? en
          ? 'Assault discovered Enemy Base (X / K)'
          : '率军直扑已探明敌军大营 (快捷键 X / K)'
        : en
        ? 'Enemy base hidden — march into unexplored fog to discover it (X / K)'
        : '敌营尚未探明：率军向未知迷雾推进侦察 (快捷键 X / K)'
      : en
      ? 'Charge selected army forward against enemy frontline & camp (X / K)'
      : '率所选名将与士兵全速冲锋压进推营 (快捷键 X / K)';
    this.elBtnSqGuard.textContent = en ? '🛡 Hold' : '🛡 固守';
    this.elBtnSqSkills.classList.toggle('hidden', selectedHeroes.length === 0);
    this.elBtnSqSkills.textContent = en ? '⚡ Ults' : '⚡ 齐放';
  }

  private updateBattleLog(): void {
    const entries = this.game.battleLog;
    const lastId = entries.length > 0 ? entries[entries.length - 1].id : 0;
    const loc = getLocale();
    const sig = `${entries.length}:${lastId}:${loc}`;
    if (sig === this.lastBattleLogKey) return;
    this.lastBattleLogKey = sig;

    const recent = entries.slice(-24);
    this.elBattleLog.innerHTML = recent
      .map(
        (e) =>
          `<div class="log-row ${e.kind}"><span class="log-time">[${e.timeStr}]</span><span class="log-msg">${localizeRuntimeText(e.text)}</span></div>`
      )
      .join('');
    this.elBattleLog.scrollTop = this.elBattleLog.scrollHeight;
  }

  private updateDpsOverlay(force: boolean): void {
    if (this.elDpsOverlay.classList.contains('hidden')) return;
    const now = performance.now();
    if (!force && now - this.lastDpsRenderMs < 200) return;
    this.lastDpsRenderMs = now;

    const base = import.meta.env.BASE_URL || './';
    const en = getLocale() === 'en-US';
    const sorted = [...this.game.heroes].sort((a, b) => b.damageDealt - a.damageDealt);
    const maxDmg = Math.max(1, sorted[0]?.damageDealt ?? 1);

    if (sorted.length === 0) {
      this.elDpsHeroList.innerHTML = `<div class="dps-empty">${
        en
          ? 'No heroes deployed yet — deploy heroes from the right [Heroes] tab.'
          : '当前场上暂无名将，请从右侧【三国名将】派遣出战。'
      }</div>`;
    } else {
      this.elDpsHeroList.innerHTML = sorted
        .map((h) => {
          const ht = getHeroText(h.defId);
          const dur = Math.max(1, this.game.getElapsedSec() - h.deployTime);
          const dps = Math.round(h.damageDealt / dur);
          const dmgPct = Math.max(3, Math.round((h.damageDealt / maxDmg) * 100));
          return `
            <div class="dps-row">
              <div class="dps-row-top">
                <span class="dps-hero-ident">
                  <img src="${base}assets/portraits/${h.defId}.png" alt="${ht.name}" />
                  <span>${ht.name}</span>
                </span>
                <span class="dps-nums">${
                  en
                    ? `${dps}/s · ${Math.round(h.damageDealt)} DMG · ${h.kills}K`
                    : `${dps}/s · ${Math.round(h.damageDealt)}伤 · ${h.kills}斩`
                }</span>
              </div>
              <div class="dps-bar-track"><div class="dps-bar-fill" style="width:${dmgPct}%"></div></div>
            </div>
          `;
        })
        .join('');
    }

    const rc = this.game.reactionCounts;
    this.elDpsReactions.innerHTML = `
      <div class="dps-react-chip"><span>${en ? '🔥 Wildfire' : '🔥 烈焰燎原'}</span><b>${rc.wildfire}</b></div>
      <div class="dps-react-chip"><span>${en ? '⚡ Electro-Chain' : '⚡ 感电连锁'}</span><b>${rc.electro}</b></div>
      <div class="dps-react-chip"><span>${en ? '💨 Scalding Steam' : '💨 滚烫蒸汽'}</span><b>${rc.steam}</b></div>
      <div class="dps-react-chip"><span>${en ? '🌪 Storm Vortex' : '🌪 雷暴聚怪'}</span><b>${rc.vortex}</b></div>
    `;
  }

  private updateQuickHeal(): void {
    const wounded = this.isTitleVisible() ? null : this.game.getMostWoundedHero();
    if (!wounded) {
      if (this.lastQuickHealKey !== 'hidden') {
        this.lastQuickHealKey = 'hidden';
        this.elBtnQuickHeal.classList.add('hidden');
      }
      return;
    }
    const en = getLocale() === 'en-US';
    const info = this.game.getHeroHealInfo(wounded.uid);
    const hpPct = Math.max(1, Math.round((wounded.hp / Math.max(1, wounded.maxHp)) * 100));
    const cdSec = info ? Math.ceil(info.cooldown) : 0;
    const key = `${wounded.uid}:${hpPct}:${info?.isHealing ? 1 : 0}:${info?.canHeal ? 1 : 0}:${cdSec}:${en ? 'en' : 'zh'}`;
    if (key === this.lastQuickHealKey) return;
    this.lastQuickHealKey = key;

    const ht = getHeroText(wounded.defId);
    const base = import.meta.env.BASE_URL || './';
    this.elBtnQuickHeal.classList.remove('hidden');
    this.elBtnQuickHeal.classList.toggle('ready', Boolean(info?.canHeal));
    this.elQuickHealAvatar.src = `${base}assets/portraits/${wounded.defId}.png`;
    this.elQuickHealName.textContent = en ? `💊 Heal ${ht.name} (${hpPct}%)` : `💊 急治 ${ht.name} (${hpPct}%)`;
    this.elQuickHealSub.textContent = info?.isHealing
      ? en
        ? '💚 Healing...'
        : '💚 军医救治中...'
      : info?.canHeal
      ? en
        ? `${info.grainCost}G/${info.coinsCost}C · 1-Click Heal`
        : `${info.grainCost}粮/${info.coinsCost}钱 · 一键急救`
      : localizeRuntimeText(info?.reason ?? (en ? 'Click to inspect' : '点击查看'));
  }

  private updateQuickSkills(): void {
    const en = getLocale() === 'en-US';
    const readyHeroes =
      this.isTitleVisible() || this.game.outcome !== 'playing'
        ? []
        : this.game.heroes.filter((h) => h.rage >= 100);
    const sig = `${en ? 'en' : 'zh'}|${readyHeroes.map((h) => `${h.uid}:${h.defId}`).join('|')}`;
    if (sig === this.lastQuickKey) return;
    this.lastQuickKey = sig;

    this.elQuickSkills.innerHTML = '';
    const base = import.meta.env.BASE_URL || './';
    for (const h of readyHeroes) {
      const ht = getHeroText(h.defId);
      const btn = document.createElement('button');
      btn.className = 'quick-skill-btn';
      btn.title = en ? `Cast ${ht.name} · ${ht.skillName}` : `一键释放 ${ht.name} · ${ht.skillName}`;
      btn.innerHTML = `
        <img src="${base}assets/portraits/${h.defId}.png" alt="${ht.name}" />
        <div class="qs-text">
          <b>${ht.name}</b>
          <span>${ht.skillName}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        sound.unlock();
        this.game.triggerHeroSkill(h.uid);
        this.lastQuickKey = '__dirty__';
        this.lastInspKey = '';
      });
      this.elQuickSkills.appendChild(btn);
    }
  }

  private updateStratagemStrip(): void {
    const ids = this.isTitleVisible() ? [] : Array.from(this.game.pickedStratagems);
    const loc = getLocale();
    const sig = `${loc}|${ids.join('|')}`;
    if (sig === this.lastStratKey) return;
    this.lastStratKey = sig;

    if (ids.length === 0) {
      this.elStratStrip.classList.add('hidden');
      this.elStratStrip.innerHTML = '';
      return;
    }
    this.elStratStrip.classList.remove('hidden');
    this.elStratStrip.innerHTML = ids
      .map((id) => {
        const s = STRATAGEM_POOL.find((x) => x.id === id);
        if (!s) return '';
        const st = getStratagemText(id);
        return `<span class="strat-pill" title="${st.desc}">✦ ${st.name}</span>`;
      })
      .join('');
  }

  private updateDeck(): void {
    const en = getLocale() === 'en-US';
    const selKey = this.game.selection
      ? `${this.game.selection.kind}:${this.game.selection.id}`
      : 'none';

    const isRts2D = this.game.isRts2DMap();
    const gCap = this.activeTab === 'buildings' && isRts2D ? this.game.getGranaryCapInfo() : null;
    const granarySig = gCap ? `|gcap:${gCap.current}/${gCap.maxCap}:${gCap.capturedTerritories}` : '';
    const stateSig =
      this.activeTab === 'buildings'
        ? BUILDING_LIST.map((b) => {
            const chk = this.game.canPlaceBuilding(b.id);
            return `${b.id}:${chk.ok ? 1 : chk.reason}`;
          }).join('|') + granarySig
        : this.activeTab === 'heroes'
        ? HERO_LIST.map((h) => {
            const chk = this.game.canPlaceHero(h.id);
            return `${h.id}:${chk.ok ? 1 : chk.reason}`;
          }).join('|')
        : RAID_LIST.map((r) => {
            const chk = this.game.canSendRaid(r.id);
            return `${r.id}:${chk.ok ? 1 : chk.reason}`;
          }).join('|');

    const fullKey = `${this.activeTab}|${en ? 'en' : 'zh'}|${selKey}|${stateSig}`;
    if (fullKey === this.lastDeckKey) return;
    this.lastDeckKey = fullKey;

    this.elCardDeck.innerHTML = '';
    const base = import.meta.env.BASE_URL || './';

    if (this.activeTab === 'buildings') {
      BUILDING_LIST.forEach((b, idx) => {
        const bt = getBuildingText(b.id);
        const check = this.game.canPlaceBuilding(b.id);
        const isSel = this.game.selection?.kind === 'building' && this.game.selection.id === b.id;
        const cardTag =
          b.id === 'granary' && gCap ? `🌾 ${gCap.current}/${gCap.maxCap}` : bt.roleTag;
        const costStr = en
          ? `${b.grainCost}G${b.ironCost > 0 ? `/${b.ironCost}I` : ''}`
          : `${b.grainCost}粮${b.ironCost > 0 ? `/${b.ironCost}铁` : ''}`;
        const card = this.createCardElement(
          `${base}assets/portraits/bld_${b.id}.png`,
          bt.name,
          cardTag,
          costStr,
          idx < 9 ? String(idx + 1) : undefined,
          isSel,
          check.ok ? undefined : check.reason ? localizeRuntimeText(check.reason) : undefined,
          () => this.selectBuildingCard(b.id),
          (ev) => {
            if (check.ok) this.onStartCardDrag?.(ev, 'building', b.id);
          },
          () => this.buildBuildingTooltipHtml(b.id, idx)
        );
        this.elCardDeck.appendChild(card);
      });
    } else if (this.activeTab === 'heroes') {
      HERO_LIST.forEach((h, idx) => {
        const ht = getHeroText(h.id);
        const check = this.game.canPlaceHero(h.id);
        const isSel = this.game.selection?.kind === 'hero' && this.game.selection.id === h.id;
        const elemTag = getElementLabel(h.element);
        const card = this.createCardElement(
          `${base}assets/portraits/${h.id}.png`,
          ht.name,
          `T${h.tier}·${elemTag}`,
          `${h.grainCost}/${h.ironCost}`,
          idx < 9 ? String(idx + 1) : undefined,
          isSel,
          check.ok ? undefined : check.reason ? localizeRuntimeText(check.reason) : undefined,
          () => this.selectHeroCard(h.id),
          (ev) => {
            if (check.ok) this.onStartCardDrag?.(ev, 'hero', h.id);
          },
          () => this.buildHeroTooltipHtml(h.id, idx)
        );
        this.elCardDeck.appendChild(card);
      });
    } else {
      RAID_LIST.forEach((r, idx) => {
        const check = this.game.canSendRaid(r.id);
        const imgPath = r.iconKey.startsWith('boss_')
          ? `${base}assets/bosses/${r.iconKey}.png`
          : `${base}assets/units/${r.iconKey}.png`;
        const card = this.createCardElement(
          imgPath,
          en ? localizeRuntimeText(r.shortName) : r.shortName,
          en ? localizeRuntimeText(r.incomeBadge) : r.incomeBadge,
          `${r.grainCost}/${r.ironCost}`,
          idx < 9 ? String(idx + 1) : undefined,
          false,
          check.ok ? undefined : check.reason ? localizeRuntimeText(check.reason) : undefined,
          () => {
            this.game.sendRaid(r.id);
            this.lastDeckKey = '';
          },
          () => undefined,
          () => this.buildRaidTooltipHtml(idx)
        );
        card.classList.add('raid-card');
        this.elCardDeck.appendChild(card);
      });
    }
  }

  private createCardElement(
    imgSrc: string,
    name: string,
    tag: string,
    cost: string,
    hotkey: string | undefined,
    selected: boolean,
    lockReason: string | undefined,
    onClick: () => void,
    onPointerDragStart: (ev: PointerEvent) => void,
    getTooltipHtml: () => string
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = `unit-card${selected ? ' selected' : ''}${lockReason ? ' locked' : ''}`;
    btn.innerHTML = `
      <div class="card-thumb-wrap">
        <img class="card-thumb" src="${imgSrc}" alt="${name}" loading="eager" draggable="false" />
        ${hotkey ? `<span class="card-hotkey">${hotkey}</span>` : ''}
        <span class="card-tag">${tag}</span>
      </div>
      <div class="card-meta">
        <span class="card-name">${name}</span>
        <span class="card-cost">${cost}</span>
      </div>
      ${lockReason ? `<div class="card-status">${lockReason}</div>` : ''}
    `;
    btn.addEventListener('pointerdown', (ev) => {
      if (ev.button === 0) {
        sound.unlock();
        this.hideTooltip('ui');
        onPointerDragStart(ev);
      }
    });
    btn.addEventListener('pointerenter', (ev) => {
      if (ev.pointerType === 'mouse') {
        this.showTooltipAt(ev.clientX, ev.clientY, getTooltipHtml(), 'ui');
      }
    });
    btn.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'mouse' && this.tooltipSource === 'ui') {
        this.showTooltipAt(ev.clientX, ev.clientY, getTooltipHtml(), 'ui');
      }
    });
    btn.addEventListener('pointerleave', () => {
      this.hideTooltip('ui');
    });
    btn.addEventListener('click', () => {
      sound.unlock();
      onClick();
    });
    return btn;
  }

  private selectBuildingCard(id: BuildingId): void {
    const check = this.game.canPlaceBuilding(id);
    if (!check.ok) {
      this.game.showToast(check.reason ?? '无法建造');
      return;
    }
    if (this.game.selection?.kind === 'building' && this.game.selection.id === id) {
      this.game.selection = null;
    } else {
      this.game.selection = { kind: 'building', id };
      this.game.inspect = null;
    }
    sound.playClick();
  }

  private selectHeroCard(id: HeroId): void {
    const check = this.game.canPlaceHero(id);
    if (!check.ok) {
      this.game.showToast(check.reason ?? '无法派遣');
      return;
    }
    if (this.game.selection?.kind === 'hero' && this.game.selection.id === id) {
      this.game.selection = null;
    } else {
      this.game.selection = { kind: 'hero', id };
      this.game.inspect = null;
      sound.playHeroVoice(id);
    }
    sound.playClick();
  }

  private updateComboSlots(): void {
    const en = getLocale() === 'en-US';
    const combos = this.game.getActiveCombos();
    const readyEnergy = this.game.comboEnergy >= 100;
    const sig = `${en ? 'en' : 'zh'}|${combos
      .map((c) => `${c.def.id}:${c.activeCount}/${c.def.heroes.length}:${readyEnergy && c.fullReady ? 'R' : 'W'}`)
      .join('|')}`;
    if (sig === this.lastComboKey) return;
    this.lastComboKey = sig;

    this.elComboSlots.innerHTML = '';
    for (const item of combos) {
      const ct = getComboText(item.def.id);
      const btn = document.createElement('button');
      const isReady = readyEnergy && item.fullReady;
      const reqFull = item.def.minCountForFull ?? item.def.heroes.length;
      btn.className = `combo-btn${item.fullReady ? ' linked' : ''}${isReady ? ' ready' : ''}`;
      btn.textContent = item.fullReady
        ? `${ct.name}`
        : `${ct.name}(${item.activeCount}/${reqFull})`;
      const tipHtml = `
        <div class="tt-head">
          <span class="tt-title">⚡ ${ct.name} · ${ct.ultName}</span>
          <span class="tt-tag">${item.activeCount}/${reqFull} ${en ? 'Deployed' : '名将在场'}</span>
        </div>
        <div class="tt-desc"><b>${en ? 'Heroes: ' : '所需名将：'}</b>${item.def.heroes
          .map((id) => getHeroText(id).name)
          .join(' + ')}</div>
        <div class="tt-desc"><b>${en ? 'Bond Passive: ' : '羁绊被动：'}</b>${ct.passiveDesc}</div>
        <div class="tt-synergy"><b>${en ? 'Grand Combo: ' : '合体大招：'}</b>${ct.ultDesc}</div>
      `;
      btn.addEventListener('pointerenter', (ev) => {
        if (ev.pointerType === 'mouse') this.showTooltipAt(ev.clientX, ev.clientY, tipHtml, 'ui');
      });
      btn.addEventListener('pointermove', (ev) => {
        if (ev.pointerType === 'mouse' && this.tooltipSource === 'ui') {
          this.showTooltipAt(ev.clientX, ev.clientY, tipHtml, 'ui');
        }
      });
      btn.addEventListener('pointerleave', () => this.hideTooltip('ui'));
      btn.addEventListener('click', () => {
        sound.unlock();
        this.game.triggerComboUltimate(item.def.id as ComboId);
      });
      this.elComboSlots.appendChild(btn);
    }
  }

  private updateInspector(): void {
    if (!this.game.inspect) {
      this.elInspector.classList.add('hidden');
      this.lastInspKey = '';
      return;
    }

    if (this.game.inspect.kind === 'building') {
      const info = this.game.getBuildingUpgradeInfo(this.game.inspect.uid);
      if (!info) {
        this.game.inspect = null;
        this.elInspector.classList.add('hidden');
        return;
      }
      const b = info.building;
      const curSpec = info.currentSpec;
      const en = getLocale() === 'en-US';
      const bt = getBuildingText(b.defId);
      const curTierTitle = bt.tierNames[Math.max(0, Math.min(3, b.level - 1))] ?? curSpec.title;
      const nextTierTitle = info.nextSpec
        ? bt.tierNames[Math.max(0, Math.min(3, info.nextSpec.level - 1))] ?? info.nextSpec.title
        : '';
      const base = import.meta.env.BASE_URL || './';
      this.elInspector.classList.remove('hidden');
      this.elInspAvatar.src = `${base}assets/portraits/bld_${b.defId}.png`;
      this.elInspTitle.textContent = curTierTitle;
      this.elInspBadge.textContent = `Lv.${b.level}/4`;
      this.elInspSub.textContent = curSpec.auraDetail
        ? `${localizeRuntimeText(curSpec.outputDetail)} · ${localizeRuntimeText(curSpec.auraDetail)}`
        : localizeRuntimeText(curSpec.outputDetail);
      this.elInspHpFill.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
      this.elInspHpTxt.textContent = `${Math.round(b.hp)}/${b.maxHp}`;
      this.elInspRageRow.classList.add('hidden');

      // Live Artisan Construction Progress Bar (updated in-place without recreating buttons!)
      if (info.isUpgrading) {
        const pct = Math.min(100, Math.round(info.progress * 100));
        this.elInspUpgradeProg.classList.remove('hidden');
        this.elInspUpLabel.textContent = en
          ? `🔨 Upgrading → Lv.${b.upgradeTargetLevel} ${nextTierTitle}`
          : `🔨 工匠扩建 → Lv.${b.upgradeTargetLevel} ${info.nextSpec?.title ?? ''}`;
        this.elInspUpPct.textContent = `${pct}%`;
        this.elInspUpFill.style.width = `${pct}%`;
        const upBtnLive = this.elInspActions.querySelector<HTMLButtonElement>('[data-role="upgrade"]');
        if (upBtnLive) {
          upBtnLive.textContent = en ? `🔨 Building ${pct}%` : `🔨 工匠施工中 ${pct}%`;
        }
      } else {
        this.elInspUpgradeProg.classList.add('hidden');
      }

      const repairCost = b.hp < b.maxHp ? Math.max(10, Math.round((b.maxHp - b.hp) * 0.08)) : 0;
      const needsRepair = b.hp < b.maxHp;
      const canRepair = needsRepair && this.game.grain >= repairCost;
      const availCoins = this.game.getAvailableCoins();
      const idleArt = this.game.getIdleArtisanCount();
      const hireInfo = this.game.getArtisanHireInfo();
      const c = info.cost;
      const gOk = !c || this.game.grain >= c.grain;
      const iOk = !c || this.game.iron >= c.iron;
      const cOk = !c || availCoins >= c.coins;
      const aOk = idleArt > 0;
      const techOk = !c || this.game.techLevel >= info.requiredTech;

      // Update repair cost text in-place when damaged so DOM buttons never churn!
      const repBtnLive = this.elInspActions.querySelector<HTMLButtonElement>('[data-role="repair"]');
      if (repBtnLive && needsRepair) {
        const nextRepTxt = en ? `Repair (${repairCost}G)` : `修理 (${repairCost}粮)`;
        if (repBtnLive.textContent !== nextRepTxt) repBtnLive.textContent = nextRepTxt;
        repBtnLive.disabled = !canRepair;
      }

      // Key strictly on discrete state & boolean affordability flags (ZERO per-frame DOM thrash at 2x/3x speed!)
      const trainPref = b.trainPref ?? 'auto';
      const showBarracksPref = b.defId === 'barracks' && this.game.isDualBaseMode();
      const reqBarracks = this.game.isBarracksRequiredForEngineers();
      const needsBarracks = reqBarracks && !this.game.hasPlayerBarracks();
      const artRoleName = reqBarracks ? (en ? 'Engineer' : '工程兵') : en ? 'Artisan' : '工匠';
      const key = `b:${b.uid}:${b.level}:${en ? 'en' : 'zh'}:${showBarracksPref ? trainPref : ''}:${needsBarracks ? 1 : 0}:${info.isUpgrading ? 1 : 0}:${info.canUpgrade ? 1 : 0}:${info.needsArtisan ? 1 : 0}:${gOk ? 1 : 0}:${iOk ? 1 : 0}:${cOk ? 1 : 0}:${aOk ? 1 : 0}:${techOk ? 1 : 0}:${needsRepair ? 1 : 0}:${canRepair ? 1 : 0}:${hireInfo.canHire ? 1 : 0}:${hireInfo.affordable ? 1 : 0}`;
      if (key === this.lastInspKey) return;
      this.lastInspKey = key;

      // 4-Tier Visual & Output Comparison Card
      this.elInspTierCompare.classList.remove('hidden');
      if (c && info.nextSpec) {
        const gCls = gOk ? 'ok' : 'lack';
        const iCls = iOk ? 'ok' : 'lack';
        const cCls = cOk ? 'ok' : 'lack';
        const aCls = aOk && !needsBarracks ? 'ok' : 'lack';
        const techLock = !techOk
          ? `<span class="lack">${en ? `🔒Req T${info.requiredTech}` : `🔒需主营T${info.requiredTech}`}</span>`
          : '';
        const artCostHtml = needsBarracks
          ? `<span class="lack">${en ? '🔒Need Barracks (Eng.)' : '🔒需建行军兵营(工程兵)'}</span>`
          : `<span class="${aCls}">👷1${en ? ` ${artRoleName}` : artRoleName} (${c.craftTimeSec}s)</span>`;
        this.elInspTierCompare.innerHTML = `
          <div class="tier-cmp-row">
            <div class="tier-box cur">
              <span class="tier-lv">Lv.${curSpec.level} ${curTierTitle}</span>
              <span class="tier-out">${localizeRuntimeText(curSpec.outputBadge)}</span>
            </div>
            <span class="tier-arrow">➔</span>
            <div class="tier-box nxt">
              <span class="tier-lv">Lv.${info.nextSpec.level} ${nextTierTitle}</span>
              <span class="tier-out">${localizeRuntimeText(info.nextSpec.outputBadge)}</span>
            </div>
          </div>
          ${
            info.nextSpec.auraDetail
              ? `<div class="tier-cmp-aura">✨ ${en ? 'Tier Aura: ' : '进阶光环：'}${localizeRuntimeText(info.nextSpec.auraDetail)}</div>`
              : ''
          }
          <div class="tier-cmp-cost">
            <span class="${gCls}">🌾${c.grain}</span>
            ${c.iron > 0 ? `<span class="${iCls}">⚒${c.iron}</span>` : ''}
            ${
              c.coins > 0
                ? `<span class="${cCls}">💰${c.coins}</span>`
                : `<span class="ok">${en ? '💰Free' : '💰免钱'}</span>`
            }
            ${artCostHtml}
            ${techLock}
          </div>
        `;
      } else {
        this.elInspTierCompare.innerHTML = `
          <div class="tier-max-card">👑 ${en ? 'Max Tier' : '终阶满级'} · ${curTierTitle} (${localizeRuntimeText(curSpec.outputBadge)})</div>
        `;
      }

      this.elInspActions.innerHTML = '';
      if (showBarracksPref) {
        const trainRow = document.createElement('div');
        trainRow.className = 'insp-train-row';
        const lbl = document.createElement('span');
        lbl.className = 'insp-train-lbl';
        lbl.textContent = en ? 'Train' : '训练兵种';
        trainRow.appendChild(lbl);

        const prefs: Array<{ id: 'auto' | 'infantry' | 'cavalry'; text: string; tip: string }> = [
          {
            id: 'auto',
            text: en ? 'Auto' : '自动',
            tip: en
              ? 'Auto-train unit by barracks tier (Lv.1-2 Infantry, Lv.3-4 Cavalry)'
              : '按兵营阶位自动训练对应兵种（1–2阶步兵，3–4阶铁骑）'
          },
          {
            id: 'infantry',
            text: en ? '🛡 Inf.' : '🛡 步兵',
            tip: en
              ? 'Focus on Infantry squads (ideal for Hold/Frontline)'
              : '专注训练步兵方阵（适配步兵固守/推进军令）'
          },
          {
            id: 'cavalry',
            text: en ? '🐎 Cav.' : '🐎 骑兵',
            tip: en
              ? 'Focus on Cavalry raiders (trains light cavalry even at Lv.1-2)'
              : '专注训练铁骑兵（1–2阶亦可立即出轻骑兵绕袭！）'
          }
        ];
        for (const p of prefs) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `insp-train-btn ${p.id}${trainPref === p.id ? ' active' : ''}`;
          btn.textContent = p.text;
          btn.title = p.tip;
          btn.addEventListener('click', () => {
            sound.unlock();
            this.game.setBarracksTrainPref(b.uid, p.id);
            this.lastInspKey = '';
            sound.playClick();
          });
          trainRow.appendChild(btn);
        }
        this.elInspActions.appendChild(trainRow);
      }
      if (c && info.nextSpec) {
        const upBtn = document.createElement('button');
        upBtn.className = `insp-btn gold full${needsBarracks && !info.isUpgrading ? ' locked-hint' : ''}`;
        upBtn.dataset.role = 'upgrade';
        // Keep clickable when blocked by missing Barracks so clicking displays the clear Barracks guidance toast!
        upBtn.disabled = needsBarracks && !info.isUpgrading ? false : !info.canUpgrade;
        upBtn.textContent = info.isUpgrading
          ? en
            ? `🔨 Building ${Math.round(info.progress * 100)}%`
            : `🔨 ${artRoleName}施工中 ${Math.round(info.progress * 100)}%`
          : needsBarracks
          ? en
            ? '🔒 Build Barracks First'
            : '🔒 需建行军兵营'
          : info.canUpgrade
          ? en
            ? `⬆ Upgrade to Lv.${c.toLevel}`
            : `⬆ 派遣${artRoleName}进阶 Lv.${c.toLevel}`
          : `⬆ ${localizeRuntimeText(info.reason ?? (en ? 'Unavailable' : '暂不可进阶'))}`;
        if (needsBarracks) {
          upBtn.title = t('barracks.needForUpgrade');
        }
        upBtn.addEventListener('click', () => {
          this.game.upgradeBuilding(b.uid);
          this.lastInspKey = '';
          this.lastArtisanKey = '';
        });
        this.elInspActions.appendChild(upBtn);

        // Quick "+招募工程兵/工匠" button right inside inspector when all engineers are busy!
        if (!needsBarracks && info.needsArtisan && hireInfo.canHire) {
          const hireBtn = document.createElement('button');
          hireBtn.className = 'insp-btn cyan full';
          hireBtn.disabled = !hireInfo.affordable;
          hireBtn.textContent = en
            ? `+👷 Hire ${artRoleName} (${hireInfo.grain}G/${hireInfo.coins}C)`
            : `+👷 招募${artRoleName} (${hireInfo.grain}粮/${hireInfo.coins}钱)`;
          hireBtn.addEventListener('click', () => {
            this.game.hireArtisan();
            this.lastInspKey = '';
            this.lastArtisanKey = '';
          });
          this.elInspActions.appendChild(hireBtn);
        }
      }

      const repBtn = document.createElement('button');
      repBtn.className = 'insp-btn';
      repBtn.dataset.role = 'repair';
      repBtn.disabled = !canRepair;
      repBtn.textContent = !needsRepair
        ? en
          ? 'Full HP'
          : '满耐久'
        : en
        ? `Repair (${repairCost}G)`
        : `修理 (${repairCost}粮)`;
      repBtn.addEventListener('click', () => {
        this.game.repairBuilding(b.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(repBtn);

      const sellBtn = document.createElement('button');
      sellBtn.className = 'insp-btn primary';
      sellBtn.textContent = en ? 'Sell (70%)' : '变卖 (返70%)';
      sellBtn.addEventListener('click', () => {
        this.game.sellBuilding(b.uid);
      });
      this.elInspActions.appendChild(sellBtn);
    } else if (this.game.inspect.kind === 'bridge') {
      const bridgeId = this.game.inspect.id;
      const br = this.game.bridges.find((x) => x.id === bridgeId);
      if (!br) {
        this.game.inspect = null;
        this.elInspector.classList.add('hidden');
        return;
      }
      const en = getLocale() === 'en-US';
      const base = import.meta.env.BASE_URL || './';
      const brFog = this.game.isFogActive() ? this.game.getFogAtCell(br.row, br.col) : 2;
      const effState =
        br.state === 'repairing' && br.repairingSide === 'enemy' && brFog < 2 ? 'destroyed' : br.state;
      const hpRatio = Math.max(0, Math.min(1, br.hp / Math.max(1, br.maxHp)));
      const repPct = Math.min(100, Math.round(br.repairProgress * 100));

      this.elInspector.classList.remove('hidden');
      this.elInspAvatar.src = `${base}assets/portraits/bld_barricade.png`;
      this.elInspTitle.textContent = `🌉 ${en ? br.nameEn : br.nameZh}`;
      this.elInspBadge.textContent =
        effState === 'intact'
          ? en
            ? 'Intact'
            : '完好通车'
          : effState === 'damaged'
          ? en
            ? 'Damaged'
            : '受损警戒'
          : effState === 'repairing'
          ? en
            ? `Repairing ${repPct}%`
            : `🔨 抢修 ${repPct}%`
          : en
          ? '💥 Destroyed'
          : '💥 已断桥';
      this.elInspSub.textContent =
        effState === 'destroyed'
          ? en
            ? 'River crossing severed — ground armies blocked until rebuilt by an Engineer.'
            : '桥体坍塌断绝陆路！需派【👷 工程兵】抵岸抢修恢复通车；🦅 天工火鸢可凌空飞越。'
          : effState === 'repairing'
          ? en
            ? `${br.repairingSide === 'enemy' ? 'Enemy' : 'Allied'} engineers reconstructing bridge (${repPct}%).`
            : `${br.repairingSide === 'enemy' ? '敌方' : '我方'}工程兵正在搭架抢修（${repPct}%）！`
          : en
          ? 'Strategic river bridge (+8% speed). Attack to sever enemy land routes!'
          : '战略渡河咽喉（陆军全速通行 +8%）；炸毁此桥可彻底阻断敌方陆路进犯！';
      this.elInspHpFill.style.width = `${hpRatio * 100}%`;
      this.elInspHpTxt.textContent = `${Math.max(0, Math.round(br.hp))}/${br.maxHp}`;
      this.elInspRageRow.classList.add('hidden');

      if (effState === 'repairing') {
        this.elInspUpgradeProg.classList.remove('hidden');
        this.elInspUpLabel.textContent =
          br.repairingSide === 'enemy'
            ? en
              ? '⚠ Enemy Rebuilding Bridge'
              : '⚠ 敌军抢修桥梁中'
            : en
            ? '🔨 Engineer Rebuilding Bridge'
            : '🔨 我方工程兵修桥中';
        this.elInspUpPct.textContent = `${repPct}%`;
        this.elInspUpFill.style.width = `${repPct}%`;
      } else {
        this.elInspUpgradeProg.classList.add('hidden');
      }

      const gOk = this.game.grain >= BRIDGE_REPAIR_GRAIN;
      const iOk = this.game.iron >= BRIDGE_REPAIR_IRON;
      const hasBar = this.game.hasPlayerBarracks();
      const idleEng = this.game.getIdleArtisanCount();
      const brKey = `br:${br.id}:${effState}:${br.repairingSide ?? ''}:${gOk ? 1 : 0}:${iOk ? 1 : 0}:${hasBar ? 1 : 0}:${idleEng > 0 ? 1 : 0}:${en ? 'en' : 'zh'}`;
      if (brKey === this.lastInspKey) return;
      this.lastInspKey = brKey;

      this.elInspTierCompare.classList.remove('hidden');
      this.elInspTierCompare.innerHTML = `
        <div class="tier-cmp-cost">
          <span class="${gOk ? 'ok' : 'lack'}">🌾${BRIDGE_REPAIR_GRAIN}</span>
          <span class="${iOk ? 'ok' : 'lack'}">⚒${BRIDGE_REPAIR_IRON}</span>
          <span class="${hasBar && idleEng > 0 ? 'ok' : 'lack'}">${hasBar ? `👷空闲工程兵 ${idleEng}` : '🔒需行军兵营'}</span>
        </div>
      `;

      this.elInspActions.innerHTML = '';
      if (effState === 'intact' || effState === 'damaged' || (effState === 'repairing' && br.repairingSide === 'enemy')) {
        const atkBtn = document.createElement('button');
        atkBtn.className = 'insp-btn primary full';
        atkBtn.textContent = en ? '🔥 Focus Fire & Destroy Bridge' : '🔥 集火炸桥（断敌陆路）';
        atkBtn.addEventListener('click', () => {
          sound.unlock();
          this.game.commandSelectedArmyAttackBridge(br.id);
          this.lastInspKey = '';
        });
        this.elInspActions.appendChild(atkBtn);
      }
      if (effState === 'destroyed' || effState === 'damaged') {
        const repBrBtn = document.createElement('button');
        repBrBtn.className = 'insp-btn gold full';
        repBrBtn.textContent = en
          ? `🔨 Send Engineer to Repair (${BRIDGE_REPAIR_GRAIN}G ${BRIDGE_REPAIR_IRON}I)`
          : `🔨 派工程兵修桥 (${BRIDGE_REPAIR_GRAIN}粮 ${BRIDGE_REPAIR_IRON}铁)`;
        repBrBtn.addEventListener('click', () => {
          sound.unlock();
          this.game.orderRepairBridge(br.id);
          this.lastInspKey = '';
        });
        this.elInspActions.appendChild(repBrBtn);
      }
    } else {
      this.elInspUpgradeProg.classList.add('hidden');
      this.elInspTierCompare.classList.add('hidden');
      const h = this.game.heroes.find((x) => x.uid === this.game.inspect!.uid);
      if (!h) {
        this.game.inspect = null;
        this.elInspector.classList.add('hidden');
        return;
      }
      const ht = getHeroText(h.defId);
      const en = getLocale() === 'en-US';
      const healInfo = this.game.getHeroHealInfo(h.uid);
      const hpRatio = h.hp / Math.max(1, h.maxHp);
      const healthTag = healInfo?.inMedicalCamp
        ? en
          ? '🏥 Medical Camp'
          : '🏥 医馆休整'
        : healInfo?.isHealing
        ? en
          ? '💚 Healing'
          : '💚 救治中'
        : hpRatio <= 0.45
        ? en
          ? '🚨 Critical'
          : '🚨 危急'
        : hpRatio < 0.8
        ? en
          ? '🟠 Wounded'
          : '🟠 负伤'
        : en
        ? '💚 Healthy'
        : '💚 健康';
      const base = import.meta.env.BASE_URL || './';
      this.elInspector.classList.remove('hidden');
      this.elInspAvatar.src = `${base}assets/portraits/${h.defId}.png`;
      this.elInspTitle.textContent = `${ht.name} · ${ht.title}`;
      this.elInspBadge.textContent = `${
        h.stance === 'guard' ? (en ? '[Hold]' : '【固守】') : en ? '[Assault]' : '【突击】'
      } · ${healthTag}`;
      this.elInspSub.textContent = h.stance === 'guard' ? ht.guardDesc : ht.assaultDesc;
      this.elInspHpFill.style.width = `${Math.max(0, hpRatio * 100)}%`;
      this.elInspHpTxt.textContent = `${Math.round(h.hp)}/${h.maxHp}`;
      this.elInspRageRow.classList.remove('hidden');
      this.elInspRageFill.style.width = `${Math.min(100, h.rage)}%`;
      this.elInspRageTxt.textContent = `${Math.floor(h.rage)}/100`;

      const ready = h.rage >= 100;
      const moveCd = Math.ceil(this.game.heroMoveCooldowns[h.uid] ?? 0);
      const isMoving = this.game.repositionHeroUid === h.uid;
      const healCd = Math.ceil(healInfo?.cooldown ?? 0);
      const key = `h:${h.uid}:${h.stance}:${ready}:${h.autoSkill}:${moveCd}:${isMoving}:${healInfo?.canHeal}:${healInfo?.isHealing}:${healInfo?.needsHeal}:${healInfo?.inMedicalCamp}:${healCd}:${en ? 'en' : 'zh'}`;
      if (key === this.lastInspKey) return;
      this.lastInspKey = key;

      this.elInspActions.innerHTML = '';

      // Prominent Military Medic Heal button (Shortcut: H when wounded hero is selected!)
      if (healInfo) {
        const healBtn = document.createElement('button');
        healBtn.className = `insp-btn heal full${healInfo.isCritical && healInfo.canHeal ? ' critical-pulse' : ''}`;
        healBtn.disabled = !healInfo.canHeal;
        healBtn.title = en
          ? `Costs ${healInfo.grainCost}G / ${healInfo.coinsCost}C — restores ${healInfo.healAmount} HP over 2.6s (Hotkey H)`
          : `消耗 ${healInfo.grainCost} 粮草 / ${healInfo.coinsCost} 钱财，2.6秒内恢复 ${healInfo.healAmount} 生命（快捷键 H）`;
        healBtn.textContent = healInfo.isHealing
          ? en
            ? '💚 Medic Healing...'
            : '💚 军医救治中...'
          : healInfo.canHeal
          ? en
            ? `💊 Field Heal [H] (${healInfo.grainCost}G/${healInfo.coinsCost}C)`
            : `💊 军医医治 [H] (${healInfo.grainCost}粮/${healInfo.coinsCost}钱)`
          : `💊 ${localizeRuntimeText(healInfo.reason ?? (en ? 'Full HP' : '血量充足'))}`;
        healBtn.addEventListener('click', () => {
          this.game.healHero(h.uid);
          this.lastInspKey = '';
          this.lastQuickHealKey = '';
        });
        this.elInspActions.appendChild(healBtn);
      }

      const stanceBtn = document.createElement('button');
      stanceBtn.className = 'insp-btn gold';
      stanceBtn.textContent =
        h.stance === 'guard'
          ? en
            ? 'Switch to [Assault]'
            : '切为【突击】'
          : en
          ? 'Switch to [Hold]'
          : '切为【固守】';
      stanceBtn.addEventListener('click', () => {
        this.game.toggleHeroStance(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(stanceBtn);

      const skillBtn = document.createElement('button');
      skillBtn.className = 'insp-btn primary';
      skillBtn.disabled = !ready;
      skillBtn.textContent = ready
        ? en
          ? `Cast: ${ht.skillName}`
          : `释放: ${ht.skillName}`
        : en
        ? `${ht.skillName} (Charging)`
        : `${ht.skillName} (蓄怒中)`;
      skillBtn.addEventListener('click', () => {
        this.game.triggerHeroSkill(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(skillBtn);

      const moveBtn = document.createElement('button');
      moveBtn.className = `insp-btn cyan${isMoving ? ' active' : ''}`;
      moveBtn.disabled = moveCd > 0;
      moveBtn.title = en
        ? 'Reposition free to an open tile, or swap places with another hero (Shift+M)'
        : '零消耗移动至空地，或点击另一位友方名将互换阵位 (快捷键 M)';
      moveBtn.textContent = isMoving
        ? en
          ? '📍 Pick Target Tile...'
          : '📍 点选目标格...'
        : moveCd > 0
        ? en
          ? `📍 Reposition (${moveCd}s)`
          : `📍 移位 (${moveCd}s)`
        : en
        ? '📍 Reposition / Swap'
        : '📍 移形换位';
      moveBtn.addEventListener('click', () => {
        this.game.startRepositionHero(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(moveBtn);

      const autoBtn = document.createElement('button');
      autoBtn.className = 'insp-btn';
      autoBtn.textContent = en
        ? `Auto Ult: ${h.autoSkill ? 'ON' : 'OFF'}`
        : `自动放技: ${h.autoSkill ? '开' : '关'}`;
      autoBtn.addEventListener('click', () => {
        this.game.toggleHeroAutoSkill(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(autoBtn);

      const retBtn = document.createElement('button');
      retBtn.className = 'insp-btn';
      retBtn.textContent = en ? 'Retreat (50% Refund)' : '撤退整备 (返50%)';
      retBtn.addEventListener('click', () => {
        this.game.retreatHero(h.uid);
      });
      this.elInspActions.appendChild(retBtn);
    }
  }
}
