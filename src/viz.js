import * as THREE from 'three';
import { sectionAt } from './beatmap.js?v=mxo88484';

// SPECTRUM style: no notes, just the song on a big early-2000s media player screen with a set of
// visualizations. Your own songs (leaks, practice beats) are read straight from the audio (spectrum and
// waveform). Spotify won't share its audio, so there the picture is driven by the song's beat, its
// sections (calm / verse / chorus) and the generated note map, which follow the music closely.
// Right trigger / click / → : next visualization. Left trigger / ← : previous. 1-8 pick one.

const VW = 512, VH = 288;            // visualization resolution (soft and blocky when stretched, like the old ones)
const CW = 1024, CH = 704;           // player window texture
const VIEW = { x: 32, y: 52, w: 960, h: 540 }; // where the visualization sits in the window (px)
const PW = 3.6;                      // window width in metres
const NB = 64;                       // spectrum bands

export const PRESETS = [
  { key: 'bars', name: 'Bars' },
  { key: 'scope', name: 'Scope' },
  { key: 'swirl', name: 'Swirl' },
  { key: 'kaleido', name: 'Kaleidoscope' },
  { key: 'plasma', name: 'Plasma' },
  { key: 'spikes', name: 'Spikes' },
  { key: 'rings', name: 'Colour Rings' },
  { key: 'auto', name: 'Shuffle' },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
// smooth value noise for the Spotify stand-in spectrum
function vnoise(x) { const i = Math.floor(x), f = x - i, h = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; const u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; }

export class VizStyle {
  constructor(game) {
    this.g = game; this.fire = true;
    this.preset = Math.max(0, PRESETS.findIndex((p) => p.key === (localStorage.getItem('bb.viz') || 'bars')));
    this.autoAt = 0; this.autoKey = 'bars'; this.nameUntil = 0;
    // canvases: the visualization (two, for feedback effects), a tiny one for plasma, and the window
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    this.cv = mk(VW, VH); this.cx = this.cv.getContext('2d');
    this.bk = mk(VW, VH); this.bx = this.bk.getContext('2d');
    this.pl = mk(128, 72); this.px = this.pl.getContext('2d'); this.pimg = this.px.createImageData(128, 72);
    this.win = mk(CW, CH); this.wx = this.win.getContext('2d');
    this.cx.fillStyle = '#000'; this.cx.fillRect(0, 0, VW, VH);
    // 3D: the window, and the picture just in front of it
    const s = PW / CW;
    this.root = new THREE.Group(); this.root.visible = false; game.scene.add(this.root);
    this.winTex = new THREE.CanvasTexture(this.win); this.winTex.colorSpace = THREE.SRGBColorSpace;
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(PW, CH * s), new THREE.MeshBasicMaterial({ map: this.winTex, transparent: true, fog: false, toneMapped: false }));
    this.root.add(wm);
    this.vizTex = new THREE.CanvasTexture(this.cv); this.vizTex.colorSpace = THREE.SRGBColorSpace;
    const vm = new THREE.Mesh(new THREE.PlaneGeometry(VIEW.w * s, VIEW.h * s), new THREE.MeshBasicMaterial({ map: this.vizTex, fog: false, toneMapped: false }));
    vm.position.set((VIEW.x + VIEW.w / 2 - CW / 2) * s, (CH / 2 - VIEW.y - VIEW.h / 2) * s, 0.004);
    this.root.add(vm);
    // a soft glow behind the window, tinted by the picture
    const gc = mk(128, 128), gx = gc.getContext('2d'), gr = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128);
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(PW * 2.2, CH * s * 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), color: 0x3366ff, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.glow.position.z = -0.05; this.root.add(this.glow);
    // audio data
    this.spec = new Float32Array(NB); this.peak = new Float32Array(NB); this.wave = new Float32Array(256);
    this.fbuf = new Uint8Array(512); this.tbuf = new Uint8Array(1024);
    this.bass = 0; this.mid = 0; this.treble = 0; this.level = 0; this.kick = 0; this.beatN = -1; this.hue = 200; this.t = 0;
    this.rings = []; this.beats = []; this.notes = []; this.bi = 0; this.ni = 0; this.spb = 500; this.lastKey = null; this.energy = 0.6;
    this.winAt = 0;

    game.r.xr.addEventListener('sessionstart', () => {
      game.r.xr.getSession().addEventListener('selectstart', (e) => { if (this.live()) this.step(e.inputSource.handedness === 'left' ? -1 : 1); });
    });
    addEventListener('keydown', (e) => {
      if (!this.live() || e.repeat || e.target.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') this.step(1);
      else if (e.key === 'ArrowLeft') this.step(-1);
      else if (/^[1-8]$/.test(e.key)) this.pick(+e.key - 1);
    });
  }

  live() { const g = this.g; return g.style === 'viz' && g.mode === 'play' && !g.paused; }
  step(d) { this.pick((this.preset + d + PRESETS.length) % PRESETS.length); }
  pick(i) {
    this.preset = i; this.nameUntil = performance.now() + 2500; this.winAt = 0;
    try { localStorage.setItem('bb.viz', PRESETS[i].key); } catch { /* private mode */ }
    if (PRESETS[i].key === 'auto') this.autoAt = 0;
    this.g.flash(`Visualization: ${PRESETS[i].name}`, 1500);
  }
  desktopFire() { this.step(1); }

  /* ---------- plug-in interface (no notes in this style) ---------- */
  reset() { this.root.visible = false; this.rings.length = 0; this.bi = 0; this.beatN = -1; }
  convert(items, { tempo }) {
    const g = this.g, spb = 60000 / tempo.bpm, shift = g.shiftMs || 0, dur = (g.track && g.track.duration_ms) || 240000;
    this.notes = items.filter((n) => n.type === 'note').map((n) => n.t).sort((a, b) => a - b);
    let beats = g.beats && g.beats.length > 8 ? g.beats.map((b) => b + shift) : null;
    if (!beats) { const off = (tempo.offsetMs || 0) + shift; beats = []; for (let k = Math.floor(-off / spb); off + k * spb < dur + spb; k++) beats.push(off + k * spb); }
    this.beats = beats; this.spb = spb; this.bi = 0; this.ni = 0;
    return [];
  }
  spawn() { return null; }
  place() { return true; }
  collide() {}
  handFrame() {}
  desktopHand(h) { h.mesh.position.set(h.hand === 'L' ? -0.4 : 0.4, this.g.headY - 0.9, -0.2); h.mesh.quaternion.identity(); return true; }

  updateFx(dt, pos, live) {
    const g = this.g;
    this.root.visible = g.mode === 'play';
    if (!this.root.visible) return;
    if (g.r.xr.isPresenting) this.root.position.set(0, g.headY + 0.08, -3.1);
    else this.root.position.set(0, g.headY - 0.05, -1.8); // screen: closer, so it fills the view
    if (!live) { this._window(pos, true); return; }
    this.t += dt;
    this._listen(dt, pos);
    let key = PRESETS[this.preset].key;
    if (key === 'auto') { // a new look every 16 beats (or at a new section)
      if (pos >= this.autoAt) {
        const pool = PRESETS.filter((p) => p.key !== 'auto' && p.key !== this.autoKey);
        this.autoKey = pool[Math.floor(Math.random() * pool.length)].key; this.autoAt = pos + this.spb * 16;
      }
      key = this.autoKey;
    }
    if (key !== this.lastKey) { this.cx.fillStyle = '#000'; this.cx.fillRect(0, 0, VW, VH); this.lastKey = key; }
    this[`_${key}`](dt);
    this.vizTex.needsUpdate = true;
    this.glow.material.color.setHSL(((this.hue % 360) + 360) % 360 / 360, 0.8, 0.5);
    this.glow.material.opacity = 0.08 + this.level * 0.25 + this.kick * 0.1;
    this._window(pos, false);
  }

  /* ---------- listening: real audio when we have it, else the beat map ---------- */
  _listen(dt, pos) {
    const g = this.g, an = g.player && g.player.an;
    // beats: from the beat grid, so the pulses land on the song's beat either way
    while (this.bi < this.beats.length - 1 && this.beats[this.bi + 1] <= pos) this.bi++;
    const b0 = this.beats[this.bi] ?? 0, b1 = this.beats[this.bi + 1] ?? b0 + this.spb, ph = clamp((pos - b0) / Math.max(1, b1 - b0), 0, 1);
    if (this.bi !== this.beatN && pos >= b0) { this.beatN = this.bi; this.onBeat = true; } else this.onBeat = false;
    const sec = sectionAt(g.sections, pos), E = sec ? sec.energy : 0.6;
    this.energy = E;
    if (an && an.frequencyBinCount) {
      an.getByteFrequencyData(this.fbuf); an.getByteTimeDomainData(this.tbuf);
      const n = an.frequencyBinCount;
      for (let i = 0; i < NB; i++) {
        const lo = Math.floor(1.2 * Math.pow(n / 1.6, i / NB)), hi = Math.max(lo + 1, Math.floor(1.2 * Math.pow(n / 1.6, (i + 1) / NB)));
        let m = 0; for (let k = lo; k < hi && k < n; k++) m = Math.max(m, this.fbuf[k]);
        const v = Math.pow(m / 255, 1.5) * (0.85 + 0.4 * i / NB);
        this.spec[i] += (v - this.spec[i]) * (v > this.spec[i] ? 0.8 : 0.25);
      }
      const step = this.tbuf.length / 256;
      let mx = 0; for (let i = 0; i < 256; i++) { const w = (this.tbuf[Math.floor(i * step)] - 128) / 128; this.wave[i] = w; mx = Math.max(mx, Math.abs(w)); }
      this.wGain = (this.wGain || 1) + (Math.min(6, 0.7 / Math.max(0.05, mx)) - (this.wGain || 1)) * Math.min(1, dt * 2); // auto-gain so quiet songs still swing
      for (let i = 0; i < 256; i++) this.wave[i] = clamp(this.wave[i] * this.wGain, -1, 1);
      this.kick = Math.max(this.kick * Math.exp(-dt * 7), this.onBeat ? 0.6 + this.spec[1] * 0.4 : 0);
    } else {
      // Spotify: build a spectrum from the beat, the sections and the note map
      const kick = Math.exp(-ph * 7), h8 = Math.exp(-((ph * 2) % 1) * 10);
      while (this.ni < this.notes.length - 1 && this.notes[this.ni + 1] <= pos) this.ni++;
      const nt = this.notes[this.ni], note = nt !== undefined && nt <= pos ? Math.exp(-(pos - nt) / 170) : 0;
      for (let i = 0; i < NB; i++) {
        const f = i / (NB - 1);
        let v = E * (0.5 - 0.32 * f) + 0.16 * vnoise(i * 0.55 + this.t * 2.6) * (0.5 + E);
        if (f < 0.16) v += kick * (0.55 + 0.3 * E) * (1 - f * 3);
        else if (f < 0.62) v += note * 0.45 * Math.sin(((f - 0.16) / 0.46) * Math.PI) * (0.7 + 0.5 * vnoise(i + nt * 0.01));
        else v += h8 * 0.28 * E * (0.6 + 0.6 * vnoise(i * 1.7 + this.t * 5));
        v = clamp(v, 0, 1);
        this.spec[i] += (v - this.spec[i]) * (v > this.spec[i] ? 0.7 : 0.2);
      }
      for (let i = 0; i < 256; i++) {
        const x = i / 256 * Math.PI * 2;
        this.wave[i] = (Math.sin(x * 2 + this.t * 9) * (0.25 + kick * 0.5) + Math.sin(x * 7 + this.t * 23) * note * 0.35 + Math.sin(x * 19 - this.t * 41) * h8 * 0.15 * E) * (0.5 + E * 0.6);
      }
      this.kick = Math.max(this.kick * Math.exp(-dt * 7), this.onBeat ? 0.5 + 0.5 * E : 0);
    }
    let b = 0, m = 0, t = 0;
    for (let i = 0; i < NB; i++) { const v = this.spec[i]; if (i < 8) b += v / 8; else if (i < 36) m += v / 28; else t += v / 28; this.peak[i] = Math.max(v, this.peak[i] - dt * 0.6); }
    this.bass = b; this.mid = m; this.treble = t; this.level = (b + m + t) / 3;
    this.hue += dt * (12 + this.level * 40) + (this.onBeat ? 6 * E : 0);
  }

  /* ---------- the visualizations ---------- */
  _fade(a) { const c = this.cx; c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(0, 0, VW, VH); }
  /** Feedback: the last frame redrawn zoomed / turned a little, so everything streams outwards. */
  _feedback(zoom, turn, fade, dx = 0, dy = 0) {
    this.bx.globalCompositeOperation = 'copy'; this.bx.drawImage(this.cv, 0, 0); this.bx.globalCompositeOperation = 'source-over';
    const c = this.cx; c.save(); c.fillStyle = '#000'; c.fillRect(0, 0, VW, VH);
    c.globalAlpha = fade; c.translate(VW / 2 + dx, VH / 2 + dy); c.rotate(turn); c.scale(zoom, zoom); c.drawImage(this.bk, -VW / 2, -VH / 2); c.restore();
  }

  _bars() {
    const c = this.cx; c.fillStyle = '#000'; c.fillRect(0, 0, VW, VH);
    const n = 40, gap = 2, bw = (VW - 16) / n - gap, base = VH * 0.72;
    const grad = c.createLinearGradient(0, base, 0, 20);
    grad.addColorStop(0, hsl(this.hue + 160, 90, 45)); grad.addColorStop(0.6, hsl(this.hue + 200, 95, 55)); grad.addColorStop(1, hsl(this.hue + 260, 100, 75));
    for (let i = 0; i < n; i++) {
      const k = Math.floor(i * NB / n * 0.9), v = this.spec[k], h = v * (base - 16), x = 8 + i * (bw + gap);
      c.fillStyle = grad; c.fillRect(x, base - h, bw, h);
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(x, base - this.peak[k] * (base - 16) - 3, bw, 2);
      c.fillStyle = grad; c.globalAlpha = 0.25; c.fillRect(x, base + 2, bw, h * 0.35); c.globalAlpha = 1; // reflection
    }
    // the wave along the bottom
    c.strokeStyle = hsl(this.hue + 40, 100, 70, 0.8); c.lineWidth = 1.5; c.beginPath();
    for (let i = 0; i < 256; i++) { const x = i / 255 * VW, y = VH * 0.88 + this.wave[i] * 22; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
  }

  _scope() {
    this._feedback(1.0, 0, 0.82);
    const c = this.cx; c.lineWidth = 2 + this.kick * 2; c.shadowBlur = 0;
    for (let L = 0; L < 2; L++) {
      c.strokeStyle = hsl(this.hue + L * 120, 100, 60 + L * 10); c.beginPath();
      for (let i = 0; i < 256; i++) { const x = i / 255 * VW, y = VH / 2 + this.wave[(i + L * 9) % 256] * VH * (0.32 + this.bass * 0.2) * (L ? -0.7 : 1); i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
  }

  _swirl() {
    this._feedback(1.035 + this.bass * 0.05, 0.012 + this.mid * 0.02, 0.93, Math.sin(this.t * 0.7) * 2, Math.cos(this.t * 0.5) * 2);
    const c = this.cx, R = 40 + this.bass * 70 + this.kick * 30;
    c.lineWidth = 2.5; c.strokeStyle = hsl(this.hue, 100, 60); c.beginPath();
    for (let i = 0; i <= 256; i++) {
      const a = i / 256 * Math.PI * 2, r = R + this.wave[i % 256] * 28;
      const x = VW / 2 + Math.cos(a + this.t) * r, y = VH / 2 + Math.sin(a + this.t) * r * 0.85;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.stroke();
    if (this.onBeat) { c.fillStyle = hsl(this.hue + 180, 100, 70, 0.6); c.beginPath(); c.arc(VW / 2, VH / 2, 6 + this.energy * 10, 0, Math.PI * 2); c.fill(); }
  }

  _kaleido() {
    this._feedback(0.985, -0.01 - this.treble * 0.02, 0.9);
    const c = this.cx, k = 8;
    c.save(); c.translate(VW / 2, VH / 2);
    for (let s = 0; s < k; s++) {
      c.save(); c.rotate((s / k) * Math.PI * 2 + this.t * 0.3); if (s % 2) c.scale(1, -1);
      for (let j = 0; j < 6; j++) {
        const v = this.spec[j * 8 + 4], d = 20 + j * 22 + Math.sin(this.t * 2 + j) * 6, r = 2 + v * 14;
        c.fillStyle = hsl(this.hue + j * 40, 100, 50 + v * 30, 0.85);
        c.beginPath(); c.arc(d, Math.sin(this.t * 1.5 + j) * 14, r, 0, Math.PI * 2); c.fill();
      }
      c.strokeStyle = hsl(this.hue + 200, 100, 70, 0.6); c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0);
      for (let i = 0; i < 32; i++) c.lineTo(i * 5, this.wave[i * 8] * 30);
      c.stroke(); c.restore();
    }
    c.restore();
  }

  _plasma() {
    const d = this.pimg.data, t = this.t * (0.6 + this.level * 1.4), sB = 1 + this.bass * 2, h0 = this.hue / 360;
    for (let y = 0; y < 72; y++) for (let x = 0; x < 128; x++) {
      const u = x / 128 * 6, v = y / 72 * 4;
      const p = Math.sin(u * sB + t) + Math.sin((v + t * 0.7) * 1.3) + Math.sin((u + v + t * 0.5) * 0.9) + Math.sin(Math.hypot(u - 3, v - 2) * (2 + this.mid * 3) - t * 2);
      const q = (p / 8 + 0.5 + h0) % 1, i = (y * 128 + x) * 4, k = this.kick * 0.35;
      d[i] = 128 + 127 * Math.sin(q * 6.283) + k * 120; d[i + 1] = 128 + 127 * Math.sin(q * 6.283 + 2.09); d[i + 2] = 128 + 127 * Math.sin(q * 6.283 + 4.19) + k * 60; d[i + 3] = 255;
    }
    this.px.putImageData(this.pimg, 0, 0);
    const c = this.cx; c.imageSmoothingEnabled = true; c.drawImage(this.pl, 0, 0, VW, VH);
  }

  _spikes() {
    this._fade(0.35);
    const c = this.cx, n = NB * 2, R = 30 + this.bass * 25;
    c.save(); c.translate(VW / 2, VH / 2); c.rotate(this.t * 0.25);
    for (let i = 0; i < n; i++) {
      const v = this.spec[i < NB ? i : n - 1 - i], a = i / n * Math.PI * 2 - Math.PI / 2, L = R + v * VH * 0.42;
      c.strokeStyle = hsl(this.hue + i * 360 / n, 100, 55 + v * 25); c.lineWidth = 2;
      c.beginPath(); c.moveTo(Math.cos(a) * R, Math.sin(a) * R); c.lineTo(Math.cos(a) * L, Math.sin(a) * L); c.stroke();
    }
    c.fillStyle = hsl(this.hue + 180, 100, 60, 0.5 + this.kick * 0.5); c.beginPath(); c.arc(0, 0, R * 0.8, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  _rings() {
    this._fade(0.18);
    const c = this.cx, bands = [this.bass, this.mid, this.treble];
    if (this.onBeat) this.rings.push({ r: 4, h: this.hue + this.rings.length * 47, w: 3 + this.bass * 10 });
    if (this.rings.length > 24) this.rings.shift();
    for (const ring of this.rings) {
      ring.r += 2.4 + this.level * 6;
      c.strokeStyle = hsl(ring.h, 100, 60, clamp(1 - ring.r / (VW * 0.6), 0, 1)); c.lineWidth = ring.w;
      c.beginPath(); c.ellipse(VW / 2, VH / 2, ring.r, ring.r * 0.62, 0, 0, Math.PI * 2); c.stroke();
    }
    for (let k = 0; k < 3; k++) { // three bloom blobs for low / mid / high
      const x = VW * (0.25 + k * 0.25), r = 8 + bands[k] * 60;
      const gr = c.createRadialGradient(x, VH / 2, 0, x, VH / 2, r);
      gr.addColorStop(0, hsl(this.hue + k * 120, 100, 75, 0.9)); gr.addColorStop(1, hsl(this.hue + k * 120, 100, 40, 0));
      c.fillStyle = gr; c.fillRect(x - r, VH / 2 - r, r * 2, r * 2);
    }
  }

  /* ---------- the player window ---------- */
  _window(pos, paused) {
    const now = performance.now();
    if (now < this.winAt) return;
    this.winAt = now + 250;
    const c = this.wx, g = this.g, tr = g.track || {}, dur = tr.duration_ms || 1;
    c.clearRect(0, 0, CW, CH);
    // body: brushed silver-blue
    const body = c.createLinearGradient(0, 0, 0, CH);
    body.addColorStop(0, '#d9e4f5'); body.addColorStop(0.5, '#a9bcdc'); body.addColorStop(1, '#7f97c2');
    c.fillStyle = body; c.beginPath(); c.roundRect(0, 0, CW, CH, [18, 18, 10, 10]); c.fill();
    // title bar: glossy blue
    const tb = c.createLinearGradient(0, 0, 0, 44);
    tb.addColorStop(0, '#3d95ff'); tb.addColorStop(0.12, '#1c6ff0'); tb.addColorStop(0.5, '#0a55d8'); tb.addColorStop(0.9, '#0b4dc4'); tb.addColorStop(1, '#083a9c');
    c.fillStyle = tb; c.beginPath(); c.roundRect(0, 0, CW, 44, [18, 18, 0, 0]); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(10, 3, CW - 20, 10);
    c.font = 'bold 22px Tahoma, Verdana, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillText('Now Playing', 22, 24); c.fillStyle = '#fff'; c.fillText('Now Playing', 20, 22);
    // window buttons
    [['#3a7bf0', '_'], ['#3a7bf0', '□'], ['#e0502c', '×']].forEach(([col, ch], i) => {
      const x = CW - 120 + i * 36;
      const bg = c.createLinearGradient(0, 8, 0, 36); bg.addColorStop(0, '#fff'); bg.addColorStop(0.25, col); bg.addColorStop(1, col);
      c.fillStyle = bg; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x, 8, 30, 28, 5); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = 'bold 20px Tahoma, sans-serif'; c.textAlign = 'center'; c.fillText(ch, x + 15, 22);
    });
    // screen bezel
    c.fillStyle = '#000'; c.strokeStyle = '#5a6f96'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(VIEW.x - 4, VIEW.y - 4, VIEW.w + 8, VIEW.h + 8, 6); c.fill(); c.stroke();
    // control bar
    const y0 = VIEW.y + VIEW.h + 10;
    const bar = c.createLinearGradient(0, y0, 0, CH - 8);
    bar.addColorStop(0, '#2b3f6b'); bar.addColorStop(0.5, '#16264a'); bar.addColorStop(1, '#0d1a36');
    c.fillStyle = bar; c.beginPath(); c.roundRect(16, y0, CW - 32, CH - y0 - 10, 12); c.fill();
    // seek bar
    const sx = 150, sw = CW - 300, sy = y0 + 22, f = clamp(pos / dur, 0, 1);
    c.fillStyle = '#071027'; c.beginPath(); c.roundRect(sx, sy - 5, sw, 10, 5); c.fill();
    const sg = c.createLinearGradient(0, sy - 5, 0, sy + 5); sg.addColorStop(0, '#9fe0ff'); sg.addColorStop(1, '#1c7fe0');
    c.fillStyle = sg; c.beginPath(); c.roundRect(sx, sy - 5, Math.max(10, sw * f), 10, 5); c.fill();
    c.fillStyle = '#eaf4ff'; c.beginPath(); c.arc(sx + sw * f, sy, 9, 0, Math.PI * 2); c.fill();
    // play / pause orb
    const ox = 80, oy = y0 + 46;
    const og = c.createRadialGradient(ox - 10, oy - 14, 4, ox, oy, 36); og.addColorStop(0, '#d8f2ff'); og.addColorStop(0.35, '#4fb0ff'); og.addColorStop(1, '#0b3f9c');
    c.fillStyle = og; c.beginPath(); c.arc(ox, oy, 34, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#cfe6ff'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fff';
    if (paused) { c.fillRect(ox - 11, oy - 13, 8, 26); c.fillRect(ox + 3, oy - 13, 8, 26); }
    else { c.beginPath(); c.moveTo(ox - 9, oy - 15); c.lineTo(ox + 15, oy); c.lineTo(ox - 9, oy + 15); c.closePath(); c.fill(); }
    // text
    const mmss = (ms) => `${Math.floor(Math.max(0, ms) / 60000)}:${String(Math.floor(Math.max(0, ms) / 1000) % 60).padStart(2, '0')}`;
    c.textAlign = 'left'; c.fillStyle = '#d6ecff'; c.font = 'bold 22px Tahoma, Verdana, sans-serif';
    let name = `${tr.name || ''}${tr.artist ? ` – ${tr.artist}` : ''}`;
    while (name.length > 4 && c.measureText(name).width > sw - 10) name = name.slice(0, -2);
    if (name !== `${tr.name || ''}${tr.artist ? ` – ${tr.artist}` : ''}`) name += '…';
    c.fillText(name, sx, y0 + 52);
    c.fillStyle = '#8fb6e6'; c.font = '18px Tahoma, Verdana, sans-serif';
    const P = PRESETS[this.preset], viz = P.key === 'auto' ? `Shuffle: ${PRESETS.find((p) => p.key === this.autoKey).name}` : P.name;
    c.fillText(`Visualization: ${viz}   ·   triggers change it`, sx, y0 + 78);
    c.textAlign = 'right'; c.fillStyle = '#d6ecff'; c.font = 'bold 20px Tahoma, Verdana, sans-serif';
    c.fillText(`${mmss(pos)} / ${mmss(dur)}`, CW - 36, sy + 1);
    // volume-style level meter
    for (let i = 0; i < 10; i++) {
      const on = this.level * 12 > i;
      c.fillStyle = on ? (i > 7 ? '#ffd23f' : '#5fd6ff') : '#22355c';
      c.fillRect(CW - 140 + i * 11, y0 + 60 - i * 2, 8, 10 + i * 2);
    }
    this.winTex.needsUpdate = true;
  }
}
