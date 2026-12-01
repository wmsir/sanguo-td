import { BUILDING_DEFS } from '../data/buildings';
import { CAMPAIGNS } from '../data/campaigns';
import { COMBO_DEFS } from '../data/combos';
import { HERO_DEFS } from '../data/heroes';
import { STRATAGEM_POOL } from '../data/stratagems';
import {
  AllyUnit,
  BuildingId,
  BuildingInstance,
  CampaignDef,
  ComboDef,
  ComboId,
  EnemyInstance,
  EnemyKind,
  GrainOrb,
  HeroId,
  HeroInstance,
  InspectSelection,
  PlacementSelection,
  Projectile,
  StratagemDef,
  TileState
} from '../types';
import { sound } from './audio';
import { applyElementalStatus, ReactionContext } from './elements';
import { VfxPool } from './particles';
import { saveStore } from './storage';

export const STAGE_W = 1280;
export const STAGE_H = 560;
export const ROWS = 5;
export const COLS = 9;
export const GRID_X = 152;
export const GRID_Y = 30;
export const CELL_W = 104;
export const CELL_H = 100;
export const ENEMY_SPAWN_X = GRID_X + COLS * CELL_W + 22;
export const ENEMY_FORTRESS_X = GRID_X + COLS * CELL_W + 4;
export const PLAYER_CITADEL_X = 138;

interface PendingSpawn {
  triggerTime: number;
  row: number;
  kind: EnemyKind;
}

export class GameEngine {
  campaign: CampaignDef = CAMPAIGNS[0];
  tiles: TileState[][] = [];

  grain = 240;
  iron = 100;
  techLevel: 1 | 2 | 3 = 1;
  ownHp = 1000;
  ownMaxHp = 1000;
  enemyFortressHp = 1400;
  enemyFortressMaxHp = 1400;

  comboEnergy = 0;
  timeScale: 1 | 2 = 1;
  paused = false;
  systemPaused = true; // Paused during title screen or system modals (Campaigns/Codex/Settings)
  outcome: 'playing' | 'won' | 'lost' = 'playing';
  lastStars: 0 | 1 | 2 | 3 = 0;
  awaitingStratagem = false;
  stratagemChoices: StratagemDef[] = [];
  pickedStratagems = new Set<string>();

  currentWaveIdx = 0;
  waveElapsed = 0;
  waveClearDelay = 0;
  pendingSpawns: PendingSpawn[] = [];
  totalKills = 0;
  totalReactions = 0;
  totalCombosUsed = 0;

  buildings: BuildingInstance[] = [];
  heroes: HeroInstance[] = [];
  allies: AllyUnit[] = [];
  enemies: EnemyInstance[] = [];
  projectiles: Projectile[] = [];
  orbs: GrainOrb[] = [];
  vfx = new VfxPool();

  heroCooldowns: Partial<Record<HeroId, number>> = {};
  arrowShotCounter = new Map<number, number>();
  caocaoAttackCounter = 0;
  frenzyTimer = 0; // Cao Cao ult army frenzy
  taoyuanInvulnTimer = 0;

  selection: PlacementSelection = null;
  inspect: InspectSelection = null;
  hoverCell: { row: number; col: number } | null = null;
  toastText = '';
  toastTimer = 0;

  private nextUid = 1;
  private elapsedTotal = 0;
  private trickleGrainAccum = 0;
  private trickleIronAccum = 0;

  onModalStateChange?: () => void;
  onActionEvent?: (evt: 'build' | 'hero' | 'stance' | 'combo' | 'tech') => void;

  constructor(campaignId?: string) {
    const camp = CAMPAIGNS.find((c) => c.id === campaignId) ?? CAMPAIGNS[0];
    this.startCampaign(camp, false);
  }

  getElapsedSec(): number {
    return this.elapsedTotal;
  }

  getIncomeRates(): { grainPerSec: number; ironPerSec: number } {
    const econStratMult = this.hasStratagem('grain_harvest') ? 1.35 : 1;
    let grainPerSec = 7.0;
    let ironPerSec = 2.2;
    for (const b of this.buildings) {
      const spd = this.getBuildingSpeedMult(b);
      if (b.defId === 'granary') {
        const yields = [30, 46, 66];
        grainPerSec += (yields[b.level - 1] * econStratMult * spd) / 7.0;
      } else if (b.defId === 'foundry') {
        const yields = [16, 25, 38];
        ironPerSec += (yields[b.level - 1] * econStratMult * spd) / 8.0;
      }
    }
    return {
      grainPerSec: Math.round(grainPerSec * 10) / 10,
      ironPerSec: Math.round(ironPerSec * 10) / 10
    };
  }

  getIncomingLaneWarnings(): number[] {
    const rows = new Set<number>();
    for (const sp of this.pendingSpawns) {
      const rem = sp.triggerTime - this.waveElapsed;
      if (rem >= 0 && rem <= 2.4 && sp.row >= 0 && sp.row < ROWS) {
        rows.add(sp.row);
      }
      if (rem > 2.4) break;
    }
    return Array.from(rows);
  }

  getRemainingWaveEnemies(): number {
    return this.pendingSpawns.length + this.enemies.length;
  }

  private haptic(ms: number): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore unsupported environments
    }
  }

  setAllHeroesStance(stance: 'guard' | 'assault'): number {
    let changed = 0;
    for (const h of this.heroes) {
      if (h.stance !== stance) {
        h.stance = stance;
        changed++;
        this.vfx.burst(h.x, h.y, stance === 'guard' ? '#6cc4ff' : '#ff6b6b', 6, 65, 2.8);
      }
    }
    if (changed > 0) {
      const msg = stance === 'assault' ? '⚔ 全军突击！向敌营压进！' : '🛡 全军固守！稳筑铁壁防线！';
      this.showToast(msg, 2.0);
      sound.playDrum();
      this.haptic(18);
      this.onActionEvent?.('stance');
    } else if (this.heroes.length === 0) {
      this.showToast('场上暂无名将，请先派遣三国名将！');
    } else {
      this.showToast(stance === 'assault' ? '全军已处于【突击】姿态' : '全军已处于【固守】姿态');
    }
    return changed;
  }

  toggleHeroStanceAtPoint(x: number, y: number): boolean {
    for (const h of this.heroes) {
      if (Math.hypot(h.x - x, h.y - y) <= 42) {
        this.inspect = { kind: 'hero', uid: h.uid };
        this.selection = null;
        return this.toggleHeroStance(h.uid);
      }
    }
    return false;
  }

  startCampaign(camp: CampaignDef, playIntroSound = true): void {
    this.campaign = camp;
    saveStore.setLastCampaign(camp.id);
    this.grain = camp.startGrain;
    this.iron = camp.startIron;
    this.techLevel = camp.unlockAllTech ? 3 : 1;
    this.ownMaxHp = camp.unlockAllTech ? 1300 : 1000;
    this.ownHp = this.ownMaxHp;
    this.enemyFortressMaxHp = camp.enemyFortressHp;
    this.enemyFortressHp = camp.enemyFortressHp;

    this.comboEnergy = camp.unlockAllTech ? 65 : 20;
    this.outcome = 'playing';
    this.lastStars = 0;
    this.paused = false;
    this.awaitingStratagem = false;
    this.stratagemChoices = [];
    this.pickedStratagems.clear();
    sound.setBossIntensity(false);

    this.currentWaveIdx = 0;
    this.waveElapsed = 0;
    this.waveClearDelay = 0;
    this.pendingSpawns = [];
    this.totalKills = 0;
    this.totalReactions = 0;
    this.totalCombosUsed = 0;

    this.buildings = [];
    this.heroes = [];
    this.allies = [];
    this.enemies = [];
    this.projectiles = [];
    this.orbs = [];
    this.vfx.clear();
    this.heroCooldowns = {};
    this.arrowShotCounter.clear();
    this.caocaoAttackCounter = 0;
    this.frenzyTimer = 0;
    this.taoyuanInvulnTimer = 0;
    this.selection = null;
    this.inspect = null;
    this.elapsedTotal = 0;

    this.tiles = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => ({
        row: r,
        col: c,
        terrain: camp.terrainPreset[r]?.[c] ?? 'plain',
        burningTimer: 0,
        burnTickAccum: 0,
        occupantKind: 'none',
        occupantId: null
      }))
    );

    this.setupWave(0);
    this.showToast(`${camp.name} — 开始布阵！`);
    if (playIntroSound) sound.playDrum();
    this.onModalStateChange?.();
  }

  cellCenter(row: number, col: number): { x: number; y: number } {
    return {
      x: GRID_X + col * CELL_W + CELL_W / 2,
      y: GRID_Y + row * CELL_H + CELL_H / 2
    };
  }

  worldToCell(x: number, y: number): { row: number; col: number } | null {
    const col = Math.floor((x - GRID_X) / CELL_W);
    const row = Math.floor((y - GRID_Y) / CELL_H);
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return null;
    return { row, col };
  }

  showToast(msg: string, duration = 2.6): void {
    this.toastText = msg;
    this.toastTimer = duration;
  }

  private setupWave(idx: number): void {
    this.currentWaveIdx = idx;
    this.waveElapsed = 0;
    this.pendingSpawns = [];
    const wave = this.campaign.waves[idx];
    if (!wave) return;

    for (const sp of wave.spawns) {
      for (let i = 0; i < sp.count; i++) {
        this.pendingSpawns.push({
          triggerTime: sp.delay + i * sp.spacing,
          row: sp.row,
          kind: sp.kind
        });
      }
    }
    this.pendingSpawns.sort((a, b) => a.triggerTime - b.triggerTime);

    if (wave.bossAnnouncement) {
      this.vfx.showBanner('强敌来袭', wave.bossAnnouncement, '#ff595e', 2.4);
      sound.playDrum();
    } else if (idx > 0) {
      this.vfx.showBanner(wave.name, '整备阵线，迎战敌军！', '#ffd166', 1.6);
      sound.playDrum();
    }
  }

  hasStratagem(id: string): boolean {
    return this.pickedStratagems.has(id);
  }

  getActiveCombos(): Array<{ def: ComboDef; activeCount: number; fullReady: boolean }> {
    const onField = new Set(this.heroes.map((h) => h.defId));
    return COMBO_DEFS.map((def) => {
      const activeCount = def.heroes.filter((id) => onField.has(id)).length;
      const fullReady = activeCount === def.heroes.length;
      return { def, activeCount, fullReady };
    });
  }

  isComboPassiveActive(id: ComboId): boolean {
    const c = this.getActiveCombos().find((x) => x.def.id === id);
    return Boolean(c && c.activeCount >= c.def.minCountForMinor);
  }

  isComboFullActive(id: ComboId): boolean {
    const c = this.getActiveCombos().find((x) => x.def.id === id);
    return Boolean(c && c.fullReady);
  }

  getTechUpgradeCost(): { next: 2 | 3; grain: number; iron: number } | null {
    if (this.techLevel === 1) return { next: 2, grain: 120, iron: 60 };
    if (this.techLevel === 2) return { next: 3, grain: 220, iron: 120 };
    return null;
  }

  upgradeTech(): boolean {
    const cost = this.getTechUpgradeCost();
    if (!cost) return false;
    if (this.grain < cost.grain || this.iron < cost.iron) {
      this.showToast('资源不足，无法升级主营科技！');
      return false;
    }
    this.grain -= cost.grain;
    this.iron -= cost.iron;
    this.techLevel = cost.next;
    this.ownMaxHp += 300;
    this.ownHp = Math.min(this.ownMaxHp, this.ownHp + 300);
    sound.playCombo();
    this.vfx.showBanner(`主营升至 T${this.techLevel}`, '解锁高阶建筑与名将，主城耐久+300！', '#ffd166', 1.8);
    this.onActionEvent?.('tech');
    return true;
  }

  canPlaceHero(id: HeroId): { ok: boolean; reason?: string } {
    const def = HERO_DEFS[id];
    if (!this.campaign.availableHeroes.includes(id)) {
      return { ok: false, reason: '本关未解锁' };
    }
    if (this.techLevel < def.tier) {
      return { ok: false, reason: `需主营T${def.tier}` };
    }
    if (this.heroes.some((h) => h.defId === id)) {
      return { ok: false, reason: '场上已存在(唯一)' };
    }
    const cd = this.heroCooldowns[id] ?? 0;
    if (cd > 0.05) {
      return { ok: false, reason: `整备中 ${Math.ceil(cd)}s` };
    }
    if (this.grain < def.grainCost || this.iron < def.ironCost) {
      return { ok: false, reason: '资源不足' };
    }
    return { ok: true };
  }

  canPlaceBuilding(id: BuildingId): { ok: boolean; reason?: string } {
    const def = BUILDING_DEFS[id];
    if (this.techLevel < def.tier) {
      return { ok: false, reason: `需主营T${def.tier}` };
    }
    if (this.grain < def.grainCost || this.iron < def.ironCost) {
      return { ok: false, reason: '资源不足' };
    }
    return { ok: true };
  }

  placeOnTile(row: number, col: number): boolean {
    const tile = this.tiles[row]?.[col];
    if (!tile || !this.selection) return false;
    if (tile.occupantKind !== 'none') {
      this.showToast('该格子已有单位或建筑！');
      return false;
    }

    const pos = this.cellCenter(row, col);

    if (this.selection.kind === 'building') {
      const def = BUILDING_DEFS[this.selection.id];
      const check = this.canPlaceBuilding(def.id);
      if (!check.ok) {
        this.showToast(check.reason ?? '无法建造');
        return false;
      }
      this.grain -= def.grainCost;
      this.iron -= def.ironCost;
      const hpBonus = this.hasStratagem('fortress_repair') ? 1.2 : 1;
      const maxHp = Math.round(def.maxHp[0] * hpBonus);
      const b: BuildingInstance = {
        uid: this.nextUid++,
        defId: def.id,
        row,
        col,
        x: pos.x,
        y: pos.y,
        level: 1,
        hp: maxHp,
        maxHp,
        actionTimer: def.id === 'granary' ? 4.5 : def.id === 'foundry' ? 5.0 : def.id === 'barracks' ? 2.5 : 0.4,
        hitFlash: 0,
        totalSpentGrain: def.grainCost,
        totalSpentIron: def.ironCost
      };
      this.buildings.push(b);
      tile.occupantKind = 'building';
      tile.occupantId = b.uid;
      this.inspect = { kind: 'building', uid: b.uid };
      this.vfx.burst(pos.x, pos.y, def.color, 10, 75, 4);
      sound.playBuild();
      this.selection = null;
      this.onActionEvent?.('build');
      return true;
    } else {
      const def = HERO_DEFS[this.selection.id];
      const check = this.canPlaceHero(def.id);
      if (!check.ok) {
        this.showToast(check.reason ?? '无法派遣');
        return false;
      }
      this.grain -= def.grainCost;
      this.iron -= def.ironCost;
      const highlandBonus = tile.terrain === 'highland' ? 1.15 : 1;
      const maxHp = Math.round(def.maxHp * (this.isTaoyuanHpBuff(def.id) ? 1.25 : 1));
      const h: HeroInstance = {
        uid: this.nextUid++,
        defId: def.id,
        row,
        col,
        homeRow: row,
        homeCol: col,
        x: pos.x,
        y: pos.y,
        hp: maxHp,
        maxHp,
        atk: Math.round(def.atk * highlandBonus),
        rage: 35,
        stance: 'guard',
        autoSkill: false,
        attackTimer: 0.25,
        healTimer: 1.2,
        skillAnimTimer: 0,
        invulnTimer: 0.5,
        dashTimer: 0,
        hitFlash: 0,
        totalSpentGrain: def.grainCost,
        totalSpentIron: def.ironCost,
        facing: 1
      };
      this.heroes.push(h);
      tile.occupantKind = 'hero';
      tile.occupantId = h.uid;
      this.inspect = { kind: 'hero', uid: h.uid };
      this.vfx.burst(pos.x, pos.y, def.accentColor, 14, 95, 4.5);
      this.vfx.addText(pos.x, pos.y - 34, `${def.name} 登场！`, def.accentColor, 15);
      sound.playBuild();
      this.selection = null;
      this.recheckHeroMaxHpBonuses();
      this.onActionEvent?.('hero');
      return true;
    }
  }

  private isTaoyuanHpBuff(id: HeroId): boolean {
    if (id !== 'liubei' && id !== 'guanyu' && id !== 'zhangfei') return false;
    return this.isComboPassiveActive('taoyuan');
  }

  private recheckHeroMaxHpBonuses(): void {
    const tyFull = this.isComboFullActive('taoyuan');
    const tyMinor = this.isComboPassiveActive('taoyuan');
    for (const h of this.heroes) {
      const base = HERO_DEFS[h.defId].maxHp;
      let mult = 1;
      if ((h.defId === 'liubei' || h.defId === 'guanyu' || h.defId === 'zhangfei') && tyMinor) {
        mult = tyFull ? 1.25 : 1.15;
      }
      const targetMax = Math.round(base * mult);
      if (targetMax !== h.maxHp) {
        const diff = targetMax - h.maxHp;
        h.maxHp = targetMax;
        if (diff > 0) h.hp = Math.min(h.maxHp, h.hp + diff);
        else h.hp = Math.min(h.maxHp, h.hp);
      }
    }
  }

  handleCanvasClick(x: number, y: number): boolean {
    // 1. Check Grain Orbs first (sweeps nearby orbs within 105px for juicy multi-collect!)
    let sweptAny = false;
    for (const orb of this.orbs) {
      if (!orb.flying && !orb.collected && Math.hypot(orb.x - x, orb.y - y) <= 34) {
        sweptAny = true;
        break;
      }
    }
    if (sweptAny) {
      let totalBonus = 0;
      for (const orb of this.orbs) {
        if (!orb.flying && !orb.collected && Math.hypot(orb.x - x, orb.y - y) <= 105) {
          orb.flying = true;
          const bonusAmt = Math.round(orb.amount * 1.2);
          this.grain += bonusAmt;
          totalBonus += bonusAmt;
          this.vfx.burst(orb.x, orb.y, '#ffe066', 7, 65, 3);
        }
      }
      this.vfx.addText(x, y - 12, `+${totalBonus} 粮草`, '#ffe066', 14);
      sound.playGrain();
      this.haptic(10);
      return true;
    }

    const cell = this.worldToCell(x, y);
    if (!cell) {
      this.selection = null;
      return false;
    }

    // 2. If placement tool is selected, try to place on empty cell
    if (this.selection) {
      const tile = this.tiles[cell.row][cell.col];
      if (tile.occupantKind === 'none') {
        return this.placeOnTile(cell.row, cell.col);
      }
    }

    // 3. Otherwise inspect existing hero/building (either on tile or near moving hero)
    for (const h of this.heroes) {
      if (Math.hypot(h.x - x, h.y - y) <= 36) {
        this.inspect = { kind: 'hero', uid: h.uid };
        this.selection = null;
        sound.playClick();
        return true;
      }
    }

    const tile = this.tiles[cell.row][cell.col];
    if (tile.occupantKind === 'building' && tile.occupantId !== null) {
      this.inspect = { kind: 'building', uid: tile.occupantId };
      this.selection = null;
      sound.playClick();
      return true;
    }
    if (tile.occupantKind === 'hero' && tile.occupantId !== null) {
      this.inspect = { kind: 'hero', uid: tile.occupantId };
      this.selection = null;
      sound.playClick();
      return true;
    }

    this.inspect = null;
    return false;
  }

  upgradeBuilding(uid: number): boolean {
    const b = this.buildings.find((x) => x.uid === uid);
    if (!b || b.level >= 3) return false;
    const def = BUILDING_DEFS[b.defId];
    const nextLv = (b.level + 1) as 2 | 3;
    if (this.techLevel < nextLv) {
      this.showToast(`需先将主营升至 T${nextLv} 才能继续升级建筑！`);
      return false;
    }
    const gCost = def.upgradeGrain[b.level - 1];
    const iCost = def.upgradeIron[b.level - 1];
    if (this.grain < gCost || this.iron < iCost) {
      this.showToast('资源不足，无法升级！');
      return false;
    }
    this.grain -= gCost;
    this.iron -= iCost;
    b.totalSpentGrain += gCost;
    b.totalSpentIron += iCost;
    b.level = nextLv;
    const hpBonus = this.hasStratagem('fortress_repair') ? 1.2 : 1;
    const newMax = Math.round(def.maxHp[b.level - 1] * hpBonus);
    const delta = newMax - b.maxHp;
    b.maxHp = newMax;
    b.hp = Math.min(b.maxHp, b.hp + Math.max(80, delta));
    this.vfx.burst(b.x, b.y, '#ffd166', 12, 90, 4);
    this.vfx.addText(b.x, b.y - 30, `升至 ${b.level} 级！`, '#ffd166', 15);
    sound.playBuild();
    return true;
  }

  repairBuilding(uid: number): boolean {
    const b = this.buildings.find((x) => x.uid === uid);
    if (!b || b.hp >= b.maxHp) return false;
    const missing = b.maxHp - b.hp;
    const cost = Math.max(10, Math.round(missing * 0.08));
    if (this.grain < cost) {
      this.showToast(`修理需要 ${cost} 粮草！`);
      return false;
    }
    this.grain -= cost;
    b.hp = b.maxHp;
    this.vfx.burst(b.x, b.y, '#64df85', 8, 70, 3.5);
    this.vfx.addText(b.x, b.y - 28, '已修缮', '#64df85', 14);
    sound.playBuild();
    return true;
  }

  sellBuilding(uid: number): boolean {
    const idx = this.buildings.findIndex((x) => x.uid === uid);
    if (idx === -1) return false;
    const b = this.buildings[idx];
    const refundG = Math.round(b.totalSpentGrain * 0.7);
    const refundI = Math.round(b.totalSpentIron * 0.7);
    this.grain += refundG;
    this.iron += refundI;
    const tile = this.tiles[b.row]?.[b.col];
    if (tile) {
      tile.occupantKind = 'none';
      tile.occupantId = null;
    }
    this.buildings.splice(idx, 1);
    if (this.inspect?.kind === 'building' && this.inspect.uid === uid) {
      this.inspect = null;
    }
    this.vfx.addText(b.x, b.y - 24, `变卖 +${refundG}粮/+${refundI}铁`, '#ffd166', 13);
    sound.playGrain();
    return true;
  }

  toggleHeroStance(uid: number): boolean {
    const h = this.heroes.find((x) => x.uid === uid);
    if (!h) return false;
    h.stance = h.stance === 'guard' ? 'assault' : 'guard';
    const label = h.stance === 'guard' ? '【固守】' : '【突击】';
    this.vfx.addText(h.x, h.y - 34, label, h.stance === 'guard' ? '#6cc4ff' : '#ff6b6b', 14);
    this.vfx.burst(h.x, h.y, h.stance === 'guard' ? '#6cc4ff' : '#ff6b6b', 8, 70, 3);
    sound.playClick();
    this.haptic(12);
    this.onActionEvent?.('stance');
    return true;
  }

  toggleHeroAutoSkill(uid: number): boolean {
    const h = this.heroes.find((x) => x.uid === uid);
    if (!h) return false;
    h.autoSkill = !h.autoSkill;
    sound.playClick();
    return true;
  }

  retreatHero(uid: number): boolean {
    const idx = this.heroes.findIndex((x) => x.uid === uid);
    if (idx === -1) return false;
    const h = this.heroes[idx];
    const def = HERO_DEFS[h.defId];
    const refG = Math.round(h.totalSpentGrain * 0.5);
    const refI = Math.round(h.totalSpentIron * 0.5);
    this.grain += refG;
    this.iron += refI;
    this.heroCooldowns[h.defId] = 8;
    const tile = this.tiles[h.homeRow]?.[h.homeCol];
    if (tile) {
      tile.occupantKind = 'none';
      tile.occupantId = null;
    }
    this.heroes.splice(idx, 1);
    if (this.inspect?.kind === 'hero' && this.inspect.uid === uid) {
      this.inspect = null;
    }
    this.vfx.addText(h.x, h.y - 28, `${def.name}撤退 +${refG}粮/+${refI}铁`, '#ffd166', 13);
    sound.playClick();
    this.recheckHeroMaxHpBonuses();
    return true;
  }

  triggerHeroSkill(uid: number): boolean {
    const h = this.heroes.find((x) => x.uid === uid);
    if (!h || h.rage < 100) return false;
    h.rage = 0;
    h.skillAnimTimer = 0.6;
    const def = HERO_DEFS[h.defId];
    const skillMult = this.hasStratagem('hero_rage') ? 1.25 : 1;
    this.gainComboEnergy(14);
    this.vfx.addText(h.x, h.y - 42, `${def.name}·${def.skillName}!`, def.accentColor, 16);
    this.vfx.addWave(h.x, h.y, 120, def.accentColor, 0.4);

    switch (h.defId) {
      case 'liubei': {
        sound.playGrain();
        this.healArea(h.x, h.y, 155, Math.round(240 * skillMult));
        this.spawnAllyUnit('elite', h.row, h.x + 25);
        this.spawnAllyUnit('elite', Math.min(ROWS - 1, h.row + 1), h.x + 15);
        break;
      }
      case 'guanyu': {
        sound.playWater();
        this.vfx.triggerShake(4, 0.2);
        this.projectiles.push({
          uid: this.nextUid++,
          fromEnemy: false,
          kind: 'water_wave',
          row: h.row,
          x: h.x + 18,
          y: h.y,
          vx: 380,
          vy: 0,
          dmg: Math.round(170 * skillMult),
          splashRadius: 65,
          pierce: 99,
          hitIds: new Set(),
          applyStatus: 'water',
          siegeMult: 1.15,
          life: 1.0,
          color: '#3ec9ff'
        });
        // Also apply armorBreak along 3 tiles in front
        for (const e of this.enemies) {
          if (e.row === h.row && e.x >= h.x - 30 && e.x <= h.x + 330) {
            e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 6);
          }
        }
        break;
      }
      case 'zhangfei': {
        sound.playDrum();
        this.vfx.triggerShake(7, 0.3);
        for (const e of this.enemies) {
          if (Math.abs(e.row - h.row) <= 1 && e.x >= h.x - 60 && e.x <= h.x + 360) {
            e.x = Math.min(1085, e.x + (e.isBoss ? 36 : 90));
            e.stunTimer = Math.max(e.stunTimer, 1.8);
            this.damageEnemy(e, Math.round(115 * skillMult), true);
            this.applyStatus(e, 'lightning', 6);
          }
        }
        break;
      }
      case 'zhugeliang': {
        sound.playWater();
        this.vfx.showBanner('七星借东风', '东风席卷全阵，引爆风系连携！', '#88e0ff', 1.4);
        this.vfx.triggerShake(4, 0.25);
        for (const e of this.enemies) {
          e.x = Math.min(1085, e.x + (e.isBoss ? 35 : 85));
          this.damageEnemy(e, Math.round(90 * skillMult), true);
          this.applyStatus(e, 'wind', 6.5);
        }
        break;
      }
      case 'zhouyu': {
        sound.playFire();
        this.vfx.triggerShake(5, 0.25);
        this.projectiles.push({
          uid: this.nextUid++,
          fromEnemy: false,
          kind: 'fireboat',
          row: h.row,
          x: h.x + 20,
          y: h.y,
          vx: 360,
          vy: 0,
          dmg: Math.round(190 * skillMult),
          splashRadius: 72,
          pierce: 99,
          hitIds: new Set(),
          applyStatus: 'fire',
          siegeMult: 1.5,
          life: 3.0,
          color: '#ff6622'
        });
        break;
      }
      case 'zhaoyun': {
        sound.playSlash();
        h.invulnTimer = 2.0;
        h.dashTimer = 1.4;
        this.vfx.triggerShake(5, 0.22);
        for (const e of this.enemies) {
          if (e.row === h.row && e.x >= h.x - 40) {
            e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 6);
            this.damageEnemy(e, Math.round(230 * skillMult), true, '七进七出!', '#79d8ff');
          }
        }
        this.damageEnemyFortress(Math.round(110 * skillMult));
        break;
      }
      case 'caocao': {
        sound.playCombo();
        this.frenzyTimer = 6.0;
        this.vfx.showBanner('挟天子令诸侯', '全军狂热6秒，三路精兵齐出！', '#ffd452', 1.5);
        const rows = [Math.max(0, h.row - 1), h.row, Math.min(ROWS - 1, h.row + 1)];
        for (const r of rows) {
          this.spawnAllyUnit('elite', r, h.x + 25);
        }
        break;
      }
      case 'guojia': {
        sound.playLightning();
        this.vfx.triggerShake(5, 0.25);
        const cx = Math.min(980, h.x + 260);
        const cy = h.y;
        this.vfx.addWave(cx, cy, 190, '#7cf5e6', 0.45);
        for (const e of this.enemies) {
          if (Math.hypot(e.x - cx, e.y - cy) <= 210) {
            this.damageEnemy(e, Math.round(125 * skillMult), true);
            this.applyStatus(e, 'water', 6);
            this.applyStatus(e, 'lightning', 6);
          }
        }
        break;
      }
    }
    return true;
  }

  triggerComboUltimate(comboId: ComboId): boolean {
    if (this.comboEnergy < 100) {
      this.showToast('合体战意尚未攒满 100%！');
      return false;
    }
    if (!this.isComboFullActive(comboId)) {
      this.showToast('组合武将未全部上阵！');
      return false;
    }

    this.comboEnergy = 0;
    this.totalCombosUsed++;
    sound.playCombo();
    this.haptic(35);
    this.vfx.triggerShake(9, 0.45);
    const techBonus = this.techLevel === 3 ? 1.25 : 1;
    const stratBonus = this.hasStratagem('combo_charge') ? 1.25 : 1;
    const mult = techBonus * stratBonus;

    const def = COMBO_DEFS.find((c) => c.id === comboId)!;
    this.vfx.triggerFlash(def.color, 0.32);
    this.vfx.showBanner(`合体技 · ${def.ultName}`, def.ultDesc, def.color, 2.3);
    this.onActionEvent?.('combo');

    switch (comboId) {
      case 'taoyuan': {
        this.taoyuanInvulnTimer = 3.2;
        this.healArea(STAGE_W / 2, STAGE_H / 2, 999, Math.round(300 * mult));
        for (const e of this.enemies) {
          e.stunTimer = Math.max(e.stunTimer, 2.2);
          e.x = Math.min(1085, e.x + 55);
          this.damageEnemy(e, Math.round(240 * mult), true, '桃园破千军!', '#ffd166');
        }
        for (const r of [1, 2, 3]) {
          this.spawnAllyUnit('elite', r, GRID_X + 180);
        }
        break;
      }
      case 'chibi': {
        for (const e of this.enemies) {
          e.x = Math.min(1085, e.x + (e.isBoss ? 40 : 80));
          this.applyStatus(e, 'wind', 7);
        }
        for (const r of [1, 2, 3]) {
          const cy = GRID_Y + r * CELL_H + CELL_H / 2;
          this.projectiles.push({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: 'fireboat',
            row: r,
            x: GRID_X + 40,
            y: cy,
            vx: 410,
            vy: 0,
            dmg: Math.round(260 * mult),
            splashRadius: 85,
            pierce: 99,
            hitIds: new Set(),
            applyStatus: 'fire',
            siegeMult: 1.6,
            life: 3.0,
            color: '#ff551a'
          });
        }
        break;
      }
      case 'shuiyan': {
        for (const e of this.enemies) {
          e.x = Math.min(1085, e.x + (e.isBoss ? 65 : 160));
          this.damageEnemy(e, Math.round(160 * mult), true);
          this.applyStatus(e, 'water', 7);
        }
        // Delayed chain lightning effect immediately on top targets
        for (const e of this.enemies.slice(0, 6)) {
          this.applyStatus(e, 'lightning', 5);
        }
        break;
      }
      case 'longdan': {
        for (const e of this.enemies) {
          e.statuses.armorBreak = Math.max(e.statuses.armorBreak, 8);
          if (e.row >= 1 && e.row <= 3) {
            this.damageEnemy(e, Math.round(280 * mult), true, '龙胆破阵!', '#79d8ff');
          }
        }
        for (const r of [1, 2, 3]) {
          const cy = GRID_Y + r * CELL_H + CELL_H / 2;
          this.vfx.addLightning(GRID_X + 80, cy, ENEMY_FORTRESS_X, cy, '#9ce8ff');
          this.vfx.burst(ENEMY_FORTRESS_X - 10, cy, '#9ce8ff', 14, 150, 4);
        }
        this.damageEnemyFortress(Math.round(320 * mult));
        break;
      }
      case 'weiwu': {
        for (let r = 0; r < ROWS; r++) {
          this.spawnAllyUnit('cavalry', r, GRID_X + 70);
          const cy = GRID_Y + r * CELL_H + CELL_H / 2;
          this.vfx.addWave(GRID_X + 520, cy, 110, '#c77dff', 0.5);
        }
        for (const e of this.enemies) {
          this.damageEnemy(e, Math.round(210 * mult), true, '虎豹奔雷!', '#c77dff');
          this.applyStatus(e, 'lightning', 5);
        }
        this.damageEnemyFortress(Math.round(220 * mult));
        break;
      }
    }
    return true;
  }

  pickStratagem(id: string): void {
    if (!this.awaitingStratagem) return;
    this.pickedStratagems.add(id);
    this.awaitingStratagem = false;
    this.stratagemChoices = [];

    if (id === 'grain_harvest') {
      this.grain += 110;
      this.iron += 45;
    } else if (id === 'fortress_repair') {
      this.ownMaxHp += 200;
      this.ownHp = Math.min(this.ownMaxHp, this.ownHp + 350);
      for (const b of this.buildings) {
        b.maxHp = Math.round(b.maxHp * 1.2);
        b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.5));
      }
    }

    const s = STRATAGEM_POOL.find((x) => x.id === id);
    if (s) {
      this.showToast(`已采纳奇谋【${s.name}】！`);
    }
    sound.playCombo();
    this.setupWave(this.currentWaveIdx + 1);
    this.onModalStateChange?.();
  }

  private gainComboEnergy(amount: number): void {
    const mult = this.hasStratagem('combo_charge') ? 1.4 : 1;
    this.comboEnergy = Math.min(100, this.comboEnergy + amount * mult);
  }

  private healArea(cx: number, cy: number, radius: number, amount: number): void {
    for (const h of this.heroes) {
      if (Math.hypot(h.x - cx, h.y - cy) <= radius) {
        h.hp = Math.min(h.maxHp, h.hp + amount);
        this.vfx.addText(h.x, h.y - 24, `+${amount}`, '#64df85', 13);
      }
    }
    for (const b of this.buildings) {
      if (Math.hypot(b.x - cx, b.y - cy) <= radius) {
        b.hp = Math.min(b.maxHp, b.hp + amount);
      }
    }
    for (const a of this.allies) {
      if (Math.hypot(a.x - cx, a.y - cy) <= radius) {
        a.hp = Math.min(a.maxHp, a.hp + amount);
      }
    }
  }

  private createReactionContext(): ReactionContext {
    const guojiaOnField = this.heroes.some((h) => h.defId === 'guojia');
    return {
      enemies: this.enemies,
      tiles: this.tiles,
      vfx: this.vfx,
      reactionDamageMult: guojiaOnField ? 1.35 : 1,
      wildfireBonusMult:
        (this.isComboPassiveActive('chibi') ? 1.5 : 1) * (this.hasStratagem('wildfire_amp') ? 1.4 : 1),
      electroExtraBounces: this.hasStratagem('electro_bounce') ? 2 : 0,
      electroExtraStun: this.hasStratagem('electro_bounce') ? 0.5 : 0,
      steamBonusMult: this.hasStratagem('steam_pierce') ? 1.45 : 1,
      chibiBonusActive: this.isComboPassiveActive('chibi'),
      shuiyanBonusActive: this.isComboPassiveActive('shuiyan'),
      onDamageEnemy: (e, dmg, ignoreArmor, label, color) =>
        this.damageEnemy(e, dmg, ignoreArmor, label, color),
      onGainComboEnergy: (amt) => {
        this.totalReactions++;
        this.gainComboEnergy(amt);
      },
      onIgniteTile: (r, c, dur) => {
        const t = this.tiles[r]?.[c];
        if (t && t.terrain === 'grass_oil') {
          t.burningTimer = Math.max(t.burningTimer, dur);
        }
      },
      worldToCell: (x, y) => this.worldToCell(x, y)
    };
  }

  private applyStatus(enemy: EnemyInstance, status: 'wind' | 'fire' | 'water' | 'lightning' | 'armorBreak', dur = 5.5): void {
    applyElementalStatus(enemy, status, this.createReactionContext(), dur);
  }

  private damageEnemy(
    enemy: EnemyInstance,
    rawDmg: number,
    ignoreArmor = false,
    label?: string,
    color = '#fff'
  ): void {
    if (enemy.hp <= 0) return;
    let dmg = rawDmg;
    if (enemy.statuses.armorBreak > 0 && !ignoreArmor) {
      const breakMult = this.hasStratagem('steam_pierce') ? 1.5 : 1.35;
      dmg *= breakMult;
    }
    const finalDmg = Math.max(1, Math.round(dmg));
    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.14;
    this.vfx.addText(enemy.x, enemy.y - 20, label ?? `-${finalDmg}`, color, label ? 14 : 12);

    if (enemy.hp <= 0) {
      this.onEnemyKilled(enemy);
    }
  }

  private onEnemyKilled(enemy: EnemyInstance): void {
    this.totalKills++;
    this.grain += enemy.grainReward;
    this.iron += enemy.ironReward;
    this.gainComboEnergy(enemy.isBoss ? 25 : 4);
    this.vfx.burst(enemy.x, enemy.y, enemy.isBoss ? '#ffd166' : '#ff6b6b', enemy.isBoss ? 26 : 10, 130, 4);
    if (enemy.isBoss) {
      sound.playExplosion();
      this.vfx.addText(enemy.x, enemy.y - 36, `击破 ${enemy.name}！+${enemy.grainReward}粮/+${enemy.ironReward}铁`, '#ffd166', 16);
    }
  }

  private damageEnemyFortress(rawDmg: number): void {
    if (this.outcome !== 'playing') return;
    const dmg = Math.max(1, Math.round(rawDmg));
    this.enemyFortressHp = Math.max(0, this.enemyFortressHp - dmg);
    this.vfx.addText(ENEMY_FORTRESS_X + 34, STAGE_H / 2 - 40 + (Math.random() - 0.5) * 80, `-${dmg}`, '#ff944d', 14);
    this.vfx.burst(ENEMY_FORTRESS_X + 18, STAGE_H / 2 + (Math.random() - 0.5) * 140, '#ff8833', 6, 80, 3.5);
    if (this.enemyFortressHp <= 0) {
      this.winGame('敌方大营已被攻破！');
    }
  }

  private winGame(reason: string): void {
    if (this.outcome !== 'playing') return;
    this.outcome = 'won';
    const hpRatio = this.ownHp / Math.max(1, this.ownMaxHp);
    const stars: 1 | 2 | 3 = hpRatio >= 0.8 ? 3 : hpRatio >= 0.45 ? 2 : 1;
    this.lastStars = stars;
    saveStore.recordVictory(
      this.campaign.id,
      stars,
      this.elapsedTotal,
      this.totalKills,
      this.totalReactions,
      this.totalCombosUsed
    );
    sound.setBossIntensity(false);
    this.vfx.triggerFlash('#ffd166', 0.35);
    this.vfx.showBanner('大获全胜', reason, '#ffd166', 3.0);
    sound.playVictory();
    this.onModalStateChange?.();
  }

  private loseGame(): void {
    if (this.outcome !== 'playing') return;
    this.outcome = 'lost';
    this.lastStars = 0;
    saveStore.recordDefeatStats(this.totalKills, this.totalReactions, this.totalCombosUsed);
    sound.setBossIntensity(false);
    this.vfx.showBanner('主城失守', '整顿军备，择阵再战！', '#ff595e', 3.0);
    sound.playDefeat();
    this.onModalStateChange?.();
  }

  private spawnAllyUnit(kind: 'footman' | 'elite' | 'cavalry', row: number, x: number): void {
    const cy = GRID_Y + row * CELL_H + CELL_H / 2;
    const stratMult = this.hasStratagem('double_barracks') ? 1.2 : 1;
    const cfg =
      kind === 'cavalry'
        ? { hp: 310, atk: 34, speed: 92, interval: 0.85, color: '#a84cff' }
        : kind === 'elite'
        ? { hp: 230, atk: 24, speed: 62, interval: 0.9, color: '#3bc47d' }
        : { hp: 150, atk: 16, speed: 54, interval: 0.95, color: '#5fa8d3' };

    this.allies.push({
      uid: this.nextUid++,
      kind,
      row,
      x,
      y: cy + (Math.random() - 0.5) * 14,
      hp: Math.round(cfg.hp * stratMult),
      maxHp: Math.round(cfg.hp * stratMult),
      atk: Math.round(cfg.atk * stratMult),
      speed: cfg.speed,
      attackTimer: 0.2,
      attackInterval: cfg.interval,
      hitFlash: 0,
      color: cfg.color
    });
  }

  private spawnEnemy(kind: EnemyKind, row: number): void {
    const r = row >= 0 && row < ROWS ? row : Math.floor(Math.random() * ROWS);
    const cy = GRID_Y + r * CELL_H + CELL_H / 2;
    const waveScale = 1 + this.currentWaveIdx * 0.16;

    const specs: Record<
      EnemyKind,
      { name: string; isBoss: boolean; hp: number; atk: number; speed: number; range: number; interval: number; grain: number; iron: number; fortDmg: number }
    > = {
      infantry: { name: '曹军步卒', isBoss: false, hp: 175, atk: 18, speed: 34, range: 36, interval: 1.05, grain: 14, iron: 5, fortDmg: 75 },
      archer: { name: '连弩弓手', isBoss: false, hp: 125, atk: 15, speed: 30, range: 230, interval: 1.45, grain: 16, iron: 7, fortDmg: 65 },
      cavalry: { name: '虎豹轻骑', isBoss: false, hp: 250, atk: 26, speed: 64, range: 40, interval: 0.95, grain: 22, iron: 9, fortDmg: 105 },
      ram: { name: '重装冲车', isBoss: false, hp: 620, atk: 44, speed: 20, range: 44, interval: 1.5, grain: 35, iron: 16, fortDmg: 180 },
      boss_huaxiong: { name: '猛将华雄', isBoss: true, hp: 1450, atk: 48, speed: 25, range: 48, interval: 1.15, grain: 120, iron: 55, fortDmg: 320 },
      boss_xiahoudun: { name: '独眼夏侯惇', isBoss: true, hp: 1850, atk: 54, speed: 27, range: 52, interval: 1.1, grain: 140, iron: 65, fortDmg: 350 },
      boss_caoren: { name: '八门曹仁', isBoss: true, hp: 2350, atk: 58, speed: 23, range: 52, interval: 1.15, grain: 160, iron: 80, fortDmg: 400 },
      boss_caocao_ship: { name: '楼船曹操', isBoss: true, hp: 3100, atk: 65, speed: 21, range: 175, interval: 1.25, grain: 220, iron: 100, fortDmg: 500 }
    };

    const sp = specs[kind];
    const hp = Math.round(sp.hp * (sp.isBoss ? 1 : waveScale));
    this.enemies.push({
      uid: this.nextUid++,
      kind,
      name: sp.name,
      isBoss: sp.isBoss,
      row: r,
      x: ENEMY_SPAWN_X,
      y: cy + (sp.isBoss ? 0 : (Math.random() - 0.5) * 10),
      hp,
      maxHp: hp,
      atk: Math.round(sp.atk * (sp.isBoss ? 1 : 1 + this.currentWaveIdx * 0.1)),
      speed: sp.speed,
      rangePx: sp.range,
      attackTimer: 0.4,
      attackInterval: sp.interval,
      statuses: { wind: 0, fire: 0, water: 0, lightning: 0, armorBreak: 0 },
      stunTimer: 0,
      hitFlash: 0,
      grainReward: sp.grain,
      ironReward: sp.iron,
      fortressDmg: sp.fortDmg,
      blockedByUid: null,
      bossSkillTimer: 5.5
    });
  }

  update(rawDt: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - rawDt);
    }
    this.vfx.update(rawDt);

    if (this.paused || this.systemPaused || this.awaitingStratagem || this.outcome !== 'playing') {
      return;
    }

    const dt = rawDt * this.timeScale;
    this.elapsedTotal += dt;
    this.waveElapsed += dt;

    if (this.frenzyTimer > 0) this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
    if (this.taoyuanInvulnTimer > 0) this.taoyuanInvulnTimer = Math.max(0, this.taoyuanInvulnTimer - dt);

    // Passive resource trickle
    this.trickleGrainAccum += 7.0 * dt;
    if (this.trickleGrainAccum >= 1) {
      const add = Math.floor(this.trickleGrainAccum);
      this.grain += add;
      this.trickleGrainAccum -= add;
    }
    this.trickleIronAccum += 2.2 * dt;
    if (this.trickleIronAccum >= 1) {
      const add = Math.floor(this.trickleIronAccum);
      this.iron += add;
      this.trickleIronAccum -= add;
    }

    // Cooldowns for retreated/defeated heroes
    for (const key of Object.keys(this.heroCooldowns) as HeroId[]) {
      const v = this.heroCooldowns[key] ?? 0;
      if (v > 0) {
        this.heroCooldowns[key] = Math.max(0, v - dt);
      }
    }

    // Wave spawning
    while (this.pendingSpawns.length > 0 && this.waveElapsed >= this.pendingSpawns[0].triggerTime) {
      const sp = this.pendingSpawns.shift()!;
      this.spawnEnemy(sp.kind, sp.row);
    }

    this.updateTiles(dt);
    this.updateOrbs(dt);
    this.updateBuildings(dt);
    this.updateHeroes(dt);
    this.updateAllies(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);

    // Cleanup dead entities
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    this.allies = this.allies.filter((a) => a.hp > 0);
    sound.setBossIntensity(this.enemies.some((e) => e.isBoss));

    // Check wave completion
    if (this.pendingSpawns.length === 0 && this.enemies.length === 0 && this.outcome === 'playing') {
      this.waveClearDelay += dt;
      if (this.waveClearDelay >= 1.2) {
        this.waveClearDelay = 0;
        if (this.currentWaveIdx < this.campaign.waves.length - 1) {
          this.openStratagemPicker();
        } else {
          this.enemyFortressHp = 0;
          this.winGame('全歼敌军主力，敌方大营溃降！');
        }
      }
    } else {
      this.waveClearDelay = 0;
    }
  }

  private openStratagemPicker(): void {
    const avail = STRATAGEM_POOL.filter((s) => !this.pickedStratagems.has(s.id));
    const pool = avail.length >= 3 ? [...avail] : [...STRATAGEM_POOL];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.stratagemChoices = pool.slice(0, 3);
    this.awaitingStratagem = true;
    this.onModalStateChange?.();
  }

  private updateTiles(dt: number): void {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = this.tiles[r][c];
        if (tile.burningTimer > 0) {
          tile.burningTimer = Math.max(0, tile.burningTimer - dt);
          tile.burnTickAccum += dt;
          if (tile.burnTickAccum >= 0.5) {
            tile.burnTickAccum = 0;
            const center = this.cellCenter(r, c);
            this.vfx.burst(center.x, center.y, '#ff6d29', 3, 45, 3, -30);
            for (const e of this.enemies) {
              const ec = this.worldToCell(e.x, e.y);
              if (ec && ec.row === r && ec.col === c) {
                this.damageEnemy(e, 18, true, undefined, '#ff7733');
                this.applyStatus(e, 'fire', 4);
              }
            }
          }
        }
      }
    }
  }

  private updateOrbs(dt: number): void {
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      if (orb.collected) {
        this.orbs.splice(i, 1);
        continue;
      }
      if (orb.flying) {
        // Smooth glide toward top-left grain counter
        const tx = 86;
        const ty = 14;
        const dx = tx - orb.x;
        const dy = ty - orb.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 22) {
          orb.collected = true;
          this.orbs.splice(i, 1);
        } else {
          const spd = Math.max(460, dist * 5.2);
          orb.x += (dx / dist) * spd * dt;
          orb.y += (dy / dist) * spd * dt;
        }
        continue;
      }
      orb.age += dt;
      if (orb.y < orb.targetY) {
        orb.y = Math.min(orb.targetY, orb.y + 42 * dt);
      }
      if (orb.age >= 3.2) {
        orb.flying = true;
        this.grain += orb.amount;
        this.vfx.addText(orb.x, orb.y - 10, `+${orb.amount}粮`, '#e7d06d', 12);
      }
    }
  }

  private getBuildingSpeedMult(b: BuildingInstance): number {
    let mult = 1;
    if (this.isComboPassiveActive('weiwu')) mult *= 1.25;
    if (this.frenzyTimer > 0) mult *= 1.35;
    // Cao Cao Guard aura: adjacent economy/barracks +45% speed
    for (const h of this.heroes) {
      if (h.defId === 'caocao' && h.stance === 'guard') {
        if (Math.abs(h.row - b.row) <= 1 && Math.abs(h.col - b.col) <= 1) {
          mult *= 1.45;
          break;
        }
      }
    }
    return mult;
  }

  private getAdjacentFoundryAtkMult(row: number, col: number): number {
    for (const f of this.buildings) {
      if (f.defId === 'foundry' && f.level >= 2) {
        if (Math.abs(f.row - row) <= 1 && Math.abs(f.col - col) <= 1) {
          return 1.15;
        }
      }
    }
    return 1;
  }

  private getLiubeiSpeedMult(x: number, y: number): number {
    for (const h of this.heroes) {
      if (h.defId === 'liubei' && h.stance === 'assault') {
        if (Math.hypot(h.x - x, h.y - y) <= 155) return 1.25;
      }
    }
    return 1;
  }

  private updateBuildings(dt: number): void {
    const econStratMult = this.hasStratagem('grain_harvest') ? 1.35 : 1;
    const towerStratSpd = this.hasStratagem('tower_rapid') ? 1.25 : 1;
    const towerStratDmg = this.hasStratagem('tower_rapid') ? 1.15 : 1;
    const barracksStratSpd = this.hasStratagem('double_barracks') ? 1.4 : 1;
    const techAtkMult = this.techLevel === 3 ? 1.15 : 1;

    for (let i = this.buildings.length - 1; i >= 0; i--) {
      const b = this.buildings[i];
      if (b.hp <= 0) {
        const tile = this.tiles[b.row]?.[b.col];
        if (tile) {
          tile.occupantKind = 'none';
          tile.occupantId = null;
        }
        if (this.inspect?.kind === 'building' && this.inspect.uid === b.uid) this.inspect = null;
        this.vfx.burst(b.x, b.y, '#999', 12, 85, 4);
        sound.playExplosion();
        this.buildings.splice(i, 1);
        continue;
      }

      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

      const tile = this.tiles[b.row]?.[b.col];
      const highlandRange = tile?.terrain === 'highland' ? 1.5 * CELL_W : 0;
      const highlandDmg = tile?.terrain === 'highland' ? 1.15 : 1;
      const foundryAtk = this.getAdjacentFoundryAtkMult(b.row, b.col);
      const speedMult = this.getBuildingSpeedMult(b);

      b.actionTimer -= dt * speedMult;
      if (b.actionTimer > 0) continue;

      switch (b.defId) {
        case 'granary': {
          b.actionTimer = 7.0;
          const yields = [30, 46, 66];
          const amt = Math.round(yields[b.level - 1] * econStratMult);
          this.orbs.push({
            uid: this.nextUid++,
            x: b.x + (Math.random() - 0.5) * 26,
            y: b.y - 26,
            targetY: b.y + 8,
            amount: amt,
            age: 0,
            collected: false
          });
          break;
        }
        case 'foundry': {
          b.actionTimer = 8.0;
          const yields = [16, 25, 38];
          const amt = Math.round(yields[b.level - 1] * econStratMult);
          this.iron += amt;
          this.vfx.addText(b.x, b.y - 26, `+${amt} 铁`, '#98c1d9', 12);
          break;
        }
        case 'barracks': {
          b.actionTimer = 9.0 / barracksStratSpd;
          const kind = b.level === 1 ? 'footman' : b.level === 2 ? 'elite' : 'cavalry';
          this.spawnAllyUnit(kind, b.row, b.x + 26);
          break;
        }
        case 'arrow_tower': {
          const rangePx = 4.2 * CELL_W + highlandRange;
          const target = this.findNearestEnemy(b.x, b.y, rangePx, 1);
          if (!target) {
            b.actionTimer = 0.2;
            break;
          }
          const liubeiSpd = this.getLiubeiSpeedMult(b.x, b.y);
          b.actionTimer = 0.85 / (towerStratSpd * liubeiSpd);
          const count = (this.arrowShotCounter.get(b.uid) ?? 0) + 1;
          this.arrowShotCounter.set(b.uid, count);

          const baseDmg = [24, 21, 28][b.level - 1];
          const dmg = Math.round(baseDmg * highlandDmg * foundryAtk * towerStratDmg * techAtkMult);
          const shots = b.level >= 2 ? 2 : 1;
          const isFire = b.level === 3 && count % 3 === 0;

          for (let s = 0; s < shots; s++) {
            const ang = Math.atan2(target.y - b.y, target.x - b.x) + (s === 1 ? 0.08 : 0);
            this.projectiles.push({
              uid: this.nextUid++,
              fromEnemy: false,
              kind: isFire ? 'fire_arrow' : 'arrow',
              row: b.row,
              x: b.x + 12,
              y: b.y - 12,
              vx: Math.cos(ang) * 520,
              vy: Math.sin(ang) * 520,
              dmg,
              splashRadius: 0,
              pierce: isFire ? 2 : 1,
              hitIds: new Set(),
              applyStatus: isFire ? 'fire' : undefined,
              siegeMult: 1,
              life: 1.4,
              color: isFire ? '#ff7034' : '#f2d388'
            });
          }
          sound.playArrow();
          break;
        }
        case 'trebuchet': {
          const rangePx = 6.5 * CELL_W + highlandRange;
          const target = this.findNearestEnemy(b.x, b.y, rangePx, 2);
          const canHitFort = ENEMY_FORTRESS_X - b.x <= rangePx;
          if (!target && !canHitFort) {
            b.actionTimer = 0.3;
            break;
          }
          const liubeiSpd = this.getLiubeiSpeedMult(b.x, b.y);
          b.actionTimer = 2.6 / (towerStratSpd * liubeiSpd);
          const tx = target ? target.x : ENEMY_FORTRESS_X + 20;
          const ty = target ? target.y : b.y;
          const baseDmg = [68, 96, 130][b.level - 1];
          const dmg = Math.round(baseDmg * highlandDmg * foundryAtk * towerStratDmg * techAtkMult);
          const ang = Math.atan2(ty - b.y, tx - b.x);
          this.projectiles.push({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: 'boulder',
            row: b.row,
            x: b.x + 8,
            y: b.y - 16,
            startX: b.x + 8,
            startY: b.y - 16,
            vx: Math.cos(ang) * 330,
            vy: Math.sin(ang) * 330,
            targetX: tx,
            targetY: ty,
            arcHeight: 92,
            dmg,
            splashRadius: 72,
            pierce: 1,
            hitIds: new Set(),
            siegeMult: 1.6,
            life: 2.4,
            color: '#a38d74'
          });
          sound.playExplosion();
          break;
        }
        case 'barricade': {
          b.actionTimer = 1.0;
          break;
        }
      }
    }
  }

  private updateHeroes(dt: number): void {
    const rageRegenBase = this.hasStratagem('hero_rage') ? 6.5 : 2.5;
    const assaultStratDmg = this.hasStratagem('assault_execute') ? 1.25 : 1;
    const techAtkMult = this.techLevel === 3 ? 1.15 : 1;

    for (let i = this.heroes.length - 1; i >= 0; i--) {
      const h = this.heroes[i];
      const def = HERO_DEFS[h.defId];

      if (h.hp <= 0) {
        const tile = this.tiles[h.homeRow]?.[h.homeCol];
        if (tile) {
          tile.occupantKind = 'none';
          tile.occupantId = null;
        }
        this.heroCooldowns[h.defId] = 15;
        if (this.inspect?.kind === 'hero' && this.inspect.uid === h.uid) this.inspect = null;
        this.vfx.burst(h.x, h.y, '#ff595e', 16, 100, 4);
        this.vfx.addText(h.x, h.y - 30, `${def.name} 重伤退场 (15s)`, '#ff7b7b', 14);
        this.heroes.splice(i, 1);
        this.recheckHeroMaxHpBonuses();
        continue;
      }

      if (h.hitFlash > 0) h.hitFlash = Math.max(0, h.hitFlash - dt);
      if (h.invulnTimer > 0) h.invulnTimer = Math.max(0, h.invulnTimer - dt);
      if (h.skillAnimTimer > 0) h.skillAnimTimer = Math.max(0, h.skillAnimTimer - dt);
      if (h.dashTimer > 0) h.dashTimer = Math.max(0, h.dashTimer - dt);

      const rageMult = h.defId === 'zhugeliang' && this.isComboPassiveActive('longdan') ? 1.25 : 1;
      h.rage = Math.min(100, h.rage + rageRegenBase * rageMult * dt);
      if (h.autoSkill && h.rage >= 100) {
        this.triggerHeroSkill(h.uid);
      }

      // Movement logic for melee advancing heroes in assault stance vs returning in guard stance
      const homePos = this.cellCenter(h.homeRow, h.homeCol);
      const isMeleeAdvancer = h.defId === 'guanyu' || h.defId === 'zhangfei' || h.defId === 'zhaoyun' || h.defId === 'liubei';

      if (h.stance === 'guard' || (h.defId === 'zhaoyun' && h.hp < h.maxHp * 0.28)) {
        // Return smoothly to home tile
        const dx = homePos.x - h.x;
        const dy = homePos.y - h.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const spd = h.defId === 'zhaoyun' ? 210 : 120;
          h.x += (dx / dist) * Math.min(dist, spd * dt);
          h.y += (dy / dist) * Math.min(dist, spd * dt);
        }
        // Guard passive regeneration slight tick
        if (h.stance === 'guard' && h.hp < h.maxHp) {
          h.hp = Math.min(h.maxHp, h.hp + 6 * dt);
        }
      } else if (isMeleeAdvancer) {
        const laneEnemy = this.findNearestEnemyInLane(h.row, h.x - 20);
        const targetX = laneEnemy ? Math.max(homePos.x, laneEnemy.x - 42) : ENEMY_FORTRESS_X - 24;
        const dx = targetX - h.x;
        if (Math.abs(dx) > 6) {
          let moveSpd = h.defId === 'zhaoyun' ? 115 : 68;
          if (h.defId === 'zhaoyun' && this.isComboPassiveActive('longdan')) moveSpd *= 1.3;
          if (this.frenzyTimer > 0) moveSpd *= 1.3;
          h.x += Math.sign(dx) * Math.min(Math.abs(dx), moveSpd * dt);
        }
      }

      // Update current cell row/col tracking visually (keep homeRow/homeCol reserved)
      const curCell = this.worldToCell(h.x, h.y);
      if (curCell) {
        h.row = curCell.row;
        h.col = curCell.col;
      }

      // Liu Bei Guard healing aura
      if (h.defId === 'liubei' && h.stance === 'guard') {
        h.healTimer -= dt;
        if (h.healTimer <= 0) {
          h.healTimer = 1.5;
          this.healArea(h.x, h.y, 150, 38);
        }
      }

      // Combat attacks
      const homeTile = this.tiles[h.homeRow]?.[h.homeCol];
      const highlandRange = homeTile?.terrain === 'highland' ? 1.5 * CELL_W : 0;
      const foundryAtk = this.getAdjacentFoundryAtkMult(h.homeRow, h.homeCol);
      const liubeiSpd = this.getLiubeiSpeedMult(h.x, h.y);
      let atkSpeedMult = liubeiSpd * (this.frenzyTimer > 0 ? 1.4 : 1);
      if (h.defId === 'zhouyu' && h.stance === 'assault') atkSpeedMult *= 1.35;

      h.attackTimer -= dt * atkSpeedMult;
      if (h.attackTimer > 0) continue;

      const rangePx = def.rangeTiles * CELL_W + highlandRange;
      const laneScope = def.rangeTiles >= 3.5 ? 2 : 1;
      const target = this.findNearestEnemy(h.x, h.y, rangePx, laneScope);
      const canHitFort =
        (h.stance === 'assault' || def.rangeTiles >= 4.5) && ENEMY_FORTRESS_X - h.x <= Math.max(rangePx, 54);

      if (!target && !canHitFort) {
        h.attackTimer = 0.18;
        continue;
      }

      h.attackTimer = def.attackInterval;
      h.rage = Math.min(100, h.rage + 12);
      const baseDmg =
        h.atk *
        foundryAtk *
        techAtkMult *
        (h.stance === 'assault' ? assaultStratDmg : 1);

      this.executeHeroAttack(h, target, baseDmg, canHitFort);
    }
  }

  private executeHeroAttack(
    h: HeroInstance,
    target: EnemyInstance | null,
    baseDmg: number,
    canHitFort: boolean
  ): void {
    const isAssault = h.stance === 'assault';
    const tx = target ? target.x : ENEMY_FORTRESS_X + 18;
    const ty = target ? target.y : h.y;

    const dealMelee = (enemy: EnemyInstance, dmg: number, status?: 'water' | 'lightning' | 'armorBreak') => {
      let mult = 1;
      let critLabel: string | undefined;
      if (isAssault && enemy.statuses.armorBreak > 0) {
        mult *= this.hasStratagem('assault_execute') ? 1.75 : 1.45;
        critLabel = '斩将破阵!';
      }
      if (h.defId === 'zhaoyun' && this.isComboPassiveActive('longdan') && Math.random() < 0.25) {
        mult *= 1.5;
        critLabel = '龙胆暴击!';
      }
      this.damageEnemy(enemy, dmg * mult, false, critLabel, critLabel ? '#ff595e' : '#fff');
      if (status) this.applyStatus(enemy, status, 5.5);
    };

    switch (h.defId) {
      case 'liubei': {
        sound.playSlash();
        this.vfx.addSlash(h.x + 22, h.y - 4, 34, 0, '#a8f0c6', 0.2);
        if (target) dealMelee(target, baseDmg * (isAssault ? 1.2 : 0.85));
        else if (canHitFort) this.damageEnemyFortress(baseDmg);
        break;
      }
      case 'guanyu': {
        sound.playSlash();
        this.vfx.addSlash(h.x + 28, h.y - 6, 54, -0.1, '#58dbff', 0.24);
        this.vfx.addWave(h.x + 28, h.y, 68, '#3ec9ff', 0.22);
        const hits = this.enemies.filter((e) => Math.abs(e.row - h.row) <= 1 && Math.abs(e.x - h.x) <= 130);
        if (hits.length > 0) {
          for (const e of hits.slice(0, 3)) {
            dealMelee(e, baseDmg, 'water');
          }
        } else if (canHitFort) {
          this.damageEnemyFortress(baseDmg * 1.1);
        }
        break;
      }
      case 'zhangfei': {
        sound.playSlash();
        this.vfx.addSlash(h.x + 24, h.y - 4, 42, 0.1, isAssault ? '#98e2ff' : '#ff9988', 0.2);
        if (target) {
          dealMelee(target, baseDmg, isAssault ? 'lightning' : undefined);
          if (isAssault) {
            this.vfx.burst(target.x, target.y, '#70ebff', 6, 75, 3);
          }
        } else if (canHitFort) {
          this.damageEnemyFortress(baseDmg);
        }
        break;
      }
      case 'zhaoyun': {
        sound.playSlash();
        this.vfx.addSlash(h.x + 28, h.y - 6, 46, 0, '#c8f0ff', 0.18);
        if (target) {
          dealMelee(target, baseDmg * (isAssault ? 1.15 : 1), isAssault ? 'armorBreak' : undefined);
          this.vfx.burst(target.x, target.y, '#a8e4ff', 6, 85, 3);
        } else if (canHitFort) {
          this.damageEnemyFortress(baseDmg * 1.15);
        }
        break;
      }
      case 'zhugeliang': {
        const ang = Math.atan2(ty - h.y, tx - h.x);
        if (!isAssault) {
          sound.playWater();
          this.projectiles.push({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: 'wind_blade',
            row: h.row,
            x: h.x + 14,
            y: h.y - 8,
            vx: Math.cos(ang) * 430,
            vy: Math.sin(ang) * 430,
            dmg: baseDmg,
            splashRadius: 0,
            pierce: 3,
            hitIds: new Set(),
            applyStatus: 'wind',
            siegeMult: 0.9,
            life: 1.5,
            color: '#88e0ff'
          });
        } else {
          sound.playLightning();
          if (target) {
            this.vfx.addLightning(target.x, target.y - 120, target.x, target.y, '#a48bff');
            this.damageEnemy(target, baseDmg * 1.15, false);
            this.applyStatus(target, 'lightning', 5.5);
          } else if (canHitFort) {
            this.vfx.addLightning(ENEMY_FORTRESS_X + 20, h.y - 110, ENEMY_FORTRESS_X + 20, h.y, '#a48bff');
            this.damageEnemyFortress(baseDmg);
          }
        }
        break;
      }
      case 'zhouyu': {
        const ang = Math.atan2(ty - h.y, tx - h.x);
        sound.playArrow();
        this.projectiles.push({
          uid: this.nextUid++,
          fromEnemy: false,
          kind: 'fire_arrow',
          row: h.row,
          x: h.x + 14,
          y: h.y - 10,
          vx: Math.cos(ang) * 480,
          vy: Math.sin(ang) * 480,
          dmg: baseDmg * (isAssault ? 0.92 : 1.05),
          splashRadius: isAssault ? 0 : 48,
          pierce: 1,
          hitIds: new Set(),
          applyStatus: 'fire',
          siegeMult: 1.2,
          life: 1.5,
          color: '#ff8236'
        });
        break;
      }
      case 'caocao': {
        sound.playSlash();
        const ang = Math.atan2(ty - h.y, tx - h.x);
        this.projectiles.push({
          uid: this.nextUid++,
          fromEnemy: false,
          kind: 'sword_beam',
          row: h.row,
          x: h.x + 16,
          y: h.y - 8,
          vx: Math.cos(ang) * 460,
          vy: Math.sin(ang) * 460,
          dmg: baseDmg,
          splashRadius: 0,
          pierce: 2,
          hitIds: new Set(),
          siegeMult: 1.15,
          life: 1.3,
          color: '#ffd452'
        });
        if (isAssault) {
          this.caocaoAttackCounter++;
          if (this.caocaoAttackCounter % 3 === 0) {
            this.spawnAllyUnit('footman', h.row, h.x + 24);
          }
        }
        break;
      }
      case 'guojia': {
        sound.playWater();
        const lanes = isAssault ? [Math.max(0, h.row - 1), h.row, Math.min(ROWS - 1, h.row + 1)] : [h.row];
        const uniqueLanes = Array.from(new Set(lanes));
        uniqueLanes.forEach((r, idx) => {
          const ly = GRID_Y + r * CELL_H + CELL_H / 2;
          const status = isAssault && idx % 2 === 1 ? 'lightning' : 'water';
          this.projectiles.push({
            uid: this.nextUid++,
            fromEnemy: false,
            kind: status === 'lightning' ? 'lightning_orb' : 'frost_bolt',
            row: r,
            x: h.x + 14,
            y: h.y - 8,
            vx: 420,
            vy: (ly - h.y) * 1.4,
            dmg: baseDmg * (isAssault ? 0.78 : 1.05),
            splashRadius: 34,
            pierce: 1,
            hitIds: new Set(),
            applyStatus: status,
            siegeMult: 1.0,
            life: 1.6,
            color: status === 'lightning' ? '#b388ff' : '#7cf5e6'
          });
        });
        break;
      }
    }
  }

  private updateAllies(dt: number): void {
    for (const a of this.allies) {
      if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);
      a.attackTimer -= dt * (this.frenzyTimer > 0 ? 1.35 : 1);

      const target = this.enemies.find((e) => e.hp > 0 && e.row === a.row && Math.abs(e.x - a.x) <= 38);
      if (target) {
        if (a.attackTimer <= 0) {
          a.attackTimer = a.attackInterval;
          this.damageEnemy(target, a.atk, false);
          this.vfx.burst(target.x - 10, target.y, '#eee', 3, 45, 2.5);
        }
      } else if (a.x >= ENEMY_FORTRESS_X - 20) {
        if (a.attackTimer <= 0) {
          a.attackTimer = a.attackInterval;
          const fortDmg = a.kind === 'cavalry' ? a.atk * 1.8 : a.atk * 1.15;
          this.damageEnemyFortress(fortDmg);
        }
      } else {
        const spd = a.speed * (this.frenzyTimer > 0 ? 1.3 : 1);
        a.x += spd * dt;
      }
    }
  }

  private updateEnemies(dt: number): void {
    const shuiyanActive = this.isComboPassiveActive('shuiyan');
    const blockLoad = new Map<number, number>();

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);

      // Status decay & fire DoT
      for (const key of Object.keys(e.statuses) as Array<keyof typeof e.statuses>) {
        if (e.statuses[key] > 0) {
          e.statuses[key] = Math.max(0, e.statuses[key] - dt);
        }
      }
      if (e.statuses.fire > 0) {
        e.hp -= 16 * dt;
        if (e.hp <= 0) {
          this.onEnemyKilled(e);
          continue;
        }
      }

      // Shallow water terrain effect (throttled so reaction context is not recreated 60fps per enemy)
      const cell = this.worldToCell(e.x, e.y);
      const inWater = cell ? this.tiles[cell.row][cell.col].terrain === 'water' : false;
      if (inWater && e.statuses.water < 0.85) {
        this.applyStatus(e, 'water', 2.5);
      }

      // Boss special periodic roar/charge
      if (e.isBoss && e.stunTimer <= 0) {
        e.bossSkillTimer -= dt;
        if (e.bossSkillTimer <= 0) {
          e.bossSkillTimer = 7.5;
          this.vfx.addWave(e.x, e.y, 110, '#ff4d4d', 0.38);
          this.vfx.addText(e.x, e.y - 36, `${e.name} 战吼！`, '#ff6666', 14);
          // Damage nearby blockers lightly
          for (const h of this.heroes) {
            if (Math.hypot(h.x - e.x, h.y - e.y) <= 125) {
              this.damageHero(h, 45);
            }
          }
        }
      }

      if (e.stunTimer > 0) continue;

      // Find blocker / target within rangePx on same row respecting blockCount for melee enemies
      const target = this.findEnemyTarget(e, blockLoad);
      if (target) {
        e.blockedByUid = target.unit.uid;
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          e.attackTimer = e.attackInterval;
          if (e.kind === 'archer' || e.kind === 'boss_caocao_ship') {
            this.projectiles.push({
              uid: this.nextUid++,
              fromEnemy: true,
              kind: 'arrow',
              row: e.row,
              x: e.x - 16,
              y: e.y - 8,
              vx: -420,
              vy: 0,
              dmg: e.atk,
              splashRadius: 0,
              pierce: 1,
              hitIds: new Set(),
              siegeMult: 1,
              life: 1.2,
              color: '#ff7070'
            });
          } else {
            this.applyEnemyMeleeHit(e, target);
          }
        }
      } else {
        e.blockedByUid = null;
        // March left
        let speedMult = 1;
        if (e.statuses.water > 0) speedMult *= shuiyanActive ? 0.55 : 0.72;
        if (e.statuses.wind > 0) speedMult *= 0.85;
        if (inWater) speedMult *= 0.85;
        e.x -= e.speed * speedMult * dt;

        // Reached Player Citadel
        if (e.x <= PLAYER_CITADEL_X) {
          this.ownHp = Math.max(0, this.ownHp - e.fortressDmg);
          this.vfx.triggerShake(6, 0.28);
          this.vfx.addText(PLAYER_CITADEL_X + 20, e.y - 20, `主城 -${e.fortressDmg}!`, '#ff4d4d', 16);
          sound.playExplosion();
          e.hp = 0; // Consumed on breach
          if (this.ownHp <= 0) {
            this.loseGame();
          }
        }
      }
    }
  }

  private getUnitBlockCap(kind: 'hero' | 'building' | 'ally', unit: HeroInstance | BuildingInstance | AllyUnit): number {
    if (kind === 'hero') {
      const h = unit as HeroInstance;
      const base = HERO_DEFS[h.defId].blockCount;
      return h.stance === 'guard' && base >= 2 ? base + 1 : base;
    }
    if (kind === 'building') {
      const b = unit as BuildingInstance;
      return b.defId === 'barricade' ? 3 : 2;
    }
    const a = unit as AllyUnit;
    return a.kind === 'footman' ? 1 : 2;
  }

  private findEnemyTarget(
    e: EnemyInstance,
    blockLoad: Map<number, number>
  ):
    | { kind: 'hero'; unit: HeroInstance }
    | { kind: 'building'; unit: BuildingInstance }
    | { kind: 'ally'; unit: AllyUnit }
    | null {
    const isRangedEnemy = e.rangePx > 60;
    const hasSlot = (kind: 'hero' | 'building' | 'ally', u: HeroInstance | BuildingInstance | AllyUnit): boolean => {
      if (isRangedEnemy) return true;
      const used = blockLoad.get(u.uid) ?? 0;
      return used < this.getUnitBlockCap(kind, u);
    };

    let bestHero: HeroInstance | null = null;
    let bestHeroDist = e.rangePx;
    for (const h of this.heroes) {
      if (h.row !== e.row || !hasSlot('hero', h)) continue;
      const dist = e.x - h.x;
      if (dist >= -24 && dist <= bestHeroDist) {
        bestHeroDist = dist;
        bestHero = h;
      }
    }

    let bestAlly: AllyUnit | null = null;
    let bestAllyDist = e.rangePx;
    for (const a of this.allies) {
      if (a.row !== e.row || !hasSlot('ally', a)) continue;
      const dist = e.x - a.x;
      if (dist >= -20 && dist <= bestAllyDist) {
        bestAllyDist = dist;
        bestAlly = a;
      }
    }

    let bestBld: BuildingInstance | null = null;
    let bestBldDist = e.rangePx;
    for (const b of this.buildings) {
      if (b.row !== e.row || !hasSlot('building', b)) continue;
      const dist = e.x - b.x;
      if (dist >= -24 && dist <= bestBldDist) {
        bestBldDist = dist;
        bestBld = b;
      }
    }

    const candidates: Array<{ dist: number; res: { kind: 'hero'; unit: HeroInstance } | { kind: 'building'; unit: BuildingInstance } | { kind: 'ally'; unit: AllyUnit } }> = [];
    if (bestHero) candidates.push({ dist: bestHeroDist, res: { kind: 'hero', unit: bestHero } });
    if (bestAlly) candidates.push({ dist: bestAllyDist, res: { kind: 'ally', unit: bestAlly } });
    if (bestBld) candidates.push({ dist: bestBldDist, res: { kind: 'building', unit: bestBld } });
    candidates.sort((a, b) => a.dist - b.dist);
    const chosen = candidates[0]?.res ?? null;
    if (chosen && !isRangedEnemy) {
      blockLoad.set(chosen.unit.uid, (blockLoad.get(chosen.unit.uid) ?? 0) + 1);
    }
    return chosen;
  }

  private applyEnemyMeleeHit(
    e: EnemyInstance,
    target: { kind: 'hero'; unit: HeroInstance } | { kind: 'building'; unit: BuildingInstance } | { kind: 'ally'; unit: AllyUnit }
  ): void {
    const dmg = e.kind === 'ram' && target.kind === 'building' ? Math.round(e.atk * 1.65) : e.atk;
    if (target.kind === 'hero') {
      this.damageHero(target.unit, dmg);
    } else if (target.kind === 'ally') {
      target.unit.hp -= dmg;
      target.unit.hitFlash = 0.14;
    } else {
      target.unit.hp -= dmg;
      target.unit.hitFlash = 0.14;
      if (target.unit.defId === 'barricade') {
        const reflect = Math.round(dmg * 0.18);
        this.damageEnemy(e, reflect, true);
      }
    }
  }

  private damageHero(h: HeroInstance, rawDmg: number): void {
    if (h.invulnTimer > 0 || this.taoyuanInvulnTimer > 0) return;
    let dmg = rawDmg;
    if (h.stance === 'guard') {
      if (h.defId === 'zhangfei') dmg *= 0.55;
      else if (h.defId === 'liubei') dmg *= 0.6;
      else dmg *= 0.8;
    }
    // Taoyuan damage share
    if (
      (h.defId === 'liubei' || h.defId === 'guanyu' || h.defId === 'zhangfei') &&
      this.isComboFullActive('taoyuan')
    ) {
      const bros = this.heroes.filter(
        (x) => (x.defId === 'liubei' || x.defId === 'guanyu' || x.defId === 'zhangfei') && x.uid !== h.uid
      );
      if (bros.length > 0) {
        const shared = dmg * 0.3;
        dmg -= shared;
        const perBro = shared / bros.length;
        for (const b of bros) {
          b.hp = Math.max(1, b.hp - perBro);
        }
      }
    }

    h.hp -= Math.round(dmg);
    h.hitFlash = 0.15;
    h.rage = Math.min(100, h.rage + 8);
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.life <= 0 || p.x < 0 || p.x > STAGE_W + 40) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromEnemy) {
        // Check hit on heroes, allies, buildings on same row
        let hit = false;
        for (const h of this.heroes) {
          if (h.row === p.row && Math.hypot(h.x - p.x, h.y - p.y) <= 24) {
            this.damageHero(h, p.dmg);
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const a of this.allies) {
            if (a.row === p.row && Math.hypot(a.x - p.x, a.y - p.y) <= 20) {
              a.hp -= p.dmg;
              a.hitFlash = 0.12;
              hit = true;
              break;
            }
          }
        }
        if (!hit) {
          for (const b of this.buildings) {
            if (b.row === p.row && Math.hypot(b.x - p.x, b.y - p.y) <= 26) {
              b.hp -= p.dmg;
              b.hitFlash = 0.12;
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          this.vfx.burst(p.x, p.y, '#ff6666', 4, 50, 2.5);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      // Fireboat ignites grass_oil tiles along its path even if no enemy stands on them
      if (p.kind === 'fireboat') {
        const fc = this.worldToCell(p.x, p.y);
        if (fc) {
          const ft = this.tiles[fc.row]?.[fc.col];
          if (ft && ft.terrain === 'grass_oil') {
            ft.burningTimer = Math.max(ft.burningTimer, this.isComboPassiveActive('chibi') ? 11 : 6.5);
          }
        }
      }

      // Friendly projectile: Check Enemy Fortress collision
      if (p.x >= ENEMY_FORTRESS_X) {
        this.damageEnemyFortress(p.dmg * p.siegeMult);
        this.vfx.burst(p.x, p.y, p.color, 8, 90, 3.5);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Parabolic Boulder only explodes on arrival at targetX (flies cleanly over frontline blockers)
      if (p.kind === 'boulder') {
        if (p.targetX !== undefined && p.x >= p.targetX - 10) {
          this.vfx.addWave(p.x, p.y, p.splashRadius, '#d9b07e', 0.32);
          this.vfx.burst(p.x, p.y, '#a38d74', 12, 110, 4);
          sound.playExplosion();
          for (const e of this.enemies) {
            if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= p.splashRadius) {
              const mult = e.kind === 'ram' ? p.siegeMult : 1;
              this.damageEnemy(e, p.dmg * mult, false);
            }
          }
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      // Direct hit on enemies
      let consumed = false;
      for (const e of this.enemies) {
        if (e.hp <= 0 || p.hitIds.has(e.uid)) continue;
        const hitDist = p.kind === 'fireboat' || p.kind === 'water_wave' ? 42 : 26;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= hitDist) {
          p.hitIds.add(e.uid);
          if (p.splashRadius > 0 && p.kind !== 'fireboat' && p.kind !== 'water_wave') {
            this.vfx.addWave(p.x, p.y, p.splashRadius, p.color, 0.25);
            for (const sub of this.enemies) {
              if (sub.hp > 0 && Math.hypot(sub.x - p.x, sub.y - p.y) <= p.splashRadius) {
                this.damageEnemy(sub, p.dmg, false);
                if (p.applyStatus) this.applyStatus(sub, p.applyStatus);
              }
            }
          } else {
            this.damageEnemy(e, p.dmg, false);
            if (p.applyStatus) this.applyStatus(e, p.applyStatus);
          }
          this.vfx.burst(p.x, p.y, p.color, 5, 65, 3);
          p.pierce--;
          if (p.pierce <= 0) {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private findNearestEnemy(x: number, y: number, maxRange: number, maxRowDiff: number): EnemyInstance | null {
    const cxCell = this.worldToCell(x, y);
    const originRow = cxCell ? cxCell.row : Math.floor((y - GRID_Y) / CELL_H);
    let best: EnemyInstance | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (Math.abs(e.row - originRow) > maxRowDiff) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private findNearestEnemyInLane(row: number, minX: number): EnemyInstance | null {
    let best: EnemyInstance | null = null;
    let bestX = Infinity;
    for (const e of this.enemies) {
      if (e.hp > 0 && e.row === row && e.x >= minX && e.x < bestX) {
        bestX = e.x;
        best = e;
      }
    }
    return best;
  }
}
