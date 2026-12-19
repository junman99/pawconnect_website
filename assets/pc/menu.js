// Phones: a menu button replaces the sideways row of page pills, which cut off "Guides" (design review, Dec 2026).
// The menu lists the same links as the page's own header (so each language keeps its words and addresses), plus For business
// and the language link. Without JavaScript the pill row stays. The language item passes its tap to the header's own link,
// so the visitor's choice is remembered exactly as before.
(function () {
  var header = document.querySelector('.pc-header');
  var sub = header && header.querySelector('.pc-subnav');
  var actions = header && header.querySelector('.pc-actions');
  if (!sub || !actions || header.querySelector('.pc-menu-btn')) return;
  var zh = document.documentElement.lang.indexOf('zh') === 0;

  var button = document.createElement('button');
  button.type = 'button';
  button.className = 'pc-menu-btn';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', 'pc-menu');
  button.setAttribute('aria-label', zh ? '菜单' : 'Menu');
  button.appendChild(document.createElement('span'));
  actions.appendChild(button);

  var panel = document.createElement('div');
  panel.className = 'pc-menu';
  panel.id = 'pc-menu';
  panel.hidden = true;
  var nav = document.createElement('nav');
  nav.setAttribute('aria-label', zh ? '菜单' : 'Menu');
  panel.appendChild(nav);
  function add(source, extra) {
    if (!source) return null;
    var link = source.cloneNode(true);
    link.removeAttribute('id');
    link.removeAttribute('onclick');
    link.className = extra || '';
    nav.appendChild(link);
    return link;
  }
  Array.prototype.forEach.call(sub.querySelectorAll('a'), function (a) { add(a); });
  add(actions.querySelector('.pc-biz'), 'pc-menu-quiet');
  var lang = actions.querySelector('.pc-lang');
  var langItem = add(lang, 'pc-menu-lang');
  if (langItem) {
    langItem.textContent = zh ? 'English' : '中文';
    // The tap goes to the header's own link, which remembers the choice; its address is read again when the menu opens.
    langItem.addEventListener('click', function (event) { event.preventDefault(); close(false); lang.click(); });
  }
  header.appendChild(panel);
  document.documentElement.classList.add('pc-has-menu');

  function open() {
    if (langItem) langItem.href = lang.href;
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-label', zh ? '关闭菜单' : 'Close menu');
    var first = nav.querySelector('a');
    if (first) first.focus({preventScroll: true});
  }
  function close(returnFocus) {
    if (panel.hidden) return;
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', zh ? '菜单' : 'Menu');
    if (returnFocus) button.focus({preventScroll: true});
  }
  button.addEventListener('click', function () { if (panel.hidden) open(); else close(false); });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape') close(true); });
  document.addEventListener('click', function (event) { if (!panel.hidden && !header.contains(event.target)) close(false); });
  nav.addEventListener('click', function (event) { if (event.target.closest('a') && event.target.closest('a') !== langItem) close(false); });
  // Rotating to a wide screen shows the full header again; don't leave a menu open behind it.
  var wide = window.matchMedia('(min-width:761px)');
  var onWide = function () { if (wide.matches) close(false); };
  if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);
})();
