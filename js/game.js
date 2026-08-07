/* ============ Core game state, waves, physics, spells ============ */
'use strict';

const SPELL_DEFS = [
  { id: 'meteor', key: '1', icon: '☄️', name: 'Meteor', cost: 40, targeted: true },
  { id: 'frost',  key: '2', icon: '❄️', name: 'Frost Nova', cost: 35, targeted: false },
  { id: 'heal',   key: '3', icon: '✨', name: 'Blessing', cost: 50, targeted: false },
];

const Game = {
  state: 'title',   // title | playing | shop | paused | gameover
  time: 0,
  wave: 1,
  gold: 0,
  score: 0,
  kills: 0,
  throwKills: 0,
  goldEarned: 0,
  castle: { hp: 300 },
  mana: 60,
  frostT: 0,
  shake: 0,
  upgrades: {},
  enemies: [],
  arrows: [],
  effects: [],
  particles: [],
  texts: [],
  units: [],
  spawnQueue: [],
  spawnT: 0,
  held: null,
  selectedSpell: null,
  pointer: { x: W / 2, y: H / 2 },
  pointerHistory: [],
  pausedFrom: null,

  // ---- derived stats from upgrade levels ----
  maxHp() { return 300 + 75 * (this.upgrades.wall || 0); },
  manaMax() { return 100 + 30 * (this.upgrades.mana || 0); },
  manaRegen() { return 2.5 + 0.9 * (this.upgrades.mana || 0); },
  throwMul() { return 1 + 0.18 * (this.upgrades.grip || 0); },
  spellLv(id) { return this.upgrades[id] || 0; },

  // ---- lifecycle ----
  newRun() {
    this.time = 0;
    this.wave = 1;
    this.gold = 40;
    this.score = 0;
    this.kills = 0;
    this.throwKills = 0;
    this.goldEarned = 40;
    this.upgrades = {};
    this.castle.hp = this.maxHp();
    this.mana = 60;
    this.frostT = 0;
    this.shake = 0;
    this.enemies = [];
    this.arrows = [];
    this.effects = [];
    this.particles = [];
    this.texts = [];
    this.units = [];
    this.spawnQueue = [];
    this.held = null;
    this.selectedSpell = null;
  },

  startGame() {
    this.newRun();
    this.state = 'playing';
    this.startWave(1);
    UI.showScreen('playing');
    AudioMan.startMusic();
  },

  startWave(n) {
    this.wave = n;
    this.spawnQueue = this.buildQueue(n);
    this.spawnT = 1.4;
    this.state = 'playing';
    UI.showScreen('playing');
    UI.banner(`WAVE ${n}`, this.waveHint(n));
    AudioMan.sfx('horn');
  },

  waveHint(n) {
    if (n === 1) return 'Grab them and throw them!';
    if (n === 2) return 'Runners incoming — they are quick';
    if (n === 4) return 'Brutes! Too heavy for gentle tosses';
    if (n === 6) return 'Bombers! Do not let them reach the gate';
    if (n % 5 === 0) return 'A massive assault approaches';
    return '';
  },

  buildQueue(n) {
    const total = Math.min(48, 5 + n * 3 + (n % 5 === 0 ? 6 : 0));
    const q = [];
    for (let i = 0; i < total; i++) {
      const roll = [];
      roll.push(['grunt', 10]);
      if (n >= 2) roll.push(['runner', 3 + n * 0.6]);
      if (n >= 4) roll.push(['brute', 1 + n * 0.45]);
      if (n >= 6) roll.push(['bomber', 1 + n * 0.35]);
      const sum = roll.reduce((s, r) => s + r[1], 0);
      let pick = Math.random() * sum;
      for (const [type, w] of roll) {
        pick -= w;
        if (pick <= 0) { q.push(type); break; }
      }
    }
    return q;
  },

  // ---- per-frame update ----
  update(dt) {
    this.time += dt;
    if (this.frostT > 0) this.frostT -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    this.mana = Math.min(this.manaMax(), this.mana + this.manaRegen() * dt);

    // spawn
    if (this.spawnQueue.length > 0) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.enemies.push(new Enemy(this.spawnQueue.shift(), this.wave));
        const interval = Math.max(0.45, 2.1 - this.wave * 0.1);
        this.spawnT = interval * U.rand(0.55, 1.45);
      }
    }

    // held enemy follows the pointer (heavier = laggier)
    if (this.held) {
      const e = this.held;
      const rate = Math.min(1, dt * (14 / e.mass) * this.throwMul());
      const nx = U.clamp(e.x + (this.pointer.x - e.x) * rate, -20, W + 20);
      const ny = U.clamp(e.y + (this.pointer.y + e.h * 0.55 - e.y) * rate, 60, GROUND_Y);
      if (dt > 0) { e.vx = (nx - e.x) / dt; e.vy = (ny - e.y) / dt; }
      e.x = nx; e.y = ny;
    }

    for (const e of this.enemies) e.update(dt, this);
    this.enemies = this.enemies.filter(e => e.alive || e.deathT < 0.1);

    // hired units fire
    for (const u of this.units) {
      if (u.flash > 0) u.flash -= dt;
      u.cd -= dt;
      if (u.cd <= 0) this.unitFire(u);
    }

    for (const a of this.arrows) a.update(dt, this);
    this.arrows = this.arrows.filter(a => !a.dead);

    // timed effects
    for (const fx of this.effects) {
      fx.t += dt;
      if (fx.type === 'meteor' && !fx.hit && fx.t >= fx.fall) {
        fx.hit = true;
        this.explodeAt(fx.x, GROUND_Y, fx.r, fx.dmg);
      }
    }
    this.effects = this.effects.filter(fx => fx.t < (fx.life || fx.fall + 0.05));

    for (const p of this.particles) {
      p.t += dt;
      p.vy += 1400 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > GROUND_Y + 16) { p.y = GROUND_Y + 16; p.vy *= -0.35; p.vx *= 0.7; }
    }
    this.particles = this.particles.filter(p => p.t < p.life);

    for (const ft of this.texts) ft.t += dt;
    this.texts = this.texts.filter(ft => ft.t < ft.life);

    // wave cleared?
    if (this.state === 'playing' &&
        this.spawnQueue.length === 0 &&
        this.enemies.every(e => !e.alive)) {
      this.waveEnd();
    }
  },

  unitFire(u) {
    if (u.type === 'archer') {
      let best = null, bx = Infinity;
      for (const e of this.enemies) {
        if (!e.alive || e.state === 'held' || e.x < BEHIND_X) continue;
        if (e.x < bx) { bx = e.x; best = e; }
      }
      if (!best) { u.cd = 0.3; return; }
      const slot = Render.SLOTS[this.units.indexOf(u) % Render.SLOTS.length];
      const lead = best.state === 'walk' ? -best.speed * 0.5 : 0;
      this.arrows.push(new Arrow(slot.x, slot.y - 26, best.x + lead, best.centerY(), 9));
      u.cd = 1.6 * U.rand(0.85, 1.15);
      u.flash = 0.12;
      AudioMan.sfx('arrow');
    } else { // wizard
      let best = null, bh = -1;
      for (const e of this.enemies) {
        if (!e.alive || e.state === 'held' || e.x < BEHIND_X) continue;
        if (e.hp > bh) { bh = e.hp; best = e; }
      }
      if (!best) { u.cd = 0.4; return; }
      const slot = Render.SLOTS[this.units.indexOf(u) % Render.SLOTS.length];
      this.effects.push({
        type: 'bolt', t: 0, life: 0.22,
        x1: slot.x + 10, y1: slot.y - 33, x2: best.x, y2: best.centerY(),
      });
      best.hurt(26, this, 'zap');
      u.cd = 2.8 * U.rand(0.85, 1.15);
      u.flash = 0.18;
      AudioMan.sfx('zap');
    }
  },

  addUnit(type) {
    this.units.push({ type, cd: U.rand(0.3, 1.2), flash: 0 });
  },

  // ---- grabbing & throwing ----
  tryGrab(x, y) {
    let best = null, bd = 52 * 52;
    for (const e of this.enemies) {
      if (!e.grabbable) continue;
      const d = U.dist2(x, y, e.x, e.centerY());
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return false;
    best.state = 'held';
    best.vx = best.vy = 0;
    best.angle = 0;
    this.held = best;
    AudioMan.sfx('grab');
    return true;
  },

  hoverGrabbable(x, y) {
    for (const e of this.enemies) {
      if (e.grabbable && U.dist2(x, y, e.x, e.centerY()) < 52 * 52) return true;
    }
    return false;
  },

  releaseHeld() {
    const e = this.held;
    if (!e) return;
    this.held = null;

    // throw velocity: average pointer movement over the last ~90ms
    const hist = this.pointerHistory;
    const now = performance.now();
    let vx = e.vx, vy = e.vy;
    const old = hist.find(p => now - p.t <= 100);
    const last = hist[hist.length - 1];
    if (old && last && last.t > old.t + 8) {
      const dtms = (last.t - old.t) / 1000;
      vx = (last.x - old.x) / dtms;
      vy = (last.y - old.y) / dtms;
    }
    const maxV = (2500 * this.throwMul()) / Math.sqrt(e.mass);
    const mag = Math.hypot(vx, vy);
    if (mag > maxV) { vx *= maxV / mag; vy *= maxV / mag; }
    e.vx = vx; e.vy = vy;
    e.state = 'thrown';
    e.spin = U.clamp(vx * 0.01, -14, 14) || U.rand(-4, 4);
    if (Math.hypot(vx, vy) > 350) AudioMan.sfx('throw');
  },

  landImpact(e) {
    const speed = Math.abs(e.vy);
    const behindWall = e.x < BEHIND_X;

    if (behindWall && this.upgrades.pit) {
      // conversion pit: double gold plus mana
      const g = Math.round(e.gold * 2);
      this.gold += g; this.goldEarned += g;
      this.mana = Math.min(this.manaMax(), this.mana + 12);
      this.score += e.points;
      this.kills++; this.throwKills++;
      e.state = 'dead';
      makeParticles(this.particles, PIT_X, GROUND_Y, '#9a6ae0', 14, 320);
      makeText(this.texts, PIT_X, GROUND_Y - 60, `+${g} ⛏ +12 mana`, '#c9a2ff');
      AudioMan.sfx('convert');
      return;
    }
    if (behindWall) {
      // no pit yet: the garrison finishes them off
      this.killEnemy(e, 'throw');
      return;
    }

    const impactDmg = Math.max(0, (speed - 520)) * 0.16 * this.throwMul() * e.impactMul;
    if (impactDmg > 0) {
      e.vy = 0; e.vx *= 0.3;
      e.hurt(impactDmg, this, 'throw');
      if (e.alive) {
        e.state = 'stun';
        e.stunT = U.rand(0.9, 1.6);
        makeParticles(this.particles, e.x, GROUND_Y, '#8a7', 5, 220);
        AudioMan.sfx('thud');
      } else if (e.type === 'bomber') {
        this.explodeAt(e.x, GROUND_Y, 110, 55, false);
      }
    } else {
      e.vy = 0; e.vx = 0;
      e.state = 'stun';
      e.stunT = U.rand(0.5, 1.0);
      AudioMan.sfx('thud');
    }
  },

  killEnemy(e, cause) {
    if (!e.alive) return;
    e.state = 'dead';
    e.deathT = 0;
    if (this.held === e) this.held = null;

    const throwKill = cause === 'throw' || cause === 'fling';
    const goldMul = throwKill ? 1.5 : 1;
    const g = Math.round(e.gold * goldMul);
    this.gold += g; this.goldEarned += g;
    this.score += e.points * (throwKill ? 2 : 1);
    this.kills++;
    if (throwKill) this.throwKills++;

    const tx = U.clamp(e.x, 30, W - 30);
    if (cause === 'fling') {
      makeText(this.texts, tx, e.y - 80, 'FLUNG! +' + g, '#f5c542');
    } else {
      makeText(this.texts, tx, e.y - e.h - 10, '+' + g, '#f5c542');
    }
    if (e.x > -40 && e.x < W + 40) {
      makeParticles(this.particles, e.x, e.y - e.h * 0.4, '#7a1f1f', 12, 340);
      makeParticles(this.particles, e.x, e.y - e.h * 0.4, ENEMY_TYPES[e.type].color, 8, 280);
    }
    AudioMan.sfx(throwKill && cause !== 'fling' ? 'splat' : 'coin');
    if (throwKill && cause !== 'fling') AudioMan.sfx('coin');
  },

  bomberDetonate(e) {
    e.state = 'dead';
    this.damageCastle(e.dmg, e);
    this.explodeAt(e.x, e.y - 20, 90, 0, false);
    this.score += 2; // pity points
    AudioMan.sfx('boom');
  },

  explodeAt(x, y, r, dmg, canScore = true) {
    this.effects.push({ type: 'ring', t: 0, life: 0.45, x, y, r });
    makeParticles(this.particles, x, y, '#ff9a3c', 22, 500);
    makeParticles(this.particles, x, y, '#5a4632', 14, 420);
    this.shake = Math.max(this.shake, 9);
    AudioMan.sfx('boom');
    if (dmg <= 0 && !canScore) return;
    for (const e of this.enemies) {
      if (!e.alive || e.state === 'held') continue;
      const d2 = U.dist2(x, y, e.x, e.centerY());
      if (d2 < r * r) {
        e.hurt(dmg, this, 'spell');
        if (e.alive) {
          // knock survivors into the air
          e.state = 'thrown';
          e.vx = (e.x - x) * 3 + U.rand(-60, 60);
          e.vy = -U.rand(250, 500);
          e.spin = U.rand(-8, 8);
          e.y -= 2;
        }
      }
    }
  },

  damageCastle(dmg, source) {
    this.castle.hp -= dmg;
    this.shake = Math.max(this.shake, Math.min(10, 3 + dmg * 0.18));
    AudioMan.sfx('wallhit');
    makeParticles(this.particles, WALL_X - 4, source ? source.y - 30 : 500, '#8a7a60', 6, 240);
    if (this.castle.hp <= 0) {
      this.castle.hp = 0;
      this.gameOver();
    }
  },

  // ---- spells ----
  spellClick(id) {
    const def = SPELL_DEFS.find(s => s.id === id);
    if (!def) return;
    if (this.spellLv(id) <= 0) {
      UI.banner('', 'Learn this spell in the shop between waves');
      AudioMan.sfx('deny');
      return;
    }
    if (this.mana < def.cost) { AudioMan.sfx('deny'); return; }
    if (def.targeted) {
      this.selectedSpell = this.selectedSpell === id ? null : id;
      AudioMan.sfx('click');
    } else {
      this.castSpell(id);
    }
  },

  castSpell(id, tx, ty) {
    const def = SPELL_DEFS.find(s => s.id === id);
    const lv = this.spellLv(id);
    if (!def || lv <= 0 || this.mana < def.cost) { AudioMan.sfx('deny'); return; }
    this.mana -= def.cost;
    this.selectedSpell = null;

    if (id === 'meteor') {
      const x = U.clamp(tx ?? W * 0.6, WALL_X + 40, W - 30);
      this.effects.push({
        type: 'meteor', t: 0, fall: 0.55, x,
        r: 120 + 25 * lv, dmg: 55 + 30 * lv, hit: false,
      });
      AudioMan.sfx('meteor');
    } else if (id === 'frost') {
      this.frostT = 5 + 2 * lv;
      // light damage tick on cast
      for (const e of this.enemies) {
        if (e.alive && e.state !== 'held') e.hurt(4 + 4 * lv, this, 'spell');
      }
      AudioMan.sfx('frost');
    } else if (id === 'heal') {
      const amt = 60 + 45 * lv;
      this.castle.hp = Math.min(this.maxHp(), this.castle.hp + amt);
      this.effects.push({ type: 'heal', t: 0, life: 1.2 });
      makeText(this.texts, 150, 380, '+' + amt, '#9fe89f');
      AudioMan.sfx('heal');
    }
  },

  // ---- wave end / game over / pause ----
  waveEnd() {
    const bonus = 20 + this.wave * 10;
    this.gold += bonus; this.goldEarned += bonus;
    this.score += this.wave * 50;
    this.mana = Math.min(this.manaMax(), this.mana + 30);
    if (this.held) this.releaseHeld();
    this.selectedSpell = null;
    this.state = 'shop';
    AudioMan.sfx('victory');
    UI.showShop(bonus);
  },

  nextWave() {
    if (this.state !== 'shop') return;
    this.startWave(this.wave + 1);
  },

  gameOver() {
    if (this.state === 'gameover') return;
    this.state = 'gameover';
    this.held = null;
    AudioMan.sfx('gameover');
    AudioMan.stopMusic();

    const best = U.store.get('dyc_best', { score: 0, wave: 0 });
    const isRecord = this.score > best.score;
    if (isRecord) {
      U.store.set('dyc_best', { score: this.score, wave: this.wave });
    }
    UI.showGameOver(isRecord);
  },

  togglePause() {
    if (this.state === 'playing') {
      this.pausedFrom = 'playing';
      this.state = 'paused';
      if (this.held) this.releaseHeld();
      UI.showScreen('paused');
    } else if (this.state === 'paused') {
      this.state = this.pausedFrom || 'playing';
      UI.showScreen('playing');
    }
  },

  quitToTitle() {
    this.state = 'title';
    AudioMan.stopMusic();
    UI.showScreen('title');
  },
};
