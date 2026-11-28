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
    let px = R() * s, py = R() * s, a = R() * 7; x.lineWidth = .4 + R() * 2.6; x.strokeStyle = `rgba(110,104,98,${.18 + R() * .35})`; x.shadowBlur = 3 + R() * 6;
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 90; k++) { a += (R() - .5) * .6; px += Math.cos(a) * 14; py += Math.sin(a) * 14; x.lineTo(px, py); }
    x.stroke();
  }
  x.shadowBlur = 0;
});
T.fabric = tex(256, (x, s) => { x.fillStyle = '#808080'; x.fillRect(0, 0, s, s); for (let i = 0; i < 9000; i++) { const g = 110 + R() * 40 | 0; x.fillStyle = `rgba(${g},${g},${g},.25)`; x.fillRect(R() * s, R() * s, 1.4, 1.4); } for (let i = 0; i < s; i += 3) { x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(0, i, s, 1); x.fillRect(i, 0, 1, s); } }, false);
T.deck = tex(512, (x, s) => { const n = 6, w = s / n; for (let i = 0; i < n; i++) { const v = (R() - .5) * 20; x.fillStyle = `rgb(${120 + v},${88 + v},${62 + v})`; x.fillRect(i * w, 0, w, s); grain(x, s, i * w, 0, w, s, '#4a3020', '#a77d58', 30); x.fillStyle = '#2a1d14'; x.fillRect(i * w, 0, 3, s); } });
T.rug = tex(512, (x, s) => { x.fillStyle = '#d9cfc0'; x.fillRect(0, 0, s, s); for (let i = 0; i < 12000; i++) { x.fillStyle = `rgba(${R() < .5 ? '170,160,146' : '240,234,224'},.35)`; x.fillRect(R() * s, R() * s, 2, 2); } x.strokeStyle = 'rgba(120,104,88,.55)'; x.lineWidth = 10; x.strokeRect(28, 28, s - 56, s - 56); x.lineWidth = 2; x.strokeRect(50, 50, s - 100, s - 100); });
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
  glassRail: std({ color: 0xcfe5ea, roughness: .04, metalness: .1, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide }),
  mirror: std({ color: 0xe8ecef, metalness: 1, roughness: .02 }),
  bulb: new THREE.MeshBasicMaterial({ color: 0xfff0d2 }),
  glow: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
  shade: std({ color: 0xf3e6cc, emissive: 0xffc77a, emissiveIntensity: .55, roughness: .9, side: THREE.DoubleSide }),
  leaf: std({ color: 0x4f6b46, roughness: .85 }),
  leaf2: std({ color: 0x6f8a5a, roughness: .85 }),
  pot: std({ color: 0xb7aea2, roughness: .95 }),
  concrete: std({ color: 0x8e8a86, roughness: .95 }),
  slab: std({ color: 0xd9d2c8, roughness: .9 }),
  deck: std({ map: rep(T.deck, 2, 2), roughness: .8 }),
  water: std({ color: 0x3aa7c2, roughness: .05, metalness: .2, transparent: true, opacity: .86 }),
  poolTile: std({ color: 0x7fc6d6, roughness: .4 }),
};
const fab = c => std({ color: c, map: T.fabric, roughness: 1 });
const F = {
  cream: fab(0xe9dfcf), sand: fab(0xcbb89c), taupe: fab(0x8f7f6e), navy: fab(0x2f3a4c), sage: fab(0x8c9a84),
  linen: fab(0xf5f1ea), rust: fab(0xb76e4e), stone: fab(0xb9b2a7), olive: fab(0x6b6a4c), white: fab(0xf7f5f0),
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
  geoCache.set(key, g); return g;
}
function add(parent, geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const B = (p, w, h, d, mat, x, y, z, r, cast) => add(p, rbox(w, h, d, r ?? Math.min(.012, w / 4, h / 4, d / 4)), mat, x, y, z, cast);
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
      P.place(bed(1.6), 8.57, 4.6 - .07 - 1.135, 0);
      P.rug(8.57, 2.6, 2.6, 2.4);
      P.place(bench(1.3), 8.57, 1.95, 0);
      P.place(wardrobe(2.2), 6.2 + .07 + .31, 2.0, -90);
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
      P.place(planter(1.0), .9, -1.9, 0); P.place(planter(1.0), 9.1, -1.9, 0);
    },
  },

  '2+1': {
    W: 14, D: 9.7, H: 3.0,
    rooms: [['Salon', 0, 0, 0, 7.5, 5.5, 'parke'], ['Mutfak ve yemek', 0, 0, 5.5, 7.5, 9.7, 'trav'], ['Yatak odası', 0, 7.5, 0, 10.4, 5.5, 'parke'],
      ['Ebeveyn odası', 0, 10.4, 0, 14, 5.5, 'parke'], ['Hol', 0, 7.5, 5.5, 14, 7.0, 'trav'], ['Giriş', 0, 7.5, 7.0, 10.4, 9.7, 'trav'], ['Banyo', 0, 10.4, 7.0, 14, 9.7, 'mermer']],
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
      // yatak odası
      P.place(bed(1.4), 7.5 + .07 + 1.135, 2.6, -90);
      P.place(plant(1.3), 10.0, .55, 0);
      P.place(wardrobe(1.2), 9.75, 5.5 - .07 - .31, 0);
      P.curtains(0, 7.85, 10.05);
      // ebeveyn
      P.place(bed(1.8), 14 - .125 - 1.135, 2.4, 90);
      P.rug(12.6, 2.4, 2.6, 3.0);
      P.place(wardrobe(2.4), 10.4 + .07 + .31, 2.3, -90);
      P.place(armchair(F.sage), 13.2, .75, 160);
      P.curtains(0, 10.75, 13.65);
      P.art(13.85, 2.1, 2.4, 1.3, .6, 90);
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
      P.place(planter(1.2), .9, -2.0, 0); P.place(planter(1.0), 6.9, -.5, 0);
    },
  },

  '3+1': {
    W: 16, D: 12, H: 3.0,
    rooms: [['Salon', 0, 0, 0, 8, 6.5, 'parke'], ['Mutfak ve yemek', 0, 0, 6.5, 8, 12, 'trav'], ['Yatak odası 1', 0, 8, 0, 11.5, 6.5, 'parke'], ['Ebeveyn odası', 0, 11.5, 0, 16, 6.5, 'parke'],
      ['Koridor', 0, 8, 6.5, 16, 8, 'trav'], ['Hol', 0, 8, 8, 10, 12, 'trav'], ['Banyo', 0, 10, 8, 12, 12, 'mermer'], ['Yatak odası 2', 0, 12, 8, 16, 12, 'parke']],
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
      // yatak 1
      P.place(bed(1.6), 11.5 - .07 - 1.135, 3.2, 90);
      P.place(plant(1.4), 8.45, .55, 0);
      P.curtains(0, 8.35, 11.15);
      P.art(11.4, 2.1, 3.2, 1.2, .6, 90);
      // ebeveyn
      P.place(bed(1.8), 14.3, 6.5 - .07 - 1.135, 0);
      P.rug(14.3, 4.4, 2.8, 2.6);
      P.place(bench(1.4), 14.3, 3.8, 0);
      P.place(wardrobe(2.6), 11.5 + .07 + .31, 3.2, -90);
      P.place(armchair(F.sage), 15.1, .95, 143);
      P.art(14.3, 2.1, 6.4, 1.4, .6, 0);
      P.curtains(0, 11.85, 15.65);
      // koridor, hol, banyo, yatak 2
      P.art(13.8, 1.6, 6.6, 1.1, .7, 180);
      P.place(consoleT(.9), 10 - .07 - .18, 10.4, 90);
      P.place(vanity(1.4), 12 - .07 - .25, 10.0, 90);
      P.place(shower(1.0, 1.0), 10.57, 12 - .125 - .5, 0);
      P.place(toilet(), 10 + .07 + .28, 9.2, -90);
      P.wallPanel(0, 12 - .085, 8.6, 12 - .085, 11.4, 2.6);
      P.place(bed(1.6), 14.4, 12 - .125 - 1.135, 0);
      P.place(armchair(F.navy), 15.2, 8.75, -140);
      P.place(plant(1.3), 12.5, 11.5, 0);
      // balkon
      P.place(outdoorSofa(2.2), 6.3, -.62, 0);
      P.place(roundTable(.4, .4), 6.3, -1.55, 0);
      P.place(lounger(), 11.15, -1.35, 0); P.place(lounger(), 12.05, -1.35, 0);
      P.place(planter(1.2), .9, -2.1, 0); P.place(planter(1.2), 11.2, -2.1, 0);
    },
  },

  '4+1': {
    W: 13, D: 11.5, H: 3.0, LH: 3.3, duplex: true,
    rooms: [['Salon', 0, 0, 0, 8.4, 6, 'parke'], ['Mutfak', 0, 0, 6, 5.2, 11.5, 'trav'], ['Hol', 0, 5.2, 6, 7.2, 11.5, 'trav'], ['Hol', 0, 8.4, 6, 10, 11.5, 'trav'], ['Hol', 0, 7.2, 6, 8.4, 6.3, 'trav'], ['Hol', 0, 7.2, 10.3, 8.4, 11.5, 'trav'], ['', 0, 7.2, 6.3, 8.4, 10.3, 'trav', 1], ['Misafir odası', 0, 8.4, 0, 13, 6, 'parke'], ['Misafir banyosu', 0, 10, 6, 13, 11.5, 'mermer'],
      ['Galeri', 1, 7.2, 0, 8.4, 6.3, 'parke'], ['Üst salon', 1, 0, 6, 7.2, 8.5, 'parke'], ['Yatak odası 3', 1, 0, 8.5, 7.2, 11.5, 'parke'], ['Üst hol', 1, 8.4, 6, 10.6, 9.0, 'parke'],
      ['Banyo', 1, 8.4, 9.0, 10.6, 11.5, 'mermer'], ['Yatak odası 2', 1, 10.6, 6, 13, 11.5, 'parke'], ['Ebeveyn odası', 1, 8.4, 0, 13, 6, 'parke'], ['', 1, 7.2, 10.3, 8.4, 11.5, 'parke']],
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
      P.place(coffeeTable(1.3, .8), 3.6, 2.2, 0);
      P.place(armchair(F.navy), 6.4, 1.7, 125); P.place(armchair(F.navy), 6.7, 3.3, 100);
      P.place(tvUnit(2.6), 8.4 - .07 - .225, 3.0, 90);
      P.chandelier(3.4, 2.8, 4.4, 6.3);
      P.place(tree(3.2), .8, 5.3, 0);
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
      P.place(armchair(F.sage), 9.2, 1.0, 200);
      P.curtains(0, 8.75, 12.65);
      P.place(vanity(1.4), 11.8, 11.5 - .125 - .25, 0);
      P.place(toilet(), 13 - .125 - .28, 9.5, 90);
      P.place(shower(1.0, 1.0), 12.4, 6.57, 180);
      // üst kat
      P.place(sofa(2.4, .95, F.cream), 3.6, 8.5 - .07 - .48, 0, 1);
      P.place(coffeeTable(1.1, .6), 3.6, 7.0, 0, 1);
      P.place(plant(1.4), 6.6, 8.0, 0, 1);
      P.place(bed(1.6), 3.0, 11.5 - .125 - 1.135, 0, 1);
      P.place(wardrobe(1.8), 7.2 - .07 - .31, 10.2, 90, 1);
      P.place(desk(1.2), 0 + .125 + .32, 9.9, -90, 1);
      P.place(bed(1.8), 10.9, 6 - .07 - 1.135, 0, 1);
      P.place(bench(1.4), 10.9, 3.3, 0, 1);
      P.place(armchair(F.rust), 12.3, .95, 150, 1);
      P.art(10.9, 2.1, 5.9, 1.4, .6, 0, 1);
      P.curtains(1, 8.75, 12.65);
      P.place(bathtub(), 9.5, 11.5 - .125 - .41, 0, 1);
      P.place(vanity(1.1), 10.6 - .07 - .25, 9.85, 90, 1);
      P.place(toilet(), 8.4 + .07 + .28, 9.7, -90, 1);
      P.place(bed(1.4), 13 - .125 - 1.135, 9.6, 90, 1);
      P.place(wardrobe(1.8), 11.8, 6 + .07 + .31, 180, 1);
      P.art(9.5, 1.6, 6.1, 1.0, .7, 180, 1);
      P.place(plant(1.3), 7.8, .5, 0, 1);
      // balkonlar
      P.place(outdoorSofa(2.2), 6.0, -.62, 0);
      P.place(roundTable(.4, .4), 6.0, -1.55, 0);
      P.place(planter(1.2), .9, -1.9, 0);
      P.place(bistro(), 8.6, -1.0, 0, 1);
    },
  },

  '5+1': {
    W: 24, D: 14, H: 3.2, top: true,
    rooms: [['Salon', 0, 0, 0, 11, 7, 'parke'], ['Mutfak', 0, 0, 7, 7, 14, 'trav'], ['Yemek alanı', 0, 7, 7, 11, 11, 'parke'], ['Hol', 0, 7, 11, 11, 14, 'trav'],
      ['Yatak odası 2', 0, 11, 0, 14.6, 7, 'parke'], ['Ebeveyn odası', 0, 14.6, 0, 21, 7, 'parke'], ['Ebeveyn banyosu', 0, 21, 0, 24, 7, 'mermer'], ['Koridor', 0, 11, 7, 24, 8.6, 'trav'],
      ['Banyo', 0, 11, 8.6, 13.4, 14, 'mermer'], ['Yatak odası 3', 0, 13.4, 8.6, 17, 14, 'parke'], ['Yatak odası 4', 0, 17, 8.6, 20.6, 14, 'parke'], ['Yatak odası 5', 0, 20.6, 8.6, 24, 14, 'parke']],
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
      P.place(bed(1.6), 14.6 - .07 - 1.135, 3.4, 90);
      P.place(wardrobe(2.6), 11 + .07 + .31, 3.6, -90);
      P.curtains(0, 11.35, 14.25);
      P.place(bed(2.0), 18.3, 7 - .07 - 1.135, 0);
      P.rug(18.3, 4.8, 3.2, 2.8);
      P.place(bench(1.6), 18.3, 4.25, 0);
      P.place(wardrobe(2.6), 14.6 + .07 + .31, 3.0, -90);
      P.place(armchair(F.sage), 20.0, 1.2, 160); P.place(roundTable(.3, .55), 19.2, .9, 0);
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
      P.place(bed(1.6), 15.2, 14 - .125 - 1.135, 0);
      P.place(bed(1.4), 20.6 - .07 - 1.135, 11.6, 90);
      P.place(desk(1.2), 17 + .07 + .32, 10.0, -90);
      P.place(bed(1.4), 22.3, 14 - .125 - 1.135, 0);
      P.art(13.3, 1.6, 7.1, 1.2, .7, 180); P.art(19.5, 1.6, 7.1, 1.2, .7, 180);
      P.place(plant(1.3), 23.5, 8.1, 0, 0, false);
      // teras
      P.place(lounger(), 12.6, -4.3, 0); P.place(lounger(), 13.6, -4.3, 0); P.place(lounger(), 14.6, -4.3, 0);
      P.place(outdoorSofa(3.0), 18.0, -1.7, 0);
      P.place(coffeeTable(1.2, .7, true), 18.0, -2.9, 0);
      P.place(dining(2.2, 1.0, 6, true), 21.6, -4.6, 90);
      P.pergola(15.8, -5.2, 23.4, -.4);
      for (const x of [.9, 6.2, 11.6, 16.4, 23.1]) P.place(planter(1.0, true), x, -6.55, 0);
      P.place(tree(2.8, true), 10.6, -1.3, 0);
    },
  },
};
const PLAN = PLANS[tipKey];
const LH = PLAN.LH || PLAN.H + .3;     // kat yüksekliği (döşeme dahil)
const levelY = [0, LH];
const H = PLAN.H;

/* ------------------------------------------------------------------ eşyalar (her biri: ön yüzü -z, tabanı y = 0) */
function piece(w, d, build) { const g = new THREE.Group(); build(g); g.userData.fp = [w, d]; return g; }
function sofa(w = 2.6, d = .95, mat = F.cream) {
  return piece(w, d, g => {
    B(g, w, .2, d, mat, 0, .2, 0, .05);
    const n = w > 2.3 ? 3 : 2, cw = (w - .34) / n;
    for (let i = 0; i < n; i++) B(g, cw - .02, .14, d - .26, mat, -w / 2 + .17 + cw * (i + .5), .37, -.1, .05);
    B(g, w, .46, .22, mat, 0, .52, d / 2 - .11, .07);
    for (const s of [-1, 1]) B(g, .17, .34, d, mat, s * (w / 2 - .085), .44, 0, .06);
    B(g, .45, .38, .12, F.rust, -w / 2 + .5, .6, d / 2 - .3, .06).rotation.x = -.2;
    B(g, .42, .36, .12, F.stone, w / 2 - .52, .6, d / 2 - .3, .06).rotation.x = -.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, .018, .018, .1, M.brass, sx * (w / 2 - .1), .05, sz * (d / 2 - .1), 8);
  });
}
function lsofa(w, dl, mat) {
  const g = new THREE.Group();
  const s = sofa(w, .95, mat); s.position.z = dl / 2 - .475; g.add(s);
  const cl = dl - .95;
  B(g, .95, .2, cl, mat, -w / 2 + .475, .2, -.475, .05);
  B(g, .93, .14, cl - .04, mat, -w / 2 + .475, .37, -.475, .05);
  B(g, .17, .34, cl, mat, -w / 2 + .085, .44, -.475, .06);
  g.userData.fp = [w, dl]; return g;
}
function armchair(mat) {
  return piece(.85, .85, g => {
    B(g, .78, .22, .8, mat, 0, .24, 0, .06);
    B(g, .62, .13, .6, mat, 0, .41, -.06, .05);
    B(g, .78, .44, .18, mat, 0, .58, .31, .07);
    for (const s of [-1, 1]) B(g, .14, .3, .8, mat, s * .32, .46, 0, .05);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, .016, .012, .13, M.walnut, sx * .3, .065, sz * .3, 8);
  });
}
function coffeeTable(w, d, outdoor) {
  return piece(w, d, g => {
    B(g, w, .06, d, outdoor ? M.oak : M.trav, 0, .38, 0, .025);
    B(g, w * .7, .32, d * .6, outdoor ? M.oak : M.walnut, 0, .18, 0, .02);
    if (!outdoor) { B(g, .22, .05, .16, F.sand, -w * .2, .435, 0, .01); cyl(g, .07, .05, .2, M.ceramic, w * .25, .51, -d * .1, 16); }
  });
}
function roundTable(r = .5, h = .4) {
  return piece(r * 2, r * 2, g => {
    cyl(g, r, r, .05, M.marble, 0, h, 0, 40);
    cyl(g, r * .35, r * .5, h - .03, M.brass, 0, (h - .03) / 2, 0, 24);
  });
}
function tvUnit(w) {
  return piece(w, .45, g => {
    B(g, w, .42, .45, M.walnut, 0, .32, 0, .015);
    for (let i = 1; i < 4; i++) B(g, .006, .38, .01, M.black, -w / 2 + w * i / 4, .32, -.226, 0);
    B(g, 1.7, .97, .04, M.tv, 0, 1.4, .17, .01);
    B(g, .5, .08, .26, M.ceramic, -w * .3, .57, 0, .02);
    cyl(g, .06, .08, .26, M.ceramic, w * .32, .66, 0, 20);
  });
}
function bookshelf(w, h) {
  return piece(w, .36, g => {
    B(g, w, h, .04, M.walnut, 0, h / 2, .16, 0);
    for (const s of [-1, 1]) B(g, .04, h, .36, M.walnut, s * (w / 2 - .02), h / 2, 0, 0);
    const n = 5;
    for (let i = 0; i <= n; i++) B(g, w, .03, .36, M.walnut, 0, .05 + i * (h - .1) / n, 0, 0);
    const cols = [F.navy, F.rust, F.sand, F.sage, F.stone, F.cream];
    for (let i = 0; i < n; i++) {
      let x = -w / 2 + .1; const y = .065 + i * (h - .1) / n;
      while (x < w / 2 - .3) {
        if (R() < .25) { x += .2 + R() * .2; if (R() < .5) cyl(g, .05, .06, .18, M.ceramic, x, y + .09, 0, 12); x += .15; continue; }
        const bw = .03 + R() * .03, bh = .22 + R() * .12;
        B(g, bw, bh, .22, cols[R() * 6 | 0], x, y + bh / 2, .02, 0); x += bw + .004;
      }
    }
  });
}
function floorLamp() {
  return piece(.4, .4, g => {
    cyl(g, .16, .18, .04, M.marble, 0, .02, 0, 24);
    cyl(g, .012, .012, 1.6, M.brass, 0, .82, 0, 8);
    add(g, new THREE.TorusGeometry(.55, .012, 8, 32, Math.PI), M.brass, .55, 1.64, 0);
    add(g, new THREE.SphereGeometry(.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.shade, 1.1, 1.46, 0, false);
    add(g, new THREE.SphereGeometry(.05, 12, 8), M.bulb, 1.1, 1.44, 0, false);
  });
}
function plant(h = 1.6) {
  return piece(.55, .55, g => {
    cyl(g, .24, .18, .5, M.pot, 0, .25, 0, 24);
    cyl(g, .012, .015, h - .5, M.walnut, 0, .5 + (h - .5) / 2, 0, 6);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const y = .7 + (h - .7) * (i / n), a = i * 2.4, r = .18 + .18 * Math.sin(i / n * Math.PI);
      const m = add(g, new THREE.IcosahedronGeometry(.18 + R() * .1, 1), i % 2 ? M.leaf : M.leaf2, Math.cos(a) * r, y, Math.sin(a) * r);
      m.scale.set(1, .7, 1.2);
    }
  });
}
function tree(h = 3, outdoor) {
  return piece(.8, .8, g => {
    B(g, .8, .55, .8, outdoor ? M.concrete : M.pot, 0, .275, 0, .03);
    cyl(g, .05, .08, h * .6, M.walnut, 0, .55 + h * .3, 0, 8);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, r = .25 + R() * .45, y = .55 + h * (.55 + R() * .45);
      add(g, new THREE.IcosahedronGeometry(.28 + R() * .18, 1), i % 2 ? M.leaf : M.leaf2, Math.cos(a) * r, y, Math.sin(a) * r).scale.set(1.2, .8, 1.2);
    }
  });
}
function kitchenRun(len) {
  return piece(len, .66, g => {
    const fr = .9, L = len - fr, x0 = -len / 2;
    B(g, L, .78, .62, M.walnut, x0 + L / 2, .47, 0, .006);
    B(g, L, .08, .56, M.black, x0 + L / 2, .04, -.02, 0);
    B(g, L + .02, .04, .66, M.marble, x0 + L / 2, .88, 0, .006);
    const ndoor = Math.round(L / .6);
    for (let i = 1; i < ndoor; i++) B(g, .005, .74, .01, M.black, x0 + L * i / ndoor, .47, -.311, 0);
    B(g, L - .1, .012, .012, M.brass, x0 + L / 2, .8, -.32, 0);
    B(g, L, .62, .02, M.marble, x0 + L / 2, 1.21, .32, 0);
    B(g, L, .66, .36, M.walnut, x0 + L / 2, 1.9, .15, .006);
    B(g, L - .02, .02, .3, M.glow, x0 + L / 2, 1.56, .14, 0, false);
    B(g, .6, .02, .42, M.steel, x0 + L * .3, .895, -.02, 0);
    cyl(g, .012, .012, .3, M.brass, x0 + L * .3, 1.04, .22, 8);
    B(g, .02, .02, .18, M.brass, x0 + L * .3, 1.18, .14, 0);
    B(g, .78, .008, .52, M.tv, x0 + L * .72, .9, -.02, 0);
    B(g, fr, 2.4, .66, M.walnut, len / 2 - fr / 2, 1.2, 0, .006);
    B(g, .01, 2.3, .01, M.black, len / 2 - fr / 2, 1.2, -.331, 0);
    for (const s of [-1, 1]) B(g, .012, .8, .02, M.brass, len / 2 - fr / 2 + s * .05, 1.15, -.34, 0);
  });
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
    B(g, w - .1, .86, d - .1, M.walnut, 0, .43, 0, .006);
    B(g, w + .02, .05, d + .02, M.marble, 0, .9, 0, .01);
    for (const s of [-1, 1]) B(g, .05, .9, d + .02, M.marble, s * (w / 2 - .015), .45, 0, .005);
    for (let i = 0; i < stools; i++) { const s = stool(); s.position.set(-w / 2 + w * (i + .5) / stools, 0, -d / 2 - .38); g.add(s); }
    cyl(g, .12, .09, .12, M.ceramic, w * .3, .985, .1, 20);
    for (let i = 0; i < 3; i++) add(g, new THREE.SphereGeometry(.04, 10, 8), std({ color: [0xf2b134, 0xd8552e, 0x9fbd5a][i], roughness: .5 }), w * .3 + (i - 1) * .05, 1.06, .1);
  });
}
function chair(mat = F.sand) {
  const g = new THREE.Group();
  B(g, .46, .07, .46, mat, 0, .46, 0, .03);
  B(g, .46, .44, .06, mat, 0, .72, .21, .03).rotation.x = .12;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, .014, .012, .43, M.walnut, sx * .19, .215, sz * .19, 6);
  return g;
}
function dining(w, d, n, outdoor) {
  return piece(w + .7, d + 1.1, g => {
    B(g, w, .05, d, outdoor ? M.oak : M.walnut, 0, .75, 0, .02);
    for (const s of [-1, 1]) B(g, .06, .72, d * .7, outdoor ? M.metal : M.walnut, s * (w / 2 - .25), .36, 0, .01);
    const per = Math.min(n, 6) / 2;
    for (let i = 0; i < per; i++) {
      const x = -w / 2 + w * (i + .5) / per;
      const a = chair(outdoor ? F.white : F.sand); a.position.set(x, 0, -d / 2 - .3); a.rotation.y = Math.PI; g.add(a);
      const b = chair(outdoor ? F.white : F.sand); b.position.set(x, 0, d / 2 + .3); g.add(b);
    }
    if (n >= 8) for (const s of [-1, 1]) { const c = chair(F.taupe); c.position.set(s * (w / 2 + .32), 0, 0); c.rotation.y = s * Math.PI / 2; g.add(c); }
    if (!outdoor) { cyl(g, .1, .07, .28, M.ceramic, 0, .92, 0, 20); for (let i = 0; i < 5; i++) add(g, new THREE.SphereGeometry(.05, 8, 6), M.leaf2, (R() - .5) * .14, 1.1 + R() * .1, (R() - .5) * .14); }
  });
}
function bed(w = 1.6, len = 2.15) {
  return piece(w + 1.0, len + .12, g => {
    const zc = -.06;
    B(g, w + .08, .3, len, F.taupe, 0, .2, zc, .04);
    B(g, w, .22, len - .08, F.white, 0, .46, zc, .06);
    B(g, w + .06, .07, len * .66, F.linen, 0, .6, zc - len * .17, .05);
    B(g, w + .1, .035, .5, F.sand, 0, .65, zc - len / 2 + .45, .015);
    const np = w > 1.5 ? 2 : 1;
    for (let i = 0; i < np; i++) for (let k = 0; k < 2; k++) {
      const x = np === 1 ? 0 : (i - .5) * w * .5;
      const p = B(g, np === 1 ? .9 : .66, .17, .38, k ? F.stone : F.white, x, .68 + k * .06, zc + len / 2 - .32 + k * .06, .07); p.rotation.x = -.35 - k * .25;
    }
    B(g, w + .7, 1.3, .1, F.stone, 0, .85, len / 2 + .01, .04);
    B(g, w + .9, .08, .14, M.walnut, 0, 1.54, len / 2, .01);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + .27);
      B(g, .45, .38, .4, M.walnut, x, .36, len / 2 - .22, .015);
      cyl(g, .07, .09, .3, M.ceramic, x, .7, len / 2 - .24, 16);
      cyl(g, .16, .2, .22, M.shade, x, .95, len / 2 - .24, 24);
    }
  });
}
function bench(w) { return piece(w, .45, g => { B(g, w, .14, .45, F.sand, 0, .43, 0, .05); for (const s of [-1, 1]) B(g, .05, .36, .4, M.walnut, s * (w / 2 - .08), .18, 0, .01); }); }
function wardrobe(w) {
  return piece(w, .62, g => {
    B(g, w, 2.5, .62, M.walnut, 0, 1.25, 0, .006);
    const n = Math.max(2, Math.round(w / .6));
    for (let i = 1; i < n; i++) B(g, .006, 2.42, .01, M.black, -w / 2 + w * i / n, 1.25, -.311, 0);
    for (let i = 0; i < n; i++) B(g, .015, .5, .03, M.brass, -w / 2 + w * (i + .5) / n + (i % 2 ? -.24 : .24) * (w / n) / .6 * .25, 1.15, -.33, 0);
  });
}
function desk(w) {
  return piece(w, .65, g => {
    B(g, w, .04, .6, M.walnut, 0, .75, 0, .01);
    for (const s of [-1, 1]) B(g, .04, .73, .55, M.walnut, s * (w / 2 - .03), .365, 0, .005);
    cyl(g, .07, .09, .02, M.brass, w * .3, .78, .12, 16); cyl(g, .008, .008, .38, M.brass, w * .3, .97, .12, 6); cyl(g, .1, .13, .14, M.shade, w * .3, 1.18, .08, 20);
    B(g, .32, .22, .02, M.tv, -w * .1, .9, .18, .005).rotation.x = -.2;
    const c = chair(F.navy); c.position.set(0, 0, -.55); c.rotation.y = Math.PI; g.add(c);
  });
}
function consoleT(w) {
  return piece(w, .36, g => {
    B(g, w, .04, .36, M.walnut, 0, .82, 0, .01);
    for (const s of [-1, 1]) B(g, .04, .8, .3, M.brass, s * (w / 2 - .04), .4, 0, .005);
    cyl(g, .08, .05, .34, M.ceramic, w * .25, 1.01, 0, 18);
    for (let i = 0; i < 4; i++) add(g, new THREE.SphereGeometry(.05, 8, 6), M.leaf2, w * .25 + (R() - .5) * .12, 1.24 + R() * .1, (R() - .5) * .12);
    B(g, .26, .06, .2, F.sand, -w * .2, .87, 0, .01);
  });
}
function vanity(w) {
  return piece(w, .5, g => {
    B(g, w, .42, .5, M.walnut, 0, .62, 0, .01);
    B(g, w + .02, .04, .52, M.marble, 0, .85, 0, .006);
    const n = w > 1.5 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 0 : (i - .5) * w * .5;
      cyl(g, .2, .15, .13, M.ceramic, x, .935, -.02, 28);
      cyl(g, .01, .01, .3, M.brass, x, 1.02, .2, 8); B(g, .02, .02, .14, M.brass, x, 1.16, .14, 0);
      B(g, Math.min(.85, w / n - .15), 1.0, .03, M.mirror, x, 1.65, .235, .01);
      B(g, Math.min(.85, w / n - .15) + .06, 1.06, .01, M.glow, x, 1.65, .25, 0, false);
    }
  });
}
function bathtub() {
  return piece(1.75, .82, g => {
    B(g, 1.75, .58, .82, M.ceramic, 0, .29, 0, .2);
    B(g, 1.5, .06, .6, M.water, 0, .53, 0, .2);
    cyl(g, .015, .015, .95, M.brass, -.95, .475, 0, 8);
    B(g, .2, .03, .03, M.brass, -.86, .93, 0, 0);
  });
}
function shower(w, d) {
  return piece(w, d, g => {
    B(g, w, .04, d, M.trav, 0, .02, 0, .005);
    B(g, w, 2.0, .015, M.glass, 0, 1.04, -d / 2 + .01, 0, false);
    B(g, .015, 2.0, d * .6, M.glass, -w / 2 + .01, 1.04, -d * .2, 0, false);
    cyl(g, .012, .012, 2.0, M.brass, w / 2 - .12, 1.1, d / 2 - .05, 8);
    cyl(g, .14, .14, .02, M.brass, w / 2 - .3, 2.12, d / 2 - .25, 24);
    B(g, .2, .02, .02, M.brass, w / 2 - .2, 2.12, d / 2 - .2, 0);
  });
}
function toilet() {
  return piece(.4, .56, g => {
    B(g, .38, .3, .52, M.ceramic, 0, .42, -.02, .14);
    B(g, .36, .04, .48, M.ceramic, 0, .59, -.03, .1);
    B(g, .24, .16, .01, M.steel, 0, 1.05, .27, .01);
  });
}
function bistro() {
  return piece(1.6, 1.0, g => {
    cyl(g, .36, .36, .03, M.marble, 0, .74, 0, 28); cyl(g, .025, .025, .72, M.metal, 0, .36, 0, 8); cyl(g, .22, .24, .02, M.metal, 0, .01, 0, 20);
    for (const s of [-1, 1]) { const c = chair(F.white); c.position.set(s * .62, 0, 0); c.rotation.y = s * Math.PI / 2; g.add(c); }
  });
}
function lounger() {
  return piece(.72, 2.0, g => {
    B(g, .68, .06, 1.95, M.oak, 0, .3, 0, .01);
    B(g, .64, .07, 1.3, F.white, 0, .37, -.3, .03);
    const back = B(g, .64, .07, .65, F.white, 0, .55, .62, .03); back.rotation.x = .75;
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) B(g, .04, .28, .04, M.oak, sx * .3, .14, sz * .88, 0);
  });
}
function outdoorSofa(w) {
  return piece(w, .9, g => {
    B(g, w, .32, .9, M.oak, 0, .2, 0, .02);
    B(g, w - .1, .14, .7, F.white, 0, .43, -.05, .05);
    B(g, w - .1, .4, .16, F.white, 0, .62, .34, .06);
    for (const s of [-1, 1]) B(g, .08, .3, .9, M.oak, s * (w / 2 - .04), .5, 0, .01);
    B(g, .42, .36, .12, F.navy, -w / 2 + .5, .66, .2, .06).rotation.x = -.2;
  });
}
function planter(w, big) {
  return piece(w, .5, g => {
    B(g, w, .55, .5, M.concrete, 0, .275, 0, .02);
    for (let i = 0; i < (big ? 9 : 6); i++) add(g, new THREE.IcosahedronGeometry(.16 + R() * .14, 1), i % 2 ? M.leaf : M.leaf2, (R() - .5) * (w - .2), .6 + R() * (big ? .6 : .35), (R() - .5) * .25).scale.set(1, 1.4, 1);
  });
}

/* ------------------------------------------------------------------ kurulum */
const root = new THREE.Group(); scene.add(root);
const LV = [new THREE.Group(), new THREE.Group()]; root.add(LV[0], LV[1]);
const ABOVE = new THREE.Group(); scene.add(ABOVE);            // üst katların balkonları: kuş bakışında gizlenir
const COL = [];                                                  // çarpışma doğruları {lv, ax, az, bx, bz, th}
const ROOMS = [];
const LIGHTS = [];
const seg = (lv, ax, az, bx, bz, th = .02) => COL.push({ lv, ax, az, bx, bz, th });
function boxCol(lv, x, z, w, d) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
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
  m.castShadow = m.receiveShadow = true; LV[lv].add(m); return m;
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
    if (o.type === 'door') {
      wallBox(lv, horiz, c, o.a, o.b, 2.2, hgt, t);
      frameBox(lv, horiz, c, o.a - .04, o.a, 0, 2.24, t + .03, M.walnut); frameBox(lv, horiz, c, o.b, o.b + .04, 0, 2.24, t + .03, M.walnut);
      frameBox(lv, horiz, c, o.a - .04, o.b + .04, 2.2, 2.25, t + .03, M.walnut);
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
    if (collide && item.userData.fp) {
      const [w, d] = item.userData.fp, q = ((Math.round(r / 90) % 2) + 2) % 2;
      if (Math.abs(r % 90) < 1) boxCol(lv, x, z, q ? d : w, q ? w : d);
      else { const s = Math.max(w, d) * .75; boxCol(lv, x, z, s, s); }
    }
    return item;
  },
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
  PLAN.furnish(P);
  for (const l of LIGHTS) l.userData.base = l.intensity;
}
build();

/* ------------------------------------------------------------------ çevre: kule, deniz, dağlar */
const floorH = 3.4;
const seaY = -(KAT * floorH + 8);
{
  const W = PLAN.W, D = PLAN.D;
  // alt katların balkonları ve camları: kulenin parçası olduğunu hissettirir
  const nBelow = Math.min(KAT - 1, 14), nAbove = PLAN.top ? 0 : Math.min(27 - KAT - (PLAN.duplex ? 1 : 0), 6);
  const darkGlass = std({ color: 0x2c3140, roughness: .08, metalness: .6 });
  const warmWin = std({ color: 0x3a3040, emissive: 0xffb36a, emissiveIntensity: .25, roughness: .2 });
  for (let k = -nBelow; k <= nAbove; k++) {
    if (k === 0 || (PLAN.duplex && k === 1)) continue;
    const y = k * floorH, grp = k > 0 ? ABOVE : scene;
    const sl = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, .3, 2.6), M.slab); sl.position.set(W / 2, y - .15, -1.3); grp.add(sl);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(W, floorH - .3, .1), (k * 7 + KAT) % 3 ? darkGlass : warmWin); gl.position.set(W / 2, y + (floorH - .3) / 2, 0); grp.add(gl);
    const rl = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.2, 1.05), M.glassRail); rl.position.set(W / 2, y + .55, -2.6); grp.add(rl);
    const sideW = new THREE.Mesh(new THREE.BoxGeometry(.4, floorH, D), M.slab); sideW.position.set(-.2, y + floorH / 2 - .3, D / 2); grp.add(sideW);
    const sideE = sideW.clone(); sideE.position.x = W + .2; grp.add(sideE);
    const backW = new THREE.Mesh(new THREE.BoxGeometry(W + .8, floorH, .4), M.slab); backW.position.set(W / 2, y + floorH / 2 - .3, D + .2); grp.add(backW);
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
  const land = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3000), std({ color: 0x55603f, roughness: 1 })); land.rotation.x = -Math.PI / 2; land.position.set(0, seaY + .6, 1540); scene.add(land);
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(6000, 40), std({ color: 0xd8c3a0, roughness: 1 })); beach.rotation.x = -Math.PI / 2; beach.position.set(0, seaY + .4, 30); scene.add(beach);
  const palmM = std({ color: 0x2f3a28, roughness: 1 }), trunkM = std({ color: 0x5a4636, roughness: 1 });
  for (let i = 0; i < 70; i++) {
    const x = -900 + R() * 1800, z = 30 + R() * 90, hh = 7 + R() * 6;
    if (x > -20 && x < PLAN.W + 20 && z < 70) continue;
    add(scene, new THREE.CylinderGeometry(.18, .3, hh, 5), trunkM, x, seaY + hh / 2, z, false);
    const top = add(scene, new THREE.IcosahedronGeometry(2.2, 0), palmM, x, seaY + hh, z, false); top.scale.y = .45;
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
      const a = -Math.PI * .5 + Math.PI * (i / n), sx = Math.sin(a) * 1600, sz = Math.cos(a) * 1600 + 200;
      const hh = 120 + 90 * Math.sin(i * .11 + 2) * Math.sin(i * .043 + 1) + 40 * Math.sin(i * .31);
      pos.push(sx, seaY, sz, sx, seaY + hh, sz);
      if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x5e5a4c, side: THREE.DoubleSide, fog: true })));
    const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({ color: 0xe9e1d6, roughness: .9 }), 700);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i < 700; i++) {
      const x = (R() - .5) * 2400, z = 260 + Math.pow(R(), .7) * 1200;
      ps.set(x, seaY + 2 + (z - 260) * .07, z); sc.set(5 + R() * 5, 3.5 + R() * 2.5, 5 + R() * 5); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 3);
      m4.compose(ps, q, sc); houses.setMatrixAt(k++, m4);
    }
    houses.count = k; scene.add(houses);
  }
  ridge(3800, 330, 0x6e5878, 4.1);
  // ufukta birkaç tekne
  const boatM = std({ color: 0xf4efe8, roughness: .6 });
  for (let i = 0; i < 9; i++) { const b = add(scene, new THREE.BoxGeometry(6 + R() * 8, 1.4, 2.2), boatM, -700 + R() * 1400, seaY + .5, -300 - R() * 1400, false); b.rotation.y = R() * 3; }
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
const PR = .26, EYE = 1.62;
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
function updateLevel(p) {
  const sy = stairY(p.x, p.z);
  if (sy !== null) { p.y = sy; p.lv = sy > LH / 2 ? 1 : 0; }
  else p.y = levelY[p.lv];
}
// boş, çarpışmasız bir nokta (oda çiplerinde ışınlanmak için)
function freeSpot(r) {
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; let best = null, bd = 1e9;
  for (let x = r.x0 + .5; x <= r.x1 - .5; x += .25) for (let z = r.z0 + .5; z <= r.z1 - .5; z += .25) {
    let ok = true;
    for (const s of COL) {
      if (s.lv !== r.lv) continue;
      const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1e-9, t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / l2, 0, 1);
      if (Math.hypot(x - s.ax - dx * t, z - s.az - dz * t) < PR + s.th + .12) { ok = false; break; }
    }
    if (ok && stairY(x, z) === null) { const d = Math.hypot(x - cx, z - cz); if (d < bd) { bd = d; best = [x, z]; } }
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
  mode = m;
  body.classList.toggle('bird', m === 'bird');
  body.classList.toggle('walk', m === 'walk');
  ABOVE.visible = m !== 'bird';
  body.classList.toggle('rooms', m === 'bird' && innerHeight > 640 && innerWidth > 700);
  if (m === 'bird') { LV[1].visible = true; levelBtns.forEach(b => b.classList.toggle('on', b.dataset.lv === '1')); }
  showHint();
}
function goWalk(x, z, yaw, lv = 0) {
  birdPose(poseA);
  player.x = x; player.z = z; player.lv = lv; player.yaw = yaw; player.pitch = -.04; updateLevel(player);
  walkPose(poseB);
  trans = { t: 0, dur: reduce ? .01 : 2.0, a: { pos: poseA.pos.clone(), q: poseA.q.clone() }, b: { pos: poseB.pos.clone(), q: poseB.q.clone() }, to: 'walk' };
  LV[1].visible = true; ABOVE.visible = true;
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
    if (drag.moved < 6 && mode === 'walk' && canLock && !locked && e.pointerType === 'mouse') { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (_) {} }
  }
};
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { if (mode === 'bird') { e.preventDefault(); bird.rad = clamp(bird.rad * (1 + Math.sign(e.deltaY) * .08), 6, 80); idle = 0; } }, { passive: false });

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
  else if (mobile) h = '<b>Sol daire</b>: yürü · <b>Ekranı sürükle</b>: etrafına bak';
  else h = locked ? '<b>W A S D</b>: yürü · <b>Fare</b>: bak · <b>Shift</b>: koş · <b>Esc</b>: imleç' : '<b>Ekrana tıkla</b>, sonra <b>W A S D</b> ile yürü, fareyle bak<br>Ya da sürükleyerek bak, ok tuşlarıyla yürü';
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
function step(dt) {
  if (trans) {
    trans.t = Math.min(1, trans.t + dt / trans.dur);
    const k = ease(trans.t);
    camera.position.lerpVectors(trans.a.pos, trans.b.pos, k);
    // kuş bakışından inerken önce dairenin üstünde kısa bir kavis çiz
    if (trans.to === 'walk' && !trans.after) camera.position.y += Math.sin(k * Math.PI) * 2.5;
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
  const l = Math.hypot(fx, fz);
  if (l > .05) {
    const sp = (keys.ShiftLeft || keys.ShiftRight ? 3.2 : 1.7) * Math.min(1, l), nx = fx / Math.max(1, l), nz = fz / Math.max(1, l);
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
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  step(dt);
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
setMode('bird');
try { ABOVE.visible = true; renderer.compile(scene, camera); ABOVE.visible = false; } catch (_) {}   // gölgeler ilk yürüyüşte takılmasın
requestAnimationFrame(t => { last = t; frame(t); setTimeout(() => $('#load').classList.add('gone'), 250); });
window.__daire = { player, PLAN, COL, setMode, goWalk, enterHome, bird, birdIntro, camera, renderer, scene, flyTo, freeSpot, ROOMS, get mode() { return mode; } };
