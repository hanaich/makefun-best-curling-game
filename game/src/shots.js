// shots.js — staged scenes for the entry screenshots, reached with
// ?shot=cover|aim|clubhouse|takeout|score. Each scene is a real position
// built from the game's own stones and state, then frozen: the screenshot
// is an honest render of the game exactly as a player sees it. The match
// scenes are set against the champion, Marta Vane, on the Championship
// Sheet, so the scoreboard names the rival and the ice being played.

import { SHEET } from './config.js';
import { makeStone, simulateShot } from './physics.js';
import { ICE_SHEETS } from './club.js';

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
}

// Cover: end five, Ember lying two with the hammer, a draw sliding in
// behind the brushes with the swept trail shining on the ice.
function coverScene(game) {
  baseMatch(game, 5, [4, 3], 0, [[2, 0, 1, 0], [0, 2, 0, 1]]);
  game.thrownBy = [5, 5];
  game.turnTeam = 0;
  game.sweeping = true;
  const sliding = stone(0, 14.15, 1.02, 0.7);
  sliding.vx = 3.4; sliding.vy = -0.14; sliding.moving = true; sliding.turn = 1;
  game.delivered = sliding;
  game.stones = [
    stone(1, 16.35, 0.15, 0.3),                 // centre guard, Glacier
    stone(0, 16.9, -1.25, -0.4),                // corner guard, Ember
    stone(0, SHEET.teeX - 0.35, 0.42, 0.9),     // shot rock
    stone(0, SHEET.teeX + 0.75, -0.55, 0.1),    // second counter, buried
    stone(1, SHEET.teeX - 0.95, -0.85, -0.7),   // Glacier in the four-foot
    stone(1, SHEET.teeX + 0.25, 1.35, 0.5),
    stone(0, SHEET.teeX - 1.55, 1.05, -0.2),
    stone(1, SHEET.teeX + 1.45, 0.75, 1.1),
    stone(1, 17.6, -0.5, 0.0),
    sliding,
  ];
  game.brushTrail = [];
  for (let i = 0; i <= 34; i++) {
    const t = i / 34;
    game.brushTrail.push({ x: 4.2 + t * 9.85, y: 1.95 - t * 0.95 + Math.sin(t * 2.6) * 0.06 });
  }
  game.lastTrace = game.brushTrail;
  game.headline = 'End 5 vs Marta Vane — Ember lying two, hammer still to come';
  game.subline = 'Championship Sheet: the draw curls behind her centre guard — sweep it home!';
  game.banner = { text: 'SWEEP IT HOME!', until: 99 };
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
  game.headline = 'Your shot vs Marta Vane — draw around the guard for shot rock';
  game.subline = 'mouse places the broom · W/S weight · A/D handle turn · SPACE delivers';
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
  game.headline = "TAKEOUT — Marta Vane's shot rock is on its way out!";
  game.subline = 'hit and stay: Ember will lie two with the hammer to come';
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

// Clubhouse: the codex board naming all ten rival skips, six ice sheets,
// twelve brush drills and eighteen shot calls — with a few drills already
// mastered, the way a returning player's board looks.
function clubhouseScene(game) {
  baseMatch(game, 1, [0, 0], 0, [[], []]);
  game.screen = 'clubhouse';
  game.thrownBy = [0, 0];
  game.turnTeam = 0;
  game.stones = [];
  game.drillBest = { 0: 96, 1: 88, 3: 92, 6: 100, 7: 74 };
  game.headline = 'The clubhouse — pick your rival and your ice';
  game.subline = 'ten skips from Pippa Lark to Marta Vane, six sheets, twelve drills';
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
  else if (name === 'score') scoreScene(game);
  else return false;
  return true;
}
