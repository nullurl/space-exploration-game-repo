// Starlight Survey — game loop, physics, surveying, scoring.
// Runs as an ES module from game/index.html. No network, no libraries.

import { buildWorld, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { createInput } from './input.js';
import { draw, VIEW_WIDTH, VIEW_HEIGHT } from './render.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedText = params.get('seed') ?? '7';
const shot = params.get('shot'); // start | play | end — screenshot staging

const THRUST = 260;
const MAX_SPEED = 330;
const DRAG = 0.55;
const SURVEY_RANGE = 72;
const SURVEY_TIME = 2.6;

const game = {
  state: 'title',
  world: buildWorld(seedText),
  ship: null,
  camera: { x: 0, y: 0 },
  elapsed: 0,
  data: 0,
  surveyedCount: 0,
  nearestPlanet: null,
  log: [],
  toasts: [],
  score: 0,
  timeBonus: 0,
  endReason: '',
};

function resetShip() {
  return {
    x: 300,
    y: 900,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: 100,
    hull: 100,
    thrusting: false,
    waypoint: null,
    invulnerable: 0,
  };
}

game.ship = resetShip();

function stamp() {
  const mm = String(Math.floor(game.elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(game.elapsed % 60)).padStart(2, '0');
  return `T+${mm}:${ss}`;
}

function addLog(text) {
  game.log.push(`${stamp()} — ${text}`);
  if (game.log.length > 40) game.log.shift();
}

function addToast(text) {
  game.toasts.push({ text, life: 2.6 });
  if (game.toasts.length > 3) game.toasts.shift();
}

// Tiny WebAudio blips, created lazily on the first user gesture.
let audioCtx = null;
function blip(freq, dur = 0.12, type = 'sine', gain = 0.05) {
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.value = gain;
    osc.connect(amp);
    amp.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // Sound is garnish; a game with no audio still plays.
  }
}

function startGame() {
  if (game.state !== 'title') return;
  game.state = 'playing';
  game.elapsed = 0;
  game.data = 0;
  game.surveyedCount = 0;
  game.log = [];
  game.toasts = [];
  game.ship = resetShip();
  for (const p of game.world.planets) {
    p.surveyed = false;
    p.progress = 0;
  }
  for (const c of game.world.crystals) c.taken = false;
  for (const a of game.world.anomalies) a.found = false;
  addLog('Launch confirmed. Chart all six worlds, Surveyor.');
  addToast('Survey all 6 planets — hold still beside one to chart it');
  blip(520, 0.15, 'sine', 0.06);
}

function endGame(won, reason) {
  game.state = won ? 'won' : 'lost';
  game.endReason = reason;
  game.toasts = [];
  game.timeBonus = won ? Math.max(0, Math.round(480 - game.elapsed)) : 0;
  game.score = game.data + Math.ceil(game.ship.hull) * 2 + game.timeBonus;
  if (won) {
    addLog(`All six worlds charted. Final score ${game.score}.`);
    blip(660, 0.2, 'sine', 0.06);
    setTimeout(() => blip(880, 0.3, 'sine', 0.06), 180);
  } else {
    blip(160, 0.4, 'sawtooth', 0.05);
  }
}

function surveyTick(dt) {
  const ship = game.ship;
  let nearest = null;
  let nearestDist = Infinity;
  for (const p of game.world.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - p.radius;
    if (d < nearestDist) {
      nearestDist = d;
      nearest = p;
    }
  }
  game.nearestPlanet = nearestDist < SURVEY_RANGE + 120 ? nearest : null;

  if (!nearest || nearest.surveyed) return;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (nearestDist <= SURVEY_RANGE && speed < 70) {
    nearest.progress += (dt / SURVEY_TIME) * 100;
    if (nearest.progress >= 100) {
      nearest.progress = 100;
      nearest.surveyed = true;
      game.surveyedCount += 1;
      game.data += nearest.value;
      addLog(`Surveyed ${nearest.name}: ${nearest.discovery} +${nearest.value} data`);
      addToast(`${nearest.name} charted! +${nearest.value} data`);
      blip(740, 0.12, 'sine', 0.06);
      if (game.surveyedCount === game.world.planets.length) {
        endGame(true, '');
      }
    }
  } else if (nearest.progress > 0 && nearestDist > SURVEY_RANGE + 60) {
    nearest.progress = Math.max(0, nearest.progress - dt * 12);
  }
}

function update(dt) {
  const ship = game.ship;
  const input = game.input;

  if (game.state !== 'playing') return;
  game.elapsed += dt;

  // Steering: keys thrust directly; a clicked waypoint autopilots.
  const t = input.thrust();
  let ax = t.x * THRUST;
  let ay = t.y * THRUST;
  ship.thrusting = t.x !== 0 || t.y !== 0;

  if (input.mouse.clicked) {
    ship.waypoint = { x: input.mouse.worldX, y: input.mouse.worldY };
    input.mouse.clicked = false;
  }
  if (ship.waypoint && t.x === 0 && t.y === 0) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 26) {
      ship.waypoint = null;
    } else {
      ax = (dx / dist) * THRUST * 0.8;
      ay = (dy / dist) * THRUST * 0.8;
      ship.thrusting = true;
    }
  }
  if (input.braking()) {
    ship.vx *= Math.max(0, 1 - 3.2 * dt);
    ship.vy *= Math.max(0, 1 - 3.2 * dt);
    ship.waypoint = null;
  }

  ship.vx += ax * dt;
  ship.vy += ay * dt;
  const drag = Math.max(0, 1 - DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x = Math.min(WORLD_WIDTH - 20, Math.max(20, ship.x + ship.vx * dt));
  ship.y = Math.min(WORLD_HEIGHT - 20, Math.max(20, ship.y + ship.vy * dt));
  if (speed > 24) ship.angle = Math.atan2(ship.vy, ship.vx);

  // Fuel: thrusting burns faster than drifting.
  ship.fuel -= (ship.thrusting ? 1.05 : 0.12) * dt;
  if (ship.fuel <= 0) {
    ship.fuel = 0;
    endGame(false, 'Fuel exhausted, adrift among the stars.');
    return;
  }

  // Asteroids drift and bounce off the world edge.
  for (const rock of game.world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    if (rock.x < 30 || rock.x > WORLD_WIDTH - 30) rock.vx *= -1;
    if (rock.y < 30 || rock.y > WORLD_HEIGHT - 30) rock.vy *= -1;
  }

  // Asteroid collision: hull damage, bounce, brief invulnerability.
  ship.invulnerable = Math.max(0, ship.invulnerable - dt);
  if (ship.invulnerable <= 0) {
    for (const rock of game.world.asteroids) {
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.radius + 14) {
        ship.hull -= 16;
        ship.invulnerable = 1.2;
        const push = Math.max(1, d);
        ship.vx += ((ship.x - rock.x) / push) * 190;
        ship.vy += ((ship.y - rock.y) / push) * 190;
        addLog(`Hull strike! Asteroid impact — hull ${Math.max(0, Math.ceil(ship.hull))}%`);
        addToast('Asteroid impact! Hull -16');
        blip(140, 0.25, 'sawtooth', 0.06);
        if (ship.hull <= 0) {
          ship.hull = 0;
          endGame(false, 'Hull breached by an asteroid. The ship is lost.');
          return;
        }
        break;
      }
    }
  }

  // Fuel crystals.
  for (const c of game.world.crystals) {
    if (c.taken) continue;
    if (Math.hypot(c.x - ship.x, c.y - ship.y) < 34) {
      c.taken = true;
      ship.fuel = Math.min(100, ship.fuel + 22);
      game.data += 5;
      addLog(`Fuel crystal recovered. +22 fuel, +5 data`);
      blip(980, 0.1, 'triangle', 0.05);
    }
  }

  // Signal anomalies.
  for (const a of game.world.anomalies) {
    if (a.found) continue;
    if (Math.hypot(a.x - ship.x, a.y - ship.y) < 46) {
      a.found = true;
      game.data += 40;
      addLog(`${a.note} +40 data`);
      addToast('Signal anomaly decoded! +40 data');
      blip(1200, 0.14, 'sine', 0.05);
    }
  }

  surveyTick(dt);

  for (const toast of game.toasts) toast.life -= dt;
  game.toasts = game.toasts.filter((toast) => toast.life > 0);

  // Camera follows the ship, clamped to the world.
  game.camera.x = Math.min(
    WORLD_WIDTH - VIEW_WIDTH,
    Math.max(0, ship.x - VIEW_WIDTH / 2),
  );
  game.camera.y = Math.min(
    WORLD_HEIGHT - VIEW_HEIGHT,
    Math.max(0, ship.y - VIEW_HEIGHT / 2),
  );

  // Mouse position in world coordinates for autopilot clicks.
  game.input.mouse.worldX = game.camera.x + game.input.mouse.x;
  game.input.mouse.worldY = game.camera.y + game.input.mouse.y;
}

// Screenshot staging: ?shot=play drops the player mid-mission,
// ?shot=end shows the completed mission, both deterministic on the seed.
function stageShot() {
  if (shot === 'play') {
    startGame();
    game.elapsed = 96;
    // Park the ship just outside survey range of HALCYON DEEP (planet 2),
    // mid-survey at 63%, so the shot shows the survey in progress.
    const target = game.world.planets[2];
    game.ship.x = target.x;
    game.ship.y = target.y + target.radius + 90;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.ship.angle = -Math.PI / 2;
    game.ship.thrusting = false;
    game.ship.fuel = 68;
    game.ship.hull = 88;
    const first = game.world.planets[0];
    const second = game.world.planets[1];
    for (const p of [first, second]) {
      p.surveyed = true;
      p.progress = 100;
      game.surveyedCount += 1;
      game.data += p.value;
    }
    game.world.crystals[0].taken = true;
    game.world.crystals[1].taken = true;
    game.world.anomalies[0].found = true;
    game.data += 40;
    game.log = [
      'T+00:04 — Launch confirmed. Chart all six worlds, Surveyor.',
      `T+00:41 — Surveyed ${first.name}: ${first.discovery} +${first.value} data`,
      'T+01:02 — Fuel crystal recovered. +22 fuel, +5 data',
      `T+01:19 — Surveyed ${second.name}: ${second.discovery} +${second.value} data`,
      'T+01:36 — Anomaly decoded: a repeating prime-number beacon. +40 data',
    ];
    game.toasts = [{ text: `${second.name} charted! +${second.value} data`, life: 2.6 }];
    game.nearestPlanet = game.world.planets[2];
    game.nearestPlanet.progress = 63;
    game.camera.x = Math.min(WORLD_WIDTH - VIEW_WIDTH, Math.max(0, game.ship.x - VIEW_WIDTH / 2));
    game.camera.y = Math.min(WORLD_HEIGHT - VIEW_HEIGHT, Math.max(0, game.ship.y - VIEW_HEIGHT / 2));
  } else if (shot === 'end') {
    startGame();
    game.elapsed = 342;
    game.ship.fuel = 41;
    game.ship.hull = 92;
    for (const p of game.world.planets) {
      p.surveyed = true;
      p.progress = 100;
      game.surveyedCount += 1;
      game.data += p.value;
    }
    game.data += 10;
    game.state = 'won';
    game.toasts = [];
    game.timeBonus = Math.max(0, Math.round(480 - game.elapsed));
    game.score = game.data + Math.ceil(game.ship.hull) * 2 + game.timeBonus;
    game.log = [
      'T+00:04 — Launch confirmed. Chart all six worlds, Surveyor.',
      'T+05:42 — All six worlds charted. Final score ' + game.score + '.',
    ];
    game.camera.x = Math.min(WORLD_WIDTH - VIEW_WIDTH, Math.max(0, game.ship.x - VIEW_WIDTH / 2));
    game.camera.y = Math.min(WORLD_HEIGHT - VIEW_HEIGHT, Math.max(0, game.ship.y - VIEW_HEIGHT / 2));
  }
}

game.input = createInput(canvas);
game.input.setActionHandler(() => {
  if (game.state === 'title') startGame();
  else if (game.state === 'won' || game.state === 'lost') {
    game.state = 'title';
    game.world = buildWorld(seedText);
    game.ship = resetShip();
    game.elapsed = 0;
    game.data = 0;
    game.surveyedCount = 0;
    game.log = [];
    game.toasts = [];
  }
});
game.input.setRestartHandler(() => {
  if (game.state === 'won' || game.state === 'lost' || game.state === 'playing') {
    game.state = 'title';
    game.world = buildWorld(seedText);
    game.ship = resetShip();
    game.elapsed = 0;
    game.data = 0;
    game.surveyedCount = 0;
    game.log = [];
    game.toasts = [];
  }
});

stageShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(ctx, game, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local play-testing and screenshot tooling.
window.__game = game;
window.__seed = hashSeed(seedText);
