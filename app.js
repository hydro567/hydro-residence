/* Hydro Residence — kat seçici
   Sahne 1600x900 mantıksal birimde çizilir, ekrana "cover" ölçeğiyle oturur.
   img/kule (jpg ya da webp) varsa fotoğraf kullanılır; yoksa kule canvas'a çizilir. */
(() => {
  'use strict';

  const W = 1600, H = 900;
  let FLOORS = 32, MIN = 4, MAX = 32;   // çizim modu: 1-3 lobi/spa, 4-32 daire (fotoğrafta değişir)
  const BASE = 600, FH = 15, HZ = 668;
  let TX = 800;

  /* Kule fotoğrafının ölçüleri (img/kule.webp, 1376x768 piksel üzerinden ölçüldü).
     balconies: alttan üste her balkon çizgisinin y'si; iki çizgi arası bir kat.
     cx: kule ekseni, hw(k): k. katın yarı genişliği (kule ortada inceliyor). */
  const PHOTO = {
    srcs: ['img/kule.jpg', 'img/kule.webp'], w: 1376, h: 768,
    balconies: [552, 535, 518, 501, 484, 467, 450, 433, 416, 399, 382, 365, 348, 330, 313, 296, 279, 262, 246, 229, 212, 195, 179, 162, 145, 128, 109, 89],
    // balkonlar yuvarlak halka: fotoğrafta elips yayı + kulenin burgusundan gelen eğim.
    // her çizgi için [a, b, s]: y = balkon + a + b*(dx/100) + s*(1 - sqrt(1 - (dx/100)^2)), dx = eksenden uzaklık (px).
    // Fotoğraftaki her balkon çizgisi piksel piksel takip edilip bu modele uyduruldu, katlar arasında yumuşatıldı.
    arc: [[0.33, -0.16, 0.41], [-0.27, -0.29, 1.12], [-0.31, -0.42, 1.77], [-0.33, -0.44, 2.28], [-0.39, -0.3, 2.94], [-0.44, -0.03, 3.72], [-0.5, 0.28, 4.32], [-0.34, 0.54, 4.6], [-0.35, 0.8, 5.43], [-0.35, 1.11, 6.77], [-0.35, 1.44, 8.21], [-0.41, 1.75, 9.41], [-0.35, 2.07, 10.1], [0.57, 2.12, 11.95], [0.53, 1.75, 15.46], [0.41, 1.14, 19.65], [0.18, 0.29, 23.96], [0.16, -0.55, 26.65], [-0.66, -1.18, 26.57], [-0.3, -1.65, 24.56], [-0.05, -2.13, 22.09], [0.37, -2.72, 19.83], [-0.32, -3.26, 18.13], [-0.16, -3.66, 16.29], [0.05, -4.01, 14.02], [0.19, -4.21, 12.88], [0.27, -4.14, 12.51], [-0.07, -4.17, 12.05]],
    cx: 689, hw: k => 87 - 14 * Math.sin(Math.PI * (k - 1) / 26),
    min: 1,
    // balkon plakasının eksenden sol ve sağ ucu (px), her balkon çizgisi için; fotoğraftan ölçüldü
    slab: [[103, 89], [101, 87], [98, 86], [97, 84], [97, 83], [96, 83], [87, 82], [86, 82], [86, 82], [83, 82], [80, 83], [78, 84], [77, 84], [77, 82], [77, 80], [77, 78], [78, 77], [79, 77], [81, 77], [82, 79], [84, 80], [85, 81], [87, 82], [88, 84], [90, 86], [91, 87], [91, 90], [91, 91]],
    balcUpTo: 23,   // bu kata kadar seçili katın balkonu da ışıldar
  };
  // fotoğraf pikselinden sahne birimine (object-fit: cover ile aynı hesap)
  const pS = () => Math.max(W / PHOTO.w, H / PHOTO.h);
  const pX = x => (W - PHOTO.w * pS()) / 2 + x * pS();
  const pY = y => (H - PHOTO.h * pS()) / 2 + y * pS();

  // ilk açılabilen görseli bul (önce .jpg, sonra .webp)
  const firstOk = list => list.reduce((p, src) => p.then(found => found || new Promise(res => {
    const im = new Image(); im.onload = () => res(src); im.onerror = () => res(null); im.src = src;
  })), Promise.resolve(null));

  const $ = s => document.querySelector(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------------- yay (Apple: damping + response) ---------------- */
  class Spring {
    constructor(x, damping = 1, response = .4) { this.x = x; this.t = x; this.v = 0; this.set(damping, response); }
    set(d, r) { this.k = (2 * Math.PI / r) ** 2; this.c = 4 * Math.PI * d / r; }
    step(h) { const a = -this.k * (this.x - this.t) - this.c * this.v; this.v += a * h; this.x += this.v * h; }
    get done() { return Math.abs(this.x - this.t) < 1e-3 && Math.abs(this.v) < 1e-3; }
  }
  const num = new Spring(16, 1, .35);
  const knob = new Spring(16, 1, .35);
  const zoom = new Spring(0, 1, .9);
  const springs = [num, knob, zoom];
  const to = (s, t, d, r) => { if (d != null) s.set(d, r); s.t = t; kick(); };

  /* ---------------- veri ---------------- */
  function unit(f) {
    let u;
    if (f >= MAX - 1) u = { type: 'Çatı katı', rooms: '5+1', m2: 420 + (f - MAX + 1) * 40, base: 68e6, letter: 'P' };
    else if (f >= MAX - 5) u = { type: 'Dubleks', rooms: '4+1', m2: 265, base: 36e6, letter: 'D' };
    else if (f >= Math.round(MAX * .5)) u = { type: 'Üç yatak odalı', rooms: '3+1', m2: 192, base: 23e6, letter: 'C' };
    else if (f >= Math.round(MAX * .29)) u = { type: 'İki yatak odalı', rooms: '2+1', m2: 136, base: 15.5e6, letter: 'B' };
    else u = { type: 'Tek yatak odalı', rooms: '1+1', m2: 82, base: 9.4e6, letter: 'A' };
    u.price = u.base * (1 + (f - MIN) * 0.012);
    u.view = f < MAX * .38 ? 'Marina ve bahçe' : f < MAX * .7 ? 'Açık deniz' : '180° deniz ve dağ';
    return u;
  }
  const money = p => (p / 1e6).toFixed(1).replace('.', ',') + ' milyon ₺';

  /* ---------------- daire planları -------------
     Ölçekli değil, şematik: odalar 0-1 arası oranla yerleştirilir (100x64 birimlik plan).
     m: net alan (m²). Sol duvar deniz cephesi, giriş holün alt duvarında. */
  const PLANS = {
    '1+1': [
      { n: 'Salon', m: 27, x: 0, y: 0, w: .58, h: 1 },
      { n: 'Yatak odası', m: 15, x: .58, y: 0, w: .42, h: .44 },
      { n: 'Mutfak', m: 8, x: .58, y: .44, w: .42, h: .22 },
      { n: 'Banyo', m: 6, x: .58, y: .66, w: .42, h: .17 },
      { n: 'Hol', m: 7, x: .58, y: .83, w: .42, h: .17 },
    ],
    '2+1': [
      { n: 'Salon', m: 34, x: 0, y: 0, w: .46, h: 1 },
      { n: 'Mutfak', m: 11, x: .46, y: 0, w: .24, h: .30 },
      { n: 'Giyinme', m: 6, x: .46, y: .30, w: .24, h: .20 },
      { n: 'Banyo', m: 6, x: .46, y: .50, w: .24, h: .18 },
      { n: 'Hol', m: 10, x: .46, y: .68, w: .24, h: .32 },
      { n: 'Ebeveyn odası', m: 22, x: .70, y: 0, w: .30, h: .55 },
      { n: 'Yatak odası', m: 16, x: .70, y: .55, w: .30, h: .45 },
    ],
    '3+1': [
      { n: 'Salon', m: 40, x: 0, y: 0, w: .42, h: 1 },
      { n: 'Mutfak', m: 14, x: .42, y: 0, w: .22, h: .28 },
      { n: 'Banyo', m: 7, x: .42, y: .28, w: .22, h: .16 },
      { n: 'Duş', m: 5, x: .42, y: .44, w: .22, h: .20 },
      { n: 'Hol', m: 13, x: .42, y: .64, w: .22, h: .36 },
      { n: 'Ebeveyn odası', m: 24, x: .64, y: 0, w: .36, h: .36 },
      { n: 'Yatak odası 1', m: 18, x: .64, y: .36, w: .36, h: .32 },
      { n: 'Yatak odası 2', m: 17, x: .64, y: .68, w: .36, h: .32 },
    ],
    '4+1': [
      { n: 'Salon', m: 52, x: 0, y: 0, w: .38, h: 1 },
      { n: 'Mutfak', m: 16, x: .38, y: 0, w: .24, h: .24 },
      { n: 'Giyinme', m: 9, x: .38, y: .24, w: .24, h: .16 },
      { n: 'Banyo', m: 7, x: .38, y: .40, w: .24, h: .14 },
      { n: 'Duş', m: 6, x: .38, y: .54, w: .24, h: .14 },
      { n: 'Hol', m: 18, x: .38, y: .68, w: .24, h: .32 },
      { n: 'Ebeveyn odası', m: 28, x: .62, y: 0, w: .38, h: .28 },
      { n: 'Yatak odası 1', m: 21, x: .62, y: .28, w: .38, h: .24 },
      { n: 'Yatak odası 2', m: 20, x: .62, y: .52, w: .38, h: .24 },
      { n: 'Yatak odası 3', m: 19, x: .62, y: .76, w: .38, h: .24 },
    ],
    '5+1': [
      { n: 'Salon', m: 70, x: 0, y: 0, w: .34, h: 1 },
      { n: 'Mutfak', m: 22, x: .34, y: 0, w: .24, h: .22 },
      { n: 'Giyinme', m: 12, x: .34, y: .22, w: .24, h: .14 },
      { n: 'Banyo', m: 9, x: .34, y: .36, w: .24, h: .13 },
      { n: 'Duş', m: 8, x: .34, y: .49, w: .24, h: .13 },
      { n: 'Hol', m: 26, x: .34, y: .62, w: .24, h: .38 },
      { n: 'Ebeveyn odası', m: 34, x: .58, y: 0, w: .42, h: .24 },
      { n: 'Yatak odası 1', m: 22, x: .58, y: .24, w: .42, h: .19 },
      { n: 'Yatak odası 2', m: 21, x: .58, y: .43, w: .42, h: .19 },
      { n: 'Yatak odası 3', m: 20, x: .58, y: .62, w: .42, h: .19 },
      { n: 'Yatak odası 4', m: 19, x: .58, y: .81, w: .42, h: .19 },
    ],
  };
  const PLAN_NOTE = { '4+1': 'Dubleks · alt kat planı', '5+1': 'Çatı katı · alt kat planı' };

  /* ---------------- geometri ---------------- */
  const fw = f => 116 + 38 * Math.sin(clamp(f / FLOORS, 0, 1) * Math.PI * .95 + .12);
  const fcx = f => TX + 8 * Math.sin(f * .2 - 1);
  let photoMode = false;
  function rect(f) {
    if (photoMode) {
      const B = PHOTO.balconies, yb = B[f - 1], yt = B[f], hw = PHOTO.hw(f);
      const x = pX(PHOTO.cx - hw), y = pY(yt);
      return { x, y, w: pX(PHOTO.cx + hw) - x, h: pY(yb) - y };
    }
    const w = fw(f);
    return { x: fcx(f) - w / 2, y: BASE - f * FH, w, h: FH };
  }
  // balkon çizgisinin eksenden dx uzaklıktaki sapması (fotoğraf pikseli), shader'daki arc() ile aynı
  const arcY = (dx, k) => { const u = clamp(dx / 100, -.999, .999); return k[0] + k[1] * u + k[2] * (1 - Math.sqrt(1 - u * u)); };
  // f. katın eksenden dx uzaklıktaki üst ve alt sınırı (fotoğraf pikseli)
  const floorSpan = (f, dx) => [PHOTO.balconies[f] + arcY(dx, PHOTO.arc[f]), PHOTO.balconies[f - 1] + arcY(dx, PHOTO.arc[f - 1])];

  function hit(sx, sy) {
    if (photoMode) {   // kavisli balkonlara göre: kulenin kenarında da doğru kat seçilir
      const ix = (sx - pX(0)) / pS(), iy = (sy - pY(0)) / pS(), dx = ix - PHOTO.cx;
      for (let f = MIN; f <= FLOORS; f++) {
        if (Math.abs(dx) > PHOTO.hw(f) + 20) continue;
        const [top, bot] = floorSpan(f, dx);
        if (iy >= top && iy < bot) return f;
      }
      return 0;
    }
    for (let f = MIN; f <= FLOORS; f++) {
      const r = rect(f);
      if (sy >= r.y && sy < r.y + r.h && sx > r.x - 22 && sx < r.x + r.w + 22) return f;
    }
    return 0;
  }

  /* ---------------- durum ---------------- */
  let sel = 16, hover = 0, dragging = false, trackW = 0;
  const glow = new Float32Array(FLOORS + 2);
  let fit = { s: 1, ox: 0, oy: 0, vw: 0, vh: 0 };

  /* ---------------- çizim ---------------- */
  const canvas = $('#canvas'), ctx = canvas.getContext('2d');
  let K = 1, bgC, fgC, towerC, tctx;
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const lights = [];
  { const R = rng(1907); for (let f = 0; f <= FLOORS + 1; f++) { const a = []; for (let i = 0; i < 26; i++) a.push(R()); lights.push(a); } }

  function layer() { const c = document.createElement('canvas'); c.width = W * K; c.height = H * K; const x = c.getContext('2d'); x.setTransform(K, 0, 0, K, 0, 0); return [c, x]; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }

  function ridge(c, base, amp, seed, col) {
    const R = rng(seed), p = [R() * 6, R() * 6, R() * 6];
    c.beginPath(); c.moveTo(0, HZ);
    for (let x = 0; x <= W; x += 6) {
      const n = Math.sin(x * .004 + p[0]) * .5 + Math.sin(x * .011 + p[1]) * .3 + Math.sin(x * .031 + p[2]) * .12;
      c.lineTo(x, base - amp * (.5 + .5 * n));
    }
    c.lineTo(W, HZ); c.closePath(); c.fillStyle = col; c.fill();
  }

  function drawBg(c) {
    let g = c.createLinearGradient(0, 0, 0, HZ);
    g.addColorStop(0, '#29234a'); g.addColorStop(.33, '#56498a'); g.addColorStop(.6, '#a684b4');
    g.addColorStop(.84, '#e8a9a7'); g.addColorStop(1, '#f7caa4');
    c.fillStyle = g; c.fillRect(0, 0, W, HZ);

    const r = c.createRadialGradient(1130, 650, 10, 1130, 650, 560);
    r.addColorStop(0, 'rgba(255,218,176,.9)'); r.addColorStop(.25, 'rgba(255,182,160,.35)'); r.addColorStop(1, 'rgba(255,170,170,0)');
    c.fillStyle = r; c.fillRect(0, 0, W, HZ);

    const R = rng(7);
    for (let i = 0; i < 90; i++) {
      const x = R() * W, y = R() * 280;
      c.fillStyle = `rgba(255,255,255,${(R() * .55 * (1 - y / 280)).toFixed(3)})`;
      c.fillRect(x, y, 1.3, 1.3);
    }

    ridge(c, 560, 130, 3, 'rgba(126,100,156,.5)');
    ridge(c, 604, 92, 11, 'rgba(100,80,132,.72)');
    ridge(c, 636, 46, 23, 'rgba(80,63,108,.9)');
    g = c.createLinearGradient(0, 540, 0, HZ);
    g.addColorStop(0, 'rgba(244,196,204,0)'); g.addColorStop(1, 'rgba(248,204,194,.8)');
    c.fillStyle = g; c.fillRect(0, 540, W, HZ - 540);

    g = c.createLinearGradient(0, HZ, 0, H);
    g.addColorStop(0, '#c9a1b2'); g.addColorStop(.28, '#8f779b'); g.addColorStop(1, '#2d2742');
    c.fillStyle = g; c.fillRect(0, HZ, W, H - HZ);
    for (let i = 0; i < 320; i++) {
      const t = R(), y = HZ + 4 + t * t * (H - HZ), x = R() * W, len = 6 + R() * 50 * (.4 + t);
      const a = .04 + .3 * Math.exp(-(((x - 1130) / 240) ** 2));
      c.fillStyle = `rgba(255,226,206,${a.toFixed(3)})`;
      c.fillRect(x, y, len, 1);
    }
  }

  function palm(c, x, y, h, lean) {
    c.strokeStyle = '#231a2f'; c.lineCap = 'round';
    c.lineWidth = Math.max(2, h * .035);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * .3, y - h * .55, x + lean, y - h); c.stroke();
    const tx = x + lean, ty = y - h;
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + (i - 5) * .36 + (i % 2 ? .07 : -.05);
      const L = h * .44 * (.82 + .22 * Math.cos(i * 1.7));
      const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * .5 + L * .42;
      const mx = tx + Math.cos(a) * L * .55, my = ty + Math.sin(a) * L * .55 - 5;
      c.lineWidth = 2; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
      c.lineWidth = 1.1;
      for (let j = 1; j < 7; j++) {
        const t = j / 7, u = 1 - t;
        const px = u * u * tx + 2 * u * t * mx + t * t * ex, py = u * u * ty + 2 * u * t * my + t * t * ey;
        const s = 7 * (1 - t * .5);
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a + 1.3) * s, py + s);
        c.moveTo(px, py); c.lineTo(px + Math.cos(a - 1.3) * s, py + s); c.stroke();
      }
    }
  }

  function drawFg(c) {
    c.fillStyle = '#2a2135'; c.fillRect(0, 656, W, 12);
    for (let x = 30; x < W; x += 44) {
      if (x > 628 && x < 972) continue;
      const g = c.createRadialGradient(x, 652, 0, x, 652, 14);
      g.addColorStop(0, 'rgba(255,205,140,.7)'); g.addColorStop(1, 'rgba(255,205,140,0)');
      c.fillStyle = g; c.fillRect(x - 14, 638, 28, 28);
      c.fillStyle = '#ffd9a0'; c.fillRect(x - 1, 650, 2, 3);
    }
    const P = [[70, 120, 8], [140, 96, -6], [230, 132, 10], [320, 84, 4], [560, 74, -5], [610, 92, 6],
      [990, 88, -6], [1040, 70, 5], [1260, 118, -8], [1350, 92, 6], [1440, 134, -4], [1540, 100, 7]];
    for (const [x, h, l] of P) palm(c, x, 662, h, l);
    const g = c.createLinearGradient(0, HZ - 8, 0, HZ + 46);
    g.addColorStop(0, 'rgba(250,214,214,.38)'); g.addColorStop(1, 'rgba(250,214,214,0)');
    c.fillStyle = g; c.fillRect(0, HZ - 8, W, 54);
  }

  function drawFloor(c, f) {
    const r = rect(f), g = glow[f];
    const lobby = f <= 3;
    let gr = c.createLinearGradient(r.x, 0, r.x + r.w, 0);
    gr.addColorStop(0, '#433d60'); gr.addColorStop(.42, '#83779f'); gr.addColorStop(.74, '#c4b0d0'); gr.addColorStop(1, '#ecd3da');
    c.fillStyle = gr; rr(c, r.x, r.y, r.w, r.h, 5); c.fill();

    const n = Math.max(10, Math.floor(r.w / 9)), pw = r.w / n, L = lights[f];
    for (let i = 0; i < n; i++) {
      const l = L[i % L.length];
      let a = lobby ? .55 + l * .35 : (l > .74 ? .3 + (l - .74) * 1.6 : 0);
      a = Math.max(a, g * (.8 + .2 * l));
      const curve = .5 + .5 * Math.pow(Math.sin(Math.PI * (i + .5) / n), .6);
      a *= curve;
      if (a > .02) {
        c.fillStyle = `rgba(255,${Math.round(186 + 30 * l)},${Math.round(110 + 40 * l)},${a.toFixed(3)})`;
        c.fillRect(r.x + i * pw + 1.2, r.y + 3, pw - 2.4, r.h - 5.5);
      }
    }
    c.fillStyle = 'rgba(50,40,72,.28)';
    for (let i = 1; i < n; i++) c.fillRect(r.x + i * pw - .5, r.y + 2, 1, r.h - 4);

    c.fillStyle = 'rgba(255,242,238,.82)'; rr(c, r.x - 2.5, r.y + r.h - 2.4, r.w + 5, 2.4, 1.2); c.fill();
    c.fillStyle = 'rgba(40,28,58,.32)'; c.fillRect(r.x, r.y + r.h, r.w, 1);
  }

  function drawTower(c) {
    c.clearRect(0, 0, W, H);
    const px = 640, pw = 320, py = BASE + 2, ph = HZ - 14 - py;
    let g = c.createLinearGradient(0, py, 0, py + ph);
    g.addColorStop(0, '#5a4b6a'); g.addColorStop(1, '#382d46');
    c.fillStyle = g; c.fillRect(px, py, pw, ph);
    for (let x = px + 9; x < px + pw - 12; x += 21) {
      const lg = c.createLinearGradient(0, py + 8, 0, py + ph);
      lg.addColorStop(0, 'rgba(255,228,172,.95)'); lg.addColorStop(1, 'rgba(255,172,102,.85)');
      c.fillStyle = lg; c.fillRect(x, py + 9, 14, ph - 10);
    }
    c.fillStyle = 'rgba(255,238,228,.85)'; c.fillRect(px - 8, py, pw + 16, 3);

    for (let f = 1; f <= FLOORS; f++) drawFloor(c, f);

    const t = rect(FLOORS), cw = t.w * .9, cx = t.x + t.w / 2;
    c.strokeStyle = 'rgba(232,222,240,.85)'; c.lineWidth = 2.2;
    rr(c, cx - cw / 2, t.y - 28, cw, 28, 7); c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(232,222,240,.4)';
    for (let i = 1; i < 6; i++) { const x = cx - cw / 2 + cw * i / 6; c.beginPath(); c.moveTo(x, t.y - 26); c.lineTo(x, t.y); c.stroke(); }

    // seçili/üzerine gelinen katın sıcak hâlesi
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let f = MIN; f <= FLOORS; f++) {
      const gg = glow[f]; if (gg < .01) continue;
      const r = rect(f);
      c.shadowColor = `rgba(255,160,70,${(.85 * gg).toFixed(3)})`; c.shadowBlur = 26 * K;
      c.fillStyle = `rgba(255,176,90,${(.22 * gg).toFixed(3)})`;
      rr(c, r.x + 3, r.y + 2, r.w - 6, r.h - 4, 4); c.fill();
    }
    c.restore();
  }

  function drawScene() {
    if (photoMode) return;
    drawTower(tctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bgC, 0, 0);
    ctx.setTransform(K, 0, 0, K, 0, 0);
    // denizde yansıma
    for (let y = HZ; y < H; y += 2) {
      const d = (y - HZ) / (H - HZ);
      const src = 2 * HZ - 14 - y;
      if (src < 0) break;
      ctx.globalAlpha = .42 * (1 - d) ** 1.4;
      const off = Math.sin(y * .23) * (1 + d * 7) + Math.sin(y * .071) * d * 4;
      ctx.drawImage(towerC, 0, src * K, W * K, 2 * K, off, y, W, 2);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(towerC, 0, 0, W * K, H * K, 0, 0, W, H);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(fgC, 0, 0);
  }

  function buildLayers() {
    const k = clamp(fit.s * (devicePixelRatio || 1), .6, 2);
    if (bgC && Math.abs(k - K) < .05) return;
    K = k;
    canvas.width = W * K; canvas.height = H * K;
    let x;
    [bgC, x] = layer(); drawBg(x);
    [fgC, x] = layer(); drawFg(x);
    [towerC, tctx] = layer();
  }

  /* ---------------- yerleşim ---------------- */
  const scene = $('#scene'), panel = $('#panel'), top = $('#top'), cue = $('#scrollCue');
  function layout() {
    const vw = innerWidth, vh = innerHeight, mobile = vw < 760;
    const s = Math.max(vw / W, vh / H);
    const panelW = mobile ? 0 : panel.offsetWidth + 24;
    const want = (vw - panelW) / 2;
    const ox = clamp(want - TX * s, vw - W * s, 0);
    const oy = mobile ? clamp(-(BASE + 70) * s + (vh - panel.offsetHeight - 24) , vh - H * s, 0) : (vh - H * s) / 2;
    fit = { s, ox, oy, vw, vh };
    buildLayers();
    trackW = el.slider.querySelector('.track').offsetWidth;
    if (live) live.resize();
    el.tag._f = el.gs._f = el.gh._f = 0;   // konumları yeniden hesaplat
    drawScene();
    render();
  }

  /* ---------------- render ---------------- */
  const el = {
    num: $('#num'), type: $('#type'), desc: $('#desc'), knob: $('#knob'), fill: $('#fill'),
    tag: $('#tag'), tagNum: $('#tagNum'), gs: $('#glowSel'), gh: $('#glowHover'),
    flash: $('#flash'), inside: $('#inside'), slider: $('#slider'),
  };
  $('#minL').textContent = MIN; $('#maxL').textContent = MAX;

  // kat ışığı: boyut sadece kat değişince, konum transform ile (yerleşim hesabı yok)
  function place(div, f, a) {
    if (!f || !photoMode || live) { div.style.opacity = 0; return; }
    if (div._f !== f) {
      div._f = f;
      // camın gerçek sınırları: üst balkon çizgisinin altından alt balkon çizgisinin üstüne
      const [top, bot] = floorSpan(f, 0);
      const x = pX(PHOTO.cx - PHOTO.hw(f) + 3), w = pX(PHOTO.cx + PHOTO.hw(f) - 3) - x;
      const y = pY(top) + 2, h = Math.max(2, pY(bot) - y - 4);
      div.style.width = w + 'px';
      div.style.height = h + 'px';
      div.style.transform = `translate(${x}px,${y}px)`;
    }
    div.style.opacity = a;
  }

  // açılış: kule hafifçe yakından başlayıp yerine oturur
  const intro = new Spring(reduce ? 1 : 1.07, 1, 2.2);
  springs.push(intro);
  intro.t = 1;

  function render() {
    const { s, ox, oy, vw, vh } = fit, z = zoom.x;
    const r = rect(sel), c = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    const Z = 1 + (reduce ? .25 : 2.9) * z;
    const bx = ox + s * c.x, by = oy + s * c.y;
    const tx = bx + (vw / 2 - bx) * z, ty = by + (vh / 2 - by) * z;
    const I = intro.x * breath;   // ekran merkezine göre açılış ve "nefes" ölçeği
    const S = s * Z * I, X = vw / 2 + (tx - s * Z * c.x - vw / 2) * I, Y = vh / 2 + (ty - s * Z * c.y - vh / 2) * I;
    scene.style.transform = `translate(${X}px,${Y}px) scale(${S})`;

    const fade = 1 - smooth(0, .35, z);
    panel.style.opacity = fade; panel.style.translate = `${(1 - fade) * 40}px 0`;
    panel.style.pointerEvents = z > .1 ? 'none' : '';
    top.style.opacity = fade;
    cue.style.opacity = fade * .8;
    el.flash.style.opacity = reduce ? 0 : (smooth(.4, .78, z) * (1 - smooth(.86, 1, z)) * .95).toFixed(3);
    const io = smooth(.72, .97, z);
    el.inside.style.opacity = io.toFixed(3);
    el.inside.classList.toggle('on', zoom.t === 1 && io > .5);

    el.num.textContent = Math.round(num.x);
    const p = (knob.x - MIN) / (MAX - MIN);
    el.knob.style.transform = `translateX(${p * trackW}px)`;
    el.fill.style.transform = `scaleX(${clamp(p, 0, 1)})`;

    const tf = hover || sel;
    if (el.tag._f !== tf || el.tag._k !== fit.s) {
      el.tag._f = tf; el.tag._k = fit.s;
      const tr = rect(tf);
      let ty = tr.y + tr.h / 2;
      if (photoMode) { const [a, b] = floorSpan(tf, PHOTO.hw(tf)); ty = pY((a + b) / 2); }   // etiket katın sağ ucundaki yüksekliğe
      el.tag.style.transform = `translate(${tr.x + tr.w + 12}px,${ty}px) translateY(-50%)`;
      el.tagNum.textContent = tf;
    }
    el.tag.style.opacity = z > .05 ? 0 : 1;

    place(el.gs, sel, glow[sel]);
    place(el.gh, hover && hover !== sel ? hover : 0, glow[hover] || 0);
  }

  /* ---------------- döngü ---------------- */
  let raf = 0, last = 0;
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    let busy = false;
    for (const sp of springs) {
      if (sp.done) { sp.x = sp.t; sp.v = 0; continue; }
      const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (let i = 0; i < n; i++) sp.step(h);
      busy = true;
    }
    let glowBusy = false;
    for (let f = MIN; f <= FLOORS; f++) {
      const t = f === hover ? 1 : f === sel ? .85 : 0;
      const d = t - glow[f];
      if (Math.abs(d) < .004) { glow[f] = t; continue; }
      glow[f] += d * (1 - Math.exp(-dt * (d > 0 ? 16 : 6)));
      glowBusy = true;
    }
    if (glowBusy) drawScene();
    render();
    if (busy || glowBusy || dragging) { last = now; raf = requestAnimationFrame(tick); }
  }

  /* ---------------- seçim ---------------- */
  let lastType = '';
  function select(f, fromSlider) {
    f = clamp(Math.round(f), MIN, MAX);
    if (!fromSlider) to(knob, f, 1, .35);
    if (f === sel && lastType) return;
    sel = f;
    to(num, f, 1, .3);
    const u = unit(f);
    el.desc.textContent = `${u.m2} m² ${u.rooms} daire, ${u.view.toLowerCase()} manzaralı. ${money(u.price)}'den başlayan fiyatlarla.`;
    if (u.type !== lastType) {
      el.type.textContent = u.type;
      if (lastType && !reduce) el.type.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
      lastType = u.type;
    }
    el.slider.setAttribute('aria-valuenow', f);
    el.slider.setAttribute('aria-valuetext', `Kat ${f}, ${u.type}`);
    kick();
  }

  /* ---------------- kule üzerinde gezinme ---------------- */
  const vp = $('#viewport');
  const toScene = e => {
    const I = intro.x * breath, cx = fit.vw / 2 + (e.clientX - fit.vw / 2) / I, cy = fit.vh / 2 + (e.clientY - fit.vh / 2) / I;
    return { x: (cx - fit.ox) / fit.s, y: (cy - fit.oy) / fit.s };
  };
  vp.addEventListener('pointermove', e => {
    if (zoom.t !== 0 || e.pointerType === 'touch') return;
    const p = toScene(e), f = hit(p.x, p.y);
    if (f !== hover) { hover = f; vp.style.cursor = f ? 'pointer' : ''; kick(); }
  });
  vp.addEventListener('pointerleave', () => { hover = 0; vp.style.cursor = ''; kick(); });
  vp.addEventListener('pointerdown', e => {
    if (zoom.t !== 0) return;
    const p = toScene(e), f = hit(p.x, p.y);
    if (!f) return;
    if (e.pointerType !== 'touch') hover = f;
    light.pulse = 1;   // tıklanan kat bir an parlar
    if (f === sel && e.pointerType !== 'touch') enter(); else select(f);
  });

  /* ---------------- kaydırıcı: 1:1 takip, hızla bırakma ---------------- */
  const track = el.slider.querySelector('.track');
  const valAt = x => { const r = track.getBoundingClientRect(); return MIN + clamp((x - r.left) / r.width, 0, 1) * (MAX - MIN); };
  let grab = 0, hist = [];
  el.slider.addEventListener('pointerdown', e => {
    el.slider.setPointerCapture(e.pointerId);
    const v = valAt(e.clientX);
    grab = Math.abs(v - knob.x) < (MAX - MIN) * .05 ? knob.x - v : 0;   // tutulan yeri koru
    dragging = true; hist = []; el.slider.classList.add('drag');
    move(e);
  });
  function move(e) {
    if (!dragging) return;
    const v = clamp(valAt(e.clientX) + grab, MIN, MAX);
    knob.x = knob.t = v; knob.v = 0;
    hist.push({ v, t: e.timeStamp }); if (hist.length > 6) hist.shift();
    select(v, true);
    kick();
  }
  el.slider.addEventListener('pointermove', move);
  const release = () => {
    if (!dragging) return;
    dragging = false; el.slider.classList.remove('drag');
    let vel = 0;
    if (hist.length > 1) { const a = hist[0], b = hist[hist.length - 1]; const dt = (b.t - a.t) / 1000; if (dt > 0) vel = (b.v - a.v) / dt; }
    const target = clamp(Math.round(knob.x + vel * .1), MIN, MAX);   // momentum: gittiği yere
    knob.v = vel;
    to(knob, target, Math.abs(vel) > 6 ? .8 : 1, .3);
    select(target, true);
  };
  el.slider.addEventListener('pointerup', release);
  el.slider.addEventListener('pointercancel', release);

  /* ---------------- içeri gir / çık ---------------- */
  /* ---------------- oda turu: kaydırmalı ----------------
     video/oda-turu.mp4, tur/000.jpg … tur/158.jpg olarak karelere ayrıldı (saniyede 20 kare).
     Fare tekerleği / parmakla dikey kaydırma bu kareleri ileri geri oynatır: kamera kaydırma
     hızıyla odadan odaya yürür. Kaydırma durunca en yakın odada yumuşakça durur.
     Odada dururken yatay sürükleme kamerayı çevirir; yakın eşyalar uzaktakilerden çok kayar (derinlik).
     Noktalar (x, y) oda karesinin 0-1 oranında, 1280x720 üzerinden ölçüldü. f: odanın kare numarası. */
  let FR = { dir: 'tur/', n: 159 };
  let ROOMS = [
    { id: 'yatak-odasi', name: 'Yatak odası', f: 0, img: 'img/oda-yatak-odasi.jpg', hs: [{ x: .766, y: .46, to: 1, label: 'Banyo' }, { x: .586, y: .52, to: 2, label: 'Salon' }] },
    { id: 'banyo', name: 'Banyo', f: 61, img: 'img/oda-banyo.jpg', hs: [{ x: .86, y: .44, to: 2, label: 'Salon' }, { x: .17, y: .5, to: 0, label: 'Yatak odası' }] },
    { id: 'salon', name: 'Salon', f: 96, img: 'img/oda-salon.jpg', hs: [{ x: .906, y: .52, to: 0, label: 'Yatak odası' }, { x: .22, y: .62, to: 3, label: 'Mutfak' }] },
    { id: 'mutfak', name: 'Mutfak', f: 158, img: 'img/oda-mutfak.jpg', hs: [{ x: .3, y: .57, to: 2, label: 'Salon' }] },
  ];

  const T = {
    inside: el.inside, rooms: $('#rooms'), hs: $('#hotspots'), dots: $('#dots'), name: $('#roomName'),
    eyebrow: $('#inEyebrow'), specs: $('#inSpecs'), price: $('#inPrice'), hint: $('#dragHint'),
    prev: $('#prevRoom'), next: $('#nextRoom'),
  };
  let cur = 0, layerCur = $('#roomA'), layerNext = $('#roomB'), anims = [];

  /* --- kareler: önce odaların kareleri, sonra aradakiler kabadan inceye yüklenir --- */
  let frames = new Array(FR.n);
  function loadFrames() {
    const arr = frames, fr = FR, rooms = ROOMS;   // tur değişse de bu yükleme kendi turuna yazar
    const order = [], seen = new Set();
    const add = i => { if (!seen.has(i)) { seen.add(i); order.push(i); } };
    rooms.forEach(r => add(r.f));
    for (const s of [8, 4, 2, 1]) for (let i = 0; i < fr.n; i += s) add(i);
    let k = 0;
    const next = () => {
      if (k >= order.length) return;
      const i = order[k++], im = new Image();
      im.onload = () => { arr[i] = im; next(); };
      im.onerror = next;
      im.src = fr.dir + String(i).padStart(3, '0') + '.jpg';
    };
    for (let j = 0; j < 6; j++) next();
  }

  /* --- daire tipine göre iç mekân turları (Google Flow'da üretildi, sessiz) ---
     tur/<tip>/000.jpg … 158.jpg. Tipin turu yoksa ortak tur oynar. f: odanın kare numarası. */
  const TOURS = {
    ortak: { FR, ROOMS, frames, loading: false },
    '1+1': { FR: { dir: 'tur/1-1/', n: 159 }, ROOMS: [
      { id: 'salon', name: 'Salon', f: 0, img: 'img/daire/1-1.jpg', hs: [] },
      { id: 'yatak-odasi', name: 'Yatak odası', f: 158, img: 'img/daire/1-1.jpg', hs: [] }] },
    '2+1': { FR: { dir: 'tur/2-1/', n: 159 }, ROOMS: [
      { id: 'salon', name: 'Salon', f: 0, img: 'img/daire/2-1.jpg', hs: [] },
      { id: 'yemek', name: 'Yemek alanı', f: 70, img: 'img/daire/2-1.jpg', hs: [] },
      { id: 'yatak-odasi', name: 'Yatak odası', f: 158, img: 'img/daire/2-1.jpg', hs: [] }] },
    '3+1': { FR: { dir: 'tur/3-1/', n: 159 }, ROOMS: [
      { id: 'salon', name: 'Salon', f: 0, img: 'img/daire/3-1.jpg', hs: [] },
      { id: 'koridor', name: 'Koridor', f: 100, img: 'img/daire/3-1.jpg', hs: [] },
      { id: 'yatak-odasi', name: 'Yatak odası', f: 158, img: 'img/daire/3-1.jpg', hs: [] }] },
    // Dubleks ve çatı katının kare turu yok: bu iki tip foto-turla gezilir (API/video gerekmez).
    // Video kareleri ileride tur/dubleks/, tur/cati-kati/ içine konursa bu kayıtlar kare turuna çevrilir.
    '4+1': { foto: true, ROOMS: [
      { id: 'salon', name: 'Salon · alt kat', img: 'img/daire/dubleks.jpg', hs: [] },
      { id: 'mutfak', name: 'Mutfak', img: 'img/oda-mutfak.jpg', hs: [] },
      { id: 'yatak-odasi', name: 'Üst kat · yatak odası', img: 'img/oda-yatak-odasi.jpg', hs: [] },
      { id: 'banyo', name: 'Banyo', img: 'img/oda-banyo.jpg', hs: [] }] },
    '5+1': { foto: true, ROOMS: [
      { id: 'salon', name: 'Salon', img: 'img/daire/cati-kati.jpg', hs: [] },
      { id: 'mutfak', name: 'Mutfak', img: 'img/oda-mutfak.jpg', hs: [] },
      { id: 'yatak-odasi', name: 'Yatak odası', img: 'img/oda-yatak-odasi.jpg', hs: [] },
      { id: 'banyo', name: 'Banyo', img: 'img/oda-banyo.jpg', hs: [] }] },
  };
  let tourKey = 'ortak', foto = false;   // foto: kare turu yerine fotoğraflarla gezilen tur
  // turun kareleri gerçekten var mı? (yoksa ortak tura düşülür, siyah ekran olmaz)
  const tourReady = {};
  function hasTour(key) {
    const t = TOURS[key];
    if (!t) return Promise.resolve(false);
    if (key === 'ortak') return firstOk([FR.dir + '000.jpg']).then(Boolean);
    return tourReady[key] || (tourReady[key] = firstOk([t.FR.dir + '000.jpg']).then(Boolean));
  }
  function useTour(key) {
    if (!TOURS[key]) key = 'ortak';
    const t = TOURS[key];
    if (key === tourKey && !!t.foto === foto) return;
    if (t.foto) {   // foto-tur: kare yok, mevcut fotoğraflar arasında geçiş
      foto = true;
      ROOMS = t.ROOMS; tourKey = key;
      if (roomGL) roomGL.el.style.display = 'none';
      T.rooms.classList.remove('gl');
      T.rooms.classList.add('foto');
      buildDots();
      return;
    }
    foto = false;
    T.rooms.classList.remove('foto');
    if (roomGL) roomGL.el.style.display = '';
    FR = t.FR; ROOMS = t.ROOMS; frames = t.frames || (t.frames = new Array(FR.n)); tourKey = key;
    if (roomGL && !t.loading) { t.loading = true; loadFrames(); }
    if (roomGL) { T.rooms.classList.add('gl'); roomGL.reset(); }
    buildDots();
  }
  // i. kare henüz inmediyse en yakın inmiş kareyi kullan
  const nearest = i => {
    if (frames[i]) return i;
    for (let d = 1; d < FR.n; d++) { if (frames[i - d]) return i - d; if (frames[i + d]) return i + d; }
    return -1;
  };

  /* --- WebGL oda görünümü --- */
  const OS = 1.16;   // görüntü biraz büyük çizilir ki kamera çevrilebilsin
  const RVS = `attribute vec2 a; varying vec2 vP;
    void main(){ vP = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }`;
  const RFS = `precision highp float;
    varying vec2 vP;
    uniform sampler2D t0, t1; uniform vec2 uCover, uPan; uniform float uMix;
    // kaba derinlik: odalar tek kaçış noktalı; yan duvarlar ve öndeki eşyalar yakın, karşı duvar uzak.
    // derinlik yalnızca yatay mesafeye (ve alttaki zemine) bağlı, böylece dikey çizgiler düz kalır.
    vec2 look(vec2 uv){
      float d = min(1., smoothstep(.08, .5, abs(uv.x - .5))*.8 + .45*smoothstep(.6, 1., uv.y));
      return uv - vec2(uPan.x*(.02 + .035*d), uPan.y*(.008 + .015*d));
    }
    void main(){
      vec2 uv = look(.5 + (vP - .5)*uCover);
      vec3 c = mix(texture2D(t0, uv).rgb, texture2D(t1, uv).rgb, uMix);   // iki kare arası yumuşak geçiş
      vec2 sv = vP - .5;
      c *= 1. - dot(sv, sv)*.35;
      gl_FragColor = vec4(c, 1.);
    }`;

  const scrub = new Spring(0, 1, .5);                                   // konum: kare numarası
  const panX = new Spring(0, 1, .45), panY = new Spring(0, 1, .6), hovX = new Spring(0, 1, .8);
  let roomGL = null, still = 1;                                         // still: 1 = odada duruyor, 0 = odalar arasında

  function makeRoomGL() {
    const cv = document.createElement('canvas');
    cv.className = 'room-gl';
    const gl = cv.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return null;
    const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram();
    try { gl.attachShader(pr, sh(gl.VERTEX_SHADER, RVS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, RFS)); } catch (e) { console.warn(e); return null; }
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n);
    const u = { t0: U('t0'), t1: U('t1'), cover: U('uCover'), pan: U('uPan'), mix: U('uMix') };
    gl.uniform1i(u.t0, 0); gl.uniform1i(u.t1, 1);
    const mkSlot = () => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return { t, i: -1 };
    };
    const slots = [mkSlot(), mkSlot()];
    const upload = (s, i) => { gl.bindTexture(gl.TEXTURE_2D, s.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, frames[i]); s.i = i; };
    const AR = 16 / 9;

    return {
      el: cv,
      reset() { slots.forEach(s => { s.i = -1; }); },   // tur değişince eski kareleri bırak
      cover() {
        const ca = cv.width / cv.height;
        return ca > AR ? [1 / OS, AR / ca / OS] : [ca / AR / OS, 1 / OS];
      },
      draw() {
        const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
        const f = clamp(scrub.x, 0, FR.n - 1), i0 = Math.floor(f), n0 = nearest(i0), n1 = nearest(Math.min(FR.n - 1, i0 + 1));
        if (n0 < 0) { gl.clearColor(.07, .055, .1, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }   // kareler henüz yok: eski kare ekranda kalmasın
        // ekran kartındaki iki dokudan hangisi hangi kareyi tutuyor? yalnızca değişeni yükle
        let a = slots.find(s => s.i === n0), b = slots.find(s => s.i === n1);
        if (!a) { a = slots.find(s => s !== b); upload(a, n0); }
        if (!b) { b = slots.find(s => s !== a); upload(b, n1); }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.t);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.t);
        gl.uniform2fv(u.cover, this.cover());
        gl.uniform2f(u.pan, (panX.x + hovX.x) * still, panY.x * still);
        gl.uniform1f(u.mix, n0 === n1 ? 0 : f - i0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  // oda karesindeki bir nokta (0-1) ekranda nerede? (shader'daki hesabın tersi)
  function uvToScreen(x, y) {
    const c = roomGL ? roomGL.cover() : [1, 1];
    const d = Math.min(1, smooth(.08, .5, Math.abs(x - .5)) * .8 + .45 * smooth(.6, 1, y));
    const bx = x + (panX.x + hovX.x) * still * (.02 + .035 * d), by = y + panY.x * still * (.008 + .015 * d);
    return { x: (.5 + (bx - .5) / c[0]) * innerWidth, y: (.5 + (by - .5) / c[1]) * innerHeight };
  }
  function placeHotspots() {
    [...T.hs.children].forEach(b => {
      const p = uvToScreen(b._h.x, b._h.y);
      b.style.transform = `translate(${clamp(p.x, 28, innerWidth - 28)}px,${clamp(p.y, 80, innerHeight - 150)}px)`;
    });
  }

  // döngü: odadayken sürekli çizer
  let roomLast = 0;
  function roomLoop(now) {
    requestAnimationFrame(roomLoop);
    const active = el.inside.classList.contains('on') || zoom.x > .6;
    if (!roomGL || !active || document.hidden) { roomLast = now; return; }
    if (foto) { roomLast = now; return; }   // foto-turda kare yok, geçişleri CSS animasyonu yapıyor
    const dt = Math.min(.05, (now - (roomLast || now)) / 1000); roomLast = now;
    for (const sp of [scrub, panX, panY, hovX]) { if (sp.done) { sp.x = sp.t; sp.v = 0; continue; } const n = Math.max(1, Math.ceil(dt * 240)); for (let k = 0; k < n; k++) sp.step(dt / n); }
    // en yakın oda: adı ve noktaları ona göre; odadan uzaklaştıkça kamera ortaya döner, noktalar söner
    let nr = 0, best = 1e9;
    ROOMS.forEach((r, i) => { const d = Math.abs(scrub.x - r.f); if (d < best) { best = d; nr = i; } });
    still = 1 - smooth(.5, 6, best);
    if (nr !== cur) { cur = nr; tourUI(true); }
    T.hs.style.opacity = still;
    T.hs.classList.toggle('off', still < .9);
    roomGL.draw();
    placeHotspots();
  }

  /* --- DOM yedek yolu (WebGL ya da kareler yoksa) --- */
  function setRoom(layer, i) {
    const r = ROOMS[i];
    layer.dataset.room = r.id;
    layer.classList.remove('noimg');
    layer.querySelector('.room-img').style.backgroundImage = `url("${r.img}")`;
  }
  function goRoom(i) {
    anims.forEach(a => a.finish());
    const out = layerCur, inn = layerNext;
    setRoom(inn, i);
    const dur = reduce ? 250 : 1100, easing = 'cubic-bezier(0.23, 1, 0.32, 1)';
    const mine = [
      out.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: `scale(${reduce ? 1 : 1.7})`, opacity: 0 }], { duration: dur, easing, fill: 'forwards' }),
      inn.animate([{ transform: `scale(${reduce ? 1 : 1.2})`, opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: dur, easing, fill: 'forwards' }),
    ];
    anims = mine;
    mine[1].onfinish = () => mine.forEach(a => a.cancel());
    inn.classList.add('cur'); out.classList.remove('cur');
    layerCur = inn; layerNext = out; cur = i;
    tourUI(true);
  }

  function tourUI(animate) {
    const r = ROOMS[cur];
    T.name.textContent = r.name;
    if (animate && !reduce) T.name.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    [...T.dots.children].forEach((d, i) => { d.classList.toggle('on', i === cur); d.setAttribute('aria-current', i === cur ? 'true' : 'false'); });
    T.prev.disabled = cur === 0; T.next.disabled = cur === ROOMS.length - 1;
    T.hs.innerHTML = '';
    for (const h of r.hs) {
      const b = document.createElement('button');
      b.className = 'hs'; b.type = 'button'; b._h = h;
      b.setAttribute('aria-label', h.label);
      b.innerHTML = `<span>${h.label}</span>`;
      b.addEventListener('click', () => nav(h.to));
      T.hs.appendChild(b);
    }
    placeHotspots();
  }

  // bir odaya git: kareler arasından yürüyerek (uzak oda daha uzun sürer)
  function nav(i) {
    if (i < 0 || i >= ROOMS.length || busy) return;
    if (!roomGL || foto) { if (i !== cur) goRoom(i); return; }
    const dist = Math.abs(ROOMS[i].f - scrub.x);
    if (dist < .5) return;
    scrub.set(1, reduce ? .3 : clamp(.9 + dist / 60 * .8, .9, 2.6));
    scrub.t = ROOMS[i].f;
    hideHint();
  }

  // kaydırma durunca en yakın odaya otur; kaydırma yönünde %18'i geçildiyse sıradaki odaya
  let lastDir = 1;
  function snap() {
    const t = scrub.t;
    let a = 0;
    ROOMS.forEach((r, i) => { if (r.f <= t + .01) a = i; });
    const b = Math.min(a + 1, ROOMS.length - 1);
    let go = a;
    if (b !== a) { const fr = (t - ROOMS[a].f) / (ROOMS[b].f - ROOMS[a].f); go = lastDir > 0 ? (fr > .18 ? b : a) : (fr < .82 ? a : b); }
    scrub.set(1, .8);
    scrub.t = ROOMS[go].f;
  }

  function buildDots() {
    T.dots.innerHTML = '';
    ROOMS.forEach((r, i) => {
      const d = document.createElement('button');
      d.type = 'button'; d.setAttribute('aria-label', r.name);
      d.addEventListener('click', () => nav(i));
      T.dots.appendChild(d);
    });
  }
  buildDots();
  T.prev.addEventListener('click', () => nav(cur - 1));
  T.next.addEventListener('click', () => nav(cur + 1));

  /* --- fare tekerleği: videoyu ileri geri oynatır --- */
  let hinted = false, wheelT = 0, overUp = 0, enteredAt = 0, fotoAcc = 0, fotoT = 0;
  function hideHint() { if (!hinted) { hinted = true; T.hint.classList.add('gone'); } }
  T.inside.addEventListener('wheel', e => {
    e.preventDefault();
    if (zoom.t !== 1 || busy || performance.now() - enteredAt < 900) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    if (foto) {   // foto-turda tekerlek bir sonraki/önceki odaya geçer
      fotoAcc += dy;
      if (Math.abs(fotoAcc) < 60 || performance.now() - fotoT < 420) return;
      fotoT = performance.now();
      const dir = fotoAcc > 0 ? 1 : -1; fotoAcc = 0;
      nav(cur + dir);
      return;
    }
    if (!roomGL) return;
    const raw = scrub.t + dy * .1;                       // 100 piksel ≈ 10 kare
    // ilk odadayken yukarı kaydırmaya devam: kuleye geri çık
    if (raw < -1) { overUp -= dy; if (overUp > 320) { overUp = 0; exit(); return; } } else overUp = 0;
    scrub.set(1, .3);
    scrub.t = clamp(raw, 0, FR.n - 1);
    lastDir = dy > 0 ? 1 : -1;
    hideHint();
    clearTimeout(wheelT); wheelT = setTimeout(snap, 220);
  }, { passive: false });

  /* --- sürükleme: yatay = kamerayı çevir, dikey (dokunmatik) = videoyu oynat --- */
  let drag = null;
  T.inside.addEventListener('pointerdown', e => {
    if (!roomGL || foto || e.target.closest('button, a') || busy) return;
    drag = { x: e.clientX, y: e.clientY, p: panX.x, s: scrub.t, axis: e.pointerType === 'mouse' ? 'x' : null, hist: [{ x: e.clientX, t: e.timeStamp }] };
    T.inside.classList.add('grabbing');
    try { T.inside.setPointerCapture(e.pointerId); } catch (_) {}
  });
  T.inside.addEventListener('pointermove', e => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.axis) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
      hideHint();
      if (drag.axis === 'x') {
        let p = drag.p + dx / innerWidth * 2.6;
        if (p > 1) p = 1 + (p - 1) * .25;          // kenarda lastik gibi direnç
        if (p < -1) p = -1 + (p + 1) * .25;
        panX.x = panX.t = p; panX.v = 0;
        drag.hist.push({ x: e.clientX, t: e.timeStamp }); if (drag.hist.length > 6) drag.hist.shift();
      } else {
        const t = clamp(drag.s - dy / innerHeight * 120, 0, FR.n - 1);   // yukarı kaydır = ileri
        lastDir = t >= scrub.t ? 1 : -1;
        scrub.set(1, .2); scrub.t = t;
      }
    } else if (e.pointerType === 'mouse' && !reduce) {
      hovX.t = (e.clientX / innerWidth - .5) * .35;   // fareyle hafif bakış
      panY.t = (e.clientY / innerHeight - .5) * .8;
    }
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag.axis === 'y') snap();
    else if (drag.axis === 'x') {
      const h = drag.hist, a = h[0], b = h[h.length - 1], dt = (b.t - a.t) / 1000;
      const vel = dt > 0 ? (b.x - a.x) / innerWidth * 2.6 / dt : 0;
      panX.v = vel;
      panX.set(Math.abs(vel) > 1.5 ? .85 : 1, .5);
      panX.t = clamp(panX.x + vel * .18, -1, 1);    // momentum: gittiği yere
    }
    drag = null;
    T.inside.classList.remove('grabbing');
  };
  T.inside.addEventListener('pointerup', endDrag);
  T.inside.addEventListener('pointercancel', endDrag);
  T.inside.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hovX.t = 0; panY.t = 0; } });

  async function fillInside() {
    const u = unit(sel);
    T.eyebrow.textContent = `Kat ${sel} · Daire ${sel}${u.letter}`;
    T.specs.textContent = `${u.type} · ${u.rooms} · ${u.m2} m² · ${u.view}`;
    T.price.textContent = money(u.price);
    anims.forEach(a => a.finish());
    // kendi turu: önce foto-tur, sonra kare turu; ikisi de yoksa ortak tur
    const kendi = TOURS[u.rooms];
    useTour((kendi && kendi.foto) || (await hasTour(u.rooms)) ? u.rooms : 'ortak');
    cur = 0; still = 1; overUp = 0;
    scrub.x = scrub.t = 0; scrub.v = 0;
    panX.x = panX.t = hovX.x = hovX.t = panY.x = panY.t = 0;
    if (!roomGL || foto) { setRoom(layerCur, 0); layerCur.classList.add('cur'); layerNext.classList.remove('cur'); }
    tourUI(false);
    enteredAt = performance.now();
  }

  // kareler varsa WebGL turu, yoksa düz görsellerle yedek tur
  firstOk([FR.dir + '000.jpg']).then(ok => {
    if (!ok) return;
    roomGL = makeRoomGL();
    if (!roomGL) return;
    T.rooms.classList.add('gl');
    T.rooms.prepend(roomGL.el);
    TOURS[tourKey].loading = true;
    loadFrames();
    requestAnimationFrame(roomLoop);
  });

  // kule ekranında aşağı kaydırmak da içeri sokar
  let wheelIn = 0, wheelInT = 0;
  addEventListener('wheel', e => {
    if (zoom.t !== 0 || busy || e.deltaY <= 0) return;
    wheelIn += e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    clearTimeout(wheelInT); wheelInT = setTimeout(() => { wheelIn = 0; }, 300);
    if (wheelIn > 140) { wheelIn = 0; enter(); }
  }, { passive: true });

  /* ---------------- yapay zekâ geçiş videoları ----------------
     video/ klasöründe dosya varsa geçişte video oynar, yoksa kod geçişi kullanılır.
     Oda geçişi adı: video/<odadan>-<odaya>.mp4  (örn. salon-yatak-odasi.mp4) */
  const CLIP = {
    enter: ['video/giris-1.mp4', 'video/giris-2.mp4'],
    exit: ['video/cikis.mp4'],
    room: (a, b) => `video/${ROOMS[a].id}-${ROOMS[b].id}.mp4`,
  };
  const clipsEl = $('#clips'), vids = [$('#clipA'), $('#clipB')];
  const known = {};
  let vi = 0, busy = false, cancelClip = null;

  function exists(src) {
    if (!(src in known)) {
      known[src] = fetch(src, { method: 'HEAD', cache: 'no-store' })
        .then(r => r.ok && /video/.test(r.headers.get('content-type') || ''))
        .catch(() => false);
    }
    return known[src];
  }
  const allExist = list => Promise.all(list.map(exists)).then(a => a.every(Boolean));

  function load(v, src) {
    return new Promise(res => {
      if (v.dataset.src === src && v.readyState >= 3) return res();
      v.dataset.src = src; v.src = src; v.load();
      const done = () => { v.removeEventListener('canplaythrough', done); v.removeEventListener('error', done); res(); };
      v.addEventListener('canplaythrough', done); v.addEventListener('error', done);
      setTimeout(done, 5000);
    });
  }

  // klipleri art arda, aradaki kareyi kaybetmeden oynat; son kare ekranda kalır
  async function playClips(list) {
    let stop = false;
    cancelClip = () => { stop = true; };
    clipsEl.classList.add('on');
    let prev = null;
    for (let i = 0; i < list.length && !stop; i++) {
      const v = vids[vi]; vi ^= 1;
      await load(v, list[i]);
      if (stop) break;
      v.currentTime = 0;
      await v.play().catch(() => {});
      v.classList.add('show');
      if (prev) prev.classList.remove('show');
      if (i + 1 < list.length) load(vids[vi], list[i + 1]);   // sıradakini önceden yükle
      await new Promise(r => {
        v.onended = r;
        const prevCancel = cancelClip;
        cancelClip = () => { prevCancel(); v.pause(); r(); };
      });
      prev = v;
    }
    cancelClip = null;
  }
  function hideClips() {
    clipsEl.classList.remove('on');
    setTimeout(() => { if (!clipsEl.classList.contains('on')) vids.forEach(v => { v.classList.remove('show'); v.pause(); }); }, 550);
  }

  // kat videosu varsa (video/kat-NN.mp4) o oynar, yoksa giris-1 + giris-2 klipleri
  async function enterClips() {
    if (reduce) return null;
    const byFloor = `video/kat-${String(clamp(sel, MIN, MAX)).padStart(2, '0')}.mp4`;
    if (await exists(byFloor)) return [byFloor];
    return (await allExist(CLIP.enter)) ? CLIP.enter : null;
  }

  // İçeri gir: seçilen katın dairesi 3D olarak açılır (daire.html), camdan geçiş efektiyle
  let leaving = false;
  function enter() {
    if (zoom.t !== 0 || busy || leaving) return;
    leaving = true; hover = 0;
    const u = unit(sel), url = `daire.html?tip=${encodeURIComponent(u.rooms)}&kat=${sel}`;
    to(zoom, .82, 1, reduce ? .2 : .85);
    setTimeout(() => { location.href = url; }, reduce ? 50 : 720);
  }
  addEventListener('pageshow', e => { if (e.persisted || leaving) { leaving = false; zoom.x = zoom.t = 0; zoom.v = 0; kick(); } });
  async function enterTour() {
    if (zoom.t === 1 || busy) return;
    hover = 0; vp.style.cursor = '';
    await fillInside();
    el.inside.setAttribute('aria-hidden', 'false');
    const list = await enterClips();
    if (list) {
      busy = true;
      await playClips(list);
      zoom.x = zoom.t = 1; zoom.v = 0; render();
      hideClips();
      busy = false;
      $('#back').focus({ preventScroll: true });
    } else {
      to(zoom, 1, 1, reduce ? .25 : .8);
      setTimeout(() => { if (zoom.t === 1) $('#back').focus({ preventScroll: true }); }, 700);
    }
  }
  async function exit() {
    if (zoom.t === 0 || busy) return;
    el.inside.setAttribute('aria-hidden', 'true');
    if (!reduce && await allExist(CLIP.exit)) {
      busy = true;
      await playClips(CLIP.exit);
      zoom.x = zoom.t = 0; zoom.v = 0; render();
      hideClips();
      busy = false;
    } else to(zoom, 0, 1, reduce ? .25 : .75);
    $('#enter').focus({ preventScroll: true });
  }

  clipsEl.addEventListener('click', () => cancelClip && cancelClip());   // tıklayınca videoyu atla

  // ilk giriş videosunu sayfa açılırken yükle ki tıklayınca beklemesin
  allExist(CLIP.enter).then(ok => { if (ok) load(vids[0], CLIP.enter[0]); });
  $('#enter').addEventListener('click', enter);
  $('#tour').addEventListener('click', enterTour);
  $('#back').addEventListener('click', exit);
  // randevu: seçili dairenin bilgisiyle hazır e-posta (adresi buradan değiştir)
  const CONTACT = 'satis@hydroresidence.com';
  $('#cta').addEventListener('click', e => {
    e.preventDefault();
    const u = unit(sel);
    const body = `Merhaba,\n\nHydro Residence ${sel}. kat, ${u.rooms} ${u.type.toLowerCase()} (${u.m2} m²) için randevu talep ediyorum.\n\nAd Soyad:\nTelefon:\nUygun gün / saat:\n`;
    location.href = `mailto:${CONTACT}?subject=${encodeURIComponent(`Randevu talebi · Kat ${sel} · ${u.rooms}`)}&body=${encodeURIComponent(body)}`;
  });

  /* ---------------- daire planı ---------------- */
  const planEl = $('#plan'), planBody = $('#planBody'), planBtn = $('#planBtn');
  let planOpen = false;

  function planSVG(rooms) {
    const X = f => +(f * 100).toFixed(2), Y = f => +(f * 64).toFixed(2);
    let s = '<rect class="pl-outer" x="0" y="0" width="100" height="64" rx="1"/>';
    for (const r of rooms) {
      const x = X(r.x), y = Y(r.y), w = X(r.w), h = Y(r.h), cx = x + w / 2, cy = y + h / 2;
      s += `<rect class="pl-fill" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
      s += `<rect class="pl-line" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
      s += `<text class="pl-name" x="${cx}" y="${cy - .5}" text-anchor="middle">${r.n}</text>`;
      s += `<text class="pl-area" x="${cx}" y="${cy + 2.4}" text-anchor="middle">${r.m} m²</text>`;
    }
    for (const [a, b] of [[.08, .32], [.40, .60], [.68, .90]]) {   // deniz cephesindeki camlar
      s += `<line class="pl-win" x1="0" y1="${Y(a)}" x2="0" y2="${Y(b)}"/>`;
    }
    const hol = rooms.find(r => r.n === 'Hol');
    const ex = hol ? X(hol.x + hol.w / 2) : 50;
    s += `<line class="pl-door" x1="${ex}" y1="64" x2="${ex}" y2="69"/>`;
    s += `<text class="pl-entry" x="${ex}" y="73" text-anchor="middle">Giriş</text>`;
    s += `<text class="pl-sea" x="-3.4" y="${Y(.5)}" text-anchor="middle" transform="rotate(-90 -3.4 ${Y(.5)})">DENİZ</text>`;
    return `<svg viewBox="-8 -6 116 84" role="img" aria-label="Daire planı">${s}</svg>`;
  }

  function renderPlan() {
    const u = unit(sel), rooms = PLANS[u.rooms] || PLANS['2+1'];
    const net = rooms.reduce((a, r) => a + r.m, 0);
    $('#planEyebrow').textContent = `Kat ${sel} · Daire ${sel}${u.letter}`;
    $('#planTitle').textContent = `${u.rooms} daire planı`;
    planBody.innerHTML = planSVG(rooms);
    $('#planMeta').textContent = `Brüt ${u.m2} m² · net ~${net} m² · ${u.view}` + (PLAN_NOTE[u.rooms] ? ` · ${PLAN_NOTE[u.rooms]}` : '');
  }

  function openPlan() {
    if (planOpen) return;
    renderPlan();
    planOpen = true;
    planEl.classList.add('on');
    planEl.setAttribute('aria-hidden', 'false');
    $('#planClose').focus({ preventScroll: true });
  }
  function closePlan() {
    if (!planOpen) return;
    planOpen = false;
    planEl.classList.remove('on');
    planEl.setAttribute('aria-hidden', 'true');
    planBtn.focus({ preventScroll: true });
  }
  planBtn.addEventListener('click', openPlan);
  $('#planClose').addEventListener('click', closePlan);
  planEl.addEventListener('click', e => { if (!e.target.closest('.plan-card')) closePlan(); });

  addEventListener('keydown', e => {
    if (planOpen) { if (e.key === 'Escape') { e.preventDefault(); closePlan(); } return; }
    if (busy) { if (e.key === 'Escape') { e.preventDefault(); if (cancelClip) cancelClip(); } return; }   // Esc videoyu atlar
    if (zoom.t === 1) {
      if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); exit(); }
      else if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); nav(cur + 1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); nav(cur - 1); }
      return;
    }
    const up = e.key === 'ArrowUp' || e.key === 'ArrowRight' || e.key === 'PageUp';
    const down = e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'PageDown';
    if (up || down) { e.preventDefault(); hover = 0; select(sel + (up ? 1 : -1) * (e.key.startsWith('Page') ? 5 : 1)); }
    else if (e.key === 'Home') { e.preventDefault(); select(MIN); }
    else if (e.key === 'End') { e.preventDefault(); select(MAX); }
    else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLAnchorElement)) { e.preventDefault(); enter(); }
  });

  /* ---------------- başlat ---------------- */
  el.slider.setAttribute('aria-valuemin', MIN);
  el.slider.setAttribute('aria-valuemax', MAX);
  let rt = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rt); rt = requestAnimationFrame(layout); });

  /* ---------------- canlı sahne (WebGL) ----------------
     Fotoğrafı videoymuş gibi canlandırır: su dalgalanır, bulutlar kayar, film dokusu.
     Seçilen katın camlarının arkasında oda ışığı yanar, balkonlara ve denizdeki yansımaya taşar.
     video/kule-dongu.mp4 varsa fotoğraf yerine o oynar, ışıklar onun üstüne yanar. */
  const WATER_Y = 598;   // fotoğrafta su çizgisi (piksel)
  const VS = `attribute vec2 a; varying vec2 vS;
    void main(){ vS = vec2(a.x*.5+.5, .5-a.y*.5) * vec2(${W}.0, ${H}.0); gl_Position = vec4(a,0.,1.); }`;
  const FS = `precision highp float;
    varying vec2 vS;
    uniform sampler2D uImg, uLit; uniform float uHasLit; uniform vec2 uImgSize, uOff; uniform float uScale, uTime, uOn, uPulse, uWater, uFx, uCx;
    // iki kat: A = yanan (yeni) kat, B = sönen (eski) kat. Işık asla kaymaz, her biri kendi katında söner/yanar.
    uniform vec4 uBandA, uBandB, uBandH; uniform vec3 uArcAT, uArcAB, uArcBT, uArcBB, uArcHT, uArcHB; uniform float uIA, uIB, uIH;
    // A = seçili kat, B = sönen önceki seçili kat, H = fareyle üzerine gelinen kat; balkon: (açık mı, sol uç, sağ uç)
    vec3 tex(vec2 p){ return texture2D(uImg, clamp(p/uImgSize, vec2(0.), vec2(1.))).rgb; }
    float arc(float dx, vec3 k){ float u = clamp(dx/100., -.999, .999); return k.x + k.y*u + k.z*(1. - sqrt(1. - u*u)); }
    // katın camı: üst balkonun altından alt balkonun üstüne kadar, kavisli sınırlar
    float band(vec2 p, vec4 b, vec3 aT, vec3 aB, float sweep){
      float top = b.x + arc(p.x - b.z, aT), bot = b.y + arc(p.x - b.z, aB);
      float inY = smoothstep(top+1.5, top+3., p.y) * (1. - smoothstep(bot-3.5, bot-2., p.y));
      float inX = 1. - smoothstep(b.w*sweep-6., b.w*sweep-1., abs(p.x-b.z));
      return inY*inX;
    }
    void main(){
      vec2 p = (vS-uOff)/uScale, q = p;
      float t = uTime;
      if(uFx > .5){
        float away = smoothstep(105., 150., abs(p.x-uCx)), sky = 1. - smoothstep(380., 430., p.y);
        q.x += (sin(t*.06 + p.y*.011)*7. + sin(t*.13 + p.y*.037)*2.5) * away * sky;
        q.y += sin(t*.05 + p.x*.004)*2. * away * sky;
        float d = p.y - uWater;
        if(d > 0.){
          float k = d/(uImgSize.y-uWater);
          q.x += sin(p.y*.21 + t*1.4 + sin(p.x*.012 - t*.6)*1.8) * (1. + 7.*k);
          q.y += sin(p.y*.37 - t*1.1 + p.x*.006) * (.5 + 2.2*k);
          q.y = max(q.y, uWater+1.);
        }
      }
      vec3 c = tex(q);
      float l = dot(c, vec3(.3,.59,.11));
      vec3 warm = vec3(1., .70, .40);
      float sweep = 1. - pow(1. - clamp(uOn, 0., 1.), 2.);   // yumuşak açılış: hızlı başlar, sonda oturur
      float m = clamp(band(p, uBandA, uArcAT, uArcAB, sweep)*uIA + band(p, uBandB, uArcBT, uArcBB, 1.)*uIB + band(p, uBandH, uArcHT, uArcHB, 1.)*uIH, 0., 1.) * uOn;
      // yanan kat: ışıklı fotoğrafın kendisi (gerçek odalar, lambalar). Yoksa yedek: camın parlaklığından sıcak ışık.
      vec3 lit = warm * (.45 + 2.4*l);
      if(uHasLit > .5){
        // ışıklı fotoğrafta bazı katlar karanlık çizilmiş: o pencereler için bir üst / alt katın ışığını ödünç al
        // (komşu katların aralığı ve balkon kavisi neredeyse aynı, pencereler yerine oturur)
        float fh = uBandA.y - uBandA.x;
        vec3 l0 = texture2D(uLit, clamp(p/uImgSize, vec2(0.), vec2(1.))).rgb;
        // en parlak komşuyu seç: bir üst, bir alt, iki üst, iki alt kat
        vec3 nb = l0; float bn = dot(l0, vec3(.3,.59,.11)), b0 = bn;
        for(int i = 0; i < 4; i++){
          float o = (i < 2 ? 1. : 2.) * (mod(float(i), 2.) < .5 ? -1. : 1.);
          vec3 s = texture2D(uLit, clamp((p + vec2(0., o*fh))/uImgSize, vec2(0.), vec2(1.))).rgb;
          float bs = dot(s, vec3(.3,.59,.11)) * (i < 2 ? 1. : .97) * step(.12, s.r - s.b);   // yalnız sıcak pencere ışığı (gökyüzü elenir)
          if(bs > bn){ bn = bs; nb = s; }
        }
        lit = mix(l0, nb, smoothstep(.05, .2, bn - b0)) * (1. + .2*uPulse);
      }
      c = mix(c, lit, m);
      if(p.y > uWater){
        // denizdeki yansıma: dikeyde uzar, dalgalarla yatay şeritlere bölünür
        vec2 r = vec2(p.x + (q.x-p.x)*2.6, 2.*uWater - p.y + (q.y-p.y)*3.);
        float k = (p.y-uWater)/(uImgSize.y-uWater);
        float hA = uBandA.y-uBandA.x, hB = uBandB.y-uBandB.x, hH = uBandH.y-uBandH.x;
        vec4 rA = vec4(uBandA.x - hA*.6, uBandA.y + hA*.6, uBandA.z, uBandA.w*.9), rB = vec4(uBandB.x - hB*.6, uBandB.y + hB*.6, uBandB.z, uBandB.w*.9);
        vec4 rH = vec4(uBandH.x - hH*.6, uBandH.y + hH*.6, uBandH.z, uBandH.w*.9);
        float rm = band(r, rA, uArcAT, uArcAB, sweep)*uIA + band(r, rB, uArcBT, uArcBB, 1.)*uIB + band(r, rH, uArcHT, uArcHB, 1.)*uIH;
        float streak = smoothstep(.15, .85, .5 + .5*sin(p.y*1.9 + t*2.4 + sin(p.x*.045 + t*.8)*1.7));
        c += warm * rm * streak * .5 * uOn * (1.-k);
      }
      vec2 sv = vS/vec2(${W}.0, ${H}.0) - .5;
      c *= 1. - dot(sv, sv)*.45;
      float n = fract(sin(dot(vS + fract(t)*97., vec2(12.9898, 78.233)))*43758.5453);
      c += (n-.5)*.035;
      gl_FragColor = vec4(c, 1.);
    }`;

  let live = null, breath = 1;
  // Üç ayrı ışık yuvası: seçili kat (kalıcı), sönen önceki seçili kat, üzerine gelinen kat.
  // Böylece fareyle başka bir kata gelince seçili katın ışığı sönmüyor, iki ışık birbirine karışmıyor.
  const light = {
    sel: 16, prev: 0, hov: 0,
    is: new Spring(1, 1, .14), ip: new Spring(0, 1, .18), ih: new Spring(0, 1, .1),
    on: new Spring(0, 1, .55), pulse: 0,
  };

  function bandAt(ff) {
    const B = PHOTO.balconies, lerp = (a, b, t) => a + (b - a) * t;
    ff = clamp(ff, 1, FLOORS);
    const i = Math.floor(ff), t = ff - i, j = Math.min(i + 1, FLOORS);
    return [lerp(B[i], B[j], t), lerp(B[i - 1], B[j - 1], t), PHOTO.cx, lerp(PHOTO.hw(i), PHOTO.hw(j), t)];
  }

  // kesirli kat için üst ve alt balkon çizgisinin elips parametreleri (ışık katlar arasında kayarken)
  function arcAt(ff) {
    const A = PHOTO.arc, lerp = (a, b, t) => a.map((v, n) => v + (b[n] - v) * t);
    ff = clamp(ff, 1, FLOORS);
    const i = Math.floor(ff), t = ff - i, j = Math.min(i + 1, FLOORS);
    return [lerp(A[i], A[j], t), lerp(A[i - 1], A[j - 1], t)];
  }

  function makeLive(src) {
    const cv = document.createElement('canvas');
    cv.className = 'live';
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) return null;
    const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram();
    try { gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); } catch (e) { console.warn(e); return null; }
    gl.linkProgram(pr); gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n);
    const u = { lit: U('uLit'), hasLit: U('uHasLit'), img: U('uImg'), size: U('uImgSize'), off: U('uOff'), scale: U('uScale'), time: U('uTime'), pulse: U('uPulse'), on: U('uOn'), ia: U('uIA'), ib: U('uIB'), ih: U('uIH'), bandA: U('uBandA'), bandB: U('uBandB'), bandH: U('uBandH'), aAT: U('uArcAT'), aAB: U('uArcAB'), aBT: U('uArcBT'), aBB: U('uArcBB'), aHT: U('uArcHT'), aHB: U('uArcHB'), water: U('uWater'), fx: U('uFx'), cx: U('uCx') };
    const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // ışıklı kule fotoğrafı (aynı kadraj, pencereler yanık) — ikinci doku
    const ltx = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ltx);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx);
    let hasLit = false;
    firstOk(['img/kule-isikli.jpg', 'img/kule-isikli.webp']).then(ls => {
      if (!ls) return;
      const li = new Image(); li.src = ls;
      li.decode().then(() => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ltx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, li); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx); hasLit = true; });
    });

    let source = null, video = null;
    const img = new Image(); img.src = src;
    img.decode().then(() => { if (!video) { source = img; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); } });

    // kule döngü videosu varsa onu kullan (su ve bulut efekti kapanır, video zaten hareketli)
    exists('video/kule-dongu.mp4').then(ok => {
      if (!ok) return;
      const v = document.createElement('video');
      Object.assign(v, { src: 'video/kule-dongu.mp4', muted: true, loop: true, playsInline: true, autoplay: true });
      v.addEventListener('playing', () => { video = v; source = v; }, { once: true });
      v.play().catch(() => {});
    });

    const t0 = performance.now();
    return {
      el: cv,
      resize() { cv.width = Math.round(W * K); cv.height = Math.round(H * K); gl.viewport(0, 0, cv.width, cv.height); },
      draw(now) {
        if (!source) return;
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ltx);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx);
        if (video && video.readyState >= 2) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
        gl.uniform1i(u.img, 0);
        gl.uniform1i(u.lit, 1);
        gl.uniform1f(u.hasLit, hasLit && !video ? 1 : 0);
        gl.uniform2f(u.size, PHOTO.w, PHOTO.h);
        gl.uniform2f(u.off, pX(0), pY(0));
        gl.uniform1f(u.scale, pS());
        gl.uniform1f(u.time, reduce ? 0 : (now - t0) / 1000);
        gl.uniform1f(u.pulse, light.pulse);
        gl.uniform1f(u.water, WATER_Y);
        gl.uniform1f(u.fx, video || reduce ? 0 : 1);
        gl.uniform1f(u.cx, PHOTO.cx);
        const sF = clamp(light.sel, MIN, MAX), pF = light.prev, hF = light.hov;
        const aa = arcAt(sF), ap = arcAt(pF || sF), ah = arcAt(hF || sF);
        gl.uniform1f(u.on, light.on.x);
        gl.uniform1f(u.ia, light.is.x);
        gl.uniform1f(u.ib, pF ? light.ip.x : 0);
        gl.uniform1f(u.ih, hF ? light.ih.x : 0);
        gl.uniform4fv(u.bandA, bandAt(sF));
        gl.uniform4fv(u.bandB, bandAt(pF || sF));
        gl.uniform4fv(u.bandH, bandAt(hF || sF));
        gl.uniform3fv(u.aAT, aa[0]); gl.uniform3fv(u.aAB, aa[1]);
        gl.uniform3fv(u.aBT, ap[0]); gl.uniform3fv(u.aBB, ap[1]);
        gl.uniform3fv(u.aHT, ah[0]); gl.uniform3fv(u.aHB, ah[1]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  // sahne döngüsü: tuval görünürken sürekli çalışır
  let liveLast = 0;
  function liveLoop(now) {
    requestAnimationFrame(liveLoop);
    if (!live || document.hidden || zoom.x > .999) { liveLast = now; return; }
    const dt = Math.min(.05, (now - (liveLast || now)) / 1000); liveLast = now;
    if (sel !== light.sel) {   // seçim değişti: eski kat kendi yerinde söner, yenisi yerinde yanar
      light.prev = light.sel;
      light.ip.x = light.is.x; light.ip.v = light.is.v; light.ip.t = 0;
      light.is.x = 0; light.is.v = 0; light.is.t = 1;
      light.sel = sel;
    }
    const hv = hover || 0;
    if (hv !== light.hov) {    // üzerine gelinen kat: seçili ışık sönmeden, kısa ve hızlı bir yanma
      light.hov = hv;
      if (hv) { light.ih.x = 0; light.ih.v = 0; light.ih.t = 1; } else light.ih.t = 0;
    }
    for (const sp of [light.is, light.ip, light.ih, light.on]) { const n = Math.max(1, Math.ceil(dt * 240)); for (let k = 0; k < n; k++) sp.step(dt / n); }
    light.pulse *= Math.exp(-dt * 3.2);
    if (!reduce) breath = 1 + .014 * (.5 - .5 * Math.cos((now / 1000) / 22 * Math.PI * 2));
    render();
    live.draw(now);
  }

  firstOk(PHOTO.srcs).then(src => {
    if (!src) return;
    photoMode = true;
    FLOORS = MAX = PHOTO.balconies.length - 1;
    MIN = PHOTO.min;
    TX = pX(PHOTO.cx);
    $('#minL').textContent = MIN; $('#maxL').textContent = MAX;
    el.slider.setAttribute('aria-valuemin', MIN);
    el.slider.setAttribute('aria-valuemax', MAX);
    canvas.hidden = true;
    live = makeLive(src);
    if (live) {
      scene.insertBefore(live.el, $('#glowSel'));
      live.resize();
      light.sel = clamp(sel, MIN, MAX); light.prev = 0; light.hov = 0;
      light.is.x = 1; light.ip.x = 0; light.ih.x = 0;
      setTimeout(() => { light.on.t = 1; }, reduce ? 0 : 900);   // açılışta ışık ortadan yanarak gelir
      requestAnimationFrame(liveLoop);
    } else {
      const ph = $('#photo'); ph.src = src; ph.hidden = false;   // WebGL yoksa düz fotoğraf + CSS ışık
    }
    glow.fill(0);
    lastType = '';
    const qk = parseInt(new URLSearchParams(location.search).get('kat'), 10);
    const f = clamp(qk || sel, MIN, MAX); sel = 0; select(f);
    glow[f] = .85;
    layout();
  });

  select(16);
  glow[16] = .85;
  layout();
  kick();   // açılış animasyonunu başlat
})();
