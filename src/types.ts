import type {
  SiegeBgmTheme,
  SiegeRole,
  SiegeScenarioDef,
  SiegeScenarioId,
  SiegeTacticKind
} from './data/siegeScenarios';

export type {
  SiegeBgmTheme,
  SiegeRole,
  SiegeScenarioDef,
  SiegeScenarioId,
  SiegeTacticKind
};

export type ElementType = 'wind' | 'fire' | 'water' | 'lightning' | 'physical' | 'support';

export type StatusEffect = 'wind' | 'fire' | 'water' | 'lightning' | 'armorBreak' | 'charm';

export type TerrainType = 'plain' | 'grass_oil' | 'water' | 'highland' | 'mountain';

export type MapTheme = 'loess_pass' | 'mountain_valley' | 'yangtze_river' | 'frontier_bastion';

export type HeroStance = 'guard' | 'assault';

export type GameMode = 'defense' | 'development' | 'pvp' | 'trial' | 'siege';

export type DifficultyMode = 'easy' | 'normal' | 'hard';

export type BuildingTier = 1 | 2 | 3 | 4;

export type ArtisanState = 'idle' | 'walking_to' | 'working' | 'returning';

export type HeroId =
  | 'liubei'
  | 'guanyu'
  | 'zhangfei'
  | 'zhugeliang'
  | 'zhouyu'
  | 'zhaoyun'
  | 'caocao'
  | 'guojia'
  | 'lubu'
  | 'diaochan'
  | 'huangzhong'
  | 'sunshangxiang';

export type BuildingId =
  | 'granary'
  | 'foundry'
  | 'barricade'
  | 'arrow_tower'
  | 'barracks'
  | 'trebuchet';

export type EnemyKind =
  | 'infantry'
  | 'archer'
  | 'cavalry'
  | 'ram'
  | 'banner_bearer'
  | 'shield_guard'
  | 'fire_sapper'
  | 'enemy_sky_kite'
  | 'boss_huaxiong'
  | 'boss_xiahoudun'
  | 'boss_caoren'
  | 'boss_caocao_ship';

export type ComboId =
  | 'taoyuan'
  | 'chibi'
  | 'shuiyan'
  | 'longdan'
  | 'weiwu'
  | 'yingxiong'
  | 'wuhu'
  | 'jiangdong';

export type CommanderSkillId = 'artillery' | 'reinforce';

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  faction: 'shu' | 'wu' | 'wei' | 'qun';
  tier: 1 | 2 | 3;
  grainCost: number;
  ironCost: number;
  element: ElementType;
  maxHp: number;
  atk: number;
  attackInterval: number;
  rangeTiles: number;
  blockCount: number;
  color: string;
  accentColor: string;
  guardDesc: string;
  assaultDesc: string;
  skillName: string;
  skillDesc: string;
}

export interface BuildingDef {
  id: BuildingId;
  name: string;
  tier: 1 | 2 | 3;
  grainCost: number;
  ironCost: number;
  maxHp: [number, number, number];
  upgradeGrain: [number, number];
  upgradeIron: [number, number];
  roleTag: string;
  desc: string;
  color: string;
}

export interface ComboDef {
  id: ComboId;
  name: string;
  ultName: string;
  heroes: HeroId[];
  minCountForMinor: number;
  minCountForFull?: number;
  minorDesc: string;
  passiveDesc: string;
  ultDesc: string;
  color: string;
}

export interface StratagemDef {
  id: string;
  name: string;
  tag: string;
  desc: string;
  color: string;
}

export interface WaveSpawnEntry {
  delay: number;
  row: number; // -1 means random row
  kind: EnemyKind;
  count: number;
  spacing: number;
}

export interface WaveDef {
  name: string;
  spawns: WaveSpawnEntry[];
  bossAnnouncement?: string;
}

export type EnemyStrategyId =
  | 'flank_cavalry'
  | 'shield_volley'
  | 'pincer_armor'
  | 'naval_barrage'
  | 'adaptive_counter'
  | 'siege_breach'
  | 'dual_base_rival';

export interface ActiveStrategyInfo {
  id: EnemyStrategyId;
  name: string;
  desc: string;
  counterTip: string;
  cooldownSec: number;
  activeAlertText: string;
  activeAlertTimer: number;
  difficultyLabel: string;
  stagePowerMult: number;
}

export type CampaignId =
  | 'hulao'
  | 'bowang'
  | 'changban'
  | 'chibi'
  | 'guandu'
  | 'yiling'
  | 'sandbox'
  | 'endless'
  | 'trial';

export interface UndoBuildInfo {
  kind: 'building' | 'hero';
  uid: number;
  label: string;
  grainRefund: number;
  ironRefund: number;
  remainingSec: number;
}

export type CampaignVictoryRule =
  | 'slay_boss'
  | 'slay_boss_or_siege'
  | 'endless'
  | 'sandbox';

export interface CampaignDef {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  difficulty: string;
  mapTheme: MapTheme;
  startGrain: number;
  startIron: number;
  enemyFortressHp: number;
  availableHeroes: HeroId[];
  unlockAllTech?: boolean;
  isEndless?: boolean;
  stageHpMult?: number;
  stageAtkMult?: number;
  stageSpeedMult?: number;
  enemyStrategy?: EnemyStrategyId;
  strategyName?: string;
  strategyDesc?: string;
  counterTip?: string;
  /** v3.8.0 Explicit stage victory rule, Boss-gate fortress floor & 3-star breakdown hints */
  victoryRule: CampaignVictoryRule;
  bossGateFortressFloorRatio?: number;
  stageBossNameZh?: string;
  stageBossNameEn?: string;
  victoryRuleLabelZh?: string;
  victoryRuleLabelEn?: string;
  threeStarHintZh?: string;
  threeStarHintEn?: string;
  terrainPreset: TerrainType[][];
  waves: WaveDef[];
}

export interface CampaignStarBreakdown {
  stars: 1 | 2 | 3;
  citadelHpRatio: number;
  citadelOk80: boolean;
  hasStageBoss: boolean;
  stageBossNameZh: string;
  stageBossNameEn: string;
  stageBossSlain: boolean;
  tacticalSiegeWin: boolean;
  combosTriggered: number;
  elementalReactions: number;
  capReasonZh?: string;
  capReasonEn?: string;
}

export interface ContinueRecommendation {
  mode: 'campaign' | 'endless' | 'trial';
  campaignId?: CampaignId;
  reason: 'next_main' | 'fill_stars' | 'record_endless' | 'record_trial';
  labelZh: string;
  labelEn: string;
  subZh: string;
  subEn: string;
  replayLastCampaignId?: CampaignId;
}

export interface TileState {
  row: number;
  col: number;
  terrain: TerrainType;
  burningTimer: number;
  burnTickAccum: number;
  occupantKind: 'none' | 'building' | 'hero';
  occupantId: number | null;
  wasteland?: boolean;
  fertile?: boolean;
  /** undefined or true = playable; false = carved out-of-bounds sheer cliff / deep river / forested ravine */
  playable?: boolean;
  voidKind?: VoidTerrainKind | null;
  hasRoad?: boolean;
  hasBridge?: boolean;
}

export interface HeroGearVisual {
  rarity: 'rare' | 'epic' | 'legendary';
  auraColor: string;
  count: number;
}

export interface HeroInstance {
  uid: number;
  defId: HeroId;
  row: number;
  col: number;
  homeRow: number;
  homeCol: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  rage: number; // 0..100
  stance: HeroStance;
  autoSkill: boolean;
  attackTimer: number;
  healTimer: number;
  skillAnimTimer: number;
  invulnTimer: number;
  dashTimer: number;
  hitFlash: number;
  totalSpentGrain: number;
  totalSpentIron: number;
  facing: 1 | -1;
  damageDealt: number;
  kills: number;
  deployTime: number;
  diluUsed?: boolean;
  gearBonusBlock?: number;
  gearCritBonus?: number;
  gearSpeedPct?: number;
  gearRagePct?: number;
  gearReactionPct?: number;
  gearLifestealPct?: number;
  gearComboChargePct?: number;
  gearSpecials?: string[];
  gearVisual?: HeroGearVisual;
  attackAnim?: number;
  inCombat?: boolean;
  currentTargetUid?: number | null;
  healingTimer?: number;
  healCooldown?: number;
  inMedicalCamp?: boolean;
  autoMedicCooldown?: number;
  woundedWarned?: boolean;
  /** v3.2 Unified 2D RTS Army Command fields (optional, Development Mode) */
  cmdMode?: UnitOrderMode;
  cmdTargetX?: number;
  cmdTargetY?: number;
  cmdTargetUid?: number | null;
  cmdTargetKind?: 'enemy' | 'rival_building' | 'rival_hero' | 'enemy_citadel' | null;
}

export interface HeroHealInfo {
  canHeal: boolean;
  needsHeal: boolean;
  isCritical: boolean;
  isHealing: boolean;
  inMedicalCamp: boolean;
  cooldown: number;
  grainCost: number;
  coinsCost: number;
  healAmount: number;
  reason?: string;
}

export interface BuildingInstance {
  uid: number;
  defId: BuildingId;
  row: number;
  col: number;
  x: number;
  y: number;
  level: BuildingTier;
  hp: number;
  maxHp: number;
  actionTimer: number;
  hitFlash: number;
  totalSpentGrain: number;
  totalSpentIron: number;
  attackAnim?: number;
  upgradeProgress?: number; // 0..1 while artisan is actively upgrading
  upgradeDuration?: number;
  upgradeTargetLevel?: 2 | 3 | 4;
  assignedArtisanUid?: number | null;
  foundryCycleCount?: number;
  trainPref?: 'auto' | 'infantry' | 'cavalry';
}

export interface ArtisanWorker {
  uid: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  state: ArtisanState;
  targetBuildingUid: number | null;
  facing: 1 | -1;
  phase: number;
  hammerTimer: number;
}

export interface AllyUnit {
  uid: number;
  kind: 'footman' | 'elite' | 'cavalry' | 'sky_kite';
  tier?: BuildingTier;
  /** v3.6 Aerial unit flag (ignores rivers, cliffs, sea & destroyed bridges; targeted by anti-air) */
  isFlying?: boolean;
  /** v3.6 Visual cruise elevation in pixels above ground shadow */
  altitude?: number;
  row: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  attackTimer: number;
  attackInterval: number;
  hitFlash: number;
  color: string;
  attackAnim?: number;
  armorPierce?: number;
  cleaveRadius?: number;
  flankBurstReady?: boolean;
  holdingLine?: boolean;
  targetRow?: number;
  /** v3.2 Unified 2D RTS Army Command fields (optional, Development Mode) */
  cmdMode?: UnitOrderMode;
  cmdTargetX?: number;
  cmdTargetY?: number;
  cmdTargetUid?: number | null;
  cmdTargetKind?: 'enemy' | 'rival_building' | 'rival_hero' | 'enemy_citadel' | null;
}

export interface EnemyInstance {
  uid: number;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  row: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  rangePx: number;
  attackTimer: number;
  attackInterval: number;
  statuses: Record<StatusEffect, number>;
  stunTimer: number;
  hitFlash: number;
  grainReward: number;
  ironReward: number;
  fortressDmg: number;
  blockedByUid: number | null;
  bossSkillTimer: number;
  /** Telegraphed Boss signature skill charge countdown (interruptible via stun/armorBreak/charm/ult) */
  bossChargeTimer?: number;
  bossChargeMax?: number;
  bossChargeSkillName?: string;
  attackAnim?: number;
  anchoredAtShore?: boolean;
  disembarkTimer?: number;
  isLandVariant?: boolean;
  shieldTimer?: number;
  flankTargetRow?: number | null;
  chargeBuffTimer?: number;
  /** True once a cavalry enemy's charge has been intercepted by a Barricade or Guarding Hero */
  chargeBroken?: boolean;
  stunImmuneTimer?: number;
  /** v3.3 Symmetric AI behavior role & patrol waypoint */
  aiRole?: EnemyAiRole;
  patrolTargetX?: number;
  patrolTargetY?: number;
  /** v3.6 Aerial unit flag & elevation for enemy_sky_kite */
  isFlying?: boolean;
  altitude?: number;
  /** v4.0/v4.1 Specialist enemy live aura & defuse state for battlefield visual cues */
  bannerBuffed?: boolean;
  sapperDefused?: boolean;
}

export type FogLevel = 0 | 1 | 2; // 0 = unexplored, 1 = scouted snapshot, 2 = live visible

export interface RivalBuildingInstance {
  uid: number;
  defId: BuildingId;
  row: number;
  col: number;
  x: number;
  y: number;
  level: BuildingTier;
  hp: number;
  maxHp: number;
  actionTimer: number;
  hitFlash: number;
  disabledTimer: number;
  attackAnim?: number;
}

export interface RivalHeroInstance {
  uid: number;
  defId: HeroId;
  name: string;
  row: number;
  col: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  rangePx: number;
  attackTimer: number;
  attackInterval: number;
  hitFlash: number;
  disabledTimer: number;
  attackAnim?: number;
}

export interface RivalBaseBuildingSnap {
  defId: BuildingId;
  row: number;
  col: number;
  level: BuildingTier;
  hp: number;
  maxHp: number;
}

export interface RivalBaseHeroSnap {
  defId: HeroId;
  row: number;
  col: number;
  hp: number;
  maxHp: number;
}

export interface RivalBaseSnapshot {
  buildings: RivalBaseBuildingSnap[];
  heroes: RivalBaseHeroSnap[];
}

export type SpyKind = 'scout_cavalry' | 'scout_infantry';

export interface SpyUnit {
  uid: number;
  kind: SpyKind;
  faction: 'player' | 'enemy';
  row: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  hp: number;
  maxHp: number;
  speed: number;
  visionTiles: number;
  stealth: boolean;
  detectionProgress: number; // 0..1
  infiltrated: boolean;
  deceived?: boolean;
  lifeTimer: number;
  phase: number;
  /** v3.3 Enemy recon scout quadrant sweep & player-base sighting report timer */
  scoutSearchIdx?: number;
  reportTimer?: number;
  spottedAlerted?: boolean;
}

export interface GuardHoundUnit {
  uid: number;
  faction: 'player' | 'enemy';
  /** Optional symmetric side alias (`'player' | 'enemy'`) for v3.5 counter-recon parity */
  side?: 'player' | 'enemy';
  row: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  patrolMinX: number;
  patrolMaxX: number;
  hp: number;
  maxHp: number;
  speed: number;
  detectRadius: number;
  barkTimer: number;
  chasingSpyUid: number | null;
  facing: 1 | -1;
  phase: number;
}

export interface RivalDecoyInstance {
  uid: number;
  disguiseAs: 'arrow_tower' | 'barracks' | 'granary';
  row: number;
  col: number;
  x: number;
  y: number;
  exposed: boolean;
  lifeFlash: number;
}

export interface SpyIntelReport {
  updatedAtSec: number;
  expiresAtSec: number;
  sourceKind: SpyKind;
  reliability: 'verified' | 'uncertain' | 'forged';
  rivalEra: 1 | 2 | 3;
  rivalTech: 1 | 2 | 3;
  rivalCitadelHp: number;
  rivalCitadelMaxHp: number;
  granaries: number;
  foundries: number;
  barracks: number;
  towers: number;
  barricades: number;
  decoyCount: number;
  houndCount: number;
  heroes: Array<{ defId: HeroId; name: string; row: number }>;
  weakestRow: number;
  strongestRow: number;
  sabotageText: string;
  outcomeNote: string;
  scoutedCount: number;
  /** v3.2 2D RTS unknown-spawn discovery fields */
  enemyBaseDiscovered?: boolean;
  enemyCornerZh?: string;
  enemyCornerEn?: string;
}

export interface RadarPing {
  id: number;
  x: number;
  y: number;
  color: string;
  label: string;
  age: number;
  maxAge: number;
}

export interface Projectile {
  uid: number;
  fromEnemy: boolean;
  kind:
    | 'arrow'
    | 'fire_arrow'
    | 'boulder'
    | 'wind_blade'
    | 'lightning_orb'
    | 'water_wave'
    | 'fireboat'
    | 'flame_wave'
    | 'sword_beam'
    | 'frost_bolt'
    | 'petal_ribbon'
    | 'sniper_arrow'
    | 'meteor_arrow'
    | 'chakram';
  row: number;
  x: number;
  y: number;
  startX?: number;
  startY?: number;
  vx: number;
  vy: number;
  targetX?: number;
  targetY?: number;
  arcHeight?: number;
  dmg: number;
  splashRadius: number;
  pierce: number;
  bouncesLeft?: number;
  hitIds: Set<number>;
  applyStatus?: StatusEffect;
  extraStatus?: StatusEffect;
  sourceHeroUid?: number;
  siegeMult: number;
  isAssaultCrit?: boolean;
  boulderTier?: BuildingTier;
  life: number;
  color: string;
}

export interface BattleLogEntry {
  id: number;
  timeStr: string;
  text: string;
  kind: 'info' | 'combat' | 'boss' | 'reaction' | 'combo' | 'outpost' | 'pvp' | 'dev' | 'spy' | 'tactic';
}

export type ReactionKind = 'wildfire' | 'electro' | 'steam' | 'vortex';

export interface StrategicOutpost {
  id: number;
  label: string;
  row: number;
  col: number;
  x: number;
  y: number;
  progress: number; // -100..+100 (+100 = player captured)
  owner: 'neutral' | 'player' | 'enemy';
}

export interface SupplyCrate {
  uid: number;
  x: number;
  y: number;
  targetY: number;
  age: number;
  maxAge: number;
  kind: 'resources' | 'combo';
  collected: boolean;
}

export interface SlashEffect {
  x: number;
  y: number;
  radius: number;
  angle: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface GrainOrb {
  uid: number;
  x: number;
  y: number;
  targetY: number;
  amount: number;
  age: number;
  collected: boolean;
  flying?: boolean;
  kind?: 'grain' | 'iron' | 'masterwork';
  tier?: BuildingTier;
  coinsAmount?: number;
  ironAmount?: number;
  label?: string;
}

export type ResourceOrb = GrainOrb;

export interface TutorialHint {
  step: 0 | 1 | 2 | 3;
  total: 4;
  badge: string;
  text: string;
  highlightCell?: { row: number; col: number };
  highlightBuildingUid?: number;
}

export interface EarlyWaveStatus {
  ok: boolean;
  remainingSec: number;
  bonusGrain: number;
  bonusCoins: number;
  mode: 'prep' | 'next_wave' | 'none';
}

export interface NextWavePreview {
  waveNum: number;
  name: string;
  summary: string;
  tip: string;
  hasBoss: boolean;
}

export interface MvpHeroSummary {
  defId: HeroId;
  name: string;
  title: string;
  damageDealt: number;
  kills: number;
}

export interface EmoteBannerState {
  from: 'self' | 'rival';
  senderName: string;
  icon: string;
  text: string;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface SiegeHudInfo {
  active: boolean;
  scenario: SiegeScenarioDef;
  role: SiegeRole;
  timeRemaining: number;
  durationTotal: number;
  tacticName: string;
  tacticIcon: string;
  tacticCooldown: number;
  tacticReady: boolean;
  fortifyLevel: number;
  canFortify: boolean;
  fortifyGrain: number;
  fortifyIron: number;
  suspicion: number;
  hasSuspicionWin: boolean;
  reliefTriggered: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity?: number;
  shape?: 'circle' | 'rock' | 'spark' | 'smoke';
  rot?: number;
  vrot?: number;
  drag?: number;
}

export interface GroundDecal {
  id: number;
  x: number;
  y: number;
  radius: number;
  kind: 'crater' | 'scorch' | 'frost';
  life: number;
  maxLife: number;
  seed: number;
}

export interface ClickRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface LightningArc {
  points: Array<{ x: number; y: number }>;
  color: string;
  life: number;
  maxLife: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export type PlacementSelection =
  | { kind: 'building'; id: BuildingId }
  | { kind: 'hero'; id: HeroId }
  | null;

export type InspectSelection =
  | { kind: 'building'; uid: number }
  | { kind: 'hero'; uid: number }
  | { kind: 'bridge'; id: string; uid?: number }
  | null;

export type InspectTarget = InspectSelection;

// ==================== v2.9 Per-Class Quick Commands, Custom Hotkeys & Battle Formations ====================
export type TroopClassId = 'cavalry' | 'infantry' | 'ranged';
export type ArmySelectClassId = TroopClassId | 'heroes' | 'flying';
export type CavalryOrder = 'rally' | 'flank' | 'charge' | 'retreat';
export type InfantryOrder = 'hold' | 'rally' | 'advance' | 'retreat';
export type RangedOrder = 'snipe_boss' | 'volley' | 'protect_flank';
export type TroopOrder = CavalryOrder | InfantryOrder | RangedOrder;
export type FormationPresetId =
  | 'yulin_guard'
  | 'fengshi_charge'
  | 'heyi_flank'
  | 'juzhong_rally';

export type TroopQuickActionKind =
  | 'toggle_charge_rally'
  | 'flank_weak_lane'
  | 'toggle_hold_advance'
  | 'rally_at_flag'
  | 'retreat_defend'
  | 'toggle_snipe_volley'
  | 'protect_flank'
  | 'select_and_focus'
  | 'cast_class_skills';

export interface TroopClassQuickConfig {
  classId: TroopClassId;
  hotkey: string;
  quickAction: TroopQuickActionKind;
  defaultOrder: TroopOrder;
  autoAvoidWater?: boolean;
}

export interface TroopClassRuntimeState {
  classId: TroopClassId;
  order: TroopOrder;
  rallyRow: number;
  rallyCol: number;
  rallyActive: boolean;
  pulseTimer: number;
  lastExecutedNote: string;
}

export interface TroopClassSummary {
  classId: TroopClassId;
  label: string;
  icon: string;
  order: TroopOrder;
  orderLabel: string;
  hotkey: string;
  quickAction: TroopQuickActionKind;
  quickActionLabel: string;
  allyCount: number;
  heroCount: number;
  readySkills: number;
  rallyRow: number;
  rallyCol: number;
  rallyActive: boolean;
}

// ==================== v3.1/v3.2 Procedural Non-Rectangular 2D RTS Historical War Maps ====================
export type SpawnCornerId = 'nw' | 'ne' | 'sw' | 'se' | 'w' | 'e';

export interface DevBaseAnchor {
  corner: SpawnCornerId;
  row: number;
  col: number;
  labelZh: string;
  labelEn: string;
}

export type UnitOrderMode =
  | 'auto'
  | 'attack_move'
  | 'move'
  | 'hold'
  | 'defend_base'
  | 'attack_target';

export interface MarchWaypointEffect {
  id: number;
  x: number;
  y: number;
  kind: 'move' | 'attack' | 'defend' | 'hold';
  age: number;
  maxAge: number;
}

export type DevMapArchetypeId =
  | 'random'
  | 'jiange_gorge'
  | 'guandu_bend'
  | 'qishan_ridge'
  | 'hanzhong_basin'
  | 'chibi_shoals'
  | 'yiling_forests';

export type ConcreteDevMapArchetype = Exclude<DevMapArchetypeId, 'random'>;

export type VoidTerrainKind = 'cliff' | 'deep_water' | 'ravine' | 'deep_sea';

export interface MapLandmark {
  col: number;
  row: number;
  nameZh: string;
  nameEn: string;
  kind: 'pass' | 'ford' | 'peak' | 'basin' | 'camp';
}

export interface MapRoadSegment {
  points: Array<{ col: number; row: number }>;
  isPrimary: boolean;
}

export type BridgeState = 'intact' | 'damaged' | 'destroyed' | 'repairing';

export interface BridgeBlueprint {
  id: string;
  nameZh: string;
  nameEn: string;
  row: number;
  col: number;
  orientation: 'h' | 'v';
  maxHp: number;
}

export interface BridgeInstance extends BridgeBlueprint {
  x: number;
  y: number;
  hp: number;
  state: BridgeState;
  repairProgress: number; // 0..1 while an Engineer Soldier repairs a damaged/destroyed bridge
  repairingArtisanUid: number | null;
  repairingSide: 'player' | 'enemy' | null;
  hitFlash: number;
  collapseFxTimer: number;
}

export interface FlyingCapInfo {
  current: number;
  maxCap: number;
  unlocked: boolean;
  requiresBarracks: boolean;
  requiresFoundry: boolean;
  grainCost: number;
  ironCost: number;
  canRecruit: boolean;
}

export interface DevGeneratedMap {
  seed: number;
  seedCode: string; // e.g. 'A7F3'
  archetype: ConcreteDevMapArchetype;
  nameZh: string;
  nameEn: string;
  subtitleZh: string;
  subtitleEn: string;
  mapTheme: MapTheme;
  gridRows: number; // 16 in v3.6 epic 2D RTS sea-bound continent mode
  gridCols: number; // 28 in v3.6 epic 2D RTS sea-bound continent mode
  playerSpawn: DevBaseAnchor; // randomly rolled unknown starting corner/quadrant
  rivalSpawn: DevBaseAnchor; // opposite/distant quadrant hidden in fog at start
  neutralCrates: Array<{ row: number; col: number; kind: 'resources' | 'combo' }>; // 4..6 exploration supply caches
  playableMask: boolean[][]; // [gridRows][gridCols] — false carves irregular sea-bound coastlines/rivers/massifs
  voidKinds: (VoidTerrainKind | null)[][]; // [gridRows][gridCols]
  terrains: TerrainType[][]; // [gridRows][gridCols]
  roads: MapRoadSegment[]; // winding military roads connecting playerSpawn -> bridges/outposts -> rivalSpawn
  bridges: BridgeBlueprint[]; // 3..4 named destructible/repairable bridges spanning impassable deep_water rivers
  landmarks: MapLandmark[]; // 3..5 classical Chinese historical cartographic landmarks
  wastelandPlots: Array<{ row: number; col: number }>; // 6..8 guaranteed playable plots near playerSpawn
  outpostCells: Array<{ row: number; col: number; label: string }>; // 5..6 guaranteed playable territory strongholds
  playerCampRows: number[]; // passable camp anchor rows near playerSpawn
  rivalCampRows: number[]; // passable camp anchor rows near rivalSpawn
}

// ==================== v3.3 Symmetric Fog-of-War AI Discovery & Recon Status ====================
export type EnemyAiRole = 'garrison' | 'patrol' | 'assault' | 'raider';

export type PlayerBaseReconStatus = 'hidden' | 'scout_spotted' | 'discovered';

export interface MutualReconStatus {
  enemyBaseDiscovered: boolean;
  enemyCornerZh: string;
  enemyCornerEn: string;
  playerBaseStatus: PlayerBaseReconStatus;
  aiDiscoveredPlayerBase: boolean;
  aiMusterCountdownSec: number;
  activeEnemyScoutsVisible: number;
  graceRemainingSec: number;
}

// ==================== v3.5 Grand Strategy: Sovereign Capture, Territory Granary Cap & Counter-Recon ====================
export type SovereignStatus = 'guarded' | 'vulnerable' | 'capturing' | 'captured';

export interface SovereignUnit {
  uid: number;
  side: 'player' | 'enemy';
  name: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  status: SovereignStatus;
  /** 0..100 capture progress (100 = captured -> instant decisive victory/defeat) */
  captureProgress: number;
  captorsCount: number;
  underAttackTimer: number;
  hitFlash: number;
  attackTimer: number;
  targetX?: number;
  targetY?: number;
}

export interface GranaryCapInfo {
  current: number;
  baseCap: number;
  territoryBonus: number;
  maxCap: number;
  capturedTerritories: number;
  totalTerritories: number;
  canBuildMore: boolean;
}

export interface CounterReconSnapshot {
  playerHounds: number;
  enemyHounds: number;
  watchtowerCount: number;
  playerInterceptKills: number;
  enemyInterceptKills: number;
  activeThreatAlert: string;
}

export type RivalAiStance = 'expand' | 'contest_territory' | 'assault' | 'rescue_sovereign';

export interface RivalAiSnapshot {
  elapsedSec: number;
  difficulty: DifficultyMode;
  techLevel: 1 | 2 | 3;
  developmentEra?: 1 | 2 | 3;
  rivalGrain: number;
  rivalIron: number;
  rivalCitadelHpRatio: number;
  aiDiscoveredPlayerBase?: boolean;
  aiMusterCountdownSec?: number;
  enemySovereignHpRatio?: number;
  enemySovereignCapturing?: boolean;
  aiCapturedTerritories?: number;
  playerCapturedTerritories?: number;
  enemyGranaryCount?: number;
  enemyGranaryCap?: number;
  enemyHoundCount?: number;
  playerSpiesNearBase?: number;
  totalTerritories?: number;
  /** v3.6 Symmetric bridge-repair & Sky War Kite awareness */
  enemySkyKiteCount?: number;
  destroyedBridgeCount?: number;
  hasEnemyFoundry?: boolean;
  hasEnemyBarracks?: boolean;
}

export interface RivalAiDirective {
  stance: RivalAiStance;
  /** Symmetric granary cap: baseCap (3) + aiCapturedTerritories */
  granaryCap: number;
  canBuildGranary: boolean;
  /** Economy & construction tempo scaled fairly by captured territories (never bypasses cap) */
  economyTempoMult: number;
  /** True when enemySovereignHpRatio < 0.78 || enemySovereignCapturing */
  rescueSovereignActive: boolean;
  /** Target number of nearby guard defenders to recall/rally around Sovereign */
  rescueDefenderTarget: number;
  /** Pause away-from-base offensive pushes while rescuing the Sovereign */
  pauseOffensivePush: boolean;
  /** True when AI should prioritize capturing territory outposts to raise its Granary Cap */
  shouldContestTerritory: boolean;
  /** True when AI should deploy a symmetric counter-recon Guard Hound around its camp */
  shouldDeployGuardHound: boolean;
  /** v3.6 True when AI should dispatch an engineer to repair a destroyed strategic bridge */
  shouldRepairBridge: boolean;
  /** v3.6 True when AI should recruit an enemy_sky_kite (requires Barracks + Foundry, cap 3) */
  shouldRecruitSkyKite: boolean;
  /** v3.6 Symmetric max aerial unit cap (3) */
  skyKiteCap: number;
  alertNoteZh: string;
  alertNoteEn: string;
}

// ==================== v3.6 Asymmetric Mandates (天命任务) & 3-Faction Diplomacy (合纵连横) ====================
export type FactionMandateId = 'peacekeeper' | 'conqueror' | 'prosperity' | 'sovereign_hunt';

export type MandatePickerOption = 'random' | FactionMandateId;

export type DiplomacyRelation = 'war' | 'neutral' | 'truce' | 'allied';

export type DiplomaticFactionId = 'player' | 'wei' | 'wu';

export type DiplomacyActionKind = 'gift' | 'truce' | 'ally' | 'war';

export interface FactionMandateState {
  factionId: DiplomaticFactionId;
  nameZh: string;
  nameEn: string;
  color: string;
  mandate: FactionMandateId;
  currentValue: number;
  targetValue: number;
  progress: number;
  completed: boolean;
  population: number;
  popCap: number;
  strongholds: number;
  peaceSeconds: number;
  relation: DiplomacyRelation;
  goodwill: number;
  truceTimer: number;
  /** v3.7 Inter-faction dependency hint & live synergy/elimination flags */
  dependencyHintZh?: string;
  dependencyHintEn?: string;
  tradeBonusActive?: boolean;
  eliminated?: boolean;
  requiresAlliance?: boolean;
  allianceSatisfied?: boolean;
}

// ==================== v3.7 10-Min Grand Strategy Charter, Dependencies & Dynamic World Events ====================
export type WorldEventId =
  | 'bumper_harvest'
  | 'east_wind'
  | 'supply_convoy'
  | 'diplomatic_envoy'
  | 'river_flood';

export interface WorldEventOption {
  id: string;
  labelZh: string;
  labelEn: string;
  descZh: string;
  descEn: string;
}

export interface ActiveWorldEvent {
  id: WorldEventId;
  titleZh: string;
  titleEn: string;
  descZh: string;
  descEn: string;
  icon: string;
  remainingSec: number;
  totalSec: number;
  resolved: boolean;
  chosenOptionId?: string;
  options: WorldEventOption[];
}

export type FactionDependencyKind = 'trade_synergy' | 'coalition_buffer' | 'rival_clash';

export interface FactionDependencyLink {
  from: DiplomaticFactionId;
  to: DiplomaticFactionId;
  kind: FactionDependencyKind;
  labelZh: string;
  labelEn: string;
  active: boolean;
  bonusZh: string;
  bonusEn: string;
}

export interface DevPhaseInfo {
  phaseIndex: 1 | 2 | 3;
  phaseNameZh: string;
  phaseNameEn: string;
  descZh: string;
  descEn: string;
  nextPhaseSec: number | null;
}

export interface DevVictoryBriefing {
  minVictorySec: number;
  elapsedSec: number;
  victoryUnlocked: boolean;
  remainingLockSec: number;
  phaseIndex: 1 | 2 | 3;
  phaseNameZh: string;
  phaseNameEn: string;
  playerMandate: FactionMandateState;
  dependencies: FactionDependencyLink[];
  defeatRulesZh: string[];
  defeatRulesEn: string[];
}

// Re-export Steam Gold Master v3.0 types for unified engine/UI imports
export type {
  AchievementCategory,
  AchievementDef,
  AchievementRarity
} from './data/achievements';
export type {
  AchievementProgress,
  AppLocale,
  AudioSettings,
  CareerStats,
  DisplaySettings,
  RenderQuality
} from './engine/storage';
