// Two small 3D scenes in the park's style, built only when their section comes near the screen and drawn only while it is on screen:
// the Pet ID tag (enamel tag on a steel ring under a collar strap; its QR code opens pawconnectsocial.com) and the Explore map
// (a little neighbourhood with map pins for parks, vets and groomers). If WebGL is missing the flat versions stay.
import {tagQR} from '/assets/home/tag-qr.js?v=2';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let threePromise;
const three = () => threePromise ||= Promise.all([import('three'), import('three/addons/environments/RoomEnvironment.js'), import('three/addons/geometries/RoundedBoxGeometry.js')]);

function whenNear(element, build) {
  const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { io.disconnect(); build().catch(error => console.warn('3D scene skipped', error)); } }, {rootMargin: '600px 0px'});
  io.observe(element);
}
// Draws while the stage is on screen and the tab is visible; with reduced motion it draws on demand only.
function loop(stage, renderFrame) {
  let visible = false, frame = 0, last = 0, time = 0;
  const tick = now => {
    const delta = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    if (!reduced.matches) time += delta;
    renderFrame(time, delta);
    frame = visible && !document.hidden && !reduced.matches ? requestAnimationFrame(tick) : 0;
    if (!frame) last = 0;
  };
  const wake = () => { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick); };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }, {threshold: .05}).observe(stage);
  document.addEventListener('visibilitychange', wake);
  return {wake, draw: () => { renderFrame(time, 0); }};
}
function makeRenderer(T, mount) {
  const renderer = new T.WebGLRenderer({antialias: true, alpha: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.className = 'scene-canvas';
  mount.prepend(renderer.domElement);
  return renderer;
}

// ---------- Pet ID tag ----------
const tagStage = document.querySelector('#scan-stage');
if (tagStage) whenNear(tagStage, async () => {
  const [T, {RoomEnvironment}] = await three();
  const mount = tagStage.querySelector('.tag-mount');
  const renderer = makeRenderer(T, mount);
  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .55;
  const camera = new T.PerspectiveCamera(28, 1, .1, 50);
  camera.position.set(0, .2, 10.5);
  const key = new T.DirectionalLight('#ffe3cc', 1.4); key.position.set(-3, 5, 6); scene.add(key);

  // The face: a cream plate with the QR code, drawn on a canvas.
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff4ea'; ctx.fillRect(0, 0, 1024, 1024);
  const n = tagQR.length, cell = 640 / n, ox = 192, oy = 150;
  ctx.fillStyle = '#3b2a25';
  const finder = (x, y) => {
    ctx.beginPath(); ctx.roundRect(ox + x * cell, oy + y * cell, 7 * cell, 7 * cell, cell * 1.8); ctx.fill();
    ctx.fillStyle = '#fff4ea'; ctx.beginPath(); ctx.roundRect(ox + (x + 1) * cell, oy + (y + 1) * cell, 5 * cell, 5 * cell, cell * 1.3); ctx.fill();
    ctx.fillStyle = '#3b2a25'; ctx.beginPath(); ctx.roundRect(ox + (x + 2) * cell, oy + (y + 2) * cell, 3 * cell, 3 * cell, cell * .9); ctx.fill();
  };
  const inFinder = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  tagQR.forEach((row, y) => [...row].forEach((v, x) => {
    // Solid, touching squares (not dots): a phone camera reads them off a screen at an angle.
    if (v === '1' && !inFinder(x, y)) ctx.fillRect(ox + x * cell - .5, oy + y * cell - .5, cell + 1, cell + 1);
  }));
  finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
  ctx.fillStyle = '#be493a'; ctx.font = '700 58px system-ui, -apple-system, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('PawConnect · Pet ID', 512, 900);
  const faceTexture = new T.CanvasTexture(canvas); faceTexture.colorSpace = T.SRGBColorSpace; faceTexture.anisotropy = 8;

  const rounded = (w, h, r) => {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const enamel = new T.MeshPhysicalMaterial({color: '#c9452f', roughness: .34, clearcoat: 1, clearcoatRoughness: .1});
  const steel = new T.MeshStandardMaterial({color: '#d9d6d2', metalness: 1, roughness: .22});
  const pivot = new T.Group(); pivot.position.y = 1.75; scene.add(pivot);
  const tag = new T.Group(); tag.position.y = -2.05; pivot.add(tag);
  const bodyShape = rounded(2.5, 2.5, .62);
  const hole = new T.Path(); hole.absarc(0, 1.0, .13, 0, Math.PI * 2, true); bodyShape.holes.push(hole);
  const body = new T.Mesh(new T.ExtrudeGeometry(bodyShape, {depth: .2, bevelEnabled: true, bevelThickness: .07, bevelSize: .07, bevelSegments: 6, curveSegments: 28}), enamel);
  body.geometry.translate(0, 0, -.1); tag.add(body);
  const faceGeometry = new T.ShapeGeometry(rounded(1.86, 1.86, .4), 16);
  const uv = faceGeometry.attributes.uv, pos = faceGeometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 1.86 + .5, pos.getY(i) / 1.86 + .5);
  const face = new T.Mesh(faceGeometry, new T.MeshPhysicalMaterial({map: faceTexture, roughness: .45, clearcoat: .6, clearcoatRoughness: .2}));
  face.position.set(0, -.12, .175); tag.add(face);
  const eyelet = new T.Mesh(new T.TorusGeometry(.17, .045, 16, 40), steel); eyelet.position.set(0, 1.0, .18); tag.add(eyelet);
  // One split ring links the two: it loops around the collar at the top and runs through the tag's hole at the bottom
  // (its lowest point sits at the hole's centre, so it passes through whatever way it is turned).
  const holeY = tag.position.y + 1.0, strapY = .13, ringR = (strapY + .2 - holeY) / 2;
  const ring = new T.Mesh(new T.TorusGeometry(ringR, .055, 18, 72), steel);
  ring.rotation.y = Math.PI / 2 - .55; ring.position.set(0, holeY + ringR, 0); pivot.add(ring);
  // A light bar that sweeps across the code when the tag is scanned.
  const sweep = new T.Mesh(new T.PlaneGeometry(1.9, .05), new T.MeshBasicMaterial({color: '#ff907f', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false}));
  sweep.position.z = .2; tag.add(sweep);
  // The collar the ring hangs from.
  const strapCurve = new T.CatmullRomCurve3([new T.Vector3(-9, 2.5, -.8), new T.Vector3(-6, 2.3, -.6), new T.Vector3(-2.4, 2.0, -.3), new T.Vector3(0, 1.88, -.1), new T.Vector3(2.4, 2.0, -.3), new T.Vector3(6, 2.3, -.6), new T.Vector3(10, 2.55, -.85)]);
  const strap = new T.Mesh(new T.TubeGeometry(strapCurve, 80, .16, 20, false), new T.MeshStandardMaterial({color: '#4a3029', roughness: .55}));
  strap.scale.set(1, 1, .55); scene.add(strap);
  const stitch = new T.Mesh(new T.TubeGeometry(strapCurve, 80, .012, 6, false), new T.MeshStandardMaterial({color: '#d9b79a', roughness: .8}));
  stitch.position.z = .1; scene.add(stitch);

  let pointerX = 0, pointerY = 0, scanAt = -10;
  tagStage.addEventListener('pointermove', event => { const r = tagStage.getBoundingClientRect(); pointerX = (event.clientX - r.left) / r.width - .5; pointerY = (event.clientY - r.top) / r.height - .5; ctl.wake(); });
  tagStage.addEventListener('pointerleave', () => { pointerX = pointerY = 0; });
  window.addEventListener('pawconnect:scan', () => { scanAt = performance.now() / 1000; ctl.wake(); if (reduced.matches) ctl.draw(); });
  let tilt = {x: 0, y: 0};
  function size() {
    const w = mount.clientWidth, h = mount.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h);
    const narrow = innerWidth < 761;
    camera.position.z = narrow ? 12.5 : 11;
    camera.position.x = narrow ? 0 : 1.35; camera.lookAt(camera.position.x, .2, 0);
    camera.updateProjectionMatrix();
  }
  const ctl = loop(tagStage, (time, delta) => {
    tilt.x += (pointerY * .25 - tilt.x) * Math.min(1, delta * 4);
    tilt.y += (pointerX * .6 - tilt.y) * Math.min(1, delta * 4);
    pivot.rotation.z = reduced.matches ? 0 : .05 * Math.sin(time * 1.2);
    pivot.rotation.y = reduced.matches ? -.25 : -.25 + .18 * Math.sin(time * .45) + tilt.y;
    pivot.rotation.x = tilt.x;
    const k = performance.now() / 1000 - scanAt;
    if (k >= 0 && k < 1.3) { sweep.material.opacity = .9 * Math.sin(Math.PI * k / 1.3); sweep.position.y = .78 - k / 1.3 * 1.75; }
    else sweep.material.opacity = 0;
    renderer.render(scene, camera);
  });
  new ResizeObserver(() => { size(); ctl.draw(); }).observe(mount);
  size(); ctl.draw();
  tagStage.classList.add('has-3d');
});

// ---------- Explore map ----------
const mapStage = document.querySelector('.map-stage');
if (mapStage) whenNear(mapStage, async () => {
  const [T, , {RoundedBoxGeometry}] = await three();
  const mount = mapStage.querySelector('.map-mount');
  const renderer = makeRenderer(T, mount);
  renderer.shadowMap.enabled = true;
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight('#fff6ee', '#c9b8a6', 1.9));
  const sun = new T.DirectionalLight('#ffe0c2', 2.1); sun.position.set(-6, 10, 5); sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left: -22, right: 22, top: 18, bottom: -18}); sun.shadow.mapSize.set(2048, 2048); scene.add(sun);
  const camera = new T.OrthographicCamera(-8, 8, 5, -5, .1, 80);
  const mat = (color, extra = {}) => new T.MeshStandardMaterial({color, roughness: .85, ...extra});
  let seed = 9127;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  const ground = new T.Mesh(new T.PlaneGeometry(140, 110), mat('#efe3d5')); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // Roads (white, like the app's map) on a gently skewed grid, plus one avenue.
  const roads = new T.Group(); scene.add(roads);
  const road = (x1, z1, x2, z2, w) => {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    const r = new T.Mesh(new T.PlaneGeometry(len, w), mat('#fffaf4')); r.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx)); r.position.set((x1 + x2) / 2, .012, (z1 + z2) / 2); r.receiveShadow = true; roads.add(r);
  };
  // A wide neighbourhood, so the camera can pull back to fit any two places without showing an edge.
  const xs = [-33, -28, -23, -18, -13, -7.5, -2.5, 2.5, 7.5, 13, 18, 23, 28, 33], zs = [-23.5, -19, -14.5, -10, -5.5, -1, 3.5, 8, 12.5, 17, 21.5];
  for (const x of xs) road(x - .6, -26, x + .6, 24, x === 2.5 ? .9 : .5);
  for (const z of zs) road(-36, z + .4, 36, z - .4, z === -1 ? .9 : .5);
  road(-26, 20, 24, -21, .7);
  // River.
  const river = new T.CatmullRomCurve3([[-40, 6.6], [-30, 5.8], [-20, 6.2], [-10, 5.4], [-4, 6.4], [3, 5.6], [10, 6.6], [20, 5.8], [30, 6.4], [40, 5.9]].map(([x, z]) => new T.Vector3(x, .02, z)));
  const riverPoints = river.getSpacedPoints(160), rv = [];
  riverPoints.forEach(p => rv.push(p.x, .02, p.z - .9, p.x, .02, p.z + .9));
  const riverGeometry = new T.BufferGeometry(); riverGeometry.setAttribute('position', new T.Float32BufferAttribute(rv, 3));
  const ri = []; for (let i = 0; i < riverPoints.length - 1; i++) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  riverGeometry.setIndex(ri); riverGeometry.computeVertexNormals();
  const water = new T.Mesh(riverGeometry, mat('#b8d9d2', {roughness: .3, side: T.DoubleSide})); water.receiveShadow = true; scene.add(water);
  // Blocks: buildings or parks between the roads.
  const box = new RoundedBoxGeometry(1, 1, 1, 2, .12);
  const buildings = new T.InstancedMesh(box, new T.MeshStandardMaterial({roughness: .8}), 1500);
  const crowns = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), new T.MeshStandardMaterial({roughness: .8}), 1600);
  const tones = ['#fbf3ea', '#f6e3d4', '#f2d6c4', '#fffaf4', '#ead7c7'].map(c => new T.Color(c));
  const greens = ['#8fb07a', '#a3bf8b', '#7c9f6e', '#b5c99b'].map(c => new T.Color(c));
  const parkMat = mat('#cfe2b9');
  const d = new T.Object3D(); let b = 0, c = 0;
  const parks = [[-5, -3.2], [5, 1.2], [-10.2, 1.2], [10.2, -7.7], [0, -7.7], [-20.5, -7.7], [20.5, 10.2], [-25.5, 14.7], [15.5, -16.7], [-10.2, -16.7], [25.5, -3.2], [-30.5, -3.2]];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const x0 = xs[i] + .7, x1 = xs[i + 1] - .7, z0 = zs[j] + .7, z1 = zs[j + 1] - .7;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (Math.abs(cz - 6) < 1.6) continue;
    if (parks.some(([px, pz]) => Math.abs(px - cx) < 1 && Math.abs(pz - cz) < 1)) {
      const g = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), parkMat); g.rotation.x = -Math.PI / 2; g.position.set(cx, .015, cz); g.receiveShadow = true; scene.add(g);
      for (let k = 0; k < 9; k++) {
        const s = .35 + random() * .25; d.position.set(x0 + .4 + random() * (x1 - x0 - .8), .45 + s * .5, z0 + .4 + random() * (z1 - z0 - .8)); d.scale.set(s, s * 1.1, s); d.rotation.set(0, 0, 0); d.updateMatrix();
        crowns.setMatrixAt(c, d.matrix); crowns.setColorAt(c++, greens[k % 4]);
      }
      continue;
    }
    const cols = 2 + Math.floor(random() * 2), rows = 2;
    for (let u = 0; u < cols; u++) for (let v = 0; v < rows; v++) {
      const w = (x1 - x0) / cols - .25, dd = (z1 - z0) / rows - .25, h = .25 + random() ** 2 * 1.4;
      d.position.set(x0 + (u + .5) * (x1 - x0) / cols, h / 2, z0 + (v + .5) * (z1 - z0) / rows); d.scale.set(w, h, dd); d.rotation.set(0, 0, 0); d.updateMatrix();
      buildings.setMatrixAt(b, d.matrix); buildings.setColorAt(b++, tones[Math.floor(random() * tones.length)]);
    }
  }
  buildings.count = b; crowns.count = c;
  for (const inst of [buildings, crowns]) { inst.castShadow = true; inst.receiveShadow = true; scene.add(inst); }
  // Map pins, matched to the labels in the page.
  const kindColor = {parks: '#6f9a5e', vets: '#d95a48', groomers: '#c9863f'};
  const pinHead = new T.SphereGeometry(.34, 24, 18), pinTip = new T.ConeGeometry(.22, .55, 20); pinTip.rotateX(Math.PI); pinTip.translate(0, -.32, 0);
  const dot = new T.CircleGeometry(.13, 20);
  const places = {parks: [[-5, -3.2], [5, 1.2]], vets: [[-2.5, 3.0], [7.5, -3.4]], groomers: [[-8.6, -1.0], [2.5, -5.2]]};
  const labels = [...mapStage.querySelectorAll('.pin')];
  const pins = [];
  for (const [kind, spots] of Object.entries(places)) spots.forEach(([x, z], i) => {
    const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
    const body = new T.Group(); body.position.y = 1.05; g.add(body);
    const m = mat(kindColor[kind], {roughness: .45});
    const head = new T.Mesh(pinHead, m), tip = new T.Mesh(pinTip, m); head.castShadow = tip.castShadow = true; body.add(head, tip);
    const face = new T.Mesh(dot, new T.MeshBasicMaterial({color: '#ffffff'})); face.position.z = .345; body.add(face);
    const disc = new T.Mesh(new T.CircleGeometry(.4, 24), new T.MeshBasicMaterial({color: kindColor[kind], transparent: true, opacity: .25, depthWrite: false})); disc.rotation.x = -Math.PI / 2; disc.position.y = .03; g.add(disc);
    pins.push({kind, g, body, disc, label: labels.filter(l => l.dataset.kind === kind)[i], scale: 0});
  });
  let current = 'parks';
  window.addEventListener('pawconnect:place', event => { current = event.detail; ctl.wake(); if (reduced.matches) ctl.draw(); });
  const offset = new T.Vector3(1.2, 11, 10);
  const v = new T.Vector3();
  // Framing: the active kind's places sit in the part of the map the phone leaves free (left of it on wide screens, above it on phones),
  // with room for their labels, so no pin or label is ever under the phone or cut by the edge. Eases between kinds.
  const view = {left: -8, right: 8, top: 5, bottom: -5, init: false};
  const lookAt = new T.Vector3(-.5, 0, -1);
  function freeRect(w, h) {
    const s = mapStage.getBoundingClientRect(), ph = mapStage.querySelector('.map-phone'), p = ph && ph.getBoundingClientRect();
    if (!p || !p.width) return {left: 0, top: 0, right: w, bottom: h};
    const pl = p.left - s.left, pt = p.top - s.top;
    return pl * h >= pt * w ? {left: 0, top: 0, right: Math.max(120, pl - 6), bottom: h} : {left: 0, top: 0, right: w, bottom: Math.max(120, pt - 6)};
  }
  function wantedView(w, h) {
    camera.position.copy(offset).add(lookAt); camera.lookAt(lookAt); camera.updateMatrixWorld(true);
    const spots = pins.filter((p) => p.kind === current);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of spots) for (const y of [0, 1.75]) {
      v.set(p.g.position.x, y, p.g.position.z).applyMatrix4(camera.matrixWorldInverse);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }
    const r = freeRect(w, h), narrow = w < 560;
    // Room for a label (about 170 px wide, 40 px tall above the pin) and a little air.
    const R = {left: r.left + (narrow ? 70 : 100), right: r.right - (narrow ? 70 : 100), top: r.top + 58, bottom: r.bottom - 22};
    // Never zoom out past the drawn neighbourhood (about 46 units across here), never closer than 9 units tall.
    const upp = Math.min(46 / Math.max(1, w), 34 / Math.max(1, h), Math.max((maxX - minX) / Math.max(40, R.right - R.left), (maxY - minY) / Math.max(40, R.bottom - R.top), 9 / Math.max(1, h)));
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, px = (R.left + R.right) / 2, py = (R.top + R.bottom) / 2;
    const left = cx - px * upp, top = cy + py * upp;
    return {left, right: left + w * upp, top, bottom: top - h * upp};
  }
  function frameCamera(delta = 0) {
    const w = mount.clientWidth, h = mount.clientHeight;
    renderer.setSize(w, h, false);
    const want = wantedView(w, h);
    const k = !view.init || reduced.matches || !delta ? 1 : 1 - Math.exp(-delta * 4);
    for (const key of ['left', 'right', 'top', 'bottom']) view[key] += (want[key] - view[key]) * k;
    view.init = true;
    Object.assign(camera, {left: view.left, right: view.right, top: view.top, bottom: view.bottom});
    camera.position.copy(offset).add(lookAt); camera.lookAt(lookAt); camera.updateProjectionMatrix();
  }
  const ctl = loop(mapStage, (time, delta) => {
    const w = mount.clientWidth, h = mount.clientHeight;
    frameCamera(delta);
    for (const p of pins) {
      const target = p.kind === current ? 1 : 0;
      p.scale += (target - p.scale) * (reduced.matches ? 1 : Math.min(1, delta * 7 || 1));
      p.g.scale.setScalar(Math.max(.001, p.scale));
      p.body.position.y = 1.05 + .08 * Math.sin(time * 2 + p.g.position.x);
      p.body.rotation.y = Math.atan2(camera.position.x - p.g.position.x, camera.position.z - p.g.position.z);
      if (p.label) {
        v.set(p.g.position.x, 1.75, p.g.position.z).project(camera);
        // Keep the whole label inside the map.
        const half = (p.label.offsetWidth || 160) / 2 + 8;
        p.label.style.left = Math.min(w - half, Math.max(half, (v.x + 1) / 2 * w)) + 'px'; p.label.style.top = Math.max((p.label.offsetHeight || 32) + 8, (1 - v.y) / 2 * h) + 'px';
      }
    }
    // A label never touches the phone: one that would is slid to the phone's free side.
    const ph = mapStage.querySelector('.map-phone'), sr = mapStage.getBoundingClientRect(), pr = ph && ph.getBoundingClientRect();
    if (pr && pr.width) for (const p of pins) {
      if (p.kind !== current || !p.label) continue;
      const lw = p.label.offsetWidth, lh = p.label.offsetHeight, lx = parseFloat(p.label.style.left), ly = parseFloat(p.label.style.top);
      const L = {l: lx - lw / 2, r: lx + lw / 2, t: ly - lh, b: ly}, P = {l: pr.left - sr.left - 8, r: pr.right - sr.left + 8, t: pr.top - sr.top - 8, b: pr.bottom - sr.top + 8};
      if (L.r > P.l && L.l < P.r && L.b > P.t && L.t < P.b) {
        if (P.l - lw >= 8) p.label.style.left = (P.l - lw / 2) + 'px'; else p.label.style.top = Math.max(lh + 8, P.t) + 'px';
      }
    }
    // Two labels of the same kind never sit on each other: the lower one moves down until they are clear.
    const shown = pins.filter((p) => p.kind === current && p.label).sort((a, b) => parseFloat(a.label.style.top) - parseFloat(b.label.style.top));
    for (let i = 1; i < shown.length; i++) {
      const a = shown[i - 1].label, b = shown[i].label;
      const ax = parseFloat(a.style.left), bx = parseFloat(b.style.left), ay = parseFloat(a.style.top), by = parseFloat(b.style.top);
      if (Math.abs(ax - bx) < (a.offsetWidth + b.offsetWidth) / 2 + 6 && by - ay < b.offsetHeight + 6) b.style.top = (ay + b.offsetHeight + 6) + 'px';
    }
    renderer.render(scene, camera);
  });
  new ResizeObserver(() => { view.init = false; frameCamera(); ctl.draw(); }).observe(mount);
  frameCamera(); ctl.draw();
  mapStage.classList.add('has-3d');
});
