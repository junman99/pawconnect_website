// The interactive park in the homepage hero (Three.js r185, WebGL 2).
// Tap a place on the map: the camera eases to it, trees in the way fade, and one callout card follows the subject.
// People and dogs are rigged CC0 models by Quaternius (/assets/home/park/LICENSE.txt); everything else is drawn here.
const world = document.querySelector('#world');
const callout = document.querySelector('#marker');
const calloutTitle = document.querySelector('#walker-state');
const calloutMeta = document.querySelector('#walker-meta');
const calloutLink = document.querySelector('#callout-link');
const calloutHit = document.querySelector('#callout-hit');
const walkButton = document.querySelector('#walk-go');
const backButton = document.querySelector('#park-back');
const pins = [...document.querySelectorAll('.zone-pin')];
const aiPin = document.querySelector('#ai-pin');
const casePanel = document.querySelector('#pawai');
const status = document.querySelector('#status');
const language = document.querySelector('#language');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const words = {
  en: {trail:'Walking trail',fetch:'Fetch lawn',cats:'Cat terrace',birds:'Bird pond',pawai:'PawAI pavilion',
    marker:'Walk in progress',sniff:'Stopping to sniff',walked:'%1$s km with Biscuit',fetchTitle:'Playing fetch',catsTitle:'Three cats in the sun',
    birdsTitle:'Ducks on the pond',fetchMeta:'A golden retriever, ball after ball',catsMeta:'Ginger, white and black, on the terrace',birdsMeta:'Two ducks and three ducklings',pawaiTitle:'PawAI',reply:'“Mochi’s continued weight loss warrants calling Dr Lim today rather than waiting for her recheck.”',
    full:'See the full PawAI example',ai:'Show the PawAI pavilion',back:'Back to the park',scene:'Park in motion',
    loading:'Loading the park…',failed:'The animated park could not load on this device.',
    walkStart:'Start your own walk',walkStop:'Finish walk',walkAgain:'Start another walk',walking:'Your walk · %1$s',walkWith:'%1$s with Biscuit',walkSaved:'Walk saved',
    fetchTry:'Tap the lawn to throw the ball',catsTry:'Tap a cat to say hello',birdsTry:'Tap a duck to say hello',
    say:{dog:'Woof!',cat:'Purr…',duck:'Quack!'}},
  zh: {trail:'散步小径',fetch:'捡球草坪',cats:'猫咪花台',birds:'观鸟池塘',pawai:'PawAI 凉亭',
    marker:'正在散步',sniff:'停下来闻一闻',walked:'已和 Biscuit 走了 %1$s 公里',fetchTitle:'正在玩捡球',catsTitle:'三只猫在晒太阳',
    birdsTitle:'鸭子在池塘里游',fetchMeta:'金毛一球接一球',catsMeta:'橘猫、白猫和黑猫在花台上',birdsMeta:'两只鸭子带着三只小鸭',pawaiTitle:'PawAI',reply:'“Mochi 就诊后仍持续掉体重，已达到报告中应提前联系诊所的情况。”',
    full:'查看完整 PawAI 示例',ai:'查看 PawAI 凉亭',back:'返回公园',scene:'公园散步演示',
    loading:'正在加载公园…',failed:'这台设备无法加载动画公园。',
    walkStart:'开始你的散步',walkStop:'结束散步',walkAgain:'再走一次',walking:'你的散步 · %1$s',walkWith:'和 Biscuit 走了 %1$s',walkSaved:'散步已保存',
    fetchTry:'点一下草坪，把球扔出去',catsTry:'点一下猫咪，打个招呼',birdsTry:'点一下鸭子，打个招呼',
    say:{dog:'汪！',cat:'呼噜…',duck:'嘎嘎！'}}
};
let lang = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';   // the site's /zh/ page starts in Chinese
let playing = !reduced.matches;
let closeView = false;
let focusZone = 'trail';
let story = null;   // the place of the tour card over the park (see readStory), or null above the first card
let loadState = 'loading';
let sniffing = false;
let walkedKm = .25;
let lastPin = null;
// The visitor's own walk (Start your own walk, in the trail's close view): it counts along with Biscuit's walker.
const myWalk = {state:'idle', startKm:0, km:0, seconds:0};
const distance = km => km < 1 ? Math.round(km * 1000) + (lang === 'en' ? ' m' : ' 米') : km.toFixed(2) + (lang === 'en' ? ' km' : ' 公里');
const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
function calloutText() {
  const text = words[lang];
  if (focusZone === 'trail') {
    if (myWalk.state === 'walking') return [text.walking.replace('%1$s', clock(myWalk.seconds)), text.walkWith.replace('%1$s', distance(myWalk.km))];
    if (myWalk.state === 'saved') return [text.walkSaved, distance(myWalk.km) + ' · ' + clock(myWalk.seconds)];
    return [sniffing ? text.sniff : text.marker, text.walked.replace('%1$s', walkedKm.toFixed(2))];
  }
  if (focusZone === 'pawai') return [text.pawaiTitle, text.reply];
  if (closeView && text[focusZone + 'Try']) return [text[focusZone + 'Title'], text[focusZone + 'Try']];
  return [text[focusZone + 'Title'], text[focusZone + 'Meta'] || text[focusZone]];
}
function paintCallout() {
  const [title, meta] = calloutText();
  if (calloutTitle.textContent !== title) calloutTitle.textContent = title;
  if (calloutMeta.textContent !== meta) calloutMeta.textContent = meta;
  callout.classList.toggle('is-ai', focusZone === 'pawai');
  calloutLink.hidden = !(focusZone === 'pawai' && closeView);
  calloutHit.hidden = closeView;
  // The walk button shows in the trail's close view, and in the wide view while a walk is on (so it can be finished).
  const walkShown = focusZone === 'trail' && (closeView || myWalk.state === 'walking');
  walkButton.hidden = !walkShown;
  if (walkShown) {
    const label = words[lang][myWalk.state === 'walking' ? 'walkStop' : myWalk.state === 'saved' ? 'walkAgain' : 'walkStart'];
    if (walkButton.textContent !== label) walkButton.textContent = label;
  }
  callout.classList.toggle('is-walking', myWalk.state === 'walking');
}
function labels() {
  const text = words[lang];
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hans';
  for (const node of document.querySelectorAll('[data-copy]')) node.textContent = text[node.dataset.copy];
  document.querySelector('#demo').setAttribute('aria-label', text.scene);
  language.textContent = lang === 'en' ? '中文' : 'EN';
  language.lang = lang === 'en' ? 'zh-Hans' : 'en';
  language.setAttribute('aria-label', lang === 'en' ? '简体中文' : 'English');
  aiPin.setAttribute('aria-label', text.ai);
  calloutHit.setAttribute('aria-label', text.trail);
  backButton.hidden = !closeView || story !== null;
  document.querySelector('.hero').classList.toggle('is-zoomed', closeView);
  if (loadState !== 'ready') status.textContent = text[loadState];
  paintCallout();
}
// The preview toggles in place; on the site the button is a link to the other language's page, which keeps the visitor's choice.
if (language.tagName === 'A') language.addEventListener('click', () => { try { localStorage.setItem('pc-lang', lang === 'en' ? 'zh' : 'en'); } catch (e) { /* private mode */ } });
else language.addEventListener('click', () => { lang = lang === 'en' ? 'zh' : 'en'; labels(); });
calloutLink.addEventListener('click', () => casePanel.scrollIntoView({block:'start', behavior:reduced.matches ? 'instant' : 'smooth'}));
labels();
// The tour cards fade as they near the top of the screen, so the last one leaves with the park instead of hanging over the
// next section. This runs without 3D too, when the cards scroll over the still picture.
const storyCards = [...document.querySelectorAll('.story-card')];
function fadeStory() {
  const top = innerHeight * .26, gone = innerHeight * .04;
  for (const card of storyCards) {
    const shown = Math.min(1, Math.max(0, (card.getBoundingClientRect().top - gone) / (top - gone)));
    card.style.opacity = shown < 1 ? shown.toFixed(3) : '';
    card.style.visibility = shown > 0 ? '' : 'hidden';
  }
}
addEventListener('scroll', fadeStory, {passive:true});
addEventListener('resize', fadeStory);
fadeStory();

try {
  const T = await import('three');
  const [{GLTFLoader}, {MeshoptDecoder}, {RoundedBoxGeometry}, SkeletonUtils, {mergeGeometries}, {makeBaker, makeWind}] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
    import('three/addons/geometries/RoundedBoxGeometry.js'),
    import('three/addons/utils/SkeletonUtils.js'),
    import('three/addons/utils/BufferGeometryUtils.js'),
    import('./bake.js?v=2')
  ]);
  run(T, {GLTFLoader, MeshoptDecoder, RoundedBoxGeometry, SkeletonUtils, mergeGeometries, makeBaker, makeWind});
  loadState = 'ready';
  status.hidden = true;
} catch (error) {
  console.error(error);
  loadState = 'failed';
  labels();
}

function run(T, {GLTFLoader, MeshoptDecoder, RoundedBoxGeometry, SkeletonUtils, mergeGeometries, makeBaker, makeWind}) {
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({antialias:true, alpha:true});
  renderer.setClearColor(0x000000, 0);
  // Phones get a lighter frame: sharper than 1.5x is invisible at this size, and the step-down below lowers it further on slow ones.
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
  let pixelRatio = Math.min(devicePixelRatio, phone ? 1.5 : 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  // Still scenery casts its shadows once (redrawn only when the light changes); moving animals and people get soft blob shadows
  // below. Drawing every caster into the shadow map each frame was half of a phone's work.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const reshadow = () => { renderer.shadowMap.needsUpdate = true; };
  const shadowPass = new T.WebGLRenderTarget(1, 1);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  world.prepend(renderer.domElement);

  const camera = new T.OrthographicCamera(-10, 10, 6, -6, .1, 120);
  const sky = new T.HemisphereLight('#fff3ea', '#b49a86', 1.75);
  scene.add(sky);
  const sun = new T.DirectionalLight('#ffd7ad', 2.6);
  sun.position.set(-10, 9.5, 6.5); sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left:-24, right:24, top:20, bottom:-20, near:.5, far:60});
  sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.normalBias = .02; sun.shadow.bias = -.0002;
  scene.add(sun);
  const fill = new T.DirectionalLight('#e6eefc', .42);
  fill.position.set(8, 7, -7); scene.add(fill);

  // ---------- PREVIEW: richer light (look=old shows the current park) ----------
  const lookQ = new URLSearchParams(location.search);
  const rich = lookQ.get('look') !== 'old';
  const knob = (k, d) => lookQ.has(k) ? Number(lookQ.get(k)) : d;
  const richSat = rich ? knob('sat', 1.18) : 1;
  if (rich) {
    // A sky to light the park from all sides (drawn here, nothing to download): blue overhead, warm haze at the horizon,
    // grass-green bounce from below and a bright sun. Rough surfaces pick up its colours softly.
    const pmrem = new T.PMREMGenerator(renderer);
    const env = new T.Scene();
    env.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.ShaderMaterial({side:T.BackSide, depthWrite:false,
      uniforms:{top:{value:new T.Color('#8fbbe8')}, horizon:{value:new T.Color('#fff0dc')}, below:{value:new T.Color('#7f9a5c')}},
      vertexShader:'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:'uniform vec3 top, horizon, below; varying vec3 vDir; void main(){ float h = vDir.y; gl_FragColor = vec4(h > 0.0 ? mix(horizon, top, pow(h, .55)) : mix(horizon, below, pow(-h, .35)), 1.0); }'})));
    const disc = new T.Mesh(new T.SphereGeometry(.7, 16, 8), new T.MeshBasicMaterial({color:new T.Color('#fff1d6').multiplyScalar(knob('discI', 40))}));
    disc.position.copy(sun.position).normalize().multiplyScalar(8); env.add(disc);
    scene.environment = pmrem.fromScene(env, .02).texture; pmrem.dispose(); renderer.shadowMap.needsUpdate = true;
    scene.environmentIntensity = knob('env', .35);
    sky.intensity *= knob('hemi', .35);
    sun.intensity *= knob('sunx', 1.15);
    fill.intensity *= .6;
    renderer.toneMapping = [T.ACESFilmicToneMapping, T.AgXToneMapping, T.NeutralToneMapping][knob('tm', 0)];
    // Colour grade on every pixel, inside the existing tone-mapping step (no extra pass): a touch more colour and contrast.
    T.ShaderChunk.tonemapping_fragment += `
#if defined( TONE_MAPPING )
{ float lum = dot(gl_FragColor.rgb, vec3(.2126, .7152, .0722)); gl_FragColor.rgb = max(mix(vec3(lum), gl_FragColor.rgb, ${knob('grade', 1.12).toFixed(3)}), 0.0);
  gl_FragColor.rgb = gl_FragColor.rgb * gl_FragColor.rgb * (3.0 - 2.0 * gl_FragColor.rgb) * ${knob('con', .35).toFixed(3)} + gl_FragColor.rgb * ${(1 - knob('con', .35)).toFixed(3)}; }
#endif`;
    if (knob('fog', 0)) scene.fog = new T.Fog('#f4efe2', knob('fogN', 21), knob('fogF', 55));
    if (lookQ.has('srad')) sun.shadow.radius = knob('srad', 1);
  }

  // Detail matched to the camera: at this distance more segments only cost the phone (Dec 2026: 24x16 spheres were 80% of the triangles).
  const unitSphere = new T.SphereGeometry(1, 12, 9);
  const unitCylinder = new T.CylinderGeometry(1, 1, 1, 28);
  const wind = makeWind(T);
  const bake = makeBaker(T, mergeGeometries, wind);
  const unitCapsule = new T.CapsuleGeometry(.5, 1, 3, 8);
  const roundedBoxes = new Map();
  const softBox = radius => {
    if (!roundedBoxes.has(radius)) roundedBoxes.set(radius, new RoundedBoxGeometry(1, 1, 1, 3, radius));
    return roundedBoxes.get(radius);
  };
  const richen = c => { if (richSat === 1) return c; const col = new T.Color(c), hsl = {}; col.getHSL(hsl); col.setHSL(hsl.h, Math.min(1, hsl.s * richSat), hsl.l * (hsl.s > .12 ? .96 : 1)); return col; };
  const material = (color, extras = {}) => new T.MeshStandardMaterial({color:richen(color), roughness:.8, ...extras});
  let textureSeed = 7622;
  const noise = () => ((textureSeed = (Math.imul(textureSeed, 1664525) + 1013904223) >>> 0) / 4294967296);
  function grain(base, flecks, count) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) {
      const radius = 5 + noise() * 27, x = noise() * 256, y = noise() * 256;
      const wash = ctx.createRadialGradient(x, y, 0, x, y, radius);
      wash.addColorStop(0, flecks[i % flecks.length] + '30');
      wash.addColorStop(1, flecks[i % flecks.length] + '00');
      ctx.fillStyle = wash; ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    }
    for (let i = 0; i < count; i++) {
      const x = noise() * 256, y = noise() * 256, r = .22 + noise() * 1.1;
      ctx.fillStyle = flecks[i % flecks.length] + '66';
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.4, r, noise() * 3, 0, Math.PI * 2); ctx.fill();
    }
    const result = new T.CanvasTexture(canvas);
    result.colorSpace = T.SRGBColorSpace;
    result.wrapS = result.wrapT = T.RepeatWrapping;
    result.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return result;
  }
  const turf = rich && knob('grass', 1) ? grain('#93ab68', ['#7f9a57', '#adbd74', '#88a35e', '#71904f', '#9fb46a'], 9000) : grain('#a3ab80', ['#929c71', '#b7b98a', '#9aa274', '#8a9870'], 7600);
  turf.repeat.set(7, 5);
  const gravel = grain('#ead9bf', ['#f4e7d2', '#d9c3a3', '#e2cfb2', '#cdb797'], 6200);
  const m = {
    slab:material('#e3cfbf'), grass:material('#ffffff', {map:turf}), path:material('#ffffff', {map:gravel}), edge:material('#d6c1a3'),
    wood:material('#c0915f', {roughness:.7}), iron:material('#3f3a3d', {roughness:.55}), bark:material('#7a6352'), palmBark:material('#a38a6e'),
    water:material('#79a49b', {roughness:.22, metalness:.12}), reeds:material('#7f9468'),
    leaves:['#6f8c66', '#87a173', '#a0b486', '#7b9a6f', '#b4c294'].map(color => material(color)),
    frond:material('#7e9e5e', {side:T.DoubleSide}), bloom:['#f2b8a6', '#ffe1d9', '#f6dfb8'].map(color => material(color)),
    pillar:material('#efe3d6'), roof:material('#d95a48', {roughness:.7}), coral:material('#e9705c', {roughness:.5}),
    cream:material('#fbf1e4'), stone:material('#dcd2c6'), pathStone:material('#f3e8da')
  };
  // The pond catches the light: slow bright streaks drift across the water (same clock as the wind).
  m.water.onBeforeCompile = shader => {
    shader.uniforms.uWind = wind.time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWater;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWater = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWind;\nvarying vec3 vWater;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Deeper (darker) toward the middle of the pond, pale over the shallows by the bank.
        float rim = length(vec2((vWater.x + 2.9) / 2.28, (vWater.z - 2.37) / 1.41));
        diffuseColor.rgb = mix(vec3(.25, .42, .41), diffuseColor.rgb, smoothstep(.05, .8, rim));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66, .76, .66), smoothstep(.86, 1.0, rim) * .7);
        // Thin glints that drift with the wind.
        float wave = sin(vWater.x * 7.0 + vWater.z * 2.0 + uWind * 1.1) * sin(vWater.z * 11.0 - uWind * .8) + .4 * sin((vWater.x - vWater.z) * 13.0 + uWind * 1.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .97, .95), smoothstep(1.15, 1.4, wave) * .28 * (1.0 - smoothstep(.9, 1.0, rim)));`);
  };
  m.water.customProgramCacheKey = () => 'pond';
  function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(x, y, z); obj.castShadow = true; obj.receiveShadow = true;
    parent.add(obj);
    return obj;
  }
  function shape(geo, mat, parent, x, y, z, sx, sy, sz) {
    const obj = mesh(geo, mat, parent, x, y, z); obj.scale.set(sx, sy, sz); return obj;
  }
  const ball = (...args) => shape(unitSphere, ...args);
  const drum = (...args) => shape(unitCylinder, ...args);
  const capsule = (...args) => shape(unitCapsule, ...args);
  const block = (mat, parent, x, y, z, sx, sy, sz, r = .2) => shape(softBox(r), mat, parent, x, y, z, sx, sy, sz);
  const group = (parent, x = 0, y = 0, z = 0) => {
    const obj = new T.Group(); obj.position.set(x, y, z); parent.add(obj); return obj;
  };
  let seed = 4189;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  // ---------- Ground and paths ----------
  const garden = group(scene);
  // The park has no edge on screen: a wide lawn runs past every side, woods fill everything outside the loop.
  const wideTurf = turf.clone(); wideTurf.needsUpdate = true; wideTurf.repeat.set(26, 20);
  const lawn = mesh(new T.PlaneGeometry(90, 70), material('#ffffff', {map:wideTurf}), garden, 0, .015, 0);
  lawn.rotation.x = -Math.PI / 2; lawn.castShadow = false;
  function makePath(points, loop = false) {
    const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, .03, z)), loop, 'centripetal');
    curve.arcLengthDivisions = 600;
    return curve;
  }
  const pathCurve = makePath([
    [-9.75, -.18], [-8.72, -2.95], [-6.15, -3.70], [-3.73, -5.13], [-.95, -5.77], [2.35, -4.96], [5.52, -4.98],
    [8.47, -3.57], [9.65, -1.10], [9.30, 1.20], [7.72, 3.57], [4.66, 4.16], [2.35, 3.39], [.66, 4.32],
    [-2.13, 5.60], [-5.09, 5.40], [-7.18, 3.61], [-9.33, 2.56]
  ], true);
  const crossover = makePath([[-7.93, -3.45], [-6.92, -1.92], [-5.81, -.69], [-4.93, 1.63], [-4.54, 3.71], [-4.13, 5.50]]);
  const plazaPath = makePath([[-4.93, 1.63], [-2.60, 1.02], [.09, .71], [1.95, -1.0], [2.35, -4.96]]);
  const lawnGate = makePath([[1.95, -1.0], [3.83, -.65], [5.11, -.03], [7.13, .21], [9.54, .35]]);
  const pathSamples = [];
  function pathSurface(curve, width, height, mat, sample) {
    const positions = [], indices = [], uv = [];
    for (let i = 0; i <= 200; i++) {
      const fraction = i / 200, p = curve.getPointAt(fraction), t = curve.getTangentAt(fraction);
      if (sample) pathSamples.push([p.x, p.z, width + .12]);
      const worn = 1 + .03 * Math.sin(fraction * Math.PI * 20) + .016 * Math.sin(fraction * Math.PI * 46);
      for (const side of [-1, 1]) {
        const x = p.x + t.z * width * side * worn, z = p.z - t.x * width * side * worn;
        positions.push(x, height, z);
        uv.push(x * .92, z * .92);
      }
      if (i < 200) { const j = i * 2; indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    mat.side = T.DoubleSide;
    const strip = mesh(geometry, mat, garden); strip.castShadow = false;
  }
  pathSurface(pathCurve, .66, .023, m.edge);
  pathSurface(pathCurve, .61, .031, m.path, true);
  for (const curve of [crossover, plazaPath, lawnGate]) pathSurface(curve, .33, .034, m.path, true);
  const exits = [
    makePath([[-9.75, -.18], [-14, -.9], [-19, -.4], [-26, -1.6], [-34, -1.2]]),
    makePath([[9.45, .4], [13.5, .9], [18, .3], [25, 1.4], [34, 1.0]]),
    makePath([[-.95, -5.77], [-1.6, -9.5], [-.6, -14], [-1.8, -20], [-1.2, -28]]),
    makePath([[-2.13, 5.60], [-2.9, 9.5], [-1.6, 14], [-2.6, 20], [-2.0, 28]]),
    makePath([[7.72, 3.57], [10.5, 7.5], [13.5, 12], [17, 18], [20, 26]])
  ];
  for (const curve of exits) { pathSurface(curve, .5, .022, m.edge); pathSurface(curve, .45, .03, m.path, true); }
  // Places that ground details must keep clear of: paths, pond, lawns, terrace, pavilion.
  const keepClear = [[-2.9, 2.37, 2.7, 1.8], [6.14, 1.9, 2.9, 1.7], [-7.22, -.35, 1.9, 1.35], [1.3, -2.9, 1.5, 1.4]];
  const plaza = {x:-1.35, z:-1.25, r:1.2};   // PREVIEW: fountain garden (props.js)
  if (rich && knob('props', 1)) keepClear.push([plaza.x, plaza.z, plaza.r + .25, plaza.r + .25]);
  const clearOf = (x, z, pad = 0) => {
    if (Math.abs(x) > 30 || Math.abs(z) > 24) return false;
    for (const [px, pz, w] of pathSamples) if ((px - x) ** 2 + (pz - z) ** 2 < (w + pad) ** 2) return false;
    for (const [cx, cz, rx, rz] of keepClear) if (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 < 1) return false;
    return true;
  };

  // ---------- Pond ----------
  const pond = group(garden, -2.9, .032, 2.37);
  drum(m.edge, pond, 0, .005, 0, 2.44, .09, 1.56);
  drum(m.water, pond, 0, .055, 0, 2.28, .022, 1.41);
  // Water lilies: round pads with a notch, a few in flower.
  const padGeometry = new T.CircleGeometry(1, 22, .3, Math.PI * 2 - .6); padGeometry.rotateX(-Math.PI / 2);
  const padMats = [material('#6e8f58'), material('#7d9c62'), material('#5f7f50')];
  const lilyFlower = new T.ConeGeometry(.032, .028, 7); lilyFlower.translate(0, .014, 0);
  const lilyPads = [[-1.3, .64, .13], [-1.12, .78, .09], [-1.45, .86, .07], [1.12, -.31, .11], [1.32, -.13, .08], [.98, -.5, .07], [-1.72, .31, .1], [-1.55, .12, .07], [.3, .95, .08], [.45, 1.05, .06]];
  // Hand-made pieces that artist models may replace (props.js) are baked in their own groups, so they can be hidden.
  const padsKit = group(pond);
  lilyPads.forEach(([x, z, size], i) => {
    const pad = mesh(padGeometry, padMats[i % 3], padsKit, x, .079, z); pad.scale.setScalar(size); pad.rotation.y = random() * 6.3; pad.castShadow = false;
    if (i % 3 === 0) { const f = mesh(lilyFlower, m.bloom[i % 2], padsKit, x + .02, .08, z); f.rotation.x = Math.PI; f.position.y = .108; f.castShadow = false; }
  });
  // Reeds and bulrushes where the bank is low.
  const rush = material('#6b4e3a');
  for (const [x, z] of [[-2.1, -.4], [-2.0, -.1], [-1.85, -.65], [1.95, .55], [2.1, .25], [1.7, .85]]) {
    for (let i = 0; i < 6; i++) {
      const rx = x + (random() - .5) * .22, rz = z + (random() - .5) * .22, h = .32 + random() * .16, lean = (random() - .5) * .3;
      const reed = drum(m.reeds, pond, rx, h / 2 + .05, rz, .01, h, .01); reed.rotation.z = lean;
      if (i % 2 === 0) capsule(rush, pond, rx - Math.sin(lean) * h * .42, .05 + h * .9, rz, .04, .06, .04).rotation.z = lean;
    }
  }

  // ---------- Trees ----------
  const trees = [];
  // A see-through twin of each tree material, made the first time a tree has to step aside for the camera.
  const ghosts = new Map();
  const ghostOf = mat => { if (!ghosts.has(mat)) { const g = Object.assign(mat.clone(), {transparent:true, opacity:.2, alphaTest:mat.alphaTest * .2, alphaToCoverage:false, depthWrite:false}); g.onBeforeCompile = mat.onBeforeCompile; g.customProgramCacheKey = mat.customProgramCacheKey; if (mat.defines) g.defines = {...mat.defines}; ghosts.set(mat, g); } return ghosts.get(mat); };
  function remember(g, x, z, height, radius, kind, size) { trees.push({group:g, center:new T.Vector3(x, height, z), radius, parts:[], ghost:false, kind, x, z, size, height:kind === 'palm' ? size : height}); }
  function tree(x, z, size) {
    const g = group(garden, x, .018, z); g.scale.setScalar(size);
    capsule(m.bark, g, 0, .45, 0, .12, .57, .12);
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9, r = .31 + random() * .23, crown = .27 + random() * .18;
      ball(m.leaves[(i + Math.round(x + 15)) % 5], g, r * Math.cos(a), .88 + random() * .55, r * Math.sin(a), crown, crown * (1 + random() * .38), crown);
    }
    ball(m.leaves[2], g, -.09, 1.38, .05, .36, .43, .36);
    remember(g, x, z, 1.1 * size, .95 * size, 'tree', size);
  }
  const frondGeometry = (() => {
    const s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.16, .45, 0, 1); s.quadraticCurveTo(-.16, .45, 0, 0);
    const g = new T.ShapeGeometry(s, 8); g.rotateX(-Math.PI / 2); return g;
  })();
  function palm(x, z, height, lean) {
    const g = group(garden, x, .018, z); g.rotation.y = lean;
    let top = new T.Vector3();
    for (let i = 0; i < 7; i++) {
      const t = i / 7, bend = .35 * t * t * height;
      const seg = drum(m.palmBark, g, bend, (i + .5) * height / 7, 0, .075 - t * .025, height / 7 * 1.05, .075 - t * .025);
      seg.rotation.z = -.35 * t;
      top.set(bend + .02, (i + 1) * height / 7, 0);
    }
    const crown = group(g, top.x, top.y, top.z);
    for (let i = 0; i < 8; i++) {
      const f = mesh(frondGeometry, m.frond, crown); f.scale.set(.85, 1, .95);
      f.rotation.order = 'YXZ'; f.rotation.y = i * Math.PI / 4 + random() * .3; f.rotation.x = .55 + random() * .25;
    }
    ball(m.palmBark, crown, 0, -.02, 0, .08, .07, .08);
    remember(g, x, z, height * .8, .9, 'palm', height);
  }
  const blossom = material('#fff4ea'), blossomPink = material('#ffc9bd');
  function frangipani(x, z, size) {
    const g = group(garden, x, .018, z); g.scale.setScalar(size);
    for (const a of [0, 2.1, 4.2]) { const branch = capsule(m.bark, g, Math.cos(a) * .12, .42, Math.sin(a) * .12, .06, .55, .06); branch.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); }
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + random() * .4, r = .25 + random() * .12, y = .72 + random() * .12;
      ball(m.leaves[i % 2 ? 1 : 3], g, Math.cos(a) * r, y, Math.sin(a) * r, .22, .12, .22);
      for (let k = 0; k < 3; k++) ball(k % 2 ? blossomPink : blossom, g, Math.cos(a) * r + (random() - .5) * .2, y + .1, Math.sin(a) * r + (random() - .5) * .2, .045, .03, .045);
    }
    remember(g, x, z, .7 * size, .6 * size, 'frangipani', size);
  }
  [[-9.25, -3.67, 1.12], [-7.65, -4.54, 1.38], [-3.12, -6.03, 1.14], [-.61, -6.58, .91], [2.39, -5.82, .96], [5.57, -5.88, 1.22], [9.20, -3.65, .91], [10.66, -1.32, 1.16], [10.74, .45, 1.0], [9.64, 2.98, .90], [7.49, 4.58, 1.16], [1.33, 5.40, 1.05], [-2.19, 6.63, 1.11], [-4.83, 6.17, .95], [-9.46, 3.48, .92], [-10.79, .8, .90], [-5.32, -1.96, .86], [.63, -1.86, .64]].forEach(p => tree(...p));
  [[-5.39, -5.09, 2.2, .4], [7.10, -4.88, 2.0, 2.2], [4.33, 5.01, 2.3, 4.1], [-7.52, 4.76, 2.1, 5.3], [-10.82, -.6, 1.9, 1], [-.45, -2.6, 1.7, 2.6], [3.6, -.2, 1.6, 3.6], [-6.2, 2.25, 1.8, .9]].forEach(p => palm(...p));
  [[-1.4, -3.4, 1.05], [8.6, -.6, .9], [-8.2, 1.6, .95], [2.9, 3.35, .85]].forEach(p => frangipani(...p));
  const forest = (() => {
    const spots = [], wd = new T.Object3D();
    for (let tries = 0; tries < 5000 && spots.length < 260; tries++) {
      const x = (random() - .5) * 60, z = (random() - .5) * 46;
      if ((x / 12.6) ** 2 + (z / 8.4) ** 2 < 1) continue;
      let near = false;
      for (const [px, pz] of pathSamples) if ((px - x) ** 2 + (pz - z) ** 2 < 1.2) { near = true; break; }
      if (near || spots.some(([sx, sz]) => (sx - x) ** 2 + (sz - z) ** 2 < 2.2)) continue;
      spots.push([x, z, .85 + random() * .55]);
    }
    // PREVIEW: a fuller wood (its own random numbers, so nothing else in the park moves).
    if (rich && knob('woods', 1)) {
      let s2 = 5531; const r2 = () => ((s2 = (Math.imul(s2, 1664525) + 1013904223) >>> 0) / 4294967296);
      for (let tries = 0, added = 0; tries < 6000 && added < knob('woodsN', 170); tries++) {
        const x = (r2() - .5) * 60, z = (r2() - .5) * 46;
        if ((x / 12.2) ** 2 + (z / 8.1) ** 2 < 1) continue;
        let near = false;
        for (const [px, pz] of pathSamples) if ((px - x) ** 2 + (pz - z) ** 2 < 1.0) { near = true; break; }
        if (near || spots.some(([sx, sz]) => (sx - x) ** 2 + (sz - z) ** 2 < 1.3)) continue;
        spots.push([x, z, .75 + r2() * .6]); added++;
      }
    }
    const trunks = new T.InstancedMesh(unitCapsule, m.bark, spots.length);
    const crowns = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), wind.apply(new T.MeshStandardMaterial({roughness:.8}), {instanced:true, strength:.05}), spots.length * 5);
    const shade = ['#6f8c66', '#87a173', '#a0b486', '#7b9a6f', '#b4c294'].map(c => new T.Color(c));
    let c = 0;
    spots.forEach(([x, z, s], i) => {
      wd.position.set(x, .45 * s, z); wd.rotation.set(0, 0, 0); wd.scale.set(.12 * s, .57 * s, .12 * s); wd.updateMatrix(); trunks.setMatrixAt(i, wd.matrix);
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * Math.PI * 2 + random(), r = k === 4 ? 0 : (.28 + random() * .2) * s, cr = (k === 4 ? .42 : .32 + random() * .14) * s;
        wd.position.set(x + Math.cos(a) * r, (k === 4 ? 1.35 : 1.0 + random() * .35) * s, z + Math.sin(a) * r);
        wd.scale.set(cr, cr * 1.15, cr); wd.updateMatrix();
        crowns.setMatrixAt(c, wd.matrix); crowns.setColorAt(c++, shade[(i + k) % 5]);
      }
    });
    for (const inst of [trunks, crowns]) { inst.castShadow = true; inst.receiveShadow = true; garden.add(inst); }
    return {spots, trunks, crowns};
  })();
  function ghostTrees(subject, strength) {
    for (const item of trees) {
      // A tree hides the subject when it stands between it and the camera and overlaps it on screen.
      const dx = item.center.x - subject.x, dz = item.center.z - subject.z;
      const toward = dx * viewDir.x + dz * viewDir.z;
      const side = Math.abs(dx * viewDir.z - dz * viewDir.x);
      const hide = strength > .5 && toward > .1 && toward < 4.4 && side < item.radius + .7;
      if (hide === item.ghost) continue;
      item.ghost = hide;
      for (const part of item.parts) {
        if (hide) { part.userData.material = part.material; part.material = ghostOf(part.material); }
        else { part.material = part.userData.material; }
      }
    }
  }

  // ---------- Benches, lamps, bins ----------
  const benches = [];
  function bench(x, z, rotation) {
    const b = group(garden, x, .022, z); b.rotation.y = rotation; b.scale.setScalar(1.2);
    for (const lx of [-.55, .55]) {
      block(m.iron, b, lx, .19, 0, .07, .38, .34, .3);
      block(m.iron, b, lx, .4, .06, .07, .06, .2, .4);
      const back = block(m.iron, b, lx, .5, -.15, .06, .5, .06, .4); back.rotation.x = -.12;
    }
    // Seat .31 deep (front edge at z .155): shallower than a sitter's thigh, so the knees clear the front and the shins hang in front of it.
    for (const lz of [-.12, -.04, .04, .12]) block(m.wood, b, 0, .36, lz, 1.24, .04, .07, .35);
    for (const y of [.52, .64]) { const slat = block(m.wood, b, 0, y, -.17 + (y - .52) * -.15, 1.24, .085, .035, .35); slat.rotation.x = -.12; }
    benches.push(b);
    return b;
  }
  bench(-6.93, -.45, .28); bench(2.67, 2.50, -.35); bench(-3.45, -2.42, .34); bench(6.42, -2.21, .17);
  const lampSpots = [[-7.33, 2.72], [-.33, 3.99], [8.82, .74], [3.48, -4.39], [-5.65, -3.35], [-9.28, -.44], [5.3, 4.3], [-2.6, -4.6]];
  const lampsKit = group(garden), binsKit = group(garden);
  for (const [x, z] of lampSpots) {
    drum(m.iron, lampsKit, x, .6, z, .032, 1.2, .032);
    drum(m.iron, lampsKit, x, .06, z, .08, .1, .08);
    ball(m.pillar, lampsKit, x, 1.24, z, .085, .095, .085);
  }
  const binSpots = [[2.0, 2.85], [-7.6, -.95], [5.9, -2.0]];
  for (const [x, z] of binSpots) { drum(m.iron, binsKit, x, .2, z, .1, .4, .1); drum(m.iron, binsKit, x, .41, z, .11, .03, .11); }

  // ---------- Pavilion and PawAI ----------
  const pavilion = group(garden, 1.3, .03, -3.14);
  block(m.pillar, pavilion, 0, .05, 0, 2.15, .1, 1.55, .3);
  for (const x of [-.86, .86]) for (const z of [-.6, .6]) block(m.pillar, pavilion, x, .7, z, .11, 1.3, .11, .4);
  const roofGeometry = new T.ConeGeometry(1, 1, 4, 1); roofGeometry.rotateY(Math.PI / 4); roofGeometry.translate(0, .5, 0);
  const roof = mesh(roofGeometry, material('#d95a48', {roughness:.6, flatShading:true}), pavilion, 0, 1.33, 0); roof.scale.set(1.75, .62, 1.3);
  block(m.pillar, pavilion, 0, 1.33, 0, 2.3, .07, 1.7, .3);
  ball(m.pillar, pavilion, 0, 1.98, 0, .07, .07, .07);
  for (let i = 0; i < 9; i++) block(m.pathStone, garden, 1.30, .034, -1.42 - i * .118, .36, .03, .09, .3);
  const coral = material('#e9705c', {roughness:.42});
  const pawai = group(scene, 1.42, .04, -2.02);
  const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 128;
  const glowCtx = glowCanvas.getContext('2d');
  const glowGradient = glowCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glowGradient.addColorStop(0, '#ff907fcc'); glowGradient.addColorStop(1, '#ff907f00');
  glowCtx.fillStyle = glowGradient; glowCtx.fillRect(0, 0, 128, 128);
  const glowTexture = new T.CanvasTexture(glowCanvas); glowTexture.colorSpace = T.SRGBColorSpace;
  const glow = new T.Mesh(new T.PlaneGeometry(1.7, 1.7), new T.MeshBasicMaterial({map:glowTexture, transparent:true, depthWrite:false}));
  glow.rotation.x = -Math.PI / 2; glow.position.y = .03; pawai.add(glow);
  // PawAI appears as the app's sparkle mark (SF Symbol "sparkles"), hovering over a small plinth.
  drum(m.pillar, pawai, 0, .07, 0, .24, .14, .24);
  function sparkleGeometry(size) {
    const s = new T.Shape(), k = .16;
    s.moveTo(0, 1); s.quadraticCurveTo(k, k, 1, 0); s.quadraticCurveTo(k, -k, 0, -1); s.quadraticCurveTo(-k, -k, -1, 0); s.quadraticCurveTo(-k, k, 0, 1);
    const g = new T.ExtrudeGeometry(s, {depth:.22, bevelEnabled:true, bevelThickness:.09, bevelSize:.07, bevelSegments:4, curveSegments:18});
    g.center(); g.scale(size, size, size);
    return g;
  }
  const pawaiBody = group(pawai, 0, .6, 0);
  mesh(sparkleGeometry(.36), coral, pawaiBody);
  const sparkleSmall = mesh(sparkleGeometry(.13), material('#ff907f', {roughness:.4}), pawaiBody, .3, .28, .02);
  pawaiBody.rotation.x = -.45;

  // ---------- Places that make the park feel lived in ----------
  // Fetch lawn and the dog agility course.
  const field = group(garden, 6.14, .025, 1.90);
  const meadow = drum(material('#b7bd90', {map:turf}), field, 0, 0, 0, 2.78, .017, 1.54); meadow.castShadow = false;
  const agility = group(garden, 7.55, .03, -1.75); agility.rotation.y = -.35;
  for (const [x, z] of [[-.7, 0], [.7, 0]]) {
    for (const side of [-.32, .32]) drum(m.cream, agility, x, .28, z + side, .03, .56, .03);
    drum(m.coral, agility, x, .34, z, .022, .64, .022).rotation.x = Math.PI / 2;
  }
  const tunnel = mesh(new T.CylinderGeometry(.2, .2, .9, 28, 1, true), material('#e9705c', {side:T.DoubleSide, roughness:.6}), agility, 0, .2, .75);
  tunnel.rotation.z = Math.PI / 2;
  for (let i = 0; i < 6; i++) drum(i % 2 ? m.coral : m.cream, agility, -.75 + i * .3, .3, -.7, .022, .6, .022);
  // Cat terrace with a cat tower.
  const terrace = group(garden, -7.22, .024, -.35);
  drum(material('#e6cfae', {map:gravel}), terrace, 0, .005, 0, 1.7, .022, 1.15);
  block(material('#dcc6a8'), terrace, -.42, .145, -.95, 1.94, .30, .26, .2);
  block(m.pillar, terrace, -.42, .31, -.95, 2.02, .047, .32, .4);
  for (const [x, z] of [[-.96, -.67], [.32, -.72], [.63, -.80]]) {
    ball(m.leaves[3], terrace, x, .20, z, .17, .23, .15);
    ball(m.bloom[Math.round(Math.abs(x) * 7) % 3], terrace, x, .37, z, .055, .045, .055);
  }
  const catTower = group(terrace, -1.0, 0, .3);
  const rope = material('#d8c3a0', {roughness:1});
  drum(rope, catTower, 0, .4, 0, .06, .8, .06); drum(rope, catTower, .26, .25, .1, .05, .5, .05);
  block(m.cream, catTower, .05, .82, 0, .42, .06, .36, .4); block(m.cream, catTower, .26, .52, .1, .3, .05, .28, .4);
  block(material('#efd9c8'), catTower, 0, .02, .05, .62, .04, .5, .4);
  // Picnic, café cart and the dog water station.
  const picnic = group(garden, -2.55, .036, -3.55); picnic.rotation.y = .25;
  const blanket = new T.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff4ea'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#e9705c'; for (let i = 0; i < 8; i += 2) { x.fillRect(i * 8, 0, 8, 64); x.fillRect(0, i * 8, 64, 8); } return c; })());
  blanket.colorSpace = T.SRGBColorSpace; blanket.magFilter = T.NearestFilter;
  const cloth = mesh(new T.PlaneGeometry(1.1, .85), new T.MeshStandardMaterial({map:blanket, roughness:.9}), picnic, 0, .01, 0); cloth.rotation.x = -Math.PI / 2; cloth.castShadow = false;
  block(material('#b98a5b'), picnic, .3, .1, -.15, .3, .18, .2, .3);
  drum(m.cream, picnic, -.25, .03, .15, .12, .04, .12);
  const cafe = group(garden, 4.45, .03, -3.95); cafe.rotation.y = -.15;
  block(m.cream, cafe, 0, .42, 0, 1.0, .62, .55, .15);
  block(m.coral, cafe, 0, .77, 0, 1.06, .08, .6, .3);
  for (const x of [-.36, .36]) drum(m.iron, cafe, x, .12, .3, .12, .04, .12).rotation.x = Math.PI / 2;
  drum(m.iron, cafe, .55, .95, -.05, .02, 1.85, .02);
  const umbrella = mesh(new T.ConeGeometry(.7, .28, 12), material('#ffe1d9', {roughness:.7}), cafe, .55, 1.85, -.05);
  for (const [x, z] of [[1.25, .65], [-.9, .8]]) { drum(m.cream, cafe, x, .32, z, .2, .03, .2); drum(m.iron, cafe, x, .16, z, .025, .32, .025); }
  const fountain = group(garden, -6.55, .03, 1.75);
  drum(m.stone, fountain, 0, .3, 0, .1, .6, .1); drum(m.stone, fountain, 0, .62, 0, .18, .06, .18); drum(m.water, fountain, 0, .655, 0, .14, .01, .14);
  drum(m.stone, fountain, .28, .04, .05, .15, .05, .15); drum(m.water, fountain, .28, .068, .05, .11, .01, .11);
  // Flower beds and grass.
  const bedSpots = [[-1.5, -4.35, .7, .3], [3.0, -1.6, .55, .3], [-5.2, 3.0, .6, .28], [0.7, 2.55, .5, .28], [8.3, 2.95, .45, .25], [-8.9, -1.9, .45, .3], [6.0, 4.0, .5, .22], [-3.95, -1.0, .45, .25]];
  const flowerColors = ['#e9705c', '#ffb7a8', '#fff1dc', '#f2c14e', '#ffe1d9'].map(c => new T.Color(c));
  const flowerCount = bedSpots.length * 26;
  const flowers = new T.InstancedMesh(new T.SphereGeometry(.05, 7, 5), new T.MeshStandardMaterial({roughness:.7}), flowerCount);
  const leafy = new T.InstancedMesh(new T.SphereGeometry(.13, 9, 6), new T.MeshStandardMaterial({roughness:.85}), bedSpots.length * 9);
  const dummy = new T.Object3D();
  let fi = 0, li = 0;
  for (const [bx, bz, rx, rz] of bedSpots) {
    block(material('#cdb79a'), garden, bx, .06, bz, rx * 2.2, .1, rz * 2.4, .4);
    for (let k = 0; k < 9; k++) {
      dummy.position.set(bx + (random() - .5) * rx * 1.8, .17, bz + (random() - .5) * rz * 1.8); dummy.scale.set(1, .75, 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      leafy.setMatrixAt(li, dummy.matrix); leafy.setColorAt(li++, new T.Color(m.leaves[k % 5].color));
    }
    for (let k = 0; k < 26; k++) {
      dummy.position.set(bx + (random() - .5) * rx * 2, .26 + random() * .05, bz + (random() - .5) * rz * 2); dummy.scale.setScalar(.8 + random() * .6); dummy.updateMatrix();
      flowers.setMatrixAt(fi, dummy.matrix); flowers.setColorAt(fi++, flowerColors[(k + Math.round(Math.abs(bx * 3))) % flowerColors.length]);
    }
  }
  for (const inst of [flowers, leafy]) { inst.castShadow = true; inst.receiveShadow = true; garden.add(inst); }
  const tuftGeometry = new T.ConeGeometry(.035, .14, 5); tuftGeometry.translate(0, .07, 0);
  const tufts = new T.InstancedMesh(tuftGeometry, wind.apply(new T.MeshStandardMaterial({roughness:.9}), {instanced:true, strength:.25}), 2200);
  let tuftCount = 0;
  const tuftColors = ['#8f9d6b', '#a6b07f', '#7f9064', '#b4bb8b'].map(c => new T.Color(c));
  for (let tries = 0; tries < 16000 && tuftCount < 2200; tries++) {
    const x = (random() - .5) * 52, z = (random() - .5) * 40;
    if (!clearOf(x, z, .05)) continue;
    for (let k = 0; k < 3 && tuftCount < 2200; k++) {
      dummy.position.set(x + (random() - .5) * .12, .02, z + (random() - .5) * .12); dummy.rotation.set((random() - .5) * .5, random() * 3, (random() - .5) * .5); dummy.scale.setScalar(.7 + random() * .7); dummy.updateMatrix();
      tufts.setMatrixAt(tuftCount, dummy.matrix); tufts.setColorAt(tuftCount++, tuftColors[k % 4]);
    }
  }
  tufts.count = tuftCount; tufts.receiveShadow = true; garden.add(tufts);
  const pebbles = [];
  for (let i = 0; i < 14; i++) {
    const x = (random() - .5) * 21, z = (random() - .5) * 13;
    if (!clearOf(x, z, .2)) continue;
    pebbles.push([x, z, .14 + random() * .14]);   // real rocks go here once the plant models load (nature.js)
  }
  // A short jetty from the pond's east bank into the water: planks across, posts in the water.
  const jetty = group(garden, -1.05, .04, 2.45);
  for (let i = 0; i < 11; i++) block(m.wood, jetty, -.5 + i * .1, .085, 0, .085, .05, .52, .3);
  for (const x of [-.48, -.05]) for (const z of [-.23, .23]) drum(m.bark, jetty, x, .02, z, .035, .16, .035);
  // Merge the still scenery: each tree on its own (so it can fade when it hides a subject), then everything else.
  const leafy3 = new Set([...m.leaves, m.frond, ...m.bloom, blossom, blossomPink]);
  for (const item of trees) item.parts = bake(item.group, {sway:o => leafy3.has(o.material) ? 1 : 0});
  const inTree = new Set(trees.map(item => item.group));
  const kits = {lamps:lampsKit, bins:binsKit, pads:padsKit, fountain};
  for (const kit of Object.values(kits)) bake(kit, {skip:o => o === umbrella || o.material === m.water});
  const kitSet = new Set(Object.values(kits));
  bake(garden, {skip:o => kitSet.has(o.parent) || o === umbrella || o.material === m.water || inTree.has(o.parent) || trees.some(item => item.parts.includes(o))});
  // Butterflies over the beds.
  const butterflies = [];
  for (let i = 0; i < 6; i++) {
    const g = group(scene); const [bx, bz] = bedSpots[i % bedSpots.length];
    const wingGeo = new T.CircleGeometry(.05, 10); wingGeo.scale(1, 1.3, 1);
    const wingMat = new T.MeshStandardMaterial({color:i % 2 ? '#e9705c' : '#fff1dc', side:T.DoubleSide, roughness:.6});
    const wings = [-1, 1].map(side => { const pivot = group(g); const w = mesh(wingGeo, wingMat, pivot, side * .045, 0, 0); w.rotation.x = -Math.PI / 2; w.castShadow = false; return pivot; });
    butterflies.push({g, wings, bx, bz, phase:i * 1.7});
  }

  // A few birds cross the sky now and then; their shadows sweep over the lawn.
  const birds = [];
  const birdMat = material('#4a4448', {side:T.DoubleSide});
  const birdWing = new T.PlaneGeometry(.16, .07); birdWing.translate(.08, 0, 0); birdWing.rotateX(-Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const g = group(scene); const wings = [-1, 1].map(side => { const w = mesh(birdWing, birdMat, g); w.scale.x = side; w.receiveShadow = false; return w; });
    ball(birdMat, g, 0, 0, 0, .035, .03, .07).receiveShadow = false;
    g.visible = false;
    birds.push({g, wings, offset:[[0, 0], [-.45, -.3], [-.4, .35], [-.9, .05]][i], phase:i * .9});
  }
  // Park lamps: at dusk each head glows and throws a pool of warm light on the path.
  const lampGlow = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#ffb86a55'); gr.addColorStop(.45, '#ffb86a22'); gr.addColorStop(1, '#ffb86a00'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; return tex;
  })();
  const pools = lampSpots.map(([x, z]) => { const q = new T.PlaneGeometry(1.6, 1.6); q.rotateX(-Math.PI / 2); q.translate(x, .045, z); return q; });
  const lampPools = new T.Mesh(mergeGeometries(pools), new T.MeshBasicMaterial({map:lampGlow, transparent:true, depthWrite:false, blending:T.AdditiveBlending}));
  const lampHeads = new T.InstancedMesh(new T.SphereGeometry(.1, 12, 8), new T.MeshBasicMaterial({color:'#fff0c8'}), lampSpots.length);
  lampSpots.forEach(([x, z], i) => lampHeads.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 1.24, z)));
  for (const o of [lampPools, lampHeads]) { o.visible = false; scene.add(o); }
  // Light follows the visitor's clock: soft and cool in the morning, clear by day, golden from late afternoon with the lamps on.
  const looks = {
    morning:{sun:'#ffe2c2', sunI:2.5, sunAt:[10, 7.5, 7.5], skyTop:'#fff4ea', skyLow:'#ad9886', skyI:1.65, fill:.45, exposure:1.0, lamps:false},
    day:{sun:'#ffd7ad', sunI:2.6, sunAt:[-10, 9.5, 6.5], skyTop:'#fff3ea', skyLow:'#b49a86', skyI:1.75, fill:.42, exposure:1.04, lamps:false},
    dusk:{sun:'#ffb27a', sunI:2.1, sunAt:[-12, 6, 4], skyTop:'#ffe2cf', skyLow:'#a3887c', skyI:1.55, fill:.32, exposure:1.0, lamps:true}
  };
  function lightFor(hour) {
    const look = hour >= 6 && hour < 10 ? looks.morning : hour >= 10 && hour < 17 ? looks.day : looks.dusk;
    sun.color.set(look.sun); sun.intensity = look.sunI; sun.position.set(...look.sunAt);
    sky.color.set(look.skyTop); sky.groundColor.set(look.skyLow); sky.intensity = look.skyI;
    fill.intensity = look.fill; renderer.toneMappingExposure = look.exposure;
    lampPools.visible = lampHeads.visible = look.lamps;
    reshadow();
  }
  const hourParam = new URLSearchParams(location.search).get('hour');
  const lightHour = hourParam !== null ? Number(hourParam) : new Date().getHours();
  lightFor(lightHour);
  // ---------- Cats: three lounging models (CC BY 3.0, credited in the footer and /assets/home/park/LICENSE.txt) ----------
  const cats = [];
  const catFocus = new T.Vector3(-7.35, .4, -.45);
  function placeCat(gltf, height, x, y, z, yaw, colors = {}) {
    const root = gltf.scene;
    root.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      if (colors[o.material.name]) o.material.color.set(colors[o.material.name]);
      o.material.roughness = .82; o.material.metalness = 0;
    });
    const b = new T.Box3().setFromObject(root);
    const s = height / (b.max.y - b.min.y);
    const holder = group(scene, x, y, z); holder.rotation.y = yaw;
    root.scale.setScalar(s); root.position.y = -b.min.y * s;
    holder.add(root);
    const cat = {holder, root, base:s, mixer:null};
    if (gltf.animations.length) { cat.mixer = new T.AnimationMixer(root); cat.mixer.clipAction(gltf.animations[0]).play(); }
    cats.push(cat);
    return cat;
  }

  // ---------- Ducks ----------
  function duck(colors, size) {
    const root = group(scene); root.scale.setScalar(size);
    const body = group(root);
    ball(colors.body, body, 0, .045, 0, .07, .05, .11);
    ball(colors.chest, body, 0, .05, .06, .055, .045, .05);
    const tail = mesh(new T.ConeGeometry(.035, .07, 12), colors.body, body, 0, .07, -.11); tail.rotation.x = -2.1;
    for (const side of [-1, 1]) { const wing = ball(colors.wing, body, side * .05, .07, -.015, .025, .03, .075); wing.rotation.y = side * .12; }
    const head = group(body, 0, .1, .085);
    ball(colors.head, head, 0, .02, 0, .038, .04, .04);
    ball(feather('#e7a24c'), head, 0, .012, .045, .016, .008, .024).castShadow = false;
    return {root, body, head};
  }
  // Roughness .79: ducks bake into their own materials, apart from the scenery (in December only the scenery gets snow on top).
  const feather = color => material(color, {roughness:.79});
  const drakeColors = {body:feather('#c9c1b5'), chest:feather('#8a5a44'), wing:feather('#a89f93'), head:feather('#3f6b55')};
  const henColors = {body:feather('#9c7f62'), chest:feather('#b49272'), wing:feather('#7f6650'), head:feather('#8c7056')};
  const ducklingColors = {body:feather('#ead9a0'), chest:feather('#f1e3b4'), wing:feather('#dcc98f'), head:feather('#e4cf8e')};
  const pondCenter = new T.Vector3(-2.9, .1, 2.37);
  const ducks = [
    {...duck(drakeColors, 1.75), loop:{cx:-.15, cz:.05, rx:.85, rz:.55, speed:.16, phase:0}},
    {...duck(henColors, 1.7), loop:{cx:.25, cz:-.1, rx:.62, rz:.42, speed:-.2, phase:2}},
    ...[0, 1, 2].map(i => ({...duck(ducklingColors, .85), gap:.27 + i * .16}))
  ];
  // Each duck is two pieces: the head (it dips) and the rest.
  for (const d of ducks) { const head = bake(d.head); bake(d.body, {skip:o => head.includes(o)}); }
    const ripples = [];
  for (let i = 0; i < 5; i++) {
    const ring = mesh(new T.RingGeometry(.9, 1, 40), new T.MeshBasicMaterial({color:'#e6f1ec', transparent:true, opacity:0, side:T.DoubleSide, depthWrite:false}), scene, 0, .09, 0);
    ring.rotation.x = -Math.PI / 2; ring.castShadow = false; ring.receiveShadow = false;
    ripples.push({ring, age:i / 5, owner:i % 2});
  }

  // ---------- Fetch ball, leashes and the walk route ----------
  const tennis = ball(material('#dfe86f', {roughness:.6}), scene, 0, -5, 0, .06, .06, .06);
  const leashMaterial = new T.MeshStandardMaterial({color:'#be493a', roughness:.6});
  const leashes = [0, 1].map(() => { const l = new T.Mesh(new T.BufferGeometry(), leashMaterial); l.castShadow = true; l.frustumCulled = false; l.visible = false; scene.add(l); return l; });
  const leashCurve = new T.QuadraticBezierCurve3(new T.Vector3(), new T.Vector3(), new T.Vector3());
  const collars = ['#be493a', '#be493a', '#4f7d6f'].map(color => { const c = mesh(new T.TorusGeometry(.068, .014, 8, 24), material(color), scene); c.visible = false; return c; });

  // ---------- Soft shadows under everything that moves: one draw call for all of them ----------
  const blobTexture = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    // An alpha map is read from the green channel: white is solid, black is clear.
    g.addColorStop(0, '#fff'); g.addColorStop(.45, '#b3b3b3'); g.addColorStop(1, '#000');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  const blobGeometry = new T.PlaneGeometry(2, 2); blobGeometry.rotateX(-Math.PI / 2);
  const blobMaterial = new T.MeshBasicMaterial({color:'#3a2a22', alphaMap:blobTexture, transparent:true, opacity:.38, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2});
  const blobs = [];
  const blobMesh = new T.InstancedMesh(blobGeometry, blobMaterial, 32);
  blobMesh.count = 0; blobMesh.frustumCulled = false; blobMesh.castShadow = blobMesh.receiveShadow = false; blobMesh.renderOrder = 1;
  scene.add(blobMesh);
  const noShadow = object => object.traverse(o => { o.castShadow = false; });
  // A blob follows an object at ground height: r is its radius, long stretches it along the object's heading, ground is the floor below it.
  function addBlob(object, r, {long = 1, ground = .045, fade = 0} = {}) { noShadow(object); blobs.push({object, r, long, ground, fade}); }
  const blobAt = new T.Vector3(), blobQ = new T.Quaternion(), blobS = new T.Vector3(), blobM = new T.Matrix4(), blobE = new T.Euler();
  function updateBlobs() {
    let n = 0;
    for (const b of blobs) {
      if (!b.object.visible || !b.object.parent) continue;
      b.object.getWorldPosition(blobAt);
      // Things in the air (a bird, the ball mid-throw) cast a smaller, fainter shadow the higher they are.
      const ground = b.ground ?? blobAt.y, lift = Math.max(0, blobAt.y - ground), shrink = b.fade ? Math.max(.35, 1 - lift * b.fade) : 1;
      if (b.fade) { blobAt.x -= sun.position.x / sun.position.y * lift; blobAt.z -= sun.position.z / sun.position.y * lift; }
      blobAt.y = ground + .004;
      b.object.getWorldQuaternion(blobQ); blobE.setFromQuaternion(blobQ, 'YXZ'); blobE.set(0, blobE.y, 0); blobQ.setFromEuler(blobE);
      blobS.set(b.r * shrink, 1, b.r * b.long * shrink);
      blobMesh.setMatrixAt(n++, blobM.compose(blobAt, blobQ, blobS));
    }
    blobMesh.count = n; blobMesh.instanceMatrix.needsUpdate = true;
  }
  for (const d of ducks) addBlob(d.root, .085 * d.root.scale.x, {long:1.5, ground:.085});
  addBlob(pawaiBody, .3, {ground:.06, fade:.4});
  addBlob(tennis, .05, {fade:.5});
  for (const b of birds) addBlob(b.g, .07, {long:1.3, fade:.05});
  for (const b of butterflies) noShadow(b.g);
  for (const o of [...leashes, ...collars]) noShadow(o);
  const tracePoints = new Float32Array(361 * 3);
  const traceGeometry = new T.BufferGeometry();
  traceGeometry.setAttribute('position', new T.BufferAttribute(tracePoints, 3));
  const trace = new T.Line(traceGeometry, new T.LineBasicMaterial({color:'#d95a48', transparent:true, opacity:0}));
  trace.frustumCulled = false; scene.add(trace);
  const length = pathCurve.getLength();
  const startU = .69;
  for (let i = 0; i <= 360; i++) {
    const p = pathCurve.getPointAt((startU + i / 360) % 1);
    tracePoints.set([p.x, .056, p.z], i * 3);
  }
  traceGeometry.setDrawRange(0, 1);

  // ---------- Characters ----------
  const people = {};
  // December: a Lapland winter with snow, reindeer, a snowman, a Christmas tree, Santa hats and a sleigh (xmas.js, loaded only
  // in season, before the plants so their pictures are drawn with snow; ?xmas=1 or 0 to check on any date).
  let xmas = null;
  const xmasParam = new URLSearchParams(location.search).get('xmas');
  const xmasReady = !(xmasParam !== null ? xmasParam !== '0' : new Date().getMonth() === 11) ? Promise.resolve()
    : import('./xmas.js?v=3').then(({addChristmas}) => {
      const ground = new Set(), paths = new Set();
      garden.traverse(o => { if (!o.isMesh) return; if (o.material.map === turf || o.material.map === wideTurf) ground.add(o.material); if (o.material.map === gravel) paths.add(o.material); });
      xmas = addChristmas(T, {scene, garden, phone, reduced, bake, material, ground:[...ground], paths:[...paths], keep:new Set([m.water]), people, addBlob, reshadow,
        looks, relight:() => lightFor(lightHour), loader, SkeletonUtils, tufts, trees, words, relabel:() => labels()});
      xmas.update(time); dirty = true; wake();
      if (!playing) draw(true);
    }).catch(error => console.warn('No Christmas this time', error));
  // Chinese New Year: a lion dance, a dragon dance, lanterns and oranges (cny.js), from a week before the holiday to
  // Chap Goh Mei, the 15th day, by the visitor's own date; ?cny=1 or 0 to check on any date.
  let cny = null;
  const LUNAR_NEW_YEAR = {2027:[1, 6], 2028:[0, 26], 2029:[1, 13], 2030:[1, 3]};   // [month from 0, day]
  const lunarSeason = () => {
    const now = new Date(), day = LUNAR_NEW_YEAR[now.getFullYear()];
    if (!day) return false;
    const since = (now - new Date(now.getFullYear(), day[0], day[1])) / 864e5;
    return since >= -7 && since < 15;
  };
  const cnyParam = new URLSearchParams(location.search).get('cny');
  const cnyOn = cnyParam !== null ? cnyParam !== '0' : lunarSeason();
  if (cnyOn) {
    import('./cny.js?v=6').then(({addLunarNewYear}) => {
      cny = addLunarNewYear(T, {scene, garden, phone, reduced, bake, material, mergeGeometries, people, reshadow, lampSpots, words, relabel:() => labels()});
      cny.update(time); dirty = true; wake();
      if (!playing) draw(true);
    }).catch(error => console.warn('No New Year this time', error));
  }
  const characters = [];
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Real plants replace the simple shapes once their models arrive (nature.js); the park goes live after both, or at 10 s.
  let plantDetail = null;   // near trees: pictures in the wide view, models close up (nature.js)
  const natureReady = xmasReady.then(() => import('./nature.js?v=19'))
    .then(({upgradeNature}) => upgradeNature(T, {rich:rich && knob('meadow', 1) && !xmas && !cnyOn, clearOf, pathSamples, dress:xmas && xmas.dress, loader, scene, trees, forest, beds:{spots:bedSpots, flowers, leafy}, tufts, pebbles, pond:{x:-2.9, z:2.37, rx:2.44, rz:1.56, offPath:(x, z, pad) => !pathSamples.some(([px, pz, w]) => (px - x) ** 2 + (pz - z) ** 2 < (w + pad) ** 2)}, wind, sun, hemi:sky, renderer, camera,
      done:({detail}) => { plantDetail = detail; reshadow(); dirty = true; wake(); }}))
    .catch(error => console.warn('Kept the simple plants', error));
  // PREVIEW: artist-made furniture (props.js) after the plants.
  if (rich && knob('props', 1)) natureReady.then(() => import('./props.js?v=1'))
    .then(({upgradeProps}) => upgradeProps(T, {plaza:xmas || cnyOn ? null : plaza, loader, scene, mergeGeometries, kits, lampSpots, binSpots, lilyPads, pond:{x:-2.9, y:.032, z:2.37}, lampHeads, lampPools, dress:xmas && xmas.dress, reshadow}))
    .then(() => { dirty = true; wake(); })
    .catch(error => console.warn('Kept the simple furniture', error));
  function prepare(gltf, height, colors, clone = false) {
    if (!gltf.userData.baseHeight) { const b = new T.Box3().setFromObject(gltf.scene); gltf.userData.baseHeight = b.max.y - b.min.y; }
    const inner = clone ? SkeletonUtils.clone(gltf.scene) : gltf.scene;
    inner.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = true; object.receiveShadow = false; object.frustumCulled = false;
      const name = object.material.name;
      object.material = new T.MeshStandardMaterial({color:colors[name] || object.material.color, roughness:.78});
      object.material.name = name;
    });
    // Measure each model once, from the loaded original, before any clone exists: a fresh clone's skeleton is not posed yet.
    inner.scale.setScalar(height / gltf.userData.baseHeight);
    const holder = group(scene);
    holder.add(inner);
    const mixer = new T.AnimationMixer(inner);
    const actions = {};
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    const character = {holder, inner, mixer, actions, bone:name => inner.getObjectByName(name), weights:{}};
    characters.push(character);
    return character;
  }
  // One draw call per character: its clothes, skin and hair become one skinned mesh, colours carried in the vertices.
  // Runs after every copy is made (copies are coloured by part name). Any mismatch leaves the character as it was.
  const skinMaterial = new T.MeshStandardMaterial({vertexColors:true, roughness:.78});
  function mergeSkin(inner) {
    const parts = [];
    inner.traverse(o => { if (o.isSkinnedMesh) parts.push(o); });
    if (parts.length < 2) return;
    const first = parts[0], bones = first.skeleton.bones;
    if (parts.some(p => p.parent !== first.parent || !p.matrix.equals(first.matrix) || !p.bindMatrix.equals(first.bindMatrix) || p.skeleton.bones.length !== bones.length || p.skeleton.bones.some((b, i) => b !== bones[i]))) return;
    try {
      const geos = parts.map(p => {
        const g = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone();
        for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight'].includes(name)) g.deleteAttribute(name);
        for (const name of ['skinIndex', 'skinWeight']) { const a = g.attributes[name], out = new Float32Array(a.count * 4); for (let i = 0; i < a.count; i++) { out[i * 4] = a.getX(i); out[i * 4 + 1] = a.getY(i); out[i * 4 + 2] = a.getZ(i); out[i * 4 + 3] = a.getW(i); } g.setAttribute(name, new T.BufferAttribute(out, 4)); }
        const c = p.material.color, colors = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < colors.length; i += 3) { colors[i] = c.r; colors[i + 1] = c.g; colors[i + 2] = c.b; }
        g.setAttribute('color', new T.BufferAttribute(colors, 3));
        g.morphAttributes = {};
        return g;
      });
      const merged = mergeGeometries(geos);
      if (!merged) return;
      const mesh = new T.SkinnedMesh(merged, skinMaterial);
      mesh.castShadow = true; mesh.frustumCulled = false;
      mesh.position.copy(first.position); mesh.quaternion.copy(first.quaternion); mesh.scale.copy(first.scale);
      first.parent.add(mesh);
      mesh.bind(first.skeleton, first.bindMatrix);
      for (const p of parts) p.removeFromParent();
    } catch (error) { console.warn('Kept separate parts', error); }
  }
  // Weighted blend: every listed clip plays, its weight eases toward the target (no popping between walk and idle).
  function blend(character, targets, delta, rate = 5) {
    for (const [name, action] of Object.entries(character.actions)) {
      const target = targets[name] ?? 0;
      const current = character.weights[name] ?? target;
      const next = current + (target - current) * Math.min(1, delta * rate);
      character.weights[name] = next;
      if (next > .001 && !action.isRunning()) action.play();
      action.setEffectiveWeight(next);
    }
  }
  // Biscuit is a red and white corgi (as on the Pet ID pages): the Shiba model with short legs, big ears and a stub tail.
  // The clips only turn and move bones, so scaled bones stay scaled; the body is lowered so the paws still reach the ground.
  const CORGI_LEGS = .5;
  function corgi(dog) {
    const lowest = () => {
      dog.inner.updateMatrixWorld(true);
      let min = Infinity;
      dog.inner.traverse(o => { if (o.isSkinnedMesh) { o.skeleton.update(); min = Math.min(min, new T.Box3().setFromObject(o, true).min.y); } });
      return min;
    };
    const before = lowest();
    for (const side of ['L', 'R']) {
      // (The loader drops the dots from bone names: Ear1.L is Ear1L.)
      for (const name of ['FrontShoulder', 'BackShoulder']) dog.bone(name + side)?.scale.set(1.2, CORGI_LEGS, 1.2);
      dog.bone('Ear1' + side)?.scale.setScalar(1.45);
    }
    dog.bone('Torso')?.scale.set(1.08, 1, 1.12);
    dog.bone('Tail1')?.scale.setScalar(.35);
    const after = lowest();
    if (Number.isFinite(before) && Number.isFinite(after)) dog.inner.position.y += before - after;
  }
  // Speeds each clip covers at the sizes used here (measured from foot travel per cycle), so feet do not slide.
  const NATURAL = {personWalk:1.14, personRun:3.1, shibaWalk:.53, goldenWalk:.57, goldenRun:2.1};
  function yawToward(current, target, maxStep) {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + Math.max(-maxStep, Math.min(maxStep, diff));
  }
  function seat(character, benchIndex, along) {
    const b = benches[benchIndex];
    // Knees .08 past the seat's front edge so the shins hang in front of it (measured from the bones: knees .23 ahead of the holder).
    character.holder.position.copy(b.position).add(new T.Vector3(along, 0, .23).applyAxisAngle(new T.Vector3(0, 1, 0), b.rotation.y));
    // Hips on the seat, not in it (measured: the sit pose's hips rest .15 too low at this bench's size).
    character.holder.position.y = .2;
    character.holder.rotation.y = b.rotation.y;
    blend(character, {sit:1}, 1, 1);
  }

  const tmpA = new T.Vector3(), tmpB = new T.Vector3(), tmpC = new T.Vector3(), tangent = new T.Vector3(), normal = new T.Vector3();
  const handPos = new T.Vector3(), neckPos = new T.Vector3();
  // Two people walk their dogs round the loop half a lap apart, with the same pauses, so they never meet. A jogger runs the other way.
  const walks = [
    {distance:length * startU, walked:0, beatOffset:0, heading:{person:0, dog:0, init:false}, sniffing:false},
    {distance:length * (startU + .5), walked:0, beatOffset:15.5, heading:{person:0, dog:0, init:false}, sniffing:false}
  ];
  const jog = {distance:length * .2, yaw:0, init:false};
  const thrower = {pos:new T.Vector3(4.15, .03, 2.6), yaw:0};
  const landings = [new T.Vector3(7.55, .07, 1.3), new T.Vector3(7.1, .07, 2.8), new T.Vector3(8.0, .07, 2.05)];
  const fetchState = {phase:'wait', clock:0, round:0, landing:landings[0].clone(), dogPos:new T.Vector3(4.7, .03, 2.1), dogYaw:1.5, dogSpeed:0, ball:'hand', ballT:0, bounce:0, ballFrom:new T.Vector3()};

  let ready = false;
  Promise.all(['womancasual', 'shiba', 'man1216', 'husky', 'longsleeves', 'cat-ginger', 'cat-white', 'cat-black'].map(name => loader.loadAsync('/assets/home/park/' + name + '.glb')))
    .then(async ([woman, shiba, man, husky, sitter, catGinger, catWhite, catBlack]) => {
      // Set up a few characters per frame, so the page stays responsive while the park fills in.
      const frameBreak = () => new Promise(resolve => requestAnimationFrame(() => resolve()));
      placeCat(catGinger, .56, -6.9, .045, -.05, -.9);
      placeCat(catWhite, .3, -7.45, .356, -1.28, 1.15);
      placeCat(catBlack, .46, -8.12, .875, -.05, .9);
      await frameBreak();
      people.walker = prepare(woman, 1.55, {Shirt:'#e9705c', Pants:'#3c3940', Shoes:'#f4efe8', Socks:'#f4efe8', Hair:'#3a2a24', HairBase:'#3a2a24', Skin:'#c99677'});
      people.dog = prepare(shiba, .6, {Main:'#cf8340', Main_Light:'#fbf0e1', Black:'#3a2c27'});
      corgi(people.dog);
      await frameBreak();
      people.walker2 = prepare(woman, 1.5, {Shirt:'#5d8f8a', Pants:'#efe3cf', Shoes:'#3c3940', Socks:'#3c3940', Hair:'#c8a070', HairBase:'#c8a070', Skin:'#f0c8a8'}, true);
      people.dog2 = prepare(husky, .66, {}, true);
      await frameBreak();
      people.thrower = prepare(man, 1.58, {Shirt:'#6f8ea3', Pants:'#d8c6a6', Socks:'#f4efe8', Hair:'#2b2320', Skin:'#a97556'});
      people.jogger = prepare(man, 1.58, {Shirt:'#f2c14e', Pants:'#3c3940', Socks:'#f4efe8', Hair:'#3a2a24', Skin:'#d9a27e'}, true);
      await frameBreak();
      people.golden = prepare(husky, .68, {Material:'#c98b46', 'Material.001':'#f2dcb6'});
      people.sitter = prepare(sitter, 1.55, {Shirt:'#efe3cf', Pants:'#56525a', Hair:'#2d2522', Skin:'#e0b393'});
      await frameBreak();
      people.sitter2 = prepare(sitter, 1.5, {Shirt:'#d95a48', Pants:'#3c3940', Hair:'#5a4030', Skin:'#c48a68'}, true);
      people.barista = prepare(sitter, 1.55, {Shirt:'#fbf1e4', Pants:'#3c3940', Hair:'#2b2320', Skin:'#b07a5a'}, true);
      await frameBreak();
      people.picnicDog = prepare(shiba, .52, {Main:'#efe6da', Main_Light:'#fff8f0', Black:'#3a2c27'}, true);
      seat(people.sitter, 1, .2);
      seat(people.sitter2, 0, -.25);
      people.barista.holder.position.set(4.5, .03, -3.35); people.barista.holder.rotation.y = .2;
      people.picnicDog.holder.position.set(-2.0, .03, -3.25); people.picnicDog.holder.rotation.y = -2.2;
      people.thrower.holder.position.copy(thrower.pos);
      for (const character of characters) mergeSkin(character.inner);
      // Walkers, dogs and the fetch players move, so they get blobs; people sitting still keep real shadows (drawn once, below).
      for (const name of ['walker', 'walker2', 'thrower', 'jogger']) addBlob(people[name].holder, .2);
      for (const name of ['dog', 'dog2', 'golden']) addBlob(people[name].holder, .12, {long:2.2});
      for (const leash of leashes) leash.visible = true;
      for (const collar of collars) collar.visible = true;
      ready = true;
      pose(time, 0);
      reshadow();
      dirty = true; wake();
      if (!playing) draw(true);
      natureReady.then(goLive);
    })
    .catch(error => { console.warn('Park characters could not load', error); goLive(); });
  // The still picture of the park stays until the live scene has its people (or 10 s at most), then the canvas fades in.
  function goLive() { requestAnimationFrame(() => world.classList.add('is-live')); }
  setTimeout(goLive, 10000);

  function updateWalks(seconds, delta) {
    for (const [index, walk] of walks.entries()) {
      const person = index ? people.walker2 : people.walker, dog = index ? people.dog2 : people.dog;
      const beat = (seconds + walk.beatOffset) % 31;
      const stop = smooth(8, 9.2, beat) * (1 - smooth(11.2, 12.4, beat));
      const speed = .8 * (1 - stop);
      walk.distance += speed * delta; walk.walked += speed * delta;
      const u = (walk.distance % length) / length;
      pathCurve.getPointAt(u, tmpA); pathCurve.getTangentAt(u, tangent);
      const targetYaw = Math.atan2(tangent.x, tangent.z);
      if (!walk.heading.init) walk.heading.person = targetYaw;
      walk.heading.person = yawToward(walk.heading.person, targetYaw, Math.max(delta, .001) * 2.4);
      normal.set(tangent.z, 0, -tangent.x);
      person.holder.position.copy(tmpA).addScaledVector(normal, .1); person.holder.position.y = .034;
      person.holder.rotation.y = walk.heading.person;
      // The dog walks a little ahead on the inner side; when it stops it drifts to the verge to sniff.
      const dogU = ((walk.distance + .75) % length) / length;
      pathCurve.getPointAt(dogU, tmpB); pathCurve.getTangentAt(dogU, tmpC);
      const dogTargetYaw = Math.atan2(tmpC.x, tmpC.z) + stop * .9;
      if (!walk.heading.init) { walk.heading.dog = dogTargetYaw; walk.heading.init = true; }
      walk.heading.dog = yawToward(walk.heading.dog, dogTargetYaw, Math.max(delta, .001) * 3);
      normal.set(tmpC.z, 0, -tmpC.x);
      dog.holder.position.copy(tmpB).addScaledVector(normal, -.25 - stop * .28); dog.holder.position.y = .034;
      dog.holder.rotation.y = walk.heading.dog;
      const walkWeight = Math.min(1, speed / .2);
      person.actions.walk.timeScale = Math.max(.35, speed / NATURAL.personWalk);
      dog.actions.walk.timeScale = Math.max(.6, speed / (index ? NATURAL.goldenWalk : NATURAL.shibaWalk * CORGI_LEGS));   // short legs, quick steps
      blend(person, {walk:walkWeight, idle:1 - walkWeight}, delta, 8);
      blend(dog, {walk:walkWeight, sniff:stop > .5 ? 1 - walkWeight : 0, idle:stop > .5 ? 0 : 1 - walkWeight}, delta, 6);
      if (index === 0) {
        if (stop > .75 !== sniffing) { sniffing = stop > .75; paintCallout(); }
        // .8 world units a second reads as a brisk walk: about 1.3 m a second.
        walkedKm = .25 + walk.walked * .0016;
        if (myWalk.state === 'walking') { myWalk.km = walkedKm - myWalk.startKm; myWalk.seconds += delta; }
        traceGeometry.setDrawRange(0, Math.min(361, 1 + Math.floor((walk.distance - length * startU) / length * 360)));
      }
    }
    // The jogger runs the loop the other way, on the outer edge of the path.
    jog.distance -= 2.3 * delta;
    const u = (((jog.distance % length) + length) % length) / length;
    pathCurve.getPointAt(u, tmpA); pathCurve.getTangentAt(u, tangent);
    const yaw = Math.atan2(-tangent.x, -tangent.z);
    if (!jog.init) { jog.yaw = yaw; jog.init = true; }
    jog.yaw = yawToward(jog.yaw, yaw, Math.max(delta, .001) * 3);
    normal.set(tangent.z, 0, -tangent.x);
    people.jogger.holder.position.copy(tmpA).addScaledVector(normal, .44); people.jogger.holder.position.y = .034;
    people.jogger.holder.rotation.y = jog.yaw;
    people.jogger.actions.run.timeScale = 2.3 / NATURAL.personRun;
    blend(people.jogger, {run:1}, delta, 8);
  }
  function updateLeashes() {
    for (const [index, leash] of leashes.entries()) {
      const person = index ? people.walker2 : people.walker, dog = index ? people.dog2 : people.dog;
      person.bone('PalmR').getWorldPosition(handPos);
      dog.bone('Neck2').getWorldPosition(neckPos);
      collars[index].position.copy(neckPos);
      collars[index].quaternion.setFromEuler(new T.Euler(1.1, walks[index].heading.dog, 0, 'YXZ'));
      const mid = tmpA.copy(handPos).lerp(neckPos, .5);
      mid.y -= Math.max(.02, .36 - handPos.distanceTo(neckPos) * .28);
      leashCurve.v0.copy(handPos); leashCurve.v1.copy(mid); leashCurve.v2.copy(neckPos);
      // Same vertex count every frame: copy the new tube into the existing buffers instead of uploading a new geometry.
      const tube = new T.TubeGeometry(leashCurve, 16, .013, 5, false);
      if (!leash.geometry.attributes.position) { leash.geometry.dispose(); leash.geometry = tube; continue; }
      leash.geometry.attributes.position.array.set(tube.attributes.position.array); leash.geometry.attributes.position.needsUpdate = true;
      leash.geometry.attributes.normal.array.set(tube.attributes.normal.array); leash.geometry.attributes.normal.needsUpdate = true;
      leash.geometry.computeBoundingSphere();
    }
    people.golden.bone('Neck2').getWorldPosition(collars[2].position);
    collars[2].quaternion.setFromEuler(new T.Euler(1.1, fetchState.dogYaw, 0, 'YXZ'));
  }

  function updateFetch(seconds, delta) {
    const s = fetchState, golden = people.golden, man = people.thrower;
    s.clock += delta;
    const hand = man.bone('PalmR').getWorldPosition(tmpC);
    const toLanding = Math.atan2(s.landing.x - thrower.pos.x, s.landing.z - thrower.pos.z);
    let manTargets = {idle:1}, dogRest = 'idle', targetSpeed = 0, steerTo = null;
    if (s.phase === 'wait' && s.request) { s.landing = s.request; s.request = null; s.clock = Math.max(s.clock, 1.1); }
    if (s.phase === 'wait') {
      thrower.yaw = yawToward(thrower.yaw, toLanding, delta * 2);
      s.dogYaw = yawToward(s.dogYaw, toLanding, delta * 2);
      if (s.clock > 1.4) {
        s.phase = 'windup'; s.clock = 0;
        const action = man.actions.throw;
        action.reset(); action.setLoop(T.LoopOnce, 1); action.clampWhenFinished = true; action.timeScale = 1.1;
      }
    } else if (s.phase === 'windup') {
      manTargets = {throw:1};
      if (s.clock > .42) { s.phase = 'chase'; s.clock = 0; s.ball = 'air'; s.ballT = 0; s.ballFrom.copy(hand); }
    } else if (s.phase === 'chase') {
      manTargets = s.clock < .5 ? {throw:1} : {idle:1};
      if (s.clock > .18) { steerTo = s.landing; targetSpeed = 1.9; }
      if (s.ball === 'ground' && Math.hypot(s.landing.x - s.dogPos.x, s.landing.z - s.dogPos.z) < .42) { s.phase = 'pickup'; s.clock = 0; }
    } else if (s.phase === 'pickup') {
      dogRest = 'sniff';
      if (s.clock > .55) { s.phase = 'return'; s.clock = 0; s.ball = 'mouth'; }
    } else if (s.phase === 'return') {
      thrower.yaw = yawToward(thrower.yaw, Math.atan2(s.dogPos.x - thrower.pos.x, s.dogPos.z - thrower.pos.z), delta * 2);
      steerTo = tmpA.copy(thrower.pos).addScaledVector(tmpB.set(Math.sin(thrower.yaw), 0, Math.cos(thrower.yaw)), .78);
      const left = Math.hypot(steerTo.x - s.dogPos.x, steerTo.z - s.dogPos.z);
      targetSpeed = Math.min(.85, .15 + left * .6);
      if (left < .14) {
        s.phase = 'drop'; s.clock = 0; s.ball = 'ground'; s.landing = tennis.position.clone().setY(.06);
        const clap = man.actions.clap; clap.reset(); clap.setLoop(T.LoopRepeat, 2); clap.timeScale = 1.2;
      }
    } else if (s.phase === 'drop') {
      manTargets = s.clock < 1.6 ? {clap:1} : {idle:1};
      s.dogYaw = yawToward(s.dogYaw, Math.atan2(thrower.pos.x - s.dogPos.x, thrower.pos.z - s.dogPos.z), delta * 3);
      if (s.clock > 1.9 && s.ball === 'ground') { s.ball = 'pickup'; s.ballT = 0; s.ballFrom.copy(tennis.position); }
      if (s.clock > 2.6) { s.phase = 'wait'; s.clock = 0; s.round++; s.landing = landings[s.round % landings.length].clone(); }
    }
    // Steering: the dog turns at a limited rate, so its runs are arcs, never snaps.
    if (steerTo) {
      const desired = Math.atan2(steerTo.x - s.dogPos.x, steerTo.z - s.dogPos.z);
      s.dogYaw = yawToward(s.dogYaw, desired, delta * (s.dogSpeed > 1 ? 3.2 : 4.5));
      targetSpeed *= Math.max(.25, Math.cos(desired - s.dogYaw));
    }
    s.dogSpeed += (targetSpeed - s.dogSpeed) * Math.min(1, delta * 3.2);
    s.dogPos.x += Math.sin(s.dogYaw) * s.dogSpeed * delta;
    s.dogPos.z += Math.cos(s.dogYaw) * s.dogSpeed * delta;
    golden.holder.position.copy(s.dogPos);
    golden.holder.rotation.y = s.dogYaw;
    man.holder.rotation.y = thrower.yaw;
    if (s.ball === 'hand') tennis.position.copy(hand);
    else if (s.ball === 'air') {
      s.ballT += delta;
      const k = Math.min(1, s.ballT / 1.15);
      tennis.position.lerpVectors(s.ballFrom, s.landing, k);
      tennis.position.y = T.MathUtils.lerp(s.ballFrom.y, .06, k) + 1.5 * Math.sin(Math.PI * k);
      if (k >= 1) { s.ball = 'ground'; s.bounce = 0; }
    } else if (s.ball === 'ground') {
      s.bounce += delta;
      tennis.position.set(s.landing.x, .06 + .14 * Math.abs(Math.sin(s.bounce * 7)) * Math.exp(-s.bounce * 3.2), s.landing.z);
    } else if (s.ball === 'mouth') {
      golden.bone('Head').getWorldPosition(tennis.position);
      tennis.position.addScaledVector(tmpB.set(Math.sin(s.dogYaw), 0, Math.cos(s.dogYaw)), .13);
      tennis.position.y -= .06;
    } else if (s.ball === 'pickup') {
      s.ballT += delta;
      const k = smooth(0, .55, s.ballT);
      tennis.position.lerpVectors(s.ballFrom, hand, k);
      tennis.position.y += .25 * Math.sin(Math.PI * k);
      if (k >= 1) s.ball = 'hand';
    }
    const run = T.MathUtils.clamp((s.dogSpeed - .8) / .5, 0, 1);
    const walk = T.MathUtils.clamp(s.dogSpeed / .25, 0, 1) * (1 - run);
    golden.actions.run.timeScale = Math.max(.7, s.dogSpeed / NATURAL.goldenRun);
    golden.actions.walk.timeScale = Math.max(.6, s.dogSpeed / NATURAL.goldenWalk);
    const rest = Math.max(0, 1 - run - walk);
    blend(golden, {run, walk, idle:dogRest === 'idle' ? rest : 0, sniff:dogRest === 'sniff' ? rest : 0}, delta, 7);
    blend(man, manTargets, delta, 7);
  }

  function updateAmbient(seconds, delta) {
    blend(people.barista, {idle:1}, delta);
    blend(people.picnicDog, {sniff:(seconds % 12) < 7 ? 1 : 0, idle:(seconds % 12) < 7 ? 0 : 1}, delta, 2);
  }
  function updateCats(seconds, delta) {
    for (const [i, cat] of cats.entries()) {
      if (cat.mixer) cat.mixer.update(delta);
      else cat.root.scale.y = cat.base * (1 + .018 * Math.sin(seconds * 2.1 + i * 1.7));
    }
  }
  function updateDucks(seconds, delta) {
    // Ducklings ride the hen's own loop a fixed distance behind her, so they move as smoothly as she does.
    const hen = ducks[1].loop;
    const loopPoint = (loop, angle) => [pondCenter.x + loop.cx + Math.cos(angle) * loop.rx, pondCenter.z + loop.cz + Math.sin(angle) * loop.rz];
    for (const [i, d] of ducks.entries()) {
      const loop = d.loop || hen;
      const lag = d.loop ? 0 : d.gap / ((hen.rx + hen.rz) / 2);
      const a = seconds * loop.speed + loop.phase - Math.sign(loop.speed) * lag;
      const [x, z] = loopPoint(loop, a);
      const [ax, az] = loopPoint(loop, a + Math.sign(loop.speed) * .05);
      d.root.position.set(x, .088 + .004 * Math.sin(seconds * 2.3 + i), z);
      d.root.rotation.y = Math.atan2(ax - x, az - z);
      const dip = d.loop ? Math.max(0, Math.sin(seconds * .55 + i * 1.7) - .93) / .07 : 0;
      d.head.rotation.x = dip * 1.2;
    }
    for (const r of ripples) {
      r.age += delta / 2.6;
      if (r.age >= 1) { r.age = 0; r.ring.position.set(ducks[r.owner].root.position.x, .089, ducks[r.owner].root.position.z); }
      r.ring.scale.setScalar(.05 + r.age * .36);
      r.ring.material.opacity = .45 * (1 - r.age);
    }
  }
  function updateBirds(seconds) {
    // One crossing every 26 s, taking 9 s, on a different line each time.
    const cycle = Math.floor(seconds / 26), t = (seconds % 26) / 9;
    const lane = ((cycle * 7) % 5 - 2) * 1.6, flip = cycle % 2 ? -1 : 1;
    for (const b of birds) {
      b.g.visible = t < 1;
      if (!b.g.visible) continue;
      const x = flip * (-16 + t * 32) + b.offset[0] * flip, z = lane + b.offset[1] + Math.sin(t * 6 + b.phase) * .15;
      b.g.position.set(x, 3.4 + Math.sin(t * 9 + b.phase) * .08, z);
      b.g.rotation.y = flip > 0 ? Math.PI / 2 : -Math.PI / 2;
      const flap = Math.sin(seconds * 11 + b.phase) * .7;
      b.wings[0].rotation.z = flap; b.wings[1].rotation.z = -flap;
    }
  }
  function updateButterflies(seconds) {
    for (const b of butterflies) {
      const t = seconds * .6 + b.phase;
      b.g.position.set(b.bx + Math.sin(t) * .55, .45 + .12 * Math.sin(t * 2.3), b.bz + Math.cos(t * .8) * .35);
      b.g.rotation.y = Math.atan2(Math.cos(t), -.8 * Math.sin(t * .8));
      const flap = .9 * Math.sin(seconds * 22 + b.phase);
      b.wings[0].rotation.z = flap; b.wings[1].rotation.z = -flap;
    }
  }

  const smooth = (a, b, x) => { const t = T.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function pose(seconds, delta) {
    wind.time.value = seconds;
    if (xmas) xmas.update(seconds, delta);
    if (cny) cny.update(seconds);
    pawaiBody.position.y = .6 + .04 * Math.sin(seconds * 1.6);
    pawaiBody.rotation.y = .45 * Math.sin(seconds * .5);
    sparkleSmall.scale.setScalar(.85 + .15 * Math.sin(seconds * 2.4));
    glow.material.opacity = .55 + .25 * Math.sin(seconds * 1.6);
    umbrella.rotation.y = seconds * .05;
    updateCats(seconds, delta);
    updateDucks(seconds, delta);
    updateButterflies(seconds);
    updateBirds(seconds);
    updateReactions(delta);
    fadeAim(delta);
    if (!ready) return;
    updateWalks(seconds, delta);
    updateFetch(seconds, delta);
    updateAmbient(seconds, delta);
    for (const character of characters) character.mixer.update(delta);
    scene.updateMatrixWorld(true);
    updateLeashes();
  }

  // ---------- Things to try: tap an animal, throw the ball, start a walk; the view leans a little with the pointer ----------
  const raycaster = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0), ndc = new T.Vector2();
  const reactions = [], sayings = [];
  // Who can be tapped: [kind, the object that moves, the part that hops, its height, hop height in that part's units].
  function pets() {
    const list = [];
    if (ready) for (const name of ['dog', 'dog2', 'golden', 'picnicDog']) if (people[name]) list.push(['dog', people[name].holder, people[name].inner, .5, .16]);
    for (const cat of cats) list.push(['cat', cat.holder, cat.root, .45, .12]);
    for (const d of ducks.slice(0, 2)) list.push(['duck', d.root, d.body, .2, .03]);
    return list;
  }
  function pickPet(x, y, width, height) {
    let best = null, bestScore = Infinity;
    for (const pet of pets()) {
      pet[1].getWorldPosition(tmpA);
      const [bx, by, inside] = toScreen(tmpA, width, height);
      const [, ty] = toScreen(tmpA.add(tmpC.set(0, pet[3], 0)), width, height);
      if (!inside) continue;
      const reach = Math.max(26, (by - ty) * .9), cy = (by + ty) / 2;
      const d = Math.hypot(bx - x, cy - y);
      if (d < reach && d / reach < bestScore) { bestScore = d / reach; best = pet; }
    }
    return best;
  }
  function react(pet) {
    const [kind, mover, part, height, hop] = pet;
    if (reactions.some(r => r.part === part)) return;
    if (part.userData.restY === undefined) part.userData.restY = part.position.y;
    reactions.push({kind, part, hop, t:0});
    const el = document.createElement('span');
    el.className = 'pet-say'; el.textContent = words[lang].say[kind]; el.setAttribute('aria-hidden', 'true');
    world.append(el);
    const say = {el, mover, height};
    sayings.push(say);
    setTimeout(() => { el.remove(); sayings.splice(sayings.indexOf(say), 1); }, 1500);
    dirty = true; wake();
  }
  function updateReactions(delta) {
    for (let i = reactions.length - 1; i >= 0; i--) {
      const r = reactions[i];
      r.t += delta;
      // Dogs bounce twice, cats once, ducks bob.
      const span = r.kind === 'dog' ? 1 : .7, k = Math.min(1, r.t / span);
      const lift = r.kind === 'dog' ? Math.abs(Math.sin(k * Math.PI * 2)) : Math.sin(k * Math.PI);
      r.part.position.y = r.part.userData.restY + lift * r.hop;
      if (k >= 1) { r.part.position.y = r.part.userData.restY; reactions.splice(i, 1); }
    }
  }
  function placeSayings(width, height) {
    for (const say of sayings) {
      say.mover.getWorldPosition(tmpA).add(tmpC.set(0, say.height + .15, 0));
      const [x, y] = toScreen(tmpA, width, height);
      say.el.style.left = x + 'px'; say.el.style.top = y + 'px';
    }
  }
  // A tap on the fetch lawn sends the next ball there; the dog chases it as usual.
  const fetchLawn = {x:6.14, z:1.9, rx:2.5, rz:1.4};
  const aim = new T.Mesh(new T.RingGeometry(.16, .2, 32), new T.MeshBasicMaterial({color:'#fff8f4', transparent:true, opacity:0, depthWrite:false}));
  aim.rotation.x = -Math.PI / 2; aim.visible = false; scene.add(aim);
  function groundAt(x, y, width, height) {
    ndc.set(x / width * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray.intersectPlane(ground, tmpB);
  }
  function throwTo(point) {
    const dx = (point.x - fetchLawn.x) / fetchLawn.rx, dz = (point.z - fetchLawn.z) / fetchLawn.rz, out = Math.hypot(dx, dz);
    if (out > 1.25) return false;
    const k = out > .85 ? .85 / out : 1;
    // Never at the thrower's feet: at least 1.6 m out.
    const target = new T.Vector3(fetchLawn.x + dx * k * fetchLawn.rx, .07, fetchLawn.z + dz * k * fetchLawn.rz);
    if (target.distanceTo(thrower.pos) < 1.6) target.sub(thrower.pos).setY(0).setLength(1.6).add(thrower.pos).setY(.07);
    fetchState.request = target;
    aim.position.set(target.x, .06, target.z); aim.visible = true; aim.material.opacity = .9; aim.userData.t = 0;
    dirty = true; wake();
    return true;
  }
  function fadeAim(delta) {
    if (!aim.visible) return;
    aim.userData.t += delta;
    aim.material.opacity = Math.max(0, .9 - aim.userData.t * .45);
    aim.scale.setScalar(1 + aim.userData.t * .4);
    if (aim.material.opacity <= 0) aim.visible = false;
  }
  renderer.domElement.addEventListener('click', event => {
    if (loadState !== 'ready') return;
    const box = renderer.domElement.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
    const pet = pickPet(x, y, box.width, box.height);
    if (pet) { react(pet); return; }
    if (ready && (focusZone === 'fetch' || !closeView)) { const point = groundAt(x, y, box.width, box.height); if (point) throwTo(point); }
  });
  // Lean: on a computer the park turns a degree or two toward the pointer; as the page scrolls, the view tips down a little.
  const lean = {x:0, y:0, tx:0, ty:0};
  if (!phone) world.addEventListener('pointermove', event => {
    // Only over the park itself: over a label or button the view holds still, so the label stays under the pointer.
    if (!playing || event.target !== renderer.domElement) return;
    const box = world.getBoundingClientRect();
    lean.tx = (event.clientX - box.left) / box.width - .5;
    lean.ty = (event.clientY - box.top) / box.height - .5;
    // Hovering an animal shows it can be tapped.
    renderer.domElement.style.cursor = loadState === 'ready' && pickPet(event.clientX - box.left, event.clientY - box.top, box.width, box.height) ? 'pointer' : '';
    wake();
  }, {passive:true});
  world.addEventListener('pointerleave', () => { lean.tx = lean.ty = 0; wake(); });
  walkButton.addEventListener('click', () => {
    if (myWalk.state === 'walking') myWalk.state = 'saved';
    else { myWalk.state = 'walking'; myWalk.startKm = walkedKm; myWalk.km = 0; myWalk.seconds = 0; }
    paintCallout(); dirty = true; wake();
  });

  // ---------- Camera, focus and callouts ----------
  const viewDir = new T.Vector3();
  const focusPoint = new T.Vector3();
  const cameraFocus = new T.Vector3();
  const anchor = new T.Vector3();
  const up = new T.Vector3(0, 1, 0);
  const parkCorners = [];
  // The island's outline (an ellipse), at ground level and at tree height: the frame fits this, not the box around it.
  for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; for (const y of [0, 1.2]) parkCorners.push(new T.Vector3(Math.cos(a) * 10.6, y, Math.sin(a) * 6.4)); }
  const storySpace = {left:0, bottom:0};
  let storyFramed = false;
  let viewBlend = 0, azimuth = 0, time = 0, last = 0, frame = 0, visible = true, dirty = true;
  const calloutScreen = {x:0, y:0, init:false};
  const debugPoint = new T.Vector3();
  function subjectPosition(zone, out) {
    if (zone === 'debug') return out.copy(debugPoint);
    if (zone === 'trail') return ready ? out.copy(people.dog.holder.position).lerp(people.walker.holder.position, .5) : out.set(-2, 0, 5);
    if (zone === 'fetch') return ready ? out.copy(fetchState.dogPos).lerp(thrower.pos, .35) : out.set(6, 0, 1.9);
    if (zone === 'cats') return out.copy(catFocus);
    if (zone === 'birds') return out.set(pondCenter.x, .1, pondCenter.z);
    return out.set(pawai.position.x, .3, pawai.position.z - .3);
  }
  function calloutAnchor(zone, out) {
    if (zone === 'trail' && ready) return people.walker.bone('Head').getWorldPosition(out).add(tmpC.set(0, .42, 0));
    if (zone === 'fetch' && ready) return out.copy(fetchState.dogPos).add(tmpC.set(0, 1.05, 0));
    if (zone === 'cats') return out.copy(cats[0] ? cats[0].holder.position : catFocus).add(tmpC.set(0, .75, 0));
    if (zone === 'birds') return ducks[0].root.getWorldPosition(out).add(tmpC.set(0, .5, 0));
    if (zone === 'pawai') return out.copy(pawai.position).add(tmpC.set(0, 1.15, 0));
    return subjectPosition(zone, out).add(tmpC.set(0, 1, 0));
  }
  const zoneAnchors = {fetch:new T.Vector3(6.04, 1.0, 1.68), cats:new T.Vector3(-7.25, 1.15, -.4), birds:new T.Vector3(-2.87, .7, 2.43)};
  const hero = document.querySelector('.hero');
  const svh = Object.assign(document.createElement('div'), {ariaHidden:'true'});
  svh.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  document.body.append(svh);
  const screenTall = () => svh.offsetHeight || innerHeight;
  function layout() {
    const width = world.clientWidth, height = world.clientHeight;
    const wideStage = width >= 900;
    const portrait = width / Math.max(1, height) < .95;
    // The park fills the screen below the headline, which sits in the open sky above the island.
    // Everything here is measured as the page sits before any scrolling, so the wide view stays put while the page scrolls:
    // a frame that refits on every scroll step is drawn a frame late on phones and reads as a stutter.
    const copyBox = document.querySelector('.hero-copy .shell').getBoundingClientRect(), heroBox = hero.getBoundingClientRect();
    // The top of the park runs under the headline's fade; the loop itself starts just below the button.
    const top = Math.max(0, copyBox.bottom - heroBox.top - (wideStage ? 40 : 20));
    const pad = wideStage ? 8 : -4;
    // Part of the park starts below the fold (the page header sits above it); the fit uses the small viewport height,
    // which doesn't change as a phone's address bar slides away.
    const shown = Math.min(height, screenTall() - Math.max(0, heroBox.top + scrollY));
    return {width, height, portrait, rect:{left:pad, right:width - pad, top, bottom:shown - (wideStage ? 6 : 4)}};
  }
  function draw(immediate = false) {
    const {width, height, portrait, rect} = layout();
    const aspect = width / Math.max(1, height);
    const desired = closeView ? 1 : 0;
    const snap = immediate || reduced.matches;
    viewBlend = snap ? desired : T.MathUtils.lerp(viewBlend, desired, .075);
    if (snap) { lean.x = lean.y = 0; } else { lean.x += (lean.tx - lean.x) * .06; lean.y += (lean.ty - lean.y) * .06; }
    const desiredAzimuth = (portrait ? Math.PI / 2 : 0) + (snap ? 0 : lean.x * .05);
    azimuth = snap ? desiredAzimuth : T.MathUtils.lerp(azimuth, desiredAzimuth, .1);
    const elevation = T.MathUtils.degToRad(portrait ? 40 : 48) + viewBlend * T.MathUtils.degToRad(4) + (snap ? 0 : T.MathUtils.degToRad(lean.y * 1.5));
    const reach = 19;
    const offset = new T.Vector3(.17 * reach * Math.cos(elevation), reach * Math.sin(elevation), reach * Math.cos(elevation)).applyAxisAngle(up, azimuth);
    viewDir.copy(offset).setY(0).normalize();
    subjectPosition(focusZone, focusPoint);
    if (snap) cameraFocus.copy(focusPoint); else cameraFocus.lerp(focusPoint, .09);
    // Wide frame: fit the park into the free rectangle (the outermost trees may be cropped).
    camera.position.copy(offset); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(true);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const corner of parkCorners) {
      anchor.copy(corner).applyMatrix4(camera.matrixWorldInverse);
      minX = Math.min(minX, anchor.x); maxX = Math.max(maxX, anchor.x); minY = Math.min(minY, anchor.y); maxY = Math.max(maxY, anchor.y);
    }
    const availW = rect.right - rect.left, availH = rect.bottom - rect.top;
    const unitsPerPx = Math.max((maxX - minX) / availW, (maxY - minY) / availH) * (portrait ? 1.0 : .97);
    const wideHalf = unitsPerPx * height / 2;
    const wideCx = (minX + maxX) / 2 - ((rect.left + rect.right) / 2 - width / 2) * unitsPerPx;
    const wideCy = (minY + maxY) / 2 + ((rect.top + rect.bottom) / 2 - height / 2) * unitsPerPx;
    // Close frame: the subject sits in the middle of the free rectangle.
    const closeHalf = (portrait ? 3.2 : Math.max(2.7, 3.7 / aspect)) * (storyFramed ? 1.2 : 1);
    const closeUnitsPerPx = closeHalf * 2 / height;
    // A tour card covers the left column (laptop) or the bottom of the screen (phone): the place sits in the open part.
    const closeLeft = storyFramed ? storySpace.left : 0;
    const closeCy = storyFramed ? -(height - storySpace.bottom) / 2 * closeUnitsPerPx : 0;
    const closeCx = -((closeLeft + width) / 2 - width / 2) * closeUnitsPerPx;
    const target = tmpB.set(0, 0, 0).lerp(cameraFocus, viewBlend);
    camera.position.copy(target).add(offset); camera.lookAt(target); camera.updateMatrixWorld(true);
    const half = T.MathUtils.lerp(wideHalf, closeHalf, viewBlend);
    const cx = T.MathUtils.lerp(wideCx, closeCx, viewBlend), cy = T.MathUtils.lerp(wideCy, closeCy, viewBlend);
    camera.left = cx - half * aspect; camera.right = cx + half * aspect; camera.top = cy + half; camera.bottom = cy - half;
    camera.updateProjectionMatrix();
    ghostTrees(focusPoint, closeView ? viewBlend : 0);
    // The walk's GPS route draws itself in when the trail is in focus.
    const routeTarget = closeView && focusZone === 'trail' ? .95 : 0;
    trace.material.opacity += (routeTarget - trace.material.opacity) * (snap ? 1 : .08);
    trace.visible = trace.material.opacity > .01;
    updateBlobs();
    if (plantDetail) plantDetail(viewBlend > .2);
    // The shadow map is drawn only when the light or scenery changes. Three.js picks shadow casters by the main camera's layers,
    // so that draw happens in a throwaway 1-pixel pass that also sees layer 1 (casters the visitor never sees: the round woods,
    // and the tree models while the wide view shows their pictures).
    if (renderer.shadowMap.needsUpdate) {
      camera.layers.enable(1); renderer.setRenderTarget(shadowPass); renderer.render(scene, camera);
      renderer.setRenderTarget(null); camera.layers.disable(1);
    }
    renderer.render(scene, camera);
    placeLabels(width, height);
    placeSayings(width, height);
  }
  const toScreen = (point, width, height) => { anchor.copy(point).project(camera); return [(anchor.x + 1) * width / 2, (1 - anchor.y) * height / 2, Math.abs(anchor.x) < .98 && Math.abs(anchor.y) < .98]; };
  function placeLabels(width, height) {
    const focused = viewBlend > .55;
    callout.hidden = loadState !== 'ready' || !(focused || (focusZone === 'trail' && !closeView)) || !ready || story !== null;
    const placed = [];
    const copy = !closeView;
    const worldBox = world.getBoundingClientRect();
    if (copy) {
      for (const el of document.querySelectorAll('.hero-copy h1, .hero-copy p, .hero-copy .button, .hero-copy .hero-qr, .hero-copy .proof li')) {
        const r = el.getBoundingClientRect(); placed.push([r.left - worldBox.left, r.top - worldBox.top, r.width, r.height]);
      }
    }
    // The floating way back counts as taken space too, so no label sits under it.
    if (!backButton.hidden && !backButton.classList.contains('is-away')) {
      const r = backButton.getBoundingClientRect(); if (r.width) placed.push([r.left - worldBox.left, r.top - worldBox.top, r.width, r.height]);
    }
    if (!callout.hidden) {
      paintCallout();
      calloutAnchor(focusZone, tmpA);
      const [x, y, inside] = toScreen(tmpA, width, height);
      if (!calloutScreen.init || reduced.matches) { calloutScreen.x = x; calloutScreen.y = y; calloutScreen.init = true; }
      calloutScreen.x += (x - calloutScreen.x) * .3; calloutScreen.y += (y - calloutScreen.y) * .3;
      const w = callout.offsetWidth, h = callout.offsetHeight;
      const cx = Math.max(w / 2 + 8, Math.min(width - w / 2 - 8, calloutScreen.x));
      const cy = Math.max(h + 22, calloutScreen.y);
      callout.style.transform = `translate(${cx - w / 2}px, ${cy - h - 14}px)`;
      callout.style.setProperty('--stem', (calloutScreen.x - (cx - w / 2)) + 'px');
      // While the headline is up, a callout that would sit over the words or the proof chips waits until the walker moves clear.
      const copyBottom = copy ? Math.max(0, ...placed.map(([, py, , ph]) => py + ph)) : 0;
      callout.classList.toggle('off', !inside || (copy && cy - h - 14 < copyBottom + 6));
      placed.push([cx - w / 2, cy - h - 14, w, h + 14]);
    }
    let treeBox = null;
    const festive = xmas || cny;
    if (festive?.landmark && !focused) {
      // The Christmas tree counts as taken space, so a label goes beside or below it instead of over it.
      const [bx, by, inBase] = toScreen(festive.landmark.base, width, height), [, ty] = toScreen(festive.landmark.top, width, height);
      const tall = by - ty, half = festive.landmark.half;
      // A wide landmark can give its own half-width; the tree is a narrow upright box.
      const [lx] = half ? toScreen(tmpA.copy(festive.landmark.base).add(tmpC.set(-half, 0, 0)), width, height) : [bx - tall * .4];
      const [rx] = half ? toScreen(tmpA.copy(festive.landmark.base).add(tmpC.set(half, 0, 0)), width, height) : [bx + tall * .4];
      if (inBase) placed.push(treeBox = [lx, ty, rx - lx, tall]);
    }
    const free = (x, y, w, h) => !placed.some(([px, py, pw, ph]) => x < px + pw + 6 && x + w + 6 > px && y < py + ph + 6 && y + h + 6 > py);
    for (const [pin, zone] of [[aiPin, 'pawai'], ...pins.map(pin => [pin, pin.dataset.zone])]) {
      if (focused || loadState !== 'ready') { pin.hidden = true; continue; }
      const point = zone === 'pawai' ? tmpA.copy(pawai.position).add(tmpC.set(0, 1.25, 0)) : tmpA.copy(zoneAnchors[zone]);
      const [x, y, inside] = toScreen(point, width, height);
      pin.hidden = false;
      const w = pin.offsetWidth, h = pin.offsetHeight;
      // Above the place first; on a crowded phone screen, try below it or to either side before giving up.
      const spots = [[x - w / 2, y - h - 8], [x - w / 2, y + 10], [x + 10, y - h / 2], [x - w - 10, y - h / 2], [x - w / 2, y + 44], [x + 10, y + 24], [x - w - 10, y + 24]];
      // In December the Christmas tree takes space near the PawAI pavilion: first try above but just right or left of the tree,
      // then beside it, before going below (on a short screen, below can be off the bottom).
      if (treeBox && zone === 'pawai') spots.splice(1, 0, [treeBox[0] + treeBox[2] + 8, y - h - 8], [treeBox[0] - w - 8, y - h - 8], [x + 10, y - h / 2], [x - w - 10, y - h / 2]);
      const spot = inside && spots.find(([px, py]) => px > 4 && px + w < width - 4 && py > 4 && py + h < height - 4 && free(px, py, w, h + 8));
      pin.hidden = !spot;
      if (spot) { const [px, py] = spot; pin.style.transform = `translate(${px}px, ${py}px)`; placed.push([px, py, w, h + 8]); }
    }
  }

  function animate(now) {
    const delta = last ? Math.min(.05, (now - last) / 1000) : 0;
    last = now;
    if (playing && visible && !document.hidden) {
      time += delta;
      watchSpeed(delta);
      pose(time, delta);
    }
    const desired = closeView ? 1 : 0;
    const moving = Math.abs(viewBlend - desired) > .002 || cameraFocus.distanceToSquared(focusPoint) > .0005 || Math.abs(lean.tx - lean.x) + Math.abs(lean.ty - lean.y) > .002;
    if (dirty || playing || moving) { dirty = false; draw(); }
    if (visible && !document.hidden && (playing || moving)) frame = requestAnimationFrame(animate);
    else { frame = 0; last = 0; }
  }
  // Auto quality: when a phone can't keep up (most of 90 played frames under 40 fps), draw fewer pixels, down to 1x.
  let sampled = 0, slowFrames = 0;
  function watchSpeed(delta) {
    if (!playing || !delta || pixelRatio <= 1) return;
    sampled++; if (delta > 1 / 40) slowFrames++;
    if (sampled < 90) return;
    if (slowFrames > 50) { pixelRatio = Math.max(1, pixelRatio - .25); renderer.setPixelRatio(pixelRatio); resize(); }
    sampled = slowFrames = 0;
  }
  function wake() {
    if (frame || !visible || document.hidden) return;
    frame = requestAnimationFrame(animate);
  }
  function resize() {
    renderer.setSize(world.clientWidth, world.clientHeight, false); dirty = true;
    if (!playing) draw(true); else wake();
  }
  function focus(zone, trigger) {
    storyFramed = false;
    focusZone = zone;
    closeView = true;
    lastPin = trigger || null;
    calloutScreen.init = false;
    dirty = true; labels(); wake();
    if (!playing) draw(true);
    backButton.focus({preventScroll:true});
  }
  function leave() {
    closeView = false;
    if (myWalk.state === 'saved') myWalk.state = 'idle';
    focusZone = 'trail';
    calloutScreen.init = false;
    dirty = true; labels(); wake();
    if (!playing) draw(true);
    // Labels come back once the camera has eased out; then focus returns to the one that was used.
    const pin = lastPin;
    setTimeout(() => { if (pin && !pin.hidden && !closeView) pin.focus({preventScroll:true}); else if (!closeView) calloutHit.focus({preventScroll:true}); }, reduced.matches ? 50 : 700);
  }
  // The tour: as each card scrolls up over the pinned park, the camera flies to its place; above the first card the whole park
  // shows with its labels. Past the last card the park scrolls away still showing the last place.
  const steps = [...document.querySelectorAll('.story-step')];
  function measureStory() {
    const card = steps[0]?.querySelector('.story-card'), box = world.getBoundingClientRect();
    if (!card) return;
    const c = card.getBoundingClientRect(), wide = world.clientWidth >= 900;
    storySpace.left = wide ? c.right - box.left + 24 : 0;
    storySpace.bottom = wide ? world.clientHeight : Math.max(world.clientHeight * .45, world.clientHeight - Math.max(...steps.map(s => s.querySelector('.story-card').offsetHeight)) - 98);
  }
  function readStory() {
    let zone = null;
    for (const step of steps) if (step.querySelector('.story-card').getBoundingClientRect().top < innerHeight * .8) zone = step.dataset.zone;
    if (zone === story) return;
    const was = story;
    story = zone;
    if (zone) { measureStory(); storyFramed = true; focusZone = zone; closeView = true; lastPin = null; }
    else if (was) { closeView = false; focusZone = 'trail'; }
    else return;
    calloutScreen.init = false;
    dirty = true; labels(); wake();
    if (!playing) draw(true);
  }
  addEventListener('scroll', readStory, {passive:true});
  addEventListener('resize', () => { measureStory(); readStory(); });
  readStory();
  for (const pin of pins) pin.addEventListener('click', () => focus(pin.dataset.zone, pin));
  aiPin.addEventListener('click', () => focus('pawai', aiPin));
  calloutHit.addEventListener('click', () => focus('trail', calloutHit));
  backButton.addEventListener('click', leave);
  document.querySelector('#demo').addEventListener('keydown', event => { if (event.key === 'Escape' && closeView) leave(); });
  reduced.addEventListener('change', () => { playing = !reduced.matches; dirty = true; labels(); wake(); });
  new ResizeObserver(resize).observe(world);
  // On phones the way back floats over the screen (park.css), so it hides while the park is scrolled away.
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; backButton.classList.toggle('is-away', !visible); wake(); }, {threshold:.02}).observe(world);
  document.addEventListener('visibilitychange', wake);
  if (new URLSearchParams(location.search).has('debug')) window.__parkDebug = {people, cats, ducks, T, scene, get xmas() { return xmas; }, get cny() { return cny; }, renderer, camera, fetchState, look:(v, half = 1.6) => { focusZone = 'debug'; closeView = true; debugPoint.copy(v); labels(); dirty = true; wake(); }};
  pose(0, 0); resize(); draw(true);
}
