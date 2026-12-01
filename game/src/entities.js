// CINDERREACH entities: Wren the keeper, the ash wraiths that hunt at
// night, and the ash hound that steals berries by day. Movement, AI and
// combat live here; drawing lives in render.js.
import { CONFIG as C } from './config.js';
import { mulberry32, range, hash2 } from './random.js';
import { isNight, nearestLitFire, onIsland } from './world.js';

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    face: 0, // facing angle, radians
    moving: false,
    running: false,
    health: 100,
    hunger: 100,
    stamina: 100,
    warm: true,
    swingTimer: 0,
    swingCooldown: 0,
    swingHit: false,
    torchLit: false,
    torchTime: 0,
    hurtTimer: 0,
    chopTimer: 0,
  };
}

export function createWraith(x, y, night) {
  return {
    x, y,
    hp: C.wraithHp,
    speed: C.wraithBaseSpeed + night * 9 + range(mulberry32((x | 0) + (y | 0) + night * 131), 0, 14),
    touchCooldown: 0,
    flash: 0,
    phase: hash2(x | 0, y | 0, 5) * Math.PI * 2,
    dissolving: false,
    dissolve: 0,
  };
}

export function createHound(x, y) {
  return { x, y, state: 'wander', target: null, stealTimer: 0, fleeTimer: 0, phase: 0 };
}

// Spawn the night's wraiths at the basalt ridge, east of the island.
export function spawnNightWraiths(world, night) {
  const count = C.wraithsNightOne + (night - 1) * C.wraithsPerNight;
  const out = [];
  const rng = mulberry32(C.seed + night * 7919);
  for (let i = 0; i < count; i++) {
    out.push(createWraith(range(rng, 1850, 2100), range(rng, 350, 1250), night));
  }
  return out;
}

// Move Wren, drain and restore survival stats. Returns events for the
// caller to turn into sounds and floating text.
export function updatePlayer(player, input, world, dt, events) {
  const mv = { x: 0, y: 0 };
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) mv.x -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) mv.x += 1;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) mv.y -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) mv.y += 1;
  const len = Math.hypot(mv.x, mv.y);
  player.moving = len > 0;
  player.running = player.moving && (input.keys.has('Shift')) && player.stamina > 1;
  const speed = player.running ? C.runSpeed : C.walkSpeed;
  if (len > 0) {
    mv.x /= len;
    mv.y /= len;
    player.face = Math.atan2(mv.y, mv.x);
    player.x += mv.x * speed * dt;
    player.y += mv.y * speed * dt;
  }
  // Stay on the island (the sea is not walkable).
  if (!onIsland(player.x, player.y)) {
    const dx = player.x - C.islandCx;
    const dy = player.y - C.islandCy;
    const d = Math.hypot(dx, dy) || 1;
    const nx = C.islandCx + (dx / d) * C.islandRx * 0.97;
    const ny = C.islandCy + (dy / d) * C.islandRy * 0.97;
    player.x = nx;
    player.y = ny;
  }
  // Stamina: running drains, walking or idling refills.
  if (player.running) player.stamina = Math.max(0, player.stamina - C.staminaDrainRun * dt);
  else player.stamina = Math.min(100, player.stamina + C.staminaRegen * dt);
  // Hunger: steady drain, faster while running or working.
  const drain = C.hungerDrain + (player.running ? C.hungerDrainRun : 0) + (player.chopTimer > 0 ? C.hungerDrainWork : 0);
  player.hunger = Math.max(0, player.hunger - drain * dt);
  // Warmth and health.
  const night = isNight(world.time);
  const nearFire = nearestLitFire(world, player.x, player.y) < C.campfireLightRadius;
  player.warm = !night || nearFire || player.torchLit;
  if (player.hunger <= 0) player.health -= C.starveDrain * dt;
  if (night && !player.warm) player.health -= C.coldDrain * dt;
  if (player.hunger > 50 && player.warm && player.health > 0) {
    player.health = Math.min(100, player.health + C.healthRegen * dt);
  }
  player.health = Math.max(0, Math.min(100, player.health));
  if (player.torchLit) {
    player.torchTime -= dt;
    if (player.torchTime <= 0) {
      player.torchLit = false;
      events.push({ type: 'message', text: 'Your torch burned out.' });
    }
  }
  if (player.swingCooldown > 0) player.swingCooldown -= dt;
  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
}

// Swing the driftwood club: hits every wraith in the arc in front.
export function swingClub(player, wraiths, events) {
  if (player.swingCooldown > 0) return false;
  player.swingCooldown = C.swingCooldown;
  player.swingTimer = 0.22;
  player.swingHit = false;
  let hitAny = false;
  for (const w of wraiths) {
    if (w.dissolving) continue;
    const dx = w.x - player.x;
    const dy = w.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > C.swingRange + 18) continue;
    let ang = Math.atan2(dy, dx) - player.face;
    while (ang > Math.PI) ang -= Math.PI * 2;
    while (ang < -Math.PI) ang += Math.PI * 2;
    if (Math.abs(ang) > C.swingArc / 2) continue;
    w.hp -= 1;
    w.flash = 0.18;
    const push = 130 / Math.max(d, 1);
    w.x += dx * push * 0.12;
    w.y += dy * push * 0.12;
    events.push({ type: 'hit', x: w.x, y: w.y });
    hitAny = true;
    if (w.hp <= 0) {
      w.dissolving = true;
      w.dissolve = 0;
      events.push({ type: 'wraithDriven', x: w.x, y: w.y });
    }
  }
  events.push({ type: 'swing' });
  return hitAny;
}

// Wraiths hunt Wren, but keep out of campfire light and torch light.
export function updateWraiths(wraiths, player, world, dt, events) {
  for (const w of wraiths) {
    if (w.flash > 0) w.flash -= dt;
    if (w.dissolving) {
      w.dissolve += dt;
      continue;
    }
    if (w.touchCooldown > 0) w.touchCooldown -= dt;
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    // Campfire light holds them at the edge; a lit torch pushes them back.
    const fire = nearestLitFire(world, w.x, w.y);
    const torchDist = player.torchLit ? Math.hypot(player.x - w.x, player.y - w.y) : Infinity;
    let mx = dx / d;
    let my = dy / d;
    if (fire < C.campfireLightRadius * 0.9) {
      // Circle the fire's edge instead of crossing it.
      const fx = w.x - world.structures.find((s) => s.type === 'campfire' && s.lit)?.x || 0;
      const fy = w.y - world.structures.find((s) => s.type === 'campfire' && s.lit)?.y || 0;
      const fd = Math.hypot(fx, fy) || 1;
      mx = -fy / fd * 0.6 + (fx / fd) * 0.2;
      my = fx / fd * 0.6 + (fy / fd) * 0.2;
    } else if (torchDist < C.playerTorchRadius) {
      mx = -dx / d;
      my = -dy / d;
    }
    // Wobble so they drift like smoke, not like robots.
    const wob = Math.sin(world.elapsed * 2 + w.phase) * 0.4;
    w.x += (mx + -my * wob) * w.speed * dt;
    w.y += (my + mx * wob) * w.speed * dt;
    // Touch damage.
    if (d < C.playerRadius + 20 && w.touchCooldown <= 0) {
      w.touchCooldown = C.wraithTouchCooldown;
      player.health = Math.max(0, player.health - C.wraithTouchDamage);
      player.hurtTimer = 0.5;
      const kb = 160 / d;
      player.x += dx * kb * 0.12;
      player.y += dy * kb * 0.12;
      events.push({ type: 'hurt', x: player.x, y: player.y });
    }
  }
  // Remove wraiths that finished dissolving.
  for (let i = wraiths.length - 1; i >= 0; i--) {
    if (wraiths[i].dissolving && wraiths[i].dissolve > 0.9) wraiths.splice(i, 1);
  }
}

// At dawn every wraith dissolves into embers.
export function dissolveAllWraiths(wraiths) {
  for (const w of wraiths) {
    if (!w.dissolving) {
      w.dissolving = true;
      w.dissolve = 0;
    }
  }
}

// The ash hound: by day it pads to the berry thicket and steals berries
// unless Wren chases it off by approaching.
export function updateHound(hound, player, world, dt, events) {
  if (!hound) return;
  hound.phase += dt;
  const distToPlayer = Math.hypot(player.x - hound.x, player.y - hound.y);
  if (hound.state === 'flee') {
    hound.fleeTimer -= dt;
    const dx = hound.x - player.x;
    const dy = hound.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    hound.x += (dx / d) * 220 * dt;
    hound.y += (dy / d) * 220 * dt;
    if (hound.fleeTimer <= 0 || !onIsland(hound.x, hound.y)) {
      hound.gone = true;
    }
    return;
  }
  if (distToPlayer < 130) {
    hound.state = 'flee';
    hound.fleeTimer = 2.5;
    events.push({ type: 'message', text: 'You chased the ash hound off!' });
    return;
  }
  // Head for the nearest berry bush that still has berries.
  let bush = null;
  let bd = Infinity;
  for (const n of world.nodes) {
    if (n.kind !== 'berry' || n.amount <= 0) continue;
    const d = Math.hypot(n.x - hound.x, n.y - hound.y);
    if (d < bd) {
      bd = d;
      bush = n;
    }
  }
  if (!bush) {
    hound.state = 'wander';
    hound.x += Math.sin(hound.phase * 0.7) * 30 * dt;
    hound.y += Math.cos(hound.phase * 0.5) * 30 * dt;
    return;
  }
  hound.target = bush;
  if (bd > 30) {
    hound.x += ((bush.x - hound.x) / bd) * 95 * dt;
    hound.y += ((bush.y - hound.y) / bd) * 95 * dt;
  } else {
    hound.stealTimer += dt;
    if (hound.stealTimer >= C.houndStealEverySec) {
      hound.stealTimer = 0;
      bush.amount = Math.max(0, bush.amount - 1);
      events.push({ type: 'message', text: 'The ash hound stole berries from the thicket!' });
    }
  }
}
