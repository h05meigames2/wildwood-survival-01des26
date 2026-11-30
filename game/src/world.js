// Wildwood Survival — the world: the clearing, its trees, rocks and berry
// bushes, the wolves, and every rule that moves them. No drawing here;
// render.js reads this state and paints it.
import { CONFIG, phaseAt } from './config.js';
import { makeRng } from './random.js';

let nextId = 1;

export function makeNode(kind, x, y, rng) {
  const max = kind === 'tree' ? 3 : kind === 'rock' ? 3 : 2;
  return {
    id: nextId++,
    kind,
    x,
    y,
    amount: max,
    maxAmount: max,
    regrowT: 0,
    sway: rng.range(0, Math.PI * 2),
    size: rng.range(0.85, 1.2),
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    day: 1,
    time: 6, // seconds into the day; dawn light for the title screen
    score: 0,
    state: 'title', // title | playing | paused | over
    player: {
      x: CONFIG.worldW / 2,
      y: CONFIG.worldH / 2,
      face: 1, // -1 left, 1 right
      swingT: 0, // axe-swing animation timer
      walkT: 0,
      moving: false,
    },
    health: 100,
    hunger: 100,
    inv: { wood: 0, stone: 0, berry: 0, meat: 0 },
    hasAxe: false,
    nodes: [],
    fires: [],
    walls: [],
    wolves: [],
    pickups: [],
    floats: [], // floating +2 WOOD / -8 texts
    toasts: [],
    kills: 0,
    gathers: 0,
    wolvesDrivenOff: 0,
    nightsSurvived: 0,
    wolvesSpawnedTonight: 0,
    overReason: '',
    best: 0,
  };

  const margin = 90;
  const scatter = (kind, count, minGap) => {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 40) {
      tries++;
      const x = rng.range(margin, CONFIG.worldW - margin);
      const y = rng.range(margin, CONFIG.worldH - margin);
      const cx = CONFIG.worldW / 2;
      const cy = CONFIG.worldH / 2;
      if (Math.hypot(x - cx, y - cy) < 170) continue; // keep the spawn clearing open
      if (world.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < minGap)) continue;
      world.nodes.push(makeNode(kind, x, y, rng));
      placed++;
    }
  };
  scatter('tree', 46, 110);
  scatter('rock', 30, 120);
  scatter('bush', 26, 110);

  // Decorative ground detail, fixed per seed so screenshots are stable.
  world.grass = [];
  for (let i = 0; i < 420; i++) {
    world.grass.push({
      x: rng.range(20, CONFIG.worldW - 20),
      y: rng.range(20, CONFIG.worldH - 20),
      a: rng.range(0, Math.PI * 2),
      s: rng.range(0.6, 1.4),
    });
  }
  world.flowers = [];
  for (let i = 0; i < 60; i++) {
    world.flowers.push({
      x: rng.range(40, CONFIG.worldW - 40),
      y: rng.range(40, CONFIG.worldH - 40),
      c: rng.pick(['#e8e36a', '#d97b9b', '#ffffff']),
    });
  }
  world.stars = [];
  for (let i = 0; i < 110; i++) {
    world.stars.push({
      x: rng.range(0, CONFIG.worldW),
      y: rng.range(0, CONFIG.worldH),
      r: rng.range(0.8, 2.2),
      tw: rng.range(0, Math.PI * 2),
    });
  }
  return world;
}

export function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, t: 0 });
  if (world.floats.length > 24) world.floats.shift();
}

export function addToast(world, text) {
  world.toasts.push({ text, t: 0 });
  if (world.toasts.length > 3) world.toasts.shift();
}

function nearestNode(world, x, y, maxDist) {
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

function nearestWolf(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const w of world.wolves) {
    if (w.fleeing) continue;
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

// One gather swing at a node: yields depend on the axe, the node loses one
// charge, and an empty node regrows after its delay.
export function gatherNode(world, node) {
  const bonus = world.hasAxe ? 1 : 0;
  if (node.kind === 'tree') {
    const got = 2 + bonus;
    world.inv.wood += got;
    addFloat(world, node.x, node.y - 30, `+${got} WOOD`, '#d9a066');
  } else if (node.kind === 'rock') {
    const got = 2 + bonus;
    world.inv.stone += got;
    addFloat(world, node.x, node.y - 30, `+${got} STONE`, '#c9c9c9');
  } else {
    const got = 2;
    world.inv.berry += got;
    addFloat(world, node.x, node.y - 30, `+${got} BERRY`, '#e06a8a');
  }
  node.amount -= 1;
  if (node.amount <= 0) {
    node.regrowT = node.kind === 'tree' ? CONFIG.treeRegrowSec : node.kind === 'rock' ? CONFIG.rockRegrowSec : CONFIG.bushRegrowSec;
    addFloat(world, node.x, node.y - 52, node.kind === 'bush' ? 'bush will regrow' : 'will regrow', '#9db98a');
  }
  world.score += CONFIG.scorePerGather;
  world.gathers += 1;
  world.player.swingT = 0.28;
  return true;
}

// The player's swing: a wolf in reach takes a real hit (this is the hit
// event — it always registers: damage, knockback, flash, floating text),
// otherwise the nearest node in reach is gathered.
export function swingAt(world, wx, wy) {
  const p = world.player;
  const wolf = nearestWolf(world, wx, wy, CONFIG.attackRange);
  if (wolf) {
    const dmg = world.hasAxe ? 2 : 1;
    wolf.hp -= dmg;
    wolf.flashT = 0.25;
    const dx = wolf.x - p.x;
    const dy = wolf.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    wolf.x += (dx / d) * 26;
    wolf.y += (dy / d) * 26;
    addFloat(world, wolf.x, wolf.y - 30, `-${dmg} HIT`, '#ffd23e');
    p.swingT = 0.28;
    p.face = dx >= 0 ? 1 : -1;
    if (wolf.hp <= 0) driveWolfOff(world, wolf, true);
    return 'hit';
  }
  const node = nearestNode(world, wx, wy, CONFIG.gatherRange);
  if (node) {
    gatherNode(world, node);
    return 'gather';
  }
  return 'miss';
}

export function driveWolfOff(world, wolf, byPlayer) {
  wolf.fleeing = true;
  wolf.fleeT = 0;
  // Only a wolf the player hurt counts as driven off: wolves that simply
  // leave at dawn award nothing.
  if (byPlayer) {
    world.wolvesDrivenOff += 1;
    world.score += CONFIG.scorePerWolf;
    addFloat(world, wolf.x, wolf.y - 34, '+25 WOLF DRIVEN OFF', '#ffd23e');
    // A badly hurt wolf drops the meat it was carrying.
    world.pickups.push({ kind: 'meat', x: wolf.x, y: wolf.y, t: 0 });
  }
}

export function tryCraft(world, what) {
  const cost = CONFIG.costs[what];
  if (!cost) return false;
  if (world.inv.wood < cost.wood || world.inv.stone < cost.stone) {
    addToast(world, `need ${cost.wood} wood${cost.stone ? ` + ${cost.stone} stone` : ''}`);
    return false;
  }
  const p = world.player;
  if (what === 'axe') {
    if (world.hasAxe) {
      addToast(world, 'axe already crafted');
      return false;
    }
    world.inv.wood -= cost.wood;
    world.inv.stone -= cost.stone;
    world.hasAxe = true;
    addToast(world, 'axe crafted — gather +1, hits harder');
    addFloat(world, p.x, p.y - 40, 'AXE CRAFTED', '#ffd23e');
    return true;
  }
  if (what === 'fire') {
    world.inv.wood -= cost.wood;
    world.inv.stone -= cost.stone;
    world.fires.push({ x: p.x + p.face * 46, y: p.y + 30, t: 0 });
    addToast(world, 'campfire built — wolves fear its light');
    return true;
  }
  if (what === 'wall') {
    world.inv.wood -= cost.wood;
    const wx = p.x + p.face * 52;
    const wy = p.y + 26;
    if (world.walls.some((w) => Math.hypot(w.x - wx, w.y - wy) < 44)) {
      world.inv.wood += cost.wood;
      addToast(world, 'no room for a wall here');
      return false;
    }
    world.walls.push({ x: wx, y: wy });
    addToast(world, 'wooden wall raised — wolves cannot pass');
    return true;
  }
  return false;
}

export function eatFood(world) {
  if (world.inv.meat > 0) {
    world.inv.meat -= 1;
    world.hunger = Math.min(100, world.hunger + CONFIG.meatFood);
    world.health = Math.min(100, world.health + CONFIG.meatHeal);
    addFloat(world, world.player.x, world.player.y - 40, `+${CONFIG.meatFood} HUNGER`, '#e8a34c');
    return 'meat';
  }
  if (world.inv.berry > 0) {
    world.inv.berry -= 1;
    world.hunger = Math.min(100, world.hunger + CONFIG.berryFood);
    addFloat(world, world.player.x, world.player.y - 40, `+${CONFIG.berryFood} HUNGER`, '#e06a8a');
    return 'berry';
  }
  addToast(world, 'nothing to eat — gather berries first');
  return null;
}

function spawnWolf(world, rng) {
  const edge = rng.int(0, 3);
  const m = 60;
  let x;
  let y;
  if (edge === 0) {
    x = rng.range(m, CONFIG.worldW - m);
    y = m;
  } else if (edge === 1) {
    x = rng.range(m, CONFIG.worldW - m);
    y = CONFIG.worldH - m;
  } else if (edge === 2) {
    x = m;
    y = rng.range(m, CONFIG.worldH - m);
  } else {
    x = CONFIG.worldW - m;
    y = rng.range(m, CONFIG.worldH - m);
  }
  // Never spawn on top of the player.
  if (Math.hypot(x - world.player.x, y - world.player.y) < 420) {
    x = CONFIG.worldW - x;
    y = CONFIG.worldH - y;
  }
  world.wolves.push({
    id: nextId++,
    x,
    y,
    hp: CONFIG.wolfHealth,
    biteT: 0,
    flashT: 0,
    fleeing: false,
    fleeT: 0,
    walkT: rng.range(0, Math.PI * 2),
  });
}

// One simulation step. Returns 'died' when the player runs out of health.
export function updateWorld(world, dt, rng) {
  if (world.state !== 'playing') return null;
  const prevPhase = phaseAt(world.time);
  world.time += dt;
  if (world.time >= CONFIG.dayLength) {
    world.time -= CONFIG.dayLength;
    world.day += 1;
    world.score += CONFIG.scorePerDay;
    world.nightsSurvived += 1;
    world.wolvesSpawnedTonight = 0;
    addToast(world, `Day ${world.day} — you survived the night! +${CONFIG.scorePerDay}`);
    addFloat(world, world.player.x, world.player.y - 52, `DAY ${world.day}  +${CONFIG.scorePerDay}`, '#ffd23e');
  }
  const phase = phaseAt(world.time);

  // Dusk brings the wolves: up to one per night per day survived, capped at 5.
  if ((phase === 'DUSK' || phase === 'NIGHT') && world.wolvesSpawnedTonight < Math.min(1 + world.day, 5)) {
    if (rng.chance(dt * 0.55)) {
      spawnWolf(world, rng);
      world.wolvesSpawnedTonight += 1;
    }
  }
  // Dawn sends every wolf home.
  if (prevPhase === 'NIGHT' && phase === 'DAWN') {
    for (const w of world.wolves) if (!w.fleeing) driveWolfOff(world, w, false);
  }

  // Hunger and health.
  world.hunger = Math.max(0, world.hunger - CONFIG.hungerDrainPerSec * dt);
  if (world.hunger <= 0) {
    world.health -= CONFIG.healthDrainStarvingPerSec * dt;
  } else if (world.hunger > 60 && world.health < 100) {
    world.health = Math.min(100, world.health + CONFIG.healthRegenPerSec * dt);
  }
  if (world.health <= 0) {
    world.health = 0;
    world.state = 'over';
    world.overReason = world.hunger <= 0 ? 'Starved in the wildwood.' : 'The wolves got you.';
    return 'died';
  }

  // Regrowing nodes.
  for (const n of world.nodes) {
    if (n.amount <= 0) {
      n.regrowT -= dt;
      if (n.regrowT <= 0) n.amount = n.maxAmount;
    }
  }

  // Pickups: walk over meat to collect it.
  const p = world.player;
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const pk = world.pickups[i];
    pk.t += dt;
    if (Math.hypot(pk.x - p.x, pk.y - p.y) < 40) {
      world.inv.meat += 1;
      addFloat(world, pk.x, pk.y - 24, '+1 MEAT', '#e8a34c');
      world.pickups.splice(i, 1);
    } else if (pk.t > 60) {
      world.pickups.splice(i, 1);
    }
  }

  // Wolves: hunt, bite, fear the fire, flee when hurt, leave at dawn.
  for (let i = world.wolves.length - 1; i >= 0; i--) {
    const w = world.wolves[i];
    w.walkT += dt * 8;
    if (w.flashT > 0) w.flashT -= dt;
    if (w.biteT > 0) w.biteT -= dt;
    if (w.fleeing) {
      w.fleeT += dt;
      const dx = w.x - p.x;
      const dy = w.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      w.x += (dx / d) * CONFIG.wolfFleeSpeed * dt;
      w.y += (dy / d) * CONFIG.wolfFleeSpeed * dt;
      if (w.fleeT > 3.5 || w.x < 20 || w.x > CONFIG.worldW - 20 || w.y < 20 || w.y > CONFIG.worldH - 20) {
        world.wolves.splice(i, 1);
      }
      continue;
    }
    let dx = p.x - w.x;
    let dy = p.y - w.y;
    let d = Math.hypot(dx, dy) || 1;
    // Firelight pushes wolves back: they circle the fire instead of entering it.
    for (const f of world.fires) {
      const fd = Math.hypot(w.x - f.x, w.y - f.y);
      if (fd < CONFIG.fireKeepOutRadius) {
        dx = w.x - f.x;
        dy = w.y - f.y;
        d = Math.hypot(dx, dy) || 1;
        // Tangential drift around the fire, so wolves prowl its edge.
        const tx = -dy / d;
        const ty = dx / d;
        w.x += (dx / d * 40 + tx * 90) * dt;
        w.y += (dy / d * 40 + ty * 90) * dt;
      }
    }
    dx = p.x - w.x;
    dy = p.y - w.y;
    d = Math.hypot(dx, dy) || 1;
    const speed = phase === 'NIGHT' ? CONFIG.wolfSpeed + 12 : CONFIG.wolfSpeed;
    if (d > CONFIG.playerRadius + CONFIG.wolfRadius + 2) {
      w.x += (dx / d) * speed * dt;
      w.y += (dy / d) * speed * dt;
    }
    // Walls block wolves: push them out of the wall's circle.
    for (const wall of world.walls) {
      const wd = Math.hypot(w.x - wall.x, w.y - wall.y);
      const min = CONFIG.wolfRadius + CONFIG.wallRadius;
      if (wd < min && wd > 0) {
        w.x += ((w.x - wall.x) / wd) * (min - wd);
        w.y += ((w.y - wall.y) / wd) * (min - wd);
      }
    }
    // Bite when close.
    if (d < CONFIG.playerRadius + CONFIG.wolfRadius + 6 && w.biteT <= 0) {
      w.biteT = CONFIG.wolfBiteCooldown;
      world.health -= CONFIG.wolfBite;
      addFloat(world, p.x, p.y - 40, `-${CONFIG.wolfBite} HP`, '#ff5a4e');
      if (world.health <= 0) {
        world.health = 0;
        world.state = 'over';
        world.overReason = 'The wolves got you.';
        return 'died';
      }
    }
  }

  // Floating texts and toasts age out.
  for (let i = world.floats.length - 1; i >= 0; i--) {
    world.floats[i].t += dt;
    world.floats[i].y -= 22 * dt;
    if (world.floats[i].t > 1.4) world.floats.splice(i, 1);
  }
  for (let i = world.toasts.length - 1; i >= 0; i--) {
    world.toasts[i].t += dt;
    if (world.toasts[i].t > 3.2) world.toasts.splice(i, 1);
  }
  if (p.swingT > 0) p.swingT -= dt;
  return null;
}

// Move the player, clamped to the world and pushed out of walls.
export function movePlayer(world, dx, dy, dt) {
  const p = world.player;
  if (dx === 0 && dy === 0) {
    p.moving = false;
    return;
  }
  const len = Math.hypot(dx, dy);
  const nx = p.x + (dx / len) * CONFIG.playerSpeed * dt;
  const ny = p.y + (dy / len) * CONFIG.playerSpeed * dt;
  p.x = Math.max(24, Math.min(CONFIG.worldW - 24, nx));
  p.y = Math.max(24, Math.min(CONFIG.worldH - 24, ny));
  p.face = dx < 0 ? -1 : dx > 0 ? 1 : p.face;
  p.moving = true;
  p.walkT += dt * 10;
  for (const wall of world.walls) {
    const wd = Math.hypot(p.x - wall.x, p.y - wall.y);
    const min = CONFIG.playerRadius + CONFIG.wallRadius - 6;
    if (wd < min && wd > 0) {
      p.x += ((p.x - wall.x) / wd) * (min - wd);
      p.y += ((p.y - wall.y) / wd) * (min - wd);
    }
  }
}
