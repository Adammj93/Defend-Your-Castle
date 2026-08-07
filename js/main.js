/* ============ Bootstrap: canvas sizing, input, main loop ============ */
'use strict';

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // ---- letterbox the fixed 1280x720 canvas into the window ----
  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const scale = Math.min(vw / W, vh / H);
    canvas.style.width = Math.floor(W * scale) + 'px';
    canvas.style.height = Math.floor(H * scale) + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  function toWorld(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) * (W / r.width),
      y: (ev.clientY - r.top) * (H / r.height),
    };
  }

  function recordPointer(x, y) {
    Game.pointer.x = x;
    Game.pointer.y = y;
    const hist = Game.pointerHistory;
    hist.push({ t: performance.now(), x, y });
    while (hist.length > 24) hist.shift();
  }

  // ---- pointer input ----
  canvas.addEventListener('pointerdown', (ev) => {
    AudioMan.init();
    const p = toWorld(ev);
    recordPointer(p.x, p.y);
    if (Game.state !== 'playing') return;
    canvas.setPointerCapture(ev.pointerId);

    if (Game.selectedSpell) {
      Game.castSpell(Game.selectedSpell, p.x, p.y);
      return;
    }
    Game.tryGrab(p.x, p.y);
  });

  canvas.addEventListener('pointermove', (ev) => {
    const p = toWorld(ev);
    recordPointer(p.x, p.y);
    // cursor feedback
    canvas.classList.toggle('grabbing', !!Game.held);
    canvas.classList.toggle('targeting', !!Game.selectedSpell && !Game.held);
    canvas.classList.toggle('can-grab',
      !Game.held && !Game.selectedSpell &&
      Game.state === 'playing' && Game.hoverGrabbable(p.x, p.y));
  });

  const endGrab = () => {
    if (Game.held) Game.releaseHeld();
    canvas.classList.remove('grabbing');
  };
  canvas.addEventListener('pointerup', endGrab);
  canvas.addEventListener('pointercancel', endGrab);

  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // ---- keyboard ----
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    switch (ev.key) {
      case '1': case '2': case '3': {
        if (Game.state !== 'playing') break;
        AudioMan.init();
        const def = SPELL_DEFS[Number(ev.key) - 1];
        if (def) Game.spellClick(def.id);
        break;
      }
      case 'Escape':
      case 'p': case 'P':
        if (Game.state === 'playing' || Game.state === 'paused') {
          AudioMan.init();
          Game.togglePause();
        }
        break;
      case 'Enter':
        if (Game.state === 'shop') { AudioMan.init(); Game.nextWave(); }
        else if (Game.state === 'title') { AudioMan.init(); Game.startGame(); }
        break;
    }
  });

  // auto-pause when the tab is hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && Game.state === 'playing') Game.togglePause();
  });

  // ---- main loop ----
  UI.bind();

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (Game.state === 'playing') Game.update(dt);
    Render.draw(ctx, Game, now / 1000);
    UI.updateHUD();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
