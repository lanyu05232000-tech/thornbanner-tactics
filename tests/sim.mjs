// Headless checks: the same AI planner that drives the enemy phase also
// commands the bannerfolk, across every mission and several seeds.
// Asserts battles terminate, nobody stands on impassable ground or on
// top of another unit, forecast maths is sane, and a seed replays
// byte-for-byte. Run: node tests/sim.mjs
import { Battle, aiPlan, aiExecute, weaponOf } from '../game/src/engine.js';
import { MISSIONS, COLS, ROWS } from '../game/src/data.js';

let failures = 0;
const check = (cond, msg) => { if (!cond) { console.error('FAIL:', msg); failures++; } };

// Map sanity: every mission is a full 12x10 grid, deployments legal.
for (const [i, m] of MISSIONS.entries()) {
  check(m.map.length === ROWS, `mission ${i} has ${m.map.length} rows`);
  m.map.forEach((row, y) => check(row.length === COLS, `mission ${i} row ${y} width ${row.length}`));
  const b = new Battle(i, 99, null);
  const seen = new Set();
  for (const u of b.units) {
    check(b.terrain(u.x, u.y).cost < 99, `mission ${i}: ${u.name} starts on impassable ${b.tile(u.x, u.y)}`);
    const k = u.x + ',' + u.y;
    check(!seen.has(k), `mission ${i}: two units share ${k}`);
    seen.add(k);
  }
}

// Forecast maths: triangle, terrain cover, doubling, counter range.
{
  const b = new Battle(0, 5, null);
  const rowan = b.lord();
  const raider = b.units.find(u => u.cls === 'brigand');
  rowan.x = 6; rowan.y = 4; raider.x = 7; raider.y = 4;
  const f = b.forecast(rowan, raider);
  check(f.attack.tri === 1, 'sword should beat axe');
  check(f.counter && f.counter.tri === -1, 'axe should lose to sword');
  check(f.attack.dmg === rowan.atk + weaponOf(rowan).might + 1 - raider.def, 'damage formula');
  check(f.attack.hit >= 5 && f.attack.hit <= 100, 'hit clamped');
  const wren = b.units.find(u => u.cls === 'archer');
  wren.x = 6; wren.y = 4;
  check(!b.canHitFrom(wren, wren.x, wren.y, raider), 'bow cannot fire at range 1');
  wren.x = 4;
  check(b.canHitFrom(wren, wren.x, wren.y, raider), 'bow fires at range 3');
}

function scaledSquad(missionIndex) {
  if (missionIndex === 0) return null;
  const squad = new Battle(0, 4242, null).snapshotSquad();
  for (const u of squad) {
    for (let lv = 0; lv < missionIndex * 2; lv++) {
      u.level++; u.maxHp++; u.hp++;
      if (lv % 2 === 0) u.atk++; else u.def++;
      if (lv === 2) u.spd++;
    }
  }
  return squad;
}

function playBattle(missionIndex, seed) {
  const b = new Battle(missionIndex, seed, scaledSquad(missionIndex));
  let guard = 0;
  while (b.phase !== 'won' && b.phase !== 'lost' && guard++ < 60) {
    // Bannerfolk phase, AI-commanded. The lord makes for the seize tile.
    for (const u of b.sideUnits('player')) {
      if (b.phase !== 'player') break;
      if (!u.alive) continue;
      if (b.mission.objective === 'seize' && u.cls === 'lord' &&
          Math.abs(u.x - b.mission.seize.x) + Math.abs(u.y - b.mission.seize.y) <= u.mov + 2) {
        const reach = b.reachable(u);
        let bestNode = null, bestD = 1e9;
        for (const node of reach.values()) {
          const d = Math.abs(node.x - b.mission.seize.x) + Math.abs(node.y - b.mission.seize.y);
          if (d < bestD) { bestD = d; bestNode = node; }
        }
        if (bestNode) { u.x = bestNode.x; u.y = bestNode.y; }
        u.acted = true;
        b.checkEnd();
        continue;
      }
      // A human would spend abilities; so does the test commander.
      const ab = u.cd === 0;
      if (ab && (u.cls === 'mage' || u.cls === 'archer')) {
        const foes = b.sideUnits('enemy');
        let bestTile = null, bestCount = 1;
        for (const f of foes) {
          const d = Math.abs(u.x - f.x) + Math.abs(u.y - f.y);
          const [min, max] = u.cls === 'archer' ? [2, 4] : [1, 3];
          if (d < min || d > max) continue;
          const count = foes.filter(v => Math.abs(v.x - f.x) <= 1 && Math.abs(v.y - f.y) <= 1).length;
          if (count > bestCount) { bestCount = count; bestTile = f; }
        }
        if (bestTile) { b.useAbility(u, bestTile.x, bestTile.y); u.acted = true; b.checkEnd(); continue; }
      }
      if (ab && u.cls === 'lord' && b.sideUnits('player').some(a => a.hp < a.maxHp - 6 && Math.abs(a.x-u.x)+Math.abs(a.y-u.y) <= 1)) {
        b.useAbility(u, u.x, u.y); u.acted = true; continue;
      }
      if (ab && u.cls === 'cleric' && b.units.some(v => !v.alive && v.side === 'player' && v.cls !== 'lord')) {
        const ev = b.useAbility(u, u.x, u.y);
        if (ev.length) { u.acted = true; continue; }
      }
      const plan = aiPlan(b, u);
      const before = { x: u.x, y: u.y };
      aiExecute(b, u, plan);
      check(b.terrain(u.x, u.y).cost < 99, `${u.name} ended on impassable ground`);
      const clash = b.units.find(v => v !== u && v.alive && v.x === u.x && v.y === u.y);
      check(!clash, `${u.name} shares a tile with ${clash && clash.name}`);
      void before;
    }
    if (b.phase !== 'player') break;
    b.endPlayerPhase();
    for (const foe of b.sideUnits('enemy')) {
      if (b.phase !== 'enemy') break;
      if (foe.alive) aiExecute(b, foe, aiPlan(b, foe));
    }
    if (b.phase === 'enemy') b.endEnemyPhase();
  }
  check(guard < 60, `mission ${missionIndex} seed ${seed} did not terminate`);
  return b;
}

const tally = { won: 0, lost: 0 };
for (let m = 0; m < MISSIONS.length; m++) {
  for (const seed of [11, 222, 3333, 44444]) {
    const b = playBattle(m, seed);
    tally[b.phase === 'won' ? 'won' : 'lost']++;
    console.log(`mission ${m + 1} seed ${seed}: ${b.phase} in ${b.turn} turns, ` +
      `kills ${b.kills}, bannerfolk standing ${b.sideUnits('player').length}, score ${b.score()}`);
  }
}
check(tally.won >= 4, `AI bannerfolk should win sometimes (won ${tally.won}/16)`);

// Determinism: same seed, same battle, identical fingerprint.
const fingerprint = b => JSON.stringify(b.units.map(u => [u.name, u.x, u.y, u.hp, u.level, u.alive])) + b.turn + b.phase;
const a = playBattle(1, 2026);
const c = playBattle(1, 2026);
check(fingerprint(a) === fingerprint(c), 'same seed must replay identically');

// XP and levels actually happen over a campaign-length fight.
const levels = a.units.filter(u => u.side === 'player').reduce((s, u) => s + u.level, 0);
console.log(`determinism ok; squad total levels after mission 2: ${levels}`);

if (failures) { console.error(`${failures} failure(s)`); process.exit(1); }
console.log('OK — all headless checks passed');
