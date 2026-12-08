/* EXTINCT DEAD - survival roguelike zombie ala Don't Starve (three.js + sprite billboard) */
(function () {
'use strict';
const $ = id => document.getElementById(id);
function fail(m) { const d = $('err'); d.style.display = 'block'; d.textContent = m; }
window.addEventListener('error', e => fail('Error: ' + e.message + ' (baris ' + e.lineno + ')'));
if (typeof THREE === 'undefined') { fail('three.min.js tidak ditemukan. Build lewat GitHub Actions (otomatis mengunduh three.js).'); return; }

/* ---------- Penyimpanan (Kotlin bridge, fallback localStorage) ---------- */
const BR = window.AndroidBridge;
const store = {
  get(k, d) { try { const v = BR ? BR.load(k) : localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { const s = JSON.stringify(v); if (BR) BR.save(k, s); else localStorage.setItem(k, s); } catch (e) {} }
};
const meta = Object.assign({ souls: 0, best: 0, runs: 0, kills: 0, perks: {} }, store.get('meta', {}));
if (!meta.perks) meta.perks = {};
const saveMeta = () => store.set('meta', meta);
const vib = ms => { try { if (BR) BR.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };

const PERKS = [
  { id: 'axe', name: 'Kapak Tua', desc: 'Mulai dengan kapak', cost: 40 },
  { id: 'torch', name: 'Obor Cadangan', desc: 'Mulai dengan obor 90 detik', cost: 30 },
  { id: 'food', name: 'Ransum Darurat', desc: 'Mulai dengan 3 kaleng makanan', cost: 50 },
  { id: 'hp', name: 'Tubuh Baja', desc: '+25 darah maksimal', cost: 70 },
  { id: 'spear', name: 'Tombak Karatan', desc: 'Mulai dengan tombak', cost: 90 }
];
const NAMES = { wood: 'Kayu', stone: 'Batu', grass: 'Rumput', berry: 'Beri', can: 'Kaleng', meat: 'Daging', cooked: 'Matang', bandage: 'Perban', scrap: 'Besi' };
const USABLE = { berry: 1, can: 1, meat: 1, cooked: 1, bandage: 1 };
const MUTS = [
  { n: 'Apokalips Biasa', hung: 1, zm: 1, loot: 1, red: 0, fog: 0 },
  { n: 'Bulan Darah: malam lebih mematikan', hung: 1, zm: 1.6, loot: 1.3, red: 1, fog: 0 },
  { n: 'Paceklik: cepat lapar, makanan langka', hung: 1.7, zm: 1, loot: .7, red: 0, fog: 0 },
  { n: 'Kabut Mayat: pandangan pendek', hung: 1, zm: 1.3, loot: 1, red: 0, fog: 1 }
];
const DAY = 180; // detik per hari

function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- Audio sederhana ---------- */
let AC = null;
function snd(f, d, type, v) {
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square'; o.frequency.value = f;
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f * .5), AC.currentTime + d);
    g.gain.value = v || .04; o.connect(g); g.connect(AC.destination);
    g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + d);
    o.start(); o.stop(AC.currentTime + d);
  } catch (e) {}
}

/* ---------- Renderer ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9aa07a);
scene.fog = new THREE.Fog(0x9aa07a, 16, 34);
const cam = new THREE.PerspectiveCamera(42, 1, 0.5, 80);
function resize() { const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
window.addEventListener('resize', resize); resize();

/* ---------- Tekstur sprite gaya goresan tinta (digambar lewat kode) ---------- */
const INK = '#15100c';
function cv(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.lineJoin = 'round'; g.lineCap = 'round'; fn(g, w, h);
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
function blob(g, x, y, rx, ry, a) { g.fillStyle = 'rgba(0,0,0,' + (a || .35) + ')'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }
function outlined(g, fill, lw) { g.fillStyle = fill; g.lineWidth = lw || 4; g.strokeStyle = INK; g.fill(); g.stroke(); }
function limb(g, x1, y1, x2, y2, w, col) {
  g.strokeStyle = INK; g.lineWidth = w + 4; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}
function curve(g, p, w, col) {
  g.strokeStyle = INK; g.lineWidth = w + 4; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke();
}
function shoe(g,x,y){g.fillStyle='#1a1410';g.beginPath();g.ellipse(x,y+1,6,3.2,0,0,7);g.fill();}
function personFB(g, o, back, f) {
  const l1 = f === 1 ? 5 : 0, l2 = f === 2 ? 5 : 0, bob = f === 0 ? 0 : -1.5;
  blob(g, 36, 103, 22, 6, .4);
  limb(g, 31, 72, 31, 99 - l1, 9, o.pants); limb(g, 41, 72, 41, 99 - l2, 9, o.pants);
  shoe(g, 31, 99 - l1); shoe(g, 41, 99 - l2);
  g.save(); g.translate(0, bob);
  g.beginPath(); g.moveTo(22, 42); g.lineTo(50, 42); g.lineTo(52, 76); g.lineTo(20, 76); g.closePath(); outlined(g, o.shirt, 4);
  if (back && !o.z) { g.beginPath(); g.rect(24, 46, 24, 26); outlined(g, '#6b4a2a', 3); g.fillStyle = '#4a3320'; g.fillRect(28, 52, 16, 6); }
  const a1 = f === 1 ? -5 : (f === 2 ? 5 : 0);
  if (o.z) { limb(g, 21, 48, 13, 63 + a1 * .3, 8, o.skin); limb(g, 51, 48, 59, 63 - a1 * .3, 8, o.skin); g.strokeStyle = '#5a0d0d'; g.lineWidth = 3; g.beginPath(); g.moveTo(27, 52); g.lineTo(33, 62); g.stroke(); }
  else { limb(g, 21, 48, 17, 70 + a1, 8, o.shirt); limb(g, 51, 48, 55, 70 - a1, 8, o.shirt); g.fillStyle = o.skin; g.beginPath(); g.arc(17, 72 + a1, 4, 0, 7); g.arc(55, 72 - a1, 4, 0, 7); g.fill(); }
  g.beginPath(); g.arc(36, 27, 16, 0, 7); outlined(g, back ? (o.z ? '#4a5a42' : '#4a3626') : o.skin, 4);
  if (!back) {
    if (o.z) {
      g.fillStyle = '#d92b2b'; g.beginPath(); g.arc(30, 25, 3, 0, 7); g.arc(42, 25, 3, 0, 7); g.fill();
      g.fillStyle = '#2a0a0a'; g.beginPath(); g.ellipse(36, 35, 5, 3, 0, 0, 7); g.fill();
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(22, 16); g.lineTo(26, 10); g.moveTo(34, 12); g.lineTo(38, 6); g.moveTo(44, 14); g.lineTo(50, 10); g.stroke();
    } else {
      g.fillStyle = '#fff'; g.beginPath(); g.arc(30, 28, 3.6, 0, 7); g.arc(42, 28, 3.6, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(30, 29, 1.7, 0, 7); g.arc(42, 29, 1.7, 0, 7); g.fill();
      g.beginPath(); g.arc(36, 22, 16.5, Math.PI, 0); g.closePath(); outlined(g, '#9c2f2f', 4);
      g.fillStyle = '#7a2222'; g.fillRect(19, 20, 34, 6); g.strokeRect(19, 20, 34, 6);
    }
  } else if (o.z) {
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(22, 16); g.lineTo(26, 10); g.moveTo(34, 12); g.lineTo(38, 6); g.moveTo(44, 14); g.lineTo(50, 10); g.stroke();
  } else {
    g.beginPath(); g.arc(36, 24, 16.5, Math.PI * .9, Math.PI * .1); g.closePath(); outlined(g, '#9c2f2f', 4);
  }
  g.restore();
}
function personL(g, o, f) {
  const s = f === 1 ? 1 : (f === 2 ? -1 : 0), bob = f === 0 ? 0 : -1.5;
  blob(g, 36, 103, 22, 6, .4);
  limb(g, 38, 72, 38 + 7 * s, 99 - (s < 0 ? 3 : 0), 9, o.pants); shoe(g, 38 + 7 * s - 2, 99 - (s < 0 ? 3 : 0));
  g.save(); g.translate(0, bob);
  if (!o.z) { g.beginPath(); g.rect(42, 46, 11, 26); outlined(g, '#6b4a2a', 3); }
  g.beginPath(); g.moveTo(26, 42); g.lineTo(46, 42); g.lineTo(47, 76); g.lineTo(25, 76); g.closePath(); outlined(g, o.shirt, 4);
  g.restore();
  limb(g, 34, 72 + 0, 34 - 7 * s, 99 - (s > 0 ? 3 : 0), 9, o.pants); shoe(g, 34 - 7 * s - 2, 99 - (s > 0 ? 3 : 0));
  g.save(); g.translate(0, bob);
  if (o.z) { limb(g, 34, 50, 10, 54 + (f ? 2 : 0), 8, o.skin); limb(g, 36, 58, 12, 62 - (f ? 2 : 0), 8, o.skin); }
  else { limb(g, 36, 48, 36 + 7 * s, 70, 8, o.shirt); g.fillStyle = o.skin; g.beginPath(); g.arc(36 + 7 * s, 72, 4, 0, 7); g.fill(); }
  g.beginPath(); g.arc(33, 27, 16, 0, 7); outlined(g, o.skin, 4);
  g.beginPath(); g.arc(18, 30, 3.5, 0, 7); outlined(g, o.skin, 3);
  if (o.z) {
    g.fillStyle = '#d92b2b'; g.beginPath(); g.arc(26, 25, 3, 0, 7); g.fill();
    g.fillStyle = '#2a0a0a'; g.beginPath(); g.ellipse(24, 36, 4, 3, 0, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 12); g.lineTo(34, 5); g.moveTo(40, 14); g.lineTo(46, 8); g.stroke();
  } else {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(26, 27, 3.6, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(24.5, 28, 1.7, 0, 7); g.fill();
    g.beginPath(); g.arc(33, 22, 16.5, Math.PI, 0); g.closePath(); outlined(g, '#9c2f2f', 4);
    g.fillStyle = '#7a2222'; g.fillRect(16, 20, 34, 6); g.strokeRect(16, 20, 34, 6);
  }
  g.restore();
}
function person(g, o, dir, f) {
  if (dir === 'r') { g.save(); g.translate(72, 0); g.scale(-1, 1); personL(g, o, f); g.restore(); }
  else if (dir === 'l') personL(g, o, f);
  else personFB(g, o, dir === 'u', f);
}
function drawBush(g, berries) {
  blob(g, 40, 70, 34, 7, .4); g.beginPath(); g.arc(40, 44, 26, 0, 7); outlined(g, '#41562c', 5);
  g.fillStyle = '#55713a'; g.beginPath(); g.arc(31, 37, 12, 0, 7); g.fill();
  if (berries) [[26, 50], [44, 34], [53, 52], [34, 30], [46, 47]].forEach(p => {
    g.fillStyle = '#b3262b'; g.beginPath(); g.arc(p[0], p[1], 5, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  });
}
function drawCrate(g, open) {
  blob(g, 36, 60, 30, 5, .4); g.beginPath(); g.rect(8, 18, 56, 40); outlined(g, open ? '#4a3a28' : '#8a6a3e', 4);
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(8, 32); g.lineTo(64, 32); g.moveTo(8, 46); g.lineTo(64, 46); g.stroke();
  if (!open) { g.fillStyle = '#c33'; g.fillRect(30, 22, 12, 6); g.fillRect(33, 19, 6, 12); }
}
const T = {};
T.tree = cv(128, 192, g => {
  blob(g, 64, 183, 40, 9, .4);
  g.beginPath(); g.moveTo(48, 186); g.quadraticCurveTo(58, 150, 52, 112); g.quadraticCurveTo(48, 84, 56, 64); g.lineTo(72, 64);
  g.quadraticCurveTo(78, 92, 74, 118); g.quadraticCurveTo(80, 152, 86, 186); g.closePath(); outlined(g, '#54402d', 5);
  [[56, 100, 24, 78, 10, 56], [72, 92, 100, 72, 118, 50], [58, 72, 40, 44, 30, 20], [70, 68, 90, 40, 98, 14], [64, 64, 62, 34, 66, 6], [54, 122, 30, 118, 18, 104]]
    .forEach(b => curve(g, b, 8, '#54402d'));
  g.strokeStyle = '#2d2016'; g.lineWidth = 2; g.beginPath(); g.moveTo(58, 150); g.lineTo(60, 128); g.moveTo(68, 160); g.lineTo(66, 138); g.moveTo(60, 100); g.lineTo(62, 84); g.stroke();
  g.fillStyle = '#8a4a1e'; [[18, 100], [12, 58], [116, 52], [30, 22], [98, 16]].forEach(p => { g.beginPath(); g.ellipse(p[0], p[1], 4, 2.5, .6, 0, 7); g.fill(); });
});
T.rock = cv(112, 88, g => {
  blob(g, 56, 79, 46, 8, .4); g.beginPath(); g.moveTo(10, 76); g.lineTo(18, 44); g.lineTo(40, 20); g.lineTo(72, 14); g.lineTo(96, 38); g.lineTo(102, 76); g.closePath(); outlined(g, '#7d7a74', 5);
  g.fillStyle = '#a19e96'; g.beginPath(); g.moveTo(24, 48); g.lineTo(42, 28); g.lineTo(70, 24); g.lineTo(50, 46); g.closePath(); g.fill();
  g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(62, 40); g.lineTo(68, 62); g.lineTo(55, 76); g.stroke();
});
T.grass = cv(64, 64, g => {
  for (let i = 0; i < 7; i++) { const x = 14 + i * 6; curve(g, [x, 58, x + (i - 3) * 2, 38, x + (i - 3) * 6, 12 + (i % 3) * 9], 4, i % 2 ? '#aab04e' : '#8e9a40'); }
});
T.bush = cv(80, 76, g => drawBush(g, true));
T.bush0 = cv(80, 76, g => drawBush(g, false));
T.crate = cv(72, 64, g => drawCrate(g, false));
T.crate0 = cv(72, 64, g => drawCrate(g, true));
T.logs = cv(64, 40, g => {
  blob(g, 32, 34, 28, 6, .4); limb(g, 8, 30, 54, 16, 9, '#5b432b'); limb(g, 10, 16, 56, 32, 9, '#6b4f33');
  g.fillStyle = '#8b8780'; [[6, 34], [20, 37], [44, 37], [58, 34]].forEach(p => { g.beginPath(); g.ellipse(p[0], p[1], 6, 4, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); });
});
T.flame = cv(40, 56, g => {
  g.beginPath(); g.moveTo(20, 54); g.bezierCurveTo(2, 44, 6, 24, 20, 2); g.bezierCurveTo(22, 20, 38, 28, 36, 42); g.bezierCurveTo(36, 50, 28, 54, 20, 54); g.closePath(); outlined(g, '#ff8a1f', 3);
  g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(20, 52); g.bezierCurveTo(10, 46, 12, 34, 20, 24); g.bezierCurveTo(28, 34, 30, 44, 20, 52); g.fill();
});
/* ----- Karakter 4 arah x 3 frame ----- */
const CHARS = {
  me: { skin: '#e0b48a', shirt: '#46628a', pants: '#3a3028' },
  z1: { z: 1, skin: '#8fa77a', shirt: '#5b4a3a', pants: '#2f3a47' },
  z2: { z: 1, skin: '#b5c2a8', shirt: '#7a2f2f', pants: '#3b3b3b' },
  z3: { z: 1, skin: '#6f8a62', shirt: '#33333d', pants: '#241f1b' }
};
const DIRS = ['d', 'u', 'l', 'r'];
const CT = {};
Object.keys(CHARS).forEach(k => { CT[k] = {}; DIRS.forEach(d => { CT[k][d] = [0, 1, 2].map(f => cv(72, 108, g => person(g, CHARS[k], d, f))); }); });

/* ----- Kendaraan, bangku ----- */
function drawCar(g, body, angkot) {
  blob(g, 64, 58, 52, 5, .4);
  if (angkot) {
    g.beginPath(); g.moveTo(6, 52); g.lineTo(6, 12); g.lineTo(100, 10); g.lineTo(120, 30); g.lineTo(122, 52); g.closePath(); outlined(g, body, 4);
    g.fillStyle = '#e6c63a'; g.fillRect(6, 38, 116, 6); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(6, 38, 116, 6);
    g.fillStyle = '#2a3340'; for (let i = 0; i < 4; i++) { g.fillRect(12 + i * 22, 16, 18, 16); g.strokeRect(12 + i * 22, 16, 18, 16); }
    g.beginPath(); g.moveTo(102, 14); g.lineTo(116, 30); g.lineTo(102, 30); g.closePath(); g.fillStyle = '#2a3340'; g.fill(); g.stroke();
  } else {
    g.beginPath(); g.moveTo(8, 50); g.lineTo(8, 38); g.lineTo(32, 34); g.lineTo(46, 16); g.lineTo(86, 16); g.lineTo(102, 34); g.lineTo(122, 38); g.lineTo(122, 50); g.closePath(); outlined(g, body, 4);
    g.beginPath(); g.moveTo(50, 20); g.lineTo(84, 20); g.lineTo(96, 33); g.lineTo(40, 33); g.closePath(); g.fillStyle = '#2a3340'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    g.strokeStyle = '#8fa0ad'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(56, 22); g.lineTo(66, 30); g.lineTo(78, 24); g.stroke();
  }
  [30, 98].forEach(x => { g.fillStyle = '#1d1d1d'; g.beginPath(); g.arc(x, 52, 9, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.fillStyle = '#777'; g.beginPath(); g.arc(x, 52, 3, 0, 7); g.fill(); });
  g.fillStyle = 'rgba(110,20,10,.5)'; g.beginPath(); g.ellipse(60, 44, 10, 3, 0, 0, 7); g.fill();
}
T.cars = [drawCar, drawCar, drawCar, drawCar, drawCar].map((fn, i) => cv(128, 64, g => fn(g, ['#a33a2e', '#3a5a8a', '#cfcdc4', '#3f8f52', '#d9902f'][i], i >= 3)));
T.bench = cv(64, 40, g => {
  blob(g, 32, 36, 26, 4, .4); limb(g, 10, 34, 10, 22, 5, '#4a3a2a'); limb(g, 54, 34, 54, 22, 5, '#4a3a2a');
  g.beginPath(); g.rect(6, 16, 52, 6); outlined(g, '#8a6a3e', 3); g.beginPath(); g.rect(6, 6, 52, 6); outlined(g, '#8a6a3e', 3);
});

T.becak = cv(128, 64, g => {}); // v1.0.4: becak (PNG digambar ke canvas ini saat load)

/* ----- Bangunan kota ----- */
function drawB(g, style, pal, seed) {
  const r = rng(seed); blob(g, 96, 236, 92, 6, .4);
  const x0 = 10, x1 = 182, bot = 232, top = style === 3 ? 70 : 26;
  g.beginPath(); g.rect(x0, top, x1 - x0, bot - top); outlined(g, pal.wall, 5);
  if (style === 3) {
    g.beginPath(); g.moveTo(2, top + 4); g.lineTo(96, 8); g.lineTo(190, top + 4); g.closePath(); outlined(g, '#8a4a32', 5);
    g.strokeStyle = '#5a2e1e'; g.lineWidth = 2; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(96 - i * 18, 8 + i * 11); g.lineTo(96 + i * 18, 8 + i * 11); g.stroke(); }
  } else {
    g.fillStyle = pal.trim; g.fillRect(x0, top, x1 - x0, 10); g.lineWidth = 3; g.strokeStyle = INK; g.strokeRect(x0, top, x1 - x0, 10);
    if (style === 1) { g.fillStyle = '#6b6f73'; g.fillRect(130, top - 18, 34, 18); g.strokeRect(130, top - 18, 34, 18); }
  }
  const rows = style === 1 ? 6 : (style === 2 ? 5 : (style === 3 ? 2 : 3)), cols = style === 0 ? 3 : 4;
  const ry0 = top + (style === 3 ? 14 : 20), ry1 = bot - 58, ch = (ry1 - ry0) / rows, cw = (x1 - x0 - 16) / cols;
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const wx = x0 + 8 + j * cw + cw * .18, wy = ry0 + i * ch + ch * .16, ww = cw * .64, wh = ch * .66;
    g.fillStyle = style === 1 ? '#25384a' : '#1b2230'; g.fillRect(wx, wy, ww, wh); g.lineWidth = 2.5; g.strokeStyle = INK; g.strokeRect(wx, wy, ww, wh);
    const q = r();
    if (q < .22) { g.strokeStyle = '#7a5a36'; g.lineWidth = 3; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(wx - 1, wy + wh * (k + .5) / 3); g.lineTo(wx + ww + 1, wy + wh * (k + .5) / 3 - 4); g.stroke(); } }
    else if (q < .4) { g.strokeStyle = '#8fa0ad'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(wx + 2, wy + 2); g.lineTo(wx + ww * .5, wy + wh * .55); g.lineTo(wx + ww - 2, wy + wh * .2); g.moveTo(wx + ww * .5, wy + wh * .55); g.lineTo(wx + ww * .7, wy + wh - 2); g.stroke(); }
    if (style === 2 && i > 0) { g.fillStyle = pal.trim; g.fillRect(wx - 3, wy + wh, ww + 6, 4); }
  }
  g.fillStyle = '#4b4f55'; g.fillRect(x0 + 14, bot - 50, x1 - x0 - 28, 50); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(x0 + 14, bot - 50, x1 - x0 - 28, 50);
  g.strokeStyle = '#3a3d42'; g.lineWidth = 2; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(x0 + 14, bot - 50 + k * 8); g.lineTo(x1 - 14, bot - 50 + k * 8); g.stroke(); }
  g.fillStyle = '#2a2018'; g.fillRect(88, bot - 46, 22, 46); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(88, bot - 46, 22, 46);
  if (style === 0) for (let k = 0; k < 10; k++) { g.fillStyle = k % 2 ? '#c33' : '#eee'; g.beginPath(); g.moveTo(x0 + 14 + k * 14.8, bot - 60); g.lineTo(x0 + 14 + (k + 1) * 14.8, bot - 60); g.lineTo(x0 + 18 + (k + 1) * 14.8, bot - 48); g.lineTo(x0 + 18 + k * 14.8, bot - 48); g.closePath(); g.fill(); }
  g.strokeStyle = 'rgba(120,10,10,.65)'; g.lineWidth = 4; g.beginPath(); const sx = 30 + r() * 120; g.moveTo(sx, top + 30); g.lineTo(sx + 4, top + 70 + r() * 40); g.moveTo(sx + 10, top + 36); g.lineTo(sx + 12, top + 60); g.stroke();
  g.strokeStyle = '#4d6a3a'; g.lineWidth = 3; for (let k = 0; k < 4; k++) { const vx = x0 + 6 + r() * 160; g.beginPath(); g.moveTo(vx, bot); g.quadraticCurveTo(vx + 8, bot - 30, vx - 4, bot - 50 - r() * 40); g.stroke(); }
}
const PALS = [{ wall: '#c9b48a', trim: '#7a6a4e' }, { wall: '#b88a8a', trim: '#6b4a4a' }, { wall: '#9ca6a4', trim: '#5a6462' }, { wall: '#d1c07a', trim: '#7a6c33' }];
T.b = []; for (let st = 0; st < 4; st++) for (let k = 0; k < 2; k++) { const pal = PALS[(st + k * 2) % 4], sd = st * 10 + k; T.b.push(cv(192, 240, g => drawB(g, st, pal, sd))); }

/* ----- Gedung Sate (ikon Bandung) ----- */
T.sate = cv(512, 256, g => {
  blob(g, 256, 250, 245, 6, .4);
  const cream = '#e6d9b0', brick = '#b5603f';
  const win = (wx, wy) => { g.fillStyle = '#1d2630'; g.fillRect(wx, wy, 18, 26); g.beginPath(); g.arc(wx + 9, wy, 9, Math.PI, 0); g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.strokeRect(wx, wy, 18, 26); };
  [[10, 190], [322, 502]].forEach(w => {
    const a = w[0], b = w[1];
    g.beginPath(); g.rect(a, 158, b - a, 86); outlined(g, cream, 5);
    g.beginPath(); g.moveTo(a - 4, 160); g.lineTo(a + 14, 130); g.lineTo(b - 14, 130); g.lineTo(b + 4, 160); g.closePath(); outlined(g, brick, 5);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) win(a + 14 + j * ((b - a - 20) / 6), 172 + i * 36 - (i ? 0 : 0));
  });
  g.beginPath(); g.rect(190, 118, 132, 126); outlined(g, cream, 5);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#f3ead0'; g.fillRect(204 + i * 20, 184, 10, 60); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(204 + i * 20, 184, 10, 60); }
  g.fillStyle = '#2a2018'; g.fillRect(236, 204, 40, 40); g.strokeRect(236, 204, 40, 40);
  for (let k = 0; k < 3; k++) { g.fillStyle = '#cfc4a0'; g.fillRect(196 - k * 6, 238 + k * 0, 120 + k * 12, 6); }
  win(214, 132); win(240, 132); win(268, 132); win(294, 132);
  g.beginPath(); g.moveTo(184, 122); g.lineTo(214, 88); g.lineTo(298, 88); g.lineTo(328, 122); g.closePath(); outlined(g, brick, 5);
  g.beginPath(); g.rect(220, 58, 72, 30); outlined(g, cream, 4); g.fillStyle = '#1d2630'; g.fillRect(232, 64, 12, 18); g.fillRect(268, 64, 12, 18);
  g.beginPath(); g.moveTo(212, 62); g.lineTo(236, 34); g.lineTo(276, 34); g.lineTo(300, 62); g.closePath(); outlined(g, brick, 5);
  limb(g, 256, 34, 256, 6, 3, '#b8b8b0');
  for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#d8d2c0' : '#b8b0a0'; g.beginPath(); g.ellipse(256, 30 - k * 4.2, 7 - k * .6, 2.4, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); }
  g.strokeStyle = '#4d6a3a'; g.lineWidth = 4; [[40, 244, 30, 190], [150, 244, 160, 200], [380, 244, 372, 196], [470, 244, 480, 190], [200, 244, 196, 150]].forEach(p => { g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + 10, (p[1] + p[3]) / 2, p[2], p[3]); g.stroke(); });
  g.strokeStyle = 'rgba(120,10,10,.6)'; g.lineWidth = 5; g.beginPath(); g.moveTo(100, 160); g.lineTo(104, 226); g.moveTo(410, 160); g.lineTo(406, 214); g.stroke();
});

/* ----- Tanah kota, jalan, trotoar, rumput ----- */
const gTex = cv(256, 256, (g, w, h) => {
  g.fillStyle = '#7b7f72'; g.fillRect(0, 0, w, h); const r = rng(7);
  const cols = ['#858a7b', '#70746a', '#8a8c80', '#6c7060'];
  for (let i = 0; i < 700; i++) { g.fillStyle = cols[i % 4]; g.fillRect(r() * w, r() * h, 2 + r() * 4, 2 + r() * 4); }
  g.strokeStyle = '#5c6054'; g.lineWidth = 1.5; for (let i = 0; i < 40; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { x += (r() - .5) * 16; y += (r() - .5) * 16; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = '#6a8a40'; g.lineWidth = 1.5; for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 4, y - 3 - r() * 4); g.stroke(); }
});
const lawnTex = cv(256, 256, (g, w, h) => {
  g.fillStyle = '#6a7a45'; g.fillRect(0, 0, w, h); const r = rng(11);
  const cols = ['#738451', '#5f6f3c', '#7a8a52', '#6b6a40'];
  for (let i = 0; i < 900; i++) { g.fillStyle = cols[i % 4]; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
  g.strokeStyle = '#4d5a30'; g.lineWidth = 1.5; for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 4, y - 3 - r() * 5); g.stroke(); }
});
const roadH = cv(128, 64, g => {
  g.fillStyle = '#3c3d42'; g.fillRect(0, 0, 128, 64); const r = rng(5);
  for (let i = 0; i < 160; i++) { g.fillStyle = r() < .5 ? '#46474c' : '#303136'; g.fillRect(r() * 128, r() * 64, 2 + r() * 3, 2); }
  g.fillStyle = '#d9b84a'; g.fillRect(8, 30, 52, 4); g.fillStyle = '#cfcdc4'; g.fillRect(0, 3, 128, 2); g.fillRect(0, 59, 128, 2);
});
const roadV = cv(64, 128, g => {
  g.fillStyle = '#3c3d42'; g.fillRect(0, 0, 64, 128); const r = rng(6);
  for (let i = 0; i < 160; i++) { g.fillStyle = r() < .5 ? '#46474c' : '#303136'; g.fillRect(r() * 64, r() * 128, 2, 2 + r() * 3); }
  g.fillStyle = '#d9b84a'; g.fillRect(30, 8, 4, 52); g.fillStyle = '#cfcdc4'; g.fillRect(3, 0, 2, 128); g.fillRect(59, 0, 2, 128);
});
const swTex = cv(64, 64, g => { g.fillStyle = '#9b988e'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#7e7b72'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64); g.beginPath(); g.moveTo(32, 0); g.lineTo(32, 64); g.stroke(); });
[gTex, lawnTex, roadH, roadV, swTex].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
gTex.repeat.set(26, 26); gTex.generateMipmaps = true; gTex.minFilter = THREE.LinearMipmapLinearFilter;
lawnTex.generateMipmaps = true; lawnTex.minFilter = THREE.LinearMipmapLinearFilter;

/* ---------- Material (tint siang/malam) ---------- */
const tints = [];
function mat(tex, tint) {
  const m = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide });
  if (tint !== false) tints.push(m); return m;
}
const M = {};
['tree', 'rock', 'grass', 'bush', 'bush0', 'crate', 'crate0', 'logs', 'bench', 'becak'].forEach(k => M[k] = mat(T[k]));
M.cars = T.cars.map(t => mat(t));
const MC = {};
Object.keys(CT).forEach(k => { MC[k] = {}; DIRS.forEach(d => { MC[k][d] = CT[k][d].map(t => mat(t)); }); });
M.flame = new THREE.MeshBasicMaterial({ map: T.flame, alphaTest: 0.4, side: THREE.DoubleSide, fog: false });
const gMat = new THREE.MeshBasicMaterial({ map: gTex }); tints.push(gMat);
const lawnMat = new THREE.MeshBasicMaterial({ map: lawnTex }); tints.push(lawnMat);
const roadHMat = new THREE.MeshBasicMaterial({ map: roadH }); tints.push(roadHMat);
const roadVMat = new THREE.MeshBasicMaterial({ map: roadV }); tints.push(roadVMat);
const swMat = new THREE.MeshBasicMaterial({ map: swTex }); tints.push(swMat);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), gMat); ground.rotation.x = -Math.PI / 2; scene.add(ground);

/* ---------- Tekstur PNG v1.0.4 (Bandung Hujan Ink Noir) ---------- */
/* PNG digambar ke atas canvas tekstur procedural yang sudah ada.
   AMAN: gambar baru digambar dulu ke canvas offscreen dan dicek valid
   (complete + naturalWidth/Height > 0) SEBELUM canvas tekstur disentuh.
   Kalau PNG gagal / kosong / diblokir WebView, canvas tekstur TIDAK
   berubah — gambar procedural lama tetap tampil, game tidak blank.
   Arah kanan/kiri karakter memakai file terpisah (tidak mirror lagi).
   Status load tampil di layar (#err): window.__v104 = {ok, fail, total}. */
window.__v104 = { ok: 0, fail: [], total: 0 };
var __v104ok = {};
var __v104timer = null;
function __v104show() {
  var d = $('err'); if (!d) return;
  var nOk = Object.keys(__v104ok).length, nFail = window.__v104.fail.length;
  var nPend = window.__v104.total - nOk - nFail;
  d.style.display = 'block'; d.style.pointerEvents = 'none';
  if (nPend > 0) { d.style.background = '#400'; d.textContent = 'PNG v1.0.4: ' + nOk + ' ok, ' + nFail + ' gagal, ' + nPend + ' belum dimuat'; }
  else if (nFail === 0) { d.style.background = '#1d4d1d'; d.textContent = 'PNG v1.0.4: ' + nOk + ' ok, 0 gagal'; }
  else { d.style.background = '#400'; d.textContent = 'PNG gagal (' + nFail + '): ' + window.__v104.fail[0]; }
}
function __v104settle() {
  if (__v104timer) clearTimeout(__v104timer);
  if (window.__v104.total > 0 && Object.keys(__v104ok).length + window.__v104.fail.length >= window.__v104.total) __v104show();
  else __v104timer = setTimeout(__v104show, 3000);
}
function loadImgInto(tex, path, rot, shadow) {
  var img = new Image();
  img.onload = function () {
    if (!img.complete || !img.naturalWidth || !img.naturalHeight) {
      if (window.__v104.fail.indexOf(path) < 0) window.__v104.fail.push(path);
      __v104settle(); return;
    }
    try {
      var c = tex.image;
      var off = document.createElement('canvas'); off.width = c.width; off.height = c.height;
      var og = off.getContext('2d');
      if (rot) { og.save(); og.translate(c.width / 2, c.height / 2); og.rotate(rot); og.drawImage(img, -c.height / 2, -c.width / 2, c.height, c.width); og.restore(); }
      else og.drawImage(img, 0, 0, c.width, c.height);
      var g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      if (shadow) { // bayangan tanah di dasar kanvas (seperti blob() lama);
        // alpha 0.45 supaya lolos alphaTest 0.4 (blob lama 0.35 justru
        // terbuang oleh alphaTest sehingga tidak kelihatan)
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.beginPath(); g.ellipse(c.width / 2, c.height - 4, c.width * 0.32, Math.max(3, c.height * 0.035), 0, 0, 7); g.fill();
      }
      g.drawImage(off, 0, 0);
      tex.needsUpdate = true;
      if (!__v104ok[path]) { __v104ok[path] = 1; window.__v104.ok++; }
    } catch (e) { if (window.__v104.fail.indexOf(path) < 0) window.__v104.fail.push(path); }
    __v104settle();
  };
  img.onerror = function () { if (window.__v104.fail.indexOf(path) < 0) window.__v104.fail.push(path); __v104settle(); };
  img.src = path;
}
(function () {
  var D = { d: 'front', u: 'back', l: 'left', r: 'right' };
  var CK = { me: 'player', z1: 'z1', z2: 'z2', z3: 'z3' };
  var jobs = [];
  Object.keys(CK).forEach(function (k) { DIRS.forEach(function (d) { for (var f = 0; f < 3; f++) jobs.push({ t: CT[k][d][f], p: 'img/' + CK[k] + '-' + D[d] + '-' + f + '.png', s: 1 }); }); });
  for (var i = 0; i < T.b.length; i++) jobs.push({ t: T.b[i], p: 'img/building-' + (i % 4) + '.png', s: 1 });
  jobs.push({ t: T.sate, p: 'img/gedung-sate.png', s: 1 });
  jobs.push({ t: T.tree, p: 'img/tree.png', s: 1 }); jobs.push({ t: T.rock, p: 'img/rock.png', s: 1 });
  jobs.push({ t: T.bush, p: 'img/bush.png', s: 1 }); jobs.push({ t: T.crate, p: 'img/crate.png', s: 1 });
  jobs.push({ t: T.logs, p: 'img/logs.png', s: 1 }); jobs.push({ t: T.flame, p: 'img/flame.png' });
  jobs.push({ t: T.bench, p: 'img/bench.png', s: 1 }); jobs.push({ t: T.becak, p: 'img/becak.png', s: 1 });
  T.cars.forEach(function (t, ci) { jobs.push({ t: t, p: 'img/' + (ci >= 3 ? 'angkot.png' : 'car.png'), s: 1 }); });
  jobs.push({ t: gTex, p: 'img/tile-grass.png' }); jobs.push({ t: lawnTex, p: 'img/tile-grass.png' });
  jobs.push({ t: roadH, p: 'img/tile-asphalt.png', r: Math.PI / 2 }); // putar 90 derajat: garis lajur jadi horizontal
  jobs.push({ t: roadV, p: 'img/tile-asphalt.png' });
  jobs.push({ t: swTex, p: 'img/tile-sidewalk.png' });
  var seen = {}; jobs.forEach(function (j) { seen[j.p] = 1; });
  window.__v104.total = Object.keys(seen).length; // 66 file PNG unik
  jobs.forEach(function (j) { loadImgInto(j.t, j.p, j.r, j.s); });
  __v104settle(); // mulai timer 3 detik walau tidak ada callback gambar yang kembali
})();


const PG = {};
function geo(w, h) { const k = w + 'x' + h; if (!PG[k]) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); PG[k] = g; } return PG[k]; }
function spr(m, w, h, x, z) { const s = new THREE.Mesh(geo(w, h), m); s.rotation.x = -0.7; s.position.set(x, 0, z); scene.add(s); return s; }

/* ---------- State ---------- */
let G = null, P = null, inv = {}, mut = MUTS[0];
let R = [], Z = [], F = [], B = [], statics = [];
let dark = 0, lit = 0, ovR = 150, nearFireD = 99, dirty = true, flash = 0, hv = -1, toastT = 0, actHeld = false, invT = 0, lastDay = 0;
const ct = { x: 0, z: 0 };
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const keys = {};
const DV = { r: [1, 0], l: [-1, 0], u: [0, -1], d: [0, 1] };
const FP = { l: [-.6, 1.1], r: [.6, 1.1], u: [.55, 1.15], d: [-.55, 1.1] };
const CYC = [1, 0, 2, 0];
function dirFrom(dx, dz) { return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'r' : 'l') : (dz > 0 ? 'd' : 'u'); }

P = { x: 0, z: 2, hp: 100, max: 100, hun: 100, san: 100, axe: false, weapon: 'fist', torch: 0, torchLit: false, cd: 0, dir: 'd', fi: 0, wt: 0, swing: 0 };
P.mesh = spr(MC.me.d[0], 1.5, 2.25, 0, 2);
P.tflame = new THREE.Mesh(geo(.5, .7), M.flame); P.tflame.position.set(.6, 1.1, .04); P.tflame.visible = false; P.mesh.add(P.tflame);

const RD = {
  tree: { m: 'tree', w: 3, h: 4.5, hp: 5, rad: .6, solid: 1 },
  rock: { m: 'rock', w: 2.2, h: 1.73, hp: 5, rad: .9, solid: 1 },
  grass: { m: 'grass', w: 1.1, h: 1.1, hp: 1, rad: 0, solid: 0 },
  bush: { m: 'bush', w: 1.8, h: 1.7, hp: 1, rad: 0, solid: 0 },
  crate: { m: 'crate', w: 1.5, h: 1.33, hp: 1, rad: .7, solid: 1 },
  car: { m: 'car', w: 3.3, h: 1.65, hp: 1, rad: 1.1, solid: 1 },
  bench: { m: 'bench', w: 1.5, h: .94, hp: 1, rad: .6, solid: 1 },
  becak: { m: 'becak', w: 3.3, h: 1.65, hp: 1, rad: 1.1, solid: 1 }
};
const ZT = {
  walker: { hp: 6, sp: 1.7, dmg: 8, det: 11, m: 'z1', s: 1.12, cd: 1.1 },
  runner: { hp: 4, sp: 3.5, dmg: 6, det: 14, m: 'z2', s: 1.02, cd: .9 },
  brute: { hp: 22, sp: 1.5, dmg: 20, det: 11, m: 'z3', s: 1.45, cd: 1.6 }
};

/* ---------- Peta kota Bandung ---------- */
const ROADS = [
  { x0: -50, x1: 50, z0: 7, z1: 13, h: 1 }, { x0: -50, x1: 50, z0: -41, z1: -35, h: 1 },
  { x0: -28.75, x1: -23.25, z0: -50, z1: 50 }, { x0: 23.25, x1: 28.75, z0: -50, z1: 50 }
];
const PLAZA = { x0: -21, x1: 21, z0: -16, z1: 9 };
function ov(a0, a1, b0, b1, c0, c1, d0, d1, m) { return a1 > c0 - m && a0 < c1 + m && b1 > d0 - m && b0 < d1 + m; }
function onRoad(x, z, m) { for (const r of ROADS) if (x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m) return true; return false; }
function inBld(x, z, m) { for (const b of B) if (x > b.x - b.fw - m && x < b.x + b.fw + m && z > b.z - b.fd - m && z < b.z + m) return true; return false; }
function solidNear(x, z, d) { for (const r of R) if (r.solid && Math.abs(r.x - x) < d && Math.abs(r.z - z) < d) return true; return false; }
function pushOut(o, rad) {
  for (const b of B) {
    const x0 = b.x - b.fw - rad, x1 = b.x + b.fw + rad, z0 = b.z - b.fd - rad, z1 = b.z + rad;
    if (o.x > x0 && o.x < x1 && o.z > z0 && o.z < z1) {
      const pl = o.x - x0, pr = x1 - o.x, pt = o.z - z0, pb = z1 - o.z, m = Math.min(pl, pr, pt, pb);
      if (m === pl) o.x = x0; else if (m === pr) o.x = x1; else if (m === pt) o.z = z0; else o.z = z1;
    }
  }
}
function planeGeo(w, l, ux, uy) {
  const g = new THREE.PlaneGeometry(w, l), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ux, uv.getY(i) * uy);
  return g;
}
function flat(m, geom, x, z, y) { const o = new THREE.Mesh(geom, m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); scene.add(o); statics.push(o); return o; }
function mkRoads() {
  flat(lawnMat, planeGeo(42, 25, 42 / 5.4, 25 / 5.4), 0, -3.5, .01);
  const vseg = [[-50, -41], [-35, 7], [13, 50]];
  ROADS.forEach(rd => {
    if (rd.h) {
      const L = rd.x1 - rd.x0, W = rd.z1 - rd.z0, cz = (rd.z0 + rd.z1) / 2;
      flat(swMat, planeGeo(L, W + 3.6, L / 4, (W + 3.6) / 4), 0, cz, .02);
      flat(roadHMat, planeGeo(L, W, L / 8, 1), 0, cz, .03);
    } else {
      const W = rd.x1 - rd.x0, cx = (rd.x0 + rd.x1) / 2;
      vseg.forEach(sg => {
        const L = sg[1] - sg[0], cz = (sg[0] + sg[1]) / 2;
        flat(swMat, planeGeo(W + 3.6, L, (W + 3.6) / 4, L / 4), cx, cz, .02);
        flat(roadVMat, planeGeo(W, L, 1, L / 8), cx, cz, .035);
      });
    }
  });
}
function addBld(tex, w, h, x, z, fw, fd) {
  const m = new THREE.MeshBasicMaterial({ map: tex, alphaTest: .4, transparent: true, side: THREE.DoubleSide }); tints.push(m);
  B.push({ x, z, w, h, fw, fd, mesh: spr(m, w, h, x, z), mat: m, op: 1 });
}
function bldOK(x, z, w) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - 4, z1 = z;
  if (x0 < -50 || x1 > 50 || z0 < -51 || z1 > 51) return false;
  if (Math.hypot(x, z) < 9) return false;
  for (const r of ROADS) if (ov(x0, x1, z0, z1, r.x0, r.x1, r.z0, r.z1, 1.4)) return false;
  if (ov(x0, x1, z0, z1, PLAZA.x0, PLAZA.x1, PLAZA.z0, PLAZA.z1, 0.5)) return false;
  for (const b of B) if (ov(x0, x1, z0, z1, b.x - b.fw, b.x + b.fw, b.z - b.fd, b.z, 1.2)) return false;
  return true;
}
function put(type, x, z, r, o) {
  o = o || {};
  if (Math.abs(x) > 47 || Math.abs(z) > 47) return false;
  if (!o.onRoad && onRoad(x, z, .5)) return false;
  if (inBld(x, z, 1.3) || solidNear(x, z, o.sp || 1.5)) return false;
  addRes(type, x, z, r); return true;
}
function scatter(type, n, r, o) {
  o = o || {}; let c = 0, t = 0;
  while (c < n && t < n * 40) { t++; const x = (r() * 2 - 1) * 47, z = (r() * 2 - 1) * 47; if (Math.hypot(x, z) < (o.minD || 0)) continue; if (put(type, x, z, r, o)) c++; }
}
function addRes(type, x, z, r) {
  const d = RD[type]; let mt = M[d.m], w = d.w, h = d.h;
  if (type === 'car') { const k = Math.floor(r() * 5); mt = M.cars[k]; if (k >= 3) { w = 3.8; h = 1.9; } }
  const s = spr(mt, w, h, x, z); const k = type === 'car' || type === 'bench' ? 1 : .88 + r() * .28;
  s.scale.set(k * (r() < .5 ? -1 : 1), k, 1);
  R.push({ type, x, z, hp: d.hp, show: true, ready: type !== 'bench', solid: !!d.solid, rad: d.rad, mesh: s, t: 0, shake: 0 });
}
function genWorld(r) {
  mkRoads();
  addBld(T.sate, 26, 13, 0, -16, 12.4, 5);
  const per = (x, z, w) => { if (bldOK(x, z, w)) addBld(T.b[Math.floor(r() * T.b.length)], w, w * 1.25, x, z, w / 2 * .92, 4); };
  for (let x = -44; x <= 44; x += 9) { per(x, -47, 8); per(x, 51, 8); }
  for (let z = -34; z <= 46; z += 11) { per(-46, z, 7); per(46, z, 7); }
  let n = 0, t = 0;
  while (n < 34 && t < 500) { t++; const w = [6, 7.5, 9][Math.floor(r() * 3)], x = (r() * 2 - 1) * 44, z = (r() * 2 - 1) * 46; if (bldOK(x, z, w)) { addBld(T.b[Math.floor(r() * T.b.length)], w, w * 1.25, x, z, w / 2 * .92, 4); n++; } }
  // pohon di sepanjang trotoar
  ROADS.forEach(rd => {
    if (rd.h) { for (let x = -46; x <= 46; x += 7 + r() * 3) [rd.z0 - 1.7, rd.z1 + 1.7].forEach(z => { if (r() < .45) put('tree', x, z, r, { sp: 3 }); }); }
    else { for (let z = -46; z <= 46; z += 7 + r() * 3) [rd.x0 - 1.7, rd.x1 + 1.7].forEach(x => { if (r() < .45) put('tree', x, z, r, { sp: 3 }); }); }
  });
  // taman Gasibu: pohon & kursi
  [-16, -9, 9, 16].forEach(x => { put('tree', x, 5.2, r, { sp: 2 }); put('tree', x + (r() - .5) * 2, -10, r, { sp: 2 }); });
  [-7, -2.5, 2.5, 7].forEach(x => put('bench', x, 5.6, r, { sp: .8 }));
  for (let i = 0; i < 10; i++) { const rd = ROADS[Math.floor(r() * ROADS.length)]; if (rd.h) put('bench', (r() * 2 - 1) * 44, r() < .5 ? rd.z0 - 1.6 : rd.z1 + 1.6, r, { sp: 1.5 }); else put('bench', r() < .5 ? rd.x0 - 1.6 : rd.x1 + 1.6, (r() * 2 - 1) * 44, r, { sp: 1.5 }); }
  // kendaraan mogok di jalan
  for (let i = 0, c = 0; i < 200 && c < 22; i++) {
    const rd = ROADS[Math.floor(r() * ROADS.length)]; let x, z;
    if (rd.h) { x = (r() * 2 - 1) * 46; z = (rd.z0 + rd.z1) / 2 + (r() < .5 ? -1.3 : 1.3); } else { z = (r() * 2 - 1) * 46; x = (rd.x0 + rd.x1) / 2 + (r() < .5 ? -1.3 : 1.3); }
    if (Math.hypot(x, z - 2) < 7 || solidNear(x, z, 3.4)) continue; addRes('car', x, z, r); c++;
  }
  // becak rusak di pinggir jalan (v1.0.4)
  for (let i = 0, c = 0; i < 120 && c < 4; i++) {
    const rd = ROADS[Math.floor(r() * ROADS.length)]; let x, z;
    if (rd.h) { x = (r() * 2 - 1) * 46; z = (rd.z0 + rd.z1) / 2 + (r() < .5 ? -2.6 : 2.6); }
    else { z = (r() * 2 - 1) * 46; x = (rd.x0 + rd.x1) / 2 + (r() < .5 ? -2.6 : 2.6); }
    if (Math.hypot(x, z - 2) < 7 || solidNear(x, z, 3)) continue; addRes('becak', x, z, r); c++;
  }
  scatter('tree', 28, r, { sp: 2.5 }); scatter('rock', 32, r, { sp: 2 }); scatter('grass', 75, r, { sp: .5 });
  scatter('bush', 22, r, { sp: 1.5 }); scatter('crate', 8, r, { sp: 2 });
  // sekitar titik mulai (taman)
  const near = (type, n, a, b) => { for (let i = 0, c = 0; i < n * 20 && c < n; i++) { const an = r() * 6.283, d = a + r() * (b - a); if (put(type, Math.cos(an) * d, 2 + Math.sin(an) * d * .6, r, { sp: 1.2 })) c++; } };
  near('grass', 8, 2, 9); near('bush', 3, 4, 10); near('rock', 2, 4, 10); near('crate', 1, 5, 11); near('tree', 2, 6, 12);
}
function clearWorld() {
  R.forEach(o => scene.remove(o.mesh)); Z.forEach(o => scene.remove(o.mesh)); F.forEach(o => scene.remove(o.mesh));
  B.forEach(o => { scene.remove(o.mesh); const i = tints.indexOf(o.mat); if (i >= 0) tints.splice(i, 1); });
  statics.forEach(o => { scene.remove(o); if (o.geometry && o.geometry.dispose) o.geometry.dispose(); });
  R = []; Z = []; F = []; B = []; statics = [];
}
function spawnZ(type, x, z) {
  const d = ZT[type]; const s = spr(MC[d.m].d[0], 1.5, 2.25, x, z); s.scale.setScalar(d.s);
  Z.push({ type, d, x, z, hp: d.hp, mesh: s, cd: 0, wvx: 0, wvz: 0, wt: 0, stun: 0, kx: 0, kz: 0, ph: Math.random() * 6, dir: 'd', fi: 0, aw: 0 });
}

/* ---------- Run baru ---------- */
function newRun() {
  clearWorld();
  const r = rng((Math.random() * 1e9) | 0);
  mut = MUTS[Math.floor(r() * MUTS.length)];
  scene.fog.near = mut.fog ? 10 : 16; scene.fog.far = mut.fog ? 24 : 34;
  genWorld(r);
  G = { time: 0, paused: false, over: false, menu: false, kills: 0, day: 1, spawnT: 0, cause: '', sate: false };
  const mx = 100 + (meta.perks.hp ? 25 : 0);
  Object.assign(P, { x: 0, z: 2, hp: mx, max: mx, hun: 100, san: 100, axe: !!meta.perks.axe, weapon: meta.perks.spear ? 'spear' : 'fist', torch: meta.perks.torch ? 90 : 0, torchLit: false, cd: 0, dir: 'd', fi: 0, wt: 0, swing: 0 });
  inv = { wood: 0, stone: 0, grass: 0, berry: 0, can: meta.perks.food ? 3 : 0, meat: 0, cooked: 0, bandage: 0, scrap: 0 };
  for (let i = 0, c = 0; i < 100 && c < 10; i++) { const an = r() * 6.283, d = 16 + r() * 28, x = Math.cos(an) * d, z = 2 + Math.sin(an) * d; if (Math.abs(x) > 47 || Math.abs(z) > 47 || inBld(x, z, 1)) continue; spawnZ('walker', x, z); c++; }
  ct.x = 0; ct.z = 2; lastDay = 1; dirty = true; actHeld = false; lit = 0;
  $('mutTxt').textContent = mut.n;
}

/* ---------- Aksi pemain ---------- */
function toast(s) { const e = $('toast'); e.textContent = s; e.style.opacity = 1; toastT = 1.7; }
function add(k, n) { inv[k] = (inv[k] || 0) + n; dirty = true; toast('+' + n + ' ' + NAMES[k]); snd(520, .08, 'triangle'); }
function weapon() {
  if (P.weapon === 'bat') return { dmg: 4, range: 2.3, cd: .8 };
  if (P.weapon === 'spear') return { dmg: 3, range: 3, cd: .5 };
  if (P.axe) return { dmg: 2, range: 2.2, cd: .5 };
  return { dmg: 1, range: 1.9, cd: .45 };
}
function hurt(n, cause) {
  P.hp -= n; flash = .7; vib(40); snd(140, .2, 'sawtooth', .06); G.cause = cause || 'zombie';
  if (P.hp <= 0 && !G.over) die();
}
function killZ(z) {
  scene.remove(z.mesh); Z.splice(Z.indexOf(z), 1); G.kills++; snd(200, .25, 'sawtooth');
  if (Math.random() < (z.type === 'brute' ? 1 : .45)) add('meat', 1);
  if (Math.random() < .15) add('scrap', 1);
}
function hitZ(z, dmg) {
  z.hp -= dmg; z.stun = .3; const dx = z.x - P.x, dz = z.z - P.z, d = Math.hypot(dx, dz) || 1;
  const k = z.type === 'brute' ? 2.5 : 5; z.kx = dx / d * k; z.kz = dz / d * k; snd(260, .1, 'square', .05); vib(15);
  if (z.hp <= 0) killZ(z);
}
function useRes(r) {
  const chop = P.axe ? 3 : 1;
  if (r.type === 'tree') {
    r.hp -= chop; r.shake = 1; snd(180, .08);
    if (r.hp <= 0) { r.show = false; r.ready = false; r.solid = false; add('wood', 2 + Math.floor(Math.random() * 2) + (P.axe ? 1 : 0)); }
  } else if (r.type === 'rock') {
    r.hp -= P.axe ? 2 : 1; r.shake = 1; snd(320, .08);
    if (r.hp <= 0) { r.show = false; r.ready = false; r.solid = false; add('stone', 1 + Math.floor(Math.random() * 2)); if (Math.random() < .25) add('scrap', 1); }
  } else if (r.type === 'grass') {
    r.show = false; r.ready = false; r.t = 70; add('grass', 1);
  } else if (r.type === 'bush') {
    r.ready = false; r.t = 100; r.mesh.material = M.bush0; add('berry', 2);
  } else if (r.type === 'crate' || r.type === 'car' || r.type === 'becak') {
    r.ready = false; if (r.type === 'crate') r.mesh.material = M.crate0; const L = mut.loot;
    add('scrap', 1 + Math.floor(Math.random() * 3));
    if (Math.random() < .5 * L) add('can', 1);
    if (Math.random() < .35 * L) add('bandage', 1);
    if (Math.random() < .2) { P.torch += 60; dirty = true; toast('+ Obor 60 detik'); }
    if (Math.random() < .08 && P.weapon !== 'bat') { P.weapon = 'bat'; dirty = true; toast('Dapat Pentungan Paku!'); }
  }
  P.cd = .35;
}
function act() {
  if (P.cd > 0 || G.paused || G.over || G.menu) return;
  const w = weapon(); let best = null, bd = w.range;
  for (const z of Z) { const d = Math.hypot(z.x - P.x, z.z - P.z); if (d < bd) { bd = d; best = z; } }
  if (best) { P.cd = w.cd; P.swing = .2; P.dir = dirFrom(best.x - P.x, best.z - P.z); hitZ(best, w.dmg); return; }
  let rr = null; bd = 2.5;
  for (const r of R) { if (!r.ready) continue; const d = Math.hypot(r.x - P.x, r.z - P.z); if (d < bd) { bd = d; rr = r; } }
  if (rr) { P.dir = dirFrom(rr.x - P.x, rr.z - P.z); P.swing = .2; useRes(rr); return; }
  for (const f of F) {
    if (Math.hypot(f.x - P.x, f.z - P.z) < 2.8) {
      P.cd = .5;
      if (inv.meat > 0) { inv.meat--; inv.cooked++; toast('Daging dimasak'); snd(300, .1); }
      else if (inv.wood > 0 && f.fuel < 190) { inv.wood--; f.fuel = Math.min(200, f.fuel + 45); toast('Api diberi kayu'); }
      else toast('Tidak ada yang bisa dilakukan');
      dirty = true; return;
    }
  }
  P.cd = .25; P.swing = .15;
}
function useItem(k) {
  if (!inv[k] || G.over || G.menu) return;
  if (k === 'berry') { P.hun = Math.min(100, P.hun + 10); }
  else if (k === 'can') { P.hun = Math.min(100, P.hun + 35); P.san = Math.min(100, P.san + 5); }
  else if (k === 'meat') { P.hun = Math.min(100, P.hun + 18); P.san = Math.max(0, P.san - 12); }
  else if (k === 'cooked') { P.hun = Math.min(100, P.hun + 32); P.hp = Math.min(P.max, P.hp + 5); }
  else if (k === 'bandage') { if (P.hp >= P.max) { toast('Darah masih penuh'); return; } P.hp = Math.min(P.max, P.hp + 25); }
  inv[k]--; dirty = true; snd(400, .12, 'triangle');
}
const RECIPES = [
  { id: 'axe', name: 'Kapak', desc: 'Tebang & pecah lebih cepat, damage 2', cost: { wood: 2, stone: 1 } },
  { id: 'spear', name: 'Tombak', desc: 'Damage 3, jangkauan jauh', cost: { wood: 2, stone: 1, grass: 2 } },
  { id: 'bat', name: 'Pentungan Paku', desc: 'Damage 4, ayunan lambat', cost: { wood: 2, scrap: 3 } },
  { id: 'torch', name: 'Obor', desc: '+90 detik cahaya malam', cost: { wood: 1, grass: 2 } },
  { id: 'fire', name: 'Api Unggun', desc: 'Menolak zombie, memulihkan kewarasan', cost: { wood: 3, stone: 2, grass: 1 } },
  { id: 'bandage', name: 'Perban', desc: 'Pulihkan 25 darah', cost: { grass: 2, scrap: 1 } }
];
function owned(r) { return (r.id === 'axe' && P.axe) || (r.id === 'spear' && P.weapon === 'spear') || (r.id === 'bat' && P.weapon === 'bat'); }
function renderCraft() {
  const l = $('recipes'); l.innerHTML = '';
  RECIPES.forEach(r => {
    const ok = Object.keys(r.cost).every(k => (inv[k] || 0) >= r.cost[k]) && !owned(r);
    const row = document.createElement('div'); row.className = 'rec' + (ok ? '' : ' no');
    row.innerHTML = '<div><b>' + r.name + (owned(r) ? ' (dimiliki)' : '') + '</b><small>' + r.desc + '</small><em>' +
      Object.keys(r.cost).map(k => NAMES[k] + ' ' + (inv[k] || 0) + '/' + r.cost[k]).join(', ') + '</em></div>';
    const b = document.createElement('button'); b.textContent = 'Buat'; b.disabled = !ok; b.onclick = () => craft(r); row.appendChild(b); l.appendChild(row);
  });
}
function craft(r) {
  for (const k in r.cost) inv[k] -= r.cost[k];
  if (r.id === 'axe') P.axe = true;
  else if (r.id === 'spear') P.weapon = 'spear';
  else if (r.id === 'bat') P.weapon = 'bat';
  else if (r.id === 'torch') P.torch += 90;
  else if (r.id === 'bandage') inv.bandage++;
  else if (r.id === 'fire') { placeFire(); closeCraft(); }
  dirty = true; snd(440, .15, 'triangle'); toast(r.name + ' dibuat');
  if ($('craft').style.display === 'flex') renderCraft();
}
function placeFire() {
  const x = P.x + DV[P.dir][0] * 1.5, z = P.z + DV[P.dir][1] * 1.5;
  const m = spr(M.logs, 1.4, .88, x, z); const fl = new THREE.Mesh(geo(.9, 1.25), M.flame); fl.position.set(0, .18, .06); m.add(fl);
  F.push({ x, z, fuel: 120, mesh: m, flame: fl });
}
function openCraft() { if (G.over || G.menu) return; G.paused = true; actHeld = false; $('craft').style.display = 'flex'; renderCraft(); }
function closeCraft() { $('craft').style.display = 'none'; G.paused = false; }
function showPause() { if (!G || G.menu || G.over || G.paused) return; G.paused = true; actHeld = false; $('pause').style.display = 'flex'; }
function resume() { $('pause').style.display = 'none'; G.paused = false; }

/* ---------- Mati & meta-progress ---------- */
function die() {
  G.over = true; actHeld = false;
  const gain = G.day * 8 + G.kills + (G.day >= 5 ? 20 : 0);
  meta.souls += gain; meta.runs++; meta.kills += G.kills; if (G.day > meta.best) meta.best = G.day; saveMeta();
  const cause = G.cause === 'lapar' ? 'Mati kelaparan' : 'Dimakan zombie';
  $('deathTxt').innerHTML = '<p>' + cause + '</p><p>Bertahan <b>' + G.day + ' hari</b> &middot; <b>' + G.kills + '</b> zombie dibunuh</p>' +
    '<p style="color:#f0c36a">+' + gain + ' jiwa (total ' + meta.souls + ')</p>';
  setTimeout(() => { $('death').style.display = 'flex'; }, 700);
  $('hud').style.display = 'none';
}
function showTitle() {
  newRun(); G.menu = true;
  $('hud').style.display = 'none'; ['death', 'pause', 'craft'].forEach(i => $('' + i).style.display = 'none');
  $('dark').style.background = 'none'; $('hurt').style.opacity = 0; hv = -1; $('perkPanel').style.display = 'none';
  $('title').style.display = 'block'; renderTitle();
}
function renderTitle() {
  $('statsTxt').textContent = 'Jiwa ' + meta.souls + '  /  Terbaik hari ' + meta.best + '  /  Percobaan ' + meta.runs;
  const l = $('perks'); l.innerHTML = '';
  PERKS.forEach(p => {
    const row = document.createElement('div'); row.className = 'perk';
    row.innerHTML = '<div><b>' + p.name + '</b><small>' + p.desc + '</small></div>';
    if (meta.perks[p.id]) { const o = document.createElement('div'); o.className = 'own'; o.textContent = 'Dimiliki'; row.appendChild(o); }
    else { const b = document.createElement('button'); b.textContent = p.cost + ' jiwa'; b.disabled = meta.souls < p.cost;
      b.onclick = () => { meta.souls -= p.cost; meta.perks[p.id] = 1; saveMeta(); snd(500, .15, 'triangle'); renderTitle(); }; row.appendChild(b); }
    l.appendChild(row);
  });
}
function startRun() {
  $('title').style.display = 'none'; $('death').style.display = 'none'; $('pause').style.display = 'none';
  newRun(); $('hud').style.display = 'block'; snd(220, .4, 'sine', .06); toast('Bandung sudah mati. Bertahanlah.');
}

/* ---------- Siklus waktu & cahaya ---------- */
function darkness(t) { if (t < .55) return 0; if (t < .65) return (t - .55) / .1; if (t < .9) return 1; return 1 - (t - .9) / .1; }
function applyLight() {
  const red = mut.red ? dark : 0, d = dark * (1 - .62 * lit), warm = lit * dark;
  const r = 1 - d * .7 + red * .12 + warm * .1, g = 1 - d * .72 - red * .2 + warm * .04, b = 1 - d * .45 - red * .3;
  for (const m of tints) m.color.setRGB(r, g, b);
  const br = .6 * (1 - dark) + .03 * dark + red * .05, bg = .63 * (1 - dark) + .04 * dark, bb = .48 * (1 - dark) + .09 * dark;
  scene.background.setRGB(br, bg, bb); scene.fog.color.setRGB(br, bg, bb);
}
function overlay() {
  const ov = $('dark'); const sc = window.innerHeight / 380;
  const tr = (150 + 200 * lit) * sc; ovR += (tr - ovR) * .08;
  let a = dark * (mut.red ? .8 : .86) * (1 - .12 * lit); if (P.san < 30) a += .12 + .08 * Math.sin(G.time * 3);
  if (a < .01) { ov.style.background = 'none'; return; }
  const c = mut.red ? '34,0,6' : '3,5,22', gl = (.22 * lit * dark).toFixed(2);
  ov.style.background = 'radial-gradient(circle at 50% 48%,rgba(255,176,72,' + gl + ') 0,rgba(255,176,72,0) ' + (ovR * 1.15 | 0) + 'px),' +
    'radial-gradient(circle at 50% 48%,rgba(' + c + ',0) ' + (ovR * .7 | 0) + 'px,rgba(' + c + ',' + Math.min(.95, a).toFixed(2) + ') ' + (ovR * 2 | 0) + 'px)';
}

/* ---------- Update ---------- */
function targetZ() {
  const base = 6 + Math.min(14, G.day * 1.5), night = 14 + Math.min(30, G.day * 3);
  let t = (base + (night - base) * dark) * mut.zm; if (P.san < 25) t += 5; return Math.floor(t);
}
function update(dt) {
  G.time += dt;
  const ph = G.time / DAY + .06, tt = ph % 1, day = 1 + Math.floor(ph);
  if (day !== lastDay) { lastDay = day; G.day = day; toast('Hari ' + day + ' dimulai'); }
  dark = darkness(tt);

  // gerak
  let ix = joy.x + ((keys.d || keys.ArrowRight) ? 1 : 0) - ((keys.a || keys.ArrowLeft) ? 1 : 0);
  let iz = joy.y + ((keys.s || keys.ArrowDown) ? 1 : 0) - ((keys.w || keys.ArrowUp) ? 1 : 0);
  const len = Math.hypot(ix, iz); if (len > 1) { ix /= len; iz /= len; }
  const moving = len > .12;
  if (moving) {
    const sp = 4.4 * (P.hun <= 0 ? .7 : 1);
    let nx = P.x + ix * sp * dt, nz = P.z + iz * sp * dt;
    for (const r of R) {
      if (!r.solid) continue; const dx = nx - r.x, dz = nz - r.z;
      if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5) continue;
      const d = Math.hypot(dx, dz), m = r.rad + .35; if (d < m && d > .001) { nx = r.x + dx / d * m; nz = r.z + dz / d * m; }
    }
    const np = { x: nx, z: nz }; pushOut(np, .35);
    P.x = Math.max(-48, Math.min(48, np.x)); P.z = Math.max(-48, Math.min(48, np.z));
    P.dir = dirFrom(ix, iz);
  }
  P.cd -= dt; if (actHeld) act();

  // torch
  P.torchLit = P.torch > 0 && dark > .2; P.tflame.visible = P.torchLit;
  lit += ((P.torchLit ? 1 : (nearFireD < 7 ? .8 : 0)) - lit) * Math.min(1, dt * 4);
  if (P.torchLit) { P.torch -= dt; if (P.torch <= 0) { P.torch = 0; dirty = true; toast('Obor padam'); } }

  // api unggun
  nearFireD = 99;
  for (let i = F.length - 1; i >= 0; i--) {
    const f = F[i]; f.fuel -= dt; const d = Math.hypot(f.x - P.x, f.z - P.z); if (d < nearFireD) nearFireD = d;
    const k = 1 + Math.sin(G.time * 18 + i) * .12; f.flame.scale.set(k, k + Math.sin(G.time * 11) * .1, 1);
    if (f.fuel <= 0) { scene.remove(f.mesh); F.splice(i, 1); toast('Api unggun padam'); }
  }

  // statistik
  P.hun = Math.max(0, P.hun - dt / 6 * mut.hung);
  if (P.hun <= 0) { P.hp -= dt * 1.5; G.cause = 'lapar'; if (P.hp <= 0 && !G.over) die(); }
  else if (P.hun > 70 && P.san > 30) P.hp = Math.min(P.max, P.hp + dt * .12);
  let nearZ = 0;

  // zombie
  const nm = 1 + dark * .25;
  for (let i = Z.length - 1; i >= 0; i--) {
    const z = Z[i], dx = P.x - z.x, dz = P.z - z.z, dist = Math.hypot(dx, dz) || .001;
    if (dist > 56) { scene.remove(z.mesh); Z.splice(i, 1); continue; }
    if (dist < 7) nearZ++;
    const sp = z.d.sp * nm; let vx = 0, vz = 0;
    let rep = null; for (const f of F) { if (Math.hypot(f.x - z.x, f.z - z.z) < 5.5) { rep = f; break; } }
    if (z.stun > 0) { z.stun -= dt; vx = z.kx; vz = z.kz; z.kx *= .9; z.kz *= .9; }
    else if (rep) { const fx = z.x - rep.x, fz = z.z - rep.z, fd = Math.hypot(fx, fz) || 1; vx = fx / fd * sp; vz = fz / fd * sp; }
    else if (dist < z.d.det * (1 + dark * .4) * (P.torchLit ? .8 : 1)) { vx = dx / dist * sp; vz = dz / dist * sp; }
    else {
      z.wt -= dt; if (z.wt <= 0) { z.wt = 2 + Math.random() * 3; const an = Math.random() * 6.283, on = Math.random() < .35 ? 0 : 1; z.wvx = Math.cos(an) * sp * .4 * on; z.wvz = Math.sin(an) * sp * .4 * on; }
      vx = z.wvx; vz = z.wvz;
    }
    z.x += vx * dt; z.z += vz * dt; pushOut(z, .35);
    z.x = Math.max(-48, Math.min(48, z.x)); z.z = Math.max(-48, Math.min(48, z.z));
    z.cd -= dt;
    if (dist < 1.15 && z.cd <= 0 && z.stun <= 0 && !G.over) { hurt(z.d.dmg, 'zombie'); z.cd = z.d.cd; }
    const m = z.mesh, mv = Math.abs(vx) + Math.abs(vz) > .2;
    if (dist < 1.6) z.dir = dirFrom(dx, dz); else if (mv) z.dir = dirFrom(vx, vz);
    if (mv) z.aw += dt * 7; z.fi = mv ? CYC[Math.floor(z.aw) % 4] : 1;
    m.material = MC[z.d.m][z.dir][z.fi];
    m.position.set(z.x, 0, z.z); m.rotation.z = 0;
  }
  if (G.over) return;

  // spawn
  G.spawnT -= dt;
  if (G.spawnT <= 0 && Z.length < targetZ()) {
    G.spawnT = .8;
    for (let tries = 0; tries < 6; tries++) {
      const an = Math.random() * 6.283, d = 22 + Math.random() * 8;
      const x = Math.max(-48, Math.min(48, P.x + Math.cos(an) * d)), z = Math.max(-48, Math.min(48, P.z + Math.sin(an) * d));
      if (Math.hypot(x - P.x, z - P.z) < 18 || inBld(x, z, 1)) continue;
      const rr = Math.random(); let type = 'walker';
      if (G.day >= 3 && rr < .1 + G.day * .01) type = 'brute'; else if (G.day >= 2 && rr < .35) type = 'runner';
      spawnZ(type, x, z); break;
    }
  }

  // kewarasan
  let ds;
  if (nearFireD < 6) ds = 1.5; else if (dark > .3) ds = -dark * (P.torchLit ? .4 : 1.4); else ds = .15;
  ds -= Math.min(nearZ, 5) * .25;
  P.san = Math.max(0, Math.min(100, P.san + ds * dt));

  // sumber daya
  for (const r of R) {
    if (!r.ready && (r.type === 'grass' || r.type === 'bush')) { r.t -= dt; if (r.t <= 0) { r.ready = true; r.show = true; if (r.type === 'bush') r.mesh.material = M.bush; } }
    const dx = r.x - P.x, dz = r.z - P.z; r.mesh.visible = r.show && dx * dx + dz * dz < 900;
    if (r.shake > 0) { r.shake -= dt * 4; r.mesh.rotation.z = Math.sin(G.time * 45) * .08 * Math.max(0, r.shake); } else r.mesh.rotation.z = 0;
  }

  // pemain
  const pm = P.mesh; P.swing -= dt;
  if (moving) P.wt += dt * 8; P.fi = moving ? CYC[Math.floor(P.wt) % 4] : 1;
  pm.material = MC.me[P.dir][P.fi];
  const lunge = P.swing > 0 ? Math.sin(Math.min(1, P.swing / .2) * Math.PI) * .35 : 0;
  pm.position.set(P.x + DV[P.dir][0] * lunge, 0, P.z + DV[P.dir][1] * lunge); pm.rotation.z = 0;
  const fp = FP[P.dir]; P.tflame.position.set(fp[0], fp[1], .04);
  if (!G.sate && Math.hypot(P.x, P.z + 16) < 16) { G.sate = true; toast('Gedung Sate, Bandung'); }
  for (const b of B) {
    const tg = (Math.abs(P.x - b.x) < b.w / 2 + .6 && P.z < b.z && b.z - P.z < b.h * .66 + 1.2) ? .32 : 1;
    b.op += (tg - b.op) * Math.min(1, dt * 8); b.mat.opacity = b.op;
    const bx = b.x - P.x, bz = b.z - P.z; b.mesh.visible = bx * bx + bz * bz < 1900;
  }
  P.tflame.scale.set(1 + Math.sin(G.time * 20) * .15, 1 + Math.sin(G.time * 13) * .12, 1);

  // timer UI
  toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0;
  invT -= dt; if (dirty || invT <= 0) { renderInv(); dirty = false; invT = .5; }
}
function renderInv() {
  const h = [];
  for (const k in NAMES) { const n = inv[k]; if (!n) continue; h.push('<span class="chip' + (USABLE[k] ? ' use' : '') + '" data-k="' + k + '">' + NAMES[k] + ' <b>' + n + '</b></span>'); }
  if (P.axe) h.push('<span class="chip eq">Kapak</span>');
  if (P.weapon !== 'fist') h.push('<span class="chip eq">' + (P.weapon === 'spear' ? 'Tombak' : 'Pentungan') + '</span>');
  if (P.torch > 0) h.push('<span class="chip eq">Obor ' + Math.ceil(P.torch) + 'd</span>');
  $('inv').innerHTML = h.join('');
}
function updateHud() {
  $('bH').style.width = Math.max(0, P.hp / P.max * 100) + '%';
  $('bF').style.width = P.hun + '%'; $('bS').style.width = P.san + '%';
  const tt = (G.time / DAY + .06) % 1; const lbl = tt < .55 ? 'Siang' : (tt < .65 ? 'Senja' : (tt < .9 ? 'Malam' : 'Fajar'));
  $('dayTxt').textContent = 'Hari ' + G.day + ' - ' + lbl;
  const fv = flash > 0 ? Math.min(1, flash) : (P.san < 20 ? .35 : 0);
  if (Math.abs(fv - hv) > .02) { $('hurt').style.opacity = fv; hv = fv; }
}

/* ---------- Loop ---------- */
let last = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
  if (flash > 0) flash -= dt * 1.5;
  if (!G || G.menu) return;
  if (!G.paused && !G.over) { update(dt); updateHud(); overlay(); }
  applyLight();
  ct.x += (P.x - ct.x) * Math.min(1, dt * 8); ct.z += (P.z - ct.z) * Math.min(1, dt * 8);
  cam.position.set(ct.x, 14, ct.z + 10); cam.lookAt(ct.x, 0, ct.z);
  renderer.render(scene, cam);
}

/* ---------- Input ---------- */
const jz = $('joyZone'), jb = $('joyBase'), jk = $('joyKnob');
jz.addEventListener('pointerdown', e => {
  if (joy.id !== null) return; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; jz.setPointerCapture(e.pointerId);
  jb.style.display = 'block'; jb.style.left = e.clientX + 'px'; jb.style.top = e.clientY + 'px'; jk.style.transform = 'translate(0,0)';
});
jz.addEventListener('pointermove', e => {
  if (e.pointerId !== joy.id) return; const dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, d = Math.hypot(dx, dy), k = Math.min(1, d / 50);
  const an = Math.atan2(dy, dx); joy.x = Math.cos(an) * k; joy.y = Math.sin(an) * k;
  jk.style.transform = 'translate(' + Math.cos(an) * k * 40 + 'px,' + Math.sin(an) * k * 40 + 'px)';
});
const joyEnd = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; jb.style.display = 'none'; };
jz.addEventListener('pointerup', joyEnd); jz.addEventListener('pointercancel', joyEnd);

const ba = $('btnAct');
ba.addEventListener('pointerdown', e => { e.preventDefault(); actHeld = true; });
['pointerup', 'pointercancel', 'pointerleave'].forEach(n => ba.addEventListener(n, () => { actHeld = false; }));
$('btnCraft').addEventListener('pointerdown', e => { e.preventDefault(); openCraft(); });
$('pauseBtn').addEventListener('pointerdown', e => { e.preventDefault(); showPause(); });
$('inv').addEventListener('pointerdown', e => { const c = e.target.closest('.use'); if (c) useItem(c.dataset.k); });
$('craftClose').onclick = closeCraft;
$('resumeBtn').onclick = resume;
$('menuBtn').onclick = showTitle;
$('startBtn').onclick = startRun;
$('againBtn').onclick = startRun;
$('toTitleBtn').onclick = showTitle;
$('perkBtn').onclick = () => { const p = $('perkPanel'); p.style.display = p.style.display === 'block' ? 'none' : 'block'; };
$('perkClose').onclick = () => { $('perkPanel').style.display = 'none'; };
$('quitBtn').onclick = () => { if (BR && BR.quit) BR.quit(); };
window.addEventListener('keydown', e => {
  keys[e.key] = true; if (e.key === ' ') { actHeld = true; e.preventDefault(); }
  if (e.key === 'c' || e.key === 'C') { if (G && G.paused && $('craft').style.display === 'flex') closeCraft(); else openCraft(); }
  if (e.key === 'Escape') showPause();
});
window.addEventListener('keyup', e => { keys[e.key] = false; if (e.key === ' ') actHeld = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) showPause(); });
window.__pause = showPause;
window.__back = function () {
  if (!splashDone) return true;
  if (!G) return false;
  if ($('perkPanel').style.display === 'block') { $('perkPanel').style.display = 'none'; return true; }
  if ($('craft').style.display === 'flex') { closeCraft(); return true; }
  if ($('pause').style.display === 'flex') { resume(); return true; }
  if ($('death').style.display === 'flex') { showTitle(); return true; }
  if (G.menu) return false;
  showPause(); return true;
};

/* ---------- Intro splash (tidak bisa dilewati) ---------- */
let splashDone = false;
function endSplash() {
  if (splashDone) return; splashDone = true;
  const sp = $('splash'); sp.style.opacity = 0; setTimeout(() => { sp.style.display = 'none'; }, 600);
  showTitle();
}
function startSplash() {
  const v = $('introVid'); if (!v) { endSplash(); return; }
  v.addEventListener('ended', endSplash); v.addEventListener('error', endSplash);
  setTimeout(() => { if (!splashDone && !(v.currentTime > 0)) endSplash(); }, 4500);
  setTimeout(endSplash, 12000);
  try {
    const p = v.play();
    if (p && p.catch) p.catch(() => { v.muted = true; const q = v.play(); if (q && q.catch) q.catch(endSplash); });
  } catch (e) { endSplash(); }
}

/* ---------- Mulai ---------- */
requestAnimationFrame(loop);
startSplash();
})();
