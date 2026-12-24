/* Tidy - الشكل الجديد (اختياري، للوحة المدير بس). مفتاح لكل جهاز: localStorage tidyrun.ui2.
   لما يكون مقفول الملف ده بيعرّف المفتاح في الإعدادات وبس. مفيش أي كتابة في Firestore ومفيش حسابات جديدة. */
(function(){
'use strict';
let on=false;try{on=localStorage.getItem('tidyrun.ui2')==='1'}catch(e){}
window.TidyU2sw={box:()=>'<section class="sec" id="u2sw"><h3>شكل لوحة المدير</h3><small class="muted">بيتغيّر على الجهاز ده بس، وتقدر ترجع في أي وقت. بياناتك وشاشة الحضور زي ما هي.</small><div class="chips" role="group" aria-label="شكل لوحة المدير"><button type="button" class="chip" data-u2set="0" aria-pressed="'+!on+'">الشكل الحالي</button><button type="button" class="chip" data-u2set="1" aria-pressed="'+on+'">الشكل الجديد</button></div></section>'};
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-u2set]');if(!b||(b.dataset.u2set==='1')===on)return;
  try{if(b.dataset.u2set==='1')localStorage.setItem('tidyrun.ui2','1');else localStorage.removeItem('tidyrun.ui2')}catch(x){return}
  location.reload();
});
if(!on)return;

const T=()=>window.__T,U={i:0,q:'',last:'',html:'',fp:false,pid:null},LTR=()=>window.__lang==='en';
const nf=x=>Number(x).toLocaleString(window.TLOC);
const first=n=>{const p=String(n||'').trim().split(/\s+/);return /^(عبد|أبو|ابو|أم|ام)$/.test(p[0])&&p[1]?p[0]+' '+p[1]:p[0]};
/* عدد بالعربي: واحد، اتنين، 3-10، 11+ */
const cnt=(n,one,two,few,many)=>n===1?one:n===2?two:nf(n)+' '+((n%100>=3&&n%100<=10)?few:many);
/* 4 ألوان للوظايف: مشروبات وحلو، كاش وإدارة، صالة وتوصيل، مطبخ. أي وظيفة تانية رملي */
const RG={'#FFD768':'barista headbarista baristaassist bartender icecream scooper dessert seller',
  '#BFE1F3':'cashier manager supervisor accountant admin hallmgr callorders storekeeper inventory',
  '#CBC7FA':'waiter captain host runner delivery driver steward cleaner security assistant packer merch maintenance',
  '#A9DFC6':'chef cook execchef souschef partiechef pizzaiolo commis grill fry prep pastrychef baker headbaker dough bakeassist'},RC={};
Object.keys(RG).forEach(c=>RG[c].split(' ').forEach(r=>{RC[r]=c}));
const rc=s=>RC[s.role]||'#EADFC8';
const av=s=>window.TidyAv.h(s);

/* ---------- الجملة الكبيرة فوق (من الداتا الموجودة) ---------- */
const H={
  home(){
    const HM=window.ThrillsHome;if(!HM||!HM.need)return '';
    const L=HM.need();if(!L.length)return '<h2>كله تمام. مفيش حاجة مستنياك.</h2>';
    U.i=(U.i%L.length+L.length)%L.length;const x=L[U.i],who=(x.who||[]).filter(Boolean).slice(0,3);
    return '<div class="u2pile"><article class="c"><div class="tp">'+(who.length?'<span class="fc3" aria-hidden="true">'+who.map(av).join('')+'</span>':'<span class="ico '+x.lvl+'">'+HM.icon(x.ic)+'</span>')+
      (L.length>1?'<button type="button" class="nx" data-u2="next" aria-label="اللي بعده"><span class="num">'+(U.i+1)+(LTR()?' / ':' من ')+L.length+'</span></button>':'')+'</div>'+
      '<h2>'+x.title+'</h2><p class="nt">'+x.note+'</p><div class="ac">'+x.acts+'</div></article>'+(L.length>1?'<s></s>':'')+(L.length>2?'<s></s>':'')+'</div>';
  },
  today(){
    const t=T(),S=t.S,k=S.adm.date,d=t.dayRows(k,S.adm.branch),R=d.rows.filter(x=>!x.st.orphan&&x.status!=='off'&&x.status!=='future');
    if(k>S.today||!d.rows.length)return '';
    const now=k===S.today,A=R.filter(x=>x.status==='absent'),late=x=>!!(x.rs[0]&&x.rs[0].lateMin>0),n=t.esc;
    const ttl=!A.length?(now?'مفيش غياب لحد دلوقتي':'محدش غاب في اليوم ده'):A.length<3?(now?'غياب النهارده: ':'غياب اليوم ده: ')+A.map(x=>n(first(x.st.name))).join(LTR()?' و ':' و'):
      cnt(A.length,'','','غايبين','غايب')+(now?' النهارده':' في اليوم ده');
    const o=A.concat(R.filter(x=>x.status!=='absent'&&late(x)),R.filter(x=>x.status!=='absent'&&!late(x)&&x.rs.length)),show=o.length>6?o.slice(0,5):o;
    return '<h2>'+ttl+'</h2><p>'+(LTR()?(d.c.in+d.c.done)+' of '+R.length+' clocked in':'حضر '+(d.c.in+d.c.done)+' من '+R.length)+(d.c.late?' · المتأخرين '+d.c.late:'')+'</p>'+
      (o.length?'<div class="u2crew">'+show.map(x=>'<button type="button" class="'+(x.status==='absent'?'x':late(x)?'w':'')+'" data-pf="'+n(x.st.id)+'" aria-label="بروفايل '+n(x.st.name)+'">'+av(x.st)+'<span>'+n(first(x.st.name))+'</span></button>').join('')+
        (o.length>6?'<button type="button" data-act="tab" data-t="staff" aria-label="كل الموظفين"><span class="av mr">+'+(o.length-5)+'</span><span>الباقي</span></button>':'')+'</div>':'');
  },
  staff(){
    const S=T().S,a=S.staff.filter(s=>s.active!==false).length;
    return a?'<h2>'+cnt(a,'موظف واحد في الفريق','موظفين اتنين في الفريق','موظفين في الفريق','موظف في الفريق')+'</h2><p>دوس على أي كارت يفتح الكارنيه بتاعه.</p>':'<h2>ضيف أول موظف</h2><p>كل موظف هيبقى له كارنيه فيه حضوره ومرتبه.</p>';
  },
  stock(){
    const K=window.ThrillsStock;if(!K||!K.ensure()||!K.hasItems())return '';const a=K.attention();
    return '<h2>'+(a.low?cnt(a.low,'خامة واحدة تحت الحد الأدنى','خامتين تحت الحد الأدنى','خامات تحت الحد الأدنى','خامة تحت الحد الأدنى'):'مفيش خامة تحت الحد الأدنى')+'</h2>';
  },
  expiry(){
    const K=window.ThrillsStock;if(!K||!K.ensure()||!K.hasItems())return '';const a=K.attention();
    return '<h2>'+(a.expired?cnt(a.expired,'دفعة واحدة انتهت صلاحيتها','دفعتين انتهت صلاحيتهم','دفعات انتهت صلاحيتها','دفعة انتهت صلاحيتها'):a.soon?cnt(a.soon,'دفعة واحدة قربت تنتهي','دفعتين قربوا ينتهوا','دفعات قربت تنتهي','دفعة قربت تنتهي'):'مفيش دفعة منتهية ولا قربت')+'</h2>';
  }
};
function sync(){
  const t=T(),el=document.getElementById('u2h');if(!t||!el)return;
  const S=t.S,sh=el.closest('.shell'),tab=S.tab;
  document.body.dataset.sec=sh.dataset.sec;
  if(U.last!==tab){U.last=tab;U.i=0;sh.classList.add('go');setTimeout(()=>sh.classList.remove('go'),700);
    const c=sh.querySelector('.subtabs [aria-pressed=true]');if(c&&c.parentNode.scrollWidth>c.parentNode.clientWidth)c.scrollIntoView({inline:'center',block:'nearest'})}
  let h='';try{const lk=window.TIDY&&window.TIDY.locked&&window.TIDY.locked(tab);h=H[tab]&&!lk?H[tab]():''}catch(e){h=''}
  if(el.__h!==h&&!(el.querySelector('.dr'))){el.__h=h;el.innerHTML=h;sh.classList.toggle('hh',!!h)}
  if(tab==='staff')filt();
}
let q=0;const later=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;sync()})};
new MutationObserver(m=>{if(m.some(r=>!(r.target.closest&&r.target.closest('#u2h'))))later()}).observe(document.getElementById('app'),{childList:true,subtree:true});

/* ---------- الموظفين: بحث وكروت ---------- */
const nrm=x=>String(x||'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().trim();
function search(n){return n>8?'<input id="u2q" class="inp u2q" type="search" placeholder="دوّر بالاسم" aria-label="دوّر على موظف" autocomplete="off" value="'+T().esc(U.q)+'">':''}
function filt(){const v=document.getElementById('u2q')?nrm(U.q):'';document.querySelectorAll('.u2id').forEach(c=>{const h=!!v&&nrm(c.dataset.n).indexOf(v)<0;if(c.hidden!==h)c.hidden=h})}
document.addEventListener('input',e=>{if(e.target.id==='u2q'){U.q=e.target.value;filt()}});
const KN={p:'حضور',w:'تأخير',b:'غياب',o:'إجازة'};
const kOf=x=>!x?'n':x.status==='present'?(x.lateDays||x.lateWarn?'w':'p'):x.status==='absent'?'b':x.status==='today'?'t':x.status==='off'||x.status==='leave'||x.status==='waived'?'o':'n';
const LG=()=>'<div class="u2lg">'+Object.keys(KN).map(k=>'<span><i class="k-'+k+'"></i>'+KN[k]+'</span>').join('')+'</div>';
function card(s,st){
  const t=T(),e=t.esc,P=window.ThrillsProfile,c=P.calc(P.rowOf(s.id)),off=s.active===false,rl=window.TidyAv.roleLabel(s.role);
  const pl=off?['','موقوف']:st==='absent'?['bad','غايب']:st==='off'?['','إجازة']:null,m={};let d='';
  if(c){c.days.forEach(x=>{m[x.k]=x});const n={};for(let i=-6;i<=0;i++){const k=kOf(m[t.addDays(t.S.today,i)]);n[k]=(n[k]||0)+1;d+='<i class="k-'+k+'"></i>'}
    d='<span class="u2d7" role="img" aria-label="آخر 7 أيام: '+Object.keys(KN).filter(k=>n[k]).map(k=>KN[k]+' '+n[k]).join('، ')+'">'+d+'</span>'}
  return '<article class="u2id'+(off?' off':'')+'" role="button" tabindex="0" data-pf="'+e(s.id)+'" data-n="'+e(s.name)+'" style="--rc:'+rc(s)+'" aria-label="بروفايل '+e(s.name)+'"><span class="u2ph">'+av(s).replace('<img ','<img loading="lazy" ')+(pl?'<span class="pill '+pl[0]+'">'+pl[1]+'</span>':'')+'</span><span class="u2tx"><b>'+e(s.name)+'</b><small>'+(rl?e(rl):'حدد الوظيفة')+'</small>'+d+'</span></article>';
}

/* ---------- الكارنيه ---------- */
const money=(l,v,sg)=>'<div class="u2kv"><span>'+l+'</span><b class="num"><span dir="ltr">'+(v?sg:'')+nf(Math.round(Math.abs(v)/100))+'</span> ج</b></div>';
function dayLine(id,k){
  const t=T(),P=window.ThrillsProfile,c=P.calc(P.rowOf(id)),x=c&&c.days.find(q=>q.k===k),g=kOf(x);
  return '<b>'+t.esc(t.fmtDate(k))+'</b><span>'+(g==='w'?'تأخير '+t.esc(t.fmtDur(x.late)):x&&x.forgot?'حضور من غير انصراف':({p:'حضور في الميعاد',b:'غياب من غير إذن',o:'إجازة',t:'لسه ماسجّلش النهارده',n:'مفيش تسجيل'})[g])+'</span>';
}
function open(id){
  const t=T(),S=t.S,e=t.esc,s=S.staff.find(x=>x.id===id);if(!s)return;
  if(U.pid!==id){U.pid=id;U.fp=false}
  const P=window.ThrillsProfile,c=P.calc(P.rowOf(id)),sh=t.shiftOf(s.shift),rl=window.TidyAv.roleLabel(s.role),mo=S.today.slice(0,7);
  let st='';try{const x=t.dayRows(S.today,'all').rows.find(q=>q.st.id===id);st=x?x.status:''}catch(x){}
  const inn=S.att.find(q=>q.staffId===id&&!q.outAt&&Date.now()-q.inAt<t.OPEN_MAX);
  const pl=s.active===false?['','موقوف']:({in:['ok','جوه المحل'+(inn?' من '+e(t.fmtT(inn.inAt)):'')],done:['','خلّص النهارده'],absent:['bad','غايب النهارده'],off:['','إجازة النهارده']})[st];
  const mn=e(new Date(t.fromKey(mo+'-01')).toLocaleDateString(window.TLOC,{month:'long'}));
  const sub=[rl||'حدد الوظيفة',(S.cfg.branches||[]).length>1?t.brName(s.branch):'',sh?sh.name+' '+t.fmtHM(sh.start):''].filter(Boolean).map(e).join(' · ');
  const back=!c?'<p class="muted">بيحمّل أرقام المرتب...</p>':!(c.salary>0)?'<p class="muted">المرتب لسه متحددش للموظف ده. حدده من المالية.</p>':
    money('المرتب الأساسي',c.base,'')+money(LTR()?'Deductions':'خصومات',c.ded,'−')+money('سلف',c.adv,'−')+money('إضافي ومكافآت',c.add,'+')+'<div class="u2kv t"><span>الصافي لحد دلوقتي</span><b class="num">'+nf(Math.round(c.net/100))+' ج</b></div>';
  let cal='';
  if(c){
    const lead=(t.fromKey(mo+'-01').getDay()+1)%7,W=[6,0,1,2,3,4,5].map(i=>LTR()?['Su','Mo','Tu','We','Th','Fr','Sa'][i]:['ح','ن','ث','ر','خ','ج','س'][i]);   // الأسبوع بيبدأ السبت
    const D=c.days.filter(x=>x.k<=S.today&&x.k.slice(0,7)===mo),sel=S.today;
    cal='<div><h2>'+(c.present+c.absent?(LTR()?'Present '+c.present+' of '+(c.present+c.absent)+' days':'حضور '+c.present+' من '+(c.present+c.absent)+' يوم'):'لسه مفيش أيام متسجّلة الشهر ده')+'</h2>'+(c.late?'<p>'+cnt(c.late,'تأخير مرة واحدة','تأخير مرتين','مرات تأخير','مرة تأخير')+(c.lateMin?' · '+e(t.fmtDur(c.lateMin)):'')+'</p>':c.present?'<p>مفيش تأخير الشهر ده.</p>':'')+'</div>'+
      '<div class="u2cm">'+W.map(x=>'<span class="h">'+x+'</span>').join('')+'<span></span>'.repeat(lead)+D.map(x=>{const k=kOf(x);return '<button type="button" class="k-'+k+'" data-u2="day" data-id="'+e(id)+'" data-k="'+x.k+'" aria-pressed="'+(x.k===sel)+'" aria-label="'+(+x.k.slice(8))+(KN[k]?'، '+KN[k]:'')+'">'+(+x.k.slice(8))+'</button>'}).join('')+'</div>'+
      '<div class="u2dl" id="u2dl" aria-live="polite">'+dayLine(id,sel)+'</div>'+LG().replace('k-p"','" style="background:var(--u-card)"');
  }else cal='<p>بيحمّل…</p>';
  t.openModal('<div class="u2" style="--rc:'+rc(s)+'"><div class="u2top"><div class="u2bar"><button type="button" data-act="close">قفل</button><button type="button" data-act="staff-edit" data-id="'+e(id)+'">تعديل</button></div>'+
    '<div class="u2bw"><div class="u2bd'+(U.fp?' on':'')+'" id="u2bd"><div class="u2fc a"'+(U.fp?' inert':'')+'><div class="u2ph">'+av(s)+'</div><div class="tx"><h2>'+e(s.name)+'</h2><p>'+sub+'</p>'+(pl?'<span class="pill '+pl[0]+'">'+pl[1]+'</span>':'')+'</div><button type="button" class="u2fl" data-u2="flip">اقلب الكارت وشوف المرتب</button></div>'+
    '<div class="u2fc b"'+(U.fp?'':' inert')+'><h2>مرتب '+mn+'</h2>'+back+'<button type="button" class="u2fl" data-u2="flip">رجّع الكارت</button></div></div></div>'+
    '<div class="u2act"><button class="btn pri" data-xa="fin-open" data-id="'+e(id)+'">سلفة أو خصم أو مكافأة</button><button class="btn" data-pfa="rec" data-id="'+e(id)+'">سجل الحضور</button><button class="btn" data-xa="fin-open" data-id="'+e(id)+'" data-type="leave">تسجيل إجازة</button></div></div>'+
    '<div class="u2dn">'+cal+'</div></div>','u2p');
}

document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-u2]');if(!b)return;
  if(b.dataset.u2==='next'){U.i++;sync();const n=document.querySelector('#u2h .nx');if(n)n.focus({preventScroll:true})}
  else if(b.dataset.u2==='flip'){U.fp=!U.fp;const d=document.getElementById('u2bd');d.classList.toggle('on',U.fp);d.querySelector('.a').inert=U.fp;d.querySelector('.b').inert=!U.fp;d.querySelector(U.fp?'.b .u2fl':'.a .u2fl').focus({preventScroll:true})}
  else if(b.dataset.u2==='day'){document.querySelectorAll('.u2cm button').forEach(x=>x.setAttribute('aria-pressed',x===b));document.getElementById('u2dl').innerHTML=dayLine(b.dataset.id,b.dataset.k)}
});
/* سحب كارت الرئيسية بالجنب (زرار "1 من 5" بيعمل نفس الحاجة) */
let g=null;
document.addEventListener('pointerdown',e=>{const c=e.target.closest&&e.target.closest('.u2pile>.c');if(!c||e.target.closest('button,a')||!document.querySelector('#u2h .nx'))return;g={c,x:e.clientX,y:e.clientY,d:0}});
document.addEventListener('pointermove',e=>{if(!g)return;const d=e.clientX-g.x;if(!g.on){if(Math.abs(d)<8)return;if(Math.abs(e.clientY-g.y)>Math.abs(d)){g=null;return}g.on=1;g.c.classList.add('dr')}g.d=d;g.c.style.transform='translateX('+d+'px) rotate('+d/30+'deg)'});
const end=ok=>{if(!g)return;const {c,d,on:o}=g;g=null;if(!o)return;c.classList.remove('dr');c.style.transform='';if(ok&&Math.abs(d)>70){U.i+=(d>0)!==LTR()?1:-1;sync()}};
document.addEventListener('pointerup',()=>end(true));document.addEventListener('pointercancel',()=>end(false));

window.TidyU2={sync,card,open,search};
})();
