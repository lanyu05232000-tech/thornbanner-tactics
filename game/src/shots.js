// Thornbanner — deterministic screenshot scenes. Each ?shot= name puts
// the real game into a real mid-battle state (units advanced, damage
// taken, a forecast open) so screenshots show the game as played.

export function applyShot(app, name, h) {
  app.t = 5.2;
  const place = (battle, nameOrCls, x, y, hpFrac = 1) => {
    const u = battle.units.find(v => v.name === nameOrCls) ||
      battle.units.find(v => v.cls === nameOrCls && v.side === 'player');
    if (u) { u.x = x; u.y = y; u.hp = Math.max(1, Math.round(u.maxHp * hpFrac)); }
    return u;
  };

  if (name === 'cover') {
    // Turn 3 at the Thorn Ford: Cass has charged across the bridge and
    // is weighing a strike, move range and forecast both open.
    app.battle = new h.Battle(0, 7, null);
    app.missionIndex = 0; app.screen = 'battle'; app.gold = 120;
    const b = app.battle;
    b.turn = 3; b.kills = 1; b.goldEarned = 30;
    place(b, 'Rowan', 5, 4, 0.82);
    place(b, 'Berta', 4, 4, 0.9);
    const cass = place(b, 'Cass', 6, 4, 0.74);
    place(b, 'Wren', 3, 3, 1);
    place(b, 'Sable', 3, 5, 0.88);
    place(b, 'Mira', 2, 4, 1);
    const raider = b.units.find(u => u.side === 'enemy' && u.x === 7 && u.y === 4);
    if (raider) raider.hp = Math.round(raider.maxHp * 0.58);
    cass.level = 2; cass.movedTiles = 4;
    b.log.push('Cass charged across the bridge!', 'Wren hit Poacher for 9.', 'Turn 3 — Rout the enemy (6 left).');
    h.select(cass);
    app.hover = { x: 8, y: 5 };
    app.targets = h.attackTargets(cass);
    h.showForecast(cass, raider);
    app.floaters.push({ x: 7 * 66 + 33, y: 4 * 66 - 2, text: '-9', color: '#ff8a6a', life: 1.1 });
  } else if (name === 'nova') {
    // Ember Village, turn 4: Sable lines up Ember Nova on three raiders
    // pressing the village green, threat range switched on.
    app.battle = new h.Battle(2, 11, h.scaledSquad(2));
    app.missionIndex = 2; app.screen = 'battle'; app.gold = 430; app.totalScore = 1450;
    const b = app.battle;
    b.turn = 4; b.kills = 3; b.goldEarned = 120;
    place(b, 'Rowan', 6, 4, 0.66);
    place(b, 'Berta', 6, 5, 0.8);
    place(b, 'Wren', 4, 4, 0.9);
    const sable = place(b, 'Sable', 5, 4, 0.85);
    place(b, 'Mira', 5, 5, 1);
    place(b, 'Cass', 7, 5, 0.72);
    const foes = b.sideUnits('enemy');
    const spots = [[5, 3], [6, 3], [4, 3], [5, 2], [8, 4], [3, 5], [9, 6], [6, 8], [5, 8]];
    foes.forEach((f, i) => { if (spots[i]) { f.x = spots[i][0]; f.y = spots[i][1]; } });
    foes[0].hp = Math.round(foes[0].maxHp * 0.6);
    sable.cd = 0;
    app.selected = sable;
    app.mode = 'target-aoe';
    app.reachable = null;
    app.aoeTiles = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      app.aoeTiles.push({ x: 5 + dx, y: 3 + dy });
    }
    app.showThreat = true;
    app.cursor = { x: 5, y: 3 };
    b.log.push('Raiders press the village green!', 'Mira healed Rowan for 13.', 'Turn 4 — Survive until turn 7.');
    h.showUnit(sable);
  } else if (name === 'title') {
    app.battle = new h.Battle(3, 777, h.scaledSquad(3));
    app.unlocked = 4;
    h.showTitle();
  } else if (name === 'victory') {
    // The war-chest intermission after seizing Briar Fort.
    app.battle = new h.Battle(1, 19, h.scaledSquad(1));
    app.missionIndex = 1; app.gold = 640; app.totalScore = 1780;
    const b = app.battle;
    b.turn = 7; b.kills = 6; b.phase = 'won';
    place(b, 'Rowan', 6, 0, 0.7);
    place(b, 'Berta', 6, 2, 0.55);
    place(b, 'Cass', 5, 2, 0.8);
    app.squadState = b.snapshotSquad();
    app.lastVictory = { score: 1240, gold: 580, turns: 7, kills: 6, survivors: 6 };
    h.showIntermission();
  }
  h.refreshPanel();
}
