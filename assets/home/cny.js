// Chinese New Year in the park (park.js loads this file only around the holiday, so the rest of the year it costs nothing).
// A lion dance by the PawAI pavilion, a dragon dance on the lawn chasing its pearl, red lanterns on the lamp posts and the
// pavilion, mandarin orange trees in pots, firecracker strings, a 福 on the café cart, red and gold clothes for the people
// and little red vests for the dogs. Everything is drawn here (no downloads): moving parts are vertex-coloured meshes,
// repeated ones instanced. ?cny=1 shows it on any date (and ?cny=0 hides it), for checking.
export function addLunarNewYear(T, {scene, garden, phone, reduced, bake, material, mergeGeometries, people, reshadow, lampSpots, words, relabel = () => {}}) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const at = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
    new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
  const sphere = new T.SphereGeometry(1, 14, 10), small = new T.SphereGeometry(1, 8, 6);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 14), cone = new T.ConeGeometry(1, 1, 14), box = new T.BoxGeometry(1, 1, 1);
  // One geometry from many coloured pieces: [geometry, colour, matrix].
  function build(pieces) {
    const list = pieces.map(([geo, colour, m4]) => {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m4);
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name);
      const c = new T.Color(colour), n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new T.BufferAttribute(arr, 3));
      return g;
    });
    const merged = mergeGeometries(list);
    for (const g of list) g.dispose();
    merged.computeBoundingSphere();
    return merged;
  }
  const painted = new T.MeshStandardMaterial({vertexColors:true, roughness:.62});
  const glowing = new T.MeshStandardMaterial({vertexColors:true, roughness:.5, emissive:'#5c0d07'});
  const solid = (geo, parent, mat = painted) => { const o = new T.Mesh(geo, mat); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const RED = '#c8372f', DEEP = '#9e2320', GOLD = '#e6b84a', FUR = '#fbf5ea', INK = '#2b2628', SKIN = '#e0b393';
  const moving = [];

  // ---------- Lion dance: two lions, each two dancers under one costume, by the PawAI pavilion ----------
  function lion(x, z, yaw, main, trim, phase) {
    const root = group(scene, x, .03, z); root.rotation.y = yaw; root.scale.setScalar(1.45);
    const body = group(root);
    solid(build([
      [sphere, main, at(0, .52, -.14, .3, .26, .5)],
      [sphere, trim, at(0, .52, -.38, .306, .266, .07)], [sphere, trim, at(0, .52, .08, .306, .266, .07)],
      [sphere, FUR, at(0, .33, -.14, .32, .05, .5)],
      ...[-.5, -.3, -.1, .1].map(z => [small, FUR, at(0, .76, z - .04, .055, .04, .07)]),
      [sphere, trim, at(0, .62, -.64, .09)], [sphere, FUR, at(0, .66, -.7, .06)]
    ]), body);
    const head = group(body, 0, .62, .38);
    const fur = [];
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; fur.push([small, FUR, at(Math.cos(a) * .25, .06 + Math.sin(a) * .23, .08, .055)]); }
    solid(build([
      [sphere, main, at(0, .06, .04, .26, .24, .24)],
      [sphere, trim, at(0, .06, .15, .22, .2, .11)],
      [sphere, FUR, at(-.09, .13, .25, .062)], [sphere, FUR, at(.09, .13, .25, .062)],
      [small, INK, at(-.09, .13, .305, .03)], [small, INK, at(.09, .13, .305, .03)],
      [sphere, trim, at(-.09, .19, .25, .07, .025, .05)], [sphere, trim, at(.09, .19, .25, .07, .025, .05)],
      [cone, trim, at(0, .32, .07, .04, .13, .04, -.3)],
      [cylinder, '#e8eef2', at(0, .24, .2, .05, .012, .05, 1.25)],
      [cone, main, at(-.19, .27, 0, .05, .1, .03, 0, 0, .4)], [cone, main, at(.19, .27, 0, .05, .1, .03, 0, 0, -.4)],
      [sphere, DEEP, at(0, .03, .3, .05)],
      [sphere, FUR, at(0, -.16, .2, .12, .08, .06)],
      ...fur
    ]), head);
    const jaw = group(head, 0, -.06, .12);
    solid(build([[box, main, at(0, -.04, .08, .3, .06, .22)], [box, FUR, at(0, -.005, .17, .24, .02, .03)], [box, '#e88a8a', at(0, -.01, .07, .16, .02, .12)]]), jaw);
    root.updateMatrixWorld(true);
    // Four legs: gold-furred trousers, white cuffs, black shoes (pivot at the hip).
    const legs = [[-.1, .25], [.1, .25], [-.1, -.45], [.1, -.45]].map(([lx, lz], k) => ({lx, lz, phase:k % 2 ? Math.PI : 0, back:k > 1}));
    const lionObj = {root, body, head, jaw, legs, phase};
    moving.push(lionObj);
    return lionObj;
  }
  const legGeo = build([[cylinder, '#e9c25a', at(0, -.16, 0, .05, .3, .05)], [sphere, FUR, at(0, -.3, 0, .065, .04, .065)], [box, INK, at(0, -.33, .03, .065, .03, .11)]]);
  const lions = [lion(.45, -.55, .45, RED, GOLD, 0), lion(2.45, -.45, -.45, '#e8a93a', RED, 2.1)];
  const lionLegs = new T.InstancedMesh(legGeo, painted, lions.length * 4);
  lionLegs.castShadow = true; lionLegs.frustumCulled = false; scene.add(lionLegs);

  // ---------- Dragon dance: a long dragon on poles, its dancers following the pearl round the lawn ----------
  const route = {cx:-2.15, cz:-.9, rx:1.4, rz:.72};
  // One long body of overlapping rings (so it reads as a single cloth), held up by a pole every third ring.
  const N = 21, K = 1.45, GAP = .2, EVERY = 3;
  const carriers = [0, 1]; for (let i = EVERY; i <= N; i += EVERY) carriers.push(i + 1);
  const segGeo = build([
    [sphere, RED, at(0, 0, 0, .15 * K, .145 * K, .17 * K)], [sphere, GOLD, at(0, -.05 * K, 0, .13 * K, .1 * K, .165 * K)],
    [cone, GOLD, at(0, .155 * K, -.02 * K, .028 * K, .08 * K, .06 * K, -.4)], [sphere, '#3f7a55', at(0, .03 * K, 0, .152 * K, .028 * K, .15 * K)],
    [sphere, FUR, at(0, -.115 * K, 0, .06 * K, .03 * K, .12 * K)]
  ]);
  const segments = new T.InstancedMesh(segGeo, painted, N); segments.castShadow = true; segments.frustumCulled = false; scene.add(segments);
  const poleGeo = build([[cylinder, '#8a5a3c', at(0, .5, 0, .012, 1, .012)]]);
  const poles = new T.InstancedMesh(poleGeo, painted, carriers.length); poles.castShadow = false; poles.frustumCulled = false; scene.add(poles);
  // Dancers: black trousers, yellow top with a red sash, black hair, a little shorter than the park's people.
  const dancerGeo = build([
    [cylinder, INK, at(-.06, .3, 0, .055, .6, .055)], [cylinder, INK, at(.06, .3, 0, .055, .6, .055)],
    [cylinder, '#f2c94c', at(0, .82, 0, .15, .48, .11)], [cylinder, RED, at(0, .62, 0, .155, .06, .115)],
    [sphere, SKIN, at(0, 1.18, 0, .11, .12, .11)], [sphere, INK, at(0, 1.23, -.01, .115, .08, .115)],
    [cylinder, '#f2c94c', at(-.17, .95, .06, .04, .34, .04, -.5)], [cylinder, '#f2c94c', at(.17, .95, .06, .04, .34, .04, -.5)]
  ]);
  const dancers = new T.InstancedMesh(dancerGeo, painted, carriers.length); dancers.castShadow = true; dancers.frustumCulled = false; scene.add(dancers);
  const dragonHead = group(scene); dragonHead.scale.setScalar(K);
  const whisker = (side) => [cylinder, GOLD, at(side * .1, -.04, .3, .008, .3, .008, 1.2, 0, side * .9)];
  solid(build([
    [sphere, RED, at(0, 0, .02, .2, .17, .25)], [sphere, RED, at(0, -.03, .24, .14, .1, .15)],
    [sphere, GOLD, at(0, -.07, .22, .12, .05, .14)],
    [sphere, FUR, at(-.1, .09, .17, .055)], [sphere, FUR, at(.1, .09, .17, .055)], [small, INK, at(-.11, .1, .215, .028)], [small, INK, at(.11, .1, .215, .028)],
    [cone, GOLD, at(-.08, .22, -.08, .025, .2, .025, -.7, 0, .3)], [cone, GOLD, at(.08, .22, -.08, .025, .2, .025, -.7, 0, -.3)],
    [sphere, '#3f7a55', at(0, .12, -.1, .16, .1, .14)], [cone, GOLD, at(0, .2, -.18, .03, .12, .08, -.6)],
    [sphere, FUR, at(0, -.16, .08, .14, .07, .12)],
    whisker(-1), whisker(1), [sphere, DEEP, at(0, -.01, .38, .04)]
  ]), dragonHead);
  // The tail: a gold and green fan.
  const tail = group(scene); tail.scale.setScalar(K);
  solid(build([
    [cone, GOLD, at(0, .04, -.12, .05, .2, .02, -1.9)], [cone, '#3f7a55', at(-.05, .02, -.1, .035, .16, .015, -1.8, 0, .5)], [cone, '#3f7a55', at(.05, .02, -.1, .035, .16, .015, -1.8, 0, -.5)]
  ]), tail);
  const pearl = new T.Mesh(new T.SphereGeometry(.09, 14, 10), new T.MeshStandardMaterial({color:'#fff3d6', emissive:'#c79a3a', emissiveIntensity:.6, roughness:.25}));
  pearl.castShadow = true; scene.add(pearl);

  // ---------- Red lanterns on the lamp posts and under the pavilion roof ----------
  const lanternParts = (arm) => [
    [sphere, RED, at(0, 0, 0, .11, .13, .11)], [cylinder, GOLD, at(0, .125, 0, .05, .03, .05)], [cylinder, GOLD, at(0, -.125, 0, .05, .03, .05)],
    [cone, RED, at(0, -.2, 0, .025, .1, .025, Math.PI)], [cylinder, INK, at(0, .19, 0, .006, .1, .006)],
    ...(arm ? [[cylinder, '#3f3a3d', at(-.08, .24, 0, .01, .17, .01, 0, 0, Math.PI / 2)]] : [])
  ];
  const lampLanterns = new T.InstancedMesh(build(lanternParts(true)), glowing, lampSpots.length);
  lampSpots.forEach(([x, z], i) => lampLanterns.setMatrixAt(i, at(x + .2, .95, z, 1.3)));
  const eaves = [[.44, -2.54], [2.16, -2.54], [.44, -3.74], [2.16, -3.74]];
  const roofLanterns = new T.InstancedMesh(build(lanternParts(false)), glowing, eaves.length);
  eaves.forEach(([x, z], i) => roofLanterns.setMatrixAt(i, at(x, 1.08, z, 1.1)));
  for (const o of [lampLanterns, roofLanterns]) { o.castShadow = true; scene.add(o); }

  // ---------- Mandarin orange trees in red pots, firecracker strings, a 福 on the café cart ----------
  const decor = group(garden);
  const orange = material('#f08a24', {roughness:.5}), leaf = material('#3f6b3a', {roughness:.75}), pot = material('#b3262a', {roughness:.5}), band = material(GOLD, {roughness:.4, metalness:.3});
  const mesh = (geo, mat, parent, m4) => { const o = new T.Mesh(geo, mat); m4.decompose(o.position, o.quaternion, o.scale); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  let s = 31;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (const [x, z] of [[.78, -1.3], [1.82, -1.3], [3.75, -3.35], [5.25, -3.2], [-6.3, -1.25], [-8.0, .55]]) {
    const g = group(decor, x, .03, z);
    mesh(cylinder, pot, g, at(0, .11, 0, .13, .22, .13)); mesh(cylinder, band, g, at(0, .2, 0, .135, .035, .135));
    mesh(sphere, leaf, g, at(0, .42, 0, .2, .22, .2));
    for (let i = 0; i < 16; i++) {
      const a = rnd() * Math.PI * 2, b = rnd() * 1.2 - .25;
      mesh(small, orange, g, at(Math.cos(a) * Math.cos(b) * .2, .42 + Math.sin(b) * .22, Math.sin(a) * Math.cos(b) * .2, .035));
    }
  }
  for (const [x, z] of [[.44, -2.5], [2.16, -2.5]]) {
    const g = group(decor, x, 0, z);
    mesh(sphere, band, g, at(0, 1.2, 0, .045));
    for (let i = 0; i < 12; i++) mesh(cylinder, pot, g, at((i % 2 ? .035 : -.035), 1.13 - i * .05, 0, .016, .06, .016, 0, 0, i % 2 ? .5 : -.5));
    mesh(cone, band, g, at(0, .5, 0, .03, .06, .03, Math.PI));
  }
  bake(decor);
  // 福 (good fortune) on red paper, a diamond with a gold edge, on the cart's front and its side.
  const fu = document.createElement('canvas'); fu.width = fu.height = 256;
  const c2 = fu.getContext('2d');
  c2.translate(128, 128); c2.rotate(Math.PI / 4); c2.fillStyle = '#e6b84a'; c2.fillRect(-88, -88, 176, 176); c2.fillStyle = '#c8372f'; c2.fillRect(-80, -80, 160, 160);
  c2.rotate(-Math.PI / 4); c2.fillStyle = '#2b2025'; c2.font = '700 120px "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC","WenQuanYi Zen Hei",sans-serif';
  c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText('福', 0, 6);
  const fuTex = new T.CanvasTexture(fu); fuTex.colorSpace = T.SRGBColorSpace;
  const fuMat = new T.MeshStandardMaterial({map:fuTex, transparent:true, alphaTest:.5, roughness:.7});
  for (const [x, y, z, ry] of [[4.45 + .04, .42, -3.95 + .29, -.15], [4.45 + .52, .42, -3.95 - .07, -.15 + Math.PI / 2]]) {
    const p = new T.Mesh(new T.PlaneGeometry(.34, .34), fuMat); p.position.set(x, y, z); p.rotation.y = ry; scene.add(p);
  }

  // ---------- Red and gold for the people, little red vests for the dogs ----------
  const outfits = {walker:RED, walker2:GOLD, thrower:DEEP, jogger:'#e0483a', sitter:RED, sitter2:GOLD, barista:RED};
  const vests = ['dog', 'dog2', 'golden', 'picnicDog'];
  function recolour(who, colour, test) {
    const paint = new T.Color(colour);
    who.inner.traverse(o => {
      if (!o.isSkinnedMesh) return;
      if (!o.material.vertexColors) { if (o.material.name === 'Shirt') o.material.color.copy(paint); return; }
      const g = o.geometry, col = g.attributes.color, idx = g.attributes.skinIndex, wt = g.attributes.skinWeight, names = o.skeleton.bones.map(b => b.name);
      const main = i => { let best = 0, w = -1; for (let k = 0; k < 4; k++) { const v = wt.getComponent(i, k); if (v > w) { w = v; best = idx.getComponent(i, k); } } return names[best] || ''; };
      const key = i => col.getX(i).toFixed(3) + col.getY(i).toFixed(3) + col.getZ(i).toFixed(3);
      const count = new Map();
      for (let i = 0; i < col.count; i++) if (test.bone(main(i))) count.set(key(i), (count.get(key(i)) || 0) + 1);
      const target = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!target) return;
      for (let i = 0; i < col.count; i++) if (key(i) === target && test.paint(main(i))) col.setXYZ(i, paint.r, paint.g, paint.b);
      col.needsUpdate = true;
    });
  }
  let dressed = false;
  function dress() {
    if (!people.walker || !people.picnicDog) return;
    dressed = true;
    for (const [name, colour] of Object.entries(outfits)) if (people[name]) recolour(people[name], colour, {bone:b => b === 'Torso', paint:() => true});
    // The dog's coat colour on its middle (not legs, head or tail) becomes a red vest.
    for (const name of vests) if (people[name]) recolour(people[name], RED, {bone:b => /^Torso2?$/.test(b), paint:b => /^(Torso|Torso2|Torso3|Back)$/.test(b)});
  }
  if (words) { words.en.catsTitle = 'Three cats at the festival'; words.zh.catsTitle = '三只猫在逛新年'; relabel(); }
  reshadow();

  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = V(), sc = V(1, 1, 1), up = V(0, 1, 0), fw = V(), tmp = V();
  function pose(seconds) {
    const still = reduced.matches;
    // Lions: a bob, a nod, the jaw snapping; every 9 s the front dancer lifts the head high.
    let li = 0;
    for (const L of lions) {
      const t = seconds + L.phase, rear = still ? 0 : Math.max(0, Math.sin((t % 9) / 9 * Math.PI * 2 - 4.2)) ** 2;
      L.body.position.y = still ? 0 : Math.abs(Math.sin(t * 3.2)) * .04 + rear * .15;
      L.body.rotation.x = -rear * .35;
      L.head.rotation.set(-.25 * Math.sin(t * 2.2) - rear * .3, .45 * Math.sin(t * 1.3), .12 * Math.sin(t * 1.7));
      L.jaw.rotation.x = .3 * (.5 + .5 * Math.sin(t * 5.5));
      L.root.updateMatrixWorld(true);
      for (const leg of L.legs) {
        const swing = still ? 0 : .45 * Math.sin(t * 6.4 + leg.phase + (leg.back ? 1.2 : 0));
        p.set(leg.lx, .34, leg.lz); e.set(swing - (leg.back ? 0 : rear * .4), 0, 0); q.setFromEuler(e);
        m4.compose(p, q, sc); m4.premultiply(leg.back ? L.root.matrixWorld : L.body.matrixWorld);
        lionLegs.setMatrixAt(li++, m4);
      }
    }
    lionLegs.instanceMatrix.needsUpdate = true;
    // Dragon: each part follows the one before it round the oval, rising and falling in a wave.
    const lead = seconds * .32;
    const pointAt = (a, out) => out.set(route.cx + Math.cos(a) * route.rx, 0, route.cz + Math.sin(a) * route.rz);
    const place = (a, i) => {
      pointAt(a, p); pointAt(a + .05, tmp);
      fw.subVectors(tmp, p).normalize();
      const w = still ? 0 : seconds * 2.6, y = 1.55 + .28 * Math.sin(w - i * .42);
      return {x:p.x, z:p.z, y, yaw:Math.atan2(fw.x, fw.z), tilt:-.35 * Math.cos(w - i * .42)};
    };
    const parts = [];
    const thin = i => 1 - Math.pow(Math.max(0, i - 2) / (N - 1), 2) * .55;
    let a = lead;
    for (let i = 0; i <= N + 1; i++) {
      // Rings sit closer together as they thin, so the tail stays one piece.
      if (i === 1) a -= .45; else if (i > 1) a -= GAP * (thin(i - 1) + thin(i)) / 2;
      const pt = place(a, i);
      parts.push(pt);
      // i 0: the pearl; 1: the head; 2..N+1: body rings, thinning toward the tail.
      q.setFromEuler(e.set(i ? pt.tilt : 0, pt.yaw, 0));
      if (i === N + 1) { tail.position.set(pt.x, pt.y, pt.z); tail.rotation.set(pt.tilt, pt.yaw, 0); tail.scale.setScalar(K * thin(i)); }
      if (i >= 2) { const k = thin(i); m4.compose(V(pt.x, pt.y, pt.z), q, sc.set(k, k, k)); segments.setMatrixAt(i - 2, m4); sc.set(1, 1, 1); }
      if (i === 1) { dragonHead.position.set(pt.x, pt.y + .05, pt.z); dragonHead.rotation.set(pt.tilt - .1, pt.yaw, 0); }
      if (i === 0) pearl.position.set(pt.x, 1.75 + .15 * Math.sin(seconds * 4), pt.z);
    }
    carriers.forEach((i, d) => {
      const pt = parts[i];
      // Each dancer walks just to the outside of their pole, holding it at chest height.
      const ground = q.setFromEuler(e.set(0, pt.yaw, 0)), side = V(.14, 0, 0).applyQuaternion(ground);
      const hop = still ? 0 : Math.abs(Math.sin(seconds * 5.2 + i)) * .05;
      m4.compose(V(pt.x + side.x, .03 + hop, pt.z + side.z), ground, sc.set(.92, .92, .92)); dancers.setMatrixAt(d, m4); sc.set(1, 1, 1);
      m4.compose(V(pt.x, .85 + hop, pt.z), new T.Quaternion(), V(1, (i === 0 ? 1.75 : pt.y) - .85 - hop, 1)); poles.setMatrixAt(d, m4);
    });
    for (const o of [segments, dancers, poles]) o.instanceMatrix.needsUpdate = true;
  }
  pose(0);

  return {
    update(seconds) {
      if (!dressed) dress();
      pose(seconds);
    },
    // Labels on the map keep clear of the lion dance.
    landmark:{base:V(1.45, .03, -.3), top:V(1.45, 1.35, -.3), half:1.35}
  };
}
