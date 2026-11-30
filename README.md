# Wildwood Survival

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/h05meigames2/wildwood-survival-01des26/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/h05meigames2/wildwood-survival-01des26/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete top-down survival game for the [best-survival-game-20261130-2200 bounty](https://make.fun/bounty/best-survival-game-20261130-2200): gather by day, craft by the fire, and hold off the wolves at night — from static files, no network, in a desktop browser.

## Play

Open `game/index.html` (or serve `game/` with any static server, e.g. `node serve.ts` → http://localhost:8080).

- **WASD / arrow keys** — walk. **Click** — gather a nearby tree, rock or berry bush; swing your axe at a wolf; or walk toward a spot.
- **Space** — gather or strike whatever is nearest.
- **1** craft an axe (3 wood + 2 stone) — gathers more and hits wolves harder. **2** build a campfire (5 wood + 3 stone) — its light keeps wolves back. **3** raise a wooden wall (4 wood) — wolves cannot pass it.
- **E** — eat berries (+26 hunger) or roast meat (+46 hunger, +8 health). **P** — pause. **R** — restart after game over.

## The game

- **Day and night:** a 100-second day — daylight, dusk, a wolf-haunted night, dawn. Survive each night to score.
- **Health and hunger:** hunger falls steadily; an empty belly drains health, a full one slowly heals. Eat what you gather — or the meat the wolves leave behind when they flee.
- **Inventory:** wood, stone, berries and meat, all gathered by hand in the clearing.
- **Gather and build:** trees, rocks and berry bushes regrow over time; craft an axe, campfires and walls.
- **Threat:** wolves spawn at dusk, hunt you through the night, and flee the firelight — and at dawn.

Score: 100 per day survived, 5 per gather, 25 per wolf driven off. Best score is kept in the browser. Sounds are synthesized in the browser — no audio files.

## Screenshots

Four real renders of the game's own code, staged from `shots.json`:

1. `1-start.jpg` — the title screen over a fresh clearing at dawn.
2. `2-day.jpg` — gathering wood in daylight, axe crafted, campfire built.
3. `3-night.jpg` — night at the campfire, red-eyed wolves kept back by the firelight.
4. `4-end.jpg` — game over after a careless survivor meets the wolves.

## Files

- `game/` — the playable game (static files only): `index.html` plus `src/` (`config.js`, `random.js`, `world.js`, `input.js`, `audio.js`, `render.js`, `shots.js`, `main.js`).
- `main.ts` — the entry program (Node 22): copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — 4 real renders of the game's own code (title, day gathering, night at the campfire, game over), staged with `?shot=` in `shots.json` and taken in headless Chrome.
- `serve.ts` — a tiny local static server for play-testing.

## License

MIT — see [LICENSE](LICENSE).
