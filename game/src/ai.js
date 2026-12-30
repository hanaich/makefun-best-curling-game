// ai.js — the rival skip. It does not follow a script: for every delivery
// it builds a menu of candidate shots a real skip would call (draws to
// spots in the house, guards, freezes, takeouts on every opposing stone,
// raises), simulates each one on the real physics of the sheet being
// played, grades the position it leaves behind, and calls the best. Which
// rival from the club.js ladder is sitting in the chair shapes the call:
// taste biases (the guard-lover, the peeler, the freezer), execution
// error, and how eagerly its brushes go down.

import { SHEET, WEIGHT } from './config.js';
import { simulateShot, emptyIceRest, CLUB_ICE } from './physics.js';
import { scoreEnd, inHouse, inFreeGuardZone, distToButton, liveStones } from './rules.js';

// Grade a resting position from `team`'s chair. Points on the board matter
// most; shot rock, buried stones behind guards, and stones the opponent
// cannot easily remove matter next; loose stones in the open are a liability
// because they are takeout targets. Hammer context scales the appetite:
// with hammer you hunt twos, without it you hunt steals and blanks.
export function evaluatePosition(stones, team, ctx) {
  const opp = 1 - team;
  const score = scoreEnd(stones);
  let value = 0;
  if (score.team === team) value += score.points * 1.0;
  if (score.team === opp) value -= score.points * 1.05;
  const live = liveStones(stones);
  for (const s of live) {
    const sign = s.team === team ? 1 : -1;
    const d = distToButton(s);
    if (inHouse(s)) {
      value += sign * Math.max(0, 0.55 - d * 0.22);        // closeness is power
      if (s.x > SHEET.teeX) value += sign * 0.16;          // behind the tee: buried
      const guard = live.some((g) => g.team === s.team && inFreeGuardZone(g) &&
        Math.abs(g.y - s.y) < 0.55 && g.x < s.x);
      if (guard) value += sign * 0.22;                     // covered stone
    } else if (inFreeGuardZone(s)) {
      value += sign * (Math.abs(s.y) < 0.7 ? 0.3 : 0.17); // centre guards rule
    }
  }
  // End-game shape: last stones of the end are worth more than the first.
  const late = ctx.stonesLeft <= 2 ? 1.35 : 1;
  value *= late;
  if (ctx.hasHammer && score.team === team && score.points === 1 && ctx.stonesLeft <= 1) {
    value -= 0.35; // taking one with hammer late is a small failure
  }
  if (!ctx.hasHammer && score.team === -1 && ctx.stonesLeft <= 1) value += 0.2;
  return value;
}

// Solve an aim angle so a stone of `weight` and `turn` finishes near
// (targetX, targetY) on empty ice. Two Newton-ish nudges on the simulator.
function aimAt(targetX, targetY, weight, turn, ice) {
  let angle = Math.atan2(targetY, targetX - SHEET.hackX);
  for (let i = 0; i < 3; i++) {
    const { shot } = simulateShot([], 0, angle, weight, turn, 0, ice);
    const errY = targetY - shot.y;
    if (Math.abs(errY) < 0.02) break;
    angle += errY / Math.max(shot.x, 6);
  }
  return angle;
}

function weightForX(targetX, turn, ice) {
  // Binary-search the release speed whose empty-ice rest is targetX, on
  // this sheet: heavy frost needs a firmer throw for the same spot.
  let lo = WEIGHT.min, hi = WEIGHT.max;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (emptyIceRest(mid, turn, ice).x < targetX) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// The skip's menu. Each candidate is { kind, angle, weight, turn, label }.
export function candidateShots(stones, team, ctx, ice = CLUB_ICE) {
  const opp = 1 - team;
  const live = liveStones(stones);
  const menu = [];
  const add = (kind, label, targetX, targetY, weightMul = 1) => {
    for (const turn of [1, -1]) {
      const weight = Math.min(WEIGHT.max, weightForX(targetX, turn, ice) * weightMul);
      menu.push({ kind, label, turn, weight, angle: aimAt(targetX, targetY, weight, turn, ice) });
    }
  };
  // Draws: button, top four, back of the house, and the wings.
  add('draw', 'draw to the button', SHEET.teeX, 0);
  add('draw', 'draw top four', SHEET.teeX - 0.85, 0.25);
  add('draw', 'draw behind the tee', SHEET.teeX + 0.8, -0.2);
  add('draw', 'draw to the wing', SHEET.teeX - 0.4, 1.25);
  add('draw', 'draw to the wing', SHEET.teeX - 0.4, -1.25);
  // Guards: centre and corner, the architecture of an end.
  add('guard', 'centre guard', SHEET.teeX - 3.1, 0);
  add('guard', 'corner guard', SHEET.teeX - 3.3, 1.15);
  add('guard', 'corner guard', SHEET.teeX - 3.3, -1.15);
  add('guard', 'tight guard', SHEET.teeX - 2.45, 0.1);
  // Freezes onto opposing shot rock, and takeouts on everything they own.
  for (const s of live.filter((t) => t.team === opp)) {
    if (inHouse(s)) {
      add('freeze', 'freeze on shot rock', s.x - SHEET.stoneR * 2 + 0.03, s.y, 1.0);
      for (const turn of [1, -1]) {
        for (const w of [WEIGHT.takeout, WEIGHT.takeout + 1.1, WEIGHT.draw + 1.2]) {
          menu.push({
            kind: 'takeout', label: 'takeout', turn, weight: w,
            angle: aimAt(s.x, s.y, w, turn, ice),
          });
        }
      }
    } else if (inFreeGuardZone(s) && ctx.stonesThrown > 5) {
      for (const turn of [1, -1]) {
        menu.push({
          kind: 'peel', label: 'peel the guard', turn, weight: WEIGHT.takeout + 0.6,
          angle: aimAt(s.x, s.y, WEIGHT.takeout + 0.6, turn, ice),
        });
      }
    }
  }
  // Raises: bump our own guard into the house.
  for (const s of live.filter((t) => t.team === team && inFreeGuardZone(t))) {
    for (const turn of [1, -1]) {
      const w = WEIGHT.draw + 0.7;
      menu.push({ kind: 'raise', label: 'raise the guard', turn, weight: w, angle: aimAt(s.x, s.y, w, turn, ice) });
    }
  }
  return menu;
}

function gauss(rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Call the shot: simulate the menu on this sheet, keep the best few, then
// execute with the rival's execution error. The rival's taste (club.js)
// tilts close decisions toward its personality — Tomas guards, Rudy peels,
// June freezes — without ever overriding a clearly better position.
// Also decides a sweep plan from how eager this rival's brushes are.
export function chooseShot(stones, team, ctx, difficulty, rng = Math.random, rival = null, ice = CLUB_ICE) {
  const menu = candidateShots(stones, team, ctx, ice);
  const graded = [];
  for (const cand of menu) {
    const { stones: after } = simulateShot(stones, team, cand.angle, cand.weight, cand.turn, 0, ice);
    let value = evaluatePosition(after, team, ctx);
    // Small taste bonuses so the skip plays like a skip, not a calculator:
    // guards early with hammer, aggression when chasing a steal.
    if (cand.kind === 'guard' && ctx.stonesThrown <= 4 && ctx.hasHammer) value += 0.12;
    if (cand.kind === 'takeout' && !ctx.hasHammer && ctx.stonesLeft <= 3) value += 0.08;
    if (cand.kind === 'draw' && ctx.stonesLeft === 1 && ctx.hasHammer) value += 0.05;
    if (cand.kind === 'freeze' && ctx.stonesLeft <= 2) value += 0.06; // late freeze, hard to answer
    // Personality, scaled to matter: a guard-lover really does guard
    // where a peeler reaches for heavy weight, in the same position.
    if (rival && rival.taste[cand.kind]) value += rival.taste[cand.kind] * 2.2;
    graded.push({ ...cand, value });
  }
  graded.sort((a, b) => b.value - a.value);
  // Club skips sometimes call the second-best idea. World skips do not.
  const poolSize = rival ? rival.pool
    : difficulty.id === 'club' ? 5 : difficulty.id === 'provincial' ? 2 : 1;
  const pool = graded.slice(0, poolSize);
  const pick = pool[Math.floor(rng() * pool.length)] || graded[0];
  const aimSigma = rival ? rival.aimSigma : difficulty.aimSigma;
  const weightSigma = rival ? rival.weightSigma : difficulty.weightSigma;
  const softShot = pick.kind === 'draw' || pick.kind === 'guard' || pick.kind === 'freeze';
  return {
    kind: pick.kind,
    label: pick.label,
    turn: pick.turn,
    angle: pick.angle + gauss(rng) * aimSigma,
    weight: Math.max(WEIGHT.min, Math.min(WEIGHT.max, pick.weight + gauss(rng) * weightSigma)),
    // Eager sweepers brush even firm draws; lazy ones only guard weight.
    sweep: softShot || (rival !== null && rival.sweep >= 0.85 && pick.kind === 'raise'),
    sweepEagerness: rival ? rival.sweep : 0.6,
  };
}
