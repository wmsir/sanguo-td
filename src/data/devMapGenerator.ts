import type {
  ConcreteDevMapArchetype,
  DevGeneratedMap,
  DevMapArchetypeId,
  MapLandmark,
  MapRoadSegment,
  MapTheme,
  TerrainType,
  TileState,
  VoidTerrainKind
} from '../types';

export const DEV_MAP_ROWS = 5;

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
    descZh: '每局从六大三国历史非对称古战图中随机抽取并生成全新地形与路网。',
    descEn: 'Randomly generates one of six authentic non-rectangular Three Kingdoms battlefields every match.',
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
    descZh: '东西宽阔盆地夹峙中段三路葫芦险峡，高坡箭楼俯瞰剑门要隘。',
    descEn: 'Wide eastern and western basins pinched by sheer cliffs into a dramatic 3-lane hourglass gorge.',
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
    descZh: '黄河S形曲水斜贯战场，西北东南深水湾环抱白马古渡与延津双桥。',
    descEn: 'An S-curved Yellow River channel with deep bays and twin tactical bridge crossings.',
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
    descZh: '中央绝壁主峰雄踞中场，将战线劈分为北岭栈道与南谷大道两翼夹击。',
    descEn: 'A towering central mountain massif splits the theater into North Ridge and South Valley corridors.',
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
    descZh: '北崖东倾、南谷西折形成的斜向山道，彻底打破水平对称推进格局。',
    descEn: 'A slanted diagonal mountain corridor carved by staggered northern cliffs and southern ravines.',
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
    descZh: '大江深湾切出不规则岸线，江心芦苇沙洲与浅滩火攻阵星罗棋布。',
    descEn: 'Deep Yangtze inlets surround mid-river sandbar islands and reed fire-ambush basins.',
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
    descZh: '南北密林深涧三折交错切出蛇形林道，藏匿火油伏击口袋与狙击高岗。',
    descEn: 'Alternating forested ravines carve a serpentine valley lined with fire-ambush pockets and sniper bluffs.',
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

/**
 * Deterministic Mulberry32 PRNG for reproducible historical war maps across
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

// ==================== Internal Grid & Pathfinding Helpers ====================

interface DraftGrid {
  cols: number;
  playable: boolean[][];
  voidKinds: (VoidTerrainKind | null)[][];
  terrains: TerrainType[][];
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function clampCol(col: number, cols: number): number {
  return Math.max(0, Math.min(cols - 1, col));
}

function clampRow(row: number): number {
  return Math.max(0, Math.min(DEV_MAP_ROWS - 1, row));
}

function createDraftGrid(cols: number): DraftGrid {
  return {
    cols,
    playable: Array.from({ length: DEV_MAP_ROWS }, () => Array.from({ length: cols }, () => true)),
    voidKinds: Array.from({ length: DEV_MAP_ROWS }, () => Array.from({ length: cols }, () => null)),
    terrains: Array.from({ length: DEV_MAP_ROWS }, () =>
      Array.from({ length: cols }, () => 'plain' as TerrainType)
    )
  };
}

function carveVoid(grid: DraftGrid, row: number, col: number, kind: VoidTerrainKind): void {
  if (row < 0 || row >= DEV_MAP_ROWS || col < 0 || col >= grid.cols) return;
  grid.playable[row][col] = false;
  grid.voidKinds[row][col] = kind;
  grid.terrains[row][col] = 'plain';
}

function restorePlayable(grid: DraftGrid, row: number, col: number, terrain: TerrainType = 'plain'): void {
  if (row < 0 || row >= DEV_MAP_ROWS || col < 0 || col >= grid.cols) return;
  grid.playable[row][col] = true;
  grid.voidKinds[row][col] = null;
  grid.terrains[row][col] = terrain;
}

function setTerrainIfPlayable(grid: DraftGrid, row: number, col: number, terrain: TerrainType): void {
  if (row < 0 || row >= DEV_MAP_ROWS || col < 0 || col >= grid.cols) return;
  if (!grid.playable[row][col]) return;
  grid.terrains[row][col] = terrain;
}

function mirrorRow(row: number, flip: boolean): number {
  return flip ? DEV_MAP_ROWS - 1 - row : row;
}

function isPassable(grid: DraftGrid, row: number, col: number): boolean {
  if (row < 0 || row >= DEV_MAP_ROWS || col < 0 || col >= grid.cols) return false;
  return grid.playable[row][col] && grid.terrains[row][col] !== 'mountain';
}

function isBuildableCampCell(grid: DraftGrid, row: number, col: number): boolean {
  if (row < 0 || row >= DEV_MAP_ROWS || col < 0 || col >= grid.cols) return false;
  if (!grid.playable[row][col]) return false;
  const t = grid.terrains[row][col];
  return t === 'plain' || t === 'highland' || t === 'grass_oil';
}

function countVoidCells(grid: DraftGrid): number {
  let count = 0;
  for (let r = 0; r < DEV_MAP_ROWS; r++) {
    for (let c = 0; c < grid.cols; c++) {
      if (!grid.playable[r][c]) count++;
    }
  }
  return count;
}

/**
 * Computes a smooth weighted 4-neighbor path from West Citadel -> target waypoint -> East Citadel.
 * Prefers dry playable ground, allows water crossings (bridges), and avoids mountains/voids unless
 * forced by an otherwise-sealed choke.
 */
function findWeightedPath(
  grid: DraftGrid,
  startRow: number,
  startCol: number,
  goalRow: number,
  goalCol: number,
  extraPenalty?: (r: number, c: number) => number
): Array<{ col: number; row: number }> {
  const cols = grid.cols;
  const total = DEV_MAP_ROWS * cols;
  const dist = new Float64Array(total);
  dist.fill(Infinity);
  const prev = new Int32Array(total);
  prev.fill(-1);
  const visited = new Uint8Array(total);

  const idx = (r: number, c: number) => r * cols + c;
  const startIdx = idx(startRow, startCol);
  const goalIdx = idx(goalRow, goalCol);
  dist[startIdx] = 0;

  const dirs: ReadonlyArray<[number, number, number]> = [
    [0, 1, 1.0],
    [0, -1, 1.35],
    [1, 0, 1.18],
    [-1, 0, 1.18]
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

    for (const [dr, dc, stepBase] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= DEV_MAP_ROWS || nc < 0 || nc >= cols) continue;
      const v = idx(nr, nc);
      if (visited[v]) continue;

      let tileCost = 0;
      if (!grid.playable[nr][nc]) {
        tileCost = 90;
      } else {
        const t = grid.terrains[nr][nc];
        if (t === 'mountain') tileCost = 24;
        else if (t === 'water') tileCost = 2.1;
        else if (t === 'highland') tileCost = 1.25;
        else if (t === 'grass_oil') tileCost = 1.1;
        else tileCost = 1.0;
      }

      const penalty = extraPenalty ? extraPenalty(nr, nc) : 0;
      const nd = bestD + stepBase * tileCost + penalty;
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

function stitchRoadThroughWaypoint(
  grid: DraftGrid,
  startRow: number,
  waypoint: { row: number; col: number },
  endRow: number,
  extraPenalty?: (r: number, c: number) => number
): Array<{ col: number; row: number }> {
  const leg1 = findWeightedPath(grid, startRow, 0, waypoint.row, waypoint.col, extraPenalty);
  const leg2 = findWeightedPath(grid, waypoint.row, waypoint.col, endRow, grid.cols - 1, extraPenalty);
  if (leg1.length === 0) return leg2;
  if (leg2.length === 0) return leg1;
  return [...leg1, ...leg2.slice(1)];
}

/**
 * 4-neighbor BFS over strictly passable tiles (playable && terrain !== 'mountain')
 * starting from all passable west-edge cells.
 */
function computeReachableFromWest(grid: DraftGrid): boolean[][] {
  const cols = grid.cols;
  const seen = Array.from({ length: DEV_MAP_ROWS }, () => Array.from({ length: cols }, () => false));
  const queue: Array<[number, number]> = [];

  for (let r = 0; r < DEV_MAP_ROWS; r++) {
    if (isPassable(grid, r, 0)) {
      seen[r][0] = true;
      queue.push([r, 0]);
    }
  }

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
      if (nr < 0 || nr >= DEV_MAP_ROWS || nc < 0 || nc >= cols) continue;
      if (seen[nr][nc] || !isPassable(grid, nr, nc)) continue;
      seen[nr][nc] = true;
      queue.push([nr, nc]);
    }
  }

  return seen;
}

// ==================== Archetype Sculptors ====================

interface ArchetypeBlueprint {
  grid: DraftGrid;
  outpostCandidates: Array<{ row: number; col: number; label: string }>;
  landmarks: MapLandmark[];
  subtitleZh: string;
  subtitleEn: string;
  defaultVoidKind: VoidTerrainKind;
  roadAnchorRows: {
    westPrimary: number;
    eastPrimary: number;
    westSecondary: number;
    eastSecondary: number;
  };
}

function buildJiangeGorge(rng: () => number): ArchetypeBlueprint {
  const cols = randInt(rng, 24, 26);
  const grid = createDraftGrid(cols);
  const flip = rng() < 0.5;
  const mid = Math.floor(cols / 2) + randInt(rng, -1, 1);
  const halfGorge = randInt(rng, 4, 5);
  const gorgeStart = Math.max(6, mid - halfGorge);
  const gorgeEnd = Math.min(cols - 7, mid + halfGorge);

  // Carve sheer cliff walls on row 0 & row 4 to create a dramatic 3-lane hourglass canyon
  for (let c = gorgeStart; c <= gorgeEnd; c++) {
    carveVoid(grid, 0, c, 'cliff');
    carveVoid(grid, 4, c, 'cliff');
  }
  // Organic jagged cliff shoulder notches (1..2 extra outer cells)
  carveVoid(grid, mirrorRow(0, flip), gorgeStart - 1, 'cliff');
  carveVoid(grid, mirrorRow(4, flip), gorgeEnd + 1, 'cliff');
  if (rng() < 0.7) {
    carveVoid(grid, mirrorRow(1, flip), mid, 'cliff');
  }

  // Flanking highland sniper perches at both canyon mouths
  for (const r of [1, 3]) {
    setTerrainIfPlayable(grid, r, gorgeStart - 1, 'highland');
    setTerrainIfPlayable(grid, r, gorgeEnd + 1, 'highland');
  }
  setTerrainIfPlayable(grid, mirrorRow(0, flip), gorgeStart - 2, 'highland');
  setTerrainIfPlayable(grid, mirrorRow(4, flip), gorgeEnd + 2, 'highland');

  // Mountain crag & fire-ambush dry brush inside the canyon
  setTerrainIfPlayable(grid, mirrorRow(3, flip), clampCol(mid + randInt(rng, -1, 1), cols), 'mountain');
  for (let c = gorgeStart + 1; c <= gorgeEnd - 1; c++) {
    if (rng() < 0.42 && grid.terrains[2][c] === 'plain') {
      setTerrainIfPlayable(grid, 2, c, 'grass_oil');
    }
  }
  // West & east basin accent highland
  setTerrainIfPlayable(grid, 1, 2, 'highland');
  setTerrainIfPlayable(grid, 3, cols - 3, 'highland');

  const centerPassRow = 2;
  const flankRow = mirrorRow(3, flip);
  const outpostCandidates = [
    { row: centerPassRow, col: mid, label: '剑门险隘' },
    { row: mirrorRow(1, flip), col: gorgeStart - 1, label: '翠云哨台' },
    { row: flankRow, col: gorgeEnd + 1, label: '白水关口' }
  ];

  const landmarks: MapLandmark[] = [
    { col: mid, row: 2, nameZh: '剑门险隘', nameEn: 'Jiange Pass', kind: 'pass' },
    {
      col: gorgeStart - 1,
      row: mirrorRow(1, flip),
      nameZh: '翠云高台',
      nameEn: 'Cuiyun Ridge',
      kind: 'peak'
    },
    { col: 2, row: 2, nameZh: '昭化西营', nameEn: 'Zhaohua Camp', kind: 'camp' },
    { col: cols - 3, row: 2, nameZh: '白水东寨', nameEn: 'Baishui Bastion', kind: 'camp' }
  ];

  return {
    grid,
    outpostCandidates,
    landmarks,
    subtitleZh: '绝壁夹峙三路葫芦险峡，控制剑门要隘即可一夫当关！',
    subtitleEn: 'Sheer cliffs pinch wide basins into a 3-lane hourglass gorge around Jiange Pass.',
    defaultVoidKind: 'cliff',
    roadAnchorRows: {
      westPrimary: 2,
      eastPrimary: 2,
      westSecondary: mirrorRow(3, flip),
      eastSecondary: mirrorRow(1, flip)
    }
  };
}

function buildGuanduBend(rng: () => number): ArchetypeBlueprint {
  const cols = randInt(rng, 24, 27);
  const grid = createDraftGrid(cols);
  const flip = rng() < 0.5;
  const shift = randInt(rng, -1, 1);

  // Carve NW and SE deep Yellow River bays (non-rectangular S-bend shoreline)
  const nwStart = Math.max(4, 4 + shift);
  const nwEnd = Math.min(Math.floor(cols / 2), 11 + shift);
  for (let c = nwStart; c <= nwEnd; c++) {
    carveVoid(grid, mirrorRow(0, flip), c, 'deep_water');
  }
  carveVoid(grid, mirrorRow(1, flip), nwStart + 2, 'deep_water');

  const seStart = Math.max(Math.floor(cols / 2), cols - 12 + shift);
  const seEnd = Math.min(cols - 5, cols - 5 + shift);
  for (let c = seStart; c <= seEnd; c++) {
    carveVoid(grid, mirrorRow(4, flip), c, 'deep_water');
  }
  carveVoid(grid, mirrorRow(3, flip), seEnd - 2, 'deep_water');

  // Sweeping diagonal shallow river channel (water) from NW bay across to SE bay
  const midCol = Math.floor(cols / 2) + shift;
  for (let r = 0; r < DEV_MAP_ROWS; r++) {
    const logicalR = mirrorRow(r, flip);
    const riverCol = clampCol(Math.round(midCol - 2 + logicalR * 1.15), cols - 5);
    setTerrainIfPlayable(grid, r, riverCol, 'water');
    setTerrainIfPlayable(grid, r, clampCol(riverCol + 1, cols - 5), 'water');
  }

  // Two distinct randomized crossing rows for White Horse Ford & Yanjin Bridge
  const upperBridgeRow = mirrorRow(1, flip);
  const lowerBridgeRow = mirrorRow(3, flip);
  const upperRiverCol = clampCol(Math.round(midCol - 2 + 1 * 1.15), cols - 6);
  const lowerRiverCol = clampCol(Math.round(midCol - 2 + 3 * 1.15), cols - 6);

  // Flanking loess bluffs & Wuchao oil-grass grain valley
  setTerrainIfPlayable(grid, mirrorRow(2, flip), clampCol(midCol - 4, cols), 'highland');
  setTerrainIfPlayable(grid, mirrorRow(2, flip), clampCol(midCol + 4, cols), 'highland');
  setTerrainIfPlayable(grid, mirrorRow(3, flip), clampCol(nwStart + 1, cols), 'grass_oil');
  setTerrainIfPlayable(grid, mirrorRow(4, flip), clampCol(nwStart + 2, cols), 'grass_oil');
  setTerrainIfPlayable(grid, mirrorRow(0, flip), clampCol(seEnd - 1, cols), 'grass_oil');
  setTerrainIfPlayable(grid, mirrorRow(1, flip), clampCol(seEnd - 2, cols), 'grass_oil');
  setTerrainIfPlayable(grid, mirrorRow(1, flip), 2, 'highland');
  setTerrainIfPlayable(grid, mirrorRow(3, flip), cols - 3, 'highland');

  const outpostCandidates = [
    { row: upperBridgeRow, col: clampCol(upperRiverCol - 1, cols), label: '白马古渡' },
    { row: lowerBridgeRow, col: clampCol(lowerRiverCol + 2, cols), label: '延津浮桥' },
    { row: 2, col: clampCol(midCol - 3, cols), label: '乌巢粮道' }
  ];

  const landmarks: MapLandmark[] = [
    {
      col: upperRiverCol,
      row: upperBridgeRow,
      nameZh: '白马古渡',
      nameEn: 'Baima Ford',
      kind: 'ford'
    },
    {
      col: lowerRiverCol,
      row: lowerBridgeRow,
      nameZh: '延津浮桥',
      nameEn: 'Yanjin Bridge',
      kind: 'ford'
    },
    {
      col: clampCol(seEnd - 2, cols),
      row: mirrorRow(1, flip),
      nameZh: '乌巢粮坡',
      nameEn: 'Wuchao Depot',
      kind: 'basin'
    },
    { col: 2, row: 2, nameZh: '官渡西垒', nameEn: 'Guandu Camp', kind: 'camp' }
  ];

  return {
    grid,
    outpostCandidates,
    landmarks,
    subtitleZh: '曲水斜贯南北深湾，守御白马、延津双桥并奇袭乌巢粮道！',
    subtitleEn: 'A sweeping Yellow River bend with deep bays, twin bridges, and Wuchao supply flanks.',
    defaultVoidKind: 'deep_water',
    roadAnchorRows: {
      westPrimary: upperBridgeRow,
      eastPrimary: upperBridgeRow,
      westSecondary: lowerBridgeRow,
      eastSecondary: lowerBridgeRow
    }
  };
}

function buildQishanRidge(rng: () => number): ArchetypeBlueprint {
  const cols = randInt(rng, 24, 28);
  const grid = createDraftGrid(cols);
  const flip = rng() < 0.5;
  const mid = Math.floor(cols / 2) + randInt(rng, -1, 1);
  const spineHalf = randInt(rng, 2, 3);
  const spineStart = Math.max(7, mid - spineHalf);
  const spineEnd = Math.min(cols - 8, mid + spineHalf);

  // Towering central carved cliff massif splitting theater into North Ridge & South Valley
  for (let c = spineStart; c <= spineEnd; c++) {
    carveVoid(grid, 2, c, 'cliff');
  }
  // Flanking crag peak on one side of the central massif
  const cragCol = clampCol(mid + randInt(rng, -1, 1), cols - 7);
  setTerrainIfPlayable(grid, mirrorRow(1, flip), cragCol, 'mountain');

  // Sculpted outer mountain valley bevels so outer silhouette is organically non-rectangular
  const westShoulder = Math.max(5, spineStart - 2);
  const eastShoulder = Math.min(cols - 6, spineEnd + 2);
  for (let c = westShoulder; c <= westShoulder + 2; c++) {
    carveVoid(grid, 0, c, 'cliff');
    carveVoid(grid, 4, c, 'cliff');
  }
  for (let c = eastShoulder - 2; c <= eastShoulder; c++) {
    carveVoid(grid, 0, c, 'cliff');
    carveVoid(grid, 4, c, 'cliff');
  }

  // Commanding central highland overlook (Jieting High Terrace) & twin valley perches
  setTerrainIfPlayable(grid, mirrorRow(0, flip), mid, 'highland');
  setTerrainIfPlayable(grid, mirrorRow(1, flip), spineStart - 1, 'highland');
  setTerrainIfPlayable(grid, mirrorRow(3, flip), spineEnd + 1, 'highland');
  setTerrainIfPlayable(grid, 2, spineStart - 1, 'highland');
  setTerrainIfPlayable(grid, 2, spineEnd + 1, 'highland');

  // Dry-grass ambush pockets on south valley road
  setTerrainIfPlayable(grid, mirrorRow(3, flip), mid - 1, 'grass_oil');
  setTerrainIfPlayable(grid, mirrorRow(3, flip), mid + 1, 'grass_oil');
  setTerrainIfPlayable(grid, mirrorRow(4, flip), mid, 'grass_oil');

  const northRow = mirrorRow(1, flip);
  const southRow = mirrorRow(3, flip);
  const outpostCandidates = [
    { row: mirrorRow(0, flip), col: mid, label: '街亭高台' },
    { row: southRow, col: mid, label: '卤城南道' },
    { row: 2, col: spineStart - 1, label: '祁山隘口' }
  ];

  const landmarks: MapLandmark[] = [
    { col: mid, row: 2, nameZh: '祁山主峰', nameEn: 'Mt. Qishan', kind: 'peak' },
    { col: mid, row: mirrorRow(0, flip), nameZh: '街亭高台', nameEn: 'Jieting Terrace', kind: 'pass' },
    { col: mid, row: southRow, nameZh: '卤城南道', nameEn: 'Lucheng Road', kind: 'basin' },
    { col: 2, row: northRow, nameZh: '西县前营', nameEn: 'Xixian Camp', kind: 'camp' },
    { col: cols - 3, row: southRow, nameZh: '上邽东垒', nameEn: 'Shanggui Fort', kind: 'camp' }
  ];

  return {
    grid,
    outpostCandidates,
    landmarks,
    subtitleZh: '中峰绝壁劈分北岭街亭与南谷卤城，双翼钳形突击决胜祁山！',
    subtitleEn: 'A massive central cliff splits the field into North Jieting Ridge and South Lucheng Valley.',
    defaultVoidKind: 'cliff',
    roadAnchorRows: {
      westPrimary: northRow,
      eastPrimary: northRow,
      westSecondary: southRow,
      eastSecondary: southRow
    }
  };
}

function buildHanzhongBasin(rng: () => number): ArchetypeBlueprint {
  const cols = randInt(rng, 22, 26);
  const grid = createDraftGrid(cols);
  const flip = rng() < 0.5; // randomly tilts corridor NW->SE or SW->NE!
  const mid = Math.floor(cols / 2) + randInt(rng, -1, 1);

  // Carved northern cliff stepping across the eastern half
  const northStart = Math.max(6, mid - 2);
  const northEnd = cols - 3;
  for (let c = northStart; c <= northEnd; c++) {
    carveVoid(grid, mirrorRow(0, flip), c, 'cliff');
  }
  // Stepped cliff jut into row 1 on the east-center slope
  const stepEastStart = Math.min(cols - 6, mid + 2);
  for (let c = stepEastStart; c <= Math.min(cols - 5, stepEastStart + 2); c++) {
    carveVoid(grid, mirrorRow(1, flip), c, 'cliff');
  }

  // Carved southern forested ravine stepping across the western half
  const southStart = 2;
  const southEnd = Math.min(cols - 7, mid + 2);
  for (let c = southStart; c <= southEnd; c++) {
    carveVoid(grid, mirrorRow(4, flip), c, 'ravine');
  }
  const stepWestEnd = Math.max(5, mid - 2);
  for (let c = Math.max(4, stepWestEnd - 2); c <= stepWestEnd; c++) {
    carveVoid(grid, mirrorRow(3, flip), c, 'ravine');
  }

  // Dingjun highland ridge & Baoxie plank road fire-ambush valley
  setTerrainIfPlayable(grid, mirrorRow(1, flip), clampCol(mid - 1, cols), 'highland');
  setTerrainIfPlayable(grid, mirrorRow(3, flip), clampCol(mid + 1, cols), 'highland');
  setTerrainIfPlayable(grid, mirrorRow(0, flip), clampCol(northStart - 1, cols), 'highland');
  setTerrainIfPlayable(grid, mirrorRow(4, flip), clampCol(southEnd + 1, cols), 'highland');

  for (let c = mid - 2; c <= mid + 2; c++) {
    if (rng() < 0.55) {
      setTerrainIfPlayable(grid, 2, clampCol(c, cols), 'grass_oil');
    }
  }
  setTerrainIfPlayable(grid, mirrorRow(2, flip), clampCol(mid + 3, cols), 'mountain');

  const outpostCandidates = [
    { row: 2, col: mid, label: '褒斜栈道' },
    { row: mirrorRow(1, flip), col: clampCol(mid - 2, cols), label: '定军高坡' },
    { row: mirrorRow(3, flip), col: clampCol(mid + 2, cols), label: '阳平关口' }
  ];

  const landmarks: MapLandmark[] = [
    { col: mid, row: 2, nameZh: '褒斜栈道', nameEn: 'Baoxie Plank Road', kind: 'pass' },
    {
      col: clampCol(mid - 1, cols),
      row: mirrorRow(1, flip),
      nameZh: '定军高坡',
      nameEn: 'Mt. Dingjun',
      kind: 'peak'
    },
    {
      col: clampCol(mid + 2, cols),
      row: mirrorRow(3, flip),
      nameZh: '阳平古关',
      nameEn: 'Yangping Gate',
      kind: 'pass'
    },
    {
      col: clampCol(southEnd + 2, cols),
      row: mirrorRow(4, flip),
      nameZh: '南郑粮谷',
      nameEn: 'Nanzheng Basin',
      kind: 'basin'
    }
  ];

  return {
    grid,
    outpostCandidates,
    landmarks,
    subtitleZh: '北崖南涧错落斜切，沿褒斜栈道抢占定军高坡制霸汉中！',
    subtitleEn: 'Staggered cliffs and ravines carve a bold diagonal mountain corridor through Hanzhong.',
    defaultVoidKind: 'cliff',
    roadAnchorRows: {
      westPrimary: mirrorRow(1, flip),
      eastPrimary: mirrorRow(3, flip),
      westSecondary: 2,
      eastSecondary: 2
    }
  };
}

function buildChibiShoals(rng: () => number): ArchetypeBlueprint {
  const cols = randInt(rng, 24, 27);
  const grid = createDraftGrid(cols);
  const flip = rng() < 0.5;
  const mid = Math.floor(cols / 2) + randInt(rng, -1, 1);

  // Scalloped deep Yangtze river inlets on both north and south margins
  const nBay1Start = 5;
  const nBay1End = Math.min(mid - 2, 9);
  const nBay2Start = Math.max(mid + 2, cols - 10);
  const nBay2End = cols - 6;
  for (let c = nBay1Start; c <= nBay1End; c++) carveVoid(grid, 0, c, 'deep_water');
  for (let c = nBay2Start; c <= nBay2End; c++) carveVoid(grid, 0, c, 'deep_water');

  const sBay1Start = 6;
  const sBay1End = Math.min(mid - 1, 10);
  const sBay2Start = Math.max(mid + 2, cols - 11);
  const sBay2End = cols - 6;
  for (let c = sBay1Start; c <= sBay1End; c++) carveVoid(grid, 4, c, 'deep_water');
  for (let c = sBay2Start; c <= sBay2End; c++) carveVoid(grid, 4, c, 'deep_water');

  // Deep mid-river eddy pockets breaking straight middle rows
  carveVoid(grid, mirrorRow(1, flip), clampCol(mid - 3, cols), 'deep_water');
  carveVoid(grid, mirrorRow(3, flip), clampCol(mid + 3, cols), 'deep_water');

  // Shallow Yangtze channels framing an archipelago of playable dry/reed sandbars
  const leftChannel = Math.max(6, mid - 4);
  const rightChannel = Math.min(cols - 7, mid + 4);
  for (let r = 0; r < DEV_MAP_ROWS; r++) {
    setTerrainIfPlayable(grid, r, leftChannel, 'water');
    setTerrainIfPlayable(grid, r, rightChannel, 'water');
  }
  // Keep central archipelago island (mid-2..mid+2) dry with reed fire-ambush pockets!
  for (let r = 1; r <= 3; r++) {
    for (let c = leftChannel + 1; c <= rightChannel - 1; c++) {
      if (!grid.playable[r][c]) continue;
      if ((r === 2 && Math.abs(c - mid) <= 1) || rng() < 0.45) {
        setTerrainIfPlayable(grid, r, c, 'grass_oil');
      } else {
        setTerrainIfPlayable(grid, r, c, 'plain');
      }
    }
  }
  // Shore bluffs for archers & trebuchets overlooking the shoals
  setTerrainIfPlayable(grid, 1, leftChannel - 1, 'highland');
  setTerrainIfPlayable(grid, 3, leftChannel - 1, 'highland');
  setTerrainIfPlayable(grid, 1, rightChannel + 1, 'highland');
  setTerrainIfPlayable(grid, 3, rightChannel + 1, 'highland');

  const outpostCandidates = [
    { row: 2, col: mid, label: '江心沙洲' },
    { row: mirrorRow(1, flip), col: clampCol(mid + 1, cols), label: '乌林芦泽' },
    { row: mirrorRow(3, flip), col: clampCol(mid - 1, cols), label: '连舟渡口' }
  ];

  const landmarks: MapLandmark[] = [
    { col: mid, row: 2, nameZh: '江心沙洲', nameEn: 'Yangtze Sandbar', kind: 'ford' },
    {
      col: clampCol(mid + 1, cols),
      row: mirrorRow(1, flip),
      nameZh: '乌林芦泽',
      nameEn: 'Wulin Reed Marsh',
      kind: 'basin'
    },
    {
      col: rightChannel,
      row: mirrorRow(3, flip),
      nameZh: '铁锁连舟口',
      nameEn: 'Chained Fleet Gate',
      kind: 'ford'
    },
    { col: 2, row: 2, nameZh: '赤壁水寨', nameEn: 'Chibi Naval Camp', kind: 'camp' }
  ];

  return {
    grid,
    outpostCandidates,
    landmarks,
    subtitleZh: '大江深湾环抱江心沙洲与乌林芦泽，借风火攻破连舟水师！',
    subtitleEn: 'Deep Yangtze bays frame mid-river sandbar islands and flammable Wulin reed marshes.',
    defaultVoidKind: 'deep_water',
    roadAnchorRows: {
      westPrimary: mirrorRow(1, flip),
      eastPrimary: mirrorRow(1, flip),
      westSecondary: mirrorRow(3, flip),
      eastSecondary: mirrorRow(3, flip)
    }
  };
}

function buildYilingForests(rng: () => number): ArchetypeBlueprint {
  const cols = randInt(rng, 23, 27);
  const grid = createDraftGrid(cols);
  const flip = rng() < 0.5;

  // 3 alternating serpentine forested ravine bends along north -> south -> north
  const bend1 = Math.max(6, Math.round(cols * 0.31) + randInt(rng, -1, 0));
  const bend2 = Math.round(cols * 0.52) + randInt(rng, -1, 1);
  const bend3 = Math.min(cols - 7, Math.round(cols * 0.72) + randInt(rng, 0, 1));

  // Bend 1 (North ravine push)
  for (let c = bend1 - 2; c <= bend1 + 1; c++) {
    carveVoid(grid, mirrorRow(0, flip), c, 'ravine');
  }
  carveVoid(grid, mirrorRow(1, flip), bend1, 'ravine');
  if (rng() < 0.65) carveVoid(grid, mirrorRow(1, flip), bend1 - 1, 'ravine');

  // Bend 2 (South ravine push)
  for (let c = bend2 - 2; c <= bend2 + 2; c++) {
    carveVoid(grid, mirrorRow(4, flip), c, 'ravine');
  }
  carveVoid(grid, mirrorRow(3, flip), bend2, 'ravine');
  if (rng() < 0.65) carveVoid(grid, mirrorRow(3, flip), bend2 + 1, 'ravine');

  // Bend 3 (North ravine push)
  for (let c = bend3 - 1; c <= bend3 + 2; c++) {
    carveVoid(grid, mirrorRow(0, flip), c, 'ravine');
  }
  carveVoid(grid, mirrorRow(1, flip), bend3, 'ravine');

  // Dry-timber fire-ambush pockets (Seven-Hundred-Li Camps) along the S-curves
  for (const [r, c] of [
    [mirrorRow(3, flip), bend1],
    [mirrorRow(2, flip), bend1 + 1],
    [mirrorRow(1, flip), bend2],
    [mirrorRow(2, flip), bend2 - 1],
    [mirrorRow(2, flip), bend2 + 1],
    [mirrorRow(3, flip), bend3],
    [mirrorRow(2, flip), bend3 - 1]
  ]) {
    setTerrainIfPlayable(grid, r, clampCol(c, cols), 'grass_oil');
  }

  // Sniper ridge highlands & flanking wooded mountain outcrop
  setTerrainIfPlayable(grid, mirrorRow(4, flip), clampCol(bend1 - 1, cols), 'highland');
  setTerrainIfPlayable(grid, mirrorRow(0, flip), clampCol(bend2, cols), 'highland');
  setTerrainIfPlayable(grid, mirrorRow(4, flip), clampCol(bend3 + 1, cols), 'highland');
  setTerrainIfPlayable(grid, mirrorRow(1, flip), 3, 'highland');
  setTerrainIfPlayable(grid, mirrorRow(3, flip), cols - 4, 'highland');

  const outpostCandidates = [
    { row: mirrorRow(2, flip), col: bend2, label: '猇亭林隘' },
    { row: mirrorRow(3, flip), col: bend1, label: '夷道伏口' },
    { row: mirrorRow(2, flip), col: bend3, label: '连营高岗' }
  ];

  const landmarks: MapLandmark[] = [
    { col: bend2, row: mirrorRow(2, flip), nameZh: '猇亭林隘', nameEn: 'Xiaoting Forest Pass', kind: 'pass' },
    { col: bend1, row: mirrorRow(3, flip), nameZh: '七百里连营', nameEn: 'Linked Forest Camps', kind: 'basin' },
    { col: bend2, row: mirrorRow(0, flip), nameZh: '马鞍山坡', nameEn: 'Ma-an Ridge', kind: 'peak' },
    { col: 2, row: 2, nameZh: '夷道西垒', nameEn: 'Yidao Camp', kind: 'camp' }
  ];

  return {
    grid,
    outpostCandidates,
    landmarks,
    subtitleZh: '密林深涧三折成蛇形谷道，巧布火油伏兵重现夷陵火攻！',
    subtitleEn: 'Alternating forest ravines carve a serpentine valley packed with fire-ambush pockets.',
    defaultVoidKind: 'ravine',
    roadAnchorRows: {
      westPrimary: mirrorRow(3, flip),
      eastPrimary: mirrorRow(2, flip),
      westSecondary: mirrorRow(1, flip),
      eastSecondary: mirrorRow(3, flip)
    }
  };
}

// ==================== Guarantees, Normalization & Export ====================

function enforceCampFairness(grid: DraftGrid): {
  playerCampRows: number[];
  rivalCampRows: number[];
} {
  const cols = grid.cols;

  // Guarantee at least 3 open citadel gate rows (rows 1, 2, 3) on both edges
  for (const r of [1, 2, 3]) {
    restorePlayable(grid, r, 0, 'plain');
    restorePlayable(grid, r, 1, 'plain');
    restorePlayable(grid, r, cols - 1, 'plain');
    restorePlayable(grid, r, cols - 2, 'plain');
  }

  const ensureZone = (cStart: number, cEnd: number) => {
    const countBuildable = () => {
      let n = 0;
      for (let r = 0; r < DEV_MAP_ROWS; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          if (isBuildableCampCell(grid, r, c)) n++;
        }
      }
      return n;
    };

    if (countBuildable() >= 16) return;
    // Restore inner rows first, then outer rows, until >= 16 buildable cells
    for (const r of [2, 1, 3, 0, 4]) {
      for (let c = cStart; c <= cEnd; c++) {
        if (!isBuildableCampCell(grid, r, c)) {
          restorePlayable(grid, r, c, 'plain');
          if (countBuildable() >= 16) return;
        }
      }
    }
  };

  ensureZone(0, 4);
  ensureZone(cols - 5, cols - 1);

  const playerCampRows: number[] = [];
  const rivalCampRows: number[] = [];
  for (let r = 0; r < DEV_MAP_ROWS; r++) {
    if (isPassable(grid, r, 0)) playerCampRows.push(r);
    if (isPassable(grid, r, cols - 1)) rivalCampRows.push(r);
  }
  return { playerCampRows, rivalCampRows };
}

function enforceNonRectangularVoidBudget(
  grid: DraftGrid,
  defaultVoidKind: VoidTerrainKind,
  protectedKeys: Set<string>
): void {
  const cols = grid.cols;
  let voidCount = countVoidCells(grid);

  // Guarantee at least 12 carved void cells (true non-rectangular silhouette)
  if (voidCount < 12) {
    for (let c = 5; c <= cols - 6 && voidCount < 14; c++) {
      for (const r of [0, 4]) {
        if (voidCount >= 14) break;
        const key = `${r},${c}`;
        if (grid.playable[r][c] && !protectedKeys.has(key)) {
          carveVoid(grid, r, c, defaultVoidKind);
          voidCount++;
        }
      }
    }
  }

  // Cap at 28 void cells so mid-field battles remain rich and tactical
  if (voidCount > 28) {
    for (const r of [1, 3, 2, 0, 4]) {
      for (let c = 5; c <= cols - 6 && voidCount > 26; c++) {
        if (!grid.playable[r][c]) {
          restorePlayable(grid, r, c, 'plain');
          voidCount--;
        }
      }
    }
  }
}

function pickNearestPlayableOutpost(
  grid: DraftGrid,
  cand: { row: number; col: number; label: string },
  usedKeys: Set<string>
): { row: number; col: number; label: string } {
  const cols = grid.cols;
  const minC = 6;
  const maxC = cols - 7;
  const targetC = Math.max(minC, Math.min(maxC, cand.col));
  const targetR = clampRow(cand.row);

  let best: { row: number; col: number; dist: number } | null = null;
  for (let r = 0; r < DEV_MAP_ROWS; r++) {
    for (let c = minC; c <= maxC; c++) {
      const key = `${r},${c}`;
      if (usedKeys.has(key)) continue;
      if (!grid.playable[r][c]) continue;
      const t = grid.terrains[r][c];
      if (t === 'mountain' || t === 'water') continue;
      const d = Math.abs(r - targetR) * 1.4 + Math.abs(c - targetC);
      if (!best || d < best.dist) {
        best = { row: r, col: c, dist: d };
      }
    }
  }

  if (best) {
    usedKeys.add(`${best.row},${best.col}`);
    return { row: best.row, col: best.col, label: cand.label };
  }

  // Fallback: guarantee target cell is playable plain
  restorePlayable(grid, targetR, targetC, 'plain');
  usedKeys.add(`${targetR},${targetC}`);
  return { row: targetR, col: targetC, label: cand.label };
}

function pickWastelandPlots(
  grid: DraftGrid,
  roadSet: Set<string>,
  outpostSet: Set<string>,
  rng: () => number
): Array<{ row: number; col: number }> {
  const candidates: Array<{ row: number; col: number; priority: number }> = [];
  const maxCol = Math.min(6, grid.cols - 8);

  for (let r = 0; r < DEV_MAP_ROWS; r++) {
    for (let c = 1; c <= maxCol; c++) {
      if (!grid.playable[r][c]) continue;
      const t = grid.terrains[r][c];
      if (t === 'water' || t === 'mountain') continue;
      const key = `${r},${c}`;
      if (outpostSet.has(key)) continue;
      // Prefer off-road reclaimable western plots so main supply lanes stay clean
      const offRoadBonus = roadSet.has(key) ? 0 : 10;
      candidates.push({ row: r, col: c, priority: offRoadBonus + rng() * 4 });
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);
  const desired = randInt(rng, 7, 8);
  const picked: Array<{ row: number; col: number }> = [];
  const colCounts = new Map<number, number>();

  for (const cand of candidates) {
    if (picked.length >= desired) break;
    // Never clog an entire column of roads
    const curInCol = colCounts.get(cand.col) ?? 0;
    if (curInCol >= 2 && candidates.length > desired + 2) continue;
    picked.push({ row: cand.row, col: cand.col });
    colCounts.set(cand.col, curInCol + 1);
  }

  // Top up if column throttle left < 7
  for (const cand of candidates) {
    if (picked.length >= 7) break;
    if (!picked.some((p) => p.row === cand.row && p.col === cand.col)) {
      picked.push({ row: cand.row, col: cand.col });
    }
  }

  return picked;
}

/**
 * Generates a deterministic, non-rectangular Three Kingdoms historical war map
 * for Development Mode with guaranteed camp fairness, BFS west-to-east connectivity,
 * winding military roads, river bridges, strategic choke outposts, and landmarks.
 */
export function generateDevBattleMap(
  archetype: DevMapArchetypeId = 'random',
  seed?: number
): DevGeneratedMap {
  const cleanSeed = (seed !== undefined && Number.isFinite(seed) ? Math.floor(seed) : randomDevMapSeed()) >>> 0;
  const rng = createSeededRng(cleanSeed);

  const concrete: ConcreteDevMapArchetype = isConcreteDevMapArchetype(archetype)
    ? archetype
    : CONCRETE_DEV_MAP_ARCHETYPES[Math.floor(rng() * CONCRETE_DEV_MAP_ARCHETYPES.length)];

  let bp: ArchetypeBlueprint;
  switch (concrete) {
    case 'jiange_gorge':
      bp = buildJiangeGorge(rng);
      break;
    case 'guandu_bend':
      bp = buildGuanduBend(rng);
      break;
    case 'qishan_ridge':
      bp = buildQishanRidge(rng);
      break;
    case 'hanzhong_basin':
      bp = buildHanzhongBasin(rng);
      break;
    case 'chibi_shoals':
      bp = buildChibiShoals(rng);
      break;
    case 'yiling_forests':
      bp = buildYilingForests(rng);
      break;
  }

  const meta = DEV_MAP_ARCHETYPE_MAP[concrete];
  const { grid } = bp;

  // 1. Guarantee both west and east bases have >= 16 buildable cells & >= 3 open edge rows
  const { playerCampRows, rivalCampRows } = enforceCampFairness(grid);

  // 2. Place 2..3 guaranteed playable mid-field choke outposts
  const outpostKeys = new Set<string>();
  const outpostCells = bp.outpostCandidates.map((cand) =>
    pickNearestPlayableOutpost(grid, cand, outpostKeys)
  );

  // 3. Extract 2 authentic winding military roads (Primary & Secondary)
  const pickCampAnchor = (preferred: number, allowed: number[]): number =>
    allowed.includes(preferred) ? preferred : allowed[Math.floor(allowed.length / 2)] ?? 2;

  const wp1 = outpostCells[0];
  const wp2 = outpostCells[1] ?? outpostCells[0];
  const primaryPts = stitchRoadThroughWaypoint(
    grid,
    pickCampAnchor(bp.roadAnchorRows.westPrimary, playerCampRows),
    wp1,
    pickCampAnchor(bp.roadAnchorRows.eastPrimary, rivalCampRows)
  );

  const primarySet = new Set(primaryPts.map((p) => `${p.row},${p.col}`));
  const secondaryPts = stitchRoadThroughWaypoint(
    grid,
    pickCampAnchor(bp.roadAnchorRows.westSecondary, playerCampRows),
    wp2,
    pickCampAnchor(bp.roadAnchorRows.eastSecondary, rivalCampRows),
    (r, c) => (primarySet.has(`${r},${c}`) ? 2.4 : 0)
  );

  const roads: MapRoadSegment[] = [
    { points: primaryPts, isPrimary: true },
    { points: secondaryPts, isPrimary: false }
  ];

  // Auto-carve any road tile that fell on mountain/void so both routes are 100% passable
  const roadKeySet = new Set<string>();
  for (const seg of roads) {
    for (const pt of seg.points) {
      roadKeySet.add(`${pt.row},${pt.col}`);
      if (!grid.playable[pt.row][pt.col] || grid.terrains[pt.row][pt.col] === 'mountain') {
        restorePlayable(grid, pt.row, pt.col, 'plain');
      }
    }
  }

  // 4. Enforce non-rectangular carved void count (12..28) without harming roads/outposts
  const protectedKeys = new Set<string>([...roadKeySet, ...outpostKeys]);
  enforceNonRectangularVoidBudget(grid, bp.defaultVoidKind, protectedKeys);

  // 5. Strict 4-neighbor BFS west-to-east connectivity check (+ self-healing guarantee)
  let reachable = computeReachableFromWest(grid);
  const allTargetsReachable = () => {
    const eastOk = rivalCampRows.some((r) => reachable[r][grid.cols - 1]);
    const outpostsOk = outpostCells.every((o) => reachable[o.row][o.col]);
    return eastOk && outpostsOk;
  };
  if (!allTargetsReachable()) {
    // Carve direct passable corridor along row 2 & to every outpost
    for (let c = 0; c < grid.cols; c++) {
      if (!isPassable(grid, 2, c)) {
        restorePlayable(grid, 2, c, 'plain');
      }
    }
    for (const o of outpostCells) {
      const step = o.row < 2 ? 1 : -1;
      for (let r = o.row; r !== 2; r += step) {
        if (!isPassable(grid, r, o.col)) {
          restorePlayable(grid, r, o.col, 'plain');
        }
      }
    }
    reachable = computeReachableFromWest(grid);
  }

  // 6. Extract deduplicated stone/pontoon bridges wherever military roads cross water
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

  // 7. Pick 7..8 valid playable western wasteland plots
  const wastelandPlots = pickWastelandPlots(grid, roadKeySet, outpostKeys, rng);

  // 8. Clamp landmarks cleanly to map bounds
  const landmarks: MapLandmark[] = bp.landmarks.map((lm) => ({
    ...lm,
    col: clampCol(lm.col, grid.cols),
    row: clampRow(lm.row)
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
    gridCols: grid.cols,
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
