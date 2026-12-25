import {
  ACHIEVEMENT_DEFS,
  AchievementCategory,
  AchievementDef
} from '../data/achievements';
import {
  BUILDING_DEFS,
  BUILDING_LIST,
  BUILDING_TIERS,
  DIFFICULTY_LIST,
  DifficultyMode,
  getDifficultyConfig
} from '../data/buildings';
import {
  ALL_STORY_CAMPAIGN_IDS,
  CAMPAIGNS,
  MAP_THEME_DEFS,
  MAP_THEME_LIST,
  TERRAIN_META
} from '../data/campaigns';
import { COMBO_DEFS } from '../data/combos';
import { ENDGAME_CHALLENGES } from '../data/endgameChallenges';
import { getStreakDamageBonusPct } from '../hud/viewModel';
import { DEV_MAP_ARCHETYPE_MAP, DEV_MAP_ARCHETYPES } from '../data/devMapGenerator';
import {
  FORGE_COST_COINS,
  GEAR_LIST,
  GEAR_RARITY_META,
  GearDef,
  GearSlot,
  getGearDef
} from '../data/equipment';
import { HeroVoiceDef } from '../data/heroVoices';
import { HERO_DEFS, HERO_LIST } from '../data/heroes';
import {
  getSiegeScenario,
  SIEGE_SCENARIO_LIST,
  SiegeRole,
  SiegeScenarioId
} from '../data/siegeScenarios';
import { STRATAGEM_POOL } from '../data/stratagems';
import { BGM_THEME_LABELS, BgmTheme, resolveStageBgmTheme, sound } from '../engine/audio';
import {
  FORMATION_PRESET_LIST,
  FORMATION_PRESETS,
  GameEngine,
  STAGE_H,
  TROOP_CLASS_META,
  TROOP_ORDER_META,
  TROOP_QUICK_ACTION_OPTIONS,
  VIEW_W
} from '../engine/game';
import {
  isOnlinePvpMode,
  isPvpMode,
  MapTheme,
  PVP_EMOTE_LIST,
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
  BattleLootSummary,
  DAILY_SUPPLY_BASE_COINS,
  DAILY_SUPPLY_BASE_IRON,
  exportSaveJsonFileContent,
  importSaveJsonFileContent,
  RenderQuality,
  saveStore
} from '../engine/storage';
import { applyI18nToDocument, getLocale, onLocaleChange, setLocale, t } from '../i18n';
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
import type { EndgameChallengeId } from '../platform/wxBridge';
import { assets } from '../render/assets';
import {
  ArmySelectClassId,
  BuildingId,
  CampaignId,
  ComboId,
  DevMapArchetypeId,
  HeroId,
  MandatePickerOption,
  TerrainType,
  TroopClassId,
  TroopOrder,
  TroopQuickActionKind
} from '../types';

const MOBILE_PREFS_KEY = 'sanguo_td_mobile_prefs_v2';
const MOBILE_MODE_GUIDE_STORAGE_PREFIX = 'sanguo_td_v4_guide_seen_';
type MobileCodexTabId = 'elements' | 'boss' | 'specialists' | 'hotkeys';
const ALL_GEAR_SLOTS: readonly GearSlot[] = ['weapon', 'armor', 'relic'];
const ERA_ROMAN = ['', 'Ⅰ 拓荒开垦', 'Ⅱ 招兵买马', 'Ⅲ 攻城略地'] as const;
const RANDOM_LORD_TITLES_ZH = [
  '逍遥侯',
  '破虏将军',
  '锦帆游侠',
  '卧龙居士',
  '镇北将军',
  '沧海霸主',
  '铁血都督',
  '凌烟阁主',
  '平西大将',
  '凤雏先生'
] as const;
const RANDOM_LORD_TITLES_EN = [
  'Sky Lord',
  'Iron Duke',
  'Jade Warden',
  'Storm General',
  'Sea Hegemon',
  'Dragon Sage',
  'North Marshal',
  'Phoenix Lord'
] as const;

const MAP_THUMB_FILES: Record<MapTheme, string> = {
  loess_pass: 'assets/map/battlefield_base.jpg',
  mountain_valley: 'assets/map/mountain_valley.jpg',
  yangtze_river: 'assets/map/yangtze_river.jpg',
  frontier_bastion: 'assets/map/frontier_bastion.jpg'
};

type LobbyModeTab = 'defense' | 'development' | 'pvp' | 'trial' | 'siege';

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export interface MobilePrefs {
  autoFollow: boolean;
  powerSave: boolean;
}

export function loadMobilePrefs(): MobilePrefs {
  try {
    const raw = window.localStorage.getItem(MOBILE_PREFS_KEY);
    if (!raw) return { autoFollow: true, powerSave: false };
    const parsed = JSON.parse(raw) as Partial<MobilePrefs>;
    return {
      autoFollow: parsed.autoFollow !== undefined ? Boolean(parsed.autoFollow) : true,
      powerSave: Boolean(parsed.powerSave)
    };
  } catch {
    return { autoFollow: true, powerSave: false };
  }
}

export function saveMobilePrefs(prefs: MobilePrefs): void {
  try {
    window.localStorage.setItem(MOBILE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors in private browsing
  }
}

export class MobileHudManager {
  private activeTab: 'buildings' | 'heroes' | 'raids' = 'buildings';
  private mpDifficulty: 'normal' | 'hard' = 'normal';
  private mpVariant: PvpModeVariant = 'skirmish';
  private selectedMapTheme: MapTheme = 'frontier_bastion';
  private selectedDevMapArchetype: DevMapArchetypeId = 'random';
  private currentLobbyMode: LobbyModeTab = 'defense';
  private selectedSiegeId: SiegeScenarioId = 'hefei_215';
  private selectedSiegeRole: SiegeRole = 'defender';
  private siegeMatchKind: 'pvc' | 'pvp' = 'pvc';
  private armoryHeroId: HeroId = 'guanyu';

  private mp: MultiplayerManager | null = null;
  private mpLoadPromise: Promise<MultiplayerManager> | null = null;
  private codexTab: MobileCodexTabId = 'elements';
  private lastUndoBuildKey = '';
  private lastSmartUltKey = '';
  private lastKillSpreeShown = 0;
  private modeGuideMode: 'development' | 'siege' | null = null;
  private modeGuideHideAtMs = 0;
  private lastModeGuideSec = -1;
  private lastDeckKey = '';
  private lastComboKey = '';
  private lastInspKey = '';
  private lastRatesKey = '';
  private lastQuickKey = '__dirty__';
  private lastQuickHealKey = '';
  private lastStratKey = '';
  private lastEmoteKey = '';
  private lastDevEraKey = '';
  private lastSiegeHudKey = '';
  private lastBossHudKey = '';
  private lastZoomUiKey = '';
  private lastStrategyKey = '__dirty__';
  private lastSpyIntelKey = '__dirty__';
  private lastPlacementHintKey = '__dirty__';
  private lastTroopBarKey = '__dirty__';
  private lastMobileArmyKey = '__dirty__';
  private lastReconStatusKey = '__dirty__';
  private lastWorldEventKey = '__dirty__';
  private lastDeployHoldKey = '__dirty__';
  private charterManuallyOpened = false;
  private resultModalSettled = false;
  private postChibiRecoVisibleForResult = false;
  private lobbyToastTimer: number | null = null;
  private spyIntelDismissedAt = -1;
  private lastAutoSiegeKey = '';
  private lastTutorialKey = '';
  private lastEarlyKey = '';
  private lastQuickUpgradeKey = '';
  private lastRaidLane = -99;
  private lastStreakShown = 0;
  private resetConfirmArmed = false;
  private guestGateDismissed = false;
  private requiredGateAutoShown = false;
  private voiceSubtitleTimer: number | null = null;
  private quickHealUid: number | null = null;
  private achFilter: 'all' | AchievementCategory = 'all';
  private achToastActive = false;
  private achToastTimer: number | null = null;

  prefs: MobilePrefs = loadMobilePrefs();
  private autoFollowPausedSec = 0;

  // Stage / Canvas refs
  private canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  private stageWrap = document.getElementById('stage-wrap') as HTMLElement;
  private stageCanvasFrame = document.getElementById('stage-canvas-frame') as HTMLElement;
  private elBossHudBar = document.getElementById('boss-hud-bar')!;
  private elBhbName = document.getElementById('bhb-name')!;
  private elBhbAnchor = document.getElementById('bhb-anchor')!;
  private elBhbFocus = document.getElementById('bhb-focus')!;
  private elBhbFill = document.getElementById('bhb-fill')!;
  private elBhbHp = document.getElementById('bhb-hp')!;
  private elBhbStatuses = document.getElementById('bhb-statuses')!;

  // Top HUD refs
  private elGrain = document.getElementById('hud-grain')!;
  private elGrainRate = document.getElementById('hud-grain-rate')!;
  private elIron = document.getElementById('hud-iron')!;
  private elIronRate = document.getElementById('hud-iron-rate')!;
  private elCoins = document.getElementById('hud-coins')!;
  private elBtnHireArtisan = document.getElementById('btn-hire-artisan') as HTMLButtonElement;
  private elArtisans = document.getElementById('hud-artisans')!;
  private elBtnTech = document.getElementById('btn-tech') as HTMLButtonElement;
  private elTechLabel = document.getElementById('tech-label')!;
  private elTechCost = document.getElementById('tech-cost')!;
  private elCampName = document.getElementById('hud-campaign-name')!;
  private elWave = document.getElementById('hud-wave')!;
  private elOwnBar = document.getElementById('bar-own-hp')!;
  private elOwnTxt = document.getElementById('txt-own-hp')!;
  private elEnemyBar = document.getElementById('bar-enemy-hp')!;
  private elEnemyTxt = document.getElementById('txt-enemy-hp')!;
  private elBtnAutoCollect = document.getElementById('btn-auto-collect') as HTMLButtonElement;
  private elBtnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
  private elBtnPause = document.getElementById('btn-pause') as HTMLButtonElement;

  // Expandable Realistic Sandtable Minimap & Zoom Toolbar refs
  private elMinimapDock = document.getElementById('minimap-dock')!;
  private elMinimapDevHeader = document.getElementById('minimap-dev-header')!;
  private elBtnAutoFollow = document.getElementById('btn-auto-follow') as HTMLButtonElement;
  private elAutoFollowLabel = document.getElementById('auto-follow-label')!;
  private elBtnRadarExpand = document.getElementById('btn-radar-expand') as HTMLButtonElement;
  private elBtnZoomOut = document.getElementById('btn-zoom-out') as HTMLButtonElement;
  private elBtnZoomReset = document.getElementById('btn-zoom-reset') as HTMLButtonElement;
  private elBtnZoomIn = document.getElementById('btn-zoom-in') as HTMLButtonElement;
  private elBtnZoomOverview = document.getElementById('btn-zoom-overview') as HTMLButtonElement;
  private elBtnJumpEnemy = document.getElementById('btn-jump-enemy') as HTMLButtonElement;

  // Development Era Milestone HUD (+ Dual-Scout & Guard Hound Espionage Strip)
  private elDevEraBar = document.getElementById('dev-era-bar')!;
  private elDevEraBadge = document.getElementById('dev-era-badge')!;
  private elDevEraMap = document.getElementById('dev-era-map')!;
  private elDevEraGoal = document.getElementById('dev-era-goal')!;
  private elBtnDevReclaim = document.getElementById('btn-dev-reclaim') as HTMLButtonElement;
  private elDevEspionageRow = document.getElementById('dev-espionage-row')!;
  private elBtnDevScoutCav = document.getElementById('btn-dev-scout-cav') as HTMLButtonElement;
  private elBtnDevSpy = document.getElementById('btn-dev-spy') as HTMLButtonElement;
  private elBtnDevHound = document.getElementById('btn-dev-hound') as HTMLButtonElement;
  private elBtnRecruitSkyKite = document.getElementById('btn-recruit-sky-kite') as HTMLButtonElement;
  private elBtnOpenDiplomacy = document.getElementById('btn-open-diplomacy') as HTMLButtonElement;
  private elBtnDevAdvance = document.getElementById('btn-dev-advance') as HTMLButtonElement;

  // v3.7 Dynamic World Event Interactive Bar (#world-event-bar)
  private elWorldEventBar = document.getElementById('world-event-bar')!;
  private elWorldEventTitle = document.getElementById('world-event-title')!;
  private elWorldEventTimer = document.getElementById('world-event-timer')!;
  private elWorldEventDesc = document.getElementById('world-event-desc')!;
  private elWorldEventOptions = document.getElementById('world-event-options')!;

  // Historical Siege Compact Top-Center HUD (#siege-bar)
  private elSiegeBar = document.getElementById('siege-bar')!;
  private elSiegeCityBadge = document.getElementById('siege-city-badge')!;
  private elSiegeRoleBadge = document.getElementById('siege-role-badge')!;
  private elSiegeTimer = document.getElementById('siege-timer')!;
  private elSiegeSubText = document.getElementById('siege-sub-text')!;
  private elSiegeSuspicionPill = document.getElementById('siege-suspicion-pill')!;
  private elBtnSiegeTactic = document.getElementById('btn-siege-tactic') as HTMLButtonElement;
  private elBtnSiegeFortify = document.getElementById('btn-siege-fortify') as HTMLButtonElement;

  // Bottom Deck refs
  private elDockTabs = document.getElementById('dock-tabs')!;
  private elTabBuildings = document.getElementById('tab-buildings') as HTMLButtonElement;
  private elTabHeroes = document.getElementById('tab-heroes') as HTMLButtonElement;
  private elTabRaids = document.getElementById('tab-raids') as HTMLButtonElement;
  private elCardDeck = document.getElementById('card-deck')!;

  // Floating Right-Thumb Cluster refs
  private elBtnUndoBuild = document.getElementById('btn-undo-build') as HTMLButtonElement;
  private elBtnSmartUlt = document.getElementById('btn-smart-ult') as HTMLButtonElement;
  private elBtnQuickUpgrade = document.getElementById('btn-quick-upgrade') as HTMLButtonElement;
  private elBtnAllGuard = document.getElementById('btn-all-guard') as HTMLButtonElement;
  private elBtnAllAssault = document.getElementById('btn-all-assault') as HTMLButtonElement;
  private elBtnArtillery = document.getElementById('btn-cmd-artillery') as HTMLButtonElement;
  private elCdArtillery = document.getElementById('cd-artillery')!;
  private elBtnReinforce = document.getElementById('btn-cmd-reinforce') as HTMLButtonElement;
  private elCdReinforce = document.getElementById('cd-reinforce')!;
  private elBtnComboMain = document.getElementById('btn-combo-main') as HTMLButtonElement;
  private elComboMainLabel = document.getElementById('combo-main-label')!;
  private elComboTxt = document.getElementById('combo-energy-txt')!;
  private elComboFill = document.getElementById('combo-energy-fill')!;
  private elComboSlots = document.getElementById('combo-slots')!;

  // PvP Rival Bar, Raid Lane Picker & Emote Popup
  private elBtnPvp = document.getElementById('btn-pvp') as HTMLButtonElement;
  private elRivalBar = document.getElementById('rival-bar')!;
  private elRivalName = document.getElementById('rival-name')!;
  private elRivalMeta = document.getElementById('rival-meta')!;
  private elRivalPing = document.getElementById('rival-ping')!;
  private elRivalHpFill = document.getElementById('rival-hp-fill')!;
  private elRivalHpTxt = document.getElementById('rival-hp-txt')!;
  private elReconSovRow = document.getElementById('recon-sov-row')!;
  private elReconStatusPill = document.getElementById('recon-status-pill')!;
  private elBtnSovereignStatus = document.getElementById('btn-sovereign-status') as HTMLButtonElement;
  private elRivalEmotes = document.getElementById('rival-emotes')!;
  private elPvpRaidBar = document.getElementById('pvp-raid-bar')!;
  private elRaidFogLockBanner = document.getElementById('raid-fog-lock-banner')!;
  private elRaidLaneGroup = document.getElementById('raid-lane-group')!;
  private elRaidEmoteStrip = document.getElementById('raid-emote-strip')!;
  private elRaidLaneBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('#pvp-raid-bar .lane-btn')
  );
  private elEmotePopup = document.getElementById('emote-popup')!;

  // Multiplayer, Development & Historical Siege Lobby Modal
  private elModalMp = document.getElementById('modal-multiplayer')!;
  private elMpVarDev = document.getElementById('mp-var-dev') as HTMLButtonElement;
  private elMpVarSkirmish = document.getElementById('mp-var-skirmish') as HTMLButtonElement;
  private elMpVarSiege = document.getElementById('mp-var-siege') as HTMLButtonElement;
  private elMpSiegeBar = document.getElementById('mp-siege-bar')!;
  private elMpSiegeScenarios = document.getElementById('mp-siege-scenarios')!;
  private elMpSiegeDef = document.getElementById('mp-siege-def') as HTMLButtonElement;
  private elMpSiegeAtk = document.getElementById('mp-siege-atk') as HTMLButtonElement;
  private elMpSiegeTip = document.getElementById('mp-siege-tip')!;
  private elMpMapBox = document.getElementById('mp-map-box')!;
  private elMpDiffStrip = document.getElementById('mp-diff-strip')!;
  private elMpDiffDesc = document.getElementById('mp-diff-desc')!;
  private elMpMapStrip = document.getElementById('mp-map-strip')!;
  private elMpMapTip = document.getElementById('mp-map-tip')!;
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

  // Stage Overlays + Strategy Badge + Spy Intel Card + Hero Quick Heal + Voice Subtitle
  private elStrategyPill = document.getElementById('strategy-pill') as HTMLButtonElement;
  private elSpyIntelCard = document.getElementById('spy-intel-card')!;
  private elSpyIntelTitle = document.getElementById('spy-intel-title')!;
  private elSpyIntelBadge = document.getElementById('spy-intel-badge')!;
  private elBtnSpyIntelClose = document.getElementById('btn-spy-intel-close') as HTMLButtonElement;
  private elSpyIntelBuildings = document.getElementById('spy-intel-buildings')!;
  private elSpyIntelWeak = document.getElementById('spy-intel-weak')!;
  private elSpyIntelNote = document.getElementById('spy-intel-note')!;
  private elBtnSpyViewBase = document.getElementById('btn-spy-view-base') as HTMLButtonElement;
  private elBtnSpyRaidWeak = document.getElementById('btn-spy-raid-weak') as HTMLButtonElement;
  private elTutorialBar = document.getElementById('tutorial-bar')!;
  private elDeployHoldBar = document.getElementById('deploy-hold-bar')!;
  private elDeployHoldText = document.getElementById('deploy-hold-text')!;
  private elBtnReleaseDeployHold = document.getElementById('btn-release-deploy-hold') as HTMLButtonElement;
  private elPlacementHintBar = document.getElementById('placement-hint-bar')!;
  private elPlacementHintText = document.getElementById('placement-hint-text')!;
  private elBtnPlacementCancel = document.getElementById('btn-placement-cancel') as HTMLButtonElement;
  private elMobileArmyBar = document.getElementById('mobile-army-bar')!;
  private elMabCount = document.getElementById('mab-count')!;
  private elBtnMabAmove = document.getElementById('btn-mab-amove') as HTMLButtonElement;
  private elBtnMabAssault = document.getElementById('btn-mab-assault') as HTMLButtonElement;
  private elBtnMabHold = document.getElementById('btn-mab-hold') as HTMLButtonElement;
  private elBtnMabDefend = document.getElementById('btn-mab-defend') as HTMLButtonElement;
  private elBtnMabClear = document.getElementById('btn-mab-clear') as HTMLButtonElement;
  private elTroopCmdBar = document.getElementById('troop-cmd-bar')!;
  private elBtnTroopSelectAll = document.getElementById('btn-troop-select-all') as HTMLButtonElement;
  private elBtnTroopCav = document.getElementById('btn-troop-cav') as HTMLButtonElement;
  private elBtnTroopInf = document.getElementById('btn-troop-inf') as HTMLButtonElement;
  private elBtnTroopRng = document.getElementById('btn-troop-rng') as HTMLButtonElement;
  private elBtnTroopConfig = document.getElementById('btn-troop-config') as HTMLButtonElement;
  private elTutBadge = document.getElementById('tut-step-badge')!;
  private elTutDots = document.getElementById('tut-dots')!;
  private elTutText = document.getElementById('tut-text')!;
  private elStratStrip = document.getElementById('stratagem-strip')!;
  private elBtnEarlyWave = document.getElementById('btn-early-wave') as HTMLButtonElement;
  private elNextWaveBrief = document.getElementById('next-wave-brief')!;
  private elStreakBadge = document.getElementById('streak-badge')!;
  private elKillSpreeBadge = document.getElementById('kill-spree-badge')!;
  private elModeGuideBanner = document.getElementById('mode-guide-banner')!;
  private elModeGuideText = document.getElementById('mode-guide-text')!;
  private elModeGuideTimer = document.getElementById('mode-guide-timer')!;
  private elBtnModeGuideClose = document.getElementById('btn-mode-guide-close') as HTMLButtonElement;
  private elBtnQuickHeal = document.getElementById('btn-quick-heal') as HTMLButtonElement;
  private elQuickHealText = document.getElementById('quick-heal-text')!;
  private elQuickSkills = document.getElementById('quick-skills')!;
  private elVoiceSubtitle = document.getElementById('voice-subtitle')!;
  private elVsSpeaker = document.getElementById('vs-speaker')!;
  private elVsLine = document.getElementById('vs-line')!;
  private elBtnFullscreen = document.getElementById('btn-fullscreen') as HTMLButtonElement;
  private elToast = document.getElementById('stage-toast')!;
  private elLobbyToast = document.getElementById('lobby-toast')!;

  // Floating Contextual Action Pill (near tapped unit)
  private elInspector = document.getElementById('inspector')!;
  private elInspAvatar = document.getElementById('insp-avatar') as HTMLImageElement;
  private elInspTitle = document.getElementById('insp-title')!;
  private elInspBadge = document.getElementById('insp-badge')!;
  private elInspHealthTag = document.getElementById('insp-health-tag')!;
  private elInspHpFill = document.getElementById('insp-hp-fill')!;
  private elInspHpTxt = document.getElementById('insp-hp-txt')!;
  private elInspRageWrap = document.getElementById('insp-rage-wrap')!;
  private elInspRageFill = document.getElementById('insp-rage-fill')!;
  private elInspRageTxt = document.getElementById('insp-rage-txt')!;
  private elInspAutoBtn = document.getElementById('insp-auto-btn') as HTMLButtonElement;
  private elInspTierBox = document.getElementById('insp-tier-box')!;
  private elInspActions = document.getElementById('insp-actions')!;
  private elInspArrow = document.getElementById('insp-arrow')!;

  // 4-Mode Interactive Showcase Lobby (#title-screen)
  private elTitleScreen = document.getElementById('title-screen')!;
  private elBtnTitleAccount = document.getElementById('btn-title-account') as HTMLButtonElement;
  private elTitleAccountLabel = document.getElementById('title-account-label')!;
  private elBtnTitleAch = document.getElementById('btn-title-achievements') as HTMLButtonElement;
  private elTitleAchBadge = document.getElementById('title-ach-badge')!;
  private elBtnTitleSettings = document.getElementById('btn-title-settings') as HTMLButtonElement;
  private elBtnTitleResume = document.getElementById('btn-title-resume') as HTMLButtonElement;
  private elBtnTitleAudio = document.getElementById('btn-title-audio') as HTMLButtonElement;
  private elTitleDiffStrip = document.getElementById('title-diff-strip')!;
  private elTitleDiffDesc = document.getElementById('title-diff-desc')!;
  private elLobbyModeDefense = document.getElementById('btn-lobby-mode-defense') as HTMLButtonElement;
  private elLobbyModeDev = document.getElementById('btn-lobby-mode-dev') as HTMLButtonElement;
  private elLobbyModePvp = document.getElementById('btn-lobby-mode-pvp') as HTMLButtonElement;
  private elLobbyModeTrial = document.getElementById('btn-lobby-mode-trial') as HTMLButtonElement;
  private elLobbyModeSiege = document.getElementById('btn-title-siege') as HTMLButtonElement;
  private elLobbyPanelDefense = document.getElementById('lobby-panel-defense')!;
  private elLobbyPanelMaps = document.getElementById('lobby-panel-maps')!;
  private elLobbyPanelSiege = document.getElementById('lobby-panel-siege')!;
  private elTitleCampCards = document.getElementById('title-campaign-cards')!;
  private elTitleSiegeCards = document.getElementById('title-siege-cards')!;
  private elTitleSiegeDetail = document.getElementById('title-siege-detail')!;
  private elBtnSiegePvc = document.getElementById('btn-siege-pvc') as HTMLButtonElement;
  private elBtnSiegePvp = document.getElementById('btn-siege-pvp') as HTMLButtonElement;
  private elBtnSiegeDef = document.getElementById('btn-siege-def') as HTMLButtonElement;
  private elBtnSiegeAtk = document.getElementById('btn-siege-atk') as HTMLButtonElement;
  private elBtnSiegeLaunch = document.getElementById('btn-siege-launch') as HTMLButtonElement;
  private elDevMapPicker = document.getElementById('dev-map-picker')!;
  private elDevMapChips = document.getElementById('dev-map-chips')!;
  private elDevMandateLabel = document.getElementById('dev-mandate-label')!;
  private elDevMandateChips = document.getElementById('dev-mandate-chips')!;
  private elInputLordNameTitle = document.getElementById('input-lord-name-title') as HTMLInputElement;
  private elBtnLordNameRandTitle = document.getElementById('btn-lord-name-rand-title') as HTMLButtonElement;
  private elInputLordNamePause = document.getElementById('input-lord-name-pause') as HTMLInputElement;
  private elBtnLordNameRandPause = document.getElementById('btn-lord-name-rand-pause') as HTMLButtonElement;
  private elBtnLordNameSavePause = document.getElementById('btn-lord-name-save-pause') as HTMLButtonElement;
  private selectedMandateOption: MandatePickerOption = 'random';
  private elTitleMapStrip = document.getElementById('title-map-strip')!;
  private elTitleTerrainTip = document.getElementById('title-terrain-tip')!;
  private elBtnTitleDev = document.getElementById('btn-title-dev') as HTMLButtonElement;
  private elBtnTitlePvp = document.getElementById('btn-title-pvp') as HTMLButtonElement;
  private elBtnTitleTrial = document.getElementById('btn-title-trial') as HTMLButtonElement;
  private elBtnTitleStart = document.getElementById('btn-title-start') as HTMLButtonElement;
  private elTitleStartLabel = document.getElementById('title-start-label')!;
  private elTitleStartSub = document.getElementById('title-start-sub')!;
  private elBtnTitleReplayLast = document.getElementById('btn-title-replay-last') as HTMLButtonElement;
  private elBtnTitleEndless = document.getElementById('btn-title-endless') as HTMLButtonElement;
  private elTitleArmoryBadge = document.getElementById('title-armory-badge')!;
  private elTitleLoadWrap = document.getElementById('title-load-wrap')!;
  private elTitleLoadFill = document.getElementById('title-load-fill')!;
  private elTitleLoadTxt = document.getElementById('title-load-txt')!;
  private elTitleRecord = document.getElementById('title-record')!;

  // Armory Modal
  private elModalArmory = document.getElementById('modal-armory')!;
  private elArmoryCoins = document.getElementById('armory-coins')!;
  private elArmoryIron = document.getElementById('armory-iron')!;
  private elArmoryOwnedCount = document.getElementById('armory-owned-count')!;
  private elBtnArmoryForge = document.getElementById('btn-armory-forge') as HTMLButtonElement;
  private elArmoryForgeBanner = document.getElementById('armory-forge-banner')!;
  private elArmoryHeroList = document.getElementById('armory-hero-list')!;
  private elArmoryHeroImg = document.getElementById('armory-hero-img') as HTMLImageElement;
  private elArmoryHeroName = document.getElementById('armory-hero-name')!;
  private elArmoryHeroBonus = document.getElementById('armory-hero-bonus')!;
  private elArmorySlots = document.getElementById('armory-slots')!;
  private elArmoryInventory = document.getElementById('armory-inventory')!;

  // Pause & Other Modals
  private elModalCamp = document.getElementById('modal-campaigns')!;
  private elCampList = document.getElementById('campaign-list')!;
  private elModalPause = document.getElementById('modal-pause')!;
  private elPausePrimaryRow = document.getElementById('pause-primary-row')!;
  private elBtnPauseAch = document.getElementById('btn-pause-achievements') as HTMLButtonElement;
  private elPauseBgmLabel = document.getElementById('pause-bgm-label')!;
  private elPauseBgmMeta = document.getElementById('pause-bgm-meta')!;
  private lastPauseBgmKey = '';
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
  private elOptLangZh = document.getElementById('opt-lang-zh') as HTMLButtonElement;
  private elOptLangEn = document.getElementById('opt-lang-en') as HTMLButtonElement;
  private elOptQualUltra = document.getElementById('opt-quality-ultra') as HTMLButtonElement;
  private elOptQualHigh = document.getElementById('opt-quality-high') as HTMLButtonElement;
  private elOptQualMedium = document.getElementById('opt-quality-medium') as HTMLButtonElement;
  private elOptScreenShake = document.getElementById('opt-screen-shake') as HTMLButtonElement;
  private elOptDamageNumbers = document.getElementById('opt-damage-numbers') as HTMLButtonElement;
  private elOptShowFps = document.getElementById('opt-show-fps') as HTMLButtonElement;
  private elOptColorblind = document.getElementById('opt-colorblind') as HTMLButtonElement;
  private elOptAutoCollect = document.getElementById('opt-auto-collect') as HTMLButtonElement;
  private elOptAutoFollow = document.getElementById('opt-auto-follow') as HTMLButtonElement;
  private elOptPowerSave = document.getElementById('opt-power-save') as HTMLButtonElement;
  private elBtnSaveExportJson = document.getElementById('btn-save-export-json') as HTMLButtonElement;
  private elBtnSaveImportJson = document.getElementById('btn-save-import-json') as HTMLButtonElement;
  private elInputSaveImportJson = document.getElementById('input-save-import-json') as HTMLInputElement;
  private elSaveJsonMsg = document.getElementById('save-json-msg')!;
  private elBtnResetSave = document.getElementById('btn-reset-save') as HTMLButtonElement;
  private elModalAch = document.getElementById('modal-achievements')!;
  private elBtnCloseAch = document.getElementById('close-achievements') as HTMLButtonElement;
  private elAchProgressText = document.getElementById('ach-progress-text')!;
  private elAchPointsText = document.getElementById('ach-points-text')!;
  private elAchProgressFill = document.getElementById('ach-progress-fill')!;
  private elAchCareerStrip = document.getElementById('ach-career-strip')!;
  private elAchFilterBar = document.getElementById('ach-filter-bar')!;
  private elAchGrid = document.getElementById('ach-grid')!;
  private elAchToast = document.getElementById('achievement-toast')!;
  private elAchToastIcon = document.getElementById('ach-toast-icon')!;
  private elAchToastPts = document.getElementById('ach-toast-pts')!;
  private elAchToastName = document.getElementById('ach-toast-name')!;
  private elAchToastDesc = document.getElementById('ach-toast-desc')!;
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
  private elModalAccount = document.getElementById('modal-account')!;
  private elBtnCloseAccount = document.getElementById('close-account') as HTMLButtonElement;
  private elAccHealthBadge = document.getElementById('account-health-badge')!;
  private elAccModeTag = document.getElementById('account-mode-tag')!;
  private elAccNotice = document.getElementById('account-notice')!;
  private elAccGuestView = document.getElementById('account-guest-view')!;
  private elAccUserView = document.getElementById('account-user-view')!;
  private elBtnAccLogin = document.getElementById('btn-account-login') as HTMLButtonElement;
  private elBtnAccGuest = document.getElementById('btn-account-guest') as HTMLButtonElement;
  private elBtnAccPing = document.getElementById('btn-account-ping') as HTMLButtonElement;
  private elAccAvatar = document.getElementById('account-avatar')!;
  private elAccUserName = document.getElementById('account-user-name')!;
  private elAccUserRole = document.getElementById('account-user-role')!;
  private elAccUserSub = document.getElementById('account-user-sub')!;
  private elAccProgress = document.getElementById('account-progress-summary')!;
  private elBtnAccRefresh = document.getElementById('btn-account-refresh') as HTMLButtonElement;
  private elBtnAccLogout = document.getElementById('btn-account-logout') as HTMLButtonElement;
  private elBtnBackupExport = document.getElementById('btn-backup-export') as HTMLButtonElement;
  private elBtnBackupImport = document.getElementById('btn-backup-import') as HTMLButtonElement;
  private elBackupInput = document.getElementById('account-backup-input') as HTMLTextAreaElement;
  private elBackupMsg = document.getElementById('account-backup-msg')!;
  private elAccConfigMeta = document.getElementById('account-config-meta')!;
  private elModalTroopConfig = document.getElementById('modal-troop-config')!;
  private elBtnCloseTroopConfig = document.getElementById('close-troop-config') as HTMLButtonElement;
  private elTroopCfgSelectTitle = document.getElementById('troop-cfg-select-title')!;
  private elTroopCfgSelectHint = document.getElementById('troop-cfg-select-hint')!;
  private elTroopClassSelectGrid = document.getElementById('troop-class-select-grid')!;
  private elTroopControlCheat = document.getElementById('troop-control-cheat')!;
  private elTroopCfgActiveForm = document.getElementById('troop-cfg-active-form')!;
  private elTroopFormationGrid = document.getElementById('troop-formation-grid')!;
  private elTroopClassRows = document.getElementById('troop-class-rows')!;
  private elBtnTroopReset = document.getElementById('btn-troop-reset') as HTMLButtonElement;
  private elBtnTroopDone = document.getElementById('btn-troop-done') as HTMLButtonElement;
  private elModalDiplomacy = document.getElementById('modal-diplomacy')!;
  private elBtnCloseDiplomacy = document.getElementById('close-diplomacy') as HTMLButtonElement;
  private elBtnDiplomacyDone = document.getElementById('btn-diplomacy-done') as HTMLButtonElement;
  private elBtnReopenCharter = document.getElementById('btn-reopen-charter') as HTMLButtonElement;
  private elDipModalTitle = document.getElementById('dip-modal-title')!;
  private elDipRuleBanner = document.getElementById('dip-rule-banner')!;
  private elDipDepsStrip = document.getElementById('dip-dependencies-strip')!;
  private elDipFactionsGrid = document.getElementById('diplomacy-factions-grid')!;
  private elDipTreasuryLine = document.getElementById('dip-treasury-line')!;
  // v3.7 Opening Victory Charter Modal (#modal-mandate-briefing)
  private elModalCharter = document.getElementById('modal-mandate-briefing')!;
  private elBtnCloseCharter = document.getElementById('close-mandate-briefing') as HTMLButtonElement;
  private elBtnDismissCharter = document.getElementById('btn-dismiss-charter') as HTMLButtonElement;
  private elCharterTitle = document.getElementById('charter-title')!;
  private elCharterPhasePill = document.getElementById('charter-phase-pill')!;
  private elCharterMandateHero = document.getElementById('charter-mandate-hero')!;
  private elCharterDepsTitle = document.getElementById('charter-deps-title')!;
  private elCharterDepsList = document.getElementById('charter-deps-list')!;
  private elCharterDefeatTitle = document.getElementById('charter-defeat-title')!;
  private elCharterDefeatList = document.getElementById('charter-defeat-list')!;
  private elCharterLockNote = document.getElementById('charter-lock-note')!;
  private elModalTrialBrief = document.getElementById('modal-trial-briefing')!;
  private elTrialBriefTitle = document.getElementById('trial-brief-title')!;
  private elTrialBriefChainLabel = document.getElementById('trial-brief-chain-label')!;
  private elTrialBriefBosses = document.getElementById('trial-brief-bosses')!;
  private elTrialBriefDropTitle = document.getElementById('trial-brief-drop-title')!;
  private elTrialBriefRule1 = document.getElementById('trial-brief-rule1')!;
  private elTrialBriefBestLabel = document.getElementById('trial-brief-best-label')!;
  private elTrialBriefBest = document.getElementById('trial-brief-best')!;
  private elTrialBriefRule2 = document.getElementById('trial-brief-rule2')!;
  private elBtnTrialBriefBack = document.getElementById('btn-trial-brief-back') as HTMLButtonElement;
  private elBtnTrialBriefLaunch = document.getElementById('btn-trial-brief-launch') as HTMLButtonElement;
  private elModalResult = document.getElementById('modal-result')!;
  private elResultRecordBadge = document.getElementById('result-record-badge')!;
  private elResultStars = document.getElementById('result-stars')!;
  private elResultTitle = document.getElementById('result-title')!;
  private elResultDesc = document.getElementById('result-desc')!;
  private elResultStarBreakdown = document.getElementById('result-star-breakdown')!;
  private elResultMvp = document.getElementById('result-mvp')!;
  private elResultStats = document.getElementById('result-stats')!;
  private elResultLoot = document.getElementById('result-loot')!;
  private elResultPostChibiReco = document.getElementById('result-post-chibi-reco')!;
  private elBtnNextCamp = document.getElementById('btn-next-campaign') as HTMLButtonElement;
  private elBtnRetry = document.getElementById('btn-retry') as HTMLButtonElement;
  private elBtnResultArmory = document.getElementById('btn-result-armory') as HTMLButtonElement;
  private elBtnResultTitle = document.getElementById('btn-result-title') as HTMLButtonElement;

  onStartCardDrag?: (ev: PointerEvent, kind: 'building' | 'hero', id: BuildingId | HeroId) => void;
  onAutoFollowToggle?: (enabled: boolean) => void;
  onPowerSaveToggle?: (enabled: boolean) => void;
  onDisplaySettingsChange?: () => void;
  onManualCameraAction?: () => void;

  constructor(private game: GameEngine) {
    this.selectedMapTheme = this.game.selectedMapTheme || 'frontier_bastion';
    this.hideDesktopSwitchInNativeShell();
    this.initTitleBackdrop();
    this.bindStaticControls();
    this.bindAccountControls();
    this.bindMultiplayer();
    this.buildDifficultyStrips();
    this.buildMapThemeStrips();
    this.buildDevMapPicker();
    this.buildDevMandatePicker();
    this.buildSiegeScenarioCards();
    this.buildRivalEmotes();
    this.buildCodex();
    this.buildCampaignList();
    this.buildTitleCampaignCards();
    this.switchLobbyMode('defense');
    document.body.classList.toggle('colorblind-mode', Boolean(this.game.displaySettings.colorblindMode));
    applyI18nToDocument(document);
    this.syncSettingsUi();
    this.syncAutoFollowButton(0);
    this.syncAutoCollectUi();
    this.syncMpVariantUi();
    this.syncSiegeSelectionUi();
    this.updateTitleRecord();
    this.syncArmorySummaryBadges();
    this.syncAchievementsBadge();
    this.syncDailyAndEndgameBadges();
    this.syncAccountUi(fwptAuth.getStatus());
    this.syncLordNameInputs();
    this.syncSystemPause();

    onLocaleChange(() => {
      this.syncSettingsUi();
      this.syncDailyAndEndgameBadges();
      this.buildTitleCampaignCards();
      this.buildCampaignList();
      this.buildCodex();
      if (!this.elModalEndgame.classList.contains('hidden')) {
        this.renderEndgameModal();
      }
      this.updateTitleRecord();
      this.syncAchievementsBadge();
      this.buildDevMapPicker();
      this.buildDevMandatePicker();
      this.syncLordNameInputs();
      this.lastDevEraKey = '';
      this.lastReconStatusKey = '__dirty__';
      this.lastMobileArmyKey = '__dirty__';
      this.lastInspKey = '';
      this.lastDeckKey = '';
      this.lastComboKey = '';
      this.lastStratKey = '';
      this.lastStrategyKey = '__dirty__';
      this.lastBossHudKey = '';
      this.lastQuickKey = '__dirty__';
      this.lastQuickHealKey = '';
      this.lastEarlyKey = '';
      this.lastQuickUpgradeKey = '';
      this.lastUndoBuildKey = '';
      this.lastSmartUltKey = '';
      this.lastKillSpreeShown = 0;
      this.lastStreakShown = 0;
      this.lastModeGuideSec = -1;
      this.lastDeployHoldKey = '__dirty__';
      if (!this.elModalArmory.classList.contains('hidden')) {
        this.renderArmory();
      }
      if (!this.elModalStrat.classList.contains('hidden')) {
        this.syncModals();
      }
      if (!this.elModalAch.classList.contains('hidden')) {
        this.renderAchievementsModal();
      }
      if (!this.elModalTroopConfig.classList.contains('hidden')) {
        this.renderTroopConfigModal();
      }
      if (!this.elModalDiplomacy.classList.contains('hidden')) {
        this.renderDiplomacyModal();
      }
      if (!this.elModalCharter.classList.contains('hidden')) {
        this.renderCharterModal();
      }
      if (!this.elModalTrialBrief.classList.contains('hidden')) {
        this.renderTrialBriefingModal();
      }
      if (!this.elModalResult.classList.contains('hidden')) {
        this.syncModals();
      }
      this.lastWorldEventKey = '__dirty__';
    });

    // Sync UI whenever FWPT OneID 2.0 auth status or active save slot changes
    fwptAuth.subscribe((status) => this.syncAccountUi(status));
    saveStore.subscribe(() => this.refreshUiFromSaveStore());

    // Subscribe to 12 iconic hero voice starts -> classical ancient-scroll subtitle!
    sound.onHeroVoiceStart = (voice) => this.showVoiceSubtitle(voice);

    // Wire unified exit-to-lobby & multiplayer disconnect hooks
    this.game.onDisconnectMultiplayer = () => {
      if (this.mp && this.mp.status !== 'idle') {
        this.mp.disconnect(true);
        this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
      }
    };
    this.game.onExitToTitle = () => {
      this.hideAllModals();
      this.hideModeGuide();
      this.lastUndoBuildKey = '';
      this.elBtnUndoBuild.classList.add('hidden');
      this.lastKillSpreeShown = 0;
      this.elKillSpreeBadge.classList.add('hidden');
      this.switchTab('buildings');
      this.elMinimapDock.classList.remove('expanded');
      this.elMinimapDevHeader.classList.add('hidden');
      this.elMinimapDevHeader.textContent = '';
      this.stageWrap.classList.remove(
        'radar-expanded',
        'troop-bar-active',
        'army-bar-active',
        'placement-active',
        'deploy-hold-active'
      );
      this.elDeployHoldBar.classList.add('hidden');
      this.elTroopCmdBar.classList.add('hidden');
      this.elMobileArmyBar.classList.add('hidden');
      this.elReconSovRow.classList.add('hidden');
      this.elReconStatusPill.classList.add('hidden');
      this.elBtnSovereignStatus.classList.add('hidden');
      this.elWorldEventBar.classList.add('hidden');
      this.elRaidFogLockBanner.classList.add('hidden');
      this.elPlacementHintBar.classList.add('hidden');
      this.elPlacementHintBar.classList.remove('above-troop-bar');
      this.elTutorialBar.classList.remove('above-troop-bar');
      this.elPvpRaidBar.classList.remove('above-troop-bar');
      this.elBtnRadarExpand.setAttribute('aria-expanded', 'false');
      this.elBtnRadarExpand.textContent = '⛶';
      this.lastQuickKey = '__dirty__';
      this.lastStrategyKey = '__dirty__';
      this.lastSpyIntelKey = '__dirty__';
      this.lastPlacementHintKey = '__dirty__';
      this.lastTroopBarKey = '__dirty__';
      this.lastMobileArmyKey = '__dirty__';
      this.lastReconStatusKey = '__dirty__';
      this.lastWorldEventKey = '__dirty__';
      this.lastDeployHoldKey = '__dirty__';
      this.charterManuallyOpened = false;
      this.resultModalSettled = false;
      this.postChibiRecoVisibleForResult = false;
      this.lastZoomUiKey = '';
      this.spyIntelDismissedAt = -1;
      this.elQuickSkills.innerHTML = '';
      this.elTitleScreen.classList.remove('hidden');
      this.buildCampaignList();
      this.buildTitleCampaignCards();
      this.buildSiegeScenarioCards();
      this.updateTitleRecord();
      this.syncArmorySummaryBadges();
      this.syncAchievementsBadge();
      this.syncDailyAndEndgameBadges();
      this.syncDifficultySelectionUi();
      this.syncSystemPause();
    };

    this.game.onModalStateChange = () => {
      if (this.game.selectedMapTheme && this.game.selectedMapTheme !== this.selectedMapTheme) {
        this.selectedMapTheme = this.game.selectedMapTheme;
        this.syncMapThemeSelectionUi();
      }
      this.syncDifficultySelectionUi();
      this.syncAutoCollectUi();
      this.buildCampaignList();
      this.buildTitleCampaignCards();
      this.buildSiegeScenarioCards();
      this.updateTitleRecord();
      this.syncArmorySummaryBadges();
      this.syncDailyAndEndgameBadges();
      this.syncPvpChrome();
      if (!this.elModalPause.classList.contains('hidden')) {
      this.syncNowPlayingBgmUi();
    }
    this.syncModals();
    };
  }

  private hideDesktopSwitchInNativeShell(): void {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (cap?.isNativePlatform?.()) {
      document.getElementById('link-desktop-edition')?.classList.add('hidden');
    }
  }

  private initTitleBackdrop(): void {
    const base = import.meta.env.BASE_URL || './';
    const backdrop = document.querySelector<HTMLElement>('.title-backdrop');
    if (backdrop) {
      backdrop.style.backgroundImage = `linear-gradient(180deg, rgba(14, 9, 6, 0.72) 0%, rgba(16, 10, 7, 0.92) 100%), url('${base}assets/map/battlefield_base.jpg')`;
    }
  }

  isTitleVisible(): boolean {
    return !this.elTitleScreen.classList.contains('hidden');
  }

  closeTopModal(): boolean {
    if (!this.elModalAccount.classList.contains('hidden')) {
      if (this.isMandatoryAuthBlocked()) return true;
      this.closeAccountModal(true);
      sound.sfxUiClick();
      return true;
    }
    if (!this.elModalAch.classList.contains('hidden')) {
      this.closeAchievementsModal();
      return true;
    }
    if (!this.elModalCharter.classList.contains('hidden')) {
      this.closeCharterModal();
      return true;
    }
    if (!this.elModalDiplomacy.classList.contains('hidden')) {
      this.closeDiplomacyModal();
      return true;
    }
    if (!this.elModalTrialBrief.classList.contains('hidden')) {
      this.closeTrialBriefingModal();
      return true;
    }
    const modals = [
      this.elModalTroopConfig,
      this.elModalEndgame,
      this.elModalArmory,
      this.elModalMp,
      this.elModalCodex,
      this.elModalCamp,
      this.elModalPause
    ];
    for (const m of modals) {
      if (!m.classList.contains('hidden')) {
        m.classList.add('hidden');
        this.syncSystemPause();
        sound.sfxUiClick();
        return true;
      }
    }
    return false;
  }

  toggleCodex(tab?: MobileCodexTabId): void {
    sound.unlock();
    if (this.elModalCodex.classList.contains('hidden')) {
      if (tab) this.codexTab = tab;
      this.elModalPause.classList.add('hidden');
      this.buildCodex();
      this.elModalCodex.classList.remove('hidden');
      this.syncSystemPause();
    } else {
      this.elModalCodex.classList.add('hidden');
      this.syncSystemPause();
    }
    sound.sfxUiClick();
  }

  private triggerFirstMatchModeGuide(mode: 'development' | 'siege'): void {
    const key = `${MOBILE_MODE_GUIDE_STORAGE_PREFIX}${mode}`;
    try {
      if (localStorage.getItem(key) === '1') return;
      localStorage.setItem(key, '1');
    } catch {
      // Allow guide to show in private/restricted storage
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
          ? '🧭 Conquest Guide: Scout Fog → Build [Barracks] for Engineers/Scouts → Capture Outposts (+1 Granary) → Protect Sovereign!'
          : '🧭 发展争霸指南：探索迷雾 → 建【行军兵营】出工程兵/斥候 → 占领据点 (+1粮仓) → 保护主公！'
        : en
        ? '🏯 Siege Guide: Defender tap ⚡Tactic / 🔨Fortify; Attacker pick lanes in ⚔Raids to launch full assault!'
        : '🏯 名城攻防指南：守城点【⚡秘计】施放史实绝技/【🔨固城】加固；攻城切【⚔奇袭】选路派兵总攻！';
    this.elModeGuideTimer.textContent = `${remSec}s`;
    this.elModeGuideBanner.classList.remove('hidden');
  }

  private showVoiceSubtitle(voice: HeroVoiceDef): void {
    const heroName = getHeroText(voice.heroId).name;
    this.elVsSpeaker.textContent = heroName;
    this.elVsLine.textContent = `「${localizeRuntimeText(voice.line)}」`;
    this.elVoiceSubtitle.classList.remove('hidden');
    if (this.voiceSubtitleTimer !== null) {
      window.clearTimeout(this.voiceSubtitleTimer);
    }
    this.voiceSubtitleTimer = window.setTimeout(() => {
      this.elVoiceSubtitle.classList.add('hidden');
      this.voiceSubtitleTimer = null;
    }, 3400);
  }

  setAutoFollowPausedSec(sec: number): void {
    this.autoFollowPausedSec = Math.max(0, sec);
    this.syncAutoFollowButton(this.autoFollowPausedSec);
  }

  private syncAutoFollowButton(pausedSec: number): void {
    const enabled = this.prefs.autoFollow;
    const isPaused = enabled && pausedSec > 0.1;
    this.elBtnAutoFollow.classList.toggle('active', enabled);
    this.elBtnAutoFollow.classList.toggle('paused', isPaused);
    this.elBtnAutoFollow.setAttribute('aria-pressed', String(enabled));
    this.elAutoFollowLabel.textContent = !enabled
      ? '手动'
      : isPaused
      ? `${Math.ceil(pausedSec)}s`
      : '跟焦';
  }

  private syncAutoCollectUi(): void {
    const on = this.game.autoCollect;
    const isEn = getLocale() === 'en-US';
    this.elBtnAutoCollect.classList.toggle('active', on);
    this.elBtnAutoCollect.setAttribute('aria-pressed', String(on));
    this.elOptAutoCollect.textContent = on ? (isEn ? 'ON' : '开启') : isEn ? 'OFF' : '关闭';
    this.elOptAutoCollect.classList.toggle('active', on);
  }

  private toggleAutoFollow(): void {
    this.prefs.autoFollow = !this.prefs.autoFollow;
    saveMobilePrefs(this.prefs);
    this.autoFollowPausedSec = 0;
    this.syncAutoFollowButton(0);
    this.syncSettingsUi();
    this.onAutoFollowToggle?.(this.prefs.autoFollow);
    this.game.showToast(
      this.prefs.autoFollow ? '🎥 智能前线跟焦：已开启' : '🎥 智能前线跟焦：已切换手动拖屏',
      1.8
    );
  }

  private togglePowerSave(): void {
    this.prefs.powerSave = !this.prefs.powerSave;
    saveMobilePrefs(this.prefs);
    this.syncSettingsUi();
    this.onPowerSaveToggle?.(this.prefs.powerSave);
    this.game.showToast(
      this.prefs.powerSave ? '🔋 省电流畅模式：已开启（粒子减半）' : '🔋 省电流畅模式：已关闭（全特效）',
      2.0
    );
  }

  private switchLobbyMode(mode: LobbyModeTab): void {
    this.currentLobbyMode = mode;
    this.elLobbyModeDefense.classList.toggle('active', mode === 'defense');
    this.elLobbyModeDev.classList.toggle('active', mode === 'development');
    this.elLobbyModePvp.classList.toggle('active', mode === 'pvp');
    this.elLobbyModeTrial.classList.toggle('active', mode === 'trial');
    this.elLobbyModeSiege.classList.toggle('active', mode === 'siege');

    const isDefense = mode === 'defense';
    const isSiege = mode === 'siege';
    const isDev = mode === 'development';
    this.elLobbyPanelDefense.classList.toggle('hidden', !isDefense);
    this.elLobbyPanelSiege.classList.toggle('hidden', !isSiege);
    this.elLobbyPanelMaps.classList.toggle('hidden', isDefense || isSiege);

    this.elDevMapPicker.classList.toggle('hidden', !isDev);
    this.elTitleMapStrip.classList.toggle('hidden', isDev);

    this.elBtnTitleDev.classList.toggle('hidden', !isDev);
    this.elBtnTitlePvp.classList.toggle('hidden', mode !== 'pvp');
    this.elBtnTitleTrial.classList.toggle('hidden', mode !== 'trial');
    if (isSiege) {
      this.syncSiegeSelectionUi();
    } else if (isDev) {
      this.syncDevMapSelectionUi();
    } else if (!isDefense) {
      this.syncMapThemeSelectionUi();
    }
  }

  private buildDevMapPicker(): void {
    const isEn = getLocale() === 'en-US';
    this.elDevMapChips.innerHTML = '';
    for (const meta of DEV_MAP_ARCHETYPES) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `dev-map-chip${meta.id === this.selectedDevMapArchetype ? ' active' : ''}`;
      chip.dataset.archetype = meta.id;
      chip.setAttribute('role', 'radio');
      chip.setAttribute('aria-checked', String(meta.id === this.selectedDevMapArchetype));
      const label =
        meta.id === 'random'
          ? isEn
            ? 'Random'
            : '随机古战场'
          : isEn
            ? meta.shortEn
            : meta.shortZh;
      chip.title = isEn ? `${meta.nameEn} — ${meta.descEn}` : `${meta.nameZh} — ${meta.descZh}`;
      chip.textContent = `${meta.icon}${label}`;
      chip.addEventListener('click', () => {
        sound.unlock();
        this.selectedDevMapArchetype = meta.id;
        this.selectedMapTheme = meta.mapTheme;
        this.game.setDevMapSelection(meta.id, null);
        this.syncDevMapSelectionUi();
        sound.sfxUiClick();
      });
      this.elDevMapChips.appendChild(chip);
    }
    this.syncDevMapSelectionUi();
  }

  private syncDevMapSelectionUi(): void {
    const isEn = getLocale() === 'en-US';
    const chips = this.elDevMapChips.querySelectorAll<HTMLButtonElement>('.dev-map-chip');
    for (let i = 0; i < chips.length; i++) {
      const btn = chips[i];
      const active = btn.dataset.archetype === this.selectedDevMapArchetype;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    }
    if (this.currentLobbyMode === 'development') {
      const meta = DEV_MAP_ARCHETYPE_MAP[this.selectedDevMapArchetype] ?? DEV_MAP_ARCHETYPES[0];
      this.elTitleTerrainTip.textContent = isEn
        ? `${meta.icon} ${meta.nameEn}: ${meta.descEn}`
        : `${meta.icon} ${meta.nameZh}：${meta.descZh}`;
    }
  }

  private buildDevMandatePicker(): void {
    const isEn = getLocale() === 'en-US';
    this.elDevMandateLabel.textContent = isEn ? '📜Mandate' : '📜天命';
    const opts: Array<{ id: MandatePickerOption; icon: string; zh: string; en: string; tipZh: string; tipEn: string }> = [
      {
        id: 'random',
        icon: '🎲',
        zh: '随机',
        en: 'Random',
        tipZh: '随机分配非对称天命（三方必不相同）',
        tipEn: 'Assign a random distinct Mandate (all 3 factions differ)'
      },
      {
        id: 'peacekeeper',
        icon: '🕊',
        zh: '止戈',
        en: 'Peace',
        tipZh: MANDATE_DEFS.peacekeeper.descZh,
        tipEn: MANDATE_DEFS.peacekeeper.descEn
      },
      {
        id: 'conqueror',
        icon: '⚔',
        zh: '占城',
        en: 'Conquer',
        tipZh: MANDATE_DEFS.conqueror.descZh,
        tipEn: MANDATE_DEFS.conqueror.descEn
      },
      {
        id: 'prosperity',
        icon: '🏘',
        zh: '人口',
        en: 'Prosper',
        tipZh: MANDATE_DEFS.prosperity.descZh,
        tipEn: MANDATE_DEFS.prosperity.descEn
      },
      {
        id: 'sovereign_hunt',
        icon: '👑',
        zh: '擒王',
        en: 'King',
        tipZh: MANDATE_DEFS.sovereign_hunt.descZh,
        tipEn: MANDATE_DEFS.sovereign_hunt.descEn
      }
    ];
    this.elDevMandateChips.innerHTML = '';
    for (const opt of opts) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = opt.id === this.selectedMandateOption;
      btn.className = `dev-mandate-chip${active ? ' active' : ''}`;
      btn.dataset.mandate = opt.id;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(active));
      btn.title = isEn ? opt.tipEn : opt.tipZh;
      btn.textContent = `${opt.icon}${isEn ? opt.en : opt.zh}`;
      btn.addEventListener('click', () => {
        sound.unlock();
        this.selectedMandateOption = opt.id;
        this.game.setPreferredMandate(opt.id);
        this.syncDevMandateSelectionUi();
        sound.sfxUiClick();
      });
      this.elDevMandateChips.appendChild(btn);
    }
    this.syncDevMandateSelectionUi();
  }

  private syncDevMandateSelectionUi(): void {
    const chips = this.elDevMandateChips.querySelectorAll<HTMLButtonElement>('.dev-mandate-chip');
    for (let i = 0; i < chips.length; i++) {
      const btn = chips[i];
      const active = btn.dataset.mandate === this.selectedMandateOption;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    }
  }

  private buildSiegeScenarioCards(): void {
    const base = import.meta.env.BASE_URL || './';
    this.elTitleSiegeCards.innerHTML = '';
    this.elMpSiegeScenarios.innerHTML = '';

    for (const sc of SIEGE_SCENARIO_LIST) {
      const rec = saveStore.getSiegeRecord(sc.id);
      const bestStars = Math.max(rec.defenderBestStars, rec.attackerBestStars);
      const starStr = bestStars > 0 ? '★'.repeat(bestStars) + '☆'.repeat(3 - bestStars) : '未克';
      const yearShort = sc.yearLabel.includes('·')
        ? sc.yearLabel.split('·')[1].trim()
        : sc.yearLabel;
      const bgUrl = `${base}${MAP_THUMB_FILES[sc.mapTheme]}`;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `siege-card${sc.id === this.selectedSiegeId ? ' active' : ''}`;
      card.dataset.siegeId = sc.id;
      card.style.backgroundImage = `linear-gradient(180deg, rgba(18, 10, 7, 0.34) 0%, rgba(12, 7, 5, 0.9) 100%), url('${bgUrl}')`;
      card.innerHTML = `
        <div class="sc-top">
          <span class="sc-name">${sc.shortName}</span>
          <span class="sc-stars">${starStr}</span>
        </div>
        <span class="sc-year">${yearShort} · ${sc.defenderCommander.split('·')[0].trim()} vs ${sc.attackerCommander.split('·')[0].trim()}</span>
        <span class="sc-tactic">${sc.tactic.icon} ${sc.tactic.name}</span>
      `;
      card.addEventListener('click', () => {
        sound.unlock();
        this.selectedSiegeId = sc.id;
        this.syncSiegeSelectionUi();
        sound.sfxUiClick();
      });
      this.elTitleSiegeCards.appendChild(card);

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `mp-siege-chip${sc.id === this.selectedSiegeId ? ' active' : ''}`;
      chip.dataset.siegeId = sc.id;
      chip.innerHTML = `<span>🏯 ${sc.shortName}</span><small>${sc.tactic.icon} ${sc.tactic.name}</small>`;
      chip.addEventListener('click', () => {
        sound.unlock();
        this.selectedSiegeId = sc.id;
        this.syncSiegeSelectionUi();
        sound.sfxUiClick();
      });
      this.elMpSiegeScenarios.appendChild(chip);
    }
  }

  private syncSiegeSelectionUi(): void {
    const sc = getSiegeScenario(this.selectedSiegeId);
    const isDef = this.selectedSiegeRole === 'defender';
    const isPvp = this.siegeMatchKind === 'pvp';

    this.elTitleSiegeCards.querySelectorAll<HTMLButtonElement>('.siege-card').forEach((btn) => {
      const active = btn.dataset.siegeId === this.selectedSiegeId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
    this.elMpSiegeScenarios.querySelectorAll<HTMLButtonElement>('.mp-siege-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.siegeId === this.selectedSiegeId);
    });

    this.elBtnSiegePvc.classList.toggle('active', !isPvp);
    this.elBtnSiegePvp.classList.toggle('active', isPvp);
    this.elBtnSiegeDef.classList.toggle('active', isDef);
    this.elBtnSiegeAtk.classList.toggle('active', !isDef);
    this.elMpSiegeDef.classList.toggle('active', isDef);
    this.elMpSiegeAtk.classList.toggle('active', !isDef);

    const roleGoal = isDef
      ? `守城 ${sc.surviveDurationSec}s · ${sc.tactic.icon}${sc.tactic.name}`
      : `限时 ${sc.surviveDurationSec}s 破${sc.cityBadge} · ${sc.attackerTactic.icon}${sc.attackerTactic.name}`;
    this.elTitleSiegeDetail.textContent = `📜 ${sc.quote} · ${roleGoal} · ${sc.specialRuleBadge}`;
    this.elMpSiegeTip.textContent = `🏯 ${sc.name}（${sc.yearLabel}）：${roleGoal} · ${sc.specialRuleBadge}`;

    this.elBtnSiegeLaunch.textContent = isPvp
      ? `🌐 联机开战 · ${sc.cityBadge}(${isDef ? '守' : '攻'})`
      : isDef
      ? `🛡 守卫${sc.cityBadge} · 开战`
      : `🔥 强攻${sc.cityBadge} · 开战`;

    if (this.mpVariant === 'siege') {
      this.elBtnStartPvpAi.textContent = isDef
        ? `🛡 立即守卫【${sc.cityBadge}】· 史实守城 (vs AI)`
        : `🔥 立即强攻【${sc.cityBadge}】· 史实攻城 (vs AI)`;
    }
  }

  private showLobbyToast(text: string, durationMs = 2800): void {
    this.elLobbyToast.textContent = text;
    this.elLobbyToast.classList.remove('hidden');
    if (this.lobbyToastTimer !== null) {
      window.clearTimeout(this.lobbyToastTimer);
    }
    this.lobbyToastTimer = window.setTimeout(() => {
      this.elLobbyToast.classList.add('hidden');
      this.lobbyToastTimer = null;
    }, durationMs);
    if (!this.isTitleVisible()) {
      this.game.showToast(text, durationMs / 1000);
    }
  }

  private renderTrialBriefingModal(): void {
    const isEn = getLocale() === 'en-US';
    const bestSec = saveStore.getBestTrialTimeSec();
    this.elTrialBriefTitle.textContent = t('trialBrief.title');
    this.elTrialBriefChainLabel.textContent = isEn
      ? '⚔ 4-Warlord Boss Gauntlet Chain'
      : '⚔ 四大名将 Boss 连战链';
    this.elTrialBriefBosses.innerHTML = isEn
      ? `<span class="tbc-boss">1. Hua Xiong</span><span class="tbc-arrow">→</span><span class="tbc-boss">2. Xiahou Dun</span><span class="tbc-arrow">→</span><span class="tbc-boss">3. Cao Ren</span><span class="tbc-arrow">→</span><span class="tbc-boss final">4. Cao Cao</span>`
      : `<span class="tbc-boss">1. 华雄</span><span class="tbc-arrow">→</span><span class="tbc-boss">2. 夏侯惇</span><span class="tbc-arrow">→</span><span class="tbc-boss">3. 曹仁</span><span class="tbc-arrow">→</span><span class="tbc-boss final">4. 曹操</span>`;
    this.elTrialBriefDropTitle.textContent = isEn ? '2× Divine Forge Drops' : '双倍神兵掉宝';
    this.elTrialBriefRule1.textContent = t('trialBrief.rule1');
    this.elTrialBriefRule2.textContent = t('trialBrief.rule2');
    this.elTrialBriefBestLabel.textContent = isEn ? 'Fastest Clear Time' : '最快通关纪录';
    this.elTrialBriefBest.textContent =
      bestSec !== null ? formatClock(bestSec) : isEn ? 'No clear yet (--:--)' : '尚未通关 (--:--)';
    this.elBtnTrialBriefBack.textContent = isEn ? 'Back' : '返回';
    this.elBtnTrialBriefLaunch.textContent = isEn ? '⚔ Launch Trial' : '⚔ 立即出征试炼';
  }

  private openTrialBriefingModal(): void {
    const isEn = getLocale() === 'en-US';
    if (!saveStore.isTrialUnlocked()) {
      const hint = saveStore.getCampaignUnlockHint('trial');
      this.showLobbyToast(`🔒 ${isEn ? hint.en : hint.zh}`);
      sound.sfxUiClick();
      return;
    }
    this.renderTrialBriefingModal();
    this.elModalTrialBrief.classList.remove('hidden');
    this.syncSystemPause();
  }

  private closeTrialBriefingModal(): void {
    this.elModalTrialBrief.classList.add('hidden');
    this.syncSystemPause();
  }

  private buildTitleCampaignCards(): void {
    const base = import.meta.env.BASE_URL || './';
    const isEn = getLocale() === 'en-US';
    const storyCamps = ALL_STORY_CAMPAIGN_IDS.map((id) => CAMPAIGNS.find((c) => c.id === id)).filter(
      (c): c is NonNullable<typeof c> => Boolean(c)
    );
    this.elTitleCampCards.innerHTML = '';

    for (const c of storyCamps) {
      const campId = c.id as CampaignId;
      const ct = getCampaignText(c.id);
      const rec = saveStore.getRecord(c.id);
      const unlocked = saveStore.isCampaignUnlocked(campId);
      const hint = saveStore.getCampaignUnlockHint(campId);
      const hintText = isEn ? hint.en : hint.zh;
      const ruleText = ct.victoryRuleLabel;
      const starHintText = ct.threeStarHint;
      const theme: MapTheme = c.mapTheme ?? 'loess_pass';
      const bgUrl = `${base}${MAP_THUMB_FILES[theme]}`;
      const stars = unlocked
        ? '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars)
        : t('unlock.lockedBadge');
      const shortName = isEn
        ? ct.name.replace(/^Ch\.\d+\s*·\s*/, '')
        : ct.name.replace(/^第.关 · /, '');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.campaignId = c.id;
      btn.setAttribute('aria-disabled', String(!unlocked));
      btn.title = unlocked ? `${ct.name} · ${ruleText} · ${starHintText}` : hintText;
      btn.className = `lobby-camp-card${unlocked && saveStore.data.lastCampaignId === c.id ? ' current' : ''}${unlocked ? '' : ' locked-stage'}`;
      btn.style.backgroundImage = unlocked
        ? `linear-gradient(180deg, rgba(16, 11, 7, 0.38) 0%, rgba(12, 8, 5, 0.9) 100%), url('${bgUrl}')`
        : `linear-gradient(180deg, rgba(14, 12, 11, 0.72) 0%, rgba(10, 8, 7, 0.94) 100%), url('${bgUrl}')`;
      btn.innerHTML = `
        <div class="lcc-top">
          <span class="lcc-name">${shortName}</span>
          <span class="lcc-stars${unlocked ? '' : ' locked'}">${stars}</span>
        </div>
        <span class="lcc-rule">${ruleText}</span>
        <span class="lcc-star-hint">${starHintText}</span>
        ${unlocked ? '' : `<span class="lcc-lock-hint">🔓 ${hintText}</span>`}
      `;
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.sfxUiClick();
        if (!saveStore.isCampaignUnlocked(campId)) {
          this.showLobbyToast(`🔒 ${hintText}`);
          return;
        }
        this.enterBattle(c.id);
      });
      this.elTitleCampCards.appendChild(btn);
    }
  }

  private buildDifficultyStrips(): void {
    const renderInto = (container: HTMLElement) => {
      container.innerHTML = '';
      for (const cfg of DIFFICULTY_LIST) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `diff-chip diff-${cfg.id}`;
        btn.dataset.diff = cfg.id;
        const recHtml = cfg.id === 'normal' ? `<span class="diff-rec">${cfg.badge}</span>` : '';
        btn.innerHTML = `<span>${cfg.label}</span>${recHtml}`;
        btn.addEventListener('click', () => {
          sound.unlock();
          this.selectDifficulty(cfg.id);
          sound.sfxUiClick();
        });
        container.appendChild(btn);
      }
    };
    renderInto(this.elTitleDiffStrip);
    renderInto(this.elMpDiffStrip);
    this.syncDifficultySelectionUi();
  }

  private selectDifficulty(mode: DifficultyMode): void {
    this.game.setDifficulty(mode);
    this.syncDifficultySelectionUi();
    this.syncAutoCollectUi();
    this.syncSettingsUi();
    this.lastInspKey = '';
  }

  private syncDifficultySelectionUi(): void {
    const current = this.game.difficulty;
    for (const strip of [this.elTitleDiffStrip, this.elMpDiffStrip]) {
      const chips = strip.querySelectorAll<HTMLButtonElement>('.diff-chip');
      chips.forEach((chip) => {
        const active = chip.dataset.diff === current;
        chip.classList.toggle('active', active);
        chip.setAttribute('aria-checked', String(active));
      });
    }
    const cfg = getDifficultyConfig(current);
    const descText = `${cfg.label}：${cfg.desc}`;
    this.elTitleDiffDesc.textContent = descText;
    this.elMpDiffDesc.textContent = descText;
  }

  private selectMapTheme(theme: MapTheme): void {
    this.selectedMapTheme = theme;
    this.game.setMapTheme(theme);
    this.syncMapThemeSelectionUi();
  }

  private buildMapThemeStrips(): void {
    const base = import.meta.env.BASE_URL || './';
    const renderInto = (container: HTMLElement, withBg: boolean) => {
      container.innerHTML = '';
      for (const def of MAP_THEME_LIST) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'map-chip';
        btn.dataset.theme = def.id;
        const bgmShort = (BGM_THEME_LABELS[def.id as BgmTheme] ?? '').replace(/[《》]/g, '');
        if (withBg) {
          btn.style.backgroundImage = `linear-gradient(180deg, rgba(16, 11, 7, 0.28) 0%, rgba(12, 8, 5, 0.88) 100%), url('${base}${MAP_THUMB_FILES[def.id]}')`;
        }
        btn.innerHTML = `<span>${def.icon} ${def.shortName}</span><small>🎵 ${bgmShort}</small>`;
        btn.addEventListener('click', () => {
          sound.unlock();
          this.selectMapTheme(def.id);
          sound.sfxUiClick();
        });
        container.appendChild(btn);
      }
    };
    renderInto(this.elTitleMapStrip, true);
    renderInto(this.elMpMapStrip, false);
    this.syncMapThemeSelectionUi();
  }

  private syncMapThemeSelectionUi(): void {
    for (const strip of [this.elTitleMapStrip, this.elMpMapStrip]) {
      const chips = strip.querySelectorAll<HTMLButtonElement>('.map-chip');
      chips.forEach((chip) => {
        const active = chip.dataset.theme === this.selectedMapTheme;
        chip.classList.toggle('active', active);
        chip.setAttribute('aria-checked', String(active));
      });
    }
    const def = MAP_THEME_DEFS[this.selectedMapTheme] ?? MAP_THEME_DEFS.frontier_bastion;
    const tip = `${def.icon} ${def.name}：🌊 河道骑兵-65%速 · ⛰ 山峰阻敌仅远程可驻 · 🔥 油草火攻+35%`;
    this.elTitleTerrainTip.textContent = tip;
    this.elMpMapTip.textContent = `${def.icon} ${def.desc}（🌊河道骑兵-65% · ⛰山峰远程+2格 · 🔥油草火攻+35%）`;
  }

  private syncMpVariantUi(): void {
    const isDev = this.mpVariant === 'development';
    const isSiege = this.mpVariant === 'siege';
    this.elMpVarDev.classList.toggle('active', isDev);
    this.elMpVarSkirmish.classList.toggle('active', this.mpVariant === 'skirmish');
    this.elMpVarSiege.classList.toggle('active', isSiege);
    this.elMpSiegeBar.classList.toggle('hidden', !isSiege);
    this.elMpMapBox.classList.toggle('hidden', isSiege);
    if (isSiege) {
      this.syncSiegeSelectionUi();
    } else {
      this.elBtnStartPvpAi.textContent = isDev
        ? '🌾 立即开垦 · 发展模式 (vs AI)'
        : '⚔ 立即开战 · 极速 1v1 (vs AI)';
    }
  }

  private syncArmorySummaryBadges(): void {
    const coins = saveStore.data.treasury.coins;
    this.elTitleArmoryBadge.textContent = `💰${coins}`;
  }

  private syncSystemPause(): void {
    const anyBlockingModal =
      !this.elTitleScreen.classList.contains('hidden') ||
      !this.elModalCamp.classList.contains('hidden') ||
      !this.elModalCodex.classList.contains('hidden') ||
      !this.elModalEndgame.classList.contains('hidden') ||
      !this.elModalPause.classList.contains('hidden') ||
      !this.elModalMp.classList.contains('hidden') ||
      !this.elModalArmory.classList.contains('hidden') ||
      !this.elModalAccount.classList.contains('hidden') ||
      !this.elModalTroopConfig.classList.contains('hidden') ||
      !this.elModalDiplomacy.classList.contains('hidden') ||
      !this.elModalCharter.classList.contains('hidden') ||
      !this.elModalTrialBrief.classList.contains('hidden') ||
      !this.elModalAch.classList.contains('hidden');
    this.game.systemPaused = anyBlockingModal;
  }

  private hideAllModals(): void {
    this.elTitleScreen.classList.add('hidden');
    this.elModalCamp.classList.add('hidden');
    this.elModalPause.classList.add('hidden');
    this.elModalCodex.classList.add('hidden');
    this.elModalEndgame.classList.add('hidden');
    this.elModalMp.classList.add('hidden');
    this.elModalArmory.classList.add('hidden');
    this.elModalAccount.classList.add('hidden');
    this.elModalTroopConfig.classList.add('hidden');
    this.elModalDiplomacy.classList.add('hidden');
    this.elModalCharter.classList.add('hidden');
    this.elModalTrialBrief.classList.add('hidden');
    this.charterManuallyOpened = false;
    this.elModalAch.classList.add('hidden');
    this.elModalResult.classList.add('hidden');
  }

  private isMandatoryAuthBlocked(): boolean {
    const st = fwptAuth.getStatus();
    return st.enabled && st.mode === 'required' && !st.authenticated && !st.allowGuest;
  }

  private getLocalPlayerName(isHost: boolean): string {
    const userName = fwptAuth.getStatus().user?.name?.trim();
    if (userName) return userName.slice(0, 14);
    return isHost ? '手游房主' : '手游挑战者';
  }

  private refreshUiFromSaveStore(): void {
    this.buildTitleCampaignCards();
    this.buildSiegeScenarioCards();
    this.buildCampaignList();
    this.updateTitleRecord();
    this.syncArmorySummaryBadges();
    this.syncAchievementsBadge();
    this.syncAccountProgressSummary();
    this.syncLordNameInputs();
    if (!this.elModalArmory.classList.contains('hidden')) {
      this.renderArmory();
    }
    if (!this.elModalAch.classList.contains('hidden')) {
      this.renderAchievementsModal();
    }
    this.game.refreshDeployedHeroGear();
  }

  private syncAccountProgressSummary(): void {
    const starCamps = CAMPAIGNS.filter((c) => !c.isEndless);
    const totalStars = starCamps.reduce((acc, c) => acc + saveStore.getRecord(c.id).stars, 0);
    const maxStars = starCamps.length * 3;
    const { coins, refinedIron } = saveStore.data.treasury;
    const ownedCount = saveStore.getOwnedGearDefs().length;
    const slotTag = saveStore.getActiveAccountId() ? '账号独立存档槽' : '本地游客存档槽';
    this.elAccProgress.innerHTML = `
      <span>⭐ <b>${totalStars}/${maxStars}</b></span>
      <span>💰 <b>${coins}</b></span>
      <span>🔩 <b>${refinedIron}</b></span>
      <span>⚔ 神兵 <b>${ownedCount}/${GEAR_LIST.length}</b></span>
      <span>💾 ${slotTag}</span>
    `;
  }

  private setAccountNotice(text: string | null, tone: 'info' | 'ok' | 'error' = 'info'): void {
    if (!text) {
      this.elAccNotice.classList.add('hidden');
      this.elAccNotice.textContent = '';
      this.elAccNotice.className = 'acc-notice hidden';
      return;
    }
    this.elAccNotice.textContent = text;
    this.elAccNotice.className = `acc-notice${tone === 'error' ? ' error' : tone === 'ok' ? ' ok' : ''}`;
  }

  private openAccountModal(): void {
    const st = fwptAuth.getStatus();
    if (!st.enabled) return;
    this.elBackupMsg.classList.add('hidden');
    this.syncAccountUi(st);
    this.elModalAccount.classList.remove('hidden');
    this.syncSystemPause();
    if (st.health === 'unknown') {
      void fwptAuth.checkHealth();
    }
  }

  private closeAccountModal(asGuest = false): void {
    if (this.isMandatoryAuthBlocked()) {
      this.setAccountNotice('当前战局已启用强制通行证门禁，请先登录 FWPT 账号！', 'error');
      return;
    }
    if (asGuest) {
      this.guestGateDismissed = true;
    }
    this.elModalAccount.classList.add('hidden');
    this.syncSystemPause();
  }

  private syncLordNameInputs(): void {
    const effective = this.game.getPlayerLordName();
    const ph = t('lordName.placeholder');
    const randTip = t('lordName.randomBtn');
    for (const inp of [this.elInputLordNameTitle, this.elInputLordNamePause]) {
      if (document.activeElement !== inp) {
        inp.value = effective;
      }
      inp.placeholder = ph;
    }
    this.elBtnLordNameRandTitle.title = randTip;
    this.elBtnLordNameRandPause.title = randTip;
  }

  private pickRandomLordTitle(): string {
    const pool = getLocale() === 'en-US' ? RANDOM_LORD_TITLES_EN : RANDOM_LORD_TITLES_ZH;
    const cur = this.game.getPlayerLordName();
    const choices = pool.filter((x) => x !== cur);
    const list = choices.length > 0 ? choices : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  private applyCustomLordName(raw: string, silent = false): void {
    this.game.setPlayerLordName(raw, { silent });
    this.syncLordNameInputs();
    this.lastReconStatusKey = '__dirty__';
    this.lastDevEraKey = '';
    if (!this.elModalDiplomacy.classList.contains('hidden')) {
      this.renderDiplomacyModal();
    }
  }

  private syncAccountUi(status: AuthStatus): void {
    const loggedInNickname = status.authenticated && status.user?.name ? status.user.name : '';
    this.game.setFallbackAccountLordName(loggedInNickname);
    this.syncLordNameInputs();
    this.lastReconStatusKey = '__dirty__';
    if (!status.enabled) {
      this.elBtnTitleAccount.classList.add('hidden');
      this.elModalAccount.classList.add('hidden');
      this.syncSystemPause();
      return;
    }

    this.elBtnTitleAccount.classList.remove('hidden');
    const loggedIn = status.authenticated && Boolean(status.user);
    this.elBtnTitleAccount.classList.toggle('logged-in', loggedIn);
    this.elTitleAccountLabel.textContent =
      loggedIn && status.user ? `👤 ${status.user.name}` : '👤 通行证登录';

    // Health badge
    if (status.health === 'online') {
      this.elAccHealthBadge.textContent = '🟢 通行证服务在线';
      this.elAccHealthBadge.className = 'acc-health-badge online';
    } else if (status.health === 'unreachable') {
      this.elAccHealthBadge.textContent = '🟡 服务待放行 / 离线模式';
      this.elAccHealthBadge.className = 'acc-health-badge unreachable';
    } else {
      this.elAccHealthBadge.textContent = '⏳ 待检测连通性';
      this.elAccHealthBadge.className = 'acc-health-badge unknown';
    }

    // Mode tag & mandatory gate controls
    const mustLogin = status.mode === 'required' && !status.allowGuest;
    this.elAccModeTag.textContent = mustLogin
      ? '强制通行证登录'
      : status.mode === 'required'
      ? '推荐通行证 · 支持游客'
      : '可选通行证 · 支持游客';
    this.elBtnAccGuest.classList.toggle('hidden', mustLogin);
    this.elBtnCloseAccount.classList.toggle('hidden', mustLogin && !loggedIn);
    this.elBtnAccLogin.textContent = status.allowRegister
      ? '🔐 前往 FWPT 登录 / 注册'
      : '🔐 前往 FWPT 登录';

    // Guest vs Authenticated views
    this.elAccGuestView.classList.toggle('hidden', loggedIn);
    this.elAccUserView.classList.toggle('hidden', !loggedIn);

    if (loggedIn && status.user) {
      const displayName = status.user.name || '三国主帅';
      this.elAccAvatar.textContent = displayName.slice(0, 1).toUpperCase();
      this.elAccUserName.textContent = displayName;
      this.elAccUserRole.textContent = status.user.role ? status.user.role : 'FWPT 统帅';
      this.elAccUserSub.textContent = `ID: ${status.user.sub}${status.user.email ? ` · ${status.user.email}` : ''}`;
      this.syncAccountProgressSummary();
    }

    this.elAccConfigMeta.textContent = `客户端 ${status.config.clientId} · 服务 ${status.config.authBaseUrl} · 开关来源 ${status.config.overrideSource}（URL ?auth=on|off|required）`;

    if (status.lastError) {
      this.setAccountNotice(`⚠ ${status.lastError}`, 'error');
    } else if (loggedIn) {
      this.setAccountNotice(null);
    }

    // Auto-present required login gate once on entering Title Screen
    if (
      status.initialized &&
      status.mode === 'required' &&
      !loggedIn &&
      !this.guestGateDismissed &&
      !this.requiredGateAutoShown &&
      this.isTitleVisible()
    ) {
      this.requiredGateAutoShown = true;
      this.openAccountModal();
    }
  }

  private bindAccountControls(): void {
    this.elBtnTitleAccount.addEventListener('click', () => {
      sound.unlock();
      this.openAccountModal();
      sound.sfxUiClick();
    });

    this.elBtnCloseAccount.addEventListener('click', () => {
      sound.unlock();
      this.closeAccountModal(true);
      sound.sfxUiClick();
    });

    this.elBtnAccGuest.addEventListener('click', () => {
      sound.unlock();
      this.closeAccountModal(true);
      sound.sfxUiClick();
    });

    this.elBtnAccLogin.addEventListener('click', async () => {
      sound.unlock();
      sound.sfxUiClick();
      this.setAccountNotice('正在跳转至 FWPT 统一通行证授权页...', 'info');
      try {
        await fwptAuth.startLogin();
      } catch {
        this.setAccountNotice('⚠ 无法发起通行证跳转，请检查网络或配置后重试。', 'error');
      }
    });

    this.elBtnAccPing.addEventListener('click', async () => {
      sound.unlock();
      sound.sfxUiClick();
      this.elBtnAccPing.disabled = true;
      this.elAccHealthBadge.textContent = '⏳ 正在检测...';
      const health = await fwptAuth.checkHealth();
      this.elBtnAccPing.disabled = false;
      this.setAccountNotice(
        health === 'online'
          ? '✓ FWPT 通行证服务响应正常，可立即登录或注册！'
          : '🟡 当前无法直连或待服务端配置 CORS 放行，仍可使用游客模式与存档备份码。',
        health === 'online' ? 'ok' : 'info'
      );
    });

    this.elBtnAccRefresh.addEventListener('click', async () => {
      sound.unlock();
      sound.sfxUiClick();
      this.elBtnAccRefresh.disabled = true;
      const user = await fwptAuth.refreshUserInfo();
      await fwptAuth.checkHealth();
      this.elBtnAccRefresh.disabled = false;
      this.setAccountNotice(
        user ? `✓ 已同步最新通行证资料：${user.name}` : '⚠ 暂未刷新到最新资料，当前沿用本地会话。',
        user ? 'ok' : 'info'
      );
    });

    this.elBtnAccLogout.addEventListener('click', async () => {
      sound.unlock();
      sound.sfxUiClick();
      this.elBtnAccLogout.disabled = true;
      await fwptAuth.logout({ ssoRedirect: false });
      this.elBtnAccLogout.disabled = false;
      this.guestGateDismissed = false;
      this.setAccountNotice('已安全退出 FWPT 通行证，并切回本地游客存档槽位。', 'ok');
    });

    this.elBtnBackupExport.addEventListener('click', async () => {
      sound.unlock();
      sound.sfxUiClick();
      const code = saveStore.exportBackupCode();
      this.elBackupInput.value = code;
      this.elBackupInput.focus();
      this.elBackupInput.select();
      let copied = false;
      try {
        await navigator.clipboard.writeText(code);
        copied = true;
      } catch {
        // Clipboard API may be unavailable on non-HTTPS previews; textbox already holds full code
      }
      this.elBackupMsg.textContent = copied
        ? `✓ 已生成并复制存档备份码（${code.length} 字符）！`
        : `✓ 已生成存档备份码（${code.length} 字符），请从下方输入框复制保存！`;
      this.elBackupMsg.className = 'acc-backup-msg';
    });

    this.elBtnBackupImport.addEventListener('click', () => {
      sound.unlock();
      sound.sfxUiClick();
      const raw = this.elBackupInput.value.trim();
      const res = saveStore.importBackupCode(raw);
      this.elBackupMsg.textContent = res.ok ? `✓ ${res.message}` : `⚠ ${res.message}`;
      this.elBackupMsg.className = res.ok ? 'acc-backup-msg' : 'acc-backup-msg err';
      if (res.ok) {
        this.refreshUiFromSaveStore();
      }
    });
  }

  private enterBattle(campaignId?: string): void {
    if (this.isMandatoryAuthBlocked()) {
      this.openAccountModal();
      return;
    }
    if (campaignId && !saveStore.isCampaignUnlocked(campaignId as CampaignId)) {
      const isEn = getLocale() === 'en-US';
      const hint = saveStore.getCampaignUnlockHint(campaignId as CampaignId);
      this.showLobbyToast(`🔒 ${isEn ? hint.en : hint.zh}`);
      return;
    }
    sound.unlock();
    sound.startBgm();
    if (this.mp && this.mp.status !== 'idle') {
      this.mp.disconnect(true);
      this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
    }
    this.hideAllModals();
    this.resultModalSettled = false;
    this.postChibiRecoVisibleForResult = false;
    if (campaignId) {
      const baseCamp = CAMPAIGNS.find((c) => c.id === campaignId);
      if (baseCamp) {
        if (baseCamp.isEndless || baseCamp.id === 'sandbox') {
          const themeDef = MAP_THEME_DEFS[this.selectedMapTheme] ?? MAP_THEME_DEFS.frontier_bastion;
          this.game.setMapTheme(this.selectedMapTheme);
          this.game.startCampaign(
            { ...baseCamp, mapTheme: this.selectedMapTheme, terrainPreset: themeDef.terrainPreset },
            true
          );
        } else {
          this.game.startCampaign(baseCamp, true);
        }
      }
    } else {
      sound.playDrum();
    }
    this.syncPvpChrome(true);
    this.syncSystemPause();
    this.lastTutorialKey = '';
    this.lastDeployHoldKey = '__dirty__';
  }

  private enterTrialBattle(): void {
    if (this.isMandatoryAuthBlocked()) {
      this.openAccountModal();
      return;
    }
    if (!saveStore.isTrialUnlocked()) {
      const isEn = getLocale() === 'en-US';
      const hint = saveStore.getCampaignUnlockHint('trial');
      this.showLobbyToast(`🔒 ${isEn ? hint.en : hint.zh}`);
      return;
    }
    sound.unlock();
    sound.startBgm();
    if (this.mp && this.mp.status !== 'idle') {
      this.mp.disconnect(true);
      this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
    }
    this.hideAllModals();
    this.resultModalSettled = false;
    this.postChibiRecoVisibleForResult = false;
    this.game.setMapTheme(this.selectedMapTheme);
    this.game.startTrialMode(this.selectedMapTheme);
    this.syncPvpChrome(true);
    this.syncSystemPause();
    this.lastTutorialKey = '';
    this.lastDeployHoldKey = '__dirty__';
  }

  private enterDevelopmentBattle(
    rival: 'ai' | 'p2p_host' | 'p2p_guest',
    opts?: { difficulty?: 'normal' | 'hard'; rivalName?: string; mapTheme?: MapTheme }
  ): void {
    if (this.isMandatoryAuthBlocked()) {
      this.openAccountModal();
      return;
    }
    sound.unlock();
    sound.startBgm();
    this.hideAllModals();
    const theme = opts?.mapTheme ?? this.selectedMapTheme;
    this.game.setMapTheme(theme);
    this.game.setDevMapSelection(this.selectedDevMapArchetype, null);
    this.game.startDevelopmentMode(rival, opts?.difficulty ?? 'normal', {
      rivalName: opts?.rivalName,
      mapTheme: theme,
      devMapArchetype: this.selectedDevMapArchetype
    });
    this.syncPvpChrome(true);
    this.syncSystemPause();
    this.lastDevEraKey = '';
    this.lastTutorialKey = '';
    this.triggerFirstMatchModeGuide('development');
  }

  private enterPvpBattle(
    mode: 'pvp_ai' | 'pvp_host' | 'pvp_guest',
    opts?: { difficulty?: 'normal' | 'hard'; rivalName?: string; mapTheme?: MapTheme }
  ): void {
    if (this.isMandatoryAuthBlocked()) {
      this.openAccountModal();
      return;
    }
    sound.unlock();
    sound.startBgm();
    this.hideAllModals();
    const theme = opts?.mapTheme ?? this.selectedMapTheme;
    this.game.setMapTheme(theme);
    this.game.startPvpMatch(mode, {
      difficulty: opts?.difficulty,
      rivalName: opts?.rivalName,
      mapTheme: theme
    });
    this.syncPvpChrome(true);
    this.syncSystemPause();
    this.lastTutorialKey = '';
  }

  private enterSiegeBattle(
    rival: 'ai' | 'p2p_host' | 'p2p_guest',
    scenarioId: SiegeScenarioId,
    role: SiegeRole,
    opts?: { difficulty?: 'normal' | 'hard'; rivalName?: string }
  ): void {
    if (this.isMandatoryAuthBlocked()) {
      this.openAccountModal();
      return;
    }
    sound.unlock();
    sound.startBgm();
    if (rival === 'ai' && this.mp && this.mp.status !== 'idle') {
      this.mp.disconnect(true);
      this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
    }
    this.hideAllModals();
    this.selectedSiegeId = scenarioId;
    this.selectedSiegeRole = role;
    this.game.startSiegeMode(scenarioId, {
      rival,
      role,
      difficulty: opts?.difficulty ?? this.mpDifficulty,
      rivalName: opts?.rivalName
    });
    this.syncPvpChrome(true);
    this.syncSystemPause();
    this.lastTutorialKey = '';
    this.triggerFirstMatchModeGuide('siege');
  }

  private syncRaidLaneUi(): void {
    const lane = this.game.pvpRaidLane;
    if (lane === this.lastRaidLane) return;
    this.lastRaidLane = lane;
    for (const btn of this.elRaidLaneBtns) {
      const btnLane = Number(btn.dataset.lane);
      const active = btnLane === lane;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    }
  }

  private syncPvpChrome(resetTab = false): void {
    const inPvp = isPvpMode(this.game.pvpMode);
    const isDev = this.game.gameMode === 'development';
    const isSiege = this.game.gameMode === 'siege';
    const isSiegeAttacker = isSiege && this.game.siegeRole === 'attacker';

    this.elTabRaids.classList.toggle('hidden', !inPvp);
    this.elDockTabs.classList.toggle('has-raids', inPvp);
    this.elRivalBar.classList.toggle('hidden', !inPvp);
    this.stageWrap.classList.toggle('pvp-active', inPvp);
    this.stageWrap.classList.toggle('dev-active', isDev);
    this.stageWrap.classList.toggle('siege-active', isSiege);
    this.elBtnPvp.classList.toggle('live', inPvp);

    const autoSiegeKey = isSiege ? `${this.game.siegeScenarioId}|${this.game.siegeRole}` : '';
    const siegeRoleChanged = isSiege && autoSiegeKey !== this.lastAutoSiegeKey;
    this.lastAutoSiegeKey = autoSiegeKey;

    if (inPvp && isSiegeAttacker && (resetTab || siegeRoleChanged)) {
      this.switchTab('raids');
    } else if (resetTab || (!inPvp && this.activeTab === 'raids')) {
      this.switchTab('buildings');
    }
    this.elPvpRaidBar.classList.toggle(
      'hidden',
      this.isTitleVisible() || !inPvp || this.activeTab !== 'raids'
    );
    this.lastRaidLane = -99;
    this.syncRaidLaneUi();
    this.lastDeckKey = '';
    this.lastQuickKey = '__dirty__';
    this.lastStrategyKey = '__dirty__';
    this.lastSpyIntelKey = '__dirty__';
    this.lastTroopBarKey = '__dirty__';
    this.lastMobileArmyKey = '__dirty__';
    this.lastReconStatusKey = '__dirty__';
    this.lastZoomUiKey = '';
    if (resetTab) {
      this.spyIntelDismissedAt = -1;
    }
    this.lastDevEraKey = '';
    this.lastSiegeHudKey = '';
    this.lastEarlyKey = '';
    this.lastQuickUpgradeKey = '';
  }

  switchTab(tab: 'buildings' | 'heroes' | 'raids'): void {
    if (tab === 'raids' && !isPvpMode(this.game.pvpMode)) return;
    this.activeTab = tab;
    this.elTabBuildings.classList.toggle('active', tab === 'buildings');
    this.elTabHeroes.classList.toggle('active', tab === 'heroes');
    this.elTabRaids.classList.toggle('active', tab === 'raids');
    this.elPvpRaidBar.classList.toggle(
      'hidden',
      this.isTitleVisible() || !isPvpMode(this.game.pvpMode) || tab !== 'raids'
    );
    if (tab === 'raids') {
      this.game.selection = null;
      this.syncRaidLaneUi();
    }
    this.lastDeckKey = '';
  }

  private openArmoryModal(): void {
    sound.unlock();
    this.elModalPause.classList.add('hidden');
    this.elModalResult.classList.add('hidden');
    this.elArmoryForgeBanner.classList.add('hidden');
    this.renderArmory();
    this.elModalArmory.classList.remove('hidden');
    this.syncSystemPause();
    sound.sfxUiClick();
  }

  private renderArmory(): void {
    const base = import.meta.env.BASE_URL || './';
    const en = getLocale() === 'en-US';
    const { coins, refinedIron } = saveStore.data.treasury;
    const ownedDefs = saveStore.getOwnedGearDefs();

    this.elArmoryCoins.textContent = String(coins);
    this.elArmoryIron.textContent = String(refinedIron);
    this.elArmoryOwnedCount.textContent = `${ownedDefs.length}/${GEAR_LIST.length}`;
    this.elBtnArmoryForge.textContent = en
      ? `🔨 Forge(${FORGE_COST_COINS}💰)`
      : `🔨 锻造(${FORGE_COST_COINS}💰)`;
    this.elBtnArmoryForge.disabled = coins < FORGE_COST_COINS;
    this.syncArmorySummaryBadges();

    // Left Pane: 12 Heroes Roster (tapping previews hero voice!)
    this.elArmoryHeroList.innerHTML = '';
    for (const h of HERO_LIST) {
      const ht = getHeroText(h.id);
      const eq = saveStore.getHeroEquipped(h.id);
      const count = ALL_GEAR_SLOTS.filter((s) => Boolean(eq[s])).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `armory-hero-item${h.id === this.armoryHeroId ? ' active' : ''}`;
      btn.innerHTML = `
        <img src="${base}assets/portraits/${h.id}.png" alt="${ht.name}" />
        <div class="ahi-meta">
          <span class="ahi-name">${ht.name}</span>
          <span class="ahi-dots">${count > 0 ? '★'.repeat(count) + '☆'.repeat(3 - count) : en ? 'Empty' : '未配装'}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        sound.unlock();
        this.armoryHeroId = h.id;
        sound.playHeroVoice(h.id);
        this.renderArmory();
      });
      this.elArmoryHeroList.appendChild(btn);
    }

    // Right Pane: Selected Hero Header & Bonus Summary
    const heroText = getHeroText(this.armoryHeroId);
    const bonuses = saveStore.getHeroBonuses(this.armoryHeroId);
    this.elArmoryHeroImg.src = `${base}assets/portraits/${this.armoryHeroId}.png`;
    this.elArmoryHeroName.textContent = `${heroText.name} · ${heroText.title}`;
    const bonusChips: string[] = [];
    if (bonuses.atkPct > 0) bonusChips.push(`${en ? 'ATK' : '攻'}+${Math.round(bonuses.atkPct * 100)}%`);
    if (bonuses.hpFlat > 0) bonusChips.push(`${en ? 'HP' : '血'}+${bonuses.hpFlat}`);
    if (bonuses.blockBonus > 0) bonusChips.push(`${en ? 'Block' : '阻挡'}+${bonuses.blockBonus}`);
    if (bonuses.critBonus > 0) bonusChips.push(`${en ? 'Crit' : '暴击'}+${Math.round(bonuses.critBonus * 100)}%`);
    if (bonuses.speedPct > 0) bonusChips.push(`${en ? 'ASPD' : '攻速'}+${Math.round(bonuses.speedPct * 100)}%`);
    if (bonuses.reactionPct > 0) bonusChips.push(`${en ? 'React' : '反应'}+${Math.round(bonuses.reactionPct * 100)}%`);
    if (bonuses.lifestealPct > 0) bonusChips.push(`${en ? 'Leech' : '吸血'}${Math.round(bonuses.lifestealPct * 100)}%`);
    this.elArmoryHeroBonus.textContent =
      bonusChips.length > 0
        ? bonusChips.join(' · ')
        : en
        ? 'No relic equipped (updates deployed heroes live)'
        : '尚未佩戴神兵（穿戴后实时刷新战场光环）';

    // 3 Equipment Slots (weapon / armor / relic)
    const equippedMap = saveStore.getHeroEquipped(this.armoryHeroId);
    this.elArmorySlots.innerHTML = '';
    for (const slot of ALL_GEAR_SLOTS) {
      const gearId = equippedMap[slot];
      const gearDef = gearId ? getGearDef(gearId) : null;
      const slotCard = document.createElement('button');
      slotCard.type = 'button';
      slotCard.className = `armory-slot-card${gearDef ? ` filled rarity-${gearDef.rarity}` : ''}`;
      if (gearDef) {
        const gt = getGearText(gearDef.id);
        slotCard.innerHTML = `
          <div class="slot-label-row">
            <span>${getGearSlotLabel(slot)}</span>
            <span class="slot-unequip-tag">${en ? 'Tap to unequip' : '点此卸下'}</span>
          </div>
          <div class="slot-gear-name">${gearDef.icon} ${gt.name}</div>
        `;
        slotCard.addEventListener('click', () => {
          saveStore.unequipSlot(this.armoryHeroId, slot);
          this.game.refreshDeployedHeroGear();
          this.renderArmory();
          sound.sfxUiClick();
        });
      } else {
        slotCard.innerHTML = `
          <div class="slot-label-row"><span>${getGearSlotLabel(slot)}</span></div>
          <div class="slot-empty-txt">${en ? 'Empty · Pick below' : '空槽 · 选下方神兵'}</div>
        `;
      }
      this.elArmorySlots.appendChild(slotCard);
    }

    // Owned Relics Inventory Grid
    this.elArmoryInventory.innerHTML = '';
    const sortedOwned = [...ownedDefs].sort((a, b) => {
      const rDiff = GEAR_RARITY_META[b.rarity].rank - GEAR_RARITY_META[a.rarity].rank;
      if (rDiff !== 0) return rDiff;
      return a.slot.localeCompare(b.slot);
    });

    for (const gear of sortedOwned) {
      const gt = getGearText(gear.id);
      const owner = saveStore.getGearOwner(gear.id);
      const isHere = owner === this.armoryHeroId;
      const rMeta = GEAR_RARITY_META[gear.rarity];
      const card = document.createElement('div');
      card.className = `gear-inv-card rarity-${gear.rarity}`;
      const statsText = formatLocalizedGearStats(gear).slice(0, 4).join(' · ');
      const ownerText = isHere
        ? en
          ? 'Equipped here'
          : '当前已佩戴'
        : owner
        ? en
          ? `On ${getHeroText(owner).name}`
          : `${getHeroText(owner).name} 佩戴中`
        : `${getGearSlotLabel(gear.slot)} · ${en ? 'Idle' : '闲置'}`;
      card.innerHTML = `
        <div class="gic-top">
          <span class="gic-name">${gear.icon} ${gt.name}</span>
          <span class="gic-rarity" style="color:${rMeta.color}">${getGearRarityLabel(gear.rarity)}</span>
        </div>
        <div class="gic-stats">${statsText}</div>
        <div class="gic-foot">
          <span class="gic-owner">${ownerText}</span>
          <button type="button" class="gic-equip-btn${isHere ? ' equipped' : ''}">
            ${isHere ? (en ? 'Unequip' : '卸下') : owner ? (en ? 'Swap' : '换装') : en ? 'Equip' : '穿戴'}
          </button>
        </div>
      `;
      const actBtn = card.querySelector<HTMLButtonElement>('.gic-equip-btn')!;
      actBtn.addEventListener('click', () => {
        sound.unlock();
        if (isHere) {
          saveStore.unequipSlot(this.armoryHeroId, gear.slot);
        } else {
          saveStore.equipGear(this.armoryHeroId, gear.id);
        }
        this.game.refreshDeployedHeroGear();
        this.game.checkArmoryAchievements();
        this.syncAchievementsBadge();
        this.pumpAchievementToast();
        this.renderArmory();
        sound.sfxUiClick();
      });
      this.elArmoryInventory.appendChild(card);
    }
  }

  private renderLootSummary(loot: BattleLootSummary | null): void {
    if (!loot) {
      this.elResultLoot.classList.add('hidden');
      this.elResultLoot.innerHTML = '';
      return;
    }
    this.elResultLoot.classList.remove('hidden');

    const sweepText =
      loot.sweptOrbs > 0 || loot.sweptCrates > 0
        ? `自动回收：粮包×${loot.sweptOrbs} · 军需箱×${loot.sweptCrates}`
        : '战场战利品已自动清算入库';

    const coinBreakdown: string[] = [`杀敌/战功 +${loot.baseCoins}`];
    if (loot.sweptBonusCoins > 0) coinBreakdown.push(`扫荡 +${loot.sweptBonusCoins}`);
    if (loot.duplicateBonusCoins > 0) coinBreakdown.push(`神兵折算 +${loot.duplicateBonusCoins}`);

    let gearHtml = '';
    if (loot.droppedGear) {
      const g: GearDef = loot.droppedGear;
      const gt = getGearText(g.id);
      const rMeta = GEAR_RARITY_META[g.rarity];
      const statsStr = formatLocalizedGearStats(g).slice(0, 4).join(' · ');
      const tagStr = loot.droppedGearDuplicate
        ? `♻ 已拥有，自动折算 +${loot.duplicateBonusCoins} 铜钱`
        : '✨ 新解锁三国神兵！已自动存入军库';
      gearHtml = `
        <div class="loot-gear-drop rarity-${g.rarity}">
          <span class="lgd-icon">${g.icon}</span>
          <div class="lgd-body">
            <div class="lgd-title">[${getGearRarityLabel(g.rarity)}] ${gt.name} · ${getGearSlotLabel(g.slot)}</div>
            <div class="lgd-sub">${statsStr}</div>
            <div class="lgd-sub" style="color:${rMeta.color}">${tagStr}</div>
          </div>
        </div>
      `;
    }

    this.elResultLoot.innerHTML = `
      <div class="loot-head">
        <span>🏆 战利品自动结算</span>
        <span class="loot-sweep-tag">${sweepText}</span>
      </div>
      <div class="loot-currency-row">
        <div class="loot-currency-box">
          <strong>💰 +${loot.coinsEarned} 铜钱</strong>
          <small>${coinBreakdown.join(' · ')}（库藏 ${loot.totalCoinsAfter}）</small>
        </div>
        <div class="loot-currency-box iron">
          <strong>🔩 +${loot.refinedIronEarned} 精铁</strong>
          <small>自动入库（库藏 ${loot.totalRefinedIronAfter}）</small>
        </div>
      </div>
      ${gearHtml}
    `;
  }

  private bindStaticControls(): void {
    // Prevent stage UI overlay touches from leaking into canvas pan/click
    for (const el of [
      this.elInspector,
      document.getElementById('thumb-cluster')!,
      this.elRivalBar,
      this.elSpyIntelCard,
      this.elDevEraBar,
      this.elWorldEventBar,
      this.elSiegeBar,
      this.elDeployHoldBar,
      this.elTutorialBar,
      this.elModeGuideBanner,
      this.elPlacementHintBar,
      this.elMobileArmyBar,
      this.elTroopCmdBar,
      this.elBtnQuickHeal,
      this.elPvpRaidBar,
      this.elStrategyPill,
      this.elBtnEarlyWave,
      this.elBtnRadarExpand,
      this.elMinimapDock.querySelector<HTMLElement>('.minimap-zoom-bar')!
    ]) {
      el.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    }

    // Lobby 5 Mode Selector Tabs
    this.elLobbyModeDefense.addEventListener('click', () => {
      sound.unlock();
      this.switchLobbyMode('defense');
      sound.sfxUiClick();
    });
    this.elLobbyModeDev.addEventListener('click', () => {
      sound.unlock();
      this.switchLobbyMode('development');
      sound.sfxUiClick();
    });
    this.elLobbyModePvp.addEventListener('click', () => {
      sound.unlock();
      this.switchLobbyMode('pvp');
      sound.sfxUiClick();
    });
    this.elLobbyModeTrial.addEventListener('click', () => {
      sound.unlock();
      sound.sfxUiClick();
      if (!saveStore.isTrialUnlocked()) {
        const isEn = getLocale() === 'en-US';
        const hint = saveStore.getCampaignUnlockHint('trial');
        this.showLobbyToast(`🔒 ${isEn ? hint.en : hint.zh}`);
        return;
      }
      this.switchLobbyMode('trial');
      this.openTrialBriefingModal();
    });
    this.elLobbyModeSiege.addEventListener('click', () => {
      sound.unlock();
      this.switchLobbyMode('siege');
      sound.sfxUiClick();
    });

    // Historical Siege Mode Lobby Controls (PvC / PvP + Defender / Attacker + Launch)
    this.elBtnSiegePvc.addEventListener('click', () => {
      sound.unlock();
      this.siegeMatchKind = 'pvc';
      this.syncSiegeSelectionUi();
      sound.sfxUiClick();
    });
    this.elBtnSiegePvp.addEventListener('click', () => {
      sound.unlock();
      this.siegeMatchKind = 'pvp';
      this.syncSiegeSelectionUi();
      sound.sfxUiClick();
    });
    this.elBtnSiegeDef.addEventListener('click', () => {
      sound.unlock();
      this.selectedSiegeRole = 'defender';
      this.syncSiegeSelectionUi();
      sound.sfxUiClick();
    });
    this.elBtnSiegeAtk.addEventListener('click', () => {
      sound.unlock();
      this.selectedSiegeRole = 'attacker';
      this.syncSiegeSelectionUi();
      sound.sfxUiClick();
    });
    this.elBtnSiegeLaunch.addEventListener('click', () => {
      sound.unlock();
      if (this.siegeMatchKind === 'pvp') {
        this.openMultiplayerModal({ variant: 'siege', tab: 'online' });
      } else {
        this.enterSiegeBattle('ai', this.selectedSiegeId, this.selectedSiegeRole);
      }
    });

    // In-Battle Historical Siege Bar Actions (Tactic & Wall Fortify) & Top Boss Bar Focus Click
    this.elBossHudBar.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    this.elBossHudBar.addEventListener('click', () => {
      sound.unlock();
      const boss = this.game.getActiveBoss();
      if (boss) {
        this.game.setFocusEnemy(this.game.focusEnemyUid === boss.uid ? null : boss.uid);
        this.lastBossHudKey = '';
      }
    });
    this.elBtnSiegeTactic.addEventListener('click', () => {
      sound.unlock();
      if (this.game.castSiegeTactic()) {
        this.lastSiegeHudKey = '';
      }
    });
    this.elBtnSiegeFortify.addEventListener('click', () => {
      sound.unlock();
      if (this.game.fortifySiegeWall()) {
        this.lastSiegeHudKey = '';
      }
    });

    // Lobby Top Audio Toggle
    this.elBtnTitleAudio.addEventListener('click', () => {
      sound.unlock();
      const nextMute = !sound.isBgmMuted();
      sound.setBgmMuted(nextMute);
      sound.setSfxMuted(nextMute);
      if (!nextMute) {
        sound.setBgmTheme('title');
        sound.startBgm();
      }
      this.syncSettingsUi();
      sound.sfxUiClick();
    });

    // Lobby Mode Launchers (v3.8 Smart Continue + Replay Last + Soft-Lock Checks)
    this.elBtnTitleStart.addEventListener('click', () => {
      sound.unlock();
      sound.sfxUiClick();
      const reco = saveStore.getRecommendedContinueTarget();
      if (reco.mode === 'trial') {
        this.openTrialBriefingModal();
      } else if (reco.mode === 'endless') {
        if (!saveStore.isCampaignUnlocked('endless')) {
          const isEn = getLocale() === 'en-US';
          const hint = saveStore.getCampaignUnlockHint('endless');
          this.showLobbyToast(`🔒 ${isEn ? hint.en : hint.zh}`);
          return;
        }
        this.enterBattle('endless');
      } else {
        this.enterBattle(reco.campaignId || 'hulao');
      }
    });
    this.elBtnTitleReplayLast.addEventListener('click', () => {
      sound.unlock();
      sound.sfxUiClick();
      const target = saveStore.getRecommendedContinueTarget().replayLastCampaignId;
      if (!target) return;
      if (target === 'trial') {
        this.openTrialBriefingModal();
      } else if (saveStore.isCampaignUnlocked(target)) {
        this.enterBattle(target);
      } else {
        const isEn = getLocale() === 'en-US';
        const hint = saveStore.getCampaignUnlockHint(target);
        this.showLobbyToast(`🔒 ${isEn ? hint.en : hint.zh}`);
      }
    });
    this.elBtnTitleDev.addEventListener('click', () => {
      this.openMultiplayerModal({ variant: 'development', tab: 'ai' });
    });
    this.elBtnTitlePvp.addEventListener('click', () => {
      this.openMultiplayerModal({ variant: 'skirmish', tab: 'ai' });
    });
    this.elBtnTitleTrial.addEventListener('click', () => {
      sound.unlock();
      sound.sfxUiClick();
      this.openTrialBriefingModal();
    });

    // v3.8 Warlord Trial Pre-Battle Briefing Modal Controls
    document.getElementById('close-trial-briefing')!.addEventListener('click', () => {
      sound.unlock();
      sound.sfxUiClick();
      this.closeTrialBriefingModal();
    });
    this.elBtnTrialBriefBack.addEventListener('click', () => {
      sound.unlock();
      sound.sfxUiClick();
      this.closeTrialBriefingModal();
    });
    this.elBtnTrialBriefLaunch.addEventListener('click', () => {
      sound.unlock();
      sound.sfxUiClick();
      this.closeTrialBriefingModal();
      this.enterTrialBattle();
    });

    // v3.8 Pre-Battle Deployment Freeze Release Button
    this.elBtnReleaseDeployHold.addEventListener('click', () => {
      sound.unlock();
      if (this.game.releaseDeploymentHold()) {
        this.lastDeployHoldKey = '__dirty__';
      }
    });

    // Lobby Secondary Actions
    this.elBtnTitleAch.addEventListener('click', () => {
      this.openAchievementsModal();
    });
    this.elBtnTitleSettings.addEventListener('click', () => {
      this.openSettingsModal();
    });
    this.elBtnTitleResume.addEventListener('click', () => {
      this.triggerQuickResume();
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
      sound.sfxUiClick();
    });
    document.getElementById('close-endgame')!.addEventListener('click', () => {
      this.elModalEndgame.classList.add('hidden');
      this.syncSystemPause();
      sound.sfxUiClick();
    });
    this.elModalEndgame.addEventListener('click', (ev) => {
      if (ev.target === this.elModalEndgame) {
        this.elModalEndgame.classList.add('hidden');
        this.syncSystemPause();
        sound.sfxUiClick();
      }
    });
    // Consistent backdrop click-to-close across all remaining dismissible mobile modals
    for (const modalEl of [
      this.elModalCodex,
      this.elModalCamp,
      this.elModalArmory,
      this.elModalMp
    ]) {
      modalEl.addEventListener('click', (ev) => {
        if (ev.target !== modalEl) return;
        modalEl.classList.add('hidden');
        this.syncSystemPause();
        sound.sfxUiClick();
      });
    }
    this.elModalTrialBrief.addEventListener('click', (ev) => {
      if (ev.target === this.elModalTrialBrief) {
        this.closeTrialBriefingModal();
        sound.sfxUiClick();
      }
    });
    document.getElementById('btn-title-sandbox')!.addEventListener('click', () => {
      this.enterBattle('sandbox');
    });
    document.getElementById('btn-title-endless')!.addEventListener('click', () => {
      sound.unlock();
      sound.sfxUiClick();
      if (!saveStore.isCampaignUnlocked('endless')) {
        const isEn = getLocale() === 'en-US';
        const hint = saveStore.getCampaignUnlockHint('endless');
        this.showLobbyToast(`🔒 ${isEn ? hint.en : hint.zh}`);
        return;
      }
      this.enterBattle('endless');
    });
    document.getElementById('btn-title-campaigns')!.addEventListener('click', () => {
      sound.unlock();
      this.buildCampaignList();
      this.elModalCamp.classList.remove('hidden');
      this.syncSystemPause();
      sound.sfxUiClick();
    });
    document.getElementById('btn-title-codex')!.addEventListener('click', () => {
      sound.unlock();
      this.elModalCodex.classList.remove('hidden');
      this.syncSystemPause();
      sound.sfxUiClick();
    });

    // Emergency 1-Tap Critical Hero Heal Pill
    this.elBtnQuickHeal.addEventListener('click', () => {
      sound.unlock();
      const targetUid = this.quickHealUid ?? this.game.getMostWoundedHero()?.uid ?? null;
      if (targetUid !== null) {
        this.game.healHero(targetUid);
        this.lastInspKey = '';
        this.lastQuickHealKey = '';
      }
    });

    // Armory Modal Controls
    document.getElementById('btn-armory')!.addEventListener('click', () => {
      this.openArmoryModal();
    });
    document.getElementById('btn-result-armory')!.addEventListener('click', () => {
      this.openArmoryModal();
    });
    document.getElementById('close-armory')!.addEventListener('click', () => {
      this.elModalArmory.classList.add('hidden');
      if (!this.isTitleVisible() && this.game.outcome !== 'playing') {
        this.elModalResult.classList.remove('hidden');
      }
      this.syncSystemPause();
      sound.sfxUiClick();
    });
    document.getElementById('btn-armory-auto-all')!.addEventListener('click', () => {
      sound.unlock();
      saveStore.autoEquipAll(HERO_LIST.map((h) => h.id));
      this.game.refreshDeployedHeroGear();
      this.game.checkArmoryAchievements();
      this.syncAchievementsBadge();
      this.pumpAchievementToast();
      this.renderArmory();
      this.elArmoryForgeBanner.textContent = '✨ 已按名将契合度完成全员一键配装，场上武将光环已刷新！';
      this.elArmoryForgeBanner.classList.remove('hidden');
      sound.playCombo();
    });
    document.getElementById('btn-armory-auto-hero')!.addEventListener('click', () => {
      sound.unlock();
      saveStore.autoEquipHero(this.armoryHeroId);
      this.game.refreshDeployedHeroGear();
      this.game.checkArmoryAchievements();
      this.syncAchievementsBadge();
      this.pumpAchievementToast();
      this.renderArmory();
      sound.sfxUiClick();
    });
    this.elBtnArmoryForge.addEventListener('click', () => {
      sound.unlock();
      const res = saveStore.forgeGear();
      if (!res.ok || !res.gear) {
        this.elArmoryForgeBanner.textContent = `⚠ ${res.reason ?? '锻造失败'}`;
        this.elArmoryForgeBanner.classList.remove('hidden');
        sound.sfxUiClick();
        return;
      }
      const gt = getGearText(res.gear.id);
      const rLabel = getGearRarityLabel(res.gear.rarity);
      this.elArmoryForgeBanner.innerHTML = res.duplicate
        ? `<span>🔨 锻造出重复【${rLabel}】${res.gear.icon}${gt.name}，已自动返还 +${res.refundCoins ?? 90} 铜钱与 12 精铁！</span>`
        : `<span>🔥 锻造成功！获得全新【${rLabel}】${res.gear.icon} <b>${gt.name}</b>（${formatLocalizedGearStats(res.gear).slice(0, 3).join(' · ')}）</span>`;
      this.elArmoryForgeBanner.classList.remove('hidden');
      this.game.refreshDeployedHeroGear();
      this.game.checkArmoryAchievements();
      this.syncAchievementsBadge();
      this.pumpAchievementToast();
      this.renderArmory();
      sound.playCombo();
    });

    // Top HUD v2.2/v3.4 Artisan / Engineer Soldier Hire & Auto-Collect Toggle
    this.elBtnHireArtisan.addEventListener('click', () => {
      sound.unlock();
      const ok = this.game.hireArtisan();
      if (ok) {
        this.lastInspKey = '';
      } else {
        const info = this.game.getArtisanHireInfo();
        if (info.requiresBarracks) {
          // game.hireArtisan() already displayed the exact ⛺ Barracks prerequisite toast.
        } else if (!info.canHire) {
          const unitName = this.game.isBarracksRequiredForEngineers() ? '工程士兵' : '工匠';
          this.game.showToast(`👷 ${unitName}编制已满 (${info.currentMax}/${info.maxCap})！`, 1.8);
        } else {
          const unitName = this.game.isBarracksRequiredForEngineers() ? '工程士兵' : '工匠';
          this.game.showToast(
            `👷 招募第 ${info.nextCount} 名${unitName}需要 ${info.grain}粮 / ${info.coins}钱财`,
            2.2
          );
        }
        sound.sfxUiClick();
      }
    });

    this.elBtnAutoCollect.addEventListener('click', () => {
      sound.unlock();
      const on = this.game.toggleAutoCollect();
      this.syncAutoCollectUi();
      this.game.showToast(
        on ? '🧲 磁吸自动拾取：已开启' : '🧲 磁吸自动拾取：已关闭（手点可享 +20% 粮草）',
        2.0
      );
      sound.sfxUiClick();
    });

    this.elOptAutoCollect.addEventListener('click', () => {
      sound.unlock();
      this.game.toggleAutoCollect();
      this.syncAutoCollectUi();
      sound.sfxUiClick();
    });

    // Development Mode One-Tap Reclaim, Dual-Scout/Hound Espionage & Era Advance Buttons
    this.elBtnDevReclaim.addEventListener('click', () => {
      sound.unlock();
      if (this.game.reclaimNextWasteland()) {
        this.lastDevEraKey = '';
        this.lastInspKey = '';
      }
    });
    this.elBtnDevScoutCav.addEventListener('click', () => {
      sound.unlock();
      if (this.game.deployScout('scout_cavalry')) {
        this.lastDevEraKey = '';
        this.spyIntelDismissedAt = -1;
      }
    });
    this.elBtnDevSpy.addEventListener('click', () => {
      sound.unlock();
      if (this.game.deployScout('scout_infantry')) {
        this.lastDevEraKey = '';
        this.spyIntelDismissedAt = -1;
      }
    });
    // v3.6.1 Editable Custom Sovereign Name Inputs (Title Screen Dev Setup + Mid-Battle Pause/Settings)
    const bindLordNameInput = (inp: HTMLInputElement, randBtn: HTMLButtonElement): void => {
      const commit = (): void => {
        const trimmed = inp.value.trim();
        if (trimmed === this.game.getPlayerLordName()) return;
        this.applyCustomLordName(trimmed, false);
        sound.sfxUiClick();
      };
      inp.addEventListener('keydown', (ev) => {
        ev.stopPropagation();
        if (ev.key === 'Enter') {
          ev.preventDefault();
          commit();
          inp.blur();
        }
      });
      inp.addEventListener('blur', () => commit());
      randBtn.addEventListener('click', () => {
        sound.unlock();
        const nextTitle = this.pickRandomLordTitle();
        inp.value = nextTitle;
        this.applyCustomLordName(nextTitle, false);
        sound.sfxUiClick();
      });
    };
    bindLordNameInput(this.elInputLordNameTitle, this.elBtnLordNameRandTitle);
    bindLordNameInput(this.elInputLordNamePause, this.elBtnLordNameRandPause);
    this.elBtnLordNameSavePause.addEventListener('click', () => {
      sound.unlock();
      this.applyCustomLordName(this.elInputLordNamePause.value, false);
      this.elInputLordNamePause.blur();
      sound.sfxUiClick();
    });

    this.elBtnDevHound.addEventListener('click', () => {
      sound.unlock();
      if (this.game.deployPlayerHound()) {
        this.lastDevEraKey = '';
      }
    });
    this.elBtnRecruitSkyKite.addEventListener('click', () => {
      sound.unlock();
      if (this.game.recruitSkyKite()) {
        this.lastDevEraKey = '';
      }
    });
    this.elBtnOpenDiplomacy.addEventListener('click', () => {
      sound.unlock();
      this.openDiplomacyModal();
    });
    this.elBtnCloseDiplomacy.addEventListener('click', () => this.closeDiplomacyModal());
    this.elBtnDiplomacyDone.addEventListener('click', () => this.closeDiplomacyModal());
    this.elBtnReopenCharter.addEventListener('click', () => {
      sound.unlock();
      this.closeDiplomacyModal(true);
      this.openCharterModal(true);
    });
    this.elModalDiplomacy.addEventListener('click', (ev) => {
      if (ev.target === this.elModalDiplomacy) {
        this.closeDiplomacyModal();
      }
    });
    this.elBtnCloseCharter.addEventListener('click', () => this.closeCharterModal());
    this.elBtnDismissCharter.addEventListener('click', () => this.closeCharterModal());
    this.elModalCharter.addEventListener('click', (ev) => {
      if (ev.target === this.elModalCharter) {
        this.closeCharterModal();
      }
    });
    this.elBtnDevAdvance.addEventListener('click', () => {
      sound.unlock();
      this.game.advanceDevelopmentEra();
      this.lastDevEraKey = '';
    });

    // Stage Strategy Badge Tap -> Show Counter Tip Toast
    this.elStrategyPill.addEventListener('click', () => {
      sound.unlock();
      const st = this.game.getActiveStrategy();
      this.game.showToast(
        `${st.name}（${st.difficultyLabel} ×${st.stagePowerMult}）：${st.counterTip}`,
        4.0
      );
      sound.sfxUiClick();
    });

    // Collapsible Spy Recon Intel Card Actions
    this.elBtnSpyIntelClose.addEventListener('click', () => {
      sound.unlock();
      this.spyIntelDismissedAt = this.game.spyIntel?.updatedAtSec ?? Date.now();
      this.elSpyIntelCard.classList.add('hidden');
      this.lastSpyIntelKey = '__dirty__';
      sound.sfxUiClick();
    });
    this.elBtnSpyViewBase.addEventListener('click', () => {
      sound.unlock();
      this.game.jumpToEnemyBase();
      this.onManualCameraAction?.();
      sound.sfxUiClick();
    });
    this.elBtnSpyRaidWeak.addEventListener('click', () => {
      sound.unlock();
      const intel = this.game.spyIntel;
      if (intel) {
        this.game.setPvpRaidLane(intel.weakestRow);
        this.lastRaidLane = -99;
        this.syncRaidLaneUi();
        this.switchTab('raids');
        this.game.showToast(
          `🎯 已锁定敌方最薄弱的第 ${intel.weakestRow + 1} 路，点下方奇袭卡发兵！`,
          2.6
        );
      }
      sound.sfxUiClick();
    });

    // Expandable Realistic Sandtable Minimap & Compact Zoom / Overview / Jump-Enemy Strip
    this.elBtnRadarExpand.addEventListener('click', (ev) => {
      ev.stopPropagation();
      sound.unlock();
      const expanded = this.elMinimapDock.classList.toggle('expanded');
      this.stageWrap.classList.toggle('radar-expanded', expanded);
      this.elBtnRadarExpand.setAttribute('aria-expanded', String(expanded));
      this.elBtnRadarExpand.textContent = expanded ? '收' : '⛶';
      sound.sfxUiClick();
    });
    this.elBtnZoomOut.addEventListener('click', () => {
      sound.unlock();
      this.game.zoomBy(1 / 1.25);
      this.onManualCameraAction?.();
      sound.sfxUiClick();
    });
    this.elBtnZoomReset.addEventListener('click', () => {
      sound.unlock();
      this.game.resetZoom();
      this.onManualCameraAction?.();
      sound.sfxUiClick();
    });
    this.elBtnZoomIn.addEventListener('click', () => {
      sound.unlock();
      this.game.zoomBy(1.25);
      this.onManualCameraAction?.();
      sound.sfxUiClick();
    });
    this.elBtnZoomOverview.addEventListener('click', () => {
      sound.unlock();
      this.game.toggleOverviewZoom();
      this.onManualCameraAction?.();
      sound.sfxUiClick();
    });
    this.elBtnJumpEnemy.addEventListener('click', () => {
      sound.unlock();
      this.game.jumpToEnemyBase();
      this.onManualCameraAction?.();
      sound.sfxUiClick();
    });

    // Top HUD & Stage Controls
    this.elBtnPvp.addEventListener('click', () => {
      this.openMultiplayerModal({
        variant:
          this.game.gameMode === 'siege'
            ? 'siege'
            : this.game.gameMode === 'development'
            ? 'development'
            : 'skirmish'
      });
    });
    this.elBtnEarlyWave.addEventListener('click', () => {
      sound.unlock();
      this.game.callNextWaveEarly();
      this.lastEarlyKey = '';
    });
    this.elBtnQuickUpgrade.addEventListener('click', () => {
      sound.unlock();
      if (this.game.autoUpgradeBestBuilding()) {
        this.lastQuickUpgradeKey = '';
        this.lastInspKey = '';
      }
    });
    this.elBtnUndoBuild.addEventListener('click', () => {
      sound.unlock();
      if (this.game.undoLastBuild()) {
        this.lastUndoBuildKey = '';
        this.lastInspKey = '';
        try {
          navigator.vibrate?.(10);
        } catch {
          // Ignore on unsupported browsers
        }
      }
    });
    this.elBtnSmartUlt.addEventListener('click', () => {
      sound.unlock();
      const res = this.game.castSmartUltimate();
      this.lastSmartUltKey = '';
      this.lastComboKey = '';
      if (!res.cast) {
        sound.sfxUiClick();
      } else {
        try {
          navigator.vibrate?.(16);
        } catch {
          // Ignore on unsupported browsers
        }
      }
    });
    this.elBtnModeGuideClose.addEventListener('click', () => {
      sound.unlock();
      this.hideModeGuide();
      sound.sfxUiClick();
    });
    this.elBtnStratReroll.addEventListener('click', () => {
      sound.unlock();
      if (this.game.rerollStratagems()) {
        this.syncModals();
        sound.sfxUiClick();
      }
    });
    document.getElementById('btn-top-codex')?.addEventListener('click', () => {
      this.toggleCodex();
    });
    for (const laneBtn of this.elRaidLaneBtns) {
      laneBtn.addEventListener('click', () => {
        sound.unlock();
        const lane = Number(laneBtn.dataset.lane);
        this.game.setPvpRaidLane(Number.isFinite(lane) ? lane : -1);
        this.lastRaidLane = -99;
        this.syncRaidLaneUi();
        sound.sfxUiClick();
      });
    }
    this.elBtnArtillery.addEventListener('click', () => {
      sound.unlock();
      this.game.armCommanderSkill('artillery');
    });
    this.elBtnReinforce.addEventListener('click', () => {
      sound.unlock();
      this.game.armCommanderSkill('reinforce');
    });

    // Primary 1-tap Right-Thumb Combo Ultimate Button
    this.elBtnComboMain.addEventListener('click', () => {
      sound.unlock();
      const combos = this.game.getActiveCombos();
      const ready = combos.find((c) => c.fullReady && this.game.comboEnergy >= 100);
      if (ready) {
        this.game.triggerComboUltimate(ready.def.id as ComboId);
        this.lastComboKey = '';
        return;
      }
      const linked = combos.find((c) => c.fullReady);
      if (linked) {
        this.game.showToast(
          `⚡ 战意 ${Math.floor(this.game.comboEnergy)}% · 满 100% 一键释放【${linked.def.name}】`,
          2.0
        );
      } else {
        this.game.showToast('⚡ 派遣羁绊名将（如刘关张、周瑜+诸葛亮）激活合体大招！', 2.2);
      }
      sound.sfxUiClick();
    });

    // Top-Right Mini-Radar Auto-Follow Toggle
    this.elBtnAutoFollow.addEventListener('click', (ev) => {
      ev.stopPropagation();
      sound.unlock();
      this.toggleAutoFollow();
      sound.sfxUiClick();
    });

    // Non-blocking 4-step Tutorial Skip & Placement Guide Cancel
    document.getElementById('tut-skip')!.addEventListener('click', () => {
      sound.unlock();
      this.game.skipTutorial();
      this.lastTutorialKey = '';
      sound.sfxUiClick();
    });
    this.elBtnPlacementCancel.addEventListener('click', () => {
      sound.unlock();
      this.game.cancelTargeting();
      this.lastPlacementHintKey = '__dirty__';
      try {
        navigator.vibrate?.(8);
      } catch {
        // Ignore on unsupported browsers
      }
      sound.sfxUiClick();
    });

    // v3.5 Compact Sovereign Status Pill Tap -> Jump Camera to Player (or Vulnerable Enemy) Sovereign
    this.elBtnSovereignStatus.addEventListener('click', () => {
      sound.unlock();
      const pSov = this.game.playerSovereign;
      const eSov = this.game.enemySovereign;
      const pDanger = Boolean(
        pSov &&
          (pSov.underAttackTimer > 0 || pSov.status === 'vulnerable' || pSov.status === 'capturing')
      );
      const eCapturable = Boolean(
        eSov &&
          this.game.enemyBaseDiscovered &&
          (eSov.status === 'vulnerable' || eSov.status === 'capturing')
      );
      const target = !pDanger && eCapturable ? eSov : pSov;
      if (target) {
        this.game.centerCameraOnWorldPos(target.x, target.y, false);
        this.onManualCameraAction?.();
        const isEn = getLocale() === 'en-US';
        if (target.side === 'player') {
          this.game.showToast(
            pDanger
              ? isEn
                ? '🚨 Our Sovereign is in danger! Tap Defend to rescue!'
                : '🚨 我方主公遇险！点击【🏯回防】全军火速护驾！'
              : isEn
                ? `👑 ${target.name} (${Math.round((target.hp / Math.max(1, target.maxHp)) * 100)}% HP)`
                : `👑 我方主公【${target.name}】安全驻守 (${Math.round(target.hp)}/${target.maxHp})`,
            2.2
          );
        } else {
          const capPct = Math.round(
            (target.captureProgress > 1 ? target.captureProgress : target.captureProgress * 100)
          );
          this.game.showToast(
            isEn
              ? `⛓ Enemy Sovereign exposed! Capture ${capPct}% — move army in!`
              : `⛓ 敌方主公【${target.name}】受困待擒 (${capPct}%)！率军围拢即可生擒获胜！`,
            2.4
          );
        }
        try {
          navigator.vibrate?.(10);
        } catch {
          // Ignore on unsupported browsers
        }
        sound.sfxUiClick();
      }
    });

    // v2.9 / v3.2 / v3.5 All-Mode Left-Thumb Unified Army + Per-Unit-Class Quick Command Bar & Formation Sheet
    const dismissInspectorForArmyCmd = (): void => {
      this.game.inspect = null;
      this.elInspector.classList.add('hidden');
      this.lastInspKey = '';
    };

    this.elBtnTroopSelectAll.addEventListener('click', () => {
      sound.unlock();
      const count = this.game.selectAllFieldArmy();
      dismissInspectorForArmyCmd();
      if (count > 0) {
        this.game.armAttackMove();
      }
      this.lastTroopBarKey = '__dirty__';
      this.lastMobileArmyKey = '__dirty__';
      this.lastPlacementHintKey = '__dirty__';
      try {
        navigator.vibrate?.(12);
      } catch {
        // Ignore on unsupported browsers
      }
      sound.sfxUiClick();
    });

    this.elBtnMabAmove.addEventListener('click', () => {
      sound.unlock();
      dismissInspectorForArmyCmd();
      if (this.game.attackMoveArmed) {
        this.game.cancelTargeting();
      } else {
        this.game.armAttackMove();
      }
      this.lastMobileArmyKey = '__dirty__';
      this.lastPlacementHintKey = '__dirty__';
      sound.sfxUiClick();
    });

    this.elBtnMabAssault.addEventListener('click', () => {
      sound.unlock();
      dismissInspectorForArmyCmd();
      this.game.commandArmyAssaultEnemyBase();
      this.lastMobileArmyKey = '__dirty__';
      this.lastPlacementHintKey = '__dirty__';
      try {
        navigator.vibrate?.(12);
      } catch {
        // Ignore on unsupported browsers
      }
    });

    this.elBtnMabHold.addEventListener('click', () => {
      sound.unlock();
      dismissInspectorForArmyCmd();
      this.game.commandSelectedArmyHold();
      this.lastMobileArmyKey = '__dirty__';
      this.lastPlacementHintKey = '__dirty__';
    });

    this.elBtnMabDefend.addEventListener('click', () => {
      sound.unlock();
      dismissInspectorForArmyCmd();
      this.game.commandArmyDefendBase();
      this.lastMobileArmyKey = '__dirty__';
      this.lastPlacementHintKey = '__dirty__';
    });

    this.elBtnMabClear.addEventListener('click', () => {
      sound.unlock();
      this.game.clearSquadSelection();
      this.game.cancelTargeting();
      this.lastTroopBarKey = '__dirty__';
      this.lastMobileArmyKey = '__dirty__';
      this.lastPlacementHintKey = '__dirty__';
      sound.sfxUiClick();
    });

    const bindTroopQuickBtn = (btn: HTMLButtonElement, cls: TroopClassId): void => {
      btn.addEventListener('click', () => {
        sound.unlock();
        this.game.executeTroopQuickAction(cls);
        this.lastTroopBarKey = '__dirty__';
        try {
          navigator.vibrate?.(10);
        } catch {
          // Ignore on unsupported browsers
        }
      });
    };
    bindTroopQuickBtn(this.elBtnTroopCav, 'cavalry');
    bindTroopQuickBtn(this.elBtnTroopInf, 'infantry');
    bindTroopQuickBtn(this.elBtnTroopRng, 'ranged');

    this.elBtnTroopConfig.addEventListener('click', () => {
      sound.unlock();
      this.openTroopConfigModal();
    });
    this.elBtnCloseTroopConfig.addEventListener('click', () => this.closeTroopConfigModal());
    this.elBtnTroopDone.addEventListener('click', () => this.closeTroopConfigModal());
    this.elModalTroopConfig.addEventListener('click', (ev) => {
      if (ev.target === this.elModalTroopConfig) {
        this.closeTroopConfigModal();
      }
    });
    this.elBtnTroopReset.addEventListener('click', () => {
      sound.unlock();
      this.game.resetTroopClassConfigs();
      this.lastTroopBarKey = '__dirty__';
      this.renderTroopConfigModal();
      sound.sfxUiClick();
    });

    this.elBtnTech.addEventListener('click', () => {
      sound.unlock();
      this.game.upgradeTech();
    });

    this.elBtnSpeed.addEventListener('click', () => {
      sound.unlock();
      this.game.cycleTimeScale();
      sound.sfxUiClick();
    });

    this.elBtnPause.addEventListener('click', () => {
      sound.unlock();
      this.game.paused = !this.game.paused;
      sound.sfxUiClick();
    });

    this.elBtnFullscreen.addEventListener('click', () => {
      sound.unlock();
      try {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.();
        } else {
          void document.exitFullscreen?.();
        }
      } catch {
        // Ignore on iOS Safari
      }
      sound.sfxUiClick();
    });

    this.elBtnAllGuard.addEventListener('click', () => {
      sound.unlock();
      this.game.setAllHeroesStance('guard');
      this.lastInspKey = '';
    });

    this.elBtnAllAssault.addEventListener('click', () => {
      sound.unlock();
      this.game.setAllHeroesStance('assault');
      this.lastInspKey = '';
    });

    // In-Match Pause / Exit / Commercial Settings Suite Modal (#modal-pause)
    document.getElementById('btn-settings')!.addEventListener('click', () => {
      this.openSettingsModal();
    });
    const closePauseModal = () => {
      this.elModalPause.classList.add('hidden');
      this.syncSystemPause();
      sound.sfxUiClick();
    };
    document.getElementById('close-settings')!.addEventListener('click', closePauseModal);
    document.getElementById('btn-pause-resume')!.addEventListener('click', closePauseModal);
    this.elModalPause.addEventListener('click', (ev) => {
      if (ev.target === this.elModalPause) closePauseModal();
    });

    this.elBtnPauseAch.addEventListener('click', () => {
      this.elModalPause.classList.add('hidden');
      this.openAchievementsModal();
    });

    // Achievements Drawer (#modal-achievements)
    this.elBtnCloseAch.addEventListener('click', () => this.closeAchievementsModal());
    this.elModalAch.addEventListener('click', (ev) => {
      if (ev.target === this.elModalAch) this.closeAchievementsModal();
    });
    this.elAchFilterBar.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('.ach-filter-btn');
      if (!btn) return;
      sound.unlock();
      this.achFilter = (btn.dataset.cat as 'all' | AchievementCategory) || 'all';
      this.renderAchievementsModal();
      sound.sfxUiClick();
    });

    document.getElementById('btn-pause-restart')!.addEventListener('click', () => {
      sound.unlock();
      this.elModalPause.classList.add('hidden');
      if (isOnlinePvpMode(this.game.pvpMode) && this.mp?.isConnected) {
        this.mp.sendCommand({ type: 'rematch', sentAt: Date.now() });
      }
      this.game.restartCurrentMatch();
      this.syncPvpChrome(true);
      this.syncSystemPause();
      this.lastDevEraKey = '';
      this.lastTutorialKey = '';
      sound.sfxUiClick();
    });

    document.getElementById('btn-back-title')!.addEventListener('click', () => {
      sound.unlock();
      this.game.exitToTitle();
      sound.sfxUiClick();
    });

    document.getElementById('btn-result-title')!.addEventListener('click', () => {
      sound.unlock();
      this.game.exitToTitle();
      sound.sfxUiClick();
    });

    // 4-Channel Audio Mixer (Master / BGM / SFX / Hero Voices)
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
      sound.sfxUiClick();
    });

    this.elOptSfx.addEventListener('click', () => {
      sound.unlock();
      sound.applyAudioSettings({ sfxMuted: !sound.isSfxMuted() }, true);
      this.syncSettingsUi();
      sound.sfxUiClick();
    });

    this.elOptVoice.addEventListener('click', () => {
      sound.unlock();
      sound.applyAudioSettings({ voiceMuted: !sound.isVoiceMuted() }, true);
      this.syncSettingsUi();
      sound.sfxUiClick();
    });

    // Language Switcher (简体中文 / English)
    this.elOptLangZh.addEventListener('click', () => {
      sound.unlock();
      setLocale('zh-CN');
      this.game.applyDisplaySettings({ language: 'zh-CN' });
      sound.sfxUiClick();
    });
    this.elOptLangEn.addEventListener('click', () => {
      sound.unlock();
      setLocale('en-US');
      this.game.applyDisplaySettings({ language: 'en-US' });
      sound.sfxUiClick();
    });

    // Render Quality Segmented Control (ultra / high / medium)
    const bindQualityBtn = (btn: HTMLButtonElement, quality: RenderQuality): void => {
      btn.addEventListener('click', () => {
        sound.unlock();
        this.game.applyDisplaySettings({ quality });
        this.onDisplaySettingsChange?.();
        this.syncSettingsUi();
        sound.sfxUiClick();
      });
    };
    bindQualityBtn(this.elOptQualUltra, 'ultra');
    bindQualityBtn(this.elOptQualHigh, 'high');
    bindQualityBtn(this.elOptQualMedium, 'medium');

    // Display & Accessibility Toggles
    this.elOptScreenShake.addEventListener('click', () => {
      sound.unlock();
      this.game.applyDisplaySettings({ screenShake: !this.game.displaySettings.screenShake });
      this.syncSettingsUi();
      sound.sfxUiClick();
    });
    this.elOptDamageNumbers.addEventListener('click', () => {
      sound.unlock();
      this.game.applyDisplaySettings({ damageNumbers: !this.game.displaySettings.damageNumbers });
      this.syncSettingsUi();
      sound.sfxUiClick();
    });
    this.elOptShowFps.addEventListener('click', () => {
      sound.unlock();
      this.game.applyDisplaySettings({ showFps: !this.game.displaySettings.showFps });
      this.syncSettingsUi();
      sound.sfxUiClick();
    });
    this.elOptColorblind.addEventListener('click', () => {
      sound.unlock();
      const next = !this.game.displaySettings.colorblindMode;
      this.game.applyDisplaySettings({ colorblindMode: next });
      document.body.classList.toggle('colorblind-mode', next);
      this.syncSettingsUi();
      sound.sfxUiClick();
    });

    this.elOptAutoFollow.addEventListener('click', () => {
      sound.unlock();
      this.toggleAutoFollow();
      sound.sfxUiClick();
    });

    this.elOptPowerSave.addEventListener('click', () => {
      sound.unlock();
      this.togglePowerSave();
      sound.sfxUiClick();
    });

    // JSON Save File Export / Import
    this.elBtnSaveExportJson.addEventListener('click', () => {
      sound.unlock();
      try {
        const content = exportSaveJsonFileContent();
        const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sanguo-frontline-td-save-v3.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.setSaveJsonMessage(
          getLocale() === 'en-US' ? '✅ Save file exported (.json).' : '✅ 已导出商业存档备份文件 (.json)！',
          'ok'
        );
      } catch {
        this.setSaveJsonMessage(
          getLocale() === 'en-US' ? '⚠ Failed to export save file.' : '⚠ 导出存档失败，请重试。',
          'err'
        );
      }
      sound.sfxUiClick();
    });

    this.elBtnSaveImportJson.addEventListener('click', () => {
      sound.unlock();
      this.elInputSaveImportJson.value = '';
      this.elInputSaveImportJson.click();
      sound.sfxUiClick();
    });

    this.elInputSaveImportJson.addEventListener('change', () => {
      const file = this.elInputSaveImportJson.files?.[0];
      if (!file) return;
      void file.text().then((raw) => {
        const res = importSaveJsonFileContent(raw);
        if (!res.ok) {
          this.setSaveJsonMessage(`⚠ ${res.error ?? '存档文件校验失败'}`, 'err');
          return;
        }
        sound.applyAudioSettings(saveStore.data.audio, false);
        const disp = saveStore.getDisplaySettings();
        this.game.applyDisplaySettings(disp);
        document.body.classList.toggle('colorblind-mode', Boolean(disp.colorblindMode));
        setLocale(disp.language);
        this.onDisplaySettingsChange?.();
        this.refreshUiFromSaveStore();
        this.syncSettingsUi();
        this.setSaveJsonMessage(
          getLocale() === 'en-US'
            ? `✅ Save imported cleanly (${res.importedStars ?? 0} stars).`
            : `✅ 存档已安全导入合并（累计 ${res.importedStars ?? 0} 星）！`,
          'ok'
        );
        sound.playCombo();
      });
    });

    this.elBtnResetSave.addEventListener('click', () => {
      if (!this.resetConfirmArmed) {
        this.resetConfirmArmed = true;
        this.elBtnResetSave.textContent =
          getLocale() === 'en-US' ? 'Tap Again to Reset' : '再点确认清空';
        return;
      }
      saveStore.resetAll();
      this.resetConfirmArmed = false;
      this.elBtnResetSave.textContent = getLocale() === 'en-US' ? 'Cleared ✓' : '已清空 ✓';
      sound.applyAudioSettings(saveStore.data.audio, false);
      const disp = saveStore.getDisplaySettings();
      this.game.applyDisplaySettings(disp);
      document.body.classList.toggle('colorblind-mode', Boolean(disp.colorblindMode));
      this.onDisplaySettingsChange?.();
      this.game.setDifficulty(saveStore.getDifficulty());
      this.syncDifficultySelectionUi();
      this.syncSettingsUi();
      this.syncAutoCollectUi();
      this.buildCampaignList();
      this.buildTitleCampaignCards();
      this.updateTitleRecord();
      this.syncArmorySummaryBadges();
      this.syncAchievementsBadge();
      this.game.refreshDeployedHeroGear();
      sound.sfxUiClick();
    });

    // Bottom Dock Category Tabs
    this.elTabBuildings.addEventListener('click', () => {
      sound.unlock();
      this.switchTab('buildings');
      sound.sfxUiClick();
    });

    this.elTabHeroes.addEventListener('click', () => {
      sound.unlock();
      this.switchTab('heroes');
      sound.sfxUiClick();
    });

    this.elTabRaids.addEventListener('click', () => {
      sound.unlock();
      this.switchTab('raids');
      sound.sfxUiClick();
    });

    // Contextual Pill Close & Auto-Skill Toggle
    document.getElementById('insp-close')!.addEventListener('click', () => {
      this.game.inspect = null;
      sound.sfxUiClick();
    });

    this.elInspAutoBtn.addEventListener('click', () => {
      if (this.game.inspect?.kind === 'hero') {
        this.game.toggleHeroAutoSkill(this.game.inspect.uid);
        this.lastInspKey = '';
      }
    });

    // Campaigns & Codex
    document.getElementById('btn-campaigns')!.addEventListener('click', () => {
      sound.unlock();
      this.elModalPause.classList.add('hidden');
      this.buildCampaignList();
      this.elModalCamp.classList.remove('hidden');
      this.syncSystemPause();
      sound.sfxUiClick();
    });
    document.getElementById('close-campaigns')!.addEventListener('click', () => {
      this.elModalCamp.classList.add('hidden');
      this.syncSystemPause();
    });

    document.getElementById('btn-codex')!.addEventListener('click', () => {
      this.toggleCodex();
    });
    document.getElementById('close-codex')!.addEventListener('click', () => {
      this.elModalCodex.classList.add('hidden');
      this.syncSystemPause();
    });

    // Result Modal Retry (uses unified restartCurrentMatch for all 4 modes!)
    document.getElementById('btn-retry')!.addEventListener('click', () => {
      sound.unlock();
      if (isOnlinePvpMode(this.game.pvpMode)) {
        if (this.mp?.isConnected) {
          this.mp.sendCommand({ type: 'rematch', sentAt: Date.now() });
          this.game.restartCurrentMatch();
          this.elModalResult.classList.add('hidden');
          this.syncPvpChrome(true);
          this.syncSystemPause();
        } else {
          this.elModalResult.classList.add('hidden');
          this.openMultiplayerModal({
            variant:
              this.game.gameMode === 'siege'
                ? 'siege'
                : this.game.gameMode === 'development'
                ? 'development'
                : 'skirmish',
            tab: 'online'
          });
        }
        return;
      }
      this.game.restartCurrentMatch();
      this.elModalResult.classList.add('hidden');
      this.resultModalSettled = false;
      this.postChibiRecoVisibleForResult = false;
      this.syncPvpChrome(true);
      this.syncSystemPause();
      this.lastTutorialKey = '';
      this.lastDeployHoldKey = '__dirty__';
    });

    this.elBtnNextCamp.addEventListener('click', () => {
      sound.unlock();
      sound.sfxUiClick();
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
      }
      this.elModalResult.classList.add('hidden');
      this.resultModalSettled = false;
      this.postChibiRecoVisibleForResult = false;
      this.syncPvpChrome(true);
      this.syncSystemPause();
      this.lastTutorialKey = '';
      this.lastDeployHoldKey = '__dirty__';
    });
  }

  private syncDailyAndEndgameBadges(): void {
    const en = getLocale() === 'en-US';
    const canClaim = saveStore.canClaimDailySupply();
    this.elBtnTitleDailySupply.classList.toggle('claimable', canClaim);
    this.elBtnTitleDailySupply.classList.toggle('claimed', !canClaim);
    this.elTitleDailyLabel.textContent = canClaim
      ? en
        ? `+${DAILY_SUPPLY_BASE_COINS}`
        : `补给+${DAILY_SUPPLY_BASE_COINS}`
      : en
      ? 'Done'
      : '已领';
    this.elBtnTitleDailySupply.title = canClaim
      ? en
        ? `Free Daily Supply: +${DAILY_SUPPLY_BASE_COINS} Coins & +${DAILY_SUPPLY_BASE_IRON} Iron`
        : `每日免费军需：+${DAILY_SUPPLY_BASE_COINS} 铜钱 & +${DAILY_SUPPLY_BASE_IRON} 精铁`
      : t('daily.claimed');

    const cleared = saveStore.getEndgameClearedCount();
    this.elTitleEndgameBadge.textContent = `${cleared}/${ENDGAME_CHALLENGES.length}`;
  }

  private claimDailySupplyFromLobby(): void {
    sound.unlock();
    if (!saveStore.canClaimDailySupply()) {
      const en = getLocale() === 'en-US';
      this.showLobbyToast(en ? '✅ Daily Supply already claimed today!' : '✅ 今日免费军需已领取，明日再来！');
      sound.sfxUiClick();
      return;
    }
    const res = saveStore.claimDailySupply(false);
    if (res.claimed) {
      sound.playCombo();
      this.syncArmorySummaryBadges();
      this.syncDailyAndEndgameBadges();
      this.showLobbyToast(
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
          <span class="eg-meta-chip danger">🏯 ${en ? `${hpPct}% HP` : `残城 ${hpPct}%`}</span>
          <span class="eg-meta-chip">🌾${eg.startGrain} · 🔩${eg.startIron}</span>
          <span class="eg-meta-chip gold">⚡${eg.startComboEnergy}%</span>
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
    if (this.isMandatoryAuthBlocked()) {
      this.openAccountModal();
      return;
    }
    sound.unlock();
    sound.startBgm();
    if (this.mp && this.mp.status !== 'idle') {
      this.mp.disconnect(true);
      this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
    }
    this.hideAllModals();
    this.resultModalSettled = false;
    this.postChibiRecoVisibleForResult = false;
    this.game.startEndgameChallenge(challengeId, true);
    this.syncPvpChrome(true);
    this.syncSystemPause();
    this.lastTutorialKey = '';
    this.lastDeployHoldKey = '__dirty__';
  }

  private openMultiplayerModal(opts?: { variant?: PvpModeVariant; tab?: 'ai' | 'online' }): void {
    sound.unlock();
    this.elModalPause.classList.add('hidden');
    if (opts?.variant) {
      this.mpVariant = opts.variant;
      this.syncMpVariantUi();
    }
    if (opts?.tab) {
      this.switchMpTab(opts.tab);
    }
    this.syncDifficultySelectionUi();
    this.syncMapThemeSelectionUi();
    this.syncSiegeSelectionUi();
    this.elModalMp.classList.remove('hidden');
    this.syncSystemPause();
    sound.sfxUiClick();
  }

  private switchMpTab(tab: 'ai' | 'online'): void {
    this.elMpTabAi.classList.toggle('active', tab === 'ai');
    this.elMpTabOnline.classList.toggle('active', tab === 'online');
    this.elMpPanelAi.classList.toggle('hidden', tab !== 'ai');
    this.elMpPanelOnline.classList.toggle('hidden', tab !== 'online');
    if (tab === 'online') {
      void this.ensureMultiplayerManager();
    }
  }

  private buildRivalEmotes(): void {
    this.elRivalEmotes.innerHTML = '';
    this.elRaidEmoteStrip.innerHTML = '';
    for (const em of PVP_EMOTE_LIST) {
      const compactWord = em.shortLabel.replace(/^[^\u4e00-\u9fa5]+/, '').slice(0, 2);

      const rivalBtn = document.createElement('button');
      rivalBtn.type = 'button';
      rivalBtn.className = 'emote-btn';
      rivalBtn.title = em.text;
      rivalBtn.setAttribute('aria-label', em.text);
      rivalBtn.textContent = `${em.icon}${compactWord}`;
      rivalBtn.addEventListener('click', () => {
        sound.unlock();
        this.game.sendPvpEmote(em.id);
      });
      this.elRivalEmotes.appendChild(rivalBtn);

      const raidBtn = document.createElement('button');
      raidBtn.type = 'button';
      raidBtn.className = 'raid-emote-btn';
      raidBtn.title = em.text;
      raidBtn.setAttribute('aria-label', em.text);
      raidBtn.innerHTML = `<span>${em.icon}</span><span class="re-txt">${compactWord}</span>`;
      raidBtn.addEventListener('click', () => {
        sound.unlock();
        this.game.sendPvpEmote(em.id);
      });
      this.elRaidEmoteStrip.appendChild(raidBtn);
    }
  }

  private updateMpStatusUi(status: ConnectionStatus, message: string): void {
    this.elMpStatusDot.className = `mp-dot ${status}`;
    this.elMpStatusText.textContent = message;

    const isWaitingOrCreating = status === 'creating' || status === 'waiting';
    const isConnected = status === 'connected';
    const isJoining = status === 'joining';

    this.elBtnMpCreate.disabled = isWaitingOrCreating || isJoining || isConnected;
    this.elBtnMpJoin.disabled = isWaitingOrCreating || isJoining || isConnected;
    this.elBtnMpCancel.classList.toggle('hidden', !isWaitingOrCreating);
    this.elBtnMpDisconnect.classList.toggle('hidden', !isConnected);
    this.elMpPingBadge.classList.toggle('hidden', !isConnected);

    if (this.mp?.roomCode && (isWaitingOrCreating || isConnected)) {
      this.elMpRoomCode.textContent = this.mp.roomCode;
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
      this.updateMpStatusUi('connected', `已直连房间 ${info.roomCode}，正在同步河山战场！`);
      const isHost = info.role === 'host';
      const rivalName = isHost ? '好友统帅 (客)' : '房主统帅 (主)';
      mgr.sendCommand({
        type: 'ready',
        playerName: this.getLocalPlayerName(isHost),
        mapTheme: isHost ? this.selectedMapTheme : undefined,
        modeVariant: isHost ? this.mpVariant : undefined,
        siegeScenarioId: isHost && this.mpVariant === 'siege' ? this.selectedSiegeId : undefined,
        siegeHostRole: isHost && this.mpVariant === 'siege' ? this.selectedSiegeRole : undefined,
        sentAt: Date.now()
      });

      if (this.mpVariant === 'siege') {
        const role: SiegeRole = isHost
          ? this.selectedSiegeRole
          : this.selectedSiegeRole === 'defender'
          ? 'attacker'
          : 'defender';
        this.enterSiegeBattle(isHost ? 'p2p_host' : 'p2p_guest', this.selectedSiegeId, role, {
          rivalName
        });
      } else if (this.mpVariant === 'development') {
        this.enterDevelopmentBattle(isHost ? 'p2p_host' : 'p2p_guest', {
          rivalName,
          mapTheme: this.selectedMapTheme
        });
      } else {
        this.enterPvpBattle(isHost ? 'pvp_host' : 'pvp_guest', {
          rivalName,
          mapTheme: this.selectedMapTheme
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
      sound.sfxUiClick();
    });

    this.elMpVarDev.addEventListener('click', () => {
      this.mpVariant = 'development';
      this.syncMpVariantUi();
      sound.sfxUiClick();
    });

    this.elMpVarSkirmish.addEventListener('click', () => {
      this.mpVariant = 'skirmish';
      this.syncMpVariantUi();
      sound.sfxUiClick();
    });

    this.elMpVarSiege.addEventListener('click', () => {
      this.mpVariant = 'siege';
      this.syncMpVariantUi();
      sound.sfxUiClick();
    });

    this.elMpSiegeDef.addEventListener('click', () => {
      this.selectedSiegeRole = 'defender';
      this.syncSiegeSelectionUi();
      sound.sfxUiClick();
    });

    this.elMpSiegeAtk.addEventListener('click', () => {
      this.selectedSiegeRole = 'attacker';
      this.syncSiegeSelectionUi();
      sound.sfxUiClick();
    });

    this.elMpTabAi.addEventListener('click', () => {
      this.switchMpTab('ai');
      sound.sfxUiClick();
    });

    this.elMpTabOnline.addEventListener('click', () => {
      this.switchMpTab('online');
      sound.sfxUiClick();
    });

    this.elBtnAiNormal.addEventListener('click', () => {
      this.mpDifficulty = 'normal';
      this.elBtnAiNormal.classList.add('active');
      this.elBtnAiHard.classList.remove('active');
      sound.sfxUiClick();
    });

    this.elBtnAiHard.addEventListener('click', () => {
      this.mpDifficulty = 'hard';
      this.elBtnAiHard.classList.add('active');
      this.elBtnAiNormal.classList.remove('active');
      sound.sfxUiClick();
    });

    this.elBtnStartPvpAi.addEventListener('click', () => {
      if (this.mp && this.mp.status !== 'idle') {
        this.mp.disconnect(true);
        this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
      }
      if (this.mpVariant === 'siege') {
        this.enterSiegeBattle('ai', this.selectedSiegeId, this.selectedSiegeRole, {
          difficulty: this.mpDifficulty
        });
      } else if (this.mpVariant === 'development') {
        this.enterDevelopmentBattle('ai', {
          difficulty: this.mpDifficulty,
          mapTheme: this.selectedMapTheme
        });
      } else {
        this.enterPvpBattle('pvp_ai', {
          difficulty: this.mpDifficulty,
          mapTheme: this.selectedMapTheme
        });
      }
    });

    this.elBtnMpCreate.addEventListener('click', async () => {
      sound.unlock();
      sound.sfxUiClick();
      try {
        const mp = await this.ensureMultiplayerManager();
        const code = await mp.createRoom();
        this.elMpRoomCode.textContent = code;
        this.elMpRoomCodeBox.classList.remove('hidden');
      } catch {
        // Handled by onStatusChange
      }
    });

    this.elBtnMpCancel.addEventListener('click', () => {
      this.mp?.disconnect(true);
      this.updateMpStatusUi('idle', '已取消房间 · 可重新创建或加入好友房间');
      sound.sfxUiClick();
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
      sound.sfxUiClick();
    });

    const triggerJoin = async () => {
      sound.unlock();
      sound.sfxUiClick();
      const raw = this.elMpRoomInput.value.trim();
      if (!raw) {
        this.updateMpStatusUi('error', '请先输入好友的 6 位房间号（如 SG-A7K2）');
        return;
      }
      try {
        const mp = await this.ensureMultiplayerManager();
        await mp.joinRoom(raw);
      } catch {
        // Handled by onStatusChange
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
      sound.sfxUiClick();
    });
  }

  private syncNowPlayingBgmUi(): void {
    const meta = sound.getBgmMetadata();
    const isEn = getLocale() === 'en-US';
    const key = `${meta.theme}|${meta.bpm}|${meta.overdrive ? 1 : 0}|${isEn ? 'en' : 'zh'}`;
    if (key === this.lastPauseBgmKey) return;
    this.lastPauseBgmKey = key;
    this.elPauseBgmLabel.textContent = meta.label;
    this.elPauseBgmMeta.textContent = meta.overdrive
      ? `${meta.bpm} BPM · ${isEn ? '🔥OVERDRIVE' : '🔥激燃'}`
      : `${meta.bpm} BPM`;
    this.elPauseBgmMeta.classList.toggle('overdrive', meta.overdrive);
    this.elBtnTitleAudio.title = `🎵 ${meta.label} (${meta.bpm} BPM)`;
  }

  private openSettingsModal(): void {
    sound.unlock();
    this.resetConfirmArmed = false;
    this.elBtnResetSave.textContent = t('settings.resetSave');
    this.elSaveJsonMsg.classList.add('hidden');
    this.elPausePrimaryRow.classList.toggle('hidden', this.isTitleVisible());
    this.lastPauseBgmKey = '';
    this.syncNowPlayingBgmUi();
    this.syncLordNameInputs();
    this.syncSettingsUi();
    this.elModalPause.classList.remove('hidden');
    this.syncSystemPause();
    sound.sfxUiClick();
  }

  private setSaveJsonMessage(text: string, tone: 'ok' | 'err'): void {
    this.elSaveJsonMsg.textContent = text;
    this.elSaveJsonMsg.className = `save-json-msg ${tone}`;
  }

  private syncAchievementsBadge(): void {
    const prog = saveStore.getAchievementProgress();
    this.elTitleAchBadge.textContent = `${prog.unlockedCount}/${prog.totalCount}`;
  }

  private openAchievementsModal(): void {
    sound.unlock();
    this.renderAchievementsModal();
    this.elModalAch.classList.remove('hidden');
    this.syncSystemPause();
    sound.sfxUiClick();
  }

  private closeAchievementsModal(): void {
    this.elModalAch.classList.add('hidden');
    this.syncSystemPause();
    sound.sfxUiClick();
  }

  private renderAchievementsModal(): void {
    const prog = saveStore.getAchievementProgress();
    const isEn = getLocale() === 'en-US';
    this.elAchProgressText.textContent = t('ach.progress', {
      unlocked: prog.unlockedCount,
      total: prog.totalCount,
      pct: prog.pct
    });
    this.elAchPointsText.textContent = t('ach.points', {
      earned: prog.pointsEarned,
      total: prog.totalPoints
    });
    this.elAchProgressFill.style.width = `${prog.pct}%`;

    const c = saveStore.data.career;
    const mins = Math.floor((c.totalPlaySec || 0) / 60);
    const hrs = Math.floor(mins / 60);
    const timeStr = hrs > 0 ? `${hrs}h${mins % 60}m` : `${mins}m`;
    const careerItems: Array<[string, string | number]> = isEn
      ? [
          ['⏱ Time', timeStr],
          ['💀 Kills', saveStore.data.totals.kills],
          ['👹 Bosses', c.bossesSlain],
          ['🐕 Spies Caught', c.spiesCaptured],
          ['📜 Verified Intel', c.verifiedIntels],
          ['⚔ Formations', c.formationsUsed],
          ['🏰 Flawless', c.flawlessWins],
          ['👑 Overlord Wins', c.hardWins]
        ]
      : [
          ['⏱ 征战时长', timeStr],
          ['💀 累计歼敌', saveStore.data.totals.kills],
          ['👹 斩杀Boss', c.bossesSlain],
          ['🐕 擒获细作', c.spiesCaptured],
          ['📜 核实军情', c.verifiedIntels],
          ['⚔ 古阵调度', c.formationsUsed],
          ['🏰 无伤完胜', c.flawlessWins],
          ['👑 霸主胜场', c.hardWins]
        ];
    this.elAchCareerStrip.innerHTML = careerItems
      .map(([lbl, val]) => `<span class="ach-career-chip">${lbl} <b>${val}</b></span>`)
      .join('');

    const filterBtns = this.elAchFilterBar.querySelectorAll<HTMLButtonElement>('.ach-filter-btn');
    for (let i = 0; i < filterBtns.length; i++) {
      const btn = filterBtns[i];
      btn.classList.toggle('active', (btn.dataset.cat || 'all') === this.achFilter);
    }

    const list =
      this.achFilter === 'all'
        ? ACHIEVEMENT_DEFS
        : ACHIEVEMENT_DEFS.filter((d) => d.category === this.achFilter);

    this.elAchGrid.innerHTML = '';
    for (const def of list) {
      const unlockedAt = prog.records[def.id];
      const unlocked = typeof unlockedAt === 'number' && unlockedAt > 0;
      const isHiddenSecret = Boolean(def.secret && !unlocked);
      const name = isHiddenSecret
        ? t('ach.secret')
        : isEn
          ? def.nameEn
          : def.nameZh;
      const desc = isHiddenSecret
        ? isEn
          ? 'Hidden Three Kingdoms feat. Discover in battle.'
          : '隐藏奇谋功勋，待主公于沙场中亲手发掘。'
        : isEn
          ? def.descEn
          : def.descZh;
      const rarityLabel = t(`ach.rarity.${def.rarity}`);
      const statusLabel = unlocked ? `✓ ${t('ach.unlocked')}` : t('ach.locked');

      const card = document.createElement('div');
      card.className = `ach-card rarity-${def.rarity}${unlocked ? ' unlocked' : ' locked'}`;
      card.innerHTML = `
        <div class="ach-card-icon">${isHiddenSecret ? '❓' : def.icon}</div>
        <div class="ach-card-body">
          <div class="ach-card-top">
            <strong class="ach-card-name">${name}</strong>
            <span class="ach-rarity-pill ${def.rarity}">${rarityLabel} +${def.points}</span>
          </div>
          <div class="ach-card-desc">${desc}</div>
          <div class="ach-card-foot">
            <span class="ach-card-cat">${t(`ach.cat.${def.category}`)}</span>
            <span class="ach-card-state${unlocked ? ' ok' : ''}">${statusLabel}</span>
          </div>
        </div>
      `;
      this.elAchGrid.appendChild(card);
    }
  }

  private pumpAchievementToast(): void {
    if (this.achToastActive) return;
    const next = this.game.consumeAchievementToast();
    if (!next) return;
    this.showAchievementToast(next);
  }

  private showAchievementToast(def: AchievementDef): void {
    this.achToastActive = true;
    const isEn = getLocale() === 'en-US';
    this.elAchToastIcon.textContent = def.icon;
    this.elAchToastPts.textContent = `+${def.points}`;
    this.elAchToastName.textContent = isEn ? def.nameEn : def.nameZh;
    this.elAchToastDesc.textContent = isEn ? def.descEn : def.descZh;
    this.elAchToast.className = `achievement-toast rarity-${def.rarity}`;
    this.syncAchievementsBadge();
    if (!this.elModalAch.classList.contains('hidden')) {
      this.renderAchievementsModal();
    }
    if (this.achToastTimer !== null) {
      window.clearTimeout(this.achToastTimer);
    }
    this.achToastTimer = window.setTimeout(() => {
      this.achToastTimer = null;
      this.elAchToast.classList.add('hidden');
      this.achToastActive = false;
      this.pumpAchievementToast();
    }, 3800);
  }

  private triggerQuickResume(): void {
    const mode = saveStore.data.lastMode || 'defense';
    if (mode === 'development') {
      this.enterDevelopmentBattle('ai', {
        difficulty: this.mpDifficulty,
        mapTheme: this.selectedMapTheme
      });
    } else if (mode === 'pvp') {
      this.enterPvpBattle('pvp_ai', {
        difficulty: this.mpDifficulty,
        mapTheme: this.selectedMapTheme
      });
    } else if (mode === 'trial') {
      this.openTrialBriefingModal();
    } else if (mode === 'siege') {
      this.enterSiegeBattle('ai', this.selectedSiegeId, this.selectedSiegeRole);
    } else {
      const lastId = (saveStore.data.lastCampaignId || 'hulao') as CampaignId;
      this.enterBattle(saveStore.isCampaignUnlocked(lastId) ? lastId : 'hulao');
    }
  }

  private syncSettingsUi(): void {
    const isEn = getLocale() === 'en-US';
    const onLabel = isEn ? 'ON' : '开启';
    const offLabel = isEn ? 'OFF' : '关闭';
    const mutedLabel = isEn ? 'Muted' : '已静音';

    const volPct = Math.round(sound.getVolume() * 100);
    const bgmPct = Math.round(sound.getBgmVolume() * 100);
    const sfxPct = Math.round(sound.getSfxVolume() * 100);
    const voicePct = Math.round(sound.getVoiceVolume() * 100);
    this.elOptVolume.value = String(volPct);
    this.elOptVolumeTxt.textContent = `${volPct}%`;
    this.elOptBgmVol.value = String(bgmPct);
    this.elOptBgmVolTxt.textContent = `${bgmPct}%`;
    this.elOptSfxVol.value = String(sfxPct);
    this.elOptSfxVolTxt.textContent = `${sfxPct}%`;
    this.elOptVoiceVol.value = String(voicePct);
    this.elOptVoiceVolTxt.textContent = `${voicePct}%`;

    const bgmOn = !sound.isBgmMuted();
    const sfxOn = !sound.isSfxMuted();
    const voiceOn = !sound.isVoiceMuted();
    this.elOptBgm.textContent = bgmOn ? onLabel : mutedLabel;
    this.elOptBgm.classList.toggle('active', bgmOn);
    this.elOptSfx.textContent = sfxOn ? onLabel : mutedLabel;
    this.elOptSfx.classList.toggle('active', sfxOn);
    this.elOptVoice.textContent = voiceOn ? onLabel : mutedLabel;
    this.elOptVoice.classList.toggle('active', voiceOn);

    const disp = this.game.displaySettings;
    this.elOptLangZh.classList.toggle('active', !isEn);
    this.elOptLangEn.classList.toggle('active', isEn);
    this.elOptQualUltra.classList.toggle('active', disp.quality === 'ultra');
    this.elOptQualHigh.classList.toggle('active', disp.quality === 'high');
    this.elOptQualMedium.classList.toggle('active', disp.quality === 'medium');
    this.elOptQualUltra.textContent = isEn ? 'Ultra' : '极高';
    this.elOptQualHigh.textContent = isEn ? 'High' : '高清';
    this.elOptQualMedium.textContent = isEn ? 'Medium' : '流畅';

    this.elOptScreenShake.textContent = disp.screenShake ? onLabel : offLabel;
    this.elOptScreenShake.classList.toggle('active', disp.screenShake);
    this.elOptDamageNumbers.textContent = disp.damageNumbers ? onLabel : offLabel;
    this.elOptDamageNumbers.classList.toggle('active', disp.damageNumbers);
    this.elOptShowFps.textContent = disp.showFps ? onLabel : offLabel;
    this.elOptShowFps.classList.toggle('active', disp.showFps);
    this.elOptColorblind.textContent = disp.colorblindMode ? onLabel : offLabel;
    this.elOptColorblind.classList.toggle('active', disp.colorblindMode);

    this.elOptAutoFollow.textContent = this.prefs.autoFollow ? onLabel : offLabel;
    this.elOptAutoFollow.classList.toggle('active', this.prefs.autoFollow);
    this.elOptPowerSave.textContent = this.prefs.powerSave ? onLabel : offLabel;
    this.elOptPowerSave.classList.toggle('active', this.prefs.powerSave);
    this.elBtnTitleAudio.textContent =
      bgmOn || sfxOn ? (isEn ? '🔊 Audio' : '🔊 音律') : isEn ? '🔇 Muted' : '🔇 静音';
    this.elBtnTitleAudio.classList.toggle('active', bgmOn || sfxOn);
    this.syncAutoCollectUi();
  }

  private updateTitleRecord(): void {
    const isEn = getLocale() === 'en-US';
    const totals = saveStore.data.totals;
    const starCampaigns = CAMPAIGNS.filter((c) => ALL_STORY_CAMPAIGN_IDS.includes(c.id as CampaignId));
    const totalStars = starCampaigns.reduce((acc, c) => acc + saveStore.getRecord(c.id).stars, 0);
    const maxStars = starCampaigns.length * 3;
    const bestEndless = saveStore.getBestEndlessWave();
    const bestTrial = saveStore.getBestTrialTimeSec();
    const devWins = saveStore.data.devWins;
    const hasHistory =
      totalStars > 0 ||
      totals.wins > 0 ||
      totals.kills > 0 ||
      bestEndless > 0 ||
      devWins > 0 ||
      bestTrial !== null ||
      Boolean(saveStore.data.lastMode);

    this.elBtnTitleResume.classList.toggle('hidden', !hasHistory);

    // v3.8 Smart Continue CTA + Compact Replay-Last Button
    const reco = saveStore.getRecommendedContinueTarget();
    const recoLabel = isEn ? reco.labelEn : reco.labelZh;
    const recoSub = isEn ? reco.subEn : reco.subZh;
    this.elTitleStartLabel.textContent = `▶ ${recoLabel}`;
    this.elTitleStartSub.textContent = recoSub;
    this.elBtnTitleStart.title = `${recoLabel} — ${recoSub}`;
    this.elBtnTitleStart.dataset.recoMode = reco.mode;
    this.elBtnTitleStart.dataset.recoCampaignId = reco.campaignId ?? '';

    if (reco.replayLastCampaignId) {
      const replayDef = CAMPAIGNS.find((c) => c.id === reco.replayLastCampaignId);
      const replayName = replayDef
        ? replayDef.name.replace(/^第.关 · /, '')
        : reco.replayLastCampaignId === 'trial'
        ? isEn
          ? 'Trial'
          : '无双试炼'
        : reco.replayLastCampaignId;
      this.elBtnTitleReplayLast.classList.remove('hidden');
      this.elBtnTitleReplayLast.textContent = isEn ? `🔄 Replay: ${replayName}` : `🔄 重打上关`;
      this.elBtnTitleReplayLast.title = t('reco.replayLast', { name: replayName });
    } else {
      this.elBtnTitleReplayLast.classList.add('hidden');
    }

    // v3.8 Soft-Lock Badges for Endless & Warlord Trial
    const endlessUnlocked = saveStore.isCampaignUnlocked('endless');
    const endlessHint = saveStore.getCampaignUnlockHint('endless');
    this.elBtnTitleEndless.classList.toggle('locked-stage', !endlessUnlocked);
    this.elBtnTitleEndless.setAttribute('aria-disabled', String(!endlessUnlocked));
    this.elBtnTitleEndless.title = isEn ? endlessHint.en : endlessHint.zh;
    this.elBtnTitleEndless.textContent = !endlessUnlocked
      ? isEn
        ? '🔒 Endless'
        : '🔒 无尽守关'
      : bestEndless > 0
      ? isEn
        ? `♾ Endless (W${bestEndless})`
        : `♾ 无尽(第${bestEndless}波)`
      : isEn
      ? '♾ Endless'
      : '♾ 无尽守关';

    const trialUnlocked = saveStore.isTrialUnlocked();
    const trialHint = saveStore.getCampaignUnlockHint('trial');
    this.elLobbyModeTrial.classList.toggle('locked-stage', !trialUnlocked);
    this.elLobbyModeTrial.setAttribute('aria-disabled', String(!trialUnlocked));
    this.elLobbyModeTrial.title = isEn ? trialHint.en : trialHint.zh;
    this.elBtnTitleTrial.classList.toggle('locked-stage', !trialUnlocked);
    this.elBtnTitleTrial.setAttribute('aria-disabled', String(!trialUnlocked));
    this.elBtnTitleTrial.title = isEn ? trialHint.en : trialHint.zh;
    this.elBtnTitleTrial.textContent = trialUnlocked
      ? isEn
        ? '🔥 Warlord Trial Brief'
        : '🔥 开启神兵无双试炼'
      : isEn
      ? '🔒 Trial (Clear Stage 1)'
      : '🔒 无双试炼（过虎牢关解锁）';
    const trialSmall = this.elLobbyModeTrial.querySelector('small');
    if (trialSmall) {
      trialSmall.textContent = !trialUnlocked
        ? isEn
          ? '🔒 Clear Stage 1'
          : '🔒 过虎牢关解锁'
        : bestTrial !== null
        ? isEn
          ? `🏆 Best ${formatClock(bestTrial)} · 2x`
          : `🏆 最快 ${formatClock(bestTrial)} · 爆神兵`
        : isEn
        ? '4-Boss Gauntlet · 2x'
        : '四连斩Boss·双倍神兵';
    }

    if (
      totals.wins === 0 &&
      totals.kills === 0 &&
      bestEndless === 0 &&
      devWins === 0 &&
      bestTrial === null
    ) {
      this.elTitleRecord.textContent = isEn
        ? 'First Campaign · 3 Difficulties · 16×28 Dual-Base Conquest · 24 Achievements · 200 Starter Coins!'
        : '首次出征 · 三阶难度自由切换 · 16×28诸侯双营排兵布阵 · 24项功勋成就 · 国库赠200铜钱！';
    } else {
      const devTag = devWins > 0 ? ` · <span>发展胜 ${devWins}</span>` : '';
      const endlessTag = bestEndless > 0 ? ` · <span>无尽 第${bestEndless}波</span>` : '';
      const trialTag = bestTrial !== null ? ` · <span>试炼 ${formatClock(bestTrial)}</span>` : '';
      this.elTitleRecord.innerHTML = `战绩：<span>⭐ ${totalStars}/${maxStars}</span>${devTag}${endlessTag}${trialTag} · <span>胜 ${totals.wins}</span> · <span>歼敌 ${totals.kills}</span>`;
    }
  }

  private buildCampaignList(): void {
    const isEn = getLocale() === 'en-US';
    this.elCampList.innerHTML = '';
    for (const c of CAMPAIGNS) {
      const campId = c.id as CampaignId;
      const rec = saveStore.getRecord(c.id);
      const unlocked = saveStore.isCampaignUnlocked(campId);
      const hint = saveStore.getCampaignUnlockHint(campId);
      const hintText = isEn ? hint.en : hint.zh;
      const ruleText = isEn ? (c.victoryRuleLabelEn || '') : (c.victoryRuleLabelZh || '');
      const starHintText = isEn ? (c.threeStarHintEn || '') : (c.threeStarHintZh || '');
      const theme: MapTheme = c.mapTheme ?? 'loess_pass';
      const mapDef = MAP_THEME_DEFS[theme] ?? MAP_THEME_DEFS.loess_pass;
      const stageBgm = resolveStageBgmTheme({ mode: 'defense', campaignId: c.id, mapTheme: theme });
      const bgmName = BGM_THEME_LABELS[stageBgm] ?? '';
      const starStr = !unlocked
        ? t('unlock.lockedBadge')
        : c.isEndless
        ? `🏆 第${saveStore.data.bestEndlessWave}波`
        : '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars);
      const timeStr = rec.bestTimeSec !== null ? ` · ${rec.bestTimeSec}s` : '';
      const badgeText = c.isEndless
        ? `${c.difficulty} · 全12名将 · 无限波次`
        : `${c.difficulty} · 敌营 ${c.enemyFortressHp}${timeStr}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.campaignId = c.id;
      btn.setAttribute('aria-disabled', String(!unlocked));
      btn.className = `camp-card${unlocked && this.game.campaign.id === c.id ? ' current' : ''}${unlocked ? '' : ' locked-stage'}`;
      const stratHtml = c.strategyName
        ? `<div class="camp-strategy-tag">${c.strategyName}${c.counterTip ? ` · <span>${c.counterTip}</span>` : ''}</div>`
        : '';
      const ruleHtml =
        ruleText || starHintText
          ? `<div class="camp-rule-row">${ruleText ? `<span class="camp-rule-pill">${ruleText}</span>` : ''}${starHintText ? `<span class="camp-star-pill">${starHintText}</span>` : ''}</div>`
          : '';
      const lockHtml = unlocked ? '' : `<div class="camp-lock-hint">🔓 ${hintText}</div>`;
      btn.innerHTML = `
        <div class="camp-head-row">
          <div class="camp-title">${c.name}</div>
          <span class="camp-stars${unlocked ? '' : ' locked'}">${starStr}</span>
        </div>
        <span class="camp-badge"><span class="camp-map-tag">${mapDef.icon} ${mapDef.shortName}</span>${badgeText} · 🎵${bgmName}</span>
        ${ruleHtml}
        ${lockHtml}
        ${stratHtml}
        <div class="camp-sub">${c.subtitle}</div>
      `;
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.sfxUiClick();
        if (!saveStore.isCampaignUnlocked(campId)) {
          this.showLobbyToast(`🔒 ${hintText}`);
          return;
        }
        this.enterBattle(c.id);
      });
      this.elCampList.appendChild(btn);
    }
  }

  private buildCodex(): void {
    const base = import.meta.env.BASE_URL || './';
    const en = getLocale() === 'en-US';
    this.elCodexTitle.textContent = `📖 ${t('codex.title')} · ${t('codex.subtitle')}`;

    const tabs: Array<{ id: MobileCodexTabId; label: string }> = [
      { id: 'elements', label: `🔥 ${t('codex.tabElements')}` },
      { id: 'boss', label: `💥 ${t('codex.tabBoss')}` },
      { id: 'specialists', label: `⚔ ${t('codex.tabHeroes')}` },
      { id: 'hotkeys', label: en ? '👆 Controls' : '👆 触控速查' }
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
          sound.sfxUiClick();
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
        </div>
        <div class="codex-sec">
          <h3>${en ? '⚡ Eight Bond Combos (12 Warlords)' : '⚡ 八大羁绊合体技（12 位写实名将）'}</h3>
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
          skill: en ? 'Warm-Wine Cleave (2.4s)' : '温酒破阵斩 (蓄力2.4s)',
          counter: en
            ? 'Interrupt with Zhang Fei Roar, Electro-Chain stun, or Artillery!'
            : '对策：张飞怒吼/水雷感电眩晕或统帅炮火立即破招打断！'
        },
        {
          img: 'boss_xiahoudun',
          name: getEnemyKindLabel('boss_xiahoudun'),
          skill: en ? 'Eye-Arrow Rush (2.3s)' : '刚烈拔矢冲 (蓄力2.3s)',
          counter: en
            ? 'Break charge with Diaochan Charm, Steam Armor-Break, or Smart Ult!'
            : '对策：金圈蓄力时点【⚡一键大招】或貂蝉魅惑打断护盾！'
        },
        {
          img: 'boss_caoren',
          name: getEnemyKindLabel('boss_caoren'),
          skill: en ? 'Eight-Gates Lock (2.5s)' : '八门金锁阵 (蓄力2.5s)',
          counter: en
            ? 'Cancel his squad armor aura with Storm Vortex / Electro-Chain!'
            : '对策：风雷聚怪或水雷连锁打断，防止敌军集体高额减伤！'
        },
        {
          img: 'boss_caocao_ship',
          name: getEnemyKindLabel('boss_caocao_ship'),
          skill: en ? 'Chained-Fleet Broadside (2.4s)' : '横槊铁索炮 (蓄力2.4s)',
          counter: en
            ? 'Counter with Red Cliffs Combo or Artillery for +40G / +18% Energy!'
            : '对策：火烧赤壁合体技或炮火破招反伤 +40粮/+18%战意！'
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
      const terrains: TerrainType[] = ['plain', 'mountain', 'water', 'grass_oil', 'highland'];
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
          <h3>${en ? '🏛 6 Facilities (Lv.1 → Lv.4) & Terrain' : '🏛 六大设施四阶进阶与河山地形'}</h3>
          <ul>
            ${BUILDING_LIST.map((b) => {
              const bt = getBuildingText(b.id);
              const tiers = BUILDING_TIERS[b.id];
              return `<li><b>${bt.name}</b>：${tiers
                .map((tr, i) => `Lv.${tr.level} ${bt.tierNames[i] ?? tr.title}`)
                .join(' → ')}</li>`;
            }).join('')}
            ${terrains
              .map((tk) => {
                const m = TERRAIN_META[tk];
                const tl = getTerrainText(tk);
                return `<li><b>${m.icon} ${tl.name} (${tl.badge})</b>：${tl.rules.join(en ? '; ' : '；')}</li>`;
              })
              .join('')}
          </ul>
        </div>
      `;
      return;
    }

    const touchTips: Array<[string, string]> = [
      [en ? 'Pinch 2 Fingers' : '双指捏合缩放', en ? 'Smoothly zoom battlefield around midpoint (pan with 1 finger)' : '双指自由缩放战场视角，单指拖拽平移河山沙盘'],
      [en ? '↩ Undo Pill (3s)' : '↩ 3秒撤回按钮', en ? 'Refunds 100% Grain/Iron within 3s of misplacing a tower/hero' : '误建建筑或名将后 3 秒内点击即 100% 原价返还粮铁'],
      [en ? '⚡ Smart Ult' : '⚡ 一键智能大招', en ? 'Prioritizes ready Bond Combo Ult, else casts Full-Rage Hero Ult' : '优先释放就绪合体技，否则立即释放满怒名将绝技'],
      [en ? 'Tap Enemy / Boss' : '点击敌军 / Boss条', en ? 'Marks 10s whole-army focus fire target' : '标记 10 秒全军集火目标，快速击杀战鼓旗手与炸桥工兵'],
      [en ? '🏥 Col-0 Clinic' : '🏥 第0列城防医馆', en ? 'Reposition wounded hero to Col-0 for free +8% HP/s recovery' : '将残血名将换位至最左列，0 费用持续回血 +8%/秒'],
      [en ? '⚔ Army Bar' : '⚔ 全模式军令条', en ? 'Select All / Class Filter → Tap map to Attack-Move or Assault' : '支持全选或按骑/步/弓/名将/火鸢分类点选，指哪打哪']
    ];
    this.elCodexBody.innerHTML = `
      <div class="codex-sec codex-sec-full">
        <h3>${en ? '👆 Two-Thumb Touch & Tactical Quick Guide' : '👆 双拇指触控与 v4.0 实战速查'}</h3>
        <div class="codex-hk-list">
          ${touchTips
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
    `;
  }

  syncModals(): void {
    if (this.isTitleVisible()) {
      this.elModalStrat.classList.add('hidden');
      this.elModalCharter.classList.add('hidden');
      this.elModalResult.classList.add('hidden');
      this.charterManuallyOpened = false;
      return;
    }

    // v3.7 Opening Victory Charter auto-show on Development Mode launch
    if (this.game.outcome === 'playing' && this.game.openingCharterPending) {
      if (this.elModalCharter.classList.contains('hidden')) {
        this.openCharterModal(false);
      }
    } else if (
      !this.game.openingCharterPending &&
      !this.charterManuallyOpened &&
      !this.elModalCharter.classList.contains('hidden')
    ) {
      this.elModalCharter.classList.add('hidden');
      this.syncSystemPause();
    }

    if (this.game.awaitingStratagem && this.game.stratagemChoices.length > 0) {
      const en = getLocale() === 'en-US';
      this.elStratTitle.textContent = t('stratagem.title');
      this.elStratDesc.textContent = en
        ? 'Wave cleared! Pick 1 tactical stratagem to empower your formation:'
        : '击退本波敌军！择一奇谋强化本局阵线与组合技：';
      this.elStratChoices.innerHTML = '';
      for (const s of this.game.stratagemChoices) {
        const st = getStratagemText(s.id);
        const card = document.createElement('button');
        card.type = 'button';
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
        : `🎲 ${t('stratagem.rerollUsed')}`;
      this.elModalStrat.classList.remove('hidden');
    } else {
      this.elModalStrat.classList.add('hidden');
    }

    if (this.game.outcome !== 'playing') {
      const isEn = getLocale() === 'en-US';
      const won = this.game.outcome === 'won';
      const inPvp = isPvpMode(this.game.pvpMode);
      const isDev = this.game.gameMode === 'development';
      const isSiege = this.game.gameMode === 'siege';
      const isTrial = this.game.gameMode === 'trial';
      const isEndless = Boolean(this.game.campaign.isEndless);
      const isSandbox = this.game.campaign.victoryRule === 'sandbox';
      const isClassicStory = !inPvp && !isDev && !isSiege && !isEndless && !isTrial && !isSandbox;
      const siegeSc = isSiege ? getSiegeScenario(this.game.siegeScenarioId) : null;
      const bestTrial = saveStore.getBestTrialTimeSec();
      const bestEndless = saveStore.getBestEndlessWave();
      const starBd = this.game.getStarBreakdown();

      if (!this.resultModalSettled) {
        this.resultModalSettled = true;
        this.postChibiRecoVisibleForResult = false;
        if (won && isClassicStory && saveStore.shouldShowPostCampaignReco()) {
          saveStore.markPostCampaignRecoShown();
          this.postChibiRecoVisibleForResult = true;
        }
      }

      this.elResultRecordBadge.classList.toggle('hidden', !this.game.isNewRecord);

      const showStars = won && (isSiege || (!inPvp && !isEndless && !isTrial));
      const shownStars = isClassicStory ? starBd.stars : this.game.lastStars;
      this.elResultStars.textContent = showStars
        ? '★'.repeat(shownStars) + '☆'.repeat(3 - shownStars)
        : '';
      this.elResultStars.classList.toggle('hidden', !showStars);
      this.elResultTitle.textContent =
        isSiege && siegeSc
          ? won
            ? this.game.siegeRole === 'defender'
              ? `🏯 守城大捷 · ${siegeSc.shortName}！`
              : `🔥 攻城拔寨 · 破${siegeSc.cityBadge}！`
            : this.game.siegeRole === 'defender'
            ? `🏯 ${siegeSc.cityBadge}失守`
            : `🔥 攻克${siegeSc.cityBadge}未果`
          : isDev
          ? won
            ? '🌾 发展拓荒 · 攻城大捷！'
            : '🌾 发展战局惜败'
          : isTrial
          ? won
            ? '🔥 无双试炼 · 斩将通关！'
            : '🔥 试炼止步'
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
          ? this.game.pvpOutcomeReason ||
            (won
              ? `${siegeSc.quote} 获得 ${this.game.lastStars} 星史实功勋！`
              : `${siegeSc.name}战局胶着，善用史实秘计与固城/冲车配合再战！`)
          : inPvp
          ? this.game.pvpOutcomeReason ||
            (won
              ? `历时 ${Math.round(this.game.getElapsedSec())} 秒压制对手，累计奇袭 ${this.game.raidsSent} 次！`
              : `历时 ${Math.round(this.game.getElapsedSec())} 秒防线被破，调整发育与奇袭节奏再战！`)
          : isTrial
          ? won
            ? `速通耗时 ${formatClock(this.game.trialElapsedSec)} 横扫四大 Boss，双倍神兵宝藏已入库！`
            : 'Boss 攻势凶猛，前往【军库】强化名将神兵再战试炼！'
          : isEndless
          ? `成功坚守至第 ${this.game.endlessWaveNum} 波（最高纪录：第 ${bestEndless} 波）！`
          : won
          ? `平定【${this.game.campaign.name}】，耗时 ${Math.round(this.game.getElapsedSec())} 秒，获得 ${shownStars} 星！`
          : '防线失守，善用军医医治与工匠进阶高阶设施再战！';

      // v3.8 Aligned Star Breakdown (#result-star-breakdown)
      if (isClassicStory) {
        const citadelPct = Math.round(starBd.citadelHpRatio * 100);
        const bossLabel = isEn
          ? starBd.stageBossNameEn || starBd.stageBossNameZh
          : starBd.stageBossNameZh;
        const capReason = isEn
          ? starBd.capReasonEn || starBd.capReasonZh
          : starBd.capReasonZh || starBd.capReasonEn;
        const bossCheckHtml = starBd.hasStageBoss
          ? `<span class="rsb-check ${starBd.stageBossSlain ? 'ok' : 'miss'}">${starBd.stageBossSlain ? '[✓]' : '[✗]'} ${isEn ? `Slay Boss [${bossLabel}]` : `斩杀本关主将【${bossLabel}】`}</span>`
          : '';
        const capHtml =
          won && capReason
            ? `<div class="rsb-cap-note"><strong>${capReason}</strong></div>`
            : won && starBd.stars === 3
            ? `<div class="rsb-perfect">${t('stars.perfectThree')}</div>`
            : '';
        this.elResultStarBreakdown.innerHTML = `
          <div class="rsb-checks">
            <span class="rsb-check ${starBd.citadelOk80 ? 'ok' : 'miss'}">${starBd.citadelOk80 ? '[✓]' : '[✗]'} ${isEn ? `Citadel ≥80% (${citadelPct}%)` : `我城≥80%（${citadelPct}%）`}</span>
            ${bossCheckHtml}
          </div>
          ${capHtml}
          <div class="rsb-tags">
            <span class="rsb-tag">⚡${isEn ? 'Combos' : '合体'} <b>${starBd.combosTriggered}</b></span>
            <span class="rsb-tag">🔥${isEn ? 'Elements' : '元素'} <b>${starBd.elementalReactions}</b></span>
          </div>
        `;
        this.elResultStarBreakdown.classList.remove('hidden');
      } else {
        this.elResultStarBreakdown.classList.add('hidden');
        this.elResultStarBreakdown.innerHTML = '';
      }

      // v2.3 Post-Battle MVP Hero Spotlight Card
      const mvp = this.game.getMvpHero();
      if (mvp) {
        const base = import.meta.env.BASE_URL || './';
        this.elResultMvp.classList.remove('hidden');
        this.elResultMvp.innerHTML = `
          <img class="mvp-avatar" src="${base}assets/portraits/${mvp.defId}.png" alt="${mvp.name}" />
          <div class="mvp-body">
            <div class="mvp-head">
              <span class="mvp-crown">👑 本场 MVP</span>
              <span class="mvp-name">${mvp.name} · ${mvp.title}</span>
            </div>
            <div class="mvp-stats">
              <span>⚔ 总输出 <b>${Math.round(mvp.damageDealt).toLocaleString()}</b></span>
              <span>💀 斩敌 <b>${mvp.kills}</b></span>
            </div>
          </div>
        `;
      } else {
        this.elResultMvp.classList.add('hidden');
        this.elResultMvp.innerHTML = '';
      }

      this.elResultStats.innerHTML =
        isSiege && siegeSc
          ? `
        <span>战役：<b>${siegeSc.shortName}</b></span>
        <span>阵营：<b>${this.game.siegeRole === 'defender' ? '🛡 守城方' : '🔥 攻城方'}</b></span>
        ${
          siegeSc.hasSuspicionWin && this.game.siegeRole === 'defender'
            ? `<span>司马疑虑：<b>${Math.round(this.game.siegeSuspicion)}%</b></span>`
            : `<span>固城护甲：<b>Lv.${this.game.siegeFortifyLevel}</b></span>`
        }
        <span>歼敌：<b>${this.game.totalKills}</b></span>
      `
          : isDev
          ? `
        <span>发展阶段：<b>阶段 ${this.game.developmentEra}/3</b></span>
        <span>开垦沃土：<b>${this.game.reclaimedCount}</b></span>
        <span>奇袭：<b>${this.game.raidsSent}</b></span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
      `
        : isTrial
        ? `
        <span>试炼耗时：<b>${formatClock(this.game.trialElapsedSec)}</b></span>
        <span>最快纪录：<b>${bestTrial !== null ? formatClock(bestTrial) : '--:--'}</b></span>
        <span>斩将 Boss：<b>${this.game.bossesKilled}/${this.game.trialBossesTotal}</b></span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
      `
        : inPvp
        ? `
        <span>奇袭：<b>${this.game.raidsSent}</b></span>
        <span>产粮：<b>+${this.game.raidIncomeGrain.toFixed(1)}/s</b></span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
        <span>敌城残血：<b>${Math.round(this.game.rivalState.citadelHp)}</b></span>
      `
        : isEndless
        ? `
        <span>波次：<b>第 ${this.game.endlessWaveNum} 波</b></span>
        <span>纪录：<b>第 ${bestEndless} 波</b></span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
        <span>反应：<b>${this.game.totalReactions}</b></span>
      `
        : `
        <span>歼敌：<b>${this.game.totalKills}</b></span>
        <span>元素反应：<b>${this.game.totalReactions}</b></span>
        <span>合体技：<b>${this.game.totalCombosUsed}</b></span>
      `;

      this.renderLootSummary(this.game.lastBattleLoot);

      // v3.8 One-Time Post-Chibi / 12★ Single-Card Recommendation (#result-post-chibi-reco)
      if (this.postChibiRecoVisibleForResult) {
        this.elResultPostChibiReco.innerHTML = `
          <div class="pcr-eyebrow">${t('reco.postCampaignTitle')}</div>
          <div class="pcr-main-row">
            <div class="pcr-copy">
              <strong class="pcr-title">👑 ${isEn ? 'Grand Conquest' : '发展争霸'}</strong>
              <span class="pcr-contrast">${
                isEn
                  ? 'Unlike wave defense, build dual bases across a 16×28 map with 3-faction diplomacy & Sovereign capture.'
                  : '不同于守塔波次，发展争霸为 16×28 大沙盘双营扩地、三方外交与天命擒王！'
              }</span>
            </div>
            <button id="btn-reco-go-dev" class="btn-title-dev pcr-cta-btn" type="button">
              👑 ${isEn ? 'Launch Conquest' : '开启发展争霸'}
            </button>
          </div>
          <div class="pcr-alt-row">
            <button id="btn-reco-go-siege" class="pcr-siege-link" type="button">
              ${isEn ? 'Or try → ⚔ Historical Siege' : '也可体验 → ⚔ 名城攻防'}
            </button>
          </div>
        `;
        this.elResultPostChibiReco.classList.remove('hidden');
        this.elResultPostChibiReco.querySelector('#btn-reco-go-dev')?.addEventListener('click', () => {
          sound.unlock();
          sound.sfxUiClick();
          this.resultModalSettled = false;
          this.postChibiRecoVisibleForResult = false;
          this.enterDevelopmentBattle('ai', {
            difficulty: this.mpDifficulty,
            mapTheme: this.selectedMapTheme
          });
        });
        this.elResultPostChibiReco.querySelector('#btn-reco-go-siege')?.addEventListener('click', () => {
          sound.unlock();
          sound.sfxUiClick();
          this.resultModalSettled = false;
          this.postChibiRecoVisibleForResult = false;
          this.game.exitToTitle();
          this.switchLobbyMode('siege');
        });
      } else {
        this.elResultPostChibiReco.classList.add('hidden');
        this.elResultPostChibiReco.innerHTML = '';
      }

      // v3.8/v4.1 Aligned Result Action Buttons (Next Endgame / Same-Loadout Next Stage / Fill-3★ Retry)
      const nextEgId =
        won && this.game.activeEndgameChallengeId ? this.game.getNextEndgameChallengeId() : null;
      const nextStoryId =
        isClassicStory && won && !this.game.activeEndgameChallengeId
          ? this.game.getNextStoryCampaignId()
          : null;
      this.elBtnNextCamp.classList.toggle('hidden', !nextEgId && nextStoryId === null);
      this.elBtnNextCamp.textContent = nextEgId
        ? t('endgame.nextBtn')
        : isEn
        ? '⚔ Next Stage (Same Gear)'
        : '⚔ 同构筑下一关';

      if (isTrial) {
        this.elBtnRetry.textContent = isEn ? '⚡ Retry Speedrun' : '⚡ 再刷最快';
      } else if (isClassicStory && won && starBd.stars < 3) {
        this.elBtnRetry.textContent = isEn ? '🔄 Retry for 3★' : '🔄 重打补三星';
      } else {
        this.elBtnRetry.textContent = isEn ? '🔄 Replay Stage' : '🔄 重打本关';
      }
      this.elBtnResultArmory.textContent = isEn ? '⚒ Go to Armory' : '⚒ 前往军库';
      this.elBtnResultTitle.textContent = isEn ? '🏠 Back to Lobby' : '🏠 返回大厅';

      this.elModalResult.classList.remove('hidden');
      this.lastTutorialKey = '';
    } else {
      this.resultModalSettled = false;
      this.postChibiRecoVisibleForResult = false;
      this.elModalResult.classList.add('hidden');
    }
  }

  update(): void {
    if (this.isTitleVisible()) {
      const prog = Math.round(assets.getProgress() * 100);
      this.elTitleLoadFill.style.width = `${prog}%`;
      if (prog >= 100) {
        this.elTitleLoadTxt.textContent = '四大河山战场 · 12 名将中文配音 · 四阶设施已就绪 ✓';
        this.elTitleLoadWrap.classList.add('done');
      } else {
        this.elTitleLoadTxt.textContent = `正在加载写实战场资源... ${prog}%`;
      }
    }

    // Speed & Pause buttons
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

    // Resources, Coins & Artisans (dirty-checked to eliminate redundant 60Hz mobile DOM writes)
    const grainTxt = String(Math.floor(this.game.grain));
    if (this.elGrain.textContent !== grainTxt) this.elGrain.textContent = grainTxt;
    const ironTxt = String(Math.floor(this.game.iron));
    if (this.elIron.textContent !== ironTxt) this.elIron.textContent = ironTxt;
    const coinsTxt = String(Math.floor(this.game.getAvailableCoins()));
    if (this.elCoins.textContent !== coinsTxt) this.elCoins.textContent = coinsTxt;

    const idleArt = this.game.getIdleArtisanCount();
    const maxArt = this.game.maxArtisans;
    const hireInfo = this.game.getArtisanHireInfo();
    const needsBarracks = hireInfo.requiresBarracks;
    const isEnLocale = getLocale() === 'en-US';
    const artTxt = needsBarracks
      ? isEnLocale
        ? '🔒Brks'
        : '🔒需兵营'
      : `${idleArt}/${maxArt}`;
    if (this.elArtisans.textContent !== artTxt) {
      this.elArtisans.textContent = artTxt;
    }
    this.elBtnHireArtisan.classList.toggle('needs-barracks', needsBarracks);
    this.elBtnHireArtisan.classList.toggle('busy', !needsBarracks && idleArt === 0);
    this.elBtnHireArtisan.classList.toggle('maxed', needsBarracks || !hireInfo.canHire);
    const artTitle = needsBarracks
      ? t('barracks.needForUpgrade')
      : this.game.isBarracksRequiredForEngineers()
        ? isEnLocale
          ? `Engineer Soldiers ${idleArt}/${maxArt} (Tap to recruit)`
          : `工程士兵 ${idleArt}/${maxArt}（点按招募）`
        : isEnLocale
          ? `Artisans ${idleArt}/${maxArt}`
          : `工匠 ${idleArt}/${maxArt}`;
    if (this.elBtnHireArtisan.title !== artTitle) {
      this.elBtnHireArtisan.title = artTitle;
    }

    const rates = this.game.getIncomeRates();
    const rateKey = `${rates.grainPerSec}|${rates.ironPerSec}`;
    if (rateKey !== this.lastRatesKey) {
      this.lastRatesKey = rateKey;
      this.elGrainRate.textContent = `+${rates.grainPerSec}/s`;
      this.elIronRate.textContent = `+${rates.ironPerSec}/s`;
    }

    const techCost = this.game.getTechUpgradeCost();
    const techLbl = `T${this.game.techLevel}${techCost ? '⬆' : ''}`;
    if (this.elTechLabel.textContent !== techLbl) this.elTechLabel.textContent = techLbl;
    if (techCost) {
      const tcTxt = `${techCost.grain}/${techCost.iron}`;
      if (this.elTechCost.textContent !== tcTxt) this.elTechCost.textContent = tcTxt;
      const dis = this.game.grain < techCost.grain || this.game.iron < techCost.iron;
      if (this.elBtnTech.disabled !== dis) this.elBtnTech.disabled = dis;
    } else {
      if (this.elTechCost.textContent !== '满') this.elTechCost.textContent = '满';
      if (!this.elBtnTech.disabled) this.elBtnTech.disabled = true;
    }

    const campShort = this.game.campaign.name.slice(0, 4);
    if (this.elCampName.textContent !== campShort) this.elCampName.textContent = campShort;
    const remEnemies = this.game.getRemainingWaveEnemies();
    let waveTxt: string;
    if (this.game.gameMode === 'siege') {
      const sInfo = this.game.getSiegeHudInfo();
      waveTxt = `🏯${sInfo.scenario.cityBadge}·${formatClock(sInfo.timeRemaining)}`;
    } else if (this.game.gameMode === 'development') {
      waveTxt = `阶段${this.game.developmentEra}/3`;
    } else if (isPvpMode(this.game.pvpMode)) {
      waveTxt = `对决W${this.game.pvpWaveNumber}`;
    } else if (this.game.gameMode === 'trial') {
      waveTxt = `⏱${formatClock(this.game.trialElapsedSec)}·${this.game.currentWaveIdx + 1}/3`;
    } else if (this.game.campaign.isEndless) {
      waveTxt = `无尽${this.game.endlessWaveNum}波·${remEnemies}`;
    } else {
      waveTxt = `${this.game.currentWaveIdx + 1}/${this.game.campaign.waves.length}波·${remEnemies}`;
    }
    if (this.elWave.textContent !== waveTxt) this.elWave.textContent = waveTxt;

    const ownW = `${Math.max(0, Math.round((this.game.ownHp / this.game.ownMaxHp) * 1000) / 10)}%`;
    if (this.elOwnBar.style.width !== ownW) this.elOwnBar.style.width = ownW;
    const ownTxt = String(Math.round(this.game.ownHp));
    if (this.elOwnTxt.textContent !== ownTxt) this.elOwnTxt.textContent = ownTxt;
    const enemyW = `${Math.max(0, Math.round((this.game.enemyFortressHp / this.game.enemyFortressMaxHp) * 1000) / 10)}%`;
    if (this.elEnemyBar.style.width !== enemyW) this.elEnemyBar.style.width = enemyW;
    const enemyTxt = String(Math.round(this.game.enemyFortressHp));
    if (this.elEnemyTxt.textContent !== enemyTxt) this.elEnemyTxt.textContent = enemyTxt;

    // Development Mode Era HUD, Historical Siege HUD, Non-Occluding Top Boss HUD, Zoom/Strategy/Spy & Quick Heal
    this.updateDevelopmentEraHud();
    this.updateSiegeHud();
    this.updateBossHudBar();
    this.updateZoomToolbar();
    this.updateStrategyPill();
    this.updateSpyIntelCard();
    this.updateReconStatusUi();
    this.updateTroopCmdBar();
    this.updateMobileArmyBar();
    this.updateTutorialHud();
    this.updateModeGuideBanner();
    this.updateDeployHoldBar();
    this.updatePlacementHintBar();
    this.updateQuickHealPill();
    this.pumpAchievementToast();

    // v2.3 Early Wave Call Pill + Next Wave Intel Brief
    const early = this.game.canCallWaveEarly();
    const showEarly = !this.isTitleVisible() && early.ok;
    const nextPrev = showEarly ? this.game.getNextWavePreview() : null;
    const earlyKey = showEarly
      ? `1|${early.bonusGrain}|${early.bonusCoins}|${nextPrev?.waveNum ?? 0}|${nextPrev?.hasBoss ? 1 : 0}|${nextPrev?.summary ?? ''}`
      : '0';
    if (earlyKey !== this.lastEarlyKey) {
      this.lastEarlyKey = earlyKey;
      this.elBtnEarlyWave.classList.toggle('hidden', !showEarly);
      this.stageWrap.classList.toggle('early-active', showEarly);
      if (showEarly) {
        const coinBonus = early.bonusCoins > 0 ? `/+${early.bonusCoins}钱` : '';
        this.elBtnEarlyWave.textContent = `⚡ 提前迎战 (+${early.bonusGrain}粮${coinBonus})`;
      }
      if (showEarly && nextPrev) {
        this.elNextWaveBrief.classList.remove('hidden');
        this.elNextWaveBrief.classList.toggle('has-boss', nextPrev.hasBoss);
        this.elNextWaveBrief.textContent = nextPrev.hasBoss
          ? `⚠ Boss来袭 · ${nextPrev.summary}`
          : `👁 第${nextPrev.waveNum}波：${nextPrev.summary}`;
      } else {
        this.elNextWaveBrief.classList.add('hidden');
      }
    }

    // v2.3 One-Tap Smart Quick Auto-Upgrade Pill
    const upgradeCand =
      !this.isTitleVisible() && this.game.outcome === 'playing'
        ? this.game.getBestAutoUpgradeCandidate()
        : null;
    const qUpKey = upgradeCand?.info.nextSpec
      ? `${upgradeCand.building.uid}|${upgradeCand.info.nextSpec.level}|${upgradeCand.info.nextSpec.title}`
      : 'none';
    if (qUpKey !== this.lastQuickUpgradeKey) {
      this.lastQuickUpgradeKey = qUpKey;
      if (upgradeCand?.info.nextSpec) {
        this.elBtnQuickUpgrade.classList.remove('hidden');
        this.elBtnQuickUpgrade.textContent = `⬆ 升Lv.${upgradeCand.info.nextSpec.level} ${upgradeCand.info.nextSpec.title.slice(0, 4)}`;
      } else {
        this.elBtnQuickUpgrade.classList.add('hidden');
      }
    }

    const streak = this.game.reactionStreak;
    if (streak >= 2 && !this.isTitleVisible()) {
      this.elStreakBadge.classList.remove('hidden');
      if (streak !== this.lastStreakShown) {
        this.lastStreakShown = streak;
        const bonusPct = getStreakDamageBonusPct(this.game);
        this.elStreakBadge.textContent =
          bonusPct > 0 ? `🔥 连携 ×${streak} +${bonusPct}%` : `🔥 连携 ×${streak}`;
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
        this.elKillSpreeBadge.textContent = isEnLocale
          ? `⚔ ${spree} Kill Spree!`
          : `⚔ ${spree}连斩!`;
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

    // v4.0 3-Second Free Build Undo Floating Pill
    const undoInfo = !this.isTitleVisible() ? this.game.getUndoBuildInfo() : null;
    const undoKey = undoInfo
      ? `${undoInfo.uid}:${undoInfo.remainingSec.toFixed(1)}:${isEnLocale ? 'en' : 'zh'}`
      : 'none';
    if (undoKey !== this.lastUndoBuildKey) {
      this.lastUndoBuildKey = undoKey;
      if (undoInfo) {
        const secStr = undoInfo.remainingSec.toFixed(1);
        const unitLbl = isEnLocale ? localizeRuntimeText(undoInfo.label) : undoInfo.label;
        this.elBtnUndoBuild.textContent = isEnLocale
          ? `↩ Undo ${unitLbl} (${secStr}s)`
          : `↩ 撤回${unitLbl.slice(0, 4)} (${secStr}s)`;
        this.elBtnUndoBuild.classList.remove('hidden');
      } else {
        this.elBtnUndoBuild.classList.add('hidden');
      }
    }

    // v4.0 Smart One-Tap Ultimate Pill (Combo Ult -> Full-Rage Hero Ult)
    const readyCombo =
      this.game.comboEnergy >= 100
        ? this.game.getActiveCombos().find((c) => c.fullReady)
        : undefined;
    const readyHero = this.game.heroes.find((h) => h.hp > 0 && h.rage >= 100);
    const smartKey = readyCombo
      ? `combo:${readyCombo.def.id}:${isEnLocale ? 'en' : 'zh'}`
      : readyHero
      ? `hero:${readyHero.uid}:${isEnLocale ? 'en' : 'zh'}`
      : `idle:${isEnLocale ? 'en' : 'zh'}`;
    if (smartKey !== this.lastSmartUltKey) {
      this.lastSmartUltKey = smartKey;
      if (readyCombo) {
        this.elBtnSmartUlt.classList.add('ready');
        this.elBtnSmartUlt.textContent = isEnLocale
          ? `⚡ ${getComboText(readyCombo.def.id).name}`
          : `⚡ ${readyCombo.def.name}`;
      } else if (readyHero) {
        const hn = getHeroText(readyHero.defId).name;
        this.elBtnSmartUlt.classList.add('ready');
        this.elBtnSmartUlt.textContent = isEnLocale ? `⚡ ${hn} Ult!` : `⚡ ${hn}绝技`;
      } else {
        this.elBtnSmartUlt.classList.remove('ready');
        this.elBtnSmartUlt.textContent = isEnLocale ? '⚡ Smart Ult' : '⚡ 一键大招';
      }
    }

    // Global Stance active indicator
    if (this.game.heroes.length > 0) {
      const maj = this.game.getMajorityHeroStance();
      this.elBtnAllGuard.classList.toggle('active', maj === 'guard');
      this.elBtnAllAssault.classList.toggle('active', maj === 'assault');
    }

    // Commander Tactical Skills (Artillery / Reinforce)
    const artCd = this.game.commanderCooldowns.artillery;
    this.elCdArtillery.textContent = artCd > 0.05 ? `${Math.ceil(artCd)}s` : '就绪';
    this.elBtnArtillery.classList.toggle('cooling', artCd > 0.05);
    this.elBtnArtillery.classList.toggle('armed', this.game.activeCommanderSkill === 'artillery');

    const reinCd = this.game.commanderCooldowns.reinforce;
    this.elCdReinforce.textContent = reinCd > 0.05 ? `${Math.ceil(reinCd)}s` : '就绪';
    this.elBtnReinforce.classList.toggle('cooling', reinCd > 0.05);
    this.elBtnReinforce.classList.toggle('armed', this.game.activeCommanderSkill === 'reinforce');

    // PvP / Development Rival Bar, Raid Lane Bar & Emote Popup
    const inPvpNow = isPvpMode(this.game.pvpMode);
    this.elPvpRaidBar.classList.toggle(
      'hidden',
      this.isTitleVisible() || !inPvpNow || this.activeTab !== 'raids'
    );
    if (inPvpNow) {
      this.syncRaidLaneUi();
      const r = this.game.rivalState;
      const mapDef = MAP_THEME_DEFS[this.game.selectedMapTheme] ?? MAP_THEME_DEFS.frontier_bastion;
      const crSnap = this.game.isRts2DMap() ? this.game.getCounterReconSnapshot() : null;
      const interceptSuffix =
        crSnap && crSnap.playerInterceptKills > 0 ? `·截${crSnap.playerInterceptKills}` : '';
      this.elRivalName.textContent = r.commanderName;
      this.elRivalMeta.textContent =
        this.game.gameMode === 'siege'
          ? `🏯 ${this.game.siegeRole === 'defender' ? '攻城敌军' : '守城名将'}·T${r.techLevel}`
          : this.game.gameMode === 'development'
          ? `${mapDef.icon} 阶${r.developmentEra ?? 1}·T${r.techLevel}${interceptSuffix}`
          : `${mapDef.icon} T${r.techLevel}·奇袭${r.raidsSent}`;
      this.elRivalPing.textContent = isOnlinePvpMode(this.game.pvpMode)
        ? this.game.pvpPingMs > 0
          ? `${this.game.pvpPingMs}ms`
          : 'P2P'
        : 'AI';
      const rPct = Math.max(0, Math.min(100, (r.citadelHp / Math.max(1, r.citadelMaxHp)) * 100));
      this.elRivalHpFill.style.width = `${rPct}%`;
      this.elRivalHpTxt.textContent = String(Math.round(r.citadelHp));
    }

    // Canvas renderer displays the v2.3 animated Three Kingdoms command pennant when activeEmoteBanner is set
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
      this.elToast.textContent = this.game.toastText;
      this.elToast.classList.remove('hidden');
    } else {
      this.elToast.classList.add('hidden');
    }

    // Right-Thumb Combo Ultimate Meter & Popout
    const pct = Math.floor(this.game.comboEnergy);
    this.elComboFill.style.height = `${Math.min(100, pct)}%`;

    this.updateQuickSkills();
    this.updateStratagemStrip();
    this.updateWorldEventBar();
    this.updateDeck();
    this.updateComboCluster(pct);
    this.updateContextualPill();
  }

  private updateQuickHealPill(): void {
    const wounded =
      !this.isTitleVisible() && this.game.outcome === 'playing' ? this.game.getMostWoundedHero() : null;
    if (!wounded) {
      this.quickHealUid = null;
      if (this.lastQuickHealKey !== 'none') {
        this.lastQuickHealKey = 'none';
        this.elBtnQuickHeal.classList.add('hidden');
      }
      return;
    }

    const healInfo = this.game.getHeroHealInfo(wounded.uid);
    const hpPct = Math.max(1, Math.round((wounded.hp / Math.max(1, wounded.maxHp)) * 100));
    const cd = healInfo ? Math.ceil(healInfo.cooldown) : 0;
    const key = `${wounded.uid}|${hpPct}|${healInfo?.isHealing ? 1 : 0}|${cd}`;
    this.quickHealUid = wounded.uid;
    if (key === this.lastQuickHealKey) return;
    this.lastQuickHealKey = key;

    const name = HERO_DEFS[wounded.defId]?.name ?? '名将';
    this.elBtnQuickHeal.classList.remove('hidden');
    this.elQuickHealText.textContent = healInfo?.isHealing
      ? `${name} 治疗中 ${hpPct}%`
      : cd > 0
      ? `急治 ${name} (${cd}s)`
      : `急治 ${name} (${hpPct}%)`;
  }

  private updateTutorialHud(): void {
    const hint = !this.isTitleVisible() && this.game.outcome === 'playing' ? this.game.getTutorialHint() : null;
    const key = hint ? `${hint.step}|${hint.badge}|${hint.text}` : 'none';
    if (key === this.lastTutorialKey) return;
    this.lastTutorialKey = key;

    if (!hint) {
      this.elTutorialBar.classList.add('hidden');
      this.stageWrap.classList.remove('tutorial-active');
      return;
    }

    this.elTutorialBar.classList.remove('hidden');
    this.stageWrap.classList.add('tutorial-active');
    this.elTutBadge.textContent = `💡 ${hint.badge}`;
    this.elTutText.textContent = hint.text;
    this.elTutDots.innerHTML = Array.from({ length: hint.total }, (_, idx) => {
      const cls = idx < hint.step ? 'done' : idx === hint.step ? 'active' : '';
      return `<span class="tut-dot ${cls}"></span>`;
    }).join('');
  }

  private updateDeployHoldBar(): void {
    const active =
      !this.isTitleVisible() &&
      this.game.outcome === 'playing' &&
      this.game.deploymentHoldActive;
    const isEn = getLocale() === 'en-US';
    const key = active ? `1|${isEn ? 'en' : 'zh'}` : '0';
    if (key === this.lastDeployHoldKey) return;
    this.lastDeployHoldKey = key;

    this.elDeployHoldBar.classList.toggle('hidden', !active);
    this.stageWrap.classList.toggle('deploy-hold-active', active);
    if (!active) return;

    this.elDeployHoldText.textContent = isEn
      ? '⏸ Pre-Battle Freeze · Place 1st bldg or Start'
      : '⏸ 战前布阵冻结 · 建首座设施或开战';
    this.elDeployHoldText.title = t('deployHold.banner');
    this.elBtnReleaseDeployHold.textContent = t('deployHold.startBtn');
  }

  private updatePlacementHintBar(): void {
    const active =
      !this.isTitleVisible() &&
      this.game.outcome === 'playing' &&
      (this.game.attackMoveArmed ||
        this.game.selection !== null ||
        this.game.activeCommanderSkill !== null ||
        this.game.repositionHeroUid !== null ||
        this.game.rallyPlacementClass !== null);

    this.stageWrap.classList.toggle('placement-active', active);

    if (!active) {
      if (!this.elPlacementHintBar.classList.contains('hidden')) {
        this.elPlacementHintBar.classList.add('hidden');
        this.lastPlacementHintKey = '__dirty__';
      }
      return;
    }

    let text = '';
    let key = '';
    if (this.game.attackMoveArmed) {
      text =
        getLocale() === 'en-US'
          ? '⚔ Tap map to march army or tap enemy to focus'
          : '⚔ 点地图率军进军或点敌集火';
      key = `amove:${getLocale()}`;
    } else if (this.game.rallyPlacementClass !== null) {
      const cls = this.game.rallyPlacementClass;
      const clsLabel = cls === 'cavalry' ? '骑兵' : cls === 'infantry' ? '步兵' : '弓弩';
      text = `🚩 点击战场设立【${clsLabel}】阵位`;
      key = `rally:${cls}`;
    } else if (this.game.selection) {
      const sel = this.game.selection;
      if (sel.kind === 'building') {
        const name = BUILDING_DEFS[sel.id]?.name ?? sel.id;
        text = this.game.isRts2DMap()
          ? `🔨 点我营/据点发光格建【${name}】`
          : `🔨 点击发光格建造【${name}】`;
      } else {
        const name = HERO_DEFS[sel.id]?.name ?? sel.id;
        text = `⚔ 点击发光格部署【${name}】`;
      }
      key = `sel:${sel.kind}:${sel.id}:${this.game.isRts2DMap() ? 1 : 0}`;
    } else if (this.game.activeCommanderSkill) {
      const sk = this.game.activeCommanderSkill;
      text = sk === 'artillery' ? '🔥 点击战场呼叫【连环火炮】' : '🥁 点击战场召唤【急援步卒】';
      key = `cmd:${sk}`;
    } else if (this.game.repositionHeroUid !== null) {
      const hero = this.game.heroes.find((h) => h.uid === this.game.repositionHeroUid);
      const name = hero ? HERO_DEFS[hero.defId]?.name ?? '名将' : '名将';
      text = `📍 点击发光空地调遣【${name}】换位`;
      key = `repo:${this.game.repositionHeroUid}`;
    }

    if (key === this.lastPlacementHintKey) return;
    this.lastPlacementHintKey = key;
    this.elPlacementHintText.textContent = text;
    this.elPlacementHintBar.classList.remove('hidden');
  }

  private updateMobileArmyBar(): void {
    const counts = this.game.getTotalSelectedArmyCount();
    const show =
      !this.isTitleVisible() &&
      this.game.outcome === 'playing' &&
      (counts.total > 0 || this.game.attackMoveArmed);

    if (!show) {
      if (
        !this.elMobileArmyBar.classList.contains('hidden') ||
        this.stageWrap.classList.contains('army-bar-active')
      ) {
        this.elMobileArmyBar.classList.add('hidden');
        this.stageWrap.classList.remove('army-bar-active');
        this.lastMobileArmyKey = '__dirty__';
      }
      return;
    }

    const armed = this.game.attackMoveArmed;
    const isFogRts = this.game.isRts2DMap();
    const discovered = !isFogRts || this.game.enemyBaseDiscovered;
    const isEn = getLocale() === 'en-US';
    const key = `${counts.heroes}|${counts.allies}|${armed ? 1 : 0}|${isFogRts ? 1 : 0}|${discovered ? 1 : 0}|${isEn ? 'en' : 'zh'}`;
    if (key === this.lastMobileArmyKey) return;
    this.lastMobileArmyKey = key;

    this.elMobileArmyBar.classList.remove('hidden');
    this.stageWrap.classList.add('army-bar-active');
    this.elMabCount.textContent = isEn ? `🎖 ${counts.total}` : `🎖 ${counts.total}军`;
    this.elMabCount.title = isEn
      ? `Selected: ${counts.heroes} Heroes · ${counts.allies} Soldiers`
      : `已选 ${counts.heroes}名将 · ${counts.allies}士兵`;
    this.elBtnMabAmove.classList.toggle('active', armed);
    if (!isFogRts) {
      this.elBtnMabAssault.textContent = isEn ? '🔥Charge' : '🔥冲锋';
      this.elBtnMabAssault.classList.remove('exploring');
      this.elBtnMabAssault.title = isEn
        ? 'Charge selected army forward against enemy forces'
        : '率领选中大军向前全线冲锋破敌';
    } else {
      this.elBtnMabAssault.textContent = discovered
        ? isEn
          ? '🔥Attack'
          : '🔥攻敌'
        : isEn
          ? '🧭Scout'
          : '🧭探雾';
      this.elBtnMabAssault.classList.toggle('exploring', !discovered);
      this.elBtnMabAssault.title = discovered
        ? isEn
          ? 'Assault discovered enemy citadel & Sovereign'
          : '率军强攻已探明敌军大营并生擒敌主公'
        : isEn
          ? 'Advance into unexplored fog to find enemy camp'
          : '敌营未知，率军探索远方迷雾搜敌';
    }
    this.elBtnMabDefend.title = isFogRts
      ? isEn
        ? 'Rush army back to rescue our Sovereign'
        : '全军火速回援护驾我方主公'
      : isEn
        ? 'Fall back to defend our citadel'
        : '全军回防我方本营';
  }

  private updateReconStatusUi(): void {
    const isRts2D =
      !this.isTitleVisible() &&
      this.game.outcome === 'playing' &&
      this.game.isRts2DMap();

    if (!isRts2D) {
      if (!this.elReconSovRow.classList.contains('hidden')) {
        this.elReconSovRow.classList.add('hidden');
        this.elReconStatusPill.classList.add('hidden');
        this.elReconStatusPill.className = 'recon-status-pill hidden';
        this.elBtnSovereignStatus.classList.add('hidden');
        this.elBtnSovereignStatus.className = 'sovereign-status-pill safe hidden';
      }
      if (!this.elRaidFogLockBanner.classList.contains('hidden')) {
        this.elRaidFogLockBanner.classList.add('hidden');
        this.elRaidLaneGroup.classList.remove('hidden');
      }
      this.lastReconStatusKey = '__dirty__';
      return;
    }

    const recon = this.game.getMutualReconStatus();
    const cr = this.game.getCounterReconSnapshot();
    const pSov = this.game.playerSovereign;
    const eSov = this.game.enemySovereign;
    const isEn = getLocale() === 'en-US';
    const graceSec = Math.ceil(recon.graceRemainingSec);
    const musterSec = Math.ceil(recon.aiMusterCountdownSec);
    const raidLocked = !recon.enemyBaseDiscovered;
    const pHpPct = pSov ? Math.max(0, Math.min(100, Math.round((pSov.hp / Math.max(1, pSov.maxHp)) * 100))) : 100;
    const pCapPct = pSov
      ? Math.max(0, Math.min(100, Math.round(pSov.captureProgress > 1 ? pSov.captureProgress : pSov.captureProgress * 100)))
      : 0;
    const pDanger = Boolean(
      pSov && (pSov.underAttackTimer > 0 || pSov.status === 'vulnerable' || pSov.status === 'capturing')
    );
    const eCapPct = eSov
      ? Math.max(0, Math.min(100, Math.round(eSov.captureProgress > 1 ? eSov.captureProgress : eSov.captureProgress * 100)))
      : 0;
    const eVuln = Boolean(
      eSov && recon.enemyBaseDiscovered && (eSov.status === 'vulnerable' || eSov.status === 'capturing')
    );
    const key = [
      recon.playerBaseStatus,
      recon.aiDiscoveredPlayerBase ? 1 : 0,
      musterSec,
      graceSec > 0 ? graceSec : 0,
      raidLocked ? 1 : 0,
      pSov ? `${pSov.name}:${pSov.status}:${pHpPct}:${pCapPct}:${pDanger ? 1 : 0}` : 'none',
      eVuln ? `${eSov?.status}:${eCapPct}` : '0',
      cr.playerInterceptKills,
      cr.playerHounds,
      cr.watchtowerCount,
      isEn ? 'en' : 'zh'
    ].join('|');

    if (key === this.lastReconStatusKey) return;
    this.lastReconStatusKey = key;

    this.elReconSovRow.classList.remove('hidden');

    // 1. Compact Mutual Recon Status Pill tucked cleanly inside #rival-bar
    const crTip = isEn
      ? ` | Counter-Recon: ${cr.playerHounds} hounds, ${cr.watchtowerCount} watchtowers, ${cr.playerInterceptKills} intercepted`
      : `｜反侦察：军犬${cr.playerHounds}只 · 烽火箭塔${cr.watchtowerCount}座 · 截杀敌探${cr.playerInterceptKills}名`;
    if (recon.playerBaseStatus === 'discovered' && musterSec > 0) {
      this.elReconStatusPill.className = 'recon-status-pill mustering';
      this.elReconStatusPill.textContent = isEn
        ? `⚔Muster ${musterSec}s`
        : `⚔集结${musterSec}s`;
      this.elReconStatusPill.title = `${t('recon.mustering', { sec: musterSec })}${crTip}`;
    } else if (recon.playerBaseStatus === 'discovered') {
      this.elReconStatusPill.className = 'recon-status-pill discovered';
      this.elReconStatusPill.textContent = isEn ? '⚠Exposed' : '⚠已暴露';
      this.elReconStatusPill.title = `${t('recon.discovered')}${crTip}`;
    } else if (recon.playerBaseStatus === 'scout_spotted') {
      this.elReconStatusPill.className = 'recon-status-pill spotted';
      this.elReconStatusPill.textContent = isEn ? '👁Scout!' : '👁敌探逼近!';
      this.elReconStatusPill.title = `${t('recon.scoutSpotted')}${crTip}`;
    } else {
      this.elReconStatusPill.className = 'recon-status-pill hidden-safe';
      this.elReconStatusPill.textContent =
        graceSec > 0
          ? isEn
            ? `🌾Dev ${graceSec}s`
            : `🌾发育${graceSec}s`
          : isEn
            ? '🛡Hidden'
            : '🛡营隐蔽';
      this.elReconStatusPill.title = `${t('recon.hiddenTip')}${crTip}`;
    }

    // 2. Compact Clickable Sovereign Status Pill side-by-side inside #recon-sov-row (0px extra bar height!)
    if (pSov) {
      this.elBtnSovereignStatus.classList.remove('hidden');
      if (pDanger) {
        this.elBtnSovereignStatus.className = 'sovereign-status-pill danger';
        this.elBtnSovereignStatus.innerHTML =
          pCapPct > 0
            ? isEn
              ? `🚨Save ${pCapPct}%`
              : `🚨救主${pCapPct}%`
            : isEn
              ? `🚨${pHpPct}%`
              : `🚨护驾${pHpPct}%`;
        this.elBtnSovereignStatus.title = isEn
          ? 'Our Sovereign is under threat! Tap to jump & rescue!'
          : '我方主公遇险！点击立即跳转主公位置并调兵护驾！';
      } else if (eVuln) {
        this.elBtnSovereignStatus.className = 'sovereign-status-pill enemy-vuln';
        this.elBtnSovereignStatus.innerHTML = isEn ? `⛓Cap ${eCapPct}%` : `⛓擒王${eCapPct}%`;
        this.elBtnSovereignStatus.title = isEn
          ? 'Enemy Sovereign vulnerable! Tap to locate & capture for Victory!'
          : '敌方主公已暴露！点击定位并率军生擒获胜！';
      } else {
        const fullLord = pSov.name || this.game.getPlayerLordName();
        this.elBtnSovereignStatus.className = 'sovereign-status-pill safe';
        this.elBtnSovereignStatus.textContent = '';
        this.elBtnSovereignStatus.append('👑');
        const lblSpan = document.createElement('span');
        lblSpan.className = 'sov-lbl';
        lblSpan.textContent = fullLord;
        this.elBtnSovereignStatus.appendChild(lblSpan);
        this.elBtnSovereignStatus.append(`${pHpPct}%`);
        this.elBtnSovereignStatus.title = isEn
          ? `Our Sovereign (${fullLord}): ${pHpPct}% HP — Tap to locate`
          : `我方主公【${fullLord}】生命 ${pHpPct}%（点击定位主公）`;
      }
    } else {
      this.elBtnSovereignStatus.classList.add('hidden');
    }

    // 3. Symmetric Human Discovery Lock Banner inside #pvp-raid-bar
    this.elRaidFogLockBanner.textContent = isEn
      ? '🧭 Scout Enemy Base to Unlock Raids'
      : '🧭 先探明敌营解锁奇袭';
    this.elRaidFogLockBanner.classList.toggle('hidden', !raidLocked);
    this.elRaidLaneGroup.classList.toggle('hidden', raidLocked);
  }

  private updateTroopCmdBar(): void {
    const show = !this.isTitleVisible() && this.game.outcome === 'playing';

    if (!show) {
      if (
        !this.elTroopCmdBar.classList.contains('hidden') ||
        this.stageWrap.classList.contains('troop-bar-active')
      ) {
        this.elTroopCmdBar.classList.add('hidden');
        this.stageWrap.classList.remove('troop-bar-active');
        this.elPlacementHintBar.classList.remove('above-troop-bar');
        this.elTutorialBar.classList.remove('above-troop-bar');
        this.elPvpRaidBar.classList.remove('above-troop-bar');
        this.lastTroopBarKey = '__dirty__';
      }
      return;
    }

    const summaries = this.game.getTroopClassSummaries();
    const cav = summaries.find((s) => s.classId === 'cavalry')!;
    const inf = summaries.find((s) => s.classId === 'infantry')!;
    const rng = summaries.find((s) => s.classId === 'ranged')!;
    const activeForm = this.game.activeFormation ?? '';
    const armyTotal = this.game.getTotalSelectedArmyCount().total;
    const armed = this.game.attackMoveArmed;
    const key = [
      cav.order,
      cav.quickAction,
      inf.order,
      inf.quickAction,
      rng.order,
      rng.quickAction,
      activeForm,
      armyTotal > 0 ? 1 : 0,
      armed ? 1 : 0
    ].join('|');

    if (key === this.lastTroopBarKey) return;
    this.lastTroopBarKey = key;

    this.elTroopCmdBar.classList.remove('hidden');
    this.stageWrap.classList.add('troop-bar-active');
    this.elPlacementHintBar.classList.add('above-troop-bar');
    this.elTutorialBar.classList.add('above-troop-bar');
    this.elPvpRaidBar.classList.add('above-troop-bar');
    this.elBtnTroopSelectAll.classList.toggle('active-push', armed || armyTotal > 0);

    const cavShort = TROOP_ORDER_META[cav.order].shortLabel;
    this.elBtnTroopCav.textContent = `🐎骑·${cavShort}`;
    this.elBtnTroopCav.title = `铁骑军（${cav.orderLabel}）· 点按执行：${cav.quickActionLabel}`;
    this.elBtnTroopCav.classList.toggle('active-push', cav.order === 'flank' || cav.order === 'charge');
    this.elBtnTroopCav.classList.toggle('active-retreat', cav.order === 'retreat');

    const infShort = TROOP_ORDER_META[inf.order].shortLabel;
    this.elBtnTroopInf.textContent = `🛡步·${infShort}`;
    this.elBtnTroopInf.title = `重步营（${inf.orderLabel}）· 点按执行：${inf.quickActionLabel}`;
    this.elBtnTroopInf.classList.toggle('active-push', inf.order === 'advance');
    this.elBtnTroopInf.classList.toggle('active-hold', inf.order === 'hold');
    this.elBtnTroopInf.classList.toggle('active-retreat', inf.order === 'retreat');

    const rngShort = TROOP_ORDER_META[rng.order].shortLabel;
    this.elBtnTroopRng.textContent = `🏹弓·${rngShort}`;
    this.elBtnTroopRng.title = `弓弩炮（${rng.orderLabel}）· 点按执行：${rng.quickActionLabel}`;
    this.elBtnTroopRng.classList.toggle('active-push', rng.order === 'volley');
    this.elBtnTroopRng.classList.toggle('active-hold', rng.order === 'protect_flank');

    this.elBtnTroopConfig.classList.toggle('has-formation', Boolean(activeForm));
  }

  private openTroopConfigModal(): void {
    this.renderTroopConfigModal();
    this.elModalTroopConfig.classList.remove('hidden');
    this.syncSystemPause();
    sound.sfxUiClick();
  }

  private closeTroopConfigModal(silent = false): void {
    this.elModalTroopConfig.classList.add('hidden');
    this.syncSystemPause();
    if (!silent) {
      sound.sfxUiClick();
    }
  }

  private renderTroopConfigModal(): void {
    const isEn = getLocale() === 'en-US';
    const activeId = this.game.activeFormation;
    if (activeId && FORMATION_PRESETS[activeId]) {
      const f = FORMATION_PRESETS[activeId];
      this.elTroopCfgActiveForm.textContent = `${f.icon} ${f.name}`;
      this.elTroopCfgActiveForm.classList.add('active');
    } else {
      this.elTroopCfgActiveForm.textContent = isEn ? 'Free Formation' : '自由阵势';
      this.elTroopCfgActiveForm.classList.remove('active');
    }

    // Top Section (v3.4): 1-Tap Per-Class Field Army Selection + Touch/Hotkey Cheat Sheet
    this.elTroopCfgSelectTitle.textContent = isEn
      ? '🎯 1-Tap Field Army Class Select'
      : '🎯 一键分类点选野战部队';
    this.elTroopCfgSelectHint.textContent = isEn
      ? 'Selects & arms tap-to-march on map'
      : '点选后自动闭窗并进入进军指路';

    const classCounts = this.game.getArmyClassCounts();
    const selectItems: Array<{
      key: 'all' | ArmySelectClassId;
      id: string;
      icon: string;
      label: string;
      count: number;
      hotkey: string;
    }> = [
      {
        key: 'all',
        id: 'btn-troop-sel-all',
        icon: '⚔',
        label: isEn ? 'All' : '全军',
        count: classCounts.total,
        hotkey: 'Ctrl+A'
      },
      {
        key: 'cavalry',
        id: 'btn-troop-sel-cavalry',
        icon: '🐎',
        label: isEn ? 'Cav' : '骑兵',
        count: classCounts.cavalry,
        hotkey: 'Alt+1'
      },
      {
        key: 'infantry',
        id: 'btn-troop-sel-infantry',
        icon: '🛡',
        label: isEn ? 'Inf' : '步兵',
        count: classCounts.infantry,
        hotkey: 'Alt+2'
      },
      {
        key: 'ranged',
        id: 'btn-troop-sel-ranged',
        icon: '🏹',
        label: isEn ? 'Rng' : '远程',
        count: classCounts.ranged,
        hotkey: 'Alt+3'
      },
      {
        key: 'heroes',
        id: 'btn-troop-sel-heroes',
        icon: '🎖',
        label: isEn ? 'Hero' : '名将',
        count: classCounts.heroes,
        hotkey: 'Alt+4'
      },
      {
        key: 'flying',
        id: 'btn-troop-sel-flying',
        icon: '🦅',
        label: isEn ? 'Kite' : '飞鸢',
        count: classCounts.flying,
        hotkey: 'Alt+5'
      }
    ];

    this.elTroopClassSelectGrid.innerHTML = '';
    for (const item of selectItems) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = item.id;
      btn.className = `troop-sel-btn cls-${item.key}${item.count === 0 ? ' empty' : ''}`;
      btn.dataset.selectClass = item.key;
      btn.title = `${item.label} (${item.count}) · ${item.hotkey}`;
      btn.innerHTML = `
        <span class="tsb-main">${item.icon}${item.label}</span>
        <span class="tsb-count">${item.count}</span>
      `;
      btn.addEventListener('click', () => {
        sound.unlock();
        const picked =
          item.key === 'all'
            ? this.game.selectAllFieldArmy()
            : this.game.selectArmyByClass(item.key, { focusCamera: true });
        this.game.inspect = null;
        this.elInspector.classList.add('hidden');
        this.lastInspKey = '';
        if (picked > 0) {
          this.game.armAttackMove();
        }
        this.lastTroopBarKey = '__dirty__';
        this.lastMobileArmyKey = '__dirty__';
        this.lastPlacementHintKey = '__dirty__';
        this.closeTroopConfigModal(true);
        try {
          navigator.vibrate?.(12);
        } catch {
          // Ignore on unsupported browsers
        }
      });
      this.elTroopClassSelectGrid.appendChild(btn);
    }

    this.elTroopControlCheat.innerHTML = isEn
      ? `<div class="tcc-cheat-row"><b>👆 Touch:</b> Tap soldier for squad · Pick class above → tap map to march / foe or bridge to attack · Double-tap hero (skill) or building (upgrade)</div>
         <div class="tcc-cheat-row"><b>⌨ Keys:</b> Ctrl+A All · Alt+1 Cav · Alt+2 Inf · Alt+3 Rng · Alt+4 Hero · Alt+5 Kites · Barracks+Foundry unlocks Sky-Kites (3/3)</div>`
      : `<div class="tcc-cheat-row"><b>👆 触控：</b>点士兵选小队 · 点上方兵种/全军 → 点地图行军或点敌/桥梁集火 · 双击名将放大招 · 双击建筑升阶</div>
         <div class="tcc-cheat-row"><b>⌨ 键鼠：</b>Ctrl+A 全军 · Alt+1 骑 · Alt+2 步 · Alt+3 远 · Alt+4 将 · Alt+5 飞鸢 · 兵营+工坊解锁天工火鸢(3架)</div>`;

    // Formation Section: 4 Formation Preset Chips
    this.elTroopFormationGrid.innerHTML = '';
    for (const preset of FORMATION_PRESET_LIST) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `troop-form-chip${activeId === preset.id ? ' active' : ''}`;
      btn.dataset.formation = preset.id;
      const shortName = preset.name.replace(/阵$/, '');
      btn.innerHTML = `
        <span class="tfc-head">${preset.icon} ${shortName}</span>
        <span class="tfc-desc">${preset.desc}</span>
      `;
      btn.addEventListener('click', () => {
        sound.unlock();
        this.game.applyFormationPreset(preset.id);
        this.lastTroopBarKey = '__dirty__';
        this.renderTroopConfigModal();
      });
      this.elTroopFormationGrid.appendChild(btn);
    }

    // Main Section: 3 Per-Class Live Orders + Rally Banner Placement + Custom Quick Action & Default Order
    const summaries = this.game.getTroopClassSummaries();
    this.elTroopClassRows.innerHTML = '';

    for (const sum of summaries) {
      const cls = sum.classId;
      const meta = TROOP_CLASS_META[cls];
      const cfg = this.game.getTroopClassConfig(cls);

      const card = document.createElement('div');
      card.className = `troop-cls-card cls-${cls}`;

      const head = document.createElement('div');
      head.className = 'tcc-head';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'tcc-title-wrap';
      const rallyNote = sum.rallyActive
        ? ` · 🚩${sum.rallyRow + 1}路${sum.rallyCol + 1}列`
        : '';
      titleWrap.innerHTML = `
        <span class="tcc-name">${meta.icon} ${meta.label}</span>
        <span class="tcc-counts">兵${sum.allyCount} · 将${sum.heroCount}${rallyNote}</span>
      `;

      const rallyBtn = document.createElement('button');
      rallyBtn.type = 'button';
      rallyBtn.className = 'troop-rally-btn';
      rallyBtn.dataset.rallyClass = cls;
      rallyBtn.textContent = '🚩 设阵位';
      rallyBtn.addEventListener('click', () => {
        sound.unlock();
        this.closeTroopConfigModal(true);
        this.game.armRallyPlacement(cls);
        this.lastPlacementHintKey = '__dirty__';
        try {
          navigator.vibrate?.(10);
        } catch {
          // Ignore on unsupported browsers
        }
        sound.sfxUiClick();
      });

      head.appendChild(titleWrap);
      head.appendChild(rallyBtn);
      card.appendChild(head);

      // Direct Live Order Pills
      const ordRow = document.createElement('div');
      ordRow.className = 'troop-ord-pills';
      for (const ord of meta.orders) {
        const om = TROOP_ORDER_META[ord];
        const ordBtn = document.createElement('button');
        ordBtn.type = 'button';
        ordBtn.className = `troop-ord-pill${sum.order === ord ? ' active' : ''}`;
        ordBtn.title = om.desc;
        ordBtn.textContent = `${om.icon} ${om.shortLabel}`;
        ordBtn.addEventListener('click', () => {
          sound.unlock();
          this.game.setTroopClassOrder(cls, ord);
          this.lastTroopBarKey = '__dirty__';
          this.renderTroopConfigModal();
        });
        ordRow.appendChild(ordBtn);
      }
      card.appendChild(ordRow);

      // Custom Quick-Button Action + Default Order Selects (+ Cavalry Avoid-Water Toggle)
      const cfgRow = document.createElement('div');
      cfgRow.className = 'troop-cfg-selects';

      const qaLabel = document.createElement('label');
      qaLabel.className = 'tcs-field';
      const qaSpan = document.createElement('span');
      qaSpan.textContent = '快捷按钮动作';
      const qaSel = document.createElement('select');
      qaSel.className = 'tcs-select';
      qaSel.dataset.quickClass = cls;
      for (const opt of TROOP_QUICK_ACTION_OPTIONS[cls]) {
        const el = document.createElement('option');
        el.value = opt.kind;
        el.textContent = opt.label;
        el.selected = opt.kind === cfg.quickAction;
        qaSel.appendChild(el);
      }
      qaSel.addEventListener('change', () => {
        this.game.updateTroopClassConfig(cls, {
          quickAction: qaSel.value as TroopQuickActionKind
        });
        this.lastTroopBarKey = '__dirty__';
        sound.sfxUiClick();
      });
      qaLabel.appendChild(qaSpan);
      qaLabel.appendChild(qaSel);
      cfgRow.appendChild(qaLabel);

      const defLabel = document.createElement('label');
      defLabel.className = 'tcs-field';
      const defSpan = document.createElement('span');
      defSpan.textContent = '开局默认';
      const defSel = document.createElement('select');
      defSel.className = 'tcs-select';
      defSel.dataset.defaultClass = cls;
      for (const ord of meta.orders) {
        const el = document.createElement('option');
        el.value = ord;
        el.textContent = TROOP_ORDER_META[ord].label;
        el.selected = ord === cfg.defaultOrder;
        defSel.appendChild(el);
      }
      defSel.addEventListener('change', () => {
        this.game.updateTroopClassConfig(cls, {
          defaultOrder: defSel.value as TroopOrder
        });
        sound.sfxUiClick();
      });
      defLabel.appendChild(defSpan);
      defLabel.appendChild(defSel);
      cfgRow.appendChild(defLabel);

      if (cls === 'cavalry') {
        const avoidOn = cfg.autoAvoidWater !== false;
        const waterBtn = document.createElement('button');
        waterBtn.type = 'button';
        waterBtn.className = `troop-water-toggle${avoidOn ? ' active' : ''}`;
        waterBtn.setAttribute('aria-pressed', String(avoidOn));
        waterBtn.textContent = `🌊 避水包抄:${avoidOn ? '开' : '关'}`;
        waterBtn.addEventListener('click', () => {
          sound.unlock();
          this.game.updateTroopClassConfig('cavalry', { autoAvoidWater: !avoidOn });
          this.renderTroopConfigModal();
          sound.sfxUiClick();
        });
        cfgRow.appendChild(waterBtn);
      }

      card.appendChild(cfgRow);
      this.elTroopClassRows.appendChild(card);
    }
  }

  private openCharterModal(manual = false): void {
    this.charterManuallyOpened = manual;
    this.renderCharterModal();
    this.elModalCharter.classList.remove('hidden');
    this.syncSystemPause();
    if (manual) sound.sfxUiClick();
  }

  private closeCharterModal(): void {
    this.charterManuallyOpened = false;
    const wasPending = this.game.openingCharterPending;
    if (wasPending) {
      this.game.dismissOpeningCharter();
    } else {
      sound.sfxUiClick();
    }
    this.elModalCharter.classList.add('hidden');
    this.syncSystemPause();
  }

  private renderCharterModal(): void {
    const isEn = getLocale() === 'en-US';
    const b = this.game.getDevVictoryBriefing();
    const mDef = MANDATE_DEFS[b.playerMandate.mandate];
    const lordName = this.game.getPlayerLordName();

    this.elCharterTitle.textContent = t('charter.title');
    this.elCharterPhasePill.textContent = isEn
      ? `Phase ${b.phaseIndex} · ${b.phaseNameEn}`
      : `第${b.phaseIndex}阶段 · ${b.phaseNameZh}`;
    this.elCharterDepsTitle.textContent = t('charter.dependenciesTitle');
    this.elCharterDefeatTitle.textContent = t('charter.defeatRulesTitle');
    this.elCharterLockNote.textContent = b.victoryUnlocked
      ? t('mandate.victoryUnlocked')
      : t('charter.minTimeRule');
    this.elBtnDismissCharter.textContent = this.game.openingCharterPending
      ? isEn
        ? '⚔ Sound Drums & Begin'
        : '⚔ 擂鼓出征'
      : isEn
        ? '✅ Got It'
        : '✅ 明白';

    const curVal = Math.floor(b.playerMandate.currentValue);
    const lockTag = b.victoryUnlocked
      ? isEn
        ? '✅ 10:00 Unlocked'
        : '✅ 10:00 可决胜'
      : isEn
        ? `⏳ Lock ${formatClock(b.remainingLockSec)}`
        : `⏳ 需满 10:00（剩 ${formatClock(b.remainingLockSec)}）`;

    this.elCharterMandateHero.textContent = '';
    const heroTop = document.createElement('div');
    heroTop.className = 'cmh-top';
    const lordSpan = document.createElement('span');
    lordSpan.className = 'cmh-lord';
    lordSpan.textContent = `👑 ${lordName} · ${mDef.icon} ${isEn ? mDef.nameEn : mDef.nameZh} (${curVal}/${b.playerMandate.targetValue})`;
    const lockSpan = document.createElement('span');
    lockSpan.className = `cmh-lock${b.victoryUnlocked ? ' unlocked' : ''}`;
    lockSpan.textContent = lockTag;
    heroTop.appendChild(lordSpan);
    heroTop.appendChild(lockSpan);
    const heroDesc = document.createElement('div');
    heroDesc.className = 'cmh-desc';
    heroDesc.textContent = isEn ? mDef.descEn : mDef.descZh;
    this.elCharterMandateHero.appendChild(heroTop);
    this.elCharterMandateHero.appendChild(heroDesc);

    this.elCharterDepsList.innerHTML = '';
    for (const dep of b.dependencies) {
      const row = document.createElement('div');
      row.className = `charter-dep-item${dep.active ? ' active' : ''}`;
      const badge = dep.active ? (isEn ? '✅Active' : '✅已激活') : isEn ? '⏸Pending' : '⏸待激活';
      row.innerHTML = `
        <div class="cdi-head">
          <span class="cdi-lbl">${isEn ? dep.labelEn : dep.labelZh}</span>
          <span class="cdi-st">${badge}</span>
        </div>
        <div class="cdi-bonus">${isEn ? dep.bonusEn : dep.bonusZh}</div>
      `;
      this.elCharterDepsList.appendChild(row);
    }

    const rules = isEn ? b.defeatRulesEn : b.defeatRulesZh;
    this.elCharterDefeatList.innerHTML = '';
    for (const r of rules) {
      const li = document.createElement('li');
      li.textContent = r;
      this.elCharterDefeatList.appendChild(li);
    }
  }

  private updateWorldEventBar(): void {
    const ev =
      !this.isTitleVisible() && this.game.outcome === 'playing' && this.game.isRts2DMap()
        ? this.game.getActiveWorldEvent()
        : null;
    if (!ev || ev.resolved) {
      if (!this.elWorldEventBar.classList.contains('hidden')) {
        this.elWorldEventBar.classList.add('hidden');
        this.lastWorldEventKey = '__dirty__';
      }
      return;
    }

    const isEn = getLocale() === 'en-US';
    const remSec = Math.max(0, Math.ceil(ev.remainingSec));
    const key = `${ev.id}|${remSec}|${isEn ? 'en' : 'zh'}`;
    if (key === this.lastWorldEventKey) return;
    const structuralKey = `${ev.id}|${isEn ? 'en' : 'zh'}`;
    const prevParts = this.lastWorldEventKey.split('|');
    const prevStructural = `${prevParts[0] ?? ''}|${prevParts[2] ?? ''}`;
    this.lastWorldEventKey = key;

    this.elWorldEventBar.classList.remove('hidden');
    this.elWorldEventTimer.textContent = `${remSec}s`;

    if (structuralKey !== prevStructural) {
      this.elWorldEventTitle.textContent = `${ev.icon} ${isEn ? ev.titleEn : ev.titleZh}`;
      this.elWorldEventDesc.textContent = isEn ? ev.descEn : ev.descZh;
      this.elWorldEventOptions.innerHTML = '';
      for (const opt of ev.options) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'web-opt-btn';
        btn.dataset.optionId = opt.id;
        btn.title = isEn ? opt.descEn : opt.descZh;
        btn.innerHTML = `
          <span class="wob-lbl">${isEn ? opt.labelEn : opt.labelZh}</span>
          <small class="wob-desc">${isEn ? opt.descEn : opt.descZh}</small>
        `;
        btn.addEventListener('click', () => {
          sound.unlock();
          this.game.resolveWorldEventChoice(opt.id);
          this.lastWorldEventKey = '__dirty__';
          this.lastDevEraKey = '';
          sound.sfxUiClick();
        });
        this.elWorldEventOptions.appendChild(btn);
      }
    }
  }

  private openDiplomacyModal(): void {
    this.renderDiplomacyModal();
    this.elModalDiplomacy.classList.remove('hidden');
    this.syncSystemPause();
    sound.sfxUiClick();
  }

  private closeDiplomacyModal(silent = false): void {
    this.elModalDiplomacy.classList.add('hidden');
    this.syncSystemPause();
    if (!silent) {
      sound.sfxUiClick();
    }
  }

  private renderDiplomacyModal(): void {
    const isEn = getLocale() === 'en-US';
    this.elDipModalTitle.textContent = isEn
      ? '📜 Imperial Mandates · Three Kingdoms Diplomacy'
      : '📜 天命密诏 · 三国外交结盟';
    this.elDipRuleBanner.textContent = isEn
      ? '🤝 All 3 factions receive distinct Mandates! Complete yours or help an Ally finish theirs for Coalition Victory; an un-allied rival finishing first wins the match!'
      : '🤝 三方天命各不相同！达成自身天命或与盟友共达天命即获【盟约共赢】；若敌对诸侯先达天命则败北！';

    const grainNow = Math.floor(this.game.grain);
    const coinsNow = Math.floor(this.game.getAvailableCoins());
    const briefing = this.game.getDevVictoryBriefing();
    const lockTag = briefing.victoryUnlocked
      ? isEn
        ? '✅ 10:00 Open'
        : '✅ 10:00可决胜'
      : isEn
        ? `⏳ ${formatClock(briefing.remainingLockSec)}`
        : `⏳ 大限${formatClock(briefing.remainingLockSec)}`;
    this.elDipTreasuryLine.textContent = isEn
      ? `🌾 ${grainNow} · 💰 ${coinsNow} · ${lockTag}`
      : `🌾 ${grainNow}粮 · 💰 ${coinsNow}钱 · ${lockTag}`;
    this.elBtnReopenCharter.textContent = t('charter.reopenBtn');

    // v3.7 Live Inter-Faction Dependencies Strip
    const deps = this.game.getFactionDependencies();
    this.elDipDepsStrip.innerHTML = '';
    for (const dep of deps) {
      const chip = document.createElement('div');
      chip.className = `dip-dep-chip${dep.active ? ' active' : ''}`;
      chip.title = isEn ? dep.bonusEn : dep.bonusZh;
      chip.innerHTML = `<span class="ddc-lbl">${dep.active ? '✅' : '⏸'} ${isEn ? dep.labelEn : dep.labelZh}</span><span class="ddc-bonus">${isEn ? dep.bonusEn : dep.bonusZh}</span>`;
      this.elDipDepsStrip.appendChild(chip);
    }

    const mandates = this.game.getFactionMandates();
    this.elDipFactionsGrid.innerHTML = '';
    for (const fm of mandates) {
      const def = MANDATE_DEFS[fm.mandate];
      const pct = Math.max(0, Math.min(100, Math.round(fm.progress * 100)));
      const isPlayer = fm.factionId === 'player';
      const relMeta: Record<typeof fm.relation, { zh: string; en: string; cls: string }> = {
        war: { zh: '⚔交战', en: '⚔War', cls: 'rel-war' },
        neutral: { zh: '⚖中立', en: '⚖Neutral', cls: 'rel-neutral' },
        truce: {
          zh: `🕊停战${Math.ceil(fm.truceTimer)}s`,
          en: `🕊Truce ${Math.ceil(fm.truceTimer)}s`,
          cls: 'rel-truce'
        },
        allied: { zh: '🤝同盟', en: '🤝Allied', cls: 'rel-allied' }
      };
      const rm = relMeta[fm.relation];
      const relLabel = fm.eliminated
        ? isEn
          ? '💀Fallen'
          : '💀已覆灭'
        : isPlayer
          ? isEn
            ? '★You'
            : '★我方'
          : isEn
            ? rm.en
            : rm.zh;
      const relCls = fm.eliminated ? 'rel-elim' : isPlayer ? 'rel-self' : rm.cls;
      const depHint = isEn ? fm.dependencyHintEn ?? '' : fm.dependencyHintZh ?? '';

      const card = document.createElement('div');
      card.className = `dip-faction-card faction-${fm.factionId}${fm.relation === 'allied' ? ' allied' : ''}${fm.eliminated ? ' eliminated' : ''}`;
      card.innerHTML = `
        <div class="dfc-head">
          <span class="dfc-name" style="color:${fm.color}"></span>
          <span class="dfc-rel ${relCls}">${relLabel}</span>
        </div>
        <div class="dfc-mandate">
          <span class="dfc-m-title">${def.icon} ${isEn ? def.nameEn : def.nameZh}</span>
          <span class="dfc-m-val">${Math.floor(fm.currentValue)}/${fm.targetValue}${isEn ? '' : def.unitZh.slice(0, 1)}</span>
        </div>
        <div class="dfc-track"><div class="dfc-fill" style="width:${pct}%;background:${def.color}"></div></div>
        <div class="dfc-stats">
          <span>🏘${Math.floor(fm.population)}/${Math.floor(fm.popCap)}</span>
          <span>🏯${fm.strongholds}</span>
          <span>🕊${Math.floor(fm.peaceSeconds)}s</span>
        </div>
        ${depHint ? `<div class="dfc-dep-hint${fm.tradeBonusActive || fm.allianceSatisfied ? ' active' : ''}">${depHint}</div>` : ''}
      `;
      const nameEl = card.querySelector('.dfc-name');
      if (nameEl) {
        nameEl.textContent = isPlayer
          ? this.game.getPlayerLordName()
          : isEn
            ? fm.nameEn
            : fm.nameZh;
      }

      if (isPlayer) {
        const tip = document.createElement('div');
        tip.className = 'dfc-self-tip';
        tip.textContent = isEn ? def.descEn : def.descZh;
        card.appendChild(tip);
      } else {
        const fid = fm.factionId as 'wei' | 'wu';
        const gwRow = document.createElement('div');
        gwRow.className = 'dfc-goodwill';
        const gwPct = Math.max(0, Math.min(100, Math.round(fm.goodwill)));
        gwRow.innerHTML = `
          <span class="dfc-gw-lbl">${isEn ? 'Goodwill' : '好感'} ${gwPct}</span>
          <div class="dfc-gw-track"><div class="dfc-gw-fill" style="width:${gwPct}%"></div></div>
        `;
        card.appendChild(gwRow);

        const acts = document.createElement('div');
        acts.className = 'dfc-actions';

        const mkBtn = (
          idSuffix: string,
          cls: string,
          label: string,
          disabled: boolean,
          onTap: () => void
        ): HTMLButtonElement => {
          const b = document.createElement('button');
          b.type = 'button';
          b.id = `btn-dip-${fid}-${idSuffix}`;
          b.className = `dfc-btn ${cls}`;
          b.disabled = disabled;
          b.textContent = label;
          b.addEventListener('click', () => {
            sound.unlock();
            onTap();
            this.lastDevEraKey = '';
            this.renderDiplomacyModal();
            sound.sfxUiClick();
          });
          return b;
        };

        acts.appendChild(
          mkBtn(
            'gift',
            'gift',
            isEn ? `🎁Gift(${DIPLOMACY_CONFIG.giftGrain})` : `🎁赠粮(${DIPLOMACY_CONFIG.giftGrain})`,
            false,
            () => {
              this.game.sendDiplomaticGift(fid);
            }
          )
        );
        acts.appendChild(
          mkBtn(
            'truce',
            'truce',
            isEn ? `🕊Truce(${DIPLOMACY_CONFIG.truceCoins})` : `🕊停战(${DIPLOMACY_CONFIG.truceCoins}钱)`,
            fm.relation === 'allied',
            () => {
              this.game.proposeTruce(fid);
            }
          )
        );
        acts.appendChild(
          mkBtn(
            'ally',
            'ally',
            isEn
              ? `🤝Ally(≥${DIPLOMACY_CONFIG.allianceMinGoodwill})`
              : `🤝结盟(≥${DIPLOMACY_CONFIG.allianceMinGoodwill})`,
            fm.relation === 'allied',
            () => {
              this.game.proposeAlliance(fid);
            }
          )
        );
        acts.appendChild(
          mkBtn(
            'war',
            'war',
            isEn ? '⚔War' : '⚔宣战',
            fm.relation === 'war',
            () => {
              this.game.declareWarOnFaction(fid);
            }
          )
        );
        card.appendChild(acts);
      }

      this.elDipFactionsGrid.appendChild(card);
    }
  }

  private updateDevelopmentEraHud(): void {
    const show = !this.isTitleVisible() && this.game.gameMode === 'development';
    if (!show) {
      if (!this.elDevEraBar.classList.contains('hidden')) {
        this.elDevEraBar.classList.add('hidden');
        this.lastDevEraKey = '';
      }
      if (!this.elMinimapDevHeader.classList.contains('hidden')) {
        this.elMinimapDevHeader.classList.add('hidden');
        this.elMinimapDevHeader.textContent = '';
      }
      return;
    }

    const info = this.game.getDevelopmentEraInfo();
    const mapDef = MAP_THEME_DEFS[this.game.selectedMapTheme] ?? MAP_THEME_DEFS.frontier_bastion;
    const devMapInfo = this.game.getActiveDevMapInfo();
    const isEn = getLocale() === 'en-US';
    const remWaste = this.game.getRemainingWastelandCount();
    const dualBase = this.game.isDualBaseMode();
    const cavChk = dualBase ? this.game.canDeployScout('scout_cavalry') : null;
    const spyChk = dualBase ? this.game.canDeployScout('scout_infantry') : null;
    const houndChk = dualBase ? this.game.canDeployPlayerHound() : null;
    const flyInfo = dualBase && this.game.isRts2DMap() ? this.game.getFlyingCapInfo() : null;
    const playerMandate = this.game.isRts2DMap() ? this.game.getPlayerMandate() : null;
    const devBriefing = this.game.isRts2DMap() ? this.game.getDevVictoryBriefing() : null;
    const lockRemSec = devBriefing ? Math.max(0, Math.ceil(devBriefing.remainingLockSec)) : 0;
    const cavCd = Math.max(0, Math.ceil(this.game.scoutCavCooldown));
    const spyCd = Math.max(0, Math.ceil(this.game.spyCooldown));
    const houndCd = Math.max(0, Math.ceil(this.game.houndCooldown));
    const spyRev = Math.max(0, Math.ceil(this.game.spyRevealTimer));
    const key = [
      info.era,
      info.goalText,
      info.canAdvance ? 1 : 0,
      mapDef.id,
      devMapInfo?.archetype ?? '',
      devMapInfo?.seedCode ?? '',
      devMapInfo?.playerCorner ?? '',
      devMapInfo?.enemyBaseDiscovered ? 1 : 0,
      isEn ? 'en' : 'zh',
      remWaste,
      dualBase ? 1 : 0,
      cavChk?.ok ? 1 : 0,
      cavChk?.requiresBarracks ? 1 : 0,
      cavCd,
      spyChk?.ok ? 1 : 0,
      spyChk?.requiresBarracks ? 1 : 0,
      spyCd,
      spyRev,
      houndChk?.ok ? 1 : 0,
      houndChk?.requiresBarracks ? 1 : 0,
      houndChk?.activeCount ?? 0,
      houndChk?.maxCount ?? 0,
      houndCd,
      flyInfo ? `${flyInfo.current}/${flyInfo.maxCap}:${flyInfo.unlocked ? 1 : 0}:${flyInfo.canRecruit ? 1 : 0}` : '',
      playerMandate
        ? `${playerMandate.mandate}:${Math.floor(playerMandate.currentValue)}/${playerMandate.targetValue}`
        : '',
      devBriefing ? `${devBriefing.victoryUnlocked ? 1 : 0}:${lockRemSec}` : ''
    ].join('|');
    if (key === this.lastDevEraKey) return;
    this.lastDevEraKey = key;

    this.elDevEraBar.classList.remove('hidden');
    this.elDevEraBadge.textContent = ERA_ROMAN[info.era] ?? info.title;
    if (devMapInfo) {
      const archMeta = DEV_MAP_ARCHETYPE_MAP[devMapInfo.archetype];
      const icon = archMeta?.icon ?? '🗺';
      const shortZh = (archMeta?.shortZh ?? devMapInfo.nameZh.slice(0, 2)).replace(/[峡渡道谷洲]$/, '') || '古战';
      const shortEn = archMeta?.shortEn ?? 'Map';
      const cornerZh = devMapInfo.playerCornerZh;
      const cornerEn = devMapInfo.playerCornerEn;
      const fullLabel = isEn
        ? `${icon}${shortEn}·${cornerEn} #${devMapInfo.seedCode}`
        : `${icon}${shortZh}·${cornerZh} #${devMapInfo.seedCode}`;
      const compactLabel = isEn
        ? `${icon}${shortEn} #${devMapInfo.seedCode}`
        : `${icon}${shortZh} #${devMapInfo.seedCode}`;
      this.elDevEraMap.innerHTML = `<span class="dem-full">${fullLabel}</span><span class="dem-compact">${compactLabel}</span>`;
      this.elDevEraMap.title = isEn
        ? `${devMapInfo.nameEn} · Base: ${cornerEn} · #${devMapInfo.seedCode} (${devMapInfo.gridRows}×${devMapInfo.gridCols})`
        : `${devMapInfo.nameZh} · 我营${cornerZh} · #${devMapInfo.seedCode} (${devMapInfo.gridRows}×${devMapInfo.gridCols})`;
      const enemyTag = devMapInfo.enemyBaseDiscovered
        ? isEn
          ? `vs ${devMapInfo.rivalCornerEn ?? 'Enemy'}`
          : `敌${devMapInfo.rivalCornerZh ?? ''}`
        : isEn
          ? 'Enemy ?'
          : '敌营?';
      this.elMinimapDevHeader.textContent = isEn
        ? `${icon} ${shortEn}·${cornerEn} ${enemyTag} #${devMapInfo.seedCode}`
        : `${icon} ${devMapInfo.nameZh}·我${cornerZh} ${enemyTag} #${devMapInfo.seedCode}`;
      this.elMinimapDevHeader.classList.remove('hidden');
      this.elBtnRadarExpand.title = isEn
        ? `Toggle 2D War Map (${devMapInfo.nameEn} · ${cornerEn} #${devMapInfo.seedCode})`
        : `展开/收起2D实景舆图（${devMapInfo.nameZh}·我营${cornerZh} #${devMapInfo.seedCode}）`;
    } else {
      this.elDevEraMap.textContent = `${mapDef.icon} ${mapDef.shortName}`;
      this.elDevEraMap.title = mapDef.name;
      this.elMinimapDevHeader.classList.add('hidden');
      this.elMinimapDevHeader.textContent = '';
    }
    if (devBriefing) {
      const lockBadge = devBriefing.victoryUnlocked
        ? isEn
          ? '✅Open'
          : '✅决胜'
        : `⏳${formatClock(lockRemSec)}`;
      this.elDevEraGoal.textContent = `${lockBadge} · ${info.goalText}`;
    } else {
      this.elDevEraGoal.textContent = info.goalText;
    }
    this.elBtnOpenDiplomacy.classList.toggle('hidden', !playerMandate);
    if (playerMandate) {
      const mDef = MANDATE_DEFS[playerMandate.mandate];
      const curVal = Math.floor(playerMandate.currentValue);
      const lockShort = devBriefing?.victoryUnlocked
        ? isEn
          ? '✅'
          : '✅决胜'
        : devBriefing
          ? formatClock(lockRemSec)
          : isEn
            ? 'Dip'
            : '外交';
      this.elBtnOpenDiplomacy.innerHTML = `<span class="dip-btn-full">${mDef.icon}${curVal}/${playerMandate.targetValue}·${lockShort}</span><span class="dip-btn-compact">${mDef.icon}${curVal}/${playerMandate.targetValue}</span>`;
      this.elBtnOpenDiplomacy.title = isEn
        ? `Mandate: ${mDef.nameEn} (${curVal}/${playerMandate.targetValue}) · ${devBriefing?.victoryUnlocked ? 'Victory Unlocked' : `10:00 Lock ${formatClock(lockRemSec)} left`} — Tap for Diplomacy`
        : `天命【${mDef.nameZh}】${curVal}/${playerMandate.targetValue} · ${devBriefing?.victoryUnlocked ? '霸业大限已解封' : `10:00大限剩余${formatClock(lockRemSec)}`}（点按查看外交与依存关系）`;
    }
    this.elBtnDevReclaim.classList.toggle('hidden', remWaste <= 0);
    if (remWaste > 0) {
      this.elBtnDevReclaim.textContent = `🌱开荒(${remWaste})`;
    }
    this.elDevEspionageRow.classList.toggle('hidden', !dualBase);
    if (dualBase && cavChk && spyChk && houndChk) {
      // 1. Light Scout Cavalry (🐎斥候 — Barracks-gated in v3.5 2D RTS, stays tappable for ⛺ toast!)
      const cavLocked = Boolean(cavChk.requiresBarracks);
      this.elBtnDevScoutCav.classList.toggle('needs-barracks', cavLocked);
      if (cavLocked) {
        this.elBtnDevScoutCav.disabled = false;
        this.elBtnDevScoutCav.setAttribute('aria-disabled', 'true');
        this.elBtnDevScoutCav.textContent = isEn ? '🔒Scout' : '🔒斥候';
        this.elBtnDevScoutCav.title = isEn
          ? 'Build Marching Barracks first to recruit Light Scout Cavalry'
          : '需先建造【行军兵营】方可招募轻骑斥候';
      } else if (cavCd > 0) {
        this.elBtnDevScoutCav.removeAttribute('aria-disabled');
        this.elBtnDevScoutCav.disabled = true;
        this.elBtnDevScoutCav.textContent = `🐎${cavCd}s`;
        this.elBtnDevScoutCav.title = `轻骑斥候整备中 (${cavCd}s)`;
      } else {
        this.elBtnDevScoutCav.removeAttribute('aria-disabled');
        this.elBtnDevScoutCav.disabled = !cavChk.ok;
        this.elBtnDevScoutCav.textContent = isEn ? '🐎Scout' : '🐎斥候';
        this.elBtnDevScoutCav.title = cavChk.ok
          ? `派出轻骑斥候：高速大视野绕军犬，易受疑兵欺骗 (${cavChk.grainCost}粮/${cavChk.ironCost}铁)`
          : cavChk.reason ?? '资源不足';
      }

      // 2. Stealth Scout Infantry (🗡密探 — Barracks-gated in v3.5 2D RTS, stays tappable for ⛺ toast!)
      const spyLocked = Boolean(spyChk.requiresBarracks);
      this.elBtnDevSpy.classList.toggle('needs-barracks', spyLocked);
      this.elBtnDevSpy.classList.toggle('revealing', !spyLocked && spyRev > 0);
      if (spyLocked) {
        this.elBtnDevSpy.disabled = false;
        this.elBtnDevSpy.setAttribute('aria-disabled', 'true');
        this.elBtnDevSpy.textContent = isEn ? '🔒Spy' : '🔒密探';
        this.elBtnDevSpy.title = isEn
          ? 'Build Marching Barracks first to recruit Stealth Spy'
          : '需先建造【行军兵营】方可招募密探步兵';
      } else if (spyRev > 0) {
        this.elBtnDevSpy.removeAttribute('aria-disabled');
        this.elBtnDevSpy.disabled = !spyChk.ok;
        this.elBtnDevSpy.textContent = `👁${spyRev}s`;
        this.elBtnDevSpy.title = `敌营明视中（剩余 ${spyRev}s），可再派密探`;
      } else if (spyCd > 0) {
        this.elBtnDevSpy.removeAttribute('aria-disabled');
        this.elBtnDevSpy.disabled = true;
        this.elBtnDevSpy.textContent = `🗡${spyCd}s`;
        this.elBtnDevSpy.title = `密探步兵整备中 (${spyCd}s)`;
      } else {
        this.elBtnDevSpy.removeAttribute('aria-disabled');
        this.elBtnDevSpy.disabled = !spyChk.ok;
        this.elBtnDevSpy.textContent = isEn ? '🗡Spy' : '🗡密探';
        this.elBtnDevSpy.title = spyChk.ok
          ? `派出密探步兵：潜行识破疑兵窃粮瘫塔，畏惧敌犬 (${spyChk.grainCost}粮/${spyChk.ironCost}铁)`
          : spyChk.reason ?? '资源不足';
      }

      // 3. Guard Hound (🐕军犬 — Barracks-gated in v3.5 2D RTS, stays tappable for ⛺ toast!)
      const houndLocked = Boolean(houndChk.requiresBarracks);
      this.elBtnDevHound.classList.toggle('needs-barracks', houndLocked);
      if (houndLocked) {
        this.elBtnDevHound.disabled = false;
        this.elBtnDevHound.setAttribute('aria-disabled', 'true');
        this.elBtnDevHound.textContent = isEn ? '🔒Hound' : '🔒军犬';
        this.elBtnDevHound.title = isEn
          ? 'Build Marching Barracks first to recruit Counter-Recon Guard Hounds'
          : '需先建造【行军兵营】方可招募营哨军犬反侦察';
      } else if (houndCd > 0) {
        this.elBtnDevHound.removeAttribute('aria-disabled');
        this.elBtnDevHound.disabled = true;
        this.elBtnDevHound.textContent = `🐕${houndCd}s`;
        this.elBtnDevHound.title = `营哨军犬整备中 (${houndCd}s)`;
      } else if (houndChk.activeCount >= houndChk.maxCount) {
        this.elBtnDevHound.removeAttribute('aria-disabled');
        this.elBtnDevHound.disabled = true;
        this.elBtnDevHound.textContent = `🐕${houndChk.activeCount}/${houndChk.maxCount}`;
        this.elBtnDevHound.title = `营哨军犬已满编 (${houndChk.activeCount}/${houndChk.maxCount})`;
      } else {
        this.elBtnDevHound.removeAttribute('aria-disabled');
        this.elBtnDevHound.disabled = !houndChk.ok;
        this.elBtnDevHound.textContent = `🐕犬${houndChk.activeCount}/${houndChk.maxCount}`;
        this.elBtnDevHound.title = houndChk.ok
          ? `部署营哨军犬防敌细作窃粮 (${houndChk.grainCost}粮/${houndChk.ironCost}铁)`
          : houndChk.reason ?? '资源不足';
      }
      // 4. Ancient Flying War Kite (🦅火鸢 — unlocked by Barracks + Foundry, strict cap 3/3, always tappable for ⛺ toast!)
      if (flyInfo) {
        this.elBtnRecruitSkyKite.classList.remove('hidden');
        const flyLocked = !flyInfo.unlocked;
        const flyCapped = flyInfo.current >= flyInfo.maxCap;
        this.elBtnRecruitSkyKite.classList.toggle('needs-barracks', flyLocked);
        if (flyLocked) {
          this.elBtnRecruitSkyKite.disabled = false;
          this.elBtnRecruitSkyKite.setAttribute('aria-disabled', 'true');
          this.elBtnRecruitSkyKite.innerHTML = isEn
            ? `<span class="ek-full">🔒🦅Kite</span><span class="ek-compact">🔒Kite</span>`
            : `<span class="ek-full">🔒🦅火鸢</span><span class="ek-compact">🔒火鸢</span>`;
          this.elBtnRecruitSkyKite.title = isEn
            ? 'Requires Marching Barracks + Iron Foundry to build Sky-Kites (Max 3)'
            : '需先建造【行军兵营】与【铁匠工坊】解锁天工火鸢（上限3架）';
        } else if (flyCapped) {
          this.elBtnRecruitSkyKite.removeAttribute('aria-disabled');
          this.elBtnRecruitSkyKite.disabled = false;
          this.elBtnRecruitSkyKite.innerHTML = `🦅${flyInfo.current}/${flyInfo.maxCap}`;
          this.elBtnRecruitSkyKite.title = isEn
            ? `Sky-Kite cap reached (${flyInfo.current}/${flyInfo.maxCap})`
            : `天工火鸢已达数量上限 (${flyInfo.current}/${flyInfo.maxCap})`;
        } else {
          this.elBtnRecruitSkyKite.removeAttribute('aria-disabled');
          this.elBtnRecruitSkyKite.disabled = !flyInfo.canRecruit;
          this.elBtnRecruitSkyKite.innerHTML = isEn
            ? `<span class="ek-full">🦅Kite ${flyInfo.current}/${flyInfo.maxCap}</span><span class="ek-compact">🦅${flyInfo.current}/${flyInfo.maxCap}</span>`
            : `<span class="ek-full">🦅火鸢${flyInfo.current}/${flyInfo.maxCap}</span><span class="ek-compact">🦅${flyInfo.current}/${flyInfo.maxCap}</span>`;
          this.elBtnRecruitSkyKite.title = isEn
            ? `Recruit Sky War Kite (${flyInfo.grainCost} Grain / ${flyInfo.ironCost} Iron, flies over rivers/cliffs, 1.6× bridge/building dmg)`
            : `打造天工火鸢 (${flyInfo.grainCost}粮/${flyInfo.ironCost}铁)：飞越深水断桥绝壁，对桥梁建筑 1.6 倍火攻！`;
        }
      } else {
        this.elBtnRecruitSkyKite.classList.add('hidden');
      }
    }
    this.elBtnDevAdvance.classList.toggle('hidden', !info.canAdvance);
  }

  private updateZoomToolbar(): void {
    const pct = Math.round(this.game.targetZoom * 100);
    const isOv = this.game.isOverviewZoom();
    const isDual = this.game.isDualBaseMode();
    const isRts2D = this.game.isRts2DMap();
    const discovered = this.game.enemyBaseDiscovered;
    const isEn = getLocale() === 'en-US';
    const key = `${pct}|${isOv ? 1 : 0}|${isDual ? 1 : 0}|${isRts2D ? 1 : 0}|${discovered ? 1 : 0}|${isEn ? 'en' : 'zh'}`;
    if (key === this.lastZoomUiKey) return;
    this.lastZoomUiKey = key;

    this.elBtnZoomReset.textContent = `${pct}%`;
    this.elBtnZoomReset.classList.toggle('active', pct !== 100 && !isOv);
    this.elBtnZoomOverview.classList.toggle('active', isOv);

    const enemyHidden = isRts2D && !discovered;
    this.elBtnJumpEnemy.textContent = enemyHidden ? '❓' : '🚩';
    this.elBtnJumpEnemy.classList.toggle('enemy-unknown', enemyHidden);
    this.elBtnJumpEnemy.title = enemyHidden
      ? isEn
        ? 'Enemy base hidden in fog — scout or march to discover'
        : '敌军大营方位尚未探明，请派斥候或大军探索迷雾'
      : isDual
        ? isEn
          ? 'Jump to discovered enemy camp'
          : '跳转已探明敌军大营'
        : isEn
          ? 'Jump to enemy camp'
          : '跳转敌方大营';
  }

  private updateStrategyPill(): void {
    const hide =
      this.isTitleVisible() ||
      this.game.outcome !== 'playing' ||
      !this.elSpyIntelCard.classList.contains('hidden');
    if (hide) {
      if (!this.elStrategyPill.classList.contains('hidden')) {
        this.elStrategyPill.classList.add('hidden');
        this.lastStrategyKey = '__dirty__';
      }
      return;
    }

    const st = this.game.getActiveStrategy();
    const alerting = st.activeAlertTimer > 0 && Boolean(st.activeAlertText);
    const key = `${st.id}|${st.name}|${st.stagePowerMult}|${st.difficultyLabel}|${alerting ? st.activeAlertText : ''}`;
    if (key === this.lastStrategyKey) return;
    this.lastStrategyKey = key;

    this.elStrategyPill.classList.remove('hidden');
    this.elStrategyPill.classList.toggle('alerting', alerting);
    this.elStrategyPill.title = `${st.desc} ${st.counterTip}`;
    this.elStrategyPill.textContent = alerting
      ? `⚠ ${st.activeAlertText}`
      : `${st.name} · ×${st.stagePowerMult}`;
  }

  private updateSpyIntelCard(): void {
    const intel =
      !this.isTitleVisible() &&
      this.game.outcome === 'playing' &&
      this.game.isDualBaseMode() &&
      this.game.spyIntel
        ? this.game.spyIntel
        : null;

    if (!intel || intel.updatedAtSec === this.spyIntelDismissedAt) {
      if (!this.elSpyIntelCard.classList.contains('hidden')) {
        this.elSpyIntelCard.classList.add('hidden');
        this.lastSpyIntelKey = '__dirty__';
      }
      return;
    }

    const key = [
      intel.updatedAtSec,
      intel.sourceKind,
      intel.reliability,
      intel.rivalEra,
      intel.rivalTech,
      intel.granaries,
      intel.foundries,
      intel.barracks,
      intel.towers,
      intel.barricades,
      intel.houndCount,
      intel.decoyCount,
      intel.weakestRow,
      intel.heroes.length,
      intel.sabotageText,
      intel.outcomeNote
    ].join('|');
    if (key === this.lastSpyIntelKey) return;
    this.lastSpyIntelKey = key;

    this.elSpyIntelCard.classList.remove('hidden');
    this.elSpyIntelCard.classList.toggle('forged', intel.reliability === 'forged');
    this.elSpyIntelCard.classList.toggle('uncertain', intel.reliability === 'uncertain');
    const srcIcon = intel.sourceKind === 'scout_cavalry' ? '🐎' : '🗡';
    this.elSpyIntelTitle.textContent = `${srcIcon} 军情 · 阶段${intel.rivalEra} T${intel.rivalTech}`;

    if (intel.reliability === 'verified') {
      this.elSpyIntelBadge.textContent = '✅核实';
      this.elSpyIntelBadge.className = 'sic-badge verified';
    } else if (intel.reliability === 'uncertain') {
      this.elSpyIntelBadge.textContent = '⚠恐有疑兵';
      this.elSpyIntelBadge.className = 'sic-badge uncertain';
    } else {
      this.elSpyIntelBadge.textContent = '🎭疑似假报';
      this.elSpyIntelBadge.className = 'sic-badge forged';
    }

    const extraParts: string[] = [];
    if (intel.houndCount > 0) extraParts.push(`🐕犬${intel.houndCount}`);
    if (intel.decoyCount > 0) extraParts.push(`🏮疑兵${intel.decoyCount}`);
    if (intel.heroes.length > 0) {
      extraParts.push(`将:${intel.heroes.map((h) => h.name).slice(0, 2).join('/')}`);
    }
    const extraStr = extraParts.length > 0 ? ` · ${extraParts.join(' ')}` : '';
    this.elSpyIntelBuildings.textContent = `🌾${intel.granaries} ⚒${intel.foundries} ⛺${intel.barracks} 🏹${intel.towers} 🛡${intel.barricades}${extraStr}`;

    const sabClean = intel.sabotageText ? intel.sabotageText.replace(/^⚡\s*/, '') : '';
    this.elSpyIntelWeak.textContent = `🎯 弱路：第${intel.weakestRow + 1}路${sabClean ? ` · ⚡${sabClean}` : ''}`;

    if (intel.outcomeNote) {
      this.elSpyIntelNote.textContent = intel.outcomeNote;
      this.elSpyIntelNote.classList.remove('hidden');
    } else {
      this.elSpyIntelNote.classList.add('hidden');
    }
  }

  private updateSiegeHud(): void {
    const show = !this.isTitleVisible() && this.game.gameMode === 'siege';
    if (!show) {
      if (!this.elSiegeBar.classList.contains('hidden')) {
        this.elSiegeBar.classList.add('hidden');
        this.lastSiegeHudKey = '';
      }
      return;
    }

    const info = this.game.getSiegeHudInfo();
    const secLeft = Math.max(0, Math.ceil(info.timeRemaining));
    const tacticCd = Math.max(0, Math.ceil(info.tacticCooldown));
    const suspPct = Math.round(info.suspicion);
    const key = [
      info.scenario.id,
      info.role,
      secLeft,
      tacticCd,
      info.tacticReady ? 1 : 0,
      info.fortifyLevel,
      info.canFortify ? 1 : 0,
      suspPct,
      info.reliefTriggered ? 1 : 0
    ].join('|');
    if (key === this.lastSiegeHudKey) return;
    this.lastSiegeHudKey = key;

    this.elSiegeBar.classList.remove('hidden');
    this.elSiegeCityBadge.textContent = info.scenario.cityBadge;
    this.elSiegeRoleBadge.textContent = info.role === 'defender' ? '🛡守' : '🔥攻';
    this.elSiegeRoleBadge.className = `siege-role-badge ${info.role}`;
    this.elSiegeTimer.textContent = `⏳${formatClock(info.timeRemaining)}`;
    this.elSiegeTimer.classList.toggle('urgent', secLeft <= 30);

    if (info.reliefTriggered) {
      this.elSiegeSubText.textContent = '🐎徐晃驰援!';
    } else if (info.role === 'defender' && info.fortifyLevel > 0) {
      this.elSiegeSubText.textContent = `${info.scenario.shortName}·Lv.${info.fortifyLevel}`;
    } else {
      this.elSiegeSubText.textContent = info.scenario.shortName;
    }

    const showSusp = Boolean(info.hasSuspicionWin && info.role === 'defender');
    this.elSiegeSuspicionPill.classList.toggle('hidden', !showSusp);
    if (showSusp) {
      this.elSiegeSuspicionPill.textContent = `🎭疑虑${suspPct}%`;
    }

    this.elBtnSiegeTactic.disabled = !info.tacticReady;
    this.elBtnSiegeTactic.classList.toggle('ready', info.tacticReady);
    this.elBtnSiegeTactic.title = info.tacticName;
    this.elBtnSiegeTactic.textContent = info.tacticReady
      ? `${info.tacticIcon}${info.tacticName.slice(0, 4)}`
      : `${info.tacticIcon}${tacticCd}s`;

    const showFortify = info.role === 'defender';
    this.elBtnSiegeFortify.classList.toggle('hidden', !showFortify);
    if (showFortify) {
      if (info.fortifyLevel >= 3) {
        this.elBtnSiegeFortify.disabled = true;
        this.elBtnSiegeFortify.textContent = '🛡满Lv.3';
        this.elBtnSiegeFortify.title = '城防已加固至满阶 Lv.3 (+32% 减伤)';
      } else {
        this.elBtnSiegeFortify.disabled = !info.canFortify;
        this.elBtnSiegeFortify.textContent = `🔨固城${info.fortifyLevel + 1}`;
        this.elBtnSiegeFortify.title = `固城 Lv.${info.fortifyLevel + 1}：${info.fortifyGrain}粮 / ${info.fortifyIron}铁 + 1空闲工匠`;
      }
    }
  }

  private updateBossHudBar(): void {
    const boss =
      !this.isTitleVisible() && this.game.outcome === 'playing' ? this.game.getActiveBoss() : null;
    if (!boss) {
      if (!this.elBossHudBar.classList.contains('hidden')) {
        this.elBossHudBar.classList.add('hidden');
        this.lastBossHudKey = '';
      }
      return;
    }

    const hpCur = Math.max(0, Math.ceil(boss.hp));
    const hpMax = Math.max(1, Math.round(boss.maxHp));
    const hpPct = Math.max(0, Math.min(100, (boss.hp / hpMax) * 100));
    const anchored = Boolean(boss.anchoredAtShore && !boss.isLandVariant);
    const focused = this.game.focusEnemyUid === boss.uid;
    const chargingName =
      boss.bossChargeTimer && boss.bossChargeTimer > 0 ? boss.bossChargeSkillName ?? '蓄力绝技' : '';

    let statusIcons = '';
    if (boss.statuses.fire > 0.05) statusIcons += '🔥';
    if (boss.statuses.water > 0.05) statusIcons += '💧';
    if (boss.statuses.lightning > 0.05) statusIcons += '⚡';
    if (boss.statuses.wind > 0.05) statusIcons += '🌪';
    if (boss.statuses.armorBreak > 0.05) statusIcons += '💔';
    if (boss.stunTimer > 0.05) statusIcons += '💫';
    if (boss.statuses.charm > 0.05) statusIcons += '💕';

    const key = `${boss.uid}|${boss.name}|${hpCur}|${hpMax}|${anchored ? 1 : 0}|${focused ? 1 : 0}|${chargingName}|${statusIcons}`;
    if (key === this.lastBossHudKey) return;
    this.lastBossHudKey = key;

    this.elBossHudBar.classList.remove('hidden');
    this.elBossHudBar.classList.toggle('focused', focused || Boolean(chargingName));
    this.elBhbName.textContent = chargingName
      ? `⚠ ${boss.name}·蓄力【${chargingName}】可打断!`
      : boss.name;
    this.elBhbAnchor.classList.toggle('hidden', !anchored);
    this.elBhbFocus.classList.toggle('hidden', !focused);
    this.elBhbFill.style.width = `${hpPct.toFixed(1)}%`;
    this.elBhbHp.textContent = `${hpCur}/${hpMax}`;
    this.elBhbStatuses.textContent = statusIcons;
  }

  private updateQuickSkills(): void {
    const readyHeroes =
      !this.isTitleVisible() && this.game.outcome === 'playing'
        ? this.game.heroes.filter((h) => h.rage >= 100)
        : [];
    const sig = readyHeroes.map((h) => `${h.uid}:${h.defId}`).join('|');
    if (sig === this.lastQuickKey) return;
    this.lastQuickKey = sig;

    this.elQuickSkills.innerHTML = '';
    const base = import.meta.env.BASE_URL || './';
    for (const h of readyHeroes) {
      const def = HERO_DEFS[h.defId];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-skill-btn';
      btn.innerHTML = `
        <img src="${base}assets/portraits/${h.defId}.png" alt="${def.name}" />
        <div class="qs-text">
          <b>${def.name}</b>
          <span>${def.skillName}</span>
        </div>
      `;
      btn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      btn.addEventListener('click', () => {
        sound.unlock();
        this.game.triggerHeroSkill(h.uid);
        this.lastQuickKey = '__dirty__';
        this.lastInspKey = '';
        this.updateQuickSkills();
      });
      this.elQuickSkills.appendChild(btn);
    }
  }

  private updateStratagemStrip(): void {
    const ids = Array.from(this.game.pickedStratagems);
    const sig = ids.join('|');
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
        return s ? `<span class="strat-pill">✦ ${s.name}</span>` : '';
      })
      .join('');
  }

  private updateDeck(): void {
    const selKey = this.game.selection
      ? `${this.game.selection.kind}:${this.game.selection.id}`
      : 'none';

    const stateSig =
      this.activeTab === 'buildings'
        ? BUILDING_LIST.map((b) => {
            const chk = this.game.canPlaceBuilding(b.id);
            return `${b.id}:${chk.ok ? 1 : chk.reason}`;
          }).join('|')
        : this.activeTab === 'heroes'
        ? HERO_LIST.map((h) => {
            const rec = Math.ceil(this.game.getHeroRecoveryRemaining(h.id));
            const chk = this.game.canPlaceHero(h.id);
            return `${h.id}:${rec}:${chk.ok ? 1 : chk.reason}`;
          }).join('|')
        : RAID_LIST.map((r) => {
            const chk = this.game.canSendRaid(r.id);
            return `${r.id}:${chk.ok ? 1 : chk.reason}`;
          }).join('|');

    const barracksGateKey = this.game.isBarracksRequiredForEngineers()
      ? this.game.hasPlayerBarracks()
        ? 1
        : 0
      : -1;
    const isRts2DDeck = this.game.isRts2DMap();
    const granaryCap = isRts2DDeck ? this.game.getGranaryCapInfo() : null;
    const granaryCapKey = granaryCap ? `${granaryCap.current}/${granaryCap.maxCap}` : '';
    const fullKey = `${this.activeTab}|${selKey}|${barracksGateKey}|${granaryCapKey}|${getLocale()}|${stateSig}`;
    if (fullKey === this.lastDeckKey) return;
    this.lastDeckKey = fullKey;

    this.elCardDeck.innerHTML = '';
    const base = import.meta.env.BASE_URL || './';

    if (this.activeTab === 'buildings') {
      const needsBarracks = this.game.isBarracksRequiredForEngineers() && !this.game.hasPlayerBarracks();
      const isEnDeck = getLocale() === 'en-US';
      for (const b of BUILDING_LIST) {
        const check = this.game.canPlaceBuilding(b.id);
        const isSel = this.game.selection?.kind === 'building' && this.game.selection.id === b.id;
        let roleTag = b.roleTag;
        let lockReason = check.ok ? undefined : check.reason;
        if (b.id === 'barracks' && needsBarracks) {
          roleTag = isEnDeck ? 'Unlock Eng.' : '训兵/工程兵';
        } else if (b.id === 'granary' && granaryCap) {
          roleTag = `🌾 ${granaryCap.current}/${granaryCap.maxCap}`;
          if (!granaryCap.canBuildMore) {
            lockReason = isEnDeck ? 'Take Outpost+1' : '占领领地+1';
          }
        }
        const card = this.createCardElement(
          `${base}assets/portraits/bld_${b.id}.png`,
          b.name,
          roleTag,
          `${b.grainCost}粮${b.ironCost > 0 ? ` ${b.ironCost}铁` : ''}`,
          isSel,
          lockReason,
          () => this.selectBuildingCard(b.id),
          (ev) => {
            if (check.ok) this.onStartCardDrag?.(ev, 'building', b.id);
          }
        );
        if (b.id === 'granary' && granaryCap) {
          card.title = isEnDeck
            ? `Granary Cap ${granaryCap.current}/${granaryCap.maxCap} (Base ${granaryCap.baseCap} + ${granaryCap.territoryBonus} from captured territories)`
            : `本土粮仓上限 ${granaryCap.current}/${granaryCap.maxCap}（基础${granaryCap.baseCap} + 占领领地+${granaryCap.territoryBonus}）`;
        }
        this.elCardDeck.appendChild(card);
      }
    } else if (this.activeTab === 'heroes') {
      for (const h of HERO_LIST) {
        const recRem = Math.ceil(this.game.getHeroRecoveryRemaining(h.id));
        const check = this.game.canPlaceHero(h.id);
        const isSel = this.game.selection?.kind === 'hero' && this.game.selection.id === h.id;
        const elemTag =
          h.element === 'wind'
            ? '风'
            : h.element === 'fire'
            ? '火'
            : h.element === 'water'
            ? '水'
            : h.element === 'lightning'
            ? '雷'
            : h.element === 'support'
            ? '统帅'
            : '破甲';
        const lockLabel = recRem > 0 ? `🏥 ${recRem}s` : check.ok ? undefined : check.reason;
        const card = this.createCardElement(
          `${base}assets/portraits/${h.id}.png`,
          h.name,
          `T${h.tier}·${elemTag}`,
          `${h.grainCost}粮 ${h.ironCost}铁`,
          isSel,
          lockLabel,
          () => this.selectHeroCard(h.id),
          (ev) => {
            if (check.ok) this.onStartCardDrag?.(ev, 'hero', h.id);
          }
        );
        if (recRem > 0) card.classList.add('recovering');
        this.elCardDeck.appendChild(card);
      }
    } else {
      const fogLocked = this.game.isRts2DMap() && !this.game.enemyBaseDiscovered;
      const isEn = getLocale() === 'en-US';
      for (const r of RAID_LIST) {
        const check = this.game.canSendRaid(r.id);
        const imgPath = r.iconKey.startsWith('boss_')
          ? `${base}assets/bosses/${r.iconKey}.png`
          : `${base}assets/units/${r.iconKey}.png`;
        const lockText = !check.ok
          ? fogLocked
            ? isEn
              ? '🧭 Unfound'
              : '🧭 待探敌营'
            : check.reason
          : undefined;
        const card = this.createCardElement(
          imgPath,
          r.shortName,
          r.incomeBadge,
          `${r.grainCost}粮 ${r.ironCost}铁`,
          false,
          lockText,
          () => {
            this.game.sendRaid(r.id);
            this.lastDeckKey = '';
          },
          () => undefined
        );
        if (fogLocked && check.reason) {
          card.title = check.reason;
        }
        card.classList.add('raid-card');
        this.elCardDeck.appendChild(card);
      }
    }
  }

  private createCardElement(
    imgSrc: string,
    name: string,
    tag: string,
    cost: string,
    selected: boolean,
    lockReason: string | undefined,
    onClick: () => void,
    onPointerDragStart: (ev: PointerEvent) => void
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `unit-card${selected ? ' selected' : ''}${lockReason ? ' locked' : ''}`;
    btn.innerHTML = `
      <div class="card-thumb-wrap">
        <img class="card-thumb" src="${imgSrc}" alt="${name}" loading="eager" draggable="false" />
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
        onPointerDragStart(ev);
      }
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
    sound.sfxUiClick();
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
    sound.sfxUiClick();
  }

  private updateComboCluster(pct: number): void {
    const combos = this.game.getActiveCombos();
    const readyEnergy = this.game.comboEnergy >= 100;
    const readyCombos = combos.filter((c) => c.fullReady && readyEnergy);
    const linkedCombos = combos.filter((c) => c.fullReady);

    const sig = `${pct}|${readyCombos.map((c) => c.def.id).join(',')}|${linkedCombos.map((c) => c.def.id).join(',')}`;
    if (sig === this.lastComboKey) return;
    this.lastComboKey = sig;

    const isReady = readyCombos.length > 0;
    this.elBtnComboMain.classList.toggle('ready', isReady);
    this.elBtnComboMain.classList.toggle('linked', linkedCombos.length > 0);

    if (isReady) {
      this.elComboMainLabel.textContent = readyCombos[0].def.name;
      this.elComboTxt.textContent = '一键释放';
    } else if (linkedCombos.length > 0) {
      this.elComboMainLabel.textContent = linkedCombos[0].def.name;
      this.elComboTxt.textContent = `${pct}%`;
    } else {
      this.elComboMainLabel.textContent = '合体技';
      this.elComboTxt.textContent = `${pct}%`;
    }

    if (readyCombos.length > 1) {
      this.elComboSlots.classList.remove('hidden');
      this.elComboSlots.innerHTML = '';
      for (const item of readyCombos) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'combo-chip';
        chip.textContent = `⚡${item.def.name}`;
        chip.addEventListener('click', () => {
          sound.unlock();
          this.game.triggerComboUltimate(item.def.id as ComboId);
          this.lastComboKey = '';
        });
        this.elComboSlots.appendChild(chip);
      }
    } else {
      this.elComboSlots.classList.add('hidden');
      this.elComboSlots.innerHTML = '';
    }
  }

  private positionContextualPill(worldX: number, worldY: number): void {
    const cRect = this.canvas.getBoundingClientRect();
    const sRect = this.stageCanvasFrame.getBoundingClientRect();
    if (cRect.width <= 0 || sRect.width <= 0) return;

    const sx = (worldX - this.game.cameraX) * this.game.cameraZoom;
    const sy = (worldY - this.game.cameraY) * this.game.cameraZoom;
    const anchorX = cRect.left - sRect.left + (sx / VIEW_W) * cRect.width;
    const anchorY = cRect.top - sRect.top + (sy / STAGE_H) * cRect.height;

    const pillW = this.elInspector.offsetWidth || 280;
    const pillH = this.elInspector.offsetHeight || 96;

    const pad = 7;
    const topSafe = 40;
    const bottomReserve = this.stageWrap.classList.contains('army-bar-active')
      ? 78
      : this.stageWrap.classList.contains('troop-bar-active')
        ? 44
        : pad;
    const left = Math.max(pad, Math.min(sRect.width - pillW - pad, anchorX - pillW / 2));

    let top = anchorY - pillH - 26;
    let placeBelow = false;
    if (top < topSafe) {
      top = anchorY + 26;
      placeBelow = true;
    }
    const maxTop = Math.max(topSafe, sRect.height - pillH - bottomReserve);
    top = Math.max(topSafe, Math.min(maxTop, top));

    this.elInspector.style.left = `${Math.round(left)}px`;
    this.elInspector.style.top = `${Math.round(top)}px`;
    this.elInspector.classList.toggle('below', placeBelow);

    const arrowX = Math.max(18, Math.min(pillW - 18, anchorX - left));
    this.elInspArrow.style.left = `${Math.round(arrowX)}px`;
  }

  private updateContextualPill(): void {
    if (!this.game.inspect || this.game.attackMoveArmed) {
      this.elInspector.classList.add('hidden');
      this.lastInspKey = '';
      return;
    }

    const base = import.meta.env.BASE_URL || './';

    // v3.6 Destructible & Engineer-Repairable Bridge Inspector
    if (this.game.inspect.kind === 'bridge') {
      const bridgeId = this.game.inspect.id;
      const br = this.game.bridges.find((x) => x.id === bridgeId);
      if (!br) {
        this.game.inspect = null;
        this.elInspector.classList.add('hidden');
        this.lastInspKey = '';
        return;
      }
      const isEnBr = getLocale() === 'en-US';
      const repPct = Math.max(0, Math.min(100, Math.round(br.repairProgress * 100)));
      const hpPct = Math.max(0, Math.min(100, (br.hp / Math.max(1, br.maxHp)) * 100));

      this.elInspector.classList.remove('hidden');
      this.elInspector.classList.add('building-mode', 'bridge-mode');
      this.elInspHealthTag.classList.add('hidden');
      this.elInspTitle.textContent = `🌉 ${isEnBr ? br.nameEn : br.nameZh}`;
      this.elInspBadge.textContent =
        br.state === 'destroyed'
          ? isEnBr
            ? '💥Broken'
            : '💥断桥'
          : br.state === 'repairing'
            ? isEnBr
              ? `🔨${repPct}%`
              : `🔨修桥${repPct}%`
            : br.state === 'damaged'
              ? isEnBr
                ? '🔥Damaged'
                : '🔥受损'
              : isEnBr
                ? 'Intact'
                : '完好';
      this.elInspHpFill.style.width = `${br.state === 'repairing' ? repPct : hpPct}%`;
      this.elInspHpTxt.textContent =
        br.state === 'repairing' ? `${repPct}%` : `${Math.round(br.hp)}/${br.maxHp}`;
      this.elInspRageWrap.classList.add('hidden');
      this.elInspAutoBtn.classList.add('hidden');
      this.elInspTierBox.classList.remove('hidden');

      const brStateKey = [
        'br',
        br.id,
        br.state,
        br.repairingSide ?? '',
        Math.round(br.hp / 25),
        repPct,
        this.game.hasPlayerBarracks() ? 1 : 0,
        this.game.getIdleArtisanCount(),
        Math.floor(this.game.grain) >= BRIDGE_REPAIR_GRAIN ? 1 : 0,
        Math.floor(this.game.iron) >= BRIDGE_REPAIR_IRON ? 1 : 0,
        isEnBr ? 'en' : 'zh'
      ].join('|');

      if (brStateKey !== this.lastInspKey) {
        this.lastInspKey = brStateKey;

        if (br.state === 'repairing') {
          this.elInspTierBox.innerHTML = `
            <div class="ctx-craft-head">
              <span>🔨 ${
                br.repairingSide === 'enemy'
                  ? isEnBr
                    ? 'Enemy repairing bridge!'
                    : '敌方正在抢修桥梁！'
                  : isEnBr
                    ? 'Engineer repairing bridge'
                    : '工程士兵抢修桥梁中'
              }</span>
              <span class="ctx-craft-pct">${repPct}%</span>
            </div>
            <div class="ctx-craft-track"><div class="ctx-craft-fill" style="width:${repPct}%"></div></div>
          `;
        } else if (br.state === 'destroyed') {
          this.elInspTierBox.innerHTML = `
            <div class="ctx-tier-detail">${
              isEnBr
                ? 'River crossing severed for ground troops (Sky-Kites fly over). Dispatch an Engineer Soldier to rebuild!'
                : '河道断绝！陆军不可通行（天工火鸢可飞越），派遣工程士兵即可修复通车！'
            }</div>
          `;
        } else {
          this.elInspTierBox.innerHTML = `
            <div class="ctx-tier-detail">${
              isEnBr
                ? 'Strategic river bridge. Focus-fire or bomb with Sky-Kites to sever enemy routes!'
                : '战略跨河大桥：可集火或派天工火鸢炸桥断敌通道，受损后可派工程兵抢修！'
            }</div>
          `;
        }

        this.elInspActions.innerHTML = '';

        if (br.state === 'destroyed' || br.state === 'damaged') {
          const repairBtn = document.createElement('button');
          repairBtn.type = 'button';
          repairBtn.id = 'btn-insp-repair-bridge';
          repairBtn.className = 'ctx-btn gold';
          repairBtn.innerHTML = isEnBr
            ? `<span>🔨Repair</span><small>${BRIDGE_REPAIR_GRAIN}G/${BRIDGE_REPAIR_IRON}I</small>`
            : `<span>🔨修桥</span><small>${BRIDGE_REPAIR_GRAIN}粮${BRIDGE_REPAIR_IRON}铁</small>`;
          repairBtn.addEventListener('click', () => {
            sound.unlock();
            this.game.orderRepairBridge(br.id);
            this.lastInspKey = '';
            sound.sfxUiClick();
          });
          this.elInspActions.appendChild(repairBtn);
        }

        if (
          br.state === 'intact' ||
          br.state === 'damaged' ||
          (br.state === 'repairing' && br.repairingSide === 'enemy')
        ) {
          const atkBtn = document.createElement('button');
          atkBtn.type = 'button';
          atkBtn.id = 'btn-insp-attack-bridge';
          atkBtn.className = 'ctx-btn danger';
          atkBtn.innerHTML =
            br.state === 'repairing'
              ? isEnBr
                ? `<span>🔥Disrupt</span><small>Stop Repair</small>`
                : `<span>🔥打断修桥</span><small>集火阻断</small>`
              : isEnBr
                ? `<span>🔥Destroy</span><small>Focus Fire</small>`
                : `<span>🔥炸桥</span><small>集火断路</small>`;
          atkBtn.addEventListener('click', () => {
            sound.unlock();
            this.game.commandSelectedArmyAttackBridge(br.id);
            this.lastInspKey = '';
            sound.sfxUiClick();
          });
          this.elInspActions.appendChild(atkBtn);
        }
      }

      this.positionContextualPill(br.x, br.y);
      return;
    }

    if (this.game.inspect.kind === 'building') {
      const b = this.game.buildings.find((x) => x.uid === this.game.inspect!.uid);
      if (!b) {
        this.game.inspect = null;
        this.elInspector.classList.add('hidden');
        return;
      }
      const def = BUILDING_DEFS[b.defId];
      const upInfo = this.game.getBuildingUpgradeInfo(b.uid);
      const hireInfo = this.game.getArtisanHireInfo();
      const curSpec = upInfo?.currentSpec;
      const nextSpec = upInfo?.nextSpec;
      const upCost = upInfo?.cost;

      this.elInspector.classList.remove('hidden', 'bridge-mode');
      this.elInspector.classList.add('building-mode');
      this.elInspHealthTag.classList.add('hidden');
      this.elInspAvatar.src = `${base}assets/portraits/bld_${b.defId}.png`;
      this.elInspTitle.textContent = curSpec?.title ?? def.name;
      this.elInspBadge.textContent = `Lv.${b.level}/4`;
      this.elInspHpFill.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
      this.elInspHpTxt.textContent = `${Math.round(b.hp)}/${b.maxHp}`;
      this.elInspRageWrap.classList.add('hidden');
      this.elInspAutoBtn.classList.add('hidden');
      this.elInspTierBox.classList.remove('hidden');

      const pct = upInfo?.isUpgrading ? Math.round(upInfo.progress * 100) : 0;
      const repairCost = b.hp < b.maxHp ? Math.max(10, Math.round((b.maxHp - b.hp) * 0.08)) : 0;
      const availCoins = Math.floor(this.game.getAvailableCoins());
      const idleArt = this.game.getIdleArtisanCount();
      const requiresBarracksMode = this.game.isBarracksRequiredForEngineers();
      const needsBarracksForEng = requiresBarracksMode && !this.game.hasPlayerBarracks();
      const isEnInsp = getLocale() === 'en-US';
      const engLabel = requiresBarracksMode ? '工程兵' : '工匠';

      if (upInfo?.isUpgrading) {
        const craftFill = this.elInspTierBox.querySelector<HTMLElement>('.ctx-craft-fill');
        const craftPct = this.elInspTierBox.querySelector<HTMLElement>('.ctx-craft-pct');
        if (craftFill && craftPct) {
          craftFill.style.width = `${pct}%`;
          craftPct.textContent = `${pct}%`;
        }
      }

      const stateKey = [
        'b',
        b.uid,
        b.level,
        b.trainPref ?? 'auto',
        this.game.isDualBaseMode() ? 1 : 0,
        needsBarracksForEng ? 1 : 0,
        isEnInsp ? 'en' : 'zh',
        upInfo?.isUpgrading ? 1 : 0,
        upInfo?.canUpgrade ? 1 : 0,
        upInfo?.needsArtisan ? 1 : 0,
        upInfo?.reason ?? '',
        idleArt,
        hireInfo.canHire ? 1 : 0,
        hireInfo.affordable ? 1 : 0,
        this.game.techLevel,
        repairCost,
        this.game.grain >= repairCost ? 1 : 0,
        upCost ? `${this.game.grain >= upCost.grain}:${this.game.iron >= upCost.iron}:${availCoins >= upCost.coins}` : 'max'
      ].join('|');

      if (stateKey !== this.lastInspKey) {
        this.lastInspKey = stateKey;

        if (upInfo?.isUpgrading && nextSpec) {
          this.elInspTierBox.innerHTML = `
            <div class="ctx-craft-head">
              <span>🔨 ${engLabel}施工：Lv.${b.level} → Lv.${nextSpec.level} ${nextSpec.title}</span>
              <span class="ctx-craft-pct">${pct}%</span>
            </div>
            <div class="ctx-craft-track"><div class="ctx-craft-fill" style="width:${pct}%"></div></div>
          `;
        } else if (curSpec && nextSpec && upCost) {
          const shortG = this.game.grain < upCost.grain ? ' class="short"' : '';
          const shortI = this.game.iron < upCost.iron ? ' class="short"' : '';
          const shortC = availCoins < upCost.coins ? ' class="short"' : '';
          const shortA = upInfo.needsArtisan ? ' class="short"' : '';
          const shortT =
            this.game.techLevel < upInfo.requiredTech
              ? `<span class="short">需主营T${upInfo.requiredTech}</span>`
              : '';
          const shortB = needsBarracksForEng
            ? `<span class="short">${isEnInsp ? '🔒Need Barracks' : '🔒需行军兵营'}</span>`
            : '';
          this.elInspTierBox.innerHTML = `
            <div class="ctx-tier-compare">
              <span class="ctx-tier-cur">Lv.${b.level} ${curSpec.outputBadge}</span>
              <span class="ctx-tier-arrow">➜</span>
              <span class="ctx-tier-next">Lv.${nextSpec.level} ${nextSpec.title} · ${nextSpec.outputBadge}</span>
            </div>
            <div class="ctx-tier-detail">${nextSpec.outputDetail}${nextSpec.auraDetail ? ` · ${nextSpec.auraDetail}` : ''}</div>
            <div class="ctx-tier-cost">
              <span${shortG}>🌾${upCost.grain}</span>
              ${upCost.iron > 0 ? `<span${shortI}>⚒${upCost.iron}</span>` : ''}
              ${upCost.coins > 0 ? `<span${shortC}>💰${upCost.coins}</span>` : ''}
              <span${shortA}>+ 1👷${engLabel}(${upCost.craftTimeSec.toFixed(1)}s)</span>
              ${shortB}
              ${shortT}
            </div>
          `;
        } else if (curSpec) {
          this.elInspTierBox.innerHTML = `
            <div class="ctx-tier-maxed">👑 满阶 Lv.4 · ${curSpec.title}（${curSpec.outputBadge}）</div>
            <div class="ctx-tier-detail">${curSpec.outputDetail}${curSpec.auraDetail ? ` · ${curSpec.auraDetail}` : ''}</div>
          `;
        }

        this.elInspActions.innerHTML = '';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'ctx-btn gold';
        if (upInfo?.isUpgrading) {
          upBtn.disabled = true;
          upBtn.innerHTML = `<span>🔨施工中</span><small>${pct}%</small>`;
        } else if (nextSpec && upCost) {
          if (needsBarracksForEng) {
            // Keep tappable so clicking fires the exact ⛺ Barracks prerequisite guidance toast!
            upBtn.disabled = false;
            upBtn.classList.add('locked-barracks');
            upBtn.setAttribute('aria-disabled', 'true');
            upBtn.title = t('barracks.needForUpgrade');
            upBtn.innerHTML = isEnInsp
              ? `<span>🔒Need Brks</span><small>Unlocks Eng.</small>`
              : `<span>🔒需兵营</span><small>建营训工程兵</small>`;
          } else {
            upBtn.disabled = !upInfo.canUpgrade;
            upBtn.innerHTML = upInfo.needsArtisan
              ? `<span>👷${engLabel}忙</span><small>请稍候/雇工</small>`
              : `<span>⬆派工升Lv.${nextSpec.level}</span><small>${upCost.grain}粮${upCost.coins > 0 ? `/${upCost.coins}钱` : ''}</small>`;
          }
          upBtn.addEventListener('click', () => {
            sound.unlock();
            this.game.upgradeBuilding(b.uid);
            this.lastInspKey = '';
            sound.sfxUiClick();
          });
        } else {
          upBtn.disabled = true;
          upBtn.innerHTML = `<span>👑满阶</span><small>Lv.4</small>`;
        }
        this.elInspActions.appendChild(upBtn);

        if (upInfo?.needsArtisan && hireInfo.canHire) {
          const hireBtn = document.createElement('button');
          hireBtn.type = 'button';
          hireBtn.className = 'ctx-btn hire';
          hireBtn.disabled = !hireInfo.affordable;
          hireBtn.innerHTML = requiresBarracksMode
            ? `<span>+👷招工程兵</span><small>${hireInfo.grain}粮/${hireInfo.coins}钱</small>`
            : `<span>+👷雇工</span><small>${hireInfo.grain}粮/${hireInfo.coins}钱</small>`;
          hireBtn.addEventListener('click', () => {
            this.game.hireArtisan();
            this.lastInspKey = '';
          });
          this.elInspActions.appendChild(hireBtn);
        }

        if (b.defId === 'barracks' && this.game.isDualBaseMode()) {
          const curPref: 'auto' | 'infantry' | 'cavalry' = b.trainPref ?? 'auto';
          const nextPref: 'auto' | 'infantry' | 'cavalry' =
            curPref === 'auto' ? 'infantry' : curPref === 'infantry' ? 'cavalry' : 'auto';
          const trainBtn = document.createElement('button');
          trainBtn.type = 'button';
          trainBtn.id = 'btn-barracks-train-pref';
          trainBtn.className = `ctx-btn train-pref ${curPref === 'infantry' ? 'train-inf' : curPref === 'cavalry' ? 'train-cav' : ''}`;
          trainBtn.innerHTML =
            curPref === 'infantry'
              ? `<span>训练:🛡步</span><small>点切铁骑</small>`
              : curPref === 'cavalry'
                ? `<span>训练:🐎骑</span><small>点切自动</small>`
                : `<span>训练:自动</span><small>点切步兵</small>`;
          trainBtn.addEventListener('click', () => {
            sound.unlock();
            this.game.setBarracksTrainPref(b.uid, nextPref);
            this.lastInspKey = '';
            sound.sfxUiClick();
          });
          this.elInspActions.appendChild(trainBtn);
        }

        const repBtn = document.createElement('button');
        repBtn.type = 'button';
        repBtn.className = 'ctx-btn repair';
        repBtn.disabled = b.hp >= b.maxHp || this.game.grain < repairCost;
        repBtn.innerHTML =
          b.hp >= b.maxHp
            ? `<span>🔧修</span><small>满血</small>`
            : `<span>🔧修</span><small>${repairCost}粮</small>`;
        repBtn.addEventListener('click', () => {
          this.game.repairBuilding(b.uid);
          this.lastInspKey = '';
        });
        this.elInspActions.appendChild(repBtn);

        const sellBtn = document.createElement('button');
        sellBtn.type = 'button';
        sellBtn.className = 'ctx-btn danger';
        sellBtn.innerHTML = `<span>💰卖</span><small>返70%</small>`;
        sellBtn.addEventListener('click', () => {
          this.game.sellBuilding(b.uid);
        });
        this.elInspActions.appendChild(sellBtn);
      }

      this.positionContextualPill(b.x, b.y);
      return;
    }

    // Hero contextual pill with Medical Heal status + button!
    const h = this.game.heroes.find((x) => x.uid === this.game.inspect!.uid);
    if (!h) {
      this.game.inspect = null;
      this.elInspector.classList.add('hidden');
      return;
    }
    const def = HERO_DEFS[h.defId];
    const healInfo = this.game.getHeroHealInfo(h.uid);

    this.elInspector.classList.remove('hidden', 'bridge-mode');
    this.elInspector.classList.add('building-mode');
    this.elInspTierBox.classList.add('hidden');
    this.elInspAvatar.src = `${base}assets/portraits/${h.defId}.png`;
    this.elInspTitle.textContent = def.name;
    this.elInspBadge.textContent = h.stance === 'guard' ? '🛡固守' : '⚔突击';
    this.elInspHpFill.style.width = `${Math.max(0, (h.hp / h.maxHp) * 100)}%`;
    this.elInspHpTxt.textContent = `${Math.round(h.hp)}/${h.maxHp}`;
    this.elInspRageWrap.classList.remove('hidden');
    this.elInspRageFill.style.width = `${Math.min(100, h.rage)}%`;
    this.elInspRageTxt.textContent = `${Math.floor(h.rage)}%`;
    this.elInspAutoBtn.classList.remove('hidden');
    this.elInspAutoBtn.textContent = `自动:${h.autoSkill ? '开' : '关'}`;
    this.elInspAutoBtn.classList.toggle('on', h.autoSkill);

    // Health status tag (健康 / 负伤 / 危急 / 医治中 / 医馆)
    this.elInspHealthTag.classList.remove('hidden');
    if (healInfo?.isHealing) {
      this.elInspHealthTag.textContent = '💚医治中';
      this.elInspHealthTag.className = 'ctx-health-tag healing';
    } else if (healInfo?.inMedicalCamp) {
      this.elInspHealthTag.textContent = '🏥医馆回血';
      this.elInspHealthTag.className = 'ctx-health-tag camp';
    } else if (healInfo?.isCritical) {
      this.elInspHealthTag.textContent = '🚨危急';
      this.elInspHealthTag.className = 'ctx-health-tag critical';
    } else if (healInfo?.needsHeal) {
      this.elInspHealthTag.textContent = '✚负伤';
      this.elInspHealthTag.className = 'ctx-health-tag wounded';
    } else {
      this.elInspHealthTag.textContent = '💚健康';
      this.elInspHealthTag.className = 'ctx-health-tag healthy';
    }

    const ready = h.rage >= 100;
    const moveCd = Math.ceil(this.game.heroMoveCooldowns[h.uid] ?? 0);
    const isMoving = this.game.repositionHeroUid === h.uid;
    const rageBucket = ready ? 100 : Math.floor(h.rage / 10) * 10;
    const healCd = healInfo ? Math.ceil(healInfo.cooldown) : 0;
    const key = [
      'h',
      h.uid,
      h.stance,
      ready ? 1 : 0,
      rageBucket,
      moveCd,
      isMoving ? 1 : 0,
      healInfo?.canHeal ? 1 : 0,
      healInfo?.needsHeal ? 1 : 0,
      healInfo?.isCritical ? 1 : 0,
      healInfo?.isHealing ? 1 : 0,
      healCd
    ].join('|');

    if (key !== this.lastInspKey) {
      this.lastInspKey = key;
      this.elInspActions.innerHTML = '';

      // [💊 医治]
      const healBtn = document.createElement('button');
      healBtn.type = 'button';
      healBtn.className = `ctx-btn heal${healInfo?.isCritical ? ' critical' : ''}`;
      if (healInfo?.isHealing) {
        healBtn.disabled = true;
        healBtn.innerHTML = `<span>💚治疗中</span><small>回春中</small>`;
      } else if (!healInfo || !healInfo.needsHeal) {
        healBtn.disabled = true;
        healBtn.innerHTML = `<span>💊医治</span><small>已满血</small>`;
      } else if (healCd > 0) {
        healBtn.disabled = true;
        healBtn.innerHTML = `<span>💊冷却</span><small>${healCd}s</small>`;
      } else {
        healBtn.disabled = !healInfo.canHeal;
        healBtn.innerHTML = `<span>💊医治</span><small>${healInfo.grainCost}粮/${healInfo.coinsCost}钱</small>`;
      }
      healBtn.addEventListener('click', () => {
        this.game.healHero(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(healBtn);

      // [⚔攻 / 🛡守]
      const stanceBtn = document.createElement('button');
      stanceBtn.type = 'button';
      stanceBtn.className = `ctx-btn ${h.stance === 'guard' ? 'assault' : 'guard'}`;
      stanceBtn.innerHTML =
        h.stance === 'guard'
          ? `<span>⚔攻</span><small>切突击</small>`
          : `<span>🛡守</span><small>切固守</small>`;
      stanceBtn.addEventListener('click', () => {
        this.game.toggleHeroStance(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(stanceBtn);

      // [🔥大招]
      const skillBtn = document.createElement('button');
      skillBtn.type = 'button';
      skillBtn.className = `ctx-btn primary${ready ? ' ready' : ''}`;
      skillBtn.disabled = !ready;
      skillBtn.innerHTML = ready
        ? `<span>🔥大招</span><small>${def.skillName.slice(0, 4)}</small>`
        : `<span>🔥大招</span><small>${Math.floor(h.rage)}%</small>`;
      skillBtn.addEventListener('click', () => {
        this.game.triggerHeroSkill(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(skillBtn);

      // [📍换位]
      const moveBtn = document.createElement('button');
      moveBtn.type = 'button';
      moveBtn.className = `ctx-btn cyan${isMoving ? ' active' : ''}`;
      moveBtn.disabled = moveCd > 0;
      moveBtn.innerHTML = isMoving
        ? `<span>📍选格</span><small>点空地</small>`
        : moveCd > 0
        ? `<span>📍换位</span><small>${moveCd}s</small>`
        : `<span>📍换位</span><small>0消耗</small>`;
      moveBtn.addEventListener('click', () => {
        this.game.startRepositionHero(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(moveBtn);

      // [↩撤退]
      const retBtn = document.createElement('button');
      retBtn.type = 'button';
      retBtn.className = 'ctx-btn danger';
      retBtn.innerHTML = `<span>↩撤退</span><small>返50%</small>`;
      retBtn.addEventListener('click', () => {
        this.game.retreatHero(h.uid);
      });
      this.elInspActions.appendChild(retBtn);
    }

    this.positionContextualPill(h.x, h.y);
  }
}
