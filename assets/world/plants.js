// Plant models shared by the home page park (assets/home/nature.js) and the town on the guide, feature and PawAI pages
// (kit.js): leafy trees, palms, flowering bushes, flowers and grass from Quaternius' Ultimate Stylized Nature pack
// (CC0, see /assets/home/park/nature/LICENSE.txt). Each model is height 1 with its base at y 0, one mesh per material.
const BASE = '/assets/home/park/nature/';
export const MODELS = ['NormalTree_5', 'MapleTree_4', 'PalmTree_3', 'Bush_Flowers', 'Flower_4_Clump', 'Plant_Flowers', 'Grass_Small', 'Grass_Large', 'Rock_1', 'Rock_2'];
const TEXTURES = ['NormalTree_Leaves', 'NormalTree_Bark', 'MapleTree_Leaves', 'MapleTree_Bark', 'PalmTree_Leaves', 'PalmTree_Trunk', 'Bush_Leaves', 'Flowers', 'Grass', 'Rocks'];
const LEAFY = /Leaves|Flowers|Grass/;

// Loads every model and texture once per page. Returns parts[name] = [{geometry, key}] (key names the texture) and
// materialFor(key, mode): mode 'model' or 'instanced' adds the wind sway when a wind helper is given; 'still' never sways.
export async function loadPlants(T, loader, {wind = null, only = MODELS} = {}) {
  const texLoader = new T.TextureLoader();
  const [gltfs, maps] = await Promise.all([
    Promise.all(only.map((name) => loader.loadAsync(BASE + name + '.glb'))),
    Promise.all(TEXTURES.map((name) => texLoader.loadAsync(BASE + name + '.webp')))
  ]);
  const texture = {};
  TEXTURES.forEach((name, i) => { const t = maps[i]; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; texture[name] = t; });
  const parts = {};
  only.forEach((name, i) => {
    const list = [];
    gltfs[i].scene.updateMatrixWorld(true);
    gltfs[i].scene.traverse((o) => {
      if (!o.isMesh) return;
      const mat = o.material.name;
      const key = TEXTURES.find((t) => mat.startsWith(t)) || (mat.startsWith('Rock') ? 'Rocks' : mat.includes('Bark') ? 'NormalTree_Bark' : 'Bush_Leaves');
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
  function materialFor(key, mode = 'still', {strength} = {}) {
    const id = key + mode + (strength ?? '');
    if (!materials.has(id)) {
      const leafy = LEAFY.test(key);
      // Lambert, not physically based: plants fill much of the screen with overlapping leaves, and this is far cheaper per pixel.
      // alphaToCoverage: with the canvas's multisampling, leaf edges are smoothed instead of cut pixel by pixel (jagged on phones).
      const mat = new T.MeshLambertMaterial({map: texture[key], alphaTest: leafy ? .5 : 0, alphaToCoverage: leafy, side: leafy ? T.DoubleSide : T.FrontSide});
      if (wind && leafy && mode === 'model') wind.apply(mat, {model: true, lift: .35, strength: strength ?? .045});
      if (wind && leafy && mode === 'instanced') wind.apply(mat, {instanced: true, strength: strength ?? (key === 'Grass' ? .2 : .03)});
      materials.set(id, mat);
    }
    return materials.get(id);
  }
  return {parts, materialFor};
}

// A picture of one model, seen from the given camera direction, for far-away trees drawn as flat cards (2 triangles each).
// The card is 1.6 wide and 1.6 tall with the trunk's foot .16 above its bottom edge (see card()).
export function snapshot(T, {renderer, plants, name, quaternion, lights, size = 512}) {
  // 8-bit sRGB, not half float: every phone can render to it, multisample it and filter its mipmaps (half-float support varies on iPhones).
  const target = new T.WebGLRenderTarget(size, size, {type: T.UnsignedByteType, colorSpace: T.SRGBColorSpace, samples: 4});
  target.texture.generateMipmaps = true; target.texture.minFilter = T.LinearMipmapLinearFilter;
  const stage = new T.Scene();
  for (const light of lights) {
    const copy = light.clone(); copy.castShadow = false; stage.add(copy);
    if (copy.target) { copy.target.position.copy(light.target.position); stage.add(copy.target); }
  }
  for (const {geometry, key} of plants.parts[name]) stage.add(new T.Mesh(geometry, plants.materialFor(key, 'still')));
  const cam = new T.OrthographicCamera(-.8, .8, 1.44, -.16, -10, 10);
  cam.quaternion.copy(quaternion); cam.position.set(0, 0, 0);
  const before = renderer.getRenderTarget(), clear = renderer.getClearAlpha();
  renderer.setRenderTarget(target); renderer.setClearAlpha(0); renderer.clear(); renderer.render(stage, cam);
  renderer.setRenderTarget(before); renderer.setClearAlpha(clear);
  return target.texture;
}

// Far-away trees as flat cards that always face the camera (turned in the vertex shader, so any camera angle works with no
// per-frame work). spots: [[x, z, scale], ...]; colours tint each card a little.
export function cards(T, texture, spots, colours = [], {wind = null, strength = .035} = {}) {
  const geometry = new T.PlaneGeometry(1.6, 1.6); geometry.translate(0, .64, 0);
  const material = new T.MeshBasicMaterial({map: texture, alphaTest: .5, alphaToCoverage: true});
  material.onBeforeCompile = (shader) => {
    if (wind) shader.uniforms.uWind = wind.time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + (wind ? 'uniform float uWind;' : ''))
      .replace('#include <project_vertex>', `
      vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        float cardScale = length(instanceMatrix[0].xyz);
        vec3 cardBase = instanceMatrix[3].xyz;
        vec2 cardOffset = transformed.xy;
        ${wind ? `cardOffset.x += sin(uWind * 1.6 + cardBase.x * .7 + cardBase.z * .45) * ${strength.toFixed(3)} * max(0.0, transformed.y - .35);` : ''}
        mvPosition = viewMatrix * modelMatrix * vec4(cardBase, 1.0) + vec4(cardOffset * cardScale, 0.0, 0.0);
      #endif
      gl_Position = projectionMatrix * mvPosition;`);
  };
  material.customProgramCacheKey = () => 'card' + (wind ? strength : '');
  const mesh = new T.InstancedMesh(geometry, material, spots.length);
  const m4 = new T.Matrix4();
  spots.forEach(([x, z, s], k) => { mesh.setMatrixAt(k, m4.makeScale(s, s, s).setPosition(x, 0, z)); if (colours.length) mesh.setColorAt(k, colours[k % colours.length]); });
  mesh.frustumCulled = false;
  return mesh;
}
