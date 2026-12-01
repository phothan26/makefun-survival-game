// CINDERREACH world: the island layout, gather nodes, built structures,
// the day/night cycle and the weather. Generated once from the seed in
// config.js; the layout never changes during a run.
import { CONFIG as C } from './config.js';
import { mulberry32, range, hash2 } from './random.js';

// A gather node: a pine to chop, a basalt rock to mine, a berry bush to
// pick, or a fishing spot at the spring or the shore.
export function makeNode(kind, x, y, amount) {
  return { kind, x, y, amount, max: amount, regrow: kind === 'berry' };
}

// Build the island from the fixed seed.
export function createWorld() {
  const rng = mulberry32(C.seed);
  const nodes = [];

  // Pine grove: a cluster of pines in the north-west grass.
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 260;
    nodes.push(makeNode('pine', 780 + Math.cos(a) * r, 480 + Math.sin(a) * r * 0.7, C.pineWood));
  }
  // A few lone pines scattered elsewhere.
  for (let i = 0; i < 10; i++) {
    nodes.push(makeNode('pine', range(rng, 500, 1900), range(rng, 350, 1250), C.pineWood));
  }
  // Basalt ridge: rocks along the eastern rise.
  for (let i = 0; i < 14; i++) {
    nodes.push(makeNode('rock', range(rng, 1750, 2050), range(rng, 380, 1150), C.rockStone));
  }
  // Berry thicket: bushes in the south-west.
  for (let i = 0; i < 12; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 170;
    nodes.push(makeNode('berry', 700 + Math.cos(a) * r, 1120 + Math.sin(a) * r * 0.6, C.berryYield));
  }
  // Freshwater spring, south-central, and two shore fishing spots.
  const spring = { x: 1280, y: 1180, r: 90 };
  nodes.push(makeNode('spring', spring.x, spring.y, Infinity));
  nodes.push(makeNode('shore', 1200, 1480, Infinity));
  nodes.push(makeNode('shore', 2050, 800, Infinity));

  // Decorative scatter, placed by hash so it never shifts.
  const decor = [];
  for (let i = 0; i < 90; i++) {
    const x = 260 + hash2(i, 1, C.seed) * 1880;
    const y = 220 + hash2(i, 2, C.seed) * 1160;
    if (!onIsland(x, y)) continue;
    decor.push({ kind: hash2(i, 3, C.seed) < 0.4 ? 'flower' : hash2(i, 4, C.seed) < 0.5 ? 'shell' : 'driftwood', x, y, s: 0.6 + hash2(i, 5, C.seed) * 0.8 });
  }

  return {
    nodes,
    spring,
    decor,
    structures: [], // { type, x, y, fuel, lit }
    day: 1,
    // Fraction of the current day, 0 = dawn. Starts mid-morning.
    time: 0.14,
    weather: { rain: false, rainUntil: 0, gust: 0, gustUntil: 0, nextRainDay: 2 },
    embers: [],
    elapsed: 0,
  };
}

// Ellipse test for the island, with a wobbly edge from the hash.
export function onIsland(x, y) {
  const dx = (x - C.islandCx) / C.islandRx;
  const dy = (y - C.islandCy) / C.islandRy;
  const wobble = 1 + (hash2(Math.floor(x / 90), Math.floor(y / 90), 7) - 0.5) * 0.14;
  return dx * dx + dy * dy < wobble * wobble;
}

// How far a point is from the island centre, normalised: <1 inside,
// 1 at the shore, >1 in the sea.
export function islandDepth(x, y) {
  const dx = (x - C.islandCx) / C.islandRx;
  const dy = (y - C.islandCy) / C.islandRy;
  return Math.sqrt(dx * dx + dy * dy);
}

// 0 = full daylight, 1 = deep night. Smooth through dusk and dawn.
export function darknessAt(time) {
  if (time < C.duskStart) return 0;
  if (time < C.nightStart) return (time - C.duskStart) / (C.nightStart - C.duskStart);
  if (time < C.dawnStart) return 1;
  return 1 - (time - C.dawnStart) / (1 - C.dawnStart);
}

export function isNight(time) {
  return darknessAt(time) > 0.6;
}

// Warmth of the light at this time: 1 = warm noon, 0 = cold night.
export function daylightWarmth(time) {
  const d = darknessAt(time);
  return 1 - d;
}

export function nearestLitFire(world, x, y) {
  let best = Infinity;
  for (const s of world.structures) {
    if (s.type === 'campfire' && s.lit) best = Math.min(best, Math.hypot(s.x - x, s.y - y));
    if (s.type === 'torchpost' && s.lit) best = Math.min(best, Math.hypot(s.x - x, s.y - y));
  }
  return best;
}

// Is the player warm right now: near a lit fire, or in daylight.
export function isWarm(world, player) {
  if (darknessAt(world.time) < 0.4) return true;
  const d = nearestLitFire(world, player.x, player.y);
  if (d < C.campfireLightRadius) return true;
  if (player.torchLit && d < C.playerTorchRadius + 60) return true;
  return false;
}

export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export function nearestStructure(world, x, y, maxDist, type) {
  let best = null;
  let bestD = maxDist;
  for (const s of world.structures) {
    if (type && s.type !== type) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

// Advance the clock, weather and fires by dt seconds.
export function updateWorld(world, dt) {
  world.elapsed += dt;
  const before = world.time;
  world.time += dt / C.dayLengthSec;
  if (world.time >= 1) {
    world.time -= 1;
    world.day += 1;
    // Berry bushes regrow at dawn; rain may arrive on a new day.
    for (const n of world.nodes) if (n.regrow) n.amount = n.max;
    if (world.day >= world.weather.nextRainDay) {
      world.weather.rain = true;
      world.weather.rainUntil = world.elapsed + 18;
      world.weather.nextRainDay = world.day + 2 + Math.floor(hash2(world.day, 9, C.seed) * 2);
    }
  }
  if (world.weather.rain && world.elapsed > world.weather.rainUntil) world.weather.rain = false;
  // Wind gusts come and go.
  if (world.elapsed > world.weather.gustUntil) {
    world.weather.gust = hash2(world.day, Math.floor(world.elapsed / 7), 11) > 0.55 ? 1 : 0;
    world.weather.gustUntil = world.elapsed + 4 + hash2(world.day, Math.floor(world.elapsed / 7), 12) * 5;
  }
  // Fires burn fuel; rain damps them faster.
  for (const s of world.structures) {
    if (s.type !== 'campfire' || !s.lit) continue;
    const burn = (isNight(world.time) ? C.campfireFuelBurnNight : C.campfireFuelBurnDay) * (world.weather.rain ? 1.8 : 1);
    s.fuel -= burn * dt;
    if (s.fuel <= 0) {
      s.fuel = 0;
      s.lit = false;
    }
  }
  // Drifting ash embers, always in the air.
  if (world.embers.length < 70) {
    world.embers.push({
      x: 200 + hash2(world.embers.length, Math.floor(world.elapsed * 2), 3) * 2000,
      y: 100 + hash2(world.embers.length, Math.floor(world.elapsed * 2), 4) * 1400,
      vy: 12 + hash2(world.embers.length, 5, 3) * 22,
      vx: (hash2(world.embers.length, 6, 3) - 0.5) * 18,
      s: 1 + hash2(world.embers.length, 7, 3) * 2.2,
      life: 6,
    });
  }
  for (const e of world.embers) {
    e.y += e.vy * dt;
    e.x += (e.vx + (world.weather.gust ? 26 : 0)) * dt;
    e.life -= dt;
    if (e.life <= 0 || e.y > C.worldHeight + 20) {
      e.y = -10;
      e.x = 200 + hash2(world.embers.length, Math.floor(world.elapsed * 3), 8) * 2000;
      e.life = 6;
    }
  }
  return before;
}
