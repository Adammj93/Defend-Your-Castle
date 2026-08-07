/* ============ World constants, enemy types, entity classes ============ */
'use strict';

// -- world geometry (canvas coordinates) --
const W = 1280, H = 720;
const GROUND_Y = 648;          // y of the ground line (enemy feet)
const WALL_X = 270;            // front face of the castle wall
const ATTACK_X = WALL_X + 16;  // where walkers stop and start swinging
const BEHIND_X = WALL_X - 18;  // landing left of this = inside castle grounds
const PIT_X = 148;             // visual center of the conversion pit
const GRAV = 2300;             // px/s^2 for thrown bodies

// -- enemy archetypes; hp scales up with wave --
const ENEMY_TYPES = {
  grunt: {
    name: 'Grunt', hp: 26, speed: 42, dmg: 6, atkRate: 1.1, mass: 1.0,
    gold: 6, points: 10, h: 46, lw: 4, color: '#181410', impactMul: 1.0,
  },
  runner: {
    name: 'Runner', hp: 16, speed: 95, dmg: 4, atkRate: 0.8, mass: 0.7,
    gold: 9, points: 15, h: 40, lw: 3, color: '#4a1414', impactMul: 1.2,
  },
  brute: {
    name: 'Brute', hp: 170, speed: 26, dmg: 20, atkRate: 1.7, mass: 3.2,
    gold: 28, points: 40, h: 70, lw: 7, color: '#101820', impactMul: 0.55,
  },
  bomber: {
    name: 'Bomber', hp: 22, speed: 70, dmg: 34, atkRate: 0, mass: 0.9,
    gold: 14, points: 25, h: 44, lw: 3.5, color: '#221018', impactMul: 1.1,
  },
};

let NEXT_EID = 1;

class Enemy {
  constructor(type, wave) {
    const t = ENEMY_TYPES[type];
    const hpScale = 1 + (wave - 1) * 0.14;
    this.id = NEXT_EID++;
    this.type = type;
    this.x = W + U.rand(20, 70);
    this.y = GROUND_Y;                 // y = feet position
    this.vx = 0; this.vy = 0;
    this.hp = this.maxHp = Math.round(t.hp * hpScale);
    this.speed = t.speed * U.rand(0.85, 1.15);
    this.dmg = Math.round(t.dmg * (1 + (wave - 1) * 0.06));
    this.atkRate = t.atkRate;
    this.mass = t.mass;
    this.gold = t.gold;
    this.points = t.points;
    this.h = t.h;
    this.impactMul = t.impactMul;
    this.state = 'walk';               // walk | attack | held | thrown | stun | dead
    this.walkPhase = U.rand(0, Math.PI * 2);
    this.attackT = U.rand(0.2, 0.9);
    this.stunT = 0;
    this.angle = 0;                    // spin while airborne
    this.spin = 0;
    this.hitFlash = 0;
    this.deathT = 0;
  }

  get alive() { return this.state !== 'dead'; }
  get grabbable() { return this.state !== 'dead' && this.state !== 'held'; }
  centerY() { return this.y - this.h * 0.55; }

  hurt(amount, G, cause) {
    if (!this.alive) return;
    this.hp -= amount;
    this.hitFlash = 0.12;
    if (this.hp <= 0) G.killEnemy(this, cause);
  }

  update(dt, G) {
    if (this.hitFlash > 0) this.hitFlash -= dt;
    const slow = G.frostT > 0 ? 0.42 : 1;

    switch (this.state) {
      case 'walk': {
        this.x -= this.speed * slow * dt;
        this.walkPhase += dt * this.speed * 0.22 * slow;
        if (this.x <= ATTACK_X) {
          this.x = ATTACK_X;
          if (this.type === 'bomber') {
            G.bomberDetonate(this);
          } else {
            this.state = 'attack';
            this.attackT = 0.4;
          }
        }
        break;
      }
      case 'attack': {
        this.attackT -= dt * slow;
        if (this.attackT <= 0) {
          this.attackT = this.atkRate;
          G.damageCastle(this.dmg, this);
        }
        break;
      }
      case 'thrown': {
        this.vy += GRAV * dt;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.angle += this.spin * dt;
        // flung clean off the field
        if (this.x > W + 60 || this.x < -80) { G.killEnemy(this, 'fling'); break; }
        if (this.y >= GROUND_Y) {
          this.y = GROUND_Y;
          G.landImpact(this);
        }
        break;
      }
      case 'stun': {
        this.stunT -= dt;
        if (this.stunT <= 0) {
          this.state = 'walk';
          this.angle = 0;
        }
        break;
      }
      case 'held':
        // position is driven by the game (pointer follow)
        this.walkPhase += dt * 26; // flailing limbs
        break;
      case 'dead':
        this.deathT += dt;
        break;
    }
  }
}

// -- archer arrows: simple ballistic projectiles --
class Arrow {
  constructor(x, y, tx, ty, dmg) {
    const tf = U.clamp(Math.hypot(tx - x, ty - y) / 620, 0.35, 1.1);
    this.x = x; this.y = y;
    this.g = 880;
    this.vx = (tx - x) / tf;
    this.vy = (ty - y) / tf - 0.5 * this.g * tf;
    this.dmg = dmg;
    this.dead = false;
  }

  update(dt, G) {
    this.vy += this.g * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y > GROUND_Y + 4 || this.x > W + 40) { this.dead = true; return; }
    for (const e of G.enemies) {
      if (!e.alive || e.state === 'held') continue;
      if (U.dist2(this.x, this.y, e.x, e.centerY()) < 20 * 20) {
        e.hurt(this.dmg, G, 'arrow');
        this.dead = true;
        return;
      }
    }
  }
}

// -- juice: particles + floating combat text --
function makeParticles(list, x, y, color, count, power) {
  for (let i = 0; i < count; i++) {
    const a = U.rand(0, Math.PI * 2), s = U.rand(0.2, 1) * power;
    list.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - power * 0.35,
      r: U.rand(2, 5), color,
      t: 0, life: U.rand(0.4, 0.9),
    });
  }
}

function makeText(list, x, y, txt, color) {
  list.push({ x: U.clamp(x, 40, W - 40), y, txt, color, t: 0, life: 1.1 });
}
