// The star system: six surveyable planets, drifting asteroids, fuel
// crystals and signal anomalies. Positions are seeded, so a given seed
// always builds the same map.

import { makeRandom } from './random.js';

export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1800;

const PLANET_DEFS = [
  {
    name: 'VESPER PRIME',
    color: '#e8a33d',
    glow: '#f7c873',
    radius: 86,
    value: 140,
    kind: 'gas giant',
    discovery: 'Ammonia cloud bands hide a calm metallic core.',
  },
  {
    name: 'KESTREL-3',
    color: '#c65b3c',
    glow: '#e07a56',
    radius: 58,
    value: 110,
    kind: 'rocky world',
    discovery: 'Ancient riverbeds etched into basalt plains.',
  },
  {
    name: 'HALCYON DEEP',
    color: '#2fa8a0',
    glow: '#5fd3c8',
    radius: 72,
    value: 130,
    kind: 'ocean world',
    discovery: 'A subsurface ocean glows with bioluminescent tides.',
  },
  {
    name: 'MERIDIAN REACH',
    color: '#b9c8de',
    glow: '#dbe7f5',
    radius: 52,
    value: 90,
    kind: 'ice world',
    discovery: 'Cryovolcanoes vent frozen methane plumes.',
  },
  {
    name: 'SOLACE MINOR',
    color: '#8a6fd0',
    glow: '#b39be8',
    radius: 44,
    value: 80,
    kind: 'dwarf planet',
    discovery: 'Crystalline caves hum at forty-one hertz.',
  },
  {
    name: 'NADIR GATE',
    color: '#5b7fa6',
    glow: '#8fb4d8',
    radius: 64,
    value: 150,
    kind: 'relay world',
    discovery: 'A derelict relay station orbits in silence.',
  },
];

const ANOMALY_NOTES = [
  'Anomaly decoded: a repeating prime-number beacon.',
  'Anomaly decoded: starlight bent around nothing at all.',
  'Anomaly decoded: a whisper of old Earth radio, 40 years late.',
];

export function buildWorld(seedText) {
  const rng = makeRandom(seedText);
  const spots = [
    [430, 380],
    [1150, 300],
    [2050, 420],
    [760, 1150],
    [1680, 1250],
    [2260, 1350],
  ];
  const planets = PLANET_DEFS.map((def, i) => ({
    ...def,
    x: spots[i][0] + rng.range(-70, 70),
    y: spots[i][1] + rng.range(-60, 60),
    surveyed: false,
    progress: 0,
    ring: i === 0 || i === 3,
    moons: def.radius > 60 ? 1 : 0,
    moonAngle: rng.range(0, Math.PI * 2),
  }));

  const asteroids = [];
  for (let i = 0; i < 26; i++) {
    let x = rng.range(80, WORLD_WIDTH - 80);
    let y = rng.range(80, WORLD_HEIGHT - 80);
    // Keep the launch lane and planet orbits clear.
    if (planets.some((p) => Math.hypot(p.x - x, p.y - y) < p.radius + 130)) {
      i -= 1;
      continue;
    }
    if (Math.hypot(x - 300, y - 900) < 160) {
      i -= 1;
      continue;
    }
    asteroids.push({
      x,
      y,
      radius: rng.range(14, 34),
      vx: rng.range(-14, 14),
      vy: rng.range(-10, 10),
      rot: rng.range(0, Math.PI * 2),
      spin: rng.range(-0.25, 0.25),
      points: Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * Math.PI * 2;
        return [Math.cos(a), Math.sin(a), rng.range(0.72, 1.08)];
      }),
    });
  }

  const crystals = [];
  for (let i = 0; i < 14; i++) {
    crystals.push({
      x: rng.range(120, WORLD_WIDTH - 120),
      y: rng.range(120, WORLD_HEIGHT - 120),
      taken: false,
      phase: rng.range(0, Math.PI * 2),
    });
  }

  const anomalies = [
    { x: 1450, y: 800, found: false, note: ANOMALY_NOTES[0] },
    { x: 620, y: 700, found: false, note: ANOMALY_NOTES[1] },
    { x: 2050, y: 900, found: false, note: ANOMALY_NOTES[2] },
  ];

  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 90 - layer * 20; i++) {
      stars.push({
        x: rng.range(0, WORLD_WIDTH),
        y: rng.range(0, WORLD_HEIGHT),
        layer,
        size: rng.range(0.6, 1.6 + layer * 0.5),
        twinkle: rng.range(0, Math.PI * 2),
      });
    }
  }

  return { planets, asteroids, crystals, anomalies, stars };
}
