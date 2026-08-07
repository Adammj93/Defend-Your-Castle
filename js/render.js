/* ============ All canvas drawing ============ */
'use strict';

const Render = (() => {
  // unit slots on the battlements (filled in hire order)
  const SLOTS = [
    { x: 240, y: 392 }, { x: 170, y: 302 }, { x: 110, y: 302 }, { x: 50, y: 302 },
    { x: 205, y: 392 }, { x: 140, y: 302 }, { x: 80, y: 302 },
  ];

  const clouds = [];
  for (let i = 0; i < 6; i++) {
    clouds.push({ x: U.rand(0, W), y: U.rand(40, 200), s: U.rand(0.6, 1.4), v: U.rand(4, 11) });
  }
  const hills = [];
  for (let i = 0; i < 14; i++) hills.push(U.rand(0.5, 1));

  // --------- background ---------
  function drawBackground(ctx, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#1d2a4f');
    sky.addColorStop(0.55, '#4a4470');
    sky.addColorStop(0.85, '#a45d4e');
    sky.addColorStop(1, '#d98e52');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, GROUND_Y);

    // low sun
    ctx.fillStyle = 'rgba(255, 214, 140, 0.9)';
    ctx.beginPath(); ctx.arc(980, 560, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 200, 120, 0.18)';
    ctx.beginPath(); ctx.arc(980, 560, 95, 0, Math.PI * 2); ctx.fill();

    // clouds
    ctx.fillStyle = 'rgba(235, 220, 235, 0.16)';
    for (const c of clouds) {
      const cx = (c.x + t * c.v) % (W + 260) - 130;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, 70 * c.s, 17 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 45 * c.s, c.y + 7, 45 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // distant hills, two bands
    ctx.fillStyle = '#3c3550';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let i = 0; i <= 13; i++) {
      ctx.quadraticCurveTo(i * 100 + 50, GROUND_Y - 150 * hills[i], (i + 1) * 100, GROUND_Y - 40);
    }
    ctx.lineTo(W, GROUND_Y); ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#4d4258';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let i = 13; i >= 0; i--) {
      ctx.quadraticCurveTo(i * 110 + 40, GROUND_Y - 85 * hills[13 - i], i * 110 - 30, GROUND_Y - 25);
    }
    ctx.lineTo(0, GROUND_Y); ctx.closePath(); ctx.fill();

    // enemy camp on the horizon
    drawCamp(ctx, t);

    // ground
    const gnd = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    gnd.addColorStop(0, '#4f6134');
    gnd.addColorStop(0.25, '#3c4b28');
    gnd.addColorStop(1, '#242d18');
    ctx.fillStyle = gnd;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(W, GROUND_Y); ctx.stroke();

    // grass tufts
    ctx.strokeStyle = 'rgba(120, 150, 70, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 30; i++) {
      const gx = (i * 137) % W, gy = GROUND_Y + 8 + (i * 53) % 50;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 7); ctx.stroke();
    }
  }

  function drawCamp(ctx, t) {
    for (let i = 0; i < 3; i++) {
      const tx = 1090 + i * 62, ty = GROUND_Y - 8 - i * 3;
      ctx.fillStyle = '#2c2030';
      ctx.beginPath();
      ctx.moveTo(tx - 26, ty); ctx.lineTo(tx, ty - 34); ctx.lineTo(tx + 26, ty);
      ctx.closePath(); ctx.fill();
      // torch flicker
      const fl = 2 + Math.sin(t * 9 + i * 2) * 1.4;
      ctx.fillStyle = 'rgba(255,160,60,0.85)';
      ctx.beginPath(); ctx.arc(tx + 32, ty - 14, fl, 0, Math.PI * 2); ctx.fill();
    }
  }

  // --------- castle ---------
  function crenellations(ctx, x0, x1, y, w, h) {
    for (let x = x0; x < x1; x += w * 2) {
      ctx.fillRect(x, y - h, w, h);
    }
  }

  function drawCastle(ctx, G, t) {
    const hpFrac = G.castle.hp / G.maxHp();
    const tint = hpFrac < 0.34 ? '#59493c' : hpFrac < 0.67 ? '#665a4c' : '#6f6557';

    // keep (far left, tall)
    ctx.fillStyle = '#5c5145';
    ctx.fillRect(10, 306, 190, GROUND_Y - 306);
    ctx.fillStyle = '#6a5e50';
    crenellations(ctx, 10, 200, 306, 16, 16);

    // inner tower + roof + flag
    ctx.fillStyle = '#655a4d';
    ctx.fillRect(58, 210, 96, 110);
    ctx.fillStyle = '#7a3c3c';
    ctx.beginPath();
    ctx.moveTo(48, 210); ctx.lineTo(106, 152); ctx.lineTo(164, 210);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4b3f35'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(106, 152); ctx.lineTo(106, 108); ctx.stroke();
    ctx.fillStyle = '#d8b83a';
    const wav = Math.sin(t * 3) * 5;
    ctx.beginPath();
    ctx.moveTo(106, 108);
    ctx.quadraticCurveTo(136 + wav, 114, 150 + wav, 121);
    ctx.lineTo(106, 126);
    ctx.closePath(); ctx.fill();

    // front wall
    ctx.fillStyle = tint;
    ctx.fillRect(200, 396, WALL_X - 200, GROUND_Y - 396);
    ctx.fillStyle = '#7a6f60';
    crenellations(ctx, 200, WALL_X, 396, 14, 14);

    // stone courses
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    for (let y = 330; y < GROUND_Y; y += 24) {
      ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(y > 396 ? WALL_X : 200, y); ctx.stroke();
    }
    for (let y = 330; y < GROUND_Y; y += 48) {
      for (let x = 30; x < WALL_X - 10; x += 40) {
        if (y < 396 && x > 200) continue;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 24); ctx.stroke();
      }
    }

    // gate
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath();
    ctx.moveTo(WALL_X - 52, GROUND_Y);
    ctx.lineTo(WALL_X - 52, 520);
    ctx.quadraticCurveTo(WALL_X - 26, 488, WALL_X, 520);
    ctx.lineTo(WALL_X, GROUND_Y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(200,170,110,0.25)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(WALL_X - 52 + i * 13, GROUND_Y);
      ctx.lineTo(WALL_X - 52 + i * 13, 505);
      ctx.stroke();
    }

    // battle damage cracks
    if (hpFrac < 0.75) drawCracks(ctx, 1);
    if (hpFrac < 0.5) drawCracks(ctx, 2);
    if (hpFrac < 0.25) drawCracks(ctx, 3);

    // conversion pit
    if (G.upgrades.pit) {
      const glow = 0.5 + Math.sin(t * 2.4) * 0.2;
      ctx.fillStyle = `rgba(70, 40, 110, ${glow * 0.4})`;
      ctx.beginPath(); ctx.ellipse(PIT_X, GROUND_Y + 12, 62, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0c0812';
      ctx.beginPath(); ctx.ellipse(PIT_X, GROUND_Y + 12, 50, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(150, 100, 220, ${glow})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(PIT_X, GROUND_Y + 12, 50, 14, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // hired units on the battlements
    G.units.forEach((u, i) => {
      const s = SLOTS[i % SLOTS.length];
      drawUnit(ctx, u, s.x, s.y, t);
    });
  }

  function drawCracks(ctx, seed) {
    ctx.strokeStyle = 'rgba(15,10,5,0.55)';
    ctx.lineWidth = 2;
    const pts = [[225 + seed * 9, 420], [40 + seed * 30, 380], [150 - seed * 20, 480]];
    for (const [cx, cy] of pts) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      let x = cx, y = cy;
      for (let i = 0; i < 4; i++) {
        x += ((seed * 31 + i * 17) % 20) - 10;
        y += 18 + ((seed * 13 + i * 7) % 14);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  function drawUnit(ctx, u, x, y, t) {
    const flash = u.flash > 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = u.type === 'archer' ? '#2c4a24' : '#2c2456';
    // legs + body
    ctx.beginPath();
    ctx.moveTo(-4, 0); ctx.lineTo(0, -10); ctx.lineTo(4, 0);
    ctx.moveTo(0, -10); ctx.lineTo(0, -24);
    ctx.stroke();
    // head
    ctx.fillStyle = '#e0b48a';
    ctx.beginPath(); ctx.arc(0, -29, 5, 0, Math.PI * 2); ctx.fill();
    if (u.type === 'archer') {
      // bow
      ctx.strokeStyle = '#7a5230';
      ctx.beginPath(); ctx.arc(9, -20, 8, -Math.PI / 2.2, Math.PI / 2.2); ctx.stroke();
      ctx.strokeStyle = flash ? '#fff' : '#cbb';
      ctx.beginPath(); ctx.moveTo(9, -27); ctx.lineTo(9, -13); ctx.stroke();
    } else {
      // wizard hat + staff
      ctx.fillStyle = '#3c2f7a';
      ctx.beginPath();
      ctx.moveTo(-8, -32); ctx.lineTo(0, -46); ctx.lineTo(8, -32);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6a4a26';
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(10, -30); ctx.stroke();
      ctx.fillStyle = flash ? '#fff' : '#7cc4ef';
      ctx.beginPath(); ctx.arc(10, -33, flash ? 6 : 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // --------- enemies: silhouette stick figures ---------
  function drawEnemy(ctx, e, t) {
    if (!e.alive) return;
    const h = e.h;
    const held = e.state === 'held';
    const thrown = e.state === 'thrown';
    const stunned = e.state === 'stun';
    const attacking = e.state === 'attack';

    ctx.save();
    ctx.translate(e.x, e.y);
    if (thrown) {
      ctx.translate(0, -h * 0.55);
      ctx.rotate(e.angle);
      ctx.translate(0, h * 0.55);
    } else if (stunned) {
      ctx.translate(0, -6);
      ctx.rotate(Math.PI / 2 * 0.92);
      ctx.translate(0, h * 0.4);
    }

    ctx.lineWidth = e.lw || ENEMY_TYPES[e.type].lw;
    ctx.lineCap = 'round';
    ctx.strokeStyle = e.hitFlash > 0 ? '#e8e0d0' : ENEMY_TYPES[e.type].color;
    ctx.fillStyle = ctx.strokeStyle;

    const leg = h * 0.38, torso = h * 0.34, headR = h * 0.14;
    const swing = held ? Math.sin(e.walkPhase) * 1.1
      : attacking ? Math.sin(t * 10 + e.id) * 0.5
      : Math.sin(e.walkPhase) * 0.55;

    // legs
    ctx.beginPath();
    ctx.moveTo(Math.sin(swing) * leg * 0.55, 0);
    ctx.lineTo(0, -leg);
    ctx.lineTo(-Math.sin(swing) * leg * 0.55, 0);
    ctx.stroke();
    // torso
    ctx.beginPath();
    ctx.moveTo(0, -leg);
    ctx.lineTo(0, -leg - torso);
    ctx.stroke();
    // head
    ctx.beginPath();
    ctx.arc(0, -leg - torso - headR, headR, 0, Math.PI * 2);
    ctx.fill();

    // arms + weapon
    const sy = -leg - torso * 0.85;
    if (e.type === 'bomber') {
      // both arms up holding a bomb
      ctx.beginPath();
      ctx.moveTo(0, sy); ctx.lineTo(-h * 0.18, sy - h * 0.3);
      ctx.moveTo(0, sy); ctx.lineTo(h * 0.18, sy - h * 0.3);
      ctx.stroke();
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(0, sy - h * 0.42, h * 0.17, 0, Math.PI * 2); ctx.fill();
      const sp = 1.5 + Math.sin(t * 20 + e.id) * 1.2;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(h * 0.06, sy - h * 0.6, sp, 0, Math.PI * 2); ctx.fill();
    } else {
      const armA = held ? Math.sin(e.walkPhase * 1.3) * 0.9
        : attacking ? -0.9 + Math.sin(t * 10 + e.id) * 0.9
        : swing * 0.8;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(-Math.cos(armA) * h * 0.24, sy + Math.sin(armA) * h * 0.18);
      ctx.moveTo(0, sy);
      const wx = -h * 0.26 - Math.cos(armA + 0.6) * h * 0.1;
      const wy = sy - Math.sin(armA + 0.6) * h * 0.2;
      ctx.lineTo(wx, wy);
      ctx.stroke();
      // weapon: sword for grunts/runners, club for brutes
      ctx.beginPath();
      if (e.type === 'brute') {
        ctx.lineWidth *= 1.5;
        ctx.moveTo(wx, wy); ctx.lineTo(wx - h * 0.22, wy - h * 0.3);
      } else {
        ctx.moveTo(wx, wy); ctx.lineTo(wx - h * 0.14, wy - h * 0.26);
      }
      ctx.stroke();
    }
    ctx.restore();

    // hp bar for damaged enemies
    if (e.hp < e.maxHp && !thrown) {
      const bw = 30, frac = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(e.x - bw / 2, e.y - h - 14, bw, 4);
      ctx.fillStyle = frac > 0.4 ? '#7ed382' : '#e2694f';
      ctx.fillRect(e.x - bw / 2, e.y - h - 14, bw * frac, 4);
    }
    // stun stars
    if (stunned) {
      ctx.fillStyle = '#f5e26b';
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + i * 2.1;
        ctx.beginPath();
        ctx.arc(e.x + Math.cos(a) * 16, e.y - h * 0.5 - 8 + Math.sin(a) * 5, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // --------- projectiles / effects ---------
  function drawArrow(ctx, a) {
    const ang = Math.atan2(a.vy, a.vx);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(ang);
    ctx.strokeStyle = '#d8c8a0';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(6, 0); ctx.stroke();
    ctx.fillStyle = '#999';
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(4, -3); ctx.lineTo(4, 3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawEffects(ctx, G, t) {
    for (const fx of G.effects) {
      if (fx.type === 'meteor') {
        // falling rock with fire trail
        const p = fx.t / fx.fall;
        const mx = fx.x + (1 - p) * 130, my = -40 + p * (GROUND_Y - (-40));
        ctx.strokeStyle = 'rgba(255,140,50,0.6)';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(mx + 26, my - 70); ctx.lineTo(mx, my); ctx.stroke();
        ctx.fillStyle = '#6b3f22';
        ctx.beginPath(); ctx.arc(mx, my, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,190,80,0.8)';
        ctx.beginPath(); ctx.arc(mx - 4, my - 4, 7, 0, Math.PI * 2); ctx.fill();
      } else if (fx.type === 'ring') {
        const p = fx.t / fx.life;
        ctx.strokeStyle = `rgba(255, 180, 90, ${1 - p})`;
        ctx.lineWidth = 6 * (1 - p) + 1;
        ctx.beginPath(); ctx.arc(fx.x, fx.y, fx.r * p, 0, Math.PI * 2); ctx.stroke();
      } else if (fx.type === 'bolt') {
        const p = fx.t / fx.life;
        ctx.strokeStyle = `rgba(150, 220, 255, ${1 - p})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(fx.x1, fx.y1);
        const segs = 6;
        for (let i = 1; i <= segs; i++) {
          const px = U.lerp(fx.x1, fx.x2, i / segs) + (i < segs ? U.rand(-12, 12) : 0);
          const py = U.lerp(fx.y1, fx.y2, i / segs) + (i < segs ? U.rand(-12, 12) : 0);
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      } else if (fx.type === 'heal') {
        const p = fx.t / fx.life;
        ctx.fillStyle = `rgba(255, 245, 170, ${(1 - p) * 0.9})`;
        for (let i = 0; i < 10; i++) {
          const a = i * 0.63 + t * 2;
          const r = 30 + p * 90;
          ctx.beginPath();
          ctx.arc(140 + Math.cos(a) * r, 460 - p * 120 + Math.sin(a) * r * 0.5, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // frost tint + drifting flakes
    if (G.frostT > 0) {
      const a = Math.min(0.22, G.frostT * 0.1);
      ctx.fillStyle = `rgba(140, 190, 255, ${a})`;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(220, 240, 255, 0.7)';
      for (let i = 0; i < 26; i++) {
        const fx2 = (i * 173 + t * 40) % W;
        const fy = (i * 97 + t * (60 + i * 3)) % H;
        ctx.beginPath(); ctx.arc(fx2, fy, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawParticles(ctx, G) {
    for (const p of G.particles) {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawTexts(ctx, G) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px Georgia';
    for (const ft of G.texts) {
      const p = ft.t / ft.life;
      ctx.globalAlpha = Math.max(0, 1 - p * p);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.txt, ft.x, ft.y - p * 46);
    }
    ctx.globalAlpha = 1;
  }

  function drawTargeting(ctx, G, t) {
    if (!G.selectedSpell) return;
    const P = G.pointer;
    ctx.strokeStyle = 'rgba(245, 197, 66, 0.9)';
    ctx.lineWidth = 2;
    const r = 26 + Math.sin(t * 6) * 4;
    ctx.beginPath(); ctx.arc(P.x, P.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(P.x - r - 8, P.y); ctx.lineTo(P.x - r + 6, P.y);
    ctx.moveTo(P.x + r - 6, P.y); ctx.lineTo(P.x + r + 8, P.y);
    ctx.moveTo(P.x, P.y - r - 8); ctx.lineTo(P.x, P.y - r + 6);
    ctx.moveTo(P.x, P.y + r - 6); ctx.lineTo(P.x, P.y + r + 8);
    ctx.stroke();
  }

  // --------- main draw ---------
  function draw(ctx, G, t) {
    ctx.save();
    if (G.shake > 0.2) {
      ctx.translate(U.rand(-G.shake, G.shake), U.rand(-G.shake, G.shake));
    }

    drawBackground(ctx, t);
    drawCastle(ctx, G, t);

    // draw non-held enemies first, held one on top
    for (const e of G.enemies) if (e.state !== 'held') drawEnemy(ctx, e, t);
    for (const e of G.enemies) if (e.state === 'held') drawEnemy(ctx, e, t);

    for (const a of G.arrows) drawArrow(ctx, a);
    drawEffects(ctx, G, t);
    drawParticles(ctx, G);
    drawTexts(ctx, G);
    drawTargeting(ctx, G, t);

    ctx.restore();

    // vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  return { draw, SLOTS };
})();
