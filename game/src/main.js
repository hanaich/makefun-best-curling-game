// main.js — match flow and the state machine that ties the club together:
// menu, aiming, the slide (with sweeping), the Glacier skip's turn, end
// scoring with hammer rotation, extra ends, and the trophy. Physics, rules,
// AI, rendering, input and audio each live in their own file; this one only
// decides what happens next.

import { SHEET, TEAMS, WEIGHT, DIFFICULTIES, MATCH } from './config.js';
import { makeStone, launch, stepStones, anyMoving, simulateShot, speedOf } from './physics.js';
import { applyRules, scoreEnd, nextHammer, callShot, shotRock, inHouse } from './rules.js';
import { chooseShot } from './ai.js';
import { createRenderer, screenToWorld } from './render.js';
import { createInput, clampWeight } from './input.js';
import { initAudio, setSlideAudio, clack, scoreChime, releaseWhoosh, toggleMute, isMuted } from './audio.js';
import { applyShotScene } from './shots.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);

const game = {
  screen: 'menu', showHelp: false, paused: false, frozen: false,
  time: 0, stones: [], delivered: null, sweeping: false,
  end: 1, endsTotal: MATCH.defaultEnds, extraEnd: false, matchOver: false,
  scores: [0, 0], endScores: [[], []], hammerByEnd: [], hammer: 0,
  turnTeam: 0, thrownBy: [0, 0], difficultyIdx: 1,
  aim: { angle: -0.05, weight: WEIGHT.draw, turn: 1 },
  predicted: null, brushTrail: [], lastTrace: [], impactFx: [],
  headline: 'Welcome to the club', subline: 'pick a match length and step on the ice',
  banner: null, buttons: [], hover: null, aiCall: '', aiTimer: 0,
  fastForward: false, shotStone: null, muted: false,
  stats: { takeoutsTried: 0, takeoutsMade: 0, drawsTried: 0, drawsIn: 0, bestEnd: 0 },
  beforeSnapshot: [], touchedInPlay: false, impactCount: 0, replay: null,
};
let input = null;

function stonesThrown() { return game.thrownBy[0] + game.thrownBy[1]; }
function firstThrower() { return 1 - game.hammer; }

function refreshShotRock() {
  const shot = shotRock(game.stones);
  game.shotStone = shot ? shot.stone : null;
}

function startMatch() {
  game.scores = [0, 0];
  game.endScores = [[], []];
  game.hammerByEnd = [];
  game.hammer = Math.random() < 0.5 ? 0 : 1; // coin toss for first hammer
  game.end = 1;
  game.extraEnd = false;
  game.matchOver = false;
  game.stats = { takeoutsTried: 0, takeoutsMade: 0, drawsTried: 0, drawsIn: 0, bestEnd: 0 };
  startEnd();
  game.banner = {
    text: game.hammer === 0 ? 'YOU WIN THE TOSS — HAMMER YOURS' : 'GLACIER WINS THE TOSS — HAMMER THEIRS',
    until: game.time + 2.4,
  };
}

function startEnd() {
  game.stones = [];
  game.delivered = null;
  game.thrownBy = [0, 0];
  game.brushTrail = [];
  game.lastTrace = [];
  game.impactFx = [];
  game.hammerByEnd[game.end - 1] = game.hammer;
  refreshShotRock();
  nextTurn();
}

function nextTurn() {
  if (game.thrownBy[0] >= MATCH.stonesPerEnd && game.thrownBy[1] >= MATCH.stonesPerEnd) {
    finishEnd();
    return;
  }
  game.turnTeam = stonesThrown() % 2 === 0 ? firstThrower() : game.hammer;
  const left = MATCH.stonesPerEnd - game.thrownBy[game.turnTeam];
  if (game.turnTeam === 0) {
    game.screen = 'aim';
    game.aim = { angle: -game.aim.turn * 0.05, weight: WEIGHT.draw, turn: game.aim.turn };
    const shot = shotRock(game.stones);
    game.headline = left === 1 && game.hammer === 0
      ? 'Last rock — the hammer is yours. Make it count.'
      : `Your shot (${left} stone${left > 1 ? 's' : ''} left this end)`;
    game.subline = shot
      ? `${TEAMS[shot.team].name} lying ${shot.count}. Draw, guard, or take it out?`
      : 'house is empty — put one on the button, or guard the front.';
    updatePrediction();
  } else {
    game.screen = 'aiWait';
    game.aiTimer = 0.85;
    game.headline = 'Glacier skip is reading the ice…';
    game.subline = game.hammer === 1 && left === 1
      ? 'last rock, hammer theirs — brace yourself'
      : 'the skip simulates every call before choosing';
  }
  refreshShotRock();
}

function updatePrediction() {
  if (game.screen !== 'aim') return;
  game.predicted = simulateShot(game.stones, 0, game.aim.angle, game.aim.weight, game.aim.turn);
}

function deliver(team, angle, weight, turn, label) {
  game.beforeSnapshot = game.stones.map((s) => ({ stone: s, x: s.x, y: s.y, out: s.out }));
  const stone = makeStone(team, SHEET.hackX, 0);
  stone.rot = turn * 0.5;
  launch(stone, angle, weight, turn);
  game.stones.push(stone);
  game.delivered = stone;
  game.thrownBy[team]++;
  game.touchedInPlay = false;
  game.impactCount = 0;
  game.brushTrail = [];
  game.lastTrace = [{ x: stone.x, y: stone.y }];
  game.screen = 'slide';
  game.aiCall = label || '';
  game.headline = team === 0 ? 'Away she goes…' : `Glacier calls: ${label}`;
  game.subline = team === 0
    ? 'hold SPACE or mouse to sweep — stretch it, straighten it'
    : 'watch the line the skip picked';
  releaseWhoosh();
}

function deliverPlayer() {
  if (game.screen !== 'aim') return;
  initAudio();
  if (game.aim.weight >= 8.0) game.stats.takeoutsTried++;
  else if (game.aim.weight < 6.85) game.stats.drawsTried++;
  deliver(0, game.aim.angle, game.aim.weight, game.aim.turn, '');
}

function deliverAI() {
  const difficulty = DIFFICULTIES[game.difficultyIdx];
  const ctx = {
    stonesThrown: stonesThrown() + 1,
    stonesLeft: MATCH.stonesPerEnd - game.thrownBy[1],
    hasHammer: game.hammer === 1,
  };
  const shot = chooseShot(game.stones, 1, ctx, difficulty);
  game.aiSweepPlan = shot.sweep;
  deliver(1, shot.angle, shot.weight, shot.turn, shot.label);
}

function finishShot() {
  const delivered = game.delivered;
  const rulings = applyRules(
    game.stones, delivered, stonesThrown(), game.beforeSnapshot, game.touchedInPlay);
  const call = callShot({
    team: delivered.team, before: game.beforeSnapshot, after: game.stones,
    delivered, impacts: game.impactCount,
  });
  if (delivered.team === 0) {
    const oppRemoved = game.beforeSnapshot
      .filter((b) => b.stone.team === 1 && !b.out && b.stone.out).length;
    if (oppRemoved > 0 && game.stats.takeoutsTried > game.stats.takeoutsMade) game.stats.takeoutsMade++;
    if (inHouse(delivered) && game.stats.drawsTried > game.stats.drawsIn) game.stats.drawsIn++;
  }
  const shot = shotRock(game.stones);
  game.headline = `${TEAMS[delivered.team].name}: ${call}`;
  game.subline = rulings.length
    ? rulings.join(' · ')
    : shot ? `${TEAMS[shot.team].name} lying ${shot.count}` : 'house still empty';
  if (call.includes('DOUBLE') || call.includes('button')) {
    game.banner = { text: call.toUpperCase(), until: game.time + 1.8 };
  }
  game.replayData = { trace: [...game.lastTrace], team: delivered.team };
  refreshShotRock();
  setSlideAudio(0, false);
  game.sweeping = false;
  setTimeout(() => { if (!game.frozen) nextTurn(); }, game.fastForward ? 350 : 950);
  game.screen = 'settle';
}

function finishEnd() {
  const result = scoreEnd(game.stones);
  game.endScores[0][game.end - 1] = result.team === 0 ? result.points : 0;
  game.endScores[1][game.end - 1] = result.team === 1 ? result.points : 0;
  if (result.team >= 0) game.scores[result.team] += result.points;
  if (result.team === 0) game.stats.bestEnd = Math.max(game.stats.bestEnd, result.points);
  const note = result.points === 0
    ? 'blank end — hammer stays where it is'
    : result.points >= 3 ? 'a crooked number! the club room is loud'
    : result.team === game.hammer ? 'hammer converted' : 'a steal against the hammer!';
  game.lastEndResult = { end: game.end, team: result.team, points: result.points, note };
  game.hammer = nextHammer(game.hammer, result.team);
  const tied = game.scores[0] === game.scores[1];
  if (game.end >= game.endsTotal && !tied) game.matchOver = true;
  if (game.end >= game.endsTotal && tied) game.extraEnd = true;
  game.screen = 'endSummary';
  scoreChime(result.points, result.team === 0);
  refreshShotRock();
}

function advanceFromSummary() {
  if (game.matchOver) { game.screen = 'matchEnd'; return; }
  game.end++;
  startEnd();
}

function updateSlide(dt) {
  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const d = game.delivered;
    // Glacier sweeps its draws and guards while the stone is still light.
    if (game.turnTeam === 1 && d && d.moving) {
      game.sweeping = game.aiSweepPlan && speedOf(d) > 2.4 && d.x < 9;
    } else if (game.turnTeam === 0) {
      game.sweeping = input.sweeping() && d && d.moving;
    }
    const impacts = stepStones(game.stones, h, game.sweeping, d);
    for (const imp of impacts) {
      if (imp.a === d || imp.b === d) game.touchedInPlay = true;
      game.impactCount++;
      clack(imp.force);
      game.impactFx.push({ x: (imp.a.x + imp.b.x) / 2, y: (imp.a.y + imp.b.y) / 2, at: game.time });
    }
    for (const s of game.stones) if (s.moving) s.rot = (s.rot || 0) + s.spin * h * 1.6;
    if (d && d.moving) {
      game.lastTrace.push({ x: d.x, y: d.y });
      if (game.sweeping) game.brushTrail.push({ x: d.x, y: d.y });
    }
  }
  const d = game.delivered;
  setSlideAudio(d && d.moving ? speedOf(d) : 0, game.sweeping);
  if (!anyMoving(game.stones)) finishShot();
}

function update(dt) {
  if (game.frozen || game.paused) return;
  game.time += dt;
  game.impactFx = game.impactFx.filter((fx) => game.time - fx.at < 0.6);
  if (input) input.poll(dt);
  if (game.screen === 'slide') updateSlide(dt * (game.fastForward ? 2.3 : 1));
  else if (game.screen === 'aiWait') {
    game.aiTimer -= dt * (game.fastForward ? 2.3 : 1);
    if (game.aiTimer <= 0) deliverAI();
  }
  if (game.replay) {
    game.replay.t += dt * 0.55;
    if (game.replay.t >= 1) game.replay = null;
  }
}

// ---- intents from the input layer ----
const intents = {
  onMouseMove(x, y) {
    game.hover = { x, y };
    if (game.screen === 'aim' && game.turnTeam === 0) {
      const w = screenToWorld(x, y);
      if (w.x > 3) {
        game.aim.angle = Math.max(-0.17, Math.min(0.17, Math.atan2(w.y, w.x - SHEET.hackX)));
        updatePrediction();
      }
    }
  },
  onMouseDown(x, y) {
    initAudio();
    const btn = game.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (btn) pressButton(btn.id);
  },
  onKey(key) {
    if (key === 'm') { game.muted = toggleMute(); return; }
    if (key === 'h') { game.showHelp = !game.showHelp; return; }
    if (game.showHelp) { if (key === 'escape') game.showHelp = false; return; }
    if (key === 'p' || key === 'escape') { game.paused = !game.paused; return; }
    if (key === 'n') { game.screen = 'menu'; game.headline = 'New match'; game.subline = 'pick a length and step back on the ice'; return; }
    if (key === 'f') { game.fastForward = !game.fastForward; return; }
    if (key === 'r' && game.replayData) { game.replay = { ...game.replayData, t: 0 }; return; }
    if (key === 'a') setTurn(1);
    if (key === 'd') setTurn(-1);
    if (key === ' ') {
      if (game.screen === 'aim') deliverPlayer();
      else if (game.screen === 'menu') { initAudio(); startMatch(); }
      else if (game.screen === 'endSummary') advanceFromSummary();
      else if (game.screen === 'matchEnd') game.screen = 'menu';
    }
    if (key === 'enter') {
      if (game.screen === 'menu') { initAudio(); startMatch(); }
      else if (game.screen === 'endSummary') advanceFromSummary();
    }
  },
  nudgeAim(delta) {
    if (game.screen !== 'aim') return;
    game.aim.angle = Math.max(-0.17, Math.min(0.17, game.aim.angle + delta));
    updatePrediction();
  },
  adjustWeight(delta) {
    if (game.screen !== 'aim') return;
    game.aim.weight = clampWeight(game.aim.weight + delta);
    updatePrediction();
  },
};

function setTurn(turn) {
  if (game.screen !== 'aim' || game.aim.turn === turn) return;
  game.aim.turn = turn;
  game.aim.angle = -game.aim.angle; // mirror the aim for the other curl
  updatePrediction();
}

function pressButton(id) {
  if (id.startsWith('ends-')) game.endsTotal = Number(id.slice(5));
  else if (id.startsWith('diff-')) game.difficultyIdx = Number(id.slice(5));
  else if (id === 'start') startMatch();
  else if (id === 'deliver') deliverPlayer();
  else if (id === 'turn-left') setTurn(1);
  else if (id === 'turn-right') setTurn(-1);
  else if (id === 'help') game.showHelp = true;
  else if (id === 'close-help') game.showHelp = false;
  else if (id === 'restart') game.screen = 'menu';
  else if (id === 'pause') game.paused = !game.paused;
  else if (id === 'ff') game.fastForward = !game.fastForward;
  else if (id === 'next-end') advanceFromSummary();
  else if (id === 'again') game.screen = 'menu';
}

input = createInput(canvas, intents);

// Screenshot staging (?shot=cover etc.) freezes a real mid-match scene.
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) {
  applyShotScene(game, shotName);
  refreshShotRock();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  renderer.draw(game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
