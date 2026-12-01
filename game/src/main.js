// CINDERREACH main: the game loop, the title/play/pause/game-over state
// machine, and the wiring between input, world, entities and rendering.
import { CONFIG as C } from './config.js';
import { createWorld, updateWorld, nearestNode, nearestStructure, isNight, darknessAt } from './world.js';
import { createPlayer, updatePlayer, swingClub, updateWraiths, spawnNightWraiths, dissolveAllWraiths, updateHound, createHound } from './entities.js';
import { createInventory, addItem, gatherYield, craft, RECIPES, eatRestore, ITEMS, payCost, hasItems } from './inventory.js';
import { createInput, wasPressed, endFrame, screenToWorld } from './input.js';
import { createAudio, startDrone, playChime, playThud, playMunch, playSwing, playSplash, playWraithMoan } from './audio.js';
import { updateCamera, drawFrame, drawTitle, drawPause, drawGameOver, canAfford } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const VIEW_W = 1280;
const VIEW_H = 720;

function freshState() {
  const world = createWorld();
  return {
    mode: 'title',
    world,
    player: createPlayer(1200, 780),
    wraiths: [],
    hound: null,
    houndSpawnedDay: 0,
    inv: createInventory(),
    input: createInput(canvas),
    audio: createAudio(),
    camera: { x: 1200 - VIEW_W / 2, y: 780 - VIEW_H / 2 },
    ui: {
      objective: 'Gather wood and stone, build a campfire before nightfall',
      message: '',
      messageTimer: 0,
      floaters: [],
      buildMode: false,
      blueprint: 'campfire',
      craftOpen: false,
      fishing: null,
      gatherTarget: null,
    },
    stats: { daysSurvived: 0, fishCooked: 0, wraithsDriven: 0, gathered: 0 },
    nightSpawned: 0,
    wasNight: false,
    shot: 0,
    shotFrozen: false,
    buttons: [],
  };
}

let state = freshState();

function say(text) {
  state.ui.message = text;
  state.ui.messageTimer = 3.5;
}

function floater(x, y, text, color) {
  state.ui.floaters.push({ x, y, text, life: 1, color: color || '#fff' });
}

function startGame() {
  state.mode = 'play';
  startDrone(state.audio);
  say('Gather wood and stone before nightfall!');
}

function restart() {
  const keepShot = state.shot;
  state = freshState();
  state.shot = keepShot;
  state.mode = 'play';
  startDrone(state.audio);
}

// ---- interactions ------------------------------------------------------

function tryGather() {
  const { player, world, ui } = state;
  const node = nearestNode(world, player.x, player.y, 70);
  if (!node) return false;
  if (node.kind === 'spring' || node.kind === 'shore') {
    startFishing(node);
    return true;
  }
  ui.gatherTarget = node;
  player.chopTimer = C.gatherChannelSec;
  return true;
}

function finishGather() {
  const { ui, inv, player } = state;
  const node = ui.gatherTarget;
  ui.gatherTarget = null;
  if (!node || node.amount <= 0) return;
  node.amount -= 1;
  const y = gatherYield(node);
  if (!y) return;
  addItem(inv, y.id, y.n);
  state.stats.gathered += 1;
  floater(node.x, node.y - 24, y.label, '#ffd76e');
  playChime(state.audio);
  if (node.amount <= 0 && node.kind === 'pine') say('The pine is felled. Its stump remains.');
  if (node.amount <= 0 && node.kind === 'rock') say('The basalt is mined out.');
}

function startFishing(node) {
  const { ui, player } = state;
  if (ui.fishing) return;
  // Cast the line a little way out into the water.
  const dx = node.x - player.x;
  const dy = node.y - player.y;
  const d = Math.hypot(dx, dy) || 1;
  const bx = node.x + (dx / d) * 20;
  const by = node.y + (dy / d) * 20;
  ui.fishing = { bx, by, dipped: false, timer: 0, wait: 1.5 + Math.random() * 2, window: 0 };
  player.face = Math.atan2(dy, dx);
  say('Line cast… wait for the bobber to dip.');
}

function updateFishing(dt) {
  const f = state.ui.fishing;
  if (!f) return;
  f.timer += dt;
  if (!f.dipped && f.timer >= f.wait) {
    f.dipped = true;
    f.window = 1.2;
    playSplash(state.audio);
  }
  if (f.dipped) {
    f.window -= dt;
    if (f.window <= 0) {
      state.ui.fishing = null;
      say('It got away… cast again.');
    }
  }
}

function catchFish() {
  const f = state.ui.fishing;
  state.ui.fishing = null;
  if (!f || !f.dipped) return;
  addItem(state.inv, 'rawfish', 1);
  state.stats.gathered += 1;
  floater(state.player.x, state.player.y - 30, '+1 Raw Fish', '#7fd4ff');
  playChime(state.audio);
  say('Caught a fish! Cook it at a campfire (C).');
}

function tryUseSelected() {
  const { inv, player } = state;
  const item = ITEMS[inv.selected];
  if (!item) return;
  const restore = eatRestore(item.id);
  if (restore > 0) {
    if ((inv.counts[item.id] || 0) <= 0) {
      say(`No ${item.name.toLowerCase()} to eat.`);
      return;
    }
    inv.counts[item.id] -= 1;
    player.hunger = Math.min(100, player.hunger + restore);
    playMunch(state.audio);
    floater(player.x, player.y - 30, `+${restore} hunger`, '#ffb347');
    return;
  }
  if (item.id === 'torch') {
    if ((inv.counts.torch || 0) <= 0) {
      say('No torch. Craft one at a campfire (C).');
      return;
    }
    if (player.torchLit) {
      say('Your torch is already lit.');
      return;
    }
    inv.counts.torch -= 1;
    player.torchLit = true;
    player.torchTime = C.torchDurationSec;
    say('Torch lit — its light drives wraiths back.');
  }
}

function tryBuildAt(screenX, screenY) {
  const { world, inv, ui, player } = state;
  const w = screenToWorld(state.camera, screenX, screenY);
  if (Math.hypot(w.x - player.x, w.y - player.y) > 260) {
    say('Too far away to build there.');
    return;
  }
  const cost = ui.blueprint === 'campfire' ? C.costCampfire : ui.blueprint === 'palisade' ? C.costPalisade : C.costTorchPost;
  if (!hasItems(inv, cost)) {
    say('Not enough materials for that.');
    return;
  }
  payCost(inv, cost);
  const lit = ui.blueprint !== 'palisade';
  world.structures.push({ type: ui.blueprint, x: w.x, y: w.y, fuel: ui.blueprint === 'campfire' ? C.campfireFuelMax : 0, lit });
  floater(w.x, w.y - 30, ui.blueprint === 'campfire' ? 'Campfire built!' : ui.blueprint === 'palisade' ? 'Palisade raised!' : 'Torch post lit!', '#ffd76e');
  playChime(state.audio);
  if (ui.blueprint === 'campfire') {
    state.ui.objective = 'Cook fish at the fire — night brings ash wraiths';
  }
}

function nearCampfire() {
  return nearestStructure(state.world, state.player.x, state.player.y, 90, 'campfire');
}

function feedFire() {
  const fire = nearCampfire();
  if (!fire) return false;
  if ((state.inv.counts.wood || 0) <= 0) {
    say('No wood to feed the fire.');
    return true;
  }
  state.inv.counts.wood -= 1;
  fire.fuel = Math.min(C.campfireFuelMax, fire.fuel + 30);
  if (!fire.lit) fire.lit = true;
  floater(fire.x, fire.y - 34, '+30 fire', '#ff9a3c');
  playChime(state.audio);
  return true;
}

// ---- events from entities ----------------------------------------------

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'hit') playThud(state.audio);
    else if (e.type === 'swing') playSwing(state.audio);
    else if (e.type === 'hurt') {
      say('A wraith struck you!');
      floater(e.x, e.y - 30, '-12 health', '#ff5a4a');
    } else if (e.type === 'wraithDriven') {
      state.stats.wraithsDriven += 1;
      floater(e.x, e.y - 30, 'Wraith driven off!', '#ffd76e');
    } else if (e.type === 'message') say(e.text);
  }
}

// ---- per-frame update ----------------------------------------------------

function update(dt) {
  const { input, world, player, ui } = state;
  updateWorld(world, dt);
  // Nightfall: spawn the night's wraiths once.
  const night = isNight(world.time);
  if (night && !state.wasNight) {
    state.nightSpawned = world.day;
    const batch = spawnNightWraiths(world, world.day);
    state.wraiths.push(...batch);
    playWraithMoan(state.audio);
    say(`Night ${world.day}: ${batch.length} ash wraiths rise from the ridge!`);
  }
  // Dawn: wraiths dissolve, a new day begins.
  if (state.wasNight && !night) {
    dissolveAllWraiths(state.wraiths);
    state.stats.daysSurvived = world.day - 1;
    say(`Dawn of day ${world.day} — you survived the night!`);
  }
  state.wasNight = night;
  // The ash hound pads in from the second day.
  if (!state.hound && world.day >= 2 && !state.houndSpawnedDay) {
    state.hound = createHound(700, 1120);
    state.houndSpawnedDay = world.day;
  }
  if (state.hound && state.hound.gone) {
    state.hound = null;
    state.houndSpawnedDay = 0;
  }

  const events = [];
  updatePlayer(player, input, world, dt, events);
  updateWraiths(state.wraiths, player, world, dt, events);
  if (state.hound) updateHound(state.hound, player, world, dt, events);
  handleEvents(events);

  // Gather channel: the only place the channel timer ticks, so it can
  // never cross zero between two decrements and stall.
  if (ui.gatherTarget) {
    player.chopTimer -= dt;
    if (player.chopTimer <= 0) finishGather();
  }
  updateFishing(dt);

  // Timers.
  if (ui.messageTimer > 0) ui.messageTimer -= dt;
  for (let i = ui.floaters.length - 1; i >= 0; i--) {
    ui.floaters[i].life -= dt * 0.7;
    if (ui.floaters[i].life <= 0) ui.floaters.splice(i, 1);
  }

  // Keys.
  if (wasPressed(input, 'e')) {
    if (ui.fishing) catchFish();
    else if (feedFire()) { /* fed the fire */ }
    else tryGather();
  }
  if (wasPressed(input, ' ') || input.mouse.clicked) {
    if (ui.buildMode) {
      tryBuildAt(input.mouse.clickX, input.mouse.clickY);
    } else if (!ui.craftOpen) {
      swingClub(player, state.wraiths, events);
      handleEvents(events);
    }
  }
  if (wasPressed(input, 'b')) {
    ui.buildMode = !ui.buildMode;
    ui.craftOpen = false;
    say(ui.buildMode ? 'Build mode — pick a blueprint (1/2/3), click to place.' : 'Build mode off.');
  }
  if (wasPressed(input, 'c')) {
    if (nearCampfire()) {
      ui.craftOpen = !ui.craftOpen;
      ui.buildMode = false;
    } else {
      say('You need to stand by a lit campfire to craft.');
    }
  }
  if (wasPressed(input, 'q')) tryUseSelected();
  if (wasPressed(input, 'm')) {
    state.audio.muted = !state.audio.muted;
    say(state.audio.muted ? 'Muted.' : 'Sound on.');
  }
  if (wasPressed(input, 'p') || wasPressed(input, 'Escape')) {
    if (ui.craftOpen) ui.craftOpen = false;
    else if (ui.buildMode) ui.buildMode = false;
    else state.mode = 'pause';
  }
  for (let i = 0; i < 6; i++) {
    if (wasPressed(input, String(i + 1))) {
      if (ui.craftOpen) {
        const recipe = RECIPES[i];
        if (recipe && craft(state.inv, recipe)) {
          if (recipe.id === 'cook') state.stats.fishCooked += 1;
          floater(player.x, player.y - 30, recipe.label, '#ffd76e');
          playChime(state.audio);
        } else if (recipe) say('Missing ingredients.');
      } else if (ui.buildMode) {
        ui.blueprint = ['campfire', 'palisade', 'torchpost'][i] || ui.blueprint;
      } else {
        state.inv.selected = i;
      }
    }
  }
  // Clicking a craft row also crafts.
  if (input.mouse.clicked && ui.craftOpen) {
    const cx = input.mouse.clickX;
    const cy = input.mouse.clickY;
    if (cx > VIEW_W / 2 - 190 && cx < VIEW_W / 2 + 190) {
      const row = cy > VIEW_H / 2 - 40 && cy < VIEW_H / 2 - 8 ? 0 : cy > VIEW_H / 2 - 8 && cy < VIEW_H / 2 + 20 ? 1 : -1;
      if (row >= 0) {
        const recipe = RECIPES[row];
        if (craft(state.inv, recipe)) {
          if (recipe.id === 'cook') state.stats.fishCooked += 1;
          floater(player.x, player.y - 30, recipe.label, '#ffd76e');
          playChime(state.audio);
        } else say('Missing ingredients.');
      }
    }
  }
  // Clicking an inventory slot selects it.
  if (input.mouse.clicked && !ui.buildMode && !ui.craftOpen) {
    const slotW = 64;
    const totalW = ITEMS.length * slotW + 10;
    const bx = (VIEW_W - totalW) / 2;
    const by = VIEW_H - 76;
    if (input.mouse.clickY > by && input.mouse.clickY < by + 64) {
      const slot = Math.floor((input.mouse.clickX - bx - 5) / slotW);
      if (slot >= 0 && slot < ITEMS.length) state.inv.selected = slot;
    }
  }
  // Game over.
  if (player.health <= 0) {
    state.stats.daysSurvived = Math.max(state.stats.daysSurvived, world.day - 1);
    state.mode = 'gameover';
  }
  updateCamera(state.camera, player, VIEW_W, VIEW_H);
  endFrame(input);
}

// ---- overlays ------------------------------------------------------------

function handleOverlayClick() {
  const { input, mode } = state;
  if (!input.mouse.clicked) return;
  const mx = input.mouse.clickX;
  const my = input.mouse.clickY;
  for (const b of state.buttons) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      if (b.id === 'start') startGame();
      else if (b.id === 'resume') state.mode = 'play';
      else if (b.id === 'restart') restart();
    }
  }
}

function loop(t) {
  requestAnimationFrame(loop);
  const now = t / 1000;
  const dt = Math.min(0.05, now - (loop.last || now));
  loop.last = now;
  if (state.shotFrozen) {
    // A staged screenshot scene: render the frozen frame, nothing moves.
    drawFrame(ctx, state, VIEW_W, VIEW_H);
    endFrame(state.input);
    return;
  }
  if (state.mode === 'title') {
    // Slow pan across the island behind the title.
    state.camera.x = 600 + Math.sin(now * 0.05) * 200;
    state.camera.y = 440 + Math.cos(now * 0.04) * 120;
    state.buttons = drawTitle(ctx, state, VIEW_W, VIEW_H);
    if (wasPressed(state.input, 'Enter')) startGame();
    handleOverlayClick();
    endFrame(state.input);
    return;
  }
  if (state.mode === 'pause') {
    drawFrame(ctx, state, VIEW_W, VIEW_H);
    state.buttons = drawPause(ctx, state, VIEW_W, VIEW_H);
    if (wasPressed(state.input, 'p') || wasPressed(state.input, 'Escape')) state.mode = 'play';
    handleOverlayClick();
    endFrame(state.input);
    return;
  }
  if (state.mode === 'gameover') {
    drawFrame(ctx, state, VIEW_W, VIEW_H);
    state.buttons = drawGameOver(ctx, state, VIEW_W, VIEW_H);
    if (wasPressed(state.input, 'r')) restart();
    handleOverlayClick();
    endFrame(state.input);
    return;
  }
  update(dt);
  drawFrame(ctx, state, VIEW_W, VIEW_H);
}

// ---- boot ----------------------------------------------------------------

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
if (shot >= 1 && shot <= 4) {
  applyShot(state, shot);
  state.buttons = [];
} else {
  state.buttons = [];
}
requestAnimationFrame(loop);

// Minimal, harmless debug hook for automated playtests: read state and
// drive the game the same way a player would (keys, clicks, time).
window.__cinderreach = {
  state: () => state,
  start: () => startGame(),
  setHealth: (v) => { state.player.health = v; },
  setTime: (v) => { state.world.time = v; },
  keys: (list) => { for (const k of list) state.input.keys.add(k); },
  unkeys: (list) => { for (const k of list) state.input.keys.delete(k); },
  press: (k) => { state.input.pressed.add(k); },
  click: (x, y) => {
    state.input.mouse.x = x;
    state.input.mouse.y = y;
    state.input.mouse.clicked = true;
    state.input.mouse.clickX = x;
    state.input.mouse.clickY = y;
  },
};
