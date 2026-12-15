// Phones: a small "Get the app" bar once the first screen has scrolled away; it steps aside at the footer (Dec 2026, round 2).
// Pages that already carry their own bar (#app-bar, the PawAI story) keep it. The link is the page's own App Store link,
// so each page's campaign tag is kept.
(function () {
  if (document.getElementById('app-bar') || !('IntersectionObserver' in window)) return;
  var store = document.querySelector('a[href*="apps.apple.com"]');
  if (!store) return;
  var zh = document.documentElement.lang.indexOf('zh') === 0;
  var bar = document.createElement('div');
  bar.className = 'app-bar'; bar.id = 'app-bar'; bar.setAttribute('aria-hidden', 'true');
  var icon = document.createElement('img'); icon.src = '/assets/app-icon.png'; icon.alt = ''; icon.width = icon.height = 40;
  var words = document.createElement('div');
  var name = document.createElement('strong'); name.textContent = 'PawConnect';
  var line = document.createElement('span'); line.textContent = zh ? 'App Store 免费下载' : 'Free on the App Store';
  words.appendChild(name); words.appendChild(line);
  var cta = document.createElement('a'); cta.className = 'app-bar-cta'; cta.href = store.href; cta.tabIndex = -1;
  cta.textContent = zh ? '获取应用' : 'Get the app';
  bar.appendChild(icon); bar.appendChild(words); bar.appendChild(cta);
  document.body.appendChild(bar);
  var pastTop = false, footVisible = false;
  function update() {
    var show = pastTop && !footVisible;
    bar.classList.toggle('on', show);
    bar.setAttribute('aria-hidden', String(!show));
    cta.tabIndex = show ? 0 : -1;
  }
  function onScroll() { var now = window.scrollY > window.innerHeight * .8; if (now !== pastTop) { pastTop = now; update(); } }
  window.addEventListener('scroll', onScroll, {passive: true}); onScroll();
  var foot = document.querySelector('.pc-footer, footer');
  if (foot) new IntersectionObserver(function (e) { footVisible = e[0].isIntersecting; update(); }).observe(foot);
})();
