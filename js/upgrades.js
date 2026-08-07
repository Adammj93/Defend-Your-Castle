/* ============ Between-wave shop: upgrade definitions ============ */
'use strict';

// Each entry: id, icon, name, desc, max level, cost(lv, game), optional
// unlockWave, optional consumable flag (repeat-buyable, no level cap effect),
// optional onBuy side effect. Passive effects are derived from levels in game.js.
const UPGRADE_DEFS = [
  {
    id: 'repair', icon: '🔨', name: 'Patch the Walls',
    desc: 'Masons scramble up the scaffolds. Restores 120 castle HP.',
    max: Infinity, consumable: true,
    cost: (lv, G) => 25 + G.wave * 6,
    disabled: (G) => G.castle.hp >= G.maxHp(),
    onBuy: (G) => { G.castle.hp = Math.min(G.maxHp(), G.castle.hp + 120); },
  },
  {
    id: 'wall', icon: '🧱', name: 'Fortify Walls',
    desc: 'Thicker stone: +75 max HP, and repairs 75 on purchase.',
    max: 8,
    cost: (lv) => 60 + lv * 45,
    onBuy: (G) => { G.castle.hp = Math.min(G.maxHp(), G.castle.hp + 75); },
  },
  {
    id: 'archer', icon: '🏹', name: 'Hire Archer',
    desc: 'An archer mans the battlements and peppers the horde with arrows.',
    max: 4,
    cost: (lv) => 70 + lv * 55,
    onBuy: (G) => G.addUnit('archer'),
  },
  {
    id: 'wizard', icon: '🧙', name: 'Hire Wizard',
    desc: 'Hurls lightning at the toughest attacker on the field.',
    max: 3, unlockWave: 3,
    cost: (lv) => 140 + lv * 90,
    onBuy: (G) => G.addUnit('wizard'),
  },
  {
    id: 'pit', icon: '🕳️', name: 'Dig the Conversion Pit',
    desc: 'Drop invaders behind your wall to convert them: double gold, plus mana.',
    max: 1,
    cost: () => 90,
  },
  {
    id: 'mana', icon: '🔮', name: 'Mana Well',
    desc: 'Deepen the well: +30 max mana and faster regeneration.',
    max: 4,
    cost: (lv) => 80 + lv * 60,
  },
  {
    id: 'grip', icon: '🧤', name: "Giant's Gauntlet",
    desc: 'Throw harder. Even the heavy brutes start to fly.',
    max: 3,
    cost: (lv) => 100 + lv * 80,
  },
  {
    id: 'meteor', icon: '☄️', name: 'Meteor',
    desc: 'Call a burning stone down on a point of your choosing. [Key 1]',
    max: 3, unlockWave: 2, spell: true,
    cost: (lv) => 120 + lv * 100,
  },
  {
    id: 'frost', icon: '❄️', name: 'Frost Nova',
    desc: 'A killing chill slows every attacker on the field. [Key 2]',
    max: 3, unlockWave: 3, spell: true,
    cost: (lv) => 100 + lv * 80,
  },
  {
    id: 'heal', icon: '✨', name: 'Blessing of Stone',
    desc: 'Holy light knits the castle walls back together. [Key 3]',
    max: 3, unlockWave: 4, spell: true,
    cost: (lv) => 110 + lv * 90,
  },
];

const Upgrades = {
  level(G, id) { return G.upgrades[id] || 0; },

  cost(def, G) { return Math.round(def.cost(this.level(G, def.id), G)); },

  isUnlocked(def, G) { return !def.unlockWave || G.wave >= def.unlockWave; },

  isMaxed(def, G) { return !def.consumable && this.level(G, def.id) >= def.max; },

  canBuy(def, G) {
    return this.isUnlocked(def, G) &&
      !this.isMaxed(def, G) &&
      !(def.disabled && def.disabled(G)) &&
      G.gold >= this.cost(def, G);
  },

  buy(def, G) {
    if (!this.canBuy(def, G)) return false;
    G.gold -= this.cost(def, G);
    G.upgrades[def.id] = this.level(G, def.id) + 1;
    if (def.onBuy) def.onBuy(G);
    return true;
  },
};
