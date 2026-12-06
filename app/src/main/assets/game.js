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
function person(g, o) {
  blob(g, 36, 103, 22, 6, .4);
  limb(g, 31, 72, 29, 99, 9, o.pants); limb(g, 43, 72, 46, 99, 9, o.pants);
  if (!o.z) { g.beginPath(); g.moveTo(14, 46); g.lineTo(23, 46); g.lineTo(23, 72); g.lineTo(14, 72); g.closePath(); outlined(g, '#6b4a2a', 3); }
  g.beginPath(); g.moveTo(21, 42); g.lineTo(51, 42); g.lineTo(53, 76); g.lineTo(19, 76); g.closePath(); outlined(g, o.shirt, 4);
  if (o.z) {
    limb(g, 48, 48, 68, 56, 8, o.skin); limb(g, 46, 58, 66, 64, 8, o.skin);
    g.strokeStyle = '#5a0d0d'; g.lineWidth = 3; g.beginPath(); g.moveTo(26, 50); g.lineTo(34, 60); g.moveTo(40, 48); g.lineTo(46, 66); g.stroke();
  } else { limb(g, 24, 48, 20, 70, 8, o.shirt); limb(g, 48, 48, 60, 64, 8, o.shirt); }
  g.beginPath(); g.arc(36, 27, 16, 0, 7); outlined(g, o.skin, 4);
  if (o.z) {
    g.fillStyle = '#d92b2b'; g.beginPath(); g.arc(30, 25, 3, 0, 7); g.arc(42, 25, 3, 0, 7); g.fill();
    g.fillStyle = '#2a0a0a'; g.beginPath(); g.ellipse(36, 35, 5, 3, 0, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(22, 16); g.lineTo(26, 10); g.moveTo(34, 12); g.lineTo(38, 6); g.moveTo(44, 14); g.lineTo(50, 10); g.stroke();
  } else {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(30, 28, 3.6, 0, 7); g.arc(42, 28, 3.6, 0, 7); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(31.5, 28, 1.7, 0, 7); g.arc(43.5, 28, 1.7, 0, 7); g.fill();
    g.beginPath(); g.arc(36, 22, 16.5, Math.PI, 0); g.closePath(); outlined(g, '#9c2f2f', 4);
    g.fillStyle = '#7a2222'; g.fillRect(19, 20, 34, 6); g.strokeRect(19, 20, 34, 6);
  }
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
T.me = cv(72, 108, g => person(g, { skin: '#e0b48a', shirt: '#46628a', pants: '#3a3028' }));
T.z1 = cv(72, 108, g => person(g, { z: 1, skin: '#8fa77a', shirt: '#5b4a3a', pants: '#2f3a47' }));
T.z2 = cv(72, 108, g => person(g, { z: 1, skin: '#b5c2a8', shirt: '#7a2f2f', pants: '#3b3b3b' }));
T.z3 = cv(72, 108, g => person(g, { z: 1, skin: '#6f8a62', shirt: '#33333d', pants: '#241f1b' }));
T.logs = cv(64, 40, g => {
  blob(g, 32, 34, 28, 6, .4); limb(g, 8, 30, 54, 16, 9, '#5b432b'); limb(g, 10, 16, 56, 32, 9, '#6b4f33');
  g.fillStyle = '#8b8780'; [[6, 34], [20, 37], [44, 37], [58, 34]].forEach(p => { g.beginPath(); g.ellipse(p[0], p[1], 6, 4, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); });
});
T.flame = cv(40, 56, g => {
  g.beginPath(); g.moveTo(20, 54); g.bezierCurveTo(2, 44, 6, 24, 20, 2); g.bezierCurveTo(22, 20, 38, 28, 36, 42); g.bezierCurveTo(36, 50, 28, 54, 20, 54); g.closePath(); outlined(g, '#ff8a1f', 3);
  g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(20, 52); g.bezierCurveTo(10, 46, 12, 34, 20, 24); g.bezierCurveTo(28, 34, 30, 44, 20, 52); g.fill();
});
const gTex = cv(256, 256, (g, w, h) => {
  g.fillStyle = '#6a7a45'; g.fillRect(0, 0, w, h); const r = rng(7);
  const cols = ['#738451', '#5f6f3c', '#7a8a52', '#6b6a40'];
  for (let i = 0; i < 900; i++) { g.fillStyle = cols[i % 4]; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
  g.strokeStyle = '#4d5a30'; g.lineWidth = 1.5;
  for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 4, y - 3 - r() * 5); g.stroke(); }
  g.fillStyle = '#8a7650'; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 2, 1.5, 0, 0, 7); g.fill(); }
});
gTex.wrapS = gTex.wrapT = THREE.RepeatWrapping; gTex.repeat.set(26, 26);
gTex.generateMipmaps = true; gTex.minFilter = THREE.LinearMipmapLinearFilter;
const pTex = cv(128, 128, g => {
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 60);
  gr.addColorStop(0, 'rgba(92,72,48,.8)'); gr.addColorStop(.7, 'rgba(92,72,48,.5)'); gr.addColorStop(1, 'rgba(92,72,48,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});

/* ---------- Material (tint siang/malam) ---------- */
const tints = [];
function mat(tex, tint) {
  const m = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide });
  if (tint !== false) tints.push(m); return m;
}
const M = {};
['tree', 'rock', 'grass', 'bush', 'bush0', 'crate', 'crate0', 'me', 'z1', 'z2', 'z3', 'logs'].forEach(k => M[k] = mat(T[k]));
M.flame = new THREE.MeshBasicMaterial({ map: T.flame, alphaTest: 0.4, side: THREE.DoubleSide, fog: false });
const gMat = new THREE.MeshBasicMaterial({ map: gTex }); tints.push(gMat);
const pMat = new THREE.MeshBasicMaterial({ map: pTex, transparent: true, depthWrite: false }); tints.push(pMat);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), gMat); ground.rotation.x = -Math.PI / 2; scene.add(ground);

const PG = {};
function geo(w, h) { const k = w + 'x' + h; if (!PG[k]) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); PG[k] = g; } return PG[k]; }
function spr(m, w, h, x, z) { const s = new THREE.Mesh(geo(w, h), m); s.rotation.x = -0.7; s.position.set(x, 0, z); scene.add(s); return s; }

/* ---------- State ---------- */
let G = null, P = null, inv = {}, mut = MUTS[0];
let R = [], Z = [], F = [], patches = [];
let dark = 0, ovR = 150, nearFireD = 99, dirty = true, flash = 0, hv = -1, toastT = 0, actHeld = false, invT = 0, lastDay = 0;
const ct = { x: 0, z: 0 };
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const keys = {};

P = { x: 0, z: 0, hp: 100, max: 100, hun: 100, san: 100, axe: false, weapon: 'fist', torch: 0, torchLit: false, cd: 0, face: 1, swing: 0 };
P.mesh = spr(M.me, 1.5, 2.25, 0, 0);
P.tflame = new THREE.Mesh(geo(.5, .7), M.flame); P.tflame.position.set(.62, 1.15, .04); P.tflame.visible = false; P.mesh.add(P.tflame);

const RD = {
  tree: { m: 'tree', w: 3, h: 4.5, hp: 5, rad: .6 },
  rock: { m: 'rock', w: 2.2, h: 1.73, hp: 5, rad: .9 },
  grass: { m: 'grass', w: 1.1, h: 1.1, hp: 1, rad: 0 },
  bush: { m: 'bush', w: 1.8, h: 1.7, hp: 1, rad: 0 },
  crate: { m: 'crate', w: 1.5, h: 1.33, hp: 1, rad: .7 }
};
const ZT = {
  walker: { hp: 6, sp: 1.7, dmg: 8, det: 11, m: 'z1', s: 1, cd: 1.1 },
  runner: { hp: 4, sp: 3.5, dmg: 6, det: 14, m: 'z2', s: .92, cd: .9 },
  brute: { hp: 22, sp: 1.5, dmg: 20, det: 11, m: 'z3', s: 1.45, cd: 1.6 }
};

function addRes(type, x, z, r) {
  const d = RD[type]; const s = spr(M[d.m], d.w, d.h, x, z); const k = .88 + r() * .28; s.scale.set(k * (r() < .5 ? -1 : 1), k, 1);
  R.push({ type, x, z, hp: d.hp, show: true, ready: true, rad: d.rad, mesh: s, t: 0, shake: 0, sx: s.scale.x });
}
function genWorld(r) {
  const half = 48;
  const rand = (n, type, minD) => { for (let i = 0; i < n; i++) { let x, z, t = 0; do { x = (r() * 2 - 1) * half; z = (r() * 2 - 1) * half; t++; } while (Math.hypot(x, z) < minD && t < 20); addRes(type, x, z, r); } };
  const near = (n, type, a, b) => { for (let i = 0; i < n; i++) { const an = r() * 6.283, d = a + r() * (b - a); addRes(type, Math.cos(an) * d, Math.sin(an) * d, r); } };
  rand(130, 'tree', 5); rand(55, 'rock', 5); rand(110, 'grass', 2); rand(42, 'bush', 4); rand(16, 'crate', 6);
  near(6, 'tree', 4, 11); near(3, 'rock', 4, 10); near(8, 'grass', 2, 9); near(3, 'bush', 4, 10); near(1, 'crate', 6, 11);
  for (let i = 0; i < 30; i++) {
    const s = 5 + r() * 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), pMat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = r() * 6; m.position.set((r() * 2 - 1) * 55, .02, (r() * 2 - 1) * 55); scene.add(m); patches.push(m);
  }
}
function clearWorld() {
  R.forEach(o => scene.remove(o.mesh)); Z.forEach(o => scene.remove(o.mesh)); F.forEach(o => scene.remove(o.mesh)); patches.forEach(o => scene.remove(o));
  R = []; Z = []; F = []; patches = [];
}
function spawnZ(type, x, z) {
  const d = ZT[type]; const s = spr(M[d.m], 1.5, 2.25, x, z); s.scale.setScalar(d.s);
  Z.push({ type, d, x, z, hp: d.hp, mesh: s, cd: 0, wvx: 0, wvz: 0, wt: 0, stun: 0, kx: 0, kz: 0, ph: Math.random() * 6, face: 1 });
}

/* ---------- Run baru ---------- */
function newRun() {
  clearWorld();
  const r = rng((Math.random() * 1e9) | 0);
  mut = MUTS[Math.floor(r() * MUTS.length)];
  scene.fog.near = mut.fog ? 10 : 16; scene.fog.far = mut.fog ? 24 : 34;
  genWorld(r);
  G = { time: 0, paused: false, over: false, menu: false, kills: 0, day: 1, spawnT: 0, cause: '' };
  const mx = 100 + (meta.perks.hp ? 25 : 0);
  Object.assign(P, { x: 0, z: 0, hp: mx, max: mx, hun: 100, san: 100, axe: !!meta.perks.axe, weapon: meta.perks.spear ? 'spear' : 'fist', torch: meta.perks.torch ? 90 : 0, torchLit: false, cd: 0, face: 1, swing: 0 });
  inv = { wood: 0, stone: 0, grass: 0, berry: 0, can: meta.perks.food ? 3 : 0, meat: 0, cooked: 0, bandage: 0, scrap: 0 };
  for (let i = 0; i < 10; i++) { const an = r() * 6.283, d = 16 + r() * 28; spawnZ('walker', Math.cos(an) * d, Math.sin(an) * d); }
  ct.x = 0; ct.z = 0; lastDay = 1; dirty = true; actHeld = false;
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
    if (r.hp <= 0) { r.show = false; r.ready = false; add('wood', 2 + Math.floor(Math.random() * 2) + (P.axe ? 1 : 0)); }
  } else if (r.type === 'rock') {
    r.hp -= P.axe ? 2 : 1; r.shake = 1; snd(320, .08);
    if (r.hp <= 0) { r.show = false; r.ready = false; add('stone', 1 + Math.floor(Math.random() * 2)); if (Math.random() < .25) add('scrap', 1); }
  } else if (r.type === 'grass') {
    r.show = false; r.ready = false; r.t = 70; add('grass', 1);
  } else if (r.type === 'bush') {
    r.ready = false; r.t = 100; r.mesh.material = M.bush0; add('berry', 2);
  } else if (r.type === 'crate') {
    r.ready = false; r.mesh.material = M.crate0; const L = mut.loot;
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
  if (best) { P.cd = w.cd; P.swing = .2; P.face = best.x >= P.x ? 1 : -1; hitZ(best, w.dmg); return; }
  let rr = null; bd = 2.5;
  for (const r of R) { if (!r.ready) continue; const d = Math.hypot(r.x - P.x, r.z - P.z); if (d < bd) { bd = d; rr = r; } }
  if (rr) { P.swing = .2; useRes(rr); return; }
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
  const x = P.x + P.face * 1.5, z = P.z;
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
  $('title').style.display = 'flex'; renderTitle();
}
function renderTitle() {
  $('statsTxt').textContent = 'Jiwa: ' + meta.souls + '   Terbaik: ' + meta.best + ' hari   Percobaan: ' + meta.runs;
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
  newRun(); $('hud').style.display = 'block'; snd(220, .4, 'sine', .06);
}

/* ---------- Siklus waktu & cahaya ---------- */
function darkness(t) { if (t < .55) return 0; if (t < .65) return (t - .55) / .1; if (t < .9) return 1; return 1 - (t - .9) / .1; }
function applyLight() {
  const red = mut.red ? dark : 0;
  const r = 1 - dark * .7 + red * .12, g = 1 - dark * .72 - red * .2, b = 1 - dark * .45 - red * .3;
  for (const m of tints) m.color.setRGB(r, g, b);
  const br = .6 * (1 - dark) + .03 * dark + red * .05, bg = .63 * (1 - dark) + .04 * dark, bb = .48 * (1 - dark) + .09 * dark;
  scene.background.setRGB(br, bg, bb); scene.fog.color.setRGB(br, bg, bb);
}
function overlay() {
  const ov = $('dark'); const sc = window.innerHeight / 380;
  const tr = (150 + (P.torchLit ? 90 : 0) + (nearFireD < 7 ? 130 : 0)) * sc; ovR += (tr - ovR) * .08;
  let a = dark * (mut.red ? .8 : .86); if (P.san < 30) a += .12 + .08 * Math.sin(G.time * 3);
  if (a < .01) { ov.style.background = 'none'; return; }
  const c = mut.red ? '34,0,6' : '3,5,22';
  ov.style.background = 'radial-gradient(circle at 50% 56%,rgba(' + c + ',0) ' + (ovR * .6 | 0) + 'px,rgba(' + c + ',' + Math.min(.95, a).toFixed(2) + ') ' + (ovR * 1.9 | 0) + 'px)';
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
      if (!r.rad || !r.ready) continue; const dx = nx - r.x, dz = nz - r.z;
      if (Math.abs(dx) > 1.5 || Math.abs(dz) > 1.5) continue;
      const d = Math.hypot(dx, dz), m = r.rad + .35; if (d < m && d > .001) { nx = r.x + dx / d * m; nz = r.z + dz / d * m; }
    }
    P.x = Math.max(-48, Math.min(48, nx)); P.z = Math.max(-48, Math.min(48, nz));
    if (Math.abs(ix) > .2) P.face = ix > 0 ? 1 : -1;
  }
  P.cd -= dt; if (actHeld) act();

  // torch
  P.torchLit = P.torch > 0 && dark > .2; P.tflame.visible = P.torchLit;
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
    z.x = Math.max(-50, Math.min(50, z.x + vx * dt)); z.z = Math.max(-50, Math.min(50, z.z + vz * dt));
    if (Math.abs(vx) > .1) z.face = vx > 0 ? 1 : -1;
    z.cd -= dt;
    if (dist < 1.15 && z.cd <= 0 && z.stun <= 0 && !G.over) { hurt(z.d.dmg, 'zombie'); z.cd = z.d.cd; }
    const m = z.mesh, mv = Math.abs(vx) + Math.abs(vz) > .2;
    m.position.set(z.x, mv ? Math.abs(Math.sin(G.time * 7 + z.ph)) * .12 : 0, z.z);
    m.rotation.z = Math.sin(G.time * 5 + z.ph) * .07; m.scale.x = z.face * z.d.s;
  }
  if (G.over) return;

  // spawn
  G.spawnT -= dt;
  if (G.spawnT <= 0 && Z.length < targetZ()) {
    G.spawnT = .8;
    for (let tries = 0; tries < 6; tries++) {
      const an = Math.random() * 6.283, d = 22 + Math.random() * 8;
      const x = Math.max(-48, Math.min(48, P.x + Math.cos(an) * d)), z = Math.max(-48, Math.min(48, P.z + Math.sin(an) * d));
      if (Math.hypot(x - P.x, z - P.z) < 18) continue;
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
  pm.position.set(P.x, moving ? Math.abs(Math.sin(G.time * 10)) * .14 : 0, P.z);
  pm.scale.x = P.face; pm.rotation.z = moving ? Math.sin(G.time * 10) * .06 : 0;
  if (P.swing > 0) pm.rotation.z += -P.face * Math.sin(P.swing * 15) * .35;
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
  if (G && !G.paused && !G.over && !G.menu) { update(dt); updateHud(); overlay(); }
  else if (G && G.menu) { G.time += dt; dark = 0; ct.x = Math.sin(G.time * .1) * 6; ct.z = Math.cos(G.time * .1) * 6; $('dark').style.background = 'none'; }
  applyLight();
  ct.x += (P.x - ct.x) * Math.min(1, dt * 8) * (G && G.menu ? 0 : 1); ct.z += (P.z - ct.z) * Math.min(1, dt * 8) * (G && G.menu ? 0 : 1);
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
  if (!G) return false;
  if ($('craft').style.display === 'flex') { closeCraft(); return true; }
  if ($('pause').style.display === 'flex') { resume(); return true; }
  if ($('death').style.display === 'flex') { showTitle(); return true; }
  if (G.menu) return false;
  showPause(); return true;
};

/* ---------- Mulai ---------- */
showTitle();
requestAnimationFrame(loop);
})();
