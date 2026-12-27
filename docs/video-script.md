# Ember Vault — Video Walkthrough Script (Part B)

Total running time about 9 minutes. The screen recording is on the left, the spoken commentary on the right.
Before recording, run:

```bash
npm install
npm start          # in a second terminal, open http://localhost:8080
```

Put the browser, VS Code and the terminal side by side and pre-open these files:
`index.html`, `css/styles.css`, `assets/castle-texture.svg`, `assets/rock-floor.svg`,
`src/game.js`, `src/world.js`, `src/altar.js`, `src/item.js`, `src/hazard.js`,
`src/player.js`, `src/renderer.js`, `src/controller.js`, `tests/game.test.js`, `tests/renderer.test.js`.

---

## 0:00 – 0:40 — Opening and objective

**Screen**: the browser on the welcome screen (`http://localhost:8080`).

**Commentary**:

> This is my Assignment 2, Ember Vault: a turn based dungeon crawl rendered entirely with the DOM.
> You walk into a sealed 13 by 13 castle maze under fog of war. Read the inscription on the entry stone, wake
> the Moon, Ash and Flame rune altars in that order, find the Ember Shard before your health runs out,
> then reach the sealed door in the bottom right corner to escape.
> Every run is generated from a seed, so the winding corridors, rubble, fog contents, ritual order, items, monsters and traps are
> different each time.

**Action**: point at the objective line and the control list, then click "Enter the vault".

---

## 0:40 – 2:40 — Playing the game

**Screen**: the game screen.

**Commentary and actions** (play while talking, pause 1–2 seconds on each step):

1. **Reading the clue**: press `L` at the entry tile; the message below the map repeats the entry
   inscription, and the rune-rite line above the map shows the three seals in that order.
2. **Moving and fog**: point out that only the entry 3×3 area, all three altars and the exit are
   visible at first. Each accepted step costs exactly 1 health, reveals the surrounding nine tiles and
   leaves them permanently lit. A bump plays `heroBump` and costs no health.
3. **Damage feedback**: stepping onto a monster or trap plays `heroHurt`, shakes the board once
   (`boardShake`) and drops health further. An item or monster placed under concealment shows `?`
   until the tile is entered or identified by fire.
4. **Picking up**: stand on an item tile and press `E`; the player plays `heroPickup`, the pack flashes,
   and the item appears under "Pack" with its full description.
5. **Using an item**: press the matching number to use an item; the player plays `heroCast`, the health
   or stat value changes, and a consumed item disappears from the pack.
6. **Combat and sword reach**: after equipping the Ember Sword, stand beside a monster and press
   `Space`; the slash reaches one of the four adjacent tiles, plays `heroStrike` on the player and an
   `is-attacked` mark on the target, and kills without taking the monster's counterattack.
7. **Rune ritual**: stand on the first altar named in the inscription and press `E`. The altar's rune
   wakes, the rite line ticks from 0/3 to 1/3 and the player plays `heroRitual`. Try the wrong altar on
   purpose to show `heroReject`: every seal goes dark, 5 backlash damage is taken and the message repeats
   the order. Then wake all three in the correct order.
8. **Torch aiming**: pick up a Torch and press its pack number. The item stays in the pack while a
   glowing frame enters aim mode; arrows or WASD move only that frame. Press `Space` to consume the Torch
   and reveal and identify the target plus its twelve Manhattan-distance-2 neighbours, or `Esc` to
   cancel for free. The status line shows how many Torches remain.
9. **Fullscreen**: press `F` to enter fullscreen, `F` again to leave, or use the "Fullscreen" button in
   the header. Both go through the standard Fullscreen API.
10. **Ending**: show the exit staying shut without the shard or with fewer than three seals, then step
    onto the ✦ exit with the Ember Shard and all three seals awake. The end banner appears; click
    "Play again" to restart from a fresh map.

**Closing line for this section**:

> The game is driven entirely by keyboard events: `Controller.mapKey()` turns a key into a command
> object, `Game.handleCommand()` executes it, and the controller asks the renderer to repaint. Small
> action movements come entirely from CSS classes chosen from `game.lastEvent`; the rules never touch
> the DOM.

---

## 2:40 – 4:10 — Core classes: Game and World

**Screen**: open `src/game.js`, scroll to `GAME_STATE`, `start()`, `handleCommand()`, `checkEnd()`.

**Commentary**:

> `Game` is the top level game class and owns the `welcome → playing → won / lost` state machine.
> `start()` generates the map, places the player and calls `revealInitialArea()` for the entry 3×3
> area, all altars and the exit. `handleCommand()` dispatches to `move`, `attack`, `pickUp`,
> `interact`, `useItem`, `look`, `cancel` or `restart`.
> Every command returns `{ok, message, state}`, and the controller hands the game back to
> `renderer.render(game)`, so data only flows one way: state → view. The renderer never writes back
> into the rules.
> Each accepted `move()` reveals a 3×3 square, calls `player.bleed(1)` so armor cannot stop the trek
> cost, resolves hazards and checks death. `interact()` picks up items first, otherwise compares the
> altar underfoot with the next expected entry: the right altar scores 8, while the wrong altar deals
> 5 backlash damage and resets the ritual.
> `attack()` checks the current tile and then, if the Ember Sword is equipped, the four orthogonal
> neighbours. Torch aiming is handled by `beginTorchTargeting()`, `aimTorch()`, `confirmTorch()` and
> `cancelTorch()`; confirmation reveals a Manhattan-radius-2 diamond of thirteen tiles.
> `checkEnd()` decides the outcome: death first, then the player standing on `world.exit`; the exit
> requires the Ember Shard first and all three rune seals afterwards.

**Screen**: switch to `src/world.js`, point at `generateMap` and `populate`.

**Commentary**:

> The default map is a 13 by 13 two dimensional array of `Location` objects. `generateMap()` builds a
> seeded depth-first maze over odd grid nodes, then opens 14 percent of eligible walls as loops, so
> the corridors are long, winding and still deterministic. `openDeadEnds()` remains a safety net for
> custom maps; `scatterRubble()` turns 26 percent of remaining interior walls into impassable rubble.
> A typical seed has about 76 reachable cells out of 169 and under 55 percent open floor.
> `revealArea()` is the fog API: radius 1 squares reveal nine cells, while a Torch uses a radius-2
> diamond of thirteen cells and optionally sets `unmasked` to expose concealed contents.
> The seed comes from the mulberry32 generator in `prng.js`; the same seed gives the same terrain,
> altar order and inscription. `populate()` uses `pickSpread()` to put the three altars away from the
> entry, exit and each other, places the shard far from those anchors, puts the Ember Warden on a
> floor neighbour of the exit when possible, then scatters two potions, two Torches, sword and shield,
> seven goblins, one spike trap and one swamp. Items roll a 14 percent concealment chance and monsters
> roll 18 percent; concealed objects render as question marks until entered or illuminated.

---

## 4:10 – 5:30 — RuneAltar, Item, Hazard, Player

**Screen**: `RUNE_DEFINITIONS`, `class RuneAltar` and `createRuneAltar()` in `src/altar.js`.

**Commentary**:

> Each altar has an id, a seal name, an icon and an order index. It starts dark. `wake()` only changes
> it once, `reset()` puts it back to sleep after a wrong activation, and `describe()` feeds the L key
> with a readable sentence about whether the rune is dark and cold or awake and softly humming.
> Because the order comes from the seeded shuffle in `World`, the same seed always writes the same clue
> at the entry and a fresh seed asks for a different route through the room. A correct activation in
> `Game` gives 8 points; a wrong one resets everything and deals 5 backlash damage.

**Screen**: `class Item` and `createHealingPotion()` in `src/item.js`.

**Commentary**:

> `Item` stores name, description, icon and value, plus an `actions` map from an action name to an
> arrow function. The potion's `drink`, for example, takes `(player, game, item)`, heals the player,
> removes the item from the pack and returns `{ok, message}`.
> The Torch action delegates to `game.beginTorchTargeting(item)`, so aiming stays part of the game
> state while the item still owns its action. The Ember Sword sets `player.swordEquipped = true`
> when equipped, unlocking adjacent strikes in `Game.attack()`.
> Keeping "what the item is" and "what the item does" together means a new item is just one more
> factory function.

**Screen**: `Hazard` and `Monster` in `src/hazard.js`.

**Commentary**:

> `Hazard` is the base class; `apply(player)` deals damage and returns what was actually lost.
> `isAlive` separates the two kinds of danger: a spike trap fires once and is removed from the map,
> while the boiling swamp keeps hurting on every visit. The factories now give the goblin 10 damage,
> the Warden 18 damage, the spike trap 17 and the swamp 10; monsters also carry a small concealment flag.
> `Monster` extends `Hazard` with hit points, a score value and `hit(power)`, so the player hitting the
> monster and the monster hitting the player use the same damage maths.

**Screen**: `takeDamage` and `heal` in `src/player.js`.

**Commentary**:

> `Player` stores position, pack, health, attack, armor, score and the `swordEquipped` flag. The walker
> starts at 250 health, 7 attack and five pack slots. `takeDamage()` spends armor first, while the
> new `bleed(amount)` ignores armor and powers the 1-health step cost. `heal()` never exceeds maximum.

---

## 5:30 – 6:40 — DOM rendering, keyboard, fullscreen

**Screen**: `createTile()` and `render()` in `src/renderer.js`, then `src/controller.js`.

**Commentary**:

> The renderer only depends on the `document` it is given, which is why a fake DOM can replace it in
> the tests. `createTile()` builds one div per location and expresses state with classes only —
> `tile--wall`, `tile--altar`, `is-seal-lit`, `is-player`, `is-exit-locked`, `is-unknown`, plus action
> classes such as `is-step`, `is-attacking`, `is-hurt`, `is-picking`, `is-casting` and `is-awakening`.
> It reads `game.lastEvent` but never writes to the rules. It never touches `element.style`, and the
> markup has no style attributes; every visual rule lives in `styles.css`.
> `createTile()` treats unexplored locations as empty fog nodes with `dataset.visibility` set to fog;
> no underlying item, monster or sprite can leak. Explored plain floors are blank, while a concealed
> item or monster is a text `?` until `Location.unmasked` is set. `createSprite()` appends the upgraded
> 96×96 SVG images for the walker, five items, four hazards, three altars, exit and rubble. The status
> line keeps health, score, turn and carried Torch count; the old seed readout stays removed.
> `render()` repaints the board, the status line, the rune-rite line, the latest action message, the
> pack and the end banner in that order.

**Screen**: `mapKey` and `handleKeyDown` in `src/controller.js`.

**Commentary**:

> `Controller` maps keys to commands: arrows and WASD move, Space attacks or confirms Torch aim, `E`
> sends `interact`, `1`–`5` use a pack slot, `Esc` maps to `cancel`, `L` describes the tile, and `F`
> toggles fullscreen through the Fullscreen API. During Torch aiming, the same movement keys move
> only the target frame. `bind()`
> registers the `keydown` listener on `window`, `unbind()` removes it.

**Screen**: the background rules, SVG assets and `@keyframes` block in `css/styles.css`.

**Commentary**:

> Two local SVG patterns separate the settings without any remote asset or inline style. The page
> background repeats `castle-texture.svg`, so the surrounding walls read as dark ashlar masonry with
> mortar, wear marks and subtle SVG noise. The board uses `rock-floor.svg`, cracked rock slabs and grit,
> and the translucent floor tiles let that surface show through. Wall tiles also reuse the castle
> masonry so they match the room around the board. Unexplored tiles repeat the new `fog-tile.svg`
> mist. Fifteen redrawn 96×96 sprites share a richer charcoal, ivory and ember palette with gradients,
> engraving and layered outlines. The 13-column board uses CSS `--map-size`, 1-pixel grout gaps, 2-pixel
> tile radii and blank floors so it reads as tightly laid small tiles; media queries step tile size
> down at 700, 520 and 420 pixels so the whole 13 by 13 maze remains visible.
> The small actions are deliberate. `tileIn` only runs on the first paint, `heroIdle` breathes while
> waiting, and `heroStep`, `heroBump`, `heroStrike`, `heroPickup`, `heroCast`, `heroRitual`,
> `heroReject`, `heroLook` and `heroHurt` give each command a readable movement. Short pseudo-element
> marks use `strikeArc`, `emberBurst` and `pickupSpark`; ambient tiles use `monsterIdle`, `itemFloat`,
> `altarPulse` and `exitReady`; feedback uses `boardShake`, `fadeIn`, `messageIn`, `messageReject` and
> `packFlash`. The `prefers-reduced-motion` media query reduces all of them to an instant state change.

---

## 6:40 – 8:20 — Unit tests and ESLint

**Screen**: run `npm test`, show 194 passing tests, then `npm run lint` with no output.

**Commentary**:

> The tests use vitest and are split by class: prng, altar, item, hazard, location, player, world,
> game, renderer, controller and fullscreen — 194 cases in twelve files.
> Every class covers the normal path and the edges: `takeDamage` spends armor first and never overshoots
> remaining health, `heal` stops at the maximum and ignores negative values, `move` rejects walls, the
> map edge and unknown directions without spending a turn, a full pack refuses a pickup, and the exit
> wins only with the shard, all three seals awake and the player standing on the exit. The ritual
> tests also prove that each step costs 1 health through armor, initial fog shows only the entry
> area plus altars and exit, explored tiles stay explored, and Torch aiming reveals a thirteen-cell
> diamond without consuming on cancel. They verify adjacent Ember Sword kills without a counter,
> concealed items and monsters show `?`, all 13 by 13 maze tiles stay reachable, and the harder
> counts and damage values are exact. Renderer tests check fog nodes, blank floors, aiming reticle,
> upgraded sprite sources, Torch count in the HUD and the sprite-backed pack.

**Screen**: open `tests/fakeDom.js`, scroll to `FakeElement` and `FakeDocument`.

**Commentary**:

> The assignment only allows the standard library plus vitest and ESLint, so instead of jsdom I wrote a
> fake DOM of about two hundred lines: `FakeElement` provides `classList`, `dataset`, `textContent`,
> `appendChild`, `replaceChildren` and `addEventListener`, and `FakeDocument` provides
> `getElementById`, `createElement` and `fullscreenElement`.
> Every Web API call is wrapped in `vi.fn()`, so a test can assert that `requestFullscreen` was called
> or that `exitFullscreen` was not; `Game.handleCommand` and `Renderer.render` are checked with
> `vi.spyOn`. That is how the DOM and Fullscreen code is tested in plain Node with no browser.

**Screen**: `eslint.config.mjs`, briefly.

**Commentary**:

> ESLint uses the course flat config plus the vitest plugin, and `npm run lint` finishes with zero
> errors and zero warnings.

---

## 8:20 – 9:00 — Changes and closing

**Screen**: back to the game.

**Commentary**:

> Compared with the first plan, several things changed:
> first, the plan used jsdom for the DOM tests; the allowed tool list forced the hand written fake DOM;
> second, the plan had a separate `Battle` class, but combat turned out to be one `apply()` from the
> monster and one `hit()` from the player, so it moved into `Game.attack()` and `Monster`;
> third, the fog of war that hid the whole map was too harsh, so it became "monsters show a question
> mark until the torch is lit";
> and fourth, the first interface draft had a scrolling log panel and stat bars, so it stayed compact
> with one status line, one rune-rite line and one latest-message line.
> The final upgrade adds three thought steps to the exit: read the seed-specific inscription, wake
> the three rune altars in that order without triggering a reset, and only then combine the Ember
> Shard with all awake seals at the door. The flat palette also gains two local SVG textures and
> class-driven small actions, while `Renderer` still never writes inline styles.
> The latest pass pushes the vault to a 13 by 13 depth-first winding maze with loop openings and adds
> permanent fog: the entry area, all altars and the exit start visible, each step reveals nine cells
> and costs 1 health, explored tiles never dim, and two aimed Torches each reveal a chosen tile plus
> twelve diamond neighbours. Health is set to 250 to pay for that trek cost, and the one-point step
> loss stays separate from `hurt`, so walking no longer plays the hurt animation or shakes the board.
> Ember Sword now cuts
> monsters in the four adjacent tiles without a counter. Monsters rise to eight with higher damage,
> traps fall to two while hitting harder, and a 14/18 percent concealment rule turns some items and
> monsters into question marks. The map UI packs thirteen columns into 1-pixel grout with blank
> floor tiles and no white dots. The unexplored fog was shifted to a much darker cold blue-black so
> it separates clearly from the warmer explored roads, and the wall symbol was enlarged. All fifteen
> icons were redrawn at 96 by 96 with richer detail.
> That is the whole implementation. Thanks for watching.

---

## Recording checklist

- [ ] 1280×720 or larger, text comfortably readable
- [ ] `npm test` and `npm run lint` both run once before recording, so nothing fails on camera
- [ ] Press one arrow key first so the page has keyboard focus
- [ ] Every file mentioned is actually opened on screen
- [ ] Keep the recording under ten minutes

