// main.js — match flow and the state machine that ties the club together:
// the menu (pick a rival skip and an ice sheet, or two-player local, or
// the brush drills, or browse the clubhouse codex), aiming, the slide
// (with sweeping), the rival skip's turn, end scoring with hammer
// rotation, extra ends, drill scoring, and the trophy. Physics, rules,
// AI, the club roster, the championship bracket, rendering, input and
// audio each live in their own file; this one only decides what
// happens next — including advancing the bracket when a round is won.

import { SHEET, TEAMS, WEIGHT, DIFFICULTIES, MATCH } from './config.js';
import { makeStone, launch, stepStones, anyMoving, simulateShot, speedOf } from './physics.js';
import { applyRules, scoreEnd, nextHammer, callShot, shotRock, inHouse, measureCall } from './rules.js';
import { chooseShot } from './ai.js';
import { RIVAL_SKIPS, ICE_SHEETS, DRILLS, scoreDrill } from './club.js';
import {
  championshipRound, newChampionshipRun, recordChampionshipResult,
  newCareer, recordCareerMatch,
} from './championship.js';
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
  // Clubhouse choices: who sits in the rival chair, which sheet is under
  // the stones, and whether a second human takes the blue handle.
  rivalIdx: 9, sheetIdx: 0, twoPlayer: false,
  mode: 'match', drillIdx: 0, drillResult: null, drillBest: {},
  // Broadcast house cam (V) and its particle spray; the championship
  // bracket run and the career ledger behind the clubhouse wall.
  houseCam: true, particles: [],
  championship: null, career: newCareer(), matchRecorded: false,
};

// The career survives between visits where storage is allowed; the
// game plays exactly the same where it is not.
function loadCareer() {
  try {
    const saved = JSON.parse(localStorage.getItem('last-rock-career') || 'null');
    if (saved && Array.isArray(saved.beaten)) {
      game.career = { ...newCareer(), ...saved };
    }
  } catch { /* storage unavailable: fresh ledger */ }
}
function saveCareer() {
  try { localStorage.setItem('last-rock-career', JSON.stringify(game.career)); }
  catch { /* storage unavailable: ledger lives for the session */ }
}
loadCareer();
let input = null;

function stonesThrown() { return game.thrownBy[0] + game.thrownBy[1]; }
function firstThrower() { return 1 - game.hammer; }
function rival() { return RIVAL_SKIPS[game.rivalIdx]; }
function ice() { return ICE_SHEETS[game.sheetIdx]; }
// A human throws for team 0 always, and for team 1 in two-player local.
function humanTurn(team) { return team === 0 || game.twoPlayer; }
function teamLabel(team) {
  if (team === 0) return game.twoPlayer ? 'EMBER (P1)' : 'EMBER (you)';
  return game.twoPlayer ? 'GLACIER (P2)' : rival().name.toUpperCase();
}

function refreshShotRock() {
  const shot = shotRock(game.stones);
  game.shotStone = shot ? shot.stone : null;
}

function startMatch() {
  if (game.mode !== 'championship') game.mode = 'match';
  game.matchRecorded = false;
  game.particles = [];
  game.drillResult = null;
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
    text: game.hammer === 0 ? 'YOU WIN THE TOSS — HAMMER YOURS'
      : `${teamLabel(1)} WINS THE TOSS — HAMMER THEIRS`,
    until: game.time + 2.4,
  };
  game.headline = game.twoPlayer
    ? `Two-player on ${ice().name} — pass the mouse, share the brushes`
    : `Ember vs ${rival().name} (${rival().club}) on ${ice().name}`;
  game.subline = game.twoPlayer ? ice().blurb : `${rival().style} · ${ice().blurb}`;
}

// The championship run: quarterfinal, semifinal, final up the ladder,
// each round on its own sheet. Winning advances the bracket; the
// final lifts the trophy and writes a title into the career ledger.
function startChampionship() {
  game.championship = newChampionshipRun();
  game.twoPlayer = false;
  startChampionshipRound();
}

function startChampionshipRound() {
  const round = championshipRound(game.championship.round);
  game.mode = 'championship';
  game.rivalIdx = round.rivalIdx;
  game.sheetIdx = round.sheetIdx;
  game.endsTotal = 6;
  startMatch();
  game.banner = { text: `${round.label}: EMBER vs ${rival().name.toUpperCase()}`, until: game.time + 2.6 };
  game.headline = `${round.label} vs ${rival().name} on ${ice().name}`;
  game.subline = round.stake;
}

// Called once when a match result is shown: write the career ledger,
// and settle the bracket if this was a championship round.
function recordMatchResult() {
  if (game.matchRecorded || game.twoPlayer) return;
  game.matchRecorded = true;
  const won = game.scores[0] > game.scores[1];
  recordCareerMatch(game.career, game.rivalIdx, won);
  if (game.mode === 'championship' && game.championship) {
    const wasFinal = game.championship.round >= 2;
    const outcome = recordChampionshipResult(
      game.championship, won, game.scores[0], game.scores[1]);
    if (wasFinal) game.career.finals++;
    if (outcome === 'champion') game.career.titles++;
  }
  saveCareer();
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
  if (humanTurn(game.turnTeam)) {
    game.screen = 'aim';
    game.aim = { angle: -game.aim.turn * 0.05, weight: WEIGHT.draw, turn: game.aim.turn };
    const shot = shotRock(game.stones);
    const who = game.twoPlayer ? `${TEAMS[game.turnTeam].name} to throw` : 'Your shot';
    game.headline = left === 1 && game.hammer === game.turnTeam
      ? `Last rock — the hammer is ${game.twoPlayer ? TEAMS[game.turnTeam].name + "'s" : 'yours'}. Make it count.`
      : `${who} (${left} stone${left > 1 ? 's' : ''} left this end)`;
    game.subline = shot
      ? `${TEAMS[shot.team].name} lying ${shot.count}. Draw, guard, or take it out?`
      : 'house is empty — put one on the button, or guard the front.';
    updatePrediction();
  } else {
    game.screen = 'aiWait';
    game.aiTimer = 0.85;
    game.headline = `${rival().name} is reading the ice…`;
    game.subline = game.hammer === 1 && left === 1
      ? 'last rock, hammer theirs — brace yourself'
      : `${rival().style} — every call simulated before choosing`;
  }
  refreshShotRock();
}

function updatePrediction() {
  if (game.screen !== 'aim') return;
  game.predicted = simulateShot(game.stones, game.turnTeam,
    game.aim.angle, game.aim.weight, game.aim.turn, 0, ice());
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
  game.headline = humanTurn(team) ? 'Away she goes…' : `${rival().name} calls: ${label}`;
  game.subline = humanTurn(team)
    ? 'hold SPACE or mouse to sweep — stretch it, straighten it'
    : `watch the line ${rival().name.split(' ').pop()} picked`;
  releaseWhoosh();
}

function deliverPlayer() {
  if (game.screen !== 'aim' || !humanTurn(game.turnTeam)) return;
  initAudio();
  if (game.mode === 'match' && game.turnTeam === 0) {
    if (game.aim.weight >= 8.0) game.stats.takeoutsTried++;
    else if (game.aim.weight < 6.85) game.stats.drawsTried++;
  }
  deliver(game.turnTeam, game.aim.angle, game.aim.weight, game.aim.turn, '');
}

function deliverAI() {
  const difficulty = DIFFICULTIES[game.difficultyIdx];
  const ctx = {
    stonesThrown: stonesThrown() + 1,
    stonesLeft: MATCH.stonesPerEnd - game.thrownBy[1],
    hasHammer: game.hammer === 1,
  };
  const shot = chooseShot(game.stones, 1, ctx, difficulty, Math.random, rival(), ice());
  game.aiSweepPlan = shot.sweep;
  game.aiSweepEagerness = shot.sweepEagerness;
  deliver(1, shot.angle, shot.weight, shot.turn, shot.label);
}

// ---- brush drills: one preset position, one delivery, scored 0–100 ----
function startDrill(idx) {
  const drill = DRILLS[idx];
  game.mode = 'drill';
  game.drillIdx = idx;
  game.drillResult = null;
  game.screen = 'aim';
  game.turnTeam = 0;
  game.hammer = 0;
  game.thrownBy = [0, 0];
  game.brushTrail = [];
  game.lastTrace = [];
  game.impactFx = [];
  game.stones = drill.setup.map(([team, x, y]) => {
    const s = makeStone(team, x, y);
    s.rot = (x * 7 + y * 13) % 3;
    return s;
  });
  game.aim = { ...drill.aim };
  game.headline = `Drill ${idx + 1}/${DRILLS.length}: ${drill.name}`;
  game.subline = `${drill.brief} (${ice().name} — one stone, make it count)`;
  refreshShotRock();
  updatePrediction();
}

function finishDrill(delivered) {
  const drill = DRILLS[game.drillIdx];
  const before = game.beforeSnapshot.map((b) => ({ team: b.stone.team, x: b.x, y: b.y, out: b.out }));
  const result = scoreDrill(drill, before, game.stones, delivered);
  game.drillResult = result;
  const best = game.drillBest[game.drillIdx] || 0;
  if (result.points > best) game.drillBest[game.drillIdx] = result.points;
  game.headline = `${drill.name}: ${result.points}/100 ${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)}`;
  game.subline = result.verdict;
  if (result.stars === 3) game.banner = { text: 'DRILL MASTERED!', until: game.time + 2 };
  scoreChime(result.stars, result.points >= 50);
  game.screen = 'drillDone';
}

function finishShot() {
  const delivered = game.delivered;
  // Drills are practice positions: hog/back lines still tidy the sheet,
  // but the five-rock guard protection does not restore drill targets.
  const rulings = applyRules(
    game.stones, delivered,
    game.mode === 'drill' ? 99 : stonesThrown(),
    game.beforeSnapshot, game.touchedInPlay);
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
  const measure = measureCall(game.stones);
  game.headline = `${TEAMS[delivered.team].name}: ${call}`;
  game.subline = rulings.length
    ? rulings.join(' · ')
    : measure && (measure.close || measure.biter)
      ? `${TEAMS[shot.team].name} lying ${shot.count} — ${measure.text.toLowerCase()}`
      : shot ? `${TEAMS[shot.team].name} lying ${shot.count}` : 'house still empty';
  if (call.includes('DOUBLE') || call.includes('button')) {
    game.banner = { text: call.toUpperCase(), until: game.time + 1.8 };
  }
  game.replayData = { trace: [...game.lastTrace], team: delivered.team };
  refreshShotRock();
  setSlideAudio(0, false);
  game.sweeping = false;
  if (game.mode === 'drill') { finishDrill(delivered); return; }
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
  if (game.matchOver) { recordMatchResult(); game.screen = 'matchEnd'; return; }
  game.end++;
  startEnd();
}

function updateSlide(dt) {
  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const d = game.delivered;
    // The rival sweeps its draws and guards while the stone is still
    // light; eager sweepers (Ingrid, Marta) brush longer and later.
    if (!humanTurn(game.turnTeam) && d && d.moving) {
      const eager = game.aiSweepEagerness ?? 0.6;
      game.sweeping = game.aiSweepPlan && speedOf(d) > 2.4 - eager && d.x < 6 + eager * 6;
    } else if (humanTurn(game.turnTeam)) {
      game.sweeping = input.sweeping() && d && d.moving;
    }
    const impacts = stepStones(game.stones, h, game.sweeping, d, ice());
    for (const imp of impacts) {
      if (imp.a === d || imp.b === d) game.touchedInPlay = true;
      game.impactCount++;
      clack(imp.force);
      const ix = (imp.a.x + imp.b.x) / 2, iy = (imp.a.y + imp.b.y) / 2;
      game.impactFx.push({ x: ix, y: iy, at: game.time });
      // Granite chips and ice spray burst off the collision.
      for (let k = 0; k < 14; k++) {
        const a = Math.random() * Math.PI * 2, sp = 0.4 + Math.random() * 1.3;
        game.particles.push({
          x: ix, y: iy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          at: game.time, life: 0.45 + Math.random() * 0.35,
          size: 1.6 + Math.random() * 2.2,
          colour: k % 3 ? 'rgba(255,255,255,0.95)' : 'rgba(245,185,33,0.95)',
        });
      }
    }
    for (const s of game.stones) if (s.moving) s.rot = (s.rot || 0) + s.spin * h * 1.6;
    if (d && d.moving) {
      game.lastTrace.push({ x: d.x, y: d.y });
      if (game.sweeping) {
        game.brushTrail.push({ x: d.x, y: d.y });
        // Brush spray: fine ice dust kicked sideways off the brooms.
        if (Math.random() < 0.55) {
          const side = Math.random() < 0.5 ? -1 : 1;
          game.particles.push({
            x: d.x + 0.45, y: d.y + side * 0.32,
            vx: -0.3 - Math.random() * 0.5, vy: side * (0.5 + Math.random() * 0.7),
            at: game.time, life: 0.4 + Math.random() * 0.3,
            size: 1.4 + Math.random() * 1.8, colour: 'rgba(230,248,255,0.95)',
          });
        }
      }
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
  game.particles = game.particles.filter((pt) => game.time - pt.at < pt.life);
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
    if (game.screen === 'aim' && humanTurn(game.turnTeam)) {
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
    if (key === 'v') { game.houseCam = !game.houseCam; return; }
    if (key === 'h') { game.showHelp = !game.showHelp; return; }
    if (game.showHelp) { if (key === 'escape') game.showHelp = false; return; }
    if (key === 'c' && (game.screen === 'menu' || game.screen === 'clubhouse')) {
      game.screen = game.screen === 'clubhouse' ? 'menu' : 'clubhouse'; return;
    }
    if (key === 'b' && (game.screen === 'menu' || game.screen === 'drills')) {
      game.screen = game.screen === 'drills' ? 'menu' : 'drills'; return;
    }
    if ((game.screen === 'clubhouse' || game.screen === 'drills') && key === 'escape') {
      game.screen = 'menu'; return;
    }
    if (key === 'p' || key === 'escape') { game.paused = !game.paused; return; }
    if (key === 'n') { game.screen = 'menu'; game.mode = 'match'; game.headline = 'New match'; game.subline = 'pick a rival, a sheet, and step back on the ice'; return; }
    if (key === 'f') { game.fastForward = !game.fastForward; return; }
    if (key === 'r' && game.replayData) { game.replay = { ...game.replayData, t: 0 }; return; }
    if (key === 'a') setTurn(1);
    if (key === 'd') setTurn(-1);
    if (key === ' ') {
      if (game.screen === 'aim') deliverPlayer();
      else if (game.screen === 'menu') { initAudio(); startMatch(); }
      else if (game.screen === 'endSummary') advanceFromSummary();
      else if (game.screen === 'matchEnd') {
        if (game.championship && game.championship.active && game.scores[0] > game.scores[1]) {
          startChampionshipRound();
        } else game.screen = 'menu';
      }
      else if (game.screen === 'drillDone') startDrill((game.drillIdx + 1) % DRILLS.length);
      else if (game.screen === 'clubhouse' || game.screen === 'drills') game.screen = 'menu';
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
  else if (id === 'rival-prev') game.rivalIdx = (game.rivalIdx + RIVAL_SKIPS.length - 1) % RIVAL_SKIPS.length;
  else if (id === 'rival-next') game.rivalIdx = (game.rivalIdx + 1) % RIVAL_SKIPS.length;
  else if (id.startsWith('rival-')) game.rivalIdx = Number(id.slice(6));
  else if (id === 'sheet-prev') game.sheetIdx = (game.sheetIdx + ICE_SHEETS.length - 1) % ICE_SHEETS.length;
  else if (id === 'sheet-next') game.sheetIdx = (game.sheetIdx + 1) % ICE_SHEETS.length;
  else if (id.startsWith('sheet-')) game.sheetIdx = Number(id.slice(6));
  else if (id === 'two-player') game.twoPlayer = !game.twoPlayer;
  else if (id === 'championship') startChampionship();
  else if (id === 'champ-next') startChampionshipRound();
  else if (id === 'clubhouse') game.screen = 'clubhouse';
  else if (id === 'drills') game.screen = 'drills';
  else if (id === 'back-menu') game.screen = 'menu';
  else if (id.startsWith('drill-')) startDrill(Number(id.slice(6)));
  else if (id === 'drill-retry') startDrill(game.drillIdx);
  else if (id === 'drill-next') startDrill((game.drillIdx + 1) % DRILLS.length);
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
  else if (id === 'again') { game.screen = 'menu'; game.mode = 'match'; }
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
