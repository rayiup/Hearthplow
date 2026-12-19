export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'timeout';

export type UpgradeId = 'blade' | 'engine' | 'boost' | 'salt';

export type CellKind = 'none' | 'road' | 'drift' | 'ice';

export interface UpgradeState {
  blade: number;
  engine: number;
  boost: number;
  salt: number;
}

export interface UpgradeMeta {
  id: UpgradeId;
  key: string;
  label: string;
  effectLabel: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
}

export interface DerivedStats {
  plowWidth: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  boostCapacity: number;
  boostRecharge: number;
  boostSpeedMult: number;
  comboWindow: number;
  coinMultiplier: number;
  saltRadius: number;
}

export interface VillageCollider {
  id: string;
  x: number;
  z: number;
  hx: number;
  hz: number;
  kind: 'building' | 'fountain' | 'lamp' | 'tree';
}

export interface SnowGridData {
  size: number;
  worldSpan: number;
  cellSize: number;
  kind: CellKind[];
  depth: number[];
  maxDepth: number[];
  roadIndices: number[];
  totalInitialSnow: number;
  clearedCount: number;
  totalRoadCells: number;
}

export interface RunSnapshot {
  stage: number;
  stageName: string;
  score: number;
  bestScore: number;
  coinsEarned: number;
  totalCoins: number;
  clearedPct: number;
  targetPct: number;
  timeRemaining: number;
  maxCombo: number;
  driftsCleared: number;
}

export interface ComboState {
  streak: number;
  multiplier: number;
  timer: number;
  window: number;
  maxMultiplier: number;
}

export const WORLD_SPAN = 36;
export const GRID_SIZE = 32;
export const CELL_SIZE = WORLD_SPAN / GRID_SIZE;
export const ARENA_HALF = WORLD_SPAN / 2;
export const TARGET_CLEAR_PCT = 85;
export const TRUCK_RADIUS = 1.05;
export const FOUNTAIN_RADIUS = 1.65;

export const UPGRADE_DEFS: Record<UpgradeId, UpgradeMeta> = {
  blade: {
    id: 'blade',
    key: '1',
    label: 'Wide Blade',
    effectLabel: '+Sweep Width',
    baseCost: 45,
    costScale: 1.55,
    maxLevel: 5,
  },
  engine: {
    id: 'engine',
    key: '2',
    label: 'Heated Tread',
    effectLabel: '+Speed & Power',
    baseCost: 55,
    costScale: 1.55,
    maxLevel: 5,
  },
  boost: {
    id: 'boost',
    key: '3',
    label: 'Turbo Boiler',
    effectLabel: '+Boost Reserve',
    baseCost: 50,
    costScale: 1.5,
    maxLevel: 5,
  },
  salt: {
    id: 'salt',
    key: '4',
    label: 'Warm Salt',
    effectLabel: '+Combo & Coins',
    baseCost: 60,
    costScale: 1.6,
    maxLevel: 5,
  },
};

export const UPGRADE_ORDER: UpgradeId[] = ['blade', 'engine', 'boost', 'salt'];

export const STAGE_NAMES = [
  'First Flurry',
  'Morning Drift',
  'Pinecrest Gale',
  'Lantern Squall',
  'Alpine Whiteout',
];

export const VILLAGE_COLLIDERS: VillageCollider[] = [
  // Central stone fountain landmark (circular handled smoothly as box+circle)
  { id: 'fountain', x: 0, z: 0, hx: 1.5, hz: 1.5, kind: 'fountain' },
  // Four cozy alpine quadrant blocks (set well back from roads >= 4.2m wide)
  { id: 'lodge_nw', x: -6.2, z: -6.2, hx: 2.35, hz: 2.1, kind: 'building' },
  { id: 'bakery_ne', x: 6.2, z: -6.2, hx: 2.15, hz: 2.0, kind: 'building' },
  { id: 'cabin_sw', x: -6.2, z: 6.2, hx: 2.1, hz: 2.0, kind: 'building' },
  { id: 'smithy_se', x: 6.8, z: 6.8, hx: 1.65, hz: 1.5, kind: 'building' },
];

export function createInitialUpgrades(): UpgradeState {
  return { blade: 0, engine: 0, boost: 0, salt: 0 };
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = UPGRADE_DEFS[id];
  if (currentLevel >= def.maxLevel) return Infinity;
  return Math.round(def.baseCost * Math.pow(def.costScale, currentLevel));
}

export function canAffordUpgrade(coins: number, id: UpgradeId, currentLevel: number): boolean {
  const def = UPGRADE_DEFS[id];
  if (currentLevel >= def.maxLevel) return false;
  return coins >= getUpgradeCost(id, currentLevel);
}

export function getDerivedStats(u: UpgradeState): DerivedStats {
  return {
    plowWidth: 1.45 + u.blade * 0.58,
    maxSpeed: 8.6 + u.engine * 1.45,
    accel: 20 + u.engine * 4.5,
    turnRate: 7.2 + u.engine * 0.8,
    boostCapacity: 100 + u.boost * 28,
    boostRecharge: 26 + u.boost * 7,
    boostSpeedMult: 1.55 + u.boost * 0.08,
    comboWindow: 3.1 + u.salt * 0.65,
    coinMultiplier: 1 + u.salt * 0.25,
    saltRadius: u.salt > 0 ? 1.55 + u.salt * 0.48 : 0,
  };
}

export function getStageName(stage: number): string {
  const idx = (Math.max(1, stage) - 1) % STAGE_NAMES.length;
  return STAGE_NAMES[idx];
}

export function getStageDuration(stage: number): number {
  // Generous cozy shift timer that ramps smoothly with deeper storms
  return Math.max(78, 96 - (Math.max(1, stage) - 1) * 3);
}

export function getTargetClearPct(stage: number): number {
  return Math.min(92, TARGET_CLEAR_PCT + Math.floor((Math.max(1, stage) - 1) / 2) * 2);
}

export function gridIndexToWorld(ix: number, iz: number): { x: number; z: number } {
  return {
    x: -ARENA_HALF + (ix + 0.5) * CELL_SIZE,
    z: -ARENA_HALF + (iz + 0.5) * CELL_SIZE,
  };
}

export function worldToGrid(x: number, z: number): { ix: number; iz: number } {
  const ix = Math.floor((x + ARENA_HALF) / CELL_SIZE);
  const iz = Math.floor((z + ARENA_HALF) / CELL_SIZE);
  return { ix, iz };
}

export function cellIdx(ix: number, iz: number): number {
  return iz * GRID_SIZE + ix;
}

export function isPointOnRoad(x: number, z: number): boolean {
  const ax = Math.abs(x);
  const az = Math.abs(z);

  // Exclude outer border outside scenic loop
  if (ax > 14.3 || az > 14.3) return false;

  // Exclude central fountain core
  if (Math.hypot(x, z) < 1.85) return false;

  // Central town plaza ring
  if (Math.hypot(x, z) <= 5.25) return true;

  // Main East-West and North-South avenues (wide, easy to drive)
  if (ax <= 2.35 && az <= 14.2) return true;
  if (az <= 2.35 && ax <= 14.2) return true;

  // Outer scenic perimeter loop
  if (ax >= 9.45 && ax <= 14.2 && az <= 14.2) return true;
  if (az >= 9.45 && az <= 14.2 && ax <= 14.2) return true;

  return false;
}

function hash2D(x: number, z: number, seed: number): number {
  const h = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

export function createSnowGrid(stage: number): SnowGridData {
  const count = GRID_SIZE * GRID_SIZE;
  const kind: CellKind[] = new Array(count).fill('none');
  const depth = new Array(count).fill(0);
  const maxDepth = new Array(count).fill(0);
  const roadIndices: number[] = [];

  const driftThreshold = Math.max(0.76, 0.91 - (stage - 1) * 0.032);
  const iceChance = Math.min(0.18, stage >= 2 ? 0.06 + (stage - 2) * 0.03 : 0);

  let totalInitialSnow = 0;

  for (let iz = 0; iz < GRID_SIZE; iz++) {
    for (let ix = 0; ix < GRID_SIZE; ix++) {
      const { x, z } = gridIndexToWorld(ix, iz);
      if (!isPointOnRoad(x, z)) continue;

      const idx = cellIdx(ix, iz);
      const n = hash2D(ix, iz, stage * 13 + 7);
      const n2 = hash2D(ix + 19, iz - 11, stage * 29 + 3);
      const distFromSpawn = Math.hypot(x - 0, z - 6.2);

      // Keep spawn pad lightly dusted so player sees the truck cleanly on frame 1
      let cellKind: CellKind = 'road';
      let d = 0.62 + n * 0.38;

      if (distFromSpawn > 3.2) {
        if (n > driftThreshold) {
          cellKind = 'drift';
          d = 1.45 + n2 * 0.35;
        } else if (iceChance > 0 && n2 < iceChance && Math.hypot(x, z) > 5.0) {
          cellKind = 'ice';
          d = 0.42 + n * 0.25;
        }
      } else {
        d = 0.45 + n * 0.25;
      }

      // Slightly boost thickness on later storms
      const stageDepthScale = 1 + (stage - 1) * 0.06;
      d = Number((d * stageDepthScale).toFixed(3));

      kind[idx] = cellKind;
      depth[idx] = d;
      maxDepth[idx] = d;
      roadIndices.push(idx);
      totalInitialSnow += d;
    }
  }

  return {
    size: GRID_SIZE,
    worldSpan: WORLD_SPAN,
    cellSize: CELL_SIZE,
    kind,
    depth,
    maxDepth,
    roadIndices,
    totalInitialSnow,
    clearedCount: 0,
    totalRoadCells: roadIndices.length,
  };
}

export function getClearedPct(grid: SnowGridData): number {
  if (grid.totalRoadCells === 0) return 0;
  return Math.min(100, (grid.clearedCount / grid.totalRoadCells) * 100);
}

export function getComboMultiplier(streak: number): number {
  if (streak >= 55) return 10;
  if (streak >= 40) return 8;
  if (streak >= 28) return 6;
  if (streak >= 18) return 5;
  if (streak >= 11) return 4;
  if (streak >= 6) return 3;
  if (streak >= 3) return 2;
  return 1;
}

export function createComboState(windowSec: number): ComboState {
  return {
    streak: 0,
    multiplier: 1,
    timer: 0,
    window: windowSec,
    maxMultiplier: 1,
  };
}

export function registerComboHit(
  combo: ComboState,
  windowSec: number,
  bonusWeight = 1,
): { leveledUp: boolean; prevMult: number; newMult: number } {
  const prevMult = combo.multiplier;
  combo.streak += bonusWeight;
  combo.window = windowSec;
  combo.timer = windowSec;
  combo.multiplier = getComboMultiplier(combo.streak);
  if (combo.multiplier > combo.maxMultiplier) {
    combo.maxMultiplier = combo.multiplier;
  }
  return {
    leveledUp: combo.multiplier > prevMult,
    prevMult,
    newMult: combo.multiplier,
  };
}

export function tickCombo(combo: ComboState, dt: number): boolean {
  if (combo.timer <= 0) return false;
  combo.timer -= dt;
  if (combo.timer <= 0) {
    combo.timer = 0;
    combo.streak = 0;
    combo.multiplier = 1;
    return true;
  }
  return false;
}

export function calculateCellReward(
  kind: CellKind,
  multiplier: number,
  coinBonusMult: number,
): { coins: number; score: number } {
  const baseCoins = kind === 'drift' ? 5 : kind === 'ice' ? 2 : 1;
  const baseScore = kind === 'drift' ? 35 : kind === 'ice' ? 15 : 10;
  return {
    coins: Math.max(1, Math.round(baseCoins * (1 + (multiplier - 1) * 0.35) * coinBonusMult)),
    score: Math.round(baseScore * multiplier),
  };
}

export interface ClearResult {
  clearedIndices: number[];
  driftsCleared: number;
  normalCleared: number;
  iceTouched: boolean;
  hitDrift: boolean;
  coinsGained: number;
  scoreGained: number;
  comboLeveledUp: boolean;
  newMultiplier: number;
}

export function clearSnowAt(
  grid: SnowGridData,
  bladeX: number,
  bladeZ: number,
  bladeHalfWidth: number,
  dirX: number,
  dirZ: number,
  power: number,
  combo: ComboState,
  comboWindow: number,
  coinBonusMult: number,
): ClearResult {
  const result: ClearResult = {
    clearedIndices: [],
    driftsCleared: 0,
    normalCleared: 0,
    iceTouched: false,
    hitDrift: false,
    coinsGained: 0,
    scoreGained: 0,
    comboLeveledUp: false,
    newMultiplier: combo.multiplier,
  };

  // Sweep capsule around blade segment (blade center +/- perpendicular half-width)
  const perpX = -dirZ;
  const perpZ = dirX;
  const reachRadius = bladeHalfWidth + 0.9;

  const minX = Math.max(0, Math.floor((bladeX - reachRadius + ARENA_HALF) / CELL_SIZE));
  const maxX = Math.min(GRID_SIZE - 1, Math.floor((bladeX + reachRadius + ARENA_HALF) / CELL_SIZE));
  const minZ = Math.max(0, Math.floor((bladeZ - reachRadius + ARENA_HALF) / CELL_SIZE));
  const maxZ = Math.min(GRID_SIZE - 1, Math.floor((bladeZ + reachRadius + ARENA_HALF) / CELL_SIZE));

  for (let iz = minZ; iz <= maxZ; iz++) {
    for (let ix = minX; ix <= maxX; ix++) {
      const idx = cellIdx(ix, iz);
      const cellKind = grid.kind[idx];
      if (cellKind === 'none') continue;

      const { x, z } = gridIndexToWorld(ix, iz);
      const dx = x - bladeX;
      const dz = z - bladeZ;
      const along = dx * dirX + dz * dirZ;
      const lateral = Math.abs(dx * perpX + dz * perpZ);

      if (Math.abs(along) > 0.85 || lateral > bladeHalfWidth) continue;

      if (cellKind === 'ice') {
        result.iceTouched = true;
      }

      if (grid.depth[idx] <= 0.001) continue;

      if (cellKind === 'drift') {
        result.hitDrift = true;
      }

      grid.depth[idx] = Math.max(0, grid.depth[idx] - power);
      if (grid.depth[idx] <= 0.05) {
        grid.depth[idx] = 0;
        grid.clearedCount += 1;
        result.clearedIndices.push(idx);
        const weight = cellKind === 'drift' ? 3 : 1;
        if (cellKind === 'drift') result.driftsCleared += 1;
        else result.normalCleared += 1;

        const comboStep = registerComboHit(combo, comboWindow, weight);
        if (comboStep.leveledUp) {
          result.comboLeveledUp = true;
          result.newMultiplier = comboStep.newMult;
        }
        const reward = calculateCellReward(cellKind, combo.multiplier, coinBonusMult);
        result.coinsGained += reward.coins;
        result.scoreGained += reward.score;
      }
    }
  }

  return result;
}

export function resolveArenaCollisions(
  x: number,
  z: number,
  radius: number,
): { x: number; z: number; collided: boolean } {
  let nx = x;
  let nz = z;
  let collided = false;

  // Outer snowbank perimeter boundary (matches road scenic loop edge)
  const limit = 14.35 - radius * 0.45;
  if (nx < -limit) {
    nx = -limit;
    collided = true;
  } else if (nx > limit) {
    nx = limit;
    collided = true;
  }
  if (nz < -limit) {
    nz = -limit;
    collided = true;
  } else if (nz > limit) {
    nz = limit;
    collided = true;
  }

  for (const col of VILLAGE_COLLIDERS) {
    if (col.kind === 'fountain') {
      const dist = Math.hypot(nx - col.x, nz - col.z);
      const minDist = FOUNTAIN_RADIUS + radius;
      if (dist < minDist) {
        const inv = dist > 0.0001 ? 1 / dist : 1;
        nx = col.x + (nx - col.x) * inv * minDist;
        nz = col.z + (nz - col.z) * inv * minDist;
        collided = true;
      }
      continue;
    }

    const dx = nx - col.x;
    const dz = nz - col.z;
    const clampedX = Math.max(-col.hx, Math.min(col.hx, dx));
    const clampedZ = Math.max(-col.hz, Math.min(col.hz, dz));
    const sepX = dx - clampedX;
    const sepZ = dz - clampedZ;
    const distSq = sepX * sepX + sepZ * sepZ;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        nx += (sepX / dist) * push;
        nz += (sepZ / dist) * push;
      } else {
        // Inside AABB fallback: push out along shallowest axis
        const penX = col.hx + radius - Math.abs(dx);
        const penZ = col.hz + radius - Math.abs(dz);
        if (penX < penZ) {
          nx += dx >= 0 ? penX : -penX;
        } else {
          nz += dz >= 0 ? penZ : -penZ;
        }
      }
    }
  }

  return { x: nx, z: nz, collided };
}

export function normalizeAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}
