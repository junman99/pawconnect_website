import {answers} from './answers.js';

// Page words in Simplified Chinese. App recordings and screens stay in English in both languages; only the page's own words change.
const zh = {
  community:'社区',explore:'探索',store:'获取应用',download:'下载 iPhone 版',
  heroTitle:'和毛孩子的每一天，',heroAccent:'都在这里。',heroLead:"把兽医报告、体重和提醒放在一起。问 PawAI，回看宠物的照护记录。",
  dayKicker:'Biscuit 和 Mochi 的一天',dayTitle:'一个应用，陪它们一整天。',dayIntro:'从清晨散步到睡前的最后一段视频，它们需要的都在这里。',
  day1t:'早上散步',day1:'开始散步，PawConnect 会边走边画出路线，记下距离、时间和配速。',dayB1t:'散步已保存',dayB1:'235 米 · 3 分钟',dayN1:'应用内录屏，已加速',
  day2t:'准时的提醒',day2:'每只宠物的用药、疫苗和看兽医提醒，照顾它们的每个人都能收到。',dayB2t:'提醒',dayB2:'Mochi：与 Lim 医生复诊',
  day3t:'称体重',day3:'几秒钟就能记一次体重，趋势一目了然，慢慢的变化也不会错过。',dayB3t:'11.2 公斤',dayB3:'比上次少 0.1 公斤',
  day4t:'问问 PawAI',day4:'问照护问题、发照片或兽医报告，PawAI 会根据宠物自己的记录来回答。',dayB4t:'PawAI',dayB4:'请联系你的兽医',
  day5t:'Zoomies',day5:'看看朋友和你关注的宠物发的短视频。',dayB5t:'Zoomies',dayB5:'宠物短视频',dayN5:'应用内录屏',
  day6t:'明天的事，已安排好',day6:'每只宠物的主页都显示接下来要做的事、最新体重、健康记录和活动。',dayB6t:'接下来',dayB6:'与 Lim 医生复诊',
  dayNote:'PawConnect 2.1 的应用截图和录屏，使用演示数据。',
  aiTitle:'看懂宠物的照护记录。',aiIntro:'Mochi 的兽医报告、体重记录和复诊提醒都保存在一起。看看 PawAI 如何结合这些记录回答问题。',
  weightDate1:'11 月 12 日',weightDate2:'11 月 19 日',weightDate3:'11 月 26 日',fileTitle:'Mochi 的照护记录',reportCaption:'兽医报告',weightCaption:'三次体重记录',recheckDate:'12 月 3 日 · 10:00',recheck:'复诊提醒',
  questionTitle:'试试这两个问题',recordedLabel:'PawAI 的回复实录',demoNote:'PawAI 可能出错，如有健康疑虑请咨询兽医。',
  fullCase:'查看 Mochi 的完整示例',vetVideoLabel:'PawAI 在应用中的演示',vetCaption:'应用内录屏，输入问题时加速播放',
  communityTitle:'和毛孩子的美好瞬间。',communityIntro:'关注喜欢的宠物，分享散步路线，把相册里的日常也分享给宠友。',
  moments:'瞬间',momentsCaption:'照片、故事和爪印',zoomCaption:'宠物短视频',walks:'散步',walkCaption:'GPS 路线、照片与分享',footage:'真实应用截图和录屏，使用演示账号。',
  idTitle:'在项圈上，留一条回家的路。',idIntro:'拾获者扫码后，就能看到你选择公开的资料。他们无需安装应用也能联系你。',
  idStep1:'开启宠物 ID，打印二维码标签。',idStep2:'捡到 Biscuit 的人用手机相机扫一扫。',idStep3:'标签被扫描时，你会收到通知。',scanButton:'扫一扫标签',scanHint:'在电脑上看？用手机相机扫一扫屏幕上的标签，看看捡到宠物的人会看到什么。',
  finderSample:'找回页面示例',finderStatus:'Biscuit 走失了',finderMeta:'彭布罗克威尔士柯基犬 · 红白色',finderText:'如果你看到了 Biscuit，可以在找回页面留言给主人。',
  finderContact:'给主人留言',finderResult:'这是示例。真实标签会显示主人开启的联系方式。',alertTitle:'宠物 ID',alertText:'Biscuit 的标签刚刚被扫描。',
  exploreTitle:'找到宠物需要的去处。',exploreIntro:'查找公园、兽医和美容店等地点。可以先收藏，需要时再打开路线指引。',
  parks:'公园',vets:'兽医',groomers:'宠物美容',messages:'消息',messagesDesc:'一对一聊天，或约上群友去散步。',shopDesc:'浏览宠物用品，在 Shopee 打开商品。',
  about:'关于 PawConnect',founderTitle:'为养宠日常而做。',founderQuote:'“做 PawConnect 的初衷很简单：让养宠生活更轻松、更智能，也让宠友更容易联系。”',
  founderRole:'创作者与开发者',founderVideo:'观看创作者介绍',made2:'在新加坡开发',
  faqLabel:'常见问题',faqTitle:'你可能想知道。',
  faq1:'PawConnect 只适合猫和狗吗？',faq1a:'你也可以为兔子、鸟、仓鼠等其他宠物建立档案。',
  faq2:'PawAI 能代替兽医吗？',faq2a:'PawAI 可以提供一般信息，帮你理解保存的记录。诊断、治疗或遇到紧急状况时，请联系兽医。',
  faq3:'拾获者需要安装应用吗？',faq3a:'扫描标签会在浏览器打开找回页面。拾获者只会看到你选择分享的资料。',
  faq4:'在哪里可以获得帮助？',support:'访问 PawConnect 支持',
  lastTitle:'iPhone 免费下载，今天就添加你的毛孩子。',qrCaption:'扫码下载',heroQr:'或用 iPhone 相机扫码',footerSupport:'支持',privacy:'隐私政策',terms:'使用条款',made:'在新加坡开发。',credits:'3D 模型：Quaternius（CC0）；猫咪模型：J-Toastie、elkiotbear、Hiroyuki Kajiwara（CC BY 3.0，来自 Poly Pizza）。'
};
const en = {heroTitle:'Life with your pet,',heroAccent:'in one place.',vetVideoLabel:'PawAI in the iPhone app'};
const places = {
  en:{parks:'Find dog parks and view their locations.',vets:'Look up veterinary clinics and open directions.',groomers:'Find nearby groomers and view their details.'},
  zh:{parks:'查找狗公园并查看位置。',vets:'查找兽医诊所并打开路线指引。',groomers:'查找附近的宠物美容店并查看详情。'}
};
const original = new Map([...document.querySelectorAll('[data-home]')].map(element=>[element,element.textContent]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let language = 'en';

// ---------- PawAI: questions, the records each reply used, and lines from those records to the phone ----------
const questionList = document.querySelector('#question-list');
const answerText = document.querySelector('#answer-text');
const files = ['report','weight','reminder'].map(key=>[key,document.querySelector('#example-'+key)]);
const aiStage = document.querySelector('#ai-stage');
const links = document.querySelector('#ai-links');
let question = 0;
let stepTimers = [];
function drawLinks(){
  const stage=aiStage.getBoundingClientRect();
  const phone=aiStage.querySelector('.ai-phone .phone').getBoundingClientRect();
  links.setAttribute('viewBox',`0 0 ${stage.width} ${stage.height}`);
  const wide=stage.width>=1000;
  links.replaceChildren(...files.filter(([,element])=>element.classList.contains('active')&&wide).map(([,element])=>{
    const r=element.getBoundingClientRect();
    const x1=r.right-stage.left, y1=r.top+r.height/2-stage.top, x2=phone.left-stage.left+4, y2=phone.top+phone.height*.42-stage.top;
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',`M${x1} ${y1}C${x1+(x2-x1)*.55} ${y1},${x2-(x2-x1)*.45} ${y2},${x2} ${y2}`);
    path.setAttribute('pathLength','1');
    return path;
  }));
}
function showAnswer(animate) {
  for (const timer of stepTimers) clearTimeout(timer);
  stepTimers=[];
  const item=answers[language][question];
  for (const [index,button] of [...questionList.children].entries()) button.setAttribute('aria-pressed',String(index===question));
  for (const [key,element] of files) element.classList.toggle('active',!animate&&item.records.includes(key));
  if (!animate||reduced.matches) {
    for (const [key,element] of files) element.classList.toggle('active',item.records.includes(key));
    answerText.textContent = item.answer;
    answerText.classList.remove('is-waiting');
    drawLinks();
    return;
  }
  answerText.classList.add('is-waiting');
  answerText.textContent = language==='en'?'Reading Mochi’s records…':'正在查看 Mochi 的记录…';
  drawLinks();
  for (const [index,key] of item.records.entries()) {
    const element=files.find(([name])=>name===key)[1];
    stepTimers.push(setTimeout(()=>{element.classList.add('active');drawLinks();},index*260));
  }
  stepTimers.push(setTimeout(()=>{answerText.textContent=item.answer;answerText.classList.remove('is-waiting');},item.records.length*260+350));
}
questionList.replaceChildren();
for (const [index] of answers.en.entries()) {
  const button=document.createElement('button');
  button.type='button';
  button.setAttribute('aria-controls','recorded-answer');
  button.addEventListener('click',()=>{question=index;showAnswer(true);});
  questionList.append(button);
}
new ResizeObserver(drawLinks).observe(aiStage);

// ---------- A day with Biscuit and Mochi ----------
// Wide screens: the phone stays put and the step in the middle of the screen chooses what it shows.
// Phones: the steps are a sideways story (swipe, the time rail or the arrows), one step at a time.
const daySteps=[...document.querySelectorAll('#day-steps li')];
const dayTrack=document.querySelector('#day-steps');
const narrow=matchMedia('(max-width:760px)');
let dayIndex=0, dayVisible=false;
function syncDayVideos(){
  for(const video of document.querySelectorAll('.day .day-video')){
    const shown=Number(video.dataset.step)===dayIndex&&dayVisible&&(narrow.matches?!!video.closest('#day-steps'):!!video.closest('.day-phone'));
    if(shown){
      if(!video.src)video.src=video.dataset.src;
      if(video.paused&&!reduced.matches)video.play().catch(()=>{});
    }else if(!video.paused)video.pause();
  }
}
function setDay(index){
  dayIndex=Math.max(0,Math.min(daySteps.length-1,index));
  for(const el of document.querySelectorAll('.day [data-step]'))el.classList.toggle('is-on',Number(el.dataset.step)===dayIndex);
  for(const chip of document.querySelectorAll('#day-rail button'))chip.toggleAttribute('aria-current',Number(chip.dataset.goto)===dayIndex);
  document.querySelector('#day-count').textContent=(dayIndex+1)+' / '+daySteps.length;
  syncDayVideos();
}
function goDay(index){
  index=Math.max(0,Math.min(daySteps.length-1,index));
  if(narrow.matches)daySteps[index].scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'nearest',inline:'center'});
  setDay(index);
}
for(const chip of document.querySelectorAll('#day-rail button'))chip.addEventListener('click',()=>goDay(Number(chip.dataset.goto)));
document.querySelector('#day-prev').addEventListener('click',()=>goDay(dayIndex-1));
document.querySelector('#day-next').addEventListener('click',()=>goDay(dayIndex+1));
dayTrack.addEventListener('keydown',event=>{if(event.key==='ArrowRight')goDay(dayIndex+1);if(event.key==='ArrowLeft')goDay(dayIndex-1);});
if('IntersectionObserver' in window){
  const tall=new IntersectionObserver(entries=>{if(narrow.matches)return;for(const entry of entries)if(entry.isIntersecting)setDay(Number(entry.target.dataset.step));},{rootMargin:'-45% 0px -45% 0px'});
  const wide=new IntersectionObserver(entries=>{if(!narrow.matches)return;for(const entry of entries)if(entry.isIntersecting)setDay(Number(entry.target.dataset.step));},{root:dayTrack,threshold:.6});
  for(const step of daySteps){tall.observe(step);wide.observe(step);}
  new IntersectionObserver(([entry])=>{dayVisible=entry.isIntersecting;syncDayVideos();},{threshold:.15}).observe(document.querySelector('#day'));
}
narrow.addEventListener('change',()=>setDay(dayIndex));

// ---------- Community: three real screens, one at a time ----------
// On phones the picture a button changes sits below the buttons: bring it into view, or the tap looks like it did nothing.
function reveal(stage){
  if(!narrow.matches||!stage)return;
  const r=stage.getBoundingClientRect(),seen=Math.min(r.bottom,innerHeight)-Math.max(r.top,0);
  if(seen<Math.min(r.height,innerHeight)*.6)stage.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'center'});
}
const communityTabs=[...document.querySelectorAll('#community-tabs button')];
for(const tab of communityTabs)tab.addEventListener('click',()=>{
  for(const other of communityTabs)other.setAttribute('aria-pressed',String(other===tab));
  for(const shot of document.querySelectorAll('.community-phone [data-shot]')){
    const on=shot.dataset.shot===tab.dataset.shot;
    shot.classList.toggle('is-on',on);
    if(shot.tagName==='VIDEO'){
      if(on){if(!shot.src)shot.src=shot.dataset.src;if(!reduced.matches)shot.play().catch(()=>{});}
      else shot.pause();
    }
  }
  reveal(document.querySelector('.community-stage'));
});

// ---------- Pet ID: scanning the tag opens the sample recovery page and the owner's alert ----------
const scanStage=document.querySelector('#scan-stage');
function scan(){
  scanStage.classList.remove('is-scanned');
  scanStage.classList.add('is-scanning');
  window.dispatchEvent(new Event('pawconnect:scan'));
  setTimeout(()=>{scanStage.classList.remove('is-scanning');scanStage.classList.add('is-scanned');},reduced.matches?0:1300);
}
document.querySelector('#scan-tag').addEventListener('click',()=>{scan();reveal(scanStage);});
document.querySelector('#demo-contact').addEventListener('click',()=>{document.querySelector('#finder-result').hidden=false;});
if('IntersectionObserver' in window){
  const once=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){scan();once.disconnect();}},{threshold:.3});
  once.observe(scanStage);
}

// ---------- Explore ----------
const preview = document.querySelector('#place-preview');
const placeButtons = [...document.querySelectorAll('[data-place]')];
let place = 'parks';
function showPlace() {
  const image='/assets/home/screens/explore-'+place+'.webp';
  if (preview.getAttribute('src')!==image) preview.src=image;
  document.querySelector('#place-description').textContent=places[language][place];
  for(const button of placeButtons) button.setAttribute('aria-pressed',String(button.dataset.place===place));
  for(const pin of document.querySelectorAll('.pin'))pin.classList.toggle('is-on',pin.dataset.kind===place);
  window.dispatchEvent(new CustomEvent('pawconnect:place',{detail:place}));
}
for(const button of placeButtons)button.addEventListener('click',()=>{place=button.dataset.place;showPlace();reveal(document.querySelector('.map-stage'));});

// ---------- Founder introduction: plays in place of the portrait ----------
const intro=document.querySelector('#intro-video');
document.querySelector('#play-intro').addEventListener('click',()=>{
  if(!intro.poster)intro.poster=intro.dataset.poster;
  intro.hidden=false;
  document.querySelector('#founder-photo').hidden=true;
  document.querySelector('#play-intro').hidden=true;
  intro.play().catch(()=>{});
  intro.focus();
});

// ---------- App recordings ----------
// They play on their own while on screen, without the browser's controls; a small button pauses them. With reduced motion they wait.
const loops=[...document.querySelectorAll('.loop-video')];
const userPaused=new Set();
function toggleLabel(video){
  const button=video.parentElement.querySelector('.media-toggle');
  const paused=video.paused;
  button.setAttribute('aria-label',paused?(language==='zh'?'播放视频':'Play video'):(language==='zh'?'暂停视频':'Pause video'));
  button.classList.toggle('is-paused',paused);
}
function prime(video){
  if(video.dataset.poster&&!video.poster)video.poster=video.dataset.poster;
  if(video.preload==='none')video.preload='auto';
}
for(const video of loops){
  const button=video.parentElement.querySelector('.media-toggle');
  button.addEventListener('click',()=>{
    if(video.paused){userPaused.delete(video);video.play().catch(()=>{});}
    else{userPaused.add(video);video.pause();}
  });
  video.addEventListener('play',()=>toggleLabel(video));
  video.addEventListener('pause',()=>toggleLabel(video));
  toggleLabel(video);
}
if('IntersectionObserver' in window){
  const near=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){prime(entry.target);near.unobserve(entry.target);}},{rootMargin:'900px 0px'});
  const watcher=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const video=entry.target;
      if(entry.isIntersecting){prime(video);if(!reduced.matches&&!userPaused.has(video))video.play().catch(()=>{});}
      else if(!video.paused)video.pause();
    }
  },{threshold:.5});
  for(const video of loops){near.observe(video);watcher.observe(video);}
}else for(const video of loops)prime(video);

function setVideos() {
  const locale=language==='zh'?'zh-Hans':'en';
  const sources={vet:'/assets/home/pawai-vet-en.mp4',founder:'/assets/home/pawconnect_intro'+(language==='zh'?'.zh-Hans':'')+'.mp4'};
  for(const video of document.querySelectorAll('[data-video]')){
    const source=sources[video.dataset.video];
    if(video.getAttribute('src')!==source)video.src=source;
    const key=video.dataset.videoLabel;
    video.setAttribute('aria-label',language==='zh'?zh[key]:(en[key]||'Founder introduction'));
  }
  const track=document.querySelector('#intro-track');
  track.src='/assets/home/pawconnect_intro.'+locale+'.vtt';
  track.srclang=locale;
  track.label=language==='zh'?'简体中文':'English';
}

function applyLanguage() {
  language=document.documentElement.lang==='zh-Hans'?'zh':'en';
  for(const [element,originalText] of original){
    if(element.id==='hero-title'){
      element.replaceChildren(document.createTextNode(language==='zh'?zh.heroTitle:en.heroTitle));
      const accent=document.createElement('span');
      accent.textContent=language==='zh'?zh.heroAccent:en.heroAccent;
      element.append(accent);
    }else element.textContent=language==='zh'?zh[element.dataset.home]||originalText:originalText;
  }
  for(const [index,button] of [...questionList.children].entries())button.textContent=answers[language][index].question;
  const prefix=''+(language==='zh'?'/zh':'');
  document.querySelector('#pawai-story').href=prefix+'/pawai/';
  document.querySelector('#messages-link').href=prefix+'/guides/messages/';
  document.querySelector('#shop-link').href=prefix+'/guides/pawshop/';
  document.querySelector('#support-link').href=prefix+'/support.html';
  for(const element of document.querySelectorAll('.site-footer [data-home]')){
    const key=element.dataset.home;
    if(key==='privacy'||key==='terms')element.href=prefix+'/'+key+'.html';
    if(key==='footerSupport')element.href=prefix+'/support.html';
  }
  document.querySelector('#main-nav')?.setAttribute('aria-label',language==='zh'?'主导航':'Main');
  questionList.setAttribute('aria-label',language==='zh'?'选择示例问题':'Choose an example question');
  document.querySelector('#place-tabs').setAttribute('aria-label',language==='zh'?'地点类别':'Place categories');
  document.querySelector('#community-tabs').setAttribute('aria-label',language==='zh'?'社区功能':'Community features');
  document.querySelector('#weight-capture').setAttribute('aria-label',language==='zh'?'Mochi 的体重：4.20、4.05 和 3.90 公斤。':'Mochi’s recorded weights: 4.20, 4.05 and 3.90 kg.');
  showAnswer(false);
  showPlace();
  setVideos();
  for(const video of loops)toggleLabel(video);
}
new MutationObserver(applyLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
applyLanguage();

// Each section fades in once, as one block, when it first comes into view.
if('IntersectionObserver' in window&&!reduced.matches){
  const blocks=[...document.querySelectorAll('main > .section, .download-band')];
  const reveal=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('is-in');reveal.unobserve(entry.target);}},{threshold:.08});
  for(const block of blocks){block.classList.add('reveal');reveal.observe(block);}
}
