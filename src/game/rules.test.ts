import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialUpgrades,
  createSnowGrid,
  createComboState,
  clearSnowAt,
  getUpgradeCost,
  canAffordUpgrade,
  getDerivedStats,
  getComboMultiplier,
  registerComboHit,
  tickCombo,
  getClearedPct,
  resolveArenaCollisions,
  gridIndexToWorld,
  isPointOnRoad,
  formatTimer,
} from './rules';

test('village road spawn point is open and clear of colliders', () => {
  assert.equal(isPointOnRoad(0, 6.2), true);
  const res = resolveArenaCollisions(0, 6.2, 1.05);
  assert.equal(res.collided, false);
});

test('snow grid populates playable road cells and never places snow on buildings', () => {
  const grid = createSnowGrid(1);
  assert.ok(grid.totalRoadCells > 350, `Expected > 350 road cells, got ${grid.totalRoadCells}`);
  assert.equal(grid.clearedCount, 0);
  assert.equal(getClearedPct(grid), 0);

  // NW lodge center must never be snow road
  assert.equal(isPointOnRoad(-6.2, -6.2), false);
});

test('clearing snow cells updates clearedCount, coins, score, and combo progression', () => {
  const grid = createSnowGrid(1);
  const combo = createComboState(3.2);

  // Pick a guaranteed road cell index
  const idx = grid.roadIndices[Math.floor(grid.roadIndices.length / 2)];
  const ix = idx % grid.size;
  const iz = Math.floor(idx / grid.size);
  const pos = gridIndexToWorld(ix, iz);

  const res = clearSnowAt(grid, pos.x, pos.z, 2.2, 1, 0, 5.0, combo, 3.2, 1.0);
  assert.ok(res.clearedIndices.length >= 1);
  assert.ok(res.coinsGained >= 1);
  assert.ok(res.scoreGained >= 10);
  assert.equal(grid.clearedCount, res.clearedIndices.length);
  assert.ok(getClearedPct(grid) > 0);
});

test('combo multiplier scales with streak and resets after timer expires', () => {
  assert.equal(getComboMultiplier(0), 1);
  assert.equal(getComboMultiplier(3), 2);
  assert.equal(getComboMultiplier(12), 4);
  assert.equal(getComboMultiplier(55), 10);

  const combo = createComboState(2.0);
  registerComboHit(combo, 2.0, 6);
  assert.equal(combo.multiplier, 3);
  assert.equal(tickCombo(combo, 1.0), false);
  assert.equal(combo.multiplier, 3);
  assert.equal(tickCombo(combo, 1.5), true);
  assert.equal(combo.multiplier, 1);
  assert.equal(combo.streak, 0);
});

test('upgrades scale cost exponentially and improve truck stats', () => {
  const u0 = createInitialUpgrades();
  const s0 = getDerivedStats(u0);
  const u1 = { ...u0, blade: 2, engine: 1, boost: 1, salt: 1 };
  const s1 = getDerivedStats(u1);

  assert.ok(s1.plowWidth > s0.plowWidth);
  assert.ok(s1.maxSpeed > s0.maxSpeed);
  assert.ok(s1.boostCapacity > s0.boostCapacity);
  assert.ok(s1.comboWindow > s0.comboWindow);
  assert.ok(s1.coinMultiplier > s0.coinMultiplier);

  const cost0 = getUpgradeCost('blade', 0);
  const cost1 = getUpgradeCost('blade', 1);
  assert.ok(cost1 > cost0);
  assert.equal(canAffordUpgrade(cost0 - 1, 'blade', 0), false);
  assert.equal(canAffordUpgrade(cost0, 'blade', 0), true);
  assert.equal(canAffordUpgrade(99999, 'blade', 5), false);
});

test('arena collisions push truck cleanly outside fountain and outer snowbank', () => {
  const f = resolveArenaCollisions(0.4, 0.2, 1.0);
  assert.equal(f.collided, true);
  assert.ok(Math.hypot(f.x, f.z) >= 2.6);

  const o = resolveArenaCollisions(30, -30, 1.0);
  assert.equal(o.collided, true);
  assert.ok(o.x <= 14.35 && o.z >= -14.35);
});

test('formatTimer renders minutes and zero-padded seconds', () => {
  assert.equal(formatTimer(95), '1:35');
  assert.equal(formatTimer(60), '1:00');
  assert.equal(formatTimer(4.1), '0:05');
  assert.equal(formatTimer(-2), '0:00');
});
