"use strict";
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../../assets/growth/analytics.js'),'utf8');
function browser({choice=null,gpc=false,dnt=null,url='https://pawconnectsocial.com/pawai/?utm_source=reddit&utm_campaign=pawai_visit&q=private-question&t=private-token'}={}) {
  const scripts=[],panels=[],listeners={},docListeners={},cookies=[];
  const values=new Map(choice?[['pc-web-analytics-v1',choice]]:[]);
  function element(tag){
    const handlers={};
    return {tagName:tag.toUpperCase(),hidden:false,handlers,attrs:{},buttons:{},
      setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){handlers[k]=fn;},
      querySelector(q){if(q.includes('allow')&&gpc)return null;return this.buttons[q]??=(element('button'));},
      set innerHTML(value){this.html=value;},get innerHTML(){return this.html;}};
  }
  const doc={currentScript:{dataset:{measurementId:'G-F15PR6R1BE'}},documentElement:{lang:'en'},
    title:'PawAI | PawConnect',referrer:'https://www.google.com/search?q=private-referrer-query',
    head:{appendChild:e=>scripts.push(e)},body:{appendChild:e=>panels.push(e)},
    createElement:element,querySelector:q=>q.includes('canonical')?{href:'https://pawconnectsocial.com/pawai/'}:null,
    querySelectorAll:()=>[],addEventListener:(name,fn)=>{docListeners[name]=fn;}};
  Object.defineProperty(doc,'cookie',{get:()=>'',set:x=>cookies.push(x)});
  const win={location:new URL(url),navigator:{globalPrivacyControl:gpc,doNotTrack:dnt},localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)},addEventListener:(name,fn)=>{listeners[name]=fn;}};
  vm.runInNewContext(code,{window:win,document:doc,URL,Date,WeakSet});
  return {win,doc,scripts,panels,listeners,docListeners,values,cookies,commands:()=>Array.from(win.dataLayer||[],x=>Array.from(x))};
}

test('a new visitor gets a real choice and no Google request',()=>{
  const b=browser();
  assert.equal(b.scripts.length,0);
  assert.equal(b.panels.length,1);
  assert.equal(b.win['ga-disable-G-F15PR6R1BE'],true);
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
