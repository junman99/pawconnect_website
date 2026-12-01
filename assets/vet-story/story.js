// PawConnect story page (Dec 2026): the "Ask PawAI" switch, the report viewer and the app bar on phones.
// Without JavaScript the page still works: the first reply shows, the report opens as an image, there is no app bar.
(() => {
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
  const foot = document.querySelector('.foot');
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
