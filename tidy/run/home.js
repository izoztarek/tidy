/* Tidy - الرئيسية للمدير (Dashboard). كل كارت بيجاوب على سؤال حقيقي وبيفتح تفاصيل أو مكان القرار:
   1) محتاج منك دلوقتي  2) النهارده في المحل  3) الشهر لحد دلوقتي  4) الأسبوع الجاي  5) اتجاه.
   من غير أي مجموعة بيانات جديدة: الحضور والمرتبات والمصروفات والمخزون الموجودين، والأرقام الشهرية من dash.js (قراءة واحدة وكاش).
   مفيش حاجة اتشالت من الرئيسية القديمة: كلها اتنقلت جوّه الترتيب الجديد. */
(function(){
'use strict';
const T=()=>window.__T;
const nf=x=>Number(x).toLocaleString(window.TLOC);
const H={b:'all',more:false,last:'',open:null};   // فلتر الفرع، عرض كل البنود، آخر HTML اترسم
const LKI='<svg class="lk" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const invOk=()=>!window.TIDY||window.TIDY.modOk('inv');
const brList=()=>{const S=T().S;return (S.cfg&&S.cfg.branches)||[]};
const inBr=b=>H.b==='all'||b===H.b;
const c2=c=>nf(Math.round((c||0)/100));            // قروش → جنيه
const j=v=>nf(Math.round(v||0));                    // جنيه
const E=s=>T().esc(s==null?'':String(s));
const dash=()=>window.ThrillsDash;
const staffBr=id=>{const s=(T().S.staff||[]).find(x=>x.id===id);return s?s.branch:undefined};

/* ---------- 1) محتاج منك دلوقتي ---------- */
function items(){
  const t=T(),{S,esc,fmtT,fmtDate}=t;
  const out=[],D=dash(),st=window.ThrillsStock&&window.ThrillsStock.ensure()?window.ThrillsStock.attention():null,stk=window.ThrillsStock;
  /* نسيان انصراف: أي يوم في الشهر لو الأرقام اتحمّلت، وإلا إمبارح والنهارده من الحضور الحي */
  const fl=(D&&D.forgot(H.b))||((t.forgotList?t.forgotList():[]).filter(r=>inBr(r.branch)));
  const flN=new Set(fl.map(r=>r.staffId||r.name)).size;
  if(fl.length)out.push({ic:'clock',bg:'m',lvl:'bad',title:(flN===fl.length?fl.length+' موظف حضوره متسجّل من غير انصراف':fl.length+' تسجيل حضور من غير انصراف (لـ '+flN+' موظف)'),
    who:fl.slice(0,3).map(r=>(S.staff||[]).find(x=>x.id===r.staffId)),note:fl.slice(0,4).map(r=>esc(r.name)+' ('+esc(fmtDate(r.date))+')').join('، '),
    acts:fl.slice(0,3).map(r=>'<button class="btn sm" data-act="rec-fix" data-id="'+esc(r.id)+'">اقفل '+esc(r.name.split(' ')[0])+'</button>').join('')});
  /* استئذانات مستنية قرارك */
  const pn=(t.permNeed?t.permNeed():[]).filter(r=>inBr(r.branch));
  pn.slice(0,8).forEach(r=>out.unshift({ic:'door',bg:'l',lvl:'warn',title:esc(r.name)+' استأذن '+fmtT(r.outAt)+(r.earlyLeave&&r.earlyLeave.mins?' لمدة '+esc(t.fmtDur(r.earlyLeave.mins)):' (مدة مش معروفة)'),
    note:esc(fmtDate(r.date))+' · محدش اتبلّغ'+t.permLeft(r),
    acts:'<button class="btn sm pri" data-act="perm-ok" data-id="'+esc(r.id)+'">موافق</button><button class="btn sm" data-act="perm-no" data-id="'+esc(r.id)+'">مرفوض</button>'}));
  /* غياب النهارده */
  const dr=t.dayRows(S.today,H.b);
  const ab=dr.rows.filter(x=>x.status==='absent');
  if(ab.length)out.push({ic:'user',bg:'p',lvl:'warn',title:ab.length+' غايب النهارده',who:ab.slice(0,3).map(x=>x.st),note:ab.slice(0,5).map(x=>esc(x.st.name)).join('، '),
    acts:'<button class="btn sm" data-act="tab" data-t="today">افتح اليوم</button>'});
  /* المخزون والصلاحية (Pro وفوق) بقيمتها بالجنيه */
  if(st&&invOk()){
    const V=stk.homeVals?stk.homeVals():null,val=v=>V&&v>0?' · قيمتها حوالي '+j(v)+' ج':'';
    if(st.expired)out.push({ic:'warn',bg:'y',lvl:'bad',title:st.expired+' دفعة خامات انتهت صلاحيتها',note:'لازم تتشال وتتسجّل هدر'+val(V&&V.expVal),acts:'<button class="btn sm" data-act="tab" data-t="expiry">افتح الصلاحية</button>'});
    if(st.soon)out.push({ic:'warn',bg:'y',lvl:'warn',title:st.soon+' دفعة قربت تنتهي',note:(esc(stk.exList().filter(x=>x.d>=0).slice(0,4).map(x=>x.b.name).join('، '))||'استخدمها الأول')+val(V&&V.soonVal),acts:'<button class="btn sm" data-act="tab" data-t="expiry">افتح الصلاحية</button>'});
    if(st.low)out.push({ic:'box',bg:'y',lvl:'warn',title:st.low+' خامة تحت الحد الأدنى',note:'محتاجة طلبية',acts:'<button class="btn sm" data-act="tab" data-t="stock">افتح المخزون</button>'});
  }
  /* محل لسه ما اتجهّزش */
  if(window.ThrillsSetup&&window.ThrillsSetup.needed())out.unshift({ic:'gear',bg:'s',lvl:'warn',title:'جهّز المحل في دقايق',note:'اسم المحل والفروع والشيفتات والموظفين',acts:'<button class="btn sm pri" data-wz="open">ابدأ الإعداد</button>'});
  /* T-06: مدير من قبل الصلاحيات الجديدة، والمالك لسه ما قررش يشوف المرتبات ولا لأ */
  if(window.TIDY&&window.TIDY.isOwner&&window.TIDY.ask)out.unshift({ic:'lock',bg:'l',lvl:'warn',title:'المدير بتاعك بيشوف المرتبات',note:'تسيبها مفتوحة له ولا تقفلها؟',acts:'<a class="btn sm pri" href="../app/?tab=team">افتح المديرين</a>'});
  /* طلبات إجازة مستنية */
  const X=window.ThrillsX;if(X&&X.leaveSub)X.leaveSub();
  const pl=X&&X.pendingLeaves?X.pendingLeaves():0;
  if(pl)out.unshift({ic:'cal',bg:'l',lvl:'warn',title:pl+' طلب إجازة مستني ردك',note:'موافقة أو رفض',acts:'<button class="btn sm" data-act="tab" data-t="ledger">افتح الطلبات</button>'});
  /* طلبات جديدة من موقع Tidy */
  const LD=window.ThrillsLeads;if(LD){LD.sub();const nl=LD.fresh();if(nl)out.unshift({ic:'mail',bg:'s',lvl:'warn',title:nl+' طلب جديد من موقع Tidy',note:'تواصل مع صاحب الطلب على واتساب',acts:'<button class="btn sm pri" data-ld="open">افتح الطلبات</button>'})}
  return {list:out,dr,hasStock:!!st};
}

/* قايمة الشكل الجديد (U-04): كل المستني في قايمة واحدة، الأخطر الأول. k: 0 تجهيز، 1 مشكلة، 2 محتاج ردك، 3 خد بالك.
   ready=false لحد ما الطلبات والمخزون والمرتبات يوصلوا، عشان "كله تمام" ماتظهرش بدري */
function todo(){
  const t=T(),{S,esc,fmtT,fmtDate}=t,D=dash(),M=D?D.metrics(H.b):null,stk=window.ThrillsStock,inv=!!stk&&invOk(),stOk=!inv||stk.ensure(),st=inv&&stOk?stk.attention():null,X=window.ThrillsX,U2=window.TidyU2,out=[];
  const tab=(tn,l)=>'<button class="btn" data-act="tab" data-t="'+tn+'">'+l+'</button>',who=id=>(S.staff||[]).find(x=>x.id===id),nm=n=>esc(U2.first(n||'موظف'));
  const add=(k,key,o)=>out.push(Object.assign({k,key},o));
  if(window.ThrillsSetup&&window.ThrillsSetup.needed())add(0,'setup',{ic:'gear',title:'جهّز المحل في دقايق',note:'اسم المحل والفروع والشيفتات والموظفين',acts:'<button class="btn" data-wz="open">ابدأ الإعداد</button>'});
  const V=st&&stk.homeVals?stk.homeVals():null,val=v=>v>0?U2.L(' · قيمتها حوالي '+j(v)+' ج',' · worth about '+j(v)+' EGP'):'';
  if(st&&st.expired)add(1,'exp',{ic:'warn',title:st.expired+' دفعة خامات انتهت صلاحيتها',note:'لازم تتشال وتتسجّل هدر'+val(V&&V.expVal),acts:tab('expiry',U2.L('راجعها','Review'))});
  const fl=(D&&D.forgot(H.b))||((t.forgotList?t.forgotList():[]).filter(r=>inBr(r.branch))),flN=new Set(fl.map(r=>r.staffId||r.name)).size;
  if(fl.length)add(1,'forgot',{ic:'clock',title:flN===fl.length?fl.length+' موظف حضوره متسجّل من غير انصراف':fl.length+' تسجيل حضور من غير انصراف (لـ '+flN+' موظف)',note:fl.slice(0,4).map(r=>esc(r.name)+' ('+esc(fmtDate(r.date))+')').join('، '),wide:1,
    acts:fl.slice(0,3).map(r=>'<button class="btn" data-act="rec-fix" data-id="'+esc(r.id)+'">اقفل '+esc(r.name.split(' ')[0])+'</button>').join('')});
  if(X&&X.leaveSub)X.leaveSub();
  const yn=(k,id,l)=>'<button class="btn pri" data-'+k[0]+'="'+k[1]+'" data-id="'+esc(id)+'" aria-label="'+U2.L('موافق، ','Approve, ')+l+'">'+U2.L('موافق','Approve')+'</button><button class="btn" data-'+k[0]+'="'+k[2]+'" data-id="'+esc(id)+'" aria-label="'+U2.L('لأ، ','Decline, ')+l+'">'+U2.L('لأ','Decline')+'</button>';
  ((X&&X.leaves&&X.leaves())||[]).filter(r=>r.status==='pending').sort((a,b)=>a.date<b.date?-1:1).forEach(r=>{const l=U2.L('إجازة '+nm(r.staffName)+'، ',nm(r.staffName)+"'s leave, ")+esc(fmtDate(r.date)),fx=U2.lvFx(r);
    add(2,r.id,{who:who(r.staffId),ic:'cal',title:l,note:esc(r.kind||'')+(fx?(r.kind?'. ':'')+fx:''),wide:1,acts:yn(['xa','lv-ok','lv-no'],r.id,l)})});
  (t.permNeed?t.permNeed():[]).filter(r=>inBr(r.branch)).forEach(r=>{const l=esc(r.name)+' استأذن '+fmtT(r.outAt);
    add(2,r.id,{who:who(r.staffId),ic:'door',title:l+(r.earlyLeave&&r.earlyLeave.mins?' لمدة '+esc(t.fmtDur(r.earlyLeave.mins)):' (مدة مش معروفة)'),note:esc(fmtDate(r.date))+' · محدش اتبلّغ'+t.permLeft(r),wide:1,acts:yn(['act','perm-ok','perm-no'],r.id,l)})});
  const LD=window.ThrillsLeads;if(LD){LD.sub();const nl=LD.fresh();if(nl)add(2,'leads',{ic:'mail',title:nl+' طلب جديد من موقع Tidy',note:'تواصل مع صاحب الطلب على واتساب',acts:'<button class="btn" data-ld="open">افتح الطلبات</button>'})}
  if(window.TIDY&&window.TIDY.isOwner&&window.TIDY.ask)add(2,'team',{ic:'lock',title:'المدير بتاعك بيشوف المرتبات',note:'تسيبها مفتوحة له ولا تقفلها؟',acts:'<a class="btn" href="../app/?tab=team">افتح المديرين</a>'});
  ((M&&M.pend)||[]).forEach(p=>add(2,'pend-'+p.m,{ic:'cal',title:U2.L(U2.cnt(p.n,'يوم واحد مستني قرارك في المرتبات','يومين مستنيين قرارك في المرتبات','أيام مستنية قرارك في المرتبات','يوم مستنيين قرارك في المرتبات'),p.n===1?'1 day is waiting for your payroll decision':p.n+' days are waiting for your payroll decision'),
    note:E(monthName(p.m))+' · '+p.names.slice(0,4).map(nm).join('، '),acts:'<button class="btn" data-act="tab" data-t="payroll" data-pm="'+E(p.m)+'">'+U2.L('راجعها','Review')+'</button>'}));
  const ab=t.dayRows(S.today,H.b).rows.filter(x=>x.status==='absent');
  if(ab.length)add(3,'absent',{who:ab.length===1?ab[0].st:null,ic:'user',title:ab.length+' غايب النهارده',note:ab.slice(0,5).map(x=>esc(x.st.name)).join('، '),acts:tab('today',U2.L('شوفها','View'))});
  if(st&&st.soon)add(3,'soon',{ic:'warn',title:st.soon+' دفعة قربت تنتهي',note:(esc(stk.exList().filter(x=>x.d>=0).slice(0,4).map(x=>x.b.name).join('، '))||'استخدمها الأول')+val(V&&V.soonVal),acts:tab('expiry',U2.L('شوفها','View'))});
  if(st&&st.low)add(3,'low',{ic:'box',title:st.low+' خامة تحت الحد الأدنى',note:'محتاجة طلبية',acts:'<button class="btn" data-sk="po-from-stock">'+U2.L('اطلبها','Order')+'</button>'});
  const ds=D&&D.state?D.state():{};
  return {rows:out.map((x,i)=>[x,i]).sort((a,b)=>a[0].k-b[0].k||a[1]-b[1]).map(x=>x[0]),ready:!!(M&&(M.hid||(M.ok.pay&&M.pendOk))&&stOk&&ds.loaded&&!ds.err&&(!X||!X.leavesOk||X.leavesOk()))};
}

/* ---------- كروت (تصميم Tidy: حدود حبر + ظل صلب، ألوان الأقسام) ---------- */
const IC={
  cal:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  warn:'<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
  box:'<path d="M12 3l8 4v10l-8 4-8-4V7z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
  user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/>',
  door:'<path d="M5 20V4h9v16M3 20h18"/><circle cx="11" cy="12" r=".8"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  lock:'<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
};
const svg=(n,sz)=>'<svg aria-hidden="true" width="'+(sz||20)+'" height="'+(sz||20)+'" viewBox="0 0 24 24" fill="none" stroke="#1B1416" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+IC[n]+'</svg>';
const arrow=(cur,prev,upGood,sfx)=>{
  if(cur==null||prev==null||(cur===0&&prev===0))return '';
  const d=cur-prev;if(Math.abs(d)<1)return '<span class="dh-pill">زي الأول</span>';
  const up=d>0,good=up===upGood;
  return '<span class="dh-pill '+(good?'ok':'bad')+'">'+(up?'↑':'↓')+' '+nf(Math.abs(Math.round(d)))+(sfx||'')+(good?' أحسن':' أوحش')+'</span>';
};
/* كارت رقم: بيفتح تفاصيله. cls = لون القسم (m نعناع، y أصفر، p وردي، l لافندر، c مرجاني، s رمل، w أبيض) */
const kc=o=>'<button type="button" class="dh-c dh-k '+(o.cls||'w')+(o.big?' big':'')+'" '+(o.attr||'data-hm="d" data-k="'+o.k+'"')+'>'+
  '<span class="lb">'+o.l+'</span><b class="n">'+o.v+'</b>'+(o.sub?'<span class="sb">'+o.sub+'</span>':'')+(o.ar||'')+'</button>';
const loadKc=l=>'<div class="dh-c dh-k w dh-load" aria-busy="true"><span class="lb">'+l+'</span><b class="n">—</b><span class="sb">بيحمّل…</span></div>';
const lockCard=(l,why)=>'<div class="dh-c dh-lockc"><div class="dh-lkh">'+svg('lock',22)+'<b>'+l+'</b><span class="dh-pro">متاحة في Pro</span></div><div class="sb">'+why+'</div><a class="btn sm pri" href="../app/?tab=bill&amp;plan=Pro">رقّي لـ Pro</a></div>';
const monthName=m=>{const p=m.split('-').map(Number);return new Date(p[0],p[1]-1,1).toLocaleDateString(window.TLOC,{month:'long',year:'numeric'})};

function needSec(list){
  const t=T(),LIM=window.innerWidth<900?3:4,shown=H.more?list:list.slice(0,LIM);
  const row=x=>'<div class="dh-r"><span class="dh-ic '+x.bg+'">'+svg(x.ic)+'</span><div class="dh-tx"><b>'+x.title+'</b><span class="lb">'+x.note+'</span></div><div class="dh-ac">'+x.acts+'</div></div>';
  return '<section class="dh-s"><div class="dh-hd"><h3 class="dh-h">محتاج منك دلوقتي</h3>'+(list.length?'<span class="dh-cnt">'+list.length+'</span>':'')+'</div>'+
    (list.length?'<div class="dh-c dh-list">'+shown.map(row).join('')+'</div>'+(list.length>LIM?'<button class="btn sm dh-more" data-hm="more">'+(H.more?'أقل':'كمان '+(list.length-LIM)+' بند')+'</button>':''):
      '<div class="best"><span class="star">✓</span><div><b>كله تمام</b><span>مفيش حاجة محتاجة تتدخل فيها دلوقتي.</span></div></div>')+
    (invOk()?'':lockCard('الخامات المنتهية وتحت الحد','اعرف الخامة اللي هتبوظ قبل ما تبوظ، وشوف قيمتها بالجنيه.'))+'</section>';
}
function todaySec(dr,M){
  const t=T(),{S}=t,c=dr.c,rows=dr.rows.filter(x=>!x.st.orphan);
  const exp=rows.filter(x=>x.status!=='off'&&x.status!=='future').length,pr=c.in+c.done,pc=exp?Math.round(pr/exp*100):0;
  const lates=rows.filter(x=>x.rs[0]&&x.rs[0].lateMin>0),lateMin=lates.reduce((a,x)=>a+x.rs[0].lateMin,0);
  const perm=rows.filter(x=>x.rs.some(r=>r.earlyLeave&&r.earlyLeave.perm));
  /* نفس عدّادات v90 بنفس data-act="tl" (الضغط بيفتح قايمة الأسماء) */
  const tl=(cls,key,n,l,sub)=>'<button type="button" class="dh-c dh-k '+cls+'" data-act="tl" data-k="'+key+'" data-d="'+E(S.today)+'" data-b="'+E(H.b)+'"><span class="lb">'+l+'</span><b class="n">'+n+'</b>'+(sub?'<span class="sb">'+sub+'</span>':'')+'</button>';
  const permNames=perm.slice(0,2).map(x=>x.st.name.split(' ')[0]).join('، ');
  return '<section class="dh-s"><h3 class="dh-h">النهارده في المحل</h3>'+(window.TidyU2?window.TidyU2.two(dr,M):'')+
    '<div class="kpis"><div class="kpi-main"><div class="ring" style="--p:'+pc+'"><b class="num">'+pc+'%</b></div><div><b>الحضور النهارده</b><small class="muted">'+pr+' من '+exp+' موظف متوقع</small></div></div></div>'+
    '<div class="dh-g">'+tl('m','in',c.in,'جوه دلوقتي','من '+exp+' متوقع')+tl('y','late',c.late,'متأخرين',lateMin?E(t.fmtDur(lateMin))+' إجمالي':'')+tl('p','absent',c.absent,'غايبين','من غير إذن')+
      tl('w','done',c.done,'خلصوا','')+kc({cls:'l',k:'perm',l:'مستأذنين',v:nf(perm.length),sub:E(permNames)})+'</div>'+
    (lates.length?'<div class="dh-c dh-lt"><b>المتأخرين النهارده</b>'+lates.slice(0,4).map(x=>'<div><span>'+E(x.st.name)+'</span><b>'+E(t.fmtDur(x.rs[0].lateMin))+'</b></div>').join('')+'</div>':'')+
    (M&&M.exp?'<button type="button" class="dh-c dh-ex" data-hm="d" data-k="extoday"><span><span class="lb">مصروفات النهارده</span><b class="n">'+j(M.exp.today)+' ج</b></span><span class="lb">'+M.exp.todayRows.length+' بند'+(M.exp.todayRows.length?'<br>'+E([...new Set(M.exp.todayRows.map(x=>x.cat||'أخرى'))].slice(0,3).join('، ')):'')+'</span></button>':
      '<div class="dh-c dh-ex dh-load" aria-busy="true"><span><span class="lb">مصروفات النهارده</span><b class="n">—</b></span><span class="lb">بيحمّل…</span></div>')+'</section>';
}
function monthSec(M,D){
  const st=D&&D.state?D.state():{loaded:false},P=M&&M.pay,X=M&&M.exp,PN=M&&M.pnl,cards=[];
  let hero;const hid=M&&M.hid;   // مفتاح المرتبات مقفول: مصروفات وهالك بس
  if(hid)hero='';
  else if(P){const cl=P.rows.reduce((a,r)=>a+(r.cnt?r.cnt.late:0),0),ca=P.rows.reduce((a,r)=>a+(r.cnt?r.cnt.absent:0),0),tot=P.late+P.absent;
    hero='<button type="button" class="dh-c dh-k c hero" data-hm="d" data-k="lateabs"><span class="lb">خصومات الغياب والتأخير</span><b class="n">'+c2(tot)+' ج</b><span class="sb">'+(tot>0?cl+' تأخير و'+ca+' غياب · محسوبة من قواعد مرتباتك':'مفيش تأخير ولا غياب بتكلفة الشهر ده')+'</span></button>'}
  else hero=loadKc('خصومات الغياب والتأخير');
  if(!hid)cards.push(P?kc({cls:'l',k:'pay',l:P.locked?'الصافي':'الصافي المتوقع آخر الشهر',v:c2(P.net)+' ج',sub:P.locked?'الشهر مقفول':'محسوب على إن الأيام الجاية حضور كامل.'}):loadKc('الصافي المتوقع آخر الشهر'));
  if(!hid)cards.push(P?kc({k:'adv',l:'السلف',v:c2(P.adv)+' ج'}):loadKc('السلف'));
  if(!hid)cards.push(P?kc({k:'ded',l:'خصومات / إضافي',v:'<span dir="ltr">−'+c2(P.ded)+'</span> / <span dir="ltr">+'+c2(P.add)+'</span>',sub:'جنيه · الخصومات من غير السلف'}):loadKc('خصومات / إضافي'));
  cards.push(X?kc({k:'exp',l:'مصروفات الشهر',v:j(X.month)+' ج',sub:X.n+' بند',ar:arrow(Math.round(X.month),Math.round(X.prev),false,' ج')}):loadKc('مصروفات الشهر'));
  if(!invOk())cards.push(lockCard('الهالك والمنتهي','شوف الهالك بالجنيه ومقارنته بالشهر اللي فات.'));
  else{const W=M&&M.waste,V=window.ThrillsStock&&window.ThrillsStock.homeVals?window.ThrillsStock.homeVals():null;
    cards.push(W?kc({cls:'yy',k:'waste',l:'الهالك والمنتهي',v:j(W.cur.v)+' ج',sub:V&&V.expVal>0?'منتهي على الرف: '+j(V.expVal)+' ج':'',ar:arrow(Math.round(W.cur.v),Math.round(W.prev.v),false,' ج')}):loadKc('الهالك والمنتهي'))}
  /* صافي الربح: بيظهر بس لو مبيعات الشهر متسجّلة، وغير كده زرار يودّي لمكان تسجيلها */
  if(hid);else if(PN&&PN.profit!=null)cards.push(kc({cls:PN.profit<0?'p':'m',k:'profit',l:'الفاضل بعد المصروفات',v:j(PN.profit)+' ج',sub:'المشتريات محسوبة كلها، حتى اللي لسه في المخزن'+(P&&!P.locked?' (تقديري)':'')+(H.b!=='all'?' · للمحل كله':'')}));
  else if(PN&&PN.sales==null)cards.push('<div class="dh-c dh-cta"><b>الفاضل بعد المصروفات</b><span class="lb">'+(PN.miss?E(window.ThrillsAcct.missTxt(PN.miss)):'دخّل مبيعات الشهر عشان تعرف فاضلك كام.')+'</span><button type="button" class="btn sm pri" data-act="tab" data-t="pnl" data-pm="'+E(M.month)+'">دخّل المبيعات</button></div>');
  else cards.push(loadKc('الفاضل بعد المصروفات'));
  return '<section class="dh-s"><h3 class="dh-h">الشهر لحد دلوقتي</h3>'+hero+'<div class="dh-g dh-gm">'+cards.join('')+'</div>'+
    (st.err&&!(M&&M.pay)?'<div class="fnote">مقدرتش أحمّل أرقام الشهر. <button class="btn sm" data-hm="retry">جرّب تاني</button></div>':'')+
    (M&&P&&P.noSalary?'<div class="dh-note">'+P.noSalary+' موظف من غير مرتب مسجّل: مش داخلين في الأرقام دي. حدد مرتبهم من إعدادات المرتبات.</div>':'')+
    (H.b!=='all'?'<div class="dh-note">الفلتر على فرع واحد: المرتبات والمصروفات والحضور للفرع ده بس. الفاضل والمخزون للمحل كله.</div>':'')+'</section>';
}
function weekSec(M){
  const t=T(),W=M&&M.week;
  if(!W)return '<section class="dh-s"><h3 class="dh-h">الأسبوع الجاي</h3><div class="dh-c dh-list">'+'<div class="dh-r"><span class="lb">بيحمّل…</span></div></div></section>';
  const r=(k,l,v,cls)=>'<button type="button" class="dh-r dh-rb" data-hm="d" data-k="'+k+'"><span>'+l+'</span><b class="dh-v '+(cls||'')+'">'+v+'</b></button>';
  const day=d=>E(new Date(t.fromKey(d)).toLocaleDateString(window.TLOC,{weekday:'long'}));
  const rows=[];
  W.lv.slice(0,3).forEach(x=>rows.push(r('lv',E((x.staffName||'موظف'))+' إجازة',day(x.date))));
  if(W.lv.length>3)rows.push(r('lv','وإجازات تانية',nf(W.lv.length-3)+'+'));
  if(!W.ok)rows.push('<div class="dh-r"><span class="lb">بيحمّل الإجازات…</span></div>');
  if(W.sw.length)rows.push(r('sw','تبديلات شيفت',nf(W.sw.length)));
  if(W.off.length)rows.push(r('off','إجازات أسبوعية',nf(W.off.length)+' يوم'));
  if(W.pay){const p=W.pay,late=p.overdue||p.left<0;rows.push(r('payd','ميعاد مرتبات '+E(monthName(p.forMonth)),late?'متأخرة':(p.left===0?'النهارده':'بعد '+nf(p.left)+' يوم'),late||p.left<=3&&!p.locked?'warn':''))}
  if(!rows.length)rows.push('<div class="dh-r"><span class="lb">مفيش حاجة مجدولة الأسبوع الجاي.</span></div>');
  return '<section class="dh-s"><h3 class="dh-h">الأسبوع الجاي</h3><div class="dh-c dh-list">'+rows.join('')+'</div></section>';
}
function trendSec(M){
  const Tr=M&&M.trend,t=T();
  let body;
  if(!Tr)body='<div class="dh-c dh-k w dh-load"><span class="lb">الالتزام بالحضور · آخر 7 أيام</span><b class="n">—</b><span class="sb">بيحمّل…</span></div>';
  else if(Tr.cur==null)body='<button type="button" class="dh-c dh-k w" data-hm="d" data-k="trend"><span class="lb">الالتزام بالحضور · آخر 7 أيام</span><b class="n">—</b><span class="sb">لسه مفيش أيام كفاية للمقارنة</span></button>';
  else{
    const bars=(Tr.daily||[]).map(d=>'<span class="dh-bar '+(d.rate==null?'nil':d.rate>=85?'m':d.rate>=60?'y':'p')+'" style="height:'+(d.rate==null?10:Math.max(12,d.rate))+'%" title="'+E(d.k)+'"></span>').join('');
    const lab=(Tr.daily||[]);
    body='<button type="button" class="dh-c dh-k w dh-tr" data-hm="d" data-k="trend"><span class="dh-trh"><span><span class="lb">الالتزام بالحضور · آخر 7 أيام</span><b class="n">'+Tr.cur+'٪</b></span>'+arrow(Tr.cur,Tr.prev,true,'٪')+'</span>'+
      '<span class="dh-bars" aria-hidden="true">'+bars+'</span><span class="dh-bl"><span>'+(lab[0]?E(new Date(t.fromKey(lab[0].k)).toLocaleDateString(window.TLOC,{weekday:'long'})):'')+'</span><span>إمبارح</span></span></button>';
  }
  return '<section class="dh-s"><h3 class="dh-h">الاتجاه</h3>'+body+'</section>';
}

function tab(){
  const t=T(),{S,esc}=t,D=dash();
  if(D)D.load();
  const {list,dr}=items();
  const M=D?D.metrics(H.b):null;
  const brs=brList();if(H.b!=='all'&&!brs.some(b=>b.id===H.b))H.b='all';
  const chips=brs.length>=2?'<div class="chips" role="group" aria-label="الفرع">'+['all'].concat(brs.map(b=>b.id)).map(id=>'<button class="chip" data-hm="br" data-b="'+esc(id)+'" aria-pressed="'+(H.b===id)+'">'+(id==='all'?'كل الفروع':esc(t.brName(id)))+'</button>').join('')+'</div>':'';
  const LY=window.ThrillsLayout,tl=k=>'data-act="tl" data-k="'+k+'" data-d="'+LY.esc(S.today)+'" data-b="'+LY.esc(H.b)+'"';
  const u2=!!window.TidyU2,top=LY?(u2?'':LY.sum([{v:dr.c.in,l:'جوه المحل',tone:'ok',attrs:tl('in')},{v:dr.c.late,l:'متأخرين',tone:'warn',attrs:tl('late')},{v:dr.c.absent,l:'غايبين',tone:'bad',attrs:tl('absent')},{v:list.length,l:'محتاج منك',tone:list.length?'warn':''}]))+
    LY.bar('home','<button class="btn pri" data-act="rec-new">+ تسجيل حضور يدوي</button>',[{label:t.seePay()?'+ بند مالي (سلفة/مكافأة/خصم)':'+ إجازة أو إعفاء تأخير',attrs:'data-xa="fin-open"'},{label:'تقرير الحضور',attrs:'data-act="tab" data-t="report"'},{label:'المخزون',attrs:'data-act="tab" data-t="stock"'}]):'';
  if(u2)return '<div class="dh">'+chips+window.TidyU2.home(dr,M,D,{invOk:invOk(),lock:invOk()?'':lockCard('الهالك والمنتهي','اعرف الخامة اللي هتبوظ قبل ما تبوظ، وشوف قيمتها بالجنيه.')})+weekSec(M)+trendSec(M)+(window.TIDY?'<details class="sgrp u2pair" data-g="pair"'+(S.setOpen&&S.setOpen.pair?' open':'')+'><summary><span class="sg-t">ربط تابلت الحضور</span></summary><div class="sg-b">'+window.TIDY.linkCard(S.staff||[])+'</div></details>':'')+'</div>';
  return '<div class="dh">'+chips+top+(u2?(invOk()?'':lockCard('الخامات المنتهية وتحت الحد','اعرف الخامة اللي هتبوظ قبل ما تبوظ، وشوف قيمتها بالجنيه.')):needSec(list))+todaySec(dr,M)+monthSec(M,D)+weekSec(M)+trendSec(M)+
    '<div class="dh-h2">'+(window.TIDY?window.TIDY.linkCard(S.staff||[]):'')+'</div>'+
    (LY?'':'<section class="sec"><h3>بسرعة</h3><div class="actions">'+
    '<button class="btn pri" data-act="rec-new">+ تسجيل حضور يدوي</button><button class="btn" data-xa="fin-open">+ بند مالي (سلفة/مكافأة/خصم)</button>'+
    '<button class="btn" data-act="tab" data-t="report">تقرير الحضور</button><button class="btn" data-act="tab" data-t="stock">المخزون</button></div></section>')+'</div>';
}

function refresh(){
  const t=T();if(!t)return;const {S,$}=t;
  if(S.view!=='admin'||S.tab!=='home'||!$('#abody')||document.querySelector('#modal .sheet'))return;if(window.TidyU2)window.TidyU2.sync();
  const h=tab();if(h===H.last&&$('#abody').firstChild)return;   // مفيش تغيير: ماتعيدش الرسم (ماينفعش نرعش الصفحة)
  H.last=h;$('#abody').innerHTML=h;
}
/* أي زرار عليه data-pm بيفتح التبويب على الشهر ده (المرتبات، المصروفات، ملخص الشهر، تقرير الهدر)، قبل ما يترسم */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-pm]');if(!b)return;const x={payroll:window.ThrillsPay,exps:window.ThrillsAcct,pnl:window.ThrillsAcct,count:window.ThrillsStock}[b.dataset.t];if(x)x.openMonth(b.dataset.pm)},true);
/* tab() بتتنادي من app.js مباشرة، فبنفضّي الكاش عشان أول رسم يترسم دايمًا */
const tabFresh=()=>{const h=tab();H.last=h;return h};

/* ---------- تفاصيل (مودال) ---------- */
const row=(l,r,s)=>'<div class="tl-r"><span><b>'+l+'</b>'+(s?'<small class="muted" style="display:block">'+s+'</small>':'')+'</span><span class="num">'+(r||'')+'</span></div>';
const listH=(rows,empty)=>rows.length?'<div class="tl-list">'+rows.join('')+'</div>':'<p class="muted" style="margin:0">'+(empty||'مفيش.')+'</p>';
function detail(k){
  const t=T(),{S,fmtDate}=t,D=dash(),M=D?D.metrics(H.b):null,P=M&&M.pay;
  /* T-76 وT-77: أي رقم شهري في الرئيسية يفتح شهره هو، مش آخر شهر كان مفتوح */
  const go=(tn,l)=>({tn,l,pm:['payroll','exps','pnl','count'].includes(tn)?(M?M.month:S.today.slice(0,7)):''});let title='',body='',g=null;
  const perEmp=(f,ttl,sub)=>{if(!P)return '<p class="muted">لسه بيحمّل…</p>';
    const rs=P.rows.filter(r=>f(r)).sort((a,b)=>Math.abs(f(b))-Math.abs(f(a)));
    const one=r=>row(E(r.name),c2(Math.abs(f(r)))+' ج',E((r.branch?t.brName(r.branch):'')+(r.salary>0?'':' · من غير مرتب')));
    return sub+listH(rs.map(one),'مفيش.')};
  switch(k){
    case 'pay':title=P&&P.locked?'الصافي':'الصافي المتوقع آخر الشهر';g=go('payroll','افتح كشف المرتبات');
      body=P?'<p class="muted" style="margin:0 0 6px">'+(P.locked?'الشهر مقفول، الأرقام ثابتة.':'محسوب على إن الأيام الجاية حضور كامل.')+'</p>'+
        listH(P.rows.filter(r=>r.salary>0).sort((a,b)=>b.net-a.net).map(r=>row(E(r.name),c2(r.net)+' ج',E(r.branch?t.brName(r.branch):''))))+
        '<div class="sr" style="margin-top:8px"><span>'+(P.locked?'إجمالي الصافي':title)+'</span><b class="num">'+c2(P.net)+' ج</b></div>'+(P.owed?'<small class="muted">صافي بالسالب: '+c2(P.owed)+' ج. مش مطروح من '+(P.locked?'إجمالي الصافي':title)+'.</small><br>':'')+(P.noSalary?'<small class="muted">'+P.noSalary+' موظف من غير مرتب مسجّل مش داخلين هنا.</small>':''):'<p class="muted">لسه بيحمّل…</p>';break;
    case 'adv':title='السلف (والأجل)';g=go('payroll','افتح كشف المرتبات');body=perEmp(r=>-(r.adv||0),'', '');break;
    case 'ded':title='الخصومات (من غير السلف)';g=go('payroll','افتح كشف المرتبات');
      body=perEmp(r=>-((r.late||0)+(r.early||0)+(r.absent||0)+(r.forgot||0)+(r.short||0)+(r.pen||0)+Math.min(0,r.cover||0)),'', '<p class="muted" style="margin:0 0 6px">تأخير وأيام ناقصة وغياب ونسيان انصراف وعجز كاشير وجزاءات.</p>');break;
    case 'add':title='إضافي ومكافآت';g=go('payroll','افتح كشف المرتبات');body=perEmp(r=>(r.ot||0)+(r.bonus||0)+Math.max(0,r.cover||0),'', '');break;
    case 'lateabs':title='خصومات الغياب والتأخير';g=go('payroll','افتح كشف المرتبات');
      body=P?'<p class="muted" style="margin:0 0 6px">نفس معادلة المرتبات بالظبط (مفيش معادلة تانية).</p>'+listH(P.rows.filter(r=>r.late||r.absent).sort((a,b)=>(a.late+a.absent)-(b.late+b.absent)).map(r=>row(E(r.name),c2(-(r.late+r.absent))+' ج','تأخير '+c2(-r.late)+' · غياب '+c2(-r.absent)+(r.cnt?' ('+r.cnt.late+' تأخير، '+r.cnt.absent+' غياب)':''))),'مفيش تأخير ولا غياب بتكلفة.'):'<p class="muted">لسه بيحمّل…</p>';break;
    case 'exp':{title='مصروفات الشهر';g=go('exps','افتح المصروفات');const X=M&&M.exp;
      if(!X){body='<p class="muted">لسه بيحمّل…</p>';break}
      const by={};X.rows.forEach(x=>{const k2=x.cat||'أخرى';(by[k2]=by[k2]||{v:0,n:0});by[k2].v+=Number(x.amount)||0;by[k2].n++});
      body=listH(Object.keys(by).sort((a,b)=>by[b].v-by[a].v).map(k2=>row(E(k2),j(by[k2].v)+' ج',by[k2].n+' بند')),'مفيش مصروفات متسجّلة الشهر ده.')+'<small class="muted" style="display:block;margin-top:6px">مسحوبات الشركاء مش محسوبة مصروفات.</small>';break}
    case 'extoday':{title='مصروفات النهارده';g=go('exps','افتح المصروفات');const X=M&&M.exp;
      body=X?listH(X.todayRows.map(x=>row(E(x.cat||'أخرى'),j(x.amount)+' ج',E(x.note||x.supplier||''))),'مفيش مصروفات النهارده.'):'<p class="muted">لسه بيحمّل…</p>';break}
    case 'waste':case 'trendw':{title=k==='waste'?'الهالك والمنتهي':'الهالك الشهر ده مقابل اللي فات';g=go('count','افتح الجرد والهدر');const W=M&&M.waste,stk=window.ThrillsStock;
      if(!W){body='<p class="muted">لسه بيحمّل…</p>';break}
      const by={};W.curRows.forEach(x=>{const n=x.name||'?',v=stk.wasteValue([x]).v;(by[n]=by[n]||0);by[n]+=v});
      body='<div class="sr"><span>الهالك الشهر ده</span><b class="num">'+j(W.cur.v)+' ج</b></div><div class="sr"><span>الشهر اللي فات</span><b class="num">'+j(W.prev.v)+' ج</b></div>'+
        '<h4 style="margin:10px 0 4px">اللي اتهدر الشهر ده</h4>'+listH(Object.keys(by).sort((a,b)=>by[b]-by[a]).slice(0,8).map(n=>row(E(n),j(by[n])+' ج')),'مفيش هدر متسجّل الشهر ده.');
      if(k==='waste'){const ex=stk.exList().filter(x=>x.d<0);body+='<h4 style="margin:10px 0 4px">منتهي على الرف دلوقتي</h4>'+listH(ex.slice(0,8).map(x=>row(E(x.b.name),j(stk.wasteValue([{ingId:x.b.ingId,qty:x.b.qtyLeft}]).v)+' ج','منتهية من '+nf(-x.d)+' يوم')),'مفيش.')}
      if(W.cur.noPrice||W.prev.noPrice)body+='<div class="fnote">فيه خامات من غير سعر: قيمتها بتتحسب صفر. سعّرها من "الخامات".</div>';break}
    case 'profit':title='الفاضل بعد المصروفات';g=go('pnl','افتح ملخص الشهر');{const p=M&&M.pnl;
      body=p&&p.profit!=null?'<div class="sr"><span>المبيعات</span><b class="num">'+j(p.sales)+' ج</b></div><div class="sr"><span>المصروفات</span><b class="num">'+j(p.exTotal)+' ج</b></div><div class="sr"><span>المرتبات'+(P&&!P.locked?' (تقديري)':'')+'</span><b class="num">'+j(p.sal)+' ج</b></div><div class="sr"><b>الفاضل</b><b class="num">'+j(p.profit)+' ج</b></div><small class="muted">المشتريات محسوبة كلها، حتى اللي لسه في المخزن.</small>':'<p class="muted">لسه بيحمّل…</p>'}break;
    case 'latemin':{title='متأخرين النهارده';const rs=t.dayRows(S.today,H.b).rows.filter(x=>x.rs[0]&&x.rs[0].lateMin>0&&!x.st.orphan);
      body=listH(rs.map(x=>row(E(x.st.name),'<span class="pill warn">'+E(t.fmtDur(x.rs[0].lateMin))+'</span>')),'مفيش حد متأخر.');g=go('today','افتح اليوم');break}
    case 'perm':{title='مستأذنين النهارده';const rs=t.dayRows(S.today,H.b).rows.filter(x=>x.rs.some(r=>r.earlyLeave&&r.earlyLeave.perm));
      body=listH(rs.map(x=>{const r=x.rs.find(r=>r.earlyLeave&&r.earlyLeave.perm);return row(E(x.st.name),r.permOk==='ok'?'<span class="pill ok">موافق</span>':r.permOk==='no'?'<span class="pill bad">مرفوض</span>':'<span class="pill warn">مستني قرارك</span>',r.outAt?'خرج '+E(t.fmtT(r.outAt)):'')}),'مفيش حد استأذن.');g=go('today','افتح اليوم');break}
    case 'lv':{title='إجازات معتمدة الأسبوع الجاي';const W=M&&M.week;body=W?listH(W.lv.map(r=>row(E(r.staffName||'—'),E(fmtDate(r.date)),E(r.kind||''))),'مفيش إجازات معتمدة.'):'<p class="muted">لسه بيحمّل…</p>';g=go('ledger','افتح الطلبات');break}
    case 'sw':{title='تبديلات الشيفت الأسبوع الجاي';const W=M&&M.week;body=W?listH(W.sw.map(r=>row(E(r.solo?r.aName:(r.aName||'')+' ↔ '+(r.bName||'')),E(fmtDate(r.date)),r.solo?'شيفت متغيّر لليوم':'تبديل بين موظفين')),'مفيش تبديلات.'):'';g=go('ledger','افتح السجل');break}
    case 'off':{title='إجازات أسبوعية الأسبوع الجاي';const W=M&&M.week;
      body=W?listH(W.days.map(d=>{const ns=W.off.filter(x=>x.k===d).map(x=>x.name);return ns.length?row(E(fmtDate(d)),'',E(ns.join('، '))):''}).filter(Boolean),'مفيش إجازات أسبوعية.'):'';g=go('staff','افتح الموظفين');break}
    case 'payd':{title='ميعاد المرتبات';const p=M&&M.week&&M.week.pay;
      body=p?'<p style="margin:0">مرتبات <b>'+E(monthName(p.forMonth))+'</b> بتتصرف يوم <b>'+E(fmtDate(p.due))+'</b>.</p><p class="muted">'+(p.locked?'الشهر مقفول وجاهز للصرف.':p.overdue?'الشهر لسه مفتوح وميعاده عدّى. راجع الكشف واقفله.':'الشهر لسه مفتوح. راجع الكشف واقفله قبل الميعاد.')+'</p>':'<p class="muted">لسه بيحمّل…</p>';g=go('payroll','افتح كشف المرتبات');if(p)g.pm=p.forMonth;break}
    case 'trend':{title='التزام الحضور';const Tr=M&&M.trend;
      body=Tr?'<p class="muted" style="margin:0 0 6px">أيام حضور ÷ (أيام حضور + غياب من غير إذن) آخر 7 أيام لحد إمبارح، مقابل الـ 7 اللي قبلهم. الإجازات والأيام الأسبوعية مش محسوبة.</p>'+
        '<div class="sr"><span>آخر 7 أيام</span><b class="num">'+(Tr.cur==null?'—':Tr.cur+'٪')+'</b></div><div class="sr"><span>الـ 7 اللي قبلهم</span><b class="num">'+(Tr.prev==null?'—':Tr.prev+'٪')+'</b></div>'+
        '<h4 style="margin:10px 0 4px">غياب من غير إذن</h4>'+listH(Tr.abs.slice(0,12).map(a=>row(E(a.name),E(fmtDate(a.k)))),'مفيش غياب من غير إذن.'):'<p class="muted">لسه بيحمّل…</p>';g=go('report','افتح تقرير الحضور');break}
    default:return;
  }
  H.open=k;
  t.openModal('<h2>'+title+'</h2>'+body+'<div class="actions">'+(g?'<button class="btn pri" data-hm="go" data-t="'+g.tn+'"'+(g.pm?' data-pm="'+E(g.pm)+'"':'')+'>'+g.l+'</button>':'')+'<button class="btn" data-act="close">إغلاق</button></div>');
}

document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-hm]');if(!b)return;const t=T();if(!t)return;
  switch(b.dataset.hm){
    case 'd':detail(b.dataset.k);break;
    case 'br':H.b=b.dataset.b||'all';H.more=false;refresh();break;
    case 'more':H.more=!H.more;refresh();break;
    case 'retry':if(dash())dash().load(true);break;
    case 'go':{   // نفس زرار التبويب العادي (بيقفل المودال ويفتح التبويب)
      const x=document.createElement('button');x.dataset.act='tab';x.dataset.t=b.dataset.t;x.hidden=true;document.body.appendChild(x);t.closeModal();x.click();x.remove();break}
  }
});

window.ThrillsHome={tab:tabFresh,refresh,todo,icon:n=>svg(n,28)};
})();
