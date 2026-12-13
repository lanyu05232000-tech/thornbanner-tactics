// Thornbanner — browser shell: screens, input, animation and the enemy
// phase. All rules live in engine.js; this file only asks it questions.

import { MISSIONS, CLASSES, WEAPONS, SHOP, COLS, ROWS } from './data.js';
import { Battle, aiPlan, aiExecute, weaponOf, abilityOf, dist, key, inBounds } from './engine.js';
import { drawBoard, TILE, BOARD_W, BOARD_H } from './render.js';
import { sfx, setMuted, isMuted, startMusic, stopMusic } from './audio.js';
import { applyShot } from './shots.js';

const $ = id => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const store = {
  get(k, fallback) { try { const v = localStorage.getItem('thornbanner-' + k); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem('thornbanner-' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

const app = {
  screen: 'title',           // title | briefing | battle | intermission | end
  battle: null,
  missionIndex: 0,
  gold: 0,
  squadState: null,
  totalScore: 0,
  unlocked: store.get('unlocked', 1),
  bestScore: store.get('best', 0),
  selected: null,
  reachable: null,
  mode: 'idle',              // idle | selected | moved | target-attack | target-heal | target-aoe | confirm | canto
  targets: [],
  pendingTarget: null,
  preMove: null,
  cantoUsed: false,
  cursor: { x: 1, y: 8 },
  hover: null,
  aoeTiles: null,
  showThreat: false,
  busy: false,
  offsets: new Map(),
  particles: [],
  floaters: [],
  banner: null,
  t: 0,
  lastVictory: null,
};
window.__thorn = app;

setMuted(store.get('muted', false));

// ------------------------------------------------------------- helpers --
function threatTiles() {
  if (!app.showThreat || !app.battle) return null;
  const set = new Set();
  for (const foe of app.battle.sideUnits('enemy')) {
    for (const node of app.battle.reachable(foe).values()) {
      const r = app.battle.rangeAt(foe, node.x, node.y);
      for (let dx = -r.max; dx <= r.max; dx++) {
        for (let dy = -r.max; dy <= r.max; dy++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d < r.min || d > r.max) continue;
          const x = node.x + dx, y = node.y + dy;
          if (inBounds(x, y)) set.add(key(x, y));
        }
      }
    }
  }
  return set;
}

function attackTargets(unit) {
  return app.battle.sideUnits('enemy').filter(foe => app.battle.canHitFrom(unit, unit.x, unit.y, foe));
}
function healTargets(unit) {
  return app.battle.sideUnits('player').filter(a => a !== unit && a.hp < a.maxHp && dist(unit, a) === 1);
}

function burst(x, y, color, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.75);
    app.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: 2 + Math.random() * 3.4, life: 0.85, color });
  }
}
function floater(unit, text, color, big = false) {
  app.floaters.push({ x: unit.x * TILE + TILE / 2, y: unit.y * TILE + 8, text, color, big, life: 1.25 });
}
function showBanner(text, sub, color) {
  app.banner = { text, sub, color, life: 1.6 };
}

// ---------------------------------------------------------- animations --
async function animateMove(unit, path, alreadyThere = false) {
  if (!path || path.length < 2) return;
  sfx.move();
  const final = path[path.length - 1];
  const perTile = 105;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const fx = from.x + (to.x - from.x) * s / steps;
      const fy = from.y + (to.y - from.y) * s / steps;
      const baseX = alreadyThere ? final.x : unit.x;
      const baseY = alreadyThere ? final.y : unit.y;
      app.offsets.set(unit.id, { x: (fx - baseX) * TILE, y: (fy - baseY) * TILE });
      await sleep(perTile / steps);
    }
  }
  app.offsets.delete(unit.id);
}

async function animateEvents(events) {
  for (const ev of events) {
    if (ev.type === 'hit' || ev.type === 'miss') {
      const att = ev.att, def = ev.def;
      const dx = Math.sign(def.x - att.x), dy = Math.sign(def.y - att.y);
      const w = weaponOf(att).kind;
      if (w === 'bow') sfx.bow(); else if (w === 'magic') sfx.magic(); else sfx.sword();
      app.offsets.set(att.id, { x: dx * 15, y: dy * 15 });
      await sleep(150);
      app.offsets.delete(att.id);
      if (ev.type === 'miss') {
        sfx.miss();
        floater(def, 'MISS', '#cfd8e3');
      } else {
        if (ev.crit) sfx.crit(); else sfx.hurt();
        burst(def.x * TILE + TILE / 2, def.y * TILE + TILE / 2,
          w === 'magic' ? '#f28c3c' : '#e8543c', ev.crit ? 30 : 16);
        floater(def, (ev.crit ? 'CRIT ' : '') + '-' + ev.dmg, ev.crit ? '#ffd24a' : '#ff8a6a', ev.crit);
      }
      await sleep(330);
    } else if (ev.type === 'heal') {
      sfx.heal();
      burst(ev.def.x * TILE + TILE / 2, ev.def.y * TILE + TILE / 2, '#8fe8a8', 18, 80);
      floater(ev.def, '+' + ev.dmg, '#8fe8a8');
      await sleep(330);
    } else if (ev.type === 'death') {
      sfx.death();
      burst(ev.unit.x * TILE + TILE / 2, ev.unit.y * TILE + TILE / 2,
        ev.unit.side === 'player' ? '#57b6e8' : '#e86a4a', 34, 170);
      floater(ev.unit, ev.unit.name + ' falls', '#ffffff', true);
      await sleep(430);
    } else if (ev.type === 'levelup') {
      sfx.levelup();
      burst(ev.unit.x * TILE + TILE / 2, ev.unit.y * TILE + TILE / 2, '#f2c14e', 26, 120);
      floater(ev.unit, 'LEVEL ' + ev.unit.level + '!', '#f2c14e', true);
      await sleep(480);
    } else if (ev.type === 'buff' || ev.type === 'revive') {
      sfx.heal();
      const u = ev.unit;
      burst(u.x * TILE + TILE / 2, u.y * TILE + TILE / 2, '#ffe9a8', 24, 110);
      await sleep(360);
    }
    refreshPanel();
  }
}

// -------------------------------------------------------------- panels --
function unitCardHtml(u) {
  const cls = CLASSES[u.cls];
  const w = weaponOf(u);
  const ab = abilityOf(u);
  const frac = Math.max(0, u.hp / u.maxHp * 100);
  const stats = [
    ['HP', `${u.hp}/${u.maxHp}`], ['ATK', u.atk], ['DEF', u.def + u.buffDef], ['RES', u.res],
    ['SPD', u.spd], ['SKL', u.skl], ['MOV', u.mov], ['LV', u.level],
  ].map(([k, v]) => `<div class="stat"><small>${k}</small><b>${v}</b></div>`).join('');
  const xp = u.side === 'player' ? ` · XP ${u.xp}/100` : '';
  const ability = ab ? `<div class="stat wide"><small>ABILITY ${u.cd > 0 && u.cd < 90 ? '· ready in ' + u.cd : ''}</small><b>${ab.name}</b> — ${ab.desc}</div>` : '';
  return {
    title: `${u.name} — ${cls.name}${u.boss ? ' ★' : ''}`,
    sub: `${u.side === 'player' ? 'Bannerfolk' : 'Enemy'} · ${w.name} (range ${w.min}–${w.max})${xp} · on ${app.battle.terrain(u.x, u.y).name}`,
    html: stats + `<div class="stat wide"><small>HEALTH</small><div class="hpTrack"><div class="hpFill" style="width:${frac}%"></div></div></div>` + ability,
  };
}

function forecastHtml(att, def) {
  const f = app.battle.forecast(att, def, att, att.movedTiles || 0);
  const line = (who, s, hp) => {
    const strikes = s.doubles ? ' ×2' : '';
    const kill = s.dmg * (s.doubles ? 2 : 1) >= hp ? ' <span class="kill">LETHAL</span>' : '';
    return `<div class="vs"><span><b>${who}</b> ${s.dmg}${strikes} dmg</span><span>Hit ${s.hit}% · Crit ${s.crit}%${kill}</span></div>`;
  };
  let html = line(att.name, f.attack, def.hp);
  html += f.counter ? line(def.name + ' counters', f.counter, att.hp)
    : `<div class="vs"><span>${def.name} cannot counter</span><span>${def.hp} HP</span></div>`;
  if (f.attack.tri > 0) html += '<div>Weapon triangle: advantage!</div>';
  if (f.attack.tri < 0) html += '<div>Weapon triangle: disadvantage.</div>';
  return html;
}

function refreshPanel() {
  const b = app.battle;
  $('missionName').textContent = b ? b.mission.name : 'A turn-based tactics campaign';
  $('turnLabel').textContent = b ? b.turn : '–';
  $('phaseLabel').textContent = !b || app.screen === 'title' ? 'Menu'
    : app.screen === 'briefing' ? 'Briefing'
    : b.phase === 'player' ? 'Player' : b.phase === 'enemy' ? 'Enemy' : b.phase === 'won' ? 'Victory' : 'Defeat';
  $('goldLabel').textContent = app.gold + (b && app.screen === 'battle' ? b.goldEarned : 0);
  $('scoreLabel').textContent = app.totalScore + (b && app.screen === 'battle' ? b.score() : 0);
  $('soundBtn').textContent = isMuted() ? 'Sound off' : 'Sound on';
  $('threatBtn').classList.toggle('on', app.showThreat);
  $('endTurnBtn').disabled = !(b && app.screen === 'battle' && b.phase === 'player' && !app.busy);

  if (b) {
    $('objectiveTitle').textContent = 'Objective — ' + b.mission.name;
    $('objectiveText').textContent = b.objectiveText() +
      (b.phase === 'player' && app.screen === 'battle'
        ? ` ${b.sideUnits('player').filter(u => !u.acted).length} of ${b.sideUnits('player').length} bannerfolk ready.` : '');
    const hpSum = side => b.sideUnits(side).reduce((s, u) => s + u.hp, 0);
    const hpMax = side => b.units.filter(u => u.side === side).reduce((s, u) => s + u.maxHp, 0);
    $('armyBar').innerHTML =
      `<div class="army"><small><span>Bannerfolk · ${b.sideUnits('player').length} up</span></small><div class="track"><div class="fill blue" style="width:${hpSum('player') / hpMax('player') * 100}%"></div></div></div>` +
      `<div class="army"><small><span>Enemy · ${b.sideUnits('enemy').length} up</span></small><div class="track"><div class="fill red" style="width:${hpSum('enemy') / hpMax('enemy') * 100}%"></div></div></div>`;
    $('log').innerHTML = b.log.slice(-5).map(m => `<li>${m}</li>`).join('');
  }
  renderActions();
}

function showUnit(u) {
  if (!u) {
    $('unitName').textContent = 'No unit selected';
    $('unitSub').textContent = 'Click a blue unit to see where it can move. Red tiles are enemy threat range (T).';
    $('unitStats').innerHTML = '';
    $('forecast').hidden = true;
    return;
  }
  const card = unitCardHtml(u);
  $('unitName').textContent = card.title;
  $('unitSub').textContent = card.sub;
  $('unitStats').innerHTML = card.html;
}

function showForecast(att, def) {
  const box = $('forecast');
  if (!att || !def) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = forecastHtml(att, def);
}

function renderActions() {
  const nav = $('actions');
  nav.innerHTML = '';
  const add = (label, fn, cls = '', disabled = false) => {
    const btn = document.createElement('button');
    btn.textContent = label; btn.className = cls; btn.disabled = disabled;
    btn.onclick = () => { if (!app.busy) fn(); };
    nav.appendChild(btn);
    return btn;
  };
  const u = app.selected;
  if (!u || app.screen !== 'battle' || app.busy) return;
  if (app.mode === 'moved' || app.mode === 'target-attack' || app.mode === 'target-heal' || app.mode === 'target-aoe') {
    const foes = attackTargets(u);
    const heals = u.cls === 'cleric' ? healTargets(u) : [];
    const ab = abilityOf(u);
    add(`⚔ Attack (${foes.length})`, () => setTargetMode('target-attack', foes), 'danger', !foes.length);
    if (u.cls === 'cleric') add(`✚ Heal (${heals.length})`, () => setTargetMode('target-heal', heals), '', !heals.length);
    if (ab && ab.id !== 'charge') {
      const ready = u.cd === 0 && (ab.id !== 'revive' || (!u.reviveUsed && app.battle.units.some(x => !x.alive && x.side === 'player' && x.cls !== 'lord')));
      add(`✦ ${ab.name}${u.cd > 0 && u.cd < 90 ? ' (' + u.cd + ')' : ''}`, () => useAbilityFlow(u), '', !ready);
    }
    if (app.battle.mission.objective === 'seize' && u.cls === 'lord' &&
        u.x === app.battle.mission.seize.x && u.y === app.battle.mission.seize.y) {
      add('⚑ Seize the fort!', () => finishAction(u), 'primary');
    }
    add('Wait', () => finishAction(u));
    if (app.preMove) add('↩ Undo move', undoMove);
  } else if (app.mode === 'confirm' && app.pendingTarget) {
    add(`Strike ${app.pendingTarget.name}!`, () => confirmAttack(), 'danger');
    add('Back', () => { app.mode = 'target-attack'; app.pendingTarget = null; showForecast(null); refreshPanel(); });
  } else if (app.mode === 'canto') {
    add('Wait here', () => finishAction(u, true));
  } else if (app.mode === 'selected') {
    add('Wait', () => { app.preMove = null; finishAction(u); });
    add('Cancel', () => deselect());
  }
}

// ------------------------------------------------------------ flow ------
function deselect() {
  app.selected = null; app.reachable = null; app.targets = [];
  app.mode = 'idle'; app.pendingTarget = null; app.preMove = null; app.aoeTiles = null;
  showUnit(null); showForecast(null); refreshPanel();
}

function select(u) {
  app.selected = u;
  app.mode = 'selected';
  app.reachable = app.battle.reachable(u);
  app.targets = [];
  app.preMove = null;
  app.cantoUsed = false;
  app.cursor = { x: u.x, y: u.y };
  sfx.select();
  showUnit(u); showForecast(null); refreshPanel();
}

function setTargetMode(mode, targets) {
  app.mode = mode;
  app.targets = targets;
  app.reachable = null;
  if (targets.length === 1 && mode === 'target-attack') {
    app.pendingTarget = targets[0];
    app.mode = 'confirm';
    showForecast(app.selected, targets[0]);
  }
  refreshPanel();
}

function undoMove() {
  const u = app.selected;
  if (!u || !app.preMove) return;
  u.x = app.preMove.x; u.y = app.preMove.y; u.movedTiles = 0;
  app.preMove = null;
  select(u);
}

async function moveSelectedTo(node) {
  const u = app.selected;
  app.busy = true; refreshPanel();
  app.preMove = { x: u.x, y: u.y };
  await animateMove(u, node.path);
  u.x = node.x; u.y = node.y;
  u.movedTiles = node.path.length - 1;
  app.busy = false;
  if (app.mode === 'canto') { finishAction(u, true); return; }
  app.mode = 'moved';
  app.reachable = null;
  app.targets = attackTargets(u);
  showUnit(u); refreshPanel();
  app.battle.checkEnd();
  if (app.battle.phase === 'won') return onBattleEnd();
}

async function confirmAttack() {
  const u = app.selected, target = app.pendingTarget;
  if (!u || !target) return;
  app.busy = true; app.mode = 'idle'; app.targets = []; showForecast(null); refreshPanel();
  const events = app.battle.combat(u, target, u.movedTiles || 0);
  await animateEvents(events);
  app.busy = false;
  afterAction(u);
}

async function doHeal(target) {
  const u = app.selected;
  app.busy = true; app.mode = 'idle'; app.targets = []; refreshPanel();
  const events = app.battle.healUnit(u, target);
  await animateEvents(events);
  app.busy = false;
  afterAction(u);
}

async function useAbilityFlow(u) {
  const ab = abilityOf(u);
  if (ab.id === 'volley' || ab.id === 'nova') {
    app.mode = 'target-aoe';
    app.targets = [];
    app.reachable = null;
    $('unitSub').textContent = `${ab.name}: click a tile within range to strike its 3×3 area. Esc to cancel.`;
    refreshPanel();
    return;
  }
  app.busy = true; app.mode = 'idle'; refreshPanel();
  const events = app.battle.useAbility(u, u.x, u.y);
  await animateEvents(events);
  app.busy = false;
  afterAction(u);
}

async function castAoe(x, y) {
  const u = app.selected;
  app.busy = true; app.mode = 'idle'; app.aoeTiles = null; refreshPanel();
  const events = app.battle.useAbility(u, x, y);
  burst(x * TILE + TILE / 2, y * TILE + TILE / 2, '#f28c3c', 40, 210);
  await animateEvents(events);
  app.busy = false;
  afterAction(u);
}

// Cavalier Canto: one extra move after acting, then the turn is spent.
function afterAction(u) {
  if (app.battle.phase === 'won' || app.battle.phase === 'lost') return onBattleEnd();
  if (u.alive && u.cls === 'cavalier' && !app.cantoUsed) {
    app.cantoUsed = true;
    app.mode = 'canto';
    app.selected = u;
    app.reachable = app.battle.reachable(u);
    app.preMove = null;
    $('unitSub').textContent = 'Canto: Cass may move again. Click a blue tile, or Wait here.';
    showUnit(u); refreshPanel();
    return;
  }
  finishAction(u, true);
}

function finishAction(u, alreadyActed = false) {
  void alreadyActed;
  u.acted = true;
  app.battle.checkEnd();
  deselect();
  if (app.battle.phase === 'won' || app.battle.phase === 'lost') return onBattleEnd();
  const ready = app.battle.sideUnits('player').filter(x => !x.acted);
  if (!ready.length && app.battle.phase === 'player') {
    showBanner('All bannerfolk spent', 'The enemy moves…', '#e86a4a');
    setTimeout(() => endTurn(), 650);
  } else if (ready.length) {
    app.cursor = { x: ready[0].x, y: ready[0].y };
  }
  refreshPanel();
}

async function endTurn() {
  const b = app.battle;
  if (!b || b.phase !== 'player' || app.busy || app.screen !== 'battle') return;
  deselect();
  app.busy = true;
  b.endPlayerPhase();
  sfx.enemyTurn();
  showBanner('Enemy phase', b.objectiveText(), '#e86a4a');
  refreshPanel();
  await sleep(850);
  for (const foe of b.sideUnits('enemy')) {
    if (b.phase !== 'enemy') break;
    if (!foe.alive) continue;
    const plan = aiPlan(b, foe);
    const events = aiExecute(b, foe, plan);
    showUnit(foe);
    const moveEv = events.find(e => e.type === 'move');
    if (moveEv) await animateMove(foe, moveEv.path, true);
    await animateEvents(events.filter(e => e.type !== 'move'));
    refreshPanel();
    await sleep(140);
  }
  app.busy = false;
  if (b.phase === 'won' || b.phase === 'lost') return onBattleEnd();
  b.endEnemyPhase();
  sfx.turn();
  showBanner('Turn ' + b.turn, b.objectiveText(), '#57b6e8');
  if (b.phase === 'won') return onBattleEnd();
  const ready = b.sideUnits('player')[0];
  if (ready) app.cursor = { x: ready.x, y: ready.y };
  showUnit(null);
  refreshPanel();
}

function onBattleEnd() {
  const b = app.battle;
  deselect();
  if (b.phase === 'won') {
    sfx.victory();
    app.gold += b.goldEarned;
    app.totalScore += b.score();
    app.squadState = b.snapshotSquad();
    app.unlocked = Math.max(app.unlocked, Math.min(MISSIONS.length, app.missionIndex + 2));
    store.set('unlocked', app.unlocked);
    app.lastVictory = {
      score: b.score(), gold: b.goldEarned, turns: b.turn, kills: b.kills,
      survivors: b.sideUnits('player').length,
    };
    if (app.missionIndex >= MISSIONS.length - 1) showCampaignEnd();
    else showIntermission();
  } else {
    sfx.defeat();
    showDefeat();
  }
  refreshPanel();
}

// ------------------------------------------------------------- screens --
function overlay(html) {
  const el = $('overlay');
  el.innerHTML = html ? `<div class="sheet">${html}</div>` : '';
  el.hidden = !html;
}

function scaledSquad(missionIndex) {
  // Jumping into a later mission from the menu grants the levels a
  // campaign squad would plausibly have earned by then.
  if (missionIndex === 0) return null;
  const probe = new Battle(0, 4242, null);
  const squad = probe.snapshotSquad();
  for (const u of squad) {
    for (let lv = 0; lv < missionIndex * 2; lv++) {
      u.level++; u.maxHp += 1; u.hp += 1;
      if (lv % 2 === 0) u.atk++; else u.def++;
      if (lv === 2) u.spd++;
    }
  }
  return squad;
}

function startMission(index, freshCampaign) {
  app.missionIndex = index;
  if (freshCampaign) {
    app.gold = index === 0 ? 0 : 250 * index;
    app.totalScore = 0;
    app.squadState = scaledSquad(index);
  }
  const seed = (Date.now() % 100000000) + index * 7919;
  app.battle = new Battle(index, seed, app.squadState);
  app.screen = 'briefing';
  deselect();
  const m = MISSIONS[index];
  overlay(`
    <h2>${m.name}</h2>
    <p class="sub">${app.battle.objectiveText()}</p>
    <p>${m.brief}</p>
    <table>
      <tr><th>Bannerfolk</th><th>Class</th><th>Weapon</th><th>Ability</th></tr>
      ${app.battle.sideUnits('player').map(u => `<tr><td>${u.name} Lv${u.level}</td><td>${CLASSES[u.cls].name}</td><td>${weaponOf(u).name}</td><td>${abilityOf(u).name}</td></tr>`).join('')}
    </table>
    <p>Forest and hills grant cover; hills extend ranged reach. Sword beats axe, axe beats lance, lance beats sword. If Rowan falls, all is lost.</p>
    <div class="row"><button class="primary" id="beginBtn">⚑ Begin the battle</button>
    <button id="backBtn">Back to menu</button></div>`);
  $('beginBtn').onclick = () => {
    overlay('');
    app.screen = 'battle';
    startMusic();
    showBanner(m.name, app.battle.objectiveText(), '#f2c14e');
    sfx.turn();
    refreshPanel();
  };
  $('backBtn').onclick = showTitle;
  refreshPanel();
}

function showTitle() {
  app.screen = 'title';
  stopMusic();
  if (!app.battle) app.battle = new Battle(3, 777, scaledSquad(3));
  deselect();
  const missions = MISSIONS.map((m, i) => {
    const locked = i >= app.unlocked;
    return `<button data-mission="${i}" ${locked ? 'disabled' : ''}>${locked ? '🔒 ' : ''}${m.name}
      <small>${locked ? 'Win the previous battle to unlock.' : m.brief}</small></button>`;
  }).join('');
  overlay(`
    <h1>THORNBANNER</h1>
    <p class="sub">Six bannerfolk. Four battles. One banner that would not burn.</p>
    <p>Move on the grid, strike with the weapon triangle, spend abilities wisely —
    the enemy hunts your wounded, your healer, and Rowan himself.
    Terrain is armour: forests and forts blunt blades, hills lengthen bows.</p>
    <div class="row"><button class="primary" id="campaignBtn">⚑ New campaign</button>
    <button id="howBtn">How to play</button></div>
    <div class="missionList">${missions}</div>
    ${app.bestScore ? `<p class="sub">Best campaign score: ${app.bestScore}</p>` : ''}`);
  $('campaignBtn').onclick = () => startMission(0, true);
  $('howBtn').onclick = showHelp;
  document.querySelectorAll('[data-mission]').forEach(btn => {
    btn.onclick = () => startMission(Number(btn.dataset.mission), true);
  });
  refreshPanel();
}

function showHelp() {
  const back = app.screen === 'battle' ? () => overlay('') : showTitle;
  overlay(`
    <h2>How to play</h2>
    <p><b>Select</b> a blue unit — blue tiles are its move range. Click a tile to move,
    then Attack, Heal, use its Ability, or Wait. Hover a red-ringed enemy to see the
    damage forecast before you commit; click again (or Strike) to confirm.</p>
    <table>
      <tr><td><kbd>Arrows</kbd>/<kbd>WASD</kbd> + <kbd>Enter</kbd></td><td>Move the cursor and confirm</td></tr>
      <tr><td><kbd>Tab</kbd></td><td>Next ready unit</td></tr>
      <tr><td><kbd>T</kbd></td><td>Enemy threat range</td></tr>
      <tr><td><kbd>E</kbd></td><td>End turn</td></tr>
      <tr><td><kbd>Esc</kbd></td><td>Cancel / menu</td></tr>
      <tr><td><kbd>M</kbd></td><td>Sound on/off</td></tr>
    </table>
    <p>Units strike twice when their SPD beats the foe's by 4+. Defenders counterattack
    if their weapon reaches. Kills earn XP; levels raise stats. Mira can revive one
    fallen ally per battle. Cass the cavalier moves again after attacking (Canto)
    and hits harder the farther he charged. Fallen bannerfolk return next battle,
    but if Rowan falls the battle is lost.</p>
    <div class="row"><button class="primary" id="helpBack">Back</button></div>`);
  $('helpBack').onclick = back;
}

function showIntermission() {
  app.screen = 'intermission';
  const b = app.battle, v = app.lastVictory;
  const shop = SHOP.map(item => `
    <div class="shopItem"><div><b>${item.name}</b> — ${item.price} gold<p>${item.desc}</p></div>
    <button data-shop="${item.id}" ${app.gold < item.price ? 'disabled' : ''}>Buy</button></div>`).join('');
  overlay(`
    <h2>⚑ Victory — ${b.mission.name}</h2>
    <p>${b.mission.winText}</p>
    <table>
      <tr><td>Turns taken</td><td>${v.turns}</td><td>Enemies defeated</td><td>${v.kills}</td></tr>
      <tr><td>Bannerfolk standing</td><td>${v.survivors}/6</td><td>Gold earned</td><td>${v.gold}</td></tr>
      <tr><td>Battle score</td><td>${v.score}</td><td>Campaign score</td><td>${app.totalScore}</td></tr>
    </table>
    <p><b>War chest: ${app.gold} gold.</b> The fallen are patched up; everyone heals before the next battle.</p>
    ${shop}
    <div class="row"><button class="primary" id="nextMissionBtn">March on: ${MISSIONS[app.missionIndex + 1].name}</button>
    <button id="menuBtn2">Menu</button></div>`);
  document.querySelectorAll('[data-shop]').forEach(btn => {
    btn.onclick = () => {
      const item = SHOP.find(s => s.id === btn.dataset.shop);
      if (!item || app.gold < item.price) return;
      app.gold -= item.price;
      for (const u of app.squadState) {
        if (item.apply === 'hp') { u.maxHp += 6; u.hp += 6; }
        if (item.apply === 'atk') u.atk++;
        if (item.apply === 'def') u.def++;
        if (item.apply === 'mov' && ['lord', 'knight', 'cleric'].includes(u.cls)) u.mov++;
      }
      sfx.coin();
      showIntermission();
      refreshPanel();
    };
  });
  $('nextMissionBtn').onclick = () => startMission(app.missionIndex + 1, false);
  $('menuBtn2').onclick = showTitle;
}

function showDefeat() {
  app.screen = 'end';
  overlay(`
    <h2>The banner falls…</h2>
    <p>${app.battle.mission.name} is lost on turn ${app.battle.turn}.
    The thorn hedge keeps what it catches — but banners can be raised again.</p>
    <div class="row"><button class="primary" id="retryBtn">Retry this battle</button>
    <button id="menuBtn3">Menu</button></div>`);
  $('retryBtn').onclick = () => startMission(app.missionIndex, false);
  $('menuBtn3').onclick = showTitle;
}

function showCampaignEnd() {
  app.screen = 'end';
  stopMusic();
  if (app.totalScore > app.bestScore) {
    app.bestScore = app.totalScore;
    store.set('best', app.bestScore);
  }
  const rank = app.totalScore >= 5200 ? 'S' : app.totalScore >= 4400 ? 'A' : app.totalScore >= 3600 ? 'B' : 'C';
  overlay(`
    <h2>⚑ The burning season ends</h2>
    <p>${app.battle.mission.winText}</p>
    <div class="rank">${rank}</div>
    <p>Campaign score <b>${app.totalScore}</b> · gold remaining ${app.gold} · best ${app.bestScore}</p>
    <table>
      <tr><th>Bannerfolk</th><th>Class</th><th>Level</th></tr>
      ${app.battle.sideUnits('player').map(u => `<tr><td>${u.name}</td><td>${CLASSES[u.cls].name}</td><td>${u.level}</td></tr>`).join('')}
    </table>
    <div class="row"><button class="primary" id="againBtn">New campaign</button>
    <button id="menuBtn4">Menu</button></div>`);
  $('againBtn').onclick = () => startMission(0, true);
  $('menuBtn4').onclick = showTitle;
}

// --------------------------------------------------------------- input --
function tileFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left) / rect.width * COLS);
  const y = Math.floor((ev.clientY - rect.top) / rect.height * ROWS);
  return inBounds(x, y) ? { x, y } : null;
}

async function handleTile(tile) {
  const b = app.battle;
  if (!tile || !b || app.screen !== 'battle' || app.busy || b.phase !== 'player') return;
  app.cursor = tile;
  const clicked = b.unitAt(tile.x, tile.y);
  const u = app.selected;

  if (app.mode === 'confirm' && clicked === app.pendingTarget) return confirmAttack();
  if ((app.mode === 'target-attack' || app.mode === 'moved') && u && clicked && clicked.side === 'enemy' &&
      attackTargets(u).includes(clicked)) {
    app.mode = 'confirm';
    app.pendingTarget = clicked;
    app.targets = [clicked];
    showUnit(clicked);
    showForecast(u, clicked);
    refreshPanel();
    return;
  }
  if ((app.mode === 'target-heal' || app.mode === 'moved') && u && u.cls === 'cleric' && clicked &&
      healTargets(u).includes(clicked)) {
    return doHeal(clicked);
  }
  if (app.mode === 'target-aoe' && u) {
    const ab = abilityOf(u);
    const d = dist(u, tile);
    const [min, max] = ab.id === 'volley' ? [2, 4] : [1, 3];
    if (d >= min && d <= max) return castAoe(tile.x, tile.y);
    sfx.error();
    return;
  }
  if ((app.mode === 'selected' || app.mode === 'canto') && u && app.reachable) {
    const node = app.reachable.get(key(tile.x, tile.y));
    if (node && (tile.x !== u.x || tile.y !== u.y)) return moveSelectedTo(node);
    if (node && tile.x === u.x && tile.y === u.y && app.mode === 'selected') {
      app.preMove = null;
      app.mode = 'moved';
      app.reachable = null;
      app.targets = attackTargets(u);
      refreshPanel();
      return;
    }
  }
  if (clicked && clicked.side === 'player' && !clicked.acted && app.mode !== 'moved') {
    select(clicked);
    return;
  }
  if (clicked) {
    showUnit(clicked);
    if (u && clicked.side === 'enemy' && app.mode === 'moved') showForecast(u, clicked);
    refreshPanel();
    return;
  }
  if (app.mode === 'selected' || app.mode === 'canto') { /* keep selection */ }
  else if (app.mode === 'idle') deselect();
  refreshPanel();
}

canvas.addEventListener('pointerdown', ev => { handleTile(tileFromEvent(ev)); });
canvas.addEventListener('pointermove', ev => {
  const tile = tileFromEvent(ev);
  app.hover = tile;
  if (!tile || !app.battle || app.screen !== 'battle') return;
  app.cursor = tile;
  const u = app.selected;
  if (app.mode === 'target-aoe' && u) {
    app.aoeTiles = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const x = tile.x + dx, y = tile.y + dy;
      if (inBounds(x, y)) app.aoeTiles.push({ x, y });
    }
  } else if (u && (app.mode === 'moved' || app.mode === 'target-attack')) {
    const foe = app.battle.unitAt(tile.x, tile.y);
    if (foe && foe.side === 'enemy' && attackTargets(u).includes(foe)) showForecast(u, foe);
    else if (app.mode !== 'confirm') showForecast(null);
  }
});

function nextReady() {
  const b = app.battle;
  if (!b || app.screen !== 'battle' || b.phase !== 'player') return;
  const ready = b.sideUnits('player').filter(u => !u.acted);
  if (!ready.length) return;
  const idx = app.selected ? ready.indexOf(app.selected) : -1;
  select(ready[(idx + 1) % ready.length]);
}

document.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { toggleSound(); return; }
  if (app.screen !== 'battle') return;
  if (k === 'h') { showHelp(); return; }
  if (k === 'escape') {
    if (!$('overlay').hidden) { overlay(''); return; }
    if (app.mode === 'target-aoe' || app.mode === 'confirm' || app.mode === 'target-attack' || app.mode === 'target-heal') {
      app.mode = 'moved'; app.aoeTiles = null; app.pendingTarget = null;
      app.targets = app.selected ? attackTargets(app.selected) : [];
      showForecast(null); refreshPanel();
    } else if (app.selected) deselect();
    else showTitle();
    return;
  }
  if (app.busy) return;
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (dirs[k]) {
    ev.preventDefault();
    app.cursor = {
      x: Math.max(0, Math.min(COLS - 1, app.cursor.x + dirs[k][0])),
      y: Math.max(0, Math.min(ROWS - 1, app.cursor.y + dirs[k][1])),
    };
  } else if (k === 'enter' || k === ' ') {
    ev.preventDefault();
    handleTile({ ...app.cursor });
  } else if (k === 'e') endTurn();
  else if (k === 't') { app.showThreat = !app.showThreat; refreshPanel(); }
  else if (k === 'tab') { ev.preventDefault(); nextReady(); }
});

function toggleSound() {
  setMuted(!isMuted());
  store.set('muted', isMuted());
  if (!isMuted() && app.screen === 'battle') startMusic();
  refreshPanel();
}

$('endTurnBtn').onclick = () => endTurn();
$('threatBtn').onclick = () => { app.showThreat = !app.showThreat; refreshPanel(); };
$('nextBtn').onclick = nextReady;
$('helpBtn').onclick = showHelp;
$('soundBtn').onclick = toggleSound;
$('menuBtn').onclick = showTitle;

// --------------------------------------------------------------- loop ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  app.t += dt;
  for (const p of app.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt * 1.15;
  }
  app.particles = app.particles.filter(p => p.life > 0);
  for (const f of app.floaters) { f.y -= 34 * dt; f.life -= dt * 0.85; }
  app.floaters = app.floaters.filter(f => f.life > 0);
  if (app.banner) { app.banner.life -= dt * 0.62; if (app.banner.life <= 0) app.banner = null; }

  if (app.battle) {
    const path = app.selected && app.reachable && app.hover
      ? (app.reachable.get(key(app.hover.x, app.hover.y)) || {}).path : null;
    drawBoard(ctx, {
      battle: app.battle, t: app.t,
      selected: app.selected,
      reachable: app.mode === 'selected' || app.mode === 'canto' ? app.reachable : null,
      targets: app.targets,
      threatTiles: threatTiles(),
      aoeTiles: app.aoeTiles,
      path,
      cursor: app.screen === 'battle' ? app.cursor : null,
      offsets: app.offsets, particles: app.particles, floaters: app.floaters,
      banner: app.banner,
    });
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot --
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
app.battle = new Battle(3, 777, scaledSquad(3));
if (shot) {
  applyShot(app, shot, { Battle, scaledSquad, overlay, showTitle, showIntermission, refreshPanel, showUnit, showForecast, select, attackTargets });
} else {
  showTitle();
}
refreshPanel();
requestAnimationFrame(frame);
void BOARD_W; void BOARD_H; void WEAPONS;
