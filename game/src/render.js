// All drawing: the starfield, planets, ship, HUD, minimap, mission log,
// title and end screens. Everything is canvas-vector art, no images.

import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

const PANEL = 'rgba(6, 12, 28, 0.78)';
const PANEL_EDGE = 'rgba(110, 150, 220, 0.35)';
const TEXT = '#dce8ff';
const DIM = '#8fa3c8';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(10, 18, 40, 0.9)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(4, (w - 4) * Math.min(1, frac)), h - 4, 4);
    ctx.fill();
  }
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 5);
  ctx.stroke();
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 8, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

export function drawBackground(ctx, camera, world, time) {
  const grad = ctx.createRadialGradient(
    VIEW_WIDTH / 2, VIEW_HEIGHT / 2, 80,
    VIEW_WIDTH / 2, VIEW_HEIGHT / 2, 900,
  );
  grad.addColorStop(0, '#0a1230');
  grad.addColorStop(0.55, '#060a1c');
  grad.addColorStop(1, '#03040a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Nebula blobs, fixed in world space so they scroll with the map.
  const nebulae = [
    [500, 420, 320, 'rgba(80, 60, 160, 0.10)'],
    [1900, 1300, 380, 'rgba(30, 110, 130, 0.10)'],
    [1250, 900, 260, 'rgba(150, 70, 90, 0.07)'],
  ];
  for (const [x, y, r, color] of nebulae) {
    const sx = x - camera.x;
    const sy = y - camera.y;
    const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  }

  // Parallax starfield: nearer layers scroll faster; stars wrap across
  // the viewport so coverage stays uniform wherever the camera sits.
  for (const star of world.stars) {
    const depth = 0.25 + star.layer * 0.25;
    const spanX = VIEW_WIDTH + 40;
    const spanY = VIEW_HEIGHT + 40;
    const vx = (((star.x - camera.x * depth) % spanX) + spanX) % spanX - 20;
    const vy = (((star.y - camera.y * depth) % spanY) + spanY) % spanY - 20;
    const alpha = 0.45 + 0.4 * Math.sin(time * 1.4 + star.twinkle);
    ctx.fillStyle = `rgba(220, 232, 255, ${alpha.toFixed(2)})`;
    ctx.fillRect(vx, vy, star.size, star.size);
  }
}

function drawPlanet(ctx, planet, camera, time) {
  const x = planet.x - camera.x;
  const y = planet.y - camera.y;
  const r = planet.radius;
  if (x < -r - 120 || x > VIEW_WIDTH + r + 120 || y < -r - 120 || y > VIEW_HEIGHT + r + 120) return;

  const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.1);
  glow.addColorStop(0, planet.glow + '55');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 2.1, y - r * 2.1, r * 4.2, r * 4.2);

  if (planet.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = planet.glow + 'aa';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const shade = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  shade.addColorStop(0, planet.glow);
  shade.addColorStop(0.55, planet.color);
  shade.addColorStop(1, '#0a0d18');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface bands for gas giants, craters for rocky worlds.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(x, y + i * r * 0.32, r * 0.9, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.restore();

  if (planet.moons) {
    const ma = planet.moonAngle + time * 0.08;
    const mx = x + Math.cos(ma) * (r + 42);
    const my = y + Math.sin(ma) * (r + 42) * 0.5;
    ctx.fillStyle = '#c8d2e8';
    ctx.beginPath();
    ctx.arc(mx, my, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Survey ring while the ship is in range, and a check when done.
  ctx.strokeStyle = planet.surveyed
    ? 'rgba(120, 230, 150, 0.9)'
    : 'rgba(220, 232, 255, 0.28)';
  ctx.lineWidth = planet.surveyed ? 2.5 : 1.5;
  ctx.setLineDash(planet.surveyed ? [] : [8, 7]);
  ctx.beginPath();
  ctx.arc(x, y, r + 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = TEXT;
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(planet.name, x, y - r - 84);
  ctx.fillStyle = DIM;
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.fillText(
    planet.surveyed ? `SURVEYED · +${planet.value} data` : `${planet.kind} · worth ${planet.value} data`,
    x, y - r - 66,
  );

  if (planet.surveyed) {
    ctx.fillStyle = '#78e696';
    ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText('✓', x, y + 8);
  }
}

function drawShip(ctx, ship, camera, time) {
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);

  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 42) * 5;
    const fg = ctx.createLinearGradient(-14, 0, -14 - flick - 12, 0);
    fg.addColorStop(0, 'rgba(255, 210, 90, 0.95)');
    fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-14 - flick - 12, 0);
    ctx.lineTo(-13, 6);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#dfe9ff';
  ctx.strokeStyle = '#5b7fc4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff9d45';
  ctx.beginPath();
  ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Autopilot waypoint marker.
  if (ship.waypoint) {
    const wx = ship.waypoint.x - camera.x;
    const wy = ship.waypoint.y - camera.y;
    ctx.strokeStyle = 'rgba(120, 200, 255, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(wx, wy, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 14, wy);
    ctx.lineTo(wx + 14, wy);
    ctx.moveTo(wx, wy - 14);
    ctx.lineTo(wx, wy + 14);
    ctx.stroke();
  }
}

function drawHud(ctx, game) {
  const { ship, world, state } = game;
  ctx.fillStyle = PANEL;
  roundRect(ctx, 14, 14, 330, 118, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  roundRect(ctx, 14, 14, 330, 118, 8);
  ctx.stroke();

  ctx.fillStyle = TEXT;
  ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('STARLIGHT SURVEY', 26, 36);

  bar(ctx, 26, 46, 306, 20, ship.fuel / 100, ship.fuel < 25 ? '#e05b4b' : '#4fa8e0', 'FUEL', `${Math.ceil(ship.fuel)}`);
  bar(ctx, 26, 72, 306, 20, ship.hull / 100, ship.hull < 30 ? '#e05b4b' : '#7fce62', 'HULL', `${Math.ceil(ship.hull)}`);
  bar(ctx, 26, 98, 306, 20, game.surveyedCount / 6, '#e8a33d', 'DATA', `${game.data}  ·  ${game.surveyedCount}/6 planets`);

  // Mission clock + objective line.
  ctx.fillStyle = DIM;
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  const mm = String(Math.floor(game.elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(game.elapsed % 60)).padStart(2, '0');
  ctx.fillText(`T+${mm}:${ss}   ·   Survey all 6 planets before fuel runs out`, 26, 152);
  if (state === 'playing' && game.nearestPlanet && !game.nearestPlanet.surveyed && game.nearestPlanet.progress > 0) {
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText(
      `SURVEYING ${game.nearestPlanet.name} — ${Math.floor(game.nearestPlanet.progress)}%  (hold still)`,
      26, 174,
    );
  }
}

function drawMinimap(ctx, game) {
  const w = 196;
  const h = 136;
  const x = VIEW_WIDTH - w - 14;
  const y = 14;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();

  ctx.fillStyle = TEXT;
  ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STAR CHART', x + 10, y + 17);

  const sx = (w - 20) / WORLD_WIDTH;
  const sy = (h - 34) / WORLD_HEIGHT;
  const ox = x + 10;
  const oy = y + 24;
  for (const p of game.world.planets) {
    ctx.fillStyle = p.surveyed ? '#78e696' : p.color;
    ctx.beginPath();
    ctx.arc(ox + p.x * sx, oy + p.y * sy, p.surveyed ? 4 : 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of game.world.anomalies) {
    if (a.found) continue;
    ctx.fillStyle = '#c78bf0';
    ctx.fillRect(ox + a.x * sx - 2, oy + a.y * sy - 2, 4, 4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0a1230';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ox + game.ship.x * sx, oy + game.ship.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = DIM;
  ctx.font = '10px "Segoe UI", Arial, sans-serif';
  ctx.fillText('● planet   ◆ anomaly   ○ you', x + 10, y + h - 8);
}

function drawLog(ctx, game) {
  const entries = game.log.slice(-5);
  if (entries.length === 0) return;
  const w = 430;
  const h = 24 + entries.length * 19;
  const x = 14;
  const y = VIEW_HEIGHT - h - 14;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();

  ctx.fillStyle = '#aebfe0';
  ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MISSION LOG', x + 12, y + 17);
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  entries.forEach((entry, i) => {
    ctx.fillStyle = i === entries.length - 1 ? '#ffe9b0' : '#c4d2ef';
    ctx.fillText(entry, x + 12, y + 38 + i * 19);
  });
}

function drawToasts(ctx, game) {
  ctx.textAlign = 'center';
  game.toasts.forEach((toast, i) => {
    const alpha = Math.min(1, toast.life / 0.6);
    ctx.fillStyle = `rgba(255, 233, 176, ${alpha.toFixed(2)})`;
    ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText(toast.text, VIEW_WIDTH / 2, 210 + i * 26);
  });
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(3, 5, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 64px "Segoe UI", Arial, sans-serif';
  ctx.fillText('STARLIGHT SURVEY', VIEW_WIDTH / 2, 250);
  ctx.fillStyle = TEXT;
  ctx.font = '22px "Segoe UI", Arial, sans-serif';
  ctx.fillText('A deep-field expedition across six uncharted worlds', VIEW_WIDTH / 2, 292);

  ctx.fillStyle = DIM;
  ctx.font = '16px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Pilot your survey ship, hold steady beside each planet to chart it,', VIEW_WIDTH / 2, 360);
  ctx.fillText('gather fuel crystals, dodge the asteroid belt — and mind the anomalies.', VIEW_WIDTH / 2, 386);
  ctx.fillText('Survey all 6 planets before your fuel runs out.', VIEW_WIDTH / 2, 412);

  const pulse = 0.65 + 0.35 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255, 210, 122, ${pulse.toFixed(2)})`;
  ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_WIDTH / 2, 500);

  ctx.fillStyle = DIM;
  ctx.font = '14px "Segoe UI", Arial, sans-serif';
  ctx.fillText('WASD / arrows — thrust      ·      click — autopilot      ·      Space — brake', VIEW_WIDTH / 2, 556);
  ctx.fillText('Seed 7 · six planets · three anomalies · one very patient ship', VIEW_WIDTH / 2, 584);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, game) {
  const won = game.state === 'won';
  ctx.fillStyle = 'rgba(3, 5, 14, 0.62)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#78e696' : '#e05b4b';
  ctx.font = 'bold 52px "Segoe UI", Arial, sans-serif';
  ctx.fillText(won ? 'MISSION COMPLETE' : 'MISSION FAILED', VIEW_WIDTH / 2, 240);
  ctx.fillStyle = TEXT;
  ctx.font = '20px "Segoe UI", Arial, sans-serif';
  ctx.fillText(
    won
      ? 'All six worlds charted. The atlas is yours, Surveyor.'
      : game.endReason ?? 'The expedition is over.',
    VIEW_WIDTH / 2, 282,
  );

  const lines = [
    ['Planets surveyed', `${game.surveyedCount} / 6`],
    ['Data collected', `${game.data} credits`],
    ['Hull remaining', `${Math.ceil(game.ship.hull)}%`],
    ['Fuel remaining', `${Math.ceil(game.ship.fuel)}%`],
    ['Mission time', `${Math.floor(game.elapsed / 60)}:${String(Math.floor(game.elapsed % 60)).padStart(2, '0')}`],
    ['Time bonus', `+${game.timeBonus}`],
    ['FINAL SCORE', `${game.score}`],
  ];
  ctx.font = '17px "Segoe UI", Arial, sans-serif';
  lines.forEach(([label, value], i) => {
    const y = 340 + i * 34;
    const last = i === lines.length - 1;
    ctx.fillStyle = last ? '#ffd27a' : DIM;
    ctx.font = `${last ? 'bold ' : ''}17px "Segoe UI", Arial, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(label, VIEW_WIDTH / 2 - 16, y);
    ctx.fillStyle = last ? '#ffd27a' : TEXT;
    ctx.textAlign = 'left';
    ctx.fillText(value, VIEW_WIDTH / 2 + 16, y);
  });

  ctx.fillStyle = DIM;
  ctx.font = '15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R or click to fly again', VIEW_WIDTH / 2, 620);
  ctx.textAlign = 'left';
}

export function draw(ctx, game, time) {
  const camera = game.camera;
  drawBackground(ctx, camera, game.world, time);

  for (const planet of game.world.planets) drawPlanet(ctx, planet, camera, time);

  for (const crystal of game.world.crystals) {
    if (crystal.taken) continue;
    const x = crystal.x - camera.x;
    const y = crystal.y - camera.y;
    if (x < -20 || x > VIEW_WIDTH + 20 || y < -20 || y > VIEW_HEIGHT + 20) continue;
    const bob = Math.sin(time * 2 + crystal.phase) * 4;
    const s = 9 + Math.sin(time * 3 + crystal.phase) * 1.5;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(time * 0.8 + crystal.phase);
    ctx.fillStyle = '#7fe3ff';
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.7, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (const anomaly of game.world.anomalies) {
    if (anomaly.found) continue;
    const x = anomaly.x - camera.x;
    const y = anomaly.y - camera.y;
    if (x < -60 || x > VIEW_WIDTH + 60 || y < -60 || y > VIEW_HEIGHT + 60) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.4);
    ctx.strokeStyle = '#c78bf0';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 12 + i * 10, 0, Math.PI * 2);
      ctx.globalAlpha = 0.7 - i * 0.2;
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e3c2ff';
    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('? SIGNAL', x, y - 48);
    ctx.textAlign = 'left';
  }

  for (const rock of game.world.asteroids) {
    const x = rock.x - camera.x;
    const y = rock.y - camera.y;
    if (x < -60 || x > VIEW_WIDTH + 60 || y < -60 || y > VIEW_HEIGHT + 60) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#6d5b4a';
    ctx.strokeStyle = '#8d7a66';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    rock.points.forEach(([px, py, k], i) => {
      const vx = px * rock.radius * k;
      const vy = py * rock.radius * k;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawShip(ctx, game.ship, camera, time);

  if (game.state === 'playing' || game.state === 'won' || game.state === 'lost') {
    drawHud(ctx, game);
    drawMinimap(ctx, game);
    drawLog(ctx, game);
    drawToasts(ctx, game);
  }
  if (game.state === 'title') drawTitle(ctx, game, time);
  if (game.state === 'won' || game.state === 'lost') drawEnd(ctx, game);
}
