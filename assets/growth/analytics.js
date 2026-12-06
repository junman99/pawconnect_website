/* Gated cookieless counts and optional detailed analytics on public pages.
 * Google is loaded only after an affirmative choice through Privacy.
 * Never include on share, recovery, invite, business, legal or account pages.
 * Only bounded interaction metadata leaves this component; no record or question text.
 */
(function (win, doc) {
  'use strict';
  const script = doc.currentScript;
  const primaryId = script && script.dataset.measurementId;
  const query = new URL(win.location.href).searchParams;
  const validation = query.get('pc_qa') === 'validate';
  const validationId = script && script.dataset.validationMeasurementId;
  // Validation is opt-in, uses its own stream/preference/cookies, and never falls
  // back to the customer stream when its configuration is missing or incorrect.
  if (validation && (!/^G-[A-Z0-9]+$/.test(validationId || '') || validationId === primaryId)) return;
  const id = validation ? validationId : primaryId;
  const path = win.location.pathname;
  const first = path.replace(/^\/zh\//, '/').split('/').filter(Boolean)[0] || 'home';
  const groups = ['home','pawai','guides','pet-id','explore','community','press'];
  if (!/^G-[A-Z0-9]+$/.test(id || '') || !['pawconnectsocial.com','www.pawconnectsocial.com'].includes(win.location.hostname) || !groups.includes(first)) return;
  if (validation) win['ga-disable-' + primaryId] = true;
  const key = validation ? 'pc-web-analytics-validation-v1' : 'pc-web-analytics-v1';
  const trafficKey = 'pc-web-traffic-v1';
  const trafficToken = script && script.dataset.trafficToken;
  const trafficGate = script && script.dataset.trafficGate;
  const zh = doc.documentElement.lang.startsWith('zh');
  const language = zh ? 'zh' : 'en';
  const group = first === 'pet-id' ? 'petid' : first;
  const sources = ['instagram','facebook','linkedin','reddit','whatsapp','creator','partner'];
  const source = validation ? 'validation' : sources.includes(query.get('utm_source')) ? query.get('utm_source') : 'website';
  const campaign = ['pawai_visit','pet_id','community'].includes(query.get('utm_campaign')) ? query.get('utm_campaign') : 'organic';
  const media = {instagram:'organic_social',facebook:'organic_social',linkedin:'organic_social',reddit:'community',whatsapp:'referral',creator:'creator',partner:'partner'};
  const protectedChoice = win.navigator.globalPrivacyControl === true || win.navigator.doNotTrack === '1' || query.get('pc_qa') === '1';
  const disableKey = 'ga-disable-' + id;
  win[disableKey] = true;
  let choice = null, loaded = false, pageSent = false, panel;
  let trafficChoice = null;
  try { choice = win.localStorage.getItem(key); } catch (_) { /* storage is optional */ }
  try { trafficChoice = win.localStorage.getItem(trafficKey); } catch (_) { /* preference storage only */ }
  // Preserve refusals made before the basic counter existed. A later explicit
  // basic-count choice is independent of detailed Google consent.
  const trafficOff = () => trafficChoice === 'deny' || (trafficChoice !== 'allow' && choice === 'deny');
  function startTraffic() {
    // Review, operator tests, preferences and private flows never enter the
    // aggregate stream. GA4 consent is separate from this cookieless counter.
    if (protectedChoice || validation || query.has('pc_qa') || query.get('analytics') === 'settings' || trafficOff()) return;
    if (!/^[a-f0-9]{32}$/.test(trafficToken || '') || typeof win.fetch !== 'function') return;
    let gate;
    try { gate = new URL(trafficGate); } catch (_) { return; }
    if (gate.protocol !== 'https:' || !/^pawconnect-traffic-gate\.[a-z0-9-]+\.workers\.dev$/.test(gate.hostname) || gate.pathname !== '/' || gate.search || gate.hash || gate.username || gate.password) return;
    // A private share/recovery URL can be a same-origin referrer; do not forward
    // even its path to the measurement provider from a later public page.
    try {
      const previous = new URL(doc.referrer);
      const previousGroup = previous.pathname.replace(/^\/zh\//, '/').split('/').filter(Boolean)[0] || 'home';
      if (previous.origin === win.location.origin && !groups.includes(previousGroup)) return;
    } catch (_) { /* direct visit */ }
    win.fetch(gate.href,{credentials:'omit',cache:'no-store',referrerPolicy:'origin'})
      .then(response => response.ok ? response.json() : null)
      .then(result => {
        if (!result || result.collect !== true || trafficOff()) return;
        const beacon = doc.createElement('script');
        beacon.type = 'module';
        beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
        beacon.referrerPolicy = 'origin';
        beacon.setAttribute('data-cf-beacon',JSON.stringify({token:trafficToken,spa:false}));
        doc.head.appendChild(beacon);
      }).catch(() => { /* No eligibility response means no aggregate collection. */ });
  }
  function referrer() {
    try {
      const host = new URL(doc.referrer).hostname;
      if (/(^|\.)google\.[a-z.]+$/.test(host)) return 'https://www.google.com/';
      if (/(^|\.)bing\.com$/.test(host)) return 'https://www.bing.com/';
      if (host === 'chatgpt.com') return 'https://chatgpt.com/';
      if (host === 'www.perplexity.ai' || host === 'perplexity.ai') return 'https://www.perplexity.ai/';
    } catch (_) { /* no referrer */ }
    return '';
  }
  function event(name, params) {
    if (choice !== 'allow' || protectedChoice || win[disableKey] || typeof win.gtag !== 'function') return;
    win.gtag('event', name, {send_to:id, language, page_group:group, marketing_source:source,
      ...(validation ? {debug_mode:true,validation_mode:'consent_events'} : {}), ...params});
  }
  function start() {
    if (protectedChoice || choice !== 'allow') return;
    win[disableKey] = false;
    if (!loaded) {
      loaded = true;
      win.dataLayer = win.dataLayer || [];
      win.gtag = win.gtag || function () { win.dataLayer.push(arguments); };
      win.gtag('consent', 'default', {analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      win.gtag('consent', 'update', {analytics_storage:'granted'});
      const canonical = doc.querySelector('link[rel="canonical"]');
      let page = win.location.origin + path;
      if (canonical) {
        const url = new URL(canonical.href);
        if (url.origin === win.location.origin) page = url.origin + url.pathname;
      }
      const config = {send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
        page_location:page,page_referrer:referrer(),page_title:doc.title,cookie_expires:7776000};
      if (validation) Object.assign(config,{debug_mode:true,cookie_prefix:'pc_qa',cookie_expires:3600,
        page_referrer:'',page_title:'[QA] ' + doc.title,campaign_source:'validation',campaign_medium:'internal',campaign_name:'marketing_qa'});
      else if (source !== 'website') Object.assign(config,{campaign_source:source,campaign_medium:media[source],campaign_name:campaign});
      win.gtag('set', {page_location:page,page_referrer:config.page_referrer});
      win.gtag('js', new Date());
      win.gtag('config', id, config);
      const script = doc.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
      script.referrerPolicy = 'origin';
      doc.head.appendChild(script);
    } else win.gtag('consent', 'update', {analytics_storage:'granted'});
    if (!pageSent) { pageSent = true; event('page_view', {}); }
  }
  function clearCookies() {
    for (const entry of doc.cookie.split(';')) {
      const name = entry.trim().split('=')[0];
      if (!(validation ? /^pc_qa_ga(?:_|$)/ : /^_ga(?:_|$)/).test(name)) continue;
      for (const domain of ['', '; domain=' + win.location.hostname, '; domain=.pawconnectsocial.com']) {
        doc.cookie = name + '=; Max-Age=0; path=/' + domain + '; SameSite=Lax; Secure';
      }
    }
  }
  function select(value, persist = true) {
    if (persist && panel && !validation && !protectedChoice && /^[a-f0-9]{32}$/.test(trafficToken || '')) {
      const traffic = panel.querySelector('[data-traffic-choice]');
      if (traffic) {
        trafficChoice = traffic.checked ? 'allow' : 'deny';
        try { win.localStorage.setItem(trafficKey,trafficChoice); } catch (_) { /* preference storage only */ }
      }
    }
    choice = value;
    if (persist) {
      try { win.localStorage.setItem(key,value); } catch (_) { /* the current choice still works */ }
    }
    if (value === 'allow') start();
    else {
      win[disableKey] = true;
      if (loaded) win.gtag('consent', 'update', {analytics_storage:'denied'});
      clearCookies();
    }
    if (panel) panel.hidden = true;
  }
  // A withdrawal in another open tab must stop this tab as well. Storage events
  // already carry the persisted change; do not write it back or mix QA choices.
  win.addEventListener('storage', e => {
    if (e.key === key || e.key === null) select(e.newValue === 'allow' ? 'allow' : 'deny', false);
    if (e.key === trafficKey || e.key === null) trafficChoice = e.newValue === 'deny' ? 'deny' : null;
  });
  function preferences() {
    if (!panel) {
      panel = doc.createElement('aside');
      panel.className = 'pc-analytics';
      panel.setAttribute('role','region');
      panel.setAttribute('aria-label',zh ? '网站分析设置' : 'Website analytics settings');
      const title = validation ? (zh ? '网站分析验证' : 'Website analytics validation')
        : (zh ? '网站分析' : 'Website analytics');
      const copy = protectedChoice
        ? (zh ? '我们已遵循浏览器的隐私选择，不会加载网站分析。' : 'Your browser’s privacy choice is respected. Website analytics stays off.')
        : validation ? (zh ? '本次测试仅发送到独立的验证数据流。点击 App Store 链接会留在本页。' : 'This test sends only to the separate QA stream. App Store clicks stay on this page.')
        : (zh ? '详细分析是可选的。允许 Google Analytics 统计页面访问、演示互动和 App Store 按钮点击。不会发送宠物记录、问题内容或账号资料。' : 'Detailed analytics is optional. Allow Google Analytics to count page visits, demo interactions and App Store button taps. No pet records, questions or account details are sent.');
      const policy = (zh ? '/zh/privacy.html' : '/privacy.html') + '#website-analytics';
      const trafficControl = !validation && !protectedChoice && /^[a-f0-9]{32}$/.test(trafficToken || '')
        ? '<label class="pc-traffic-choice"><input type="checkbox" data-traffic-choice> ' + (zh ? '不使用分析 Cookie 的基本访问统计' : 'Basic visit counts without analytics cookies') + '</label><p class="pc-traffic-help">' + (zh ? '自动统计公开页面访问和加载表现，不识别回访者。更改会自动保存，并在下次打开页面时生效；欧洲经济区、英国和瑞士不收集。' : 'Automatically counts public page visits and load performance, without recognizing returning visitors. Changes save automatically and apply on your next page load. EEA, UK and Switzerland are excluded.') + '</p>' : '';
      panel.innerHTML = '<strong>' + title + '</strong>' + trafficControl + '<p>' + copy + ' <a href="' + policy + '">' + (zh ? '隐私说明' : 'Privacy details') + '</a></p><div class="pc-analytics-actions">'
        + (!protectedChoice ? '<button type="button" data-choice="allow">' + (zh ? '允许分析' : 'Allow analytics') + '</button>' : '')
        + '<button type="button" data-choice="deny">' + (protectedChoice ? (zh ? '关闭' : 'Close') : (zh ? '不用，谢谢' : 'No thanks')) + '</button></div>';
      doc.body.appendChild(panel);
      const traffic = trafficControl && panel.querySelector('[data-traffic-choice]');
      if (traffic) {
        traffic.checked = !trafficOff();
        traffic.addEventListener('change',()=>{
          trafficChoice = traffic.checked ? 'allow' : 'deny';
          try { win.localStorage.setItem(trafficKey,trafficChoice); } catch (_) { /* applies in this page */ }
        });
      }
      const allow = panel.querySelector('[data-choice="allow"]');
      if (allow) allow.addEventListener('click',()=>select('allow'));
      panel.querySelector('[data-choice="deny"]').addEventListener('click',()=>select('deny'));
    }
    panel.hidden = false;
  }
  for (const link of doc.querySelectorAll('[data-analytics-settings]')) link.addEventListener('click',e=>{e.preventDefault();preferences();});
  win.addEventListener('pawconnect:marketing', e => {
    const d = e.detail || {};
    if (d.event === 'app_store_click' && ['header','mobile_bar','content'].includes(d.placement)) event('app_store_click',{placement:d.placement});
  });
  doc.addEventListener('click', e => {
    if (!e.target.closest) return;
    if (e.target.closest('#question-list button')) event('pawai_demo_interacted',{demo_action:'question'});
    else if (e.target.closest('.switches input,.sw-controls input')) event('pawai_demo_interacted',{demo_action:'records'});
    else if (e.target.closest('.aiw-thumb')) event('pawai_demo_interacted',{demo_action:'report'});
  });
  const played = new WeakSet();
  doc.addEventListener('play', e => {
    if (e.target.tagName !== 'VIDEO' || played.has(e.target)) return;
    played.add(e.target);
    event('demo_play',{play_mode:e.target.controls && !e.target.autoplay ? 'controls' : 'autoplay'});
  },true);
  startTraffic();
  if (protectedChoice) { choice = 'deny'; if (query.get('analytics') === 'settings') preferences(); }
  else if (choice === 'allow') { start(); if (query.get('analytics') === 'settings') preferences(); }
  // Detailed GA4 is offered through Privacy, never as a first-visit prompt.
  // The separate operator validation path still asks for its own test consent.
  else if (query.get('analytics') === 'settings' || (validation && choice !== 'deny')) preferences();
})(window, document);
