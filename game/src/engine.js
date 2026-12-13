// Thornbanner — pure battle engine. No DOM, no rendering: the browser UI
// and the headless test suite drive exactly the same rules, and a seeded
// RNG makes every battle reproducible.

import { COLS, ROWS, TERRAIN, TRIANGLE, WEAPONS, CLASSES, SQUAD, MISSIONS } from './data.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

let nextId = 1;
export function makeUnit(cls, name, side, x, y, level = 1, rng = null, boss = false) {
  const c = CLASSES[cls];
  const u = {
    id: nextId++, cls, name, side, x, y, level, boss,
    maxHp: c.hp, hp: c.hp, atk: c.atk, def: c.def, res: c.res,
    spd: c.spd, skl: c.skl, mov: c.mov,
    xp: 0, acted: false, movedTiles: 0, cd: 0, buffDef: 0,
    alive: true, guard: false, reviveUsed: false,
  };
  // Enemy levels are baked in with average growths so a level-6 foe is
  // honestly stronger, not just labelled so.
  for (let lv = 1; lv < level; lv++) {
    for (const stat of ['hp', 'atk', 'def', 'res', 'spd', 'skl']) {
      const g = c.growth[stat] / 100;
      const gain = rng ? (rng() < g ? 1 : 0) : Math.round(g);
      if (stat === 'hp') { u.maxHp += gain; u.hp += gain; } else u[stat] += gain;
    }
  }
  if (boss) { u.maxHp += 6; u.hp += 6; u.atk += 1; }
  return u;
}

// The cleric fights with her Dawn Charm and heals with the Mend Staff;
// weaponOf is always the damaging weapon.
export function weaponOf(u) { return u.cls === 'cleric' ? WEAPONS.light : WEAPONS[CLASSES[u.cls].weapon]; }
export function abilityOf(u) { return CLASSES[u.cls].ability || null; }

export class Battle {
  constructor(missionIndex, seed = 1, squadState = null) {
    this.mission = MISSIONS[missionIndex];
    this.missionIndex = missionIndex;
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.turn = 1;
    this.phase = 'player'; // player | enemy | won | lost
    this.log = [];
    this.kills = 0;
    this.goldEarned = 0;
    this.units = [];
    const deploy = this.mission.deploy;
    SQUAD.forEach((s, i) => {
      const saved = squadState && squadState[i];
      const u = makeUnit(s.cls, s.name, 'player', deploy[i][0], deploy[i][1], 1);
      if (saved) Object.assign(u, saved, { x: deploy[i][0], y: deploy[i][1], acted: false, alive: true, cd: 0, buffDef: 0 });
      u.hp = u.maxHp;
      this.units.push(u);
    });
    for (const e of this.mission.enemies) {
      const u = makeUnit(e.cls, e.name, 'enemy', e.x, e.y, e.lv, this.rng, !!e.boss);
      u.guard = !!e.guard;
      this.units.push(u);
    }
    this.say(`Turn 1 — ${this.objectiveText()}`);
  }

  tile(x, y) { return this.mission.map[y][x]; }
  terrain(x, y) { return TERRAIN[this.tile(x, y)]; }
  unitAt(x, y) { return this.units.find(u => u.alive && u.x === x && u.y === y) || null; }
  sideUnits(side) { return this.units.filter(u => u.alive && u.side === side); }
  lord() { return this.units.find(u => u.cls === 'lord'); }

  objectiveText() {
    const m = this.mission;
    if (m.objective === 'rout') return `Rout the enemy (${this.sideUnits('enemy').length} left).`;
    if (m.objective === 'seize') return 'Rowan must seize the fort gate (glowing tile).';
    if (m.objective === 'survive') return `Survive until turn ${m.turns + 1} (now turn ${this.turn}).`;
    return 'Defeat the Ash Regent.';
  }

  say(msg) { this.log.push(msg); if (this.log.length > 60) this.log.shift(); }

  // Dijkstra over terrain costs. Enemies block passage; allies may be
  // passed through but not stopped on. Returns Map key -> {x,y,cost,path}.
  reachable(unit) {
    const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
    const best = new Map([[key(unit.x, unit.y), start]]);
    const queue = [start];
    while (queue.length) {
      queue.sort((a, b) => a.cost - b.cost);
      const cur = queue.shift();
      if (best.get(key(cur.x, cur.y)).cost < cur.cost) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cur.x + dx, y = cur.y + dy;
        if (!inBounds(x, y)) continue;
        const t = this.terrain(x, y);
        if (t.cost >= 99) continue;
        const occ = this.unitAt(x, y);
        if (occ && occ.side !== unit.side) continue;
        const cost = cur.cost + t.cost;
        if (cost > unit.mov) continue;
        const prev = best.get(key(x, y));
        if (!prev || cost < prev.cost) {
          const node = { x, y, cost, path: [...cur.path, { x, y }] };
          best.set(key(x, y), node);
          queue.push(node);
        }
      }
    }
    // Cannot stop on an ally.
    for (const [k, node] of [...best]) {
      const occ = this.unitAt(node.x, node.y);
      if (occ && occ !== unit) best.delete(k);
    }
    return best;
  }

  rangeAt(unit, x, y) {
    const w = weaponOf(unit);
    const bonus = (w.max > 1 && this.terrain(x, y).rangeBonus) ? 1 : 0;
    return { min: w.min, max: w.max + bonus };
  }

  // Walls block ranged shots; forest and hills do not (arcs fly over).
  hasLine(x0, y0, x1, y1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    for (let i = 1; i < steps; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / steps);
      const y = Math.round(y0 + (y1 - y0) * i / steps);
      if ((x !== x0 || y !== y0) && (x !== x1 || y !== y1) && this.terrain(x, y).wall) return false;
    }
    return true;
  }

  canHitFrom(unit, x, y, target) {
    if (!target.alive) return false;
    const r = this.rangeAt(unit, x, y);
    const d = Math.abs(x - target.x) + Math.abs(y - target.y);
    if (d < r.min || d > r.max) return false;
    if (d > 1 && !this.hasLine(x, y, target.x, target.y)) return false;
    return true;
  }

  triangleBonus(att, def) {
    const a = weaponOf(att).kind, d = weaponOf(def).kind;
    if (TRIANGLE[a] === d) return 1;
    if (TRIANGLE[d] === a) return -1;
    return 0;
  }

  // One strike's numbers, before dice. chargeTiles feeds Cass's passive.
  strike(att, def, attPos = att, chargeTiles = 0) {
    const w = weaponOf(att);
    const tri = this.triangleBonus(att, def);
    const terr = this.terrain(def.x, def.y);
    let dmg = att.atk + w.might + tri * 1 - (w.magic ? def.res : def.def + def.buffDef) - (w.magic ? 0 : terr.def);
    if (att.cls === 'cavalier') dmg += Math.floor(chargeTiles / 2);
    dmg = Math.max(0, dmg);
    const hit = Math.max(5, Math.min(100,
      w.hit + att.skl * 2 + tri * 10 - (def.spd * 2 + terr.avo)));
    const crit = Math.max(0, Math.min(60, w.crit + Math.floor(att.skl / 2) - Math.floor(def.spd / 2)));
    const doubles = att.spd - def.spd >= 4;
    return { dmg, hit, crit, doubles, tri };
  }

  forecast(att, def, attPos = att, chargeTiles = 0) {
    const a = this.strike(att, def, attPos, chargeTiles);
    const canCounter = def.alive && this.canHitFrom(def, def.x, def.y, { ...att, x: attPos.x, y: attPos.y });
    const c = canCounter ? this.strike(def, att) : null;
    return { attack: a, counter: c };
  }

  gainXp(unit, amount, events) {
    if (unit.side !== 'player' || !unit.alive) return;
    unit.xp += amount;
    while (unit.xp >= 100) {
      unit.xp -= 100;
      unit.level++;
      const gains = [];
      for (const stat of ['hp', 'atk', 'def', 'res', 'spd', 'skl']) {
        if (this.rng() * 100 < CLASSES[unit.cls].growth[stat]) {
          if (stat === 'hp') { unit.maxHp++; unit.hp++; } else unit[stat]++;
          gains.push(stat.toUpperCase() + '+1');
        }
      }
      if (!gains.length) { unit.maxHp++; unit.hp++; gains.push('HP+1'); }
      events.push({ type: 'levelup', unit, gains });
      this.say(`${unit.name} reached level ${unit.level}! (${gains.join(' ')})`);
    }
  }

  // Resolve a full combat exchange. Returns animation events for the UI;
  // the state is already final when this returns.
  combat(att, def, chargeTiles = 0) {
    const events = [];
    const doStrike = (a, d, label) => {
      if (!a.alive || !d.alive) return;
      const s = this.strike(a, d, a, a === att ? chargeTiles : 0);
      const roll = this.rng() * 100;
      if (roll >= s.hit) {
        events.push({ type: 'miss', att: a, def: d });
        this.say(`${a.name} missed ${d.name}.`);
        return;
      }
      const crit = this.rng() * 100 < s.crit;
      const dmg = crit ? s.dmg * 3 : s.dmg;
      d.hp = Math.max(0, d.hp - dmg);
      events.push({ type: 'hit', att: a, def: d, dmg, crit, label });
      this.say(`${a.name} hit ${d.name} for ${dmg}${crit ? ' — CRITICAL!' : ''}.`);
      if (d.hp <= 0) this.kill(d, a, events);
    };
    doStrike(att, def, 'attack');
    if (def.alive && att.alive &&
        this.canHitFrom(def, def.x, def.y, att)) {
      doStrike(def, att, 'counter');
    }
    const a = this.strike(att, def, att, chargeTiles);
    if (a.doubles && att.alive && def.alive) doStrike(att, def, 'followup');
    else if (def.alive && att.alive &&
             this.strike(def, att).doubles && this.canHitFrom(def, def.x, def.y, att)) {
      doStrike(def, att, 'counter2');
    }
    if (att.side === 'player') {
      this.gainXp(att, def.alive ? 18 : 34, events);
    }
    if (def.side === 'player' && def.alive) this.gainXp(def, 8, events);
    this.checkEnd();
    return events;
  }

  kill(unit, killer, events) {
    unit.alive = false;
    unit.hp = 0;
    events.push({ type: 'death', unit });
    this.say(unit.side === 'player'
      ? `${unit.name} has fallen!`
      : `${unit.name} is defeated.`);
    if (unit.side === 'enemy') {
      this.kills++;
      this.goldEarned += unit.boss ? 150 : 30;
      if (killer && killer.side === 'player') this.gainXp(killer, 10, events);
    }
  }

  healUnit(healer, target) {
    const amount = Math.min(target.maxHp - target.hp, WEAPONS.staff.heal + Math.floor(healer.atk / 2));
    target.hp += amount;
    this.say(`${healer.name} healed ${target.name} for ${amount}.`);
    const events = [{ type: 'heal', att: healer, def: target, dmg: amount }];
    this.gainXp(healer, 22, events);
    return events;
  }

  // Area abilities (volley / nova) and instant ones (rally / bulwark).
  useAbility(unit, tx, ty) {
    const ab = abilityOf(unit);
    const events = [];
    if (!ab || unit.cd > 0) return events;
    if (ab.id === 'rally') {
      for (const ally of this.sideUnits(unit.side)) {
        if (dist(unit, ally) <= 1 && ally.hp < ally.maxHp) {
          const amount = Math.min(8, ally.maxHp - ally.hp);
          ally.hp += amount;
          events.push({ type: 'heal', att: unit, def: ally, dmg: amount });
        }
      }
      this.say(`${unit.name} rallied the line!`);
      this.gainXp(unit, 14, events);
    } else if (ab.id === 'bulwark') {
      unit.buffDef = 6;
      events.push({ type: 'buff', unit });
      this.say(`${unit.name} braced behind her shield (+6 DEF).`);
      this.gainXp(unit, 10, events);
    } else if (ab.id === 'volley' || ab.id === 'nova') {
      const foes = this.units.filter(u => u.alive && u.side !== unit.side &&
        Math.abs(u.x - tx) <= 1 && Math.abs(u.y - ty) <= 1);
      for (const foe of foes) {
        const w = weaponOf(unit);
        let dmg = unit.atk + w.might - (w.magic ? foe.res : foe.def + foe.buffDef);
        if (ab.id === 'volley') dmg = Math.floor(dmg / 2) + 2;
        dmg = Math.max(1, dmg);
        foe.hp = Math.max(0, foe.hp - dmg);
        events.push({ type: 'hit', att: unit, def: foe, dmg, crit: false, label: ab.id });
        this.say(`${unit.name}'s ${ab.name} hit ${foe.name} for ${dmg}.`);
        if (foe.hp <= 0) this.kill(foe, unit, events);
      }
      this.gainXp(unit, foes.length ? 24 : 6, events);
    } else if (ab.id === 'revive') {
      const fallen = this.units.find(u => !u.alive && u.side === unit.side && u.cls !== 'lord');
      const spot = [[1,0],[-1,0],[0,1],[0,-1]].map(([dx, dy]) => ({ x: unit.x + dx, y: unit.y + dy }))
        .find(p => inBounds(p.x, p.y) && this.terrain(p.x, p.y).cost < 99 && !this.unitAt(p.x, p.y));
      if (fallen && spot) {
        fallen.alive = true;
        fallen.x = spot.x; fallen.y = spot.y;
        fallen.hp = Math.ceil(fallen.maxHp / 2);
        fallen.acted = true;
        unit.reviveUsed = true;
        events.push({ type: 'revive', unit: fallen });
        this.say(`${unit.name} called ${fallen.name} back from the edge!`);
        this.gainXp(unit, 30, events);
      }
    }
    unit.cd = ab.cd;
    this.checkEnd();
    return events;
  }

  checkEnd() {
    if (this.phase === 'won' || this.phase === 'lost') return;
    const lord = this.lord();
    if (!lord.alive || this.sideUnits('player').length === 0) {
      this.phase = 'lost';
      this.say('The banner falls...');
      return;
    }
    const m = this.mission;
    if (m.objective === 'rout' && this.sideUnits('enemy').length === 0) this.win();
    if (m.objective === 'boss' && !this.units.some(u => u.boss && u.alive)) this.win();
    if (m.objective === 'seize' && lord.x === m.seize.x && lord.y === m.seize.y) this.win();
    if (m.objective === 'survive' && this.turn > m.turns) this.win();
  }

  win() {
    this.phase = 'won';
    this.goldEarned += this.mission.gold;
    this.say('Victory!');
  }

  score() {
    const survivors = this.sideUnits('player').length;
    const levels = this.units.filter(u => u.side === 'player').reduce((s, u) => s + u.level, 0);
    return Math.max(0, this.kills * 120 + survivors * 150 + levels * 25 +
      Math.max(0, 14 - this.turn) * 40 + this.goldEarned);
  }

  // Start-of-phase upkeep: terrain healing, cooldowns, buff expiry.
  beginPhase(side) {
    for (const u of this.sideUnits(side)) {
      u.acted = false;
      u.movedTiles = 0;
      if (u.cd > 0 && u.cd < 90) u.cd--;
      u.buffDef = 0;
      const t = this.terrain(u.x, u.y);
      if (t.heal && u.hp < u.maxHp) {
        const amount = Math.min(u.maxHp - u.hp, Math.ceil(u.maxHp * t.heal));
        u.hp += amount;
        this.say(`${u.name} recovered ${amount} HP on the ${t.name.toLowerCase()}.`);
      }
    }
  }

  endPlayerPhase() {
    if (this.phase !== 'player') return;
    this.phase = 'enemy';
    this.beginPhase('enemy');
  }

  endEnemyPhase() {
    if (this.phase !== 'enemy') return;
    this.turn++;
    this.phase = 'player';
    this.beginPhase('player');
    this.say(`Turn ${this.turn} — ${this.objectiveText()}`);
    this.checkEnd();
  }

  snapshotSquad() {
    return SQUAD.map((s, i) => {
      const u = this.units[i];
      const { id, x, y, acted, movedTiles, ...rest } = u;
      return { ...rest, hp: u.maxHp, alive: true };
    });
  }
}

// ---------------------------------------------------------------- AI ----
// One planner serves the enemy phase and the headless AI-vs-AI tests.
// It scores every (destination, target) pair: expected damage, kill
// bonus, focus on wounded foes, counter risk, terrain cover, and — when
// nothing is in reach — closing distance toward the nearest foe.
export function aiPlan(battle, unit) {
  const foes = battle.sideUnits(unit.side === 'player' ? 'enemy' : 'player');
  const allies = battle.sideUnits(unit.side);
  if (!foes.length) return { type: 'wait' };
  // Distant, undamaged enemies hold their ground until the bannerfolk
  // come within striking distance — battles unfold in engagements,
  // not one whole-map dogpile on turn one.
  const nearestFoe = Math.min(...foes.map(f => dist(unit, f)));
  if (unit.side === 'enemy' && !unit.guard && nearestFoe > 7 && unit.hp >= unit.maxHp) {
    return { type: 'wait' };
  }
  const reach = battle.reachable(unit);
  const isHealer = unit.cls === 'cleric';
  let best = null;

  const consider = (score, plan) => {
    if (!best || score > best.score) best = { score, ...plan };
  };

  for (const node of reach.values()) {
    const terr = battle.terrain(node.x, node.y);
    const cover = terr.def * 2 + terr.avo * 0.08;
    // Exposure: foes who could reach and hit this tile next phase.
    let exposure = 0;
    for (const foe of foes) {
      const reachDist = foe.mov + weaponOf(foe).max;
      if (Math.abs(node.x - foe.x) + Math.abs(node.y - foe.y) <= reachDist) {
        exposure += Math.max(0, foe.atk + weaponOf(foe).might - unit.def - terr.def) * 0.55;
      }
    }
    if (unit.hp < unit.maxHp * 0.45) exposure *= 1.7;
    const moved = node.path.length - 1;

    if (isHealer) {
      for (const ally of allies) {
        if (ally === unit || ally.hp >= ally.maxHp) continue;
        const d = Math.abs(node.x - ally.x) + Math.abs(node.y - ally.y);
        if (d === 1) {
          consider(60 + (ally.maxHp - ally.hp) * 2 + cover,
            { type: 'heal', x: node.x, y: node.y, path: node.path, target: ally });
        }
      }
    } else {
      for (const foe of foes) {
        if (!battle.canHitFrom(unit, node.x, node.y, foe)) continue;
        const f = battle.forecast(unit, foe, node, moved);
        const strikes = f.attack.doubles ? 2 : 1;
        const expected = f.attack.dmg * strikes * f.attack.hit / 100 *
          (1 + f.attack.crit / 100);
        let score = expected * 3 + cover - exposure;
        if (f.attack.dmg * strikes >= foe.hp) score += 55;          // secure the kill
        score += (1 - foe.hp / foe.maxHp) * 22;                      // focus wounded
        if (foe.cls === 'lord') score += 8;                         // hunt the banner
        if (foe.cls === 'cleric' || foe.cls === 'mage') score += 8;  // pick off frail
        if (f.counter) {
          const cStrikes = f.counter.doubles ? 2 : 1;
          const risk = f.counter.dmg * cStrikes * f.counter.hit / 100;
          score -= risk * 1.6;
          if (f.counter.dmg * cStrikes >= unit.hp) score -= 70;      // don't suicide
        }
        consider(score, { type: 'attack', x: node.x, y: node.y, path: node.path, target: foe, moved });
      }
    }

    // Approach: value closing on the nearest foe (or holding a guard post).
    const nearest = Math.min(...foes.map(f => Math.abs(node.x - f.x) + Math.abs(node.y - f.y)));
    let approach = -nearest * 4 + cover - exposure * 0.8;
    if (unit.guard) approach = -Math.abs(node.x - unit.x) - Math.abs(node.y - unit.y) + cover - nearest * 0.5;
    if (unit.hp < unit.maxHp * 0.3 && !isHealer) approach += nearest * 1.5; // wounded pull back
    consider(approach, { type: 'move', x: node.x, y: node.y, path: node.path, moved });
  }

  // A healer with nobody hurt still chips in with light magic via attack
  // plans only if it has a damaging weapon; staff users just reposition.
  if (!best) return { type: 'wait' };
  if (best.type === 'move' && best.x === unit.x && best.y === unit.y) return { type: 'wait', ...best };
  return best;
}

// Execute an AI plan against the battle. Returns animation events.
export function aiExecute(battle, unit, plan) {
  const events = [];
  if (plan.path && plan.path.length > 1) {
    events.push({ type: 'move', unit, path: plan.path });
    unit.movedTiles = plan.path.length - 1;
    unit.x = plan.x; unit.y = plan.y;
  }
  if (plan.type === 'attack' && plan.target.alive) {
    events.push(...battle.combat(unit, plan.target, unit.movedTiles));
  } else if (plan.type === 'heal' && plan.target.alive) {
    events.push(...battle.healUnit(unit, plan.target));
  }
  unit.acted = true;
  battle.checkEnd();
  return events;
}
