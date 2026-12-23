// The guides' town (Dec 2026): every PawConnect guide has a place here, built from the shared kit (kit.js).
// Back row: Sunrise Pet Clinic, Mochi's home (cut away), the PawAI pavilion. Right: the park, where someone walks their dog.
// Front row: PawShop's market stall, the café plaza (Community, Messages), the lost-and-found board (Pet ID), the groomer with Explore pins.
// /guides/ shows the whole town: tap a place and the camera flies there with its guides. Each guide page opens on its own spot.
import {createWorld, T} from './kit.js?v=6';
import {buildTown} from './townscape.js?v=4';

const index = document.querySelector('.gtown');
const page = document.querySelector('.gw');
const biz = document.querySelector('.bztown');
const root = index || page || biz;
if (root) {
  const host = root.querySelector('.gt-world');
  // Help and legal pages (data-still) show the still town: people there want answers fast, often on a weak connection.
  const kit = root.hasAttribute('data-still') ? null : createWorld(host, {zh: document.documentElement.lang.startsWith('zh')});
  if (kit) build(kit); else root.classList.add('no-gl');
}

function build(k) {
  const {renderer, scene, camera} = k;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, last = performance.now(), time = 0, visible = true, width = 1, height = 1;   // loop state, used by invalidate() from the start
  const {V, home, hx, hz, spark, explorePins, walker, updateWalk, places, guides, extents} = buildTown(k, {invalidate: () => invalidate()});

  // ---------- Pins, the place card and the back button (guides index) ----------
  const pins = [...root.querySelectorAll('.gt-pin')];
  const card = root.querySelector('.gt-card'), back = root.querySelector('.gt-back');
  let focusPlace = null;
  function openPlace(key, trigger) {
    focusPlace = key;
    root.classList.add('is-zoomed');
    for (const c of root.querySelectorAll('.gt-card [data-place]')) c.hidden = c.dataset.place !== key;
    if (card) card.hidden = false;
    if (back) back.hidden = false;
    pins.forEach((p) => p.setAttribute('aria-pressed', String(p.dataset.place === key)));
    if (trigger === 'click' && card) setTimeout(() => card.querySelector('[data-place="' + key + '"] a')?.focus({preventScroll: true}), reduced.matches ? 0 : 650);
    invalidate();
  }
  function leave() {
    const was = focusPlace; focusPlace = null;
    root.classList.remove('is-zoomed');
    if (card) card.hidden = true;
    if (back) back.hidden = true;
    pins.forEach((p) => p.setAttribute('aria-pressed', 'false'));
    if (was) root.querySelector('.gt-pin[data-place="' + was + '"]')?.focus({preventScroll: true});
    invalidate();
  }
  if (!biz) pins.forEach((p) => p.addEventListener('click', () => (focusPlace === p.dataset.place ? leave() : openPlace(p.dataset.place, 'click'))));
  back?.addEventListener('click', leave);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && focusPlace) leave(); });
  const viewKey = page && page.dataset.view;
  const guideKey = page && (page.dataset.guide || (viewKey === 'plaza' ? 'community' : null));
  // Business page: the type buttons pick a kind of business; until someone picks, the town shows each in turn.
  const types = biz ? [...root.querySelectorAll('.bz-type')] : [];
  const msg = biz && root.querySelector('.bz-msg');
  let cycling = !!biz && !reduced.matches, cycleClock = 0, typeIndex = 0;
  // The header's language link reads the other language (the business page is one bilingual page).
  const bizLang = biz && document.getElementById('bizlang');
  if (bizLang) { const zhNow = document.documentElement.lang.startsWith('zh'); bizLang.textContent = zhNow ? 'EN' : '中文'; bizLang.lang = zhNow ? 'en' : 'zh-Hans'; }
  function showType(i, picked) {
    typeIndex = i; const b = types[i]; if (!b) return;
    focusPlace = b.dataset.place;
    types.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (msg) {
      msg.classList.remove('is-on');
      const lang = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
      setTimeout(() => { msg.querySelector('p').textContent = b.dataset['msg' + (lang === 'zh' ? 'Zh' : 'En')]; msg.classList.add('is-on'); }, reduced.matches ? 0 : 700);
    }
    if (picked) cycling = false;
    cycleClock = 0; invalidate();
  }
  types.forEach((b, i) => b.addEventListener('click', () => showType(i, true)));
  if (biz) showType(0, false);

  // ---------- Camera ----------
  const stage = root.querySelector('.gt-stage') || root;
  function shot(width, height) {
    const portrait = width / height < .95, wide = width >= 900;
    const azimuth = portrait ? Math.PI / 2 : 0, elevation = portrait ? 40 : 44;
    if (viewKey === 'town') {
      // Press: the whole town beside (desktop) or under (phone) the title.
      const copy = root.querySelector('.gw-copy').getBoundingClientRect(), box = stage.getBoundingClientRect();
      const rect = wide ? {left: copy.right - box.left + 24, right: width - 16, top: 24, bottom: height - 16} : {left: 0, right: width, top: copy.bottom - box.top + 8, bottom: height - 6};
      return k.fit(extents, rect, width, height, 0, elevation, wide ? .8 : .62);
    }
    if (guideKey && guides[guideKey]) {
      // A guide page: its spot, to the right of the title (desktop) or under it (phone).
      const [, focus, half] = guides[guideKey];
      const copy = root.querySelector('.gw-copy')?.getBoundingClientRect(), box = stage.getBoundingClientRect();
      if (wide) return k.close(focus, half * Math.max(1, 760 / height), Math.min(width * .7, (copy ? copy.right - box.left : 0) + (width - (copy ? copy.right - box.left : 0)) / 2), height * .55, width, height, azimuth, elevation);
      // Phones: a close-up keeps the front view (signs face the camera), framed to the screen's width, under the title.
      const top = copy ? copy.bottom - box.top : height * .4;
      return k.close(focus, half * .95 / Math.max(.4, width / height), width / 2, top + (height - top) * .55, width, height, 0, 44);
    }
    if (biz) {
      // The business page: the town beside the headline (desktop) or under it (phone); a business type in focus.
      const copy = root.querySelector('.bz-copy').getBoundingClientRect(), box = stage.getBoundingClientRect();
      const p = places[focusPlace || 'explore'];
      if (wide) { const left = copy.right - box.left; return k.close(p.focus, p.half * 1.15, left + (width - left) * .5, height * .5, width, height, 0, elevation); }
      return k.close(p.focus, p.half * .95 / Math.max(.45, width / height), width / 2, height * .42, width, height, 0, 44);
    }
    if (focusPlace) {
      const p = places[focusPlace];
      if (wide) return k.close(p.focus, p.half, width * .62, height * .5, width, height, azimuth, elevation);
      // Phones: the card covers the lower half, so frame the place in the gap between the back button and the card's top edge.
      const box = stage.getBoundingClientRect(), cardTop = card && !card.hidden && card.offsetHeight ? card.getBoundingClientRect().top - box.top : height * .5;
      const freeTop = 64, free = Math.max(140, cardTop - 10 - freeTop);
      return k.close(p.focus, Math.max(p.half * 1.55, p.half * 1.15 * height / free), width / 2, freeTop + free * .55, width, height, azimuth, elevation);
    }
    const copy = root.querySelector('.gt-copy').getBoundingClientRect(), box = stage.getBoundingClientRect();
    const top = Math.max(0, copy.bottom - box.top - (wide ? 30 : 10));
    return k.fit(extents, {left: wide ? 12 : 0, right: width - (wide ? 12 : 0), top, bottom: height - 8}, width, height, azimuth, elevation, 1.0);
  }

  // ---------- Loop: draws only while on screen; reduced motion draws still frames ----------
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) invalidate(); }).observe(stage);
  function resize() { width = stage.clientWidth; height = stage.clientHeight; renderer.setSize(width, height); invalidate(); }
  new ResizeObserver(resize).observe(stage); resize();
  function invalidate() { if (!frame) frame = requestAnimationFrame(tick); }
  function tick(now) {
    frame = 0;
    const dt = Math.min(Math.max(now - last, 0) / 1000, .05); last = now;   // the first frame can be stamped before the page set "last"
    const still = reduced.matches;
    if (!still) time += dt;
    let busy = !still;
    if (k.aim(shot(width, height), width, height, dt, still, 2.4)) busy = true;
    home.setWeight('3.90');
    updateWalk(still ? 6 : time);
    spark.body.rotation.y = k.view.azimuth + (still ? .25 : Math.sin(time * .9) * .5);
    spark.body.position.y = 1.05 + (still ? 0 : Math.sin(time * 1.6) * .07);
    explorePins.forEach((p, i) => { p.g.position.y = p.y + (still ? 0 : Math.sin(time * 1.8 + i * 2) * .08); p.g.rotation.y = still ? 0 : time * .8; });
    if (!still) for (const mx of k.mixers) mx.update(dt);
    renderer.render(scene, camera);
    // Labels that would overlap (small phones) step aside: front labels keep their spot, the ones behind move the least
    // distance up or sideways that clears every label already placed, so no label covers another.
    const placed = [];
    pins.map((pin) => {
      const p = k.toScreen(places[pin.dataset.place].pin, width, height);
      return {pin, p, w: pin.offsetWidth || 120, h: pin.offsetHeight || 36, off: !p.on || (focusPlace && focusPlace !== pin.dataset.place)};
    }).sort((a, b) => b.p.y - a.p.y).forEach(({pin, p, w, h, off}) => {
      const pw = w / 2 + 6, clampX = (x) => Math.min(width - pw, Math.max(pw, x));
      let x = clampX(p.x), y = p.y;
      if (!off) {
        const hits = (cx, cy) => placed.some((q) => Math.abs(cx - q.x) < (w + q.w) / 2 + 4 && Math.abs(cy - q.y) < (h + q.h) / 2 + 4);
        if (hits(x, y)) {
          let best = null;
          for (let dy = 0; dy <= 120 && !best; dy += 6) for (const dx of [0, -24, 24, -48, 48, -72, 72]) {
            const cx = clampX(x + dx), cy = y - dy;
            if (!hits(cx, cy) && (!best || Math.hypot(cx - x, dy) < best.d)) best = {x: cx, y: cy, d: Math.hypot(cx - x, dy)};
          }
          if (best) { x = best.x; y = best.y; }
        }
        placed.push({x, y, w, h});
      }
      pin.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      pin.style.setProperty('--tail', Math.max(14 - w / 2, Math.min(w / 2 - 14, p.x - x)).toFixed(1) + 'px');   // the point still aims at the place
      pin.classList.toggle('is-off', !!off);
    });
    if (biz) {
      if (cycling && visible) { cycleClock += dt; if (cycleClock > 6.5) showType((typeIndex + 1) % types.length, false); busy = true; }
      if (msg && focusPlace) { const p = k.toScreen(places[focusPlace].pin, width, height); msg.style.setProperty('--x', p.x.toFixed(1) + 'px'); msg.style.setProperty('--y', p.y.toFixed(1) + 'px'); }
    }
    const here = root.querySelector('.gw-pin');
    if (here && guideKey && guides[guideKey]) {
      const p = k.toScreen(places[guides[guideKey][0]].pin, width, height);
      const hw = (here.offsetWidth || 140) / 2 + 8; p.x = Math.min(width - hw, Math.max(hw, p.x));   // the whole label stays on screen
      here.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      // Never over the title: hide the label where it would overlap the words.
      const copy = root.querySelector('.gw-copy'), cr = copy && copy.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      const lw = here.offsetWidth || 140, lh = here.offsetHeight || 36;
      const overCopy = cr && p.x + lw / 2 > cr.left - sr.left - 8 && p.x - lw / 2 < cr.right - sr.left + 8 && p.y > cr.top - sr.top - 8 && p.y - lh < cr.bottom - sr.top + 8;
      here.classList.toggle('is-off', !p.on || overCopy);
    }
    if (visible && busy) invalidate();
  }
  root.classList.add('is-ready');
  invalidate();
  k.whenPlanted(invalidate);   // redraw once the real plants are in
  if (location.search.includes('debug')) window.__town = {k, places, guides, openPlace, leave};
}
