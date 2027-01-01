// championship.js — the title run: a three-round bracket up the top of
// the rival ladder (quarterfinal, semifinal, final), each round on a
// different sheet of ice, plus the career record the clubhouse keeps:
// titles lifted, finals reached, and which of the ten rival skips you
// have beaten. Pure state helpers; main.js drives the matches and
// render.js draws the bracket board and the trophy.

import { RIVAL_SKIPS, ICE_SHEETS } from './club.js';

// The bracket: three named rounds against the ladder's three WORLD
// skips, on faster and keener ice each time. Win and advance; lose
// and the run ends where it stands.
export const CHAMPIONSHIP_ROUNDS = [
  { id: 'quarterfinal', label: 'QUARTERFINAL', short: 'QF', rivalIdx: 7, sheetIdx: 1,
    stake: 'beat Ingrid Solberg to reach the last four' },
  { id: 'semifinal', label: 'SEMIFINAL', short: 'SF', rivalIdx: 8, sheetIdx: 4,
    stake: 'Cassian Rook steals ends — protect the house' },
  { id: 'final', label: 'THE FINAL', short: 'F', rivalIdx: 9, sheetIdx: 5,
    stake: 'Marta Vane, the champion, for the club title' },
];

// Three wins lift the trophy; the count is named for the codex copy.
export const CHAMPIONSHIP_WINS_NEEDED = CHAMPIONSHIP_ROUNDS.length;

export function championshipRound(index) {
  return CHAMPIONSHIP_ROUNDS[Math.max(0, Math.min(CHAMPIONSHIP_ROUNDS.length - 1, index))];
}

export function roundRival(round) { return RIVAL_SKIPS[round.rivalIdx]; }
export function roundSheet(round) { return ICE_SHEETS[round.sheetIdx]; }

// A fresh run: no rounds played yet, standing in the quarterfinal.
export function newChampionshipRun() {
  return { active: true, round: 0, results: [], champion: false, eliminated: false };
}

// Record a finished bracket match. Returns what happens next:
// 'advance' (next round), 'champion' (title won) or 'eliminated'.
export function recordChampionshipResult(run, won, scoreFor, scoreAgainst) {
  const round = championshipRound(run.round);
  run.results[run.round] = {
    round: round.label, rival: roundRival(round).name,
    sheet: roundSheet(round).name, won, scoreFor, scoreAgainst,
  };
  if (!won) { run.eliminated = true; run.active = false; return 'eliminated'; }
  if (run.round >= CHAMPIONSHIP_ROUNDS.length - 1) {
    run.champion = true; run.active = false; return 'champion';
  }
  run.round++;
  return 'advance';
}

// The career ledger: every match against a named rival counts, bracket
// or friendly. `beaten` tracks the ten skips one by one for the
// clubhouse wall; titles and finals only come from the bracket.
export function newCareer() {
  return {
    wins: 0, losses: 0, titles: 0, finals: 0,
    beaten: RIVAL_SKIPS.map(() => false),
  };
}

export function recordCareerMatch(career, rivalIdx, won) {
  if (won) {
    career.wins++;
    if (rivalIdx >= 0 && rivalIdx < career.beaten.length) career.beaten[rivalIdx] = true;
  } else {
    career.losses++;
  }
  return career;
}

export function beatenCount(career) {
  return career.beaten.filter(Boolean).length;
}

// One line for the menu and clubhouse: the record at a glance.
export function careerLine(career) {
  const beaten = beatenCount(career);
  return `career ${career.wins}W–${career.losses}L · ${career.titles} title${career.titles === 1 ? '' : 's'} · ` +
    `${career.finals} final${career.finals === 1 ? '' : 's'} · beaten ${beaten}/${RIVAL_SKIPS.length} rival skips`;
}

// The bracket as three board cells for the renderer: each round with
// its rival, sheet, and state — won, lost, live (you stand here),
// or still to come.
export function bracketCells(run) {
  return CHAMPIONSHIP_ROUNDS.map((round, i) => {
    const result = run && run.results ? run.results[i] : null;
    let state = 'upcoming';
    if (result) state = result.won ? 'won' : 'lost';
    else if (run && (run.active || run.champion) && i === run.round) state = 'live';
    else if (run && run.champion) state = 'won';
    return {
      label: round.label, short: round.short,
      rival: roundRival(round).name, club: roundRival(round).club,
      sheet: roundSheet(round).name, stake: round.stake,
      state, result,
    };
  });
}
