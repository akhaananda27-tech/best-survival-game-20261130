// Emberfall — the painter. One canvas, everything procedural: pine forest, pond,
// campfire light, wolves in the dark, and a HUD drawn in the same hand as the world.
// The camera follows the player; night is a darkness overlay with holes of warm light
// cut out around the lantern and every campfire.
import { DAY_LENGTH, PLAYER, VIEW_HEIGHT, VIEW_WIDTH, VITALS, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// The two build buttons, laid out exactly as the HUD draws them, so a click test in
// the game and the paint in the renderer can never drift apart. `ctx` is any 2d
// context with the HUD font set (the renderer passes its own).
export function buildButtonRects(ctx) {
  const labels = [
    { key: 'campfire', label: '[B] Campfire  5 wood 3 stone' },
    { key: 'shelter', label: '[N] Shelter  8 wood 2 stone' },
  ];
  ctx.font = 'bold 14px system-ui, sans-serif';
  const rects = [];
  let by = VIEW_HEIGHT - 16;
  for (let i = labels.length - 1; i >= 0; i -= 1) {
    const w = ctx.measureText(labels[i].label).width + 52;
    by -= 40;
    rects.push({ key: labels[i].key, label: labels[i].label, x: VIEW_WIDTH - 16 - w, y: by, w, h: 32 });
  }
  return rects;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: 0, y: 0 };
  let stars = null;

  function makeStars() {
    const list = [];
    for (let i = 0; i < 130; i += 1) {
      list.push({ x: Math.random() * WORLD_WIDTH, y: Math.random() * WORLD_HEIGHT, r: Math.random() * 1.6 + 0.5, tw: Math.random() * Math.PI * 2 });
    }
    return list;
  }
  stars = makeStars();

  function toWorld(sx, sy) {
    return { x: sx + camera.x, y: sy + camera.y };
  }

  function toScreen(wx, wy) {
    return { x: wx - camera.x, y: wy - camera.y };
  }

  function updateCamera(player) {
    camera.x = clamp(player.x - VIEW_WIDTH / 2, 0, WORLD_WIDTH - VIEW_WIDTH);
    camera.y = clamp(player.y - VIEW_HEIGHT / 2, 0, WORLD_HEIGHT - VIEW_HEIGHT);
  }

  function drawGround(state, daylight) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    if (daylight > 0.6) {
      sky.addColorStop(0, '#7fb069');
      sky.addColorStop(1, '#5d9b52');
    } else if (daylight > 0.25) {
      sky.addColorStop(0, '#8a7f5e');
      sky.addColorStop(1, '#6b7a4e');
    } else {
      sky.addColorStop(0, '#2c3a4e');
      sky.addColorStop(1, '#22303f');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    // Grass tufts and wildflowers, fixed by a hash of their position.
    for (let gx = 0; gx < WORLD_WIDTH; gx += 46) {
      for (let gy = 0; gy < WORLD_HEIGHT; gy += 46) {
        const h = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
        const f = h - Math.floor(h);
        const p = toScreen(gx + f * 30, gy + ((h * 7) % 1) * 30);
        if (p.x < -20 || p.x > VIEW_WIDTH + 20 || p.y < -20 || p.y > VIEW_HEIGHT + 20) continue;
        ctx.strokeStyle = daylight > 0.4 ? 'rgba(46, 110, 52, 0.7)' : 'rgba(20, 40, 34, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 3, p.y - 8);
        ctx.moveTo(p.x + 4, p.y);
        ctx.lineTo(p.x + 7, p.y - 9);
        ctx.stroke();
        if (f > 0.86) {
          ctx.fillStyle = f > 0.95 ? '#e8b4d0' : '#f2e394';
          ctx.beginPath();
          ctx.arc(p.x + 2, p.y - 6, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // The pond, north-west of the clearing.
    const pond = toScreen(430, 330);
    ctx.fillStyle = daylight > 0.4 ? '#5fb2d9' : '#2c4d66';
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, 190, 120, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = daylight > 0.4 ? 'rgba(255,255,255,0.25)' : 'rgba(180,210,235,0.12)';
    ctx.beginPath();
    ctx.ellipse(pond.x - 40, pond.y - 30, 90, 26, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTree(item, time) {
    const p = toScreen(item.x, item.y);
    if (p.x < -90 || p.x > VIEW_WIDTH + 90 || p.y < -140 || p.y > VIEW_HEIGHT + 90) return;
    if (item.regrow > 0) {
      ctx.fillStyle = '#6d4c2f';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7fae5a';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 8, 5, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const sway = Math.sin(time * 0.9 + item.sway) * 2.5;
    const s = item.size;
    ctx.fillStyle = '#6d4c2f';
    ctx.fillRect(p.x - 5 * s, p.y - 14 * s, 10 * s, 16 * s);
    const tiers = [
      { w: 74, y: -22, h: 44 },
      { w: 58, y: -52, h: 40 },
      { w: 40, y: -80, h: 36 },
    ];
    for (const tier of tiers) {
      ctx.fillStyle = '#2f6b34';
      ctx.beginPath();
      ctx.moveTo(p.x + sway + tier.y * 0.12, p.y + tier.y - tier.h);
      ctx.lineTo(p.x - tier.w / 2 + sway, p.y + tier.y);
      ctx.lineTo(p.x + tier.w / 2 + sway, p.y + tier.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.moveTo(p.x + sway + tier.y * 0.12, p.y + tier.y - tier.h);
      ctx.lineTo(p.x - tier.w / 2 + sway, p.y + tier.y);
      ctx.lineTo(p.x + sway, p.y + tier.y - 6);
      ctx.closePath();
      ctx.fill();
    }
    if (item.hits < item.maxHits) {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x + 26 * s, p.y - 30 * s, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRock(item) {
    const p = toScreen(item.x, item.y);
    if (p.x < -60 || p.x > VIEW_WIDTH + 60 || p.y < -60 || p.y > VIEW_HEIGHT + 60) return;
    if (item.regrow > 0) {
      ctx.fillStyle = '#8b939c';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const s = item.size;
    ctx.fillStyle = '#7c8791';
    ctx.beginPath();
    ctx.moveTo(p.x - 26 * s, p.y + 6);
    ctx.lineTo(p.x - 14 * s, p.y - 20 * s);
    ctx.lineTo(p.x + 12 * s, p.y - 24 * s);
    ctx.lineTo(p.x + 28 * s, p.y + 4);
    ctx.lineTo(p.x + 10 * s, p.y + 12);
    ctx.lineTo(p.x - 14 * s, p.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(p.x - 14 * s, p.y - 20 * s);
    ctx.lineTo(p.x + 12 * s, p.y - 24 * s);
    ctx.lineTo(p.x + 2 * s, p.y - 4);
    ctx.closePath();
    ctx.fill();
    if (item.hits < item.maxHits) {
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.arc(p.x + 20 * s, p.y - 28 * s, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBush(item) {
    const p = toScreen(item.x, item.y);
    if (p.x < -60 || p.x > VIEW_WIDTH + 60 || p.y < -60 || p.y > VIEW_HEIGHT + 60) return;
    if (item.regrow > 0) {
      ctx.fillStyle = '#4d7a3f';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 4, 12, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const s = item.size;
    ctx.fillStyle = '#3f7a37';
    ctx.beginPath();
    ctx.arc(p.x - 12 * s, p.y - 6, 15 * s, 0, Math.PI * 2);
    ctx.arc(p.x + 12 * s, p.y - 6, 15 * s, 0, Math.PI * 2);
    ctx.arc(p.x, p.y - 16, 17 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e05252';
    for (const [ox, oy] of [[-10, -14], [6, -20], [14, -8], [-2, -6]]) {
      ctx.beginPath();
      ctx.arc(p.x + ox * s, p.y + oy * s, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShelter(shelter) {
    const p = toScreen(shelter.x, shelter.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 52, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.x - 44, p.y + 10);
    ctx.lineTo(p.x, p.y - 52);
    ctx.lineTo(p.x + 44, p.y + 10);
    ctx.stroke();
    ctx.fillStyle = '#a9805a';
    ctx.beginPath();
    ctx.moveTo(p.x - 40, p.y + 10);
    ctx.lineTo(p.x, p.y - 48);
    ctx.lineTo(p.x + 40, p.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a6b3f';
    ctx.beginPath();
    ctx.moveTo(p.x - 40, p.y + 10);
    ctx.lineTo(p.x, p.y - 48);
    ctx.lineTo(p.x, p.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c1f14';
    ctx.beginPath();
    ctx.moveTo(p.x - 12, p.y + 10);
    ctx.lineTo(p.x, p.y - 22);
    ctx.lineTo(p.x + 12, p.y + 10);
    ctx.closePath();
    ctx.fill();
  }

  function drawCampfire(fire, time) {
    const p = toScreen(fire.x, fire.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 44, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b939c';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 12, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(p.x - 18, p.y + 4);
    ctx.lineTo(p.x + 18, p.y - 4);
    ctx.moveTo(p.x - 18, p.y - 4);
    ctx.lineTo(p.x + 18, p.y + 4);
    ctx.stroke();
    const flick = Math.sin(time * 11 + fire.x) * 0.5 + Math.sin(time * 23) * 0.5;
    const h = 34 + flick * 5;
    const flame = ctx.createLinearGradient(p.x, p.y - h, p.x, p.y + 6);
    flame.addColorStop(0, '#ffe08a');
    flame.addColorStop(0.5, '#ff9d3c');
    flame.addColorStop(1, '#e0522e');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h);
    ctx.quadraticCurveTo(p.x + 14 + flick * 3, p.y - h * 0.45, p.x + 8, p.y + 4);
    ctx.quadraticCurveTo(p.x, p.y + 10, p.x - 8, p.y + 4);
    ctx.quadraticCurveTo(p.x - 14 - flick * 3, p.y - h * 0.45, p.x, p.y - h);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - h * 0.55);
    ctx.quadraticCurveTo(p.x + 7, p.y - h * 0.2, p.x, p.y + 2);
    ctx.quadraticCurveTo(p.x - 7, p.y - h * 0.2, p.x, p.y - h * 0.55);
    ctx.fill();
  }

  function drawWolf(wolf, time, night) {
    const p = toScreen(wolf.x, wolf.y);
    const bob = Math.sin(wolf.phase) * 2;
    const dir = wolf.x < 0 ? 1 : -1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // At night the fur catches the firelight, so the threat still reads in the dark.
    const fur = wolf.hitTimer > 0 ? '#9aa0a8' : (night ? '#878d96' : '#6f747c');
    const furDark = night ? '#6e747d' : '#5d6167';
    ctx.fillStyle = fur;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + bob, 30, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail, wagging.
    ctx.strokeStyle = furDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(p.x + 28, p.y - 2 + bob);
    ctx.quadraticCurveTo(p.x + 44, p.y - 12 + bob + Math.sin(time * 8) * 4, p.x + 46, p.y - 2 + bob);
    ctx.stroke();
    // Head, facing the player (left).
    ctx.fillStyle = fur;
    ctx.beginPath();
    ctx.arc(p.x - 26, p.y - 8 + bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x - 34, p.y - 18 + bob);
    ctx.lineTo(p.x - 30, p.y - 30 + bob);
    ctx.lineTo(p.x - 24, p.y - 19 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x - 24, p.y - 18 + bob);
    ctx.lineTo(p.x - 20, p.y - 30 + bob);
    ctx.lineTo(p.x - 14, p.y - 19 + bob);
    ctx.closePath();
    ctx.fill();
    // Snout and eyes — the eyes glow red at night.
    ctx.fillStyle = furDark;
    ctx.beginPath();
    ctx.ellipse(p.x - 36, p.y - 4 + bob, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = night ? '#ff5a4e' : '#1c1c22';
    if (night) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#ff5a4e';
      ctx.beginPath();
      ctx.arc(p.x - 30, p.y - 11 + bob, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ff5a4e';
    }
    ctx.beginPath();
    ctx.arc(p.x - 30, p.y - 11 + bob, night ? 3.4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Legs, mid-stride.
    ctx.strokeStyle = furDark;
    ctx.lineWidth = 5;
    const stride = Math.sin(wolf.phase) * 6;
    for (const [lx, off] of [[-16, stride], [16, -stride], [-8, -stride], [8, stride]]) {
      ctx.beginPath();
      ctx.moveTo(p.x + lx, p.y + 8 + bob);
      ctx.lineTo(p.x + lx + off, p.y + 14);
      ctx.stroke();
    }
    void dir;
  }

  function drawPlayer(player, time) {
    const p = toScreen(player.x, player.y);
    const bob = player.moving ? Math.sin(player.walkPhase) * 3 : Math.sin(time * 2) * 1.2;
    const hurt = player.hurtTimer > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 16, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = hurt ? '#c96a5a' : '#3e6b4f';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30 + bob);
    ctx.quadraticCurveTo(p.x - 20, p.y - 6 + bob, p.x - 16, p.y + 14);
    ctx.lineTo(p.x + 16, p.y + 14);
    ctx.quadraticCurveTo(p.x + 20, p.y - 6 + bob, p.x, p.y - 30 + bob);
    ctx.fill();
    // Belt and satchel.
    ctx.fillStyle = '#7a5a33';
    ctx.fillRect(p.x - 14, p.y - 2 + bob, 28, 5);
    ctx.fillStyle = '#8a6b3f';
    ctx.fillRect(p.x + 8, p.y + 2 + bob, 10, 12);
    // Hood and face.
    ctx.fillStyle = hurt ? '#c96a5a' : '#33573f';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 30 + bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(p.x + player.faceX * 3, p.y - 29 + bob + player.faceY * 2, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.arc(p.x - 3 + player.faceX * 3, p.y - 30 + bob, 1.6, 0, Math.PI * 2);
    ctx.arc(p.x + 3 + player.faceX * 3, p.y - 30 + bob, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Lantern in the off hand.
    const lx = p.x - 20;
    const ly = p.y - 6 + bob + Math.sin(time * 3) * 1.5;
    ctx.strokeStyle = '#3a2c18';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x - 14, p.y - 12 + bob);
    ctx.lineTo(lx, ly - 6);
    ctx.stroke();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(lx, ly, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a2c18';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(lx, ly, 5, 0, Math.PI * 2);
    ctx.stroke();
    // The axe, swinging.
    if (player.swingTimer > 0) {
      const t = 1 - player.swingTimer / PLAYER.swingSeconds;
      const angle = -1.4 + t * 2.6;
      const ax = p.x + 18;
      const ay = p.y - 10 + bob;
      const hx = ax + Math.cos(angle) * 30;
      const hy = ay + Math.sin(angle) * 30;
      ctx.strokeStyle = '#7a5a33';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + Math.cos(angle + 1.2) * 13, hy + Math.sin(angle + 1.2) * 13);
      ctx.lineTo(hx + Math.cos(angle - 0.6) * 13, hy + Math.sin(angle - 0.6) * 13);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7a5a33';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(p.x + 14, p.y - 8 + bob);
      ctx.lineTo(p.x + 24, p.y - 26 + bob);
      ctx.stroke();
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath();
      ctx.moveTo(p.x + 24, p.y - 26 + bob);
      ctx.lineTo(p.x + 34, p.y - 18 + bob);
      ctx.lineTo(p.x + 30, p.y - 30 + bob);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const s = toScreen(p.x, p.y);
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of state.floats) {
      const s = toScreen(f.x, f.y);
      ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, s.x, s.y);
    }
    ctx.globalAlpha = 1;
  }

  // The night darkness lives on its own canvas: the overlay is filled there, holes
  // of warm light are punched out of it with destination-out, and only then is it
  // laid over the world. (Punching the holes on the main canvas would erase the
  // world itself underneath them.)
  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = VIEW_WIDTH;
  nightCanvas.height = VIEW_HEIGHT;
  const nightCtx = nightCanvas.getContext('2d');

  function drawNight(state, daylight, time) {
    const nightAmount = 1 - daylight;
    if (nightAmount <= 0.02) return;
    // Stars before the darkness.
    ctx.save();
    ctx.globalAlpha = nightAmount * 0.9;
    for (const star of stars) {
      const s = toScreen(star.x, star.y);
      if (s.x < 0 || s.x > VIEW_WIDTH || s.y < 0 || s.y > VIEW_HEIGHT) continue;
      ctx.globalAlpha = nightAmount * (0.4 + 0.6 * Math.abs(Math.sin(time + star.tw)));
      ctx.fillStyle = '#e8f0ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // The moon.
    const moon = toScreen(state.player.x + 320, state.player.y - 300);
    ctx.save();
    ctx.globalAlpha = nightAmount * 0.95;
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath();
    ctx.arc(clamp(moon.x, 60, VIEW_WIDTH - 60), clamp(moon.y, 60, 220), 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,190,160,0.7)';
    ctx.beginPath();
    ctx.arc(clamp(moon.x, 60, VIEW_WIDTH - 60) - 8, clamp(moon.y, 60, 220) - 5, 5, 0, Math.PI * 2);
    ctx.arc(clamp(moon.x, 60, VIEW_WIDTH - 60) + 7, clamp(moon.y, 60, 220) + 8, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Darkness, with warm holes around the lantern and every fire.
    nightCtx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    nightCtx.globalCompositeOperation = 'source-over';
    nightCtx.fillStyle = `rgba(8, 14, 34, ${0.5 * nightAmount})`;
    nightCtx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    nightCtx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const pp = toScreen(state.player.x, state.player.y);
    holes.push({ x: pp.x, y: pp.y, r: 230 });
    for (const fire of state.campfires) {
      const fp = toScreen(fire.x, fire.y);
      holes.push({ x: fp.x, y: fp.y, r: 300 });
    }
    for (const hole of holes) {
      const g = nightCtx.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.7)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nightCtx.fillStyle = g;
      nightCtx.beginPath();
      nightCtx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      nightCtx.fill();
    }
    nightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(nightCanvas, 0, 0);

    // Warm firelight wash.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const fire of state.campfires) {
      const fp = toScreen(fire.x, fire.y);
      const flick = 0.75 + Math.sin(time * 11 + fire.x) * 0.1;
      const g = ctx.createRadialGradient(fp.x, fp.y, 8, fp.x, fp.y, 200);
      g.addColorStop(0, `rgba(255, 170, 60, ${0.20 * flick * nightAmount})`);
      g.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, 200, 0, Math.PI * 2);
      ctx.fill();
    }
    const lp = toScreen(state.player.x, state.player.y);
    const lg = ctx.createRadialGradient(lp.x, lp.y, 8, lp.x, lp.y, 150);
    lg.addColorStop(0, `rgba(255, 210, 122, ${0.12 * nightAmount})`);
    lg.addColorStop(1, 'rgba(255, 210, 122, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lp.x, lp.y, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function bar(x, y, w, h, fraction, fill, label, icon) {
    ctx.fillStyle = 'rgba(10, 16, 24, 0.62)';
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.fillStyle = fill;
    roundRect(ctx, x + 3, y + 3, Math.max(0, (w - 6) * clamp(fraction, 0, 1)), h - 6, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, 8);
    ctx.stroke();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${icon} ${label}`, x + 10, y + h / 2 + 4.5);
  }

  function drawHud(world, screen) {
    const state = world.state;
    const player = state.player;
    const inv = state.inventory;
    // Top-left: health and hunger.
    bar(16, 14, 260, 26, player.hp / VITALS.maxHealth, player.hp < 30 ? '#e05252' : '#58b368', `${Math.ceil(player.hp)} HP`, '♥');
    bar(16, 46, 260, 26, player.hunger / VITALS.maxHunger, player.hunger < 25 ? '#e08a3c' : '#e0a53c', `${Math.ceil(player.hunger)} hunger`, '🍖');
    // Top-centre: the day and the sun/moon dial.
    ctx.fillStyle = 'rgba(10, 16, 24, 0.62)';
    roundRect(ctx, VIEW_WIDTH / 2 - 130, 14, 260, 58, 10);
    ctx.fill();
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(`Day ${state.day}${state.won ? '  ★ SURVIVED' : ''}`, VIEW_WIDTH / 2, 38);
    const f = world.dayFraction();
    const night = world.isNight();
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    const clockLabel = night ? '☾ Night — wolves hunt' : (f < 0.08 ? '☀ Dawn' : (f > DAY_LENGTH / DAY_LENGTH * 0 + 0.54 && f < 0.62 ? '☀ Dusk' : '☀ Day'));
    ctx.fillText(clockLabel, VIEW_WIDTH / 2, 60);
    // Day dial: a small arc showing where the day stands.
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(VIEW_WIDTH / 2 + 108, 42, 12, Math.PI, 0);
    ctx.stroke();
    const dialAngle = Math.PI + f * Math.PI;
    ctx.fillStyle = night ? '#cdd8ff' : '#ffd27a';
    ctx.beginPath();
    ctx.arc(VIEW_WIDTH / 2 + 108 + Math.cos(dialAngle) * 12, 42 + Math.sin(dialAngle) * 12, 5, 0, Math.PI * 2);
    ctx.fill();

    // Top-right: inventory.
    const chips = [
      { label: 'Wood', value: inv.wood, color: '#8a6b3f' },
      { label: 'Stone', value: inv.stone, color: '#9aa3ad' },
      { label: 'Berries', value: inv.berries, color: '#e05252' },
    ];
    let cx = VIEW_WIDTH - 16;
    ctx.font = 'bold 15px system-ui, sans-serif';
    for (let i = chips.length - 1; i >= 0; i -= 1) {
      const chip = chips[i];
      const text = `${chip.label} ${chip.value}`;
      const w = ctx.measureText(text).width + 34;
      cx -= w + 8;
      ctx.fillStyle = 'rgba(10, 16, 24, 0.62)';
      roundRect(ctx, cx, 14, w, 30, 9);
      ctx.fill();
      ctx.fillStyle = chip.color;
      ctx.beginPath();
      ctx.arc(cx + 15, 29, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.fillText(text, cx + 26, 34);
    }
    ctx.fillStyle = 'rgba(10, 16, 24, 0.62)';
    roundRect(ctx, VIEW_WIDTH - 16 - 176, 50, 176, 24, 8);
    ctx.fill();
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(`Score ${state.score}  •  Gathered ${state.gathered}`, VIEW_WIDTH - 16 - 88, 66);

    // Bottom-right: build buttons with their costs.
    const buttons = buildButtonRects(ctx);
    for (const b of buttons) {
      const ok = b.key === 'campfire' ? inv.wood >= 5 && inv.stone >= 3 : inv.wood >= 8 && inv.stone >= 2;
      ctx.fillStyle = ok ? 'rgba(46, 90, 52, 0.85)' : 'rgba(10, 16, 24, 0.62)';
      roundRect(ctx, b.x, b.y, b.w, b.h, 9);
      ctx.fill();
      ctx.strokeStyle = ok ? '#7fae5a' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, b.x, b.y, b.w, b.h, 9);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.fillText(b.label, b.x + 12, b.y + 21);
    }

    // Bottom-left: controls reminder.
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('WASD move  •  Click: chop / mine / pick / fight  •  E eat berry  •  B campfire  •  N shelter', 16, VIEW_HEIGHT - 22);

    // A message banner under the top bar.
    if (state.messageTimer > 0 && state.message) {
      ctx.font = 'bold 16px system-ui, sans-serif';
      const w = ctx.measureText(state.message).width + 32;
      ctx.fillStyle = 'rgba(10, 16, 24, 0.72)';
      roundRect(ctx, VIEW_WIDTH / 2 - w / 2, 82, w, 34, 9);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, VIEW_WIDTH / 2, 104);
    }
    void screen;
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(8, 14, 24, 0.66)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(title, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 70);
    ctx.fillStyle = '#fff';
    ctx.font = '20px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 20 + i * 32);
    });
  }

  function draw(world, screen, best) {
    const state = world.state;
    const player = state.player;
    if (!player) return;
    updateCamera(player);
    const time = state.time;
    const daylight = world.daylight();
    ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    drawGround(state, daylight);

    // Everything standing in the world, painted back to front.
    const drawables = [];
    for (const tree of state.trees) drawables.push({ y: tree.y, draw: () => drawTree(tree, time) });
    for (const rock of state.rocks) drawables.push({ y: rock.y, draw: () => drawRock(rock) });
    for (const bush of state.bushes) drawables.push({ y: bush.y, draw: () => drawBush(bush) });
    for (const shelter of state.shelters) drawables.push({ y: shelter.y, draw: () => drawShelter(shelter) });
    for (const fire of state.campfires) drawables.push({ y: fire.y, draw: () => drawCampfire(fire, time) });
    for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(wolf, time, world.isNight()) });
    drawables.push({ y: player.y, draw: () => drawPlayer(player, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawParticles(state);
    drawNight(state, daylight, time);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(world, screen);

    if (screen === SCREEN_TITLE) {
      overlay('EMBERFALL', [
        'Survive the long nights in the pine wilds.',
        'Gather wood, stone and berries. Build a fire. Keep the wolves back.',
        `Best so far: ${best} day${best === 1 ? '' : 's'} survived.  Press Space or click to begin.`,
      ], '#ffd27a');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The forest waits. Press P to keep going.'], '#cdd8ff');
    } else if (screen === SCREEN_OVER) {
      overlay('THE WILD CLAIMS YOU', [
        `You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} and gathered ${state.gathered} things.`,
        `Score ${state.score}  •  Best ${Math.max(best, state.day - 1)} day${Math.max(best, state.day - 1) === 1 ? '' : 's'}.`,
        'Press Space or click to try again.',
      ], '#ff6b5e');
    }
    if (state.won && screen === SCREEN_PLAY) {
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd27a';
      ctx.fillText('★ YOU SURVIVED THE EMBERFALL NIGHTS ★', VIEW_WIDTH / 2, 130);
    }
  }

  return { draw, toWorld, camera };
}
