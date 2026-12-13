// Thornbanner — static data: terrain, classes, weapons and the four
// campaign missions. Everything here is original to this game.

export const COLS = 12;
export const ROWS = 10;

export const TERRAIN = {
  '.': { name: 'Plain',   cost: 1, def: 0, avo: 0,  heal: 0 },
  'r': { name: 'Road',    cost: 1, def: 0, avo: 0,  heal: 0 },
  'F': { name: 'Forest',  cost: 2, def: 2, avo: 15, heal: 0 },
  'H': { name: 'Hill',    cost: 2, def: 1, avo: 10, heal: 0, rangeBonus: 1 },
  '~': { name: 'River',   cost: 99, def: 0, avo: 0, heal: 0, water: true },
  '=': { name: 'Bridge',  cost: 1, def: 0, avo: 0,  heal: 0 },
  '#': { name: 'Wall',    cost: 99, def: 0, avo: 0, heal: 0, wall: true },
  '*': { name: 'Fort',    cost: 2, def: 3, avo: 10, heal: 0.2 },
  'V': { name: 'Village', cost: 1, def: 1, avo: 5,  heal: 0.15 },
  'G': { name: 'Gate',    cost: 2, def: 3, avo: 10, heal: 0.1 },
};

// Weapon triangle: sword beats axe, axe beats lance, lance beats sword.
export const TRIANGLE = { sword: 'axe', axe: 'lance', lance: 'sword' };

export const WEAPONS = {
  sword: { name: 'Thorn Sword', kind: 'sword', might: 6, hit: 90, crit: 5, min: 1, max: 1 },
  lance: { name: 'Pike',        kind: 'lance', might: 7, hit: 82, crit: 0, min: 1, max: 1 },
  axe:   { name: 'War Axe',     kind: 'axe',   might: 8, hit: 74, crit: 0, min: 1, max: 1 },
  bow:   { name: 'Longbow',     kind: 'bow',   might: 6, hit: 85, crit: 5, min: 2, max: 3 },
  fire:  { name: 'Ember Tome',  kind: 'magic', might: 7, hit: 84, crit: 5, min: 1, max: 2, magic: true },
  light: { name: 'Dawn Charm',  kind: 'magic', might: 4, hit: 92, crit: 0, min: 1, max: 2, magic: true },
  staff: { name: 'Mend Staff',  kind: 'staff', might: 0, hit: 100, crit: 0, min: 1, max: 1, heal: 12 },
};

// hp atk def res spd skl mov — growths are % chance per level.
export const CLASSES = {
  lord:     { name: 'Bannerlord', weapon: 'sword', hp: 28, atk: 8, def: 6, res: 4, spd: 8, skl: 9, mov: 5,
              growth: { hp: 70, atk: 55, def: 40, res: 35, spd: 55, skl: 60 },
              ability: { id: 'rally', name: 'Rally', cd: 3, desc: 'Heal self and adjacent allies for 8 HP.' } },
  knight:   { name: 'Knight', weapon: 'lance', hp: 34, atk: 9, def: 11, res: 2, spd: 4, skl: 6, mov: 4,
              growth: { hp: 85, atk: 50, def: 65, res: 20, spd: 30, skl: 45 },
              ability: { id: 'bulwark', name: 'Bulwark', cd: 3, desc: '+6 DEF until next turn; draw enemy fire.' } },
  archer:   { name: 'Archer', weapon: 'bow', hp: 23, atk: 8, def: 4, res: 3, spd: 9, skl: 11, mov: 5,
              growth: { hp: 60, atk: 55, def: 30, res: 30, spd: 60, skl: 70 },
              ability: { id: 'volley', name: 'Sky Volley', cd: 3, desc: 'Strike a 3x3 area at range 2-4 for half damage.' } },
  mage:     { name: 'Ember Mage', weapon: 'fire', hp: 22, atk: 10, def: 3, res: 7, spd: 7, skl: 8, mov: 5,
              growth: { hp: 55, atk: 65, def: 25, res: 55, spd: 50, skl: 55 },
              ability: { id: 'nova', name: 'Ember Nova', cd: 4, desc: 'Blast a 3x3 area at range 1-3; ignores terrain DEF.' } },
  cleric:   { name: 'Cleric', weapon: 'staff', hp: 23, atk: 7, def: 3, res: 9, spd: 8, skl: 7, mov: 5,
              growth: { hp: 60, atk: 45, def: 25, res: 65, spd: 55, skl: 50 },
              ability: { id: 'revive', name: 'Second Dawn', cd: 99, desc: 'Once per battle: revive a fallen ally beside you at half HP.' } },
  cavalier: { name: 'Cavalier', weapon: 'sword', hp: 30, atk: 8, def: 7, res: 3, spd: 9, skl: 7, mov: 7,
              growth: { hp: 75, atk: 50, def: 45, res: 30, spd: 60, skl: 50 },
              ability: { id: 'charge', name: 'Thorn Charge', cd: 0, desc: 'Passive: +1 damage per 2 tiles moved; may move again after attacking (Canto).' } },
  brigand:  { name: 'Brigand', weapon: 'axe', hp: 26, atk: 8, def: 4, res: 1, spd: 6, skl: 5, mov: 5,
              growth: { hp: 80, atk: 55, def: 35, res: 15, spd: 40, skl: 35 } },
  soldier:  { name: 'Soldier', weapon: 'lance', hp: 25, atk: 7, def: 7, res: 2, spd: 5, skl: 7, mov: 5,
              growth: { hp: 75, atk: 50, def: 50, res: 25, spd: 35, skl: 50 } },
  sellsword:{ name: 'Sellsword', weapon: 'sword', hp: 23, atk: 8, def: 5, res: 3, spd: 10, skl: 10, mov: 5,
              growth: { hp: 65, atk: 55, def: 35, res: 30, spd: 65, skl: 60 } },
  cultist:  { name: 'Ash Cultist', weapon: 'fire', hp: 20, atk: 9, def: 3, res: 6, spd: 7, skl: 7, mov: 5,
              growth: { hp: 55, atk: 60, def: 25, res: 50, spd: 45, skl: 50 } },
  warden:   { name: 'Gate Warden', weapon: 'lance', hp: 36, atk: 10, def: 12, res: 5, spd: 5, skl: 8, mov: 4,
              growth: { hp: 85, atk: 55, def: 60, res: 35, spd: 30, skl: 50 } },
};

export const SQUAD = [
  { cls: 'lord',     name: 'Rowan',  x: 1, y: 8 },
  { cls: 'knight',   name: 'Berta',  x: 2, y: 9 },
  { cls: 'archer',   name: 'Wren',   x: 0, y: 9 },
  { cls: 'mage',     name: 'Sable',  x: 1, y: 9 },
  { cls: 'cleric',   name: 'Mira',   x: 0, y: 8 },
  { cls: 'cavalier', name: 'Cass',   x: 3, y: 9 },
];

// Deployment tiles are re-mapped per mission (south-west staging area).
export const MISSIONS = [
  {
    id: 'ford', name: '1 · The Thorn Ford', objective: 'rout',
    brief: 'Ash raiders hold the far bank. Cross the bridge and rout every last one of them.',
    winText: 'The ford is ours. The banner flies over clean water again.',
    map: [
      '....FF....V.',
      '.FF....HH...',
      '....~~......',
      '..F.~~..FF..',
      '....==......',
      '.HH.~~...F..',
      '....~~......',
      '..F.~~.HH...',
      '....~~......',
      '....~~..FF..',
    ],
    deploy: [[1,8],[2,9],[0,9],[1,9],[0,8],[3,9]],
    enemies: [
      { cls: 'brigand', name: 'Raider', x: 7, y: 4, lv: 1 },
      { cls: 'brigand', name: 'Raider', x: 9, y: 6, lv: 1 },
      { cls: 'soldier', name: 'Pikeman', x: 6, y: 2, lv: 1 },
      { cls: 'archer', name: 'Poacher', x: 10, y: 3, lv: 1 },
      { cls: 'sellsword', name: 'Hired Blade', x: 8, y: 8, lv: 2 },
      { cls: 'brigand', name: 'Chief Varg', x: 10, y: 1, lv: 3, boss: true },
    ],
    gold: 300,
  },
  {
    id: 'fort', name: '2 · Seize Briar Fort', objective: 'seize',
    brief: 'Rowan must reach the fort gate and seize it. The garrison will not yield it cheaply.',
    winText: 'Briar Fort is taken. From its walls you can see the ash road north.',
    map: [
      '...##G*##...',
      '...#.....#..',
      '.FF..r...FF.',
      '....rrr.....',
      '..F..r..H...',
      '.H...r......',
      '....rrr..F..',
      '..F..r......',
      '.V...r...H..',
      '.....r......',
    ],
    deploy: [[4,9],[5,9],[3,9],[4,8],[5,8],[6,9]],
    seize: { x: 6, y: 0 },
    enemies: [
      { cls: 'warden', name: 'Warden Holt', x: 6, y: 1, lv: 4, boss: true, guard: true },
      { cls: 'soldier', name: 'Garrison', x: 4, y: 2, lv: 3 },
      { cls: 'soldier', name: 'Garrison', x: 8, y: 2, lv: 3 },
      { cls: 'archer', name: 'Wall Archer', x: 4, y: 1, lv: 3 },
      { cls: 'archer', name: 'Wall Archer', x: 8, y: 1, lv: 3 },
      { cls: 'sellsword', name: 'Hired Blade', x: 6, y: 5, lv: 3 },
      { cls: 'brigand', name: 'Raider', x: 2, y: 6, lv: 2 },
      { cls: 'cultist', name: 'Ash Acolyte', x: 9, y: 6, lv: 3 },
    ],
    gold: 400,
  },
  {
    id: 'village', name: '3 · Hold Ember Village', objective: 'survive', turns: 6,
    brief: 'Survive 6 turns until the militia arrives. Keep the village standing — and Rowan alive.',
    winText: 'Dawn, and the militia horns. Ember Village still stands because you did.',
    map: [
      '.FF......FF.',
      '....HH......',
      '..F....F....',
      '.....VV.....',
      '.H...VV..H..',
      '.....rr.....',
      '..F..rr..F..',
      '.....rr.....',
      '.FF......FF.',
      '....HHHH....',
    ],
    deploy: [[5,5],[6,5],[4,4],[7,4],[5,4],[6,6]],
    enemies: [
      { cls: 'brigand', name: 'Raider', x: 1, y: 1, lv: 4 },
      { cls: 'brigand', name: 'Raider', x: 10, y: 1, lv: 4 },
      { cls: 'soldier', name: 'Pikeman', x: 5, y: 0, lv: 4 },
      { cls: 'archer', name: 'Poacher', x: 2, y: 0, lv: 4 },
      { cls: 'cultist', name: 'Ash Acolyte', x: 9, y: 0, lv: 4 },
      { cls: 'sellsword', name: 'Hired Blade', x: 0, y: 5, lv: 5 },
      { cls: 'sellsword', name: 'Hired Blade', x: 11, y: 5, lv: 5 },
      { cls: 'brigand', name: 'Chief Varg', x: 6, y: 9, lv: 6, boss: true },
      { cls: 'soldier', name: 'Pikeman', x: 5, y: 9, lv: 4 },
    ],
    gold: 500,
  },
  {
    id: 'ashgate', name: '4 · The Ash Gate', objective: 'boss',
    brief: 'The Ash Regent waits beyond the gate. Defeat the Regent and end the burning season.',
    winText: 'The Ash Regent falls. Rain, at last, on a banner that would not burn.',
    map: [
      '##...**...##',
      '#....GG....#',
      '...F....F...',
      '.H...~~...H.',
      '.....==.....',
      '..F..~~..F..',
      '.....~~.....',
      '.HH..~~..HH.',
      '.....==.....',
      'V....~~....V',
    ],
    deploy: [[4,9],[3,9],[3,8],[4,8],[5,8],[7,9]],
    enemies: [
      { cls: 'warden', name: 'Ash Regent', x: 6, y: 1, lv: 8, boss: true, guard: true },
      { cls: 'cultist', name: 'Ash Acolyte', x: 4, y: 1, lv: 6 },
      { cls: 'cultist', name: 'Ash Acolyte', x: 8, y: 1, lv: 6 },
      { cls: 'knight', name: 'Ash Knight', x: 4, y: 3, lv: 6 },
      { cls: 'archer', name: 'Wall Archer', x: 2, y: 2, lv: 5 },
      { cls: 'archer', name: 'Wall Archer', x: 9, y: 2, lv: 5 },
      { cls: 'sellsword', name: 'Hired Blade', x: 3, y: 6, lv: 6 },
      { cls: 'brigand', name: 'Raider', x: 8, y: 6, lv: 5 },
      { cls: 'soldier', name: 'Pikeman', x: 7, y: 5, lv: 5 },
    ],
    gold: 0,
  },
];

export const SHOP = [
  { id: 'tonic', name: 'Field Tonic', price: 120, desc: '+6 max HP for the whole squad, permanently.', apply: 'hp' },
  { id: 'whet', name: 'Whetstones', price: 160, desc: '+1 ATK for the whole squad, permanently.', apply: 'atk' },
  { id: 'mail', name: 'Riveted Mail', price: 160, desc: '+1 DEF for the whole squad, permanently.', apply: 'def' },
  { id: 'boots', name: 'Marching Boots', price: 200, desc: '+1 MOV for Rowan, Berta and Mira.', apply: 'mov' },
];
