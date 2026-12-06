import type {
  BridgeBlueprint,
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

export const DEV_MAP_ROWS = 16;
export const DEV_MAP_COLS = 28;
export const DEFAULT_BRIDGE_MAX_HP = 900;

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
    descZh: '每局随机生成沧海环抱的 16×28 史诗不规则三国大陆，天堑大江配可炸可修战略桥梁。',
    descEn: 'Generates an epic irregular 16x28 sea-bound Three Kingdoms continent with impassable rivers and destructible bridges.',
    mapTheme: 'frontier_bastion',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 60
  },
  {
    id: 'jiange_gorge',
    icon: '⛰',
    nameZh: '剑阁葫芦峡',
    nameEn: 'Jiange Hourglass Gorge',
    shortZh: '剑阁峡',
    shortEn: 'Jiange',
    descZh: '浩瀚沧海外环剑门绝壁，白水深江纵贯中峡，三四座古栈石桥锁死东西咽喉！',
    descEn: 'Sea-bound cliffs and the deep Baishui river split the hourglass gorge across destructible stone bridges.',
    mapTheme: 'mountain_valley',
    defaultVoidKind: 'cliff',
    minDeepSeaTiles: 44
  },
  {
    id: 'guandu_bend',
    icon: '🌊',
    nameZh: '官渡曲水渡',
    nameEn: 'Guandu River Bend',
    shortZh: '官渡渡',
    shortEn: 'Guandu',
    descZh: '渤海沧涛切入深湾，黄河天堑曲水纵贯半岛，白马、官渡、延津战略大桥连通乌巢粮道！',
    descEn: 'Bohai bays frame a sweeping impassable Yellow River with Baima, Guandu & Yanjin destructible bridges.',
    mapTheme: 'loess_pass',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 68
  },
  {
    id: 'qishan_ridge',
    icon: '🏔',
    nameZh: '祁山双峰道',
    nameEn: 'Qishan Twin Passes',
    shortZh: '祁山道',
    shortEn: 'Qishan',
    descZh: '四面沧海环抱不规则大陆，中央祁山绝壁与渭水天堑南北交错，街亭卤城双桥争雄！',
    descEn: 'An ocean-ringed continent divided by Mt. Qishan cliffs and the deep Wei River crossed by twin pass bridges.',
    mapTheme: 'frontier_bastion',
    defaultVoidKind: 'cliff',
    minDeepSeaTiles: 46
  },
  {
    id: 'hanzhong_basin',
    icon: '🔥',
    nameZh: '汉中斜谷道',
    nameEn: 'Hanzhong Slanted Valley',
    shortZh: '汉中谷',
    shortEn: 'Hanzhong',
    descZh: '沧海深湾切出斜向山海走廊，汉水与沔水支流交汇四座名桥，北崖南涧锁钥褒斜古道！',
    descEn: 'Deep coves, alpine ridges, and branching Han River gorges create multi-directional bridge choke points.',
    mapTheme: 'mountain_valley',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 62
  },
  {
    id: 'chibi_shoals',
    icon: '⚓',
    nameZh: '赤壁江洲营',
    nameEn: 'Chibi River Archipelago',
    shortZh: '赤壁洲',
    shortEn: 'Chibi',
    descZh: '东海怒涛与长江深水切出群岛江洲，乌林连舟桥与江心浮桥控扼水陆火攻咽喉！',
    descEn: 'Surrounding seas and deep Yangtze straits sculpt fire-ambush islands linked by destructible pontoon bridges.',
    mapTheme: 'yangtze_river',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 76
  },
  {
    id: 'yiling_forests',
    icon: '🌲',
    nameZh: '夷陵连营谷',
    nameEn: 'Yiling Serpentine Ravines',
    shortZh: '夷陵谷',
    shortEn: 'Yiling',
    descZh: '沧海半岛内嵌三折密林幽涧与峡江天险，猇亭索桥与夷道浮桥直通七百里火油连营！',
    descEn: 'A jagged sea-bound peninsula split by forested ravines and deep gorge rivers spanned by suspension bridges.',
    mapTheme: 'frontier_bastion',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 62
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
  const folded = s > 0xffff ? (s ^ (s >>> 16)) & 0xffff : s;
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

function cellKey(r: number, c: number): string {
  return `${r},${c}`;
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
  minSpawnClearance = 3.1,
  protectedKeys?: ReadonlySet<string>
): void {
  if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return;
  if (protectedKeys?.has(cellKey(row, col))) return;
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
  spawns: readonly DevBaseAnchor[],
  protectedKeys?: ReadonlySet<string>
): void {
  if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return;
  if (!grid.playable[row][col]) return;
  if (protectedKeys?.has(cellKey(row, col))) return;
  if (terrain === 'water' || terrain === 'mountain') {
    for (const sp of spawns) {
      if (dist2d(row, col, sp.row, sp.col) <= 2.9) return;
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
    f1r: 0.44 + rng() * 0.2,
    f1c: 0.28 + rng() * 0.14,
    f2r: 0.88 + rng() * 0.28,
    f2c: 0.62 + rng() * 0.22
  };
}

function sampleCoastNoise(n: CoastNoiseParams, r: number, c: number): number {
  const o1 = Math.sin(r * n.f1r + c * n.f1c + n.p1);
  const o2 = Math.cos(r * n.f2r - c * n.f2c + n.p2) * 0.55;
  const o3 = Math.sin(r * 1.2 + c * 0.92 + n.p3) * 0.28;
  return (o1 + o2 + o3) / 1.83;
}

// ==================== Inland Peninsula Random Spawn Rolling (16x28) ====================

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
 * Places starting citadels cleanly inland on West (col 3..5) vs East (col 22..24) peninsulas
 * of the 16x28 continent so surrounding oceans wrap naturally behind bases while leaving
 * a sweeping central valley & impassable river system between the two factions!
 */
function rollInlandSpawnAnchor(
  corner: SpawnCornerId,
  rows: number,
  cols: number,
  rng: () => number
): DevBaseAnchor {
  let row = 3;
  let col = 4;
  switch (corner) {
    case 'nw':
      row = randInt(rng, 2, 4);
      col = randInt(rng, 3, 5);
      break;
    case 'ne':
      row = randInt(rng, 2, 4);
      col = cols - 1 - randInt(rng, 3, 5);
      break;
    case 'sw':
      row = rows - 1 - randInt(rng, 2, 4);
      col = randInt(rng, 3, 5);
      break;
    case 'se':
      row = rows - 1 - randInt(rng, 2, 4);
      col = cols - 1 - randInt(rng, 3, 5);
      break;
    case 'w':
      row = randInt(rng, 6, 9);
      col = randInt(rng, 3, 5);
      break;
    case 'e':
      row = randInt(rng, 6, 9);
      col = cols - 1 - randInt(rng, 3, 5);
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

// ==================== Watertight Impassable River & Destructible Bridges ====================

interface BridgeLabelSpec {
  id: string;
  nameZh: string;
  nameEn: string;
}

interface RiverBridgeBuildSpec {
  idPrefix: string;
  /** Desired column center of the main N-S river (11..16) */
  baseCol: number;
  /** Wave amplitude in columns (1.2..2.8) */
  meanderAmp: number;
  /** Wave phase in radians */
  phase: number;
  /** Candidate bridge rows along the main N-S river (spaced >= 3 rows apart inside 3..12) */
  mainBridgeRows: number[];
  /** Named bridge labels (at least 4) */
  labels: BridgeLabelSpec[];
  /** Optional horizontal deep_water tributary with a vertical ('v') bridge */
  includeVerticalTributary?: boolean;
}

interface RiverBridgeResult {
  bridges: BridgeBlueprint[];
  riverChannelKeys: Set<string>;
  bridgeKeys: Set<string>;
  abutmentKeys: Set<string>;
  riverCols: number[];
}

/**
 * Carves a 100% 4-neighbor watertight coast-to-coast impassable `deep_water` river channel
 * spanning `row 0..rows-1`, plus an optional horizontal tributary, and punches `3..4` named
 * destructible bridges (`BridgeBlueprint[]`, `maxHp: 900`) whose opposing banks are guaranteed
 * dry playable land (`plain`) so Engineers can repair them and destroying all bridges genuinely
 * severs ground movement across the river!
 */
function carveWatertightRiverAndBridges(
  grid: DraftGrid,
  spec: RiverBridgeBuildSpec,
  spawns: readonly DevBaseAnchor[],
  rng: () => number
): RiverBridgeResult {
  const { rows, cols } = grid;
  const minRiverC = 10;
  const maxRiverC = cols - 11; // 17 on 28-col grid (strictly clear of col 3..5 & 22..24 spawns)

  // 1. Build smooth 1-cell-step serpentine main N-S river trace
  const riverCols = new Array<number>(rows).fill(spec.baseCol);
  for (let r = 0; r < rows; r++) {
    const raw =
      spec.baseCol +
      Math.round(Math.sin((r / Math.max(1, rows - 1)) * Math.PI * 1.65 + spec.phase) * spec.meanderAmp);
    riverCols[r] = Math.max(minRiverC, Math.min(maxRiverC, raw));
  }
  // Smooth step transitions so |riverCols[r] - riverCols[r-1]| <= 1
  for (let r = 1; r < rows; r++) {
    const diff = riverCols[r] - riverCols[r - 1];
    if (diff > 1) riverCols[r] = riverCols[r - 1] + 1;
    else if (diff < -1) riverCols[r] = riverCols[r - 1] - 1;
  }

  // Decide 3 or 4 total bridges (if vertical tributary is enabled, 3 horizontal + 1 vertical = 4; else 3..4 horizontal)
  const wantVertical = Boolean(spec.includeVerticalTributary);
  const desiredMainCount = wantVertical ? 3 : Math.min(spec.mainBridgeRows.length, randInt(rng, 3, 4));
  const selectedMainRows = spec.mainBridgeRows
    .slice(0, desiredMainCount)
    .map((r) => Math.max(3, Math.min(rows - 4, r)))
    .sort((a, b) => a - b);

  // Straighten the 3-row river segment at every horizontal bridge so N/S neighbors are deep_water & W/E are dry banks
  for (const br of selectedMainRows) {
    const bc = riverCols[br];
    if (br - 1 >= 0) riverCols[br - 1] = bc;
    if (br + 1 < rows) riverCols[br + 1] = bc;
  }
  // Re-clamp step transitions cleanly outside straightened bridge triplets
  for (let r = 1; r < rows; r++) {
    const isLocked = selectedMainRows.some((br) => Math.abs(r - br) <= 1);
    if (isLocked) continue;
    const diff = riverCols[r] - riverCols[r - 1];
    if (diff > 1) riverCols[r] = riverCols[r - 1] + 1;
    else if (diff < -1) riverCols[r] = riverCols[r - 1] - 1;
  }

  const riverChannelKeys = new Set<string>();
  const markRiverCell = (r: number, c: number) => {
    if (r < 0 || r >= rows || c < 0 || c >= cols) return;
    // Preserve outer ocean border kind as deep_sea while still marking the cell impassable in riverChannelKeys
    const isOuterSea = isBorderCell(r, c, rows, cols) && !grid.playable[r][c] && grid.voidKinds[r][c] === 'deep_sea';
    grid.playable[r][c] = false;
    grid.voidKinds[r][c] = isOuterSea ? 'deep_sea' : 'deep_water';
    grid.terrains[r][c] = 'plain';
    riverChannelKeys.add(cellKey(r, c));
  };

  // 2. Carve the watertight N-S river from row 0 to row rows-1 (including orthogonal elbow fills!)
  for (let r = 0; r < rows; r++) {
    const c = riverCols[r];
    markRiverCell(r, c);
    if (r > 0 && riverCols[r - 1] !== c) {
      // Orthogonal elbow fill ensures 4-neighbor watertightness across bends
      const stepDir = c > riverCols[r - 1] ? 1 : -1;
      for (let cc = riverCols[r - 1] + stepDir; cc !== c; cc += stepDir) {
        markRiverCell(r - 1, cc);
        markRiverCell(r, cc);
      }
      markRiverCell(r - 1, c);
    }
  }

  const bridges: BridgeBlueprint[] = [];
  const bridgeKeys = new Set<string>();
  const abutmentKeys = new Set<string>();

  // 3. Punch the named horizontal ('h') bridges through the main river
  for (let i = 0; i < selectedMainRows.length; i++) {
    const br = selectedMainRows[i];
    const bc = riverCols[br];
    const lbl = spec.labels[i] ?? {
      id: `${spec.idPrefix}_br_${i + 1}`,
      nameZh: `要津古桥 ${i + 1}`,
      nameEn: `Strategic Bridge ${i + 1}`
    };

    const bp: BridgeBlueprint = {
      id: lbl.id,
      nameZh: lbl.nameZh,
      nameEn: lbl.nameEn,
      row: br,
      col: bc,
      orientation: 'h',
      maxHp: DEFAULT_BRIDGE_MAX_HP
    };
    bridges.push(bp);

    // Bridge cell itself is playable water crossing; never in riverChannelKeys
    riverChannelKeys.delete(cellKey(br, bc));
    restorePlayable(grid, br, bc, 'water');
    bridgeKeys.add(cellKey(br, bc));

    // Guarantee opposing dry-land banks on West & East (+ 1 tile lead-in clearance for smooth army flow)
    for (const ac of [bc - 1, bc + 1]) {
      riverChannelKeys.delete(cellKey(br, ac));
      restorePlayable(grid, br, ac, 'plain');
      abutmentKeys.add(cellKey(br, ac));
    }
    // Guarantee N & S perpendicular flanks are strictly impassable deep_water (no shallow bypass!)
    if (br - 1 >= 0 && !bridgeKeys.has(cellKey(br - 1, bc))) markRiverCell(br - 1, bc);
    if (br + 1 < rows && !bridgeKeys.has(cellKey(br + 1, bc))) markRiverCell(br + 1, bc);
  }

  // 4. Optional horizontal tributary arm + vertical ('v') bridge (e.g. Chibi / Hanzhong)
  if (wantVertical) {
    // Pick a flank row/side cleanly distant from BOTH spawns and horizontal bridges
    const candidates: Array<{ row: number; side: 'west' | 'east'; score: number }> = [];
    for (const tryRow of [5, 10]) {
      if (selectedMainRows.some((br) => Math.abs(br - tryRow) <= 1)) continue;
      for (const side of ['west', 'east'] as const) {
        const probeCol = side === 'west' ? 7 : cols - 8;
        const minSpDist = Math.min(
          dist2d(tryRow, probeCol, spawns[0].row, spawns[0].col),
          dist2d(tryRow, probeCol, spawns[1].row, spawns[1].col)
        );
        // Ensure the tributary line won't run within 3.2 tiles of either citadel
        const riverC = riverCols[tryRow];
        const startC = side === 'west' ? 0 : riverC + 1;
        const endC = side === 'west' ? riverC - 1 : cols - 1;
        let closestToSpawn = Infinity;
        for (let c = startC; c <= endC; c++) {
          for (const sp of spawns) {
            closestToSpawn = Math.min(closestToSpawn, dist2d(tryRow, c, sp.row, sp.col));
          }
        }
        if (closestToSpawn >= 3.25) {
          candidates.push({ row: tryRow, side, score: minSpDist });
        }
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    const chosenTrib = candidates[0];
    if (chosenTrib) {
      const tr = chosenTrib.row;
      const riverC = riverCols[tr];
      const startC = chosenTrib.side === 'west' ? 0 : riverC + 1;
      const endC = chosenTrib.side === 'west' ? riverC - 1 : cols - 1;
      const vBridgeCol =
        chosenTrib.side === 'west'
          ? Math.max(4, Math.min(riverC - 3, Math.floor((3 + riverC) / 2)))
          : Math.max(riverC + 3, Math.min(cols - 5, Math.floor((riverC + cols - 4) / 2)));

      for (let c = startC; c <= endC; c++) {
        if (!bridgeKeys.has(cellKey(tr, c)) && !abutmentKeys.has(cellKey(tr, c))) {
          markRiverCell(tr, c);
        }
      }

      const vLbl = spec.labels[3] ?? {
        id: `${spec.idPrefix}_br_v`,
        nameZh: '支流古桥',
        nameEn: 'Tributary Bridge'
      };
      const vBp: BridgeBlueprint = {
        id: vLbl.id,
        nameZh: vLbl.nameZh,
        nameEn: vLbl.nameEn,
        row: tr,
        col: vBridgeCol,
        orientation: 'v',
        maxHp: DEFAULT_BRIDGE_MAX_HP
      };
      bridges.push(vBp);

      riverChannelKeys.delete(cellKey(tr, vBridgeCol));
      restorePlayable(grid, tr, vBridgeCol, 'water');
      bridgeKeys.add(cellKey(tr, vBridgeCol));

      // Guarantee North & South dry abutments
      for (const ar of [tr - 1, tr + 1]) {
        riverChannelKeys.delete(cellKey(ar, vBridgeCol));
        restorePlayable(grid, ar, vBridgeCol, 'plain');
        abutmentKeys.add(cellKey(ar, vBridgeCol));
      }
      // Guarantee West & East perpendicular flanks stay impassable deep_water
      if (vBridgeCol - 1 >= 0 && !bridgeKeys.has(cellKey(tr, vBridgeCol - 1))) {
        markRiverCell(tr, vBridgeCol - 1);
      }
      if (vBridgeCol + 1 < cols && !bridgeKeys.has(cellKey(tr, vBridgeCol + 1))) {
        markRiverCell(tr, vBridgeCol + 1);
      }
    }
  }

  return {
    bridges,
    riverChannelKeys,
    bridgeKeys,
    abutmentKeys,
    riverCols
  };
}

// ==================== 2D Pathfinding & BFS Connectivity ====================

function findWeightedPath2D(
  grid: DraftGrid,
  startRow: number,
  startCol: number,
  goalRow: number,
  goalCol: number,
  riverChannelKeys?: ReadonlySet<string>,
  bridgeKeys?: ReadonlySet<string>,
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

      const key = cellKey(nr, nc);
      let tileCost = 1.0;
      if (riverChannelKeys?.has(key)) {
        // Strictly forbidden: roads & self-healer MUST route over named bridges, never breach deep_water!
        tileCost = 60000;
      } else if (bridgeKeys?.has(key)) {
        tileCost = 0.85;
      } else if (!grid.playable[nr][nc]) {
        tileCost = isBorderCell(nr, nc, rows, cols) ? 400 : 120;
      } else {
        const t = grid.terrains[nr][nc];
        if (t === 'mountain') tileCost = 28;
        else if (t === 'water') tileCost = 2.2;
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
  riverChannelKeys: ReadonlySet<string>,
  bridgeKeys: ReadonlySet<string>,
  extraPenalty?: (r: number, c: number) => number
): Array<{ col: number; row: number }> {
  const leg1 = findWeightedPath2D(
    grid,
    start.row,
    start.col,
    waypoint.row,
    waypoint.col,
    riverChannelKeys,
    bridgeKeys,
    extraPenalty
  );
  const leg2 = findWeightedPath2D(
    grid,
    waypoint.row,
    waypoint.col,
    end.row,
    end.col,
    riverChannelKeys,
    bridgeKeys,
    extraPenalty
  );
  if (leg1.length === 0) return leg2;
  if (leg2.length === 0) return leg1;
  return [...leg1, ...leg2.slice(1)];
}

function computeReachableFromAnchor(
  grid: DraftGrid,
  anchor: { row: number; col: number },
  blockedKeys?: ReadonlySet<string>
): boolean[][] {
  const { rows, cols } = grid;
  const seen = Array.from({ length: rows }, () => Array.from({ length: cols }, () => false));
  if (!isPassable(grid, anchor.row, anchor.col)) return seen;
  if (blockedKeys?.has(cellKey(anchor.row, anchor.col))) return seen;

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
      if (blockedKeys?.has(cellKey(nr, nc))) continue;
      seen[nr][nc] = true;
      queue.push([nr, nc]);
    }
  }
  return seen;
}

/**
 * Multi-octave deterministic sea-bound coastal erosion for the epic 16x28 continent:
 * Wraps the landmass in surrounding impassable ocean (`deep_sea`), carves sweeping bays &
 * coastal inlets into unoccupied corners/edges, and preserves jagged peninsulas & headlands.
 */
function carveSeaBoundContinentCoast(
  grid: DraftGrid,
  spawns: readonly DevBaseAnchor[],
  rng: () => number,
  opts?: {
    coastalErosion?: number; // 0.85..1.2
    outerCliffBorderBias?: number; // 0..0.35 for alpine coast archetypes
    bayCount?: number; // 3..5 deep biting coastal coves
  }
): void {
  const { rows, cols } = grid;
  const erosion = opts?.coastalErosion ?? 1.0;
  const cliffBias = opts?.outerCliffBorderBias ?? 0;
  const bayCount = opts?.bayCount ?? 4;
  const noise = createCoastNoise(rng);

  // 1. Wrap ALL 4 outer borders in ocean (`deep_sea`) / coastal cliff — leaving only
  //    scattered rocky promontories (1..3 cells) where coastal noise peaks.
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isBorderCell(r, c, rows, cols)) continue;
      const nVal = sampleCoastNoise(noise, r, c);
      const isCorner = (r === 0 || r === rows - 1) && (c === 0 || c === cols - 1);
      if (!isCorner && nVal > 0.66 / erosion && rng() < 0.42) {
        continue;
      }
      const kind: VoidTerrainKind =
        cliffBias > 0 && (r === 0 || r === rows - 1) && nVal > 0.18 && rng() < cliffBias
          ? 'cliff'
          : 'deep_sea';
      grid.playable[r][c] = false;
      grid.voidKinds[r][c] = kind;
      grid.terrains[r][c] = 'plain';
    }
  }

  // 2. Second-ring organic coastal erosion using multi-octave noise + elliptical continent falloff
  const centerR = (rows - 1) / 2;
  const centerC = (cols - 1) / 2;
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      const nr = (r - centerR) / (rows * 0.48);
      const nc = (c - centerC) / (cols * 0.48);
      const radial = Math.hypot(nr, nc);
      const nVal = sampleCoastNoise(noise, r, c);
      const threshold = 1.09 / erosion + nVal * 0.28;
      if (radial > threshold) {
        const kind: VoidTerrainKind =
          cliffBias > 0 && nVal > 0.25 && rng() < cliffBias ? 'cliff' : 'deep_sea';
        carveVoidSafe(grid, r, c, kind, spawns, 3.05);
      }
    }
  }

  // 3. Carve unoccupied map quadrants into sweeping ocean bays/gulfs
  const quadrantCenters: Array<[number, number]> = [
    [1.0, 1.5],
    [1.0, cols - 2.5],
    [rows - 2.0, 1.5],
    [rows - 2.0, cols - 2.5]
  ];
  for (const [qr, qc] of quadrantCenters) {
    const occupied = spawns.some((sp) => dist2d(qr, qc, sp.row, sp.col) <= 6.2);
    if (occupied) continue;
    const bayRadius = (3.8 + rng() * 1.25) * erosion;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const d = dist2d(r, c, qr, qc);
        const jitter = sampleCoastNoise(noise, r * 1.15, c * 1.15) * 0.85;
        if (d <= bayRadius + jitter) {
          carveVoidSafe(grid, r, c, 'deep_sea', spawns, 3.15);
        }
      }
    }
  }

  // 4. Carve `bayCount` jagged coastal inlets biting 2..3 tiles inward from outer edges
  for (let b = 0; b < bayCount; b++) {
    const edge = b % 4;
    let br = 0;
    let bc = 0;
    if (edge === 0) {
      br = 1;
      bc = randInt(rng, 6, cols - 7);
    } else if (edge === 1) {
      br = rows - 2;
      bc = randInt(rng, 6, cols - 7);
    } else if (edge === 2) {
      br = randInt(rng, 4, rows - 5);
      bc = 1;
    } else {
      br = randInt(rng, 4, rows - 5);
      bc = cols - 2;
    }
    const rad = 1.85 + rng() * 1.05;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (dist2d(r, c, br, bc) <= rad + sampleCoastNoise(noise, r, c) * 0.5) {
          carveVoidSafe(grid, r, c, 'deep_sea', spawns, 3.15);
        }
      }
    }
  }
}

// ==================== 6 Sea-Bound 16x28 Irregular Historical Continent Archetypes ====================

interface ArchetypeBlueprint {
  grid: DraftGrid;
  playerSpawn: DevBaseAnchor;
  rivalSpawn: DevBaseAnchor;
  riverSpec: RiverBridgeBuildSpec;
  outpostTargets: Array<{ row: number; col: number; label: string }>;
  landmarks: MapLandmark[];
  subtitleZh: string;
  subtitleEn: string;
  defaultVoidKind: VoidTerrainKind;
  minDeepSeaTiles: number;
  /** Runs after river & bridges are established so interior cliffs/ravines respect bridge abutments */
  decorateInterior: (protectedKeys: ReadonlySet<string>, riverCols: number[]) => void;
}

function buildJiangeGorgeSea2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = DEV_MAP_COLS;
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveSeaBoundContinentCoast(grid, spawns, rng, {
    coastalErosion: 0.94,
    outerCliffBorderBias: 0.28,
    bayCount: 4
  });

  const midR = Math.floor(rows / 2);
  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);

  const riverSpec: RiverBridgeBuildSpec = {
    idPrefix: 'jg',
    baseCol: midC,
    meanderAmp: 1.5,
    phase: rng() * Math.PI * 2,
    mainBridgeRows: [3, 7, 10, 12],
    labels: [
      { id: 'jg_br_1', nameZh: '翠云栈桥', nameEn: 'Cuiyun Plank Bridge' },
      { id: 'jg_br_2', nameZh: '剑门石桥', nameEn: 'Jiange Stone Bridge' },
      { id: 'jg_br_3', nameZh: '白水古渡桥', nameEn: 'Baishui Ford Bridge' },
      { id: 'jg_br_4', nameZh: '昭化铁索桥', nameEn: 'Zhaohua Chain Bridge' }
    ]
  };

  const decorateInterior = (protectedKeys: ReadonlySet<string>, riverCols: number[]) => {
    // Dramatic hourglass alpine cliffs pinching N & S mountain ranges around Jiange gorge
    for (let c = midC - 5; c <= midC + 5; c++) {
      const pinch = Math.max(0, 3 - Math.floor(Math.abs(c - midC) * 0.65));
      for (let r = 1; r <= 1 + pinch; r++) {
        if (Math.abs(c - riverCols[r]) >= 2) {
          carveVoidSafe(grid, r, c, 'cliff', spawns, 3.2, protectedKeys);
        }
      }
      for (let r = rows - 2 - pinch; r <= rows - 2; r++) {
        if (Math.abs(c - riverCols[r]) >= 2) {
          carveVoidSafe(grid, r, c, 'cliff', spawns, 3.2, protectedKeys);
        }
      }
    }

    for (const [r, c] of [
      [midR - 3, midC - 4],
      [midR + 3, midC + 4],
      [midR - 2, midC + 5],
      [midR + 2, midC - 5],
      [5, midC - 7],
      [10, midC + 7]
    ]) {
      setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns, protectedKeys);
    }
    setTerrainSafe(grid, midR - 2, midC - 3, 'mountain', spawns, protectedKeys);
    setTerrainSafe(grid, midR + 2, midC + 3, 'mountain', spawns, protectedKeys);
    setTerrainSafe(grid, midR + 3, midC - 4, 'mountain', spawns, protectedKeys);

    for (const [r, c] of [
      [midR - 1, midC - 4],
      [midR, midC + 4],
      [midR + 1, midC - 3],
      [midR - 2, midC + 3],
      [5, midC + 6],
      [10, midC - 6]
    ]) {
      setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'grass_oil', spawns, protectedKeys);
    }
  };

  const outpostTargets = [
    { row: 4, col: clampCol(midC - 5, cols), label: '翠云哨台' },
    { row: 11, col: clampCol(midC + 5, cols), label: '白水关口' },
    { row: midR - 1, col: clampCol(midC - 3, cols), label: '剑门西隘' },
    { row: midR + 1, col: clampCol(midC + 3, cols), label: '剑阁东营' },
    { row: 11, col: clampCol(midC - 6, cols), label: '昭化古寨' },
    { row: 4, col: clampCol(midC + 6, cols), label: '桔柏津渡' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: midC - 2, nameZh: '剑门险隘', nameEn: 'Jiange Pass', kind: 'pass' },
    { row: 3, col: clampCol(midC - 5, cols), nameZh: '翠云高台', nameEn: 'Cuiyun Ridge', kind: 'peak' },
    { row: 11, col: clampCol(midC + 5, cols), nameZh: '白水关口', nameEn: 'Baishui Gate', kind: 'pass' },
    { row: 11, col: clampCol(midC - 6, cols), nameZh: '昭化古镇', nameEn: 'Zhaohua Camp', kind: 'camp' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    riverSpec,
    outpostTargets,
    landmarks,
    subtitleZh: '沧海群山夹峙白水大江，控扼剑门石桥与栈道即可一夫当关！',
    subtitleEn: 'Sea-bound cliffs and the deep Baishui river pinch the gorge across strategic destructible bridges.',
    defaultVoidKind: 'cliff',
    minDeepSeaTiles: 44,
    decorateInterior
  };
}

function buildGuanduBendSea2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = DEV_MAP_COLS;
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveSeaBoundContinentCoast(grid, spawns, rng, {
    coastalErosion: 1.02,
    outerCliffBorderBias: 0.06,
    bayCount: 4
  });

  const midR = Math.floor(rows / 2);
  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);

  const riverSpec: RiverBridgeBuildSpec = {
    idPrefix: 'gd',
    baseCol: midC,
    meanderAmp: 2.3,
    phase: rng() < 0.5 ? 0.35 : Math.PI + 0.35,
    mainBridgeRows: [3, 6, 9, 12],
    labels: [
      { id: 'gd_br_1', nameZh: '白马浮桥', nameEn: 'Baima Pontoon Bridge' },
      { id: 'gd_br_2', nameZh: '官渡官桥', nameEn: 'Guandu Imperial Bridge' },
      { id: 'gd_br_3', nameZh: '延津铁桥', nameEn: 'Yanjin Iron Bridge' },
      { id: 'gd_br_4', nameZh: '乌巢粮道桥', nameEn: 'Wuchao Supply Bridge' }
    ]
  };

  const decorateInterior = (protectedKeys: ReadonlySet<string>, riverCols: number[]) => {
    for (const [r, cOff] of [
      [4, -5],
      [11, 5],
      [6, 6],
      [9, -6],
      [4, 4],
      [12, -4]
    ]) {
      const c = clampCol(riverCols[r] + cOff, cols);
      setTerrainSafe(grid, r, c, 'highland', spawns, protectedKeys);
    }
    for (const [r, cOff] of [
      [5, -3],
      [5, 3],
      [8, -4],
      [8, 4],
      [10, -3],
      [10, 3],
      [3, 5],
      [12, -5]
    ]) {
      const c = clampCol(riverCols[r] + cOff, cols);
      setTerrainSafe(grid, r, c, 'grass_oil', spawns, protectedKeys);
    }
    // Flanking Yellow River marsh cliffs near northern/southern coves
    carveVoidSafe(grid, 2, clampCol(midC - 6, cols), 'cliff', spawns, 3.3, protectedKeys);
    carveVoidSafe(grid, rows - 3, clampCol(midC + 6, cols), 'cliff', spawns, 3.3, protectedKeys);
  };

  const outpostTargets = [
    { row: 4, col: clampCol(midC - 5, cols), label: '白马古渡' },
    { row: 11, col: clampCol(midC + 5, cols), label: '延津北垒' },
    { row: 5, col: clampCol(midC + 6, cols), label: '乌巢粮坡' },
    { row: 10, col: clampCol(midC - 6, cols), label: '官渡高垒' },
    { row: midR - 1, col: clampCol(midC - 3, cols), label: '阳武营盘' },
    { row: midR + 1, col: clampCol(midC + 3, cols), label: '黎阳渡寨' }
  ];

  const landmarks: MapLandmark[] = [
    { row: 3, col: clampCol(midC - 3, cols), nameZh: '白马古渡', nameEn: 'Baima Ford', kind: 'ford' },
    { row: 9, col: clampCol(midC + 3, cols), nameZh: '延津浮桥', nameEn: 'Yanjin Bridge', kind: 'ford' },
    { row: 5, col: clampCol(midC + 6, cols), nameZh: '乌巢粮坡', nameEn: 'Wuchao Depot', kind: 'basin' },
    { row: 10, col: clampCol(midC - 6, cols), nameZh: '官渡古垒', nameEn: 'Guandu Rampart', kind: 'camp' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    riverSpec,
    outpostTargets,
    landmarks,
    subtitleZh: '渤海沧涛切入深湾，黄河天堑与白马、官渡、延津名桥锁钥中原！',
    subtitleEn: 'Ocean bays frame the deep Yellow River and its iconic destructible bridges to Wuchao.',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 68,
    decorateInterior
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
    outerCliffBorderBias: 0.24,
    bayCount: 4
  });

  const midR = Math.floor(rows / 2);
  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);

  const riverSpec: RiverBridgeBuildSpec = {
    idPrefix: 'qs',
    baseCol: midC,
    meanderAmp: 1.6,
    phase: rng() * Math.PI * 2,
    mainBridgeRows: [3, 6, 10, 13],
    labels: [
      { id: 'qs_br_1', nameZh: '街亭北涧桥', nameEn: 'Jieting North Bridge' },
      { id: 'qs_br_2', nameZh: '渭水浮桥', nameEn: 'Wei River Pontoon' },
      { id: 'qs_br_3', nameZh: '卤城南桥', nameEn: 'Lucheng South Bridge' },
      { id: 'qs_br_4', nameZh: '木门古桥', nameEn: 'Mumen Gorge Bridge' }
    ]
  };

  const decorateInterior = (protectedKeys: ReadonlySet<string>, riverCols: number[]) => {
    // Twin Mt. Qishan cliff massifs flanking West & East of the central river gorge
    for (const [cr, cc] of [
      [midR, midC - 5],
      [midR, midC + 5]
    ]) {
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const r = cr + dr;
          const c = cc + dc;
          if (Math.abs(dr) * 1.15 + Math.abs(dc) * 0.95 <= 2.35 && Math.abs(c - riverCols[clampRow(r, rows)]) >= 2) {
            carveVoidSafe(grid, r, c, 'cliff', spawns, 3.2, protectedKeys);
          }
        }
      }
    }

    for (const [r, c] of [
      [3, midC - 4],
      [3, midC + 4],
      [12, midC - 4],
      [12, midC + 4],
      [midR, midC - 8],
      [midR, midC + 8]
    ]) {
      setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns, protectedKeys);
    }
    setTerrainSafe(grid, midR - 2, midC - 7, 'mountain', spawns, protectedKeys);
    setTerrainSafe(grid, midR + 2, midC + 7, 'mountain', spawns, protectedKeys);
    for (const [r, c] of [
      [4, midC - 2],
      [4, midC + 2],
      [11, midC - 2],
      [11, midC + 2],
      [7, midC - 8],
      [8, midC + 8]
    ]) {
      setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'grass_oil', spawns, protectedKeys);
    }
  };

  const outpostTargets = [
    { row: 3, col: clampCol(midC - 4, cols), label: '街亭高台' },
    { row: 12, col: clampCol(midC + 4, cols), label: '卤城南道' },
    { row: midR, col: clampCol(midC - 8, cols), label: '西县隘口' },
    { row: midR, col: clampCol(midC + 8, cols), label: '上邽东关' },
    { row: 3, col: clampCol(midC + 5, cols), label: '冀城北寨' },
    { row: 12, col: clampCol(midC - 5, cols), label: '陈仓南哨' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: clampCol(midC - 5, cols), nameZh: '祁山西峰', nameEn: 'West Mt. Qishan', kind: 'peak' },
    { row: midR, col: clampCol(midC + 5, cols), nameZh: '祁山东岭', nameEn: 'East Mt. Qishan', kind: 'peak' },
    { row: 3, col: clampCol(midC - 4, cols), nameZh: '街亭高台', nameEn: 'Jieting Terrace', kind: 'pass' },
    { row: 12, col: clampCol(midC + 4, cols), nameZh: '卤城南道', nameEn: 'Lucheng Road', kind: 'basin' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    riverSpec,
    outpostTargets,
    landmarks,
    subtitleZh: '沧海环抱双峰祁山与渭水天堑，北出街亭、南绕卤城夺桥合围！',
    subtitleEn: 'A sea-ringed continent split by twin Mt. Qishan peaks and the deep Wei River bridges.',
    defaultVoidKind: 'cliff',
    minDeepSeaTiles: 46,
    decorateInterior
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
    outerCliffBorderBias: 0.12,
    bayCount: 4
  });

  const midR = Math.floor(rows / 2);
  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);

  const riverSpec: RiverBridgeBuildSpec = {
    idPrefix: 'hz',
    baseCol: midC,
    meanderAmp: 2.0,
    phase: nwToSe ? 0.6 : -0.6,
    mainBridgeRows: [3, 8, 12],
    labels: [
      { id: 'hz_br_1', nameZh: '褒斜栈桥', nameEn: 'Baoxie Gorge Bridge' },
      { id: 'hz_br_2', nameZh: '汉水石桥', nameEn: 'Han River Stone Bridge' },
      { id: 'hz_br_3', nameZh: '阳平关桥', nameEn: 'Yangping Gate Bridge' },
      { id: 'hz_br_4', nameZh: '沔水南桥', nameEn: 'Mian River South Bridge' }
    ],
    includeVerticalTributary: true
  };

  const decorateInterior = (protectedKeys: ReadonlySet<string>, riverCols: number[]) => {
    // Diagonal northern cliffs & southern forested ravines framing the Hanzhong corridor
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (!grid.playable[r][c] || Math.abs(c - riverCols[r]) <= 1) continue;
        const nr = r / (rows - 1);
        const nc = c / (cols - 1);
        const signed = nwToSe ? nc - nr : nc + nr - 1;
        const jitter = (rng() - 0.5) * 0.1;
        if (signed + jitter > 0.56) {
          carveVoidSafe(grid, r, c, signed > 0.7 ? 'deep_sea' : 'cliff', spawns, 3.2, protectedKeys);
        } else if (signed + jitter < -0.56) {
          carveVoidSafe(grid, r, c, signed < -0.7 ? 'deep_sea' : 'ravine', spawns, 3.2, protectedKeys);
        }
      }
    }

    for (const [r, c] of [
      [midR - 3, midC - 4],
      [midR + 3, midC + 4],
      [midR - 2, midC + 4],
      [midR + 2, midC - 4]
    ]) {
      setTerrainSafe(grid, clampRow(r, rows), clampCol(c, cols), 'highland', spawns, protectedKeys);
    }
    setTerrainSafe(grid, midR - 2, midC - 6, 'mountain', spawns, protectedKeys);
    setTerrainSafe(grid, midR + 2, midC + 6, 'mountain', spawns, protectedKeys);
    for (let k = -3; k <= 3; k++) {
      const r = clampRow(midR + Math.round(k * 0.7), rows);
      const c = clampCol(midC + k * 2, cols);
      setTerrainSafe(grid, r, c, 'grass_oil', spawns, protectedKeys);
    }
  };

  const outpostTargets = [
    { row: 4, col: clampCol(midC - 4, cols), label: '定军高坡' },
    { row: 11, col: clampCol(midC + 4, cols), label: '阳平古关' },
    { row: midR, col: clampCol(midC - 6, cols), label: '南郑粮谷' },
    { row: midR, col: clampCol(midC + 6, cols), label: '米仓古道' },
    { row: 4, col: clampCol(midC + 5, cols), label: '褒斜北营' },
    { row: 12, col: clampCol(midC - 5, cols), label: '沔阳南寨' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: clampCol(midC - 2, cols), nameZh: '褒斜栈道', nameEn: 'Baoxie Plank Road', kind: 'pass' },
    { row: 4, col: clampCol(midC - 4, cols), nameZh: '定军高坡', nameEn: 'Mt. Dingjun', kind: 'peak' },
    { row: 11, col: clampCol(midC + 4, cols), nameZh: '阳平古关', nameEn: 'Yangping Gate', kind: 'pass' },
    { row: midR, col: clampCol(midC - 6, cols), nameZh: '南郑盆地', nameEn: 'Nanzheng Basin', kind: 'basin' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    riverSpec,
    outpostTargets,
    landmarks,
    subtitleZh: '沧海深湾配汉水、沔水四桥交汇，北崖南涧锁钥褒斜古道！',
    subtitleEn: 'Deep coves, alpine cliffs, and branching Han River bridges carve a diagonal grand theater.',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 62,
    decorateInterior
  };
}

function buildChibiShoalsSea2D(rng: () => number): ArchetypeBlueprint {
  const rows = DEV_MAP_ROWS;
  const cols = DEV_MAP_COLS;
  const grid = createDraftGrid(rows, cols);
  const { playerSpawn, rivalSpawn } = rollSpawnPair(rows, cols, rng);
  const spawns = [playerSpawn, rivalSpawn];

  carveSeaBoundContinentCoast(grid, spawns, rng, {
    coastalErosion: 1.08,
    outerCliffBorderBias: 0,
    bayCount: 5
  });

  const midR = Math.floor(rows / 2);
  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);

  const riverSpec: RiverBridgeBuildSpec = {
    idPrefix: 'cb',
    baseCol: midC,
    meanderAmp: 2.2,
    phase: rng() * Math.PI * 2,
    mainBridgeRows: [3, 8, 12],
    labels: [
      { id: 'cb_br_1', nameZh: '乌林连舟桥', nameEn: 'Wulin Chained Bridge' },
      { id: 'cb_br_2', nameZh: '赤壁江心桥', nameEn: 'Chibi Sandbar Bridge' },
      { id: 'cb_br_3', nameZh: '华容渡桥', nameEn: 'Huarong Ferry Bridge' },
      { id: 'cb_br_4', nameZh: '芦洲北桥', nameEn: 'Reed Isle North Bridge' }
    ],
    includeVerticalTributary: true
  };

  const decorateInterior = (protectedKeys: ReadonlySet<string>, riverCols: number[]) => {
    // Interior Yangtze coves & reed fire-ambush sandbars flanking the main deep_water channel
    for (const [r, cOff] of [
      [2, -4],
      [2, -3],
      [3, -4],
      [12, 3],
      [12, 4],
      [13, 3]
    ]) {
      const c = clampCol(riverCols[r] + cOff, cols);
      carveVoidSafe(grid, r, c, 'deep_sea', spawns, 3.25, protectedKeys);
    }

    // Lush reed fire-oil marshes on both riverbanks for signature Chibi fire tactics
    for (let r = midR - 2; r <= midR + 2; r++) {
      for (const cOff of [-3, -2, 2, 3]) {
        const c = clampCol(riverCols[r] + cOff, cols);
        if (rng() < 0.72) {
          setTerrainSafe(grid, r, c, 'grass_oil', spawns, protectedKeys);
        }
      }
    }
    for (const [r, cOff] of [
      [5, -6],
      [10, -6],
      [5, 6],
      [10, 6]
    ]) {
      const c = clampCol(riverCols[r] + cOff, cols);
      setTerrainSafe(grid, r, c, 'highland', spawns, protectedKeys);
    }
  };

  const outpostTargets = [
    { row: 4, col: clampCol(midC + 4, cols), label: '乌林芦泽' },
    { row: 11, col: clampCol(midC - 4, cols), label: '赤壁水寨' },
    { row: midR, col: clampCol(midC - 3, cols), label: '连舟西岸' },
    { row: midR, col: clampCol(midC + 3, cols), label: '江心沙洲' },
    { row: 4, col: clampCol(midC - 6, cols), label: '夏口前哨' },
    { row: 11, col: clampCol(midC + 6, cols), label: '华容岸口' }
  ];

  const landmarks: MapLandmark[] = [
    { row: midR, col: clampCol(midC + 2, cols), nameZh: '江心沙洲', nameEn: 'Yangtze Sandbar', kind: 'ford' },
    { row: 4, col: clampCol(midC + 4, cols), nameZh: '乌林芦泽', nameEn: 'Wulin Reed Marsh', kind: 'basin' },
    { row: 11, col: clampCol(midC - 4, cols), nameZh: '赤壁江崖', nameEn: 'Red Cliffs Bluff', kind: 'peak' },
    { row: 11, col: clampCol(midC + 6, cols), nameZh: '华容古道', nameEn: 'Huarong Shore', kind: 'pass' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    riverSpec,
    outpostTargets,
    landmarks,
    subtitleZh: '东海怒涛与长江深水切出群岛江洲，夺桥火攻乌林沙洲或遣火鸢越江！',
    subtitleEn: 'Vast seas and deep Yangtze straits link fire-ambush islands via destructible bridges.',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 76,
    decorateInterior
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
    outerCliffBorderBias: 0.08,
    bayCount: 4
  });

  const flip = rng() < 0.5;
  const midC = Math.floor(cols / 2) + randInt(rng, -1, 1);

  const riverSpec: RiverBridgeBuildSpec = {
    idPrefix: 'yl',
    baseCol: midC,
    meanderAmp: 2.1,
    phase: flip ? 0.8 : -0.8,
    mainBridgeRows: [3, 6, 9, 12],
    labels: [
      { id: 'yl_br_1', nameZh: '猇亭林涧桥', nameEn: 'Xiaoting Ravine Bridge' },
      { id: 'yl_br_2', nameZh: '夷道浮桥', nameEn: 'Yidao Pontoon Bridge' },
      { id: 'yl_br_3', nameZh: '秭归索桥', nameEn: 'Zigui Suspension Bridge' },
      { id: 'yl_br_4', nameZh: '马鞍溪桥', nameEn: 'Ma-an Creek Bridge' }
    ]
  };

  const decorateInterior = (protectedKeys: ReadonlySet<string>, riverCols: number[]) => {
    // Interlocking serpentine forest ravines on both sides of the gorge river
    const westFinC = clampCol(midC - 6, cols);
    const eastFinC = clampCol(midC + 6, cols);
    const carveRavineFinger = (colCenter: number, fromTop: boolean, depth: number) => {
      for (let step = 0; step < depth; step++) {
        const r = fromTop ? 1 + step : rows - 2 - step;
        for (let dc = -1; dc <= 1; dc++) {
          const c = clampCol(colCenter + dc, cols);
          if (Math.abs(c - riverCols[r]) >= 2) {
            carveVoidSafe(grid, r, c, 'ravine', spawns, 3.2, protectedKeys);
          }
        }
      }
    };
    carveRavineFinger(westFinC, flip, 5);
    carveRavineFinger(eastFinC, !flip, 5);

    for (let r = 3; r < rows - 3; r++) {
      for (const cOff of [-4, -3, 3, 4]) {
        const c = clampCol(riverCols[r] + cOff, cols);
        if (rng() < 0.58) {
          setTerrainSafe(grid, r, c, 'grass_oil', spawns, protectedKeys);
        }
      }
    }
    for (const [r, c] of [
      [flip ? 11 : 4, westFinC],
      [flip ? 4 : 11, eastFinC],
      [7, clampCol(midC - 8, cols)],
      [8, clampCol(midC + 8, cols)]
    ]) {
      setTerrainSafe(grid, r, c, 'highland', spawns, protectedKeys);
    }
  };

  const outpostTargets = [
    { row: flip ? 8 : 7, col: clampCol(midC - 3, cols), label: '猇亭林隘' },
    { row: flip ? 11 : 4, col: clampCol(midC - 6, cols), label: '七百里连营' },
    { row: flip ? 4 : 11, col: clampCol(midC + 6, cols), label: '夷道林口' },
    { row: flip ? 7 : 8, col: clampCol(midC + 3, cols), label: '马鞍山坡' },
    { row: flip ? 4 : 11, col: clampCol(midC - 3, cols), label: '秭归山寨' },
    { row: flip ? 11 : 4, col: clampCol(midC + 3, cols), label: '枝江林营' }
  ];

  const landmarks: MapLandmark[] = [
    { row: flip ? 8 : 7, col: clampCol(midC - 3, cols), nameZh: '猇亭林隘', nameEn: 'Xiaoting Pass', kind: 'pass' },
    { row: flip ? 11 : 4, col: clampCol(midC - 6, cols), nameZh: '七百里连营', nameEn: 'Linked Forest Camps', kind: 'basin' },
    { row: flip ? 7 : 8, col: clampCol(midC + 3, cols), nameZh: '马鞍山坡', nameEn: 'Ma-an Ridge', kind: 'peak' },
    { row: flip ? 4 : 11, col: clampCol(midC + 6, cols), nameZh: '夷道古林', nameEn: 'Yidao Woods', kind: 'camp' }
  ];

  return {
    grid,
    playerSpawn,
    rivalSpawn,
    riverSpec,
    outpostTargets,
    landmarks,
    subtitleZh: '沧海半岛内嵌密林幽涧与峡江天险，猇亭索桥直通七百里火油连营！',
    subtitleEn: 'A sea-bound peninsula split by forested ravines and deep gorge bridges into fire-ambush camps.',
    defaultVoidKind: 'deep_sea',
    minDeepSeaTiles: 62,
    decorateInterior
  };
}

// ==================== Strict Anti-Rectangular, River-Watertight & Playability Guarantees ====================

function enforceFortifiedCampClearing(
  grid: DraftGrid,
  anchor: DevBaseAnchor,
  riverChannelKeys: ReadonlySet<string>
): number[] {
  const { rows, cols } = grid;

  // Guarantee the 3x3 immediate inland citadel courtyard is open plain ground
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = anchor.row + dr;
      const c = anchor.col + dc;
      if (r >= 1 && r < rows - 1 && c >= 1 && c < cols - 1 && !riverChannelKeys.has(cellKey(r, c))) {
        restorePlayable(grid, r, c, 'plain');
      }
    }
  }

  // Guarantee >= 18 buildable cells within distance 3.8 (strictly keeping outer ocean & river intact!)
  const candidates: Array<{ r: number; c: number; d: number }> = [];
  let buildable = 0;
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (riverChannelKeys.has(cellKey(r, c))) continue;
      const d = dist2d(r, c, anchor.row, anchor.col);
      if (d <= 3.8) {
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
    if (buildable >= 20) break;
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
 * Guarantees on the 16x28 epic continent:
 * - ALL 4 outer borders have >= 75% (strictly >= 65%) non-playable ocean/cliff tiles
 * - `deep_sea >= minDeepSeaTiles`
 * - Total carved void cells stay cleanly in `165..235` (leaving `213..283` playable tiles)
 * - NEVER touches `riverChannelKeys` (watertight river!) or `protectedKeys` (bridges/abutments/roads/outposts!)
 */
function enforceSeaBoundSilhouetteAndBudget(
  grid: DraftGrid,
  minDeepSeaTiles: number,
  spawns: readonly DevBaseAnchor[],
  protectedKeys: ReadonlySet<string>,
  riverChannelKeys: ReadonlySet<string>
): void {
  const { rows, cols } = grid;

  // 1. Guarantee each of the 4 outer edges has >= 75% non-playable tiles
  const enforceEdge = (cells: Array<[number, number]>, minVoid: number) => {
    let voidN = 0;
    const playableEdge: Array<{ r: number; c: number; spawnDist: number }> = [];
    for (const [r, c] of cells) {
      if (!grid.playable[r][c]) {
        voidN++;
      } else if (!protectedKeys.has(cellKey(r, c))) {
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

  enforceEdge(topEdge, Math.ceil(cols * 0.75)); // >= 21 of 28
  enforceEdge(botEdge, Math.ceil(cols * 0.75)); // >= 21 of 28
  enforceEdge(leftEdge, Math.ceil(rows * 0.75)); // >= 12 of 16
  enforceEdge(rightEdge, Math.ceil(rows * 0.75)); // >= 12 of 16

  // 2. Ensure deep_sea tile count meets archetype minimum (promoting outer border void tiles first, never river)
  let seaCount = countDeepSeaCells(grid);
  if (seaCount < minDeepSeaTiles) {
    for (let r = 0; r < rows && seaCount < minDeepSeaTiles; r++) {
      for (let c = 0; c < cols && seaCount < minDeepSeaTiles; c++) {
        if (
          !grid.playable[r][c] &&
          grid.voidKinds[r][c] !== 'deep_sea' &&
          !riverChannelKeys.has(cellKey(r, c)) &&
          isBorderCell(r, c, rows, cols)
        ) {
          grid.voidKinds[r][c] = 'deep_sea';
          seaCount++;
        }
      }
    }
  }

  // 3. Enforce total void count >= 170 (and deep_sea >= minDeepSeaTiles) by organically
  //    expanding coastal bays away from spawns, roads, bridges, abutments & outposts
  let voidCount = countVoidCells(grid);
  if (voidCount < 170 || seaCount < minDeepSeaTiles) {
    const coveCandidates: Array<{ r: number; c: number; score: number }> = [];
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (!grid.playable[r][c]) continue;
        const key = cellKey(r, c);
        if (protectedKeys.has(key) || riverChannelKeys.has(key)) continue;
        const minSpawnDist = Math.min(
          dist2d(r, c, spawns[0].row, spawns[0].col),
          dist2d(r, c, spawns[1].row, spawns[1].col)
        );
        if (minSpawnDist <= 4.0) continue;
        const edgeDist = Math.min(r, rows - 1 - r, c, cols - 1 - c);
        const touchesSea = hasNeighborVoidKind(grid, r, c, 'deep_sea') ? 10 : 0;
        coveCandidates.push({
          r,
          c,
          score: touchesSea + minSpawnDist * 1.5 - edgeDist * 4.5
        });
      }
    }
    coveCandidates.sort((a, b) => b.score - a.score);
    for (const cand of coveCandidates) {
      if (voidCount >= 176 && seaCount >= minDeepSeaTiles) break;
      grid.playable[cand.r][cand.c] = false;
      grid.voidKinds[cand.r][cand.c] = 'deep_sea';
      grid.terrains[cand.r][cand.c] = 'plain';
      voidCount++;
      seaCount++;
    }
  }

  // 4. Cap total void count <= 230 (leaving 218..283 playable tiles!) by restoring
  //    innermost non-border, non-river void tiles adjacent to playable land without violating deep_sea min
  if (voidCount > 230) {
    const restoreCands: Array<{ r: number; c: number; score: number }> = [];
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (grid.playable[r][c]) continue;
        if (riverChannelKeys.has(cellKey(r, c))) continue; // NEVER puncture the watertight river!
        const edgeDist = Math.min(r, rows - 1 - r, c, cols - 1 - c);
        const playN = countPlayableNeighbors(grid, r, c);
        const isSea = grid.voidKinds[r][c] === 'deep_sea';
        restoreCands.push({
          r,
          c,
          score: edgeDist * 6 + playN * 3 + (isSea ? 0 : 4)
        });
      }
    }
    restoreCands.sort((a, b) => b.score - a.score);
    for (const cand of restoreCands) {
      if (voidCount <= 226) break;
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
  used: Array<{ row: number; col: number }>,
  forbiddenKeys: ReadonlySet<string>
): { row: number; col: number; label: string } {
  const { rows, cols } = grid;
  const targetR = Math.max(2, Math.min(rows - 3, cand.row));
  const targetC = Math.max(2, Math.min(cols - 3, cand.col));

  let best: { row: number; col: number; score: number } | null = null;
  for (let r = 2; r < rows - 2; r++) {
    for (let c = 2; c < cols - 2; c++) {
      if (!grid.playable[r][c]) continue;
      if (forbiddenKeys.has(cellKey(r, c))) continue;
      const t = grid.terrains[r][c];
      if (t === 'mountain' || t === 'water') continue;
      if (spawns.some((sp) => dist2d(r, c, sp.row, sp.col) < 4.2)) continue;
      if (used.some((u) => dist2d(r, c, u.row, u.col) < 3.4)) continue;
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

  let fallback: { row: number; col: number; score: number } | null = null;
  for (let r = 2; r < rows - 2; r++) {
    for (let c = 2; c < cols - 2; c++) {
      if (!grid.playable[r][c]) continue;
      if (forbiddenKeys.has(cellKey(r, c))) continue;
      const t = grid.terrains[r][c];
      if (t === 'mountain' || t === 'water') continue;
      if (spawns.some((sp) => dist2d(r, c, sp.row, sp.col) < 3.2)) continue;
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

  // Last-resort safe non-river restore
  for (let dr = 0; dr <= 3; dr++) {
    for (const sgn of [1, -1]) {
      const rr = clampRow(targetR + dr * sgn, rows);
      const cc = targetC;
      if (!forbiddenKeys.has(cellKey(rr, cc)) && !used.some((u) => u.row === rr && u.col === cc)) {
        restorePlayable(grid, rr, cc, 'plain');
        used.push({ row: rr, col: cc });
        return { row: rr, col: cc, label: cand.label };
      }
    }
  }
  restorePlayable(grid, targetR, targetC, 'plain');
  used.push({ row: targetR, col: targetC });
  return { row: targetR, col: targetC, label: cand.label };
}

function pickWastelandPlotsNearSpawn(
  grid: DraftGrid,
  anchor: DevBaseAnchor,
  roadSet: ReadonlySet<string>,
  forbiddenSet: ReadonlySet<string>,
  rng: () => number
): Array<{ row: number; col: number }> {
  const { rows, cols } = grid;
  const candidates: Array<{ row: number; col: number; priority: number }> = [];

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (!grid.playable[r][c]) continue;
      const t = grid.terrains[r][c];
      if (t !== 'plain' && t !== 'highland') continue;
      const key = cellKey(r, c);
      if (forbiddenSet.has(key)) continue;
      const d = dist2d(r, c, anchor.row, anchor.col);
      if (d < 1.35 || d > 5.2) continue;
      const onRoadPenalty = roadSet.has(key) ? 2.5 : 0;
      const idealDist = Math.abs(d - 2.8);
      candidates.push({ row: r, col: c, priority: idealDist + onRoadPenalty + rng() * 0.9 });
    }
  }

  candidates.sort((a, b) => a.priority - b.priority);
  const desired = randInt(rng, 6, 8);
  const picked: Array<{ row: number; col: number }> = [];

  for (const cand of candidates) {
    if (picked.length >= desired) break;
    if (picked.some((p) => dist2d(p.row, p.col, cand.row, cand.col) < 1.35)) continue;
    picked.push({ row: cand.row, col: cand.col });
  }

  for (const cand of candidates) {
    if (picked.length >= 6) break;
    if (!picked.some((p) => p.row === cand.row && p.col === cand.col)) {
      picked.push({ row: cand.row, col: cand.col });
    }
  }

  return picked;
}

function pickNeutralExplorationCrates(
  grid: DraftGrid,
  spawns: readonly DevBaseAnchor[],
  reachable: boolean[][],
  usedKeys: ReadonlySet<string>,
  rng: () => number
): Array<{ row: number; col: number; kind: 'resources' | 'combo' }> {
  const { rows, cols } = grid;
  const candidates: Array<{ row: number; col: number; score: number }> = [];

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (!reachable[r]?.[c]) continue;
      const t = grid.terrains[r][c];
      if (t === 'mountain' || t === 'water') continue;
      const key = cellKey(r, c);
      if (usedKeys.has(key)) continue;

      const d0 = dist2d(r, c, spawns[0].row, spawns[0].col);
      const d1 = dist2d(r, c, spawns[1].row, spawns[1].col);
      if (d0 < 4.8 || d1 < 4.8) continue;

      const coastBonus = hasNeighborVoidKind(grid, r, c, 'deep_sea') ? 4.5 : 1.0;
      candidates.push({ row: r, col: c, score: coastBonus + rng() * 5 });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const desired = randInt(rng, 4, 6);
  const picked: Array<{ row: number; col: number; kind: 'resources' | 'combo' }> = [];

  for (const cand of candidates) {
    if (picked.length >= desired) break;
    if (picked.some((p) => dist2d(p.row, p.col, cand.row, cand.col) < 3.6)) continue;
    picked.push({
      row: cand.row,
      col: cand.col,
      kind: picked.length % 3 === 2 ? 'combo' : 'resources'
    });
  }

  for (const cand of candidates) {
    if (picked.length >= 4) break;
    if (!picked.some((p) => p.row === cand.row && p.col === cand.col)) {
      picked.push({ row: cand.row, col: cand.col, kind: 'resources' });
    }
  }

  return picked;
}

/**
 * River-safe BFS self-healer: routes ONLY around `riverChannelKeys` through named bridges
 * so it heals pinched-off cliffs/ravines without EVER punching an accidental leak through
 * the watertight `deep_water` river channel!
 */
function healPathWithoutBreachingRiver(
  grid: DraftGrid,
  from: { row: number; col: number },
  to: { row: number; col: number },
  riverChannelKeys: ReadonlySet<string>,
  bridgeKeys: ReadonlySet<string>
): void {
  const pathPts = findWeightedPath2D(
    grid,
    from.row,
    from.col,
    to.row,
    to.col,
    riverChannelKeys,
    bridgeKeys
  );
  for (const pt of pathPts) {
    const key = cellKey(pt.row, pt.col);
    if (riverChannelKeys.has(key)) continue;
    if (!isPassable(grid, pt.row, pt.col)) {
      restorePlayable(grid, pt.row, pt.col, bridgeKeys.has(key) ? 'water' : 'plain');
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
 * Generates a deterministic, epic irregular sea-bound 2D RTS Three Kingdoms historical war map
 * (`16 rows × 28 cols`, `448` cells) surrounded by impassable ocean (`deep_sea`), bisected by
 * watertight impassable `deep_water` rivers spanned by `3..4` named destructible/repairable
 * bridges (`BridgeBlueprint[]`, `maxHp: 900`), with `5..6` balanced territory strongholds,
 * inland peninsula spawns (`>= 18` buildable camp tiles), anti-rectangular coastlines
 * (`>= 65%` void on all 4 outer edges), 100% 2D BFS reachability with bridges intact, and true
 * river separation when bridges are destroyed!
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

  // 1. Carve watertight impassable deep_water river channel + 3..4 named destructible bridges
  const { bridges, riverChannelKeys, bridgeKeys, abutmentKeys, riverCols } =
    carveWatertightRiverAndBridges(grid, bp.riverSpec, spawns, rng);

  const coreProtectedKeys = new Set<string>([...bridgeKeys, ...abutmentKeys]);

  // 2. Decorate archetype-specific interior cliffs, ravines, highlands & reed oil plains
  bp.decorateInterior(coreProtectedKeys, riverCols);

  // Re-assert bridge cells & opposing dry abutments in case any interior detail touched them
  for (const br of bridges) {
    restorePlayable(grid, br.row, br.col, 'water');
    if (br.orientation === 'h') {
      restorePlayable(grid, br.row, br.col - 1, 'plain');
      restorePlayable(grid, br.row, br.col + 1, 'plain');
    } else {
      restorePlayable(grid, br.row - 1, br.col, 'plain');
      restorePlayable(grid, br.row + 1, br.col, 'plain');
    }
  }

  // 3. Guarantee fortified inland camp clearings (>= 18 buildable cells around BOTH spawns)
  const playerCampRows = enforceFortifiedCampClearing(grid, playerSpawn, riverChannelKeys);
  const rivalCampRows = enforceFortifiedCampClearing(grid, rivalSpawn, riverChannelKeys);

  // 4. Place 5..6 balanced playable territory strongholds (never on rivers, bridges, or abutments)
  const outpostForbidden = new Set<string>([
    ...riverChannelKeys,
    ...bridgeKeys,
    ...abutmentKeys
  ]);
  const desiredOutposts = Math.min(bp.outpostTargets.length, randInt(rng, 5, 6));
  const usedOutposts: Array<{ row: number; col: number }> = [];
  const outpostCells = bp.outpostTargets
    .slice(0, desiredOutposts)
    .map((cand) => pickNearestPlayableOutpost2D(grid, cand, spawns, usedOutposts, outpostForbidden));

  // 5. Stitch 2 distinct winding military road routes cleanly THROUGH named bridges (never breaching deep_water!)
  const bridgeWp1 = bridges[0] ?? outpostCells[0];
  const bridgeWp2 = bridges[Math.min(2, bridges.length - 1)] ?? bridges[0] ?? outpostCells[1];
  const primaryPts = stitchRoad2D(
    grid,
    playerSpawn,
    bridgeWp1,
    rivalSpawn,
    riverChannelKeys,
    bridgeKeys
  );
  const primarySet = new Set(primaryPts.map((p) => cellKey(p.row, p.col)));
  const secondaryPts = stitchRoad2D(
    grid,
    playerSpawn,
    bridgeWp2,
    rivalSpawn,
    riverChannelKeys,
    bridgeKeys,
    (r, c) => (primarySet.has(cellKey(r, c)) ? 3.4 : 0)
  );

  const roads: MapRoadSegment[] = [
    { points: primaryPts, isPrimary: true },
    { points: secondaryPts, isPrimary: false }
  ];

  const roadKeySet = new Set<string>();
  for (const seg of roads) {
    for (const pt of seg.points) {
      const key = cellKey(pt.row, pt.col);
      if (riverChannelKeys.has(key)) continue;
      roadKeySet.add(key);
      if (!grid.playable[pt.row][pt.col] || grid.terrains[pt.row][pt.col] === 'mountain') {
        restorePlayable(grid, pt.row, pt.col, bridgeKeys.has(key) ? 'water' : 'plain');
      }
    }
  }

  // 6. Enforce sea-bound outer borders (>= 75% void), deep_sea minimum & void budget (165..235)
  const outpostKeySet = new Set(outpostCells.map((o) => cellKey(o.row, o.col)));
  const protectedKeys = new Set<string>([
    ...roadKeySet,
    ...outpostKeySet,
    ...bridgeKeys,
    ...abutmentKeys
  ]);
  enforceSeaBoundSilhouetteAndBudget(
    grid,
    bp.minDeepSeaTiles,
    spawns,
    protectedKeys,
    riverChannelKeys
  );

  // Re-assert camp clearings & bridge decks/abutments cleanly
  enforceFortifiedCampClearing(grid, playerSpawn, riverChannelKeys);
  enforceFortifiedCampClearing(grid, rivalSpawn, riverChannelKeys);
  for (const br of bridges) {
    restorePlayable(grid, br.row, br.col, 'water');
    if (br.orientation === 'h') {
      restorePlayable(grid, br.row, br.col - 1, 'plain');
      restorePlayable(grid, br.row, br.col + 1, 'plain');
    } else {
      restorePlayable(grid, br.row - 1, br.col, 'plain');
      restorePlayable(grid, br.row + 1, br.col, 'plain');
    }
  }

  // 7. Strict 2D 4-neighbor river-safe BFS connectivity validator (intact bridges -> 100% connected!)
  let reachable = computeReachableFromAnchor(grid, playerSpawn);
  const requiredTargets: Array<{ row: number; col: number }> = [
    rivalSpawn,
    ...outpostCells,
    ...bridges.flatMap((br) =>
      br.orientation === 'h'
        ? [
            { row: br.row, col: br.col - 1 },
            { row: br.row, col: br.col + 1 }
          ]
        : [
            { row: br.row - 1, col: br.col },
            { row: br.row + 1, col: br.col }
          ]
    )
  ];

  for (const tgt of requiredTargets) {
    if (!reachable[tgt.row]?.[tgt.col]) {
      healPathWithoutBreachingRiver(grid, playerSpawn, tgt, riverChannelKeys, bridgeKeys);
      reachable = computeReachableFromAnchor(grid, playerSpawn);
    }
  }

  // 7b. Sweep detached unreachable 1-cell land speckles into deep_sea (respecting void budget <= 233)
  let currentVoid = countVoidCells(grid);
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const key = cellKey(r, c);
      if (
        grid.playable[r][c] &&
        !reachable[r][c] &&
        grid.terrains[r][c] !== 'mountain' &&
        !protectedKeys.has(key) &&
        currentVoid < 233
      ) {
        grid.playable[r][c] = false;
        grid.voidKinds[r][c] = 'deep_sea';
        grid.terrains[r][c] = 'plain';
        currentVoid++;
      }
    }
  }

  // 8. Pick 6..8 reclaimable wasteland plots clustered organically near playerSpawn
  const forbiddenForWasteland = new Set<string>([
    ...outpostKeySet,
    ...bridgeKeys,
    ...abutmentKeys,
    cellKey(playerSpawn.row, playerSpawn.col),
    cellKey(rivalSpawn.row, rivalSpawn.col)
  ]);
  const wastelandPlots = pickWastelandPlotsNearSpawn(
    grid,
    playerSpawn,
    roadKeySet,
    forbiddenForWasteland,
    rng
  );

  // 9. Pick 4..6 neutral exploration supply caches in coastal valleys & flanks
  const usedForCrates = new Set<string>([
    ...forbiddenForWasteland,
    ...wastelandPlots.map((w) => cellKey(w.row, w.col))
  ]);
  const neutralCrates = pickNeutralExplorationCrates(grid, spawns, reachable, usedForCrates, rng);

  // 10. Snap non-peak historical landmarks cleanly onto reachable playable tiles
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
 * while preserving the exact same 16x28 sea-bound continent, rivers, bridges, and outposts!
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
    for (const pt of seg.points) roadSet.add(cellKey(pt.row, pt.col));
  }
  const forbidden = new Set<string>([
    ...map.outpostCells.map((o) => cellKey(o.row, o.col)),
    ...map.bridges.map((b) => cellKey(b.row, b.col)),
    cellKey(map.playerSpawn.row, map.playerSpawn.col),
    cellKey(map.rivalSpawn.row, map.rivalSpawn.col)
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
