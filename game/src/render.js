// Wildwood Survival — everything the player sees: the clearing, the
// day/night light, the campfire glow, the wolves, and the HUD. Reads the
// world from world.js and paints it on one canvas.
import { CONFIG, phaseAt } from './config.js';

const TAU = Math.PI * 2;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Sky tint and darkness for a moment in the day cycle.
export function lightFor(timeSec) {
  const t = ((timeSec % CONFIG.dayLength) + CONFIG.dayLength) % CONFIG.dayLength;
  if (t < 44) return { tint: 'rgba(255, 236, 170, 0)', dark: 0.0, sun: 1 };
  if (t < 52) { const k = (t - 44) / 8; return { tint: `rgba(255, 150, 60, ${0.16 * k})`, dark: 0.08 * k, sun: 1 - k }; }
  if (t < 68) { const k = (t - 52) / 16; return { tint: `rgba(255, 110, 50, ${0.16 - 0.04 * k})`, dark: 0.08 + 0.22 * k, sun: 0 }; }
  if (t < 90) return { tint: 'rgba(20, 30, 90, 0.10)', dark: 0.52, sun: 0 };
  const k = (t - 90) / 10; return { tint: `rgba(255, 170, 110, ${0.10 * (1 - k)})`, dark: 0.52 * (1 - k), sun: k };
}

function drawTree(ctx, n, night) {
  const s = n.size;
  ctx.save();
  ctx.translate(n.x, n.y);
  // Trunk.
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-5 * s, -6 * s, 10 * s, 26 * s);
  // Canopy: three overlapping crowns, swaying a little.
  const sway = Math.sin(n.sway + performance.now() / 1400) * 2;
  ctx.fillStyle = night ? '#1d3a1e' : '#2f6b2a';
  ctx.beginPath(); ctx.arc(sway, -22 * s, 26 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = night ? '#265026' : '#3a7d33';
  ctx.beginPath(); ctx.arc(-14 * s + sway, -10 * s, 19 * s, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(14 * s + sway, -10 * s, 19 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = night ? '#2f5e2c' : '#4a9440';
  ctx.beginPath(); ctx.arc(sway, -30 * s, 15 * s, 0, TAU); ctx.fill();
  if (n.amount <= 0) {
    // A stump, waiting to regrow.
    ctx.fillStyle = '#7a5a35';
    ctx.beginPath(); ctx.arc(0, 16 * s, 12 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#a87c48';
    ctx.beginPath(); ctx.arc(0, 16 * s, 8 * s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, n, night) {
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.fillStyle = night ? '#4a4a52' : '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(-22 * n.size, 8);
  ctx.lineTo(-12 * n.size, -16 * n.size);
  ctx.lineTo(10 * n.size, -18 * n.size);
  ctx.lineTo(24 * n.size, 6);
  ctx.lineTo(12 * n.size, 14);
  ctx.lineTo(-14 * n.size, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = night ? '#5d5d66' : '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(-12 * n.size, -16 * n.size);
  ctx.lineTo(10 * n.size, -18 * n.size);
  ctx.lineTo(4 * n.size, -4);
  ctx.lineTo(-8 * n.size, -2);
  ctx.closePath();
  ctx.fill();
  if (n.amount <= 0) {
    ctx.fillStyle = '#6e6e76';
    ctx.beginPath(); ctx.arc(0, 8, 10, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawBush(ctx, n, night) {
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.fillStyle = night ? '#1e3d1c' : '#2e6b2e';
  ctx.beginPath(); ctx.arc(-10, 2, 15 * n.size, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(10, 4, 16 * n.size, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -8, 15 * n.size, 0, TAU); ctx.fill();
  if (n.amount > 0) {
    ctx.fillStyle = '#e0526e';
    for (const [bx, by] of [[-12, -4], [4, -12], [12, 4], [-2, 6]]) {
      ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

function drawFire(ctx, f, now) {
  const flick = Math.sin(now / 90) * 0.5 + Math.sin(now / 47) * 0.5;
  // Stone ring.
  ctx.fillStyle = '#7d7d84';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 26, f.y + Math.sin(a) * 12, 7, 0, TAU);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#5a3a1c';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(f.x - 16, f.y + 6); ctx.lineTo(f.x + 16, f.y - 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(f.x - 16, f.y - 6); ctx.lineTo(f.x + 16, f.y + 6); ctx.stroke();
  // Flame, flickering.
  const h = 34 + flick * 6;
  const grad = ctx.createRadialGradient(f.x, f.y - 12, 2, f.x, f.y - 12, 34);
  grad.addColorStop(0, 'rgba(255, 240, 160, 0.95)');
  grad.addColorStop(0.5, 'rgba(255, 150, 40, 0.85)');
  grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(f.x - 16, f.y);
  ctx.quadraticCurveTo(f.x - 12, f.y - h, f.x, f.y - h - 8);
  ctx.quadraticCurveTo(f.x + 12, f.y - h, f.x + 16, f.y);
  ctx.closePath();
  ctx.fill();
}

function drawWall(ctx, w) {
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-30, -14, 60, 28);
  ctx.fillStyle = '#8f6238';
  ctx.fillRect(-30, -14, 60, 10);
  ctx.fillStyle = '#5a3a1c';
  ctx.fillRect(-30, 10, 60, 4);
  // Log ends.
  ctx.fillStyle = '#a87c48';
  ctx.beginPath(); ctx.arc(-30, 0, 7, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(30, 0, 7, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawWolf(ctx, w, night) {
  ctx.save();
  ctx.translate(w.x, w.y);
  const dir = w.fleeing ? -1 : 1;
  const bob = Math.sin(w.walkT) * 2;
  ctx.fillStyle = w.flashT > 0 ? '#e8e8e8' : night ? '#5a5a66' : '#6f6f7d';
  // Tail.
  ctx.beginPath();
  ctx.ellipse(-20 * dir, -4 + bob * 0.4, 12, 5, -0.5 * dir, 0, TAU);
  ctx.fill();
  // Body.
  ctx.beginPath();
  ctx.ellipse(0, bob * 0.5, 26, 14, 0, 0, TAU);
  ctx.fill();
  // Head.
  ctx.beginPath();
  ctx.arc(24 * dir, -6 + bob * 0.5, 12, 0, TAU);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(16 * dir, -14);
  ctx.lineTo(20 * dir, -26);
  ctx.lineTo(26 * dir, -14);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(26 * dir, -14);
  ctx.lineTo(30 * dir, -25);
  ctx.lineTo(34 * dir, -12);
  ctx.closePath();
  ctx.fill();
  // Snout.
  ctx.fillStyle = w.flashT > 0 ? '#e8e8e8' : '#4a4a55';
  ctx.beginPath();
  ctx.ellipse(34 * dir, -4 + bob * 0.5, 8, 5, 0, 0, TAU);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = w.flashT > 0 ? '#e8e8e8' : night ? '#4a4a55' : '#5d5d6b';
  ctx.lineWidth = 4;
  for (const lx of [-16, -6, 8, 18]) {
    const lift = Math.sin(w.walkT + lx) * 4;
    ctx.beginPath();
    ctx.moveTo(lx, 8);
    ctx.lineTo(lx + (w.fleeing ? -lift : lift), 18);
    ctx.stroke();
  }
  // Red eyes — the night threat, glowing.
  const eyeY = -8 + bob * 0.5;
  ctx.fillStyle = '#ff2e1f';
  ctx.shadowColor = '#ff2e1f';
  ctx.shadowBlur = night ? 12 : 4;
  ctx.beginPath(); ctx.arc(26 * dir, eyeY, 3.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(32 * dir, eyeY - 1, 2.6, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawPlayer(ctx, p, hasAxe, night) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const bob = p.moving ? Math.sin(p.walkT) * 3 : Math.sin(performance.now() / 600) * 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 18, 18, 6, 0, 0, TAU); ctx.fill();
  // Cloak body.
  ctx.fillStyle = night ? '#7a5a2e' : '#b98a3e';
  ctx.beginPath();
  ctx.moveTo(0, -26 + bob * 0.3);
  ctx.quadraticCurveTo(18, -6, 16, 16);
  ctx.quadraticCurveTo(0, 22, -16, 16);
  ctx.quadraticCurveTo(-18, -6, 0, -26 + bob * 0.3);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#8a6528';
  ctx.beginPath(); ctx.arc(0, -16 + bob * 0.3, 12, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f2c98f';
  ctx.beginPath(); ctx.arc(p.face * 3, -14 + bob * 0.3, 7, 0, TAU); ctx.fill();
  // Eyes.
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(p.face * 3 - 2.5, -15 + bob * 0.3, 1.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(p.face * 3 + 2.5, -15 + bob * 0.3, 1.4, 0, TAU); ctx.fill();
  // Axe in hand when crafted; a swing arcs it.
  if (hasAxe) {
    const swing = p.swingT > 0 ? (0.28 - p.swingT) / 0.28 : 0;
    const ang = -0.9 + swing * 2.2;
    ctx.save();
    ctx.translate(p.face * 16, 2);
    ctx.rotate(ang * p.face);
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.stroke();
    ctx.fillStyle = '#c9c9c9';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(12, -20); ctx.lineTo(0, -14); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawBar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(4, (w - 4) * clamp(frac, 0, 1)), h - 4, 4); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
}

export function render(ctx, world, cam, now) {
  const { viewW, viewH } = CONFIG;
  const night = phaseAt(world.time) === 'NIGHT' || phaseAt(world.time) === 'DUSK';
  const light = lightFor(world.time);
  ctx.clearRect(0, 0, viewW, viewH);

  // ---- world ----
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  // Ground: green base with soft patches.
  ctx.fillStyle = night ? '#1c3319' : '#4a7a35';
  ctx.fillRect(cam.x - 20, cam.y - 20, viewW + 40, viewH + 40);
  ctx.fillStyle = night ? '#22401e' : '#557f3c';
  for (const g of world.grass) {
    if (g.x < cam.x - 30 || g.x > cam.x + viewW + 30 || g.y < cam.y - 30 || g.y > cam.y + viewH + 30) continue;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.a);
    ctx.fillRect(-1, -8 * g.s, 2, 10 * g.s);
    ctx.fillRect(3, -6 * g.s, 2, 8 * g.s);
    ctx.restore();
  }
  // Dirt clearing around the spawn.
  ctx.fillStyle = night ? '#3a2c1c' : '#8a6f45';
  ctx.beginPath();
  ctx.ellipse(CONFIG.worldW / 2, CONFIG.worldH / 2, 230, 170, 0, 0, TAU);
  ctx.fill();
  for (const f of world.flowers) {
    if (f.x < cam.x - 10 || f.x > cam.x + viewW + 10 || f.y < cam.y - 10 || f.y > cam.y + viewH + 10) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, 3, 0, TAU); ctx.fill();
  }
  // Stars at night, above the ground.
  if (night) {
    for (const s of world.stars) {
      if (s.x < cam.x || s.x > cam.x + viewW || s.y < cam.y || s.y > cam.y + viewH) continue;
      ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.4 * Math.sin(now / 500 + s.tw)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    }
  }
  // Nodes, fires, walls, pickups — sorted by y so nearer things overlap.
  const drawables = [];
  for (const n of world.nodes) drawables.push({ y: n.y, draw: () => (n.kind === 'tree' ? drawTree : n.kind === 'rock' ? drawRock : drawBush)(ctx, n, night) });
  for (const f of world.fires) drawables.push({ y: f.y, draw: () => drawFire(ctx, f, now) });
  for (const w of world.walls) drawables.push({ y: w.y, draw: () => drawWall(ctx, w) });
  for (const pk of world.pickups) {
    drawables.push({
      y: pk.y,
      draw: () => {
        ctx.fillStyle = '#c65a3a';
        ctx.beginPath(); ctx.ellipse(pk.x, pk.y, 12, 8, 0.3, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e8a34c';
        ctx.beginPath(); ctx.ellipse(pk.x, pk.y - 2, 7, 4, 0.3, 0, TAU); ctx.fill();
      },
    });
  }
  for (const w of world.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, night) });
  drawables.push({ y: world.player.y, draw: () => drawPlayer(ctx, world.player, world.hasAxe, night) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Floating texts.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const fl of world.floats) {
    ctx.globalAlpha = clamp(1.4 - fl.t, 0, 1);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;

  // ---- light: dusk tint, night darkness, firelight holes ----
  if (light.tint !== 'rgba(255, 236, 170, 0)') {
    ctx.fillStyle = light.tint;
    ctx.fillRect(cam.x - 20, cam.y - 20, viewW + 40, viewH + 40);
  }
  if (light.dark > 0) {
    ctx.fillStyle = `rgba(8, 12, 40, ${light.dark})`;
    ctx.fillRect(cam.x - 20, cam.y - 20, viewW + 40, viewH + 40);
    // Punch warm light back around each fire and a small halo on the player.
    ctx.globalCompositeOperation = 'lighter';
    for (const f of world.fires) {
      const g = ctx.createRadialGradient(f.x, f.y, 10, f.x, f.y, CONFIG.fireLightRadius);
      g.addColorStop(0, 'rgba(255, 170, 60, 0.55)');
      g.addColorStop(0.6, 'rgba(255, 120, 40, 0.22)');
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(f.x, f.y, CONFIG.fireLightRadius, 0, TAU); ctx.fill();
    }
    const pg = ctx.createRadialGradient(world.player.x, world.player.y, 10, world.player.x, world.player.y, 130);
    pg.addColorStop(0, 'rgba(255, 220, 150, 0.20)');
    pg.addColorStop(1, 'rgba(255, 220, 150, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(world.player.x, world.player.y, 130, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();

  // ---- HUD (screen space) ----
  const phase = phaseAt(world.time);
  ctx.fillStyle = 'rgba(10, 18, 10, 0.72)';
  ctx.beginPath(); ctx.roundRect(10, 10, viewW - 20, 52, 10); ctx.fill();
  drawBar(ctx, 24, 22, 250, 26, world.health / 100, world.health > 30 ? '#c0392b' : '#e74c3c', 'HEALTH', `${Math.ceil(world.health)}`);
  drawBar(ctx, 288, 22, 250, 26, world.hunger / 100, '#e67e22', 'HUNGER', `${Math.ceil(world.hunger)}`);
  // Day clock.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${world.day} — ${phase}`, 560, 35);
  const dayFrac = (world.time % CONFIG.dayLength) / CONFIG.dayLength;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.roundRect(760, 26, 180, 12, 6); ctx.fill();
  ctx.fillStyle = phase === 'NIGHT' ? '#7d8fd4' : phase === 'DUSK' ? '#e08a4c' : '#ffd23e';
  ctx.beginPath(); ctx.roundRect(762, 28, Math.max(6, 176 * dayFrac), 8, 4); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${world.score}`, viewW - 24, 35);

  // Inventory + crafting bar.
  ctx.fillStyle = 'rgba(10, 18, 10, 0.72)';
  ctx.beginPath(); ctx.roundRect(10, viewH - 52, viewW - 20, 42, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`WOOD ${world.inv.wood}    STONE ${world.inv.stone}    BERRY ${world.inv.berry}    MEAT ${world.inv.meat}${world.hasAxe ? '    AXE ✓' : ''}`, 24, viewH - 31);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('[1] Axe 3W+2S   [2] Fire 5W+3S   [3] Wall 4W   [E] Eat   [P] Pause', viewW - 24, viewH - 31);

  // Toasts.
  ctx.textAlign = 'center';
  let ty = 78;
  for (const t of world.toasts) {
    ctx.globalAlpha = clamp(3.2 - t.t, 0, 1);
    ctx.fillStyle = 'rgba(10, 18, 10, 0.8)';
    const w = ctx.measureText(t.text).width + 28;
    ctx.beginPath(); ctx.roundRect(viewW / 2 - w / 2, ty, w, 30, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(t.text, viewW / 2, ty + 16);
    ty += 38;
  }
  ctx.globalAlpha = 1;

  // Wolf warning at night, just above the inventory bar so it never
  // collides with the toasts at the top.
  if ((phase === 'NIGHT' || phase === 'DUSK') && world.wolves.length > 0 && world.state === 'playing') {
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`! ${world.wolves.length} WOLF${world.wolves.length > 1 ? 'VES' : ''} HUNTING — STAY NEAR THE FIRE`, viewW / 2, viewH - 66);
  }

  // ---- screens ----
  if (world.state === 'title') {
    ctx.fillStyle = 'rgba(6, 14, 8, 0.55)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 84px Georgia, serif';
    ctx.fillText('WILDWOOD', viewW / 2, 250);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 84px Georgia, serif';
    ctx.fillText('SURVIVAL', viewW / 2, 340);
    ctx.fillStyle = '#d9e8c9';
    ctx.font = '24px Georgia, serif';
    ctx.fillText('Gather by day. Craft by the fire. Survive the wolves at night.', viewW / 2, 405);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Click or press Enter to play', viewW / 2, 480);
    ctx.fillStyle = '#c9d8b9';
    ctx.font = '17px sans-serif';
    ctx.fillText('WASD walk  •  Click gather / fight  •  1 axe  2 campfire  3 wall  •  E eat  •  P pause', viewW / 2, 530);
    if (world.best > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`Best score: ${world.best}`, viewW / 2, 575);
    }
  } else if (world.state === 'paused') {
    ctx.fillStyle = 'rgba(6, 14, 8, 0.6)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', viewW / 2, viewH / 2 - 10);
    ctx.font = '20px sans-serif';
    ctx.fillText('Press P to keep surviving', viewW / 2, viewH / 2 + 40);
  } else if (world.state === 'over') {
    ctx.fillStyle = 'rgba(10, 4, 4, 0.72)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 62px Georgia, serif';
    ctx.fillText('THE WILDWOOD CLAIMS YOU', viewW / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '24px Georgia, serif';
    ctx.fillText(world.overReason, viewW / 2, 360);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`You survived ${world.day - 1} night${world.day - 1 === 1 ? '' : 's'}  •  Score ${world.score}`, viewW / 2, 420);
    ctx.fillStyle = '#c9d8b9';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Gathered ${world.gathers} times  •  Drove off ${world.wolvesDrivenOff} wolves`, viewW / 2, 460);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Press R to try again', viewW / 2, 520);
  }
}

// Camera follows the player, clamped to the world.
export function cameraFor(world) {
  const { viewW, viewH, worldW, worldH } = CONFIG;
  return {
    x: clamp(world.player.x - viewW / 2, 0, worldW - viewW),
    y: clamp(world.player.y - viewH / 2, 0, worldH - viewH),
  };
}
