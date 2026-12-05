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

export const DEV_MAP_ROWS = 10;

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
    descZh: '每局随机生成 2D 非矩形三国古战大陆，敌我随机落位四角迷雾，自由统军探索决战。',
    descEn: 'Generates a random 2D non-rectangular Three Kingdoms continent with unknown spawn corners every match.',
    mapTheme: 'frontier_bastion',
    defaultVoidKind: 'cliff'
  },
  {
    id: 'jiange_gorge',
    icon: '⛰',
    nameZh: '剑阁葫芦峡',
    nameEn: 'Jiange Hourglass Gorge',
    shortZh: '剑阁峡',
    shortEn: 'Jiange',
    descZh: '群山绝壁夹峙中央葫芦险峡，高坡俯瞰剑门要隘，迂回侧道暗藏奇兵。',
    descEn: 'Towering cliff massifs pinch the continent into a dramatic hourglass gorge around Jiange Pass.',
    mapTheme: 'mountain_valley',
    defaultVoidKind: 'cliff'
  },
  {
    id: 'guandu_bend',
    icon: '🌊',
    nameZh: '官渡曲水渡',
    nameEn: 'Guandu River Bend',
    shortZh: '官渡渡',
    shortEn: 'Guandu',
    descZh: '黄河曲水斜贯南北大陆，深水江湾环抱白马与延津双桥，乌巢粮坡藏于河畔。',
    descEn: 'An S-curved Yellow River channel cuts across the continent with twin bridge crossings and deep bays.',
    mapTheme: 'loess_pass',
    defaultVoidKind: 'deep_water'
  },
  {
    id: 'qishan_ridge',
    icon: '🏔',
    nameZh: '祁山双峰道',
    nameEn: 'Qishan Twin Passes',
    shortZh: '祁山道',
    shortEn: 'Qishan',
    descZh: '巍峨祁山主峰雄踞大陆中央，将战局劈分为北岭街亭与南谷卤城两翼钳击。',
    descEn: 'A massive central cliff massif divides the continent into North Jieting Ridge and South Lucheng Valley.',
    mapTheme: 'frontier_bastion',
    defaultVoidKind: 'cliff'
  },
  {
    id: 'hanzhong_basin',
    icon: '🔥',
    nameZh: '汉中斜谷道',
    nameEn: 'Hanzhong Slanted Valley',
    shortZh: '汉中谷',
    shortEn: 'Hanzhong',
    descZh: '北崖东倾、南涧西折切出斜向盆地栈道，沿褒斜古道争夺定军制高点。',
    descEn: 'Staggered cliffs and forested ravines carve a sweeping diagonal mountain corridor through Hanzhong.',
    mapTheme: 'mountain_valley',
    defaultVoidKind: 'cliff'
  },
  {
    id: 'chibi_shoals',
    icon: '⚓',
    nameZh: '赤壁江洲营',
    nameEn: 'Chibi River Archipelago',
    shortZh: '赤壁洲',
    shortEn: 'Chibi',
    descZh: '大江深湾切出不规则岸线与江心沙洲群岛，浅滩浮桥相连、芦苇火攻暗伏。',
    descEn: 'Deep Yangtze inlets carve irregular coastlines around mid-river sandbars and reed fire-ambush islands.',
    mapTheme: 'yangtze_river',
    defaultVoidKind: 'deep_water'
  },
  {
    id: 'yiling_forests',
    icon: '🌲',
    nameZh: '夷陵连营谷',
    nameEn: 'Yiling Serpentine Ravines',
    shortZh: '夷陵谷',
    shortEn: 'Yiling',
    descZh: '密林深涧交错切出蛇形林道与林间空地，藏匿七百里火油伏击口袋。',
    descEn: 'Interlocking forested ravines carve serpentine trails packed with fire-ambush clearings and sniper ridges.',
    mapTheme: 'frontier_bastion',
    defaultVoidKind: 'ravine'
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
 * Deterministic Mulberry32 PRNG for reproducible 2D historical war maps across
 * solo restarts and P2P Host/Guest sessions.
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

// ==================== Internal 2D Grid & Pathfinding Helpers ====================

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

function clampCol(col: number, cols: number): number {
  return Math.max(0, Math.min(cols - 1, col));
}

function dist2d(r1: number, c1: number, r2: number, c2: number): number {
  return Math.hypot(r1 - r2, c1 - c2);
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
  minSpawnClearance = 2.4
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
      if (dist2d(row, col, sp.row, sp.col) <= 2.3) return;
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

// ==================== Random Spawn Quadrant Rolling ====================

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

function rollSpawnAnchor(
  corner: SpawnCornerId,
  rows: number,
  cols: number,
  rng: () => number
): DevBaseAnchor {
  let row = 1;
  let col = 1;
  switch (corner) {
    case 'nw':
      row = randInt(rng, 1, 2);
      col = randInt(rng, 1, 2);
      break;
    case 'ne':
      row = randInt(rng, 1, 2);
      col = cols - 1 - randInt(rng, 1, 2);
      break;
    case 'sw':
      row = rows - 1 - randInt(rng, 1, 2);
      col = randInt(rng, 1, 2);
      break;
    case 'se':
      row = rows - 1 - randInt(rng, 1, 2);
      col = cols - 1 - randInt(rng, 1, 2);
      break;
    case 'w':
      row = randInt(rng, 4, 5);
      col = randInt(rng, 1, 2);
      break;
    case 'e':
      row = randInt(rng, 4, 5);
      col = cols - 1 - randInt(rng, 1, 2);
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
    playerSpawn: rollSpawnAnchor(chosen[0], rows, cols, rng),
    rivalSpawn: rollSpawnAnchor(chosen[1], rows, cols, rng)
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
        tileCost = 95;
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
 * Organically carves rugged coastal edges & unoccupied corner bays so every 10x16..18
 * continent has a genuinely irregular historical silhouette (zero boxy rectangles).
 */
function carveOrganicContinentCoast(
  grid: DraftGrid,
  voidKind: VoidTerrainKind,
  spawns: readonly DevBaseAnchor[],
  rng: () => number,
  aggressiveness = 1.0
): void {
  const { rows, cols } = grid;

  // 1. Strongly sculpt any unoccupied map corners into sweeping natural bays/cliffs
  const cornerCenters: Array<[number, number]> = [
    [0, 0],
    [0, cols - 1],
    [rows - 1, 0],
    [rows - 1, cols - 1]
  ];
  for (const [cr, cc] of cornerCenters) {
    const occupied = spawns.some((sp) => dist2d(cr, cc, sp.row, sp.col) <= 4.2);
    const radius = occupied ? 1.15 : (2.6 + rng() * 1.1) * aggressiveness;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const d = dist2d(r, c, cr, cc);
        if (d <= radius - 0.15 + rng() * 0.45) {
          carveVoidSafe(grid, r, c, voidKind, spawns, 2.55);
        }
      }
    }
  }

  // 2. Sculpt scalloped organic indentations along outer N/S & W/E perimeter edges
  for (let c = 2; c < cols - 2; c++) {
    const waveN = Math.sin(c * 0.65 + rng() * 0.9);
    const waveS = Math.cos(c * 0.6 + rng() * 0.9);
    if (waveN > 0.28 / aggressiveness) {
      carveVoidSafe(grid, 0, c, voidKind, spawns, 2.5);
      if (waveN > 0.78 && rng() < 0.55) {
        carveVoidSafe(grid, 1, c, voidKind, spawns, 2.6);
      }
    }
    if (waveS > 0.28 / aggressiveness) {
      carveVoidSafe(grid, rows - 1, c, voidKind, spawns, 2.5);
      if (waveS > 0.78 && rng() < 0.55) {
        carveVoidSafe(grid, rows - 2, c, voidKind, spawns, 2.6);
      }
    }
  }

  for (let r = 2; r < rows - 2; r++) {
    if (rng() < 0.36 * aggressiveness) carveVoidSafe(grid, r, 0, voidKind, spawns, 2.5);
    if (rng() < 0.36 * aggressiveness) carveVoidSafe(grid, r, cols - 1, voidKind, spawns, 2.5);
  }
}

// ==================== 6 Distinct 2D Historical Continent Archetypes ====================

interface ArchetypeBlueprint {
  grid: DraftGrid;
  playerSpawn: DevBaseAnchor;
  rivalSpawn: DevBaseAnchor;
  outpostTargets: Array<{ row: number; col: number; label: string }>;
  landmarks: MapLandmark[];
  subtitleZh: string;
  subtitleEn: string;
  defaultVoidKind: VoidTerrainKind;
}

function buildJiangeGorge2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = randInt(rng, 16, 18);
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveOrganicContinentCoast(grid, 'cliff', spawns, rng, 0.95);

  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);
  const midR = Math.floor(rows / 2) + randInt(rng, -1, 0);
  const gorgeHalfW = randInt(rng, 2, 3);

  // Hourglass sheer cliffs pinching from North & South toward the central gorge
  for (let c = midC - gorgeHalfW; c <= midC + gorgeHalfW; c++) {
    const depthN = Math.abs(c - midC) <= 1 ? 3 : 2;
    const depthS = Math.abs(c - midC) <= 1 ? 3 : 2;
    for (let r = 0; r < depthN; r++) carveVoidSafe(grid, r, c, 'cliff', spawns, 2.5);
    for (let r = rows - depthS; r < rows; r++) carveVoidSafe(grid, r, c, 'cliff', spawns, 2.5);
  }

  // Flanking highland sniper ledges overlooking the canyon throat
  for (const [r, c] of [
    [midR - 1, midC - gorgeHalfW - 1],
    [midR + 1, midC - gorgeHalfW - 1],
    [midR - 1, midC + gorgeHalfW + 1],
    [midR + 1, midC + gorgeHalfW + 1],
    [2, 4],
    [7, cols - 5]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns);
  }

  // Interior mountain crag & valley ambush grass_oil
  setTerrainSafe(grid, clampRow(midR - 1, rows), midC, 'mountain', spawns);
  setTerrainSafe(grid, clampRow(midR + 2, rows), clampCol(midC + 1, cols), 'mountain', spawns);
  for (let c = midC - 2; c <= midC + 2; c++) {
    setTerrainSafe(grid, midR, clampCol(c, cols), 'grass_oil', spawns);
    if (rng() < 0.5) setTerrainSafe(grid, clampRow(midR + 1, rows), clampCol(c, cols), 'grass_oil', spawns);
  }

  const outpostTargets = [
    { row: midR, col: midC, label: '剑门险隘' },
    { row: 2, col: clampCol(midC - 4, cols), label: '翠云哨台' },
    { row: 7, col: clampCol(midC + 4, cols), label: '白水关口' },
    { row: clampRow(midR + 1, rows), col: clampCol(midC - 3, cols), label: '昭化古寨' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: midC, nameZh: '剑门险隘', nameEn: 'Jiange Pass', kind: 'pass' },
    { row: 2, col: clampCol(midC - 4, cols), nameZh: '翠云高台', nameEn: 'Cuiyun Ridge', kind: 'peak' },
    { row: 7, col: clampCol(midC + 4, cols), nameZh: '白水关口', nameEn: 'Baishui Gate', kind: 'pass' },
    { row: midR, col: 3, nameZh: '昭化西原', nameEn: 'Zhaohua Basin', kind: 'basin' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '南北绝壁夹峙中央葫芦险峡，穿行剑门要隘或绕高坡伏击！',
    subtitleEn: 'Sheer northern and southern cliffs pinch the 2D continent around Jiange Pass.',
    defaultVoidKind: 'cliff'
  };
}

function buildGuanduBend2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = randInt(rng, 16, 18);
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveOrganicContinentCoast(grid, 'deep_water', spawns, rng, 1.0);

  const flip = rng() < 0.5;
  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);

  // Carve dramatic NW & SE (or NE & SW) Yellow River deep bays along top/bottom margins
  for (let c = 3; c <= midC; c++) {
    const rOuter = flip ? rows - 1 : 0;
    const rInner = flip ? rows - 2 : 1;
    carveVoidSafe(grid, rOuter, c, 'deep_water', spawns, 2.5);
    if (c >= 5 && c <= midC - 1) carveVoidSafe(grid, rInner, c, 'deep_water', spawns, 2.7);
  }
  for (let c = midC; c <= cols - 4; c++) {
    const rOuter = flip ? 0 : rows - 1;
    const rInner = flip ? 1 : rows - 2;
    carveVoidSafe(grid, rOuter, c, 'deep_water', spawns, 2.5);
    if (c >= midC + 1 && c <= cols - 6) carveVoidSafe(grid, rInner, c, 'deep_water', spawns, 2.7);
  }

  // Sweeping S-curved shallow Yellow River channel cutting cleanly across all 10 rows
  for (let r = 0; r < rows; r++) {
    const t = (r - (rows - 1) / 2) / ((rows - 1) / 2); // -1..+1
    const offset = Math.round(Math.sin(t * 1.45) * 2.4 * (flip ? -1 : 1));
    const riverCol = clampCol(midC + offset, cols - 3);
    setTerrainSafe(grid, r, riverCol, 'water', spawns);
    setTerrainSafe(grid, r, clampCol(riverCol + 1, cols - 2), 'water', spawns);
  }

  // Flanking loess bluffs & Wuchao dry-brush supply basin
  for (const [r, c] of [
    [2, midC - 3],
    [7, midC + 3],
    [4, midC - 4],
    [5, midC + 4]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns);
  }
  for (const [r, c] of [
    [3, midC + 3],
    [3, midC + 4],
    [6, midC - 3],
    [6, midC - 4],
    [4, midC + 2]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'grass_oil', spawns);
  }

  const upperRiverCol = clampCol(midC + Math.round(Math.sin(-0.6) * 2.4 * (flip ? -1 : 1)), cols - 4);
  const lowerRiverCol = clampCol(midC + Math.round(Math.sin(0.6) * 2.4 * (flip ? -1 : 1)), cols - 4);

  const outpostTargets = [
    { row: 2, col: clampCol(upperRiverCol - 2, cols), label: '白马古渡' },
    { row: 7, col: clampCol(lowerRiverCol + 2, cols), label: '延津浮桥' },
    { row: 4, col: clampCol(midC + 3, cols), label: '乌巢粮坡' },
    { row: 5, col: clampCol(midC - 3, cols), label: '官渡高垒' }
  ];

  const landmarks: MapLandmark[] = [
    { row: 2, col: upperRiverCol, nameZh: '白马古渡', nameEn: 'Baima Ford', kind: 'ford' },
    { row: 7, col: lowerRiverCol, nameZh: '延津浮桥', nameEn: 'Yanjin Bridge', kind: 'ford' },
    { row: 3, col: clampCol(midC + 4, cols), nameZh: '乌巢粮坡', nameEn: 'Wuchao Depot', kind: 'basin' },
    { row: 6, col: clampCol(midC - 4, cols), nameZh: '官渡古垒', nameEn: 'Guandu Rampart', kind: 'camp' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: 'S形曲水斜贯十行大陆，抢控白马、延津双桥并探寻乌巢粮仓！',
    subtitleEn: 'A sweeping Yellow River bend with deep bays, twin bridges, and Wuchao flanks.',
    defaultVoidKind: 'deep_water'
  };
}

function buildQishanRidge2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = randInt(rng, 16, 18);
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveOrganicContinentCoast(grid, 'cliff', spawns, rng, 0.92);

  const midR = Math.floor(rows / 2) + randInt(rng, -1, 0);
  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);

  // Towering central cliff massif splitting continent into North Ridge & South Valley
  for (let r = midR - 2; r <= midR + 2; r++) {
    for (let c = midC - 2; c <= midC + 2; c++) {
      const manhattan = Math.abs(r - midR) + Math.abs(c - midC);
      if (manhattan <= 3) {
        carveVoidSafe(grid, r, c, 'cliff', spawns, 2.8);
      }
    }
  }

  // Flanking crag peaks & elevated highland watchtowers on North & South passes
  setTerrainSafe(grid, clampRow(midR - 3, rows), midC, 'highland', spawns);
  setTerrainSafe(grid, clampRow(midR + 3, rows), midC, 'highland', spawns);
  setTerrainSafe(grid, midR, clampCol(midC - 3, cols), 'highland', spawns);
  setTerrainSafe(grid, midR, clampCol(midC + 3, cols), 'highland', spawns);
  setTerrainSafe(grid, clampRow(midR - 2, rows), clampCol(midC - 3, cols), 'mountain', spawns);
  setTerrainSafe(grid, clampRow(midR + 2, rows), clampCol(midC + 3, cols), 'mountain', spawns);

  // Dry-grass ambush fields in the valley flanks
  for (const [r, c] of [
    [1, midC - 1],
    [1, midC + 1],
    [8, midC - 1],
    [8, midC + 1],
    [7, midC - 2],
    [2, midC + 2]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'grass_oil', spawns);
  }

  const outpostTargets = [
    { row: 1, col: midC, label: '街亭高台' },
    { row: 8, col: midC, label: '卤城南道' },
    { row: midR, col: clampCol(midC - 4, cols), label: '西县隘口' },
    { row: midR, col: clampCol(midC + 4, cols), label: '上邽东关' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: midC, nameZh: '祁山主峰', nameEn: 'Mt. Qishan', kind: 'peak' },
    { row: 1, col: midC, nameZh: '街亭高台', nameEn: 'Jieting Terrace', kind: 'pass' },
    { row: 8, col: midC, nameZh: '卤城南道', nameEn: 'Lucheng Road', kind: 'basin' },
    { row: midR, col: clampCol(midC - 4, cols), nameZh: '祁山古道', nameEn: 'Qishan Trail', kind: 'pass' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '中央祁山绝壁雄峙，北走街亭、南出卤城双翼钳击敌营！',
    subtitleEn: 'A massive central cliff splits the 2D battlefield into North and South flanking corridors.',
    defaultVoidKind: 'cliff'
  };
}

function buildHanzhongBasin2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = randInt(rng, 16, 18);
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  // Determine diagonal tilt aligned with the spawn vector so corridor flows diagonally!
  const nwToSe =
    (playerSpawn.row < rows / 2 && playerSpawn.col < cols / 2) ||
    (rivalSpawn.row < rows / 2 && rivalSpawn.col < cols / 2);

  carveOrganicContinentCoast(grid, 'cliff', spawns, rng, 0.85);

  // Carve bold opposing diagonal cliff (upper) and forested ravine (lower) mountain walls
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nr = r / (rows - 1); // 0..1
      const nc = c / (cols - 1); // 0..1
      // Signed distance from diagonal corridor axis
      const signed = nwToSe ? nc - nr : nc + nr - 1;
      const jitter = (rng() - 0.5) * 0.12;
      if (signed + jitter > 0.52) {
        carveVoidSafe(grid, r, c, 'cliff', spawns, 2.5);
      } else if (signed + jitter < -0.52) {
        carveVoidSafe(grid, r, c, 'ravine', spawns, 2.5);
      }
    }
  }

  const midR = Math.floor(rows / 2);
  const midC = Math.floor(cols / 2);

  // Dingjun elevated ridges & Baoxie central plank valley
  for (const [r, c] of [
    [midR - 2, midC - 1],
    [midR + 2, midC + 1],
    [midR - 1, midC + 2],
    [midR + 1, midC - 2]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns);
  }
  setTerrainSafe(grid, midR - 1, midC - 2, 'mountain', spawns);
  setTerrainSafe(grid, midR + 1, midC + 2, 'mountain', spawns);
  for (let k = -2; k <= 2; k++) {
    setTerrainSafe(grid, clampRow(midR + Math.round(k * 0.6), rows), clampCol(midC + k, cols), 'grass_oil', spawns);
  }

  const outpostTargets = [
    { row: midR, col: midC, label: '褒斜栈道' },
    { row: clampRow(midR - 2, rows), col: clampCol(midC - 2, cols), label: '定军高坡' },
    { row: clampRow(midR + 2, rows), col: clampCol(midC + 2, cols), label: '阳平古关' },
    { row: clampRow(midR + 1, rows), col: clampCol(midC - 3, cols), label: '南郑粮谷' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: midC, nameZh: '褒斜栈道', nameEn: 'Baoxie Plank Road', kind: 'pass' },
    { row: clampRow(midR - 2, rows), col: clampCol(midC - 1, cols), nameZh: '定军高坡', nameEn: 'Mt. Dingjun', kind: 'peak' },
    { row: clampRow(midR + 2, rows), col: clampCol(midC + 2, cols), nameZh: '阳平古关', nameEn: 'Yangping Gate', kind: 'pass' },
    { row: clampRow(midR + 1, rows), col: clampCol(midC - 3, cols), nameZh: '南郑盆地', nameEn: 'Nanzheng Basin', kind: 'basin' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '北崖南涧斜切汉中盆地，沿褒斜栈道与定军高坡展开斜向大决战！',
    subtitleEn: 'Opposing cliff and ravine walls carve a bold diagonal mountain theater through Hanzhong.',
    defaultVoidKind: 'cliff'
  };
}

function buildChibiShoals2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = randInt(rng, 16, 18);
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveOrganicContinentCoast(grid, 'deep_water', spawns, rng, 1.05);

  const midR = Math.floor(rows / 2);
  const midC = Math.floor(cols / 2);

  // Carve 2 interior deep-river eddy channels to form true river archipelago islands
  for (const [er, ec] of [
    [2, midC - 2],
    [2, midC - 1],
    [3, midC - 2],
    [7, midC + 1],
    [7, midC + 2],
    [6, midC + 2]
  ]) {
    carveVoidSafe(grid, clampRow(er, rows), clampCol(ec, cols), 'deep_water', spawns, 2.6);
  }

  // Shallow Yangtze water channels framing a lush central fire-ambush sandbar island
  const leftCh = clampCol(midC - 3, cols);
  const rightCh = clampCol(midC + 3, cols);
  for (let r = 1; r < rows - 1; r++) {
    setTerrainSafe(grid, r, leftCh, 'water', spawns);
    setTerrainSafe(grid, r, rightCh, 'water', spawns);
  }
  for (let c = leftCh; c <= rightCh; c++) {
    if (rng() < 0.65) setTerrainSafe(grid, 2, c, 'water', spawns);
    if (rng() < 0.65) setTerrainSafe(grid, rows - 3, c, 'water', spawns);
  }

  // Central dry reed sandbar islands (high flammability for classic Chibi fire attacks!)
  for (let r = midR - 1; r <= midR + 1; r++) {
    for (let c = midC - 1; c <= midC + 1; c++) {
      restorePlayable(grid, r, c, rng() < 0.65 ? 'grass_oil' : 'plain');
    }
  }
  // Shore bluffs overlooking the Yangtze channels
  for (const [r, c] of [
    [3, leftCh - 1],
    [6, leftCh - 1],
    [3, rightCh + 1],
    [6, rightCh + 1]
  ]) {
    setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns);
  }

  const outpostTargets = [
    { row: midR, col: midC, label: '江心沙洲' },
    { row: 2, col: clampCol(midC + 2, cols), label: '乌林芦泽' },
    { row: 7, col: clampCol(midC - 2, cols), label: '赤壁水寨' },
    { row: midR, col: clampCol(leftCh - 1, cols), label: '连舟渡口' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: midC, nameZh: '江心沙洲', nameEn: 'Yangtze Sandbar', kind: 'ford' },
    { row: 2, col: clampCol(midC + 2, cols), nameZh: '乌林芦泽', nameEn: 'Wulin Reed Marsh', kind: 'basin' },
    { row: 5, col: rightCh, nameZh: '铁锁连舟口', nameEn: 'Chained Fleet Gate', kind: 'ford' },
    { row: 7, col: clampCol(midC - 3, cols), nameZh: '赤壁江崖', nameEn: 'Red Cliffs Bluff', kind: 'peak' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '大江深湾切出不规则洲岛，跨浮桥夺江心沙洲与乌林芦泽！',
    subtitleEn: 'Deep Yangtze inlets surround central sandbar islands linked by tactical river bridges.',
    defaultVoidKind: 'deep_water'
  };
}

function buildYilingForests2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = randInt(rng, 16, 18);
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveOrganicContinentCoast(grid, 'ravine', spawns, rng, 0.95);

  const flip = rng() < 0.5;
  const b1 = Math.max(4, Math.round(cols * 0.32));
  const b2 = Math.round(cols * 0.52);
  const b3 = Math.min(cols - 5, Math.round(cols * 0.72));

  // 3 interlocking forested ravine fingers carving serpentine S-curves across the 10-row continent
  for (let r = 0; r <= 4; r++) {
    const rr = flip ? rows - 1 - r : r;
    carveVoidSafe(grid, rr, b1, 'ravine', spawns, 2.5);
    if (r <= 2) carveVoidSafe(grid, rr, b1 - 1, 'ravine', spawns, 2.5);
  }
  for (let r = 5; r < rows; r++) {
    const rr = flip ? rows - 1 - r : r;
    carveVoidSafe(grid, rr, b2, 'ravine', spawns, 2.5);
    if (r >= 7) carveVoidSafe(grid, rr, b2 + 1, 'ravine', spawns, 2.5);
  }
  for (let r = 0; r <= 4; r++) {
    const rr = flip ? rows - 1 - r : r;
    carveVoidSafe(grid, rr, b3, 'ravine', spawns, 2.5);
    if (r <= 2) carveVoidSafe(grid, rr, b3 + 1, 'ravine', spawns, 2.5);
  }

  // Dry-timber Seven-Hundred-Li Camps fire ambush pockets along the bends
  for (const [r, c] of [
    [5, b1],
    [6, b1 + 1],
    [4, b2],
    [3, b2 - 1],
    [4, b2 + 1],
    [5, b3],
    [6, b3 - 1],
    [2, b2]
  ]) {
    const rr = flip ? rows - 1 - r : r;
    setTerrainSafe(grid, clampRow(rr, rows), clampCol(c, cols), 'grass_oil', spawns);
  }

  // Highland sniper ridges overlooking forest clearings
  for (const [r, c] of [
    [7, b1 - 1],
    [2, b2 + 1],
    [7, b3 + 1],
    [4, b1 + 2]
  ]) {
    const rr = flip ? rows - 1 - r : r;
    setTerrainSafe(grid, clampRow(rr, rows), clampCol(c, cols), 'highland', spawns);
  }

  const outpostTargets = [
    { row: flip ? 5 : 4, col: b2, label: '猇亭林隘' },
    { row: flip ? 3 : 6, col: b1, label: '七百里连营' },
    { row: flip ? 3 : 6, col: b3, label: '夷道林口' },
    { row: flip ? 7 : 2, col: b2, label: '马鞍山坡' }
  ];

  const landmarks: MapLandmark[] = [
    { row: flip ? 5 : 4, col: b2, nameZh: '猇亭林隘', nameEn: 'Xiaoting Pass', kind: 'pass' },
    { row: flip ? 3 : 6, col: b1, nameZh: '七百里连营', nameEn: 'Linked Forest Camps', kind: 'basin' },
    { row: flip ? 7 : 2, col: b2, nameZh: '马鞍山坡', nameEn: 'Ma-an Ridge', kind: 'peak' },
    { row: flip ? 3 : 6, col: b3, nameZh: '夷道古寨', nameEn: 'Yidao Stockade', kind: 'camp' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    outpostTargets,
    landmarks,
    subtitleZh: '深涧密林三折蜿蜒，率大军穿行林道设火油伏击奇袭敌营！',
    subtitleEn: 'Three interlocking forested ravines wind across the 2D continent with fire-ambush clearings.',
    defaultVoidKind: 'ravine'
  };
}

// ==================== Strict 2D Mathematical Guarantees ====================

function enforceFortifiedCampClearing(grid: DraftGrid, anchor: DevBaseAnchor): number[] {
  const { rows, cols } = grid;

  // Guarantee the 3x3 immediate citadel courtyard is completely open plain ground
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = anchor.row + dr;
      const c = anchor.col + dc;
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        restorePlayable(grid, r, c, 'plain');
      }
    }
  }

  // Ensure >= 17 buildable (plain/highland/grass_oil) cells within Euclidean distance 3.5
  const candidates: Array<{ r: number; c: number; d: number }> = [];
  let buildable = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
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
    if (buildable >= 17) break;
    restorePlayable(grid, cell.r, cell.c, 'plain');
    buildable++;
  }

  // Ensure citadel tile itself is strictly plain & playable
  restorePlayable(grid, anchor.row, anchor.col, 'plain');

  const campRows: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    const r = anchor.row + dr;
    if (r >= 0 && r < rows && isPassable(grid, r, anchor.col)) {
      campRows.push(r);
    }
  }
  if (campRows.length === 0) campRows.push(anchor.row);
  return campRows;
}

function enforceNonRectangularVoidBudget2D(
  grid: DraftGrid,
  defaultVoidKind: VoidTerrainKind,
  spawns: readonly DevBaseAnchor[],
  protectedKeys: Set<string>
): void {
  const { rows, cols } = grid;
  let voidCount = countVoidCells(grid);

  // Ensure at least 28 carved non-rectangular void cells (target >= 34)
  if (voidCount < 28) {
    const rimCandidates: Array<{ r: number; c: number; score: number }> = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!grid.playable[r][c]) continue;
        const key = `${r},${c}`;
        if (protectedKeys.has(key)) continue;
        const minSpawnDist = Math.min(
          dist2d(r, c, spawns[0].row, spawns[0].col),
          dist2d(r, c, spawns[1].row, spawns[1].col)
        );
        if (minSpawnDist <= 3.6) continue;
        const edgeDist = Math.min(r, rows - 1 - r, c, cols - 1 - c);
        if (edgeDist <= 1) {
          rimCandidates.push({ r, c, score: minSpawnDist * 2 - edgeDist * 5 });
        }
      }
    }
    rimCandidates.sort((a, b) => b.score - a.score);
    for (const cand of rimCandidates) {
      if (voidCount >= 34) break;
      grid.playable[cand.r][cand.c] = false;
      grid.voidKinds[cand.r][cand.c] = defaultVoidKind;
      grid.terrains[cand.r][cand.c] = 'plain';
      voidCount++;
    }
  }

  // Cap at 65 void cells so the 2D battlefield stays expansive & maneuverable
  if (voidCount > 65) {
    const restoreCandidates: Array<{ r: number; c: number; score: number }> = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid.playable[r][c]) continue;
        const edgeDist = Math.min(r, rows - 1 - r, c, cols - 1 - c);
        restoreCandidates.push({ r, c, score: edgeDist });
      }
    }
    // Restore innermost excess void tiles first so outer jagged coastline remains dramatic!
    restoreCandidates.sort((a, b) => b.score - a.score);
    for (const cand of restoreCandidates) {
      if (voidCount <= 60) break;
      restorePlayable(grid, cand.r, cand.c, 'plain');
      voidCount--;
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
  const targetR = clampRow(cand.row, rows);
  const targetC = clampCol(cand.col, cols);

  let best: { row: number; col: number; score: number } | null = null;
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (!grid.playable[r][c]) continue;
      const t = grid.terrains[r][c];
      if (t === 'mountain' || t === 'water') continue;
      if (spawns.some((sp) => dist2d(r, c, sp.row, sp.col) < 3.6)) continue;
      if (used.some((u) => dist2d(r, c, u.row, u.col) < 2.8)) continue;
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

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === anchor.row && c === anchor.col) continue;
      if (!grid.playable[r][c]) continue;
      const t = grid.terrains[r][c];
      if (t === 'water' || t === 'mountain') continue;
      const key = `${r},${c}`;
      if (forbiddenSet.has(key)) continue;

      const d = dist2d(r, c, anchor.row, anchor.col);
      if (d < 1.6 || d > 5.2) continue;

      const offRoadBonus = roadSet.has(key) ? 0 : 12;
      const ringBonus = d >= 2.0 && d <= 4.2 ? 6 : 2;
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

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!reachable[r][c] || !grid.playable[r][c]) continue;
      const t = grid.terrains[r][c];
      if (t === 'water' || t === 'mountain') continue;
      const key = `${r},${c}`;
      if (usedKeys.has(key)) continue;

      const d0 = dist2d(r, c, spawns[0].row, spawns[0].col);
      const d1 = dist2d(r, c, spawns[1].row, spawns[1].col);
      if (d0 < 4.0 || d1 < 4.0) continue;

      // Favor exploration valleys / side corners slightly off the direct center line
      const edgeBonus = Math.min(r, rows - 1 - r) <= 2 ? 4 : 1;
      candidates.push({ row: r, col: c, score: edgeBonus + rng() * 5 });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const desired = randInt(rng, 4, 5);
  const picked: Array<{ row: number; col: number; kind: 'resources' | 'combo' }> = [];

  for (const cand of candidates) {
    if (picked.length >= desired) break;
    if (picked.some((p) => dist2d(p.row, p.col, cand.row, cand.col) < 3.0)) continue;
    picked.push({
      row: cand.row,
      col: cand.col,
      kind: picked.length % 3 === 2 ? 'combo' : 'resources'
    });
  }

  // Fallback top-up if spacing was tight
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

/**
 * Generates a deterministic, non-rectangular 2D RTS Three Kingdoms historical war map
 * (`10 rows × 16..18 cols`) with random unknown spawn quadrants, guaranteed fortified
 * camp clearings, 2D BFS connectivity, winding military roads, river bridges, strategic
 * neutral outposts, western/home reclaimable wastelands, and exploration supply caches.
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
      bp = buildJiangeGorge2D(rng);
      break;
    case 'guandu_bend':
      bp = buildGuanduBend2D(rng);
      break;
    case 'qishan_ridge':
      bp = buildQishanRidge2D(rng);
      break;
    case 'hanzhong_basin':
      bp = buildHanzhongBasin2D(rng);
      break;
    case 'chibi_shoals':
      bp = buildChibiShoals2D(rng);
      break;
    case 'yiling_forests':
      bp = buildYilingForests2D(rng);
      break;
  }

  const meta = DEV_MAP_ARCHETYPE_MAP[concrete];
  const { grid, playerSpawn, rivalSpawn } = bp;
  const spawns = [playerSpawn, rivalSpawn] as const;

  // 1. Guarantee >= 17 buildable camp cells around BOTH playerSpawn and rivalSpawn
  const playerCampRows = enforceFortifiedCampClearing(grid, playerSpawn);
  const rivalCampRows = enforceFortifiedCampClearing(grid, rivalSpawn);

  // 2. Place 3..4 guaranteed playable mid-map & flank neutral outposts
  const desiredOutposts = randInt(rng, 3, 4);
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
    primarySet.has(`${r},${c}`) ? 3.0 : 0
  );

  const roads: MapRoadSegment[] = [
    { points: primaryPts, isPrimary: true },
    { points: secondaryPts, isPrimary: false }
  ];

  // Auto-carve any road tile that crossed mountain/void so both routes are 100% passable
  const roadKeySet = new Set<string>();
  for (const seg of roads) {
    for (const pt of seg.points) {
      roadKeySet.add(`${pt.row},${pt.col}`);
      if (!grid.playable[pt.row][pt.col] || grid.terrains[pt.row][pt.col] === 'mountain') {
        restorePlayable(grid, pt.row, pt.col, 'plain');
      }
    }
  }

  // 4. Enforce non-rectangular carved void budget (28..65 cells) protecting spawns, roads & outposts
  const outpostKeySet = new Set(outpostCells.map((o) => `${o.row},${o.col}`));
  const protectedKeys = new Set<string>([...roadKeySet, ...outpostKeySet]);
  enforceNonRectangularVoidBudget2D(grid, bp.defaultVoidKind, spawns, protectedKeys);

  // Re-assert camp clearings after void budget pass
  enforceFortifiedCampClearing(grid, playerSpawn);
  enforceFortifiedCampClearing(grid, rivalSpawn);

  // 5. Strict 2D 4-neighbor BFS connectivity validator (self-healing if any target is sealed)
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

  // 8. Pick 3..5 neutral exploration supply caches in side valleys & unexplored corners
  const usedForCrates = new Set<string>([
    ...forbiddenForWasteland,
    ...wastelandPlots.map((w) => `${w.row},${w.col}`)
  ]);
  const neutralCrates = pickNeutralExplorationCrates(grid, spawns, reachable, usedForCrates, rng);

  // 9. Clamp cartographic landmarks cleanly to grid bounds
  const landmarks: MapLandmark[] = bp.landmarks.map((lm) => ({
    ...lm,
    row: clampRow(lm.row, grid.rows),
    col: clampCol(lm.col, grid.cols)
  }));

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
 * (and re-centers local reclaimable `wastelandPlots` around Guest's starting corner)
 * while keeping the exact same 2D non-rectangular continent layout, bridges, and outposts!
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
