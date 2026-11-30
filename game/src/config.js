// Wildwood Survival — tuning constants. One place for every number the
// world, the wolves and the crafting bench agree on.
export const CONFIG = {
  viewW: 1280,
  viewH: 800,
  worldW: 2600,
  worldH: 1900,
  dayLength: 100, // seconds per full day: daylight, dusk, night, dawn
  dayPhaseEnd: 52, // daylight ends
  duskPhaseEnd: 68, // dusk ends, night begins
  nightPhaseEnd: 90, // night ends, dawn begins
  playerSpeed: 175,
  playerRadius: 20,
  gatherRange: 120,
  attackRange: 105,
  wolfSpeed: 148,
  wolfFleeSpeed: 195,
  wolfRadius: 22,
  wolfHealth: 3,
  wolfBite: 8,
  wolfBiteCooldown: 1.1,
  fireLightRadius: 300,
  fireKeepOutRadius: 215,
  wallRadius: 26,
  hungerDrainPerSec: 0.72, // 100 hunger lasts ~140 seconds of play
  healthDrainStarvingPerSec: 3,
  healthRegenPerSec: 1.6,
  berryFood: 26,
  meatFood: 46,
  meatHeal: 8,
  scorePerDay: 100,
  scorePerGather: 5,
  scorePerWolf: 25,
  treeRegrowSec: 45,
  bushRegrowSec: 30,
  rockRegrowSec: 60,
  costs: {
    axe: { wood: 3, stone: 2 },
    fire: { wood: 5, stone: 3 },
    wall: { wood: 4, stone: 0 },
  },
};

// Phase names shown in the HUD clock, in day order.
export const PHASES = [
  { until: 52, name: 'DAYLIGHT' },
  { until: 68, name: 'DUSK' },
  { until: 90, name: 'NIGHT' },
  { until: 100, name: 'DAWN' },
];

export function phaseAt(timeSec) {
  const t = ((timeSec % CONFIG.dayLength) + CONFIG.dayLength) % CONFIG.dayLength;
  for (const p of PHASES) if (t < p.until) return p.name;
  return 'DAWN';
}

export function isNight(timeSec) {
  return phaseAt(timeSec) === 'NIGHT' || phaseAt(timeSec) === 'DUSK';
}
