// MalBoer 3D shirt designer: spin the shirt, pick a colour, type your words, choose a font.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const COLOURS = [
  ['Bright yellow', '#FFE11A'], ['Bright orange', '#FF7A00'], ['Bright green', '#2BD94A'],
  ['Bright pink', '#FF3EA5'], ['Bright blue', '#1E90FF'], ['Bright red', '#F2262E'],
  ['Bright purple', '#8E44FF'], ['White', '#F4F4F1'], ['Black', '#1E1E1F']
];
// fx: plain | pop (outline + drop shadow) | retro (double shadow) | outline | glow
const FONTS = {
  marker:   { label: 'Marker (handwritten)',      family: 'Permanent Marker',     fx: 'plain' },
  block:    { label: 'Blokletters (block)',       family: 'Bungee',               fx: 'pop', upper: true },
  retro:    { label: 'Retro 70s',                 family: 'Shrikhand',            fx: 'retro' },
  plaas:    { label: 'Plaas (farm sign)',         family: 'Rye',                  fx: 'outline', upper: true },
  stamp:    { label: 'Ou stempel (worn stamp)',   family: 'Rubik Dirt',           fx: 'plain', upper: true },
  bubble:   { label: 'Bubbel (bubbly)',           family: 'Lilita One',           fx: 'pop' },
  comic:    { label: 'Strokie (comic book)',      family: 'Bangers',              fx: 'pop', upper: true },
  cartoon:  { label: 'Spotprent (cartoon)',       family: 'Luckiest Guy',         fx: 'pop', upper: true },
  graffiti: { label: 'Graffiti',                  family: 'Sedgwick Ave Display', fx: 'plain' },
  surf:     { label: 'Branders (surf script)',    family: 'Pacifico',             fx: 'plain' },
  spooky:   { label: 'Spook (spooky drip)',       family: 'Creepster',            fx: 'plain', upper: true },
  shade:    { label: '3D blok (3D shadow)',       family: 'Bungee Shade',         fx: 'plain', upper: true },
  neon:     { label: 'Neon (neon lines)',         family: 'Monoton',              fx: 'glow', upper: true },
  glitch:   { label: 'Glitch',                    family: 'Rubik Glitch',         fx: 'plain', upper: true },
  gooey:    { label: 'Taai (gooey)',              family: 'Chewy',                fx: 'pop' },
  outline3d:{ label: 'Holletters (hollow 3D)',    family: 'Rampart One',          fx: 'plain', upper: true }
};


/* ---------- shirt shape ---------- */
function shirtOutline() {
  const o = new THREE.Shape();
  o.moveTo(-0.97, -1.42);
  o.quadraticCurveTo(0, -1.48, 0.97, -1.42);           // bottom hem
  o.quadraticCurveTo(1.02, -0.45, 0.98, 0.42);          // right side
  o.quadraticCurveTo(1.25, 0.2, 1.6, 0.12);             // right sleeve underside
  o.quadraticCurveTo(1.8, 0.38, 1.95, 0.7);             // right sleeve opening
  o.quadraticCurveTo(1.35, 1.12, 0.6, 1.22);            // right shoulder
  o.lineTo(0.36, 1.26);
  o.quadraticCurveTo(0, 1.16, -0.36, 1.26);             // back neckline
  o.lineTo(-0.6, 1.22);
  o.quadraticCurveTo(-1.35, 1.12, -1.95, 0.7);          // left shoulder
  o.quadraticCurveTo(-1.8, 0.38, -1.6, 0.12);           // left sleeve opening
  o.quadraticCurveTo(-1.25, 0.2, -0.98, 0.42);          // left sleeve underside
  o.quadraticCurveTo(-1.02, -0.45, -0.97, -1.42);       // left side
  return o.getPoints(28);
}
const BOX = { x0: -2.05, x1: 2.05, y0: -1.56, y1: 1.36 };
BOX.w = BOX.x1 - BOX.x0; BOX.h = BOX.y1 - BOX.y0;
const FRONT_SCOOP = x => 1.2 - 0.2 * Math.max(0, 1 - (x / 0.38) ** 2);   // front neckline (lower than the back)

function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
function nearest(poly, x, y) {
  let best = 1e9, qx = x, qy = y;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    const px = a.x + t * dx, py = a.y + t * dy, d = (x - px) ** 2 + (y - py) ** 2;
    if (d < best) { best = d; qx = px; qy = py; }
  }
  return { d: Math.sqrt(best), qx, qy };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The garment's depth comes from "inflating" the outline (a smooth Poisson solve), like a shirt worn on an invisible body.
const NX = 230, NY = 168;
let GRID = null;
function solveGrid(poly) {
  const W = NX + 1, Hh = NY + 1, n = W * Hh, ins = new Uint8Array(n), near = [], h = new Float32Array(n);
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const x = BOX.x0 + BOX.w * i / NX, y = BOX.y0 + BOX.h * j / NY, k = j * W + i;
    ins[k] = inside(poly, x, y) ? 1 : 0; near.push(nearest(poly, x, y));
  }
  const dx = BOX.w / NX, c = dx * dx, w = 1.92;
  for (let it = 0; it < 700; it++) {
    for (let j = 1; j < NY; j++) for (let i = 1; i < NX; i++) {
      const k = j * W + i; if (!ins[k]) continue;
      const v = (h[k - 1] + h[k + 1] + h[k - W] + h[k + W] + c) * 0.25;
      h[k] += w * (v - h[k]);
    }
  }
  let mx = 0; for (let k = 0; k < n; k++) if (h[k] > mx) mx = h[k];
  for (let k = 0; k < n; k++) h[k] = ins[k] ? h[k] / mx : 0;
  GRID = { ins, near, h, W };
}
function folds(x, y, side) {
  let f = 0.014 * Math.sin(2.3 * x + 1.7 * y + side) + 0.01 * Math.sin(3.4 * y - 1.3 * x + 2 * side);
  f += 0.028 * Math.sin(x * 6.2 + 0.7 + side) * smooth(-0.75, -1.45, y);                      // hem drape
  [-1, 1].forEach(s => {                                                                     // armpit pull folds
    const dx = x - s * 0.98, dy = y - 0.42, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx * s);
    if (x * s < 0.98) f += 0.022 * Math.exp(-r * r / 0.2) * Math.sin(r * 14 + a * 2);
  });
  f += 0.012 * Math.sin(y * 9 + 0.5) * smooth(0.95, 1.6, Math.abs(x));                       // sleeve creases
  return f;
}
const depthOf = hn => 0.52 * Math.pow(Math.max(hn, 0), 0.36);
function hAt(x, y) {   // bilinear sample of the solved height
  const fx = (x - BOX.x0) / BOX.w * NX, fy = (y - BOX.y0) / BOX.h * NY;
  const i = Math.max(0, Math.min(NX - 1, Math.floor(fx))), j = Math.max(0, Math.min(NY - 1, Math.floor(fy)));
  const tx = fx - i, ty = fy - j, W = GRID.W, H = GRID.h;
  return (H[j * W + i] * (1 - tx) + H[j * W + i + 1] * tx) * (1 - ty) + (H[(j + 1) * W + i] * (1 - tx) + H[(j + 1) * W + i + 1] * tx) * ty;
}
function surfaceZ(x, y, side) { const hn = hAt(x, y); return depthOf(hn) + folds(x, y, side) * smooth(0, 0.08, hn); }

function buildPanel(poly, side) {      // side: +1 front, -1 back
  const pos = [], uv = [], col = [], idx = [], W = GRID.W;
  const map = new Int32Array((NX + 1) * (NY + 1)).fill(-1);
  const ph = side > 0 ? 0 : 1.7;
  const use = k => {
    if (map[k] >= 0) return map[k];
    const i = k % W, j = (k - i) / W;
    let x = BOX.x0 + BOX.w * i / NX, y = BOX.y0 + BOX.h * j / NY;
    const edge = !GRID.ins[k] || GRID.near[k].d < 0.75 * BOX.w / NX;   // snap edge points onto the outline for a smooth silhouette
    const hn = edge ? 0 : GRID.h[k];
    if (edge) { x = GRID.near[k].qx; y = GRID.near[k].qy; }
    const z = side * (depthOf(hn) + folds(x, y, ph) * smooth(0, 0.08, hn));
    pos.push(x, y, z);
    uv.push(side > 0 ? (x - BOX.x0) / BOX.w : (BOX.x1 - x) / BOX.w, (y - BOX.y0) / BOX.h);
    let ao = 0.74 + 0.26 * smooth(0, 0.12, hn);
    [-1, 1].forEach(s => { const r2 = (x - s * 0.98) ** 2 + (y - 0.42) ** 2; ao *= 1 - 0.16 * Math.exp(-r2 / 0.02); });
    col.push(ao, ao, ao);
    return (map[k] = pos.length / 3 - 1);
  };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W;
    [[a, b, c], [a, c, d]].forEach(t => {
      const xs = t.map(k => BOX.x0 + BOX.w * (k % W) / NX), ys = t.map(k => BOX.y0 + BOX.h * Math.floor(k / W) / NY);
      if (!inside(poly, (xs[0] + xs[1] + xs[2]) / 3, (ys[0] + ys[1] + ys[2]) / 3)) return;
      const v = t.map(use);
      if (side > 0) idx.push(v[0], v[1], v[2]); else idx.push(v[0], v[2], v[1]);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function knitTexture() {      // fine cotton-jersey bump texture
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 128; j += 8) for (let i = 0; i < 128; i += 8) {
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(i + 1, j + 1); x.lineTo(i + 4, j + 7); x.lineTo(i + 7, j + 1); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(i + 2, j + 3); x.lineTo(i + 4, j + 8); x.lineTo(i + 6, j + 3); x.stroke();
  }
  const d = x.getImageData(0, 0, 128, 128);
  for (let k = 0; k < d.data.length; k += 4) { const n = (Math.random() - 0.5) * 30; d.data[k] += n; d.data[k + 1] += n; d.data[k + 2] += n; }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 50); t.anisotropy = 8;
  return t;
}

async function init() {
  const stage = document.getElementById('d3Stage');
  const textBox = document.getElementById('d3Text');
  const fontSel = document.getElementById('d3Font');
  const sizeSel = document.getElementById('d3Size');
  const swBox = document.getElementById('d3Swatches');
  const colName = document.getElementById('d3ColName');
  const spinBtn = document.getElementById('d3Spin');
  const preview = document.getElementById('d3FontPreview');

  Object.entries(FONTS).forEach(([k, f]) => { const o = document.createElement('option'); o.value = k; o.textContent = f.label; fontSel.appendChild(o); });

  // ----- scene -----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  stage.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', '3D preview of your custom MalBoer shirt. Drag to turn it around.');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0.35, 8.6);
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(2.5, 4, 6); scene.add(key);
  const fillL = new THREE.DirectionalLight(0xffffff, 0.5); fillL.position.set(-5, 1, 3); scene.add(fillL);
  const rim = new THREE.DirectionalLight(0xffffff, 1.0); rim.position.set(-3, 3, -6); scene.add(rim);
  const backL = new THREE.DirectionalLight(0xffffff, 0.8); backL.position.set(3, 2, -5); scene.add(backL);
  scene.add(new THREE.AmbientLight(0xffffff, 0.45));

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false; controls.enableZoom = true; controls.minDistance = 6; controls.maxDistance = 11;
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minPolarAngle = Math.PI * 0.32; controls.maxPolarAngle = Math.PI * 0.62;
  controls.autoRotate = true; controls.autoRotateSpeed = 2.0; controls.target.set(0, 0, 0);

  // ----- shirt: front and back panels that meet at the seams -----
  const poly = shirtOutline();
  solveGrid(poly);
  const knit = knitTexture();
  const CW = 2048, CH = Math.round(CW * BOX.h / BOX.w);
  const mkCanvas = () => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return c; };
  const frontC = mkCanvas(), backC = mkCanvas();
  const frontT = new THREE.CanvasTexture(frontC), backT = new THREE.CanvasTexture(backC);
  [frontT, backT].forEach(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; });
  const mat = map => new THREE.MeshPhysicalMaterial({
    map, vertexColors: true, roughness: 0.92, metalness: 0,
    sheen: 1, sheenRoughness: 0.75, sheenColor: new THREE.Color(0xffffff).multiplyScalar(0.14),
    bumpMap: knit, bumpScale: 0.3, envMapIntensity: 0.4, side: THREE.DoubleSide
  });
  const shirt = new THREE.Group(); scene.add(shirt);
  shirt.add(new THREE.Mesh(buildPanel(poly, 1), mat(frontT)));
  shirt.add(new THREE.Mesh(buildPanel(poly, -1), mat(backT)));

  // collar ribbing along the front scoop and the back neckline, sitting on the fabric
  const ribMat = new THREE.MeshPhysicalMaterial({ color: COLOURS[0][1], roughness: 0.95, sheen: 1, sheenRoughness: 0.6, bumpMap: knit, bumpScale: 0.5 });
  const zAt = (x, y, side) => side * surfaceZ(x, y, side > 0 ? 0 : 1.7);
  const collarTube = side => {
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const x = -0.4 + 0.8 * k / 40, y = side > 0 ? FRONT_SCOOP(x) - 0.03 : 1.17 + 0.09 * (x / 0.4) ** 2 - 0.035;
      pts.push(new THREE.Vector3(x, y, zAt(x, y, side) + side * 0.02));
    }
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.045, 12, false), ribMat);
  };
  shirt.add(collarTube(1)); shirt.add(collarTube(-1));
  shirt.position.y = -0.02;

  const logoImg = new Image(); logoImg.src = '../assets/malboer-logo-ink.png';
  await logoImg.decode().catch(() => {});

  // ----- print -----
  const printCanvas = document.createElement('canvas'); printCanvas.width = printCanvas.height = 1024;
  const state = { colour: COLOURS[0], font: 'marker' };
  const lum = hex => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
  const inkFor = hex => lum(hex) < 90 ? '#F4EFE6' : '#1F1B18';
  function wrap(ctx, text, maxW) {
    const out = [];
    text.split(/\n/).forEach(par => {
      const words = par.trim().split(/\s+/).filter(Boolean); let line = '';
      words.forEach(wd => { const test = line ? line + ' ' + wd : wd; if (ctx.measureText(test).width > maxW && line) { out.push(line); line = wd; } else line = test; });
      if (line) out.push(line);
    });
    return out.slice(0, 5);
  }
  function drawPrint() {
    const ctx = printCanvas.getContext('2d'), S = 1024;
    ctx.clearRect(0, 0, S, S);
    const f = FONTS[state.font], ink = inkFor(state.colour[1]), pop = ink === '#1F1B18' ? '#FFFFFF' : '#1F1B18';
    let text = textBox.value.trim() || 'Jou woorde hier';
    if (f.upper) text = text.toUpperCase();
    const css = `"${f.family}"`;
    let size = 160, lines;
    do { ctx.font = `${size}px ${css}`; lines = wrap(ctx, text, 860); size -= 6; }
    while ((lines.length * size * 1.15 > 840 || lines.some(l => ctx.measureText(l).width > 920)) && size > 36);
    size += 6; ctx.font = `${size}px ${css}`;
    const lh = size * 1.12, y0 = S / 2 - (lines.length - 1) * lh / 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(S / 2, S / 2); ctx.rotate(-0.035); ctx.translate(-S / 2, -S / 2);
    lines.forEach((ln, i) => {
      const y = y0 + i * lh, x = S / 2, off = size * 0.07;
      if (f.fx === 'pop' || f.fx === 'retro') {
        if (f.fx === 'retro') { ctx.fillStyle = '#C2185B'; ctx.fillText(ln, x + off * 2, y + off * 2); }
        ctx.fillStyle = ink; ctx.fillText(ln, x + off, y + off);
        ctx.lineWidth = size * 0.12; ctx.strokeStyle = ink; ctx.strokeText(ln, x, y);
        ctx.fillStyle = pop; ctx.fillText(ln, x, y);
      } else if (f.fx === 'outline') {
        ctx.lineWidth = size * 0.1; ctx.strokeStyle = ink; ctx.strokeText(ln, x, y);
        ctx.fillStyle = pop; ctx.fillText(ln, x, y);
      } else if (f.fx === 'glow') {
        ctx.shadowColor = pop === '#FFFFFF' ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.6)'; ctx.shadowBlur = size * 0.18;
        ctx.fillStyle = ink; ctx.fillText(ln, x, y); ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = ink; ctx.fillText(ln, x, y);
      }
    });
    ctx.restore();
  }
  // shirt colour + print/logo painted onto the fabric
  const toPx = (x, y) => [(x - BOX.x0) / BOX.w * CW, (BOX.y1 - y) / BOX.h * CH];
  function paint() {
    const base = state.colour[1];
    let c = frontC.getContext('2d');
    c.fillStyle = base; c.fillRect(0, 0, CW, CH);
    // inside of the back neck seen through the front scoop
    const inner = '#' + new THREE.Color(base).multiplyScalar(0.55).getHexString();
    c.fillStyle = inner; c.beginPath();
    for (let k = 0; k <= 40; k++) { const x = -0.42 + 0.84 * k / 40; const [px, py] = toPx(x, FRONT_SCOOP(x)); k ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.lineTo(...toPx(0.42, 1.4)); c.lineTo(...toPx(-0.42, 1.4)); c.closePath(); c.fill();
    const [px, py] = toPx(-0.72, 0.85), side = (1.44 / BOX.w) * CW;
    c.globalAlpha = 0.96; c.drawImage(printCanvas, px, py, side, side); c.globalAlpha = 1;
    frontT.needsUpdate = true;
    c = backC.getContext('2d');
    c.fillStyle = base; c.fillRect(0, 0, CW, CH);
    if (logoImg.naturalWidth) {
      const lw = (0.3 / BOX.w) * CW, lh = lw * logoImg.naturalHeight / logoImg.naturalWidth;
      const [lx, ly] = toPx(0, 1.06);
      const t = document.createElement('canvas'); t.width = logoImg.naturalWidth; t.height = logoImg.naturalHeight;
      const tc = t.getContext('2d'); tc.drawImage(logoImg, 0, 0);
      tc.globalCompositeOperation = 'source-in'; tc.fillStyle = inkFor(base); tc.fillRect(0, 0, t.width, t.height);
      c.globalAlpha = 0.92; c.drawImage(t, CW - lx - lw / 2, ly, lw, lh); c.globalAlpha = 1;
    }
    backT.needsUpdate = true;
    ribMat.color.set(base).multiplyScalar(0.88);
  }
  const refresh = () => { drawPrint(); paint(); };

  // ----- controls -----
  function drawSwatches() {
    swBox.textContent = '';
    COLOURS.forEach(c => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'swatch' + (c === state.colour ? ' on' : ''); b.style.background = c[1];
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', c === state.colour); b.setAttribute('aria-label', c[0]); b.title = c[0];
      b.onclick = () => { state.colour = c; colName.textContent = c[0]; drawSwatches(); refresh(); };
      swBox.appendChild(b);
    });
  }
  function showPreview() { if (preview) { preview.style.fontFamily = `"${FONTS[state.font].family}"`; preview.textContent = (textBox.value.trim() || 'Jou woorde hier').slice(0, 30); } }
  textBox.addEventListener('input', () => { refresh(); showPreview(); });
  fontSel.addEventListener('change', () => { state.font = fontSel.value; refresh(); showPreview(); });
  spinBtn.addEventListener('click', () => {
    controls.autoRotate = !controls.autoRotate;
    spinBtn.textContent = controls.autoRotate ? 'Stop spinning' : 'Spin';
    spinBtn.setAttribute('aria-pressed', controls.autoRotate);
  });
  function face(angle) {
    controls.autoRotate = false; spinBtn.textContent = 'Spin'; spinBtn.setAttribute('aria-pressed', 'false');
    const r = Math.hypot(camera.position.x, camera.position.z);
    camera.position.set(Math.sin(angle) * r, camera.position.y, Math.cos(angle) * r); controls.update();
  }
  document.getElementById('d3Front').onclick = () => face(0);
  document.getElementById('d3Back').onclick = () => face(Math.PI);
  document.getElementById('d3Add').onclick = function () {
    const words = textBox.value.trim() || 'Jou woorde hier';
    const item = { id: 'custom|' + Date.now(), name: 'Custom shirt: “' + words + '”',
      detail: sizeSel.value + ' · ' + state.colour[0] + ' · ' + FONTS[state.font].label, qty: 1 };
    let cart = []; try { cart = JSON.parse(sessionStorage.getItem('mbCart') || '[]'); } catch (e) {}
    cart.push(item); try { sessionStorage.setItem('mbCart', JSON.stringify(cart)); } catch (e) {}
    const c = document.getElementById('count'); if (c) c.textContent = cart.reduce((n, i) => n + i.qty, 0);
    const b = this; b.textContent = 'Added ✓'; setTimeout(() => { b.textContent = 'Add my shirt to cart'; }, 1400);
  };

  try { await Promise.all(Object.values(FONTS).map(f => document.fonts.load(`100px "${f.family}"`))); } catch (e) {}
  drawSwatches(); refresh(); showPreview();

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage); resize();
  renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
  stage.classList.add('ready');
}

const root = document.getElementById('designer');
if (root) init().catch(err => {
  console.error(err);
  document.getElementById('d3Stage').textContent = 'The 3D shirt could not load on this device. You can still design your shirt below.';
});
