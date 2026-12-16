// Proper plants for the park: leafy trees, palms, flowering bushes and grass from Quaternius' Ultimate Stylized Nature
// pack (CC0, see /assets/home/park/nature/LICENSE.txt). The park first draws with its simple shapes; this swaps them
// once the models arrive, so a slow connection still sees a whole park.
//
// Phone budget: the 30 trees inside the park are real models; the 260 trees around it are flat pictures of the same
// models, rendered once at load from the park camera's angle (2 triangles each). The old round shapes stay as invisible
// shadow casters (layer 1, seen only by the sun's shadow camera, which draws once).
const BASE = '/assets/home/park/nature/';
const MODELS = ['NormalTree_5', 'MapleTree_4', 'PalmTree_3', 'Bush_Flowers', 'Bush_Small_Flowers', 'Flower_4_Clump', 'Plant_Flowers', 'Grass_Small'];
const TEXTURES = ['NormalTree_Leaves', 'NormalTree_Bark', 'MapleTree_Leaves', 'MapleTree_Bark', 'PalmTree_Leaves', 'PalmTree_Trunk', 'Bush_Leaves', 'Flowers', 'Grass'];
const LEAFY = /Leaves|Flowers|Grass/;

export async function upgradeNature(T, park) {
  const {loader, scene, trees, forest, beds, tufts, wind, sun, hemi, renderer, done} = park;
  // Its own seed, so loading later doesn't shift the park's other random choices.
  let seed = 9127;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const texLoader = new T.TextureLoader();
  const [gltfs, maps] = await Promise.all([
    Promise.all(MODELS.map(name => loader.loadAsync(BASE + name + '.glb'))),
    Promise.all(TEXTURES.map(name => texLoader.loadAsync(BASE + name + '.webp')))
  ]);
  const texture = {};
  TEXTURES.forEach((name, i) => { const t = maps[i]; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; texture[name] = t; });
  // Parts of each model, one per material: [{geometry, key}] where key names its texture.
  const parts = {};
  MODELS.forEach((name, i) => {
    const list = [];
    gltfs[i].scene.updateMatrixWorld(true);
    gltfs[i].scene.traverse(o => {
      if (!o.isMesh) return;
      const key = TEXTURES.find(t => o.material.name.startsWith(t)) || (o.material.name.includes('Bark') ? 'NormalTree_Bark' : 'Bush_Leaves');
      // Compressed models store positions as scaled integers: make plain floats before baking the node's transform in.
      const geometry = new T.BufferGeometry();
      for (const [attr, a] of Object.entries(o.geometry.attributes)) {
        const out = new Float32Array(a.count * a.itemSize);
        for (let v = 0; v < a.count; v++) for (let c = 0; c < a.itemSize; c++) out[v * a.itemSize + c] = a.getComponent(v, c);
        geometry.setAttribute(attr, new T.BufferAttribute(out, a.itemSize));
      }
      if (o.geometry.index) geometry.setIndex(o.geometry.index.clone());
      geometry.applyMatrix4(o.matrixWorld);
      geometry.computeBoundingSphere();
      list.push({geometry, key});
    });
    parts[name] = list;
  });
  const materials = new Map();
  function materialFor(key, mode) {
    const id = key + mode;
    if (!materials.has(id)) {
      const leafy = LEAFY.test(key);
      const mat = new T.MeshStandardMaterial({map:texture[key], roughness:.85, alphaTest:leafy ? .5 : 0, side:leafy ? T.DoubleSide : T.FrontSide});
      if (leafy && mode === 'model') wind.apply(mat, {model:true, lift:.35, strength:.045});
      if (leafy && mode === 'instanced') wind.apply(mat, {instanced:true, strength:key === 'Grass' ? .2 : .03});
      materials.set(id, mat);
    }
    return materials.get(id);
  }

  // ---------- Trees, palms and flowering bushes inside the park: one model each, so a tree can still fade when it hides a subject ----------
  for (const [i, item] of trees.entries()) {
    if (!['tree', 'palm', 'frangipani'].includes(item.kind)) continue;
    const name = item.kind === 'palm' ? 'PalmTree_3' : item.kind === 'frangipani' ? 'Bush_Flowers' : (i % 3 === 1 ? 'MapleTree_4' : 'NormalTree_5');
    const height = item.kind === 'palm' ? item.height * 1.05 : item.kind === 'frangipani' ? item.size * .62 : item.size * (name === 'MapleTree_4' ? 1.6 : 1.8);
    const holder = new T.Group();
    holder.position.set(item.x, .018, item.z); holder.rotation.y = random() * Math.PI * 2; holder.scale.setScalar(height);
    const made = parts[name].map(({geometry, key}) => {
      const mesh = new T.Mesh(geometry, materialFor(key, 'model'));
      mesh.castShadow = mesh.receiveShadow = true;
      holder.add(mesh);
      return mesh;
    });
    holder.updateMatrixWorld(true);
    for (const old of item.parts) old.visible = false;
    item.parts = made;
    scene.add(holder);
  }

  // ---------- The ring of trees around the park: pictures of the models, rendered once ----------
  const view = park.camera;
  const shot = (name, size = 256) => {
    const target = new T.WebGLRenderTarget(size, size, {type:T.HalfFloatType, samples:4});
    target.texture.generateMipmaps = true; target.texture.minFilter = T.LinearMipmapLinearFilter;
    const stage = new T.Scene();
    stage.add(hemi.clone());
    const light = sun.clone(); light.castShadow = false; stage.add(light); stage.add(light.target);
    const model = new T.Group();
    for (const {geometry, key} of parts[name]) model.add(new T.Mesh(geometry, materialFor(key, 'still')));
    stage.add(model);
    // Same direction as the park camera, framed so the trunk's foot sits 10% above the bottom edge.
    const cam = new T.OrthographicCamera(-.8, .8, 1.44, -.16, -10, 10);
    cam.quaternion.copy(view.quaternion); cam.position.set(0, 0, 0);
    const before = renderer.getRenderTarget(), clear = renderer.getClearAlpha();
    renderer.setRenderTarget(target); renderer.setClearAlpha(0); renderer.clear(); renderer.render(stage, cam);
    renderer.setRenderTarget(before); renderer.setClearAlpha(clear);
    return target.texture;
  };
  view.updateMatrixWorld(true);
  const card = new T.PlaneGeometry(1.6, 1.6); card.translate(0, .64, 0);
  const rings = ['NormalTree_5', 'MapleTree_4'].map(name => {
    const mesh = new T.InstancedMesh(card, new T.MeshBasicMaterial({map:shot(name), alphaTest:.5}), forest.spots.length);
    mesh.count = 0; mesh.frustumCulled = false; scene.add(mesh);
    return mesh;
  });
  const shade = ['#ffffff', '#f1f3e6', '#e3e8d4', '#fff8ec'].map(c => new T.Color(c));
  forest.spots.forEach(([x, z, s], i) => {
    const ring = rings[i % 3 === 1 ? 1 : 0];
    ring.userData.spots = ring.userData.spots || [];
    ring.userData.spots.push([x, z, s * 1.9]);
    ring.setColorAt(ring.count++, shade[i % shade.length]);
  });
  const facing = new T.Quaternion(), m4 = new T.Matrix4(), at = new T.Vector3(), size = new T.Vector3();
  function face() {
    if (facing.equals(view.quaternion)) return;
    facing.copy(view.quaternion);
    for (const ring of rings) {
      ring.userData.spots.forEach(([x, z, s], k) => ring.setMatrixAt(k, m4.compose(at.set(x, 0, z), facing, size.setScalar(s))));
      ring.instanceMatrix.needsUpdate = true;
    }
  }
  face();
  for (const o of [forest.trunks, forest.crowns]) o.layers.set(1);
  sun.shadow.camera.layers.enable(1);

  // ---------- Flower beds: bushes and flower clumps instead of balls ----------
  const placed = new Map();
  const put = (name, x, z, scale, yaw) => { if (!placed.has(name)) placed.set(name, []); placed.get(name).push([x, z, scale, yaw]); };
  for (const [bx, bz, rx, rz] of beds.spots) {
    const n = Math.max(3, Math.round(rx * 8));
    for (let k = 0; k < n; k++) {
      const x = bx + (random() - .5) * rx * 1.8, z = bz + (random() - .5) * rz * 1.6;
      const pick = ['Bush_Small_Flowers', 'Flower_4_Clump', 'Plant_Flowers', 'Bush_Flowers', 'Flower_4_Clump'][k % 5];
      put(pick, x, z, pick.startsWith('Bush') ? .3 + random() * .1 : .22 + random() * .08, random() * 6.3);
    }
  }
  // Grass: half as many tufts as before, each a real clump (keeps the old tufts' spots).
  const tuftAt = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3();
  for (let i = 0; i < tufts.count; i += 2) { tufts.getMatrixAt(i, tuftAt); tuftAt.decompose(p, q, sc); put('Grass_Small', p.x, p.z, .1 + sc.x * .06, random() * 6.3); }
  const dummy = new T.Object3D();
  for (const [name, list] of placed) {
    for (const {geometry, key} of parts[name]) {
      const inst = new T.InstancedMesh(geometry, materialFor(key, 'instanced'), list.length);
      list.forEach(([x, z, s, yaw], k) => { dummy.position.set(x, name === 'Grass_Small' ? .015 : .1, z); dummy.rotation.set(0, yaw, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); inst.setMatrixAt(k, dummy.matrix); });
      inst.castShadow = name !== 'Grass_Small'; inst.receiveShadow = true;
      scene.add(inst);
    }
  }
  beds.flowers.visible = beds.leafy.visible = false;
  tufts.visible = false;
  done({face});
}
