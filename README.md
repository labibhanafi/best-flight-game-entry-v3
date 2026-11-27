[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/labibhanafi/best-flight-game-entry-v3/rank.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/labibhanafi/best-flight-game-entry-v3/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

# Ember Isles — Volcano Intercept

An original 3D flight game built for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261126-0057): fly the mail plane through glowing sky rings over a volcanic archipelago at golden hour, thread a storm wall, mind your fuel, and bring her home to the Ember runway as the sun goes down.

This is v3 — a ground-up rebuild for round 3. v2 placed 4755th of 13681 in round 2 (top 34.8%, up from v1's top 45.6%). What changed since v2: a decisive cover composition (plane, sun, volcano, lit town, runway and the next ring in one frame, with a bright HUD that reads at thumbnail size); a cleaner sea (no more z-fight speckle); passed rings hidden so the sky stays clean; a storm mission that actually shows the storm wall, rain and a gale warning; bigger lit town windows and a visible lighthouse beam; and a rewritten autopilot (exact wind-crab, aim-through ring chasing, threshold-anchored 4° glideslope with flare, carved approach corridors) that wins all five missions headlessly.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and visit http://localhost:8080). No network, no build step — every file the game loads lives under `game/`.

| Control | Action |
| --- | --- |
| ↑ / W | Climb |
| ↓ / S | Dive |
| ← → / Q E | Bank and turn |
| Shift / Ctrl | Throttle up / down |
| Mouse drag | Steer like a yoke |
| Mouse wheel | Trim throttle |
| A | Autopilot assist |
| G | Toggle landing gear |
| P | Pause · R restart · M mission list · 1–5 select mission |

Landings count only on the objective runway, with the gear down, gentle descent (under 4.5 m/s) and a lined-up heading. A greased touchdown (under 1.6 m/s) pays a bonus.

## Missions

1. **Volcano Intercept** — thread 12 intercept rings around the smoking volcano, then land on Ember Strip.
2. **Island Hop** — fly the mail to Paloma Strip, touch down, race home. Two landings, one tank.
3. **Ember Survey** — photograph four landmarks from the survey band (volcano rim, harbour town, lighthouse point, Paloma peak), then land.
4. **Storm Ridge Run** — nine rings along the ridge in a 14 m/s gale, rain on the windscreen, lightning on the northern wall. Seven-minute clock.
5. **Night Mail** — six lit rings over dark water, then one careful landing on a lit runway in the dark.

## Autopilot (headless, 5/5 won)

Verified with `node autopilot-test.mjs` in this repo's work directory: Volcano Intercept 1685 (12/12 rings, 180 s), Island Hop 792 (Paloma + Ember, 96 s), Ember Survey 1084 (4/4 photos, 175 s), Storm Ridge Run 1387 (9/9 rings, 154 s), Night Mail 1094 (6/6 rings, 77 s). Every landing greased (touchdown −0.8 to −1.2 m/s).

## Tech notes

- Three.js is vendored under `game/vendor/` — the game makes no network requests at all.
- Screenshots in `screenshots/` are real renders of this build (1280×720), staged with `?shot=cover|ring|landing|night&seed=7`.
- `main.ts` (Node 22, stdlib only) copies `game/` + `screenshots/` into the make.fun output directory and writes `dossier.json`.

Built from scratch for this bounty; the flight model, missions, world and HUD are original code written in-session.
