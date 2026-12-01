// MalBoer 3D shirt designer: spin the shirt, pick a colour, type your words, choose a font.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const COLOURS = [
  ['Bright yellow', '#FFE11A'], ['Bright orange', '#FF7A00'], ['Bright green', '#2BD94A'],
  ['Bright pink', '#FF3EA5'], ['Bright blue', '#1E90FF'], ['Bright red', '#F2262E'],
  ['Bright purple', '#8E44FF'], ['White', '#F4F4F1'], ['Black', '#1E1E1F']
];
const FONTS = {
  marker: { label: 'Marker (handwritten)', family: 'Permanent Marker', css: '"Permanent Marker"' },
  block:  { label: 'Blokletters (block)', family: 'Bungee', css: 'Bungee' },
  retro:  { label: 'Retro 70s', family: 'Shrikhand', css: 'Shrikhand' },
  plaas:  { label: 'Plaas (farm sign)', family: 'Rye', css: 'Rye' },
  stamp:  { label: 'Ou stempel (worn stamp)', family: 'Rubik Dirt', css: '"Rubik Dirt"' },
  bubble: { label: 'Bubbel (bubbly)', family: 'Lilita One', css: '"Lilita One"' }
};

const root = document.getElementById('designer');
if (root) init().catch(err => {
  console.error(err);
  document.getElementById('d3Stage').textContent = 'The 3D shirt could not load on this device. You can still design your shirt below.';
});

async function init() {
  const stage = document.getElementById('d3Stage');
  const textBox = document.getElementById('d3Text');
  const fontSel = document.getElementById('d3Font');
  const sizeSel = document.getElementById('d3Size');
  const swBox = document.getElementById('d3Swatches');
  const colName = document.getElementById('d3ColName');
  const spinBtn = document.getElementById('d3Spin');

  Object.entries(FONTS).forEach(([k, f]) => { const o = document.createElement('option'); o.value = k; o.textContent = f.label; fontSel.appendChild(o); });

  // ----- scene -----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', '3D preview of your custom MalBoer shirt. Drag to turn it around.');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.3, 8.2);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8ad9c, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(2.5, 3.5, 6); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.9); fill.position.set(-4, 1, 4); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.0); rim.position.set(-3, 2, -5); scene.add(rim);
  const backKey = new THREE.DirectionalLight(0xffffff, 1.2); backKey.position.set(2, 3, -6); scene.add(backKey);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false; controls.enableZoom = true; controls.minDistance = 6; controls.maxDistance = 11;
  controls.minPolarAngle = Math.PI * 0.32; controls.maxPolarAngle = Math.PI * 0.62;
  controls.autoRotate = true; controls.autoRotateSpeed = 2.2; controls.target.set(0, 0.05, 0);

  // ----- shirt geometry: a T-shirt outline with soft, rounded edges (built in code) -----
  const fabric = new THREE.MeshStandardMaterial({ color: COLOURS[0][1], roughness: 0.93, metalness: 0 });
  const rib = new THREE.MeshStandardMaterial({ color: COLOURS[0][1], roughness: 1, metalness: 0 });
  const shirt = new THREE.Group(); scene.add(shirt);

  const o = new THREE.Shape();
  o.moveTo(-0.96, -1.42);
  o.quadraticCurveTo(0, -1.47, 0.96, -1.42);          // bottom hem
  o.quadraticCurveTo(1.0, -0.4, 0.97, 0.5);            // right side seam
  o.lineTo(1.62, 0.16);                                 // right sleeve underside
  o.quadraticCurveTo(1.8, 0.4, 1.94, 0.68);             // right sleeve opening
  o.quadraticCurveTo(1.35, 1.12, 0.62, 1.2);            // right shoulder
  o.lineTo(0.34, 1.26);
  o.quadraticCurveTo(0, 0.98, -0.34, 1.26);             // neckline
  o.lineTo(-0.62, 1.2);
  o.quadraticCurveTo(-1.35, 1.12, -1.94, 0.68);         // left shoulder
  o.quadraticCurveTo(-1.8, 0.4, -1.62, 0.16);           // left sleeve opening
  o.lineTo(-0.97, 0.5);
  o.quadraticCurveTo(-1.0, -0.4, -0.96, -1.42);         // left side seam
  const DEPTH = 0.34, BEV = 0.2;
  const body = new THREE.ExtrudeGeometry(o, { depth: DEPTH, bevelEnabled: true, bevelThickness: BEV, bevelSize: 0.1, bevelSegments: 12, curveSegments: 40 });
  body.translate(0, 0, -DEPTH / 2);
  body.computeVertexNormals();
  shirt.add(new THREE.Mesh(body, fabric));
  const FRONT = DEPTH / 2 + BEV + 0.004, BACK = -FRONT;

  // collar ribbing, front and back
  const tube = (pts, z) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, z)));
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.055, 12, false), rib);
  };
  shirt.add(tube([[-0.36, 1.22], [-0.2, 1.08], [0, 1.03], [0.2, 1.08], [0.36, 1.22]], FRONT - 0.03));
  shirt.add(tube([[-0.36, 1.22], [-0.18, 1.2], [0, 1.19], [0.18, 1.2], [0.36, 1.22]], BACK + 0.03));
  // sleeve and bottom hem lines (subtle stitched bands)
  const hemMat = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.12, roughness: 1 });
  const hemLine = (pts, z) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, z)));
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.008, 6, false), hemMat);
  };
  [FRONT, BACK].forEach(z => {
    shirt.add(hemLine([[-0.9, -1.3], [0, -1.34], [0.9, -1.3]], z));
    shirt.add(hemLine([[1.55, 0.28], [1.7, 0.5], [1.82, 0.74]], z));
    shirt.add(hemLine([[-1.55, 0.28], [-1.7, 0.5], [-1.82, 0.74]], z));
  });

  // front print
  const printCanvas = document.createElement('canvas'); printCanvas.width = 1024; printCanvas.height = 1024;
  const printTex = new THREE.CanvasTexture(printCanvas); printTex.colorSpace = THREE.SRGBColorSpace; printTex.anisotropy = 4;
  const print = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshStandardMaterial({ map: printTex, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  print.position.set(0, 0.12, FRONT + 0.002); shirt.add(print);

  // back-of-neck logo
  const logoTex = await new THREE.TextureLoader().loadAsync('../assets/malboer-logo-ink.png');
  logoTex.colorSpace = THREE.SRGBColorSpace;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.45),
    new THREE.MeshStandardMaterial({ map: logoTex, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  logo.position.set(0, 0.86, BACK - 0.002); logo.rotation.y = Math.PI; shirt.add(logo);

  shirt.position.y = 0.05;

  // ----- print drawing -----
  const state = { colour: COLOURS[0], font: 'marker' };
  function inkFor(hex) {
    const n = parseInt(hex.slice(1), 16), l = (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11;
    return l < 90 ? '#F4EFE6' : '#1F1B18';
  }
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
    const ctx = printCanvas.getContext('2d'), Wc = 1024, Hc = 1024;
    ctx.clearRect(0, 0, Wc, Hc);
    let text = textBox.value.trim() || 'Jou woorde hier';
    const f = FONTS[state.font], ink = inkFor(state.colour[1]);
    const upper = ['block', 'plaas', 'stamp'].includes(state.font);
    if (upper) text = text.toUpperCase();
    let size = 150, lines;
    do { ctx.font = `${size}px ${f.css}`; lines = wrap(ctx, text, 860); size -= 6; }
    while ((lines.length * size * 1.12 > 820 || lines.some(l => ctx.measureText(l).width > 900)) && size > 40);
    size += 6; ctx.font = `${size}px ${f.css}`;
    const lh = size * 1.1, startY = Hc / 2 - (lines.length - 1) * lh / 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(Wc / 2, 0); ctx.rotate(-0.035); ctx.translate(-Wc / 2, 0);
    lines.forEach((ln, i) => {
      const y = startY + i * lh, x = Wc / 2;
      if (state.font === 'block' || state.font === 'bubble' || state.font === 'retro') {
        const offset = size * 0.07;
        ctx.fillStyle = ink; ctx.fillText(ln, x + offset, y + offset);
        if (state.font === 'retro') { ctx.fillStyle = '#C2185B'; ctx.fillText(ln, x + offset * 2, y + offset * 2); ctx.fillStyle = ink; ctx.fillText(ln, x + offset, y + offset); }
        ctx.lineWidth = size * 0.12; ctx.strokeStyle = ink; ctx.strokeText(ln, x, y);
        ctx.fillStyle = ink === '#1F1B18' ? '#FFFFFF' : '#1F1B18'; ctx.fillText(ln, x, y);
      } else if (state.font === 'plaas') {
        ctx.lineWidth = size * 0.1; ctx.strokeStyle = ink; ctx.strokeText(ln, x, y);
        ctx.fillStyle = ink === '#1F1B18' ? '#FFFFFF' : '#1F1B18'; ctx.fillText(ln, x, y);
      } else {
        ctx.fillStyle = ink; ctx.fillText(ln, x, y);
      }
    });
    ctx.restore();
    printTex.needsUpdate = true;
  }

  // ----- controls -----
  function drawSwatches() {
    swBox.textContent = '';
    COLOURS.forEach(c => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'swatch' + (c === state.colour ? ' on' : ''); b.style.background = c[1];
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', c === state.colour); b.setAttribute('aria-label', c[0]); b.title = c[0];
      b.onclick = () => { state.colour = c; fabric.color.set(c[1]); rib.color.set(c[1]).multiplyScalar(0.9); colName.textContent = c[0]; drawSwatches(); drawPrint(); };
      swBox.appendChild(b);
    });
  }
  textBox.addEventListener('input', drawPrint);
  fontSel.addEventListener('change', () => { state.font = fontSel.value; drawPrint(); });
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

  // load fonts before the first draw
  try { await Promise.all(Object.values(FONTS).map(f => document.fonts.load(`100px "${f.family}"`))); } catch (e) {}
  rib.color.set(state.colour[1]).multiplyScalar(0.9);
  drawSwatches(); drawPrint();

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage); resize();
  renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
  stage.classList.add('ready');
}
