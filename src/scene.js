// Yılbaşı sahnesi — tüm çizim ve etkileşim burada.
// Koordinatlar: dünya koordinatı "y yukarı" (0 = pencerenin altı). Çizimde tuval ters çevrilir.
'use strict';
/* global MESSAGES, pickMessage */

const cv = document.getElementById('scene');
const ctx = cv.getContext('2d');
const api = window.yilbasi || null;     // Electron köprüsü (tarayıcıda önizlemede yok)

// ---- Ayarlanabilir değerler ----
const RUN = 10;        // ağaçtan eve gidiş (sn)
const BACK = 5;        // evden ağaca dönüş (sn)
const PICK = 1.0, TOSS = 1.6, CHEER = 1.6;
const TREE_SCALE = 0.6, TW = 240;
const SNOWMAN_PERIOD = 40;
const KID_SCALE = 1.2;     // çocukların boyu

let W = 1200, H = 290, DPR = 1;
let S = { snow: true, sound: true, mode: 0, width: 'auto' };
let layout = { pillTop: 24, barL: 34.5, barR: 1165, radius: 16, hasBar: true, platform: 'darwin' };

// sahne yerleşimi (setLayout doldurur)
let pillTop, ground, barL, barR, pillR, houseX, treeX, chimneyTop, santaStart, santaEnd, snowmanX, fightX, chaseA, fightGap;

const st = {
  t: 0, phase: 'idle', pt: 0, pending: 0, deliveries: 0,
  giftReady: false, wish: null,
  shake: 0, starBoost: 0, houseGlow: 0, santaJump: 0, hatHop: 0,
  treeToast: null, santaBubble: null, houseBubble: null, kidBubble: null, snowmanBubble: null,
  sparks: [], puffs: [], flakes: [], puffTimer: 0,
  fightDone: -1, snowmanCycle: -1, snowmanCheered: -1, snowmanPoofed: -1, kidsWaved: false,
  hoverTree: false, interactive: false, paused: false,
};

// ---------------- yardımcılar ----------------
const rgb = (r, g, b, a = 1) => `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const PALETTE = [rgb(1, 0.25, 0.3), rgb(1, 0.8, 0.2), rgb(0.3, 0.7, 1), rgb(1, 0.45, 0.9), rgb(0.6, 1, 0.5)];

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function ell(x, y, w, h) { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, TAU); }
function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); }
function rect(x, y, w, h) { ctx.beginPath(); ctx.rect(x, y, w, h); }
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function fill(c) { ctx.fillStyle = c; ctx.fill(); }
function stroke(c, w = 1, cap = 'butt') { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = cap; ctx.stroke(); }
function vgrad(yTop, yBot, cTop, cBot) { const g = ctx.createLinearGradient(0, yTop, 0, yBot); g.addColorStop(0, cTop); g.addColorStop(1, cBot); return g; }
function hgrad(x0, x1, c0, c1) { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; }
function glow(x, y, color, radius, alpha) {
  if (radius <= 0 || alpha <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color.replace(/[\d.]+\)$/, `${alpha})`));
  g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.fill();
}
function starPath(cx, cy, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.45, a = rot + i * Math.PI / 5 + Math.PI / 2;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath();
}
// metin: ters çevrilmiş tuvalde düz yazmak için geçici olarak normal koordinata dön
function text(str, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = baseline;
  ctx.fillText(str, x, H - y); ctx.restore();
}
function measure(str, font) { ctx.save(); ctx.font = font; const w = ctx.measureText(str).width; ctx.restore(); return w; }
// Emoji yazı tipleri en sonda: önce gelirlerse düz metin de onlarla (çok geniş boşluklarla) çizilir
const FONT = 'system-ui, "Segoe UI", "Helvetica Neue", Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji"';

// ---------------- ses (dosyasız, WebAudio ile) ----------------
let actx = null;
function audio() { if (!actx) { try { actx = new AudioContext(); } catch { actx = null; } } return actx; }
function tone(freq, dur, type = 'sine', vol = 0.15, delay = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
function play(name) {
  if (!S.sound) return;
  if (name === 'tink') tone(1320, 0.18, 'sine', 0.12);
  else if (name === 'pop') { tone(520, 0.08, 'triangle', 0.15); tone(260, 0.1, 'sine', 0.1, 0.03); }
  else if (name === 'bell') [880, 1320, 1760].forEach((f, i) => tone(f, 1.1 - i * 0.25, 'sine', 0.09 / (i + 1)));
  else if (name === 'jingle') for (let i = 0; i < 7; i++) tone(rnd(2200, 3200), 0.12, 'triangle', 0.05, i * 0.07);
  else if (name === 'whoosh') { tone(300, 0.25, 'sawtooth', 0.03); tone(180, 0.3, 'sine', 0.05, 0.05); }
}

// ---------------- yerleşim ----------------
function setLayout(l) {
  layout = l;
  pillTop = l.pillTop; barL = l.barL; barR = l.barR; pillR = l.radius;
  ground = pillTop + 5;
  houseX = barL + 14 + (pillR > 0 ? 4 : 0);
  treeX = barR - TW * TREE_SCALE - 6;
  chimneyTop = { x: houseX + 80, y: ground + 110 };
  santaStart = treeX + 30;
  santaEnd = houseX + 180;
  snowmanX = lerp(santaEnd, santaStart, 0.3);
  fightX = lerp(santaEnd, santaStart, 0.62);
  chaseA = clamp((santaStart - santaEnd) * 0.075, 35, 80);
  fightGap = clamp((santaStart - santaEnd) * 0.075, 50, 85);   // kaçışırken aradaki mesafe
  snowCache = null;
  resize();
}
function resize() {
  DPR = window.devicePixelRatio || 1;
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  if (st.flakes.length === 0) for (let i = 0; i < Math.round(W / 18); i++) st.flakes.push(newFlake(true));
}
function newFlake(anywhere) {
  return { x: rnd(0, W), y: anywhere ? rnd(ground, H) : H + 5, v: rnd(15, 42), r: rnd(0.8, 2.0), d: rnd(0, TAU) };
}

// ---------------- ağaç ----------------
const LAYERS = [[62, 170, 100], [125, 235, 80], [185, 285, 58]];
const CX = TW / 2, STAR_LOCAL = { x: TW / 2, y: 290 };
const lights = (() => {
  const out = []; let row = 0, idx = 0;
  const hw = (y) => { let h = 0; for (const [b, t, hb] of LAYERS) if (y >= b && y <= t) h = Math.max(h, hb * (t - y) / (t - b)); return h; };
  const r = seeded(42);
  for (let y = 72; y < 272; y += 21, row++) {
    const w = hw(y) - 10;
    if (w <= 4) continue;
    const n = Math.max(1, Math.floor(w / 18));
    for (let i = 0; i <= n; i++) {
      out.push({ x: Math.min(CX - w + i / n * 2 * w + (row % 2 ? 6 : 0), CX + w), y, c: idx++ % 5, ph: r() * TAU, row });
    }
  }
  return out;
})();
const toWorld = (p) => ({ x: treeX + p.x * TREE_SCALE, y: ground - 8 * TREE_SCALE + p.y * TREE_SCALE });
const starWorld = () => toWorld(STAR_LOCAL);
const treeRect = () => ({ x: treeX + 15, y: ground, w: (TW - 30) * TREE_SCALE, h: 285 * TREE_SCALE });

function lightBrightness(l) {
  const t = st.t;
  switch (S.mode) {
    case 0: return 0.35 + 0.65 * Math.max(0, Math.sin(t * 3 + l.ph));
    case 1: return ((Math.floor(t * 8) - l.row + 100) % 4 === 0) ? 1 : 0.2;
    case 2: return 0.9;
    default: return 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2));
  }
}
function lightColor(l, i) {
  if (S.mode === 2) return `hsla(${((st.t * 0.25 + i * 0.04) % 1) * 360},85%,60%,1)`;
  return PALETTE[l.c];
}

function drawTree() {
  const t = st.t;
  ctx.save();
  ctx.translate(treeX, ground - 8 * TREE_SCALE);
  ctx.scale(TREE_SCALE, TREE_SCALE);
  const sway = Math.sin(t * 30) * st.shake * 4;
  ctx.translate(CX, 30); ctx.rotate(sway * Math.PI / 180); ctx.translate(-CX, -30);
  ell(CX - 70, 8, 140, 16); fill(rgb(0, 0, 0, 0.2));
  rect(CX - 13, 40, 26, 30); fill(rgb(0.4, 0.25, 0.13));
  ctx.beginPath(); ctx.moveTo(CX - 34, 46); ctx.lineTo(CX + 34, 46); ctx.lineTo(CX + 26, 14); ctx.lineTo(CX - 26, 14); ctx.closePath();
  fill(vgrad(46, 14, rgb(0.85, 0.15, 0.2), rgb(0.55, 0.05, 0.1)));
  rect(CX - 33, 38, 66, 4); fill(rgb(1, 0.82, 0.3));
  for (const [b, top, hb] of LAYERS) {
    ctx.beginPath(); ctx.moveTo(CX - hb, b);
    const n = 6;
    for (let i = 1; i <= n; i++) {
      const x0 = CX - hb + i * 2 * hb / n, c = { x: x0 - hb / n, y: b - 9 };
      ctx.bezierCurveTo(c.x, c.y, c.x, c.y, x0, b);
    }
    ctx.lineTo(CX, top); ctx.closePath();
    fill(hgrad(CX - hb, CX + hb, rgb(0.1, 0.45, 0.22), rgb(0.03, 0.25, 0.12)));
    ctx.beginPath(); ctx.moveTo(CX, top); ctx.lineTo(CX - hb * 0.25, top - (top - b) * 0.25); ctx.lineTo(CX + hb * 0.25, top - (top - b) * 0.25); ctx.closePath();
    fill(rgb(1, 1, 1, 0.12));
  }
  for (const [b, top, hb] of LAYERS) {
    const y1 = b + (top - b) * 0.3, y2 = b + (top - b) * 0.08;
    const w1 = hb * (top - y1) / (top - b), w2 = hb * (top - y2) / (top - b);
    ctx.beginPath(); ctx.moveTo(CX - w1 + 4, y1);
    ctx.bezierCurveTo(CX - w1 * 0.3, y1 - 18, CX + w2 * 0.3, y2 - 8, CX + w2 - 4, y2);
    stroke(rgb(1, 0.84, 0.35, 0.75), 2);
  }
  const boost = st.hoverTree ? 1.25 : 1;
  lights.forEach((l, i) => {
    const br = Math.min(1, lightBrightness(l) * boost), col = lightColor(l, i);
    glow(l.x, l.y, col.startsWith('hsla') ? col.replace('hsla', 'hsla') : col, 13 * br + 2, 0.55 * br);
    circ(l.x, l.y, 4); fill(col); circ(l.x, l.y, 4); fill(rgb(0.2, 0.2, 0.2, 1 - br));
  });
  const sp = STAR_LOCAL, pulse = 1 + 0.08 * Math.sin(t * 4) + st.starBoost * 0.4;
  glow(sp.x, sp.y, rgb(1, 0.85, 0.25), 34 * pulse + 10 * st.starBoost, 0.6);
  for (let i = 0; i < 8; i++) {
    const a = t * 0.6 + i * Math.PI / 4;
    ctx.beginPath(); ctx.moveTo(sp.x + Math.cos(a) * 18, sp.y + Math.sin(a) * 18);
    ctx.lineTo(sp.x + Math.cos(a) * 30 * pulse, sp.y + Math.sin(a) * 30 * pulse);
    stroke(rgb(1, 0.95, 0.6, 0.35), 1.5);
  }
  starPath(sp.x, sp.y, 17 * pulse, Math.sin(t) * 0.1); fill(rgb(1, 0.85, 0.25));
  starPath(sp.x, sp.y, 7 * pulse, Math.sin(t) * 0.1); fill(rgb(1, 1, 0.85, 0.9));
  ctx.restore();
}

function drawGiftsUnderTree() {
  const base = treeX + TW * TREE_SCALE / 2;
  const gifts = [[-40, 13, 11, rgb(0.2, 0.5, 0.9), rgb(1, 0.85, 0.3)], [-27, 10, 9, rgb(0.9, 0.2, 0.3), rgb(1, 1, 1)],
    [27, 12, 12, rgb(0.6, 0.3, 0.8), rgb(1, 0.85, 0.3)], [41, 9, 8, rgb(0.2, 0.7, 0.4), rgb(0.95, 0.2, 0.25)]];
  for (const [dx, w, h, c, rib] of gifts) {
    const x = base + dx - w / 2;
    rect(x, ground, w, h); fill(c);
    rect(x + w / 2 - 1, ground, 2, h); fill(rib); rect(x, ground + h / 2 - 1, w, 2); fill(rib);
    ell(x + w / 2 - 3, ground + h - 1, 3, 3); fill(rib); ell(x + w / 2, ground + h - 1, 3, 3); fill(rib);
  }
}

// ---------------- ev ----------------
const houseRect = () => ({ x: houseX - 10, y: ground, w: 125, h: 112 });
function drawHouse() {
  const x = houseX, g = ground, t = st.t;
  ell(x - 12, g - 2, 134, 10); fill(rgb(0, 0, 0, 0.18));
  const ch = { x: chimneyTop.x - 9, y: g + 70, w: 18, h: chimneyTop.y - g - 70 };
  rect(ch.x, ch.y, ch.w, ch.h); fill(rgb(0.62, 0.22, 0.18));
  for (let yy = ch.y + 6; yy < ch.y + ch.h; yy += 6) { ctx.beginPath(); ctx.moveTo(ch.x, yy); ctx.lineTo(ch.x + ch.w, yy); stroke(rgb(0.45, 0.14, 0.12), 0.7); }
  rrect(ch.x - 2, ch.y + ch.h - 3, ch.w + 4, 5, 2.5); fill(rgb(0.97, 0.97, 1));
  rect(x, g, 100, 58); fill(vgrad(g + 58, g, rgb(0.85, 0.62, 0.38), rgb(0.66, 0.44, 0.25)));
  ctx.beginPath(); ctx.moveTo(x - 12, g + 56); ctx.lineTo(x + 112, g + 56); ctx.lineTo(x + 50, g + 100); ctx.closePath();
  fill(vgrad(g + 100, g + 56, rgb(0.7, 0.12, 0.15), rgb(0.45, 0.06, 0.1)));
  ctx.beginPath(); ctx.moveTo(x - 12, g + 56); ctx.lineTo(x + 50, g + 100); ctx.lineTo(x + 112, g + 56);
  ctx.bezierCurveTo(x + 90, g + 64, x + 70, g + 82, x + 50, g + 92);
  ctx.bezierCurveTo(x + 30, g + 84, x + 5, g + 62, x - 12, g + 56); ctx.closePath(); fill(rgb(0.97, 0.97, 1));
  const wa = 0.55 + 0.45 * st.houseGlow + 0.08 * Math.sin(t * 3);
  for (const wx of [x + 12, x + 66]) {
    glow(wx + 11, g + 34, rgb(1, 0.8, 0.35), 22 + 25 * st.houseGlow, 0.35 + 0.4 * st.houseGlow);
    rect(wx, g + 24, 22, 20); fill(rgb(0.3, 0.2, 0.1)); rect(wx, g + 24, 22, 20); fill(rgb(1, 0.8, 0.35, wa));
    rect(wx, g + 24, 22, 20); stroke(rgb(0.4, 0.22, 0.1), 1.5);
    ctx.beginPath(); ctx.moveTo(wx + 11, g + 24); ctx.lineTo(wx + 11, g + 44); ctx.moveTo(wx, g + 34); ctx.lineTo(wx + 22, g + 34); stroke(rgb(0.4, 0.22, 0.1), 1.2);
  }
  rrect(x + 41, g, 18, 30, 3); fill(rgb(0.38, 0.2, 0.1));
  ell(x + 54, g + 13, 2.5, 2.5); fill(rgb(1, 0.85, 0.3));
  ell(x + 45, g + 18, 10, 10); stroke(rgb(0.1, 0.5, 0.2), 2.5);
  ell(x + 48.5, g + 16.5, 3, 3); fill(rgb(0.9, 0.1, 0.15));
  for (let i = 0; i < 9; i++) {
    const px = x - 8 + i / 8 * 116, py = g + 54;
    const on = (Math.floor(t * 4) + i) % 3 !== 0 || st.houseGlow > 0.3, col = PALETTE[i % 5];
    if (on) glow(px, py, col, 6, 0.7);
    circ(px, py, 2); fill(on ? col : rgb(0.35, 0.35, 0.35));
  }
}

// ---------------- Dock / görev çubuğu karı ----------------
let snowCache = null;
function snowGeo() {
  if (snowCache) return snowCache;
  const r = seeded(20261213), g = { sags: [], icicles: [], grains: [], glints: [] };
  const L0 = barL + pillR + 14, R0 = barR - pillR - 14;
  for (let x = L0; x < R0; x += 18 + r() * 46) {
    const big = r() < 0.3;
    const s = { x, w: big ? 9 + r() * 10 : 5 + r() * 7, d: big ? 3.5 + r() * 3 : 1.2 + r() * 2.2 };
    g.sags.push(s);
    if (big && r() < 0.55) g.icicles.push({ x: x + (r() - 0.5) * s.w * 0.6, len: 4 + r() * 6, w: 2.2 + r() * 1.6, ph: r() * 10 });
  }
  for (let i = 0; i < (barR - barL) / 3; i++) g.grains.push({ x: barL + r() * (barR - barL), f: r(), r: 0.35 + r() * 0.5 });
  for (let i = 0; i < (barR - barL) / 60; i++) g.glints.push({ x: barL + 20 + r() * (barR - barL - 40), ph: r() * TAU });
  snowCache = g;
  g.path = buildSnowPath();
  return g;
}
const snowThick = (x) => 4.6 + Math.sin(x * 0.041 + 0.7) * 0.9 + Math.sin(x * 0.013 + 2.1) * 0.8 + Math.sin(x * 0.17) * 0.25;
function snowDrop(x) {
  let d = 1.8 + Math.sin(x * 0.09 + 1.3) * 0.45 + Math.sin(x * 0.23) * 0.2;
  for (const s of snowCache.sags) { const u = (x - s.x) / s.w; if (Math.abs(u) < 3) d += s.d * Math.exp(-u * u); }
  return d;
}
function buildSnowPath() {
  const r = pillR, top = [], bottom = [];
  if (r < 2) {   // düz kenar (Windows görev çubuğu): boydan boya şerit
    for (let x = barL - 6; x <= barR + 6; x += 1.5) { top.push([x, pillTop + snowThick(x)]); bottom.push([x, pillTop - snowDrop(x)]); }
  } else {
    const cL = { x: barL + r, y: pillTop - r }, cR = { x: barR - r, y: pillTop - r };
    const thL = snowThick(cL.x), thR = snowThick(cR.x), dL = snowDrop(cL.x), dR = snowDrop(cR.x);
    const endA = 150 * Math.PI / 180;
    for (let i = 0; i <= 24; i++) {
      const k = i / 24, a = endA + (Math.PI / 2 - endA) * k;
      const ro = r + 0.8 + (thL - 0.8) * smooth(k), ri = r - 0.6 - (dL - 0.6) * smooth(k);
      top.push([cL.x + ro * Math.cos(a), cL.y + ro * Math.sin(a)]); bottom.push([cL.x + ri * Math.cos(a), cL.y + ri * Math.sin(a)]);
    }
    for (let x = cL.x + 1.5; x < cR.x; x += 1.5) { top.push([x, pillTop + snowThick(x)]); bottom.push([x, pillTop - snowDrop(x)]); }
    for (let i = 0; i <= 24; i++) {
      const k = i / 24, a = Math.PI / 2 - (Math.PI / 2 - (Math.PI - endA)) * k;
      const ro = r + thR - (thR - 0.8) * smooth(k), ri = r - dR + (dR - 0.6) * smooth(k);
      top.push([cR.x + ro * Math.cos(a), cR.y + ro * Math.sin(a)]); bottom.push([cR.x + ri * Math.cos(a), cR.y + ri * Math.sin(a)]);
    }
  }
  const p = new Path2D();
  p.moveTo(top[0][0], top[0][1]);
  for (const q of top.slice(1)) p.lineTo(q[0], q[1]);
  const te = top[top.length - 1], be = bottom[bottom.length - 1];
  p.bezierCurveTo(te[0] + 1.2, te[1] - 1.5, be[0] + 1.2, be[1] - 0.5, be[0], be[1]);
  for (let i = bottom.length - 2; i >= 0; i--) p.lineTo(bottom[i][0], bottom[i][1]);
  const ts = top[0], bs = bottom[0];
  p.bezierCurveTo(bs[0] - 1.2, bs[1] - 0.5, ts[0] - 1.2, ts[1] - 1.5, ts[0], ts[1]);
  p.closePath();
  let minY = Infinity, maxY = -Infinity;
  for (const q of top.concat(bottom)) { minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); }
  p.minY = minY; p.maxY = maxY;
  return p;
}
function drawDockSnow() {
  const g = snowGeo(), p = g.path, t = st.t;
  // 1) camın üstüne düşen yumuşak gölge
  ctx.save();
  ctx.shadowColor = rgb(0.1, 0.18, 0.35, 0.45); ctx.shadowBlur = 3.5 * DPR; ctx.shadowOffsetY = 1.5 * DPR;
  ctx.fillStyle = rgb(0.95, 0.97, 1); ctx.fill(p);
  ctx.restore();
  // 2) gövde: üstte bembeyaz, kenarı dönüp sarkan kısımda mavimsi gölge
  const span = p.maxY - p.minY, edge = (pillTop - p.minY) / span;
  const gr = ctx.createLinearGradient(0, p.minY, 0, p.maxY);
  gr.addColorStop(0, rgb(0.74, 0.81, 0.93)); gr.addColorStop(clamp(edge * 0.7, 0.05, 0.9), rgb(0.86, 0.9, 0.97));
  gr.addColorStop(clamp(edge + 0.06, 0.1, 0.95), rgb(0.97, 0.98, 1)); gr.addColorStop(1, rgb(1, 1, 1));
  ctx.fillStyle = gr; ctx.fill(p);
  ctx.save(); ctx.clip(p);
  const fold = ctx.createLinearGradient(0, pillTop - 2.2, 0, pillTop + 1.2);
  fold.addColorStop(0, rgb(0.7, 0.78, 0.92, 0)); fold.addColorStop(0.5, rgb(0.7, 0.78, 0.92, 0.35)); fold.addColorStop(1, rgb(0.7, 0.78, 0.92, 0));
  ctx.fillStyle = fold; ctx.fillRect(barL - 10, pillTop - 2.2, barR - barL + 20, 3.4);
  ctx.fillStyle = rgb(0.6, 0.7, 0.88, 0.22);
  for (const gn of g.grains) {
    const y = lerp(pillTop - snowDrop(gn.x), pillTop + snowThick(gn.x), gn.f);
    ctx.beginPath(); ctx.arc(gn.x, y, gn.r, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // 3) parlayan kar kristalleri
  for (const gl of g.glints) {
    const tw = Math.sin(t * 1.6 + gl.ph); if (tw <= 0.75) continue;
    const k = (tw - 0.75) / 0.25, cy = pillTop + snowThick(gl.x) - 1.2;
    glow(gl.x, cy, rgb(1, 1, 1), 4 * k, 0.9 * k);
    starPath(gl.x, cy, 2.4 * k, 0.3); fill(rgb(1, 1, 1, k));
  }
  // 4) buz sarkıtları + damlayan su
  for (const ic of g.icicles) {
    const y0 = pillTop - snowDrop(ic.x) + 1.2, tip = { x: ic.x + 0.4, y: y0 - 1.2 - ic.len };
    ctx.beginPath(); ctx.moveTo(ic.x - ic.w / 2, y0);
    ctx.bezierCurveTo(ic.x - ic.w * 0.35, y0 - ic.len * 0.45, tip.x - 0.35, tip.y + ic.len * 0.25, tip.x, tip.y);
    ctx.bezierCurveTo(tip.x + 0.35, tip.y + ic.len * 0.25, ic.x + ic.w * 0.35, y0 - ic.len * 0.45, ic.x + ic.w / 2, y0);
    ctx.closePath();
    const ig = ctx.createLinearGradient(0, y0, 0, tip.y);
    ig.addColorStop(0, rgb(0.93, 0.97, 1, 0.95)); ig.addColorStop(0.6, rgb(0.75, 0.88, 1, 0.7)); ig.addColorStop(1, rgb(0.7, 0.85, 1, 0.35));
    ctx.fillStyle = ig; ctx.fill();
    ctx.beginPath(); ctx.moveTo(ic.x - ic.w * 0.18, y0 - 0.5); ctx.lineTo(ic.x - ic.w * 0.05, y0 - ic.len * 0.6); stroke(rgb(1, 1, 1, 0.85), 0.5);
    const k = (t * 0.22 + ic.ph) % 1;
    let dc, dr, da;
    if (k < 0.75) { const q = k / 0.75; dr = 0.4 + 0.75 * q; dc = { x: tip.x, y: tip.y - dr * 0.6 }; da = 0.4 + 0.4 * q; }
    else { const f = (k - 0.75) / 0.25; dr = 1.1; dc = { x: tip.x, y: tip.y - 1 - f * f * 16 }; da = 0.8 * (1 - f); }
    ell(dc.x - dr, dc.y - dr * 1.25, dr * 2, dr * 2.5); fill(rgb(0.75, 0.88, 1, da));
    ell(dc.x - dr * 0.45, dc.y, dr * 0.6, dr * 0.6); fill(rgb(1, 1, 1, da));
  }
}
function drift(cx, w, h) {
  const g = ground;
  ctx.beginPath(); ctx.moveTo(cx - w / 2, g - 0.5);
  ctx.bezierCurveTo(cx - w * 0.42, g + h * 0.2, cx - w * 0.33, g + h, cx - w * 0.15, g + h);
  ctx.bezierCurveTo(cx, g + h, cx + w * 0.08, g + h * 0.7, cx + w * 0.2, g + h * 0.75);
  ctx.bezierCurveTo(cx + w * 0.35, g + h * 0.8, cx + w * 0.44, g + h * 0.15, cx + w / 2, g - 0.5);
  ctx.closePath(); fill(vgrad(g + h, g, rgb(1, 1, 1), rgb(0.88, 0.92, 0.99)));
}

// ---------------- Noel Baba + kızak ----------------
function santa() {
  const u = clamp(st.pt / ({ pick: PICK, run: RUN, toss: TOSS, cheer: CHEER, back: BACK }[st.phase] || 1), 0, 1);
  let s;
  switch (st.phase) {
    case 'pick': s = { x: santaStart, y: Math.sin(u * Math.PI) * 5, dir: -1, running: false, sack: u, arm: 0 }; break;
    case 'run': s = { x: lerp(santaStart, santaEnd, u), y: 0, dir: -1, running: true, sack: 1, arm: 0 }; break;
    case 'toss': s = { x: santaEnd, y: 0, dir: -1, running: false, sack: u < 0.3 ? 1 : 0, arm: Math.min(1, u / 0.3) }; break;
    case 'cheer': s = { x: santaEnd, y: Math.abs(Math.sin(u * Math.PI * 2)) * 8, dir: -1, running: false, sack: 0, arm: 1 }; break;
    case 'back': s = { x: lerp(santaEnd, santaStart, u), y: 0, dir: 1, running: u < 1, sack: 0, arm: 0 }; break;
    default: s = { x: santaStart, y: 0, dir: -1, running: false, sack: 0, arm: 0 };
  }
  if (s.running) s.y += Math.abs(Math.sin(st.t * 12)) * 1.2;
  if (st.santaJump > 0) s.y += Math.sin(st.santaJump * Math.PI) * 22;
  return s;
}
function flyingGift() {
  if (st.phase !== 'toss') return null;
  const u = st.pt / TOSS; if (u < 0.3) return null;
  const k = (u - 0.3) / 0.7;
  const a = { x: santaEnd - 6, y: ground + 34 }, b = { x: chimneyTop.x, y: chimneyTop.y + 2 };
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) + Math.sin(k * Math.PI) * 70, k };
}
const giftIconPos = () => ({ x: chimneyTop.x, y: chimneyTop.y + 22 + Math.sin(st.t * 3) * 3 });

function drawSack(x, y, r, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.moveTo(-r * 0.35, r * 0.8);
  ctx.bezierCurveTo(-r * 1.5, -r * 1.4, r * 1.5, -r * 1.4, r * 0.35, r * 0.8); ctx.closePath();
  fill(vgrad(r, -r, rgb(0.62, 0.42, 0.22), rgb(0.42, 0.26, 0.12)));
  rect(-r * 0.4, r * 0.55, r * 0.8, r * 0.22); fill(rgb(0.9, 0.15, 0.2));
  rect(-r * 0.3, r * 0.8, r * 0.3, r * 0.3); fill(rgb(0.3, 0.6, 1));
  rect(0, r * 0.8, r * 0.28, r * 0.4); fill(rgb(1, 0.8, 0.2));
  ctx.restore();
}
function drawGiftBox(x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  rect(-s / 2, -s / 2, s, s * 0.8); fill(vgrad(s * 0.3, -s / 2, rgb(0.95, 0.2, 0.3), rgb(0.7, 0.05, 0.15)));
  rect(-s / 2 - 1, s * 0.3 - s / 2, s + 2, s * 0.22); fill(rgb(0.85, 0.1, 0.2));
  rect(-s * 0.08, -s / 2, s * 0.16, s * 0.8); fill(rgb(1, 0.85, 0.3));
  ell(-s * 0.38, s * 0.28, s * 0.36, s * 0.26); fill(rgb(1, 0.85, 0.3));
  ell(s * 0.02, s * 0.28, s * 0.36, s * 0.26); fill(rgb(1, 0.85, 0.3));
  ctx.restore();
}
function drawReindeer(cx, cy, gal) {
  const brown = rgb(0.55, 0.33, 0.16), dark = rgb(0.38, 0.22, 0.1);
  ctx.beginPath();
  for (const [x0, ph] of [[-6, 1], [-3.5, -1], [5, -1], [7.5, 1]]) {
    ctx.moveTo(cx + x0, cy + 11); ctx.lineTo(cx + x0 + gal * 4 * ph, cy + 1);
  }
  stroke(dark, 2, 'round');
  ell(cx - 10, cy + 9, 21, 9); fill(brown);
  ell(cx - 12, cy + 14, 4, 3.5); fill(rgb(1, 1, 1));
  ctx.beginPath(); ctx.moveTo(cx + 7, cy + 15); ctx.lineTo(cx + 11, cy + 21); stroke(brown, 4.5, 'round');
  ell(cx + 8, cy + 19, 10, 6.5); fill(brown);
  ctx.beginPath();
  ctx.moveTo(cx + 11, cy + 25); ctx.lineTo(cx + 9, cy + 31); ctx.moveTo(cx + 10, cy + 28); ctx.lineTo(cx + 6.5, cy + 30);
  ctx.moveTo(cx + 13, cy + 25); ctx.lineTo(cx + 14, cy + 31); ctx.moveTo(cx + 13.6, cy + 28.5); ctx.lineTo(cx + 17, cy + 30);
  stroke(rgb(0.75, 0.6, 0.4), 1.2, 'round');
  ell(cx + 12.5, cy + 22.5, 1.5, 1.5); fill(rgb(0.1, 0.1, 0.1));
  glow(cx + 18, cy + 21.5, rgb(1, 0.2, 0.2), 7 + 2 * Math.sin(st.t * 6), 0.7);
  circ(cx + 18, cy + 21.5, 2); fill(rgb(1, 0.15, 0.15));
  circ(cx + 8.6, cy + 14.6, 1.6); fill(rgb(1, 0.8, 0.28));
}
function drawSantaUpper(px, py, arm, bob) {
  const red = rgb(0.86, 0.1, 0.14), dark = rgb(0.6, 0.05, 0.08), white = rgb(0.98, 0.98, 1), y = py + bob * 0.8;
  ell(px - 7.5, y, 15, 16); fill(vgrad(y + 16, y, red, dark));
  rect(px + 1.5, y + 3, 2.4, 11); fill(white);
  ell(px - 4.5, y + 13, 10, 10); fill(rgb(1, 0.82, 0.68));
  ell(px + 3.5, y + 16.5, 3, 3); fill(rgb(1, 0.55, 0.5, 0.85));
  ell(px + 2, y + 19, 1.6, 1.8); fill(rgb(0.1, 0.1, 0.1));
  ctx.beginPath(); ctx.moveTo(px - 3.5, y + 17); ctx.bezierCurveTo(px - 3.5, y + 6, px + 7.5, y + 7, px + 6.5, y + 16); ctx.closePath(); fill(white);
  ell(px + 0.5, y + 15, 5, 2.4); fill(white);
  const flop = Math.sin(st.t * 8) * 1.2;
  ctx.beginPath(); ctx.moveTo(px - 5.5, y + 21); ctx.lineTo(px + 5.5, y + 21);
  ctx.bezierCurveTo(px + 2.5, y + 31, px - 4.5, y + 30, px - 10.5, y + 25 + flop); ctx.closePath(); fill(red);
  rrect(px - 6, y + 19.5, 12.5, 3.4, 1.7); fill(white);
  ell(px - 13, y + 23 + flop, 5, 5); fill(white);
  const hand = arm > 0 ? { x: px + 4 + 3 * arm, y: y + 10 + 13 * arm } : { x: px + 8, y: y + 9 };
  ctx.beginPath(); ctx.moveTo(px + 1, y + 10); ctx.lineTo(hand.x, hand.y); stroke(red, 3.5, 'round');
  circ(hand.x, hand.y, 2); fill(rgb(0.1, 0.1, 0.1));
}
function drawSleigh() {
  const s = santa(), t = st.t;
  ctx.save(); ctx.translate(s.x, ground + s.y); ctx.scale(s.dir, 1);
  const gal = s.running ? Math.sin(t * 14) : 0, sh = Math.max(0.4, 1 - s.y / 30);
  ell(-28 * sh, -s.y - 1, 86 * sh, 3.5); fill(rgb(0.3, 0.4, 0.6, 0.22));
  drawReindeer(40, Math.abs(gal) * 2.5, gal);
  ctx.beginPath(); ctx.moveTo(7, 19); ctx.bezierCurveTo(20, 12, 36, 14, 49, 20 + Math.abs(gal) * 2.5); stroke(rgb(0.5, 0.28, 0.1), 0.9);
  if (s.sack > 0) drawSack(-15, 17, 8.5 * s.sack, -0.2);
  drawSantaUpper(-1, 9 + 4 * s.arm, s.arm, Math.abs(gal));
  ctx.beginPath(); ctx.moveTo(-25, 23);
  ctx.bezierCurveTo(-27, 12, -25, 5, -18, 5); ctx.lineTo(11, 5);
  ctx.bezierCurveTo(18, 5, 23, 11, 21, 17); ctx.bezierCurveTo(19, 19, 15, 18, 14, 15);
  ctx.lineTo(-14, 15); ctx.bezierCurveTo(-19, 15, -21, 23, -25, 23); ctx.closePath();
  fill(vgrad(23, 5, rgb(0.9, 0.12, 0.16), rgb(0.55, 0.04, 0.08)));
  const gold = rgb(1, 0.8, 0.28);
  ctx.beginPath(); ctx.moveTo(-24, 22); ctx.bezierCurveTo(-21, 22, -19, 15, -14, 15); ctx.lineTo(14, 15); stroke(gold, 1.4);
  starPath(-3, 10, 3, 0); fill(gold);
  ctx.beginPath(); ctx.moveTo(-25, 1.2); ctx.lineTo(19, 1.2); ctx.bezierCurveTo(26, 1.2, 27, 7, 23, 9);
  ctx.moveTo(-14, 1.2); ctx.lineTo(-14, 5); ctx.moveTo(8, 1.2); ctx.lineTo(8, 5); stroke(gold, 1.8, 'round');
  if (s.running) for (let i = 0; i < 4; i++) {
    const k = (t * 3 + i * 0.25) % 1;
    circ(-26 - k * 14, 2 + k * 5, 1.2 * (1 - k)); fill(rgb(1, 1, 1, 0.7));
  }
  ctx.restore();
}

// ---------------- çocuklar ----------------
// Yerel çizim sağa bakar; o = { dir, coat, hat, armF, armB (radyan; -π/2 aşağı), walk, crouch, lean, jump }
function drawKid(x, o) {
  const t = st.t, c = o.crouch || 0, sw = o.sw ?? (o.walk ? Math.sin(t * 10) * 3.5 : 0);
  ctx.save(); ctx.translate(x, ground + (o.jump || 0)); ctx.scale(o.dir * KID_SCALE, KID_SCALE); ctx.rotate(-(o.lean || 0));
  ell(-6, -1.5 - (o.jump || 0), 12, 3); fill(rgb(0.2, 0.3, 0.5, 0.18));
  const arm = (a, front) => {
    const sx = 0.5, sy = 13.5 - c, hx = sx + Math.cos(a) * 6.5, hy = sy + Math.sin(a) * 6.5;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); stroke(front ? o.coat : o.coatDark, 2.8, 'round');
    circ(hx, hy, 1.7); fill(o.mitten);
    return { x: hx, y: hy };
  };
  arm(o.armB ?? -1.4, false);
  // bacaklar
  ctx.beginPath(); ctx.moveTo(-1.5, 7 - c); ctx.lineTo(-1.5 - sw - c * 0.6, 1.2); ctx.moveTo(1.5, 7 - c); ctx.lineTo(1.5 + sw + c * 0.6, 1.2);
  stroke(rgb(0.18, 0.22, 0.38), 2.6, 'round');
  ell(-3.6 - sw - c * 0.6, 0, 4.5, 2.6); fill(rgb(0.15, 0.12, 0.1));
  ell(0 + sw + c * 0.6, 0, 4.5, 2.6); fill(rgb(0.15, 0.12, 0.1));
  // mont
  rrect(-4.8, 6 - c, 9.6, 9.5, 3.5); fill(o.coat);
  rect(-0.4, 6.5 - c, 0.8, 8.5); fill(o.coatDark);
  // atkı
  rrect(-4.2, 14 - c, 8.4, 2.4, 1.2); fill(o.scarf);
  ctx.beginPath(); ctx.moveTo(-3, 15 - c); ctx.lineTo(-5.5, 10.5 - c + Math.sin(t * 5) * 0.6); stroke(o.scarf, 2, 'round');
  // kafa
  circ(0.6, 19.6 - c, 4.2); fill(rgb(1, 0.83, 0.7));
  circ(2.8, 19.2 - c, 0.8); fill(rgb(1, 0.5, 0.5, 0.6));
  circ(2.4, 20.4 - c, 0.55); fill(rgb(0.1, 0.1, 0.1));
  // bere
  ctx.beginPath(); ctx.arc(0.6, 20.2 - c, 4.5, Math.PI * 0.02, Math.PI * 0.98); ctx.closePath(); fill(o.hat);
  rrect(-4, 19.4 - c, 9.2, 1.8, 0.9); fill(rgb(1, 1, 1, 0.9));
  circ(-1.2, 25 - c, 1.7); fill(rgb(1, 1, 1));
  const hand = arm(o.armF ?? -1.4, true);
  if (o.ball) { circ(hand.x + 0.6, hand.y + 0.8, o.ball); fill(rgb(1, 1, 1)); }
  ctx.restore();
  return { x: hand.x * KID_SCALE, y: hand.y * KID_SCALE };
}
const KIDS = {
  a: { coat: rgb(0.2, 0.55, 0.9), coatDark: rgb(0.12, 0.38, 0.68), hat: rgb(0.95, 0.75, 0.15), scarf: rgb(0.9, 0.2, 0.25), mitten: rgb(0.95, 0.75, 0.15) },
  b: { coat: rgb(0.9, 0.35, 0.55), coatDark: rgb(0.7, 0.22, 0.4), hat: rgb(0.3, 0.75, 0.45), scarf: rgb(1, 0.85, 0.3), mitten: rgb(0.3, 0.75, 0.45) },
  c: { coat: rgb(0.35, 0.7, 0.35), coatDark: rgb(0.22, 0.5, 0.24), hat: rgb(0.85, 0.15, 0.2), scarf: rgb(0.25, 0.45, 0.9), mitten: rgb(0.85, 0.15, 0.2) },
  d: { coat: rgb(0.95, 0.6, 0.15), coatDark: rgb(0.75, 0.42, 0.08), hat: rgb(0.45, 0.3, 0.8), scarf: rgb(0.2, 0.7, 0.75), mitten: rgb(0.45, 0.3, 0.8) },
};

// Noel Baba yanından geçerken el salla
function waving(x) {
  const s = santa();
  return st.phase !== 'idle' && s.running && Math.abs(s.x - x) < 50;
}

// Kardan adam yapımı (40 sn'lik döngü)
function snowmanState() {
  const s = st.t % SNOWMAN_PERIOD, sx = snowmanX, cyc = Math.floor(st.t / SNOWMAN_PERIOD);
  const z = { s, cyc, base: 0, mid: 0, head: 0, acc: 0, roll: null, lift: null, held: null,
    a: { x: sx - 16, dir: 1, walk: false, armF: -1.3, armB: -1.4 }, b: { x: sx + 16, dir: -1, armF: -1.3, armB: -1.4 } };
  const baseY = ground + 8.5, midY = baseY + 8.5 + 5, headY = midY + 6 + 3.5;
  z.pos = { baseY, midY, headY };
  if (s < 5) { const k = s / 5; z.roll = { x: sx - 38 + 38 * k, r: 2 + 7 * k, y: ground + 2 + 7 * k }; z.a = { x: z.roll.x - z.roll.r - 5, dir: 1, walk: true, armF: -0.2, armB: -0.3, lean: 0.12 }; }
  else {
    z.base = 9;
    if (s < 6) { const k = s - 5; z.a = { x: lerp(sx - 14, sx - 40, k), dir: 1, walk: true, armF: -1.2, armB: -1.4 }; }
    else if (s < 10) { const k = (s - 6) / 4; z.roll = { x: sx - 40 + 16 * k, r: 2 + 4.5 * k, y: ground + 2 + 4.5 * k }; z.a = { x: z.roll.x - z.roll.r - 5, dir: 1, walk: true, armF: -0.2, armB: -0.3, lean: 0.12 }; }
    else if (s < 11.5) { const k = smooth((s - 10) / 1.5); z.lift = { x: lerp(sx - 24, sx, k), y: lerp(ground + 6.5, midY, k) + Math.sin(k * Math.PI) * 10, r: 6.5 }; z.a = { x: sx - 15, dir: 1, armF: lerp(0, 1.2, k), armB: lerp(-0.2, 1.1, k) }; }
    else z.mid = 6.5;
  }
  if (s >= 11.5 && s < 14) { const k = (s - 11.5) / 2.5; z.held = { r: 1 + 3.5 * k }; z.b = { x: sx + 16, dir: -1, armF: 0.1, armB: 0.0 }; }
  else if (s >= 14 && s < 15) { const k = smooth(s - 14); z.lift = { x: lerp(sx + 9, sx, k), y: lerp(ground + 13, headY, k) + Math.sin(k * Math.PI) * 6, r: 4.5 }; z.b = { x: sx + 14, dir: -1, armF: lerp(0.1, 1.3, k), armB: lerp(0, 1.2, k) }; }
  else if (s >= 15) {
    z.head = 4.5;
    z.acc = Math.min(6, Math.floor((s - 15) / 0.5) + 1);
    if (s < 18) z.b = { x: sx + 13, dir: -1, armF: 0.6 + Math.sin(s * 8) * 0.4, armB: -1.2 };
  }
  if (s >= 18 && s < 20) {
    const j = Math.abs(Math.sin((s - 18) * Math.PI * 2)) * 5;
    z.a = { x: sx - 16, dir: 1, armF: 1.3, armB: 1.5, jump: j }; z.b = { x: sx + 16, dir: -1, armF: 1.3, armB: 1.5, jump: j };
  }
  if (s >= 36) { z.base = z.mid = z.head = 0; z.acc = 0; const k = (s - 36) / 4; z.a = { x: lerp(sx - 16, sx - 46, k), dir: -1, walk: k < 1, armF: -1.3, armB: -1.4 }; }
  return z;
}
function drawSnowball(x, y, r) {
  circ(x, y, r); fill(vgrad(y + r, y - r, rgb(1, 1, 1), rgb(0.8, 0.86, 0.97)));
  circ(x - r * 0.3, y + r * 0.3, r * 0.3); fill(rgb(1, 1, 1, 0.8));
}
function drawSnowman(z) {
  const sx = snowmanX, { baseY, midY, headY } = z.pos;
  if (z.base) drawSnowball(sx, baseY, z.base);
  if (z.mid) {
    drawSnowball(sx, midY, z.mid);
    if (z.acc >= 3) for (const dy of [2.5, -0.5, -3.5]) { circ(sx + 0.6, midY + dy, 0.8); fill(rgb(0.12, 0.12, 0.12)); }
    if (z.acc >= 4) {
      ctx.beginPath(); ctx.moveTo(sx - 5.5, midY + 1); ctx.lineTo(sx - 13, midY + 6); ctx.moveTo(sx - 10.5, midY + 4.5); ctx.lineTo(sx - 12, midY + 8);
      ctx.moveTo(sx + 5.5, midY + 1); ctx.lineTo(sx + 13, midY + 5 + Math.sin(st.t * 3) * 1.2); stroke(rgb(0.4, 0.25, 0.12), 1.2, 'round');
    }
  }
  if (z.head) {
    const hop = Math.sin(st.hatHop * Math.PI) * 6;
    drawSnowball(sx, headY, z.head);
    if (z.acc >= 1) { circ(sx - 1.6, headY + 1, 0.7); fill(rgb(0.1, 0.1, 0.1)); circ(sx + 1.6, headY + 1, 0.7); fill(rgb(0.1, 0.1, 0.1)); }
    if (z.acc >= 2) { ctx.beginPath(); ctx.moveTo(sx, headY + 0.4); ctx.lineTo(sx, headY - 1); ctx.lineTo(sx + 6, headY - 0.6); ctx.closePath(); fill(rgb(1, 0.5, 0.1)); }
    if (z.acc >= 5) { rrect(sx - 5, headY - 5.2, 10, 2.2, 1); fill(rgb(0.85, 0.15, 0.2)); rrect(sx + 2, headY - 9, 2.2, 5, 1); fill(rgb(0.85, 0.15, 0.2)); }
    if (z.acc >= 6) { rect(sx - 5, headY + 3.6 + hop, 10, 1.4); fill(rgb(0.1, 0.1, 0.12)); rect(sx - 3.3, headY + 4.8 + hop, 6.6, 5.5); fill(rgb(0.1, 0.1, 0.12)); rect(sx - 3.3, headY + 5.4 + hop, 6.6, 1); fill(rgb(0.85, 0.15, 0.2)); }
  }
}
function drawSnowmanScene() {
  const z = snowmanState(), sx = snowmanX;
  drift(sx, 44, 3);
  if (z.roll) {   // yuvarlanan kartopu (izi ile)
    ctx.beginPath(); ctx.moveTo(sx - 40, ground + 0.6); ctx.lineTo(z.roll.x, ground + 0.6); stroke(rgb(0.78, 0.84, 0.95, 0.6), 2, 'round');
    drawSnowball(z.roll.x, z.roll.y, z.roll.r);
    const a = -st.t * 4;
    circ(z.roll.x + Math.cos(a) * z.roll.r * 0.55, z.roll.y + Math.sin(a) * z.roll.r * 0.55, 0.7); fill(rgb(0.7, 0.78, 0.9));
  }
  drawSnowman(z);
  for (const [k, kid] of [['a', z.a], ['b', z.b]]) {
    const o = { ...KIDS[k], ...kid };
    if (waving(kid.x)) { o.armF = 1.2 + Math.sin(st.t * 12) * 0.5; o.jump = Math.abs(Math.sin(st.t * 8)) * 3; }
    const hand = drawKid(kid.x, o);
    if (k === 'b' && z.held) drawSnowball(kid.x + hand.x * o.dir, ground + hand.y, z.held.r);
  }
  if (z.lift) drawSnowball(z.lift.x, z.lift.y, z.lift.r);
  return z;
}

// ---------------- Kartopu savaşı: 5 senaryo ----------------
// İki çocuk (C ve D) sırayla birbirini kovalar. Her turda kovalayan sonunda isabet ettirir;
// kartopunu yiyen döner ve bir sonraki turda o kovalar (yön her turda değişir).
// Konumlar "v" ekseninde verilir: x = fightX + d * v (d = turun yönü). Her tur aynı noktalarda
// başlar/biter (kaçan -A → A+G, kovalayan -A-G → A), böylece turlar kesintisiz birbirine bağlanır.
// Senaryolar: 1) koşarken atış  2) eğilip kurtulma  3) köşede karşılıklı atışma
//             4) kaçarken kayıp düşme  5) dev kartopu
function fightScenarios(A, G) {
  const L = 2 * A + G;
  return [
    { name: 'kosarken', dur: 6.6,
      R: [[0, -A], [0.7, -A], [5.3, A + G]], Rf: [[0, -1], [0.45, 1], [6.1, -1]],
      C: [[0, -A - G], [0.95, -A - G], [2.5, -A - G + 0.3 * L], [3.15, -A - G + 0.3 * L + 3], [5.0, A]], Cf: [[0, 1]],
      Ra: [['startle', 0, 0.6], ['dodge', 2.55, 3.05], ['hit', 5.0, 5.65], ['shake', 5.65, 6.5]],
      Ca: [['scoop', 0, 0.95], ['scoop', 2.5, 3.15], ['cheer', 5.2, 6.2]],
      throws: [{ by: 'C', at: 2.2, fly: 0.55, res: 'dodge' }, { by: 'C', at: 4.55, fly: 0.45, res: 'hit' }] },
    { name: 'egilme', dur: 8.2,
      R: [[0, -A], [0.6, -A], [2.3, -A + 0.4 * L], [3.7, -A + 0.4 * L], [6.4, A + G]], Rf: [[0, -1], [0.4, 1], [2.35, -1], [3.75, 1], [7.7, -1]],
      C: [[0, -A - G], [0.9, -A - G], [2.5, -A + 0.4 * L - G], [4.45, -A + 0.4 * L - G], [6.3, A]], Cf: [[0, 1]],
      Ra: [['startle', 0, 0.6], ['taunt', 2.4, 2.95], ['duck', 3.0, 3.65], ['hit', 6.55, 7.25], ['shake', 7.25, 8.1]],
      Ca: [['scoop', 0, 0.9], ['scoop', 3.6, 4.4], ['cheer', 6.7, 7.8]],
      throws: [{ by: 'C', at: 2.95, fly: 0.5, res: 'over' }, { by: 'C', at: 6.1, fly: 0.45, res: 'hit' }] },
    { name: 'atisma', dur: 9.7,
      R: [[0, -A], [0.6, -A], [3.3, A + G]], Rf: [[0, -1], [0.4, 1], [3.4, -1]],
      C: [[0, -A - G], [0.9, -A - G], [3.6, A]], Cf: [[0, 1]],
      Ra: [['startle', 0, 0.6], ['dodge', 4.15, 4.65], ['scoop', 4.7, 5.4], ['hit', 8.05, 8.75], ['shake', 8.75, 9.6]],
      Ca: [['scoop', 0, 0.9], ['duck', 5.95, 6.6], ['scoop', 6.55, 7.25], ['cheer', 8.2, 9.3]],
      throws: [{ by: 'C', at: 3.9, fly: 0.5, res: 'dodge' }, { by: 'R', at: 5.75, fly: 0.5, res: 'over' },
               { by: 'C', at: 7.55, fly: 0.5, res: 'hit' }] },
    { name: 'kayma', dur: 7.0,
      R: [[0, -A], [0.6, -A], [3.3, A + G - 16], [3.75, A + G]], Rf: [[0, -1], [0.4, 1], [6.3, -1]],
      C: [[0, -A - G], [0.9, -A - G], [3.9, A]], Cf: [[0, 1]],
      Ra: [['startle', 0, 0.6], ['slip', 3.3, 3.75, 'in'], ['down', 3.75, 5.2, 'none'], ['getup', 5.2, 6.0, 'out'], ['shake', 6.0, 6.8]],
      Ca: [['scoop', 0, 0.9], ['cheer', 4.6, 5.7]],
      throws: [{ by: 'C', at: 4.1, fly: 0.4, res: 'hit', down: true }] },
    { name: 'dev', dur: 9.2,
      R: [[0, -A], [0.6, -A], [3.2, A + G]], Rf: [[0, -1], [0.4, 1], [3.3, -1], [5.95, 1], [8.5, -1]],
      C: [[0, -A - G], [0.9, -A - G], [3.6, A]], Cf: [[0, 1]],
      Ra: [['startle', 0, 0.6], ['taunt', 3.3, 5.7], ['panic', 5.95, 6.45], ['fall', 6.45, 6.85, 'in'], ['down', 6.85, 7.7, 'none'],
           ['getup', 7.7, 8.4, 'out'], ['shake', 8.4, 9.1]],
      Ca: [['bigscoop', 3.7, 5.4], ['lift', 5.4, 5.85, 'in'], ['cheer', 6.6, 7.8]],
      throws: [{ by: 'C', at: 5.85, fly: 0.6, res: 'hit', big: true }] },
  ];
}
const FIGHT_SCENARIOS = 5;

// Monoton kübik geçiş: anahtar karelerden geçer, aşma yapmaz, beklemelerde durur
function track(keys, s) {
  const n = keys.length;
  if (s <= keys[0][0]) return keys[0][1];
  if (s >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0; while (s > keys[i + 1][0]) i++;
  const sec = (j) => (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0]);
  const tan = (j) => {
    if (j === 0 || j === n - 1) return 0;
    const a = sec(j - 1), b = sec(j);
    return a * b <= 0 ? 0 : 2 / (1 / a + 1 / b);
  };
  const [t0, v0] = keys[i], [t1, v1] = keys[i + 1], h = t1 - t0, u = (s - t0) / h;
  const m0 = tan(i) * h, m1 = tan(i + 1) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1;
}
function step(keys, s) { let v = keys[0][1]; for (const [t, x] of keys) if (s >= t) v = x; return v; }

function fightRoundAt(t) {
  const sc = fightScenarios(chaseA, fightGap);
  const cyc = 2 * sc.reduce((a, b) => a + b.dur, 0);
  const n = Math.floor(t / cyc);
  let r = t - n * cyc, i = 0;
  while (r >= sc[i % FIGHT_SCENARIOS].dur) { r -= sc[i % FIGHT_SCENARIOS].dur; i++; }
  const d = i % 2 === 0 ? 1 : -1;
  return { idx: n * 10 + i, s: r, d, sc: sc[i % FIGHT_SCENARIOS], scIdx: i % FIGHT_SCENARIOS,
           chaserKey: d === 1 ? 'c' : 'd', runnerKey: d === 1 ? 'd' : 'c' };
}
function kidTrack(rd, who, s) {
  const sc = rd.sc;
  return fightX + rd.d * track(who === 'R' ? sc.R : sc.C, s);
}

const bump = (k) => Math.sin(Math.PI * clamp(k, 0, 1));
function blendPose(p, q, w) { for (const k in q) p[k] = p[k] === undefined ? q[k] : lerp(p[k], q[k], w); return p; }

// Bir çocuğun o anki duruşu: koşu adımları konumdan türetilir (ayak kaymaz), üstüne eylemler biner
function kidPose(rd, who, s, t) {
  const sc = rd.sc, x = kidTrack(rd, who, s);
  const vel = (kidTrack(rd, who, s + 0.03) - kidTrack(rd, who, s - 0.03)) / 0.06;
  const faceRel = step(who === 'R' ? sc.Rf : sc.Cf, s), face = rd.d * faceRel;
  const speed = Math.abs(vel), amt = clamp((speed - 6) / 55, 0, 1);
  const ph = x * 0.29, fwd = vel * face >= 0 ? 1 : -1;
  const p = {
    x, face, speed,
    sw: Math.sin(ph) * 3.8 * amt * fwd,
    jump: Math.abs(Math.cos(ph)) * 2.2 * amt,
    lean: fwd > 0 ? (0.05 + 0.16 * amt) * amt : -0.08 * amt,
    armF: -1.42 + Math.sin(ph) * 0.95 * amt,
    armB: -1.5 - Math.sin(ph) * 0.95 * amt,
    crouch: Math.sin(t * 2.3 + (who === 'R' ? 0 : 1.7)) * 0.3 * (1 - amt),   // nefes
    dx: 0, ball: 0,
  };
  const acts = (who === 'R' ? sc.Ra : sc.Ca).slice();
  for (const th of sc.throws) if (th.by === who) acts.push([th.big ? 'bigthrow' : 'throw', th.at - (th.big ? 0.45 : 0.4), th.at + 0.45, 'both', th]);
  // Elde kartopu: toplama bitince ele alınır, atınca çıkar
  let holding = 0;
  const evs = [];
  for (const [a, t0, t1] of acts) if (a === 'scoop') evs.push([t0 + 0.6 * (t1 - t0), 1.9]);
  for (const th of sc.throws) if (th.by === who) evs.push([th.at, 0]);
  evs.sort((a, b) => a[0] - b[0]);
  for (const [te, v] of evs) if (s >= te) holding = v;
  p.ball = holding;

  for (const [a, t0, t1, bl = 'both', th] of acts) {
    if (s < t0 || s > t1) continue;
    const D = t1 - t0, k = (s - t0) / D, e = 0.16;
    const wIn = bl === 'both' || bl === 'in' ? clamp((s - t0) / e, 0, 1) : 1;
    const wOut = bl === 'both' || bl === 'out' ? clamp((t1 - s) / e, 0, 1) : 1;
    const w = smooth(Math.min(wIn, wOut));
    const q = {};
    switch (a) {
      case 'startle':    // arkaya bakıp irkilir
        Object.assign(q, { lean: -0.18, armF: 1.0, armB: 1.3, jump: 3 * bump(k * 2) }); break;
      case 'scoop': {    // eğilip kar toplar, avuçlarıyla sıkıştırır
        const down = smooth(clamp(k / 0.3, 0, 1)) * (1 - smooth(clamp((k - 0.72) / 0.28, 0, 1)));
        Object.assign(q, { crouch: 6 * down, lean: 0.5 * down, sw: 0, jump: 0 });
        if (k < 0.72) { q.armF = -0.72 + Math.sin(t * 17) * 0.14; q.armB = -0.88 + Math.sin(t * 17 + 1.5) * 0.12; }
        else { q.armF = 0.05 + Math.sin(t * 16) * 0.2; q.armB = 0.15 - Math.sin(t * 16) * 0.2; }
        break;
      }
      case 'bigscoop': { // dev kartopunu yerde yuvarlayarak büyütür
        const roll = Math.sin(t * 5);
        Object.assign(q, { crouch: 5, lean: 0.38, sw: roll * 2.2, armF: -0.45 + roll * 0.15, armB: -0.55 + roll * 0.15, dx: roll * 3, jump: 0 });
        break;
      }
      case 'lift':       // dev topu başının üstüne kaldırır (zorlanarak)
        Object.assign(q, { crouch: 5 * (1 - smooth(k)), lean: lerp(0.4, -0.15, smooth(k)), armF: lerp(-0.4, 1.75, smooth(k)),
                           armB: lerp(-0.5, 1.85, smooth(k)), sw: Math.sin(t * 30) * 0.4, ball: 5.2 });
        break;
      case 'throw': {    // geriye kurulur, öne adım atar, kolu savurur, takip hareketi
        const at = th.at, r = s - at;
        if (r < 0) { const u = smooth(clamp((r + 0.4) / 0.38, 0, 1)); Object.assign(q, { armF: lerp(p.armF, 2.65, u), armB: lerp(p.armB, -0.3, u), lean: -0.16 * u, crouch: 1.2 * u, dx: -2 * u }); }
        else if (r < 0.12) { const u = r / 0.12; Object.assign(q, { armF: lerp(2.65, -0.15, u), armB: lerp(-0.3, -2.0, u), lean: lerp(-0.16, 0.26, u), crouch: 1.2, dx: lerp(-2, 4, u) }); }
        else { const u = smooth((r - 0.12) / 0.33); Object.assign(q, { armF: lerp(-0.15, p.armF, u), armB: lerp(-2.0, p.armB, u), lean: lerp(0.26, p.lean, u), crouch: 1.2 * (1 - u), dx: 4 * (1 - u) }); }
        break;
      }
      case 'bigthrow': {
        const at = th.at, r = s - at;
        if (r < 0) { const u = smooth(clamp((r + 0.45) / 0.43, 0, 1)); Object.assign(q, { armF: lerp(1.75, 2.35, u), armB: lerp(1.85, 2.45, u), lean: lerp(-0.15, -0.3, u), ball: 5.2, crouch: 1.5 * u }); }
        else if (r < 0.15) { const u = r / 0.15; Object.assign(q, { armF: lerp(2.35, 0.1, u), armB: lerp(2.45, 0.2, u), lean: lerp(-0.3, 0.35, u), ball: 0, dx: 5 * u }); }
        else { const u = smooth((r - 0.15) / 0.3); Object.assign(q, { armF: lerp(0.1, p.armF, u), armB: lerp(0.2, p.armB, u), lean: lerp(0.35, 0, u), ball: 0, dx: 5 * (1 - u) }); }
        break;
      }
      case 'dodge':      // yana/geriye sıçrayıp kaçar
        Object.assign(q, { jump: 11 * bump(k), crouch: 2.5 * (1 - bump(k)), armF: 1.2, armB: 1.5, lean: -0.15, sw: 2.5 * bump(k), dx: -6 * bump(k) * faceRel * (who === 'R' ? 1 : -1) });
        break;
      case 'duck':       // çömelir, elleriyle başını korur
        Object.assign(q, { crouch: 7.5, lean: 0.3, armF: 2.05, armB: 1.75, sw: 1.5, jump: 0 }); break;
      case 'taunt':      // dil çıkarır gibi zıplayıp el sallar
        Object.assign(q, { jump: Math.abs(Math.sin(t * 7)) * 4, armF: 1.45 + Math.sin(t * 13) * 0.5, armB: -2.4, lean: -0.05 * Math.sin(t * 7), sw: 0 }); break;
      case 'panic':      // dev topu görünce panik
        Object.assign(q, { jump: Math.abs(Math.sin(t * 13)) * 3, armF: 1.75 + Math.sin(t * 22) * 0.3, armB: 2.0 + Math.sin(t * 22 + 1) * 0.3, lean: -0.2 }); break;
      case 'hit':        // kartopunu yer: sarsılır, geri sendeler
        Object.assign(q, { lean: -0.42 * Math.exp(-3.5 * k) * Math.cos(k * 6), armF: lerp(1.7, p.armF, smooth(k)), armB: lerp(2.1, p.armB, smooth(k)),
                           dx: -6 * bump(k), sw: 2 * bump(k), jump: 2 * bump(k * 2) }); break;
      case 'shake':      // üstündeki karı silkeler
        Object.assign(q, { armF: 1.5 + Math.sin(t * 21) * 0.4, armB: 1.15 + Math.sin(t * 21 + 2) * 0.4, lean: Math.sin(t * 15) * 0.07, crouch: 0.6 * Math.abs(Math.sin(t * 15)) }); break;
      case 'cheer':      // sevinçten zıplar
        Object.assign(q, { jump: Math.abs(Math.sin(k * Math.PI * 3)) * 6, armF: 1.9 + Math.sin(t * 15) * 0.3, armB: 1.95 + Math.sin(t * 15 + 1) * 0.3, lean: 0, sw: 0 }); break;
      case 'slip':       // buzda ayağı kayar, geriye devrilir
        Object.assign(q, { lean: lerp(0, -0.75, k * k), sw: 4.5 * smooth(k), armF: 1.6 + Math.sin(t * 25) * 0.5, armB: 2.0 + Math.sin(t * 25 + 2) * 0.5, jump: 3 * bump(k), crouch: 2 * k }); break;
      case 'fall':       // dev topla devrilir
        Object.assign(q, { lean: lerp(-0.2, -1.25, smooth(k)), armF: 1.8, armB: 2.2, crouch: 2 * k, dx: -8 * smooth(k), jump: 3 * bump(k) }); break;
      case 'down':       // sırtüstü karda yatar, kollarını oynatır
        Object.assign(q, { lean: -1.25, crouch: 2, armF: 0.6 + Math.sin(t * 3) * 0.35, armB: 0.9 + Math.sin(t * 3 + 1) * 0.35, sw: Math.sin(t * 3) * 1.5, jump: 0,
                           dx: sc.name === 'dev' ? -8 : 0 }); break;
      case 'getup':      // önce oturur, sonra kalkar
        Object.assign(q, { lean: lerp(-1.25, 0, smooth(k)), crouch: 6 * bump(k) + 2 * (1 - k), armF: lerp(0.6, -0.9, smooth(k)), armB: lerp(0.9, -1.0, smooth(k)), jump: 0,
                           dx: sc.name === 'dev' ? -8 * (1 - smooth(k)) : 0 }); break;
    }
    blendPose(p, q, w);
  }
  return p;
}

// Uçan kartoplarının yolu (atanın elinden hedefe ya da hedefin ötesine)
function throwPath(rd, th) {
  const from = th.by, to = from === 'R' ? 'C' : 'R';
  const fx = kidTrack(rd, from, th.at), tx = kidTrack(rd, to, th.at + th.fly);
  const dir = Math.sign(tx - fx) || 1;
  const a = { x: fx + dir * 8, y: ground + (th.big ? 34 : 26) };
  let b, h;
  if (th.res === 'hit') { b = { x: tx - dir * 2, y: ground + (th.down ? 5 : th.big ? 14 : 17) }; h = Math.abs(tx - fx) * 0.16 + 6; }
  else if (th.res === 'over') { b = { x: tx + dir * 48, y: ground + 1 }; h = Math.abs(tx - fx) * 0.22 + 18; }
  else { b = { x: tx + dir * 34, y: ground + 1 }; h = Math.abs(tx - fx) * 0.18 + 10; }
  return { a, b, h, r: th.big ? 6.5 : 2.2 };
}

function fightState(t = st.t) {
  const rd = fightRoundAt(t), s = rd.s;
  const R = kidPose(rd, 'R', s, t), Cp = kidPose(rd, 'C', s, t);
  const runner = { ...R, x: R.x, dir: R.face, key: rd.runnerKey }, chaser = { ...Cp, x: Cp.x, dir: Cp.face, key: rd.chaserKey };
  const balls = [];
  for (const th of rd.sc.throws) {
    if (s >= th.at && s < th.at + th.fly) {
      const k = (s - th.at) / th.fly, P = throwPath(rd, th);
      balls.push({ x: lerp(P.a.x, P.b.x, k), y: lerp(P.a.y, P.b.y, k) + Math.sin(k * Math.PI) * P.h, r: P.r });
    }
  }
  // dev top yerde yuvarlanırken
  let big = null;
  const bs = rd.sc.Ca.find((a) => a[0] === 'bigscoop');
  if (bs && s >= bs[1] && s < bs[2]) {
    const r = lerp(1.8, 6.5, smooth((s - bs[1]) / (bs[2] - bs[1])));
    big = { x: chaser.x + chaser.dir * (11 + r * 0.6) + (chaser.dx || 0) * chaser.dir, y: ground + r, r };
  }
  const C = rd.chaserKey === 'c' ? chaser : runner, D = rd.chaserKey === 'c' ? runner : chaser;
  return { idx: rd.idx, s, rd, scenario: rd.sc.name, C, D, runner, chaser, balls, big };
}
function drawFight() {
  const f = fightState();
  if (f.big) drawSnowball(f.big.x, f.big.y, f.big.r);
  for (const who of [f.runner, f.chaser]) {
    const o = { ...KIDS[who.key], ...who };
    if (waving(who.x) && who.speed < 10 && !o.ball) { o.armF = 1.2 + Math.sin(st.t * 12) * 0.5; }
    drawKid(who.x + (who.dx || 0) * who.dir, o);
  }
  for (const b of f.balls) drawSnowball(b.x, b.y, b.r);
}
function updateFight() {
  const f = fightState(), rd = f.rd, base = rd.idx * 10;
  if (st.fightDone >= (rd.idx + 1) * 10 || st.fightDone < base - 20) st.fightDone = base - 1;   // zaman geri sarıldıysa
  const evs = [];
  rd.sc.throws.forEach((th, i) => evs.push({ id: base + 1 + i, at: th.at + th.fly, th }));
  const slip = rd.sc.Ra.find((a) => a[0] === 'slip');
  if (slip) evs.push({ id: base + 8, at: slip[1] + 0.1, slip: true });
  evs.push({ id: base, at: 0.35, start: true });
  evs.sort((a, b) => a.at - b.at || a.id - b.id);
  for (const e of evs) {
    if (f.s < e.at || st.fightDone >= e.id) continue;
    st.fightDone = Math.max(st.fightDone, e.id);
    if (e.start) { if (rd.idx % 2 === 1) st.kidBubble = { text: pickMessage('kidsTag'), life: 1, x: f.chaser.x }; continue; }
    if (e.slip) { st.kidBubble = { text: pickMessage('kidsSlip'), life: 1, x: f.runner.x }; continue; }
    const P = throwPath(rd, e.th);
    if (e.th.res === 'hit') {
      burst(P.b.x, P.b.y, e.th.big ? 34 : 14, e.th.big ? 2.4 : 1.6, ['rgba(255,255,255,1)', 'rgba(220,232,255,1)']);
      const victim = e.th.by === 'R' ? f.chaser : f.runner;
      st.kidBubble = { text: pickMessage(e.th.big ? 'kidsBig' : 'kidsFight'), life: 1, x: victim.x };
    } else {
      burst(P.b.x, P.b.y, 8, 1.1, ['rgba(255,255,255,1)']);
      const dodger = e.th.by === 'R' ? f.chaser : f.runner;
      if (rd.idx % 2 === 0) st.kidBubble = { text: pickMessage('kidsMiss'), life: 1, x: dodger.x };
    }
  }
}

// ---------------- parçacıklar / balonlar ----------------
function burst(x, y, count, speed, colors) {
  for (let i = 0; i < count; i++) {
    const a = rnd(0, TAU), s = rnd(0.4, speed) * 60;
    st.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, color: (colors || PALETTE)[Math.floor(Math.random() * (colors || PALETTE).length)], size: rnd(1.3, 2.8) });
  }
}
function bubble(str, x, y, alpha, size = 11) {
  const font = `600 ${size}px ${FONT}`, w = measure(str, font) + 16, h = size + 9;
  let bx = clamp(x - w / 2, 2, W - w - 2);
  ctx.save(); ctx.globalAlpha = alpha;
  rrect(bx, y, w, h, 9); fill(rgb(0, 0, 0, 0.6));
  text(str, bx + 8, y + 5.5, font, '#fff');
  ctx.restore();
}
function wrapLines(str, font, maxW) {
  const words = str.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (measure(t, font) > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}
const wishRect = () => ({ x: clamp(houseX + 130, 4, W - 294), y: ground + 58, w: 290, h: 135 });
function drawWishCard() {
  const w = st.wish; if (!w) return;
  const r = wishRect(), k = w.k, c1 = 1.7, e = 1 + (c1 + 1) * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2), sc = 0.6 + 0.4 * e;
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 2);
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(sc, sc); ctx.translate(-(r.x + r.w / 2), -(r.y + r.h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 12 * DPR; ctx.shadowOffsetY = 3 * DPR;
  rrect(r.x, r.y, r.w, r.h, 16); fill(vgrad(r.y + r.h, r.y, rgb(0.62, 0.06, 0.14), rgb(0.32, 0.02, 0.08)));
  ctx.shadowColor = 'transparent';
  rrect(r.x, r.y, r.w, r.h, 16); stroke(rgb(1, 0.82, 0.3), 2);
  for (const [dx, dy] of [[14, 14], [r.w - 14, 14], [14, r.h - 14], [r.w - 14, r.h - 14]]) { starPath(r.x + dx, r.y + dy, 5, st.t * 0.5); fill(rgb(1, 1, 1, 0.25)); }
  ctx.restore();
  // metin ölçeklenmeden, kart açıldıktan sonra çizilir
  if (k > 0.6) {
    const a = Math.min(1, (k - 0.6) / 0.4), cx = r.x + r.w / 2;
    ctx.save(); ctx.globalAlpha = a;
    text('🎁 Yeni Yıl Dileğin', cx, r.y + r.h - 26, `700 14px ${FONT}`, rgb(1, 0.85, 0.35), 'center');
    const font = `500 13px ${FONT}`, lines = wrapLines(w.text, font, r.w - 40);
    const lh = 18, top = r.y + r.h / 2 + (lines.length - 1) * lh / 2 - 6;
    lines.forEach((ln, i) => text(ln, cx, top - i * lh, font, '#fff', 'center'));
    text('kapatmak için tıkla', cx, r.y + 9, `9px ${FONT}`, 'rgba(255,255,255,0.5)', 'center');
    ctx.restore();
  }
}
function countdown() {
  const now = new Date();
  if (now.getMonth() === 0 && now.getDate() === 1) return '🎉 Mutlu Yıllar!';
  const ny = new Date(now.getFullYear() + 1, 0, 1), ms = ny - now;
  return `🎄 Yılbaşına ${Math.floor(ms / 864e5)} gün ${Math.floor(ms / 36e5) % 24} saat`;
}

// ---------------- teslimat akışı ----------------
const DUR = { pick: PICK, run: RUN, toss: TOSS, cheer: CHEER, back: BACK };
const NEXT = { pick: 'run', run: 'toss', toss: 'cheer', cheer: 'back', back: 'idle' };
function requestDelivery() {
  st.shake = 1;
  const tc = toWorld({ x: CX, y: 150 });
  burst(tc.x, tc.y, 26, 2.4);
  // Bir tıklama = bir gidiş-dönüş. Noel Baba yoldayken yapılan tıklamalar sıraya alınmaz.
  if (st.phase === 'idle') {
    st.pending = 1; st.treeToast = { text: pickMessage('treeSend'), life: 1 };
    startDelivery();
  } else st.treeToast = { text: pickMessage('treeBusy'), life: 1 };
  play('tink');
}
function startDelivery() {
  st.pending = Math.max(0, st.pending - 1);
  st.phase = 'pick'; st.pt = 0; st.kidsWaved = false;
  st.santaBubble = { text: pickMessage('santaDepart'), life: 1 };
  play('jingle');
}
function enterPhase(p) {
  st.phase = p; st.pt = 0;
  if (p === 'toss') play('whoosh');
  if (p === 'cheer') {
    st.houseGlow = 1; st.giftReady = true; st.deliveries++;
    burst(chimneyTop.x, chimneyTop.y, 70, 3.5);
    st.santaBubble = { text: pickMessage('santaDeliver'), life: 1 };
    st.houseBubble = { text: pickMessage('houseDelivered'), life: 1 };
    play('bell');
  }
}

// ---------------- güncelleme ----------------
function update(dt) {
  st.t += dt;
  if (st.phase !== 'idle') {
    st.pt += dt;
    if (st.pt >= DUR[st.phase]) enterPhase(NEXT[st.phase]);
  }
  const f60 = dt * 60;
  st.shake *= Math.pow(0.92, f60); st.starBoost *= Math.pow(0.95, f60); st.houseGlow *= Math.pow(0.985, f60);
  st.santaJump = Math.max(0, st.santaJump - 0.03 * f60); st.hatHop = Math.max(0, st.hatHop - 0.03 * f60);
  if (st.wish && st.wish.k < 1) st.wish.k = Math.min(1, st.wish.k + 0.06 * f60);
  if (S.snow) for (const fl of st.flakes) {
    fl.y -= fl.v * dt; fl.x += Math.sin(st.t * 1.5 + fl.d) * 18 * dt;
    if (fl.y < ground - 2) Object.assign(fl, newFlake(false));
  }
  st.puffTimer += dt;
  if (st.puffTimer > 0.35 && !st.giftReady) { st.puffTimer = 0; st.puffs.push({ x: chimneyTop.x, y: chimneyTop.y + 3, r: rnd(3, 5), life: 1, d: rnd(-0.2, 0.2) }); }
  for (const p of st.puffs) { p.y += 27 * dt; p.x += (p.d + Math.sin(st.t) * 0.1) * f60; p.r += 0.06 * f60; p.life -= 0.007 * f60; }
  st.puffs = st.puffs.filter((p) => p.life > 0 && p.y < H);
  for (const s of st.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy -= 180 * dt; s.life -= 0.9 * dt; }
  st.sparks = st.sparks.filter((s) => s.life > 0);
  for (const [key, rate] of [['treeToast', 0.72], ['santaBubble', 0.48], ['houseBubble', 0.36], ['kidBubble', 0.7], ['snowmanBubble', 0.6]]) {
    if (st[key]) { st[key].life -= rate * dt; if (st[key].life <= 0) st[key] = null; }
  }
  // kardan adam olayları
  const z = snowmanState();
  if (z.s >= 18 && st.snowmanCheered !== z.cyc) { st.snowmanCheered = z.cyc; st.snowmanBubble = { text: pickMessage('snowmanDone'), life: 1 }; burst(snowmanX, ground + 40, 20, 1.8); }
  if (z.s >= 36 && st.snowmanPoofed !== z.cyc) { st.snowmanPoofed = z.cyc; burst(snowmanX, ground + 18, 40, 2.2, ['rgba(255,255,255,1)', 'rgba(225,235,255,1)']); }
  updateFight();
  // Noel Baba geçerken çocuklar seslensin (teslimat başına bir kez)
  if (st.phase === 'run' && !st.kidsWaved && Math.abs(santa().x - fightX) < 40) {
    st.kidsWaved = true; st.kidBubble = { text: pickMessage('kidsSeeSanta'), life: 1, x: fightX };
  }
}

// ---------------- çizim ----------------
function draw() {
  ctx.setTransform(DPR, 0, 0, -DPR, 0, H * DPR);   // y yukarı
  ctx.clearRect(0, 0, W, H);
  if (layout.hasBar) drawDockSnow();
  drawHouse();
  drift(houseX + 50, 150, 4.5);
  drawGiftsUnderTree();
  drawTree();
  drift(treeX + TW * TREE_SCALE / 2, 120, 3.5);
  drawSnowmanScene();
  drawFight();
  drawSleigh();
  const fg = flyingGift();
  if (fg) drawGiftBox(fg.x, fg.y, 10 * (1 - fg.k * 0.3), fg.k * 7);
  if (st.giftReady) {
    const g = giftIconPos();
    glow(g.x, g.y, rgb(1, 0.85, 0.3), 22 + 3 * Math.sin(st.t * 5), 0.55);
    drawGiftBox(g.x, g.y, 15, Math.sin(st.t * 2.5) * 0.12);
    for (let i = 0; i < 3; i++) { const a = st.t * 2 + i * 2.09; starPath(g.x + Math.cos(a) * 15, g.y + Math.sin(a) * 11, 2.6, st.t); fill(rgb(1, 1, 0.8, 0.9)); }
  }
  for (const p of st.puffs) { circ(p.x, p.y, p.r); fill(rgb(0.9, 0.9, 0.95, 0.45 * p.life)); }
  if (S.snow) { ctx.fillStyle = rgb(1, 1, 1, 0.8); for (const f of st.flakes) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill(); } }
  for (const s of st.sparks) { glow(s.x, s.y, s.color, s.size * 3, s.life * 0.7); circ(s.x, s.y, s.size / 2); fill(s.color.replace(/[\d.]+\)$/, `${s.life})`)); }
  // balonlar
  const sw = starWorld(), a = (b) => Math.min(1, b.life * 3);
  if (st.treeToast) bubble(st.treeToast.text, sw.x, sw.y + 18, a(st.treeToast));
  else if (st.hoverTree) bubble(countdown(), sw.x, sw.y + 18, 1);
  const s = santa();
  if (st.santaBubble) bubble(st.santaBubble.text, s.x, ground + s.y + 46, a(st.santaBubble));
  if (st.houseBubble) bubble(st.houseBubble.text, houseX + 55, ground + 160, a(st.houseBubble));
  if (st.kidBubble) bubble(st.kidBubble.text, st.kidBubble.x, ground + 32, a(st.kidBubble), 10);
  if (st.snowmanBubble) bubble(st.snowmanBubble.text, snowmanX, ground + 48, a(st.snowmanBubble), 10);
  drawWishCard();
}

// ---------------- fare ----------------
function hitTest(x, y) {
  const inR = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  if (st.wish) { const r = wishRect(); if (inR(r)) return 'wish'; }
  if (st.giftReady) { const g = giftIconPos(); if (Math.hypot(x - g.x, y - g.y) < 18) return 'gift'; }
  const sw = starWorld(); if (Math.hypot(x - sw.x, y - sw.y) < 16) return 'star';
  const s = santa(); if (inR({ x: s.x - 58, y: ground, w: 116, h: 42 + s.y })) return 'santa';
  if (inR(houseRect())) return 'house';
  const z = snowmanState();
  if (z.base && inR({ x: snowmanX - 11, y: ground, w: 22, h: z.head ? 46 : 30 })) return 'snowman';
  for (const kx of kidXs(z)) if (inR({ x: kx - 8, y: ground, w: 16, h: 30 })) return 'kid';
  if (inR(treeRect())) return 'tree';
  return null;
}
function kidXs(z) { const f = fightState(); return [z.a.x, z.b.x, f.C.x, f.D.x]; }
function toWorldPt(e) { return { x: e.clientX, y: H - e.clientY }; }
function setInteractive(on) {
  if (on === st.interactive) return;
  st.interactive = on; cv.style.cursor = on ? 'pointer' : 'default';
  if (api) api.setInteractive(on);
}
cv.addEventListener('mousemove', (e) => {
  const p = toWorldPt(e), h = hitTest(p.x, p.y);
  st.hoverTree = h === 'tree';
  setInteractive(h !== null);
});
cv.addEventListener('mouseleave', () => { st.hoverTree = false; setInteractive(false); });
cv.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  const p = toWorldPt(e);
  handleClick(hitTest(p.x, p.y), p);
});
function handleClick(h, p) {
  if (actx && actx.state === 'suspended') actx.resume();
  if (st.wish) { if (h === 'wish' || true) { st.wish = null; return; } }
  switch (h) {
    case 'gift': {
      const g = giftIconPos();
      st.giftReady = false; st.wish = { text: pickMessage('wishes'), k: 0 }; st.houseBubble = null;
      burst(g.x, g.y, 90, 4, PALETTE.concat([rgb(1, 0.85, 0.3), rgb(1, 1, 1)]));
      play('bell'); break;
    }
    case 'star': {
      const sw = starWorld();
      st.starBoost = 1; S.mode = (S.mode + 1) % 4; if (api) api.saveMode(S.mode);
      burst(sw.x, sw.y, 80, 3.5);
      st.treeToast = { text: `⭐ Işıklar: ${MESSAGES.modes[S.mode]}`, life: 1 };
      play('bell'); break;
    }
    case 'santa': {
      const s = santa();
      st.santaJump = 1; st.santaBubble = { text: pickMessage(st.phase === 'idle' ? 'santaIdle' : 'santaClick'), life: 1 };
      burst(s.x, ground + 30, 20, 2, [rgb(1, 1, 1), rgb(1, 0.85, 0.3)]);
      play('pop'); break;
    }
    case 'house':
      st.houseGlow = 1; burst(chimneyTop.x, chimneyTop.y, 30, 2.5);
      st.houseBubble = { text: pickMessage('houseClick'), life: 1 }; play('tink'); break;
    case 'snowman':
      st.hatHop = 1; st.snowmanBubble = { text: pickMessage('snowmanClick'), life: 1 };
      burst(snowmanX, ground + 30, 16, 1.6, [rgb(1, 1, 1)]); play('pop'); break;
    case 'kid':
      st.kidBubble = { text: pickMessage('kidsClick'), life: 1, x: p.x };
      burst(p.x, ground + 22, 14, 1.6, [rgb(1, 1, 1)]); play('pop'); break;
    case 'tree': requestDelivery(); break;
    default: break;
  }
}

// ---------------- döngü + başlatma ----------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!st.paused) update(dt);
  draw();
  requestAnimationFrame(frame);
}
window.addEventListener('resize', () => { resize(); snowCache = null; });

// Testler için küçük arayüz (Playwright bu nesneyle sahneyi zamanda ileri sarar)
const pt = (x, y) => ({ x: Math.round(x), y: Math.round(H - y) });
window.__scene = {
  pause(on) { st.paused = !!on; },
  advance(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) update(1 / 60); draw(); },
  state() {
    return { phase: st.phase, pending: st.pending, giftReady: st.giftReady, wish: st.wish ? st.wish.text : null,
      deliveries: st.deliveries, mode: S.mode, santaX: santa().x, interactive: st.interactive, t: st.t,
      treeToast: st.treeToast && st.treeToast.text, santaBubble: st.santaBubble && st.santaBubble.text,
      houseBubble: st.houseBubble && st.houseBubble.text, kidBubble: st.kidBubble && st.kidBubble.text,
      snowmanBubble: st.snowmanBubble && st.snowmanBubble.text, layout, W, H };
  },
  points() {
    const tr = treeRect(), sw = starWorld(), g = giftIconPos(), s = santa(), hr = houseRect(), wr = wishRect(), f = fightState();
    return {
      tree: pt(tr.x + tr.w / 2, tr.y + tr.h * 0.4), star: pt(sw.x, sw.y), gift: pt(g.x, g.y), santa: pt(s.x, ground + 18),
      house: pt(hr.x + 30, hr.y + 40), wish: pt(wr.x + wr.w / 2, wr.y + wr.h / 2), kid: pt(f.C.x, ground + 12),
      snowman: pt(snowmanX, ground + 10), fight: (() => { const f = fightState(); return { C: f.C.x, D: f.D.x, chaser: f.chaser.key, s: f.s, scenario: f.scenario, runnerSpeed: f.runner.speed, balls: f.balls.length }; })(), empty: pt(W / 2, H - 20), barTop: pt(W / 2, pillTop),
    };
  },
  setTime(t) { st.t = t; },
  messages: MESSAGES,
};

(async function init() {
  if (api) {
    const r = await api.init();
    S = { ...S, ...r.settings };
    api.onLayout((l) => setLayout(l));
    api.onSettings((s) => { S = { ...S, ...s }; });
    api.onSend(() => requestDelivery());
    if (r.test) st.paused = true;
    setLayout(r.layout);
  } else {
    // tarayıcı önizlemesi: macOS benzeri bir Dock varsay
    setLayout({ pillTop: 24, barL: 34.5, barR: window.innerWidth - 34.5, radius: 16, hasBar: true, platform: 'preview' });
  }
  window.__scene.ready = true;
  requestAnimationFrame(frame);
})();
