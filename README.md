# The Last Rock — a curling club championship

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/hanaich/makefun-best-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/hanaich/makefun-best-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

You skip **Ember CC** against the **Glacier CC** skip, who reads the ice and
simulates every candidate shot — draws, guards, freezes, takeouts, raises —
on the real stone physics before calling it. Eight stones a side per end,
hammer throws last, guards are protected under the five-rock rule, and a
blank end keeps the hammer. Four, six or eight ends, three grades of skip,
extra end if you finish tied.

## How it plays

- **Aim** — mouse places the skip's broom; Q/E nudge. The dotted line shows
  the curl your stone will take, ghost stone and all.
- **Weight** — W/S or the wheel, on a meter labelled in the sport's own
  words: guard weight, draw weight, takeout weight, peel.
- **Handle turn** — A/D. The stone curls that way, biting harder as it slows.
- **Deliver & sweep** — SPACE delivers; hold SPACE/mouse to sweep. The
  brushes visibly stretch the slide and straighten the line, leaving a
  polished brush trail on the pebbled ice.
- **Feel** — granite clacks, ice rumble, brush swish and score chimes are
  synthesised live with WebAudio. F fast-forwards, R replays your last shot,
  H is the rulebook, P pauses, M mutes.

Takeouts and draws are both worth playing: guards protect buried counters,
the hammer hunts twos, and without it you are hunting steals and blanks.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # then open http://localhost:8080
```

Hand-in (copies `game/` + `screenshots/` to the output and writes the
dossier with the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout — one job per file

| File | Job |
|---|---|
| `game/src/config.js` | sheet geometry, physics constants, clubs, difficulty grades |
| `game/src/physics.js` | slide, curl, sweeping effect, stone collisions, shot simulation |
| `game/src/rules.js` | scoring, five-rock free-guard rule, hog/back lines, hammer, shot calls |
| `game/src/ai.js` | the Glacier skip: candidate menu, position evaluation, execution error |
| `game/src/render.js` | sheet, house, stones, brush trail, scoreboard, overlays |
| `game/src/input.js` | keyboard + mouse intents, weight language |
| `game/src/audio.js` | WebAudio synthesis: rumble, clack, swish, chimes |
| `game/src/shots.js` | staged screenshot scenes (`?shot=cover` etc.) |
| `game/src/main.js` | match flow and the state machine |
| `main.ts` / `serve.ts` | hand-in program / local static server |
| `vendor/makefun-game.ts` | the kit's dossier library, unchanged |

MIT licensed. Original clubs, art, sounds and code.
