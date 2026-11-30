// Wildwood Survival — staged scenes for screenshots. `?shot=start|day|
// night|end&seed=N` builds a fixed, deterministic scene from the game's own
// code (no mocks, no drawn-over composites): the world is created, the
// clock is set, a few actions are played out for real, and the frame the
// browser then renders is the screenshot. When a shot is staged the page
// sets window.__shotReady so the screenshot script knows the scene is set.
import { CONFIG } from './config.js';
import { createWorld, gatherNode, tryCraft, driveWolfOff } from './world.js';

function nearestNodeOf(world, kind, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const n of world.nodes) {
    if (n.kind !== kind || n.amount <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

function placePlayerNear(world, x, y) {
  world.player.x = x;
  world.player.y = y;
}

function spawnWolfAt(world, x, y, hp) {
  world.wolves.push({
    id: 9000 + world.wolves.length,
    x,
    y,
    hp: hp ?? 3,
    biteT: 0,
    flashT: 0,
    fleeing: false,
    fleeT: 0,
    walkT: 1.2,
  });
}

export function stageShot(world, name) {
  const p = world.player;
  // A staged scene is a photograph, not a play session: freeze the
  // simulation so the frame stays exactly as staged (wolves cannot walk up
  // and kill the player while the screenshot is being taken).
  world.frozen = true;
  if (name === 'start') {
    // Title screen over a fresh clearing at dawn.
    world.state = 'title';
    world.time = 94;
    world.best = 320;
    placePlayerNear(world, CONFIG.worldW / 2, CONFIG.worldH / 2 + 40);
  } else if (name === 'day') {
    // Midday gathering: axe crafted, campfire built, wood and stone in hand.
    world.state = 'playing';
    world.time = 24;
    world.inv.wood = 14;
    world.inv.stone = 9;
    world.inv.berry = 4;
    world.score = 65;
    placePlayerNear(world, CONFIG.worldW / 2, CONFIG.worldH / 2);
    // Craft the axe and the fire for real, so the scene is earned by the rules.
    tryCraft(world, 'axe');
    tryCraft(world, 'fire');
    const tree = nearestNodeOf(world, 'tree', p.x, p.y);
    if (tree) {
      placePlayerNear(world, tree.x - 55, tree.y + 40);
      gatherNode(world, tree);
    }
    const rock = nearestNodeOf(world, 'rock', p.x, p.y);
    if (rock) gatherNode(world, rock);
    world.toasts.push({ text: 'Day 1 — gather before dusk', t: 0 });
  } else if (name === 'night') {
    // Deep night at the campfire: red-eyed wolves prowl just outside the light.
    world.state = 'playing';
    world.time = 78;
    world.inv.wood = 11;
    world.inv.stone = 6;
    world.inv.berry = 3;
    world.inv.meat = 1;
    world.score = 190;
    world.day = 1;
    placePlayerNear(world, CONFIG.worldW / 2, CONFIG.worldH / 2);
    tryCraft(world, 'axe');
    tryCraft(world, 'fire');
    // One wall on the camp's edge, built for real.
    world.inv.wood += 4;
    tryCraft(world, 'wall');
    const f = world.fires[0];
    const fx = f ? f.x : p.x;
    const fy = f ? f.y : p.y;
    placePlayerNear(world, fx - 40, fy + 70);
    spawnWolfAt(world, fx + 250, fy - 60, 3);
    spawnWolfAt(world, fx - 260, fy - 30, 2);
    spawnWolfAt(world, fx + 120, fy + 250, 3);
    spawnWolfAt(world, fx - 140, fy - 250, 3);
    // One wolf already hurt, mid-flee, to show the hit feedback.
    const hurt = world.wolves[1];
    hurt.hp = 1;
    hurt.flashT = 0.25;
    world.toasts.push({ text: 'Night 1 — 4 wolves hunting, stay near the fire', t: 0 });
  } else if (name === 'end') {
    // Game over: the survivor fell on night two, wolves closing in.
    world.state = 'over';
    world.time = 74;
    world.day = 2;
    world.score = 240;
    world.health = 0;
    world.hunger = 12;
    world.inv.wood = 6;
    world.inv.stone = 3;
    world.inv.berry = 1;
    world.gathers = 14;
    world.wolvesDrivenOff = 2;
    world.overReason = 'The wolves got you.';
    placePlayerNear(world, CONFIG.worldW / 2, CONFIG.worldH / 2);
    tryCraft(world, 'axe');
    const f = { x: p.x + 60, y: p.y - 80, t: 0 };
    world.fires.push(f);
    spawnWolfAt(world, p.x - 90, p.y - 40, 3);
    spawnWolfAt(world, p.x + 110, p.y + 30, 3);
    spawnWolfAt(world, p.x + 40, p.y - 120, 2);
    // One wolf driven off earlier, fleeing at the edge.
    const fled = world.wolves[2];
    driveWolfOff(world, fled, false);
  }
  window.__shotReady = true;
  return world;
}

export function shotFromQuery() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  const seed = Number(q.get('seed') ?? 7) || 7;
  if (!shot) return null;
  const world = createWorld(seed);
  stageShot(world, shot);
  return world;
}
