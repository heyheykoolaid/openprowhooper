// ============================================================ procedural textures
const rnd = (() => {
  let s = 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
})();
function cnv(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}
function speckle(g, w, h, n, cols, smin = 1, smax = 3, a = 0.25) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = a * rnd();
    g.fillStyle = cols[(rnd() * cols.length) | 0];
    const s = smin + rnd() * (smax - smin);
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
  g.globalAlpha = 1;
}
function stains(g, w, h, n, col, rmin, rmax, a = 0.18) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w,
      y = rnd() * h,
      r = rmin + rnd() * (rmax - rmin);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col.replace('A', a * (0.4 + rnd() * 0.6)));
    gr.addColorStop(1, col.replace('A', 0));
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
function cracks(g, w, h, n, col = 'rgba(15,12,10,0.55)') {
  g.strokeStyle = col;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = rnd() * w,
      y = rnd() * h,
      a = rnd() * 6.28;
    g.lineWidth = 0.6 + rnd() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    const L = 8 + rnd() * 30;
    for (let k = 0; k < L; k++) {
      a += (rnd() - 0.5) * 0.9;
      x += Math.cos(a) * 4;
      y += Math.sin(a) * 4;
      g.lineTo(x, y);
      if (rnd() < 0.06) {
        g.stroke();
        g.beginPath();
        g.moveTo(x, y);
        a += 1.2;
      }
    }
    g.stroke();
  }
}
function drips(g, w, y0, n, col) {
  g.strokeStyle = col;
  for (let i = 0; i < n; i++) {
    const x = rnd() * w,
      L = 10 + rnd() * 80;
    g.lineWidth = 1 + rnd() * 3;
    g.globalAlpha = 0.15 + rnd() * 0.25;
    g.beginPath();
    g.moveTo(x, y0);
    g.lineTo(x + (rnd() - 0.5) * 3, y0 + L);
    g.stroke();
  }
  g.globalAlpha = 1;
}
function tex(c, rep = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(rep, rep);
  return t;
}
const TX = {};
function makeTextures() {
  let c, g;
  // asphalt
  [c, g] = cnv(512, 512);
  g.fillStyle = '#4a4744';
  g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 26000, ['#2b2a28', '#6b6660', '#57524c', '#3a3835', '#7d776f'], 1, 3, 0.5);
  stains(g, 512, 512, 14, 'rgba(10,8,6,A)', 20, 90, 0.35);
  stains(g, 512, 512, 6, 'rgba(120,110,95,A)', 30, 90, 0.15);
  cracks(g, 512, 512, 7);
  TX.asphalt = tex(c);
  // concrete
  [c, g] = cnv(512, 512);
  g.fillStyle = '#9b958b';
  g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 18000, ['#7f7a72', '#b3ada3', '#8c867d', '#6d685f'], 1, 2.5, 0.35);
  stains(g, 512, 512, 18, 'rgba(40,35,28,A)', 20, 110, 0.25);
  drips(g, 512, 0, 60, '#3b352c');
  cracks(g, 512, 512, 4, 'rgba(40,36,30,0.5)');
  g.strokeStyle = 'rgba(50,46,40,0.45)';
  g.lineWidth = 2;
  for (let x = 0; x <= 512; x += 256) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 512);
    g.stroke();
  }
  TX.concrete = tex(c);
  // brick
  [c, g] = cnv(512, 512);
  g.fillStyle = '#5b5148';
  g.fillRect(0, 0, 512, 512);
  const bw = 64,
    bh = 24;
  for (let y = 0; y < 512; y += bh)
    for (let x = -bw; x < 512; x += bw) {
      const ox = (((y / bh) % 2) * bw) / 2;
      const r = 120 + rnd() * 50,
        gg = 52 + rnd() * 25,
        b = 38 + rnd() * 20;
      g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`;
      g.fillRect(x + ox + 2, y + 2, bw - 4, bh - 4);
    }
  speckle(g, 512, 512, 14000, ['#2a1d16', '#a76a4f', '#5c3b2c'], 1, 2, 0.35);
  stains(g, 512, 512, 20, 'rgba(15,10,6,A)', 20, 120, 0.3);
  drips(g, 512, 0, 40, '#2a1f18');
  TX.brick = tex(c);
  // rubber playground mat
  [c, g] = cnv(256, 256);
  g.fillStyle = '#8a3a2e';
  g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 12000, ['#5d241c', '#a85042', '#3b2a22', '#c06b4d'], 1, 2, 0.6);
  stains(g, 256, 256, 6, 'rgba(20,10,5,A)', 20, 60, 0.3);
  TX.rubberMat = tex(c);
  [c, g] = cnv(256, 256);
  g.fillStyle = '#b79e76';
  g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 14000, ['#8c7656', '#d4bf98', '#6e5c44'], 1, 2, 0.6);
  TX.sand = tex(c);
  // court (asphalt w/ faded green + lines)
  [c, g] = cnv(512, 512);
  g.drawImage(TX.asphalt.image, 0, 0);
  g.fillStyle = 'rgba(52,84,66,0.55)';
  g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 6000, ['#2c2b29', '#7d776f'], 1, 3, 0.5);
  g.strokeStyle = 'rgba(225,215,190,0.55)';
  g.lineWidth = 7;
  g.strokeRect(20, 20, 472, 472);
  g.beginPath();
  g.arc(256, 20, 150, 0, Math.PI);
  g.stroke();
  g.strokeRect(186, 20, 140, 180);
  cracks(g, 512, 512, 5);
  TX.court = tex(c, 1);
  // painted metal (base color + chips + rust)
  const paint = hex => {
    const [c2, g2] = cnv(256, 256);
    g2.fillStyle = hex;
    g2.fillRect(0, 0, 256, 256);
    speckle(g2, 256, 256, 3000, ['#ffffff', '#000000'], 1, 2, 0.12);
    for (let i = 0; i < 60; i++) {
      g2.fillStyle = ['#6b3a1c', '#8a4b22', '#3d2617', '#b3a89a'][(rnd() * 4) | 0];
      g2.globalAlpha = 0.5 + rnd() * 0.5;
      g2.beginPath();
      g2.ellipse(rnd() * 256, rnd() * 256, 1 + rnd() * 7, 1 + rnd() * 4, rnd() * 3, 0, 7);
      g2.fill();
    }
    g2.globalAlpha = 1;
    stains(g2, 256, 256, 8, 'rgba(70,35,15,A)', 10, 50, 0.35);
    return tex(c2);
  };
  TX.paintRed = paint('#a8322a');
  TX.paintBlue = paint('#2e5f9a');
  TX.paintGreen = paint('#3f7a3a');
  TX.paintOrange = paint('#c9662a');
  TX.plasticYellow = paint('#d8a92a');
  TX.rust = paint('#6e3b1f');
  TX.dumpster = paint('#2f5b3a');
  TX.bin = paint('#3a3f44');
  [c, g] = cnv(256, 256);
  g.fillStyle = '#8d9296';
  g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 5000, ['#c9ced2', '#5e6367', '#a0a4a6'], 1, 3, 0.3);
  stains(g, 256, 256, 10, 'rgba(60,50,40,A)', 10, 50, 0.3);
  TX.galv = tex(c);
  [c, g] = cnv(256, 256);
  g.fillStyle = '#b8bcc0';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    g.fillStyle = `rgba(255,255,255,${rnd() * 0.15})`;
    g.fillRect(0, y, 256, 1);
  }
  stains(g, 256, 256, 10, 'rgba(50,40,30,A)', 10, 60, 0.3);
  TX.metalSlide = tex(c);
  [c, g] = cnv(256, 256);
  g.fillStyle = '#6a6e70';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(30,30,30,0.6)';
  g.lineWidth = 2;
  for (let i = -256; i < 512; i += 18) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 256, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(i + 256, 0);
    g.lineTo(i, 256);
    g.stroke();
  }
  stains(g, 256, 256, 8, 'rgba(70,35,15,A)', 10, 50, 0.4);
  TX.metalPlate = tex(c);
  [c, g] = cnv(256, 256);
  g.fillStyle = '#7a5a3a';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    g.fillStyle = `rgb(${(110 + rnd() * 30) | 0},${(80 + rnd() * 20) | 0},${(50 + rnd() * 15) | 0})`;
    g.fillRect(0, y + 2, 256, 28);
    for (let k = 0; k < 40; k++) {
      g.fillStyle = 'rgba(40,25,15,0.3)';
      g.fillRect(rnd() * 256, y + 2 + rnd() * 28, 20 + rnd() * 60, 1);
    }
  }
  stains(g, 256, 256, 8, 'rgba(20,15,10,A)', 10, 60, 0.4);
  TX.wood = tex(c);
  // chain link
  [c, g] = cnv(128, 128);
  g.clearRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(160,165,168,0.95)';
  g.lineWidth = 2.2;
  for (let i = -128; i < 256; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 128, 128);
    g.stroke();
    g.beginPath();
    g.moveTo(i + 128, 0);
    g.lineTo(i, 128);
    g.stroke();
  }
  TX.chainlink = tex(c);
  [c, g] = cnv(128, 128);
  g.fillStyle = '#4a3a2c';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(20,15,10,0.5)';
    g.fillRect(rnd() * 128, 0, 2 + rnd() * 3, 128);
  }
  TX.bark = tex(c);
  // the backboard: drawn once across its face (72 x 42 in), the shooter's square 24 x 18 in, centred, its bottom edge level with
  // the rim (owner, 2026-11-19: the lines sat anywhere, world-tiled like a wall texture)
  [c, g] = cnv(512, 302);
  g.fillStyle = '#e9e5dc';
  g.fillRect(0, 0, 512, 302);
  stains(g, 512, 302, 20, 'rgba(60,50,40,A)', 10, 60, 0.35);
  g.strokeStyle = '#c4462c';
  g.lineWidth = 9;
  g.strokeRect(9, 9, 494, 284);
  {
    const sw = 512 / 3,
      sh = (302 * 18) / 42,
      sb = 302 * (1 - 0.217);
    g.strokeRect(256 - sw / 2, sb - sh, sw, sh);
  }
  TX.backboard = tex(c, 1);
}

// ---- graffiti
const GRAF_WORDS = [
  'WHOOP',
  'PROPWASH',
  '1S LIFE',
  'SEND IT',
  'BRAAP',
  'TURTLE',
  'DSHOT',
  '65MM',
  'AIRMODE',
  'POWERLOOP',
  'GYRO',
  'NO FLY ZONE',
  'MATTY',
  'BUMP',
  'RIP BATT',
  'ARMED'
];
const GRAF_PAL = [
  ['#f2c230', '#e0472e', '#111'],
  ['#59d3e8', '#2a5bd7', '#0b0b0b'],
  ['#9be35a', '#1e8a52', '#101010'],
  ['#ff7ac8', '#8a2be2', '#120812'],
  ['#ffffff', '#e2312b', '#000'],
  ['#ffd27a', '#ff6a00', '#1a0f05'],
  ['#c9f', '#5b2ad1', '#0a0614']
];
function bubble(g, word, x, y, size, pal, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.font = `${size}px "Sedgwick Ave Display", "Permanent Marker", Impact, sans-serif`;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.textAlign = 'center';
  g.fillStyle = pal[2];
  for (let i = 1; i <= size / 10; i++) g.fillText(word, i, i); // 3D drop
  g.strokeStyle = pal[2];
  g.lineWidth = size * 0.22;
  g.strokeText(word, 0, 0);
  g.strokeStyle = '#fff';
  g.lineWidth = size * 0.12;
  g.strokeText(word, 0, 0);
  const gr = g.createLinearGradient(0, -size / 2, 0, size / 2);
  gr.addColorStop(0, pal[0]);
  gr.addColorStop(1, pal[1]);
  g.fillStyle = gr;
  g.fillText(word, 0, 0);
  g.globalAlpha = 0.7;
  g.fillStyle = '#fff';
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.ellipse((rnd() - 0.5) * size * word.length * 0.45, -size * 0.18, size * 0.04, size * 0.09, 0.4, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  g.strokeStyle = pal[1];
  const w = g.measureText(word).width;
  for (let i = 0; i < word.length * 1.5; i++) {
    const dx = (rnd() - 0.5) * w,
      L = size * (0.2 + rnd() * 0.8);
    g.lineWidth = 2 + rnd() * size * 0.04;
    g.beginPath();
    g.moveTo(dx, size * 0.3);
    g.lineTo(dx, size * 0.3 + L);
    g.stroke();
    g.beginPath();
    g.arc(dx, size * 0.3 + L, g.lineWidth * 0.8, 0, 7);
    g.fillStyle = pal[1];
    g.fill();
  }
  g.restore();
}
function tag(g, x, y, size, col) {
  g.save();
  g.translate(x, y);
  g.rotate((rnd() - 0.5) * 0.5);
  g.font = `${size}px "Permanent Marker", cursive`;
  g.fillStyle = col;
  g.globalAlpha = 0.85;
  const w = ['krz', 'TPW', 'whp!', 'Ø65', 'acro', 'yaw', 'zap', 'fpv', 'nrv', 'sk8'][(rnd() * 10) | 0];
  g.fillText(w, 0, 0);
  g.lineWidth = 2;
  g.strokeStyle = col;
  g.beginPath();
  g.moveTo(0, size * 0.25);
  g.quadraticCurveTo(size, size * 0.6, size * 2, size * 0.1);
  g.stroke();
  g.restore();
}
function stencil(g, x, y, size, text) {
  g.save();
  g.font = `bold ${size}px "Bungee", Impact`;
  g.fillStyle = 'rgba(20,20,20,0.82)';
  g.fillText(text, x, y);
  g.restore();
}
// ---- graffiti by heyheykoolaid and friends, including Atlas the Goose (assets/graffiti/)
const ART = {};
async function loadArt() {
  await Promise.all(
    (window.PW_ART || []).map(
      a =>
        new Promise(res => {
          const im = new Image();
          im.onload = () => {
            ART[a.name] = im;
            res();
          };
          im.onerror = () => res();
          im.src = a.src;
        })
    )
  );
}
function sprayArt(g, im, cx, cy, hPx, rot) {
  const w = (hPx * im.width) / im.height;
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.ellipse(0, 0, w * 0.56, hPx * 0.56, 0, 0, 7);
  g.fill(); // buffed patch
  g.globalCompositeOperation = 'source-over';
  g.shadowColor = 'rgba(10,10,10,0.45)';
  g.shadowBlur = Math.max(2, hPx * 0.025); // overspray
  g.globalAlpha = 0.95;
  g.drawImage(im, -w / 2, -hPx / 2, w, hPx);
  g.shadowBlur = 0;
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-out'; // wear
  for (let i = 0, n = (w * hPx) / 260; i < n; i++) {
    g.fillStyle = `rgba(0,0,0,${0.12 + rnd() * 0.45})`;
    const s = 1 + rnd() * 2.5;
    g.fillRect((rnd() - 0.5) * w, (rnd() - 0.5) * hPx, s, s);
  }
  g.restore();
}
const graffitiRotation = ['heyhey', 'mopenguinz', 'clappy', 'atlas', 'fpvyourworld', 'byteme', 'ridgeripper', 'rwdc', 'toasty'];
let artTurn = 0;
function graffitiTexture(wM, hM, density = 1, opts = {}) {
  const ppm = opts.ppm || 64;
  const W = Math.min(4096, Math.round(wM * ppm)),
    H = Math.min(2048, Math.round(hM * ppm));
  const [c, g] = cnv(W, H);
  const n = Math.max(1, Math.round((wM / 6) * density));
  const sx = W / wM,
    sy = H / hM;
  // pieces of the pilot's own art get their own spot on the wall: words are painted around them, not under them
  const artBoxes = (opts.art || [])
    .filter(a => ART[a.name])
    .map(a => {
      const im = ART[a.name],
        hp = a.h * sy,
        wp = (hp * im.width) / im.height;
      return { x0: a.x * W - wp * 0.62, x1: a.x * W + wp * 0.62, y0: H - a.y * sy - hp * 0.62, y1: H - a.y * sy + hp * 0.62 };
    });
  const clash = (x, y, s, word) => {
    const hw = s * word.length * 0.3;
    return artBoxes.some(b => x + hw > b.x0 && x - hw < b.x1 && y + s * 0.6 > b.y0 && y - s * 0.6 < b.y1);
  };
  for (let i = 0; i < n; i++) {
    const word = GRAF_WORDS[(rnd() * GRAF_WORDS.length) | 0],
      pal = GRAF_PAL[(rnd() * GRAF_PAL.length) | 0];
    const size = (0.6 + rnd() * 0.9) * sy * (opts.big || 1);
    const yM = opts.top ? hM * 0.5 : Math.min(hM - 0.8, 0.9 + rnd() * 1.6);
    const x = ((i + 0.5 + (rnd() - 0.5) * 0.6) * W) / n,
      y = H - yM * sy;
    if (!clash(x, y, size, word)) bubble(g, word, x, y, size, pal, (rnd() - 0.5) * 0.15);
  }
  for (let i = 0; i < n * 5; i++)
    tag(
      g,
      rnd() * W,
      H - (0.3 + rnd() * 2.2) * sy,
      (0.15 + rnd() * 0.25) * sy,
      ['#111', '#e8e8e8', '#d23', '#2ad', '#fd3'][(rnd() * 5) | 0]
    );
  if (opts.stencil) stencil(g, W * 0.1, H - 2.4 * sy, 0.45 * sy, opts.stencil);
  if (opts.heaven) bubble(g, 'OPEN PRO WHOOPER', W * 0.5, H * 0.18, H * 0.14, ['#ffe14a', '#ff3d2e', '#111'], -0.03);
  for (const a of opts.art || []) if (ART[a.name]) sprayArt(g, ART[a.name], a.x * W, H - a.y * sy, a.h * sy, a.rot || 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ============================================================ materials & geometry helpers
const MAT = {};
// ---- the vaporwave school's look: pastel concrete, chrome that mirrors the sunset, glowing acrylic and neon, CRT static
function vaporMats() {
  let c, g;
  // the infinite grid floor (one 2 m cell per tile) and its glow
  for (const glow of [false, true]) {
    [c, g] = cnv(256, 256);
    g.fillStyle = glow ? '#000' : '#160a36';
    g.fillRect(0, 0, 256, 256);
    if (!glow) {
      const rg = g.createRadialGradient(128, 128, 20, 128, 128, 180);
      rg.addColorStop(0, 'rgba(90,40,150,0.35)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, 256, 256);
    }
    g.shadowBlur = glow ? 10 : 6;
    for (const [col, w] of [
      ['#ff4fd8', 5],
      ['#7df9ff', 2]
    ]) {
      g.strokeStyle = col;
      g.shadowColor = col;
      g.lineWidth = w;
      g.strokeRect(0, 0, 256, 256);
    }
    TX[glow ? 'vGridE' : 'vGrid'] = tex(c);
  }
  [c, g] = cnv(256, 256);
  g.fillStyle = '#d9cdf2';
  g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 5000, ['#c7b8ea', '#eadcff', '#bfaee0']);
  g.strokeStyle = 'rgba(255,120,220,0.5)';
  g.lineWidth = 3;
  g.strokeRect(0, 0, 256, 256);
  TX.vTile = tex(c);
  [c, g] = cnv(256, 256);
  for (let y = 0; y < 2; y++)
    for (let x = 0; x < 2; x++) {
      g.fillStyle = (x + y) % 2 ? '#9fe9d2' : '#f2b6dc';
      g.fillRect(x * 128, y * 128, 128, 128);
    }
  speckle(g, 256, 256, 6000, ['rgba(255,255,255,0.25)', 'rgba(60,30,90,0.12)']);
  TX.vChecker = tex(c);
  [c, g] = cnv(128, 128);
  const id = g.createImageData(128, 128);
  for (let i = 0; i < id.data.length; i += 4) {
    const v = 40 + Math.floor(rnd() * 200),
      row = ((i / 4 / 128) | 0) % 3 === 0 ? 0.55 : 1;
    id.data[i] = v * 0.75 * row;
    id.data[i + 1] = v * row;
    id.data[i + 2] = Math.min(255, v * 1.15) * row;
    id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  TX.crt = tex(c);
  [c, g] = cnv(256, 256);
  g.fillStyle = '#f4f0fa';
  g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 7000, ['#ffffff', '#e6dff2', '#ded4ee']);
  TX.vPlaster = tex(c); // smooth painted concrete: clean, so the pastels stay pastel
  const P = (hex, o = {}) => new THREE.MeshStandardMaterial({ color: hex, map: TX.vPlaster, roughness: 0.78, metalness: 0.02, ...o });
  MAT.vConcrete = P(0xd8cdf0);
  MAT.vLav = P(0xb9a2f5);
  MAT.vPink = P(0xf7a8d2);
  MAT.vMint = P(0xa4f0d4);
  MAT.vRubber = new THREE.MeshStandardMaterial({ color: 0x86ecd0, roughness: 1 });
  MAT.marble = new THREE.MeshStandardMaterial({ color: 0xf7f1ff, roughness: 0.32, metalness: 0.04 });
  MAT.chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.06, envMapIntensity: 1.3 });
  MAT.acrylic = new THREE.MeshStandardMaterial({
    color: 0xa6f4ff,
    transparent: true,
    opacity: 0.4,
    roughness: 0.08,
    metalness: 0.25,
    emissive: 0x39d2ff,
    emissiveIntensity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  for (const [k, hex] of [
    ['neonPink', 0xff3fd0],
    ['neonCyan', 0x55f6ff],
    ['neonPurple', 0xb26bff],
    ['neonYellow', 0xfff36a]
  ])
    MAT[k] = new THREE.MeshBasicMaterial({ color: hex, toneMapped: false });
  MAT.crt = new THREE.MeshBasicMaterial({ map: TX.crt, toneMapped: false });
  MAT.vPlaza = new THREE.MeshStandardMaterial({ map: TX.vTile, color: 0xb9a9e8, roughness: 0.7, metalness: 0.05 });
  MAT.vRubberFloor = new THREE.MeshStandardMaterial({ map: TX.vChecker, roughness: 1 });
  MAT.blossom = new THREE.MeshStandardMaterial({ color: 0xff8dbc, roughness: 0.85, flatShading: true }); // Clappy Park's sakura
  MAT.fluoro = new THREE.MeshBasicMaterial({ color: 0xf2f8ff, toneMapped: false });
  MAT.glass = new THREE.MeshStandardMaterial({ color: 0x2c3a4a, roughness: 0.12, metalness: 0.7, emissive: 0x0d1620 }); // windows                         // More Warehouse's tube lights
  MAT.vChromeFloor = new THREE.MeshStandardMaterial({
    map: TX.vTile,
    color: 0xcfc2ff,
    roughness: 0.12,
    metalness: 0.92,
    envMapIntensity: 1.1
  });
  MAT.vGrid = new THREE.MeshStandardMaterial({
    map: TX.vGrid,
    emissiveMap: TX.vGridE,
    emissive: 0xffffff,
    emissiveIntensity: 0.9,
    roughness: 0.4,
    metalness: 0.25
  });
}
// ---- Vessel Night Cruise (was Ship Drugs; theme 'vice'): a gaudy 1980s cruise ship in a night-time police raid. Materials first.
function viceMats() {
  let c, g;
  const S2 = (hex, o = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.5, metalness: 0.05, ...o }),
    B = hex => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false });
  // loud geometric carpet: zig-zags, triangles and Memphis squiggles on deep purple
  [c, g] = cnv(256, 256);
  g.fillStyle = '#1c0b38';
  g.fillRect(0, 0, 256, 256);
  g.lineWidth = 7;
  for (let y = 0; y < 256; y += 64) {
    g.strokeStyle = ['#ff3fd0', '#55f6ff', '#b6ff3c', '#b26bff'][y / 64];
    g.beginPath();
    for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + 18 + ((x / 32) % 2 ? 22 : 0));
    g.stroke();
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = ['#ff3fd0', '#55f6ff', '#fff36a', '#b6ff3c'][i % 4];
    const x = rnd() * 256,
      y = rnd() * 256,
      r = 6 + rnd() * 8;
    g.beginPath();
    g.moveTo(x, y - r);
    g.lineTo(x + r, y + r);
    g.lineTo(x - r, y + r);
    g.closePath();
    g.fill();
  }
  TX.carpet = tex(c);
  MAT.carpet = S2(0xffffff, { map: TX.carpet, roughness: 0.95 });
  // Memphis wallpaper: pastel teal with pink squiggles and black confetti (the corridors' walls; drawn wavy in maps.js)
  [c, g] = cnv(256, 256);
  g.fillStyle = '#7fe0d0';
  g.fillRect(0, 0, 256, 256);
  g.lineWidth = 6;
  g.strokeStyle = '#ff6fb8';
  for (let y = 20; y < 256; y += 48) {
    g.beginPath();
    for (let x = 0; x <= 256; x += 4) g.lineTo(x, y + Math.sin(x / 14 + y) * 8);
    g.stroke();
  }
  for (let i = 0; i < 70; i++) {
    g.fillStyle = i % 3 ? '#1b1030' : '#fff36a';
    g.fillRect(rnd() * 256, rnd() * 256, 3 + rnd() * 9, 3);
  }
  TX.memphis = tex(c);
  MAT.memphis = S2(0xffffff, { map: TX.memphis, roughness: 0.7 });
  [c, g] = cnv(256, 256);
  g.fillStyle = '#f6a8d0';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#2b1550';
  g.lineWidth = 5;
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    const x = rnd() * 256,
      y = rnd() * 256;
    g.arc(x, y, 10 + rnd() * 16, 0, Math.PI * 1.3);
    g.stroke();
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = ['#55f6ff', '#1b1030', '#fff36a'][i % 3];
    g.save();
    g.translate(rnd() * 256, rnd() * 256);
    g.rotate(rnd() * 3);
    g.fillRect(-6, -2, 12, 4);
    g.restore();
  }
  TX.memphisPink = tex(c);
  MAT.memphisPink = S2(0xffffff, { map: TX.memphisPink, roughness: 0.7 });
  // checkerboard dance floor and pool tiles: glossy, so the neon smears across them
  [c, g] = cnv(256, 256);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      g.fillStyle = (x + y) % 2 ? '#111018' : '#eae6f2';
      g.fillRect(x * 64, y * 64, 64, 64);
    }
  TX.checker = tex(c);
  MAT.checker = S2(0xffffff, { map: TX.checker, roughness: 0.12, metalness: 0.2 });
  [c, g] = cnv(256, 256);
  g.fillStyle = '#7fd8e6';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#e8fbff';
  g.lineWidth = 3;
  for (let i = 0; i <= 256; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }
  speckle(g, 256, 256, 1500, ['rgba(40,90,110,0.25)']);
  TX.poolTile = tex(c);
  MAT.poolTile = S2(0xffffff, { map: TX.poolTile, roughness: 0.2 });
  [c, g] = cnv(128, 128);
  g.fillStyle = '#9fd6ff';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#e6f6ff';
  g.lineWidth = 4;
  for (let i = 0; i <= 128; i += 32) {
    g.strokeRect(i, 0, 0, 128);
    g.strokeRect(0, i, 128, 0);
  }
  TX.glassBlock = tex(c);
  MAT.glassBlock = new THREE.MeshStandardMaterial({
    map: TX.glassBlock,
    transparent: true,
    opacity: 0.55,
    roughness: 0.15,
    metalness: 0.1
  });
  // the ship, the deck, the raid
  MAT.hullWhite = S2(0xeceff2, { roughness: 0.35 });
  MAT.hullNavy = S2(0x13183a, { roughness: 0.4 });
  MAT.deckWet = S2(0x2a2a33, { roughness: 0.14, metalness: 0.35 });
  [c, g] = cnv(256, 256);
  g.fillStyle = '#6a4a32';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 16) {
    g.fillStyle = i % 32 ? '#5e412b' : '#73513a';
    g.fillRect(0, i, 256, 14);
  }
  TX.teak = tex(c);
  MAT.teakWet = S2(0xffffff, { map: TX.teak, roughness: 0.18, metalness: 0.15 });
  MAT.brass = S2(0xd4a64a, { metalness: 0.9, roughness: 0.28 });
  MAT.lifeboat = S2(0xff6a1a, { roughness: 0.5, emissive: 0x6a2000, emissiveIntensity: 0.6 });
  MAT.craneYellow = S2(0xf0b81e, { roughness: 0.55, metalness: 0.3, emissive: 0x4a3400, emissiveIntensity: 0.5 });
  /* safety colours stay readable at night */ MAT.rust = S2(0x5a3a2a, { roughness: 0.9 });
  MAT.contraband = S2(0xf4f4f4, { roughness: 0.1, metalness: 0.05 });
  MAT.feltGreen = S2(0x0f6a3a, { roughness: 0.95 });
  MAT.carBlack = S2(0x101014, { metalness: 0.6, roughness: 0.25 });
  MAT.carWhite = S2(0xe8e8ea, { metalness: 0.5, roughness: 0.3 });
  MAT.doorWood = S2(0x8a5a3a, { roughness: 0.6 });
  MAT.mirrorFrame = S2(0xe0c070, { metalness: 0.8, roughness: 0.3 });
  MAT.sawhorse = S2(0xf2f2f2, { roughness: 0.6 });
  MAT.coneOrange = S2(0xff7a1a);
  [c, g] = cnv(256, 32);
  g.fillStyle = '#ffd400';
  g.fillRect(0, 0, 256, 32);
  g.fillStyle = '#111';
  g.font = 'bold 22px sans-serif';
  for (let x = 0; x < 256; x += 128) g.fillText('CRIME SCENE', x + 4, 24);
  TX.tape = tex(c);
  MAT.tape = new THREE.MeshBasicMaterial({ map: TX.tape, toneMapped: false });
  [c, g] = cnv(64, 64);
  g.fillStyle = '#ffd400';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#111';
  for (let i = -64; i < 128; i += 22) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 11, 0);
    g.lineTo(i - 53, 64);
    g.lineTo(i - 64, 64);
    g.fill();
  }
  TX.hazard = tex(c);
  MAT.hazard = S2(0xffffff, { map: TX.hazard });
  MAT.slideTube = new THREE.MeshStandardMaterial({
    color: 0x66f0ff,
    transparent: true,
    opacity: 0.22,
    roughness: 0.1,
    metalness: 0.1,
    depthWrite: false,
    emissive: 0x2288aa,
    emissiveIntensity: 0.6
  });
  // glowing: neon tubes, police lights, sodium lamps, UV chalk (all on the bloom layer)
  MAT.neonLime = B(0xb6ff3c);
  MAT.neonMagenta = B(0xff2fb8);
  MAT.policeRed = B(0xff003c);
  MAT.policeBlue = B(0x0088ff);
  MAT.sodium = B(0xffa040);
  MAT.uvChalk = B(0xe8f4ff);
  MAT.windowLit = B(0xffd9a0);
  MAT.holo = new THREE.MeshBasicMaterial({ color: 0xff6fe8, transparent: true, opacity: 0.45, toneMapped: false, depthWrite: false });
}
// The night harbour: indigo sky, a striped synthwave sun sitting on the water beyond the bow, the grid running out to it,
// purple haze, a far shore of dark towers, black glossy water, and hallucinations drifting over the ship (visual only).
const VICE = { strobes: [], hallu: [], t: 0 };
function viceBackdrop() {
  const stops = [
    [0, '#05030f'],
    [0.32, '#120a34'],
    [0.45, '#3a1460'],
    [0.5, '#a0287a'],
    [0.52, '#ff5f8a'],
    [0.54, '#2a0f4a'],
    [1, '#05040c']
  ];
  const [sc, sg] = cnv(16, 512),
    gr = sg.createLinearGradient(0, 0, 0, 512);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  sg.fillStyle = gr;
  sg.fillRect(0, 0, 16, 512);
  const skyT = new THREE.CanvasTexture(sc);
  skyT.colorSpace = THREE.SRGBColorSpace;
  playRoot.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(320, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })
    )
  );
  // what wet decks, chrome and brass reflect: the same night with the sun and the police lights in it
  const [ec, eg] = cnv(256, 128),
    eg2 = eg.createLinearGradient(0, 0, 0, 128);
  for (const [o, c] of stops) eg2.addColorStop(o, c);
  eg.fillStyle = eg2;
  eg.fillRect(0, 0, 256, 128);
  for (const [x, col] of [
    [40, '#ff003c'],
    [70, '#0088ff'],
    [190, '#ffa040'],
    [128, '#ff6fb8']
  ]) {
    const rg = eg.createRadialGradient(x, 66, 1, x, 66, 18);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    eg.fillStyle = rg;
    eg.fillRect(0, 0, 256, 128);
  }
  const envT = new THREE.CanvasTexture(ec);
  envT.colorSpace = THREE.SRGBColorSpace;
  envT.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = envT;
  scene.fog = new THREE.Fog(0x2a1040, 40, 210);
  const [uc, ug] = cnv(256, 256),
    ugr = ug.createLinearGradient(0, 0, 0, 256);
  ugr.addColorStop(0, '#ffe45c');
  ugr.addColorStop(0.5, '#ff6a6a');
  ugr.addColorStop(1, '#d01fa0');
  ug.fillStyle = ugr;
  ug.beginPath();
  ug.arc(128, 128, 126, 0, 7);
  ug.fill();
  ug.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 8; i++) ug.fillRect(0, 132 + i * 15, 256, 2 + i * 1.5);
  const sunDir = new THREE.Vector3(0.95, 0.07, 0.3).normalize(),
    sunM = new THREE.Mesh(
      new THREE.CircleGeometry(70, 48),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(uc), transparent: true, fog: false, toneMapped: false, depthWrite: false })
    );
  sunM.material.map.colorSpace = THREE.SRGBColorSpace;
  sunM.position.copy(sunDir).multiplyScalar(295);
  sunM.lookAt(0, 10, 0);
  sunM.layers.enable(1);
  playRoot.add(sunM);
  playRoot.add(new THREE.HemisphereLight(0x6a5cff, 0x1a0820, 0.75));
  const moon = new THREE.DirectionalLight(0x9a8cff, 0.9);
  moon.position.set(-40, 60, 30);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  {
    const B = world.bounds || { x: [-60, 60], z: [-40, 40] },
      R = Math.max(40, ...B.x.map(Math.abs), ...B.z.map(Math.abs)) + 4,
      sh = moon.shadow.camera;
    sh.left = -R;
    sh.right = R;
    sh.top = R;
    sh.bottom = -R;
    sh.near = 1;
    sh.far = 220;
  }
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.03;
  playRoot.add(moon);
  playRoot.add(moon.target);
  // the harbour: black glossy water, and the grid running out to the sun beyond 120 m
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700),
    MAT.water || (MAT.water = new THREE.MeshStandardMaterial({ color: 0x05060f, roughness: 0.06, metalness: 0.85, envMapIntensity: 1.4 }))
  );
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  water.renderOrder = -10;
  playRoot.add(water);
  const grid = new THREE.Mesh(new THREE.RingGeometry(120, 340, 64, 1), MAT.vGrid.clone());
  grid.material.transparent = true;
  grid.material.opacity = 0.5;
  grid.material.depthWrite = false;
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = 0.02;
  const guv = grid.geometry.attributes.uv,
    gp = grid.geometry.attributes.position;
  for (let i = 0; i < guv.count; i++) guv.setXY(i, gp.getX(i) / 4, gp.getY(i) / 4);
  grid.layers.enable(1);
  playRoot.add(grid);
  // the far shore: dark towers with a few lit windows, all round beyond the haze
  const tower = new THREE.MeshBasicMaterial({ color: 0x0a0618, fog: false }),
    lit = new THREE.MeshBasicMaterial({ color: 0xff8ad8, fog: false, toneMapped: false });
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + rnd() * 0.08;
    if (Math.abs(a - 0.31) < 0.25) continue;
    const R = 230 + rnd() * 40,
      h = 14 + rnd() * 45,
      w = 8 + rnd() * 12,
      m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), tower);
    m.position.set(Math.cos(a) * R, h / 2, Math.sin(a) * R);
    playRoot.add(m);
    for (let k = 0; k < 4; k++) {
      const wnd = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), lit);
      wnd.position.set(
        m.position.x - Math.cos(a) * (w / 2 + 0.1),
        4 + rnd() * (h - 6),
        m.position.z - Math.sin(a) * (w / 2 + 0.1) + (rnd() - 0.5) * w * 0.6
      );
      wnd.lookAt(0, wnd.position.y, 0);
      wnd.layers.enable(1);
      playRoot.add(wnd);
    }
  }
  // hallucinations over the ship: translucent neon pills, wireframe palms, geometric eyes; they drift (viceTick), and are not solid
  VICE.hallu = [];
  const H = (m, x, y, z, spin) => {
    m.position.set(x, y, z);
    m.layers.enable(1);
    playRoot.add(m);
    VICE.hallu.push({ m, y, ph: rnd() * 6.28, spin });
  };
  for (let i = 0; i < 9; i++) {
    const pill = new THREE.Group(),
      col = [0xff2fb8, 0x55f6ff, 0xb6ff3c, 0xb26bff][i % 4],
      half = mat => new THREE.Mesh(new THREE.CapsuleGeometry(1.2, 2.4, 6, 12), mat);
    const a = half(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, toneMapped: false, depthWrite: false }));
    pill.add(a);
    pill.rotation.z = rnd() * 3;
    H(pill, -40 + i * 11 + rnd() * 4, 30 + rnd() * 12, -14 + rnd() * 28, 0.25 + rnd() * 0.3);
  }
  const wire = col => new THREE.LineBasicMaterial({ color: col, toneMapped: false, transparent: true, opacity: 0.8 });
  // wireframe mushrooms (the pilot: the palms read as a weird shape): a domed cap, gills under it, a stem, spots on top
  for (let i = 0; i < 5; i++) {
    const mush = new THREE.Group(),
      m = wire([0xb6ff3c, 0x55f6ff, 0xff2fb8][i % 3]),
      m2 = wire([0xff2fb8, 0xfff36a, 0xb6ff3c][i % 3]);
    const stem = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.75, 1.05, 4.2, 10, 3)), m);
    stem.position.y = 2.1;
    mush.add(stem);
    const cap = new THREE.LineSegments(
      new THREE.WireframeGeometry(new THREE.SphereGeometry(3.2, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2)),
      m
    );
    cap.scale.y = 0.62;
    cap.position.y = 4.1;
    mush.add(cap);
    const gills = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.RingGeometry(0.8, 3.2, 20, 1)), m2);
    gills.rotation.x = Math.PI / 2;
    gills.position.y = 4.1;
    mush.add(gills);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3,
        r = k % 2 ? 1.9 : 1.1,
        y = 4.1 + Math.sqrt(Math.max(0, 1 - (r / 3.2) ** 2)) * 3.2 * 0.62;
      const spot = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CircleGeometry(0.42, 8)), m2);
      spot.position.set(Math.cos(a) * r, y + 0.02, Math.sin(a) * r);
      spot.lookAt(spot.position.x * 2, y + 3, spot.position.z * 2);
      mush.add(spot);
    }
    mush.rotation.z = (rnd() - 0.5) * 0.3;
    H(mush, -45 + i * 22 + rnd() * 6, 25 + rnd() * 6, (i % 2 ? 22 : -26) + rnd() * 4, 0.08);
  }
  for (let i = 0; i < 4; i++) {
    const eye = new THREE.Group(),
      white = new THREE.Mesh(
        new THREE.IcosahedronGeometry(2.2, 1),
        new THREE.MeshBasicMaterial({ color: 0xeef2ff, transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false })
      ),
      iris = new THREE.Mesh(
        new THREE.CircleGeometry(1.0, 6),
        new THREE.MeshBasicMaterial({ color: [0xff2fb8, 0x55f6ff][i % 2], toneMapped: false })
      ),
      pupil = new THREE.Mesh(new THREE.CircleGeometry(0.45, 6), new THREE.MeshBasicMaterial({ color: 0x05030f }));
    iris.position.z = 2.15;
    pupil.position.z = 2.17;
    eye.add(white, iris, pupil);
    H(eye, -30 + i * 24, 38 + rnd() * 6, i % 2 ? -6 : 8, 0.05);
    VICE.hallu[VICE.hallu.length - 1].eye = true;
  }
}
// every frame on the ship: police lights strobe (red and blue in turns), hallucinations bob, turn and watch the quad
function viceTick(dt, at) {
  VICE.t += dt;
  const t = VICE.t,
    red = Math.floor(t * 4) % 2 === 0,
    flash = (t * 8) % 1 < 0.5;
  if (MAT.policeRed) MAT.policeRed.color.setHex(red && flash ? 0xff003c : 0x2a0008);
  if (MAT.policeBlue) MAT.policeBlue.color.setHex(!red && flash ? 0x0088ff : 0x001428);
  for (const L of VICE.strobes) L.l.intensity = L.base * ((L.blue ? !red : red) && flash ? 1 : 0.05);
  for (const h of VICE.hallu) {
    h.m.position.y = h.y + Math.sin(t * 0.4 + h.ph) * 1.6;
    if (h.eye && at) h.m.lookAt(at);
    else h.m.rotation.y += dt * h.spin;
  }
}
function vaporBackdrop() {
  // sky: indigo overhead, magenta, then a hot pink-orange band at the horizon
  const stops = [
    [0, '#0d0530'],
    [0.3, '#35107a'],
    [0.44, '#a4288f'],
    [0.5, '#ff5fa2'],
    [0.535, '#ffb07a'],
    [0.56, '#5a1f7a'],
    [1, '#12063a']
  ];
  const [sc, sg] = cnv(16, 512),
    gr = sg.createLinearGradient(0, 0, 0, 512);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  sg.fillStyle = gr;
  sg.fillRect(0, 0, 16, 512);
  const skyT = new THREE.CanvasTexture(sc);
  skyT.colorSpace = THREE.SRGBColorSpace;
  playRoot.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(320, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })
    )
  );
  // what the chrome reflects: the same sky with the sun in it
  const [ec, eg] = cnv(256, 128),
    eg2 = eg.createLinearGradient(0, 0, 0, 128);
  for (const [o, c] of stops) eg2.addColorStop(o, c);
  eg.fillStyle = eg2;
  eg.fillRect(0, 0, 256, 128);
  const sunG = eg.createRadialGradient(150, 60, 2, 150, 60, 34);
  sunG.addColorStop(0, '#fff6b0');
  sunG.addColorStop(0.4, '#ff8fc0');
  sunG.addColorStop(1, 'rgba(255,80,170,0)');
  eg.fillStyle = sunG;
  eg.fillRect(0, 0, 256, 128);
  const envT = new THREE.CanvasTexture(ec);
  envT.colorSpace = THREE.SRGBColorSpace;
  envT.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = envT;
  scene.fog = new THREE.Fog(0x6b2a90, 45, 230);
  // the sun: a striped disc sitting on the horizon behind the hall
  const [uc, ug] = cnv(256, 256),
    ugr = ug.createLinearGradient(0, 0, 0, 256);
  ugr.addColorStop(0, '#fff47c');
  ugr.addColorStop(0.55, '#ff8a5c');
  ugr.addColorStop(1, '#ff2fa6');
  ug.fillStyle = ugr;
  ug.beginPath();
  ug.arc(128, 128, 126, 0, 7);
  ug.fill();
  ug.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) {
    const y = 138 + i * 17;
    ug.fillRect(0, y, 256, 3 + i * 1.6);
  }
  const sunDir = new THREE.Vector3(-0.5, 0.115, -0.86).normalize(),
    sunM = new THREE.Mesh(
      new THREE.CircleGeometry(62, 48),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(uc), transparent: true, fog: false, toneMapped: false, depthWrite: false })
    );
  sunM.material.map.colorSpace = THREE.SRGBColorSpace;
  sunM.position.copy(sunDir).multiplyScalar(290);
  sunM.lookAt(0, 20, 0);
  sunM.layers.enable(1);
  playRoot.add(sunM);
  // low, permanent sunset light with long shadows; a cool rim light from the other side keeps silhouettes readable
  playRoot.add(new THREE.HemisphereLight(0xffb0e0, 0x6a4fb8, 1.35));
  const sun = new THREE.DirectionalLight(0xffa6cf, 2.5);
  sun.position.copy(sunDir).multiplyScalar(70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sh = sun.shadow.camera;
  sh.left = -46;
  sh.right = 46;
  sh.top = 46;
  sh.bottom = -46;
  sh.near = 1;
  sh.far = 190;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  playRoot.add(sun);
  playRoot.add(sun.target);
  const rim = new THREE.DirectionalLight(0x66e6ff, 0.75);
  rim.position.set(30, 18, 40);
  playRoot.add(rim);
  // the grid floor, out to the fog
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), MAT.vGrid);
  gnd.rotation.x = -Math.PI / 2;
  gnd.receiveShadow = true;
  gnd.renderOrder = -10;
  const guv = gnd.geometry.attributes.uv;
  for (let i = 0; i < guv.count; i++) guv.setXY(i, guv.getX(i) * 350, guv.getY(i) * 350);
  playRoot.add(gnd);
  // wireframe mountains on the horizon
  const fill = new THREE.MeshBasicMaterial({ color: 0x1a0b3f, fog: false }),
    edge = [new THREE.LineBasicMaterial({ color: 0xff4fd8, fog: false }), new THREE.LineBasicMaterial({ color: 0x66f0ff, fog: false })];
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rnd() * 0.1,
      R = 205 + rnd() * 60,
      h = 10 + rnd() * 30,
      r = 20 + rnd() * 26,
      geo = new THREE.ConeGeometry(r, h, 4, 1),
      m = new THREE.Mesh(geo, fill);
    m.position.set(Math.cos(a) * R, h / 2 - 0.5, Math.sin(a) * R);
    m.rotation.y = rnd() * 1.5;
    const ln = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge[i % 2]);
    ln.layers.enable(1);
    m.add(ln);
    playRoot.add(m);
  }
}
// ---- neon glow (bloom) for the vaporwave map. The normal picture is drawn as always; then everything is drawn again
// small and black with only the glowing pieces lit (so glow never leaks through walls), blurred at two sizes, and added
// on top. Options has a switch for slower machines.
const BLOOM = { on: store.get('bloom', true), ready: false };
function bloomInit() {
  const rt = depth => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: depth });
  Object.assign(BLOOM, {
    src: rt(true),
    a: rt(false),
    b: rt(false),
    c: rt(false),
    d: rt(false),
    black: new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }),
    cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    scene: new THREE.Scene(),
    w: 0,
    h: 0
  });
  const vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  BLOOM.blur = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
    vertexShader: vs,
    depthTest: false,
    depthWrite: false,
    fragmentShader:
      'uniform sampler2D t; uniform vec2 d; varying vec2 v; void main(){ vec3 c = texture2D(t, v).rgb * 0.227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * 0.316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * 0.070; gl_FragColor = vec4(c, 1.0); }'
  });
  BLOOM.add = new THREE.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null } },
    vertexShader: vs,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    fragmentShader:
      'uniform sampler2D a; uniform sampler2D b; varying vec2 v; void main(){ gl_FragColor = vec4(texture2D(a, v).rgb * 0.55 + texture2D(b, v).rgb * 0.75, 1.0); }'
  });
  BLOOM.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), BLOOM.blur);
  BLOOM.quad.frustumCulled = false;
  BLOOM.scene.add(BLOOM.quad);
  BLOOM.ready = true;
}
function bloomRender(cam) {
  if (!BLOOM.ready) bloomInit();
  const B = BLOOM,
    sz = renderer.getDrawingBufferSize(new THREE.Vector2()),
    w = Math.max(8, sz.x >> 1),
    h = Math.max(8, sz.y >> 1);
  if (w !== B.w || h !== B.h) {
    B.w = w;
    B.h = h;
    B.src.setSize(w, h);
    B.a.setSize(w >> 1, h >> 1);
    B.b.setSize(w >> 1, h >> 1);
    B.c.setSize(w >> 2, h >> 2);
    B.d.setSize(w >> 2, h >> 2);
  }
  const auto = renderer.autoClear,
    shAuto = renderer.shadowMap.autoUpdate,
    cc = renderer.getClearColor(new THREE.Color()),
    ca = renderer.getClearAlpha();
  renderer.shadowMap.autoUpdate = false;
  // 1. everything black (to hide what is behind things), then the glowing pieces in their own colours
  renderer.setRenderTarget(B.src);
  renderer.setClearColor(0x000000, 1);
  renderer.clear();
  scene.overrideMaterial = B.black;
  const bg = scene.background;
  scene.background = null; // a plain colour background is not drawn black by the override: it lit the whole picture (the mall's sky)
  renderer.render(scene, cam);
  scene.overrideMaterial = null;
  renderer.autoClear = false;
  cam.layers.set(1);
  renderer.render(scene, cam);
  cam.layers.set(0);
  scene.background = bg;
  // 2. blur, at half and at quarter size
  const pass = (mat, to) => {
    B.quad.material = mat;
    renderer.setRenderTarget(to);
    renderer.render(B.scene, B.cam);
  };
  B.blur.uniforms.t.value = B.src.texture;
  B.blur.uniforms.d.value.set(1 / (w >> 1), 0);
  pass(B.blur, B.a);
  B.blur.uniforms.t.value = B.a.texture;
  B.blur.uniforms.d.value.set(0, 1 / (h >> 1));
  pass(B.blur, B.b);
  B.blur.uniforms.t.value = B.b.texture;
  B.blur.uniforms.d.value.set(1 / (w >> 2), 0);
  pass(B.blur, B.c);
  B.blur.uniforms.t.value = B.c.texture;
  B.blur.uniforms.d.value.set(0, 1 / (h >> 2));
  pass(B.blur, B.d);
  // 3. add it to the picture already on screen
  B.add.uniforms.a.value = B.b.texture;
  B.add.uniforms.b.value = B.d.texture;
  pass(B.add, null);
  renderer.autoClear = auto;
  renderer.shadowMap.autoUpdate = shAuto;
  renderer.setClearColor(cc, ca);
}
function mats() {
  const std = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, metalness: 0.0, ...o });
  MAT.asphalt = std(TX.asphalt);
  MAT.concrete = std(TX.concrete);
  MAT.brick = std(TX.brick);
  MAT.rubberMat = std(TX.rubberMat);
  MAT.sand = std(TX.sand);
  MAT.court = std(TX.court);
  for (const k of ['paintRed', 'paintBlue', 'paintGreen', 'paintOrange', 'plasticYellow', 'rust', 'dumpster', 'bin'])
    MAT[k] = std(TX[k], { roughness: 0.6, metalness: 0.25 });
  MAT.galv = std(TX.galv, { roughness: 0.45, metalness: 0.6 });
  MAT.metalSlide = std(TX.metalSlide, { roughness: 0.3, metalness: 0.8 });
  MAT.metalPlate = std(TX.metalPlate, { roughness: 0.6, metalness: 0.5 });
  // the Training Room (owner, 2026-11-20): smooth gray concrete, pale observation glass in dark frames, plain gates
  {
    const g = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, ...o });
    MAT.labWall = g(0x8e9093);
    MAT.labFloor = g(0x7c7e80, { roughness: 0.8 });
    MAT.labBlock = g(0x9c9ea0);
    MAT.labGate = g(0x5a5d61, { roughness: 0.6 });
    MAT.labBar = g(0x6c7074, { roughness: 0.5 });
    MAT.labMark = g(0xc9cccf);
    MAT.labFrame = g(0x26282b, { roughness: 0.5 });
    MAT.labWindow = new THREE.MeshBasicMaterial({ color: 0xe9eef2 });
  }
  // TC Warehouse (owner, 2026-12-07): plain colours, no textures and no random draws, so every other map looks as it did
  {
    const g = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, ...o });
    for (const [k, c, o] of [
      ['tcWall', 0xd9d0bd],
      ['tcOSB', 0xc8ab7c],
      ['tcGreen', 0x2f8a4a],
      ['tcRed', 0xa5282c],
      ['tcWhite', 0xecebe6, { roughness: 0.6 }],
      ['tcJoist', 0x5a2326, { roughness: 0.6, metalness: 0.3 }],
      ['tcDeck', 0x8d8f92, { roughness: 0.55, metalness: 0.5 }],
      ['tcCrate', 0xd2ad72],
      ['tcCrate2', 0xbf9a5e],
      ['tcCard', 0xa9824f],
      ['tcTeal', 0x2f7f86, { roughness: 0.6, metalness: 0.3 }],
      ['tcRackRed', 0xb3312c, { roughness: 0.6, metalness: 0.3 }],
      ['tcCarpet', 0x8c8275, { roughness: 1 }],
      ['tcCeil', 0xe9e6dc],
      ['tcOffice', 0xcfc5b0],
      ['tcWalnut', 0x6b4a32, { roughness: 0.55 }],
      ['tcChair', 0x5a1f3a],
      ['tcSteel', 0xb4b8bc, { roughness: 0.45, metalness: 0.5 }],
      ['tcDuct', 0xc9ccd0, { roughness: 0.35, metalness: 0.75 }],
      ['tcBlue', 0x2f4fa0],
      ['tcDoorGreen', 0x3f7a55],
      ['tcDoorWhite', 0xe6e6e2, { roughness: 0.5 }],
      ['tcForkRed', 0xc8452c, { roughness: 0.5, metalness: 0.2 }],
      ['tcBlack', 0x232427, { roughness: 0.6 }],
      ['tcFloor', 0x9a9892, { roughness: 0.5 }],
      ['tcColumn', 0xe8dfc4, { roughness: 0.6 }],
      ['tcPallet', 0xb89460],
      ['tcHose', 0xd9c8a2, { roughness: 0.7 }]
    ])
      MAT[k] = g(c, o);
    MAT.tcLight = new THREE.MeshBasicMaterial({ color: 0xfff6e0 });
    // TC Warehouse: lamps, ice, plaid, and signs drawn on canvases (no random draws)
    for (const [k, c] of [
      ['tcBulbR', 0xff3b30],
      ['tcBulbG', 0x35d05a],
      ['tcBulbY', 0xffd23a],
      ['tcBulbB', 0x3d8bff],
      ['tcBulbW', 0xfff3d6],
      ['tcBulbO', 0xff8a1e] // the black booth's LED base
    ])
      MAT[k] = new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
    MAT.tcIce = g(0xdcecf6, { roughness: 0.25 });
    MAT.tcGold = g(0xe2b93b, { roughness: 0.6 });
    const T2 = (w, h, draw, basic) => {
      const [c, x] = cnv(w, h);
      draw(x, w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return basic
        ? new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.4, toneMapped: false })
        : new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, transparent: true, alphaTest: 0.4 });
    };
    const words = (x, w, h, lines, col, font = 'Impact, "Arial Black", sans-serif', pad = 0.72) => {
      x.fillStyle = col;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      lines.forEach((t, i) => {
        let fs = Math.floor((h * pad) / lines.length);
        x.font = `900 ${fs}px ${font}`;
        while (x.measureText(t).width > w * 0.9 && fs > 8) x.font = `900 ${--fs}px ${font}`;
        x.fillText(t, w / 2, h * (0.5 + (i - (lines.length - 1) / 2) * (pad / lines.length)));
      });
    };
    const board = (bg, fg, lines, w = 512, h = 128, basic) =>
      T2(
        w,
        h,
        (x, W, H) => {
          x.fillStyle = bg;
          x.fillRect(0, 0, W, H);
          words(x, W, H, lines, fg);
        },
        basic
      );
    const diamond = lines =>
      T2(256, 256, (x, W, H) => {
        x.translate(W / 2, H / 2);
        x.rotate(Math.PI / 4);
        x.fillStyle = '#111';
        x.fillRect(-88, -88, 176, 176);
        x.fillStyle = '#f2c41c';
        x.fillRect(-80, -80, 160, 160);
        x.rotate(-Math.PI / 4);
        x.translate(-W / 2, -H / 2);
        words(x, W, H, lines, '#111', 'Impact, "Arial Black", sans-serif', 0.42);
      });
    const LEAF = [
      [0, -100],
      [14, -72],
      [30, -80],
      [22, -34],
      [48, -58],
      [54, -44],
      [84, -50],
      [72, -16],
      [86, -6],
      [44, 30],
      [50, 52],
      [6, 44],
      [8, 100],
      [-8, 100],
      [-6, 44],
      [-50, 52],
      [-44, 30],
      [-86, -6],
      [-72, -16],
      [-84, -50],
      [-54, -44],
      [-48, -58],
      [-22, -34],
      [-30, -80],
      [-14, -72]
    ];
    MAT.tcFlagCA = T2(512, 256, (x, W, H) => {
      x.fillStyle = '#fff';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#d52b1e';
      x.fillRect(0, 0, W / 4, H);
      x.fillRect((W * 3) / 4, 0, W / 4, H);
      const L = LEAF.map(([a, b]) => [a, b]);
      x.beginPath();
      L.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](W / 2 + a, H / 2 + b));
      x.closePath();
      x.fill();
    });
    MAT.tcSignExit = board('#0d6b2c', '#ffffff', ['SORTIE · EXIT'], 512, 128, true);
    MAT.tcSignMoose = diamond(['MOOSE', 'ORIGNAL', 'X-ING']);
    MAT.tcSignSlow = diamond(['SLOW', 'LENT', 'EH']);
    MAT.tcSignFlam = board('#efcd76', '#831d16', ['FLAMMABLE', 'INFLAMMABLE'], 512, 256);
    MAT.tcSignArena = board('#ffffff', '#b3170d', ['TC ARENA · HOME OF THE HOSERS'], 1024, 96);
    MAT.tcSignScore = board('#0a0a0c', '#ff4a2a', ['HOSERS 3   BEAUTIES 2', '3RD PERIOD · GIVE ER'], 512, 192, true);
    MAT.tcSignZam = board('#2f4fa0', '#ffffff', ['THE ZAMBUDDY'], 512, 128);
    MAT.tcSignBienv = board('#6b4a32', '#f6e9d0', ['BIENVENUE · WELCOME'], 768, 128);
    MAT.tcSignDonut = board('#f6e9d0', '#8a3a1c', ["HOSER'S", 'DONUTS'], 256, 180);
    // textures, drawn here with their own little number stream (never the maps' rnd)
    const lcg = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const TR = (w, h, draw, rx, ry, o = {}) => {
      const [c, x] = cnv(w, h);
      draw(x, w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.anisotropy = 8;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, ...o });
    };
    if (world.id === 'tcwarehouse' || world.id === 'tcreal') {
      MAT.tcDust=new THREE.PointsMaterial({color:0xffecc0,size:0.009,opacity:0.29,transparent:true,depthWrite:false});
      MAT.tcSketch=TR(256,256,g=>{
        g.fillStyle='#ece1bf';g.fillRect(0,0,256,256);
        g.strokeStyle='#515c68';g.lineWidth=2;
        g.strokeRect(38,61,158,96);g.strokeRect(45,69,144,81);
        g.font='italic 18px cursive';g.fillStyle='#334357';
        g.fillText('1120 mm',79,47);g.fillText('680',201,118);g.fillText('x 4',39,205);
      },1,1);
      MAT.tcPaintedTrim = new THREE.MeshLambertMaterial({vertexColors:true});
      MAT.tcPolishedStone = TR(256,128,(g,w,h)=>{
        const r=lcg(479);
        g.fillStyle='#48484a';g.fillRect(0,0,w,h);
        for(let i=0;i<6800;i++){
          g.fillStyle=['#1c2021','#888582','#b4a79a','#5c5553'][i%4];
          g.fillRect(r()*w,r()*h,0.6+r()*1.6,0.6+r());
        }
      },1,1,{roughness:0.26,metalness:0.08});
      // A station for the cabinetmakers: pegs, a set of chisels, squares, a hand saw,
      // two pinned elevations and a coiled extension lead. Shared across the shop.
      MAT.tcToolWall=TR(1024,384,(g,w,h)=>{
        const r=lcg(924);
        const rect=(colour,x,y,a,b)=>{g.fillStyle=colour;g.fillRect(x,y,a,b);};
        const line=(colour,width,...points)=>{
          g.beginPath();g.lineWidth=width;g.strokeStyle=colour;
          for(const [x,y] of points)g.lineTo(x,y);
          g.stroke();
        };
        const ink='#232e30', alloy='#c3c9bd', pine='#c1925a', rust='#ad4121';
        rect('#5f472f',0,0,w,h);rect('#98724d',9,9,w-18,h-18);
        for(let x=18;x<1010;x+=16)for(let y=18;y<374;y+=16){
          rect('#c0986f',x,y,4,5);rect('#493524',x,y,4,4);
        }
        for(let i=0;i<6;i++){
          const x=42+i*32,b=88+i*11;
          rect('#61452b',x-6,43,21,b+40);rect(alloy,x-4,35,8,b);
          rect(ink,x-8,31+b,16,13);rect(i%2?rust:pine,x-9,44+b,18,72);
        }
        rect('#443528',25,105,208,19);rect('#e0b67d',26,103,208,14);
        for(let j=0;j<2;j++){
          const x=260+j*80;
          rect(ink,x,41,14,238);rect(alloy,x+3,45,6,227);
          rect(rust,x,39,59,16);rect(rust,x,170,63,19);
          rect(ink,x+41,146,9,95);rect('#38474b',x+37,205,17,70);
        }
        for(let k=0;k<4;k++){
          g.beginPath();g.ellipse(526+3*k,134+4*k,73-k*6,89-3*k,0.14*k,0,Math.PI*2);
          g.lineWidth=10;g.strokeStyle='#763320';g.stroke();g.lineWidth=6;g.strokeStyle='#ee7826';g.stroke();
        }
        line('#eb7828',7,[562,211],[563,268],[586,302]);rect(ink,579,293,21,29);
        line(alloy,15,[38,279],[38,341],[220,341]);
        line(ink,4,[42,266],[221,334]);
        for(let i=0;i<17;i++)rect(ink,50+10*i,337,2,i%5?4:9);
        for(let i=0;i<2;i++){
          g.save();g.translate(645+i*169,39+i*17);g.rotate((r()-0.5)*0.16);
          rect('#6c5234',3,4,151,187);rect('#e9dfc5',0,0,151,187);
          rect(rust,68,4,9,9);rect(ink,12,22,60,4);
          for(let j=0;j<3;j++)for(let l=0;l<2;l++){
            g.strokeStyle='#6e7568';g.lineWidth=1.6;
            g.strokeRect(16+l*60,40+j*37,57,34);
            line('#999e94',1,[16+l*60,40+j*37],[73+l*60,73+j*37]);
          }
          for(let j=0;j<3;j++)rect('#8d8b7e',16,160+j*6,106-j*24,2);
          g.restore();
        }
        line(alloy,38,[702,303],[965,292]);
        for(let i=0;i<31;i++)line(alloy,4,[713+i*8,318-i*0.33],[718+i*8,327-i*0.33]);
        line(rust,18,[708,280],[656,271],[641,347],[699,332],[710,277]);
      },1,1);
      for (const [key,paint] of [['tcColumn','#ded4b7'],['tcRackRed','#a6372c'],['tcTeal','#317c80']]) {
        const prior=MAT[key];
        MAT[key]=TR(256,256,(g,w,h)=>{
          const r=lcg(36+key.length);
          g.fillStyle=paint;g.fillRect(0,0,w,h);
          for(let i=0;i<370;i++){
            const x=w*r(),y=h*r(),length=1+14*r()**4;
            g.fillStyle='rgba(43,34,25,.24)';g.fillRect(x,y,length,1+r()*2);
            if(i%5===0){g.fillStyle='#aca28d';g.fillRect(x,y,length*0.72,1);}
          }
        },1,1,{metalness:prior.metalness,roughness:prior.roughness});
      }
      MAT.tcLantern = new THREE.MeshBasicMaterial({color:0xffdf96,toneMapped:false});
      const navy='#183d46', cream='#fff2cf', red='#bd3629';
      MAT.tcShopMark = board('#194336',cream,['TC  MILLWORK   /   ONTARIO'],768,192);
      MAT.tcTrillium=T2(256,256,g=>{
        g.translate(128,128);
        for(const [r,c] of [[124,'#ad7643'],[114,'#173d34'],[107,cream],[102,'#173d34']]){
          g.fillStyle=c;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();
        }
        for(let i=0;i<6;i++){
          g.fillStyle=i%2?'#689151':cream;
          g.beginPath();g.moveTo(0,0);
          g.bezierCurveTo(-44,-30,-23,-70,0,-88);
          g.bezierCurveTo(23,-70,44,-30,0,0);g.fill();g.rotate(Math.PI/3);
        }
        g.fillStyle='#f1b946';g.beginPath();g.arc(0,0,14,0,Math.PI*2);g.fill();
      });
      for(const letter of new Set('ONTARIO')) MAT['tcPennant'+letter]=T2(224,256,g=>{
        g.fillStyle='NAR'.includes(letter)?red:navy;
        g.beginPath();g.moveTo(0,0);g.lineTo(224,0);g.lineTo(224,196);
        g.lineTo(112,256);g.lineTo(0,196);g.closePath();g.fill();
        g.strokeStyle=cream;g.lineWidth=12;g.stroke();
        g.fillStyle=cream;g.textAlign='center';g.font='900 162px Arial';g.fillText(letter,112,169);
      });
      // Screen-printed pine point, sunset and a canoe on the lake.
      MAT.tcLakePrint=T2(1536,512,(g,w,h)=>{
        const fill=(c,x,y,a,b)=>{g.fillStyle=c;g.fillRect(x,y,a,b);};
        const disc=(c,x,y,r)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
        const poly=(c,points)=>{
          g.beginPath();for(const [x,y] of points)g.lineTo(x,y);
          g.closePath();g.fillStyle=c;g.fill();
        };
        fill('#edaf71',0,0,w,h);
        disc(cream,934,215,155);
        fill('#65989b',0,292,w,230);
        const r=lcg(1867);
        for(let i=0;i<320;i++){
          const x=w*r(),y=295+210*r();
          fill(Math.abs(x-918)<124*r()?cream:i%3?'#50878e':'#88aba9',x,y,12+r()*76,3+r()*4);
        }
        poly('#376575',[[0,232],[210,264],[320,250],[540,281],[660,305],[0,305]]);
        poly(navy,[[0,212],[112,246],[264,225],[403,255],[580,338],[730,368],[887,512],[0,512]]);
        poly('#214e59',[[1536,219],[1310,270],[1230,318],[1144,334],[1070,372],[1536,400]]);
        poly(navy,[[1536,293],[1480,310],[1400,367],[1200,398],[1080,474],[834,512],[1536,512]]);
        for(let i=0;i<23;i++){
          const x=1240+r()*300,y=340-(x-1240)*0.19,ht=46+r()*116;
          poly('#214e59',[[x-22,y],[x,y-ht],[x+22,y]]);
        }
        for(const [x,y,k] of [[122,244,0.64],[288,246,1],[425,285,0.72]]){
          g.save();g.translate(x,y);g.scale(k,k);
          poly(navy,[[-14,17],[4,-90],[34,-193],[26,-93],[10,17]]);
          for(let j=0;j<5;j++){
            const u=32-5*j,v=-187+j*30,b=68+j*16;
            poly(navy,[[u-38,v+16],[u-20,v-6],[u+9,v-10],[u+b*0.45,v-5],
              [u+b,v+10],[u+b*0.6,v+8],[u+b*0.74,v+18],[u+10,v+10],[u-10,v+31]]);
          }
          g.restore();
        }
        poly(red,[[796,358],[838,371],[946,371],[992,358],[963,384],[826,384]]);
        poly(navy,[[798,356],[848,366],[948,366],[991,356],[988,362],[949,371],[838,371]]);
        disc(navy,874,332,10);
        poly(navy,[[859,367],[864,343],[878,340],[896,368]]);
        poly(navy,[[904,338],[908,340],[864,403],[854,401]]);
        for(const [x,y,k] of [[630,115,1],[713,84,0.66],[750,157,0.45],[1132,137,0.7]]){
          g.strokeStyle=navy;g.lineWidth=6*k;g.beginPath();g.moveTo(x-40*k,y);
          g.quadraticCurveTo(x-12*k,y-4*k,x,y+17*k);g.quadraticCurveTo(x+12*k,y-4*k,x+40*k,y);g.stroke();
        }
        g.strokeStyle=cream;g.lineWidth=24;g.strokeRect(0,0,w,h);
      });
      MAT.tcGranite=TR(256,256,(g,w,h)=>{
        const r=lcg(712);
        g.fillStyle='#858080';g.fillRect(0,0,w,h);
        for(let i=0;i<4600;i++){
          g.fillStyle=['#393f45aa','#cfbfaf88','#c6998266'][i%3];
          g.fillRect(w*r(),h*r(),1+r()*4,1+r()*3);
        }
      },1,1);
      MAT.tcLake=TR(256,256,(g,w,h)=>{
        const r=lcg(504);
        g.fillStyle='#1d5362';g.fillRect(0,0,w,h);
        for(let i=0;i<270;i++){
          g.fillStyle=i%3 ? '#376d78' : '#81a5a2';
          g.fillRect(r()*w,r()*h,4+22*r(),1+2*r());
        }
      },2,2);
      MAT.tcClapboard=TR(64,256,(g,w,h)=>{
        g.fillStyle='#654634';g.fillRect(0,0,w,h);
        for(let y=0;y<h;y+=32){
          g.fillStyle='#302920';g.fillRect(0,y,w,3);
          g.fillStyle='#946748';g.fillRect(0,y+3,w,3);
        }
      },1,1);
      const planks=(base,shadow,grain,rows,seed)=>TR(512,512,(g,w,h)=>{
        const r=lcg(seed);
        g.fillStyle=base;g.fillRect(0,0,w,h);
        for(let i=0;i<2400;i++){
          g.fillStyle= i%3 ? grain : 'rgba(30,32,32,.14)';
          g.fillRect(w*r(),h*r(),2+56*r(),1+r());
        }
        for(let y=0;y<h;y+=h/rows){
          g.fillStyle=shadow;g.fillRect(0,y,w,4);
          for(const x of [10,w-10])g.fillRect(x,y+12,4,4);
        }
      },1,1);
      MAT.tcDecking=planks('#8d8576','#453f37','rgba(227,214,182,.19)',12,104);
      MAT.tcMillBox=planks('#af7e4e','#392d23','rgba(255,217,147,.27)',9,506);
    }
    MAT.tcRink = T2(1024, 682, (x, W, H) => {
      const r = lcg(5),
        X = m => ((m - 8) / 18) * W,
        M = W / 18;
      x.fillStyle = '#e6f1f8';
      x.fillRect(0, 0, W, H);
      for (let i = 0; i < 420; i++) {
        // skate marks
        x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.8)' : 'rgba(120,160,195,0.25)';
        x.lineWidth = 0.6 + r();
        const a = r() * W,
          b = r() * H,
          t = r() * 6.28,
          L = 10 + r() * 60;
        x.beginPath();
        x.moveTo(a, b);
        x.quadraticCurveTo(
          a + Math.cos(t) * L * 0.5 + (r() - 0.5) * 20,
          b + Math.sin(t) * L * 0.5 + (r() - 0.5) * 20,
          a + Math.cos(t) * L,
          b + Math.sin(t) * L
        );
        x.stroke();
      }
      x.fillStyle = '#2f55b5';
      for (const m of [12.5, 21.5]) x.fillRect(X(m) - 5, 0, 10, H);
      x.fillStyle = '#c8201a';
      x.fillRect(X(17) - 5, 0, 10, H);
      for (const m of [9.6, 24.4]) x.fillRect(X(m) - 1.5, 0, 3, H);
      x.lineWidth = 3;
      for (const [m, d] of [
        [9.6, 1],
        [24.4, -1]
      ]) {
        x.fillStyle = 'rgba(90,160,225,0.45)';
        x.strokeStyle = '#c8201a';
        x.beginPath();
        x.arc(X(m), H / 2, 1.3 * M, -Math.PI / 2, Math.PI / 2, d < 0);
        x.closePath();
        x.fill();
        x.stroke();
        for (const s of [-1, 1]) {
          x.beginPath();
          x.arc(X(m + d * 3.2), H / 2 + s * 3.4 * M, 1.5 * M, 0, 6.3);
          x.stroke();
          x.fillStyle = '#c8201a';
          x.beginPath();
          x.arc(X(m + d * 3.2), H / 2 + s * 3.4 * M, 0.16 * M, 0, 6.3);
          x.fill();
        }
      }
      x.strokeStyle = '#2f55b5';
      x.beginPath();
      x.arc(W / 2, H / 2, 1.8 * M, 0, 6.3);
      x.stroke();
      x.fillStyle = '#c8201a';
      x.save();
      x.translate(W / 2, H / 2);
      x.scale(0.62, 0.62);
      x.beginPath();
      LEAF.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b));
      x.closePath();
      x.fill();
      x.restore();
    });
    MAT.tcRink.roughness = 0.22;
    MAT.tcBoards = TR(
      512,
      128,
      (x, W, H) => {
        const r = lcg(41);
        x.fillStyle = '#f4f5f6';
        x.fillRect(0, 0, W, H);
        for (let i = 0; i < 260; i++) {
          // puck marks
          x.fillStyle = `rgba(20,20,24,${0.08 + r() * 0.3})`;
          x.fillRect(r() * W, H * (0.3 + r() * 0.7), 3 + r() * 16, 1 + r() * 2);
        }
        x.fillStyle = 'rgba(0,0,0,0.12)';
        for (let i = 0; i < 4; i++) x.fillRect(i * 128, 0, 2, H);
      },
      1,
      1,
      { roughness: 0.5 }
    );
    MAT.tcStencil = T2(256, 256, (x, W, H) => {
      x.fillStyle = '#a5281c';
      x.save();
      x.translate(W / 2, H / 2 - 22);
      x.scale(0.78, 0.78);
      x.beginPath();
      LEAF.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b));
      x.closePath();
      x.fill();
      x.restore();
      x.font = '900 21px Impact, "Arial Black", sans-serif';
      x.textAlign = 'center';
      x.fillText('PRODUCT OF CANADA', W / 2, 206);
      x.fillText('PRODUIT DU CANADA', W / 2, 232);
      x.strokeStyle = '#a5281c';
      x.lineWidth = 5;
      x.strokeRect(8, 8, W - 16, H - 16);
    });
    MAT.tcKnit = TR(
      256,
      128,
      (x, W, H) => {
        // a toque's band: zigzags, snowflakes and a leaf, one metre a repeat
        x.fillStyle = '#a81a14';
        x.fillRect(0, 0, W, H);
        x.fillStyle = '#f4efe2';
        for (let i = 0; i < W; i += 8) {
          const k = (i / 8) % 4,
            d = k < 2 ? k : 4 - k;
          for (const y of [8, H - 16]) x.fillRect(i, y + d * 4, 8, 4);
          x.fillRect(i, 0, 4, 3);
          x.fillRect(i + 4, H - 3, 4, 3);
        }
        for (const cx of [64, 192]) {
          for (let a = 0; a < 4; a++) {
            x.save();
            x.translate(cx, H / 2);
            x.rotate((a * Math.PI) / 4);
            x.fillRect(-22, -2, 44, 4);
            x.fillRect(-22, -6, 4, 12);
            x.fillRect(18, -6, 4, 12);
            x.restore();
          }
        }
        x.fillStyle = '#1f6a3a';
        for (const cx of [0, 128, 256]) {
          x.beginPath();
          x.moveTo(cx, H / 2 - 20);
          x.lineTo(cx + 14, H / 2 + 14);
          x.lineTo(cx - 14, H / 2 + 14);
          x.closePath();
          x.fill();
          x.fillRect(cx - 3, H / 2 + 14, 6, 7);
        }
      },
      6,
      1
    );
    // ---- the fidelity pass (2026-12-07): the shop's own surfaces as the footage shows them (canvas, own number stream)
    MAT.tcWall = TR(
      1024,
      1024,
      (x, W, H) => {
        // 8 x 8 m: painted block above, plywood sheathing for the first 3.6 m (sheets 1.33 m wide), a scuffed kick at the floor
        const r = lcg(71),
          P = W / 8,
          ply = H - 3.6 * P;
        x.fillStyle = '#dadbd4';
        x.fillRect(0, 0, W, ply);
        x.fillStyle = 'rgba(120,110,95,0.35)';
        for (let row = 0, y = ply; y > 0; y -= 0.2 * P, row++) {
          x.fillRect(0, y, W, 1.5);
          for (let u = (row % 2) * 0.2 * P; u < W; u += 0.4 * P) x.fillRect(u, y - 0.2 * P, 1.5, 0.2 * P);
        }
        for (let i = 0; i < 260; i++) {
          x.fillStyle = `rgba(90,80,65,${0.03 + r() * 0.05})`;
          x.fillRect(r() * W, r() * ply, 6 + r() * 40, 4 + r() * 30);
        }
        // Recessed mortar and slight differences in the painted block faces.
        for (let j = 0; j < 22; j++) {
          const y = ply - (j + 1) * P / 5;
          for (let u = -(j % 2) * P / 5; u < W; u += P * 0.4) {
            x.fillStyle = r() < 0.5 ? 'rgba(65,69,64,.055)' : 'rgba(255,255,250,.13)';
            x.fillRect(u + 2, y + 2, P * 0.4 - 2, P / 5 - 2);
            x.fillStyle = 'rgba(255,255,242,.52)';
            x.fillRect(u + 2, y + 1, P * 0.4 - 2, 1);
          }
        }
        x.fillStyle = '#bf9868';
        x.fillRect(0, ply, W, H - ply);
        for (let i = 0; i < 2600; i++) {
          x.fillStyle = r() < 0.5 ? 'rgba(150,110,60,0.25)' : 'rgba(235,205,150,0.25)';
          x.fillRect(r() * W, ply + r() * (H - ply), 2 + r() * 10, 1 + r() * 3);
        }
        x.fillStyle = 'rgba(80,60,35,0.5)';
        for (let u = 0; u < W; u += P * 1.333) x.fillRect(u, ply, 2, H - ply);
        x.fillRect(0, ply + 1.8 * P, W, 2);
        for (let j = 0; j < 12; j++) {
          const u = (j % 6) * W / 6, y = ply + Math.floor(j / 6) * P * 1.8;
          x.save();
          x.beginPath();
          x.rect(u + 2, y + 2, W / 6 - 2, P * 1.8 - 2);
          x.clip();
          x.fillStyle = j % 3 ? 'rgba(254,218,148,.09)' : 'rgba(90,49,16,.09)';
          x.fillRect(u, y, W / 6, P * 1.8);
          const knot = u + 35 + r() * 104, mid = y + 55 + r() * 120;
          for (let k = 0; k < 115; k++) {
            const a = u + r() * W / 6, bend = 18 * Math.exp(-Math.abs(a - knot) / 24) * Math.sign(a - knot);
            x.strokeStyle = k % 3 ? 'rgba(87,44,20,.12)' : 'rgba(255,236,175,.24)';
            x.beginPath();
            for (let v = y; v < y + 235; v += 4)
              x.lineTo(a + bend * Math.exp(-(((v - mid) / 32) ** 2)) + 2 * Math.sin(v / 28 + j), v);
            x.stroke();
          }
          x.fillStyle = 'rgba(81,45,19,.4)';
          x.beginPath();
          x.ellipse(knot, mid, 4, 10, 0, 0, Math.PI * 2);
          x.fill();
          for (const a of [u + 6, u + W / 6 - 5])
            for (let v = y + 9; v < y + 230; v += 42) x.fillRect(a, v, 2, 2);
          x.restore();
        }
        const wear = x.createLinearGradient(0, H - P, 0, H);
        wear.addColorStop(0, 'rgba(53,40,32,0)');
        wear.addColorStop(1, 'rgba(39,30,24,.56)');
        x.fillStyle = wear;
        x.fillRect(0, H - P, W, P);
        x.fillStyle = 'rgba(60,50,40,0.35)';
        x.fillRect(0, H - 0.25 * P, W, 0.25 * P);
      },
      1,
      1
    );
    // Closed shop walls meet edge-to-face. Cast both faces to prevent light leaking at the butt joint.
    MAT.tcWall.shadowSide = THREE.DoubleSide;
    MAT.tcCorner = new THREE.MeshBasicMaterial({color: 0x514942});
    if (world.id === 'tcwarehouse' || world.id === 'tcreal') {
      // One skin per part, shared by both shop layouts. Small fittings stay in the texture at distance.
      MAT.tcEnclosure = TR(512, 384, (g, w, h) => {
        const wash = g.createLinearGradient(0, 0, 0, h);
        wash.addColorStop(0, '#b8bfbb');
        wash.addColorStop(0.1, '#e2e3d9');
        wash.addColorStop(0.88, '#bcc2ba');
        wash.addColorStop(1, '#818b85');
        g.fillStyle = wash;
        g.fillRect(0, 0, w, h);
        g.strokeStyle = '#424e50';
        g.lineWidth = 4;
        g.strokeRect(7, 6, 498, 372);
        g.fillStyle = '#eef0e5';
        g.fillRect(11, 10, 490, 4);
        for (const u of [24,488]) for (const v of [24,360]) {
          g.fillStyle = '#60686b';
          g.beginPath();
          g.arc(u,v,6,0,Math.PI*2);
          g.fill();
          g.fillStyle = '#222e33';
          g.fillRect(u-4,v-1,8,2);
        }
        for (let y=208; y<=316; y+=16) {
          g.fillStyle = '#e3e6df';
          g.fillRect(55,y,152,10);
          g.fillStyle = '#455154';
          g.fillRect(55,y,152,7);
        }
        g.fillStyle = '#263337';
        g.fillRect(386,71,65,97);
        g.fillStyle = '#838d8e';
        g.fillRect(394,80,49,41);
        g.fillStyle = '#ffc334';
        g.fillRect(48,50,110,30);
        g.fillStyle = '#303639';
        for (let i=0;i<5;i++) g.fillRect(54+i*21,52,10,26);
        g.fillStyle='#293539';g.fillRect(232,240,200,66);
        g.fillStyle='#eae5ce';g.font='bold 22px monospace';g.fillText('NORTH MILL',244,268);
        g.font='15px monospace';g.fillText('ON  74-608 / 3PH',244,292);
        const r=lcg(188);
        for(let i=0;i<1000;i++){
          g.fillStyle='rgba(58,47,32,.18)';
          g.fillRect(w*r(),h*(1-r()**4),1+r()*3,1+r()*2);
        }
      },1,1,{roughness:0.49,metalness:0.14});
      MAT.tcBenchTop = TR(1024,512,(g,w,h)=>{
        const r=lcg(376);
        g.fillStyle='#c49a64';
        g.fillRect(0,0,w,h);
        for(let j=0;j<16;j++){
          g.fillStyle=j%3 ? 'rgba(255,219,161,.15)' : 'rgba(82,46,19,.09)';
          g.fillRect(0,j*32,w,31);
          for(let k=0;k<18;k++){
            const y=j*32+r()*32;
            g.strokeStyle='rgba(80,43,17,.16)';
            g.beginPath();
            g.moveTo(0,y);
            g.bezierCurveTo(280,y+r()*8,680,y-r()*8,w,y);
            g.stroke();
          }
        }
        // Saw kerfs, pencil marks, bench dog holes and a steel measuring edge.
        for(let i=0;i<90;i++){
          const u=r()*w,v=r()*h;
          g.strokeStyle=i%3 ? 'rgba(67,42,20,.32)' : 'rgba(255,229,190,.44)';
          g.beginPath();g.moveTo(u,v);g.lineTo(u+60*r()-30,v+180*r()-90);g.stroke();
        }
        for(let x=48;x<w;x+=84) for(const y of [44,h-44]){
          g.fillStyle='#58432c';g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fill();
        }
        g.fillStyle='#d5cdb8';g.fillRect(0,h-16,w,16);
        g.fillStyle='#423e37';
        for(let x=0;x<w;x+=5) g.fillRect(x,h-16,1,x%50 ? 5 : 13);
      },1,1);
      MAT.tcPost = TR(64,1024,(g,w,h)=>{
        g.fillStyle='#296271';g.fillRect(0,0,w,h);
        g.fillStyle='#548798';g.fillRect(2,0,5,h);
        g.fillStyle='#193f48';g.fillRect(56,0,8,h);
        for(let y=8;y<h;y+=32) for(const u of [15,39]){
          g.fillStyle='#8aa3a7';g.fillRect(u,y,9,16);
          g.fillStyle='#102b32';g.fillRect(u,y,9,13);
        }
      },1,1,{roughness:0.52,metalness:0.25});
      // Subpixel punched slots should converge to painted steel. Use the
      // projected UV footprint so this also works at oblique FPV angles.
      MAT.tcPost.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
          vec2 footprint = fwidth(vMapUv) * vec2(7.0, 32.0);
          float fade = smoothstep(0.16, 0.48, max(footprint.x, footprint.y));
          vec3 steel = texture2D(map, vMapUv).rgb;
          diffuseColor.rgb *= mix(steel, vec3(0.023, 0.117, 0.152), fade);
        `);
      };
      MAT.tcBed = TR(512,1024,(g,w,h)=>{
        g.fillStyle='#383c3d';g.fillRect(0,0,w,h);
        for(let x=0;x<w;x+=32) for(let y=0;y<h;y+=32){
          g.fillStyle='#767977';g.fillRect(x,y,28,28);
          g.fillStyle='#585d5b';g.fillRect(x+2,y+2,26,26);
          g.fillStyle='#212427';g.fillRect(x+11,y+11,5,5);
        }
      },1,1);
      MAT.tcHose = TR(64,128,(g,w,h)=>{
        g.fillStyle='#cfb995';g.fillRect(0,0,w,h);
        for(let y=0;y<h;y+=8){
          g.fillStyle='#695d4d';g.fillRect(0,y,w,2);
          g.fillStyle='#f3e1bb';g.fillRect(0,y+2,w,2);
        }
      },1,1);
    }
    MAT.tcOSB = TR(
      512,
      512,
      (x, W, H) => {
        // oriented strand board, 2.44 x 1.22 m sheets (the tile is 4.88 m: 2 sheets across, 4 up)
        const r = lcg(73);
        x.fillStyle = '#c8a26b';
        x.fillRect(0, 0, W, H);
        for (let i = 0; i < 4200; i++) {
          x.fillStyle = ['rgba(150,108,55,0.45)', 'rgba(222,190,130,0.45)', 'rgba(120,85,45,0.35)'][Math.floor(r() * 3)];
          x.save();
          x.translate(r() * W, r() * H);
          x.rotate((r() - 0.5) * 0.9);
          x.fillRect(0, 0, 6 + r() * 14, 2 + r() * 3);
          x.restore();
        }
        x.fillStyle = 'rgba(70,50,25,0.55)';
        for (let u = 0; u <= W; u += W / 2) x.fillRect(u - 1, 0, 2, H);
        for (let v = 0; v <= H; v += H / 4) x.fillRect(0, v - 1, W, 2);
      },
      1,
      1
    );
    MAT.tcFloor = TR(
      1024,
      1024,
      (x, W, H) => {
        // Four 4 m pours per tile. Wrap the mottling across the edges.
        const r = lcg(79);
        x.fillStyle = '#a2a19b';
        x.fillRect(0, 0, W, H);
        for (let i = 0; i < 90; i++) {
          const R = 30 + r() * 90,
            gr = x.createRadialGradient(0, 0, 0, 0, 0, R),
            c = r() < 0.6 ? '70,66,60' : '180,170,150';
          gr.addColorStop(0, `rgba(${c},${0.05 + r() * 0.08})`);
          gr.addColorStop(1, `rgba(${c},0)`);
          const u = r() * W, v = r() * H;
          for (const a of [u - W, u, u + W]) for (const b of [v - H, v, v + H]) {
            if (a < -R || a > W + R || b < -R || b > H + R) continue;
            x.save();
            x.translate(a, b);
            x.fillStyle = gr;
            x.fillRect(-R, -R, 2 * R, 2 * R);
            x.restore();
          }
        }
        const pixels = x.getImageData(0, 0, W, H);
        for (let i = 0; i < pixels.data.length; i += 4) {
          const n = (r() - 0.5) * 17;
          for (let c = 0; c < 3; c++) pixels.data[i + c] += n;
        }
        x.putImageData(pixels, 0, 0);
        for (let i = 0; i < 7500; i++) {
          x.fillStyle = i % 2 ? 'rgba(52,47,41,.21)' : 'rgba(239,232,217,.26)';
          x.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r());
        }
        for (let axis = 0; axis < 2; axis++) {
          x.save();
          if (axis) x.transform(0, 1, 1, 0, 0, 0);
          for (const y of [128, 640]) {
            x.fillStyle = 'rgba(53,47,39,.48)';
            x.fillRect(0, y, W, 2);
            x.fillStyle = 'rgba(247,242,228,.36)';
            x.fillRect(0, y + 2, W, 1);
            for (let i = 0; i < 60; i++) x.fillRect(r() * W, y + r() * 4 - 2, 1 + 6 * r(), 2);
          }
          x.restore();
        }
        // Broken arcs from pallet jack wheels.
        for (let i = 0; i < 9; i++) {
          const a = r() * 6.28, u = 225 + r() * 570, v = 225 + r() * 570;
          for (let j = 0; j < 8; j++) {
            x.strokeStyle = 'rgba(51,45,39,.053)';
            x.beginPath();
            x.arc(u, v, 160 + j, a + r() * 0.22, a + 0.45 + r() * 0.25);
            x.stroke();
          }
        }
      },
      1, 1, { roughness: 0.63 }
    );
    // The shop floor already bakes strip pools and wear. Skip specular work
    // on the broad matte surfaces, retaining their maps and received shadows.
    if (world.id === 'tcwarehouse' || world.id === 'tcreal') {
      for (const key of ['tcFloor', 'tcWall', 'tcOSB']) {
        const old = MAT[key];
        MAT[key] = new THREE.MeshLambertMaterial({map:old.map, shadowSide:old.shadowSide});
        old.dispose();
      }
    }
    MAT.tcDeck = TR(
      256,
      256,
      (x, W, H) => {
        // ribbed roof deck seen from below, four flutes a metre
        const gr = x.createLinearGradient(0, 0, W / 4, 0);
        gr.addColorStop(0, '#6f7275');
        gr.addColorStop(0.35, '#a3a6a8');
        gr.addColorStop(0.5, '#8a8d90');
        gr.addColorStop(0.85, '#5e6164');
        gr.addColorStop(1, '#6f7275');
        x.fillStyle = gr;
        for (let k = 0; k < 4; k++) {
          x.save();
          x.translate((k * W) / 4, 0);
          x.fillRect(0, 0, W / 4, H);
          x.restore();
        }
      },
      1,
      1,
      { roughness: 0.5, metalness: 0.5 }
    );
    MAT.tcDeck.map.rotation = Math.PI / 2;
    {
      // open-web joists: top and bottom chords and a zigzag of rods, the rest see-through
      const [c, x] = cnv(256, 128),
        W = 256,
        H = 128;
      x.fillStyle = '#5a2326';
      x.fillRect(0, 0, W, 16);
      x.fillRect(0, H - 16, W, 16);
      x.strokeStyle = '#5a2326';
      x.lineWidth = 9;
      x.beginPath();
      x.moveTo(0, H - 12);
      x.lineTo(W / 2, 12);
      x.lineTo(W, H - 12);
      x.stroke();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.anisotropy = 8;
      MAT.tcJoist = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.3 });
    }
    MAT.tcCrate = TR(
      256,
      256,
      (x, W, H) => {
        // birch plywood: long grain bands, a few knots
        const r = lcg(83);
        x.fillStyle = '#d6b37a';
        x.fillRect(0, 0, W, H);
        for (let y = 0; y < H; y += 2 + r() * 5) {
          x.fillStyle = `rgba(${r() < 0.5 ? '170,125,70' : '235,205,150'},${0.15 + r() * 0.25})`;
          x.fillRect(0, y, W, 1 + r() * 2);
        }
        for (let i = 0; i < 5; i++) {
          x.fillStyle = 'rgba(140,95,45,0.45)';
          x.beginPath();
          x.ellipse(r() * W, r() * H, 6 + r() * 10, 2 + r() * 3, 0, 0, 7);
          x.fill();
        }
      },
      1,
      1
    );
    MAT.tcCrate2 = MAT.tcCrate.clone();
    MAT.tcCrate2.color = new THREE.Color(0xe6d2b8);
    MAT.tcCarpet = TR(
      256,
      256,
      (x, W, H) => {
        // carpet tiles 0.5 m, their pile turned a quarter each (the tile is 2 m)
        const r = lcg(89);
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 4; j++) {
            const odd = (i + j) % 2;
            x.fillStyle = odd ? '#857b6e' : '#91877a';
            x.fillRect((i * W) / 4, (j * H) / 4, W / 4, H / 4);
            x.fillStyle = 'rgba(60,52,44,0.2)';
            for (let k = 0; k < 40; k++) {
              if (odd) x.fillRect((i * W) / 4 + r() * 64, (j * H) / 4, 1, H / 4);
              else x.fillRect((i * W) / 4, (j * H) / 4 + r() * 64, W / 4, 1);
            }
          }
      },
      1,
      1,
      { roughness: 1 }
    );
    MAT.tcCeil = TR(
      256,
      256,
      (x, W, H) => {
        // acoustic tiles in a white grid, 0.5 m each
        const r = lcg(97);
        x.fillStyle = '#ebe8e0';
        x.fillRect(0, 0, W, H);
        x.fillStyle = 'rgba(150,145,135,0.35)';
        for (let i = 0; i < 1800; i++) x.fillRect(r() * W, r() * H, 1, 1);
        x.fillStyle = '#f7f6f2';
        for (let u = 0; u <= W; u += W / 2) x.fillRect(u - 3, 0, 6, H);
        for (let v = 0; v <= H; v += H / 2) x.fillRect(0, v - 3, W, 6);
      },
      1,
      1
    );
    MAT.tcHerring = TR(
      256,
      256,
      (x, W, H) => {
        // herringbone oak, 8 boards a metre
        const r = lcg(101),
          b = W / 8;
        x.fillStyle = '#8a6440';
        x.fillRect(0, 0, W, H);
        for (let row = -2; row < 10; row++)
          for (let col = 0; col < 8; col++) {
            x.save();
            x.translate(col * b, row * b + (col % 2) * (b / 2));
            x.rotate(col % 2 ? Math.PI / 4 : -Math.PI / 4);
            const sh = 95 + r() * 60;
            x.fillStyle = `rgb(${Math.round(sh + 40)},${Math.round(sh)},${Math.round(sh - 40)})`;
            x.fillRect(0, 0, b * 1.45, b * 0.7);
            x.fillStyle = 'rgba(40,25,10,0.5)';
            x.fillRect(0, 0, b * 1.4, 1);
            x.restore();
          }
      },
      1,
      1,
      { roughness: 0.45 }
    );
    MAT.tcTube = TR(
      128,
      128,
      (x, W, H) => {
        // spiral-wound cardboard
        const r = lcg(103);
        x.fillStyle = '#a77c4f';
        x.fillRect(0, 0, W, H);
        x.fillStyle = 'rgba(70,45,20,0.45)';
        for (let v = 0; v < H; v += 16) {
          x.save();
          x.translate(0, v);
          x.rotate(0.12);
          x.fillRect(-10, 0, W + 20, 2);
          x.restore();
        }
        x.fillStyle = 'rgba(200,160,110,0.25)';
        for (let i = 0; i < 300; i++) x.fillRect(r() * W, r() * H, 2, 1);
      },
      2,
      2,
      { side: THREE.DoubleSide }
    );
    MAT.tcWrap = new THREE.MeshStandardMaterial({
      color: 0xe9eef2,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    MAT.tcSprink = g(0x7a2a2a, { roughness: 0.6, metalness: 0.3 });
    MAT.tcSawdust = T2(512, 512, (x, W, H) => {
      const r = lcg(107);
      // A swept ridge, a second small spill and fine chips feathering out into the aisle.
      for (const [u, v, radius] of [[211, 229, 155], [329, 289, 98], [139, 324, 69]]) {
        const dust = x.createRadialGradient(u, v, 0, u, v, radius);
        dust.addColorStop(0, 'rgba(214,171,106,.78)');
        dust.addColorStop(1, 'rgba(211,166,96,0)');
        x.fillStyle = dust;
        x.fillRect(u - radius, v - radius, radius * 2, radius * 2);
        for (let i = 0; i < radius * 23; i++) {
          const a = 6.28 * r(), d = r() * radius * 1.28;
          x.save();
          x.translate(u + d * Math.cos(a), v + d * Math.sin(a) * 0.74);
          x.rotate(a + r() * 3);
          x.fillStyle = ['#b08049', '#edc083', '#ffe0a2', '#dba45c'][i % 4];
          x.fillRect(0, 0, 1 + 7 * r() ** 4, 1 + r());
          x.restore();
        }
      }
    });
    MAT.tcSawdust.alphaTest = 0.012;
    MAT.tcSawdust.depthWrite = false;
    // bob's cardboard standee on the rink (assets/flags/bobstandee.webp, his own picture; owner, 2026-12-08): the front is the
    // picture cut out by its own alpha, the back plain cardboard in the same outline
    {
      const mk = () => {
        const [c, g] = cnv(640, 848);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        return [c, g, t];
      };
      const [, gf, tf] = mk(),
        [, gb, tb] = mk();
      MAT.tcBobStandee = new THREE.MeshStandardMaterial({ map: tf, roughness: 0.7, transparent: true, alphaTest: 0.5 });
      MAT.tcBobBack = new THREE.MeshStandardMaterial({ map: tb, roughness: 0.95, transparent: true, alphaTest: 0.5 });
      const src = (window.PW_FLAGS || {}).bobstandee;
      if (src) {
        const im = new Image();
        im.onload = () => {
          gf.drawImage(im, 0, 0, 640, 848);
          tf.needsUpdate = true;
          gb.drawImage(im, 0, 0, 640, 848);
          gb.globalCompositeOperation = 'source-in';
          gb.fillStyle = '#9a7a52';
          gb.fillRect(0, 0, 640, 848);
          tb.needsUpdate = true;
        };
        im.src = src;
      }
    }
    MAT.tcBear = T2(256, 512, (x, W, H) => {
      // a black bear standing up, cut from plywood and painted (v1 1:12)
      x.fillStyle = '#121212';
      const el = (cx, cy, rx, ry, rot = 0) => {
        x.beginPath();
        x.ellipse(cx * W, cy * H, rx * W, ry * H, rot, 0, 7);
        x.fill();
      };
      el(0.5, 0.16, 0.17, 0.1);
      el(0.36, 0.07, 0.06, 0.035);
      el(0.64, 0.07, 0.06, 0.035);
      el(0.5, 0.5, 0.33, 0.28);
      for (const s of [-1, 1]) {
        el(0.5 + s * 0.36, 0.4, 0.08, 0.17, s * 0.35);
        el(0.5 + s * 0.17, 0.84, 0.11, 0.15);
      }
      x.fillStyle = '#5a4030';
      el(0.5, 0.2, 0.07, 0.04);
    });
    MAT.tcSwatch = T2(512, 448, (x, W, H) => {
      // a board of laminate and paint samples, as on the sample-room walls (v1 0:40, 3:32)
      const r = lcg(109),
        cols = [
          '#b23a2f',
          '#d98b3a',
          '#e4c35a',
          '#6c8f4e',
          '#2f6b8f',
          '#3d3a6b',
          '#8c5a3c',
          '#c9b79a',
          '#5b5b5b',
          '#e8e2d6',
          '#9c2f55',
          '#2c2c2c'
        ];
      x.fillStyle = '#f4f1ea';
      x.fillRect(0, 0, W, H);
      for (let j = 0; j < 7; j++)
        for (let i = 0; i < 9; i++) {
          x.fillStyle = cols[Math.floor(r() * cols.length)];
          x.fillRect(14 + i * 54, 14 + j * 61, 46, 52);
          x.fillStyle = 'rgba(255,255,255,0.15)';
          x.fillRect(14 + i * 54, 14 + j * 61, 46, 8);
        }
    });
    // ---- accuracy pass 2 (owner, 2026-12-07: "recheck O4 BetaFPV Air75 // FPV Freestyle … several times over"): taped drywall,
    // the spray booth's filter pads, a slatted display wall, sectional dock doors, a porthole door, overspray (own number streams)
    MAT.tcDrywall = TR(
      1024,
      1024,
      (x, W, H) => {
        // 8 x 8 m: painted off-white to 2.6 m (the stripes go over it), taped and mudded drywall above, sheets hung sideways
        const r = lcg(131),
          P = W / 8,
          paint = H - 2.6 * P;
        x.fillStyle = '#cfb68c';
        x.fillRect(0, 0, W, paint);
        for (let i = 0; i < 900; i++) {
          x.fillStyle = r() < 0.5 ? 'rgba(160,130,85,0.10)' : 'rgba(236,222,192,0.10)';
          x.fillRect(r() * W, r() * paint, 4 + r() * 30, 2 + r() * 10);
        }
        const mud = (x0, y0, w, h) => {
          for (let k = 0; k < 4; k++) {
            x.fillStyle = `rgba(232,220,194,${0.07 + 0.045 * k})`;
            x.fillRect(x0 + k * w * 0.08, y0 + k * h * 0.08, w * (1 - 0.16 * k), h * (1 - 0.16 * k));
          }
        };
        for (let row = 0; row < 5; row++) {
          const y = paint - row * 1.22 * P; // horizontal seams every 1.22 m
          mud(0, y - 0.09 * P, W, 0.18 * P);
          for (let u = (row % 2) * 2.44 * P + 0.6 * P; u < W; u += 4.88 * P) mud(u - 0.09 * P, y - 1.22 * P, 0.18 * P, 1.22 * P); // butt joints
          for (let u = 0.2 * P; u < W; u += 0.406 * P)
            for (const f of [0.3, 0.62, 0.92]) {
              x.fillStyle = 'rgba(238,228,206,0.45)';
              x.fillRect(u - 3 + r() * 2, y - f * 1.22 * P, 7, 6);
            }
        }
        x.fillStyle = '#e7e2d5';
        x.fillRect(0, paint, W, H - paint);
        for (let i = 0; i < 160; i++) {
          x.fillStyle = `rgba(110,100,85,${0.04 + r() * 0.06})`;
          x.fillRect(r() * W, paint + r() * (H - paint), 6 + r() * 40, 2 + r() * 8);
        }
        x.fillStyle = 'rgba(70,60,48,0.4)';
        x.fillRect(0, H - 0.12 * P, W, 0.12 * P);
      },
      1,
      1
    );
    MAT.tcFilter = TR(
      256,
      256,
      (x, W, H) => {
        // 2 m tile: blue filter pads 0.5 m square in a dark grid, dusted with overspray
        const r = lcg(137),
          q = W / 4;
        x.fillStyle = '#16245a';
        x.fillRect(0, 0, W, H);
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 4; i++) {
            x.fillStyle = r() < 0.5 ? '#26408f' : '#2b479c';
            x.fillRect(i * q + 3, j * q + 3, q - 6, q - 6);
          }
        for (let i = 0; i < 700; i++) {
          x.fillStyle = r() < 0.6 ? 'rgba(60,95,190,0.35)' : 'rgba(210,215,230,0.18)';
          x.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 4);
        }
      },
      1,
      1,
      { roughness: 1 }
    );
    MAT.tcSlat = TR(
      256,
      256,
      (x, W, H) => {
        // 2.4 m tile: horizontal wood slats 0.15 m with dark reveals (the exhibit booths' feature walls)
        const r = lcg(139),
          s = H / 16;
        for (let j = 0; j < 16; j++) {
          x.fillStyle = ['#7a4f30', '#6b4428', '#83573a', '#704a2e'][Math.floor(r() * 4)];
          x.fillRect(0, j * s, W, s);
          for (let k = 0; k < 18; k++) {
            x.fillStyle = 'rgba(40,24,12,0.18)';
            x.fillRect(r() * W, j * s + r() * s, 20 + r() * 60, 1);
          }
          x.fillStyle = '#24160d';
          x.fillRect(0, j * s + s - 2, W, 2);
        }
      },
      1,
      1,
      { roughness: 0.7 }
    );
    MAT.tcSectional = T2(256, 256, (x, W, H) => {
      // a shut sectional dock door: four panels, a row of small windows, a handle
      x.fillStyle = '#e7e6e1';
      x.fillRect(0, 0, W, H);
      for (let j = 1; j < 5; j++) {
        x.fillStyle = 'rgba(90,90,90,0.45)';
        x.fillRect(0, j * (H / 5) - 1, W, 2);
        x.fillStyle = 'rgba(255,255,255,0.6)';
        x.fillRect(0, j * (H / 5) + 1, W, 1);
      }
      x.fillStyle = '#3a4048';
      for (let i = 0; i < 4; i++) x.fillRect(18 + i * 60, H / 5 + 16, 40, 18);
      x.fillStyle = '#8a8c90';
      x.fillRect(W / 2 - 14, H - 26, 28, 6);
      x.fillStyle = '#2c2c2c';
      x.fillRect(0, H - 6, W, 6);
    });
    MAT.tcPorthole = T2(192, 400, (x, W, H) => {
      // a white man door with a round window and a kick plate (the saw room's door, v1 0:50, 3:06)
      x.fillStyle = '#d9d6cd';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#f1efe9';
      x.fillRect(10, 8, W - 20, H - 8);
      x.fillStyle = '#9a9a96';
      x.beginPath();
      x.arc(W / 2, 110, 38, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#26323a';
      x.beginPath();
      x.arc(W / 2, 110, 32, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = 'rgba(200,220,235,0.35)';
      x.fillRect(W / 2 - 18, 92, 10, 30);
      x.fillStyle = '#6b6b68';
      x.fillRect(W - 46, 210, 24, 8);
      x.fillStyle = '#b9b9b3';
      x.fillRect(10, H - 60, W - 20, 52);
    });
    MAT.tcOverspray = T2(512, 512, (x, W, H) => {
      // blue overspray settled on the floor in front of the booth
      const r = lcg(149);
      for (let i = 0; i < 90; i++) {
        const cx = W * (0.15 + r() * 0.7),
          cy = H * (0.15 + r() * 0.7),
          R = 20 + r() * 90,
          g = x.createRadialGradient(cx, cy, 0, cx, cy, R);
        g.addColorStop(0, `rgba(45,80,190,${0.18 + r() * 0.25})`);
        g.addColorStop(1, 'rgba(45,80,190,0)');
        x.fillStyle = g;
        x.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      }
      for (let i = 0; i < 400; i++) {
        x.fillStyle = 'rgba(235,238,245,0.25)';
        x.fillRect(r() * W, r() * H, 2 + r() * 6, 1 + r() * 3);
      }
    });
    MAT.tcOverspray.alphaTest = 0;
    MAT.tcOverspray.depthWrite = false;
    MAT.tcTV = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.22, metalness: 0.3 });
    MAT.tcPlaid = TR(
      128,
      128,
      (x, W, H) => {
        x.fillStyle = '#b3170d';
        x.fillRect(0, 0, W, H);
        // buffalo check, as Mr More's shirt in the O4 flight (2:09-2:12): red and black squares, black where the bands cross
        x.fillStyle = 'rgba(8,4,4,0.62)';
        for (let i = 0; i < 4; i++) {
          x.fillRect(i * 32, 0, 16, H);
          x.fillRect(0, i * 32, W, 16);
        }
        x.fillStyle = 'rgba(0,0,0,0.12)';
        for (let i = 0; i < W; i += 4) x.fillRect(i, 0, 1, H);
      },
      1.5,
      1.5
    );
    // ---- the HD rebuild (owner, 2026-12-08): the saw room's taped wall, dark red girders, office glass and fittings, more Canadiana
    for (const [k, c, o] of [
      ['tcGirder', 0x5b1e20, { roughness: 0.55, metalness: 0.35 }],
      ['tcHairBlond', 0xc9ae7c, { roughness: 0.9 }],
      ['tcBootTan', 0x9a7550, { roughness: 0.85 }],
      ['tcMatGrey', 0x5d6064, { roughness: 1 }],
      ['tcVinyl', 0x8fb7c9, { roughness: 0.4 }],
      ['tcSticker', 0xf2c41c, { roughness: 0.6 }],
      ['tcMDF', 0xb58a5a, { roughness: 0.8 }],
      ['tcWoodgrain', 0x8a5a34, { roughness: 0.45 }],
      ['tcLatFile', 0xd8d6cf, { roughness: 0.45, metalness: 0.3 }],
      ['tcCubicle', 0x7d8590, { roughness: 1 }],
      ['tcStone', 0x8d8a84, { roughness: 1 }],
      ['tcBeaver', 0x6a4325, { roughness: 1 }],
      ['tcRedFloor', 0x8e2a24, { roughness: 0.55 }],
      ['tcSyrup', 0xa8561a, { roughness: 0.3 }]
    ])
      MAT[k] = g(c, o);
    MAT.tcGlass = new THREE.MeshStandardMaterial({
      color: 0xbfd8e2,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    });
    MAT.tcGlassF = new THREE.MeshStandardMaterial({ color: 0xe8eef0, roughness: 0.5, transparent: true, opacity: 0.55, depthWrite: false });
    {
      // the real joists are near black (the girders stay dark red)
      const x = MAT.tcJoist.map.image.getContext('2d'),
        W = MAT.tcJoist.map.image.width,
        H = MAT.tcJoist.map.image.height;
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = '#1c1c1f';
      x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'source-over';
      MAT.tcJoist.map.needsUpdate = true;
    }
    MAT.tcTaped = TR(
      512,
      512,
      (x, W, H) => {
        // 4.88 x 4.88 m: four sheets of tan drywall, white mud on the seams and screws (laid in world space: NYC_DENS)
        const r = lcg(171);
        x.fillStyle = '#c9b48f';
        x.fillRect(0, 0, W, H);
        for (let i = 0; i < 500; i++) {
          x.fillStyle = r() < 0.5 ? 'rgba(150,125,90,0.10)' : 'rgba(225,212,186,0.10)';
          x.fillRect(r() * W, r() * H, 4 + r() * 20, 2 + r() * 8);
        }
        x.fillStyle = 'rgba(244,240,230,0.85)';
        x.fillRect(W / 2 - 7, 0, 14, H);
        x.fillRect(0, 0, 7, H);
        x.fillRect(W - 7, 0, 7, H);
        x.fillRect(0, H / 2 - 6, W, 12);
        for (let u = 16; u < W; u += 42)
          for (let v = 14; v < H; v += 40) {
            x.fillStyle = 'rgba(244,240,230,0.9)';
            x.fillRect(u, v, 6, 6);
          }
      },
      1,
      1
    );
    MAT.tcPhoto = T2(512, 224, (x, W, H) => {
      // a board of project photos: soft blocks of colour in white mats (no people, no names)
      const r = lcg(181),
        P = ['#7d97a8', '#b98d62', '#5f7f5a', '#c7c0b0', '#8d4b3c', '#3f5568', '#d6b37a'];
      x.fillStyle = '#1d1d20';
      x.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          const u = 12 + i * 125,
            v = 12 + j * 106;
          x.fillStyle = '#f4f2ec';
          x.fillRect(u, v, 113, 94);
          x.fillStyle = P[Math.floor(r() * P.length)];
          x.fillRect(u + 6, v + 6, 101, 82);
          x.fillStyle = P[Math.floor(r() * P.length)];
          x.fillRect(u + 6 + r() * 40, v + 40 + r() * 20, 30 + r() * 40, 20 + r() * 20);
        }
    });
    // a curling sheet seen from above, drawn along its length (bob, 2026-12-08: "quite stretched": the old 512 x 1024 picture lay
    // across a 24 x 1.8 m sheet). 2048 x 154 is the sheet's own shape, ~85 px a metre; a real sheet's markings scaled to 1.8 m wide
    MAT.tcCurl = T2(2048, 154, (x, W, H) => {
      x.fillStyle = '#e6f0f6';
      x.fillRect(0, 0, W, H);
      const tee = 222,
        hog = 512;
      x.fillStyle = '#20232a';
      x.fillRect(0, H / 2 - 1, W, 2); // centre line
      for (const cx of [tee, W - tee]) {
        for (const [rr, col] of [
          [59, '#2f5fb8'],
          [39, '#f4f8fb'],
          [20, '#c8261c'],
          [6, '#f4f8fb']
        ]) {
          x.fillStyle = col;
          x.beginPath();
          x.arc(cx, H / 2, rr, 0, Math.PI * 2);
          x.fill();
        }
        x.fillStyle = '#20232a';
        x.fillRect(cx - 1, 0, 2, H); // tee line
      }
      x.fillStyle = '#20232a';
      x.fillRect(tee - 60, 0, 2, H); // back lines
      x.fillRect(W - tee + 58, 0, 2, H);
      x.fillStyle = '#c8261c';
      x.fillRect(hog - 3, 0, 6, H); // hog lines
      x.fillRect(W - hog - 3, 0, 6, H);
      x.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 1400; i++) x.fillRect((i * 733) % W, (i * 97) % H, 2, 2); // pebble
    });
    MAT.tcCurl.transparent = false;
    MAT.tcJersey = T2(256, 256, (x, W, H) => {
      // a red hockey jersey with a white leaf and stripes
      x.fillStyle = '#b3170d';
      x.beginPath();
      x.moveTo(70, 10);
      x.lineTo(186, 10);
      x.lineTo(250, 60);
      x.lineTo(222, 110);
      x.lineTo(196, 92);
      x.lineTo(196, 250);
      x.lineTo(60, 250);
      x.lineTo(60, 92);
      x.lineTo(34, 110);
      x.lineTo(6, 60);
      x.closePath();
      x.fill();
      x.fillStyle = '#fff';
      x.fillRect(60, 200, 136, 14);
      x.fillRect(60, 222, 136, 8);
      x.save();
      x.translate(128, 120);
      x.scale(0.55, 0.55);
      x.beginPath();
      LEAF.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b));
      x.closePath();
      x.fill();
      x.restore();
    });
    MAT.tcGreyDoor = T2(128, 256, (x, W, H) => {
      // a plain grey steel door with a push bar and a small window
      x.fillStyle = '#7d8187';
      x.fillRect(0, 0, W, H);
      x.strokeStyle = '#5d6066';
      x.lineWidth = 4;
      x.strokeRect(4, 4, W - 8, H - 8);
      x.fillStyle = '#c9d6dc';
      x.fillRect(46, 40, 36, 52);
      x.fillStyle = '#3a3c40';
      x.fillRect(16, 128, W - 32, 10);
    });
    MAT.tcSignLobby = board('#1d1d20', '#e8dcc4', ['TC MORE INDUSTRIES'], 1024, 128);
    MAT.tcSignPenalty = board('#b3170d', '#ffffff', ['THE PENALTY BOX'], 768, 160);
    MAT.tcSignCabin = board('#3b2a1e', '#f6e9d0', ['THE CABIN · LE CHALET'], 768, 160);
    MAT.tcSignSugar = board('#7a3d12', '#ffe9b8', ['CABANE À SUCRE'], 768, 160);
    MAT.tcSignCurlClub = board('#f4f2ec', '#b3170d', ['CURLING CLUB'], 768, 160);
    MAT.tcSignDouble = board('#5b1a12', '#f6e9d0', ['DOUBLE-DOUBLE'], 512, 128);
    MAT.tcSignExhib = board('#f4f2ec', '#1d1d20', ['EXHIBITS · EXPOSITIONS'], 768, 128);
    MAT.tcSignBeaver = diamond(['BEAVER', 'AT WORK', 'CASTOR']);
    MAT.tcSignHoser = board('#2f7f86', '#ffffff', ['TAKE OFF, EH', 'PRENDS TON VOL'], 512, 192);
    MAT.tcSignFire = board('#c8261c', '#ffffff', ['FIRE', 'FEU'], 256, 256);
    MAT.tcSignPoutine = board('#f2c41c', '#6b2a12', ['POUTINE', 'FRITES · SAUCE · FROMAGE'], 512, 192);
  }
  MAT.metal = MAT.galv;
  MAT.chain = new THREE.MeshStandardMaterial({ color: 0x8b8f92, metalness: 0.8, roughness: 0.4 });
  MAT.wood = std(TX.wood);
  MAT.chainlink = new THREE.MeshStandardMaterial({
    map: TX.chainlink,
    transparent: true,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    metalness: 0.5,
    roughness: 0.5
  });
  MAT.rubberBlack = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.9 });
  MAT.tire = MAT.rubberBlack;
  MAT.cone = new THREE.MeshStandardMaterial({ color: 0xe8541c, roughness: 0.6 });
  MAT.bark = std(TX.bark);
  // the playground's sign gantry: the Metal Craft FPV logo (assets/flags/metalcraft.webp, credited on the main menu), centred on
  // the logo's own deep navy; plain navy until the picture has loaded
  {
    const [c, g] = cnv(1040, 360);
    g.fillStyle = '#10142a';
    g.fillRect(0, 0, 1040, 360);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    MAT.signMetalcraft = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.1 });
    const src = (window.PW_FLAGS || {}).metalcraft;
    if (src) {
      const im = new Image();
      im.onload = () => {
        const gr = g.createLinearGradient(0, 0, 1040, 0);
        gr.addColorStop(0, '#10142a');
        gr.addColorStop(0.5, '#101c2f');
        gr.addColorStop(1, '#100e1d');
        g.fillStyle = gr;
        g.fillRect(0, 0, 1040, 360);
        const h = 344,
          w = (h * im.width) / im.height;
        g.drawImage(im, (1040 - w) / 2, 8, w, h);
        t.needsUpdate = true;
      };
      im.src = src;
    }
  }
  MAT.leaves = new THREE.MeshStandardMaterial({ color: 0x4f6b2f, roughness: 0.9, flatShading: true });
  MAT.lampHead = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xffd9a0, emissiveIntensity: 0.6 });
  MAT.hoodie = new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.9 });
  MAT.jeans = new THREE.MeshStandardMaterial({ color: 0x34476b, roughness: 0.9 });
  MAT.skin = new THREE.MeshStandardMaterial({ color: 0xc89272, roughness: 0.7 });
  MAT.radio = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5, metalness: 0.3 });
  MAT.goggles = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.4, emissive: 0x220000 });
  MAT.backboard = std(TX.backboard);
  MAT.rimOrange = new THREE.MeshStandardMaterial({ color: 0xd2521f, metalness: 0.5, roughness: 0.4 });
  // Moose Knuckle Park (theme 'pnw'): interior-BC ground, bark, canopy and the muted, weathered park furniture
  {
    let c, g;
    const T = (fill, dots, n = 9000, s0 = 1, s1 = 3, a = 0.45, st = null) => {
      [c, g] = cnv(256, 256);
      g.fillStyle = fill;
      g.fillRect(0, 0, 256, 256);
      speckle(g, 256, 256, n, dots, s0, s1, a);
      if (st) stains(g, 256, 256, 14, st, 10, 60, 0.3);
      return tex(c);
    };
    TX.grass = T('#6c7646', ['#55613a', '#83895a', '#7a6544', '#5f6e3e', '#93936a'], 16000, 1, 3, 0.55, 'rgba(90,70,45,A)');
    TX.duff = T('#6a4a35', ['#83563a', '#4a3324', '#7d6a4a', '#5b4a2e', '#9a6a44'], 18000, 1, 3, 0.6, 'rgba(60,70,40,A)');
    TX.woodchip = T('#7b5638', ['#a07450', '#5a3c26', '#8e6a4a', '#c09068'], 9000, 2, 5, 0.6);
    TX.path = T('#6e5a46', ['#5a4836', '#857059', '#4a3c30'], 9000, 1, 3, 0.5, 'rgba(40,30,20,A)');
    TX.gravel = T('#8a8478', ['#a39c90', '#6a655c', '#c0b8a8'], 12000, 1, 3, 0.6);
    TX.dryGrass = T('#8a8152', ['#9e9060', '#6f7044', '#7a6548', '#b0a070', '#5f6a3e'], 16000, 1, 3, 0.55, 'rgba(100,80,50,A)'); // winter lawn: dry, patchy, bare dirt showing
    TX.leafLitter = T('#4e3a2a', ['#7a5634', '#5e4228', '#2e2018', '#8e6a3e', '#a8925e', '#3e4a26'], 9000, 3, 7, 0.7, 'rgba(40,50,30,A)'); // fallen birch and cottonwood leaves on moss
    TX.cedarBark = (() => {
      [c, g] = cnv(128, 256);
      g.fillStyle = '#6a4434';
      g.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 70; i++) {
        g.fillStyle = ['rgba(40,24,16,0.55)', 'rgba(150,110,85,0.35)', 'rgba(90,60,45,0.5)'][i % 3];
        g.fillRect(rnd() * 128, 0, 1 + rnd() * 4, 256);
      }
      return tex(c);
    })();
    TX.birchBark = (() => {
      [c, g] = cnv(128, 256);
      g.fillStyle = '#ddd8cc';
      g.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = 'rgba(30,28,26,' + (0.4 + rnd() * 0.5) + ')';
        g.fillRect(rnd() * 128, rnd() * 256, 4 + rnd() * 18, 1 + rnd() * 3);
      }
      return tex(c);
    })();
    TX.oldWood = T('#8c8278', ['#6e655c', '#a69c90', '#5a524a'], 6000, 1, 2, 0.4, 'rgba(50,45,40,A)');
    TX.tireTread = (() => {
      [c, g] = cnv(64, 256);
      g.fillStyle = '#1e1e1e';
      g.fillRect(0, 0, 64, 256);
      g.fillStyle = '#0c0c0c';
      for (let y = 0; y < 256; y += 16) {
        g.fillRect(0, y, 28, 8);
        g.fillRect(36, y + 8, 28, 8);
      }
      return tex(c);
    })();
    TX.mooseSign = (() => {
      [c, g] = cnv(512, 340);
      g.fillStyle = '#6a262a';
      g.fillRect(0, 0, 512, 340);
      speckle(g, 512, 340, 2500, ['#521c20', '#7e3236'], 1, 3, 0.35); // maroon with a gold border and a moose emblem (the owner's photo, 2026-11-19)
      g.strokeStyle = '#d8b25a';
      g.lineWidth = 10;
      g.strokeRect(10, 10, 492, 320);
      g.lineWidth = 3;
      g.strokeRect(24, 24, 464, 292);
      g.fillStyle = '#e2bf66';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 50px Georgia, serif';
      g.fillText('MOOSE KNUCKLE', 256, 70);
      g.font = 'bold 42px Georgia, serif';
      g.fillText('PARK', 256, 118);
      g.beginPath();
      g.arc(256, 200, 46, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#6a262a'; // the emblem: a plain moose silhouette in a gold disc
      g.fillRect(222, 196, 62, 22);
      g.fillRect(226, 216, 7, 22);
      g.fillRect(272, 216, 7, 22);
      g.fillRect(278, 178, 14, 26);
      g.fillRect(286, 190, 18, 12);
      g.fillRect(266, 168, 30, 7);
      g.fillRect(266, 160, 6, 10);
      g.fillRect(288, 160, 6, 10);
      const t2 = tex(c);
      t2.wrapS = t2.wrapT = THREE.ClampToEdgeWrapping;
      return t2;
    })();
    const P = (hex, o = {}) =>
      std(T(hex, ['#ffffff', '#000000', '#5a4a3a'], 2500, 1, 2, 0.12, 'rgba(70,60,50,A)'), { roughness: 0.75, metalness: 0.1, ...o });
    for (const k of ['grass', 'duff', 'woodchip', 'path', 'gravel', 'dryGrass', 'leafLitter']) MAT[k] = std(TX[k], { roughness: 0.95 });
    MAT.cedarBark = std(TX.cedarBark, { roughness: 0.95 });
    MAT.birchBark = std(TX.birchBark, { roughness: 0.8 });
    MAT.oldWood = std(TX.oldWood, { roughness: 0.9 });
    MAT.fenceWood = std(TX.oldWood, { roughness: 0.9, color: 0xb59a7a });
    MAT.polewood = std(TX.cedarBark, { color: 0x9a8a78 });
    MAT.carvedCedar = std(TX.wood, { color: 0xc89a70, roughness: 0.9 });
    MAT.mossLog = std(TX.cedarBark, { color: 0x8a9a62 });
    // the carved heart on Moose's big cedar: cut through the bark to pale wood, CS + AS inside
    {
      const [c, g] = cnv(256, 256);
      g.clearRect(0, 0, 256, 256);
      const heart = () => {
        g.beginPath();
        g.moveTo(128, 222);
        g.bezierCurveTo(30, 160, 6, 96, 40, 56);
        g.bezierCurveTo(70, 22, 116, 34, 128, 74);
        g.bezierCurveTo(140, 34, 186, 22, 216, 56);
        g.bezierCurveTo(250, 96, 226, 160, 128, 222);
        g.closePath();
      };
      g.lineJoin = 'round';
      heart();
      g.lineWidth = 22;
      g.strokeStyle = '#3a2416';
      g.stroke();
      heart();
      g.lineWidth = 11;
      g.strokeStyle = '#d6aa7c';
      g.stroke();
      g.font = '700 46px Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 9;
      g.strokeStyle = '#3a2416';
      g.strokeText('CS + AS', 128, 124);
      g.fillStyle = '#d6aa7c';
      g.fillText('CS + AS', 128, 124);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      MAT.heartCarving = new THREE.MeshStandardMaterial({
        map: t,
        alphaTest: 0.35,
        roughness: 0.95,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });
    }
    MAT.tireTread = std(TX.tireTread, { roughness: 0.95 });
    MAT.mooseSign = std(TX.mooseSign, { roughness: 0.8 });
    const leaf = col =>
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, flatShading: true, emissive: col, emissiveIntensity: 0.28 }); // a little light through the needles: the undersides were black (owner, 2026-11-19)
    MAT.cedarLeaf = leaf(0x2c4630);
    MAT.hemlockLeaf = leaf(0x34503a);
    MAT.mapleLeaf = leaf(0x6c9434);
    MAT.snagWood = new THREE.MeshStandardMaterial({ color: 0x8c8780, roughness: 0.95 });
    MAT.birchLeaf = leaf(0x7a8a3c);
    MAT.shrub = leaf(0x3b5430);
    MAT.bracken = leaf(0x8a5a30);
    MAT.fadedBlue = P('#4f7090');
    MAT.fadedRed = P('#8a4c3e');
    MAT.playTan = P('#bca67a');
    MAT.playRed = P('#a8322c');
    MAT.playYellow = P('#d8b234');
    // Cedar & copper. Haunt shares the PNW materials but keeps its own night palette.
    if (world.id === 'moose') {
      for (const [key, colour] of Object.entries({
        cedarLeaf: 0x295346, hemlockLeaf: 0x355d52, mapleLeaf: 0x77904c, birchLeaf: 0x8c994f, shrub: 0x426341
      })) {
        MAT[key].color.setHex(colour);
        MAT[key].emissive.setHex(colour);
      }
      MAT.fadedBlue.color.setHex(0x5997a7);
      MAT.playRed.color.setHex(0xc74430);
      MAT.carvedCedar.color.setHex(0xffbc79).multiplyScalar(1.4);
      MAT.fenceWood.color.multiplyScalar(1.85);
      MAT.tireTread.emissive.setHex(0x141a21);
    }
    // Koolaid School Haunt (owner, 2026-11-28): the school playground's own colours
    MAT.playBlue = P('#2a4fc0');
    MAT.playPink = P('#d98a9c');
    MAT.playGreen = P('#2f9a6a');
    MAT.hoodWhite = P('#efe6e4', { roughness: 0.5 });
    MAT.slideRed = P('#d6202a', { roughness: 0.45 });
    MAT.slideOrange = P('#e39a2c', { roughness: 0.5 });
    MAT.podYellow = P('#e8b23a');
    MAT.climbBlack = P('#2b2b2e');
    MAT.climbGrey = P('#b9b9b4');
    MAT.rampGrey = P('#8f9aa0');
    MAT.playSage = P('#bccdc0');
    MAT.playTeal = P('#2e9c8e');
    MAT.playTealDark = P('#2f7480');
    MAT.roofTan = P('#bd8c50');
    // lap siding for the school, the portable and the shed: quiet horizontal boards (the speckled plastic texture read as blotches on a wall)
    const siding = (hex, line) => {
      const [c, g] = cnv(128, 128);
      g.fillStyle = hex;
      g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = line;
        g.fillRect(0, i * 25.6, 128, 2);
        g.fillStyle = 'rgba(255,255,255,0.05)';
        g.fillRect(0, i * 25.6 + 2, 128, 3);
      }
      return std(tex(c), { roughness: 0.85, metalness: 0 });
    };
    MAT.schoolWall = siding('#c9c7c0', 'rgba(40,36,44,0.16)');
    MAT.schoolDark = P('#4a4c50');
    MAT.portWhite = siding('#e8ecea', 'rgba(40,44,48,0.13)');
    MAT.portTeal = P('#4f9a96');
    MAT.shedGrey = siding('#55585c', 'rgba(0,0,0,0.22)');
    MAT.slideBlue = P('#2f63b4', { roughness: 0.5 });
    // Koolaid School Haunt's own look (owner, 2026-11-29: lo-fi; drawn only): string-light bulbs, lit windows, a neon
    const bulb = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
    MAT.bulbWarm = bulb(0xffd9a0);
    MAT.bulbPink = bulb(0xff8ad0);
    MAT.bulbTeal = bulb(0x7ff0e0);
    MAT.litWindow = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb866, emissiveIntensity: 0.9, roughness: 0.4 });
    MAT.signHeyhey = new THREE.MeshBasicMaterial({
      map: signTex(['HEYHEY'], '#ff8ae0', '#b44cff', 512, 128, null, true),
      toneMapped: false,
      transparent: true,
      depthWrite: false
    });
    /* the play unit as it is now: red and yellow, two blue slides */ MAT.darkMetal = P('#3a3c3a', { metalness: 0.4 });
    MAT.binGreen = P('#3d5a44', { metalness: 0.3 });
    MAT.signWhite = new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.6 });
    MAT.houseSage = P('#8a9476');
    MAT.houseTan = P('#b3a486');
    MAT.houseBlue = P('#7c8c9a');
    MAT.houseCream = P('#d2c8ae');
    MAT.houseRed = P('#8e5a4a');
    MAT.roofDark = P('#3c3d40', { roughness: 0.9 });
    MAT.truckRed = P('#7e2e28', { metalness: 0.5, roughness: 0.4 });
    MAT.truckGrey = P('#8a8e90', { metalness: 0.5, roughness: 0.4 });
    MAT.truckBlue = P('#34485e', { metalness: 0.5, roughness: 0.4 });
    // Koolaid School Haunt's Hauntland and skate park (owner, 2026-11-30). No random draws here (nothing after this moves)
    MAT.coasterWood = std(TX.oldWood, { roughness: 0.95, color: 0xa89e90 });
    MAT.coasterDark = std(TX.oldWood, { roughness: 0.95, color: 0x655c54 });
    MAT.coasterRust = new THREE.MeshStandardMaterial({ color: 0x7c4a34, roughness: 0.85, metalness: 0.35 });
    MAT.wheelWhite = new THREE.MeshStandardMaterial({ color: 0xcfc6b6, roughness: 0.7, metalness: 0.2 });
    MAT.carouselGold = new THREE.MeshStandardMaterial({ color: 0xa8873e, roughness: 0.5, metalness: 0.55 });
    MAT.poolPaint = new THREE.MeshStandardMaterial({ color: 0x86a9b4, roughness: 0.75 });
    MAT.skateConcrete = new THREE.MeshStandardMaterial({ color: 0x9c978d, roughness: 0.85 });
    MAT.rampWood = std(TX.oldWood, { roughness: 0.8, color: 0x9c8a6c });
    const boardSign = (t, col, glow) =>
      new THREE.MeshBasicMaterial({ map: signTex([t], col, glow, 1024, 128), toneMapped: false, transparent: true, depthWrite: false });
    MAT.signHauntland = boardSign('HAUNTLAND', '#ff9a6a', '#8a2cff');
    MAT.signSplinter = boardSign('THE SPLINTER', '#d8e86a', '#ff3a6a');
  }
  vaporMats();
  viceMats();
  duskMats();
  nycMats();
  parkMats();
  machineMats();
  houseMats();
  facilityMats();
  edgeMats();
}
// More Warehouse's conveyor (world.belts, owner 2026-11-21): cleats that travel with the belt so it is seen to move (the physics
// that carries the quad is sim.js's surf.belt). Built on first use, and again whenever the scene was rebuilt
const BELT = { root: null, of: null, t: 0 };
function beltTick(dt) {
  const B = world.belts;
  if (!B || !B.length) return;
  if (BELT.of !== B || !BELT.root || BELT.root.parent !== playRoot) {
    if (BELT.root && BELT.root.parent) BELT.root.parent.remove(BELT.root);
    BELT.root = new THREE.Group();
    BELT.of = B;
    BELT.t = 0;
    const mat = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.75 });
    for (const b of B) {
      const n = Math.max(1, Math.floor((b.x1 - b.x0) / 0.7));
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, b.hw * 2 - 0.06), mat);
        m.userData = { b, i, n };
        m.position.set(b.x0, b.y + 0.006, b.z);
        BELT.root.add(m);
      }
    }
    playRoot.add(BELT.root);
  }
  BELT.t += dt;
  for (const m of BELT.root.children) {
    const { b, i, n } = m.userData,
      L = b.x1 - b.x0 - 0.1,
      s = ((i / n) * L + BELT.t * b.v) % L;
    m.position.x = b.x0 + 0.05 + (s < 0 ? s + L : s);
  }
}
function boxGeo(h, density = 0.5, off = null, t0 = null) {
  // off: the box's centre, to lay the texture in world space (facades: windows on a floor grid)
  const g = new THREE.BoxGeometry(h.x * 2, h.y * 2, h.z * 2),
    p = g.attributes.position,
    n = g.attributes.normal,
    uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)),
      ny = Math.abs(n.getY(i));
    const X = p.getX(i) + (off ? (t0 ? off.x - t0.x : h.x) : 0),
      Y = p.getY(i) + (off ? off.y : 0),
      Z = p.getZ(i) + (off ? (t0 ? off.z - t0.z : h.z) : 0); // off: along a face from its corner (or from t0, a wall's own start, so its pieces line up), up it from the ground
    let u, v;
    if (nx > 0.5) {
      u = Z;
      v = Y;
    } else if (ny > 0.5) {
      u = X;
      v = Z;
    } else {
      u = X;
      v = Y;
    }
    uv.setXY(i, u * density, v * density);
  }
  return g;
}
// Natural rock (The Edge's cliffs and shore rocks, bob 2026-12-16): a box (v.shape 'box') or ball ('sphere') drawn rounded and
// lumpy. The surface is moved by noise read in world space, so neighbouring blocks at the same depth run into one another and the
// steps between bands become ragged ledges; colours (wet foot, weathering, lichen) come from the same noise as vertex colours.
// Drawn only: the collider is the plain box / ball, and the look stays within about +-0.3 m of it.
const RK = (() => {
  const hash = (x, y, z) => {
    let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const vn = (x, y, z) => {
    const xi = Math.floor(x),
      yi = Math.floor(y),
      zi = Math.floor(z),
      fx = x - xi,
      fy = y - yi,
      fz = z - zi,
      u = fx * fx * (3 - 2 * fx),
      v = fy * fy * (3 - 2 * fy),
      w = fz * fz * (3 - 2 * fz);
    const L = (a, b, t) => a + (b - a) * t;
    const c = (i, j, k) => hash(xi + i, yi + j, zi + k);
    return L(
      L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v),
      L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v),
      w
    );
  };
  const fbm = (x, y, z, n = 4) => {
    let s = 0,
      a = 0.5,
      f = 1;
    for (let i = 0; i < n; i++) {
      s += a * (vn(x * f, y * f, z * f) * 2 - 1);
      a *= 0.5;
      f *= 2.03;
    }
    return s;
  };
  return { fbm };
})();
function rockGeo(v) {
  const sph = v.shape === 'sphere',
    cell = sph ? 0 : 0.55,
    h = sph ? null : v.h,
    g = sph
      ? new THREE.IcosahedronGeometry(v.r, v.r > 1.2 ? 4 : 3)
      : new THREE.BoxGeometry(
          h.x * 2,
          h.y * 2,
          h.z * 2,
          Math.min(40, Math.max(2, Math.ceil((h.x * 2) / cell))),
          Math.min(40, Math.max(2, Math.ceil((h.y * 2) / cell))),
          Math.min(40, Math.max(2, Math.ceil((h.z * 2) / cell)))
        ),
    p = g.attributes.position,
    n = p.count,
    col = new Float32Array(n * 3),
    uv = g.attributes.uv,
    cy = Math.cos(v.euler ? v.euler[1] : 0),
    sy = Math.sin(v.euler ? v.euler[1] : 0),
    amp = sph ? Math.min(0.35, v.r * 0.22) : 0.42;
  const q = new THREE.Vector3(),
    d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    q.set(p.getX(i), p.getY(i), p.getZ(i));
    if (sph) d.copy(q).normalize();
    else {
      // a rounded box: the point clamped to the inner box, then out by the radius
      const r = Math.min(0.14, h.x * 0.9, h.y * 0.9, h.z * 0.9),
        ix = Math.max(-(h.x - r), Math.min(h.x - r, q.x)),
        iy = Math.max(-(h.y - r), Math.min(h.y - r, q.y)),
        iz = Math.max(-(h.z - r), Math.min(h.z - r, q.z));
      d.set(q.x - ix, q.y - iy, q.z - iz);
      if (d.lengthSq() < 1e-9) d.set(0, 1, 0);
      d.normalize();
      q.set(ix, iy, iz).addScaledVector(d, r);
    }
    // world position for the noise (the block's own small turn about y counted)
    const wx = v.c.x + q.x * cy + q.z * sy,
      wy = v.c.y + q.y,
      wz = v.c.z - q.x * sy + q.z * cy;
    let k = RK.fbm(wx * 0.3, wy * 0.42, wz * 0.3) + 0.35 * RK.fbm(wx * 1.4, wy * 1.1, wz * 1.4, 2);
    if (!sph && d.y > 0.7) k = Math.min(k, 0) * 0.4; // tops stay under the cover laid over them
    q.addScaledVector(d, k * amp);
    if (sph && q.y + v.c.y < 0.02) q.y = Math.max(q.y, -v.c.y - 0.6); // a shore rock's foot sits in the sea
    p.setXYZ(i, q.x, q.y, q.z);
    // colour: weathered grey-tan, darker and greener at the wet foot, paler streaks and lichen higher up
    const wy2 = v.c.y + q.y,
      wet = Math.max(0, Math.min(1, (2.6 - wy2) / 2.2)),
      t = RK.fbm(wx * 0.18 + 7, wy2 * 0.9, wz * 0.18, 3),
      lich = Math.max(0, RK.fbm(wx * 0.9 + 3, wy2 * 0.9, wz * 0.9 - 5, 3) - 0.18) * 2.2 * (1 - wet),
      b = (0.92 + t * 0.35) * (1 - wet * 0.45) + (d.y > 0.6 ? 0.06 : 0) - (d.y < -0.5 ? 0.12 : 0);
    col[i * 3] = Math.max(0, b * (1 + t * 0.06) + lich * 0.05);
    col[i * 3 + 1] = Math.max(0, b * (0.98 + wet * 0.04) + lich * 0.1);
    col[i * 3 + 2] = Math.max(0, b * (0.93 + wet * 0.05) - lich * 0.02);
  }
  // smooth normals across the box's split edges: average by position
  g.computeVertexNormals();
  const nr = g.attributes.normal,
    acc = new Map(),
    key = i => Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500);
  for (let i = 0; i < n; i++) {
    const kk = key(i),
      a = acc.get(kk) || [0, 0, 0];
    a[0] += nr.getX(i);
    a[1] += nr.getY(i);
    a[2] += nr.getZ(i);
    acc.set(kk, a);
  }
  for (let i = 0; i < n; i++) {
    const a = acc.get(key(i)),
      l = Math.hypot(a[0], a[1], a[2]) || 1;
    nr.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  // texture laid in world space, from the side the surface faces
  for (let i = 0; i < n; i++) {
    const lx = p.getX(i),
      lz = p.getZ(i),
      wx = v.c.x + lx * cy + lz * sy,
      wy = v.c.y + p.getY(i),
      wz = v.c.z - lx * sy + lz * cy,
      nx = Math.abs(nr.getX(i) * cy + nr.getZ(i) * sy),
      ny = Math.abs(nr.getY(i)),
      nz = Math.abs(-nr.getX(i) * sy + nr.getZ(i) * cy),
      D = 1 / 7;
    if (ny > nx && ny > nz) uv.setXY(i, wx * D, wz * D);
    else if (nx > nz) uv.setXY(i, wz * D, wy * D);
    else uv.setXY(i, wx * D, wy * D);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// The Edge's cliff faces: one sheet over a run of strata blocks (cells [along0, along1, y0, y1, out]). The face's depth is the
// blocks' own, smoothed over ~0.4 m so the steps become ledges, plus world-space noise; a top lip back to the land, end caps at
// the run's real ends, no rock where no block is (cave mouths). In world coordinates (the mesh sits at the origin).
function cliffSheetGeo(v) {
  const ST = 0.33,
    cells = v.cells,
    out = v.out,
    back = v.e - out * 1.4,
    pAt = (u, y) => {
      for (const k of cells) if (u >= k[0] - 0.2 && u <= k[1] + 0.2 && y >= k[2] - 1e-3 && y <= k[3] + 1e-3) return k[4];
      return null;
    },
    depth = (u, y) => {
      const c = pAt(u, y);
      if (c === null) return null;
      let s = 0,
        n = 0;
      for (const du of [-0.4, 0, 0.4])
        for (const dy of [-0.4, 0, 0.4]) {
          const q = pAt(u + du, y + dy);
          if (q !== null) {
            s += q;
            n++;
          }
        }
      return s / n;
    },
    W = (u, y, d) => (v.ax === 'x' ? [u, y, v.e + out * d] : [v.e + out * d, y, u]);
  const nu = Math.max(1, Math.round((v.u1 - v.u0) / ST)),
    ny = Math.max(1, Math.round((v.y1 - 0.06 - v.y0) / ST)),
    pos = [],
    idx = [],
    grid = [];
  const vert = (x, y, z) => {
    pos.push(x, y, z);
    return pos.length / 3 - 1;
  };
  const noise = (x, y, z) =>
    RK.fbm(x * 0.3, y * 0.42, z * 0.3) + 0.4 * RK.fbm(x * 1.3, y * 1.6, z * 1.3, 2) + 0.18 * RK.fbm(x * 4, y * 4, z * 4, 2);
  for (let j = 0; j <= ny; j++) {
    const row = [];
    for (let i = 0; i <= nu; i++) {
      const u = v.u0 + ((v.u1 - v.u0) * i) / nu,
        y = v.y0 + ((v.y1 - 0.06 - v.y0) * j) / ny;
      let d = depth(u, Math.min(y, v.y1 - 0.07));
      if (d === null) {
        row.push(-1);
        continue;
      }
      const w0 = W(u, y, d),
        top = j === ny,
        k = noise(w0[0], w0[1], w0[2]);
      d = Math.max(0.02, d + k * (top ? 0.12 : 0.42));
      row.push(vert(...W(u, y + (top ? Math.min(0, k) * 0.15 : 0), d)));
    }
    grid.push(row);
  }
  const quad = (a, b, c, d) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // a, b along at the lower row; c, d the row above; wound to face out
    const flip = (v.ax === 'x' ? out > 0 : out < 0) !== false;
    if (flip) idx.push(a, b, d, a, d, c);
    else idx.push(a, d, b, a, c, d);
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nu; i++) quad(grid[j][i], grid[j][i + 1], grid[j + 1][i], grid[j + 1][i + 1]);
  // the top lip: from the face's top edge back into the land
  const tl = grid[ny].map((g, i) => {
    if (g < 0) return -1;
    const u = v.u0 + ((v.u1 - v.u0) * i) / nu;
    return vert(...W(u, v.y1 - 0.06, -1.4));
  });
  for (let i = 0; i < nu; i++) quad(grid[ny][i], grid[ny][i + 1], tl[i], tl[i + 1]);
  // end caps where the run really ends (not between two chunks of it)
  const cap = (i, sgn) => {
    const u = v.u0 + ((v.u1 - v.u0) * i) / nu;
    for (let j = 0; j < ny; j++) {
      const a = grid[j][i],
        c = grid[j + 1][i];
      if (a < 0 || c < 0) continue;
      const y0 = pos[a * 3 + 1],
        y1 = pos[c * 3 + 1],
        b = vert(...W(u, y0, -1.4)),
        d = vert(...W(u, y1, -1.4));
      if (sgn > 0) quad(a, b, c, d);
      else quad(b, a, d, c);
    }
  };
  if (Math.abs(v.u0 - v.a) < 1e-6) cap(0, -1);
  if (Math.abs(v.u1 - v.b) < 1e-6) cap(nu, 1);
  for (const f of v.xf || []) {
    // moved by a map layout (moveObject): about the pivot, turned, scaled, shifted
    const c = Math.cos(f.ry),
      sn = Math.sin(f.ry);
    for (let i = 0; i < pos.length; i += 3) {
      const x = (pos[i] - f.pv.x) * f.s,
        y = (pos[i + 1] - f.pv.y) * f.s,
        z = (pos[i + 2] - f.pv.z) * f.s;
      pos[i] = f.pv.x + x * c + z * sn + f.d.x;
      pos[i + 1] = f.pv.y + y + f.d.y;
      pos[i + 2] = f.pv.z - x * sn + z * c + f.d.z;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = pos.length / 3,
    col = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    nr = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3],
      y = pos[i * 3 + 1],
      z = pos[i * 3 + 2];
    const ax = Math.abs(nr.getX(i)),
      ay = Math.abs(nr.getY(i)),
      az = Math.abs(nr.getZ(i));
    uv[i * 2] = (ay > ax && ay > az ? x : ax > az ? z : x) / 7;
    uv[i * 2 + 1] = (ay > ax && ay > az ? z : y) / 7;
    const wet = Math.max(0, Math.min(1, (2.6 - y) / 2.2)),
      t = RK.fbm(x * 0.18 + 7, y * 0.9, z * 0.18, 3),
      lich = Math.max(0, RK.fbm(x * 0.9 + 3, y * 0.9, z * 0.9 - 5, 3) - 0.18) * 2.2 * (1 - wet),
      ledge = Math.max(0, nr.getY(i)) * 0.12,
      bb = (0.92 + t * 0.35) * (1 - wet * 0.45) + ledge;
    col[i * 3] = Math.max(0, bb * (0.9 + t * 0.05) + lich * 0.04);
    col[i * 3 + 1] = Math.max(0, bb * (0.99 + wet * 0.04) + lich * 0.1 + ledge * 0.15);
    col[i * 3 + 2] = Math.max(0, bb * (1.0 + wet * 0.06) - lich * 0.02);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
// TC Warehouse's open-web joists: along the joist one picture every 1.2 m, up it once (the web drawn with see-through gaps)
function trussGeo(h) {
  const g = new THREE.BoxGeometry(h.x * 2, h.y * 2, h.z * 2),
    p = g.attributes.position,
    uv = g.attributes.uv,
    alongX = h.x > h.z;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (alongX ? p.getX(i) : p.getZ(i)) / 1.2, (p.getY(i) + h.y) / (2 * h.y));
  return g;
}
function pipeMesh(a, b, r, mat, cone, topRatio = 1) {
  const A = new THREE.Vector3(a.x, a.y, a.z),
    B = new THREE.Vector3(b.x, b.y, b.z),
    L = A.distanceTo(B);
  const seg = mat?.userData?.headland ? (r < 0.08 ? 6 : r > 0.25 ? 12 : 8) : r < 0.02 ? 6 : r > 0.12 ? 16 : 10;
  const g = cone ? new THREE.ConeGeometry(r, L, cone === true ? 12 : cone) : new THREE.CylinderGeometry(r * topRatio, r, L, seg, 1, false);
  if (cone === 4) g.rotateY(Math.PI / 4); // a four-sided roof, square to the map's axes
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, r * 20), uv.getY(i) * L * 1.5);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}

// Moose Knuckle Park's surroundings, seen between the trees: forested ridges all round (Mt Mackenzie and the Selkirks to
// the east, the Monashees west) and Mt Begbie's snowy peak to the south-west. Far away and drawn without fog, pre-hazed.
function pnwBackdrop(lofi) {
  // Far away, flat-coloured and unfogged. Drawn back to front with no depth test (owner, 2026-11-19: where the cones crossed
  // each other, and the snow met its peak, the far-off depth buffer flickered): each mountain simply paints over the ones
  // behind it, and everything nearer (the ground plane, the map) is drawn later and paints over them all.
  const ridge = col => new THREE.MeshBasicMaterial({ color: col, fog: false, depthTest: false, depthWrite: false }),
    snow = new THREE.MeshBasicMaterial({ color: lofi ? 0xb9c6dc : 0xe4e9ee, fog: false, depthTest: false, depthWrite: false });
  const peaks = [],
    add = (ang, R, h, r, col, snowy) => peaks.push({ ang, R, h, r, col, snowy });
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rnd() * 0.12,
      R = 210 + rnd() * 50;
    add(a, R, 55 + rnd() * 45, 50 + rnd() * 30, (lofi ? [0x1f2738, 0x252f44, 0x1b2232] : [0x5e7470, 0x6a7f7c, 0x566a68])[i % 3], false);
  }
  add(Math.atan2(170, -150), 245, 150, 60, lofi ? 0x34405a : 0x7a8c92, true); // Mt Begbie, south-west
  add(Math.atan2(-60, 230), 250, 120, 70, lofi ? 0x303b54 : 0x6f8288, true); // Mt Mackenzie, east
  if (lofi) {
    // the night: more snowy peaks all round, tall enough to stand above the cloud deck where it opens
    add(Math.atan2(-200, -60), 255, 135, 55, 0x2e3950, true);
    add(Math.atan2(80, 240), 250, 125, 60, 0x2c374e, true);
    add(Math.atan2(-140, 180), 258, 140, 55, 0x313c55, true);
  }
  peaks.sort((a, b) => b.R - a.R);
  let order = -3000;
  for (const { ang, R, h, r, col, snowy } of peaks) {
    const x = Math.cos(ang) * R,
      z = Math.sin(ang) * R,
      m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7, 1), ridge(col));
    m.position.set(x, h / 2 - 6, z);
    m.rotation.y = ang * 3;
    m.renderOrder = order++;
    if (lofi && world.id === 'haunt') {
      m.material.color.setHex(snowy ? 0x55567c : [0x283457, 0x303861, 0x28304a, 0x39416a][Math.abs(m.renderOrder) % 4]);
    }
    playRoot.add(m);
    if (snowy) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(r * 0.22, h * 0.22, 7, 1), snow);
      s.position.set(x, h - 6 - h * 0.11, z);
      s.rotation.y = ang * 3;
      s.renderOrder = order++;
      playRoot.add(s);
    }
  }
}
// ---- Static batching (performance, 2026-11-17: testers reported heavy CPU). Every piece of scenery used to be its own
// mesh: a thousand or more draw calls a frame, twice over with shadows. The scenery never moves, so pieces that share a
// material, shadow settings and a 32 m patch of the map are merged into one mesh: a few dozen draw calls, and the patches
// still let the camera skip what is behind it. Glowing pieces are merged among themselves and stay on the bloom layer.
const MERGE_STATIC = store.get('mergeStatic', true),
  STATIC = new Map();
function staticAdd(m, v) {
  let c = v.c || (v.a && v.b ? { x: (v.a.x + v.b.x) / 2, z: (v.a.z + v.b.z) / 2 } : { x: 0, z: 0 });
  let patch = 32;
  if (world.id === 'edge') {
    // The sheets previously all shared (0,0), forcing the whole coast to
    // render together. Cull them separately from the small resort fittings.
    if (v.shape === 'cliffsheet') {
      const mid = (v.u0 + v.u1) / 2;
      c = v.ax === 'x' ? { x: mid, z: v.e } : { x: v.e, z: mid };
    } else if (!v.rock && !m.material.transparent) patch = 80;
  }
  const cell = patch + ':' + Math.floor(c.x / patch) + ',' + Math.floor(c.z / patch);
  const glow = !!v.glow,
    key = m.material.uuid + '|' + (m.castShadow ? 1 : 0) + (m.receiveShadow ? 1 : 0) + (glow ? 'g' : '') + '|' + cell + (v.tcJoint ? '|joint'+v.tcJoint.id : '');
  let g = STATIC.get(key);
  if (!g) STATIC.set(key, (g = { joint:v.tcJoint, mat: m.material, cast: m.castShadow, recv: m.receiveShadow, glow, geos: [] }));
  m.updateMatrix();
  const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
  g.geos.push(geo);
  m.geometry.dispose();
}
function staticFlush() {
  for (const g of STATIC.values()) {
    let n = 0;
    for (const x of g.geos) n += x.attributes.position.count;
    const pos = new Float32Array(n * 3),
      nor = new Float32Array(n * 3),
      uv = new Float32Array(n * 2),
      col = g.mat.vertexColors ? new Float32Array(n * 3).fill(1) : null;
    let o = 0;
    for (const x of g.geos) {
      const k = x.attributes.position.count;
      pos.set(x.attributes.position.array, o * 3);
      if (col && x.attributes.color) col.set(x.attributes.color.array, o * 3);
      if (x.attributes.normal) nor.set(x.attributes.normal.array, o * 3);
      if (x.attributes.uv) uv.set(x.attributes.uv.array, o * 2);
      o += k;
      x.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, g.mat);
    mesh.castShadow = g.cast;
    mesh.receiveShadow = g.recv;
    mesh.matrixAutoUpdate = false;
    if (g.glow) mesh.layers.enable(1);
    /* the neon still glows: bloom draws layer 1 */ (g.joint || objRoot).add(mesh);
  }
  PERF.staticPieces = [...STATIC.values()].reduce((a, g) => a + g.geos.length, 0);
  PERF.staticMeshes = STATIC.size;
  STATIC.clear();
}
// The map's objects (everything in world.objs), in their own group so the Map Editor can rebuild them after each change:
// unmerged while editing (each mesh knows its object: userData.oid, for picking), merged for flying.
// one drawn piece of an object as a mesh (the map, and the Map Editor's asset thumbnails); art: draw its graffiti too
function visMesh(v, art) {
  let m;
  if (v.shape === 'cliffsheet') {
    m = new THREE.Mesh(cliffSheetGeo(v), MAT[v.mat] || MAT.concrete);
  } else if (v.rock) {
    m = new THREE.Mesh(rockGeo(v), MAT[v.mat] || MAT.concrete);
    m.position.set(v.c.x, v.c.y, v.c.z);
    if (v.euler) m.rotation.set(v.euler[0], v.euler[1], v.euler[2], 'YXZ');
  } else if (v.shape === 'box') {
    m = new THREE.Mesh(
      v.skin || v.mat === 'backboard' || v.mat === 'mooseSign'
        ? new THREE.BoxGeometry(v.h.x * 2, v.h.y * 2, v.h.z * 2)
        : v.mat === 'tcJoist'
          ? trussGeo(v.h)
          : NYC_DENS[v.mat]
            ? boxGeo(v.h, NYC_DENS[v.mat], v.c, v.tex0)
            : boxGeo(v.h, v.mat === 'brick' ? 0.35 : v.mat === 'concrete' ? 0.3 : 1),
      MAT[v.mat] || MAT.concrete
    ); // a backboard's picture spans its face once
    m.position.set(v.c.x, v.c.y, v.c.z);
    m.rotation.set(v.euler[0], v.euler[1], v.euler[2], 'YXZ');
    if (v.graffiti && art) addGraffiti(v);
  } else if (v.shape === 'pipe') m = pipeMesh(v.a, v.b, v.r, MAT[v.mat] || MAT.galv, v.cone, v.topRatio);
  else if (v.shape === 'disc') {
    m = new THREE.Mesh(new THREE.CylinderGeometry(v.r, v.r, v.th * 2, 48), MAT[v.mat] || MAT.chrome);
    m.position.set(v.c.x, v.c.y, v.c.z);
  } else if (v.shape === 'sphere') {
    m = new THREE.Mesh(new THREE.IcosahedronGeometry(v.r, 1), MAT[v.mat]);
    m.position.set(v.c.x, v.c.y, v.c.z);
  } else if (v.shape === 'bark') {
    m = new THREE.Mesh(new THREE.CylinderGeometry(v.r, v.r, v.h, 24, 1, true, v.ang - v.span / 2, v.span), MAT[v.mat]);
    m.position.set(v.c.x, v.c.y, v.c.z);
  } // a decal on a round trunk: a patch of its curve, the picture once across it
  else if (v.shape === 'arcwall') {
    // a curved wall or desk: a ring sector r0..r1 from angle t0 to t1 (x = r cos t, z = -r sin t), y0..y1, turned by ry
    const sh = new THREE.Shape(),
      seg = Math.max(12, Math.ceil(((v.t1 - v.t0) * v.r1) / 0.05));
    sh.absarc(0, 0, v.r1, v.t0, v.t1, false);
    sh.absarc(0, 0, v.r0, v.t1, v.t0, true);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: v.y1 - v.y0, bevelEnabled: false, curveSegments: seg });
    g.rotateX(-Math.PI / 2);
    m = new THREE.Mesh(g, MAT[v.mat] || MAT.concrete);
    m.position.set(v.c.x, v.y0, v.c.z);
    m.rotation.y = v.ry || 0;
  } else if (v.shape === 'wedge') {
    // a building block's wedge (the Map Editor): a triangular prism w across x, rising from z -len/2 to hgt at +len/2, turned by ry
    const sh = new THREE.Shape();
    sh.moveTo(-v.len / 2, 0);
    sh.lineTo(v.len / 2, 0);
    sh.lineTo(v.len / 2, v.hgt);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: v.w, bevelEnabled: false });
    g.translate(0, 0, -v.w / 2);
    g.rotateY(-Math.PI / 2);
    m = new THREE.Mesh(g, MAT[v.mat] || MAT.concrete);
    m.position.set(v.c.x, v.c.y, v.c.z);
    m.rotation.y = v.ry || 0;
  } else if (v.shape === 'tube') {
    // an open tube lying along x or z, both faces drawn (TC Warehouse's sonotube)
    m = new THREE.Mesh(new THREE.CylinderGeometry(v.r, v.r, v.l, 40, 1, true), MAT[v.mat] || MAT.concrete);
    m.rotation.set(v.axis === 'x' ? 0 : Math.PI / 2, 0, v.axis === 'x' ? Math.PI / 2 : 0);
    m.position.set(v.c.x, v.c.y, v.c.z);
  } else if (v.shape === 'holeplate' || v.shape === 'torus') {
    let g; // a square panel with a round hole in its middle, and a smooth ring (Slackvegan's round voids)
    if (v.shape === 'torus') g = new THREE.TorusGeometry(v.r, v.tube, 10, 72);
    else {
      const sh = new THREE.Shape();
      sh.moveTo(-v.r, -v.r);
      sh.lineTo(v.r, -v.r);
      sh.lineTo(v.r, v.r);
      sh.lineTo(-v.r, v.r);
      sh.closePath();
      const hp = new THREE.Path();
      hp.absarc(0, 0, v.r, 0, Math.PI * 2, true);
      sh.holes.push(hp);
      g = new THREE.ExtrudeGeometry(sh, { depth: v.t, bevelEnabled: false, curveSegments: 72 });
      g.translate(0, 0, -v.t / 2);
    }
    if (v.axis === 'z') g.rotateY(Math.PI / 2);
    if (v.shape === 'holeplate') {
      const p = g.attributes.position,
        n = g.attributes.normal,
        uv = g.attributes.uv,
        d = NYC_DENS[v.mat] || 0.5; // world-space texture, like the wall round it
      for (let i = 0; i < p.count; i++) {
        const T0 = v.tex0 || { x: 0, z: 0 },
          X = p.getX(i) + v.c.x - T0.x,
          Y = p.getY(i) + v.c.y,
          Z = p.getZ(i) + v.c.z - T0.z,
          nx = Math.abs(n.getX(i)),
          ny = Math.abs(n.getY(i));
        uv.setXY(i, (nx > 0.5 ? Z : X) * d, (ny > 0.5 ? Z : Y) * d);
      }
    }
    m = new THREE.Mesh(g, MAT[v.mat] || MAT.concrete);
    m.position.set(v.c.x, v.c.y, v.c.z);
  } else if (v.shape === 'sign') {
    m = new THREE.Mesh(new THREE.PlaneGeometry(v.w, v.h), MAT[v.mat] || MAT.concrete);
    m.position.set(v.c.x, v.c.y, v.c.z);
    m.rotation.set(v.rx || 0, v.ry || 0, 0, 'YXZ');
  } // a flat picture (a neon sign, a flag): its texture once across it
  else if (v.shape === 'model') {
    // an imported model (src/meimport.js): its geometry from the layout, one colour
    const M = (world.models || {})[v.mid];
    const G = M && modelGeo(v.mid, M);
    if (G) {
      m = new THREE.Mesh(G, modelMat(M.col));
      m.position.set(v.c.x, v.c.y, v.c.z);
      m.rotation.y = v.ry || 0;
      m.scale.setScalar(v.s || 1);
    }
  }
  if (m && v.col) m.material = colMat(m.material, v.col); // a building block's colour (the Map Editor, 2026-12-13)
  return m || null;
}
// a material tinted to a colour, one per material and colour (so scenery batching still merges blocks of the same look). On a plain
// material the colour is the colour; on a textured one it tints the texture.
const COL_MATS = new Map();
function colMat(base, col) {
  const k = base.uuid + col;
  let m = COL_MATS.get(k);
  if (!m) {
    m = base.clone();
    if (m.color) m.color.set(col);
    COL_MATS.set(k, m);
  }
  return m;
}
const MODEL_GEO = new Map(),
  MODEL_MAT = new Map();
function b64bytes(s) {
  const b = atob(s),
    a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
}
function modelGeo(id, M) {
  const k = id + '|' + M.v.length + '|' + M.i.length;
  if (MODEL_GEO.has(k)) return MODEL_GEO.get(k);
  let g = null;
  try {
    const vb = b64bytes(M.v),
      ib = b64bytes(M.i),
      P = new Int16Array(vb.buffer, 0, Math.floor(vb.length / 6) * 3),
      I = new Uint16Array(ib.buffer, 0, Math.floor(ib.length / 6) * 3),
      n = P.length / 3,
      pos = new Float32Array(P.length);
    for (let i = 0; i < P.length; i++) pos[i] = P[i] / 100;
    const idx = new Uint32Array(I.length);
    for (let i = 0; i < I.length; i++) idx[i] = I[i] < n ? I[i] : 0;
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g = g.toNonIndexed(); // flat shading: hard edges read well on low-poly models
    g.computeVertexNormals();
  } catch {
    g = null;
  }
  MODEL_GEO.set(k, g);
  return g;
}
function modelMat(col) {
  if (!MODEL_MAT.has(col))
    MODEL_MAT.set(
      col,
      new THREE.MeshStandardMaterial({ color: new THREE.Color(col), roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide })
    );
  return MODEL_MAT.get(col);
}
// Decals (owner, 2026-11-27: "ensure that textures aren't sitting inside of the object model, and just on its surface"): paint, paving,
// petals, shop windows and signs lie a few millimetres on another face. The FPV camera's near plane is 4 mm, so the depth buffer cannot
// tell a few millimetres apart beyond ~20 m and they flickered. A piece marked `decal` (1, 2, 3: one layer on another) is drawn with a
// depth offset, which is measured in the depth buffer's own steps and so holds at any distance; it casts no shadow of its own.
const DECAL = new Map();
function decalMat(mat, lvl) {
  const n = Math.max(1, Math.min(4, +lvl || 1)),
    k = mat.uuid + '|' + n;
  let d = DECAL.get(k);
  if (!d) {
    d = mat.clone();
    d.polygonOffset = true;
    d.polygonOffsetFactor = -1 * n;
    d.polygonOffsetUnits = -4 * n;
    DECAL.set(k, d);
  }
  return d;
}
let objRoot = null;

// Moose Park surfaces, foliage and mountain panorama. Keep collision geometry in maps/moose.js.
const mooseArt = (() => {
  const T = THREE,
    V = T.Vector3,
    tau = 2 * Math.PI;
  const active = () => world.id === 'moose';
  function rng(seed) {
    let n = 1 + (Math.floor(Math.abs(seed) * 8821) % 2147483646);
    return () => (n = (n * 16807) % 2147483647) / 2147483647;
  }
  let low, atlas, floorMat, woodMat, land, trees;
  const solid = new T.MeshLambertMaterial({ vertexColors: true });
  function paper(w, h) {
    const C = document.createElement('canvas'),
      scale = low ? 0.5 : 1;
    C.width = w * scale;
    C.height = h * scale;
    const g = C.getContext('2d');
    g.scale(scale, scale);
    return [C, g];
  }
  function surface(C, vertexColors = false) {
    const map = new T.CanvasTexture(C);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 2;
    return new T.MeshLambertMaterial({ map, vertexColors });
  }
  function grain(C, amount, r) {
    const g = C.getContext('2d'),
      im = g.getImageData(0, 0, C.width, C.height),
      p = im.data;
    for (let j = 0; j < p.length; j += 4) {
      const n = (r() + r() - 1) * amount;
      p[j] += n;
      p[j + 1] += n;
      p[j + 2] += n;
    }
    g.putImageData(im, 0, 0);
  }
  function lawn() {
    const [C, g] = paper(2048, 1024),
      r = rng(28),
      X = x => ((x + 48) * 2048) / 96,
      Z = z => ((z + 25) * 1024) / 50;
    const rect = (x, z, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(X(x), Z(z), (w * 2048) / 96, (h * 1024) / 50);
    };
    function patch(x, z, d, col, alpha = 1) {
      const u = X(x),
        v = Z(z),
        w = d * 21,
        grad = g.createRadialGradient(u, v, 0, u, v, w);
      grad.addColorStop(0, col);
      grad.addColorStop(1, col + '00');
      g.fillStyle = grad;
      g.globalAlpha = alpha;
      g.fillRect(u - w, v - w, w * 2, w * 2);
      g.globalAlpha = 1;
    }
    rect(-48, -25, 96, 50, '#a5a060');
    for (let i = 0; i < 1250; i++)
      patch(r() * 96 - 48, r() * 50 - 25, 0.6 + r() * 5, ['#ccd38a', '#78783f', '#8e804a', '#cbb475', '#718157'][i % 5], 0.7);
    for (let i = 0; i < 230; i++) {
      let x = r() * 94 - 47;
      patch(x, (r() - 0.5) * 8 - 0.17 * x, 2 + r() * 4, '#885335', 0.84);
    }
    for (const t of trees) {
      const { x, z } = t.a;
      patch(x, z, 3.8 + t.r * 4, '#713f2e', 0.9);
      patch(x, z, 1 + t.r * 4, '#784332', 1);
    }
    for (const [x0, z0, len, k] of [
      [-44, 14.6, 80, 0.2],
      [-16, -5.9, 52, 0.12]
    ]) {
      for (let i = 0; i < len; i += 0.12)
        patch(x0 + i, z0 - i * k + 0.46 * Math.sin(i * 0.33) + r() * 0.23, 0.4 + r() * 0.55, '#8f5d43', 0.61);
    }
    patch(38.4, 17.4, 6, '#664637');
    rect(-43, -4.5, 16, 11, '#b38255');
    for (let j = 0; j < 4; j++) patch(-38.8 + j * 0.7, -1.2, 1, '#836044', 0.8);
    for (const t of trees) {
      const { x, z } = t.a;
      patch(x, z, t.r * 3 + 0.7, '#35261f', 0.8);
      patch(x, z, t.r * 1.8, '#2c241d');
    }
    for (let i = 0; i < 42000; i++) {
      const x = r() * 96 - 48,
        z = r() * 50 - 25,
        chip = x > -43 && x < -27 && z > -4.5 && z < 6.5;
      g.fillStyle = (chip ? ['#775336', '#e4b67d', '#dda366'] : ['#77402c', '#b9753c', '#daba79', '#68532a'])[i % 3] + 'a4';
      g.fillRect(X(x), Z(z), 1 + r() * 3, 0.65 + r() * 1.3);
    }
    for (let i = 0; i < 2900; i++) {
      const x = (i % 2 ? 39 : -42) + (r() + r() - 1) * 12,
        z = (i % 2 ? 16 : -18) + (r() + r() - 1) * 12;
      g.fillStyle = ['#cf923d', '#ccaa60', '#855332', '#ebce81'][i % 4];
      g.fillRect(X(x), Z(z), r() * 3 + 1, r() * 2 + 1);
    }
    grain(C, 25, r);
    return C;
  }
  const tiles = {};
  function details() {
    const [C, g] = paper(1024, 1024),
      r = rng(119);
    function box(x, y, w, h, col) {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    }
    function tile(k, x, y, w, h, col, f) {
      tiles[k] = [x + 3, y + 3, w - 6, h - 6];
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      box(0, 0, w, h, col);
      f(w, h);
      g.restore();
    }
    tile('cedar', 0, 0, 384, 1024, '#907467', (w, h) => {
      for (let i = 0; i < 1300; i++) {
        let x = r() * w,
          y = r() * h - 230;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x - 13, y + 90, x + 9, y + 113, x + r() * 14 - 7, y + r() * 222 + 100);
        g.strokeStyle = ['#42363886', '#deb99869', '#64413985', '#4b464193', '#b7a4899f'][i % 5];
        g.lineWidth = 0.5 + r() * 5;
        g.stroke();
      }
    });
    tile('birch', 384, 0, 128, 512, '#e9dfc9', (w, h) => {
      for (let i = 0; i < 230; i++) box(r() * w, r() * h, r() * 33 + 3, r() * 3 + 0.4, i % 3 ? '#84786e69' : '#4f4845');
    });
    tile('siding', 512, 0, 512, 256, '#fff8e4', (w, h) => {
      for (let i = 0; i < h; i += 16) {
        box(0, i, w, 2, '#787a7b');
        box(0, i + 2, w, 2, '#ffffff');
      }
      box(0, 0, w, 16, '#49404a5f');
      box(0, 242, w, 14, '#867f72');
    });
    tile('roof', 512, 256, 512, 256, '#4b4e52', (w, h) => {
      for (let j = 0; j < 16; j++)
        for (let i = 0; i < 17; i++) box(i * 32 - (j % 2) * 16, j * 16, 31, 14, ['#51555d', '#606369', '#52575b'][Math.floor(r() * 3)]);
    });
    tile('window', 512, 512, 256, 224, '#e8dcca', () => {
      const grad = g.createLinearGradient(0, 0, 0, 200);
      grad.addColorStop(0, '#202d37');
      grad.addColorStop(0.68, '#87a4ae');
      grad.addColorStop(1, '#354645');
      box(10, 10, 236, 204, grad);
      for (let i = 0; i < 16; i++) box(10 + 15 * i, 45 + r() * 66, 14, 111, '#374d543b');
      box(0, 59, 256, 6, '#e2ded3');
      box(124, 0, 8, 224, '#e4dfce');
    });
    tile('door', 768, 512, 128, 224, '#ece0c4', () => {
      box(7, 7, 114, 217, '#48494c');
      box(18, 18, 92, 76, '#92adc0');
      box(17, 110, 94, 94, '#5c605b');
      box(92, 115, 11, 9, '#fac577');
    });
    tile('plain', 896, 512, 128, 96, '#fffdf6', () => {});
    tile('tread', 896, 608, 128, 128, '#282b31', () => {
      for (let j = -1; j < 3; j++) {
        for (const side of [-1, 1]) {
          g.beginPath();
          g.moveTo(64 + side * 3, j * 64 + 34);
          g.lineTo(64 + side * 64, j * 64 + 5);
          g.strokeStyle = '#555761';
          g.lineWidth = 26;
          g.stroke();
          g.strokeStyle = '#3e4148';
          g.lineWidth = 18;
          g.stroke();
        }
      }
    });
    tile('timber', 384, 512, 128, 512, '#ad8665', (w, h) => {
      for (let i = 0; i < 240; i++) box(r() * 128, r() * 512, 1, 50 + r() * 256, '#64453a4a');
    });
    tile('fence', 512, 736, 512, 160, '#b99170', () => {
      for (let i = 0; i < 512; i += 16) {
        box(i, 0, 2, 160, '#564938');
        box(i + 2, 0, 2, 160, '#d0b094');
        box(i, 12, 16, 3, '#3c312d33');
      }
    });
    tile('truck', 512, 896, 512, 128, '#ffffff', () => {
      box(0, 91, 512, 12, '#323a3e');
      box(256, 0, 3, 128, '#3d4149');
      box(274, 21, 38, 7, '#202c37');
      box(0, 0, 512, 7, '#b2bac0');
    });
    grain(C, 22, r);
    return C;
  }
  function setLow(v) {
    low = v;
    if (!atlas) return;
    for (const [mat, fn] of [
      [atlas, details],
      [floorMat, lawn]
    ]) {
      const t = mat.map;
      if (t.image.width === (mat === atlas ? 1024 : 2048) * (low ? 0.5 : 1)) continue;
      t.dispose();
      t.image = fn();
      t.needsUpdate = true;
    }
  }
  function start() {
    if (!active()) return;
    trees = world.objs
      .filter(o => /^(Cedar|Hemlock|Birch|Split Birch|Maple)$/.test(o.name) && o.vis.length)
      .map(o => o.vis[0])
      .filter(t => t.a);
    if (!atlas) {
      low = store.get('clappyLowSheet', store.get('renderScale', 1) === 0.7);
      bough = cutout(false);
      leaf = cutout(true);
      atlas = surface(details(), true);
      floorMat = surface(lawn());
      const [D, ctx] = paper(256, 256),
        rand = rng(222);
      ctx.fillStyle = '#888888';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 3300; i++) {
        const x = rand() * 256,
          y = rand() * 256;
        ctx.strokeStyle = ['#3b281b', '#c8b69b', '#704828', '#f4e1b7'][i % 4];
        ctx.lineWidth = 0.5 + rand();
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + rand() * 9 - 4, y + rand() * 9 - 4);
        ctx.stroke();
      }
      const fine = new T.CanvasTexture(D);
      fine.wrapS = fine.wrapT = T.RepeatWrapping;
      floorMat.onBeforeCompile = shader => {
        shader.uniforms.mooseDuff = { value: fine };
        shader.fragmentShader =
          'uniform sampler2D mooseDuff;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            '#include <map_fragment>\n diffuseColor.rgb *= .62 + .72*texture2D(mooseDuff,vMapUv*vec2(48.,25.)).rgb;'
          );
      };
    }
  }
  function ground() {
    const m = new T.Mesh(new T.PlaneGeometry(96, 50), floorMat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.005;
    m.receiveShadow = true;
    m.renderOrder = -9;
    floorMat.depthTest = false;
    floorMat.depthWrite = false;
    playRoot.add(m);
  }
  function paint(m, key, col = 0xffffff, fade = 0) {
    const g = m.geometry,
      { uv, position: p } = g.attributes,
      colors = [],
      c = new T.Color(col);
    const [x, y, w, h] = tiles[key];
    for (let i = 0; i < uv.count; i++) {
      let u = uv.getX(i),
        v = uv.getY(i);
      const f = 1 - fade * (1 - v);
      colors.push(c.r * f, c.g * f, c.b * f);
      uv.setXY(i, (x + w * u) / 1024, 1 - (y + h * (1 - v)) / 1024);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    m.material = atlas;
    return m;
  }
  function poly() {
    const pts = [],
      rgb = [];
    return {
      tri(a, b, c, col, l = 1, k = 1, j = 1) {
        const color = new T.Color(col);
        pts.push(...a, ...b, ...c);
        for (let f of [l, k, j]) rgb.push(color.r * f, color.g * f, color.b * f);
      },
      mesh(mat = solid) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
        g.computeVertexNormals();
        return new T.Mesh(g, mat);
      }
    };
  }
  function stick(a, b, r, u, n = 5) {
    const m = new T.Mesh(new T.CylinderGeometry(u, r, a.distanceTo(b) + 0.002, n, 1, true), atlas);
    m.position.lerpVectors(a, b, 0.5);
    m.quaternion.setFromUnitVectors(new V(0, 1, 0), b.clone().sub(a).normalize());
    return m;
  }

  let bough, leaf;
  function cutout(broad) {
    const [C, g] = paper(256, 256),
      r = rng(broad ? 99 : 317);
    function line(x, y, a, b, w, col) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(a, b);
      g.strokeStyle = col;
      g.lineWidth = w;
      g.stroke();
    }
    if (!broad) {
      for (let i = 0; i < 11; i++) {
        let d = (i - 5) / 5,
          x = 128 + 97 * d,
          y = 234 - 94 * Math.abs(d) - r() * 27;
        line(128, 0, x, y, 3, '#a99a7f');
        for (let j = 0; j < 40; j++) {
          const t = j / 40,
            px = 128 + (x - 128) * t,
            py = t * y,
            w = (1 - t) * 16 + 6;
          for (let k of [-1, 1]) {
            const X = px + k * w * (0.4 + r()),
              Y = py + 10 + r() * 17;
            line(px, py, X, Y, 3 + (i % 2), ['#b8c9a4', '#dce6bf', '#f1f6cd'][j % 3]);
            line(X, Y, X + k * 2, Y + 6, 1.4, '#dee9be');
          }
        }
      }
    } else {
      for (let i = 0; i < 13; i++) {
        let a = i * 2.4,
          x = 128 + Math.cos(a) * r() * 106,
          y = 128 + Math.sin(a) * r() * 108;
        line(128, 128, x, y, 2, '#6c5247');
        for (let j = 0; j < 38; j++) {
          const px = x + (r() + r() - 1) * 35,
            py = y + (r() + r() - 1) * 36;
          g.fillStyle = ['#eff09a', '#e3aa42', '#ae692b', '#dfbd55'][j % 4];
          g.beginPath();
          g.ellipse(px, py, r() * 6 + 3, r() * 4 + 2, r() * 6, 0, tau);
          g.fill();
        }
      }
    }
    const map = new T.CanvasTexture(C);
    map.colorSpace = T.SRGBColorSpace;
    return new T.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.41, side: T.DoubleSide });
  }
  function sprays(x, z, B, H, R, rand, pine) {
    const pts = [],
      uv = [],
      cols = [];
    const layers = 5,
      wings = 8;
    for (let j = 0; j < layers; j++)
      for (let k = 0; k < wings; k++) {
        const a = (tau * k) / wings + j * 2.4 + rand() * 0.37,
          c = Math.cos(a),
          s = Math.sin(a),
          t = (j + (j === 0 ? rand() * 0.12 : rand() * 0.52)) / layers;
        const h = B + (H - B) * t,
          d = R * (1 - t * 0.66) * (0.8 + rand() * 0.24),
          w = d * (0.44 + rand() * 0.22);
        const root = d * 0.14,
          u = Math.min(H, h + (H - B) * 0.175),
          l = h + 0.12;
        const f = 0.69 + rand() * 0.49,
          col = new T.Color(pine ? 0x436554 : 0x557e62).multiplyScalar(f);
        for (const [e, b] of [
          [-1, 0],
          [1, 0],
          [1, 1],
          [-1, 0],
          [1, 1],
          [-1, 1]
        ]) {
          const D = b ? d : root;
          pts.push(c * D - s * w * e, b ? l + e * 0.11 : u, s * D + c * w * e);
          uv.push((e + 1) * 0.5, 1 - b);
          const v = b ? 1.23 : 0.65;
          cols.push(col.r * v, col.g * v, col.b * v);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, bough);
    m.position.set(x, 0, z);
    return m;
  }
  function broadleaf(m, v) {
    const r = rng(v.c.x * 31 + v.c.z * 3),
      g = new T.IcosahedronGeometry(v.r * 0.99, 0),
      p = g.attributes.position,
      cols = [];
    // Map leaf fans over irregular clusters at the existing branch tips.
    for (let i = 0; i < p.count; i++) {
      const k = i % 3;
      g.attributes.uv.setXY(i, [0, 1, 0.5][k], [0, 0, 1][k]);
      const f = 0.8 + r() * 0.37;
      cols.push(f, f * 0.96, f * 0.88);
    }
    g.scale(1, 0.86, 1);
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    m.geometry.dispose();
    m.geometry = g;
    m.material = leaf;
    m.rotation.y = r() * 6;
  }

  function forest(o) {
    const t = o.vis[0],
      { x, z } = t.a,
      r = t.r,
      H = o.round.over,
      B = o.round.under,
      R = o.round.r;
    const rand = rng(x * 31 + z * 11),
      pine = o.name === 'Hemlock',
      special = x === -30.5 && z === -3.2;
    const P = (angle, d, h) => [Math.cos(angle) * d, h, Math.sin(angle) * d];
    const root = new T.CylinderGeometry(r * 0.62, r, H * 0.67, special ? 24 : 10, 5, true),
      p = root.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f = Math.round((0.5 + p.getY(i) / (H * 0.67)) * 5) / 5,
        a = Math.atan2(p.getX(i), p.getZ(i));
      const flare = 0.52 + 0.22 * Math.sin(a * 5) + 0.14 * Math.cos(a * 3);
      let radius = f === 0 ? 1 + flare : 1 - 0.32 * f * f + 0.08 * Math.sin(5 * a);
      if (f > 0 && f < 0.3) radius = 1;
      if (special && f > 0.3) radius = 1 - 0.32 * f * f;
      root.attributes.uv.setY(i, [0, 0.22, 0.53, 0.74, 0.89, 1][Math.round(f * 5)]);
      const d = r * radius;
      p.setXYZ(i, Math.sin(a) * d, f === 0 ? 0 : f < 0.3 ? r * 1.85 : f * H * 0.67, Math.cos(a) * d);
    }
    root.computeVertexNormals();
    const trunk = paint(new T.Mesh(root, atlas), 'cedar', pine ? 0xb8b8ae : 0xdacdc3, 0.36);
    trunk.position.set(x, 0, z);
    const out = [trunk],
      G = poly(),
      sway = rand() * tau;
    const tones = pine ? [0x1e493e, 0x36594b, 0x507261] : [0x2e5147, 0x46675b, 0x67826b];
    const N = 5,
      L = pine ? 5 : 6,
      variation = 0.88 + rand() * 0.24;
    // Folded boughs meet at a dark spine. Each tip stays within the source crown.
    for (let j = 0; j < L; j++) {
      const t = j / L,
        y = B + (H - B) * t,
        Rj = R * 0.69 * (1 - t * 0.8) * (pine ? 0.9 : 1),
        height = (H - B) / L;
      const angle = sway + j * 2.4,
        top = [0, Math.min(H, y + height * 2.4), 0],
        base = [0, y + height * 0.05, 0];
      const ring = [];
      for (let k = 0; k < N; k++) {
        const a = angle + (tau * k) / N;
        ring.push(P(a, Rj * (0.76 + rand() * 0.25), y + height * (0.05 + rand() * 0.28)));
        ring.push(P(a + tau / (2 * N), Rj * (0.4 + 0.25 * rand()), y + height * (0.43 + 0.38 * rand())));
      }
      for (let k = 0; k < ring.length; k++) {
        const a = ring[k],
          b = ring[(k + 1) % ring.length],
          c = tones[j < 2 ? 0 : j < 5 ? 1 : 2];
        const light = (0.78 + rand() * 0.48) * variation;
        G.tri(top, b, a, c, 0.68, light, light * 0.94);
        G.tri(base, a, b, c, 0.33, 0.85, 0.92);
      }
    }
    const crown = G.mesh();
    crown.position.set(x, 0, z);
    out.push(crown);
    const spray = sprays(x, z, B, H, R, rand, pine);
    out.push(spray);
    return out.map(m => ({ rev: m, c: m.position, mat: 'pine', noShadow: m === spray }));
  }
  function visuals(o) {
    if (!active() || !o.vis.length) return o.vis;
    if ((o.name === 'Cedar' || o.name === 'Hemlock') && o.round) return forest(o);
    // The two tilted wall boxes are collision fill. Their ends overlap the siding.
    if (o.name === 'House') return o.vis.filter(v => v.mat !== o.vis[0].mat || !v.euler?.[0]);
    if (o.name === 'Power Lines') {
      const out = [],
        xs = [-62, -40, -12, 16, 44, 62];
      for (let z of [-27.7, -26.8, -25.9])
        for (let j = 1; j < xs.length; j++) {
          const pt = f => new V(xs[j - 1] + (xs[j] - xs[j - 1]) * f, 8.59 - 0.64 * f * (1 - f), z);
          for (let k = 0; k < 4; k++) {
            let m = paint(stick(pt(k / 4), pt((k + 1) / 4), 0.015, 0.015, 3), 'plain', 0x242932);
            out.push({ rev: m, c: m.position, mat: 'line', noShadow: true });
          }
        }
      return out;
    }
    return o.vis;
  }
  // One continuous siding projection across both end walls and the long sides.
  function houseWalls(o, wall) {
    const roof = o.vis.find(v => v.mat === 'roofDark' && v.euler?.[0]);
    const { x: w, y: h, z: d } = wall.h;
    if (!roof) return new T.BoxGeometry(2 * w, 2 * h, 2 * d);
    const peak = h + d * Math.tan(Math.abs(roof.euler[0])) + 0.03;
    const points = [], uv = [], faces = [];
    for (const side of [-1, 1]) {
      for (const end of [false, true]) {
        const k = points.length / 3;
        const vertex = (u, y) => {
          if (end) points.push(side * w, y, -side * u * d);
          else points.push(side * u * w, y, side * d);
          uv.push((u + 1) / 2, (y + h) / (peak + h));
        };
        vertex(-1, -h);
        vertex(1, -h);
        vertex(1, h);
        vertex(-1, h);
        faces.push(k, k + 1, k + 2, k, k + 2, k + 3);
        if (end) {
          vertex(0, peak);
          faces.push(k + 3, k + 2, k + 4);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(faces);
    g.computeVertexNormals();
    return g;
  }
  function dress(o, v, m) {
    if (!active() || !m || v.rev) return;
    const n = o.name,
      mat = v.mat;
    if (mat === 'heartCarving' || n === 'Carved Moose' || n === 'Park Sign') return;
    if (v.shape === 'sphere' && /Birch|Maple/.test(n)) {
      broadleaf(m, v);
      return;
    }
    if (v.shape === 'sphere' && /Shrub|Bracken/.test(n)) {
      const rand = rng(v.c.x * 36 + v.c.z),
        shrub = /Bracken|Shrub/.test(n);
      const cp = poly(),
        col = shrub ? (n === 'Bracken' ? 0xb06432 : 0x787740) : rand() > 0.5 ? 0xbc8836 : 0xcba653;
      const w = v.r * (shrub ? 1 : 0.8);
      for (let i = 0; i < (shrub ? 11 : 8); i++) {
        const a = i * 2.4,
          k = w * (0.58 + rand() * 0.6),
          h = w * rand(),
          cx = k * Math.cos(a),
          cz = k * Math.sin(a),
          s = w * 0.29;
        let u = [0, -0.56 * w, 0],
          l = [cx * 0.68 - s * Math.sin(a), h * 0.5, cz * 0.68 + s * Math.cos(a)],
          q = [cx, h, cz],
          r = [cx * 0.68 + s * Math.sin(a), h * 0.5, cz * 0.68 - s * Math.cos(a)];
        cp.tri(u, l, q, col, 0.46, 0.88, 1.38);
        cp.tri(u, q, r, col, 0.53, 1.3, 0.97);
        cp.tri(u, q, l, col, 0.5, 1, 0.97);
        cp.tri(u, r, q, col, 0.4, 0.8, 1);
      }
      m.geometry.dispose();
      m.geometry = cp.mesh().geometry;
      m.material = solid;
      return;
    }
    if (v.shape === 'pipe' && /birchBark|cedarBark|polewood|fenceWood|mossLog/.test(mat)) {
      const a = new V().copy(v.a),
        b = new V().copy(v.b),
        birch = mat === 'birchBark';
      const stem = stick(a, b, v.r, v.r * (birch ? 0.77 : 0.97), v.r < 0.065 ? 4 : 8);
      m.geometry.dispose();
      m.geometry = stem.geometry;
      m.quaternion.copy(stem.quaternion);
      m.position.copy(stem.position);
      paint(m, birch ? 'birch' : 'cedar', birch ? 0xffffff : 0xddc8b8, 0.21);
      return;
    }
    if (v.shape !== 'box') return;
    m.geometry.dispose();
    m.geometry = n === 'House' && v === o.vis[0] ? houseWalls(o, v) : new T.BoxGeometry(v.h.x * 2, v.h.y * 2, v.h.z * 2);
    if (n === 'House') {
      const c = o.vis[0].c,
        id = Math.abs(Math.floor(c.x * 15 + c.z * 9)),
        hues = [0x99b4b3, 0xb2654b, 0xe9c38d, 0xd7dad2, 0x738695, 0x939e83, 0xac7660];
      if (mat === 'glass') paint(m, 'window', id % 2 ? 0xffebce : 0xffffff);
      else if (mat === 'oldWood') paint(m, v.h.y > 0.5 ? 'door' : 'timber', 0xe7dcc9);
      else if (mat === 'roofDark') paint(m, 'roof', [0xbac3d4, 0x877368, 0xa1ae9d][id % 3]);
      else if (mat === 'brick') paint(m, 'plain', 0x824c3b);
      else paint(m, 'siding', hues[id % hues.length], 0.2);
      return;
    }
    if (n === 'Pickup') {
      paint(
        m,
        mat === 'glass' ? 'window' : v.h.y > 0.4 ? 'truck' : 'plain',
        { truckBlue: 0x476780, truckGrey: 0x938d82, truckRed: 0xb74831 }[mat] || 0xffffff
      );
      return;
    }
    if (mat === 'fenceWood') {
      paint(m, 'fence', 0xcdb59d, 0.28);
      return;
    }
    if (n === 'Tire') {
      paint(m, 'plain', 0x323439, 0.12);
      const { uv, normal: N, color: C } = m.geometry.attributes;
      for (let i = 0; i < N.count; i++)
        if (N.getZ(i) > 0.5) {
          const [a, b, w, h] = tiles.tread;
          uv.setXY(i, (a + (i % 2) * w) / 1024, 1 - (b + (Math.floor(i / 2) % 2) * h) / 1024);
          C.setXYZ(i, 1, 1, 1);
        }
      return;
    }
    const colors = {
      oldWood: 0xd7beab,
      playRed: 0xbc4030,
      playYellow: 0xebb948,
      slideBlue: 0x327bb4,
      galv: 0xa7acad,
      fadedBlue: 0x689eb4,
      polewood: 0xc1aa88
    };
    if (colors[mat]) paint(m, mat === 'oldWood' || mat === 'polewood' ? 'timber' : 'plain', colors[mat], 0.15);
  }

  function finish() {
    if (!active()) return;
    function add(m) {
      m.castShadow = m.receiveShadow = true;
      staticAdd(m, { c: m.position });
    }
    for (const o of world.objs) {
      if (o.name === 'Power Pole' && o.vis[0]?.a) {
        for (const h of [-0.9, 0, 0.9]) {
          const { x, z } = o.vis[0].a;
          add(paint(stick(new V(x, 8.43, z + h), new V(x, 8.595, z + h), 0.064, 0.041, 5), 'plain', 0x899995));
        }
      }
      if (o.name === 'Pickup' && o.vis.length) {
        const v = o.vis[0],
          a = v.euler[1],
          s = Math.sin(a),
          c = Math.cos(a);
        for (const sign of [-1, 1])
          for (const side of [-1, 1]) {
            const b = sign > 0 ? 1.022 : -3.82,
              z = side * 0.62;
            const m = paint(new T.Mesh(new T.BoxGeometry(0.045, 0.19, 0.37), atlas), 'plain', sign > 0 ? 0xffedb7 : 0xa83729);
            m.rotation.y = a;
            m.position.set(v.c.x + b * c + z * s, 1.09, v.c.z - b * s + z * c);
            add(m);
          }
      }
      if (o.name !== 'House' || !o.vis.length) continue;
      const v = o.vis[0],
        { x, z } = v.c,
        ry = v.euler[1],
        c = Math.cos(ry),
        s = Math.sin(ry),
        W = v.h.x,
        D = v.h.z;
      const rand = rng(311 * x + z);
      function box(a, y, b, w, h, d, col, key = 'plain') {
        const m = paint(new T.Mesh(new T.BoxGeometry(w, h, d), atlas), key, col);
        m.rotation.y = ry;
        m.position.set(x + a * c + b * s, y, z - a * s + b * c);
        add(m);
      }
      const trim = rand() > 0.55 ? 0xffeed2 : 0xe4e9dc;
      for (const side of [-1, 1]) {
        box(0, 2.78, side * (D + 0.48), W * 2 + 0.74, 0.16, 0.095, trim);
        for (const sign of [-1, 1]) {
          box(sign * (W - 0.058), 1.4, side * (D + 0.025), 0.156, 2.8, 0.07, trim);
          box((sign * W) / 2, 1.01, side * (D + 0.062), 1.31, 0.084, 0.13, trim);
        }
      }
      const dx = -W + 1.2;
      const tone = [0x733932, 0x2c514b, 0x354355][Math.floor(rand() * 3)];
      if (rand() > 0.45) for (let side of [-1, 1]) box(W * 0.5 + side * 0.76, 1.6, -D - 0.047, 0.24, 1.16, 0.065, tone);
      box(0, 2.77, -D - 0.52, W * 2 + 0.82, 0.095, 0.1, 0x5e6163);
      box(W - 0.22, 1.42, -D - 0.089, 0.079, 2.79, 0.096, 0x717579);
      box(dx, 2.38, -D - 0.48, 2.1, 0.13, 1.05, 0x41484c);
      for (const sign of [-1, 1]) box(dx + sign * 0.876, 1.32, -D - 0.9, 0.087, 2.06, 0.087, trim);
      box(dx + 0.64, 1.95, -D - 0.06, 0.19, 0.26, 0.12, 0xffce81);
      box(dx, 0.019, -D - 2.79, 1.27, 0.035, 2.1, 0xafa59b);
      for (const end of [-1, 1]) {
        box(end * (W + 0.02), 1.56, 0, 0.05, 1.12, 1.6, 0xe0e3da, 'window');
      }
    }
  }
  function landscape() {
    const g = poly(),
      r = rng(111),
      P = (a, d, y) => [Math.cos(a) * d, y, Math.sin(a) * d];
    for (let j = 0; j < 3; j++) {
      const R = [242, 169, 116][j],
        N = 144;
      const h = a =>
        [68, 34, 14][j] +
        (Math.sin(5 * a + j) + 0.45 * Math.cos(13 * a) + 0.4 * Math.sin(9 * a + 2 * j)) * [16, 8, 4][j] +
        4 * Math.cos(a * 21);
      for (let i = 0; i < N; i++) {
        const a = (tau * i) / N,
          b = (tau * (i + 1)) / N,
          H = h(a),
          J = h(b),
          top = P(a, R, H),
          next = P(b, R, J),
          foot = P(a, R - 23, -5),
          end = P(b, R - 23, -5);
        const col = [0x8b9eb1, 0x678387, 0x425e56][j];
        // Rock and snow meet along a shared contour, with no underlying face.
        const cut = (angle, y, peak) => {
          const depth = j ? 0 : Math.max(0, y - 68 + 2 * Math.sin(angle * 31) + 1.4 * Math.cos(angle * 19)) * 0.54;
          return depth ? P(angle, R - (23 * depth) / (y + 5), y - depth) : peak;
        };
        const A = cut(a, H, top),
          B = cut(b, J, next);
        const shade = t => 0.93 + 0.065 * Math.sin(15 * t) + 0.04 * Math.cos(31 * t);
        g.tri(foot, end, A, col, 0.55, 0.55, shade(a));
        g.tri(end, B, A, col, 0.55, shade(b), shade(a));
        if (A !== top) g.tri(A, B, top, 0xe2e7ec, 0.86, 0.86, 1);
        if (B !== next) g.tri(B, next, top, 0xe2e7ec, 0.86, 1, 1);
      }
    }
    // Dimensional forest fringe. Shared mesh, no transparent or coplanar layers.
    function pine(x, z, H, w) {
      const base = H * (0.14 + 0.24 * r()),
        phase = r() * tau,
        lean = (r() - 0.5) * 1.3;
      const col = [0x34574a, 0x45644f, 0x2b4b40, 0x38554b][Math.floor(r() * 4)];
      const point = (a, d, y) => [x + (lean * y) / H + d * Math.cos(a), y, z + d * Math.sin(a)];
      for (let k = 0; k < 4; k++) {
        const a = phase + (k * tau) / 4,
          b = a + tau / 4;
        const A = point(a, 0.24, -2),
          B = point(b, 0.24, -2),
          C = point(a, 0.13, base + 2),
          D = point(b, 0.13, base + 2);
        g.tri(A, B, C, 0x543f31, 0.42, 0.55, 0.85);
        g.tri(B, D, C, 0x543f31, 0.55, 0.82, 0.85);
      }
      for (let j = 0; j < 3; j++) {
        const y = base + j * (H - base) * 0.26,
          u = w * (1 - j * 0.25),
          top = point(0, 0, y + (H - base) * 0.48);
        const ring = Array.from({ length: 8 }, (_, i) =>
          point(phase + j + (i * tau) / 8, u * (i % 2 ? 0.64 : 1) * (0.86 + 0.24 * r()), y + (i % 2 ? 0.72 : -0.38) + r() * 0.5)
        );
        for (let i = 0; i < 8; i++) {
          const f = 0.5 + 0.25 * r() + 0.12 * j;
          g.tri(ring[i], ring[(i + 1) % 8], top, col, f * 0.75, f, f + 0.49);
        }
      }
    }
    for (let row = 0; row < 2; row++) {
      for (let x = -58; x < 60; x += 4.6 + 3 * r()) pine(x, 34 + row * 9 + 4 * r(), 10 + 12 * r() + row * 2, 2.3 + r() * 1.8);
      for (let z = -32; z < 30; z += 5 + 3 * r()) pine(69 + row * 9 + 4 * r(), z, 10 + 12 * r() + row * 2, 2.4 + r() * 1.6);
    }
    // One continuous folded treeline with a shared edge between neighbours.
    let first, prev;
    for (let i = 0; i <= 900; i++) {
      const a = (tau * i) / 900,
        d = 1 / Math.max(Math.abs(Math.cos(a)) / 98, Math.abs(Math.sin(a)) / 79) + r() * 2;
      const H = 11 + 3 * Math.cos(17 * a) + 2 * Math.sin(41 * a) + r() * 3 + (i % 2 ? 4 + r() * 6 : 0);
      const curr = i === 900 ? first : [P(a, d, -4), P(a, d, H), 0.76 + r() * 0.3];
      if (prev) {
        g.tri(prev[0], curr[0], prev[1], 0x506c60, 0.42, 0.42, prev[2]);
        g.tri(curr[0], curr[1], prev[1], 0x506c60, 0.42, curr[2], prev[2]);
      } else first = curr;
      prev = curr;
    }

    const mountain = g.mesh(new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }));
    playRoot.add(mountain);
    scene.fog = new T.FogExp2(0xc4ccca, 0.009);
    for (const m of playRoot.children) {
      if (m.isHemisphereLight) {
        m.color.setHex(0xd0e0f5);
        m.groundColor.setHex(0xe0cdb8);
        m.intensity = 1.65;
      }
      if (m.isDirectionalLight) {
        m.color.setHex(0xffdfaa);
        m.intensity = 2.05;
      }
    }
  }
  return { active, start, ground, setLow, visuals, dress, finish, landscape };
})();


// Clappy Park. One static surface sheet shared by all districts.
function clappySetLow(low) {
  mooseArt.setLow(low);
  winter.quality(low);
  store.set('clappyLowSheet', low);
  if (!cpSheet) return;
  const map = cpSheet.mat.map;
  if (map.image.width === (low ? 1024 : 2048)) return;
  // Keep the shared map object for decals and release the previous GPU allocation.
  const next = clappySurface(low);
  map.dispose();
  map.image = next.C;
  map.needsUpdate = true;
}
function clappySurface(low) {
  const C = document.createElement('canvas');
  C.width = C.height = low ? 1024 : 2048;
  const g = C.getContext('2d'),
    regions = {};
  if (low) g.scale(0.5, 0.5);
  let seed = 8903;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rect = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const circle = (x, y, r, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const ink = '#183049',
    warm = '#ffebbc',
    red = '#f86348',
    blue = '#299fb5',
    lime = '#e4ef70',
    gold = '#ffb434';
  function tile(name, x, y, w, h, base, fn) {
    regions[name] = [x + 2, y + 2, w - 4, h - 4];
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    rect(0, 0, w, h, base);
    fn(w, h);
    g.restore();
  }
  function grit(w, h, n) {
    for (let i = 0; i < n; i++) rect(rng() * w, rng() * h, rng() * 2 + 1, 1, rng() > 0.45 ? '#fff6ce19' : '#26132c19');
  }
  function label(s, x, y, size, col, max) {
    g.fillStyle = col;
    g.font = 'italic 1000 ' + size + 'px Arial Black, Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s, x, y, max);
  }
  tile('brick', 0, 0, 1024, 512, '#ba8970', (w, h) => {
    for (let y = 0; y < h; y += 8)
      for (let x = y % 16 ? -10.5 : 0; x < w; x += 21) {
        rect(x, y, 20.5, 7.35, ['#bf6351', '#b85443', '#cc7050', '#bf5842', '#bf6349', '#a74f41'][Math.floor(rng() * 6)]);
      }
    grit(w, h, 27000);
  });
  tile('stucco', 1024, 0, 1024, 512, '#ffe7ca', (w, h) => {
    for (let i = 0; i < 16; i++) rect(i * 64, 0, 63, h, i % 3 ? '#fff6e322' : '#80524b0a');
    for (let y = 0; y < h; y += 128) rect(0, y, w, 1, '#79524940');
    grit(w, h, 30000);
  });
  tile('pave', 0, 512, 1024, 1024, '#95877d', (w, h) => {
    for (let y = 0; y < h; y += 32)
      for (let x = 0; x < w; x += 32) {
        rect(x, y, 31, 31, ['#e9d3b8', '#dac3ad', '#e0c8b1', '#e6cbb0', '#ebd2bb'][Math.floor(rng() * 5)]);
        rect(x, y, 31, 1, '#fff9e259');
      }
    // Inlaid compass around fountain, kept out of the playground pads.
    for (let r of [104, 116, 207, 212]) {
      g.beginPath();
      g.arc(512, 512, r, 0, Math.PI * 2);
      g.strokeStyle = r === 207 ? '#ba6956' : '#567d82';
      g.lineWidth = r === 104 ? 6 : 3;
      g.stroke();
    }
    for (let i = 0; i < 32; i++) {
      g.save();
      g.translate(512, 512);
      g.rotate((i * Math.PI) / 16);
      rect(-2, 189, 4, i % 4 === 0 ? 14 : 6, '#486474');
      g.restore();
    }
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(512, 512);
      g.rotate((i * Math.PI) / 2);
      rect(-480, 474, 960, 5, '#476572');
      rect(-470, 466, 940, 3, '#c15b41');
      for (let j = -4; j <= 4; j++) rect(j * 28 - 7, 450, 14, 9, '#456675');
      g.restore();
    }
    for (const x of [64, 960])
      for (const y of [64, 960]) {
        const f = g.createRadialGradient(x, y, 0, x, y, 75);
        f.addColorStop(0, '#3c253dbb');
        f.addColorStop(1, '#39233700');
        rect(x - 75, y - 75, 150, 150, f);
      }
    grit(w, h, 38000);
  });
  tile('plain', 1024, 512, 512, 128, '#fff9ed', (w, h) => grit(w, h, 18000));
  tile('glass', 1536, 512, 256, 320, ink, (w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#304565');
    grad.addColorStop(1, '#70b8bf');
    rect(10, 12, 236, 292, grad);
    g.save();
    g.transform(1, 0, -0.65, 1, 0, 0);
    rect(200, 12, 37, 292, '#fff5de2f');
    rect(244, 12, 13, 292, '#fff5de32');
    g.restore();
    rect(0, 85, 256, 9, ink);
    rect(124, 85, 8, 230, ink);
    rect(0, 0, w, 28, '#13223658');
    rect(0, 310, w, 10, warm);
  });
  tile('vent', 1792, 512, 256, 320, '#445162', (w, h) => {
    for (let y = 16; y < 310; y += 13) {
      rect(8, y, 240, 10, '#708093');
      rect(8, y, 240, 2, '#97a4ad');
    }
    rect(12, 18, 75, 33, warm);
    label('AC / 06', 49, 35, 18, ink, 70);
  });
  for (let i = 0; i < 4; i++)
    tile('stripe' + i, 1024, 1024 + i * 64, 1024, 64, [red, blue, gold, '#408675'][i], (w, h) => {
      for (let j = 0; j < 16; j++) rect(j * 64, 0, 32, h, warm);
      rect(0, 56, w, 8, '#34193044');
    });
  tile('soda', 1536, 832, 256, 192, red, (w, h) => {
    rect(8, 8, 240, 96, ink);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 3; j++) {
        rect(14 + i * 29, 14 + 30 * j, 19, 21, [warm, blue, red, lime][(j + i * 3) % 4]);
        rect(14 + i * 29, 18 + 30 * j, 19, 4, 'white');
      }
    label('POP!', 72, 147, 49, warm, 118);
    rect(147, 121, 94, 46, ink);
    rect(154, 153, 80, 5, '#718493');
  });
  tile('shutter', 1792, 832, 256, 192, '#45617a', (w, h) => {
    for (let j = 0; j < h; j += 7) rect(0, j, w, 2, '#172c4244');
    rect(0, h - 20, w, 20, ink);
    circle(128, 88, 57, '#23354b');
    label('OPW', 126, 89, 42, warm, 97);
    rect(94, 114, 67, 5, red);
  });
  tile('mural', 1024, 1280, 1024, 512, ink, (w, h) => {
    circle(668, 229, 201, gold);
    circle(668, 229, 154, red);
    for (let j = 0; j < 8; j++) rect(408, 250 + j * 23, 550, 3 + j * 1.4, ink);
    for (let j = 0; j < 2; j++) {
      g.fillStyle = j ? '#284660' : blue;
      g.beginPath();
      g.moveTo(0, h);
      for (let i = 0; i <= 12; i++) g.lineTo(i * 90, 318 + j * 74 - rng() * 145);
      g.lineTo(w, h);
      g.fill();
    }

    for (let i = 0; i < 4; i++) rect(0, 444 + 15 * i, w, 15, [ink, red, gold, warm][i]);
  });
  ['EAST   /   CAMPUS', '', 'QUAD   /   03', 'ROOF   ACCESS'].forEach((s, i) =>
    tile('plate' + i, 1024, 1792 + i * 64, 1024, 64, [ink, '#196776', '#954738', ink][i], (w, h) => {
      rect(0, 0, 28, h, gold);
      rect(w - 28, 0, 28, h, gold);
      label(s, 512, 35, 53, warm, 910);
    })
  );
  tile('edge', 0, 1536, 1024, 128, ink, (w, h) => {
    rect(0, 0, w, 15, warm);
    rect(0, 15, w, 6, gold);
    rect(0, 21, w, 82, '#37767d');
    for (let j = 0; j < 16; j++) rect(64 * j, 21, 2, 82, '#15374c77');
    rect(0, 103, w, 8, red);
  });
  tile('tar', 0, 1664, 1024, 384, '#67717b', (w, h) => {
    for (let j = 0; j < w; j += 64) rect(j, 0, 2, h, '#43475d');
    grit(w, h, 22000);
  });
  tile('mat', 1024, 640, 256, 256, '#346f80', (w, h) => {
    for (let k = 0; k < 8; k++) {
      g.beginPath();
      g.arc(128, 128, k * 18, 0, Math.PI * 2);
      g.strokeStyle = '#9ad3c934';
      g.lineWidth = 3;
      g.stroke();
    }
    g.strokeStyle = '#72aaa5';
    g.strokeRect(8, 8, 240, 240);
    grit(w, h, 4500);
  });
  tile('auto', 1280, 640, 256, 128, '#fffcf4', (w, h) => {
    rect(0, 77, w, 12, '#222238');
    rect(0, 90, w, 4, '#d2dbd8');
    rect(0, 110, w, 18, '#35384b');
    for (let i = 0; i < 2; i++) {
      rect(58 + i * 69, 0, 2, 96, '#1a273c66');
      rect(66 + i * 69, 20, 14, 5, ink);
    }
    rect(199, 20, 15, 11, gold);
  });
  tile('lights', 1280, 768, 256, 128, '#fffcf4', (w, h) => {
    rect(0, 18, w, 44, ink);
    rect(8, 24, 49, 31, warm);
    rect(199, 24, 49, 31, warm);
    rect(0, 92, w, 36, ink);
    rect(91, 81, 74, 32, gold);
    label('OPW', 128, 97, 23, ink, 67);
  });
  tile('slat', 1024, 896, 512, 128, '#718491', (w, h) => {
    for (let k = 0; k < h; k += 7) rect(0, k, w, 2, '#1e2e4080');
    rect(0, 111, w, 17, ink);
  });
  return { C, regions };
}
function clappySheet() {
  const { C, regions } = clappySurface(
    store.get('clappyLowSheet', store.get('shadows', true) === false && store.get('renderScale', 'auto') === 0.7)
  );
  const map = new THREE.CanvasTexture(C);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 2;

  return { regions, mat: new THREE.MeshLambertMaterial({ map, vertexColors: true }) };
}

let cpSheet, clappyWalls;
function clappyDress(o, v, m) {
  if (!m || v.proto) return;
  if (v.shape === 'sphere' && /^flower/.test(v.mat)) {
    m.geometry.dispose();
    m.geometry = new THREE.IcosahedronGeometry(v.r, 0);
    m.geometry.scale(1.48, 0.85, 1.48);
    m.rotation.y = v.c.z * 47;
    if (o.name === 'Planter') {
      const j = o.vis.indexOf(v) - 2,
        wide = Math.abs(v.c.z) > 2;
      m.position[wide ? 'x' : 'z'] = ((j % 8) - 3.5) * 0.325 + Math.sin(j * 17) * 0.06;
      const axis = wide ? 'z' : 'x';
      m.position[axis] = Math.sign(v.c[axis]) * 3.7 + (j > 7 ? 0.23 : -0.23) + Math.cos(j * 9) * 0.15;
    }
    return;
  }

  if (v.mat === 'fountainStone' || v.mat === 'pagodaPost' || v.mat === 'metalSlide' || (v.mat === 'fountainWater' && v.shape === 'disc')) {
    const sheet = cpSheet || (cpSheet = clappySheet()),
      g = m.geometry,
      { uv, normal: N, position: p } = g.attributes;
    const colors = [],
      isWater = v.mat === 'fountainWater';
    const [x, y, w, h] = sheet.regions[isWater ? 'mat' : 'plain'];
    let u0 = Infinity,
      u1 = -Infinity,
      v0 = Infinity,
      v1 = -Infinity;
    for (let j = 0; j < p.count; j++) {
      u0 = Math.min(u0, uv.getX(j));
      u1 = Math.max(u1, uv.getX(j));
      v0 = Math.min(v0, uv.getY(j));
      v1 = Math.max(v1, uv.getY(j));
    }
    for (let j = 0; j < p.count; j++) {
      const up = N.getY(j),
        side = up > 0.7;
      const c = new THREE.Color(
        isWater
          ? 0x96f9ff
          : v.mat === 'metalSlide'
            ? 0x98b7c6
            : v.mat === 'pagodaPost'
              ? side
                ? 0xffbb53
                : 0xc74432
              : side
                ? 0xffdda4
                : v.shape === 'sphere'
                  ? 0xf89836
                  : 0x307480
      );
      colors.push(c.r, c.g, c.b);
      uv.setXY(j, (x + w * ((uv.getX(j) - u0) / (u1 - u0 || 1))) / 2048, 1 - (y + h * (1 - (uv.getY(j) - v0) / (v1 - v0 || 1))) / 2048);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    m.material = sheet.mat;
    return;
  }
  if (v.shape !== 'box') return;
  const { c, h, mat } = v,
    n = o.name,
    wall = o.kind === 'building' && h.y > 1,
    plaza = n === 'Clappy Plaza',
    finish = mat === 'plazaPave',
    shop = n === 'Shopfront',
    glass = mat === 'glass',
    machine = n === 'Vending Machine';
  const aw = n === 'Awning Valance' || n === 'Awning',
    trim =
      /Parapet|Facade Trim|Balcony|Window|Footbridge|Skywalk|Campus Bridge|Campus Truss|Campus Arch|Twister Tower|Clappy Bars|Clappy Spinner|Campus Wall/.test(
        n
      );
  const pal = {
    paintRed: 0xff5843,
    paintBlue: 0x26b6ce,
    paintOrange: 0xff9b26,
    paintGreen: 0x208c80,
    plasticYellow: 0xffc43e,
    craneYellow: 0xffb529,
    kerb: 0xb3b4b5,
    planterStone: 0xbc6952,
    paveBorder: 0x50868a,
    stairStone: 0xd3b394,
    steelPrimer: 0xb44736
  };
  const unit = n === 'AC Unit' || n === 'Rooftop Unit';
  if (
    n !== 'Parked Car' &&
    mat !== 'playPad' &&
    !wall &&
    !plaza &&
    !finish &&
    !glass &&
    !shop &&
    !unit &&
    !machine &&
    !aw &&
    !trim &&
    !pal[mat] &&
    !['concrete', 'vConcrete', 'brick'].includes(mat)
  )
    return;
  if (v.alpha || v.glow || /Sign|shelterGlass|chainlink|Flag/.test(mat)) return;
  const sheet = cpSheet || (cpSheet = clappySheet()),
    g = m.geometry;
  const { position: p, uv, normal: N } = g.attributes,
    colors = [];
  const index = Math.abs(Math.floor(c.x * 17 + c.z * 9)),
    east = c.x > 50;
  m.material = sheet.mat;
  for (let i = 0; i < p.count; i++) {
    const nx = N.getX(i),
      ny = N.getY(i),
      nz = N.getZ(i),
      px = p.getX(i),
      py = p.getY(i),
      pz = p.getZ(i),
      X = c.x + px,
      Y = c.y + py,
      Z = c.z + pz,
      side = Math.abs(nx) > 0.5,
      top = Math.abs(ny) > 0.5;
    let u = side ? 0.5 - (pz * nx) / (2 * h.z) : 0.5 + (px * (top ? 1 : nz)) / (2 * h.x),
      a = top ? 0.5 + pz / (2 * h.z) : 0.5 - py / (2 * h.y);
    let tile = 'plain',
      color = pal[mat] || 0xe7d9c6,
      shade = 1;
    if (n === 'Parked Car') {
      const long = h.x > h.z;
      if (mat === 'carGlass') {
        tile = 'glass';
        color = 0xd0e7ff;
      } else {
        color = { carRed: 0xeb5442, carBlack: 0x475060, carBlue: 0x489ebd, carSilver: 0xe5dbc6 }[mat] || 0xe0ddc5;
        if (!top && h.y > 0.2) tile = side === long ? 'lights' : 'auto';
      }
    } else if (mat === 'playPad') {
      tile = 'mat';
      color = c.x < 0 ? 0x9cddff : 0xfff9db;
    } else if (n === 'Footbridge Stairs' || n === 'Campus Stairs') {
      color = top ? 0xf8dbab : 0x446175;
      if (!top && h.y < 0.52 && (n === 'Footbridge Stairs' ? side : !side)) {
        tile = 'edge';
        a = Math.min(1, (h.y - py) / 0.375);
        color = 0xffffff;
      }
    } else if (wall) {
      if (top) {
        tile = 'tar';
        color = 0xffffff;
      } else {
        tile = mat === 'brick' ? 'brick' : 'stucco';
        color = east ? 0xe9e3e4 : [0xfff6e5, 0xf7dad3, 0x93c5ce, 0xf8c899, 0xb3d2ba][index % 5];
        // 40 texels/metre, campus pieces share a common origin
        const long = side ? Z : X,
          half = side ? h.z : h.x;
        u = (long - (side ? c.z : c.x) + half + 0.25) / 25.5;
        if (n === 'Campus Hall' && side) u = (Z + 18.2) / 34;
        else if (half < 10) u += (index % 5) * 0.04;
        a = 1 - (Y + 0.15) / 12.7;
        shade = 0.61 + 0.39 * Math.min(1, Y / 6);
      }
    } else if (glass) {
      tile = 'glass';
      color = [0xfff9ed, 0xdce7fa, 0xa4b4cd, 0xffd3ad][index % 4];
    } else if (aw) {
      tile = 'stripe' + (Math.round((Math.abs(c.z) > Math.abs(c.x) ? c.x : c.z) * 0.2 + 20) % 4);
      color = 0xffffff;
      if (top) a = 0.5 + pz / (2 * h.z);
    } else if (shop) {
      tile = mat === 'metal' ? (index % 3 ? 'slat' : 'shutter') : 'plain';
      color = mat === 'metal' ? [0xfff6eb, 0x87cad0, 0xf6b496][index % 3] : 0x253349;
    } else if (unit || machine) {
      tile = top ? 'plain' : machine ? 'soda' : 'vent';
      color = top ? 0x87949e : 0xffffff;
    } else if (finish) {
      tile = n === 'Plaza Paving' ? 'pave' : 'plain';
      color = tile === 'pave' ? 0xffffff : 0xd6ad80;
    } else if (plaza) {
      tile = top ? 'plain' : 'edge';
      color = top ? 0xf2d4af : 0xffffff;
      if (!top && h.y < 0.26) u *= 0.25;
    } else if (n === 'Parapet' || n === 'Facade Trim') {
      color = ny > 0 ? 0xffe8c5 : 0x445568;
    } else if (/Footbridge|Skywalk|Campus Bridge|Campus Arch|Campus Truss/.test(n)) {
      color = mat === 'concrete' ? 0xe3d9c3 : /Post|Mast|Tower|Portal/.test(n) ? 0xf46c3d : 0x244760;
      if (!top && h.x >= 4 && h.y >= 0.09) {
        tile = 'edge';
        color = 0xffffff;
      }
    } else if (n === 'Window') color = 0xffe1b9;
    else if (mat === 'concrete') color = ny > 0 ? 0xe5d6c6 : 0xbeb6b0;
    if (tile === 'plain' && !top) shade *= 0.78 + 0.22 * (0.5 + py / (2 * h.y));
    const [x, y, w, d] = sheet.regions[tile];
    uv.setXY(i, (x + Math.min(1, Math.max(0, u)) * w) / 2048, 1 - (y + Math.min(1, Math.max(0, a)) * d) / 2048);
    const col = new THREE.Color(color).multiplyScalar(shade);
    colors.push(col.r, col.g, col.b);
  }

  // Remove only faces buried in the wall. Keep the top, bottom and outward edges.
  if (glass && g.index && (Math.abs(h.x - 0.02) < 0.001 || Math.abs(h.z - 0.02) < 0.001)) {
    let f = -1;
    for (const wall of clappyWalls) {
      const ax = h.x < h.z ? 'x' : 'z',
        along = ax === 'x' ? 'z' : 'x';
      if (
        Math.abs(c[along] - wall.c[along]) + h[along] > wall.h[along] ||
        c.y + h.y > wall.c.y + wall.h.y ||
        c.y - h.y < wall.c.y - wall.h.y
      )
        continue;
      if (Math.abs(Math.abs(c[ax] - wall.c[ax]) - wall.h[ax]) < 0.031) {
        f = (ax === 'x' ? 0 : 4) + (c[ax] > wall.c[ax] ? 1 : 0);
        break;
      }
    }
    if (f >= 0) g.setIndex([...g.index.array].filter((_, k) => Math.floor(k / 6) !== f));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}
function clappyTrim() {
  const sheet = cpSheet || (cpSheet = clappySheet());
  function part(x, y, z, w, h, d, ry, id, col = 0xffffff) {
    const g = d ? new THREE.BoxGeometry(w, h, d) : new THREE.PlaneGeometry(w, h),
      uv = g.attributes.uv,
      cols = [];
    const [a, b, W, H] = sheet.regions[id],
      c = new THREE.Color(col);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (a + uv.getX(i) * W) / 2048, 1 - (b + (1 - uv.getY(i)) * H) / 2048);
      cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const m = new THREE.Mesh(g, sheet.mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true;
    staticAdd(m, { c: m.position });
  }
  const half = Math.PI / 2;
  // Keep shopfronts out of the mural bays and leave full alley width.
  part(-23.982, 3.16, 11.56, 4.66, 2.48, 0, half, 'mural');
  part(51.98, 9.58, -3, 6.7, 0.88, 0, -half, 'plate0');
  part(66.02, 9.58, -3, 6.7, 0.88, 0, half, 'plate2');
  for (const z of [-18.5, 18.5]) part(63, 1.72, z < 0 ? -21.986 : 18.986, 6, 0.79, 0, z < 0 ? 0 : Math.PI, z < 0 ? 'plate0' : 'plate2');

  for (const o of world.objs) {
    if (o.name === 'Awning')
      for (const v of o.vis) {
        const { c, h } = v;
        if (!h) continue;
        const ax = h.x > h.z,
          dir = Math.sign(ax ? c.z : c.x),
          along = ax ? c.x : c.z;
        if (Math.abs(along) > 22) continue;
        for (const t of [-1, 1]) {
          const a = along + t * 1.668,
            b = dir * 23.926;
          part(ax ? a : b, 1.4, ax ? b : a, 0.115, 2.79, 0.13, 0, 'plain', 0x27384a);
        }
      }
    if (o.name === 'Campus Hall')
      for (const v of o.vis)
        if (v.h && v.h.y > 5) {
          for (const x of [51.96, 66.04]) {
            part(x, 11.8, v.c.z, 0.12, 0.32, v.h.z * 2, 0, 'plain', 0xffdfa6);
            part(x, 0.29, v.c.z, 0.105, 0.56, v.h.z * 2, 0, 'plain', 0x3d5164);
          }
        }
  }
  for (const x of [51.96, 66.04]) part(x, 11.8, -3, 0.12, 0.32, 3, 0, 'plain', 0xffdfa6);
}

let cpLeaves, cpWood;
function clappyTrees(o) {
  if (!['Sakura Tree', 'Street Tree', 'Quad Tree'].includes(o.name)) return o.vis;
  const t = o.vis.find(v => v.mat === 'bark' && v.shape === 'pipe');
  if (!t || !o.round) return o.vis;
  const { x, y, z } = t.a,
    H = t.b.y - y,
    R = o.round.r,
    r = t.r,
    P = THREE.Vector3;
  const out = o.vis.filter(v => v !== t && v.shape !== 'sphere'),
    pink = o.name === 'Sakura Tree';
  let seed = 1 + Math.abs(Math.round(x * 17823 + z * 343));
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spin = rand() * 6.28,
    lower = o.round.under,
    upper = o.round.over;
  cpLeaves ??= new THREE.MeshLambertMaterial({ vertexColors: true });
  cpWood ??= new THREE.MeshLambertMaterial({ color: 0x724237 });
  function pos(a, d, h) {
    return new P(x + R * d * Math.cos(a), y + H * h, z + R * d * Math.sin(a));
  }
  function wood(a, b, w, u) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * u, r * w, a.distanceTo(b) + 0.035, 5, 1, true), cpWood);
    m.position.lerpVectors(a, b, 0.5);
    m.quaternion.setFromUnitVectors(new P(0, 1, 0), b.clone().sub(a).normalize());
    out.push({ proto: m, c: m.position, mat: 'bark' });
  }
  const hues = pink ? [0xe85a86, 0xff88a3, 0xffb4c4, 0xffd3cb] : [0x297259, 0x579747, 0x92b840, 0xc5d958];
  function leaves(c, w, h, i) {
    const g = new THREE.IcosahedronGeometry(1, 0);
    g.rotateZ(rand() * 2);
    g.rotateY(rand() * 6);
    const p = g.attributes.position,
      n = g.attributes.normal,
      cols = [],
      tone = rand() * 0.23 + 0.84;
    for (let j = 0; j < p.count; j++) {
      const q = new P().fromBufferAttribute(p, j),
        jitter = 1 + 0.12 * Math.sin(q.x * 6 + q.z * 3 + i);
      const normal = new P().fromBufferAttribute(n, j).lerp(q, 0.54).normalize();
      n.setXYZ(j, normal.x, normal.y, normal.z);
      const xx = c.x - x + R * w * q.x * jitter,
        zz = c.z - z + R * w * q.z * jitter,
        amount = Math.min(1, (R * 1.035) / Math.hypot(xx, zz));
      p.setXYZ(
        j,
        x + xx * amount - c.x,
        Math.min(upper, Math.max(lower, c.y + R * h * (q.y + 0.16 * q.x) * jitter)) - c.y,
        z + zz * amount - c.z
      );
      const color = new THREE.Color(hues[i])
        .lerp(new THREE.Color(hues[Math.min(3, i + 1)]), 0.5 + 0.5 * q.y)
        .multiplyScalar(tone * (0.83 + 0.2 * q.y));
      cols.push(color.r, color.g, color.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const m = new THREE.Mesh(g, cpLeaves);
    m.position.copy(c);
    out.push({ proto: m, c: m.position, mat: 'streetLeaf' });
  }
  const base = pos(0, 0, 0),
    ankle = pos(spin, 0.014, 0.12),
    fork = pos(spin, 0.04, 0.61),
    high = pos(spin + 2, 0.12, 1.24);
  wood(base, ankle, 1.76, 1);
  wood(ankle, fork, 1, 0.89);
  wood(fork, high, 0.79, 0.32);
  for (let i = 0; i < 4; i++) {
    const a = spin + i * 1.571 + rand() * 0.54,
      c = pos(a, 0.43 + 0.23 * rand(), 1.035 + rand() * 0.19);
    const knee = pos(a - 0.22, 0.22 + rand() * 0.11, 0.83 + i * 0.05);
    wood(fork.clone().lerp(high, i * 0.079), knee, 0.57, 0.39);
    wood(knee, c, 0.405, 0.15);
    leaves(c, 0.49 + rand() * 0.16, 0.26 + 0.08 * rand(), i % 2);
    if (i % 2 === 0) leaves(pos(a + 0.44, 0.76, 1.09 + rand() * 0.11), 0.29, 0.185, (i % 2) + 1);
  }
  for (let i = 0; i < 2; i++) leaves(pos(spin + 3.14 * i, 0.32, 1.28 + rand() * 0.1), 0.63, 0.37, i + 1);
  leaves(pos(spin + 0.95, 0.17, 1.44), 0.54, 0.31, 2);
  return out;
}

const winter = (() => {
  const T = THREE,
    V = T.Vector3,
    TAU = Math.PI * 2,
    on = () => world?.id === 'haunt';
  let seed = 123,
    low = false,
    mat,
    ground,
    lights = [],
    rim = [],
    pulse,
    sled,
    ghost;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function texture(c) {
    const m = new T.CanvasTexture(c);
    m.colorSpace = T.SRGBColorSpace;
    m.anisotropy = 2;
    return m;
  }
  function sheet() {
    const [c, g] = cnv(low ? 512 : 1024, low ? 512 : 1024);
    g.scale(c.width / 1024, c.width / 1024);
    function fill(x, y, w, h, col) {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 16; i++) {
      g.save();
      g.translate((i % 4) * 256, Math.floor(i / 4) * 256);
      g.beginPath();
      g.rect(0, 0, 256, 256);
      g.clip();
      fill(0, 0, 256, 256, '#fcfaff');
      if (i === 1 || i === 2) {
        fill(0, 0, 256, 256, i === 1 ? '#897780' : '#73616a');
        for (let y = 0; y < 256; y += i === 1 ? 16 : 32)
          for (let x = -(y % 32 ? 37 : 0); x < 256; x += i === 1 ? 73 : 260) {
            const h = i === 1 ? 14 : 30;
            fill(x, y, 71 + (i === 2 ? 200 : 0), h, 'hsl(25,12%,' + (71 + rand() * 22) + '%)');
            fill(x, y, 72, 2, '#fffaee');
          }
      }
      if (i === 3 || i === 4) {
        fill(0, 0, 256, 256, '#d4c3bc');
        for (let k = 0; k < 460; k++) {
          let x = rand() * 256,
            y = rand() * 256;
          fill(x, y, rand() * 4, rand() * 88, rand() > 0.4 ? '#57353244' : '#fffcdf66');
        }
      }
      if (i === 5) {
        for (let y = 0; y < 256; y += 22) {
          fill(0, y, 256, 3, '#69637a');
          for (let x = (y % 44) * 1.4; x < 256; x += 61) fill(x, y, 2, 22, '#908ea6');
        }
      }
      if (i === 6) {
        for (let y = -256; y < 300; y += 63) {
          g.save();
          g.translate(0, y);
          g.rotate(0.36);
          fill(-10, 0, 420, 32, '#c32840');
          g.restore();
        }
      }
      if (i === 7) {
        const gr = g.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, '#ffecd1');
        gr.addColorStop(1, '#ff9a54');
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 256);
        for (let x = 0; x < 256; x += 64) fill(x, 0, 7, 256, '#312738');
        for (let y of [0, 71, 247]) fill(0, y, 256, 8, '#312738');
        for (let j = 0; j < 8; j++) {
          g.fillStyle = '#fff3da';
          g.font = '21px serif';
          g.fillText('❄', rand() * 240, 90 + rand() * 130);
        }
      }
      if (i === 13) {
        fill(0, 0, 256, 256, '#8f0e30');
        fill(99, 0, 50, 256, '#f7af4d');
        fill(0, 95, 256, 45, '#ffcf7d');
      }
      if (i === 14)
        for (let k = 0; k < 18; k++) {
          g.fillStyle = '#cddef7';
          g.beginPath();
          g.arc(rand() * 256, 0, 10 + rand() * 22, 0, TAU);
          g.fill();
        }
      if (i !== 0 && i !== 7) for (let k = 0; k < 1550; k++) fill(rand() * 256, rand() * 256, rand() * 3, rand() * 3, '#321b3b22');
      g.restore();
    }
    return c;
  }
  function floor() {
    const n = low ? 1024 : 2048,
      [c, g] = cnv(n, n);
    g.scale(n / 180, n / 180);
    g.translate(76, 62);
    g.fillStyle = '#687ca7';
    g.fillRect(-76, -62, 180, 180);
    const palette = {
      duff: '#3b405c',
      dryGrass: '#7884a6',
      asphalt: '#353852',
      gravel: '#8a8ba9',
      woodchip: '#644351',
      leafLitter: '#635467',
      skateConcrete: '#454462'
    };
    for (const { c: p, h, mat: k } of world.zones) {
      const x = p.x - h.x,
        z = p.z - h.z,
        w = h.x * 2,
        d = h.z * 2;
      g.fillStyle = palette[k] || '#566788';
      g.fillRect(x, z, w, d);
      if (k === 'skateConcrete') {
        g.strokeStyle = '#302c45';
        g.lineWidth = 0.055;
        for (let i = 0; i < w; i += 5) g.strokeRect(x + i, z, 5, d);
        for (let i = 0; i < d; i += 5) g.strokeRect(x, z + i, w, 5);
      }
      if (k === 'woodchip') {
        for (let j = 0; j < w * d * 14; j++) {
          g.fillStyle = rand() < 0.42 ? '#fec37c3c' : '#300e2a63';
          g.fillRect(x + rand() * w, z + rand() * d, 0.09 + rand() * 0.28, 0.07);
        }
      }
    }
    function path(points, w, col) {
      g.beginPath();
      g.lineWidth = w;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.strokeStyle = col;
      for (const p of points) g.lineTo(...p);
      g.stroke();
    }
    for (const pts of [
      [
        [28, 13],
        [28, 43],
        [32, 57],
        [38, 68],
        [76, 68]
      ],
      [
        [19, 67],
        [38, 68],
        [44, 55],
        [43, 35],
        [48, 28]
      ],
      [
        [0, 42],
        [-15, 42],
        [-35, 40],
        [-49, 48],
        [-49, 63],
        [-37, 70]
      ]
    ]) {
      path(pts, 4.7, '#cccce48a');
      path(pts, 4.1, '#54546f');
      path(pts, 3.7, '#686780');
    }
    for (let i = 0; i < 88000; i++) {
      const x = rand() * 180 - 76,
        z = rand() * 162 - 62;
      g.fillStyle = rand() < 0.6 ? '#fffaff25' : '#28214236';
      g.fillRect(x, z, 0.05 + rand() * 0.24, 0.05 + rand() * 0.14);
    }
    // Thin road salt and windblown snow gather on the edge of the play bed.
    for (const p of world.zones.filter(z => z.mat === 'woodchip')) {
      for (let i = 0; i < 410; i++) {
        const side = i % 2 ? -1 : 1,
          x = p.c.x + (rand() * 2 - 1) * p.h.x,
          z = p.c.z + side * (p.h.z - rand() * 0.53);
        if (Math.abs(z - 12.1) > 0.2 && side === 1) continue;
        g.fillStyle = '#ccd5f855';
        g.fillRect(x, z, 0.04 + rand() * 0.23, 0.045 + rand() * 0.11);
      }
    }
    function pool(x, z, r, col) {
      let a = g.createRadialGradient(x, z, 0, x, z, r);
      a.addColorStop(0, col);
      a.addColorStop(1, col.slice(0, 7) + '00');
      g.fillStyle = a;
      g.fillRect(x - r, z - r, r * 2, r * 2);
    }
    for (const o of world.objs) {
      const v = o.vis[0],
        p = v?.a || v?.c;
      if (!p) continue;
      if (/Cedar|Hemlock|Birch/.test(o.name)) pool(p.x, p.z, 5, '#151731c0');
      if (v.a && v.a.y < 0.4) pool(p.x, p.z, 1.15, '#0f102b91');
      if (/Street Lamp$|Skate Light$/.test(o.name)) pool(p.x, p.z, 7, p.z > 45 ? '#bf6cf4bd' : '#ffad62bd');
    }
    for (const [x, z] of [
      [10, 17],
      [-12, 24],
      [28, 21],
      [28, 35],
      [45, 28],
      [43, 45],
      [54, 45],
      [42, 68],
      [66, 72],
      [78, 63],
      [-49, 48],
      [71, 8],
      [12, 6],
      [-24, 0]
    ])
      pool(x, z, 10, '#ff9d4aa8');
    for (const [x, z] of [
      [-28, 62],
      [-7, 50],
      [16, 50],
      [7, 70]
    ])
      pool(x, z, 12, '#4fdaf379');
    return c;
  }
  function start() {
    seed = 72103;
    lights = [];
    rim = [];
    low = store.get('clappyLowSheet', store.get('renderScale', 1) === 0.7);
    mat = new T.MeshBasicMaterial({ vertexColors: true, map: texture(sheet()) });
    ground = new T.MeshBasicMaterial({ map: texture(floor()), depthTest: false, depthWrite: false });
    const m = new T.Mesh(new T.PlaneGeometry(180, 180), ground);
    m.rotation.x = -Math.PI / 2;
    m.position.set(14, 0.003, 28);
    m.renderOrder = -8;
    playRoot.add(m);
  }
  function quality(b) {
    if (!on() || !mat || low === b) return;
    low = b;
    const t = seed;
    seed = 72103;
    for (const [m, fn] of [
      [mat, sheet],
      [ground, floor]
    ]) {
      m.map.dispose();
      m.map.image = fn();
      m.map.needsUpdate = true;
    }
    seed = t;
  }

  const palette = {
    playPink: 0xff70ac,
    playBlue: 0x489cff,
    slideBlue: 0x4675ee,
    slideOrange: 0xff8546,
    playYellow: 0xffda5c,
    slideRed: 0xf82f49,
    playTeal: 0x44daca,
    playTealDark: 0x268081,
    playSage: 0x9dbfa8,
    playGreen: 0x4dac84,
    roofTan: 0xf3c47a,
    hoodWhite: 0xc6d8ff,
    climbBlack: 0x363048,
    darkMetal: 0x484560,
    galv: 0x98aabe,
    oldWood: 0xb27b68,
    coasterWood: 0xc68b71,
    coasterDark: 0x655472,
    coasterRust: 0xbb5c46,
    carouselGold: 0xfebe54,
    wheelWhite: 0x8acfc8,
    fadedRed: 0xde3352,
    fadedBlue: 0x4da5b6,
    rampWood: 0xc99276,
    skateConcrete: 0x898eb0,
    poolPaint: 0x52bbc9,
    schoolWall: 0xc68a71,
    schoolDark: 0x476281,
    portWhite: 0xbcc3df,
    portTeal: 0x327980,
    roofDark: 0x473d58,
    cedarBark: 0x826058,
    birchBark: 0xb7c1d3,
    litWindow: 0xffe3b1,
    bulbWarm: 0xffcb67,
    bulbTeal: 0x49f9ed,
    bulbPink: 0xff4c98
  };
  const ice = 0xd3e3ff,
    amber = 0xffc555,
    mint = 0x5cf5db,
    red = 0xff395c,
    pink = 0xff5ca4;
  function tint(m, key, col, lit = false, frost = false) {
    const g = m.geometry,
      { uv, normal: n, position: p } = g.attributes,
      C = new T.Color(col),
      rgb = [],
      N = new V(),
      snow = new T.Color(ice);
    for (let i = 0; i < p.count; i++) {
      N.fromBufferAttribute(n, i).applyQuaternion(m.quaternion);
      let x = Math.max(0, Math.min(1, uv.getX(i))),
        y = Math.max(0, Math.min(1, uv.getY(i)));
      if (key === 4 && g.type === 'BoxGeometry' && g.parameters.width > g.parameters.height) {
        const u = y;
        y = x;
        x = u;
      }
      const cap = frost && N.y > 0.72,
        a = cap ? 0 : key;
      uv.setXY(i, ((a % 4) * 256 + 3 + x * 250) / 1024, 1 - ((a >> 2) * 256 + 3 + (1 - y) * 250) / 1024);
      const f = lit ? 1.14 : 0.55 + 0.28 * N.y + 0.16 * N.z - 0.12 * N.x;
      const c = cap ? snow : C;
      rgb.push(c.r * f, c.g * f, c.b * (f + 0.08));
    }
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    m.material = mat;
    return m;
  }
  function visuals(o) {
    if (o.name === 'Hauntland Gate' || o.name === 'Coaster Station Sign') return o.vis.filter(v => v.shape !== 'sign');
    if (o.name === 'Carousel') return o.vis.filter(v => v.shape !== 'box');
    if (/^(Cedar|Hemlock|Birch)$/.test(o.name)) return o.vis.filter(v => v.mat !== 'birchLeaf' && !v.mat.endsWith('Leaf'));
    return o.vis;
  }
  function paint(o, v, m) {
    if (
      !['box', 'sphere', 'pipe', 'disc'].includes(v.shape) ||
      v.decal ||
      v.graffiti ||
      v.mat === 'chainlink' ||
      v.mat === 'chain' ||
      o.name === 'Lo-fi Dressing'
    )
      return;
    let k = v.mat,
      c = palette[k];
    if (!c) return;
    let tile =
      {
        schoolWall: 1,
        portWhite: 2,
        schoolDark: 2,
        cedarBark: 3,
        birchBark: 3,
        coasterWood: 4,
        oldWood: 4,
        rampWood: 4,
        roofDark: 5,
        litWindow: 7
      }[k] || 0;
    const light = /^bulb|litWindow/.test(k);
    if (/^Candy Cane/.test(o.name)) {
      tile = 6;
      c = 0xfff6e7;
    }
    if (o.name === 'Parcel') {
      tile = 13;
      c = 0xffffff;
    }
    if (o.name === 'Gingerbread House' || o.name === 'Gingerbread Door') {
      tile = 14;
      c = 0xe89b54;
    }
    if (o.name === 'Carousel Canopy') c = k === 'fadedRed' ? 0xbd233e : amber;
    if (v.shape === 'box') {
      m.geometry.dispose();
      m.geometry = new T.BoxGeometry(2 * v.h.x, 2 * v.h.y, 2 * v.h.z);
      if (k === 'schoolWall' || k === 'schoolDark' || k === 'portWhite') {
        const h = v.h,
          g = m.geometry,
          seg = Math.ceil(Math.max(h.x, h.z) / 1.75);
        g.dispose();
        m.geometry = new T.BoxGeometry(2 * h.x, 2 * h.y, 2 * h.z, seg, 1, seg).toNonIndexed();
        const uv = m.geometry.attributes.uv;
        for (let b = 0; b < uv.count; b += 3) {
          const off = Math.floor(((uv.getX(b) + uv.getX(b + 1) + uv.getX(b + 2)) * seg) / 3);
          for (let j = 0; j < 3; j++) uv.setX(b + j, uv.getX(b + j) * seg - off);
        }
      }
    }
    if (
      v.shape === 'pipe' &&
      /Cedar|Hemlock|Birch|Coaster|Station|Carousel|Ferris|Shade|Tower|Lamp|Skate|Toy Works/.test(o.name) &&
      !v.cone
    ) {
      m.geometry.dispose();
      const h = Math.hypot(v.a.x - v.b.x, v.a.y - v.b.y, v.a.z - v.b.z);
      m.geometry = new T.CylinderGeometry(v.r, v.r, h, v.r < 0.1 ? 5 : 8, 1, v.r < 0.1);
    }
    if (o.name === 'Carousel Canopy' && v.cone) {
      m.geometry.dispose();
      m.geometry = new T.ConeGeometry(4.6, 1.5, 16, 1, true).toNonIndexed();
      const uv = m.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, 0, 0);
      }
      tint(m, 0, c);
      const color = m.geometry.attributes.color;
      for (let i = 0; i < color.count; i++) if (Math.floor(i / 3) % 2) color.setXYZ(i, 0.89, 0.66, 0.4);
      return;
    }
    tint(m, tile, c, light, /School|Portable|Roof|Gingerbread|Station|Booth|Skate Shack|Tree Root/.test(o.name) || k === 'roofTan');
  }
  function add(g, x, y, z, col, k = 0, lit = false, ry = 0, rz = 0) {
    const m = new T.Mesh(g, mat);
    m.position.set(x, y, z);
    m.rotation.set(0, ry, rz, 'YXZ');
    tint(m, k, col, lit);
    m.receiveShadow = true;
    staticAdd(m, { c: m.position });
  }
  const cube = (x, y, z, w, h, d, c, k = 0, l = false, a = 0, r = 0) => add(new T.BoxGeometry(w, h, d), x, y, z, c, k, l, a, r);
  function stick(a, b, r, c, l = false, t = r) {
    const A = new V(...a),
      B = new V(...b),
      m = new T.Mesh(new T.CylinderGeometry(t, r, A.distanceTo(B), 5, 1, true), mat);
    m.position.lerpVectors(A, B, 0.5);
    m.quaternion.setFromUnitVectors(new V(0, 1, 0), B.sub(A).normalize());
    tint(m, 0, c, l);
    m.receiveShadow = true;
    staticAdd(m, { c: m.position });
  }
  function dot(x, y, z, c, r = 0.11) {
    lights.push([x, y, z, c, r]);
  }
  function line(a, b, colors, count, r = 0.09, dip = 0.18) {
    for (let i = 0; i <= count; i++) {
      const f = i / count;
      dot(
        a[0] + f * (b[0] - a[0]),
        a[1] + f * (b[1] - a[1]) - Math.sin(f * Math.PI) * dip,
        a[2] + f * (b[2] - a[2]),
        colors[i % colors.length],
        r
      );
    }
  }
  function fir(x, z, h, w, base, festive = false) {
    const angle = rand() * TAU,
      parts = festive ? 7 : 5,
      seg = festive ? 18 : 8,
      shade = rand() > 0.5 ? 0x1c4955 : 0x235863;
    const vertices = [],
      cols = [],
      step = (h - base) / parts,
      tip = [x, h, z];
    function tri(a, b, c, C, l) {
      vertices.push(...a, ...b, ...c);
      const v = new T.Color(C);
      for (let q of [l, l * 0.92, l]) cols.push(v.r * q, v.g * q, v.b * q);
    }
    let prev;
    for (let i = 0; i < parts; i++) {
      const r = w * (1 - (0.78 * i) / parts) * (1 + rand() * 0.11),
        y = base + step * i,
        B = [],
        U = [],
        A = [];
      for (let j = 0; j < seg; j++) {
        const a = angle + (j * TAU) / seg,
          d = r * (0.81 + rand() * 0.23),
          dy = (rand() - 0.5) * 0.22;
        const pt = (s, t) => [x + d * s * Math.cos(a), y + t * step, z + d * s * Math.sin(a)];
        B.push(pt(1, dy));
        U.push(pt(0.82, 0.29 + dy + 0.13 * rand()));
        A.push(pt(0.39, 0.82));
        if (festive) dot(...pt(1.045, dy + 0.03), [red, mint, amber, pink][(j + 2 * i) % 4], 0.17);
      }
      for (let j = 0; j < seg; j++) {
        const k = (j + 1) % seg,
          L = 0.59 + 0.23 * Math.cos(angle + (j * TAU) / seg);
        function band(a, b, c, l) {
          tri(a[j], b[j], a[k], c, l);
          tri(b[j], b[k], a[k], c, l);
        }
        if (prev) band(prev, B, shade, 0.46 * L);
        else tri([x, base + 0.16 * step, z], B[j], B[k], shade, L * 0.48);
        band(B, U, shade, L);
        const snow = festive ? 0x4b8f90 : 0x799abe;
        if (i === parts - 1) tri(U[j], tip, U[k], snow, L);
        else band(U, A, snow, L);
      }
      prev = A;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(Array((vertices.length / 3) * 2).fill(0.12), 2));
    g.computeVertexNormals();
    const m = new T.Mesh(g, mat);
    m.receiveShadow = true;
    staticAdd(m, { c: { x, z } });
    return tip;
  }
  function finish() {
    const bulbs = [amber, red, amber, mint],
      cotton = [mint, pink, ice];
    for (const o of world.objs) {
      let v = o.vis[0];
      if (!v) continue;
      if (['Cedar', 'Hemlock', 'Lantern Fir'].includes(o.name)) {
        let { x, z } = v.a,
          h = o.vis.at(-1).b.y;
        fir(x, z, h + (o.name === 'Lantern Fir' ? 2.5 : 0), o.vis[3]?.r || 2.7, o.vis[3]?.a.y || 5);
        if (rand() < 0.13) {
          dot(x - 0.14, 2, z + 0.36, amber, 0.052);
          dot(x + 0.14, 2, z + 0.36, amber, 0.052);
        }
      }
      if (o.name === 'Birch') {
        for (const t of o.vis.filter(v => v.mat === 'birchLeaf').slice(0, 7)) {
          const { x, y, z } = t.c;
          stick([x, y - 0.7, z], [x + rand() - 0.5, y + 1 + rand(), z + rand() - 0.5], 0.068, 0x817c9a, false, 0.013);
        }
      }
      if (o.name === 'Coaster Track') for (const t of o.vis) if (t.shape === 'box') dot(t.c.x, t.c.y - 0.15, t.c.z, amber, 0.14);
      if (o.name === 'Street Lamp' || o.name === 'Skate Light') {
        const { x, y, z } = v.b;
        for (let j = 0; j < 9; j++) {
          const t = j * 1.25;
          dot(x + 0.11 * Math.sin(t), y - 1.7 + 0.17 * j, z + 0.11 * Math.cos(t), z >= 45 ? cotton[j % 3] : bulbs[j % 4], 0.075);
        }
      }
    }
    // Classroom wings. Garlands, frost, brick, warm windows and ice along the parapet.
    for (const [x, z, w, d] of [
      [10, 24.4, 12, 6],
      [-12, 31.5, 10, 6],
      [38.8, -2, 5, 6.6]
    ]) {
      const y = x === 38.8 ? 3.7 : 4.46;
      cube(x, y, z, 2 * w + 0.61, 0.13, 2 * d + 0.61, ice);
      for (let s of [-1, 1]) {
        const f = z + s * (d + 0.36);
        cube(x, y - 0.17, f, 2 * w + 0.62, 0.15, 0.1, 0x9cc7e3);
        for (let k = -w; k < w; k += 4) {
          line([x + k, y - 0.25, f + s * 0.08], [x + k + 4, y - 0.25, f + s * 0.08], bulbs, 9, 0.087, 0.42);
          for (let i = 0; i < 5; i++) {
            const u = x + k + rand() * 4;
            stick([u, y - 0.06, f], [u, y - 0.26 - rand() * 0.41, f], 0.055, 0xc5ddff, false, 0.004);
          }
          if (s === 1) cube(x + k + 2, 1.73, z + d + 0.031, 2.35, 1.22, 0.052, 0xffca81, 7, true);
        }
        line([x + s * (w + 0.38), y - 0.18, z - d], [x + s * (w + 0.38), y - 0.18, z + d], bulbs, 27, 0.08, 0.26);
      }
    }

    for (let z of [19, 24, 32, 37]) line([25.45, 3.55, z - 0.23], [30.55, 3.55, z - 0.23], bulbs, 11, 0.113, 0.14);
    for (let [x, z, h] of [
      [28, 43, 4.3],
      [30, 50, 5.2],
      [32, 57, 4.7]
    ])
      line([x - 2.6, h + 0.28, z], [x + 2.6, h + 0.28, z], [red, ice], 12, 0.135, 0);
    // Wheels and attractions
    for (let i = 0; i < 96; i++) {
      const a = (i * TAU) / 96;
      for (const x of [70.86, 72.14]) dot(x, 10 + 8.5 * Math.cos(a), 8 + 8.5 * Math.sin(a), i % 4 === 0 ? amber : mint, 0.135);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6,
        P = (r, t) => [70.73, 10 + r * Math.cos(t), 8 + r * Math.sin(t)];
      stick(P(0, a), P(2.3, a), 0.065, ice, true);
      for (let s of [-1, 1]) stick(P(1.25, a), P(1.98, a + s * 0.31), 0.073, mint, true);
    }
    for (let i = 0; i < 32; i++) {
      let a = (i * TAU) / 32;
      dot(43 + 4.56 * Math.sin(a), 4.38, 45 + 4.56 * Math.cos(a), i % 2 ? amber : red, 0.165);
    }
    for (let i = 0; i < 8; i++) {
      if (i === 5) continue;
      const theta = ((i + 0.5) * TAU) / 8,
        a = Math.PI / 2 - theta,
        x = 43 + 3.3 * Math.cos(theta),
        z = 45 + 3.3 * Math.sin(theta);
      cube(x, 1.65, z, 0.98, 0.38, 0.32, 0xd6ad74, 0, false, a);
      for (let d of [-1, 1]) {
        const u = x + d * 0.34 * Math.cos(a),
          v = z - d * 0.34 * Math.sin(a);
        stick([u, 1.6, v], [u + 0.15 * d, 1, v], 0.075, 0x96664f);
      }
      const hx = x + 0.5 * Math.cos(a),
        hz = z - 0.5 * Math.sin(a);
      stick([x, 1.6, z], [hx, 2.24, hz], 0.17, 0xf6ddac);
      dot(hx, 2.19, hz + 0.15, red, 0.095);
      for (let s of [-1, 1]) {
        stick([hx, 2.3, hz], [hx + s * 0.26, 2.72, hz], 0.042, amber);
        stick([hx + 0.14 * s, 2.51, hz], [hx + 0.39 * s, 2.59, hz], 0.03, amber);
      }
    }

    // Forest star, parcels, snowmen
    function star(x, y, z, r) {
      for (let i = 0; i < 10; i++) {
        const point = j => [
          x + Math.sin((j * Math.PI) / 5) * r * (j % 2 ? 0.45 : 1),
          y + Math.cos((j * Math.PI) / 5) * r * (j % 2 ? 0.45 : 1),
          z
        ];
        stick(point(i), point(i + 1), r * 0.07, amber, true);
      }
    }
    stick([-49, 5.5, 48], [-49, 21, 48], 0.46, 0x685161, false, 0.08);
    const top = fir(-49, 48, 23, 6, 5.5, true);
    star(top[0], 23, top[2], 1.4);
    for (const [x, z] of world.snowmen) {
      for (const [r, y] of [
        [0.75, 0.65],
        [0.55, 1.56],
        [0.39, 2.28]
      ])
        add(new T.IcosahedronGeometry(r, 1), x, y, z, ice);
      for (const s of [-1, 1]) {
        dot(x + s * 0.14, 2.37, z - 0.36, 0xff9049, 0.062);
        stick([x + s * 0.38, 1.68, z], [x + s * 1.14, 2.18, z], 0.048, 0x513444);
      }
      cube(x, 2.68, z, 1, 0.08, 0.85, 0x23152c);
      cube(x, 2.91, z, 0.54, 0.44, 0.53, 0x37223a);
      cube(x, 1.99, z, 0.88, 0.13, 0.78, red);
      stick([x, 2.22, z - 0.35], [x, 2.19, z - 0.72], 0.086, 0xff8c44, false, 0.009);
    }
    cube(19, 4.92, 21, 1, 0.82, 1, 0xffffff, 13);
    for (const x of [28, 35, 42, 49, 56]) {
      for (const z of [61.6, 74.4]) line([x, 7.7, z], [x, 10.65, 68], bulbs, 13, 0.14, 0);
    }
    for (let z of [61.7, 74.3]) {
      line([28, 5.23, z], [56, 5.23, z], [amber, amber, red], 56, 0.105, 0);
    }

    for (const [x, z] of [
      [66, 72],
      [78, 63],
      [84, 77]
    ]) {
      for (let s of [-1, 1]) {
        cube(x + s * 2.27, 1.98, z + 3.19, 1.24, 1.42, 0.055, 0xffcb76, 7, true);
        for (const d of [-1, 1]) {
          cube(x + s * 3.35, 2.1, z + d * 3.23, 0.28, 4.22, 0.28, 0xffffff, 6);
          line([x + s * 3.8, 4.15, z + d * 3.61], [x, 6.42, z + d * 3.61], bulbs, 10, 0.19, 0);
        }
        cube(x + s * 1.25, 1.57, z + 3.18, 0.16, 3.14, 0.12, 0xffebce);
      }
      cube(x, 3.18, z + 3.22, 2.67, 0.14, 0.12, 0xffebce);
    }
    // Keep the daily loop over the tunnel clear. Trim hugs the existing roof and pillars.
    for (const z of [11.71, 22.29]) {
      cube(78, 4.82, z, 3.84, 0.22, 0.11, 0xd32942);
      for (const d of [-1, 1]) {
        cube(78 + d * 1.75, 3.15, z, 0.28, 3.08, 0.11, red);
        for (let k = 0; k < 5; k++) dot(78 + d * 1.75, 2 + k * 0.56, z + (z < 17 ? -0.07 : 0.07), amber, 0.15);
        cube(78 + d * 0.91, 4.82, z, 0.78, 0.095, 0.135, amber, 0, true, 0, d * 0.12);
      }
    }

    for (let y of [2.3, 6.95])
      for (let i = 0; i < 32; i++)
        dot(-27 + 2.24 * Math.sin((TAU * i) / 32), y + 2.24 * Math.cos((TAU * i) / 32), 73.96, i % 2 ? mint : pink, 0.13);
    for (let z of [60, 68, 76]) line([4, 4.72, z], [18, 4.72, z], cotton, 25, 0.116, 0.33);
    // Illuminated marquee and hand-painted theatre masks
    for (const side of [-1, 1]) {
      const x = 47 + side * 0.65;

      for (let y of [5.96]) line([x + side * 0.11, y, 24.65], [x + side * 0.11, y, 32.35], [amber, ice], 20, 0.12, 0);
      for (const z of [24.25, 32.75]) {
        cube(x, 3.18, z, 0.15, 4.52, 0.52, 0xffffff, 6);
        for (let j = 0; j < 11; j++) dot(x + side * 0.11, 1 + j * 0.41, z, amber, 0.135);
      }
    }
    for (let z of [19, 24, 32, 37]) {
      for (let s of [-1, 1]) {
        const x = 28 + s * 2.28;
        stick([x, 2.45, z], [x - s * 0.92, 3.51, z], 0.08, 0x76536a);
        cube(x, 2.57, z - 0.23, 0.24, 0.46, 0.23, 0xffcc72, 0, true);
      }
    }
    // New detail never narrows the original playground.
    for (let [x, z] of [
      [66, 72],
      [78, 63],
      [84, 77]
    ]) {
      for (let s of [-1, 1]) {
        for (let d of [-1, 1]) {
          cube(x + s * 3.62, 2, z + d * 1.34, 0.075, 1.4, 1.36, 0xffca78, 7, true);
          cube(x + s * 3.67, 1.28, z + d * 1.34, 0.23, 0.09, 1.71, ice);
        }

        for (let j = 0; j < 9; j++)
          stick(
            [x + s * 3.88, 4.32, z - 3.12 + j * 0.75],
            [x + s * 3.88, 3.99 - rand() * 0.42, z - 3.12 + j * 0.75],
            0.105,
            ice,
            false,
            0.009
          );
      }
      cube(x, 5, z - 3.35, 2.55, 0.82, 0.12, 0x653443);
      for (let s of [-1, 1]) cube(x + s * 0.6, 5, z - 3.45, 0.69, 0.22, 0.09, amber, 0, true, 0, s * 0.33);
    }
    for (let z of [61.76, 74.24]) {
      for (let i = 0; i < 4; i++) {
        const x = 31.5 + i * 7;
        cube(x, 6.34, z, 6.76, 2.17, 0.21, 0xb67a7b, 1);
        for (let b of [-2, 0, 2]) cube(x + b, 6.38, z + (z < 68 ? -0.135 : 0.135), 1.32, 1.59, 0.1, 0xffba72, 7, true);
      }
    }
    for (let x of [28, 35, 42, 49, 56]) {
      for (let z of [62, 74]) {
        stick([x, 4.85, z], [x, 7.7, z + (z < 68 ? 2.8 : -2.8)], 0.13, 0x95605b);
      }
    }
    // Gatehouse, carousel finial, station edging
    star(43, 6.67, 45, 0.73);
    cube(44.8, 1.62, 23.13, 1.24, 0.78, 0.06, 0xffc577, 7, true);
    for (let s of [-1, 1]) {
      line([54 + s * 3.35, 4.55, 37.1], [54 + s * 3.35, 4.55, 51.9], bulbs, 31, 0.12, 0);
      line([44.8 + s * 1.09, 2.42, 20.62], [44.8 + s * 1.09, 2.42, 23.38], bulbs, 7, 0.1, 0);
    }
    // All the pin lights share one soft circular point texture and a single draw.
    const [c, g] = cnv(64, 64),
      gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [f, v] of [
      [0, 1],
      [0.19, 1],
      [0.23, 0.75],
      [0.33, 0.19],
      [1, 0]
    ])
      gr.addColorStop(f, 'rgba(255,255,255,' + v + ')');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    const tex = texture(c);
    function stars(arr) {
      const geom = new T.BufferGeometry(),
        pos = [],
        col = [];
      for (const [x, y, z, c] of arr) {
        pos.push(x, y, z);
        const C = new T.Color(c);
        col.push(C.r, C.g, C.b);
      }
      geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geom.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      const m = new T.Points(
        geom,
        new T.PointsMaterial({
          size: 0.83,
          vertexColors: true,
          map: tex,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending
        })
      );
      objRoot.add(m);
      return m;
    }
    pulse = stars(lights.filter(a => a[2] > 53 && a[0] < 22));
    stars(lights.filter(a => !(a[2] > 53 && a[0] < 22)));
    rim = stars(Array.from({ length: 9 }, (_, j) => [70.79, 8.56 * Math.cos(j * 0.066), 8.56 * Math.sin(j * 0.066), amber]));
    rim.position.set(0, 10, 8);
    const [film, ink] = cnv(64, 128);
    ink.fillStyle = '#2b2034';
    ink.beginPath();
    ink.arc(32, 25, 19, 0, TAU);
    ink.fill();
    ink.beginPath();
    ink.moveTo(0, 128);
    ink.quadraticCurveTo(12, -45, 64, 128);
    ink.fill();
    ink.fillStyle = '#ffdc72';
    ink.fillRect(22, 22, 5, 4);
    ink.fillRect(35, 22, 5, 4);
    ghost = new T.Mesh(new T.PlaneGeometry(0.57, 1.02), new T.MeshBasicMaterial({ map: texture(film), alphaTest: 0.5 }));
    ghost.rotation.y = Math.PI;
    ghost.position.set(0.15, 1.69, 18.34);
    objRoot.add(ghost);
  }
  function peaks() {
    // A single radial height field. Rock and snow share edges below the cloud deck.
    const pos = [],
      cols = [],
      N = 320;
    function section(j) {
      const a = (TAU * (j % N)) / N,
        c = Math.cos(a),
        s = Math.sin(a),
        p = (r, y) => [13 + r * c, y, 20 + r * s];
      const edge = 1 / Math.max(Math.abs(c) / 86, Math.abs(s) / 77);
      const h = 38 + 9 * Math.sin(a * 5) + 5 * Math.cos(a * 13) + 2 * Math.sin(a * 29) + 1.1 * Math.sin(a * 81);
      const r = 215 + 5 * Math.sin(11 * a),
        cut = Math.max(0, h - 41 + 3 * Math.sin(a * 27) + 1.8 * Math.sin(a * 107));
      return [
        p(edge - 12, -4),
        p(edge + 9, 5 + 2 * Math.sin(a * 17) + Math.cos(93 * a)),
        p(141, 18 + 5 * Math.cos(7 * a) + 2 * Math.sin(21 * a) + Math.sin(62 * a)),
        p(154, 10),
        p(172, 25 + 4 * Math.sin(a * 9) + 3 * Math.sin(a * 17)),
        p(184, 16),
        p(r - 0.82 * cut, h - cut),
        p(r, h)
      ];
    }
    const palette = [0x1e2947, 0x293254, 0x252e50, 0x394268, 0x343960, 0x535884, 0xb1bde0];
    let A = section(0);
    for (let j = 1; j <= N; j++) {
      const B = section(j);
      for (let i = 0; i < palette.length; i++) {
        if (i === 6 && A[6][1] === A[7][1] && B[6][1] === B[7][1]) continue;
        const l = 1 + 0.034 * Math.tanh((A[i + 1][1] - B[i + 1][1]) * 0.7);
        const color = new T.Color(palette[i]);
        for (const v of [A[i], B[i], A[i + 1], B[i], B[i + 1], A[i + 1]]) {
          pos.push(...v);
          const a = (TAU * (v === A[i] || v === A[i + 1] ? j - 1 : j)) / N;
          const crest = v === A[i + 1] || v === B[i + 1];
          const light = 0.095 * Math.sin(a * 17 + i) + 0.064 * Math.cos(a * 32 - i) + 0.034 * Math.sin(a * 51 + i);
          const q = l * (crest ? 1 + light : 0.78 + 0.055 * Math.sin(a * 11));
          cols.push(color.r * q, color.g * q, color.b * q);
        }
      }
      A = B;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    playRoot.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })));
  }
  function atmosphere() {
    scene.fog = new T.Fog(0x504773, 22, 137);
    const [c, g] = cnv(256, 80);
    g.fillStyle = '#121228';
    g.strokeStyle = '#121228';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(6, 32);
    g.quadraticCurveTo(50, 62, 80, 36);
    g.lineTo(68, 63);
    g.lineTo(26, 60);
    g.fill();
    g.beginPath();
    g.moveTo(17, 68);
    g.lineTo(73, 68);
    g.lineTo(91, 53);
    g.stroke();
    for (let x of [132, 211]) {
      g.beginPath();
      g.ellipse(x, 35, 19, 9, -0.3, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(x - 17, 37);
      g.lineTo(x - 32, 51);
      g.moveTo(x + 10, 36);
      g.lineTo(x + 29, 42);
      g.moveTo(x + 11, 32);
      g.lineTo(x + 21, 16);
      g.lineTo(x + 32, 17);
      g.moveTo(x + 22, 14);
      g.lineTo(x + 15, 4);
      g.stroke();
    }
    sled = new T.Sprite(new T.SpriteMaterial({ map: texture(c), fog: false, transparent: true, depthWrite: false }));
    sled.scale.set(23, 7, 1);
    playRoot.add(sled);
  }
  function tick(t) {
    if (!rim || !pulse || !sled) return;
    rim.rotation.x = t * 0.36;
    pulse.material.opacity = 0.78 + 0.19 * Math.cos(TAU * (window.shipBeat?.(t) ?? t * 0.35));
    ghost.visible = t % 33 < 3;
    ghost.position.x = -0.66 + (t % 33) * 0.57;
    const d = t % 65;
    sled.visible = d < 10;
    sled.position.set(-118 + (d - 5) * 6, 131 + d, 154 + (d - 5) * 5);
  }
  return { on, visuals, paint, start, finish, peaks, atmosphere, tick, quality };
})();

// Render-only shop pieces, batched by finish with the surrounding static scenery.
// All dimensions below are local metres. Anchor to the final visual, after map scaling.
let tcLife;
function tcNewLife(root,world) {
  const scale=world.id==='tcreal'?0.66:1;
  const pos=[];
  for(const [x,z] of [[-20,-37],[22,-26],[-8,-12]])for(let i=0;i<42;i++)
    pos.push((x+2*Math.sin(i*37))*scale,0.65+3.4*((i*17)%43)/43,(z+3*Math.cos(i*19))*scale);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  const dust=new THREE.Points(geo,MAT.tcDust);
  root.add(dust);
  return {root,world,dust,time:0,ray:new THREE.Ray(),hit:new THREE.Vector3()};
}
// Pivots retain their bind position in world space until the detail meshes are batched.
function tcJoint(life,name,base,k,x,y,z,parent) {
  if(!life)return;
  const j=new THREE.Group();
  j.position.set(x,y,z).multiplyScalar(k).add(base);
  j.userData.origin=j.position.clone();
  if(parent)j.position.sub(parent.userData.origin);
  (parent||life.root).add(j);
  life[name]=j;
  return j;
}
function tcBind(out,start,j) {
  if(j)for(let i=start;i<out.length;i++)out[i].tcJoint ||= j;
}
function tcLook(life,j,id,range) {
  if(!j)return;
  const eye=j.userData.origin;
  j.look={next:0,until:-1,yaw:0,pitch:0,range,boxes:life.world.prims
    .filter(q=>q.owner!==id && q.aabb)
    .map(q=>new THREE.Box3(new THREE.Vector3().copy(q.aabb.min),new THREE.Vector3().copy(q.aabb.max)))
    .filter(box=>box.distanceToPoint(eye)<range)};
}
function tcLifeTick(life,dt,p,rc) {
  const t=life.time+=dt;
  life.dust.position.set(0.15*Math.sin(t*0.44),0.08*Math.sin(t*0.73),0.13*Math.cos(t*0.29));
  if(life.fan)life.fan.rotation.z=t*1.65;
  for(const j of [life.goose,life.pilot]){
    if(!j)continue;
    const bird=j===life.goose, a=j.look, eye=j.userData.origin;
    if(t>=a.next){
      a.next=t+0.065;
      const ray=life.ray;
      ray.origin.copy(eye);
      ray.direction.subVectors(p,eye);
      const d=ray.direction.length();
      if(d>0.05 && d<a.range){
        const {x,y,z}=ray.direction.normalize();
        const yaw=bird?Math.atan2(-z,x):Math.atan2(-x,-z);
        if(Math.abs(yaw)<(bird?2.84:1.7) && !a.boxes.some(box=>
          ray.intersectBox(box,life.hit) && life.hit.distanceTo(eye)<d)){
          a.until=t+0.48;
          a.yaw=THREE.MathUtils.clamp(yaw,bird?-1.95:-0.54,bird?1.95:0.54);
          a.pitch=THREE.MathUtils.clamp(Math.asin(y),bird?-0.49:-0.23,bird?0.81:0.35);
        }
      }
    }
    const idle=t>a.until, k=1-Math.exp(-dt*(idle?3:bird?12:5));
    const yaw=idle?(bird?0.27:0.04)*Math.sin(t*1.31):a.yaw;
    const pitch=idle?0.035*Math.sin(t*2.4):a.pitch;
    j.rotation.order=bird?'YZX':'YXZ';
    j.rotation.y+=THREE.MathUtils.clamp((yaw-j.rotation.y)*k,-6*dt,6*dt);
    const axis=bird?'z':'x';
    j.rotation[axis]+=(pitch-j.rotation[axis])*k;
  }
  if(life.eyes)life.eyes.scale.y=Math.min(1,0.04+Math.abs(t%4.73-3.4)*13);
  if(life.chest){
    life.chest.scale.y=1+0.006*Math.sin(t*1.82);
    life.left.rotation.set((rc.thr*2-1)*0.38,0,rc.yaw*0.36);
    life.right.rotation.set(rc.pitch*0.38,0,rc.roll*0.36);
  }
}
function tcVent(o,life){
  const out=o.vis.slice(), real=life.world.id==='tcreal', k=real?0.66:1;
  const base={x:-14.4*k,y:real?4.46:5.55,z:-40*k};
  const {box,put,rod}=tcDetailKit(out,base,k);
  box(0x475053,0,0,0.022,1.36,1.36,0.044);
  rod(0x20272a,[0,0,0.045],[0,0,0.06],0.613,0.613,32);
  for(const r of [0.21,0.396,0.61])put(new THREE.TorusGeometry(r,0.012,5,36),0x95948a,0,0,0.155);
  for(let i=0;i<4;i++)box(0x666965,0,0,0.16,1.23,0.017,0.015,0,0,i*Math.PI/4);
  rod(0x88897e,[0,0,0.08],[0,0,0.18],0.12);
  for(let i=0;i<2;i++)rod(0x676b67,[0.68,0.5-i*0.09,0.046],[5,0.5-i*0.09,0.046],0.027);
  const start=out.length;
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    box(0x85877e,0.315*Math.cos(a),0.315*Math.sin(a),0.104,0.49,0.138,0.024,0,0,a+0.2);
  }
  tcBind(out,start,tcJoint(life,'fan',base,k,0,0,0.104));
  return out;
}

function tcDetailKit(out, origin, scale = 1, yaw = 0) {
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), yaw);
  function put(geo, finish, x,y,z, rotation) {
    const painted = typeof finish === 'number';
    if (painted) {
      const color = new THREE.Color(finish), n = geo.attributes.position.count;
      const a = new Float32Array(n*3);
      for (let i=0;i<n;i++) color.toArray(a,3*i);
      geo.setAttribute('color',new THREE.BufferAttribute(a,3));
    }
    const mat = painted ? 'tcPaintedTrim' : finish;
    const mesh = new THREE.Mesh(geo,MAT[mat]);
    mesh.position.set(x,y,z).multiplyScalar(scale).applyQuaternion(turn).add(origin);
    mesh.scale.setScalar(scale);
    if (rotation) mesh.rotation.set(...rotation,'YXZ');
    mesh.quaternion.premultiply(turn);
    out.push({rev:mesh,mat,c:mesh.position,shape:'tcDetail',noShadow:true});
    return mesh;
  }
  const box=(m,x,y,z,w,h,d,...r)=>put(new THREE.BoxGeometry(w,h,d),m,x,y,z,r.length?r:null);
  const oval=(m,x,y,z,w,h,d,angle=0,n=10)=>{
    const geo=new THREE.SphereGeometry(1,n,Math.max(5,n>>1));
    geo.scale(w,h,d);
    return put(geo,m,x,y,z,[0,0,angle]);
  };
  function rod(m,a,b,r,tip=r,n=8) {
    const dir=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const geo=new THREE.CylinderGeometry(tip,r,dir.length(),r < 0.03 ? Math.min(n,5) : n);
    const mesh=put(geo,m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    mesh.quaternion.multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));
    return mesh;
  }
  function path(m,points,r,steps=12){
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    put(new THREE.TubeGeometry(curve,steps,r,r < 0.02 ? 4 : 6,false),m,0,0,0);
  }
  function cut(m,points,z,depth,bevel=0.006) {
    const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(...p)));
    shape.closePath();
    const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:!!bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
    if(typeof m==='string'){
      const p=g.attributes.position,uv=g.attributes.uv;
      for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)*0.77,p.getY(i)*0.77);
    }
    put(g,m,0,0,z-depth/2);
  }
  // Elliptical garment sections, with the grain running continuously down the torso.
  function form(m,rows,n=16){
    const p=[],uv=[],idx=[];
    for(let j=0;j<rows.length;j++){
      const [y,rx,rz,x=0,z=0]=rows[j];
      for(let i=0;i<=n;i++){
        const a=2*Math.PI*i/n,k=j*(n+1)+i;
        p.push(x+rx*Math.sin(a),y,z+rz*Math.cos(a));
        uv.push(i/n*1.8,y*1.5);
        if(i<n&&j)idx.push(k-n-1,k-n,k,k-n,k+1,k);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();put(g,m,0,0,0);
  }
  return {put,box,oval,rod,path,cut,form};
}

function tcPilotDetails(o,life) {
  const out=[], leg=o.vis[0], k=leg.r/0.075;
  const base={x:(leg.a.x+o.vis[1].a.x)/2,y:leg.a.y-0.1*k,z:leg.a.z};
  const {box,oval,rod,path,form}=tcDetailKit(out,base,k);
  const black=0x191d21, denim=0x303942, leather=0x965c31, skin=0xd59b72, red=0x882729, metal=0x939ca0;
  for(const s of [-1,1]){
    const x=0.342*s;
    box(black,x,0.022,-0.045,0.145,0.041,0.292,0,-s*0.1,0);
    oval(leather,x,0.078,-0.056,0.078,0.063,0.15);
    rod(leather,[x,0.065,0],[s*0.32,0.195,0],0.078,0.072);
    for(let i=0;i<3;i++)box(0x482b20,x,0.135+i*0.014,-0.091+i*0.011,0.09,0.009,0.012);
    form(denim,[[0.13,0.085,0.092,s*0.326],[0.19,0.09,0.093,s*0.316],
      [0.23,0.076,0.085,s*0.30],[0.47,0.083,0.1,s*0.24,-0.023],
      [0.53,0.088,0.106,s*0.22,-0.019],[0.79,0.109,0.119,s*0.145],[0.96,0.116,0.128,s*0.105]],10);
    box(0x232c35,s*0.244,0.688,0,0.026,0.143,0.144);
    box(0x424b51,s*0.252,0.738,0,0.029,0.043,0.15);
  }
  oval(denim,0,0.91,0,0.219,0.117,0.132);
  const waist=out.length, chest=tcJoint(life,'chest',base,k,0,0.91,0);
  form('tcPlaid',[[0.865,0.216,0.147],[0.91,0.226,0.155],[1.01,0.195,0.138],
    [1.13,0.208,0.144],[1.37,0.235,0.15],[1.463,0.243,0.129],[1.505,0.178,0.105],[1.536,0.076,0.077]]);
  box(red,0,1.224,-0.149,0.028,0.555,0.011);
  for(let i=0;i<6;i++)oval(0xc6a275,0,0.963+i*0.091,-0.158,0.006,0.006,0.004);
  rod(skin,[0,1.47,0],[0,1.64,0],0.074);
  const face=out.length, head=tcJoint(life,'pilot',base,k,0,1.58,0,chest);
  tcLook(life,head,o.id,8);
  form(skin,[[1.566,0.047,0.056,0,-0.04],[1.60,0.082,0.088,0,-0.023],
    [1.685,0.108,0.109],[1.76,0.105,0.112],[1.825,0.074,0.078],[1.841,0.004,0.006]]);
  oval(0xb7884d,0,1.777,0.027,0.117,0.085,0.113,0,14);
  oval(0xbb855b,0,1.602,-0.047,0.079,0.044,0.069);
  oval(skin,0,1.661,-0.112,0.022,0.03,0.023);
  box(0x693d31,0,1.625,-0.119,0.037,0.006,0.004);
  rod(black,[0,1.707,0],[0,1.749,0],0.122,0.12,16);
  box(black,0,1.714,-0.114,0.241,0.093,0.093);
  box(0x3a4045,0,1.723,-0.163,0.206,0.066,0.016);
  tcBind(out,face,head);
  box(black,0,1.151,-0.351,0.224,0.12,0.087,0.53,0,0);
  box(0x527679,0,1.134,-0.404,0.069,0.037,0.009,0.53,0,0);
  for(const s of [-1,1]){
    oval(skin,s*0.104,1.678,0.009,0.021,0.034,0.024);
    tcBind(out,out.length-1,head);
    box(red,s*0.062,1.49,-0.086,0.065,0.111,0.033,0.47,0,-s*0.53);
    box(0x632022,s*0.118,1.345,-0.132,0.102,0.098,0.017,0,-s*0.45,0);
    box(red,s*0.118,1.39,-0.14,0.106,0.028,0.018,0,-s*0.45,0);
    oval('tcPlaid',s*0.232,1.419,0,0.083,0.094,0.095);
    rod('tcPlaid',[s*0.235,1.43,0],[s*0.268,1.17,-0.066],0.081,0.069,12);
    oval('tcPlaid',s*0.268,1.17,-0.066,0.067,0.069,0.07);
    rod('tcPlaid',[s*0.27,1.17,-0.066],[s*0.17,1.164,-0.26],0.07,0.054,12);
    rod(red,[s*0.188,1.164,-0.228],[s*0.163,1.164,-0.272],0.058,0.055);
    oval(skin,s*0.131,1.159,-0.308,0.053,0.047,0.076);
    rod(skin,[s*0.113,1.192,-0.333],[s*0.066,1.213,-0.36],0.018,0.014);
    oval(0x0f1318,s*0.064,1.181,-0.38,0.035,0.031,0.021);
    rod(metal,[s*0.064,1.18,-0.38],[s*0.064,1.214,-0.395],0.007);
    oval(0xb55b36,s*0.064,1.214,-0.395,0.01,0.006,0.01);
    tcBind(out,out.length-2,tcJoint(life,s<0?'left':'right',base,k,s*0.064,1.18,-0.38,chest));
    rod(black,[s*0.083,1.755,-0.12],[s*0.111,1.82,-0.14],0.009);
    oval(black,s*0.111,1.82,-0.14,0.018,0.014,0.018);
    box(0x111921,s*0.062,1.722,-0.174,0.062,0.036,0.008);
    tcBind(out,out.length-3,head);
    path(black,[[s*0.084,1.51,-0.061],[s*0.062,1.36,-0.166],[0,1.194,-0.35]],0.009,5);
  }
  tcBind(out,waist,chest);
  return out;
}
function tcGooseDetails(o,life) {
  const out=[], body=o.vis[0], k=body.r/0.2;
  const {oval,rod,path}=tcDetailKit(out,{x:body.c.x,y:body.c.y-0.3*k,z:body.c.z},k);
  const ink=0x191c20, white=0xeee8d9;
  oval(white,-0.035,0.267,0,0.246,0.136,0.143,-0.05,16);
  oval(0x947c62,0.005,0.324,0,0.244,0.152,0.151,0.12,16);
  oval(ink,-0.242,0.328,0,0.126,0.035,0.101,-0.18);
  oval(ink,0.164,0.418,0,0.085,0.093,0.084,0.33);
  path(ink,[[0.157,0.424,0],[0.206,0.535,0],[0.219,0.665,0]],0.051,9);
  oval(ink,0.219,0.665,0,0.052,0.052,0.052);
  const base={x:body.c.x,y:body.c.y-0.3*k,z:body.c.z};
  const face=out.length,head=tcJoint(life,'goose',base,k,0.219,0.665,0);
  const eyes=tcJoint(life,'eyes',base,k,0.324,0.795,0,head);
  tcLook(life,head,o.id,6);
  path(ink,[[0.219,0.665,0],[0.26,0.754,0],[0.304,0.774,0]],0.051,7);
  oval(ink,0.293,0.776,0,0.084,0.075,0.067,0.05,16);
  oval(ink,0.389,0.772,0,0.065,0.022,0.033,-0.07);
  oval(0x402622,0.39,0.751,0,0.059,0.005,0.026,-0.1);
  oval(ink,0.384,0.744,0,0.058,0.01,0.025,-0.11);
  tcBind(out,face,head);
  for(const s of [-1,1]){
    oval(white,0.276,0.748,s*0.055,0.053,0.028,0.016,0.25,14);
    oval(white,0.256,0.729,s*0.031,0.032,0.025,0.027);
    tcBind(out,out.length-2,head);
    oval(0x986d37,0.324,0.795,s*0.06,0.014,0.014,0.007);
    oval(0x090a0c,0.324,0.795,s*0.065,0.011,0.011,0.005);
    oval(white,0.328,0.799,s*0.07,0.0036,0.0036,0.002);
    tcBind(out,out.length-3,eyes);
    oval(0x594b3e,-0.067,0.351,s*0.109,0.227,0.105,0.056,0.07,14);
    for(let j=0;j<5;j++){
      const x=-0.196+j*0.049,y=0.318+0.011*j, side=0.152+0.017*Math.sin(j*0.68);
      oval(0xba9a72,x,y,s*side,0.081,0.029,0.009,0.64,8);
      oval(j%2?0x645041:0x75604a,x+0.01,y+0.005,s*(side+0.005),0.072,0.026,0.009,0.64,8);
    }
    rod(ink,[0.005,0.18,s*0.073],[-0.023,0.079,s*0.073],0.018,0.012);
    rod(ink,[-0.023,0.079,s*0.073],[0.002,0.018,s*0.073],0.013);
    oval(ink,0.04,0.014,s*0.073,0.071,0.012,0.039);
    for(let j=-1;j<=1;j++)rod(ink,[0,0.015,s*0.073],[0.119-Math.abs(j)*0.015,0.01,s*0.073+j*0.037],0.009,0.004,5);
  }
  return out;
}

function tcMooseDetails(o) {
  const out=[], body=o.vis[0],k=body.h.x/1.1;
  const {cut,box,oval}=tcDetailKit(out,{x:body.c.x,y:body.c.y-1.75*k,z:body.c.z},k,body.euler[1]);
  const dark=0x553124, hoof=0x37251e;
  box('tcCrate',0,0.022,0,2.4,0.044,0.6);
  for(const x of [-0.92,-0.62,0.62,0.92]){
    const q=x<0?-1:1;
    cut(x*q>0.8?'tcCrate2':dark,[[x-0.114,1.51],[x-0.084,0.94],[x-0.068+q*0.045,0.74],
      [x-0.055,0.11],[x+0.06,0.11],[x+0.063+q*0.05,0.76],[x+0.127,1.51]],q*0.003,0.051);
    cut(hoof,[[x-0.065,0.18],[x-0.072,0.05],[x+0.139,0.05],[x+0.116,0.106],[x+0.053,0.18]],0,0.061);
  }
  cut('tcCrate2',[[-1.16,1.88],[-1.1,2.05],[-0.94,2.16],[-0.69,2.18],[-0.27,2.13],
    [0.19,2.21],[0.48,2.31],[0.75,2.34],[1.015,2.24],[1.22,2.39],[1.43,2.38],
    [1.61,2.305],[1.85,2.18],[1.927,2.03],[1.892,1.94],[1.76,1.908],[1.57,1.972],
    [1.46,1.94],[1.29,1.99],[1.176,1.961],[1.14,1.76],[1.065,1.817],[0.993,1.51],
    [0.874,1.36],[0.568,1.32],[0.31,1.36],[-0.23,1.32],[-0.58,1.37],[-0.928,1.32],
    [-1.058,1.46],[-1.128,1.73],[-1.2,1.67]],0,0.063,0.012);
  // Two palmate plywood cutouts with staggered tines and exposed dark edges.
  for(const s of [-1,1]){
    const antler=[[1.32,2.31],[1.28,2.52],[1.05,2.65],[0.986,2.815],[1.11,2.743],
      [1.15,2.932],[1.24,2.77],[1.33,2.94],[1.4,2.765],[1.53,2.956],[1.55,2.792],
      [1.7,2.921],[1.67,2.731],[1.87,2.828],[1.795,2.656],[1.608,2.568],[1.424,2.539],[1.39,2.325]];
    cut('tcCrate',antler.map(([x,y])=>[x+s*0.065*(y-2.31),y+s*0.027]),s*0.028,0.026);
    cut(dark,[[1.205,2.29],[1.015,2.456],[1.12,2.46],[1.302,2.356]],s*0.041,0.011);
    cut(dark,[[1.64,2.015],[1.72,2.138],[1.866,2.13],[1.902,2.037],[1.86,1.965],[1.745,1.955]],s*0.041,0.01);
    oval(hoof,1.824,2.077,s*0.053,0.031,0.02,0.009);
    oval(0xf2cf92,1.467,2.237,s*0.04,0.052,0.044,0.01);
    oval(0x201c16,1.476,2.238,s*0.049,0.033,0.035,0.009);
    oval(0xffffff,1.487,2.249,s*0.058,0.009,0.009,0.003);
    for(const x of [-0.9,-0.61,0.61,0.9])oval(0x735337,x,1.448,s*0.046,0.024,0.024,0.006);
  }
  return out;
}

function tcStones(o) {
  const out=[], discs=o.vis.filter(v=>v.shape==='disc' && v.mat==='tcStone');
  for(let i=0;i<o.vis.length;i++){
    const v=o.vis[i];
    if(!discs.includes(v)){out.push(v);continue;}
    const grip=o.vis[++i],j=discs.indexOf(v),c={...v.c};
    // The office's two sample stones share one patch of ice. Stagger just their displays.
    if(o.name==='Curling Club Office' && j<2)c.x+=(j?1:-1)*0.142;
    const {put,rod,path}=tcDetailKit(out,{x:c.x,y:c.y-v.th,z:c.z},v.r/0.14,grip.euler[1]+j*0.34);
    const lathe=(mat,profile)=>put(new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),20),mat,0,0,0);
    const handle=grip.mat==='tcRed'?0xc32a21:0xffb90d;
    lathe('tcPolishedStone',[[0,0.012],[0.091,0.012],[0.114,0.02],[0.132,0.039],[0.14,0.059],
      [0.14,0.087],[0.136,0.096],[0.126,0.113],[0.11,0.124],[0.084,0.13],[0,0.13]]);
    lathe(0x9e9c95,[[0.14,0.055],[0.141,0.06],[0.141,0.082],[0.14,0.086]]);
    rod(handle,[0,0.127,0],[0,0.138,0],0.086,0.072,20);
    path(handle,[[0.047,0.135,0],[0.056,0.157,0],[0.041,0.179,0],[-0.02,0.18,0],[-0.072,0.174,0]],0.014,10);
    rod(0x232833,[-0.074,0.174,0],[-0.065,0.175,0],0.0145);
    rod(0xe1ded6,[0,0.139,0],[0,0.142,0],0.011);
  }
  return out;
}

// One grey occlusion map shared across the concrete zones. Draw in metres, with the
// north edge at the top of the canvas. No per-frame shadow pass for small footprints.
function tcWearMap(shop) {
  const k=shop.id==='tcreal'?0.66:1;
  const [canvas,g]=cnv(1536,1536), density=24/k;
  g.fillStyle='#fff';g.fillRect(0,0,1536,1536);
  g.setTransform(density,0,0,density,32*24,40*24);
  function stain(x,z,w,h,alpha) {
    g.save();g.translate(x,z);g.scale(w,h);
    const fade=g.createRadialGradient(0,0,0,0,0,1);
    fade.addColorStop(0,'rgba(0,0,0,'+alpha+')');
    fade.addColorStop(0.48,'rgba(0,0,0,'+alpha*0.64+')');
    fade.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=fade;g.fillRect(-1,-1,2,2);g.restore();
  }
  for(const o of shop.objs){
    if(!o.vis.length || o.kind==='gap' || o.name==='Map Edge')continue;
    for(const p of o.prims){
      const b=p.aabb;
      if(!b || b.min.y>0.22 || b.max.y<0.09)continue;
      const x=(b.min.x+b.max.x)/2,z=(b.min.z+b.max.z)/2,a=(b.max.x-b.min.x)/2,d=(b.max.z-b.min.z)/2;
      if(a>2.8&&d>2.8)continue;
      const wall=o.kind==='wall';
      stain(x,z,a*1.45+0.34,d*1.45+0.34,wall?0.48:0.39);
      stain(x,z,a*1.24+0.12,d*1.24+0.12,0.44);
    }
    if(['Assembly Bench','Rolling Cart','Forklift','Table Saw','Cut Table','Rack Run','Pallet Rack'].includes(o.name)){
      const t=o.vis[0];
      if(t.h && t.h.x)stain(t.c.x,t.c.z,t.h.x*1.35+0.25,t.h.z*1.35+0.25,0.43);
    }
  }
  let seed=1907;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  g.scale(k,k);
  // Repeated reversals out of the loading bay. Skips and feathered parallel tread.
  for(let pass=0;pass<5;pass++) for(const side of [-1,1]){
    const x=-20+side*0.44+(pass-2)*0.12;
    for(let j=0;j<4;j++){
      const u=x+j*0.029;
      g.setLineDash([0.1+r()*1.1,0.04+r()*0.3]);
      g.strokeStyle='rgba(0,0,0,'+(0.06+r()*0.13)+')';g.lineWidth=0.045;
      g.beginPath();g.moveTo(u,-40);
      g.bezierCurveTo(u,-37,u+0.1,-34,u-0.37,-31);
      if(pass<3)g.bezierCurveTo(u-0.9,-27,u-5.7,-29+side*0.43,-26.7,-27+side*0.43);
      else g.bezierCurveTo(u-0.9,-24,u+0.8,-24,u+0.7,-20);
      g.stroke();
    }
  }
  g.setLineDash([]);
  for(const [x,z] of [[-17.2,-34],[-21.8,-33],[-9,-13],[26,-28],[20.5,-24],[9,-11],[-14,-16]]){
    for(let i=0;i<24;i++)stain(x+3*r()-1.5,z+3*r()-1.5,0.12+0.53*r(),0.07+0.27*r(),0.07+r()*0.17);
    for(let i=0;i<9;i++){
      g.strokeStyle='rgba(0,0,0,.22)';g.lineWidth=0.03+0.03*r();
      g.beginPath();g.moveTo(x+r(),z+r());g.lineTo(x+r(),z+r());g.stroke();
    }
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.flipY=false;texture.channel=1;texture.anisotropy=4;
  return texture;
}

function tcShopVisuals(o,life) {
  if(!o.vis.length)return o.vis;
  if(life && o.name==='North Wall' && !life.fan)return tcVent(o,life);
  if(o.name==='Flammables Cabinet'){
    const out=o.vis.slice();
    for(const v of o.vis)if(v.shape==='box'){
      const {box}=tcDetailKit(out,{...v.c,z:v.c.z-v.h.z});
      const w=v.h.x;
      for(const side of [-1,1]){
        box(0x777e78,side*w*0.49,0,-0.002,w*0.96,1.72,0.004);
        box(0x343b39,side*w*0.12,-0.04,-0.016,0.024,0.17,0.032);
        for(let i=0;i<5;i++)box(0x39413e,side*w*0.49,-0.68+i*0.034,-0.005,w*0.57,0.013,0.002);
        for(const y of [-0.62,0.62])box(0x535b5b,side*w*0.94,y,-0.008,0.021,0.13,0.011);
      }
    }
    return out;
  }
  if(o.kind==='pilot' && o.vis[0].mat==='tcBlack' && o.vis[1]?.a)return tcPilotDetails(o,life);
  if(o.goose && o.vis[0].c)return tcGooseDetails(o,life);
  if(o.name==='Plywood Moose' && o.vis[0].h)return tcMooseDetails(o);
  if(o.name==='Curling Sheet'||o.name==='Curling Club Office')return tcStones(o);
  if(o.name==='Wall Stripes' && o.vis.length){
    const out=o.vis.slice();
    for(const v of o.vis){
      if(v.mat!=='tcWhite'||v.h.x<3||v.c.x<10)continue;
      const k=v.h.x/8.34;
      const {box,rod}=tcDetailKit(out,{x:v.c.x-4.5*k,y:1.87,z:v.c.z+0.025});
      box('tcToolWall',0,0,0,4.12*k,1.55,0.032);
      for(const y of [-0.79,0.79])box(0x62422c,0,y,0.009,4.17*k,0.049,0.075);
      rod(0x484f50,[-1.83*k,-0.82,0.054],[1.83*k,-0.82,0.054],0.021);
    }
    return out;
  }
  const base=tcFittings(o);
  if(!['Assembly Bench','Shop Cabinet','Rolling Cart','Shop Column','Roof Beam','Strip Light','Dust Duct','Lumber Rack','CNC Machine','Table Saw','Edge Bander'].includes(o.name))return base;
  const out=base===o.vis?base.slice():base;
  const steel=0x768084,iron=0x343a39,cream=0xe8d7a9,amber=0xe7a52d,red=0xa02c21;
  const first=o.vis[0];
  if(o.name==='Assembly Bench'||o.name==='Rolling Cart'){
    const {c,h}=first,turn=h.z>h.x, d=Math.min(h.x,h.z);
    const {box,rod}=tcDetailKit(out,{x:c.x,y:c.y+h.y,z:c.z},Math.min(1,d/0.56,Math.max(h.x,h.z)/1.2),first.euler[1]+(turn?Math.PI/2:0));
    const drawer=o.name==='Assembly Bench' && (first.mat==='tcWhite'||(c.x>0 && c.z<-5 && !turn)||c.x<0&&c.x>-4&&c.z>-2);
    if(drawer){
      // An unfinished shallow dovetail drawer held flat by two F clamps.
      box('tcCrate2',0,0.014,0,1.12,0.026,0.68);
      for(const s of [-1,1]){
        box('tcCrate',s*0.54,0.101,0,0.037,0.17,0.675);
        box('tcCrate',0,0.101,s*0.322,1.05,0.17,0.032);
        for(let j=0;j<3;j++)for(const q of [-1,1])
          box(0x93633d,s*0.54,0.055+j*0.052,q*0.34,0.035,0.023,0.009);
        box(steel,s*0.43,0.199,0,0.025,0.026,0.874);
        for(const q of [-1,1])box(red,s*0.43,0.152,q*0.362,0.044,0.136,0.045);
        rod(iron,[s*0.43,0.143,0.37],[s*0.43,0.143,0.52],0.014);
        rod(red,[s*0.43,0.143,0.46],[s*0.43,0.143,0.55],0.028);
      }
      rod(0x48666b,[-0.83,0,-0.22],[-0.83,0.119,-0.22],0.052,0.059,14);
      rod(0x38261d,[-0.83,0.119,-0.22],[-0.83,0.12,-0.22],0.051,0.051,14);
      for(const h of [0.032,0.09])box(0x48666b,-0.90,h,-0.22,0.058,0.012,0.013);
      box(0x48666b,-0.928,0.061,-0.22,0.012,0.068,0.013);
      box('tcSketch',0.81,0.005,-0.1,0.33,0.008,0.42,0,0.12,0);
      box(0xd8981a,0.755,0.018,-0.06,0.012,0.012,0.22,0,-0.22,0);
    }else{
      const end=o.name==='Rolling Cart'?0.12:(c.x<-6&&c.z<-9?0.71:-0.71);
      for(let i=0;i<4;i++)
        box(i%2?'tcCrate':'tcCrate2',end+i*0.012,0.017+i*0.034,0.09,0.79-i*0.069,0.032,0.205,0,0.045*i-0.04,0);
      box(amber,end,0.18,0.07,0.115,0.082,0.085);
      box(iron,end,0.181,0.114,0.061,0.044,0.009);
      if(o.name==='Rolling Cart'){
        rod(cream,[-0.55,0.01,0],[-0.55,0.17,0],0.064,0.073,12);
        rod(iron,[-0.55,0.17,0],[-0.55,0.185,0],0.078,0.073,12);
        rod(red,[-0.55,0.051,0],[-0.55,0.109,0],0.07,0.072,12);
      }
    }
    // Fine residue is paint on the bench. Keep the usable air below the top clear.
    for(let i=0;i<9;i++)box(i%2?0xaf7840:0xe2b679,Math.sin(i*4+c.x)*0.71,0.004,0.39+Math.cos(i)*0.09,0.05,0.005,0.013,0,i,0);
  }
  if(o.name==='Shop Cabinet')for(const v of o.vis){
    if(v.mat!=='tcCrate')continue;
    const {box}=tcDetailKit(out,v.c,1,v.euler[1]);
    const a=v.h.x,d=v.h.z;
    for(let j=0;j<4;j++){
      const y=-0.76+j*0.51;
      box(iron,0,y,-d-0.007,1.90*a,0.486,0.012);
      box(j===2?'tcCrate2':'tcCrate',0,y,-d-0.019,1.86*a,0.465,0.017);
      box(steel,0,y+0.12,-d-0.046,0.37*a,0.028,0.049);
      box(cream,a*0.61,y+0.12,-d-0.03,0.31*a,0.066,0.006);
    }
  }
  if(o.name==='Shop Column')for(const v of o.vis){
    if(!v.a)continue;
    const {rod,box,path}=tcDetailKit(out,v.a);
    rod(steel,[0.111,0.12,0.09],[0.111,v.b.y-0.12,0.09],0.018);
    box(iron,0.111,1.32,0.105,0.158,0.255,0.092);
    box(amber,0.111,1.35,0.155,0.099,0.114,0.012);
    box(red,0.111,1.35,0.17,0.049,0.059,0.025);
    for(const y of [0.14,0.35,0.56])rod(amber,[0,y,0],[0,y+0.105,0],0.135,0.135,12);
    path(iron,[[0.15,1.21,0.115],[0.163,0.93,0.105],[0.12,0.82,0.124],[0.05,1.20,0.13]],0.014,8);
  }
  if(o.name==='Roof Beam'){
    const {box,rod,path}=tcDetailKit(out,first.c,1,first.euler[1]);
    const dz=first.h.z-0.15, ht=first.h.y;
    for(const s of [-1,1]){
      rod(s<0?steel:iron,[s*(first.h.x+0.024),ht*0.4,-dz],[s*(first.h.x+0.024),ht*0.4,dz],0.022);
      for(let i=1;i<7;i++)box(0x883730,s*(first.h.x+0.02),0,dz*(i/3-1),0.062,ht*1.92,0.098);
    }
    if(ht>0.12)for(const z of [-0.4*dz,0.55*dz])
      path(0x261f1a,[[0.13,0.09,z-1],[0.139,-0.086,z-0.53],[0.135,-0.13,z+0.19],[0.13,0.09,z+1]],0.016,8);
  }
  if(o.name==='Strip Light')for(const v of o.vis){
    const {box}=tcDetailKit(out,v.c,1,v.euler[1]);
    box(steel,0,v.h.y+0.022,0,2*v.h.x+0.04,0.044,2*v.h.z+0.044);
    for(const s of [-1,1])box(iron,0,0,s*v.h.z,2*v.h.x+0.018,2*v.h.y+0.009,0.047);
  }
  if(o.name==='Dust Duct')for(const v of o.vis){
    if(!v.a||v.mat!=='tcDuct')continue;
    const {rod}=tcDetailKit(out,v.a);
    const delta=[v.b.x-v.a.x,v.b.y-v.a.y,v.b.z-v.a.z];
    for(let i=1;i<6;i++)rod(steel,delta.map(n=>n*(i/6-0.004)),delta.map(n=>n*(i/6+0.004)),v.r+0.012,v.r+0.012,12);
  }
  if(['Lumber Rack','CNC Machine','Table Saw','Edge Bander'].includes(o.name)){
    const c=first.c;
    for(const side of [-1,1]){
      const x=c.x+side*first.h.x, z=c.z+(side<0?0.36:-0.32);
      out.push({shape:'sign',c:{x,y:0.009,z},w:1.44,h:0.86,rx:-Math.PI/2,ry:side*1.27,mat:'tcSawdust',decal:1,noShadow:true});
    }
  }
  return out;
}

// Fit an inside angle across perpendicular wall faces after layout edits and real-size scaling.
function tcCorners(objects) {
  const walls = [];
  for (const o of objects) {
    const n = o.wallNormal;
    if (!n || Math.abs(n.x) + Math.abs(n.z) !== 1) continue;
    for (const v of o.vis) if (v.mat === 'tcWall' && v.shape === 'box' && !v.euler.some(Boolean))
      walls.push({o, n, c:v.c, h:v.h});
  }
  const joints = new Map();
  for (const a of walls) for (const b of walls) {
    if (!a.n.x || !b.n.z) continue;
    const x = a.c.x + a.n.x * a.h.x, z = b.c.z + b.n.z * b.h.z;
    if (Math.abs(x + a.n.x * 0.04 - b.c.x) > b.h.x || Math.abs(z + b.n.z * 0.04 - a.c.z) > a.h.z) continue;
    const lo = Math.max(a.c.y - a.h.y, b.c.y - b.h.y), hi = Math.min(a.c.y + a.h.y, b.c.y + b.h.y);
    if (hi - lo < 0.1) continue;
    if (!joints.has(a.o)) joints.set(a.o, []);
    for (const [dx,dz] of [[0.035,0.004],[0.004,0.035]]) {
      joints.get(a.o).push({shape:'box', mat:'tcCorner', euler:[0,0,0], noShadow:true,
        c:{x:x+a.n.x*(dx/2-0.002), y:(lo+hi)/2, z:z+b.n.z*(dz/2-0.002)},
        h:{x:dx/2+0.002, y:(hi-lo)/2, z:dz/2+0.002}});
    }
  }
  return joints;
}

// Dress the final, scaled visual boxes. Never append to the map or to the editor's collision objects.
function tcFittings(o) {
  if (!/^(Pallet Rack|Rack Run|Rack Corner|Dip Rack|Rack Beam|Corner Rack Shelf|Lumber Rack|Assembly Bench|Bench Clutter|CNC Machine|Table Saw|Edge Bander)$/.test(o.name)) return o.vis;
  const parts = o.vis.slice();
  const box = (mat,x,y,z,w,h,d,skin=false) => parts.push({
    shape:'box', mat, c:{x,y,z}, h:{x:w/2,y:h/2,z:d/2}, euler:[0,0,0], skin, noShadow:true
  });
  const roller = (mat,x,y,z,length,r) => parts.push({
    shape:'pipe', mat, a:{x:x-length/2,y,z}, b:{x:x+length/2,y,z}, r, noShadow:true
  });
  const rack = ['Pallet Rack','Rack Run','Rack Corner','Dip Rack','Rack Beam','Corner Rack Shelf','Lumber Rack'].includes(o.name);
  for (const [i,v] of o.vis.entries()) {
    if (v.shape !== 'box' || v.euler[0] || v.euler[2] || (!rack && v.euler[1])) continue;
    const start = parts.length;
    const {x,y,z}=v.c, {x:a,y:b,z:d}=v.h;
    const wrap = mat => { parts[i] = {...v,mat,skin:true}; };
    if (rack) {
      if (b>1 && a<0.08 && d<=0.1 && ['tcBlue','tcTeal'].includes(v.mat)) {
        // Butt the three sections together so distant faces never compete for depth.
        parts[i]={...v,mat:'tcPost',skin:true,c:{x,y:y+0.145,z},h:{x:a,y:b-0.145,z:d}};
        box('tcSticker',x,y-b+0.173,z,2*a+0.009,0.234,2*d+0.009);
        box('tcBlack',x,y-b+0.028,z,2*a+0.012,0.056,2*d+0.012);
      } else if (v.mat==='tcRackRed' || (v.mat==='tcTeal' && a>1)) {
        for(const s of [-1,1]) {
          box('tcWhite',x-a*0.58,y,z+s*(d+0.002),0.18,0.064,0.004);
          box('tcBlack',x-a*0.58,y,z+s*(d+0.005),0.11,0.019,0.003);
        }
        if (d>0.25) box('tcPallet',x,y+b,z,1.94*a,0.008,1.92*d);
      } else if (v.mat==='tcCrate' && a>0.45 && d>0.23) {
        for(const side of [-1,1])box('tcBlack',x+side*a*0.65,y,z,0.036,2*b+0.006,2*d+0.006);
      } else if (v.mat==='tcCard' && a>0.12 && d>0.12) {
        if(i%3===1 && a>0.35){
          box('tcCrate2',x,y+b+0.003,z,a*1.91,0.005,d*1.85);
          for(const side of [-1,1]){
            box('tcCard',x+side*a*0.81,y+b+0.077,z,a*0.44,0.009,d*1.91);
            parts[parts.length-1].euler[2]=-side*Math.atan2(0.077,a*0.19);
          }
        }
        box('tcCrate2',x,y,z,0.065,2*b+0.004,2*d+0.004);
        box('tcWhite',x+a*0.48,y+b*0.3,z-d-0.003,a*0.61,b*0.61,0.005);
      }
    }
    // Rotated shelf runs use local beam coordinates, including their labels and cargo tape.
    if (rack && v.euler[1]) {
      const angle=v.euler[1], cos=Math.cos(angle), sin=Math.sin(angle);
      for(let k=start;k<parts.length;k++){
        const piece=parts[k], dx=piece.c.x-x, dz=piece.c.z-z;
        piece.c.x=x+cos*dx+sin*dz;
        piece.c.z=z-sin*dx+cos*dz;
        piece.euler[1]=angle;
      }
    }
    if (o.name==='Assembly Bench') {
      if (i===0) {
        wrap('tcBenchTop');
        for (const s of [-1,1]) {
          box('tcCrate2',x,y,z+s*d,2*a,1.86*b,0.008);
          box('tcCrate2',x+s*a,y,z,0.008,1.86*b,2*d);
        }
      } else {
        box('tcBlack',x,y-b+0.036,z,2*a+0.008,0.07,2*d+0.008);
        box('tcSteel',x,y+b-0.038,z,2*a+0.006,0.074,2*d+0.006);
      }
    }
    if (o.name==='Bench Clutter' && v.mat==='tcBulbY') {
      parts[i]={...v,mat:'tcSticker'};
      box('tcBlack',x,y,z,2*a+0.004,0.016,2*d+0.004);
      for(const s of [-1,1]) box('tcSteel',x+s*a*0.65,y,z+d,0.032,0.06,0.009);
      box('tcBlack',x,y+b,z,0.68*a,0.012,0.045);
    }
    if (o.name==='Bench Clutter' && v.mat==='tcBlue') {
      box('tcTeal',x,y+b-0.02,z,2*a+0.016,0.04,2*d+0.016);
      box('tcBlack',x,y+b-0.09,z+d,0.7*a,0.045,0.007);
    }
    if (!['CNC Machine','Table Saw','Edge Bander'].includes(o.name)) continue;
    if (i===0) {
      // Recessed service doors, a dark plinth and the operator controls.
      const n = o.name==='Table Saw' ? 1 : 5;
      box('tcBlack',x,y-b+0.045,z,2*a+0.008,0.09,2*d+0.008);
      for(const s of [-1,1]) {
        for(let j=0;j<n;j++)
          box('tcEnclosure',x+s*a,y+0.015,z-d+(2*j+1)*d/n,0.014,b*1.56,1.9*d/n,true);
        box('tcGreen',x+s*a,y+b*0.92,z,0.018,0.07,2*d);
      }
      box('tcBlack',x-a*0.38,y+b*0.47,z+d,0.84*a,0.48*b,0.022);
      box('tcTeal',x-a*0.5,y+b*0.47,z+d+0.013,0.41*a,0.3*b,0.008);
      box('tcSticker',x-a*0.15,y+b*0.47,z+d+0.014,0.088,0.088,0.009);
      box('tcRed',x-a*0.15,y+b*0.47,z+d+0.024,0.054,0.054,0.022);
    }
    if (o.name==='CNC Machine') {
      if (i===1) {
        wrap('tcBed');
        for (const s of [-1,1]) box('tcSteel',x+s*a*0.96,y+b,z,0.048,0.015,2*d);
      }
      if (i===4) {
        for (const s of [-1,1]) box('tcSteel',x,y+b*0.35,z+s*d,1.96*a,0.038,0.016);
        box('tcBlack',x,y-b*0.42,z-d,1.96*a,0.044,0.015);
      }
      if (i===5) {
        box('tcBlack',x,y-b*0.76,z,2*a+0.012,0.32*b,2*d+0.012);
        for(let j=-2;j<=2;j++) box('tcBlack',x,y+j*b*0.17,z+d,1.24*a,0.012,0.008);
      }
    }
    if (o.name==='Edge Bander' && i===2) {
      for(let j=0;j<22;j++) roller('tcSteel',x,y+b,z-d+(j+0.5)*2*d/22,1.88*a,0.029);
      box('tcGreen',x-a,y,z,0.018,0.09,2*d);
    }
    if (o.name==='Table Saw' && i===1) {
      for(let j=-1;j<=1;j++) box('tcBlack',x+j*a*0.63,y+b,z,0.012,0.005,1.99*d);
      box('tcSteel',x-a,y,z,0.018,0.083,2*d);
    }
    if (o.name==='Table Saw' && i===4) {
      box('tcSteel',x,y+b,z,1.94*a,0.009,1.94*d);
      box('tcRed',x,y+b+0.005,z,0.081,0.005,0.75*d);
      box('tcBlack',x,y+b+0.008,z,0.012,0.004,0.62*d);
      box('tcGreen',x+0.58*a,y+b+0.024,z,0.055,0.048,1.9*d);
    }
  }
  return parts;
}

function buildObjects(merge = MERGE_STATIC) {
  const shop = world.id === 'tcwarehouse' || world.id === 'tcreal';
  const joints = shop ? tcCorners(world.objs) : null;
  const dress = world.id === 'clappy';
  const coast = world.id === 'edge';
  clappyWalls = dress ? world.objs.filter(o => o.kind === 'building').flatMap(o => o.vis.filter(v => v.shape === 'box')) : [];
  if (objRoot) {
    playRoot.remove(objRoot);
    objRoot.traverse(o => {
      if (o.geometry) o.geometry.dispose();
    });
  }
  objRoot = new THREE.Group();
  playRoot.add(objRoot);
  tcLife=shop?tcNewLife(objRoot,world):null;
  for (const o of world.objs)
    for (const v of shop ? tcShopVisuals(o,tcLife).concat(joints.get(o) || []) : dress ? clappyTrees(o) : winter.on() ? winter.visuals(o) : mooseArt.visuals(o)) {
      const m = v.rev || (dress && v.proto) || visMesh(v, true);
      if (mooseArt.active()) mooseArt.dress(o, v, m);
      if (dress) clappyDress(o, v, m);
      if (winter.on() && m) winter.paint(o, v, m);
      if (!m) continue;
      // The small untextured enamel fittings share one finish. Batch their colour
      // per vertex instead of creating a second set of shadowless draws per paint.
      if (shop && merge && !v.col && !v.decal && !v.prio && !v.glow && !v.alpha &&
          !m.material.map && !m.material.transparent && !m.material.vertexColors &&
          ['tcBlack','tcSticker','tcWhite','tcRed','tcBlue','tcGreen','tcDoorGreen','tcDoorWhite',
           'tcChair','tcOffice','tcCeil','tcForkRed'].includes(v.mat)) {
        const n = m.geometry.attributes.position.count, tint = new Float32Array(n * 3);
        for (let j = 0; j < n; j++) m.material.color.toArray(tint, 3 * j);
        m.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
        m.material = MAT.tcPaintedTrim;
      }
      if (coast) edgeFinish(o, v, m);
      m.castShadow = v.mat !== 'chainlink' && !v.glow && !v.alpha && !v.decal && !v.noShadow;
      m.receiveShadow = !v.glow;
      if (v.glow) m.layers.enable(1);
      if (v.decal) m.material = decalMat(m.material, v.decal);
      else if (v.prio) m.material = decalMat(m.material, v.prio); /* prio: maps.js deflicker */
      m.userData.oid = o.id;
      if(v.tcJoint)m.position.sub(v.tcJoint.userData.origin);
      if (!merge) (v.tcJoint||objRoot).add(m);
      else staticAdd(m, v);
    }
  if (coast) edgeFloors(merge);
  if (merge) mooseArt.finish();
  if (winter.on() && merge) winter.finish();
  if (dress && merge) clappyTrim();
  staticFlush();
  mapLightsBuild();
}
// The map's own lamps as real point lights. Every one adds work to every lit pixel (three.js lights each pixel once per
// light): More Warehouse's 11 made the game feel heavy and laggy on a tester's machine (low frame rate = sticks read late).
// Options → Graphics → Map lights: full, few (4, brighter, spread over the map), off; auto starts full and drops to few once
// if the first seconds of flying run under 50 fps (lightsAuto in play.js).
function mapLightsBuild() {
  for (const l of objRoot.children.filter(c => c.isPointLight)) objRoot.remove(l);
  if (world.theme === 'vapor') return;
  const all = world.objs.filter(o => o.light),
    mode = PERF.lights === 'auto' ? PERF.lightsAuto || 'full' : PERF.lights;
  if (mode === 'off') return;
  let pick = all,
    boost = 1;
  if (mode === 'few' && all.length > 4) {
    pick = [];
    const left = all.slice();
    pick.push(left.splice(0, 1)[0]); // farthest-point picks: spread over the map
    while (pick.length < 4 && left.length) {
      let bi = 0,
        bd = -1;
      left.forEach((o, i) => {
        const d = Math.min(...pick.map(q => Math.hypot(q.light.x - o.light.x, q.light.z - o.light.z)));
        if (d > bd) {
          bd = d;
          bi = i;
        }
      });
      pick.push(left.splice(bi, 1)[0]);
    }
    boost = Math.min(2.2, Math.sqrt(all.length / 4));
  }
  VICE.strobes = [];
  for (const o of pick) {
    const l = new THREE.PointLight(o.lightColor || 0xffc98a, (o.lightPower || 6) * boost, (o.lightRange || 12) * Math.sqrt(boost), 2);
    l.position.set(o.light.x, o.light.y - 0.3, o.light.z);
    l.userData.oid = o.id;
    objRoot.add(l);
    if (o.strobe) VICE.strobes.push({ l, base: l.intensity, blue: o.strobe === 'blue' });
  }
  scene.traverse(o => {
    if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true;
  });
}
// ============================================================ build world meshes

// ============================================================ The Murderdome (theme 'dusk'): a scrap-yard whoop pit in a ruined sports dome under a
// permanent wasteland dusk. Materials, the neon signs, the sky and haze, and a tick for fire, flickering neon and dust.
const DUSK = { t: 0, dust: null, flick: [] };
function signTex(lines, col, glow, w = 512, h = 128, art, clear) {
  const [c, g] = cnv(w, h);
  if (!clear) {
    // clear: bare neon letters, no backing board
    g.fillStyle = '#07040a';
    g.fillRect(0, 0, w, h);
  }
  if (art) art(g, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const fs = Math.floor((h * 0.62) / lines.length);
  g.font = `900 ${fs}px Impact, 'Arial Black', sans-serif`;
  lines.forEach((t, i) => {
    const y = (h * (i + 0.5)) / lines.length;
    g.shadowColor = glow;
    g.shadowBlur = 18;
    g.fillStyle = col;
    g.fillText(t, w / 2, y);
    g.shadowBlur = 0;
    g.lineWidth = 2;
    g.strokeStyle = '#fff8';
    g.strokeText(t, w / 2, y);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function duskMats() {
  const S2 = (hex, o = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8, metalness: 0.15, ...o }),
    B = (hex, o = {}) => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o });
  const mk = (draw, w = 256, h = 256) => {
    const [c, g] = cnv(w, h);
    draw(g, w, h);
    return tex(c);
  };
  MAT.rustRed = S2(0x7a3b22, {
    map: mk((g, w, h) => {
      g.fillStyle = '#6e3a24';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 2600, ['#4a2414', '#8f4e2a', '#a8612f', '#3a2a22'], 1, 4, 0.55);
    }),
    roughness: 0.95,
    metalness: 0.3
  });
  MAT.scrap = S2(0x6a6258, {
    map: mk((g, w, h) => {
      g.fillStyle = '#5c564f';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) {
        g.fillStyle = ['#7a3b22', '#4a4640', '#8a8478', '#3c5a6a', '#6a2a1a'][i % 5];
        g.fillRect(rnd() * w, rnd() * h, 30 + rnd() * 90, 20 + rnd() * 60);
      }
      speckle(g, w, h, 1800, ['#2a2622', '#9a5a30'], 1, 3, 0.5);
      g.strokeStyle = '#222a';
      g.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        g.beginPath();
        g.moveTo(rnd() * w, rnd() * h);
        g.lineTo(rnd() * w, rnd() * h);
        g.stroke();
      }
    }),
    metalness: 0.45,
    roughness: 0.7
  });
  MAT.rebar = S2(0x5a3220, { roughness: 0.9, metalness: 0.5 });
  MAT.plate = S2(0x8a8478, {
    map: mk((g, w, h) => {
      g.fillStyle = '#7d776c';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#3a3630';
      g.lineWidth = 2;
      for (let x = 0; x < w; x += 24) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 24, h);
        g.stroke();
      }
      speckle(g, w, h, 900, ['#6a3a22', '#9a948a'], 1, 3, 0.5);
    }),
    metalness: 0.6,
    roughness: 0.55
  });
  MAT.crackedConcrete = S2(0x8c8478, {
    map: mk((g, w, h) => {
      g.fillStyle = '#857d70';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 2500, ['#76705f', '#9a9284', '#5d574c'], 1, 3, 0.4);
      g.strokeStyle = '#2e2a24';
      g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        let x = rnd() * w,
          y = rnd() * h;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 7; k++) {
          x += (rnd() - 0.5) * 60;
          y += (rnd() - 0.5) * 60;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    }),
    roughness: 0.95,
    metalness: 0
  });
  MAT.oilCarpet = S2(0x4a3a30, {
    map: mk((g, w, h) => {
      g.fillStyle = '#5a4636';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 3000, ['#4a382c', '#6a5240', '#3e3228'], 1, 2, 0.6);
      for (let i = 0; i < 7; i++) {
        const x = rnd() * w,
          y = rnd() * h,
          r = 15 + rnd() * 40,
          gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, '#120c08ee');
        gr.addColorStop(1, '#120c0800');
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }),
    roughness: 1,
    metalness: 0
  });
  MAT.dirt = S2(0x7a5a3a, {
    map: mk((g, w, h) => {
      g.fillStyle = '#76573a';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 3200, ['#5e4430', '#8e6a44', '#a07a4c', '#4c3624'], 1, 3, 0.5);
    }),
    roughness: 1,
    metalness: 0
  });
  MAT.oilSlick = new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 0.06, metalness: 0.85, transparent: true, opacity: 0.92 });
  MAT.candyPink = S2(0xff4fb8, { roughness: 0.35, metalness: 0, emissive: 0x5a0a3a, emissiveIntensity: 0.45 });
  MAT.candyYellow = S2(0xffd21e, { roughness: 0.35, metalness: 0, emissive: 0x4a3600, emissiveIntensity: 0.45 });
  MAT.flamingo = S2(0xff6fa8, { roughness: 0.4, metalness: 0 });
  MAT.foamJunk = S2(0x2a6a8a, { roughness: 1, metalness: 0 });
  MAT.bandana = S2(0xb51e1e, { roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  MAT.busYellow = S2(0xb38a1a, {
    map: mk((g, w, h) => {
      g.fillStyle = '#b08a1e';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 2400, ['#6e3a22', '#8a6a1a', '#3a2a1a'], 1, 5, 0.6);
    }),
    roughness: 0.85,
    metalness: 0.35
  });
  MAT.couchRot = S2(0x5a4a3a, { roughness: 1, metalness: 0 });
  MAT.fridge = S2(0xcfc8b4, { roughness: 0.5, metalness: 0.3 });
  MAT.fire = B(0xff7a1e);
  MAT.fireCore = B(0xffd060);
  MAT.emberRed = B(0xff2a10);
  MAT.emergency = B(0xff1a1a);
  MAT.shaft = new THREE.MeshBasicMaterial({
    color: 0xffa860,
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
    fog: false
  });
  MAT.dustDevil = new THREE.MeshBasicMaterial({
    color: 0xc89060,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
    map: (() => {
      const [c, g] = cnv(64, 256);
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = `rgba(255,220,170,${0.2 + rnd() * 0.5})`;
        g.lineWidth = 1 + rnd() * 3;
        g.beginPath();
        const y = rnd() * 256;
        g.moveTo(0, y);
        g.bezierCurveTo(20, y - 30, 44, y + 30, 64, y - 10);
        g.stroke();
      }
      const t = tex(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    })()
  });
  // the scavenged neon (canvas text, original lettering) and the flags
  const sign = (k, lines, col, glow, art, w, h) => {
    MAT[k] = new THREE.MeshBasicMaterial({ map: signTex(lines, col, glow, w, h, art), toneMapped: false });
    DUSK.flick.push({ m: MAT[k], base: MAT[k].color.clone(), p: rnd() * 10 });
  };
  sign('signSugar', ["SUGAR'S PIT"], '#ff5fd2', '#ff2ab0');
  sign('signDirtbag', ['DIRTBAG', 'FOREVER'], '#c8ff3a', '#7aff00', null, 512, 256);
  sign('signWitness', ['WITNESS ME'], '#ffb02a', '#ff5a00');
  sign('signSendIt', ['SEND IT'], '#55f6ff', '#00b8ff');
  sign('signCasino', ['CASINO'], '#ffe14a', '#ff9a00');
  sign(
    'signSpider',
    ['SPIDER', 'SUGAR'],
    '#ff6ad8',
    '#ff1fb0',
    (g, w, h) => {
      g.strokeStyle = '#ffd21e88';
      g.lineWidth = 2;
      const cx = w / 2,
        cy = h / 2;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w);
        g.stroke();
      }
      for (let r = 30; r < w; r += 36) {
        g.beginPath();
        for (let i = 0; i <= 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8);
        }
        g.stroke();
      }
    },
    512,
    512
  );
  // the start flag: the Dirtbag FPV club's logo (assets/flags/dirtbag.webp, credited on the main menu and in the README), bone
  // white on black; a plain skull and crossbones until the picture has loaded
  {
    const [c, g] = cnv(1024, 512);
    g.fillStyle = '#0c0b0a';
    g.fillRect(0, 0, 1024, 512);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    MAT.skullFlag = new THREE.MeshStandardMaterial({ side: THREE.FrontSide, roughness: 0.95, map: t });
    const src = (window.PW_FLAGS || {}).dirtbag;
    if (src) {
      const im = new Image();
      im.onload = () => {
        const w = 960,
          h = (w * im.height) / im.width;
        g.drawImage(im, (1024 - w) / 2, (512 - h) / 2, w, h);
        t.needsUpdate = true;
      };
      im.src = src;
    } else {
      g.fillStyle = '#ece6d6';
      g.beginPath();
      g.ellipse(512, 220, 90, 100, 0, 0, 7);
      g.fill();
      g.strokeStyle = '#ece6d6';
      g.lineWidth = 34;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(330, 330);
      g.lineTo(694, 460);
      g.moveTo(694, 330);
      g.lineTo(330, 460);
      g.stroke();
      t.needsUpdate = true;
    }
  }
  // Flat screen-print inks over a shared brushed and pitted steel texture.
  {
    let seed = 552;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // Seeded corrosion, paint lift, rivets and oxide streaks.
    const [sheet, g] = cnv(512, 512);
    g.fillStyle = '#e1dbce';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1150; i++) {
      const x = random() * 512,
        y = random() * 512,
        r = 1 + random() ** 5 * 36;
      g.fillStyle = i % 3 ? '#231d2466' : '#f7ebca3d';
      for (let j = 0; j < 12; j++) g.fillRect(x + r * random(), y + r * random(), r * 0.26 + 1, r * 0.31 + 1);
    }
    for (let i = 0; i < 41000; i++) {
      g.fillStyle = i % 3 ? '#150c0b5a' : '#fff3dd77';
      g.fillRect(random() * 512, random() * 512, 0.75 + random() * 3, 1 + random() * 1.8);
    }
    const skin = tex(sheet, 0.32);
    const [plate, p] = cnv(512, 512);
    p.drawImage(sheet, 0, 0);
    for (let i = 0; i < 110; i++) {
      const x = random() * 512,
        y = random() * 512;
      p.fillStyle = i % 2 ? '#55251299' : '#43190867';
      for (let j = 0; j < 14; j++) p.fillRect(x + random() * 18, y + random() * 13, random() * 5, random() ** 3 * 91);
    }
    for (let i = 0; i < 512; i += 128) {
      p.fillStyle = '#20171c99';
      p.fillRect(i, 0, 5, 512);
      p.fillStyle = '#f7e6cc88';
      p.fillRect(i + 5, 0, 3, 512);
      for (let j = 12; j < 512; j += 114) {
        p.fillStyle = '#30170caa';
        p.fillRect(i + 8, j, 8, 8);
        p.fillStyle = '#fff4db';
        p.fillRect(i + 8, j, 6, 2);
      }
    }
    const plateTex = tex(plate, 0.28);
    for (const [key, col] of Object.entries({
      dbInk: 0x544a49,
      dbBone: 0xe1cba3,
      dbRust: 0xb45430,
      dbGold: 0xdb9c38,
      dbTeal: 0x548586,
      dbStone: 0xb5a28d
    })) {
      MAT[key] = new THREE.MeshLambertMaterial({ color: col, map: key === 'dbStone' || key === 'dbBone' ? skin : plateTex });
    }

    // Bent glass lettering. The halo is drawn once and shares a single opaque texture with the face.
    {
      const [glass, n] = cnv(1536, 384);
      n.fillStyle = '#1e1219';
      n.fillRect(0, 0, 1536, 384);
      for (let i = 0; i < 9000; i++) {
        n.fillStyle = i % 2 ? '#bd7b5336' : '#120d13ab';
        n.fillRect(random() * 1536, random() * 384, 1 + random() * 9, 1 + random() * 3);
      }
      n.lineCap = n.lineJoin = 'round';
      const tube = (path, light, core, width) => {
        const line = new Path2D(path);
        for (const [w, color, blur] of [
          [width * 2, '#090710', 0],
          [width, light, 42],
          [width, light, 17],
          [width * 0.44, core, 5]
        ]) {
          n.shadowBlur = blur;
          n.shadowColor = light;
          n.lineWidth = w;
          n.strokeStyle = color;
          n.stroke(line);
        }
        n.shadowBlur = 0;
      };
      const cyan = '#16f4ed',
        gold = '#ff8d16';
      tube('M30 136 V33 H360 Q768 95 1176 33 H1506 V136 M30 248 V351 H360 Q768 289 1176 351 H1506 V248', cyan, '#caffff', 8);
      const letters = {
        M: 'M0 158 V0 L45 88 L90 0 V158',
        U: 'M0 0 V126 Q0 158 45 158 Q90 158 90 126 V0',
        R: 'M0 158 V0 H56 Q90 0 90 41 Q90 82 56 82 H12 M46 82 L92 158',
        D: 'M0 158 V0 H40 Q90 0 90 52 V106 Q90 158 40 158 Z',
        E: 'M90 0 H0 V158 H90 M0 77 H71',
        O: 'M45 0 Q0 0 0 48 V110 Q0 158 45 158 Q90 158 90 110 V48 Q90 0 45 0 Z'
      };
      [...'MURDERDOME'].forEach((letter, i) => {
        n.save();
        n.translate(173 + 124 * i, 99 + 14 * Math.sin((i * Math.PI) / 9));
        n.transform(1, 0, -0.066, 1, 0, 0);
        tube(letters[letter], '#ff173b', '#ffdfab', 19);
        n.restore();
      });
      for (let i = 0; i < 2; i++) {
        n.save();
        if (i) {
          n.translate(1536, 0);
          n.scale(-1, 1);
        }
        tube('M125 68 L38 204 L87 192 L39 314 L132 163 L85 175 Z', gold, '#fff7ba', 9);
        tube('M171 66 H344 L462 84 M171 318 H344 L462 300', gold, '#fff7ba', 6);
        n.restore();
      }
      for (let j = 0; j < 9; j++)
        for (const y of [26, 358]) {
          n.fillStyle = '#fff9ae';
          n.shadowBlur = 12;
          n.shadowColor = gold;
          n.beginPath();
          n.arc(528 + 60 * j, y, 5, 0, 7);
          n.fill();
        }
      MAT.dbNeon = new THREE.MeshBasicMaterial({ map: tex(glass), toneMapped: false });
    }

    function poster(key, bg, fg, title) {
      const [canvas, c] = cnv(1024, 256);
      c.fillStyle = bg;
      c.fillRect(0, 0, 1024, 256);
      c.fillStyle = fg;
      for (let i = 0; i < 125; i++) {
        const x = random() * 1024,
          y = i % 2 ? 0 : 256;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 7, y);
        c.lineTo(x + random() * 40, y + (i % 2 ? 1 : -1) * random() * 38);
        c.fill();
      }
      c.translate(512, 128);
      c.transform(1, 0, -0.12, 1, 0, 0);
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.font = '1000 152px Impact, Arial Black, sans-serif';
      c.fillText(title, 0, 3, 950);
      c.fillStyle = bg;
      for (let i = 0; i < 5200; i++) c.fillRect(random() * 1024 - 512, random() * 240 - 120, random() * 7, random() * 3);
      MAT[key] = new THREE.MeshBasicMaterial({ map: tex(canvas), toneMapped: false });
    }
    poster('dbCreed', '#16131a', '#fff2cc', 'NO GODS. NO MASTERS.');
    poster('dbPaste', '#742816', '#e6c998', 'DIRTBAG FPV CLUB');
    poster('dbWhoop', '#2e211f', '#e1b376', "FOREVER FLYIN' AND WHOOP!");
    poster('dbEight', '#311d17', '#d69241', 'V8    V8    V8');
  }
}
function duskBackdrop() {
  const [sky, g] = cnv(2048, 512),
    grad = g.createLinearGradient(0, 0, 0, 512);
  for (const [k, v] of [
    [0, '#28333c'],
    [0.27, '#586a71'],
    [0.433, '#d79260'],
    [0.5, '#ee823a'],
    [1, '#d47d4a']
  ])
    grad.addColorStop(k, v);
  g.fillStyle = grad;
  g.fillRect(0, 0, 2048, 512);
  let smokeSeed = 483;
  const jitter = () => (smokeSeed = (smokeSeed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1000; i++) {
    const x = jitter() * 2048,
      y = 237 - 62 * Math.pow(0.5 + 0.5 * Math.sin(x * 0.016), 3) * jitter() - 24 * jitter();
    const r = 9 + jitter() * 36;
    g.fillStyle = i % 3 ? '#7a352011' : '#c7622814';
    for (const s of [x, x - 2048, x + 2048]) {
      g.beginPath();
      g.ellipse(s, y, r, r * 0.47, 0, 0, 7);
      g.fill();
    }
  }
  const back = new THREE.Mesh(
    new THREE.SphereGeometry(268, 32, 24),
    new THREE.MeshBasicMaterial({ map: tex(sky), fog: false, depthWrite: false, side: THREE.BackSide })
  );
  back.renderOrder = -50;
  playRoot.add(back);
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(22, 48),
    new THREE.MeshBasicMaterial({ color: 0xffdf94, fog: false, depthWrite: false, toneMapped: false })
  );
  sun.position.set(-110, 32, -176);
  sun.lookAt(0, 0, 0);
  sun.renderOrder = -49;
  playRoot.add(sun);
  playRoot.add(new THREE.HemisphereLight(0xf9e4d1, 0xc7a6a1, 1.55));
  const key = new THREE.DirectionalLight(0xffcca0, 2.32);
  key.position.set(-60, 64, -88);
  playRoot.add(key);
  scene.fog = new THREE.Fog(0xcd7849, 42, 159);
  let seed = 886;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Faceted stepped mesas in one draw.
  const vertices = [],
    colors = [];
  for (let i = 0; i < 41; i++) {
    const a = (i * 2 * Math.PI) / 41,
      R = 83 + 38 * rnd(),
      w = 7 + rnd() * 15,
      H = 6 + 29 * rnd();
    const at = (u, r, y) => [R * Math.sin(a) + Math.sin(u) * w * r, H * y, R * Math.cos(a) + Math.cos(u) * w * r];
    const layers = [
      [1.5, -0.45],
      [0.91, 0.29],
      [0.72, 0.45],
      [0.65, 0.49],
      [0.5, 0.94],
      [0.54, 0.99],
      [0.46, 1],
      [0, 1]
    ];
    for (let j = 1; j < layers.length; j++)
      for (let k = 0; k < 8; k++) {
        const u = (k * Math.PI) / 4,
          v = u + Math.PI / 4,
          p = (t, l) => at(t, ...layers[l]);
        vertices.push(...p(u, j - 1), ...p(v, j - 1), ...p(u, j), ...p(v, j - 1), ...p(v, j), ...p(u, j));
        const color = new THREE.Color([0, 0xac5945, 0xc5754d, 0x964542, 0xaf5842, 0x713039, 0xffb65a, 0xe79961][j]).multiplyScalar(
          0.65 + 0.31 * Math.cos(u)
        );
        for (let n = 0; n < 6; n++) colors.push(color.r, color.g, color.b);
      }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  playRoot.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  // One unique ground print. Project the actual geometry into its sun shadow once.
  const [ground, c] = cnv(2048, 2048);
  c.fillStyle = '#ad6742';
  c.fillRect(0, 0, ground.width, ground.height);
  c.translate(1024, 1024);
  c.scale(20, 20);
  const circle = (x, z, r, col) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, z, r, 0, 7);
    c.fill();
  };
  circle(0, 0, 19, '#a48274');
  circle(0, 0, 16, '#a08b76');
  circle(-30, 0, 11, '#745e61');
  circle(-30, 0, 9, '#917865');
  c.fillStyle = '#a9917a';
  c.fillRect(-14, 20, 28, 23);
  c.fillStyle = '#977765';
  c.fillRect(-43, -35, 86, 12);
  for (let i = 0; i < 760; i++) {
    const x = rnd() * 96 - 48,
      z = rnd() * 96 - 48,
      r = rnd() * 2.2 + 0.14;
    const oil = c.createRadialGradient(x, z, 0.02, x, z, r);
    oil.addColorStop(0, i % 2 ? '#2a131b63' : '#ecbc702b');
    oil.addColorStop(1, '#74290800');
    circle(x, z, r, oil);
  }
  for (let i = 0; i < 52; i++) {
    const x = rnd() * 80 - 40,
      z = rnd() * 80 - 40;
    c.strokeStyle = '#3024302b';
    for (const r of [3, 4.6]) {
      c.lineWidth = 0.25;
      c.beginPath();
      c.arc(x, z, r, i, i + 2.6);
      c.stroke();
      c.lineWidth = 0.045;
      c.beginPath();
      c.arc(x, z, r + 0.19, i, i + 2.65);
      c.stroke();
    }
  }
  for (let i = 0; i < 170; i++) {
    let x = rnd() * 96 - 48,
      z = rnd() * 96 - 48;
    c.strokeStyle = '#281d2866';
    c.lineWidth = 0.048;
    c.beginPath();
    c.moveTo(x, z);
    for (let j = 0; j < 6; j++) {
      x += rnd() * 0.72;
      z += rnd() - 0.49;
      c.lineTo(x, z);
    }
    c.stroke();
  }
  for (let i = 0; i < 84000; i++) {
    c.fillStyle = i % 2 ? '#2d1e2924' : '#ffd8873b';
    c.fillRect(rnd() * 102 - 51, rnd() * 102 - 51, 0.09 + rnd() ** 6 * 1.5, 0.06 + rnd() * 0.15);
  }
  for (const [x, z, r] of [
    [0, 0, 6],
    [0, 0, 11],
    [-30, 0, 7],
    [29, 0, 5]
  ]) {
    c.strokeStyle = '#ffebbd';
    c.lineWidth = 0.19;
    c.beginPath();
    c.arc(x, z, r, 0, 7);
    c.stroke();
    for (let i = 0; i < 64; i++) {
      c.save();
      c.translate(x, z);
      c.rotate((i * Math.PI) / 32);
      c.fillStyle = i % 4 ? '#322832' : '#c13e24';
      c.fillRect(0, r + 0.22, 0.19, i % 4 ? 0.48 : 1.2);
      c.restore();
    }
  }
  for (const s of [-1, 1]) {
    c.fillStyle = '#352c32';
    c.fillRect(s * 2, 17, 0.17, 27);
    c.fillStyle = '#fff1bd';
    c.fillRect(s * 2 + 0.18, 17, 0.1, 27);
  }
  c.save();
  c.rotate(-0.13);
  c.textAlign = 'center';
  c.fillStyle = '#211d28';
  c.font = '1000 2.1px Impact, Arial Black, sans-serif';
  c.fillText('DIRTBAG', 0, 0.63, 10);
  c.font = '900 1px Arial Black, sans-serif';
  c.fillText('F P V   C L U B', 0, 1.95);
  c.restore();
  for (const x of [-3.95, 3.95])
    for (const z of [27, 31, 35]) {
      const b = c.createRadialGradient(x, z, 0.3, x, z, 1.24);
      b.addColorStop(0, '#1a1115');
      b.addColorStop(1, '#26141600');
      circle(x, z, 1.26, b);
    }
  const [shade, h] = cnv(1024, 1024);
  h.translate(512, 512);
  h.scale(10, 10);
  h.lineCap = 'round';
  h.fillStyle = h.strokeStyle = '#382642';
  for (const o of world.objs)
    for (const v of o.vis) {
      if (v.shape === 'pipe') {
        h.lineWidth = 2 * v.r;
        h.beginPath();
        h.moveTo(v.a.x + v.a.y * 0.68, v.a.z + v.a.y);
        h.lineTo(v.b.x + v.b.y * 0.68, v.b.z + v.b.y);
        h.stroke();
      } else if (v.shape === 'box') {
        h.save();
        h.translate(v.c.x + v.c.y * 0.68, v.c.z + v.c.y);
        h.rotate(-v.euler[1]);
        h.fillRect(-v.h.x, -v.h.z, v.h.x * 2, v.h.z * 2);
        h.restore();
      }
    }
  c.resetTransform();
  c.globalAlpha = 0.41;
  c.drawImage(shade, 0, 0, 2048, 2048);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(102.4, 102.4), new THREE.MeshBasicMaterial({ map: tex(ground) }));
  floor.rotation.x = -Math.PI / 2;
  playRoot.add(floor);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0xcc8d60 }));
  sand.position.y = -0.08;
  sand.rotation.x = -Math.PI / 2;
  playRoot.add(sand);
}
function duskDevils(dt) {
  for (const D of DUSK.devils || []) {
    const a = D.pts.geometry.attributes.position,
      c = D.f.o,
      base = c.y - (D.f.h.y || 3);
    D.st.forEach((q, i) => {
      const k = q.y / D.H,
        r = (0.25 + D.R * 0.9 * k * k + 0.2 * k) * q.j;
      q.th += (dt * (5.5 - 3.5 * k)) / q.j;
      q.y += dt * (0.8 + 0.6 * q.j);
      if (q.y > D.H) q.y = 0;
      a.setXYZ(i, c.x + Math.cos(q.th) * r, base + q.y, c.z + Math.sin(q.th) * r);
    });
    a.needsUpdate = true;
  }
}

function duskTick(dt) {
  DUSK.t += dt;
  const t = DUSK.t,
    f = 0.82 + 0.18 * Math.sin(t * 17) * Math.sin(t * 5.3 + 1);
  if (MAT.fire) {
    MAT.fire.color.setRGB(1, 0.42 * f + 0.05, 0.1 * f);
    MAT.fireCore.color.setRGB(1, 0.75 * f + 0.1, 0.3 * f);
  }
  if (MAT.emergency) {
    const on = Math.sin(t * 3.2) > -0.2 ? 1 : 0.25;
    MAT.emergency.color.setRGB(on, 0.08 * on, 0.06 * on);
  }
  for (const s of DUSK.flick) {
    const k = Math.sin(t * 0.7 + s.p * 3) > 0.94 ? (Math.random() < 0.5 ? 0.15 : 1) : 1;
    s.m.color.copy(s.base).multiplyScalar(k);
  } // a short-circuit now and then
  for (const L of DUSK.lights || []) L.g.rotation.y = L.s.yaw + L.s.sweep * Math.sin(t * L.s.speed + L.s.phase); // the searchlights sweep
  duskDevils(dt);
  if (MAT.oilSlick) MAT.oilSlick.color.setHSL((0.75 + 0.1 * Math.sin(t * 0.5)) % 1, 0.25, 0.04);
  if (DUSK.dust) {
    const a = DUSK.dust.geometry.attributes.position;
    for (let i = 0; i < a.count; i += 7) {
      let x = a.getX(i) + dt * 0.25,
        y = a.getY(i) + Math.sin(t + i) * dt * 0.05;
      if (x > 46) x = -46;
      a.setXY(i, x, y);
    }
    a.needsUpdate = true;
  }
}
// ============================================================ Slackvegan City (theme 'nyc'): a sticky New York block at golden hour.
// Brick and brutalist facades with their windows on a floor grid (the texture is laid in world space: NYC_DENS), the El's green
// steel, taxis, shop windows, neon, the bodega cat. Its own random stream, so the other maps' looks are unchanged.
const NYC = { t: 0, flick: [] };
const NYC_DENS = {
  tcWall: 1 / 8.4,
  tcOSB: 1 / 4.88,
  tcDrywall: 1 / 8,
  tcTaped: 1 / 4.88,
  tcFilter: 1 / 2,
  tcSlat: 1 / 2.4,
  subwayTile: 1 / 8,
  nycBrick: 1 / 7.2,
  nycBrickTan: 1 / 7.2,
  brutal: 1 / 7.2,
  trainSide: 1 / 3.75,
  shaftWall: 1 / 7.2,
  egRock: 1 / 9,
  egRockDark: 1 / 9,
  egRockTop: 1 / 6,
  egConc: 1 / 6,
  egConcDark: 1 / 6,
  egConcFloor: 1 / 5,
  egStucco: 1 / 6,
  egStuccoPale: 1 / 6,
  egStuccoBlue: 1 / 6,
  egGrass: 1 / 5,
  egAsphalt: 1 / 5,
  egSand: 1 / 3
}; // texture tile = this many metres⁻¹, aligned to the ground
function nycMats() {
  const R = (() => {
    let s = 4242;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
  const dots = (g, w, h, n, cols, s0 = 1, s1 = 3, a = 0.3) => {
    for (let i = 0; i < n; i++) {
      g.globalAlpha = a * R();
      g.fillStyle = cols[(R() * cols.length) | 0];
      const s = s0 + R() * (s1 - s0);
      g.fillRect(R() * w, R() * h, s, s);
    }
    g.globalAlpha = 1;
  };
  const S2 = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.05, ...o }),
    B = (hex, o = {}) => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o });
  const T = (w, h, draw, srgb = true) => {
    const [c, g] = cnv(w, h);
    draw(g, w, h);
    return tex(c, 1, srgb);
  };
  // a 2 x 2 bay facade (7.2 m square): four windows, one or two lit warm, sills and lintels; ground floors get shutters drawn over
  const facade = (wallCol, mortar, frameCol, kind) =>
    T(512, 512, (g, w, h) => {
      g.fillStyle = wallCol;
      g.fillRect(0, 0, w, h);
      if (kind === 'brick') {
        g.strokeStyle = mortar;
        g.lineWidth = 1.4;
        for (let y = 0; y < h; y += 6.4) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(w, y);
          g.stroke();
          for (let x = ((y / 6.4) % 2) * 7; x < w; x += 14) {
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x, y + 6.4);
            g.stroke();
          }
        }
        dots(g, w, h, 2600, ['#00000055', '#ffffff22', '#3a1a10'], 1, 4, 0.35);
      } else {
        dots(g, w, h, 5000, ['#00000033', '#ffffff22', '#6a6660'], 1, 3, 0.4);
        g.strokeStyle = '#00000022';
        g.lineWidth = 2;
        for (let x = 0; x < w; x += 128) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, h);
          g.stroke();
        }
      } // raw concrete, panel joints
      for (let by = 0; by < 2; by++)
        for (let bx = 0; bx < 2; bx++) {
          const ox = bx * 256,
            oy = by * 256,
            px = 256 / 3.6;
          if (kind === 'brutal') {
            const gr = g.createLinearGradient(0, oy + 0.8 * px, 0, oy + 2.1 * px);
            gr.addColorStop(0, '#46525e');
            gr.addColorStop(1, '#161c22');
            g.fillStyle = gr;
            g.fillRect(ox, oy + 0.8 * px, 256, 1.3 * px);
            if (R() < 0.18) {
              g.fillStyle = '#e8b878';
              g.globalAlpha = 0.7;
              g.fillRect(ox + 66 + ((R() * 3) | 0) * 64, oy + 0.85 * px, 54, 1.2 * px);
              g.globalAlpha = 1;
            } // a lit office
            g.fillStyle = '#7e7a74';
            for (let x = 0; x < 256; x += 64) g.fillRect(ox + x, oy + 0.75 * px, 10, 1.4 * px);
            g.fillStyle = '#00000055';
            g.fillRect(ox, oy + 2.1 * px, 256, 5);
            continue;
          }
          const wx = ox + 128 - 0.68 * px,
            wy = oy + 0.8 * px,
            ww = 1.36 * px,
            wh = 1.9 * px,
            lit = R() < 0.32;
          g.fillStyle = frameCol;
          g.fillRect(wx - 6, wy - 9, ww + 12, wh + 15);
          g.fillStyle = '#d2c8b6';
          g.fillRect(wx - 10, wy + wh + 4, ww + 20, 8);
          const gr = g.createLinearGradient(0, wy, 0, wy + wh);
          if (lit) {
            gr.addColorStop(0, '#ffd59a');
            gr.addColorStop(1, '#c87a3a');
          } else {
            gr.addColorStop(0, '#5c6c7c');
            gr.addColorStop(0.5, '#26303a');
            gr.addColorStop(1, '#141a20');
          }
          g.fillStyle = gr;
          g.fillRect(wx, wy, ww, wh);
          g.fillStyle = frameCol;
          g.fillRect(wx, wy + wh / 2 - 2, ww, 4);
          g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
          if (!lit && R() < 0.4) {
            g.fillStyle = ['#a8584a', '#4a6a8a', '#d8c8a0'][(R() * 3) | 0];
            g.globalAlpha = 0.8;
            g.fillRect(wx, wy, ww * (0.3 + R() * 0.4), wh);
            g.globalAlpha = 1;
          } // a curtain
          if (R() < 0.25) {
            g.fillStyle = '#d0d0cc';
            g.fillRect(wx + 6, wy + wh - 26, ww - 12, 22);
          } // an AC unit in the window
        }
    });
  MAT.nycBrick = S2({ map: facade('#7a3a2a', '#4a2a22', '#e8e2d6', 'brick'), roughness: 0.9 });
  MAT.nycBrickTan = S2({ map: facade('#b49a78', '#7a6650', '#2a2a2a', 'brick'), roughness: 0.9 });
  MAT.brutal = S2({ map: facade('#8e8c88', '#000', '#000', 'brutal'), roughness: 0.95 });
  MAT.nycConcrete = S2({ map: TX.concrete, color: 0xc8c0b4, roughness: 0.95 });
  MAT.columnConcrete = S2({ color: 0x9a968e, roughness: 0.9 });
  MAT.roofTar = S2({
    map: T(128, 128, (g, w, h) => {
      g.fillStyle = '#3a3634';
      g.fillRect(0, 0, w, h);
      dots(g, w, h, 1500, ['#2a2624', '#4e4a46', '#5a4a3a'], 1, 3, 0.5);
      g.strokeStyle = '#2a2826';
      g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, h - 2);
    }),
    roughness: 0.95
  });
  MAT.bodegaTile = S2({
    map: T(64, 64, (g, w, h) => {
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++) {
          g.fillStyle = (x + y) % 2 ? '#d8d2c4' : '#6a2a2a';
          g.fillRect(x * 32, y * 32, 32, 32);
        }
    }),
    roughness: 0.5
  });
  MAT.nycTrim = S2({ color: 0xcfc6b4, roughness: 0.8 });
  MAT.shaftWall = S2({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#4c4e52';
      g.fillRect(0, 0, w, h);
      dots(g, w, h, 2000, ['#00000044', '#ffffff18'], 1, 3, 0.5);
      g.fillStyle = '#2a2c30';
      for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 3);
    }),
    roughness: 0.9
  });
  MAT.neonCyanTrim = S2({ color: 0x46d8ff, emissive: 0x2ad0ff, emissiveIntensity: 1.4, roughness: 0.4 });
  MAT.lobbyFloor = S2({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#d6cebf';
      g.fillRect(0, 0, w, h);
      dots(g, w, h, 5000, ['#8a8070', '#ffffff', '#5a5248', '#b0a48e'], 1, 3, 0.5);
    }),
    roughness: 0.25,
    metalness: 0.05
  });
  MAT.marbleDark = S2({ color: 0x26262c, roughness: 0.2, metalness: 0.1 });
  MAT.shopFront = S2({ color: 0x2c2622, roughness: 0.6, metalness: 0.2 });
  MAT.nycSidewalk = S2({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#a8a29a';
      g.fillRect(0, 0, w, h);
      dots(g, w, h, 6000, ['#8c867e', '#bab4ac', '#6a6660', '#2a2a2a'], 1, 3, 0.4);
      g.strokeStyle = '#6e6a64';
      g.lineWidth = 3;
      g.strokeRect(1.5, 1.5, w - 3, h - 3);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = '#2a2826';
        g.globalAlpha = 0.5;
        g.beginPath();
        g.arc(R() * w, R() * h, 2 + R() * 4, 0, 7);
        g.fill();
        g.globalAlpha = 1;
      }
    }),
    roughness: 0.95
  }); // gum spots
  MAT.yellowLines = S2({
    map: T(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#e8b830';
      g.fillRect(0, 4, w, 20);
      g.fillRect(0, 40, w, 20);
    }),
    alphaTest: 0.3,
    roughness: 0.7
  });
  {
    const t = MAT.yellowLines.map;
    t.repeat.set(1, 1 / 0.36);
  }
  MAT.laneDash = S2({
    map: T(256, 16, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#e8e6de';
      g.fillRect(0, 0, w * 0.45, h);
    }),
    alphaTest: 0.3,
    roughness: 0.7
  });
  {
    const t = MAT.laneDash.map;
    t.repeat.set(0.5, 1 / 0.16);
  }
  MAT.crosswalk = S2({
    map: T(16, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#ecebe4';
      for (let y = 0; y < h; y += 128) g.fillRect(0, y + 8, w, 56);
    }),
    alphaTest: 0.3,
    roughness: 0.8
  });
  // the start box: a painted outline round the Static Massive logo (assets/flags/staticmassive.webp, white paint on the road; their
  // mark, at the owner's request, for this game only); the outline alone until the picture has loaded
  {
    const [c, g] = cnv(512, 416);
    g.strokeStyle = '#f2f0e8';
    g.lineWidth = 14;
    g.strokeRect(10, 10, 492, 396);
    const t = tex(c);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    MAT.startBox = new THREE.MeshStandardMaterial({ alphaTest: 0.3, roughness: 0.8, map: t });
    const src = (window.PW_FLAGS || {}).staticmassive;
    if (src) {
      const im = new Image();
      im.onload = () => {
        const w = 452,
          h = (w * im.height) / im.width;
        g.drawImage(im, 256 - w / 2, 208 - h / 2, w, h);
        t.needsUpdate = true;
      };
      im.src = src;
    }
  }
  MAT.stairDown = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    map: T(512, 228, (g, w, h) => {
      for (let x = 0; x < w; x += 32) {
        g.fillStyle = x % 64 ? '#1a1a1a' : '#2a2a28';
        g.fillRect(x, 0, 32, h);
      }
      g.fillStyle = '#ffffff';
      g.font = '900 54px Helvetica, Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('SUBWAY ↓', w / 2, h / 2);
    })
  });
  MAT.elGreen = S2({
    map: T(128, 128, (g, w, h) => {
      g.fillStyle = '#3e5a48';
      g.fillRect(0, 0, w, h);
      dots(g, w, h, 900, ['#6a4a32', '#2a3a30', '#5a7a64'], 1, 4, 0.5);
      g.fillStyle = '#26342c';
      for (let y = 8; y < h; y += 32)
        for (let x = 8; x < w; x += 32) {
          g.beginPath();
          g.arc(x, y, 2.5, 0, 7);
          g.fill();
        }
    }),
    roughness: 0.7,
    metalness: 0.35
  });
  MAT.elDeck = S2({ color: 0x2a2826, roughness: 0.9 });
  MAT.iron = S2({ color: 0x2c2a28, roughness: 0.6, metalness: 0.5 });
  MAT.trainSide = S2({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#b4b8bc';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) {
        g.fillStyle = x % 16 ? '#a4a8ac' : '#c4c8cc';
        g.fillRect(x, 0, 4, h);
      }
      g.fillStyle = '#1a2028';
      g.fillRect(24, 99, 208, 82);
      g.fillStyle = '#3a4a5a';
      g.fillRect(28, 103, 98, 74);
      g.fillRect(130, 103, 98, 74);
      g.fillStyle = '#7a3aa8';
      g.fillRect(0, 201, w, 21);
    }),
    roughness: 0.35,
    metalness: 0.75
  });
  MAT.signRoute = new THREE.MeshBasicMaterial({ map: signTex(['Q  ·  SLACKVEGAN AV'], '#ffd23a', '#ff9a00', 512, 72), toneMapped: false });
  MAT.taxiYellow = S2({ color: 0xf2b40c, roughness: 0.32, metalness: 0.3 });
  MAT.carRed = S2({ color: 0x8e1d1d, roughness: 0.32, metalness: 0.4 });
  MAT.carBlue = S2({ color: 0x24427a, roughness: 0.32, metalness: 0.4 });
  MAT.carSilver = S2({ color: 0xa8acb0, roughness: 0.3, metalness: 0.6 });
  MAT.carGlass = S2({ color: 0x1a2430, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.72 });
  MAT.taxiSign = S2({ color: 0xfff4c8, emissive: 0xffe08a, emissiveIntensity: 0.9 });
  MAT.signalLit = B(0xff3a2a);
  MAT.globeGreen = B(0x6cff8a);
  MAT.trashBag = S2({ color: 0x141414, roughness: 0.25, metalness: 0.25 });
  MAT.shutter = S2({
    map: T(64, 64, (g, w, h) => {
      for (let y = 0; y < h; y += 4) {
        g.fillStyle = y % 8 ? '#7c7e80' : '#a0a2a4';
        g.fillRect(0, y, w, 4);
      }
      dots(g, w, h, 200, ['#5a3a2a', '#00000066'], 1, 3, 0.5);
    }),
    roughness: 0.55,
    metalness: 0.5
  });
  MAT.shutterTag = S2({
    map: T(256, 256, (g, w, h) => {
      for (let y = 0; y < h; y += 8) {
        g.fillStyle = y % 16 ? '#7c7e80' : '#a0a2a4';
        g.fillRect(0, y, w, 8);
      }
      for (let i = 0; i < 7; i++) {
        g.strokeStyle = ['#ff3aa8', '#2ad0ff', '#f2f0e8', '#ffd21e', '#7aff3a', '#141414'][(R() * 6) | 0];
        g.lineWidth = 3 + R() * 7;
        g.lineCap = 'round';
        g.beginPath();
        let x = R() * w,
          y = 40 + R() * 170;
        g.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += (R() - 0.3) * 60;
          y += (R() - 0.5) * 50;
          g.quadraticCurveTo(x - 20, y - 30, x, y);
        }
        g.stroke();
      }
    }),
    roughness: 0.55,
    metalness: 0.4
  });
  const stripes = (a, b) =>
    S2({
      map: T(64, 64, (g, w, h) => {
        for (let x = 0; x < w; x += 32) {
          g.fillStyle = a;
          g.fillRect(x, 0, 16, h);
          g.fillStyle = b;
          g.fillRect(x + 16, 0, 16, h);
        }
      }),
      roughness: 0.9,
      side: THREE.DoubleSide
    });
  MAT.awnRed = stripes('#b32a26', '#e8e0d0');
  MAT.awnGreen = stripes('#2a6a3a', '#1e4a2a');
  MAT.awnBlue = stripes('#2a4a8a', '#e8e0d0');
  // shop windows: bread glowing on trays, the deli's meats and cheeses (lit from inside: drawn unlit so they glow at dusk)
  MAT.winBakery = new THREE.MeshBasicMaterial({
    toneMapped: false,
    map: T(512, 210, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#ffcf8a');
      gr.addColorStop(1, '#a8602a');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      for (const y of [70, 132, 192]) {
        g.fillStyle = '#5a3a22';
        g.fillRect(0, y, w, 7);
        for (let x = 14; x < w - 20; x += 30 + R() * 18) {
          const loaf = R();
          g.fillStyle = ['#c8843a', '#b06a2a', '#e0a050', '#8a4a1e'][(R() * 4) | 0];
          g.beginPath();
          if (loaf < 0.3) g.ellipse(x + 14, y - 8, 22, 6, 0, 0, 7);
          else g.ellipse(x + 10, y - 11, 12, 11, 0, 0, 7);
          g.fill();
          g.fillStyle = '#ffe2a066';
          g.beginPath();
          g.ellipse(x + 8, y - 15, 5, 2, 0, 0, 7);
          g.fill();
        }
      }
      g.fillStyle = '#f6efe2';
      g.font = 'italic 700 36px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('Fresh Bread Daily', w / 2, 38);
    })
  });
  MAT.winDeli = new THREE.MeshBasicMaterial({
    toneMapped: false,
    map: T(320, 216, (g, w, h) => {
      g.fillStyle = '#d8b07a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#6a3a22';
      g.fillRect(0, 20, w, 4);
      for (let x = 16; x < w; x += 26) {
        g.strokeStyle = '#3a2a1a';
        g.beginPath();
        g.moveTo(x, 22);
        g.lineTo(x, 34);
        g.stroke();
        g.fillStyle = ['#8a2a22', '#a8442a', '#6a1e18'][(R() * 3) | 0];
        g.beginPath();
        g.ellipse(x, 62, 9, 28, 0, 0, 7);
        g.fill();
      }
      g.fillStyle = '#e8c040';
      for (let x = 30; x < w; x += 70) {
        g.beginPath();
        g.arc(x, 176, 26, 0, 7);
        g.fill();
        g.fillStyle = '#c89a28';
        g.fillRect(x - 26, 176, 52, 14);
        g.fillStyle = '#e8c040';
      }
      g.fillStyle = '#b81e1e';
      g.font = "900 30px 'Arial Black', sans-serif";
      g.textAlign = 'center';
      g.fillText('HEROS · SUBS', w / 2, 128);
    })
  });
  const door = col =>
    S2({
      map: T(128, 256, (g, w, h) => {
        g.fillStyle = col;
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#2a3440';
        g.fillRect(16, 16, 96, 120);
        g.fillStyle = '#c8a040';
        g.fillRect(96, 150, 12, 6);
        g.strokeStyle = '#00000055';
        g.lineWidth = 4;
        g.strokeRect(16, 150, 96, 90);
      }),
      roughness: 0.6
    });
  MAT.doorBakery = door('#6a2a22');
  MAT.doorDeli = door('#2a4a32');
  const neonSign = (k, lines, col, glow, w, h) => {
    MAT[k] = new THREE.MeshBasicMaterial({ map: signTex(lines, col, glow, w, h), toneMapped: false });
    NYC.flick.push({ m: MAT[k], base: MAT[k].color.clone(), p: R() * 10 });
  };
  neonSign('signBakery', ['BAKERY'], '#ffd7a0', '#ff9a40');
  neonSign('signDeli', ['DELI'], '#ff6a5a', '#ff2a1a');
  neonSign('signBodega', ['BODEGA · 24 HR'], '#5af0ff', '#00b8ff', 768, 80);
  neonSign('signOpen', ['OPEN'], '#ff4a5a', '#ff1a2a', 256, 200);
  neonSign('signFresh', ['FRESH'], '#f6e2a8', '#d89a40', 256, 96);
  neonSign('signDiner', ['D', 'I', 'N', 'E', 'R'], '#ff5ad2', '#ff1aa8', 160, 260);
  neonSign('signFinish', ['FINISH'], '#ff5ad2', '#ff1aa8', 384, 96);
  neonSign('signSpine', ['THE SPINE'], '#5af0ff', '#00b8ff', 512, 104);
  neonSign('signPawn', ['PAWN & LOAN'], '#ffd23a', '#ff9a00', 512, 120);
  neonSign('signSlackvegan', ['SLACKVEGAN', 'CITY'], '#ffd23a', '#ff5a1a', 1024, 372);
  // the subway station: white tile with a maroon band, terrazzo, the yellow platform edge, blue columns, the train's steel
  MAT.subwayTile = S2({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#e8e4d8';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#b8b2a4';
      g.lineWidth = 2;
      for (let y = 0; y <= h; y += 16) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
      }
      for (let y = 0; y < h; y += 16)
        for (let x = ((y / 16) % 2) * 16; x <= w; x += 32) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y + 16);
          g.stroke();
        }
      g.fillStyle = '#7a2a2a';
      g.fillRect(0, 96, w, 10);
      dots(g, w, h, 900, ['#00000022', '#6a5a3a33'], 1, 3, 0.4);
    }),
    roughness: 0.35
  });
  MAT.stationFloor = S2({
    map: T(128, 128, (g, w, h) => {
      g.fillStyle = '#8a8478';
      g.fillRect(0, 0, w, h);
      dots(g, w, h, 2500, ['#5a564e', '#a8a294', '#2a2a2a'], 1, 3, 0.5);
    }),
    roughness: 0.6
  });
  MAT.stationCeil = S2({ color: 0x8e8a84, roughness: 0.95, emissive: 0x2a2a2c, emissiveIntensity: 0.6 });
  MAT.stairStone = S2({ map: TX.concrete, color: 0x9a9488, roughness: 0.9 });
  MAT.ballast = S2({
    map: T(64, 64, (g, w, h) => {
      g.fillStyle = '#3a3632';
      g.fillRect(0, 0, w, h);
      dots(g, w, h, 900, ['#5a5650', '#222', '#6a5a48'], 1, 4, 0.7);
    }),
    roughness: 1
  });
  MAT.platformEdge = S2({ color: 0xe8c020, roughness: 0.6 });
  MAT.tunnelBlack = S2({ color: 0x0c0c0e, roughness: 1 });
  MAT.columnBlue = S2({ color: 0x2f5a8a, roughness: 0.5, metalness: 0.4 });
  MAT.carSteel = S2({
    map: T(64, 64, (g, w, h) => {
      for (let x = 0; x < w; x += 8) {
        g.fillStyle = x % 16 ? '#b8bcc0' : '#d4d8dc';
        g.fillRect(x, 0, 8, h);
      }
    }),
    roughness: 0.45,
    metalness: 0.3
  });
  MAT.carSeat = S2({ color: 0xd8742a, roughness: 0.5 });
  MAT.paintPurple = S2({ color: 0x7a3aa8, roughness: 0.5 });
  MAT.signStation = S2({
    map: T(512, 80, (g, w, h) => {
      g.fillStyle = '#141414';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4f4f0';
      g.font = '700 44px Helvetica, Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('Slackvegan Av', w / 2 - 30, h / 2 + 2);
      g.fillStyle = '#ffcc1a';
      g.beginPath();
      g.arc(w - 50, h / 2, 26, 0, 7);
      g.fill();
      g.fillStyle = '#141414';
      g.font = '700 36px Helvetica, Arial, sans-serif';
      g.fillText('Q', w - 50, h / 2 + 2);
    }),
    roughness: 0.6
  });
  neonSign('signSubway', ['SUBWAY'], '#ffffff', '#7affb0', 384, 128);
  MAT.gateOrange = S2({ color: 0xff6a1a, roughness: 0.45, metalness: 0.2, emissive: 0x401400, emissiveIntensity: 0.6 });
  MAT.catFur = S2({ color: 0x18181a, roughness: 0.95 });
  MAT.catWhite = S2({ color: 0xeeeae2, roughness: 0.95 });
  MAT.catEye = B(0x9cff3a);
  MAT.terracotta = S2({ color: 0xb5562e, roughness: 0.9 });
  MAT.cardboard = S2({
    map: T(64, 64, (g, w, h) => {
      g.fillStyle = '#b48a5a';
      g.fillRect(0, 0, w, h);
      dots(g, w, h, 300, ['#8a6640', '#c8a070'], 1, 2, 0.5);
      g.fillStyle = '#c8b48a';
      g.fillRect(0, 28, w, 8);
    }),
    roughness: 0.95
  });
  MAT.towerWood = S2({
    map: T(128, 128, (g, w, h) => {
      for (let x = 0; x < w; x += 8) {
        g.fillStyle = ['#6e5038', '#7a5a3e', '#5e4430'][(x / 8) % 3];
        g.fillRect(x, 0, 8, h);
      }
      dots(g, w, h, 600, ['#3a2a1e', '#9a7a5a'], 1, 3, 0.4);
    }),
    roughness: 0.95
  });
  for (const [k, hex] of [
    ['cloth1', 0xe8e4da],
    ['cloth2', 0x3d6ab0],
    ['cloth3', 0xd84a4a],
    ['cloth4', 0xe8c040]
  ])
    MAT[k] = S2({ color: hex, roughness: 0.95, side: THREE.DoubleSide });
  MAT.lightShaft = new THREE.MeshBasicMaterial({
    color: 0xffc890,
    transparent: true,
    opacity: 0.06,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
    fog: false
  });
}
// the city beyond the block: towers in the haze, lit windows, a few water towers on their roofs
function nycBackdrop() {
  const R = (() => {
    let s = 9191;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
  const [c, g] = cnv(256, 256);
  g.fillStyle = '#5a5258';
  g.fillRect(0, 0, 256, 256);
  for (let y = 8; y < 256; y += 32)
    for (let x = 6; x < 256; x += 24) {
      const lit = R() < 0.14;
      g.fillStyle = lit ? '#ffcf88' : R() < 0.5 ? '#3a3640' : '#46424c';
      g.fillRect(x, y, 13, 18);
    }
  const t = tex(c),
    roof = new THREE.MeshStandardMaterial({ color: 0x3e3a3a, roughness: 0.95 });
  const mats = [0x8a7c78, 0x7a7484, 0x9a8a7a, 0x6e6a76].map(col => {
    const side = new THREE.MeshStandardMaterial({
      map: t,
      color: col,
      roughness: 0.9,
      emissive: 0xffc070,
      emissiveMap: t,
      emissiveIntensity: 0.12
    });
    return [side, side, roof, roof, side, side];
  }); // BoxGeometry's faces: ±x, ±y (the roof: a solid colour), ±z
  const TILE = 9,
    PITCH = TILE / 8,
    snap = v => Math.max(2, Math.round(v / PITCH)) * PITCH; // whole windows on every face
  const tower = (w, h, d) => {
    const g = new THREE.BoxGeometry(w, h, d),
      p = g.attributes.position,
      n = g.attributes.normal,
      uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) + w / 2,
        Y = p.getY(i) + h / 2,
        Z = p.getZ(i) + d / 2; // from the face's corner and the ground: windows start at the edge
      if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, Z / TILE, Y / TILE);
      else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0, 0);
      else uv.setXY(i, X / TILE, Y / TILE);
    }
    return g;
  };
  for (let i = 0; i < 150; i++) {
    const near = i < 70,
      a = R() * Math.PI * 2,
      rad = near ? 68 + R() * 32 : 105 + R() * 70,
      w = 9 + R() * 16,
      d = 9 + R() * 16,
      h = near ? 10 + R() * 24 : 18 + R() * (R() < 0.15 ? 120 : 55); // a ring of low blocks round the map, towers beyond
    const x = Math.cos(a) * rad,
      z = 7 + Math.sin(a) * rad;
    if (Math.abs(z - 6) < 9 && Math.abs(x) > 60) continue; // the El's corridor stays open: the avenue's vista
    const W = snap(w),
      D = snap(d),
      Hh = snap(h),
      geo = tower(W, Hh, D),
      m = new THREE.Mesh(geo, mats[i % 4]);
    m.position.set(x, Hh / 2, z);
    playRoot.add(m);
    if (R() < 0.3) {
      const wt = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 3, 10), MAT.towerWood);
      wt.position.set(x + (R() - 0.5) * W * 0.5, Hh + 1.5, z);
      playRoot.add(wt);
      const cn = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.3, 10), MAT.roofDark);
      cn.position.set(wt.position.x, Hh + 3.6, z);
      playRoot.add(cn);
    }
  }
}
function nycTick(dt) {
  NYC.t += dt;
  const t = NYC.t;
  for (const s of NYC.flick) {
    const k = Math.sin(t * 0.6 + s.p * 3) > 0.96 ? (Math.random() < 0.5 ? 0.2 : 1) : 1;
    s.m.color.copy(s.base).multiplyScalar(k);
  } // a tired neon tube now and then
}
// ============================================================ Clappy Park (theme 'park'): shop windows and signs, paving, petals, the
// sky's clouds and the city round the block (owner, 2026-11-27: "get it all done"). Its own random stream, so no other map changes.
const PARK = { t: 0, petals: null, pv: null, clouds: null };
const PARK_SHOPS = [
  ['CLAPPY CAFE', '#2e5a46', '#f4e6c4', 'cafe'],
  ['RAMEN', '#9a2a22', '#fff2dc', 'ramen'],
  ['BOBA TEA', '#f2b8d2', '#5a2a48', 'boba'],
  ['BOOKS', '#2a3a5e', '#f0d890', 'books'],
  ['FLOWERS', '#f4f0e6', '#c0446a', 'flowers'],
  ['ARCADE', '#2a1a40', '#7af0ff', 'arcade'],
  ['WHOOP SHOP', '#e0a020', '#1a1a1a', 'whoop'],
  ['LAUNDRY', '#8ac4dc', '#1e3c5a', 'laundry']
];
// ============================================================ House of Giants (theme 'house', bob 2026-12-13): an ordinary home seen
// by a bug. Its own random stream (no rnd()), so every other map looks as it did. Textures are drawn for the 8x scale: a 2 m tile
// of floor is 25 cm of real oak (two planks), a metre of couch is 12 cm of real weave.
// The Impossible Playground (bob, 2026-12-14): an abandoned test facility. Plain colours and canvas signs, no random draws, so every
// other map looks as it did.
function facilityMats() {
  const g = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, ...o });
  const tex = (map, c, o = {}) => new THREE.MeshStandardMaterial({ map, color: c, roughness: 0.9, metalness: 0, ...o });
  MAT.impConcrete = tex(TX.concrete, 0xb4afa6);
  MAT.impYardFloor = tex(TX.concrete, 0x8d8a84);
  MAT.impWall = g(0xcfc6b6, { roughness: 0.95 });
  MAT.impFloor = g(0x8f8b84, { roughness: 0.7 });
  MAT.impTrim = g(0x3b4146, { roughness: 0.5, metalness: 0.4 });
  MAT.impShell = g(0x5b6166, { roughness: 0.7, metalness: 0.3 });
  MAT.impPlate = std2(TX.metalPlate, 0x9a9890, { roughness: 0.6, metalness: 0.5 });
  MAT.impSteel = g(0x4a5055, { roughness: 0.45, metalness: 0.6 });
  MAT.impYellow = g(0xd8a422, { roughness: 0.55, metalness: 0.2 });
  MAT.impRed = g(0x8c3b2b, { roughness: 0.6, metalness: 0.3 });
  MAT.impGreen = g(0x3f6a52, { roughness: 0.6, metalness: 0.3 });
  MAT.impBrass = g(0xb08a3e, { roughness: 0.35, metalness: 0.75 });
  MAT.impKiln = tex(TX.brick, 0x9a5a44);
  MAT.impLadle = g(0x2e2a28, { roughness: 0.8, metalness: 0.4 });
  MAT.impRubber = g(0x1f2022, { roughness: 0.9 });
  MAT.impGrate = std2(TX.metalPlate, 0x6c6e70, { roughness: 0.5, metalness: 0.6 });
  MAT.impSlag = g(0x3a3330, { roughness: 1 });
  MAT.impWater = g(0x1a2a30, { roughness: 0.08, metalness: 0.4 });
  MAT.impWindow = new THREE.MeshBasicMaterial({ color: 0xc8d4dc });
  MAT.impLamp = new THREE.MeshBasicMaterial({ color: 0xfff0d6, toneMapped: false });
  MAT.impMolten = new THREE.MeshBasicMaterial({ color: 0xff6a18, toneMapped: false });
  MAT.impGyreGlow = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, toneMapped: false });
  const sg = (lines, col, glow, w = 1024, h = 128) =>
    new THREE.MeshBasicMaterial({ map: signTex(lines, col, glow, w, h), toneMapped: false });
  MAT.impSignTitle = sg(['THE IMPOSSIBLE PLAYGROUND'], '#e8e2d2', '#8a7a5a', 1024, 132);
  MAT.impSignScale = sg(['SCALE 1 : 7.2'], '#ffd23a', '#a06a00', 1024, 128);
  MAT.impSignSealed = sg(['SECTOR SEALED'], '#ff5a3a', '#a01a00', 1024, 128);
  MAT.impSignFoundry = sg(['01 · FOUNDRY'], '#ffb04a', '#a04a00', 1024, 160);
  MAT.impSignUnder = sg(['06 · UNDERWORKS'], '#9fe0ff', '#1a5a7a', 1024, 140);
  MAT.impSignMachine = sg(['03 · MACHINE'], '#9fe8ff', '#1a6a8a', 1024, 136);
  MAT.impSignOver = sg(['04 · OVERGROWTH'], '#b4f08a', '#2a6a1a', 1024, 136);
  MAT.impSignHouse = sg(["02 · GIANTS' HOUSE"], '#ffd6a0', '#8a4a1a', 1024, 136);
  MAT.impSignToys = sg(['05 · TOY DISTRICT'], '#ff9ad6', '#8a1a6a', 1024, 136);
  MAT.impSignSlag = sg(['SLAG CHUTE'], '#ffd23a', '#a06a00', 512, 80);
  MAT.impSignShaft = sg(['MAINTENANCE'], '#ffd23a', '#a06a00', 512, 80);
  MAT.impSignPump = sg(['PUMP HALL'], '#9fe0ff', '#1a5a7a', 512, 80);
  function std2(map, c, o) {
    return new THREE.MeshStandardMaterial({ map, color: c, roughness: 0.85, metalness: 0, ...o });
  }
}
// the facility's slow life: molten metal breathing (drawn only)
function facilityTick(dt) {
  const t = performance.now() / 1000;
  MAT.impMolten.color.setRGB(1, 0.36 + 0.07 * Math.sin(t * 1.7) + 0.03 * Math.sin(t * 5.3), 0.08);
  MAT.impGyreGlow.color.setHSL(0.53, 0.9, 0.72 + 0.06 * Math.sin(t * 0.6));
}
// The Edge (bob, 2026-12-15): an abandoned coastal resort on a headland, late afternoon. Weathered, not glossy: salt-stained
// concrete, faded stucco, rust, layered rock, dry grass, a grey-green sea. Its own random stream (nothing else moves).
// The Edge's natural rock: weathered grey-tan stone, no strata bands (the shape and the vertex colours do that); its own stream
function egCliffTex(T) {
  let s = 77141;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return T(512, 512, (g, w, h) => {
    g.fillStyle = '#7f7a72';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = R() * w,
        y = R() * h,
        r = 10 + R() * 60;
      g.fillStyle = ['rgba(150,142,128,0.25)', 'rgba(95,88,78,0.25)', 'rgba(120,112,98,0.3)', 'rgba(170,165,150,0.18)'][(R() * 4) | 0];
      g.beginPath();
      g.ellipse(x, y, r, r * (0.4 + R() * 0.6), R() * 3, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 30000; i++) {
      g.fillStyle = ['#000', '#fff', '#5b5246', '#a39a88'][(R() * 4) | 0];
      g.globalAlpha = 0.18;
      const z = 1 + R() * 2;
      g.fillRect(R() * w, R() * h, z, z);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 70; i++) {
      // cracks
      let x = R() * w,
        y = R() * h;
      g.strokeStyle = 'rgba(35,30,25,' + (0.25 + R() * 0.3) + ')';
      g.lineWidth = 0.8 + R() * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (R() - 0.5) * 50;
        y += (R() - 0.3) * 40;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}
// The Edge. All of the coastal dressing lives on the render side. Nothing
// here changes a survey object, its transform, or the flight recorder.
function edgeClouds(g) {
  let seed = 7621;
  const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 39; i++) {
    const x = r() * 1024, y = 156 + r() * 95, size = (264 - y) * (0.4 + r());
    const fill = g.createLinearGradient(0, y - size * .23, 0, y + size * .035);
    fill.addColorStop(0, '#ffefd4');
    fill.addColorStop(.45, '#ffe0bb');
    fill.addColorStop(1, '#cc8a86');
    g.fillStyle = fill;
    g.globalAlpha = .22 + r() * .35;
    g.beginPath();
    for (let j = 0; j < 15; j++) {
      const u = r() - .5, h = (.035 + r() * .14) * (1 - 3.7 * u * u) * size;
      for (const shift of [-1024, 0, 1024]) {
        const cx = x + size * u + shift;
        g.moveTo(cx + size * .22, y - h * .72);
        g.ellipse(cx, y - h * .72, size * .22, h, 0, 0, Math.PI * 2);
      }
    }
    g.fill();
  }
  g.globalAlpha = 1;
}

// Two readings of the same small ripple field. The narrow path of sunlight
// depends on viewing direction, so it stays over the sea as the quad turns.
function edgeWater(R) {
  const [c, g] = cnv(256, 256);
  g.fillStyle = '#787878';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const x = R()*256, y = R()*256, w = 1+R()*14, h = 0.5+R()*1.6;
    g.fillStyle = R() < .48 ? 'rgba(6,6,6,.48)' : 'rgba(255,255,255,.66)';
    for (const dx of [-256,0,256]) {
      g.beginPath();
      g.ellipse(x+dx,y,w,h,(R()-.5)*.1,0,Math.PI*2);
      g.fill();
    }
  }
  const sea = new THREE.MeshBasicMaterial({ map:tex(c,1,false), vertexColors:true });
  sea.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 coastP;\n' + shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\ncoastP=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 coastP;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 st=coastP.xz;
      vec2 q=vec2(dot(st,vec2(.75,.66)),dot(st,vec2(-.66,.75)));
      float a=texture2D(map,q*vec2(.031,.091)).r;
      float b=texture2D(map,st*vec2(.054,.071)+.045*a).r;
      float wave=.6*a+.4*b;
      diffuseColor.rgb *= .64+.82*wave;
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 ray=normalize(coastP-cameraPosition);
      float reflection=smoothstep(.947,1.,dot(ray,normalize(vec3(-62.,-24.,70.)))+.012*(wave-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.58,.63),.62*pow(1.-abs(ray.y),5.));
      diffuseColor.rgb+=vec3(1.,.64,.32)*reflection*reflection*(.17+1.65*smoothstep(.54,.79,wave));
    `);
  };
  return sea;
}
function edgeShoals(mesh, extent) {
  // Concentrate vertices around the cove. The rest of the ocean is four
  // strips running to the fog line. Keep the original plane at sea level.
  const n = 48, geo = new THREE.PlaneGeometry(extent,extent,n,n);
  const p = geo.attributes.position, colors = new Float32Array(p.count*3);
  const dist = i => i === 0 ? -extent/2 : i === n ? extent/2 : (i-n/2)*3.8;
  const shallow = new THREE.Color(0x35aa9f), blue = new THREE.Color(0x164960);
  const stones=world.objs.flatMap(o=>o.vis.filter(v=>v.mat==='egCliff' && v.shape==='sphere'));
  for(let i=0;i<p.count;i++){
    const x=dist(i%(n+1)), z=dist(Math.floor(i/(n+1)));
    p.setXYZ(i,x,-z,0);
    let d=30;
    for(const rock of stones)d=Math.min(d,Math.hypot(x-rock.c.x,z-rock.c.z)-rock.r);
    const depth=Math.min(1,Math.max(0,(d+1.5*Math.sin(x*.7+z*.36))/14));
    blue.clone().lerp(shallow,(1-depth)**2*.66).toArray(colors,i*3);
  }
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
  mesh.geometry.dispose();
  mesh.geometry=geo;
}

function edgePaint(R, M) {
  // A 1970s sun and surf motif, bleached where the glaze has broken.
  const paint = (key,w,h,draw) => {
    const [c,g]=cnv(w,h);
    const rect=(color,...args)=>{g.fillStyle=color;g.fillRect(...args)};
    draw(g,rect);
    for(let i=0;i<w*h/8;i++){
      const x=R()*w,y=R()*h;
      rect(R()<.5?'#412d2840':'#fff3d949',x,y,1+R()*2,1.4);
    }
    for(let i=0;i<w*.45;i++){
      const x=R()*w,y=R()*h;
      rect('#6044311a',x,y,1+R()*2,3+R()*h*.24);
      for(let j=0;j<9;j++)rect('#ffe4bc56',x+R()*7,y+R()*6,1+R()*2,R()*2);
    }
    MAT[key]=M({map:tex(c)});
  };
  const tile=(rect,w,h,n)=>{
    for(let i=0;i<w;i+=n)rect('#55393542',i,0,1,h);
    for(let j=0;j<h;j+=n)rect('#55393542',0,j,w,1);
  };
  paint('egFresco',512,256,(g,rect)=>{
    rect('#f8dac4',0,0,512,256);
    for(let i=0;i<22;i++){
      const a=i*.2856;
      g.beginPath();g.moveTo(186,130);
      for(const t of [a,a+.145])g.lineTo(186+450*Math.cos(t),130+450*Math.sin(t));
      g.fillStyle='#efb57b';g.fill();
    }
    for(const [r,color] of [[102,'#f9dcaa'],[96,'#bf5342'],[78,'#ef7c4a'],[59,'#ffc04e']]){
      g.fillStyle=color;g.beginPath();g.arc(186,130,r,0,Math.PI*2);g.fill();
    }
    for(const [j,color] of ['#fce2ac','#407779','#24445b','#4da49c','#fbdaa6','#297280','#234259'].entries()){
      g.beginPath();g.moveTo(0,256);
      for(let x=0;x<=512;x+=4)g.lineTo(x,116+j*17+Math.sin(x*.018+j*.25)*26+Math.cos(x*.031)*9);
      g.lineTo(512,256);g.fillStyle=color;g.fill();
    }
    for(const [x,y,s] of [[292,62,15],[335,76,10],[274,85,7],[389,51,12]]){
      g.beginPath();g.moveTo(x-s,y);g.quadraticCurveTo(x-s*.3,y,x,y+s*.42);g.quadraticCurveTo(x+s*.3,y,x+s,y-3);
      g.strokeStyle='#344751';g.lineWidth=2.6;g.stroke();
    }
    tile(rect,512,256,8);
  });
  for(const [key,base,band] of [['egIvory','#edcfaf','#287e82'],['egCoral','#d77a59','#8e4136'],['egMarine','#6aa9a9','#214457']]){
    paint(key,256,256,(g,rect)=>{
      rect(base,0,0,256,256);
      for(const [y,h,color] of [[0,10,band],[11,5,'#faaf57'],[17,5,'#fff0ce'],[201,4,band],[208,3,'#ffd187'],[216,40,band]])rect(color,0,y,256,h);
      tile(rect,256,256,16);
      for(let x=0;x<256;x+=32){
        g.beginPath();g.moveTo(x,244);g.lineTo(x+16,224);g.lineTo(x+32,244);
        g.strokeStyle='#f5d49c';g.lineWidth=4;g.stroke();
      }
      const shadow=g.createLinearGradient(0,0,0,70);
      shadow.addColorStop(0,'#442f30a6');shadow.addColorStop(1,'#442f3000');rect(shadow,0,0,256,70);
    });
  }
  paint('egSiding',256,256,(g,rect)=>{
    rect('#b75638',0,0,256,256);
    for(let x=0;x<256;x+=16){
      rect('#643a38',x,0,5,256);rect('#e99c65',x+6,0,2,256);
      for(const y of [9,243])rect('#382a29',x+9,y,3,3);
      rect('#68413488',x+8,12,4,R()*99);
    }
    rect('#382e33',0,0,256,6);
    rect('#62353193',0,224,256,32);
    rect('#efbb75ad',0,185,256,11);
  });
  paint('egChevron',256,64,(g,rect)=>{
    rect('#154b59',0,0,256,64);
    for(let i=0;i<256;i+=64){
      for(let k=0;k<3;k++){
        g.beginPath();g.moveTo(i+10*k,4);g.lineTo(i+10*k+25,32);g.lineTo(i+10*k,60);
        g.lineWidth=8;g.strokeStyle=['#bf513a','#ef8b4e','#f9d28c'][k];g.stroke();
      }
    }
  });
  paint('egFloor',256,256,(g,rect)=>{
    rect('#82736c',0,0,256,256);
    for(let i=0;i<256;i+=32)for(let j=0;j<256;j+=32){
      rect(((i+j)/32)%2?'#72958e':'#ccb590',i+1,j+1,31,31);
      rect('#264354',i+12,j+12,7,7);
    }
  });
  paint('egBoards',128,512,(g,rect)=>{
    rect('#573522',0,0,128,512);
    for(let x=0;x<128;x+=8)for(let y=-R()*96;y<512;y+=96)
      rect(['#dda264','#c6884f','#f1c583'][Math.floor(R()*3)],x,y,7.5,95.5);
    rect('#ab473a',0,485,128,3);
    for(let x=16;x<128;x+=16){
      const y=380+Math.abs(64-x)*.45;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+4,y+8);g.lineTo(x-4,y+8);
      g.fillStyle='#4a3436';g.fill();
    }
  });
  paint('egCanopy',128,128,(g,rect)=>{
    rect('#89937c',0,0,128,128);
    for(let i=0;i<1450;i++)rect(['#30464c','#6c8052','#95aa6d','#c5c081','#4e674e'][i%5],R()*128,R()*128,2+R()*7,2+R()*4);
  });
  MAT.egCanopy.vertexColors=true;
  MAT.egCanopy.side=THREE.DoubleSide;
  MAT.egSiding.vertexColors=true;
  MAT.egGlass.color.setHex(0x518790);
  MAT.egGlass.opacity=.51;
  MAT.egCoaster.color.setHex(0x77dfce).multiplyScalar(1.21);
  MAT.egRail.color.setHex(0xffdf9a).multiplyScalar(2.8);
  MAT.egRust.color.setHex(0xefb78b).multiplyScalar(1.45);
  MAT.egConc.color.setHex(0xadc4cf);
  MAT.egConcDark.color.setHex(0x728c9e);
  MAT.egSeat.color.setHex(0xb74137);
  MAT.egGrass.color.setHex(0xbac685);
  MAT.egCliff.color.setHex(0xb7b6c5);
  MAT.egBark.color.setHex(0xd7aa80);
  MAT.egFrond.color.setHex(0xb69849);
}

// Flush with the slab and behind the existing lane and approach decals.
function edgeFloors(merge) {
  const hall=world.objs.find(o=>o.name==='Bowling Lanes');
  if(!hall)return;
  const g=new THREE.PlaneGeometry(39.98,25.98);
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*10,uv.getY(i)*6.5);
  const m=new THREE.Mesh(g,decalMat(MAT.egFloor,1));
  m.position.set(-40,8,-3);
  m.rotation.x=-Math.PI/2;
  m.receiveShadow=true;
  m.userData.oid=hall.id;
  if(merge)staticAdd(m,{c:m.position});
  else objRoot.add(m);
}

function edgeFinish(o,v,m) {
  const mat=v.mat, name=o.name;
  if(v.col || !mat?.startsWith('eg'))return;
  if(v.shape==='cliffsheet'){
    // Keep the vertical projection continuous across creases. Switching UV
    // axes independently per vertex used to stretch streaks across a lip.
    const {position:p,uv,color}=m.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),u=v.ax==='x'?p.getX(i):p.getZ(i),d=v.ax==='x'?p.getZ(i):p.getX(i);
      uv.setXY(i,u/8,(y+d*.29)/5);
      const moss=Math.max(0,1-(v.y1-y)/1.9)*(.54+.32*Math.sin(u*2.1+d));
      const shade=.9+.16*Math.sin(y*3+u*.16)+.06*Math.cos(y*11+u*.45);
      color.setXYZ(i,color.getX(i)*shade*(1-moss*.5),color.getY(i)*shade*(1+moss*.26),color.getZ(i)*shade*(1-moss*.56));
    }
    return;
  }
  if(mat==='egFoam'){
    // Irregular surf instead of hard white discs.
    m.geometry.dispose();
    m.geometry=new THREE.RingGeometry(v.r*.58,v.r,24,2);
    m.rotation.x=-Math.PI/2;
    const p=m.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const a=Math.atan2(p.getY(i),p.getX(i)),k=1+.11*Math.cos(5*a+v.c.x)+.055*Math.sin(11*a);
      p.setXY(i,p.getX(i)*k,p.getY(i)*k);
    }
    return;
  }
  if(mat==='egFrond'){
    const length=Math.hypot(v.a.x-v.b.x,v.a.y-v.b.y,v.a.z-v.b.z);
    const p=[],uv=[],idx=[];
    for(let j=0;j<=10;j++){
      const t=j/10,w=(j%2?.16:.27)*Math.sin(t*Math.PI);
      const a=(t-.5)*length,b=.4*Math.sin(t*Math.PI);
      p.push(-w,a,b,0,a,b+.07,w,a,b);
      uv.push(0,t,.5,t,1,t);
      for(const i of [j*3,j*3+1])if(j)idx.push(i-3,i,i+1,i-3,i+1,i-2);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
    g.computeVertexNormals();m.geometry.dispose();m.geometry=g;
    return;
  }
  if(v.shape==='sphere'&&['egShrub','egShrubDry','egPine','egVine'].includes(mat)){
    const g=m.geometry,p=g.attributes.position;
    const color=new THREE.Color(mat==='egShrubDry'?0xedbc74:mat==='egPine'?0x88bda7:0xcad776);
    const colors=[],pos=[],uv=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const k=.956+.075*Math.sin(7*x+3*z+o.id)*Math.cos(y*6+v.c.x);
      pos.push(x*k,y*k,z*k);
      uv.push(g.attributes.uv.getX(i),g.attributes.uv.getY(i));
      const shade=.82+.56*y/v.r+.14*Math.cos(x*7+z*6);
      color.clone().multiplyScalar(shade).toArray(colors,3*i);
    }
    // Short uneven sprays break up the outlines, following the solid crown.
    for(let i=0;i<42;i++){
      const a=i*2.4+v.c.z, h=i/21-1, r=Math.sqrt(1-h*h);
      const x=r*Math.cos(a),z=r*Math.sin(a),s=v.r*.21;
      const tip=v.r+Math.min(.095,v.r*.14)*(.75+.25*Math.sin(a*4));
      pos.push(x*v.r*.91-z*s,h*v.r*.9,z*v.r*.91+x*s,
        x*tip,h*tip,z*tip,
        x*v.r*.91+z*s,h*v.r*.95-s*.36,z*v.r*.91-x*s);
      uv.push(0,0,.14,.23,.24,0);
      for(const value of [.76,1.62,.81])
        color.clone().multiplyScalar((.88+h*.5)*value).toArray(colors,colors.length);
    }
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.deleteAttribute('normal');g.computeVertexNormals();
    m.material=MAT.egCanopy;
    return;
  }
  if(v.shape!=='box'||v.rock)return;
  const g=m.geometry,{position:p,uv,normal:n}=g.attributes;
  const mural=name==='Complex East Wall'||name==='Bowling Hall South Wall';
  let key=mat;
  if(mural)key='egFresco';
  else if(mat.startsWith('egStucco'))key=mat==='egStuccoBlue'?'egMarine':mat==='egStucco'?'egCoral':'egIvory';
  else if(name==='Masking Unit Panel'||(name==='Lobby Front'&&v.h.x>8&&v.c.y>15))key='egChevron';
  else if(mat==='egLane')key='egBoards';
  else if(mat==='egRust'&&['Container','Sawtooth Roof','Water Tower Tank','Conveyor Gallery','Roll-up Door','Pinsetter','Station Roof'].includes(name))key='egSiding';
  if(key===mat)return;
  m.material=MAT[key];
  const colors=key==='egSiding'?new Float32Array(p.count*3):null;
  const tint=new THREE.Color(['Container','Pinsetter','Station Roof'].includes(name)?0x76dcff:0xffe3cb);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)+v.c.x,y=p.getY(i)+v.c.y,z=p.getZ(i)+v.c.z;
    const u=Math.abs(n.getX(i))>.5?z:x, t=Math.abs(n.getY(i))>.5?z:y;
    if(mural)uv.setXY(i,name==='Complex East Wall'?(10-z)/26:(x+60)/20,(y-8)/12);
    else if(key==='egBoards')uv.setXY(i,.5+p.getX(i)/(2*v.h.x),(6-z)/16.4);
    else if(key==='egChevron')uv.setXY(i,u/6,.5+p.getY(i)/(2*v.h.y));
    else if(colors){
      uv.setXY(i,u/3,t/3);
      tint.clone().multiplyScalar(.8+.27*p.getY(i)/v.h.y).toArray(colors,3*i);
    } else uv.setXY(i,u/4,t/4);
  }
  if(colors)g.setAttribute('color',new THREE.BufferAttribute(colors,3));
}

function edgeMats() {
  const R = (() => {
    let s = 51177;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
  // Bake the same detail into smaller diffuse maps. Reserve the larger canvases
  // for continuous artwork which spans a whole facade.
  const T = (w, h, draw, srgb = true) => {
    const [c, g] = cnv(w / 2, h / 2);
    g.scale(0.5, 0.5);
    draw(g, w, h);
    return tex(c, 1, srgb);
  };
  const M = ({ roughness, metalness, ...opts } = {}) =>
    new THREE.MeshLambertMaterial({ ...opts, userData: { headland: true } });
  const spk = (g, w, h, n, cols, s0 = 1, s1 = 3, a = 0.3) => {
    for (let i = 0; i < n; i++) {
      g.globalAlpha = a * R();
      g.fillStyle = cols[(R() * cols.length) | 0];
      const s = s0 + R() * (s1 - s0);
      g.fillRect(R() * w, R() * h, s, s);
    }
    g.globalAlpha = 1;
  };
  const blot = (g, w, h, n, rgb, r0, r1, a) => {
    for (let i = 0; i < n; i++) {
      const x = R() * w,
        y = R() * h,
        r = r0 + R() * (r1 - r0),
        gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${rgb},${a * (0.4 + 0.6 * R())})`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      for (const dx of [-w, 0, w])
        for (const dy of [-h, 0, h])
          if (Math.abs(x + dx - w / 2) < w / 2 + r && Math.abs(y + dy - h / 2) < h / 2 + r)
            g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  };
  // runoff: dark streaks down a wall from its ledges (salt and rain), wrapping top to bottom
  const streaks = (g, w, h, n, rgb, a, L0, L1) => {
    for (let i = 0; i < n; i++) {
      const x = R() * w,
        y = R() * h,
        L = L0 + R() * (L1 - L0),
        wd = 2 + R() * 14,
        gr = g.createLinearGradient(0, y, 0, y + L);
      gr.addColorStop(0, `rgba(${rgb},${a * (0.5 + R() * 0.5)})`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.fillRect(x, y, wd, L);
      if (y + L > h) g.fillRect(x, y - h, wd, L);
    }
  };
  const crk = (g, w, h, n, col) => {
    g.strokeStyle = col;
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      let x = R() * w,
        y = R() * h,
        a = R() * 6.28;
      g.lineWidth = 0.6 + R() * 1.4;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0, L = 6 + R() * 26; k < L; k++) {
        a += (R() - 0.5) * 0.9;
        x += Math.cos(a) * 4;
        y += Math.sin(a) * 4;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  };
  const base = (g, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(0, 0, w, h);
  };
  // concrete, salt-stained: tie holes, form lines, runoff
  const concrete = (col, dark) =>
    T(512, 512, (g, w, h) => {
      base(g, w, h, col);
      spk(g, w, h, 16000, ['#000000', '#ffffff', dark], 1, 3, 0.16);
      blot(g, w, h, 26, '40,36,30', 20, 90, 0.16);
      blot(g, w, h, 10, '200,196,180', 30, 80, 0.12);
      streaks(g, w, h, 70, '30,26,22', 0.28, 40, 220);
      streaks(g, w, h, 12, '110,60,30', 0.22, 30, 140); // rust bleeding from rebar
      g.fillStyle = 'rgba(0,0,0,0.12)';
      for (let y = 0; y < h; y += 85) g.fillRect(0, y, w, 2); // form lines every ~1 m
      for (let x = 42; x < w; x += 128) for (let y = 42; y < h; y += 85) g.fillRect(x, y, 4, 4);
      crk(g, w, h, 10, 'rgba(20,16,12,0.45)');
    });
  TX.egConc = concrete('#a8a499', '#6c685f');
  TX.egConcDark = concrete('#7f7c74', '#4c4a45');
  TX.egConcFloor = T(512, 512, (g, w, h) => {
    base(g, w, h, '#8d8a82');
    spk(g, w, h, 18000, ['#000', '#fff', '#6a665e'], 1, 3, 0.18);
    blot(g, w, h, 40, '30,28,24', 20, 110, 0.2);
    blot(g, w, h, 14, '90,80,40', 20, 70, 0.12); // old puddles
    crk(g, w, h, 18, 'rgba(20,16,12,0.5)');
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fillRect(0, 0, w, 2);
    g.fillRect(0, 0, 2, h);
  });
  // stucco: a once-warm resort colour, faded and blotched by salt, runoff under every ledge
  const stucco = (col, hi) =>
    T(512, 512, (g, w, h) => {
      base(g, w, h, col);
      spk(g, w, h, 20000, ['#000', '#fff', hi], 1, 2, 0.12);
      blot(g, w, h, 40, '235,228,210', 30, 110, 0.2); // bleached patches
      blot(g, w, h, 20, '70,60,50', 20, 80, 0.14);
      streaks(g, w, h, 90, '45,38,32', 0.3, 60, 260);
      for (let i = 0; i < 9; i++) {
        // flaked-off render showing the block under it
        const x = R() * w,
          y = R() * h,
          rw = 20 + R() * 60,
          rh = 14 + R() * 36;
        g.fillStyle = 'rgba(150,145,135,0.55)';
        g.beginPath();
        g.ellipse(x, y, rw / 2, rh / 2, R() * 3, 0, 7);
        g.fill();
      }
      crk(g, w, h, 8, 'rgba(40,30,24,0.4)');
    });
  TX.egStucco = stucco('#c49a7c', '#e0bfa0'); // faded terracotta
  TX.egStuccoPale = stucco('#d6ccb8', '#efe6d4'); // bleached cream
  TX.egStuccoBlue = stucco('#8ea3a6', '#b8c8c6'); // faded sea blue
  // rock: layered sedimentary coast (strata bands, joints, lichen, dark wet foot)
  const rock = (c0, c1, c2) =>
    T(512, 512, (g, w, h) => {
      base(g, w, h, c0);
      let y = 0;
      while (y < h) {
        const bh = 10 + R() * 46;
        g.fillStyle = [c0, c1, c2][(R() * 3) | 0];
        g.globalAlpha = 0.35 + R() * 0.35;
        g.fillRect(0, y, w, bh);
        g.globalAlpha = 0.5;
        g.fillStyle = 'rgba(25,20,16,0.6)';
        g.fillRect(0, y + bh - 2, w, 2 + R() * 2);
        y += bh;
      }
      g.globalAlpha = 1;
      spk(g, w, h, 26000, ['#000', '#fff', c2, '#3a3028'], 1, 3, 0.22);
      for (let i = 0; i < 40; i++) {
        // vertical joints
        const x = R() * w,
          y0 = R() * h;
        g.strokeStyle = 'rgba(20,16,12,0.5)';
        g.lineWidth = 1 + R() * 2;
        g.beginPath();
        g.moveTo(x, y0);
        g.lineTo(x + (R() - 0.5) * 10, y0 + 20 + R() * 70);
        g.stroke();
      }
      blot(g, w, h, 30, '200,190,150', 6, 26, 0.3); // lichen
      blot(g, w, h, 12, '180,120,50', 4, 14, 0.3);
      streaks(g, w, h, 40, '20,18,16', 0.25, 40, 180);
    });
  TX.egRock = rock('#77716a', '#8a847a', '#57524c');
  TX.egRockDark = rock('#5c544a', '#6d6457', '#3f3a34');
  TX.egRockTop = T(512, 512, (g, w, h) => {
    base(g, w, h, '#7d7560');
    spk(g, w, h, 30000, ['#000', '#5e6a3a', '#9a9070', '#3f4a2a'], 1, 4, 0.35);
    blot(g, w, h, 40, '70,90,40', 20, 70, 0.35); // scrub
    blot(g, w, h, 20, '150,140,110', 20, 60, 0.25);
  });
  TX.egGrass = T(512, 512, (g, w, h) => {
    base(g, w, h, '#8a8456');
    for (let i = 0; i < 9000; i++) {
      const x = R() * w,
        y = R() * h;
      g.strokeStyle = ['#a59c62', '#6e6a3e', '#b8ad78', '#5f6a38', '#7c7a48'][(R() * 5) | 0];
      g.globalAlpha = 0.5;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (R() - 0.5) * 4, y - 3 - R() * 7);
      g.stroke();
    }
    g.globalAlpha = 1;
    blot(g, w, h, 18, '70,62,44', 20, 70, 0.3); // bare earth
  });
  TX.egAsphalt = T(512, 512, (g, w, h) => {
    base(g, w, h, '#5a5753');
    spk(g, w, h, 30000, ['#2e2c2a', '#7a756e', '#8c867c', '#45423f'], 1, 3, 0.45);
    blot(g, w, h, 20, '20,18,16', 30, 90, 0.25);
    blot(g, w, h, 20, '150,145,130', 30, 90, 0.16); // sun-bleached
    crk(g, w, h, 26, 'rgba(15,12,10,0.6)');
    for (let i = 0; i < 26; i++) {
      // weeds in the cracks
      g.fillStyle = 'rgba(80,100,50,0.5)';
      g.fillRect(R() * w, R() * h, 2 + R() * 4, 2 + R() * 3);
    }
  });
  TX.egSand = T(256, 256, (g, w, h) => {
    base(g, w, h, '#b6a684');
    spk(g, w, h, 16000, ['#8c7e62', '#d2c4a2', '#6e6450'], 1, 2, 0.35);
    blot(g, w, h, 10, '90,80,60', 10, 40, 0.2);
  });
  TX.egRust = T(256, 256, (g, w, h) => {
    base(g, w, h, '#6a3d24');
    spk(g, w, h, 12000, ['#3a2012', '#8a5228', '#a8682e', '#2a1a10', '#5a4a3a'], 1, 4, 0.45);
    blot(g, w, h, 16, '40,24,14', 10, 40, 0.4);
    blot(g, w, h, 10, '160,100,50', 10, 40, 0.3);
  });
  // painted steel, chipped down to rust (the coaster's faded sea-green, the rides' red and yellow)
  const chipped = col =>
    T(256, 256, (g, w, h) => {
      base(g, w, h, col);
      spk(g, w, h, 4000, ['#000', '#fff'], 1, 2, 0.12);
      blot(g, w, h, 18, '235,230,220', 10, 40, 0.22); // chalked by the sun
      for (let i = 0; i < 60; i++) {
        g.fillStyle = ['#6a3d24', '#8a5228', '#4a2a18'][(R() * 3) | 0];
        g.globalAlpha = 0.6 + R() * 0.4;
        g.beginPath();
        g.ellipse(R() * w, R() * h, 2 + R() * 10, 1 + R() * 6, R() * 3, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      streaks(g, w, h, 30, '90,48,22', 0.3, 10, 80);
    });
  TX.egCoaster = chipped('#6f8f86');
  TX.egPaintRed = chipped('#9a4a3c');
  TX.egPaintYellow = chipped('#b89a52');
  TX.egPaintBlue = chipped('#5e7a90');
  TX.egPaintWhite = chipped('#c8c2b4');
  TX.egWood = T(256, 256, (g, w, h) => {
    base(g, w, h, '#9a9184');
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = ['#8a8274', '#a69d8e', '#938a7c'][(R() * 3) | 0];
      g.fillRect(0, y, w, 30);
      g.fillStyle = 'rgba(30,26,22,0.7)';
      g.fillRect(0, y + 30, w, 2);
      for (let i = 0; i < 20; i++) {
        g.strokeStyle = 'rgba(50,44,38,0.3)';
        g.beginPath();
        const yy = y + R() * 30;
        g.moveTo(0, yy);
        g.lineTo(w, yy + (R() - 0.5) * 6);
        g.stroke();
      }
    }
    blot(g, w, h, 10, '40,36,30', 10, 40, 0.25);
  });
  TX.egLane = T(512, 512, (g, w, h) => {
    // maple boards along the lane, the finish worn grey down the middle, arrows long gone
    base(g, w, h, '#b89a6a');
    for (let x = 0; x < w; x += 12) {
      g.fillStyle = ['#c0a272', '#ae905e', '#b6976a'][(R() * 3) | 0];
      g.fillRect(x, 0, 11, h);
      g.fillStyle = 'rgba(60,40,20,0.35)';
      g.fillRect(x + 11, 0, 1, h);
    }
    blot(g, w, h, 30, '90,84,74', 20, 80, 0.3);
    blot(g, w, h, 16, '40,30,20', 10, 40, 0.3); // water stains
    spk(g, w, h, 8000, ['#000', '#fff'], 1, 2, 0.12);
  });
  TX.egCarpet = T(256, 256, (g, w, h) => {
    // an old resort carpet: a dull pattern of arcs, faded, with dark stains
    base(g, w, h, '#4a3a4a');
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = ['#6a5a3a', '#3a5a5a', '#7a4a3a'][i % 3];
      g.globalAlpha = 0.5;
      g.lineWidth = 3;
      g.beginPath();
      g.arc((i * 53) % w, (i * 97) % h, 14 + (i % 5) * 6, 0, 3.6);
      g.stroke();
    }
    g.globalAlpha = 1;
    spk(g, w, h, 8000, ['#000', '#888'], 1, 2, 0.2);
    blot(g, w, h, 14, '20,16,14', 16, 60, 0.4);
    blot(g, w, h, 10, '160,150,140', 16, 50, 0.18);
  });
  TX.egTile = T(256, 256, (g, w, h) => {
    base(g, w, h, '#a39c8c');
    for (let x = 0; x < w; x += 32)
      for (let y = 0; y < h; y += 32) {
        g.fillStyle = ['#a8a090', '#9c9484', '#b0a898', '#8e877a'][(R() * 4) | 0];
        g.fillRect(x + 1, y + 1, 30, 30);
      }
    blot(g, w, h, 14, '40,34,28', 16, 60, 0.3);
    crk(g, w, h, 6, 'rgba(20,16,12,0.5)');
  });
  TX.egPool = T(256, 256, (g, w, h) => {
    base(g, w, h, '#7a9a9a');
    for (let x = 0; x < w; x += 16)
      for (let y = 0; y < h; y += 16) {
        g.fillStyle = ['#7fa0a0', '#6e9090', '#86a6a4'][(R() * 3) | 0];
        g.fillRect(x + 1, y + 1, 14, 14);
      }
    blot(g, w, h, 20, '60,70,40', 20, 70, 0.4); // algae
    blot(g, w, h, 12, '40,36,30', 20, 70, 0.3);
  });
  const S = { side: THREE.DoubleSide };
  MAT.egSea = edgeWater(R);
  MAT.egRock = M({ map: TX.egRock, roughness: 0.95, color: 0xd4d4d0 });
  MAT.egRockDark = M({ map: TX.egRockDark, roughness: 0.85, color: 0xd8dcdc });
  MAT.egRockTop = M({ map: TX.egRockTop });
  MAT.egCliff = M({ map: egCliffTex(T), roughness: 0.93, color: 0xbab5ab, vertexColors: true }); // natural rock (rockGeo)
  MAT.egConc = M({ map: TX.egConc });
  MAT.egConcDark = M({ map: TX.egConcDark });
  MAT.egConcFloor = M({ map: TX.egConcFloor });
  MAT.egStucco = M({ map: TX.egStucco, roughness: 0.95 });
  MAT.egStuccoPale = M({ map: TX.egStuccoPale, roughness: 0.95 });
  MAT.egStuccoBlue = M({ map: TX.egStuccoBlue, roughness: 0.95 });
  MAT.egGrass = M({ map: TX.egGrass });
  MAT.egAsphalt = M({ map: TX.egAsphalt });
  MAT.egSand = M({ map: TX.egSand });
  MAT.egRust = M({ map: TX.egRust, roughness: 0.8, metalness: 0.35 });
  MAT.egSteel = M({ color: 0x4c4b48, roughness: 0.6, metalness: 0.55, map: TX.egRust });
  MAT.egCoaster = M({ map: TX.egCoaster, roughness: 0.7, metalness: 0.3 });
  MAT.egRail = M({ color: 0x8a8a86, map: TX.egRust, roughness: 0.55, metalness: 0.6 });
  MAT.egPaintRed = M({ map: TX.egPaintRed, roughness: 0.75, metalness: 0.2 });
  MAT.egPaintYellow = M({ map: TX.egPaintYellow, roughness: 0.75, metalness: 0.2 });
  MAT.egPaintBlue = M({ map: TX.egPaintBlue, roughness: 0.75, metalness: 0.2 });
  MAT.egPaintWhite = M({ map: TX.egPaintWhite, roughness: 0.75, metalness: 0.2 });
  MAT.egWood = M({ map: TX.egWood });
  MAT.egLane = M({ map: TX.egLane, roughness: 0.55 });
  MAT.egCarpet = M({ map: TX.egCarpet });
  MAT.egTile = M({ map: TX.egTile, roughness: 0.7 });
  MAT.egPool = M({ map: TX.egPool, roughness: 0.7 });
  MAT.egDark = M({ color: 0x2a2724, roughness: 0.8, metalness: 0.2 });
  MAT.egSeat = M({ color: 0x5e2e2a, roughness: 1 });
  MAT.egScreen = M({ color: 0xb4ae9e, roughness: 1, map: TX.egConcFloor });
  MAT.egGlass = new THREE.MeshStandardMaterial({
    color: 0x8aa09a,
    roughness: 0.25,
    metalness: 0.2,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    ...S
  });
  MAT.egShrub = M({ color: 0x4e5a34, roughness: 1, emissive: 0x141a08, emissiveIntensity: 0.4 });
  MAT.egShrubDry = M({ color: 0x7a7246 });
  MAT.egPine = M({ color: 0x3e4c2c, roughness: 1, emissive: 0x10160a, emissiveIntensity: 0.4 });
  MAT.egBark = M({ color: 0x5e4e40, roughness: 1, map: TX.bark });
  MAT.egPalm = M({ color: 0x7a6a4e, roughness: 1, map: TX.bark });
  MAT.egFrond = M({ color: 0x6e6238, roughness: 1, ...S });
  MAT.egVine = M({ color: 0x3e4a28, roughness: 1, map: TX.egRockTop, transparent: false });
  MAT.egCanvas = M({ color: 0x8e7a5c, roughness: 1, ...S, map: TX.egWood });
  MAT.egFoam = new THREE.MeshBasicMaterial({ color: 0xd8e2de, transparent: true, opacity: 0.35, depthWrite: false });
  MAT.egLamp = new THREE.MeshBasicMaterial({ color: 0xffd8a0, toneMapped: false });
  MAT.egLampDead = M({ color: 0xbab2a0, roughness: 0.3 });
  edgePaint(R, M);
}
// The Edge's surroundings: the coast going on east and west as hazy headlands, mountains behind to the north, the open sea south.
// Far, flat-coloured, drawn back to front with no depth test (as pnwBackdrop), so nothing flickers.
function edgeBackdrop() {
  const R = (() => {
    let s = 8123;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
  // Continuous silhouettes, with sea haze strongest at the base.
  for (let layer = 0; layer < 3; layer++) {
    const xyz = [], rgb = [], indices = [];
    const tint = new THREE.Color([0x9996a0, 0x697c86, 0x425f63][layer]);
    const haze = new THREE.Color([0xeac6b0, 0xc8b5ac, 0x869594][layer]);
    for (let i = 0; i <= 240; i++) {
      const t = i / 240, angle = -0.67 + t * (Math.PI + 1.34);
      const d = 268 - layer * 48 + 9 * Math.sin(angle * 7 + layer);
      const height = Math.pow(Math.sin(Math.PI * t), 0.65) * (85 - layer * 26) *
        (0.78 + 0.2 * Math.sin(angle * 9 + layer * 4) + 0.09 * Math.cos(angle * 23) + R() * 0.09);
      const x = Math.cos(angle) * d, z = -Math.sin(angle) * d;
      xyz.push(x, -8, z, x, height, z);
      rgb.push(haze.r, haze.g, haze.b, tint.r, tint.g, tint.b);
      const j = i * 2;
      if (i) indices.push(j-2, j-1, j, j, j-1, j+1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    geo.setIndex(indices);
    const ridge = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide, fog: false, depthTest: false, depthWrite: false
    }));
    ridge.renderOrder = -3000 + layer;
    playRoot.add(ridge);
  }
}
function houseMats() {
  const R = (() => {
    let s = 60913;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
  const T = (w, h, draw, srgb = true) => {
    const [c, g] = cnv(w, h);
    draw(g, w, h);
    return tex(c, 1, srgb);
  };
  const M = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const C = (hex, o = {}) => M({ color: hex, ...o });
  // fine noise over a base colour: paint, plaster, plastic
  const noisy = (base, cols, n, smin, smax, a) =>
    T(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < n; i++) {
        g.globalAlpha = a * R();
        g.fillStyle = cols[(R() * cols.length) | 0];
        const s = smin + R() * (smax - smin);
        g.fillRect(R() * w, R() * h, s, s);
      }
      g.globalAlpha = 1;
    });
  // weave: threads both ways (couch, curtains, bedding)
  const weave = (base, a, b, step) =>
    T(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += step) {
        g.fillStyle = a;
        g.globalAlpha = 0.35 + R() * 0.2;
        g.fillRect(0, y, w, step / 2);
      }
      for (let x = 0; x < w; x += step) {
        g.fillStyle = b;
        g.globalAlpha = 0.25 + R() * 0.2;
        g.fillRect(x, 0, step / 2, h);
      }
      g.globalAlpha = 0.12;
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = R() < 0.5 ? '#000' : '#fff';
        g.fillRect(R() * w, R() * h, 1 + R() * 3, 1);
      }
      g.globalAlpha = 1;
    });
  // wood: long grain along u, planks across v
  // Separate stream so surface wear never reshuffles the other house textures.
  let wearSeed = 173;
  const wear = () => (wearSeed = (wearSeed * 16807) % 2147483647) / 2147483647;
  const wood = (base, dark, light, planks, joints) =>
    T(512, 512, (g, w, h) => {
      const ph = h / planks;
      for (let p = 0; p < planks; p++) {
        const tone = (R() - 0.5) * 18;
        g.fillStyle = base;
        g.fillRect(0, p * ph, w, ph);
        g.globalAlpha = 0.25;
        g.fillStyle = tone > 0 ? light : dark;
        g.fillRect(0, p * ph, w, ph);
        g.globalAlpha = 1;
        for (let i = 0; i < 70; i++) {
          const y = p * ph + R() * ph,
            amp = 2 + R() * 6,
            f = 0.004 + R() * 0.01,
            ph0 = R() * 6;
          g.strokeStyle = R() < 0.6 ? dark : light;
          g.globalAlpha = 0.15 + R() * 0.25;
          g.lineWidth = 0.6 + R() * 1.6;
          g.beginPath();
          // Adjacent grain follows the same broad curves. Both ends tile.
          for (let x = 0; x <= w; x += 8) {
            const t = (2 * Math.PI * x) / w;
            const bend = Math.sin(t + p * 2) * 9 + Math.sin(2 * t + y / 42) * 5;
            g.lineTo(x, y + bend + Math.sin(t * (f < 0.009 ? 2 : 3) + ph0) * amp * 0.45);
          }
          g.stroke();
        }
        g.globalAlpha = 1;
        // a knot now and then
        if (R() < 0.5) {
          const kx = R() * w,
            ky = p * ph + ph * (0.3 + R() * 0.4);
          for (let r = 14; r > 2; r -= 3) {
            g.strokeStyle = dark;
            g.globalAlpha = 0.3;
            g.beginPath();
            g.ellipse(kx, ky, r * 2.2, r, 0, 0, 7);
            g.stroke();
          }
          g.globalAlpha = 1;
        }
        // Small groups of paired score marks in the finish, baked into the albedo.
        g.save();
        for (let i = 0; i < 5; i++) {
          g.save();
          g.translate(48 + wear() * (w - 96), p * ph + ph * (0.25 + wear() * 0.5));
          g.rotate(wear() * 1.6 - 0.8);
          for (let j = 0; j < 3; j++) {
            const x = wear() * 8, y = wear() * 7, len = 6 + wear() * 30;
            g.globalAlpha = 0.14 + wear() * 0.18;
            g.fillStyle = dark;
            g.fillRect(x, y, len, 1);
            g.fillStyle = '#fff1cd';
            g.fillRect(x, y + 1, len * 0.85, 1);
          }
          g.restore();
        }
        g.restore();
        g.fillStyle = 'rgba(30,18,8,0.55)';
        g.fillRect(0, p * ph, w, 2);
        if (joints) g.fillRect(((p * 0.37 + R() * 0.3) % 1) * w, p * ph, 2, ph);
      }
    });
  TX.hOak = wood('#b98a58', '#6e4a28', '#d8b07c', 2, true);
  TX.hOakDark = wood('#7a4f2e', '#3f2614', '#a0714a', 3, false);
  TX.hWalnut = wood('#5c3b24', '#2e1b0e', '#80583a', 3, false);
  TX.hOakLight = wood('#d2b083', '#8e6a42', '#ead0a6', 3, false);
  MAT.hOak = M({ map: TX.hOak, roughness: 0.55 });
  MAT.hOakDark = M({ map: TX.hOakDark, roughness: 0.5 });
  MAT.hWalnut = M({ map: TX.hWalnut, roughness: 0.45 });
  MAT.hOakLight = M({ map: TX.hOakLight, roughness: 0.6 });
  MAT.hDoor = M({ map: noisy('#efe9df', ['#d8d0c4', '#ffffff'], 900, 1, 3, 0.25), roughness: 0.5 });
  MAT.hTrim = M({ map: noisy('#f3efe8', ['#dcd6cc', '#ffffff'], 600, 1, 2, 0.2), roughness: 0.45 });
  const paint = (base, a, b) => M({ map: noisy(base, [a, b], 3500, 1, 4, 0.18), roughness: 0.92 });
  MAT.hPaint = paint('#e7dccb', '#d4c6b0', '#f3eadc'); // warm cream: the living room and kitchen
  MAT.hPaintHall = paint('#d9d4c6', '#c7c0ae', '#e9e4d6');
  MAT.hPaintStudy = paint('#b9c4bd', '#a3afa6', '#ccd6cf'); // sage
  MAT.hPaintBed = paint('#c8bcd2', '#b2a5bd', '#d9cfe2'); // lilac
  MAT.hPaintToy = paint('#f2d98a', '#e2c56e', '#fbe7a6'); // sunny yellow
  MAT.hSiding = M({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#9fb0b4';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        g.fillStyle = 'rgba(40,50,55,0.35)';
        g.fillRect(0, y, w, 3);
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.fillRect(0, y + 3, w, 4);
      }
    }),
    roughness: 0.8
  });
  MAT.hCeiling = M({ map: noisy('#f1ede6', ['#d9d4cb', '#ffffff', '#c9c3ba'], 9000, 1, 3, 0.3), roughness: 1 });
  MAT.hTileWall = M({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#eef0ec';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#c8ccc6';
      for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 3);
      for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? 64 : 0; x < w; x += 128) g.fillRect(x, y, 3, 64);
    }),
    roughness: 0.3
  });
  MAT.hTile = M({
    map: T(512, 512, (g, w, h) => {
      g.fillStyle = '#d9d2c4';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2500; i++) {
        g.globalAlpha = 0.15 * R();
        g.fillStyle = R() < 0.5 ? '#a89e8a' : '#f2ece0';
        g.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 6);
      }
      g.globalAlpha = 1;
      g.fillStyle = '#8f8676';
      g.fillRect(0, 0, w, 10);
      g.fillRect(0, 0, 10, h);
    }),
    roughness: 0.35
  });
  const pile = (base, cols) => {
    const map = noisy(base, cols, 16000, 1, 3, 0.45);
    const g = map.image.getContext('2d');
    // Short tufts lean in patches. Batch the strokes once at texture creation.
    g.save();
    g.lineCap = 'round';
    for (let layer = 0; layer < 3; layer++) {
      g.beginPath();
      for (let i = 0; i < 1800; i++) {
        const x = wear() * 256, y = wear() * 256;
        const lean = 2.6 * Math.sin((x + y) * Math.PI / 32) + wear() * 3 - 1.5;
        g.moveTo(x, y);
        g.quadraticCurveTo(x + lean * 0.3, y - 2, x + lean, y - 2 - wear() * 3);
      }
      g.strokeStyle = cols[[0, 2, 1][layer]];
      g.lineWidth = 1.7 - layer * 0.35;
      g.globalAlpha = 0.65;
      g.stroke();
    }
    g.restore();
    return M({ map, roughness: 1 });
  };
  MAT.hCarpet = pile('#b8a68c', ['#8f7f68', '#d1c2a8', '#a39279']);
  MAT.hCarpetToy = pile('#6f9ab8', ['#557f9c', '#88b2cf', '#5d88a6']);
  MAT.hGrass = M({ map: noisy('#5f7f3a', ['#4a6a2c', '#7a9a4a', '#3c5a24'], 14000, 1, 4, 0.5), roughness: 1 });
  // the living room rug: a repeating diamond motif, about 16 cm of real rug per 2 m tile
  MAT.hRug = M({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#8c2f2a';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#e2c08a';
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(w / 2, 12);
      g.lineTo(w - 12, h / 2);
      g.lineTo(w / 2, h - 12);
      g.lineTo(12, h / 2);
      g.closePath();
      g.stroke();
      g.fillStyle = '#23384f';
      g.beginPath();
      g.moveTo(w / 2, 60);
      g.lineTo(w - 60, h / 2);
      g.lineTo(w / 2, h - 60);
      g.lineTo(60, h / 2);
      g.closePath();
      g.fill();
      g.fillStyle = '#d8a54e';
      g.fillRect(w / 2 - 14, h / 2 - 14, 28, 28);
      for (let i = 0; i < 9000; i++) {
        g.globalAlpha = 0.18 * R();
        g.fillStyle = R() < 0.5 ? '#000' : '#fff';
        g.fillRect(R() * w, R() * h, 1, 1 + R() * 2);
      }
      g.globalAlpha = 1;
    }),
    roughness: 1
  });
  MAT.hRunner = M({ map: weave('#3f5a4a', '#2c4034', '#6f8a6a', 8), roughness: 1 });
  MAT.hBedRug = pile('#e8e2d6', ['#cfc8ba', '#ffffff', '#d8d2c6']);
  MAT.hCouch = M({ map: weave('#56707a', '#40565e', '#7d959c', 6), roughness: 0.95 });
  MAT.hCushion = M({ map: weave('#5f7a84', '#486068', '#86a0a6', 6), roughness: 0.95 });
  MAT.hArmchair = M({ map: weave('#b07a3a', '#8a5a26', '#cf9a58', 6), roughness: 0.95 });
  MAT.hPillowA = M({ map: weave('#d9a441', '#b8862e', '#f0c46a', 5), roughness: 0.95 });
  MAT.hPillowB = M({ map: weave('#c6533e', '#a03c2b', '#e07a62', 5), roughness: 0.95 });
  MAT.hCurtain = M({ map: weave('#e4d9c2', '#cfc3aa', '#f6eedc', 4), roughness: 1, side: THREE.DoubleSide });
  MAT.hBedding = M({ map: weave('#f1efe9', '#d9d6ce', '#ffffff', 4), roughness: 1 });
  MAT.hDuvet = M({ map: weave('#6c86a8', '#56708f', '#8ea6c4', 5), roughness: 1 });
  MAT.hPillowBed = M({ map: weave('#f6f3ec', '#ddd8cc', '#ffffff', 3), roughness: 1 });
  MAT.hDenim = M({ map: weave('#3d5578', '#2c405e', '#6a84a8', 3), roughness: 1 });
  MAT.hShirt = M({ map: weave('#c94f4f', '#a33a3a', '#e57a72', 3), roughness: 1 });
  MAT.hTowel = M({ map: noisy('#7fb3a6', ['#6a9e91', '#9cc9bc'], 9000, 1, 3, 0.5), roughness: 1 });
  MAT.hSock = M({ map: weave('#d8d6cf', '#b9b6ae', '#f0eee8', 3), roughness: 1 });
  MAT.hDust = C(0x8d8780, { roughness: 1, transparent: true, opacity: 0.85 });
  const plastic = (hex, rough = 0.38) => C(hex, { roughness: rough, metalness: 0.02 });
  MAT.hBlack = plastic(0x1c1d20, 0.45);
  MAT.hBlackGloss = plastic(0x111214, 0.15);
  MAT.hWhitePlastic = plastic(0xe9e8e3, 0.4);
  MAT.hGrey = plastic(0x8d9196, 0.5);
  MAT.hToyRed = plastic(0xd8302a);
  MAT.hToyBlue = plastic(0x2a62c8);
  MAT.hToyYellow = plastic(0xf2c21a);
  MAT.hToyGreen = plastic(0x3aa24a);
  MAT.hToyOrange = plastic(0xf07818);
  MAT.hToyPurple = plastic(0x8a4cc8);
  MAT.hDino = M({ map: noisy('#4f9a46', ['#3d7f36', '#6cb25e', '#2f6a2a'], 3000, 2, 6, 0.4), roughness: 0.5 });
  MAT.hBlockRed = M({ map: TX.hOakLight, color: 0xe0584a, roughness: 0.6 });
  MAT.hBlockBlue = M({ map: TX.hOakLight, color: 0x5a8ee0, roughness: 0.6 });
  MAT.hBlockYellow = M({ map: TX.hOakLight, color: 0xf4cf4a, roughness: 0.6 });
  MAT.hBlockGreen = M({ map: TX.hOakLight, color: 0x6ac46a, roughness: 0.6 });
  MAT.hBlockWood = M({ map: TX.hOakLight, roughness: 0.6 });
  MAT.hChrome = C(0xdfe3e6, { metalness: 0.9, roughness: 0.18 });
  MAT.hSteel = C(0xb7bcc0, { metalness: 0.75, roughness: 0.32 });
  MAT.hBrass = C(0xc49a4a, { metalness: 0.8, roughness: 0.3 });
  MAT.hGlass = new THREE.MeshStandardMaterial({
    color: 0xcfe6f2,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.16,
    depthWrite: false
  });
  MAT.hGlassDark = C(0x2a3a48, { roughness: 0.1, metalness: 0.4 });
  MAT.hMirror = C(0xdfe8ee, { metalness: 1, roughness: 0.04 });
  MAT.hFrontDoor = C(0x2f4a3c, { roughness: 0.5 });
  MAT.hFrontPanel = C(0x263e32, { roughness: 0.5 });
  MAT.hDark = new THREE.MeshBasicMaterial({ color: 0x080706 });
  MAT.hMat = C(0x9a3a2a);
  MAT.hCrumb = C(0xd6b06a);
  MAT.hDuct = C(0x9aa0a4, { metalness: 0.6, roughness: 0.45 });
  MAT.hDuctGrille = M({
    map: T(128, 128, (g, w, h) => {
      g.fillStyle = '#e8e6e0';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#4a4a48';
      for (let y = 10; y < h - 6; y += 14) g.fillRect(8, y, w - 16, 7);
    }),
    roughness: 0.6
  });
  MAT.hMug = C(0xe8e0cf, { roughness: 0.25 });
  MAT.hMagazineA = M({
    map: T(256, 320, (g, w, h) => {
      g.fillStyle = '#2c7fb8';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff';
      g.font = 'bold 44px sans-serif';
      g.fillText('WHOOP', 18, 58);
      g.fillStyle = '#f4c542';
      g.beginPath();
      g.arc(128, 190, 70, 0, 7);
      g.fill();
    }),
    roughness: 0.4
  });
  MAT.hMagazineB = M({
    map: T(256, 320, (g, w, h) => {
      g.fillStyle = '#e9e2d0';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#b23a2a';
      g.font = 'bold 40px serif';
      g.fillText('HOME', 20, 54);
      g.fillStyle = '#6b8f5a';
      g.fillRect(20, 80, 216, 200);
    }),
    roughness: 0.4
  });
  for (const [k, hex] of [
    ['Red', 0x8e2a26],
    ['Blue', 0x2a4a7a],
    ['Green', 0x2f5a3c],
    ['Cream', 0xe2d6b8],
    ['Black', 0x24221f],
    ['Ochre', 0xc08a2c]
  ])
    MAT['hBook' + k] = C(hex, { roughness: 0.7 });
  MAT.hGameBox = C(0x3a6ab0, { roughness: 0.5 });
  MAT.hBasket = M({ map: weave('#b08a52', '#8a6838', '#d0aa6e', 10), roughness: 1 });
  MAT.hScreen = new THREE.MeshBasicMaterial({
    toneMapped: false,
    map: T(512, 288, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#3a6ea8');
      gr.addColorStop(0.55, '#a9cbe0');
      gr.addColorStop(0.56, '#4a7a3a');
      gr.addColorStop(1, '#2a4a22');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#5a6a7a';
      g.beginPath();
      g.moveTo(0, 170);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, 120 + Math.sin(x * 0.03) * 30 + R() * 14);
      g.lineTo(w, 170);
      g.fill();
      g.fillStyle = 'rgba(0,0,0,0.0)';
    })
  });
  MAT.hMonitor = new THREE.MeshBasicMaterial({
    toneMapped: false,
    map: T(512, 288, (g, w, h) => {
      g.fillStyle = '#10141c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1f2a3a';
      g.fillRect(0, 0, w, 22);
      for (let i = 0; i < 18; i++) {
        g.fillStyle = ['#7fd1ff', '#ffd27f', '#9cff8a', '#c8c8c8'][i % 4];
        g.fillRect(18 + (i % 3) * 8, 36 + i * 13, 60 + R() * 300, 6);
      }
    })
  });
  MAT.hCable = C(0x1a1a1c, { roughness: 0.6 });
  MAT.hCableWhite = C(0xeeeeea, { roughness: 0.5 });
  MAT.hPot = M({ map: noisy('#b5623e', ['#9a4e30', '#cf7a52'], 2000, 1, 3, 0.4), roughness: 0.9 });
  MAT.hSoil = C(0x3a2a1e, { roughness: 1 });
  MAT.hLeaf = C(0x2f6a32, { roughness: 0.7, side: THREE.DoubleSide, emissive: 0x0c1e0c });
  MAT.hStem = C(0x4f7a3a, { roughness: 0.8 });
  MAT.hFrame = C(0x2a2622, { roughness: 0.4 });
  MAT.hShade = C(0xf2e6cc, { roughness: 0.9, emissive: 0x6a5030, side: THREE.DoubleSide });
  MAT.hBulb = new THREE.MeshBasicMaterial({ color: 0xfff2d0, toneMapped: false });
  MAT.hVase = C(0x5a8a9a, { roughness: 0.2 });
  MAT.hFlowerA = C(0xe8507a, { roughness: 0.8 });
  MAT.hFlowerB = C(0xf4d24a, { roughness: 0.8 });
  MAT.hPlacemat = M({ map: weave('#c8b88f', '#a8986e', '#e2d4ae', 6), roughness: 1 });
  MAT.hCrayon = C(0x2a7ad8, { roughness: 0.6 });
  MAT.hCabinet = M({ map: noisy('#f0ede6', ['#dcd8cf', '#ffffff'], 1200, 1, 3, 0.2), roughness: 0.4 });
  MAT.hCounter = M({ map: noisy('#3d3b38', ['#6a6660', '#25231f', '#8a8680', '#ffffff'], 9000, 1, 3, 0.45), roughness: 0.25 });
  MAT.hFridge = C(0xd8dcdf, { metalness: 0.65, roughness: 0.28 });
  MAT.hCeramic = C(0xf4f2ee, { roughness: 0.15 });
  MAT.hCardboard = M({ map: noisy('#c49a62', ['#a87e4a', '#dab27a'], 4000, 1, 3, 0.35), roughness: 0.95 });
  MAT.hCereal = M({
    map: T(256, 384, (g, w, h) => {
      g.fillStyle = '#f2a51c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#c4281c';
      g.font = 'bold 54px sans-serif';
      g.fillText('LOOPS', 30, 80);
      for (let i = 0; i < 14; i++) {
        g.strokeStyle = ['#e94b3c', '#f7d23e', '#7ac14a', '#9a5cc6'][i % 4];
        g.lineWidth = 9;
        g.beginPath();
        g.arc(50 + R() * 160, 150 + R() * 200, 16, 0, 7);
        g.stroke();
      }
    }),
    roughness: 0.6
  });
  MAT.hCerealBit = C(0xe9b04a, { roughness: 0.8 });
  MAT.hApple = C(0xc22a24, { roughness: 0.35 });
  MAT.hOrange = C(0xf08a1c, { roughness: 0.6 });
  MAT.hBanana = C(0xf2d24a, { roughness: 0.6 });
  MAT.hWicker = M({ map: weave('#c9a46a', '#a5834c', '#e4c48a', 12), roughness: 1 });
  MAT.hRubber = C(0x2a2826, { roughness: 0.9 });
  MAT.hSneaker = C(0xe8e8e4, { roughness: 0.7 });
  MAT.hLaces = C(0xd84a3a, { roughness: 0.8 });
  MAT.hPaper = M({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#f7f5ef';
      g.fillRect(0, 0, w, h);
      g.lineWidth = 6;
      for (let i = 0; i < 6; i++) {
        g.strokeStyle = ['#e94b3c', '#2a7ad8', '#3aa24a', '#f2c21a'][i % 4];
        g.beginPath();
        g.moveTo(R() * w, R() * h);
        for (let k = 0; k < 6; k++) g.lineTo(R() * w, R() * h);
        g.stroke();
      }
    }),
    roughness: 0.9
  });
  MAT.hTrack = plastic(0xf07818, 0.35);
  MAT.hFigure = plastic(0x5a7a3a, 0.5);
  MAT.hSkin = plastic(0xe2b48a, 0.5);
  MAT.hPlush = M({ map: noisy('#a8754a', ['#8a5a34', '#c49066'], 9000, 1, 3, 0.5), roughness: 1 });
  // ---- wall art, wallpaper, trim and little lights (bob, 2026-12-13: "the walls are quite barren … think like cozy lo fi homework house")
  // every picture is drawn here (original), shown once across a `sign` plane
  const A = (w, h, draw, o = {}) => M({ map: T(w, h, draw), roughness: 0.75, ...o });
  const grad = (g, h, stops) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    stops.forEach(([p, c]) => gr.addColorStop(p, c));
    return gr;
  };
  const paperGrain = (g, w, h, a = 0.08) => {
    for (let i = 0; i < 2500; i++) {
      g.globalAlpha = a * R();
      g.fillStyle = R() < 0.5 ? '#000' : '#fff';
      g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2);
    }
    g.globalAlpha = 1;
  };
  const hills = (g, w, base, amp, col, n = 5) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 2000);
    const ph = R() * 6;
    for (let x = 0; x <= w; x += 4)
      g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin((x / w) * n + ph)) - amp * 0.3 * Math.sin((x / w) * n * 2.7 + ph * 2));
    g.lineTo(w, 2000);
    g.fill();
  };
  // a lo-fi sunset over layered ridges and pines
  MAT.hArtSunset = A(512, 384, (g, w, h) => {
    g.fillStyle = grad(g, h, [
      [0, '#4a3a78'],
      [0.45, '#d9708a'],
      [0.75, '#f6b27a'],
      [1, '#f9d79a']
    ]);
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffe9b8';
    g.beginPath();
    g.arc(w * 0.62, h * 0.55, 46, 0, 7);
    g.fill();
    hills(g, w, h * 0.68, 60, '#9a5a86', 4);
    hills(g, w, h * 0.78, 50, '#6c3f72', 6);
    hills(g, w, h * 0.9, 40, '#3d2952', 9);
    g.fillStyle = '#251a36';
    for (let i = 0; i < 26; i++) {
      const x = R() * w,
        s = 14 + R() * 26,
        y = h - R() * 18;
      g.beginPath();
      g.moveTo(x, y - s * 2.4);
      g.lineTo(x - s * 0.6, y);
      g.lineTo(x + s * 0.6, y);
      g.fill();
    }
    paperGrain(g, w, h);
  });
  // mid-century shapes
  MAT.hArtShapes = A(384, 512, (g, w, h) => {
    g.fillStyle = '#efe4cf';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8643c';
    g.beginPath();
    g.arc(w * 0.38, h * 0.62, 120, Math.PI, 0);
    g.fill();
    g.fillStyle = '#e8b23a';
    g.beginPath();
    g.arc(w * 0.68, h * 0.3, 62, 0, 7);
    g.fill();
    g.fillStyle = '#7f9a80';
    g.fillRect(w * 0.18, h * 0.66, w * 0.5, h * 0.14);
    g.strokeStyle = '#26324a';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(w * 0.15, h * 0.88);
    g.bezierCurveTo(w * 0.4, h * 0.75, w * 0.6, h * 0.98, w * 0.86, h * 0.84);
    g.stroke();
    paperGrain(g, w, h);
  });
  // a big leaf
  MAT.hArtLeaf = A(384, 512, (g, w, h) => {
    g.fillStyle = '#f3efe4';
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h * 0.55);
    g.rotate(-0.35);
    g.fillStyle = '#2f6b4a';
    g.beginPath();
    g.ellipse(0, -40, 110, 170, 0, 0, 7);
    g.fill();
    g.fillStyle = '#f3efe4';
    for (let i = -4; i <= 4; i++) {
      if (!i) continue;
      g.beginPath();
      g.ellipse(Math.sign(i) * 80, -40 + i * 28, 46, 9, Math.sign(i) * 0.5, 0, 7);
      g.fill();
    }
    g.strokeStyle = '#a7c49a';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, 210);
    g.lineTo(0, -200);
    g.stroke();
    g.restore();
    paperGrain(g, w, h);
  });
  // a cat on the sill, the moon, a mug: late homework
  MAT.hArtCat = A(512, 512, (g, w, h) => {
    g.fillStyle = grad(g, h, [
      [0, '#1d2550'],
      [0.7, '#5b4a8a'],
      [1, '#8a6aa0']
    ]);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = 'rgba(255,240,210,' + (0.3 + R() * 0.6) + ')';
      g.fillRect(R() * w, R() * h * 0.6, 2, 2);
    }
    g.fillStyle = '#fff1c4';
    g.beginPath();
    g.arc(w * 0.72, h * 0.25, 44, 0, 7);
    g.fill();
    g.fillStyle = '#1d2550';
    g.beginPath();
    g.arc(w * 0.75, h * 0.23, 40, 0, 7);
    g.fill();
    g.fillStyle = '#c9925a';
    g.fillRect(0, h * 0.78, w, h * 0.22); // the sill
    g.fillStyle = '#18142a';
    g.beginPath();
    g.ellipse(w * 0.36, h * 0.7, 62, 50, 0, 0, 7); // the cat
    g.fill();
    g.beginPath();
    g.arc(w * 0.33, h * 0.56, 32, 0, 7);
    g.fill();
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(w * 0.33 + s * 12, h * 0.52);
      g.lineTo(w * 0.33 + s * 28, h * 0.47);
      g.lineTo(w * 0.33 + s * 30, h * 0.55);
      g.fill();
    }
    g.lineWidth = 12;
    g.strokeStyle = '#18142a';
    g.beginPath();
    g.moveTo(w * 0.46, h * 0.76);
    g.quadraticCurveTo(w * 0.6, h * 0.8, w * 0.56, h * 0.68);
    g.stroke();
    g.fillStyle = '#e46a5a';
    g.fillRect(w * 0.66, h * 0.68, 46, 44); // the mug
    g.strokeStyle = '#e46a5a';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(w * 0.66 + 50, h * 0.68 + 20, 12, -1.6, 1.6);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 4;
    for (const dx of [12, 30]) {
      g.beginPath();
      g.moveTo(w * 0.66 + dx, h * 0.66);
      g.bezierCurveTo(w * 0.66 + dx - 10, h * 0.6, w * 0.66 + dx + 10, h * 0.57, w * 0.66 + dx, h * 0.52);
      g.stroke();
    }
    g.fillStyle = '#ffe6c2';
    g.font = 'bold 30px sans-serif';
    g.fillText('late night study', 26, 46);
    paperGrain(g, w, h, 0.1);
  });
  // a record and its sleeve
  MAT.hArtRecord = A(512, 512, (g, w, h) => {
    g.fillStyle = '#e9c46a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e76f51';
    g.fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle = '#141414';
    g.beginPath();
    g.arc(w * 0.5, h * 0.45, 170, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    for (let r = 60; r < 168; r += 6) {
      g.beginPath();
      g.arc(w * 0.5, h * 0.45, r, 0, 7);
      g.stroke();
    }
    g.fillStyle = '#2a9d8f';
    g.beginPath();
    g.arc(w * 0.5, h * 0.45, 52, 0, 7);
    g.fill();
    g.fillStyle = '#f4f1de';
    g.beginPath();
    g.arc(w * 0.5, h * 0.45, 6, 0, 7);
    g.fill();
    g.fillStyle = '#264653';
    g.font = 'bold 44px sans-serif';
    g.fillText('chill beats', 40, h - 60);
    g.font = '26px sans-serif';
    g.fillText('vol. 2 · side a', 42, h - 24);
    paperGrain(g, w, h);
  });
  // waves
  MAT.hArtWaves = A(512, 384, (g, w, h) => {
    g.fillStyle = '#f3ead8';
    g.fillRect(0, 0, w, h);
    const cols = ['#9cc5c8', '#5e9aa6', '#2f6f86', '#1f4a66', '#16324a'];
    for (let k = 0; k < 5; k++) {
      g.fillStyle = cols[k];
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) g.lineTo(x, h * (0.3 + k * 0.14) + 16 * Math.sin(x / 38 + k * 1.3));
      g.lineTo(w, h);
      g.fill();
    }
    g.fillStyle = '#f0a35e';
    g.beginPath();
    g.arc(w * 0.2, h * 0.18, 30, 0, 7);
    g.fill();
    paperGrain(g, w, h);
  });
  // space poster for the study
  MAT.hArtSpace = A(384, 512, (g, w, h) => {
    g.fillStyle = '#0f1430';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = 'rgba(255,255,255,' + R() + ')';
      g.fillRect(R() * w, R() * h, 1.5, 1.5);
    }
    g.fillStyle = '#e08a4a';
    g.beginPath();
    g.arc(w * 0.5, h * 0.42, 90, 0, 7);
    g.fill();
    g.fillStyle = '#c9643a';
    g.fillRect(w * 0.5 - 90, h * 0.42 - 20, 180, 14);
    g.fillRect(w * 0.5 - 80, h * 0.42 + 24, 160, 10);
    g.strokeStyle = '#f2d39a';
    g.lineWidth = 8;
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.42, 160, 34, -0.25, 0, 7);
    g.stroke();
    g.fillStyle = '#f2d39a';
    g.font = 'bold 46px sans-serif';
    g.fillText('EXPLORE', 76, h - 50);
    paperGrain(g, w, h, 0.06);
  });
  // a kid's crayon drawing
  const crayon = (g, pts, col, lw = 8) => {
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.lineCap = 'round';
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x + R() * 4, y + R() * 4) : g.moveTo(x, y)));
    g.stroke();
  };
  MAT.hArtKid = A(384, 288, (g, w, h) => {
    g.fillStyle = '#fbfaf4';
    g.fillRect(0, 0, w, h);
    crayon(
      g,
      [
        [0, 240],
        [w, 236]
      ],
      '#3aa24a',
      18
    );
    crayon(
      g,
      [
        [120, 230],
        [120, 150],
        [220, 150],
        [220, 230]
      ],
      '#e94b3c'
    );
    crayon(
      g,
      [
        [110, 155],
        [170, 100],
        [230, 155]
      ],
      '#8a4a2a'
    );
    crayon(
      g,
      [
        [160, 230],
        [160, 195],
        [180, 195],
        [180, 230]
      ],
      '#2a7ad8',
      6
    );
    g.fillStyle = '#f7d23e';
    g.beginPath();
    g.arc(320, 60, 30, 0, 7);
    g.fill();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.28;
      crayon(
        g,
        [
          [320 + Math.cos(a) * 38, 60 + Math.sin(a) * 38],
          [320 + Math.cos(a) * 56, 60 + Math.sin(a) * 56]
        ],
        '#f2b21a',
        5
      );
    }
    for (const x of [270, 300]) {
      crayon(
        g,
        [
          [x, 190],
          [x, 225]
        ],
        '#222',
        5
      );
      g.strokeStyle = '#222';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(x, 180, 10, 0, 7);
      g.stroke();
    }
  });
  MAT.hArtKid2 = A(384, 288, (g, w, h) => {
    g.fillStyle = '#fbfaf4';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#9ad7ff';
    g.fillRect(0, 0, w, 60);
    crayon(
      g,
      [
        [40, 220],
        [110, 120],
        [180, 220]
      ],
      '#7a5ac8',
      10
    );
    crayon(
      g,
      [
        [150, 220],
        [240, 90],
        [330, 220]
      ],
      '#5a4aa8',
      10
    );
    crayon(
      g,
      [
        [210, 120],
        [240, 90],
        [270, 120]
      ],
      '#ffffff',
      10
    );
    crayon(
      g,
      [
        [30, 250],
        [350, 250]
      ],
      '#3aa24a',
      16
    );
    g.fillStyle = '#e94b3c';
    g.font = 'bold 34px sans-serif';
    g.fillText('MOM', 26, 45);
  });
  // a little photo
  const photo = (top, bot, blob) =>
    A(128, 150, (g, w, h) => {
      g.fillStyle = '#fbfaf6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = grad(g, 110, [
        [0, top],
        [1, bot]
      ]);
      g.fillRect(9, 9, w - 18, 104);
      g.fillStyle = blob;
      g.beginPath();
      g.arc(40 + R() * 48, 70 + R() * 20, 18 + R() * 10, 0, 7);
      g.fill();
    });
  MAT.hPhotoA = photo('#8ec5e8', '#f2d6a0', '#3a7a4a');
  MAT.hPhotoB = photo('#f4a77a', '#7a4a6a', '#1e1e2a');
  MAT.hPhotoC = photo('#c4e0c0', '#5a8a5a', '#e8c040');
  MAT.hPhotoD = photo('#2a2a50', '#8a5a9a', '#ffe0a0');
  // the clock: transparent round the face
  MAT.hClock = new THREE.MeshStandardMaterial({
    roughness: 0.4,
    alphaTest: 0.5,
    map: T(256, 256, (g, w) => {
      const c = w / 2;
      g.clearRect(0, 0, w, w);
      g.fillStyle = '#2a2622';
      g.beginPath();
      g.arc(c, c, 126, 0, 7);
      g.fill();
      g.fillStyle = '#f6f0e2';
      g.beginPath();
      g.arc(c, c, 112, 0, 7);
      g.fill();
      g.fillStyle = '#2a2622';
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * 6.283,
          L = i % 5 ? 6 : 16;
        g.save();
        g.translate(c, c);
        g.rotate(a);
        g.fillRect(-1.5, -104, i % 5 ? 3 : 6, L);
        g.restore();
      }
      const hand = (a, L, wd, col) => {
        g.save();
        g.translate(c, c);
        g.rotate(a);
        g.fillStyle = col;
        g.fillRect(-wd / 2, -L, wd, L + 14);
        g.restore();
      };
      hand((6.92 / 12) * 6.283, 62, 9, '#2a2622'); // five to seven: homework after dinner
      hand((55 / 60) * 6.283, 92, 6, '#2a2622');
      hand((12 / 60) * 6.283, 96, 2.5, '#d8492a');
      g.beginPath();
      g.arc(c, c, 7, 0, 7);
      g.fill();
    })
  });
  // the corkboard: notes, a photo, a to-do list, pins
  MAT.hCork = A(512, 384, (g, w, h) => {
    g.fillStyle = '#b98a58';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7000; i++) {
      g.fillStyle = ['#8f6438', '#d2a46e', '#a5764a'][i % 3];
      g.globalAlpha = 0.5;
      g.fillRect(R() * w, R() * h, 2, 2);
    }
    g.globalAlpha = 1;
    const note = (x, y, wd, ht, col, rot, lines) => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(4, 5, wd, ht);
      g.fillStyle = col;
      g.fillRect(0, 0, wd, ht);
      g.fillStyle = 'rgba(40,40,60,0.75)';
      for (let i = 0; i < lines; i++) g.fillRect(10, 18 + i * 14, wd - 20 - R() * 30, 3);
      g.fillStyle = '#d8392a';
      g.beginPath();
      g.arc(wd / 2, 6, 6, 0, 7);
      g.fill();
      g.restore();
    };
    note(30, 30, 110, 110, '#fff27a', -0.08, 5);
    note(170, 50, 150, 190, '#fbfaf4', 0.05, 10);
    note(350, 26, 120, 100, '#9ae0d0', 0.1, 4);
    note(60, 190, 130, 120, '#f7b2c4', 0.06, 5);
    note(350, 170, 120, 150, '#bcd8ff', -0.07, 7);
    g.fillStyle = '#26324a';
    g.font = 'bold 22px sans-serif';
    g.fillText('EXAM FRI!', 182, 80);
  });
  // the toy room mural: hills, a rainbow, clouds, a balloon
  MAT.hMural = A(1024, 512, (g, w, h) => {
    g.fillStyle = grad(g, h, [
      [0, '#9ad2f0'],
      [1, '#dff1f6']
    ]);
    g.fillRect(0, 0, w, h);
    const rb = ['#e9584a', '#f39a3c', '#f6d045', '#7cc45a', '#4aa6d8', '#8a6ac8'];
    rb.forEach((c, i) => {
      g.strokeStyle = c;
      g.lineWidth = 26;
      g.beginPath();
      g.arc(w * 0.42, h * 0.98, 330 - i * 26, Math.PI, 0);
      g.stroke();
    });
    const cloud = (x, y, s) => {
      g.fillStyle = '#ffffff';
      for (const [dx, dy, r] of [
        [0, 0, 36],
        [40, -14, 44],
        [84, 0, 34],
        [42, 14, 34]
      ]) {
        g.beginPath();
        g.arc(x + dx * s, y + dy * s, r * s, 0, 7);
        g.fill();
      }
    };
    cloud(90, 110, 1.1);
    cloud(560, 80, 0.9);
    cloud(780, 170, 1.2);
    hills(g, w, h * 0.82, 70, '#8cc870', 3);
    hills(g, w, h * 0.92, 50, '#5aa65a', 5);
    g.fillStyle = '#e9584a';
    g.beginPath();
    g.arc(860, 300, 46, 0, 7);
    g.fill();
    g.fillStyle = '#f6d045';
    g.fillRect(842, 300, 36, 8);
    g.strokeStyle = '#6a4a2a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(826, 318);
    g.lineTo(848, 356);
    g.moveTo(894, 318);
    g.lineTo(872, 356);
    g.stroke();
    g.fillStyle = '#8a5a34';
    g.fillRect(846, 352, 28, 22);
  });
  // a height chart on the door frame side
  MAT.hHeightChart = A(128, 1024, (g, w, h) => {
    const cols = ['#e9584a', '#f39a3c', '#f6d045', '#7cc45a', '#4aa6d8', '#8a6ac8'];
    for (let i = 0; i < 6; i++) {
      g.fillStyle = cols[5 - i];
      g.fillRect(0, (i * h) / 6, w, h / 6);
    }
    g.fillStyle = '#ffffff';
    for (let i = 0; i <= 30; i++) g.fillRect(0, h - (i * h) / 30, i % 5 ? 30 : 60, 4);
    g.fillStyle = '#26324a';
    g.font = 'bold 26px sans-serif';
    for (let i = 1; i <= 5; i++) g.fillText(String(i * 30), 66, h - (i * h) / 6 + 30);
    g.fillStyle = '#26324a';
    for (const [y, t] of [
      [0.55, 'Mia 5'],
      [0.47, 'Mia 6'],
      [0.62, 'Leo 3']
    ]) {
      g.fillRect(0, h * y, 90, 3);
      g.font = '18px sans-serif';
      g.fillText(t, 4, h * y - 6);
    }
  });
  // the kitchen calendar and the chalkboard
  MAT.hCalendar = A(256, 360, (g, w, h) => {
    g.fillStyle = '#fbfaf4';
    g.fillRect(0, 0, w, h);
    g.fillStyle = grad(g, 150, [
      [0, '#f4b07a'],
      [1, '#7a9ac8']
    ]);
    g.fillRect(10, 10, w - 20, 140);
    hills(g, w, 150, 30, '#4a6a5a', 3);
    g.fillStyle = '#fbfaf4';
    g.fillRect(0, 150, w, h);
    g.fillStyle = '#26324a';
    g.font = 'bold 22px sans-serif';
    g.fillText('DECEMBER', 72, 178);
    g.strokeStyle = '#c8c2b4';
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 7; c++) {
        g.strokeRect(12 + c * 33, 192 + r * 32, 33, 32);
        if (R() < 0.15) {
          g.fillStyle = ['#e9584a', '#4aa6d8', '#7cc45a'][(R() * 3) | 0];
          g.fillRect(16 + c * 33, 206 + r * 32, 24, 4);
        }
      }
  });
  MAT.hChalk = A(384, 256, (g, w, h) => {
    g.fillStyle = '#2c3a32';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 40; i++) g.fillRect(R() * w, R() * h, 60 + R() * 120, 10 + R() * 20);
    g.fillStyle = 'rgba(245,245,235,0.9)';
    g.font = 'bold 30px sans-serif';
    g.fillText('shopping', 26, 46);
    g.font = '24px sans-serif';
    ['milk', 'eggs', 'more cereal!!', 'batteries (AAA)'].forEach((t, i) => g.fillText('· ' + t, 34, 88 + i * 36));
    g.strokeStyle = 'rgba(250,200,120,0.9)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(310, 160, 34, 0, 7);
    g.stroke();
    g.fillStyle = 'rgba(250,200,120,0.9)';
    g.fillText(':)', 300, 168);
  });
  // wallpaper (boxes: tiled once per game metre, 12.5 cm real)
  MAT.hPaperLeaf = M({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#c9d4bd';
      g.fillRect(0, 0, w, h);
      const sprig = (x, y, a, s) => {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.strokeStyle = '#6f8a64';
        g.lineWidth = 3 * s;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -70 * s);
        g.stroke();
        g.fillStyle = '#7f9a72';
        for (let i = 1; i < 5; i++)
          for (const d of [-1, 1]) {
            g.beginPath();
            g.ellipse(d * 12 * s, -i * 15 * s, 12 * s, 5 * s, d * 0.6, 0, 7);
            g.fill();
          }
        g.restore();
      };
      sprig(64, 120, -0.3, 1);
      sprig(192, 250, 0.35, 1);
      sprig(-64, 250, 0.35, 1);
      sprig(320, 120, -0.3, 1);
      g.fillStyle = '#e6c88a';
      for (const [x, y] of [
        [180, 60],
        [40, 200],
        [130, 220]
      ]) {
        g.beginPath();
        g.arc(x, y, 5, 0, 7);
        g.fill();
      }
    }),
    roughness: 0.9
  });
  MAT.hPaperStars = M({
    map: T(256, 256, (g, w, h) => {
      g.fillStyle = '#2b3556';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#e4c67a';
      const star = (x, y, r) => {
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * 6.283 - 1.5708,
            rr = i % 2 ? r * 0.45 : r;
          g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        g.fill();
      };
      star(64, 64, 16);
      star(192, 192, 16);
      for (const [x, y] of [
        [190, 50],
        [60, 180],
        [128, 120],
        [230, 120],
        [20, 120]
      ]) {
        g.beginPath();
        g.arc(x, y, 3, 0, 7);
        g.fill();
      }
    }),
    roughness: 0.9
  });
  // beadboard for the hall: a groove per tile (12.5 cm real)
  MAT.hBeadboard = M({
    map: T(128, 128, (g, w, h) => {
      g.fillStyle = '#efe9dc';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#c9c0ac';
      g.fillRect(0, 0, 5, h);
      g.fillStyle = '#ffffff';
      g.fillRect(5, 0, 3, h);
    }),
    roughness: 0.6
  });
  MAT.hFairy = new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false });
  MAT.hLava = new THREE.MeshBasicMaterial({ color: 0xff5a7a, toneMapped: false });
  MAT.hSalt = new THREE.MeshBasicMaterial({ color: 0xffa05a, toneMapped: false });
  MAT.hStarGlow = new THREE.MeshBasicMaterial({ color: 0xc8ffd0, toneMapped: false });
  MAT.hCandle = C(0xf2ead6, { roughness: 0.6 });
  MAT.hTabby = M({ map: noisy('#c9813e', ['#8e5222', '#e3a565', '#f2d2a0'], 5000, 2, 7, 0.55), roughness: 1 });
  MAT.hFlame = new THREE.MeshBasicMaterial({ color: 0xffcf70, toneMapped: false });
}
function parkMats() {
  const R = (() => {
    let s = 2727;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
  const T = (w, h, draw, clamp) => {
    const [c, g] = cnv(w, h);
    draw(g, w, h);
    const t = tex(c);
    if (clamp) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  };
  MAT.trussWhite = new THREE.MeshStandardMaterial({ color: 0xe9e9e4, roughness: 0.5, metalness: 0.25 }); // East Campus truss and spiral (2026-11-27)
  MAT.pagodaPost = new THREE.MeshStandardMaterial({ color: 0x8a2e1e, roughness: 0.7 }); // the Rooftop Pagoda, all of it (2026-11-27)
  MAT.sculptSteel = new THREE.MeshStandardMaterial({ color: 0xb9bec2, roughness: 0.35, metalness: 0.6 });
  MAT.craneYellow = new THREE.MeshStandardMaterial({ color: 0xf2b417, roughness: 0.5, metalness: 0.25 }); // the Tower Crane (2026-11-28)
  MAT.steelPrimer = new THREE.MeshStandardMaterial({ color: 0x8f3a26, roughness: 0.75, metalness: 0.2 });
  MAT.siteDirt = new THREE.MeshStandardMaterial({ color: 0x8a7256, roughness: 1 });
  MAT.craneLamp = new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false });
  // the Campus Flagpole's flag: the IGOW logo (assets/flags/igow.webp; at the owner's request, credited on the main menu), on white
  {
    const [c, g] = cnv(1024, 600);
    g.fillStyle = '#f4f5f2';
    g.fillRect(0, 0, 1024, 600);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    MAT.igowFlag = new THREE.MeshStandardMaterial({ roughness: 0.9, map: t });
    const src = (window.PW_FLAGS || {}).igow;
    if (src) {
      const im = new Image();
      im.onload = () => {
        const w = 880,
          h = (w * im.height) / im.width;
        g.drawImage(im, (1024 - w) / 2, (600 - h) / 2, w, h);
        t.needsUpdate = true;
      };
      im.src = src;
    }
  }
  MAT.blossom2 = new THREE.MeshStandardMaterial({ color: 0xf9cfe0, roughness: 0.85, flatShading: true }); // paler
  MAT.blossom3 = new THREE.MeshStandardMaterial({ color: 0xe98db4, roughness: 0.85, flatShading: true }); // deeper
  MAT.streetLeaf = new THREE.MeshStandardMaterial({ color: 0x6f9a3e, roughness: 0.9, flatShading: true });
  // fallen petals: a round patch, thick in the middle and thinning out (laid flat once across it)
  MAT.petals = new THREE.MeshStandardMaterial({
    alphaTest: 0.4,
    roughness: 0.9,
    map: T(
      256,
      256,
      (g, w, h) => {
        g.clearRect(0, 0, w, h);
        for (let i = 0; i < 2600; i++) {
          const a = R() * Math.PI * 2,
            r = ((Math.sqrt(R()) * w) / 2) * (R() < 0.85 ? 0.8 : 1);
          if (R() > 1.15 - r / (w / 2)) continue;
          g.fillStyle = ['#f6b3cf', '#f9cfe0', '#e98db4', '#fbe2ec'][(R() * 4) | 0];
          g.beginPath();
          g.ellipse(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 2.2 + R() * 1.6, 1.3 + R(), R() * 3, 0, 7);
          g.fill();
        }
      },
      true
    )
  });
  // the plaza's pavers: 50 cm squares in two warm greys, a joint round each (1 m to the tile)
  MAT.plazaPave = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    map: T(256, 256, (g, w, h) => {
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++) {
          g.fillStyle = ['#c9bfae', '#b9ad9a', '#d3c9b8', '#bfb3a2'][(R() * 4) | 0];
          g.fillRect(x * 128, y * 128, 128, 128);
        }
      for (let i = 0; i < 3000; i++) {
        g.globalAlpha = 0.25 * R();
        g.fillStyle = ['#8a8070', '#e6ddcc', '#6a6258'][(R() * 3) | 0];
        g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2);
      }
      g.globalAlpha = 1;
      g.strokeStyle = '#857a6a';
      g.lineWidth = 5;
      for (let k = 0; k <= 256; k += 128) {
        g.beginPath();
        g.moveTo(k, 0);
        g.lineTo(k, h);
        g.stroke();
        g.beginPath();
        g.moveTo(0, k);
        g.lineTo(w, k);
        g.stroke();
      }
    })
  });
  MAT.paveBorder = new THREE.MeshStandardMaterial({ color: 0x8e8478, roughness: 0.85, map: TX.concrete });
  MAT.playPad = new THREE.MeshStandardMaterial({ color: 0x5a9a86, roughness: 1, map: TX.rubberMat });
  MAT.parkGrass = new THREE.MeshStandardMaterial({
    roughness: 0.95,
    map: T(128, 128, (g, w, h) => {
      g.fillStyle = '#5e8a3a';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        g.globalAlpha = 0.5 * R();
        g.fillStyle = ['#4a7430', '#78a44a', '#3e6228', '#8ab45a'][(R() * 4) | 0];
        g.fillRect(R() * w, R() * h, 1, 2 + R() * 3);
      }
      g.globalAlpha = 1;
    })
  });
  MAT.soil = new THREE.MeshStandardMaterial({
    roughness: 1,
    map: T(64, 64, (g, w, h) => {
      g.fillStyle = '#4a3626';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 500; i++) {
        g.fillStyle = ['#3a2a1e', '#6a5038', '#2e2018'][(R() * 3) | 0];
        g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2);
      }
    })
  });
  MAT.planterStone = new THREE.MeshStandardMaterial({ color: 0xb8ab98, roughness: 0.8, map: TX.concrete });
  for (const [k, hex] of [
    ['flowerRed', 0xd8344a],
    ['flowerYellow', 0xf2c838],
    ['flowerWhite', 0xf2eee6],
    ['flowerPurple', 0x8a5ac8]
  ])
    MAT[k] = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8, flatShading: true });
  MAT.fountainWater = new THREE.MeshStandardMaterial({
    color: 0x5a9ab8,
    roughness: 0.08,
    metalness: 0.3,
    emissive: 0x0e2a38,
    emissiveIntensity: 0.6
  });
  MAT.fountainStone = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.7, map: TX.concrete });
  MAT.kerb = new THREE.MeshStandardMaterial({ color: 0xa8a49c, roughness: 0.85, map: TX.concrete });
  MAT.manhole = new THREE.MeshStandardMaterial({
    alphaTest: 0.4,
    roughness: 0.55,
    metalness: 0.4,
    map: T(
      128,
      128,
      (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = '#3a3a3c';
        g.beginPath();
        g.arc(64, 64, 62, 0, 7);
        g.fill();
        g.strokeStyle = '#59595c';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(64, 64, 56, 0, 7);
        g.stroke();
        g.save();
        g.beginPath();
        g.arc(64, 64, 50, 0, 7);
        g.clip();
        g.lineWidth = 4;
        for (let k = -64; k < 64; k += 12) {
          g.beginPath();
          g.moveTo(64 + k, 0);
          g.lineTo(64 + k, 128);
          g.stroke();
          g.beginPath();
          g.moveTo(0, 64 + k);
          g.lineTo(128, 64 + k);
          g.stroke();
        }
        g.restore();
      },
      true
    )
  });
  MAT.bikeLane = new THREE.MeshStandardMaterial({ color: 0x3f7f52, roughness: 0.85, map: TX.asphalt });
  MAT.shelterGlass = new THREE.MeshStandardMaterial({
    color: 0xa8c8d8,
    roughness: 0.1,
    metalness: 0.4,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide
  });
  MAT.busSign = new THREE.MeshStandardMaterial({
    roughness: 0.5,
    map: T(
      128,
      128,
      (g, w, h) => {
        g.fillStyle = '#1e5aa8';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#fff';
        g.font = '900 56px Arial, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('BUS', 64, 52);
        g.font = '700 26px Arial, sans-serif';
        g.fillText('CLAPPY PK', 64, 98);
      },
      true
    )
  });
  // shops: a sign board and a lit window (display, counter, a glass door on the right) for each
  for (const [name, bg, fg, kind] of PARK_SHOPS) {
    const id = kind;
    MAT['shopSign_' + id] = new THREE.MeshStandardMaterial({
      roughness: 0.6,
      map: T(
        512,
        96,
        (g, w, h) => {
          g.fillStyle = bg;
          g.fillRect(0, 0, w, h);
          g.strokeStyle = fg;
          g.globalAlpha = 0.5;
          g.lineWidth = 4;
          g.strokeRect(8, 8, w - 16, h - 16);
          g.globalAlpha = 1;
          g.fillStyle = fg;
          g.font = `900 ${name.length > 9 ? 46 : 54}px 'Arial Black', Arial, sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(name, w / 2, h / 2 + 3);
        },
        true
      )
    });
    const win = T(
      512,
      416,
      (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, '#fff1d0');
        gr.addColorStop(1, '#d8b888');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
        // goods on two shelves and a counter, by kind
        const col = {
          cafe: ['#6a3e22', '#e8d8b8', '#2e5a46'],
          ramen: ['#c83a2a', '#f4e2c0', '#3a2218'],
          boba: ['#f2a8c8', '#c89a6a', '#7ac8a8'],
          books: ['#3a4a8a', '#a83a2a', '#d8a838', '#2a6a4a'],
          flowers: ['#d8344a', '#f2c838', '#8a5ac8', '#4a8a3a'],
          arcade: ['#ff3fd0', '#55f6ff', '#2a1a40'],
          whoop: ['#1a1a1a', '#e0a020', '#c8323a'],
          laundry: ['#e8e8ec', '#9aa8b4', '#5a6a7a']
        }[kind];
        for (const y of [120, 210]) {
          g.fillStyle = '#6a5038';
          g.fillRect(14, y, w * 0.68, 8);
          for (let x = 22; x < w * 0.66; x += 18 + R() * 16) {
            g.fillStyle = col[(R() * col.length) | 0];
            const s = kind === 'books' ? [10, 34] : kind === 'arcade' ? [26, 40] : [16, 18 + R() * 14];
            g.fillRect(x, y - s[1], s[0], s[1]);
          }
        }
        g.fillStyle = '#8a6a4a';
        g.fillRect(14, 300, w * 0.68, 70);
        g.fillStyle = '#00000022';
        g.fillRect(14, 300, w * 0.68, 8);
        if (kind === 'arcade') {
          g.fillStyle = '#1a0e2a';
          g.fillRect(0, 0, w * 0.72, h);
          for (let x = 30; x < w * 0.66; x += 80) {
            g.fillStyle = '#2a2440';
            g.fillRect(x, 150, 56, 220);
            g.fillStyle = ['#ff3fd0', '#55f6ff', '#b6ff3c'][((x / 80) | 0) % 3];
            g.fillRect(x + 8, 170, 40, 34);
          }
        }
        if (kind === 'laundry') {
          for (let x = 40; x < w * 0.66; x += 90) {
            g.fillStyle = '#e8e8ec';
            g.fillRect(x, 250, 70, 110);
            g.fillStyle = '#5a6a7a';
            g.beginPath();
            g.arc(x + 35, 305, 24, 0, 7);
            g.fill();
          }
        }
        // mullions and the door
        g.fillStyle = '#2a2a2e';
        g.fillRect(0, 0, w, 10);
        g.fillRect(0, h - 10, w, 10);
        g.fillRect(0, 0, 10, h);
        g.fillRect(w * 0.72, 0, 12, h);
        g.fillRect(w - 10, 0, 10, h);
        g.fillStyle = '#3e4a56';
        g.fillRect(w * 0.72 + 12, 10, w * 0.28 - 22, h - 20);
        g.fillStyle = '#fff1d0aa';
        g.fillRect(w * 0.72 + 26, 26, w * 0.28 - 50, h * 0.55);
        g.fillStyle = '#c8a040';
        g.fillRect(w * 0.72 + 22, h * 0.55, 8, 30);
        g.fillStyle = '#ffffff55';
        g.beginPath();
        g.moveTo(40, 10);
        g.lineTo(110, 10);
        g.lineTo(30, h - 10);
        g.lineTo(10, h - 10);
        g.fill(); // a glint
        g.fillStyle = bg;
        g.font = '700 30px Georgia, serif';
        g.textAlign = 'center';
        g.fillText(name.toLowerCase(), w * 0.36, 60);
      },
      true
    );
    MAT['shopWin_' + id] = new THREE.MeshStandardMaterial({
      map: win,
      emissive: 0xffffff,
      emissiveMap: win,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.1
    });
  }
  // RodFPV's plaque on the footbridge (owner, 2026-12-01: "You gotta give our homeboy Rod a plaque on the bridge"). No random draws
  {
    const [c, g] = cnv(768, 256);
    const gr = g.createLinearGradient(0, 0, 768, 256);
    gr.addColorStop(0, '#8a6232');
    gr.addColorStop(0.5, '#a87a40');
    gr.addColorStop(1, '#6e4c26');
    g.fillStyle = gr;
    g.fillRect(0, 0, 768, 256);
    g.strokeStyle = '#e8c88a';
    g.lineWidth = 6;
    g.strokeRect(14, 14, 740, 228);
    g.lineWidth = 2;
    g.strokeRect(26, 26, 716, 204);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const line = (t, y, font) => {
      g.font = font;
      g.fillStyle = 'rgba(40,24,8,0.75)';
      g.fillText(t, 386, y + 3);
      g.fillStyle = '#f6e2b0';
      g.fillText(t, 384, y);
    };
    line('THE ROLLBACK BRIDGE', 70, "bold 50px Georgia, 'Times New Roman', serif");
    line('in honour of  RodFPV', 132, "italic 38px Georgia, 'Times New Roman', serif");
    line('who flew the first Rollbacks here', 178, "26px Georgia, 'Times New Roman', serif");
    line('NOVEMBER 2026', 216, "bold 20px Georgia, 'Times New Roman', serif");
    MAT.rodPlaque = new THREE.MeshStandardMaterial({ map: tex(c), roughness: 0.45, metalness: 0.55 });
  }
}
// BoxGeometry faces are +X, -X, +Y, -Y, +Z, -Z. Keep each material's triangle
// order, but submit all four walls together and the two horizontal faces together.
// This runs once before upload. Each tower keeps its own bounds and transform.
function parkTowerGroups(geo) {
  const indices = geo.index.array;
  const caps = indices.slice(12, 24);
  indices.copyWithin(12, 24, 36);
  indices.set(caps, 24);
  geo.clearGroups();
  geo.addGroup(0, 24, 0);
  geo.addGroup(24, 12, 1);
}
// the city round the block: low blocks past the map's edge, towers beyond, hazy; clouds in the sky (drawn behind everything)
function parkBackdrop() {
  const R = (() => {
    let s = 5151;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
  const [c, g] = cnv(256, 256);
  g.fillStyle = '#b8b4b0';
  g.fillRect(0, 0, 256, 256);
  for (let y = 10; y < 256; y += 32)
    for (let x = 8; x < 256; x += 24) {
      g.fillStyle = R() < 0.5 ? '#587996' : '#829db5';
      g.fillRect(x, y, 12, 18);
    }
  const t = tex(c),
    roofM = new THREE.MeshStandardMaterial({ color: 0x9a989a, roughness: 1 });
  const mats = [0xb8b4b0, 0xa4acb8, 0xbcb4a6, 0x9ca6b2, 0xc4bcb4].map(col => {
    const side = new THREE.MeshStandardMaterial({ map: t, color: col, roughness: 0.95, emissive: 0x8c98a6, emissiveIntensity: 0.18 });
    return [side, roofM];
  }); // pre-hazed: pale, soft, a little blue
  const CX = 5,
    placed = [],
    keep = (x, z, W, D) => {
      if (x + W / 2 > -110 && x - W / 2 < 128 && z + D / 2 > -100 && z - D / 2 < 70) return false; // never inside the map's edge walls (East Campus, 2026-11-27: the map reaches x 98, its edge x ~124)
      if (placed.some(p => Math.abs(p.x - x) < (p.W + W) / 2 + 2 && Math.abs(p.z - z) < (p.D + D) / 2 + 2)) return false;
      placed.push({ x, z, W, D });
      return true;
    };
  for (let i = 0; i < 160; i++) {
    const near = i < 80,
      a = R() * Math.PI * 2,
      rad = near ? 100 + R() * 40 : 150 + R() * 70,
      W = 10 + R() * 18,
      D = 10 + R() * 18,
      H = near ? 8 + R() * 18 : 20 + R() * (R() < 0.2 ? 90 : 45);
    const x = CX + Math.cos(a) * rad,
      z = Math.sin(a) * rad;
    if (!keep(x, z, W, D)) continue;
    const geo = new THREE.BoxGeometry(W, H, D),
      uv = geo.attributes.uv,
      p = geo.attributes.position,
      n = geo.attributes.normal;
    for (let k = 0; k < p.count; k++) {
      const X = p.getX(k) + W / 2,
        Y = p.getY(k) + H / 2,
        Z = p.getZ(k) + D / 2;
      if (Math.abs(n.getX(k)) > 0.5) uv.setXY(k, Z / 19, Y / 22);
      else if (Math.abs(n.getY(k)) > 0.5) uv.setXY(k, 0, 0);
      else uv.setXY(k, X / 19, Y / 22);
    }
    parkTowerGroups(geo);
    const m = new THREE.Mesh(geo, mats[i % 5]);
    m.position.set(x, H / 2, z);
    playRoot.add(m);
  }
  // clouds: flattened white clusters, within the cameras' 400 m reach from anywhere on the map
  const top = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
    belly = top; // one white: where the puffs cross nothing can flicker
  const grp = new THREE.Group();
  grp.renderOrder = -3500;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + R() * 0.3,
      rad = 140 + R() * 50,
      y = 62 + R() * 30,
      s = 10 + R() * 12,
      cx = CX + Math.cos(a) * rad,
      cz = Math.sin(a) * rad,
      n = 5 + ((R() * 4) | 0);
    const parts = [];
    for (let k = 0; k < n; k++) parts.push([(R() - 0.5) * s * 3.2, (R() - 0.3) * s * 0.5, (R() - 0.5) * s * 1.4, s * (0.6 + R() * 0.6)]);
    parts.sort((p, q) => p[1] - q[1]);
    for (const [dx, dy, dz, r] of parts) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), dy < 0 ? belly : top);
      const points = m.geometry.attributes.position, colors = [];
      const lit = new THREE.Color(0xfff9e7);
      for (let j=0; j<points.count; j++) {
        const h = (dy + points.getY(j)*0.55)/s;
        const tint = new THREE.Color(0xebbcd9).lerp(lit, Math.min(1,Math.max(0, 0.6 + h)));
        colors.push(tint.r,tint.g,tint.b);
      }
      m.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      m.scale.set(1, 0.55, 1);
      m.position.set(cx + dx, y + dy, cz + dz);
      m.renderOrder = -3500 + (dy < 0 ? 0 : 1);
      grp.add(m);
    }
  }
  playRoot.add(grp);
  PARK.clouds = grp;
  window.__pwPark = PARK; // for the check shots
  // drifting petals round the sakura trees
  const trees = world.objs
    .filter(o => o.name === 'Sakura Tree' && o.round)
    .map(o => ({
      x: o.round.c.x,
      z: o.round.c.z,
      y: (o.round.under + o.round.over) / 2,
      r: o.round.r,
      g: o.round.under - (2.2 * o.round.r) / 1.8
    }));
  if (!trees.length) {
    PARK.petals = null;
    return;
  }
  const N = 360,
    pos = new Float32Array(N * 3),
    pv = [];
  const spawn = (i, anyY) => {
    const tr = trees[i % trees.length],
      a = R() * Math.PI * 2,
      r = Math.sqrt(R()) * tr.r;
    pv[i] = { tr, vy: 0.25 + R() * 0.3, ph: R() * 6, sw: 0.2 + R() * 0.4 };
    pos[i * 3] = tr.x + Math.cos(a) * r;
    pos[i * 3 + 2] = tr.z + Math.sin(a) * r;
    pos[i * 3 + 1] = anyY ? tr.g + R() * (tr.y - tr.g) : tr.y - R() * 0.8;
  };
  for (let i = 0; i < N; i++) spawn(i, true);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sp = (() => {
    const [c2, g2] = cnv(32, 32);
    g2.fillStyle = '#fff';
    g2.beginPath();
    g2.ellipse(16, 16, 14, 8, 0.5, 0, 7);
    g2.fill();
    return new THREE.CanvasTexture(c2);
  })();
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xf8bcd4, size: 0.07, map: sp, alphaTest: 0.5, transparent: false }));
  pts.frustumCulled = false;
  playRoot.add(pts);
  PARK.petals = pts;
  PARK.pv = { pv, spawn, R };
}
// After Hours. Keep the separately cloned signs, decals and skate slab at their original colours.
function hauntPalette() {
  MAT.cedarLeaf.color.setHex(0x205352);
  MAT.cedarLeaf.emissive.setHex(0x205352);
  MAT.hemlockLeaf.color.setHex(0x2a4a50);
  MAT.hemlockLeaf.emissive.setHex(0x2a4a50);
  MAT.birchLeaf.color.setHex(0x668669);
  MAT.birchLeaf.emissive.setHex(0x668669);
  MAT.schoolWall.color.setHex(0xc2d8ff).multiplyScalar(1.1);
  MAT.litWindow.color.setHex(0xffdf9e);
  MAT.portWhite.color.setHex(0xb2d6ed);
  MAT.woodchip.color.setHex(0xffdeb6);
  MAT.grass.color.setHex(0xbac3e2);
  MAT.dryGrass.color.setHex(0xadbbd1);
  MAT.wheelWhite.color.setHex(0xaadec9).multiplyScalar(1.28);
  MAT.coasterWood.color.setHex(0xf0b58d).multiplyScalar(1.4);
  MAT.coasterDark.color.setHex(0x766172);
  MAT.coasterRust.color.setHex(0xbc5441);
  MAT.carouselGold.color.setHex(0xfaba5e);
  MAT.fadedRed.color.setHex(0xffb3c4).multiplyScalar(1.42);
  MAT.poolPaint.color.setHex(0x87bdca);
  MAT.skateConcrete.color.setHex(0xaaa8bc);
  MAT.rampWood.color.setHex(0xd6ad87);
  MAT.bulbPink.color.setHex(0xff80a9);
  MAT.bulbTeal.color.setHex(0x61ffef);
  MAT.bulbWarm.color.setHex(0xffbd77);
  MAT.playTeal.color.setHex(0x8fe4dc).multiplyScalar(1.65);
  MAT.playPink.color.setHex(0xffb8ca).multiplyScalar(1.3);
  MAT.slideRed.color.setHex(0xffdfa9).multiplyScalar(1.36);
  MAT.playYellow.color.setHex(0xffdb92).multiplyScalar(1.25);
  MAT.litWindow.emissive.setHex(0xff963e).multiplyScalar(1.85);
  MAT.coasterWood.emissive.setHex(0x291812);
  MAT.carouselGold.emissive.setHex(0x613410);
  MAT.fadedRed.emissive.setHex(0x400f19);
  MAT.wheelWhite.emissive.setHex(0x143739);
  MAT.poolPaint.emissive.setHex(0x071825);
  MAT.coasterRust.emissive.setHex(0x371714);
  MAT.galv.emissive.setHex(0x192636);
  MAT.playTeal.emissive.setHex(0x093632);
  MAT.slideRed.emissive.setHex(0x310c10);
  MAT.playPink.emissive.setHex(0x351326);
  MAT.slideOrange.emissive.setHex(0x4c1b09);
}

// Koolaid School Haunt's winter night (owner, 2026-12-01: "a hazy low overhang of clouds, with some brief windows through to the
// peaks above … a locked in winter night vibe"). Drawn only: a cloud deck 58 m up over the whole map (soft, fogged into the haze
// toward the horizon, with holes: a few of them where the moon and the big peaks are), the moon behind it, and light snow falling
// round the quad. Nothing collides, nothing is in the physics or the detector.
const HNT = { t: 0, deck: null, snow: null, sv: null };
function hauntNight() {
  const afterHours = world.id === 'haunt';
  const S = 1024,
    SIZE = 640,
    Y = 58,
    [c, g] = cnv(S, S);
  const px = (x, z) => [((x + SIZE / 2) / SIZE) * S, ((z + SIZE / 2) / SIZE) * S];
  g.fillStyle = 'rgba(0,0,0,0)';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * S,
      y = rnd() * S,
      r = 20 + rnd() * 70,
      gr = g.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.18 + rnd() * 0.22;
    gr.addColorStop(0, `rgba(255,255,255,${a})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // windows: where the moon and the big peaks are seen from the middle of the map, and a few more at random
  const dir = (x, z, elev) => {
    const L = Math.hypot(x, z),
      d = (Y - 2) / Math.tan(elev);
    return [(x / L) * d, (z / L) * d];
  };
  const holes = [
    [...dir(-150, 170, 0.62), 22],
    [...dir(-150, 170, 0.53), 26],
    [...dir(230, -60, 0.43), 28],
    [...dir(-60, -200, 0.47), 24],
    [...dir(240, 80, 0.44), 22],
    [...dir(180, -140, 0.47), 22]
  ];
  for (let i = 0; i < 9; i++) holes.push([(rnd() - 0.5) * 360, (rnd() - 0.5) * 360, 10 + rnd() * 16]);
  g.globalCompositeOperation = 'destination-out';
  for (const [x, z, r] of holes) {
    const [cx, cy] = px(x, z),
      rr = (r / SIZE) * S,
      gr = g.createRadialGradient(cx, cy, rr * 0.25, cx, cy, rr);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr);
  }
  g.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(SIZE, SIZE),
    new THREE.MeshBasicMaterial({
      map: tex,
      color: afterHours ? (winter.on() ? 0x746295 : 0x74759e) : 0x6d7892,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  deck.rotation.x = Math.PI / 2;
  deck.position.set(0, Y, 20);
  deck.renderOrder = -1000;
  playRoot.add(deck);
  HNT.deck = deck;
  // the moon, behind the deck in its window
  const [mc, mg] = cnv(128, 128),
    mgr = mg.createRadialGradient(64, 64, 0, 64, 64, 64);
  mgr.addColorStop(0, 'rgba(235,242,255,1)');
  mgr.addColorStop(0.32, 'rgba(225,235,255,1)');
  mgr.addColorStop(0.38, 'rgba(170,190,230,0.35)');
  mgr.addColorStop(1, 'rgba(120,140,200,0)');
  mg.fillStyle = mgr;
  mg.fillRect(0, 0, 128, 128);
  const mt = new THREE.CanvasTexture(mc);
  mt.colorSpace = THREE.SRGBColorSpace;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, fog: false, depthWrite: false, transparent: true }));
  const md = new THREE.Vector3(-150, 0, 170).normalize();
  moon.position.set(md.x * 270, 270 * Math.tan(0.62), 20 + md.z * 270);
  if (winter.on()) moon.scale.set(78, 78, 1);
  else moon.scale.set(40, 40, 1);
  moon.renderOrder = -2500;
  playRoot.add(moon);
  // light snow round the quad: 1400 flakes in a 50 m box that follows it
  const N = winter.on() ? 650 : 1400,
    pos = new Float32Array(N * 3),
    sv = [];
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rnd() - 0.5) * 50;
    pos[i * 3 + 1] = rnd() * 30;
    pos[i * 3 + 2] = (rnd() - 0.5) * 50;
    sv.push({ vy: 0.6 + rnd() * 0.7, ph: rnd() * 6.3, sw: 0.15 + rnd() * 0.35 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const [fc, fg] = cnv(32, 32),
    fgr = fg.createRadialGradient(16, 16, 0, 16, 16, 16);
  fgr.addColorStop(0, 'rgba(255,255,255,1)');
  fgr.addColorStop(1, 'rgba(255,255,255,0)');
  fg.fillStyle = fgr;
  fg.fillRect(0, 0, 32, 32);
  const ft = new THREE.CanvasTexture(fc);
  const snow = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ map: ft, size: 0.09, color: afterHours ? 0xd8eaff : 0xe8eefc, transparent: true, opacity: 0.85, depthWrite: false })
  );
  snow.frustumCulled = false;
  playRoot.add(snow);
  HNT.snow = snow;
  HNT.sv = sv;
}
// House of Giants: sun shafts through the windows the sun reaches, dust motes drifting in them and in the rooms (bob, 2026-12-13:
// "cozy lo fi homework house, can we have some sun shafts and dust motes?"). Drawn only. world.shafts (maps.js buildHouse): each sunlit
// window's four corners (game metres) and the room's floor box the shaft is cut to.
const HSE = { t: 0 };
const HOUSE_SUN = [-60, 14, 50]; // about 7 pm: the sun 10 degrees up in the west-south-west (bob, 2026-12-13: "a bit more like... 7pm ish")
function houseShafts() {
  HSE.t = 0;
  HSE.motes = null;
  const L = Math.hypot(...HOUSE_SUN),
    d = HOUSE_SUN.map(v => -v / L);
  const pos = [],
    col = [],
    idx = [];
  const reach = (p, b) => {
    let t = p[1] / -d[1];
    if (d[0] > 0) t = Math.min(t, (b.x1 - p[0]) / d[0]);
    if (d[0] < 0) t = Math.min(t, (b.x0 - p[0]) / d[0]);
    if (d[2] > 0) t = Math.min(t, (b.z1 - p[2]) / d[2]);
    if (d[2] < 0) t = Math.min(t, (b.z0 - p[2]) / d[2]);
    return Math.max(0, t);
  };
  const shafts = world.shafts || [];
  for (const s of shafts) {
    const W = s.c,
      P = W.map(p => {
        const t = reach(p, s.box);
        return [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
      });
    s.P = P;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        b = pos.length / 3;
      for (const [p, k] of [
        [W[i], 1],
        [W[j], 1],
        [P[j], 0],
        [P[i], 0]
      ]) {
        pos.push(...p);
        col.push(k, k * 0.66, k * 0.38);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  if (pos.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    HSE.beam = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
        toneMapped: false
      })
    );
    HSE.beam.frustumCulled = false;
    HSE.beam.renderOrder = 5;
    playRoot.add(HSE.beam);
  }
  // motes: most in the shafts (bright), the rest anywhere in the house under the ceiling (faint)
  let s0 = 4242;
  const rr = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
  const [mc, mg] = cnv(32, 32),
    gr = mg.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.4)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  mg.fillStyle = gr;
  mg.fillRect(0, 0, 32, 32);
  const mt = new THREE.CanvasTexture(mc);
  const make = (pts, size, color, opacity) => {
    const base = new Float32Array(pts.length * 3),
      ph = new Float32Array(pts.length);
    pts.forEach((p, i) => {
      base.set(p, i * 3);
      ph[i] = rr() * 100;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
    const m = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: mt,
        size,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      })
    );
    m.frustumCulled = false;
    playRoot.add(m);
    return { m, base, ph };
  };
  const inShaft = [];
  for (const s of shafts)
    for (let k = 0; k < 420; k++) {
      const u = rr(),
        v = rr(),
        f = Math.pow(rr(), 0.8),
        W = s.c,
        P = s.P,
        lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t),
        q = A => lerp(lerp(A[0], A[1], u), lerp(A[3], A[2], u), v);
      inShaft.push(lerp(q(W), q(P), f));
    }
  const room = [];
  const B = world.bounds || { x: [-60, 60], z: [-40, 40] };
  for (let k = 0; k < 900; k++) room.push([B.x[0] + rr() * (B.x[1] - B.x[0]), 0.5 + rr() * 16.5, B.z[0] + rr() * (B.z[1] - B.z[0])]);
  HSE.motes = [make(inShaft, 0.045, 0xffe3b8, 0.88), make(room, 0.03, 0xffd0a0, 0.13)];
}
function houseTick(dt) {
  if (!HSE.motes) return;
  HSE.t += dt;
  const t = HSE.t;
  if (HSE.beam) HSE.beam.material.opacity = 0.1 + 0.02 * Math.sin(t * 0.35) + 0.01 * Math.sin(t * 1.3); // a cloud's edge, now and then
  for (const { m, base, ph } of HSE.motes) {
    const a = m.geometry.attributes.position.array;
    for (let i = 0, n = ph.length; i < n; i++) {
      const p = ph[i],
        k = i * 3;
      a[k] = base[k] + 0.22 * Math.sin(t * (0.11 + (p % 0.13)) + p);
      a[k + 1] = base[k + 1] + 0.16 * Math.sin(t * (0.08 + (p % 0.09)) + p * 1.7) + 0.06 * Math.sin(t * 0.9 + p * 3);
      a[k + 2] = base[k + 2] + 0.22 * Math.cos(t * (0.1 + (p % 0.11)) + p * 0.7);
    }
    m.geometry.attributes.position.needsUpdate = true;
  }
}
function hauntTick(dt) {
  if (!HNT.snow) return;
  HNT.t += dt;
  if (winter.on()) winter.tick(HNT.t);
  const t = HNT.t;
  if (HNT.deck) HNT.deck.material.map.offset.set((t * 0.0006) % 1, (t * 0.00025) % 1); // the deck drifts slowly
  const c = (typeof drone !== 'undefined' && drone && drone.pos) || { x: 0, y: 0, z: 0 };
  HNT.snow.position.set(c.x, Math.max(0, c.y - 12), c.z);
  const a = HNT.snow.geometry.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const p = HNT.sv[i];
    let y = a.getY(i) - p.vy * dt,
      x = a.getX(i) + Math.sin(t * 0.8 + p.ph) * p.sw * dt + 0.25 * dt,
      z = a.getZ(i) + Math.cos(t * 0.6 + p.ph) * p.sw * 0.6 * dt;
    if (y < 0) y += 30;
    if (x > 25) x -= 50;
    a.setXYZ(i, x, y, z);
  }
  a.needsUpdate = true;
}
function parkTick(dt) {
  PARK.t += dt;
  const t = PARK.t;
  if (PARK.clouds) PARK.clouds.rotation.y = t * 0.0015; // about one turn in an hour
  if (!PARK.petals) return;
  const a = PARK.petals.geometry.attributes.position,
    { pv, spawn } = PARK.pv;
  for (let i = 0; i < a.count; i++) {
    const p = pv[i];
    let y = a.getY(i) - p.vy * dt;
    const x = a.getX(i) + (0.35 + Math.sin(t * 0.9 + p.ph) * p.sw) * dt,
      z = a.getZ(i) + Math.cos(t * 0.7 + p.ph * 1.3) * p.sw * 0.6 * dt;
    if (y < p.tr.g + 0.02) {
      spawn(i, false);
      continue;
    }
    a.setXYZ(i, x, y, z);
  }
  a.needsUpdate = true;
}
// the ground with holes in it (world.groundCuts [{ x0, x1, z0, z1 }]: Slackvegan's subway stair), laid in the x-y plane and turned
// flat like the plain ground; one texture tile per 4 m
function groundWithCuts(GS, cuts) {
  const sh = new THREE.Shape();
  sh.moveTo(-GS / 2, -GS / 2);
  sh.lineTo(GS / 2, -GS / 2);
  sh.lineTo(GS / 2, GS / 2);
  sh.lineTo(-GS / 2, GS / 2);
  sh.closePath();
  for (const c of cuts) {
    const p = new THREE.Path();
    p.moveTo(c.x0, -c.z1);
    p.lineTo(c.x1, -c.z1);
    p.lineTo(c.x1, -c.z0);
    p.lineTo(c.x0, -c.z0);
    p.closePath();
    sh.holes.push(p);
  } // y = -z once it is turned flat
  const g = new THREE.ShapeGeometry(sh),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
  return g;
}
// a map of the pilot's own may turn the sun and the sky's fill up or down and set the haze (the Map Editor's Light settings, phase 2:
// world.mapLook from the layout's `look`). Every map's own lighting is the 1 of each; called after buildScene and after every editor change.
function mapLookApply() {
  const L = world.mapLook || {};
  playRoot.traverse(o => {
    if (!o.isLight || !(o.isDirectionalLight || o.isHemisphereLight || o.isAmbientLight)) return;
    if (o.userData.i0 == null) o.userData.i0 = o.intensity;
    o.intensity = o.userData.i0 * (o.isDirectionalLight ? (L.sun ?? 1) : (L.fill ?? 1));
  });
  if (!scene.userData.fogKept) {
    scene.userData.fogKept = true;
    scene.userData.fog0 = scene.fog;
  }
  const f0 = scene.userData.fog0,
    col = f0 ? f0.color.getHex() : 0xc4ccd4;
  scene.fog =
    L.fog === 'off' ? null : L.fog === 'light' ? new THREE.Fog(col, 50, 300) : L.fog === 'thick' ? new THREE.Fog(col, 10, 70) : f0;
}
// Mainframe: The Machine (bob, 2026-12-13): its materials. Plain colours and canvas textures with their own random stream (never rnd),
// so the other maps look the same. The pulse, fibre, air and LED materials are animated by machineTick.
function machineMats() {
  let s = 90210;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const S2 = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.1, ...o }),
    G = (hex, o = {}) => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false, ...o });
  const T = (w, h, draw, rep = 1, srgb = true) => {
    const [c, g] = cnv(w, h);
    draw(g, w, h);
    return tex(c, rep, srgb);
  };
  // the board: dark green solder mask, thin traces at right angles, vias, a little silkscreen
  // the board: dark solder mask, thin traces at right angles, vias, a little silkscreen; the traces also go into a second, emissive
  // picture so the board's wiring glows (bob, 2026-12-13: "more neon cyber futuristic glow ... think cyberpunk")
  const pcb = (base, line, glowCols) => {
    const [c, g] = cnv(512, 512),
      [ce, ge] = cnv(512, 512);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    ge.fillStyle = '#000';
    ge.fillRect(0, 0, 512, 512);
    g.strokeStyle = line;
    g.lineWidth = 3;
    ge.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      let x = R() * 512,
        y = R() * 512;
      const pts = [[x, y]];
      for (let k = 0; k < 4; k++) {
        if (R() < 0.5) x += (R() - 0.5) * 220;
        else y += (R() - 0.5) * 220;
        if (R() < 0.3) {
          const d = (R() - 0.5) * 80;
          x += d;
          y += d;
        }
        pts.push([x, y]);
      }
      const lit = R() < 0.55;
      for (const [cx, col] of [
        [g, line],
        [ge, lit ? glowCols[i % glowCols.length] : '#000']
      ]) {
        cx.strokeStyle = col;
        cx.beginPath();
        cx.moveTo(pts[0][0], pts[0][1]);
        for (const p of pts.slice(1)) cx.lineTo(p[0], p[1]);
        cx.stroke();
      }
    }
    g.fillStyle = '#7a8a70';
    ge.fillStyle = '#36e8ff';
    for (let i = 0; i < 90; i++) {
      const x = R() * 512,
        y = R() * 512,
        r = 1.5 + R() * 1.5;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      if (i % 3 === 0) {
        ge.beginPath();
        ge.arc(x, y, r, 0, Math.PI * 2);
        ge.fill();
      }
    }
    g.fillStyle = '#e8e4d066';
    g.font = 'bold 14px monospace';
    for (let i = 0; i < 10; i++) g.fillText(['C', 'R', 'U', 'Q', 'L'][(R() * 5) | 0] + ((R() * 400) | 0), R() * 512, R() * 512);
    return [tex(c, 1), tex(ce, 1)];
  };
  const [pcbT, pcbE] = pcb('#0a2a22', '#14503e', ['#20e0ff', '#ff2ad0', '#20e0ff']);
  pcbT.repeat.set(1 / 8, 1 / 8);
  pcbE.repeat.set(1 / 8, 1 / 8);
  MAT.mfPcb = S2({ map: pcbT, emissiveMap: pcbE, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.45, metalness: 0.2 });
  const [pcbD, pcbDE] = pcb('#0a0f1a', '#14223a', ['#ff2ad0', '#9a4aff']);
  pcbD.repeat.set(1 / 6, 1 / 6);
  pcbDE.repeat.set(1 / 6, 1 / 6);
  MAT.mfPcbDark = S2({ map: pcbD, emissiveMap: pcbDE, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.45 });
  // brushed and dark metals
  const brushed = T(256, 256, (g, w, h) => {
    g.fillStyle = '#888';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = R() < 0.5 ? '#ffffff14' : '#00000014';
      g.fillRect(0, R() * h, w, 1);
    }
  });
  brushed.repeat.set(1 / 6, 1 / 6);
  MAT.mfAlu = S2({ map: brushed, color: 0xc8ccd2, metalness: 0.85, roughness: 0.38 });
  MAT.mfIhs = S2({ map: brushed, color: 0xd6d8dc, metalness: 0.9, roughness: 0.3 });
  MAT.mfSteel = S2({ color: 0x8a9096, metalness: 0.75, roughness: 0.45 });
  MAT.mfSteelDark = S2({ color: 0x3a3f47, metalness: 0.6, roughness: 0.55 });
  const panels = T(512, 512, (g, w, h) => {
    g.fillStyle = '#3a3e45';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1c1e22';
    g.lineWidth = 4;
    for (let x = 0; x <= w; x += 128) g.strokeRect(x, 0, 128, h);
    for (let y = 0; y <= h; y += 256) g.strokeRect(0, y, w, 256);
    g.fillStyle = '#3a3e44';
    for (let x = 12; x < w; x += 128)
      for (let y = 12; y < h; y += 256)
        for (const [dx, dy] of [
          [0, 0],
          [104, 0],
          [0, 232],
          [104, 232]
        ])
          g.fillRect(x + dx, y + dy, 6, 6);
  });
  panels.repeat.set(1 / 10, 1 / 10);
  // the seams of the chassis glow (a neon panel grid)
  const seams = T(512, 512, (g, w, h) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1aa8ff';
    g.lineWidth = 3;
    for (let x = 0; x <= w; x += 128) g.strokeRect(x, 0, 128, h);
    g.strokeStyle = '#ff2ad0';
    for (let y = 0; y <= h; y += 256) g.strokeRect(0, y, w, 256);
  });
  seams.repeat.set(1 / 10, 1 / 10);
  MAT.mfChassis = S2({ map: panels, emissiveMap: seams, emissive: 0xffffff, emissiveIntensity: 0.45, metalness: 0.55, roughness: 0.5 });
  MAT.mfChassisDark = S2({ color: 0x2c3036, metalness: 0.5, roughness: 0.6 });
  MAT.mfLid = S2({
    map: panels,
    color: 0x5a5e6a,
    emissiveMap: seams,
    emissive: 0xffffff,
    emissiveIntensity: 0.4,
    metalness: 0.5,
    roughness: 0.7,
    side: THREE.DoubleSide
  });
  MAT.mfCopper = S2({ color: 0xc07040, metalness: 0.9, roughness: 0.32 });
  MAT.mfCopperWind = S2({ color: 0xb8622c, metalness: 0.8, roughness: 0.4 });
  MAT.mfGold = S2({ color: 0xd8a83a, metalness: 0.95, roughness: 0.28 });
  MAT.mfBrass = S2({ color: 0xb89a52, metalness: 0.85, roughness: 0.4 });
  MAT.mfSolder = S2({ color: 0xbfc4c8, metalness: 0.9, roughness: 0.3 });
  MAT.mfBlack = S2({ color: 0x141518, roughness: 0.75 });
  MAT.mfChip = S2({ color: 0x18191c, roughness: 0.55, metalness: 0.2 });
  MAT.mfCeramic = S2({ color: 0xd8cdb4, roughness: 0.6 });
  MAT.mfFerrite = S2({ color: 0x3a3a3c, roughness: 0.9 });
  MAT.mfCable = S2({ color: 0x1c1c1e, roughness: 0.85 });
  MAT.mfLatch = S2({ color: 0xe8e8e4, roughness: 0.5 });
  MAT.mfShroud = S2({ color: 0x24262a, metalness: 0.5, roughness: 0.45 });
  MAT.mfCapBlue = S2({ color: 0x2a4a8c, metalness: 0.4, roughness: 0.45 });
  MAT.mfCapBlack = S2({ color: 0x1a1a1e, metalness: 0.4, roughness: 0.45 });
  MAT.mfAnodRed = S2({ color: 0x8a1e28, metalness: 0.7, roughness: 0.35 });
  MAT.mfAnodBlue = S2({ color: 0x1e3a7a, metalness: 0.7, roughness: 0.35 });
  MAT.mfCoreShell = S2({ color: 0x1a2028, metalness: 0.8, roughness: 0.3 });
  MAT.mfFanHousing = S2({ color: 0x1e2024, metalness: 0.3, roughness: 0.6 });
  MAT.mfFanBlade = S2({ color: 0x2c2e33, metalness: 0.2, roughness: 0.5, side: THREE.DoubleSide });
  MAT.mfDuct = S2({ map: brushed, color: 0x9aa0a8, metalness: 0.7, roughness: 0.5, side: THREE.DoubleSide });
  MAT.mfPsu = S2({ map: panels, color: 0x9098a0, metalness: 0.6, roughness: 0.5 });
  MAT.mfFiberSheath = S2({ color: 0x2a2440, roughness: 0.4, metalness: 0.1, transparent: true, opacity: 0.55, depthWrite: false });
  MAT.mfRing = S2({ color: 0x30363e, metalness: 0.8, roughness: 0.3 });
  // the socket's pin field: gold dots on black
  const pins = T(256, 256, (g, w, h) => {
    g.fillStyle = '#121214';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c89a3a';
    for (let x = 8; x < w; x += 16) for (let y = 8; y < h; y += 16) g.fillRect(x - 3, y - 3, 6, 6);
  });
  pins.repeat.set(1 / 3, 1 / 3);
  MAT.mfPins = S2({ map: pins, metalness: 0.6, roughness: 0.4 });
  // a grating (cable trays, the overlook)
  const grate = T(128, 128, (g, w, h) => {
    g.fillStyle = '#0c0d10';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a6068';
    for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 4, h);
    for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 3);
  });
  grate.repeat.set(1 / 2, 1 / 2);
  MAT.mfGrate = S2({ map: grate, metalness: 0.6, roughness: 0.5 });
  // a server module's face: drive bays, vents, handles
  const rack = T(512, 512, (g, w, h) => {
    g.fillStyle = '#1c1f24';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64)
      for (let x = 0; x < w; x += 128) {
        g.fillStyle = '#2a2e35';
        g.fillRect(x + 6, y + 6, 116, 52);
        g.fillStyle = '#121418';
        for (let k = 0; k < 9; k++) g.fillRect(x + 16 + k * 10, y + 16, 5, 32);
        g.fillStyle = '#4a5058';
        g.fillRect(x + 108, y + 18, 6, 28);
      }
  });
  rack.repeat.set(1 / 8, 1 / 8);
  const rackE = T(512, 512, (g, w, h) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64)
      for (let x = 0; x < w; x += 128) {
        g.fillStyle = R() < 0.5 ? '#3ab8d8' : R() < 0.5 ? '#c04aa8' : '#40c088';
        if (R() < 0.6) g.fillRect(x + 10, y + 50, 40 + R() * 60, 3);
        if (R() < 0.3) g.fillRect(x + 108, y + 18, 6, 6);
      }
  });
  rackE.repeat.set(1 / 8, 1 / 8);
  MAT.mfRack = S2({ map: rack, emissiveMap: rackE, emissive: 0xffffff, emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.45 });
  // the floor of the chassis: dark steel tread plate
  const tread = T(256, 256, (g, w, h) => {
    g.fillStyle = '#2b2d31';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a3d42';
    for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 32) g.fillRect(x + ((y / 32) % 2) * 16, y + 8, 14, 4);
  });
  tread.repeat.set(1, 1);
  // a neon grid in the floor, one line every 4 m (the ground's texture spans 4 m)
  const grid = T(256, 256, (g, w, h) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a3ac8';
    g.fillRect(0, 0, w, 2);
    g.fillRect(0, 0, 2, h);
  });
  MAT.mfFloor = S2({ map: tread, emissiveMap: grid, emissive: 0xffffff, emissiveIntensity: 0.45, metalness: 0.6, roughness: 0.35 });
  // holographic signs: bare neon letters, seen from both sides
  const holo = (t, col, glow) =>
    new THREE.MeshBasicMaterial({
      map: signTex([t], col, glow, 1024, 160, null, true),
      toneMapped: false,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  MAT.mfSignMain = holo('MAINFRAME', '#7af4ff', '#00c8ff');
  MAT.mfSignCore = holo('DATA CORE // 07', '#ff6ae0', '#ff1ab8');
  MAT.mfSignCpu = holo('PROCESSOR CORE', '#ffc060', '#ff7a1a');
  MAT.mfSignRam = holo('MEMORY BANK 0-7', '#e07aff', '#a020ff');
  MAT.mfSignCool = holo('COOLANT LOOP', '#8ae8ff', '#20a8ff');
  MAT.mfSignRack = holo('NODE ARRAY', '#6affc0', '#00ff9a');
  MAT.mfSignPwr = holo('PWR GRID 12V', '#ffaa40', '#ff5a00');
  MAT.mfSignFiber = holo('UPLINK', '#c88aff', '#8a2aff');
  MAT.mfSignWarn = holo('⚠ HIGH VOLTAGE', '#ffe040', '#ff8a00');
  // the cyberspace layout (bob, 2026-12-13: "imagine it like... cyberspace"): its district signs and the firewall
  MAT.mfSignFire = holo('FIREWALL', '#ff6a8a', '#ff1a40');
  MAT.mfSignCity = holo('DATA CITY', '#7af4ff', '#00c8ff');
  MAT.mfSignSpiral = holo('PACKET SPIRAL', '#ff6ae0', '#ff1ab8');
  MAT.mfSignUnder = holo('UNDERCITY', '#c49aff', '#8a3aff');
  MAT.mfSignFractal = holo('FRACTAL GARDEN', '#7affa8', '#20ff70');
  {
    const fw = T(256, 256, (g, w, h) => {
      g.fillStyle = '#0c0410';
      g.fillRect(0, 0, w, h);
    });
    const fwE = T(256, 256, (g, w, h) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ff1a50';
      g.lineWidth = 3;
      for (let i = 0; i <= 256; i += 64) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, h);
        g.moveTo(0, i);
        g.lineTo(w, i);
        g.stroke();
      }
      g.fillStyle = '#ff2a70';
      for (let k = 0; k < 10; k++) g.fillRect(Math.floor(R() * 4) * 64 + 8, Math.floor(R() * 4) * 64 + 28, 20 + R() * 30, 4);
    });
    fw.repeat.set(1 / 4, 1 / 4);
    fwE.repeat.set(1 / 4, 1 / 4);
    MAT.mfFirewall = S2({ map: fw, emissiveMap: fwE, emissive: 0xffffff, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.35 });
  }
  MAT.mfNeonPink = G(0xc83aa8);
  MAT.mfNeonCyan = G(0x30b8d0);
  MAT.mfNeonViolet = G(0x7a48c8);
  MAT.mfNeonGreen = G(0x38c888);
  MAT.mfBeam = new THREE.MeshBasicMaterial({
    color: 0x40e8ff,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  });
  // a hazard board (the stopped fan)
  MAT.mfHazard = new THREE.MeshBasicMaterial({
    map: signTex(['MAINTENANCE · FAN 3 STOPPED'], '#ffcf40', '#ff8a20', 1024, 96),
    toneMapped: false
  });
  // glowing things: restrained, by function
  MAT.mfPanelLight = G(0xcfe6ff);
  MAT.mfStripCyan = G(0x38a8c8);
  MAT.mfAmberRail = G(0xffa030);
  MAT.mfCoreGlow = G(0x4ff0ff);
  MAT.mfLedAmber = G(0xffa030);
  MAT.mfLedGreen = G(0x40ff80);
  MAT.mfLedViolet = G(0xb070ff);
  MAT.mfFiberPort = G(0x80e8ff);
  MAT.mfRgbBar = G(0xa858c8);
  // data pulses: bright dashes travelling along the strip (X: along x, Z: along z; the offset is moved by machineTick)
  const pulse = (along, col) => {
    const t = T(256, 16, (g, w, h) => {
      g.fillStyle = '#04121a';
      g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, 70, 0);
      gr.addColorStop(0, col + '00');
      gr.addColorStop(0.85, col);
      gr.addColorStop(1, '#ffffff');
      g.fillStyle = gr;
      g.fillRect(0, 0, 70, h);
    });
    if (along === 'z') {
      t.center.set(0.5, 0.5);
      t.rotation = Math.PI / 2;
    }
    t.repeat.set(1 / 14, 1);
    return G(0xffffff, { map: t });
  };
  MAT.mfPulseX = pulse('x', '#38d8ff');
  MAT.mfPulseZ = pulse('z', '#38d8ff');
  MAT.mfAirX = pulse('x', '#9fd8ff');
  MAT.mfAirX.transparent = true;
  MAT.mfAirX.opacity = 0.45;
  MAT.mfFiberZ = pulse('z', '#b070ff');
  // fibre strands: a pulse along a pipe (a pipe's v runs along it)
  const fp = T(16, 256, (g, w, h) => {
    g.fillStyle = '#2a1040';
    g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, 90);
    gr.addColorStop(0, '#c070ff00');
    gr.addColorStop(0.8, '#c070ff');
    gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, 90);
  });
  fp.repeat.set(1, 1);
  MAT.mfFiberPulse = G(0xffffff, { map: fp });
}
// The machine at work: data pulses run, fans turn, LEDs blink, the core's rings turn and breathe. Every 50 s it changes operating
// state (IDLE, LOAD, BURST, COOL DOWN): the pulses speed up, the fans spin harder, the core glows brighter, then it settles. Drawn only;
// deterministic from the clock. Built on first use and again whenever the scene was rebuilt (FANS.root no longer in the scene).
const MACH = { root: null, of: null, t: 0, fans: [], rings: [] };
const MACH_STATES = [
  { name: 'IDLE', pulse: 0.6, fan: 0.6, core: 0.75 },
  { name: 'LOAD', pulse: 1.4, fan: 1.0, core: 1.0 },
  { name: 'BURST', pulse: 2.0, fan: 1.4, core: 1.2 },
  { name: 'COOL DOWN', pulse: 0.9, fan: 1.3, core: 0.85 }
];
// Mainframe's atmosphere (bob, 2026-12-13: "use the effect with the processor core more … holographic versions of those throughout the
// space", "'sun rays' but cyberpunk", "glowing floating 'bits of data'"). All drawn only, built by machineBuild and moved by machineTick:
// holograms of the Data Core (world.holoCores: a see-through shell, glowing slits, turning rings of light), rings of light (world.holoRings),
// floating chips (world.holoChips), shafts of light slanting down out of the void with data running down them, and bits of data (0s, 1s
// and small squares) drifting up round the quad.
const MH = { holos: [], rings: [], chips: [], rays: null, bits: [] };
const mhAdd = (m, bloom = true) => {
  m.material.blending = THREE.AdditiveBlending;
  m.material.transparent = true;
  m.material.depthWrite = false;
  m.material.toneMapped = false;
  if (bloom) m.layers.enable(1);
  m.frustumCulled = false;
  return m;
};
function mhScanTex() {
  if (MH.scan) return MH.scan;
  const [c, g] = cnv(8, 64);
  for (let y = 0; y < 64; y++) {
    const a = 0.25 + 0.75 * (y % 8 < 2 ? 1 : 0.35) * (0.6 + 0.4 * Math.sin(y * 0.4));
    g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    g.fillRect(0, y, 8, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (MH.scan = t);
}
// a ring of light: a faint band and twelve bright dashes riding it
function mhRing(parent, r, y, col, scale = 1) {
  const band = mhAdd(
    new THREE.Mesh(new THREE.TorusGeometry(r, 0.12 * scale, 6, 96), new THREE.MeshBasicMaterial({ color: col, opacity: 0.35, fog: false }))
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = y;
  const dashes = new THREE.Group();
  dashes.position.y = y;
  const dm = new THREE.MeshBasicMaterial({ color: col, opacity: scale > 3 ? 0.3 : 0.75, fog: false }); // the giants' dashes are metres wide: kept faint
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      m = mhAdd(new THREE.Mesh(new THREE.BoxGeometry(0.35 * scale, 0.3 * scale, 2 * scale), dm));
    m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    m.rotation.y = -a;
    dashes.add(m);
  }
  parent.add(band, dashes);
  return dashes;
}
function mhHolo(h) {
  const g = new THREE.Group(),
    { r, col } = h,
    H = h.h,
    s = r / 3;
  g.position.set(h.c.x, h.c.y, h.c.z);
  const scan = mhScanTex().clone();
  scan.needsUpdate = true;
  scan.repeat.set(1, H / 3);
  const shell = mhAdd(
    new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, H, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: col, map: scan, opacity: 0.16, side: THREE.DoubleSide })
    ),
    false
  );
  shell.position.y = H / 2;
  const edges = mhAdd(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.CylinderGeometry(r, r, H, 8, 4)),
      new THREE.LineBasicMaterial({ color: col, opacity: 0.55 })
    )
  );
  edges.position.y = H / 2;
  const crown = mhAdd(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.ConeGeometry(r, r * 1.1, 8)),
      new THREE.LineBasicMaterial({ color: col, opacity: 0.7 })
    )
  );
  crown.position.y = H + r * 0.55;
  const sm = new THREE.MeshBasicMaterial({ color: col, opacity: 0.85 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2,
      m = mhAdd(new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, H * 0.9, 0.4 * s), sm));
    m.position.set(Math.cos(a) * r * 1.01, H / 2, Math.sin(a) * r * 1.01);
    m.rotation.y = -a;
    g.add(m);
  }
  g.add(shell, edges, crown);
  const rings = [
    [2.3, 0.27, 1],
    [3.1, 0.52, -1],
    [2, 0.78, 1]
  ].map(([k, f, dir]) => ({ g: mhRing(g, r * k, H * f, col, s), dir }));
  MH.root.add(g);
  MH.holos.push({ g, rings, shell, edges, scan, ph: h.c.x * 0.37 + h.c.z * 0.11, y0: h.c.y, H });
}
function mhChip(c) {
  const g = new THREE.Group(),
    S = c.s;
  g.position.set(c.c.x, c.c.y, c.c.z);
  const lm = new THREE.LineBasicMaterial({ color: c.col, opacity: 0.8 });
  const body = mhAdd(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(S, S * 0.12, S)), lm));
  const die = mhAdd(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(S * 0.45, S * 0.06, S * 0.45)), lm));
  die.position.y = S * 0.09;
  const fill = mhAdd(
    new THREE.Mesh(new THREE.BoxGeometry(S, S * 0.12, S), new THREE.MeshBasicMaterial({ color: c.col, opacity: 0.08, map: mhScanTex() })),
    false
  );
  g.add(body, die, fill);
  // pins round the edge
  const pm = new THREE.MeshBasicMaterial({ color: c.col, opacity: 0.7 });
  for (let i = 0; i < 8; i++)
    for (const [sx, sz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ]) {
      const t = -S * 0.42 + (i * S * 0.84) / 7,
        m = mhAdd(new THREE.Mesh(new THREE.BoxGeometry(sx ? S * 0.12 : S * 0.04, S * 0.02, sx ? S * 0.04 : S * 0.12), pm));
      m.position.set(sx ? sx * S * 0.55 : t, -S * 0.04, sz ? sz * S * 0.55 : t);
      g.add(m);
    }
  g.rotation.set(0.35, 0, 0.2);
  MH.root.add(g);
  MH.chips.push({ g, ph: c.c.x * 0.21 + c.c.z * 0.07, y0: c.c.y });
}
// shafts of light: tall slanted cones out of the void, a soft fall-off down their length and data running down them
function mhRays() {
  const [gc, gg] = cnv(4, 128),
    gr = gg.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = gr;
  gg.fillRect(0, 0, 4, 128);
  const fade = new THREE.CanvasTexture(gc);
  const [bc, bg] = cnv(64, 256);
  let sd = 9091;
  const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  bg.fillStyle = 'rgba(255,255,255,0.35)';
  bg.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 90; i++) {
    bg.fillStyle = `rgba(255,255,255,${(0.5 + rr() * 0.5).toFixed(2)})`;
    bg.fillRect(Math.floor(rr() * 60), Math.floor(rr() * 256), 2 + Math.floor(rr() * 3), 6 + Math.floor(rr() * 26));
  }
  const bits = new THREE.CanvasTexture(bc);
  bits.wrapS = bits.wrapT = THREE.RepeatWrapping;
  bits.repeat.set(3, 2);
  const cols = [0x30b8d0, 0x7a48c8, 0x30b8d0, 0x9a6ad8, 0xc08850]; // softer than the neon (bob: easier on the eyes)
  const slant = new THREE.Euler(0.32, 0, -0.38); // all shafts lean the same way, as if from one light high in the void
  const spots = [
    [-20, -30],
    [40, 10],
    [-60, 40],
    [10, 70],
    [70, -40],
    [-80, -40],
    [-10, 10],
    [80, 60],
    [-40, 80],
    [30, -60],
    [100, 0],
    [-100, 10]
  ];
  MH.rays = [];
  spots.forEach(([x, z], i) => {
    const L = 150,
      rt = 2 + (i % 3),
      rb = 9 + (i % 4) * 3;
    const geo = new THREE.CylinderGeometry(rt, rb, L, 24, 1, true);
    geo.translate(0, -L / 2, 0); // the top at the origin
    const m = mhAdd(
      new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color: cols[i % cols.length],
          map: bits.clone(),
          alphaMap: fade,
          opacity: 0.045,
          side: THREE.DoubleSide,
          fog: false
        })
      ),
      false
    );
    m.material.map.needsUpdate = true;
    m.renderOrder = 6;
    // put the top up in the void so the foot lands near (x, z)
    const top = new THREE.Vector3(0, -L, 0).applyEuler(slant);
    m.position.set(x - top.x * 0.8, -top.y * 0.8, z - top.z * 0.8);
    m.rotation.copy(slant);
    MH.root.add(m);
    MH.rays.push({ m, ph: i * 1.7, o: 0.04 + (i % 3) * 0.008 });
  });
}
// bits of data: 0s, 1s and squares drifting up in a box that follows the quad
function mhBits() {
  const glyph = ch => {
    const [c, g] = cnv(32, 32);
    g.fillStyle = '#fff';
    if (ch) {
      g.font = 'bold 28px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(ch, 16, 17);
    } else g.fillRect(9, 9, 14, 14);
    return new THREE.CanvasTexture(c);
  };
  let sd = 5150;
  const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const W = 90,
    Hh = 60,
    pal = [
      [0.13, 0.91, 1],
      [1, 0.17, 0.82],
      [0.6, 0.3, 1],
      [0.19, 1, 0.63]
    ];
  for (const [ch, n, size] of [
    ['0', 700, 0.55],
    ['1', 700, 0.55],
    ['', 900, 0.3]
  ]) {
    const pos = new Float32Array(n * 3),
      col = new Float32Array(n * 3),
      v = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos.set([(rr() - 0.5) * W, rr() * Hh, (rr() - 0.5) * W], i * 3);
      col.set(pal[Math.floor(rr() * pal.length)], i * 3);
      v[i] = 0.3 + rr() * 1.1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: glyph(ch), size, vertexColors: true, opacity: 0.8, fog: true }));
    mhAdd(p);
    MH.root.add(p);
    MH.bits.push({ p, v, W, Hh });
  }
}
function mhBuild() {
  MH.root = MACH.root;
  MH.holos = [];
  MH.rings = [];
  MH.chips = [];
  MH.bits = [];
  for (const h of world.holoCores || []) mhHolo(h);
  for (const r of world.holoRings || []) {
    const g = new THREE.Group();
    g.position.set(r.c.x, r.c.y, r.c.z);
    MH.root.add(g);
    MH.rings.push({ d: mhRing(g, r.r, 0, r.col, 1.2), speed: r.speed });
  }
  for (const c of world.holoChips || []) mhChip(c);
  mhRays();
  mhBits();
}
function mhTick(dt, st, t) {
  for (const h of MH.holos) {
    for (const r of h.rings) r.g.rotation.y += r.dir * 0.5 * st.fan * dt;
    h.scan.offset.y = (h.scan.offset.y - dt * 0.25 * st.pulse) % 1;
    // a slow breath, and now and then a glitch: it jumps sideways and flickers for a moment
    const gl = Math.sin(t * 0.7 + h.ph) > 0.985;
    h.shell.material.opacity = (0.12 + 0.05 * st.core * (0.5 + 0.5 * Math.sin(t * 1.1 + h.ph))) * (gl ? 0.5 : 1);
    h.edges.material.opacity = gl ? 0.3 : 0.55;
    h.g.position.x += (gl ? 0.04 * Math.sin(t * 9) : 0) - (h.g.position.x - (h.g.userData.x0 ??= h.g.position.x)) * 0.3;
    h.g.position.y = h.y0 + Math.sin(t * 0.4 + h.ph) * h.H * 0.02;
  }
  for (const r of MH.rings) r.d.rotation.y += r.speed * st.fan * dt;
  for (const c of MH.chips) {
    c.g.rotation.y += 0.25 * dt;
    c.g.position.y = c.y0 + Math.sin(t * 0.6 + c.ph) * 0.8;
  }
  if (MH.rays)
    for (const r of MH.rays) {
      r.m.material.map.offset.y = (r.m.material.map.offset.y + dt * 0.18 * st.pulse) % 1; // data running down the shaft
      r.m.material.opacity = r.o * (0.7 + 0.3 * st.core) * (0.8 + 0.2 * Math.sin(t * 0.3 + r.ph));
    }
  const c = (typeof drone !== 'undefined' && drone && drone.pos) || { x: 0, y: 0, z: 0 };
  for (const b of MH.bits) {
    b.p.position.set(c.x, 0, c.z);
    const a = b.p.geometry.attributes.position.array,
      n = b.v.length;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      a[k + 1] += b.v[i] * dt * (0.6 + 0.6 * st.pulse);
      if (a[k + 1] > b.Hh) a[k + 1] -= b.Hh;
    }
    b.p.geometry.attributes.position.needsUpdate = true;
    b.p.material.opacity = 0.42 + 0.08 * Math.sin(t * 0.8);
  }
}
function machineState(t) {
  const P = 50,
    k = Math.floor(t / P),
    f = (t % P) / P,
    a = MACH_STATES[k % 4],
    b = MACH_STATES[(k + 1) % 4],
    e = f < 0.85 ? 0 : (f - 0.85) / 0.15; // eases into the next state over its last 7.5 s
  const L = (p, q) => p + (q - p) * e * e * (3 - 2 * e);
  return { name: a.name, pulse: L(a.pulse, b.pulse), fan: L(a.fan, b.fan), core: L(a.core, b.core) };
}
function machineBuild() {
  MACH.root = new THREE.Group();
  MACH.of = playRoot;
  playRoot.add(MACH.root);
  MACH.fans = [];
  MACH.rings = [];
  for (const f of world.fans || []) {
    if (f.stopped || !f.blades) continue;
    const grp = new THREE.Group();
    grp.position.set(f.c.x, f.c.y, f.c.z);
    // the blades turn about +y in the group, then the group faces the fan's axis
    const rot = new THREE.Group();
    for (let i = 0; i < f.blades; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(f.r * 0.34, 0.12, f.r * 0.8), MAT.mfFanBlade),
        arm = new THREE.Group();
      b.position.z = f.r * 0.52;
      b.rotation.z = 0.35;
      arm.rotation.y = (i / f.blades) * Math.PI * 2;
      arm.add(b);
      rot.add(arm);
    }
    grp.add(rot);
    if (f.n.x) grp.rotation.z = Math.PI / 2;
    else if (f.n.z) grp.rotation.x = Math.PI / 2;
    // the guard: a round of rings and spokes in front of the blades
    const gm = new THREE.MeshStandardMaterial({ color: 0x6a7078, metalness: 0.7, roughness: 0.4 });
    for (let r = f.r * 0.25; r <= f.r * 1.01; r += f.r * 0.18) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 6, 48), gm);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = f.r * 0.08;
      grp.add(ring);
    }
    MACH.root.add(grp);
    MACH.fans.push({ rot, rpm: f.rpm });
  }
  for (const r of world.coreRings || []) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r.r, r.tube, 12, 96), MAT.mfRing);
    t.rotation.x = Math.PI / 2;
    t.position.set(r.c.x, r.c.y, r.c.z);
    // lights riding the ring, so its turning can be seen
    const lights = new THREE.Group();
    lights.position.copy(t.position);
    const n = 12,
      gm = MAT.mfStripCyan;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        m = new THREE.Mesh(new THREE.BoxGeometry(0.5, r.tube * 2.08, 1.6), gm);
      m.position.set(Math.cos(a) * r.r, 0, Math.sin(a) * r.r);
      m.rotation.y = -a;
      m.layers.enable(1);
      lights.add(m);
    }
    MACH.root.add(t, lights);
    MACH.rings.push({ lights, speed: r.speed });
  }
  mhBuild();
}
function machineTick(dt) {
  if (!MACH.root || MACH.of !== playRoot || !MACH.root.parent) machineBuild();
  MACH.t += dt;
  const st = machineState(MACH.t);
  MACH.state = st.name;
  const sh = (m, axis, v) => {
    if (m && m.map) m.map.offset[axis] = (m.map.offset[axis] - v * dt) % 1;
  };
  sh(MAT.mfPulseX, 'x', 0.5 * st.pulse);
  sh(MAT.mfPulseZ, 'y', 0.5 * st.pulse);
  sh(MAT.mfFiberZ, 'y', 0.7 * st.pulse);
  sh(MAT.mfAirX, 'x', 0.35 * st.fan);
  sh(MAT.mfFiberPulse, 'y', 0.9 * st.pulse);
  for (const f of MACH.fans) f.rot.rotation.y += ((f.rpm * st.fan * Math.PI * 2) / 60) * dt;
  for (const r of MACH.rings) r.lights.rotation.y += r.speed * st.fan * dt;
  const t = MACH.t;
  MAT.mfCoreGlow.color.setScalar(1).multiplyScalar(0.55 + 0.45 * st.core * (0.85 + 0.15 * Math.sin(t * 2.1)));
  MAT.mfCoreGlow.color.multiply(new THREE.Color(0x4ff0ff));
  // LEDs breathe softly rather than snapping on and off (bob, 2026-12-13: "less hard on the eyes")
  const blink = (m, hex, rate, ph) => m.color.setHex(hex).multiplyScalar(0.45 + 0.3 * (0.5 + 0.5 * Math.sin(t * rate + ph)));
  blink(MAT.mfLedAmber, 0xffa030, 1.1 * st.pulse, 0);
  blink(MAT.mfLedGreen, 0x40ff80, 1.6 * st.pulse, 1.3);
  blink(MAT.mfLedViolet, 0xb070ff, 0.9 * st.pulse, 2.1);
  MAT.mfRgbBar.color.setHSL((0.78 + 0.08 * Math.sin(t * 0.2 * st.pulse)) % 1, 0.55, 0.45);
  mhTick(dt, st, t);
}
function buildScene() {
  if (mapEffects && world.id === mapEffects.entry.id)
    return mapEffects.draw({world,renderer,scene,playRoot,drone,combo});
  const VAPOR = world.theme === 'vapor';
  const mill = world.id === 'tcwarehouse' || world.id === 'tcreal';
  const IND = world.theme === 'industrial'; // More Warehouse: indoors, under a roof with skylights; lit mostly by its own lights
  const PNW = world.theme === 'pnw'; // Moose Knuckle Park: cool, leafy shade in an inland-BC mountain town
  const VICE_ = world.theme === 'vice',
    DUSK_ = world.theme === 'dusk',
    NYC_ = world.theme === 'nyc';
  const PARK_ = world.theme === 'park',
    LIFT = PARK_ ? 1.05 : 1; // Clappy Park: 5 % brighter (owner, 2026-11-27: "a little dark")
  const AFTER_HOURS = world.id === 'haunt' && world.look === 'lofi';
  const LOFI = world.look === 'lofi'; // Koolaid School Haunt: the 'pnw' place under a lo-fi dusk (owner, 2026-11-29)
  const MACH_ = world.theme === 'machine'; // Mainframe: inside a closed chassis, lit by its lid panels and its own lights (2026-12-13)
  const HOUSE = world.theme === 'house'; // House of Giants: a sunny afternoon outside, the light comes in through the windows
  const FAC = world.theme === 'facility'; // the Impossible Playground: indoors mostly, the sun through the atrium's oculus (2026-12-14)
  const EDGE = world.theme === 'coast'; // The Edge: an abandoned coastal resort, late afternoon over the sea (bob, 2026-12-15)
  const LAB = world.theme === 'lab'; // the Training Room: flat, even, shadowless light from the high windows; nothing else   // Slackvegan City: golden hour down the avenue
  if (VAPOR) vaporBackdrop();
  else if (VICE_) viceBackdrop();
  else if (DUSK_) duskBackdrop();
  else {
    // sky
    const [sc, sg] = cnv(EDGE ? 1024 : 16, 512);
    const gr = sg.createLinearGradient(0, 0, 0, 512);
    if (world.id === 'clappy') {
      gr.addColorStop(0, '#2679bf');
      gr.addColorStop(0.29, '#379fde');
      gr.addColorStop(0.43, '#78cff0');
      gr.addColorStop(0.50, '#ffe0c7');
      gr.addColorStop(0.56, '#f5baba');
      gr.addColorStop(1, '#74647b');
    } else if (EDGE) {
      gr.addColorStop(0, '#183951');
      gr.addColorStop(0.29, '#387e98');
      gr.addColorStop(0.41, '#92c5c6');
      gr.addColorStop(0.47, '#ffc18f');
      gr.addColorStop(0.50, '#ffe4b8');
      gr.addColorStop(0.56, '#e8b695');
      gr.addColorStop(1, '#3e5258');
    } else if (FAC) {
      gr.addColorStop(0, '#5a6e86');
      gr.addColorStop(0.45, '#9aa6b0');
      gr.addColorStop(0.6, '#c8bca6');
      gr.addColorStop(1, '#5c5852');
    } else if (MACH_) {
      gr.addColorStop(0, '#140c28');
      gr.addColorStop(1, '#22183a');
    } else if (LAB) {
      gr.addColorStop(0, '#dfe3e6');
      gr.addColorStop(1, '#c9cdd0');
    } else if (HOUSE) {
      gr.addColorStop(0, '#2e3566');
      gr.addColorStop(0.38, '#898ab4');
      gr.addColorStop(0.52, '#f19e73');
      gr.addColorStop(0.6, '#ffc27a');
      gr.addColorStop(1, '#4a4a3a');
    } else if (NYC_) {
      gr.addColorStop(0, '#4e6a9e');
      gr.addColorStop(0.4, '#9aaabc');
      gr.addColorStop(0.56, '#f0c890');
      gr.addColorStop(0.64, '#f49a58');
      gr.addColorStop(0.74, '#b8705a');
      gr.addColorStop(1, '#5a4a48');
    } else if (AFTER_HOURS) {
      gr.addColorStop(0, '#090a23');
      gr.addColorStop(0.36, '#202453');
      gr.addColorStop(0.47, '#494680');
      gr.addColorStop(0.53, '#966589');
      gr.addColorStop(0.6, '#53476c');
      gr.addColorStop(1, '#1b2334');
    } else if (LOFI) {
      // a locked-in winter night (owner, 2026-12-01; was a lo-fi dusk): deep blue above, a cold haze at the horizon
      gr.addColorStop(0, '#070b18');
      gr.addColorStop(0.38, '#141c33');
      gr.addColorStop(0.55, '#2a3550');
      gr.addColorStop(0.64, '#3b4762');
      gr.addColorStop(0.74, '#2a3244');
      gr.addColorStop(1, '#151922');
    } else if (PNW) {
      gr.addColorStop(0, '#4f86c6');
      gr.addColorStop(0.42, '#8fb6dc');
      gr.addColorStop(0.6, '#cfe0ec');
      gr.addColorStop(0.72, '#b4c2c4');
      gr.addColorStop(1, '#5a6452');
    } // clear winter blue (the owner's photos, 2026-11-19)
    else {
      gr.addColorStop(0, '#5f86b3');
      gr.addColorStop(0.45, '#a9b9c7');
      gr.addColorStop(0.62, '#e7c49a');
      gr.addColorStop(0.75, '#d99a6c');
      gr.addColorStop(1, '#6e5a4a');
    }
    sg.fillStyle = gr;
    sg.fillRect(0, 0, sc.width, 512);
    if (EDGE) edgeClouds(sg);
    const skyT = new THREE.CanvasTexture(sc);
    skyT.colorSpace = THREE.SRGBColorSpace;
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    sky.renderOrder = -4000;
    if (EDGE) {
      // Bake the halo into a camera-relative billboard aligned with the key light.
      const disc = document.createElement('canvas');
      disc.width = disc.height = 256;
      const ctx = disc.getContext('2d');
      const glow = ctx.createRadialGradient(128,128,0,128,128,128);
      glow.addColorStop(0, '#fffce4');
      glow.addColorStop(0.046, '#fff9d8');
      glow.addColorStop(0.055, 'rgba(255,219,150,.74)');
      glow.addColorStop(0.28, 'rgba(255,181,103,.34)');
      glow.addColorStop(1, 'rgba(255,175,101,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0,0,256,256);
      const tex = new THREE.CanvasTexture(disc);
      tex.colorSpace = THREE.SRGBColorSpace;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, fog: false }));
      halo.position.set(-62,24,70).normalize().multiplyScalar(285);
      halo.scale.set(168,168,1);
      sky.add(halo);
    }
    if (FAC || EDGE)
      // the Impossible Playground runs 190 m from the middle: the sky goes with the camera, so its far side is never cut off
      sky.onBeforeRender = (r, s, c) => {
        sky.position.copy(c.position);
        sky.updateMatrixWorld();
      };
    playRoot.add(sky); // drawn first: the backdrops' mountains paint over it
    // lights
    if (LAB) playRoot.add(new THREE.HemisphereLight(0xf2f5f7, 0x9a9da0, 2.7));
    else if (MACH_) playRoot.add(new THREE.HemisphereLight(0x9aa8e0, 0x4a2a5a, 2.7));
    else if (FAC) playRoot.add(new THREE.HemisphereLight(0xd6dde4, 0x6a625a, 2.3));
    else if (EDGE) playRoot.add(new THREE.HemisphereLight(0xc3e5ff, 0xb79792, 1.85));
    else if (HOUSE)
      playRoot.add(new THREE.HemisphereLight(0xb4c2dc, 0x94664a, 1.22)); // softer and warmer: the lamps and the sun do the rest
    else
      playRoot.add(
        new THREE.HemisphereLight(
          LOFI ? 0x8ea4d0 : NYC_ ? 0xffd8b4 : mill ? 0xfff3e6 : IND ? 0xdfe6f0 : world.id === 'moose' ? 0xc2dbef : PNW ? 0xb8cfe6 : PARK_ ? 0xb4c8e4 : 0xa9c0e0,
          LOFI ? 0x2a3040 : NYC_ ? 0x6a5244 : mill ? 0x806955 : IND ? 0x6a645a : world.id === 'moose' ? 0x978876 : PNW ? 0x74684e : PARK_ ? 0x7d6a52 : 0x5a4532,
          (LOFI ? 1.7 : NYC_ ? 1.7 : mill ? 1.78 : IND ? 1.9 : PNW ? 2.1 : PARK_ ? 1.2 : 0.9) * LIFT
        )
      ); /* Clappy: the shade lifted (owner, 2026-11-27) */ // Moose: brighter sky fill and ground bounce, so the shade under the cedars stays readable for trippies (owner, 2026-11-19)
    // Moose: a clear winter afternoon, low sun from the south-west (the owner's photos from the four corners, 2026-11-19)
    const sun = new THREE.DirectionalLight(
      LOFI ? 0xc4d6ff : NYC_ ? 0xffb066 : PNW ? 0xffe2bc : 0xffcf98,
      (LOFI ? 1.05 : NYC_ ? 3.1 : PNW ? 2.7 : 2.6) * LIFT
    );
    if (EDGE) {
      sun.color.setHex(0xffc18c);
      sun.intensity = 3.35;
      sun.position.set(-62, 24, 70);
    } else if (FAC) {
      sun.color.setHex(0xfff0d8);
      sun.intensity = 3.0;
      sun.position.set(-54, 270, 78); // high: a shaft of sun down through the oculus and the Well
    } else if (MACH_) {
      sun.color.setHex(0xc4d4f0);
      sun.intensity = 2.0;
      sun.position.set(-14, 60, 22); // the lid's light panels, nearly overhead
    } else if (HOUSE) {
      sun.position.set(...HOUSE_SUN); // a low golden afternoon from the south-west: long beams across the floors through the south windows
      sun.intensity = 3.65;
      sun.color.set(0xffaf67);
    } else if (LOFI) {
      if (AFTER_HOURS) {
        const fill = playRoot.children.find(o => o.isHemisphereLight);
        fill.color.setHex(0x9fafe1);
        fill.groundColor.setHex(0x5d527a);
        sun.color.setHex(0xa6c7ff);
      }
      sun.position.set(-34, 30, 39);
    } // the moon, low in the south-west over Mt Begbie
    else if (world.id === 'clappy') {
      const fill = playRoot.children.find(o => o.isHemisphereLight);
      fill.color.setHex(0xb1d8ff);
      fill.groundColor.setHex(0xb895b4);
      fill.intensity = 1.62;
      sun.position.set(-36, 32, 44);
      sun.color.setHex(0xffcc91);
      sun.intensity = 3.18;
    }
    else if (NYC_) sun.position.set(-62, 17, 9);
    else if (PNW) sun.position.set(-26, 17, 30);
    else sun.position.set(-30, 22, 18);
    /* Slackvegan: low in the west, straight down the avenue: long golden shadows */ sun.castShadow = !LAB;
    if (LAB) sun.intensity = 0.55; /* (a comment ending the line above once swallowed this: no sun position or shadows on any map) */
    sun.shadow.mapSize.set(2048, 2048);
    const sh = sun.shadow.camera;
    {
      const B = world.bounds || { x: [-32, 32], z: [-32, 32] },
        R = HOUSE // the house's corners stood outside a square this size seen from the low sun: sunlight leaked into the room corners
          ? Math.hypot(Math.max(...B.x.map(Math.abs)), Math.max(...B.z.map(Math.abs))) + 4
          : Math.max(32, ...B.x.map(Math.abs), ...B.z.map(Math.abs)) + 4;
      if (world.id === 'playground') {
        sh.left = -56;
        sh.right = 32;
      } else {
        sh.left = -R;
        sh.right = R;
        sh.top = R;
        sh.bottom = -R;
        if (R > 48) sun.shadow.mapSize.set(4096, 4096);
      }
      if (world.id === 'playground') {
        sh.top = 32;
        sh.bottom = -32;
      }
      sh.far = Math.max(120, R * 2.6);
    }
    sh.near = 1;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    playRoot.add(sun);
    playRoot.add(sun.target);
    // ground
    const E_ = world.edges,
      GS = Math.max(
        EDGE ? 900 : NYC_ || PARK_ || LOFI ? 480 : 240, // Haunt reaches x 117 with Hauntland (2026-11-30)
        E_ ? 2 * Math.ceil(Math.max(...E_.x.map(Math.abs), ...E_.z.map(Math.abs)) + 10) : 0 // a pilot's map with more room (phase 2)
      ),
      gnd = new THREE.Mesh(
        world.groundCuts ? groundWithCuts(GS, world.groundCuts) : new THREE.PlaneGeometry(GS, GS),
        EDGE
          ? MAT.egSea
          : FAC
            ? MAT.impYardFloor
            : LAB
              ? MAT.labFloor
              : MACH_
                ? MAT.mfFloor
                : HOUSE
                  ? MAT.hGrass
                  : PNW
                    ? MAT.grass
                    : MAT.asphalt
      );
    gnd.rotation.x = -Math.PI / 2;
    if (EDGE) edgeShoals(gnd, GS);
    gnd.receiveShadow = true;
    gnd.renderOrder = -10; /* Slackvegan: a bigger ground, the city's towers stand out past the usual one */
    TX.asphalt.repeat.set(1, 1);
    const guv = gnd.geometry.attributes.uv;
    if (!EDGE && !world.groundCuts) for (let i = 0; i < guv.count; i++) guv.setXY(i, (guv.getX(i) * GS) / 4, (guv.getY(i) * GS) / 4);
    playRoot.add(gnd);
  }
  if (mooseArt.active()) {
    mooseArt.start();
    mooseArt.ground();
  }
  if (winter.on()) winter.start();
  const wear = mill ? tcWearMap(world) : null;
  const strips = mill ? world.objs.flatMap(o => o.vis.filter(v => v.mat === 'tcLight').map(v => v.c)) : [];
  for (const z of world.zones) {
    if (winter.on()) continue;
    if (mooseArt.active() && ['duff', 'dryGrass', 'woodchip', 'path', 'leafLitter'].includes(z.mat)) continue;
    const concrete = mill && z.mat === 'tcFloor';
    const g = concrete
      ? new THREE.PlaneGeometry(z.h.x * 2, z.h.z * 2, Math.ceil(z.h.x * 2), Math.ceil(z.h.z * 2))
      : new THREE.PlaneGeometry(z.h.x * 2, z.h.z * 2);
    const uv = g.attributes.uv;
    const d = z.mat === 'court' ? 1 : 0.5;
    if (z.mat !== 'court') for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * z.h.x * 2 * d, uv.getY(i) * z.h.z * 2 * d);
    // layered ground: each zone gets its own depth offset so overlapping zones never flicker (z-fighting) at a distance
    // Ground zones are paint on the ground: drawn straight after it and before everything else, without a depth test, so
    // they can never flicker against it at any distance (pilot: the grid showed through the plaza). Objects are drawn
    // later and still hide them properly, because the ground itself wrote the depth.
    const zm = MAT[z.mat].clone();
    if (concrete) {
      // Bake strip light pools once into the existing floor draws, including on low light settings.
      const colors = new Float32Array(uv.count * 3), p = g.attributes.position;
      const wearUV = new Float32Array(uv.count * 2);
      const scale = world.id === 'tcreal' ? 0.66 : 1;
      for (let i = 0; i < uv.count; i++) {
        const a = z.c.x + p.getX(i), b = z.c.z - p.getY(i);
        uv.setXY(i, a / 8, -b / 8);
        let light = 0;
        for (const c of strips) {
          const d = ((a - c.x) ** 2 / 7 + (b - c.z) ** 2 / 17) / (scale * scale);
          if (d < 6) light += Math.exp(-d);
        }
        const x = a / scale, zLocal = b / scale;
        wearUV[2*i]=(x+32)/64;
        wearUV[2*i+1]=(zLocal+40)/64;
        const daylight = Math.exp(-((x+20-0.17*(zLocal+40))**2/5.7 + (zLocal+40)**2/49));
        const shade = 1 - 0.36*Math.exp(-((x+29)**2/18 + (zLocal+27)**2/135));
        const task = Math.exp(-((x-22)**2/60 + (zLocal+26)**2/170));
        colors[3*i]   = (0.57 + 0.85*light + 0.31*task)*shade + 0.85*daylight;
        colors[3*i+1] = (0.66 + 0.67*light + 0.15*task)*shade + 1.04*daylight;
        colors[3*i+2] = (0.73 + 0.49*light + 0.08*task)*shade + 1.32*daylight;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.setAttribute('uv1',new THREE.BufferAttribute(wearUV,2));
      zm.aoMap = wear;
      zm.vertexColors = true;
    }
    if (AFTER_HOURS && z.mat === 'woodchip') zm.color.setHex(0xffdeb6);
    if (AFTER_HOURS && z.mat === 'dryGrass') zm.color.setHex(0xadbbd1);
    if (world.id === 'moose') zm.color.multiplyScalar({ path: 1.4, duff: 1.12, woodchip: 1.13, dryGrass: 0.91 }[z.mat] ?? 1);
    zm.depthTest = false;
    zm.depthWrite = false;
    const m = new THREE.Mesh(g, zm);
    m.rotation.x = -Math.PI / 2;
    if (z.ry) m.rotation.z = z.ry;
    m.position.set(z.c.x, z.c.y, z.c.z);
    m.receiveShadow = true;
    m.renderOrder = -9 + (z.mat === 'rubberMat' ? 0 : 1) + world.zones.indexOf(z) * 0.01;
    playRoot.add(m);
  }
  buildObjects();
  if (VAPOR || VICE_ || DUSK_) return;
  // lamp lights
  if (mill) scene.fog = new THREE.Fog(0x939697, 24, 130);
  else if (IND) scene.fog = new THREE.Fog(0x24252b, 30, 140);
  if (LAB) scene.fog = new THREE.Fog(0xb9bdc0, 60, 220);
  if (MACH_) scene.fog = new THREE.Fog(0x22183a, 60, 300); // a deeper haze softens the far neon
  if (FAC) scene.fog = new THREE.Fog(0x6e7278, 70, 330);
  if (EDGE) {
    scene.fog = new THREE.Fog(0xf0c3a4, 68, 335);
    edgeBackdrop();
  }
  if (HOUSE) {
    scene.fog = new THREE.Fog(0xb88a7a, 140, 420);
    houseShafts();
  }
  if (PNW) {
    scene.fog = AFTER_HOURS ? new THREE.Fog(0x484975, 25, 145) : new THREE.Fog(LOFI ? 0x283042 : 0xc6d4de, LOFI ? 35 : 60, LOFI ? 175 : 220);
    if (mooseArt.active()) mooseArt.landscape();
    else if (winter.on()) winter.peaks();
    else pnwBackdrop(LOFI);
    if (AFTER_HOURS) hauntPalette();
    if (LOFI) hauntNight();
    if (winter.on()) winter.atmosphere();
  }
  if (NYC_) {
    scene.fog = new THREE.Fog(0xd8b08a, 55, 230);
    nycBackdrop();
  }
  if (PARK_) {
    scene.fog = new THREE.Fog(0xcad8f1, 34, 233);

    parkBackdrop();
    if(world.id==='clappy'){
      // Draw after the sky (-4000), before the skyline (0). The clouds
      // rotate through the tower radius, so keep them out of the depth buffer.
      PARK.clouds.renderOrder=0;
      PARK.clouds.children[0].material.depthWrite=false;
      scene.fog=new THREE.Fog(0xd8deeb,38,228);
      for(const l of playRoot.children){
       if(l.isHemisphereLight){l.color.setHex(0xc6dafa);l.groundColor.setHex(0xdfbba2);l.intensity=1.56}
       if(l.isDirectionalLight){l.color.setHex(0xffe8c4);l.intensity*=1.04}
      }
    }
  } // Clappy: a clear blue haze, so the city round the block reads
  // lamp lights are made with the objects (buildObjects)
  if (world.id !== 'playground') return; // the skyline and power lines are the playground's own surroundings
  // skyline beyond the fence (no collision)
  const sk = new THREE.MeshStandardMaterial({ color: 0x4d4a52, roughness: 1, map: TX.concrete });
  for (let i = 0; i < 26; i++) {
    const ang = rnd() * Math.PI * 2,
      R = 55 + rnd() * 35,
      w = 6 + rnd() * 14,
      h = 8 + rnd() * 30;
    const x = Math.cos(ang) * R,
      z = Math.sin(ang) * R;
    if (z < -20 && Math.abs(x) < 18) continue;
    if (x - w / 2 < -12 && x + w / 2 > -62 && Math.abs(z) < 28 + w / 2) continue; // keep the Trick Park (west) clear
    const m = new THREE.Mesh(boxGeo(new THREE.Vector3(w / 2, h / 2, w / 2), 0.08), sk);
    m.position.set(x, h / 2, z);
    playRoot.add(m);
  }
  // power lines
  const pl = new THREE.MeshStandardMaterial({ color: 0x3a2e24 });
  for (const x of [-30, 0, 30]) playRoot.add(pipeMesh({ x, y: 0, z: 30 }, { x, y: 9, z: 30 }, 0.12, pl));
  const wire = new THREE.LineBasicMaterial({ color: 0x111111 });
  for (const dy of [8.6, 8.2]) {
    const pts = [];
    for (let x = -30; x <= 30; x += 2)
      pts.push(new THREE.Vector3(x, dy - 0.6 * Math.cos((((x + 30) % 30) / 30) * Math.PI * 2 - Math.PI) * 0.5 - 0.3, 30));
    playRoot.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire));
  }
}
function addGraffiti(v) {
  const h = v.h;
  let w,
    hh,
    pos,
    rotY = 0,
    rotX = 0,
    opts = {};
  const e = 0.012;
  if (v.graffiti === 'south') {
    w = h.x * 2;
    hh = h.y * 2;
    pos = new THREE.Vector3(v.c.x, v.c.y, v.c.z + h.z + e);
  } else if (v.graffiti === 'north') {
    w = h.x * 2;
    hh = h.y * 2;
    pos = new THREE.Vector3(v.c.x, v.c.y, v.c.z - h.z - e);
    rotY = Math.PI;
  } else if (v.graffiti === 'east') {
    w = h.z * 2;
    hh = h.y * 2;
    pos = new THREE.Vector3(v.c.x + h.x + e, v.c.y, v.c.z);
    rotY = Math.PI / 2;
  } else if (v.graffiti === 'west') {
    w = h.z * 2;
    hh = h.y * 2;
    pos = new THREE.Vector3(v.c.x - h.x - e, v.c.y, v.c.z);
    rotY = -Math.PI / 2;
  } else if (v.graffiti === 'top') {
    w = h.x * 2;
    hh = h.z * 2;
    pos = new THREE.Vector3(v.c.x, v.c.y + h.y + e, v.c.z);
    rotX = -Math.PI / 2;
    opts = { top: true, big: 0.4 };
  }
  if (hh > 10) opts = { heaven: true, stencil: 'NO WHOOPS', ppm: 64 };
  if (w < 3) opts.big = (opts.big || 1) * 0.5;
  // the pilot's pieces: a big wall of all three on the building, one per graffiti-wall section, small ones on props
  const turn = () => graffitiRotation[artTurn++ % graffitiRotation.length];
  const AH = { ridgeripper: 0.55, toasty: 0.9 }; // the wide logos painted a little smaller, so they fit the wall like the rest
  const piece = (x, y, h, rot) => {
    const name = turn();
    return { name, x, y, h: h * (AH[name] || 1), rot };
  };
  if (v.art)
    opts.art = v.art; // a map can say exactly which pieces go where
  else if (hh > 10)
    opts.art = [
      { name: 'clappy', x: 0.17, y: 6.2, h: 6.4, rot: -0.04 },
      { name: 'heyhey', x: 0.5, y: 6.6, h: 4.6, rot: 0.02 },
      { name: 'rwdc', x: 0.83, y: 6.0, h: 5.2, rot: 0.05 }
    ];
  else if (v.graffiti === 'east' && w > 12)
    opts.art = [piece(0.2 + rnd() * 0.12, 1.75, 2.2, (rnd() - 0.5) * 0.12), piece(0.66 + rnd() * 0.12, 1.75, 2.2, (rnd() - 0.5) * 0.12)]; // long sections carry two
  else if (v.graffiti === 'east' && w > 4) opts.art = [piece(0.25 + rnd() * 0.5, 1.75, 2.2, (rnd() - 0.5) * 0.12)];
  else if (v.graffiti === 'south' && w > 2.5 && hh < 2) opts.art = [{ name: 'clappy', x: 0.5, y: hh * 0.5, h: hh * 0.86, rot: 0.06 }];
  else if (v.graffiti === 'south' && w < 2.5 && hh < 1.5) opts.art = [{ name: 'rwdc', x: 0.5, y: hh * 0.52, h: hh * 0.85 }];
  const t = graffitiTexture(w, hh, hh > 10 ? 1.4 : 1, opts);
  const mat = new THREE.MeshStandardMaterial({
    map: t,
    transparent: true,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    depthWrite: false
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), mat);
  m.position.copy(pos);
  const grp = new THREE.Group();
  grp.position.copy(pos);
  m.position.set(0, 0, 0);
  if (v.graffiti === 'top') {
    m.rotation.x = -Math.PI / 2;
    grp.rotation.set(v.euler[0], v.euler[1], v.euler[2], 'YXZ');
  } else m.rotation.y = rotY;
  grp.add(m);
  m.receiveShadow = true;
  (objRoot || playRoot).add(grp);
}

// ============================================================ drone model
let droneMesh,
  propGroups = [],
  propBells = [], // bells seen turning in flight (WHOOP_LOOK top 'whirl')
  propDiscs = [],
  droneLens = null; // droneLens: where the model's camera lens is (body frame): the FPV view sits there
// ---- The whoop, built from its parts so that what is in the Garage is what you see: frame size, duct style and colour,
// motor size and bell colour (from its name, e.g. 0702 = 7 mm x 2 mm stator), prop size / blade count / colour, the
// battery's size and cell count, the canopy that comes with the electronics, and the pilot's own colours (spec.look).
const WHOOP_LOOK = {
  // Air frames (from the pilot's reference photos): a thin coloured ring round each prop, standing on three slim legs that
  // run down to the motor mount; slightly see-through plastic. Meteor and 2S frames keep a full duct wall.
  frames: {
    air65: { c: 0x7fd0f2, lip: 0.0008, ring: true, clear: 0.9, braces: 4, mesh: 'air65' },
    // BirdyFPV's Killa 65, from his model file (assets/meshes/killa65.json): posts 17 mm out at the ring joins, motors on their hubs
    // 15 mm under the top face, the pack in the cradle on the X base (its floor 15 mm down)
    killa65: {
      c: 0xe8e8ea,
      lip: 0.0008,
      ring: true,
      clear: 0.9,
      braces: 4,
      mesh: 'killa65',
      meshMotor: 0.015,
      meshPost: 0.017,
      meshPack: 0.015
    },
    // Air65 Champion, to BETAFPV's page (82.6 x 82.6 x 13.2 mm, 33 mm ducts 3.8 mm tall, 25.5 mm holes) and the owner's photos of the
    // real frame (2026-12-07): each ring a thin band with a flat rim (36.6 mm outside); a small triangular motor mount on three thin
    // hoops that sweep down from the ring and in under the motor (the frame stands on them), one hoop pointing at the ring behind /
    // in front; four board bosses (front, rear, left, right), each on two short arms to its rings; a little triangular tab outside
    // the front and rear boss; a round bulge joining the front and rear ring on each side; the pack in a ladder cage under the middle
    air65champ: {
      c: 0x5a5d63,
      lip: 0.0007,
      ring: true,
      clear: 0.72,
      braces: 3,
      tall: 0.0132,
      ringD: 0.033,
      ringH: 0.0038,
      fcSq: 0.0255,
      thin: true,
      flange: 0.0018,
      tri: true,
      ladder: true
    },
    // Meteor Pro frames, after BETAFPV's pictures: a slim hoop level with each prop on five thin curved braces, no duct wall
    meteor65: { c: 0x1f4fd6, lip: 0.0009, clear: 0.86, hoop: 0.0052 },
    // Air75 (first one), to BETAFPV's page: 15.6 mm tall, 44.5 mm ducts 4.7 mm tall, 6 braces a motor, 26 mm holes
    // (owner, 2026-12-07: "the air frame should be similar": the Champion's outline, bosses and ladder cage, its own six braces)
    air75: { c: 0xe6e8ea, lip: 0.0009, ring: true, clear: 0.6, braces: 6, tall: 0.0156, ringH: 0.0047, flange: 0.0015, ladder: true },
    meteor75: { c: 0xd62828, lip: 0.001, clear: 0.86, hoop: 0.0058 },
    whoop75_2s: { c: 0x2b2f36, lip: 0.0016 },
    eight65: { c: 0x424851, carbon: true, openProp: true, strap: 0xe34ede, lip: 0 },
    eight75: { c: 0x424851, carbon: true, openProp: true, strap: 0xde52eb, lip: 0 },
    skrch: { c: 0x424851, carbon: true, openProp: true, strap: 0x38c4ff, lip: 0 },
    fooFighter: { c: 0x424851, carbon: true, openProp: true, strap: 0xff7644, lip: 0 },
    slippyToad: { c: 0x424851, carbon: true, openProp: true, strap: 0xaffb43, lip: 0 },
    byteMe: { c: 0x424851, carbon: true, openProp: true, strap: 0xfdb938, lip: 0 },
    fractal65: { c: 0x1c1d20, duct: 0x9aa1ab, ductA: 0.55, fractal: true, lip: 0.0012, carbon: true },
    fractal75: { c: 0x1c1d20, duct: 0x9aa1ab, ductA: 0.55, fractal: true, lip: 0.0014, carbon: true },
    fractal75pro: { c: 0x1c1d20, duct: 0x9aa1ab, ductA: 0.55, fractal: true, lip: 0.0015, carbon: true },
    whoop85_2s: { c: 0x2b2f36, lip: 0.0019 }
  },
  // Motor bells from the makers' pictures, for the Garage and the flight model alike (`bellTop`). In mm: R = bell radius, lift = how far
  // the top rises from the can to the shaft. Colours: can, face = the top's upper faces, cut = its cut edges (often a second
  // colour), base = the mounting foot, ring = the flat ring round a spider. top: 'spider' = three arms, each with a teardrop hole;
  // 'swirl' = three swept windows; 'arms' = n windows between arms `arm` wide at [hub, rim]; 'holes' = n round holes.
  motors: {
    m0702se_23k: { R: 4.5, lift: 0.75, top: 'spider', can: 0xc9ccd2, face: 0xdfe2e7, cut: 0x2f9fe0, ring: 0x55b9ee, base: 0x2c6da8 },
    m0702se_27k: { R: 4.5, lift: 0.75, top: 'spider', can: 0xc9ccd2, face: 0xdfe2e7, cut: 0x2f9fe0, ring: 0x55b9ee, base: 0x2c6da8 },
    m0702ii_30k: { R: 4.5, lift: 0.75, top: 'spider', can: 0x242428, face: 0x26262b, cut: 0xd62425, ring: 0xe03434, base: 0x25252a },
    m0702ii_36k: { R: 4.5, lift: 0.75, top: 'spider', can: 0xc9ccd2, face: 0xd9532a, cut: 0xc7431c, ring: 0xe0602f, base: 0xcf4a20 },
    // bob's own design: a drink going down the drain. whirl = `n` arms spiralling into the middle, against the motor's spin so it pulls
    // inward; straw = the collar round the shaft; shaft = its colour (steel without one); drips = what runs down the can, [place 0..1, width, length] twice round; its bell is seen turning
    slrrrp: {
      R: 4.5,
      lift: 0.75,
      top: 'whirl',
      n: 6,
      arm: [0.62, 0.95],
      twist: 1.35,
      can: 0x141318,
      face: 0x1d1a24,
      cut: 0x9a35ff,
      ring: 0x8f2bf2,
      straw: 0xb05cff,
      shaft: 0x17161c,
      base: 0x6a1fc0,
      drips: [
        [0.03, 0.42, 0.62],
        [0.085, 0.3, 0.34],
        [0.15, 0.36, 0.48],
        [0.235, 0.28, 0.3],
        [0.3, 0.4, 0.55],
        [0.35, 0.3, 0.36],
        [0.42, 0.34, 0.42],
        [0.5, 0.3, 0.3],
        [0.575, 0.36, 0.5],
        [0.655, 0.3, 0.7],
        [0.69, 0.42, 2.4],
        [0.745, 0.34, 0.95],
        [0.86, 0.3, 0.6],
        [0.915, 0.44, 1.75],
        [0.96, 0.3, 0.75]
      ]
    },
    evo_31k: { R: 4.8, lift: 0.6, top: 'swirl', can: 0x1f9fe0, face: 0x2aa9e8, cut: 0xf0a81c, base: 0xe3a01a },
    evo_33k: { R: 4.8, lift: 0.6, top: 'swirl', can: 0x47bc3d, face: 0x50c546, cut: 0xe71983, base: 0xc81867 },
    m0802_19k: { R: 5.25, lift: 0.75, top: 'spider', can: 0xc6c7cb, face: 0xe2e5ea, cut: 0x1fa3cf, ring: 0x2fb4de, base: 0x1d9ac6 },
    m0802_27k: { R: 5.35, lift: 0.8, top: 'arms', n: 5, arm: [0.7, 1.05], knee: 0.8, taper: 0.2, can: 0x1c9cc6, face: 0x27a9d2, cut: 0xb9dfea, base: 0x1b93bd },
    m0802_16k: { R: 5.35, lift: 0.25, top: 'holes', n: 6, can: 0x212227, face: 0xcf2a26, cut: 0xa81c1a, base: 0xc9241f },
    m1002_19k: { R: 6.75, lift: 1.5, top: 'arms', n: 5, arm: [1.5, 2.3], knee: 0.8, taper: 0.3, can: 0x12806f, face: 0x138b78, cut: 0xd6256f, base: 0xc42265 },
    m1102_13k: { R: 6.65, lift: 1, top: 'arms', n: 6, arm: [1.1, 1.6], knee: 0.8, can: 0x26272b, face: 0x8b9097, cut: 0x3a3d43, base: 0x2b2c31 },
    m1103_11k: { R: 6.75, lift: 1.2, top: 'arms', n: 10, arm: [0.6, 0.7], r0: 3.5, inner: 8, knee: 0.75, taper: 0.3, can: 0x1d1d20, face: 0x232326, cut: 0xd01f26, base: 0xb91c22 },
    m1003_15k: { R: 6.75, lift: 1.4, top: 'arms', n: 8, arm: [0.8, 1.15], knee: 0.84, taper: 0.16, can: 0xe0ac14, face: 0xe8b51c, cut: 0x5a2bb0, base: 0x50269c }
  },
  props: {
    // clear plastic, or smoky with a black hub (`smoke`), as Gemfan sells them
    gf1219s: 0xe4ebf0,
    hq31ul: 0xcfeaff,
    gf1207: 0x77716c,
    p35_3b: 0xe4ebf0,
    p40_2b: 0x77716c,
    p40_3b: 0x77716c,
    p51_3b: 0x77716c,
    p51_4b: 0x77716c,
    p31_3d: 0xf4f4f5,
    p40_3d: 0xf4f4f5,
    p45_2b: 0x77716c,
    p45_3b: 0x77716c
  },
  smoke: 0x77716c,
  // batteries from their published sizes (L x W x H mm, the 1S plug housing included; 2S packs are two cells stacked with an XT30 on
  // leads): c = the wrap, s = the label band, plug = 'bt2' | 'xt30'. Look only: the physics uses PARTS.batteries' mass.
  batteries: {
    b260: { d: [54.5, 10, 6], c: 0x1b1c1f, s: 0xff5a1f, plug: 'bt2' },
    b300: { d: [67.3, 11.8, 6.1], c: 0x1e2024, s: 0xd9e021, plug: 'bt2' },
    b380: { d: [62, 12, 7], c: 0x1e2024, s: 0x22c3e6, plug: 'bt2' },
    lava280: { d: [54, 10, 6], c: 0x2f9e44, s: 0xf2d21b, plug: 'bt2' },
    lava320: { d: [64, 10, 6], c: 0x2f9e44, s: 0xf2d21b, plug: 'bt2' },
    b450: { d: [62, 15.5, 6.7], c: 0xf1f3f5, s: 0x28bbea, plug: 'bt2' },
    b550: { d: [69.5, 16.2, 6.5], c: 0xf1f3f5, s: 0x28bbea, plug: 'bt2' },
    b2s300: { d: [45, 17, 12], c: 0x1e2024, s: 0xdc2626, plug: 'xt30' },
    b2s450: { d: [63, 15.5, 13.5], c: 0x1b1c1f, s: 0xff5a1f, plug: 'xt30' },
    b2s550: { d: [67, 15.5, 13.5], c: 0x0f766e, s: 0xe5e7eb, plug: 'xt30' }
  },
  canopies: {
    air: { c: 0xf1f3f5, h: 0.0125, w: 0.0125, bridge: true },
    std: { c: 0x22c55e, h: 0.0145, w: 0.014 },
    aio2s: { c: 0xfacc15, h: 0.016, w: 0.0155 }
  }
};
// a part mesh from src/meshes.js (int16 hundredths of a millimetre) as geometry in metres, built once
const meshGeo = {};
function meshGeometry(key) {
  if (meshGeo[key]) return meshGeo[key];
  const C = typeof PW_MESHES !== 'undefined' && PW_MESHES[key];
  if (!C) return null;
  const bin = s => {
    const b = atob(s),
      u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u.buffer;
  };
  const v16 = new Int16Array(bin(C.v)),
    pos = new Float32Array(v16.length);
  for (let i = 0; i < v16.length; i++) pos[i] = v16[i] * 1e-5;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin(C.i)), 1));
  g.computeVertexNormals();
  return (meshGeo[key] = g);
}
const lookHex = (v, d) => {
  const m = typeof v === 'string' && /^#[0-9a-f]{6}$/i.exec(v);
  return m ? parseInt(v.slice(1), 16) : d;
};
// Keep explicit canopy choices, including saved custom builds.
// Hand-drawn 8BiT profiles, in mm. Drive both the thumbnails and the flight mesh from the same shape.
function eightBitShape(frame){
 const T=THREE,tau=Math.PI*2,signs=[-1,1],id=frame.plate
 const x=frame.size/2/Math.hypot(1,frame.squish),z=x*frame.squish
 function hole(s,x,y,r){const p=new T.Path();p.absarc(x,y,r,0,tau,true);s.holes.push(p)}
function reflect(a,axis){return a.slice().reverse().map(([x,y])=>axis? [x,-y]:[-x,y])}
function whole(q){let a=q.concat(reflect(q,1).slice(1));return a.concat(reflect(a,0).slice(1,-1))}
function curve(q,outer=false){
 const p=outer?new T.Shape():new T.Path(),mid=([x,y],[u,v])=>[(x+u)/2,(y+v)/2]
 p.moveTo(...mid(q.at(-1),q[0]))
 q.forEach((v,i)=>p.quadraticCurveTo(...v,...mid(v,q[(i+1)%q.length])))
 p.closePath();return p
}
const sl=id===4,foo=id===3,sk=id===2,byte=id===5
 const pad=[[x-5,z+3],[x-3,z+5],[x+5,z+5.7],[x+5.8,z+4],[x+5,z-4.9],[x+2,z-5.4]]
 let q=sl?[[0,21],[9,26],[17,26],[21,26],[21,33],[25,38.5],[34,38.5],[38.5,34],[38.5,25],[33,21],[26,21],[26,17],[26,9],[21,0]]:
 foo?[[0,19.9],[9,20.4],[10,23.9],[12,26],[16,22],[21,23],[32,27.5],[36,27],[35,21],[30,5],[34,3],[35,0]]:
 sk?[[0,21],[3,20],[6,22],[9,18],[15,21],[26,26],[33,28.6],[38,28.2],[39,19],[36,17.5],[30,17.3],[24,12],[17.8,10],[21.6,5],[21.6,0]]:
 [[0,21.7],[4,22],[10,25],[11,24],[12,17],[15,16],[x-5,z-2],...pad,[x-2,z-6],[15,10],[15,6],[byte?17:22,3],[byte?22:24,1.8],[byte?22:24,0]]
 const s=curve(whole(q),true)
 function cut(a,u=1,v=1){s.holes.push(curve(a.map(([i,j])=>[u*i,v*j])))}
 for(let a of signs){
 hole(s,a*18.38,0,1);hole(s,0,a*18.38,1)
 if(!sl)cut(sk||foo?[[1.35,0],[1.35,5.4],[4,5],[5.1,1.1],[5.1,-1.1],[4,-5],[1.35,-5.4]]:[[1.4,0],[1.4,11],[4,10],[10,5],[10,-5],[4,-10],[1.4,-11]],a)
 if(sk||foo){
 cut(whole([[0,2.1],[7.2,2.1],[7.6,0]]).map(([i,j])=>[i,j+13.9]),1,a)
 if(sk)cut(whole([[0,.65],[2.4,.65],[2.4,0]]).map(([i,j])=>[i,j+8.8]),1,a)
 let h=sk?[[6.4,0],[6,4],[4,6.9],[10,6.5],[13,9.1],[17.8,8],[18,3],[15,2],[15,0]]:[[8.2,0],[7,4],[5.8,6],[6,9.8],[18,10.2],[20,4],[16,3],[15,0]]
 cut(h.concat(reflect(h,1).slice(1,-1)),a)
 }else if(byte)cut(whole([[0,6.4],[.8,6.4],[.8,0]]).map(([i,j])=>[i+12.4,j]),a)
 for(let b of signs){
 if(sl){
 hole(s,a*x,b*z,2.1)
 for(let i=0;i<4;i++)hole(s,a*x+4.5*Math.SQRT2*Math.cos(i*tau/4+.785398),b*z+4.5*Math.SQRT2*Math.sin(i*tau/4+.785398),1.03)
 for(let i=0;i<3;i++)hole(s,a*x+3.3*Math.cos(i*tau/3+.45),b*z+3.3*Math.sin(i*tau/3+.45),.74)
 cut([[4,19],[11,16],[16,11],[19,4],[24,12],[23.3,20],[20,23.3],[12,24]],a,b)
 }else{
 let p=[]
 for(let j=0;j<3;j++){
 const angle=.45+tau*j/3
 for(let [r,t] of [[2,-.91],[2,-.43],[4.65,-.2],[4.65,.2],[2,.43]])p.push([x*a+r*Math.cos(angle+t),z*b+r*Math.sin(angle+t)])
 }
 cut(p)
 if(sk){
 cut([[11,15],[15,12],[18,13],[23,20],[28,24.8],[20,22.5]],a,b)
 cut([[18.5,13.6],[22,13],[29,18],[28,21],[23,19]],a,b)
 }else if(foo){
 cut([[12,20],[13,22.8],[16,19]],a,b)
 cut([[10,12],[21,12],[23,4],[29,2],[27,13],[24,13],[22,19],[19,20],[15,17],[10,17]],a,b)
 cut([[23,21.6],[25,16],[28,16]],a,b)
 cut([[29,9],[30.2,14],[29,13]],a,b)
 }else{
 cut([[1.4,12],[3,11.3],[7,16],[9.3,22.6],[6,19],[2,16]],a,b)
 cut([[5.1,11],[9,11.8],[10.4,17.6],[7.5,15.6]],a,b)
 }
 }
 }}
 if(sl)s.holes.push(curve(whole([[0,15.7],[2,16.4],[13,7],[16.4,2],[15.7,0]])))
 return s
}

function fittedCanopy(sp) {
  return sp.canopy || (WHOOP_LOOK.frames[sp.frame]?.openProp ? 'strap' : null) || (sp.frame === 'killa65' ? 'beastbrain' : 'bridge');
}
// The top of a motor bell as surfaces in mm, y = 0 at the can's rim: { face, cut, ring }. The Garage gives each its own material; the
// flight model colours them into one mesh (`bellFlight`).
function bellTop(B) {
  const T = THREE,
    tau = Math.PI * 2,
    R = B.R,
    hub = 1.25,
    spider = B.top === 'spider',
    whirl = B.top === 'whirl',
    edge = 0.34,
    ringIn = R - 0.95,
    r1 = spider ? ringIn + 0.3 : R,
    knee = B.knee ? B.knee * R : 0;
  const lift = (x, y) => {
    if (whirl) {
      // over a soft lip near the rim, then down the drain
      const t = Math.min(1, Math.max(0, (R - edge - Math.hypot(x, y)) / (R - edge - 2.1)));
      return 0.42 * Math.sin(Math.min(1, t * 3.2) * Math.PI * 0.5) - 0.72 * t * t;
    }
    const r = Math.hypot(x, y),
      t = Math.min(1, Math.max(0, (r1 - r) / (r1 - hub)));
    if (!knee) return B.lift * t;
    // a shoulder: most of the climb is outside the knee, then nearly flat to the hub
    const k = (r1 - knee) / (r1 - hub);
    return B.lift * (t < k ? (0.68 * t) / k : 0.68 + (0.32 * (t - k)) / (1 - k));
  };
  const at = (a, x, y) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y];
  const soften = (q, n) => {
    for (let k = 0; k < n; k++)
      q = q.flatMap(([x, y], i) => {
        const [u, v] = q[(i + 1) % q.length];
        return [
          [x * 0.75 + u * 0.25, y * 0.75 + v * 0.25],
          [x * 0.25 + u * 0.75, y * 0.25 + v * 0.75]
        ];
      });
    return q;
  };
  const circle = (r, n) => Array.from({ length: n }, (_, i) => at((i / n) * tau, r, 0));
  const face = [],
    cut = [],
    ring = [];
  const wall = (out, q, depth, taper = 0, y0 = lift) => {
    const c = q.reduce((a, b) => [a[0] + b[0] / q.length, a[1] + b[1] / q.length], [0, 0]),
      top = ([x, y]) => [x, y0(x, y), -y],
      low = ([x, y]) => [x + (c[0] - x) * taper, y0(x, y) - depth, -(y + (c[1] - y) * taper)];
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length];
      out.push(...top(a), ...low(a), ...top(b), ...top(b), ...low(a), ...low(b));
    });
  };
  const sheet = (out, outline, holes, y0 = lift) => {
    const s = new T.Shape(outline.map(q => new T.Vector2(...q)));
    s.holes = holes.map(h => new T.Path(h.map(q => new T.Vector2(...q))));
    const g = new T.ShapeGeometry(s),
      a = g.attributes.position;
    for (const i of g.index.array) out.push(a.getX(i), y0(a.getX(i), a.getY(i)), -a.getY(i));
    g.dispose();
  };
  if (whirl) return bellWhirl(B, lift, edge);
  const holes = [];
  let outline = circle(R, 48);
  if (spider) {
    const e = ringIn + 0.3,
      w = 0.33 * R;
    outline = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * tau;
      for (const [x, y] of [
        [1.5, -1.0],
        [0.52 * R, -w * 0.88],
        [0.7 * R, -w],
        [e * 0.985, -w * 0.62],
        [e * 0.985, w * 0.62],
        [0.7 * R, w],
        [0.52 * R, w * 0.88],
        [1.5, 1.0]
      ])
        outline.push(at(a, x, y));
      const t = 0.4;
      holes.push(
        soften(
          [
            [0.36 * R, 0.0],
            [0.52 * R, -w * 0.88 + t],
            [0.7 * R, -w + t],
            [e - t, -w * 0.45],
            [e - t, w * 0.45],
            [0.7 * R, w - t],
            [0.52 * R, w * 0.88 - t]
          ],
          2
        ).map(q => at(a, ...q))
      );
    }
    outline = soften(outline, 2);
    const flat = () => 0,
      inner = circle(ringIn, 48);
    sheet(ring, circle(R - 0.12, 48), [inner], flat);
    wall(ring, inner, 0.7, 0, flat);
  } else if (B.top === 'swirl') {
    const p = new T.Path();
    p.moveTo(2.04, -0.12);
    p.bezierCurveTo(2.13, -1.13, 1.02, -2.9, 1.82, -3.72);
    p.bezierCurveTo(2.58, -3.77, 4.65, -1.53, 4.34, 0.55);
    p.bezierCurveTo(4.2, 1.56, 3.41, 2.99, 2.72, 2.8);
    p.bezierCurveTo(1.72, 2.45, 1.81, 1.15, 2.04, -0.12);
    const q = p.getPoints(7).slice(0, -1);
    for (let k = 0; k < 3; k++) holes.push(q.map(v => at((k / 3) * tau, v.x, v.y)));
  } else if (B.top === 'holes') {
    for (let k = 0; k < B.n; k++) {
      const [x, y] = at((k / B.n) * tau, R * 0.62, 0);
      holes.push(circle(R * 0.2, 14).map(([u, v]) => [x + u, y + v]));
    }
  } else {
    const r0 = B.r0 || 2.35,
      re = R - 0.42,
      [w0, w1] = B.arm,
      half = r => Math.PI / B.n - Math.asin((w0 + ((r - r0) / (re - r0)) * (w1 - w0)) / 2 / r);
    for (let k = 0; k < B.n; k++) {
      const q = [],
        put = (r, f) => q.push(at((k / B.n) * tau + f * half(r), r, 0));
      for (const r of [r0, (r0 + knee) / 2, knee, re]) put(r, -1);
      for (const f of [-0.5, 0, 0.5]) put(re, f);
      for (const r of [re, knee, (r0 + knee) / 2, r0]) put(r, 1);
      holes.push(soften(q, 1));
    }
    for (let k = 0; k < (B.inner || 0); k++) {
      const [x, y] = at(((k + 0.5) / B.inner) * tau, 2.45, 0),
        r = k % 2 ? 0.34 : 0.68;
      holes.push(circle(r, 10).map(([u, v]) => [x + u, y + v]));
    }
  }
  sheet(face, outline, holes);
  for (const h of holes) wall(cut, h, 0.75, B.taper || 0.1);
  if (spider) wall(cut, outline, 0.7);
  const geo = v => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  };
  return { face: geo(face), cut: geo(cut), ring: ring.length ? geo(ring) : null };
}
// The whirlpool: a flat lip, `n` arms spiralling down to the middle with a coloured line along both edges, and the floor round the straw.
function bellWhirl(B, lift, edge) {
  const T = THREE,
    tau = Math.PI * 2,
    hand = B.hand || 1,
    r0 = 2.1,
    r1 = B.R - 0.62,
    [w0, w1] = B.arm,
    lean = Math.hypot(1, B.twist);
  // a sheet of points, `rows` x `cols`, shaded smoothly; put(i, j) gives [radius, angle, drop]
  const sheet = () => ({ v: [], i: [] }),
    face = sheet(),
    cut = sheet(),
    ring = sheet();
  const grid = (out, rows, cols, put) => {
    const at = out.v.length / 3;
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const [r, a, drop = 0] = put(i / rows, j / cols),
          x = Math.cos(a) * r,
          y = Math.sin(a) * r;
        out.v.push(x, lift(x, y) - drop, -y);
        if (i && j) {
          const q = at + i * (cols + 1) + j,
            p = q - cols - 1;
          out.i.push(p - 1, p, q, p - 1, q, q - 1);
        }
      }
  };
  grid(ring, 1, 72, (u, v) => [B.R - edge * u, v * tau]);
  grid(face, 3, 72, (u, v) => [B.R - edge + (r1 - 0.05 - B.R + edge) * u, v * tau]);
  grid(face, 2, 36, (u, v) => [r0 + 0.05 - 0.95 * u, v * tau]);
  // half an arm in radians; it widens at both ends so the windows end round
  const half = r => {
    const h = ((w0 + ((r - r0) / (r1 - r0)) * (w1 - w0)) * lean) / 2 / r,
      t = Math.min(1, Math.max(0, Math.min((r - r0) / 0.42, (r1 - r) / 0.36)));
    return h + (Math.PI / B.n - h) * (1 - Math.sqrt(1 - (1 - t) ** 2));
  };
  const steps = 18,
    // closer together at the round ends
    rad = u => r0 + ((r1 - r0) * (1 - Math.cos(u * Math.PI))) / 2;
  for (let k = 0; k < B.n; k++) {
    const mid = r => ((k + 0.5) / B.n) * tau + hand * B.twist * Math.log(r1 / r),
      line = r => Math.min(0.4, (0.13 * lean) / r / half(r));
    grid(face, steps, 2, (u, v) => {
      const r = rad(u);
      return [r, mid(r) + (2 * v - 1) * half(r) * (1 - line(r))];
    });
    for (const side of [-1, 1]) {
      grid(cut, steps, 1, (u, v) => {
        const r = rad(u);
        return [r, mid(r) + side * half(r) * (1 - v * line(r))];
      });
      grid(cut, steps, 1, (u, v) => {
        const r = rad(u);
        return [r, mid(r) + side * half(r), v * 0.7];
      });
    }
  }
  const geo = q => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(q.v, 3));
    g.setIndex(q.i);
    g.computeVertexNormals();
    return g;
  };
  return { face: geo(face), cut: geo(cut), ring: geo(ring) };
}
// The same bell as one light mesh for flight (metres; y = 0 at the foot, `H` = the top of the hub): foot, coils, can, top and shaft collar.
function bellFlight(B, H) {
  const T = THREE,
    pos = [],
    nor = [],
    col = [],
    c = new T.Color();
  const put = (g, color, x = 0, y = 0, z = 0, ry = 0) => {
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const s = g.index ? g.toNonIndexed() : g;
    c.setHex(color);
    pos.push(...s.attributes.position.array);
    nor.push(...s.attributes.normal.array);
    for (let i = 0; i < s.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    g.dispose();
  };
  const R = B.R,
    top = H - B.lift - 0.3,
    low = top * 0.42;
  put(new T.CylinderGeometry(R * 0.66, R * 0.72, 0.9, 12), B.base, 0, 0.45);
  put(new T.CylinderGeometry(R * 0.5, R * 0.5, top - 1.2, 10), 0x1b1c20, 0, (top + 0.6) / 2);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2,
      r = R * 0.62;
    put(new T.BoxGeometry(R * 0.46, top - 2, 1.25), 0xb8733a, Math.cos(a) * r, (top + 0.8) / 2, -Math.sin(a) * r, a);
  }
  put(new T.CylinderGeometry(R, R, top - low, 28, 1, true), B.can, 0, (top + low) / 2);
  const t = bellTop(B);
  put(t.face, B.face, 0, top);
  put(t.cut, B.cut, 0, top);
  if (t.ring) put(t.ring, B.ring, 0, top);
  if (B.straw) put(new T.CylinderGeometry(1.15, 1.25, B.lift + 0.75, 16), B.straw, 0, H - (B.lift + 0.75) / 2 + 0.1);
  else put(new T.CylinderGeometry(0.9, 1.3, 0.5, 12), t.ring ? 0xc8ccd2 : B.face, 0, H - 0.15);
  for (const [a, w, h] of B.drips || [])
    for (const turn of [0, 0.5]) {
      const from = (a / 2 + turn) * Math.PI * 2,
        l = Math.min(h, top - low - 0.2);
      put(new T.CylinderGeometry(R + 0.04, R + 0.04, l, 3, 1, true, from - w / 2 / R, w / R), B.cut, 0, top - l / 2);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g.scale(0.001, 0.001, 0.001);
}
function workshopDuct(r,low,high,lip){const R=r+lip;return [[r+.06,low],[r+.31,low],[r+.43,low+.13],[r+.38,low+.32],[r+lip*.65,high-.49],[R-.03,high-.29],[R,high-.13],[R-.1,high],[r+.13,high],[r,high-.12],[r,low+.1],[r+.06,low]]}
function makeWhoopMesh(p, sp, tn, preview = null) {
  const g = new THREE.Group(),
    pgs = [],
    discs = [],
    L = sp.look || {},
    FL = WHOOP_LOOK.frames[sp.frame] || { c: 0x18181c, lip: 0.0012 },
    CL = WHOOP_LOOK.canopies.air;
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.08, ...o });
  // `look.clear` (the Garage's "See-through frame"): the frame as clear tinted plastic, whatever it is made of
  const frameC = lookHex(L.frame, FL.c),
    clearA = L.clear ? 0.36 : FL.clear,
    frameMat = std(
      frameC,
      clearA
        ? { transparent: true, opacity: clearA, roughness: L.clear ? 0.12 : 0.3, depthWrite: !L.clear }
        : FL.carbon
          ? { roughness: 0.32, metalness: 0.35 }
          : {}
    ); // Fractal frames: a glossy carbon plate, separate nylon ducts
  const ductMat = std(FL.duct != null && !L.frame ? FL.duct : frameC, {
    side: THREE.DoubleSide,
    transparent: !!(clearA || FL.ductA),
    opacity: clearA || (L.frame ? 1 : FL.ductA) || 1,
    roughness: L.clear ? 0.12 : 0.3,
    depthWrite: !L.clear
  });
  if (FL.fractal) {
    ductMat.opacity = L.clear ? .4 : .75;
    ductMat.roughness = .48;
    ductMat.metalness = .02;
  }
  const flangeMat = ductMat;
  const propC = lookHex(L.props, WHOOP_LOOK.props[sp.prop] ?? 0xe0f040),
    smoky = !L.props && propC === WHOOP_LOOK.smoke,
    propMat = std(propC, { transparent: true, opacity: L.props ? 0.9 : smoky ? 0.62 : 0.55, roughness: 0.25 }), // stock props are see-through plastic
    hubMat = smoky ? std(0x18181b, { roughness: 0.4 }) : propMat;
  const mName = (S.PARTS.motors[sp.motor] || {}).name || '0702',
    md = /(\d\d)(\d\d)/.exec(mName),
    statD = md ? +md[1] / 1000 : 0.007,
    statH = md ? +md[2] / 1000 : 0.002;
  const bellR = statD / 2 + 0.0013,
    bellH = statH + 0.0034,
    bellMat = std(0xffffff, { metalness: 0.5, roughness: 0.3, vertexColors: true, side: THREE.DoubleSide }),
    BELL = WHOOP_LOOK.motors[sp.motor] || WHOOP_LOOK.motors.m0702ii_30k,
    bellGeo = bellFlight(BELL, (0.001 + bellH * 1.18) * 1000),
    // a whirlpool pulls inward whichever way its motor turns
    bellGeo2 = BELL.top === 'whirl' ? bellFlight({ ...BELL, hand: -1 }, (0.001 + bellH * 1.18) * 1000) : bellGeo,
    bells = [],
    steel = std(0xc8ccd2, { metalness: 0.9, roughness: 0.25 }),
    shaftMat = BELL.shaft == null ? steel : std(BELL.shaft, { metalness: 0.55, roughness: 0.3 });
  const pr = S.PARTS.props[sp.prop] || { blades: 3 },
    R = p.D / 2,
    ductH = 0.011 + (p.rDuct - 0.018) * 0.25,
    wall = FL.lip;
  // Air frames, to the published figures: duct about 34.9 mm across on a 65, the ring itself 3.8 mm tall, 13-14.5 mm overall
  // (the motor hangs below the ring on its braces and is what the quad lands on), board holes 26 mm square mounted
  // corner-forward, battery slot 11.6 x 6.0 mm underneath.
  // The Air65 itself is the pilot's frame model (assets/meshes/air65.json, from their STL, real size): its top face (ring tops and
  // post tops, where the board sits) is at FT; motors stand on its hubs 12.4 mm below that; posts 17.8 mm out; the pack lies on
  // the floor of its cage 13.3 mm down.
  const FM = FL.mesh ? meshGeometry(FL.mesh) : null,
    FT = 0.004;
  // The other Air frames (Champion, Air75) are drawn in the same shape as that model, to their published sizes: the ring's top is level
  // with the posts the board sits on, the motor mount hangs `tall` below it on braces that sweep down and in.
  const ring = !!FL.ring,
    ringH = FL.ringH || 0.0038,
    ringR = ring ? (FL.ringD ? FL.ringD / 2 : Math.min(p.rDuct, R + 0.0019)) : p.rDuct,
    ringY = 0.0044 - ringH / 2,
    hubT = FL.thin ? 0.0009 : 0.0014,
    yM = FM ? FT - (FL.meshMotor || 0.0124) : ring ? ringY + ringH / 2 + 0.0006 - (FL.tall || 0.0145) + hubT + 0.0008 : 0,
    post = FM ? FL.meshPost || 0.0178 : ((FL.fcSq || 0.026) * Math.SQRT2) / 2;
  // one blade: a swept, tapered outline, thin, twisted to its pitch
  const blade = (() => {
    const sh = new THREE.Shape(),
      r0 = 0.0022,
      c0 = R * 0.34,
      c1 = R * 0.16;
    sh.moveTo(r0, -c0 * 0.35);
    sh.quadraticCurveTo(R * 0.55, -c0 * 0.75, R * 0.98, -c1 * 0.2);
    sh.quadraticCurveTo(R * 1.0, c1 * 0.5, R * 0.9, c1 * 0.75);
    sh.quadraticCurveTo(R * 0.5, c0 * 0.55, r0, c0 * 0.3);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.0006, bevelEnabled: false, curveSegments: 6 });
    geo.rotateX(-Math.PI / 2);
    return geo;
  })();
  for (const m of p.motors) {
    const at = (o, y) => {
      o.position.set(m.pos.x, y, m.pos.z);
      g.add(o);
      return o;
    };
    if (preview) preview.begin(g);
    if (FM || FL.openProp) {
      /* rings, braces and hub are in the frame model */
    } else if (ring) {
      // Air style: a slim ring round the prop; braces sweep down from it and curve in to the motor mount below
      at(new THREE.Mesh(new THREE.CylinderGeometry(ringR, ringR * 0.99, ringH, 40, 1, true), ductMat), ringY);
      for (const dy of [ringH / 2, -ringH / 2]) {
        const lip = at(
          new THREE.Mesh(new THREE.TorusGeometry(dy > 0 ? ringR : ringR * 0.99, wall * (dy > 0 ? 1 : 0.7), 8, 40), frameMat),
          ringY + dy
        );
        lip.rotation.x = Math.PI / 2;
      }
      if (FL.flange) {
        const fl = at(new THREE.Mesh(new THREE.RingGeometry(ringR, ringR + FL.flange, 40), flangeMat), ringY + ringH / 2);
        fl.rotation.x = -Math.PI / 2;
      } // the flat rim round the top of the band
      const nb = FL.braces || 4,
        a0 = FL.tri ? (m.pos.z > 0 ? Math.PI : 0) : Math.atan2(m.pos.x, m.pos.z) + (nb % 2 ? Math.PI : Math.PI / nb),
        hubR = FL.tri ? bellR * 0.95 : bellR + (FL.thin ? 0.0006 : 0.0012),
        yB = yM - 0.0008 - hubT / 2;
      for (let k = 0; k < nb; k++) {
        const a = a0 + (k / nb) * Math.PI * 2,
          sx = Math.sin(a),
          cz = Math.cos(a),
          P0 = [ringR * 0.99, ringY - ringH / 2],
          P1 = [ringR * 1.0, yB],
          P2 = [hubR, yB];
        let prev = null;
        for (let i = 0; i <= 6; i++) {
          const t = i / 6,
            r = (1 - t) * (1 - t) * P0[0] + 2 * t * (1 - t) * P1[0] + t * t * P2[0],
            y = (1 - t) * (1 - t) * P0[1] + 2 * t * (1 - t) * P1[1] + t * t * P2[1],
            pt = { x: m.pos.x + sx * r, y, z: m.pos.z + cz * r };
          if (prev) g.add(pipeMesh(prev, pt, FL.thin ? 0.00055 : 0.0007, frameMat));
          prev = pt;
        }
      }
    } else if (FL.fractal) {
      // Fractal (the owner's photos of his Fractal 65, 2026-12-07): the motor stands on the carbon plate; round each prop a separate
      // shallow clear ring with a flat rim on top, standing on three arched legs that sweep down and in to the plate beside the motor
      const pY = 0.0018 + bellH * 1.22,
        rr = ({fractal65:15.5,fractal75:20,fractal75pro:22.5}[sp.frame] + 1.15) / 1000,
        section = workshopDuct(rr*1000,-1.35,1.24,.67);
      at(new THREE.Mesh(new THREE.LatheGeometry(section.map(([x,y]) => new THREE.Vector2(x/1000,y/1000)),40),ductMat),pY);
      const a0 = Math.atan2(m.pos.x, m.pos.z),
        y0 = pY - .00135,
        y1 = -0.0006,
        r1 = bellR + 0.0026;
      for (let k = 0; k < 3; k++) {
        const a = a0 + (k / 3) * Math.PI * 2,
          sx = Math.sin(a),
          cz = Math.cos(a),
          P = t => {
            // down from the ring first, then in under it: an arch seen from the side
            const r = rr + (r1 - rr) * t * t,
              y = y0 + (y1 - y0) * (1 - (1 - t) * (1 - t));
            return { x: m.pos.x + sx * r, y, z: m.pos.z + cz * r };
          };
        for (let q = 0; q < 6; q++) g.add(pipeMesh(P(q / 6), P((q + 1) / 6), 0.00065, ductMat));
      }
    } else if (FL.hoop) {
      // Meteor Pro: the hoop level with the prop, five thin braces that drop from it and curve in under the motor
      const pY = 0.0018 + bellH * 1.22,
        rr = p.rDuct,
        y1 = pY + 0.0015,
        y0 = y1 - FL.hoop,
        a0 = Math.atan2(m.pos.x, m.pos.z);
      at(new THREE.Mesh(new THREE.CylinderGeometry(rr, rr * 0.985, FL.hoop, 40, 1, true), ductMat), (y0 + y1) / 2);
      for (const [y, r, w] of [
        [y1, rr, wall],
        [y0, rr * 0.985, wall * 0.6]
      ])
        at(new THREE.Mesh(new THREE.TorusGeometry(r, w, 7, 40), frameMat), y).rotation.x = Math.PI / 2;
      for (let k = 0; k < 5; k++) {
        const at5 = t => {
          const a = a0 + (k / 5) * Math.PI * 2 + 0.3 * t,
            r = rr * 0.985 + (bellR - rr * 0.985) * t,
            y = y0 + 0.0006 + (-0.0012 - y0) * (1 - (1 - t) * (1 - t));
          return { x: m.pos.x + Math.sin(a) * r, y, z: m.pos.z + Math.cos(a) * r };
        };
        for (let q = 0; q < 6; q++) g.add(pipeMesh(at5(q / 6), at5((q + 1) / 6), 0.0007, frameMat));
      }
      // two short bars to the next hoop round
      const next = { x: m.pos.z * (m.pos.x * m.pos.z > 0 ? 1 : -1), z: m.pos.x * (m.pos.x * m.pos.z > 0 ? -1 : 1) },
        gap = Math.hypot(next.x - m.pos.x, next.z - m.pos.z),
        ux = (next.x - m.pos.x) / gap,
        uz = (next.z - m.pos.z) / gap,
        y = (y0 + y1) / 2;
      for (const o of [-0.003, 0.003]) {
        const k = Math.sqrt(rr * rr - o * o);
        g.add(
          pipeMesh(
            { x: m.pos.x + ux * k - uz * o, y, z: m.pos.z + uz * k + ux * o },
            { x: m.pos.x + ux * (gap - k) - uz * o, y, z: m.pos.z + uz * (gap - k) + ux * o },
            0.0008,
            frameMat
          )
        );
      }
    } else {
      at(new THREE.Mesh(new THREE.CylinderGeometry(p.rDuct, p.rDuct * 0.955, ductH, 28, 1, true), ductMat), 0.0025); // duct wall
      const lip = at(new THREE.Mesh(new THREE.TorusGeometry(p.rDuct, wall, 8, 28), frameMat), 0.0025 + ductH / 2);
      lip.rotation.x = Math.PI / 2; // rolled top lip
      const foot = at(new THREE.Mesh(new THREE.TorusGeometry(p.rDuct * 0.955, wall * 0.7, 6, 28), frameMat), 0.0025 - ductH / 2);
      foot.rotation.x = Math.PI / 2;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + Math.atan2(m.pos.x, m.pos.z),
          st = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.0022, p.rDuct * 0.96), frameMat);
        st.position.set(m.pos.x + Math.sin(a) * p.rDuct * 0.48, -0.0015, m.pos.z + Math.cos(a) * p.rDuct * 0.48);
        st.rotation.y = a;
        g.add(st);
      } // struts to the motor mount
    }
    if (!FM && FL.tri) {
      // a small triangle, a corner under each hoop, three screws
      const hr = bellR + 0.0014,
        a0 = m.pos.z > 0 ? Math.PI : 0,
        tri = at(new THREE.Mesh(new THREE.CylinderGeometry(hr, hr, hubT, 3), frameMat), yM - 0.0008 - hubT / 2);
      tri.rotation.y = a0;
      for (let k = 0; k < 3; k++) {
        const a = a0 + (k / 3) * Math.PI * 2,
          sc = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.0004, 8), steel);
        sc.position.set(m.pos.x + Math.sin(a) * hr * 0.55, yM - 0.0008 - hubT - 0.0001, m.pos.z + Math.cos(a) * hr * 0.55);
        g.add(sc);
      }
    } else if (!FM && !FL.openProp) {
      const hr = bellR + (FL.thin ? 0.0006 : 0.0012);
      at(new THREE.Mesh(new THREE.CylinderGeometry(hr, hr, hubT, 16), frameMat), yM - 0.0008 - hubT / 2); // motor mount
    }
    if (preview) preview.end(g, 'frame');
    if (preview) preview.begin(g);
    const bell = new THREE.Mesh(m.spin > 0 ? bellGeo2 : bellGeo, bellMat);
    at(bell, yM + 0.0002);
    if (BELL.top === 'whirl') bells.push(bell);
    if (FM) {
      const s0 = yM + 0.0012 + bellH * 1.08,
        s1 = FT - 0.001;
      at(new THREE.Mesh(new THREE.CylinderGeometry(0.0005, 0.0005, s1 - s0, 6), shaftMat), (s0 + s1) / 2);
    } // shaft up to the prop
    else if (ring) {
      const s0 = yM + 0.0012 + bellH * 1.08,
        s1 = ringY + 0.0006;
      if (s1 > s0 + 0.0002) at(new THREE.Mesh(new THREE.CylinderGeometry(0.0005, 0.0005, s1 - s0, 6), shaftMat), (s0 + s1) / 2);
    } // the 1 mm shaft, from the bell to the prop's hub
    else at(new THREE.Mesh(new THREE.CylinderGeometry(0.0005, 0.0005, 0.004, 6), shaftMat), yM + 0.0012 + bellH * 1.3); // shaft
    if (preview) preview.end(g, 'motor');
    const pg = new THREE.Group();
    pg.position.set(m.pos.x, FM ? FT - 0.0022 : ring ? ringY - 0.0006 : 0.0018 + bellH * 1.22, m.pos.z);
    pg.add(new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.0023, 0.0022, 10), hubMat)); // hub
    for (let b = 0; b < pr.blades; b++) {
      const bl = new THREE.Mesh(blade, propMat),
        h = new THREE.Group();
      h.rotation.y = (b / pr.blades) * Math.PI * 2;
      bl.rotation.x = (pr.rev > 0.8 ? 0.2 : 0.38) * m.spin;
      if (m.spin < 0) bl.scale.z = -1;
      h.add(bl);
      pg.add(h);
    }
    g.add(pg);
    pgs.push(pg);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(R, 24),
      new THREE.MeshBasicMaterial({ color: smoky ? 0xeef1f4 : propC, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.copy(pg.position);
    g.add(disc);
    discs.push(disc);
    if (preview) preview.begin(g);
    if (FL.fractal) {
      // the plate's round pad under the motor, four screws (the rails between the pads are drawn with the plate)
      const pad = at(new THREE.Mesh(new THREE.CylinderGeometry(bellR + 0.0022, bellR + 0.0022, 0.0015, 18), frameMat), -0.0015);
      void pad;
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + (k * Math.PI) / 2,
          sc = at(new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.0004, 8), steel), -0.0024);
        sc.position.x += Math.sin(a) * (bellR + 0.0004);
        sc.position.z += Math.cos(a) * (bellR + 0.0004);
      }
    } else if (!ring && !FL.openProp) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(FL.hoop ? 0.002 : 0.0042, FL.hoop ? 0.0016 : 0.0026, Math.hypot(m.pos.x, m.pos.z) * 2 - p.rDuct * 1.7), frameMat);
      arm.position.set(m.pos.x / 2, -0.0012, m.pos.z / 2);
      arm.rotation.y = Math.atan2(m.pos.x, m.pos.z);
      g.add(arm);
    }
    if (preview) preview.end(g, 'frame');
  }
  // centre: frame plate, flight controller with its plug and components, canopy with the camera, antenna
  const add = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  const pcb = std(0x101114, { roughness: 0.55 });
  // the flight controller at height y (mm), with a digital camera's transmitter on spacers above it
  let boardY = 0;
  const vtxGap = kitLift(sp) ? (FL.fractal ? 8.2 : 4) : 0; // Fractal's camera sits in front, under the transmitter's corner
  const boards = y => {
    boardY = y;
    const k = post / 0.01838 / 1000,
      cam = fittedCamera(sp);
    for (const [m, up] of [[kitBoard(sp.electronics), 0], ...(vtxGap ? [[kitVtx(cam, vtxGap), vtxGap]] : [])]) {
      m.scale.set(k, 0.001, k);
      add(m, 0, (y + up) / 1000, 0);
    }
  };
  if (preview) preview.begin(g);
  if (FM)
    add(
      new THREE.Mesh(
        FM,
        std(frameC, {
          roughness: L.clear ? 0.12 : 0.32,
          side: THREE.DoubleSide,
          ...(L.clear ? { transparent: true, opacity: 0.4, depthWrite: false } : {})
        })
      ),
      0,
      FT,
      0
    );
  if (preview) preview.end(g, 'frame');
  if (FL.openProp) {
    const frame = S.PARTS.frames[sp.frame];
    if (preview) preview.begin(g);
    const geo = new THREE.ExtrudeGeometry(eightBitShape(frame), {
      bevelEnabled: false, depth: frame.thickness, curveSegments: preview ? 6 : 3
    });
    geo.rotateX(-Math.PI/2).scale(.001,.001,.001);
    if (preview && !L.clear) {
      // Small, mipmapped twill in the Garage. Flight uses the plain carbon material.
      const tile=document.createElement('canvas');
      tile.width=tile.height=64;
      const ctx=tile.getContext('2d');
      for (let i=0;i<64;i++) for (let j=0;j<64;j++) {
        const u=(i+j)%16,v=(i-j+64)%16,warp=(u<8)===(v<8);
        const n=Math.round((warp?206:164)+36*Math.sin(((warp?u:v)%8)*.42));
        ctx.fillStyle='rgb('+[n,n,n]+')';
        ctx.fillRect(i,j,1,1);
      }
      const weave=new THREE.CanvasTexture(tile);
      weave.colorSpace=THREE.SRGBColorSpace;
      weave.wrapS=weave.wrapT=THREE.RepeatWrapping;
      weave.repeat.set(.105,.105);
      weave.anisotropy=4;
      frameMat.map=weave;
      frameMat.metalness=.15;
      frameMat.roughness=.54;
    }
    add(new THREE.Mesh(geo,frameMat),0,-frame.thickness/1000,0);
    for (const [x,z] of [[post,0],[-post,0],[0,post],[0,-post]]) {
      add(new THREE.Mesh(new THREE.CylinderGeometry(.0017,.0017,.004,10),pcb),x,.002,z);
      add(new THREE.Mesh(new THREE.CylinderGeometry(.0014,.0014,.002,10),steel),x,.0056,z);
    }
    if (preview) preview.end(g,'frame');
    if (preview) preview.begin(g);
    boards(4.5);
    if (preview) preview.end(g,'board');
    if (preview) preview.begin(g);
    for (const {pos} of p.motors) {
      const a=Math.sign(pos.x), b=Math.sign(pos.z);
      const path=new THREE.CatmullRomCurve3([new THREE.Vector3(pos.x,.0015,pos.z),
        new THREE.Vector3(pos.x*.69,.001,pos.z*.69),new THREE.Vector3(.013*a,.0018,.012*b),
        new THREE.Vector3(.0086*a,.005,.0086*b)]);
      add(new THREE.Mesh(new THREE.TubeGeometry(path,9,.00062,5),pcb),0,0,0);
    }
    if (preview) preview.end(g,'wire');
  } else if (ring) {
    if (preview) preview.begin(g);
    // where neighbouring rings meet they are one piece; four posts between the rings carry the board, corner-forward
    if (!FM)
      for (const [x, z] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0]
      ]) {
        const d = Math.hypot(p.motors[0].pos.x, p.motors[0].pos.z) / Math.SQRT2,
          gap = Math.max(0.0012, (d - ringR) * 2 + 0.0012);
        const pb = ringY - ringH / 2,
          pt = 0.0047;
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0018, pt - pb, 10), frameMat), x * post, (pt + pb) / 2, z * post); // post, up to the board
        if (FL.ladder) {
          // each boss on two short arms to its rings
          for (const s of [-1, 1]) {
            const cx = x ? x * d : s * d,
              cz = z ? z * d : s * d,
              L = Math.hypot(cx - x * post, cz - z * post),
              k = (L - ringR) / L;
            g.add(
              pipeMesh(
                { x: x * post, y: ringY, z: z * post },
                { x: x * post + (cx - x * post) * k, y: ringY, z: z * post + (cz - z * post) * k },
                0.0008,
                frameMat
              )
            );
          }
          if (x) {
            // the side: a round bulge from the front ring to the rear one, the boss inside it
            const ra = 0.0105;
            let th = 0.3;
            while (th < 1.3 && Math.hypot(post + ra * Math.cos(th) - d, ra * Math.sin(th) - d) > ringR) th += 0.02;
            add(
              new THREE.Mesh(new THREE.CylinderGeometry(ra, ra, ringH, 20, 1, true, (x > 0 ? 0.5 : 1.5) * Math.PI - th, th * 2), ductMat),
              x * post,
              ringY,
              0
            );
          } else {
            // front and rear: a thin web between the two rings and a little triangular tab pointing out
            const go = Math.max(0.0012, (d - ringR - (FL.flange || 0)) * 2 + 0.002);
            add(new THREE.Mesh(new THREE.BoxGeometry(go, ringH, 0.0014), frameMat), 0, ringY, z * d);
            const sh = new THREE.Shape();
            sh.moveTo(-0.0033, 0);
            sh.lineTo(0.0033, 0);
            sh.lineTo(0, 0.0042);
            sh.closePath();
            const tg = new THREE.ExtrudeGeometry(sh, { depth: 0.0012, bevelEnabled: false });
            tg.rotateX(-Math.PI / 2);
            const tab = add(new THREE.Mesh(tg, frameMat), 0, ringY + ringH / 2 - 0.0012, z * (d + 0.0005));
            if (z > 0) tab.rotation.y = Math.PI;
          }
        } else {
          add(new THREE.Mesh(new THREE.BoxGeometry(x ? 0.003 : gap, ringH, x ? gap : 0.003), frameMat), x * d, ringY, z * d); // the web joining two neighbouring rings
          g.add(pipeMesh({ x: x * post, y: ringY, z: z * post }, { x: x * d, y: ringY, z: z * d }, 0.0009, frameMat));
        }
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 0.0008, 8), steel), x * post, 0.0056, z * post); // screw head
      }
    if (FM)
      for (const [x, z] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0]
      ])
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.0009, 8), steel), x * post, FT + 0.0016, z * post);
    // screw heads on the board (the canopy covers three)
    else if (!FL.ladder)
      for (const m of p.motors)
        g.add(
          pipeMesh(
            { x: m.pos.x * 0.2, y: ringY - 0.0012, z: m.pos.z * 0.2 },
            { x: m.pos.x - Math.sign(m.pos.x) * ringR * 0.72, y: ringY - 0.0012, z: m.pos.z - Math.sign(m.pos.z) * ringR * 0.72 },
            0.0008,
            frameMat
          )
        ); // the X under the board
    if (preview) preview.end(g, 'frame');
    if (preview) preview.begin(g);
    boards(FM ? 4.5 : 4.7); // corner forward, on the frame's posts
    if (preview) preview.end(g, 'board');
    if (preview) preview.begin(g);
    const wire = kitSpots(sp.electronics).wire.map(v => v / 1000);
    for (const m of p.motors) {
      const sx = Math.sign(m.pos.x),
        sz = Math.sign(m.pos.z);
      for (const [c, o] of [
        [0x111111, -0.0006],
        [0x111111, 0],
        [0x111111, 0.0006]
      ])
        g.add(
          pipeMesh(
            { x: sx * wire[0] + o, y: wire[3] || 0.0041, z: sz > 0 ? wire[2] : wire[1] },
            { x: m.pos.x - sx * 0.003 + o, y: yM + 0.0005, z: m.pos.z - sz * 0.003 },
            0.0003,
            new THREE.MeshBasicMaterial({ color: c })
          )
        );
    } // motor wires
    if (preview) preview.end(g, 'wire');
  } else if (FL.fractal) {
    // the 1.5 mm carbon plate as the photos show it from below: a box of slim rails from motor pad to motor pad, a + across its
    // middle, a nose for the camera mount; the AIO bare above it, corner forward, on four dark grommets at the ends of the +
    const mx = Math.max(...p.motors.map(m => Math.abs(m.pos.x))),
      mz = Math.max(...p.motors.map(m => Math.abs(m.pos.z))),
      rail = (w, d, x, z) => add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.0015, d), frameMat), x, -0.0015, z);
    if (preview) preview.begin(g);
    for (const sx of [-1, 1]) rail(0.0026, mz * 2, sx * mx, 0);
    for (const sz of [-1, 1]) rail(mx * 2, 0.0026, 0, sz * mz);
    rail(0.003, mz * 2, 0, 0);
    rail(mx * 2, 0.003, 0, 0);
    rail(0.008, 0.007, 0, -mz - 0.0035); // the nose
    if (preview) preview.end(g, 'frame');
    if (preview) preview.begin(g);
    boards(3.2);
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ]) {
      add(
        new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.0038, 10), std(0x17181b, { roughness: 0.8 })),
        x * 0.0163,
        0.0011,
        z * 0.0163
      );
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 0.0008, 8), steel), x * 0.0163, 0.0041, z * 0.0163);
    }
    if (preview) preview.end(g, 'board');
  } else {
    if (preview) preview.begin(g);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.0024, 0.029), frameMat), 0, -0.0012, 0);
    if (preview) preview.end(g, 'frame');
    if (preview) preview.begin(g);
    boards(3);
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ])
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 0.004, 8), std(0xd9c9a3, { roughness: 0.8 })), x * 0.01838, 0.001, z * 0.01838);
    if (preview) preview.end(g, 'board');
  }
  const useStrap = !!FL.openProp && fittedCanopy(sp) === 'strap',
    camId = fittedCamera(sp),
    lift = FL.fractal ? 0 : kitLift(sp); // a digital transmitter under the canopy lifts it and the camera
  const canKind = fittedCanopy(sp),
    KC0 = KIT_CANOPY[canKind],
    canC = lookHex(L.canopy, useStrap ? FL.strap : KC0 ? KC0.c : CL.c),
    canMat = std(canC, {
      roughness: 0.42,
      emissive: canC,
      emissiveIntensity: 0.05,
      transparent: !!KC0?.clear,
      opacity: KC0?.clear || 1,
      side: THREE.DoubleSide
    });
  // the optional printed "Beast Brain" by _tcmore (from the STL the pilot sent): three tabs that sit on
  // the side and front posts, and a hood the camera looks out of. Air builds default to the stock canopy.
  const printed = !FL.fractal && canKind === 'beastbrain' ? meshGeometry('beastbrain') : null,
    baseY = FM ? FT + 0.001 : 0.0062;
  let tiltR = (tn.camTilt * Math.PI) / 180,
    camY = ((ring || FL.openProp) && CL.bridge ? 0.0066 : 0.0045) + CL.h * 0.62,
    camZ = (ring || FL.openProp) && CL.bridge ? -0.0128 : -CL.w * 0.82;
  const fr = !!FL.fractal,
    frontZ = fr ? Math.min(...p.motors.map(m => m.pos.z)) : 0;
  if (fr) {
    camY = 0.0042;
    camZ = Math.max(frontZ * 0.92, -0.026);
  } // Fractal: the camera sits low at the front between the two front ducts, ahead of the board
  if (printed) {
    tiltR = 0;
    camY = baseY + (0.014 * post) / 0.0178;
    camZ = (-0.0112 * post) / 0.0178;
  } // the hood's lens is 14 mm above the tabs; the view stays level there as it always was, the hood and camera lean to the chosen angle
  if (preview) preview.begin(g);
  const canFrom = g.children.length;
  if (useStrap) {
    camY=.0164;
    camZ=-.00885;
    const strap=std(canC,{roughness:.48});
    for (const a of [-1,1]) {
      const rail=(points,r=.88)=>{
        // the strap leans with the camera (as drawn: 25 degrees), its ends stay on their posts
        const path=new THREE.CatmullRomCurve3(points.map(([x,y,z])=>{
          const t=(tn.camTilt-25)*Math.PI/180*kitEase(7,14,y)*(1-kitEase(-2,9,z)),Y=y-16.4,Z=z+8.85;
          return new THREE.Vector3(a*x,16.4+Y*Math.cos(t)-Z*Math.sin(t),-8.85+Y*Math.sin(t)+Z*Math.cos(t));
        }));
        const mesh=add(new THREE.Mesh(new THREE.TubeGeometry(path,preview?18:10,r,6),strap),0,0,0);
        mesh.scale.setScalar(.001);
      };
      rail([[0,7,-18.38],[4,8,-16.1],[5.8,13,-12.3],[5.8,19,-10.7],[4,22,-9.6],[0,22.6,-9.4]],1.05);
      rail([[0,22.6,-9.4],[4.7,22.7,-6.4],[6.1,19,-4],[6.1,14,-2],[4.4,10,4],[2,8,12],[0,7,18.38]],1);
      rail([[5.8,14,-12],[6.2,13,-6],[5.6,13,-1]],.71);
      rail([[5.6,18,-11],[6.2,17,-7],[6.1,17,-3]],.71);
      if (a===1) rail([[0,22.6,-9.4],[0,22.9,-5],[0,18,0],[0,10,10],[0,7,18.4]],1);
    }
  } else if (printed) {
    const pm = std(canC, { roughness: 0.55, side: THREE.DoubleSide });
    add(new THREE.Mesh(kitLean(printed, [0.014, -0.0112], tn.camTilt), pm), 0, baseY, 0).scale.setScalar(post / 0.0178);
    for (const [x, z] of [
      [post, 0],
      [-post, 0],
      [0, -post]
    ])
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 0.0009, 8), steel), x, baseY + 0.0015, z); // the three screws through its tabs
  } else if (fr) {
    // a purple TPU camera mount: two side cheeks and a base on the frame's nose, the camera held between them
    const tpu = std(0x7b2fbf, { roughness: 0.7 });
    const half = Math.max(5.2, KIT_BOX[camId].w / 2 - 0.3) / 1000;
    add(new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.0004, 0.0012, 0.009), tpu), 0, -0.0002, camZ + 0.001);
    for (const sx of [-1, 1]) {
      const ch = add(new THREE.Mesh(new THREE.BoxGeometry(0.0013, 0.0078, 0.0085), tpu), sx * half, camY - 0.0002, camZ + 0.001);
      ch.rotation.x = tiltR * 0.5;
    }
  } else {
    // the makers' canopies (src/whoopkit.js), on the board's posts
    const can = new THREE.Group();
    if (KC0?.four && FM) {
      // Front frame standoff below the fourth tab on three-hole boards.
      add(new THREE.Mesh(new THREE.CylinderGeometry(.00149,.00149,.002,12),frameMat),0,.005,-post);
    }
    const fit = post / (KC0?.four ? 0.018031 : 0.01838);
    can.scale.set(fit / 1000, 0.001, fit / 1000);
    for (const q of kitCanopy(canKind, tn.camTilt, KIT_BOX[camId].w / 2)) can.add(new THREE.Mesh(q, canMat));
    add(can, 0, 0, 0);
  }
  if (lift) for (const o of g.children.slice(canFrom)) o.position.y += lift / 1000;
  if (preview) preview.end(g, 'canopy');
  if (preview) preview.begin(g);
  // the camera (src/whoopkit.js) about its tilt pivot. The view itself (`lens` below) stays where it always was, whatever camera is fitted.
  const [seatY, seatZ] = kitEye(canKind, tn.camTilt);
  const eye = fr ? [0, camY, camZ] : printed ? [0, camY + lift / 1000, camZ] : [0, (seatY + lift) / 1000, seatZ / 1000],
    cam = kitCamera(camId, !!printed);
  cam.scale.setScalar(0.001);
  cam.rotation.x = (tn.camTilt * Math.PI) / 180;
  add(cam, ...eye);
  const whip = kitAntenna(fr ? 'fractal' : canKind, sp.electronics, boardY, vtxGap, tn.camTilt);
  whip.scale.setScalar(0.001);
  add(whip, 0, 0, 0);
  if (preview) preview.end(g, 'lens');
  if (preview) preview.begin(g);
  for (const [c, x] of [
    [0xcc2222, -0.003],
    [0xe8c21a, 0],
    [0x111111, 0.003]
  ])
    g.add(
      pipeMesh(
        { x, y: 0.0045, z: -0.004 },
        { x: x * 0.4, y: eye[1] - 0.002, z: eye[2] + 0.0058 },
        0.00035,
        new THREE.MeshBasicMaterial({ color: c })
      )
    ); // camera wires
  if (preview) preview.end(g, 'cameraWire');
  // battery: a soft-cornered pouch at its published size (two cells stacked for 2S), its wrap and label band, and its plug: a 1S
  // BT2.0 housing with two 1 mm pins at the back, or a 2S pack's red and black leads to a yellow XT30 and a white balance plug
  if (preview) preview.begin(g);
  const B = S.PARTS.batteries[sp.battery] || { cap: 300 },
    cells = B.cells || 1,
    BL = WHOOP_LOOK.batteries[sp.battery] || {
      d: [40 + B.cap * 0.06, cells > 1 ? 16 : 11.8, 6.4 * cells],
      c: 0x2b6ad6,
      s: 0xe5e7eb,
      plug: cells > 1 ? 'xt30' : 'bt2'
    };
  const shell = BL.plug === 'bt2' ? 0.0055 : 0,
    bl = BL.d[0] / 1000 - shell,
    bw = BL.d[1] / 1000,
    bh = BL.d[2] / 1000;
  // under the middle of the frame, plug to the back (a 300 mAh pack is about as long as a 65 mm frame, so it shows a little at both ends);
  // on the drawn Air frames it lies in the slot between the motors, its underside just above their mounts
  const by = FL.openProp ? -S.PARTS.frames[sp.frame].thickness/1000 - bh/2 - .0007 : FM
      ? FT - (FL.meshPack || 0.0133) + bh / 2
      : FL.ladder
        ? ringY + ringH / 2 - FL.tall + 0.0017 + bh / 2
        : ring
          ? Math.min(-0.001 - bh / 2, yM - 0.0008 - hubT + 0.0004 + bh / 2)
          : -0.0035 - bh / 2,
    bz = 0.003 - (bl + shell) / 2 + bl / 2;
  const pouch = (w, h, l, c, o = {}) => {
    const r = Math.min(w, h) * 0.32,
      sh = new THREE.Shape();
    sh.moveTo(-w / 2 + r, -h / 2);
    sh.lineTo(w / 2 - r, -h / 2);
    sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    sh.lineTo(w / 2, h / 2 - r);
    sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    sh.lineTo(-w / 2 + r, h / 2);
    sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    sh.lineTo(-w / 2, -h / 2 + r);
    sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: l, bevelEnabled: false, curveSegments: 4 });
    geo.translate(0, 0, -l / 2);
    return new THREE.Mesh(geo, std(c, { roughness: 0.42, ...o }));
  };
  const ch = bh / cells;
  for (let k = 0; k < cells; k++) add(pouch(bw, ch * 0.97, bl, BL.c), 0, by - bh / 2 + ch * (k + 0.5), bz); // the cell(s)
  add(pouch(bw + 0.0003, bh + 0.0003, bl * 0.46, BL.s, { roughness: 0.35 }), 0, by, bz - bl * 0.06); // the label band round the middle
  add(
    new THREE.Mesh(new THREE.BoxGeometry(bw * 0.5, 0.0002, bl * 0.22), std(0xf4f4f5, { roughness: 0.5 })),
    0,
    by + bh / 2 + 0.0002,
    bz - bl * 0.06
  ); // the capacity print on top
  if (BL.plug === 'bt2') {
    const pz = bz + bl / 2 + shell / 2;
    add(
      new THREE.Mesh(new THREE.BoxGeometry(Math.min(bw, 0.0085), Math.min(bh, 0.0052), shell), std(0xe9e5dc, { roughness: 0.6 })),
      0,
      by,
      pz
    );
    for (const x of [-0.0019, 0.0019]) {
      const pin = add(
        new THREE.Mesh(new THREE.CylinderGeometry(0.0005, 0.0005, 0.0035, 8), std(0xd4af37, { metalness: 0.9, roughness: 0.25 })),
        x,
        by,
        pz + shell / 2 + 0.0016
      );
      pin.rotation.x = Math.PI / 2;
    }
  } else {
    const z0 = bz + bl / 2,
      lead = (x, c, z1, y1) =>
        g.add(pipeMesh({ x, y: by + bh * 0.2, z: z0 }, { x: x * 0.6, y: y1, z: z1 }, 0.0009, new THREE.MeshBasicMaterial({ color: c })));
    lead(0.0022, 0xcc2222, z0 + 0.024, by - 0.002);
    lead(-0.0022, 0x111111, z0 + 0.024, by - 0.002);
    add(
      new THREE.Mesh(new THREE.BoxGeometry(0.0102, 0.0052, 0.0155), std(0xf2c40f, { roughness: 0.45 })),
      0,
      by - 0.002,
      z0 + 0.024 + 0.0077
    ); // XT30
    g.add(
      pipeMesh(
        { x: -bw * 0.3, y: by + bh * 0.3, z: z0 },
        { x: -bw * 0.45, y: by + bh * 0.1, z: z0 + 0.016 },
        0.0005,
        new THREE.MeshBasicMaterial({ color: 0xe5e7eb })
      )
    ); // balance lead
    add(
      new THREE.Mesh(new THREE.BoxGeometry(0.0075, 0.003, 0.0045), std(0xf4f4f5, { roughness: 0.6 })),
      -bw * 0.45,
      by + bh * 0.1,
      z0 + 0.018
    );
  }
  if (preview) preview.end(g, 'battery');
  if (preview) preview.begin(g);
  if (fr) {
    // Fractal: a printed TPU strap at the front (one piece with the camera mount) and one at the rear (the antenna stands in it)
    const tpu = std(0x7b2fbf, { roughness: 0.7, transparent: true, opacity: 0.85 });
    for (const z of [-0.015, 0.017]) {
      add(new THREE.Mesh(new THREE.BoxGeometry(bw + 0.0024, 0.001, 0.005), tpu), 0, by - bh / 2 - 0.0005, z);
      for (const sx of [-1, 1])
        add(
          new THREE.Mesh(new THREE.BoxGeometry(0.0011, -0.0022 - (by - bh / 2) + 0.001, 0.005), tpu),
          sx * (bw / 2 + 0.0007),
          (by - bh / 2 - 0.0022) / 2 - 0.0005,
          z
        );
    }
  } else if (FL.openProp) {
    const strap=std(canC);
    for (const z of [-.006,.006]) {
      const x=bw/2+.0007, bottom=by-bh/2-.0007;
      const path=new THREE.CatmullRomCurve3([[-post,by+bh/2,0],[-x,by+bh/2,z],[-x,bottom,z],
        [0,bottom,z],[x,bottom,z],[x,by+bh/2,z],[post,by+bh/2,0]].map(v=>new THREE.Vector3(...v)));
      add(new THREE.Mesh(new THREE.TubeGeometry(path,24,.0007,6),strap),0,0,0);
    }
  } else if (!FM && !ring)
    for (const sx of [-1, 1])
      add(new THREE.Mesh(new THREE.BoxGeometry(0.0012, bh + 0.002, 0.004), frameMat), sx * (bw / 2 + 0.0008), by + 0.0008, 0.002); // battery holder rails
  if (FL.ladder) {
    // the ladder cage the pack slides into: two rails with rungs under it, two rails at ring height, uprights, and links up to the bosses
    const cw = Math.max(bw / 2 + 0.0007, 0.0062),
      fy = by - bh / 2 - 0.0005,
      ty = ringY - ringH / 2,
      cl = 0.012;
    for (const sx of [-1, 1]) {
      for (const y of [fy, ty]) add(new THREE.Mesh(new THREE.BoxGeometry(0.0011, 0.001, cl * 2), frameMat), sx * cw, y, 0);
      for (const z of [-cl, 0, cl])
        add(new THREE.Mesh(new THREE.BoxGeometry(0.0011, ty - fy, 0.0011), frameMat), sx * cw, (ty + fy) / 2, z * 0.98);
      g.add(pipeMesh({ x: sx * cw, y: ty, z: 0 }, { x: sx * post, y: ty, z: 0 }, 0.0007, frameMat));
      for (const sz of [-1, 1]) g.add(pipeMesh({ x: sx * cw, y: ty, z: sz * cl }, { x: 0, y: ty, z: sz * post }, 0.0007, frameMat));
    }
    for (const z of [-0.0105, -0.0035, 0.0035, 0.0105])
      add(new THREE.Mesh(new THREE.BoxGeometry(cw * 2, 0.001, 0.0012), frameMat), 0, fy, z);
  } else if (ring && !FM)
    for (const z of [-0.008, 0.012]) {
      add(new THREE.Mesh(new THREE.BoxGeometry(bw + 0.003, 0.0009, 0.0022), frameMat), 0, by - bh / 2 - 0.0006, z);
      for (const sx of [-1, 1])
        add(new THREE.Mesh(new THREE.BoxGeometry(0.0011, bh + 0.0035, 0.0022), frameMat), sx * (bw / 2 + 0.0009), by + 0.0012, z);
    } // the cage the pack slides into
  if (preview) preview.end(g, 'frame');
  g.traverse(o => {
    if (o.isMesh) o.castShadow = true;
  });
  if (preview) Object.assign(preview, { post, yM, by, FM, propC, smoky, frameC, canC, canKind, camId, lift, eye, boardY, vtxGap, printed });
  // the FPV view: just in front of the lens of the camera drawn on the model, so the picture comes from where the camera is
  return { g, pgs, bells, discs, lens: { x: 0, y: camY + 0.0081 * Math.sin(tiltR), z: camZ - 0.0081 * Math.cos(tiltR) } }; // the barrel points forward and up by the camera tilt
}
/*FLIGHT_RIG*/
let workshopRig,workshopKey;
function buildDroneMesh() {
  // A Lab finish only changes the renderer's input, never the pilot's build.
  const painted = flightLab?.active?.paint;
  const {appearance,wear}=flightLab?.pilot?.visual()||(hatLab.playbackSpec?{appearance:hatLab.playbackSpec}:null)||{appearance:painted?{...spec,look:{...spec.look,...painted}}:spec};
  hatLab.crowned=wear?.hat==='crown';
  const key = JSON.stringify([appearance,tune.camTilt,wear]);
  if (workshopRig && key === workshopKey) {
    workshopRig.setFov(tune.camFov);
    if (droneMesh.parent !== scene) scene.add(droneMesh);
    if (typeof garagePreviewRefresh === "function") garagePreviewRefresh();
    return;
  }
  if (droneMesh) scene.remove(droneMesh);
  // A setup can change spec before applyParts has refreshed the live physics.
  const W = workshopFlightRig(S.buildDrone(appearance), appearance, tune, wear);
  workshopRig?.release();
  workshopRig = W;
  workshopKey = key;
  propGroups = W.pgs;
  propBells = W.bells;
  propDiscs = W.discs;
  droneMesh = W.g;
  droneLens = W.lens || null;
  scene.add(droneMesh);
  if (typeof garagePreviewRefresh === 'function') garagePreviewRefresh();
}
const PARTS = () => S.PARTS;
