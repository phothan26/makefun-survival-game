// CINDERREACH inventory: six slots, gathering yields and crafting
// recipes. Items are plain counts; the HUD draws them in slot order.
import { CONFIG as C } from './config.js';

export const ITEMS = [
  { id: 'wood', name: 'Wood', color: '#8a5a2b', glyph: '🪵' },
  { id: 'stone', name: 'Stone', color: '#8d8d94', glyph: '🪨' },
  { id: 'berry', name: 'Berries', color: '#c0392b', glyph: '🫐' },
  { id: 'rawfish', name: 'Raw Fish', color: '#5b8fa8', glyph: '🐟' },
  { id: 'cookedfish', name: 'Cooked Fish', color: '#e08a3c', glyph: '🍖' },
  { id: 'torch', name: 'Torch', color: '#f5b942', glyph: '🔥' },
];

export function createInventory() {
  const counts = {};
  for (const it of ITEMS) counts[it.id] = 0;
  return { counts, selected: 0 };
}

export function addItem(inv, id, n) {
  inv.counts[id] = (inv.counts[id] || 0) + n;
}

export function removeItem(inv, id, n) {
  if ((inv.counts[id] || 0) < n) return false;
  inv.counts[id] -= n;
  return true;
}

export function hasItems(inv, cost) {
  return Object.entries(cost).every(([id, n]) => (inv.counts[id] || 0) >= n);
}

export function payCost(inv, cost) {
  if (!hasItems(inv, cost)) return false;
  for (const [id, n] of Object.entries(cost)) inv.counts[id] -= n;
  return true;
}

// What one gather action yields from a node.
export function gatherYield(node) {
  if (node.kind === 'pine') return { id: 'wood', n: 1, label: '+1 Wood' };
  if (node.kind === 'rock') return { id: 'stone', n: 1, label: '+1 Stone' };
  if (node.kind === 'berry') return { id: 'berry', n: 1, label: '+1 Berries' };
  return null;
}

// Crafting at a campfire: cook a raw fish, or make a torch.
export const RECIPES = [
  { key: '1', id: 'cook', name: 'Cook fish', cost: { rawfish: 1 }, gives: { cookedfish: 1 }, label: 'Cooked a fish!' },
  { key: '2', id: 'torch', name: 'Craft torch', cost: { wood: 1, berry: 1 }, gives: { torch: 1 }, label: 'Crafted a torch!' },
];

export function craft(inv, recipe) {
  if (!hasItems(inv, recipe.cost)) return false;
  payCost(inv, recipe.cost);
  for (const [id, n] of Object.entries(recipe.gives)) addItem(inv, id, n);
  return true;
}

// Eating restores hunger; cooked fish restores much more than raw.
export function eatRestore(id) {
  if (id === 'berry') return C.berryRestore;
  if (id === 'cookedfish') return C.cookedFishRestore;
  if (id === 'rawfish') return C.rawFishRestore;
  return 0;
}
