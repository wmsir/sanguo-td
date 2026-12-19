import { getDifficultyConfig } from '../../data/buildings';
import type {
  DifficultyMode,
  EnemyKind,
  GameMode,
  NextWavePreview,
  WaveDef
} from '../../types';

export interface PendingSpawnEntry {
  triggerTime: number;
  row: number;
  kind: EnemyKind;
}

const ENDLESS_BOSS_CYCLE: readonly EnemyKind[] = [
  'boss_huaxiong',
  'boss_xiahoudun',
  'boss_caoren',
  'boss_caocao_ship'
];

const ENDLESS_BOSS_NAMES: Record<string, string> = {
  boss_huaxiong: '猛将华雄',
  boss_xiahoudun: '独眼夏侯惇',
  boss_caoren: '八门曹仁',
  boss_caocao_ship: '楼船曹操'
};

export function generateEndlessWaveDef(waveNum: number, rows: number): WaveDef {
  const safeRows = Math.max(1, rows);
  const isBossWave = waveNum % 3 === 0;
  const bossKind =
    ENDLESS_BOSS_CYCLE[(Math.floor(waveNum / 3) - 1) % ENDLESS_BOSS_CYCLE.length];
  const spawns: WaveDef['spawns'] = [
    {
      delay: 1.5,
      row: (waveNum * 2) % safeRows,
      kind: 'infantry',
      count: Math.min(10, 3 + Math.floor(waveNum * 0.8)),
      spacing: Math.max(0.85, 1.65 - waveNum * 0.05)
    },
    {
      delay: 4.5,
      row: (waveNum * 2 + 1) % safeRows,
      kind: 'archer',
      count: Math.min(8, 2 + Math.floor(waveNum * 0.65)),
      spacing: Math.max(0.95, 1.8 - waveNum * 0.04)
    },
    {
      delay: 8.0,
      row: (waveNum * 2 + 2) % safeRows,
      kind: 'cavalry',
      count: Math.min(7, 2 + Math.floor(waveNum * 0.55)),
      spacing: Math.max(1.1, 2.2 - waveNum * 0.05)
    }
  ];

  if (waveNum >= 2) {
    spawns.push({
      delay: 10.5,
      row: (waveNum + 3) % safeRows,
      kind: 'ram',
      count: Math.min(3, 1 + Math.floor(waveNum / 4)),
      spacing: 3.4
    });
  }

  if (isBossWave) {
    spawns.push({
      delay: 12.0,
      row: Math.min(2, safeRows - 1),
      kind: bossKind,
      count: 1,
      spacing: 1.0
    });
    if (waveNum >= 12) {
      spawns.push({
        delay: 15.0,
        row: Math.min(1, safeRows - 1),
        kind: ENDLESS_BOSS_CYCLE[Math.floor(waveNum / 3) % ENDLESS_BOSS_CYCLE.length],
        count: 1,
        spacing: 1.0
      });
    }
  }

  return {
    name: `无尽第 ${waveNum} 波${isBossWave ? ' · Boss压境' : ''}`,
    bossAnnouncement: isBossWave
      ? `无尽第 ${waveNum} 波强敌【${ENDLESS_BOSS_NAMES[bossKind]}】亲率大军压境！`
      : undefined,
    spawns
  };
}

export interface WaveDelayShiftInput {
  campaignId: string;
  waveIdx: number;
  gameMode: GameMode;
  pvpMode: string;
  difficulty: DifficultyMode;
}

export function computeWaveDelayShift(input: WaveDelayShiftInput): number {
  const prepShift = getDifficultyConfig(input.difficulty).prepBonusSec;
  const isOpeningHookStage =
    (input.campaignId === 'hulao' || input.campaignId === 'bowang') &&
    input.waveIdx === 0 &&
    input.gameMode === 'defense' &&
    input.pvpMode === 'campaign';
  const basePrep = input.waveIdx === 0 ? (isOpeningHookStage ? 2.4 : 5.5) : 3.5;
  return isOpeningHookStage
    ? Math.max(1.2, Math.min(3.2, basePrep + prepShift * 0.4))
    : Math.max(2.0, basePrep + (input.waveIdx === 0 ? prepShift : prepShift * 0.5));
}

export function buildWavePendingSpawns(
  wave: WaveDef,
  waveDelayShift: number
): PendingSpawnEntry[] {
  const pending: PendingSpawnEntry[] = [];
  for (const sp of wave.spawns) {
    for (let i = 0; i < sp.count; i++) {
      pending.push({
        triggerTime: Math.max(0.6, sp.delay + waveDelayShift) + i * sp.spacing,
        row: sp.row,
        kind: sp.kind
      });
    }
  }
  pending.sort((a, b) => a.triggerTime - b.triggerTime);
  return pending;
}

export function buildNextWavePreview(
  waveNum: number,
  wave: WaveDef,
  hasNavigableWater: boolean
): NextWavePreview {
  let inf = 0;
  let arc = 0;
  let cav = 0;
  let ram = 0;
  const bossLabels: string[] = [];
  const bossNameMap: Partial<Record<EnemyKind, string>> = {
    boss_huaxiong: '华雄',
    boss_xiahoudun: '夏侯惇',
    boss_caoren: '曹仁',
    boss_caocao_ship: hasNavigableWater ? '楼船曹操' : '魏武曹操'
  };

  for (const sp of wave.spawns) {
    if (sp.kind === 'infantry') inf += sp.count;
    else if (sp.kind === 'archer') arc += sp.count;
    else if (sp.kind === 'cavalry') cav += sp.count;
    else if (sp.kind === 'ram') ram += sp.count;
    else {
      const bName = bossNameMap[sp.kind] ?? 'Boss';
      bossLabels.push(sp.count > 1 ? `${bName}×${sp.count}` : bName);
    }
  }

  const parts: string[] = [];
  if (inf > 0) parts.push(`⚔步卒×${inf}`);
  if (arc > 0) parts.push(`🏹弓手×${arc}`);
  if (cav > 0) parts.push(`🐎铁骑×${cav}`);
  if (ram > 0) parts.push(`🔨冲车×${ram}`);
  if (bossLabels.length > 0) parts.push(`👑${bossLabels.join('/')}`);

  const hasBoss = bossLabels.length > 0;
  const tip = hasBoss
    ? '强敌压阵！点击 Boss 挂🎯集火，合体技留待破甲斩杀！'
    : ram > 0
    ? '重甲冲车来袭！部署抛石车或破甲反应，防前排防线被撞穿！'
    : cav >= 3
    ? '高速铁骑突袭！拒马栅配水雷感电可大幅减速截停！'
    : arc >= 4
    ? '远程弓阵火力密！用前排稳线并配连弩塔/神射手反制！'
    : '常规步弓先遣，趁势升级粮仓/工坊稳滚经济！';

  return {
    waveNum,
    name: wave.name,
    summary: parts.join(' · ') || '侦察兵团',
    tip,
    hasBoss
  };
}
