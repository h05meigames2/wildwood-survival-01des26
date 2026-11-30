// Wildwood Survival — the game loop: input into the world, the world into
// the renderer, and the title / pause / game-over state machine. A staged
// screenshot (`?shot=`) replaces the fresh world with its scene.
import { CONFIG } from './config.js';
import { createWorld, updateWorld, movePlayer, swingAt, tryCraft, eatFood, addToast } from './world.js';
import { createInput, moveVector } from './input.js';
import { render, cameraFor } from './render.js';
import { unlockAudio, sfx } from './audio.js';
import { shotFromQuery } from './shots.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

let world = shotFromQuery();
if (!world) {
  const seed = (Date.now() % 2147483647) || 7;
  world = createWorld(seed);
  try {
    world.best = Number(localStorage.getItem('wildwood-best') || 0);
  } catch {
    world.best = 0;
  }
}
const rng = makeRng(world.seed * 31 + 11);

// Debug/QA handle: play-tests drive and inspect the live world through this.
window.__wildwood = { getWorld: () => world };

let last = performance.now();
let cam = cameraFor(world);

function screenToWorld(sx, sy) {
  return { x: sx + cam.x, y: sy + cam.y };
}

function startGame() {
  world.state = 'playing';
  addToast(world, 'Gather wood and stone before dusk — the wolves come at night');
  unlockAudio();
}

function handlePress(key) {
  if (world.state === 'title') {
    if (key === 'enter' || key === ' ') startGame();
    return;
  }
  if (world.state === 'over') {
    if (key === 'r' || key === 'enter' || key === ' ') {
      const seed = (Date.now() % 2147483647) || 7;
      const best = Math.max(world.best, world.score);
      world = createWorld(seed);
      world.best = best;
      try {
        localStorage.setItem('wildwood-best', String(best));
      } catch {
        // Best score is a nicety; losing it never blocks play.
      }
      cam = cameraFor(world);
      world.state = 'playing';
    }
    return;
  }
  if (key === 'p') {
    world.state = world.state === 'paused' ? 'playing' : 'paused';
    return;
  }
  if (world.state !== 'playing') return;
  if (key === '1') {
    if (tryCraft(world, 'axe')) sfx.craft();
  } else if (key === '2') {
    if (tryCraft(world, 'fire')) sfx.craft();
  } else if (key === '3') {
    if (tryCraft(world, 'wall')) sfx.craft();
  } else if (key === 'e') {
    const ate = eatFood(world);
    if (ate) sfx.eat();
  } else if (key === ' ') {
    // Space swings at whatever is nearest: a wolf, or a node in reach.
    const p = world.player;
    const res = swingAt(world, p.x + p.face * 60, p.y);
    if (res === 'hit') sfx.wolfHit();
    else if (res === 'gather') sfx.chop();
  }
}

function frame(now) {
  // dt is clamped so a slow frame (or a tab switch) never jumps the clock.
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  while (input.pressedQueue.length > 0) handlePress(input.pressedQueue.shift());
  while (input.clickQueue.length > 0) {
    const c = input.clickQueue.shift();
    unlockAudio();
    if (world.state === 'title') {
      startGame();
      continue;
    }
    if (world.state === 'over') {
      handlePress('r');
      continue;
    }
    if (world.state !== 'playing') continue;
    const w = screenToWorld(c.x, c.y);
    const res = swingAt(world, w.x, w.y);
    if (res === 'hit') sfx.wolfHit();
    else if (res === 'gather') sfx.chop();
  }

  if (world.state === 'playing' && !world.frozen) {
    const mv = moveVector(input);
    movePlayer(world, mv.x, mv.y, dt);
    const died = updateWorld(world, dt, rng);
    if (died === 'died') {
      sfx.hurt();
      const best = Math.max(world.best, world.score);
      world.best = best;
      try {
        localStorage.setItem('wildwood-best', String(best));
      } catch {
        // Best score is a nicety; losing it never blocks play.
      }
    }
  }

  cam = cameraFor(world);
  render(ctx, world, cam, now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
