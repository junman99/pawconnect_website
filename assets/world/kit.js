// Shared 3D kit for the website's worlds (Dec 2026): the home page park's look (lawn, gravel paths, round trees, benches, the coral
// PawAI sparkle) and the places the PawAI page and the guides share: Sunrise Pet Clinic, Mochi's home, the PawAI pavilion.
// One owner for materials, lights, camera framing and model loading, so every page's world looks and moves the same.
// People are CC0 Quaternius models and the cats are CC BY 3.0 (credited on the pages), shared with the home page (/assets/home/park/).
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';

export {T};

export function createWorld(host, {zh = false} = {}) {
  let renderer;
  try { renderer = new T.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'}); }
  catch (e) { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.prepend(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-10, 10, 6, -6, .1, 160);
  const hemi = new T.HemisphereLight('#fff3ea', '#b49a86', 1.75); scene.add(hemi);
  const sun = new T.DirectionalLight('#ffd7ad', 2.6);
  sun.position.set(-10, 9.5, 6.5); sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left: -20, right: 20, top: 16, bottom: -16, near: .5, far: 70});
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .02; sun.shadow.bias = -.0002;
  scene.add(sun);
  const fill = new T.DirectionalLight('#e6eefc', .42); fill.position.set(8, 7, -7); scene.add(fill);

  // ---------- Shapes, materials, textures ----------
  const unitSphere = new T.SphereGeometry(1, 24, 16), unitCylinder = new T.CylinderGeometry(1, 1, 1, 40), unitCapsule = new T.CapsuleGeometry(.5, 1, 6, 12);
  const boxes = new Map();
  const softBox = (r) => { if (!boxes.has(r)) boxes.set(r, new RoundedBoxGeometry(1, 1, 1, 3, r)); return boxes.get(r); };
  const material = (color, extras = {}) => new T.MeshStandardMaterial({color, roughness: .8, ...extras});
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let seed = 9127;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  function grain(base, flecks, count) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) {
      const r = 5 + random() * 27, x = random() * 256, y = random() * 256, w = g.createRadialGradient(x, y, 0, x, y, r);
      w.addColorStop(0, flecks[i % flecks.length] + '30'); w.addColorStop(1, flecks[i % flecks.length] + '00'); g.fillStyle = w; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < count; i++) { const x = random() * 256, y = random() * 256, r = .22 + random() * 1.1; g.fillStyle = flecks[i % flecks.length] + '66'; g.beginPath(); g.ellipse(x, y, r * 1.4, r, random() * 3, 0, Math.PI * 2); g.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = anisotropy; return t;
  }
  function paint(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = anisotropy;
    t.redraw = (fn = draw) => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); fn(g, w, h); t.needsUpdate = true; };
    t.redraw(); return t;
  }
  // The PawConnect pawprint (the same shape as the website's paw icon): four toes in an arc over a soft heart-shaped pad, 64-unit box.
  const PAD = new Path2D('M32 31c6.4 0 12.2 5.2 15.2 11.4 3.1 6.4.3 12.4-6.3 12.4-3.6 0-5.8-1.9-8.9-1.9s-5.3 1.9-8.9 1.9c-6.6 0-9.4-6-6.3-12.4C19.8 36.2 25.6 31 32 31z');
  function drawPaw(g, cx, cy, size, color) {
    const s = size / 64;
    g.save(); g.translate(cx - 32 * s, cy - 35 * s); g.scale(s, s); g.fillStyle = color;
    for (const [x, y, rx, ry, a] of [[14.5, 28, 5.4, 7, -30], [25.5, 16.5, 5.6, 7.4, -10], [38.5, 16.5, 5.6, 7.4, 10], [49.5, 28, 5.4, 7, 30]]) { g.beginPath(); g.ellipse(x, y, rx, ry, a * Math.PI / 180, 0, Math.PI * 2); g.fill(); }
    g.fill(PAD); g.restore();
  }
  const font = (weight, size) => weight + ' ' + size + 'px system-ui, -apple-system, "PingFang SC", sans-serif';
  const rounded = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const turf = grain('#a3ab80', ['#929c71', '#b7b98a', '#9aa274', '#8a9870'], 7600); turf.repeat.set(34, 26);
  const gravel = grain('#ead9bf', ['#f4e7d2', '#d9c3a3', '#e2cfb2', '#cdb797'], 6200);
  const m = {
    slab: material('#e3cfbf'), path: material('#ffffff', {map: gravel}), cream: material('#fbf1e4'), pillar: material('#efe3d6'),
    wood: material('#c0915f', {roughness: .7}), floor: material('#d9b48a', {roughness: .7}), iron: material('#3f3a3d', {roughness: .55}),
    bark: material('#7a6352'), roof: material('#d95a48', {roughness: .6, flatShading: true}), coral: material('#e9705c', {roughness: .45}),
    glass: material('#cfe3e6', {roughness: .15, metalness: .1}), cocoa: material('#5a463f', {roughness: .7}), sofa: material('#d98f7b', {roughness: .9}),
    rug: material('#f3c9b9', {roughness: 1}), white: material('#fbf7f4', {roughness: .45}), pot: material('#c7765a'), stone: material('#dcd2c6'),
    peach: material('#ffd9cc', {roughness: .7}), lawn: material('#97a274'),
    leaves: ['#6f8c66', '#87a173', '#a0b486', '#7b9a6f', '#b4c294'].map((c) => material(c)),
    flowers: ['#e9705c', '#ffb7a8', '#fff1dc', '#f2c14e', '#ffe1d9'].map((c) => material(c, {roughness: .7})),
  };
  function mesh(geo, mat, parent, x = 0, y = 0, z = 0) { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }
  const shape = (geo, mat, parent, x, y, z, sx, sy, sz) => { const o = mesh(geo, mat, parent, x, y, z); o.scale.set(sx, sy, sz); return o; };
  const ball = (...a) => shape(unitSphere, ...a), drum = (...a) => shape(unitCylinder, ...a), capsule = (...a) => shape(unitCapsule, ...a);
  const block = (mat, parent, x, y, z, sx, sy, sz, r = .2) => shape(softBox(r), mat, parent, x, y, z, sx, sy, sz);
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const label = (texture, parent, x, y, z, w, h, ry = 0) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({map: texture, roughness: .7, transparent: true})); p.position.set(x, y, z); p.rotation.y = ry; parent.add(p); return p; };

  // ---------- Ground: an edge-to-edge lawn, gravel paths, round trees and woods ----------
  const lawn = mesh(new T.PlaneGeometry(130, 96), material('#ffffff', {map: turf}), scene, 0, 0, 0); lawn.rotation.x = -Math.PI / 2; lawn.castShadow = false;
  const pathSamples = [];
  function path(points, width = .95, closed = false) {
    const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, .02, z)), closed, 'centripetal');
    const pos = [], idx = [], uv = [], n = Math.max(60, Math.round(curve.getLength() * 12));
    for (let i = 0; i <= n; i++) {
      const f = i / n, p = curve.getPointAt(f % 1 || (closed ? 0 : f)), t = curve.getTangentAt(Math.min(f, .9999)), side = new T.Vector3(-t.z, 0, t.x).normalize().multiplyScalar(width / 2);
      pathSamples.push([p.x, p.z, width]);
      pos.push(p.x + side.x, .025, p.z + side.z, p.x - side.x, .025, p.z - side.z); uv.push(f * curve.getLength() / 2, 0, f * curve.getLength() / 2, 1);
      if (i) { const a = 2 * i; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const p = new T.Mesh(g, m.path); p.receiveShadow = true; scene.add(p);
    return curve;
  }
  function stepping(x, z0, z1) { for (let z = z0; z > z1; z -= .22) block(m.stone, scene, x + (random() - .5) * .06, .03, z, .42, .03, .14, .3); }
  // Every tree, wood and flower bed is noted, so real plant models can replace the simple shapes once they load (dressPlants).
  const planted = {trees: [], woods: [], beds: []};
  function tree(x, z, size = 1) {
    const g = group(scene, x, .02, z); g.scale.setScalar(size);
    planted.trees.push({g, x, z, size});
    capsule(m.bark, g, 0, .45, 0, .12, .57, .12);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI * 2 / 8, r = .3 + random() * .22, c = .27 + random() * .17; ball(m.leaves[(((i + Math.round(x * 3)) % 5) + 5) % 5], g, r * Math.cos(a), .88 + random() * .5, r * Math.sin(a), c, c * (1 + random() * .35), c); }
    ball(m.leaves[2], g, -.08, 1.36, .04, .35, .42, .35);
    return g;
  }
  const nearPath = (x, z, pad) => pathSamples.some(([px, pz, w]) => (px - x) ** 2 + (pz - z) ** 2 < (w + pad) ** 2);
  // Woods outside an open ellipse, kept off the given sites ([x, z, radius]) and every path.
  function woods(rx, rz, cx, cz, sites, count = 380) {
    const spots = [], d = new T.Object3D();
    for (let i = 0; i < 12000 && spots.length < count; i++) {
      const x = (random() - .5) * 84, z = (random() - .5) * 62;
      if (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 < 1) continue;
      if (sites.some(([sx, sz, r]) => (sx - x) ** 2 + (sz - z) ** 2 < (r + .2) ** 2) || nearPath(x, z, .2)) continue;
      if (spots.some(([sx, sz]) => (sx - x) ** 2 + (sz - z) ** 2 < 2.1)) continue;
      spots.push([x, z, .85 + random() * .55]);
    }
    const trunks = new T.InstancedMesh(unitCapsule, m.bark, spots.length), crowns = new T.InstancedMesh(unitSphere, new T.MeshStandardMaterial({roughness: .8}), spots.length * 5);
    const shade = ['#6f8c66', '#87a173', '#a0b486', '#7b9a6f', '#b4c294'].map((c) => new T.Color(c));
    let c = 0;
    spots.forEach(([x, z, s], i) => {
      d.position.set(x, .45 * s, z); d.scale.set(.12 * s, .57 * s, .12 * s); d.updateMatrix(); trunks.setMatrixAt(i, d.matrix);
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * Math.PI * 2 + random(), r = k === 4 ? 0 : (.28 + random() * .2) * s, cr = (k === 4 ? .42 : .32 + random() * .14) * s;
        d.position.set(x + Math.cos(a) * r, (k === 4 ? 1.35 : 1 + random() * .35) * s, z + Math.sin(a) * r); d.scale.set(cr, cr * 1.15, cr); d.updateMatrix();
        crowns.setMatrixAt(c, d.matrix); crowns.setColorAt(c++, shade[(i + k) % 5]);
      }
    });
    for (const inst of [trunks, crowns]) { inst.castShadow = inst.receiveShadow = true; scene.add(inst); }
    planted.woods.push({spots, trunks, crowns});
  }
  function bed(x, z, n = 9) {
    const g = group(scene);
    for (let i = 0; i < n; i++) { const a = random() * 6.3, r = random() * .42; ball(i % 3 ? m.leaves[i % 5] : m.flowers[i % 5], g, x + Math.cos(a) * r, .1, z + Math.sin(a) * r * .7, .1, .09, .1); }
    planted.beds.push({g, x, z});
  }
  function bench(parent, x, z, rotation, s = 1.15) {
    const b = group(parent, x, .03, z); b.rotation.y = rotation; b.scale.setScalar(s);
    // Seat .31 deep (front edge at z .155): shallower than a sitter's thigh, so the knees clear the front and the shins hang in front of it.
    for (const lx of [-.55, .55]) { block(m.iron, b, lx, .19, 0, .07, .38, .34, .3); const back = block(m.iron, b, lx, .5, -.15, .06, .5, .06, .4); back.rotation.x = -.12; }
    for (const lz of [-.12, -.04, .04, .12]) block(m.wood, b, 0, .36, lz, 1.24, .04, .07, .35);
    for (const y of [.52, .64]) { const slat = block(m.wood, b, 0, y, -.17 + (y - .52) * -.15, 1.24, .085, .035, .35); slat.rotation.x = -.12; }
    return b;
  }
  function lamp(x, z) { drum(m.iron, scene, x, .6, z, .032, 1.2, .032); drum(m.iron, scene, x, .06, z, .08, .1, .08); ball(m.pillar, scene, x, 1.24, z, .085, .095, .085); }
  function signTexture(text, {w = 1024, h = 180, icon = 'paw', bg = '#fff8f4', ink = '#29262d', size = 84} = {}) {
    return paint(w, h, (g) => {
      g.fillStyle = bg; rounded(g, 0, 0, w, h, h * .22); g.fill();
      let x = 60;
      if (icon === 'paw') {
        g.fillStyle = '#d95a48'; g.beginPath(); g.arc(96, h / 2, 56, 0, Math.PI * 2); g.fill();
        drawPaw(g, 96, h / 2 + 2, 76, bg);
        x = 176;
      }
      g.fillStyle = ink; g.font = font(800, size); g.textBaseline = 'middle'; g.fillText(text, x, h / 2 + 4);
    });
  }

  // ---------- Sunrise Pet Clinic (front faces +z, a side sign faces +x) ----------
  function clinic(x, z) {
    const c = group(scene, x, 0, z);
    block(m.slab, c, 0, .05, .25, 4.1, .1, 3.2, .25);
    block(m.cream, c, 0, 1.05, 0, 3.4, 1.9, 2.2, .12);
    block(m.roof, c, 0, 1.97, 0, 3.66, .14, 2.46, .1);
    block(m.pillar, c, 0, 2.09, 0, 3.6, .12, 2.4, .1);
    block(m.glass, c, 0, .7, 1.11, .74, 1.2, .06, .05);
    block(m.white, c, 0, 1.32, 1.12, .86, .07, .08, .03);
    const awning = block(m.coral, c, 0, 1.5, 1.38, 1.3, .07, .56, .06); awning.rotation.x = .28;
    for (const sx of [-1.15, 1.15]) { block(m.glass, c, sx, 1.1, 1.11, .8, .6, .05, .05); block(m.white, c, sx, .77, 1.14, .9, .06, .1, .03); }
    for (const sz of [-.5, .5]) block(m.glass, c, 1.71, 1.1, sz, .05, .6, .7, .05);
    const sign = signTexture('Sunrise Pet Clinic');
    label(sign, c, 0, 1.73, 1.111, 2.5, .44);
    label(sign, c, 1.711, 1.73, 0, 1.9, .335, Math.PI / 2);
    for (const sx of [-.95, .95]) { drum(m.pot, c, sx, .24, 1.55, .2, .3, .2); ball(m.leaves[1], c, sx, .55, 1.55, .26, .3, .26); }
    bench(c, -1.4, 1.75, 0);
    return c;
  }

  // ---------- Mochi's home: a cut-away room (open to +z and +x), sofa, plant, wall calendar, the scale ----------
  function home(x, z) {
    const h = group(scene, x, 0, z);
    block(m.floor, h, 0, .07, 0, 4.4, .14, 3.2, .06);
    block(m.cream, h, 0, 1.1, -1.53, 4.4, 2.06, .14, .05);
    block(m.cream, h, -2.13, 1.1, 0, .14, 2.06, 3.2, .05);
    block(m.white, h, 0, 2.15, -1.53, 4.46, .06, .2, .03);
    block(m.white, h, -2.13, 2.15, 0, .2, .06, 3.26, .03);
    block(m.white, h, -.85, 1.3, -1.45, 1.36, .96, .05, .03); block(m.glass, h, -.85, 1.3, -1.42, 1.2, .8, .03, .02);
    block(m.white, h, -.85, 1.3, -1.4, .04, .8, .03, .01);
    drum(m.rug, h, .45, .15, .35, 1.25, .02, .9);
    block(m.sofa, h, -1.25, .36, -1.0, 1.5, .34, .66, .14); block(m.sofa, h, -1.25, .66, -1.28, 1.5, .5, .2, .1);
    for (const sx of [-2.0, -.5]) block(m.sofa, h, sx, .5, -1.0, .18, .44, .66, .08);
    block(m.rug, h, -1.45, .6, -1.05, .4, .26, .1, .08);
    drum(m.pot, h, 1.75, .35, -1.15, .2, .42, .2); for (let i = 0; i < 6; i++) ball(m.leaves[i % 5], h, 1.75 + Math.cos(i) * .16, .78 + (i % 3) * .14, -1.15 + Math.sin(i) * .16, .17, .2, .17);
    drum(m.wood, h, 1.55, .32, -.4, .26, .04, .26); drum(m.wood, h, 1.55, .2, -.4, .03, .25, .03);
    const calendar = paint(400, 460, (g, w) => {
      g.fillStyle = '#fffdfb'; rounded(g, 0, 0, w, 460, 26); g.fill();
      g.fillStyle = '#d95a48'; rounded(g, 0, 0, w, 110, 26); g.fill(); g.fillRect(0, 60, w, 50);
      g.fillStyle = '#fff8f4'; g.font = font(800, 52); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(zh ? '12 月' : 'DEC', w / 2, 58);
      g.fillStyle = '#29262d'; g.font = font(800, 230); g.fillText('3', w / 2, 270);
      g.strokeStyle = '#e9705c'; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, 272, 128, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#be493a'; g.font = font(700, 40); g.fillText('10:00', w / 2, 420);
    });
    block(m.white, h, 1.0, 1.36, -1.44, .66, .76, .05, .02);
    label(calendar, h, 1.0, 1.36, -1.41, .6, .69);
    const scale = group(h, .45, .15, .45);
    block(m.white, scale, 0, .06, 0, .78, .12, .6, .05);
    block(m.cocoa, scale, 0, .125, -.04, .66, .02, .44, .01);
    let shown = '4.20';
    const display = paint(256, 72, (g, w, hh) => { g.fillStyle = '#2b211e'; rounded(g, 0, 0, w, hh, 10); g.fill(); g.fillStyle = '#ff9a8b'; g.font = font(700, 46); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(shown + ' kg', w / 2, hh / 2 + 2); });
    label(display, scale, .16, .06, .302, .4, .11);
    label(display, scale, .392, .06, -.08, .4, .11, Math.PI / 2);
    return {group: h, setWeight(v) { if (v !== shown) { shown = v; display.redraw(); } }};
  }

  // ---------- The PawAI pavilion and the sparkle in front of it ----------
  function sparkleGeometry(size) {
    const s = new T.Shape(), k = .16;
    s.moveTo(0, 1); s.quadraticCurveTo(k, k, 1, 0); s.quadraticCurveTo(k, -k, 0, -1); s.quadraticCurveTo(-k, -k, -1, 0); s.quadraticCurveTo(-k, k, 0, 1);
    const g = new T.ExtrudeGeometry(s, {depth: .22, bevelEnabled: true, bevelThickness: .09, bevelSize: .07, bevelSegments: 4, curveSegments: 18}); g.center(); g.scale(size, size, size); return g;
  }
  const glowTexture = paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ff907fcc'); r.addColorStop(1, '#ff907f00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  function pavilion(x, z, s = 1.1) {
    const p = group(scene, x, 0, z); p.scale.setScalar(s);
    block(m.pillar, p, 0, .05, 0, 2.15, .1, 1.55, .3);
    for (const px of [-.86, .86]) for (const pz of [-.6, .6]) block(m.pillar, p, px, .7, pz, .11, 1.3, .11, .4);
    const roofGeometry = new T.ConeGeometry(1, 1, 4, 1); roofGeometry.rotateY(Math.PI / 4); roofGeometry.translate(0, .5, 0);
    const roof = mesh(roofGeometry, m.roof, p, 0, 1.33, 0); roof.scale.set(1.75, .62, 1.3);
    block(m.pillar, p, 0, 1.33, 0, 2.3, .07, 1.7, .3);
    ball(m.pillar, p, 0, 1.98, 0, .07, .07, .07);
    bench(p, 0, -.1, 0, .8);
    return p;
  }
  function sparkle(x, z, size = .68) {
    const s = group(scene, x, 0, z);
    drum(m.pillar, s, 0, .1, 0, .34, .2, .34);
    const glow = new T.Mesh(new T.PlaneGeometry(3.2, 3.2), new T.MeshBasicMaterial({map: glowTexture, transparent: true, depthWrite: false})); glow.rotation.x = -Math.PI / 2; glow.position.y = .03; s.add(glow);
    const mat = new T.MeshStandardMaterial({color: '#e9705c', roughness: .38, emissive: '#7a1f10', emissiveIntensity: .25});
    const body = group(s, 0, 1.05, 0);
    mesh(sparkleGeometry(size), mat, body);
    mesh(sparkleGeometry(size * .35), material('#ff907f', {roughness: .4}), body, size * .85, size * .8, .03);
    return {group: s, body, mat, glow};
  }

  // ---------- People and animals ----------
  const mixers = [];
  // Models are meshopt-compressed (decoded with WebAssembly). A page that allows no WebAssembly (the business page, which hosts sign-in)
  // says so with <meta name="pc-raw-models"> and loads the same models uncompressed instead.
  const raw = !!document.querySelector('meta[name="pc-raw-models"]');
  const loaderReady = raw ? Promise.resolve(new GLTFLoader())
    : import('three/addons/libs/meshopt_decoder.module.js').then(({MeshoptDecoder}) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
  const loadModel = (name) => loaderReady.then((loader) => loader.loadAsync('/assets/home/park/' + (raw ? 'raw/' : '') + name + '.glb'));
  // A person or animal: scaled to height, recoloured by material name, playing a clip. The first use of a model takes the original;
  // later uses clone it (each model is measured once, on the original, before any clone exists).
  function figure(gltf, height, x, z, yaw, clip, colors = {}) {
    if (!gltf.userData.box) { gltf.userData.box = new T.Box3().setFromObject(gltf.scene); gltf.userData.used = false; }
    const b = gltf.userData.box, s = height / (b.max.y - b.min.y);
    const inner = gltf.userData.used ? cloneSkinned(gltf.scene) : gltf.scene; gltf.userData.used = true;
    inner.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const name = o.material.name; o.material = new T.MeshStandardMaterial({color: colors[name] || o.material.color, map: o.material.map, roughness: .78}); o.material.name = name; } });
    inner.scale.setScalar(s); inner.position.y = -b.min.y * s;
    const holder = group(scene, x, .03, z); holder.rotation.y = yaw; holder.add(inner);
    const mixer = new T.AnimationMixer(inner); mixers.push(mixer);
    const actions = Object.fromEntries(gltf.animations.map((a) => [a.name, mixer.clipAction(a)]));
    const first = actions[clip] || Object.values(actions)[0];
    if (first) first.play();
    return {holder, actions, mixer};
  }

  // ---------- Real plants: the home page park's tree, bush and flower models replace the round shapes once they load ----------
  // Pages draw only when something changes, so they pass a redraw for when the plants arrive (whenPlanted).
  const plantedHooks = [];
  let plantsDone = false;
  const whenPlanted = (fn) => { if (plantsDone) fn(); else plantedHooks.push(fn); };
  async function dressPlants() {
    if (raw) return;   // no WebAssembly for the compressed models on this page: keep the simple shapes
    const [{loadPlants, snapshot, cards}, loader] = await Promise.all([import('./plants.js?v=6'), loaderReady]);
    const plants = await loadPlants(T, loader);
    const {parts, materialFor} = plants;
    // The town is lit brighter than the home page park: deepen the leaves to keep its sage greens.
    for (const key of ['NormalTree_Leaves', 'MapleTree_Leaves', 'Bush_Leaves']) materialFor(key).color.set('#c9d1b8');
    const d = new T.Object3D();
    const instances = (name, list, shadow = true) => {
      if (!list.length) return;
      for (const {geometry, key} of parts[name]) {
        const inst = new T.InstancedMesh(geometry, materialFor(key), list.length);
        list.forEach(([x, y, z, s, yaw], k) => { d.position.set(x, y, z); d.rotation.set(0, yaw, 0); d.scale.setScalar(s); d.updateMatrix(); inst.setMatrixAt(k, d.matrix); });
        inst.castShadow = shadow; inst.receiveShadow = true; scene.add(inst);
      }
    };
    // Trees near the action: real models (a leafy tree, every third one a maple).
    const near = {NormalTree_5: [], MapleTree_4: []};
    planted.trees.forEach(({g, x, z, size}, i) => {
      const name = i % 3 === 1 ? 'MapleTree_4' : 'NormalTree_5';
      near[name].push([x, .02, z, size * (name === 'MapleTree_4' ? 1.85 : 2.05), random() * 6.3]);
      g.visible = false;
    });
    for (const [name, list] of Object.entries(near)) instances(name, list);
    // Woods: flat pictures of the same trees, always turned to the camera. The round shapes stay as shadow casters only.
    if (planted.woods.length) {
      const quaternion = view.init ? camera.quaternion.clone() : new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(offsetFor(0, 40), new T.Vector3(), up));
      const pictures = ['NormalTree_5', 'MapleTree_4'].map((name) => snapshot(T, {renderer, plants, name, quaternion, lights: [hemi, sun, fill]}));
      const shade = ['#dfe5d3', '#d3dac4', '#c8d1b8', '#e6e6d2'].map((c) => new T.Color(c));
      const ico = new T.IcosahedronGeometry(1, 1);
      const shadowOnly = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false});
      for (const {spots, trunks, crowns} of planted.woods) {
        for (const [k, picture] of pictures.entries()) {
          const mine = spots.filter((spot, i) => (i % 3 === 1 ? 1 : 0) === k).map(([x, z, s]) => [x, z, s * 2.3]);
          scene.add(cards(T, picture, mine, shade));
        }
        // Still cast the woods' shadows (drawn every frame here), but draw nothing on screen.
        crowns.geometry = ico;
        crowns.material = shadowOnly; trunks.visible = false;   // trunk shadows are lost under the crowns' anyway
      }
    }
    // Flower beds: a few bushes and flower clumps instead of balls.
    const bedPlants = {Bush_Flowers: [], Flower_4_Clump: [], Plant_Flowers: []};
    for (const {g, x, z} of planted.beds) {
      const picks = ['Bush_Flowers', 'Flower_4_Clump', 'Plant_Flowers', 'Flower_4_Clump', 'Plant_Flowers'];   // not Bush_Small_Flowers: it is a long hedge
      for (let k = 0; k < 5; k++) {
        const a = random() * 6.3, r = random() * .38, name = picks[k];
        bedPlants[name].push([x + Math.cos(a) * r, .03, z + Math.sin(a) * r * .7, name.startsWith('Bush') ? .25 + random() * .06 : .22 + random() * .08, random() * 6.3]);
      }
      g.visible = false;
    }
    for (const [name, list] of Object.entries(bedPlants)) instances(name, list);
  }
  dressPlants().catch((error) => console.warn('Kept the simple plants', error)).finally(() => { plantsDone = true; plantedHooks.splice(0).forEach((fn) => fn()); });

  // ---------- Camera: the park's angled orthographic view, framed into a free rectangle of the screen ----------
  const up = new T.Vector3(0, 1, 0), tmp = new T.Vector3();
  const view = {focus: new T.Vector3(), half: 6, cx: 0, cy: 0, azimuth: 0, init: false};
  function offsetFor(azimuth, elevationDeg) {
    const e = T.MathUtils.degToRad(elevationDeg);
    return new T.Vector3(.17 * 19 * Math.cos(e), 19 * Math.sin(e), 19 * Math.cos(e)).applyAxisAngle(up, azimuth);
  }
  // A wide shot: fit these points into rect {left, top, right, bottom} (px) of a width x height screen.
  function fit(points, rect, width, height, azimuth, elevation, slack = 1) {
    camera.position.copy(offsetFor(azimuth, elevation)); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(true);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of points) { tmp.copy(p).applyMatrix4(camera.matrixWorldInverse); minX = Math.min(minX, tmp.x); maxX = Math.max(maxX, tmp.x); minY = Math.min(minY, tmp.y); maxY = Math.max(maxY, tmp.y); }
    const upp = Math.max((maxX - minX) / (rect.right - rect.left), (maxY - minY) / (rect.bottom - rect.top)) * slack;
    return {focus: new T.Vector3(), half: upp * height / 2, azimuth, elevation,
      cx: (minX + maxX) / 2 - ((rect.left + rect.right) / 2 - width / 2) * upp, cy: (minY + maxY) / 2 + ((rect.top + rect.bottom) / 2 - height / 2) * upp};
  }
  // A close shot: the focus point at screen (sx, sy), half the screen height = half world units.
  function close(focus, half, sx, sy, width, height, azimuth, elevation) {
    const upp = half * 2 / height;
    return {focus, half, azimuth, elevation, cx: -(sx - width / 2) * upp, cy: (sy - height / 2) * upp};
  }
  // Ease the camera toward a shot. Returns true while it is still moving.
  function aim(shot, width, height, dt, snap, rate = 2.6) {
    const k = snap || !view.init ? 1 : 1 - Math.exp(-dt * rate);
    view.focus.lerp(shot.focus, k); view.half += (shot.half - view.half) * k; view.cx += (shot.cx - view.cx) * k; view.cy += (shot.cy - view.cy) * k;
    view.azimuth += (shot.azimuth - view.azimuth) * k; view.elevation = (view.elevation ?? shot.elevation) + (shot.elevation - (view.elevation ?? shot.elevation)) * k; view.init = true;
    camera.position.copy(view.focus).add(offsetFor(view.azimuth, view.elevation)); camera.up.set(0, 1, 0); camera.lookAt(view.focus);
    const aspect = width / height;
    camera.left = view.cx - view.half * aspect; camera.right = view.cx + view.half * aspect; camera.top = view.cy + view.half; camera.bottom = view.cy - view.half;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    return Math.abs(shot.half - view.half) > .002 || view.focus.distanceToSquared(shot.focus) > 1e-5 || Math.abs(shot.cx - view.cx) > .002 || Math.abs(shot.azimuth - view.azimuth) > .001;
  }
  function toScreen(point, width, height) { tmp.copy(point).project(camera); return {x: (tmp.x + 1) * width / 2, y: (1 - tmp.y) * height / 2, on: Math.abs(tmp.x) < .97 && tmp.y < .95 && tmp.y > -.95}; }

  return {T, renderer, scene, camera, sun, zh, m, random, material, mesh, shape, ball, drum, capsule, block, group, label, paint, font, rounded, signTexture,
    path, stepping, tree, woods, bed, whenPlanted, bench, lamp, clinic, home, pavilion, sparkle, sparkleGeometry, figure, loadModel, mixers, view, fit, close, aim, toScreen, RoundedBoxGeometry};
}
