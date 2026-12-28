// render.js — everything the eye sees, drawn fresh each frame on one canvas:
// the pebbled sheet from above with its house and lines, granite stones with
// team handles, the brush trail and brooms while sweeping, the predicted
// curl line while aiming, and a club scoreboard that always shows the end,
// the hammer and the score. Overlays (menu, help, end summary, trophy) live
// here too. It reads game state; it never changes it, except publishing the
// clickable button rectangles for the input layer.

import { SHEET, TEAMS, WEIGHT, DIFFICULTIES } from './config.js';
import { weightLabel } from './input.js';
import { shotRock, inHouse } from './rules.js';

export const SCALE = 48;                 // pixels per metre, uniform
const ORIGIN_X = 128;                    // screen x of the hack (world x=0)
const ORIGIN_Y = 322;                    // screen y of the centre line
export function worldToScreen(x, y) {
  return { x: ORIGIN_X + x * SCALE, y: ORIGIN_Y - y * SCALE };
}
export function screenToWorld(px, py) {
  return { x: (px - ORIGIN_X) / SCALE, y: (ORIGIN_Y - py) / SCALE };
}

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
let pebblePattern = null;

function makePebble(ctx) {
  // Pebbled ice: thousands of frozen droplets, seeded so it never shimmers.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 256;
  const g = tile.getContext('2d');
  g.fillStyle = '#dcebf5'; g.fillRect(0, 0, 256, 256);
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 1700; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 0.7 + rnd() * 1.7;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.34)' : 'rgba(150,180,205,0.20)';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  pebblePattern = ctx.createPattern(tile, 'repeat');
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function text(g, str, x, y, size, colour, align = 'left', weight = 700) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.fillStyle = colour;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

export function createRenderer(canvas) {
  const g = canvas.getContext('2d');
  makePebble(g);

  function button(game, id, x, y, w, h, label, opts = {}) {
    const hover = game.hover && game.hover.x >= x && game.hover.x <= x + w &&
      game.hover.y >= y && game.hover.y <= y + h;
    g.fillStyle = opts.fill || (hover ? '#2c4a63' : '#1d3448');
    roundRect(g, x, y, w, h, 10); g.fill();
    g.strokeStyle = opts.stroke || 'rgba(160,200,230,0.5)';
    g.lineWidth = opts.active ? 3 : 1.5;
    if (opts.active) g.strokeStyle = '#ffd166';
    roundRect(g, x, y, w, h, 10); g.stroke();
    text(g, label, x + w / 2, y + h / 2 + 1, opts.size || 17, opts.colour || '#eaf4fc', 'center', 800);
    game.buttons.push({ id, x, y, w, h });
  }

  function drawBackdrop() {
    const grad = g.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, '#0d1b28');
    grad.addColorStop(0.55, '#12293d');
    grad.addColorStop(1, '#0a1622');
    g.fillStyle = grad; g.fillRect(0, 0, 1280, 720);
    // Timber boards of the club room behind the sheet.
    g.fillStyle = 'rgba(120,82,50,0.16)';
    for (let x = 0; x < 1280; x += 86) g.fillRect(x, 0, 3, 720);
  }

  function drawSheet(game) {
    const tl = worldToScreen(-1.55, SHEET.halfWidth + 0.42);
    const br = worldToScreen(SHEET.endX + 0.55, -SHEET.halfWidth - 0.42);
    // Ice slab with a soft shadow on the boards.
    g.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(g, tl.x + 6, tl.y + 10, br.x - tl.x, br.y - tl.y, 18); g.fill();
    g.save();
    roundRect(g, tl.x, tl.y, br.x - tl.x, br.y - tl.y, 18); g.clip();
    g.fillStyle = pebblePattern; g.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
    const sheen = g.createLinearGradient(tl.x, tl.y, br.x, br.y);
    sheen.addColorStop(0, 'rgba(255,255,255,0.20)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(90,140,190,0.16)');
    g.fillStyle = sheen; g.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
    // Free guard zone tint between far hog and tee, outside the house.
    const fgA = worldToScreen(SHEET.farHogX, SHEET.halfWidth);
    const fgB = worldToScreen(SHEET.teeX, -SHEET.halfWidth);
    g.fillStyle = 'rgba(255,209,102,0.13)';
    g.fillRect(fgA.x, fgA.y, fgB.x - fgA.x, fgB.y - fgA.y);
    drawHouse();
    drawLines(game);
    g.restore();
    g.strokeStyle = 'rgba(190,220,245,0.65)'; g.lineWidth = 2;
    roundRect(g, tl.x, tl.y, br.x - tl.x, br.y - tl.y, 18); g.stroke();
    const fg = worldToScreen((SHEET.farHogX + SHEET.teeX) / 2, SHEET.halfWidth - 0.18);
    text(g, 'FREE GUARD ZONE', fg.x, fg.y, 11, 'rgba(120,90,20,0.75)', 'center', 800);
  }

  function ring(r, colour) {
    const c = worldToScreen(SHEET.teeX, 0);
    g.fillStyle = colour;
    g.beginPath(); g.arc(c.x, c.y, r * SCALE, 0, Math.PI * 2); g.fill();
  }

  function drawHouse() {
    ring(SHEET.houseR, '#2e6db4');       // 12-foot
    ring(SHEET.ring8R, '#f4f9fd');       // 8-foot
    ring(SHEET.ring4R, '#d64541');       // 4-foot
    ring(SHEET.buttonR, '#f4f9fd');      // button
    const c = worldToScreen(SHEET.teeX, 0);
    g.fillStyle = '#2e6db4';
    g.beginPath(); g.arc(c.x, c.y, 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(20,50,80,0.35)'; g.lineWidth = 1.5;
    for (const r of [SHEET.houseR, SHEET.ring8R, SHEET.ring4R, SHEET.buttonR]) {
      g.beginPath(); g.arc(c.x, c.y, r * SCALE, 0, Math.PI * 2); g.stroke();
    }
  }

  function vLine(x, colour, width, dash = []) {
    const a = worldToScreen(x, SHEET.halfWidth);
    const b = worldToScreen(x, -SHEET.halfWidth);
    g.strokeStyle = colour; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    g.setLineDash([]);
  }

  function drawLines(game) {
    // Centre line and tee line.
    const c1 = worldToScreen(-1.4, 0), c2 = worldToScreen(SHEET.endX + 0.4, 0);
    g.strokeStyle = 'rgba(70,110,150,0.5)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(c1.x, c1.y); g.lineTo(c2.x, c2.y); g.stroke();
    vLine(SHEET.teeX, 'rgba(70,110,150,0.55)', 2);
    vLine(SHEET.nearHogX, 'rgba(214,69,65,0.75)', 7);
    vLine(SHEET.farHogX, 'rgba(214,69,65,0.9)', 9);
    vLine(SHEET.backX, 'rgba(70,110,150,0.8)', 3);
    // Side lines.
    for (const y of [SHEET.halfWidth, -SHEET.halfWidth]) {
      const a = worldToScreen(-1.4, y), b = worldToScreen(SHEET.endX + 0.4, y);
      g.strokeStyle = 'rgba(70,110,150,0.7)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
    // The hack: two rubber footholds where the delivery starts.
    for (const dy of [-0.32, 0.32]) {
      const p = worldToScreen(SHEET.hackX - 0.35, dy);
      g.fillStyle = '#24313d';
      roundRect(g, p.x - 16, p.y - 6, 32, 12, 5); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(p.x - 12, p.y - 2, 24, 2);
    }
    const hog = worldToScreen(SHEET.farHogX, -SHEET.halfWidth + 0.22);
    text(g, 'HOG LINE', hog.x, hog.y, 11, 'rgba(150,40,35,0.8)', 'center', 800);
    if (game.screen === 'aim' && game.turnTeam === 0) {
      const hint = worldToScreen(SHEET.hackX + 1.6, -SHEET.halfWidth + 0.25);
      text(g, 'you deliver from the hack →', hint.x, hint.y, 13, 'rgba(40,70,100,0.75)', 'left', 700);
    }
  }

  function drawStone(s, game, ghost = false) {
    const p = worldToScreen(s.x, s.y);
    const r = SHEET.stoneR * SCALE;
    const team = TEAMS[s.team];
    g.save();
    if (ghost) g.globalAlpha = 0.45;
    // Shadow, granite body, running band.
    g.fillStyle = 'rgba(20,40,60,0.30)';
    g.beginPath(); g.ellipse(p.x + 3, p.y + 5, r, r * 0.92, 0, 0, Math.PI * 2); g.fill();
    const body = g.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.2, p.x, p.y, r);
    body.addColorStop(0, '#f2f5f7');
    body.addColorStop(0.55, '#b9c4cc');
    body.addColorStop(1, '#77858f');
    g.fillStyle = body;
    g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(40,55,68,0.55)'; g.lineWidth = 1.6; g.stroke();
    g.strokeStyle = 'rgba(90,105,118,0.6)'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(p.x, p.y, r * 0.82, 0, Math.PI * 2); g.stroke();
    // Team handle: coloured cap and grip, rotated by the stone's spin so
    // the curl direction is readable while it slides.
    const rot = s.rot || 0;
    g.translate(p.x, p.y); g.rotate(rot);
    g.fillStyle = team.colour;
    g.beginPath(); g.arc(0, 0, r * 0.58, 0, Math.PI * 2); g.fill();
    g.strokeStyle = team.dark; g.lineWidth = 2; g.stroke();
    g.fillStyle = team.dark;
    roundRect(g, -r * 0.52, -r * 0.16, r * 1.04, r * 0.32, r * 0.16); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    roundRect(g, -r * 0.52, -r * 0.16, r * 1.04, r * 0.12, r * 0.06); g.fill();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(r * 0.34, 0, 2.6, 0, Math.PI * 2); g.fill();
    g.restore();
    // Shot rock wears a gold halo so the state of the end reads at a glance.
    if (!ghost && game.shotStone === s) {
      const pulse = 3 + Math.sin(game.time * 4) * 1.6;
      g.strokeStyle = '#f5b921'; g.lineWidth = 3;
      g.beginPath(); g.arc(p.x, p.y, r + pulse, 0, Math.PI * 2); g.stroke();
      text(g, 'SHOT', p.x, p.y - r - 13, 11, '#8a6108', 'center', 900);
    }
  }

  function drawBrushTrail(game) {
    // The swept path: a bright polished streak the brushes leave behind.
    if (game.brushTrail.length > 1) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [width, colour] of [[46, 'rgba(110,200,240,0.30)'], [28, 'rgba(190,240,255,0.55)'], [12, 'rgba(255,255,255,0.85)']]) {
        g.strokeStyle = colour; g.lineWidth = width;
        g.beginPath();
        game.brushTrail.forEach((pt, i) => {
          const p = worldToScreen(pt.x, pt.y);
          if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
        });
        g.stroke();
      }
    }
    // Two brooms working in front of the stone while sweeping.
    const s = game.delivered;
    if (game.sweeping && s && s.moving && !s.out) {
      const v = Math.hypot(s.vx, s.vy) || 1;
      const fx = s.vx / v, fy = s.vy / v;
      for (const side of [-1, 1]) {
        const bob = Math.sin(game.time * 26 + side * 2.2) * 0.09;
        const bx = s.x + fx * (0.52 + bob) - fy * side * 0.34;
        const by = s.y + fy * (0.52 + bob) + fx * side * 0.34;
        const p = worldToScreen(bx, by);
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.atan2(-fy, fx) + side * 0.5 + Math.sin(game.time * 26 + side) * 0.16);
        g.fillStyle = '#8a5a33';
        g.fillRect(-4, -34, 7, 36);                    // handle
        g.fillStyle = side < 0 ? TEAMS[0].colour : TEAMS[1].colour;
        roundRect(g, -17, -4, 34, 13, 4); g.fill();    // brush head
        g.strokeStyle = 'rgba(240,240,220,0.9)'; g.lineWidth = 1.4;
        for (let i = -14; i <= 14; i += 4) {
          g.beginPath(); g.moveTo(i, 9); g.lineTo(i + 2, 16); g.stroke();
        }
        g.restore();
        // Ice spray kicked up by the brush.
        g.fillStyle = 'rgba(255,255,255,0.75)';
        for (let i = 0; i < 5; i++) {
          const a = game.time * 13 + i * 1.7 + side;
          g.beginPath();
          g.arc(p.x + Math.cos(a) * 16, p.y + Math.sin(a) * 9 + 6, 1.8, 0, Math.PI * 2);
          g.fill();
        }
      }
      const label = worldToScreen(s.x, s.y + 0.85);
      text(g, 'SWEEPING!', label.x, label.y, 15, '#0b5f7a', 'center', 900);
    }
  }

  function drawTraces(game) {
    if (game.lastTrace && game.lastTrace.length > 1) {
      g.strokeStyle = 'rgba(60,90,120,0.4)'; g.lineWidth = 2.5; g.setLineDash([2, 7]);
      g.beginPath();
      game.lastTrace.forEach((pt, i) => {
        const p = worldToScreen(pt.x, pt.y);
        if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
      });
      g.stroke(); g.setLineDash([]);
    }
    // Predicted line while aiming: the curl made visible before you throw.
    if (game.screen === 'aim' && game.predicted) {
      const pts = game.predicted.trace;
      g.strokeStyle = 'rgba(8,90,120,0.9)'; g.lineWidth = 4.5; g.setLineDash([1, 10]);
      g.lineCap = 'round';
      g.beginPath();
      pts.forEach((pt, i) => {
        const p = worldToScreen(pt.x, pt.y);
        if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
      });
      g.stroke(); g.setLineDash([]);
      const rest = game.predicted.shot;
      if (!rest.out) drawStone({ ...rest, team: game.turnTeam, rot: 0 }, game, true);
      // The skip's broom marks the aim point on the ice.
      const aimPt = worldToScreen(
        SHEET.hackX + Math.cos(game.aim.angle) * 17.5,
        Math.sin(game.aim.angle) * 17.5);
      g.save();
      g.translate(aimPt.x, aimPt.y); g.rotate(-game.aim.angle);
      g.fillStyle = '#8a5a33'; g.fillRect(-3, -40, 6, 42);
      g.fillStyle = TEAMS[game.turnTeam].colour;
      roundRect(g, -16, -3, 32, 12, 4); g.fill();
      g.restore();
      text(g, 'broom', aimPt.x, aimPt.y + 24, 11, 'rgba(40,70,100,0.8)', 'center', 800);
    }
    // Replay ghost: the last delivery retraced at the press of R.
    if (game.replay && game.replay.trace.length > 1) {
      const pts = game.replay.trace;
      const idx = Math.min(pts.length - 1, Math.floor(game.replay.t * pts.length));
      const pt = pts[idx];
      drawStone({ team: game.replay.team, x: pt.x, y: pt.y, rot: game.replay.t * 6 }, game, true);
      const label = worldToScreen(pt.x, pt.y + 0.8);
      text(g, 'REPLAY', label.x, label.y, 12, 'rgba(40,70,100,0.85)', 'center', 900);
    }
  }

  // Impact rings where granite met granite, drawn over the stones.
  function drawImpactFx(game) {
    for (const ringFx of game.impactFx) {
      const p = worldToScreen(ringFx.x, ringFx.y);
      const t = (game.time - ringFx.at) / 0.55;
      if (t > 1) continue;
      g.strokeStyle = `rgba(245,150,20,${0.95 * (1 - t)})`;
      g.lineWidth = 5 - t * 2.5;
      g.beginPath(); g.arc(p.x, p.y, 16 + t * 52, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = `rgba(255,220,120,${0.8 * (1 - t)})`;
      g.lineWidth = 2.5;
      g.beginPath(); g.arc(p.x, p.y, 8 + t * 30, 0, Math.PI * 2); g.stroke();
    }
  }

  function drawHammerIcon(x, y, colour, scale = 1) {
    g.save(); g.translate(x, y); g.scale(scale, scale); g.rotate(-0.5);
    g.fillStyle = '#a9743f'; g.fillRect(-3, -4, 6, 26);
    g.fillStyle = colour; roundRect(g, -15, -17, 30, 14, 4); g.fill();
    g.restore();
  }

  function drawScoreboard(game) {
    // Club board across the top: end, hammer, score — always on screen.
    g.fillStyle = 'rgba(10,24,38,0.92)';
    roundRect(g, 24, 14, 1232, 88, 14); g.fill();
    g.strokeStyle = 'rgba(150,195,230,0.4)'; g.lineWidth = 1.5;
    roundRect(g, 24, 14, 1232, 88, 14); g.stroke();
    text(g, 'THE LAST ROCK', 48, 40, 21, '#ffd166', 'left', 900);
    text(g, 'curling club championship', 48, 66, 13, '#9fc3de', 'left', 600);
    // Ember side
    text(g, 'EMBER (you)', 330, 36, 16, TEAMS[0].light, 'center', 900);
    text(g, String(game.scores[0]), 330, 72, 40, '#ffffff', 'center', 900);
    if (game.hammer === 0) { drawHammerIcon(408, 52, TEAMS[0].colour); text(g, 'HAMMER', 408, 84, 10, '#ffd166', 'center', 900); }
    // Centre: end
    g.fillStyle = 'rgba(255,209,102,0.14)';
    roundRect(g, 548, 24, 184, 68, 10); g.fill();
    text(g, game.extraEnd ? 'EXTRA END' : `END ${game.end} / ${game.endsTotal}`, 640, 46, 24, '#ffd166', 'center', 900);
    const shot = shotRock(game.stones);
    text(g, shot ? `${TEAMS[shot.team].name} lying ${shot.count}` : 'house is empty',
      640, 76, 15, '#eaf4fc', 'center', 700);
    // Glacier side
    text(g, 'GLACIER (AI)', 950, 36, 16, TEAMS[1].light, 'center', 900);
    text(g, String(game.scores[1]), 950, 72, 40, '#ffffff', 'center', 900);
    if (game.hammer === 1) { drawHammerIcon(872, 52, TEAMS[1].colour); text(g, 'HAMMER', 872, 84, 10, '#ffd166', 'center', 900); }
    // Stones remaining pips under each score.
    for (const team of [0, 1]) {
      const centreX = team === 0 ? 330 : 950;
      for (let i = 0; i < 8; i++) {
        const thrown = i < game.thrownBy[team];
        g.fillStyle = thrown ? 'rgba(255,255,255,0.16)' : TEAMS[team].colour;
        g.beginPath(); g.arc(centreX - 52 + i * 15, 93, 5, 0, Math.PI * 2); g.fill();
      }
    }
    text(g, DIFFICULTIES[game.difficultyIdx].label, 1232, 40, 15, '#9fc3de', 'right', 900);
    text(g, game.muted ? 'muted (M)' : 'sound on (M)', 1232, 66, 12, '#7fa6c4', 'right', 600);
  }

  function drawControlBar(game) {
    g.fillStyle = 'rgba(10,24,38,0.92)';
    roundRect(g, 24, 512, 1232, 194, 14); g.fill();
    g.strokeStyle = 'rgba(150,195,230,0.4)'; g.lineWidth = 1.5;
    roundRect(g, 24, 512, 1232, 194, 14); g.stroke();
    // Commentary / instruction line.
    text(g, game.headline, 48, 540, 21, '#ffffff', 'left', 800);
    text(g, game.subline, 48, 568, 15, '#b9d6ec', 'left', 600);
    if (game.screen === 'aim') drawAimControls(game);
    else if (game.screen === 'slide') drawSlideControls(game);
    else drawIdleControls(game);
  }

  function drawAimControls(game) {
    // Weight meter with the sport's zones marked.
    const x = 48, y = 622, w = 560, h = 26;
    const frac = (game.aim.weight - WEIGHT.min) / (WEIGHT.max - WEIGHT.min);
    const zones = [
      [WEIGHT.min, 5.35, '#7fb069', 'GUARD'], [5.35, 5.95, '#a8c686', 'soft'],
      [5.95, 6.85, '#ffd166', 'DRAW'], [6.85, 8.0, '#f4a259', 'firm'],
      [8.0, 9.6, '#e2483d', 'TAKEOUT'], [9.6, WEIGHT.max, '#9d2c2c', 'PEEL'],
    ];
    for (const [a, b, colour, label] of zones) {
      const zx = x + (a - WEIGHT.min) / (WEIGHT.max - WEIGHT.min) * w;
      const zw = (b - a) / (WEIGHT.max - WEIGHT.min) * w;
      g.fillStyle = colour;
      g.fillRect(zx, y, zw, h);
      text(g, label, zx + zw / 2, y + h + 14, 11, '#cfe6f7', 'center', 800);
    }
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.5;
    roundRect(g, x, y, w, h, 6); g.stroke();
    const mx = x + frac * w;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(mx - 8, y - 8); g.lineTo(mx + 8, y - 8); g.lineTo(mx, y + 2); g.closePath(); g.fill();
    g.fillRect(mx - 2, y, 4, h);
    text(g, `WEIGHT  ${weightLabel(game.aim.weight)}`, x, y - 18, 15, '#ffd166', 'left', 900);
    text(g, 'W/S or wheel', x + w, y - 18, 12, '#7fa6c4', 'right', 600);
    // Handle turn picker: which way the stone will curl.
    text(g, 'HANDLE TURN (curl)', 648, 604, 13, '#9fc3de', 'left', 800);
    button(game, 'turn-left', 648, 618, 118, 44, '⟲ curls left', { active: game.aim.turn === 1, size: 15 });
    button(game, 'turn-right', 776, 618, 118, 44, 'curls right ⟳', { active: game.aim.turn === -1, size: 15 });
    text(g, 'A / D', 648, 682, 12, '#7fa6c4', 'left', 600);
    button(game, 'deliver', 946, 592, 286, 74, 'DELIVER  (SPACE)', {
      fill: '#b5342c', stroke: '#ffb3a3', size: 24, colour: '#ffffff',
    });
    text(g, 'mouse aims the broom · Q/E fine aim', 1089, 686, 12, '#7fa6c4', 'center', 600);
  }

  function drawSlideControls(game) {
    const s = game.delivered;
    const speed = s ? Math.hypot(s.vx, s.vy) : 0;
    text(g, game.turnTeam === 0 ? 'YOUR STONE IS SLIDING' : 'GLACIER STONE SLIDING',
      48, 612, 17, '#ffd166', 'left', 900);
    // Speed bar: feel the weight you threw.
    const x = 48, y = 634, w = 520;
    g.fillStyle = 'rgba(255,255,255,0.14)'; roundRect(g, x, y, w, 18, 8); g.fill();
    g.fillStyle = '#6ec1e4';
    roundRect(g, x, y, w * Math.min(1, speed / WEIGHT.max), 18, 8); g.fill();
    text(g, `${speed.toFixed(1)} m/s`, x + w + 14, y + 9, 15, '#eaf4fc', 'left', 800);
    if (game.turnTeam === 0) {
      button(game, 'sweep', 700, 592, 250, 74, game.sweeping ? 'SWEEPING!' : 'HOLD TO SWEEP', {
        fill: game.sweeping ? '#0b7a99' : '#1d4a63', size: 21, colour: '#ffffff',
      });
      text(g, 'hold SPACE / mouse: brushes stretch the slide, straighten the curl',
        825, 686, 12.5, '#9fc3de', 'center', 600);
    } else {
      text(g, game.aiCall ? `skip calls: ${game.aiCall}` : '', 700, 620, 17, '#b9d6ec', 'left', 700);
      text(g, 'F = fast-forward', 700, 652, 13, '#7fa6c4', 'left', 600);
    }
    button(game, 'ff', 1090, 612, 142, 46, game.fastForward ? '1× speed' : '2× speed (F)', { size: 15 });
  }

  function drawIdleControls(game) {
    button(game, 'help', 48, 612, 170, 50, 'HOW TO PLAY (H)', { size: 15 });
    button(game, 'restart', 234, 612, 170, 50, 'NEW MATCH (N)', { size: 15 });
    button(game, 'pause', 420, 612, 150, 50, game.paused ? 'RESUME (P)' : 'PAUSE (P)', { size: 15 });
    const st = game.stats;
    text(g, `your takeouts ${st.takeoutsMade}/${st.takeoutsTried} · draws in house ${st.drawsIn}/${st.drawsTried} · best end +${st.bestEnd}`,
      48, 686, 14, '#9fc3de', 'left', 600);
  }

  function panel(x, y, w, h) {
    g.fillStyle = 'rgba(8,20,33,0.94)';
    roundRect(g, x, y, w, h, 18); g.fill();
    g.strokeStyle = 'rgba(255,209,102,0.55)'; g.lineWidth = 2;
    roundRect(g, x, y, w, h, 18); g.stroke();
  }

  function drawMenu(game) {
    g.fillStyle = 'rgba(5,14,24,0.55)'; g.fillRect(0, 0, 1280, 720);
    panel(290, 96, 700, 528);
    text(g, 'THE LAST ROCK', 640, 168, 58, '#ffd166', 'center', 900);
    text(g, 'a curling club championship', 640, 210, 20, '#b9d6ec', 'center', 600);
    // Two stones flanking the title.
    drawStone({ team: 0, x: 4.2, y: 2.35, rot: 0.4 }, game);
    drawStone({ team: 1, x: 18.6, y: 2.35, rot: -0.5 }, game);
    text(g, 'You skip Ember CC against the Glacier skip, who reads the ice', 640, 252, 16.5, '#eaf4fc', 'center', 600);
    text(g, 'and simulates every shot before calling it. Eight stones a side,', 640, 276, 16.5, '#eaf4fc', 'center', 600);
    text(g, 'hammer last, guards protected for five rocks. Win more ends.', 640, 300, 16.5, '#eaf4fc', 'center', 600);
    text(g, 'MATCH LENGTH', 640, 344, 13, '#9fc3de', 'center', 800);
    [4, 6, 8].forEach((n, i) => {
      button(game, `ends-${n}`, 470 + i * 122, 360, 106, 46, `${n} ends`, { active: game.endsTotal === n, size: 17 });
    });
    text(g, 'GLACIER SKIP', 640, 438, 13, '#9fc3de', 'center', 800);
    DIFFICULTIES.forEach((d, i) => {
      button(game, `diff-${i}`, 352 + i * 198, 454, 182, 46, d.label, { active: game.difficultyIdx === i, size: 16 });
    });
    text(g, DIFFICULTIES[game.difficultyIdx].blurb, 640, 522, 14, '#7fa6c4', 'center', 600);
    button(game, 'start', 470, 544, 340, 60, 'STEP ON THE ICE', {
      fill: '#b5342c', stroke: '#ffb3a3', size: 22, colour: '#ffffff',
    });
  }

  function drawHelp(game) {
    g.fillStyle = 'rgba(5,14,24,0.72)'; g.fillRect(0, 0, 1280, 720);
    panel(240, 70, 800, 580);
    text(g, 'HOW TO PLAY', 640, 118, 34, '#ffd166', 'center', 900);
    const lines = [
      ['AIM', 'Move the mouse to place the skip’s broom. Q/E nudge. The dotted line is the curl your stone will take.'],
      ['WEIGHT', 'W/S or mouse wheel. Guard weight stops in front, draw weight reaches the house, takeout weight removes stones.'],
      ['HANDLE', 'A/D choose the turn. The stone curls that way, harder as it slows. Aim wide and let it bend in.'],
      ['DELIVER', 'SPACE or the red button. Then HOLD space/mouse to sweep: brushes stretch the slide and straighten the curl.'],
      ['SCORING', 'Only the team closest to the button scores — one point per stone nearer than the opponent’s best.'],
      ['HAMMER', 'Last stone of the end. Score and you give it up; blank the end (0–0) and you keep it.'],
      ['FIVE-ROCK RULE', 'For the first five stones, guards in the gold zone cannot be removed. Peel them after that.'],
      ['HOG LINE', 'Your stone must cross the far red hog line or it is removed. Through the back line is gone too.'],
      ['KEYS', 'F fast-forward · R replay last shot · P pause · H help · M mute · N new match'],
    ];
    lines.forEach(([head, body], i) => {
      const y = 168 + i * 50;
      text(g, head, 292, y, 15, '#ffd166', 'left', 900);
      text(g, body, 292, y + 21, 14.5, '#eaf4fc', 'left', 500);
    });
    button(game, 'close-help', 530, 596, 220, 44, 'BACK TO THE ICE', { size: 16 });
  }

  function drawScoreTable(game, cx, cy) {
    // The traditional club board: one column per end, hammer marked.
    const ends = Math.max(game.endsTotal, game.endScores[0].length);
    const cw = 52, x0 = cx - (ends * cw + 130) / 2;
    text(g, '', x0, cy, 14, '#fff');
    for (let e = 0; e < ends; e++) {
      text(g, String(e + 1), x0 + 130 + e * cw + cw / 2, cy, 14, '#9fc3de', 'center', 800);
    }
    text(g, 'TOTAL', x0 + 130 + ends * cw + 34, cy, 13, '#9fc3de', 'center', 800);
    for (const team of [0, 1]) {
      const y = cy + 34 + team * 40;
      g.fillStyle = TEAMS[team].colour;
      g.beginPath(); g.arc(x0 + 16, y, 9, 0, Math.PI * 2); g.fill();
      text(g, TEAMS[team].name, x0 + 34, y, 16, '#ffffff', 'left', 900);
      for (let e = 0; e < ends; e++) {
        const v = game.endScores[team][e];
        const cellX = x0 + 130 + e * cw;
        g.strokeStyle = 'rgba(150,195,230,0.35)'; g.lineWidth = 1;
        roundRect(g, cellX + 3, y - 17, cw - 6, 34, 6); g.stroke();
        if (v !== undefined) {
          text(g, v === 0 ? '–' : String(v), cellX + cw / 2, y, 19,
            v > 0 ? '#ffd166' : '#7fa6c4', 'center', 900);
        }
        if (game.hammerByEnd[e] === team) drawHammerIcon(cellX + cw - 9, y - 13, TEAMS[team].colour, 0.55);
      }
      text(g, String(game.scores[team]), x0 + 130 + ends * cw + 34, y, 24, '#ffffff', 'center', 900);
    }
  }

  function drawEndSummary(game) {
    g.fillStyle = 'rgba(5,14,24,0.55)'; g.fillRect(0, 0, 1280, 720);
    panel(250, 150, 780, 400);
    const r = game.lastEndResult;
    const title = r.points === 0 ? `END ${r.end} BLANKED`
      : `${TEAMS[r.team].name} SCORE ${r.points}`;
    text(g, title, 640, 208, 40, r.team === 0 ? '#ffb3a3' : r.team === 1 ? '#a9d4ff' : '#ffd166', 'center', 900);
    text(g, r.note, 640, 248, 17, '#eaf4fc', 'center', 600);
    drawScoreTable(game, 640, 306);
    text(g, `hammer next end: ${TEAMS[game.hammer].name}`, 640, 452, 16, '#ffd166', 'center', 800);
    button(game, 'next-end', 480, 478, 320, 54, game.matchOver ? 'SEE THE RESULT' : `START END ${game.end}`, {
      fill: '#b5342c', stroke: '#ffb3a3', size: 20, colour: '#ffffff',
    });
  }

  function drawMatchEnd(game) {
    g.fillStyle = 'rgba(5,14,24,0.6)'; g.fillRect(0, 0, 1280, 720);
    panel(250, 130, 780, 460);
    const won = game.scores[0] > game.scores[1];
    text(g, won ? 'EMBER TAKE THE CLUB TITLE!' : 'GLACIER KEEP THE TROPHY',
      640, 196, 38, won ? '#ffd166' : '#a9d4ff', 'center', 900);
    text(g, `final score  ${game.scores[0]} — ${game.scores[1]}`, 640, 240, 22, '#ffffff', 'center', 800);
    // A little trophy of stacked stones.
    drawStone({ team: won ? 0 : 1, x: 10.6, y: 2.1, rot: 0.3 }, game);
    drawStone({ team: won ? 0 : 1, x: 10.6, y: 1.35, rot: -0.4 }, game);
    drawScoreTable(game, 640, 330);
    const st = game.stats;
    text(g, `takeouts ${st.takeoutsMade}/${st.takeoutsTried} · draws in the house ${st.drawsIn}/${st.drawsTried} · biggest end +${st.bestEnd}`,
      640, 486, 15, '#9fc3de', 'center', 600);
    button(game, 'again', 470, 512, 340, 56, 'PLAY ANOTHER MATCH', {
      fill: '#b5342c', stroke: '#ffb3a3', size: 20, colour: '#ffffff',
    });
  }

  function draw(game) {
    game.buttons = [];
    drawBackdrop();
    drawSheet(game);
    drawTraces(game);
    drawBrushTrail(game);
    const sorted = [...game.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
    for (const s of sorted) drawStone(s, game);
    drawImpactFx(game);
    if (game.screen === 'aim' && game.turnTeam === 0) {
      drawStone({ team: 0, x: SHEET.hackX, y: 0, rot: game.aim.turn * 0.5 }, game);
    }
    if (game.banner && game.time < game.banner.until) {
      const a = Math.min(1, (game.banner.until - game.time) / 0.4);
      g.save(); g.globalAlpha = a;
      g.font = `900 30px ${FONT}`;
      const w = g.measureText(game.banner.text).width + 44;
      g.fillStyle = 'rgba(10,24,38,0.88)';
      roundRect(g, 640 - w / 2, 108, w, 42, 21); g.fill();
      g.strokeStyle = 'rgba(255,209,102,0.7)'; g.lineWidth = 1.5;
      roundRect(g, 640 - w / 2, 108, w, 42, 21); g.stroke();
      text(g, game.banner.text, 640, 130, 30, '#ffd166', 'center', 900);
      g.restore();
    }
    drawScoreboard(game);
    drawControlBar(game);
    if (game.screen === 'menu') drawMenu(game);
    if (game.showHelp) drawHelp(game);
    if (game.screen === 'endSummary') drawEndSummary(game);
    if (game.screen === 'matchEnd') drawMatchEnd(game);
    if (game.paused && game.screen !== 'menu') {
      g.fillStyle = 'rgba(5,14,24,0.6)'; g.fillRect(0, 0, 1280, 720);
      text(g, 'PAUSED', 640, 340, 48, '#ffd166', 'center', 900);
      text(g, 'P to resume', 640, 388, 18, '#eaf4fc', 'center', 600);
    }
  }

  return { draw };
}
