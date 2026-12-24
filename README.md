# EMBERVALE — 9 Districts, 24 Landmarks, 36 Tasks, 8 Beacons

![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)
![rank](https://make.fun/badge/best-open-world-game-20261224-0000/clandestined/best-open-world-game-20261224-0000/rank.svg)
![reward](https://make.fun/badge/best-open-world-game-20261224-0000/clandestined/best-open-world-game-20261224-0000/reward.svg)

A complete original open world in the browser: one 1800 m valley with
**9 districts** (snowpine, highlands, volcano caldera, mistwood, farmland,
desert, harbor coast, lake, saltflats), **24 named landmarks**, **36 tasks**
in four families, **8 beacons** to light before the Ember Festival, and a
**wind-cart** to cross it all by sail — or go on foot and cut across country.

Built for the make.fun open world bounty:
https://make.fun/bounty/best-open-world-game-20261224-0000

## How it plays

- **Move:** WASD, drag the mouse to look, wheel zooms, SHIFT sprints on
  stamina, SPACE jumps. Movement has weight: acceleration, slope slowdown,
  steep-rock refusal, swimming pace in the lake and sea.
- **Wind-cart:** press E beside the cart to mount. W sails, A/D steer.
  Fast on roads, slow cross-country, refused by steep rock, and it
  crashes to a halt against houses and boulders, so route choice matters.
  Press P for photo mode viewpoints.
- **Navigate:** compass strip with a task marker, round minimap with the
  plotted gold road route, and a full parchment world map (M) painted from
  the same height field as the 3D terrain — 9 district names, all 24
  landmarks labelled, task journal beside it. Lit beacons are fast travel:
  click one on the map.
- **Tasks:** 36 in one journey that tours district by district from the
  village beacon: light 8 beacons, recover 12 relics glinting off-route,
  deliver 8 parcels against a due time (road or shortcut?), and survey
  the valley from 8 named places by scanning the whole horizon.
  Discovering a landmark pays XP; villagers greet you by name. About
  2,200 trees and 1,600 rocks fill the valley, and trunks are solid.
- **World:** day cycle with dusk lantern light, drifting clouds, bird
  flocks, bobbing harbor boats, a turning windmill and lighthouse beam,
  waterfall, lava caldera, procedural wind and valley theme (N mutes).
  No network requests; three.js is vendored under `game/vendor/`.

## Source layout

- `game/src/world-data.js` — 9 districts, 24 landmarks, road graph, 36 tasks
- `game/src/terrain.js` — analytic height field, terrain mesh, road ribbons, water and sky
- `game/src/props.js` — instanced vegetation, one silhouette builder per landmark, villagers, birds
- `game/src/character.js` — the traveler, walk cycle, and the wind-cart
- `game/src/quests.js` — task flow, Dijkstra route plotting, relic glows, discovery
- `game/src/map-ui.js` — minimap and parchment world map from the height field
- `game/src/hud.js` / `input.js` / `audio.js` — compass and bars, keyboard+mouse, procedural sound
- `game/src/photo-mode.js` — photo mode (P) and `?shot=` scenes: real playable moments
- `game/src/main.js` — movement physics, camera, day cycle, task flow

Serve locally with `node serve.ts`, then open http://localhost:8080.
Hand in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed.
