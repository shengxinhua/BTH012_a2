# Ember Vault

BTH012 Assignment 2 — a turn based dungeon crawl written in plain HTML5, DOM, CSS and ES Modules.

## Quick start

```bash
npm install      # installs vitest and eslint, the only dev dependencies
npm start        # serves http://localhost:8080, open it in a browser
npm test         # runs all 194 unit tests
npm run lint     # ESLint, zero errors and zero warnings
```

ES Modules cannot load over `file://`, which is why the project ships with `npm start`, a static
server built on nothing but the Node `http` module. If `index.html` is opened by double clicking it,
the page says so itself and the only thing you get is a notice asking for `npm start`.

To replay one exact map, add a seed to the url, for example <http://localhost:8080/?seed=42>.
Without a seed every page load and every "Play again" builds a fresh vault. The seed stays internal
and is not displayed in the player HUD.

## How to play

You enter a winding 13×13 castle maze under fog of war. At the start you can see the entry's 3×3
area, all three rune altars and the exit door; everything else is dark fog. Each accepted step reveals
the surrounding 3×3 area, costs 1 health, and explored tiles remain visible for the rest of the run.

Read the entry stone with `L`. Wake the Moon (☾), Ash (♨) and Flame (✹) altars in the inscribed
order, find the Ember Shard, then reach the sealed door (✦). A wrong altar deals 5 backlash damage and
resets every seal. An Ember Warden guards the exit approach when a nearby floor tile exists.

Controls:

- `↑ ↓ ← →` or `W A S D` — move one tile; while aiming a Torch, move only the aiming mark
- `Space` — attack, swing an equipped Ember Sword into one of the four adjacent tiles, or confirm Torch aim
- `E` — pick up items under you, or wake the rune altar you are standing on
- `1` to `5` — use one of the five pack slots; using a Torch enters aim mode
- `Esc` — cancel Torch aim without consuming it or spending a turn
- `L` — describe the current tile, including the entry inscription and altar state
- `F` — switch between window and fullscreen (Fullscreen API)

Player and items: the walker starts with 250 health, attack 7, armor 0 and five pack slots. Every
accepted step removes 1 health even through armor. Healing Potion restores 25 health; Ember Sword adds
4 attack and unlocks strikes against monsters in the four adjacent tiles; Bone Shield adds 3 armor;
Torch enters aim mode and, on confirmation, consumes one Torch to reveal and identify the target plus
its twelve Manhattan-distance-2 neighbours (13 tiles total); Ember Shard is the quest item.

Hazards and rewards: Spike Trap deals 17 damage once, Boiling Swamp deals 10 damage on every visit,
Ash Goblin has 8 health, deals 10 and is worth 10 points, and Ember Warden has 20 health, deals 18 and
is worth 30. Each correct altar is worth 8 points. Each vault places two Torches, two potions, sword,
shield and shard, plus seven goblins, one Warden, one spike trap and one swamp. Items have a 14%
chance and monsters an 18% chance to appear as `?` until their tile is entered or identified by fire.

## Project layout

```
index.html                  welcome screen and player-facing game HUD, no style attributes at all
css/styles.css              every style: textures, tight 13×13 tiles, fog, sprites, reticle and keyframes
assets/castle-texture.svg   tiled ashlar masonry for the page and wall tiles
assets/rock-floor.svg       cracked rock surface behind the board
assets/fog-tile.svg         dark layered mist used by unexplored tiles
assets/sprites/*.svg        fifteen upgraded 96×96 sprites for player, items, hazards, altars, exit and rubble
src/prng.js                 seeded pseudo random numbers plus range, pick and shuffle helpers
src/altar.js                RUNE_DEFINITIONS, RuneAltar and createRuneAltar()
src/item.js                 Item, five item factories and Torch targeting delegation
src/hazard.js               Hazard, Monster and four hazard factories
src/location.js             Location and tile types: floor, wall, rubble, exit, treasure and altar
src/world.js                13×13 winding maze, loops, rubble, fog revealArea and guarded placement
src/player.js               Player: position, pack, 250 health, attack, armor, sword state and bleed()
src/game.js                 Game: turns, step attrition, fog, ritual, backlash, Torch aim and sword reach
src/renderer.js             Renderer: fog, sprites, reticle, HUD and classes only, never inline styles
src/controller.js           keyboard events to commands, including Escape cancel
src/fullscreen.js           thin Fullscreen API wrapper
src/main.js                 entry point and button wiring
tests/                      twelve vitest spec files plus helpers/fakeDom.js
tools/serve.js              zero dependency static server
docs/                       design specification (HTML and PDF) and video script
```

## Design notes

- **Fog** lives on each `Location` as `explored` and `unmasked`. `Game.revealInitialArea()` reveals the
  entry 3×3 area, all altars and the exit. Every accepted move calls `world.revealArea(target, {radius:1})`,
  and an explored flag is never cleared, so visited areas do not dim again.
- **Torches** are aimed through `Game.beginTorchTargeting()`, `aimTorch()`, `confirmTorch()` and
  `cancelTorch()`. Aiming moves only the target frame and spends no turn or health. Confirmation calls
  `revealArea(target, {radius:2, shape:'diamond', identify:true})`, covering 13 tiles when not clipped
  by a map edge.
- **Ember Sword** sets `player.swordEquipped`. `Game.attack()` checks the current tile first, then the
  four orthogonal neighbours and spends one turn for one slash; adjacent monsters do not counterattack.
- **Difficulty** comes from 250 starting health, -1 health on every step, seven goblins plus the
  Warden (eight total monsters), only two traps, harder trap/monster damage, a guarded exit approach
  and a longer 13×13 maze with around 76 reachable cells and fewer than 55% of tiles open.
- **Map generation** uses a seeded depth-first carve over odd cells, opens extra loops and then turns
  walls into rubble. `freeLocations()` flood-fills from the start, altars are spread out, the shard is
  distant and the Warden takes an exit neighbour when possible.
- **UI and art** use tight 1 px grout lines, blank explored warm-stone floor tiles against cold dark
  blue-black fog, a larger 58%-size wall glyph and fifteen redrawn 96×96 SVG sprites with gradients,
  engraving and a shared charcoal/ivory/ember palette. The HUD shows only player-facing state and
  carried Torch count. Per-step bleed never sets the hurt flag, so walking does not trigger the
  character hurt animation or board shake; hazards, counterattacks and altar backlash still do.

## Deliverables

- Design specification, Part A: `docs/design-spec.pdf` (source in `docs/design-spec.html`)
- Video walkthrough script, Part B: `docs/video-script.md`
