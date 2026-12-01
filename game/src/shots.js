// CINDERREACH screenshot scenes: ?shot=1..4 stages a fixed, deterministic
// frame of the real game — no randomness, no debug panels, the HUD on.
// The main loop freezes updates in shot mode, so the frame a screenshot
// captures is the same every time it is taken.
import { CONFIG as C } from './config.js';
import { addItem } from './inventory.js';
import { createWraith, createHound } from './entities.js';

function firstNode(world, kind) {
  return world.nodes.find((n) => n.kind === kind && n.amount > 0);
}

function placePlayer(state, x, y, face) {
  state.player.x = x;
  state.player.y = y;
  state.player.face = face;
  state.camera.x = Math.max(-120, Math.min(C.worldWidth - 1280 + 120, x - 640));
  state.camera.y = Math.max(-120, Math.min(C.worldHeight - 720 + 120, y - 360));
}

function buildCamp(state, x, y) {
  state.world.structures.push({ type: 'campfire', x, y, fuel: 80, lit: true });
}

export function applyShot(state, n) {
  const { world, player, inv } = state;
  state.shot = n;
  state.shotFrozen = true;
  state.mode = 'play';
  // Fixed embers so the frame is identical on every capture.
  world.embers = [];
  for (let i = 0; i < 40; i++) {
    world.embers.push({
      x: 300 + ((i * 137) % 1800),
      y: 200 + ((i * 211) % 1100),
      vy: 0, vx: 0,
      s: 1 + (i % 3),
      life: 6,
    });
  }
  world.weather.rain = false;
  world.weather.gust = 0;

  if (n === 1) {
    // Bright day: Wren chopping a pine, HUD full, berries and shore near.
    world.time = 0.25;
    world.day = 1;
    const pine = firstNode(world, 'pine');
    placePlayer(state, pine.x + 72, pine.y + 8, Math.PI);
    player.chopTimer = C.gatherChannelSec * 0.45;
    player.health = 100;
    player.hunger = 92;
    player.stamina = 88;
    addItem(inv, 'wood', 3);
    addItem(inv, 'stone', 2);
    addItem(inv, 'berry', 4);
    state.ui.objective = 'Gather wood and stone, build a campfire before nightfall';
    state.ui.floaters.push({ x: pine.x, y: pine.y - 30, text: '+1 Wood', life: 0.9, color: '#ffd76e' });
  } else if (n === 2) {
    // Dusk: campfire lit, palisade beside it, Wren placing a torch post.
    world.time = 0.62;
    world.day = 1;
    buildCamp(state, 1200, 820);
    state.world.structures.push({ type: 'palisade', x: 1268, y: 836, fuel: 0, lit: false });
    placePlayer(state, 1150, 880, -0.5);
    player.health = 96;
    player.hunger = 74;
    player.stamina = 70;
    addItem(inv, 'wood', 5);
    addItem(inv, 'stone', 1);
    addItem(inv, 'berry', 2);
    state.ui.buildMode = true;
    state.ui.blueprint = 'torchpost';
    state.input.mouse.x = 640 + 90;
    state.input.mouse.y = 360 + 40;
    state.ui.objective = 'Build a torch post to light the path home';
  } else if (n === 3) {
    // Night: campfire glow, two ash wraiths closing in, Wren swinging.
    world.time = 0.8;
    world.day = 1;
    buildCamp(state, 1200, 820);
    placePlayer(state, 1200, 900, -Math.PI / 2);
    player.health = 68;
    player.hunger = 55;
    player.stamina = 60;
    player.swingTimer = 0.18;
    player.torchLit = true;
    player.torchTime = 40;
    addItem(inv, 'wood', 2);
    addItem(inv, 'cookedfish', 2);
    addItem(inv, 'torch', 1);
    const w1 = createWraith(1200, 760, 1);
    const w2 = createWraith(1120, 800, 1);
    w2.hp = 2;
    state.wraiths.push(w1, w2);
    state.ui.objective = 'Drive the wraiths back — dawn is coming';
  } else if (n === 4) {
    // Dawn: Wren fishing at the spring, cooked fish in the pack, a wraith
    // dissolving into embers at first light.
    world.time = 0.02;
    world.day = 2;
    placePlayer(state, world.spring.x - 40, world.spring.y + 70, Math.atan2(-70, 40));
    player.health = 88;
    player.hunger = 81;
    player.stamina = 95;
    addItem(inv, 'cookedfish', 2);
    addItem(inv, 'rawfish', 1);
    addItem(inv, 'berry', 3);
    const w = createWraith(world.spring.x + 90, world.spring.y - 40, 1);
    w.dissolving = true;
    w.dissolve = 0.45;
    state.wraiths.push(w);
    state.ui.fishing = { bx: world.spring.x + 10, by: world.spring.y - 10, dipped: true, timer: 0.5, wait: 2 };
    state.ui.objective = 'Fish at first light — the wraiths are gone';
  }
  // The hound pads near the thicket in the day shots.
  if (n === 1 || n === 4) {
    state.hound = createHound(760, 1080);
  }
}
