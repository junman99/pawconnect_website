// Christmas in the park (December only; park.js loads this file in season, so the rest of the year it costs nothing).
// A Lapland winter: thick snow on the ground, snow on every tree, roof, bench and fence, soft blue-grey light, snow falling
// (one draw call, moved by the GPU), reindeer by a log fence, a snowman and a decorated tree, Santa hats on the people
// and dogs, and now and then Santa's sleigh flying over. ?xmas=1 shows it on any date (and ?xmas=0 hides it), for checking.
let chunkPatched = false;
export function addChristmas(T, {scene, garden, phone, reduced, bake, material, ground, paths, keep, people, addBlob, reshadow, looks, relight, loader, SkeletonUtils, tufts, trees = [], words = null, relabel = () => {}}) {
  // ---------- Snow on top of everything: any surface that faces up turns white (one shared shader switch, SNOWY) ----------
  if (!chunkPatched) {
    chunkPatched = true;
    T.ShaderChunk.normal_fragment_maps += `
#ifdef SNOWY
  {
    // Leaves keep more of their green (only the tops of the clumps): SNOWY is how much, SNOW_LO where it starts.
    // SNOW_BASE frosts the whole surface a little, so leaf clumps don't flicker between dark green and white.
    float snowUp = smoothstep(SNOW_LO, SNOW_LO + .5, inverseTransformDirection(normal, viewMatrix).y);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .97, 1.0), SNOW_BASE + snowUp * SNOWY);
  }
#endif`;
  }
  const snowy = new Set();
  const dress = mat => {
    if (mat && !snowy.has(mat) && (mat.isMeshStandardMaterial || mat.isMeshLambertMaterial)) {
      const leafy = mat.alphaTest > 0;
      // Darker, cooler leaves, like spruce under snow, so the white on top stands out.
      if (leafy) mat.color.set('#a3b3a0');
      snowy.add(mat); mat.defines = {...(mat.defines || {}), SNOWY:leafy ? '.5' : '.92', SNOW_LO:leafy ? '.45' : '.3', SNOW_BASE:leafy ? '.22' : '0.0'}; mat.needsUpdate = true;
    }
    return mat;
  };
  // The pavilion's coral roof keeps its colour (it is the PawAI landmark); the pond keeps its water.
  garden.traverse(o => { if (o.isMesh && !keep.has(o.material) && !o.material.flatShading && !ground.includes(o.material) && !paths.includes(o.material)) dress(o.material); });
  // Buried under the snow.
  if (tufts) tufts.visible = false;
  // Soft, cool winter light (the time of day still decides which).
  Object.assign(looks.morning, {sun:'#efe8f2', sunI:2.0, skyTop:'#eef3fb', skyLow:'#8e9ab0', skyI:1.85, fill:.5, exposure:.92});
  Object.assign(looks.day, {sun:'#f8f3ee', sunI:2.15, skyTop:'#f0f5fc', skyLow:'#94a0b4', skyI:1.85, fill:.5, exposure:.93});
  Object.assign(looks.dusk, {sun:'#ffc49a', sunI:1.7, skyTop:'#e4e6f2', skyLow:'#7c86a0', skyI:1.6, fill:.36, exposure:.92});
  relight();
  // The cats are in the snow, not the sun, this month.
  if (words) { words.en.catsTitle = 'Three cats in the snow'; words.zh.catsTitle = '三只猫在雪地里'; relabel(); }

  const parts = [];
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const sphere = new T.SphereGeometry(1, 16, 12);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 16);
  const cone = new T.ConeGeometry(1, 1, 16);
  function shape(geo, mat, parent, x, y, z, sx, sy = sx, sz = sx) {
    const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz);
    o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  }
  // Roughness .81, not the scenery's .8: Christmas pieces bake into their own materials, so the snow shader leaves them as made.
  const m = (color, extras = {}) => material(color, {roughness:.81, ...extras});
  const c = {
    snow:material('#f4f6f8', {roughness:.95}), coal:m('#2b2628'), carrot:m('#e8803a'), stick:m('#6b4e3a'),
    red:material('#c8372f', {roughness:.7}), redDark:material('#a42a26', {roughness:.7}), white:material('#fbf7f0', {roughness:.95}),
    pine:m('#3f6b4a'), pineDark:m('#2f5a3e'), gold:material('#e3b450', {roughness:.35, metalness:.3}), trunk:m('#6b4e3a'),
    brown:m('#8a5a3c'), antler:m('#d9c3a0'), skin:m('#f0c8a8'), cream:m('#fbf1e4'), green:m('#4f7d6f')
  };

  // ---------- The ground: deep snow on the lawns, trodden snow on the paths ----------
  const noiseGLSL = `
        varying vec3 vSnow;
        float snowHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float snowNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(snowHash(i), snowHash(i + vec2(1, 0)), f.x), mix(snowHash(i + vec2(0, 1)), snowHash(i + vec2(1, 1)), f.x), f.y); }`;
  const cover = (mat, body, tag) => {
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnow;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvSnow = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + noiseGLSL)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + body);
    };
    mat.customProgramCacheKey = () => key.call(mat) + tag;
    mat.needsUpdate = true;
  };
  // Lawns: white all over, with soft drifts (a little brighter on top, faintly blue in the hollows).
  for (const mat of ground) cover(mat, `
        float drift = snowNoise(vSnow.xz * .45) * .6 + snowNoise(vSnow.xz * 1.7) * .3 + snowNoise(vSnow.xz * 5.3) * .1;
        diffuseColor.rgb = mix(vec3(.86, .9, .97), vec3(1.0, 1.0, 1.02), smoothstep(.2, .8, drift));`, 'snow');
  // Paths: packed snow, a shade darker and bluer, with a little gravel showing where it is worn.
  for (const mat of paths) cover(mat, `
        float worn = smoothstep(.55, .85, snowNoise(vSnow.xz * 3.1) * .7 + snowNoise(vSnow.xz * 11.0) * .3);
        diffuseColor.rgb = mix(vec3(.66, .69, .77), diffuseColor.rgb * .85, worn * .6);`, 'packed');

  // ---------- Snowman, by the fetch lawn ----------
  const snowman = group(garden, 3.55, .03, .95); snowman.rotation.y = .35;
  shape(sphere, c.snow, snowman, 0, .26, 0, .3, .27, .3);
  shape(sphere, c.snow, snowman, 0, .62, 0, .21, .2, .21);
  shape(sphere, c.snow, snowman, 0, .9, 0, .15);
  for (const x of [-.055, .055]) shape(sphere, c.coal, snowman, x, .94, .135, .022);
  for (let i = 0; i < 5; i++) { const a = (i - 2) * .32; shape(sphere, c.coal, snowman, Math.sin(a) * .1, .86 - Math.cos(a) * .045, Math.cos(a) * .125, .014); }
  for (const y of [.55, .66, .38]) shape(sphere, c.coal, snowman, 0, y, y > .5 ? .2 : .285, .022);
  const nose = shape(cone, c.carrot, snowman, 0, .9, .21, .026, .14, .026); nose.rotation.x = Math.PI / 2;
  // Scarf: a ring round the neck and one end hanging down.
  const scarf = shape(new T.TorusGeometry(1, .38, 8, 20), c.red, snowman, 0, .775, 0, .15, .15, .15); scarf.rotation.x = Math.PI / 2;
  shape(new T.BoxGeometry(1, 1, 1), c.red, snowman, .09, .66, .14, .06, .2, .03).rotation.z = .2;
  // Top hat.
  shape(cylinder, c.coal, snowman, 0, 1.035, 0, .16, .02, .16);
  shape(cylinder, c.coal, snowman, 0, 1.13, 0, .1, .19, .1);
  shape(cylinder, c.red, snowman, 0, 1.065, 0, .102, .035, .102);
  // Stick arms with three twig fingers.
  for (const side of [-1, 1]) {
    const arm = group(snowman, side * .17, .68, 0); arm.rotation.z = side * -1.0;
    shape(cylinder, c.stick, arm, 0, .17, 0, .012, .34, .012);
    for (const k of [-1, 0, 1]) { const f = shape(cylinder, c.stick, arm, k * .02, .36, 0, .007, .08, .007); f.rotation.z = k * .5; }
  }
  // A drift round its base.
  shape(sphere, c.snow, snowman, 0, 0, 0, .46, .06, .46).castShadow = false;
  parts.push(...bake(snowman));

  // ---------- Christmas tree, on the lawn between the pond and the pavilion ----------
  const xtree = group(garden, -.5, .03, -1.35);
  shape(cylinder, c.trunk, xtree, 0, .14, 0, .08, .28, .08);
  const tiers = [[.32, .62, .58], [.7, .52, .5], [1.04, .42, .38], [1.33, .3, .27]];
  for (const [y, h, r] of tiers) {
    shape(cone, c.pine, xtree, 0, y + h / 2, 0, r, h, r);
    shape(sphere, c.snow, xtree, 0, y + h * .72, 0, r * .45, h * .12, r * .45).castShadow = false;   // snow on each tier
  }
  // Baubles: round the tiers in a spiral, red, gold and cream.
  const baubleMats = [c.red, c.gold, c.cream];
  for (let i = 0; i < 18; i++) {
    const tier = tiers[i % 4], t = .25 + ((i * 7) % 5) / 9, a = i * 2.4;
    const r = tier[2] * (1 - t) + .02, y = tier[0] + tier[1] * t;
    shape(sphere, baubleMats[i % 3], xtree, Math.cos(a) * r, y, Math.sin(a) * r, .04);
  }
  // Star on top (two flat cones back to back, five points).
  const star = new T.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? .055 : .13, a = Math.PI / 2 + i * Math.PI / 5; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const starGeo = new T.ExtrudeGeometry(star, {depth:.03, bevelEnabled:true, bevelThickness:.015, bevelSize:.012, bevelSegments:1}); starGeo.center();
  const starMesh = new T.Mesh(starGeo, c.gold); starMesh.position.set(0, 1.74, 0); starMesh.castShadow = true; xtree.add(starMesh);
  // Presents underneath.
  for (const [x, z, s, mat, ribbon] of [[.42, .2, .16, c.red, c.gold], [.25, .44, .12, c.green, c.cream], [-.38, .32, .14, c.cream, c.red], [.05, .5, .1, c.gold, c.red]]) {
    const box = group(xtree, x, s / 2, z); box.rotation.y = x * 2;
    shape(new T.BoxGeometry(1, 1, 1), mat, box, 0, 0, 0, s, s, s);
    shape(new T.BoxGeometry(1, 1, 1), ribbon, box, 0, 0, 0, s * 1.02, s * 1.02, s * .22);
    shape(new T.BoxGeometry(1, 1, 1), ribbon, box, 0, 0, 0, s * .22, s * 1.02, s * 1.02);
  }
  shape(sphere, c.snow, xtree, 0, 0, 0, .7, .05, .7).castShadow = false;
  parts.push(...bake(xtree));
  // Fairy lights: unlit dots, so they still shine in the shade and glow at dusk.
  const lightSpots = [];
  for (let i = 0; i < 26; i++) {
    const u = i / 26, y = .38 + u * 1.25, r = .58 * (1 - (y - .32) / 1.45) + .03, a = i * 2.1;
    lightSpots.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  const fairy = new T.InstancedMesh(new T.SphereGeometry(.022, 6, 4), new T.MeshBasicMaterial({color:'#ffffff'}), lightSpots.length);
  const bulbs = ['#ffe9a8', '#ffcf7a', '#ff9e8a', '#fff6dc'].map(v => new T.Color(v));
  lightSpots.forEach(([x, y, z], i) => { fairy.setMatrixAt(i, new T.Matrix4().makeTranslation(x, y, z)); fairy.setColorAt(i, bulbs[i % 4]); });
  fairy.castShadow = fairy.receiveShadow = false; xtree.add(fairy);
  reshadow();

  // ---------- Snowfall: one cloud of points over the park, each flake moved in the vertex shader ----------
  const count = phone ? 380 : 760;
  const box = {x:26, z:18, h:9};
  const seeds = new Float32Array(count * 4);
  let s = 9127;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) seeds.set([(rnd() - .5) * box.x, rnd() * box.h, (rnd() - .5) * box.z, rnd()], i * 4);
  const flakes = new T.BufferGeometry();
  flakes.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3));
  flakes.setAttribute('aSeed', new T.BufferAttribute(seeds, 4));
  flakes.boundingSphere = new T.Sphere(new T.Vector3(0, box.h / 2, 0), 20);
  const snowUniforms = {uTime:{value:0}, uHalf:{value:400}};
  const snowMaterial = new T.ShaderMaterial({
    uniforms:snowUniforms, transparent:true, depthWrite:false,
    vertexShader:`
      attribute vec4 aSeed;
      uniform float uTime, uHalf;
      varying float vFade;
      void main() {
        float speed = .32 + aSeed.w * .3;
        vec3 p = aSeed.xyz;
        p.y = mod(aSeed.y - uTime * speed, ${box.h.toFixed(1)});
        // Flakes drift side to side as they fall.
        p.x += sin(uTime * .6 + aSeed.w * 40.0) * .35 + uTime * .05;
        p.x = mod(p.x + ${(box.x / 2).toFixed(1)}, ${box.x.toFixed(1)}) - ${(box.x / 2).toFixed(1)};
        p.z += cos(uTime * .45 + aSeed.w * 23.0) * .25;
        vFade = smoothstep(0.0, .35, p.y) * (1.0 - smoothstep(${(box.h - 1.5).toFixed(1)}, ${box.h.toFixed(1)}, p.y));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        // Size in world units, so flakes grow when the camera moves in; never smaller than a couple of pixels.
        gl_PointSize = clamp((.045 + aSeed.w * .045) * projectionMatrix[1][1] * uHalf, 2.2, 22.0);
      }`,
    fragmentShader:`
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, .15, d) * vFade * .9;
        if (a < .01) discard;
        gl_FragColor = vec4(1.0, 1.0, 1.0, a);
      }`
  });
  const snowfall = new T.Points(flakes, snowMaterial);
  snowfall.renderOrder = 2; snowfall.frustumCulled = false;
  scene.add(snowfall);
  const size = new T.Vector2();
  snowfall.onBeforeRender = gl => { gl.getDrawingBufferSize(size); snowUniforms.uHalf.value = size.y / 2; };

  // ---------- Santa's sleigh: crosses the sky every half minute or so ----------
  const sleigh = group(scene); sleigh.scale.setScalar(1.5);
  const team = group(sleigh);
  // Sleigh: body, seat back, curled runners.
  const body = group(team, 0, 0, 0);
  shape(new T.BoxGeometry(1, 1, 1), c.red, body, 0, .1, 0, .34, .16, .62);
  shape(new T.BoxGeometry(1, 1, 1), c.redDark, body, 0, .23, -.26, .34, .22, .1);
  shape(new T.BoxGeometry(1, 1, 1), c.gold, body, 0, .185, .02, .36, .02, .64);
  for (const x of [-.15, .15]) {
    shape(cylinder, c.gold, body, x, -.03, 0, .015, .68, .015).rotation.x = Math.PI / 2;
    const curl = shape(new T.TorusGeometry(1, .2, 6, 12, Math.PI), c.gold, body, x, .03, .34, .06); curl.rotation.y = Math.PI / 2; curl.rotation.z = -Math.PI / 2;
  }
  // Santa: red coat, white trim and beard, hat; a sack of presents behind him.
  shape(sphere, c.red, body, 0, .3, -.12, .12, .15, .11);
  shape(cylinder, c.white, body, 0, .23, -.12, .125, .03, .115);
  shape(sphere, c.skin, body, 0, .47, -.1, .075);
  shape(sphere, c.white, body, 0, .43, -.04, .065, .07, .04);
  shape(cone, c.red, body, 0, .58, -.11, .07, .14, .07).rotation.x = -.35;
  shape(cylinder, c.white, body, 0, .525, -.1, .078, .025, .078);
  shape(sphere, c.white, body, 0, .64, -.15, .025);
  shape(sphere, material('#b98a5b'), body, 0, .3, -.33, .13, .13, .1);
  // Reindeer pulling in pairs, then the reins.
  for (let i = 0; i < 2; i++) for (const x of [-.13, .13]) {
    const d = group(team, x, .05, .7 + i * .42);
    shape(sphere, c.brown, d, 0, .12, 0, .07, .07, .15);
    for (const [lx, lz] of [[-.035, .08], [.035, .08], [-.035, -.08], [.035, -.08]]) shape(cylinder, c.brown, d, lx, .03, lz, .013, .14, .013).rotation.x = lz > 0 ? .7 : -.7;
    const neck = shape(cylinder, c.brown, d, 0, .2, .12, .03, .14, .03); neck.rotation.x = .5;
    shape(sphere, c.brown, d, 0, .27, .17, .045, .045, .065);
    shape(sphere, i === 1 && x < 0 ? material('#e23a2e', {roughness:.3}) : c.coal, d, 0, .265, .235, .016);
    for (const side of [-1, 1]) { const a = shape(cylinder, c.antler, d, side * .03, .34, .15, .008, .1, .008); a.rotation.z = side * -.5; }
  }
  for (const x of [-.13, .13]) shape(cylinder, c.coal, team, x * .7, .2, .5, .006, .55, .006).rotation.x = Math.PI / 2;
  parts.push(...bake(team));
  sleigh.visible = false;
  addBlob(sleigh, .45, {long:2.4, fade:.06});
  const flight = {every:34, length:11, from:new T.Vector3(-16, 3.6, 3.5), to:new T.Vector3(16, 4.4, -4.5)};
  const dir = new T.Vector3().subVectors(flight.to, flight.from).normalize();

  // ---------- Santa hats for the people and dogs (each rides its character's head bone) ----------
  const hatGeo = (() => {
    const pieces = [];
    const paint = (geo, color) => { geo = geo.toNonIndexed(); const col = new T.Color(color), n = geo.attributes.position.count, arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) arr.set([col.r, col.g, col.b], i * 3); geo.setAttribute('color', new T.BufferAttribute(arr, 3)); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color'].includes(k)) geo.deleteAttribute(k); return geo; };
    const top = new T.ConeGeometry(.5, 1.05, 14, 3); top.translate(0, .55, 0);
    // Bend the tip over to one side.
    const p = top.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = Math.max(0, y - .3) / .8; p.setX(i, p.getX(i) + k * k * .45); p.setY(i, y - k * k * .25); }
    top.computeVertexNormals();
    pieces.push(paint(top, '#c8372f'));
    const rim = new T.TorusGeometry(.5, .14, 8, 20); rim.rotateX(Math.PI / 2); rim.translate(0, .04, 0);
    pieces.push(paint(rim, '#fbf7f0'));
    const pom = new T.SphereGeometry(.13, 10, 8); pom.translate(.47, 1.12, 0);
    pieces.push(paint(pom, '#fbf7f0'));
    return pieces;
  })();
  const hatMerged = new T.BufferGeometry();
  {
    let total = 0; for (const g of hatGeo) total += g.attributes.position.count;
    for (const name of ['position', 'normal', 'color']) {
      const out = new Float32Array(total * 3); let at = 0;
      for (const g of hatGeo) { out.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
      hatMerged.setAttribute(name, new T.BufferAttribute(out, 3));
    }
  }
  const hatMaterial = new T.MeshStandardMaterial({vertexColors:true, roughness:.8});
  // [character, hat width, how far the hat sits above the head bone, tilt forward]
  const wearers = [['walker', .2, .2, .15], ['walker2', .19, .19, .15], ['thrower', .2, .2, .15], ['jogger', .2, .2, .15], ['sitter', .2, .2, .1], ['sitter2', .19, .19, .1], ['barista', .2, .2, .1],
    ['dog', .11, .1, .5], ['dog2', .12, .11, .5], ['golden', .12, .11, .5], ['picnicDog', .1, .09, .5]];
  // Winter coats: each person's shirt and bare arms become a puffer jacket (colours in the merged mesh's vertices), and the
  // jacket is pushed out a little so it looks padded; bare legs get dark trousers. Hands and faces stay as they are.
  const coats = {walker:'#2b2a33', walker2:'#4f7d6f', thrower:'#2f4a66', jogger:'#e3a03a', sitter:'#7a2e2a', sitter2:'#d95a48', barista:'#ece3d4'};
  function wearCoat(who, colour) {
    const jacket = new T.Color(colour), legs = new T.Color('#3c3940');
    who.inner.traverse(o => {
      if (!o.isSkinnedMesh) return;
      if (!o.material.vertexColors) { if (o.material.name === 'Shirt') o.material.color.copy(jacket); return; }
      const g = o.geometry, col = g.attributes.color, idx = g.attributes.skinIndex, wt = g.attributes.skinWeight, pos = g.attributes.position, nor = g.attributes.normal;
      const names = o.skeleton.bones.map(b => b.name);
      const main = i => { let best = 0, w = -1; for (let k = 0; k < 4; k++) { const v = wt.getComponent(i, k); if (v > w) { w = v; best = idx.getComponent(i, k); } } return names[best] || ''; };
      const key = i => col.getX(i).toFixed(3) + col.getY(i).toFixed(3) + col.getZ(i).toFixed(3);
      const commonest = test => { const n = new Map(); for (let i = 0; i < col.count; i++) if (test(main(i))) n.set(key(i), (n.get(key(i)) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; };
      const shirt = commonest(b => b === 'Torso'), skin = commonest(b => /Palm|Fingers|MiddleHand/.test(b));
      if (!shirt) return;
      g.computeBoundingBox();
      const puff = (g.boundingBox.max.y - g.boundingBox.min.y) * .012;
      // Push along the normal averaged over every copy of a corner (the mesh is split at seams), so seams stay closed.
      const at = i => pos.getX(i).toFixed(5) + ',' + pos.getY(i).toFixed(5) + ',' + pos.getZ(i).toFixed(5);
      const smooth = new Map();
      for (let i = 0; i < pos.count; i++) { const c = at(i), n = smooth.get(c) || new T.Vector3(); n.x += nor.getX(i); n.y += nor.getY(i); n.z += nor.getZ(i); smooth.set(c, n); }
      for (const n of smooth.values()) n.normalize();
      const out = [];
      for (let i = 0; i < pos.count; i++) out.push(smooth.get(at(i)));
      const moved = [];
      for (let i = 0; i < col.count; i++) {
        const k = key(i), bone = main(i);
        if (k === shirt || (k === skin && /UpperArm|LowerArm|Shoulder/.test(bone))) {
          col.setXYZ(i, jacket.r, jacket.g, jacket.b);
          moved.push(i);
        } else if (k === skin && /UpperLeg|LowerLeg/.test(bone)) col.setXYZ(i, legs.r, legs.g, legs.b);   // no bare legs in the snow
      }
      // Every copy of a jacket corner moves the same way (all copies at that spot are jacket, or the edge stays put).
      const isMoved = new Set(moved), jacketAt = new Set(moved.map(at)), bare = new Set();
      for (let i = 0; i < pos.count; i++) if (!isMoved.has(i) && jacketAt.has(at(i))) bare.add(at(i));
      for (const i of moved) { const c = at(i); if (bare.has(c)) continue; const n = out[i]; pos.setXYZ(i, pos.getX(i) + n.x * puff, pos.getY(i) + n.y * puff, pos.getZ(i) + n.z * puff); }
      col.needsUpdate = pos.needsUpdate = true;
    });
  }
  let hatted = false;
  const tmp = new T.Vector3(), q = new T.Quaternion();
  function wearHats() {
    if (!people.walker || !people.picnicDog) return;
    hatted = true;
    for (const [name, colour] of Object.entries(coats)) if (people[name]) wearCoat(people[name], colour);
    for (const [name, width, lift, tilt] of wearers) {
      const who = people[name]; if (!who) continue;
      const head = who.bone('Head'); if (!head) continue;
      who.holder.updateMatrixWorld(true);
      // Build the hat upright in world space at the head, then hand it to the bone (attach keeps where it is).
      const hat = new T.Mesh(hatMerged, hatMaterial);
      hat.castShadow = false;
      head.getWorldPosition(tmp);
      hat.position.copy(tmp).add(new T.Vector3(0, lift, 0));
      hat.quaternion.copy(who.holder.getWorldQuaternion(q)).multiply(new T.Quaternion().setFromEuler(new T.Euler(tilt, Math.PI / 2, 0)));
      hat.scale.setScalar(width / .5 / 2);
      scene.add(hat);
      head.attach(hat);
    }
  }

  // ---------- Palms give way to snow-laden spruces (the plants loader leaves these spots alone) ----------
  const spruceMats = {needles:m('#2f5a3e'), dark:m('#284d36'), bark:m('#5d4636'), snow:material('#f4f6f8', {roughness:.96})};
  // All spruces bake together (two draw calls in all); a palm right beside the Christmas tree just goes.
  const grove = group(garden);
  for (const item of trees) {
    if (item.kind !== 'palm') continue;
    for (const part of item.parts) part.visible = false;
    item.parts = []; item.kind = 'spruce';
    if (Math.hypot(item.x + .5, item.z + 1.35) < 1.3) continue;
    const h = item.size * 1.1, spruce = group(grove, item.x, .018, item.z);
    spruce.rotation.y = item.x * 3.1;
    shape(cylinder, spruceMats.bark, spruce, 0, h * .08, 0, h * .03, h * .16, h * .03);
    const layers = 6;
    for (let i = 0; i < layers; i++) {
      // Narrow, like a Lapland spruce: each layer of branches droops a little and carries snow on its upper side.
      const t = i / layers, r = h * (.25 - t * .19) * (.92 + ((i * 7 + Math.round(item.x * 10)) % 5) * .04), y = h * (.1 + t * .72), tall = h * .22;
      shape(cone, i % 2 ? spruceMats.dark : spruceMats.needles, spruce, 0, y + tall / 2, 0, r, tall, r);
      shape(cone, spruceMats.snow, spruce, 0, y + tall * .7, 0, r * .72, tall * .42, r * .72).castShadow = false;
    }
  }
  bake(grove);

  // ---------- Reindeer by a log fence (Stag from Quaternius' Ultimate Animated Animals, CC0, recoloured) ----------
  const pen = group(garden, -2.45, .03, -1.05); pen.rotation.y = .15;
  const log = c.trunk;
  for (const x of [-1.05, -.35, .35, 1.05]) { shape(cylinder, log, pen, x, .3, -.45, .035, .6, .035); shape(sphere, c.snow, pen, x, .61, -.45, .045, .025, .045); }
  for (const y of [.2, .38, .54]) {
    const rail = shape(cylinder, log, pen, 0, y, -.42, .028, 2.25, .028); rail.rotation.z = Math.PI / 2;
    const cap = shape(cylinder, c.snow, pen, 0, y + .03, -.42, .03, 2.2, .022); cap.rotation.z = Math.PI / 2; cap.castShadow = false;
  }
  parts.push(...bake(pen));
  const herd = [];
  loader.loadAsync('/assets/home/park/reindeer.glb?v=1').then(gltf => {
    const box = new T.Box3().setFromObject(gltf.scene);
    const colours = {Material:'#8c8178', 'Material.001':'#5a4f48', 'Material.003':'#efe9df', 'Material.010':'#6e625a', 'Material.011':'#2b2628'};
    for (const [x, z, yaw, clip, offset] of [[-3.2, -.55, 1.45, 'idle', 0], [-1.65, -.1, -1.9, 'graze', 1.7]]) {
      const inner = herd.length ? SkeletonUtils.clone(gltf.scene) : gltf.scene;
      inner.traverse(o => {
        if (!o.isMesh) return;
        const antler = o.name.includes('Horn') || (o.parent && o.parent.name.includes('Horn'));
        o.material = new T.MeshStandardMaterial({color:antler ? '#cdbb9c' : colours[o.material.name] || o.material.color, roughness:.85});
        o.castShadow = true; o.frustumCulled = false;
      });
      inner.scale.setScalar(1.3 / (box.max.y - box.min.y));
      const holder = group(scene, x, .03, z); holder.rotation.y = yaw; holder.add(inner);
      const mixer = new T.AnimationMixer(inner);
      const action = mixer.clipAction(gltf.animations.find(a => a.name === clip) || gltf.animations[0]);
      action.time = offset; action.play();
      mixer.update(0);
      herd.push({holder, mixer});
    }
    reshadow();
  }).catch(error => console.warn('No reindeer this time', error));

  return {
    dress,
    // Labels on the map keep clear of the Christmas tree.
    landmark:{base:new T.Vector3(-.5, .03, -1.35), top:new T.Vector3(-.5, 1.85, -1.35)},
    update(seconds, delta = 0) {
      snowUniforms.uTime.value = seconds;
      for (const r of herd) r.mixer.update(delta);
      if (!hatted) wearHats();
      // The sleigh only flies while the park is moving (never under reduced motion).
      const t = (seconds + 12) % flight.every;
      const on = !reduced.matches && t < flight.length;
      sleigh.visible = on;
      if (on) {
        const u = t / flight.length;
        sleigh.position.lerpVectors(flight.from, flight.to, u);
        sleigh.position.y += Math.sin(u * Math.PI) * .6 + Math.sin(seconds * 3) * .05;
        sleigh.rotation.set(Math.sin(seconds * 3) * .04, Math.atan2(dir.x, dir.z), 0);
      }
    },
    parts, sleigh, flight
  };
}
