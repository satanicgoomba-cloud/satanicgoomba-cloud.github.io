import * as THREE from 'three';
import { sectionAt } from './beatmap.js?v=mxobq2c9';
import { addLooks, MORE } from './viz-more.js?v=mxobq2c9';

// SPECTRUM style: no notes, just the song on a big early-2000s media player screen with a set of
// visualizations. Your own songs (leaks, practice beats) are read straight from the audio (spectrum and
// waveform). Spotify won't share its audio, so there the picture is driven by the song's beat, its
// sections (calm / verse / chorus) and the generated note map, which follow the music closely.
// Right trigger / click / → : next visualization. Left trigger / ← : previous. 1-9 pick one.
// The square (maximise) button in the title bar, or F, goes fullscreen; the corner button (or Esc on a screen) comes back.

const VW = 512, VH = 288;            // visualization resolution (soft and blocky when stretched, like the old ones)
const CW = 1024, CH = 704;           // player window texture
const VIEW = { x: 32, y: 52, w: 960, h: 540 }; // where the visualization sits in the window (px)
const MAX_BTN = { x: CW - 84, y: 8, w: 30, h: 28 }; // the maximise button (px)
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
  { key: 'melt', name: 'Melt' },
  { key: 'goo', name: 'Goo' },
  { key: 'lava', name: 'Lava Lamp' },
  { key: 'ferro', name: 'Ferrofluid' },
  ...MORE,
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
    this.mb = mk(160, 90); this.mx = this.mb.getContext('2d'); this.mimg = this.mx.createImageData(160, 90); // metaballs (goo, lava)
    this.blobs = Array.from({ length: 7 }, (_, i) => ({ x: 30 + i * 18, y: 45, vx: (i % 2 ? 1 : -1) * (6 + i * 1.3), vy: (i % 3 - 1) * 7 + 3, r: 9 + (i % 3) * 3, p: i * 1.7 }));
    this.win = mk(CW, CH); this.wx = this.win.getContext('2d');
    this.cx.fillStyle = '#000'; this.cx.fillRect(0, 0, VW, VH);
    // 3D: the window, and the picture just in front of it
    const s = PW / CW;
    this.root = new THREE.Group(); this.root.visible = false; game.scene.add(this.root);
    this.winTex = new THREE.CanvasTexture(this.win); this.winTex.colorSpace = THREE.SRGBColorSpace;
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(PW, CH * s), new THREE.MeshBasicMaterial({ map: this.winTex, transparent: true, fog: false, toneMapped: false }));
    this.root.add(wm); this.wm = wm;
    this.vizTex = new THREE.CanvasTexture(this.cv); this.vizTex.colorSpace = THREE.SRGBColorSpace;
    const vm = new THREE.Mesh(new THREE.PlaneGeometry(VIEW.w * s, VIEW.h * s), new THREE.MeshBasicMaterial({ map: this.vizTex, fog: false, toneMapped: false }));
    vm.position.set((VIEW.x + VIEW.w / 2 - CW / 2) * s, (CH / 2 - VIEW.y - VIEW.h / 2) * s, 0.004);
    this.root.add(vm); this.vm = vm; this.vmW = VIEW.w * s; this.vmH = VIEW.h * s;
    // fullscreen: a small restore button in the picture's top-right corner
    const rc = mk(64, 64), rx = rc.getContext('2d');
    rx.fillStyle = 'rgba(20,40,90,0.75)'; rx.beginPath(); rx.roundRect(2, 2, 60, 60, 10); rx.fill(); rx.strokeStyle = '#cfe6ff'; rx.lineWidth = 3; rx.stroke();
    rx.strokeRect(14, 24, 24, 24); rx.strokeRect(24, 14, 26, 24);
    this.restore = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(rc), transparent: true, opacity: 0.55, fog: false, toneMapped: false, depthTest: false }));
    this.restore.renderOrder = 10; this.restore.visible = false; game.scene.add(this.restore);
    // fullscreen: the picture wraps all the way around you on the inside of a big sphere (mirrored copies, so no seams)
    this.domeTex = new THREE.CanvasTexture(this.cv); this.domeTex.colorSpace = THREE.SRGBColorSpace;
    this.domeTex.wrapS = this.domeTex.wrapT = THREE.MirroredRepeatWrapping; this.domeTex.repeat.set(4, 3.2); this.domeTex.offset.set(0.5, 0.9); // a whole copy centred straight ahead, about 90° x 56°
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(9, 64, 40), new THREE.MeshBasicMaterial({ map: this.domeTex, side: THREE.BackSide, fog: false, toneMapped: false }));
    this.dome.visible = false; this.dome.renderOrder = -20; game.scene.add(this.dome);
    this.full = false;
    // pointing at the window in VR: a laser and a dot, one per hand
    this.lasers = {}; this.hover = { L: null, R: null, mouse: null };
    for (const hd of ['L', 'R']) {
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, -1], 3));
      const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.6, fog: false }));
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, depthTest: false }));
      line.frustumCulled = false; line.visible = dot.visible = false; dot.renderOrder = 11; game.scene.add(line, dot);
      this.lasers[hd] = { line, dot };
    }
    this._ray = new THREE.Raycaster(); this._m = new THREE.Matrix4(); this._p = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._sc = new THREE.Vector3();
    addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && this.full && !game.r.xr.isPresenting) this.setFull(false); });    // a soft glow behind the window, tinted by the picture
    const gc = mk(128, 128), gx = gc.getContext('2d'), gr = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128);
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(PW * 2.2, CH * s * 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), color: 0x3366ff, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.glow.position.z = -0.05; this.root.add(this.glow);
    // audio data
    this.spec = new Float32Array(NB); this.peak = new Float32Array(NB); this.wave = new Float32Array(256);
    this.fbuf = new Uint8Array(512); this.tbuf = new Uint8Array(1024); this.prevF = new Float32Array(512); this.sbuf = new Uint8Array(512);
    this.ceil = new Float32Array(NB).fill(0.6); this.floor = new Float32Array(NB).fill(0.4); this.snare = 0; this.hat = 0;
    this.hitSt = [['hitK', 40, 130], ['hitS', 180, 500], ['hitH', 6000, 14000]].map(([key, lo, hi]) => ({ key, lo, hi, m: 0, v: 0, since: 1, amt: 0 }));
    this.vox = { c: -20, p: 0, side: 0.3, warm: 0, el: 0, st: { p: { m: 0, v: 0 } } };
    this.vocal = 0; this.tone = 0.5;
    this.bass = 0; this.mid = 0; this.treble = 0; this.level = 0; this.kick = 0; this.beatN = -1; this.hue = 200; this.t = 0;
    this.rings = []; this.beats = []; this.notes = []; this.bi = 0; this.ni = 0; this.spb = 500; this.lastKey = null; this.energy = 0.6;
    this.winAt = 0;

    game.r.xr.addEventListener('sessionstart', () => {
      game.r.xr.getSession().addEventListener('selectstart', (e) => {
        if (!this.live()) return;
        const hd = e.inputSource.handedness === 'left' ? 'L' : 'R', b = this.hover[hd];
        if (b === 'max' || b === 'restore') this.setFull(!this.full); else this.step(hd === 'L' ? -1 : 1);
      });
    });
    addEventListener('keydown', (e) => {
      if (!this.live() || e.repeat || e.target.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') this.step(1);
      else if (e.key === 'ArrowLeft') this.step(-1);
      else if (/^[1-9]$/.test(e.key)) this.pick(+e.key - 1);
      else if (e.key.toLowerCase() === 'f') this.setFull(!this.full);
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
  desktopFire() {
    const g = this.g, b = g.desktop.ray ? this._hit(g.desktop.ray).b : null;
    if (b === 'max' || b === 'restore') this.setFull(!this.full); else this.step(1);
  }
  /** Fullscreen: no window frame, the picture fills your view. On a screen the browser goes fullscreen too. */
  setFull(on) {
    this.full = on; this.winAt = 0;
    if (this.g.r.xr.isPresenting) return;
    try {
      if (on && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else if (!on && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    } catch { /* not allowed here */ }
  }
  /** What a ray points at: the maximise button, the restore button, the window, or nothing. */
  _hit(ray) {
    if (!this.root.visible && !this.full) return { b: null };
    this.root.updateMatrixWorld(true);
    this._ray.ray.copy(ray);
    if (this.full) this.restore.updateMatrixWorld(true);
    const targets = this.full ? [this.restore] : [this.wm];
    const hit = this._ray.intersectObjects(targets, false)[0];
    if (!hit) return { b: null };
    if (hit.object === this.restore) return { b: 'restore', point: hit.point };
    if (hit.object === this.wm && hit.uv) {
      const x = hit.uv.x * CW, y = (1 - hit.uv.y) * CH;
      if (x >= MAX_BTN.x - 4 && x <= MAX_BTN.x + MAX_BTN.w + 4 && y >= MAX_BTN.y - 4 && y <= MAX_BTN.y + MAX_BTN.h + 4) return { b: 'max', point: hit.point };
    }
    return { b: 'win', point: hit.point };
  }

  /* ---------- plug-in interface (no notes in this style) ---------- */
  reset() { if (this.full) this.setFull(false); this.root.visible = this.dome.visible = this.restore.visible = false; for (const l of Object.values(this.lasers)) l.line.visible = l.dot.visible = false; this.rings.length = 0; this.bi = 0; this.beatN = -1; this.lastNote = undefined;
    const V = this.vox; V.warm = 0; V.el = 0; V.c = -20; V.side = 0.3; V.st.p = { m: 0, v: 0 }; this.vocal = 0; }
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
  /** VR: each controller's pointing ray; shows a laser while it points at the player. */
  handFrame(h, dt, live) {
    const g = this.g, L = this.lasers[h.hand];
    if (!L) return;
    const prev = this.hover[h.hand]; this.hover[h.hand] = null; L.line.visible = L.dot.visible = false;
    if (!live || !g.r.xr.isPresenting) { if (prev) this.winAt = 0; return; }
    const frame = g.r.xr.getFrame(), ref = g.r.xr.getReferenceSpace(), sp = h.tracked && h.src && h.src.targetRaySpace, pose = frame && ref && sp && frame.getPose(sp, ref);
    if (!pose) return;
    this._m.fromArray(pose.transform.matrix); g.rig.updateMatrixWorld(); this._m.premultiply(g.rig.matrixWorld); this._m.decompose(this._p, this._q, this._sc);
    const ray = new THREE.Ray(this._p.clone(), new THREE.Vector3(0, 0, -1).applyQuaternion(this._q));
    const r = this._hit(ray);
    if (r.b !== prev) this.winAt = 0; // redraw the button highlight
    if (!r.b) return;
    this.hover[h.hand] = r.b;
    const at = L.line.geometry.attributes.position; at.setXYZ(0, ray.origin.x, ray.origin.y, ray.origin.z); at.setXYZ(1, r.point.x, r.point.y, r.point.z); at.needsUpdate = true;
    L.dot.position.copy(r.point); L.dot.quaternion.copy((this.full ? this.restore : this.root).getWorldQuaternion(this._q)); L.dot.translateZ(0.01);
    L.dot.material.color.setHex(r.b === 'max' || r.b === 'restore' ? 0xffd23f : 0xffffff);
    L.line.visible = L.dot.visible = true;
  }
  desktopHand(h) { h.mesh.position.set(h.hand === 'L' ? -0.4 : 0.4, this.g.headY - 0.9, -0.2); h.mesh.quaternion.identity(); return true; }

  updateFx(dt, pos, live) {
    const g = this.g;
    const on = g.mode === 'play';
    if (!on) { if (this.full) this.setFull(false); this.root.visible = this.dome.visible = this.restore.visible = false; return; }
    this._layout();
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
    if (this.hat > 0.25) { // cymbals: a few sparkles over any look
      const c = this.cx; c.fillStyle = `rgba(255,255,255,${this.hat * 0.7})`;
      for (let i = 0; i < 6; i++) c.fillRect(Math.random() * VW, Math.random() * VH, 2, 2);
    }
    this.vizTex.needsUpdate = true; if (this.full) this.domeTex.needsUpdate = true;
    this.glow.material.color.setHSL(((this.hue % 360) + 360) % 360 / 360, 0.8, 0.5);
    this.glow.material.opacity = 0.08 + this.level * 0.25 + this.kick * 0.1;
    this._window(pos, false);
  }

  /** Where the player sits: a window in front of you, or (fullscreen) the picture all around you. */
  _layout() {
    const g = this.g, cam = g.camera, cp = cam.getWorldPosition(this._p);
    this.root.visible = !this.full; this.dome.visible = this.restore.visible = this.full;
    this.restore.material.opacity = this.hover.L === 'restore' || this.hover.R === 'restore' || this.hover.mouse === 'restore' ? 1 : 0.6;
    if (this.full) {
      this.dome.position.copy(cp);
      if (g.r.xr.isPresenting) { // the way back: a button up and to the right, facing you
        this.restore.scale.setScalar(1.6); this.restore.position.set(0.8, g.headY + 0.5, -1.7); this.restore.lookAt(cp);
      } else { // screen: in the top-right corner of the view
        const d = 1.5, dir = cam.getWorldDirection(new THREE.Vector3()), q = cam.getWorldQuaternion(this._q);
        const vh = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), vw = vh * cam.aspect;
        this.restore.quaternion.copy(q); this.restore.scale.setScalar(0.1 / 0.12);
        this.restore.position.copy(cp).addScaledVector(dir, d).add(new THREE.Vector3(vw / 2 - 0.08, vh / 2 - 0.08, 0).applyQuaternion(q));
        if (g.desktop.ray) this.hover.mouse = this._hit(g.desktop.ray).b;
      }
      return;
    }
    this.root.quaternion.identity(); this.root.scale.setScalar(1);
    if (g.r.xr.isPresenting) this.root.position.set(0, g.headY + 0.08, -3.1);
    else {
      this.root.position.set(0, g.headY - 0.1, -2.2); // screen: close enough to fill most of the view
      if (g.desktop.ray) { const b = this._hit(g.desktop.ray).b; if (b !== this.hover.mouse) { this.hover.mouse = b; this.winAt = 0; } }
    }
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
      // auto-levels per band: a ceiling that jumps up and sinks back over a few seconds, and a slow floor, so a
      // loud, packed mix (most rock) still swings top to bottom instead of sitting near the top
      for (let i = 0; i < NB; i++) {
        const lo = Math.floor(1.2 * Math.pow(n / 1.6, i / NB)), hi = Math.max(lo + 1, Math.floor(1.2 * Math.pow(n / 1.6, (i + 1) / NB)));
        let m = 0; for (let k = lo; k < hi && k < n; k++) m = Math.max(m, this.fbuf[k]);
        const x = m / 255;
        this.ceil[i] = Math.max(x, this.ceil[i] - dt * 0.06); this.floor[i] = Math.min(x, this.floor[i] + dt * 0.03);
        const span = Math.max(0.18, this.ceil[i] - this.floor[i]), v = Math.pow(clamp((x - (this.ceil[i] - span)) / span, 0, 1), 1.3) * (0.92 + 0.16 * i / NB);
        this.spec[i] += (v - this.spec[i]) * (v > this.spec[i] ? 0.85 : 0.3);
      }
      this._hits(an, dt);
      const step = this.tbuf.length / 256;
      let mx = 0; for (let i = 0; i < 256; i++) { const w = (this.tbuf[Math.floor(i * step)] - 128) / 128; this.wave[i] = w; mx = Math.max(mx, Math.abs(w)); }
      this.wGain = (this.wGain || 1) + (Math.min(6, 0.7 / Math.max(0.05, mx)) - (this.wGain || 1)) * Math.min(1, dt * 2); // auto-gain so quiet songs still swing
      for (let i = 0; i < 256; i++) this.wave[i] = clamp(this.wave[i] * this.wGain, -1, 1);
      this._voiceFromAudio(an, g.player.anS, dt);
    } else {
      // Spotify: build a spectrum from the beat, the sections and the note map
      const kick = Math.exp(-ph * 7), h8 = Math.exp(-((ph * 2) % 1) * 10);
      while (this.ni < this.notes.length - 1 && this.notes[this.ni + 1] <= pos) this.ni++;
      const nt = this.notes[this.ni], note = nt !== undefined && nt <= pos ? Math.exp(-(pos - nt) / 170) : 0;
      const newNote = nt !== undefined && nt <= pos && nt !== this.lastNote; if (newNote) this.lastNote = nt;
      this.hitK = this.onBeat; this.hitS = newNote && !this.onBeat; this.hitH = false; // the note map has the off-beat hits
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
      this.snare = Math.max(this.snare * Math.exp(-dt * 9), this.hitS ? 0.6 : 0); this.hat = this.hat * Math.exp(-dt * 14);
      // no audio to listen to: sung parts are guessed from the song's sections, in phrases of about two bars
      const sung = sec && /verse|chorus|pre|bridge/.test(sec.kind) ? (sec.kind === 'chorus' ? 0.8 : 0.6) : 0.1;
      const phrase = vnoise(pos / (this.spb * 8)) > 0.38 ? 1 : 0.25, v = sung * phrase * (0.75 + 0.25 * note);
      this.vocal += (v - this.vocal) * Math.min(1, dt * (v > this.vocal ? 4 : 1.5));
      this.tone += (vnoise(pos / (this.spb * 2) + 7.3) - this.tone) * Math.min(1, dt * 2);
    }
    this.gridBeat = this.onBeat; this.onBeat = this.onBeat || this.hitK || this.hitS; // spawn effects on every hit, half beats too
    let b = 0, m = 0, t = 0;
    for (let i = 0; i < NB; i++) { const v = this.spec[i]; if (i < 8) b += v / 8; else if (i < 36) m += v / 28; else t += v / 28; this.peak[i] = Math.max(v, this.peak[i] - dt * 0.6); }
    this.bass = b; this.mid = m; this.treble = t; this.level = (b + m + t) / 3;
    this.hue += dt * (12 + this.level * 40) + (this.onBeat ? 6 * E : 0);
  }

  /** Hits: sudden jumps in the kick, snare and cymbal ranges, wherever they land (on the beat, half beats,
   *  sixteenths). Each range keeps its own running average, so a hit means "louder than this part of the song". */
  _hits(an, dt) {
    const hz = an.context.sampleRate / an.fftSize, H = this.hitSt;
    this.hitK = this.hitS = this.hitH = false;
    for (const r of H) {
      const a = Math.max(1, Math.round(r.lo / hz)), b = Math.min(this.fbuf.length - 1, Math.round(r.hi / hz));
      let f = 0; for (let k = a; k <= b; k++) { const x = this.fbuf[k] / 255, d = x - this.prevF[k]; if (d > 0) f += d; } f /= b - a + 1;
      const thr = r.m + 2.2 * Math.sqrt(r.v) + 0.012;
      r.since += dt;
      if (f > thr && r.since > 0.085) { r.since = 0; this[r.key] = true; r.amt = clamp((f - thr) / (thr + 0.02) + 0.5, 0.5, 1); }
      const k = 1 - Math.exp(-dt / 0.5), d = f - r.m; r.m += k * d; r.v = (1 - k) * (r.v + k * d * d);
    }
    for (let k = 0; k < this.fbuf.length; k++) this.prevF[k] = this.fbuf[k] / 255;
    this.kick = Math.max(this.kick * Math.exp(-dt * 7), this.hitK ? 0.55 + 0.45 * H[0].amt : 0, this.onBeat ? 0.35 : 0);
    this.snare = Math.max(this.snare * Math.exp(-dt * 9), this.hitS ? 0.5 + 0.5 * H[1].amt : 0);
    this.hat = Math.max(this.hat * Math.exp(-dt * 14), this.hitH ? 0.5 + 0.5 * H[2].amt : 0);
  }

  /** Is someone singing, and how high? Singers are almost always mixed dead centre, while guitars, keys and
   *  effects are spread left and right. So, like a karaoke vocal remover in reverse: in the voice range
   *  (300-3000 Hz) keep only the frequencies that are equally loud in both ears, and see how big a share of the
   *  whole song they are. Tested on a rock song against the lyric timings: about -10 dB while singing, -14 to
   *  -18 dB in the instrumental parts. A guess, not a karaoke meter: a lone guitar in the middle can read as a
   *  voice, and a wall of loud guitars can drown one out. Mono songs have no left/right to go on, so there it
   *  falls back to how peaky the voice range is compared with the rest of the song. tone: how high it sits. */
  _voiceFromAudio(an, anS, dt) {
    const n = an.frequencyBinCount, hz = an.context.sampleRate / an.fftSize, lo = Math.max(3, Math.round(300 / hz)), hi = Math.min(n - 4, Math.round(3000 / hz));
    const rng = an.maxDecibels - an.minDecibels, lin = (b) => Math.pow(10, (b / 255 * rng + an.minDecibels) / 20);
    if (anS) anS.getByteFrequencyData(this.sbuf);
    let tot = 0, me = 0, se = 0, ce = 0, cen = 0, pk = 0;
    for (let k = 1; k < n; k++) tot += lin(this.fbuf[k]);
    for (let k = lo; k <= hi; k++) {
      const m = lin(this.fbuf[k]), sd = anS ? lin(this.sbuf[k]) : 0, c = m * clamp(1 - 2 * sd / (m + 1e-12), 0, 1);
      me += m; se += sd; ce += c; cen += c * k * hz;
      const x = this.fbuf[k] / 255, nb = Math.max(this.fbuf[k - 3], this.fbuf[k + 3]) / 255; if (x > nb) pk += x - nb;
    }
    const V = this.vox, a = 1 - Math.exp(-dt / 0.3);
    V.side += (se / (me + 1e-12) - V.side) * Math.min(1, dt / 3); // how stereo the song is
    let raw;
    if (V.side > 0.04) {
      V.c += (10 * Math.log10((ce + 1e-12) / (tot + 1e-12)) - V.c) * a;
      raw = clamp((V.c + 14) / 5, 0, 1);
    } else { // mono: peakiness against the song's own last minute
      V.p += (pk / (hi - lo + 1) - V.p) * a; V.el += dt;
      const s = V.st.p, k = 1 - Math.exp(-dt / Math.min(60, 2 + V.el)), d = V.p - s.m; s.m += k * d; s.v = (1 - k) * (s.v + k * d * d);
      raw = clamp((d / Math.sqrt(Math.max(s.v, 1.6e-5)) + 0.3) / 2, 0, 1);
    }
    V.warm = Math.min(1, V.warm + dt / 1.5);
    raw *= V.warm;
    this.vocal += (raw - this.vocal) * Math.min(1, dt * (raw > this.vocal ? 5 : 1.6));
    const tone = clamp(Math.log2(cen / Math.max(1e-12, ce) / 300) / Math.log2(10), 0, 1);
    this.tone += (tone - this.tone) * Math.min(1, dt * 3);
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
      c.fillStyle = `rgba(255,255,255,${0.6 + this.snare * 0.4})`; c.fillRect(x, base - this.peak[k] * (base - 16) - 3, bw, 2 + this.snare * 2);
      c.fillStyle = grad; c.globalAlpha = 0.25; c.fillRect(x, base + 2, bw, h * 0.35); c.globalAlpha = 1; // reflection
    }
    // the wave along the bottom
    c.strokeStyle = hsl(this.hue + 40, 100, 70, 0.8); c.lineWidth = 1.5; c.beginPath();
    for (let i = 0; i < 256; i++) { const x = i / 255 * VW, y = VH * 0.88 + this.wave[i] * 22; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
  }

  _scope() {
    this._feedback(1.0, 0, 0.82);
    const c = this.cx; c.lineWidth = 2 + this.kick * 2 + this.snare * 2; c.shadowBlur = 0;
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
    this.spin = (this.spin || 0) + 0.004 + this.snare * 0.05; c.save(); c.translate(VW / 2, VH / 2); c.rotate(this.spin);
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

  /** Melt: the picture slowly drips down in uneven columns while new colour is poured in along the top. */
  _melt() {
    this.bx.globalCompositeOperation = 'copy'; this.bx.filter = 'blur(1px)'; this.bx.drawImage(this.cv, 0, 0); this.bx.filter = 'none'; this.bx.globalCompositeOperation = 'source-over'; // a little blur so drips run together
    const c = this.cx, w = 4;
    c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(0, 0, VW, VH);
    for (let x = 0; x < VW; x += w) {
      const n = vnoise(x * 0.035 + this.t * 0.25), off = Math.max(1, Math.round((n * n * 5 + 0.5) * (0.6 + this.level * 1.6)));
      c.globalAlpha = 0.985; c.drawImage(this.bk, x, 0, w, VH - off, x, off, w, VH - off);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 32; i++) { // the source: blobs of colour along the top, one per band
      const v = this.spec[i * 2], x = (i + 0.5) / 32 * VW + Math.sin(this.t * 0.7 + i * 1.3) * 9, r = 4 + v * 14;
      c.fillStyle = hsl(this.hue + i * 9, 100, 45 + v * 30); c.beginPath(); c.arc(x, 6 + v * 8, r, 0, Math.PI * 2); c.fill();
    }
    if (this.onBeat) { // a beat drops a wobbly band of colour mid-screen that melts too
      c.strokeStyle = hsl(this.hue + 180, 100, 65); c.lineWidth = 3 + this.energy * 4; c.beginPath();
      for (let i = 0; i < 256; i++) { const x = i / 255 * VW, y = VH * 0.35 + this.wave[i] * 30; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
  }

  /** Metaballs: moves the blobs and returns a field sampler (bigger = more inside). */
  _blobField(dt, speed, lava) {
    const B = this.blobs, k = (1 + this.level * 2.2 + this.kick) * speed;
    B.forEach((b, i) => {
      if (lava) { // rise when hot (bottom), sink when cool (top)
        b.y = 45 - Math.sin(this.t * (0.13 + i * 0.021) * (1 + this.level * 1.5) + b.p) * 33;
        b.x = 80 + Math.sin(this.t * 0.17 + b.p * 2) * (9 + (b.y / 90) * 6);
      } else {
        b.x += b.vx * dt * k; b.y += b.vy * dt * k;
        if (b.x < 12 || b.x > 148) { b.vx *= -1; b.x = clamp(b.x, 12, 148); }
        if (b.y < 10 || b.y > 80) { b.vy *= -1; b.y = clamp(b.y, 10, 80); }
      }
      b.rr = b.r * (lava ? 0.58 : 1) * (0.85 + this.spec[4 + i * 8] * (lava ? 0.35 : 0.55) + this.kick * 0.2); // lava: separate blobs that only touch now and then
    });
    return B;
  }

  /** Goo: glossy blobs that merge and pull apart, swelling with their part of the spectrum. */
  _goo(dt) {
    const B = this._blobField(dt, 1, false), d = this.mimg.data, h0 = this.hue;
    const cols = B.map((b, i) => { const c = new THREE.Color().setHSL((((h0 + i * 50) % 360) + 360) % 360 / 360, 0.9, 0.5); return [c.r * 255, c.g * 255, c.b * 255]; });
    for (let y = 0; y < 90; y++) for (let x = 0; x < 160; x++) {
      let f = 0, r = 0, g = 0, bl = 0;
      for (let i = 0; i < B.length; i++) { const b = B[i], dx = x - b.x, dy = y - b.y, w = (b.rr * b.rr) / (dx * dx + dy * dy + 1); f += w; r += cols[i][0] * w; g += cols[i][1] * w; bl += cols[i][2] * w; }
      const a = clamp((f - 0.85) / 0.35, 0, 1), sh = clamp((f - 1.2) * 0.35, 0, 0.45), o = (y * 160 + x) * 4; // edge, then a sheen towards the middle
      d[o] = (r / f) * a + 255 * sh * a + 8 * (1 - a); d[o + 1] = (g / f) * a + 255 * sh * a + 4 * (1 - a); d[o + 2] = (bl / f) * a + 255 * sh * a + 18 * (1 - a); d[o + 3] = 255;
    }
    this.mx.putImageData(this.mimg, 0, 0);
    const c = this.cx; c.imageSmoothingEnabled = true; c.drawImage(this.mb, 0, 0, VW, VH);
  }

  /** Lava Lamp: warm wax rising and sinking in a glass lamp; the music speeds it up and swells it. */
  _lava(dt) {
    const B = this._blobField(dt, 1, true), d = this.mimg.data, hue = (((this.hue * 0.25) % 360) + 360) % 360;
    const wax = new THREE.Color().setHSL(((10 + hue * 0.2) % 360) / 360, 1, 0.55), liq = new THREE.Color().setHSL(((270 + hue * 0.3) % 360) / 360, 0.7, 0.18);
    for (let y = 0; y < 90; y++) {
      const hw = 15 + (y / 90) * 13; // glass: narrow at the top, wide at the bottom
      for (let x = 0; x < 160; x++) {
        const o = (y * 160 + x) * 4, ex = Math.abs(x - 80) - hw;
        if (y < 7 || y > 82 || ex > 1) { d[o] = 6; d[o + 1] = 4; d[o + 2] = 12; d[o + 3] = 255; continue; }
        const ga = clamp(0.5 - ex, 0, 1); // anti-aliased glass edge
        let f = 0; for (const b of B) { const dx = x - b.x, dy = (y - b.y) * 1.25; f += (b.rr * b.rr) / (dx * dx + dy * dy + 1); }
        f += Math.max(0, (y - 77) / 5) * 1.2; // a thin pool of wax on the bottom
        const a = clamp((f - 0.9) / 0.3, 0, 1), heat = 0.5 + (y / 90) * 0.7 + this.kick * 0.3, edge = clamp(1 + ex / 3, 0, 1) * 0.35; // brighter near the bulb, glassy edge
        d[o] = (wax.r * 255 * heat) * a + (liq.r * 255 * heat + 60 * edge) * (1 - a);
        d[o + 1] = (wax.g * 255 * heat + 40 * a * clamp(f - 1.4, 0, 1)) * a + (liq.g * 255 * heat + 60 * edge) * (1 - a);
        d[o + 2] = (wax.b * 255 * heat) * a + (liq.b * 255 * heat + 80 * edge) * (1 - a); d[o + 3] = 255;
        if (ga < 1) { d[o] = d[o] * ga + 6 * (1 - ga); d[o + 1] = d[o + 1] * ga + 4 * (1 - ga); d[o + 2] = d[o + 2] * ga + 12 * (1 - ga); }
      }
    }
    this.mx.putImageData(this.mimg, 0, 0);
    const c = this.cx, s = VW / 160; c.imageSmoothingEnabled = true; c.drawImage(this.mb, 0, 0, VW, VH);
    // metal cap and base
    const metal = (y0, y1, w0, w1) => {
      const gr = c.createLinearGradient(80 * s - w1 * s, 0, 80 * s + w1 * s, 0);
      gr.addColorStop(0, '#3a3a48'); gr.addColorStop(0.35, '#d9d9e6'); gr.addColorStop(0.6, '#8a8a9c'); gr.addColorStop(1, '#2a2a36');
      c.fillStyle = gr; c.beginPath(); c.moveTo((80 - w0) * s, y0 * s); c.lineTo((80 + w0) * s, y0 * s); c.lineTo((80 + w1) * s, y1 * s); c.lineTo((80 - w1) * s, y1 * s); c.closePath(); c.fill();
    };
    metal(0, 7.5, 9, 15.5); metal(82, 90, 28, 22);
    c.fillStyle = `rgba(255,140,60,${0.08 + this.kick * 0.15})`; c.fillRect(0, 0, VW, VH); // warm room glow on the beat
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
    const hot = this.hover.L === 'max' || this.hover.R === 'max' || this.hover.mouse === 'max';
    [['#3a7bf0', '_'], [hot ? '#7fb6ff' : '#3a7bf0', '□'], ['#e0502c', '×']].forEach(([col, ch], i) => {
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
    // VOICE light: on while it sounds like someone is singing
    c.textAlign = 'right'; c.font = 'bold 15px Tahoma, Verdana, sans-serif';
    c.fillStyle = this.vocal > 0.3 ? `rgba(255,214,90,${0.5 + this.vocal * 0.5})` : '#3a5079'; c.fillText('♪ VOICE', CW - 150, y0 + 72);
    // volume-style level meter
    for (let i = 0; i < 10; i++) {
      const on = this.level * 12 > i;
      c.fillStyle = on ? (i > 7 ? '#ffd23f' : '#5fd6ff') : '#22355c';
      c.fillRect(CW - 140 + i * 11, y0 + 60 - i * 2, 8, 10 + i * 2);
    }
    this.winTex.needsUpdate = true;
  }
}
addLooks(VizStyle.prototype, VW, VH, NB);
