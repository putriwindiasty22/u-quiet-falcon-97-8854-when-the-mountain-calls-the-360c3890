# When the Mountain Calls — The ASCII Roguelike

An original desktop-browser roguelike drawn entirely in ASCII. One seed deals
one mountain: a pass of **nine connected regions** from Trailhead Pines to the
Summit Shrine, one `@` climber on keyboard turns, and exactly one quest —
**recover the Sun Relic, break the Hollow Curse, or drive out the Pass Beast**.
A true clue carved at the trailhead names the place and the gear it needs.

## How it plays

- **Gear gates danger.** Crampons (region 2) cross thin ice `~`, a storm
  lantern (3) pushes back dark regions and flares beasts blind, climbing rope
  (4) crosses scree `^`, a ward bell (5) tolls beasts stunned, and a silver
  pick (6) strikes harder and pries the relic from ice. Without the gear, the
  stretch wounds or blinds you; with it, it becomes a choice.
- **Ordinary encounters are decisions.** Ledge goats telegraph a charge lane
  one turn ahead (drawn red on the map): sidestep so it crashes, brace `[B]`
  and counter, spoil it with a thrown stone `[T]`, or knock it into thorn
  scrub `*`. Pass wolves bite harder when a packmate flanks you; thief crows
  steal stones and rations and flee.
- **The pass changes on the way back.** Finish the quest and the mountain
  rearranges itself: meltwater floods low paths, avalanche rubble `:` drops,
  a crack `o` opens a shortcut, storm wargs den in regions you cleared, and
  wind shoves you. Get home through the `H` gate to win.
- **Death ends the run**, and the outcome card reports quest, seed, turns,
  regions visited, beasts down and gear carried. `[R]` retries the same seed;
  `Enter` deals a new mountain. Seeds live in the URL (`?seed=cairn-4`), so a
  run can be shared exactly.

Controls: arrows / WASD / HJKL move and strike, `[B]` brace, `[T]` throw
stone, `[E]` eat ration, `[F]` lantern flare, `[G]` bell toll, `[.]` wait.

## Layout

- `game/index.html` — page, panel and styles (no network, no libraries)
- `game/src/data.js` — regions, gear, quests, beasts, tiles (pure data)
- `game/src/random.js` — seeded PRNG; one seed builds the whole pass
- `game/src/world.js` — generating the nine regions and the changed pass
- `game/src/combat.js` — turns, telegraphed intents, tactical choices
- `game/src/render.js` — ASCII map and the glanceable side panel
- `game/src/input.js` — keyboard turns
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover` etc.)
- `game/src/main.js` — wiring
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the
  dossier with `vendor/makefun-game.ts`)
- `serve.ts` — local static server: `node serve.ts`, then http://localhost:8080

Credits: original ASCII art and code by putriwindiasty22 — no asset packs,
every glyph drawn by hand. MIT licensed (see `LICENSE`).

Built for make.fun — referral code: j9d1a2d9
