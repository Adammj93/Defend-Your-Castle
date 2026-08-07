/* ============ WebAudio: synthesized sfx + a simple music loop ============ */
'use strict';

const AudioMan = {
  ctx: null,
  sfxGain: null,
  musGain: null,
  sfxVol: 0.7,
  musVol: 0.35,
  music: { playing: false, timer: null, nextT: 0, step: 0 },

  // Lazily create the context on the first user gesture (autoplay policy).
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.sfxGain = this.ctx.createGain();
    this.musGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVol;
    this.musGain.gain.value = this.musVol;
    this.sfxGain.connect(this.ctx.destination);
    this.musGain.connect(this.ctx.destination);
  },

  setSfxVol(v) { this.sfxVol = v; if (this.sfxGain) this.sfxGain.gain.value = v; },
  setMusVol(v) { this.musVol = v; if (this.musGain) this.musGain.gain.value = v; },

  // ---- low level synth helpers ----
  tone({ f = 440, f2 = null, dur = 0.15, type = 'sine', vol = 0.5, delay = 0, dest = null }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t0);
    if (f2 != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  },

  noise({ dur = 0.2, vol = 0.4, freq = 1200, q = 1, freq2 = null, delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(freq, t0);
    if (freq2 != null) filt.frequency.exponentialRampToValueAtTime(Math.max(40, freq2), t0 + dur);
    filt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt).connect(g).connect(this.sfxGain);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  },

  // ---- named effects ----
  sfx(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'grab':
        this.tone({ f: 300, f2: 480, dur: 0.08, type: 'triangle', vol: 0.35 });
        break;
      case 'throw':
        this.noise({ dur: 0.22, vol: 0.4, freq: 500, freq2: 2400, q: 2 });
        break;
      case 'splat':
        this.tone({ f: 130, f2: 45, dur: 0.18, type: 'sine', vol: 0.7 });
        this.noise({ dur: 0.14, vol: 0.5, freq: 350, freq2: 120, q: 0.8 });
        break;
      case 'thud':
        this.tone({ f: 100, f2: 55, dur: 0.12, type: 'sine', vol: 0.45 });
        break;
      case 'coin':
        this.tone({ f: 990, dur: 0.07, type: 'square', vol: 0.16 });
        this.tone({ f: 1320, dur: 0.16, type: 'square', vol: 0.16, delay: 0.07 });
        break;
      case 'arrow':
        this.noise({ dur: 0.1, vol: 0.2, freq: 2800, freq2: 1600, q: 3 });
        break;
      case 'zap':
        this.tone({ f: 1600, f2: 200, dur: 0.2, type: 'sawtooth', vol: 0.3 });
        this.noise({ dur: 0.12, vol: 0.25, freq: 3200, q: 1.5 });
        break;
      case 'wallhit':
        this.tone({ f: 85, f2: 50, dur: 0.16, type: 'sine', vol: 0.6 });
        this.noise({ dur: 0.1, vol: 0.3, freq: 220, freq2: 90, q: 1 });
        break;
      case 'boom':
        this.tone({ f: 90, f2: 30, dur: 0.5, type: 'sine', vol: 0.9 });
        this.noise({ dur: 0.5, vol: 0.6, freq: 900, freq2: 90, q: 0.6 });
        break;
      case 'meteor':
        this.noise({ dur: 0.55, vol: 0.4, freq: 300, freq2: 1800, q: 1.5 });
        break;
      case 'frost':
        this.tone({ f: 1400, f2: 2200, dur: 0.35, type: 'sine', vol: 0.2 });
        this.tone({ f: 1750, f2: 2600, dur: 0.4, type: 'sine', vol: 0.15, delay: 0.08 });
        break;
      case 'heal':
        [523, 659, 784, 1047].forEach((f, i) =>
          this.tone({ f, dur: 0.3, type: 'triangle', vol: 0.18, delay: i * 0.09 }));
        break;
      case 'convert':
        this.tone({ f: 700, f2: 130, dur: 0.35, type: 'triangle', vol: 0.35 });
        this.tone({ f: 1200, dur: 0.1, type: 'square', vol: 0.12, delay: 0.3 });
        break;
      case 'horn':
        this.tone({ f: 220, dur: 0.5, type: 'sawtooth', vol: 0.22 });
        this.tone({ f: 330, dur: 0.7, type: 'sawtooth', vol: 0.22, delay: 0.25 });
        break;
      case 'click':
        this.tone({ f: 600, dur: 0.05, type: 'square', vol: 0.12 });
        break;
      case 'buy':
        this.tone({ f: 520, dur: 0.08, type: 'square', vol: 0.15 });
        this.tone({ f: 780, dur: 0.14, type: 'square', vol: 0.15, delay: 0.08 });
        break;
      case 'deny':
        this.tone({ f: 220, f2: 160, dur: 0.16, type: 'square', vol: 0.18 });
        break;
      case 'gameover':
        [392, 349, 311, 262].forEach((f, i) =>
          this.tone({ f, dur: 0.55, type: 'sawtooth', vol: 0.2, delay: i * 0.4 }));
        break;
      case 'victory':
        [523, 659, 784].forEach((f, i) =>
          this.tone({ f, dur: 0.25, type: 'triangle', vol: 0.2, delay: i * 0.12 }));
        break;
    }
  },

  // ---- music: a slow minor arpeggio loop, scheduled ahead of time ----
  CHORDS: [
    { bass: 55.0,  notes: [220.0, 261.63, 329.63] },  // A minor
    { bass: 43.65, notes: [174.61, 220.0, 261.63] },  // F major
    { bass: 32.7,  notes: [130.81, 164.81, 196.0] },  // C major (low)
    { bass: 49.0,  notes: [196.0, 246.94, 293.66] },  // G major
  ],
  ARP: [0, 1, 2, 1, 0, 2, 1, 2],

  startMusic() {
    if (!this.ctx || this.music.playing) return;
    this.music.playing = true;
    this.music.step = 0;
    this.music.nextT = this.ctx.currentTime + 0.1;
    this.music.timer = setInterval(() => this._schedule(), 180);
  },

  stopMusic() {
    this.music.playing = false;
    if (this.music.timer) { clearInterval(this.music.timer); this.music.timer = null; }
  },

  _schedule() {
    if (!this.music.playing || !this.ctx) return;
    const STEP = 0.24; // seconds per arp note
    while (this.music.nextT < this.ctx.currentTime + 0.6) {
      const s = this.music.step;
      const chord = this.CHORDS[Math.floor(s / 16) % this.CHORDS.length];
      const delay = Math.max(0, this.music.nextT - this.ctx.currentTime);
      if (s % 16 === 0) {
        this.tone({ f: chord.bass, dur: 3.4, type: 'sine', vol: 0.5, delay, dest: this.musGain });
      }
      if (s % 2 === 0) {
        const note = chord.notes[this.ARP[(s / 2) % this.ARP.length]];
        this.tone({ f: note, dur: 0.5, type: 'triangle', vol: 0.22, delay, dest: this.musGain });
      }
      this.music.step++;
      this.music.nextT += STEP;
    }
  },
};
