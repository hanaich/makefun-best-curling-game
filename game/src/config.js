// config.js — every constant of The Last Rock in one place: sheet geometry in
// metres, stone physics, the two clubs, difficulty grades and match shape.
// World space: x runs hack (left) to back line (right), y across the sheet,
// origin on the centre line at the hack. The renderer maps metres to pixels.

export const SHEET = {
  hackX: 0,            // delivery hack
  nearHogX: 5.2,       // stone must be released before here (flavour line)
  farHogX: 14.6,       // a stone that stops short of here is hogged out
  teeX: 19.4,          // centre of the house (the button)
  backX: 21.5,         // back line: fully past it and the stone is gone
  endX: 22.6,          // end of the playable ice
  halfWidth: 3.1,      // side lines at y = +/- halfWidth
  houseR: 1.95,        // outer (12-foot) ring radius, stylised a touch large
  ring8R: 1.3,
  ring4R: 0.65,
  buttonR: 0.24,
  stoneR: 0.3,         // granite radius, exaggerated so stones read on screen
};

export const PHYSICS = {
  friction: 1.05,          // m/s^2 of ice drag on an unswept stone
  sweepFrictionMul: 0.84,  // sweeping cuts the drag: the slide stretches
  sweepCurlMul: 0.32,      // ...and straightens the line while you brush
  curlAccel: 0.078,        // base lateral curl acceleration, m/s^2
  restitution: 0.92,       // stone-on-stone bounciness (granite is lively)
  stopSpeed: 0.045,        // below this a stone is at rest
  spinDecay: 0.25,
};

// Delivery weights the player can dial, as release speed in m/s. The labels
// are the sport's own language: guard weight, draw weight, takeout weight.
export const WEIGHT = { min: 3.4, max: 11.4, guard: 5.85, draw: 6.4, takeout: 9.0 };

export const TEAMS = [
  { id: 0, name: 'EMBER', club: 'Ember CC', colour: '#e2483d', dark: '#8f231c', light: '#ffb3a3' },
  { id: 1, name: 'GLACIER', club: 'Glacier CC', colour: '#2e7fd6', dark: '#174a80', light: '#a9d4ff' },
];

// AI grades: aim/weight error (1 sigma) and how many candidate shots the
// skip bothers to simulate before calling the shot.
export const DIFFICULTIES = [
  { id: 'club', label: 'CLUB', aimSigma: 0.016, weightSigma: 0.34, candidates: 90, blurb: 'a friendly club night' },
  { id: 'provincial', label: 'PROVINCIAL', aimSigma: 0.008, weightSigma: 0.19, candidates: 220, blurb: 'playoff ice, real plans' },
  { id: 'world', label: 'WORLD', aimSigma: 0.0042, weightSigma: 0.105, candidates: 420, blurb: 'the skip reads the ice' },
];

export const MATCH = {
  endsChoices: [4, 6, 8],
  defaultEnds: 6,
  stonesPerEnd: 8,       // per team, alternating, hammer throws last
  freeGuardStones: 5,    // five-rock rule: guards are protected early
};

export const VIEW = { width: 1280, height: 720 };
