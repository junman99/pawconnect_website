// Proper plants for the park: leafy trees, palms, flowering bushes and grass from Quaternius' Ultimate Stylized Nature
// pack (CC0, see /assets/home/park/nature/LICENSE.txt). The park first draws with its simple shapes; this swaps them
// once the models arrive, so a slow connection still sees a whole park.
//
// Phone budget: the 30 trees inside the park are real models; the 260 trees around it are flat pictures of the same
// models, rendered once at load from the park camera's angle (2 triangles each). The old round shapes stay as invisible
// shadow casters (layer 1: park.js draws the shadow map, once, in a pass that sees that layer).
import {loadPlants, snapshot, cards} from '/assets/world/plants.js?v=7';

export async function upgradeNature(T, park) {
  const {loader, scene, trees, forest, beds, tufts, pebbles, pond, wind, sun, hemi, renderer, done} = park;
  // Its own seed, so loading later doesn't shift the park's other random choices.
  let seed = 9127;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const plants = await loadPlants(T, loader, {wind});
  // In December the park dresses every plant in snow (xmas.js) before their pictures are drawn.
  if (park.dress) { const base = plants.materialFor; plants.materialFor = (...args) => park.dress(base(...args)); }
  const {parts, materialFor} = plants;

  // ---------- Trees, palms and flowering bushes inside the park: one model each, so a tree can still fade when it hides a subject ----------
  // In the wide view they are drawn as pictures too (the same angle, so they look the same, at a fraction of the cost);
  // the models come in when the camera moves in close. The models always cast the (static) shadows.
  const nearModels = [], nearSpots = {};
  for (const [i, item] of trees.entries()) {
    if (!['tree', 'palm', 'frangipani'].includes(item.kind)) continue;   // (in December palms are spruces: kind 'spruce')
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
    nearModels.push(...made);
    (nearSpots[name] = nearSpots[name] || []).push([item.x, item.z, height]);
    for (const old of item.parts) old.visible = false;
    item.parts = made;
    scene.add(holder);
  }

  // ---------- The ring of trees around the park: pictures of the models, rendered once ----------
  park.camera.updateMatrixWorld(true);
  const shade = ['#ffffff', '#f1f3e6', '#e3e8d4', '#fff8ec'].map(c => new T.Color(c));
  const pictures = {};
  const picture = name => pictures[name] || (pictures[name] = snapshot(T, {renderer, plants, name, quaternion:park.camera.quaternion, lights:[hemi, sun]}));
  const nearCards = Object.entries(nearSpots).map(([name, spots]) => { const mesh = cards(T, picture(name), spots, [], {wind, strength:.03}); scene.add(mesh); return mesh; });
  let close = null;
  const detail = on => {
    if (on === close) return;
    close = on;
    for (const mesh of nearModels) mesh.layers.set(on ? 0 : 1);
    for (const mesh of nearCards) mesh.visible = !on;
  };
  detail(false);
  for (const [k, name] of ['NormalTree_5', 'MapleTree_4'].entries()) {
    const texture = picture(name);
    const spots = forest.spots.filter((spot, i) => (i % 3 === 1 ? 1 : 0) === k).map(([x, z, s]) => [x, z, s * 1.9]);
    scene.add(cards(T, texture, spots, shade));
  }
  for (const o of [forest.trunks, forest.crowns]) o.layers.set(1);

  // ---------- Flower beds: bushes and flower clumps instead of balls ----------
  const placed = new Map();
  const put = (name, x, z, scale, yaw, y = name.startsWith('Grass') ? .015 : .1) => { if (!placed.has(name)) placed.set(name, []); placed.get(name).push([x, z, scale, yaw, y]); };
  for (const [bx, bz, rx, rz] of beds.spots) {
    const n = Math.max(3, Math.round(rx * 8));
    for (let k = 0; k < n; k++) {
      const x = bx + (random() - .5) * rx * 1.8, z = bz + (random() - .5) * rz * 1.6;
      const pick = ['Bush_Flowers', 'Flower_4_Clump', 'Plant_Flowers', 'Bush_Flowers', 'Flower_4_Clump'][k % 5];   // not Bush_Small_Flowers: a long hedge
      put(pick, x, z, pick.startsWith('Bush') ? (k % 5 ? .3 + random() * .1 : .22 + random() * .06) : .22 + random() * .08, random() * 6.3);
    }
  }
  // Grass: half as many tufts as before, each a real clump (keeps the old tufts' spots).
  const tuftAt = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3();
  for (let i = 0; i < tufts.count; i += 2) { tufts.getMatrixAt(i, tuftAt); tuftAt.decompose(p, q, sc); put('Grass_Small', p.x, p.z, .1 + sc.x * .06, random() * 6.3); }
  // Pond bank: stones in a few runs along the edge (none where the jetty and paths meet the water), tall grass and flowers between.
  const onBank = (deg, out = 0) => { const a = deg * Math.PI / 180; return [pond.x + Math.cos(a) * (pond.rx + out), pond.z + Math.sin(a) * (pond.rz + out)]; };
  for (const [from, to] of [[75, 165], [180, 250], [280, 335]]) {
    for (let deg = from; deg <= to; deg += 5 + random() * 5) {
      const [x, z] = onBank(deg, (random() - .5) * .14);
      if (!pond.offPath(x, z, .12)) continue;
      put(random() < .5 ? 'Rock_1' : 'Rock_2', x, z, .26 + random() * .22, random() * 6.3, -.05);
      if (random() < .45) { const [gx, gz] = onBank(deg + 3, .16 + random() * .1); if (pond.offPath(gx, gz, .12)) put(random() < .6 ? 'Grass_Large' : 'Flower_4_Clump', gx, gz, random() < .6 ? .22 + random() * .1 : .2, random() * 6.3, .015); }
    }
  }
  // Richer look (park.js, not in December or at New Year): wildflower patches on the open lawns and flowering shrubs
  // in short runs along the paths.
  if (park.rich) {
    let s3 = 7717; const r3 = () => ((s3 = (Math.imul(s3, 1664525) + 1013904223) >>> 0) / 4294967296);
    const {clearOf, pathSamples} = park;
    for (let tries = 0, made = 0; tries < 900 && made < 30; tries++) {
      const x = (r3() - .5) * 34, z = (r3() - .5) * 24;
      if (!clearOf(x, z, .55)) continue;
      made++;
      const n = 3 + Math.floor(r3() * 4), spread = .35 + r3() * .4;
      for (let k = 0; k < n; k++) {
        const a = r3() * 6.3, d = Math.sqrt(r3()) * spread, fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d * .8;
        if (!clearOf(fx, fz, .2)) continue;
        const pick = ['Flower_4_Clump', 'Grass_Large', 'Flower_4_Clump'][k % 3];
        put(pick, fx, fz, pick === 'Grass_Large' ? .18 + r3() * .1 : .16 + r3() * .1, r3() * 6.3, .015);
      }
    }
    // Shrubs: every so often along a path edge, a run of three or four.
    for (let i = 0, shrubs = 0; i < pathSamples.length && shrubs < 18; i += 61) {
      const [px, pz, w] = pathSamples[i], next = pathSamples[Math.min(i + 1, pathSamples.length - 1)];
      const tx = next[0] - px, tz = next[1] - pz, len = Math.hypot(tx, tz) || 1, nx = -tz / len, nz = tx / len;
      const side = r3() < .5 ? -1 : 1, runs = 2 + Math.floor(r3() * 2);
      for (let k = 0; k < runs; k++) {
        const along = (k - runs / 2) * .26, x = px + nx * side * (w + .2) + tx / len * along, z = pz + nz * side * (w + .2) + tz / len * along;
        if (Math.abs(x) > 16 || Math.abs(z) > 11 || !clearOf(x, z, .08)) continue;
        put('Bush_Flowers', x, z, .22 + r3() * .07, r3() * 6.3); shrubs++;
      }
    }
  }
  // Rocks dotted on the lawn (the spots the simple park kept for pebbles).
  for (const [x, z, size] of pebbles) put(random() < .5 ? 'Rock_1' : 'Rock_2', x, z, size, random() * 6.3, -.02);
  const dummy = new T.Object3D();
  for (const [name, list] of placed) {
    for (const {geometry, key} of parts[name]) {
      const inst = new T.InstancedMesh(geometry, materialFor(key, 'instanced'), list.length);
      list.forEach(([x, z, s, yaw, y], k) => { dummy.position.set(x, y, z); dummy.rotation.set(0, yaw, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); inst.setMatrixAt(k, dummy.matrix); });
      inst.castShadow = !name.startsWith('Grass'); inst.receiveShadow = true;
      scene.add(inst);
    }
  }
  beds.flowers.visible = beds.leafy.visible = false;
  tufts.visible = false;
  done({detail});
}
