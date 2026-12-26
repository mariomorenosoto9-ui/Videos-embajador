/* Lucho 3D — escena navideña. Render determinista: window.renderAt(t, boca) dibuja el cuadro del segundo t. */
const W = 1080, H = 1920, TAU = Math.PI * 2;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(7);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const win = (x, s, e, f = 0.25) => smooth(s - f, s, x) * (1 - smooth(e, e + f, x));
const lerp = (a, b, u) => a + (b - a) * u;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glow = canvasTex(128, 128, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,0.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
});
const spriteMat = (color, opacity) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

// ---------------- Escena: noche navideña ----------------
const scene = new THREE.Scene();
scene.background = canvasTex(8, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#050a20'); gr.addColorStop(0.45, '#121e55'); gr.addColorStop(0.78, '#28397c'); gr.addColorStop(1, '#3a4e95');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
scene.fog = new THREE.Fog(0x24316c, 16, 38);
const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 120);

scene.add(new THREE.HemisphereLight(0xa9c1ff, 0x30284a, 0.55));
const key = new THREE.DirectionalLight(0xffe3bd, 2.1); key.position.set(3.5, 6.5, 6); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -2, near: 1, far: 22 });
key.shadow.bias = -0.0005; key.shadow.radius = 5; scene.add(key);
const rim = new THREE.DirectionalLight(0x8fc8ff, 2.2); rim.position.set(-4, 5, -6); scene.add(rim);
const rim2 = new THREE.DirectionalLight(0xffc27a, 1.0); rim2.position.set(5, 2, -4); scene.add(rim2);

const snowMat = new THREE.MeshStandardMaterial({ color: 0xe9f0ff, roughness: 0.95 });
const ground = new THREE.Mesh(new THREE.CircleGeometry(45, 64), snowMat);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
for (const [x, z, sx, sy, sz] of [[-4.5, -7, 3.5, 1.1, 3], [5, -8, 4.5, 1.5, 3], [0, -15, 9, 2.4, 4], [-9, -12, 5, 2, 3], [9, -13, 5, 2.6, 3]]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20), snowMat); m.scale.set(sx, sy, sz); m.position.set(x, 0, z); m.receiveShadow = true; scene.add(m);
}

// foquitos (árboles y guirnalda)
const bulbs = [];
const bulbColors = [0xffd27a, 0xff5a4e, 0xb6f36a, 0x8fd6ff, 0xfff1d6];
function addBulb(parent, pos, color, size = 0.06, glowSize = 0.4) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 8), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2 }));
  m.position.copy(pos); parent.add(m);
  const s = new THREE.Sprite(spriteMat(color, 0.7)); s.scale.setScalar(glowSize); s.position.copy(pos); parent.add(s);
  bulbs.push({ m, s, ph: R() * TAU, sp: 1.5 + R() * 3 });
}
function makeTree(x, z, s) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.5, 12), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 }));
  trunk.position.y = 0.25; g.add(trunk);
  const tm = new THREE.MeshStandardMaterial({ color: 0x0e5c38, roughness: 0.75 });
  const sm = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.9 });
  for (const [r, h, y] of [[1.0, 1.3, 0.95], [0.8, 1.1, 1.65], [0.55, 0.9, 2.3]]) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 28), tm); c.position.y = y; c.castShadow = true; g.add(c);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 28), sm); cap.position.y = y + h * 0.29; g.add(cap);
    for (let k = 0; k < 7; k++) {
      const a = R() * TAU, yy = y - h * 0.4 + R() * h * 0.3, rr = r * (0.5 - (yy - y) / h) * 1.03;
      addBulb(g, new THREE.Vector3(Math.cos(a) * rr, yy, Math.sin(a) * rr), bulbColors[(R() * bulbColors.length) | 0], 0.06 / s, 0.42);
    }
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffc53a, emissiveIntensity: 2.5 }));
  star.position.y = 2.88; g.add(star);
  const ss = new THREE.Sprite(spriteMat(0xffd27a, 0.9)); ss.scale.setScalar(1.1); ss.position.y = 2.88; g.add(ss);
  return star;
}
const stars3d = [makeTree(-2.2, -3.2, 1.05), makeTree(2.4, -4.2, 1.2), makeTree(-5.5, -10, 1.7), makeTree(6, -11, 1.9)];

// guirnalda de foquitos
{
  const pts = [];
  for (let i = 0; i <= 40; i++) { const u = i / 40; pts.push(new THREE.Vector3(-2.6 + 5.2 * u, 4.45 - 0.6 * (1 - Math.pow(2 * u - 1, 2)), -1.4)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.012, 6), new THREE.MeshStandardMaterial({ color: 0x0b1a14, roughness: 0.6 })));
  for (let i = 1; i < 15; i++) { const p = curve.getPoint(i / 15); p.y -= 0.06; addBulb(scene, p, bulbColors[i % 4], 0.055, 0.5); }
}

// regalos
function gift(x, z, s, col, rib, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); scene.add(g);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
  box.position.y = 0.25; box.castShadow = true; box.receiveShadow = true; g.add(box);
  const rm = new THREE.MeshStandardMaterial({ color: rib, roughness: 0.35 });
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.51, 0.1), rm); r1.position.y = 0.25; g.add(r1);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.51, 0.62), rm); r2.position.y = 0.25; g.add(r2);
  for (const sg of [-1, 1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 10, 20), rm); b.position.set(sg * 0.09, 0.56, 0); b.rotation.set(0, Math.PI / 2, sg * 0.6); g.add(b); }
}
gift(-2.6, -1.6, 0.95, 0x16804a, 0xb6f36a, 0.4); gift(-1.9, -2.5, 0.6, 0xd8344a, 0xffd24a, -0.3); gift(-2.8, 0.5, 0.8, 0xd8344a, 0xffd24a, 0.6);
gift(2.6, 0.5, 0.85, 0xb6f36a, 0x0a281d, -0.4); gift(1.7, -3.4, 0.7, 0x16804a, 0xb6f36a, 0.3);
// muñeco de nieve
{
  const g = new THREE.Group(); g.position.set(2.75, 0, -2.6); g.scale.setScalar(0.9); g.rotation.y = -0.5; scene.add(g);
  for (const [r, y] of [[0.7, 0.62], [0.5, 1.6], [0.36, 2.3]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 24), snowMat); m.position.y = y; m.castShadow = true; m.receiveShadow = true; g.add(m); }
  const coal = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 });
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), coal); e.position.set(0.12 * sx, 2.4, 0.31); g.add(e); }
  for (const y of [1.8, 1.6, 1.4]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), coal); b.position.set(0, y, 0.48 - Math.abs(y - 1.6) * 0.25); g.add(b); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.35, 16), new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.5 }));
  nose.position.set(0, 2.3, 0.5); nose.rotation.x = Math.PI / 2; g.add(nose);
  const sc = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 12, 40), new THREE.MeshStandardMaterial({ color: 0xd8344a, roughness: 0.9 }));
  sc.position.y = 1.98; sc.rotation.x = Math.PI / 2; g.add(sc);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 24), coal); hat.position.y = 2.75; g.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 24), coal); brim.position.y = 2.59; g.add(brim);
}
// luces desenfocadas (bokeh), estrellas y luna
const bokeh = [], bc = [0xffcf6e, 0xff7a59, 0xb6f36a, 0x8fd6ff, 0xffe9c2];
for (let i = 0; i < 26; i++) {
  const s = new THREE.Sprite(spriteMat(bc[i % bc.length], 0.16 + R() * 0.22)); s.scale.setScalar(0.8 + R() * 1.9);
  s.position.set((R() * 2 - 1) * 5.5, 1.5 + R() * 9, -16 - R() * 4); scene.add(s); bokeh.push({ s, x: s.position.x, y: s.position.y, ph: R() * TAU, o: s.material.opacity });
}
const starsBg = [];
for (let i = 0; i < 90; i++) {
  const s = new THREE.Sprite(spriteMat(0xffffff, 0.5)); s.scale.setScalar(0.12 + R() * 0.2);
  s.position.set((R() * 2 - 1) * 9, 6 + R() * 13, -32); scene.add(s); starsBg.push({ s, ph: R() * TAU, sp: 1 + R() * 3 });
}
{
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d8, fog: false }));
  moon.position.set(3.6, 13.5, -32); scene.add(moon);
  const mg = new THREE.Sprite(spriteMat(0xfff0c8, 0.55)); mg.scale.setScalar(6); mg.position.copy(moon.position); scene.add(mg);
}

// nieve
const NS = 700, sd = [], sp = new Float32Array(NS * 3), sgeo = new THREE.BufferGeometry();
for (let i = 0; i < NS; i++) sd.push({ x: (R() * 2 - 1) * 6, y: R() * 9, z: -8 + R() * 14, v: 0.35 + R() * 0.6, a: 0.1 + R() * 0.35, f: 0.5 + R() * 1.2, ph: R() * TAU });
sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
scene.add(new THREE.Points(sgeo, new THREE.PointsMaterial({ map: glow, size: 0.1, transparent: true, depthWrite: false, opacity: 0.95, color: 0xffffff })));

// ---------------- Lucho (modelo 3D) ----------------
const COL = { green: 0x188a4a, wing: 0x15773f, tip: 0x105f33, brow: 0x0f5a36, dark: 0x0a281d, cream: 0xf7f1e3, belly: 0xe9f5ea, orange: 0xf2a33a, lime: 0xb6f36a };
const M = (c, r = 0.5, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: 0 }, o));
const plush = (c, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color: c, roughness: 0.8, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x9fe3b4) }, o));
const lucho = new THREE.Group(); scene.add(lucho);          // salto y giro
const squash = new THREE.Group(); lucho.add(squash);        // aplastar y estirar desde los pies
const tilt = new THREE.Group(); tilt.position.y = 0.35; squash.add(tilt);
const B = new THREE.Group(); B.position.y = -0.35; tilt.add(B);
function add(parent, geo, mat, pos, scl, rot) {
  const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(...pos); if (scl) m.scale.set(...scl); if (rot) m.rotation.set(...rot);
  m.castShadow = true; parent.add(m); return m;
}
function orient(obj, p, n) { obj.position.copy(p); obj.lookAt(p.clone().add(n)); }
function lathe(pts, seg = 64) {
  const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1])));
  return { geo: new THREE.LatheGeometry(c.getPoints(90), seg), pts: c.getPoints(500) };
}
const sph = new THREE.SphereGeometry(1, 64, 48);
const tearGeo = lathe([[0, -0.5], [0.12, -0.36], [0.3, -0.12], [0.42, 0.12], [0.4, 0.34], [0.24, 0.48], [0, 0.52]], 40).geo;

// textura de plumitas (relieve)
const featherBump = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); g.strokeStyle = '#303030'; g.lineWidth = 6; g.lineCap = 'round';
  for (let r = 0; r < 6; r++) for (let k = -1; k < 6; k++) { const x = k * 48 + (r % 2) * 24 + 24, y = r * 44 + 8; g.beginPath(); g.arc(x, y, 21, 0.12 * Math.PI, 0.88 * Math.PI); g.stroke(); }
});
featherBump.colorSpace = THREE.NoColorSpace; featherBump.wrapS = featherBump.wrapT = THREE.RepeatWrapping; featherBump.repeat.set(10, 8);

// cuerpo: cabeza y panza en una sola pieza
const ZS = 0.9;
const body = lathe([[0, 0.06], [0.42, 0.1], [0.74, 0.24], [0.93, 0.5], [1.0, 0.82], [0.97, 1.12], [0.92, 1.36], [0.95, 1.6], [1.0, 1.88], [0.97, 2.14], [0.85, 2.38], [0.6, 2.56], [0.28, 2.65], [0, 2.67]], 96);
add(B, body.geo, plush(COL.green, { bumpMap: featherBump, bumpScale: 1.2 }), [0, 0, 0], [1, 1, ZS]);
function radiusAt(y) {
  const P = body.pts;
  for (let i = 1; i < P.length; i++) if (P[i].y >= y) { const a = P[i - 1], b = P[i], u = (y - a.y) / Math.max(1e-6, b.y - a.y); return a.x + (b.x - a.x) * u; }
  return 0;
}
function surf(x, y) {
  const r = radiusAt(y), dr = (radiusAt(y + 0.01) - radiusAt(y - 0.01)) / 0.02, z = ZS * Math.sqrt(Math.max(0, r * r - x * x));
  return { p: new THREE.Vector3(x, y, z), n: new THREE.Vector3(x, -r * dr, z / (ZS * ZS)).normalize() };
}
// panza con plumitas
const bellyTex = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#e9f5ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b3d5bb'; g.lineWidth = 7; g.lineCap = 'round';
  for (let r = 0; r < 5; r++) for (let k = -2; k <= 2; k++) {
    const x = 256 + k * 34 + (r % 2) * 17, y = 190 + r * 44; if (Math.abs(x - 256) > 62) continue;
    g.beginPath(); g.arc(x, y, 15, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  }
});
add(B, sph, plush(COL.belly, { map: bellyTex, sheenColor: new THREE.Color(0xffffff), roughness: 0.85 }), [0, 0.84, 0.44], [0.64, 0.62, 0.5]);

// cara: discos, ojos brillantes con párpados y cejas
const eyes = [], lids = [], brows = [];
const creamM = plush(COL.cream, { sheenColor: new THREE.Color(0xffffff), roughness: 0.85 });
const irisM = new THREE.MeshPhysicalMaterial({ color: 0x1f4a33, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
const pupilM = new THREE.MeshPhysicalMaterial({ color: 0x050c08, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 });
const hlM = new THREE.MeshBasicMaterial({ color: 0xffffff });
const lidM = plush(COL.green), browM = plush(COL.brow);
const lidGeo = new THREE.SphereGeometry(0.235, 40, 20, 0, TAU, 0, Math.PI / 2);
for (const sx of [-1, 1]) {
  const { p, n } = surf(0.34 * sx, 1.94);
  const g = new THREE.Group(); orient(g, p, n); B.add(g);
  add(g, sph, creamM, [0, 0, 0], [0.44, 0.48, 0.16]);
  const e = new THREE.Group(); e.position.set(-0.02 * sx, -0.02, 0.1); g.add(e);
  add(e, sph, irisM, [0, 0, 0], [0.22, 0.22, 0.22]);
  add(e, sph, pupilM, [0, 0, 0.09], [0.16, 0.16, 0.16]);
  add(e, sph, hlM, [0.07, 0.08, 0.215], [0.055, 0.055, 0.02]);
  add(e, sph, hlM, [-0.05, -0.06, 0.23], [0.024, 0.024, 0.01]);
  const lid = new THREE.Mesh(lidGeo, lidM); e.add(lid); lids.push(lid);
  g.updateMatrixWorld(true); e.lookAt(-0.25 * sx, 1.85, 12);   // los dos ojos miran a la cámara
  const br = add(g, new THREE.TorusGeometry(0.2, 0.04, 10, 24, Math.PI * 0.55), browM, [0, 0.31, 0.08], null, [0, 0, Math.PI * 0.225 - 0.1 * sx]);
  brows.push({ m: br, y: 0.31 });
  eyes.push(e);
}
// pico curvo
const bkS = surf(0, 1.74), beak = new THREE.Group(); orient(beak, bkS.p, bkS.n); B.add(beak);
const beakM = new THREE.MeshPhysicalMaterial({ color: COL.orange, roughness: 0.35, clearcoat: 0.6 });
add(beak, tearGeo, beakM, [0, -0.06, 0.06], [0.3, 0.36, 0.3], [-0.5, 0, 0]);
const mouthIn = add(beak, sph, M(0x3a0f12, 0.6), [0, -0.16, 0.04], [0.08, 0.015, 0.06]);
const lowerPivot = new THREE.Group(); lowerPivot.position.set(0, -0.12, 0.02); beak.add(lowerPivot);
add(lowerPivot, tearGeo, beakM, [0, -0.06, 0.03], [0.2, 0.18, 0.2], [-0.2, 0, 0]);
// orejitas de plumas
const tuftM = plush(COL.green, { bumpMap: featherBump, bumpScale: 1 });
for (const sx of [-1, 1]) {
  add(B, tearGeo, tuftM, [0.66 * sx, 2.36, 0.0], [0.34, 0.62, 0.26], [0, 0, Math.PI - 0.75 * sx]);
  add(B, tearGeo, tuftM, [0.52 * sx, 2.42, 0.08], [0.24, 0.42, 0.2], [0, 0, Math.PI - 0.45 * sx]);
}
// alas con puntas de pluma
const wings = [];
const wingM = plush(COL.wing, { bumpMap: featherBump, bumpScale: 1 }), tipM = plush(COL.tip);
for (const sx of [-1, 1]) {
  const piv = new THREE.Group(); piv.position.set(0.9 * sx, 1.5, 0.02); B.add(piv);
  add(piv, tearGeo, wingM, [0.07 * sx, -0.42, 0], [0.5, 0.95, 0.95], [0, 0, 0.06 * sx]);
  for (const [z, s] of [[-0.2, 0.9], [0, 1], [0.2, 0.9]]) add(piv, tearGeo, tipM, [0.09 * sx, -0.86, z], [0.22 * s, 0.4 * s, 0.24 * s], [z * -0.8, 0, 0.05 * sx]);
  wings.push(piv);
}
// patitas
const footM = new THREE.MeshPhysicalMaterial({ color: COL.orange, roughness: 0.4, clearcoat: 0.4 });
const toe = new THREE.CapsuleGeometry(0.065, 0.16, 8, 16);
const feet = [];
for (const sx of [-1, 1]) {
  const f = new THREE.Group(); f.position.set(0.34 * sx, 0, 0.58); squash.add(f); feet.push(f);
  for (const a of [-0.5, 0, 0.5]) { const t = add(f, toe, footM, [Math.sin(a) * 0.12, 0.065, Math.cos(a) * 0.12]); t.rotation.set(Math.PI / 2, a, 0, 'YXZ'); }
}
// bufanda tejida con nudo y puntas
const knit = canvasTex(256, 64, (g, w, h) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#14643c' : '#b6f36a'; g.fillRect(i * w / 8, 0, w / 8, h); }
  g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 2;
  for (let x = 0; x < w; x += 8) for (let y = 0; y < h; y += 8) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 6); g.lineTo(x + 8, y); g.stroke(); }
});
knit.wrapS = knit.wrapT = THREE.RepeatWrapping; knit.repeat.set(7, 1);
const knitBump = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#888'; g.fillRect(0, 0, w, h); g.strokeStyle = '#222'; g.lineWidth = 5;
  for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(16, y + 12); g.lineTo(32, y); g.lineTo(48, y + 12); g.lineTo(64, y); g.stroke(); }
});
knitBump.colorSpace = THREE.NoColorSpace; knitBump.wrapS = knitBump.wrapT = THREE.RepeatWrapping; knitBump.repeat.set(60, 3);
const scarfM = new THREE.MeshPhysicalMaterial({ map: knit, bumpMap: knitBump, bumpScale: 2, roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color(0xeaffd0) });
add(B, new THREE.TorusGeometry(0.95, 0.1, 24, 120), scarfM, [0, 1.3, 0], [1.0, 1.0, 1.4], [Math.PI / 2, 0, 0]);
add(B, sph, scarfM, [0.5, 1.28, 0.8], [0.17, 0.15, 0.12]);
const tail = new THREE.Group(); tail.position.set(0.5, 1.22, 0.86); B.add(tail);
const tailTex = knit.clone(); tailTex.center.set(0.5, 0.5); tailTex.rotation = Math.PI / 2; tailTex.repeat.set(2, 1); tailTex.needsUpdate = true;
const tailM = scarfM.clone(); tailM.map = tailTex;
const tailGeo = new THREE.CapsuleGeometry(0.11, 0.42, 8, 16);
for (const [dx, rz, len] of [[-0.05, 0.12, 1], [0.1, -0.18, 0.85]]) add(tail, tailGeo, tailM, [dx, -0.3 * len, 0.02], [1, len, 0.32], [0.1, 0, rz]);
// birrete
const capG = new THREE.Group(); capG.position.set(0, 2.5, 0.02); capG.rotation.set(-0.06, 0, 0.1); B.add(capG);
const darkM = new THREE.MeshPhysicalMaterial({ color: COL.dark, roughness: 0.6, sheen: 0.5, sheenColor: new THREE.Color(0x3d6b55) }), limeM = M(COL.lime, 0.4);
add(capG, new THREE.CylinderGeometry(0.44, 0.5, 0.28, 48), darkM, [0, 0.06, 0]);
add(capG, new THREE.BoxGeometry(1.2, 0.07, 1.2), darkM, [0, 0.22, 0], null, [0, Math.PI / 4, 0]);
add(capG, sph, limeM, [0, 0.27, 0], [0.065, 0.04, 0.065]);
add(capG, new THREE.CylinderGeometry(0.018, 0.018, 0.84, 8), limeM, [0.42, 0.265, 0], null, [0, 0, Math.PI / 2]);
const tas = new THREE.Group(); tas.position.set(0.84, 0.26, 0); capG.add(tas);
add(tas, new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), limeM, [0, -0.17, 0]);
add(tas, new THREE.CylinderGeometry(0.04, 0.07, 0.2, 16), M(COL.lime, 0.5), [0, -0.42, 0]);
// sombra suave bajo Lucho
const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.1), new THREE.MeshBasicMaterial({
  map: canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(10,20,45,0.6)'); r.addColorStop(1, 'rgba(10,20,45,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }),
  transparent: true, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; blob.position.y = 0.012; scene.add(blob);
// luz de estudio (reflejos suaves)
{
  const pmrem = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: canvasTex(8, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5a74c8'); gr.addColorStop(0.5, '#2a3570'); gr.addColorStop(0.6, '#d8c8b0'); gr.addColorStop(1, '#5b4a5e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }) })));
  for (const [c, x, y, z, s, k] of [[0xfff0d8, 6, 8, 10, 8, 4], [0x9fd0ff, -8, 6, -8, 7, 3], [0xffc27a, 9, 2, -6, 5, 2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
  }
  scene.environment = pmrem.fromScene(env, 0.04).texture;
}

// confeti para el "¡Felices fiestas!"
const conf = [], confGeo = new THREE.BoxGeometry(0.07, 0.02, 0.11), confC = [0xb6f36a, 0xff5a4e, 0xffd24a, 0xffffff, 0x8fd6ff];
for (let i = 0; i < 130; i++) {
  const c = confC[i % 5], m = new THREE.Mesh(confGeo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.3, roughness: 0.4, side: THREE.DoubleSide }));
  m.visible = false; scene.add(m);
  const a = R() * TAU, el = 0.7 + R() * 0.8, s = 3 + R() * 3.2;
  conf.push({ m, vx: Math.cos(a) * Math.cos(el) * s * 0.6, vy: Math.sin(el) * s, vz: Math.sin(a) * Math.cos(el) * s * 0.35 + 0.5, rx: R() * 12, ry: R() * 12, rz: R() * 12 });
}

// ---------------- Animación ----------------
let CFG = null;
window.setup = (cfg) => { CFG = cfg; };
const jump = (x, s, d, h) => { const u = (x - s) / d; return (u > 0 && u < 1) ? h * 4 * u * (1 - u) : 0; };
const spring = (x, s) => { const u = x - s; return u > 0 ? Math.exp(-u * 7) * Math.cos(u * 22) : 0; };
const BLINKS = [1.6, 4.4, 6.0, 8.9, 11.6, 14.6, 16.2];
// lugares por donde camina Lucho
const SPOT = { A: [-1.3, -0.9], B: [0, 0.5], C: [1.1, -1.0], D: [0, 0] };
function keys() {
  const c = CFG.cues;
  return [[-99, SPOT.A], [c.walk1s, SPOT.A], [c.walk1e, SPOT.B], [c.walk2s, SPOT.B], [c.walk2e, SPOT.C], [c.walk3s, SPOT.C], [c.walk3e, SPOT.D]];
}
function pathAt(a) {   // posición (x, z) y distancia recorrida
  const K = keys(); let dist = 0;
  for (let i = 1; i < K.length; i++) {
    const [t0, p0] = K[i - 1], [t1, p1] = K[i], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (a <= t1) {
      const u = len > 0 ? smooth(0, 1, (a - t0) / (t1 - t0)) : 0;
      return { x: lerp(p0[0], p1[0], u), z: lerp(p0[1], p1[1], u), dist: dist + len * u };
    }
    dist += len;
  }
  const p = K[K.length - 1][1]; return { x: p[0], z: p[1], dist };
}
function heightAt(t) {
  const c = CFG.cues, a = t - CFG.lead, FALL = 0.6;
  let y = t < FALL ? 5 * (1 - (t / FALL) ** 2) : 0;
  for (const [s, d, h] of CFG.hops) y += jump(a, c[s], d, h);
  return y;
}

window.renderAt = (t, boca) => {
  const c = CFG.cues, L = CFG.lead, a = t - L, FALL = 0.6, o = clamp(boca * 1.1);
  // caminar
  const P = pathAt(a), P0 = pathAt(a - 0.05), P1 = pathAt(a + 0.05);
  const dx = P1.x - P0.x, dz = P1.z - P0.z, speed = Math.hypot(dx, dz) / 0.1;
  const walk = smooth(0.05, 0.45, speed), ph = P.dist / 0.3 * Math.PI;
  // posición, saltos y aplastar/estirar
  const y = heightAt(t), vel = (heightAt(t + 1 / 30) - heightAt(t - 1 / 30)) * 15;
  let sy = 1, sx = 1;
  if (t < FALL) { sy = 1.12; sx = 0.92; }
  let sq = spring(t, FALL) + 0.35 * (spring(a, c.walk1e) + spring(a, c.walk2e) + spring(a, c.walk3e));
  for (const [s, d] of CFG.hops) { sq += spring(a, c[s] + d); if (a > c[s] && a < c[s] + d) { sy *= 1.07; sx *= 0.95; } }
  sy *= 1 - 0.2 * sq; sx *= 1 + 0.12 * sq;
  sy *= 1 + 0.015 * Math.sin(t * TAU * 0.9) + 0.02 * o; sx *= 1 - 0.008 * Math.sin(t * TAU * 0.9);
  lucho.position.set(P.x, y + (t > FALL ? 0.03 * Math.sin(t * TAU * 1.1) * (1 - walk) : 0) + 0.06 * Math.abs(Math.cos(ph)) * walk, P.z);
  squash.scale.set(sx, sy, sx);
  const fe = c.felices, spinU = smooth(0, 1, (a - fe - 0.05) / 0.8);
  const yawWalk = Math.atan2(dx, Math.abs(dz) + 0.25) * 0.85 * walk;
  lucho.rotation.y = 0.16 * Math.sin(t * TAU * 0.16 + 0.8) * (1 - walk) + yawWalk + spinU * TAU;
  const wVol = win(a, c.volvemos, c.volvemosEnd), wDes = win(a, c.descansa, c.descansaEnd);
  tilt.rotation.z = 0.06 * Math.sin(t * TAU * 0.42) * (1 - walk) + 0.04 * o * Math.sin(t * 9) + 0.13 * Math.sin(ph) * walk;
  tilt.rotation.x = 0.1 * wVol * (1 + 0.5 * Math.sin(a * TAU * 2.2)) - 0.08 * wDes + 0.04 * o + 0.05 * walk;
  // patitas: pasitos alternados
  feet[0].position.z = 0.58 + 0.16 * Math.sin(ph) * walk; feet[0].position.y = 0.09 * Math.max(0, Math.cos(ph)) * walk;
  feet[1].position.z = 0.58 - 0.16 * Math.sin(ph) * walk; feet[1].position.y = 0.09 * Math.max(0, -Math.cos(ph)) * walk;
  // alas
  const wFall = 1 - smooth(FALL - 0.1, FALL + 0.25, t), flap = Math.sin(t * 32) * 0.45;
  const w1 = win(a, 0.0, c.wave1End), w2 = win(a, c.nos, c.nosEnd), wS = win(a, c.disfruta, c.disfrutaEnd);
  const wF = win(a, c.recarga, c.recargaEnd), wFF = win(a, fe, 99, 0.2);
  let rR = 0.14 + 0.03 * Math.sin(t * 3) + 0.3 * walk * (0.5 + 0.5 * Math.sin(ph)), rL = 0.14 + 0.03 * Math.sin(t * 3 + 1) + 0.3 * walk * (0.5 - 0.5 * Math.sin(ph));
  rR += wFall * (1.7 + flap); rL += wFall * (1.7 + flap);
  rR += w1 * (2.1 + 0.4 * Math.sin(a * 15));
  rL += w2 * (2.1 + 0.4 * Math.sin(a * 15));
  rR += wS * (0.8 + 0.12 * Math.sin(a * 4)); rL += wS * (0.8 + 0.12 * Math.sin(a * 4 + 1));
  rR += wF * (1.2 + 0.15 * Math.sin(a * 10)); rL += wF * (1.2 + 0.15 * Math.sin(a * 10 + 1));
  rR += wFF * (2.3 + 0.32 * Math.sin(a * 16)); rL += wFF * (2.3 + 0.32 * Math.sin(a * 16 + 1.5));
  wings[1].rotation.z = rR; wings[0].rotation.z = -rL;
  wings[1].rotation.x = -0.25 * (w1 + wFF); wings[0].rotation.x = -0.25 * (w2 + wFF);
  // pico
  lowerPivot.position.y = -0.12 - 0.08 * o; lowerPivot.rotation.x = 0.35 * o;
  mouthIn.scale.y = 0.015 + 0.075 * o; mouthIn.position.y = -0.16 - 0.04 * o;
  // ojos: parpadeo y ojos relajados al "descansa"
  let bl = 0;
  for (const b of BLINKS) bl = Math.max(bl, 1 - Math.abs(t - b) / 0.09);
  const lidRot = lerp(-1.1, 1.55, Math.max(bl, 0.6 * wDes));
  for (const l of lids) l.rotation.x = lidRot;
  for (const b of brows) b.m.position.y = b.y + 0.035 * o + 0.05 * (w1 + w2 + wFF) - 0.03 * wDes;
  blob.position.set(P.x, 0.012, P.z); blob.scale.setScalar(1 / (1 + 0.45 * y)); blob.material.opacity = 1 / (1 + 0.8 * y);
  // borla y bufanda
  tas.rotation.z = 0.12 * Math.sin(t * 3.1) + clamp(vel * 0.08, -0.6, 0.6) + 0.15 * Math.sin(ph) * walk; tas.rotation.x = 0.1 * Math.sin(t * 2.3);
  tail.rotation.z = 0.08 * Math.sin(t * 2.5) - clamp(vel * 0.04, -0.3, 0.3) - 0.12 * Math.sin(ph) * walk; tail.rotation.x = -0.12 + 0.07 * Math.sin(t * 1.9);
  // confeti
  const ct = a - (fe + 0.35);
  for (const p of conf) {
    p.m.visible = ct > 0;
    if (ct > 0) {
      let px = 0, py = 3.0, pz = 0.4, vy = p.vy; const dt = 1 / 60, n = Math.floor(ct / dt);
      for (let i = 0; i < n; i++) { vy = Math.max(vy - 7 * dt, -1.1); px += p.vx * dt * Math.exp(-i * dt * 1.2); py += vy * dt; pz += p.vz * dt * Math.exp(-i * dt * 1.2); }
      p.m.position.set(SPOT.D[0] + px + 0.08 * Math.sin(ct * 5 + p.rx), Math.max(py, 0.02), SPOT.D[1] + pz);
      p.m.rotation.set(p.rx + ct * 6, p.ry + ct * 4, p.rz + ct * 5);
    }
  }
  // ambiente
  for (const b of bulbs) { const k = 0.5 + 0.5 * Math.sin(t * b.sp + b.ph); b.m.material.emissiveIntensity = 1.2 + 1.4 * k; b.s.material.opacity = 0.3 + 0.5 * k; }
  for (const s of starsBg) s.s.material.opacity = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
  for (const b of bokeh) { b.s.position.x = b.x + 0.25 * Math.sin(t * 0.3 + b.ph); b.s.position.y = b.y + 0.15 * Math.sin(t * 0.25 + b.ph); }
  for (const s of stars3d) s.rotation.y = t * 1.2;
  for (let i = 0; i < NS; i++) {
    const s = sd[i], yy = (((s.y - s.v * t) % 9) + 9) % 9 - 0.2;
    sp[3 * i] = s.x + s.a * Math.sin(t * s.f + s.ph); sp[3 * i + 1] = yy; sp[3 * i + 2] = s.z;
  }
  sgeo.attributes.position.needsUpdate = true;
  // cámara: sigue a Lucho con un poquito de retraso y se acerca poco a poco
  const Q = pathAt(a - 0.3), u = smooth(0, 1, t / CFG.total), d = lerp(12.4, 11.2, u);
  camera.position.set(0.72 * Q.x + 0.35 * Math.sin(t * TAU * 0.05 + 0.4), 1.85 + 0.08 * Math.sin(t * 0.7) - 0.04 * sq, d + 0.55 * Q.z);
  camera.lookAt(0.85 * Q.x, 1.5 + y * 0.3, Q.z);
  if (CFG.closeup) { camera.position.set(0.4, 1.9, 6.4); camera.lookAt(0, 1.45, 0); }
  renderer.render(scene, camera);
  return canvas.toDataURL('image/jpeg', 0.92);
};
window.ready = true;
