/* ============ DOM: HUD, screens, shop, spell bar ============ */
'use strict';

const UI = (() => {
  const $ = (id) => document.getElementById(id);
  const el = {
    hud: $('hud'), title: $('title'), shop: $('shop'),
    pause: $('pause'), gameover: $('gameover'),
    hpFill: $('hp-fill'), hpText: $('hp-text'),
    manaFill: $('mana-fill'), manaText: $('mana-text'),
    wave: $('wave-text'), gold: $('gold-text'), score: $('score-text'),
    spellbar: $('spellbar'), banner: $('wave-banner'),
    shopTitle: $('shop-title'), shopSub: $('shop-sub'),
    shopGold: $('shop-gold'), shopGrid: $('shop-grid'),
    bestLine: $('best-line'), goStats: $('go-stats'),
  };

  const spellBtns = {};

  function buildSpellbar() {
    el.spellbar.innerHTML = '';
    for (const def of SPELL_DEFS) {
      const b = document.createElement('div');
      b.className = 'spell locked';
      b.innerHTML = `
        <div class="s-key">${def.key}</div>
        <div class="s-icon">${def.icon}</div>
        <div class="s-cost">${def.cost}⬡</div>
        <div class="s-lv"></div>`;
      b.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
        AudioMan.init();
        Game.spellClick(def.id);
      });
      el.spellbar.appendChild(b);
      spellBtns[def.id] = b;
    }
  }

  function showScreen(name) {
    el.title.classList.toggle('hidden', name !== 'title');
    el.shop.classList.toggle('hidden', name !== 'shop');
    el.pause.classList.toggle('hidden', name !== 'paused');
    el.gameover.classList.toggle('hidden', name !== 'gameover');
    el.hud.classList.toggle('hidden', !(name === 'playing' || name === 'shop' || name === 'paused'));
    if (name === 'title') updateBestLine();
  }

  function updateBestLine() {
    const best = U.store.get('dyc_best', null);
    el.bestLine.textContent = best && best.score > 0
      ? `Best defense: wave ${best.wave} — ${U.fmt(best.score)} points`
      : '';
  }

  // called every frame; cheap because values are cached
  const cache = {};
  function set(key, node, value, asText) {
    if (cache[key] === value) return;
    cache[key] = value;
    if (asText) node.textContent = value;
  }

  function updateHUD() {
    const G = Game;
    const hp = Math.max(0, Math.round(G.castle.hp)), mhp = G.maxHp();
    const mana = Math.floor(G.mana), mmax = G.manaMax();

    if (cache.hp !== hp || cache.mhp !== mhp) {
      cache.hp = hp; cache.mhp = mhp;
      el.hpFill.style.width = (100 * hp / mhp) + '%';
      el.hpFill.classList.toggle('danger', hp / mhp < 0.3);
      el.hpText.textContent = `${hp} / ${mhp}`;
    }
    if (cache.mana !== mana || cache.mmax !== mmax) {
      cache.mana = mana; cache.mmax = mmax;
      el.manaFill.style.width = (100 * mana / mmax) + '%';
      el.manaText.textContent = `${mana} / ${mmax}`;
    }
    set('wave', el.wave, String(G.wave), true);
    set('gold', el.gold, U.fmt(G.gold), true);
    set('score', el.score, U.fmt(G.score), true);

    for (const def of SPELL_DEFS) {
      const b = spellBtns[def.id];
      const lv = G.spellLv(def.id);
      b.classList.toggle('locked', lv <= 0);
      b.classList.toggle('nomana', lv > 0 && G.mana < def.cost);
      b.classList.toggle('selected', G.selectedSpell === def.id);
      const lvEl = b.querySelector('.s-lv');
      const lvTxt = lv > 0 ? 'lv ' + lv : '';
      if (lvEl.textContent !== lvTxt) lvEl.textContent = lvTxt;
    }
  }

  function banner(main, sub) {
    el.banner.innerHTML = `${main}${sub ? `<small>${sub}</small>` : ''}`;
    el.banner.classList.remove('show');
    void el.banner.offsetWidth; // restart the CSS animation
    el.banner.classList.add('show');
  }

  // ---------- shop ----------
  function showShop(bonus) {
    showScreen('shop');
    el.shopTitle.textContent = `Wave ${Game.wave} Survived`;
    el.shopSub.textContent = `War chest bonus: +${bonus} gold. Spend it well — wave ${Game.wave + 1} is forming.`;
    renderShop();
  }

  function renderShop() {
    const G = Game;
    el.shopGold.textContent = U.fmt(G.gold);
    el.shopGrid.innerHTML = '';

    for (const def of UPGRADE_DEFS) {
      const unlocked = Upgrades.isUnlocked(def, G);
      const maxed = Upgrades.isMaxed(def, G);
      const lv = Upgrades.level(G, def.id);
      const cost = Upgrades.cost(def, G);
      const canBuy = Upgrades.canBuy(def, G);

      const card = document.createElement('div');
      card.className = 'card' + (unlocked ? '' : ' locked');

      let pips = '';
      if (!def.consumable && isFinite(def.max)) {
        pips = '<div class="pips">' +
          Array.from({ length: def.max }, (_, i) =>
            `<div class="pip${i < lv ? ' on' : ''}"></div>`).join('') +
          '</div>';
      }

      const btnLabel = !unlocked ? `Unlocks at wave ${def.unlockWave}`
        : maxed ? 'Fully upgraded'
        : (def.disabled && def.disabled(G)) ? 'Walls intact'
        : `Buy — ${cost} gold`;

      card.innerHTML = `
        <div class="card-top">
          <div class="card-icon">${def.icon}</div>
          <div class="card-name">${def.name}</div>
        </div>
        <div class="card-desc">${def.desc}</div>
        ${pips}
        <button class="buy-btn${maxed ? ' maxed' : ''}" ${canBuy ? '' : 'disabled'}>${btnLabel}</button>`;

      card.querySelector('.buy-btn').addEventListener('click', () => {
        if (Upgrades.buy(def, Game)) {
          AudioMan.sfx('buy');
          renderShop();
        } else {
          AudioMan.sfx('deny');
        }
      });
      el.shopGrid.appendChild(card);
    }
  }

  // ---------- game over ----------
  function showGameOver(isRecord) {
    showScreen('gameover');
    const G = Game;
    el.goStats.innerHTML = `
      <div>Waves survived <span>${G.wave}</span></div>
      <div>Final score <span>${U.fmt(G.score)}</span></div>
      <div>Invaders slain <span>${U.fmt(G.kills)}</span></div>
      <div>Thrown to their doom <span>${U.fmt(G.throwKills)}</span></div>
      <div>Gold amassed <span>${U.fmt(G.goldEarned)}</span></div>
      <div>Garrison hired <span>${G.units.length}</span></div>
      ${isRecord ? '<div class="record">⚔ A new record for the realm! ⚔</div>' : ''}`;
  }

  // ---------- wiring ----------
  function bind() {
    buildSpellbar();

    const start = () => { AudioMan.init(); Game.startGame(); };
    $('start-btn').addEventListener('click', start);
    $('retry-btn').addEventListener('click', start);
    $('menu-btn').addEventListener('click', () => { AudioMan.init(); Game.quitToTitle(); });
    $('next-wave-btn').addEventListener('click', () => { AudioMan.init(); Game.nextWave(); });
    $('pause-btn').addEventListener('click', () => { AudioMan.init(); Game.togglePause(); });
    $('resume-btn').addEventListener('click', () => Game.togglePause());
    $('quit-btn').addEventListener('click', () => Game.quitToTitle());

    // volume sliders (title + pause screens stay in sync)
    const sfx1 = $('sfx-slider'), sfx2 = $('sfx-slider2');
    const mus1 = $('music-slider'), mus2 = $('music-slider2');
    const syncSfx = (v) => { AudioMan.init(); AudioMan.setSfxVol(v / 100); sfx1.value = sfx2.value = v; };
    const syncMus = (v) => { AudioMan.init(); AudioMan.setMusVol(v / 100); mus1.value = mus2.value = v; };
    sfx1.addEventListener('input', () => syncSfx(sfx1.value));
    sfx2.addEventListener('input', () => syncSfx(sfx2.value));
    mus1.addEventListener('input', () => syncMus(mus1.value));
    mus2.addEventListener('input', () => syncMus(mus2.value));

    showScreen('title');
  }

  return { bind, showScreen, updateHUD, banner, showShop, renderShop, showGameOver };
})();
