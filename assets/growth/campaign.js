/* PawConnect's public marketing links. No cookies, storage, network requests or private ids.
 * Apple campaign reports measure aggregate downloads. Local events are integration hooks,
 * not a claim that website analytics is connected. Do not install on recovery/share/portal pages.
 */
(function (root) {
  'use strict';
  const sources = {instagram:'ig',facebook:'fb',linkedin:'li',reddit:'rd',whatsapp:'wa',creator:'cr',partner:'pt'};
  const groups = new Set(['home','pawai','guides','petid','explore','community','press']);
  function group(path) {
    const first = path.replace(/^\/zh\//, '/').split('/').filter(Boolean)[0] || 'home';
    return first === 'pet-id' ? 'petid' : groups.has(first) ? first : null;
  }
  function campaign(source, intent) {
    return sources[source] && groups.has(intent) ? `pc_${sources[source]}_${intent}` : null;
  }
  function storeLink(href, source, intent) {
    if (!groups.has(intent)) return href;
    let u;
    try { u = new URL(href); } catch (_) { return href; }
    if (u.hostname !== 'apps.apple.com' || !/\/id6760605721(?:\/|$)/.test(u.pathname)) return href;
    const target = new URL('https://apps.apple.com/app/apple-store/id6760605721');
    for (const [key,value] of u.searchParams) target.searchParams.append(key,value);
    u = target;
    const token = campaign(source, intent) || u.searchParams.get('ct') || `pc_web_${intent}`;
    u.searchParams.set('pt', '128403909');
    u.searchParams.set('ct', token);
    u.searchParams.set('mt', '8');
    return u.href;
  }
  const api = Object.freeze({group, campaign, storeLink});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!root.document) return;
  const doc = root.document;
  const intent = group(root.location.pathname);
  if (!intent) return;
  // Only a fixed channel name is accepted. Never copy arbitrary query text to Apple or an event.
  const candidate = new URL(root.location.href).searchParams.get('utm_source') || '';
  const source = Object.prototype.hasOwnProperty.call(sources, candidate) ? candidate : 'website';
  const qaValue = new URL(root.location.href).searchParams.get('pc_qa');
  const qa = ['1','validate'].includes(qaValue) ? qaValue : null;
  const rawCampaign = new URL(root.location.href).searchParams.get('utm_campaign') || '';
  const namedCampaign = ['pawai_visit','pet_id','community'].includes(rawCampaign) ? rawCampaign : 'organic';
  const media = {instagram:'organic_social',facebook:'organic_social',linkedin:'organic_social',reddit:'community',whatsapp:'referral',creator:'creator',partner:'partner'};
  const language = doc.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  const links = [...doc.querySelectorAll('a[href*="apps.apple.com"]')];
  for (const a of links) {
    a.href = storeLink(a.href, source, intent);
    a.addEventListener('click', () => {
      // Deliberately excludes href, query string, referrer and free-form text.
      root.dispatchEvent(new CustomEvent('pawconnect:marketing', {detail: {
        event:'app_store_click', page_group:intent, language, source,
        placement:a.classList.contains('pc-cta') ? 'header' : a.classList.contains('app-bar-cta') ? 'mobile_bar' : 'content'
      }}));
    });
  }
  // Carry the bounded channel through the public website without persisting a visitor id.
  // Do not forward tokens or other arbitrary address parameters to any destination.
  function carry(a) {
    let u;
    try { u = new URL(a.href, root.location.href); } catch (_) { return; }
    if (u.origin !== root.location.origin || !group(u.pathname) || u.pathname === root.location.pathname && u.hash) return;
    if (source !== 'website') {
      u.searchParams.set('utm_source', source);
      u.searchParams.set('utm_medium', media[source]);
      u.searchParams.set('utm_campaign', namedCampaign);
    }
    if (qa) u.searchParams.set('pc_qa', qa);
    a.href = u.href;
  }
  if (source !== 'website' || qa) {
    for (const a of doc.querySelectorAll('a[href]')) carry(a);
    // Homepage locale/demo controls can replace hrefs after this script runs.
    // Reapply the same bounded markers at activation, including middle-clicks.
    const carryOnActivation = event => {
      const a = event.target?.closest?.('a[href]');
      if (a) {
        // Test the real click bridge without opening Apple or counting a visit
        // in an App Store campaign. Ordinary and collection-off review clicks
        // retain their existing behavior.
        if (qa === 'validate') {
          const target = new URL(a.href, root.location.href);
          if (target.hostname === 'apps.apple.com' && /\/id6760605721(?:\/|$)/.test(target.pathname)) event.preventDefault();
        }
        carry(a);
      }
    };
    doc.addEventListener('click', carryOnActivation, true);
    doc.addEventListener('auxclick', carryOnActivation, true);
  }
  // Smart App Banners otherwise bypass the tracked links. Match this page's coarse token.
  const banner = doc.querySelector('meta[name="apple-itunes-app"]');
  if (banner && links.length) {
    const token = new URL(links[0].href).searchParams.get('ct');
    banner.content = qa === 'validate' ? '' : `app-id=6760605721, affiliate-data=pt=128403909&ct=${encodeURIComponent(token)}&mt=8`;
  }
})(typeof window === 'undefined' ? globalThis : window);
