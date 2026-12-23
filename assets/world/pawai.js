// PawAI page (Dec 2026): Mochi's fortnight as one 3D world, built from the shared kit (kit.js).
// Sunrise Pet Clinic, Mochi's home and the PawAI pavilion stand along a path. Scrolling the story moves the camera: the vet's report
// comes out of the clinic, Mochi weighs in at home, the recheck goes on the calendar, then all three records fly to PawAI.
// In "Try it" the page's own switches send a record back home or to PawAI, and the real reply changes beside it.
import {createWorld, T} from './kit.js?v=6';

const root = document.querySelector('.aiw');
const stage = root && root.querySelector('.aiw-stage');
if (stage) {
  const kit = createWorld(stage.querySelector('.aiw-world'), {zh: document.documentElement.lang.startsWith('zh')});
  if (kit) build(kit); else root.classList.add('no-gl');
}

function build(k) {
  const {renderer, scene, camera, zh, m} = k;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- Places ----------
  k.path([[-15, -.8], [-10.5, .3], [-7, 1.7], [-3.6, 2.95], [0, 3.35], [3.6, 2.95], [7, 1.8], [10.5, .4], [15, -.6]]);
  k.stepping(-7, 1.6, .2); k.stepping(7, 1.8, .9);
  k.clinic(-7, -1.2);
  const home = k.home(.2, -.2);
  k.pavilion(7, -2.1);
  const pawaiAt = new T.Vector3(7, 0, .75);
  const spark = k.sparkle(pawaiAt.x, pawaiAt.z);
  [[-10.4, -2.6, 1.15], [-3.6, -3.4, 1.0], [3.7, -3.1, 1.1], [10.3, -2.4, 1.1], [-11.2, 2.6, 1.0], [11.4, 2.6, .95], [-3.9, 5.3, .9], [4.2, 5.4, .95], [-.6, -4.4, .9]].forEach((p) => k.tree(...p));
  k.woods(13, 6.4, 0, .6, [[-7, -1.2, 3.4], [.2, -.2, 3.1], [7, -.6, 3.2]]);
  [[-9.4, .4], [-4.6, .9], [-2.8, 2.0], [2.9, 1.9], [4.6, .8], [9.2, .3], [-8.3, 3.4], [8.6, 3.6]].forEach((p) => k.bed(...p));

  // ---------- The three records ----------
  const {paint, font, rounded} = k;
  const cardFace = (draw) => paint(520, 360, (g, w, h) => { g.fillStyle = '#ffffff'; rounded(g, 0, 0, w, h, 34); g.fill(); draw(g, w, h); });
  const reportImage = new Image();
  const reportFace = cardFace((g, w) => {
    g.fillStyle = '#be493a'; g.font = font(800, 30); g.fillText(zh ? '兽医报告 · 11月12日' : 'VET REPORT · 12 NOV', 34, 58);
    g.fillStyle = '#29262d'; g.font = font(750, 36); g.fillText(zh ? '腹部超声报告' : 'Abdominal ultrasound', 34, 106);
    if (reportImage.complete && reportImage.naturalWidth) { g.save(); rounded(g, 34, 132, w - 68, 196, 16); g.clip(); g.drawImage(reportImage, 0, 0, reportImage.naturalWidth, reportImage.naturalWidth * 196 / (w - 68), 34, 132, w - 68, 196); g.restore(); }
    else { g.fillStyle = '#f3ece8'; rounded(g, 34, 132, w - 68, 196, 16); g.fill(); }
  });
  reportImage.onload = () => { reportFace.redraw(); invalidate(); };
  reportImage.src = '/assets/vet-story/report-plan.jpg';
  const weightFace = cardFace((g, w) => {
    g.fillStyle = '#be493a'; g.font = font(800, 30); g.fillText(zh ? '体重' : 'WEIGHT', 34, 58);
    g.fillStyle = '#29262d'; g.font = font(800, 64); g.fillText('3.9', 34, 128); g.font = font(700, 32); g.fillText('kg', 34 + g.measureText('3.9').width * 2 + 10, 128);
    g.fillStyle = '#be493a'; g.font = font(700, 28); g.textAlign = 'right'; g.fillText('−7%', w - 34, 58); g.textAlign = 'left';
    const pts = [[60, 190], [w / 2, 240], [w - 60, 296]];
    g.strokeStyle = '#f0ddd5'; g.lineWidth = 2; for (const y of [190, 243, 296]) { g.beginPath(); g.moveTo(40, y); g.lineTo(w - 40, y); g.stroke(); }
    g.strokeStyle = '#e9705c'; g.lineWidth = 8; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.fillStyle = '#be493a'; for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#665f64'; g.font = font(650, 24); [['4.2', 0], ['4.05', 1], ['3.9', 2]].forEach(([t, i]) => { g.textAlign = i === 2 ? 'right' : i ? 'center' : 'left'; g.fillText(t, pts[i][0] + (i === 2 ? 10 : i ? 0 : -10), pts[i][1] - 22); });
    g.textAlign = 'left';
  });
  const recheckFace = cardFace((g, w) => {
    g.fillStyle = '#be493a'; g.font = font(800, 30); g.fillText(zh ? '提醒' : 'REMINDER', 34, 58);
    g.fillStyle = '#fff0eb'; rounded(g, 34, 90, w - 68, 236, 22); g.fill();
    g.textAlign = 'center'; g.fillStyle = '#be493a'; g.font = font(750, 32); g.fillText(zh ? '12 月 3 日 星期四' : 'Thursday 3 December', w / 2, 158);
    g.fillStyle = '#29262d'; g.font = font(800, 50); g.fillText(zh ? '上午 10:00' : '10:00 am', w / 2, 230);
    g.fillStyle = '#665f64'; g.font = font(650, 30); g.fillText(zh ? 'Dr Lim 复诊' : 'Recheck with Dr Lim', w / 2, 284); g.textAlign = 'left';
  });
  const cardGeometry = new k.RoundedBoxGeometry(1.3, .9, .05, 3, .05);
  const cardBack = k.material('#ffffff', {roughness: .5});
  const records = [
    {key: 'report', face: reportFace, chapter: 1, from: new T.Vector3(-7, .8, 0), hover: new T.Vector3(-5.6, 3.1, .3)},
    {key: 'weights', face: weightFace, chapter: 2, from: new T.Vector3(.65, .45, .25), hover: new T.Vector3(.95, 1.75, .6)},
    {key: 'recheck', face: recheckFace, chapter: 3, from: new T.Vector3(1.2, 1.36, -1.6), hover: new T.Vector3(1.75, 2.35, -.75)},
  ].map((r, i) => {
    const card = new T.Group(); scene.add(card);
    const slab = new T.Mesh(cardGeometry, cardBack.clone()); slab.castShadow = true; card.add(slab);
    const face = new T.Mesh(new T.PlaneGeometry(1.24, .86), new T.MeshBasicMaterial({map: r.face, transparent: true})); face.position.z = .027; card.add(face);
    card.visible = false;
    return Object.assign(r, {card, slab, face, index: i, pos: r.from.clone(), target: r.from.clone(), flight: null, shown: 0, lit: 1});
  });

  // ---------- Dr Lim, Mochi's owner, and Mochi on her scale ----------
  Promise.all(['man1216', 'womancasual', 'cat-white'].map(k.loadModel)).then(([man, woman, cat]) => {
    k.figure(man, 1.05, -6.15, .55, .35, 'idle');
    k.figure(woman, 1.0, 1.75, .9, -2.0, 'idle');
    k.figure(cat, .3, .63, .24, -.1, 'idle').holder.position.y = .3;   // Mochi, centred on her scale
    invalidate();
  }).catch(() => {});

  // ---------- Story state ----------
  const steps = [...root.querySelectorAll('[data-step]')];
  const switches = new Map([...document.querySelectorAll('.switches input[data-key]')].map((s) => [s.dataset.key, s]));
  let chapter = 0, weighClock = 0;
  const pins = [...stage.querySelectorAll('.aiw-pin')];
  const pinAnchors = [new T.Vector3(-7, 2.55, -.1), new T.Vector3(.2, 2.45, -1.6), new T.Vector3(7, 2.75, -2.1)];
  pins.forEach((pin) => pin.addEventListener('click', () => {
    const step = root.querySelector('[data-step="' + pin.dataset.go + '"]');
    if (step) step.scrollIntoView({block: 'start', behavior: reduced.matches ? 'instant' : 'smooth'});
  }));
  function readChapter() {
    const mid = innerHeight * .55;
    let found = 0;
    for (const s of steps) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) found = +s.dataset.step; }
    if (found !== chapter) {
      if (found === 2 && chapter < 2) weighClock = 0;
      chapter = found; root.dataset.chapter = String(found); retarget(); invalidate();
    }
  }
  addEventListener('scroll', readChapter, {passive: true});
  switches.forEach((s) => s.addEventListener('change', () => { retarget(); invalidate(); }));
  addEventListener('hashchange', () => { retarget(); invalidate(); });
  const isOn = (r) => { const s = switches.get(r.key); return !s || s.checked; };
  function orbitPoint(r, time, out) {
    const on = records.filter(isOn), n = Math.max(1, on.length), j = Math.max(0, on.indexOf(r));
    const a = time * .32 + j * Math.PI * 2 / n;
    return out.set(pawaiAt.x + Math.cos(a) * 2.05, 2.25 + Math.sin(a * 2 + j) * .1, pawaiAt.z - .2 + Math.sin(a) * 1.05);
  }
  function retarget() {
    for (const r of records) {
      const mode = chapter >= r.chapter ? (chapter >= 4 && isOn(r) ? 'orbit' : 'hover') : 'hidden';
      if (mode !== r.mode) {
        r.flight = r.mode === undefined ? null : {from: r.pos.clone(), start: performance.now(), duration: r.mode === 'hidden' || mode === 'hidden' ? 900 : 1300};
        r.mode = mode;
      }
    }
  }
  root.dataset.chapter = '0';
  retarget();

  // ---------- Camera: each chapter frames its place in the space the text leaves ----------
  const extents = [];
  for (const x of [-8.6, 8.6]) for (const z of [-2.6, 3.4]) for (const y of [0, 2.6]) extents.push(new T.Vector3(x, y, z));
  const focusOf = [null, new T.Vector3(-6.8, 1.0, .2), new T.Vector3(.6, .55, .25), new T.Vector3(1.1, 1.45, -.8), new T.Vector3(7, 1.35, .45), new T.Vector3(7, 1.35, .45)];
  const halfOf = [0, 3.0, 2.0, 1.65, 3.3, 3.4];
  function shot(width, height) {
    const portrait = width / height < .95, wide = width >= 900;
    const azimuth = portrait ? Math.PI / 2 : 0, elevation = portrait ? 40 : 42;
    if (chapter === 0) {
      const copy = root.querySelector('.aiw-hero-copy').getBoundingClientRect();
      const top = Math.max(0, copy.bottom - stage.getBoundingClientRect().top - (wide ? 30 : 10));
      return k.fit(extents, {left: wide ? 16 : 0, right: width - (wide ? 16 : 0), top, bottom: height - 8}, width, height, azimuth, elevation, portrait ? 1.06 : 1);
    }
    if (wide) {
      const column = Math.min(width * .44, (chapter === 5 ? 600 : 470) + Math.max(20, Math.min(56, width * .04)));
      return k.close(focusOf[chapter], halfOf[chapter] * (width - column < 760 ? 1.18 : 1), (column + width) / 2, height * .52, width, height, azimuth, elevation);
    }
    const half = Math.max(halfOf[chapter], halfOf[chapter] * 1.05 / (width / height) * .62);
    return k.close(focusOf[chapter], half, width / 2, height * (chapter === 5 ? .22 : .29), width, height, azimuth, elevation);
  }

  // ---------- Loop ----------
  let frame = 0, last = performance.now(), time = 0, visible = true, width = 1, height = 1;
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) invalidate(); }).observe(stage);
  function resize() { width = stage.clientWidth; height = stage.clientHeight; renderer.setSize(width, height); invalidate(); }
  new ResizeObserver(resize).observe(stage); resize();
  function invalidate() { if (!frame) frame = requestAnimationFrame(tick); }
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const tmp = new T.Vector3();
  function tick(now) {
    frame = 0;
    const dt = Math.min(Math.max(now - last, 0) / 1000, .05); last = now;   // the first frame can be stamped before the page set "last"
    const still = reduced.matches;
    time += dt;
    let busy = !still;
    if (k.aim(shot(width, height), width, height, dt, still)) busy = true;
    // The scale: 4.20 at the clinic, then 4.05 and 3.90 at home.
    if (chapter >= 2) weighClock += dt;
    home.setWeight(chapter < 2 ? '4.20' : (still || weighClock > 1.4 ? '3.90' : '4.05'));
    if (chapter === 2 && weighClock < 1.6) busy = true;
    for (const r of records) {
      if (r.mode === 'orbit') orbitPoint(r, still ? r.index : time, r.target);
      else if (r.mode === 'hover') r.target.copy(r.hover).setY(r.hover.y + (still ? 0 : Math.sin(time * 1.2 + r.index * 2) * .05));
      else r.target.copy(r.from);
      if (r.flight && !still) {
        const t = Math.min(1, (now - r.flight.start) / r.flight.duration), e = ease(t);
        const a = r.flight.from, b = r.target, mid = tmp.copy(a).lerp(b, .5); mid.y += Math.min(2.4, .35 * a.distanceTo(b));
        r.pos.set((1 - e) ** 2 * a.x + 2 * (1 - e) * e * mid.x + e * e * b.x, (1 - e) ** 2 * a.y + 2 * (1 - e) * e * mid.y + e * e * b.y, (1 - e) ** 2 * a.z + 2 * (1 - e) * e * mid.z + e * e * b.z);
        if (t >= 1) r.flight = null; busy = true;
      } else { r.pos.copy(r.target); r.flight = null; }
      const shown = r.mode === 'hidden' ? 0 : 1, lit = chapter >= 4 && !isOn(r) ? .45 : 1;
      r.shown += (shown - r.shown) * (still ? 1 : 1 - Math.exp(-dt * 5));
      r.lit += (lit - r.lit) * (still ? 1 : 1 - Math.exp(-dt * 5));
      r.card.visible = r.shown > .02;
      r.card.position.copy(r.pos); r.card.quaternion.copy(camera.quaternion);
      r.card.scale.setScalar((.55 + .45 * r.shown) * (r.mode === 'orbit' ? .92 : 1));
      r.face.material.opacity = r.slab.material.opacity = r.shown * r.lit; r.slab.material.transparent = r.shown < .99 || r.lit < .99;
      if (Math.abs(r.shown - shown) > .01 || Math.abs(r.lit - lit) > .01) busy = true;
    }
    // PawAI: brighter with every record it holds; sways but always faces the camera.
    const held = records.filter((r) => r.mode === 'orbit').length;
    spark.mat.emissiveIntensity += ((.2 + held * .22) - spark.mat.emissiveIntensity) * (still ? 1 : .08);
    spark.body.rotation.y = k.view.azimuth + (still ? .25 : Math.sin(time * (.8 + held * .2)) * .55);
    spark.body.position.y = 1.05 + (still ? 0 : Math.sin(time * 1.6) * .07);
    spark.glow.material.opacity = .55 + held * .15;
    if (!still) for (const mx of k.mixers) mx.update(dt);
    renderer.render(scene, camera);
    pins.forEach((pin, i) => {
      const p = k.toScreen(pinAnchors[i], width, height);
      pin.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      pin.classList.toggle('is-off', !p.on);
      pin.classList.toggle('is-here', (chapter === 1 && i === 0) || ((chapter === 2 || chapter === 3) && i === 1) || (chapter >= 4 && i === 2));
    });
    if (visible && busy) invalidate();
  }
  readChapter();
  root.classList.add('is-ready');
  invalidate();
  k.whenPlanted(invalidate);   // redraw once the real plants are in
  if (location.search.includes('debug')) window.__aiw = {records, camera, scene, view: k.view};
}
