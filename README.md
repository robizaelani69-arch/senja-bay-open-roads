# Senja Bay — Open Roads

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/robizaelani69-arch/senja-bay-open-roads/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/robizaelani69-arch/senja-bay-open-roads/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world game that runs fully offline in a desktop browser.
You are the evening courier of Senja Bay, a small tropical coastal city at
golden hour. Six parcels must reach the clock tower, the ferris wheel, Palm
Beach, the lighthouse, the harbour pier and the volcano viewpoint before the
lighthouse lamp takes over from the sun.

Cross the bay however you like: run the market streets on foot, or take the
little orange car and drive the coast road. A golden beacon and a dotted
route always show the way, the minimap (and the full map on **M**) matches
the streets you are driving, neighbours stroll the pavements, traffic loops
the blocks, boats bob at the pier, and twenty golden shells hide around the
island for anyone who explores instead of hurrying.

Everything is procedural — terrain, facades, market stalls, palms, the
ferris wheel, the lighthouse beam, music, sea wash and engine — built with
Three.js (vendored) and no downloaded assets, accounts or network requests.

Entered in the make.fun bounty
[Make the best open world game](https://make.fun/bounty/best-open-world-game-20261224-0000).

## How to run

Serve the folder with Node.js 22.18 or newer:

```sh
node serve.ts
```

then open http://localhost:8080. Or serve `game/` with any static server.

## Controls

- **W A S D** — move on foot / drive
- **Mouse drag** — look around · **wheel** — camera distance
- **E** — enter / leave the car
- **Shift** — run · **Space** — jump / handbrake
- **M** — full map · **H** — help · **R** — back to the market · **N** — sound

## Layout

- `game/index.html` — page, HUD and title screen
- `game/src/world.js` — terrain, ocean, streets, buildings, landmarks, props
- `game/src/actors.js` — courier, neighbours, cars and traffic
- `game/src/missions.js` — the six deliveries, beacon, route and shells
- `game/src/hud.js` — minimap and full map drawn from the world data
- `game/src/audio.js` — generated music, sea, engine and chimes
- `game/src/main.js` — input, movement, driving and the damped camera
- `game/vendor/three.module.min.js` — Three.js r160 (MIT), vendored
- `screenshots/` — real renders of the game
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun kit's dossier library, unchanged
- `LICENSE` — MIT
