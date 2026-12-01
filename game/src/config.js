// Emberfall — tuning constants. One place holds every number the rules use, so a
// balance change never means hunting through the world or the renderer.
export const STEP = 1 / 60;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
export const WORLD_WIDTH = 2200;
export const WORLD_HEIGHT = 1600;

export const PLAYER = {
  radius: 20,
  speed: 235,
  reach: 96,
  swingSeconds: 0.5,
  swingArc: 1.9,
  axeDamage: 1,
  wolfDamage: 1,
};

export const VITALS = {
  maxHealth: 100,
  maxHunger: 100,
  hungerPerSecond: 0.55,
  starveHealthPerSecond: 2.2,
  wolfBiteDamage: 12,
  wolfBiteCooldown: 1.1,
  berryHunger: 26,
  berryHealth: 5,
  campfireHealPerSecond: 1.6,
  shelterHealPerSecond: 2.6,
  nightChillPerSecond: 0.0,
};

export const COSTS = {
  campfireWood: 5,
  campfireStone: 3,
  shelterWood: 8,
  shelterStone: 2,
};

export const DAY_LENGTH = 120;
export const DAY_FRACTION = 0.62;
export const NIGHTS_TO_WIN = 3;

export const WOLF = {
  radius: 18,
  speed: 168,
  hp: 3,
  spawnPerNight: 3,
  campfireKeepAway: 150,
};

export const GATHER = {
  treeHits: 4,
  treeWood: 2,
  rockHits: 4,
  rockStone: 2,
  bushHits: 1,
  bushBerries: 3,
  regrowSeconds: 60,
};

export const WORLD_SEED_DEFAULT = 20261130;
export const BEST_KEY = 'emberfall-best-days';
