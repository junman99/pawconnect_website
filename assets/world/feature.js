// Feature pages (Dec 2026): Pet ID, Explore and Community as scroll stories in the PawConnect town, in the PawAI page's format
// (a world, a story, "try it", the real app). The town comes from townscape.js; this file adds each story's cast, where they stand in each
// chapter, the camera for each chapter, and the "try it" controls. The controls are plain page script, so they work without WebGL.
import {createWorld, T} from './kit.js?v=6';
import {buildTown} from './townscape.js?v=4';

const root = document.querySelector('.aiw[data-story]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- "Try it" controls (no 3D needed) ----------
// Switches: <input data-toggle="key"> shows or hides every [data-show="key"] in the page.
for (const input of document.querySelectorAll('input[data-toggle]')) {
  const apply = () => document.querySelectorAll(`[data-show="${input.dataset.toggle}"]`).forEach((el) => el.classList.toggle('is-off', !input.checked));
  input.addEventListener('change', apply); apply();
}
// Choices: <button data-choice="group" data-value="..."> sets [data-for="group"] texts from the button's data-* fields.
for (const button of document.querySelectorAll('button[data-choice]')) {
  button.addEventListener('click', () => {
    const group = button.dataset.choice;
    document.querySelectorAll(`button[data-choice="${group}"]`).forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    document.querySelectorAll(`[data-for="${group}"]`).forEach((el) => { const v = button.dataset[el.dataset.field]; if (v != null) el.textContent = v; });
  });
}
// A paw and a follow: <button data-paw> counts up once; <button data-follow> toggles its label.
for (const button of document.querySelectorAll('button[data-paw]')) {
  button.addEventListener('click', () => {
    const on = button.getAttribute('aria-pressed') !== 'true'; button.setAttribute('aria-pressed', String(on));
    const count = button.querySelector('[data-count]'); if (count) count.textContent = String(+count.dataset.count + (on ? 1 : 0));
  });
}
for (const button of document.querySelectorAll('button[data-follow]')) {
  button.addEventListener('click', () => {
    const on = button.getAttribute('aria-pressed') !== 'true'; button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? button.dataset.on : button.dataset.off;
  });
}

// Recordings play only while on screen (and never with reduced motion).
const videos = [...document.querySelectorAll('video.fp-video')];
if (videos.length && !reduced.matches) {
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause(); }), {threshold: .35});
  videos.forEach((v) => io.observe(v));
}

if (root) {
  const stage = root.querySelector('.aiw-stage');
  const kit = createWorld(stage.querySelector('.aiw-world'), {zh: document.documentElement.lang.startsWith('zh')});
  if (kit) build(kit, root.dataset.story); else root.classList.add('no-gl');
}

function build(k, story) {
  const {renderer, scene, camera} = k;
  const stage = root.querySelector('.aiw-stage');
  let frame = 0, last = performance.now(), time = 0, visible = true, width = 1, height = 1, chapter = 0;
  const invalidate = () => { if (!frame) frame = requestAnimationFrame(tick); };
  const town = buildTown(k, {parkWalker: story === 'community', boardDog: story !== 'petid', invalidate});
  const V = town.V;

  // ---------- Each story: the camera per chapter and where each character stands ----------
  // A position is [x, z] (walk there and wait) or 'loop' (walk the park loop). Facing, when waiting, is a yaw.
  const STORIES = {
    petid: {
      shots: [null, [V(7.6, .6, .3), 2.4], [V(6.0, .6, 1.3), 3.7], [V(3.2, .7, 2.5), 1.9], [V(4.6, .7, 1.6), 3.0], [V(3.2, .7, 2.5), 2.1]],
      cast: {
        mei: {model: 'woman', height: 1.0, colors: {Shirt: '#e9705c'}, speed: 1.15, at: [{pace: [[6.2, .3], [9.0, .05]]}, {pace: [[6.2, .3], [9.0, .05]]}, [8.9, .1], [8.9, .1], [3.9, 2.95], [3.9, 2.95]], face: [0, 0, -1.6, -1.6, -1.2, -1.2]},
        biscuit: {model: 'shiba', height: .42, speed: 2.4, at: [{follow: 'mei'}, {follow: 'mei'}, [3.0, 2.7], [3.0, 2.7], [3.25, 2.85], [3.0, 2.7]], face: [0, 0, .4, .9, 1.4, .9]},
        finder: {model: 'man', height: 1.02, colors: {Shirt: '#87a173', Pants: '#3f3a3d'}, speed: 1.05, at: [[6.4, 2.5], [6.4, 2.5], [6.4, 2.5], [3.55, 3.15], [2.6, 3.3], [3.55, 3.15]], face: [-1.6, -1.6, -1.6, -2.5, 1.2, -2.5]},
      },
      callouts: [null, ['biscuit', .8], ['biscuit', .8], ['finder', 1.45], ['mei', 1.45], ['biscuit', .8]],
    },
    explore: {
      shots: [null, [V(1.2, .8, 2.4), 5.6], [V(7.4, 1.0, 4.4), 2.3], [V(7.4, 1.0, 4.6), 2.3], [V(7.0, .8, 4.8), 2.6], [V(7.4, 1.0, 4.4), 2.4]],
      cast: {
        mei: {model: 'woman', height: 1.0, colors: {Shirt: '#e9705c'}, speed: 1.1, at: [[4.4, 2.7], [4.4, 2.7], [4.4, 2.7], [4.6, 2.75], [6.7, 5.25], [6.7, 5.25]], face: [1.2, 1.2, 1.2, 1.4, .6, .6]},
        biscuit: {model: 'shiba', height: .42, speed: 1.1, at: [[4.9, 2.95], [4.9, 2.95], [4.9, 2.95], [5.1, 2.95], [7.25, 5.35], [7.25, 5.35]], face: [1.3, 1.3, 1.3, 1.5, -.5, -.5]},
      },
      callouts: [null, null, null, ['mei', 1.45], ['biscuit', .8], null],
    },
    community: {
      shots: [null, [V(-1.6, .8, 4.6), 2.8], [V(-1.2, .8, 5.0), 2.3], [V(12.8, .6, -2.0), 3.2], [V(-1.4, .7, 5.6), 2.0], [V(-1.6, .8, 4.6), 2.8]],
      cast: {
        mei: {model: 'woman', height: 1.0, colors: {Shirt: '#e9705c'}, speed: 1.0, at: [[-3.0, 5.65], [-3.0, 5.65], [-3.0, 5.65], [-3.0, 5.65], [-3.0, 5.65], [-3.0, 5.65]], face: [.5, .5, .5, .5, .5, .5]},
        biscuit: {model: 'shiba', height: .42, speed: 1.2, at: [[-2.55, 5.95], [-2.55, 5.95], [-2.55, 5.95], [-2.55, 5.95], [-2.55, 5.95], [-2.55, 5.95]], face: [-2.4, -2.4, -2.4, -2.4, -2.4, -2.4]},
        friend: {model: 'woman', height: .98, colors: {Shirt: '#87a173', Pants: '#3f3a3d', Hair: '#2b211e', HairBase: '#2b211e'}, speed: 1.0, at: [[-.2, 6.25], [-.2, 6.25], [-.2, 6.25], [-.2, 6.25], [-.75, 6.2], [-.2, 6.25]], face: [Math.PI, Math.PI, Math.PI, Math.PI, -2.4, Math.PI]},
      },
      callouts: [null, null, null, null, null, null],
    },
  };
  const cfg = STORIES[story];

  // ---------- The cast ----------
  const cast = {};
  town.ready.then((models) => {
    if (!models) return;
    for (const [name, c] of Object.entries(cfg.cast)) {
      const fig = k.figure(models[c.model], c.height, 0, 0, 0, 'idle', c.colors || {});
      const actor = {name, c, fig, pos: new T.Vector3(), yaw: 0, walk: 0, loopU: name === 'biscuit' ? .015 : 0};
      const first = c.at[chapter];
      const start = Array.isArray(first) ? first : first === 'loop' ? null : first.pace ? first.pace[0] : null;
      if (start) actor.pos.set(start[0], .03, start[1]); else if (first === 'loop') actor.pos.copy(town.parkLoop.getPointAt(actor.loopU)); else actor.pos.set(7.0, .03, .5);
      fig.holder.position.copy(actor.pos);
      for (const a of Object.values(fig.actions)) { a.play(); a.setEffectiveWeight(0); }
      cast[name] = actor;
    }
    invalidate();
  });
  const dir = new T.Vector3(), tangent = new T.Vector3();
  function moveCast(dt, still) {
    const loopLength = town.parkLoop.getLength();
    for (const actor of Object.values(cast)) {
      let goal = actor.c.at[chapter];
      const before = actor.pos.clone();
      if (goal === 'loop') {
        actor.loopU = (actor.loopU + (still ? 0 : dt * .55 / loopLength)) % 1;
        const p = town.parkLoop.getPointAt(actor.loopU); town.parkLoop.getTangentAt(actor.loopU, tangent);
        goal = [p.x, p.z];
      } else if (goal && goal.pace) {
        // Walk back and forth between two points.
        actor.paceIdx = actor.paceIdx || 0;
        const g = goal.pace[actor.paceIdx];
        if (Math.hypot(g[0] - actor.pos.x, g[1] - actor.pos.z) < .05) actor.paceIdx = 1 - actor.paceIdx;
        goal = goal.pace[actor.paceIdx];
      } else if (goal && goal.follow) {
        // A dog at heel: a little to the side of and behind the person.
        const lead = cast[goal.follow]; if (!lead) continue;
        const s = Math.sin(lead.yaw), c = Math.cos(lead.yaw);
        goal = [lead.pos.x + c * .34 - s * .18, lead.pos.z - s * .34 - c * .18];
      }
      dir.set(goal[0] - actor.pos.x, 0, goal[1] - actor.pos.z);
      const d = dir.length();
      if (still) { actor.pos.set(goal[0], .03, goal[1]); actor.yaw = typeof actor.c.face[chapter] === 'number' ? actor.c.face[chapter] : actor.yaw; }
      else if (d < .03) actor.yaw = turn(actor.yaw, actor.c.at[chapter] && actor.c.at[chapter].follow && cast[actor.c.at[chapter].follow] ? cast[actor.c.at[chapter].follow].yaw : actor.c.face[chapter], dt);
      else { const step = Math.min(d, actor.c.speed * dt * (actor.c.at[chapter] && actor.c.at[chapter].follow ? Math.min(1.6, .5 + d * 2) : 1)); actor.pos.addScaledVector(dir.normalize(), step); actor.yaw = turn(actor.yaw, Math.atan2(dir.x, dir.z), dt); }
      // The walk plays at the speed actually covered, so feet do not slide; idle while waiting. Weights ease between the two.
      const v = still ? 0 : before.distanceTo(actor.pos) / Math.max(dt, 1e-3);
      actor.walk += ((v > .05 ? 1 : 0) - actor.walk) * (still ? 1 : Math.min(1, dt * 6));
      const {walk: w, idle: i} = actor.fig.actions;
      if (w) { w.setEffectiveWeight(actor.walk); w.timeScale = Math.max(.4, v / (actor.c.model === 'shiba' ? .7 : 1.14)); }
      if (i) i.setEffectiveWeight(1 - actor.walk);
      actor.fig.holder.position.copy(actor.pos); actor.fig.holder.rotation.y = actor.yaw;
    }
  }
  function turn(from, to, dt) {
    let d = to - from; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    return from + d * Math.min(1, dt * 5);
  }
  const busyCast = () => Object.values(cast).some((a) => { const g = a.c.at[chapter]; return !Array.isArray(g) || Math.hypot(g[0] - a.pos.x, g[1] - a.pos.z) > .03 || a.walk > .01; });

  // ---------- Chapters ----------
  const steps = [...root.querySelectorAll('[data-step]')];
  const callout = stage.querySelector('.fs-callout');
  function readChapter() {
    const mid = innerHeight * .55;
    let found = 0;
    for (const s of steps) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) found = +s.dataset.step; }
    if (found !== chapter) {
      chapter = found; root.dataset.chapter = String(found);
      const step = steps.find((s) => +s.dataset.step === found);
      if (callout) { callout.classList.remove('is-on'); const text = step && step.dataset.callout; if (text) setTimeout(() => { callout.querySelector('span').textContent = text; callout.classList.add('is-on'); }, reduced.matches ? 0 : 500); }
      invalidate();
    }
  }
  addEventListener('scroll', readChapter, {passive: true});
  root.dataset.chapter = '0';

  // ---------- Camera: the whole town under the headline, then each chapter's spot beside (or above) its card ----------
  function shot() {
    const portrait = width / height < .95, wide = width >= 900;
    if (chapter === 0) {
      const copy = root.querySelector('.aiw-hero-copy').getBoundingClientRect(), box = stage.getBoundingClientRect();
      const top = Math.max(0, copy.bottom - box.top - (wide ? 30 : 10));
      return k.fit(town.extents, {left: wide ? 16 : 0, right: width - (wide ? 16 : 0), top, bottom: height - 8}, width, height, portrait ? Math.PI / 2 : 0, portrait ? 40 : 44, portrait ? 1.0 : .96);
    }
    const [focus, half] = cfg.shots[chapter];
    if (wide) {
      const column = Math.min(width * .44, (chapter === 5 ? 600 : 470) + Math.max(20, Math.min(56, width * .04)));
      return k.close(focus, half * (width - column < 760 ? 1.18 : 1), (column + width) / 2, height * .52, width, height, 0, 44);
    }
    return k.close(focus, half * 1.05 / Math.max(.45, width / height) * .62, width / 2, height * (chapter === 5 ? .22 : .29), width, height, 0, 44);
  }

  // ---------- Loop ----------
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) invalidate(); }).observe(stage);
  function resize() { width = stage.clientWidth; height = stage.clientHeight; renderer.setSize(width, height); invalidate(); }
  new ResizeObserver(resize).observe(stage); resize();
  const tmp = new T.Vector3();
  function tick(now) {
    frame = 0;
    const dt = Math.min(Math.max(now - last, 0) / 1000, .05); last = now;   // the first frame can be stamped before the page set "last"
    const still = reduced.matches;
    if (!still) time += dt;
    let busy = !still;
    if (k.aim(shot(), width, height, dt, still)) busy = true;
    moveCast(dt, still);
    if (busyCast()) busy = true;
    town.home.setWeight('3.90');
    if (story === 'community') town.updateWalk(still ? 6 : time);
    town.spark.body.rotation.y = k.view.azimuth + (still ? .25 : Math.sin(time * .9) * .5);
    town.explorePins.forEach((p, i) => {
      const lit = story !== 'explore' || chapter === 0 || chapter === 1 || i === 0;
      p.g.visible = lit;
      p.g.position.y = p.y + (still ? 0 : Math.sin(time * 1.8 + i * 2) * .08); p.g.rotation.y = still ? 0 : time * .8;
    });
    if (!still) for (const mx of k.mixers) mx.update(dt);
    renderer.render(scene, camera);
    // The callout follows the chapter's character.
    const pick = cfg.callouts[chapter];
    if (callout && pick && cast[pick[0]]) {
      tmp.copy(cast[pick[0]].pos).setY(pick[1]);
      const p = k.toScreen(tmp, width, height);
      callout.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      callout.classList.toggle('is-away', !p.on);
    } else if (callout) callout.classList.add('is-away');
    if (visible && busy) invalidate();
  }
  readChapter();
  root.classList.add('is-ready');
  invalidate();
  k.whenPlanted(invalidate);   // redraw once the real plants are in
  if (location.search.includes('debug')) window.__feature = {k, cast, cfg, setChapter: (c) => { chapter = c; invalidate(); }};
}
