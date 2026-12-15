// SPECTRUM, third batch: particle looks, things that fly at you, LED and needle meters, liquids and
// geometry. Same contract as viz-more.js. Per-look state lives in this.S (each L-R Stereo side has its own).

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
// smooth 2D noise from sines: cheap, good enough for flow and wobble
const n2 = (x, y, t) => (Math.sin(x * 1.7 + t) + Math.sin(y * 2.3 - t * 0.7) + Math.sin((x + y) * 1.1 + t * 0.4) + Math.sin(Math.hypot(x, y) * 1.3 - t)) / 4;

export function addLooks3(P, VW, VH, NB) {
  const st = (self, key, init) => self.S[key] || (self.S[key] = init());
  const glow = (c, on) => { c.globalCompositeOperation = on ? 'lighter' : 'source-over'; };
  const band = (self, f) => self.spec[clamp(Math.floor(f * (NB - 8)), 0, NB - 1)]; // f 0..1 low..high

  /* ================= particles ================= */
  P._fountain = function (dt) {
    const c = this.cx, S = st(this, 'fountain', () => ({ p: [] })); this._fade(0.25);
    for (let e = 0; e < 16; e++) {
      const v = band(this, e / 15), n = Math.floor(v * v * 6 + (this.kick > 0.6 && e < 4 ? 3 : 0));
      for (let i = 0; i < n; i++) S.p.push({ x: (e + 0.5) / 16 * VW + rnd(-4, 4), y: VH, vx: rnd(-30, 30), vy: -(140 + v * 260 + rnd(0, 40)), l: 1, h: e * 18 });
    }
    glow(c, true);
    for (const p of S.p) { p.vy += 320 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt * 0.55; c.fillStyle = hsl(this.hue + p.h, 100, 55, p.l); c.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }
    glow(c, false); S.p = S.p.filter((p) => p.l > 0 && p.y < VH + 5).slice(-1800);
  };
  P._swarm = function (dt) {
    const c = this.cx, S = st(this, 'swarm', () => ({ p: Array.from({ length: 320 }, () => ({ x: rnd(0, VW), y: rnd(0, VH), vx: 0, vy: 0 })), ax: VW / 2, ay: VH / 2 }));
    this._fade(0.3);
    if (this.hitK && this.kick > 0.7) { S.ax = rnd(80, VW - 80); S.ay = rnd(50, VH - 50); }
    const tx = S.ax + Math.sin(this.t * 1.3) * 60, ty = S.ay + Math.cos(this.t * 1.7) * 40, pull = 40 + this.level * 120, spin = 1 + this.mid * 3;
    glow(c, true);
    for (const p of S.p) {
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) + 10;
      p.vx += (dx / d * pull - dy / d * pull * spin * 0.5) * dt; p.vy += (dy / d * pull + dx / d * pull * spin * 0.5) * dt;
      p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt;
      const sp = Math.hypot(p.vx, p.vy); c.fillStyle = hsl(this.hue + sp * 0.8, 100, 50 + Math.min(40, sp * 0.2), 0.8); c.fillRect(p.x, p.y, 2, 2);
    }
    glow(c, false);
  };
  P._galaxy = function (dt) {
    const c = this.cx, S = st(this, 'galaxy', () => ({ s: Array.from({ length: 700 }, (_, i) => ({ r: Math.pow(Math.random(), 0.7) * 1.0, a: (i % 3) * TAU / 3 + rnd(-0.35, 0.35), h: rnd(0, 60) })), rot: 0 }));
    c.fillStyle = 'rgba(0,0,6,0.45)'; c.fillRect(0, 0, VW, VH);
    S.rot += dt * (0.15 + this.level * 0.5);
    const cx = VW / 2, cy = VH / 2, R = VH * 0.75; glow(c, true);
    for (const s of S.s) {
      const a = s.a + s.r * 4.2 + S.rot / (0.3 + s.r), v = band(this, s.r), rr = s.r * R * (1 + this.kick * 0.05);
      c.fillStyle = hsl(this.hue + s.h + s.r * 120, 90, 45 + v * 40, 0.5 + v * 0.5);
      const z = 1 + v * 1.5; c.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.42, z, z);
    }
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, 30 + this.bass * 40 + this.kick * 20); g.addColorStop(0, 'rgba(255,240,200,0.9)'); g.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = g; c.fillRect(0, 0, VW, VH); glow(c, false);
  };
  P._sparklers = function (dt) {
    const c = this.cx, S = st(this, 'sparklers', () => ({ p: [] })); this._fade(0.22);
    glow(c, true);
    for (let k = 0; k < 3; k++) {
      const f = 0.6 + k * 0.35 + this.tone * 0.4, x = VW / 2 + Math.sin(this.t * f + k * 2) * VW * 0.36, y = VH / 2 + Math.sin(this.t * f * 1.37 + k) * VH * 0.34;
      const n = 3 + Math.floor(band(this, k / 2) * 8) + (this.onBeat ? 25 : 0);
      for (let i = 0; i < n; i++) { const a = rnd(0, TAU), sp = rnd(20, 140); S.p.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: rnd(0.3, 0.8), h: k * 120 }); }
      c.fillStyle = hsl(this.hue + k * 120, 100, 85); c.beginPath(); c.arc(x, y, 3 + this.kick * 3, 0, TAU); c.fill();
    }
    for (const p of S.p) { p.vy += 90 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt; c.strokeStyle = hsl(this.hue + p.h + 30, 100, 65, p.l); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); c.stroke(); }
    glow(c, false); S.p = S.p.filter((p) => p.l > 0).slice(-1500);
  };
  P._confetti = function (dt) {
    const c = this.cx, S = st(this, 'confetti', () => ({ p: [] }));
    c.fillStyle = 'rgba(8,6,20,0.6)'; c.fillRect(0, 0, VW, VH);
    if (this.hitS || this.hitK) { const x = rnd(VW * 0.15, VW * 0.85); for (let i = 0; i < 40 + this.level * 40; i++) { const a = rnd(-Math.PI * 0.9, -Math.PI * 0.1), sp = rnd(80, 260); S.p.push({ x, y: VH * 0.9, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: rnd(0, TAU), vr: rnd(-9, 9), h: rnd(0, 360), w: rnd(3, 6) }); } }
    for (const p of S.p) {
      p.vy += 160 * dt; p.vx *= 0.99; p.vy = Math.min(p.vy, 70); p.x += (p.vx + Math.sin(p.r) * 25) * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = hsl(p.h, 95, 55 + Math.cos(p.r * 2) * 20); c.fillRect(-p.w / 2, -2, p.w, 4 * Math.abs(Math.cos(p.r))); c.restore();
    }
    S.p = S.p.filter((p) => p.y < VH + 10).slice(-700);
  };
  P._fireflies = function (dt) {
    const c = this.cx, S = st(this, 'fireflies', () => ({ p: Array.from({ length: 90 }, () => ({ x: rnd(0, VW), y: rnd(0, VH), ph: rnd(0, TAU), s: rnd(0.5, 1.5) })) }));
    c.fillStyle = 'rgba(2,8,6,0.35)'; c.fillRect(0, 0, VW, VH); glow(c, true);
    for (const p of S.p) {
      p.x += n2(p.x * 0.01, p.y * 0.01, this.t * 0.3) * 40 * dt * p.s * (1 + this.level); p.y += n2(p.y * 0.01 + 5, p.x * 0.01, this.t * 0.3) * 40 * dt * p.s * (1 + this.level);
      p.x = (p.x + VW) % VW; p.y = (p.y + VH) % VH;
      const b = clamp(0.25 + 0.5 * Math.sin(this.t * 3 * p.s + p.ph) + this.vocal * 0.6 + (this.hitH ? 0.5 : 0), 0, 1), r = 2 + b * 9;
      const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, hsl(70 + this.tone * 60, 100, 70, b)); g.addColorStop(1, hsl(90, 100, 40, 0));
      c.fillStyle = g; c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }
    glow(c, false);
  };
  P._shockwave = function (dt) {
    const c = this.cx, S = st(this, 'shock', () => ({ p: [], w: [] })); this._fade(0.2);
    if (this.hitK || this.gridBeat) { const h = this.hue + rnd(0, 90); S.w.push({ r: 5, h }); for (let i = 0; i < 90 + this.kick * 90; i++) { const a = rnd(0, TAU), sp = rnd(60, 260) * (0.5 + this.kick); S.p.push({ x: VW / 2, y: VH / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, l: 1, h }); } }
    glow(c, true);
    for (const p of S.p) { p.vx *= 0.95; p.vy *= 0.95; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt * 0.8; c.fillStyle = hsl(p.h, 100, 60, p.l); c.fillRect(p.x - 1, p.y - 1, 2.5, 2.5); }
    for (const w of S.w) { w.r += dt * 320; c.strokeStyle = hsl(w.h, 100, 70, clamp(1 - w.r / 300, 0, 1)); c.lineWidth = 3; c.beginPath(); c.ellipse(VW / 2, VH / 2, w.r, w.r * 0.7, 0, 0, TAU); c.stroke(); }
    glow(c, false); S.p = S.p.filter((p) => p.l > 0).slice(-1500); S.w = S.w.filter((w) => w.r < 300);
  };
  P._flowfield = function (dt) {
    const c = this.cx, S = st(this, 'flow', () => ({ p: Array.from({ length: 500 }, () => ({ x: rnd(0, VW), y: rnd(0, VH) })) }));
    this._fade(0.07); c.lineWidth = 1.2;
    const sp = 30 + this.level * 140 + this.kick * 80;
    for (const p of S.p) {
      const a = n2(p.x * 0.008, p.y * 0.008, this.t * 0.25) * TAU * 1.5, x0 = p.x, y0 = p.y;
      p.x += Math.cos(a) * sp * dt; p.y += Math.sin(a) * sp * dt;
      if (p.x < 0 || p.x > VW || p.y < 0 || p.y > VH || Math.random() < 0.004) { p.x = rnd(0, VW); p.y = rnd(0, VH); continue; }
      c.strokeStyle = hsl(this.hue + p.x / VW * 140, 100, 45 + band(this, p.x / VW) * 40, 0.8); c.beginPath(); c.moveTo(x0, y0); c.lineTo(p.x, p.y); c.stroke();
    }
  };
  P._snowglobe = function (dt) {
    const c = this.cx, S = st(this, 'globe', () => ({ p: Array.from({ length: 300 }, () => ({ a: rnd(0, TAU), r: rnd(0, 1), y: rnd(-1, 1), vy: 0, s: rnd(1, 3) })) }));
    const cx = VW / 2, cy = VH * 0.46, R = VH * 0.42;
    c.fillStyle = '#05081a'; c.fillRect(0, 0, VW, VH);
    const g = c.createRadialGradient(cx - R * 0.3, cy - R * 0.4, 5, cx, cy, R); g.addColorStop(0, hsl(this.hue, 60, 30)); g.addColorStop(1, hsl(this.hue + 40, 60, 10));
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
    const shake = this.kick * 2.5 + this.snare;
    for (const p of S.p) {
      p.a += dt * (0.4 + this.mid * 2 + shake) / (0.3 + p.r); p.vy += (shake * rnd(-2, 1.2) + 0.15) * dt; p.vy *= 0.97; p.y = clamp(p.y + p.vy * dt, -1, 0.9);
      const x = cx + Math.cos(p.a) * p.r * R * 0.85 * Math.sqrt(1 - p.y * p.y * 0.6), y = cy + p.y * R * 0.85 + Math.sin(p.a) * p.r * 10;
      c.fillStyle = `rgba(255,255,255,${0.5 + Math.sin(p.a) * 0.4})`; c.fillRect(x, y, p.s, p.s);
    }
    c.strokeStyle = 'rgba(200,230,255,0.5)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.15)'; c.beginPath(); c.ellipse(cx - R * 0.4, cy - R * 0.5, R * 0.25, R * 0.12, -0.6, 0, TAU); c.fill();
    const bg = c.createLinearGradient(0, cy + R * 0.85, 0, VH); bg.addColorStop(0, '#6b3e1f'); bg.addColorStop(1, '#2a160a');
    c.fillStyle = bg; c.beginPath(); c.moveTo(cx - R * 0.8, cy + R * 0.82); c.lineTo(cx + R * 0.8, cy + R * 0.82); c.lineTo(cx + R, VH - 4); c.lineTo(cx - R, VH - 4); c.closePath(); c.fill();
  };
  P._embers = function (dt) {
    const c = this.cx, S = st(this, 'embers', () => ({ p: [] }));
    c.fillStyle = 'rgba(6,2,0,0.3)'; c.fillRect(0, 0, VW, VH);
    const n = 2 + this.bass * 10 + (this.hitK ? 25 : 0);
    for (let i = 0; i < n; i++) S.p.push({ x: rnd(0, VW), y: VH + 2, vy: -rnd(30, 90) * (1 + this.level), l: 1, s: rnd(1, 3), w: rnd(0, TAU) });
    glow(c, true);
    for (const p of S.p) { p.y += p.vy * dt; p.x += Math.sin(this.t * 2 + p.w) * 0.6; p.l -= dt * 0.35; const h = 10 + p.l * 40; c.fillStyle = hsl(h, 100, 30 + p.l * 40, p.l); c.fillRect(p.x, p.y, p.s, p.s); }
    const g = c.createLinearGradient(0, VH, 0, VH * 0.6); g.addColorStop(0, `rgba(255,90,10,${0.3 + this.bass * 0.5})`); g.addColorStop(1, 'rgba(255,60,0,0)');
    c.fillStyle = g; c.fillRect(0, VH * 0.6, VW, VH * 0.4);
    glow(c, false); S.p = S.p.filter((p) => p.l > 0).slice(-1200);
  };
  P._comets = function (dt) {
    const c = this.cx, S = st(this, 'comets', () => ({ p: [] }));
    c.fillStyle = 'rgba(0,0,8,0.25)'; c.fillRect(0, 0, VW, VH);
    const spawn = (h, sp) => { const side = Math.random() < 0.5, y = rnd(20, VH - 20); S.p.push({ x: side ? -10 : VW + 10, y, vx: (side ? 1 : -1) * sp, vy: rnd(-40, 40), h, tr: [] }); };
    if (this.hitK) spawn(0, 380); if (this.hitS) spawn(200, 460); if (this.hitH) spawn(60, 560);
    glow(c, true);
    for (const p of S.p) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.tr.push([p.x, p.y]); if (p.tr.length > 18) p.tr.shift();
      p.tr.forEach(([x, y], i) => { const a = i / p.tr.length; c.fillStyle = hsl(this.hue + p.h, 100, 60, a * 0.8); c.beginPath(); c.arc(x, y, 1 + a * 5, 0, TAU); c.fill(); });
    }
    glow(c, false); S.p = S.p.filter((p) => p.x > -40 && p.x < VW + 40).slice(-60);
  };
  P._atom = function (dt) {
    const c = this.cx, S = st(this, 'atom', () => ({ a: Array.from({ length: 6 }, (_, i) => i * 1.3) }));
    this._fade(0.2);
    const cx = VW / 2, cy = VH / 2; glow(c, true);
    for (let k = 0; k < 6; k++) {
      const v = band(this, k / 5), rx = 70 + k * 16 + v * 30, ry = 20 + v * 25, rot = k * Math.PI / 6 + this.t * 0.1;
      S.a[k] += dt * (1.5 + v * 6);
      c.strokeStyle = hsl(this.hue + k * 50, 100, 50, 0.25); c.lineWidth = 1; c.beginPath(); c.ellipse(cx, cy, rx, ry, rot, 0, TAU); c.stroke();
      const ex = Math.cos(S.a[k]) * rx, ey = Math.sin(S.a[k]) * ry, x = cx + ex * Math.cos(rot) - ey * Math.sin(rot), y = cy + ex * Math.sin(rot) + ey * Math.cos(rot);
      c.fillStyle = hsl(this.hue + k * 50, 100, 70); c.beginPath(); c.arc(x, y, 3 + v * 4, 0, TAU); c.fill();
    }
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + this.t * 2, r = 6 + this.kick * 6; c.fillStyle = hsl(i % 2 ? 0 : 210, 90, 60); c.beginPath(); c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 6 + this.bass * 4, 0, TAU); c.fill(); }
    glow(c, false);
  };

  /* ================= coming at you ================= */
  const F = VH * 0.9; // focal length for the 3D looks
  P._asteroids = function (dt) {
    const c = this.cx, S = st(this, 'rocks', () => ({ r: [] }));
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, 0, VW, VH);
    while (S.r.length < 26) S.r.push({ x: rnd(-3, 3), y: rnd(-2, 2), z: rnd(6, 24), a: rnd(0, TAU), va: rnd(-2, 2), pts: Array.from({ length: 9 }, () => rnd(0.6, 1.1)), f: 0 });
    const sp = 3 + this.level * 9 + this.kick * 8;
    S.r.sort((a, b) => b.z - a.z);
    for (const r of S.r) {
      r.z -= sp * dt; r.a += r.va * dt; if (this.onBeat && Math.random() < 0.15) r.f = 1; r.f *= 0.9;
      if (r.z < 0.4) { r.z = 24; r.x = rnd(-3, 3); r.y = rnd(-2, 2); continue; }
      const k = F / r.z, x = VW / 2 + r.x * k, y = VH / 2 + r.y * k, R = 0.5 * k, fog = clamp(1.2 - r.z / 24, 0, 1);
      c.beginPath(); r.pts.forEach((p, i) => { const a = r.a + i / 9 * TAU; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * R * p, y + Math.sin(a) * R * p); }); c.closePath();
      c.fillStyle = `rgba(${40 + r.f * 200},${40 + r.f * 120},${50},${fog})`; c.fill(); c.strokeStyle = hsl(this.hue, 100, 60 + r.f * 30, fog); c.lineWidth = 1.5; c.stroke();
    }
  };
  P._neonroad = function (dt) {
    const c = this.cx, S = st(this, 'road', () => ({ z: 0 })), hz = VH * 0.5;
    S.z = (S.z + dt * (1 + this.level * 3 + this.kick * 2)) % 1;
    const sky = c.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#0a0220'); sky.addColorStop(1, hsl(this.hue + 300, 80, 25));
    c.fillStyle = sky; c.fillRect(0, 0, VW, hz);
    const sr = 50 + this.bass * 25, sg = c.createLinearGradient(0, hz - sr, 0, hz); sg.addColorStop(0, '#ffd23f'); sg.addColorStop(1, '#ff2d8f');
    c.save(); c.beginPath(); c.arc(VW / 2, hz, sr, Math.PI, 0); c.clip(); c.fillStyle = sg; c.fillRect(VW / 2 - sr, hz - sr, sr * 2, sr);
    c.fillStyle = '#0a0220'; for (let i = 0; i < 6; i++) { const y = hz - i * sr / 6 - 3; c.fillRect(VW / 2 - sr, y, sr * 2, 1 + i * 0.6); } c.restore();
    c.fillStyle = '#12052a'; c.beginPath(); c.moveTo(0, hz); // mountains = spectrum
    for (let i = 0; i <= 40; i++) { const f = Math.abs(i - 20) / 20, x = i / 40 * VW; c.lineTo(x, hz - band(this, 1 - f) * 60 * (0.4 + f)); } c.lineTo(VW, hz); c.fill();
    c.fillStyle = '#05010f'; c.fillRect(0, hz, VW, VH - hz);
    c.strokeStyle = hsl(this.hue + 300, 100, 60); c.lineWidth = 1.2;
    for (let i = -14; i <= 14; i++) { c.beginPath(); c.moveTo(VW / 2 + i * 6, hz); c.lineTo(VW / 2 + i * 70, VH); c.stroke(); }
    for (let j = 0; j < 14; j++) { const z = (j + 1 - S.z), y = hz + (VH - hz) * 1.6 / (z + 0.6); if (y > VH) continue; c.globalAlpha = clamp(1 - z / 14, 0.15, 1); c.beginPath(); c.moveTo(0, y); c.lineTo(VW, y); c.stroke(); }
    c.globalAlpha = 1;
  };
  P._cubefield = function (dt) {
    const c = this.cx, S = st(this, 'cubes', () => ({ q: Array.from({ length: 34 }, () => ({ x: rnd(-4, 4), y: rnd(-2.5, 2.5), z: rnd(2, 20), a: rnd(0, TAU), b: rnd(0, TAU), h: rnd(0, 120) })) }));
    this._fade(0.45);
    const sp = 3 + this.level * 8 + this.kick * 7, V = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const q of S.q) {
      q.z -= sp * dt; q.a += dt * (0.5 + this.mid * 2); q.b += dt * 0.7; if (q.z < 0.6) { q.z = 20; q.x = rnd(-4, 4); q.y = rnd(-2.5, 2.5); }
      const s = 0.35 * (1 + band(this, q.h / 120) * 0.6), ca = Math.cos(q.a), sa = Math.sin(q.a), cb = Math.cos(q.b), sb = Math.sin(q.b);
      const P2 = V.map(([x, y, z]) => { let X = x * ca - z * sa, Z = x * sa + z * ca, Y = y * cb - Z * sb; Z = y * sb + Z * cb; const zz = q.z + Z * s, k = F / Math.max(0.1, zz); return [VW / 2 + (q.x + X * s) * k, VH / 2 + (q.y + Y * s) * k]; });
      c.strokeStyle = hsl(this.hue + q.h, 100, 60, clamp(1.3 - q.z / 20, 0, 1)); c.lineWidth = clamp(3 / q.z * 2, 0.5, 3); c.beginPath();
      for (const [a, b] of E) { c.moveTo(P2[a][0], P2[a][1]); c.lineTo(P2[b][0], P2[b][1]); } c.stroke();
    }
  };
  P._hoops = function (dt) {
    const c = this.cx, S = st(this, 'hoops', () => ({ z: 0 }));
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, 0, VW, VH);
    S.z += dt * (2 + this.level * 6 + this.kick * 5);
    for (let i = 14; i >= 0; i--) {
      const zz = i + 1 - (S.z % 1), id = Math.floor(S.z) + i, k = F / (zz * 1.2), px = Math.sin(id * 0.5) * 1.2 * k * 0.3, py = Math.cos(id * 0.37) * k * 0.15;
      const v = this.spec[(id * 7) % 48];
      c.strokeStyle = hsl(this.hue + id * 25, 100, 50 + v * 30, clamp(1.4 - zz / 15, 0, 1)); c.lineWidth = Math.max(1, k * 0.06 * (0.5 + v));
      c.beginPath(); c.arc(VW / 2 + px, VH / 2 + py, k * 0.8, 0, TAU); c.stroke();
    }
  };
  P._pstorm = function (dt) {
    const c = this.cx, S = st(this, 'storm', () => ({ p: [] }));
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 0, VW, VH);
    for (let b = 0; b < 8; b++) { const v = band(this, b / 7); for (let i = 0; i < 1 + v * 7 + (this.hitK ? 4 : 0); i++) S.p.push({ x: rnd(-4, 4), y: rnd(-2.5, 2.5), z: 20, h: b * 40 }); }
    const sp = 6 + this.level * 14 + this.kick * 10; glow(c, true);
    for (const p of S.p) {
      const z0 = p.z; p.z -= sp * dt; if (p.z < 0.3) continue;
      const k0 = F / z0, k1 = F / p.z, x0 = VW / 2 + p.x * k0, y0 = VH / 2 + p.y * k0, x1 = VW / 2 + p.x * k1, y1 = VH / 2 + p.y * k1;
      c.strokeStyle = hsl(this.hue + p.h, 100, 60, clamp(1.2 - p.z / 20, 0, 1)); c.lineWidth = clamp(4 / p.z, 0.5, 5); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    }
    glow(c, false); S.p = S.p.filter((p) => p.z >= 0.3).slice(-1500);
  };
  P._spectunnel = function () {
    const c = this.cx, S = st(this, 'stun', () => ({ h: [], n: 0 }));
    if (++S.n % 2 === 0) { S.h.unshift(Float32Array.from(this.spec)); if (S.h.length > 30) S.h.pop(); }
    c.fillStyle = '#000'; c.fillRect(0, 0, VW, VH);
    for (let j = S.h.length - 1; j >= 0; j--) {
      const z = 1 + j * 0.6 - (S.n % 2) * 0.3, k = F / z, R = 0.9 * k, sp = S.h[j], a0 = this.t * 0.3 + j * 0.05;
      c.strokeStyle = hsl(this.hue + j * 8, 100, 60, clamp(1.2 - j / 30, 0, 1)); c.lineWidth = Math.max(1, k * 0.02); c.beginPath();
      for (let i = 0; i < 32; i++) { const a = a0 + i / 32 * TAU, v = sp[Math.floor(Math.abs(i - 16) * 2.8)], r2 = R * (1 - v * 0.45); c.moveTo(VW / 2 + Math.cos(a) * R, VH / 2 + Math.sin(a) * R); c.lineTo(VW / 2 + Math.cos(a) * r2, VH / 2 + Math.sin(a) * r2); }
      c.stroke();
    }
  };
  P._flyover = function (dt) {
    const c = this.cx, S = st(this, 'fly', () => ({ h: [], acc: 0 }));
    S.acc += dt * (8 + this.level * 12); while (S.acc > 1) { S.acc -= 1; S.h.unshift(Float32Array.from(this.spec)); if (S.h.length > 26) S.h.pop(); }
    c.fillStyle = '#02010a'; c.fillRect(0, 0, VW, VH);
    const cols = 33, pt = (i, j) => { const z = 1.2 + j - S.acc, x = (i - 16) * 0.5, v = S.h[j] ? S.h[j][Math.floor(Math.abs(i - 16) * 3)] : 0, y = 1.1 - v * 2.4, k = F / z; return [VW / 2 + x * k, VH * 0.3 + y * k * 0.62, v]; };
    for (let j = S.h.length - 1; j >= 0; j--) {
      c.lineWidth = 1; c.beginPath();
      for (let i = 0; i < cols; i++) { const [x, y] = pt(i, j); i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.strokeStyle = hsl(this.hue + j * 6, 100, 55, clamp(1.2 - j / 26, 0, 1)); c.stroke();
      if (j < S.h.length - 1) { c.beginPath(); for (let i = 0; i < cols; i += 2) { const [x, y] = pt(i, j), [x2, y2] = pt(i, j + 1); c.moveTo(x, y); c.lineTo(x2, y2); } c.strokeStyle = hsl(this.hue + 180, 100, 50, clamp(0.7 - j / 26, 0, 1)); c.stroke(); }
    }
  };
  P._lasers = function (dt) {
    const c = this.cx, S = st(this, 'lasers', () => ({ a: 0, d: 1, f: 0 }));
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, VW, VH);
    if (this.hitS) S.d = -S.d; if (this.onBeat) S.f = 1; S.f *= 0.88;
    S.a += dt * S.d * (0.3 + this.mid * 1.5);
    const n = 12, R = VW; glow(c, true);
    for (let i = 0; i < n; i++) {
      const a = S.a + i / n * TAU, v = band(this, i / (n - 1)), w = 0.012 + v * 0.03;
      c.fillStyle = hsl(this.hue + i * 30, 100, 55, 0.25 + v * 0.5 + S.f * 0.3);
      c.beginPath(); c.moveTo(VW / 2, VH / 2); c.lineTo(VW / 2 + Math.cos(a - w) * R, VH / 2 + Math.sin(a - w) * R); c.lineTo(VW / 2 + Math.cos(a + w) * R, VH / 2 + Math.sin(a + w) * R); c.fill();
    }
    const g = c.createRadialGradient(VW / 2, VH / 2, 0, VW / 2, VH / 2, 40 + S.f * 40); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    glow(c, false);
  };

  /* ================= classic meters ================= */
  P._dotmatrix = function () {
    const c = this.cx, S = st(this, 'dots', () => ({ pk: new Float32Array(32) })); c.fillStyle = '#050805'; c.fillRect(0, 0, VW, VH);
    const cols = 32, rows = 16, gx = VW / cols, gy = (VH - 10) / rows;
    for (let i = 0; i < cols; i++) {
      const v = this.spec[Math.floor(i * 1.8)], lit = Math.round(v * rows); S.pk[i] = Math.max(lit, S.pk[i] - 0.25);
      for (let j = 0; j < rows; j++) {
        const on = j < lit || j === Math.floor(S.pk[i]), col = j > 12 ? [255, 60, 40] : j > 9 ? [255, 210, 40] : [60, 255, 90];
        c.fillStyle = on ? `rgb(${col})` : `rgba(${col},0.08)`; c.beginPath(); c.arc((i + 0.5) * gx, VH - 5 - (j + 0.5) * gy, Math.min(gx, gy) * 0.36, 0, TAU); c.fill();
      }
    }
  };
  P._vu = function () {
    const c = this.cx, S = st(this, 'vu', () => ({ n: [0, 0], pk: [0, 0] })), lr = this.lr;
    c.fillStyle = '#1a140c'; c.fillRect(0, 0, VW, VH);
    const lv = lr && lr.ok ? [lr.levL, lr.levR] : [this.level, this.level];
    for (let k = 0; k < 2; k++) {
      const v = clamp(lv[k] * 1.25, 0, 1); S.n[k] += (v - S.n[k]) * 0.25; S.pk[k] = v > 0.9 ? 1 : S.pk[k] * 0.95;
      const x0 = 18 + k * (VW / 2), w = VW / 2 - 36, cx = x0 + w / 2, cy = VH * 0.88, R = w * 0.62;
      const g = c.createLinearGradient(0, 30, 0, VH - 20); g.addColorStop(0, '#f6e7b8'); g.addColorStop(1, '#d9c38a');
      c.fillStyle = g; c.beginPath(); c.roundRect(x0, 24, w, VH - 44, 8); c.fill(); c.strokeStyle = '#3b2a12'; c.lineWidth = 3; c.stroke();
      c.lineWidth = 2;
      for (let t = 0; t <= 10; t++) { const a = Math.PI * (1.2 + t / 10 * 0.6); c.strokeStyle = t > 7 ? '#c0281c' : '#2a1d0a'; c.beginPath(); c.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.lineTo(cx + Math.cos(a) * (R - (t % 5 ? 8 : 16)), cy + Math.sin(a) * (R - (t % 5 ? 8 : 16))); c.stroke(); }
      c.fillStyle = '#2a1d0a'; c.font = 'bold 22px Tahoma, sans-serif'; c.textAlign = 'center'; c.fillText(k ? 'R' : 'L', cx, cy - R * 0.35); c.font = '13px Tahoma, sans-serif'; c.fillText('VU', cx, cy - R * 0.2);
      const a = Math.PI * (1.2 + S.n[k] * 0.6); c.strokeStyle = '#111'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (R + 4), cy + Math.sin(a) * (R + 4)); c.stroke();
      c.fillStyle = S.pk[k] > 0.5 ? '#ff3020' : '#5a1810'; c.beginPath(); c.arc(x0 + w - 22, 46, 7, 0, TAU); c.fill();
    }
  };
  P._vectorscope = function () {
    const c = this.cx, lr = this.lr; this._feedback(1, 0, 0.8);
    c.strokeStyle = 'rgba(80,255,140,0.2)'; c.lineWidth = 1; c.beginPath(); c.moveTo(VW / 2, 10); c.lineTo(VW / 2, VH - 10); c.moveTo(VW / 2 - VH / 2, VH / 2); c.lineTo(VW / 2 + VH / 2, VH / 2); c.stroke();
    c.fillStyle = 'rgba(80,255,140,0.6)'; c.font = '12px Tahoma, sans-serif'; c.textAlign = 'center'; c.fillText('L', VW / 2 - VH * 0.32, 22); c.fillText('R', VW / 2 + VH * 0.32, 22);
    const R = VH * 0.42, A = lr && lr.ok ? lr.wL : this.wave, B = lr && lr.ok ? lr.wR : this.wave, off = lr && lr.ok ? 0 : 7;
    c.strokeStyle = hsl(130 + this.hue * 0.2, 100, 60); c.lineWidth = 1.4; c.beginPath();
    for (let i = 0; i < 256; i++) { const l = A[i], r = B[(i + off) % 256], x = VW / 2 + (r - l) * R * 0.71, y = VH / 2 - (l + r) * R * 0.71; i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
  };
  P._barcity = function () {
    const c = this.cx, S = st(this, 'city', () => ({ h: [], n: 0 }));
    if (++S.n % 4 === 0) { S.h.unshift(Float32Array.from(this.spec)); if (S.h.length > 10) S.h.pop(); }
    c.fillStyle = '#04030c'; c.fillRect(0, 0, VW, VH);
    const W = 20, D = 10, ox = VW / 2, oy = VH * 0.32;
    for (let j = S.h.length - 1; j >= 0; j--) for (let i = 13; i >= 0; i--) {
      const v = S.h[j][i * 4], h = 6 + v * 110, x = ox + (i - j) * W * 0.9, y = oy + (i + j) * D, l = 35 + v * 30 - j * 2, hue = this.hue + i * 14;
      c.fillStyle = hsl(hue, 90, l); c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + W * 0.9, y - h + D); c.lineTo(x, y - h + 2 * D); c.lineTo(x - W * 0.9, y - h + D); c.closePath(); c.fill();
      c.fillStyle = hsl(hue, 90, l - 15); c.beginPath(); c.moveTo(x - W * 0.9, y - h + D); c.lineTo(x, y - h + 2 * D); c.lineTo(x, y + 2 * D); c.lineTo(x - W * 0.9, y + D); c.closePath(); c.fill();
      c.fillStyle = hsl(hue, 90, l - 25); c.beginPath(); c.moveTo(x + W * 0.9, y - h + D); c.lineTo(x, y - h + 2 * D); c.lineTo(x, y + 2 * D); c.lineTo(x + W * 0.9, y + D); c.closePath(); c.fill();
    }
  };

  /* ================= liquid ================= */
  const pixels = (self, key, w, h) => st(self, key, () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); return { cv, x, img: x.createImageData(w, h), a: new Float32Array(w * h), b: new Float32Array(w * h) }; });
  P._pond = function () {
    const W = 128, H = 72, S = pixels(this, 'pond', W, H), drop = (x, y, s) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const xx = x + i, yy = y + j; if (xx > 0 && yy > 0 && xx < W - 1 && yy < H - 1) S.a[yy * W + xx] += s; } };
    if (this.hitK) drop(Math.floor(rnd(10, W - 10)), Math.floor(rnd(8, H - 8)), 9 * this.kick);
    if (this.hitS) drop(Math.floor(rnd(10, W - 10)), Math.floor(rnd(8, H - 8)), 5);
    if (this.hitH) drop(Math.floor(rnd(4, W - 4)), Math.floor(rnd(4, H - 4)), 2);
    if (this.vocal > 0.4) drop(Math.floor(W / 2 + Math.sin(this.t) * 40), Math.floor(H / 2 + Math.cos(this.t * 1.3) * 20), this.vocal * 1.2);
    for (let k = 0; k < 2; k++) { // two simulation steps per frame
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; S.b[i] = ((S.a[i - 1] + S.a[i + 1] + S.a[i - W] + S.a[i + W]) / 2 - S.b[i]) * 0.985; }
      const t = S.a; S.a = S.b; S.b = t;
    }
    const d = S.img.data, h0 = this.hue;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, sx = S.a[i + 1] - S.a[i - 1], sy = S.a[i + W] - S.a[i - W], l = clamp(0.25 + sx * 0.2 + sy * 0.25, 0, 1), o = i * 4;
      const hh = (h0 + 190 + sy * 20) * Math.PI / 180;
      d[o] = clamp(l * 120 + Math.cos(hh) * 40 + 20, 0, 255); d[o + 1] = clamp(l * 170 + Math.cos(hh - 2.1) * 40 + 30, 0, 255); d[o + 2] = clamp(l * 230 + Math.cos(hh + 2.1) * 30 + 60, 0, 255); d[o + 3] = 255;
    }
    S.x.putImageData(S.img, 0, 0); this.cx.imageSmoothingEnabled = true; this.cx.drawImage(S.cv, 1, 1, W - 2, H - 2, 0, 0, VW, VH);
  };
  P._smoke = function () {
    this.bx.globalCompositeOperation = 'copy'; this.bx.filter = 'blur(1.2px)'; this.bx.drawImage(this.cv, 0, 0); this.bx.filter = 'none'; this.bx.globalCompositeOperation = 'source-over';
    const c = this.cx; c.fillStyle = '#000'; c.fillRect(0, 0, VW, VH);
    c.globalAlpha = 0.975; c.drawImage(this.bk, Math.sin(this.t * 0.7) * 1.5 - 2, -2.2 - this.level * 2, VW + 4, VH + 2); c.globalAlpha = 1;
    for (let b = 0; b < 12; b++) {
      const v = band(this, b / 11); if (v < 0.25) continue;
      const x = (b + 0.5) / 12 * VW + Math.sin(this.t + b) * 10, y = VH - 8, r = 8 + v * 22 + (this.hitK && b < 3 ? 20 : 0);
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hsl(this.hue + b * 25, 70, 60, 0.5 * v)); g.addColorStop(1, hsl(this.hue + b * 25, 70, 40, 0));
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  P._oilslick = function () {
    const W = 128, H = 72, S = pixels(this, 'oil', W, H), d = S.img.data, t = this.t * (0.3 + this.level * 0.8), warp = 1 + this.mid * 2.5;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / W * 4, v = y / H * 2.4, w = n2(u * warp, v * warp, t), r = Math.hypot(x - W / 2, (y - H / 2) * 1.6) / W;
      const th = (w * 3 + r * 6 * (1 + this.kick * 0.3) - t * 0.5) * TAU, o = (y * W + x) * 4, dark = 0.35 + 0.65 * Math.abs(Math.sin(w * 4 + t));
      d[o] = (128 + 127 * Math.sin(th)) * dark; d[o + 1] = (128 + 127 * Math.sin(th + 2.2)) * dark; d[o + 2] = (128 + 127 * Math.sin(th + 4.3)) * dark * 1.1; d[o + 3] = 255;
    }
    S.x.putImageData(S.img, 0, 0); this.cx.imageSmoothingEnabled = true; this.cx.drawImage(S.cv, 0, 0, VW, VH);
  };

  /* ================= geometric ================= */
  P._polymorph = function () {
    const c = this.cx; this._fade(0.22);
    c.save(); c.translate(VW / 2, VH / 2);
    for (let L = 0; L < 9; L++) {
      const sides = 3 + ((Math.round(this.tone * 5) + L) % 6), v = band(this, L / 8), r = 14 + L * 15 + v * 22 + this.kick * 6, rot = this.t * (L % 2 ? 0.4 : -0.3) * (1 + L * 0.1);
      c.strokeStyle = hsl(this.hue + L * 30, 100, 55 + v * 25); c.lineWidth = 1.5 + v * 2; c.beginPath();
      for (let s = 0; s <= sides; s++) { const a = rot + s / sides * TAU; c[s ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      c.stroke();
    }
    c.restore();
  };
  P._spirograph = function (dt) {
    const c = this.cx, S = st(this, 'spiro', () => ({ th: 0, R: 90, r: 37, d: 50 })); this._fade(0.025);
    S.R += (70 + this.bass * 40 - S.R) * 0.02; S.r += (20 + this.mid * 50 - S.r) * 0.02; S.d += (30 + this.treble * 60 + this.vocal * 20 - S.d) * 0.02;
    c.lineWidth = 1.4 + this.kick; c.beginPath();
    for (let i = 0; i < 60; i++) {
      S.th += 0.02 * (1 + this.level * 2);
      const k = S.R - S.r, x = VW / 2 + k * Math.cos(S.th) + S.d * Math.cos(k / S.r * S.th), y = VH / 2 + k * Math.sin(S.th) - S.d * Math.sin(k / S.r * S.th);
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.strokeStyle = hsl(this.hue + S.th * 3, 100, 60); c.stroke();
  };
  P._mandala = function () {
    const c = this.cx; this._feedback(0.99, 0.004, 0.8);
    c.save(); c.translate(VW / 2, VH / 2);
    for (let s = 0; s < 12; s++) {
      c.save(); c.rotate(s / 12 * TAU); if (s % 2) c.scale(1, -1);
      for (let L = 0; L < 5; L++) {
        const v = band(this, L / 4), d = 18 + L * 24, w = 6 + v * 16;
        c.fillStyle = hsl(this.hue + L * 45 + s * 4, 100, 50 + v * 25, 0.7);
        c.beginPath(); c.moveTo(d, 0); c.quadraticCurveTo(d + w, -w * 0.8, d + w * 2, 0); c.quadraticCurveTo(d + w, w * 0.3, d, 0); c.fill();
      }
      c.restore();
    }
    c.fillStyle = hsl(this.hue + 180, 100, 70); c.beginPath(); c.arc(0, 0, 6 + this.kick * 8, 0, TAU); c.fill();
    c.restore();
  };
}

/** Every look, sorted into the menu's categories. */
export const CATEGORIES = [
  { name: 'Classic', keys: ['bars', 'scope', 'spikes', 'mirrorbars', 'halo', 'waterfall', 'ridges', 'lissajous', 'dotmatrix', 'vu', 'vectorscope', 'barcity'] },
  { name: 'At You', keys: ['tunnel', 'hextunnel', 'gridtunnel', 'spiral', 'vortex', 'warp', 'asteroids', 'neonroad', 'cubefield', 'hoops', 'pstorm', 'spectunnel', 'flyover', 'lasers'] },
  { name: 'Particles', keys: ['fireworks', 'rain', 'bubbles', 'starfield', 'fountain', 'swarm', 'galaxy', 'sparklers', 'confetti', 'fireflies', 'shockwave', 'flowfield', 'snowglobe', 'embers', 'comets', 'atom'] },
  { name: 'Liquid', keys: ['melt', 'goo', 'lava', 'ferro', 'ink', 'plasma', 'pond', 'smoke', 'oilslick'] },
  { name: 'Trippy', keys: ['swirl', 'kaleido', 'rings', 'pulsegrid', 'aurora', 'voice', 'polymorph', 'spirograph', 'mandala'] },
];

export const LOOKS3 = [
  { key: 'fountain', name: 'Fountain' }, { key: 'swarm', name: 'Swarm' }, { key: 'galaxy', name: 'Galaxy' }, { key: 'sparklers', name: 'Sparklers' },
  { key: 'confetti', name: 'Confetti' }, { key: 'fireflies', name: 'Fireflies' }, { key: 'shockwave', name: 'Shockwave' }, { key: 'flowfield', name: 'Flow Field' },
  { key: 'snowglobe', name: 'Snow Globe' }, { key: 'embers', name: 'Embers' }, { key: 'comets', name: 'Comets' }, { key: 'atom', name: 'Atom' },
  { key: 'asteroids', name: 'Asteroids' }, { key: 'neonroad', name: 'Neon Road' }, { key: 'cubefield', name: 'Cube Field' }, { key: 'hoops', name: 'Hoops' },
  { key: 'pstorm', name: 'Particle Storm' }, { key: 'spectunnel', name: 'Spectrum Tunnel' }, { key: 'flyover', name: 'Flyover' }, { key: 'lasers', name: 'Laser Show' },
  { key: 'dotmatrix', name: 'LED Matrix' }, { key: 'vu', name: 'VU Meters' }, { key: 'vectorscope', name: 'Vectorscope' }, { key: 'barcity', name: 'Bar City' },
  { key: 'pond', name: 'Ripple Pond' }, { key: 'smoke', name: 'Smoke' }, { key: 'oilslick', name: 'Oil Slick' },
  { key: 'polymorph', name: 'Polygon Morph' }, { key: 'spirograph', name: 'Spirograph' }, { key: 'mandala', name: 'Mandala' },
];
