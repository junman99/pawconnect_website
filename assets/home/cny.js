// Chinese New Year in the park (park.js loads this file only around the holiday, so the rest of the year it costs nothing).
// A lion dance by the PawAI pavilion, a dragon dance on the lawn chasing its pearl, firecracker strings that go off in bursts of
// sparks, smoke and red paper, red lanterns on the lamp posts and the pavilion, mandarin orange trees in pots, a 福 on the café
// cart, red and gold clothes for the people and little red vests for the dogs. Everything is drawn here (no downloads): the
// cloth of the lions and the dragon is rebuilt every frame so it hangs and sways; the lions' fur is soft rolls whose edges break
// into tufts.
// ?cny=1 shows it on any date (and ?cny=0 hides it), for checking.
export function addLunarNewYear(T, {scene, garden, phone, reduced, bake, material, mergeGeometries, people, reshadow, lampSpots, words, relabel = () => {}}) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const at = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
    new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));
  const sphere = new T.SphereGeometry(1, 16, 12), mid = new T.SphereGeometry(1, 12, 8), small = new T.SphereGeometry(1, 8, 6);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 14), cone = new T.ConeGeometry(1, 1, 14), box = new T.BoxGeometry(1, 1, 1);
  let seed = 7;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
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
  const painted = new T.MeshStandardMaterial({vertexColors:true, roughness:.55});
  const glowing = new T.MeshStandardMaterial({vertexColors:true, roughness:.5, emissive:'#5c0d07'});
  const solid = (geo, parent, mat = painted) => { const o = new T.Mesh(geo, mat); o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; parent.add(o); return o; };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const RED = '#c8372f', DEEP = '#9e2320', GOLD = '#e6b84a', FUR = '#fbf5ea', INK = '#2b2628', SKIN = '#e0b393', JADE = '#2f7a5a';

  // ---------- Drawn textures: sequinned scales for the cloth, and one sheet with the dragon's fin (top) and fur (bottom) ----------
  function canvasTexture(size, draw) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.wrapS = T.RepeatWrapping;
    return t;
  }
  // Rows of overlapping round scales, each shaded with a bright rim, like the sequinned cloth of a dance costume.
  function scales(x, size, {base, light, dark, rim}, belly) {
    x.fillStyle = dark; x.fillRect(0, 0, size, size);
    const R = size / 8, rowGap = size / 10;
    for (let row = 11; row >= -1; row--) for (let col = 8; col >= -1; col--) {
      const cx = col * R + (row % 2) * R / 2, cy = row * rowGap;
      const g = x.createRadialGradient(cx - R * .18, cy - R * .2, R * .05, cx, cy, R * .64);
      g.addColorStop(0, light); g.addColorStop(.55, base); g.addColorStop(1, dark);
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * .62, 0, Math.PI * 2); x.fill();
      x.strokeStyle = rim; x.lineWidth = size / 110; x.stroke();
      x.fillStyle = '#fff7'; x.beginPath(); x.arc(cx - R * .2, cy - R * .22, R * .07, 0, Math.PI * 2); x.fill();
    }
    if (belly) {
      // The dragon's belly: gold plates across the body, round the underside (both ends of the texture's height).
      for (const [y0, y1] of [[0, size * .17], [size * .83, size]]) {
        const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#f2cd68'); g.addColorStop(1, '#d9a23a');
        x.fillStyle = g; x.fillRect(0, y0, size, y1 - y0);
        x.strokeStyle = '#a8742a'; x.lineWidth = size / 90;
        for (let px = size / 16; px < size; px += size / 8) { x.beginPath(); x.moveTo(px, y0); x.lineTo(px, y1); x.stroke(); }
      }
      x.fillStyle = '#f6e3a0';
      for (const y of [size * .17, size * .83]) x.fillRect(0, y - size / 120, size, size / 60);
    }
  }
  const dragonSkin = canvasTexture(256, (x, s) => scales(x, s, {base:'#de3f2e', light:'#ff8a62', dark:'#a8261c', rim:'#f3c75e'}, true));
  // The lions' cloth: thick fur, strokes of lighter and darker shades combed down the sides, with a few gold sequins.
  const lionCloth = (base, light, dark, rim) => canvasTexture(256, (x, s) => {
    x.fillStyle = base; x.fillRect(0, 0, s, s);
    const tones = [light, base, dark, light, base];
    for (let i = 0; i < 2600; i++) {
      const px = Math.random() * s, py = Math.random() * s, len = 8 + Math.random() * 18, bend = (Math.random() - .5) * 8;
      x.strokeStyle = tones[i % tones.length]; x.globalAlpha = .35 + Math.random() * .5; x.lineWidth = 1.2 + Math.random() * 1.8;
      for (const dx of [0, -s, s]) for (const dy of [0, -s, s]) { x.beginPath(); x.moveTo(px + dx, py + dy); x.quadraticCurveTo(px + dx + bend, py + dy + len / 2, px + dx + bend * .5, py + dy + len); x.stroke(); }
    }
    x.globalAlpha = 1;
    for (let i = 0; i < 26; i++) { const px = Math.random() * s, py = Math.random() * s; x.fillStyle = rim; x.beginPath(); x.arc(px, py, 2.2, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(px - .6, py - .6, .8, 0, Math.PI * 2); x.fill(); }
  });
  const trimSheet = canvasTexture(256, (x, s) => {
    // Top half: a row of fin spikes (gold, red tipped) standing on the line across the middle.
    for (let i = 0; i < 8; i++) {
      const x0 = i * s / 8, w = s / 8;
      const g = x.createLinearGradient(0, s / 2, 0, 4); g.addColorStop(0, '#f6d36b'); g.addColorStop(.7, '#e79a35'); g.addColorStop(1, '#c4302a');
      x.fillStyle = g; x.beginPath(); x.moveTo(x0, s / 2); x.quadraticCurveTo(x0 + w * .35, s * .22, x0 + w * .85, 6); x.quadraticCurveTo(x0 + w * .8, s * .3, x0 + w, s / 2); x.fill();
      x.strokeStyle = '#a3402a'; x.lineWidth = 2; x.beginPath(); x.moveTo(x0 + w * .45, s / 2); x.quadraticCurveTo(x0 + w * .55, s * .3, x0 + w * .8, s * .1); x.stroke();
    }
    // Bottom half: fur, strands hanging from the middle line, pale with darker roots.
    for (let i = 0; i < 1400; i++) {
      const px = Math.random() * s, len = s / 2 * (.5 + Math.random() * .5), shade = 205 + Math.random() * 50 | 0;
      x.strokeStyle = `rgb(${shade},${shade},${shade - 10})`; x.lineWidth = 1 + Math.random() * 2;
      x.beginPath(); x.moveTo(px, s / 2); x.quadraticCurveTo(px + (Math.random() - .5) * 10, s / 2 + len * .5, px + (Math.random() - .5) * 18, s / 2 + len); x.stroke();
    }
  });
  const skinMat = new T.MeshStandardMaterial({map:dragonSkin, roughness:.45, metalness:.2, side:T.DoubleSide});
  const furMat = new T.MeshStandardMaterial({map:trimSheet, vertexColors:true, alphaTest:.5, side:T.DoubleSide, roughness:.85});

  // Fur cards: [root, tip, half-width vector, colour]. Root sits on the middle line of the sheet, the tip at the fur ends.
  function furCards(cards, fin = false) {
    const n = cards.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), col = new Float32Array(n * 12), index = [];
    cards.forEach(([root, tip, side, colour], k) => {
      const c = new T.Color(colour), u0 = rand(), u1 = u0 + .22;
      [root.clone().sub(side), root.clone().add(side), tip.clone().sub(side), tip.clone().add(side)].forEach((v, j) => {
        pos.set([v.x, v.y, v.z], (k * 4 + j) * 3); col.set([c.r, c.g, c.b], (k * 4 + j) * 3);
      });
      const vr = .5, vt = fin ? 1 : 0;
      uv.set([u0, vr, u1, vr, u0, vt, u1, vt], k * 8);
      index.push(k * 4, k * 4 + 2, k * 4 + 1, k * 4 + 1, k * 4 + 2, k * 4 + 3);
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setIndex(index); g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  }
  // A ring of fur round an ellipse (centre c, radii rx and ry, in the x-y plane), each card pointing outwards and back.
  function furRing(c, rx, ry, count, len, back, width, colour, from = 0, to = Math.PI * 2) {
    const cards = [];
    for (let i = 0; i < count; i++) {
      const a = from + (to - from) * (i + .5) / count, out = V(Math.cos(a), Math.sin(a), 0);
      const root = V(c.x + out.x * rx, c.y + out.y * ry, c.z);
      cards.push([root, root.clone().add(out.clone().multiplyScalar(len)).add(V(0, 0, -back)), V(-out.y, out.x, 0).multiplyScalar(width), typeof colour === 'function' ? colour(i) : colour]);
    }
    return cards;
  }
  // Strips of quads whose roots and tips move every frame (the lions' hems, the dragon's fin and fringe).
  function strips(counts, fin = false) {
    const total = counts.reduce((a, b) => a + b, 0), pos = new Float32Array(total * 6), uv = new Float32Array(total * 4), col = new Float32Array(total * 6), index = [], starts = [];
    let base = 0;
    for (const n of counts) {
      starts.push(base);
      for (let j = 0; j < n; j++) {
        uv.set([j * .35, .5, j * .35, fin ? 1 : 0], (base + j) * 4);
        if (j < n - 1) { const a = (base + j) * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      }
      base += n;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setIndex(index);
    g.boundingSphere = new T.Sphere(V(), 50);
    return {
      geo:g,
      colour(strip, colour) { const c = new T.Color(colour); for (let j = 0; j < counts[strip]; j++) { col.set([c.r, c.g, c.b, c.r, c.g, c.b], (starts[strip] + j) * 6); } },
      set(strip, j, r, t) { pos.set([r.x, r.y, r.z, t.x, t.y, t.z], (starts[strip] + j) * 6); },
      done() { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
    };
  }
  const moving = [];

  // ---------- Soft fur: rolls and pompoms whose edges break up into tufts of hair ----------
  // The fur texture is strands combed round each roll; its alpha says how thick the hair is there. Where a roll turns away
  // from the camera (its outline) thin hair is cut away, so outlines are fluffy instead of smooth like a sausage.
  const furTex = canvasTexture(256, (x, s) => {
    x.fillStyle = 'rgba(235,235,235,.12)'; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 1500; i++) {
      const px = Math.random() * s, py = Math.random() * s, len = 12 + Math.random() * 30, bend = (Math.random() - .5) * 9, g = 185 + Math.random() * 70 | 0;
      x.strokeStyle = `rgba(${g},${g},${g},${.3 + Math.random() * .6})`; x.lineWidth = 1 + Math.random() * 2.6;
      for (const dx of [0, -s, s]) for (const dy of [0, -s, s]) { x.beginPath(); x.moveTo(px + dx, py + dy); x.quadraticCurveTo(px + dx + bend, py + dy + len / 2, px + dx + bend * .4, py + dy + len); x.stroke(); }
    }
  });
  furTex.wrapT = T.RepeatWrapping;
  const fluffy = new T.MeshStandardMaterial({map:furTex, vertexColors:true, roughness:1});
  fluffy.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `{
      vec3 toEye = isOrthographic ? vec3(0., 0., 1.) : normalize(vViewPosition);
      float rim = 1. - abs(dot(normalize(vNormal), toEye));
      if (diffuseColor.a < smoothstep(.08, .78, rim)) discard;
      diffuseColor.a = 1.;
    }`);
  };
  fluffy.customProgramCacheKey = () => 'cny-fluffy';
  const fluffyMesh = (geo, parent) => solid(geo, parent, fluffy);

  // Rolls of fur: tubes through lists of points. rollMesh(counts) makes room for them; set() places roll k through points
  // `pts`, lifted off the surface along `outs`, with radius r (a number, or a function of 0..1 along the roll). Where a ring
  // faces down and in, it takes the piping colour (the coloured trim under each row of fur on a real costume).
  const RAD = 7;
  function rollMesh(counts) {
    const total = counts.reduce((a, b) => a + b, 0), pos = new Float32Array(total * RAD * 3), nor = new Float32Array(total * RAD * 3), uv = new Float32Array(total * RAD * 2), col = new Float32Array(total * RAD * 3), index = [], starts = [];
    let base = 0;
    for (const n of counts) {
      starts.push(base);
      for (let j = 0; j < n; j++) for (let a = 0; a < RAD; a++) {
        uv.set([j * .3, a / (RAD - 1) * 1.6], ((base + j) * RAD + a) * 2);
        if (j < n - 1 && a < RAD - 1) { const v = (base + j) * RAD + a; index.push(v, v + 1, v + RAD, v + 1, v + RAD + 1, v + RAD); }
      }
      base += n;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(nor, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage));
    g.setIndex(index); g.boundingSphere = new T.Sphere(V(), 6);
    const t = V(), b = V(), nn = V(), d = V();
    return {
      geo:g,
      set(k, pts, outs, r, colour, pipe, droop = .25) {
        const n = counts[k];
        for (let j = 0; j < n; j++) {
          t.subVectors(pts[Math.min(n - 1, j + 1)], pts[Math.max(0, j - 1)]).normalize();
          b.crossVectors(t, outs[j]).normalize(); nn.crossVectors(b, t);
          const rad = typeof r === 'function' ? r(j / (n - 1)) : r, lift = rad * .7;
          for (let a = 0; a < RAD; a++) {
            const th = a / (RAD - 1) * Math.PI * 2, c = Math.cos(th);
            d.copy(nn).multiplyScalar(c).addScaledVector(b, Math.sin(th));
            const v = ((starts[k] + j) * RAD + a) * 3, p = pts[j], hang = d.y < 0 ? 1 - d.y * droop : 1;
            nor.set([d.x, d.y, d.z], v);
            pos.set([p.x + nn.x * lift + d.x * rad * hang, p.y + nn.y * lift + d.y * rad * hang, p.z + nn.z * lift + d.z * rad * hang], v);
            // Hair is darker near its roots (the side of the roll that faces the surface).
            const cc = pipe && c < .35 && d.y < -.3 ? pipe : colour, shade = .8 + .2 * (c + 1) / 2;
            col.set([cc.r * shade, cc.g * shade, cc.b * shade], v);
          }
        }
      },
      done() { for (const name of ['position', 'normal', 'color']) g.attributes[name].needsUpdate = true; }
    };
  }
  // Ends of a roll taper to nothing, so there are no open tube ends.
  const taper = (r, ends = .2) => f => r * Math.sqrt(Math.min(1, f / ends, (1 - f) / ends, 1));
  const curve = (pts, n) => new T.CatmullRomCurve3(pts).getPoints(n - 1);
  const mirror = pts => [...pts, ...pts.slice(0, -1).reverse().map(v => V(-v.x, v.y, v.z))];
  // Static fur in one geometry: rolls [points, centre the fur points away from, radius, colour] and balls [geometry, colour, matrix].
  function fur(rolls, balls = []) {
    const list = [];
    if (rolls.length) {
      const rm = rollMesh(rolls.map(r => r[0].length));
      rolls.forEach(([pts, centre, r, colour], k) => rm.set(k, pts, pts.map(p => p.clone().sub(centre).normalize()), r, new T.Color(colour)));
      list.push(rm.geo);
    }
    list.push(...balls.map(([geo, colour, m4]) => {
      const g = geo.clone().applyMatrix4(m4), c = new T.Color(colour), n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new T.BufferAttribute(arr, 3));
      return g;
    }));
    const merged = mergeGeometries(list);
    merged.computeBoundingSphere();
    return merged;
  }
  // Painted pieces that keep texture coordinates: 'shell' pieces read the left half of the head's painting, 'lip' pieces the
  // right half, everything else a white corner (so only its vertex colour shows).
  function painted2(pieces) {
    const list = pieces.map(([geo, colour, m4, mode]) => {
      const g = geo.clone().applyMatrix4(m4), uvs = g.attributes.uv, c = new T.Color(colour), n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        arr.set([c.r, c.g, c.b], i * 3);
        uvs.setX(i, mode === 'shell' ? uvs.getX(i) * .5 : mode === 'lip' ? .5 + uvs.getX(i) * .45 : .985);
        if (!mode) uvs.setY(i, .5);
      }
      g.setAttribute('color', new T.BufferAttribute(arr, 3));
      return g;
    });
    const merged = mergeGeometries(list);
    merged.computeBoundingSphere();
    return merged;
  }
  // The head's painting: left half wraps the head (front at a quarter of the way across), right half is the lips and jaw.
  function headSkin(c) {
    const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), U = u => u * 512, Y = deg => deg / 180 * H;
    const swirl = (cx, cy, r, turns, dir, colour, width) => {
      x.strokeStyle = colour; x.lineWidth = width; x.lineCap = 'round'; x.beginPath();
      for (let k = 0; k <= 60; k++) { const f = k / 60, a = dir * f * turns * Math.PI * 2, rr = r * (1 - f * .8); const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * .8; k ? x.lineTo(px, py) : x.moveTo(px, py); }
      x.stroke();
    };
    const blob = (cx, cy, rx, ry, fill, line, width = 4) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); if (line) { x.strokeStyle = line; x.lineWidth = width; x.stroke(); } };
    x.fillStyle = c.main; x.fillRect(0, 0, 512, H);
    for (let i = 0; i < 700; i++) { x.globalAlpha = .55; x.fillStyle = i % 3 ? c.gold : '#ffffff'; x.beginPath(); x.arc(Math.random() * 512, Math.random() * H, 1.3, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    x.fillStyle = c.accent; x.fillRect(0, 0, 512, Y(15));
    for (let u = 0; u < 512; u += 32) swirl(u + 16, Y(8), 12, 1.2, 1, c.gold, 3);
    // Forehead: a gold shield edged in black, red and orange scrolls inside, green jewel in the middle.
    const fx = U(.25), fy0 = Y(16), fy1 = Y(62), fw = U(.1);
    x.beginPath(); x.moveTo(fx, fy0); x.quadraticCurveTo(fx + fw * 1.5, fy0 + 6, fx + fw, (fy0 + fy1) / 2); x.quadraticCurveTo(fx + fw * .7, fy1, fx, fy1 + 10);
    x.quadraticCurveTo(fx - fw * .7, fy1, fx - fw, (fy0 + fy1) / 2); x.quadraticCurveTo(fx - fw * 1.5, fy0 + 6, fx, fy0);
    x.fillStyle = c.gold; x.fill(); x.strokeStyle = c.ink; x.lineWidth = 6; x.stroke();
    for (const s of [-1, 1]) { swirl(fx + s * fw * .5, fy0 + 30, 16, 1.4, s, c.red, 5); swirl(fx + s * fw * .55, fy1 - 18, 13, 1.3, -s, c.orange, 4); }
    blob(fx, (fy0 + fy1) / 2 + 6, 10, 15, c.green, c.ink, 3);
    // Black brows with an orange band over each eye, and painted cheeks with scrolls.
    for (const s of [-1, 1]) {
      const ex = U(.25 + s * .09);
      x.lineCap = 'round'; x.strokeStyle = c.ink; x.lineWidth = 16; x.beginPath(); x.arc(ex, Y(80), 34, Math.PI * 1.08, Math.PI * 1.92); x.stroke();
      x.strokeStyle = c.orange; x.lineWidth = 7; x.beginPath(); x.arc(ex, Y(80), 34, Math.PI * 1.1, Math.PI * 1.9); x.stroke();
      blob(U(.25 + s * .175), Y(98), 30, 26, c.orange, c.ink, 5);
      swirl(U(.25 + s * .175), Y(98), 20, 1.6, s, c.ink, 5);
      for (let k = 0; k < 5; k++) blob(U(.25 + s * (.12 + k * .03)), Y(122), 5, 5, c.gold);
    }
    // Lips and jaw: orange with big black scrolls, gold dots, a green mark in the middle; deeper red underneath.
    const lx = 512 + .25 * 460;
    x.fillStyle = c.lip; x.fillRect(512, 0, 460, H);
    x.fillStyle = c.red; x.fillRect(512, Y(125), 460, H);
    for (const s of [-1, 1]) {
      swirl(lx + s * 48, Y(88), 34, 1.5, s, c.ink, 10);
      swirl(lx + s * 105, Y(92), 24, 1.3, -s, c.ink, 7);
      for (let k = 0; k < 6; k++) blob(lx + s * (20 + k * 22), Y(66), 4, 4, c.gold);
    }
    blob(lx, Y(76), 9, 13, c.green, c.ink, 3);
    x.fillStyle = '#ffffff'; x.fillRect(972, 0, 52, H);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    return tex;
  }

  // ---------- Lion dance: two southern (Foshan style) lions, each two dancers under one costume, by the PawAI pavilion ----------
  // Built after photos of real southern lions: a big round head framed in thick white fur, a painted forehead with a mirror,
  // huge ringed eyes under fur lids, a pompom horn, black pompoms round the nose, a wide painted mouth with a fur-trimmed jaw
  // and a beard of tassels; the body is shimmering cloth covered in wavy rows of fluffy fur with coloured piping; furry
  // trousers and paw boots. Lion units are about a metre; the whole lion is scaled to the park's people.
  const LS = .9, ROWS = 18, COLS = 13, SIDE_ROWS = [.17, .42, .67, .92, 1.18];
  const RN = phone ? 26 : 34, BODY = [...SIDE_ROWS.flatMap(() => [RN, RN]), RN, RN, RN - 4, 20, 9];   // side rows (left, right), hems, spine, back edge, tail
  function lion(x, z, yaw, colours, phase) {
    const {skin, rows, pipe, cloth: clothColours} = colours;
    const root = group(scene, x, .03, z); root.rotation.y = yaw; root.scale.setScalar(LS);
    const neck = group(root, 0, 1.08, .4);
    const head = group(neck, 0, .18, .28); head.scale.setScalar(1.45);
    const headMat = new T.MeshStandardMaterial({map:headSkin(skin), vertexColors:true, roughness:.5, metalness:.08});
    const eyeAt = (sx, m) => at(sx * .155, .175, .2, 1, 1, 1, 0, sx * .38, 0).multiply(m);
    const eye = sx => [
      [sphere, '#fffdf8', eyeAt(sx, at(0, 0, 0, .112, .105, .085))], [mid, INK, eyeAt(sx, at(0, 0, .058, .086, .083, .035))],
      [mid, '#fffdf8', eyeAt(sx, at(0, 0, .082, .056, .054, .016))], [mid, skin.red, eyeAt(sx, at(0, 0, .09, .045, .043, .012))],
      [mid, INK, eyeAt(sx, at(0, 0, .097, .033, .032, .01))], [small, '#fff', eyeAt(sx, at(-.012, .016, .106, .011))]
    ];
    solid(painted2([
      [sphere, '#fff', at(0, .1, -.02, .33, .31, .29), 'shell'],
      [sphere, '#fff', at(0, .085, .225, .075, .1, .075), 'shell'],
      [sphere, '#fff', at(0, -.015, .2, .26, .115, .16), 'lip'],
      [sphere, '#5a1212', at(0, -.115, .15, .21, .07, .14)],
      ...[-.15, -.09, -.03, .03, .09, .15].map(tx => [box, '#fffdf8', at(tx, -.1, .3 - Math.abs(tx) * .42, .035, .045, .02)]),
      ...eye(-1), ...eye(1),
      // A round mirror on the forehead and the gold stalk of the horn.
      [cylinder, skin.gold, at(0, .29, .255, .06, .018, .06, 1.15)], [cylinder, '#e8eef3', at(0, .29, .262, .046, .012, .046, 1.15)],
      [cylinder, skin.gold, at(0, .43, .02, .035, .1, .035, -.3)]
    ]), head, headMat);
    const pompom = (px, py, pz, r, outer, inner) => [[mid, outer, at(px, py, pz, r)], [small, inner, at(px, py, pz + r * .62, r * .48)]];
    const ctr = V(0, .1, -.06);
    const rimL = [V(-.24, -.07, .19), V(-.3, .05, .15), V(-.31, .2, .1), V(-.245, .33, .08), V(-.12, .4, .1), V(0, .42, .11)];
    const lidAt = (sx, a) => V(Math.cos(a) * .125, Math.sin(a) * .115 + .012, .035).applyMatrix4(eyeAt(sx, new T.Matrix4()));
    fluffyMesh(fur([
      // Thick white fur round the face, a second layer behind it, lids over the eyes, fur along the upper lip.
      [curve(mirror(rimL), 44), ctr, taper(.088, .08), rows[0]],
      [curve(mirror(rimL.map(v => V(v.x * 1.06, v.y * 1.04 + .01, v.z - .09))), 40), ctr, taper(.08, .1), rows[0]],
      ...[-1, 1].map(sx => [curve(Array.from({length:7}, (_, k) => lidAt(sx, Math.PI * (1.12 - k * .2))), 16), V(sx * .155, .12, .1), taper(.058, .25), rows[0]]),
      [curve(mirror([V(-.26, -.075, .16), V(-.17, -.095, .27), V(0, -.105, .32)]), 22), V(0, .05, .05), taper(.034, .15), rows[0]],
      // A mane over the back of the head, so it is furry from every side.
      ...[[-.1, 1], [-.22, .86]].map(([bz, sc]) => [curve(Array.from({length:8}, (_, k) => { const a = -.25 + k / 7 * (Math.PI + .5); return V(Math.cos(a) * .31 * sc, .1 + Math.sin(a) * .3 * sc, bz); }), 26), V(0, .1, bz + .05), taper(.075, .1), rows[0]])
    ], [
      // Pompoms: black with red hearts round the nose, a red pompom horn, ears with black pompoms.
      ...pompom(0, .06, .31, .052, INK, skin.red), ...pompom(-.09, .045, .295, .045, INK, skin.red), ...pompom(.09, .045, .295, .045, INK, skin.red),
      ...pompom(0, .14, .3, .038, INK, skin.red), ...pompom(-.215, .025, .215, .04, INK, skin.orange), ...pompom(.215, .025, .215, .04, INK, skin.orange),
      [mid, skin.red, at(0, .51, .0, .085, .075, .085)], [small, INK, at(0, .5, .07, .045)], [small, skin.red, at(0, .59, -.01, .045)],
      ...[-1, 1].flatMap(sx => [[mid, rows[0], at(sx * .3, .3, -.12, .085, .1, .08)], ...pompom(sx * .345, .3, -.07, .048, INK, skin.red)])
    ]), head);
    const jaw = group(head, 0, -.13, .06);
    solid(painted2([
      [sphere, '#fff', at(0, -.05, .12, .23, .085, .19), 'lip'], [sphere, '#e2585a', at(0, .01, .13, .15, .02, .13)],
      ...[-.12, -.06, 0, .06, .12].map(tx => [box, '#fffdf8', at(tx, .01, .27 - Math.abs(tx) * .4, .03, .035, .02)])
    ]), jaw, headMat);
    const jawRim = curve(mirror([V(-.21, -.06, .1), V(-.15, -.08, .23), V(0, -.09, .29)]), 22);
    fluffyMesh(fur([
      [jawRim, V(0, .02, .1), taper(.042, .12), rows[0]],
      // The beard: tassels hanging from under the jaw.
      ...Array.from({length:17}, (_, i) => {
        const tx = -.2 + i * .025, top = V(tx, -.11, .26 - Math.abs(tx) * .55);
        return [curve([top, top.clone().add(V(tx * .15, -.14, .05)), top.clone().add(V(tx * .3, -.3 - (i % 3) * .04, .04))], 9), V(tx, -.1, -.2), f => .02 * (1 - .5 * f) * Math.min(1, (1 - f) * 8), rows[0]];
      })
    ]), jaw);
    // The cloth: an arch from hem to hem, from behind the head to the tail, rebuilt each frame (see drapeLion).
    const cloth = new T.BufferGeometry();
    const clothPos = new Float32Array(ROWS * COLS * 3), clothUv = new Float32Array(ROWS * COLS * 2), clothIndex = [];
    for (let i = 0; i < ROWS; i++) for (let k = 0; k < COLS; k++) {
      clothUv.set([i / (ROWS - 1) * 1.8, k / (COLS - 1) * 1.6], (i * COLS + k) * 2);
      if (i < ROWS - 1 && k < COLS - 1) { const a = i * COLS + k; clothIndex.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1); }
    }
    cloth.setAttribute('position', new T.BufferAttribute(clothPos, 3).setUsage(T.DynamicDrawUsage)); cloth.setAttribute('uv', new T.BufferAttribute(clothUv, 2));
    cloth.setIndex(clothIndex); cloth.boundingSphere = new T.Sphere(V(), 4);
    solid(cloth, root, new T.MeshStandardMaterial({map:lionCloth(...clothColours), roughness:.6, metalness:.15, side:T.DoubleSide}));
    const body = rollMesh(BODY);
    fluffyMesh(body.geo, root);
    const legs = [[-.14, .34], [.14, .34], [-.14, -.72], [.14, -.72]].map(([lx, lz], k) => ({lx, lz, phase:k % 2 ? Math.PI : 0, back:k > 1}));
    const L = {root, neck, head, jaw, cloth, clothPos, body, legs, phase, x, z, yaw, colour:colours.legs, fur:new T.Color(rows[0]), pipe:new T.Color(pipe)};
    moving.push(L);
    return L;
  }
  const lions = [
    // White and pink, like Jun's photo; and red and gold.
    lion(.45, -.55, .45, {
      skin:{main:'#fbf4f6', accent:'#f4a3bf', gold:'#e9b949', red:'#e23b3b', orange:'#f2843a', ink:'#221d20', green:'#2f8a5c', lip:'#f28a3c'},
      rows:['#fdfafb'], pipe:'#f2789c', legs:'#f8eef2', cloth:['#e4e0ea', '#ffffff', '#b4aec0', '#f39abb']
    }, 0),
    lion(2.45, -.45, -.45, {
      skin:{main:'#d8312a', accent:'#f2c14e', gold:'#f2c14e', red:'#b81f1f', orange:'#f08a2c', ink:'#221d20', green:'#2f8a5c', lip:'#f2a33a'},
      rows:['#fdf8f0'], pipe:'#f2c14e', legs:'#d8312a', cloth:['#cf3328', '#ff7d5c', '#8a1a12', '#f2c860']
    }, 2.1)
  ];
  // Dancers' legs in furry trousers (tinted per lion) with a thick fur cuff, and paw boots with white claws and a black pompom.
  const ballGeo = (pieces) => fur([], pieces);
  const lionLegs = lions.map(L => new T.InstancedMesh(ballGeo([
    [cylinder, L.colour, at(0, -.29, 0, .085, .56, .085)], [mid, L.colour, at(0, -.02, 0, .095, .07, .095)], [mid, '#fdfafb', at(0, -.57, 0, .125, .07, .125)]
  ]), fluffy, 4));
  const lionBoots = new T.InstancedMesh(build([
    [mid, '#e39a48', at(0, -.68, .05, .1, .065, .14)], [small, INK, at(0, -.63, .04, .04)],
    ...[-.05, 0, .05].map(cx => [cone, '#fffdf8', at(cx, -.7, .19, .016, .05, .016, Math.PI / 2)])
  ]), painted, lions.length * 4);
  for (const o of [...lionLegs, lionBoots]) { o.castShadow = false; o.frustumCulled = false; scene.add(o); }

  // ---------- Dragon dance: a long dragon on poles, its dancers following the pearl round the lawn ----------
  const route = {cx:-2.55, cz:-.9, rx:1.4, rz:.72};
  const POLES = 8, M = 72, RING = 14, LENGTH = 2.9;   // poles, rings along the body, points round each ring, body length (radians of the oval)
  const poleAt = k => .03 + k * (.92 / (POLES - 1));
  const body = new T.BufferGeometry();
  const bodyPos = new Float32Array(M * (RING + 1) * 3), bodyNormal = new Float32Array(M * (RING + 1) * 3), bodyUv = new Float32Array(M * (RING + 1) * 2), bodyIndex = [];
  for (let j = 0; j < M; j++) for (let k = 0; k <= RING; k++) {
    bodyUv.set([j / (M - 1) * 4.5, k / RING], (j * (RING + 1) + k) * 2);
    if (j < M - 1 && k < RING) { const a = j * (RING + 1) + k; bodyIndex.push(a, a + 1, a + RING + 1, a + 1, a + RING + 2, a + RING + 1); }
  }
  body.setAttribute('position', new T.BufferAttribute(bodyPos, 3).setUsage(T.DynamicDrawUsage));
  body.setAttribute('normal', new T.BufferAttribute(bodyNormal, 3).setUsage(T.DynamicDrawUsage));
  body.setAttribute('uv', new T.BufferAttribute(bodyUv, 2)); body.setIndex(bodyIndex); body.boundingSphere = new T.Sphere(V(), 50);
  solid(body, scene, skinMat);
  // Fin along the spine (from the top half of the sheet) and white fur hanging along both sides, plus a tail tuft.
  const fin = strips([M - 4], true), fringe = strips([M - 2, M - 2, 9]);
  fin.colour(0, '#fff'); fringe.colour(0, FUR); fringe.colour(1, FUR); fringe.colour(2, GOLD);
  solid(fin.geo, scene, furMat); solid(fringe.geo, scene, furMat);
  const poleGeo = build([[cylinder, '#8a5a3c', at(0, .5, 0, .014, 1, .014)]]);
  const poles = new T.InstancedMesh(poleGeo, painted, POLES + 1); poles.castShadow = false; poles.frustumCulled = false; scene.add(poles);
  // Dancers: black trousers, yellow top with a red sash, black hair, a little shorter than the park's people.
  const dancerGeo = build([
    [cylinder, INK, at(-.06, .3, 0, .055, .6, .055)], [cylinder, INK, at(.06, .3, 0, .055, .6, .055)],
    [cylinder, '#f2c94c', at(0, .82, 0, .15, .48, .11)], [cylinder, RED, at(0, .62, 0, .155, .06, .115)],
    [sphere, SKIN, at(0, 1.18, 0, .11, .12, .11)], [sphere, INK, at(0, 1.23, -.01, .115, .08, .115)],
    [cylinder, '#f2c94c', at(-.17, .95, .06, .04, .34, .04, -.5)], [cylinder, '#f2c94c', at(.17, .95, .06, .04, .34, .04, -.5)]
  ]);
  const dancers = new T.InstancedMesh(dancerGeo, painted, POLES + 1); dancers.castShadow = false; dancers.frustumCulled = false; scene.add(dancers);
  // The head: long snout with teeth and fangs, bulging eyes under gold brows, antlers, whiskers, a mane and a beard.
  const dragonHead = group(scene), dragonJaw = group(dragonHead, 0, -.07, .02);
  const antler = sx => [
    [cylinder, GOLD, at(sx * .1, .3, -.12, .018, .28, .018, -.7, 0, sx * -.35)],
    [cylinder, GOLD, at(sx * .14, .34, -.08, .013, .12, .013, .2, 0, sx * -.9)],
    [cylinder, GOLD, at(sx * .15, .42, -.2, .012, .11, .012, -.3, 0, sx * -1.1)]
  ];
  const whisker = sx => new T.TubeGeometry(new T.CatmullRomCurve3([V(sx * .08, -.01, .42), V(sx * .22, .0, .38), V(sx * .36, -.08, .22), V(sx * .42, -.2, .1)]), 10, .009, 5);
  solid(build([
    [sphere, RED, at(0, .05, 0, .2, .19, .23)], [sphere, GOLD, at(0, .2, .04, .15, .06, .16)], [sphere, JADE, at(0, .24, .06, .07, .03, .08)],
    [sphere, RED, at(0, .02, .26, .14, .09, .22)], [sphere, RED, at(0, .06, .44, .09, .07, .06)],
    [small, INK, at(-.04, .08, .49, .018)], [small, INK, at(.04, .08, .49, .018)],
    [sphere, GOLD, at(0, -.05, .28, .145, .03, .2)],
    ...[0, 1, 2, 3, 4, 5].flatMap(i => [-1, 1].map(sx => [cone, '#fffdf8', at(sx * (.11 - i * .01), -.08, .16 + i * .05, .012, .04, .012, Math.PI)])),
    [cone, '#fffdf8', at(-.06, -.1, .43, .018, .07, .018, Math.PI)], [cone, '#fffdf8', at(.06, -.1, .43, .018, .07, .018, Math.PI)],
    [sphere, '#fffdf8', at(-.11, .14, .16, .07)], [sphere, '#fffdf8', at(.11, .14, .16, .07)],
    [sphere, INK, at(-.12, .145, .215, .035, .04, .02)], [sphere, INK, at(.12, .145, .215, .035, .04, .02)],
    [sphere, GOLD, at(-.11, .2, .15, .085, .035, .075, -.3)], [sphere, GOLD, at(.11, .2, .15, .085, .035, .075, -.3)],
    [sphere, GOLD, at(-.16, -.01, .08, .08, .09, .09)], [sphere, GOLD, at(.16, -.01, .08, .08, .09, .09)],
    [cone, RED, at(-.18, .19, -.06, .04, .1, .03, -.4, 0, .6)], [cone, RED, at(.18, .19, -.06, .04, .1, .03, -.4, 0, -.6)],
    [sphere, '#5a1010', at(0, -.08, .2, .12, .05, .18)],
    ...antler(-1), ...antler(1),
    [whisker(-1), GOLD, new T.Matrix4()], [whisker(1), GOLD, new T.Matrix4()]
  ]), dragonHead);
  solid(build([
    [sphere, RED, at(0, -.03, .18, .12, .04, .2)], [sphere, GOLD, at(0, -.05, .18, .1, .02, .18)], [sphere, '#e2585a', at(0, 0, .18, .07, .015, .15)],
    ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(sx => [cone, '#fffdf8', at(sx * (.09 - i * .01), .02, .14 + i * .06, .011, .035, .011)]))
  ]), dragonJaw);
  solid(furCards([
    ...furRing(V(0, .06, -.12), .2, .19, 34, .14, .1, .04, i => i % 4 ? FUR : GOLD),
    ...[-1, 1].flatMap(sx => [0, 1, 2, 3].map(k => { const r = V(sx * (.05 + k * .035), .23, .17 - k * .02); return [r, r.clone().add(V(sx * .05, .08, -.06)), V(.018, 0, 0), FUR]; })),
    ...Array.from({length:10}, (_, i) => { const tx = -.12 + i * .027, r = V(tx, -.1, .12 + Math.abs(tx) * -.3); return [r, r.clone().add(V(tx * .3, -.2, -.05)), V(.016, 0, 0), FUR]; })
  ]), dragonHead, furMat);
  const pearl = new T.Mesh(new T.SphereGeometry(.09, 16, 12), new T.MeshStandardMaterial({color:'#fff3d6', emissive:'#d9a640', emissiveIntensity:.8, roughness:.2}));
  pearl.castShadow = false; scene.add(pearl);

  // ---------- Soft round shadows under the dancers and the lions (the park's shadow map is drawn once, for still things) ----------
  const blobTexture = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(.45, '#b3b3b3'); g.addColorStop(1, '#000');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  const blobGeo = new T.PlaneGeometry(2, 2); blobGeo.rotateX(-Math.PI / 2);
  const blobs = new T.InstancedMesh(blobGeo, new T.MeshBasicMaterial({color:'#3a2a22', alphaMap:blobTexture, transparent:true, opacity:.36, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2}), POLES + 1 + lions.length + 6);
  blobs.frustumCulled = false; blobs.renderOrder = 1; scene.add(blobs);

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

  // ---------- Mandarin orange trees in red pots, a 福 on the café cart ----------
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

  // ---------- Firecrackers: long red strings that go off from the bottom up, in sparks, smoke and a shower of red paper ----------
  // One tall string on a bamboo pole beside the lion dance, two shorter ones on the pavilion's front pillars.
  const POLE = {x:3.8, z:-1.65};
  {
    const bamboo = material('#a5b25a', {roughness:.62}), node = material('#7f8c3f', {roughness:.62}), knot = material(GOLD, {roughness:.4, metalness:.3});
    const g = group(decor, POLE.x, .03, POLE.z);
    mesh(cylinder, bamboo, g, at(0, 1.25, 0, .035, 2.5, .035));
    for (let y = .4; y < 2.5; y += .42) mesh(cylinder, node, g, at(0, y, 0, .041, .03, .041));
    mesh(cylinder, bamboo, g, at(.2, 2.42, 0, .022, .44, .022, 0, 0, Math.PI / 2));
    mesh(sphere, knot, g, at(.4, 2.4, 0, .05));
    for (const [x, z] of [[.44, -2.5], [2.16, -2.5]]) mesh(sphere, knot, group(decor, x, 0, z), at(0, 1.24, 0, .045));
  }
  const strings = [
    {top:V(POLE.x + .4, 2.35, POLE.z), n:33, period:15, offset:4, burn:4.4, floor:.035},
    {top:V(.44, 1.2, -2.5), n:13, period:15, offset:11, burn:2.4, floor:.035},
    {top:V(2.16, 1.2, -2.5), n:13, period:15, offset:11.3, burn:2.4, floor:.035}
  ];
  const CRACK = .062;   // spacing down the string
  const crackerGeo = build([[cylinder, '#d42a22', at(0, 0, 0, .03, .12, .03)], [cylinder, GOLD, at(0, .062, 0, .031, .016, .031)], [cylinder, GOLD, at(0, -.062, 0, .031, .016, .031)], [cylinder, '#3a2a22', at(0, .078, 0, .005, .02, .005)]]);
  const crackerCount = strings.reduce((a, s) => a + s.n, 0);
  const crackers = new T.InstancedMesh(crackerGeo, painted, crackerCount);
  const cords = new T.InstancedMesh(build([[cylinder, '#8f1d18', at(0, -.5, 0, .009, 1, .009)]]), painted, strings.length);
  for (const o of [crackers, cords]) { o.castShadow = false; o.frustumCulled = false; scene.add(o); }
  // Particles: sparks and flashes (added light), smoke (soft grey), sized in world units like the Christmas snow.
  const pointHalf = {value:400};
  function cloud(max, glow) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aSize', new T.BufferAttribute(new Float32Array(max), 1).setUsage(T.DynamicDrawUsage));
    g.setAttribute('aColor', new T.BufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage));
    const m = new T.ShaderMaterial({
      uniforms:{uHalf:pointHalf}, transparent:true, depthWrite:false, blending:T.NormalBlending,
      vertexShader:`
        attribute float aSize; attribute vec4 aColor; uniform float uHalf; varying vec4 vColor;
        void main() { vColor = aColor; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize <= 0.0 ? 0.0 : clamp(aSize * projectionMatrix[1][1] * uHalf, 1.5, 96.0); }`,
      fragmentShader:glow ? `
        varying vec4 vColor;
        void main() { float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .2, d); if (a * vColor.a < .02) discard; gl_FragColor = vec4(mix(vColor.rgb, vec3(1.0, 1.0, .85), smoothstep(.3, .0, d)), vColor.a * a); }` : `
        varying vec4 vColor;
        void main() { float d = length(gl_PointCoord - .5); float a = vColor.a * smoothstep(.5, .15, d); if (a < .01) discard; gl_FragColor = vec4(vColor.rgb, a); }`
    });
    const points = new T.Points(g, m);
    points.frustumCulled = false; points.renderOrder = 3; scene.add(points);
    const size = new T.Vector2();
    points.onBeforeRender = gl => { gl.getDrawingBufferSize(size); pointHalf.value = size.y / 2; };
    const list = Array.from({length:max}, () => ({life:0, age:1}));
    let next = 0;
    return {
      emit(p) { Object.assign(list[next], p, {age:0}); next = (next + 1) % max; },
      update(dt, gravity, drag) {
        const pos = g.attributes.position.array, sz = g.attributes.aSize.array, col = g.attributes.aColor.array;
        list.forEach((q, i) => {
          if (q.age >= q.life) { sz[i] = 0; return; }
          q.age += dt;
          const k = Math.min(1, q.age / q.life);
          q.vy -= gravity * dt; q.vx *= 1 - drag * dt; q.vy *= 1 - drag * dt; q.vz *= 1 - drag * dt;
          q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
          pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z;
          sz[i] = q.size0 + (q.size1 - q.size0) * k;
          const fade = glow ? (1 - k) : Math.sin(k * Math.PI) * .9;
          col.set([q.r + (q.r1 - q.r) * k, q.g + (q.g1 - q.g) * k, q.b + (q.b1 - q.b) * k, q.a * fade], i * 4);
        });
        g.attributes.position.needsUpdate = g.attributes.aSize.needsUpdate = g.attributes.aColor.needsUpdate = true;
      }
    };
  }
  const sparks = cloud(phone ? 420 : 700, true), smoke = cloud(phone ? 90 : 140, false);
  // Red paper: little curled pieces that fly out, flutter down and stay on the ground until the next string is hung.
  const PAPER = phone ? 380 : 600;
  const paperGeo = new T.PlaneGeometry(.04, .026, 2, 1);
  { const p = paperGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * .25); paperGeo.computeVertexNormals(); }
  const paper = new T.InstancedMesh(paperGeo, new T.MeshStandardMaterial({color:'#fff', roughness:.7, side:T.DoubleSide}), PAPER);
  paper.castShadow = false; paper.frustumCulled = false; scene.add(paper);
  const paperBits = Array.from({length:PAPER}, (_, i) => ({on:false, x:0, y:-5, z:0, vx:0, vy:0, vz:0, rx:0, ry:0, rz:0, spin:0, landed:false}));
  const paperShades = ['#d42a22', '#c3201b', '#e0392c', '#b51d18', '#e6b84a'].map(c => new T.Color(c));
  paperBits.forEach((b, i) => paper.setColorAt(i, paperShades[i % 9 === 0 ? 4 : i % 4]));
  let nextPaper = 0;
  const hidden = new T.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < PAPER; i++) paper.setMatrixAt(i, hidden);
  bake(decor);
  // 福 (good fortune) on red paper, a diamond with a gold edge, on the cart's front and its side.
  const fu = document.createElement('canvas'); fu.width = fu.height = 256;
  const c2 = fu.getContext('2d');
  c2.translate(128, 128); c2.rotate(Math.PI / 4); c2.fillStyle = '#e6b84a'; c2.fillRect(-88, -88, 176, 176); c2.fillStyle = '#c8372f'; c2.fillRect(-80, -80, 160, 160);
  c2.rotate(-Math.PI / 4); c2.fillStyle = '#2b2025'; c2.font = '700 120px "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC","WenQuanYi Zen Hei",sans-serif';
  c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText('福', 0, 6);
  const fuTex = new T.CanvasTexture(fu); fuTex.colorSpace = T.SRGBColorSpace;
  const fuMat = new T.MeshStandardMaterial({map:fuTex, transparent:true, alphaTest:.5, roughness:.7});
  // On the cart's front, left of where the barista stands, and on its left end (both face the camera).
  const cart = group(scene, 4.45, .03, -3.95); cart.rotation.y = -.15;
  for (const [x, y, z, ry] of [[-.3, .42, .285, 0], [-.51, .42, .02, -Math.PI / 2]]) {
    const p = new T.Mesh(new T.PlaneGeometry(.3, .3), fuMat); p.position.set(x, y, z); p.rotation.y = ry; cart.add(p);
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

  const m4 = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), p = V(), sc = V(1, 1, 1), up = V(0, 1, 0);
  const tmp = V(), tan = V(), side = V(), upv = V(), root = V(), tip = V(), fwd = V();
  let blobN = 0, lastSeconds = null;
  const blob = (x, z, r, long = 1, yaw = 0) => { m4.compose(p.set(x, .036, z), q.setFromEuler(e.set(0, yaw, 0)), sc.set(r, 1, r * long)); blobs.setMatrixAt(blobN++, m4); sc.set(1, 1, 1); };

  // The lion's cloth hangs from the head dancer's shoulders to the tail dancer's back, swaying at the hem. clothPoint gives
  // the point at f (0 behind the head .. 1 at the tail) and phi (-pi/2 left hem .. 0 spine .. pi/2 right hem) this frame.
  const drape = {};
  function clothPoint(f, phi, out) {
    const P = drape, z = P.zF + (P.zB - P.zF) * f, end = Math.max(0, (f - .8) / .2);
    const top = P.frontTop + (P.rearTop - P.frontTop) * T.MathUtils.smoothstep(f, 0, .6) + .05 * Math.sin(Math.PI * f) - end * end * .3;
    const w = (.37 + .05 * Math.sin(Math.PI * f * .9)) * (1 - end * .45);
    const hem = .44 + end * .2 + P.rearUp * .3 * (1 - f) * (1 - f);
    const sway = P.still ? 0 : Math.sin(P.t * 3.1 + f * 5) * .035, flutter = P.still ? 0 : Math.sin(P.t * 4.3 + f * 7) * .025;
    const c = Math.cos(phi), open = 1 - c;
    return out.set(w * Math.sin(phi) * (1 + .12 * open) + sway * open, hem + (top - hem) * Math.pow(Math.max(c, 0), .8), z + flutter * open * .5);
  }
  const ca = V(), cb = V(), cc = V();
  function clothNormal(f, phi, p, out) {
    clothPoint(f, phi + .02, ca).sub(clothPoint(f, phi - .02, cb));
    clothPoint(Math.min(1, f + .02), phi, cb).sub(clothPoint(Math.max(0, f - .02), phi, cc));
    out.crossVectors(ca, cb).normalize();
    if (out.dot(cc.set(p.x, p.y - .55, 0)) < 0) out.negate();
    return out;
  }
  const rollPts = Array.from({length:40}, () => V()), rollOuts = Array.from({length:40}, () => V());
  function drapeLion(L, t, still, rearUp) {
    Object.assign(drape, {t, still, rearUp, frontTop:L.neck.position.y + .04, rearTop:1.0 + (still ? 0 : Math.abs(Math.sin(t * 3.2 + 1.3)) * .04), zF:L.neck.position.z - .04, zB:-.95});
    const pos = L.clothPos;
    for (let i = 0; i < ROWS; i++) for (let k = 0; k < COLS; k++) {
      clothPoint(i / (ROWS - 1), -Math.PI / 2 + Math.PI * k / (COLS - 1), tmp);
      pos.set([tmp.x, tmp.y, tmp.z], (i * COLS + k) * 3);
    }
    L.cloth.attributes.position.needsUpdate = true; L.cloth.computeVertexNormals();
    // Rows of fur along the body: each row follows a line (f, phi(f)) on the cloth.
    const roll = (k, n, phiAt, r, pipe, droop) => {
      for (let j = 0; j < n; j++) {
        const f = .02 + .96 * j / (n - 1), phi = phiAt(f);
        clothPoint(f, phi, rollPts[j]); clothNormal(f, phi, rollPts[j], rollOuts[j]);
      }
      L.body.set(k, rollPts, rollOuts, r, L.fur, pipe, droop);
    };
    let k = 0;
    for (const level of SIDE_ROWS) for (const s of [-1, 1]) {
      roll(k++, BODY[0], f => s * (level + .075 * Math.abs(Math.sin(f * Math.PI * 5 + level * 4)) - .04), taper(.056, .06), L.pipe, .7);
    }
    for (const s of [-1, 1]) roll(k++, BODY[10], f => s * (1.5 + .02 * Math.sin(f * 20)), taper(.06, .05), null);
    roll(k++, BODY[12], () => 0, taper(.055, .1), null);
    // The back edge of the cloth, from hem to hem round the tail end, and a tail tuft standing up from it.
    for (let j = 0; j < BODY[13]; j++) {
      const phi = -1.5 + 3 * j / (BODY[13] - 1);
      clothPoint(1, phi, rollPts[j]); rollOuts[j].set(rollPts[j].x * 2, rollPts[j].y - .5, -.6).normalize();
    }
    L.body.set(k++, rollPts, rollOuts, taper(.055, .08), L.fur, null);
    clothPoint(1, 0, tmp);
    const wag = still ? 0 : Math.sin(t * 5) * .06;
    for (let j = 0; j < BODY[14]; j++) {
      const f = j / (BODY[14] - 1);
      rollPts[j].set(tmp.x + wag * f * f, tmp.y - .02 + f * .2, tmp.z - .02 - f * .14 + f * f * .05); rollOuts[j].set(0, 0, -1);
    }
    L.body.set(k++, rollPts, rollOuts, f => .07 * Math.sin(Math.PI * Math.min(1, f * 1.1 + .05)), L.fur, null);
    L.body.done();
  }

  function poseLions(seconds, still) {
    let li = 0;
    for (const L of lions) {
      const t = seconds + L.phase;
      // Every 9 s the head dancer rears up; in between the lion bobs, shakes its head, snaps and shuffles side to side.
      const rearUp = still ? 0 : Math.max(0, Math.sin((t % 9) / 9 * Math.PI * 2 - 4.2)) ** 2;
      const shuffle = still ? 0 : Math.sin(t * .7) * .12, turn = still ? 0 : Math.sin(t * .45) * .3;
      L.root.position.set(L.x + Math.cos(L.yaw) * shuffle, .03, L.z - Math.sin(L.yaw) * shuffle);
      L.root.rotation.y = L.yaw + turn;
      const bob = still ? 0 : Math.abs(Math.sin(t * 3.2)) * .05;
      L.neck.position.y = 1.08 + bob + rearUp * .4;
      L.neck.rotation.x = -rearUp * .35;
      L.head.rotation.set(-.2 + (still ? 0 : -.15 * Math.sin(t * 2.2) - rearUp * .2), still ? 0 : .5 * Math.sin(t * 1.3), still ? 0 : .12 * Math.sin(t * 1.7));
      L.jaw.rotation.x = still ? .22 : .4 * (.5 + .5 * Math.sin(t * 5.5));
      L.root.updateMatrixWorld(true);
      drapeLion(L, t, still, rearUp);
      L.legs.forEach((leg, n) => {
        const swing = still ? 0 : .4 * Math.sin(t * 6.4 + leg.phase + (leg.back ? 1.2 : 0));
        p.set(leg.lx, .78 + (leg.back ? 0 : rearUp * .12 + bob * .5), leg.lz);
        q.setFromEuler(e.set(swing - (leg.back ? 0 : rearUp * .5), 0, 0));
        m4.compose(p, q, sc).premultiply(L.root.matrixWorld);
        lionLegs[li].setMatrixAt(n, m4); lionBoots.setMatrixAt(li * 4 + n, m4);
      });
      li++;
      tmp.set(0, 0, -.3).applyMatrix4(L.root.matrixWorld);
      blob(tmp.x, tmp.z, .42, 2.1, L.root.rotation.y);
    }
    for (const o of [...lionLegs, lionBoots]) o.instanceMatrix.needsUpdate = true;
  }

  // The dragon: the body is one tube through points on the oval; it is held up at each pole and sags a little between them.
  const bodyPts = Array.from({length:M}, () => V()), heights = new Float32Array(POLES);
  const ringCos = Array.from({length:RING + 1}, (_, k) => Math.cos(k / RING * Math.PI * 2)), ringSin = ringCos.map((_, k) => Math.sin(k / RING * Math.PI * 2));
  const routePoint = (a, out) => out.set(route.cx + Math.cos(a) * route.rx, 0, route.cz + Math.sin(a) * route.rz);
  const radius = s => { const tail = s > .76 ? ((s - .76) / .24) ** 1.3 : 0; return (.15 + .055 * Math.min(1, s / .06)) * (1 - .22 * s) * (1 - tail * .8); };
  function poseDragon(seconds, still) {
    const w = still ? 0 : seconds * 2.4, aHead = still ? 0 : seconds * .3;
    for (let k = 0; k < POLES; k++) heights[k] = 1.5 + .28 * Math.sin(w - k * .95);
    const first = poleAt(0), last = poleAt(POLES - 1);
    const heightAt = s => {
      if (s <= first) return heights[0] + (first - s) * 1.5;
      if (s >= last) return heights[POLES - 1] + (s - last) / (1 - last) * (.14 + .1 * Math.sin(w * 1.4));
      const f = (s - first) / (last - first) * (POLES - 1), k = Math.min(POLES - 2, Math.floor(f)), u = f - k;
      return heights[k] + (heights[k + 1] - heights[k]) * (.5 - .5 * Math.cos(Math.PI * u)) - .1 * Math.sin(Math.PI * u);
    };
    for (let j = 0; j < M; j++) { const s = j / (M - 1); routePoint(aHead - s * LENGTH, bodyPts[j]).y = heightAt(s); }
    for (let j = 0; j < M; j++) {
      const s = j / (M - 1), r = radius(s), pt = bodyPts[j];
      tan.subVectors(bodyPts[Math.min(M - 1, j + 1)], bodyPts[Math.max(0, j - 1)]).normalize();   // toward the tail
      side.crossVectors(tan, up).normalize(); upv.crossVectors(side, tan).normalize();
      for (let k = 0; k <= RING; k++) {
        // k 0 is the underside; the ring goes up one side, over the top and down the other.
        const sx = ringSin[k], cy = -ringCos[k], ripple = still ? 0 : .012 * Math.sin(w * 1.7 + j * .6 + k);
        const nx = side.x * sx + upv.x * cy, ny = side.y * sx + upv.y * cy, nz = side.z * sx + upv.z * cy, i = (j * (RING + 1) + k) * 3;
        bodyPos[i] = pt.x + nx * (r + ripple); bodyPos[i + 1] = pt.y + ny * (r * 1.05 + ripple); bodyPos[i + 2] = pt.z + nz * (r + ripple);
        bodyNormal[i] = nx; bodyNormal[i + 1] = ny; bodyNormal[i + 2] = nz;
      }
      if (j >= 2 && j < M - 2) {
        root.copy(pt).addScaledVector(upv, r * .95);
        fin.set(0, j - 2, root, tip.copy(root).addScaledVector(upv, .14 * (1 - s * .5)).addScaledVector(tan, .05));
      }
      if (j >= 1 && j < M - 1) {
        for (const [strip, sgn] of [[0, -1], [1, 1]]) {
          root.copy(pt).addScaledVector(side, sgn * r * .86).addScaledVector(upv, -r * .45);
          fringe.set(strip, j - 1, root, tip.copy(root).addScaledVector(side, sgn * .03).add(tmp.set(0, -.15 * (1 - s * .4), 0)));
        }
      }
      if (j === M - 1) {
        for (let i = 0; i < 9; i++) {
          root.copy(pt).addScaledVector(side, (i - 4) * .025);
          fringe.set(2, i, root, tip.copy(root).addScaledVector(tan, .32).addScaledVector(side, (i - 4) * .05).addScaledVector(upv, .1 + (still ? 0 : .05 * Math.sin(w * 1.3 + i))));
        }
      }
    }
    body.attributes.position.needsUpdate = body.attributes.normal.needsUpdate = true;
    fin.done(); fringe.done();
    // The head leads, nodding and snapping, its jaw opening and closing.
    fwd.subVectors(bodyPts[0], bodyPts[2]).normalize();
    dragonHead.position.copy(bodyPts[0]).addScaledVector(fwd, .08); dragonHead.position.y += .05;
    dragonHead.lookAt(tmp.copy(dragonHead.position).add(fwd));
    dragonHead.rotateX(still ? 0 : -.12 * Math.sin(w * 1.1)); dragonHead.rotateY(still ? 0 : .25 * Math.sin(w * .6));
    dragonHead.scale.setScalar(1.15);
    dragonJaw.rotation.x = still ? .2 : .25 + .15 * Math.sin(w * 1.3);
    // Dancers walk under their poles, just outside the body; the first carries the pearl ahead of the head.
    for (let d = 0; d <= POLES; d++) {
      const a = d === 0 ? aHead + .5 : aHead - poleAt(d - 1) * LENGTH;
      routePoint(a, p); tan.set(-Math.sin(a) * route.rx, 0, Math.cos(a) * route.rz).normalize();   // walking direction
      side.crossVectors(tan, up).normalize();
      const top = d === 0 ? 1.75 + (still ? 0 : .15 * Math.sin(seconds * 4)) : heights[d - 1] - radius(poleAt(d - 1)) * .9;
      if (d === 0) pearl.position.set(p.x, top + .08, p.z);
      const hop = still ? 0 : Math.abs(Math.sin(seconds * 5.2 + d)) * .05, yaw = Math.atan2(tan.x, tan.z);
      m4.compose(tmp.set(p.x - side.x * .15, .03 + hop, p.z - side.z * .15), q.setFromEuler(e.set(0, yaw, 0)), sc.set(.92, .92, .92)); dancers.setMatrixAt(d, m4); sc.set(1, 1, 1);
      m4.compose(tmp.set(p.x, .85 + hop, p.z), q.identity(), sc.set(1, top - .85 - hop, 1)); poles.setMatrixAt(d, m4); sc.set(1, 1, 1);
      blob(p.x - side.x * .15, p.z - side.z * .15, .2);
    }
    dancers.instanceMatrix.needsUpdate = poles.instanceMatrix.needsUpdate = true;
  }

  // Firecrackers go off from the bottom of the string up, then a new string is hung (top first) a few seconds later.
  const floorAt = (x, z) => (x > .23 && x < 2.37 && z > -3.91 && z < -2.37 ? .135 : .035);
  const tilt = 1.95;
  function poseFirecrackers(seconds, dt, still) {
    let c = 0;
    strings.forEach((S, si) => {
      const tau = (seconds + S.offset) % S.period;
      let gone = 0, shown = S.n, burning = false;
      if (!still) {
        if (tau < S.burn) { gone = Math.floor(tau / S.burn * S.n); burning = true; }
        else if (tau < S.burn + 2.5) gone = S.n;
        else shown = Math.min(S.n, Math.floor((tau - S.burn - 2.5) / .8 * S.n));
      }
      let lowest = -1;
      for (let i = 0; i < S.n; i++) {
        const visible = S.n - 1 - i >= gone && i < shown;
        if (!visible) { crackers.setMatrixAt(c++, hidden); continue; }
        lowest = i;
        const a = i * 2.4;
        m4.compose(p.set(S.top.x + Math.cos(a) * .045, S.top.y - .05 - i * CRACK, S.top.z + Math.sin(a) * .045), q.setFromEuler(e.set(0, -a, -tilt)), sc);
        crackers.setMatrixAt(c++, m4);
      }
      m4.compose(p.copy(S.top), q.identity(), sc.set(1, .06 + (lowest + 1) * CRACK, 1)); cords.setMatrixAt(si, m4); sc.set(1, 1, 1);
      if (!burning || still || dt <= 0) return;
      // The burning point: sparks and flashes, smoke drifting up, red paper flying out.
      const bx = S.top.x, by = S.top.y - .05 - (S.n - 1 - gone) * CRACK, bz = S.top.z, big = S.n > 30;
      S.sparks = (S.sparks || 0) + dt * (big ? 320 : 230);
      for (; S.sparks >= 1; S.sparks--) {
        const u = Math.random() * Math.PI * 2, v = Math.random() * 2 - 1, speed = 1 + Math.random() * 2.2, h = Math.sqrt(1 - v * v);
        sparks.emit({x:bx, y:by, z:bz, vx:Math.cos(u) * h * speed, vy:v * speed + .6, vz:Math.sin(u) * h * speed, life:.15 + Math.random() * .3,
          size0:.055 + Math.random() * .035, size1:.015, r:1, g:.82, b:.25, r1:.95, g1:.25, b1:.05, a:1});
      }
      for (let k = 0; k < 2; k++) sparks.emit({x:bx + (Math.random() - .5) * .06, y:by, z:bz + (Math.random() - .5) * .06, vx:0, vy:0, vz:0, life:.07, size0:.4 + Math.random() * .4, size1:.2, r:1, g:.9, b:.4, r1:1, g1:.55, b1:.1, a:.85});
      S.smoke = (S.smoke || 0) + dt * (big ? 16 : 10);
      for (; S.smoke >= 1; S.smoke--) smoke.emit({x:bx, y:by, z:bz, vx:(Math.random() - .5) * .25, vy:.2 + Math.random() * .15, vz:(Math.random() - .5) * .25, life:2 + Math.random(), size0:.15, size1:.6 + Math.random() * .35, r:.86, g:.84, b:.82, r1:.72, g1:.72, b1:.74, a:.5});
      S.paper = (S.paper || 0) + dt * (big ? 46 : 30);
      for (; S.paper >= 1; S.paper--) {
        const b = paperBits[nextPaper], u = Math.random() * Math.PI * 2, speed = .4 + Math.random() * 1.3;
        Object.assign(b, {on:true, landed:false, x:bx, y:by, z:bz, vx:Math.cos(u) * speed, vy:.3 + Math.random() * 1.2, vz:Math.sin(u) * speed,
          rx:Math.random() * 6, ry:Math.random() * 6, rz:Math.random() * 6, spin:6 + Math.random() * 10});
        nextPaper = (nextPaper + 1) % PAPER;
      }
    });
    crackers.instanceMatrix.needsUpdate = cords.instanceMatrix.needsUpdate = true;
    if (still || dt <= 0) return;
    sparks.update(dt, 3.2, 1.6); smoke.update(dt, -.06, .5);
    paperBits.forEach((b, i) => {
      if (!b.on || b.landed) return;
      b.vy -= 3.2 * dt; const drag = 1 - 1.4 * dt; b.vx *= drag; b.vz *= drag; b.vy = Math.max(b.vy * (1 - .6 * dt), -.9);
      b.x += (b.vx + Math.sin(b.ry * 3) * .15) * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      b.rx += b.spin * dt; b.rz += b.spin * .7 * dt;
      const floor = floorAt(b.x, b.z);
      if (b.y <= floor) { b.y = floor + .004 + Math.random() * .004; b.landed = true; b.rx = -Math.PI / 2 + (Math.random() - .5) * .3; b.rz = 0; }
      m4.compose(p.set(b.x, b.y, b.z), q.setFromEuler(e.set(b.rx, b.ry, b.rz, 'XYZ')), sc); e.order = 'YXZ';
      paper.setMatrixAt(i, m4);
    });
    paper.instanceMatrix.needsUpdate = true;
  }

  function pose(seconds) {
    const still = reduced.matches;
    const dt = lastSeconds === null ? 0 : Math.min(.05, Math.max(0, seconds - lastSeconds));
    lastSeconds = seconds;
    blobN = 0;
    poseLions(seconds, still);
    poseDragon(seconds, still);
    poseFirecrackers(seconds, dt, still);
    blobs.count = blobN; blobs.instanceMatrix.needsUpdate = true;
  }
  pose(0);

  const api = {
    offset:0, seconds:0,   // for checking: shifts the dance and the firecrackers' timing (?debug)
    update(seconds) {
      if (!dressed) dress();
      api.seconds = seconds; pose(seconds + api.offset);
    },
    // Labels on the map keep clear of the lion dance.
    landmark:{base:V(1.45, .03, -.3), top:V(1.45, 1.35, -.3), half:1.35}
  };
  return api;
}
