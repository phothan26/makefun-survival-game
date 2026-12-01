// CINDERREACH — tuning constants. One place for every number the game
// balances on, so a tweak here never means hunting through the modules.
export const CONFIG = {
  // World
  worldWidth: 2400,
  worldHeight: 1600,
  islandCx: 1200,
  islandCy: 800,
  islandRx: 980,
  islandRy: 640,
  seed: 20261130,

  // Time: one full day lasts this many seconds of play.
  dayLengthSec: 150,
  // Fraction of the day when the sun sets and when it rises again.
  duskStart: 0.58,
  nightStart: 0.68,
  dawnStart: 0.97,

  // Player
  walkSpeed: 155,
  runSpeed: 245,
  playerRadius: 16,

  // Survival drains, per second.
  hungerDrain: 0.34,
  hungerDrainRun: 0.55,
  hungerDrainWork: 0.8,
  staminaDrainRun: 13,
  staminaRegen: 16,
  healthRegen: 1.6,
  coldDrain: 1.1,
  starveDrain: 2.2,

  // Combat
  swingRange: 78,
  swingArc: 1.9, // radians, centred on the facing direction
  swingCooldown: 0.38,
  wraithTouchDamage: 12,
  wraithTouchCooldown: 1.0,
  wraithHp: 3,
  wraithBaseSpeed: 58,

  // Gathering
  gatherChannelSec: 0.55,
  pineWood: 3,
  rockStone: 3,
  berryYield: 4,

  // Building costs
  costCampfire: { wood: 4, stone: 2 },
  costPalisade: { wood: 3 },
  costTorchPost: { wood: 2, berry: 1 },

  // Fire and light
  campfireFuelMax: 100,
  campfireFuelBurnNight: 1.0,
  campfireFuelBurnDay: 0.45,
  campfireLightRadius: 190,
  torchPostLightRadius: 110,
  playerTorchRadius: 95,
  torchDurationSec: 60,

  // Food
  berryRestore: 12,
  cookedFishRestore: 45,
  rawFishRestore: 6,

  // Threat
  wraithsNightOne: 2,
  wraithsPerNight: 1,
  houndStealEverySec: 3,
};
