# Dapur Senja — Sunset Kitchen

A complete, original cooking game for the Make.fun best cooking game bounty.
One chef, one small kitchen, one 150-second shift: take orders from the board,
fetch ingredients from the crates, chop vegetables on the board, grill patties
until they are done (not burnt), assemble each dish on the plate, and serve it
through the serve window before the customer runs out of patience.

## How to play

- **Move** with WASD or the arrow keys, or click anywhere on the floor to walk there.
- **Use a station** with E (or Space/Enter), or click the station to walk over and use it.
  The hint under the chef always says what E will do where you stand.
- **P** pauses. **Space** or a click starts and restarts.
- Take ingredients from the crates on the left wall. Chop tomato, lettuce and
  onion by holding E at the chopping board. Grill raw patties on the grill —
  6 seconds to cook, then a short window before they burn. Build the dish on
  the plate at the assembly counter, then serve it at the green window.
- A served dish scores its price plus a patience bonus and a combo bonus.
  Serving the wrong dish or letting an order expire costs points and resets
  the combo. Orders arrive faster and customers grow less patient as the shift
  goes on.

## The menu

Six original dishes, each a different combination of ingredients: Burger Senja,
Salad Senja, Roti Keju Leleh, Sandwich Keju, Burger Keju and Burger Bawang.

## Structure

- `game/index.html` — the page: canvas, title, status line.
- `game/src/config.js` — every tuning number, colour, recipe and station layout.
- `game/src/random.js` — the seeded random number generator.
- `game/src/input.js` — keyboard and pointer input.
- `game/src/audio.js` — synthesized sound effects (Web Audio, no audio files).
- `game/src/world.js` — the rules: the chef, stations, grill, plate, orders, score.
- `game/src/route.js` — grid route finding so the chef walks around counters.
- `game/src/render.js` — drawing only: the kitchen, the food, the HUD, the screens.
- `game/src/shots.js` — the four screenshot scenes (`?shot=`), each played
  forward from a fresh world by the real rules.
- `game/src/main.js` — boot and the one loop.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## Screenshots

Four renders of the game itself, taken in a browser from the live game:
`1-rush.jpg` (the cover: three orders, one nearly out of patience, a burger
being built), `2-play.jpg` (a dish mid-assembly, a patty on the grill),
`3-start.jpg` (the title screen), `4-end.jpg` (the shift complete).

## Tests

The pure modules (`random.js`, `config.js`, `route.js`, `world.js`) are covered
by deterministic tests in `tests/game-rules.test.mjs`: seeded randomness, menu
and station consistency, route finding around counters, order spawning,
chopping, grill timing, serving and scoring, order expiry, and shift end.
Run them with `npm test` (Node's built-in test runner, no dependencies).

## Play it

Serve `game/` with any static server (for example `node serve.ts`, then open
http://localhost:8080) and play in a desktop browser. No build step, no network
requests: everything is plain files.
