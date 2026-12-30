// physics.js — the ice itself. Pure functions over plain stone objects, no
// rendering and no game state, so the same code drives the live slide, the
// player's predicted line, the AI skip's shot simulation and the unit tests.
//
// A stone: { team, x, y, vx, vy, turn, spin, moving, out, swept }
// turn is -1 / +1: which way the handle was rotated at release. Curl grows
// as the stone slows, the way real granite bites late in its slide.

import { SHEET, PHYSICS } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, turn: 1, spin: 0, moving: false, out: false, swept: 0, born: 0 };
}

export function speedOf(stone) { return Math.hypot(stone.vx, stone.vy); }

// Is this stone still in the play area and able to matter?
export function isLive(stone) { return !stone.out; }

export function launch(stone, angle, weight, turn) {
  stone.vx = Math.cos(angle) * weight;
  stone.vy = Math.sin(angle) * weight;
  stone.turn = turn;
  stone.spin = turn;
  stone.moving = true;
  stone.out = false;
  stone.swept = 0;
}

// The sheet under the stones: friction/curl/sweep multipliers from
// club.js ICE_SHEETS. Default is honest club ice.
export const CLUB_ICE = { frictionMul: 1, curlMul: 1, sweepMul: 1 };

// One integration step for every stone. `sweeping` is true while brushes are
// down in front of the delivered stone: drag drops (the slide stretches) and
// curl is suppressed (the line straightens) — visibly, while you watch.
// `ice` is the sheet being played: heavy frost drags, banana-peel ice bends.
// Returns impact events [{ a, b, force }] for sound and commentary.
export function stepStones(stones, dt, sweeping, delivered, ice = CLUB_ICE) {
  const impacts = [];
  for (const s of stones) {
    if (!s.moving || s.out) continue;
    const v = speedOf(s);
    if (v <= 0) { s.moving = false; continue; }
    const isDelivered = s === delivered;
    // Sweeping cuts drag by sweepMul of the sheet: frost rewards brushes,
    // fast pebble barely notices them.
    const sweepDrag = 1 - (1 - PHYSICS.sweepFrictionMul) * (ice.sweepMul ?? 1);
    const drag = PHYSICS.friction * (ice.frictionMul ?? 1) *
      (isDelivered && sweeping ? sweepDrag : 1);
    // Curl: lateral acceleration, gentle early, biting as speed falls off,
    // scaled by how keen this sheet is to bend a stone.
    const bite = Math.min(2.3, Math.max(0.45, 3.4 / Math.max(v, 0.6)));
    const curlMul = isDelivered && sweeping ? PHYSICS.sweepCurlMul : 1;
    const curl = s.turn * PHYSICS.curlAccel * (ice.curlMul ?? 1) * bite * curlMul;
    const px = -s.vy / v, py = s.vx / v; // left-hand perpendicular of travel
    s.vx += px * curl * dt;
    s.vy += py * curl * dt;
    const nv = Math.max(0, v - drag * dt);
    if (nv <= PHYSICS.stopSpeed && v < 0.35) {
      s.vx = 0; s.vy = 0; s.moving = false;
    } else {
      const k = nv / Math.max(speedOf(s), 1e-9);
      s.vx *= k; s.vy *= k;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.spin *= Math.max(0, 1 - PHYSICS.spinDecay * dt);
    if (isDelivered && sweeping) s.swept += dt;
    // Side lines and the back of the sheet swallow stones whole.
    if (Math.abs(s.y) > SHEET.halfWidth + SHEET.stoneR * 0.4 || s.x > SHEET.endX + 0.4) {
      s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
    }
  }
  // Stone-on-stone: equal masses, elastic along the line of centres, a
  // whisper of tangential throw so doubles and rolls feel like granite.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const min = SHEET.stoneR * 2;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const closing = rvx * nx + rvy * ny;
      if (closing >= 0) continue;
      const impulse = -(1 + PHYSICS.restitution) * closing / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // Tangential throw: the struck stone rolls a little off the line.
      const tx = -ny, ty = nx;
      const throwAmt = (rvx * tx + rvy * ty) * 0.06;
      b.vx += tx * throwAmt; b.vy += ty * throwAmt;
      a.moving = speedOf(a) > PHYSICS.stopSpeed;
      b.moving = speedOf(b) > PHYSICS.stopSpeed;
      b.turn = a.turn; // struck stones pick up the shooter's rotation
      impacts.push({ a, b, force: Math.abs(closing) });
    }
  }
  return impacts;
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

// Run a whole delivery to rest on a cloned sheet. This is the workhorse:
// the AI grades hundreds of candidate shots with it, and the player's dotted
// predicted line is its trace. `sweepPlan` may request sweeping for the
// first `sweepUntil` metres of travel, which is how the AI prices a sweep.
export function simulateShot(stones, team, angle, weight, turn, sweepUntil = 0, ice = CLUB_ICE) {
  const sim = cloneStones(stones.filter((s) => !s.out));
  const shot = makeStone(team, SHEET.hackX, 0);
  launch(shot, angle, weight, turn);
  sim.push(shot);
  const trace = [{ x: shot.x, y: shot.y }];
  const dt = 1 / 120;
  let guard = 0;
  while (anyMoving(sim) && guard++ < 120 * 16) {
    stepStones(sim, dt, shot.x < sweepUntil, shot, ice);
    if (guard % 6 === 0) trace.push({ x: shot.x, y: shot.y });
  }
  trace.push({ x: shot.x, y: shot.y });
  return { stones: sim, shot, trace };
}

// Where would a stone of this weight come to rest on empty ice, and how far
// does it curl getting there? Used for weight labels and AI aim solving.
export function emptyIceRest(weight, turn, ice = CLUB_ICE) {
  const { shot } = simulateShot([], 0, 0, weight, turn, 0, ice);
  return { x: shot.x, curl: shot.y };
}
