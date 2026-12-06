"use strict";
const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const api = require('../../assets/growth/campaign.js');
const store = 'https://apps.apple.com/sg/app/pawconnect-social/id6760605721';

test('private, recovery, business and unknown routes cannot enter campaign attribution', () => {
  for (const path of ['/share.html','/recovery.html','/business/','/invite.html','/zh/share.html','/unknown/']) assert.equal(api.group(path), null);
  assert.equal(api.group('/zh/pawai/'), 'pawai');
  assert.equal(api.group('/guides/vaccination-papers/'), 'guides');
  assert.equal(api.storeLink(store, 'reddit', null), store);
});

test('Apple links carry the real provider, coarse channel and valid campaign size', () => {
  for (const source of ['instagram','facebook','linkedin','reddit','whatsapp','creator','partner']) {
    for (const group of ['home','pawai','guides','petid','explore','community','press']) {
      const u = new URL(api.storeLink(store, source, group));
      assert.equal(u.searchParams.get('pt'), '128403909');
      assert.equal(u.searchParams.get('mt'), '8');
      assert.ok(u.searchParams.get('ct').length <= 30);
    }
  }
});

test('historical tokens survive ordinary visits and new channels are differentiated', () => {
  assert.equal(new URL(api.storeLink(store+'?pt=128403909&ct=vet-visit-note&mt=8','website','pawai')).searchParams.get('ct'),'vet-visit-note');
  assert.equal(new URL(api.storeLink(store+'?ct=vet-visit-note','reddit','pawai')).searchParams.get('ct'),'pc_rd_pawai');
  assert.equal(new URL(api.storeLink(store,'website','home')).searchParams.get('ct'),'pc_web_home');
});

test('arbitrary values, other apps and lookalike hosts are never attributed', () => {
  assert.equal(api.campaign('owner@example.com','pawai'),null);
  assert.equal(api.campaign('reddit','private record'),null);
  for (const url of ['https://apps.apple.com.example.com/app/id6760605721','https://apps.apple.com/app/id123456','javascript:alert(1)','not a url']) assert.equal(api.storeLink(url,'reddit','pawai'),url);
});

test('browser bridge carries only a bounded source and emits no private address data', () => {
  const events = [];
  const makeLink = (href, kind='') => ({href, classList:{contains:x=>x===kind}, addEventListener:(_,fn)=>{events.push(fn);}});
  const badge = makeLink(store, 'pc-cta');
  const internal = makeLink('https://pawconnectsocial.com/zh/guides/');
  const privateLink = makeLink('https://pawconnectsocial.com/share.html?k=profile&id=public123');
  const banner = {content:''};
  const observed = [];
  const context = {
    URL, CustomEvent:class {constructor(type,init){this.type=type;this.detail=init.detail;}},
    document:{documentElement:{lang:'zh-Hans'},querySelectorAll:q=>q.includes('apps.apple.com')?[badge]:[badge,internal,privateLink],querySelector:()=>banner,addEventListener:()=>{}},
    location:new URL('https://pawconnectsocial.com/zh/pawai/?utm_source=reddit&t=private-token&q=private-health-text'),
    dispatchEvent:e=>observed.push(e)
  };
  context.window = context;
  vm.runInNewContext(fs.readFileSync(require.resolve('../../assets/growth/campaign.js'),'utf8'),context);
  assert.equal(new URL(badge.href).searchParams.get('ct'),'pc_rd_pawai');
  assert.equal(new URL(internal.href).searchParams.get('utm_source'),'reddit');
  assert.equal(new URL(internal.href).searchParams.get('t'),null);
  assert.equal(new URL(internal.href).searchParams.get('q'),null);
  assert.equal(new URL(privateLink.href).searchParams.get('utm_source'),null);
  events[0]();
  assert.deepEqual(JSON.parse(JSON.stringify(observed[0].detail)),{event:'app_store_click',page_group:'pawai',language:'zh',source:'reddit',placement:'header'});
  assert.ok(!JSON.stringify(observed).includes('private'));
  assert.ok(banner.content.includes('ct=pc_rd_pawai'));
});

test('late homepage href changes retain bounded attribution and QA without tagging protected routes', () => {
  const listeners = {};
  const link = {href:'https://pawconnectsocial.com/pawai/'};
  const context = {
    URL,
    document:{documentElement:{lang:'en'},querySelectorAll:q=>q.includes('apps.apple.com')?[]:[link],querySelector:()=>null,addEventListener:(name,fn)=>{listeners[name]=fn;}},
    location:new URL('https://pawconnectsocial.com/?utm_source=reddit&utm_campaign=pawai_visit&pc_qa=1&q=private-text'),
    dispatchEvent:()=>{}
  };
  context.window=context;
  vm.runInNewContext(fs.readFileSync(require.resolve('../../assets/growth/campaign.js'),'utf8'),context);
  // Mirrors home.js resetting a localized href after initial propagation.
  link.href='https://pawconnectsocial.com/zh/pawai/';
  listeners.click({target:{closest:()=>link}});
  assert.equal(new URL(link.href).searchParams.get('utm_source'),'reddit');
  assert.equal(new URL(link.href).searchParams.get('utm_campaign'),'pawai_visit');
  assert.equal(new URL(link.href).searchParams.get('pc_qa'),'1');
  assert.equal(new URL(link.href).searchParams.get('q'),null);
  link.href='https://pawconnectsocial.com/guides/messages/';
  listeners.auxclick({target:{closest:()=>link}});
  assert.equal(new URL(link.href).searchParams.get('pc_qa'),'1');
  for (const href of ['https://pawconnectsocial.com/recovery.html?t=private','https://example.com/pawai/','https://pawconnectsocial.com/?q=hello#pawai']) {
    link.href=href;
    listeners.click({target:{closest:()=>link}});
    assert.equal(link.href,href);
  }
});

test('validation survives navigation and holds Apple clicks without changing ordinary visits',()=>{
  for(const qa of ['validate','1',null]) {
    const listeners={},events=[],banner={content:''};
    const badge={href:store,classList:{contains:()=>false},addEventListener:(name,fn)=>{badge[name]=fn;}};
    const link={href:'https://pawconnectsocial.com/zh/pawai/'};
    const context={URL,CustomEvent:class{constructor(type,init){this.type=type;this.detail=init.detail;}},
      document:{documentElement:{lang:'en'},querySelectorAll:q=>q.includes('apps.apple.com')?[badge]:[badge,link],querySelector:()=>banner,addEventListener:(name,fn)=>{listeners[name]=fn;}},
      location:new URL('https://pawconnectsocial.com/pawai/'+(qa?'?pc_qa='+qa:'')),dispatchEvent:e=>events.push(e)};
    context.window=context;
    vm.runInNewContext(fs.readFileSync(require.resolve('../../assets/growth/campaign.js'),'utf8'),context);
    assert.equal(new URL(link.href).searchParams.get('pc_qa'),qa);
    let held=0;
    for(const name of ['click','auxclick']) listeners[name]?.({target:{closest:()=>badge},preventDefault:()=>held++});
    badge.click();
    assert.equal(held,qa==='validate'?2:0);
    assert.equal(events[0].detail.event,'app_store_click');
    if(qa==='validate') assert.equal(banner.content,'');
    else assert.ok(banner.content.includes('app-id=6760605721'));
  }
});
