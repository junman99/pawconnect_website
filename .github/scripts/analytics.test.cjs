"use strict";
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../../assets/growth/analytics.js'),'utf8');
function browser({choice=null,validationChoice=null,validationId='G-XVCPPQ4RJB',trafficChoice=null,trafficToken='',trafficGate='https://pawconnect-traffic-gate.example.workers.dev/',collect=true,gateFailure=false,referrer='https://www.google.com/search?q=private-referrer-query',cookieValue='',gpc=false,dnt=null,url='https://pawconnectsocial.com/pawai/?analytics=settings&utm_source=reddit&utm_campaign=pawai_visit&q=private-question&t=private-token'}={}) {
  const scripts=[],panels=[],listeners={},docListeners={},cookies=[];
  const trafficRequests=[];
  const values=new Map(choice?[['pc-web-analytics-v1',choice]]:[]);
  if(validationChoice) values.set('pc-web-analytics-validation-v1',validationChoice);
  if(trafficChoice) values.set('pc-web-traffic-v1',trafficChoice);
  function element(tag){
    const handlers={};
    return {tagName:tag.toUpperCase(),hidden:false,handlers,attrs:{},buttons:{},
      setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){handlers[k]=fn;},
      querySelector(q){if(q.includes('allow')&&gpc)return null;return this.buttons[q]??=(element('button'));},
      set innerHTML(value){this.html=value;},get innerHTML(){return this.html;}};
  }
  const doc={currentScript:{dataset:{measurementId:'G-F15PR6R1BE',validationMeasurementId:validationId,trafficToken,trafficGate}},documentElement:{lang:'en'},
    title:'PawAI | PawConnect',referrer,
    head:{appendChild:e=>scripts.push(e)},body:{appendChild:e=>panels.push(e)},
    createElement:element,querySelector:q=>q.includes('canonical')?{href:'https://pawconnectsocial.com/pawai/'}:null,
    querySelectorAll:()=>[],addEventListener:(name,fn)=>{docListeners[name]=fn;}};
  Object.defineProperty(doc,'cookie',{get:()=>cookieValue,set:x=>cookies.push(x)});
  const win={location:new URL(url),navigator:{globalPrivacyControl:gpc,doNotTrack:dnt},localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)},addEventListener:(name,fn)=>{listeners[name]=fn;}};
  win.fetch=(url,options)=>{
    trafficRequests.push({url,options});
    return gateFailure ? Promise.reject(new Error('unavailable')) : Promise.resolve({ok:true,json:()=>Promise.resolve({collect})});
  };
  vm.runInNewContext(code,{window:win,document:doc,URL,Date,WeakSet});
  return {win,doc,scripts,panels,listeners,docListeners,values,cookies,trafficRequests,commands:()=>Array.from(win.dataLayer||[],x=>Array.from(x))};
}

const trafficToken='0123456789abcdef0123456789abcdef';
const settled=()=>new Promise(resolve=>setImmediate(resolve));

test('a permitted new visit loads only the cookieless beacon, without a prompt or identifier storage',async()=>{
  const b=browser({trafficToken,url:'https://pawconnectsocial.com/pawai/?utm_source=reddit'});
  await settled();
  assert.equal(b.panels.length,0);
  assert.equal(b.scripts.length,1);
  assert.equal(b.scripts[0].src,'https://static.cloudflareinsights.com/beacon.min.js');
  assert.equal(b.scripts[0].type,'module');
  assert.deepEqual(JSON.parse(b.scripts[0].attrs['data-cf-beacon']),{token:trafficToken,spa:false});
  assert.equal(b.trafficRequests.length,1);
  assert.equal(b.trafficRequests[0].options.credentials,'omit');
  assert.equal(b.trafficRequests[0].options.referrerPolicy,'origin');
  assert.ok(!JSON.stringify(b.trafficRequests).includes('private-'));
  assert.equal(b.values.size,0);
  assert.equal(b.cookies.length,0);
  assert.equal(b.commands().length,0);
});

test('excluded, unavailable and unconfigured gates never bootstrap aggregate measurement',async()=>{
  for(const args of [{collect:false},{gateFailure:true},{trafficGate:'https://other.example/'},{trafficToken:''}]) {
    const b=browser({trafficToken,url:'https://pawconnectsocial.com/pawai/',...args});
    await settled();
    assert.equal(b.scripts.length,0);
  }
});

test('aggregate counts respect opt-out, privacy signals, preferences, all QA modes and private referrers',async()=>{
  for(const args of [{trafficChoice:'deny'},{gpc:true},{dnt:'1'},{url:'https://pawconnectsocial.com/?analytics=settings'},
    {url:'https://pawconnectsocial.com/?pc_qa=1'},{url:'https://pawconnectsocial.com/?pc_qa=validate'},
    {referrer:'https://pawconnectsocial.com/recovery.html?t=private-token'},
    {url:'https://pawconnectsocial.com/share.html?id=private-id'}]) {
    const b=browser({trafficToken,url:'https://pawconnectsocial.com/pawai/',...args});
    await settled();
    assert.equal(b.trafficRequests.length,0);
    assert.equal(b.scripts.length,0);
  }
});

test('the basic-count preference is independent of detailed GA4 consent',async()=>{
  const b=browser({trafficToken,choice:'allow'});
  const control=b.panels[0].querySelector('[data-traffic-choice]');
  assert.equal(control.checked,true);
  control.checked=false;
  control.handlers.change();
  assert.equal(b.values.get('pc-web-traffic-v1'),'deny');
  assert.equal(b.values.get('pc-web-analytics-v1'),'allow');
  const next=browser({trafficToken,trafficChoice:'deny',url:'https://pawconnectsocial.com/'});
  await settled();
  assert.equal(next.trafficRequests.length,0);
});

test('an earlier analytics refusal remains off until basic counts are explicitly chosen',async()=>{
  const prior=browser({trafficToken,choice:'deny',url:'https://pawconnectsocial.com/'});
  await settled();
  assert.equal(prior.trafficRequests.length,0);
  const preferences=browser({trafficToken,choice:'deny'});
  const control=preferences.panels[0].querySelector('[data-traffic-choice]');
  assert.equal(control.checked,false);
  control.checked=true;
  control.handlers.change();
  preferences.panels[0].querySelector('[data-choice="deny"]').handlers.click();
  assert.equal(preferences.values.get('pc-web-traffic-v1'),'allow');
  assert.equal(preferences.values.get('pc-web-analytics-v1'),'deny');
  const next=browser({trafficToken,trafficChoice:'allow',choice:'deny',url:'https://pawconnectsocial.com/'});
  await settled();
  assert.equal(next.scripts[0].src,'https://static.cloudflareinsights.com/beacon.min.js');
  assert.equal(next.commands().length,0);
});

test('an opt-out while eligibility is pending prevents beacon loading',async()=>{
  const b=browser({trafficToken,url:'https://pawconnectsocial.com/'});
  b.listeners.storage({key:'pc-web-traffic-v1',newValue:'deny'});
  await settled();
  assert.equal(b.trafficRequests.length,1);
  assert.equal(b.scripts.length,0);
});

test('a new visitor sees no unsolicited prompt and makes no Google request',()=>{
  const b=browser({url:'https://pawconnectsocial.com/pawai/'});
  assert.equal(b.scripts.length,0);
  assert.equal(b.panels.length,0);
  assert.equal(b.win['ga-disable-G-F15PR6R1BE'],true);
});

test('Privacy still opens a real detailed analytics choice for a new visitor',()=>{
  const b=browser();
  assert.equal(b.scripts.length,0);
  assert.equal(b.panels.length,1);
  assert.ok(b.panels[0].html.includes('No thanks'));
});

test('an explicit allow loads exactly one real tag, with sanitized context',()=>{
  const b=browser();
  b.panels[0].querySelector('[data-choice="allow"]').handlers.click();
  assert.equal(b.scripts.length,1);
  assert.equal(b.scripts[0].src,'https://www.googletagmanager.com/gtag/js?id=G-F15PR6R1BE');
  const commands=b.commands();
  const config=commands.find(c=>c[0]==='config')[2];
  assert.equal(config.send_page_view,false);
  assert.equal(config.allow_google_signals,false);
  assert.equal(config.allow_ad_personalization_signals,false);
  assert.equal(config.page_location,'https://pawconnectsocial.com/pawai/');
  assert.equal(config.page_referrer,'https://www.google.com/');
  assert.equal(config.campaign_source,'reddit');
  assert.equal(config.campaign_name,'pawai_visit');
  assert.ok(!JSON.stringify(commands).includes('private-'));
  assert.equal(commands.filter(c=>c[0]==='event'&&c[1]==='page_view').length,1);
});

test('an event cannot smuggle content through the attribution bridge',()=>{
  const b=browser({choice:'allow'});
  b.listeners['pawconnect:marketing']({detail:{event:'app_store_click',placement:'header',question:'private-question',href:'private-url',source:'private-owner'}});
  const sent=b.commands().find(c=>c[0]==='event'&&c[1]==='app_store_click');
  assert.equal(sent[2].placement,'header');
  assert.equal(sent[2].marketing_source,'reddit');
  assert.ok(!JSON.stringify(b.commands()).includes('private-'));
  const count=b.commands().length;
  b.listeners['pawconnect:marketing']({detail:{event:'app_store_click',placement:'private-text'}});
  assert.equal(b.commands().length,count);
});

test('refusal stops collection; the stored preference is only a choice',()=>{
  const b=browser();
  b.panels[0].querySelector('[data-choice="deny"]').handlers.click();
  assert.equal(b.scripts.length,0);
  assert.equal(b.values.get('pc-web-analytics-v1'),'deny');
  assert.equal(b.panels[0].hidden,true);
});

test('browser privacy signals and QA visits override an old allow',()=>{
  for(const args of [{gpc:true},{dnt:'1'},{url:'https://pawconnectsocial.com/pawai/?pc_qa=1'}]) {
    const b=browser({choice:'allow',...args});
    assert.equal(b.scripts.length,0);
    assert.equal(b.win['ga-disable-G-F15PR6R1BE'],true);
  }
});

test('protected pages and local previews never bootstrap analytics',()=>{
  for(const path of ['https://pawconnectsocial.com/recovery.html?t=secret','https://pawconnectsocial.com/share.html?k=pet&id=secret','https://pawconnectsocial.com/business/','https://pawconnectsocial.com/privacy.html','http://localhost:8765/pawai/']) {
    const b=browser({choice:'allow',url:path});
    assert.equal(b.scripts.length,0);
    assert.equal(b.panels.length,0);
  }
});

test('a remembered refusal can be reopened and changed without a new page view duplicate',()=>{
  const b=browser({choice:'deny',url:'https://pawconnectsocial.com/pawai/?analytics=settings'});
  assert.equal(b.panels.length,1);
  b.panels[0].querySelector('[data-choice="allow"]').handlers.click();
  b.panels[0].querySelector('[data-choice="allow"]').handlers.click();
  assert.equal(b.scripts.length,1);
  assert.equal(b.commands().filter(c=>c[0]==='event'&&c[1]==='page_view').length,1);
  b.panels[0].querySelector('[data-choice="deny"]').handlers.click();
  assert.equal(b.win['ga-disable-G-F15PR6R1BE'],true);
  assert.equal(b.values.get('pc-web-analytics-v1'),'deny');
});

test('validation requires its own consent and routes every event only to its QA stream',()=>{
  const b=browser({choice:'allow',url:'https://pawconnectsocial.com/pawai/?pc_qa=validate&utm_source=reddit&q=private-text'});
  assert.equal(b.scripts.length,0);
  assert.equal(b.panels.length,1);
  b.panels[0].querySelector('[data-choice="allow"]').handlers.click();
  assert.equal(b.scripts[0].src,'https://www.googletagmanager.com/gtag/js?id=G-XVCPPQ4RJB');
  assert.equal(b.win['ga-disable-G-F15PR6R1BE'],true);
  const config=b.commands().find(c=>c[0]==='config');
  assert.equal(config[1],'G-XVCPPQ4RJB');
  assert.equal(config[2].debug_mode,true);
  assert.equal(config[2].cookie_prefix,'pc_qa');
  assert.equal(config[2].cookie_expires,3600);
  assert.equal(config[2].page_referrer,'');
  assert.equal(config[2].campaign_source,'validation');
  b.listeners['pawconnect:marketing']({detail:{event:'app_store_click',placement:'header'}});
  for(const c of b.commands().filter(c=>c[0]==='event')) {
    assert.equal(c[2].send_to,'G-XVCPPQ4RJB');
    assert.equal(c[2].validation_mode,'consent_events');
    assert.equal(c[2].debug_mode,true);
  }
  assert.equal(b.values.get('pc-web-analytics-v1'),'allow');
  assert.equal(b.values.get('pc-web-analytics-validation-v1'),'allow');
  assert.ok(!JSON.stringify(b.commands()).includes('private-'));
});

test('validation fails closed on missing/shared configuration and respects browser privacy',()=>{
  for(const validationId of ['', 'invalid', 'G-F15PR6R1BE']) {
    const b=browser({choice:'allow',validationChoice:'allow',validationId,url:'https://pawconnectsocial.com/pawai/?pc_qa=validate'});
    assert.equal(b.scripts.length,0);
    assert.equal(b.commands().length,0);
  }
  for(const privacy of [{gpc:true},{dnt:'1'}]) {
    const b=browser({...privacy,validationChoice:'allow',url:'https://pawconnectsocial.com/pawai/?pc_qa=validate'});
    assert.equal(b.scripts.length,0);
  }
});

test('validation withdrawal clears its cookies and choice without changing production consent',()=>{
  const b=browser({choice:'allow',validationChoice:'allow',cookieValue:'_ga=production; pc_qa_ga=test; pc_qa_ga_XVCPPQ4RJB=test',url:'https://pawconnectsocial.com/pawai/?pc_qa=validate&analytics=settings'});
  b.panels[0].querySelector('[data-choice="deny"]').handlers.click();
  assert.equal(b.win['ga-disable-G-XVCPPQ4RJB'],true);
  assert.equal(b.values.get('pc-web-analytics-v1'),'allow');
  assert.equal(b.values.get('pc-web-analytics-validation-v1'),'deny');
  assert.ok(b.cookies.length>0);
  assert.ok(b.cookies.every(c=>c.startsWith('pc_qa_ga')));
});

test('a direct preferences URL remains usable after a previous allow',()=>{
  const b=browser({choice:'allow',url:'https://pawconnectsocial.com/pawai/?analytics=settings'});
  assert.equal(b.panels.length,1);
  b.panels[0].querySelector('[data-choice="deny"]').handlers.click();
  assert.equal(b.win['ga-disable-G-F15PR6R1BE'],true);
});

test('cross-tab withdrawals stop collection and remain isolated from QA consent',()=>{
  const b=browser({choice:'allow'});
  const before=b.commands().length;
  b.listeners.storage({key:'pc-web-analytics-validation-v1',newValue:'deny'});
  assert.equal(b.commands().length,before);
  assert.equal(b.win['ga-disable-G-F15PR6R1BE'],false);
  b.listeners.storage({key:'pc-web-analytics-v1',newValue:'deny'});
  assert.equal(b.win['ga-disable-G-F15PR6R1BE'],true);
  const after=b.commands().length;
  b.listeners['pawconnect:marketing']({detail:{event:'app_store_click',placement:'header'}});
  assert.equal(b.commands().length,after);
  b.listeners.storage({key:'pc-web-analytics-v1',newValue:'allow'});
  assert.equal(b.win['ga-disable-G-F15PR6R1BE'],false);
  assert.equal(b.commands().filter(c=>c[0]==='event'&&c[1]==='page_view').length,1);
});
