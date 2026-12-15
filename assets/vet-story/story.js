// PawConnect story page (Dec 2026): the "Ask PawAI" switch, the report viewer and the app bar on phones.
// Without JavaScript the page still works: the first reply shows, the report opens as an image, there is no app bar.
(() => {
  // Controls that need JavaScript are hidden in the HTML and shown here.
  document.querySelectorAll('.js-only').forEach((el) => { el.hidden = false; });

  // "Change what PawConnect knows": the reply for exactly the records switched on (eight real replies in the page).
  const switches = [...document.querySelectorAll('.switches input[type="checkbox"]')];
  const panels = [...document.querySelectorAll('.sw-panel')];
  const showCombo = () => {
    const combo = ['report', 'weights', 'recheck'].map((key) => (switches.find((s) => s.dataset.key === key)?.checked ? '1' : '0')).join('');
    panels.forEach((panel) => {
      const on = panel.dataset.combo === combo;
      if (on && panel.hidden) { panel.hidden = false; panel.classList.remove('fade'); void panel.offsetWidth; panel.classList.add('fade'); }
      else if (!on) panel.hidden = true;
    });
  };
  switches.forEach((s) => s.addEventListener('change', showCombo));
  // A shared link can carry the switches: #records=101 (report, weigh-ins, reminder).
  const preset = /records=([01]{3})/.exec(location.hash);
  if (preset && switches.length) {
    document.documentElement.classList.add('no-anim');   // a shared link opens already switched, with no slide
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('no-anim')));
    ['report', 'weights', 'recheck'].forEach((key, i) => { const s = switches.find((x) => x.dataset.key === key); if (s) s.checked = preset[1][i] === '1'; });
    panels.forEach((panel) => { panel.hidden = panel.dataset.combo !== preset[1]; });
  }

  // Chapters under the demo recording: jump to a moment; the chapter that is playing is marked.
  const video = document.querySelector('.phone-figure video');
  const marks = [...document.querySelectorAll('.chapter')];
  if (video && marks.length) {
    const times = marks.map((m) => Number(m.dataset.t));
    marks.forEach((m, i) => m.addEventListener('click', () => { video.currentTime = times[i]; video.play().catch(() => {}); }));
    const mark = () => {
      let current = 0;
      times.forEach((t, i) => { if (video.currentTime + 0.05 >= t) current = i; });
      marks.forEach((m, i) => m.setAttribute('aria-current', i === current ? 'true' : 'false'));
    };
    video.addEventListener('timeupdate', mark);
    mark();
  }

  // Ask PawAI: one reply at a time. The chosen reply appears in place with one whole-block fade (owner rule: no fly-ins).
  const chips = [...document.querySelectorAll('.ask-chip')];
  chips.forEach((chip) => chip.addEventListener('click', () => {
    chips.forEach((other) => {
      const on = other === chip;
      other.setAttribute('aria-pressed', String(on));
      const panel = document.getElementById(other.getAttribute('aria-controls'));
      if (!panel) return;
      panel.hidden = !on;
      if (on) { panel.classList.remove('fade'); void panel.offsetWidth; panel.classList.add('fade'); }
    });
  }));

  // The report, full size, in the browser's own dialog (Esc and the close button close it; so does a tap outside).
  const dialog = document.getElementById('report-dialog');
  if (dialog && typeof dialog.showModal === 'function') {
    document.querySelectorAll('[data-dialog="report-dialog"]').forEach((link) => link.addEventListener('click', (event) => {
      event.preventDefault();
      dialog.showModal();
    }));
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  }

  // Phones: a small "Get the app" bar once the hero's buttons have scrolled away; it steps aside at the footer.
  const bar = document.getElementById('app-bar');
  const hero = document.getElementById('hero-actions');
  const foot = document.querySelector('.foot, .pc-footer');
  if (bar && hero && 'IntersectionObserver' in window) {
    let heroVisible = true, footVisible = false;
    const cta = bar.querySelector('a');
    const update = () => {
      const show = !heroVisible && !footVisible;
      bar.classList.toggle('on', show);
      bar.setAttribute('aria-hidden', String(!show));
      if (cta) cta.tabIndex = show ? 0 : -1;
    };
    bar.hidden = false;
    update();
    new IntersectionObserver((entries) => { heroVisible = entries[0].isIntersecting; update(); }).observe(hero);
    if (foot) new IntersectionObserver((entries) => { footVisible = entries[0].isIntersecting; update(); }).observe(foot);
  }
})();
