// shots.js — staged scenes for the entry screenshots, reached with
// ?shot=cover|aim|clubhouse|takeout|trophy|score. Each scene is a real
// position built from the game's own stones and state, then frozen:
// the screenshot is an honest render of the game exactly as a player
// sees it. The cover is the championship final's last rock — end six,
// tied, hammer in hand, house cam live. Match scenes face the
// champion, Marta Vane, on the Championship Sheet.

import { SHEET } from './config.js';
import { makeStone, simulateShot } from './physics.js';
import { ICE_SHEETS } from './club.js';
import { newCareer } from './championship.js';

function stone(team, x, y, rot = 0) {
  const s = makeStone(team, x, y);
  s.rot = rot;
  return s;
}

function baseMatch(game, end, scores, hammer, endScores) {
  game.screen = 'slide';
  game.mode = 'match';
  game.twoPlayer = false;
  game.rivalIdx = 9;   // Marta Vane, the champion
  game.sheetIdx = 5;   // Championship Sheet
  game.end = end;
  game.endsTotal = 6;
  game.scores = scores;
  game.hammer = hammer;
  game.endScores = endScores;
  game.hammerByEnd = [0, 1, 0, 1, 0, 1].slice(0, endScores[0].length);
  game.time = 10;
  game.frozen = true;
  game.houseCam = true;
  game.particles = [];
  game.career = newCareer();
  game.championship = null;
}

// Deterministic spray so frozen scenes carry the same ice dust a live
// slide throws off the brushes and the collision.
function seedSpray(game, cx, cy, count, colour) {
  let seed = 424242;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x: cx + (rnd() - 0.5) * 0.9, y: cy + (rnd() - 0.5) * 0.9,
      vx: (rnd() - 0.5) * 0.8, vy: (rnd() - 0.5) * 0.8,
      at: 9.85, life: 0.8, size: 1.6 + rnd() * 2.4, colour,
    });
  }
}

// Cover: THE FINAL, last rock. End six of six, tied 5–5, hammer
// Ember's, Marta Vane lying one on the button's shoulder. The final
// stone slides in behind the brushes, brush trail shining, house cam
// magnifying the count it has to beat. Score it and Ember are
// champions; miss and Marta keeps the trophy.
function coverScene(game) {
  baseMatch(game, 6, [5, 5], 0, [[2, 0, 1, 0, 2], [0, 2, 0, 1, 2]]);
  game.mode = 'championship';
  game.championship = {
    active: true, round: 2, champion: false, eliminated: false,
    results: [
      { round: 'QUARTERFINAL', rival: 'Ingrid Solberg', sheet: 'Fast Pebble', won: true, scoreFor: 6, scoreAgainst: 4 },
      { round: 'SEMIFINAL', rival: 'Cassian Rook', sheet: 'Banana Peel', won: true, scoreFor: 5, scoreAgainst: 4 },
    ],
  };
  game.thrownBy = [8, 8];   // the hammer stone is the sixteenth thrown
  game.turnTeam = 0;
  game.sweeping = true;
  const sliding = stone(0, 14.35, 1.38, 0.7);
  sliding.vx = 2.9; sliding.vy = -0.26; sliding.moving = true; sliding.turn = 1;
  game.delivered = sliding;
  game.stones = [
    stone(1, SHEET.teeX - 0.18, 0.34, -0.7),    // Marta lying one, shot rock
    stone(0, SHEET.teeX + 0.72, -0.52, 0.1),    // Ember counter behind tee
    stone(1, SHEET.teeX - 1.0, -0.82, 0.5),     // Glacier in the four-foot
    stone(0, SHEET.teeX - 0.55, 1.12, 0.9),     // Ember wing counter
    stone(1, SHEET.teeX + 0.3, 1.38, -0.2),
    stone(0, SHEET.teeX + 1.35, 0.62, -0.4),
    stone(1, SHEET.teeX + 1.5, -0.95, 1.1),
    stone(1, 16.15, -0.28, 0.3),                // centre guard
    stone(0, 16.95, -1.35, -0.6),               // corner guard
    stone(1, 17.55, 1.55, 0.0),
    sliding,
  ];
  game.brushTrail = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    game.brushTrail.push({ x: 3.6 + t * 10.7, y: 2.15 - t * 0.78 + Math.sin(t * 2.8) * 0.07 });
  }
  game.lastTrace = game.brushTrail;
  seedSpray(game, 14.85, 1.4, 26, 'rgba(230,248,255,0.95)');
  game.headline = 'FINAL ROCK — tied 5–5, for the championship!';
  game.subline = 'Marta Vane lying one · hammer draw curling in — sweep it onto the button!';
  game.banner = { text: '★ FINAL ROCK — FOR THE TITLE ★', until: 99 };
}

// Aiming: broom placed, predicted curl line bending into the house,
// weight meter on draw weight.
function aimScene(game) {
  baseMatch(game, 3, [2, 2], 1, [[2, 0], [0, 2]]);
  game.screen = 'aim';
  game.thrownBy = [3, 3];
  game.turnTeam = 0;
  // Championship ice is fast: draw weight here is a touch lighter.
  game.aim = { angle: -0.07, weight: 6.15, turn: 1 };
  game.stones = [
    stone(1, 16.3, -0.1, 0.2),
    stone(0, 17.0, 1.2, -0.6),
    stone(1, SHEET.teeX + 0.25, 0.8, 0.8),
    stone(0, SHEET.teeX + 0.95, -0.55, 0.0),
    stone(1, SHEET.teeX + 1.35, -1.05, -0.3),
    stone(0, SHEET.teeX - 1.55, 1.2, 0.5),
  ];
  game.predicted = simulateShot(game.stones, 0, game.aim.angle, game.aim.weight,
    game.aim.turn, 0, ICE_SHEETS[game.sheetIdx]);
  game.headline = 'Your shot — draw around the guard, house cam live';
  game.subline = 'mouse places the broom · W/S weight · A/D handle · V house cam · SPACE delivers';
}

// Takeout: granite meets granite in the house, impact ring blooming.
function takeoutScene(game) {
  baseMatch(game, 6, [5, 5], 0, [[2, 0, 1, 0, 2], [0, 2, 0, 1, 2]]);
  game.thrownBy = [7, 7];
  game.turnTeam = 0;
  const shooter = stone(0, SHEET.teeX - 0.98, 0.24, 0.9);
  shooter.vx = 4.6; shooter.vy = 0.1; shooter.moving = true;
  const victim = stone(1, SHEET.teeX - 0.24, 0.36, -0.2);
  victim.vx = 3.4; victim.vy = 0.5; victim.moving = true;
  game.delivered = shooter;
  game.stones = [
    stone(0, 16.4, 0.9, 0.4),
    stone(1, 17.2, -1.15, -0.5),
    victim, shooter,
    stone(0, SHEET.teeX + 0.8, -0.6, 0.2),
    stone(1, SHEET.teeX + 0.35, 1.3, 0.7),
    stone(0, SHEET.teeX - 1.5, -0.95, -0.9),
    stone(1, SHEET.teeX + 1.5, 0.45, 0.1),
  ];
  game.impactFx = [{ x: SHEET.teeX - 0.48, y: 0.31, at: 9.82 }];
  game.brushTrail = [];
  game.lastTrace = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    game.lastTrace.push({ x: 4 + t * (SHEET.teeX - 4.8), y: 0.75 - t * 0.47 });
  }
  seedSpray(game, SHEET.teeX - 0.48, 0.31, 34, 'rgba(255,255,255,0.95)');
  game.headline = "TAKEOUT — Marta's shot rock is on its way out!";
  game.subline = 'hit and stay: Ember will lie two with the hammer to come · measure in the house cam';
  game.banner = { text: 'TAKEOUT!', until: 99 };
}

// Scoreboard: the end summary over the finished house, club board and all.
function scoreScene(game) {
  baseMatch(game, 6, [7, 5], 1, [[2, 0, 1, 0, 2, 2], [0, 2, 0, 1, 2, 0]]);
  game.screen = 'endSummary';
  game.thrownBy = [8, 8];
  game.turnTeam = 0;
  game.matchOver = true;
  game.lastEndResult = {
    end: 6, team: 0, points: 2,
    note: 'the hammer draw bites late and stops on the button — two for Ember',
  };
  game.stones = [
    stone(0, SHEET.teeX - 0.2, 0.25, 0.6),
    stone(0, SHEET.teeX + 0.7, -0.5, -0.3),
    stone(1, SHEET.teeX - 1.05, -0.8, 0.9),
    stone(1, 16.4, 0.2, 0.0),
    stone(0, 17.1, -1.3, 0.4),
    stone(1, SHEET.teeX + 1.35, 0.9, -0.8),
  ];
  game.headline = 'End 6 complete';
  game.subline = 'Ember score two with the hammer';
}

// Clubhouse: the codex board naming all ten rival skips, six ice
// sheets, twelve brush drills and eighteen shot calls, over the
// championship bracket — quarterfinal won, semifinal live — and the
// career wall, the way a returning player's board looks.
function clubhouseScene(game) {
  baseMatch(game, 1, [0, 0], 0, [[], []]);
  game.screen = 'clubhouse';
  game.thrownBy = [0, 0];
  game.turnTeam = 0;
  game.stones = [];
  game.drillBest = { 0: 96, 1: 88, 3: 92, 6: 100, 7: 74 };
  game.championship = {
    active: true, round: 1, champion: false, eliminated: false,
    results: [
      { round: 'QUARTERFINAL', rival: 'Ingrid Solberg', sheet: 'Fast Pebble', won: true, scoreFor: 6, scoreAgainst: 4 },
    ],
  };
  game.career = {
    wins: 14, losses: 6, titles: 1, finals: 2,
    beaten: [true, true, true, true, true, true, true, true, false, false],
  };
  game.headline = 'The clubhouse — bracket, career wall, codex';
  game.subline = 'quarterfinal won · semifinal vs Cassian Rook next';
}

// Trophy: the championship final won, cup lifted, bracket complete.
function trophyScene(game) {
  baseMatch(game, 6, [6, 5], 0, [[2, 0, 1, 0, 2, 1], [0, 2, 0, 1, 2, 0]]);
  game.screen = 'matchEnd';
  game.mode = 'championship';
  game.thrownBy = [8, 8];
  game.turnTeam = 0;
  game.matchOver = true;
  game.championship = {
    active: false, round: 2, champion: true, eliminated: false,
    results: [
      { round: 'QUARTERFINAL', rival: 'Ingrid Solberg', sheet: 'Fast Pebble', won: true, scoreFor: 6, scoreAgainst: 4 },
      { round: 'SEMIFINAL', rival: 'Cassian Rook', sheet: 'Banana Peel', won: true, scoreFor: 5, scoreAgainst: 4 },
      { round: 'THE FINAL', rival: 'Marta Vane', sheet: 'Championship Sheet', won: true, scoreFor: 6, scoreAgainst: 5 },
    ],
  };
  game.career = {
    wins: 15, losses: 6, titles: 2, finals: 3,
    beaten: [true, true, true, true, true, true, true, true, true, true],
  };
  game.stones = [
    stone(0, SHEET.teeX - 0.15, 0.2, 0.6),
    stone(1, SHEET.teeX - 0.95, -0.8, 0.9),
    stone(0, SHEET.teeX + 0.8, -0.55, -0.3),
  ];
  game.stats = { takeoutsTried: 9, takeoutsMade: 7, drawsTried: 14, drawsIn: 11, bestEnd: 2 };
  game.headline = 'Club champions';
  game.subline = 'the last rock stopped on the button';
}

// Drill board: the twelve scored positions with a few bests already set.
function drillsScene(game) {
  clubhouseScene(game);
  game.screen = 'drills';
  game.headline = 'Brush drills — one stone, scored /100';
  game.subline = 'pick a position and throw it';
}

export function applyShotScene(game, name) {
  if (name === 'cover') coverScene(game);
  else if (name === 'aim') aimScene(game);
  else if (name === 'clubhouse') clubhouseScene(game);
  else if (name === 'drills') drillsScene(game);
  else if (name === 'takeout') takeoutScene(game);
  else if (name === 'trophy') trophyScene(game);
  else if (name === 'score') scoreScene(game);
  else return false;
  return true;
}
