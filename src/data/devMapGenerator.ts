import type {
  ConcreteDevMapArchetype,
  DevBaseAnchor,
  DevGeneratedMap,
  DevMapArchetypeId,
  MapLandmark,
  MapRoadSegment,
  MapTheme,
  SpawnCornerId,
  TerrainType,
  TileState,
  VoidTerrainKind
} from '../types';

export const DEV_MAP_ROWS = 12;
export const DEV_MAP_COLS = 20;

export const SPAWN_CORNER_META: Record<SpawnCornerId, { zh: string; en: string }> = {
  nw: { zh: '西北', en: 'Northwest' },
  ne: { zh: '东北', en: 'Northeast' },
  sw: { zh: '西南', en: 'Southwest' },
  se: { zh: '东南', en: 'Southeast' },
  w: { zh: '正西', en: 'West' },
  e: { zh: '正东', en: 'East' }
};

export interface DevMapArchetypeMeta {
  id: DevMapArchetypeId;
  icon: string;
  nameZh: string;
  nameEn: string;
  shortZh: string;
  shortEn: string;
  descZh: string;
  descEn: string;
  mapTheme: MapTheme;
  defaultVoidKind: VoidTerrainKind;
  minDeepSeaTiles: number;
}

export const CONCRETE_DEV_MAP_ARCHETYPES: readonly ConcreteDevMapArchetype[] = [
  'jiange_gorge',
  'guandu_bend',
  'qishan_ridge',
  'hanzhong_basin',
  'chibi_shoals',
  'yiling_forests'
] as const;

export const DEV_MAP_ARCHETYPES: readonly DevMapArchetypeMeta[] = [
  {
    id: 'random',
    icon: '🎲',
    nameZh: '随机古战图',
    nameEn: 'Random War Map',
    shortZh: '每局随机',
    shortEn: 'Random',
    descZh: '每局随机生成沧海环抱的 12×20 不规则三国古战大陆，敌我随机落位半岛迷雾。',
    descEn: 'Generates an irregular 12x20 sea-bound Three Kingdoms continent with unknown spawn peninsulas.',
    mapTheme: 'frontier_bastion',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 45
  },
  {
    id: 'jiange_gorge',
    icon: '⛰',
    nameZh: '剑阁葫芦峡',
    nameEn: 'Jiange Hourglass Gorge',
    shortZh: '剑阁峡',
    shortEn: 'Jiange',
    descZh: '浩瀚沧海外环群山绝壁，中段蜂腰葫芦峡口夹峙剑门要隘，一夫当关！',
    descEn: 'Sea-bound coastal cliffs pinch the landmass into a dramatic hourglass gorge at Jiange Pass.',
    mapTheme: 'mountain_valley',
    defaultVoidKind: 'cliff',
    minDeepSeaTiles: 36
  },
  {
    id: 'guandu_bend',
    icon: '🌊',
    nameZh: '官渡曲水渡',
    nameEn: 'Guandu River Bend',
    shortZh: '官渡渡',
    shortEn: 'Guandu',
    descZh: '渤海沧涛切入深湾，黄河曲水斜贯半岛，白马与延津双桥连通乌巢粮道。',
    descEn: 'Bohai ocean inlets frame a sweeping Yellow River peninsula with twin tactical bridge crossings.',
    mapTheme: 'loess_pass',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 56
  },
  {
    id: 'qishan_ridge',
    icon: '🏔',
    nameZh: '祁山双峰道',
    nameEn: 'Qishan Twin Passes',
    shortZh: '祁山道',
    shortEn: 'Qishan',
    descZh: '四面沧海环抱不规则半岛，中央祁山绝壁雄峙，将战局劈分为北岭街亭与南谷卤城。',
    descEn: 'An ocean-ringed irregular continent split by the central Mt. Qishan massif into twin flanking roads.',
    mapTheme: 'frontier_bastion',
    defaultVoidKind: 'cliff',
    minDeepSeaTiles: 38
  },
  {
    id: 'hanzhong_basin',
    icon: '🔥',
    nameZh: '汉中斜谷道',
    nameEn: 'Hanzhong Slanted Valley',
    shortZh: '汉中谷',
    shortEn: 'Hanzhong',
    descZh: '沧海深湾切出斜向山海走廊，北崖南涧错落挟持褒斜古道与定军制高点。',
    descEn: 'Deep ocean coves, northern cliffs, and southern ravines carve a bold diagonal mountain corridor.',
    mapTheme: 'mountain_valley',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 50
  },
  {
    id: 'chibi_shoals',
    icon: '⚓',
    nameZh: '赤壁江洲营',
    nameEn: 'Chibi River Archipelago',
    shortZh: '赤壁洲',
    shortEn: 'Chibi',
    descZh: '东海怒涛与大江深湾切出群岛岸线，江心芦苇沙洲星罗棋布，火攻连舟绝佳战局！',
    descEn: 'Surrounding seas and deep inlets sculpt a Yangtze archipelago of reed fire-ambush islands.',
    mapTheme: 'yangtze_river',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 64
  },
  {
    id: 'yiling_forests',
    icon: '🌲',
    nameZh: '夷陵连营谷',
    nameEn: 'Yiling Serpentine Ravines',
    shortZh: '夷陵谷',
    shortEn: 'Yiling',
    descZh: '沧海半岛内嵌三折密林深涧，蜿蜒蛇形谷道暗藏七百里火油伏击口袋。',
    descEn: 'A jagged sea-bound peninsula indented by interlocking forested ravines and fire-ambush trails.',
    mapTheme: 'frontier_bastion',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 50
  }
] as const;

export const DEV_MAP_ARCHETYPE_MAP: Record<DevMapArchetypeId, DevMapArchetypeMeta> =
  Object.fromEntries(DEV_MAP_ARCHETYPES.map((m) => [m.id, m])) as Record<
    DevMapArchetypeId,
    DevMapArchetypeMeta
  >;

export function isDevMapArchetypeId(val: unknown): val is DevMapArchetypeId {
  return typeof val === 'string' && val in DEV_MAP_ARCHETYPE_MAP;
}

export function isConcreteDevMapArchetype(val: unknown): val is ConcreteDevMapArchetype {
  return (
    typeof val === 'string' &&
    (CONCRETE_DEV_MAP_ARCHETYPES as readonly string[]).includes(val)
  );
}

export function isSpawnCornerId(val: unknown): val is SpawnCornerId {
  return typeof val === 'string' && val in SPAWN_CORNER_META;
}

/**
 * Deterministic Mulberry32 PRNG for reproducible 2D sea-bound historical war maps
 * across solo restarts and P2P Host/Guest sessions.
 */
export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomDevMapSeed(): number {
  return (Math.floor(Math.random() * 0xffff) + 1) >>> 0;
}

export function formatMapSeed(seed: number): string {
  const s = seed >>> 0;
  const folded = s > 0xffff ? ((s ^ (s >>> 16)) & 0xffff) : s;
  return folded.toString(16).toUpperCase().padStart(4, '0');
}

export function isTilePassableForGround(tile: TileState | undefined): boolean {
  return Boolean(tile && tile.playable !== false && tile.terrain !== 'mountain');
}

// ==================== Internal 2D Grid & Coastal Noise Helpers ====================

interface DraftGrid {
  rows: number;
  cols: number;
  playable: boolean[][];
  voidKinds: (VoidTerrainKind | null)[][];
  terrains: TerrainType[][];
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function clampRow(row: number, rows = DEV_MAP_ROWS): number {
  return Math.max(0, Math.min(rows - 1, row));
}

function clampCol(col: number, cols = DEV_MAP_COLS): number {
  return Math.max(0, Math.min(cols - 1, col));
}

function dist2d(r1: number, c1: number, r2: number, c2: number): number {
  return Math.hypot(r1 - r2, c1 - c2);
}

function isBorderCell(r: number, c: number, rows: number, cols: number): boolean {
  return r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
}

function createDraftGrid(rows: number, cols: number): DraftGrid {
  return {
    rows,
    cols,
    playable: Array.from({ length: rows }, () => Array.from({ length: cols }, () => true)),
    voidKinds: Array.from({ length: rows }, () => Array.from({ length: cols }, () => null)),
    terrains: Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => 'plain' as TerrainType)
    )
  };
}

function carveVoidSafe(
  grid: DraftGrid,
  row: number,
  col: number,
  kind: VoidTerrainKind,
  spawns: readonly DevBaseAnchor[],
  minSpawnClearance = 2.45
): void {
  if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return;
  for (const sp of spawns) {
    if (dist2d(row, col, sp.row, sp.col) <= minSpawnClearance) return;
  }
  grid.playable[row][col] = false;
  grid.voidKinds[row][col] = kind;
  grid.terrains[row][col] = 'plain';
}

function restorePlayable(
  grid: DraftGrid,
  row: number,
  col: number,
  terrain: TerrainType = 'plain'
): void {
  if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return;
  grid.playable[row][col] = true;
  grid.voidKinds[row][col] = null;
  grid.terrains[row][col] = terrain;
}

function setTerrainSafe(
  grid: DraftGrid,
  row: number,
  col: number,
  terrain: TerrainType,
  spawns: readonly DevBaseAnchor[]
): void {
  if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return;
  if (!grid.playable[row][col]) return;
  if (terrain === 'water' || terrain === 'mountain') {
    for (const sp of spawns) {
      if (dist2d(row, col, sp.row, sp.col) <= 2.35) return;
    }
  } else {
    for (const sp of spawns) {
      if (row === sp.row && col === sp.col) return;
    }
  }
  grid.terrains[row][col] = terrain;
}

function isPassable(grid: DraftGrid, row: number, col: number): boolean {
  if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return false;
  return grid.playable[row][col] && grid.terrains[row][col] !== 'mountain';
}

function isBuildableCell(grid: DraftGrid, row: number, col: number): boolean {
  if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return false;
  if (!grid.playable[row][col]) return false;
  const t = grid.terrains[row][col];
  return t === 'plain' || t === 'highland' || t === 'grass_oil';
}

function countVoidCells(grid: DraftGrid): number {
  let n = 0;
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      if (!grid.playable[r][c]) n++;
    }
  }
  return n;
}

function countDeepSeaCells(grid: DraftGrid): number {
  let n = 0;
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      if (!grid.playable[r][c] && grid.voidKinds[r][c] === 'deep_sea') n++;
    }
  }
  return n;
}

function countPlayableNeighbors(grid: DraftGrid, r: number, c: number): number {
  let n = 0;
  for (const [dr, dc] of [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0]
  ]) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < grid.rows && nc >= 0 && nc < grid.cols && grid.playable[nr][nc]) {
      n++;
    }
  }
  return n;
}

function hasNeighborVoidKind(grid: DraftGrid, r: number, c: number, kind: VoidTerrainKind): boolean {
  for (const [dr, dc] of [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0]
  ]) {
    const nr = r + dr;
    const nc = c + dc;
    if (
      nr >= 0 &&
      nr < grid.rows &&
      nc >= 0 &&
      nc < grid.cols &&
      !grid.playable[nr][nc] &&
      grid.voidKinds[nr][nc] === kind
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Deterministic 3-octave harmonic coastal noise returning values in roughly [-1, +1].
 */
interface CoastNoiseParams {
  p1: number;
  p2: number;
  p3: number;
  f1r: number;
  f1c: number;
  f2r: number;
  f2c: number;
}

function createCoastNoise(rng: () => number): CoastNoiseParams {
  return {
    p1: rng() * Math.PI * 2,
    p2: rng() * Math.PI * 2,
    p3: rng() * Math.PI * 2,
    f1r: 0.52 + rng() * 0.24,
    f1c: 0.36 + rng() * 0.18,
    f2r: 1.05 + rng() * 0.35,
    f2c: 0.78 + rng() * 0.28
  };
}

function sampleCoastNoise(n: CoastNoiseParams, r: number, c: number): number {
  const o1 = Math.sin(r * n.f1r + c * n.f1c + n.p1);
  const o2 = Math.cos(r * n.f2r - c * n.f2c + n.p2) * 0.55;
  const o3 = Math.sin((r * 1.45 + c * 1.15) + n.p3) * 0.28;
  return (o1 + o2 + o3) / 1.83;
}

// ==================== Inland Peninsula Random Spawn Rolling ====================

const WEIGHTED_SPAWN_PAIRS: ReadonlyArray<{
  pair: [SpawnCornerId, SpawnCornerId];
  weight: number;
}> = [
  { pair: ['nw', 'se'], weight: 21 },
  { pair: ['se', 'nw'], weight: 21 },
  { pair: ['ne', 'sw'], weight: 21 },
  { pair: ['sw', 'ne'], weight: 21 },
  { pair: ['w', 'e'], weight: 8 },
  { pair: ['e', 'w'], weight: 8 }
];

/**
 * Places starting citadels slightly inland (rows 2..3 / rows-4..rows-3,
 * cols 2..4 / cols-5..cols-3) so the impassable ocean organically wraps
 * BEHIND and AROUND coastal bases like historic Chinese peninsulas!
 */
function rollInlandSpawnAnchor(
  corner: SpawnCornerId,
  rows: number,
  cols: number,
  rng: () => number
): DevBaseAnchor {
  let row = 2;
  let col = 3;
  switch (corner) {
    case 'nw':
      row = randInt(rng, 2, 3);
      col = randInt(rng, 2, 4);
      break;
    case 'ne':
      row = randInt(rng, 2, 3);
      col = cols - 1 - randInt(rng, 2, 4);
      break;
    case 'sw':
      row = rows - 1 - randInt(rng, 2, 3);
      col = randInt(rng, 2, 4);
      break;
    case 'se':
      row = rows - 1 - randInt(rng, 2, 3);
      col = cols - 1 - randInt(rng, 2, 4);
      break;
    case 'w':
      row = randInt(rng, 5, 6);
      col = randInt(rng, 2, 4);
      break;
    case 'e':
      row = randInt(rng, 5, 6);
      col = cols - 1 - randInt(rng, 2, 4);
      break;
  }
  const meta = SPAWN_CORNER_META[corner];
  return {
    corner,
    row: clampRow(row, rows),
    col: clampCol(col, cols),
    labelZh: meta.zh,
    labelEn: meta.en
  };
}

function rollSpawnPair(
  rows: number,
  cols: number,
  rng: () => number
): { playerSpawn: DevBaseAnchor; rivalSpawn: DevBaseAnchor } {
  const totalW = WEIGHTED_SPAWN_PAIRS.reduce((sum, item) => sum + item.weight, 0);
  let pick = rng() * totalW;
  let chosen: [SpawnCornerId, SpawnCornerId] = ['nw', 'se'];
  for (const item of WEIGHTED_SPAWN_PAIRS) {
    pick -= item.weight;
    if (pick <= 0) {
      chosen = item.pair;
      break;
    }
  }
  return {
    playerSpawn: rollInlandSpawnAnchor(chosen[0], rows, cols, rng),
    rivalSpawn: rollInlandSpawnAnchor(chosen[1], rows, cols, rng)
  };
}

// ==================== 2D Pathfinding & BFS Connectivity ====================

function findWeightedPath2D(
  grid: DraftGrid,
  startRow: number,
  startCol: number,
  goalRow: number,
  goalCol: number,
  extraPenalty?: (r: number, c: number) => number
): Array<{ col: number; row: number }> {
  const { rows, cols } = grid;
  const total = rows * cols;
  const dist = new Float64Array(total);
  dist.fill(Infinity);
  const prev = new Int32Array(total);
  prev.fill(-1);
  const visited = new Uint8Array(total);

  const idx = (r: number, c: number) => r * cols + c;
  const startIdx = idx(startRow, startCol);
  const goalIdx = idx(goalRow, goalCol);
  dist[startIdx] = 0;

  const dirs: ReadonlyArray<[number, number]> = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0]
  ];

  for (let iter = 0; iter < total; iter++) {
    let bestU = -1;
    let bestD = Infinity;
    for (let i = 0; i < total; i++) {
      if (!visited[i] && dist[i] < bestD) {
        bestD = dist[i];
        bestU = i;
      }
    }
    if (bestU === -1 || bestU === goalIdx) break;
    visited[bestU] = 1;

    const r = Math.floor(bestU / cols);
    const c = bestU % cols;

    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const v = idx(nr, nc);
      if (visited[v]) continue;

      let tileCost = 1.0;
      if (!grid.playable[nr][nc]) {
        // Heavily penalize carving outer ocean borders so roads stay naturally inland
        tileCost = isBorderCell(nr, nc, rows, cols) ? 260 : 95;
      } else {
        const t = grid.terrains[nr][nc];
        if (t === 'mountain') tileCost = 28;
        else if (t === 'water') tileCost = 2.0;
        else if (t === 'highland') tileCost = 1.25;
        else if (t === 'grass_oil') tileCost = 1.08;
      }

      const penalty = extraPenalty ? extraPenalty(nr, nc) : 0;
      const nd = bestD + tileCost + penalty;
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = bestU;
      }
    }
  }

  const pts: Array<{ col: number; row: number }> = [];
  let cur = goalIdx;
  while (cur !== -1) {
    pts.push({ row: Math.floor(cur / cols), col: cur % cols });
    if (cur === startIdx) break;
    cur = prev[cur];
  }
  pts.reverse();
  return pts;
}

function stitchRoad2D(
  grid: DraftGrid,
  start: { row: number; col: number },
  waypoint: { row: number; col: number },
  end: { row: number; col: number },
  extraPenalty?: (r: number, c: number) => number
): Array<{ col: number; row: number }> {
  const leg1 = findWeightedPath2D(grid, start.row, start.col, waypoint.row, waypoint.col, extraPenalty);
  const leg2 = findWeightedPath2D(grid, waypoint.row, waypoint.col, end.row, end.col, extraPenalty);
  if (leg1.length === 0) return leg2;
  if (leg2.length === 0) return leg1;
  return [...leg1, ...leg2.slice(1)];
}

function computeReachableFromAnchor(grid: DraftGrid, anchor: { row: number; col: number }): boolean[][] {
  const { rows, cols } = grid;
  const seen = Array.from({ length: rows }, () => Array.from({ length: cols }, () => false));
  if (!isPassable(grid, anchor.row, anchor.col)) return seen;

  const queue: Array<[number, number]> = [[anchor.row, anchor.col]];
  seen[anchor.row][anchor.col] = true;

  const dirs: ReadonlyArray<[number, number]> = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0]
  ];

  let head = 0;
  while (head < queue.length) {
    const [r, c] = queue[head++];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (seen[nr][nc] || !isPassable(grid, nr, nc)) continue;
      seen[nr][nc] = true;
      queue.push([nr, nc]);
    }
  }
  return seen;
}

/**
 * Multi-octave deterministic sea-bound coastal erosion:
 * Wraps the 12x20 continent in surrounding impassable ocean (`deep_sea`),
 * carves sweeping bays & inlets into unoccupied corners and flanks, and leaves
 * jagged coastal capes & peninsulas so NO outer border looks like a flat rectangle.
 */
function carveSeaBoundContinentCoast(
  grid: DraftGrid,
  spawns: readonly DevBaseAnchor[],
  rng: () => number,
  opts?: {
    coastalErosion?: number; // 0.85..1.25
    outerCliffBorderBias?: number; // 0..0.45 for alpine coast archetypes
    bayCount?: number; // 2..4 deep biting coastal coves
  }
): void {
  const { rows, cols } = grid;
  const erosion = opts?.coastalErosion ?? 1.0;
  const cliffBias = opts?.outerCliffBorderBias ?? 0;
  const bayCount = opts?.bayCount ?? 3;
  const noise = createCoastNoise(rng);

  // 1. Wrap ALL 4 outer borders in ocean (`deep_sea`) / coastal cliff — leaving only
  //    scattered natural rocky headlands (1..3 cells) where noise peaks cleanly!
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isBorderCell(r, c, rows, cols)) continue;
      const nVal = sampleCoastNoise(noise, r, c);
      const isCorner = (r === 0 || r === rows - 1) && (c === 0 || c === cols - 1);
      // Corners are ALWAYS sea; occasional promontory cap touches border if noise is very high
      if (!isCorner && nVal > 0.62 / erosion && rng() < 0.45) {
        continue;
      }
      const kind: VoidTerrainKind =
        cliffBias > 0 && (r === 0 || r === rows - 1) && nVal > 0.15 && rng() < cliffBias
          ? 'cliff'
          : 'deep_sea';
      grid.playable[r][c] = false;
      grid.voidKinds[r][c] = kind;
      grid.terrains[r][c] = 'plain';
    }
  }

  // 2. Second-ring organic coastal erosion using multi-octave noise + radial island falloff
  const centerR = (rows - 1) / 2;
  const centerC = (cols - 1) / 2;
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const nr = (r - centerR) / (rows * 0.48);
      const nc = (c - centerC) / (cols * 0.48);
      const radial = Math.hypot(nr, nc);
      const nVal = sampleCoastNoise(noise, r, c);
      const threshold = 1.08 / erosion + nVal * 0.32;
      if (radial > threshold) {
        const kind: VoidTerrainKind =
          cliffBias > 0 && nVal > 0.25 && rng() < cliffBias ? 'cliff' : 'deep_sea';
        carveVoidSafe(grid, r, c, kind, spawns, 2.45);
      }
    }
  }

  // 3. Strongly carve unoccupied map quadrants into sweeping ocean bays/gulfs
  const quadrantCenters: Array<[number, number]> = [
    [0.8, 1.2],
    [0.8, cols - 2.2],
    [rows - 1.8, 1.2],
    [rows - 1.8, cols - 2.2]
  ];
  for (const [qr, qc] of quadrantCenters) {
    const occupied = spawns.some((sp) => dist2d(qr, qc, sp.row, sp.col) <= 4.8);
    if (occupied) continue;
    const bayRadius = (3.0 + rng() * 1.15) * erosion;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const d = dist2d(r, c, qr, qc);
        const jitter = sampleCoastNoise(noise, r * 1.2, c * 1.2) * 0.75;
        if (d <= bayRadius + jitter) {
          carveVoidSafe(grid, r, c, 'deep_sea', spawns, 2.55);
        }
      }
    }
  }

  // 4. Carve `bayCount` jagged ocean inlets biting 2..3 tiles inward from random coastal edges
  for (let b = 0; b < bayCount; b++) {
    const edge = b % 4;
    let br = 0;
    let bc = 0;
    if (edge === 0) {
      br = 1;
      bc = randInt(rng, 5, cols - 6);
    } else if (edge === 1) {
      br = rows - 2;
      bc = randInt(rng, 5, cols - 6);
    } else if (edge === 2) {
      br = randInt(rng, 3, rows - 4);
      bc = 1;
    } else {
      br = randInt(rng, 3, rows - 4);
      bc = cols - 2;
    }
    const rad = 1.6 + rng() * 0.95;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (dist2d(r, c, br, bc) <= rad + sampleCoastNoise(noise, r, c) * 0.45) {
          carveVoidSafe(grid, r, c, 'deep_sea', spawns, 2.55);
        }
      }
    }
  }
}

// ==================== 6 Sea-Bound Irregular Historical Continent Archetypes ====================

interface ArchetypeBlueprint {
  grid: DraftGrid;
  playerSpawn: DevBaseAnchor;
  rivalSpawn: DevBaseAnchor;
  outpostTargets: Array<{ row: number; col: number; label: string }>;
  landmarks: MapLandmark[];
  subtitleZh: string;
  subtitleEn: string;
  defaultVoidKind: VoidTerrainKind;
  minDeepSeaTiles: number;
}

function buildJiangeGorgeSea2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = DEV_MAP_COLS;
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveSeaBoundContinentCoast(grid, spawns, rng, {
    coastalErosion: 0.92,
    outerCliffBorderBias: 0.35,
    bayCount: 2
  });

  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);
  const midR = Math.floor(rows / 2) + randInt(rng, -1, 0);
  const gorgeHalfW = randInt(rng, 2, 3);

  // Towering hourglass sheer cliff walls pinching north & south into Jiange canyon
  for (let c = midC - gorgeHalfW; c <= midC + gorgeHalfW; c++) {
    const depthN = Math.abs(c - midC) <= 1 ? 4 : 3;
    const depthS = Math.abs(c - midC) <= 1 ? 4 : 3;
    for (let r = 1; r < depthN; r++) carveVoidSafe(grid, r, c, 'cliff', spawns, 2.55);
    for (let r = rows - depthS; r < rows - 1; r++) carveVoidSafe(grid, r, c, 'cliff', spawns, 2.55);
  }

  // Flanking highland archer perches overlooking the canyon mouths
  for (const [r, c] of [
    [midR - 1, midC - gorgeHalfW - 1],
    [midR + 1, midC - gorgeHalfW - 1],
    [midR - 1, midC + gorgeHalfW + 1],
    [midR + 1, midC + gorgeHalfW + 1],
    [3, 5],
    [8, cols - 6]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns);
  }

  setTerrainSafe(grid, clampRow(midR - 1, rows), midC, 'mountain', spawns);
  setTerrainSafe(grid, clampRow(midR + 2, rows), clampCol(midC + 1, cols), 'mountain', spawns);
  for (let c = midC - 2; c <= midC + 2; c++) {
    setTerrainSafe(grid, midR, clampCol(c, cols), 'grass_oil', spawns);
    if (rng() < 0.55) setTerrainSafe(grid, clampRow(midR + 1, rows), clampCol(c, cols), 'grass_oil', spawns);
  }

  const outpostTargets = [
    { row: midR, col: midC, label: '剑门险隘' },
    { row: 3, col: clampCol(midC - 4, cols), label: '翠云哨台' },
    { row: 8, col: clampCol(midC + 4, cols), label: '白水关口' },
    { row: clampRow(midR + 1, rows), col: clampCol(midC - 4, cols), label: '昭化古寨' },
    { row: clampRow(midR - 2, rows), col: clampCol(midC + 4, cols), label: '桔柏津渡' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: midC, nameZh: '剑门险隘', nameEn: 'Jiange Pass', kind: 'pass' },
    { row: 3, col: clampCol(midC - 4, cols), nameZh: '翠云高台', nameEn: 'Cuiyun Ridge', kind: 'peak' },
    { row: 8, col: clampCol(midC + 4, cols), nameZh: '白水关口', nameEn: 'Baishui Gate', kind: 'pass' },
    { row: midR, col: 4, nameZh: '昭化西原', nameEn: 'Zhaohua Basin', kind: 'basin' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '沧海群山夹峙中央葫芦险峡，控制剑门要隘即可一夫当关！',
    subtitleEn: 'Sea-bound cliffs pinch the irregular continent into a dramatic hourglass gorge at Jiange Pass.',
    defaultVoidKind: 'cliff',
    minDeepSeaTiles: 36
  };
}

function buildGuanduBendSea2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = DEV_MAP_COLS;
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveSeaBoundContinentCoast(grid, spawns, rng, {
    coastalErosion: 1.05,
    outerCliffBorderBias: 0,
    bayCount: 4
  });

  const flip = rng() < 0.5;
  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);

  // Sweeping deep Yellow River estuary bays cutting inland from Bohai/East Sea
  for (let c = 4; c <= midC; c++) {
    const rOuter = flip ? rows - 2 : 1;
    const rInner = flip ? rows - 3 : 2;
    carveVoidSafe(grid, rOuter, c, 'deep_sea', spawns, 2.55);
    if (c >= 6 && c <= midC - 1) carveVoidSafe(grid, rInner, c, 'deep_water', spawns, 2.7);
  }
  for (let c = midC; c <= cols - 5; c++) {
    const rOuter = flip ? 1 : rows - 2;
    const rInner = flip ? 2 : rows - 3;
    carveVoidSafe(grid, rOuter, c, 'deep_sea', spawns, 2.55);
    if (c >= midC + 1 && c <= cols - 7) carveVoidSafe(grid, rInner, c, 'deep_water', spawns, 2.7);
  }

  // Winding S-curved shallow Yellow River channel cutting cleanly across the peninsula
  for (let r = 1; r < rows - 1; r++) {
    const t = (r - (rows - 1) / 2) / ((rows - 1) / 2);
    const offset = Math.round(Math.sin(t * 1.55) * 2.8 * (flip ? -1 : 1));
    const riverCol = clampCol(midC + offset, cols - 4);
    setTerrainSafe(grid, r, riverCol, 'water', spawns);
    setTerrainSafe(grid, r, clampCol(riverCol + 1, cols - 3), 'water', spawns);
  }

  for (const [r, c] of [
    [3, midC - 4],
    [8, midC + 4],
    [5, midC - 4],
    [6, midC + 4]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns);
  }
  for (const [r, c] of [
    [4, midC + 3],
    [4, midC + 4],
    [7, midC - 3],
    [7, midC - 4],
    [5, midC + 2]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'grass_oil', spawns);
  }

  const upperRiverCol = clampCol(midC + Math.round(Math.sin(-0.55) * 2.8 * (flip ? -1 : 1)), cols - 4);
  const lowerRiverCol = clampCol(midC + Math.round(Math.sin(0.55) * 2.8 * (flip ? -1 : 1)), cols - 4);

  const outpostTargets = [
    { row: 3, col: clampCol(upperRiverCol - 2, cols), label: '白马古渡' },
    { row: 8, col: clampCol(lowerRiverCol + 2, cols), label: '延津浮桥' },
    { row: 5, col: clampCol(midC + 4, cols), label: '乌巢粮坡' },
    { row: 6, col: clampCol(midC - 4, cols), label: '官渡高垒' },
    { row: clampRow(Math.floor(rows / 2), rows), col: clampCol(midC, cols), label: '阳武营盘' }
  ];

  const landmarks: MapLandmark[] = [
    { row: 3, col: upperRiverCol, nameZh: '白马古渡', nameEn: 'Baima Ford', kind: 'ford' },
    { row: 8, col: lowerRiverCol, nameZh: '延津浮桥', nameEn: 'Yanjin Bridge', kind: 'ford' },
    { row: 4, col: clampCol(midC + 4, cols), nameZh: '乌巢粮坡', nameEn: 'Wuchao Depot', kind: 'basin' },
    { row: 7, col: clampCol(midC - 4, cols), nameZh: '官渡古垒', nameEn: 'Guandu Rampart', kind: 'camp' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '渤海沧涛切入半岛深湾，黄河曲水与白马、延津双桥锁钥中原！',
    subtitleEn: 'Ocean bays carve an irregular Yellow River peninsula with twin tactical bridges.',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 56
  };
}

function buildQishanRidgeSea2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = DEV_MAP_COLS;
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveSeaBoundContinentCoast(grid, spawns, rng, {
    coastalErosion: 0.94,
    outerCliffBorderBias: 0.25,
    bayCount: 3
  });

  const midR = Math.floor(rows / 2) + randInt(rng, -1, 0);
  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);

  // Massive interior Mt. Qishan cliff fortress splitting the sea-bound continent into N & S corridors
  for (let r = midR - 2; r <= midR + 2; r++) {
    for (let c = midC - 3; c <= midC + 3; c++) {
      const weightedDist = Math.abs(r - midR) * 1.25 + Math.abs(c - midC) * 0.85;
      if (weightedDist <= 2.95) {
        carveVoidSafe(grid, r, c, 'cliff', spawns, 2.8);
      }
    }
  }

  setTerrainSafe(grid, clampRow(midR - 3, rows), midC, 'highland', spawns);
  setTerrainSafe(grid, clampRow(midR + 3, rows), midC, 'highland', spawns);
  setTerrainSafe(grid, midR, clampCol(midC - 4, cols), 'highland', spawns);
  setTerrainSafe(grid, midR, clampCol(midC + 4, cols), 'highland', spawns);
  setTerrainSafe(grid, clampRow(midR - 2, rows), clampCol(midC - 3, cols), 'mountain', spawns);
  setTerrainSafe(grid, clampRow(midR + 2, rows), clampCol(midC + 3, cols), 'mountain', spawns);

  for (const [r, c] of [
    [2, midC - 1],
    [2, midC + 1],
    [9, midC - 1],
    [9, midC + 1],
    [8, midC - 2],
    [3, midC + 2]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'grass_oil', spawns);
  }

  const outpostTargets = [
    { row: 2, col: midC, label: '街亭高台' },
    { row: 9, col: midC, label: '卤城南道' },
    { row: midR, col: clampCol(midC - 5, cols), label: '西县隘口' },
    { row: midR, col: clampCol(midC + 5, cols), label: '上邽东关' },
    { row: 3, col: clampCol(midC + 4, cols), label: '冀城北寨' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: midC, nameZh: '祁山主峰', nameEn: 'Mt. Qishan', kind: 'peak' },
    { row: 2, col: midC, nameZh: '街亭高台', nameEn: 'Jieting Terrace', kind: 'pass' },
    { row: 9, col: midC, nameZh: '卤城南道', nameEn: 'Lucheng Road', kind: 'basin' },
    { row: midR, col: clampCol(midC - 5, cols), nameZh: '祁山古道', nameEn: 'Qishan Trail', kind: 'pass' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '沧海环抱半岛中央雄峙祁山绝壁，北出街亭、南绕卤城两翼合围！',
    subtitleEn: 'A sea-ringed continent divided by the towering central Mt. Qishan massif into twin passes.',
    defaultVoidKind: 'cliff',
    minDeepSeaTiles: 38
  };
}

function buildHanzhongBasinSea2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = DEV_MAP_COLS;
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  const nwToSe =
    (playerSpawn.row < rows / 2 && playerSpawn.col < cols / 2) ||
    (rivalSpawn.row < rows / 2 && rivalSpawn.col < cols / 2);

  carveSeaBoundContinentCoast(grid, spawns, rng, {
    coastalErosion: 0.96,
    outerCliffBorderBias: 0.1,
    bayCount: 3
  });

  // Bold slanted diagonal cliff (upper flank) and ravine (lower flank) inside the sea-bound landmass
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (!grid.playable[r][c]) continue;
      const nr = r / (rows - 1);
      const nc = c / (cols - 1);
      const signed = nwToSe ? nc - nr : nc + nr - 1;
      const jitter = (rng() - 0.5) * 0.11;
      if (signed + jitter > 0.52) {
        carveVoidSafe(grid, r, c, signed > 0.65 ? 'deep_sea' : 'cliff', spawns, 2.55);
      } else if (signed + jitter < -0.52) {
        carveVoidSafe(grid, r, c, signed < -0.65 ? 'deep_sea' : 'ravine', spawns, 2.55);
      }
    }
  }

  const midR = Math.floor(rows / 2);
  const midC = Math.floor(cols / 2);

  for (const [r, c] of [
    [midR - 2, midC - 1],
    [midR + 2, midC + 1],
    [midR - 1, midC + 2],
    [midR + 1, midC - 2]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns);
  }
  setTerrainSafe(grid, midR - 1, midC - 3, 'mountain', spawns);
  setTerrainSafe(grid, midR + 1, midC + 3, 'mountain', spawns);
  for (let k = -2; k <= 2; k++) {
    setTerrainSafe(
      grid,
      clampRow(midR + Math.round(k * 0.6), rows),
      clampCol(midC + k, cols),
      'grass_oil',
      spawns
    );
  }

  const outpostTargets = [
    { row: midR, col: midC, label: '褒斜栈道' },
    { row: clampRow(midR - 2, rows), col: clampCol(midC - 2, cols), label: '定军高坡' },
    { row: clampRow(midR + 2, rows), col: clampCol(midC + 2, cols), label: '阳平古关' },
    { row: clampRow(midR + 1, rows), col: clampCol(midC - 4, cols), label: '南郑粮谷' },
    { row: clampRow(midR - 1, rows), col: clampCol(midC + 4, cols), label: '米仓古道' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: midC, nameZh: '褒斜栈道', nameEn: 'Baoxie Plank Road', kind: 'pass' },
    { row: clampRow(midR - 2, rows), col: clampCol(midC - 1, cols), nameZh: '定军高坡', nameEn: 'Mt. Dingjun', kind: 'peak' },
    { row: clampRow(midR + 2, rows), col: clampCol(midC + 2, cols), nameZh: '阳平古关', nameEn: 'Yangping Gate', kind: 'pass' },
    { row: clampRow(midR + 1, rows), col: clampCol(midC - 4, cols), nameZh: '南郑盆地', nameEn: 'Nanzheng Basin', kind: 'basin' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '沧海深湾配北崖南涧斜切半岛，沿褒斜栈道与定军高坡展开斜向决战！',
    subtitleEn: 'Ocean bays, northern cliffs, and southern ravines carve a bold diagonal war corridor.',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 50
  };
}

function buildChibiShoalsSea2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = DEV_MAP_COLS;
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  // Dramatic archipelago coastline with wide surrounding oceans & deep bays
  carveSeaBoundContinentCoast(grid, spawns, rng, {
    coastalErosion: 1.12,
    outerCliffBorderBias: 0,
    bayCount: 4
  });

  const midR = Math.floor(rows / 2);
  const midC = Math.floor(cols / 2);

  // Carve 2 interior deep-sea / deep-water straits separating sandbar islands
  for (const [er, ec] of [
    [2, midC - 2],
    [2, midC - 1],
    [3, midC - 2],
    [3, midC - 1],
    [8, midC + 1],
    [8, midC + 2],
    [9, midC + 1],
    [9, midC + 2]
  ]) {
    carveVoidSafe(grid, clampRow(er, rows), clampCol(ec, cols), 'deep_sea', spawns, 2.6);
  }

  const leftCh = clampCol(midC - 4, cols);
  const rightCh = clampCol(midC + 4, cols);
  for (let r = 2; r < rows - 2; r++) {
    setTerrainSafe(grid, r, leftCh, 'water', spawns);
    setTerrainSafe(grid, r, rightCh, 'water', spawns);
  }
  for (let c = leftCh; c <= rightCh; c++) {
    if (rng() < 0.65) setTerrainSafe(grid, 3, c, 'water', spawns);
    if (rng() < 0.65) setTerrainSafe(grid, rows - 4, c, 'water', spawns);
  }

  // Central dry reed sandbar island for iconic Chibi fire attacks
  for (let r = midR - 1; r <= midR + 1; r++) {
    for (let c = midC - 2; c <= midC + 2; c++) {
      restorePlayable(grid, r, c, rng() < 0.65 ? 'grass_oil' : 'plain');
    }
  }
  for (const [r, c] of [
    [4, leftCh - 1],
    [7, leftCh - 1],
    [4, rightCh + 1],
    [7, rightCh + 1]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns);
  }

  const outpostTargets = [
    { row: midR, col: midC, label: '江心沙洲' },
    { row: 3, col: clampCol(midC + 2, cols), label: '乌林芦泽' },
    { row: 8, col: clampCol(midC - 2, cols), label: '赤壁水寨' },
    { row: midR, col: clampCol(leftCh - 1, cols), label: '连舟渡口' },
    { row: midR, col: clampCol(rightCh + 1, cols), label: '华容岸口' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: midC, nameZh: '江心沙洲', nameEn: 'Yangtze Sandbar', kind: 'ford' },
    { row: 3, col: clampCol(midC + 2, cols), nameZh: '乌林芦泽', nameEn: 'Wulin Reed Marsh', kind: 'basin' },
    { row: 6, col: rightCh, nameZh: '铁锁连舟口', nameEn: 'Chained Fleet Gate', kind: 'ford' },
    { row: 8, col: clampCol(midC - 3, cols), nameZh: '赤壁江崖', nameEn: 'Red Cliffs Bluff', kind: 'peak' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '浩瀚沧海与大江深湾切出赤壁群岛，跨浮桥火攻乌林沙洲！',
    subtitleEn: 'Vast surrounding seas and deep inlets sculpt a Yangtze archipelago of fire-ambush islands.',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 64
  };
}

function buildYilingForestsSea2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = DEV_MAP_COLS;
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveSeaBoundContinentCoast(grid, spawns, rng, {
    coastalErosion: 0.98,
    outerCliffBorderBias: 0,
    bayCount: 3
  });

  const flip = rng() < 0.5;
  const b1 = Math.max(5, Math.round(cols * 0.31));
  const b2 = Math.round(cols * 0.52);
  const b3 = Math.min(cols - 6, Math.round(cols * 0.72));

  // 3 interlocking forested ravine chasms winding across the sea-bound peninsula
  for (let r = 1; r <= 5; r++) {
    const rr = flip ? rows - 1 - r : r;
    carveVoidSafe(grid, rr, b1, 'ravine', spawns, 2.55);
    if (r <= 3) carveVoidSafe(grid, rr, b1 - 1, 'ravine', spawns, 2.55);
  }
  for (let r = 6; r < rows - 1; r++) {
    const rr = flip ? rows - 1 - r : r;
    carveVoidSafe(grid, rr, b2, 'ravine', spawns, 2.55);
    if (r >= 8) carveVoidSafe(grid, rr, b2 + 1, 'ravine', spawns, 2.55);
  }
  for (let r = 1; r <= 5; r++) {
    const rr = flip ? rows - 1 - r : r;
    carveVoidSafe(grid, rr, b3, 'ravine', spawns, 2.55);
    if (r <= 3) carveVoidSafe(grid, rr, b3 + 1, 'ravine', spawns, 2.55);
  }

  for (const [r, c] of [
    [6, b1],
    [7, b1 + 1],
    [5, b2],
    [4, b2 - 1],
    [5, b2 + 1],
    [6, b3],
    [7, b3 - 1],
    [3, b2]
  ]) {
    const rr = flip ? rows - 1 - r : r;
    setTerrainSafe(grid, clampRow(rr, rows), clampCol(c, cols), 'grass_oil', spawns);
  }

  for (const [r, c] of [
    [8, b1 - 1],
    [3, b2 + 1],
    [8, b3 + 1],
    [5, b1 + 2]
  ]) {
    const rr = flip ? rows - 1 - r : r;
    setTerrainSafe(grid, clampRow(rr, rows), clampCol(c, cols), 'highland', spawns);
  }

  const outpostTargets = [
    { row: flip ? 6 : 5, col: b2, label: '猇亭林隘' },
    { row: flip ? 4 : 7, col: b1, label: '七百里连营' },
    { row: flip ? 4 : 7, col: b3, label: '夷道林口' },
    { row: flip ? 8 : 3, col: b2, label: '马鞍山坡' },
    { row: flip ? 8 : 3, col: b1, label: '秭归山寨' }
  ];

  const landmarks: MapLandmark[] = [
    { row: flip ? 6 : 5, col: b2, nameZh: '猇亭林隘', nameEn: 'Xiaoting Pass', kind: 'pass' },
    { row: flip ? 4 : 7, col: b1, nameZh: '七百里连营', nameEn: 'Linked Forest Camps', kind: 'basin' },
    { row: flip ? 8 : 3, col: b2, nameZh: '马鞍山坡', nameEn: 'Ma-an Ridge', kind: 'peak' },
    { row: flip ? 4 : 7, col: b3, nameZh: '夷道古寨', nameEn: 'Yidao Stockade', kind: 'camp' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '沧海半岛内嵌三折密林深涧，蜿蜒林道巧布火油连营伏击！',
    subtitleEn: 'A sea-bound peninsula indented by interlocking forest ravines and fire-ambush trails.',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 50
  };
}

// ==================== Strict Anti-Rectangular & Playability Guarantees ====================

function enforceFortifiedCampClearing(grid: DraftGrid, anchor: DevBaseAnchor): number[] {
  const { rows, cols } = grid;

  // Guarantee the 3x3 immediate inland citadel courtyard is open plain ground
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = anchor.row + dr;
      const c = anchor.col + dc;
      if (r >= 1 && r < rows - 1 && c >= 1 && c < cols - 1) {
        restorePlayable(grid, r, c, 'plain');
      }
    }
  }

  // Guarantee >= 16 buildable cells within distance 3.5 (strictly keeping outer ocean borders carved!)
  const candidates: Array<{ r: number; c: number; d: number }> = [];
  let buildable = 0;
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const d = dist2d(r, c, anchor.row, anchor.col);
      if (d <= 3.5) {
        if (isBuildableCell(grid, r, c)) {
          buildable++;
        } else {
          candidates.push({ r, c, d });
        }
      }
    }
  }
  candidates.sort((a, b) => a.d - b.d);
  for (const cell of candidates) {
    if (buildable >= 16) break;
    restorePlayable(grid, cell.r, cell.c, 'plain');
    buildable++;
  }

  restorePlayable(grid, anchor.row, anchor.col, 'plain');

  const campRows: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    const r = anchor.row + dr;
    if (r >= 1 && r < rows - 1 && isPassable(grid, r, anchor.col)) {
      campRows.push(r);
    }
  }
  if (campRows.length === 0) campRows.push(anchor.row);
  return campRows;
}

/**
 * Guarantees ALL 4 outer borders have >= 75% (strictly >= 65%) non-playable ocean/cliff tiles,
 * `deep_sea >= minDeepSeaTiles`, and total carved void cells stay cleanly in `85..130`
 * (leaving 110..155 playable tiles in an organic irregular coastal silhouette).
 */
function enforceSeaBoundSilhouetteAndBudget(
  grid: DraftGrid,
  minDeepSeaTiles: number,
  spawns: readonly DevBaseAnchor[],
  protectedKeys: Set<string>
): void {
  const { rows, cols } = grid;

  // 1. Guarantee each of the 4 outer edges has >= 75% non-playable tiles (ZERO rectangular walls)
  const enforceEdge = (cells: Array<[number, number]>, minVoid: number) => {
    let voidN = 0;
    const playableEdge: Array<{ r: number; c: number; spawnDist: number }> = [];
    for (const [r, c] of cells) {
      if (!grid.playable[r][c]) {
        voidN++;
      } else if (!protectedKeys.has(`${r},${c}`)) {
        const d = Math.min(
          dist2d(r, c, spawns[0].row, spawns[0].col),
          dist2d(r, c, spawns[1].row, spawns[1].col)
        );
        playableEdge.push({ r, c, spawnDist: d });
      }
    }
    if (voidN >= minVoid) return;
    playableEdge.sort((a, b) => b.spawnDist - a.spawnDist);
    for (const cell of playableEdge) {
      if (voidN >= minVoid) break;
      grid.playable[cell.r][cell.c] = false;
      grid.voidKinds[cell.r][cell.c] = 'deep_sea';
      grid.terrains[cell.r][cell.c] = 'plain';
      voidN++;
    }
  };

  const topEdge: Array<[number, number]> = Array.from({ length: cols }, (_, c) => [0, c]);
  const botEdge: Array<[number, number]> = Array.from({ length: cols }, (_, c) => [rows - 1, c]);
  const leftEdge: Array<[number, number]> = Array.from({ length: rows }, (_, r) => [r, 0]);
  const rightEdge: Array<[number, number]> = Array.from({ length: rows }, (_, r) => [r, cols - 1]);

  enforceEdge(topEdge, Math.ceil(cols * 0.75)); // >= 15 of 20
  enforceEdge(botEdge, Math.ceil(cols * 0.75)); // >= 15 of 20
  enforceEdge(leftEdge, Math.ceil(rows * 0.75)); // >= 9 of 12
  enforceEdge(rightEdge, Math.ceil(rows * 0.75)); // >= 9 of 12

  // 2. Ensure deep_sea tile count meets archetype minimum (promoting outer border void tiles first)
  let seaCount = countDeepSeaCells(grid);
  if (seaCount < minDeepSeaTiles) {
    for (let r = 0; r < rows && seaCount < minDeepSeaTiles; r++) {
      for (let c = 0; c < cols && seaCount < minDeepSeaTiles; c++) {
        if (!grid.playable[r][c] && grid.voidKinds[r][c] !== 'deep_sea' && isBorderCell(r, c, rows, cols)) {
          grid.voidKinds[r][c] = 'deep_sea';
          seaCount++;
        }
      }
    }
  }

  // 3. Enforce total void count >= 88 (and deep_sea >= minDeepSeaTiles) by organically
  //    expanding existing coastal bays away from spawns/roads/outposts
  let voidCount = countVoidCells(grid);
  if (voidCount < 88 || seaCount < minDeepSeaTiles) {
    const coveCandidates: Array<{ r: number; c: number; score: number }> = [];
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (!grid.playable[r][c]) continue;
        const key = `${r},${c}`;
        if (protectedKeys.has(key)) continue;
        const minSpawnDist = Math.min(
          dist2d(r, c, spawns[0].row, spawns[0].col),
          dist2d(r, c, spawns[1].row, spawns[1].col)
        );
        if (minSpawnDist <= 3.55) continue;
        const edgeDist = Math.min(r, rows - 1 - r, c, cols - 1 - c);
        const touchesSea = hasNeighborVoidKind(grid, r, c, 'deep_sea') ? 8 : 0;
        coveCandidates.push({
          r,
          c,
          score: touchesSea + minSpawnDist * 1.8 - edgeDist * 4.2
        });
      }
    }
    coveCandidates.sort((a, b) => b.score - a.score);
    for (const cand of coveCandidates) {
      if (voidCount >= 94 && seaCount >= minDeepSeaTiles) break;
      grid.playable[cand.r][cand.c] = false;
      grid.voidKinds[cand.r][cand.c] = 'deep_sea';
      grid.terrains[cand.r][cand.c] = 'plain';
      voidCount++;
      seaCount++;
    }
  }

  // 4. Cap total void count <= 126 (leaving 114..155 playable tiles!) by restoring
  //    innermost non-border void tiles adjacent to playable land without violating deep_sea min
  if (voidCount > 126) {
    const restoreCands: Array<{ r: number; c: number; score: number }> = [];
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (grid.playable[r][c]) continue;
        const edgeDist = Math.min(r, rows - 1 - r, c, cols - 1 - c);
        const playN = countPlayableNeighbors(grid, r, c);
        const isSea = grid.voidKinds[r][c] === 'deep_sea';
        // Prefer restoring interior non-sea voids or innermost sea pockets
        restoreCands.push({
          r,
          c,
          score: edgeDist * 6 + playN * 3 + (isSea ? 0 : 4)
        });
      }
    }
    restoreCands.sort((a, b) => b.score - a.score);
    for (const cand of restoreCands) {
      if (voidCount <= 124) break;
      const isSea = grid.voidKinds[cand.r][cand.c] === 'deep_sea';
      if (isSea && seaCount <= minDeepSeaTiles) continue;
      restorePlayable(grid, cand.r, cand.c, 'plain');
      voidCount--;
      if (isSea) seaCount--;
    }
  }
}

function pickNearestPlayableOutpost2D(
  grid: DraftGrid,
  cand: { row: number; col: number; label: string },
  spawns: readonly DevBaseAnchor[],
  used: Array<{ row: number; col: number }>
): { row: number; col: number; label: string } {
  const { rows, cols } = grid;
  const targetR = Math.max(2, Math.min(rows - 3, cand.row));
  const targetC = Math.max(2, Math.min(cols - 3, cand.col));

  let best: { row: number; col: number; score: number } | null = null;
  for (let r = 2; r < rows - 2; r++) {
    for (let c = 2; c < cols - 2; c++) {
      if (!grid.playable[r][c]) continue;
      const t = grid.terrains[r][c];
      if (t === 'mountain' || t === 'water') continue;
      if (spawns.some((sp) => dist2d(r, c, sp.row, sp.col) < 3.8)) continue;
      if (used.some((u) => dist2d(r, c, u.row, u.col) < 3.0)) continue;
      const d = dist2d(r, c, targetR, targetC);
      if (!best || d < best.score) {
        best = { row: r, col: c, score: d };
      }
    }
  }

  if (best) {
    used.push({ row: best.row, col: best.col });
    return { row: best.row, col: best.col, label: cand.label };
  }

  // Secondary relaxed pass (smaller inter-outpost spacing, strictly avoiding exact duplicates & spawns)
  let fallback: { row: number; col: number; score: number } | null = null;
  for (let r = 2; r < rows - 2; r++) {
    for (let c = 2; c < cols - 2; c++) {
      if (!grid.playable[r][c]) continue;
      const t = grid.terrains[r][c];
      if (t === 'mountain' || t === 'water') continue;
      if (spawns.some((sp) => dist2d(r, c, sp.row, sp.col) < 3.0)) continue;
      if (used.some((u) => u.row === r && u.col === c)) continue;
      const d = dist2d(r, c, targetR, targetC);
      if (!fallback || d < fallback.score) {
        fallback = { row: r, col: c, score: d };
      }
    }
  }
  if (fallback) {
    used.push({ row: fallback.row, col: fallback.col });
    return { row: fallback.row, col: fallback.col, label: cand.label };
  }

  restorePlayable(grid, targetR, targetC, 'plain');
  used.push({ row: targetR, col: targetC });
  return { row: targetR, col: targetC, label: cand.label };
}

function pickWastelandPlotsNearSpawn(
  grid: DraftGrid,
  anchor: DevBaseAnchor,
  roadSet: Set<string>,
  forbiddenSet: Set<string>,
  rng: () => number
): Array<{ row: number; col: number }> {
  const { rows, cols } = grid;
  const candidates: Array<{ row: number; col: number; priority: number }> = [];

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (r === anchor.row && c === anchor.col) continue;
      if (!grid.playable[r][c]) continue;
      const t = grid.terrains[r][c];
      if (t === 'water' || t === 'mountain') continue;
      const key = `${r},${c}`;
      if (forbiddenSet.has(key)) continue;

      const d = dist2d(r, c, anchor.row, anchor.col);
      if (d < 1.5 || d > 5.4) continue;

      const offRoadBonus = roadSet.has(key) ? 0 : 12;
      const ringBonus = d >= 1.9 && d <= 4.3 ? 6 : 2;
      candidates.push({ row: r, col: c, priority: offRoadBonus + ringBonus + rng() * 4 });
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);
  const desired = randInt(rng, 7, 8);
  return candidates.slice(0, desired).map(({ row, col }) => ({ row, col }));
}

function pickNeutralExplorationCrates(
  grid: DraftGrid,
  spawns: readonly DevBaseAnchor[],
  reachable: boolean[][],
  usedKeys: Set<string>,
  rng: () => number
): Array<{ row: number; col: number; kind: 'resources' | 'combo' }> {
  const { rows, cols } = grid;
  const candidates: Array<{ row: number; col: number; score: number }> = [];

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (!reachable[r][c] || !grid.playable[r][c]) continue;
      const t = grid.terrains[r][c];
      if (t === 'water' || t === 'mountain') continue;
      const key = `${r},${c}`;
      if (usedKeys.has(key)) continue;

      const d0 = dist2d(r, c, spawns[0].row, spawns[0].col);
      const d1 = dist2d(r, c, spawns[1].row, spawns[1].col);
      if (d0 < 4.2 || d1 < 4.2) continue;

      const coastBonus = hasNeighborVoidKind(grid, r, c, 'deep_sea') ? 4.5 : 1.0;
      candidates.push({ row: r, col: c, score: coastBonus + rng() * 5 });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const desired = randInt(rng, 4, 5);
  const picked: Array<{ row: number; col: number; kind: 'resources' | 'combo' }> = [];

  for (const cand of candidates) {
    if (picked.length >= desired) break;
    if (picked.some((p) => dist2d(p.row, p.col, cand.row, cand.col) < 3.2)) continue;
    picked.push({
      row: cand.row,
      col: cand.col,
      kind: picked.length % 3 === 2 ? 'combo' : 'resources'
    });
  }

  for (const cand of candidates) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => p.row === cand.row && p.col === cand.col)) {
      picked.push({ row: cand.row, col: cand.col, kind: 'resources' });
    }
  }

  return picked;
}

function carvePassableCorridorToTarget(
  grid: DraftGrid,
  from: { row: number; col: number },
  to: { row: number; col: number }
): void {
  let r = from.row;
  let c = from.col;
  while (r !== to.row || c !== to.col) {
    if (r !== to.row && (c === to.col || Math.abs(to.row - r) >= Math.abs(to.col - c))) {
      r += to.row > r ? 1 : -1;
    } else if (c !== to.col) {
      c += to.col > c ? 1 : -1;
    }
    if (!isPassable(grid, r, c)) {
      restorePlayable(grid, r, c, 'plain');
    }
  }
}

function snapLandmarkToReachableLand(
  grid: DraftGrid,
  reachable: boolean[][],
  lm: MapLandmark
): MapLandmark {
  const r0 = Math.max(1, Math.min(grid.rows - 2, lm.row));
  const c0 = Math.max(1, Math.min(grid.cols - 2, lm.col));
  if (lm.kind === 'peak') {
    return { ...lm, row: r0, col: c0 };
  }
  if (reachable[r0]?.[c0]) {
    return { ...lm, row: r0, col: c0 };
  }
  let best: { r: number; c: number; d: number } | null = null;
  for (let r = 1; r < grid.rows - 1; r++) {
    for (let c = 1; c < grid.cols - 1; c++) {
      if (!reachable[r][c]) continue;
      const d = dist2d(r, c, r0, c0);
      if (!best || d < best.d) best = { r, c, d };
    }
  }
  return best ? { ...lm, row: best.r, col: best.c } : { ...lm, row: r0, col: c0 };
}

/**
 * Generates a deterministic, irregular sea-bound 2D RTS Three Kingdoms historical war map
 * (`12 rows × 20 cols`) surrounded by impassable ocean (`deep_sea`) with inland peninsula
 * spawns, guaranteed camp fairness (`>= 14` buildable tiles), anti-rectangular coastlines
 * (`>= 65%` void on all 4 outer edges), 2D BFS reachability across bases/outposts/landmarks,
 * winding military roads, river bridges, reclaimable wastelands, and exploration caches.
 */
export function generateDevBattleMap(
  archetype: DevMapArchetypeId = 'random',
  seed?: number
): DevGeneratedMap {
  const cleanSeed = (
    seed !== undefined && Number.isFinite(seed) ? Math.floor(seed) : randomDevMapSeed()
  ) >>> 0;
  const rng = createSeededRng(cleanSeed);

  const concrete: ConcreteDevMapArchetype = isConcreteDevMapArchetype(archetype)
    ? archetype
    : CONCRETE_DEV_MAP_ARCHETYPES[Math.floor(rng() * CONCRETE_DEV_MAP_ARCHETYPES.length)];

  let bp: ArchetypeBlueprint;
  switch (concrete) {
    case 'jiange_gorge':
      bp = buildJiangeGorgeSea2D(rng);
      break;
    case 'guandu_bend':
      bp = buildGuanduBendSea2D(rng);
      break;
    case 'qishan_ridge':
      bp = buildQishanRidgeSea2D(rng);
      break;
    case 'hanzhong_basin':
      bp = buildHanzhongBasinSea2D(rng);
      break;
    case 'chibi_shoals':
      bp = buildChibiShoalsSea2D(rng);
      break;
    case 'yiling_forests':
      bp = buildYilingForestsSea2D(rng);
      break;
  }

  const meta = DEV_MAP_ARCHETYPE_MAP[concrete];
  const { grid, playerSpawn, rivalSpawn } = bp;
  const spawns = [playerSpawn, rivalSpawn] as const;

  // 1. Guarantee fortified inland camp clearings (>= 16 buildable cells around BOTH spawns)
  const playerCampRows = enforceFortifiedCampClearing(grid, playerSpawn);
  const rivalCampRows = enforceFortifiedCampClearing(grid, rivalSpawn);

  // 2. Place 4..5 guaranteed playable inland neutral territory strongholds (3..5 contract)
  const desiredOutposts = Math.min(bp.outpostTargets.length, randInt(rng, 4, 5));
  const usedOutposts: Array<{ row: number; col: number }> = [];
  const outpostCells = bp.outpostTargets
    .slice(0, desiredOutposts)
    .map((cand) => pickNearestPlayableOutpost2D(grid, cand, spawns, usedOutposts));

  // 3. Extract 2 distinct winding military road routes connecting playerSpawn <-> outposts <-> rivalSpawn
  const wp1 = outpostCells[0];
  const wp2 = outpostCells[1] ?? outpostCells[0];
  const primaryPts = stitchRoad2D(grid, playerSpawn, wp1, rivalSpawn);
  const primarySet = new Set(primaryPts.map((p) => `${p.row},${p.col}`));
  const secondaryPts = stitchRoad2D(grid, playerSpawn, wp2, rivalSpawn, (r, c) =>
    primarySet.has(`${r},${c}`) ? 3.2 : 0
  );

  const roads: MapRoadSegment[] = [
    { points: primaryPts, isPrimary: true },
    { points: secondaryPts, isPrimary: false }
  ];

  const roadKeySet = new Set<string>();
  for (const seg of roads) {
    for (const pt of seg.points) {
      roadKeySet.add(`${pt.row},${pt.col}`);
      if (!grid.playable[pt.row][pt.col] || grid.terrains[pt.row][pt.col] === 'mountain') {
        restorePlayable(grid, pt.row, pt.col, 'plain');
      }
    }
  }

  // 4. Enforce anti-rectangular sea-bound borders (>= 75% void per outer edge),
  //    minimum `deep_sea` budget & total void budget (85..130)
  const outpostKeySet = new Set(outpostCells.map((o) => `${o.row},${o.col}`));
  const protectedKeys = new Set<string>([...roadKeySet, ...outpostKeySet]);
  enforceSeaBoundSilhouetteAndBudget(grid, bp.minDeepSeaTiles, spawns, protectedKeys);

  // Re-assert camp clearings safely inland
  enforceFortifiedCampClearing(grid, playerSpawn);
  enforceFortifiedCampClearing(grid, rivalSpawn);

  // 5. Strict 2D 4-neighbor BFS connectivity validator (self-healing if any target was pinched off)
  let reachable = computeReachableFromAnchor(grid, playerSpawn);
  if (!reachable[rivalSpawn.row][rivalSpawn.col]) {
    carvePassableCorridorToTarget(grid, playerSpawn, rivalSpawn);
    reachable = computeReachableFromAnchor(grid, playerSpawn);
  }
  for (const op of outpostCells) {
    if (!reachable[op.row][op.col]) {
      carvePassableCorridorToTarget(grid, playerSpawn, op);
      reachable = computeReachableFromAnchor(grid, playerSpawn);
    }
  }

  // 5b. Sweep any detached 1-cell unreachable land speckles floating out in the ocean into `deep_sea`
  let currentVoid = countVoidCells(grid);
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      if (
        grid.playable[r][c] &&
        !reachable[r][c] &&
        grid.terrains[r][c] !== 'mountain' &&
        currentVoid < 129
      ) {
        grid.playable[r][c] = false;
        grid.voidKinds[r][c] = 'deep_sea';
        grid.terrains[r][c] = 'plain';
        currentVoid++;
      }
    }
  }

  // 6. Extract deduplicated stone/pontoon bridges wherever roads cross shallow water
  const bridgeMap = new Map<string, { row: number; col: number }>();
  for (const seg of roads) {
    for (const pt of seg.points) {
      if (grid.playable[pt.row][pt.col] && grid.terrains[pt.row][pt.col] === 'water') {
        const key = `${pt.row},${pt.col}`;
        if (!bridgeMap.has(key)) {
          bridgeMap.set(key, { row: pt.row, col: pt.col });
        }
      }
    }
  }
  const bridges = Array.from(bridgeMap.values());

  // 7. Pick 6..8 reclaimable wasteland plots clustered organically near playerSpawn
  const forbiddenForWasteland = new Set<string>([
    ...outpostKeySet,
    `${playerSpawn.row},${playerSpawn.col}`,
    `${rivalSpawn.row},${rivalSpawn.col}`
  ]);
  const wastelandPlots = pickWastelandPlotsNearSpawn(
    grid,
    playerSpawn,
    roadKeySet,
    forbiddenForWasteland,
    rng
  );

  // 8. Pick 3..5 neutral exploration supply caches in coastal valleys & side flanks
  const usedForCrates = new Set<string>([
    ...forbiddenForWasteland,
    ...wastelandPlots.map((w) => `${w.row},${w.col}`)
  ]);
  const neutralCrates = pickNeutralExplorationCrates(grid, spawns, reachable, usedForCrates, rng);

  // 9. Snap non-peak historical landmarks cleanly onto reachable playable tiles
  const landmarks: MapLandmark[] = bp.landmarks.map((lm) =>
    snapLandmarkToReachableLand(grid, reachable, lm)
  );

  return {
    seed: cleanSeed,
    seedCode: formatMapSeed(cleanSeed),
    archetype: concrete,
    nameZh: meta.nameZh,
    nameEn: meta.nameEn,
    subtitleZh: bp.subtitleZh,
    subtitleEn: bp.subtitleEn,
    mapTheme: meta.mapTheme,
    gridRows: grid.rows,
    gridCols: grid.cols,
    playerSpawn,
    rivalSpawn,
    neutralCrates,
    playableMask: grid.playable,
    voidKinds: grid.voidKinds,
    terrains: grid.terrains,
    roads,
    bridges,
    landmarks,
    wastelandPlots,
    outpostCells,
    playerCampRows,
    rivalCampRows
  };
}

/**
 * Convenience helper for P2P Guest sessions: swaps `playerSpawn` <-> `rivalSpawn`
 * (and re-centers local reclaimable `wastelandPlots` around Guest's starting peninsula)
 * while preserving the exact same 12x20 sea-bound continent, coastlines, and outposts!
 */
export function swapDevMapSpawnsForGuest(map: DevGeneratedMap): DevGeneratedMap {
  const rng = createSeededRng((map.seed ^ 0x5a5a5a5a) >>> 0);
  const draft: DraftGrid = {
    rows: map.gridRows,
    cols: map.gridCols,
    playable: map.playableMask,
    voidKinds: map.voidKinds,
    terrains: map.terrains
  };
  const roadSet = new Set<string>();
  for (const seg of map.roads) {
    for (const pt of seg.points) roadSet.add(`${pt.row},${pt.col}`);
  }
  const forbidden = new Set<string>([
    ...map.outpostCells.map((o) => `${o.row},${o.col}`),
    `${map.playerSpawn.row},${map.playerSpawn.col}`,
    `${map.rivalSpawn.row},${map.rivalSpawn.col}`
  ]);
  const guestWastelands = pickWastelandPlotsNearSpawn(
    draft,
    map.rivalSpawn,
    roadSet,
    forbidden,
    rng
  );
  return {
    ...map,
    playerSpawn: map.rivalSpawn,
    rivalSpawn: map.playerSpawn,
    playerCampRows: map.rivalCampRows,
    rivalCampRows: map.playerCampRows,
    wastelandPlots: guestWastelands
  };
}
