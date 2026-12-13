'use strict';
/* ============================================================
   EXTINCT DEAD v2.1.0 — arena brawler isometrik
   Aset: model Blender (GLB) dimainkan real-time oleh Three.js.
   Arsitektur zona: dunia dibagi zona-zona modular (ruangan,
   lantai, jalan, distrik) yang dimuat/dibuang satu per satu.
   Zona pertama: ruangan lift. Jalan menuju open world:
   tambah entri ZONES baru + model GLB zonanya.
   ============================================================ */

// ---------- Pemuat GLB ringkas (tanpa tekstur/animasi/skinning) ----------
function parseGLB(buffer) {
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('Bukan file GLB');
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLen)));
  let bin = null;
  const binOff = 20 + jsonLen;
  if (binOff + 8 <= buffer.byteLength) {
    const binLen = dv.getUint32(binOff, true);
    bin = new Uint8Array(buffer, binOff + 8, binLen);
  }
  const compSize = { 5120:1, 5121:1, 5122:2, 5123:2, 5125:4, 5126:4 };
  const compType = { 5120:Int8Array, 5121:Uint8Array, 5122:Int16Array,
                     5123:Uint16Array, 5125:Uint32Array, 5126:Float32Array };
  const typeCount = { SCALAR:1, VEC2:2, VEC3:3, VEC4:4, MAT4:16 };
  function accessor(i) {
    const a = json.accessors[i];
    const bv = json.bufferViews[a.bufferView];
    const n = typeCount[a.type];
    const Arr = compType[a.componentType];
    const total = a.count * n;
    const stride = bv.byteStride || 0;
    const base = (bv.byteOffset || 0) + (a.byteOffset || 0);
    if (!stride || stride === n * compSize[a.componentType]) {
      return new Arr(bin.buffer, bin.byteOffset + base, total);
    }
    const out = new Arr(total);
    const view = new DataView(bin.buffer, bin.byteOffset);
    for (let k = 0; k < a.count; k++) {
      for (let c = 0; c < n; c++) {
        const off = base + k * stride + c * compSize[a.componentType];
        out[k * n + c] = a.componentType === 5126 ? view.getFloat32(off, true)
          : a.componentType === 5125 ? view.getUint32(off, true)
          : a.componentType === 5123 ? view.getUint16(off, true)
          : view.getUint8(off);
      }
    }
    return out;
  }
  const materials = (json.materials || []).map(m => {
    const pbr = m.pbrMetallicRoughness || {};
    const c = pbr.baseColorFactor || [1, 1, 1, 1];
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(c[0], c[1], c[2]),
      roughness: pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.8,
      metalness: pbr.metallicFactor || 0
    });
    mat.name = m.name || '';
    return mat;
  });
  function buildNode(idx) {
    const n = json.nodes[idx];
    const obj = new THREE.Group();
    obj.name = n.name || ('node' + idx);
    if (n.matrix) {
      obj.applyMatrix4(new THREE.Matrix4().fromArray(n.matrix));
    } else {
      if (n.translation) obj.position.fromArray(n.translation);
      if (n.rotation) obj.quaternion.fromArray(n.rotation);
      if (n.scale) obj.scale.fromArray(n.scale);
    }
    if (n.mesh !== undefined) {
      json.meshes[n.mesh].primitives.forEach(p => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(accessor(p.attributes.POSITION), 3));
        if (p.attributes.NORMAL !== undefined)
          geo.setAttribute('normal', new THREE.BufferAttribute(accessor(p.attributes.NORMAL), 3));
        if (p.indices !== undefined)
          geo.setIndex(new THREE.BufferAttribute(accessor(p.indices), 1));
        const mesh = new THREE.Mesh(geo,
          p.material !== undefined ? materials[p.material] : new THREE.MeshStandardMaterial());
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        obj.add(mesh);
      });
    }
    (n.children || []).forEach(c => obj.add(buildNode(c)));
    return obj;
  }
  const root = new THREE.Group();
  json.scenes[json.scene || 0].nodes.forEach(i => root.add(buildNode(i)));
  return root;
}
function loadGLB(url) {
  // WebView Android memblokir fetch ke file:// (Failed to fetch),
  // jadi model GLB tertanam base64 di models.js dan di-decode di sini.
  const nama = url.split('/').pop();
  const b64 = (window.MODEL_B64 || {})[nama];
  if (!b64) return Promise.reject(new Error('Model tidak ditemukan: ' + nama));
  const bin = atob(b64);
  const buf = new ArrayBuffer(bin.length);
  const view = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) view[i] = bin.charCodeAt(i);
  return Promise.resolve(parseGLB(buf));
}

// ---------- Data zona (fondasi open world) ----------
const ZONES = [
  {
    id: 'lantai1-lift',
    nama: 'Lantai 1 — Ruangan Lift',
    model: 'models/ruangan-lift.glb',
    batas: 4.05,                       // setengah ukuran area jalan
    spawnPemain: { x: -1.6, z: -2.75 },
    dialog: '<b>Penjaga:</b> “Ingat, jangan pukul yang pakai jaket biru.”',
    musuh: [
      { x: 1.1, z: 0.4, jaket: 0xa33327, celana: 0x2e2a26 },
      { x: 3.0, z: -1.3, jaket: 0xd9a62e, celana: 0x33373d },
      { x: -3.1, z: 1.4, jaket: 0x3d4a3a, celana: 0x2b2b2b }
    ],
    penghalang: [ // lingkaran tabrakan prop: x, z, radius
      { x: 3.6, z: 2.6, r: 0.85 }, { x: 2.35, z: 3.3, r: 0.7 },
      { x: -3.8, z: 3.4, r: 0.5 }, { x: -3.05, z: 3.75, r: 0.5 },
      { x: 2.9, z: -3.9, r: 1.15 }, { x: -4.25, z: -0.9, r: 0.85 }
    ]
  }
];

// ---------- Renderer / scene / kamera isometrik ----------
const container = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
if ('outputEncoding' in renderer && THREE.sRGBEncoding !== undefined)
  renderer.outputEncoding = THREE.sRGBEncoding;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x232833);
scene.fog = new THREE.Fog(0x232833, 30, 60);

let camera;
function buatKamera() {
  const a = window.innerWidth / window.innerHeight;
  const s = a < 1 ? 8.6 : 6.4; // potret butuh pandangan lebih lebar
  camera = new THREE.OrthographicCamera(-s * a, s * a, s, -s, 0.1, 100);
  camera.position.set(13, 12.5, 13);
  camera.lookAt(0, 0.6, 0);
}
buatKamera();
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  buatKamera();
});

scene.add(new THREE.HemisphereLight(0xfff2dd, 0x3a4152, 0.85));
const matahari = new THREE.DirectionalLight(0xffe8c4, 1.15);
matahari.position.set(7, 13, 5);
matahari.castShadow = true;
matahari.shadow.mapSize.set(2048, 2048);
matahari.shadow.camera.left = -9; matahari.shadow.camera.right = 9;
matahari.shadow.camera.top = 9; matahari.shadow.camera.bottom = -9;
matahari.shadow.camera.far = 40;
matahari.shadow.bias = -0.0004;
scene.add(matahari);
const lampuRuangan = new THREE.PointLight(0xffd9a0, 0.55, 18);
lampuRuangan.position.set(0, 3.6, 0);
scene.add(lampuRuangan);

// ---------- Karakter ----------
let templateKarakter = null;
function buatKarakter(jaket, celana) {
  const root = templateKarakter.clone(true);
  const bagian = {};
  root.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = false;
      o.material = o.material.clone();
      if (o.material.name === 'KarakterJaket') o.material.color.setHex(jaket);
      if (o.material.name === 'KarakterCelana') o.material.color.setHex(celana);
    }
    if (o.name) bagian[o.name.replace('Karakter', '')] = o;
  });
  return {
    root, bagian, hp: 100, hidup: true, faseJalan: Math.random() * 6,
    kecepatan: 0, arah: 0, pukulTimer: 0, pukulSisi: 1, kenaTimer: 0,
    jatuh: 0, vx: 0, vz: 0, jedaSerang: 0,
    combo: 0, comboTimer: 0, tendangTimer: 0, stagger: 0,
    bersenjata: false, senapan: null, amunisi: 0, bidik: 0,
    tembakTimer: 0, rentetan: 0, jatuhArah: 1
  };
}
function animasiKarakter(k, dt, bergerak) {
  const b = k.bagian;
  k.faseJalan += dt * (bergerak ? 11 : 2.2);
  const ayun = bergerak ? Math.sin(k.faseJalan) * 0.62 : Math.sin(k.faseJalan) * 0.05;
  if (b.KakiKiriAtas) b.KakiKiriAtas.rotation.x = ayun;
  if (b.KakiKananAtas) b.KakiKananAtas.rotation.x = -ayun;
  if (b.KakiKiriBawah) b.KakiKiriBawah.rotation.x = Math.max(0, -Math.sin(k.faseJalan)) * (bergerak ? 0.8 : 0.05);
  if (b.KakiKananBawah) b.KakiKananBawah.rotation.x = Math.max(0, Math.sin(k.faseJalan)) * (bergerak ? 0.8 : 0.05);
  if (b.LenganKiriAtas) b.LenganKiriAtas.rotation.x = -ayun * 0.85;
  if (b.LenganKananAtas) b.LenganKananAtas.rotation.x = ayun * 0.85;
  if (b.LenganKiriBawah) b.LenganKiriBawah.rotation.x = -0.35;
  if (b.LenganKananBawah) b.LenganKananBawah.rotation.x = -0.35;
  if (b.Badan) b.Badan.rotation.x = bergerak ? 0.1 : 0.02;
  // pose siaga membidik senapan dua tangan
  if (k.bersenjata) {
    k.bidik = Math.min(1, k.bidik + dt * 3.2);
    const t = k.bidik;
    if (b.LenganKananAtas) b.LenganKananAtas.rotation.x = -1.18 * t + (bergerak ? ayun * 0.2 : 0);
    if (b.LenganKananBawah) b.LenganKananBawah.rotation.x = -0.5 * t;
    if (b.LenganKiriAtas) b.LenganKiriAtas.rotation.x = -0.98 * t;
    if (b.LenganKiriBawah) b.LenganKiriBawah.rotation.x = -0.72 * t;
    if (b.Badan) { b.Badan.rotation.y = -0.28 * t; b.Badan.rotation.x = 0.12 * t; }
    if (b.Kepala) b.Kepala.rotation.x = 0.1 * t;
  }
  // tendangan penutup combo: kaki menyapu, badan berputar
  if (k.tendangTimer > 0) {
    k.tendangTimer -= dt;
    const t = 1 - Math.max(0, k.tendangTimer) / 0.42;
    const sapu = Math.sin(Math.min(1, t) * Math.PI);
    if (b.KakiKananAtas) b.KakiKananAtas.rotation.x = -1.5 * sapu;
    if (b.KakiKananBawah) b.KakiKananBawah.rotation.x = 0.25 * sapu;
    if (b.Badan) { b.Badan.rotation.y = -0.85 * sapu; b.Badan.rotation.x = -0.22 * sapu; }
    if (b.LenganKiriAtas) b.LenganKiriAtas.rotation.x = 0.9 * sapu;
    if (b.LenganKananAtas) b.LenganKananAtas.rotation.x = -0.9 * sapu;
  }
  // tersentak kena pukul: kepala dan badan terlempar ke belakang
  if (k.stagger > 0) {
    k.stagger -= dt;
    const e = Math.max(0, k.stagger) / 0.32;
    if (b.Badan) b.Badan.rotation.x = -0.42 * e;
    if (b.Kepala) b.Kepala.rotation.x = -0.55 * e;
    if (b.LenganKiriAtas) b.LenganKiriAtas.rotation.x = 0.8 * e;
    if (b.LenganKananAtas) b.LenganKananAtas.rotation.x = 0.65 * e;
  }
  // pukulan: lengan kanan/kiri bergantian menyodok ke depan
  if (k.pukulTimer > 0) {
    k.pukulTimer -= dt;
    const t = 1 - Math.max(0, k.pukulTimer) / 0.28;         // 0..1
    const sodok = Math.sin(Math.min(1, t) * Math.PI);        // naik lalu turun
    const atas = k.pukulSisi > 0 ? b.LenganKananAtas : b.LenganKiriAtas;
    const bawah = k.pukulSisi > 0 ? b.LenganKananBawah : b.LenganKiriBawah;
    if (atas) atas.rotation.x = -1.45 * sodok;
    if (bawah) bawah.rotation.x = -0.15 * sodok;
    if (b.Badan) b.Badan.rotation.y = -0.45 * sodok * k.pukulSisi;
  } else if (b.Badan) b.Badan.rotation.y = 0;
  // kilat merah saat kena pukul
  if (k.kenaTimer > 0) {
    k.kenaTimer -= dt;
    const e = Math.max(0, k.kenaTimer) / 0.18;
    k.root.traverse(o => { if (o.isMesh) o.material.emissive.setRGB(e * 0.55, e * 0.08, e * 0.05); });
  }
  // jatuh lemas ala ragdoll sederhana
  if (!k.hidup && k.jatuh < 1) {
    k.jatuh = Math.min(1, k.jatuh + dt * 2.6);
    const e = 1 - Math.pow(1 - k.jatuh, 3);
    k.root.rotation.x = -Math.PI / 2 * e * k.jatuhArah;
    k.root.rotation.z = 0.35 * e * (k.jatuhArah > 0 ? 1 : -1);
    k.root.position.y = 0.18 * Math.sin(e * Math.PI) ;
    if (b.LenganKiriAtas) b.LenganKiriAtas.rotation.z = 0.9 * e;
    if (b.LenganKananAtas) b.LenganKananAtas.rotation.z = -0.7 * e;
  }
}

// ---------- Keadaan permainan ----------
let zona = null, pemain = null, daftarMusuh = [], bermain = false, selesai = false;
let templateSenapan = null, senjataJatuh = [], efekTembak = [];
let slowmo = 0, introTimer = 0, pintuLift = [];
const elTombol = document.getElementById('btnpukul');
let guncang = 0;
const elMusuh = document.getElementById('musuh');
const elHp = document.getElementById('hpfill');
const elDialog = document.getElementById('dialog');
const elOverlay = document.getElementById('overlay');

function tampilDialog(html, ms) {
  elDialog.innerHTML = html;
  elDialog.style.opacity = '1';
  clearTimeout(tampilDialog._t);
  tampilDialog._t = setTimeout(() => { elDialog.style.opacity = '0'; }, ms || 3400);
}
function getar(ms) {
  if (window.AndroidBridge && AndroidBridge.vibrate) AndroidBridge.vibrate(ms);
  else if (navigator.vibrate) navigator.vibrate(ms);
}
let audioCtx = null;
function bunyi(freq, dur, gain) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.45), audioCtx.currentTime + dur);
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio opsional */ }
}

function pasangSenapan(k) {
  const s = templateSenapan.clone(true);
  s.scale.setScalar(1.35);
  s.position.set(0.17, 0.34, 0.3);
  s.rotation.set(0.04, -0.06, 0);
  s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); } });
  k.bagian.Badan.add(s);
  k.senapan = s;
  k.bersenjata = true;
  k.bidik = 0;
}
function jatuhkanSenapan(k) {
  if (!k.bersenjata || !k.senapan) return;
  const s = k.senapan;
  const pos = new THREE.Vector3();
  s.getWorldPosition(pos);
  k.bagian.Badan.remove(s);
  s.position.copy(pos);
  s.position.y = Math.max(0.55, pos.y);
  s.rotation.set(0, Math.random() * Math.PI * 2, 0);
  scene.add(s);
  senjataJatuh.push({ objek: s, vx: (Math.random() - 0.5) * 4.4,
    vz: (Math.random() - 0.5) * 4.4, vy: 2.4, putar: 9 + Math.random() * 7 });
  k.senapan = null;
  k.bersenjata = false;
  k.bidik = 0;
}
function tembak(penembak, target, peluangKena, kerusakan) {
  const asal = penembak.root.position.clone();
  asal.y = 1.42;
  asal.x += Math.sin(penembak.arah) * 0.85;
  asal.z += Math.cos(penembak.arah) * 0.85;
  const kena = Math.random() < peluangKena;
  const tujuan = target.root.position.clone();
  tujuan.y = 1.25;
  if (!kena) { tujuan.x += (Math.random() - 0.5) * 2.4; tujuan.z += (Math.random() - 0.5) * 2.4; }
  const geo = new THREE.BufferGeometry().setFromPoints([asal, tujuan]);
  const garis = new THREE.Line(geo, new THREE.LineBasicMaterial({
    color: 0xffd98a, transparent: true, opacity: 0.95 }));
  scene.add(garis);
  const kilat = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.95 }));
  kilat.position.copy(asal);
  scene.add(kilat);
  efekTembak.push({ garis, kilat, umur: 0.09 });
  lampuRuangan.intensity = 1.7;
  bunyi(720, 0.07, 0.16);
  guncang = Math.max(guncang, 0.08);
  penembak.bidik = 0.82; // hentakan bahu
  if (kena && target.hidup) {
    target.hp -= kerusakan;
    target.kenaTimer = 0.18;
    target.stagger = 0.32;
    if (target === pemain) { getar(50); perbaruiHud(); }
    if (target.hp <= 0) {
      target.hidup = false;
      target.jatuhArah = Math.random() < 0.5 ? 1 : -1;
      jatuhkanSenapan(target);
      bunyi(60, 0.35, 0.35);
      perbaruiHud();
      if (target === pemain) kalah();
      else if (daftarMusuh.every(m => !m.hidup)) menang();
    }
  }
}
function tabrakan(pos, radius) {
  const b = zona.batas;
  pos.x = Math.max(-b, Math.min(b, pos.x));
  pos.z = Math.max(-b, Math.min(b, pos.z));
  zona.penghalang.forEach(p => {
    const dx = pos.x - p.x, dz = pos.z - p.z;
    const d = Math.hypot(dx, dz), min = p.r + radius;
    if (d > 0.001 && d < min) { pos.x = p.x + dx / d * min; pos.z = p.z + dz / d * min; }
  });
}

function muatZona(z) {
  zona = z;
  return loadGLB(z.model).then(model => {
    scene.add(model);
    pintuLift = [];
    model.traverse(o => {
      if (o.name === 'LiftPintuKiri' || o.name === 'LiftPintuKanan') {
        o.userData.xBuka = o.position.x;
        o.position.x += o.name === 'LiftPintuKiri' ? 0.3 : -0.3;
        pintuLift.push(o);
      }
    });
    pemain = buatKarakter(0x2e5fa3, 0x3a3f47);
    pemain.root.position.set(z.spawnPemain.x, 0, z.spawnPemain.z - 0.85);
    pemain.arah = 0;
    scene.add(pemain.root);
    daftarMusuh = z.musuh.map(m => {
      const k = buatKarakter(m.jaket, m.celana);
      k.root.position.set(m.x, 0, m.z);
      k.hp = 90;
      pasangSenapan(k);
      scene.add(k.root);
      return k;
    });
    perbaruiHud();
  });
}
function perbaruiHud() {
  elMusuh.textContent = 'MUSUH ' + daftarMusuh.filter(m => m.hidup).length;
  elHp.style.width = Math.max(0, pemain.hp) + '%';
}

// ---------- Masukan: joystick + tombol pukul + papan ketik ----------
const joy = { aktif: false, id: null, dx: 0, dy: 0 };
const elJoy = document.getElementById('joy');
const elKnob = document.getElementById('joyknob');
function joyGerak(e) {
  const r = elJoy.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2);
  let dy = e.clientY - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy), maks = r.width / 2 - 8;
  if (d > maks) { dx = dx / d * maks; dy = dy / d * maks; }
  joy.dx = dx / maks; joy.dy = dy / maks;
  elKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
elJoy.addEventListener('pointerdown', e => { joy.aktif = true; joy.id = e.pointerId; elJoy.setPointerCapture(e.pointerId); joyGerak(e); });
elJoy.addEventListener('pointermove', e => { if (joy.aktif && e.pointerId === joy.id) joyGerak(e); });
function joyLepas(e) {
  if (e.pointerId !== joy.id) return;
  joy.aktif = false; joy.dx = 0; joy.dy = 0;
  elKnob.style.transform = 'translate(-50%,-50%)';
}
elJoy.addEventListener('pointerup', joyLepas);
elJoy.addEventListener('pointercancel', joyLepas);

const tombol = {};
window.addEventListener('keydown', e => { tombol[e.key.toLowerCase()] = true; if (e.key === ' ') pukul(); });
window.addEventListener('keyup', e => { tombol[e.key.toLowerCase()] = false; });
document.getElementById('btnpukul').addEventListener('pointerdown', e => { e.preventDefault(); pukul(); });

function vektorGerak() {
  let dx = joy.dx, dy = joy.dy;
  if (tombol['a'] || tombol['arrowleft']) dx -= 1;
  if (tombol['d'] || tombol['arrowright']) dx += 1;
  if (tombol['w'] || tombol['arrowup']) dy -= 1;
  if (tombol['s'] || tombol['arrowdown']) dy += 1;
  const d = Math.hypot(dx, dy);
  if (d > 1) { dx /= d; dy /= d; }
  // layar -> dunia isometrik (kamera di kuadran +x +z)
  return { x: (dx + dy) * Math.SQRT1_2, z: (-dx + dy) * Math.SQRT1_2, besar: Math.min(1, d) };
}

function pukul() {
  if (!bermain || selesai || !pemain.hidup || introTimer > 0) return;
  if (pemain.bersenjata) {
    if (pemain.tembakTimer > 0) return;
    pemain.tembakTimer = 0.16;
    pemain.amunisi--;
    let terdekat = null, jarakMin = 99;
    daftarMusuh.forEach(m => {
      if (!m.hidup) return;
      const d = pemain.root.position.distanceTo(m.root.position);
      if (d < jarakMin) { jarakMin = d; terdekat = m; }
    });
    if (terdekat) {
      const p = pemain.root.position, q = terdekat.root.position;
      pemain.arah = Math.atan2(q.x - p.x, q.z - p.z);
      tembak(pemain, terdekat, 0.88, 46);
    }
    if (pemain.amunisi <= 0) {
      jatuhkanSenapan(pemain);
      tampilDialog('<b>Amunisi habis.</b> Kembali ke tangan kosong.', 2200);
    }
    return;
  }
  if (pemain.pukulTimer > 0.1 || pemain.tendangTimer > 0.12) return;
  let terdekat = null, jarakMin = 2.5;
  daftarMusuh.forEach(m => {
    if (!m.hidup) return;
    const d = pemain.root.position.distanceTo(m.root.position);
    if (d < jarakMin) { jarakMin = d; terdekat = m; }
  });
  if (terdekat) {
    const p = pemain.root.position, q = terdekat.root.position;
    pemain.arah = Math.atan2(q.x - p.x, q.z - p.z);
    // langkah maju kecil ala koreografi film
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d > 0.95) {
      p.x += Math.sin(pemain.arah) * 0.32;
      p.z += Math.cos(pemain.arah) * 0.32;
      tabrakan(p, 0.34);
    }
  }
  pemain.combo = pemain.comboTimer > 0 ? (pemain.combo + 1) % 3 : 0;
  pemain.comboTimer = 1.15;
  const tahap = pemain.combo; // 0 jab, 1 hook, 2 tendangan penutup
  if (tahap === 2) {
    pemain.tendangTimer = 0.42;
    bunyi(160, 0.14, 0.2);
  } else {
    pemain.pukulSisi = tahap === 0 ? 1 : -1;
    pemain.pukulTimer = 0.26;
    bunyi(230 - tahap * 40, 0.09, 0.13);
  }
  setTimeout(() => {
    if (!terdekat || !terdekat.hidup) return;
    if (pemain.root.position.distanceTo(terdekat.root.position) > 1.85) return;
    const kerusakan = [30, 34, 52][tahap];
    terdekat.hp -= kerusakan;
    terdekat.kenaTimer = 0.18;
    terdekat.stagger = 0.32;
    const p = pemain.root.position, q = terdekat.root.position;
    const dx = q.x - p.x, dz = q.z - p.z, dd = Math.hypot(dx, dz) || 1;
    const dorong = tahap === 2 ? 8.5 : 4.6;
    terdekat.vx = dx / dd * dorong; terdekat.vz = dz / dd * dorong;
    guncang = Math.max(guncang, tahap === 2 ? 0.3 : 0.15);
    getar(tahap === 2 ? 70 : 35); bunyi(95, 0.16, 0.3);
    if (terdekat.bersenjata) {
      jatuhkanSenapan(terdekat);
      slowmo = 0.55;
      tampilDialog('<b>Senjata direbut.</b> Ambil senapan di lantai.', 2400);
    }
    if (terdekat.hp <= 0) {
      terdekat.hidup = false;
      terdekat.jatuhArah = Math.random() < 0.5 ? 1 : -1;
      jatuhkanSenapan(terdekat);
      bunyi(60, 0.35, 0.35); getar(70);
      perbaruiHud();
      if (daftarMusuh.every(m => !m.hidup)) menang();
    }
  }, tahap === 2 ? 170 : 105);
}

function menang() {
  selesai = true;
  slowmo = 0.9;
  tampilDialog('<b>Ruangan bersih.</b> Lift berikutnya menunggu di lantai atas.', 4200);
  setTimeout(() => tampilOverlay('LANTAI 1 BERSIH',
    'Tiga penjaga tumbang. Ini baru zona pertama — gedung ini masih punya banyak lantai, dan di luar sana kota menunggu.',
    'MAIN LAGI'), 1600);
}
function kalah() {
  selesai = true;
  tampilOverlay('KAMU TUMBANG', 'Penjaga ruangan lift terlalu banyak kali ini. Coba lagi, jaga jarak dan pukul bergantian.', 'COBA LAGI');
}
function tampilOverlay(judul, teks, tombolTeks) {
  elOverlay.querySelector('h1').innerHTML = judul;
  elOverlay.querySelectorAll('p')[0].textContent = teks;
  elOverlay.querySelectorAll('p')[1].textContent = '';
  document.getElementById('btnmulai').textContent = tombolTeks;
  elOverlay.classList.remove('sembunyi');
}
document.getElementById('btnmulai').addEventListener('click', () => {
  if (selesai) { location.reload(); return; }
  elOverlay.classList.add('sembunyi');
  bermain = true;
  introTimer = 1.5;
  bunyi(520, 0.5, 0.08);
  tampilDialog(zona.dialog, 3600);
});

// ---------- Lingkar utama ----------
const jam = new THREE.Clock();
function langkah() {
  requestAnimationFrame(langkah);
  let dt = Math.min(0.05, jam.getDelta());
  if (slowmo > 0) { slowmo -= dt; dt *= 0.32; }
  if (pemain && pemain.comboTimer > 0) pemain.comboTimer -= dt;
  if (pemain && pemain.tembakTimer > 0) pemain.tembakTimer -= dt;
  lampuRuangan.intensity += (0.55 - lampuRuangan.intensity) * Math.min(1, dt * 14);
  for (let i = efekTembak.length - 1; i >= 0; i--) {
    const e = efekTembak[i];
    e.umur -= dt;
    e.garis.material.opacity = Math.max(0, e.umur / 0.09);
    e.kilat.scale.setScalar(1 + (0.09 - e.umur) * 9);
    if (e.umur <= 0) {
      scene.remove(e.garis); scene.remove(e.kilat);
      efekTembak.splice(i, 1);
    }
  }
  if (introTimer > 0 && pemain) {
    introTimer -= dt;
    const t = 1 - Math.max(0, introTimer) / 1.5;
    pintuLift.forEach(o => {
      const tertutup = o.userData.xBuka + (o.name === 'LiftPintuKiri' ? 0.3 : -0.3);
      o.position.x = tertutup + (o.userData.xBuka - tertutup) * Math.min(1, t * 1.6);
    });
    if (t > 0.35) {
      pemain.root.position.z += dt * 1.25;
      animasiKarakter(pemain, dt, true);
    }
  }
  for (let i = senjataJatuh.length - 1; i >= 0; i--) {
    const sj = senjataJatuh[i], o = sj.objek;
    if (o.position.y > 0.14 || sj.vy > 0) {
      sj.vy -= 13 * dt;
      o.position.y = Math.max(0.14, o.position.y + sj.vy * dt);
      o.position.x += sj.vx * dt;
      o.position.z += sj.vz * dt;
      o.rotation.y += sj.putar * dt;
      o.rotation.z = Math.min(1.35, o.rotation.z + dt * 5);
      sj.vx *= Math.pow(0.02, dt); sj.vz *= Math.pow(0.02, dt);
      tabrakan(o.position, 0.2);
    } else if (bermain && pemain && pemain.hidup && !pemain.bersenjata &&
               pemain.root.position.distanceTo(o.position) < 0.85) {
      scene.remove(o);
      senjataJatuh.splice(i, 1);
      pasangSenapan(pemain);
      pemain.amunisi = 12;
      pemain.bidik = 1;
      tampilDialog('<b>Senapan di tangan.</b> Tombol berubah jadi TEMBAK, 12 peluru.', 2600);
      bunyi(440, 0.12, 0.18);
    }
  }
  elTombol.textContent = pemain && pemain.bersenjata ? 'TEMBAK' : 'PUKUL';
  if (pemain) {
    const gerak = bermain && pemain.hidup && introTimer <= 0 ? vektorGerak() : { x: 0, z: 0, besar: 0 };
    const bergerak = gerak.besar > 0.12;
    if (bergerak) {
      const kec = 3.6 * gerak.besar;
      pemain.root.position.x += gerak.x * kec * dt;
      pemain.root.position.z += gerak.z * kec * dt;
      const target = Math.atan2(gerak.x, gerak.z);
      let beda = target - pemain.arah;
      while (beda > Math.PI) beda -= Math.PI * 2;
      while (beda < -Math.PI) beda += Math.PI * 2;
      pemain.arah += beda * Math.min(1, dt * 14);
    }
    tabrakan(pemain.root.position, 0.34);
    pemain.root.rotation.y = pemain.arah;
    animasiKarakter(pemain, dt, bergerak);

    daftarMusuh.forEach(m => {
      const p = m.root.position, q = pemain.root.position;
      // terpental
      if (Math.abs(m.vx) > 0.05 || Math.abs(m.vz) > 0.05) {
        p.x += m.vx * dt; p.z += m.vz * dt;
        m.vx *= Math.pow(0.0015, dt); m.vz *= Math.pow(0.0015, dt);
        tabrakan(p, 0.34);
      }
      let musuhBergerak = false;
      if (bermain && m.hidup && pemain.hidup) {
        const dx = q.x - p.x, dz = q.z - p.z;
        const d = Math.hypot(dx, dz);
        m.arah = Math.atan2(dx, dz);
        if (m.bersenjata && d > 2.1 && introTimer <= 0) {
          m.tembakTimer -= dt;
          if (m.rentetan > 0 && m.tembakTimer <= 0) {
            m.rentetan--;
            m.tembakTimer = 0.14;
            tembak(m, pemain, pemain.root.position.distanceTo(p) > 4 ? 0.3 : 0.45, 6);
          } else if (m.rentetan <= 0 && m.tembakTimer <= 0) {
            m.rentetan = 3;
            m.tembakTimer = 0.55;
          }
          if (d > 4.6) {
            p.x += dx / d * 1.15 * dt;
            p.z += dz / d * 1.15 * dt;
            tabrakan(p, 0.34);
            musuhBergerak = true;
          }
        } else if (d > 1.05) {
          p.x += dx / d * 2.05 * dt;
          p.z += dz / d * 2.05 * dt;
          tabrakan(p, 0.34);
          musuhBergerak = true;
        } else {
          m.jedaSerang -= dt;
          if (m.jedaSerang <= 0 && m.pukulTimer <= 0) {
            m.pukulSisi *= -1;
            m.pukulTimer = 0.3;
            m.jedaSerang = 0.95 + Math.random() * 0.5;
            setTimeout(() => {
              if (!m.hidup || !pemain.hidup || selesai) return;
              if (pemain.root.position.distanceTo(m.root.position) > 1.5) return;
              pemain.hp -= 9;
              pemain.kenaTimer = 0.18;
              guncang = Math.max(guncang, 0.2);
              getar(45); bunyi(80, 0.18, 0.3);
              perbaruiHud();
              if (pemain.hp <= 0) { pemain.hidup = false; kalah(); }
            }, 150);
          }
        }
      }
      m.root.rotation.y = m.arah;
      animasiKarakter(m, dt, musuhBergerak);
    });

    // kamera mengikuti pemain seperlunya + guncangan pukulan
    guncang = Math.max(0, guncang - dt * 0.9);
    const gx = (Math.random() - 0.5) * guncang, gy = (Math.random() - 0.5) * guncang;
    const fokusX = pemain.root.position.x * 0.22, fokusZ = pemain.root.position.z * 0.22;
    camera.position.set(13 + fokusX + gx, 12.5 + gy, 13 + fokusZ);
    camera.lookAt(fokusX, 0.6, fokusZ);
  }
  renderer.render(scene, camera);
}

// ---------- Mulai ----------
Promise.all([loadGLB('models/karakter.glb'), loadGLB('models/senapan.glb')])
  .then(([t, s]) => { templateKarakter = t; templateSenapan = s; return muatZona(ZONES[0]); })
  .then(() => {
    document.getElementById('loading').classList.add('sembunyi');
    langkah();
  })
  .catch(err => {
    document.getElementById('loading').textContent = 'GAGAL MEMUAT: ' + err.message;
  });

window.__pause = function () { /* lingkar render berhenti sendiri saat WebView pause */ };
window.__back = function () { return false; };
