// rules.js — the rulebook of the sport, kept apart from physics and flow:
// what counts in the house, the five-rock free-guard rule, hog and back
// lines, who holds the hammer next end, the measure/biter call for
// stones too close to separate by eye, and what a shot gets called.

import { SHEET, MATCH } from './config.js';

export function distToButton(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y);
}

// A stone counts if any part of it touches the house.
export function inHouse(stone) {
  return !stone.out && distToButton(stone) <= SHEET.houseR + SHEET.stoneR;
}

// In the free guard zone: between far hog line and tee line, outside house.
export function inFreeGuardZone(stone) {
  return !stone.out && stone.x > SHEET.farHogX && stone.x < SHEET.teeX && !inHouse(stone);
}

export function liveStones(stones) { return stones.filter((s) => !s.out); }

// Score an end: the team owning the closest stone counts one for every
// stone nearer the button than the opponent's best. Blank end = 0-0.
export function scoreEnd(stones) {
  const counting = liveStones(stones).filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (counting.length === 0) return { team: -1, points: 0, counting: [] };
  const winner = counting[0].team;
  let points = 0;
  for (const s of counting) {
    if (s.team !== winner) break;
    points++;
  }
  return { team: winner, points, counting: counting.slice(0, points) };
}

// Who is sitting shot rock right now, and by how much? Drives the HUD chip.
export function shotRock(stones) {
  const counting = liveStones(stones).filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (counting.length === 0) return null;
  const best = counting[0];
  const rival = counting.find((s) => s.team !== best.team);
  return {
    team: best.team,
    stone: best,
    margin: rival ? distToButton(rival) - distToButton(best) : Infinity,
    count: scoreEnd(stones).points,
  };
}

// After a delivery comes to rest, tidy the sheet by the book:
//  - a stone fully past the back line is removed;
//  - a delivered stone that never crossed the far hog line (and touched
//    nothing in play) is hogged out;
//  - five-rock rule: while the first five stones of the end are being
//    thrown, an opponent guard in the free guard zone may not be removed.
//    If it was, the guard is restored and the delivered stone is burned.
// `before` is a snapshot [{stone,x,y,out}] from before the delivery.
// Returns a list of human-readable rulings for the commentary line.
export function applyRules(stones, delivered, stonesThrown, before, touchedInPlay) {
  const rulings = [];
  for (const s of stones) {
    if (!s.out && s.x - SHEET.stoneR > SHEET.backX) {
      s.out = true; s.moving = false;
      rulings.push('through the house and out the back');
    }
  }
  if (!delivered.out && !touchedInPlay && delivered.x + SHEET.stoneR < SHEET.farHogX) {
    delivered.out = true; delivered.moving = false;
    rulings.push('hogged — never crossed the far hog line');
  }
  if (stonesThrown <= MATCH.freeGuardStones) {
    for (const snap of before) {
      const s = snap.stone;
      if (s === delivered || s.team === delivered.team || snap.out) continue;
      const wasGuard = snap.x > SHEET.farHogX && snap.x < SHEET.teeX &&
        Math.hypot(snap.x - SHEET.teeX, snap.y) > SHEET.houseR + SHEET.stoneR;
      const removed = s.out || s.x - SHEET.stoneR > SHEET.backX || Math.abs(s.y) > SHEET.halfWidth;
      if (wasGuard && removed) {
        s.x = snap.x; s.y = snap.y; s.vx = 0; s.vy = 0; s.out = false; s.moving = false;
        delivered.out = true; delivered.moving = false;
        rulings.push('five-rock rule: the guard is restored, delivered stone burned');
      }
    }
  }
  return rulings;
}

// The measure: when the two best stones belong to opposite teams and
// sit within a hand-span of each other, the officials come out with
// the measuring stick. A stone touching the button ring is a "biter".
// Returns null when the house is empty or one team owns it outright
// by a clear margin; otherwise the call the broadcast inset shows.
export function measureCall(stones) {
  const counting = liveStones(stones).filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (counting.length === 0) return null;
  const best = counting[0];
  const rival = counting.find((s) => s.team !== best.team);
  const biter = distToButton(best) <= SHEET.buttonR + SHEET.stoneR;
  if (!rival) {
    return { team: best.team, marginCm: null, biter, close: false,
      text: biter ? 'BITER — touching the button!' : 'no measure needed' };
  }
  const marginCm = Math.round((distToButton(rival) - distToButton(best)) * 100);
  const close = marginCm <= 15;
  return {
    team: best.team, marginCm, biter, close,
    text: close ? `MEASURE: closer by ${marginCm} cm`
      : biter ? 'BITER — touching the button!'
      : `closer by ${marginCm} cm`,
  };
}

// Hammer for the next end: the team that did not score throws last. A blank
// end keeps the hammer where it is — that is the whole point of blanking.
export function nextHammer(hammer, scoredTeam) {
  if (scoredTeam === -1) return hammer;
  return 1 - scoredTeam;
}

// Name the shot for the commentary ticker, from what actually happened.
export function callShot({ team, before, after, delivered, impacts }) {
  const beforeScore = scoreEnd(before.map((b) => ({ ...b.stone, x: b.x, y: b.y, out: b.out })));
  const afterScore = scoreEnd(after);
  const oppRemoved = before.filter((b) => b.stone.team !== team && !b.out && b.stone.out).length;
  const ownRemoved = before.filter((b) => b.stone.team === team && !b.out && b.stone.out).length;
  if (delivered.out && impacts === 0) return 'burned stone';
  if (oppRemoved >= 2) return 'DOUBLE TAKEOUT!';
  if (oppRemoved === 1 && inHouse(delivered)) return 'hit and stay';
  if (oppRemoved === 1) return 'takeout';
  if (ownRemoved >= 1 && oppRemoved === 0) return 'raised their own out — ouch';
  if (inFreeGuardZone(delivered)) return 'guard up';
  if (inHouse(delivered)) {
    const d = distToButton(delivered);
    if (d < SHEET.buttonR + SHEET.stoneR) return 'right on the button — buried treasure!';
    if (delivered.x > SHEET.teeX && d < 1.1) return 'draws behind the tee, hard to remove';
    if (afterScore.team === team && beforeScore.team !== team) return 'draws in for shot rock';
    return 'draw into the house';
  }
  if (impacts > 0) return 'wicked off — no good';
  return 'through the house';
}
