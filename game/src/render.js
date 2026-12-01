// CINDERREACH render: every pixel is drawn here with canvas vector
// shapes — terrain, island, nodes, structures, creatures, particles,
// night lighting and the parchment HUD. No image assets at all.
import { CONFIG as C } from './config.js';
import { darknessAt, islandDepth, onIsland } from './world.js';
import { ITEMS } from './inventory.js';
import { hash2 } from './random.js';
import { screenToWorld } from './input.js';

// Camera: follows Wren with a look-ahead in the direction of travel.
export function updateCamera(camera, player, canvasW, canvasH) {
  const lookX = Math.cos(player.face) * 60;
  const lookY = Math.sin(player.face) * 60;
  const tx = player.x + (player.moving ? lookX : 0) - canvasW / 2;
  const ty = player.y + (player.moving ? lookY : 0) - canvasH / 2;
  camera.x += (tx - camera.x) * 0.08;
  camera.y += (ty - camera.y) * 0.08;
  camera.x = Math.max(-120, Math.min(C.worldWidth - canvasW + 120, camera.x));
  camera.y = Math.max(-120, Math.min(C.worldHeight - canvasH + 120, camera.y));
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function parchment(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(232, 214, 170, 0.92)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#7a5a2e';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(20, 16, 10, 0.55)';
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    rr(ctx, x + 2, y + 2, Math.max(6, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 1);
}

// ---- terrain ---------------------------------------------------------

function drawTerrain(ctx, world, camera, viewW, viewH) {
  const dusk = darknessAt(world.time);
  // Sea: deep blue by day, near-black at night.
  const seaTop = dusk > 0.5 ? '#0d2438' : '#2e7fa8';
  const seaBot = dusk > 0.5 ? '#081826' : '#1d5f86';
  const sea = ctx.createLinearGradient(0, 0, 0, viewH);
  sea.addColorStop(0, seaTop);
  sea.addColorStop(1, seaBot);
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, viewW, viewH);
  // Gentle waves.
  ctx.strokeStyle = dusk > 0.5 ? 'rgba(120,180,210,0.12)' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const wx = ((hash2(i, 21, 3) * C.worldWidth - camera.x * 0.4) % (viewW + 200) + viewW + 200) % (viewW + 200) - 100;
    const wy = (hash2(i, 22, 3) * viewH + world.elapsed * 12) % viewH;
    ctx.beginPath();
    ctx.arc(wx, wy, 18 + hash2(i, 23, 3) * 26, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  // Island: sand ring, then grass.
  const cx = C.islandCx - camera.x;
  const cy = C.islandCy - camera.y;
  ctx.save();
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.08) {
    const wob = 1 + (hash2(Math.floor(Math.cos(a) * 9 + 20), Math.floor(Math.sin(a) * 9 + 20), 7) - 0.5) * 0.12;
    const x = cx + Math.cos(a) * C.islandRx * wob;
    const y = cy + Math.sin(a) * C.islandRy * wob;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = dusk > 0.5 ? '#8a7a52' : '#e0c078';
  ctx.fill();
  ctx.save();
  ctx.scale(0.94, 0.94);
  ctx.translate(cx * (1 / 0.94 - 1), cy * (1 / 0.94 - 1));
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.08) {
    const wob = 1 + (hash2(Math.floor(Math.cos(a) * 9 + 20), Math.floor(Math.sin(a) * 9 + 20), 7) - 0.5) * 0.12;
    const x = cx + Math.cos(a) * C.islandRx * wob;
    const y = cy + Math.sin(a) * C.islandRy * wob;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = dusk > 0.5 ? '#3d5a2e' : '#69a84f';
  ctx.fill();
  ctx.restore();
  // Basalt ridge, east.
  ctx.fillStyle = dusk > 0.5 ? '#3a3a40' : '#5d5d66';
  ctx.beginPath();
  ctx.moveTo(1760 - camera.x, 420 - camera.y);
  ctx.lineTo(2100 - camera.x, 560 - camera.y);
  ctx.lineTo(2080 - camera.x, 1180 - camera.y);
  ctx.lineTo(1780 - camera.x, 1120 - camera.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = dusk > 0.5 ? '#2e2e33' : '#4a4a52';
  ctx.beginPath();
  ctx.moveTo(1820 - camera.x, 480 - camera.y);
  ctx.lineTo(2000 - camera.x, 700 - camera.y);
  ctx.lineTo(1960 - camera.x, 1050 - camera.y);
  ctx.lineTo(1840 - camera.x, 1000 - camera.y);
  ctx.closePath();
  ctx.fill();
  // Freshwater spring, south-central.
  const sx = world.spring.x - camera.x;
  const sy = world.spring.y - camera.y;
  ctx.fillStyle = dusk > 0.5 ? '#1d4a63' : '#4fb3d9';
  ctx.beginPath();
  ctx.ellipse(sx, sy, world.spring.r, world.spring.r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(sx, sy, world.spring.r * 0.7, world.spring.r * 0.45, 0, 0.3, 2.4);
  ctx.stroke();
  ctx.restore();
  // Decorative scatter.
  for (const d of world.decor) {
    const x = d.x - camera.x;
    const y = d.y - camera.y;
    if (x < -20 || y < -20 || x > viewW + 20 || y > viewH + 20) continue;
    if (d.kind === 'flower') {
      ctx.fillStyle = dusk > 0.5 ? '#7a4a6a' : '#e88bb0';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 4 * d.s, y + Math.sin(a) * 4 * d.s, 3 * d.s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f5d76e';
      ctx.beginPath();
      ctx.arc(x, y, 2.5 * d.s, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'shell') {
      ctx.fillStyle = dusk > 0.5 ? '#9a8a7a' : '#f2e6d8';
      ctx.beginPath();
      ctx.arc(x, y, 5 * d.s, Math.PI, 0);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#6b4a26';
      ctx.lineWidth = 3 * d.s;
      ctx.beginPath();
      ctx.moveTo(x - 10 * d.s, y);
      ctx.lineTo(x + 10 * d.s, y - 3 * d.s);
      ctx.stroke();
    }
  }
}

// ---- nodes and structures --------------------------------------------

function drawNode(ctx, n, world, camera) {
  const x = n.x - camera.x;
  const y = n.y - camera.y;
  const dusk = darknessAt(world.time);
  const gust = world.weather.gust ? Math.sin(world.elapsed * 3 + n.x) * 0.08 : 0;
  if (n.kind === 'pine') {
    const alive = n.amount > 0;
    ctx.strokeStyle = '#5d3a1a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + gust * 30, y - 26);
    ctx.stroke();
    if (alive) {
      ctx.fillStyle = dusk > 0.5 ? '#1d3a1d' : '#2e6b34';
      for (let t = 0; t < 3; t++) {
        const w = 34 - t * 9;
        const ty = y - 22 - t * 20;
        ctx.beginPath();
        ctx.moveTo(x + gust * 30 - w / 2, ty);
        ctx.lineTo(x + gust * 30, ty - 30);
        ctx.lineTo(x + gust * 30 + w / 2, ty);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#7a5a34';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 9, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (n.kind === 'rock') {
    if (n.amount <= 0) return;
    ctx.fillStyle = dusk > 0.5 ? '#4a4a52' : '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 8);
    ctx.lineTo(x - 12, y - 16);
    ctx.lineTo(x + 8, y - 20);
    ctx.lineTo(x + 20, y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 16);
    ctx.lineTo(x + 8, y - 20);
    ctx.lineTo(x + 2, y - 2);
    ctx.closePath();
    ctx.fill();
  } else if (n.kind === 'berry') {
    ctx.fillStyle = dusk > 0.5 ? '#243d1e' : '#3f7a33';
    ctx.beginPath();
    ctx.arc(x, y - 6, 20, 0, Math.PI * 2);
    ctx.arc(x - 14, y + 4, 14, 0, Math.PI * 2);
    ctx.arc(x + 14, y + 4, 14, 0, Math.PI * 2);
    ctx.fill();
    if (n.amount > 0) {
      ctx.fillStyle = '#c0392b';
      for (let i = 0; i < Math.min(n.amount, 4); i++) {
        const a = (i / 4) * Math.PI * 2 + 0.5;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 13, y - 2 + Math.sin(a) * 10, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (n.kind === 'spring' || n.kind === 'shore') {
    // Fishing spots are drawn by the terrain; show a subtle ripple ring.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 26 + Math.sin(world.elapsed * 2) * 4, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawStructure(ctx, s, world, camera) {
  const x = s.x - camera.x;
  const y = s.y - camera.y;
  const flick = 0.85 + Math.sin(world.elapsed * 9 + s.x) * 0.15;
  if (s.type === 'campfire') {
    ctx.fillStyle = '#6b6b72';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5d3a1a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 16, y + 2);
    ctx.lineTo(x + 16, y - 4);
    ctx.moveTo(x + 16, y + 2);
    ctx.lineTo(x - 16, y - 4);
    ctx.stroke();
    if (s.lit) {
      ctx.fillStyle = `rgba(255, 140, 40, ${0.9 * flick})`;
      ctx.beginPath();
      ctx.moveTo(x, y - 34 * flick);
      ctx.quadraticCurveTo(x + 12, y - 12, x, y - 2);
      ctx.quadraticCurveTo(x - 12, y - 12, x, y - 34 * flick);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 220, 90, ${0.95 * flick})`;
      ctx.beginPath();
      ctx.moveTo(x, y - 20 * flick);
      ctx.quadraticCurveTo(x + 7, y - 6, x, y - 2);
      ctx.quadraticCurveTo(x - 7, y - 6, x, y - 20 * flick);
      ctx.fill();
    }
  } else if (s.type === 'palisade') {
    ctx.fillStyle = '#8a5a2b';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 14 - 6, y + 12);
      ctx.lineTo(x + i * 14 - 6, y - 22);
      ctx.lineTo(x + i * 14, y - 30);
      ctx.lineTo(x + i * 14 + 6, y - 22);
      ctx.lineTo(x + i * 14 + 6, y + 12);
      ctx.closePath();
      ctx.fill();
    }
  } else if (s.type === 'torchpost') {
    ctx.strokeStyle = '#5d3a1a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x, y - 22);
    ctx.stroke();
    if (s.lit) {
      ctx.fillStyle = `rgba(255, 170, 60, ${0.9 * flick})`;
      ctx.beginPath();
      ctx.arc(x, y - 26, 7 * flick, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---- creatures ---------------------------------------------------------

function drawPlayer(ctx, player, world, camera, ui) {
  const x = player.x - camera.x;
  const y = player.y - camera.y;
  const bob = player.moving ? Math.sin(world.elapsed * 10) * 2 : 0;
  const py = y + bob;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Torch glow handled by lighting; draw the torch in hand.
  ctx.save();
  if (player.hurtTimer > 0 && Math.floor(world.elapsed * 12) % 2 === 0) ctx.globalAlpha = 0.4;
  // Cloak (warm rust red), hood, face.
  ctx.fillStyle = '#a83c22';
  ctx.beginPath();
  ctx.moveTo(x - 12, py + 12);
  ctx.quadraticCurveTo(x - 14, py - 6, x, py - 12);
  ctx.quadraticCurveTo(x + 14, py - 6, x + 12, py + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7e2c18';
  ctx.beginPath();
  ctx.arc(x, py - 14, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x + Math.cos(player.face) * 3, py - 13, 6, 0, Math.PI * 2);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#1d1d1d';
  ctx.beginPath();
  ctx.arc(x + Math.cos(player.face) * 4 - 2, py - 14, 1.4, 0, Math.PI * 2);
  ctx.arc(x + Math.cos(player.face) * 4 + 2, py - 14, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Driftwood club in the facing hand.
  const hx = x + Math.cos(player.face) * 16;
  const hy = py + Math.sin(player.face) * 16;
  ctx.strokeStyle = '#6b4a26';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(player.face + 0.6) * 16, hy + Math.sin(player.face + 0.6) * 16);
  ctx.stroke();
  ctx.restore();
  // Swing arc.
  if (player.swingTimer > 0) {
    ctx.strokeStyle = 'rgba(255, 230, 150, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, py, 52, player.face - C.swingArc / 2, player.face + C.swingArc / 2);
    ctx.stroke();
  }
  // Gather channel ring.
  if (player.chopTimer > 0) {
    const frac = 1 - player.chopTimer / C.gatherChannelSec;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, py - 26, 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawWraith(ctx, w, world, camera) {
  const x = w.x - camera.x;
  const y = w.y - camera.y;
  const alpha = w.dissolving ? Math.max(0, 1 - w.dissolve) : 1;
  const rise = Math.sin(world.elapsed * 2.2 + w.phase) * 5;
  ctx.save();
  ctx.globalAlpha = alpha;
  // Smoky body.
  const grad = ctx.createRadialGradient(x, y + rise - 8, 4, x, y + rise - 8, 26);
  grad.addColorStop(0, 'rgba(60, 50, 70, 0.95)');
  grad.addColorStop(0.7, 'rgba(40, 34, 48, 0.75)');
  grad.addColorStop(1, 'rgba(40, 34, 48, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y + rise - 8, 26, 0, Math.PI * 2);
  ctx.fill();
  // Ember trail.
  ctx.fillStyle = 'rgba(255, 120, 40, 0.8)';
  for (let i = 0; i < 4; i++) {
    const a = hash2(i, Math.floor(world.elapsed * 3), 17) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 16, y + rise + Math.sin(a) * 12 + 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glowing eyes — the wraith's unmistakable mark.
  const flash = w.flash > 0 ? '#fff' : '#ff5a1f';
  ctx.fillStyle = flash;
  ctx.beginPath();
  ctx.arc(x - 6, y + rise - 12, 3.4, 0, Math.PI * 2);
  ctx.arc(x + 6, y + rise - 12, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Ragged mouth.
  ctx.strokeStyle = 'rgba(255, 90, 31, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 6, y + rise - 2);
  ctx.lineTo(x + 6, y + rise - 2);
  ctx.stroke();
  ctx.restore();
}

function drawHound(ctx, hound, world, camera) {
  const x = hound.x - camera.x;
  const y = hound.y - camera.y;
  const bob = Math.sin(hound.phase * 8) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3a32';
  ctx.beginPath();
  ctx.ellipse(x, y + bob, 18, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 16, y + bob - 6, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 12, y + bob - 12);
  ctx.lineTo(x + 14, y + bob - 19);
  ctx.lineTo(x + 17, y + bob - 12);
  ctx.closePath();
  ctx.fill();
  // Ember-red eyes.
  ctx.fillStyle = '#ff6a2a';
  ctx.beginPath();
  ctx.arc(x + 18, y + bob - 7, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#4a3a32';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 16, y + bob - 2);
  ctx.quadraticCurveTo(x - 26, y + bob - 10, x - 22, y + bob - 16);
  ctx.stroke();
}

// ---- particles, fishing, floaters --------------------------------------

function drawParticles(ctx, world, camera, viewW, viewH) {
  // Drifting ash embers.
  for (const e of world.embers) {
    const x = e.x - camera.x;
    const y = e.y - camera.y;
    if (x < -10 || y < -10 || x > viewW + 10 || y > viewH + 10) continue;
    ctx.fillStyle = `rgba(255, ${140 + Math.floor(60 * Math.sin(e.life * 3))}, 60, 0.85)`;
    ctx.beginPath();
    ctx.arc(x, y, e.s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRain(ctx, world, viewW, viewH) {
  if (!world.weather.rain) return;
  ctx.strokeStyle = 'rgba(180, 210, 240, 0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 60; i++) {
    const x = (hash2(i, 31, 3) * viewW + world.elapsed * 60) % viewW;
    const y = (hash2(i, 32, 3) * viewH + world.elapsed * 420) % viewH;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
    ctx.stroke();
  }
}

// ---- lighting ------------------------------------------------------------

function drawLighting(ctx, state, viewW, viewH) {
  const dusk = darknessAt(state.world.time);
  if (dusk <= 0.02) return;
  const light = document.createElement('canvas');
  light.width = viewW;
  light.height = viewH;
  const lctx = light.getContext('2d');
  const nightAlpha = 0.62 * dusk;
  lctx.fillStyle = `rgba(8, 14, 42, ${nightAlpha})`;
  lctx.fillRect(0, 0, viewW, viewH);
  lctx.globalCompositeOperation = 'destination-out';
  const punch = (x, y, r, strength) => {
    const g = lctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  };
  for (const s of state.world.structures) {
    if (!s.lit) continue;
    const r = s.type === 'campfire' ? C.campfireLightRadius : C.torchPostLightRadius;
    punch(s.x - state.camera.x, s.y - state.camera.y, r, 0.95);
  }
  if (state.player.torchLit) {
    punch(state.player.x - state.camera.x, state.player.y - state.camera.y, C.playerTorchRadius, 0.8);
  }
  // A small glow around Wren even without a torch, so the player is
  // never lost in the dark.
  punch(state.player.x - state.camera.x, state.player.y - state.camera.y, 55, 0.45);
  ctx.drawImage(light, 0, 0);
  // Stars, drawn after the dark so they shine.
  if (dusk > 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${0.7 * dusk})`;
    for (let i = 0; i < 70; i++) {
      const x = hash2(i, 41, 3) * viewW;
      const y = hash2(i, 42, 3) * viewH * 0.6;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  }
}

// ---- HUD -----------------------------------------------------------------

function drawHUD(ctx, state, viewW, viewH) {
  const { player, world, inv, ui } = state;
  // Top-left parchment panel: health, hunger, stamina.
  parchment(ctx, 14, 12, 250, 92);
  ctx.fillStyle = '#3a2a12';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('❤', 24, 36);
  bar(ctx, 48, 22, 200, 18, player.health / 100, '#c0392b', `${Math.ceil(player.health)}`);
  ctx.fillText('🍗', 24, 62);
  bar(ctx, 48, 48, 200, 18, player.hunger / 100, '#d98a2b', `${Math.ceil(player.hunger)}`);
  ctx.fillText('⚡', 24, 88);
  bar(ctx, 48, 74, 200, 18, player.stamina / 100, '#3d8a4f', `${Math.ceil(player.stamina)}`);
  // Warmth flame.
  if (player.warm) {
    ctx.font = '22px serif';
    ctx.fillText('🔥', 222, 40);
  }
  // Top-right: day, sun/moon dial, warmth.
  parchment(ctx, viewW - 214, 12, 200, 92);
  ctx.fillStyle = '#3a2a12';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`Day ${world.day}`, viewW - 200, 36);
  // Dial: a circle with a sun/moon marker sweeping around it.
  const dcx = viewW - 60;
  const dcy = 62;
  ctx.strokeStyle = '#7a5a2e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dcx, dcy, 22, 0, Math.PI * 2);
  ctx.stroke();
  const ang = -Math.PI / 2 + world.time * Math.PI * 2;
  const mx = dcx + Math.cos(ang) * 22;
  const my = dcy + Math.sin(ang) * 22;
  const night = darknessAt(world.time) > 0.5;
  ctx.fillStyle = night ? '#f2e6b8' : '#f5b942';
  ctx.beginPath();
  ctx.arc(mx, my, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a12';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(night ? 'Night' : world.time < C.duskStart ? 'Day' : 'Dusk', viewW - 200, 62);
  if (world.weather.rain) ctx.fillText('🌧 Rain', viewW - 200, 84);
  // Objective line under the top bar.
  if (ui.objective) {
    ctx.font = 'italic 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 14, 6, 0.75)';
    const w = ctx.measureText(ui.objective).width + 24;
    parchment(ctx, (viewW - w) / 2, 112, w, 28);
    ctx.fillStyle = '#3a2a12';
    ctx.fillText(ui.objective, viewW / 2, 131);
    ctx.textAlign = 'left';
  }
  // Bottom inventory bar.
  const slotW = 64;
  const totalW = ITEMS.length * slotW + 10;
  const bx = (viewW - totalW) / 2;
  const by = viewH - 76;
  parchment(ctx, bx, by, totalW, 64);
  ITEMS.forEach((it, i) => {
    const x = bx + 5 + i * slotW;
    const y = by + 5;
    if (inv.selected === i) {
      ctx.fillStyle = 'rgba(180, 120, 40, 0.45)';
      rr(ctx, x, y, slotW - 4, 54, 8);
      ctx.fill();
    }
    ctx.font = '24px serif';
    ctx.textAlign = 'center';
    ctx.fillText(it.glyph, x + (slotW - 4) / 2, y + 28);
    ctx.fillStyle = '#3a2a12';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(String(inv.counts[it.id] || 0), x + (slotW - 4) / 2, y + 48);
    ctx.font = '11px Georgia, serif';
    ctx.fillStyle = '#7a5a2e';
    ctx.fillText(String(i + 1), x + 6, y + 14);
    ctx.textAlign = 'left';
  });
  // Message line above the inventory.
  if (ui.message && ui.messageTimer > 0) {
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 14, 6, 0.8)';
    ctx.fillText(ui.message, viewW / 2, by - 12);
    ctx.textAlign = 'left';
  }
  // Craft menu.
  if (ui.craftOpen) {
    parchment(ctx, viewW / 2 - 190, viewH / 2 - 90, 380, 180);
    ctx.fillStyle = '#3a2a12';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Craft at the campfire', viewW / 2, viewH / 2 - 58);
    ctx.font = '15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('1 — Cook fish: 1 raw fish → 1 cooked fish', viewW / 2 - 170, viewH / 2 - 24);
    ctx.fillText('2 — Craft torch: 1 wood + 1 berry → 1 torch', viewW / 2 - 170, viewH / 2 + 4);
    ctx.fillText('C or Esc — close', viewW / 2 - 170, viewH / 2 + 40);
    ctx.textAlign = 'left';
  }
  // Build mode hint and ghost preview.
  if (ui.buildMode) {
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 14, 6, 0.8)';
    ctx.fillText('Build mode — 1 campfire (4 wood, 2 stone) · 2 palisade (3 wood) · 3 torch post (2 wood, 1 berry) — click to place, B to exit', viewW / 2, 150);
    ctx.textAlign = 'left';
    const w = screenToWorld(state.camera, state.input.mouse.x, state.input.mouse.y);
    const ok = canAfford(state, ui.blueprint);
    ctx.globalAlpha = 0.55;
    drawStructure(ctx, { type: ui.blueprint, x: w.x, y: w.y, lit: true, fuel: 100 }, world, state.camera);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ok ? '#3d8a4f' : '#c0392b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w.x - state.camera.x, w.y - state.camera.y, 34, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Fishing prompt.
  if (ui.fishing) {
    ctx.font = 'bold 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(ui.fishing.dipped ? '❗ NOW! Press E!' : 'Fishing… wait for the bobber to dip…', viewW / 2, viewH - 100);
    ctx.textAlign = 'left';
    // Bobber.
    const bx2 = ui.fishing.bx - state.camera.x;
    const by2 = ui.fishing.by - state.camera.y;
    ctx.fillStyle = ui.fishing.dipped ? '#ff5a1f' : '#fff';
    ctx.beginPath();
    ctx.arc(bx2, by2, ui.fishing.dipped ? 8 : 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floating pickup texts.
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color || '#fff';
    ctx.fillText(f.text, f.x - state.camera.x, f.y - state.camera.y - (1 - f.life) * 30);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function canAfford(state, blueprint) {
  const cost = blueprint === 'campfire' ? C.costCampfire : blueprint === 'palisade' ? C.costPalisade : C.costTorchPost;
  return Object.entries(cost).every(([id, n]) => (state.inv.counts[id] || 0) >= n);
}

// ---- overlays ------------------------------------------------------------

function overlayPanel(ctx, viewW, viewH, title, lines, buttons) {
  ctx.fillStyle = 'rgba(10, 8, 4, 0.55)';
  ctx.fillRect(0, 0, viewW, viewH);
  const w = 560;
  const h = 130 + lines.length * 26 + buttons.length * 46;
  const x = (viewW - w) / 2;
  const y = (viewH - h) / 2;
  parchment(ctx, x, y, w, h);
  ctx.fillStyle = '#3a2a12';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, viewW / 2, y + 48);
  ctx.font = '16px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, viewW / 2, y + 86 + i * 26));
  const rects = [];
  buttons.forEach((b, i) => {
    const by = y + 100 + lines.length * 26 + i * 46;
    ctx.fillStyle = '#a83c22';
    rr(ctx, viewW / 2 - 130, by, 260, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(b.label, viewW / 2, by + 24);
    rects.push({ x: viewW / 2 - 130, y: by, w: 260, h: 36, id: b.id });
  });
  ctx.textAlign = 'left';
  return rects;
}

export function drawTitle(ctx, state, viewW, viewH) {
  // The island behind the title, mid-morning light.
  drawWorldOnly(ctx, state, viewW, viewH);
  const rects = overlayPanel(ctx, viewW, viewH, 'CINDERREACH', [
    'Last Keeper of the Ember Tide',
    '',
    'You are Wren, stranded on a volcanic island after the ember tide.',
    'Gather wood and stone, build a campfire before nightfall,',
    'cook fish, and drive the ash wraiths back with your club.',
    '',
    'WASD move · Shift run · E gather / fish · Space or click swing',
    'B build · C craft at a fire · 1-6 inventory · P pause · M mute',
  ], [{ label: '▶  Start surviving  (Enter)', id: 'start' }]);
  return rects;
}

export function drawPause(ctx, state, viewW, viewH) {
  return overlayPanel(ctx, viewW, viewH, 'Paused', [
    `Day ${state.world.day} — the ember tide waits for no one.`,
    '',
    'P or Esc to keep surviving.',
  ], [{ label: 'Resume  (P)', id: 'resume' }]);
}

export function drawGameOver(ctx, state, viewW, viewH) {
  const s = state.stats;
  return overlayPanel(ctx, viewW, viewH, 'The ember tide takes you…', [
    `You survived ${s.daysSurvived} day${s.daysSurvived === 1 ? '' : 's'} on Cinderreach.`,
    `Fish cooked: ${s.fishCooked} · Wraiths driven off: ${s.wraithsDriven} · Gathered: ${s.gathered}`,
    '',
    'The island keeps your fire burning. Try again, keeper.',
  ], [{ label: '↻  Survive again  (R)', id: 'restart' }]);
}

// Draw the world without HUD or overlays (title backdrop, screenshots).
export function drawWorldOnly(ctx, state, viewW, viewH) {
  const { world, camera } = state;
  drawTerrain(ctx, world, camera, viewW, viewH);
  // Nodes, sorted by y so nearer things draw over farther ones.
  const drawables = [];
  for (const n of world.nodes) drawables.push({ y: n.y, draw: () => drawNode(ctx, n, world, camera) });
  for (const s of world.structures) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, world, camera) });
  if (state.hound && !state.hound.gone) drawables.push({ y: state.hound.y, draw: () => drawHound(ctx, state.hound, world, camera) });
  for (const w of state.wraiths) drawables.push({ y: w.y, draw: () => drawWraith(ctx, w, world, camera) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, world, camera, state.ui) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  drawParticles(ctx, world, camera, viewW, viewH);
  drawRain(ctx, world, viewW, viewH);
  drawLighting(ctx, state, viewW, viewH);
}

// Full frame: world + HUD.
export function drawFrame(ctx, state, viewW, viewH) {
  drawWorldOnly(ctx, state, viewW, viewH);
  drawHUD(ctx, state, viewW, viewH);
}
