# Perihelion Ledger — 36 Systems, 144 Sites, 60 Relics, 90 Days

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=perihelion-ledger-1640)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/muhammadaldy198/perihelion-ledger-1640/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=perihelion-ledger-1640)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/muhammadaldy198/perihelion-ledger-1640/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=perihelion-ledger-1640)

A complete space exploration game that plays offline in a desktop browser
from static files. Captain the survey brig **Ledger**: slingshot across
**36 systems in 6 regions**, chart **144 sites**, drive the rover **Pencil**
on planetary surfaces, fulfil Archive contracts, refit the ship, dodge
storm lanes, and recover **60 relics** before day 90 closes the Reach.

## How to play

- **Star chart:** click a reachable system to plot a course, click it again
  (or press *Slingshot there*) to fly. Gas giants refund fuel on a gravity
  assist; storm lanes cost hull.
- **Scan (S)** before landing to reveal sites and relic signals.
- **Land (L)** and drive the rover with **WASD / arrow keys**: gather relics,
  chart sites, mine crystals, collect samples, avoid fissures.
- **Contracts** pay credits; the **refit yard** sells tanks, plating,
  scanners, batteries, sails and a medbay, plus docking for fuel/repairs.
- **Win** with 60 relics or all 36 systems charted. **Lose** at hull 0 or
  after day 90. Keys 1–4 switch views, Space pauses, M mutes.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server --directory game 8080
```

Hand-in program (Node 22): `MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

Original idea, art, names and code. MIT licensed; see `LICENSE`.
