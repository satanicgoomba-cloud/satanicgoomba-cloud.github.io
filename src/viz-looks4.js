// SPECTRUM, fourth batch: more in the style of the favourites. Three like Warp (streaks rushing past),
// three like Asteroids (things flying at you), three like Neon Road (synthwave drives) and three like Swarm
// (flocks). Same contract as viz-more.js; per-look state in this.S. Big moves land on the song's beat
// (this.gridBeat), the drums and the spectrum add detail.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

export function addLooks4(P, VW, VH, NB) {
  const st = (self, key, init) => self.S[key] || (self.S[key] = init());
  const band = (self, f) => self.spec[clamp(Math.floor(f * (NB - 8)), 0, NB - 1)];
  const glow = (c, on) => { c.globalCompositeOperation = on ? 'lighter' : 'source-over'; };
  const F = VH * 0.9, CX = VW / 2, CY = VH / 2;
  const beatJolt = (self, S, decay = 4) => { if (self.gridBeat) S.j = 1; S.j = (S.j || 0) * Math.exp(-self._dt * decay); return S.j; };

  /* ================= like Warp ================= */
  /** Hyperspace: blue-white streaks; every beat is a jump forward with a flash at the centre. */
  P._hyperspace = function (dt) {
    this._dt = dt;
    const c = this.cx, S = st(this, 'hyper', () => ({ s: Array.from({ length: 320 }, () => ({ a: rnd(0, TAU), r: rnd(0.1, 1), z: rnd(0.05, 1) })) })), j = beatJolt(this, S);
    c.fillStyle = `rgba(0,4,22,${0.45 - j * 0.25})`; c.fillRect(0, 0, VW, VH);
    const sp = 0.25 + this.level * 0.8 + j * 2.6;
    for (const s of S.s) {
      const z0 = s.z; s.z -= dt * sp;
      if (s.z <= 0.02) { s.z = 1; s.a = rnd(0, TAU); s.r = rnd(0.1, 1); continue; }
      const k0 = 0.22 / z0, k1 = 0.22 / s.z, ax = Math.cos(s.a) * s.r * VW, ay = Math.sin(s.a) * s.r * VH;
      c.strokeStyle = hsl(205 + s.r * 30, 90, 65 + (1 - s.z) * 30, 1 - s.z * 0.7); c.lineWidth = 0.8 + (1 - s.z) * 2.2;
      c.beginPath(); c.moveTo(CX + ax * k0, CY + ay * k0); c.lineTo(CX + ax * k1, CY + ay * k1); c.stroke();
    }
    const g = c.createRadialGradient(CX, CY, 0, CX, CY, 30 + j * 90); g.addColorStop(0, `rgba(220,240,255,${0.25 + j * 0.6})`); g.addColorStop(1, 'rgba(120,180,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  };
  /** Prism Warp: the view split into colour slices; each slice is a band of the music and streams faster and
   *  thicker when its band is loud. */
  P._prismwarp = function (dt) {
    this._dt = dt;
    const c = this.cx, S = st(this, 'prism', () => ({ p: [] })), j = beatJolt(this, S, 5);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(0, 0, VW, VH);
    for (let i = 0; i < 12; i++) { const v = band(this, i / 11), n = v * v * 5 + (this.gridBeat ? 3 : 0); for (let k = 0; k < n; k++) S.p.push({ a: (i + Math.random()) / 12 * TAU + this.t * 0.05, z: 1, i, v }); }
    const sp = 0.4 + this.level + j * 1.8; glow(c, true);
    for (const p of S.p) {
      const z0 = p.z; p.z -= dt * sp * (0.7 + p.v); if (p.z <= 0.03) continue;
      const k0 = 0.18 / z0, k1 = 0.18 / p.z, ca = Math.cos(p.a) * VW, sa = Math.sin(p.a) * VH;
      c.strokeStyle = hsl(p.i * 30 + this.hue * 0.3, 100, 55, 0.9); c.lineWidth = 1 + (1 - p.z) * 3 * (0.5 + p.v);
      c.beginPath(); c.moveTo(CX + ca * k0, CY + sa * k0); c.lineTo(CX + ca * k1, CY + sa * k1); c.stroke();
    }
    glow(c, false); S.p = S.p.filter((p) => p.z > 0.03).slice(-1600);
  };
  /** Twist Warp: stars corkscrew as they pass; the twist turns the other way every four beats. */
  P._twistwarp = function (dt) {
    this._dt = dt;
    const c = this.cx, S = st(this, 'twist', () => ({ s: Array.from({ length: 260 }, () => ({ a: rnd(0, TAU), r: rnd(0.1, 1), z: rnd(0.05, 1), h: rnd(0, 120) })), dir: 1, tw: 2 })), j = beatJolt(this, S);
    if (this.gridBeat && this.beatN % 4 === 0) S.dir = -S.dir;
    S.tw += (S.dir * (2 + this.mid * 3) - S.tw) * Math.min(1, dt * 1.5);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 0, VW, VH);
    const sp = 0.25 + this.level * 0.9 + j * 1.5;
    for (const s of S.s) {
      const z0 = s.z; s.z -= dt * sp;
      if (s.z <= 0.03) { s.z = 1; s.a = rnd(0, TAU); s.r = rnd(0.1, 1); continue; }
      const p = (z) => { const a = s.a + (1 - z) * S.tw, k = 0.22 / z; return [CX + Math.cos(a) * s.r * VW * k, CY + Math.sin(a) * s.r * VH * k]; };
      const [x0, y0] = p(z0), [x1, y1] = p(s.z);
      c.strokeStyle = hsl(this.hue + s.h, 100, 60 + (1 - s.z) * 30, 1 - s.z * 0.6); c.lineWidth = 0.8 + (1 - s.z) * 2.5;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    }
  };

  /* ================= like Asteroids ================= */
  /** Shared: objects at random places in a box ahead, flying at you, drawn back to front. */
  const field = (self, key, n, make) => {
    const S = st(self, key, () => ({ o: Array.from({ length: n }, () => Object.assign(make(), { z: rnd(4, 24) })) }));
    return S;
  };
  const place = (o) => { o.x = rnd(-3.2, 3.2); o.y = rnd(-2, 2); o.z = 24; };
  /** Debris Field: spinning metal shards; they catch the light as they turn, and flash on the beat. */
  P._debris = function (dt) {
    const c = this.cx, S = field(this, 'debris', 40, () => ({ x: rnd(-3.2, 3.2), y: rnd(-2, 2), a: rnd(0, TAU), b: rnd(0, TAU), va: rnd(-3, 3), vb: rnd(-4, 4), s: rnd(0.3, 0.7), f: 0 }));
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, 0, VW, VH);
    const sp = 3 + this.level * 8 + this.kick * 6;
    S.o.sort((a, b) => b.z - a.z);
    for (const o of S.o) {
      o.z -= sp * dt; o.a += o.va * dt; o.b += o.vb * dt; if (this.gridBeat && Math.random() < 0.25) o.f = 1; o.f *= 0.88;
      if (o.z < 0.4) { place(o); continue; }
      const k = F / o.z, x = CX + o.x * k, y = CY + o.y * k, R = o.s * k, sq = Math.cos(o.b), fog = clamp(1.2 - o.z / 24, 0, 1), shine = Math.pow(Math.abs(sq), 6);
      c.beginPath(); for (let i = 0; i < 3; i++) { const a = o.a + i / 3 * TAU + (i === 1 ? 0.5 : 0); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * R * (i === 2 ? 1.6 : 1), y + Math.sin(a) * R * sq); } c.closePath();
      const l = 30 + shine * 55 + o.f * 30; c.fillStyle = `hsla(${210 + this.hue * 0.1},12%,${l}%,${fog})`; c.fill();
      c.strokeStyle = hsl(this.hue, 100, 65, fog * (0.4 + o.f * 0.6)); c.lineWidth = 1; c.stroke();
    }
  };
  /** Ice Field: glassy hexagonal ice chunks with glints that sparkle on the cymbals. */
  P._icefield = function (dt) {
    const c = this.cx, S = field(this, 'ice', 30, () => ({ x: rnd(-3.2, 3.2), y: rnd(-2, 2), a: rnd(0, TAU), va: rnd(-1, 1), s: rnd(0.3, 0.6), g: 0 }));
    const bg = c.createLinearGradient(0, 0, 0, VH); bg.addColorStop(0, '#020a1e'); bg.addColorStop(1, '#061c36'); c.fillStyle = bg; c.fillRect(0, 0, VW, VH);
    const sp = 2.5 + this.level * 7 + this.kick * 5;
    S.o.sort((a, b) => b.z - a.z);
    for (const o of S.o) {
      o.z -= sp * dt; o.a += o.va * dt; if (this.hitH && Math.random() < 0.3) o.g = 1; o.g *= 0.85;
      if (o.z < 0.4) { place(o); continue; }
      const k = F / o.z, x = CX + o.x * k, y = CY + o.y * k, R = o.s * k, fog = clamp(1.2 - o.z / 24, 0, 1);
      c.beginPath(); for (let i = 0; i < 6; i++) { const a = o.a + i / 6 * TAU; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * R, y + Math.sin(a) * R * 0.85); } c.closePath();
      const g = c.createLinearGradient(x - R, y - R, x + R, y + R); g.addColorStop(0, `rgba(210,240,255,${0.55 * fog})`); g.addColorStop(1, `rgba(60,140,220,${0.35 * fog})`);
      c.fillStyle = g; c.fill(); c.strokeStyle = `rgba(235,250,255,${0.8 * fog})`; c.lineWidth = 1.2; c.stroke();
      c.strokeStyle = `rgba(255,255,255,${0.3 * fog})`; c.beginPath(); c.moveTo(x - R * 0.5, y - R * 0.3); c.lineTo(x + R * 0.2, y + R * 0.4); c.stroke(); // a crack
      if (o.g > 0.1) { c.fillStyle = `rgba(255,255,255,${o.g})`; const gx = x + R * 0.4, gy = y - R * 0.4, gs = 2 + R * 0.15; c.fillRect(gx - gs, gy - 0.5, gs * 2, 1); c.fillRect(gx - 0.5, gy - gs, 1, gs * 2); }
    }
  };
  /** Planets: worlds with rings drift towards you and slide past, with rocks rushing by; the beat pushes them on. */
  P._planets = function (dt) {
    this._dt = dt;
    const c = this.cx, S = st(this, 'planets', () => ({ p: [], r: Array.from({ length: 30 }, () => ({ x: rnd(-3, 3), y: rnd(-2, 2), z: rnd(1, 20) })), next: 0 })), j = beatJolt(this, S, 3);
    c.fillStyle = 'rgba(0,0,6,0.55)'; c.fillRect(0, 0, VW, VH);
    if (S.p.length < 2 && this.t > S.next) { S.p.push({ x: rnd(0.8, 2.2) * (Math.random() < 0.5 ? -1 : 1), y: rnd(-1, 1), z: 40, r: rnd(0.8, 1.6), h: rnd(0, 360), ring: Math.random() < 0.6, tilt: rnd(-0.5, 0.5) }); S.next = this.t + rnd(3, 7); }
    const sp = 1.5 + this.level * 3 + j * 6;
    for (const p of S.p.sort((a, b) => b.z - a.z)) {
      p.z -= sp * dt; const k = F / Math.max(0.5, p.z), x = CX + p.x * k, y = CY + p.y * k, R = p.r * k * (1 + this.kick * 0.02);
      if (p.ring) { c.strokeStyle = hsl(p.h + 40, 60, 70, 0.6); c.lineWidth = Math.max(1, R * 0.12); c.beginPath(); c.ellipse(x, y, R * 1.9, R * 0.45, p.tilt, Math.PI, TAU); c.stroke(); }
      const g = c.createRadialGradient(x - R * 0.4, y - R * 0.4, R * 0.1, x, y, R); g.addColorStop(0, hsl(p.h, 70, 65)); g.addColorStop(0.7, hsl(p.h + 20, 60, 35)); g.addColorStop(1, hsl(p.h + 30, 60, 10));
      c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
      if (p.ring) { c.strokeStyle = hsl(p.h + 40, 60, 75, 0.8); c.beginPath(); c.ellipse(x, y, R * 1.9, R * 0.45, p.tilt, 0, Math.PI); c.stroke(); }
    }
    S.p = S.p.filter((p) => p.z > 0.5);
    c.fillStyle = '#9aa';
    for (const r of S.r) { r.z -= (sp * 3) * dt; if (r.z < 0.3) { r.z = 20; r.x = rnd(-3, 3); r.y = rnd(-2, 2); } const k = F / r.z, s = Math.max(1, 0.06 * k); c.globalAlpha = clamp(1.2 - r.z / 20, 0, 1); c.fillRect(CX + r.x * k, CY + r.y * k, s, s); }
    c.globalAlpha = 1;
  };

  /* ================= like Neon Road ================= */
  const sky = (self, c, hz) => { const g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, '#0a0220'); g.addColorStop(1, hsl(self.hue + 300, 80, 24)); c.fillStyle = g; c.fillRect(0, 0, VW, hz); };
  const sun = (self, c, x, hz, r) => {
    const g = c.createLinearGradient(0, hz - r, 0, hz); g.addColorStop(0, '#ffd23f'); g.addColorStop(1, '#ff2d8f');
    c.save(); c.beginPath(); c.arc(x, hz, r, Math.PI, 0); c.clip(); c.fillStyle = g; c.fillRect(x - r, hz - r, r * 2, r);
    c.fillStyle = '#0a0220'; for (let i = 0; i < 6; i++) c.fillRect(x - r, hz - i * r / 6 - 3, r * 2, 1 + i * 0.6); c.restore();
  };
  /** Neon City: driving between glowing towers; their windows are the spectrum, and the drive surges on the beat. */
  P._neoncity = function (dt) {
    this._dt = dt;
    const c = this.cx, S = st(this, 'city', () => ({ z: 0, b: Array.from({ length: 24 }, (_, i) => ({ side: i % 2 ? 1 : -1, z: 1 + Math.floor(i / 2) * 2, h: rnd(1, 3.5), w: rnd(0.8, 1.4), hue: rnd(0, 360), seed: rnd(0, 99) })) })), j = beatJolt(this, S, 3);
    const hz = VH * 0.45, camY = 0.55;
    sky(this, c, hz); sun(this, c, CX, hz, 34 + this.bass * 14);
    c.fillStyle = '#05010f'; c.fillRect(0, hz, VW, VH - hz);
    const sp = 2 + this.level * 4 + j * 5;
    c.strokeStyle = hsl(this.hue + 300, 100, 60); c.lineWidth = 1;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(CX + s * 4, hz); c.lineTo(CX + s * VW * 0.4, VH); c.stroke(); }
    for (const b of S.b) { b.z -= sp * dt; if (b.z < 0.6) { b.z += 24; b.h = rnd(1, 3.5); b.hue = rnd(0, 360); } }
    for (const b of [...S.b].sort((a, b2) => b2.z - a.z)) {
      const k = F / b.z, x0 = CX + (b.side * 1.6 - b.w / 2) * k, x1 = x0 + b.w * k, yb = hz + camY * k, yt = hz - (b.h - camY) * k, fog = clamp(1.3 - b.z / 24, 0, 1);
      c.fillStyle = `rgba(10,4,26,${fog})`; c.fillRect(x0, yt, x1 - x0, yb - yt);
      c.strokeStyle = hsl(b.hue, 100, 60, fog); c.lineWidth = Math.max(1, k * 0.015); c.strokeRect(x0, yt, x1 - x0, yb - yt);
      const cols = 4, rows = Math.floor(b.h * 4), ww = (x1 - x0) / cols, wh = (yb - yt) / rows;
      if (ww > 2) for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const v = band(this, ((q + r * 7 + b.seed) % 16) / 15), on = v > 0.35 + ((r * 13 + q * 7 + Math.floor(b.seed)) % 10) / 25;
        if (on) { c.fillStyle = hsl(b.hue + 20, 100, 70, fog * 0.9); c.fillRect(x0 + q * ww + ww * 0.25, yt + r * wh + wh * 0.25, ww * 0.5, wh * 0.45); }
      }
    }
  };
  /** Neon Ocean: a striped sun setting over a sea; waves roll in on the bass, the sun's reflection shimmers on the highs. */
  P._neonocean = function (dt) {
    this._dt = dt;
    const c = this.cx, S = st(this, 'ocean', () => ({ z: 0 })), j = beatJolt(this, S, 3), hz = VH * 0.5;
    S.z = (S.z + dt * (0.4 + this.level * 0.8 + j * 1.2)) % 1;
    sky(this, c, hz); const sr = 60 + this.bass * 18; sun(this, c, CX, hz, sr);
    const sea = c.createLinearGradient(0, hz, 0, VH); sea.addColorStop(0, '#1a0638'); sea.addColorStop(1, '#03010c'); c.fillStyle = sea; c.fillRect(0, hz, VW, VH - hz);
    for (let i = 0; i < 22; i++) { // the sun's reflection, broken by the waves
      const z = i + 1 - S.z, y = hz + (VH - hz) * 1.2 / (z * 0.35 + 0.8) - (VH - hz) * 0.3; if (y < hz || y > VH) continue;
      const w = sr * (0.9 + this.treble * 0.5 * Math.sin(this.t * 9 + i)) * (1 - z / 30);
      c.fillStyle = `rgba(255,${120 + i * 4},120,${0.5 * (1 - z / 22)})`; c.fillRect(CX - w + Math.sin(this.t * 3 + i) * 6, y, w * 2, 1.5 + (VH - y) / 60);
    }
    c.strokeStyle = hsl(this.hue + 190, 100, 60, 0.7); c.lineWidth = 1;
    for (let i = 0; i < 16; i++) { // wave lines rolling in
      const z = i + 1 - S.z, y0 = hz + (VH - hz) * 1.6 / (z + 0.6); if (y0 > VH) continue;
      c.globalAlpha = clamp(1 - z / 16, 0.1, 1); c.beginPath();
      for (let x = 0; x <= VW; x += 8) { const y = y0 + Math.sin(x * 0.03 + this.t * 2 + i) * (1 + this.bass * 6) * (1 - z / 16); x ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
    c.globalAlpha = 1;
  };
  /** Neon Peaks: flying low through wireframe mountains under the sun; the peaks are the spectrum, with a
   *  valley down the middle for you. */
  P._neonpeaks = function (dt) {
    this._dt = dt;
    const c = this.cx, S = st(this, 'peaks', () => ({ h: [], acc: 0 })), j = beatJolt(this, S, 3), hz = VH * 0.42;
    S.acc += dt * (6 + this.level * 8 + j * 12); while (S.acc > 1) { S.acc -= 1; S.h.unshift(Float32Array.from(this.spec)); if (S.h.length > 22) S.h.pop(); }
    sky(this, c, hz); sun(this, c, CX, hz, 46 + this.bass * 14);
    c.fillStyle = '#05010f'; c.fillRect(0, hz, VW, VH - hz);
    const cols = 25, pt = (i, j2) => { const z = 1 + j2 - S.acc, x = (i - 12) * 0.55, side = Math.abs(i - 12) / 12, v = S.h[j2] ? S.h[j2][Math.floor(side * 40)] : 0, hgt = side * side * (0.4 + v * 2.2), k = F / z; return [CX + x * k, hz + (0.7 - hgt) * k * 0.55]; };
    for (let j2 = S.h.length - 1; j2 >= 0; j2--) {
      const a = clamp(1.2 - j2 / 22, 0, 1);
      c.fillStyle = `rgba(5,1,15,${a})`; c.beginPath(); for (let i = 0; i < cols; i++) { const [x, y] = pt(i, j2); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.lineTo(VW, VH); c.lineTo(0, VH); c.closePath(); c.fill();
      c.strokeStyle = hsl(this.hue + 300 - j2 * 4, 100, 60, a); c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < cols; i++) { const [x, y] = pt(i, j2); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      if (j2 < S.h.length - 1) { c.strokeStyle = hsl(this.hue + 190, 100, 55, a * 0.6); c.beginPath(); for (let i = 0; i < cols; i++) { const [x, y] = pt(i, j2), [x2, y2] = pt(i, j2 + 1); c.moveTo(x, y); c.lineTo(x2, y2); } c.stroke(); }
    }
  };

  /* ================= like Swarm ================= */
  /** Murmuration: a flock of birds against a sunset, wheeling together; on every other beat they turn for a new spot. */
  P._murmuration = function (dt) {
    const c = this.cx, S = st(this, 'birds', () => ({ b: Array.from({ length: 260 }, () => ({ x: CX + rnd(-40, 40), y: CY + rnd(-30, 30), vx: rnd(-30, 30), vy: rnd(-20, 20) })), tx: CX, ty: CY }));
    const g = c.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#2a1a4a'); g.addColorStop(0.6, '#c2575a'); g.addColorStop(1, '#f2a65a'); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    if (this.gridBeat && this.beatN % 2 === 0) { S.tx = rnd(80, VW - 80); S.ty = rnd(50, VH - 90); }
    let mx = 0, my = 0, mvx = 0, mvy = 0; for (const b of S.b) { mx += b.x; my += b.y; mvx += b.vx; mvy += b.vy; } const n = S.b.length; mx /= n; my /= n; mvx /= n; mvy /= n;
    const spd = 70 + this.level * 90;
    c.strokeStyle = 'rgba(15,8,20,0.85)'; c.lineWidth = 1.2; c.beginPath();
    S.b.forEach((b, i) => {
      const wob = Math.sin(this.t * 2 + i) * 30;
      b.vx += ((S.tx + wob - b.x) * 0.6 + (mx - b.x) * 0.5 + (mvx - b.vx) * 1.5) * dt; b.vy += ((S.ty + wob * 0.6 - b.y) * 0.6 + (my - b.y) * 0.5 + (mvy - b.vy) * 1.5) * dt;
      const sp = Math.hypot(b.vx, b.vy) + 1e-3; b.vx = b.vx / sp * spd * (0.85 + (i % 7) * 0.04); b.vy = b.vy / sp * spd * (0.85 + (i % 7) * 0.04);
      b.x += b.vx * dt; b.y += b.vy * dt;
      const ux = b.vx / spd * 4, uy = b.vy / spd * 4, fl = Math.sin(this.t * 18 + i) * 1.5;
      c.moveTo(b.x - ux - uy * 0.6, b.y - uy + ux * 0.6 + fl); c.lineTo(b.x, b.y); c.lineTo(b.x - ux + uy * 0.6, b.y - uy - ux * 0.6 + fl);
    });
    c.stroke();
  };
  /** Fish School: a shoal circling in deep water; a strong kick scatters it and it gathers again. */
  P._fishschool = function (dt) {
    const c = this.cx, S = st(this, 'fish', () => ({ f: Array.from({ length: 150 }, (_, i) => ({ a: rnd(0, TAU), r: rnd(0.5, 1), w: rnd(0.8, 1.2), dx: 0, dy: 0, h: i % 3 })) }));
    const g = c.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#0a4a7a'); g.addColorStop(1, '#021226'); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    c.fillStyle = 'rgba(180,230,255,0.06)'; for (let i = 0; i < 5; i++) { const x = (i * 130 + this.t * 10) % (VW + 100) - 50; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 40, 0); c.lineTo(x + 120, VH); c.lineTo(x + 60, VH); c.fill(); } // light shafts
    const scatter = this.hitK && this.kick > 0.75;
    for (const f of S.f) {
      f.a += dt * (0.5 + this.level * 0.8) * f.w;
      if (scatter) { const ang = rnd(0, TAU); f.dx += Math.cos(ang) * 120; f.dy += Math.sin(ang) * 80; }
      f.dx *= Math.exp(-dt * 1.5); f.dy *= Math.exp(-dt * 1.5);
      const R = 70 + f.r * 70 + band(this, f.r) * 20, x = CX + Math.cos(f.a) * R * 1.4 + f.dx, y = CY + Math.sin(f.a) * R * 0.55 + Math.sin(this.t + f.r * 5) * 10 + f.dy;
      const dir = Math.atan2(Math.cos(f.a) * 0.55, -Math.sin(f.a) * 1.4), shimmer = 0.5 + 0.5 * Math.sin(f.a * 3 + this.t * 4);
      c.save(); c.translate(x, y); c.rotate(dir); c.fillStyle = hsl(195 + f.h * 15, 40, 55 + shimmer * 30 + this.treble * 10);
      c.beginPath(); c.ellipse(0, 0, 7, 2.6, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-6, 0); c.lineTo(-11, -3.5); c.lineTo(-11, 3.5); c.fill(); c.restore();
    }
  };
  /** Twin Swarms: two glowing swarms orbiting each other; every four beats they trade places through each other. */
  P._twinswarm = function (dt) {
    const c = this.cx, S = st(this, 'twin', () => ({ p: Array.from({ length: 360 }, (_, i) => ({ x: rnd(0, VW), y: rnd(0, VH), vx: 0, vy: 0, g: i % 2 })), swap: 0 }));
    this._fade(0.28);
    if (this.gridBeat && this.beatN % 4 === 0) S.swap = 1 - S.swap;
    const a = this.t * (0.5 + this.level * 0.3), R = 70 + this.bass * 30, at = [[CX + Math.cos(a) * R * 1.5, CY + Math.sin(a) * R * 0.7], [CX - Math.cos(a) * R * 1.5, CY - Math.sin(a) * R * 0.7]];
    const pull = 60 + this.level * 120; glow(c, true);
    for (const p of S.p) {
      const [tx, ty] = at[p.g ^ S.swap], dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) + 10, sw = p.g ? 1 : -1;
      p.vx += (dx / d * pull - dy / d * pull * 0.8 * sw) * dt; p.vy += (dy / d * pull + dx / d * pull * 0.8 * sw) * dt;
      p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt;
      c.fillStyle = p.g ? hsl(185 + this.hue * 0.1, 100, 60, 0.8) : hsl(320 + this.hue * 0.1, 100, 62, 0.8); c.fillRect(p.x, p.y, 2, 2);
    }
    glow(c, false);
  };
}

export const LOOKS4 = [
  { key: 'hyperspace', name: 'Hyperspace' }, { key: 'prismwarp', name: 'Prism Warp' }, { key: 'twistwarp', name: 'Twist Warp' },
  { key: 'debris', name: 'Debris Field' }, { key: 'icefield', name: 'Ice Field' }, { key: 'planets', name: 'Planets' },
  { key: 'neoncity', name: 'Neon City' }, { key: 'neonocean', name: 'Neon Ocean' }, { key: 'neonpeaks', name: 'Neon Peaks' },
  { key: 'murmuration', name: 'Murmuration' }, { key: 'fishschool', name: 'Fish School' }, { key: 'twinswarm', name: 'Twin Swarms' },
];
