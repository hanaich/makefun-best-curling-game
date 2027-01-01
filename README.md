# The Last Rock — a curling club championship

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/hanaich/makefun-best-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/hanaich/makefun-best-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

You skip **Ember CC** through a whole club: **10 rival skips** on a ladder
from Pippa Lark to the champion Marta Vane, **6 ice sheets** that each slide
and curl differently, **12 brush drills** with preset positions scored out
of 100, **18 named shot calls**, a **championship bracket** (quarterfinal,
semifinal, final) with a trophy and career record, a broadcast **house
cam** with the measure call, and **2-player local** on one mouse. Every
rival reads the ice and simulates every candidate shot — draws, guards,
freezes, takeouts, raises — on the real stone physics of the sheet being
played before calling it, and each calls a different game: Old Tomas Beck
guards everything, Rudy Kettner peels, June Castellan freezes, Marta Vane
has no weak call. Eight stones a side per end, hammer throws last, guards
are protected under the five-rock rule, and a blank end keeps the hammer.
Four, six or eight ends, extra end if you finish tied.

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
- **Rival ladder** — pick your skip on the menu (or click one in the
  clubhouse, C). Personality is real: shot taste, execution error, how many
  ideas they weigh, and how eagerly their brushes go down all differ.
- **Ice sheets** — Club Night, Fast Pebble, Heavy Frost, Straight as a
  Ruler, Banana Peel, Championship. Friction, curl and sweep effect change
  per sheet, so the same delivery finishes somewhere else on each one; the
  predicted line, the AI and the drills all play the sheet you picked.
- **Brush drills (B)** — Button Draw, Freeze the Shot, Peel the Guard,
  Double Trouble, Raise Your Guard, Wick and Roll, Last Rock Steal and
  five more preset positions, one stone each, scored /100 with stars and a
  best score kept per drill.
- **2-player local** — toggle on the menu; Ember and Glacier alternate
  stones from the same mouse, hammer and all.
- **Championship bracket** — ★ run from the menu or clubhouse: quarterfinal
  vs Ingrid Solberg on Fast Pebble, semifinal vs Cassian Rook on Banana
  Peel, final vs Marta Vane on the Championship Sheet. Win and advance,
  lose and the run ends; win the final and lift the trophy. The clubhouse
  bracket board tracks each round, and the career wall keeps titles,
  finals, win/loss and which of the ten skips you have beaten.
- **House cam + measure (V)** — a broadcast inset magnifies the house
  live while you aim and sweep, with the lying count and the officials'
  measure in centimetres (or a biter call) under it. Ice spray flies off
  the brushes, granite chips off collisions, under arena spotlights.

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
| `game/src/ai.js` | the rival skip: candidate menu, position evaluation, personality, execution error |
| `game/src/club.js` | clubhouse roster: 10 rival skips, 6 ice sheets, 12 brush drills + scoring, 18 shot calls |
| `game/src/championship.js` | championship bracket rounds, advancement, career ledger |
| `game/src/render.js` | sheet, house, stones, brush trail, house-cam inset, scoreboard, menu, clubhouse bracket, drills, trophy |
| `game/src/input.js` | keyboard + mouse intents, weight language |
| `game/src/audio.js` | WebAudio synthesis: rumble, clack, swish, chimes |
| `game/src/shots.js` | staged screenshot scenes (`?shot=cover` etc.) |
| `game/src/main.js` | match flow and the state machine |
| `main.ts` / `serve.ts` | hand-in program / local static server |
| `vendor/makefun-game.ts` | the kit's dossier library, unchanged |

MIT licensed. Original clubs, art, sounds and code.
