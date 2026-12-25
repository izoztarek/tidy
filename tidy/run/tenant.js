/* Tidy multi-tenant shim: بيربط نسخة التطبيق بمحل واحد (tenant). كل مسارات Firestore بتتحط تحت tenants/{tid}/ */
(function(){
'use strict';
var DAY=864e5,TRIAL=14,GRACE=3;
var tid=null;
try{tid=new URLSearchParams(location.search).get('t')}catch(e){}
try{if(tid)localStorage.setItem('tidy.tid',tid);else tid=localStorage.getItem('tidy.tid')}catch(e){}
if(!tid||!/^[A-Za-z0-9]{10,40}$/.test(tid)){location.replace('../app/');window.TIDY=null;return}
var PLANS={Starter:{att:1,pay:1,exp:1,inv:0,po:0,acc:0,cmp:0},Pro:{att:1,pay:1,exp:1,inv:1,po:1,acc:0,cmp:0},Business:{att:1,pay:1,exp:1,inv:1,po:1,acc:1,cmp:1}};
var TABMOD={today:'att',report:'att',staff:'att',ledger:'att',alerts:'att',orders:'po',oset:'po',stock:'inv',count:'inv',expiry:'inv',moves:'inv',ings:'inv',recs:'inv',calc:'inv',po:'po',payroll:'pay',payset:'pay',exps:'exp',pnl:'exp',acc:'acc'};
/* manifest ديناميكي: start_url فيه معرّف المحل، عشان التابلت اللي اتثبّت على الشاشة الرئيسية يفتح على نفس المحل */
try{var ml=document.querySelector('link[rel=manifest]');if(ml){var base=location.origin+location.pathname.replace(/[^\/]*$/,'');
  var mf={name:'Tidy',short_name:'Tidy',description:'تطبيق المحل على Tidy',lang:'ar',dir:'rtl',start_url:location.pathname+'?t='+encodeURIComponent(tid),scope:base,display:'standalone',background_color:'#FCF6EC',theme_color:'#FCF6EC',
    icons:[{src:base+'icon-192.png',sizes:'192x192',type:'image/png'},{src:base+'icon-512.png',sizes:'512x512',type:'image/png'},{src:base+'icon-maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]};
  ml.href=URL.createObjectURL(new Blob([JSON.stringify(mf)],{type:'application/manifest+json'}))}}catch(e){}
var stl=document.createElement('style');stl.textContent='@media (max-width:820px){.tidy-acct{display:none!important}}:root{--tb:calc(12px + env(safe-area-inset-bottom,0px))}@media (max-width:899px){:root{--tbpad:0px!important}#tidybar{position:static!important;display:block!important;width:fit-content!important;max-width:calc(100% - 32px)!important;margin:8px 16px 0!important;padding:11px 16px!important;box-shadow:2px 2px 0 #1B1416!important}}';document.head.appendChild(stl);
var TD=window.TIDY={tid:tid,tenant:null,unsub:null,onChange:null};
function ms(v){return v&&v.toMillis?v.toMillis():(typeof v==='number'?v:0)}
function tEnd(t){return t.trialEnds?ms(t.trialEnds):ms(t.trialStart)+TRIAL*DAY}
function stage(t){
  var n=Date.now();
  if(!t)return {k:'none'};
  if(t.status==='suspended')return {k:'suspended'};
  if(t.status==='cancelled')return {k:'cancelled'};
  var end,k0;
  if(t.status==='trial'){end=tEnd(t);k0='trial'}else{end=ms(t.nextBilling);k0='active';if(!end)return {k:'active',left:null}}
  if(n<end)return {k:k0,left:Math.ceil((end-n)/DAY)};
  if(n<end+GRACE*DAY)return {k:'grace',left:GRACE-Math.floor((n-end)/DAY)};
  return {k:'locked'};
}
TD.stage=function(){return stage(TD.tenant)};
TD.pub=null;
TD.modOk=function(m){if(!m||m==='att')return true;var p=TD.tenant?(PLANS[TD.tenant.plan]||PLANS.Starter):(TD.pub&&TD.pub.mods);return !!(p&&p[m])};
TD.allow=function(tab){return TD.modOk(TABMOD[tab])};
/* T-06: المالك له كل حاجة. المدير المدعو: مفتاح "يشوف المرتبات" (pay) في مستند عضويته، ومن غير الخانة = مفتوح (مدير قديم).
   ده إخفاء للشاشات بس. المنع الحقيقي في firestore.rules */
TD.role='owner';TD.payOn=true;TD.isOwner=false;TD.admin=false;TD.ask=0;
TD.setRole=function(m){TD.role=m&&m.role==='manager'?'manager':'owner';TD.payOn=TD.role==='owner'||m.pay==null||m.pay===true};
TD.seePay=function(){return TD.role==='owner'||TD.payOn};
TD.hid=function(tab){return TD.role==='manager'&&(tab==='payset'||(!TD.payOn&&(tab==='payroll'||tab==='pnl'||tab==='acc')))};
TD.locked=function(tab){var m=TABMOD[tab];if(!m||!TD.tenant)return false;return !TD.modOk(m)};
var MODINFO={att:['الحضور والانصراف','Starter'],pay:['المرتبات والسلف والإجازات','Starter'],exp:['المصروفات','Starter'],inv:['المخزون والريسبي والصلاحية','Pro'],po:['أوامر الشراء وطلبات الفروع','Pro'],acc:['تقرير المحاسب','Business'],cmp:['مقارنة الفروع','Business']};
var PRICE={Starter:299,Pro:599,Business:1199};
/* كارت ربط التابلت (بيتملّى من pairui.js) */
TD.linkCard=function(staff){return '<div id="tidy-pair"></div>'+(staff.length?'':'<section class="sec"><div class="actions"><button class="btn" data-act="tab" data-t="staff">+ ضيف أول موظف</button></div></section>')};
TD.upsell=function(tab){var m=TABMOD[tab],i=MODINFO[m]||['الميزة دي','Pro'];
  return '<section class="sec" style="max-width:520px;margin:6vh auto;text-align:center"><div style="width:76px;height:76px;margin:0 auto;display:grid;place-items:center;border-radius:50%;background:#FFE08A;border:2.5px solid #1B1416;box-shadow:3px 3px 0 #1B1416"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="#1B1416" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r=".6" fill="#1B1416"/></svg></div><h2 style="margin:8px 0">'+i[0]+'</h2><p class="muted">الميزة دي مش في باقتك الحالية ('+(TD.tenant&&TD.tenant.plan||'')+'). فعّلها بالترقية لباقة '+i[1]+' ('+PRICE[i[1]]+' ج/شهر)، وبياناتك وإعداداتك زي ما هي.</p><div class="actions" style="justify-content:center"><a class="btn pri" href="../app/?tab=bill&plan='+i[1]+'">رقّي لباقة '+i[1]+'</a></div></section>';};
TD.modOf=function(tab){return TABMOD[tab]||''};
/* Firestore path prefix */
var orig=firebase.firestore;
function wrap(){
  var real=orig.apply(firebase,arguments),P='tenants/'+tid+'/',px=Object.create(real);px.__real=real;
  px.doc=function(p){return real.doc(P+(p.indexOf('admins/')===0?'members/'+p.slice(7):p))};
  px.collection=function(p){return real.collection(P+p)};
  return px;
}
Object.getOwnPropertyNames(orig).forEach(function(k){if(['length','name','prototype','caller','arguments'].indexOf(k)<0){try{wrap[k]=orig[k]}catch(e){}}});
firebase.firestore=wrap;
/* تنزيل بيانات المحل بعد نهاية الفترة (30 يوم حسب الشروط). قراية بس، ونفس المدة متحققة في firestore.rules */
var KEEP=30,dl={busy:false,msg:''};
function endOf(t){return t.status!=='trial'&&ms(t.nextBilling)?ms(t.nextBilling):tEnd(t)}
function dlHtml(t,k){
  if(k==='suspended'||!t)return '';
  var last=endOf(t)+KEEP*DAY,d=new Date(last-1).toLocaleDateString(window.TLOC||'ar-EG-u-nu-latn',{day:'numeric',month:'long',year:'numeric'});
  if(Date.now()>=last)return '<p style="margin:16px 0 0;font-size:14px">مدة تنزيل البيانات خلصت. لو محتاج بياناتك كلّمنا على واتساب.</p>';
  return '<div style="margin-top:18px"><button type="button" id="tidy-dl" style="padding:12px 22px;border:2.5px solid #1B1416;border-radius:14px;background:#FFFDF8;color:#1B1416;font:700 16px Readex Pro,system-ui,sans-serif;cursor:pointer"'+(dl.busy?' disabled':'')+'>'+(dl.busy?'بنجهّز الملف...':'نزّل بياناتك')+'</button><p style="margin:10px 0 0;font-size:14px">ملف Excel فيه المرتبات والمصروفات والحضور والمخزون. متاح لحد '+d+'.</p><p id="tidy-dlm" role="status" style="margin:8px 0 0;font-size:14px;font-weight:700">'+dl.msg+'</p></div>';
}
function dlX(){return window.XLSX&&XLSX.utils?Promise.resolve():new Promise(function(ok,no){var s=document.createElement('script');s.src='xlsx.mini.min.js?v=32';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
async function takeout(){
  if(dl.busy||!TD.rdb)return;dl.busy=true;dl.msg='';bar();
  try{
    await dlX();
    var N=['staff','pay','payitems','credits','paymonths','expenses','attendance','ingredients','inv_batches','inv_moves','inv_counts','purchase_orders'],D={},miss=[];
    await Promise.all(N.map(function(c){return TD.rdb.collection('tenants/'+tid+'/'+c).get().then(function(q){D[c]=q.docs.map(function(d){return Object.assign({},d.data(),{id:d.id})})}).catch(function(){D[c]=[];miss.push(c)})}));
    var cf={};try{var cd=await TD.rdb.doc('tenants/'+tid+'/config/main').get();cf=cd.exists?cd.data():{}}catch(e){}
    var nm={},br={},dt=function(v){var m=ms(v);if(!m)return '';var x=new Date(m),p=function(n){return String(n).padStart(2,'0')};return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())+' '+p(x.getHours())+':'+p(x.getMinutes())},g=function(v){return v==null?'':v},c=function(v){return v==null?'':Math.round(v)/100};
    (cf.branches||[]).forEach(function(b){br[b.id]=b.name});D.staff.forEach(function(s){nm[s.id]=s.name});
    var who=function(id){return nm[id]||id||''},bn=function(id){return br[id]||id||''},pay={};D.pay.forEach(function(p){pay[p.id]=p});
    var by=function(k){return function(a,b){return String(a[k]||'')<String(b[k]||'')?-1:1}},K={w:'جرام',v:'مل',p:'حبة'},kind={};D.ingredients.forEach(function(i){kind[i.id]=K[i.kind]||''});
    var IT={advance:'سلفة',shortage:'عجز كاشير',bonus:'مكافأة',penalty:'جزاء',leave:'إجازة بإذن',absent_ok:'إعفاء غياب',late_ok:'إعفاء تأخير',short:'خصم يوم ناقص',short_ok:'إعفاء يوم ناقص',off_ot:'شغل يوم إجازة: إضافي',off_ok:'شغل يوم إجازة: من غير زيادة',ot:'إضافي',cover:'تغطية',credit:'أجل'},
        MV={recv:'استلام',waste:'هدر',adjust:'تصحيح',undo:'تراجع'},FR={drawer:'من الدرج',owner:'شريك دفع من جيبه',bank:'من البنك / انستاباي',credit:'آجل'},PS={draft:'مسودة',sent:'اتبعت',received:'اتسلّم'};
    var ids=D.staff.map(function(s){return s.id});D.pay.forEach(function(p){if(ids.indexOf(p.id)<0)ids.push(p.id)});
    var mon=[],cnt=[],po=[];
    D.paymonths.sort(by('id')).forEach(function(m){(m.rows||[]).forEach(function(r){mon.push([m.id,r.name,bn(r.branch),c(r.base),c(r.late),c(r.early),c(r.absent),c(r.forgot),c(r.adv),c(r.short),c(r.pen),c(r.ot),c(r.bonus),c(r.cover),c(r.net),m.paid&&m.paid[r.id]?'آه':'لأ'])})});
    D.inv_counts.sort(by('date')).forEach(function(k){(k.lines||[]).forEach(function(l){cnt.push([k.date,l.name||'',g(l.sys),g(l.cnt),g(l.val)])})});
    D.purchase_orders.sort(by('date')).forEach(function(p){(p.lines||[]).forEach(function(l){po.push([p.date,p.supplier||'',PS[p.status]||p.status,l.name||'',g(l.qty),g(l.recvQty),K[l.kind]||'',g(p.amount)])})});
    var S=[
      ['الموظفين والمرتبات',['الموظف','الفرع','شغال','المرتب الشهري','بداية الشغل','المرتب ساري من','مرتبات قبل كده'],ids.map(function(id){var s=D.staff.find(function(x){return x.id===id})||{},p=pay[id]||{};return [who(id),bn(s.branch),s.active===false?'لأ':'آه',g(p.salary),p.start||'',p.from||'',(p.from&&p.hist||[]).map(function(h){return h.salary+(h.from?' من '+h.from:'')}).join('، ')]})],
      ['بنود المرتبات',['الشهر','التاريخ','الموظف','النوع','المبلغ','دقايق','ساعات','ملاحظة'],D.payitems.concat(D.credits.map(function(x){return {month:x.month,date:x.date,staffId:x.staffId,type:'credit',amount:x.amount,note:x.item}})).sort(by('month')).map(function(i){return [i.month||'',i.date||'',who(i.staffId||i.lateId),IT[i.type]||i.type||'',g(i.amount),g(i.mins),g(i.hours),i.note||(i.coverId?'غطّى: '+who(i.coverId):'')]})],
      ['الشهور المقفولة',['الشهر','الموظف','الفرع','الأساسي','تأخير','يوم ناقص','غياب','نسيان انصراف','سلف','عجز كاشير','جزاءات','إضافي','مكافآت','تغطية','الصافي','اتدفع'],mon],
      ['المصروفات',['التاريخ','البند','النوع','المبلغ','المورّد','اتدفع','الفرع'],D.expenses.sort(by('date')).map(function(x){return [x.date||'',x.note||'',x.cat||'',g(x.amount),x.supplier||'',FR[x.from]||x.from||'',bn(x.branch)]})],
      ['الحضور',['التاريخ','الموظف','الفرع','حضور','انصراف','دقايق التأخير','تسجيل يدوي'],D.attendance.sort(function(a,b){return ms(a.inAt)-ms(b.inAt)}).map(function(r){return [r.date||'',r.name||who(r.staffId),bn(r.branch),dt(r.inAt),dt(r.outAt),g(r.lateMin),r.manual?'آه':'لأ']})],
      ['الخامات',['الخامة','وحدة الشراء','كمية الشراء','سعر الشراء','المورّد','الرصيد','وحدة الرصيد'],D.ingredients.sort(by('name')).map(function(i){return [i.name||'',i.buyUnit||'',g(i.buyQty),g(i.buyPrice),i.supplier||'',D.inv_batches.filter(function(b){return b.open&&b.ingId===i.id}).reduce(function(a,b){return a+(Number(b.qtyLeft)||0)},0),kind[i.id]]})],
      ['دفعات المخزون',['الاستلام','الخامة','الكمية','الباقي','الوحدة','تاريخ الانتهاء'],D.inv_batches.sort(by('recv')).map(function(b){return [b.recv||'',b.name||'',g(b.qty),g(b.qtyLeft),kind[b.ingId]||'',b.exp||'']})],
      ['حركات المخزون',['التاريخ','النوع','الخامة','الكمية','الوحدة','السبب','عمله'],D.inv_moves.sort(by('date')).map(function(m){return [m.date||'',MV[m.type]||m.type||'',m.name||'',g(m.qty),kind[m.ingId]||'',m.reason||'',m.byName||'']})],
      ['الجرد',['التاريخ','الخامة','المسجّل','الفعلي','قيمة الفرق'],cnt],
      ['أوامر الشراء',['التاريخ','المورّد','الحالة','الخامة','المطلوب','وصل','الوحدة','مبلغ الأمر كله'],po]
    ];
    if(miss.length===N.length)throw 0;
    var wb=XLSX.utils.book_new();S.forEach(function(s){var ws=XLSX.utils.aoa_to_sheet([s[1]].concat(s[2]));ws['!cols']=s[1].map(function(){return {wch:18}});XLSX.utils.book_append_sheet(wb,ws,s[0])});
    XLSX.writeFile(wb,'tidy-data-'+new Date().toISOString().slice(0,10)+'.xlsx');
    dl.msg=miss.length?'الملف نزل ناقص: فيه بيانات مقدرناش نحمّلها. جرّب تاني.':'الملف نزل. احتفظ بيه في مكان آمن، فيه مرتبات.';
  }catch(e){dl.msg='مقدرناش ننزّل البيانات. اتأكد من النت وجرّب تاني.'}
  dl.busy=false;bar();
}
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('#tidy-dl'))takeout()});
/* مراقبة بيانات المحل (للمالك بس) + شريط الاشتراك */
function bar(){
  var el=document.getElementById('tidybar'),s=stage(TD.tenant),t=TD.tenant;
  var ov=document.getElementById('tidylock');
  var lockedStage=(s.k==='locked'||s.k==='suspended'||s.k==='cancelled');
  if(lockedStage&&TD.admin){
    if(!ov){ov=document.createElement('div');ov.id='tidylock';ov.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(251,243,228,.97);display:grid;place-items:center;padding:24px;text-align:center;font-family:Readex Pro,system-ui,sans-serif;color:#1B1416';document.body.appendChild(ov)}
    var msg=s.k==='suspended'?'الحساب موقوف. كلّمنا على واتساب.':s.k==='cancelled'?'الاشتراك ملغي.':'انتهت فترتك. جدّد الاشتراك عشان التطبيق يرجع يشتغل.';
    ov.innerHTML='<div style="max-width:380px"><h2 style="margin:0 0 8px">التطبيق مقفول مؤقتًا</h2><p style="margin:0 0 16px">'+(TD.isOwner?msg:'اشتراك المحل منتهي. كلّم صاحب المحل عشان يجدده.')+'</p>'+(TD.isOwner?'<a href="../app/?tab=bill" style="display:inline-block;padding:12px 22px;border:2.5px solid #1B1416;border-radius:14px;background:#FFC93C;color:#1B1416;font-weight:700;text-decoration:none;box-shadow:3px 3px 0 #1B1416">الاشتراك والدفع</a>'+dlHtml(t,s.k):'')+'</div>';
  }else if(ov)ov.remove();
  if(!TD.isOwner||!t){if(el)el.remove();document.documentElement.style.removeProperty('--tbpad');return}
  var txt='',warn=false;
  if(s.k==='trial')txt='تجربة · باقي '+s.left+' يوم';
  else if(s.k==='grace'){txt='انتهى اشتراكك · باقي '+s.left+' يوم سماح';warn=true}
  else if(s.k==='active'&&s.left!=null&&s.left<=5){txt='الاشتراك بينتهي بعد '+s.left+' يوم';warn=true}
  if(!txt){if(el)el.remove();document.documentElement.style.removeProperty('--tbpad');return}
  if(!el){el=document.createElement('a');el.id='tidybar';el.href='../app/?tab=bill';el.addEventListener('click',function(ev){var h={handled:false};try{window.dispatchEvent(new CustomEvent('tidy:open-acct',{detail:h}))}catch(e){}if(h.handled)ev.preventDefault()});document.body.insertBefore(el,document.body.firstChild)}
  document.documentElement.style.setProperty('--tbpad','64px');
  el.style.cssText='position:fixed;z-index:45;bottom:var(--tb,12px);inset-inline-end:16px;padding:8px 14px;border:2.5px solid #1B1416;border-radius:999px;font:600 13px Readex Pro,system-ui,sans-serif;color:#1B1416;text-decoration:none;box-shadow:3px 3px 0 #1B1416;background:'+(warn?'#F9B8B0':'#FFE08A');
  el.textContent=txt;
}
TD.init=function(realDb,fire){
  TD.onChange=fire;
  realDb.doc('tenants/'+tid+'/config/tidy').onSnapshot(function(d){TD.pub=d.exists?d.data():null;TD.pubReady=true;if(TD.admin&&TD.tenant)TD.sync(realDb);if(fire)fire()},function(){});
};
TD.sync=function(realDb){
  var t=TD.tenant;if(!t||!TD.pubReady||TD.syncing)return;
  var mods=PLANS[t.plan]||PLANS.Starter,cur=TD.pub;
  var cm=(cur&&cur.mods)||{},same=!!cur&&cur.plan===t.plan&&Object.keys(mods).length===Object.keys(cm).length&&Object.keys(mods).every(function(k){return cm[k]===mods[k]});
  if(!same){TD.syncing=true;try{realDb.doc('tenants/'+tid+'/config/tidy').set({plan:t.plan,mods:mods,at:Date.now()}).catch(function(){}).then(function(){TD.syncing=false})}catch(e){TD.syncing=false}}
};
TD.start=function(realDb){
  if(TD.unsub)return;TD.admin=true;TD.isOwner=TD.role==='owner';
  var me=(firebase.auth().currentUser||{}).uid;
  /* المالك قلب المفتاح والمدير فاتح: الشاشات بتتغيّر على طول */
  if(me&&!TD.isOwner)try{TD.unsubMe=realDb.doc('tenants/'+tid+'/members/'+me).onSnapshot(function(d){if(!d.exists)return;var was=TD.payOn;TD.setRole(d.data());if(was!==TD.payOn&&TD.onRole)TD.onRole()},function(){})}catch(e){}
  /* مديرين من قبل الصلاحيات الجديدة: المالك لسه ما قررش مفتاح المرتبات */
  if(TD.isOwner)try{realDb.collection('tenants/'+tid+'/members').get().then(function(q){TD.ask=q.docs.filter(function(d){var m=d.data();return m.role==='manager'&&m.pay==null}).length;if(TD.ask&&TD.onChange)TD.onChange()}).catch(function(){})}catch(e){}
  try{if(window.TidyPair)window.TidyPair.init({db:realDb,tid:tid,uid:(firebase.auth().currentUser||{}).uid})}catch(e){}
  try{if(window.TidySlug)window.TidySlug.init({db:realDb,tid:tid})}catch(e){}
  TD.rdb=realDb;try{TD.unsubPay=realDb.collection('payReqs').where('tid','==',tid).onSnapshot(function(q){TD.pay.reqs=q.docs.map(function(d){return Object.assign({id:d.id},d.data())}).sort(function(a,b){return ms(b.createdAt)-ms(a.createdAt)});var ae=document.activeElement;if(!(ae&&ae.closest&&ae.closest('#tpf')&&/INPUT|SELECT/.test(ae.tagName)&&!TD.pay.sent))TD.refresh()},function(){})}catch(e){}
  TD.unsub=realDb.doc('tenants/'+tid).onSnapshot(function(d){
    TD.tenant=d.exists?d.data():null;bar();
    TD.sync(realDb);
    var bx=document.getElementById('tidy-acctbox');if(bx&&!((bx.querySelector('#tpf')||bx.querySelector('#tdf'))&&bx.contains(document.activeElement)))bx.innerHTML=TD.acctTab();
    if(TD.onChange)TD.onChange();
  },function(){});
};
/* قسم "حسابي والاشتراك" جوه لوحة المدير (للمالك بس) */
TD.acctTab=function(){
  var t=TD.tenant;if(!t)return '<section class="sec"><small class="muted">بيحمّل…</small></section>';
  var sg=stage(t),u=(window.firebase&&firebase.auth().currentUser)||{},esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
  var fd=function(m){if(!m)return '—';var d=new Date(m);return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)};
  var LB={trial:'تجربة مجانية',active:'مفعّل',grace:'فترة سماح',locked:'مقفول — محتاج تجديد',suspended:'موقوف',cancelled:'ملغي'};
  var row=function(k,v){return '<dt style="color:var(--muted,#6b6459)">'+k+'</dt><dd style="margin:0;font-weight:600;overflow-wrap:anywhere">'+v+'</dd>'};
  var dl='<dl style="display:grid;grid-template-columns:auto 1fr;gap:8px 16px;margin:10px 0 0">';
  var endMs=sg.k==='trial'?tEnd(t):(t.status==='trial'?tEnd(t):ms(t.nextBilling));
  var endLbl=sg.k==='trial'?'نهاية التجربة':sg.k==='active'?'موعد التجديد':'انتهى في';
  var left=sg.left!=null&&(sg.k==='trial'||sg.k==='active'||sg.k==='grace')?sg.left+' يوم':'—';
  var ver=u.emailVerified;
  var mine=TD.ed.open&&TD.isOwner?TD.editForm(t,u,esc):'<section class="sec"><h3>حسابي</h3>'+dl+
    row('الاسم',esc(t.ownerName||'—'))+
    row('الإيميل','<span dir="ltr">'+esc(u.email||t.ownerEmail||'—')+'</span> <small class="muted">'+(ver?'(متأكد ✓)':'(مش متأكد)')+'</small>')+
    (t.phone?row('الموبايل','<span dir="ltr">'+esc(t.phone)+'</span>'):'')+
    row('المحل',esc(t.name))+
    (t.bizType?row('نوع النشاط',esc(t.bizType)):'')+
    (ms(t.createdAt)?row('تاريخ الانضمام',fd(ms(t.createdAt))):'')+'</dl>'+(TD.isOwner?'<div class="actions"><button class="btn sm" data-te="open">تعديل بياناتي</button>'+(TD.ed.done?' <span class="pill ok">اتحفظ</span>':'')+'</div>':'')+'</section>';
  return mine+
    '<section class="sec"><h3>الاشتراك</h3>'+dl+
    row('الباقة',esc(t.plan)+' · '+(PRICE[t.plan]||'—')+' ج/شهر')+
    row('الحالة','<b>'+esc(LB[sg.k]||sg.k)+'</b>')+
    row('المتبقي',left)+
    (endMs?row(endLbl,fd(endMs)):'')+
    (t.paidTotal?row('إجمالي المدفوع',Number(t.paidTotal).toLocaleString('en')+' ج'):'')+'</dl>'+
    '</section>'+TD.payBox(t,sg,esc,fd)+
    '<section class="sec"><div id="tidy-slug"></div></section>'+'';
};
/* الدفع جوه قسم حسابي: مقفول وراء زرار طول ما الاشتراك شغال، ومفتوح لو في فترة سماح أو مقفول */
var PAY_ADDR='zyadtarek12@instapay',PAY_LINK='https://ipn.eg/S/zyadtarek12/instapay/5jLAWq',METHODS=['InstaPay','نقدي','تحويل بنكي','أخرى'],PLP={Starter:299,Pro:599,Business:1199};
TD.refresh=function(){var b=document.getElementById('tidy-acctbox');if(b){b.innerHTML=TD.acctTab()}else if(TD.onChange)TD.onChange()};
/* تعديل بيانات المالك (الاسم، المحل، الموبايل، نوع النشاط). الإيميل والباقة والحالة مش بتتعدّل من هنا */
var BIZ=['كافيه','مطعم','آيس كريم / حلويات','مخبز','محل تجزئة','أخرى'];
function normPhone(v){var d=String(v||'').replace(/[٠-٩]/g,function(c){return '٠١٢٣٤٥٦٧٨٩'.indexOf(c)}).replace(/[۰-۹]/g,function(c){return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)}).replace(/\D/g,'');if(d.indexOf('0020')===0)d=d.slice(3);else if(d.indexOf('20')===0&&d.length===12)d='0'+d.slice(2);else if(d.length===10&&d[0]==='1')d='0'+d;return d}
TD.ed={open:false,busy:false,err:'',v:null,done:0};
TD.editForm=function(t,u,esc){
  var E=TD.ed;if(!E.v)E.v={shop:t.name||'',name:t.ownerName||'',phone:t.phone||'',biz:t.bizType||''};
  var list=BIZ.slice();if(E.v.biz&&list.indexOf(E.v.biz)<0)list.push(E.v.biz);
  var canPhone=!!(u&&u.uid&&u.uid===tid);
  return '<section class="sec"><h3>تعديل بياناتي</h3><form id="tdf" novalidate style="display:grid;gap:10px">'+
    '<label class="f">اسم المحل في حسابك<input id="td_shop" class="inp" maxlength="80" autocomplete="off" value="'+esc(E.v.shop)+'"></label>'+
    '<small class="muted" style="margin-top:-4px">اسم المحل اللي بيظهر في الشاشات والتقارير بيتغيّر من الإعدادات الأساسية.</small>'+
    '<label class="f">اسمك<input id="td_name" class="inp" maxlength="80" autocomplete="off" value="'+esc(E.v.name)+'"></label>'+
    (canPhone?'<label class="f">رقم الموبايل<input id="td_phone" class="inp num" type="tel" inputmode="numeric" dir="ltr" maxlength="14" autocomplete="off" value="'+esc(E.v.phone)+'"></label>'
      :'<div class="f"><span>رقم الموبايل</span><b dir="ltr">'+esc(t.phone||'—')+'</b><small class="muted">لتغييره كلّمنا على واتساب.</small></div>')+
    '<label class="f">نوع النشاط<select id="td_biz" class="inp"><option value="">اختار نوع النشاط</option>'+list.map(function(b){return '<option value="'+esc(b)+'"'+(E.v.biz===b?' selected':'')+'>'+esc(b)+'</option>'}).join('')+'</select></label>'+
    '<div class="f"><span>الإيميل</span><b dir="ltr">'+esc((u&&u.email)||t.ownerEmail||'—')+'</b><small class="muted">الإيميل مش بيتعدّل من هنا. الباقة والاشتراك من القسم اللي تحت.</small></div>'+
    '<div class="err" id="td_err" role="alert">'+esc(E.err)+'</div>'+
    '<div class="actions"><button class="btn pri" type="submit"'+(E.busy?' disabled':'')+'>حفظ</button><button class="btn" type="button" data-te="cancel">إلغاء</button></div></form></section>';
};
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('[data-te],[data-te-biz]');if(!b||!TD.isOwner)return;
  var E=TD.ed;
  if(b.dataset.te==='open'){E.open=true;E.err='';E.v=null;E.done=0;TD.refresh();return}
  if(b.dataset.te==='cancel'){E.open=false;E.err='';E.v=null;TD.refresh();return}
  if(b.dataset.teBiz&&E.v){E.v.biz=b.dataset.teBiz;E.err='';TD.refresh()}
});
document.addEventListener('change',function(e){
  var i=e.target,E=TD.ed;if(!i||!E.v||!E.open||i.id!=='td_biz')return;E.v.biz=i.value;E.err=''});
document.addEventListener('input',function(e){
  var i=e.target,E=TD.ed;if(!i||!E.v||!E.open)return;
  if(i.id==='td_shop')E.v.shop=i.value;else if(i.id==='td_name')E.v.name=i.value;else if(i.id==='td_phone')E.v.phone=i.value;else if(i.id==='td_biz')E.v.biz=i.value;
});
document.addEventListener('submit',function(e){
  if(!e.target||e.target.id!=='tdf')return;e.preventDefault();
  var E=TD.ed,t=TD.tenant,u=(window.firebase&&firebase.auth().currentUser)||{};if(!t||E.busy||!TD.rdb||!E.v)return;
  var shop=(E.v.shop||'').trim(),name=(E.v.name||'').trim(),biz=E.v.biz,canPhone=u.uid===tid,ph=canPhone?normPhone(E.v.phone):(t.phoneKey||t.phone||'');
  var er=function(m){E.err=m;TD.refresh()};
  if(shop.length<2)return er('اكتب اسم المحل (حرفين على الأقل).');
  if(name.length<2)return er('اكتب اسمك (حرفين على الأقل).');
  if(!biz)return er('اختار نوع النشاط.');
  if(canPhone&&!/^01[0125]\d{8}$/.test(ph))return er('رقم الموبايل لازم يبدأ بـ 010 أو 011 أو 012 أو 015 وطوله 11 رقم.');
  var same=shop===t.name&&name===t.ownerName&&biz===t.bizType&&(!canPhone||ph===(t.phoneKey||t.phone));
  if(same){E.open=false;E.v=null;E.err='';TD.refresh();return}
  E.busy=true;E.err='';TD.refresh();
  var ref=TD.rdb.doc('tenants/'+tid),b=TD.rdb.batch(),upd={name:shop,ownerName:name,bizType:biz},phoneChanged=canPhone&&ph!==(t.phoneKey||t.phone);
  if(phoneChanged&&(t.phoneChg||0)>=3){E.busy=false;return er('غيّرت الرقم 3 مرات، وده آخر العدد المسموح. كلّمنا على واتساب ونغيّره لك.')}
  if(phoneChanged){upd.phoneChg=(t.phoneChg||0)+1;upd.phone=ph;upd.phoneKey=ph;b.set(TD.rdb.doc('phones/'+ph),{tid:tid,createdAt:firebase.firestore.FieldValue.serverTimestamp()})}
  b.update(ref,upd);
  b.commit().then(function(){E.busy=false;E.open=false;E.v=null;E.err='';E.done=1;TD.refresh();setTimeout(function(){E.done=0;if(!E.open)TD.refresh()},4000)})
  .catch(function(x){E.busy=false;
    E.err=(x&&x.code==='permission-denied')?(phoneChanged?'مقدرناش نحفظ. الرقم ده غالبًا مسجّل على حساب تاني. جرّب رقم تاني أو كلّمنا على واتساب.':'مقدرناش نحفظ التعديل. كلّمنا على واتساب.'):'مفيش اتصال دلوقتي. جرّب تاني.';
    TD.refresh()});
});
TD.pay={open:false,plan:null,mo:1,busy:false,err:'',reqs:[]};
TD.payBox=function(t,sg,esc,fd){
  var P=TD.pay,RS={pending:'بانتظار التأكيد',confirmed:'اتأكد ✓',rejected:'مرفوض'};
  var h='';
  if(sg.k!=='suspended'&&sg.k!=='cancelled'){
    var auto=sg.k==='grace'||sg.k==='locked',open=P.open||auto;
    if(!open){h+='<section class="sec"><div class="actions"><button class="btn" data-tp="open">جدّد أو ادفع</button></div></section>'}
    else{
      var plan=P.plan||t.plan,mo=P.mo||1,pend=P.reqs.some(function(r){return r.status==='pending'});
      h+='<section class="sec"><h3>الدفع</h3><ol style="padding-inline-start:20px;line-height:1.9;margin:8px 0">'+
        '<li><b>حوّل المبلغ على انستاباي:</b> <span dir="ltr" style="font-weight:700;margin:0 6px">'+esc(PAY_ADDR)+'</span> <a class="btn sm" target="_blank" rel="noopener" href="'+esc(PAY_LINK)+'">افتح انستاباي</a></li>'+
        '<li><b>سجّل بيانات التحويل هنا</b> (رقم العملية أو اسم المحوّل).</li><li><b>إحنا بنراجع ونفعّل</b>، عادةً في نفس اليوم.</li></ol>'+
        '<form id="tpf" novalidate><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+
        '<label>الباقة<select id="tp_plan" class="inp">'+Object.keys(PLP).map(function(p){return '<option value="'+p+'"'+(p===plan?' selected':'')+'>'+p+' — '+PLP[p]+' ج</option>'}).join('')+'</select></label>'+
        '<label>عدد الشهور<select id="tp_mo" class="inp">'+[1,2,3,6,12].map(function(m){return '<option'+(m===mo?' selected':'')+'>'+m+'</option>'}).join('')+'</select></label></div>'+
        '<p style="margin:12px 0 6px">المبلغ المطلوب: <b id="tp_amt">'+(PLP[plan]*mo).toLocaleString('en')+' ج</b></p>'+
        '<label style="display:block;margin:8px 0">طريقة الدفع<select id="tp_m" class="inp">'+METHODS.map(function(m){return '<option>'+esc(m)+'</option>'}).join('')+'</select></label>'+
        '<label style="display:block;margin:8px 0">رقم العملية / اسم المحوّل *<input id="tp_ref" class="inp" maxlength="120"></label>'+
        '<div id="tp_err" role="alert" style="color:var(--bad,#b3261e);min-height:18px">'+esc(P.err)+'</div>'+
        '<div class="actions"><button class="btn dark" type="submit"'+(P.busy?' disabled':'')+'>'+(pend?'ابعت طلب دفع تاني':'أكدت التحويل')+'</button>'+(auto?'':'<button class="btn g" type="button" data-tp="close">إخفاء</button>')+'</div></form></section>';
    }
  }
  if(P.reqs.length)h+='<section class="sec"><h3>طلبات الدفع</h3>'+P.reqs.map(function(r){return '<div style="display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid rgba(0,0,0,.1)"><span><b>'+Number(r.amount).toLocaleString('en')+' ج · '+esc(r.months)+' شهر</b> <small class="muted">'+esc(r.plan)+' · '+esc(r.method)+' · '+fd(ms(r.createdAt))+'</small></span><b>'+esc(RS[r.status]||r.status)+'</b></div>'}).join('')+'</section>';
  return h;
};
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-tp]');if(!b)return;TD.pay.open=b.dataset.tp==='open';TD.pay.err='';TD.refresh()});
document.addEventListener('change',function(e){var i=e.target;if(!i||(i.id!=='tp_plan'&&i.id!=='tp_mo'))return;var pl=document.getElementById('tp_plan').value,mo=parseInt(document.getElementById('tp_mo').value,10)||1;TD.pay.plan=pl;TD.pay.mo=mo;var a=document.getElementById('tp_amt');if(a)a.textContent=(PLP[pl]*mo).toLocaleString('en')+' ج'});
document.addEventListener('submit',function(e){
  if(!e.target||e.target.id!=='tpf')return;e.preventDefault();
  var P=TD.pay,t=TD.tenant;if(!t||P.busy||!TD.rdb)return;
  var plan=document.getElementById('tp_plan').value,mo=parseInt(document.getElementById('tp_mo').value,10)||1,ref=document.getElementById('tp_ref').value.trim(),m=document.getElementById('tp_m').value,er=document.getElementById('tp_err');
  if(ref.length<3){er.textContent='اكتب رقم العملية أو اسم المحوّل.';return}
  P.busy=true;er.textContent='';var u=firebase.auth().currentUser||{};
  TD.rdb.collection('payReqs').add({tid:tid,plan:plan,amount:PLP[plan]*mo,months:mo,method:m,ref:ref,status:'pending',createdAt:firebase.firestore.FieldValue.serverTimestamp(),by:u.email}).then(function(){P.busy=false;P.sent=1;P.mo=1;P.plan=null;P.open=false;P.err='';TD.refresh();P.sent=0}).catch(function(x){P.busy=false;P.err='مقدرناش نبعت الطلب ('+(x.code||x.message)+'). كلم الدعم.';var e2=document.getElementById('tp_err');if(e2)e2.textContent=P.err});
});
TD.stop=function(){try{if(window.TidySlug)window.TidySlug.stop()}catch(e){}try{if(window.TidyPair)window.TidyPair.stop()}catch(e){}if(TD.unsub){TD.unsub();TD.unsub=null}if(TD.unsubPay){TD.unsubPay();TD.unsubPay=null}if(TD.unsubMe){TD.unsubMe();TD.unsubMe=null}TD.isOwner=false;TD.admin=false;TD.ask=0;TD.tenant=null;bar()};
})();
