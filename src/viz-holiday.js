// SPECTRUM holiday looks: string lights, a snowy tree, jack-o'-lanterns, hearts, New Year's Eve and candles.
// Same contract as viz-more.js; per-look state in this.S.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

export function addHoliday(P, VW, VH, NB) {
  const st = (self, key, init) => self.S[key] || (self.S[key] = init());
  const band = (self, f) => self.spec[clamp(Math.floor(f * (NB - 8)), 0, NB - 1)];
  const snow = (self, c, dt, n, wind = 0) => {
    const S = st(self, 'snow', () => Array.from({ length: n }, () => ({ x: rnd(0, VW), y: rnd(0, VH), s: rnd(0.6, 2.4) })));
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (const f of S) { f.y += (12 + f.s * 14) * dt * (1 + self.level); f.x += (Math.sin(self.t + f.s * 3) * 8 + wind) * dt; if (f.y > VH) { f.y = -3; f.x = rnd(0, VW); } c.fillRect(f.x, f.y, f.s, f.s); }
  };
  const bulb = (c, x, y, r, col, on) => {
    if (on > 0.05) { const g = c.createRadialGradient(x, y, 0, x, y, r * 4); g.addColorStop(0, col.replace('A', on * 0.8)); g.addColorStop(1, col.replace('A', 0)); c.fillStyle = g; c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); }
    c.fillStyle = col.replace('A', 0.35 + on * 0.65); c.beginPath(); c.ellipse(x, y, r * 0.75, r, 0, 0, TAU); c.fill();
  };
  const COLS = ['rgba(255,60,60,A)', 'rgba(60,255,110,A)', 'rgba(255,210,60,A)', 'rgba(70,150,255,A)', 'rgba(255,120,240,A)'];

  P._xmaslights = function (dt) {
    const c = this.cx; c.fillStyle = '#060a1a'; c.fillRect(0, 0, VW, VH);
    snow(this, c, dt, 120);
    for (let row = 0; row < 3; row++) { // three sagging strings of bulbs; each bulb is a band
      const y0 = 50 + row * 85, n = 16;
      c.strokeStyle = '#1d3a1d'; c.lineWidth = 2; c.beginPath();
      for (let i = 0; i <= 40; i++) { const x = i / 40 * VW; c.lineTo(x, y0 + Math.sin(i / 40 * Math.PI * 4) * 14); } c.stroke();
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = u * VW, y = y0 + Math.sin(u * Math.PI * 4) * 14 + 9, v = band(this, row === 1 ? 1 - u : u);
        bulb(c, x, y, 6, COLS[(i + row) % 5], clamp(v * 1.3 + (this.onBeat && (i + row) % 2 ? 0.4 : 0), 0, 1));
      }
    }
  };
  P._xmastree = function (dt) {
    const c = this.cx; c.fillStyle = '#04061a'; c.fillRect(0, 0, VW, VH);
    c.fillStyle = '#e8eef8'; c.fillRect(0, VH - 22, VW, 22);
    const cx = VW / 2, top = 34, base = VH - 40, w = 120 * (1 + this.kick * 0.03);
    c.fillStyle = '#4a2b12'; c.fillRect(cx - 10, base, 20, 18);
    for (let k = 0; k < 3; k++) { const y0 = top + k * 60, y1 = base - (2 - k) * 50; c.fillStyle = `hsl(140,60%,${16 + k * 4}%)`; c.beginPath(); c.moveTo(cx, y0); c.lineTo(cx + w * (0.55 + k * 0.22), y1); c.lineTo(cx - w * (0.55 + k * 0.22), y1); c.closePath(); c.fill(); }
    const S = st(this, 'tree', () => Array.from({ length: 34 }, (_, i) => { const f = Math.pow(Math.random(), 0.8), y = top + 20 + f * (base - top - 30); return { x: (Math.random() * 2 - 1) * f * w * 0.95, y, b: i % 5, f }; }));
    for (const o of S) bulb(c, cx + o.x, o.y, 4, COLS[o.b], clamp(band(this, o.f) * 1.4 + (this.hitH && Math.random() < 0.3 ? 0.6 : 0), 0, 1));
    // the star glows with the voice
    const sr = 12 + this.vocal * 8 + this.kick * 4, g = c.createRadialGradient(cx, top, 0, cx, top, sr * 3); g.addColorStop(0, `rgba(255,230,120,${0.5 + this.vocal * 0.5})`); g.addColorStop(1, 'rgba(255,230,120,0)');
    c.fillStyle = g; c.fillRect(cx - sr * 3, top - sr * 3, sr * 6, sr * 6);
    c.fillStyle = '#ffe27a'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? sr * 0.45 : sr; c.lineTo(cx + Math.cos(a) * r, top + Math.sin(a) * r); } c.fill();
    snow(this, c, dt, 160, 6);
  };
  P._pumpkins = function (dt) {
    const c = this.cx; c.fillStyle = '#0d0618'; c.fillRect(0, 0, VW, VH);
    c.fillStyle = '#f3ecc8'; c.beginPath(); c.arc(VW * 0.82, 60, 34, 0, TAU); c.fill(); // moon
    c.fillStyle = '#0a0410'; c.fillRect(0, VH - 40, VW, 40);
    for (let k = 0; k < 3; k++) {
      const x = VW * (0.22 + k * 0.28), y = VH - 70, r = 48 - Math.abs(k - 1) * 6, v = band(this, k / 2), fire = clamp(0.35 + v + this.kick * 0.4 + (k === 1 ? this.vocal * 0.4 : 0), 0, 1.2);
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 4, x, y, r); g.addColorStop(0, '#ffa23a'); g.addColorStop(1, '#b4480c');
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * 1.15, r, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(120,40,0,0.6)'; c.lineWidth = 2; for (let s = -1; s <= 1; s++) { c.beginPath(); c.ellipse(x + s * r * 0.4, y, r * 0.35, r * 0.98, 0, 0, TAU); c.stroke(); }
      c.fillStyle = '#3c6a1c'; c.fillRect(x - 4, y - r - 10, 8, 14);
      c.fillStyle = `rgba(255,${180 + fire * 60},60,${Math.min(1, fire)})`; // the face, lit from inside
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * r * 0.45, y - r * 0.3); c.lineTo(x + s * r * 0.2, y - r * 0.05); c.lineTo(x + s * r * 0.65, y - r * 0.05); c.fill(); }
      const m = 0.1 + v * 0.25; c.beginPath(); c.moveTo(x - r * 0.6, y + r * 0.2); for (let i = 0; i <= 6; i++) c.lineTo(x - r * 0.6 + i * r * 0.2, y + r * (0.2 + (i % 2 ? m : 0))); c.lineTo(x + r * 0.6, y + r * (0.35 + m)); c.lineTo(x - r * 0.6, y + r * (0.35 + m)); c.fill();
    }
    const S = st(this, 'bats', () => ({ b: [] }));
    if (this.hitS) S.b.push({ x: VW * 0.82, y: 60, vx: rnd(-160, -60), vy: rnd(-50, 30), p: rnd(0, TAU) });
    c.fillStyle = '#000';
    for (const b of S.b) { b.x += b.vx * dt; b.y += b.vy * dt + Math.sin(this.t * 8 + b.p); const f = Math.sin(this.t * 22 + b.p) * 6; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - 12, b.y - 4 - f); c.lineTo(b.x - 5, b.y + 1); c.lineTo(b.x, b.y + 4); c.lineTo(b.x + 5, b.y + 1); c.lineTo(b.x + 12, b.y - 4 - f); c.fill(); }
    S.b = S.b.filter((b) => b.x > -20 && b.y > -20 && b.y < VH).slice(-30);
  };
  P._hearts = function (dt) {
    const c = this.cx, S = st(this, 'hearts', () => ({ h: [] }));
    c.fillStyle = 'rgba(30,0,14,0.4)'; c.fillRect(0, 0, VW, VH);
    const heart = (x, y, s, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y + s * 0.3); c.bezierCurveTo(x, y, x - s * 0.5, y - s * 0.1, x - s * 0.5, y + s * 0.25); c.bezierCurveTo(x - s * 0.5, y + s * 0.55, x, y + s * 0.75, x, y + s); c.bezierCurveTo(x, y + s * 0.75, x + s * 0.5, y + s * 0.55, x + s * 0.5, y + s * 0.25); c.bezierCurveTo(x + s * 0.5, y - s * 0.1, x, y, x, y + s * 0.3); c.fill(); };
    if (Math.random() < 0.1 + this.level * 0.3 || this.onBeat) S.h.push({ x: rnd(10, VW - 10), y: VH + 20, s: rnd(10, 26), v: rnd(25, 60), p: rnd(0, TAU), hue: rnd(330, 360) });
    for (const h of S.h) { h.y -= h.v * dt * (1 + this.level); h.x += Math.sin(this.t * 2 + h.p) * 0.5; heart(h.x, h.y, h.s, hsl(h.hue, 90, 60, 0.8)); }
    S.h = S.h.filter((h) => h.y > -40).slice(-120);
    const s = 70 + this.kick * 25 + this.bass * 15; heart(VW / 2, VH / 2 - s * 0.5, s, hsl(350, 100, 50 + this.vocal * 15)); // the big one beats with the kick
  };
  P._newyear = function (dt) {
    const c = this.cx, S = st(this, 'ny', () => ({ p: [], g: [] }));
    c.fillStyle = 'rgba(2,2,14,0.28)'; c.fillRect(0, 0, VW, VH);
    // skyline
    c.fillStyle = '#05050c'; for (let i = 0; i < 18; i++) { const w = VW / 18, h = 30 + ((i * 37) % 60) + band(this, i / 17) * 20; c.fillRect(i * w, VH - h, w - 2, h); }
    if (this.onBeat) { const x = rnd(VW * 0.1, VW * 0.9), y = rnd(30, VH * 0.5), gold = Math.random() < 0.5; for (let i = 0; i < 70; i++) { const a = rnd(0, TAU), sp = rnd(30, 140); S.p.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: 1, h: gold ? 45 : rnd(0, 360), gold }); } }
    c.globalCompositeOperation = 'lighter';
    for (const p of S.p) { p.vy += 40 * dt; p.vx *= 0.98; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt * 0.6; c.fillStyle = hsl(p.h, p.gold ? 90 : 100, p.gold ? 65 : 60, p.l * (p.gold && Math.random() < 0.3 ? 0.3 : 1)); c.fillRect(p.x, p.y, 2, 2); }
    // champagne bubbles rise with the voice
    if (Math.random() < 0.2 + this.vocal) S.g.push({ x: rnd(0, VW), y: VH, r: rnd(1, 3) });
    c.strokeStyle = 'rgba(255,230,150,0.7)'; for (const b of S.g) { b.y -= 50 * dt; b.x += Math.sin(this.t * 3 + b.y * 0.05) * 0.3; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.stroke(); }
    c.globalCompositeOperation = 'source-over';
    S.p = S.p.filter((p) => p.l > 0).slice(-1400); S.g = S.g.filter((b) => b.y > -5).slice(-150);
  };
  P._candles = function () {
    const c = this.cx; c.fillStyle = '#05040e'; c.fillRect(0, 0, VW, VH);
    const n = 9, y0 = VH * 0.62;
    c.fillStyle = '#c9a23a'; c.fillRect(VW * 0.12, y0 + 70, VW * 0.76, 8); c.fillRect(VW / 2 - 6, y0 + 70, 12, 60); c.fillRect(VW / 2 - 50, VH - 16, 100, 10);
    for (let i = 0; i < n; i++) {
      const mid = i === 4, x = VW * (0.15 + i * 0.7 / (n - 1)), top = mid ? y0 - 30 : y0, v = band(this, Math.abs(i - 4) / 4), fl = 0.6 + v * 0.8 + (mid ? this.vocal * 0.5 : 0);
      c.fillStyle = hsl(205 + i * 4, 60, 70); c.fillRect(x - 6, top, 12, y0 + 70 - top);
      const fh = 16 * fl + Math.sin(this.t * 13 + i) * 2, g = c.createRadialGradient(x, top - fh * 0.5, 0, x, top - fh * 0.5, fh * 2.2);
      g.addColorStop(0, `rgba(255,200,90,${0.4 * fl})`); g.addColorStop(1, 'rgba(255,160,40,0)'); c.fillStyle = g; c.fillRect(x - fh * 2.2, top - fh * 2.7, fh * 4.4, fh * 4.4);
      c.fillStyle = '#ffe9a8'; c.beginPath(); c.moveTo(x, top - fh); c.quadraticCurveTo(x + 6, top - fh * 0.35, x, top - 1); c.quadraticCurveTo(x - 6, top - fh * 0.35, x, top - fh); c.fill();
    }
  };
}

export const HOLIDAY = [
  { key: 'xmaslights', name: 'String Lights' }, { key: 'xmastree', name: 'Snowy Tree' }, { key: 'pumpkins', name: 'Jack-o\'-Lanterns' },
  { key: 'hearts', name: 'Hearts' }, { key: 'newyear', name: 'New Year\'s Eve' }, { key: 'candles', name: 'Candlelight' },
];
