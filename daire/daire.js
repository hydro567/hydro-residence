/* Hydro Residence — 3D daire gezintisi
   Her daire tipi (1+1, 2+1, 3+1, dubleks 4+1, çatı katı 5+1) aşağıdaki plan verisinden kodla kurulur:
   duvarlar, cam cephe, balkon, eşyalar, ışık ve manzara. Önce kuş bakışı, sonra birinci şahıs gezinti.
   Koordinatlar metre: x doğuya, z içeri doğru; cephe (deniz) z = 0, deniz -z yönünde. */
import * as THREE from './three.module.min.js';

const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const $ = s => document.querySelector(s);
let seed = 7;
const R = () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('test');

/* ------------------------------------------------------------------ daire bilgisi */
const Q = new URLSearchParams(location.search);
const TIP = (Q.get('tip') || '3+1').replace(/[-\s]/g, '+').replace('++', '+');
const KAT = clamp(parseInt(Q.get('kat') || '16', 10) || 16, 1, 27);
const TYPES = {
  '1+1': { name: 'Tek yatak odalı', m2: 82, base: 9.4e6, letter: 'A' },
  '2+1': { name: 'İki yatak odalı', m2: 136, base: 15.5e6, letter: 'B' },
  '3+1': { name: 'Üç yatak odalı', m2: 192, base: 23e6, letter: 'C' },
  '4+1': { name: 'Dubleks', m2: 265, base: 36e6, letter: 'D' },
  '5+1': { name: 'Çatı katı', m2: 420 + Math.max(0, KAT - 26) * 40, base: 68e6, letter: 'P' },
};
const INFO = TYPES[TIP] || TYPES['3+1'];
const tipKey = TYPES[TIP] ? TIP : '3+1';
const price = INFO.base * (1 + (KAT - 1) * 0.012);
const view = KAT < 27 * .38 ? 'Marina ve bahçe' : KAT < 27 * .7 ? 'Açık deniz' : '180° deniz ve dağ';
$('#eye').textContent = `Kat ${KAT} · Daire ${KAT}${INFO.letter}`;
$('#tname').textContent = INFO.name;
$('#specs').textContent = `${tipKey} · ${INFO.m2} m² · ${view} manzarası`;
$('#price').textContent = (price / 1e6).toFixed(1).replace('.', ',') + ' milyon ₺';
document.title = `${INFO.name} ${tipKey} — Hydro Residence`;
$('#back').href = `index.html?kat=${KAT}`;

/* ------------------------------------------------------------------ dokular (kodla çizilir) */
function tex(size, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'); draw(x, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function grain(x, s, x0, y0, w, h, dark, light, n) {
  for (let i = 0; i < n; i++) {
    const px = x0 + R() * w, ph = R() * 9;
    x.strokeStyle = R() < .62 ? dark : light; x.globalAlpha = .05 + R() * .13; x.lineWidth = .5 + R() * 2.2;
    x.beginPath();
    for (let y = y0; y <= y0 + h; y += 6) {
      const xx = px + Math.sin(y * .012 + ph) * 3 + Math.sin(y * .004 + ph * 2) * 7;
      y === y0 ? x.moveTo(xx, y) : x.lineTo(xx, y);
    }
    x.stroke();
  }
  x.globalAlpha = 1;
}
const T = {};
T.walnut = tex(512, (x, s) => { x.fillStyle = '#5b3b26'; x.fillRect(0, 0, s, s); grain(x, s, 0, 0, s, s, '#2e1a0f', '#8a5a3a', 340); });
T.oak = tex(512, (x, s) => { x.fillStyle = '#b48a62'; x.fillRect(0, 0, s, s); grain(x, s, 0, 0, s, s, '#7d5a3c', '#d4b08a', 300); });
// parke: 2,4 m'lik kare, 8 sıra tahta
T.parquet = tex(1024, (x, s) => {
  const cols = 8, cw = s / cols;
  for (let c = 0; c < cols; c++) {
    let y = -R() * s * .5;
    while (y < s) {
      const L = s * (.35 + R() * .4), v = (R() - .5) * 26;
      x.fillStyle = `rgb(${172 + v},${132 + v * .8},${92 + v * .6})`;
      x.fillRect(c * cw, y, cw, L);
      grain(x, s, c * cw, y, cw, L, '#6e4b2e', '#e0bf98', 26);
      x.fillStyle = 'rgba(60,38,22,.55)'; x.fillRect(c * cw, y, cw, 1.5); x.fillRect(c * cw, y, 1.2, L);
      y += L;
    }
  }
});
// traverten: 1,2 m'lik kare, 0,6 x 1,2 m plaka
T.trav = tex(1024, (x, s) => {
  x.fillStyle = '#d8c6a6'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${R() < .5 ? '150,120,84' : '245,232,210'},${.05 + R() * .12})`; x.beginPath(); x.ellipse(R() * s, R() * s, 1 + R() * 9, .5 + R() * 2, 0, 0, 7); x.fill(); }
  for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(140,110,76,${.08 + R() * .14})`; x.lineWidth = .5 + R() * 2; x.beginPath(); const y = R() * s; x.moveTo(0, y); for (let k = 0; k <= s; k += 32) x.lineTo(k, y + Math.sin(k * .02 + i) * 4 + (R() - .5) * 3); x.stroke(); }
  x.fillStyle = 'rgba(250,244,232,.7)'; x.fillRect(s / 2, 0, 2, s); x.fillRect(0, 0, s, 2); x.fillRect(0, s / 2, s / 2, 2); x.fillRect(s / 2, s * .25, s / 2, 2); x.fillRect(s / 2, s * .75, s / 2, 2);
});
T.marble = tex(1024, (x, s) => {
  x.fillStyle = '#efebe5'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(200,196,190,${R() * .12})`; x.fillRect(R() * s, R() * s, 3 + R() * 20, 2 + R() * 12); }
  x.shadowColor = 'rgba(90,86,82,.6)';
  for (let v = 0; v < 14; v++) {
    let px = R() * s, py = R() * s, a = R() * 7; x.lineWidth = .3 + R() * 1.4; x.strokeStyle = `rgba(150,142,134,${.07 + R() * .14})`; x.shadowBlur = 6 + R() * 10;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 90; k++) { a += (R() - .5) * .25; px += Math.cos(a) * 14; py += Math.sin(a) * 14; x.lineTo(px, py); }
    x.stroke();
  }
  x.shadowBlur = 0;
});
T.mirror = tex(256, (x, s) => {
  const g = x.createLinearGradient(0, 0, 0, s); g.addColorStop(0, '#f4efe9'); g.addColorStop(.55, '#e6ddd3'); g.addColorStop(1, '#cdbfb1'); x.fillStyle = g; x.fillRect(0, 0, s, s);
  x.fillStyle = 'rgba(120,80,55,.35)'; x.filter = 'blur(6px)'; x.fillRect(s * .62, s * .18, s * .2, s * .82); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(s * .1, s * .05, s * .25, s * .5); x.filter = 'none';
  const h = x.createLinearGradient(0, 0, s, s); h.addColorStop(0, 'rgba(255,255,255,.35)'); h.addColorStop(.5, 'rgba(255,255,255,0)'); x.fillStyle = h; x.fillRect(0, 0, s, s);
});
T.fabric = tex(256, (x, s) => { x.fillStyle = '#808080'; x.fillRect(0, 0, s, s); for (let i = 0; i < 9000; i++) { const g = 110 + R() * 40 | 0; x.fillStyle = `rgba(${g},${g},${g},.25)`; x.fillRect(R() * s, R() * s, 1.4, 1.4); } for (let i = 0; i < s; i += 3) { x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(0, i, s, 1); x.fillRect(i, 0, 1, s); } }, false);
T.deck = tex(512, (x, s) => { const n = 6, w = s / n; for (let i = 0; i < n; i++) { const v = (R() - .5) * 20; x.fillStyle = `rgb(${120 + v},${88 + v},${62 + v})`; x.fillRect(i * w, 0, w, s); grain(x, s, i * w, 0, w, s, '#4a3020', '#a77d58', 30); x.fillStyle = '#2a1d14'; x.fillRect(i * w, 0, 3, s); } });
T.rug = tex(512, (x, s) => { x.fillStyle = '#d9cfc0'; x.fillRect(0, 0, s, s); for (let i = 0; i < 12000; i++) { x.fillStyle = `rgba(${R() < .5 ? '170,160,146' : '240,234,224'},.35)`; x.fillRect(R() * s, R() * s, 2, 2); } x.strokeStyle = 'rgba(120,104,88,.55)'; x.lineWidth = 10; x.strokeRect(28, 28, s - 56, s - 56); x.lineWidth = 2; x.strokeRect(50, 50, s - 100, s - 100); });
// yaprak dokuları (saydam): büyük yaprak (keman yapraklı incir), küçük yaprak demeti (zeytin), çim
function leafShape(x, cx, cy, w, h, ang, c1, c2) {
  x.save(); x.translate(cx, cy); x.rotate(ang);
  const g = x.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g;
  x.beginPath(); x.moveTo(0, h / 2); x.bezierCurveTo(w, h * .25, w * .9, -h * .35, 0, -h / 2); x.bezierCurveTo(-w * .9, -h * .35, -w, h * .25, 0, h / 2); x.fill();
  x.strokeStyle = 'rgba(210,230,170,.35)'; x.lineWidth = Math.max(1, w * .06); x.beginPath(); x.moveTo(0, h / 2); x.lineTo(0, -h / 2 * .9); x.stroke();
  x.restore();
}
T.leafBig = tex(128, (x, s) => leafShape(x, s / 2, s / 2, s * .42, s * .92, 0, '#2f4a27', '#4f7a3a'));
T.leafOlive = tex(256, (x, s) => {
  x.strokeStyle = '#5a4a3a'; x.lineWidth = 2; x.beginPath(); x.moveTo(s / 2, s); x.lineTo(s / 2, s * .05); x.stroke();
  for (let i = 0; i < 26; i++) { const t = i / 26, y = s * (.95 - t * .9), side = i % 2 ? 1 : -1; leafShape(x, s / 2 + side * 14, y, 7, 46, side * (.9 + R() * .3), R() < .5 ? '#6f7f5a' : '#56664a', '#9aa883'); }
});
T.grass = tex(256, (x, s) => { for (let i = 0; i < 70; i++) { const bx = R() * s, h = s * (.4 + R() * .6), lean = (R() - .5) * 60; x.strokeStyle = R() < .5 ? '#5d7a3e' : '#86a05a'; x.lineWidth = 2 + R() * 3; x.beginPath(); x.moveTo(bx, s); x.quadraticCurveTo(bx + lean * .3, s - h * .5, bx + lean, s - h); x.stroke(); } });
T.kidRug = tex(512, (x, s) => {
  x.fillStyle = '#efe6da'; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 4, 0, 7); x.fill();
  const cols = ['#e9b8a3', '#a9c6c0', '#f0d08f', '#c7b6d8'];
  for (let i = 0; i < 4; i++) { x.strokeStyle = cols[i]; x.lineWidth = 26; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 40 - i * 46, 0, 7); x.stroke(); }
});
T.stars = tex(256, (x, s) => { x.fillStyle = '#2f4766'; x.fillRect(0, 0, s, s); x.fillStyle = '#f2d27a'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(R() * s, R() * s, 2 + R() * 4, 0, 7); x.fill(); } });
T.blob = tex(128, (x, s) => { x.filter = 'blur(14px)'; x.fillStyle = 'rgba(0,0,0,.85)'; x.beginPath(); x.roundRect ? x.roundRect(22, 22, s - 44, s - 44, 18) : x.rect(22, 22, s - 44, s - 44); x.fill(); x.filter = 'none'; }, false);
T.fabric_rep = 5;
const arts = [];
for (let k = 0; k < 6; k++) arts.push(tex(256, (x, s) => {
  const P = [['#e8b48a', '#7b5a8c', '#f4e3c8', '#2f3a4c'], ['#c9a25a', '#e9ddc8', '#5b3b26', '#a7b6b0'], ['#f0c9a8', '#d07c5e', '#2b3550', '#efe7da']][k % 3];
  const g = x.createLinearGradient(0, 0, 0, s); g.addColorStop(0, P[0]); g.addColorStop(1, P[1]); x.fillStyle = g; x.fillRect(0, 0, s, s);
  x.fillStyle = P[2]; x.globalAlpha = .9; x.beginPath(); x.arc(s * (.3 + R() * .4), s * (.3 + R() * .3), s * (.12 + R() * .14), 0, 7); x.fill();
  x.fillStyle = P[3]; x.globalAlpha = .75; x.fillRect(0, s * (.62 + R() * .2), s, s * .4);
  x.globalAlpha = .35; x.strokeStyle = P[2]; x.lineWidth = 3; x.beginPath(); x.moveTo(0, s * .5); for (let i = 0; i <= s; i += 16) x.lineTo(i, s * .5 + Math.sin(i * .03 + k) * 18); x.stroke(); x.globalAlpha = 1;
}));
const rep = (t, x, y) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(x, y); return c; };

/* ------------------------------------------------------------------ malzemeler */
const std = o => new THREE.MeshStandardMaterial(o);
const M = {
  wall: std({ color: 0xede6dc, roughness: .92 }),
  cap: std({ color: 0x3a3240, roughness: .9 }),
  ceil: std({ color: 0xf3eee7, roughness: 1 }),
  walnut: std({ map: T.walnut, roughness: .5 }),
  walnutDark: std({ map: T.walnut, color: 0x8a7a70, roughness: .45 }),
  oak: std({ map: T.oak, roughness: .6 }),
  marble: std({ map: T.marble, roughness: .14 }),
  trav: std({ map: T.trav, roughness: .5 }),
  brass: std({ color: 0xc9a25a, metalness: 1, roughness: .28 }),
  steel: std({ color: 0xb8bcc2, metalness: 1, roughness: .3 }),
  black: std({ color: 0x17161a, roughness: .45 }),
  metal: std({ color: 0x222226, metalness: .6, roughness: .4 }),
  tv: std({ color: 0x050507, roughness: .12, metalness: .2 }),
  ceramic: std({ color: 0xf6f4f0, roughness: .12 }),
  glass: std({ color: 0xbcd6de, roughness: .04, metalness: .1, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide }),
  glassRail: std({ color: 0xbfd9de, roughness: .04, metalness: .1, transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide }),
  mirror: std({ map: T.mirror, roughness: .08, metalness: 0, envMapIntensity: .15 }),
  glassShower: std({ color: 0xd6e6ea, roughness: .05, metalness: .1, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide }),
  bulb: new THREE.MeshBasicMaterial({ color: 0xfff0d2 }),
  glow: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
  shade: std({ color: 0xf3e6cc, emissive: 0xffc77a, emissiveIntensity: .55, roughness: .9, side: THREE.DoubleSide }),
  leaf: std({ color: 0x4f6b46, roughness: .85 }),
  leaf2: std({ color: 0x6f8a5a, roughness: .85 }),
  pot: std({ color: 0xb7aea2, roughness: .95 }),
  concrete: std({ color: 0x8e8a86, roughness: .95 }),
  slab: std({ color: 0xd9d2c8, roughness: .9 }),
  deck: std({ map: rep(T.deck, 2, 2), roughness: .8 }),
  basin: std({ color: 0xdedbd6, roughness: .25 }),
  water: std({ color: 0x3aa7c2, roughness: .05, metalness: .2, transparent: true, opacity: .86 }),
  poolTile: std({ color: 0x7fc6d6, roughness: .4 }),
  skirt: std({ color: 0xf6f2ec, roughness: .6 }),
  leafBig: std({ map: T.leafBig, alphaTest: .5, side: THREE.DoubleSide, roughness: .65 }),
  leafOlive: std({ map: T.leafOlive, alphaTest: .45, side: THREE.DoubleSide, roughness: .8 }),
  grass: std({ map: T.grass, alphaTest: .45, side: THREE.DoubleSide, roughness: .9 }),
  soil: std({ color: 0x3a2c22, roughness: 1 }),
  terra: std({ color: 0xc07a52, roughness: .9 }),
  potWhite: std({ color: 0xeeeae3, roughness: .55 }),
  bark: std({ color: 0x6a5a48, roughness: 1 }),
  oakLight: std({ map: T.oak, color: 0xffeedd, roughness: .6 }),
  paintWhite: std({ color: 0xf4f1ec, roughness: .5 }),
  book: std({ color: 0x8a5a44, roughness: .8 }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: T.blob, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
};
const pastel = [0xe9b8a3, 0xa9c6c0, 0xf0d08f, 0xc7b6d8, 0x9fb7d6].map(c => std({ color: c, roughness: .7 }));
T.fabric.repeat.set(5, 5);
const fab = c => std({ color: c, map: T.fabric, roughness: 1 });
const F = {
  cream: fab(0xe9dfcf), sand: fab(0xcbb89c), taupe: fab(0x8f7f6e), navy: fab(0x2f3a4c), sage: fab(0x8c9a84),
  linen: fab(0xf5f1ea), rust: fab(0xb76e4e), stone: fab(0xb9b2a7), olive: fab(0x6b6a4c), white: fab(0xf7f5f0),
  blush: fab(0xe6c3b4), mint: fab(0xb8d3c8), mustard: fab(0xd9b45f), sky: fab(0xa9c1db), charcoal: fab(0x4a4a50),
  starsDuvet: std({ map: T.stars, roughness: 1 }),
};
const floorMat = { parke: T.parquet, trav: T.trav, mermer: T.marble };

/* ------------------------------------------------------------------ geometri yardımcıları */
const geoCache = new Map();
function rbox(w, h, d, r = .03) {
  const key = [w, h, d, r].map(v => v.toFixed(3)).join();
  if (geoCache.has(key)) return geoCache.get(key);
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
  if (r > .002) {
    const p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
      v.sub(c); if (v.lengthSq() > 0) v.setLength(r); v.add(c);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
  }
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ax >= ay && ax >= az) uv.setXY(i, p.getZ(i), p.getY(i)); else if (ay >= az) uv.setXY(i, p.getX(i), p.getZ(i)); else uv.setXY(i, p.getX(i), p.getY(i));
  }
  geoCache.set(key, g); return g;
}
function add(parent, geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const B = (p, w, h, d, mat, x, y, z, r, cast) => add(p, rbox(w, h, d, r ?? Math.min(.012, w / 4, h / 4, d / 4)), mat, x, y, z, cast);
// çok sayıda yaprak kartını tek geometride birleştir (az çizim çağrısı)
const _plane = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
function mergeCards(mats) {
  const bp = _plane.attributes.position, bn = _plane.attributes.normal, bu = _plane.attributes.uv, bi = _plane.index.array;
  const pos = new Float32Array(mats.length * bp.count * 3), nor = new Float32Array(pos.length), uv = new Float32Array(mats.length * bp.count * 2), idx = [];
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  mats.forEach((m, k) => {
    nm.getNormalMatrix(m);
    for (let i = 0; i < bp.count; i++) {
      const o = (k * bp.count + i);
      v.fromBufferAttribute(bp, i).applyMatrix4(m); pos.set([v.x, v.y, v.z], o * 3);
      v.fromBufferAttribute(bn, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], o * 3);
      uv.set([bu.getX(i), bu.getY(i)], o * 2);
    }
    for (const j of bi) idx.push(j + k * bp.count);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const card = (x, y, z, yaw, pitch, roll, w, h) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ')), _s.set(w, h, 1));
const cyl = (p, rt, rb, h, mat, x, y, z, seg = 24) => add(p, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z);

/* ------------------------------------------------------------------ sahne */
const canvas = $('#c');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { $('#err').style.display = 'grid'; throw e; }
const mobile = matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, .05, 12000);
camera.rotation.order = 'YXZ';

const SUN = new THREE.Vector3(.38, .14, -1).normalize();   // güneşin yönü: denizin üstünde, batıya yakın
const SKY = { top: new THREE.Color(0x2b2752), mid: new THREE.Color(0x9b7ba6), hor: new THREE.Color(0xf4b48c), sun: new THREE.Color(0xffd7a0) };
scene.fog = new THREE.Fog(0xe9b49c, 900, 7000);

// gökyüzü: kubbe, gün batımı gradyanı ve güneş
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: SKY.top }, mid: { value: SKY.mid }, hor: { value: SKY.hor }, sunC: { value: SKY.sun }, sun: { value: SUN } },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top,mid,hor,sunC,sun; varying vec3 vD;
    void main(){ vec3 d = normalize(vD); float h = d.y;
      vec3 c = mix(hor, mid, smoothstep(0., .22, h)); c = mix(c, top, smoothstep(.2, .75, h));
      if(h < 0.) c = mix(hor, vec3(.16,.14,.24), smoothstep(0., -.25, h));
      float s = max(dot(d, sun), 0.);
      c += sunC * (pow(s, 900.) * 6. + pow(s, 60.) * .5 + pow(s, 8.) * .22);
      // ince bulut bantları
      float b = sin(d.x * 9. + d.z * 4.) * sin(d.y * 60. + d.x * 3.); c = mix(c, c * 1.08 + vec3(.05,.02,0.), smoothstep(.75, 1., b) * smoothstep(.02, .12, h) * (1. - smoothstep(.2, .35, h)));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(10000, 48, 24), skyMat);
sky.renderOrder = -10; scene.add(sky);

// ortam yansıması: gökyüzünden PMREM
{
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
  const warm = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: 0xffe2c0, side: THREE.DoubleSide }));
  warm.position.set(0, 40, 60); envScene.add(warm);
  scene.environment = pm.fromScene(envScene, .02).texture;
  scene.environmentIntensity = .75;
  pm.dispose();
}

// ışıklar
const hemi = new THREE.HemisphereLight(0xffe7d0, 0x6b5a70, .9); scene.add(hemi);
const sunL = new THREE.DirectionalLight(0xffc89a, 3.2);
sunL.castShadow = true;
sunL.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
sunL.shadow.bias = -.0004; sunL.shadow.normalBias = .03;
scene.add(sunL, sunL.target);

/* ------------------------------------------------------------------ plan verisi */
// odalar: [ad, kat, x0, z0, x1, z1, zemin]
// duvar: [kat, ax, az, bx, bz, açıklıklar [[başlangıç, bitiş, tip]]] tip: door kapı, pass geniş geçiş, glass cam, slide sürgülü cam kapı, window pencere, entry giriş kapısı
const PLANS = {
  '1+1': {
    W: 10, D: 8.2, H: 3.0,
    rooms: [['Salon', 0, 0, 0, 6.2, 5.2, 'parke'], ['Mutfak', 0, 0, 5.2, 6.2, 8.2, 'trav'], ['Yatak odası', 0, 6.2, 0, 10, 4.6, 'parke'],
      ['Hol', 0, 6.2, 4.6, 7.8, 8.2, 'trav'], ['Banyo', 0, 7.8, 4.6, 10, 8.2, 'mermer']],
    walls: [[0, 6.2, 0, 6.2, 4.6, []], [0, 6.2, 4.6, 6.2, 8.2, [[6.0, 7.6, 'pass']]], [0, 6.2, 4.6, 10, 4.6, [[6.45, 7.35, 'door']]], [0, 7.8, 4.6, 7.8, 8.2, [[5.0, 5.85, 'door']]]],
    ext: [[0, 0, 0, 10, 0, 'facade', [[1.6, 3.6], [7.4, 9.0]]], [0, 0, 0, 0, 8.2, [[0.4, 4.8, 'glass']]], [0, 10, 0, 10, 8.2, [[0.5, 3.9, 'glass']]], [0, 0, 8.2, 10, 8.2, [[6.55, 7.45, 'entry']]]],
    balcony: [[0, 0.3, 9.7, 2.3]],
    spawn: [7.0, 7.6, 45],
    furnish(P) {
      // salon
      P.rug(3.0, 2.6, 3.4, 2.6);
      P.place(sofa(2.6, .95, F.cream), 3.0, 3.6, 0);
      P.place(coffeeTable(1.2, .7), 3.0, 2.4, 0);
      P.place(armchair(F.sand), 1.2, 2.3, -90);
      P.place(armchair(F.sand), 4.9, 2.3, 90);
      P.place(floorLamp(), 5.6, 4.5, 30, 0, false);
      P.place(plant(1.9), .6, 4.6, 0);
      P.curtains(0, .35, 5.85);
      // mutfak
      P.place(kitchenRun(4.4), 2.4, 8.2 - .33 - .125, 0);
      P.place(island(2.2, 1.0, 3), 2.4, 6.1, 0);
      P.pendants([[1.7, 6.1], [2.4, 6.1], [3.1, 6.1]], 2.05);
      P.art(.16, 1.65, 6.8, 1.1, .8, -90);
      // yatak odası
      P.place(bed(1.5), 8.61, 4.6 - .07 - 1.135, 0);
      P.rug(8.57, 2.6, 2.6, 2.4);
      P.place(bench(1.3), 8.57, 1.95, 0);
      P.place(wardrobe(1.4), 6.2 + .07 + .31, .95, -90);
      P.art(8.57, 2.1, 4.51, 1.2, .6, 0);
      P.place(plant(1.4), 9.55, .55, 0);
      P.curtains(0, 6.6, 9.6);
      // hol + banyo
      P.place(consoleT(.9), 7.8 - .07 - .18, 7.0, 90);
      P.art(7.7, 1.65, 7.0, .7, .9, 90);
      P.place(vanity(1.2), 8.9, 8.2 - .125 - .25, 0);
      P.place(bathtub(), 10 - .125 - .41, 5.6, 90);
      P.place(toilet(), 10 - .125 - .28, 7.35, 90);
      P.wallPanel(0, 7.8, 8.2 - .14, 10, 8.2 - .14, 2.6);
      // balkon
      P.place(bistro(), 4.7, -1.15, 0);
      P.place(lounger(), 6.6, -1.15, 0);
      P.place(planter(1.0), .9, -1.95, 0); P.place(planter(1.0), 9.1, -1.95, 0);
    },
  },

  '2+1': {
    W: 14, D: 9.7, H: 3.0,
    rooms: [['Salon', 0, 0, 0, 7.5, 5.5, 'parke'], ['Mutfak ve yemek', 0, 0, 5.5, 7.5, 9.7, 'trav'], ['Çocuk odası', 0, 7.5, 0, 10.4, 5.5, 'parke'],
      ['Ebeveyn yatak odası', 0, 10.4, 0, 14, 5.5, 'parke'], ['Hol', 0, 7.5, 5.5, 14, 7.0, 'trav'], ['Giriş', 0, 7.5, 7.0, 10.4, 9.7, 'trav'], ['Banyo', 0, 10.4, 7.0, 14, 9.7, 'mermer']],
    walls: [[0, 7.5, 0, 7.5, 5.5, []], [0, 7.5, 5.5, 7.5, 9.7, [[6.0, 8.9, 'pass']]], [0, 7.5, 5.5, 10.4, 5.5, [[8.1, 9.0, 'door']]], [0, 10.4, 5.5, 14, 5.5, [[10.8, 11.7, 'door']]],
      [0, 10.4, 0, 10.4, 5.5, []], [0, 10.4, 7.0, 14, 7.0, [[10.8, 11.7, 'door']]], [0, 10.4, 7.0, 10.4, 9.7, []]],
    ext: [[0, 0, 0, 14, 0, 'facade', [[1.6, 4.2], [8.2, 9.6], [11.6, 13.4]]], [0, 0, 0, 0, 9.7, [[0.4, 5.2, 'glass']]], [0, 14, 0, 14, 9.7, [[0.4, 5.2, 'glass']]], [0, 0, 9.7, 14, 9.7, [[8.4, 9.4, 'entry']]]],
    balcony: [[0, 0.3, 13.7, 2.4]],
    spawn: [8.9, 9.15, 30],
    furnish(P) {
      P.rug(3.4, 2.7, 3.8, 2.8);
      P.place(lsofa(3.2, 2.0, F.cream), 3.4, 3.8, 0);
      P.place(roundTable(.55), 3.8, 2.1, 0);
      P.place(armchair(F.taupe), 5.9, 1.5, 131);
      P.place(bookshelf(2.6, 2.4), 7.5 - .07 - .18, 2.8, 90);
      P.place(floorLamp(), 1.0, 4.9, 20, 0, false);
      P.place(plant(2.0), 6.9, 4.9, 0);
      P.curtains(0, .35, 7.15);
      P.place(kitchenRun(5.0), 2.8, 9.7 - .125 - .33, 0);
      P.place(island(2.2, 1.0, 3), 2.4, 7.6, 0);
      P.pendants([[1.8, 7.6], [2.4, 7.6], [3.0, 7.6]], 2.05);
      P.place(dining(1.6, .9, 4), 5.6, 7.6, 90);
      P.pendants([[5.6, 7.2], [5.6, 8.0]], 1.95, true);
      // çocuk odası
      P.place(kidBed(1.0, 2.0), 7.57 + .62, 3.3, 0);
      P.kidRug(9.25, 2.6, .8);
      P.place(teepee(), 9.6, 1.45, 20);
      P.place(toyShelf(1.2), 10.33 - .17, 3.55, 90);
      P.place(wardrobe(1.0), 9.8, 5.5 - .07 - .31, 0);
      P.place(wallShelf(1.0), 10.33 - .1, 3.55, 90, 0, false);
      P.art(7.58, 1.75, 1.6, .5, .6, -90); P.art(7.58, 1.75, 1.0, .4, .4, -90);
      P.curtains(0, 7.85, 10.05);
      // ebeveyn
      P.place(bed(1.6, 2.0), 14 - .125 - 1.08, 2.75, 90);
      P.rug(12.6, 2.75, 2.6, 3.0);
      P.place(wardrobe(2.4), 10.4 + .07 + .31, 2.3, -90);
      P.curtains(0, 10.75, 13.65);
      P.art(13.85, 2.1, 2.75, 1.3, .6, 90);
      // hol, giriş, banyo
      P.art(9.5, 1.6, 5.6, 1.0, .7, 180);
      P.place(consoleT(.9), 10.4 - .07 - .18, 8.3, 90);
      P.place(plant(1.2), 7.95, 9.2, 0);
      P.place(vanity(1.6), 12.6, 9.7 - .125 - .25, 0);
      P.place(bathtub(), 14 - .125 - .41, 8.0, 90);
      P.place(shower(.95, .9), 10.95, 9.7 - .125 - .45, 0);
      P.place(toilet(), 10.4 + .07 + .28, 8.1, -90);
      P.wallPanel(0, 11.5, 9.7 - .14, 14, 9.7 - .14, 2.6);
      // balkon
      P.place(bistro(), 5.8, -1.2, 0);
      P.place(lounger(), 10.2, -1.25, 0); P.place(lounger(), 11.05, -1.25, 0);
      P.place(planter(1.2), 1.0, -2.0, 0); P.place(planter(1.0), 6.9, -.5, 0);
    },
  },

  '3+1': {
    W: 16, D: 12, H: 3.0,
    rooms: [['Salon', 0, 0, 0, 8, 6.5, 'parke'], ['Mutfak ve yemek', 0, 0, 6.5, 8, 12, 'trav'], ['Misafir odası', 0, 8, 0, 11.5, 6.5, 'parke'], ['Ebeveyn yatak odası', 0, 11.5, 0, 16, 6.5, 'parke'],
      ['Koridor', 0, 8, 6.5, 16, 8, 'trav'], ['Hol', 0, 8, 8, 10, 12, 'trav'], ['Banyo', 0, 10, 8, 12, 12, 'mermer'], ['Çocuk odası', 0, 12, 8, 16, 12, 'parke']],
    walls: [[0, 8, 0, 8, 6.5, []], [0, 8, 6.5, 8, 12, [[6.7, 9.6, 'pass']]], [0, 8, 6.5, 11.5, 6.5, [[8.4, 9.3, 'door']]], [0, 11.5, 6.5, 16, 6.5, [[11.9, 12.8, 'door']]],
      [0, 11.5, 0, 11.5, 6.5, []], [0, 10, 8, 12, 8, [[10.5, 11.4, 'door']]], [0, 12, 8, 16, 8, [[12.4, 13.3, 'door']]], [0, 10, 8, 10, 12, []], [0, 12, 8, 12, 12, []]],
    ext: [[0, 0, 0, 16, 0, 'facade', [[1.6, 4.6], [8.6, 10.6], [12.6, 15.2]]], [0, 0, 0, 0, 12, [[0.4, 6.1, 'glass']]], [0, 16, 0, 16, 12, [[0.4, 6.1, 'glass'], [8.6, 11.4, 'window']]], [0, 0, 12, 16, 12, [[8.5, 9.5, 'entry']]]],
    balcony: [[0, 0.3, 15.7, 2.6]],
    spawn: [9.0, 11.4, 22],
    furnish(P) {
      P.rug(3.6, 3.0, 4.2, 3.2);
      P.place(lsofa(3.4, 2.1, F.cream), 3.6, 4.2, 0);
      P.place(coffeeTable(1.3, .8), 3.8, 2.6, 0);
      P.place(armchair(F.rust), 6.3, 1.7, 130);
      P.place(armchair(F.rust), 6.7, 3.3, 100);
      P.place(tvUnit(2.6), 8 - .07 - .225, 3.6, 90);
      P.place(floorLamp(), .8, 5.7, 10, 0, false);
      P.place(plant(2.1), .7, .7, 0); P.place(plant(1.5), 7.4, .6, 0);
      P.curtains(0, .35, 7.65);
      P.place(kitchenRun(5.2), 2.9, 12 - .125 - .33, 0);
      P.place(island(2.8, 1.0, 3), 2.9, 9.8, 0);
      P.pendants([[2.1, 9.8], [2.9, 9.8], [3.7, 9.8]], 2.05);
      P.place(dining(2.2, 1.0, 6), 6.2, 8.4, 90);
      P.pendants([[6.2, 7.8], [6.2, 9.0]], 1.95, true);
      // misafir odası
      P.place(bed(1.4, 2.0, F.white, F.sage), 11.5 - .07 - 1.08, 3.0, 90);
      P.place(bench(1.1), 9.02, 3.0, 90);
      P.place(desk(1.0, F.sage), 8.07 + .31, 5.0, -90);
      P.place(plant(1.3), 11.05, .5, 0);
      P.curtains(0, 8.35, 11.15);
      P.art(11.4, 2.1, 3.2, 1.2, .6, 90);
      // ebeveyn
      P.place(bed(1.8), 14.3, 6.5 - .07 - 1.135, 0);
      P.rug(14.3, 4.4, 2.8, 2.6);
      P.place(bench(1.4), 14.3, 3.8, 0);
      P.place(wardrobe(2.6), 11.5 + .07 + .31, 3.2, -90);
      P.place(armchair(F.sage), 15.43, 1.2, 180);
      P.art(14.3, 2.1, 6.4, 1.4, .6, 0);
      P.curtains(0, 11.85, 15.65);
      // koridor, hol, banyo, yatak 2
      P.art(13.8, 1.6, 6.6, 1.1, .7, 180);
      P.place(consoleT(.9), 10 - .07 - .18, 10.4, 90);
      P.place(vanity(1.4), 12 - .07 - .25, 10.0, 90);
      P.place(shower(1.0, 1.0), 10.57, 12 - .125 - .5, 0);
      P.place(toilet(), 10 + .07 + .28, 9.2, -90);
      P.wallPanel(0, 12 - .085, 8.6, 12 - .085, 11.4, 2.6);
      // çocuk odası
      P.place(kidBed(1.0, 2.0), 14.9, 11.875 - 1.12, 0);
      P.kidRug(14.3, 9.9, .85);
      P.place(toyShelf(1.4), 12.07 + .17, 10.6, -90);
      P.place(kidDesk(1.0), 13.15, 11.875 - .28, 0);
      P.place(wallShelf(1.0), 13.15, 11.875 - .1, 0, 0, false);
      P.place(teepee(), 15.2, 9.08, 0);
      P.art(12.08, 1.7, 9.2, .5, .6, -90);
      // balkon
      P.place(outdoorSofa(2.2), 6.3, -.62, 0);
      P.place(roundTable(.4, .4), 6.3, -1.55, 0);
      P.place(lounger(), 11.15, -1.35, 0); P.place(lounger(), 12.05, -1.35, 0);
      P.place(planter(1.2), 1.0, -2.1, 0); P.place(planter(1.2), 14.6, -2.1, 0);
    },
  },

  '4+1': {
    W: 13, D: 11.5, H: 3.0, LH: 3.3, duplex: true,
    rooms: [['Salon', 0, 0, 0, 8.4, 6, 'parke'], ['Mutfak', 0, 0, 6, 5.2, 11.5, 'trav'], ['Hol', 0, 5.2, 6, 7.2, 11.5, 'trav'], ['Hol', 0, 8.4, 6, 10, 11.5, 'trav'], ['Hol', 0, 7.2, 6, 8.4, 6.3, 'trav'], ['Hol', 0, 7.2, 10.3, 8.4, 11.5, 'trav'], ['', 0, 7.2, 6.3, 8.4, 10.3, 'trav', 1], ['Misafir odası', 0, 8.4, 0, 13, 6, 'parke'], ['Misafir banyosu', 0, 10, 6, 13, 11.5, 'mermer'],
      ['Galeri', 1, 7.2, 0, 8.4, 6.3, 'parke'], ['Üst salon', 1, 0, 6, 7.2, 8.5, 'parke'], ['Çocuk odası 2', 1, 0, 8.5, 7.2, 11.5, 'parke'], ['Üst hol', 1, 8.4, 6, 10.6, 9.0, 'parke'],
      ['Banyo', 1, 8.4, 9.0, 10.6, 11.5, 'mermer'], ['Çocuk odası 1', 1, 10.6, 6, 13, 11.5, 'parke'], ['Ebeveyn yatak odası', 1, 8.4, 0, 13, 6, 'parke'], ['', 1, 7.2, 10.3, 8.4, 11.5, 'parke']],
    voids: [[1, 0, 0, 7.2, 6], [1, 7.2, 6.3, 8.4, 10.3]],          // üst katta zemin olmayan yerler: salon boşluğu, merdiven boşluğu
    walls: [[0, 8.4, 0, 8.4, 6, []], [0, 8.4, 6, 13, 6, [[8.8, 9.7, 'door']]], [0, 10, 6, 10, 11.5, [[9.0, 9.8, 'door']]],
      [1, 7.2, 0.2, 7.2, 6, [[0.2, 6, 'rail']]], [1, 0, 6, 7.2, 6, [[0, 7.2, 'rail']]], [1, 0, 8.5, 7.2, 8.5, [[5.9, 6.8, 'door']]], [1, 7.2, 8.5, 7.2, 11.5, []],
      [1, 8.4, 0, 8.4, 6, [[4.6, 5.5, 'door']]], [1, 8.4, 6, 13, 6, []], [1, 10.6, 6, 10.6, 11.5, [[7.0, 7.9, 'door']]], [1, 8.4, 9.0, 10.6, 9.0, [[9.0, 9.9, 'door']]], [1, 8.4, 9.0, 8.4, 11.5, []],
      [1, 7.2, 6.9, 7.2, 8.5, [[6.9, 8.5, 'rail']]], [1, 8.4, 6.9, 8.4, 9.0, [[6.9, 9.0, 'rail']]], [1, 7.2, 10.3, 8.4, 10.3, [[7.2, 8.4, 'rail']]]],
    ext: [[0, 0, 0, 7.2, 0, 'facade', [[1.6, 4.4]], 6.3], [0, 7.2, 0, 13, 0, 'facade', [[9.6, 11.6]]], [0, 0, 0, 0, 6, [[0.4, 5.6, 'glass']], 6.3], [0, 0, 6, 0, 11.5, []], [0, 13, 0, 13, 11.5, [[0.4, 5.6, 'glass']]], [0, 0, 11.5, 13, 11.5, [[5.6, 6.6, 'entry']]],
      [1, 7.2, 0, 13, 0, 'facade', [[9.6, 11.6]]], [1, 13, 0, 13, 11.5, [[0.4, 5.6, 'glass'], [7.0, 10.5, 'window']]], [1, 0, 6, 0, 11.5, [[8.9, 11.1, 'window']]], [1, 0, 11.5, 13, 11.5, []]],
    stairs: { x0: 7.2, x1: 8.4, zTop: 6.3, zBot: 10.3 },
    stairWalls: [[0, 7.2, 6.3, 7.2, 10.3], [0, 8.4, 6.3, 8.4, 10.3], [0, 7.2, 6.3, 8.4, 6.3]],
    balcony: [[0, 0.3, 12.7, 2.4], [1, 7.5, 12.7, 2.0]],
    spawn: [6.1, 10.9, 20],
    furnish(P) {
      // alt kat
      P.rug(3.4, 2.8, 4.2, 3.2);
      P.place(lsofa(3.6, 2.2, F.sand), 3.4, 3.6, 0);
      P.place(coffeeTable(1.3, .8), 3.6, 2.0, 0);
      P.place(armchair(F.navy), 6.4, 1.7, 125); P.place(armchair(F.navy), 6.7, 3.3, 100);
      P.place(tvUnit(2.6), 8.4 - .07 - .225, 3.0, 90);
      P.chandelier(3.4, 2.8, 4.4, 6.3);
      P.place(tree(3.2), .85, 5.25, 0);
      P.place(floorLamp(), 1.0, .9, -30, 0, false);
      P.curtains(0, .35, 7.0, 6.3);
      P.place(kitchenRun(4.6), 2.5, 11.5 - .125 - .33, 0);
      P.place(island(2.4, 1.0, 0), 2.5, 9.35, 0);
      P.pendants([[1.8, 9.35], [2.5, 9.35], [3.2, 9.35]], 2.05);
      P.place(dining(2.0, .95, 6), 2.6, 7.2, 0);
      P.pendants([[2.1, 7.2], [3.1, 7.2]], 1.95, true);
      P.place(consoleT(.9), 10 - .07 - .18, 7.4, 90);
      P.place(plant(1.3), 5.6, 6.5, 0);
      P.place(bed(1.6), 13 - .125 - 1.135, 2.9, 90);
      P.place(wardrobe(2.0), 11.6, 6 - .07 - .31, 0);
      P.place(armchair(F.sage), 8.95, 1.15, 180);
      P.curtains(0, 8.75, 12.65);
      P.place(vanity(1.4), 11.8, 11.5 - .125 - .25, 0);
      P.place(toilet(), 13 - .125 - .28, 9.5, 90);
      P.place(shower(1.0, 1.0), 12.35, 6.57, 180);
      // üst kat
      P.place(sofa(2.4, .95, F.cream), 3.6, 8.5 - .07 - .48, 0, 1);
      P.place(coffeeTable(1.1, .6), 3.6, 7.0, 0, 1);
      P.place(plant(1.4), 6.72, 7.25, 0, 1);
      // çocuk odası 2
      P.place(kidBed(1.0, 2.0), 3.2, 11.375 - 1.12, 0, 1);
      P.kidRug(3.4, 9.5, .8, 1);
      P.place(toyShelf(1.4), 1.2, 11.375 - .17, 0, 1);
      P.place(kidDesk(1.0), .125 + .28, 9.45, -90, 1);
      P.place(teepee(), 4.95, 10.55, 15, 1);
      P.place(wardrobe(1.6), 7.13 - .31, 10.4, 90, 1);
      P.place(bed(1.8), 10.9, 6 - .07 - 1.135, 0, 1);
      P.place(bench(1.4), 10.9, 3.3, 0, 1);
      P.place(armchair(F.rust), 12.3, .95, 150, 1);
      P.art(10.9, 2.1, 5.9, 1.4, .6, 0, 1);
      P.curtains(1, 8.75, 12.65);
      P.place(bathtub(), 9.5, 11.5 - .125 - .41, 0, 1);
      P.place(vanity(1.1), 10.6 - .07 - .25, 9.85, 90, 1);
      P.place(toilet(), 8.4 + .07 + .28, 9.7, -90, 1);
      // çocuk odası 1
      P.place(kidBed(1.0, 2.0), 12.875 - .62, 9.95, 0, 1);
      P.place(wardrobe(1.6), 11.85, 6.07 + .31, 180, 1);
      P.place(toyShelf(.9), 11.15, 11.375 - .17, 0, 1);
      P.place(kidDesk(.9), 10.67 + .28, 9.3, -90, 1);
      P.kidRug(11.3, 8.6, .6, 1);
      P.art(9.5, 1.6, 6.1, 1.0, .7, 180, 1);
      P.place(plant(1.3), 7.8, .5, 0, 1);
      // balkonlar
      P.place(outdoorSofa(2.2), 6.0, -.62, 0);
      P.place(roundTable(.4, .4), 6.0, -1.55, 0);
      P.place(planter(1.2), 1.0, -1.9, 0);
      P.place(bistro(), 8.6, -1.0, 0, 1);
    },
  },

  '5+1': {
    W: 24, D: 14, H: 3.2, top: true,
    rooms: [['Salon', 0, 0, 0, 11, 7, 'parke'], ['Mutfak', 0, 0, 7, 7, 14, 'trav'], ['Yemek alanı', 0, 7, 7, 11, 11, 'parke'], ['Hol', 0, 7, 11, 11, 14, 'trav'],
      ['Misafir odası', 0, 11, 0, 14.6, 7, 'parke'], ['Ebeveyn yatak odası', 0, 14.6, 0, 21, 7, 'parke'], ['Ebeveyn banyosu', 0, 21, 0, 24, 7, 'mermer'], ['Koridor', 0, 11, 7, 24, 8.6, 'trav'],
      ['Banyo', 0, 11, 8.6, 13.4, 14, 'mermer'], ['Çocuk odası 1', 0, 13.4, 8.6, 17, 14, 'parke'], ['Çocuk odası 2', 0, 17, 8.6, 20.6, 14, 'parke'], ['Çocuk odası 3', 0, 20.6, 8.6, 24, 14, 'parke']],
    walls: [[0, 7, 11, 7, 14, []], [0, 11, 0, 11, 7, []], [0, 11, 7, 11, 14, [[7.2, 8.4, 'pass']]], [0, 11, 7, 24, 7, [[11.6, 12.5, 'door'], [15.2, 16.1, 'door']]],
      [0, 14.6, 0, 14.6, 7, []], [0, 21, 0, 21, 7, [[5.4, 6.3, 'door']]], [0, 11, 8.6, 24, 8.6, [[11.8, 12.7, 'door'], [14.6, 15.5, 'door'], [18.2, 19.1, 'door'], [21.8, 22.7, 'door']]],
      [0, 13.4, 8.6, 13.4, 14, []], [0, 17, 8.6, 17, 14, []], [0, 20.6, 8.6, 20.6, 14, []]],
    ext: [[0, 0, 0, 24, 0, 'facade', [[1.4, 5.4], [6.6, 9.6], [11.8, 13.6], [16.0, 19.6]]], [0, 0, 0, 0, 14, [[0.4, 6.6, 'glass'], [7.6, 10, 'window']]],
      [0, 24, 0, 24, 14, [[0.4, 6.6, 'glass'], [9.2, 13.4, 'window']]], [0, 0, 14, 24, 14, [[8.4, 9.6, 'entry'], [17.8, 19.8, 'window']]]],
    balcony: [[0, 0.3, 23.7, 7, 'terrace']],
    pool: [1.5, -6.1, 11, -2.6],
    spawn: [9.0, 13.4, 12],
    furnish(P) {
      P.rug(4.2, 3.4, 5.0, 3.8);
      P.place(lsofa(4.0, 2.6, F.cream), 4.0, 4.6, 0);
      P.place(coffeeTable(1.6, 1.0), 4.2, 2.8, 0);
      P.place(armchair(F.rust), 7.4, 2.2, 125); P.place(armchair(F.rust), 7.8, 3.8, 100);
      P.place(tvUnit(3.0), 11 - .07 - .225, 3.5, 90);
      P.place(plant(2.2), .7, .7, 0); P.place(plant(1.8), 10.4, .7, 0);
      P.place(floorLamp(), .8, 6.2, 15, 0, false);
      P.chandelier(4.2, 3.2, 2.3, 3.2);
      P.curtains(0, .35, 10.65);
      P.place(kitchenRun(6.0), 3.5, 14 - .125 - .33, 0);
      P.place(island(3.2, 1.1, 4), 3.5, 11.6, 0);
      P.pendants([[2.5, 11.6], [3.5, 11.6], [4.5, 11.6]], 2.15);
      P.place(dining(2.6, 1.05, 8), 9.0, 9.2, 90);
      P.pendants([[9.0, 8.5], [9.0, 9.2], [9.0, 9.9]], 2.05, true);
      P.place(consoleT(1.0), 7 + .07 + .18, 12.5, -90);
      P.art(7.1, 1.6, 12.5, 1.0, .8, -90);
      P.place(plant(1.3), 10.5, 13.4, 0);
      // yatak odaları
      P.place(bed(1.6, 2.0, F.white, F.sage), 14.6 - .07 - 1.08, 3.4, 90);
      P.place(wardrobe(2.0), 11 + .07 + .31, 3.4, -90);
      P.curtains(0, 11.35, 14.25);
      P.place(bed(2.0), 18.3, 7 - .07 - 1.135, 0);
      P.rug(18.3, 4.8, 3.2, 2.8);
      P.place(bench(1.6), 18.3, 4.25, 0);
      P.place(wardrobe(2.6), 14.6 + .07 + .31, 3.0, -90);
      P.place(armchair(F.sage), 20.35, 1.15, 160); P.place(roundTable(.3, .55), 20.6, 2.05, 0);
      P.art(18.3, 2.1, 6.9, 1.6, .6, 0);
      P.curtains(0, 14.95, 20.65);
      P.place(bathtub(), 22.6, 1.35, 0);
      P.place(vanity(2.0), 21 + .07 + .25, 3.6, -90);
      P.place(shower(1.2, 1.0), 23.25, 6.43, 0);
      P.place(toilet(), 22.1, 7 - .07 - .28, 0);
      P.wallPanel(0, 21 + .085, 2.5, 21 + .085, 4.7, 2.7);
      P.place(vanity(1.4), 13.4 - .07 - .25, 10.4, 90);
      P.place(shower(1.0, 1.0), 11.6, 14 - .125 - .5, 0);
      P.place(toilet(), 11 + .07 + .28, 10.9, -90);
      kidRoom(P, 13.47, 16.93, 8.67, 13.875, 14.6, 15.5, 0);
      kidRoom(P, 17.07, 20.53, 8.67, 13.875, 18.2, 19.1, 1);
      kidRoom(P, 20.67, 23.875, 8.67, 13.875, 21.8, 22.7, 2);
      P.art(13.3, 1.6, 7.1, 1.2, .7, 180); P.art(19.5, 1.6, 7.1, 1.2, .7, 180);
      P.place(plant(1.3), 23.5, 8.1, 0, 0, false);
      // teras
      P.place(lounger(), 12.6, -4.3, 0); P.place(lounger(), 13.6, -4.3, 0); P.place(lounger(), 14.6, -4.3, 0);
      P.place(outdoorSofa(3.0), 18.0, -1.7, 0);
      P.place(coffeeTable(1.2, .7, true), 18.0, -2.9, 0);
      P.place(dining(2.2, 1.0, 6, true), 21.6, -4.6, 90);
      P.pergola(15.8, -5.2, 23.4, -.4);
      for (const x of [1.0, 6.2, 11.6, 16.4, 23.0]) P.place(planter(1.0, true), x, -6.55, 0);
      P.place(tree(2.8, true), 10.6, -1.3, 0);
    },
  },
};
const PLAN = PLANS[tipKey];
const LH = PLAN.LH || PLAN.H + .3;     // kat yüksekliği (döşeme dahil)
const levelY = [0, LH];
const H = PLAN.H;

/* ------------------------------------------------------------------ eşyalar (her biri: ön yüzü -z, tabanı y = 0) */
function piece(w, d, build, kind) { const g = new THREE.Group(); build(g); g.userData.fp = [w, d]; g.userData.kind = kind; return g; }
const legs4 = (g, w, d, h, r, mat, inset = .08) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, r, r * .8, h, mat, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset), 10); };
// kabarık yastık/minder: kenarlara doğru incelen, köşeleri yuvarlanmış kutu (ax: kalınlık ekseni)
const _pg = new Map();
function puffGeo(w, h, d, ax = 'z', amt = .8, pw = 2.2) {
  const key = [w, h, d, ax, amt, pw].map(v => typeof v === 'number' ? v.toFixed(3) : v).join('|');
  if (_pg.has(key)) return _pg.get(key);
  const g = new THREE.BoxGeometry(w, h, d, ax === 'x' ? 3 : 12, ax === 'y' ? 3 : 12, ax === 'z' ? 3 : 12), p = g.attributes.position;
  const half = { x: w / 2, y: h / 2, z: d / 2 };
  for (let i = 0; i < p.count; i++) {
    const v = { x: p.getX(i) / half.x, y: p.getY(i) / half.y, z: p.getZ(i) / half.z };
    const [u1, u2] = ['x', 'y', 'z'].filter(k => k !== ax), e = Math.max(Math.abs(v[u1]), Math.abs(v[u2]));
    v[ax] *= 1 - Math.pow(e, pw) * amt;
    const c = Math.abs(v[u1] * v[u2]); v[u1] *= 1 - .07 * c * c; v[u2] *= 1 - .07 * c * c;
    p.setXYZ(i, v.x * half.x, v.y * half.y, v.z * half.z);
  }
  g.computeVertexNormals(); _pg.set(key, g); return g;
}
function puff(g, w, h, d, mat, x, y, z, ax, amt, pw) { return add(g, puffGeo(w, h, d, ax, amt, pw), mat, x, y, z); }
// rx: arkaya (+z) yaslanma açısı
function pillow(g, w, h, d, mat, x, y, z, rx = -.25, ry = 0) { const p = puff(g, w, h, d, mat, x, y, z, 'z', .82); p.rotation.set(-rx, ry, 0, 'YXZ'); return p; }
function sofa(w = 2.6, d = .95, mat = F.cream, accent = [F.rust, F.stone]) {
  return piece(w, d, g => {
    B(g, w - .08, .07, d - .1, M.black, 0, .035, 0, .01);                       // gölgede kalan kaide
    B(g, w, .2, d, mat, 0, .17, 0, .05);                                         // gövde
    B(g, w, .38, .16, mat, 0, .45, d / 2 - .08, .06);                            // arka çerçeve
    for (const s of [-1, 1]) B(g, .18, .42, d, mat, s * (w / 2 - .09), .44, 0, .07); // kolçaklar
    const n = w > 2.3 ? 3 : 2, cw = (w - .36) / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + .18 + cw * (i + .5);
      puff(g, cw - .012, .17, d - .3, mat, x, .35, -.09, 'y', .38, 3);                 // oturak minderi
      const bk = puff(g, cw - .02, .48, .22, mat, x, .64, d / 2 - .27, 'z', .45, 2.6); bk.rotation.x = .14;  // sırt minderi
    }
    pillow(g, .46, .44, .13, accent[0], -w / 2 + .45, .66, d / 2 - .42, -.32, .25);
    pillow(g, .42, .4, .12, accent[1], -w / 2 + .78, .64, d / 2 - .4, -.3, -.1);
    pillow(g, .44, .42, .13, accent[1], w / 2 - .5, .65, d / 2 - .42, -.3, -.2);
    // kolçağa atılmış battaniye
    B(g, .2, .025, .62, F.sand, w / 2 - .09, .665, -.02, .01);
    B(g, .02, .34, .6, F.sand, w / 2 + .005, .5, -.02, .01);
  }, 'koltuk');
}
function lsofa(w, dl, mat) {
  const g = new THREE.Group();
  const s = sofa(w, .95, mat); s.position.z = dl / 2 - .475; g.add(s);
  const cl = dl - .95, cx = -w / 2 + .475, cz = -.475;
  B(g, .87, .07, cl, M.black, cx, .035, cz, .01);
  B(g, .95, .2, cl, mat, cx, .17, cz, .05);
  puff(g, .77, .17, cl - .02, mat, cx + .09, .35, cz, 'y', .38, 3);
  B(g, .18, .42, cl, mat, -w / 2 + .09, .44, cz, .07);
  B(g, .6, .03, .5, F.stone, cx + .1, .44, cz - cl / 2 + .4, .012).rotation.y = .15;
  g.userData.fp = [w, dl]; g.userData.kind = 'L koltuk'; return g;
}
function armchair(mat) {
  return piece(.85, .85, g => {
    B(g, .78, .2, .8, mat, 0, .26, 0, .07);
    puff(g, .6, .15, .6, mat, 0, .43, -.05, 'y', .38, 3);
    const bk = puff(g, .64, .46, .18, mat, 0, .62, .26, 'z', .45, 2.6); bk.rotation.x = .12;
    for (const s of [-1, 1]) B(g, .13, .3, .78, mat, s * .32, .47, 0, .06);
    pillow(g, .4, .3, .11, F.linen, 0, .62, .17, -.3);
    legs4(g, .74, .74, .16, .016, M.walnut, .06);
  }, 'berjer');
}
function coffeeTable(w, d, outdoor) {
  return piece(w, d, g => {
    B(g, w, .05, d, outdoor ? M.oak : M.trav, 0, .395, 0, .02);
    B(g, w * .72, .34, d * .62, outdoor ? M.oak : M.walnut, 0, .2, 0, .015);
    if (!outdoor) {
      B(g, .3, .03, .22, F.navy, -w * .22, .435, -d * .05, .005); B(g, .27, .025, .2, F.sand, -w * .22, .46, -d * .05, .005).rotation.y = .12;
      cyl(g, .08, .055, .22, M.ceramic, w * .26, .53, 0, 20);
      B(g, .32, .02, .2, M.walnut, w * .02, .43, d * .12, .008);
    }
  }, 'sehpa');
}
function roundTable(r = .5, h = .4) {
  return piece(r * 2, r * 2, g => {
    cyl(g, r, r, .04, M.marble, 0, h, 0, 40);
    cyl(g, r * .3, r * .48, h - .02, M.brass, 0, (h - .02) / 2, 0, 24);
  }, 'yuvarlak sehpa');
}
function tvUnit(w) {
  return piece(w, .45, g => {
    B(g, w, .4, .45, M.walnut, 0, .34, 0, .012);
    for (let i = 1; i < 4; i++) B(g, .005, .36, .01, M.black, -w / 2 + w * i / 4, .34, -.226, 0);
    B(g, 1.65, .95, .035, M.tv, 0, 1.42, .2, .008);
    B(g, 1.67, .965, .02, M.black, 0, 1.42, .215, .006);
    B(g, .55, .08, .25, M.ceramic, -w * .3, .58, 0, .02);
    cyl(g, .06, .08, .28, M.ceramic, w * .33, .68, 0, 20);
    B(g, .22, .03, .16, F.sand, w * .12, .555, 0, .005);
  }, 'TV ünitesi');
}
function bookshelf(w, h) {
  return piece(w, .36, g => {
    B(g, w, h, .03, M.walnut, 0, h / 2, .165, 0);
    for (const s of [-1, 1]) B(g, .035, h, .36, M.walnut, s * (w / 2 - .018), h / 2, 0, 0);
    const n = 5;
    for (let i = 0; i <= n; i++) B(g, w, .028, .36, M.walnut, 0, .05 + i * (h - .1) / n, 0, 0);
    const cols = [F.navy, F.rust, F.sand, F.sage, F.stone, F.cream, M.book];
    for (let i = 0; i < n; i++) {
      let x = -w / 2 + .08; const y = .065 + i * (h - .1) / n;
      while (x < w / 2 - .25) {
        if (R() < .22) { x += .12 + R() * .15; if (R() < .5) cyl(g, .05, .06, .18, M.ceramic, x, y + .09, 0, 12); x += .14; continue; }
        const bw = .025 + R() * .03, bh = .2 + R() * .12, lean = R() < .1 ? .15 : 0;
        const b = B(g, bw, bh, .2, cols[R() * cols.length | 0], x, y + bh / 2, .03, 0); b.rotation.z = lean; x += bw + .003;
      }
    }
  }, 'kitaplık');
}
function floorLamp() {
  return piece(.4, .4, g => {
    cyl(g, .16, .18, .04, M.marble, 0, .02, 0, 24);
    cyl(g, .012, .012, 1.62, M.brass, 0, .83, 0, 8);
    add(g, new THREE.TorusGeometry(.55, .012, 8, 32, Math.PI), M.brass, .55, 1.64, 0);
    add(g, new THREE.SphereGeometry(.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.shade, 1.1, 1.46, 0, false);
    add(g, new THREE.SphereGeometry(.05, 12, 8), M.bulb, 1.1, 1.44, 0, false);
  }, 'lambader');
}
// saksı: konik seramik saksı + toprak
function pot(g, r, h, mat = M.potWhite) {
  cyl(g, r, r * .78, h, mat, 0, h / 2, 0, 28);
  cyl(g, r * 1.02, r * 1.02, .03, mat, 0, h - .015, 0, 28);
  cyl(g, r * .95, r * .95, .02, M.soil, 0, h - .03, 0, 20);
}
// keman yapraklı incir: gövde, birkaç dal, geniş yapraklar
function plant(h = 1.6, mat = M.potWhite) {
  return piece(.55, .55, g => {
    const ph = .42; pot(g, .22, ph, mat);
    cyl(g, .018, .026, h - ph - .1, M.bark, 0, ph + (h - ph - .1) / 2, 0, 6);
    const cards = [], n = 30 + (h * 12 | 0);
    for (let i = 0; i < n; i++) {
      const t = .25 + .75 * (i / n), y = ph + (h - ph) * t, a = i * 2.39, r = .04 + .2 * Math.sin(t * Math.PI) * (.6 + R() * .5);
      const sz = .22 + R() * .1;
      cards.push(card(Math.cos(a) * r, y, Math.sin(a) * r, -a + Math.PI / 2, -.9 + R() * .7, (R() - .5) * .5, sz * .75, sz));
    }
    const m = new THREE.Mesh(mergeCards(cards), M.leafBig); m.receiveShadow = true; g.add(m);
  }, 'bitki');
}
// zeytin ağacı: büyük saksı, eğri gövde, ince yaprak demetleri
function tree(h = 3, outdoor) {
  return piece(.8, .8, g => {
    if (outdoor) B(g, .8, .55, .8, M.concrete, 0, .275, 0, .03); else pot(g, .38, .55, M.terra);
    let x = 0, z = 0, y = .5;
    for (let i = 0; i < 5; i++) {
      const nx = x + (R() - .5) * .12, nz = z + (R() - .5) * .12, ny = y + h * .12;
      const seg = add(g, new THREE.CylinderGeometry(.04 - i * .005, .055 - i * .005, ny - y, 7), M.bark, (x + nx) / 2, (y + ny) / 2, (z + nz) / 2);
      seg.rotation.set((nz - z) * 2, 0, -(nx - x) * 2); x = nx; z = nz; y = ny;
    }
    const cards = [];
    for (let i = 0; i < 70; i++) {
      const a = R() * 6.28, r = R() * .48, yy = y + (R() - .2) * h * .38;
      cards.push(card(x + Math.cos(a) * r, yy, z + Math.sin(a) * r, R() * 6.28, -1.1 + R() * 1.4, (R() - .5), .28, .36));
    }
    const m = new THREE.Mesh(mergeCards(cards), M.leafOlive); g.add(m);
  }, 'ağaç');
}
function kitchenRun(len) {
  return piece(len, .66, g => {
    const fr = .9, L = len - fr, x0 = -len / 2;
    B(g, L, .78, .6, M.walnut, x0 + L / 2, .47, .01, .004);
    B(g, L, .08, .54, M.black, x0 + L / 2, .04, -.01, 0);
    B(g, L + .02, .04, .66, M.marble, x0 + L / 2, .88, 0, .006);
    const nd = Math.max(2, Math.round(L / .6));
    for (let i = 1; i < nd; i++) B(g, .004, .74, .01, M.black, x0 + L * i / nd, .47, -.29, 0);
    for (let i = 0; i < nd; i++) B(g, .16, .012, .02, M.brass, x0 + L * (i + .5) / nd, .8, -.305, .004);
    B(g, L, .62, .02, M.marble, x0 + L / 2, 1.21, .32, 0);
    B(g, L, .66, .36, M.walnut, x0 + L / 2, 1.9, .15, .004);
    for (let i = 1; i < nd; i++) B(g, .004, .62, .01, M.black, x0 + L * i / nd, 1.9, -.031, 0);
    B(g, L - .02, .02, .3, M.glow, x0 + L / 2, 1.56, .14, 0, false);
    // eviye, batarya, ocak, fırın
    const sx = x0 + L * .28, cx = x0 + L * .72;
    B(g, .62, .015, .44, M.steel, sx, .9, -.02, .004);
    B(g, .56, .01, .38, M.black, sx, .893, -.02, 0);
    cyl(g, .014, .014, .32, M.brass, sx, 1.05, .2, 10);
    const sp = add(g, new THREE.TorusGeometry(.09, .012, 8, 20, Math.PI), M.brass, sx, 1.2, .11); sp.rotation.y = Math.PI / 2;
    B(g, .78, .008, .52, M.tv, cx, .904, -.02, .003);
    for (const [ox, oz] of [[-.18, -.12], [.18, -.12], [-.18, .1], [.18, .1]]) add(g, new THREE.RingGeometry(.06, .075, 24), M.steel, cx + ox, .91, -.02 + oz, false).rotation.x = -Math.PI / 2;
    B(g, .6, .5, .01, M.tv, cx, .5, -.302, .004);
    B(g, .5, .015, .02, M.steel, cx, .72, -.315, .004);
    // tezgâhtaki küçük şeyler
    B(g, .42, .02, .28, M.oak, x0 + L * .5, .91, .12, .01);
    B(g, .2, .32, .26, M.black, x0 + L * .9, 1.06, .12, .02);
    cyl(g, .06, .05, .2, M.ceramic, x0 + L * .06, 1.0, .18, 16);
    // buzdolabı kolonu
    B(g, fr, 2.4, .66, M.walnut, len / 2 - fr / 2, 1.2, 0, .004);
    B(g, .005, 2.3, .01, M.black, len / 2 - fr / 2, 1.2, -.331, 0);
    for (const s of [-1, 1]) B(g, .015, .9, .025, M.brass, len / 2 - fr / 2 + s * .04, 1.15, -.345, .004);
  }, 'mutfak tezgâhı');
}
function stool() {
  const g = new THREE.Group();
  cyl(g, .19, .17, .06, F.sand, 0, .7, 0, 20);
  cyl(g, .015, .015, .68, M.brass, 0, .35, 0, 8);
  add(g, new THREE.TorusGeometry(.14, .01, 6, 20), M.brass, 0, .3, 0).rotation.x = Math.PI / 2;
  cyl(g, .18, .2, .02, M.brass, 0, .01, 0, 20);
  return g;
}
function island(w, d, stools = 3) {
  return piece(w, d, g => {
    B(g, w - .1, .86, d - .1, M.walnut, 0, .43, 0, .004);
    B(g, w + .02, .05, d + .02, M.marble, 0, .9, 0, .01);
    for (const s of [-1, 1]) B(g, .05, .9, d + .02, M.marble, s * (w / 2 - .015), .45, 0, .005);
    for (let i = 0; i < stools; i++) { const s = stool(); s.position.set(-w / 2 + w * (i + .5) / stools, 0, -d / 2 - .38); g.add(s); }
    cyl(g, .14, .1, .1, M.ceramic, w * .3, .975, .1, 24);
    const fruit = [0xf2b134, 0xd8552e, 0x9fbd5a, 0xf2b134];
    for (let i = 0; i < 4; i++) add(g, new THREE.SphereGeometry(.04, 12, 10), std({ color: fruit[i], roughness: .45 }), w * .3 + Math.cos(i * 1.6) * .05, 1.05 + (i === 3 ? .04 : 0), .1 + Math.sin(i * 1.6) * .05);
  }, 'mutfak adası');
}
function chair(mat = F.sand) {
  const g = new THREE.Group();
  B(g, .46, .07, .46, mat, 0, .46, 0, .03);
  const b = B(g, .44, .42, .06, mat, 0, .72, .21, .03); b.rotation.x = .12;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = cyl(g, .014, .011, .45, M.walnut, sx * .19, .215, sz * .19, 6); l.rotation.set(sz * .06, 0, -sx * .06); }
  return g;
}
function dining(w, d, n, outdoor) {
  return piece(w + .7, d + 1.1, g => {
    B(g, w, .045, d, outdoor ? M.oak : M.walnut, 0, .75, 0, .02);
    for (const s of [-1, 1]) B(g, .07, .72, d * .7, outdoor ? M.metal : M.walnut, s * (w / 2 - .25), .36, 0, .01);
    const per = Math.min(n, 6) / 2;
    for (let i = 0; i < per; i++) {
      const x = -w / 2 + w * (i + .5) / per;
      const a = chair(outdoor ? F.white : F.sand); a.position.set(x, 0, -d / 2 - .3); a.rotation.y = Math.PI; g.add(a);
      const b = chair(outdoor ? F.white : F.sand); b.position.set(x, 0, d / 2 + .3); g.add(b);
    }
    if (n >= 8) for (const s of [-1, 1]) { const c = chair(F.taupe); c.position.set(s * (w / 2 + .32), 0, 0); c.rotation.y = s * Math.PI / 2; g.add(c); }
    if (!outdoor) {
      B(g, w * .5, .006, .32, F.linen, 0, .776, 0, .002);
      cyl(g, .1, .07, .26, M.ceramic, 0, .9, 0, 20);
      const cards = []; for (let i = 0; i < 14; i++) { const a = i * 2.4; cards.push(card(Math.cos(a) * .04, 1.0, Math.sin(a) * .04, a, -.6 + R() * .5, 0, .14, .2)); }
      g.add(new THREE.Mesh(mergeCards(cards), M.leafOlive));
      for (const s of [-1, 1]) { cyl(g, .035, .04, .08, M.brass, s * w * .3, .81, 0, 12); cyl(g, .012, .012, .22, M.paintWhite, s * w * .3, .96, 0, 8); }
    }
  }, 'yemek masası');
}
// yatak: kapitone başlık, sarkan nevresim, katmanlı yastıklar, komodin + abajur
function bed(w = 1.6, len = 2.1, duvet = F.linen, throwM = F.sand) {
  return piece(w + 1.0, len + .12, g => {
    const zc = -.06, top = .58;
    B(g, w + .12, .3, len + .04, F.taupe, 0, .2, zc, .04);
    B(g, w, .24, len - .06, F.white, 0, .45, zc, .07);
    const dl = len * .74, dz = zc - len / 2 + dl / 2 - .02;
    B(g, w + .14, .07, dl, duvet, 0, top + .02, dz, .035);
    for (const s of [-1, 1]) B(g, .03, .3, dl, duvet, s * (w / 2 + .07), top - .13, dz, .015);
    B(g, w + .14, .3, .03, duvet, 0, top - .13, dz - dl / 2, .015);
    B(g, w + .18, .03, .48, throwM, 0, top + .065, zc - len / 2 + .36, .012);
    for (const s of [-1, 1]) B(g, .02, .26, .48, throwM, s * (w / 2 + .09), top - .08, zc - len / 2 + .36, .008);
    // yastıklar
    const np = w > 1.3 ? 2 : 1;
    for (let i = 0; i < np; i++) {
      const x = np === 1 ? 0 : (i - .5) * (w / 2 + .02);
      pillow(g, np === 1 ? .78 : w / 2 - .08, .58, .17, F.stone, x, .87, zc + len / 2 - .19, -.2);
      pillow(g, np === 1 ? .72 : w / 2 - .12, .46, .16, F.white, x, .72, zc + len / 2 - .44, -1.08);
    }
    pillow(g, .46, .3, .13, throwM, 0, .73, zc + len / 2 - .68, -.75);
    // kapitone başlık
    const hw = w + .7, nc = Math.round(hw / .15);
    B(g, hw, 1.3, .06, M.walnut, 0, .72, len / 2 + .02, .01);
    for (let i = 0; i < nc; i++) B(g, hw / nc - .008, 1.18, .07, F.stone, -hw / 2 + hw * (i + .5) / nc, .76, len / 2 - .02, .03);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + .27);
      B(g, .45, .38, .4, M.walnut, x, .32, len / 2 - .24, .012);
      B(g, .41, .004, .01, M.black, x, .36, len / 2 - .441, 0);
      B(g, .06, .01, .015, M.brass, x, .27, len / 2 - .445, .003);
      cyl(g, .065, .085, .26, M.ceramic, x, .64, len / 2 - .26, 18);
      cyl(g, .15, .19, .22, M.shade, x, .87, len / 2 - .26, 28);
      B(g, .16, .03, .22, M.book, x + s * .08, .52, len / 2 - .2, .004);
    }
  }, 'yatak');
}
function bench(w) { return piece(w, .45, g => { B(g, w, .14, .45, F.sand, 0, .44, 0, .05); for (const s of [-1, 1]) B(g, .05, .37, .4, M.walnut, s * (w / 2 - .08), .185, 0, .008); }, 'puf'); }
function wardrobe(w) {
  return piece(w, .62, g => {
    B(g, w, 2.5, .62, M.walnut, 0, 1.25, 0, .004);
    const n = Math.max(2, Math.round(w / .6));
    for (let i = 1; i < n; i++) B(g, .004, 2.42, .01, M.black, -w / 2 + w * i / n, 1.25, -.311, 0);
    for (let i = 0; i < n; i++) B(g, .014, .5, .025, M.brass, -w / 2 + w * (i + .5) / n + (i % 2 ? -1 : 1) * (w / n / 2 - .06), 1.15, -.325, .004);
    B(g, w, .05, .6, M.black, 0, .025, 0, 0);
  }, 'gardırop');
}
function desk(w, chairMat = F.navy) {
  return piece(w, .62, g => {
    B(g, w, .035, .6, M.walnut, 0, .75, 0, .008);
    B(g, w * .45, .14, .5, M.walnut, w * .27, .66, 0, .006);
    for (const s of [-1, 1]) B(g, .035, .73, .55, M.walnut, s * (w / 2 - .02), .365, 0, .004);
    cyl(g, .07, .09, .02, M.brass, -w * .36, .78, .14, 16); cyl(g, .008, .008, .38, M.brass, -w * .36, .97, .14, 6); cyl(g, .1, .13, .14, M.shade, -w * .36, 1.18, .1, 20);
    const lp = B(g, .34, .015, .23, M.steel, 0, .775, -.02, .006); lp.rotation.y = .1;
    B(g, .2, .04, .27, F.rust, w * .3, .79, .1, .004);
    const c = chair(chairMat); c.position.set(0, 0, -.55); c.rotation.y = Math.PI; g.add(c);
  }, 'çalışma masası');
}
function consoleT(w) {
  return piece(w, .36, g => {
    B(g, w, .04, .36, M.walnut, 0, .82, 0, .01);
    for (const s of [-1, 1]) B(g, .04, .8, .3, M.brass, s * (w / 2 - .04), .4, 0, .005);
    cyl(g, .08, .05, .34, M.ceramic, w * .25, 1.01, 0, 18);
    const cards = []; for (let i = 0; i < 10; i++) { const a = i * 2.4; cards.push(card(w * .25 + Math.cos(a) * .03, 1.15, Math.sin(a) * .03, a, -.5 + R() * .4, 0, .16, .26)); }
    g.add(new THREE.Mesh(mergeCards(cards), M.leafOlive));
    B(g, .26, .05, .2, F.sand, -w * .2, .865, 0, .008);
  }, 'konsol');
}
function vanity(w) {
  return piece(w, .5, g => {
    B(g, w, .42, .5, M.walnut, 0, .62, 0, .008);
    B(g, w + .02, .04, .52, M.marble, 0, .85, 0, .006);
    const n = w > 1.5 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 0 : (i - .5) * w * .5;
      cyl(g, .2, .14, .13, M.ceramic, x, .935, -.02, 32);
      cyl(g, .175, .12, .02, M.basin, x, .995, -.02, 32); cyl(g, .025, .025, .004, M.steel, x, 1.006, -.02, 12);
      cyl(g, .01, .01, .28, M.brass, x, 1.01, .2, 8); B(g, .02, .02, .14, M.brass, x, 1.15, .14, .004);
      const mw = Math.min(.8, w / n - .15);
      add(g, new THREE.CylinderGeometry(mw / 2, mw / 2, .02, 48), M.mirror, x, 1.62, .235).rotation.x = Math.PI / 2;
      add(g, new THREE.TorusGeometry(mw / 2 + .01, .012, 8, 48), M.brass, x, 1.62, .23);
    }
    B(g, .2, .1, .12, F.white, -w / 2 + .18, .92, .1, .02);
    cyl(g, .035, .035, .16, M.ceramic, w / 2 - .12, .95, .12, 12);
  }, 'lavabo');
}
function bathtub() {
  return piece(1.75, .82, g => {
    B(g, 1.75, .58, .82, M.ceramic, 0, .29, 0, .2);
    B(g, 1.55, .04, .62, M.water, 0, .5, 0, .18);
    cyl(g, .015, .015, .95, M.brass, -.95, .475, 0, 8);
    B(g, .2, .03, .03, M.brass, -.86, .93, 0, .006);
    B(g, .5, .02, .22, F.white, .3, .59, .24, .01);
  }, 'küvet');
}
function shower(w, d) {
  return piece(w, d, g => {
    B(g, w, .04, d, M.trav, 0, .02, 0, .005);
    B(g, w * .62, 2.0, .01, M.glassShower, w * .19, 1.04, -d / 2 + .02, 0, false);
    for (const x of [-w * .12, w / 2 - .01]) B(g, .02, 2.0, .03, M.brass, x, 1.04, -d / 2 + .02, .004);
    B(g, w * .62, .025, .03, M.brass, w * .19, 2.05, -d / 2 + .02, .004);
    B(g, w * .62, .02, .03, M.brass, w * .19, .05, -d / 2 + .02, .004);
    B(g, .015, .015, d * .5, M.brass, w * .19, 2.05, -d / 4 + .02, .004);
    // duvara monte tepe duşu ve el duşu
    B(g, .02, .02, .35, M.brass, 0, 2.15, d / 2 - .19, .004);
    cyl(g, .13, .13, .015, M.brass, 0, 2.14, d / 2 - .36, 28);
    B(g, .1, .16, .03, M.brass, w / 2 - .25, 1.1, d / 2 - .03, .01);
    cyl(g, .01, .01, .6, M.brass, w / 2 - .1, 1.25, d / 2 - .02, 8);
    B(g, .35, .7, .01, M.trav, 0, 1.1, d / 2 - .006, 0);
    B(g, .1, .006, .1, M.steel, 0, .045, 0, .002);
  }, 'duş');
}
function toilet() {
  return piece(.4, .56, g => {
    B(g, .38, .3, .52, M.ceramic, 0, .42, -.02, .14);
    B(g, .36, .04, .48, M.ceramic, 0, .59, -.03, .1);
    B(g, .36, .42, .17, M.ceramic, 0, .8, .19, .05);
    B(g, .37, .03, .18, M.ceramic, 0, 1.025, .19, .012);
    cyl(g, .025, .025, .012, M.brass, 0, 1.045, .19, 14);
  }, 'klozet');
}
function bistro() {
  return piece(1.6, 1.0, g => {
    cyl(g, .36, .36, .03, M.marble, 0, .74, 0, 28); cyl(g, .025, .025, .72, M.metal, 0, .36, 0, 8); cyl(g, .22, .24, .02, M.metal, 0, .01, 0, 20);
    for (const s of [-1, 1]) { const c = chair(F.white); c.position.set(s * .62, 0, 0); c.rotation.y = s * Math.PI / 2; g.add(c); }
  }, 'bistro masa');
}
function lounger() {
  return piece(.72, 2.0, g => {
    B(g, .68, .06, 1.95, M.oak, 0, .3, 0, .01);
    B(g, .64, .07, 1.3, F.white, 0, .37, -.3, .03);
    const back = B(g, .64, .07, .65, F.white, 0, .55, .62, .03); back.rotation.x = .75;
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) B(g, .04, .28, .04, M.oak, sx * .3, .14, sz * .88, 0);
    B(g, .55, .02, .4, F.mustard, 0, .42, -.6, .008);
  }, 'şezlong');
}
function outdoorSofa(w) {
  return piece(w, .9, g => {
    B(g, w, .32, .9, M.oak, 0, .2, 0, .02);
    B(g, w - .1, .14, .7, F.white, 0, .43, -.05, .05);
    B(g, w - .1, .4, .16, F.white, 0, .62, .34, .06);
    for (const s of [-1, 1]) B(g, .08, .3, .9, M.oak, s * (w / 2 - .04), .5, 0, .01);
    pillow(g, .42, .38, .12, F.navy, -w / 2 + .5, .66, .2, -.3, .2);
    pillow(g, .4, .36, .12, F.mustard, w / 2 - .5, .65, .2, -.3, -.2);
  }, 'dış mekân koltuğu');
}
function planter(w, big) {
  return piece(w, .5, g => {
    B(g, w, .55, .5, M.concrete, 0, .275, 0, .02);
    B(g, w - .06, .02, .44, M.soil, 0, .55, 0, 0);
    const cards = [], n = big ? 26 : 16;
    for (let i = 0; i < n; i++) cards.push(card((R() - .5) * (w - .3), .52, (R() - .5) * .16, (R() - .5) * 1.2, 0, (R() - .5) * .3, .28, .55 + R() * (big ? .6 : .3)));
    g.add(new THREE.Mesh(mergeCards(cards), M.grass));
  }, 'saksılık');
}
/* --- çocuk odası --- */
function kidBed(w = 1.0, len = 2.0) {
  return piece(w + .2, len + .2, g => {
    B(g, w + .12, .18, len + .06, M.oakLight, 0, .14, 0, .02);
    B(g, w, .2, len - .04, F.white, 0, .33, 0, .05);
    B(g, w + .08, .06, len * .7, F.starsDuvet, 0, .45, -len * .15, .03);
    for (const s of [-1, 1]) B(g, .025, .24, len * .7, F.starsDuvet, s * (w / 2 + .05), .33, -len * .15, .01);
    pillow(g, w * .68, .42, .15, F.white, 0, .55, len / 2 - .3, -1.1);
    // ev şeklinde çatı çerçevesi (Montessori)
    const hh = 1.55, rh = .55;
    for (const z of [-len / 2 - .05, len / 2 + .05]) {
      for (const s of [-1, 1]) B(g, .045, hh, .045, M.oakLight, s * (w / 2 + .06), hh / 2, z, .008);
      for (const s of [-1, 1]) { const r = B(g, .045, Math.hypot(w / 2 + .06, rh), .045, M.oakLight, s * (w / 4 + .03), hh + rh / 2, z, .008); r.rotation.z = s * Math.atan2(w / 2 + .06, rh); }
    }
    B(g, .045, .045, len + .1, M.oakLight, 0, hh + rh, 0, .008);
    for (const s of [-1, 1]) B(g, .04, .04, len + .1, M.oakLight, s * (w / 2 + .06), hh, 0, .008);
    // oyuncak ayı
    add(g, new THREE.SphereGeometry(.09, 16, 12), F.mustard, w * .25, .52, len / 2 - .55);
    add(g, new THREE.SphereGeometry(.065, 16, 12), F.mustard, w * .25, .65, len / 2 - .55);
    for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(.025, 10, 8), F.mustard, w * .25 + s * .05, .71, len / 2 - .55);
  }, 'çocuk yatağı');
}
function toyShelf(w) {
  return piece(w, .34, g => {
    B(g, w, .62, .02, M.oakLight, 0, .31, .16, 0);
    for (const y of [.01, .3, .61]) B(g, w, .025, .34, M.oakLight, 0, y, 0, .004);
    const n = Math.max(2, Math.round(w / .4));
    for (let i = 0; i <= n; i++) B(g, .025, .62, .34, M.oakLight, -w / 2 + .0125 + (w - .025) * i / n, .31, 0, .004);
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) B(g, w / n - .05, .24, .28, pastel[(i + k * 2) % pastel.length], -w / 2 + w * (i + .5) / n, .17 + k * .29, -.02, .02);
    for (let i = 0; i < 6; i++) B(g, .025 + R() * .02, .2 + R() * .06, .16, pastel[i % 5], -w / 2 + .1 + i * .04, .73, .05, 0);
    add(g, new THREE.SphereGeometry(.09, 18, 12), pastel[2], w / 2 - .18, .71, 0);
    B(g, .14, .14, .14, pastel[1], w * .1, .69, 0, .02);
  }, 'oyuncak rafı');
}
const _up = new THREE.Vector3(0, 1, 0);
function rod(g, a, b, r, mat) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length();
  const m = add(g, new THREE.CylinderGeometry(r, r, L, 6), mat, (A.x + Bv.x) / 2, (A.y + Bv.y) / 2, (A.z + Bv.z) / 2);
  m.quaternion.setFromUnitVectors(_up, d.normalize()); return m;
}
function teepee() {
  return piece(1.1, 1.1, g => {
    const c = add(g, new THREE.ConeGeometry(.55, 1.6, 6, 1, true, .6, 2 * Math.PI - 1.2), F.linen, 0, .8, 0); c.material = F.linen;
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + .5; rod(g, [Math.cos(a) * .55, 0, Math.sin(a) * .55], [-Math.cos(a) * .1, 1.9, -Math.sin(a) * .1], .014, M.oakLight); }
    cyl(g, .4, .4, .05, F.blush, 0, .025, 0, 24);
    pillow(g, .35, .3, .1, F.mint, .1, .2, .05, -.6);
  }, 'çadır');
}
function kidDesk(w = 1.0) {
  return piece(w, .55, g => {
    B(g, w, .03, .55, M.paintWhite, 0, .62, 0, .01);
    for (const s of [-1, 1]) B(g, .03, .6, .5, M.oakLight, s * (w / 2 - .03), .3, 0, .004);
    B(g, .3, .02, .22, pastel[0], -w * .2, .645, 0, .004);
    for (let i = 0; i < 4; i++) cyl(g, .006, .006, .14, pastel[i], w * .25 + i * .02, .7, .1, 6);
    cyl(g, .035, .03, .1, M.ceramic, w * .25, .68, .1, 12);
    const c = new THREE.Group(); B(c, .36, .05, .36, M.paintWhite, 0, .36, 0, .02); B(c, .34, .26, .04, pastel[3], 0, .55, .16, .02); for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(c, .012, .012, .34, M.oakLight, sx * .14, .17, sz * .14, 6);
    c.position.set(0, 0, -.45); c.rotation.y = Math.PI; g.add(c);
  }, 'çocuk masası');
}
function wallShelf(w) {
  return piece(w, .2, g => {
    for (const y of [1.3, 1.7]) {
      B(g, w, .025, .2, M.oakLight, 0, y, 0, .004);
      let x = -w / 2 + .06;
      while (x < w / 2 - .1) { const bw = .025 + R() * .025, bh = .16 + R() * .08; B(g, bw, bh, .15, pastel[R() * 5 | 0], x, y + .012 + bh / 2, 0, 0); x += bw + .005; if (R() < .2) x += .15; }
    }
  }, 'duvar rafı');
}

// çocuk odası (iç sınırlar, kapı aralığı ön duvarda z0 tarafında)
function kidRoom(P, x0, x1, z0, z1, da, db, v, lv = 0) {
  const left = v !== 1, bx = left ? x0 + .62 : x1 - .62, sx = left ? x1 - .85 : x0 + .85;
  P.place(kidBed(1.0, 2.0), bx, z1 - 1.12, 0, lv);
  P.place(toyShelf(1.2), sx, z1 - .17, 0, lv);
  P.place(wallShelf(1.0), sx, z1 - .1, 0, lv, false);
  P.place(kidDesk(1.0), left ? x1 - .28 : x0 + .28, (z0 + z1) / 2 - .3, left ? 90 : -90, lv);
  const tx = left ? x0 + .7 : x1 - .7, tz = z0 + 1.5 + (Math.min(da, db) < tx + .6 && Math.max(da, db) > tx - .6 ? .5 : 0);
  P.place(teepee(), tx, tz, 20 * (v - 1), lv);
  P.kidRug((x0 + x1) / 2, (z0 + z1) / 2 + .2, .85, lv);
  P.art(left ? x0 + .01 : x1 - .01, 1.75, z1 - 1.7, .5, .6, left ? -90 : 90, lv);
}
/* --- yerleşim denetimi: eşya-eşya, eşya-duvar, kapı önü çakışmaları (?audit) --- */
function audit(nWall) {
  const out = [], bx = new THREE.Box3();
  const boxes = PLACED.filter(p => p.kind !== 'lambader' && p.kind !== 'duvar rafı').map(p => {
    p.item.updateMatrixWorld(true); bx.setFromObject(p.item);
    return { ...p, x0: bx.min.x, x1: bx.max.x, z0: bx.min.z, z1: bx.max.z, name: `${p.kind}@${p.x.toFixed(2)},${p.z.toFixed(2)}/${p.lv}` };
  });
  const ov = (a, b, m = 0) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > m && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > m;
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j]; if (a.lv !== b.lv) continue;
    if (ov(a, b, .02)) out.push(`ÇAKIŞMA ${a.name} <> ${b.name}`);
  }
  for (const a of boxes) {
    for (let k = 0; k < nWall; k++) {
      const s = COL[k]; if (s.lv !== a.lv) continue;
      const w = { x0: Math.min(s.ax, s.bx) - s.th, x1: Math.max(s.ax, s.bx) + s.th, z0: Math.min(s.az, s.bz) - s.th, z1: Math.max(s.az, s.bz) + s.th };
      if (ov(a, w, .015)) { out.push(`DUVAR ${a.name} [${s.ax},${s.az}-${s.bx},${s.bz}]`); break; }
    }
    for (const d of DOORS) {
      if (d.lv !== a.lv) continue;
      const dep = d.type === 'door' ? .8 : .7, z = d.horiz ? { x0: d.a + .05, x1: d.b - .05, z0: d.c - dep, z1: d.c + dep } : { x0: d.c - dep, x1: d.c + dep, z0: d.a + .05, z1: d.b - .05 };
      if (ov(a, z, .02)) out.push(`KAPI ÖNÜ ${a.name} (${d.type} ${d.c} ${d.a}-${d.b})`);
    }
  }
  return out;
}
/* ------------------------------------------------------------------ kurulum */
const root = new THREE.Group(); scene.add(root);
const LV = [new THREE.Group(), new THREE.Group()]; root.add(LV[0], LV[1]);
const ABOVE = new THREE.Group(); scene.add(ABOVE);
const GHOST = new THREE.Group(); GHOST.visible = false; scene.add(GHOST);   // kuş bakışında üst katların çizgileri            // üst katların balkonları: kuş bakışında gizlenir
const COL = [], PLACED = [], DOORS = [], BOXES = [], LEAVES = [];
const inBox = (lv, x, z, m = 0) => BOXES.some(b => b.lv === lv && x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m);
const _shGeo = new THREE.PlaneGeometry(1, 1);                                                  // çarpışma doğruları {lv, ax, az, bx, bz, th}
const ROOMS = [];
const LIGHTS = [];
const seg = (lv, ax, az, bx, bz, th = .02) => COL.push({ lv, ax, az, bx, bz, th });
function boxCol(lv, x, z, w, d) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  BOXES.push({ lv, x0, x1, z0, z1 });
  seg(lv, x0, z0, x1, z0); seg(lv, x1, z0, x1, z1); seg(lv, x1, z1, x0, z1); seg(lv, x0, z1, x0, z0);
}
function pointLight(lv, x, y, z, I = 18, dist = 11) {
  if (LIGHTS.length >= (mobile ? 8 : 14)) return;
  const l = new THREE.PointLight(0xffd1a0, I, dist, 2); l.position.set(x, levelY[lv] + y, z); root.add(l); LIGHTS.push(l);
}

// duvar parçası: eksene hizalı, a < b
const wallMats = [M.wall, M.wall, M.cap, M.wall, M.wall, M.wall];
function wallBox(lv, horiz, c, a, b, y0, y1, t, mat = wallMats) {
  if (b - a < .005 || y1 - y0 < .005) return;
  const L = b - a, m = new THREE.Mesh(new THREE.BoxGeometry(horiz ? L : t, y1 - y0, horiz ? t : L), mat);
  m.position.set(horiz ? (a + b) / 2 : c, levelY[lv] + (y0 + y1) / 2, horiz ? c : (a + b) / 2);
  m.castShadow = m.receiveShadow = true; LV[lv].add(m);
  if (y0 === 0 && mat === wallMats) {   // süpürgelik
    const k = new THREE.Mesh(new THREE.BoxGeometry(horiz ? L : t + .024, .09, horiz ? t + .024 : L), M.skirt);
    k.position.set(m.position.x, levelY[lv] + .045, m.position.z); k.receiveShadow = true; LV[lv].add(k);
  }
  return m;
}
// kapı: açıklığın içine kasa (kenarlara taşmaz), iki yüze pervaz; pervaz, dik duvara değmeyecek kadar kısaltılır
const DH = 2.2;
function freeAlong(d, edge, dir) {   // açıklık kenarından duvar boyunca dik bir duvara kadar boş mesafe
  let free = .08;
  for (const s of COL) {
    if (s.lv !== d.lv) continue;
    const sh = Math.abs(s.az - s.bz) < 1e-6; if (sh === d.horiz) continue;
    const k = d.horiz ? s.ax : s.az, lo = d.horiz ? Math.min(s.az, s.bz) : Math.min(s.ax, s.bx), hi = d.horiz ? Math.max(s.az, s.bz) : Math.max(s.ax, s.bx);
    if (d.c < lo - d.t || d.c > hi + d.t) continue;
    const gap = (k - edge) * dir - s.th;
    if (gap > -.001 && gap < free) free = Math.max(0, gap - .004);
  }
  return free;
}
function dressDoors() {
  for (const d of DOORS) {
    if (d.type !== 'door') continue;
    const { lv, horiz, c, a, b, t } = d, jt = .03, cw = .07, ct = .016;
    frameBox(lv, horiz, c, a, a + jt, 0, DH, t + .006, M.oakLight);
    frameBox(lv, horiz, c, b - jt, b, 0, DH, t + .006, M.oakLight);
    frameBox(lv, horiz, c, a, b, DH - jt, DH, t + .006, M.oakLight);
    const la = Math.min(cw, freeAlong(d, a, -1)), lb = Math.min(cw, freeAlong(d, b, 1));
    for (const sd of [-1, 1]) {
      const cc = c + sd * (t / 2 + ct / 2);
      if (la > .01) frameBox(lv, horiz, cc, a - la, a + .004, 0, DH + cw, ct, M.paintWhite);
      if (lb > .01) frameBox(lv, horiz, cc, b - .004, b + lb, 0, DH + cw, ct, M.paintWhite);
      frameBox(lv, horiz, cc, a - la, b + lb, DH, DH + cw, ct, M.paintWhite);
    }
  }
}
// açık duran kapı kanadı: menteşe ve açılış yönü, eşyaya/duvara çarpmayacak şekilde seçilir
function doorLeaves(nWall) {
  const bx = new THREE.Box3(), boxes = PLACED.map(p => { p.item.updateMatrixWorld(true); bx.setFromObject(p.item); return { lv: p.lv, x0: bx.min.x, x1: bx.max.x, z0: bx.min.z, z1: bx.max.z }; });
  const hit = (lv, r) => boxes.some(q => q.lv === lv && Math.min(q.x1, r.x1) - Math.max(q.x0, r.x0) > 0 && Math.min(q.z1, r.z1) - Math.max(q.z0, r.z0) > 0)
    || COL.slice(0, nWall).some(s => s.lv === lv && Math.min(Math.max(s.ax, s.bx) + s.th, r.x1) - Math.max(Math.min(s.ax, s.bx) - s.th, r.x0) > .004 && Math.min(Math.max(s.az, s.bz) + s.th, r.z1) - Math.max(Math.min(s.az, s.bz) - s.th, r.z0) > .004);
  const hitWall = (lv, r) => COL.slice(0, nWall).some(s => s.lv === lv && Math.min(Math.max(s.ax, s.bx) + s.th, r.x1) - Math.max(Math.min(s.ax, s.bx) - s.th, r.x0) > .004 && Math.min(Math.max(s.az, s.bz) + s.th, r.z1) - Math.max(Math.min(s.az, s.bz) - s.th, r.z0) > .004);
  for (const d of DOORS) {
    if (d.type !== 'door') continue;
    const { lv, horiz, c, a, b, t } = d, L = b - a - .065, lt = .04;
    let pick = null;
    for (const [hinge, hs] of [[a + .035, 1], [b - .035, -1]]) for (const sd of [1, -1]) {
      const off = c + sd * (t / 2 + .005), f0 = off, f1 = off + sd * L, p0 = hinge + hs * .005, p1 = hinge + hs * (lt + .005);
      const r = horiz ? { x0: Math.min(p0, p1), x1: Math.max(p0, p1), z0: Math.min(f0, f1) + (sd > 0 ? .02 : 0), z1: Math.max(f0, f1) - (sd < 0 ? .02 : 0) }
                      : { z0: Math.min(p0, p1), z1: Math.max(p0, p1), x0: Math.min(f0, f1) + (sd > 0 ? .02 : 0), x1: Math.max(f0, f1) - (sd < 0 ? .02 : 0) };
      // kanadın süpürdüğü kare duvara değmemeli (dar koridoru kapatmasın)
      const sq = horiz ? { x0: a + .05, x1: b - .05, z0: Math.min(f0, f1) + (sd > 0 ? .02 : 0), z1: Math.max(f0, f1) - (sd < 0 ? .02 : 0) }
                       : { z0: a + .05, z1: b - .05, x0: Math.min(f0, f1) + (sd > 0 ? .02 : 0), x1: Math.max(f0, f1) - (sd < 0 ? .02 : 0) };
      // kanat yalnızca dik bir duvara yaslanabiliyorsa açık durur (yürüyüş yolunu kapatmaz)
      const back = m => horiz ? { ...r, x0: r.x0 - (hs > 0 ? m : 0), x1: r.x1 + (hs < 0 ? m : 0) } : { ...r, z0: r.z0 - (hs > 0 ? m : 0), z1: r.z1 + (hs < 0 ? m : 0) };
      const backOk = hitWall(lv, back(.16));
      if (!pick && !hit(lv, r) && !hitWall(lv, sq) && backOk) pick = { r, hinge, hs, sd, off };
    }
    if (!pick) continue;
    const { hinge, hs, sd, off } = pick, g = new THREE.Group();
    LEAVES.push({ lv, horiz, c, a, b, t, hinge, hs, sd, off, L });
    // kanat: kapı gövdesi + iki yüzde ince çıta paneller + kol
    B(g, lt, DH - .035, L, M.paintWhite, 0, (DH - .035) / 2, L / 2, .004);
    for (const fx of [-1, 1]) {
      B(g, .006, 1.0, L - .22, M.paintWhite, fx * (lt / 2 + .003), 1.42, L / 2, .002);
      B(g, .006, .72, L - .22, M.paintWhite, fx * (lt / 2 + .003), .52, L / 2, .002);
      const hx = fx * (lt / 2 + .03);
      B(g, .014, .014, .13, M.brass, hx, 1.02, L - .14, .005);
      cyl(g, .025, .025, .012, M.brass, fx * (lt / 2 + .008), 1.02, L - .08, 16).rotation.z = Math.PI / 2;
    }
    for (const y of [.25, 1.9]) B(g, lt + .01, .1, .02, M.brass, 0, y, .005, .003);
    // yerel +z kanat boyunca (menteşeden uca), duvara dik açılır
    const hx = horiz ? hinge + hs * (lt / 2 + .005) : off, hz = horiz ? off : hinge + hs * (lt / 2 + .005);
    g.position.set(hx, levelY[lv], hz);
    g.rotation.y = horiz ? (sd > 0 ? 0 : Math.PI) : (sd > 0 ? Math.PI / 2 : -Math.PI / 2);
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    LV[lv].add(g);
  }
}
function frameBox(lv, horiz, c, a, b, y0, y1, t, mat) { const m = wallBox(lv, horiz, c, a, b, y0, y1, t, mat); if (m) m.castShadow = false; return m; }
function glassPane(lv, horiz, c, a, b, y0, y1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, y1 - y0), M.glass);
  m.position.set(horiz ? (a + b) / 2 : c, levelY[lv] + (y0 + y1) / 2, horiz ? c : (a + b) / 2);
  if (!horiz) m.rotation.y = Math.PI / 2;
  m.renderOrder = 2; LV[lv].add(m);
  // ince siyah çerçeve ve dikmeler
  const n = Math.max(1, Math.round((b - a) / 1.5));
  for (let i = 0; i <= n; i++) { const p = a + (b - a) * i / n; frameBox(lv, horiz, c, p - .025, p + .025, y0, y1, .07, M.metal); }
  frameBox(lv, horiz, c, a, b, y0, y0 + .05, .08, M.metal);
  frameBox(lv, horiz, c, a, b, y1 - .06, y1, .08, M.metal);
}
function buildWall(lv, ax, az, bx, bz, ops, t, hgt, facadeSlides) {
  const horiz = Math.abs(az - bz) < 1e-6, c = horiz ? az : ax;
  const a0 = horiz ? Math.min(ax, bx) : Math.min(az, bz), b0 = horiz ? Math.max(ax, bx) : Math.max(az, bz);
  let list = ops.map(o => ({ a: o[0], b: o[1], type: o[2] }));
  if (facadeSlides) {     // cephe: her yer cam, sürgülü açıklıklar dışında
    list = []; let p = a0;
    for (const [sa, sb] of facadeSlides) { if (sa > p) list.push({ a: p, b: sa, type: 'glass' }); list.push({ a: sa, b: sb, type: 'slide' }); p = sb; }
    if (p < b0) list.push({ a: p, b: b0, type: 'glass' });
  }
  list.sort((u, v) => u.a - v.a);
  const ext = t > .2, colH = (u, v) => horiz ? seg(lv, u, c, v, c, t / 2) : seg(lv, c, u, c, v, t / 2);
  let p = a0 - (ext ? t / 2 : 0);
  const end = b0 + (ext ? t / 2 : 0);
  for (const o of list) {
    if (o.a > p) { wallBox(lv, horiz, c, p, o.a, 0, hgt, t); colH(p, o.a); }
    if (o.type !== 'rail' && o.type !== 'glass' && o.type !== 'window') DOORS.push({ lv, horiz, c, a: o.a, b: o.b, type: o.type, t });
    if (o.type === 'door') {
      wallBox(lv, horiz, c, o.a, o.b, 2.2, hgt, t);
    } else if (o.type === 'pass') {
      wallBox(lv, horiz, c, o.a, o.b, 2.6, hgt, t);
    } else if (o.type === 'entry') {
      wallBox(lv, horiz, c, o.a, o.b, 2.4, hgt, t);
      frameBox(lv, horiz, c, o.a, o.b, 0, 2.4, .08, M.walnutDark);
      const hx = horiz ? o.b - .15 : c - .06, hz = horiz ? c - .06 : o.b - .15;
      const h = new THREE.Mesh(rbox(.03, .5, .03), M.brass); h.position.set(hx, levelY[lv] + 1.1, hz); LV[lv].add(h);
      const h2 = h.clone(); h2.position.set(horiz ? hx : c + .06, levelY[lv] + 1.1, horiz ? c + .06 : hz); LV[lv].add(h2);
      colH(o.a, o.b);
    } else if (o.type === 'glass') {
      glassPane(lv, horiz, c, o.a, o.b, 0, hgt); colH(o.a, o.b);
    } else if (o.type === 'window') {
      wallBox(lv, horiz, c, o.a, o.b, 0, .9, t); wallBox(lv, horiz, c, o.a, o.b, 2.6, hgt, t);
      glassPane(lv, horiz, c, o.a, o.b, .9, 2.6); colH(o.a, o.b);
    } else if (o.type === 'slide') {
      const top = Math.min(hgt, 2.8);
      if (hgt > top) glassPane(lv, horiz, c, o.a, o.b, top, hgt);
      frameBox(lv, horiz, c, o.a, o.b, top - .06, top, .1, M.metal);
      // açık duran sürgülü kanat (komşu camın arkasına kaymış)
      const w = Math.min(1.4, (o.b - o.a) / 2);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, top - .1), M.glass);
      m.position.set(horiz ? o.a + w / 2 : c + .06, levelY[lv] + top / 2, horiz ? c + .06 : o.a + w / 2); if (!horiz) m.rotation.y = Math.PI / 2; m.renderOrder = 2; LV[lv].add(m);
      frameBox(lv, horiz, c, o.a, o.b, 0, .015, .1, M.metal);
    } else if (o.type === 'rail') {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(o.b - o.a, 1.05), M.glassRail);
      m.position.set(horiz ? (o.a + o.b) / 2 : c, levelY[lv] + .55, horiz ? c : (o.a + o.b) / 2); if (!horiz) m.rotation.y = Math.PI / 2; m.renderOrder = 2; LV[lv].add(m);
      frameBox(lv, horiz, c, o.a, o.b, 1.05, 1.1, .06, M.brass);
      colH(o.a, o.b);
    }
    p = Math.max(p, o.b);
  }
  if (end > p) { wallBox(lv, horiz, c, p, end, 0, hgt, t); colH(p, end); }
}

const P = {
  place(item, x, z, r = 0, lv = 0, collide = true) {
    item.position.set(x, levelY[lv], z); item.rotation.y = r * DEG; LV[lv].add(item);
    PLACED.push({ item, lv, x, z, r, kind: item.userData.kind || '?' });
    if (item.userData.fp && item.userData.kind !== 'duvar rafı' && item.userData.kind !== 'lambader') {   // temas gölgesi
      const [w, d] = item.userData.fp, sh = new THREE.Mesh(_shGeo, M.shadow);
      sh.scale.set(w * 1.15, d * 1.15, 1); sh.rotation.set(-Math.PI / 2, 0, r * DEG); sh.position.set(x, levelY[lv] + .006, z); sh.renderOrder = 1; LV[lv].add(sh);
    }
    if (collide && item.userData.fp) {
      const [w, d] = item.userData.fp, q = ((Math.round(r / 90) % 2) + 2) % 2;
      if (Math.abs(r % 90) < 1) boxCol(lv, x, z, q ? d : w, q ? w : d);
      else { const s = Math.max(w, d) * .75; boxCol(lv, x, z, s, s); }
    }
    return item;
  },
  kidRug(x, z, r, lv = 0) { const m = add(LV[lv], new THREE.CylinderGeometry(r, r, .012, 48), std({ map: T.kidRug, roughness: 1 }), x, levelY[lv] + .008, z, false); m.receiveShadow = true; },
  rug(x, z, w, d, lv = 0) { const m = add(LV[lv], new THREE.BoxGeometry(w, .012, d), std({ map: T.rug, roughness: 1 }), x, levelY[lv] + .007, z, false); m.receiveShadow = true; },
  art(x, y, z, w, h, r, lv = 0) {
    // (x, y, z): tablonun merkezi, duvarın hemen önünde; r: yüzün baktığı yön (0 = -z)
    const g = new THREE.Group();
    B(g, w + .08, h + .08, .04, M.walnut, 0, 0, 0, .005);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: arts[(R() * arts.length) | 0], roughness: .8 })); c.position.z = -.021; c.rotation.y = Math.PI; g.add(c);
    g.position.set(x, levelY[lv] + y, z); g.rotation.y = r * DEG; LV[lv].add(g);
  },
  pendants(pts, y, big, lv = 0) {
    for (const [x, z] of pts) {
      cyl(LV[lv], .005, .005, H - y, M.black, x, levelY[lv] + (y + H) / 2, z, 4);
      const s = add(LV[lv], new THREE.ConeGeometry(big ? .24 : .16, big ? .26 : .22, 28, 1, true), M.brass, x, levelY[lv] + y, z, false);
      add(LV[lv], new THREE.SphereGeometry(.06, 12, 8), M.bulb, x, levelY[lv] + y - .1, z, false);
      s.material = M.brass;
    }
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    pointLight(lv, cx, y - .3, cz, 9, 7);
  },
  chandelier(x, z, y, top) {
    cyl(LV[0], .006, .006, top - y, M.brass, x, (top + y) / 2, z, 4);
    add(LV[0], new THREE.TorusGeometry(.7, .02, 8, 48), M.brass, x, y, z).rotation.x = Math.PI / 2;
    add(LV[0], new THREE.TorusGeometry(.45, .016, 8, 40), M.brass, x, y + .3, z).rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(LV[0], new THREE.SphereGeometry(.045, 10, 8), M.bulb, x + Math.cos(a) * .7, y - .03, z + Math.sin(a) * .7, false); }
    pointLight(0, x, y - .2, z, 30, 12);
  },
  curtains(lv, x0, x1, h = H) {
    for (const x of [x0, x1]) {
      const geo = new THREE.PlaneGeometry(.55, h - .05, 18, 1), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 34) * .035);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, std({ color: 0xf6f2ea, roughness: 1, transparent: true, opacity: .78, side: THREE.DoubleSide }));
      m.position.set(x, levelY[lv] + h / 2, .22); m.castShadow = true; LV[lv].add(m);
    }
  },
  wallPanel(lv, ax, az, bx, bz, h) {
    const horiz = Math.abs(az - bz) < 1e-6;
    const m = add(LV[lv], new THREE.BoxGeometry(horiz ? bx - ax : .02, h, horiz ? .02 : bz - az), M.marble, (ax + bx) / 2, levelY[lv] + h / 2, (az + bz) / 2, false);
  },
  pergola(x0, z0, x1, z1) {
    const hh = 2.7;
    for (const x of [x0, x1]) for (const z of [z0, z1]) { B(LV[0], .14, hh, .14, M.oak, x, hh / 2, z, .01); boxCol(0, x, z, .14, .14); }
    for (const z of [z0, z1]) B(LV[0], x1 - x0 + .2, .18, .1, M.oak, (x0 + x1) / 2, hh, z, .01);
    for (let x = x0; x <= x1; x += .32) B(LV[0], .05, .12, z1 - z0, M.oak, x, hh + .12, (z0 + z1) / 2, 0);
  },
};

function build() {
  const { W, D } = PLAN;
  // zemin ve tavan
  for (const [n, lv, x0, z0, x1, z1, fl, noCeil] of PLAN.rooms) {
    const w = x1 - x0, d = z1 - z0, y = levelY[lv];
    const t = floorMat[fl] || T.parquet, size = fl === 'trav' ? 1.2 : fl === 'mermer' ? 1.6 : 2.4;
    const mat = std({ map: rep(t, w / size, d / size), roughness: fl === 'parke' ? .55 : fl === 'mermer' ? .15 : .45 });
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); fm.rotation.x = -Math.PI / 2; fm.position.set((x0 + x1) / 2, y + .002, (z0 + z1) / 2); fm.receiveShadow = true; LV[lv].add(fm);
    if (lv === 1) { const s = new THREE.Mesh(new THREE.BoxGeometry(w, .28, d), M.slab); s.position.set((x0 + x1) / 2, y - .14, (z0 + z1) / 2); s.receiveShadow = s.castShadow = true; LV[1].add(s); }
    const isVoid = (PLAN.voids || []).some(v => v[0] === 1 && x0 >= v[1] - 1e-6 && x1 <= v[3] + 1e-6 && z0 >= v[2] - 1e-6 && z1 <= v[4] + 1e-6);
    let ch = H;
    if (PLAN.duplex && lv === 0 && n === 'Salon') ch = H;   // salonun yarısı çift yükseklik; aşağıda ayrıca kurulur
    const ceilAt = (cx0, cz0, cx1, cz1, yy) => {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(cx1 - cx0, cz1 - cz0), M.ceil); c.rotation.x = Math.PI / 2; c.position.set((cx0 + cx1) / 2, yy, (cz0 + cz1) / 2); LV[lv].add(c);
      // gömme spotlar
      for (let sx = cx0 + .8; sx < cx1 - .4; sx += 1.6) for (let sz = cz0 + .8; sz < cz1 - .4; sz += 1.6) { const s = new THREE.Mesh(new THREE.CircleGeometry(.045, 12), M.bulb); s.rotation.x = Math.PI / 2; s.position.set(sx, yy - .003, sz); LV[lv].add(s); }
    };
    if (PLAN.duplex && lv === 0 && n === 'Salon') { ceilAt(0, 0, 7.2, 6, LH + H); ceilAt(7.2, 0, 8.4, 6, y + H); }
    else if (!noCeil) ceilAt(x0, z0, x1, z1, y + ch);
    if (n) { ROOMS.push({ n, lv, x0, z0, x1, z1 }); if (w * d > 5) pointLight(lv, (x0 + x1) / 2, H - .45, (z0 + z1) / 2, w * d > 20 ? 22 : 14, 10); }
  }
  // döşeme altı ve çatı
  const under = new THREE.Mesh(new THREE.BoxGeometry(W + .5, .35, D + .5), M.slab); under.position.set(W / 2, -.18, D / 2); under.receiveShadow = true; LV[0].add(under);
  const topY = levelY[PLAN.duplex ? 1 : 0] + H;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W + .5, .35, D + .5), M.slab); roof.position.set(W / 2, topY + .18, D / 2); roof.castShadow = true; ABOVE.add(roof);
  // duvarlar
  for (const [lv, ax, az, bx, bz, ops] of PLAN.walls) buildWall(lv, ax, az, bx, bz, ops, .14, H);
  for (const e of PLAN.ext) {
    const [lv, ax, az, bx, bz] = e;
    if (e[5] === 'facade') buildWall(lv, ax, az, bx, bz, [], .25, e[7] || H, e[6]);
    else buildWall(lv, ax, az, bx, bz, e[5], .25, e[6] || H);
  }
  // merdiven
  if (PLAN.stairs) {
    const s = PLAN.stairs, n = 16, run = (s.zBot - s.zTop) / n, rise = LH / n;
    for (let i = 0; i < n; i++) {
      const z = s.zBot - run * (i + .5), y = rise * (i + 1);
      B(LV[0], s.x1 - s.x0 - .04, .05, run + .02, M.oak, (s.x0 + s.x1) / 2, y - .025, z, .005);
      B(LV[0], .015, .012, run, M.glow, s.x0 + .05, y - .06, z, 0, false);
    }
    // eğik alt kiriş ve cam korkuluk
    const L = Math.hypot(s.zBot - s.zTop, LH), ang = Math.atan2(LH, s.zBot - s.zTop);
    for (const x of [s.x0 + .02, s.x1 - .02]) {
      const k = add(LV[0], new THREE.BoxGeometry(.04, .3, L), M.walnut, x, LH / 2 - .1, (s.zTop + s.zBot) / 2); k.rotation.x = ang;
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.0), M.glassRail); gr.position.set(x, LH / 2 + .5, (s.zTop + s.zBot) / 2); gr.rotation.set(0, Math.PI / 2, 0); gr.rotateX(0); gr.rotation.z = 0;
      gr.rotation.order = 'YXZ'; gr.rotation.x = 0; gr.rotation.y = Math.PI / 2; gr.rotation.z = ang; gr.renderOrder = 2; LV[0].add(gr);
      const hr = add(LV[0], new THREE.BoxGeometry(.04, .04, L), M.brass, x, LH / 2 + 1.02, (s.zTop + s.zBot) / 2, false); hr.rotation.x = ang;
    }
    for (const [lv, ax, az, bx, bz] of PLAN.stairWalls) seg(lv, ax, az, bx, bz, .03);
  }
  // balkonlar
  for (const [lv, x0, x1, dep, kind] of PLAN.balcony) {
    const y = levelY[lv], w = x1 - x0;
    const fl = new THREE.Mesh(new THREE.BoxGeometry(w, .3, dep), std({ map: rep(T.deck, w / 2.4, dep / 2.4), roughness: .8 })); fl.position.set((x0 + x1) / 2, y - .15, -dep / 2); fl.receiveShadow = fl.castShadow = true; LV[lv].add(fl);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(w + .1, .34, .12), M.slab); edge.position.set((x0 + x1) / 2, y - .17, -dep - .06); LV[lv].add(edge);
    for (const [ax, az, bx, bz] of [[x0, -dep, x1, -dep], [x0, -dep, x0, 0], [x1, -dep, x1, 0]]) {
      const horiz = az === bz, a = horiz ? ax : az, b = horiz ? bx : bz, c = horiz ? az : ax;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, 1.05), M.glassRail); m.position.set(horiz ? (a + b) / 2 : c, y + .55, horiz ? c : (a + b) / 2); if (!horiz) m.rotation.y = Math.PI / 2; m.renderOrder = 2; LV[lv].add(m);
      frameBox(lv, horiz, c, a, b, 1.05, 1.1, .06, M.brass);
      frameBox(lv, horiz, c, a, b, 0, .09, .08, M.metal);
      const n = Math.max(1, Math.round((b - a) / 1.5));
      for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; frameBox(lv, horiz, c, t - .02, t + .02, .09, 1.05, .05, M.metal); }
      seg(lv, ax, az, bx, bz, .04);
    }
    ROOMS.push({ n: kind === 'terrace' ? 'Teras' : 'Balkon', lv, x0, z0: -dep, x1, z1: 0, balcony: true });
  }
  if (!PLAN.top) {   // üstteki dairenin balkonu: buradan bakınca tavan
    const bx0 = Math.min(...PLAN.balcony.map(b => b[1])), bx1 = Math.max(...PLAN.balcony.map(b => b[2])), dep = Math.max(...PLAN.balcony.map(b => b[3]));
    const ov = new THREE.Mesh(new THREE.BoxGeometry(bx1 - bx0 + .2, .3, dep + .1), M.slab);
    ov.position.set((bx0 + bx1) / 2, (PLAN.duplex ? 2 * LH : LH) - .15, -dep / 2); ov.castShadow = true; ABOVE.add(ov);
  }
  // havuz
  if (PLAN.pool) {
    const [x0, z0, x1, z1] = PLAN.pool, w = x1 - x0, d = z1 - z0;
    const tile = new THREE.Mesh(new THREE.BoxGeometry(w, .02, d), M.poolTile); tile.position.set((x0 + x1) / 2, .01, (z0 + z1) / 2); LV[0].add(tile);
    const cut = new THREE.Mesh(new THREE.BoxGeometry(w, .02, d), M.water); cut.position.set((x0 + x1) / 2, .035, (z0 + z1) / 2); cut.renderOrder = 1; LV[0].add(cut);
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) {
      const horiz = az === bz, a = Math.min(horiz ? ax : az, horiz ? bx : bz), b = Math.max(horiz ? ax : az, horiz ? bx : bz), c = horiz ? az : ax;
      wallBox(0, horiz, c, a - .15, b + .15, 0, .08, .3, M.trav);
      seg(0, ax, az, bx, bz, .1);
    }
    
  }
  dressDoors();
  const nWall = COL.length;
  if (Q.has('export')) {   // Blender'a aktarım: yerleşim çağrılarını kaydet
    const log = [], orig = {};
    for (const k of Object.keys(P)) { orig[k] = P[k]; P[k] = function (...a) { log.push({ fn: k, args: a.map(v => v && v.isObject3D ? { kind: v.userData.kind, fp: v.userData.fp } : v) }); return orig[k].apply(P, a); }; }
    window.__export = { log };
    PLAN.furnish(P);
    for (const k of Object.keys(orig)) P[k] = orig[k];
  } else
  PLAN.furnish(P);
  doorLeaves(nWall);
  if (window.__export) Object.assign(window.__export, { doors: DOORS, leaves: LEAVES, plan: JSON.parse(JSON.stringify(PLAN, (k, v) => typeof v === 'function' ? undefined : v)), H, LH, KAT, W: PLAN.W, D: PLAN.D, levelY });
  if (Q.has('audit')) window.__audit = audit(nWall);
  for (const l of LIGHTS) l.userData.base = l.intensity;
}
build();

/* ------------------------------------------------------------------ çevre: kule, deniz, dağlar */
const floorH = LH;
const seaY = -(KAT * floorH + 8);
const coastZ = x => 14 + 16 * Math.sin(x / 120 + 1) + 8 * Math.sin(x / 43) + Math.pow(Math.max(0, Math.abs(x - 10) - 260), 1.2) * .12;
const landY = (x, z) => { const d = Math.max(0, z - coastZ(x)); return seaY + .4 + Math.min(d, 600) * .025 + (d > 120 ? (d - 120) * .06 * (.6 + .4 * Math.sin(x * .004 + 1) * Math.sin(z * .003)) : 0); };
{
  const W = PLAN.W, D = PLAN.D;
  // alt katların balkonları ve camları: kulenin parçası olduğunu hissettirir
  const nBelow = Math.min(KAT - 1, 14), nAbove = PLAN.top ? 0 : Math.max(0, 27 - KAT - (PLAN.duplex ? 1 : 0));
  const darkGlass = std({ color: 0x2c3140, roughness: .08, metalness: .6 });
  const warmWin = std({ color: 0x2e2a33, emissive: 0xffb36a, emissiveIntensity: .06, roughness: .1, metalness: .5 });
  const GH = [];
  for (let k = -nBelow; k <= nAbove + (PLAN.duplex ? 1 : 0); k++) {
    if (k === 0 || (PLAN.duplex && k === 1)) continue;
    if (k === 1 + (PLAN.duplex ? 1 : 0)) GH.push(k * floorH);
    const y = k * floorH, grp = k > 0 ? ABOVE : scene;
    const sl = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, .3, 2.6), M.slab); sl.position.set(W / 2, y - .15, -1.3); grp.add(sl);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(W, floorH - .3, .1), (k * 7 + KAT) % 3 ? darkGlass : warmWin); gl.position.set(W / 2, y + (floorH - .3) / 2, 0); grp.add(gl);
    const rl = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.2, 1.05), M.glassRail); rl.position.set(W / 2, y + .55, -2.6); grp.add(rl);
    const sideW = new THREE.Mesh(new THREE.BoxGeometry(.4, floorH, D), M.slab); sideW.position.set(-.2, y + floorH / 2 - .3, D / 2); grp.add(sideW);
    const sideE = sideW.clone(); sideE.position.x = W + .2; grp.add(sideE);
    const backW = new THREE.Mesh(new THREE.BoxGeometry(W + .8, floorH, .4), M.slab); backW.position.set(W / 2, y + floorH / 2 - .3, D + .2); grp.add(backW);
  }
  // kuş bakışında üstteki katların hayaleti: dairenin kulenin ortasında olduğunu gösterir
  if (GH.length) {
    const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(W + .8, .3, D + 3.4)), pos = [];
    for (const y of GH) { const p = e.attributes.position; for (let i = 0; i < p.count; i++) pos.push(p.getX(i) + W / 2, p.getY(i) + y - .15, p.getZ(i) + D / 2 - 1.3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    GHOST.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .22, depthWrite: false })));
    const tag = document.createElement('div'); tag.className = 'lab'; tag.innerHTML = `<span>↑ üstte ${27 - KAT - (PLAN.duplex ? 1 : 0)} kat daha</span>`;
    $('#labels').appendChild(tag);
    GHOST.userData.tag = tag; GHOST.userData.at = new THREE.Vector3(W / 2, GH[GH.length - 1] + .4, D / 2);
  }
  // kule gövdesi (aşağıya doğru)
  const bottom = -nBelow * floorH - .3, hc = bottom - seaY;
  const core = new THREE.Mesh(new THREE.BoxGeometry(W + .8, hc, D + .8), std({ color: 0x9a8f86, roughness: .9 }));
  core.position.set(W / 2, seaY + hc / 2, D / 2 + .4); scene.add(core);
}
// deniz
const seaMat = new THREE.ShaderMaterial({
  fog: false,
  uniforms: { time: { value: 0 }, sun: { value: SUN }, hor: { value: SKY.hor }, mid: { value: SKY.mid }, sunC: { value: SKY.sun }, camPos: { value: new THREE.Vector3() } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform float time; uniform vec3 sun,hor,mid,sunC,camPos; varying vec3 vW;
    float fine;
    float h(vec2 p){ return sin(p.x*.06+time*.9)*.5 + sin(p.y*.09-time*1.1)*.4 + (sin((p.x+p.y)*.21+time*1.7)*.18 + sin((p.x*1.7-p.y)*.52-time*2.3)*.08) * fine; }
    void main(){
      vec2 p = vW.xz; float e = .6;
      float dd = length(vW.xz - camPos.xz); fine = 1. - smoothstep(60., 420., dd);
      float far = smoothstep(300., 2500., dd);
      vec3 n = normalize(vec3(h(p-vec2(e,0.))-h(p+vec2(e,0.)), 2.2 + far * 14., h(p-vec2(0.,e))-h(p+vec2(0.,e))));
      vec3 v = normalize(vW - camPos); vec3 r = reflect(v, n);
      float fres = pow(1. - max(dot(-v, n), 0.), 4.);
      vec3 skyc = mix(hor, mid, smoothstep(0., .3, r.y));
      vec3 deep = vec3(.09,.11,.2);
      vec3 c = mix(deep, skyc, .25 + .65*fres);
      float s = max(dot(r, sun), 0.);
      c += sunC * (pow(s, 280.) * 3.5 + pow(s, 30.) * .25);
      float dist = length(vW.xz - camPos.xz);
      c = mix(c, hor * .92, smoothstep(1500., 9000., dist));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});
const sea = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000, 1, 1), seaMat);
sea.rotation.x = -Math.PI / 2; sea.position.set(0, seaY, 0); scene.add(sea);
// sahil, kara ve dağlar
{
  // kıvrımlı kıyı, yavaşça yükselen yamaçlar, renk geçişli arazi
  {
    const cols = 160, rows = 70, pos = [], col = [], idx = [], cA = new THREE.Color(0x8a8a5c), cB = new THREE.Color(0x5d6b43), cC = new THREE.Color(0x7d7058), cS = new THREE.Color(0xd9c6a4), tmp = new THREE.Color();
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const x = -3200 + 6400 * i / cols, t = j / rows, d = j === 0 ? -6 : 3200 * t * t + 4;
      const z = coastZ(x) + d;
      pos.push(x, landY(x, z), z);
      if (d < 14) tmp.copy(cS); else { const n = .5 + .5 * Math.sin(x * .013 + z * .009) * Math.sin(z * .021 - x * .004); tmp.copy(cB).lerp(cA, n * .6).lerp(cC, Math.min(1, d / 2200) * .7); }
      col.push(tmp.r, tmp.g, tmp.b);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const land = new THREE.Mesh(g, std({ vertexColors: true, roughness: 1 })); land.receiveShadow = false; scene.add(land);
  }
  const palmM = std({ color: 0x2f3a28, roughness: 1 }), trunkM = std({ color: 0x5a4636, roughness: 1 });
  for (let i = 0; i < 70; i++) {
    const x = -900 + R() * 1800, z = coastZ(x) + 16 + R() * 90, hh = 7 + R() * 6, gy = landY(x, z);
    if (x > -20 && x < PLAN.W + 20 && z < 70) continue;
    add(scene, new THREE.CylinderGeometry(.18, .3, hh, 5), trunkM, x, gy + hh / 2, z, false);
    for (let f = 0; f < 7; f++) { const fr = add(scene, new THREE.BoxGeometry(3.2, .08, .5), palmM, x, gy + hh - .3, z, false); fr.rotation.set(0, f / 7 * 6.28 + R(), -.35); fr.translateX(1.4); }
  }
  const ridge = (dist, amp, col, seed2) => {
    const n = 220, pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * .55 + Math.PI * .9 * (i / n), sx = Math.sin(a) * dist, sz = Math.cos(a) * dist;
      const hh = amp * (.35 + .45 * Math.sin(i * .09 + seed2) * Math.sin(i * .031 + seed2 * 2) + .2 * Math.sin(i * .27 + seed2 * 3));
      pos.push(sx, seaY - 5, sz, sx, seaY + Math.max(8, hh), sz);
      if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, fog: true })); scene.add(m);
  };
  ridge(5200, 520, 0x8a6f92, 1.3);
  // kara tarafı: arkada tepeler ve beyaz Bodrum evleri
  {
    const n = 160, pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI * .42 + Math.PI * .84 * (i / n), sx = Math.sin(a) * 1700, sz = Math.cos(a) * 1300 + 700;
      const hh = (120 + 90 * Math.sin(i * .11 + 2) * Math.sin(i * .043 + 1) + 40 * Math.sin(i * .31)) * Math.pow(Math.sin(Math.PI * i / n), .7);
      pos.push(sx, seaY, sz, sx, seaY + hh, sz);
      if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x5e5a4c, side: THREE.DoubleSide, fog: true })));
    const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({ color: 0xe9e1d6, roughness: .9 }), 700);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i < 700; i++) {
      const x = (R() - .5) * 2400, z = coastZ(x) + 140 + Math.pow(R(), .7) * 1200;
      ps.set(x, landY(x, z) + 1.2, z); sc.set(5 + R() * 5, 3.5 + R() * 2.5, 5 + R() * 5); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 3);
      m4.compose(ps, q, sc); houses.setMatrixAt(k++, m4);
    }
    houses.count = k; scene.add(houses);
  }
  ridge(3800, 330, 0x6e5878, 4.1);
  buildSurroundings();
}

/* ------------------------------------------------------------------ çevre: komşu kuleler, site bahçesi, marina, sahil yolu, tekneler */
function buildSurroundings() {
  const W = PLAN.W, D = PLAN.D, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const inst = (geo, mat, list) => {   // list: [x,y,z, sx,sy,sz, yaw]
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((v, i) => { q.setFromAxisAngle(UP, v[6] || 0); m.setMatrixAt(i, m4.compose(ps.set(v[0], v[1], v[2]), q, sc.set(v[3], v[4], v[5]))); });
    m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; scene.add(m); return m;
  };
  const box = new THREE.BoxGeometry(1, 1, 1), cylG = new THREE.CylinderGeometry(.5, .5, 1, 18), boxUp = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  // --- komşu konut kuleleri: kat kat döşeme bantları, balkon camı, akşam ışığı yanan pencereler
  const slabs = [], glassL = [], lit = [], rails = [], cores = [], crowns = [];
  const towers = [[-75, 70, 22, 18, 30], [-150, 55, 26, 20, 24], [-235, 85, 20, 20, 34], [-330, 60, 30, 18, 18], [-440, 95, 24, 22, 28], [-560, 70, 28, 20, 14],
    [W + 70, 75, 22, 20, 26], [W + 150, 50, 24, 18, 32], [W + 245, 90, 28, 22, 20], [W + 350, 60, 22, 18, 36], [W + 470, 85, 26, 20, 22], [W + 600, 65, 30, 22, 16],
    [-120, 260, 30, 26, 12], [60, 300, 34, 26, 10], [W + 200, 280, 30, 24, 14], [-300, 320, 36, 28, 9], [W + 420, 330, 30, 26, 11]];
  for (const [x, dz, w, d, nf] of towers) {
    const z = coastZ(x) + dz, y0 = landY(x, z), fh = 3.3, yaw = (R() - .5) * .25;
    for (let f = 0; f < nf; f++) {
      const y = y0 + 4 + f * fh;
      slabs.push([x, y, z, w + 2.4, .28, d + 2.4, yaw]);
      (R() < .16 ? lit : glassL).push([x, y + fh / 2, z, w - .4, fh - .3, d - .4, yaw]);
      rails.push([x, y + .55, z, w + 2.3, 1.0, d + 2.3, yaw]);
    }
    cores.push([x, y0 + 2, z, w + 1, 4, d + 1, yaw]);
    crowns.push([x, y0 + 4 + nf * fh + 1.2, z, w * .6, 2.4, d * .6, yaw]);
  }
  inst(box, std({ color: 0xeae4da, roughness: .85 }), slabs);
  inst(box, std({ color: 0x343b4c, roughness: .08, metalness: .7 }), glassL);
  inst(box, std({ color: 0x3b3236, emissive: 0xffc48a, emissiveIntensity: .45, roughness: .2 }), lit);
  inst(box, std({ color: 0xbfd9de, roughness: .05, transparent: true, opacity: .22, depthWrite: false }), rails);
  inst(box, std({ color: 0xcfc6ba, roughness: .9 }), cores);
  inst(box, std({ color: 0xd8d0c4, roughness: .8 }), crowns);
  // --- kulenin site bahçesi: kıyıya uzanan teras, havuz, çim, şezlonglar, palmiyeler, aydınlatma
  const gx0 = -28, gx1 = W + 28, gz0 = -26, gz1 = coastZ(W / 2) + 6, gy = seaY + 1.4;
  B(scene, gx1 - gx0, 1.4, gz1 - gz0, std({ color: 0xd9cdb9, roughness: .9 }), (gx0 + gx1) / 2, seaY + .7, (gz0 + gz1) / 2, .3, false);
  B(scene, gx1 - gx0 + .6, .3, .6, std({ color: 0xbfb19b, roughness: .9 }), (gx0 + gx1) / 2, gy + .15, gz0, .05, false);
  const lawn = std({ color: 0x6f8f4e, roughness: 1 });
  B(scene, 22, .06, 14, lawn, gx0 + 13, gy + .03, gz0 + 12, .02, false);
  B(scene, 20, .06, 14, lawn, gx1 - 12, gy + .03, gz0 + 12, .02, false);
  const pool = std({ color: 0x3fb7c9, roughness: .05, metalness: .2, emissive: 0x0c3b44, emissiveIntensity: .5 });
  B(scene, 30, .3, 9, std({ color: 0xf1ebe1, roughness: .7 }), W / 2, gy + .02, gz0 + 7.5, .05, false);
  B(scene, 28.6, .32, 7.6, pool, W / 2, gy + .03, gz0 + 7.5, .02, false);
  const lounge = [];
  for (let i = 0; i < 12; i++) lounge.push([W / 2 - 15 + i * 2.7, gy + .2, gz0 + 1.8, .7, .35, 1.9, 0]);
  for (let i = 0; i < 8; i++) lounge.push([W / 2 - 12 + i * 3.4, gy + .2, gz0 + 13.2, .7, .35, 1.9, 0]);
  inst(box, std({ color: 0xf6f2ea, roughness: .7 }), lounge);
  const umb = [];
  for (let i = 0; i < 6; i++) umb.push([W / 2 - 13.5 + i * 5.4, gy + 2.3, gz0 + 1.8, 2.6, .12, 2.6, 0]);
  inst(cylG, std({ color: 0xe8dcc4, roughness: .9 }), umb);
  inst(cylG, M.metal, umb.map(u => [u[0], gy + 1.15, u[2], .06, 2.3, .06, 0]));
  // site palmiyeleri ve bahçe lambaları
  const palmM = std({ color: 0x3d5230, roughness: .9 }), trunkM = std({ color: 0x6b5543, roughness: 1 });
  const palmSpots = [];
  for (let i = 0; i < 10; i++) palmSpots.push([gx0 + 2 + i * (gx1 - gx0 - 4) / 9, gz0 + .9]);
  for (const [x, z] of [[gx0 + 4, gz0 + 22], [gx0 + 10, gz0 + 25], [gx1 - 4, gz0 + 22], [gx1 - 9, gz0 + 25]]) palmSpots.push([x, z]);
  for (const [x, z] of palmSpots) {
    const hh = 7 + R() * 3;
    add(scene, new THREE.CylinderGeometry(.16, .28, hh, 6), trunkM, x, gy + hh / 2, z, false);
    for (let f = 0; f < 8; f++) { const fr = add(scene, new THREE.BoxGeometry(2.8, .06, .45), palmM, x, gy + hh - .2, z, false); fr.rotation.set(0, f / 8 * 6.28 + R() * .4, -.4); fr.translateX(1.25); }
  }
  const lampP = [], lampH = [];
  for (let x = gx0 + 3; x < gx1; x += 6) { lampP.push([x, gy + .45, gz0 + 4.6, .08, .9, .08, 0]); lampH.push([x, gy + .95, gz0 + 4.6, .22, .14, .22, 0]); }
  inst(box, M.metal, lampP); inst(box, std({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 1.2 }), lampH);
  // --- sahil yolu, yürüyüş yolu, sokak lambaları, arabalar
  const road = [], walk = [], poles = [], heads = [], cars = [];
  const carCols = [0xf2f0ec, 0x1f2125, 0x8a1f24, 0x6b7a8c, 0xc9c3b8, 0x2d4a6b];
  const carMats = carCols.map(c => std({ color: c, roughness: .35, metalness: .4 }));
  const carLists = carCols.map(() => []);
  for (let x = -1400; x < 1400; x += 12) {
    if (x > gx0 - 6 && x < gx1 + 6) continue;
    const z = coastZ(x) + 26, z2 = coastZ(x + 12) + 26, y = landY(x, z), yaw = -Math.atan2(z2 - z, 12);
    road.push([x + 6, y + .06, (z + z2) / 2, 12.4, .12, 9, yaw]);
    walk.push([x + 6, y + .1, (z + z2) / 2 - 7, 12.4, .2, 4, yaw]);
    if ((x / 12 | 0) % 3 === 0) { poles.push([x, y + 3.2, z - 5, .12, 6.4, .12, 0]); heads.push([x, y + 6.4, z - 4.6, .5, .12, .9, 0]); }
    if (R() < .35) { const k = R() * carCols.length | 0, lane = R() < .5 ? -2 : 2; carLists[k].push([x + R() * 10, y + .75, z + lane, 4.4, 1.3, 1.9, yaw]); }
  }
  inst(box, std({ color: 0x3a3a3e, roughness: .95 }), road);
  inst(box, std({ color: 0xd8ccb6, roughness: .9 }), walk);
  inst(box, M.metal, poles); inst(box, std({ color: 0xfff1d6, emissive: 0xffe0b0, emissiveIntensity: 1.4 }), heads);
  carLists.forEach((l, i) => { inst(box, carMats[i], l); inst(box, std({ color: 0x1b2530, roughness: .1, metalness: .6 }), l.map(c => [c[0], c[1] + .75, c[2], 2.4, .6, 1.7, c[6]])); });
  // --- marina: dalgakıran, iskeleler ve yatlar
  const mx = -210, mz = coastZ(mx) - 4, stone = std({ color: 0xb9ad9a, roughness: 1 });
  B(scene, 6, 3, 170, stone, mx - 70, seaY + .8, mz - 80, .5, false);
  B(scene, 150, 3, 6, stone, mx, seaY + .8, mz - 165, .5, false);
  const deck = std({ map: T.deck, roughness: .8 });
  const hulls = [], cabins = [], masts = [], sails = [];
  for (let p = 0; p < 4; p++) {
    const px = mx - 45 + p * 30;
    B(scene, 3, .4, 120, deck, px, seaY + .9, mz - 62, .05, false);
    for (let k = 0; k < 9; k++) for (const sd of [-1, 1]) {
      if (R() < .2) continue;
      const L = 10 + R() * 9, hz = mz - 12 - k * 13, hx = px + sd * (L / 2 + 2);
      hulls.push([hx, seaY + .7, hz, L, 1.6, 3.4 + L * .08, Math.PI / 2 * 0]);
      cabins.push([hx - sd * L * .08, seaY + 2.1, hz, L * .45, 1.3, 2.6, 0]);
      if (R() < .4) masts.push([hx, seaY + 9, hz, .16, 16, .16, 0]);
    }
  }
  inst(box, std({ color: 0xfbfaf7, roughness: .4 }), hulls);
  inst(box, std({ color: 0x23303c, roughness: .15, metalness: .5 }), cabins);
  inst(box, std({ color: 0xdedad2, roughness: .6 }), masts);
  // --- açıkta yelkenliler ve tekneler
  const sailG = new THREE.BufferGeometry(); sailG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, .6, 0, 0], 3)); sailG.computeVertexNormals();
  const sailM = new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: .8, side: THREE.DoubleSide });
  const boatM = std({ color: 0xf4efe8, roughness: .5 });
  for (let i = 0; i < 26; i++) {
    const x = -1500 + R() * 3000, z = -120 - Math.pow(R(), .8) * 1600, yaw = R() * 6.28;
    if (Math.abs(x - mx) < 120 && z > mz - 200) continue;
    const sailing = R() < .55, L = sailing ? 9 + R() * 5 : 7 + R() * 10;
    const b = add(scene, new THREE.BoxGeometry(L, 1.2, L * .3), boatM, x, seaY + .45, z, false); b.rotation.y = yaw;
    if (sailing) { const sl = new THREE.Mesh(sailG, sailM); sl.scale.set(L * .8, L * 1.3, 1); sl.position.set(x, seaY + 1.2, z); sl.rotation.y = yaw + Math.PI / 2; scene.add(sl); }
    else add(scene, new THREE.BoxGeometry(L * .4, 1, L * .22), boatM, x, seaY + 1.4, z, false).rotation.y = yaw;
  }
}

/* ------------------------------------------------------------------ odalar, etiketler, çipler */
const labels = $('#labels');
const NAMES = [];
for (const r of ROOMS) {
  if (!r.n) continue;
  let e = NAMES.find(q => q.n === r.n && q.lv === r.lv);
  if (!e) { e = { n: r.n, lv: r.lv, parts: [], area: 0, balcony: r.balcony }; NAMES.push(e); }
  e.parts.push(r); e.area += (r.x1 - r.x0) * (r.z1 - r.z0);
}
for (const e of NAMES) {
  const big = e.parts.reduce((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) > (a.x1 - a.x0) * (a.z1 - a.z0) ? b : a);
  e.c = new THREE.Vector3((big.x0 + big.x1) / 2, levelY[e.lv] + 1.2, (big.z0 + big.z1) / 2);
  const d = document.createElement('div'); d.className = 'lab';
  d.innerHTML = '<b></b><span></span>'; d.firstChild.textContent = e.n; d.lastChild.textContent = Math.round(e.area) + ' m²';
  labels.appendChild(d); e.el = d;
}
function roomAt(x, z, lv) {
  for (const r of ROOMS) if (r.n && r.lv === lv && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.n;
  return '';
}

/* ------------------------------------------------------------------ hareket ve çarpışma */
const PR = .22, EYE = 1.62;
const player = { x: PLAN.spawn[0], z: PLAN.spawn[1], y: 0, lv: 0, yaw: PLAN.spawn[2] * DEG, pitch: -.04 };
function stairY(x, z) {
  const s = PLAN.stairs;
  if (!s || x < s.x0 || x > s.x1 || z < s.zTop || z > s.zBot) return null;
  return LH * clamp((s.zBot - z) / (s.zBot - s.zTop), 0, 1);
}
function collide(p, lv) {
  for (let it = 0; it < 3; it++) for (const s of COL) {
    if (s.lv !== lv) continue;
    const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1e-9;
    const t = clamp(((p.x - s.ax) * dx + (p.z - s.az) * dz) / l2, 0, 1);
    let ox = p.x - (s.ax + dx * t), oz = p.z - (s.az + dz * t);
    const d = Math.hypot(ox, oz), r = PR + s.th;
    if (d < r) {
      if (d < 1e-5) { const l = Math.sqrt(l2); ox = -dz / l; oz = dx / l; p.x += ox * r; p.z += oz * r; }
      else { p.x += ox / d * (r - d); p.z += oz / d * (r - d); }
    }
  }
}
/* --- tıkla-yürü: zemine tıklanan yere, kapılardan geçen en kısa yoldan yürü --- */
const NS = .15, NAV = {};
function cellFree(lv, x, z, pad = 0) {
  if (inBox(lv, x, z)) return false;
  for (const s of COL) {
    if (s.lv !== lv) continue;
    const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1e-9, t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / l2, 0, 1);
    if (Math.hypot(x - s.ax - dx * t, z - s.az - dz * t) < PR + s.th + pad) return false;
  }
  return true;
}
function navGrid(lv) {
  if (NAV[lv]) return NAV[lv];
  const rs = ROOMS.filter(r => r.lv === lv);
  const x0 = Math.min(...rs.map(r => r.x0)), x1 = Math.max(...rs.map(r => r.x1)), z0 = Math.min(...rs.map(r => r.z0)), z1 = Math.max(...rs.map(r => r.z1));
  const nx = Math.ceil((x1 - x0) / NS), nz = Math.ceil((z1 - z0) / NS), free = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + .5) * NS, z = z0 + (j + .5) * NS;
    const sy = stairY(x, z); if (sy !== null && (lv === 1 ? sy < LH * .84 : sy > LH * .16)) continue;   // merdivenin ortası iki katta da hedef olmaz
    if (rs.some(r => x > r.x0 - .11 && x < r.x1 + .11 && z > r.z0 - .11 && z < r.z1 + .11) && cellFree(lv, x, z)) free[j * nx + i] = 1;
  }
  return NAV[lv] = { x0, z0, nx, nz, free };
}
function findPath(lv, sx, sz, tx, tz) {
  const g = navGrid(lv), ci = x => clamp(Math.floor((x - g.x0) / NS), 0, g.nx - 1), cj = z => clamp(Math.floor((z - g.z0) / NS), 0, g.nz - 1);
  const near = (i, j) => {   // en yakın boş hücre
    let best = -1, bd = 1e9;
    for (let r = 0; r < 14 && best < 0; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.nz || !g.free[jj * g.nx + ii]) continue;
      const d = a * a + b * b; if (d < bd) { bd = d; best = jj * g.nx + ii; }
    }
    return best;
  };
  const s = near(ci(sx), cj(sz)), t = near(ci(tx), cj(tz)); if (s < 0 || t < 0) return null;
  const N = g.nx * g.nz, gs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), open = [s]; gs[s] = 0;
  const h = k => { const dx = Math.abs(k % g.nx - t % g.nx), dz = Math.abs((k / g.nx | 0) - (t / g.nx | 0)); return Math.max(dx, dz) + .414 * Math.min(dx, dz); };
  const fs = new Float32Array(N).fill(1e9); fs[s] = h(s);
  let it = 0;
  while (open.length && it++ < 200000) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (fs[open[k]] < fs[open[bi]]) bi = k;
    const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if (cur === t) break; if (done[cur]) continue; done[cur] = 1;
    const ci0 = cur % g.nx, cj0 = cur / g.nx | 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue; const ii = ci0 + a, jj = cj0 + b;
      if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.nz) continue;
      const k = jj * g.nx + ii; if (!g.free[k] || done[k]) continue;
      if (a && b && (!g.free[cj0 * g.nx + ii] || !g.free[jj * g.nx + ci0])) continue;
      const ng = gs[cur] + (a && b ? 1.414 : 1);
      if (ng < gs[k]) { gs[k] = ng; fs[k] = ng + h(k); from[k] = cur; open.push(k); }
    }
  }
  if (from[t] < 0 && s !== t) { findPath.dbg = { s, t, it, open: open.length, nd: done.reduce((u, v) => u + v, 0) }; return null; }
  const cells = []; for (let k = t; k >= 0; k = from[k]) { cells.push(k); if (k === s) break; }
  cells.reverse();
  const pt = k => [g.x0 + (k % g.nx + .5) * NS, g.z0 + ((k / g.nx | 0) + .5) * NS];
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (NS * .5)); for (let i = 1; i < n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; if (!g.free[cj(z) * g.nx + ci(x)]) return false; } return true; };
  // görüş hattıyla kısalt
  const pts = cells.map(pt), out = []; let a = [sx, sz], i = 0;
  while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !clear(a, pts[j])) j--; out.push(pts[j]); a = pts[j]; i = j; }
  if (!out.length) out.push(pts[pts.length - 1]);
  const last = out[out.length - 1]; if (Math.hypot(last[0] - tx, last[1] - tz) < .5 && cellFree(lv, tx, tz)) out[out.length - 1] = [tx, tz];
  return out;
}
const auto = { path: null, stuck: 0, lastD: 0 };
function updateLevel(p) {
  const sy = stairY(p.x, p.z);
  if (sy !== null) { p.y = sy; p.lv = sy > LH / 2 ? 1 : 0; }
  else p.y = levelY[p.lv];
}
// boş, çarpışmasız bir nokta (oda çiplerinde ışınlanmak için)
function freeSpot(r, px, pz) {
  const cx = px ?? (r.x0 + r.x1) / 2, cz = pz ?? (r.z0 + r.z1) / 2; let best = null, bd = 1e9;
  for (let x = r.x0 + .3; x <= r.x1 - .3; x += .2) for (let z = r.z0 + .3; z <= r.z1 - .3; z += .2) {
    let ok = !inBox(r.lv, x, z);
    for (const s of COL) {
      if (s.lv !== r.lv) continue;
      const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1e-9, t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / l2, 0, 1);
      if (Math.hypot(x - s.ax - dx * t, z - s.az - dz * t) < PR + s.th + .12) { ok = false; break; }
    }
    if (ok && stairY(x, z) === null) { const d = Math.hypot(x - cx, z - cz); if (d < bd) { bd = d; best = [x, z]; } }
  }
  if (!best) {   // dar odada bile boş bir yer bul: gezinme ızgarasına sor
    const g = navGrid(r.lv);
    for (let k = 0; k < g.free.length; k++) if (g.free[k]) { const x = g.x0 + (k % g.nx + .5) * NS, z = g.z0 + ((k / g.nx | 0) + .5) * NS, d = Math.hypot(x - cx, z - cz); if (d < bd) { bd = d; best = [x, z]; } }
  }
  return best || [cx, cz];
}

/* ------------------------------------------------------------------ kamera modları */
const body = document.body;
let mode = 'bird';
const bird = { theta: Math.PI - .72, phi: .8, rad: Math.max(PLAN.W, PLAN.D) * 1.55, target: new THREE.Vector3(PLAN.W / 2, PLAN.duplex ? LH : 0, PLAN.D / 2 - (PLAN.pool ? 2.5 : 1)) };
const birdIntro = { t: reduce ? 1 : 0 };
let trans = null;
function birdPose(out) {
  const r = bird.rad * (1 + (1 - ease(birdIntro.t)) * .7), th = bird.theta + (1 - ease(birdIntro.t)) * .9;
  out.pos.set(bird.target.x + r * Math.sin(bird.phi) * Math.sin(th), bird.target.y + r * Math.cos(bird.phi), bird.target.z - r * Math.sin(bird.phi) * Math.cos(th));
  const m = new THREE.Matrix4().lookAt(out.pos, bird.target, new THREE.Vector3(0, 1, 0)); out.q.setFromRotationMatrix(m);
  return out;
}
function walkPose(out) {
  out.pos.set(player.x, player.y + EYE + bob, player.z);
  out.q.setFromEuler(new THREE.Euler(player.pitch, player.yaw, 0, 'YXZ'));
  return out;
}
const poseA = { pos: new THREE.Vector3(), q: new THREE.Quaternion() }, poseB = { pos: new THREE.Vector3(), q: new THREE.Quaternion() };
let bob = 0, bobT = 0;
function setMode(m) {
  mode = m; body.classList.remove('entry');
  body.classList.toggle('bird', m === 'bird');
  body.classList.toggle('walk', m === 'walk');
  ABOVE.visible = m !== 'bird'; GHOST.visible = m === 'bird';
  body.classList.toggle('rooms', m === 'bird' && innerHeight > 640 && innerWidth > 700);
  if (m === 'bird') { LV[1].visible = true; levelBtns.forEach(b => b.classList.toggle('on', b.dataset.lv === '1')); }
  showHint();
}
function goWalk(x, z, yaw, lv = 0) {
  birdPose(poseA);
  player.x = x; player.z = z; player.lv = lv; player.yaw = yaw; player.pitch = -.04; updateLevel(player);
  walkPose(poseB);
  trans = { t: 0, dur: reduce ? .01 : 2.0, a: { pos: poseA.pos.clone(), q: poseA.q.clone() }, b: { pos: poseB.pos.clone(), q: poseB.q.clone() }, to: 'walk' };
  LV[1].visible = true; ABOVE.visible = true; GHOST.visible = false;
  body.classList.remove('bird');
}
function goBird() {
  exitLock();
  walkPose(poseA); birdPose(poseB);
  trans = { t: 0, dur: reduce ? .01 : 1.8, a: { pos: poseA.pos.clone(), q: poseA.q.clone() }, b: { pos: poseB.pos.clone(), q: poseB.q.clone() }, to: 'bird' };
  body.classList.remove('walk');
}
function flyTo(x, z, lv, yaw) {   // yürürken bir odaya kayarak git
  walkPose(poseA);
  const p = { x, z, lv, y: 0 }; updateLevel(p);
  const b = { pos: new THREE.Vector3(x, p.y + EYE, z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-.04, yaw, 0, 'YXZ')) };
  trans = { t: 0, dur: reduce ? .01 : 1.3, a: { pos: poseA.pos.clone(), q: poseA.q.clone() }, b, to: 'walk', after() { player.x = x; player.z = z; player.lv = lv; player.yaw = yaw; player.pitch = -.04; updateLevel(player); } };
}
const yawTo = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
// kuleden gelir gibi: denizin üstünden süzülüp salonun sürgülü kapısından içeri gir
function entryFlight() {
  const fac = PLAN.ext.find(e => e[0] === 0 && e[5] === 'facade'), [a, b] = fac[6][0], w = Math.min(1.4, (b - a) / 2), dx = (a + w + b) / 2;
  const dep = Math.max(...PLAN.balcony.filter(x => x[0] === 0).map(x => x[3]));
  const [ex, ez] = freeSpot({ lv: 0, x0: dx - 2.2, x1: dx + 2.2, z0: .6, z1: 3.2 }, dx, 1.3);
  const yaw = yawTo(ex, ez, PLAN.W * .55, PLAN.D * .7), topY = PLAN.top ? 6 : LH - .7;
  const p0 = new THREE.Vector3(dx - 2.5, Math.min(EYE + 3.2, topY + 1.2), -dep - 8), p1 = new THREE.Vector3(dx, EYE + .15, -dep * .55), p2 = new THREE.Vector3(ex, EYE, ez);
  if (!PLAN.top) p0.y = Math.min(p0.y, LH - .5);
  const qa = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.06, Math.PI + .12, 0, 'YXZ')), qb = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.04, yaw, 0, 'YXZ'));
  camera.position.copy(p0); camera.quaternion.copy(qa);
  mode = 'entry'; body.classList.remove('bird'); body.classList.add('entry');
  trans = { t: reduce ? 1 : -.2, dur: 4.2, a: { q: qa }, b: { q: qb }, to: 'walk',
    path(k, out) { const u = 1 - k; out.set(0, 0, 0).addScaledVector(p0, u * u).addScaledVector(p1, 2 * u * k).addScaledVector(p2, k * k); },
    after() { player.x = ex; player.z = ez; player.lv = 0; player.yaw = yaw; player.pitch = -.04; updateLevel(player); } };
  if (reduce) { trans.t = 1; step(0); }
}

/* ------------------------------------------------------------------ giriş: klavye, fare, dokunma */
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Escape' && mode === 'walk' && !document.pointerLockElement) goBird();
  if (e.code === 'Enter' && mode === 'bird' && !trans) enterHome();
  if (mode === 'walk' && /Arrow/.test(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

let locked = false;
const canLock = !mobile && 'requestPointerLock' in canvas;
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; body.classList.toggle('locked', locked); showHint(); });
function exitLock() { if (document.pointerLockElement) try { document.exitPointerLock(); } catch (_) {} }
document.addEventListener('mousemove', e => {
  if (mode === 'walk' && locked) { player.yaw -= e.movementX * .0022; player.pitch = clamp(player.pitch - e.movementY * .0022, -1.25, 1.2); }
});

const drag = { on: false, id: null, x: 0, y: 0, moved: 0 };
const pinch = new Map();
canvas.addEventListener('pointerdown', e => {
  canvas.focus({ preventScroll: true });
  if (e.pointerType === 'touch') { body.classList.add('touch'); }
  pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch.size === 1) { drag.on = true; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; }
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
canvas.addEventListener('pointermove', e => {
  const prev = pinch.get(e.pointerId);
  if (prev && pinch.size === 2 && mode === 'bird') {
    const pts = [...pinch.values()], d0 = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    prev.x = e.clientX; prev.y = e.clientY;
    const p2 = [...pinch.values()], d1 = Math.hypot(p2[0].x - p2[1].x, p2[0].y - p2[1].y);
    if (d0 > 0) bird.rad = clamp(bird.rad * d0 / d1, 6, 80);
    return;
  }
  if (prev) { prev.x = e.clientX; prev.y = e.clientY; }
  if (!drag.on || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  if (mode === 'bird' && !trans) { bird.theta -= dx * .006; bird.phi = clamp(bird.phi - dy * .005, .25, 1.35); idle = 0; }
  else if (mode === 'walk' && !locked) { const k = e.pointerType === 'touch' ? .006 : .004; player.yaw += dx * k; player.pitch = clamp(player.pitch + dy * k, -1.25, 1.2); }
});
const endPtr = e => {
  pinch.delete(e.pointerId);
  if (e.pointerId === drag.id) {
    drag.on = false;
    if (drag.moved < 8 && mode === 'walk' && !trans && !locked) walkTo(e.clientX, e.clientY);
  }
};
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { if (mode === 'bird') { e.preventDefault(); bird.rad = clamp(bird.rad * (1 + Math.sign(e.deltaY) * .08), 6, 80); idle = 0; } }, { passive: false });

// tıkla-yürü: tıklanan yüzeyden zemindeki hedefi bul
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const marker = new THREE.Mesh(new THREE.RingGeometry(.16, .22, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75, depthWrite: false }));
marker.rotation.x = -Math.PI / 2; marker.visible = false; marker.renderOrder = 5; scene.add(marker);
function walkTo(cx, cy) {
  const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera); ray.far = 40;
  const hits = ray.intersectObject(LV[player.lv], true).filter(h => h.object.visible && h.object.material && !h.object.material.transparent);
  let px, pz;
  if (hits.length) {
    const h = hits[0], n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null;
    px = h.point.x; pz = h.point.z;
    if (n && Math.abs(n.y) < .5) { px += n.x * .45; pz += n.z * .45; }   // duvara tıklandıysa önüne git
  } else {
    const y = levelY[player.lv], t = (y - ray.ray.origin.y) / ray.ray.direction.y; if (!(t > 0)) return;
    px = ray.ray.origin.x + ray.ray.direction.x * t; pz = ray.ray.origin.z + ray.ray.direction.z * t;
  }
  const p = findPath(player.lv, player.x, player.z, px, pz);
  if (!p) return;
  auto.path = p; auto.stuck = 0; auto.lastD = 1e9;
  const [mx, mz] = p[p.length - 1]; marker.position.set(mx, levelY[player.lv] + .02, mz); marker.visible = true;
}
// dokunmatik joystick
const joy = $('#joy'), knob = joy.querySelector('i'), stick = { x: 0, y: 0, id: null };
joy.addEventListener('pointerdown', e => { stick.id = e.pointerId; joy.setPointerCapture(e.pointerId); moveStick(e); e.stopPropagation(); });
joy.addEventListener('pointermove', e => { if (e.pointerId === stick.id) moveStick(e); });
const stopStick = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; } };
joy.addEventListener('pointerup', stopStick); joy.addEventListener('pointercancel', stopStick);
function moveStick(e) {
  const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let x = (e.clientX - cx) / (r.width / 2), y = (e.clientY - cy) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 34}px,${y * 34}px)`;
}
if (mobile) body.classList.add('touch');

/* ------------------------------------------------------------------ arayüz */
const hint = $('#hint');
let hintTimer = 0;
function showHint() {
  let h = '';
  if (mode === 'bird') h = mobile ? '<b>Sürükle</b>: daireyi döndür · <b>İki parmak</b>: yaklaş<br>Gezmek için <b>İçeri gir</b>' : '<b>Sürükle</b>: daireyi döndür · <b>Tekerlek</b>: yaklaş<br>Gezmek için <b>İçeri gir</b>';
  else if (mobile) h = '<b>Dokun</b>: oraya yürü · <b>Sürükle</b>: etrafına bak<br><b>Sol daire</b>: serbest yürü';
  else h = '<b>Tıkla</b>: oraya yürü · <b>Sürükle</b>: etrafına bak<br><b>W A S D</b> / oklar: yürü · <b>Shift</b>: koş';
  hint.innerHTML = h; hint.classList.remove('gone');
  clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.add('gone'), 5200);
}
function enterHome() { const [x, z, y] = PLAN.spawn; goWalk(x, z, y * DEG, 0); }
$('#go').addEventListener('click', enterHome);
$('#birdBtn').addEventListener('click', goBird);
$('#balcony').addEventListener('click', () => {
  const b = ROOMS.filter(r => r.balcony).sort((a, c) => Math.abs((a.x0 + a.x1) / 2 - player.x) - Math.abs((c.x0 + c.x1) / 2 - player.x) + (a.lv === player.lv ? -50 : 0) - (c.lv === player.lv ? -50 : 0))[0];
  if (!b) return;
  const x = clamp(player.x, b.x0 + .8, b.x1 - .8), r = { ...b, z0: b.z0 + .3, z1: -.3, x0: x - 1.2, x1: x + 1.2 };
  const [fx, fz] = freeSpot(r); flyTo(fx, fz, b.lv, 0);
});
const levelBtns = [...document.querySelectorAll('#levels .btn')];
if (PLAN.duplex) body.classList.add('duplex');
levelBtns.forEach(b => b.addEventListener('click', () => {
  const lv = +b.dataset.lv; LV[1].visible = lv === 1; bird.target.y = levelY[lv];
  levelBtns.forEach(x => x.classList.toggle('on', x === b));
}));
const chips = $('#chips');
$('#roomsBtn').addEventListener('click', () => body.classList.toggle('rooms'));
for (const e of NAMES) {
  if (e.balcony) continue;
  const c = document.createElement('button'); c.className = 'chip'; c.type = 'button'; c.textContent = e.n + (PLAN.duplex ? (e.lv ? ' · üst' : ' · alt') : '');
  c.addEventListener('click', () => {
    const big = e.parts[0], [x, z] = freeSpot(big);
    const cx = (big.x0 + big.x1) / 2, cz = (big.z0 + big.z1) / 2;
    const yaw = Math.hypot(cx - x, cz - z) > .6 ? yawTo(x, z, cx, cz) : 0;
    body.classList.remove('rooms');
    if (mode === 'bird') goWalk(x, z, yaw, e.lv); else flyTo(x, z, e.lv, yaw);
  });
  chips.appendChild(c); e.chip = c;
}

/* ------------------------------------------------------------------ döngü */
const roomEl = $('#room');
let last = performance.now(), idle = 0, curRoom = '';
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 72 : 62; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
if (innerWidth < innerHeight) bird.rad *= 1.75;
const v3 = new THREE.Vector3();
function step(dt, raw = dt) {
  if (trans) {
    trans.t = Math.min(1, trans.t + Math.min(.25, raw) / trans.dur);
    const k = ease(Math.max(0, trans.t));
    if (trans.path) trans.path(Math.max(0, k), camera.position);
    else camera.position.lerpVectors(trans.a.pos, trans.b.pos, k);
    // kuş bakışından inerken önce dairenin üstünde kısa bir kavis çiz
    if (trans.to === 'walk' && !trans.after && !trans.path) camera.position.y += Math.sin(k * Math.PI) * 2.5;
    camera.quaternion.slerpQuaternions(trans.a.q, trans.b.q, k);
    if (trans.t >= 1) { const t = trans; trans = null; if (t.after) t.after(); setMode(t.to); }
    return;
  }
  if (mode === 'bird') {
    if (birdIntro.t < 1) birdIntro.t = Math.min(1, birdIntro.t + dt / 2.4);
    idle += dt; if (idle > 6 && !reduce) bird.theta += dt * .04;
    birdPose(poseA); camera.position.copy(poseA.pos); camera.quaternion.copy(poseA.q);
    return;
  }
  // yürüyüş
  let fx = 0, fz = 0;
  if (keys.KeyW || keys.ArrowUp) fz += 1; if (keys.KeyS || keys.ArrowDown) fz -= 1;
  if (keys.KeyD) fx += 1; if (keys.KeyA) fx -= 1;
  if (!locked) { if (keys.ArrowLeft) player.yaw += dt * 1.8; if (keys.ArrowRight) player.yaw -= dt * 1.8; }
  else { if (keys.ArrowLeft) fx -= 1; if (keys.ArrowRight) fx += 1; }
  fz -= stick.y; fx += stick.x;
  let l = Math.hypot(fx, fz);
  if (l > .05) auto.path = null, marker.visible = false;
  else if (auto.path) {   // tıklanan noktaya yürü
    const [tx, tz] = auto.path[0], dx = tx - player.x, dz = tz - player.z, d = Math.hypot(dx, dz);
    if (d < (auto.path.length > 1 ? .35 : .12)) { auto.path.shift(); auto.stuck = 0; auto.lastD = 1e9; if (!auto.path.length) { auto.path = null; marker.visible = false; } }
    else {
      const want = Math.atan2(-dx, -dz); let dy = want - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      if (!drag.on) player.yaw += dy * Math.min(1, dt * 4);
      const s = Math.sin(player.yaw), c = Math.cos(player.yaw), k = Math.min(1, d / .5);
      fz = (-s * dx - c * dz) / d * k; fx = (c * dx - s * dz) / d * k; l = Math.hypot(fx, fz);
      auto.stuck = auto.lastD - d < dt * .25 ? auto.stuck + dt : 0; auto.lastD = Math.min(auto.lastD, d);
      if (auto.stuck > .6) { auto.path.shift(); auto.stuck = 0; auto.lastD = 1e9; if (!auto.path.length) { auto.path = null; marker.visible = false; } }
    }
  }
  if (l > .05) {
    const sp = (keys.ShiftLeft || keys.ShiftRight ? 3.8 : 2.2) * Math.min(1, l), nx = fx / Math.max(1, l), nz = fz / Math.max(1, l);
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    const mx = (-s * nz + c * nx) * sp * dt, mz = (-c * nz - s * nx) * sp * dt;
    const n = Math.ceil(Math.hypot(mx, mz) / .1);
    for (let i = 0; i < n; i++) { player.x += mx / n; player.z += mz / n; updateLevel(player); collide(player, player.lv); }
    bobT += dt * sp * 4.2; bob = reduce ? 0 : Math.sin(bobT) * .025;
  } else bob *= .9;
  updateLevel(player);
  walkPose(poseA); camera.position.copy(poseA.pos); camera.quaternion.copy(poseA.q);
}
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now;
  step(dt, raw);
  seaMat.uniforms.time.value = now / 1000; seaMat.uniforms.camPos.value.copy(camera.position);
  sky.position.copy(camera.position);
  // gölge kamerası daireyi kapsasın
  const span = Math.max(PLAN.W, PLAN.D) + 10;
  sunL.target.position.set(PLAN.W / 2, 0, PLAN.D / 2 - 2);
  sunL.position.copy(sunL.target.position).addScaledVector(SUN, 60);
  const sc = sunL.shadow.camera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 1; sc.far = 140; sc.updateProjectionMatrix();
  // oda adı ve etiketler
  if (mode === 'walk' && !trans) {
    const rn = roomAt(player.x, player.z, player.lv);
    if (rn !== curRoom) { curRoom = rn; roomEl.textContent = rn; NAMES.forEach(e => e.chip && e.chip.classList.toggle('on', e.n === rn && e.lv === player.lv)); }
  } else if (mode === 'bird') { if (curRoom !== '#') { curRoom = '#'; roomEl.textContent = ''; } }
  if (GHOST.userData.tag) {
    const t = GHOST.userData.tag, on = mode === 'bird' && !trans;
    if (on) { v3.copy(GHOST.userData.at).project(camera); t.style.transform = `translate(-50%,-50%) translate(${(v3.x * .5 + .5) * innerWidth}px,${(-v3.y * .5 + .5) * innerHeight}px)`; }
    t.style.opacity = on && v3.z < 1 ? 1 : 0;
  }
  if (mode === 'bird') {
    for (const e of NAMES) {
      const hidden = e.lv === 1 && !LV[1].visible || (PLAN.duplex && LV[1].visible && e.lv === 0 && e.n !== 'Balkon');
      v3.copy(e.c).project(camera);
      const vis = !hidden && v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1;
      e.el.style.opacity = vis ? 1 : 0;
      if (vis) e.el.style.transform = `translate(-50%,-50%) translate(${(v3.x * .5 + .5) * innerWidth}px,${(-v3.y * .5 + .5) * innerHeight}px)`;
    }
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
entryFlight();
if (Q.has('bird')) { trans = null; setMode('bird'); }
try { const v = ABOVE.visible; ABOVE.visible = true; renderer.compile(scene, camera); ABOVE.visible = v; } catch (_) {}   // gölgeler ilk yürüyüşte takılmasın
requestAnimationFrame(t => { last = t; frame(t); setTimeout(() => $('#load').classList.add('gone'), 250); });
window.__daire = { player, PLAN, COL, setMode, goWalk, goBird, entryFlight, findPath, auto, navGrid, cellFree, BOXES, DOORS, step, enterHome, bird, birdIntro, camera, renderer, scene, flyTo, freeSpot, ROOMS, get mode() { return mode; } };
