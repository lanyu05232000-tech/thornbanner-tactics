# Thornbanner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lanyu05232000-tech/thornbanner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lanyu05232000-tech/thornbanner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Six bannerfolk. Four battles. One banner that would not burn.

Thornbanner is a complete turn-based tactics campaign in the browser:
lead Rowan the Bannerlord, Berta the knight, Wren the archer, Sable the
ember mage, Mira the cleric and Cass the cavalier through a river ford,
a fort seizure, a village defence and the Ash Gate — against an enemy
that focus-fires your wounded, picks off your healer, and hunts Rowan
himself.

## Play

Open `game/index.html` in a desktop browser (no build step, no network), or:

```sh
node serve.ts   # http://localhost:8080
```

- **Mouse / touch** — select a unit, click a blue tile to move, then
  Attack / Heal / Ability / Wait. Hover an enemy for the damage forecast.
- **Arrows / WASD + Enter** — keyboard cursor · **Tab** next ready unit
- **E** end turn · **T** enemy threat range · **H** help · **M** sound · **Esc** cancel

## The game

- **Four missions, four objectives** — rout, seize, survive, and defeat
  the Ash Regent — on hand-drawn 12×10 maps with forests, hills, rivers,
  bridges, walls, forts and villages. Terrain is armour: cover blunts
  blades, hills lengthen bows, forts and villages heal.
- **Real tactics rules** — move ranges by terrain cost, weapon triangle
  (sword > axe > lance > sword), counterattacks, double strikes at
  SPD +4, criticals, hit/crit/damage forecasts before you commit.
- **Six distinct classes** with cooldown abilities: Rally, Bulwark,
  Sky Volley, Ember Nova, a once-per-battle revive, and a cavalier who
  charges harder the farther he rode and moves again after striking.
- **An enemy with a plan** — it weighs expected damage, kill shots,
  counter risk, terrain cover and exposure, holds its ground until you
  come in range, and guards its gate.
- **A campaign, not a skirmish** — XP and level-ups with class growths,
  gold, a war-chest shop between battles, score and an S/A/B/C rank.
  Fallen bannerfolk return next battle; if Rowan falls, all is lost.
- Everything is drawn on canvas and every sound is synthesized with
  WebAudio — the game ships no image or audio files and makes no
  network requests.

## Layout

- `game/` — the static game (`index.html` + `src/` modules: data,
  engine, render, audio, shots, main). The engine is pure and seeded:
  the browser UI and the tests drive exactly the same rules.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`
- `tests/sim.mjs` — headless AI-vs-AI simulation across all four
  missions (`node tests/sim.mjs`)
- `screenshots/` — real renders of the game (`?shot=cover|nova|title|victory`)

MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
