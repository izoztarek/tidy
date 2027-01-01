(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const DAYS=['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const dkey=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const fromKey=k=>{const p=k.split('-').map(Number);return new Date(p[0],p[1]-1,p[2])};
const addDays=(k,n)=>{const d=fromKey(k);d.setDate(d.getDate()+n);return dkey(d.getTime())};
const atTime=(k,t)=>{const p=k.split('-').map(Number),q=t.split(':').map(Number);return new Date(p[0],p[1]-1,p[2],q[0],q[1]).getTime()};
const fmtT=ms=>{const d=new Date(ms);let h=d.getHours();const ap=window.__lang==='en'?(h<12?'AM':'PM'):(h<12?'ص':'م');h=h%12||12;return h+':'+pad(d.getMinutes())+' '+ap};
const fmtHM=s=>{const p=s.split(':').map(Number);return ((p[0]%12)||12)+':'+pad(p[1])+' '+(p[0]<12?'ص':'م')};
const hm=ms=>{const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes())};
const fmtDur=min=>{min=Math.round(min);const h=Math.floor(min/60),m=min%60,H=window.__lang==='en'?'h':'س',M=window.__lang==='en'?'m':'د';if(!h)return m+' '+M;return (h>=1000?h.toLocaleString('en-US'):h)+' '+H+(m?' '+m+' '+M:'')};
const fmtDate=k=>{try{return fromKey(k).toLocaleDateString(window.TLOC,{weekday:'long',day:'numeric',month:'long'})}catch(e){return k}};
const fmtDateY=k=>{try{return fromKey(k).toLocaleDateString(window.TLOC,{day:'numeric',month:'short',year:'numeric'})}catch(e){return k}};
const norm=s=>String(s||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ً-ْ]/g,'').trim();
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const OPEN_MAX=16*3600e3;

async function hashPin(scope,pin){
  try{const enc=new TextEncoder();const k=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits']);
    const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:60000,salt:enc.encode('tidy:'+scope)},k,256);
    return Array.from(new Uint8Array(bits)).map(x=>x.toString(16).padStart(2,'0')).join('')}
  catch(e){return 'p:'+scope+':'+pin}
}
function randPin(){const a=new Uint32Array(1);crypto.getRandomValues(a);return String(1000+(a[0]%9000))}
function offsetOf(inMs,start){
  if(!start)return null;const p=start.split(':').map(Number);const b=new Date(inMs);let best=null;
  for(const o of [-1,0,1]){const d=new Date(b.getFullYear(),b.getMonth(),b.getDate()+o,p[0],p[1]).getTime();const diff=(inMs-d)/60000;
    if(best===null||Math.abs(diff)<Math.abs(best))best=diff}
  return best;
}
function lateOf(inMs,start,grace){
  const b=offsetOf(inMs,start);if(b==null)return 0;
  return b>grace?Math.round(b):0;
}

/* يوم إضافة الموظف للنظام: من غير غياب ولا تأخير تلقائي */
const isAddDay=(st,k)=>!!(st&&st.createdAt&&dkey(st.createdAt)===k);
const lateFor=(st,k,inMs,start,grace)=>isAddDay(st,k)?0:lateOf(inMs,start,grace);

const S={closed:new Set(),db:null,auth:null,fbUser:null,isAdmin:false,alerts:[],sent:new Set(),cfgErr:'',cfg:null,staff:[],swapreqs:[],pub:{},att:[],attFrom:'',dayCache:{},
  loaded:{cfg:false,staff:false,att:false},view:'kiosk',tab:'today',branch:'all',search:'',
  adm:{until:0,keep:false,date:dkey(Date.now()),branch:'all'},rep:{from:'',to:'',branch:'all',emp:'all',recs:null,loading:false},draft:null,today:dkey(Date.now())};
try{const b=localStorage.getItem('tidyrun.branch');if(b)S.branch=b}catch(e){}
(function(){
  const H=location.hash.replace('#','');let M=(H==='me'||H==='order'||H==='factory'||H==='recipes'||H==='manager')?H:null;
  try{if(H==='home')localStorage.removeItem('tidyrun.mode');else if(M==='manager'){}else if(M)localStorage.setItem('tidyrun.mode',M);else{M=localStorage.getItem('tidyrun.mode');if(M==='manager'){M=null;localStorage.removeItem('tidyrun.mode')}}}catch(e){}
  S.meMode=(M==='me');S.mgr=(M==='manager');
  if(M==='order'||M==='factory'||M==='recipes')S.view=M;
})();
S.me=null;S.meSearch='';S.meBusy=false;
try{S.me=localStorage.getItem('tidyrun.me')}catch(e){}

/* ---------- UI helpers ---------- */
let toastT;
function toast(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{t.hidden=true},3500)}
function setApp(html){
  if(window.__splashHide&&(S.cfgErr||(S.loaded&&S.loaded.cfg&&S.authReady)||(S.authReady&&S.needPair&&document.documentElement.classList.contains('sp2'))))window.__splashHide();
  const a=document.activeElement,id=a&&a.id,ss=a&&a.selectionStart;
  $('#app').innerHTML=html;document.body.classList.toggle('adm',!!$('#app .shell'));clockUpdate();
  if(id){const n=$('#app #'+CSS.escape(id));if(n){n.focus();try{if(ss!=null)n.setSelectionRange(ss,ss)}catch(e){}}}
}
let keyHandler=null,resultT=null;

/* ---------- اختيار اليوم والشهر (مكوّن موحّد) ---------- */
const CHV={prev:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',next:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>'};
function stepperHTML(o){   // o: {label,sub,prev,next,mid,nextOff,prevTxt,nextTxt,midHTML}
  return '<div class="stp" role="group">'+
    '<button type="button" class="stp-b" '+o.prev+' aria-label="'+esc(o.prevTxt)+'">'+CHV.prev+'</button>'+
    '<div class="stp-mid">'+(o.midHTML||'<button type="button" class="stp-pick" '+o.mid+' aria-haspopup="dialog"><b class="stp-l">'+esc(o.label)+'</b>'+(o.sub?'<small class="stp-s">'+esc(o.sub)+'</small>':'')+'<svg class="stp-c" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>')+'</div>'+
    '<button type="button" class="stp-b" '+o.next+(o.nextOff?' disabled':'')+' aria-label="'+esc(o.nextTxt)+'">'+CHV.next+'</button></div>';
}
function dayStepper(k){
  const sub=k===S.today?'النهارده':k===addDays(S.today,-1)?'امبارح':k===addDays(S.today,1)?'بكرة':'';
  const mid='<label class="stp-pick stp-date"><b class="stp-l">'+esc(fmtDate(k))+'</b>'+(sub?'<small class="stp-s">'+sub+'</small>':'')+'<svg class="stp-c" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg><input id="adate" type="date" value="'+k+'" aria-label="اختار اليوم"></label>';
  return stepperHTML({midHTML:mid,prev:'data-act="d-prev"',next:'data-act="d-next"',nextOff:k>=S.today,prevTxt:'اليوم اللي قبله',nextTxt:'اليوم اللي بعده'})+(k!==S.today?'<button type="button" class="stp-now" data-act="d-today">النهارده</button>':'');
}
function monthStepper(m,label,prev,next,mid){
  return stepperHTML({label,prev,next,mid,nextOff:m>=S.today.slice(0,7),prevTxt:'الشهر اللي قبله',nextTxt:'الشهر اللي بعده'});
}
function pickMonth(cur,cb){
  let y=Number(cur.slice(0,4));const nowM=S.today.slice(0,7),nowY=Number(nowM.slice(0,4));
  const draw=()=>{
    const names=[];for(let i=0;i<12;i++)names.push(new Date(2000,i,1).toLocaleDateString(window.TLOC,{month:'long'}));
    const grid=names.map((nm,i)=>{const mk=y+'-'+String(i+1).padStart(2,'0');return '<button type="button" class="mp-m" data-mp="'+mk+'" aria-pressed="'+(mk===cur)+'"'+(mk>nowM?' disabled':'')+(mk===nowM?' data-now="1"':'')+'>'+esc(nm)+'</button>'}).join('');
    openModal('<h2>اختار الشهر</h2><div class="mp-y"><button type="button" class="stp-b" data-mpy="-1" aria-label="السنة اللي قبلها">'+CHV.prev+'</button><b class="num">'+y+'</b><button type="button" class="stp-b" data-mpy="1"'+(y>=nowY?' disabled':'')+' aria-label="السنة اللي بعدها">'+CHV.next+'</button></div><div class="mp-g">'+grid+'</div><div class="actions"><button class="btn" data-mp="'+nowM+'">الشهر ده</button><button class="btn" data-act="close">إلغاء</button></div>');
    const m=document.querySelector('#modal');if(!m)return;
    m.querySelectorAll('[data-mpy]').forEach(b=>b.onclick=()=>{y+=Number(b.dataset.mpy);draw()});
    m.querySelectorAll('[data-mp]').forEach(b=>b.onclick=()=>{closeModal();cb(b.dataset.mp)});
  };
  draw();
}
function openModal(html,cls){
  const m=$('#modal');m.innerHTML='<div class="scrim" data-act="close" aria-hidden="true"></div><div class="sheet '+(cls||'')+'" role="dialog" aria-modal="true">'+html+'</div>';m.hidden=false;
}
function closeModal(){
  const m=$('#modal');m.hidden=true;m.innerHTML='';m.onclick=null;
  if(keyHandler){document.removeEventListener('keydown',keyHandler);keyHandler=null}
  clearTimeout(resultT);
}
function errMsg(e){
  const c=e&&e.code;
  if(c==='permission-denied')return 'مفيش صلاحية لده. لو إنت المدير اعمل دخول تاني.';
  if(c==='resource-exhausted')return 'وصلنا للحد اليومي المجاني. جرب بعدين أو كلم المدير.';
  return 'حصلت مشكلة في الحفظ، جرب تاني.';
}
async function wr(fn){
  const attempt=()=>{
    const p=Promise.resolve().then(fn);p.catch(()=>{});
    const slow=new Promise(r=>setTimeout(()=>r('slow'),4000));
    return Promise.race([p.then(()=>'ok'),slow]).then(v=>{if(v==='slow')toast(navigator.onLine===false?'مفيش نت دلوقتي. هيتسجل أول ما النت يرجع.':'السيرفر بطيء أو مشغول دلوقتي. الحفظ مستني وهيكمل لوحده.');return true});
  };
  try{return await attempt()}catch(e){
    if(e&&e.code==='unavailable'){await sleep(700);try{return await attempt()}catch(e2){e=e2}}
    toast(errMsg(e));return false;
  }
}

/* ---------- data ---------- */
function mapDocs(q){return q.docs.map(d=>Object.assign({id:d.id},d.data()))}
let unsubAtt=null;
function subAtt(){
  if(unsubAtt)unsubAtt();
  S.today=dkey(Date.now());S.attFrom=addDays(S.today,-1);
  unsubAtt=S.db.collection('attendance').where('date','>=',S.attFrom).onSnapshot(q=>{S.att=mapDocs(q);S.loaded.att=true;inval('att')},()=>{S.loaded.att=true;inval('att')});
}
function recordsFor(k){
  if(k>=S.attFrom)return S.att.filter(r=>r.date===k);
  if(S.dayCache[k])return S.dayCache[k];
  S.dayCache[k]=[];
  S.db.collection('attendance').where('date','==',k).get().then(q=>{S.dayCache[k]=mapDocs(q);if(S.view==='admin'&&S.tab==='today')adminBody()}).catch(()=>{});
  return [];
}
const openRec=id=>S.att.filter(a=>a.staffId===id&&!a.outAt&&Date.now()-a.inAt<OPEN_MAX).sort((a,b)=>b.inAt-a.inAt)[0];
const lastClosedToday=id=>S.att.filter(a=>a.staffId===id&&a.outAt&&a.date===S.today).sort((a,b)=>b.outAt-a.outAt)[0];
/* T-74: الفرع المقفول محفوظ في config/main جوه branches ومعاه closed = يوم القفل. في الذاكرة بيتفصل في closedBr،
   فكل الاختيارات بتشوف المفتوح بس، والأسماء والشهور القديمة بتلاقي الاتنين. نسخة قديمة من الصفحة بتشوفه فرع عادي، فمفيش حاجة بتضيع */
const cfgIn=c=>{if(!c||!Array.isArray(c.branches)||!c.branches.some(b=>b.closed))return c;return Object.assign({},c,{branches:c.branches.filter(b=>!b.closed),closedBr:c.branches.filter(b=>b.closed)})};
const cfgOut=c=>{if(!c||!c.closedBr)return c;const o=Object.assign({},c,{branches:(c.branches||[]).concat(c.closedBr)});delete o.closedBr;return o};
const brName=id=>{const b=(S.cfg.branches||[]).concat(S.cfg.closedBr||[]).find(x=>x.id===id);return b?b.name:''};
const shiftOf=id=>(S.cfg.shifts||[]).find(x=>x.id===id);
/* تبديل الشيفت: staff.swaps = {'yyyy-mm-dd':{shift,off,with,withId}} بيغلب الشيفت ويوم الإجازة الأساسيين في اليوم ده بس */
/* شيفت بمواعيد خاصة في أي يوم من الأسبوع: shift.days = {5:{start:'12:00',hours:11}} (5 = الجمعة) */
const DKI={bag:'<path d="M6 8h12l1 12H5L6 8zM9 8V6a3 3 0 016 0v2"/>',stock:'<path d="M3 9l9-5 9 5v10H3V9zM9 19v-6h6v6"/>',swap:'<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',rec:'<path d="M9 5h10v16H5V5h2M9 3h6v4H9zM9 12h6M9 16h4"/>',download:'<path d="M12 3v12m0 0l-4-4m4 4l4-4M5 19h14"/>',book:'<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13"/>',box:'<path d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10"/>',check:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'};
const DKA={'who-cr':'data-xa="who-cr"','who-swap':'data-xa="who-swap"','who-rec':'data-xa="who-rec"','who-inv':'data-xa="who-inv"','who-leave':'data-xa="who-leave"',install:'data-act="install"','ba-open':'data-ba="open"','oa-open':'data-oa="open-order"',admin:'data-act="admin-login"'};
function dk(k,ic,label){return '<button class="dk" '+DKA[k]+'><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+DKI[ic]+'</svg><span>'+label+'</span></button>'}

const SI={lock:'<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',card:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h3"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9S9.4 5.7 12 3z"/>',att:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',ord:'<path d="M5.5 8h13l-1 12h-11l-1-12z"/><path d="M9 8V6.5a3 3 0 016 0V8"/>',cost:'<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13"/>',inv:'<path d="M21 8l-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v9"/>',home:'<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',pay:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',acct:'<path d="M4 20V10m6 10V4m6 16v-7m4 7H2"/>',cfg:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3h0a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5h0a1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8v0a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',swap:'<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',rec:'<path d="M9 5h10v16H5V5h2M9 3h6v4H9zM9 12h6M9 16h4"/>',out:'<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>'};
const svgI=(k,n)=>'<svg viewBox="0 0 24 24" width="'+(n||20)+'" height="'+(n||20)+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+SI[k]+'</svg>';
const MORE=['moves','ings','recs','calc','acc'];
const CHIPN={ledger:'السجل والتنبيهات',count:'الجرد والهدر',po:'الشراء',payset:'المرتبات والقواعد',pnl:'ملخص الشهر',exps:'المصروفات',payroll:'كشف الشهر'};
function subTabs(sec){
  const day=sec[2].filter(t=>MORE.indexOf(t)<0),more=sec[2].filter(t=>MORE.indexOf(t)>=0);
  const open=S.moreOpen===sec[0]||more.indexOf(S.tab)>=0;
  const chip=t=>'<button class="chip" data-act="tab" data-t="'+t+'" aria-pressed="'+(S.tab===t)+'">'+(CHIPN[t]||TABN[t])+(isLocked(t)?LKI:'')+'</button>';
  if(!more.length)return '<div class="chips subtabs" role="tablist">'+sec[2].map(chip).join('')+'</div>';
  return '<div class="chips subtabs" role="tablist">'+day.map(chip).join('')+'<button class="chip" data-act="more" data-s="'+sec[0]+'" aria-expanded="'+open+'">المزيد '+(open?'▴':'▾')+'</button></div>'+(open?'<div class="chips subtabs more">'+more.map(chip).join('')+'</div>':'');
}
const NVSHORT={'المخزون والتكلفة':'المخزون'};
function adminShell(sec){
  const nav=SECT_().map(x=>'<button class="nv" role="tab" data-act="tab" data-t="'+x[2][0]+'" aria-selected="'+(x===sec)+'">'+svgI(x[2].every(isLocked)?'lock':x[0])+'<span>'+(NVSHORT[x[1]]?'<i class="lg">'+x[1]+'</i><i class="sh">'+NVSHORT[x[1]]+'</i>':x[1])+'</span></button>').join('');
  return '<div class="shell" data-sec="'+sec[0]+'" data-tab="'+S.tab+'"><aside class="side"><div class="side-brand">'+lockup()+'<small>لوحة المدير</small></div>'+
    '<nav class="side-nav" role="tablist" aria-label="الأقسام">'+nav+'</nav>'+
    '<div class="side-foot">'+
    '<button class="nv lang-nv" data-act="lang">'+svgI('globe')+'<span>'+(window.__lang==='en'?'عربي':'English')+'</span></button>'+
    '<button class="nv out" data-act="logout">'+svgI('out')+'<span>خروج</span></button></div></aside>'+
    '<div class="content"><header class="ph"><div>'+((TABN[S.tab]||sec[1])!==sec[1]?'<small class="muted">'+sec[1]+'</small>':'')+'<h1>'+esc(TABN[S.tab]||sec[1])+'</h1></div>'+
    (S.tab==='home'?'<div class="ph-greet"><small class="muted">'+esc(fmtDate(S.today))+'</small><b>'+(new Date().getHours()<12?'صباح الخير':'مساء الخير')+'</b></div>':'')+
    (window.TidyU2?'<button class="btn u2gear" data-act="tab" data-t="settings" aria-label="الإعدادات"'+(S.tab==='settings'?' aria-current="page"':'')+'>'+svgI('cfg',24)+'</button>':'')+'<span class="ph-r">'+langBtn()+'</span><button class="btn sm ph-out" data-act="logout">'+svgI('out',16)+'<span>خروج</span></button></header>'+
    (sec[2].length>1?subTabs(sec):'')+(window.TidyU2?'<section id="u2h" aria-label="الملخص"></section>':'')+
    (sec[0]==='inv'&&['stock','ings','recs'].indexOf(S.tab)>=0&&window.ThrillsCost&&ThrillsCost.dataBar&&!isLocked(S.tab)?ThrillsCost.dataBar():'')+
    '<main class="panel" id="abody"></main></div></div>';
}

const effSh=(sh,k)=>{if(!sh)return sh;const o=sh.days&&sh.days[fromKey(k).getDay()];return o?Object.assign({},sh,{start:o.start||sh.start,hours:o.hours||sh.hours}):sh};
const shiftAt=(id,k)=>effSh(shiftOf(id),k);
const hoursOf=rec=>{const sh=rec&&rec.shiftId?shiftAt(rec.shiftId,rec.date):null;return(sh&&sh.hours)||(S.cfg&&S.cfg.shiftHours)||9};
const swapOf=(st,k)=>{if(!st)return null;const w=st.swaps&&st.swaps[k];if(w)return w;
  const r=(S.swapreqs||[]).find(x=>x.status!=='cancelled'&&x.date===k&&(x.aId===st.id||x.bId===st.id));if(!r)return null;
  return r.aId===st.id?{shift:r.aNew.shift,off:r.aNew.off,with:r.bName,withId:r.bId,req:r.id}:{shift:r.bNew.shift,off:r.bNew.off,with:r.aName,withId:r.aId,req:r.id}};
const shiftIdOn=(st,k)=>{const w=swapOf(st,k);return w?(w.shift||null):(st.shift||null)};
const shiftOn=(st,k)=>shiftAt(shiftIdOn(st,k),k);
const isOffOn=(st,k)=>{if(S.closed&&S.closed.has(k))return true;const w=swapOf(st,k);return w?!!w.off:st.dayOff===fromKey(k).getDay()};
const shiftPassed=st=>{const sh=shiftOn(st,S.today);if(!sh)return true;return Date.now()>atTime(S.today,sh.start)+(S.cfg.grace||0)*60000};
const devBranch=st=>S.branch!=='all'?S.branch:st.branch;

/* ---------- render ---------- */
function inval(kind){
  if(!S.loaded.cfg)return;
  if(S.view==='kiosk'){if(kind==='cfg')render();else fillGrid()}
  else if(S.view==='me')render();
  else if(S.view==='admin'){
    const deps={home:['cfg','staff','att'],mirror:['cfg','staff','att'],today:['cfg','staff','att'],report:['cfg','staff'],staff:['cfg','staff'],alerts:['alerts','cfg'],ledger:['swapreqs','pub','staff','alerts','cfg'],settings:[]}[S.tab]||[];
    if(deps.indexOf(kind)>=0){if(typingNow()){S.pendInval=true;return}adminBody()}
  }
}
/* لو المدير بيكتب في حقل، تحديثات الداتا ما تعيدش رسم الصفحة (بتقفل الكيبورد وبتعمل رعشة). بتتأجل لحد ما يخرج من الحقل */
function typingNow(){const a=document.activeElement;return !!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&!/^(checkbox|radio|button|submit)$/.test(a.type||'')&&$('#app')&&$('#app').contains(a)&&!a.closest('#modal'))}
document.addEventListener('focusout',()=>setTimeout(()=>{if(S.pendInval&&!typingNow()){S.pendInval=false;if(S.view==='admin')adminBody()}},350));
function render(){
  if(!S.db){setApp(head()+'<div class="empty'+(S.cfgErr?'':' cloading')+'">'+esc(S.cfgErr||'جاري التحميل...')+'</div>');return}
  if(S.needPair&&!S.isAdmin){
    const noClk=h=>h.replace(/<div class="clock">.*?<\/div>/,'');
    if(S.mgr){if($('#l-em'))return;setApp(noClk(head(false,'دخول المدير'))+'<div class="lgn lgn-page">'+loginForm(true)+'<div class="lgn-more"><button class="linkbtn" type="button" data-act="go-pair">ربط تابلت بكود</button></div></div>');bindLogin();return}
    setApp(noClk(head(false,'ربط التابلت'))+'<div class="sec" style="max-width:440px;margin:10vh auto 0;text-align:center">'+tidyMark()+'<h2>التابلت ده مش مربوط بالمحل</h2><p class="muted">اطلب من المدير كود الربط (لوحة المدير ← الرئيسية ← ربط تابلت)، وبعدين اكتبه في الصفحة اللي هتفتح.</p><div class="actions" style="justify-content:center"><a class="btn pri lg" href="/tablet/">اكتب كود الربط</a></div><p><button class="linkbtn" data-act="go-mgr">أنا المدير، دخول</button></p></div>');return}
  if(!S.loaded.cfg){setApp(head()+'<div class="grid"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>');return}
  if(!S.cfg&&S.cfgErr){setApp(head()+'<div class="empty">'+esc(S.cfgErr)+'</div>');return}
  if(!S.cfg&&S.isAdmin&&!isBoss()){setApp(head()+'<div class="empty">صاحب المحل لسه ما جهّزش المحل. أول ما يدخل ويجهّزه، افتح الصفحة تاني.</div>');return}
  if(!S.cfg&&S.isAdmin&&S.fbUser&&window.TIDY&&window.TIDY.tenant&&!S.booting&&!S.bootTried){
    S.booting=true;S.bootTried=true;S.draft=newDraft({shopName:window.TIDY.tenant.name});
    saveCfg(true).then(()=>{S.tab='home'}).finally(()=>{S.booting=false});
    setApp(head()+'<div class="grid"><div class="skeleton"></div><div class="skeleton"></div></div>');return;
  }
  if(!S.cfg&&S.booting){return}
  if(!S.cfg){
    if(!S.draft)S.draft=newDraft();
    setApp(head()+setupHTML());return;
  }
  if((S.view==='order'||S.view==='factory')&&window.ThrillsOrders){window.ThrillsOrders.render();return}
  if(S.view==='recipes'&&window.ThrillsBook){window.ThrillsBook.render();return}
  if(S.meMode){S.view='me';meRender();return}
  if(S.mgr&&!(S.view==='admin'&&S.isAdmin)){
    if(!S.authReady){setApp(head(false,'دخول المدير').replace(/<div class="clock">.*?<\/div>/,'')+'<div class="sec" style="max-width:420px;margin:12vh auto 0;text-align:center"><small class="muted">جاري التحقق من دخولك...</small></div>');return}
    if(S.isAdmin){enterAdmin(true);return}
    if($('#l-em'))return;   // الفورم ظاهر بالفعل: ما نمسحش اللي المدير بيكتبه
    setApp(head(false,'دخول المدير').replace(/<div class="clock">.*?<\/div>/,'')+'<div class="lgn lgn-page">'+loginForm(true)+'</div>');bindLogin();
    return;
  }
  if(S.view==='admin'&&S.isAdmin){
    if(window.__go){const g=window.__go;window.__go='';if(['home','today','ledger'].includes(g))S.tab=g}   // T-41: فتحنا من إشعار
    if(hid(S.tab))S.tab='home';
    const sec=SECT_().find(x=>x[2].indexOf(S.tab)>=0)||SECT_()[0];
    setApp(adminShell(sec));
    adminBody();return;
  }
  S.view='kiosk';
  const brs=S.cfg.branches||[];
  if(S.branch!=='all'&&!brs.some(b=>b.id===S.branch))S.branch='all';
  const chips=brs.length>1?'<div class="chips" role="group" aria-label="الفرع">'+
    ['all'].concat(brs.map(b=>b.id)).map(id=>'<button class="chip" data-act="chip" data-b="'+esc(id)+'" aria-pressed="'+(S.branch===id)+'">'+(id==='all'?'كل الفروع':esc(brName(id)))+'</button>').join('')+'</div>':'<span></span>';
  setApp(head()+'<div class="bar">'+chips+'<label class="search"><input id="q" class="inp" type="search" placeholder="دوّر على اسمك" autocomplete="off" value="'+esc(S.search)+'"></label></div>'+
    (window.ThrillsStock?window.ThrillsStock.banner():'')+(window.ThrillsX?window.ThrillsX.bestBanner():'')+'<div class="grid" id="grid"></div><div class="dock"><span id="presence" class="muted"></span><nav class="dock-row" aria-label="اختصارات">'+
      '<button class="svcbtn" data-act="svc"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/></svg><span><b>الخدمات</b><small>بدّل شيفت · سجلي · طلب إجازة · والمزيد</small></span></button></nav></div>');
  fillGrid();tick();if(window.ThrillsStock&&window.ThrillsStock.hasItems())window.ThrillsStock.watch();
}
const SECT0=[['home','الرئيسية',['home','mirror']],['att','الحضور',['today','report','staff','ledger']],['ord','الطلبات',['orders','oset']],['inv','المخزون والتكلفة',['stock','count','po','expiry','moves','ings','recs','calc']],['pay','المالية',['payroll','exps','pnl','acc','payset']],['cfg','الإعدادات',['settings']]];
const hid=t=>!!(window.TIDY&&window.TIDY.hid&&window.TIDY.hid(t));   // T-06: تبويبات مش بتاعة المدير ده
const isBoss=()=>!(window.TIDY&&window.TIDY.role==='manager'),seePay=()=>!(window.TIDY&&window.TIDY.seePay)||window.TIDY.seePay();
const SECT_=()=>isBoss()?SECT0:SECT0.map(x=>[x[0],x[1],x[2].filter(t=>!hid(t))]).filter(x=>x[2].length);
const LKI='<svg class="lk" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-label="مقفول" role="img"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const isLocked=t=>!!(window.TIDY&&window.TIDY.locked(t));
const TABN={home:'الرئيسية',mirror:'شاشة الحضور',moves:'الحركات',count:'الجرد والهدر',po:'أوامر الشراء',today:'اليوم',report:'التقارير',staff:'الموظفين',alerts:'التنبيهات',ledger:'السجل والتنبيهات',orders:'الطلبات',oset:'الأقسام',ings:'الخامات',recs:'الوصفات',calc:'حاسبة كوست',stock:'المخزون',expiry:'الصلاحية',payroll:'كشف الشهر',payset:'المرتبات والقواعد',exps:'المصروفات',acc:'تقرير المحاسب',pnl:'ملخص الشهر',settings:'الإعدادات'};
const TIDY='<svg class="tidy" viewBox="139 127 317 135" role="img" aria-label="Tidy" fill="currentColor"><path d="M198,127.64q19.35,0,22.07,6.45,1.72,3.96,1.73,7.81v7.49q0,11.46-8.94,18.91-3.93,3.89-9.45,3.89l-.69,14.26q.69,8.29.69,24.16,0,8.81-.32,26.16.32,2.61.32,5.77,0,7.05-4.21,10.46l-5.81,5.93q-3.77,3-11.06,3-20.87,0-23.8-7.13-1.68-8.78-1.68-15.3.68-29.33.68-51.33v-12.58l-.36-2.4q-12.06,0-15.62-4.41-2.05-2.08-2.05-17.35v-.68q0-7.21,3.53-10.53,6.33-6.25,17.75-10.1,3.08-.84,32.77-2.12h1.04Q196.19,128,198,127.64ZM154.81,140.9v12.58q0,4.4,10.85,4.4,6.82,0,6.82,7.18.36,1.48.36,5.4v3.41q0,16.55-.68,57.13,0,13.94,3.4,13.94,5.53,1.37,16.63,2.05,5.45-.96,5.45-4.09,0-5.77-.32-6.45.32-6.33.32-11.22v-5.13q0-18.14-.32-39.42,0-22.44,2.72-22.44,0-.6,2.36-.68h8.86q3.92,0,4.73-6.45v-10.21q0-6.81-7.46-6.81-5.2-.69-9.85-.69-42.19,1.33-42.19,4.45Q155.49,137.85,154.81,140.9Z"/><path d="M257.77,128h.32q10.1,0,13.63,7.45,0,1.48.68,3.08,0,2.49-1.04,53.69.36,24.12.36,36.38v8.85q0,9.94-3.85,15.35l-4.33,4.72q-4.08,3.73-9.53,3.41-1.85.32-3.05.32h-10.21q-9.86,0-13.59-8.17-1.04-4.13-1.36-27.53l.68-74.44q-.36-1.84-.36-3.08.96-4.49,3.41-7.13l4.45-5.49q2.04-5.13,13.58-7.09Q253.61,128,257.77,128ZM255.05,133.76h-3.09q-9.93-.15-10.53,4.09-.32,56.17-.32,78.17,0,27.56,2.04,27.56,2.24,2.37,6.13,2.37h12.58q3.69,0,4.05-5.09,0-6.77.36-10.54-.36-10.7-.68-38.42.68-20.63,1-54.05,0-3.52-9.5-4.45L255.05,133.76Z"/><path d="M301.2,128h2.73q43.55,0,54.76,28.88,7.14,17.39,7.14,30.93v1.72q0,28.13-15.99,48.96-2.96,5.49-10.02,12.86-9.89,10.94-36.57,10.94-17.07,0-20.72-3.76-3.76-3.61-3.76-11.54v-8.18q0-14.02-2.05-71.39,0-11.62-.32-13.94,1.04-8.1,5.09-12.58l3.21-3.97q4.48-4.89,9.05-7.25Q297.24,128,301.2,128ZM291.71,143.62q0,10.1,2.36,81.93v13.95q0,6.81,7.13,6.81,2.29.68,11.26.68h2q23.56,0,31.98-13.63,4.16-4.24,9.17-16.3,4.77-15.79,4.77-27.89,0-21.15-13.58-41.82-14.07-13.58-40.83-13.59h-6.45Q293.11,133.76,291.71,143.62ZM319.59,157.56q9.42,0,13.58,27.21.37,3.52.37,5.77,0,12.18-8.86,31.29,0,.24-2.72,2.72h-2.73q-3.04,0-3.04-33.33v-24.16Q316.19,157.56,319.59,157.56Z"/><path d="M393.55,127.31q10.78,0,14.63,10.54l3.04,8.13q5.21-8.49,8.25-12.18,4.69-6.16,14.55-6.16h6.13q11.34,0,14.94,7.13,0,1.44.68,3.4,0,4.01-11.9,30.61-5.09,12.5-10.17,27.89-2.29,4.44-15.67,38.74-5.45,13.26-7.21,14.94-2.72,4.05-5.01,5.53-2.72,1.76-6.49,3.01-7.45,2.36-17.67,2.36h-1q-8.21,0-10.9-6.81-.68-3.09-.68-3.37,0-3.92,9.54-22.11,4.93-14.67,10.86-26.53v-1q-4.29-9.17-10.18-19.75-4.49-10.82-14.62-26.84-2.69-6.53-2.73-8.86,0-5.08,2.37-6.69,2.52-2.6,6.01-7.21,1.48-3.48,14.42-4.44Q387.9,127.31,393.55,127.31ZM377.25,135.81v1q0,3.61,9.85,19.03,4.41,8.05,8.5,17.71,8.85,14.46,8.85,17.99v.68q0,3.4-6.13,15.66-5.45,15.19-12.22,28.57-1.72,3.29-1.72,4.41v1.36q0,2.8,4.08,3.73h5.09q12.62,0,14.99-3.41,5.08-10.54,23.79-58.45,6.26-18.91,15.63-38.79,2.04-5.24,2.04-7.45,0-4.77-14.62-4.77-6.09,0-8.17,3.41-4.41,10.02-8.5,24.48-1.92,3.52-3.04,4.09-8.38-12.54-13.94-28.25-2.65-3.73-7.82-3.73h-1.72Q377.25,133.08,377.25,135.81Z"/></svg>';
const shopName=()=>(S.cfg&&S.cfg.shopName)||'المحل';
const langBtn=()=>'<button class="btn sm lang" data-act="lang" aria-label="'+(window.__lang==='en'?'العربية':'English')+'">'+(window.__lang==='en'?'عربي':'EN')+'</button>';
const lockup=()=>'<span class="lock"><span class="logo">'+TIDY+'</span><i class="lk-sep" aria-hidden="true"></i><span class="shop" dir="ltr">'+esc(shopName())+'</span></span>';
const tidyMark=()=>'<div class="powered"><span class="logo">'+TIDY+'</span><span>منصّة إدارة المحلات</span></div>';
function head(admin,sub){
  return '<header class="top"><div class="brand">'+lockup()+'<span class="sub">'+(sub||(admin?'لوحة المدير':'الحضور والانصراف'))+'</span></div>'+
    (admin?'<div class="top-r">'+langBtn()+'<button class="btn" data-act="logout">خروج</button></div>':'<div class="top-r">'+langBtn()+'<div class="clock"><b id="clk"></b><span id="dt"></span></div></div>')+'</header>';
}
function clockUpdate(){
  const c=$('#clk');if(c){const n=new Date();c.textContent=fmtT(n.getTime());$('#dt').textContent=fmtDate(dkey(n.getTime()))}
}
/* ---------- personal mode (one big button) ---------- */
function meRender(){
  if(!S.loaded.staff){setApp(head()+'<div class="grid"><div class="skeleton"></div><div class="skeleton"></div></div>');return}
  const st=S.staff.find(x=>x.id===S.me&&x.active!==false);
  if(!st){
    setApp(head()+'<main class="me"><h2>إنت مين؟</h2><small>اختار اسمك مرة واحدة والموبايل هيفتكرك بعد كده.</small>'+
      '<label class="search" style="max-width:none"><input id="mq" class="inp" type="search" placeholder="دوّر على اسمك" autocomplete="off" value="'+esc(S.meSearch)+'"></label>'+
      '<div class="grid" id="melist"></div></main>');
    meFill();return;
  }
  const o=openRec(st.id),sh=shiftOn(st,S.today),first=st.name.split(' ')[0];
  const todays=S.att.filter(a=>a.staffId===st.id&&a.date===S.today).sort((a,b)=>a.inAt-b.inAt);
  setApp(head()+'<main class="me"><div class="mehello">'+window.TidyAv.h(st)+'<div><h2>'+(new Date().getHours()<12?'صباح الخير':'مساء الخير')+' يا '+esc(first)+'</h2><small>'+
    esc([brName(st.branch),isOffOn(st,S.today)&&swapOf(st,S.today)?'إجازة النهارده (تبديل)':(sh?'شيفت '+sh.name+' من '+fmtHM(sh.start)+(swapOf(st,S.today)?' (تبديل)':''):'')].filter(Boolean).join(' · '))+'</small></div></div>'+
    (window.ThrillsX?window.ThrillsX.bestBanner():'')+'<button class="bigbtn'+(o?' out':'')+'" data-act="me-go"><span class="bt">'+(o?'انصرفني':'حضّرني')+'</span><span class="bs" id="me-sub"></span></button>'+
    '<div class="dock-row"><button class="dk" data-xa="swap-me">'+svgI('swap')+'<span>بدّل شيفت</span></button><button class="dk" data-xa="my-rec">'+svgI('rec')+'<span>سجلي</span></button><button class="dk" data-xa="leave-me">'+svgI('rec')+'<span>اطلب إجازة</span></button></div>'+
    '<section class="sec"><h3>النهارده</h3>'+(todays.length?todays.map(r=>'<div class="item" style="border:0;padding:4px 0"><span class="num">'+fmtT(r.inAt)+' ← '+(r.outAt?fmtT(r.outAt):'لسه')+'</span>'+
      (r.outAt?'<small>'+fmtDur((r.outAt-r.inAt)/60000)+'</small>':'')+(r.lateMin>0?'<span class="pill warn">متأخر '+fmtDur(r.lateMin)+'</span>':'')+'</div>').join(''):'<small>لسه ماسجلتش حضور النهارده.</small>')+'</section>'+
    '<div class="foot"><button class="linkbtn" data-act="me-unbind">مش '+esc(first)+'؟ غيّر الاسم</button><button class="linkbtn" data-act="go-kiosk">شاشة الكاشير</button></div></main>');
  meLive();
}
function meFill(){
  const g=$('#melist');if(!g)return;const q=norm(S.meSearch);
  const list=S.staff.filter(s=>s.active!==false&&(!q||norm(s.name).includes(q))).sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
  g.innerHTML=list.length?list.map(s=>'<button class="tile" data-act="me-pick" data-id="'+esc(s.id)+'">'+window.TidyAv.h(s)+'<span class="tname">'+esc(s.name)+'</span><span class="tst">'+esc(brName(s.branch))+'</span></button>').join(''):
    '<div class="empty">'+(S.staff.length?'مفيش حد بالاسم ده.':'المدير لسه ماضافش موظفين.')+'</div>';
}
function meLive(){
  const sub=$('#me-sub');if(!sub||S.view!=='me')return;
  const o=openRec(S.me),now=Date.now();
  sub.textContent=o?('حاضر من '+fmtT(o.inAt)+' · بقالك '+fmtDur((now-o.inAt)/60000)):('هتتسجل الساعة '+fmtT(now));
}
function mePick(id){
  const st=S.staff.find(x=>x.id===id);if(!st)return;
  openPin({key:id,name:st.name,title:'ده إنت؟',hint:'اكتب رقمك السري عشان الموبايل يفتكرك',
    verify:p=>hashPin(st.id,p).then(h=>h===st.pinHash),onOk:()=>{S.me=id;try{localStorage.setItem('tidyrun.me',id)}catch(e){}render()}});
}
async function meGo(){
  const st=S.staff.find(x=>x.id===S.me);if(!st||S.meBusy)return;
  S.meBusy=true;try{await doAction(st)}finally{S.meBusy=false}
}

function tick(){
  clockUpdate();
  if(S.view==='me')meLive();
  if(dkey(Date.now())!==S.today&&S.db){subAtt()}
  if(S.view==='admin'&&S.isAdmin&&!S.adm.keep&&Date.now()>=S.adm.until)logout();
}
function fillGrid(){
  const g=$('#grid');if(!g||!S.cfg)return;
  const q=norm(S.search),b=S.branch;
  const inBr=s=>b==='all'||s.branch===b;
  const list=S.staff.filter(s=>s.active!==false&&inBr(s)&&(!q||norm(s.name).includes(q))).sort((x,y)=>x.name.localeCompare(y.name,'ar',{numeric:true}));
  const n=S.staff.filter(s=>s.active!==false&&inBr(s)&&openRec(s.id)).length;
  const p=$('#presence');if(p)p.textContent=n?('حاضرين دلوقتي: '+n):'';
  g.innerHTML=list.length?list.map(s=>{
    const o=openRec(s.id),l=lastClosedToday(s.id);let cls='',txt='لسه ماسجلش حضور';
    if(o){cls='in';txt='حاضر من '+fmtT(o.inAt)}else if(l){txt=(l.earlyLeave&&l.earlyLeave.perm?'استأذن ':'انصرف ')+fmtT(l.outAt)}
    return '<button class="tile '+cls+'" data-act="pick" data-id="'+esc(s.id)+'">'+window.TidyAv.h(s)+'<span class="tname">'+esc(s.name)+'</span>'+(window.TidyAv.roleLabel(s.role)?'<span class="trole">'+esc(window.TidyAv.roleLabel(s.role))+'</span>':'')+'<span class="tst num">'+txt+'</span></button>';
  }).join(''):'<div class="empty">'+(S.staff.length?'مفيش حد بالاسم ده.':'لسه مفيش موظفين. المدير يضيفهم من لوحته.')+'</div>';
}

/* ---------- خدمات الكشك: كل الاختصارات في مكان واحد ---------- */
const kOk=m=>!window.TIDY||window.TIDY.modOk(m);
function svcOpen(){
  openModal('<h2>الخدمات</h2><nav class="dock-row svc" aria-label="الخدمات">'+(isStandalone()?'':dk('install','download','ثبّت التطبيق'))+(kOk('inv')?dk('ba-open','book','كتاب الوصفات'):'')+dk('who-swap','swap','بدّل شيفت')+dk('who-rec','rec','سجلي')+dk('who-leave','check','طلب إجازة')+(kOk('pay')?dk('who-cr','bag','أجل (مشتريات)'):'')+(kOk('inv')?dk('who-inv','stock','استلام خامات'):'')+(kOk('po')?dk('oa-open','box','طلب نواقص'):'')+'</nav><div class="actions"><button class="btn" data-act="close">رجوع</button></div>');
}

/* ---------- PIN pad ---------- */
const fails={};
function openPin(o){
  let pin='',busy=false;
  const key=o.key||'x';
  openModal('<div class="pinhead">'+(o.name?window.TidyAv.h(S.staff.find(x=>x.id===o.key)||{name:o.name})+'<b style="font-size:1.2rem">'+esc(o.name)+'</b>':'')+
    '<h2>'+esc(o.title)+'</h2><small>'+esc(o.hint||'اكتب رقمك السري')+'</small></div><div class="dots" id="dots"></div><div class="err" id="perr"></div>'+
    '<div class="pad">'+[1,2,3,4,5,6,7,8,9].map(n=>'<button class="key" data-k="'+n+'">'+n+'</button>').join('')+
    '<button class="key sm" data-act="close">إلغاء</button><button class="key" data-k="0">0</button><button class="key sm" data-k="del" aria-label="مسح رقم">مسح</button></div>');
  const paint=()=>{$('#dots').innerHTML=[0,1,2,3].map(i=>'<span class="dot'+(i<pin.length?' on':'')+'"></span>').join('')};
  paint();
  async function press(k){
    if(busy)return;
    const f=fails[key]||{n:0,until:0};
    if(Date.now()<f.until){$('#perr').textContent='استنى '+Math.ceil((f.until-Date.now())/1000)+' ثانية وحاول تاني';return}
    if(k==='del')pin=pin.slice(0,-1);else if(pin.length<4)pin+=k;
    $('#perr').textContent='';paint();
    if(pin.length===4){
      busy=true;
      let ok=false;try{ok=await o.verify(pin)}catch(e){}
      if(ok){fails[key]={n:0,until:0};closeModal();o.onOk()}
      else{
        f.n++;if(f.n>=5){f.until=Date.now()+30000;f.n=0}fails[key]=f;
        pin='';paint();$('#perr').textContent='الرقم غلط';
        const d=$('#dots');d.classList.remove('shake');void d.offsetWidth;d.classList.add('shake');busy=false;
      }
    }
  }
  $('#modal').onclick=e=>{const b=e.target.closest('[data-k]');if(b)press(b.dataset.k)};
  keyHandler=e=>{if(/^[0-9]$/.test(e.key))press(e.key);else if(e.key==='Backspace')press('del');else if(e.key==='Escape')closeModal()};
  document.addEventListener('keydown',keyHandler);
}

/* ---------- check in / out ---------- */
function pick(id){
  const st=S.staff.find(x=>x.id===id);if(!st)return;
  const o=openRec(id);
  openPin({key:id,name:st.name,title:o?'سجّل انصرافك':'سجّل حضورك',hint:o?'حاضر من '+fmtT(o.inAt)+'. اكتب رقمك السري':'اكتب رقمك السري',
    verify:p=>hashPin(st.id,p).then(h=>h===st.pinHash),onOk:()=>doAction(st)});
}
/* ---------- قفل الحضور على لوكيشن المحل ---------- */
function getPos(){return new Promise((ok,no)=>{
  if(!navigator.geolocation)return no({code:0});
  navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy||0}),e=>no(e),{enableHighAccuracy:true,timeout:15000,maximumAge:0})})}
const distM=(a,b,c,d)=>{const R=6371000,r=Math.PI/180,x=(c-a)*r,y=(d-b)*r,h=Math.sin(x/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin(y/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
const geoMsg=e=>e&&e.code===1?'لازم تسمح للموقع (Location) للصفحة من إعدادات المتصفح':'مش قادر أحدد مكانك. شغّل الـ GPS وجرّب تاني';
async function geoOk(st){
  if(!S.cfg||!S.cfg.geoLock)return true;
  const b=(S.cfg.branches||[]).find(x=>x.id===devBranch(st));
  if(!b||b.lat==null||b.lng==null)return geoBlock(st,'المدير لسه ماحددش مكان الفرع. اطلب منه يحدده من الإعدادات.');
  const rad=S.cfg.geoRadius||150;
  let p;try{p=await getPos()}catch(e){return geoBlock(st,geoMsg(e))}
  const d=distM(p.lat,p.lng,b.lat,b.lng);
  if(d-Math.min(p.acc,60)<=rad)return true;
  return geoBlock(st,'إنت بعيد عن المحل (حوالي '+(d>=1000?(d/1000).toFixed(1)+' كم':Math.round(d)+' متر')+'). الحضور والانصراف من جوه المحل بس.');
}
function geoBlock(st,msg){
  openModal('<div class="result"><div class="ic err">'+CROSS+'</div><h2>مش في المحل</h2><p class="muted">'+esc(msg)+'</p><div class="actions" style="justify-content:center"><button class="btn pri" id="gb-re">جرّب تاني</button><button class="btn" data-act="close">إلغاء</button></div></div>');
  $('#gb-re').onclick=()=>{closeModal();doAction(st)};
  return false;
}
async function doAction(st){
  if(!S.loaded.att){toast('استنى ثانية والنظام يحمّل');return}
  if(S.cfg&&S.cfg.geoLock){toast('بحدد مكانك...');if(!(await geoOk(st)))return}
  const o=openRec(st.id);
  if(o){
    const rem=remainMin(o);
    if(rem>(S.cfg.earlyTol==null?10:S.cfg.earlyTol))return earlySheet(st,o,rem);
    return finishOut(st,o,null);
  }
  const pp=permPending(st);
  if(pp)return backAsk(st,pp);
  const now=Date.now(),own=shiftOn(st,dkey(now)),alt=swapCandidate(st,own,now);
  if(alt)return swapAsk(st,own,alt);
  return punchIn(st,own,false);
}
/* استئذان لسه مرجعش منه: آخر سجل اتقفل باستئذان ومفيش بعده سجل */
function permPending(st){
  const now=Date.now();
  const l=S.att.filter(a=>a.staffId===st.id&&a.outAt&&a.earlyLeave&&a.earlyLeave.perm&&now-a.outAt<PERM_WIN&&a.permOk!=='left').sort((a,b)=>b.outAt-a.outAt)[0];
  if(!l)return null;
  return S.att.some(a=>a.staffId===st.id&&a.inAt>=l.outAt)?null:l;
}
function backAsk(st,l){
  const first=st.name.split(' ')[0],gap=(Date.now()-l.outAt)/60000;
  openModal('<div class="result"><div class="ic">'+CHECK+'</div><h2>رجعت من الاستئذان يا '+esc(first)+'؟</h2><p>استأذنت الساعة <b class="num">'+fmtT(l.outAt)+'</b> ومرّ <b class="num">'+fmtDur(gap)+'</b></p>'+
    '<div class="actions" style="justify-content:center"><button class="btn pri" id="bk-yes">أيوا، هكمّل الشيفت</button><button class="btn" id="bk-no">لأ، حضور جديد</button></div><button class="linkbtn" data-act="close">إلغاء</button></div>');
  $('#bk-yes').onclick=()=>{closeModal();punchBack(st,l)};
  $('#bk-no').onclick=()=>{closeModal();const now=Date.now(),own=shiftOn(st,dkey(now));punchIn(st,own,false)};
}
async function punchBack(st,l){
  if(punching)return;
  if(S.skew>110000){toast('ساعة الجهاز متقدمة '+Math.round(S.skew/60000)+' دقيقة. ظبطها الأول وبعدين بصّم.');return}
  punching=true;setTimeout(()=>{punching=false},4000);
  const inAt=Date.now();
  const rec={staffId:st.id,name:st.name,branch:l.branch||devBranch(st),date:l.date,inAt,outAt:null,shiftId:l.shiftId||null,shiftStart:l.shiftStart||null,lateMin:0,manual:false,ts:firebase.firestore.FieldValue.serverTimestamp()};
  const ref=S.db.doc('attendance/'+st.id+'_'+(Math.floor(inAt/300000)*300000));
  if(!(await wr(()=>ref.set(rec))))return showResult({kind:'err'});
  rec.id=ref.id;
  const list=S.att.filter(a=>a.id!==rec.id).concat([rec]),oldEnd=baseEndOf(permChain(l,list)[0]),newEnd=shiftEndOf(rec,list);
  showResult({kind:'back',st,rec,gap:(inAt-l.outAt)/60000,oldEnd,newEnd,undo:()=>ref.delete()});
  push('↩️ '+st.name+' رجع من الاستئذان '+fmtT(inAt)+(newEnd?' - شيفته هيخلص '+fmtT(newEnd):''),'leave');
}
/* لو الموظف جاي قريب من شيفت تاني (مش شيفته) نسأله: بتبدّل الشيفت النهارده؟ */
function swapCandidate(st,own,now){
  if(!own||isOffOn(st,dkey(now)))return null;
  const grace=S.cfg.grace||0,offOwn=offsetOf(now,own.start);
  if(offOwn==null||Math.abs(offOwn)<120)return null;
  let best=null;
  (S.cfg.shifts||[]).forEach(x0=>{if(x0.id===own.id)return;const x=effSh(x0,dkey(now)),o=offsetOf(now,x.start);
    if(o!=null&&o>=-120&&o<=grace&&(best===null||Math.abs(o)<Math.abs(best.o)))best={sh:x,o}});
  return best?best.sh:null;
}
function swapAsk(st,own,alt){
  const first=st.name.split(' ')[0];
  openModal('<div class="result"><div class="ic out">'+WAVE+'</div><h2>إنت بتبدّل الشيفت النهارده يا '+esc(first)+'؟</h2>'+
    '<p>شيفتك <b>'+esc(own.name)+'</b> ('+fmtHM(own.start)+') وإنت جاي دلوقتي قريب من شيفت <b>'+esc(alt.name)+'</b> ('+fmtHM(alt.start)+')</p>'+
    '<div class="actions" style="justify-content:center"><button class="btn pri" id="sa-yes">أيوا، بدّلت</button><button class="btn" id="sa-no">لأ</button></div></div>');
  $('#sa-yes').onclick=()=>{closeModal();punchIn(st,alt,true)};
  $('#sa-no').onclick=()=>{closeModal();punchIn(st,own,false)};
}
/* ---------- ساعة الجهاز: لو متقدمة أكتر من دقيقتين السيرفر بيرفض البصمة، فنكتشف الفرق من تاريخ استجابة الموقع ونبلّغ بوضوح ---------- */
async function checkSkew(){
  try{const t0=Date.now(),r=await fetch(location.pathname+'?_='+t0,{method:'HEAD',cache:'no-store'}),d=r.headers.get('Date'),t1=Date.now();
    if(!d)return;const srv=new Date(d).getTime();if(!isFinite(srv))return;
    S.skew=Math.round(t1-(srv+(t1-t0)/2));skewBar();
  }catch(e){}
}
function skewBar(){
  let b=document.getElementById('skewbar');const m=Math.round(Math.abs(S.skew||0)/60000);
  if(!S.skew||Math.abs(S.skew)<90000){if(b)b.remove();return}
  if(!b){b=document.createElement('div');b.id='skewbar';b.setAttribute('role','alert');document.body.appendChild(b)}
  b.textContent='ساعة الجهاز '+(S.skew>0?'متقدمة':'متأخرة')+' حوالي '+m+' دقيقة. ظبطها من إعدادات الجهاز (التاريخ والوقت تلقائي) وإلا البصمات ممكن تترفض أو تتسجل غلط.';
}
let punching=false;
async function punchIn(st,sh,swapped){
  if(punching)return;
  if(S.skew>110000){toast('ساعة الجهاز متقدمة '+Math.round(S.skew/60000)+' دقيقة. ظبطها الأول وبعدين بصّم.');return}
  punching=true;setTimeout(()=>{punching=false},4000);
  const inAt=Date.now(),start=sh?sh.start:null;
  const rec={staffId:st.id,name:st.name,branch:devBranch(st),date:dkey(inAt),inAt,outAt:null,shiftId:sh?sh.id:null,shiftStart:start,lateMin:lateFor(st,dkey(inAt),inAt,start,S.cfg.grace||0),manual:false,ts:firebase.firestore.FieldValue.serverTimestamp()};
  const ref=S.db.doc('attendance/'+st.id+'_'+(Math.floor(inAt/300000)*300000));/* نفس الدوا ٥ دقايق = نفس المستند، فمستحيل يتكرر الحضور */
  if(!(await wr(()=>ref.set(rec))))return showResult({kind:'err'});
  showResult({kind:'in',st,rec,undo:()=>ref.delete()});
  afterIn(st,rec);
  forgotNotice(st).catch(()=>{});
  if(swapped&&sh)push('🔄 '+st.name+' بدّل شيفته النهارده لشيفت '+sh.name+' ('+fmtHM(sh.start)+')'+(brName(rec.branch)?' ('+brName(rec.branch)+')':''),'swap');
}

/* لو الموظف نسي يسجّل انصراف قبل كده: أول ما يسجّل حضور يتنبّه، ويعرف حسب كام مرة ونسبة المسموح في الشهر */
async function forgotNotice(st){
  const q=await S.db.collection('attendance').where('staffId','==',st.id).get();
  const today=S.today,ym=today.slice(0,7),now=Date.now(),days={};
  mapDocs(q).forEach(r=>{if(!r.date||r.date.slice(0,7)!==ym||r.outAt||!r.inAt)return;if(r.date<today||now-r.inAt>=OPEN_MAX){(days[r.date]=days[r.date]||[]).push(r)}});
  const ks=Object.keys(days).sort();if(!ks.length)return;
  const k=ks[ks.length-1],rid=days[k][0].id;let seen='';try{seen=localStorage.getItem('tidyrun.fg.'+rid)||''}catch(e){}
  if(seen)return;try{localStorage.setItem('tidyrun.fg.'+rid,'1')}catch(e){}
  const pb=S.pub[st.id],free=pb&&typeof pb.ff==='number'?pb.ff:5,n=ks.length,left=Math.max(0,free-n);
  const yday=addDays(today,-1),when=k===yday?'امبارح':'يوم '+fmtDate(k);
  const tail=n>free?'وده بعد ما عدّيت المسموح ('+free+' مرات في الشهر)، فهيتحسب عليك خصم. افتكر تسجّل انصرافك كل يوم.':'باقيلك '+left+(left===1?' مرة':' مرات')+' بس الشهر ده ('+free+' مرات مسموحة)، وبعدها كل نسيان بيتخصم.';
  openModal('<h2>⚠️ نسيت تسجّل انصراف</h2><p style="font-size:1.1rem;line-height:1.8;margin:0"><b>'+esc(st.name)+'</b>، إنت نسيت تسجّل انصراف '+esc(when)+'، واتحسبت عليك مرة نسيان (رقم '+n+' الشهر ده).<br>'+tail+'</p><div class="actions"><button class="btn pri" data-act="close" style="min-height:52px">تمام، فهمت</button></div>');
}
/* استئذان: الحضور بعد الاستئذان بيكمّل نفس الشيفت. سلسلة: السجل اللي قفل باستئذان (earlyLeave.perm) ← السجل اللي بعده */
const PERM_WIN=12*3600e3;
function permPrev(o,list){
  let best=null;(list||S.att).forEach(p=>{if(p.id===o.id||p.staffId!==o.staffId||!p.outAt||!(p.earlyLeave&&p.earlyLeave.perm))return;
    if(p.outAt<=o.inAt&&o.inAt-p.outAt<PERM_WIN&&(!best||p.outAt>best.outAt))best=p});
  return best;
}
function permChain(o,list){const ch=[o];let g=0;while(g++<6){const p=permPrev(ch[0],list);if(!p)break;ch.unshift(p)}return ch}
function permGapMin(ch){let g=0;for(let i=0;i<ch.length-1;i++)g+=Math.max(0,ch[i+1].inAt-ch[i].outAt);return g/60000}
function baseEndOf(r){
  if(!r||!r.shiftStart)return null;const off=offsetOf(r.inAt,r.shiftStart);if(off==null)return null;
  return r.inAt-off*60000+hoursOf(r)*3600e3;
}
function shiftEndOf(o,list){
  if(!o)return null;const ch=permChain(o,list),b=baseEndOf(ch[0]);
  return b==null?null:b+permGapMin(ch)*60000;
}
function remainMin(o){const e=shiftEndOf(o);return e?Math.ceil((e-Date.now())/60000):0}
async function finishOut(st,o,early){
  const outAt=Date.now(),ref=S.db.doc('attendance/'+o.id),patch=early?{outAt,earlyLeave:early}:{outAt};
  let saved=false;
  if(early&&early.mins){   // مدة الاستئذان محتاجة قاعدة محدّثة؛ لو القواعد لسه قديمة نسجّل الاستئذان من غيرها بدل ما يفشل
    try{await Promise.race([ref.update(patch),new Promise((_,rj)=>setTimeout(()=>rj({code:'slow'}),4000))]);saved=true}
    catch(e){if(e&&e.code==='permission-denied'){const e2=Object.assign({},early);delete e2.mins;saved=await wr(()=>ref.update({outAt,earlyLeave:e2}))}else saved=await wr(()=>ref.update(patch))}
  }else saved=await wr(()=>ref.update(patch));
  if(!saved)return showResult({kind:'err'});
  if(early&&early.perm)push('🙋 '+st.name+' استأذن '+fmtT(outAt)+' وهيرجع'+(early.mins?' بعد '+fmtDur(early.mins):'')+' (باقي '+fmtDur(early.rem)+' على نهاية الشيفت)'+(brName(o.branch)?' ('+brName(o.branch)+')':'')+(permInformed(early)?' - استأذن من '+early.to:' - لسه ماستأذنش، محتاج قرارك'),permInformed(early)?'leave':'perm');
  else if(early)push('🚪 '+st.name+' انصرف بدري '+fmtDur(early.rem)+' قبل نهاية الشيفت'+(brName(o.branch)?' ('+brName(o.branch)+')':'')+' وبلّغ '+early.to+' - الساعة '+fmtT(outAt),'leave');
  showResult({kind:'out',st,rec:o,outAt,early,undo:()=>ref.update({outAt:null,earlyLeave:null})});
}
const PERM_DUR=[[30,'نص ساعة'],[60,'ساعة'],[120,'ساعتين'],[180,'3 ساعات'],[240,'4 ساعات'],[0,'مش عارف']];
function permSheet(st,o,rem){
  const owners=(S.cfg.owners&&S.cfg.owners.length?S.cfg.owners:[]);let mins=60;
  openModal('<div class="pm-h"><h2>هتغيب قد إيه؟</h2><div class="chips" id="pm-d">'+PERM_DUR.map(d=>'<button class="chip" data-pd="'+d[0]+'" aria-pressed="'+(d[0]===mins)+'">'+d[1]+'</button>').join('')+'</div>'+
    '<h2>استأذنت من مين؟</h2></div>'+
    '<div class="pm-l">'+owners.map((n,i)=>'<button class="btn" data-ow="'+i+'">'+esc(n)+'</button>').join('')+
    '<button class="btn" id="pm-none">لسه ماستأذنتش (المدير يقرّر)</button></div>'+
    '<div class="pm-f"><small class="muted">لما ترجع بصّم حضور وهتكمّل شيفتك، ونهايته بتتأخر بقدر غيابك.</small><button class="linkbtn" data-act="close">لأ، هكمّل شغل</button></div>','psh');
  document.querySelectorAll('[data-pd]').forEach(b=>b.onclick=()=>{mins=Number(b.dataset.pd);document.querySelectorAll('[data-pd]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))});
  const go=to=>{closeModal();const e={to,rem,perm:true};if(mins>0)e.mins=mins;finishOut(st,o,e)};
  document.querySelectorAll('[data-ow]').forEach(b=>b.onclick=()=>{b.disabled=true;go(owners[Number(b.dataset.ow)])});
  $('#pm-none').onclick=()=>go('لسه ماستأذنش');
}
const permInformed=e=>!!(e&&e.perm&&e.to&&e.to!=='لسه ماستأذنش'&&e.to!=='—');
function earlySheet(st,o,rem){
  const end=shiftEndOf(o),owners=(S.cfg.owners&&S.cfg.owners.length?S.cfg.owners:[]);
  openModal('<div class="result"><div class="ic out">'+WAVE+'</div><h2>لسه بدري يا '+esc(st.name.split(' ')[0])+'</h2>'+
    '<p>باقيلك <b class="num">'+fmtDur(rem)+'</b> على نهاية الشيفت (الساعة <b class="num">'+fmtT(end)+'</b>)</p>'+
    '<div class="actions" style="justify-content:center"><button class="btn pri" data-act="close">أكمّل شغل</button>'+(S.cfg.permitOn!==false?'<button class="btn" id="el-perm">هستأذن وأرجع</button>':'')+'<button class="btn" id="el-go">همشي بدري</button></div></div>');
  if($('#el-perm'))$('#el-perm').onclick=()=>permSheet(st,o,rem);
  $('#el-go').onclick=()=>{
    if(!owners.length){closeModal();return finishOut(st,o,{to:'—',rem})}
    openModal('<div class="result"><h2>بلّغت مين؟</h2><p class="muted" style="margin:0">اختار اللي استأذنته. هيوصله إشعار بانصرافك.</p>'+
      '<div class="list" style="width:100%">'+owners.map((n,i)=>'<button class="btn" data-ow="'+i+'" style="width:100%;min-height:52px">'+esc(n)+'</button>').join('')+'</div>'+
      '<button class="linkbtn" data-act="close">لأ، هكمّل شغل</button></div>');
    document.querySelectorAll('[data-ow]').forEach(b=>b.onclick=()=>{b.disabled=true;closeModal();finishOut(st,o,{to:owners[Number(b.dataset.ow)],rem})});
  };
}
const CHECK='<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const WAVE='<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';
const CROSS='<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function showResult(r){
  let body;
  if(r.kind==='err'){
    body='<div class="ic err">'+CROSS+'</div><h2>مااتسجلش</h2><p class="muted">حصلت مشكلة في الحفظ. جرب تاني.</p><button class="btn pri" data-act="close">تمام</button>';
  }else{
    const first=r.st.name.split(' ')[0];
    if(r.kind==='back'){
      body='<div class="ic">'+CHECK+'</div><h2>حمدالله على السلامة يا '+esc(first)+'</h2><p>رجعت الساعة <b class="num">'+fmtT(r.rec.inAt)+'</b> بعد استئذان '+esc(fmtDur(r.gap))+'</p>'+
        '<span class="pill ok">بتكمّل الشيفت</span><p style="margin-top:10px">شيفتك هيخلص الساعة <b class="num">'+fmtT(r.newEnd)+'</b>'+(r.oldEnd&&Math.abs(r.newEnd-r.oldEnd)>=60000?' بدل <b class="num">'+fmtT(r.oldEnd)+'</b>':'')+'</p>';
    }else if(r.kind==='in'){
      const sh=shiftAt(r.rec.shiftId,r.rec.date)||shiftOn(r.st,r.rec.date),late=r.rec.lateMin;
      body='<div class="ic">'+CHECK+'</div><h2>'+(new Date().getHours()<12?'صباح الخير':'مساء الخير')+' يا '+esc(first)+'</h2>'+
        '<p>حضورك اتسجل الساعة <b class="num">'+fmtT(r.rec.inAt)+'</b></p>'+
        (late?'<span class="pill warn">متأخر '+fmtDur(late)+'</span>':'<span class="pill ok">في الميعاد</span>')+
        (sh?'<small>شيفت '+esc(sh.name)+' من '+fmtHM(sh.start)+(r.rec.shiftId&&r.rec.shiftId!==shiftIdOn(r.st,r.rec.date)?' (بدّلت الشيفت)':'')+'</small>':'');
    }else{
      body='<div class="ic out">'+WAVE+'</div><h2>مع السلامة يا '+esc(first)+'</h2><p>انصرافك اتسجل الساعة <b class="num">'+fmtT(r.outAt)+'</b></p>'+
        '<span class="pill">اشتغلت '+fmtDur((r.outAt-r.rec.inAt)/60000)+'</span>'+(r.early&&r.early.perm?' <span class="pill warn">استئذان · هترجع تكمّل</span>':r.early?' <span class="pill warn">انصراف بدري · بلّغت '+esc(r.early.to)+'</span>':'');
    }
    if(r.kind==='out'&&window.ThrillsStock&&ThrillsStock.hasItems())body+='<div class="chk"><b>قبل ما تمشي، اتأكد:</b><button class="btn" id="ck-w">سجّلت كل الهدر؟</button><button class="btn" id="ck-r">سجّلت أي طلبية استلمتها؟</button><button class="btn" id="ck-l">في خامة خلصت أو قربت تخلص؟</button><small class="muted">ولو نسيت تسجّل طلب بيع، سجّله دلوقتي قبل ما تمشي.</small></div><div id="ck-box"></div>';
    body+='<div class="actions" style="justify-content:center"><button class="btn pri" data-act="close">تمام</button><button class="btn" id="undo">غلطت؟ تراجع</button></div><div class="bar-t"><i></i></div>';
  }
  openModal('<div class="result">'+body+'</div>');
  const u=$('#undo');
  if(u)u.onclick=async()=>{u.disabled=true;if(await wr(r.undo)){closeModal();toast('اتلغى التسجيل')}else u.disabled=false};
  if(r.kind==='out'&&$('#ck-w')){
    $('#ck-w').onclick=()=>{clearTimeout(resultT);ThrillsStock.kioskOpen(r.st.id,'waste')};
    $('#ck-r').onclick=()=>{clearTimeout(resultT);ThrillsStock.kioskOpen(r.st.id,'recv')};
    $('#ck-l').onclick=async e=>{
      clearTimeout(resultT);const b=e.currentTarget,box=$('#ck-box');b.disabled=true;
      let l=null;try{l=await ThrillsStock.lowItems()}catch(x){}
      b.disabled=false;
      if(l==null){box.innerHTML='<p class="muted">مش قادر أحمّل المخزون دلوقتي.</p>';return}
      if(!l.length){box.innerHTML='<p class="pill ok">مفيش خامة ناقصة</p>';return}
      box.innerHTML='<div class="list" style="width:100%">'+l.map(x=>'<div class="item"><div class="who"><b>'+esc(x.name)+'</b></div><span class="pill warn">'+esc(x.txt)+'</span></div>').join('')+'</div><button class="btn pri" id="ck-s">بلّغ المدير</button>';
      $('#ck-s').onclick=async ev=>{
        const bb=ev.currentTarget;bb.disabled=true;
        const ok=await claimAlert('stock_'+r.st.id+'_'+Date.now(),'stock',r.st,'📦 '+r.st.name+' بلّغ عن خامات ناقصة: '+l.map(x=>x.name+' ('+x.txt+')').join('، ').slice(0,230));
        bb.outerHTML=ok?'<p class="pill ok">اتبلّغ المدير</p>':'<p class="muted">ماتبعتش. كلّم المدير.</p>';
      };
    };
  }
  if(r.kind!=='err')resultT=setTimeout(closeModal,r.kind==='out'&&$('#ck-w')?60000:9000);
}

/* ---------- admin ---------- */
/* ---------- admin auth ---------- */
const isStandalone=()=>{try{return window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}};
function enterAdmin(restore){S.view='admin';S.tab='home';
  try{if(S.adm.keep){localStorage.setItem('tidyrun.admView','1');const x=localStorage.getItem('tidyrun.admTab');if(restore&&x&&SECT_().some(s=>s[2].indexOf(x)>=0))S.tab=x}}catch(e){}
  S.adm.until=Date.now()+5*60000;S.adm.date=S.today;S.adm.branch='all';render()}
function logout(){
  S.view='kiosk';S.draft=null;S.isAdmin=false;closeModal();if(window.ThrillsCost)window.ThrillsCost.clear();if(window.ThrillsStock)window.ThrillsStock.clear();if(window.ThrillsPay)window.ThrillsPay.clear();if(window.ThrillsAcct)window.ThrillsAcct.clear();if(window.ThrillsDash)window.ThrillsDash.clear();
  try{localStorage.removeItem('tidyrun.keep');localStorage.removeItem('tidyrun.admView');localStorage.removeItem('tidyrun.admTab')}catch(e){}
  if(S.auth){const paired=!!devCreds();S.auth.signOut().catch(()=>{}).then(()=>{if(paired)location.reload()})}
  render();
}
function authMsg(e){
  const c=e&&e.code||'';
  if(/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c))return 'الإيميل أو الباسورد غلط';
  if(c==='auth/too-many-requests')return 'محاولات كتير. استنى شوية وجرب تاني.';
  if(c==='auth/network-request-failed')return 'مفيش نت. جرب تاني.';
  if(c==='auth/operation-not-allowed')return 'تسجيل الدخول بالإيميل مش مفعّل في Firebase. راجع خطوات README.';
  if(c==='auth/email-already-in-use')return 'الإيميل ده مستخدم قبل كده.';
  if(c==='auth/weak-password')return 'الباسورد ضعيف. استخدم 8 حروف أو أكتر.';
  if(c==='auth/invalid-email')return 'الإيميل مكتوب غلط.';
  return 'حصلت مشكلة. جرب تاني.';
}
function loginForm(inline){
  const eye='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  return tidyMark()+'<h2 class="lgn-h">دخول المدير</h2><p class="lgn-sub">سجّل دخولك عشان تفتح لوحة المدير.</p>'+
    '<form id="lf" class="lgn-f" novalidate>'+
    '<label class="f">الإيميل<input id="l-em" class="inp" type="email" autocomplete="username" inputmode="email" enterkeyhint="next" autocapitalize="none" spellcheck="false" dir="ltr" required></label>'+
    '<label class="f">الباسورد<span class="pwwrap"><input id="l-pw" class="inp" type="password" autocomplete="current-password" enterkeyhint="go" autocapitalize="none" dir="ltr" required><button class="eye" type="button" id="l-eye" aria-label="إظهار الباسورد" aria-pressed="false">'+eye+'</button></span></label>'+
    '<label class="keep"><input id="l-keep" type="checkbox" checked><span><b>فضّلني داخل على الجهاز ده</b><small>مناسب لموبايلك إنت بس.</small></span></label>'+
    '<div class="err" id="l-err" role="alert" aria-live="polite"></div>'+
    '<button class="btn pri lg lgn-go" id="l-go" type="submit">دخول</button>'+
    '<div class="lgn-more"><button class="linkbtn" type="button" id="l-rs">نسيت الباسورد</button>'+(inline?'':'<button class="linkbtn" type="button" data-act="close">إلغاء</button>')+'</div></form>';
}
function bindLogin(){
  const err=m=>{const e=$('#l-err');if(e)e.textContent=m};
  $('#l-eye').onclick=()=>{const i=$('#l-pw'),on=i.type==='password';i.type=on?'text':'password';$('#l-eye').setAttribute('aria-pressed',on?'true':'false')};
  $('#l-rs').onclick=async()=>{
    const em=$('#l-em').value.trim();if(!em){err('اكتب الإيميل الأول');$('#l-em').focus();return}
    try{await S.auth.sendPasswordResetEmail(em);err('');toast('لو الإيميل ده هو المدير هيوصله لينك تغيير الباسورد')}catch(e){err(authMsg(e))}
  };
  $('#lf').onsubmit=async ev=>{
    ev.preventDefault();const em=$('#l-em').value.trim(),pw=$('#l-pw').value,keep=$('#l-keep').checked;
    if(!em){err('اكتب الإيميل');$('#l-em').focus();return}
    if(!pw){err('اكتب الباسورد');$('#l-pw').focus();return}
    $('#l-go').disabled=true;err('');
    try{
      await S.auth.setPersistence(keep?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION);
      const cred=await S.auth.signInWithEmailAndPassword(em,pw);
      const d=await S.db.doc('admins/'+cred.user.uid).get();
      if(!d.exists){await S.auth.signOut();err('الحساب ده مش حساب المدير');$('#l-go').disabled=false;return}
      if(window.TIDY)window.TIDY.setRole(d.data());
      S.isAdmin=true;S.adm.keep=keep;try{keep?localStorage.setItem('tidyrun.keep','1'):localStorage.removeItem('tidyrun.keep')}catch(e){}
      S.needPair=false;startData();subAlerts();closeModal();enterAdmin();
    }catch(e){err(authMsg(e));$('#l-go').disabled=false;const p=$('#l-pw');if(p){p.select&&p.select()}}
  };
}
function adminLogin(){
  if(S.isAdmin){enterAdmin();return}
  openModal('<div class="lgn">'+loginForm(false)+'</div>');bindLogin();
  if(!(window.matchMedia&&matchMedia('(pointer:coarse)').matches))setTimeout(()=>{const e=$('#l-em');if(e)e.focus()},60);
}
function resetPw(){
  const em=S.fbUser&&S.fbUser.email;if(!em)return;
  S.auth.sendPasswordResetEmail(em).then(()=>toast('بعتنا لينك تغيير الباسورد على '+em)).catch(e=>toast(authMsg(e)));
}
let unsubAlerts=null;
function subAlerts(){
  if(unsubAlerts||!S.db)return;
  unsubAlerts=S.db.collection('alerts').orderBy('ts','desc').limit(60).onSnapshot(q=>{S.alerts=mapDocs(q);inval('alerts')},()=>{});
}
let deferredPrompt=null;
/* شريط الاشتراك / ترقية الباقة: نفتح "حسابي والاشتراك" جوه الإعدادات بدل صفحة منفصلة. لو المدير مش جوه لوحة الإدارة، الرابط القديم يشتغل عادي */
window.addEventListener('tidy:open-acct',e=>{
  try{
    if(S.view!=='admin'||!S.cfg||!(window.TIDY&&window.TIDY.isOwner))return;
    e.detail.handled=true;S.tab='settings';S.draft=newDraft(S.cfg);render();
    setTimeout(()=>{const b=document.getElementById('tidy-acctbox');if(b)b.scrollIntoView({block:'start',behavior:'smooth'})},60);
  }catch(x){}
});
document.addEventListener('click',e=>{
  const a=e.target.closest&&e.target.closest('[data-upg]');if(!a)return;
  const h={handled:false};try{window.dispatchEvent(new CustomEvent('tidy:open-acct',{detail:h}))}catch(x){}
  if(h.handled){e.preventDefault();const m=document.getElementById('modal');if(m){m.hidden=true;m.innerHTML=''}}
});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e});
function installApp(){
  if(deferredPrompt){deferredPrompt.prompt();deferredPrompt=null;return}
  if(isStandalone()){toast('التطبيق متثبّت بالفعل');return}
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  openModal('<h2>تثبيت التطبيق</h2><p style="margin:0">'+(ios?'من Safari: اضغط زر المشاركة (المربع اللي فيه سهم لفوق) ثم اختار "Add to Home Screen" (إضافة إلى الشاشة الرئيسية).':'من قايمة المتصفح (النقط الثلاث): اختار "Install app" أو "Add to Home screen" (تثبيت التطبيق).')+'</p><div class="actions"><button class="btn pri" data-act="close">تمام</button></div>');
}

/* ---------- alerts (Push حقيقي عن طريق FCM) ---------- */
function newTopic(){const a=new Uint8Array(12);crypto.getRandomValues(a);return 'tidy-'+Array.from(a).map(x=>(x%36).toString(36)).join('')}
function push(msg,kind){
  /* إشعار Push حقيقي (FCM) لكل أجهزة المدير المفعّلة. السيرفر هو اللي بيبعت */
  try{if(window.TidyPush&&S.db)window.TidyPush.notify(S.db,'manager',((S.cfg&&S.cfg.shopName)||'Tidy')+' - الحضور',msg,kind,'manager')}catch(e){}
}
async function claimAlert(id,kind,st,msg){
  if(!S.db||!S.cfg||S.sent.has(id))return false;
  S.sent.add(id);
  /* بنفتكر اللي اتبعت في الجهاز نفسه، علشان إعادة تحميل الصفحة ماتكتبش نفس التنبيه تاني (توفير كتابات) */
  let tq='';try{tq=new URLSearchParams(location.search).get('t')||''}catch(e){}const lk='tidyrun.sent.'+tq;let lsd={};
  try{lsd=JSON.parse(localStorage.getItem(lk)||'{}')}catch(e){}
  const nowT=Date.now();
  if(lsd[id]&&nowT-lsd[id]<3*86400e3)return false;
  const mark=()=>{try{Object.keys(lsd).forEach(k=>{if(nowT-lsd[k]>3*86400e3)delete lsd[k]});lsd[id]=nowT;localStorage.setItem(lk,JSON.stringify(lsd))}catch(e){}};
  const ref=S.db.doc('alerts/'+id);
  const data={kind,staffId:st?st.id:'',name:st?st.name:'',branch:st&&st.branch?st.branch:'',msg,date:dkey(Date.now()),ts:firebase.firestore.FieldValue.serverTimestamp()};
  try{
    if(S.isAdmin){const s=await ref.get();if(s.exists){mark();return false}}
    await Promise.race([ref.set(data),new Promise((_,rj)=>setTimeout(()=>rj({code:'slow'}),6000))]);
  }catch(e){return false}
  mark();push(msg,kind);return true;
}
function afterIn(st,rec){
  if(!S.cfg)return;
  const on=S.cfg.alertOn||{},sh=shiftAt(rec.shiftId,rec.date)||shiftOn(st,rec.date),id=st.id+'_'+rec.inAt,where=brName(rec.branch||st.branch);
  const off=sh?offsetOf(rec.inAt,sh.start):null;if(off==null)return;
  const early=S.cfg.earlyMin==null?30:S.cfg.earlyMin;
  if(rec.lateMin>0){if(on.late!==false)claimAlert('late_'+id,'late',st,'⏰ '+st.name+' اتأخر '+fmtDur(rec.lateMin)+(where?' ('+where+')':'')+' - حضر '+fmtT(rec.inAt))}
  else if(-off>=early&&early>0){if(on.early!==false)claimAlert('early_'+id,'early',st,'⭐ '+st.name+' حضر بدري '+fmtDur(-off)+(where?' ('+where+')':'')+' - الساعة '+fmtT(rec.inAt))}
}
function sweep(){
  if(!S.db||!S.cfg||!S.loaded.staff||!S.loaded.att)return;
  const on=S.cfg.alertOn||{},now=Date.now(),today=S.today,wd=fromKey(today).getDay();
  const absAfter=(S.cfg.absentAfter==null?60:S.cfg.absentAfter)*60000,fg=(S.cfg.forgotHours==null?12:S.cfg.forgotHours)*3600e3;
  S.staff.forEach(st=>{
    if(st.active===false)return;
    const sh=shiftOn(st,today),where=brName(st.branch);
    if(on.absent!==false&&sh&&!isOffOn(st,today)){
      const start=atTime(today,sh.start);
      if(now>=start+absAfter&&now<start+14*3600e3&&(st.createdAt||0)<start&&!S.att.some(r=>r.staffId===st.id&&r.inAt>=start-4*3600e3))
        claimAlert('absent_'+st.id+'_'+today,'absent',st,'🚫 '+st.name+' لسه ماحضرش'+(where?' ('+where+')':'')+' - شيفت '+sh.name+' بدأ '+fmtHM(sh.start));
    }
    if(on.forgot!==false){
      const o=S.att.find(r=>r.staffId===st.id&&!r.outAt&&now-r.inAt>=fg);
      if(o)claimAlert('forgot_'+o.id,'forgot',st,'⚠️ '+st.name+' مسجل حضور من '+fmtT(o.inAt)+' وماسجلش انصراف'+(where?' ('+where+')':''));
    }
  });
}
function clockFlag(r){
  try{const t=r.ts&&r.ts.toMillis&&r.ts.toMillis();if(t&&!r.manual&&Math.abs(t-r.inAt)>10*60000)return '<span class="pill warn" title="وقت الجهاز مختلف عن وقت السيرفر">⚠ وقت الجهاز</span>'}catch(e){}
  return '';
}
async function testAlert(){
  if(!window.TidyPush||!S.db){toast('الإشعارات مش متاحة دلوقتي');return}
  await window.TidyPush.notify(S.db,'manager',((S.cfg&&S.cfg.shopName)||'Tidy')+' - تجربة','🔔 تجربة: الإشعارات شغالة تمام ✅','test','manager');
  toast('اتبعتت تجربة. لو الإشعارات مفعّلة هتوصلك خلال ثواني');
}
async function pushToggle(){
  const P=window.TidyPush;if(!P||!S.db)return;
  const st=P.state('manager');
  try{
    if(st==='on'){await P.disable(S.db,'manager');toast('اتقفلت الإشعارات على الجهاز ده')}
    else{await P.enable(S.db,'manager');toast('اتفعّلت الإشعارات على الجهاز ده ✅')}
  }catch(e){toast(P.errText(e))}
  const pb=document.getElementById('pushbox');if(pb)pb.outerHTML=pushBox();else if(S.tab==='alerts')render();
}
const ALERT_KINDS={late:['متأخر','warn'],early:['حضر بدري','ok'],absent:['غياب','bad'],forgot:['نسي الانصراف','warn'],test:['تجربة','']};
function pushBox(){
  const P=window.TidyPush,st=P?P.state('manager'):'unsupported';
  const L={on:['الإشعارات شغّالة على الجهاز ده ✅','أوقف الإشعارات'],off:['الإشعارات مقفولة على الجهاز ده.','فعّل الإشعارات'],blocked:['الإشعارات متمنوعة من إعدادات المتصفح. اسمح بيها للموقع وارجع جرّب.','حاول تاني'],unsupported:['المتصفح ده مش بيدعم الإشعارات. على iPhone ضيف Tidy للشاشة الرئيسية الأول (مشاركة ← إضافة للشاشة الرئيسية).','']}[st];
  return '<div id="pushbox">'+'<section class="sec"><h3>الإشعارات على موبايلك أو الكمبيوتر</h3><p style="margin:6px 0">'+L[0]+'</p>'+
    '<div class="actions">'+(L[1]?'<button class="btn sm pri" data-act="push-toggle">'+L[1]+'</button>':'')+(st==='on'?'<button class="btn sm" data-act="test-alert">ابعت إشعار تجربة</button>':'')+'</div>'+
    '<small>فعّلها مرة واحدة على كل جهاز عايز الإشعارات توصله، من غير أي تطبيق تاني.</small>'+
    '<small>التنبيهات بتتبعت وقت ما حد يسجل (تأخير / حضور بدري). تنبيه الغياب ونسيان الانصراف بيتحسب من أي جهاز مفتوح عليه التطبيق (غالباً تاب الكاشير)، فسيبه مفتوح أثناء ساعات الشغل.</small></section>'+'</div>';
}
function tabAlerts(){
  return '<h2 style="font-size:1.3rem">التنبيهات</h2>'+pushBox()+
    '<h3>آخر التنبيهات</h3><div class="list">'+(S.alerts.length?S.alerts.map(a=>{
      const k=ALERT_KINDS[a.kind]||[a.kind,''],ms=a.ts&&a.ts.toMillis?a.ts.toMillis():null;
      return '<article class="item"><span class="pill '+k[1]+'">'+esc(k[0])+'</span><div style="flex:1 1 220px"><b>'+esc(a.msg)+'</b></div><small class="num">'+(ms?esc(fmtDateY(dkey(ms)))+' '+fmtT(ms):'')+'</small></article>';
    }).join(''):'<div class="empty">مفيش تنبيهات لسه.</div>')+'</div>';
}

function adminBody(){
  const el=$('#abody');if(!el)return;
  if(hid(S.tab)){S.tab='home';render();return}
  if(isLocked(S.tab)){el.innerHTML=window.TIDY.upsell(S.tab);return}
  const __h=({home:()=>window.ThrillsHome.tab(),mirror:tabMirror,moves:()=>window.ThrillsStock.tab('moves'),count:()=>window.ThrillsStock.tab('count'),po:()=>window.ThrillsStock.tab('po'),today:tabToday,report:tabReport,staff:tabStaff,alerts:tabAlerts,ledger:()=>window.ThrillsX.tabLedger()+tabAlerts(),settings:tabSettings,orders:()=>window.ThrillsOrders.tabOrders(),oset:()=>window.ThrillsOrders.tabOset(),ings:()=>window.ThrillsCost.tab('ings'),recs:()=>window.ThrillsCost.tab('recs'),calc:()=>window.ThrillsCost.tab('calc'),stock:()=>window.ThrillsStock.tab('stock'),expiry:()=>window.ThrillsStock.tab('expiry'),payroll:()=>window.ThrillsPay.tab('payroll'),payset:()=>window.ThrillsPay.tab('payset'),exps:()=>window.ThrillsAcct.tab('exps'),pnl:()=>window.ThrillsAcct.tab('pnl'),acc:()=>window.ThrillsAcct.tab('acc')}[S.tab]||(()=>window.ThrillsAcct.tab('exps')))();
  setBody(el,__h);if(window.TidyU2)window.TidyU2.sync();
}
/* رسم محتوى الصفحة من غير رعشة: لو المحتوى ما اتغيّرش ما نلمسوش، ولو اتغيّر نحافظ على الأقسام المفتوحة ومكان التمرير */
function setBody(el,html){
  const key=S.tab;
  if(el.__k===key&&el.__html===html&&el.firstElementChild===el.__first)return;
  const same=el.__k===key&&el.firstElementChild===el.__first;
  const opens=same?new Set([].map.call(el.querySelectorAll('details[open]'),d=>(d.querySelector('summary')||{}).textContent)):null;
  const sc=same?[].map.call(el.querySelectorAll('.chips,.scroll'),c=>c.scrollLeft):null;
  const y=same?window.scrollY:null;
  el.innerHTML=html;el.__html=html;el.__k=key;el.__first=el.firstElementChild;
  if(opens)el.querySelectorAll('details').forEach(d=>{if(opens.has((d.querySelector('summary')||{}).textContent))d.open=true});
  if(sc)el.querySelectorAll('.chips,.scroll').forEach((c,i)=>{if(sc[i])c.scrollLeft=sc[i]});
  if(y!=null&&Math.abs(window.scrollY-y)>2)window.scrollTo(0,y);
}
function branchChips(cur,act){
  const brs=S.cfg.branches||[];if(brs.length<2)return '';
  return '<div class="chips">'+['all'].concat(brs.map(b=>b.id)).map(id=>'<button class="chip" data-act="'+act+'" data-b="'+esc(id)+'" aria-pressed="'+(cur===id)+'">'+(id==='all'?'كل الفروع':esc(brName(id)))+'</button>').join('')+'</div>';
}
function dayStatus(st,rs,k){
  if(rs.length)return rs.some(r=>!r.outAt&&Date.now()-r.inAt<OPEN_MAX)?'in':'done';
  if(k>S.today)return 'future';
  if(isOffOn(st,k))return 'off';
  if((k===S.today&&!shiftPassed(st))||isAddDay(st,k))return 'wait';
  return 'absent';
}
/* موظف نسي الانصراف: المدير يختار يقفلها وبس، ولا يقفلها ويحسبها عليه "نسيان انصراف" (بتظهر في التقارير) */
function fixForgot(r){
  const outDef=shiftEndOf(r)||(r.inAt+hoursOf(r)*3600e3);
  openModal('<h2>'+esc(r.name)+' نسي الانصراف</h2><p class="muted">حضر '+esc(fmtDate(r.date))+' الساعة '+fmtT(r.inAt)+' ومفيش انصراف متسجّل.</p>'+
    '<label class="f">وقت الانصراف<input id="ff-t" class="inp" type="time" value="'+hm(outDef)+'"><small>الافتراضي نهاية شيفته. عدّله لو تعرف وقت خروجه الفعلي.</small></label>'+
    '<div class="err" id="ff-err"></div>'+
    '<div class="actions" style="flex-direction:column;align-items:stretch"><button class="btn pri" data-act="ff-go" data-id="'+esc(r.id)+'" data-m="plain">اقفلها بس</button>'+
    '<button class="btn" data-act="ff-go" data-id="'+esc(r.id)+'" data-m="forgot">اقفلها واحسبها عليه نسيان انصراف</button>'+
    '<button class="btn" data-act="close">إلغاء</button></div><small class="muted">"نسيان انصراف" بيتسجل على الموظف وبيظهر في التقارير وفي سجلّه.</small>');
}
/* حضور أقدم من إمبارح (الرئيسية بتعرض نسيان الانصراف لأي يوم في الشهر) */
const olderRec=id=>{const D=window.ThrillsDash;return D&&D.rec?D.rec(id):null};
async function fixForgotGo(id,mode){
  const r=(S.att.concat(recordsFor(S.adm.date))).find(x=>x.id===id)||olderRec(id);if(!r)return;
  const ti=($('#ff-t')||{}).value;if(!ti){$('#ff-err').textContent='اكتب وقت الانصراف';return}
  let outAt=atTime(r.date,ti);while(outAt<=r.inAt)outAt+=864e5;
  const upd={outAt,manual:true,fixed:true};if(mode==='forgot')upd.forgotOut=true;
  if(!(await wr(()=>S.db.doc('attendance/'+r.id).update(upd))))return;
  auditLog('fix-forgot',r,snap(r),{inAt:r.inAt,outAt,forgotOut:mode==='forgot'});S.dayCache={};if(window.ThrillsDash)window.ThrillsDash.invalidate(r.id);closeModal();adminBody();toast(mode==='forgot'?'اتقفل واتحسب نسيان انصراف':'اتقفل عند '+fmtT(outAt));
}
const permDays=()=>{const v=Number(window.ThrillsPay&&ThrillsPay.payCfg&&ThrillsPay.payCfg().permDecideDays);return v>=0&&isFinite(v)?v:2};
function permLeft(r){const d=permDays();if(!(d>0))return '';const left=Math.ceil((r.outAt+d*864e5-Date.now())/864e5);return left>0?' · باقي '+left+(left===1?' يوم':' أيام')+' على المهلة':' · المهلة عدّت'}
const permNeed=()=>S.att.filter(r=>r.outAt&&r.earlyLeave&&r.earlyLeave.perm&&!r.permOk&&!permInformed(r.earlyLeave)).sort((a,b)=>b.outAt-a.outAt);
function permPill(r){
  const e=r.earlyLeave;if(!(e&&e.perm))return '';
  const back=S.att.some(a=>a.staffId===r.staffId&&a.id!==r.id&&a.inAt>=(r.outAt||0)&&a.inAt-(r.outAt||0)<PERM_WIN);
  const st=r.permOk==='no'?'<span class="pill bad">استئذان مرفوض</span>':(r.permOk==='ok'||permInformed(e))?'<span class="pill ok">استئذان'+(permInformed(e)&&r.permOk!=='ok'?' من '+esc(e.to):' (موافق)')+'</span>':'<span class="pill warn">استئذان محتاج قرارك</span>';
  return st+(back?'':'<span class="pill">لسه ماجاش</span>');
}
async function permDecide(id,v){
  const r=S.att.find(x=>x.id===id);if(!r)return;
  if(!(await wr(()=>S.db.doc('attendance/'+id).update({permOk:v,permBy:'admin',permAt:Date.now()}))))return;
  auditLog('perm-'+v,r,snap(r),{permOk:v});S.dayCache={};adminBody();toast(v==='ok'?'اتوافق على الاستئذان':'اتسجل رفض الاستئذان');
}
const forgotList=()=>S.att.filter(r=>!r.outAt&&Date.now()-r.inAt>=OPEN_MAX).sort((a,b)=>b.inAt-a.inAt);
function dayRows(k,branch){
  const recs=recordsFor(k);
  const staff=S.staff.filter(s=>s.active!==false&&(branch==='all'||s.branch===branch)).sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
  const rows=staff.map(st=>{const rs=recs.filter(r=>r.staffId===st.id).sort((a,b)=>a.inAt-b.inAt);let status=dayStatus(st,rs,k),carry=null;
    if(k===S.today&&status!=='in'){carry=S.att.find(r=>r.staffId===st.id&&!r.outAt&&r.date<k&&Date.now()-r.inAt<OPEN_MAX)||null;if(carry)status='in'}   // شيفت عدّى منتصف الليل: لسه جوه من إمبارح
    return{st,rs,status,carry}});
  const ids=new Set(staff.map(s=>s.id));
  recs.filter(r=>!ids.has(r.staffId)&&(branch==='all'||r.branch===branch)).forEach(r=>{
    let row=rows.find(x=>x.st.id===r.staffId);
    if(!row){row={st:{id:r.staffId,name:r.name,branch:r.branch,orphan:true},rs:[],status:'done'};rows.push(row)}row.rs.push(r)});
  const c={in:0,done:0,late:0,absent:0};
  rows.forEach(x=>{if(x.st.orphan)return;if(x.status==='in')c.in++;if(x.status==='done')c.done++;if(x.status==='absent')c.absent++;if(x.rs[0]&&x.rs[0].lateMin>0)c.late++});
  return {rows,c};
}
/* ---------- مرايا شاشة الكشك للمدير: نفس شاشة الموظفين بس للعرض ---------- */
function tabMirror(){
  const dr0=dayRows(S.today,'all'),c=dr0.c,rows=dr0.rows.filter(x=>!x.st.orphan);const brs=S.cfg.branches||[];
  const tiles=rows.filter(x=>x.status!=='off'||x.rs.length).map(x=>{
    const st=x.st,o=openRec(st.id),l=lastClosedToday(st.id);let cls='',txt='لسه ماسجلش حضور',pill='';
    if(o){cls='in';txt='حاضر من '+fmtT(o.inAt);if(o.lateMin>0)pill='<span class="pill warn">متأخر '+fmtDur(o.lateMin)+'</span>'}
    else if(l){txt='انصرف '+fmtT(l.outAt)}
    else if(x.status==='absent')pill='<span class="pill bad">غايب</span>';
    else if(x.status==='off')pill='<span class="pill">إجازة</span>';
    const br=brs.length>1&&st.branch?'<small class="muted">'+esc(brName(st.branch))+'</small>':'';
    return '<div class="tile mir '+cls+'">'+window.TidyAv.h(st)+'<span class="tname">'+esc(st.name)+'</span><span class="tst num">'+txt+'</span>'+br+pill+'</div>';
  }).join('');
  return '<section class="sec"><h3>اللي بيشوفه الموظفين على شاشة الحضور</h3><small class="muted">نفس الشاشة الرئيسية للموظفين (للعرض بس): مين جوه ومين خلّص ومين لسه. بتتحدّث لوحدها.</small>'+
    '<div class="mirbar"><span class="pill ok">جوه '+c.in+'</span><span class="pill">خلصوا '+c.done+'</span><span class="pill warn">متأخرين '+c.late+'</span><span class="pill bad">غايبين '+c.absent+'</span></div></section>'+
    '<div class="grid mirgrid">'+(tiles||'<div class="empty">لسه مفيش موظفين.</div>')+'</div>'+
    (window.ThrillsX?window.ThrillsX.bestBanner():'');
}

/* مربعات الأعداد (جوه/خلصوا/متأخرين/غايبين): بتتضغط وتفتح قايمة بسيطة بالأسماء */
const TFLT={in:x=>x.status==='in',done:x=>x.status==='done',late:x=>x.rs[0]&&x.rs[0].lateMin>0,absent:x=>x.status==='absent'};
function stChips(cur,c){
  return '<div class="chips" role="group" aria-label="الحالة">'+[['all','الكل',''],['in','جوه',c.in],['late','متأخرين',c.late],['absent','غايبين',c.absent],['done','خلصوا',c.done]].map(f=>'<button class="chip" data-act="t-flt" data-f="'+f[0]+'" aria-pressed="'+(cur===f[0])+'">'+f[1]+(f[2]!==''?' <span class="cn">'+f[2]+'</span>':'')+'</button>').join('')+'</div>';
}
function tilesHtml(c,k,br){
  const b=(cls,key,n,txt)=>'<button type="button" class="stat '+cls+'" data-act="tl" data-k="'+key+'" data-d="'+esc(k)+'" data-b="'+esc(br||'all')+'"><b class="num">'+n+'</b><span>'+txt+'</span></button>';
  return '<div class="tiles">'+b('ok','in',c.in,'جوه دلوقتي')+b('','done',c.done,'خلصوا')+b('warn','late',c.late,'متأخرين')+b('bad','absent',c.absent,'غايبين')+'</div>';
}
function tileList(key,d,br){
  const rows=dayRows(d||S.today,br||'all').rows.filter(x=>!x.st.orphan);
  const T={in:['جوه دلوقتي',x=>x.status==='in'],done:['خلصوا',x=>x.status==='done'],late:['متأخرين',x=>x.rs[0]&&x.rs[0].lateMin>0],absent:['غايبين',x=>x.status==='absent']}[key];
  if(!T)return;
  const l=rows.filter(T[1]);
  openModal('<h2>'+T[0]+' ('+l.length+')</h2>'+(l.length?'<div class="tl-list">'+l.map(x=>'<div class="tl-r"><b>'+esc(x.st.name)+'</b>'+(key!=='absent'&&x.rs[0]&&x.rs[0].lateMin>0?'<span class="pill warn">متأخر '+fmtDur(x.rs[0].lateMin)+'</span>':'')+'</div>').join('')+'</div>':'<p class="muted" style="margin:0">مفيش حد.</p>')+
    '<div class="actions"><button class="btn" data-act="close">إغلاق</button></div>');
}
function tabToday(){
  const k=S.adm.date,{rows,c}=dayRows(k,S.adm.branch);
  const pill=x=>({in:'<span class="pill ok">جوه دلوقتي</span>',done:'<span class="pill">خلّص</span>',absent:'<span class="pill bad">غايب</span>',
    wait:'<span class="pill">'+(isAddDay(x.st,k)?'يوم إضافته':'لسه ميعاده ماجاش')+'</span>',off:'<span class="pill">إجازة</span>',future:'<span class="pill">—</span>'}[x.status]);
  return '<div class="ctrl stp-row">'+dayStepper(k)+'</div>'+(window.TidyU2&&window.ThrillsLayout?window.ThrillsLayout.bar('today','<button class="btn pri" data-act="rec-new">+ تسجيل يدوي</button>',[{label:'تبديل شيفت',attrs:'data-act="swap-open"'},{label:'+ بند مالي (سلفة/مكافأة/خصم)',attrs:'data-xa="fin-open"'}]):'<div class="ctrl tools3">'+
    '<button class="btn sm" data-act="swap-open">تبديل شيفت</button><button class="btn sm" data-xa="fin-open">+ بند مالي</button><button class="btn sm pri" data-act="rec-new">+ تسجيل يدوي</button></div>')+
    (function(){const fl=forgotList();return fl.length?'<div class="best" style="background:var(--warn-bg,#F3E6C3);color:inherit"><b>'+fl.length+' تسجيل حضور من غير انصراف</b><small class="muted">'+fl.slice(0,5).map(r=>esc(r.name)+' ('+esc(r.date)+')').join('، ')+'</small><div class="actions">'+fl.slice(0,5).map(r=>'<button class="btn sm" data-act="rec-fix" data-id="'+esc(r.id)+'">اقفل '+esc(r.name.split(' ')[0])+' '+esc(r.date.slice(5))+'</button>').join('')+'</div></div>':''})()+
    '<h2 style="font-size:1.3rem">'+esc(fmtDate(k))+'</h2>'+branchChips(S.adm.branch,'a-chip')+(rows.length?stChips(S.adm.flt||'all',c):'')+
    (function(){const exp=rows.filter(x=>x.status!=='off'&&x.status!=='future').length,pr=c.in+c.done,pc=exp?Math.round(pr/exp*100):0;
      return '<section class="kpis"><div class="kpi-main"><div class="ring" style="--p:'+pc+'"><b class="num">'+pc+'%</b></div><div><b>نسبة الحضور</b><small class="muted">'+pr+' من '+exp+' موظف متوقع النهارده</small></div></div>'+
      tilesHtml(c,k,S.adm.branch)+'</section>'})()+
    '<div class="list">'+(rows.length?(S.adm.flt&&S.adm.flt!=='all'?rows.filter(TFLT[S.adm.flt]):rows).map(x=>{
      const st=x.st,rr=x.rs[0],sh=(rr&&shiftAt(rr.shiftId,k))||shiftOn(st,k),swNote=rr&&rr.shiftId&&rr.shiftId!==shiftIdOn(st,k)?'بدّل الشيفت':'';
      return '<article class="item"><div class="who">'+window.TidyAv.h(st)+'<div><b>'+esc(st.name)+'</b><small>'+
        esc([brName(st.branch),sh?sh.name+' '+fmtHM(sh.start):'',swapOf(st,k)?(swapOf(st,k).solo?'شيفت متغيّر لليوم':'تبديل مع '+swapOf(st,k).with):'',swNote].filter(Boolean).join(' · '))+'</small></div></div><div class="st">'+pill(x)+'</div><div class="tm">'+
        (x.carry?'<div><span>'+fmtT(x.carry.inAt)+' ← <span class="pill ok">لسه جوه (من إمبارح)</span></span></div>':'')+(x.rs.length?x.rs.map(r=>'<div><span>'+fmtT(r.inAt)+' ← '+(r.outAt?fmtT(r.outAt):(Date.now()-r.inAt>=OPEN_MAX?'<span class="pill bad">نسي الانصراف</span> <button class="btn sm" data-act="rec-fix" data-id="'+esc(r.id)+'">اقفله</button>':'لسه'))+'</span>'+(r.forgotOut?'<span class="pill warn">نسي الانصراف</span>':'')+
          (r.outAt?'<small>'+fmtDur((r.outAt-r.inAt)/60000)+'</small>':'')+(r.lateMin>0?'<span class="pill warn">متأخر '+fmtDur(r.lateMin)+'</span>':'')+
          (r.manual?'<small>(يدوي)</small>':'')+permPill(r)+clockFlag(r)+'<button class="btn sm" data-act="rec-edit" data-id="'+esc(r.id)+'">تعديل</button></div>').join(''):
          (st.orphan?'':'<div><button class="btn sm" data-act="rec-new" data-staff="'+esc(st.id)+'">سجّل يدوي</button></div>'))+'</div></article>';
    }).join('')||'<div class="empty">مفيش حد في الحالة دي دلوقتي. <button class="linkbtn" data-act="t-flt" data-f="all">شوف الكل</button></div>':'<div class="empty">مفيش موظفين متسجلين لسه. ضيفهم من تبويب "الموظفين".<div class="actions"><button class="btn pri" data-act="tab" data-t="staff">+ ضيف موظف</button></div></div>')+'</div>';
}

/* سجل تدقيق: كل تعديل/حذف/تسجيل يدوي من المدير بيتسجل (مين، إيه، قبل وبعد) */
const snap=r=>r?{inAt:r.inAt||null,outAt:r.outAt||null}:null;
const auditDoc=(action,rec,before,after)=>({action,recId:rec.id||'',staffId:rec.staffId||'',name:rec.name||'',date:rec.date||'',before:before||null,after:after||null,by:(S.fbUser&&S.fbUser.uid)||'',email:(S.fbUser&&S.fbUser.email)||'',ts:firebase.firestore.FieldValue.serverTimestamp()});
function auditLog(action,rec,before,after){if(window.ThrillsDash)window.ThrillsDash.touched(rec.date);try{S.db.collection('audit').add(auditDoc(action,rec,before,after)).catch(()=>{})}catch(e){}}
/* T-06: سجل المالك (مرتبات، قفل وفتح شهر، حذف، إعدادات). بيتكتب في نفس العملية، والقواعد بترفض أي اسم أو وقت مش من السيرفر. بيرجّع رقم السطر */
function olog(b,kind,ref,name,before,after){
  const id=uid('g');
  b.set(S.db.doc('olog/'+id),{kind,ref:String(ref||''),name:String(name||'').slice(0,120),before:before||null,after:after||null,by:(S.fbUser&&S.fbUser.uid)||'',email:(S.fbUser&&S.fbUser.email)||'',ts:firebase.firestore.FieldValue.serverTimestamp()});
  return id;
}
/* اللي اتغيّر بس، قبل وبعد */
function chg(a,b){const x={},y={};a=a||{};Object.keys(Object.assign({},a,b)).forEach(k=>{if(k==='createdAt'||k==='updatedAt'||k==='setupDone'||JSON.stringify(a[k])===JSON.stringify(b[k]))return;x[k]=a[k]===undefined?null:a[k];y[k]=b[k]===undefined?null:b[k]});return Object.keys(y).length?[x,y]:null}
/* حفظ config/main ومعاه سطر في السجل */
function cfgWrite(next){next=cfgOut(next);const b=S.db.batch(),d=chg(cfgOut(S.cfg),next);b.set(S.db.doc('config/main'),next);if(d)olog(b,'settings','main','',d[0],d[1]);return b.commit()}
/* records */
function recModal(rec,staffId){
  const isNew=!rec;
  const st=rec?(S.staff.find(x=>x.id===rec.staffId)||{id:rec.staffId,name:rec.name}):S.staff.find(x=>x.id===staffId);
  const date=rec?rec.date:S.adm.date;
  const active=S.staff.filter(s=>s.active!==false).sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
  if(isNew&&!active.length){toast('ضيف موظفين الأول من تبويب "الموظفين"');return}
  openModal('<h2>'+(isNew?'تسجيل يدوي':'تعديل التسجيل')+'</h2>'+
    (isNew?'<label class="f">الموظف<select id="r-st" class="inp">'+active.map(s=>'<option value="'+esc(s.id)+'"'+(st&&st.id===s.id?' selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></label>':
      '<b style="font-size:1.1rem">'+esc(st.name)+'</b>')+
    '<label class="f">التاريخ<input id="r-date" class="inp" type="date" value="'+date+'"></label>'+
    '<div class="row2"><label class="f">وقت الحضور<input id="r-in" class="inp" type="time" value="'+(rec?hm(rec.inAt):'')+'"></label>'+
    '<label class="f">وقت الانصراف<input id="r-out" class="inp" type="time" value="'+(rec&&rec.outAt?hm(rec.outAt):'')+'"><small>سيبه فاضي لو لسه جوه</small></label></div>'+
    '<div class="err" id="r-err"></div><div class="actions"><button class="btn pri" id="r-save">حفظ</button><button class="btn" data-act="close">إلغاء</button>'+
    (isNew?'':'<button class="btn bad" id="r-del" style="margin-inline-start:auto">حذف</button>')+'</div>');
  $('#r-save').onclick=async()=>{
    const d=$('#r-date').value,ti=$('#r-in').value,to=$('#r-out').value;
    if(!d||!ti){$('#r-err').textContent='اكتب التاريخ ووقت الحضور';return}
    const sid=isNew?$('#r-st').value:rec.staffId;const s=S.staff.find(x=>x.id===sid)||st;
    if(!s){$('#r-err').textContent='اختار الموظف';return}
    const inAt=atTime(d,ti);let outAt=null;if(to){outAt=atTime(d,to);if(outAt<=inAt)outAt+=864e5}
    if(inAt>Date.now()+5*60000){$('#r-err').textContent='وقت الحضور ده لسه ماجاش ('+fmtT(inAt)+'). راجع ص/م';return}
    if(outAt&&outAt>Date.now()+5*60000){$('#r-err').textContent='وقت الانصراف ده لسه ماجاش ('+fmtT(outAt)+'). راجع ص/م';return}
    const sh=shiftOn(s,d),start=sh?sh.start:(rec?rec.shiftStart:null);
    const data={staffId:sid,name:s.name,branch:rec?rec.branch:s.branch,date:d,inAt,outAt,shiftId:shiftIdOn(s,d),shiftStart:start||null,lateMin:lateFor(s,d,inAt,start,S.cfg.grace||0),manual:true};if(rec&&rec.earlyLeave)data.earlyLeave=rec.earlyLeave;
    const id=isNew?sid+'_'+inAt:rec.id;
    $('#r-save').disabled=true;
    if(await wr(()=>S.db.doc('attendance/'+id).set(data))){auditLog(isNew?'create':'edit',Object.assign({id},data),snap(rec),snap(data));S.dayCache={};closeModal();adminBody();toast('اتحفظ')}else $('#r-save').disabled=false;
  };
  const del=$('#r-del');
  if(del)del.onclick=async()=>{
    if(del.dataset.sure!=='1'){del.dataset.sure='1';del.textContent='اضغط تاني للتأكيد';return}
    if(await wr(()=>{const b=S.db.batch();b.delete(S.db.doc('attendance/'+rec.id));b.set(S.db.doc('audit/'+uid('a')),auditDoc('delete',rec,snap(rec),null));return b.commit()})){S.dayCache={};if(window.ThrillsDash)window.ThrillsDash.touched(rec.date);closeModal();adminBody();toast('اتحذف')}
  };
}

/* reports */
function weekStart(k){const d=fromKey(k);return addDays(k,-((d.getDay()+1)%7))}
function preset(n){
  const t=S.today,d=fromKey(t);
  if(n==='week')return[weekStart(t),t];
  if(n==='lastweek'){const s=addDays(weekStart(t),-7);return[s,addDays(s,6)]}
  if(n==='month')return[dkey(new Date(d.getFullYear(),d.getMonth(),1).getTime()),t];
  return[dkey(new Date(d.getFullYear(),d.getMonth()-1,1).getTime()),dkey(new Date(d.getFullYear(),d.getMonth(),0).getTime())];
}
async function runReport(){
  const R=S.rep;if(!R.from||!R.to||R.from>R.to){toast('اختار فترة صحيحة');return}
  R.loading=true;adminBody();
  try{const q=await S.db.collection('attendance').where('date','>=',R.from).where('date','<=',R.to).get();R.recs=mapDocs(q)}
  catch(e){R.recs=null;toast('مقدرتش أحمّل التقرير، جرب تاني')}
  R.loading=false;if(S.view==='admin'&&S.tab==='report')adminBody();
}
function calc(st,recs,from,to){
  const mine=recs.filter(r=>r.staffId===st.id),days=[];
  const o={days,present:0,mins:0,lateN:0,lateM:0,abs:0,forgot:0,exp:0,over:0};
  const created=st.createdAt?dkey(st.createdAt):(st.orphan?mine.reduce((m,r)=>!m||r.date<m?r.date:m,''):'')||'0000-00-00';
  const endK=(st.active===false||st.orphan)?mine.reduce((m,r)=>r.date>m?r.date:m,'0000-00-00'):null;   // موظف اتشال: الأيام بعد آخر حضور ليه مش غياب
  const inBrk=k=>(st.breaks||[]).some(x=>x&&k>=x.a&&(!x.b||k<x.b));   // موظف اتوقف ورجع: أيام الإيقاف مش غياب
  let k=from,guard=0;
  while(k<=to&&guard++<400){
    const rs=mine.filter(r=>r.date===k).sort((a,b)=>a.inAt-b.inAt);let status;
    if(rs.length){status='present';o.present++;o.exp++;
      rs.forEach(r=>{if(r.outAt){const m=(r.outAt-r.inAt)/60000;o.mins+=m;const ex=m-hoursOf(r)*60;if(ex>=10&&!r.forgotOut)o.over+=ex}if(r.forgotOut||(!r.outAt&&Date.now()-r.inAt>=OPEN_MAX))o.forgot++});
      if(rs[0].lateMin>0){o.lateN++;o.lateM+=rs[0].lateMin}}
    else if(k>S.today)status='future';
    else if((endK&&k>endK)||inBrk(k))status='after';
    else if(k<created)status='before';
    else if(isOffOn(st,k))status='off';
    else if(k===S.today&&!shiftPassed(st))status='wait';
    else if(isAddDay(st,k))status='before';
    else{status='absent';o.abs++;o.exp++}
    days.push({k,rs,status});k=addDays(k,1);
  }
  return o;
}
function reportRows(){
  const R=S.rep,recs=R.recs||[];
  const list=S.staff.filter(s=>(s.active!==false||recs.some(r=>r.staffId===s.id))&&(R.branch==='all'||s.branch===R.branch)&&(R.emp==='all'||s.id===R.emp));
  const ids=new Set(S.staff.map(s=>s.id));
  recs.forEach(r=>{if(!ids.has(r.staffId)&&(R.branch==='all'||r.branch===R.branch)&&(R.emp==='all'||r.staffId===R.emp)&&!list.some(x=>x.id===r.staffId))list.push({id:r.staffId,name:r.name,branch:r.branch,orphan:true})});
  return list.sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true})).map(st=>({st,c:calc(st,recs,R.from,R.to)}));
}
function empPick(R){
  const list=S.staff.filter(s=>s.active!==false&&(R.branch==='all'||s.branch===R.branch)).sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
  if(list.length<2&&R.emp==='all')return '';
  return '<label class="f rep-emp">الموظف<select id="r-emp" class="inp"><option value="all">كل الموظفين</option>'+list.map(s=>'<option value="'+esc(s.id)+'"'+(R.emp===s.id?' selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></label>';
}
function tabReport(){
  const R=S.rep;
  if(!R.from){const p=preset('week');R.from=p[0];R.to=p[1]}
  if(R.recs===null&&!R.loading&&!R.asked){R.asked=true;setTimeout(runReport,0)}
  let table='';
  if(R.loading)table='<div class="empty">بيحمّل التقرير...</div>';
  else if(R.recs){
    const rows=reportRows();const T={present:0,mins:0,lateN:0,lateM:0,abs:0,forgot:0,exp:0,over:0};
    rows.forEach(r=>{for(const k in T)T[k]+=r.c[k]});
    const mx=Math.max(1,...rows.map(r=>r.c.mins));
    const pct=(n,d)=>d?Math.round(n/d*100):null;
    const pp=v=>v==null?'—':'<span class="pill '+(v>=90?'ok':v>=75?'warn':'bad')+'">'+v+'%</span>';
    const kp=(c,v,l)=>'<div class="stat '+c+'"><b class="num">'+v+'</b><span>'+l+'</span></div>';
    const tot=pct(T.present,T.exp),ontime=pct(T.present-T.lateN,T.present);
    const top=(f,txt)=>{const m=rows.slice().sort((x,y)=>f(y)-f(x))[0];return m&&f(m)>0?'<li>'+txt+': <b>'+esc(m.st.name)+'</b> <span class="muted">('+f(m)+')</span></li>':''};
    const ins=top(r=>r.c.abs,'الأكتر غيابًا (يوم)')+top(r=>r.c.lateN,'الأكتر تأخيرًا (مرة)')+top(r=>Math.round(r.c.mins/60),'الأكتر ساعات (ساعة)')+top(r=>Math.round(r.c.over/60),'الأكتر ساعات إضافية (ساعة)')+top(r=>r.c.forgot,'الأكتر نسيانًا للانصراف (مرة)');
    const kpis=rows.length?(window.TidyChart?TidyChart.btn('rep'):'')+'<div class="tiles rep-kpi">'+kp('ok',pp(tot).replace(/<[^>]+>/g,''),'نسبة الحضور')+kp('',fmtDur(T.mins),'إجمالي ساعات العمل')+kp(T.over>0?'ok':'',fmtDur(T.over),'ساعات إضافية')+kp(T.lateN?'warn':'',T.lateN+' <small>('+fmtDur(T.lateM)+')</small>','مرات التأخير')+kp(T.abs?'bad':'',T.abs,'أيام غياب')+kp(T.forgot?'warn':'',T.forgot,'نسي الانصراف')+'</div>'+
      (ins?'<section class="sec"><h3>أبرز الملاحظات</h3><ul class="insights">'+ins+'</ul><small class="muted">الالتزام بالمواعيد: '+(ontime==null?'—':ontime+'%')+' من أيام الحضور كان في الميعاد.</small></section>':''):'';
    const chart=rows.length?'<section class="sec chart"><h3>ساعات العمل لكل موظف</h3>'+rows.slice().sort((a,b)=>b.c.mins-a.c.mins).slice(0,12).map(r=>'<div class="bar-r"><span class="bn">'+esc(r.st.name)+'</span><span class="bt"><i style="width:'+Math.round(r.c.mins/mx*100)+'%"></i></span><span class="bv num">'+fmtDur(r.c.mins)+'</span></div>').join('')+'</section>':'';
    table=kpis+chart+'<div class="scroll"><table class="tbl rep-tbl"><thead><tr><th>الموظف</th><th>الفرع</th><th>أيام الحضور</th><th>أيام متوقعة</th><th>نسبة الحضور</th><th>ساعات العمل</th><th>متوسط اليوم</th><th>ساعات إضافية</th><th>مرات التأخير</th><th>دقايق التأخير</th><th>أيام الغياب</th><th>نسي الانصراف</th></tr></thead><tbody>'+
      (rows.length?rows.map(r=>'<tr class="click" data-act="rep-detail" data-id="'+esc(r.st.id)+'"><td><b>'+esc(r.st.name)+'</b>'+(r.st.orphan||r.st.active===false?' <small class="muted">(اتشال)</small>':'')+'</td><td>'+esc(brName(r.st.branch))+'</td><td>'+r.c.present+'</td><td>'+r.c.exp+'</td><td>'+pp(pct(r.c.present,r.c.exp))+'</td><td>'+fmtDur(r.c.mins)+'</td><td>'+(r.c.present?fmtDur(r.c.mins/r.c.present):'—')+'</td><td>'+(r.c.over?fmtDur(r.c.over):'—')+'</td><td>'+r.c.lateN+'</td><td>'+Math.round(r.c.lateM)+'</td><td>'+
        (r.c.abs?'<span class="pill bad">'+r.c.abs+'</span>':'0')+'</td><td>'+(r.c.forgot?'<span class="pill warn">'+r.c.forgot+'</span>':'0')+'</td></tr>').join(''):'<tr><td colspan="12" class="muted">مفيش بيانات في الفترة دي.</td></tr>')+
      '</tbody>'+(rows.length?'<tfoot><tr><td>الإجمالي</td><td></td><td>'+T.present+'</td><td>'+T.exp+'</td><td>'+pp(tot)+'</td><td>'+fmtDur(T.mins)+'</td><td>'+(T.present?fmtDur(T.mins/T.present):'—')+'</td><td>'+(T.over?fmtDur(T.over):'—')+'</td><td>'+T.lateN+'</td><td>'+Math.round(T.lateM)+'</td><td>'+T.abs+'</td><td>'+T.forgot+'</td></tr></tfoot>':'')+'</table></div>'+
      '<small>اضغط على أي موظف تشوف تفاصيل أيامه. التأخير بيتحسب بعد فترة السماح اللي في الإعدادات. الساعات الإضافية = وقت الشغل الزيادة عن ساعات الشيفت (10 دقايق فأكتر).</small>';
  }
  const rh=R.recs&&!R.loading?'<div class="rep-head"><b>'+esc(shopName())+'</b><span>تقرير الحضور والانصراف</span><span>'+esc(fmtDateY(R.from))+' لحد '+esc(fmtDateY(R.to))+(R.branch!=='all'?' · '+esc(brName(R.branch)):'')+(R.emp!=='all'?' · '+esc((S.staff.find(x=>x.id===R.emp)||{}).name||''):'')+'</span><small>اتطبع '+esc(fmtDateY(S.today))+'</small></div>':'';
  return '<div class="chips">'+[['week','الأسبوع ده'],['lastweek','الأسبوع اللي فات'],['month','الشهر ده'],['lastmonth','الشهر اللي فات']].map(p=>'<button class="chip" data-act="preset" data-p="'+p[0]+'">'+p[1]+'</button>').join('')+'</div>'+
    '<div class="ctrl"><label class="f">من<input id="rfrom" class="inp" type="date" value="'+R.from+'"></label><label class="f">لحد<input id="rto" class="inp" type="date" value="'+R.to+'"></label>'+
    '<button class="btn pri" data-act="rep-run">عرض التقرير</button></div>'+branchChips(R.branch,'r-chip')+empPick(R)+rh+table+
    (R.recs&&!R.loading?'<div class="actions rep-act"><button class="btn pri" data-act="rep-xlsx">'+(R.emp!=='all'?'تحميل تقرير '+esc((S.staff.find(x=>x.id===R.emp)||{}).name||'الموظف')+' (Excel)':'تحميل Excel (ملخص + جدول الأيام + التسجيلات)')+'</button><button class="btn" data-act="rep-print">طباعة / حفظ PDF</button></div>':'');
}
/* رسم بياني لتقرير الحضور (قابل للتنزيل كصورة) */
if(window.TidyChart)TidyChart.reg('rep',function(){
  const R=S.rep,rows=reportRows();if(!R.recs||!rows.length)return null;
  const PL=TidyChart.B,top=(f,n)=>rows.map(r=>({l:r.st.name,v:f(r)})).filter(d=>d.v>0).sort((a,b)=>b.v-a.v).slice(0,n||12);
  const r1=v=>Math.round(v*10)/10;
  const T={present:0,mins:0,lateN:0,abs:0,forgot:0,exp:0};rows.forEach(r=>{for(const k in T)T[k]+=r.c[k]});
  const dayMap={};rows.forEach(r=>r.c.days.forEach(d=>{if(d.status==='future'||d.status==='before')return;const o=dayMap[d.k]||(dayMap[d.k]={p:0,late:0});if(d.rs&&d.rs.length){o.p++;if(d.rs.some(x=>x.lateMin>0))o.late++}}));
  const ks=Object.keys(dayMap).sort().slice(-31);
  const per=fmtDateY(R.from)+' لحد '+fmtDateY(R.to)+(R.branch!=='all'?' · '+brName(R.branch):'');
  return {title:'تقرير الحضور',sub:per,shop:shopName(),file:'attendance',kinds:[
    {id:'hours',label:'ساعات العمل',type:'hbar',data:top(r=>r1(r.c.mins/60)),fmt:v=>r1(v)+' س',note:'إجمالي ساعات العمل لكل موظف في الفترة.'},
    {id:'att',label:'نسبة الحضور',type:'hbar',data:rows.filter(r=>r.c.exp>0).map(r=>({l:r.st.name,v:Math.round(r.c.present/r.c.exp*100)})).sort((a,b)=>b.v-a.v).slice(0,12),fmt:v=>v+'٪',note:'أيام الحضور على الأيام المتوقعة.'},
    {id:'late',label:'التأخير',type:'hbar',data:top(r=>Math.round(r.c.lateM)),fmt:v=>v+' د',note:'دقايق التأخير بعد فترة السماح.'},
    {id:'abs',label:'أيام الغياب',type:'hbar',data:top(r=>r.c.abs),fmt:v=>v+' يوم'},
    {id:'daily',label:'الحضور يوم بيوم',type:'col',data:ks.map(k=>({l:String(+k.slice(8)),v:dayMap[k].p})),fmt:v=>String(Math.round(v)),note:'عدد الموظفين اللي حضروا كل يوم.'},
    {id:'mix',label:'توزيع الحضور',type:'donut',total:String(T.exp),totalLabel:'يوم متوقع',data:[{l:'حضور في الميعاد',v:Math.max(0,T.present-T.lateN),c:PL.mint},{l:'حضور متأخر',v:T.lateN,c:PL.yellow},{l:'غياب',v:T.abs,c:PL.coral},{l:'نسي الانصراف',v:T.forgot,c:PL.lav}],fmt:v=>String(Math.round(v))}
  ]};
});
function repDetail(id){
  const row=reportRows().find(r=>r.st.id===id);if(!row)return;
  const lbl={absent:'<span class="pill bad">غايب</span>',off:'<span class="pill">إجازة</span>',wait:'<span class="pill">لسه</span>'};
  openModal('<h2>'+esc(row.st.name)+'</h2><small>'+esc(fmtDateY(S.rep.from))+' لحد '+esc(fmtDateY(S.rep.to))+'</small><div class="list">'+
    row.c.days.filter(d=>d.status!=='future'&&d.status!=='before').reverse().map(d=>'<div class="item"><b style="flex:0 0 150px">'+esc(fmtDate(d.k))+'</b><div class="tm" style="flex:1">'+
      (d.rs.length?d.rs.map(r=>'<div><span>'+fmtT(r.inAt)+' ← '+(r.outAt?fmtT(r.outAt):'<span class="pill warn">من غير انصراف</span>')+'</span>'+(r.outAt?'<small>'+fmtDur((r.outAt-r.inAt)/60000)+'</small>':'')+
        (r.lateMin>0?'<span class="pill warn">متأخر '+fmtDur(r.lateMin)+'</span>':'')+'</div>').join(''):'<div>'+(lbl[d.status]||'')+'</div>')+'</div></div>').join('')+'</div>'+
    '<div class="actions"><button class="btn" data-act="close">إغلاق</button></div>','wide');
}
async function saveCsv(name,rows){
  const csv='﻿'+rows.map(r=>r.map(c=>'"'+String(c==null?'':c).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  try{const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)}
  catch(e){toast('مقدرتش أنزّل الملف')}
}
let xlP=null;
function loadXlsx(){return window.XLSX&&XLSX.utils?Promise.resolve():(xlP||(xlP=new Promise((ok,no)=>{const s=document.createElement('script');s.src='xlsx.mini.min.js?v=32';s.onload=ok;s.onerror=()=>{xlP=null;no()};document.head.appendChild(s)})))}
async function repXlsx(){
  const R=S.rep;
  try{await loadXlsx()}catch(e){toast('مقدرتش أحمّل مكتبة Excel. جرب تاني');return}
  const rows=reportRows(),pc=(n,d)=>d?Math.round(n/d*100)/100:'';
  const sum=[['الموظف','الفرع','أيام الحضور','أيام متوقعة','نسبة الحضور','ساعات العمل','متوسط ساعات اليوم','ساعات إضافية','مرات التأخير','دقايق التأخير','أيام الغياب','نسي الانصراف']];
  const T={present:0,exp:0,mins:0,over:0,lateN:0,lateM:0,abs:0,forgot:0};
  rows.forEach(r=>{const c=r.c;for(const k in T)T[k]+=c[k];
    sum.push([r.st.name,brName(r.st.branch),c.present,c.exp,pc(c.present,c.exp),+(c.mins/60).toFixed(2),c.present?+(c.mins/c.present/60).toFixed(2):'',+(c.over/60).toFixed(2),c.lateN,Math.round(c.lateM),c.abs,c.forgot])});
  sum.push(['الإجمالي','',T.present,T.exp,pc(T.present,T.exp),+(T.mins/60).toFixed(2),T.present?+(T.mins/T.present/60).toFixed(2):'',+(T.over/60).toFixed(2),T.lateN,Math.round(T.lateM),T.abs,T.forgot]);
  const dates=rows.length?rows[0].c.days.filter(d=>d.status!=='future').map(d=>d.k):[];
  const mat=[['الموظف','الفرع'].concat(dates.map(k=>k.slice(5).replace('-','/'))).concat(['إجمالي الساعات'])];
  rows.forEach(r=>{const byK={};r.c.days.forEach(d=>byK[d.k]=d);
    mat.push([r.st.name,brName(r.st.branch)].concat(dates.map(k=>{const d=byK[k];if(!d)return '';
      if(d.status==='present'){const h=d.rs.reduce((s,x)=>s+(x.outAt?(x.outAt-x.inAt)/3600000:0),0);return d.rs.some(x=>!x.outAt)&&!h?'من غير انصراف':+h.toFixed(2)}
      return d.status==='absent'?'غايب':d.status==='off'?'إجازة':''})).concat([+(r.c.mins/60).toFixed(2)]))});
  const det=[['التاريخ','الموظف','الفرع','حضور','انصراف','الساعات','دقايق التأخير','تسجيل يدوي','نسي الانصراف']].concat((R.recs||[]).filter(r=>R.emp==='all'||r.staffId===R.emp).slice().sort((a,b)=>a.inAt-b.inAt).map(r=>[r.date,r.name,brName(r.branch),fmtT(r.inAt),r.outAt?fmtT(r.outAt):'',r.outAt?+((r.outAt-r.inAt)/3600000).toFixed(2):'',r.lateMin||0,r.manual?'نعم':'',r.forgotOut?'نعم':'']));
  const wb=XLSX.utils.book_new();
  const add=(name,data,w)=>{const ws=XLSX.utils.aoa_to_sheet(data);ws['!cols']=w.map(x=>({wch:x}));XLSX.utils.book_append_sheet(wb,ws,name)};
  add('ملخص',sum,[22,16,11,11,11,12,14,12,12,12,12,13]);
  add('جدول الأيام',mat,[22,16].concat(dates.map(()=>7)).concat([14]));
  add('التسجيلات',det,[12,22,16,10,10,9,12,11,13]);
  try{XLSX.writeFile(wb,'tidy-attendance-'+(R.emp!=='all'?'emp-':'')+R.from+'_'+R.to+'.xlsx')}catch(e){toast('مقدرتش أنزّل الملف')}
}
function repPrint(){document.body.classList.add('printing-rep');setTimeout(()=>{try{window.print()}finally{setTimeout(()=>document.body.classList.remove('printing-rep'),500)}},50)}

/* staff */
function tabStaff(){
  const fb=(S.cfg.branches||[]).length>1&&S.stfB&&S.stfB!=='all'?S.stfB:'all';
  const inB=s=>fb==='all'||s.branch===fb;
  const act=S.staff.filter(s=>s.active!==false&&inB(s)),off=S.staff.filter(s=>s.active===false&&inB(s));
  let td={};try{dayRows(S.today,'all').rows.forEach(x=>{td[x.st.id]=x.status})}catch(e){}
  const tp={in:'<span class="pill ok">جوه دلوقتي</span>',done:'<span class="pill">خلّص النهارده</span>',absent:'<span class="pill bad">غايب النهارده</span>',off:'<span class="pill">إجازة النهارده</span>'};
  const PF=window.ThrillsProfile;if(PF)PF.prime();
  const item=s=>PF?PF.card(s,td[s.id]):oldItem(s);
  const oldItem=s=>{const sh=shiftOf(s.shift);return '<article class="item"><div class="who">'+window.TidyAv.h(s)+'<div><b>'+esc(s.name)+'</b><small>'+
    esc([brName(s.branch),window.TidyAv.roleLabel(s.role),sh?sh.name:'',s.dayOff>=0?'إجازة '+DAYS[s.dayOff]:''].filter(Boolean).join(' · '))+'</small></div></div>'+(s.active!==false&&!window.TidyAv.roleLabel(s.role)?'<div class="st"><span class="pill warn">حدد الوظيفة</span></div>':'')+(s.active!==false&&tp[td[s.id]]?'<div class="st">'+tp[td[s.id]]+'</div>':'')+'<button class="btn sm" data-act="staff-edit" data-id="'+esc(s.id)+'">تعديل</button></article>'};
  const over=inTenant()&&S.staff.length>staffLimit()?'<div class="best" style="background:var(--warn-bg,#F3E6C3);color:inherit;display:block"><b>عندك '+S.staff.length+' موظف وحد باقتك '+staffLimit()+'</b><small class="muted" style="display:block">محدش اتحذف ولا اتأثر، بس مش هتقدر تضيف موظف جديد غير لما ترقّي الباقة أو تحذف موظف مبقاش شغال.</small><div class="actions"><a class="btn sm pri" href="../app/?tab=bill">ترقية الباقة</a></div></div>':'';
  const LY=window.ThrillsLayout,fl=(S.lf&&S.lf.staff)||'all';
  const cnt=k=>act.filter(s=>td[s.id]===k).length;
  const shown=fl==='in'||fl==='absent'||fl==='done'?act.filter(s=>td[s.id]===fl):(fl==='off'?[]:act);
  const showOff=fl==='all'||fl==='off';
  const head=LY?LY.sum([{v:cnt('in'),l:'جوه دلوقتي',tone:'ok',lf:'staff:in',on:fl==='in'},{v:cnt('absent'),l:'غايب',tone:'bad',lf:'staff:absent',on:fl==='absent'},{v:cnt('done'),l:'خلّصوا',lf:'staff:done',on:fl==='done'},{v:off.length,l:'موقوف',lf:'staff:off',on:fl==='off'}])+
    LY.bar('staff','<button class="btn pri" data-act="staff-new">+ موظف جديد</button>',[{label:'إضافة كذا موظف مرة واحدة',attrs:'data-act="staff-bulk"'}]):
    '<div class="ctrl"><button class="btn pri" data-act="staff-new">+ موظف جديد</button><button class="btn" data-act="staff-bulk">إضافة كذا موظف مرة واحدة</button></div>';
  const pf=PF?' pf-grid':'';
  return over+head+((S.cfg.branches||[]).length>1?branchChips(fb,'s-chip'):'')+(window.TidyU2?window.TidyU2.search(S.staff.length):'')+'<div class="list'+pf+'">'+(shown.length?shown.sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true})).map(item).join(''):(fl==='off'?'':'<div class="empty">'+(act.length?'مفيش حد في الحالة دي.':'لسه مفيش موظفين. ضيف أول موظف.')+'</div>'))+'</div>'+
    (off.length&&showOff?'<h3>موقوفين</h3><div class="list'+pf+'">'+off.map(item).join('')+'</div>':'')+
    (window.ThrillsX&&S.staff.some(s=>s.active!==false)?window.ThrillsX.bestBox():'');
}
/* T-45: يوم من السبعة أو "مفيش يوم ثابت". للموظف الجديد مفيش اختيار جاهز (sel = null) ومن غيره مفيش حفظ */
const dayOpts=sel=>(sel===null?'<option value="">اختار</option>':'')+DAYS.map((d,i)=>'<option value="'+i+'"'+(sel===i?' selected':'')+'>'+d+'</option>').join('')+'<option value="-1"'+(sel!==null&&!(sel>=0)?' selected':'')+'>مفيش يوم ثابت</option>';
const OFF_ERR='اختار يوم الإجازة، أو "مفيش يوم ثابت"';
/* تنبيه قبل الحفظ لو مفيش يوم ثابت. cut() = خصم يوم الغياب بالقروش، أو 0 لو المرتب مش معروف */
function offNote(sel,box,cut){
  const up=()=>{if(!box.isConnected)return;if(sel.value!=='-1'){box.innerHTML='';return}
    const c=cut?cut():0;box.innerHTML='<div class="fnote">⚠ أي يوم مايجيش فيه من غير إجازة بإذن هيتخصم غياب'+(c>0?' ('+Number(c/100).toLocaleString(window.TLOC,{maximumFractionDigits:2})+' ج في اليوم)':'')+'. سجّل أيام راحته إجازة بإذن.</div>'};
  sel.addEventListener('change',()=>{up();   /* T-55: لو التنبيه نزل تحت شريط الحفظ، الفورم بيطلعه قدام المدير */
    const sh=box.closest('.sheet'),bar=sh&&[...sh.querySelectorAll('.actions')].pop();if(box.firstChild&&bar&&box.getBoundingClientRect().bottom>bar.getBoundingClientRect().top)box.scrollIntoView({block:'center'})});up();
  const Pay=window.ThrillsPay;if(cut&&Pay&&!Pay.ready())Pay.ensure().then(up).catch(()=>{});
  return up;
}
const brOpts=sel=>(S.cfg.branches||[]).map(b=>'<option value="'+esc(b.id)+'"'+(sel===b.id?' selected':'')+'>'+esc(b.name)+'</option>').join('');
const shOpts=sel=>(S.cfg.shifts||[]).map(x=>'<option value="'+esc(x.id)+'"'+(sel===x.id?' selected':'')+'>'+esc(x.name)+' - '+fmtHM(x.start)+'</option>').join('');
/* حد الموظفين حسب الباقة (الفرض الحقيقي في قواعد Firestore عن طريق خانات slots، وده التحقق السريع في الواجهة) */
const PLAN_STAFF={Starter:3,Pro:6};
const inTenant=()=>!!(window.TIDY&&window.TIDY.tenant);
function staffLimit(){const t=window.TIDY&&window.TIDY.tenant;if(!t||t.plan==='Business')return Infinity;return PLAN_STAFF[t.plan]||3}
function staffRoom(){return Math.max(0,staffLimit()-S.staff.length)}
function freeSlots(n){const used=new Set(S.staff.map(x=>String(x.slot||''))),out=[];for(let i=1;out.length<n&&i<100000;i++)if(!used.has(String(i)))out.push(String(i));return out}
function limitModal(want){
  const t=window.TIDY&&window.TIDY.tenant||{},lim=staffLimit(),room=staffRoom();
  openModal('<h2>'+(S.staff.length>lim?'عدد موظفينك فوق حد باقتك':'وصلت للحد بتاع باقتك')+'</h2><p style="margin:0">باقة <b>'+esc(t.plan||'Starter')+'</b> فيها لحد <b>'+lim+'</b> موظفين، وعندك دلوقتي '+S.staff.length+'.'+
    (want>1&&room>0?' تقدر تضيف '+room+' بس.':'')+'</p><p class="muted" style="margin:0">تقدر ترقّي الباقة وتزوّد العدد، أو تحذف موظف مبقاش شغال معاك.</p>'+
    '<div class="actions"><a class="btn pri" href="../app/?tab=bill" data-upg="1">ترقية الباقة</a><button class="btn" data-act="close">إغلاق</button></div>');
}
function staffModal(id){
  const s=id?S.staff.find(x=>x.id===id):null;
  if(!s&&staffRoom()<1){limitModal(1);return}
  const avp=window.TidyAv.picker(s);
  openModal('<h2>'+(s?'تعديل موظف':'موظف جديد')+'</h2><label class="f">الاسم<input id="s-name" class="inp" value="'+esc(s?s.name:'')+'" autocomplete="off"></label>'+avp.html+
    '<div class="row2"><label class="f">الفرع<select id="s-br" class="inp">'+brOpts(s?s.branch:S.branch)+'</select></label><label class="f">الشيفت<select id="s-sh" class="inp">'+shOpts(s?s.shift:'')+'</select></label></div>'+
    '<div class="row2"><label class="f">يوم الإجازة الأسبوعي<select id="s-off" class="inp" data-wrap="1">'+dayOpts(s?(s.dayOff>=0?s.dayOff:-1):null)+'</select></label><div id="s-offn" class="offn" aria-live="polite"></div>'+
    '<label class="f">الرقم السري (4 أرقام)<input id="s-pin" class="inp num" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="'+(s?'سيبه فاضي لو مش هتغيره':'مثلاً 4821')+'"></label></div>'+
    '<div class="actions"><button class="btn sm" id="s-rand">رقم عشوائي</button></div>'+
    (s?'<label class="f" style="flex-direction:row;align-items:center;gap:10px"><input id="s-act" type="checkbox"'+(s.active!==false?' checked':'')+' style="width:24px;height:24px"> شغّال دلوقتي</label>':'')+
    '<div class="err" id="s-err"></div><div class="actions"><button class="btn pri" id="s-save">حفظ</button><button class="btn" data-act="close">إلغاء</button>'+
    (s&&isBoss()?'<button class="btn bad" id="s-del" style="margin-inline-start:auto">حذف</button>':'')+'</div>');
  avp.mount($('#modal'));
  offNote($('#s-off'),$('#s-offn'),s?()=>window.ThrillsPay.absentCut(s.id):null);
  $('#s-rand').onclick=()=>{$('#s-pin').value=randPin()};
  $('#s-save').onclick=async()=>{
    const name=$('#s-name').value.trim(),pin=$('#s-pin').value.trim();
    if(!name){$('#s-err').textContent='اكتب الاسم';return}
    const rv=avp.value();if(!rv){$('#s-err').textContent='اختار وظيفة الموظف';return}
    if($('#s-off').value===''){$('#s-err').textContent=OFF_ERR;return}
    if(!s&&!/^\d{4}$/.test(pin)){$('#s-err').textContent='الرقم السري لازم يكون 4 أرقام';return}
    if(pin&&!/^\d{4}$/.test(pin)){$('#s-err').textContent='الرقم السري لازم يكون 4 أرقام';return}
    const sid=s?s.id:uid('s');
    const data={name,branch:$('#s-br').value,shift:$('#s-sh').value||null,dayOff:Number($('#s-off').value),active:s?$('#s-act').checked:true,role:rv.role,av:rv.av,
      pinHash:pin?await hashPin(sid,pin):s.pinHash,createdAt:s?(s.createdAt||Date.now()):Date.now()};
    if(s){const br=(s.breaks||[]).map(x=>Object.assign({},x));   // تاريخ الإيقاف والرجوع: عشان أيام الإيقاف ماتتحسبش غياب
      if(s.active!==false&&!data.active)br.push({a:S.today,b:null});
      else if(s.active===false&&data.active){const o=br.filter(x=>!x.b).pop();if(o)o.b=S.today}
      if(br.length)data.breaks=br}
    if(s&&s.swaps)data.swaps=s.swaps;
    if(s&&s.slot)data.slot=s.slot;
    if(!s&&staffRoom()<1){closeModal();limitModal(1);return}
    $('#s-save').disabled=true;
    const newSlot=!s&&inTenant()?freeSlots(1)[0]:null;
    if(newSlot)data.slot=newSlot;
    if(await wr(()=>{if(!newSlot)return S.db.doc('staff/'+sid).set(data);const b=S.db.batch();b.set(S.db.doc('staff/'+sid),data);b.set(S.db.doc('slots/'+newSlot),{staffId:sid});return b.commit()})){closeModal();toast(pin&&s?'اتحفظ. الرقم السري الجديد: '+pin:'اتحفظ')}else $('#s-save').disabled=false;
  };
  const del=$('#s-del');
  if(del)del.onclick=async()=>{
    if(del.dataset.sure!=='1'){del.dataset.sure='1';del.textContent='اضغط تاني للحذف (حضوره ومرتبه هيفضلوا ظاهرين)';return}
    if(await wr(()=>{const b=S.db.batch();b.delete(S.db.doc('staff/'+s.id));if(s.slot)b.delete(S.db.doc('slots/'+s.slot));olog(b,'staff-del',s.id,s.name);return b.commit()})){closeModal();toast('اتحذف. سجلاته القديمة فضلت موجودة')}
  };
}
function bulkModal(){
  openModal('<h2>إضافة كذا موظف</h2><label class="f">الأسماء، كل اسم في سطر<textarea id="b-names" class="inp" placeholder="أحمد محمد&#10;منى علي&#10;..."></textarea></label>'+
    '<div class="row2"><label class="f">الفرع<select id="b-br" class="inp">'+brOpts(S.branch)+'</select></label><label class="f">الشيفت<select id="b-sh" class="inp">'+shOpts('')+'</select></label></div>'+
    '<label class="f">يوم الإجازة الأسبوعي<select id="b-off" class="inp" data-wrap="1">'+dayOpts(null)+'</select></label><div id="b-offn" aria-live="polite"></div>'+
    '<small>هيتعمل لكل موظف رقم سري عشوائي، وهيظهرلك مرة واحدة بس عشان تسلمه.</small><div class="err" id="b-err"></div>'+
    '<div class="actions"><button class="btn pri" id="b-save">إضافة</button><button class="btn" data-act="close">إلغاء</button></div>');
  offNote($('#b-off'),$('#b-offn'),null);
  $('#b-save').onclick=async()=>{
    const names=$('#b-names').value.split('\n').map(x=>x.trim()).filter(Boolean);
    if(!names.length){$('#b-err').textContent='اكتب اسم واحد على الأقل';return}
    if($('#b-off').value===''){$('#b-err').textContent=OFF_ERR;return}
    if(names.length>staffRoom()){closeModal();limitModal(names.length);return}
    $('#b-save').disabled=true;const out=[];const slots=inTenant()?freeSlots(names.length):[];
    for(const n of names){
      const sid=uid('s'),pin=randPin(),sl=slots[out.length]||null;
      const ok=await wr(async()=>{const d={name:n,branch:$('#b-br').value,shift:$('#b-sh').value||null,dayOff:Number($('#b-off').value),active:true,pinHash:await hashPin(sid,pin),createdAt:Date.now()};
        if(!sl)return S.db.doc('staff/'+sid).set(d);d.slot=sl;const b=S.db.batch();b.set(S.db.doc('staff/'+sid),d);b.set(S.db.doc('slots/'+sl),{staffId:sid});return b.commit()});
      if(ok)out.push([n,pin]);else break;
    }
    openModal('<h2>الأرقام السرية</h2><p class="muted" style="margin:0">سجّلها دلوقتي. مش هتظهر تاني، ولو حد نسي رقمه تعمله رقم جديد من "تعديل".</p>'+
      '<div class="list">'+out.map(o=>'<div class="item"><b style="flex:1">'+esc(o[0])+'</b><span class="num" style="font-family:var(--f-display);font-size:1.4rem;letter-spacing:.1em">'+o[1]+'</span></div>').join('')+'</div>'+
      '<div class="actions"><button class="btn" id="b-copy">نسخ القائمة</button><button class="btn pri" data-act="close">تمام</button></div>','wide');
    $('#b-copy').onclick=()=>{const t=out.map(o=>o[0]+' : '+o[1]).join('\n');
      (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('اتنسخت')).catch(()=>toast('النسخ مش شغال هنا. انقل الأرقام يدوي'))};
  };
}

/* shift swap */
const SW={d:'',a:'',b:'',mode:'pair',to:'',d2:''};
const swTxt=(st,k)=>isOffOn(st,k)?'إجازة':(shiftOn(st,k)?shiftOn(st,k).name+' '+fmtHM(shiftOn(st,k).start):'من غير شيفت');
function swapPairs(){
  const seen={},out=[];
  S.staff.forEach(s=>Object.keys(s.swaps||{}).forEach(k=>{
    if(k<S.today||s.swaps[k].solo)return;const w=s.swaps[k],id=k+'|'+[s.id,w.withId].sort().join('|');
    if(seen[id])return;seen[id]=1;out.push({k,a:s.id,b:w.withId,an:s.name,bn:w.with})}));
  return out.sort((x,y)=>x.k<y.k?-1:1);
}
function soloList(){
  const out=[];S.staff.forEach(s=>Object.keys(s.swaps||{}).forEach(k=>{if(k>=S.today&&s.swaps[k].solo)out.push({k,id:s.id,n:s.name,w:s.swaps[k]})}));
  return out.sort((x,y)=>x.k<y.k?-1:x.k>y.k?1:x.n.localeCompare(y.n,'ar',{numeric:true}));
}
const soloTargets=()=>(S.cfg.shifts||[]).map(s=>({v:s.id,t:'شيفت '+s.name+' من '+fmtHM(s.start)})).concat([{v:'off',t:'إجازة (مش هييجي)'}]);
function soloPreview(){
  const A=S.staff.find(x=>x.id===SW.a);if(!A||!SW.to||!SW.d)return '<small>اختار الموظف والتاريخ والشيفت الجديد.</small>';
  const to=SW.to==='off'?'إجازة':(()=>{const sh=shiftAt(SW.to,SW.d);return sh?sh.name+' '+fmtHM(sh.start):'؟'})();
  const n=soloDays().length;
  return '<div class="sec" style="padding:12px"><div><b>'+esc(A.name)+'</b>: '+esc(swTxt(A,SW.d))+' ← <b>'+esc(to)+'</b>'+(n>1?' <small>(×'+n+' يوم)</small>':'')+'</div></div>';
}
function soloDays(){
  const from=SW.d,to=(SW.d2&&SW.d2>=SW.d)?SW.d2:SW.d,out=[];
  for(let k=from,g=0;k<=to&&g<14;k=addDays(k,1),g++)out.push(k);
  return out;
}
function swapModal(keep){
  if(!keep){SW.d=S.adm.date<S.today?S.today:S.adm.date;SW.a='';SW.b='';SW.to='';SW.d2=''}
  if(SW.mode==='solo')return soloModal();
  const act=S.staff.filter(s=>s.active!==false).sort((x,y)=>x.name.localeCompare(y.name,'ar',{numeric:true}));
  const opts=sel=>'<option value="">اختار موظف</option>'+act.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===sel?' selected':'')+(swapOf(s,SW.d)?' disabled':'')+'>'+esc(s.name)+(brName(s.branch)?' ('+esc(brName(s.branch))+')':'')+' - '+esc(swTxt(s,SW.d))+(swapOf(s,SW.d)?' · متبدّل':'')+'</option>').join('');
  const pairs=swapPairs();
  openModal('<h2>تبديل شيفت</h2>'+swapModeChips()+'<label class="f">اليوم<input id="sw-d" class="inp" type="date" min="'+S.today+'" value="'+esc(SW.d)+'"></label>'+
    '<label class="f">الموظف الأول<select id="sw-a" class="inp">'+opts(SW.a)+'</select></label>'+
    '<label class="f">الموظف التاني<select id="sw-b" class="inp">'+opts(SW.b)+'</select></label>'+
    '<div id="sw-prev">'+swapPreview()+'</div><div class="err" id="sw-err"></div>'+
    '<div class="actions"><button class="btn pri" data-act="swap-go" id="sw-go">بدّل</button><button class="btn" data-act="close">قفل</button></div>'+
    '<small>التبديل لليوم ده بس. جدول الموظف الأساسي (الشيفت ويوم الإجازة) مش بيتغيّر.</small>'+
    (pairs.length?'<h3>تبديلات جاية</h3><div class="list">'+pairs.map(p=>'<div class="item"><div class="who" style="flex:1 1 160px"><div><b>'+esc(p.an)+' ⇄ '+esc(p.bn)+'</b><br><small>'+esc(fmtDate(p.k))+'</small></div></div>'+
      '<button class="btn sm bad" data-act="swap-cancel" data-d="'+p.k+'" data-a="'+esc(p.a)+'" data-b="'+esc(p.b)+'">إلغاء</button></div>').join('')+'</div>':''));
  const m=$('#modal');
  $('#sw-d').onchange=e=>{if(e.target.value&&e.target.value>=S.today){SW.d=e.target.value;SW.a=SW.b='';swapModal(true)}};
  $('#sw-a').onchange=e=>{SW.a=e.target.value;$('#sw-prev').innerHTML=swapPreview()};
  $('#sw-b').onchange=e=>{SW.b=e.target.value;$('#sw-prev').innerHTML=swapPreview()};
}
function swapPreview(){
  const A=S.staff.find(x=>x.id===SW.a),B=S.staff.find(x=>x.id===SW.b);
  if(!A||!B)return '<small>اختار الموظفين والتاريخ.</small>';
  if(A.id===B.id)return '<span class="pill bad">اختار موظفين مختلفين</span>';
  return '<div class="sec" style="padding:12px"><div><b>'+esc(A.name)+'</b>: '+esc(swTxt(A,SW.d))+' ← <b>'+esc(swTxt(B,SW.d))+'</b></div><div><b>'+esc(B.name)+'</b>: '+esc(swTxt(B,SW.d))+' ← <b>'+esc(swTxt(A,SW.d))+'</b></div></div>';
}
function swapModeChips(){
  return '<div class="chips"><button class="chip" data-act="sw-mode" data-m="pair" aria-pressed="'+(SW.mode==='pair')+'">تبديل مع زميل</button><button class="chip" data-act="sw-mode" data-m="solo" aria-pressed="'+(SW.mode==='solo')+'">تغيير شيفت موظف واحد</button></div>';
}
function soloModal(){
  const act=S.staff.filter(s=>s.active!==false).sort((x,y)=>x.name.localeCompare(y.name,'ar',{numeric:true}));
  const sel=act.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===SW.a?' selected':'')+'>'+esc(s.name)+(brName(s.branch)?' ('+esc(brName(s.branch))+')':'')+' - '+esc(swTxt(s,SW.d))+(swapOf(s,SW.d)?' · عليه تغيير':'')+'</option>').join('');
  const lst=soloList();
  openModal('<h2>تغيير شيفت</h2>'+swapModeChips()+
    '<small class="muted">لموظف واحد من غير ما حد يبدّل معاه، زي لما يجي في شيفت تاني النهارده بسبب ظرف.</small>'+
    '<label class="f">الموظف<select id="so-a" class="inp"><option value="">اختار موظف</option>'+sel+'</select></label>'+
    '<div class="line"><label class="f">من يوم<input id="sw-d" class="inp" type="date" min="'+S.today+'" value="'+esc(SW.d)+'"></label><label class="f">لحد يوم (اختياري)<input id="so-d2" class="inp" type="date" min="'+esc(SW.d)+'" value="'+esc(SW.d2)+'"></label></div>'+
    '<label class="f">الشيفت الجديد<select id="so-to" class="inp"><option value="">اختار</option>'+soloTargets().map(o=>'<option value="'+esc(o.v)+'"'+(o.v===SW.to?' selected':'')+'>'+esc(o.t)+'</option>').join('')+'</select></label>'+
    '<div id="sw-prev">'+soloPreview()+'</div><div class="err" id="sw-err"></div>'+
    '<div class="actions"><button class="btn pri" data-act="solo-go" id="sw-go">غيّر الشيفت</button><button class="btn" data-act="close">قفل</button></div>'+
    '<small>التغيير للأيام المحددة بس (أقصى 14 يوم). جدول الموظف الأساسي مش بيتغيّر.</small>'+
    (lst.length?'<h3>تغييرات جاية</h3><div class="list">'+lst.map(p=>'<div class="item"><div class="who" style="flex:1 1 160px"><div><b>'+esc(p.n)+'</b><br><small>'+esc(fmtDate(p.k))+' · '+(p.w.off?'إجازة':esc((shiftAt(p.w.shift,p.k)||{name:'؟'}).name))+'</small></div></div>'+
      '<button class="btn sm bad" data-act="solo-cancel" data-d="'+p.k+'" data-a="'+esc(p.id)+'">إلغاء</button></div>').join('')+'</div>':''));
  const up=()=>{$('#sw-prev').innerHTML=soloPreview()};
  $('#so-a').onchange=e=>{SW.a=e.target.value;up()};
  $('#so-to').onchange=e=>{SW.to=e.target.value;up()};
  $('#so-d2').onchange=e=>{SW.d2=e.target.value;up()};
  $('#sw-d').onchange=e=>{if(e.target.value&&e.target.value>=S.today){SW.d=e.target.value;if(SW.d2&&SW.d2<SW.d)SW.d2='';soloModal()}};
}
async function soloGo(){
  const A=S.staff.find(x=>x.id===SW.a),err=$('#sw-err');
  if(!A){err.textContent='اختار الموظف';return}
  if(!SW.d||SW.d<S.today){err.textContent='اختار تاريخ من النهارده';return}
  if(!SW.to){err.textContent='اختار الشيفت الجديد';return}
  if(SW.d2&&SW.d2<SW.d){err.textContent='تاريخ النهاية قبل البداية';return}
  const off=SW.to==='off',days=soloDays().filter(k=>!(shiftIdOn(A,k)===(off?null:SW.to)&&isOffOn(A,k)===off));
  if(!days.length){err.textContent='ده نفس جدول الموظف في الأيام دي';return}
  if(days.some(k=>swapOf(A,k))){err.textContent='الموظف عليه تبديل أو تغيير في يوم من دول. الغيه الأول';return}
  const swaps={},was={};days.forEach(k=>{was[k]=swTxt(A,k);swaps[k]={shift:off?null:SW.to,off,solo:true}});
  const b=S.db.batch();b.set(S.db.doc('staff/'+A.id),{swaps},{merge:true});
  days.forEach(k=>reconDay(b,A.id,k,off?null:SW.to));
  $('#sw-go').disabled=true;
  if(await wr(()=>b.commit())){
    const to=off?'إجازة':(shiftAt(SW.to,days[0])?shiftAt(SW.to,days[0]).name+' '+fmtHM(shiftAt(SW.to,days[0]).start):'');
    push('🔄 تغيير شيفت '+A.name+'\n'+(days.length>1?fmtDate(days[0])+' → '+fmtDate(days[days.length-1]):fmtDate(days[0]))+': '+was[days[0]]+' ← '+to,'swap');
    toast('اتغيّر شيفت '+A.name);SW.a=SW.to=SW.d2='';closeModal();adminBody();
  }else $('#sw-go').disabled=false;
}
async function soloCancel(k,id){
  const del=firebase.firestore.FieldValue.delete(),b=S.db.batch(),s=S.staff.find(x=>x.id===id);
  b.set(S.db.doc('staff/'+id),{swaps:{[k]:del}},{merge:true});
  if(s)reconDay(b,id,k,s.shift||null);
  if(await wr(()=>b.commit())){toast('اتلغى التغيير');soloModal();adminBody()}
}
/* بعد تبديل الشيفت أو إلغائه: سجلات الحضور الموجودة لنفس اليوم لازم تتحسب على الشيفت الجديد، وإلا يفضل التأخير محسوب على القديم */
function reconDay(b,id,k,shiftId){
  const sh=shiftAt(shiftId,k),start=sh?sh.start:null;
  recordsFor(k).filter(r=>r.staffId===id&&r.id).forEach(r=>b.update(S.db.doc('attendance/'+r.id),{shiftId:shiftId||null,shiftStart:start,lateMin:lateFor(S.staff.find(s=>s.id===id),k,r.inAt,start,S.cfg.grace||0)}));
}
async function swapGo(){
  const A=S.staff.find(x=>x.id===SW.a),B=S.staff.find(x=>x.id===SW.b),k=SW.d,err=$('#sw-err');
  if(!A||!B||A.id===B.id){err.textContent='اختار موظفين مختلفين';return}
  if(!k||k<S.today){err.textContent='اختار تاريخ من النهارده';return}
  if(swapOf(A,k)||swapOf(B,k)){err.textContent='أحد الموظفين عليه تبديل في اليوم ده. الغيه الأول';return}
  const ea={shift:shiftIdOn(A,k),off:isOffOn(A,k)},eb={shift:shiftIdOn(B,k),off:isOffOn(B,k)},ta=swTxt(A,k),tb=swTxt(B,k);
  const b=S.db.batch();
  b.set(S.db.doc('staff/'+A.id),{swaps:{[k]:{shift:eb.shift,off:eb.off,with:B.name,withId:B.id}}},{merge:true});
  b.set(S.db.doc('staff/'+B.id),{swaps:{[k]:{shift:ea.shift,off:ea.off,with:A.name,withId:A.id}}},{merge:true});
  reconDay(b,A.id,k,eb.shift);reconDay(b,B.id,k,ea.shift);
  $('#sw-go').disabled=true;
  if(await wr(()=>b.commit())){
    push('🔄 تبديل شيفت '+fmtDate(k)+'\n'+A.name+': '+ta+' ← '+tb+'\n'+B.name+': '+tb+' ← '+ta,'swap');
    toast('اتبدّل الشيفت: '+A.name+' ⇄ '+B.name);closeModal();adminBody();
  }else $('#sw-go').disabled=false;
}
async function swapCancel(k,aid,bid){
  const del=firebase.firestore.FieldValue.delete(),b=S.db.batch();
  [aid,bid].forEach(id=>b.set(S.db.doc('staff/'+id),{swaps:{[k]:del}},{merge:true}));
  [aid,bid].forEach(id=>{const s=S.staff.find(x=>x.id===id);if(s)reconDay(b,id,k,s.shift||null)});
  if(await wr(()=>b.commit())){toast('اتلغى التبديل');swapModal(true);adminBody()}
}

/* settings / setup */
function newDraft(c){
  c=c||{};const al=c.alertOn||{};
  return{branches:(c.branches&&c.branches.length?c.branches:[{id:uid('b'),name:'الفرع الرئيسي'}]).map(b=>({id:b.id,name:b.name,lat:b.lat==null?null:b.lat,lng:b.lng==null?null:b.lng})),
    closedBr:(c.closedBr||[]).map(b=>Object.assign({},b)),geoLock:!!c.geoLock,permitOn:c.permitOn!==false,geoRadius:c.geoRadius==null?150:c.geoRadius,
    shifts:(c.shifts&&c.shifts.length?c.shifts:[{id:uid('sh'),name:'صباحي',start:'09:00'},{id:uid('sh'),name:'مسائي',start:'17:00'}]).map(x=>({id:x.id,name:x.name,start:x.start,sd:Object.keys(x.days||{}).map(k=>({day:String(k),start:(x.days[k]||{}).start||'',hours:(x.days[k]||{}).hours||''}))})),
    grace:c.grace==null?10:c.grace,earlyMin:c.earlyMin==null?30:c.earlyMin,absentAfter:c.absentAfter==null?60:c.absentAfter,forgotHours:c.forgotHours==null?12:c.forgotHours,shiftHours:c.shiftHours==null?9:c.shiftHours,earlyTol:c.earlyTol==null?10:c.earlyTol,owners:Array.isArray(c.owners)?c.owners.join('، '):(c.owners||''),
    alertOn:{late:al.late!==false,early:c.branches?al.early!==false:!!al.early,absent:al.absent!==false,forgot:al.forgot!==false},   // "حضر بدري" مقفول للمحل الجديد بس
    email:'',pw:'',pw2:''};
}
const savedBr=id=>!!S.cfg&&(S.cfg.branches||[]).concat(S.cfg.closedBr||[]).some(b=>b.id===id);
/* فرع متسجّل: لو عليه أي حركة (أو ماعرفناش نتأكد) يتقفل، ولو عمره ما اتستخدم يتشال خالص */
async function brUsed(id){
  const one=(c,f)=>S.db.collection(c).where(f||'branch','==',id).limit(1).get({source:'server'}).then(q=>!q.empty);
  try{
    const a=await Promise.race([Promise.all([S.db.doc('acfg/main').get({source:'server'}).then(s=>{const o=(s.exists&&s.data().salesBr)||{};return Object.keys(o).some(m=>o[m]&&o[m][id]!=null&&o[m][id]!=='')}),one('expenses'),one('attendance'),one('closings'),one('inv_batches'),one('orders')]),new Promise((_,no)=>setTimeout(no,6000))]);
    return a.some(Boolean);
  }catch(e){return true}
}
function cfgForm(setup,acct,tools){
  const d=S.draft,en=window.__lang==='en';d.closedBr=d.closedBr||[];
  const num=(k,label,hint,max)=>'<label class="f">'+label+'<input class="inp num" type="number" min="0" max="'+max+'" data-k="'+k+'" value="'+esc(d[k])+'">'+(hint?'<small>'+hint+'</small>':'')+'</label>';
  const ck=(k,label)=>'<label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" data-ck="'+k+'"'+(d.alertOn[k]?' checked':'')+' style="width:24px;height:24px"> '+label+'</label>';
  const grp=(g,title,sum,body)=>'<details class="sgrp" id="sg-'+g+'" data-g="'+g+'"'+(setup||(S.setOpen&&S.setOpen[g])?' open':'')+'><summary><span class="sg-t">'+title+'</span><small class="sg-s">'+sum+'</small></summary><div class="sg-b">'+body+'</div></details>';
  const nAl=['late','early','absent','forgot'].filter(k=>d.alertOn[k]).length;
  const shop=
    '<section class="sec"><h3>الفروع</h3>'+d.branches.map((b,i)=>'<div class="line"><label class="f">اسم الفرع<input class="inp" data-list="branches" data-i="'+i+'" data-f="name" value="'+esc(b.name)+'" placeholder="مثلاً: فرع المعادي"></label>'+
      (d.branches.length<2?'':savedBr(b.id)?'<div style="display:grid;gap:6px;justify-items:start;width:100%"><button class="btn sm bad" data-act="br-close" data-i="'+i+'">'+(en?'Close branch':'اقفل الفرع')+'</button><small class="muted">'+(en?'It will not show in the choices, and its old months stay as they are.':'مش هيظهر في الاختيارات، وشهوره القديمة تفضل زي ما هي.')+'</small></div>':'<button class="btn sm bad" data-act="cfg-del" data-l="branches" data-i="'+i+'">شيل</button>')+
      '<div class="geo"><span class="pill'+(b.lat!=null?' ok':'')+'">'+(b.lat!=null?'المكان متحدد':'المكان لسه ماتحددش')+'</span><button class="btn sm" data-act="cfg-loc" data-i="'+i+'">حدد مكان الفرع من هنا</button></div></div>').join('')+
    d.closedBr.map((b,i)=>'<div class="line" style="align-items:center"><b style="flex:1 1 118px">'+esc(b.name)+'</b><span class="pill">'+(en?'Closed':'مقفول')+'</span><button class="btn sm" data-act="br-open" data-i="'+i+'">'+(en?'Undo':'تراجع')+'</button></div>').join('')+
    '<div><button class="btn sm" data-act="cfg-add" data-l="branches">+ فرع</button></div></section>'+
    '<section class="sec"><h3>قفل الحضور على المحل</h3>'+
      '<label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" data-geo="1"'+(d.geoLock?' checked':'')+' style="width:24px;height:24px"> الحضور والانصراف ما يتسجلوش إلا من جوه المحل</label>'+
      '<small class="muted">اضغط "حدد مكان الفرع من هنا" وإنت واقف في المحل بتليفونك أو التابلت. الموظف بيسمح للموقع مرة واحدة. لو القفل شغال وفرع مالوش مكان متحدد، الحضور بيتقفل فيه لحد ما تحدده.</small>'+
      num('geoRadius','المسافة المسموحة بالمتر','150 متر مناسبة لمعظم المحلات',2000)+'</section>';
  const shifts=
    '<section class="sec"><h3>الشيفتات</h3>'+d.shifts.map((x,i)=>'<div class="line"><label class="f">الاسم<input class="inp" data-list="shifts" data-i="'+i+'" data-f="name" value="'+esc(x.name)+'"></label>'+
      '<label class="f">بيبدأ الساعة<input class="inp" type="time" data-list="shifts" data-i="'+i+'" data-f="start" value="'+esc(x.start)+'"></label>'+
      (d.shifts.length>1?'<button class="btn sm bad" data-act="cfg-del" data-l="shifts" data-i="'+i+'">شيل</button>':'')+'</div>').join('')+
    '<div><button class="btn sm" data-act="cfg-add" data-l="shifts">+ شيفت</button></div>'+
    num('shiftHours','عدد ساعات الوردية','بتتحسب منها نهاية الشيفت والإضافي.',16)+'</section>'+
    '<section class="sec"><h3>يوم بمواعيد خاصة</h3><small class="muted">لو شيفت ليه ميعاد أو مدة مختلفة في يوم معين (الجمعة، السبت، الحد أو أي يوم). سيبه من غير أيام لو كل الأيام زي بعض.</small>'+d.shifts.map((x,i)=>'<div class="sdbox"><b>'+esc(x.name||'شيفت')+'</b>'+
      (x.sd||[]).map((r,j)=>'<div class="line"><label class="f">اليوم<select class="inp" data-sd="1" data-i="'+i+'" data-j="'+j+'" data-f="day">'+DAYS.map((n,k)=>'<option value="'+k+'"'+(String(r.day)===String(k)?' selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
        '<label class="f">بيبدأ<input class="inp" type="time" data-sd="1" data-i="'+i+'" data-j="'+j+'" data-f="start" value="'+esc(r.start||'')+'"></label>'+
        '<label class="f">مدته (ساعات)<input class="inp num" type="number" min="1" max="16" step="0.5" data-sd="1" data-i="'+i+'" data-j="'+j+'" data-f="hours" value="'+esc(r.hours||'')+'"></label>'+
        '<button class="btn sm bad" data-act="sd-del" data-i="'+i+'" data-j="'+j+'">شيل</button></div>').join('')+
      '<div><button class="btn sm" data-act="sd-add" data-i="'+i+'">+ يوم خاص</button></div></div>').join('')+'</section>'+
    (setup?'':closedSec());
  const rules=
    '<section class="sec"><h3>التأخير والغياب</h3>'+num('grace','فترة السماح بالدقايق','الموظف مش بيتحسب متأخر لو حضر في الفترة دي بعد بداية الشيفت.',120)+
    '<div class="row2">'+num('earlyMin','يتحسب "حضر بدري" لو حضر قبل الشيفت بـ (دقيقة)','',240)+num('absentAfter','تنبيه الغياب بعد بداية الشيفت بـ (دقيقة)','',480)+'</div>'+
    '<div class="row2">'+num('forgotHours','تنبيه "نسي الانصراف" بعد (ساعة) من الحضور','',16)+num('earlyTol','سماح الانصراف المبكر (دقيقة)','لو باقي على نهاية الشيفت أكتر من كده، التابلت يسأل الموظف.',60)+'</div></section>';
  const alerts=
    pushBox()+
    '<section class="sec"><h3>نبّهني لما...</h3><div class="list" style="gap:6px">'+ck('late','حد يتأخر')+ck('early','حد يحضر بدري')+ck('absent','حد يغيب')+ck('forgot','حد ينسى الانصراف')+'</div></section>'+
    '<section class="sec"><h3>الاستئذان</h3><label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" data-permit="1"'+(d.permitOn?' checked':'')+' style="width:24px;height:24px"> الموظف يقدر يستأذن ويرجع يكمّل شيفته</label><small class="muted">لما يسجّل انصراف بدري يظهرله "هستأذن وأرجع". وقت الاستئذان بيتضاف لآخر الشيفت، وبتشوف الاستئذانات في صفحة اليوم وتقرّر فيها.</small></section>'+
    '<section class="sec"><h3>مين يتبلّغ</h3><label class="f">الملّاك (اللي بيتبلّغوا بالانصراف المبكر)<input class="inp" data-k="owners" value="'+esc(d.owners)+'" autocomplete="off"><small>افصل بين الأسماء بفاصلة.</small></label></section>';
  const G=[['shop','المحل والفروع',d.branches.length+' فرع · '+(d.geoLock?'قفل الموقع شغال':'قفل الموقع مقفول'),shop],
    ['shifts','الشيفتات والمواعيد',d.shifts.map(x=>esc(x.name)+' '+esc(x.start)).join(' · '),shifts],
    ['rules','قواعد التأخير والغياب','سماح '+esc(d.grace)+' د · غياب بعد '+esc(d.absentAfter)+' د',rules],
    ['alerts','التنبيهات',nAl+' من 4 مفعّلة',alerts]];
  if(!setup){
    G.push(['acct','حسابي والاشتراك',esc(S.fbUser&&S.fbUser.email||''),acct||'']);
    if(tools)G.push(['tools','أدوات الإعداد','معالج الإعداد',tools]);
  }
  const nav='';
  return nav+G.map(x=>grp(x[0],x[1],x[2],x[3])).join('')+
    '<div class="sset-save'+(setup?' sset-setup':'')+'"><div class="err" id="c-err"></div><div class="actions"><button class="btn pri" data-act="cfg-save" id="c-save">'+(setup?'ابدأ':'حفظ الإعدادات')+'</button></div></div><div class="sset-gap"></div>';
}
function closedInner(){
  const today=dkey(Date.now()),from=addDays(today,-45),list=[...S.closed].filter(k=>k>=from).sort();
  return (list.length?'<div class="list">'+list.map(k=>'<div class="item"><div class="who"><div><b>'+esc(fmtDateY(k))+'</b><small>'+(k>=today?'جاي':'فات')+'</small></div></div><button class="btn sm" data-act="cl-del" data-d="'+esc(k)+'">شيل</button></div>').join('')+'</div>':'<div class="empty">مفيش أيام مقفولة.</div>');
}
function closedSec(){
  return '<section class="sec"><h3>أيام إغلاق المحل (عيد، تجديد...)</h3><small class="muted">اليوم المقفول بيتحسب إجازة لكل الموظفين: مفيش غياب ولا خصم ولا تنبيهات. لو حد اشتغل فيه بيتسجّل حضوره عادي.</small>'+
    '<div class="row2" style="margin-top:8px"><label class="f">اليوم<input class="inp" type="date" id="cl-d" aria-label="يوم الإغلاق"></label><div class="actions" style="align-self:end"><button class="btn" data-act="cl-add">قفل اليوم ده</button></div></div>'+
    '<div id="closedbox">'+closedInner()+'</div></section>';
}
async function closedSave(next,msg){
  if(await wr(()=>{const b=S.db.batch(),was=[...(S.closed||[])];b.set(S.db.doc('config/closed'),{days:[...next].sort(),updatedAt:Date.now()});
    olog(b,'closed','closed','',{days:was.filter(k=>!next.has(k)).sort()},{days:[...next].filter(k=>was.indexOf(k)<0).sort()});return b.commit()})){S.closed=next;inval('att');const b=$('#closedbox');if(b)b.innerHTML=closedInner();toast(msg)}
}
function setupHTML(){return '<main class="panel">'+tidyMark()+'<h2>إعداد أولي</h2><p class="muted" style="margin:0">خطوة واحدة بس. بعدها تضيف الموظفين من لوحة المدير.</p>'+cfgForm(true)+'</main>'}
/* T-06: المدير يشوف الشيفتات ويسجّل يوم إغلاق. الفروع والقواعد للمالك بس (والقواعد بترفضها من السيرفر) */
function mgrSettings(){
  const c=S.cfg||{};
  return '<section class="sec"><h3>الشيفتات</h3><div class="list">'+(c.shifts||[]).map(x=>'<div class="item"><div class="who"><div><b>'+esc(x.name)+'</b><small>بيبدأ '+esc(fmtHM(x.start))+'</small></div></div></div>').join('')+'</div><small class="muted">الفروع والشيفتات والقواعد بيغيّرها صاحب المحل بس.</small></section>'+
    closedSec()+pushBox()+'<section class="sec"><h3>حساب المدير</h3><small>داخل بـ <b dir="ltr">'+esc(S.fbUser&&S.fbUser.email||'')+'</b></small><div class="actions"><button class="btn sm" data-act="reset-pw">ابعتلي لينك تغيير الباسورد</button></div></section>'+(window.TidyU2sw?window.TidyU2sw.box():'');
}
function tabSettings(){if(!isBoss())return mgrSettings();if(!S.draft)S.draft=newDraft(S.cfg);const acct=(window.TIDY&&window.TIDY.isOwner?'<div id="tidy-acctbox">'+window.TIDY.acctTab()+'</div>':(window.TIDY?'<section class="sec"><h3>الاشتراك</h3><small class="muted">الباقة والدفع وتجديد الاشتراك.</small><div class="actions"><a class="btn" href="../app/?tab=bill">فتح صفحة الاشتراك</a></div></section>':''))+'<section class="sec"><h3>حساب المدير</h3><small>داخل بـ <b dir="ltr">'+esc(S.fbUser&&S.fbUser.email||'')+'</b></small><div class="actions"><button class="btn sm" data-act="reset-pw">ابعتلي لينك تغيير الباسورد</button></div></section>',tools=(window.ThrillsSetup?window.ThrillsSetup.button():'')+(window.ThrillsLeads?window.ThrillsLeads.button():''),LY=window.ThrillsLayout,tn=window.TIDY&&window.TIDY.tenant,lim=staffLimit(),strip=LY&&tn?LY.sum([{v:tn.plan||'Starter',l:'الباقة',tone:'warn'},{v:S.staff.length+(lim===Infinity?'':'/'+lim),l:'الموظفين',tone:lim!==Infinity&&S.staff.length>=lim?'bad':''}]):'';return strip+(window.TidyU2sw?window.TidyU2sw.box():'')+cfgForm(false,acct,tools)}
async function saveCfg(setup){
  const d=S.draft,err=m=>{const e=$('#c-err');if(e)e.textContent=m};
  const was=id=>((S.cfg&&S.cfg.branches)||[]).find(x=>x.id===id);   // مسح اسم فرع متسجّل مش معناه يتشال: الاسم القديم يفضل
  const branches=d.branches.map(b=>({id:b.id,name:b.name.trim()||(was(b.id)||{}).name||'',lat:b.lat==null?null:b.lat,lng:b.lng==null?null:b.lng})).filter(b=>b.name);
  if(!branches.length)return err('اكتب اسم فرع واحد على الأقل');
  let sdErr='';
  const shifts=d.shifts.map(x=>{const o={id:x.id,name:x.name.trim(),start:x.start},days={};
    (x.sd||[]).forEach(r=>{const st=r.start||'',h=Number(r.hours)||0;if(!st&&!h)return;
      if(st&&!/^\d{2}:\d{2}$/.test(st))sdErr='وقت البداية في اليوم الخاص غلط';
      if(h&&!(h>=1&&h<=16))sdErr='مدة اليوم الخاص بين 1 و 16 ساعة';
      if(days[r.day]!=null)sdErr='يوم متكرر في نفس الشيفت ('+DAYS[Number(r.day)]+')';
      const f={};if(st)f.start=st;if(h)f.hours=h;days[r.day]=f});
    if(Object.keys(days).length)o.days=days;return o}).filter(x=>x.name);
  if(sdErr)return err(sdErr);
  if(!shifts.length||shifts.some(x=>!/^\d{2}:\d{2}$/.test(x.start)))return err('كل شيفت محتاج اسم ووقت بداية');
  const grace=Number(d.grace),earlyMin=Number(d.earlyMin),absentAfter=Number(d.absentAfter),forgotHours=Number(d.forgotHours);
  if(!(grace>=0&&grace<=120))return err('فترة السماح بين 0 و 120 دقيقة');
  if(!(earlyMin>=0&&earlyMin<=240))return err('الحضور بدري بين 0 و 240 دقيقة');
  if(!(absentAfter>=0&&absentAfter<=480))return err('تنبيه الغياب بين 0 و 480 دقيقة');
  if(!(forgotHours>=1&&forgotHours<=16))return err('تنبيه نسيان الانصراف بين 1 و 16 ساعة');
  const shiftHours=Number(d.shiftHours),earlyTol=Number(d.earlyTol);
  if(!(shiftHours>=1&&shiftHours<=16))return err('ساعات الوردية بين 1 و 16');
  if(!(earlyTol>=0&&earlyTol<=60))return err('سماح الانصراف المبكر بين 0 و 60 دقيقة');
  const owners=String(d.owners||'').split(/[,،\n]/).map(x=>x.trim()).filter(Boolean).slice(0,8);
  if(!setup){const gone=(S.cfg.branches||[]).filter(b=>!branches.some(x=>x.id===b.id));
    if(gone.some(b=>S.staff.some(s=>s.branch===b.id)))return err('في موظفين على فرع عايز تشيله. انقلهم لفرع تاني الأول.')}
  const next={shopName:(S.cfg&&S.cfg.shopName)||(window.TIDY&&window.TIDY.tenant&&window.TIDY.tenant.name)||'',geoLock:!!d.geoLock,permitOn:!!d.permitOn,geoRadius:Math.min(2000,Math.max(30,Number(d.geoRadius)||150)),branches,shifts,grace,earlyMin,absentAfter,forgotHours,shiftHours,earlyTol,owners,alertOn:Object.assign({},d.alertOn),createdAt:setup?Date.now():(S.cfg.createdAt||Date.now())};
  if(d.closedBr&&d.closedBr.length)next.closedBr=d.closedBr;
  const btn=$('#c-save');
  if(setup){
    if(!S.fbUser){err('لازم تدخل بحساب Tidy الأول');return}
    if(btn)btn.disabled=true;err('');
    try{await cfgWrite(next)}
    catch(e){err(errMsg(e));if(btn)btn.disabled=false;return}
    S.cfg=next;S.draft=null;S.isAdmin=true;S.adm.keep=false;
    S.view='admin';S.tab='home';S.adm.until=Date.now()+5*60000;render();toast('محلك جاهز. ضيف الموظفين وافتح رابط الحضور على التابلت');
    return;
  }
  if(await wr(()=>cfgWrite(next))){
    S.cfg=next;S.draft=newDraft(next);adminBody();toast('اتحفظت الإعدادات');
  }
}


/* ---------- events ---------- */
document.addEventListener('pointerdown',()=>{if(S.view==='admin')S.adm.until=Date.now()+5*60000},true);
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-act]');if(!t)return;
  const a=t.dataset.act;
  switch(a){
    case 'close':closeModal();break;
    case 'me-go':await meGo();break;
    case 'me-pick':mePick(t.dataset.id);break;
    case 'me-unbind':S.me=null;try{localStorage.removeItem('tidyrun.me')}catch(x){}render();break;
    case 'go-kiosk':S.meMode=false;render();break;
    case 'go-mgr':S.mgr=true;render();break;
    case 'go-pair':location.href='/tablet/';break;
    case 'pick':pick(t.dataset.id);break;
    case 'chip':S.branch=t.dataset.b;try{localStorage.setItem('tidyrun.branch',S.branch)}catch(x){}render();break;
    case 'admin-login':adminLogin();break;
    case 'svc':svcOpen();break;
    case 'install':installApp();break;
    case 'test-alert':testAlert();break;
    case 'push-toggle':pushToggle();break;
    case 'reset-pw':resetPw();break;
    case 'lang':window.setLang(window.__lang==='en'?'ar':'en');break;
    case 'logout':logout();break;
    case 'more':S.moreOpen=S.moreOpen===t.dataset.s?null:t.dataset.s;render();break;
    case 'tab':S.tab=t.dataset.t;try{if(S.adm.keep)localStorage.setItem('tidyrun.admTab',S.tab)}catch(x){}if(S.tab==='settings')S.draft=newDraft(S.cfg);if(S.tab==='oset'&&window.ThrillsOrders)window.ThrillsOrders.resetDraft();render();break;
    case 'a-chip':S.adm.branch=t.dataset.b;adminBody();break;
    case 't-flt':S.adm.flt=t.dataset.f;adminBody();break;
    case 's-chip':S.stfB=t.dataset.b;adminBody();break;
    case 'd-prev':S.adm.date=addDays(S.adm.date,-1);adminBody();break;
    case 'd-next':S.adm.date=addDays(S.adm.date,1);adminBody();break;
    case 'd-today':S.adm.date=S.today;adminBody();break;
    case 'tl':tileList(t.dataset.k,t.dataset.d,t.dataset.b);break;
    case 'rec-new':recModal(null,t.dataset.staff);break;
    case 'cl-add':{const v=($('#cl-d')||{}).value;if(!/^\d{4}-\d{2}-\d{2}$/.test(v)){toast('اختار اليوم الأول');break}
      const nx=new Set(S.closed);nx.add(v);await closedSave(nx,'اتقفل اليوم ده');break}
    case 'cl-del':{const nx=new Set(S.closed);nx.delete(t.dataset.d);await closedSave(nx,'اتشال');break}
    case 'swap-open':swapModal();break;
    case 'sw-mode':SW.mode=t.dataset.m;swapModal(true);break;
    case 'solo-go':await soloGo();break;
    case 'solo-cancel':await soloCancel(t.dataset.d,t.dataset.a);break;
    case 'swap-go':await swapGo();break;
    case 'swap-cancel':await swapCancel(t.dataset.d,t.dataset.a,t.dataset.b);break;
    case 'ff-go':await fixForgotGo(t.dataset.id,t.dataset.m);break;
    case 'perm-ok':case 'perm-no':{const f=()=>permDecide(t.dataset.id,a.slice(5));await(window.TidyU2?window.TidyU2.hold(t.dataset.id,f):f());break}
    case 'rec-fix':{const r=(S.att.concat(recordsFor(S.adm.date))).find(x=>x.id===t.dataset.id)||olderRec(t.dataset.id);if(r)await fixForgot(r)}break;
    case 'rec-edit':{const r=recordsFor(S.adm.date).find(x=>x.id===t.dataset.id);if(r)recModal(r)}break;
    case 'preset':{const p=preset(t.dataset.p);S.rep.from=p[0];S.rep.to=p[1];runReport()}break;
    case 'rep-run':S.rep.from=$('#rfrom').value;S.rep.to=$('#rto').value;runReport();break;
    case 'r-chip':S.rep.branch=t.dataset.b;S.rep.emp='all';adminBody();break;
    case 'rep-detail':repDetail(t.dataset.id);break;
    case 'rep-xlsx':await repXlsx();break;
    case 'rep-print':repPrint();break;
    case 'staff-new':staffModal();break;
    case 'staff-edit':staffModal(t.dataset.id);break;
    case 'staff-bulk':bulkModal();break;
    case 'set-go':{const g=document.getElementById('sg-'+t.dataset.g);if(g){g.open=true;S.setOpen=S.setOpen||{};S.setOpen[t.dataset.g]=true;g.scrollIntoView({behavior:'smooth',block:'start'})}}break;
    case 'cfg-add':{const l=t.dataset.l;S.draft[l].push(l==='branches'?{id:uid('b'),name:''}:{id:uid('sh'),name:'',start:'09:00'});S.view==='admin'?adminBody():render()}break;
    case 'cfg-loc':{const i=Number(t.dataset.i);t.disabled=true;
      getPos().then(async p=>{const b=S.draft.branches[i];if(b){b.lat=p.lat;b.lng=p.lng}
        /* لو الفرع محفوظ قبل كده، المكان بيتحفظ فورًا (من غير ما تحتاج تدوس حفظ) عشان ما يضيعش لو خرجت من الصفحة */
        const sv=b&&S.cfg&&(S.cfg.branches||[]).some(x=>x.id===b.id);let saved=false;
        if(sv&&S.isAdmin){const nb=S.cfg.branches.map(x=>x.id===b.id?Object.assign({},x,{lat:p.lat,lng:p.lng}):x);
          saved=await wr(()=>cfgWrite(Object.assign({},S.cfg,{branches:nb})));if(saved)S.cfg=Object.assign({},S.cfg,{branches:nb})}
        toast(saved?'اتحدد مكان المحل واتحفظ (دقة ±'+Math.round(p.acc)+' م)':'اتحدد المكان (دقة ±'+Math.round(p.acc)+' م). اضغط حفظ');S.view==='admin'?adminBody():render()}).catch(er=>{t.disabled=false;toast(geoMsg(er))})}break;
    case 'sd-add':{const x=S.draft.shifts[Number(t.dataset.i)];x.sd=x.sd||[];const used=x.sd.map(r=>String(r.day)),free=[5,6,0,1,2,3,4].find(n=>!used.includes(String(n)));x.sd.push({day:String(free==null?5:free),start:'',hours:''});S.view==='admin'?adminBody():render()}break;
    case 'sd-del':{S.draft.shifts[Number(t.dataset.i)].sd.splice(Number(t.dataset.j),1);S.view==='admin'?adminBody():render()}break;
    case 'cfg-del':{S.draft[t.dataset.l].splice(Number(t.dataset.i),1);S.view==='admin'?adminBody():render()}break;
    case 'br-close':{const d=S.draft,b=d.branches[Number(t.dataset.i)];if(!b||t.disabled)break;t.disabled=true;
      const used=await brUsed(b.id);if(S.draft!==d||d.branches.indexOf(b)<0||d.branches.length<2){t.disabled=false;break}
      d.branches.splice(d.branches.indexOf(b),1);if(used){const o=(S.cfg.branches||[]).find(x=>x.id===b.id);d.closedBr.push({id:b.id,name:b.name.trim()||(o&&o.name)||'',lat:b.lat==null?null:b.lat,lng:b.lng==null?null:b.lng,closed:S.today})}
      if(S.view==='admin'&&S.tab==='settings')adminBody()}break;
    case 'br-open':{const b=S.draft.closedBr.splice(Number(t.dataset.i),1)[0];if(b){const o=Object.assign({},b);delete o.closed;S.draft.branches.push(o)}adminBody()}break;
    case 'cfg-save':await saveCfg(!S.cfg);break;
  }
});
/* الكيبورد مفتوح: نخفي شريط التنقل السفلي (موبايل بس) عشان iOS ما يرعّش الصفحة.
   القايمة المنسدلة (select) مش بتفتح كيبورد فمش بتتحسب. ولو الحقل اتشال من الصفحة من غير focusout
   (إعادة رسم)، الكلاس بيتشال لوحده فالشريط ما يفضلش مخفي. */
(function(){const isF=e=>e&&e.tagName&&/^(INPUT|TEXTAREA)$/.test(e.tagName)&&!/^(checkbox|radio|button|submit|file|range|color)$/.test(e.type||'');let tm=0;
  /* لما الكيبورد يفتح نثبّت أقل ارتفاع للصفحة: لو قايمة بتتفلتر وإنت بتكتب (اسم صنف، بحث) والصفحة قصرت، iOS كان بيزحلق السكرول ويرعّش. بيتشال لما الكيبورد يقفل. */
  const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);if(IOS)document.documentElement.classList.add('ios');
  const lock=()=>{if(IOS)return;const b=document.body;if(!b.dataset.kh){b.dataset.kh='1';b.style.minHeight=Math.max(document.documentElement.scrollHeight,innerHeight)+'px'}};
  const unlock=()=>{const b=document.body;if(b.dataset.kh){delete b.dataset.kh;b.style.minHeight=''}};
  const on=()=>{lock();document.body.classList.add('kbd')};
  const off=()=>{if(!isF(document.activeElement)){document.body.classList.remove('kbd');unlock()}};
  document.addEventListener('focusin',e=>{if(isF(e.target)){clearTimeout(tm);on()}else off()});
  document.addEventListener('focusout',()=>{clearTimeout(tm);tm=setTimeout(off,120)});
  /* نخفي بار التنقل بمجرد لمس حقل كتابة (قبل ما iOS يبدأ يحرّك الصفحة) عشان ما يرعّش */
  /* كان لمس أي حقل (حتى لو بتسحب الصفحة وإصبعك نازل على حقل) بيشغّل وضع الكيبورد ويخفي شريط التنقل، وبعد ما ترفع إصبعك بيرجّعه: وإنت بتسكرول فورم كله حقول كان الشريط يختفي ويظهر والصفحة ترعش. دلوقتي الوضع بيتفعّل بس لو ضغطة حقيقية (من غير سحب). */
  let pd=null;
  document.addEventListener('pointerdown',e=>{pd={x:e.clientX,y:e.clientY,t:e.target};if(IOS&&isF(e.target)){clearTimeout(tm);on()}else if(!isF(e.target))setTimeout(off,400)},true);
  document.addEventListener('pointerup',e=>{const p=pd;pd=null;if(!IOS&&p&&isF(e.target)&&Math.abs(e.clientX-p.x)<10&&Math.abs(e.clientY-p.y)<10){clearTimeout(tm);on()}},true);
  document.addEventListener('pointercancel',()=>{pd=null},true);
  window.addEventListener('pageshow',off);document.addEventListener('visibilitychange',off);
  setInterval(()=>{if(document.body.classList.contains('kbd'))off()},800);})();
/* اقتراحات الكتابة (بدل datalist بتاع المتصفح اللي بيرعّش كيبورد iOS): القايمة بتظهر تحت الحقل في مكانها من غير ما تتحرك الشاشة */
(function(){
  const src=i=>{const d=document.getElementById(i.dataset.sug);return d?Array.from(d.options).map(o=>o.value):[]};
  const box=i=>{let b=i.parentNode.querySelector(':scope>.sug');if(!b){b=document.createElement('div');b.className='sug';b.hidden=true;i.after(b)}return b};
  function show(i){
    const q=i.value.trim().toLowerCase(),all=src(i);
    const l=all.filter(v=>v&&v.toLowerCase()!==q&&(!q||v.toLowerCase().indexOf(q)>-1)).slice(0,8),b=box(i);
    if(!l.length){b.hidden=true;b.innerHTML='';return}
    b.innerHTML='';l.forEach(v=>{const x=document.createElement('button');x.type='button';x.className='sug-i';x.textContent=v;b.appendChild(x)});b.hidden=false;
  }
  document.addEventListener('input',e=>{const i=e.target;if(i&&i.dataset&&i.dataset.sug)show(i)});
  document.addEventListener('focusin',e=>{const i=e.target;if(i&&i.dataset&&i.dataset.sug)show(i)});
  document.addEventListener('pointerdown',e=>{const x=e.target&&e.target.closest&&e.target.closest('.sug-i');if(x)e.preventDefault()},true);
  document.addEventListener('click',e=>{
    const x=e.target&&e.target.closest&&e.target.closest('.sug-i');
    if(x){const b=x.parentNode,i=b.previousElementSibling;if(i&&i.dataset&&i.dataset.sug){i.value=x.textContent;b.hidden=true;b.innerHTML='';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}return}
    document.querySelectorAll('.sug:not([hidden])').forEach(b=>{if(b.previousElementSibling!==e.target){b.hidden=true;b.innerHTML=''}});
  });
  document.addEventListener('focusout',e=>{const i=e.target;if(i&&i.dataset&&i.dataset.sug)setTimeout(()=>{const b=i.parentNode&&i.parentNode.querySelector(':scope>.sug');if(b&&document.activeElement!==i){b.hidden=true;b.innerHTML=''}},200)});
})();
document.addEventListener('toggle',e=>{const t=e.target&&e.target.dataset;if(!t)return;if(t.adv)S.advOpen=e.target.open;if(t.g){S.setOpen=S.setOpen||{};S.setOpen[t.g]=e.target.open}},true);
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='q'){S.search=t.value;fillGrid();return}
  if(t.id==='mq'){S.meSearch=t.value;meFill();return}
  if(t.dataset.sd&&S.draft){const r=S.draft.shifts[Number(t.dataset.i)].sd[Number(t.dataset.j)];if(r)r[t.dataset.f]=t.value;return}
  if(t.dataset.list){S.draft[t.dataset.list][Number(t.dataset.i)][t.dataset.f]=t.value;return}
  if(t.dataset.k&&S.draft){S.draft[t.dataset.k]=t.value}
});
document.addEventListener('change',e=>{
  if(e.target.dataset&&e.target.dataset.geo&&S.draft){S.draft.geoLock=e.target.checked;return}
  if(e.target.dataset&&e.target.dataset.permit&&S.draft){S.draft.permitOn=e.target.checked;return}
  if(e.target.dataset&&e.target.dataset.ck&&S.draft){S.draft.alertOn[e.target.dataset.ck]=e.target.checked;return}
  if(e.target.id==='adate'&&e.target.value){S.adm.date=e.target.value;adminBody()}
  if(e.target.id==='r-emp'){S.rep.emp=e.target.value;adminBody()}
});

/* ---------- boot ---------- */
async function boot(){
  render();
  const cfg=window.TIDY_FIREBASE;
  if(!cfg||!cfg.apiKey||/PASTE|YOUR/i.test(cfg.apiKey)){S.cfgErr='لسه ما اتحطش إعداد Firebase. اتبع خطوات ملف README.';render();return}
  if(!window.firebase){S.cfgErr='مقدرتش أحمّل مكتبة Firebase. اتأكد من النت وافتح الصفحة تاني.';render();return}
  try{
    firebase.initializeApp(cfg);S.db=firebase.firestore();S.auth=firebase.auth();
    try{await S.db.enablePersistence({synchronizeTabs:true})}catch(e){}
  }catch(e){S.db=null;S.cfgErr='إعداد Firebase غلط. راجع firebase-config.js';render();return}
  S.auth.onAuthStateChanged(async u=>{
    S.fbUser=u;if(S.settingUp)return;let adm=false,devOk=false;
    if(u&&!u.isAnonymous){try{const d=await S.db.doc('admins/'+u.uid).get();adm=d.exists;if(adm&&window.TIDY)window.TIDY.setRole(d.data())}catch(e){}}
    let keep=false;try{keep=localStorage.getItem('tidyrun.keep')==='1'}catch(e){}
    if(u&&!u.isAnonymous&&!adm){S.auth.signOut().catch(()=>{})}
    if(u&&u.isAnonymous)devOk=await devCheck(u);
    else if(!u){
      /* مفيش حساب: لو الجهاز مربوط قبل كده بيدخل لوحده بحساب الجهاز */
      const c=devCreds();
      if(c&&window.TIDY&&c.tid===window.TIDY.tid){try{await S.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);await S.auth.signInAnonymously();return}catch(e){}}
    }
    S.isAdmin=adm;S.needPair=!adm&&!devOk;
    if(adm){S.adm.keep=keep;window.TIDY&&window.TIDY.start(S.db.__real)}else if(window.TIDY)window.TIDY.stop();
    if(adm||devOk)startData();
    S.authReady=true;
    if(adm)subAlerts();
    else{if(window.ThrillsCost)window.ThrillsCost.clear();if(window.ThrillsStock)window.ThrillsStock.clear();if(window.ThrillsPay)window.ThrillsPay.clear();if(window.ThrillsAcct)window.ThrillsAcct.clear();if(window.ThrillsDash)window.ThrillsDash.clear();if(unsubAlerts){unsubAlerts();unsubAlerts=null}S.alerts=[];if(S.view==='admin')S.view='kiosk'}
    if(adm&&keep&&S.view!=='admin'){let was=false;try{was=localStorage.getItem('tidyrun.admView')==='1'}catch(e){}if(was){if(document.querySelector('#modal .sheet'))closeModal();enterAdmin(true);return}}
    if(!(S.view==='admin'&&adm&&S.tab==='settings'&&$('#abody')))render();
  });
}
/* التابلت المربوط: بيانات الجهاز في localStorage، وحساب الجهاز (مجهول) متسجّل في tenants/{tid}/dauth */
function devCreds(){try{const c=JSON.parse(localStorage.getItem('tidy.dev')||'null');return c&&c.tid&&c.dev&&c.secret?c:null}catch(e){return null}}
async function devCheck(u){
  const dd=S.db.doc('dauth/'+u.uid);
  try{const d=await dd.get();if(d.exists)return true}
  catch(e){return !!(e&&(e.code==='unavailable'||e.code==='failed-precondition'))||!navigator.onLine?!!devCreds():false}
  const c=devCreds();if(!c||!window.TIDY||c.tid!==window.TIDY.tid)return false;
  try{await dd.set({dev:c.dev,secret:c.secret,ts:firebase.firestore.FieldValue.serverTimestamp()});return true}
  catch(e){if(e&&e.code==='permission-denied'){try{localStorage.removeItem('tidy.dev')}catch(x){}}return false}
}
/* اشتراكات البيانات: بتبدأ بس لما يكون فيه وصول (مدير أو تابلت مربوط) */
/* ملخص الموظفين (pub) فيه مبالغ مكافآت وجزاءات: المدير اللي مرتباته مقفولة بياخد الموظف المثالي وقايمة الخامات بس */
let unsubPub=[];
function subPub(){
  unsubPub.forEach(f=>{try{f()}catch(e){}});S.pub={};
  const go=()=>{if(S.view==='kiosk'||S.view==='me')render();else inval('pub')};
  unsubPub=S.isAdmin&&!seePay()?['_best','_items'].map(k=>S.db.doc('pub/'+k).onSnapshot(d=>{if(d.exists)S.pub[k]=d.data();else delete S.pub[k];go()},()=>{})):
    [S.db.collection('pub').onSnapshot(q=>{S.pub={};q.docs.forEach(d=>{S.pub[d.id]=d.data()});go()},()=>{})];
}
if(window.TIDY)window.TIDY.onRole=()=>{
  ['ThrillsPay','ThrillsAcct','ThrillsDash'].forEach(k=>{if(window[k])window[k].clear()});if(S.dataOn)subPub();
  if(S.view==='admin'){closeModal();render();toast(seePay()?'صاحب المحل فتح لك المرتبات':'صاحب المحل قفل المرتبات عنك')}
};
function startData(){
  if(S.dataOn)return;S.dataOn=true;
  if(window.TIDY)window.TIDY.init(S.db.__real,()=>{if((S.view==='admin'||S.view==='kiosk')&&!document.querySelector('#modal .sheet')){if(S.view==='admin'&&typingNow()){S.pendInval=true;return}render()}});
  S.db.doc('config/main').onSnapshot(s=>{S.cfg=s.exists?cfgIn(s.data()):null;S.loaded.cfg=true;S.cfgErr='';
    if(S.view==='admin'&&S.tab==='settings'&&S.cfg&&$('#abody'))return;
    if(S.view==='admin'&&S.cfg&&$('#abody')&&typingNow()){S.pendInval=true;return}
    render()},e=>{S.loaded.cfg=true;S.cfgErr=(e&&e.code==='permission-denied')?'مفيش صلاحية قراءة. لازم تنشر قواعد Firestore (ملف firestore.rules) من خطوات README.':'مفيش اتصال بقاعدة البيانات. اتأكد من النت.';render()});
  S.db.doc('config/closed').onSnapshot(s=>{S.closed=new Set((s.exists&&s.data().days)||[]);inval('att');if(S.view==='admin'&&S.tab==='settings'&&$('#closedbox'))$('#closedbox').innerHTML=closedInner()},()=>{});
  S.db.collection('staff').onSnapshot(q=>{S.staff=mapDocs(q);S.loaded.staff=true;inval('staff')},()=>{});
  S.db.collection('swapreqs').where('date','>=',addDays(dkey(Date.now()),-62)).onSnapshot(q=>{S.swapreqs=mapDocs(q);inval('att');inval('swapreqs')},()=>{});
  subPub();
  subAtt();checkSkew();setInterval(checkSkew,30*60000);
  window.addEventListener('offline',()=>toast('مفيش نت دلوقتي. البصمات هتتسجل على الجهاز وتترفع لوحدها أول ما النت يرجع.'));
  window.addEventListener('online',()=>toast('النت رجع. بيرفع البصمات اللي كانت مستنية.'));
  setInterval(tick,5000);
  setInterval(sweep,60000);setTimeout(sweep,10000);
  if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});
    /* الضغط على إشعار والتطبيق مفتوح */
    navigator.serviceWorker.addEventListener('message',e=>{const d=e.data||{};if(!d.tidyGo)return;
      if(S.view==='admin'&&S.isAdmin){closeModal();window.__go=d.tidyGo;render()}
      else if(d.url){location.replace(d.url);location.reload()}})}
}
document.addEventListener('click',e=>{const i=e.target;if(i&&i.matches&&i.matches('.stp-date input')&&i.showPicker){try{i.showPicker()}catch(x){}}});
window.__T={cfgOut,olog,chg,isBoss,seePay,dayOpts,offNote,OFF_ERR,reportRows,tilesHtml,staffLimit,staffRoom,freeSlots,limitModal,inTenant,monthStepper,pickMonth,dayStatus,dayRows,forgotList,permNeed,permLeft,swapOf,swTxt,shiftIdOn,hoursOf,shiftAt,doAction,isOffOn,openPin,S,$,esc,toast,wr,offsetOf,atTime,addDays,fromKey,OPEN_MAX,DAYS,fmtDateY,shiftOf,fmtHM,hm,push,openModal,closeModal,mapDocs,fmtT,fmtDate,fmtDur,dkey,uid,brName,hashPin,newTopic,setApp,head,render,norm,adminBody};
boot();


})();

/* تشخيص الرعشة (بيشتغل بس لو الرابط فيه ?dbg=1): بيسجّل اللي بيحصل للحقل والكيبورد والصفحة على الشاشة */
(function(){
  if(!/[?&]dbg=1/.test(location.search))return;
  const box=document.createElement('pre');box.style.cssText='position:fixed;top:0;left:0;right:0;z-index:99999;margin:0;padding:4px 6px;background:rgba(255,255,255,.92);color:#000;font:10px/1.25 monospace;direction:ltr;max-height:34vh;overflow:hidden;pointer-events:none;white-space:pre-wrap';
  document.documentElement.appendChild(box);const L=[];const t0=Date.now();
  const log=m=>{L.push(((Date.now()-t0)/1000).toFixed(2)+' '+m);if(L.length>22)L.shift();box.textContent=L.join('\n')};
  const nm=e=>e?((e.tagName||'?')+(e.id?'#'+e.id:'')+(e.dataset&&e.dataset.c?'['+e.dataset.c+']':'')):'null';
  document.addEventListener('focusin',e=>log('focusin '+nm(e.target)),true);
  document.addEventListener('focusout',e=>log('focusout '+nm(e.target)+' ->'+nm(e.relatedTarget)+' conn='+e.target.isConnected),true);
  document.addEventListener('scroll',()=>log('scroll y='+Math.round(scrollY)),true);
  window.addEventListener('resize',()=>log('resize '+innerWidth+'x'+innerHeight));
  if(window.visualViewport)visualViewport.addEventListener('resize',()=>log('vv '+Math.round(visualViewport.height)+' top='+Math.round(visualViewport.offsetTop)));
  const mo=new MutationObserver(m=>{m.forEach(r=>{if(r.type==='childList'&&r.target){const id=r.target.id||r.target.className||r.target.tagName;if(/^(app|abody|modal)$/.test(r.target.id||''))log('DOM '+id+' +'+r.addedNodes.length+' -'+r.removedNodes.length)}
    if(r.type==='attributes'&&r.target===document.body)log('body.class='+document.body.className)})});
  mo.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  log('dbg on '+navigator.userAgent.slice(-40));
})();
