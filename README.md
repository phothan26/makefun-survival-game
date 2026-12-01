# CINDERREACH — Last Keeper of the Ember Tide

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/phothan26/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/phothan26/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A 2D top-down survival game, drawn entirely with canvas vector shapes —
no image assets, no libraries, no network. You are **Wren**, the last
keeper of a small volcanic island, **Cinderreach**, stranded there after
the ember tide. Survive as many days as you can.

## How to survive

- **Gather** — chop pines for wood, mine basalt for stone, pick berries
  from the thicket, and fish at the spring or the shore (press **E** when
  the bobber dips).
- **Build** — press **B**, then click to place a campfire (4 wood, 2 stone),
  a palisade wall (3 wood), or a torch post (2 wood, 1 berry).
- **Craft** — press **C** near a campfire to cook raw fish or craft a torch.
- **Fight** — ash wraiths rise from the basalt ridge every night. Drive
  them off with your driftwood club (**Space** or click), or keep them at
  bay with firelight. They dissolve at dawn — more come each night.
- **Watch your body** — health, hunger, warmth and stamina are all on the
  HUD. Eat berries or cooked fish, stay near the fire at night, and don't
  let the ash hound steal the thicket's berries by day.

## Controls

WASD / arrows move · Shift run · E gather / interact / fish · Space or
click swing the club · B build mode · C craft near a fire · 1–6 select
inventory · Q use selected item · M mute · P pause · R restart after
game over.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Files

- `game/index.html` — page shell, canvas, loads the modules.
- `game/src/config.js` — tuning constants.
- `game/src/random.js` — seeded RNG and island layout generation.
- `game/src/world.js` — island, nodes, structures, day/night, weather.
- `game/src/entities.js` — Wren, wraiths, ash hound: movement, AI, combat.
- `game/src/inventory.js` — inventory, gathering yields, crafting recipes.
- `game/src/input.js` — keyboard, mouse and pointer handling.
- `game/src/audio.js` — WebAudio synth effects and ambient drone.
- `game/src/render.js` — all canvas drawing: terrain, lighting, HUD.
- `game/src/shots.js` — deterministic staged screenshot scenes.
- `game/src/main.js` — game loop and state machine.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`.
