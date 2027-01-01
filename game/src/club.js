// club.js — the clubhouse roster: ten rival skips who each call a different
// game, six ice sheets that each slide and curl differently, twelve brush
// drills with preset positions and real scoring, and the eighteen shot
// calls a skip can make. Pure data plus drill scoring, so the menu, the
// codex screen, the AI and the unit tests all read the same roster.

import { SHEET } from './config.js';

// ---- Rival skips -------------------------------------------------------
// Each rival is a personality the AI actually plays: `taste` biases the
// value of each shot kind when the skip grades its candidate menu,
// `sweep` is how eagerly its brushes go down, and aim/weight sigma plus
// `pool` (how many of the best ideas it might pick between) set its grade.
// Ladder order: friendly club night at the top, the champion at the bottom.
export const RIVAL_SKIPS = [
  { name: 'Pippa Lark', club: 'Larkspur CC', grade: 'CLUB', style: 'all heart, loose weight',
    taste: { draw: 0.10, guard: 0.05, freeze: 0, takeout: -0.06, peel: -0.08, raise: 0.04 },
    sweep: 0.5, aimSigma: 0.017, weightSigma: 0.36, pool: 5 },
  { name: 'Old Tomas Beck', club: 'Beck & Sons', grade: 'CLUB', style: 'guards everything, twice',
    taste: { draw: 0.02, guard: 0.22, freeze: 0.04, takeout: -0.14, peel: -0.16, raise: 0.08 },
    sweep: 0.35, aimSigma: 0.014, weightSigma: 0.30, pool: 4 },
  { name: 'Rudy Kettner', club: 'Kettner Iron', grade: 'CLUB', style: 'throws peel weight at problems',
    taste: { draw: -0.08, guard: -0.10, freeze: -0.06, takeout: 0.20, peel: 0.22, raise: -0.04 },
    sweep: 0.25, aimSigma: 0.015, weightSigma: 0.33, pool: 4 },
  { name: 'June Castellan', club: 'Castellan Ladies', grade: 'PROVINCIAL', style: 'draws to the lid, freezes cold',
    taste: { draw: 0.16, guard: 0.06, freeze: 0.16, takeout: -0.04, peel: -0.06, raise: 0.02 },
    sweep: 0.8, aimSigma: 0.009, weightSigma: 0.20, pool: 3 },
  { name: 'Marco Venn', club: 'Venn Athletic', grade: 'PROVINCIAL', style: 'hit-and-roll artist',
    taste: { draw: 0.0, guard: -0.02, freeze: -0.02, takeout: 0.14, peel: 0.06, raise: 0.10 },
    sweep: 0.55, aimSigma: 0.0085, weightSigma: 0.19, pool: 3 },
  { name: 'Sister Agnes Hale', club: 'Hale Abbey', grade: 'PROVINCIAL', style: 'patient; blanks ends on purpose',
    taste: { draw: 0.04, guard: 0.14, freeze: 0.08, takeout: 0.02, peel: -0.02, raise: 0.0 },
    sweep: 0.65, aimSigma: 0.008, weightSigma: 0.17, pool: 2 },
  { name: 'Dario Fenn', club: 'Fenn Quarry', grade: 'PROVINCIAL', style: 'corner-guard architect',
    taste: { draw: 0.06, guard: 0.18, freeze: 0.02, takeout: -0.02, peel: 0.04, raise: 0.12 },
    sweep: 0.6, aimSigma: 0.0075, weightSigma: 0.18, pool: 2 },
  { name: 'Ingrid Solberg', club: 'Solberg Fjord', grade: 'WORLD', style: 'reads curl like weather',
    taste: { draw: 0.12, guard: 0.08, freeze: 0.12, takeout: 0.06, peel: 0.02, raise: 0.06 },
    sweep: 0.9, aimSigma: 0.005, weightSigma: 0.12, pool: 1 },
  { name: 'Cassian Rook', club: 'Rook & Raven', grade: 'WORLD', style: 'steals ends, then steals the next',
    taste: { draw: 0.08, guard: 0.12, freeze: 0.14, takeout: 0.10, peel: 0.08, raise: 0.04 },
    sweep: 0.85, aimSigma: 0.0046, weightSigma: 0.11, pool: 1 },
  { name: 'Marta Vane', club: 'Glacier CC', grade: 'WORLD', style: 'the champion. No weak call.',
    taste: { draw: 0.10, guard: 0.10, freeze: 0.10, takeout: 0.12, peel: 0.10, raise: 0.08 },
    sweep: 1.0, aimSigma: 0.004, weightSigma: 0.10, pool: 1 },
];

// ---- Ice sheets --------------------------------------------------------
// frictionMul scales the drag, curlMul scales how hard the stone bends,
// sweepMul scales how much the brushes can stretch a slide. The same
// delivery genuinely finishes in a different place on every sheet.
export const ICE_SHEETS = [
  { name: 'Club Night Ice', frictionMul: 1.0, curlMul: 1.0, sweepMul: 1.0,
    tint: 'rgba(120,180,230,0.05)', blurb: 'honest home ice, the way the club keeps it' },
  { name: 'Fast Pebble', frictionMul: 0.88, curlMul: 1.12, sweepMul: 0.8,
    tint: 'rgba(150,220,255,0.10)', blurb: 'fresh pebble: quick, and it bends late' },
  { name: 'Heavy Frost', frictionMul: 1.16, curlMul: 0.78, sweepMul: 1.25,
    tint: 'rgba(235,242,250,0.16)', blurb: 'slow frost — throw firm, sweepers earn it' },
  { name: 'Straight as a Ruler', frictionMul: 0.96, curlMul: 0.55, sweepMul: 0.9,
    tint: 'rgba(170,200,225,0.08)', blurb: 'barely curls; aim at what you want' },
  { name: 'Banana Peel', frictionMul: 1.04, curlMul: 1.55, sweepMul: 1.1,
    tint: 'rgba(255,230,160,0.10)', blurb: 'wild curl — start it wide or watch it leave' },
  { name: 'Championship Sheet', frictionMul: 0.92, curlMul: 1.25, sweepMul: 1.15,
    tint: 'rgba(190,225,255,0.12)', blurb: 'arena ice: fast, keen, unforgiving' },
];

// ---- Shot calls --------------------------------------------------------
// The eighteen calls in a skip's vocabulary. The AI's menu, the commentary
// and the codex all name shots from this list.
export const SHOT_CALLS = [
  ['Draw to the button', 'slide it onto the lid and sit shot'],
  ['Top-four draw', 'rest in the front of the four-foot'],
  ['Draw behind the tee', 'bury it where takeouts cannot reach'],
  ['Wing draw', 'count from the side of the house'],
  ['Centre guard', 'block the front door, protect the counters'],
  ['Corner guard', 'guard the wing, build a two'],
  ['Tight guard', 'snug in front of the house'],
  ['Freeze', 'stop touching their shot rock'],
  ['Takeout', 'remove their stone, any weight that does it'],
  ['Hit and stay', 'remove theirs, keep yours counting'],
  ['Hit and roll', 'remove theirs, roll behind cover'],
  ['Peel', 'heavy weight: guard and shooter both leave'],
  ['Raise', 'bump your own guard into the house'],
  ['Double takeout', 'one delivery, two of theirs gone'],
  ['Wick', 'glance off a stone into position'],
  ['Chip', 'soft nudge that moves a stone a hand-span'],
  ['Blank the end', 'clear the house, keep the hammer'],
  ['Steal', 'score without the hammer'],
];

// ---- Brush drills ------------------------------------------------------
// Twelve preset positions, one delivery each, scored 0–100 with stars.
// `setup` stones are [team, x, y]; team 0 is yours, team 1 is the target
// colour. `aim` is the suggested starting line/weight/turn — the player
// still has to throw it. `goal.kind` picks the scoring rule in scoreDrill.
export const DRILLS = [
  { name: 'Button Draw', brief: 'Empty house. Draw it onto the button.',
    setup: [], aim: { angle: -0.055, weight: 6.4, turn: 1 },
    goal: { kind: 'restNear', x: SHEET.teeX, y: 0, full: 0.45, zero: 2.6 } },
  { name: 'Top-Four Touch', brief: 'Rest in the front half of the four-foot.',
    setup: [], aim: { angle: -0.035, weight: 6.2, turn: 1 },
    goal: { kind: 'restNear', x: SHEET.teeX - 0.45, y: 0, full: 0.4, zero: 2.2 } },
  { name: 'Behind the Tee', brief: 'Bury one behind the tee line, in the house.',
    setup: [], aim: { angle: -0.05, weight: 6.55, turn: 1 },
    goal: { kind: 'restNear', x: SHEET.teeX + 0.85, y: 0, full: 0.45, zero: 2.4 } },
  { name: 'Centre Guard', brief: 'Park a guard on the centre line, front of the house.',
    setup: [], aim: { angle: -0.045, weight: 5.85, turn: 1 },
    goal: { kind: 'restNear', x: SHEET.teeX - 3.1, y: 0, full: 0.5, zero: 2.4 } },
  { name: 'Corner Guard', brief: 'Guard the left wing — top side, out of the middle.',
    setup: [], aim: { angle: 0.02, weight: 5.9, turn: 1 },
    goal: { kind: 'restNear', x: SHEET.teeX - 3.3, y: 1.25, full: 0.5, zero: 2.4 } },
  { name: 'Freeze the Shot', brief: 'Their stone sits shot. Freeze onto its nose.',
    setup: [[1, SHEET.teeX - 0.1, 0.15]], aim: { angle: -0.055, weight: 6.25, turn: 1 },
    goal: { kind: 'freeze', full: 0.68, zero: 2.2 } },
  { name: 'Peel the Guard', brief: 'Their centre guard has to go. Peel it clean.',
    setup: [[1, SHEET.teeX - 3.1, 0]], aim: { angle: -0.02, weight: 9.8, turn: 1 },
    goal: { kind: 'remove', targets: 1 } },
  { name: 'Hit and Stay', brief: 'Take out their counter and stay in the house.',
    setup: [[1, SHEET.teeX - 0.3, 0.2]], aim: { angle: -0.01, weight: 7.2, turn: 1 },
    goal: { kind: 'removeStay', targets: 1 } },
  { name: 'Double Trouble', brief: 'Two of theirs in a line. One stone, both gone.',
    setup: [[1, SHEET.teeX - 0.55, 0.1], [1, SHEET.teeX + 0.75, 0.28]],
    aim: { angle: -0.018, weight: 8.0, turn: 1 },
    goal: { kind: 'remove', targets: 2 } },
  { name: 'Raise Your Guard', brief: 'Your guard is short. Raise it into the house.',
    setup: [[0, SHEET.teeX - 2.7, 0.1]], aim: { angle: -0.033, weight: 6.1, turn: 1 },
    goal: { kind: 'raise' } },
  { name: 'Wick and Roll', brief: 'Glance off their wing stone and roll to the button.',
    setup: [[1, SHEET.teeX - 0.5, 1.15]], aim: { angle: -0.052, weight: 6.5, turn: 1 },
    goal: { kind: 'wick' } },
  { name: 'Last Rock Steal', brief: 'They lie one behind a guard. Steal the end.',
    setup: [[1, SHEET.teeX - 3.0, 0.05], [1, SHEET.teeX + 0.35, -0.1], [0, SHEET.teeX + 1.1, 0.75]],
    aim: { angle: -0.009, weight: 7.12, turn: 1 },
    goal: { kind: 'steal' } },
];

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function clamp01(v) { return Math.max(0, Math.min(1, v)); }

// Grade a finished drill delivery. `before` is the setup snapshot
// [{team,x,y,out}] taken before the throw, `stones` the resting sheet,
// `delivered` the thrown stone. Returns { points 0..100, stars 0..3,
// verdict } — the same code the game shows and the tests check.
export function scoreDrill(drill, before, stones, delivered) {
  const goal = drill.goal;
  const live = stones.filter((s) => !s.out);
  const oppBefore = before.filter((b) => b.team === 1 && !b.out).length;
  const oppNow = live.filter((s) => s.team === 1).length;
  const removed = Math.max(0, oppBefore - oppNow);
  const inHouse = (s) => !s.out && dist(s, { x: SHEET.teeX, y: 0 }) <= SHEET.houseR + SHEET.stoneR;
  let frac = 0;
  let verdict = '';
  if (goal.kind === 'restNear') {
    if (delivered.out) { verdict = 'through the house — no good'; }
    else {
      const d = dist(delivered, goal);
      frac = clamp01(1 - Math.max(0, d - goal.full) / (goal.zero - goal.full));
      verdict = d <= goal.full ? 'right on the spot!' : `${d.toFixed(2)} m from the spot`;
    }
  } else if (goal.kind === 'freeze') {
    const target = live.find((s) => s.team === 1);
    if (!target) { frac = 0.35; verdict = 'you moved it — a freeze should not'; }
    else if (delivered.out) { verdict = 'sailed past the freeze'; }
    else {
      const d = dist(delivered, target);
      frac = clamp01(1 - Math.max(0, d - goal.full) / (goal.zero - goal.full));
      if (inHouse(delivered)) frac = Math.min(1, frac + 0.1);
      verdict = d <= goal.full + 0.1 ? 'frozen tight — beautiful' : `${(d - SHEET.stoneR * 2).toFixed(2)} m of daylight`;
    }
  } else if (goal.kind === 'remove') {
    frac = clamp01(removed / goal.targets);
    if (removed === goal.targets && delivered.out) frac = 1;
    verdict = removed >= goal.targets ? 'cleaned out!' : removed === 1 ? 'one of them survives' : 'both still standing';
  } else if (goal.kind === 'removeStay') {
    frac = removed >= 1 ? (inHouse(delivered) ? 1 : 0.65) : 0;
    verdict = frac === 1 ? 'hit and stay — textbook' : frac > 0 ? 'removed it, but rolled out' : 'their counter still counts';
  } else if (goal.kind === 'raise') {
    const raised = live.filter((s) => s.team === 0 && s !== delivered && inHouse(s));
    frac = raised.length ? 1 : inHouse(delivered) ? 0.45 : 0;
    verdict = raised.length ? 'guard raised into the house!' : frac > 0 ? 'yours counts, the guard stayed short' : 'the guard never moved in';
  } else if (goal.kind === 'wick') {
    if (delivered.out) { verdict = 'wicked away into the boards'; }
    else {
      const d = dist(delivered, { x: SHEET.teeX, y: 0 });
      frac = clamp01(1 - Math.max(0, d - 0.5) / 2.1);
      verdict = d <= 0.6 ? 'wicked in for shot rock!' : `rolled to ${d.toFixed(2)} m from the button`;
    }
  } else if (goal.kind === 'steal') {
    const counting = live.filter(inHouse)
      .sort((a, b) => dist(a, { x: SHEET.teeX, y: 0 }) - dist(b, { x: SHEET.teeX, y: 0 }));
    if (counting.length && counting[0].team === 0) {
      frac = dist(counting[0], { x: SHEET.teeX, y: 0 }) <= 0.55 ? 1 : 0.8;
      verdict = 'stolen! The club room is on its feet';
    } else {
      frac = inHouse(delivered) ? 0.3 : 0;
      verdict = 'they keep the point — draw it closer';
    }
  }
  const points = Math.round(frac * 100);
  const stars = points >= 90 ? 3 : points >= 65 ? 2 : points >= 35 ? 1 : 0;
  return { points, stars, verdict };
}

// One line of flavour for the menu/codex: the whole club in a sentence.
export function clubSummary() {
  return `${RIVAL_SKIPS.length} rival skips · ${ICE_SHEETS.length} ice sheets · ` +
    `${DRILLS.length} brush drills · ${SHOT_CALLS.length} shot calls · ` +
    `championship bracket · 2-player local`;
}
