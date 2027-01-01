/* Thrills - المخزون والصلاحية.
   الموظف (من التابلت) هو اللي بيسجّل استلام الخامات والهدر: يختار اسمه ورقمه السري، يدوس على الخامة، يكتب الكمية ويختار الصلاحية.
   المدير بيشوف الرصيد والصلاحية وكل الحركات (مين سجّل إيه وامتى) ويقدر يصحّح أو يمسح دفعة.
   الكميات بتتخزن بالوحدة الأساسية (جم / مل / حبة). inv_batches: دفعة لكل استلام. inv_moves: سجل ثابت. inv_cfg/main: الحد الأدنى وأيام التنبيه.
   قايمة الخامات للتابلت (من غير أسعار) بتتنسخ تلقائي من المدير في pub/_items. */
(function(){
'use strict';
const T=()=>window.__T;
const U={g:{k:'w',f:1,n:'جرام'},kg:{k:'w',f:1000,n:'كيلو'},ml:{k:'v',f:1,n:'مل'},l:{k:'v',f:1000,n:'لتر'},pc:{k:'p',f:1,n:'حبة'}};
const KU={w:['kg','g'],v:['l','ml'],p:['pc']};
const BASE={w:'جم',v:'مل',p:'حبة'};
const REASONS=['انتهت الصلاحية','وقعت / اتسكبت','جودة مش كويسة','غلط تحضير','أخرى'];
const RDS=[['d0','النهارده',0],['d1','إمبارح',-1],['d2','قبل يومين',-2],['date','تاريخ تاني',null]];
const EXPS=[['none','من غير صلاحية',null],['d3','+٣ أيام',3],['d7','+أسبوع',7],['d14','+أسبوعين',14],['d30','+شهر',30],['date','تاريخ تاني',-1]];
const DEF={alertDays:3};
/* إعدادات القسم (بتتخزّن في inv_cfg/main.set). low: يدوي لكل خامة، أو تلقائي من الاستهلاك الفعلي بين الجردات */
const SETD={low:'manual',cover:7,orderDays:14,alertDays:3,blind:true};
const setg=()=>Object.assign({},SETD,K.cfg&&K.cfg.set||{});
const rateOf=id=>n(K.cfg.rate&&K.cfg.rate[id]);
/* الحد الأدنى الفعّال: اللي حطّه المدير للخامة لو موجود، وإلا (في الوضع التلقائي) معدل الاستهلاك × أيام التغطية */
function minOf(id){const m=n(K.cfg.min&&K.cfg.min[id]);if(m>0)return m;const st=setg();return st.low==='auto'?Math.ceil(rateOf(id)*n(st.cover)):0}
function minSrc(id){const m=n(K.cfg.min&&K.cfg.min[id]);if(m>0)return 'يدوي';return setg().low==='auto'&&rateOf(id)>0?'تلقائي':''}
const K={ings:[],batches:[],moves:null,cfg:{min:{},alert:{},pack:{}},unsubs:[],subUid:null,ok:{i:false,b:false},q:'',f:'all',sel:null,sure:null,kb:null,kUnsub:null,syncSig:''};
const KS={staffId:null,name:'',mode:'recv',q:'',item:null,unit:null,exp:'none',rd:'d0',log:[]};

const AR='٠١٢٣٤٥٦٧٨٩';
const n=v=>{const x=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[٫,]/g,'.'));return isFinite(x)?x:0};
const nf=(x,d)=>Number(x).toLocaleString(window.TLOC,{minimumFractionDigits:0,maximumFractionDigits:d==null?2:d});
const r3=x=>Math.round(x*1000)/1000;
const DAY=864e5;
const tsMs=v=>v&&v.toMillis?v.toMillis():(typeof v==='number'?v:0);
const todayK=()=>T().S.today;
const addK=(k,d)=>T().dkey(new Date(k+'T12:00:00').getTime()+d*DAY);
const dayStart=k=>new Date(k+'T00:00:00').getTime();
const daysTo=exp=>exp?Math.round((dayStart(exp)-dayStart(todayK()))/DAY):null;
function fmtQty(q,kind){
  q=r3(q);
  if(kind==='w'&&Math.abs(q)>=1000)return nf(q/1000,2)+' كجم';
  if(kind==='v'&&Math.abs(q)>=1000)return nf(q/1000,2)+' لتر';
  return nf(q,2)+' '+BASE[kind||'p'];
}
const alertDays=id=>{const a=K.cfg.alert&&K.cfg.alert[id];return a!=null&&a>=0?a:n(setg().alertDays)};

/* ---------- قايمة الخامات: للمدير من ingredients، وللتابلت من pub/_items ---------- */
/* عبوة الاستلام (زجاجة/كيس/علبة): من إعداد المدير، أو من حجم عبوة الشراء المسجّلة في الخامة */
function packFor(g){
  const kind=g.kind||'p';if(kind==='p')return null;
  const c=K.cfg.pack&&K.cfg.pack[g.id];
  if(c&&n(c.s)>0)return {n:c.n||'عبوة',s:n(c.s)};
  const u=U[g.buyUnit];const sz=u&&u.k===kind?n(g.buyQty)*u.f:0;
  return sz>0&&sz!==1000&&sz!==1?{n:'عبوة',s:sz}:null;
}
const tracked=g=>g.stock!==false;/* القديم من غير الحقل = متتبَّع */
const mkItem=(g,pk)=>{return {id:g.id,name:g.name,kind:g.kind||'p',pn:pk?pk.n:'',ps:pk?pk.s:0,mn:minOf(g.id)}};
const itemsAdmin=()=>K.ings.filter(tracked).map(g=>{const pk=packFor(g);return mkItem(g,pk)});
function itemsPub(){const p=T().S.pub&&T().S.pub._items;return p&&Array.isArray(p.items)?p.items:[]}
const items=()=>K.ings.length?itemsAdmin():itemsPub();
const itemOf=id=>items().find(x=>x.id===id)||(()=>{const g=K.ings.find(x=>x.id===id);return g?mkItem(g,null):undefined})();
const nmOf=(id,fb)=>{const g=itemOf(id);return (g&&g.name)||fb||'?'};

/* ---------- حسابات ---------- */
/* دفعات الخامات اللي اتمسحت من "الخامات" أو اتشالت من المخزون ما بتتحسبش ولا بتنبّه (بتفضل محفوظة ولو رجّعت الخامة بترجع) */
const liveIds=()=>{const L=new Set();items().forEach(g=>L.add(g.id));return L};
const openB=()=>{const L=liveIds(),all=(K.kb||K.batches).filter(b=>b.open!==false&&n(b.qtyLeft)>0);return L.size?all.filter(b=>L.has(b.ingId)):all};
const onHand=id=>openB().filter(b=>b.ingId===id).reduce((a,b)=>a+n(b.qtyLeft),0);
function nearest(id){return openB().filter(b=>b.ingId===id&&b.exp).sort((a,b)=>a.exp<b.exp?-1:1)[0]||null}
function state(id){
  const have=onHand(id),mn=minOf(id),nb=nearest(id),d=nb?daysTo(nb.exp):null;
  return {have,min:mn,low:mn>0&&have<mn,nb,d,expired:d!=null&&d<0,soon:d!=null&&d>=0&&d<=alertDays(id)};
}
function summary(){
  let low=0,soon=0,expired=0,counted=0;
  items().forEach(g=>{const s=state(g.id);if(s.have>0)counted++;if(s.low)low++});
  openB().forEach(b=>{if(!b.exp)return;const d=daysTo(b.exp);if(d<0)expired++;else if(d<=alertDays(b.ingId))soon++});
  return {items:items().length,counted,low,soon,expired};
}
/* للرئيسية: عدد اللي محتاج انتباه (الباتشات المنتهية وتحت الحد الأدنى) */
function attention(){const s=summary();return {low:s.low,soon:s.soon,expired:s.expired,total:s.low+s.soon+s.expired}}

/* للرئيسية: قيمة الدفعات المنتهية واللي قربت تنتهي بالجنيه (كمية الدفعة × سعر شراء الخامة، نفس تسعير تقرير الهدر) */
function homeVals(){
  let expN=0,expVal=0,soonN=0,soonVal=0;const miss=new Set();
  openB().forEach(b=>{if(!b.exp)return;const d=daysTo(b.exp),p=perBase(b.ingId),v=n(b.qtyLeft)*p;
    if(d<0){expN++;expVal+=v}else if(d<=alertDays(b.ingId)){soonN++;soonVal+=v}else return;
    if(p<=0)miss.add(b.ingId)});
  return {expN,expVal,soonN,soonVal,noPrice:miss.size};
}
/* قيمة حركات الهدر (qty × سعر الخامة). الخامة من غير سعر قيمتها صفر وبتتعدّ في noPrice */
function wasteValue(rows){
  let v=0,c=0;const miss=new Set();
  (rows||[]).forEach(x=>{const p=perBase(x.ingId);if(p<=0)miss.add(x.ingId);v+=n(x.qty)*p;c++});
  return {v,c,noPrice:miss.size};
}

/* ---------- بيانات المدير ---------- */
function sub(){
  const t=T(),S=t.S;const u=S.fbUser&&S.fbUser.uid;if(!S.db||!u||K.subUid===u)return;
  K.unsubs.forEach(f=>{try{f()}catch(e){}});K.unsubs=[];K.subUid=u;K.ok={i:false,b:false};
  const fail=()=>{if(K.failShown)return;K.failShown=true;t.toast('مقدرتش أحمّل المخزون. جرّب تاني')};
  K.unsubs.push(S.db.collection('ingredients').onSnapshot(q=>{K.ings=t.mapDocs(q).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar',{numeric:true}));K.ok.i=true;syncItems();refresh()},()=>{K.ok.i=true;fail();refresh()}));
  K.unsubs.push(S.db.collection('inv_batches').where('open','==',true).onSnapshot(q=>{K.batches=t.mapDocs(q);K.ok.b=true;refresh()},()=>{K.ok.b=true;fail();refresh()}));
  K.unsubs.push(S.db.doc('inv_cfg/main').onSnapshot(s=>{const d=s.exists?s.data():{};K.cfg={min:d.min||{},alert:d.alert||{},pack:d.pack||{},sup:d.sup||{},set:d.set||{},rate:d.rate||{}};syncItems();refresh()},()=>{}));
}
function clear(){
  K.unsubs.forEach(f=>{try{f()}catch(e){}});K.unsubs=[];K.subUid=null;K.ings=[];K.batches=[];K.moves=null;K.cfg={min:{},alert:{},pack:{},sup:{},set:{},rate:{}};K.ok={i:false,b:false};K.syncSig='';
  kClose(true);
}
/* بيحدّث قايمة الخامات اللي بتظهر للتابلت (اسم + نوع بس) لو اتغيّرت */
function syncItems(){
  const t=T(),S=t.S;if(!S.isAdmin||!K.ings.length)return;
  const list=itemsAdmin(),sig=JSON.stringify(list);if(sig===K.syncSig)return;
  const cur=itemsPub();if(JSON.stringify(cur)===sig){K.syncSig=sig;return}
  K.syncSig=sig;
  S.db.doc('pub/_items').set({items:list,upd:Date.now()}).catch(()=>{K.syncSig=''});
}
function refresh(){
  const t=T();if(!t)return;const {S,$}=t;
  if(S.view!=='admin'||!$('#abody'))return;
  if(['stock','expiry','moves','home','count','po'].indexOf(S.tab)<0)return;
  if(S.tab==='count'||S.tab==='po'){if($('#abody .cloading')&&K.ok.i&&K.ok.b)$('#abody').innerHTML=tab(S.tab);return}
  if($('#abody .cloading')&&K.ok.i&&K.ok.b){$('#abody').innerHTML=tab(S.tab);return}
  fill();
}
function fill(){
  const {S,$}=T();
  if(S.tab==='stock'){const el=$('#stk-list');if(el)el.innerHTML=list();const tp=$('#stk-top');if(tp)tp.innerHTML=top();const as=$('#stk-aside');if(as)as.innerHTML=asideHtml()}
  else if(S.tab==='expiry'){const el=$('#abody');if(el&&!document.querySelector('#modal .sheet'))el.innerHTML=tabExpiry()}
  else if(S.tab==='home'&&window.ThrillsHome)window.ThrillsHome.refresh()
}
function ensure(){sub();return K.ok.i&&K.ok.b}

/* رقم كبير في خانة ضيقة: نصغّر الخط بدل ما الرقم يتقص */
const fitSt=t=>{const l=String(t).length;return l>=11?' style="font-size:.7rem"':l>=10?' style="font-size:.8rem"':l>=8?' style="font-size:.95rem"':l>=6?' style="font-size:1.15rem"':l>=5?' style="font-size:1.5rem"':''};
/* ---------- شاشات المدير ---------- */
function top(){
  const s=summary();
  const tl=(cls,f,n,txt)=>'<button type="button" class="stat '+cls+'" data-sk="f" data-f="'+f+'" aria-pressed="'+(K.f===f&&f!=='all')+'"><b class="num">'+n+'</b><span>'+txt+'</span></button>';
  return (window.TidyChart?TidyChart.btn('stk'):'')+'<div class="tiles">'+tl('','have',s.counted,'خامة موجودة في المخزون')+tl(s.low?'warn':'ok','low',s.low,'تحت الحد الأدنى')+tl(s.soon?'warn':'ok','exp',s.soon,'قربت تنتهي')+tl(s.expired?'bad':'ok','exp',s.expired,'منتهية')+'</div>'+
    priceNote(items().filter(g=>onHand(g.id)>0).map(g=>g.id),'الهدر والجرد وأوامر الشراء');
}
function expPill(s){
  if(!s.nb)return '';const {esc}=T();
  if(s.expired)return '<span class="pill bad">منتهية من '+nf(-s.d,0)+' يوم</span>';
  if(s.soon)return '<span class="pill warn">تنتهي '+(s.d===0?'النهارده':'بعد '+nf(s.d,0)+' يوم')+'</span>';
  return '<span class="pill">أقرب صلاحية '+esc(s.nb.exp)+'</span>';
}
function lvl(s){
  if(!(s.min>0))return '';
  const p=Math.max(0,Math.min(100,Math.round(s.have/(s.min*2)*100))),c=s.low?'bad':(s.have<s.min*1.25?'warn':'ok');
  return '<div class="lvl" aria-hidden="true"><i class="'+c+'" style="width:'+p+'%"></i></div>';
}
/* العمود الجانبي في تبويب المخزون: محتاجة طلبية + أقرب صلاحيات */
function asideHtml(){
  const {esc}=T();
  const low=items().map(g=>({g,s:state(g.id)})).filter(x=>x.s.low).sort((a,b)=>(b.s.min-b.s.have)-(a.s.min-a.s.have));
  const ex=items().map(g=>({g,s:state(g.id)})).filter(x=>x.s.nb&&(x.s.soon||x.s.expired)).sort((a,b)=>a.s.d-b.s.d);
  let h='';
  if(low.length)h+='<section class="stk-ord"><h3>محتاجة طلبية</h3>'+low.slice(0,4).map(x=>'<div class="stk-r"><span>'+esc(x.g.name)+'</span><b>'+fmtQty(x.s.min-x.s.have,x.g.kind)+' ناقص</b></div>').join('')+
    (low.length>4?'<small>و '+(low.length-4)+' خامة كمان</small>':'')+'<button class="btn" data-sk="po-from-stock">اعمل أمر شراء</button></section>';
  if(ex.length)h+='<section class="stk-exp"><div class="stk-eh"><h3>الصلاحية</h3><button class="chip" data-sk="goexp">الكل</button></div>'+
    ex.slice(0,4).map(x=>'<div class="stk-r"><b>'+esc(x.g.name)+'</b>'+expPill(x.s)+'</div>').join('')+'</section>';
  return h;
}
function list(){
  const {esc}=T();const q=T().norm(K.q);
  const rows=items().filter(g=>(!q||T().norm(g.name).includes(q))).map(g=>({g,s:state(g.id)}))
    .filter(x=>K.f==='all'?true:K.f==='low'?x.s.low:K.f==='exp'?(x.s.soon||x.s.expired):x.s.have>0);
  if(!rows.length)return '<div class="empty">'+(items().length?'مفيش خامة بالشكل ده':'لسه مفيش خامات في المخزون. ضيف خامة جديدة، أو املا ملف Excel بالخامات من زرار "ملفات Excel جاهزة" فوق، أو اختار من خامات الوصفات.')+'</div>';
  if(K.sel)window.__stkRows=rows.map(x=>x.g.id);
  return rows.map(({g,s})=>'<article class="item'+(K.sel&&K.sel.has(g.id)?' on':'')+'" data-sk="'+(K.sel?'spick':'open')+'" data-id="'+esc(g.id)+'" role="button" tabindex="0"'+(K.sel?' aria-pressed="'+K.sel.has(g.id)+'"':'')+'><div class="who">'+(K.sel?'<span class="av" aria-hidden="true">'+(K.sel.has(g.id)?'✓':'○')+'</span>':'')+'<span class="av">'+esc(Array.from(g.name)[0]||'؟')+'</span><div><b>'+esc(g.name)+'</b>'+
    '<small>'+(s.min>0?'الحد الأدنى '+fmtQty(s.min,g.kind):'من غير حد أدنى')+'</small>'+lvl(s)+'</div></div>'+
    '<div class="st"><b class="num">'+fmtQty(s.have,g.kind)+'</b>'+(s.low?'<span class="pill warn">ناقص</span>':'')+(s.have<=0&&!s.low?'<span class="pill">فاضي</span>':'')+expPill(s)+'</div></article>').join('');
}
function tab(name){
  sub();if(!(K.ok.i&&K.ok.b))return '<div class="empty cloading">جاري التحميل...</div>';
  return name==='expiry'?tabExpiry():name==='moves'?tabMoves():name==='count'?tabCount():name==='po'?tabPO():tabStock();
}
function tabStock(){
  const {esc}=T();
  return '<div class="stk-g"><div id="stk-top">'+top()+'</div><div id="stk-aside">'+asideHtml()+'</div>'+
    '<details class="tip"><summary>معلومة عن الصفحة</summary><p>قايمة المخزون منفصلة عن مكونات الوصفات: الخامة بتظهر هنا لما تضيفها أو تعلّم عليها. التسجيل بيعمله الموظف من التابلت (زرار "استلام خامات"). هنا بتتابع الرصيد والحركات وتصحّح لو حصلت غلطة.</p></details>'+
    setupCard()+(brsOf().length>1?'<div class="muted" style="font-size:.9rem">الرصيد ده للمحل كله، مش لكل فرع لوحده.</div>':'')+
    stkTools()+'<div id="stk-sel">'+selBar()+'</div>'+
    '<label class="search" style="max-width:none"><input id="stk-q" class="inp" type="search" autocomplete="off" placeholder="دوّر على خامة" value="'+esc(K.q)+'"></label>'+
    '<div class="chips">'+[['all','الكل'],['have','الموجود'],['low','ناقص'],['exp','صلاحية']].map(c=>'<button class="chip" data-sk="f" data-f="'+c[0]+'" aria-pressed="'+(K.f===c[0])+'">'+c[1]+'</button>').join('')+'</div>'+
    '<div class="list" id="stk-list">'+list()+'</div></div>';
}
function tabExpiry(){
  const {esc}=T();
  const bs=openB().filter(b=>b.exp).map(b=>({b,d:daysTo(b.exp)})).sort((a,c)=>a.d-c.d);
  const grp=(title,arr,cls)=>arr.length?'<section class="sec"><h3>'+title+' ('+arr.length+')</h3><div class="list">'+arr.map(({b,d})=>{
    const g=itemOf(b.ingId)||{kind:'p'};
    return '<article class="item"><div class="who"><div><b>'+esc(nmOf(b.ingId,b.name))+'</b><small>'+fmtQty(n(b.qtyLeft),g.kind)+' · استلام '+esc(b.recv||'')+(b.byName?' · '+esc(b.byName):'')+'</small></div></div>'+
      '<div class="st"><span class="pill '+cls+'">'+(d<0?'منتهية من '+nf(-d,0)+' يوم':d===0?'تنتهي النهارده':'بعد '+nf(d,0)+' يوم')+'</span><small>'+esc(b.exp)+'</small>'+
      (d<0?'<button class="btn sm bad" data-sk="discard" data-id="'+esc(b.id)+'">اعتبرها هدر</button>':'')+'</div></article>'}).join('')+'</div></section>':'';
  const exp=bs.filter(x=>x.d<0),soon=bs.filter(x=>x.d>=0&&x.d<=alertDays(x.b.ingId)),later=bs.filter(x=>x.d>alertDays(x.b.ingId)).slice(0,30);
  return '<div id="stk-top">'+top()+'</div>'+exPanel()+
    (bs.length?grp('منتهية',exp,'bad')+grp('قربت تنتهي',soon,'warn')+grp('لسه كويسة',later,''):'<div class="empty">مفيش دفعات بتاريخ صلاحية لسه. أول ما الموظف يسجّل استلام بتاريخ انتهاء هتظهر هنا.</div>')+
    '<small class="muted">الحد الأدنى وأيام التنبيه بتتظبط من تفاصيل كل خامة في تبويب "المخزون".</small>';
}
const MT={recv:['استلام','ok'],waste:['هدر','bad'],adjust:['تصحيح','warn'],undo:['تراجع',''],used:['استُخدمت قبل الانتهاء','ok']};
function loadMoves(){
  const t=T();if(K.moves!==null)return;K.moves=[];
  t.S.db.collection('inv_moves').orderBy('ts','desc').limit(80).get().then(q=>{K.moves=t.mapDocs(q);if(t.S.view==='admin'&&t.S.tab==='moves')t.$('#abody').innerHTML=tabMoves()}).catch(()=>{K.moves=[];t.toast('مقدرتش أحمّل الحركات')});
}
function tabMoves(){
  const {esc,fmtT,fmtDate,dkey}=T();loadMoves();
  const mv=K.moves||[];
  const row=m=>{const g=itemOf(m.ingId)||{kind:'p'};const ty=MT[m.type]||[m.type,''];const t=tsMs(m.ts);
    return '<article class="item"><div class="who" style="flex:1 1 220px"><div><b>'+esc(nmOf(m.ingId,m.name))+'</b><small>'+esc(m.byName||'—')+(t?' · '+esc(fmtDate(dkey(t)))+' '+esc(fmtT(t)):'')+(m.reason?' · '+esc(m.reason):'')+'</small></div></div>'+
      '<div class="st"><span class="pill '+ty[1]+'">'+ty[0]+'</span><b class="num">'+fmtQty(n(m.qty),g.kind)+'</b>'+(m.exp?'<small>ينتهي '+esc(m.exp)+'</small>':'')+'</div></article>'};
  return '<details class="tip"><summary>معلومة عن الصفحة</summary><p>آخر 80 حركة. كل حركة متسجّلة باسم اللي عملها ووقتها، ومحدش يقدر يعدّلها أو يمسحها.</p></details>'+
    '<div class="list">'+(mv.length?mv.map(row).join(''):'<div class="empty">'+(K.moves===null?'بيحمّل…':'مفيش حركات لسه.')+'</div>')+'</div>';
}

/* ---------- نوافذ المدير ---------- */
const ingOpts=sel=>items().map(g=>'<option value="'+T().esc(g.id)+'"'+(g.id===sel?' selected':'')+'>'+T().esc(g.name)+'</option>').join('');
const unitOpts=kind=>KU[kind||'p'].map(u=>'<option value="'+u+'">'+U[u].n+'</option>').join('');
function recvModal(pre){
  const {openModal}=T();
  if(!items().length){T().toast('ضيف الخامات الأول من قسم "الخامات"');return}
  const first=itemOf(pre)||items()[0];
  openModal('<h2>استلام بضاعة</h2>'+
    '<label class="f">الخامة<select id="sk-ing" class="inp">'+ingOpts(first.id)+'</select></label>'+
    '<div class="row2"><label class="f">الكمية<input id="sk-qty" class="inp num" type="number" inputmode="decimal" min="0" step="any" autocomplete="off"></label>'+
    '<label class="f">الوحدة<select id="sk-unit" class="inp">'+unitOpts(first.kind)+'</select></label></div>'+
    '<label class="f">تاريخ الاستلام <small>(لو نسيت تسجّل امبارح مثلاً، اختار اليوم الصح)</small><input id="sk-rd" class="inp" type="date" value="'+todayK()+'" max="'+todayK()+'"></label>'+
    '<label class="f">تاريخ الانتهاء <small>(سيبه فاضي لو مالوش صلاحية)</small><input id="sk-exp" class="inp" type="date"></label>'+
    '<div class="err" id="sk-err"></div><div class="actions"><button class="btn pri" data-sk="recvsave">حفظ الاستلام</button><button class="btn" data-act="close">إلغاء</button></div>');
}
function wasteModal(pre){
  const {openModal}=T();
  const have=items().filter(g=>onHand(g.id)>0);
  if(!have.length){T().toast('مفيش رصيد في المخزون لتسجيل هدر');return}
  const first=have.find(g=>g.id===pre)||have[0];
  openModal('<h2>تسجيل هدر</h2>'+
    '<label class="f">الخامة<select id="sk-ing" class="inp">'+have.map(g=>'<option value="'+T().esc(g.id)+'"'+(g.id===first.id?' selected':'')+'>'+T().esc(g.name)+'</option>').join('')+'</select></label>'+
    '<div class="row2"><label class="f">الكمية<input id="sk-qty" class="inp num" type="number" inputmode="decimal" min="0" step="any" autocomplete="off"></label>'+
    '<label class="f">الوحدة<select id="sk-unit" class="inp">'+unitOpts(first.kind)+'</select></label></div>'+
    '<label class="f">السبب<select id="sk-rs" class="inp">'+REASONS.map(r=>'<option>'+r+'</option>').join('')+'</select></label>'+
    '<small class="muted" id="sk-have"></small><div class="err" id="sk-err"></div>'+
    '<div class="actions"><button class="btn pri" data-sk="wastesave">سجّل الهدر</button><button class="btn" data-act="close">إلغاء</button></div>');
  haveHint();
}
function haveHint(){
  const {$}=T();const el=$('#sk-have'),sel=$('#sk-ing');if(!el||!sel)return;const g=itemOf(sel.value);if(g)el.textContent='الموجود: '+fmtQty(onHand(g.id),g.kind);
}
function itemModal(id){
  const {openModal,esc,fmtT,fmtDate,dkey}=T();const g=itemOf(id);if(!g)return;
  const s=state(id),bs=openB().filter(b=>b.ingId===id).sort((a,b)=>(a.exp||'9999')<(b.exp||'9999')?-1:1);
  const mnU=g.kind==='w'?'kg':g.kind==='v'?'l':'pc',mnv=s.min>0?r3(s.min/U[mnU].f):'',pk0=(K.cfg.pack&&K.cfg.pack[id])||(g.ps>0?{s:g.ps,n:g.pn}:null);
  openModal('<h2>'+esc(g.name)+'</h2><p style="margin:0">الموجود: <b class="num">'+fmtQty(s.have,g.kind)+'</b></p>'+
    (bs.length?'<div class="list">'+bs.map(b=>{const t=tsMs(b.ts);return '<article class="item"><div class="who"><div><b class="num">'+fmtQty(n(b.qtyLeft),g.kind)+'</b><small>'+esc(b.recv||'')+(b.byName?' · '+esc(b.byName):'')+(t?' '+esc(fmtT(t)):'')+'</small></div></div><div class="st">'+(b.exp?'<span class="pill '+(daysTo(b.exp)<0?'bad':daysTo(b.exp)<=alertDays(id)?'warn':'')+'">'+esc(b.exp)+'</span>':'<span class="pill">من غير صلاحية</span>')+
      '<button class="btn sm" data-sk="fix" data-id="'+esc(b.id)+'">صحّح</button></div></article>'}).join('')+'</div>':'<div class="empty">مفيش دفعات.</div>')+
    '<div class="row2"><label class="f">الحد الأدنى ('+U[mnU].n+')<input id="sk-min" class="inp num" type="number" inputmode="decimal" min="0" step="any" value="'+(n(K.cfg.min&&K.cfg.min[id])>0?esc(r3(n(K.cfg.min[id])/U[mnU].f)):'')+'" placeholder="'+(minSrc(id)==='تلقائي'?'تلقائي: '+esc(r3(minOf(id)/U[mnU].f)):'')+'"><small class="muted">'+(minSrc(id)==='تلقائي'?'بيتحسب من استهلاكك ('+esc(r3(rateOf(id)*86400000/86400000/U[mnU].f))+' '+U[mnU].n+' في اليوم). اكتب رقم لو عايز تحدده بنفسك.':'سيبه فاضي لو مش عايز تنبيه نقص.')+'</small></label>'+
    '<label class="f">نبّهني قبل الانتهاء بـ (يوم)<input id="sk-al" class="inp num" type="number" inputmode="numeric" min="0" step="1" value="'+esc(alertDays(id))+'"></label></div>'+
    (g.kind==='w'||g.kind==='v'?'<div class="f" style="gap:6px"><span>عبوة الاستلام <small class="muted">(اللي الموظف بيعدّها: زجاجة / كيس / علبة)</small></span><div class="row2"><input id="sk-pn" class="inp" autocomplete="off" placeholder="الاسم (زجاجة)" value="'+esc((K.cfg.pack&&K.cfg.pack[id]&&K.cfg.pack[id].n)||(g.pn||''))+'">'+
      '<div class="row2"><input id="sk-ps" class="inp num" type="number" inputmode="decimal" min="0" step="any" placeholder="حجمها" value="'+(pk0?esc(r3(pk0.s/U[mnU].f)):'')+'"><select class="inp" disabled><option>'+U[mnU].n+'</option></select></div></div><small class="muted">سيبها فاضية لو مفيش عبوة معيّنة.</small></div>':'')+
    '<div class="err" id="sk-err"></div><div class="actions"><button class="btn pri" data-sk="cfgsave" data-id="'+esc(id)+'">حفظ</button><button class="btn" data-act="close">إغلاق</button><button class="btn bad sm" data-sk="i-sel" data-id="'+esc(id)+'" style="margin-inline-start:auto">شيل / احذف</button></div>');
}
function fixModal(batchId){
  const {openModal,esc}=T();const b=openB().find(x=>x.id===batchId);if(!b)return;const g=itemOf(b.ingId)||{kind:'p'};
  const u=g.kind==='w'?'kg':g.kind==='v'?'l':'pc';
  openModal('<h2>تصحيح دفعة '+esc(nmOf(b.ingId,b.name))+'</h2><p style="margin:0" class="muted">الكمية الحالية: '+fmtQty(n(b.qtyLeft),g.kind)+'. اكتب الكمية الصح، أو امسح الدفعة لو اتسجّلت بالغلط.</p>'+
    '<label class="f">الكمية الصح ('+U[u].n+')<input id="sk-fixq" class="inp num" type="number" inputmode="decimal" min="0" step="any" value="'+r3(n(b.qtyLeft)/U[u].f)+'"></label>'+
    '<div class="err" id="sk-err"></div><div class="actions"><button class="btn pri" data-sk="fixsave" data-id="'+esc(batchId)+'" data-u="'+u+'">حفظ التصحيح</button><button class="btn bad" data-sk="fixdel" data-id="'+esc(batchId)+'">مسح الدفعة</button><button class="btn" data-act="close">إلغاء</button></div>');
}

/* ---------- كتابة (مشتركة بين المدير والتابلت) ---------- */
const who=()=>{const t=T(),S=t.S;if(KS.staffId&&S.view!=='admin')return {byId:KS.staffId,byName:KS.name};return {byId:'admin',byName:'المدير'}};
async function doRecv(g,qty,exp,w,rd){
  const t=T();const {S,wr,uid}=t;rd=rd||todayK();
  const bid=uid('b'),ts=firebase.firestore.FieldValue.serverTimestamp(),b=S.db.batch();
  b.set(S.db.doc('inv_batches/'+bid),{ingId:g.id,name:g.name,qty:r3(qty),qtyLeft:r3(qty),open:true,recv:rd,exp:exp||null,byId:w.byId,byName:w.byName,ts});
  b.set(S.db.doc('inv_moves/'+uid('m')),Object.assign({type:'recv',ingId:g.id,name:g.name,qty:r3(qty),batchId:bid,date:rd,exp:exp||null,byId:w.byId,byName:w.byName,ts}));
  const ok=await wr(()=>b.commit());return ok?bid:null;
}
/* بيصرف من الأقدم صلاحية الأول (FEFO) */
function plan(id,qty){
  const bs=openB().filter(b=>b.ingId===id).sort((a,b)=>((a.exp||'9999')<(b.exp||'9999')?-1:(a.exp||'9999')>(b.exp||'9999')?1:(a.recv<b.recv?-1:1)));
  let left=qty;const out=[];
  for(const b of bs){if(left<=0)break;const take=Math.min(left,n(b.qtyLeft));if(take<=0)continue;out.push({b,take});left=r3(left-take)}
  return {out,short:left>0?left:0};
}
async function writeOff(g,qty,reason,w){
  const t=T();const {S,wr,uid}=t;const p=plan(g.id,qty);
  if(p.short>0)return {ok:false,short:p.short};
  const b=S.db.batch(),ts=firebase.firestore.FieldValue.serverTimestamp();
  p.out.forEach(({b:bt,take})=>{const left=r3(n(bt.qtyLeft)-take);b.update(S.db.doc('inv_batches/'+bt.id),{qtyLeft:left,open:left>0})});
  b.set(S.db.doc('inv_moves/'+uid('m')),{type:'waste',ingId:g.id,name:g.name,qty:r3(qty),reason,date:todayK(),byId:w.byId,byName:w.byName,ts});
  return {ok:await wr(()=>b.commit())};
}

/* ================= الجرد، تقرير الهدر، وأوامر الشراء (المدير) ================= */
const CT={on:false,vals:{},q:'',counts:null,wm:'',waste:null,wLoading:false};
const PO={list:null,d:null,busy:false};
const dispU=k=>k==='w'?{n:'كجم',f:1000}:k==='v'?{n:'لتر',f:1000}:{n:'حبة',f:1};
const ingOf=id=>K.ings.find(g=>g.id===id);
function perBase(id){const g=ingOf(id);if(!g)return 0;const u=U[g.buyUnit];const q=u?n(g.buyQty)*u.f:0;return q>0?n(g.buyPrice)/q:0}
const egp=x=>nf(Math.round(x*100)/100,2)+' ج';
function redrawTab(name){const {S,$}=T();if(S.view==='admin'&&S.tab===name&&$('#abody')&&!document.querySelector('#modal .sheet'))$('#abody').innerHTML=name==='count'?tabCount():tabPO()}
const curMonth=()=>todayK().slice(0,7);
const monthRange=m=>{const p=m.split('-').map(Number);return [m+'-01',m+'-'+String(new Date(p[0],p[1],0).getDate()).padStart(2,'0')]};
const shiftMonth=(m,d)=>{const p=m.split('-').map(Number);const x=new Date(p[0],p[1]-1+d,1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')};
const monthLabel=m=>{const p=m.split('-').map(Number);return new Date(p[0],p[1]-1,1).toLocaleDateString(window.TLOC,{month:'long',year:'numeric'})};

function loadCounts(){
  const t=T();if(CT.counts!==null)return;CT.counts=[];
  t.S.db.collection('inv_counts').orderBy('ts','desc').limit(12).get().then(q=>{CT.counts=t.mapDocs(q);redrawTab('count')}).catch(()=>{CT.counts=[]});
}
function loadWaste(){
  const t=T();if(!CT.wm)CT.wm=curMonth();const m=CT.wm;
  if(CT.waste&&CT.waste.month===m||CT.wLoading)return;CT.wLoading=true;const [a,b]=monthRange(m);
  t.S.db.collection('inv_moves').where('date','>=',a).where('date','<=',b).get().then(q=>{
    CT.waste={month:m,rows:t.mapDocs(q).filter(x=>x.type==='waste')};CT.wLoading=false;redrawTab('count');
  }).catch(()=>{CT.waste={month:m,rows:[]};CT.wLoading=false});
}
function wasteReport(){
  const {esc,monthStepper}=T();loadWaste();const m=CT.wm||curMonth();
  const head='<div class="ctrl stp-row">'+monthStepper(m,monthLabel(m),'data-sk="wm-prev"','data-sk="wm-next"','data-sk="wm-pick"')+'</div>';
  if(!CT.waste||CT.waste.month!==m)return '<section class="sec"><h3>تقرير الهدر</h3>'+head+'<div class="empty">بيحمّل…</div></section>';
  const rows=CT.waste.rows,byR={},byI={};let tot=0;
  rows.forEach(x=>{const v=n(x.qty)*perBase(x.ingId);tot+=v;const r=x.reason||'أخرى';(byR[r]=byR[r]||{v:0,c:0});byR[r].v+=v;byR[r].c++;const k=x.ingId;(byI[k]=byI[k]||{name:x.name||'?',v:0,q:0,kind:(itemOf(k)||{}).kind||'p'});byI[k].v+=v;byI[k].q+=n(x.qty)});
  const rs=Object.keys(byR).sort((a,b)=>byR[b].v-byR[a].v),is=Object.keys(byI).sort((a,b)=>byI[b].v-byI[a].v).slice(0,6);
  const row=(l,v)=>'<div class="sr"><span>'+l+'</span><b class="num">'+v+'</b></div>';
  return '<section class="sec"><h3>تقرير الهدر</h3>'+head+
    (window.TidyChart&&rows.length?TidyChart.btn('waste'):'')+'<div class="tiles"><div class="stat '+(tot>0?'bad':'ok')+'"><b class="num">'+nf(Math.round(tot))+'</b><span>قيمة الهدر (ج)</span></div><div class="stat"><b class="num">'+rows.length+'</b><span>عدد مرات الهدر</span></div></div>'+
    (rows.length?'<h4 style="margin:10px 0 4px">حسب السبب</h4>'+rs.map(r=>row(esc(r)+' <small class="muted">('+byR[r].c+')</small>',egp(byR[r].v))).join('')+
      '<h4 style="margin:10px 0 4px">أكتر خامات اتهدرت</h4>'+is.map(k=>row(esc(byI[k].name)+' <small class="muted">'+fmtQty(byI[k].q,byI[k].kind)+'</small>',egp(byI[k].v))).join('')+
      '<small class="muted">القيمة = الكمية × سعر شراء الخامة المسجّل في "الخامات".</small>'+priceNote(Object.keys(byI),'تقرير الهدر'):'<div class="muted">مفيش هدر متسجّل في الشهر ده.</div>')+'</section>';
}
/* رسوم بيانية للمخزون والهدر والاستخدام (قابلة للتنزيل كصورة) */
if(window.TidyChart){
  const shop=()=>(T().S.cfg&&T().S.cfg.shopName)||'';
  TidyChart.reg('stk',function(){
    const PL=TidyChart.B,s=summary(),its=items();if(!its.length)return null;
    const ok=Math.max(0,s.counted-s.low);
    const lowL=its.map(g=>({g,s:state(g.id)})).filter(x=>x.s.low&&x.s.min>0).map(x=>({l:nmOf(x.g.id,x.g.name),v:Math.round(x.s.have/x.s.min*100),c:PL.coral})).sort((a,b)=>a.v-b.v).slice(0,12);
    return {title:'حالة المخزون',sub:s.counted+' خامة في المخزون',shop:shop(),file:'stock',kinds:[
      {id:'status',label:'حالة الخامات',type:'donut',total:String(s.counted),totalLabel:'خامة في المخزون',data:[{l:'تمام',v:ok,c:PL.mint},{l:'تحت الحد الأدنى',v:s.low,c:PL.coral}],fmt:v=>String(Math.round(v))},
      {id:'attn',label:'محتاج انتباه',type:'hbar',data:[{l:'تحت الحد الأدنى',v:s.low,c:PL.coral},{l:'قربت تنتهي',v:s.soon,c:PL.yellow},{l:'منتهية',v:s.expired,c:PL.lav}],fmt:v=>String(Math.round(v))},
      {id:'low',label:'الأقل من الحد',type:'hbar',data:lowL,fmt:v=>v+'٪',note:'الموجود كنسبة من الحد الأدنى (كل ما قلّت النسبة، الخامة أقرب تخلص).'}
    ]};
  });
  TidyChart.reg('waste',function(){
    const PL=TidyChart.B;if(!CT.waste||!CT.waste.rows)return null;const m=CT.wm||curMonth();
    const byR={},byI={};let tot=0;
    CT.waste.rows.forEach(x=>{const v=n(x.qty)*perBase(x.ingId);tot+=v;const r=x.reason||'أخرى';byR[r]=(byR[r]||0)+v;const k=x.ingId;(byI[k]=byI[k]||{l:x.name||'?',v:0}).v+=v});
    const fm=v=>nf(Math.round(v))+' ج';
    return {title:'الهدر · '+monthLabel(m),sub:'قيمة الهدر '+egp(tot),shop:shop(),file:'waste-'+m,kinds:[
      {id:'reason',label:'حسب السبب',type:'donut',total:nf(Math.round(tot)),totalLabel:'جنيه هدر',data:Object.keys(byR).sort((a,b)=>byR[b]-byR[a]).slice(0,8).map(r=>({l:r,v:byR[r]})),fmt:fm},
      {id:'items',label:'أكتر خامات اتهدرت',type:'hbar',data:Object.keys(byI).map(k=>({l:nmOf(k,byI[k].l),v:byI[k].v,c:PL.coral})).sort((a,b)=>b.v-a.v).slice(0,12),fmt:fm,note:'القيمة = الكمية × سعر شراء الخامة المسجّل.'}
    ]};
  });
  TidyChart.reg('usage',function(){
    const cs=ctSorted(),U2=CT.usage;if(cs.length<2||!U2||U2.key!==cs[1].id+'>'+cs[0].id)return null;
    const am={};(U2.A.lines||[]).forEach(l=>am[l.id]=l);const out=[];
    (U2.B.lines||[]).forEach(l=>{const a=am[l.id];if(!a)return;const recv=U2.rows.filter(m=>m.ingId===l.id&&m.type==='recv').reduce((x,m)=>x+n(m.qty),0);const use=r3(n(a.cnt)+recv-n(l.cnt)),pb=perBase(l.id);out.push({l:nmOf(l.id,l.name),v:use*pb})});
    const fm=v=>nf(Math.round(v))+' ج',tot=out.reduce((a,o)=>a+o.v,0);
    return {title:'الاستخدام الفعلي بين جردين',sub:'قيمة المستخدم '+fm(tot),shop:shop(),file:'usage',kinds:[
      {id:'items',label:'أعلى الخامات استخدامًا',type:'hbar',data:out.filter(o=>o.v>0).sort((a,b)=>b.v-a.v).slice(0,12),fmt:fm,note:'جرد قبل + استلام − جرد بعد، بسعر شراء الخامة.'}
    ]};
  });
}
/* ---- الاستخدام الفعلي بين جردين: جرد قبل + استلام - جرد بعد (وفيه كام منه هدر متسجّل) ---- */
const ms=x=>x&&x.toMillis?x.toMillis():(x&&x.seconds?x.seconds*1000:0);
const ctSorted=()=>(CT.counts||[]).slice().sort((a,b)=>(ms(b.ts)-ms(a.ts))||String(b.date).localeCompare(String(a.date)));
function usageLoad(){
  const t=T(),cs=ctSorted();if(cs.length<2||CT.uLoading)return;
  const B=cs[0],A=cs[1],key=A.id+'>'+B.id;if(CT.usage&&CT.usage.key===key)return;CT.uLoading=true;
  t.S.db.collection('inv_moves').where('date','>=',A.date).where('date','<=',B.date).get().then(q=>{
    const ta=ms(A.ts),tb=ms(B.ts);
    const rows=t.mapDocs(q).filter(m=>{const tm=ms(m.ts);return ta&&tb&&tm?(tm>ta&&tm<=tb):(m.date>A.date&&m.date<=B.date)});
    CT.usage={key,A,B,rows};CT.uLoading=false;redrawTab('count');
  }).catch(()=>{CT.usage={key,A,B,rows:[]};CT.uLoading=false});
}
function usageReport(){
  const {esc,fmtDate}=T();const cs=ctSorted();
  if(cs.length<2)return '<section class="sec"><h3>الاستخدام الفعلي بين جردين</h3><div class="empty">محتاج جردين على الأقل. بعد الجرد الجاي هيظهر هنا اللي اتستخدم فعلاً بين الجردين.</div></section>';
  usageLoad();const U2=CT.usage;
  const head='<h3>الاستخدام الفعلي بين جردين</h3><small class="muted">من '+esc(fmtDate(cs[1].date))+' إلى '+esc(fmtDate(cs[0].date))+'</small>';
  if(!U2||U2.key!==cs[1].id+'>'+cs[0].id)return '<section class="sec">'+head+'<div class="empty">بيحمّل…</div></section>';
  const {A,B,rows}=U2;const am={};(A.lines||[]).forEach(l=>am[l.id]=l);
  const out=[];let tot=0,miss=0;
  (B.lines||[]).forEach(l=>{const a=am[l.id];if(!a)return;
    const recv=rows.filter(m=>m.ingId===l.id&&m.type==='recv').reduce((x,m)=>x+n(m.qty),0);
    const waste=rows.filter(m=>m.ingId===l.id&&m.type==='waste').reduce((x,m)=>x+n(m.qty),0);
    const use=r3(n(a.cnt)+recv-n(l.cnt)),pb=perBase(l.id),v=use*pb;if(!(pb>0))miss++;tot+=v;
    out.push({id:l.id,name:nmOf(l.id,l.name),kind:l.kind||'p',a:n(a.cnt),recv,b:n(l.cnt),use,waste,v});
  });
  if(!out.length)return '<section class="sec">'+head+'<div class="empty">مفيش خامات اتعدّت في الجردين مع بعض.</div></section>';
  out.sort((x,y)=>y.v-x.v||y.use-x.use);
  const r=o=>'<div class="item"><div class="who"><div><b>'+esc(o.name)+'</b><small class="muted">جرد قبل '+fmtQty(o.a,o.kind)+' + استلام '+fmtQty(o.recv,o.kind)+' − جرد بعد '+fmtQty(o.b,o.kind)+(o.waste>0?' · منه هدر '+fmtQty(o.waste,o.kind):'')+'</small></div></div><div class="st"><span class="pill '+(o.use<0?'bad':'')+'">'+(o.use<0?'مش منطقي ':'')+fmtQty(o.use,o.kind)+'</span>'+(o.v>0?'<small class="muted">'+egp(o.v)+'</small>':'')+'</div></div>';
  return '<section class="sec">'+head+(window.TidyChart&&out.length?TidyChart.btn('usage'):'')+'<div class="tiles"><div class="stat"><b class="num">'+nf(Math.round(tot))+'</b><span>قيمة المستخدم (ج)</span></div><div class="stat"><b class="num">'+out.length+'</b><span>خامة اتقارنت</span></div></div>'+
    '<div class="list">'+out.map(r).join('')+'</div>'+
    '<small class="muted">الاستخدام = جرد قبل + اللي اتستلم - جرد بعد. بيشمل الهدر وأي حاجة نزلت من الرف. لو طلع بالسالب يبقى في استلام ما اتسجّلش أو جرد غلط.</small>'+(miss?'<div class="fnote">'+miss+' خامة من غير سعر فقيمتها صفر. سعّرها من "الخامات".</div>':'')+'</section>';
}
function tabCount(){
  const {esc,fmtDate}=T();loadCounts();
  if(CT.on)return countForm();
  const hist=(CT.counts||[]).map(c=>'<article class="item rc" data-sk="ct-view" data-id="'+esc(c.id)+'" role="button" tabindex="0"><div class="who"><div><b>'+esc(fmtDate(c.date))+'</b><small class="muted">'+nf(c.n||0,0)+' خامة اتعدّت'+(c.by?' · '+esc(c.by):'')+'</small></div></div>'+
    '<div class="st"><span class="pill '+(n(c.varVal)<0?'bad':n(c.varVal)>0?'warn':'ok')+'">'+(n(c.varVal)===0?'مظبوط':(n(c.varVal)<0?'عجز ':'زيادة ')+egp(Math.abs(n(c.varVal))))+'</span></div></article>').join('');
  return '<details class="tip"><summary>معلومة عن الصفحة</summary><p>الجرد: بتعدّ الكميات الفعلية على الرف، والنظام بيقارنها بالرصيد وبيصحّحه، وبيطلعلك قيمة العجز أو الزيادة.</p></details>'+
    '<div class="ctrl"><button class="btn pri" data-sk="ct-start">+ ابدأ جرد جديد</button></div>'+
    '<section class="sec"><h3>آخر الجردات</h3><div class="list">'+(hist||'<div class="empty">'+(CT.counts===null?'بيحمّل…':'لسه ما عملتش جرد.')+'</div>')+'</div></section>'+usageReport()+wasteReport();
}
function ctRow(g){
  const {esc}=T();const d=dispU(g.kind),v=CT.vals[g.id];
  return '<article class="item cnt"><div class="who"><span class="av">'+esc(Array.from(g.name)[0]||'؟')+'</span><div><b>'+esc(g.name)+'</b><small class="muted">'+(setg().blind?'اكتب اللي عدّيته':'على النظام: '+fmtQty(onHand(g.id),g.kind))+'</small></div></div>'+
    '<div class="st"><span class="pill" id="cd-'+esc(g.id)+'">'+ctDiffTxt(g,v).t+'</span><label class="cnt-in"><input class="inp num" type="number" inputmode="decimal" min="0" step="any" data-ct="'+esc(g.id)+'" placeholder="الفعلي" value="'+(v==null?'':esc(v))+'" aria-label="الكمية الفعلية من '+esc(g.name)+'"><small>'+d.n+'</small></label></div></article>';
}
function ctDiffTxt(g,v){
  if(v==null||v==='')return {t:'',c:''};
  const d=dispU(g.kind),diff=r3(n(v)*d.f-onHand(g.id));
  return diff===0?{t:'مظبوط',c:'ok'}:{t:(diff<0?'ناقص ':'زيادة ')+fmtQty(Math.abs(diff),g.kind),c:diff<0?'bad':'warn'};
}
function ctList(){
  const q=T().norm(CT.q);const rs=items().filter(g=>!q||T().norm(g.name).includes(q));
  return rs.map(ctRow).join('')||'<div class="empty">مفيش خامة بالاسم ده</div>';
}
function countForm(){
  const {esc}=T();const done=Object.keys(CT.vals).filter(k=>CT.vals[k]!=='').length;
  if(!items().length)return '<div class="empty">ضيف الخامات الأول من قسم "الخامات".</div><div class="ctrl"><button class="btn" data-sk="ct-cancel">رجوع</button></div>';
  return '<details class="tip"><summary>معلومة عن الصفحة</summary><p>اكتب الكمية الفعلية اللي عدّيتها لكل خامة. الخامة اللي تسيبها فاضية مش هتتغيّر.'+(setg().blind?' رصيد النظام مخفي عن قصد عشان العدّ يبقى فعلي، وهيظهر في المراجعة. تقدر تغيّره من إعدادات المخزون.':'')+'</p></details>'+
    '<label class="search" style="max-width:none"><input id="ct-q" class="inp" type="search" autocomplete="off" placeholder="دوّر على خامة" value="'+esc(CT.q)+'"></label>'+
    '<div class="list" id="ct-list">'+ctList()+'</div>'+
    '<div class="actions stickybar"><button class="btn pri" data-sk="ct-review">راجع واحفظ (<span id="ct-n">'+done+'</span>)</button><button class="btn" data-sk="ct-cancel">إلغاء</button></div>';
}
function ctCalc(){
  const lines=[];let varVal=0;
  Object.keys(CT.vals).forEach(id=>{const v=CT.vals[id];const g=itemOf(id);if(v===''||!g)return;
    const d=dispU(g.kind),sys=r3(onHand(id)),cnt=r3(n(v)*d.f),diff=r3(cnt-sys),val=r3(diff*perBase(id));lines.push({id,name:g.name,kind:g.kind||'p',sys,cnt,diff,val});varVal+=val});
  return {lines,varVal:r3(varVal)};
}
function ctReview(){
  const {openModal,esc,toast}=T();const c=ctCalc();
  if(!c.lines.length){toast('اكتب كمية فعلية لخامة واحدة على الأقل');return}
  const bad=c.lines.filter(l=>l.diff!==0);
  openModal('<h2>مراجعة الجرد</h2><div class="tiles"><div class="stat"><b class="num">'+c.lines.length+'</b><span>خامة اتعدّت</span></div><div class="stat '+(bad.length?'warn':'ok')+'"><b class="num">'+bad.length+'</b><span>فيها فرق</span></div>'+
    '<div class="stat '+(c.varVal<0?'bad':c.varVal>0?'warn':'ok')+'"><b class="num"'+fitSt(nf(Math.round(c.varVal)))+'>'+nf(Math.round(c.varVal))+'</b><span>قيمة الفرق (ج)</span></div></div>'+
    '<div class="list">'+(bad.map(l=>'<div class="item"><div class="who"><div><b>'+esc(l.name)+'</b><small class="muted">نظام '+fmtQty(l.sys,l.kind)+' · فعلي '+fmtQty(l.cnt,l.kind)+'</small></div></div><div class="st"><span class="pill '+(l.diff<0?'bad':'warn')+'">'+(l.diff<0?'ناقص ':'زيادة ')+fmtQty(Math.abs(l.diff),l.kind)+'</span></div></div>').join('')||'<div class="empty">كل الخامات اللي عدّيتها مظبوطة</div>')+'</div>'+
    priceNote(bad.map(l=>l.id),'قيمة الفرق')+
    '<small class="muted">الاعتماد هيصحّح الرصيد في المخزون (الناقص بيتخصم من الأقدم صلاحية، والزيادة بتتسجّل كدفعة من غير صلاحية) والجرد بيتحفظ في السجل.</small>'+
    '<div class="actions"><button class="btn pri" data-sk="ct-save">اعتمد الجرد</button><button class="btn" data-act="close">رجوع</button></div>');
}
async function ctSave(){
  const t=T();const {S,wr,toast,closeModal,uid}=t;const c=ctCalc();if(!c.lines.length)return;
  const bt=document.querySelector('[data-sk="ct-save"]');if(bt)bt.disabled=true;
  const ts=firebase.firestore.FieldValue.serverTimestamp(),ops=[];
  c.lines.forEach(l=>{
    if(l.diff<0){
      plan(l.id,-l.diff).out.forEach(({b:bt2,take})=>{const left=r3(n(bt2.qtyLeft)-take);ops.push(b=>b.update(S.db.doc('inv_batches/'+bt2.id),{qtyLeft:left,open:left>0}))});
      ops.push(b=>b.set(S.db.doc('inv_moves/'+uid('m')),{type:'adjust',ingId:l.id,name:l.name,qty:l.diff,reason:'فرق جرد',date:todayK(),byId:'admin',byName:'المدير',ts}));
    }else if(l.diff>0){
      const bid=uid('b');
      ops.push(b=>b.set(S.db.doc('inv_batches/'+bid),{ingId:l.id,name:l.name,qty:l.diff,qtyLeft:l.diff,open:true,recv:todayK(),exp:null,byId:'admin',byName:'المدير',ts}));
      ops.push(b=>b.set(S.db.doc('inv_moves/'+uid('m')),{type:'adjust',ingId:l.id,name:l.name,qty:l.diff,batchId:bid,reason:'زيادة جرد',date:todayK(),byId:'admin',byName:'المدير',ts}));
    }
  });
  ops.push(b=>b.set(S.db.doc('inv_counts/'+uid('c')),{date:todayK(),by:'المدير',n:c.lines.length,varVal:c.varVal,lines:c.lines,ts}));
  for(let i=0;i<ops.length;i+=400){
    const b=S.db.batch();ops.slice(i,i+400).forEach(f=>f(b));
    if(!(await wr(()=>b.commit()))){if(bt)bt.disabled=false;return}
  }
  const prev=ctSorted()[0];
  CT.on=false;CT.vals={};CT.q='';CT.counts=null;K.moves=null;closeModal();toast('اتعمل الجرد وصُحّح الرصيد');redrawTab('count');
  if(prev)updateRates(prev,c.lines).catch(()=>{});
}
/* معدل الاستخدام اليومي لكل خامة اتعدّت في الجردين = (جرد قبل + استلام - جرد بعد) ÷ الأيام. بيتجمّع على المعدل القديم عشان يبقى ثابت */
async function updateRates(prev,lines){
  const t=T(),S=t.S;const days=Math.max(1,Math.round((dayStart(todayK())-dayStart(prev.date))/DAY));
  const q=await S.db.collection('inv_moves').where('date','>=',prev.date).where('date','<=',todayK()).get();
  const mv=t.mapDocs(q).filter(m=>m.type==='recv'&&m.date>prev.date);
  const pm={};(prev.lines||[]).forEach(l=>pm[l.id]=l);
  const rate=Object.assign({},K.cfg.rate||{});let ch=0;
  lines.forEach(l=>{const a=pm[l.id];if(!a)return;
    const recv=mv.filter(m=>m.ingId===l.id).reduce((x,m)=>x+n(m.qty),0),use=n(a.cnt)+recv-n(l.cnt);
    if(!(use>=0))return;const r=use/days,old=n(rate[l.id]);rate[l.id]=Math.round((old>0?(old+r)/2:r)*1000)/1000;ch++});
  if(!ch)return;
  await S.db.doc('inv_cfg/main').set({rate,updatedAt:Date.now()},{merge:true});
}
function ctView(id){
  const {openModal,esc,fmtDate}=T();const c=(CT.counts||[]).find(x=>x.id===id);if(!c)return;
  openModal('<h2>جرد '+esc(fmtDate(c.date))+'</h2><div class="tiles"><div class="stat"><b class="num">'+nf(c.n||0,0)+'</b><span>خامة</span></div><div class="stat '+(n(c.varVal)<0?'bad':n(c.varVal)>0?'warn':'ok')+'"><b class="num"'+fitSt(nf(Math.round(n(c.varVal))))+'>'+nf(Math.round(n(c.varVal)))+'</b><span>قيمة الفرق (ج)</span></div></div>'+
    '<div class="list">'+(c.lines||[]).map(l=>'<div class="item"><div class="who"><div><b>'+esc(l.name)+'</b><small class="muted">نظام '+fmtQty(l.sys,l.kind)+' · فعلي '+fmtQty(l.cnt,l.kind)+'</small></div></div><div class="st"><span class="pill '+(l.diff<0?'bad':l.diff>0?'warn':'ok')+'">'+(l.diff===0?'مظبوط':(l.diff<0?'ناقص ':'زيادة ')+fmtQty(Math.abs(l.diff),l.kind))+'</span></div></div>').join('')+'</div><div class="actions"><button class="btn" data-act="close">قفل</button></div>');
}

/* ---------- أوامر الشراء ---------- */
const POST={draft:['مسودة',''],sent:['اتبعت','warn'],received:['اتسلّم','ok']};
function loadPO(force){
  const t=T();if(PO.list!==null&&!force)return;PO.list=PO.list||[];
  t.S.db.collection('purchase_orders').orderBy('created','desc').limit(40).get().then(q=>{PO.list=t.mapDocs(q);redrawTab('po')}).catch(()=>{});
}
const poTotal=lines=>(lines||[]).reduce((a,l)=>a+n(l.qty)*perBase(l.ingId),0);
function tabPO(){
  const {esc,fmtDate,dkey}=T();loadPO();
  const rows=(PO.list||[]).map(p=>{const st=POST[p.status]||POST.draft,tot=poTotal(p.lines);
    return '<article class="item rc" data-sk="po-open" data-id="'+esc(p.id)+'" role="button" tabindex="0"><div class="who"><div><b>'+esc(p.supplier||'من غير مورّد')+'</b><small class="muted">'+esc(fmtDate(p.date||dkey(p.created||Date.now())))+' · '+(p.lines||[]).length+' صنف'+(tot>0?' · تقديري '+egp(tot):'')+'</small></div></div><div class="st"><span class="pill '+st[1]+'">'+st[0]+'</span></div></article>'}).join('');
  return '<details class="tip"><summary>معلومة عن الصفحة</summary><p>أوامر الشراء بتتجهّز من الخامات اللي نزلت تحت الحد الأدنى، بتتقسّم على الموردين، وتتبعت واتساب. لما البضاعة توصل علّمها "اتسلّم" وهيتسجّل مصروف.</p></details>'+
    (window.ThrillsLayout?window.ThrillsLayout.bar('po','<button class="btn pri" data-sk="po-auto">+ أمر من النواقص</button>',[{label:'+ أمر يدوي',attrs:'data-sk="po-new"'}]):'<div class="ctrl"><button class="btn pri" data-sk="po-auto">+ أمر من النواقص</button><button class="btn" data-sk="po-new">+ أمر يدوي</button></div>')+
    '<div class="list">'+(rows||'<div class="empty">'+(PO.list===null?'بيحمّل…':'مفيش أوامر شراء لسه.')+'</div>')+'</div>';
}
function supplierOf(id){const g=ingOf(id);return (g&&g.supplier)||''}
function suggestQty(id){
  const g=itemOf(id),mn=g?g.mn:0,have=onHand(id);const rt=rateOf(id),tgt=rt>0?Math.max(mn,rt*n(setg().orderDays)):mn*2;let need=Math.max(0,tgt-have);const pk=g&&g.ps>0?g.ps:0;
  if(pk>0)need=Math.ceil(need/pk)*pk;return r3(need);
}
async function poAuto(){
  const t=T();const {S,wr,toast,uid}=t;
  let low=items().filter(g=>g.mn>0&&onHand(g.id)<g.mn);
  if(!low.length){toast('مفيش خامات تحت الحد الأدنى. اضبط "الحد الأدنى" لكل خامة من تبويب المخزون');return}
  /* الخامات اللي ليها أمر شراء مفتوح (مسودة أو اتبعت) ما نكرّرهاش */
  if(PO.busy)return;PO.busy=true;
  try{
    if(PO.list===null||PO.list===undefined||!PO.list.length){try{const q=await S.db.collection('purchase_orders').orderBy('created','desc').limit(40).get();PO.list=t.mapDocs(q)}catch(e){}}
    const cov=new Set();(PO.list||[]).filter(p=>p.status!=='received').forEach(p=>(p.lines||[]).forEach(l=>cov.add(l.ingId)));
    const before=low.length;low=low.filter(g=>!cov.has(g.id));
    if(!low.length){toast(before+' خامة ناقصة وكلها ليها أمر شراء مفتوح. افتح الأوامر أو علّم اللي وصل "استلمت"');return}
  }finally{PO.busy=false}
  const groups={};low.forEach(g=>{const s=supplierOf(g.id);(groups[s]=groups[s]||[]).push({ingId:g.id,name:g.name,kind:g.kind||'p',qty:suggestQty(g.id)})});
  const b=S.db.batch(),sup=K.cfg.sup||{};
  Object.keys(groups).forEach(s=>b.set(S.db.doc('purchase_orders/'+uid('po')),{supplier:s,phone:(sup[s]&&sup[s].phone)||'',status:'draft',lines:groups[s],note:'',date:todayK(),created:Date.now()}));
  if(await wr(()=>b.commit())){PO.list=null;toast('اتجهّز '+Object.keys(groups).length+' أمر شراء');redrawTab('po');return true}
}
function poNew(){PO.d={id:null,supplier:'',phone:'',status:'draft',lines:[],note:'',date:todayK(),created:Date.now()};poModal()}
function poOpen(id){const p=(PO.list||[]).find(x=>x.id===id);if(!p)return;PO.d=JSON.parse(JSON.stringify(p));poModal()}
function poText(p){
  const S=T().S;const shop=(S.cfg&&S.cfg.shopName)||'المحل';
  const ls=(p.lines||[]).filter(l=>n(l.qty)>0).map(l=>'- '+l.name+': '+nf(n(l.qty)/dispU(l.kind).f,2)+' '+dispU(l.kind).n).join('\n');
  return 'طلب شراء من '+shop+'\nالتاريخ: '+p.date+(p.supplier?'\nالمورّد: '+p.supplier:'')+'\n\n'+ls+(p.note?'\n\nملاحظة: '+p.note:'')+'\n\nشكراً';
}
function poModal(){
  const {openModal,esc}=T();const p=PO.d;if(!p)return;const ro=p.status==='received';
  const sups=Array.from(new Set(K.ings.map(g=>g.supplier).filter(Boolean)));
  const lines=(p.lines||[]).map((l,i)=>{const d=dispU(l.kind);return '<div class="item po-l"><div class="who"><div><b>'+esc(l.name)+'</b><small class="muted">'+(perBase(l.ingId)>0?egp(n(l.qty)*perBase(l.ingId)):'')+'</small></div></div><div class="st"><label class="cnt-in"><input class="inp num" type="number" inputmode="decimal" min="0" step="any" data-pl="'+i+'" value="'+r3(n(l.qty)/d.f)+'"'+(ro?' disabled':'')+'><small>'+d.n+'</small></label>'+(ro?'':'<button class="btn sm bad" data-sk="po-del" data-i="'+i+'" aria-label="شيل">✕</button>')+'</div></div>'}).join('');
  const addOpts=items().map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('');
  openModal('<h2>'+(p.id?'أمر شراء':'أمر شراء جديد')+' <span class="pill '+(POST[p.status]||POST.draft)[1]+'">'+(POST[p.status]||POST.draft)[0]+'</span></h2>'+
    '<div class="row2"><label class="f">المورّد<input id="po-sup" class="inp" data-sug="po-sups" maxlength="60" value="'+esc(p.supplier||'')+'"'+(ro?' disabled':'')+'><datalist id="po-sups">'+sups.map(s=>'<option value="'+esc(s)+'">').join('')+'</datalist></label>'+
    '<label class="f">واتساب المورّد<input id="po-ph" class="inp" type="tel" inputmode="tel" dir="ltr" maxlength="20" value="'+esc(p.phone||'')+'"'+(ro?' disabled':'')+'></label></div>'+
    '<div class="list">'+(lines||'<div class="empty">ضيف خامات للأمر</div>')+'</div>'+
    (ro?'':'<div class="row2"><label class="f">إضافة خامة<select id="po-add" class="inp"><option value="">اختار…</option>'+addOpts+'</select></label></div>')+
    '<label class="f">ملاحظة<input id="po-note" class="inp" maxlength="150" value="'+esc(p.note||'')+'"'+(ro?' disabled':'')+'></label>'+
    '<div class="sr big"><span>التكلفة التقديرية</span><b class="num" id="po-tot">'+egp(poTotal(p.lines))+'</b></div>'+
    (p.status==='sent'?rvBlock(p)+rvBranch():'')+
    (p.status==='sent'?'<label class="f">المبلغ الفعلي (ج) <small>اللي اتدفع لما البضاعة وصلت</small><input id="po-act" class="inp num" type="number" inputmode="decimal" min="0" step="any" value="'+Math.round(poTotal(p.lines)||0)+'"></label>':'')+
    (p.status==='received'?'<div class="fnote" style="background:var(--ok-bg);color:var(--ok)">اتسلّم'+(p.amount?' بمبلغ '+egp(n(p.amount)):'')+' واتسجّل في المصروفات'+(p.stocked?' واتضاف للمخزون':'')+'.</div>':'')+priceNote((p.lines||[]).map(l=>l.ingId))+
    '<div class="err" id="po-err"></div><div class="actions">'+
    (ro?'':'<button class="btn pri" data-sk="po-save">حفظ</button><button class="btn" data-sk="po-wa">واتساب</button><button class="btn" data-sk="po-copy">نسخ النص</button>')+
    (p.status==='draft'&&p.id?'<button class="btn" data-sk="po-sent">علّم إنه اتبعت</button>':'')+(p.status==='sent'?'<button class="btn ok" data-sk="po-recv">استلمت كله</button>':'')+
    '<button class="btn" data-act="close">قفل</button>'+(p.id&&!ro?'<button class="btn bad sm" data-sk="po-rm" style="margin-inline-start:auto">مسح</button>':'')+'</div>');
}
/* ---- استلام أمر الشراء: بيدخّل الرصيد، وبيحدّث سعر الخامة (اختياري)، وبيسجّل المصروف في نفس الخطوة ---- */
/* الفرع اللي المصروف يتسجل عليه. الرصيد نفسه لسه واحد للمحل كله */
const brsOf=()=>{const c=T().S.cfg;return (c&&c.branches)||[]};
function rvBranch(){
  const {esc}=T(),B=brsOf();if(B.length<2)return '';
  return '<label class="f">البضاعة وصلت لأنهي فرع؟<select id="po-br" class="inp"><option value="">اختار الفرع</option>'+B.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.name)+'</option>').join('')+'</select><small>المصروف هيتسجّل على الفرع ده. الرصيد نفسه للمحل كله.</small></label>';
}
function rvBlock(p){
  const {esc}=T();
  const rows=(p.lines||[]).map((l,i)=>{const d=dispU(l.kind);
    return '<div class="item po-rv"><div class="who"><div><b>'+esc(l.name)+'</b><small class="muted">اتطلب '+nf(n(l.qty)/d.f,2)+' '+d.n+'</small></div></div>'+
    '<div class="st" style="flex-wrap:wrap;gap:6px"><label class="cnt-in"><input class="inp num" type="number" inputmode="decimal" min="0" step="any" data-rvq="'+i+'" value="'+r3(n(l.qty)/d.f)+'" aria-label="الكمية اللي وصلت من '+esc(l.name)+'"><small>وصل ('+d.n+')</small></label>'+
    '<label class="cnt-in"><input class="inp" type="date" data-rve="'+i+'" min="'+todayK()+'" aria-label="تاريخ انتهاء '+esc(l.name)+'"><small>ينتهي</small></label>'+
    '<label class="cnt-in"><input class="inp num" type="number" inputmode="decimal" min="0" step="any" data-rvt="'+i+'" placeholder="اختياري" aria-label="إجمالي سعر '+esc(l.name)+'"><small>إجمالي السعر (ج)</small></label></div></div>'}).join('');
  return '<div class="fnote">لما تدوس "استلمت" هيتسجّل إن كل الكميات وصلت زي ما اتطلبت وتدخل المخزون.</div><details class="tip" id="rv-det"><summary>وصل ناقص أو عايز تسجّل تاريخ الانتهاء والسعر؟</summary><small class="muted">عدّل الكمية اللي وصلت فعلاً. تاريخ الانتهاء واجمالي السعر اختياريين، ولو كتبت السعر بيتحدّث سعر الخامة (وبالتالي تكلفة الوصفات).</small><div class="list">'+rows+'</div></details>';
}
function rvSumActual(){
  const p=PO.d;if(!p)return;let tot=0;
  (p.lines||[]).forEach((l,i)=>{const d=dispU(l.kind),q=document.querySelector('[data-rvq="'+i+'"]'),t=document.querySelector('[data-rvt="'+i+'"]');
    const typed=t?n(t.value):0;tot+=typed>0?typed:(q?n(q.value)*d.f:n(l.qty))*perBase(l.ingId)});
  const a=document.getElementById('po-act');if(a)a.value=Math.round(tot*100)/100;
}
async function poReceive(){
  const t=T();const {S,$,wr,toast,closeModal,uid}=t;poRead();const p=PO.d;if(!p||p.status!=='sent'||p.stocked)return;
  const err=m=>{const e=$('#po-err');if(e)e.textContent=m};
  const bt=$('[data-sk="po-recv"]');if(bt&&bt.disabled)return;
  const rows=[];let bad='';
  (p.lines||[]).forEach((l,i)=>{
    const d=dispU(l.kind),qe=document.querySelector('[data-rvq="'+i+'"]'),ee=document.querySelector('[data-rve="'+i+'"]'),te=document.querySelector('[data-rvt="'+i+'"]');
    const q=qe?r3(n(qe.value)*d.f):n(l.qty),exp=(ee&&ee.value)||null,tot=te?n(te.value):0;
    if(qe&&qe.value!==''&&!(n(qe.value)>=0))bad=l.name+': الكمية مش صح';
    if(exp&&exp<todayK())bad=l.name+': تاريخ الانتهاء فات';
    rows.push({l,q,exp,tot});
  });
  if(bad)return err(bad);
  const be=$('#po-br'),recvBr=be?be.value:(brsOf()[0]||{}).id||'';if(be&&!recvBr)return err('اختار الفرع اللي استلم البضاعة');
  const a=$('#po-act'),amt=a?n(a.value):0;
  if(bt)bt.disabled=true;
  const ts=firebase.firestore.FieldValue.serverTimestamp(),now=Date.now(),today=todayK();
  let nb=0,np=0,skipped=0;
  const ops=(b,poId)=>{
    rows.forEach(r=>{
      const g=itemOf(r.l.ingId);
      if(r.q>0&&g){const bid=uid('b');nb++;
        b.set(S.db.doc('inv_batches/'+bid),{ingId:g.id,name:g.name,qty:r3(r.q),qtyLeft:r3(r.q),open:true,recv:today,exp:r.exp,byId:'admin',byName:'المدير',poId,ts});
        b.set(S.db.doc('inv_moves/'+uid('m')),{type:'recv',ingId:g.id,name:g.name,qty:r3(r.q),batchId:bid,date:today,exp:r.exp,reason:'أمر شراء',poId,byId:'admin',byName:'المدير',ts});
      }else if(r.q>0)skipped++;
      const ig=ingOf(r.l.ingId),u=ig&&U[ig.buyUnit];
      if(r.q>0&&r.tot>0&&ig&&u){
        const pack=n(ig.buyQty)*u.f,np2=Math.round(r.tot/r.q*pack*100)/100;
        if(pack>0&&np2>0&&Math.abs(np2-n(ig.buyPrice))>0.004){np++;
          const hist=(ig.history||[]).slice();hist.push({t:now,p:np2,q:n(ig.buyQty),u:ig.buyUnit});
          const patch={buyPrice:np2,history:hist.slice(-12),updatedAt:now};if(ig.seed)patch.seed=false;
          b.set(S.db.doc('ingredients/'+ig.id),patch,{merge:true});
        }
      }
    });
  };
  const lines=(p.lines||[]).map((l,i)=>Object.assign({},l,{recvQty:rows[i].q,recvExp:rows[i].exp||null}));
  const ok2=await poSave('received',{recvBr,amount:amt,recvAt:now,stocked:true,lines,ops});
  if(ok2){closeModal();toast('اتسجّل الاستلام'+(nb?' واتضاف '+nb+' صنف للمخزون':'')+(amt>0?' والمصروف':'')+(np?' وتحدّث سعر '+np+' خامة':'')+(skipped?'. '+skipped+' صنف مش في المخزون ما اتضافش':''));redrawTab('po')}
  else if(bt)bt.disabled=false;
}
/* تحذير: خامات من غير سعر قيمتها بتتحسب صفر في الهدر والجرد وأمر الشراء */
function priceNote(ids,what){
  const {esc}=T();const seen=new Set(),bad=[];
  (ids||[]).forEach(id=>{if(seen.has(id))return;seen.add(id);if(perBase(id)<=0){const g=itemOf(id);if(g)bad.push(g.name)}});
  if(!bad.length)return '';
  return '<div class="fnote">'+bad.length+' خامة من غير سعر ('+esc(bad.slice(0,4).join('، '))+(bad.length>4?' وغيرها':'')+'): قيمتها بتتحسب صفر'+(what?' في '+what:'')+'. سعّرها من "الخامات". <button class="btn sm" data-act="tab" data-t="ings">افتح الخامات</button></div>';
}
function poRead(){
  const {$}=T();const p=PO.d;if(!p)return;
  const s=$('#po-sup'),ph=$('#po-ph'),nt=$('#po-note');if(s)p.supplier=s.value.trim();if(ph)p.phone=ph.value.trim();if(nt)p.note=nt.value.trim();
  document.querySelectorAll('[data-pl]').forEach(i=>{const l=p.lines[Number(i.dataset.pl)];if(l)l.qty=r3(n(i.value)*dispU(l.kind).f)});
}
async function poSave(status,extra){
  const t=T();const {S,$,wr,toast,closeModal,uid}=t;poRead();const p=PO.d;if(!p)return false;
  const err=m=>{const e=$('#po-err');if(e)e.textContent=m;return false};
  p.lines=(p.lines||[]).filter(l=>n(l.qty)>0);
  if(!p.lines.length)return err('ضيف خامة واحدة على الأقل بكمية');
  const id=p.id||uid('po'),doc={supplier:p.supplier,phone:p.phone,status:status||p.status,lines:p.lines,note:p.note,date:p.date,created:p.created||Date.now()};
  let xops=null;if(extra){xops=extra.ops;const rest=Object.assign({},extra);delete rest.ops;delete rest.recvBr;Object.assign(doc,rest)}
  const b=S.db.batch();b.set(S.db.doc('purchase_orders/'+id),doc);if(xops)xops(b,id);
  if(p.supplier&&p.phone){const sup=Object.assign({},K.cfg.sup||{});if(!sup[p.supplier]||sup[p.supplier].phone!==p.phone){sup[p.supplier]={phone:p.phone};b.set(S.db.doc('inv_cfg/main'),{sup},{merge:true});K.cfg.sup=sup}}
  if(status==='received'&&extra&&n(extra.amount)>0)b.set(S.db.doc('expenses/'+uid('ex')),{date:todayK(),branch:extra.recvBr||'',cat:'خامات ومشتريات',amount:r3(n(extra.amount)),supplier:p.supplier||'',note:'أمر شراء',from:'drawer',poId:id,by:(S.fbUser&&S.fbUser.email)||'',ts:firebase.firestore.FieldValue.serverTimestamp()});
  if(await wr(()=>b.commit())){p.id=id;PO.list=null;return true}
  return false;
}
function waLink(p){
  let ph=String(p.phone||'').replace(/[^\d+]/g,'').replace(/^\+/,'');if(/^0\d{10}$/.test(ph))ph='20'+ph.slice(1);
  return 'https://wa.me/'+ph+'?text='+encodeURIComponent(poText(p));
}

/* ---------- إجراءات المدير ---------- */
async function recvSave(){
  const {toast,closeModal,$}=T();
  const id=$('#sk-ing').value,g=itemOf(id),u=U[$('#sk-unit').value],qty=n($('#sk-qty').value);
  const err=m=>{$('#sk-err').textContent=m};
  if(!g)return err('اختار الخامة');if(!(qty>0))return err('اكتب الكمية');
  const rdEl=$('#sk-rd'),rd=(rdEl&&rdEl.value)||todayK();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(rd))return err('اختار تاريخ الاستلام');
  if(rd>todayK())return err('تاريخ الاستلام لسه ماجاش. اختار النهارده أو قبله');
  const exp=$('#sk-exp').value||null;if(exp&&exp<todayK())return err('تاريخ الانتهاء فات. راجع التاريخ');
  if(exp&&exp<rd)return err('تاريخ الانتهاء قبل تاريخ الاستلام');
  $('.sheet [data-sk="recvsave"]').disabled=true;
  const r=await doRecv(g,qty*u.f,exp,who(),rd);
  if(r){closeModal();toast('اتسجّل استلام '+g.name+(rd!==todayK()?' بتاريخ '+rd:''))}else{const bt=$('.sheet [data-sk="recvsave"]');if(bt)bt.disabled=false}
}
async function wasteSave(){
  const {toast,closeModal,$}=T();
  const id=$('#sk-ing').value,g=itemOf(id),u=U[$('#sk-unit').value],qty=r3(n($('#sk-qty').value)*u.f);
  const err=m=>{$('#sk-err').textContent=m};
  if(!g)return err('اختار الخامة');if(!(qty>0))return err('اكتب الكمية');
  if(qty>onHand(id))return err('الكمية أكتر من الموجود ('+fmtQty(onHand(id),g.kind)+')');
  const bt=$('.sheet [data-sk="wastesave"]');bt.disabled=true;
  const r=await writeOff(g,qty,$('#sk-rs').value,who());
  if(r.ok){closeModal();toast('اتسجّل هدر '+g.name)}else bt.disabled=false;
}
async function discard(batchId){
  const {toast}=T();const b=K.batches.find(x=>x.id===batchId);if(!b)return;const g=itemOf(b.ingId)||{id:b.ingId,name:b.name,kind:'p'};
  const r=await writeOff(g,n(b.qtyLeft),REASONS[0],who());if(r.ok)toast('اتحوّلت لهدر');
}
async function fixSave(id,u){
  const t=T();const {S,wr,toast,closeModal,$,uid}=t;const b=K.batches.find(x=>x.id===id);if(!b)return;
  const nq=r3(n($('#sk-fixq').value)*U[u].f);
  if(!(nq>=0))return;const old=n(b.qtyLeft);if(nq===old){closeModal();return}
  const ts=firebase.firestore.FieldValue.serverTimestamp(),bt=S.db.batch(),g=itemOf(b.ingId)||{id:b.ingId,name:b.name};
  bt.update(S.db.doc('inv_batches/'+id),{qtyLeft:nq,open:nq>0});
  bt.set(S.db.doc('inv_moves/'+uid('m')),{type:'adjust',ingId:g.id,name:g.name,qty:r3(nq-old),batchId:id,reason:'تصحيح من المدير',date:todayK(),byId:'admin',byName:'المدير',ts});
  if(await wr(()=>bt.commit())){K.moves=null;closeModal();toast('اتصحّحت')}
}
async function fixDel(id){
  const t=T();const {S,wr,toast,closeModal,$,uid}=t;const b=K.batches.find(x=>x.id===id);if(!b)return;
  const bt0=$('[data-sk="fixdel"]');
  if(bt0&&bt0.dataset.sure!=='1'){bt0.dataset.sure='1';bt0.textContent='دوس تاني للتأكيد';return}
  const ts=firebase.firestore.FieldValue.serverTimestamp(),bt=S.db.batch();
  bt.delete(S.db.doc('inv_batches/'+id));
  bt.set(S.db.doc('inv_moves/'+uid('m')),{type:'adjust',ingId:b.ingId,name:b.name,qty:-r3(n(b.qtyLeft)),batchId:id,reason:'مسح دفعة (اتسجّلت بالغلط)',date:todayK(),byId:'admin',byName:'المدير',ts});
  if(await wr(()=>bt.commit())){K.moves=null;closeModal();toast('اتمسحت')}
}
async function cfgSave(id){
  const {S,wr,toast,closeModal,$}=T();const g=itemOf(id);if(!g)return;
  const mnU=g.kind==='w'?'kg':g.kind==='v'?'l':'pc';
  const mn=r3(n($('#sk-min').value)*U[mnU].f),al=Math.max(0,Math.round(n($('#sk-al').value)));
  const min=Object.assign({},K.cfg.min),alert=Object.assign({},K.cfg.alert),pack=Object.assign({},K.cfg.pack);
  if(mn>0)min[id]=mn;else delete min[id];alert[id]=al;
  const ps=$('#sk-ps');if(ps){const sz=r3(n(ps.value)*U[mnU].f),pn=($('#sk-pn').value||'').trim().slice(0,20)||'عبوة';if(sz>0)pack[id]={n:pn,s:sz};else delete pack[id]}
  const sup=K.cfg.sup||{};
  if(await wr(()=>S.db.doc('inv_cfg/main').set({min,alert,pack,sup,set:K.cfg.set||{},rate:K.cfg.rate||{},updatedAt:Date.now()}))){K.cfg={min,alert,pack,sup,set:K.cfg.set||{},rate:K.cfg.rate||{}};syncItems();closeModal();toast('اتحفظ');fill()}
}

/* ================= شاشة الموظف (التابلت) ================= */
function kSub(){
  const t=T(),S=t.S;if(K.kUnsub||!S.db||K.subUid)return;
  K.kb=K.kb||[];
  K.kUnsub=S.db.collection('inv_batches').where('open','==',true).onSnapshot(q=>{K.kb=t.mapDocs(q);exRefresh();if(document.getElementById('kv')&&!KS.item)kDraw()},()=>{});
}
function kClose(full){if(full&&K.kUnsub){try{K.kUnsub()}catch(e){}K.kUnsub=null;K.kb=null}KS.staffId=null;KS.item=null;KS.log=[]}
function kOpen(staffId,mode){
  const t=T(),st=t.S.staff.find(x=>x.id===staffId);if(!st)return;
  Object.assign(KS,{staffId,name:st.name,mode:mode==='waste'?'waste':mode==='use'?'use':'recv',q:'',item:null,unit:null,exp:'none',rd:'d0',log:[]});
  kSub();
  t.openModal('<div id="kv"></div>','wide');kDraw();
}
function kModeBar(){
  return '<div class="chips" style="margin:0;flex-wrap:wrap;overflow:visible"><button class="chip" data-sk="k-mode" data-m="recv" aria-pressed="'+(KS.mode==='recv')+'">استلام</button><button class="chip" data-sk="k-mode" data-m="waste" aria-pressed="'+(KS.mode==='waste')+'">هدر</button><button class="chip" data-sk="k-mode" data-m="use" aria-pressed="'+(KS.mode==='use')+'">استخدم النهارده'+(exList().length?' ('+exList().length+')':'')+'</button></div>';
}
function kDraw(){
  const el=document.getElementById('kv');if(!el)return;
  const {esc}=T();
  if(!items().length){el.innerHTML='<h2>استلام خامات</h2><div class="empty">المدير لسه ماجهّزش قايمة الخامات. اطلب منه يفتح قسم "المخزون" مرة.</div><div class="actions"><button class="btn" data-act="close">إغلاق</button></div>';return}
  if(KS.mode==='use')return kUseView(el);
  if(KS.item)return kItemView(el);
  const q=T().norm(KS.q);
  let rows=items().filter(g=>!q||T().norm(g.name).includes(q));
  if(KS.mode==='waste')rows=rows.filter(g=>onHand(g.id)>0);
  const log=KS.log.length?'<section class="sec"><h3>اتسجّل دلوقتي</h3><div class="list">'+KS.log.map((l,i)=>'<article class="item"><div class="who"><div><b>'+esc(l.name)+'</b><small>'+esc(l.txt)+'</small></div></div><div class="st">'+
    (l.bid&&Date.now()-l.at<200000&&!l.undone?'<button class="btn sm" data-sk="k-undo" data-i="'+i+'">تراجع</button>':(l.undone?'<span class="pill">اتلغى</span>':'<span class="pill ok">تم</span>'))+'</div></article>').join('')+'</div></section>':'';
  el.innerHTML='<h2>'+(KS.mode==='recv'?'استلام خامات':'تسجيل هدر')+'</h2><small class="muted">'+esc(KS.name)+'</small>'+kModeBar()+
    '<label class="search" style="max-width:none"><input id="k-q" class="inp" type="search" autocomplete="off" placeholder="دوّر على الخامة" value="'+esc(KS.q)+'"></label>'+
    '<div class="list kl">'+(rows.length?rows.map(g=>'<button class="item" data-sk="k-item" data-id="'+esc(g.id)+'" style="width:100%;min-height:56px;text-align:start"><div class="who"><span class="av">'+esc(Array.from(g.name)[0]||'؟')+'</span><div><b>'+esc(g.name)+'</b>'+(KS.mode==='waste'?'<small>الموجود '+fmtQty(onHand(g.id),g.kind)+'</small>':'')+'</div></div></button>').join(''):'<div class="empty">'+(KS.mode==='waste'?'مفيش خامة في المخزون تتسجّل هدر':'مفيش خامة بالاسم ده')+'</div>')+'</div>'+log+
    '<div class="kfoot"><button class="btn pri lg" data-act="close">تمام، خلصت</button></div>';
  const qi=document.getElementById('k-q');if(qi&&KS._focus){qi.focus();qi.setSelectionRange(qi.value.length,qi.value.length)}
}
function kUnits(g){
  const us=KU[g.kind||'p'].map(u=>({k:u,t:U[u].n,f:U[u].f}));
  if(g.ps>0)us.unshift({k:'pack',t:(g.pn||'عبوة')+' ('+fmtQty(g.ps,g.kind)+')',f:g.ps});
  return us;
}
function kItemView(el){
  const {esc}=T();const g=itemOf(KS.item);if(!g){KS.item=null;return kDraw()}
  const us=kUnits(g);if(!KS.unit||!us.some(u=>u.k===KS.unit))KS.unit=us[0].k;
  const recv=KS.mode==='recv';
  el.innerHTML='<h2>'+esc(g.name)+'</h2><small class="muted">'+(recv?'استلام':'هدر')+' · '+esc(KS.name)+(recv?'':' · الموجود '+fmtQty(onHand(g.id),g.kind))+'</small>'+
    '<label class="f">الكمية<input id="k-qty" class="inp num" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" style="font-size:1.6rem;min-height:60px"></label>'+
    (us.length>1?'<div class="chips" id="k-units" style="margin:0;flex-wrap:wrap;overflow:visible">'+us.map(u=>'<button class="chip" data-sk="k-unit" data-u="'+u.k+'" aria-pressed="'+(KS.unit===u.k)+'" style="min-height:48px">'+esc(u.t)+'</button>').join('')+'</div>':'<div class="muted">الوحدة: '+esc(us[0].t)+'</div>')+
    (recv?'<div class="f" style="gap:6px"><span>تاريخ الاستلام <small class="muted">(لو نسيت تسجّل قبل كده)</small></span><div class="chips" id="k-rds" style="margin:0;flex-wrap:wrap;overflow:visible">'+RDS.map(e=>'<button class="chip" data-sk="k-rd" data-d="'+e[0]+'" aria-pressed="'+(KS.rd===e[0])+'" style="min-height:48px">'+e[1]+'</button>').join('')+'</div>'+
      '<div id="k-rdwrap"'+(KS.rd==='date'?'':' hidden')+'><input id="k-rdate" class="inp" type="date" min="'+addK(todayK(),-7)+'" max="'+todayK()+'" style="min-height:52px"></div></div>'+
      '<div class="f" style="gap:6px"><span>تاريخ الانتهاء</span><div class="chips" id="k-exps" style="margin:0;flex-wrap:wrap;overflow:visible">'+EXPS.map(e=>'<button class="chip" data-sk="k-exp" data-e="'+e[0]+'" aria-pressed="'+(KS.exp===e[0])+'" style="min-height:48px">'+e[1]+'</button>').join('')+'</div>'+
      '<div id="k-datewrap"'+(KS.exp==='date'?'':' hidden')+'><input id="k-date" class="inp" type="date" min="'+todayK()+'" style="min-height:52px"></div>'+
      '<small class="muted" id="k-expnote">'+kExpNote()+'</small></div>':
      '<div class="f" style="gap:6px"><span>السبب</span><div class="chips" id="k-rss" style="margin:0;flex-wrap:wrap;overflow:visible">'+REASONS.map((r,i)=>'<button class="chip" data-sk="k-rs" data-r="'+i+'" aria-pressed="'+((KS.rs==null?0:KS.rs)===i)+'" style="min-height:48px">'+r+'</button>').join('')+'</div></div>')+
    '<div class="err" id="k-err"></div><div class="actions"><button class="btn pri" data-sk="k-save" style="min-height:56px;flex:1">'+(recv?'سجّل الاستلام':'سجّل الهدر')+'</button><button class="btn" data-sk="k-back" style="min-height:56px">رجوع</button></div>';
  const q=document.getElementById('k-qty');if(q&&!/iPad|iPhone|iPod/.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))q.focus();
}
/* تحديث الأزرار في مكانها من غير ما نعيد رسم الشاشة (بيمنع الوميض والتعليق وضياع الكمية) */
function pressOnly(box,btn){document.querySelectorAll(box+' .chip').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))}
function kRecvDate(){
  const e=RDS.find(x=>x[0]===KS.rd)||RDS[0];
  if(KS.rd==='date'){const d=document.getElementById('k-rdate');return d&&d.value?d.value:'?'}
  return addK(todayK(),e[2]);
}
function kRdBase(){const r=kRecvDate();return r==='?'?todayK():r}
function kExpNote(){
  const e=EXPS.find(x=>x[0]===KS.exp);if(!e)return '';
  if(e[2]>0)return 'هتنتهي يوم '+addK(kRdBase(),e[2]);
  if(KS.exp==='none')return 'مالهاش تاريخ انتهاء';return '';
}
function kExpValue(){
  const e=EXPS.find(x=>x[0]===KS.exp);if(!e||KS.exp==='none')return null;
  if(KS.exp==='date'){const d=document.getElementById('k-date');return d&&d.value?d.value:'?'}
  return addK(kRdBase(),e[2]);
}
async function kSave(){
  const t=T();const {toast,$}=t;const g=itemOf(KS.item);if(!g)return;
  const err=m=>{$('#k-err').textContent=m};
  const uu=kUnits(g).find(x=>x.k===KS.unit)||{f:1},qty=n($('#k-qty').value);if(!(qty>0))return err('اكتب الكمية');
  const base=r3(qty*uu.f);const w={byId:KS.staffId,byName:KS.name};
  const bt=$('[data-sk="k-save"]');bt.disabled=true;
  if(KS.mode==='recv'){
    const rd=kRecvDate();if(rd==='?'){bt.disabled=false;return err('اختار تاريخ الاستلام')}
    if(rd>todayK()||rd<addK(todayK(),-7)){bt.disabled=false;return err('تاريخ الاستلام لازم يكون خلال آخر ٧ أيام')}
    const exp=kExpValue();if(exp==='?'){bt.disabled=false;return err('اختار تاريخ الانتهاء')}
    if(exp&&exp<todayK()){bt.disabled=false;return err('تاريخ الانتهاء فات')}
    if(exp&&exp<rd){bt.disabled=false;return err('تاريخ الانتهاء قبل تاريخ الاستلام')}
    const bid=await doRecv(g,base,exp,w,rd);
    if(!bid){bt.disabled=false;return err('ماتسجّلش. جرّب تاني')}
    KS.log.unshift({name:g.name,txt:'استلام '+fmtQty(base,g.kind)+(rd!==todayK()?' · بتاريخ '+rd:'')+(exp?' · ينتهي '+exp:''),bid,at:Date.now(),ingId:g.id,qty:base});
  }else{
    if(base>onHand(g.id)){bt.disabled=false;return err('الكمية أكتر من الموجود ('+fmtQty(onHand(g.id),g.kind)+')')}
    const rs=REASONS[KS.rs==null?0:KS.rs];const r=await writeOff(g,base,rs,w);
    if(!r.ok){bt.disabled=false;return err('ماتسجّلش. جرّب تاني')}
    KS.log.unshift({name:g.name,txt:'هدر '+fmtQty(base,g.kind)+' · '+rs,at:Date.now()});
  }
  toast('اتسجّل ✓');KS.item=null;KS.exp='none';KS.rd='d0';KS.q='';KS.rs=null;kDraw();
}
async function kUndo(i){
  const t=T();const {S,wr,toast,uid}=t;const l=KS.log[i];if(!l||!l.bid||l.undone)return;
  const g=itemOf(l.ingId);const ts=firebase.firestore.FieldValue.serverTimestamp(),b=S.db.batch();
  b.delete(S.db.doc('inv_batches/'+l.bid));
  b.set(S.db.doc('inv_moves/'+uid('m')),{type:'undo',ingId:l.ingId,name:l.name,qty:r3(l.qty),batchId:l.bid,date:todayK(),byId:KS.staffId,byName:KS.name,ts});
  if(await wr(()=>b.commit())){l.undone=true;toast('اتلغى');kDraw()}
}

/* ---------- خامات المخزون: منفصلة عن مكونات الوصفات ---------- */
/* الخامة بتبقى في المخزون لو stock!==false. الخامات اللي جت من الوصفات بتتحفظ stock:false. الداتا القديمة ما بتتغيّرش. */
const nmz=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
const SK_KIND={'وزن':'w','سائل':'v','قطعة':'p'},SK_UNIT={'كيلو':'kg','كجم':'kg','جرام':'g','جم':'g','لتر':'l','مل':'ml','حبة':'pc','قطعة':'pc'};
const SK_UN={w:['kg','g'],v:['l','ml'],p:['pc']};
const SK_KN={w:'وزن (جرام / كيلو)',v:'سائل (مل / لتر)',p:'قطعة (حبة)'};
let xlsxP=null,SKX=null;
function loadXlsx(){
  if(window.XLSX)return Promise.resolve();
  return xlsxP||(xlsxP=new Promise((ok,no)=>{const s=document.createElement('script');s.src='xlsx.mini.min.js?v=32';s.onload=ok;s.onerror=()=>{xlsxP=null;no()};document.head.appendChild(s)}));
}
async function commitOps(ops){
  const {S,wr}=T();
  for(let i=0;i<ops.length;i+=400){
    const b=S.db.batch();ops.slice(i,i+400).forEach(f=>f(b));
    if(!(await wr(()=>b.commit())))return false;
  }
  return true;
}
function visRows(){const q=T().norm(K.q);return items().filter(g=>(!q||T().norm(g.name).includes(q))).filter(g=>{const s=state(g.id);return K.f==='all'?true:K.f==='low'?s.low:K.f==='exp'?(s.soon||s.expired):s.have>0})}
function selBar(){
  if(!K.sel)return '';
  const rows=visRows(),k=K.sel.size,allOn=rows.length>0&&rows.every(g=>K.sel.has(g.id));
  return '<div class="selbar"><button class="btn sm" data-sk="spickall">'+(allOn?'إلغاء تحديد الكل':'تحديد الكل ('+rows.length+')')+'</button><span class="muted">'+k+' محددة</span>'+
   '<button class="btn sm" data-sk="sunstock"'+(k?'':' disabled')+'>'+(K.sure==='unstock'?'دوس تاني: شيل '+k+' من المخزون':'شيل من المخزون')+'</button>'+
   '<button class="btn bad sm" data-sk="sdel"'+(k?'':' disabled')+'>'+(K.sure==='del'?'دوس تاني للتأكيد: حذف '+k+' نهائي':'حذف نهائي')+'</button>'+
   '<button class="btn sm" data-sk="smode">خلصت</button></div>'+
   '<small class="muted">"شيل من المخزون" بيخلي الخامة في الوصفات والأسعار بس تختفي من هنا. "حذف نهائي" بيمسحها من كل حتة.</small>';
}
function redrawSel(){const {$}=T();const a=$('#stk-sel');if(a)a.innerHTML=selBar();const l=$('#stk-list');if(l)l.innerHTML=list()}
async function selAct(kind){
  const t=T(),{S,wr,toast}=t;const ids=Array.from(K.sel||[]).filter(id=>itemOf(id));if(!ids.length)return;
  const sure=kind==='del'?'del':'unstock';
  if(K.sure!==sure){K.sure=sure;redrawSel();
    if(kind==='del'){const have=ids.filter(id=>onHand(id)>0).length;let used=0;try{const q=await S.db.collection('recipes').get();used=t.mapDocs(q).filter(r=>(r.lines||[]).some(l=>l.type==='ing'&&ids.includes(l.ref))).length}catch(e){}
      const m=[used?used+' وصفة بتستخدمها':'',have?have+' خامة ليها رصيد':''].filter(Boolean).join(' و');if(m)toast('تنبيه: '+m+'. لو متأكد دوس تاني')}
    return}
  K.sure=null;let ok=true;
  for(let i=0;i<ids.length&&ok;i+=300){
    const b=S.db.batch();ids.slice(i,i+300).forEach(id=>{const r=S.db.doc('ingredients/'+id);kind==='del'?b.delete(r):b.set(r,{stock:false,updatedAt:Date.now()},{merge:true})});
    ok=await wr(()=>b.commit());
  }
  if(ok){toast(kind==='del'?'اتحذفت '+ids.length+' خامة':'اتشالت '+ids.length+' خامة من المخزون');K.sel=null;const {$}=t;if(t.S.tab==='stock'&&$('#abody'))$('#abody').innerHTML=tabStock()}
}
function goTab(t){const b=document.createElement('button');b.dataset.act='tab';b.dataset.t=t;b.hidden=true;document.body.appendChild(b);b.click();b.remove()}
function stkTools(){
  const LY=window.ThrillsLayout;
  if(LY)return LY.bar('stock','<button class="btn pri" data-sk="recv">+ استلام بضاعة</button>',[{label:'تسجيل هدر',attrs:'data-sk="waste"'},{label:'+ خامة',attrs:'data-sk="s-new"'},{label:'المزيد والإعدادات',attrs:'data-sk="more"'}]);
  return '<div class="ctrl"><button class="btn pri" data-sk="recv">+ استلام بضاعة</button><button class="btn" data-sk="waste">تسجيل هدر</button><button class="btn" data-sk="s-new">+ خامة</button><button class="btn" data-sk="more" aria-label="المزيد والإعدادات">⋯ المزيد</button></div>';
}
/* خطوات البداية: بتظهر لحد ما القسم يتظبط، وكل خطوة بضغطة واحدة */
function setupCard(){
  if(K.hideSetup)return '';
  const its=items();const st=setg();
  const priced=its.length>0&&its.every(g=>perBase(g.id)>0),hasMin=its.some(g=>g.mn>0)||st.low==='auto',counted=(CT.counts&&CT.counts.length)||Object.keys(K.cfg.rate||{}).length>0;
  const steps=[[its.length>0,'ضيف خامات المخزون','s-new','+ خامة'],[priced,'سعّر الخامات (عشان قيمة الهدر والجرد)','s-prices','سعّر'],[hasMin,'حدد إمتى تتنبّه إن الخامة قربت تخلص','set-open','اضبط'],[counted,'اعمل أول جرد','go-count','ابدأ الجرد']];
  if(steps.every(x=>x[0]))return '';
  const next=steps.findIndex(x=>!x[0]);
  const x=steps[next];
  return '<div class="fnote setup" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="flex:1 1 180px"><b>خطوة '+(next+1)+' من '+steps.length+':</b> '+x[1]+'</span><button class="btn pri sm" data-sk="'+x[2]+'">'+x[3]+'</button><button class="btn sm" data-sk="setup-hide" aria-label="أخفي">✕</button></div>';
}
function moreModal(){
  const {openModal}=T();
  openModal('<h2>المزيد</h2><div class="list">'+
   [['set-open','إعدادات المخزون','تحت الحد الأدنى بيتحدد إزاي، وأيام التنبيه، وطريقة الجرد'],['s-manage','اختار خامات المخزون','من خامات الوصفات أو ملف Excel'],['smode','تحديد وحذف','شيل أو احذف أكتر من خامة مرة واحدة'],['go-count','جرد','اعدّ الرصيد الفعلي'],['go-po','أوامر الشراء','من النواقص أو يدوي']].map(x=>'<button class="item rc" data-sk="m-do" data-go="'+x[0]+'"><div class="who"><div><b>'+x[1]+'</b><small class="muted">'+x[2]+'</small></div></div></button>').join('')+
   '</div><div class="actions"><button class="btn" data-act="close">قفل</button></div>');
}
function setModal(){
  const {openModal}=T();const st=setg();const nrate=Object.keys(K.cfg.rate||{}).length;
  openModal('<h2>إعدادات المخزون</h2>'+
   '<label class="f">إمتى الخامة تبقى "تحت الحد الأدنى"؟<select id="st-low" class="inp"><option value="manual"'+(st.low==='manual'?' selected':'')+'>أنا بحدد الحد لكل خامة (يدوي)</option><option value="auto"'+(st.low==='auto'?' selected':'')+'>تلقائي من استهلاكي الفعلي</option></select></label>'+
   '<small class="muted">اليدوي: كل خامة ليها رقم تكتبه إنت. التلقائي: النظام بيحسب كام بتستهلك في اليوم من الجردات (جرد قبل + استلام − جرد بعد)، وينبّهك لما الرصيد يكفي أقل من أيام التغطية. أي خامة كتبت لها حد بنفسك بيفضل حدها اليدوي. دلوقتي '+nrate+' خامة ليها معدل استهلاك. بتحتاج جردين على الأقل.</small>'+
   '<div class="row2"><label class="f">أيام التغطية (للتلقائي)<input id="st-cover" class="inp num" type="number" inputmode="numeric" min="1" max="60" value="'+esc2(st.cover)+'"></label>'+
   '<label class="f">اطلب يكفي كام يوم<input id="st-od" class="inp num" type="number" inputmode="numeric" min="1" max="90" value="'+esc2(st.orderDays)+'"></label></div>'+
   '<label class="f">نبّهني قبل الانتهاء بـ (يوم) لكل الخامات<input id="st-al" class="inp num" type="number" inputmode="numeric" min="0" max="60" value="'+esc2(st.alertDays)+'"></label>'+
   '<label class="f">الجرد<select id="st-blind" class="inp"><option value="1"'+(st.blind?' selected':'')+'>أعمى: رصيد النظام مخفي وقت العدّ (أدق)</option><option value="0"'+(!st.blind?' selected':'')+'>أظهر رصيد النظام جنب كل خامة</option></select></label>'+
   '<div class="err" id="st-err"></div><div class="actions"><button class="btn pri" data-sk="set-save">حفظ</button><button class="btn" data-act="close">إلغاء</button></div>');
}
const esc2=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function setSave(){
  const t=T(),{S,wr,toast,closeModal,$}=t;
  const v=(id,a,b,d)=>{const x=Math.round(n($(id).value));return x>=a&&x<=b?x:d};
  const set={low:$('#st-low').value==='auto'?'auto':'manual',cover:v('#st-cover',1,60,7),orderDays:v('#st-od',1,90,14),alertDays:v('#st-al',0,60,3),blind:$('#st-blind').value==='1'};
  if(await wr(()=>S.db.doc('inv_cfg/main').set({set,updatedAt:Date.now()},{merge:true}))){K.cfg.set=set;syncItems();closeModal();toast('اتحفظت إعدادات المخزون');if(S.tab==='stock'&&$('#abody'))$('#abody').innerHTML=tabStock();else fill()}
}function unitSel(kind,cur){return SK_UN[kind].map(u=>'<option value="'+u+'"'+(cur===u?' selected':'')+'>'+U[u].n+'</option>').join('')}
function newModal(){
  const {openModal}=T();
  openModal('<h2>خامة مخزون جديدة</h2><p class="muted" style="margin:0">دي خامة بتتجرد وتتتبّع رصيدها. لو عايز تسعّرها وتدخلها في وصفة، هتلاقيها في "الخامات" بعد كده.</p>'+
    '<label class="f">الاسم<input id="sn-name" class="inp" autocomplete="off"></label>'+
    '<label class="f">بتتحسب إزاي؟<select id="sn-kind" class="inp">'+Object.keys(SK_KN).map(k=>'<option value="'+k+'">'+SK_KN[k]+'</option>').join('')+'</select></label>'+
    '<div class="row2"><label class="f">وحدة الشراء<select id="sn-unit" class="inp">'+unitSel('w')+'</select></label>'+
    '<label class="f">الحد الأدنى (اختياري)<input id="sn-min" class="inp num" type="number" inputmode="decimal" min="0" step="any"></label></div>'+
    '<label class="f">سعر الوحدة بالجنيه (اختياري) <small class="muted">سعر الكيلو أو اللتر أو الحبة. من غيره قيمة الهدر والجرد بتطلع صفر.</small><input id="sn-price" class="inp num" type="number" inputmode="decimal" min="0" step="any"></label>'+
    '<div class="err" id="sn-err"></div><div class="actions"><button class="btn pri" data-sk="s-newsave">حفظ</button><button class="btn" data-act="close">إلغاء</button></div>');
}
async function newSave(){
  const t=T(),{$,S,toast,closeModal,uid}=t;const err=m=>{$('#sn-err').textContent=m};
  const name=$('#sn-name').value.trim();if(!name){err('اكتب اسم الخامة');return}
  const kind=$('#sn-kind').value,unit=$('#sn-unit').value,mn=n($('#sn-min').value),pr=n(($('#sn-price')||{}).value);
  const old=K.ings.find(g=>nmz(g.name)===nmz(name));
  if(old&&tracked(old)){err('الخامة دي موجودة في المخزون');return}
  const id=old?old.id:uid('i'),now=Date.now(),ops=[];
  if(old)ops.push(b=>b.set(S.db.doc('ingredients/'+id),Object.assign({stock:true,updatedAt:now},pr>0&&!(n(old.buyPrice)>0)?{buyUnit:unit,buyQty:1,buyPrice:pr,seed:false}:{}),{merge:true}));
  else ops.push(b=>b.set(S.db.doc('ingredients/'+id),{name,kind,buyUnit:unit,buyQty:1,buyPrice:pr>0?pr:0,waste:0,note:'',history:[],seed:!(pr>0),stock:true,updatedAt:now}));
  if(mn>0){const v=r3(mn*U[unit].f);ops.push(b=>b.set(S.db.doc('inv_cfg/main'),{min:{[id]:v}},{merge:true}))}
  if(await commitOps(ops)){closeModal();toast(old?'الخامة كانت موجودة في الوصفات، واتضافت للمخزون':'اتضافت للمخزون ✅')}
}
function manageModal(){
  const {openModal,esc}=T();
  const rows=K.ings.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar',{numeric:true}));
  openModal('<h2>اختار خامات المخزون</h2><p class="muted" style="margin:0">علّم على الخامات اللي عايز تتابع رصيدها وصلاحيتها. اللي مش معلّم بيفضل في الوصفات بس. الرصيد والحركات القديمة ما بتتمسحش لو شلت خامة.</p>'+
    '<label class="search" style="max-width:none"><input id="sm-q" class="inp" type="search" autocomplete="off" placeholder="دوّر"></label>'+
    '<div class="list" id="sm-list" style="max-height:48vh;overflow-y:auto">'+(rows.length?rows.map(g=>'<label class="item" data-smn="'+esc(nmz(g.name))+'" style="cursor:pointer"><div class="who"><input type="checkbox" data-smid="'+esc(g.id)+'" data-was="'+(tracked(g)?1:0)+'" style="width:22px;height:22px"'+(tracked(g)?' checked':'')+'><div><b>'+esc(g.name)+'</b></div></div></label>').join(''):'<div class="empty">مفيش خامات لسه.</div>')+'</div>'+
    '<div class="actions"><button class="btn pri" data-sk="s-mansave">حفظ</button><button class="btn" data-act="close">إلغاء</button></div>');
}
async function manageSave(){
  const {S,toast,closeModal}=T();const ops=[],now=Date.now();let on=0,off=0;
  document.querySelectorAll('#sm-list input[data-smid]').forEach(c=>{
    const was=c.dataset.was==='1';if(c.checked===was)return;
    c.checked?on++:off++;ops.push(b=>b.set(S.db.doc('ingredients/'+c.dataset.smid),{stock:c.checked,updatedAt:now},{merge:true}));
  });
  if(!ops.length){closeModal();return}
  if(await commitOps(ops)){closeModal();toast('اتحدّث المخزون: +'+on+' و -'+off)}
}
function downloadTpl(){
  const {toast}=T();
  loadXlsx().then(()=>{
    const ws=XLSX.utils.aoa_to_sheet([['الاسم','النوع','الوحدة','الحد الأدنى'],['لبن كامل','سائل','لتر',10],['سكر','وزن','كيلو',5],['كاسات ورق 12 أوز','قطعة','حبة',200]]);
    ws['!cols']=[{wch:28},{wch:12},{wch:12},{wch:14}];
    const wi=XLSX.utils.aoa_to_sheet([['تعليمات'],['الاسم: اسم الخامة زي ما بتناديها'],['النوع: وزن أو سائل أو قطعة'],['الوحدة: كيلو أو جرام (للوزن)، لتر أو مل (للسائل)، حبة (للقطعة)'],['الحد الأدنى: اختياري. بنفس الوحدة المكتوبة. تحته هيجيلك تنبيه إن الخامة ناقصة'],['ارفع الملف من زر "رفع Excel" في صفحة المخزون. هتشوف ملخص قبل ما يتسجّل أي حاجة']]);
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'خامات المخزون');XLSX.utils.book_append_sheet(wb,wi,'تعليمات');
    XLSX.writeFile(wb,'tidy-stock-template.xlsx');
  }).catch(()=>toast('مقدرتش أحمّل أداة Excel. جرّب تاني'));
}
function parseStockRows(rows){
  const warns=[],items=[];const seen=new Set();
  rows.slice(1).forEach((r,ix)=>{
    const name=String(r[0]||'').trim();if(!name)return;
    const row='سطر '+(ix+2)+' ('+name+'): ';
    let kind=SK_KIND[String(r[1]||'').trim()],u=String(r[2]||'').trim();u=u?(U[u]?u:(SK_UNIT[u]||null)):'';
    if(u===null){warns.push(row+'الوحدة مش مفهومة');return}
    if(!kind&&u)kind=U[u].k;
    if(!kind){warns.push(row+'اكتب النوع (وزن / سائل / قطعة)');return}
    if(!u)u=BUDEF2[kind];
    if(!SK_UN[kind].includes(u)){warns.push(row+'الوحدة مش مناسبة للنوع');return}
    const k=nmz(name);if(seen.has(k)){warns.push(row+'مكررة في الملف، اتخطّت');return}seen.add(k);
    items.push({name,kind,unit:u,min:n(r[3])});
  });
  return {items,warns};
}
const BUDEF2={w:'kg',v:'l',p:'pc'};
async function readStockXlsx(file){
  const {toast,openModal,esc}=T();
  try{await loadXlsx()}catch(e){toast('مقدرتش أحمّل أداة Excel. جرّب تاني');return}
  const fr=new FileReader();
  fr.onload=()=>{
    let wb;try{wb=XLSX.read(fr.result,{type:'array'})}catch(e){toast('الملف مش سليم');return}
    const sn=wb.SheetNames.find(x=>x.trim()==='خامات المخزون')||wb.SheetNames[0];
    const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,defval:''});
    if(!rows.length||String(rows[0][0]||'').trim()!=='الاسم'){toast('الملف مش قالب المخزون (أول عمود لازم يكون "الاسم")');return}
    const p=parseStockRows(rows);if(p.items.length>400){toast('أقصى عدد 400 خامة في المرة');return}
    const plan={add:[],enable:[],same:0};
    p.items.forEach(x=>{const o=K.ings.find(g=>nmz(g.name)===nmz(x.name));x.old=o||null;if(!o)plan.add.push(x);else if(!tracked(o))plan.enable.push(x);else plan.same++});
    SKX={items:p.items,plan};
    openModal('<h2>مراجعة قبل الرفع</h2><div class="tiles"><div class="stat ok"><b class="num">'+plan.add.length+'</b><span>خامة جديدة</span></div><div class="stat"><b class="num">'+plan.enable.length+'</b><span>من الوصفات وهتتضاف للمخزون</span></div><div class="stat"><b class="num">'+plan.same+'</b><span>موجودة أصلاً</span></div></div>'+
      (p.warns.length?'<div class="fnote">'+p.warns.slice(0,8).map(esc).join('<br>')+(p.warns.length>8?'<br>و'+(p.warns.length-8)+' كمان':'')+'</div>':'')+
      '<div class="actions"><button class="btn pri" data-sk="s-upgo"'+(plan.add.length||plan.enable.length||p.items.some(x=>x.min>0)?'':' disabled')+'>تأكيد الرفع</button><button class="btn" data-act="close">إلغاء</button></div>');
  };
  fr.onerror=()=>toast('مقدرتش أقرا الملف');
  fr.readAsArrayBuffer(file);
}
async function applyStockXlsx(){
  const {S,toast,closeModal,uid}=T();if(!SKX)return;const now=Date.now(),ops=[];
  SKX.items.forEach(x=>{
    let id;
    if(x.old){id=x.old.id;if(!tracked(x.old))ops.push(b=>b.set(S.db.doc('ingredients/'+id),{stock:true,updatedAt:now},{merge:true}))}
    else{id=uid('i');ops.push(b=>b.set(S.db.doc('ingredients/'+id),{name:x.name,kind:x.kind,buyUnit:x.unit,buyQty:1,buyPrice:0,waste:0,note:'',history:[],seed:true,stock:true,updatedAt:now}))}
    if(x.min>0){const v=r3(x.min*U[x.unit].f);ops.push(b=>b.set(S.db.doc('inv_cfg/main'),{min:{[id]:v}},{merge:true}))}
  });
  SKX=null;
  if(await commitOps(ops)){closeModal();toast('اتسجّلت خامات المخزون ✅')}
}

/* ---------- أحداث ---------- */
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-sk]');if(!el)return;const t=T();if(!t)return;const {S,$}=t;
  switch(el.dataset.sk){
    case 's-new':newModal();break;
    case 's-newsave':await newSave();break;
    case 's-manage':manageModal();break;
    case 'more':moreModal();break;
    case 'set-open':setModal();break;
    case 'set-save':await setSave();break;
    case 'setup-hide':K.hideSetup=true;{const {S:S4,$:$4}=T();if(S4.tab==='stock'&&$4('#abody'))$4('#abody').innerHTML=tabStock()}break;
    case 's-prices':goTab('ings');break;
    case 'go-count':goTab('count');break;
    case 'go-po':goTab('po');break;
    case 'm-do':{const g=el.dataset.go;T().closeModal();if(g==='set-open')setModal();else if(g==='s-manage')manageModal();else if(g==='smode'){K.sel=new Set();K.sure=null;const {S:S7,$:$7}=T();if(S7.tab==='stock'&&$7('#abody'))$7('#abody').innerHTML=tabStock()}else goTab(g==='go-po'?'po':'count')}break;
    case 'smode':K.sel=K.sel?null:new Set();K.sure=null;{const {S:S3,$:$3}=T();if(S3.tab==='stock'&&$3('#abody'))$3('#abody').innerHTML=tabStock()}break;
    case 'spick':{const id=el.dataset.id;if(!K.sel)break;K.sel.has(id)?K.sel.delete(id):K.sel.add(id);K.sure=null;redrawSel()}break;
    case 'spickall':{if(!K.sel)break;const rows=visRows(),allOn=rows.every(g=>K.sel.has(g.id));rows.forEach(g=>allOn?K.sel.delete(g.id):K.sel.add(g.id));K.sure=null;redrawSel()}break;
    case 'sunstock':await selAct('unstock');break;
    case 'sdel':await selAct('del');break;
    case 'i-sel':{K.sel=new Set([el.dataset.id]);K.sure=null;const t3=T();t3.closeModal();if(t3.S.tab==='stock'&&t3.$('#abody'))t3.$('#abody').innerHTML=tabStock();t3.toast('الخامة اتحددت. اختار شيل من المخزون أو حذف نهائي من فوق')}break;
    case 's-mansave':await manageSave();break;
    case 's-tpl':downloadTpl();break;
    case 's-up':{const f=$('#sk-file');if(f)f.click()}break;
    case 's-upgo':await applyStockXlsx();break;
    case 'recv':recvModal(el.dataset.id);break;
    case 'waste':wasteModal(el.dataset.id);break;
    case 'recvsave':await recvSave();break;
    case 'wastesave':await wasteSave();break;
    case 'open':itemModal(el.dataset.id);break;
    case 'cfgsave':await cfgSave(el.dataset.id);break;
    case 'discard':await discard(el.dataset.id);break;
    case 'fix':fixModal(el.dataset.id);break;
    case 'fixsave':await fixSave(el.dataset.id,el.dataset.u);break;
    case 'fixdel':await fixDel(el.dataset.id);break;
    case 'f':K.f=el.dataset.f;if(S.tab==='stock')$('#abody').innerHTML=tabStock();break;
    case 'ct-start':CT.on=true;CT.vals={};CT.q='';redrawTab('count');break;
    case 'ct-cancel':CT.on=false;CT.vals={};redrawTab('count');break;
    case 'ct-review':ctReview();break;
    case 'ct-save':await ctSave();break;
    case 'ct-view':ctView(el.dataset.id);break;
    case 'wm-prev':CT.wm=shiftMonth(CT.wm||curMonth(),-1);redrawTab('count');break;
    case 'wm-next':{const m=shiftMonth(CT.wm||curMonth(),1);if(m<=curMonth()){CT.wm=m;redrawTab('count')}}break;
    case 'wm-pick':T().pickMonth(CT.wm||curMonth(),m=>{CT.wm=m;redrawTab('count')});break;
    case 'po-auto':await poAuto();break;
    case 'po-from-stock':if(await poAuto())goTab('po');break;
    case 'goexp':goTab('expiry');break;
    case 'po-new':poNew();break;
    case 'po-open':poOpen(el.dataset.id);break;
    case 'po-del':poRead();PO.d.lines.splice(Number(el.dataset.i),1);poModal();break;
    case 'po-save':if(await poSave()){T().closeModal();T().toast('اتحفظ أمر الشراء');redrawTab('po')}break;
    case 'po-sent':if(await poSave('sent')){T().closeModal();T().toast('اتعلّم إنه اتبعت');redrawTab('po')}break;
    case 'po-wa':{poRead();const p=PO.d;if(p){p.lines=p.lines.filter(l=>n(l.qty)>0);if(await poSave()){window.open(waLink(p),'_blank','noopener');if(p.status==='draft')await poSave('sent');T().closeModal();redrawTab('po')}}}break;
    case 'po-copy':{poRead();const tx=poText(PO.d);try{await navigator.clipboard.writeText(tx);T().toast('اتنسخ النص')}catch(e){T().toast('النسخ مش متاح هنا')}}break;
    case 'po-recv':await poReceive();break;
    case 'po-rm':if(PO.d&&PO.d.id){const {S:SS,wr,toast,closeModal}=T();if(await wr(()=>SS.db.doc('purchase_orders/'+PO.d.id).delete())){PO.list=null;closeModal();toast('اتمسح');redrawTab('po')}}break;
    /* التابلت */
    case 'k-open':whoOpenK();break;
    case 'k-use':await exUse(el.dataset.id,el.dataset.t);break;
    case 'k-exopen':K.preMode='use';whoOpenK();break;
    case 'k-mode':KS.mode=el.dataset.m;KS.item=null;KS.q='';kDraw();break;
    case 'k-item':KS.item=el.dataset.id;KS.unit=null;KS.exp='none';KS.rd='d0';KS.rs=null;kDraw();break;
    case 'k-unit':KS.unit=el.dataset.u;pressOnly('#k-units',el);break;
    case 'k-rd':{KS.rd=el.dataset.d;pressOnly('#k-rds',el);const w=$('#k-rdwrap');if(w)w.hidden=KS.rd!=='date';const nn=$('#k-expnote');if(nn)nn.textContent=kExpNote()}break;
    case 'k-exp':{KS.exp=el.dataset.e;pressOnly('#k-exps',el);const w=$('#k-datewrap');if(w)w.hidden=KS.exp!=='date';const nn=$('#k-expnote');if(nn)nn.textContent=kExpNote()}break;
    case 'k-rs':KS.rs=Number(el.dataset.r);pressOnly('#k-rss',el);break;
    case 'k-back':KS.item=null;kDraw();break;
    case 'k-save':await kSave();break;
    case 'k-undo':await kUndo(Number(el.dataset.i));break;
  }
});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-sk="open"]')){e.preventDefault();e.target.click()}});
document.addEventListener('input',e=>{
  if(e.target.id==='sm-q'){const q=nmz(e.target.value);document.querySelectorAll('#sm-list [data-smn]').forEach(r=>{r.hidden=!!q&&!r.dataset.smn.includes(q)})}
  if(e.target.id==='stk-q'){K.q=e.target.value;const el=document.getElementById('stk-list');if(el)el.innerHTML=list()}
  if(e.target.id==='ct-q'){CT.q=e.target.value;const el=document.getElementById('ct-list');if(el)el.innerHTML=ctList()}
  if(e.target.dataset&&e.target.dataset.ct){const id=e.target.dataset.ct,g=itemOf(id);CT.vals[id]=e.target.value;const p=document.getElementById('cd-'+id);if(p&&g){const d=ctDiffTxt(g,e.target.value);p.textContent=d.t;p.className='pill '+d.c}const c=document.getElementById('ct-n');if(c)c.textContent=Object.keys(CT.vals).filter(k=>CT.vals[k]!=='').length}
  if(e.target.dataset&&e.target.dataset.pl!=null&&e.target.dataset.pl!==''){poRead();const t=document.getElementById('po-tot');if(t&&PO.d)t.textContent=egp(poTotal(PO.d.lines))}
  if(e.target.dataset&&(e.target.dataset.rvq!=null||e.target.dataset.rvt!=null))rvSumActual();
  if(e.target.id==='k-q'){KS.q=e.target.value;KS._focus=true;kDraw();KS._focus=false}
});
document.addEventListener('change',e=>{
  const x0=e.target;
  if(x0.id==='sk-file'){if(x0.files&&x0.files[0])readStockXlsx(x0.files[0]);x0.value='';return}
  if(x0.id==='k-rdate'){const nn=document.getElementById('k-expnote');if(nn)nn.textContent=kExpNote();return}
  if(x0.id==='sn-kind'){const u=document.getElementById('sn-unit');if(u)u.innerHTML=unitSel(x0.value);return}
  const x=e.target;if(x.id!=='sk-ing')return;const g=itemOf(x.value);const u=document.getElementById('sk-unit');
  if(g&&u)u.innerHTML=unitOpts(g.kind);haveHint();
});
/* بعد الـ modal ما يتقفل نوقف اشتراك التابلت */
new MutationObserver(()=>{const m=document.getElementById('modal');if(m&&m.hidden&&KS.staffId)kClose()}).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['hidden']});

/* الخامات اللي تحت الحد الأدنى (للموظف عند الانصراف). null = مفيش حدود أدنى متظبطة */
async function lowItems(){
  const t=T(),S=t.S,its=itemsPub().filter(g=>g.mn>0);if(!its.length||!S.db)return null;
  const q=await S.db.collection('inv_batches').where('open','==',true).get();
  const bs=t.mapDocs(q).filter(b=>b.open!==false&&n(b.qtyLeft)>0);
  return its.map(g=>({name:g.name,have:bs.filter(b=>b.ingId===g.id).reduce((a,b)=>a+n(b.qtyLeft),0),mn:g.mn,kind:g.kind||'p'})).filter(x=>x.have<x.mn).map(x=>({name:x.name,txt:x.have<=0?'خلصت':'فاضل '+fmtQty(x.have,x.kind)}));
}

/* ================= الصلاحية: استخدم النهارده + عدّاد التوفير ================= */
/* الدفعات اللي قربت تنتهي أو انتهت، الأقرب أول. للتابلت بنستخدم أيام التنبيه الافتراضية */
function exList(){
  return openB().filter(b=>b.exp).map(b=>({b,d:daysTo(b.exp)})).filter(x=>x.d<=alertDays(x.b.ingId)).sort((a,c)=>a.d-c.d);
}
const exWhen=d=>d<0?'منتهية من '+nf(-d,0)+' يوم':d===0?'تنتهي النهارده':d===1?'تنتهي بكره':'بعد '+nf(d,0)+' يوم';
function exBanner(){
  if(window.TIDY&&!window.TIDY.modOk('inv'))return '';
  return '<div id="exban">'+exBannerIn()+'</div>';
}
function exBannerIn(){
  const L=exList();if(!L.length)return '';
  const bad=L.some(x=>x.d<0),{esc}=T();
  const names=L.slice(0,3).map(x=>esc(nmOf(x.b.ingId,x.b.name))).join('، ')+(L.length>3?' و'+(L.length-3)+' كمان':'');
  return '<button class="exban '+(bad?'bad':'warn')+'" data-sk="k-exopen"><span class="exic" aria-hidden="true">⚠</span><span><b>'+(bad?'في خامات انتهت صلاحيتها':'استخدم النهارده قبل ما تنتهي')+'</b><small>'+names+'</small></span><span class="exgo">افتح القايمة</span></button>';
}
function exRefresh(){const el=document.getElementById('exban');if(el)el.innerHTML=exBannerIn()}
function kUseView(el){
  const {esc}=T();const L=exList();
  el.innerHTML='<h2>استخدم النهارده</h2><small class="muted">'+esc(KS.name)+' · الأقرب انتهاء الأول</small>'+kModeBar()+
   (L.length?'<div class="list kl">'+L.map(({b,d})=>{const g=itemOf(b.ingId)||{kind:'p'};
     return '<article class="item"><div class="who"><div><b>'+esc(nmOf(b.ingId,b.name))+'</b><small>'+fmtQty(n(b.qtyLeft),g.kind)+' · '+esc(b.exp)+'</small></div></div><div class="st"><span class="pill '+(d<0?'bad':'warn')+'">'+exWhen(d)+'</span>'+
     (d<0?'<button class="btn sm bad" data-sk="k-use" data-t="waste" data-id="'+esc(b.id)+'">شيلتها (هدر)</button>':'<button class="btn sm pri" data-sk="k-use" data-t="used" data-id="'+esc(b.id)+'">استخدمتها</button>')+'</div></article>'}).join('')+'</div>'
   :'<div class="empty">مفيش حاجة قربت تنتهي. كله تمام ✓</div>')+
   '<div class="kfoot"><button class="btn pri lg" data-act="close">تمام، خلصت</button></div>';
}
async function exUse(id,type){
  const t=T();const {S,wr,toast,uid}=t;const b=openB().find(x=>x.id===id);if(!b||!KS.staffId)return;
  const q=r3(n(b.qtyLeft));if(!(q>0))return;
  const ts=firebase.firestore.FieldValue.serverTimestamp(),bt=S.db.batch();
  bt.update(S.db.doc('inv_batches/'+id),{qtyLeft:0,open:false});
  const mv={type:type==='used'?'used':'waste',ingId:b.ingId,name:b.name,qty:q,batchId:id,date:todayK(),exp:b.exp||null,byId:KS.staffId,byName:KS.name,ts};
  if(type!=='used')mv.reason='انتهت الصلاحية';
  bt.set(S.db.doc('inv_moves/'+uid('m')),mv);
  if(await wr(()=>bt.commit())){toast(type==='used'?'تمام، اتسجّلت ✓':'اتسجّلت هدر');kDraw()}
}
/* للمدير: قيمة المعرّض للهدر + اللي اتوفّر + هدر الصلاحية الشهر ده */
const EX={m:null,rows:null,loading:false};
function exLoad(){
  const t=T();const mo=curMonth();if(EX.loading||(EX.m===mo&&EX.rows))return;
  EX.loading=true;EX.m=mo;
  t.S.db.collection('inv_moves').where('date','>=',mo+'-01').get().then(q=>{EX.rows=t.mapDocs(q).filter(m=>m.type==='used'||(m.type==='waste'&&m.reason==='انتهت الصلاحية'));EX.loading=false;redrawExpiry()}).catch(()=>{EX.rows=[];EX.loading=false;redrawExpiry()});
}
function redrawExpiry(){const {S,$}=T();if(S.view==='admin'&&S.tab==='expiry'&&$('#abody')&&!document.querySelector('#modal .sheet'))$('#abody').innerHTML=tabExpiry()}
function exMoney(){
  const rows=EX.rows||[];let saved=0,lost=0,ns=0;
  rows.forEach(m=>{const v=n(m.qty)*perBase(m.ingId);if(m.type==='used'){saved+=v;ns++}else lost+=v});
  let risk=0;exList().forEach(x=>{risk+=n(x.b.qtyLeft)*perBase(x.b.ingId)});
  return {saved,lost,ns,risk};
}
function exPanel(){
  exLoad();const m=exMoney(),L=exList();
  const tile=(c,v,l)=>'<div class="stat '+c+'"><b class="num">'+v+'</b><span>'+l+'</span></div>';
  return '<section class="sec"><h3>حصيلة الصلاحية · '+monthLabel(curMonth())+'</h3><div class="tiles">'+
    tile('ok',egp(m.saved),'وفّرنا (استُخدمت قبل ما تنتهي)')+tile(m.lost>0?'bad':'ok',egp(m.lost),'هدر انتهاء صلاحية')+tile(m.risk>0?'warn':'ok',egp(m.risk),'معرّض للهدر دلوقتي ('+L.length+' دفعة)')+'</div>'+
    '<small class="muted">"وفّرنا" بيتحسب لما الموظف يدوس "استخدمتها" على دفعة قربت تنتهي من التابلت. القيم بسعر الشراء المسجّل في الخامة.</small></section>';
}
function whoOpenK(){window.ThrillsX&&window.ThrillsX.whoOpen('inv')}
window.ThrillsStock={openMonth:m=>{if(/^\d{4}-\d{2}$/.test(m||''))CT.wm=m},hero:()=>({items:items().map(g=>Object.assign({id:g.id,name:g.name,kind:g.kind,rate:rateOf(g.id),exp:openB().filter(b=>b.ingId===g.id&&b.exp&&daysTo(b.exp)<=alertDays(g.id)).reduce((a,b)=>a+n(b.qtyLeft),0)},state(g.id))),counts:CT.counts,counting:CT.on,need:()=>items().filter(g=>state(g.id).low).reduce((a,g)=>{const p=perBase(g.id);a.v+=suggestQty(g.id)*p;a.n++;if(!(p>0))a.miss++;return a},{v:0,n:0,miss:0})}),homeVals,wasteValue,haveOf:id=>{try{return onHand(id)}catch(e){return 0}},importStockFile:readStockXlsx,tab,clear,sub,ensure,attention,summary,kioskOpen:(id,m)=>{const pm=K.preMode;K.preMode=null;kOpen(id,m||pm)},banner:exBanner,watch:kSub,exList,lowItems,hasItems:()=>itemsPub().length>0,_t:{plan,state,K,KS,onHand,itemsPub}};
})();
