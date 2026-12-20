// PREVIEW: artist-made park furniture (CC0: Quaternius and Kenney, see /assets/home/park/props-LICENSE.txt) in place of
// some hand-made shapes. Every prop arrives as one vertex-coloured mesh (props.glb, palette textures sampled per vertex
// when it was built), so all of them merge into a single draw call. The hand-made pieces stay until this has loaded.
export async function upgradeProps(T, park) {
  const {plaza, loader, scene, mergeGeometries, kits, lampSpots, binSpots, lilyPads, pond, lampHeads, lampPools, dress, reshadow, extra} = park;
  const gltf = await loader.loadAsync('/assets/home/park/props.glb?v=3');
  const source = {};
  // Compressed models keep part of their scale on the node: bake it in (and turn the packed numbers back into plain floats).
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const g = new T.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) {
      const a = o.geometry.attributes[k]; if (!a) continue;
      const arr = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) arr[i * a.itemSize + c] = a.getComponent(i, c);
      g.setAttribute(k, new T.BufferAttribute(arr, a.itemSize));
    }
    if (o.geometry.index) g.setIndex(o.geometry.index.clone());
    g.applyMatrix4(o.matrixWorld);
    source[o.name] = g;
  });
  const pieces = [];
  const place = (name, x, y, z, {height, width, yaw = 0} = {}) => {
    const g = source[name].clone(); g.computeBoundingBox();
    const b = g.boundingBox, s = height ? height / (b.max.y - b.min.y) : width / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), new T.Vector3(s, s, s)));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    pieces.push(g);
    return s;
  };
  // Lamps: a Victorian park lamp; at dusk the glow sits in its glass.
  const lampH = 1.36;
  for (const [i, [x, z]] of lampSpots.entries()) place('lamp', x, .02, z, {height:lampH, yaw:i * 1.3});
  lampHeads.geometry = new T.SphereGeometry(.07, 12, 8);
  lampSpots.forEach(([x, z], i) => lampHeads.setMatrixAt(i, new T.Matrix4().makeTranslation(x, lampH * .87, z)));
  lampHeads.instanceMatrix.needsUpdate = true;
  // Water lilies with a pink flower.
  lilyPads.forEach(([x, z, size], i) => place('lily', pond.x + x, pond.y + .076, pond.z + z, {width:size * 2.3, yaw:i * 2.1}));
  // New: a fountain garden on the open lawn: a pale gravel circle, a stone fountain, clipped hedges with two openings,
  // and parasol tables beside it. (The little drinking fountain by the terrace goes.)
  // In December and at New Year that lawn belongs to the reindeer and the dragon dance, so the garden waits.
  if (plaza) {
    const disc = new T.CylinderGeometry(plaza.r, plaza.r, .02, 48); disc.translate(plaza.x, .036, plaza.z);
    const discColor = new T.Color('#ead9bf'), dc = new Float32Array(disc.attributes.position.count * 3);
    for (let i = 0; i < dc.length; i += 3) { dc[i] = discColor.r; dc[i + 1] = discColor.g; dc[i + 2] = discColor.b; }
    disc.setAttribute('color', new T.BufferAttribute(dc, 3)); disc.deleteAttribute('uv'); pieces.push(disc.toNonIndexed ? disc : disc);
    place('fountain', plaza.x, .045, plaza.z, {width:1.25});
    for (let k = 0; k < 10; k++) {
      if (k === 2 || k === 7) continue;   // openings toward the paths
      const a = (k + .5) / 10 * Math.PI * 2, r = plaza.r - .08;
      place('hedge', plaza.x + Math.cos(a) * r, .04, plaza.z + Math.sin(a) * r, {width:.68, yaw:-a});
    }
    // Parasol tables where the little drinking fountain stood, by the terrace.
    for (const [x, z] of [[-6.5, 1.8], [-5.8, 2.25]]) place('parasol', x, .03, z, {height:.95, yaw:x});
  }
  place('sign', -5.55, .03, -.35, {height:.6, yaw:.5});
  place('sign', 2.6, .03, -.55, {height:.6, yaw:-.4});
  for (const kit of ['lamps', 'pads']) kits[kit].visible = false;
  kits.fountain.visible = false;
  let material = new T.MeshStandardMaterial({vertexColors:true, roughness:.78});
  if (dress) material = dress(material);
  const mesh = new T.Mesh(mergeGeometries(pieces), material);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  reshadow();
  return mesh;
}
