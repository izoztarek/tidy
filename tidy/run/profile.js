/* Tidy - بروفايل الموظف (للمدير): بطاقات مضغوطة في قسم الموظفين، والضغط على البطاقة يفتح البروفايل الكامل.
   من غير بيانات جديدة: كله من الموظفين والحضور وكشف المرتبات اللي موجودين. القراءة فقط. */
(function(){
'use strict';
const T=()=>window.__T,PAY=()=>window.ThrillsPay,DASH=()=>window.ThrillsDash;
const nf=(x,d)=>Number(x).toLocaleString(window.TLOC,{maximumFractionDigits:d==null?0:d});
const BAND={in:'#8FD6B5',done:'#7FB8D8',absent:'#F28C82',off:'#B9B4F5',none:'#FFC93C'};
const PILL={in:['ok','جوه دلوقتي'],done:['','خلّص النهارده'],absent:['bad','غايب النهارده'],off:['','إجازة النهارده']};
let primed=false;

/* أرقام الشهر لكل موظف (من نفس حساب المرتبات) */
function rowOf(id){
  const d=DASH();if(!d||!d.staffMonth)return null;const m=d.staffMonth();return m?m.get(id)||null:null;
}
function calc(r){
  if(!r)return null;
  const days=r.days||[],pres=days.filter(x=>x.status==='present');
  const lt=pres.filter(x=>x.lateDays||x.lateWarn);
  const present=pres.length,absent=(r.cnt&&r.cnt.absent)||0,late=lt.length,lateMin=lt.reduce((a,x)=>a+(x.late||0),0);
  const rate=present+absent>0?Math.round(present/(present+absent)*100):null;
  const ded=(r.late||0)+(r.early||0)+(r.absent||0)+(r.forgot||0)+(r.short||0)+(r.pen||0)+Math.min(0,r.cover||0);
  const add=(r.ot||0)+(r.bonus||0)+Math.max(0,r.cover||0);
  return {present,absent,late,lateMin,rate,days,ded,add,adv:r.adv||0,base:r.base||0,net:r.net||0,salary:r.salary||0};
}
const rateCls=p=>p==null?'':p>=90?'ok':p>=70?'warn':'bad';
function ring(p,size,sw){
  const c=2*Math.PI*(size/2-sw),col=p==null?'#EBD9BF':p>=90?'#8FD6B5':p>=70?'#FFC93C':'#F28C82';
  return '<svg class="pf-svg" viewBox="0 0 '+size+' '+size+'" aria-hidden="true"><circle cx="'+size/2+'" cy="'+size/2+'" r="'+(size/2-sw)+'" fill="none" stroke="#F3E8D2" stroke-width="'+sw+'"/>'+
    (p==null?'':'<circle cx="'+size/2+'" cy="'+size/2+'" r="'+(size/2-sw)+'" fill="none" stroke="'+col+'" stroke-width="'+sw+'" stroke-linecap="round" stroke-dasharray="'+(c*p/100).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 '+size/2+' '+size/2+')"/>')+'</svg>';
}
const av=s=>window.TidyAv.h(s).replace('<img ','<img loading="lazy" ');

/* البطاقة المضغوطة */
function card(s,st){
  if(window.TidyU2)return window.TidyU2.card(s,st);
  const t=T(),esc=t.esc,sh=t.shiftOf(s.shift),c=calc(rowOf(s.id)),off=s.active===false;
  const pl=off?['','موقوف']:(PILL[st]||null),band=off?'#E6D2B2':(BAND[st]||BAND.none);
  const cell=(v,l,k)=>'<div class="'+(k||'')+'"><b class="num">'+(c?v:'–')+'</b><small>'+l+'</small></div>';
  return '<article class="pfc'+(off?' off':'')+'" role="button" tabindex="0" data-pf="'+esc(s.id)+'" style="--pfb:'+band+'" aria-label="بروفايل '+esc(s.name)+'">'+
    '<div class="pfc-main"><div class="pf-ring" style="--rs:76px">'+ring(c?c.rate:null,100,7)+av(s)+'</div>'+
    '<div class="pfc-txt"><b>'+esc(s.name)+'</b><small>'+esc([window.TidyAv.roleLabel(s.role),sh?sh.name:''].filter(Boolean).join(' · ')||'من غير وظيفة')+'</small>'+
    (!off&&!window.TidyAv.roleLabel(s.role)?'<span class="pill warn">حدد الوظيفة</span>':'')+(pl?'<span class="pill '+pl[0]+'">'+pl[1]+'</span>':'')+'</div></div>'+
    '<div class="pfc-st">'+cell(c&&c.present,'حضور')+cell(c&&c.late,'تأخير','w')+cell(c&&c.absent,'غياب','b')+'</div></article>';
}

/* البروفايل الكامل */
function open(id){
  if(window.TidyU2)return window.TidyU2.open(id);
  const t=T(),S=t.S,s=S.staff.find(x=>x.id===id);if(!s)return;
  const {esc,fmtT,fmtDateY,fmtDur,dkey}=t,P=PAY(),D=DASH();
  const month=S.today.slice(0,7),r=rowOf(id),c=calc(r),sh=t.shiftOf(s.shift);
  let st='';try{const x=t.dayRows(S.today,'all').rows.find(q=>q.st.id===id);st=x?x.status:''}catch(e){}
  const off=s.active===false,pl=off?['','موقوف']:(PILL[st]||null),band=off?'#E6D2B2':(BAND[st]||BAND.none);
  const best=S.pub&&S.pub._best&&S.pub._best.staffId===id;
  /* آخر 7 أيام */
  let wk='';
  if(c){
    const from=t.addDays(S.today,-6),map={};c.days.forEach(x=>{map[x.k]=x});
    for(let i=0;i<7;i++){const k=t.addDays(S.today,-6+i),x=map[k];let cl='n',tt='';
      if(x){if(x.status==='present'){cl=(x.lateDays||x.lateWarn)?'w':'p';tt='حضور'}else if(x.status==='absent'){cl='b';tt='غياب'}else if(x.status==='today'){cl='t';tt='النهارده'}else if(x.status==='off'||x.status==='leave'||x.status==='waived'){cl='o';tt='إجازة'}}
      wk+='<i class="'+cl+'" title="'+esc(fmtDateY(k)+(tt?' · '+tt:''))+'"></i>'}
  }
  const today=S.att.find(q=>q.staffId===id&&q.date===S.today&&!q.outAt);
  const since=s.createdAt?'معانا من '+esc(fmtDateY(dkey(s.createdAt)))+' · '+nf(Math.max(1,Math.floor((Date.now()-s.createdAt)/864e5)))+' يوم.':'';
  const now=today?' جوه المحل دلوقتي من '+esc(fmtT(today.inAt))+'.':'';
  const money=!t.seePay()?'':!c?'<div class="pf-box"><small class="muted">بيحمّل أرقام المرتب...</small></div>':
    (c.salary>0?'<div class="pf-box"><div class="pf-l"><span>المرتب الأساسي</span><b class="num">'+nf(c.base/100)+' ج</b></div>'+
      '<div class="pf-l"><span>سلف</span><b class="num">'+(c.adv?'−'+nf(Math.abs(c.adv)/100):'0')+' ج</b></div>'+
      '<div class="pf-l"><span>خصومات (تأخير وغياب وغيره)</span><b class="num">'+(c.ded?'−'+nf(Math.abs(c.ded)/100):'0')+' ج</b></div>'+
      '<div class="pf-l"><span>إضافي ومكافآت</span><b class="num">'+(c.add?'+'+nf(c.add/100):'0')+' ج</b></div>'+
      '<div class="pf-l net"><span>'+(P&&P.isLocked(month)?'الصافي':'الصافي المتوقع آخر الشهر')+'</span><b class="num">'+nf(c.net/100)+' ج</b></div>'+
      (P&&P.isLocked(month)?'':'<small class="muted">محسوب على إن الأيام الجاية حضور كامل.</small><small class="muted">الأرقام مبدئية لحد ما الشهر يتقفل.</small>')+'</div>':
      '<div class="pf-box"><small class="muted">المرتب لسه متحددش للموظف ده. حدده من المالية.</small></div>');
  t.openModal('<div class="pf" style="--pfb:'+band+'"><div class="pf-cover"><i class="a"></i><i class="b"></i><i class="c"></i>'+
    (best?'<span class="pf-best"><span aria-hidden="true">★</span> موظف مثالي</span>':'')+
    '<button class="btn sm pf-edit" data-act="staff-edit" data-id="'+esc(id)+'">تعديل</button></div>'+
    '<div class="pf-id"><div class="pf-ring" style="--rs:124px">'+ring(c?c.rate:null,140,8)+av(s)+'</div>'+
    '<div class="pf-wk">'+(c?'<div class="pf-wkh"><span>التزام الحضور · آخر 7 أيام</span>'+(c.rate!=null?'<b class="num '+rateCls(c.rate)+'">'+c.rate+'٪</b>':'')+'</div><div class="pf-bars">'+wk+'</div>':'')+'</div></div>'+
    '<div class="pf-body"><h2>'+esc(s.name)+'</h2><div class="pf-pills">'+
    (window.TidyAv.roleLabel(s.role)?'<span class="pill pf-role">'+esc(window.TidyAv.roleLabel(s.role))+'</span>':'<span class="pill warn">حدد الوظيفة</span>')+
    ((S.cfg.branches||[]).length>1&&t.brName(s.branch)?'<span class="pill">'+esc(t.brName(s.branch))+'</span>':'')+(sh?'<span class="pill warn">'+esc(sh.name+' · '+t.fmtHM(sh.start))+'</span>':'')+
    (s.dayOff>=0?'<span class="pill">إجازته '+esc(t.DAYS[s.dayOff])+'</span>':'')+(pl?'<span class="pill '+pl[0]+'">'+pl[1]+'</span>':'')+'</div>'+
    '<p class="pf-since">'+(since+now||'&nbsp;')+'</p>'+
    '<div class="pf-stats"><div><b class="num">'+(c?c.present:'–')+'</b><small>يوم حضور</small></div><div class="w"><b class="num">'+(c?c.late:'–')+'</b><small>مرات تأخير'+(c&&c.lateMin?' · '+esc(fmtDur(c.lateMin)):'')+'</small></div><div class="b"><b class="num">'+(c?c.absent:'–')+'</b><small>يوم غياب</small></div></div>'+
    '<small class="muted pf-mo">أرقام شهر '+esc(month)+'</small>'+money+'</div>'+
    '<div class="pf-act"><button class="pf-b" data-pfa="rec" data-id="'+esc(id)+'">'+ICON.clock+'سجل الحضور</button>'+(t.seePay()?'<button class="pf-b" data-xa="fin-open" data-id="'+esc(id)+'">'+ICON.coin+'بند مالي</button>':'')+'<button class="pf-b" data-xa="fin-open" data-id="'+esc(id)+'" data-type="leave">'+ICON.cal+'تسجيل إجازة</button></div>'+
    '<div class="actions pf-close"><button class="btn" data-act="close">قفل</button></div></div>','wide pfs');
}
const ICON={
  clock:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  coin:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5c0-1 1-1.6 2.5-1.6s2.5.6 2.5 1.6-1 1.5-2.5 1.9-2.5.9-2.5 1.9 1 1.7 2.5 1.7 2.5-.7 2.5-1.7"/></svg>',
  cal:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>'};

/* تجهيز البيانات لما قسم الموظفين يتفتح، وإعادة الرسم لما توصل */
function prime(){
  const d=DASH(),p=PAY();if(d)d.load();
  if(p&&!p.ready()&&!primed){primed=true;p.ensure().then(refresh).catch(()=>{})}
}
function refresh(){
  const t=T(),m=document.getElementById('modal');
  if(t&&t.S.tab==='staff'&&m&&m.hidden&&t.adminBody)t.adminBody();
}

document.addEventListener('click',e=>{
  const a=e.target.closest('[data-pfa]');
  if(a&&a.dataset.pfa==='rec'){const x=window.ThrillsX;if(x&&x.myRecord)x.myRecord(a.dataset.id);return}
  const c=e.target.closest('[data-pf]');if(c)open(c.dataset.pf);
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'&&e.key!==' ')return;const c=e.target.closest&&e.target.closest('[data-pf]');
  if(c&&e.target===c){e.preventDefault();open(c.dataset.pf)}
});
window.ThrillsProfile={card,open,prime,refresh,calc,rowOf};
})();
