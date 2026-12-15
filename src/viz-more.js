// More SPECTRUM visualizations: tunnels, stars, ridges, ferrofluid on a magnet strip, voice-driven looks and
// more gloopy ones. Each is a method mixed into VizStyle (this = the style): it reads this.spec (64 bands),
// this.wave, this.bass/mid/treble/level, this.kick / this.snare / this.hat (pulses from real drum hits, half beats included), this.onBeat (any hit), this.vocal (how much it sounds
// like someone is singing, 0-1), this.tone (how high the voice is, 0-1), this.hue, this.t, and draws into
// this.cx (VW x VH).

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
const rnd = (a, b) => a + Math.random() * (b - a);

export function addLooks(P, VW, VH, NB) {
  /* ---------- tunnels ---------- */
  /** A tube of rings rushing at you. sides 0 = round; twist turns each ring; grid joins the corners. */
  P._tube = function (dt, sides, twist, grid, name) {
    const c = this.cx, N = 24;
    this.tz = (this.tz || 0) + dt * (1.1 + this.level * 3 + this.kick * 2.5 + this.snare * 2);
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 0, VW, VH);
    const bend = 40 + this.bass * 60, ox = Math.sin(this.t * 0.55) * bend, oy = Math.cos(this.t * 0.4) * bend * 0.5;
    const fz = this.tz % 1, base = Math.floor(this.tz), pts = [];
    for (let i = N; i >= 1; i--) {
      const d = i - fz, k = 1 / d, r = 230 * k * (1 + this.kick * 0.08);
      const cx = VW / 2 + ox * (d / N) ** 1.5, cy = VH / 2 + oy * (d / N) ** 1.5;
      const id = base + i, v = this.spec[(id * 5) % 48], a = clamp(1.25 - d / N, 0, 1);
      const rot = id * twist + this.t * 0.2;
      c.strokeStyle = hsl(this.hue + id * 14 + this.tone * 90, 100, 45 + v * 35, a); c.lineWidth = Math.max(1, 9 * k * (0.6 + v + this.snare * 0.5));
      c.beginPath();
      if (!sides) c.ellipse(cx, cy, r, r * 0.8, rot, 0, Math.PI * 2);
      else for (let s = 0; s <= sides; s++) { const an = rot + s / sides * Math.PI * 2, x = cx + Math.cos(an) * r, y = cy + Math.sin(an) * r * 0.8; s ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
      if (grid) pts.push({ cx, cy, r, rot, a });
    }
    if (grid) { // lines along the tube, joining each ring's corners
      c.lineWidth = 1;
      for (let s = 0; s < sides; s++) {
        c.strokeStyle = hsl(this.hue + s * 30, 100, 60, 0.5); c.beginPath();
        pts.forEach((p, j) => { const an = p.rot + s / sides * Math.PI * 2, x = p.cx + Math.cos(an) * p.r, y = p.cy + Math.sin(an) * p.r * 0.8; j ? c.lineTo(x, y) : c.moveTo(x, y); });
        c.stroke();
      }
    }
    if (this.vocal > 0.15) { // the voice: a glow at the end of the tunnel
      const g = c.createRadialGradient(VW / 2 + ox, VH / 2 + oy, 0, VW / 2 + ox, VH / 2 + oy, 30 + this.vocal * 60);
      g.addColorStop(0, hsl(40 + this.tone * 200, 100, 80, this.vocal)); g.addColorStop(1, hsl(40 + this.tone * 200, 100, 50, 0));
      c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    }
  };
  P._tunnel = function (dt) { this._tube(dt, 0, 0, false); };
  P._hextunnel = function (dt) { this._tube(dt, 6, 0.06, false); };
  P._gridtunnel = function (dt) { this._tube(dt, 4, 0, true); };
  P._spiral = function (dt) { this._tube(dt, 0, 0, false); this._tubeSpiral(); };
  P._tubeSpiral = function () { // arms of dots corkscrewing down the tube
    const c = this.cx;
    for (let arm = 0; arm < 4; arm++) for (let j = 1; j < 40; j++) {
      const d = j * 0.6, k = 1 / d, an = arm / 4 * Math.PI * 2 + d * 0.7 - this.tz * 2.4, r = 220 * k;
      c.fillStyle = hsl(this.hue + arm * 90 + j * 4, 100, 65, clamp(1.4 - d / 24, 0, 1));
      c.beginPath(); c.arc(VW / 2 + Math.cos(an) * r, VH / 2 + Math.sin(an) * r * 0.8, Math.max(0.8, 7 * k * (0.5 + this.spec[j % 48])), 0, Math.PI * 2); c.fill();
    }
  };
  /** Vortex: the picture zooms into itself, spinning, with mirrored waves feeding it. */
  P._vortex = function () {
    this._feedback(1.06 + this.bass * 0.05, 0.03 + this.vocal * 0.04, 0.92);
    const c = this.cx; c.save(); c.translate(VW / 2, VH / 2);
    for (let s = 0; s < 6; s++) {
      c.rotate(Math.PI / 3); c.strokeStyle = hsl(this.hue + s * 60, 100, 60); c.lineWidth = 2; c.beginPath();
      for (let i = 0; i < 64; i++) { const x = i * 1.4, y = this.wave[i * 4] * 14; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
    c.restore();
  };
  /** Warp: stars stream past as streaks; louder = faster. */
  P._stars = function (n) { if (!this.starList) this.starList = Array.from({ length: n }, () => ({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(0.05, 1), h: rnd(0, 120) })); return this.starList; };
  P._warp = function (dt) {
    const c = this.cx; c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, VW, VH);
    const sp = 0.25 + this.level * 1.6 + this.kick * 1.2 + this.snare * 0.9, cx = VW / 2, cy = VH / 2;
    for (const s of this._stars(260)) {
      const z0 = s.z; s.z -= dt * sp;
      if (s.z <= 0.02) { s.x = rnd(-1, 1); s.y = rnd(-1, 1); s.z = 1; continue; }
      const k0 = 0.2 / z0, k1 = 0.2 / s.z;
      c.strokeStyle = hsl(this.hue + s.h + this.tone * 60, 90, 60 + (1 - s.z) * 35, 1 - s.z * 0.6); c.lineWidth = 1 + (1 - s.z) * 2.5;
      c.beginPath(); c.moveTo(cx + s.x * VW * k0, cy + s.y * VH * k0); c.lineTo(cx + s.x * VW * k1, cy + s.y * VH * k1); c.stroke();
    }
  };
  /** Starfield: slow drifting stars that twinkle with the highs and link up on the beat. */
  P._starfield = function (dt) {
    const c = this.cx; c.fillStyle = 'rgba(2,0,12,0.5)'; c.fillRect(0, 0, VW, VH);
    const st = this._stars(260), rot = this.t * 0.05, cs = Math.cos(rot), sn = Math.sin(rot), proj = [];
    for (const s of st) {
      s.z -= dt * (0.04 + this.level * 0.12); if (s.z <= 0.05) { s.z = 1; s.x = rnd(-1, 1); s.y = rnd(-1, 1); }
      const k = 0.25 / s.z, x = VW / 2 + (s.x * cs - s.y * sn) * VW * k, y = VH / 2 + (s.x * sn + s.y * cs) * VH * k;
      const tw = 0.5 + 0.5 * Math.sin(this.t * 7 + s.h) * this.treble;
      c.fillStyle = hsl(this.hue + s.h, 60, 70 + tw * 25); c.beginPath(); c.arc(x, y, (1 - s.z) * 2.6 + tw, 0, Math.PI * 2); c.fill();
      if (s.z < 0.5) proj.push([x, y]);
    }
    const sf = this.S.sf || (this.S.sf = { f: 0 }); if (this.gridBeat) sf.f = 1; sf.f *= Math.exp(-dt * 3.5); // constellations light up on every beat
    c.strokeStyle = hsl(this.hue + 180, 100, 70, 0.06 + sf.f * 0.6); c.lineWidth = 1 + sf.f; c.beginPath();
    for (let i = 0; i + 1 < proj.length; i += 2) { const [a, b] = proj[i], [d, e] = proj[i + 1]; if (Math.hypot(a - d, b - e) < 90) { c.moveTo(a, b); c.lineTo(d, e); } }
    c.stroke();
    if (this.vocal > 0.2) { // a nebula that brightens while someone sings
      const g = c.createRadialGradient(VW * 0.5, VH * 0.5, 0, VW * 0.5, VH * 0.5, VW * 0.45);
      g.addColorStop(0, hsl(260 + this.tone * 120, 80, 50, this.vocal * 0.25)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    }
  };

  /* ---------- spectrum shapes ---------- */

  /** Waterfall: a scrolling spectrogram. Low notes at the bottom, time runs right to left. */
  P._waterfall = function () {
    this.bx.globalCompositeOperation = 'copy'; this.bx.drawImage(this.cv, 0, 0); this.bx.globalCompositeOperation = 'source-over';
    const c = this.cx; c.drawImage(this.bk, -3, 0);
    const h = VH / NB;
    for (let i = 0; i < NB; i++) { const v = this.spec[i]; c.fillStyle = hsl(240 - v * 240 + this.hue * 0.2, 100, v * 60); c.fillRect(VW - 3, VH - (i + 1) * h, 3, h + 1); }
    if (this.vocal > 0.3) { c.fillStyle = hsl(50, 100, 70, this.vocal); c.fillRect(VW - 3, VH - (0.25 + this.tone * 0.5) * VH, 3, 3); } // the voice's pitch as a bright trail
  };
  /** Mirror Bars: bars from the middle, mirrored left/right and up/down. */
  P._mirrorbars = function () {
    const c = this.cx; c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(0, 0, VW, VH);
    const n = 32, bw = VW / 2 / n;
    for (let i = 0; i < n; i++) {
      const v = this.spec[Math.floor(i * 1.6)], h = v * VH * 0.46;
      c.fillStyle = hsl(this.hue + i * 7, 100, 50 + v * 25);
      for (const s of [-1, 1]) { const x = VW / 2 + s * (i * bw) - (s < 0 ? bw : 0); c.fillRect(x + 1, VH / 2 - h, bw - 2, h * 2); }
    }
    c.fillStyle = hsl(this.hue + 180, 100, 85, 0.4 + this.vocal * 0.6 + this.snare * 0.3); c.fillRect(0, VH / 2 - 1 - this.vocal * 3 - this.snare * 2, VW, 2 + this.vocal * 6 + this.snare * 4);
  };
  /** Halo: a ring of spectrum around a circular wave; the voice lights the middle. */
  P._halo = function () {
    const c = this.cx; this._feedback(1.01, 0.004, 0.75);
    const cx = VW / 2, cy = VH / 2, R = 70 + this.bass * 20;
    c.lineWidth = 3;
    for (let i = 0; i < 96; i++) {
      const a = i / 96 * Math.PI * 2, v = this.spec[i < 48 ? i : 95 - i];
      c.strokeStyle = hsl(this.hue + i * 3.75, 100, 60); c.beginPath();
      c.moveTo(cx + Math.cos(a) * (R + 6), cy + Math.sin(a) * (R + 6)); c.lineTo(cx + Math.cos(a) * (R + 8 + v * 60), cy + Math.sin(a) * (R + 8 + v * 60)); c.stroke();
    }
    c.strokeStyle = hsl(this.hue + 160, 100, 75); c.lineWidth = 2; c.beginPath();
    for (let i = 0; i <= 256; i++) { const a = i / 256 * Math.PI * 2, r = R - 14 + this.wave[i % 256] * 16; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R - 20); g.addColorStop(0, hsl(40 + this.tone * 220, 100, 75, 0.2 + this.vocal * 0.8)); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R - 20, 0, Math.PI * 2); c.fill();
  };
  /** Pulse Grid: a field of dots; each column is a band, ripples run out from the middle on the beat. */
  P._pulsegrid = function (dt) {
    const c = this.cx; c.fillStyle = '#04020c'; c.fillRect(0, 0, VW, VH);
    // one ripple per beat of the song, crossing the screen in about a beat and a half
    if (this.gridBeat) (this.ripples || (this.ripples = [])).push(0);
    const rs = dt * VW * 0.45 / Math.max(0.25, this.spb / 1000);
    this.ripples = (this.ripples || []).map((r) => r + rs).filter((r) => r < VW * 0.7);
    const cols = 32, rows = 18, gx = VW / cols, gy = VH / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = (i + 0.5) * gx, y = (j + 0.5) * gy, v = this.spec[Math.floor(Math.abs(i - cols / 2) * 2.6)], dd = Math.hypot(x - VW / 2, (y - VH / 2) * 1.6);
      let rip = 0; for (const r of this.ripples) rip += Math.max(0, 1 - Math.abs(dd - r) / 18);
      const lit = clamp(v * 0.4 * (1 - Math.abs(j - rows / 2) / (rows / 2) * (1 - v)) + rip * 0.75, 0, 1);
      c.fillStyle = hsl(this.hue + dd * 0.3, 75, 14 + lit * 46); c.beginPath(); c.arc(x, y, 1.5 + lit * gx * 0.34, 0, Math.PI * 2); c.fill();
    }
  };
  /** Rain: each band drips streaks when it's loud. */
  P._rain = function (dt) {
    const c = this.cx; c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, 0, VW, VH);
    const D = this.drops || (this.drops = []);
    for (let i = 0; i < 48; i++) if (this.spec[i] > 0.35 && Math.random() < this.spec[i] * 0.5) D.push({ x: (i + rnd(0, 1)) / 48 * VW, y: -10, v: 120 + this.spec[i] * 300, h: i * 6, l: 8 + this.spec[i] * 30 });
    for (const d of D) { d.y += d.v * dt; c.strokeStyle = hsl(this.hue + d.h, 100, 65); c.lineWidth = 2; c.beginPath(); c.moveTo(d.x, d.y - d.l); c.lineTo(d.x, d.y); c.stroke(); }
    this.drops = D.filter((d) => d.y - d.l < VH).slice(-500);
  };
  /** Fireworks: bursts on the beat; the voice leaves glittering trails. */
  P._fireworks = function (dt) {
    const c = this.cx; c.fillStyle = 'rgba(0,0,4,0.2)'; c.fillRect(0, 0, VW, VH);
    const S = this.sparks || (this.sparks = []);
    if (this.onBeat) {
      const x = rnd(VW * 0.2, VW * 0.8), y = rnd(VH * 0.15, VH * 0.55), h = this.hue + rnd(0, 120), n = 40 + Math.floor(this.level * 60);
      for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(30, 120) * (0.6 + this.bass); S.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, h }); }
    }
    if (this.vocal > 0.3) for (let i = 0; i < 3; i++) S.push({ x: VW / 2 + Math.sin(this.t * 1.3) * VW * 0.35, y: VH * 0.8 - this.tone * VH * 0.5, vx: rnd(-20, 20), vy: rnd(-30, 5), life: 0.6, h: 50 });
    for (const s of S) { s.vy += 60 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 0.7; c.fillStyle = hsl(s.h, 100, 60 + s.life * 30, s.life); c.fillRect(s.x, s.y, 2, 2); }
    this.sparks = S.filter((s) => s.life > 0).slice(-1500);
  };
  /** Lissajous: the wave plotted against itself a moment later, glowing and fading. */
  P._lissajous = function () {
    this._feedback(0.995, 0.01, 0.86);
    const c = this.cx, off = 16 + Math.floor(this.tone * 40), R = VH * 0.42;
    c.strokeStyle = hsl(this.hue + this.tone * 120, 100, 65); c.lineWidth = 1.6; c.beginPath();
    for (let i = 0; i < 256; i++) { const x = VW / 2 + this.wave[i] * R * 1.4, y = VH / 2 + this.wave[(i + off) % 256] * R; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
  };
  /** Aurora: soft curtains of light; the voice makes them glow and sets their colour. */
  P._aurora = function () {
    const c = this.cx; c.fillStyle = 'rgba(0,3,10,0.3)'; c.fillRect(0, 0, VW, VH);
    const glow = 0.25 + this.vocal * 0.6 + this.mid * 0.3;
    for (let L = 0; L < 4; L++) {
      const hue = 120 + this.tone * 160 + L * 25, base = VH * (0.25 + L * 0.08);
      for (let x = 0; x < VW; x += 4) {
        const u = x / VW, y = base + Math.sin(u * 7 + this.t * (0.5 + L * 0.2) + L) * 18 + Math.sin(u * 17 - this.t * 1.3) * 6 * this.treble;
        const h = 40 + this.spec[Math.floor(u * 40)] * 90;
        const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, hsl(hue, 100, 70, glow * 0.5)); g.addColorStop(1, hsl(hue + 40, 100, 50, 0));
        c.fillStyle = g; c.fillRect(x, y, 4, h);
      }
    }
  };

  /* ---------- gloopy ---------- */

}

export const MORE = [
  { key: 'tunnel', name: 'Tunnel' },
  { key: 'hextunnel', name: 'Hex Tunnel' },
  { key: 'gridtunnel', name: 'Grid Tunnel' },
  { key: 'spiral', name: 'Spiral Tunnel' },
  { key: 'vortex', name: 'Vortex' },
  { key: 'warp', name: 'Warp' },
  { key: 'starfield', name: 'Starfield' },
  { key: 'waterfall', name: 'Waterfall' },
  { key: 'mirrorbars', name: 'Mirror Bars' },
  { key: 'halo', name: 'Halo' },
  { key: 'pulsegrid', name: 'Pulse Grid' },
  { key: 'rain', name: 'Rain' },
  { key: 'fireworks', name: 'Fireworks' },
  { key: 'lissajous', name: 'Lissajous' },
  { key: 'aurora', name: 'Aurora' },
];
