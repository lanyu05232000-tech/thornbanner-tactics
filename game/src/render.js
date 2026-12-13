// Thornbanner — canvas renderer. Every tree, wall, banner and soldier is
// drawn with paths; there are no image assets. Terrain detail is seeded
// per tile so the map is stable frame to frame while water and banners
// still move.

import { COLS, ROWS } from './data.js';
import { mulberry32, key } from './engine.js';

export const TILE = 66;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

const PLAYER = { main: '#2e7fb8', dark: '#1c4f73', trim: '#f2c14e', skin: '#f0c297' };
const ENEMY = { main: '#b84a2e', dark: '#6e2a1a', trim: '#3a3a44', skin: '#d9a878' };
const CLASS_TINT = {
  lord: '#f2c14e', knight: '#9fb6c9', archer: '#5d9c59', mage: '#8a5fc0',
  cleric: '#f4ead2', cavalier: '#3f9db8', brigand: '#7a5a33', soldier: '#8c8c96',
  sellsword: '#c9c9d4', cultist: '#5a2e6e', warden: '#44444f',
};

function tileRng(x, y, salt = 0) { return mulberry32(x * 73856093 ^ y * 19349663 ^ salt * 83492791); }

function drawTerrain(ctx, battle, x, y, t) {
  const px = x * TILE, py = y * TILE;
  const ch = battle.tile(x, y);
  const rnd = tileRng(x, y);
  const checker = (x + y) % 2 === 0;

  // Base ground.
  let base = checker ? '#7fa653' : '#76a04d';
  if (ch === '~') base = '#2e6f9e';
  if (ch === '=') base = '#8a6a44';
  if (ch === '#') base = '#5c5c66';
  if (ch === 'H') base = checker ? '#a8a05e' : '#9f9857';
  if (ch === '*' || ch === 'G') base = '#9a958a';
  if (ch === 'V') base = checker ? '#8fae58' : '#86a654';
  if (ch === 'r') base = '#b39a6b';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);

  if (ch === '.' || ch === 'F' || ch === 'V') {
    ctx.strokeStyle = 'rgba(46,90,32,0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      const gx = px + 6 + rnd() * (TILE - 12), gy = py + 10 + rnd() * (TILE - 14);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6); ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
    }
  }
  if (ch === 'r') {
    ctx.fillStyle = 'rgba(90,70,44,0.35)';
    for (let i = 0; i < 6; i++) ctx.fillRect(px + rnd() * TILE, py + rnd() * TILE, 4, 3);
  }
  if (ch === 'F') {
    for (const [ox, oy, s] of [[18, 26, 1], [44, 20, 0.85], [32, 44, 1.1]]) {
      ctx.fillStyle = '#5a4126';
      ctx.fillRect(px + ox - 2.5, py + oy + 8 * s, 5, 10 * s);
      for (let tier = 0; tier < 3; tier++) {
        const w = (26 - tier * 6) * s, ty = py + oy + 10 * s - tier * 11 * s;
        ctx.fillStyle = tier === 2 ? '#2f6e35' : '#27592c';
        ctx.beginPath();
        ctx.moveTo(px + ox - w / 2, ty); ctx.lineTo(px + ox + w / 2, ty); ctx.lineTo(px + ox, ty - 16 * s);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  if (ch === 'H') {
    ctx.fillStyle = '#8d8552';
    ctx.beginPath(); ctx.moveTo(px + 4, py + TILE - 6); ctx.lineTo(px + TILE / 2, py + 10); ctx.lineTo(px + TILE - 4, py + TILE - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5ad72';
    ctx.beginPath(); ctx.moveTo(px + TILE / 2 - 9, py + 24); ctx.lineTo(px + TILE / 2, py + 10); ctx.lineTo(px + TILE / 2 + 9, py + 24); ctx.lineTo(px + TILE / 2, py + 30); ctx.closePath(); ctx.fill();
  }
  if (ch === '~') {
    ctx.strokeStyle = 'rgba(190,230,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(t * 1.6 + x + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + TILE / 2, wy - 5, px + TILE - 6, wy);
      ctx.stroke();
    }
  }
  if (ch === '=') {
    ctx.fillStyle = '#6e5232';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 3, py + 4 + i * 13, TILE - 6, 8);
    ctx.fillStyle = '#543e24';
    ctx.fillRect(px + 2, py, 5, TILE); ctx.fillRect(px + TILE - 7, py, 5, TILE);
  }
  if (ch === '#') {
    ctx.fillStyle = '#6d6d78'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.fillStyle = '#7e7e8a'; ctx.fillRect(px + 2, py + 2, TILE - 4, 12);
    ctx.strokeStyle = 'rgba(30,30,38,0.5)'; ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + 2, py + i * 16); ctx.lineTo(px + TILE - 2, py + i * 16); ctx.stroke(); }
    for (let i = 0; i < 3; i++) { const bx = px + 14 + i * 20 + (rnd() * 6 - 3); ctx.beginPath(); ctx.moveTo(bx, py + 14); ctx.lineTo(bx, py + 30); ctx.stroke(); }
  }
  if (ch === '*' || ch === 'G') {
    ctx.strokeStyle = 'rgba(60,58,50,0.45)'; ctx.lineWidth = 1.5;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(px + i * TILE / 3, py); ctx.lineTo(px + i * TILE / 3, py + TILE); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px, py + i * TILE / 3); ctx.lineTo(px + TILE, py + i * TILE / 3); ctx.stroke();
    }
    if (ch === '*') {
      ctx.fillStyle = '#7c766a';
      ctx.fillRect(px + 10, py + 14, TILE - 20, TILE - 22);
      ctx.fillStyle = '#8f897c';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 12, py + 6, 8, 10);
      ctx.fillStyle = '#4a4238';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE - 8, 9, Math.PI, 0); ctx.fill();
      ctx.fillRect(px + TILE / 2 - 9, py + TILE - 8, 18, 4);
    } else {
      ctx.fillStyle = '#4a4238';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE - 6, 13, Math.PI, 0); ctx.fill();
      ctx.fillRect(px + TILE / 2 - 13, py + TILE - 6, 26, 6);
      ctx.strokeStyle = '#2e2a22'; ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(px + TILE / 2 + i * 6, py + TILE - 24); ctx.lineTo(px + TILE / 2 + i * 6, py + TILE - 4); ctx.stroke(); }
    }
  }
  if (ch === 'V') {
    ctx.fillStyle = '#e6d7b8'; ctx.fillRect(px + 14, py + 30, 38, 26);
    ctx.fillStyle = '#a8542e';
    ctx.beginPath(); ctx.moveTo(px + 9, py + 32); ctx.lineTo(px + TILE / 2, py + 12); ctx.lineTo(px + TILE - 9, py + 32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a4126'; ctx.fillRect(px + TILE / 2 - 5, py + 40, 10, 16);
    ctx.fillStyle = '#f2c14e'; ctx.fillRect(px + 19, py + 37, 7, 7); ctx.fillRect(px + TILE - 26, py + 37, 7, 7);
  }
  ctx.strokeStyle = 'rgba(20,40,20,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawUnit(ctx, u, cx, cy, t, view) {
  const pal = u.side === 'player' ? PLAYER : ENEMY;
  const tint = CLASS_TINT[u.cls] || pal.main;
  const bob = Math.sin(t * 2.4 + u.id * 1.7) * 1.6;
  const acted = u.acted && u.side === 'player' && view.battle.phase === 'player';
  ctx.save();
  if (acted) ctx.globalAlpha = 0.55;

  // Shadow + team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#57b6e8' : '#e86a4a';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 19, 7, 0, 0, Math.PI * 2); ctx.stroke();

  const top = cy - 22 + bob;
  if (u.cls === 'cavalier') {
    // Horse first, rider above.
    ctx.fillStyle = '#7a5a3a';
    ctx.beginPath(); ctx.ellipse(cx, cy + 10, 21, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 19, cy + 1, 8, 6, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5f4529'; ctx.lineWidth = 4;
    for (const lx of [-14, -6, 8, 15]) { ctx.beginPath(); ctx.moveTo(cx + lx, cy + 16); ctx.lineTo(cx + lx, cy + 27); ctx.stroke(); }
    ctx.fillStyle = pal.main; ctx.fillRect(cx - 9, cy - 2, 18, 9);
  } else {
    ctx.fillStyle = pal.dark;
    ctx.fillRect(cx - 8, cy + 12, 6, 13); ctx.fillRect(cx + 2, cy + 12, 6, 13);
  }

  // Cloak / robe body.
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy + 16); ctx.lineTo(cx - 9, top + 14); ctx.lineTo(cx + 9, top + 14); ctx.lineTo(cx + 13, cy + 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.moveTo(cx - 9, top + 14); ctx.lineTo(cx + 9, top + 14); ctx.lineTo(cx + 6, cy + 2); ctx.lineTo(cx - 6, cy + 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.trim;
  ctx.fillRect(cx - 8, cy + 1, 16, 3.4);

  // Head + class headgear.
  ctx.fillStyle = pal.skin;
  ctx.beginPath(); ctx.arc(cx, top + 7, 8.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.fillRect(cx - 4.6, top + 6.4, 2.2, 2.6); ctx.fillRect(cx + 2.4, top + 6.4, 2.2, 2.6);
  if (u.cls === 'lord' || u.boss) {
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.moveTo(cx - 8, top + 2); ctx.lineTo(cx - 8, top - 6); ctx.lineTo(cx - 3, top); ctx.lineTo(cx, top - 8);
    ctx.lineTo(cx + 3, top); ctx.lineTo(cx + 8, top - 6); ctx.lineTo(cx + 8, top + 2); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'knight' || u.cls === 'warden') {
    ctx.fillStyle = '#aebfcc';
    ctx.beginPath(); ctx.arc(cx, top + 5, 9.4, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 9.4, top + 4, 18.8, 4);
    ctx.fillStyle = u.side === 'player' ? '#2e7fb8' : '#b84a2e';
    ctx.fillRect(cx - 1.6, top - 9, 3.2, 8);
  } else if (u.cls === 'mage' || u.cls === 'cultist') {
    ctx.fillStyle = tint;
    ctx.beginPath(); ctx.moveTo(cx - 11, top + 3); ctx.lineTo(cx + 11, top + 3); ctx.lineTo(cx + 2, top - 17); ctx.closePath(); ctx.fill();
  } else if (u.cls === 'cleric') {
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath(); ctx.arc(cx, top + 4, 9.6, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(cx - 9.6, top + 3, 4, 13); ctx.fillRect(cx + 5.6, top + 3, 4, 13);
  } else if (u.cls === 'archer') {
    ctx.fillStyle = '#3f6e35';
    ctx.beginPath(); ctx.arc(cx, top + 4, 9.2, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 9.2, top + 3, 18.4, 3.4);
  } else {
    ctx.fillStyle = u.side === 'player' ? '#4a3520' : '#241a12';
    ctx.beginPath(); ctx.arc(cx, top + 4.4, 8.6, Math.PI, 0); ctx.fill();
  }

  // Weapon, held to the right.
  const wx = cx + 13, wy = top + 16;
  ctx.lineCap = 'round';
  const kind = { lord: 'sword', cavalier: 'sword', sellsword: 'sword', knight: 'lance', soldier: 'lance', warden: 'lance', brigand: 'axe', archer: 'bow', mage: 'fire', cultist: 'fire', cleric: 'staff' }[u.cls];
  if (kind === 'sword') {
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(wx, wy + 8); ctx.lineTo(wx + 9, wy - 13); ctx.stroke();
    ctx.strokeStyle = '#8a6a2e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(wx - 3, wy + 4); ctx.lineTo(wx + 4, wy + 9); ctx.stroke();
  } else if (kind === 'lance') {
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(wx - 2, wy + 15); ctx.lineTo(wx + 5, wy - 17); ctx.stroke();
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath(); ctx.moveTo(wx + 5, wy - 24); ctx.lineTo(wx + 1, wy - 15); ctx.lineTo(wx + 9, wy - 15); ctx.closePath(); ctx.fill();
  } else if (kind === 'axe') {
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(wx, wy + 13); ctx.lineTo(wx + 4, wy - 12); ctx.stroke();
    ctx.fillStyle = '#b9c4cf';
    ctx.beginPath(); ctx.moveTo(wx + 4, wy - 16); ctx.quadraticCurveTo(wx + 17, wy - 10, wx + 13, wy + 1); ctx.lineTo(wx + 4, wy - 3); ctx.closePath(); ctx.fill();
  } else if (kind === 'bow') {
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(wx + 2, wy - 2, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.8)'; ctx.lineWidth = 1.2;
    const a1 = -1.25, a2 = 1.25;
    ctx.beginPath();
    ctx.moveTo(wx + 2 + Math.cos(a1) * 15, wy - 2 + Math.sin(a1) * 15);
    ctx.lineTo(wx + 2 + Math.cos(a2) * 15, wy - 2 + Math.sin(a2) * 15);
    ctx.stroke();
  } else if (kind === 'fire') {
    ctx.fillStyle = '#5a2e6e'; ctx.fillRect(wx - 2, wy - 4, 13, 16);
    ctx.fillStyle = '#f28c3c';
    ctx.beginPath(); ctx.arc(wx + 4.5, wy + 4, 4.4 + Math.sin(t * 6 + u.id) * 0.8, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'staff') {
    ctx.strokeStyle = '#c9a85c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(wx, wy + 15); ctx.lineTo(wx + 3, wy - 15); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(wx + 3, wy - 18, 4.6 + Math.sin(t * 3 + u.id) * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  if (u.cls === 'knight' || u.cls === 'warden') {
    ctx.fillStyle = '#8fa5b8';
    ctx.beginPath();
    ctx.moveTo(cx - 17, top + 13); ctx.lineTo(cx - 7, top + 13); ctx.lineTo(cx - 7, cy + 8); ctx.lineTo(cx - 12, cy + 15); ctx.lineTo(cx - 17, cy + 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.trim; ctx.fillRect(cx - 13.4, top + 15, 2.8, 12);
  }
  ctx.restore();

  // HP bar + level pip.
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(12,16,12,0.72)';
  ctx.fillRect(cx - 19, cy + 28, 38, 6);
  ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#f2c14e' : '#e8543c';
  ctx.fillRect(cx - 18, cy + 29, 36 * frac, 4);
  ctx.fillStyle = 'rgba(12,16,12,0.72)';
  ctx.beginPath(); ctx.arc(cx - 20, cy - 24, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(u.level), cx - 20, cy - 23.5);
}

export function drawBoard(ctx, view) {
  const { battle, t } = view;
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, battle, x, y, t);

  // Seize marker.
  if (battle.mission.seize) {
    const s = battle.mission.seize;
    const pulse = 0.55 + Math.sin(t * 3.4) * 0.25;
    ctx.fillStyle = `rgba(242,193,78,${pulse})`;
    ctx.fillRect(s.x * TILE + 3, s.y * TILE + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = '#5a4310';
    ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SEIZE', s.x * TILE + TILE / 2, s.y * TILE + 13);
  }

  // Move / attack / ability highlights.
  if (view.reachable) {
    for (const node of view.reachable.values()) {
      ctx.fillStyle = 'rgba(60,140,255,0.45)';
      ctx.fillRect(node.x * TILE + 1, node.y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  if (view.threatTiles) {
    for (const k of view.threatTiles) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(232,84,60,0.13)';
      ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  if (view.targets) {
    for (const u of view.targets) {
      const pulse = 0.5 + Math.sin(t * 5) * 0.22;
      ctx.strokeStyle = u.side === 'enemy' ? `rgba(255,80,50,${pulse + 0.3})` : `rgba(90,230,140,${pulse + 0.3})`;
      ctx.lineWidth = 3.4;
      ctx.strokeRect(u.x * TILE + 3, u.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (view.aoeTiles) {
    for (const p of view.aoeTiles) {
      ctx.fillStyle = 'rgba(255,140,50,0.52)';
      ctx.fillRect(p.x * TILE + 1, p.y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3.4; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = p.x * TILE + TILE / 2, cy = p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }

  // Units (sorted so lower rows overlap upper ones).
  const units = [...battle.units].filter(u => u.alive).sort((a, b) => a.y - b.y);
  for (const u of units) {
    const off = view.offsets && view.offsets.get(u.id);
    const cx = u.x * TILE + TILE / 2 + (off ? off.x : 0);
    const cy = u.y * TILE + TILE / 2 + (off ? off.y : 0);
    if (view.selected === u) {
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3;
      const r = 27 + Math.sin(t * 4.4) * 2.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 20, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    }
    drawUnit(ctx, u, cx, cy, t, view);
  }

  // Cursor.
  if (view.cursor) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    ctx.strokeRect(view.cursor.x * TILE + 2, view.cursor.y * TILE + 2, TILE - 4, TILE - 4);
  }

  // Particles and floating numbers.
  if (view.particles) {
    for (const p of view.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (view.floaters) {
    ctx.textAlign = 'center';
    for (const f of view.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.font = `bold ${f.big ? 27 : 20}px system-ui, sans-serif`;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  // Phase banner flash.
  if (view.banner && view.banner.life > 0) {
    const a = Math.min(1, view.banner.life);
    ctx.fillStyle = `rgba(14,18,26,${0.62 * a})`;
    ctx.fillRect(0, BOARD_H / 2 - 52, BOARD_W, 104);
    ctx.globalAlpha = a;
    ctx.fillStyle = view.banner.color || '#f2c14e';
    ctx.font = 'bold 44px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(view.banner.text, BOARD_W / 2, BOARD_H / 2 - 8);
    if (view.banner.sub) {
      ctx.fillStyle = '#e8e2d2'; ctx.font = '17px system-ui, sans-serif';
      ctx.fillText(view.banner.sub, BOARD_W / 2, BOARD_H / 2 + 30);
    }
    ctx.globalAlpha = 1;
  }
  void key;
}
