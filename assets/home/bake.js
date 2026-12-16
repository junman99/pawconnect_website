// Static scenery costs one draw call per material instead of one per shape (Dec 2026, round 2).
// bake() merges every still mesh under a group into a few meshes: each shape's colour moves into its vertices,
// so shapes that differed only in colour share one material. Parts that sway in the wind carry a weight (aSway)
// that the shared wind shader reads; everything else carries 0.
export function makeBaker(T, mergeGeometries, wind) {
  const materials = new Map();
  const toRoot = new T.Matrix4();
  // One shared material per look: texture, sides, shading, surface and shadow settings.
  function materialFor(source) {
    const key = [source.map ? source.map.uuid : '', source.side, source.flatShading, source.roughness, source.metalness].join('|');
    if (!materials.has(key)) {
      const mat = new T.MeshStandardMaterial({vertexColors:true, map:source.map, side:source.side, flatShading:source.flatShading, roughness:source.roughness, metalness:source.metalness});
      wind.apply(mat);
      materials.set(key, mat);
    }
    return materials.get(key);
  }
  function bakeable(o, skip) {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || skip(o)) return false;
    const mat = o.material;
    return !Array.isArray(mat) && mat.isMeshStandardMaterial && !mat.transparent && o.visible;
  }
  return function bake(root, {skip = () => false, sway = () => 0} = {}) {
    root.updateMatrixWorld(true);
    const inverse = new T.Matrix4().copy(root.matrixWorld).invert();
    const buckets = new Map(), done = [];
    root.traverse(o => {
      if (!bakeable(o, skip)) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      toRoot.multiplyMatrices(inverse, o.matrixWorld);
      g.applyMatrix4(toRoot);
      // A mirrored shape would come out inside-out once its scale is baked in: flip its triangles back.
      if (toRoot.determinant() < 0) {
        for (const name of ['position', 'normal', 'uv']) {
          const a = g.attributes[name], s = a.itemSize, arr = a.array;
          for (let i = 0; i < a.count; i += 3) for (let k = 0; k < s; k++) { const t = arr[(i + 1) * s + k]; arr[(i + 1) * s + k] = arr[(i + 2) * s + k]; arr[(i + 2) * s + k] = t; }
        }
      }
      const count = g.attributes.position.count, color = o.material.color, colors = new Float32Array(count * 3), weights = new Float32Array(count);
      const w = sway(o), pos = g.attributes.position.array;
      for (let i = 0; i < count; i++) {
        colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b;
        // Higher parts move more; the ground and trunk bases stay put.
        weights[i] = w ? w * Math.min(1, Math.max(0, pos[i * 3 + 1] - .35) / 1.4) : 0;
      }
      g.setAttribute('color', new T.BufferAttribute(colors, 3));
      g.setAttribute('aSway', new T.BufferAttribute(weights, 1));
      const mat = materialFor(o.material);
      const key = mat.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
      if (!buckets.has(key)) buckets.set(key, {mat, cast:o.castShadow, receive:o.receiveShadow, list:[]});
      buckets.get(key).list.push(g);
      done.push(o);
    });
    for (const o of done) o.removeFromParent();
    const made = [];
    for (const {mat, cast, receive, list} of buckets.values()) {
      const merged = mergeGeometries(list);
      for (const g of list) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new T.Mesh(merged, mat);
      mesh.castShadow = cast; mesh.receiveShadow = receive;
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
      made.push(mesh);
    }
    return made;
  };
}

// Wind: a slow sway for leaves and grass, driven by one shared clock. Shadows keep the still shape.
export function makeWind(T) {
  const time = {value:0};
  return {
    time,
    // instanced: sway grows with height in the model; model: one model per mesh, sway above lift (its crown); otherwise baked aSway.
    apply(mat, {instanced = false, model = false, lift = .35, strength = .035} = {}) {
      mat.onBeforeCompile = shader => {
        shader.uniforms.uWind = time;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>\nuniform float uWind;\n${instanced || model ? '' : 'attribute float aSway;'}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            ${instanced
              ? `vec3 swayBase = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float swayW = max(0.0, transformed.y + 0.4);`
              : model
                ? `vec3 swayBase = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float swayW = max(0.0, transformed.y - ${lift.toFixed(2)});`
                : `vec3 swayBase = transformed; float swayW = aSway;`}
            transformed.x += sin(uWind * 1.6 + swayBase.x * .7 + swayBase.z * .45) * ${strength.toFixed(3)} * swayW;
            transformed.z += cos(uWind * 1.25 + swayBase.z * .6 + swayBase.x * .3) * ${(strength * .7).toFixed(3)} * swayW;`);
      };
      mat.customProgramCacheKey = () => 'wind' + (instanced ? 'i' : model ? 'o' + lift : 'm') + strength;
      return mat;
    }
  };
}
