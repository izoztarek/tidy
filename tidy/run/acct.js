/* Thrills - المصروفات وملخص الشهر (الأرباح).
   مفيش تقفيل يومي: المدير بيسجّل أي مصروف بسرعة (وصف + مبلغ)، والملخص بيجمّع المصروفات والمرتبات ومبيعات الشهر.
   collections: expenses, acfg (وclosings القديمة بتتقري بس كمصدر مبيعات لو مفيش رقم مبيعات مكتوب). */
(function(){
'use strict';
const T=()=>window.__T;
const AR='٠١٢٣٤٥٦٧٨٩';
const n=v=>{const x=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[٫,]/g,'.'));return isFinite(x)?x:0};
const r2=x=>Math.round(x*100+(x<0?-1e-9:1e-9))/100;
const nf=x=>Number(x).toLocaleString(window.TLOC,{minimumFractionDigits:0,maximumFractionDigits:2});
const money=x=>nf(x)+' ج';
const sgn=x=>(x>0?'+':x<0?'−':'')+nf(Math.abs(x));
const pad=x=>String(x).padStart(2,'0');
const range=m=>{const p=m.split('-').map(Number);return [m+'-01',m+'-'+pad(new Date(p[0],p[1],0).getDate())]};
const shiftM=(m,d)=>{const p=m.split('-').map(Number);const x=new Date(p[0],p[1]-1+d,1);return x.getFullYear()+'-'+pad(x.getMonth()+1)};
const fmtMonth=m=>{const p=m.split('-').map(Number);return new Date(p[0],p[1]-1,1).toLocaleDateString(window.TLOC,{month:'long',year:'numeric'})};
const dayTxt=k=>new Date(k+'T12:00:00').toLocaleDateString(window.TLOC,{weekday:'short',day:'numeric',month:'short'});
const DRAW='مسحوبات الشركاء';
const CATS=['خامات ومشتريات','مصنع','إيجار','كهرباء ومياه وغاز','صيانة','نظافة وأدوات','تسويق','مواصلات ونقل','أخرى'];
const FROM={drawer:'من الدرج',owner:'شريك دفع من جيبه',bank:'من البنك / انستاباي',credit:'آجل (لسه متدفعش)'};
const LEFT='الفاضل بعد المصروفات',LEFTN='المشتريات محسوبة كلها، حتى اللي لسه في المخزن';   // مش ربح: المخزون اللي في الرف مش مخصوم من المشتريات
const A={month:'',cl:[],ex:[],cfg:{},ok:{c:false,e:false,g:false},unsubs:[],uid:null,subMonth:'',cat:'all',sal:null,salBusy:false,xform:null,lastCat:'أخرى'};

/* ---------- data ---------- */
function sub(){
  const t=T(),S=t.S;const u=S.fbUser&&S.fbUser.uid;if(!S.db||!u)return;
  if(!A.month)A.month=S.today.slice(0,7);
  if(A.uid===u&&A.subMonth===A.month)return;
  A.unsubs.forEach(f=>{try{f()}catch(e){}});A.unsubs=[];A.uid=u;A.subMonth=A.month;A.ok={c:false,e:false,g:false};A.cl=[];A.ex=[];
  const [a,b]=range(A.month),fail=()=>{A.uid=null};
  A.unsubs.push(S.db.collection('closings').where('date','>=',a).where('date','<=',b).onSnapshot(q=>{A.cl=t.mapDocs(q);A.ok.c=true;refresh()},()=>{A.ok.c=true;fail();refresh()}));
  A.unsubs.push(S.db.collection('expenses').where('date','>=',a).where('date','<=',b).onSnapshot(q=>{A.ex=t.mapDocs(q);A.ok.e=true;refresh()},()=>{A.ok.e=true;fail();refresh()}));
  if(!t.seePay())A.ok.g=true;   // T-06: المبيعات وملخص الشهر مع مفتاح المرتبات
  else A.unsubs.push(S.db.doc('acfg/main').onSnapshot(s=>{A.cfg=s.exists?s.data():{};A.ok.g=true;refresh()},()=>{A.ok.g=true;fail();refresh()}));
}
function clear(){
  A.unsubs.forEach(f=>{try{f()}catch(e){}});A.unsubs=[];A.uid=null;A.subMonth='';A.cl=[];A.ex=[];A.cfg={};A.ok={c:false,e:false,g:false};A.month='';A.sal=null;A.cat='all';A.xform=null;
}
const ready=()=>A.ok.c&&A.ok.e&&A.ok.g;
const TABS=['exps','pnl','acc'];
function tabHTML(name){return {exps:tabExps,pnl:tabPnl,acc:tabAcc}[name]()}
function refresh(){
  const t=T();if(!t)return;const {S,$}=t;
  if(S.view!=='admin'||TABS.indexOf(S.tab)<0||!$('#abody'))return;
  const a=document.activeElement;if(a&&a.closest&&a.closest('#abody')&&/INPUT|SELECT|TEXTAREA/.test(a.tagName))return;
  $('#abody').innerHTML=tabHTML(S.tab);
}
function tab(name){sub();return ready()?tabHTML(name):'<div class="empty cloading">جاري التحميل...</div>'}
function monthBar(){
  return '<div class="ctrl stp-row">'+T().monthStepper(A.month,fmtMonth(A.month),'data-aa="mprev"','data-aa="mnext"','data-aa="mpick"')+'</div>';
}
const brs=()=>(T().S.cfg&&T().S.cfg.branches)||[];
/* فروع الشهر (T-74): المفتوحة، ومعاها أي فرع مقفول كان شغال في الشهر ده أو عليه مبيعات أو مصروفات */
const shut=()=>(T().S.cfg&&T().S.cfg.closedBr)||[];
const wasOpen=(b,m)=>b.closed>m+'-01'&&!bornAfter(b,m);
const monthBrs=(m,cfg,ex)=>brs().concat(shut().filter(b=>{const s=cfg&&cfg.salesBr&&cfg.salesBr[m]&&cfg.salesBr[m][b.id];return s!=null&&s!==''||wasOpen(b,m)||spent(ex,b.id)}));
/* keep: تعديل مصروف قديم على فرع مقفول، فرعه يفضل في الاختيارات عشان الحفظ ماينقلوش لفرع تاني */
const brSel=(id,sel,keep)=>{const B=brs().concat(keep?shut().filter(b=>b.id===sel):[]);return B.length>1?'<label class="f">الفرع<select class="inp" id="'+id+'">'+B.map(b=>'<option value="'+T().esc(b.id)+'"'+(b.id===sel?' selected':'')+'>'+T().esc(b.name)+'</option>').join('')+'</select></label>':''};
const defDate=()=>{const S=T().S,[a,b]=range(A.month);return S.today<a||S.today>b?b:S.today};
const EN=()=>window.__lang==='en';
/* T-36: مكان واحد لكتابة المبيعات. خانة لكل فرع لو المحل أكتر من فرع والباقة بتسمح (القواعد بتقبل مبيعات الفروع من Business بس)، وغير كده خانة واحدة للشهر */
const perBr=(m,cfg,ex)=>monthBrs(m,cfg,ex).length>1&&(!window.TIDY||window.TIDY.modOk('acc'));
/* فرع اتضاف بعد الشهر ما خلص مش ناقص منه: وقت الإضافة جوه رقم الفرع (uid). رقم قديم من غير وقت = الفرع مطلوب */
const bornAfter=(b,m)=>{const x=/^b([0-9a-z]{8})[0-9a-z]{1,4}$/.exec(b.id);if(!x)return false;const t=parseInt(x[1],36),p=m.split('-').map(Number);return t>17e11&&t<Date.now()+864e5&&t>=new Date(p[0],p[1],1).getTime()};
const missTxt=(names,ar)=>EN()&&!ar?'Sales for '+names.join(' and ')+' are still missing. Add them to see what is left.':'مبيعات '+names.join(' و')+' لسه ناقصة. اكتبها عشان يظهر الفاضل.';
/* T-38: المصروف السريع في شهر غير الشهر الحالي بينزل آخر يوم فيه، فالتاريخ يتقال قبل الحفظ */
const onDay=()=>{const d=defDate(),t=T().S.today;if(d===t)return '';const o={day:'numeric',month:'long'};if(d.slice(0,4)!==t.slice(0,4))o.year='numeric';const s=new Date(d+'T12:00:00').toLocaleDateString(window.TLOC,o);return '<small class="muted" id="xq-day">'+(EN()?'Will be recorded on '+s+'.':'هيتسجّل يوم '+s+'.')+'</small>'};
const titleOf=x=>(x.note&&String(x.note).trim())||x.cat||'مصروف';

/* ---------- المصروفات ---------- */
function tabExps(){
  const t=T(),{esc}=t;
  const all=A.ex.slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.ts&&b.ts.toMillis?b.ts.toMillis():0)-(a.ts&&a.ts.toMillis?a.ts.toMillis():0));
  const cats=Array.from(new Set(all.map(x=>x.cat))).sort();
  const list=all.filter(x=>A.cat==='all'||x.cat===A.cat);
  const total=r2(list.filter(x=>x.cat!==DRAW).reduce((a,x)=>a+n(x.amount),0));
  const names=Array.from(new Set(all.map(x=>String(x.note||'').trim()).filter(Boolean))).slice(0,60);
  const quick='<form class="qadd" data-aa-form="xquick" autocomplete="off"><label class="f">إيه المصروف؟<input class="inp" id="xq-note" maxlength="150" data-sug="xq-names" placeholder="مثال: تنظيف زجاج" enterkeyhint="next"><datalist id="xq-names">'+names.map(s=>'<option value="'+esc(s)+'">').join('')+'</datalist></label>'+
    '<label class="f">المبلغ (ج)<input class="inp num" id="xq-amt" type="number" inputmode="decimal" min="0" step="any" placeholder="200" enterkeyhint="done"></label>'+
    '<label class="f">النوع<select class="inp" id="xq-cat">'+CATS.concat([DRAW]).map(c=>'<option'+(A.lastCat===c?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label>'+
    brSel('xq-br',A.lastBr||(brs()[0]||{}).id)+
    /* T-35: دايمًا من الدرج ومكتوبة. الضغط عليها بيفتح الاختيارات، وبعد كل مصروف بترجع من الدرج */
    '<div class="f xq-pay"><span>اتدفع إزاي</span><button type="button" class="btn" data-aa="xqfrom">'+FROM.drawer+'</button></div><div id="xq-frl" hidden><label class="f">اتدفع إزاي<select class="inp" id="xq-from">'+Object.keys(FROM).map(k=>'<option value="'+k+'">'+FROM[k]+'</option>').join('')+'</select></label></div>'+
    onDay()+'<button type="submit" class="btn pri" data-aa="xquick">+ سجّل</button><div class="err" id="xq-err"></div></form>';
  return monthBar()+quick+(window.TidyChart&&list.length?TidyChart.btn('exps'):'')+
    '<div class="tiles"><div class="stat"><b class="num">'+nf(total)+'</b><span>إجمالي '+(A.cat==='all'?'المصروفات':esc(A.cat))+'</span></div><div class="stat"><b class="num">'+list.length+'</b><span>عدد البنود</span></div></div>'+
    '<div class="chips">'+['all'].concat(cats).map(c=>'<button class="chip" data-aa="xcat" data-c="'+esc(c)+'" aria-pressed="'+(A.cat===c)+'">'+(c==='all'?'الكل':esc(c))+'</button>').join('')+'</div>'+
    '<div class="list">'+(list.map(x=>'<article class="item rc" data-aa="xedit" data-id="'+esc(x.id)+'" role="button" tabindex="0"><div class="who"><div><b>'+esc(titleOf(x))+'</b><small class="muted">'+esc(dayTxt(x.date))+(x.note?' · '+esc(x.cat):'')+(x.supplier?' · '+esc(x.supplier):'')+'</small></div></div>'+
      '<div class="st"><b class="num">'+money(n(x.amount))+'</b>'+(x.from&&x.from!=='drawer'?'<span class="pill">'+esc(FROM[x.from]||x.from)+'</span>':'')+'</div></article>').join('')||'<div class="empty">مفيش مصروفات. اكتب أول مصروف فوق.</div>')+'</div>';
}
/* رسوم بيانية للمصروفات والأرباح (قابلة للتنزيل كصورة) */
if(window.TidyChart){
  TidyChart.reg('exps',function(){
    const PL=TidyChart.B,ex=A.ex.filter(x=>x.cat!==DRAW);if(!ex.length)return null;
    const byC={},byD={};ex.forEach(x=>{const v=n(x.amount);byC[x.cat]=(byC[x.cat]||0)+v;const d=String(x.date||'').slice(8,10);byD[d]=(byD[d]||0)+v});
    const cs=Object.keys(byC).sort((a,b)=>byC[b]-byC[a]);const tot=cs.reduce((a,c)=>a+byC[c],0);
    const dm=dim(A.month),days=[];for(let i=1;i<=dm;i++){const k=(i<10?'0':'')+i;days.push({l:String(i),v:Math.round((byD[k]||0)*100)/100})}
    const fm=v=>nf(Math.round(v))+' ج';
    return {title:'مصروفات '+fmtMonth(A.month),sub:'إجمالي '+money(Math.round(tot*100)/100)+' · '+ex.length+' بند',shop:(T().S.cfg&&T().S.cfg.shopName)||'',file:'expenses-'+A.month,kinds:[
      {id:'cats',label:'حسب النوع',type:'donut',total:nf(Math.round(tot)),totalLabel:'جنيه',data:cs.slice(0,8).map(c=>({l:c,v:byC[c]})),fmt:fm},
      {id:'bars',label:'ترتيب الأنواع',type:'hbar',data:cs.slice(0,12).map(c=>({l:c,v:byC[c]})),fmt:fm},
      {id:'daily',label:'يوم بيوم',type:'col',data:days,fmt:v=>nf(Math.round(v)),note:'إجمالي المصروفات في كل يوم من الشهر.'}
    ]};
  });
  TidyChart.reg('pnl',function(){
    const PL=TidyChart.B,p=pnl();
    const cats=Object.keys(p.byCat).sort((a,b)=>p.byCat[b]-p.byCat[a]);
    const fm=v=>nf(Math.round(v))+' ج';
    const flow=[];
    if(p.sales!=null)flow.push({l:'المبيعات',v:p.sales,c:PL.mint});
    flow.push({l:'المصروفات',v:p.exTotal,c:PL.coral});
    if(p.sal!=null)flow.push({l:'مرتبات الموظفين',v:p.sal,c:PL.lav});
    if(p.profit!=null)flow.push({l:p.profit<0?'الناقص بعد المصروفات':LEFT,v:Math.abs(p.profit),c:p.profit<0?PL.coral:PL.yellow});
    const cost=cats.map(c=>({l:c,v:p.byCat[c]}));if(p.sal)cost.push({l:'مرتبات الموظفين',v:p.sal});
    return {title:'ملخص الشهر · '+fmtMonth(A.month),sub:p.profit==null?p.miss?missTxt(p.miss):'اكتب مبيعات الشهر عشان يتحسب الفاضل':(p.profit<0?'الناقص بعد المصروفات '+money(Math.abs(p.profit)):LEFT+' '+money(p.profit)),shop:(T().S.cfg&&T().S.cfg.shopName)||'',file:'pnl-'+A.month,kinds:[
      {id:'flow',label:'المبيعات والتكلفة',type:'hbar',data:flow,fmt:fm,note:'الشرايط كلها بالقيمة المطلقة. '+LEFTN+'.'},
      {id:'cost',label:'التكلفة بالتفصيل',type:'donut',total:fm(p.cost!=null?p.cost:p.exTotal),totalLabel:'إجمالي التكلفة',data:cost.slice(0,8),fmt:fm}
    ]};
  });
}
function xForm(id){
  const t=T(),{S,esc,openModal}=t;const x=id?A.ex.find(e=>e.id===id):null;
  const d=x||{date:defDate(),cat:A.lastCat,amount:'',supplier:'',from:'drawer',payer:'',note:''};
  A.xform={id:id||null};
  const cats=CATS.concat([DRAW]);if(d.cat&&cats.indexOf(d.cat)<0)cats.push(d.cat);
  openModal('<div class="pf acf"><h2>'+(x?'تعديل مصروف':'مصروف جديد')+'</h2>'+
    '<label class="f">إيه المصروف؟<input class="inp" id="xf-note" maxlength="150" value="'+esc(d.note||'')+'" placeholder="مثال: تنظيف زجاج"></label>'+
    '<label class="f">المبلغ (ج)<input class="inp num" id="xf-amt" type="number" inputmode="decimal" min="0" step="any" value="'+esc(d.amount)+'"></label>'+
    '<label class="f">التاريخ<input class="inp" id="xf-date" type="date" value="'+esc(d.date)+'"></label>'+
    '<label class="f">النوع<select class="inp" id="xf-cat">'+cats.map(c=>'<option'+(d.cat===c?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select><small>"'+DRAW+'" مش بتتحسب مصروف في ملخص الشهر.</small></label>'+
    brSel('xf-br',d.branch||(brs()[0]||{}).id,1)+
    '<details class="adv"><summary>تفاصيل تانية (اختياري)</summary>'+
    '<label class="f">المورّد / اللي اشتريت منه<input class="inp" id="xf-sup" maxlength="60" value="'+esc(d.supplier||'')+'"></label>'+
    '<label class="f">اتدفع إزاي<select class="inp" id="xf-from">'+['drawer','owner','bank','credit'].map(k=>'<option value="'+k+'"'+(d.from===k?' selected':'')+'>'+FROM[k]+'</option>').join('')+'</select></label>'+
    '<label class="f">مين دفع (لو شريك)<input class="inp" id="xf-payer" maxlength="40" value="'+esc(d.payer||'')+'"></label></details>'+
    '<div class="err" id="xf-err"></div>'+
    '<div class="actions"><button class="btn pri" data-aa="xsave">حفظ</button>'+(x&&t.isBoss()?'<button class="btn bad" data-aa="xdel" data-id="'+esc(id)+'">حذف</button>':'')+'<button class="btn" data-act="close">إلغاء</button></div></div>');
}
function expDoc(old,v){
  const S=T().S;
  return {date:v.date,branch:v.branch||(old?old.branch:((S.cfg.branches||[])[0]||{}).id)||'',cat:v.cat,amount:v.amount,supplier:v.supplier||'',note:v.note||'',from:v.from,payer:v.payer||'',by:(S.fbUser&&S.fbUser.email)||'',ts:firebase.firestore.FieldValue.serverTimestamp()};
}
async function saveX(){
  const t=T(),{S,$,wr,toast,closeModal}=t;const err=m=>{$('#xf-err').textContent=m};
  const date=$('#xf-date').value,amount=r2(n($('#xf-amt').value));
  if(!date)return err('اختار التاريخ');if(!(amount>0))return err('اكتب المبلغ');
  const old=A.xform.id?A.ex.find(e=>e.id===A.xform.id):null;
  const doc=expDoc(old,{date,amount,cat:$('#xf-cat').value,note:$('#xf-note').value.trim(),supplier:$('#xf-sup').value.trim(),from:$('#xf-from').value,payer:$('#xf-payer').value.trim(),branch:$('#xf-br')?$('#xf-br').value:''});
  /* رقم ثابت للمصروف الجديد: لو الضغط اتكرر أو اتعاد الحفظ بيكتب نفس المستند مش واحد تاني */
  const eid=A.xform.id||(A.xform.nid=A.xform.nid||t.uid('ex'));
  if(await wr(()=>S.db.doc('expenses/'+eid).set(doc))){A.lastCat=doc.cat;A.xform=null;closeModal();toast('اتحفظ')}
}
async function saveQuick(){
  const t=T(),{S,$,wr,toast}=t;const err=m=>{const e=$('#xq-err');if(e)e.textContent=m};
  const note=$('#xq-note').value.trim(),amount=r2(n($('#xq-amt').value)),cat=$('#xq-cat').value;
  if(!(amount>0))return err('اكتب المبلغ');if(!note&&cat==='أخرى')return err('اكتب إيه المصروف');
  const brEl=$('#xq-br');const doc=expDoc(null,{date:defDate(),amount,cat,note,from:$('#xq-from').value,branch:brEl?brEl.value:''});if(brEl)A.lastBr=brEl.value;
  const qid=A.qid||(A.qid=t.uid('ex'));
  if(await wr(()=>S.db.doc('expenses/'+qid).set(doc))){
    A.qid=null;A.lastCat=cat;toast('اتسجّل '+money(amount));
    if(S.view==='admin'&&$('#abody')&&S.tab==='exps'){$('#abody').innerHTML=tab('exps');const q=$('#xq-note');if(q)q.focus()}
  }
}

/* ---------- ملخص الشهر ---------- */
function brSales(cfg,month,ex){const o=cfg.salesBr&&cfg.salesBr[month]||{},m={};let sum=0;monthBrs(month,cfg,ex).forEach(b=>{const w=o[b.id]!=null&&o[b.id]!=='';m[b.id]=w?r2(n(o[b.id])):null;sum+=m[b.id]||0});return {m,sum:r2(sum)}}   // null = لسه ما اتكتبتش، و0 = اتكتبت صفر
/* نفس منطق المبيعات بس من غير ما يعتمد على حالة التبويب (للرئيسية): cfg=acfg/main, cl=إقفالات الشهر */
/* T-75: فرع عليه مصروف في الشهر = مبيعاته مطلوبة، حتى لو اتضاف بعده */
const spent=(ex,id)=>(ex||[]).some(x=>x.branch===id&&x.cat!==DRAW&&n(x.amount)>0);
function salesCalc(cfg,cl,month,ex){
  const all=monthBrs(month,cfg,ex),sb=brSales(cfg,month,ex),old1=all.filter(b=>spent(ex,b.id)||(b.closed?wasOpen(b,month):!bornAfter(b,month))),miss=(old1.length?old1:all).filter(b=>sb.m[b.id]==null).map(b=>b.name),per=perBr(month,cfg,ex);
  if(per&&sb.sum>0)return miss.length?{v:null,src:'branches',miss}:{v:sb.sum,src:'branches'};
  const m=cfg.sales&&cfg.sales[month];
  if(m!==undefined&&m!==null&&m!=='')return {v:r2(n(m)),src:'manual'};
  if(!per&&sb.sum>0&&!miss.length)return {v:sb.sum,src:'branches'};
  const old=r2(cl.reduce((a,c)=>a+n(c.pos&&c.pos.total),0));
  return old>0?{v:old,src:'closings'}:{v:null,src:''};
}
function salesOf(){return salesCalc(A.cfg,A.cl,A.month,A.ex)}
function dim(m){const y=+m.slice(0,4),mo=+m.slice(5,7);return new Date(y,mo,0).getDate()}
function pnlCalc(ex,cfg,cl,month,salCents){
  const byCat={};let draws=0,exTotal=0;
  ex.forEach(x=>{const a=n(x.amount);if(x.cat===DRAW)draws+=a;else{byCat[x.cat]=(byCat[x.cat]||0)+a;exTotal+=a}});
  const sal=salCents==null?null:r2(salCents/100);
  const s=salesCalc(cfg,cl,month,ex),cost=sal==null?null:r2(exTotal+sal);
  const profit=(s.v==null||cost==null)?null:r2(s.v-cost);
  return {sales:s.v,salesSrc:s.src,miss:s.miss||null,byCat,draws:r2(draws),exTotal:r2(exTotal),sal,cost,profit};
}
function pnl(){return pnlCalc(A.ex,A.cfg,A.cl,A.month,A.sal&&A.sal.month===A.month&&A.sal.res?A.sal.res.cents:null)}
function loadSal(){
  const P=window.ThrillsPay;if(!P||!P.salaryCost)return;
  if(A.sal&&A.sal.month===A.month&&Date.now()-A.sal.ts<20000)return;
  if(A.salBusy)return;A.salBusy=true;const m=A.month;
  P.salaryCost(m).then(res=>{A.sal={month:m,res,ts:Date.now()}}).catch(()=>{A.sal={month:m,res:null,ts:Date.now()}}).then(()=>{A.salBusy=false;refresh()});
}
function tabPnl(){
  const t=T(),{esc}=t;loadSal();
  const p=pnl(),cats=Object.keys(p.byCat).sort((a,b)=>p.byCat[b]-p.byCat[a]);
  const row=(l,v,cls)=>'<div class="sr'+(cls?' '+cls:'')+'"><span>'+l+'</span><b class="num">'+v+'</b></div>';
  const pc=v=>p.sales?' <small class="muted">'+Math.round(v/p.sales*100)+'٪</small>':'';
  const sv=A.cfg.sales&&A.cfg.sales[A.month],salesVal=sv!=null&&sv!==''?sv:p.salesSrc==='branches'&&p.sales!=null?p.sales:'',per=perBr(A.month,A.cfg,A.ex),sb=brSales(A.cfg,A.month,A.ex);
  const oldNote='الرقم ده جاي من التقفيلات القديمة. اكتب رقم عشان يحل مكانها.',miss=p.miss?'<div class="fnote" data-miss>'+esc(missTxt(p.miss))+'</div>':'';
  const salesBox=per?monthBrs(A.month,A.cfg,A.ex).map(b=>'<label class="f">'+esc(b.name)+'<input class="inp num" type="number" inputmode="decimal" min="0" step="any" data-acfg="salesBr:'+esc(b.id)+'" value="'+(sb.m[b.id]==null?'':sb.m[b.id])+'" placeholder="من تقرير الكاشير"></label>').join('')+(miss||(p.sales!=null?row('مبيعات الشهر',money(p.sales),'big'):''))+'<small class="muted">'+(p.salesSrc==='closings'?oldNote:'اكتبها مرة واحدة في الشهر. مجموعها هو مبيعات الشهر في الملخص.')+'</small>':
    '<label class="f">مبيعات الشهر (ج)<input class="inp num" type="number" inputmode="decimal" min="0" step="any" data-acfg="sales" value="'+esc(salesVal)+'" placeholder="'+(p.salesSrc==='closings'?esc(String(p.sales)):'اكتب إجمالي مبيعات الشهر')+'"><small>'+(p.salesSrc==='closings'?oldNote:'من تقرير الكاشير. بيتسجّل مرة واحدة في الشهر.')+'</small></label>';
  return monthBar()+(window.TidyChart&&(p.exTotal>0||p.sales>0)?TidyChart.btn('pnl'):'')+
    '<section class="sum"><h3>المبيعات</h3>'+salesBox+'</section>'+
    '<section class="sum"><h3>المصروفات</h3>'+(cats.map(c=>row(esc(c),money(p.byCat[c])+pc(p.byCat[c]))).join('')||'<div class="muted">مفيش مصروفات متسجّلة</div>')+
    row('إجمالي المصروفات',money(p.exTotal),'big')+row('مرتبات الموظفين'+(A.sal&&A.sal.res&&A.sal.res.locked?'':' <small class="muted">(تقديري لحد ما الشهر يتقفل)</small>'),p.sal==null?'...':money(p.sal)+pc(p.sal))+
    row('إجمالي التكلفة',p.cost==null?'...':money(p.cost),'big')+'</section>'+
    '<section class="sum"><h3>'+LEFT+'</h3><small class="muted">'+LEFTN+'.</small>'+(p.profit==null?'<div class="muted">'+(p.miss?esc(missTxt(p.miss)):p.sales==null?'اكتب مبيعات الشهر فوق عشان يتحسب الفاضل.':'بيتحسب...')+'</div>':
      (p.profit<0?'<div class="fnote" style="background:var(--bad-bg,#fbe3df);color:var(--bad,#a33)">المصروفات والمرتبات أكبر من المبيعات الشهر ده.</div>':'')+row('المبيعات − المصروفات − المرتبات',money(p.profit),'big')+(p.sales?row('الفاضل من المبيعات',Math.round(p.profit/p.sales*100)+'٪')+row('المصروفات من المبيعات',Math.round(p.exTotal/p.sales*100)+'٪')+row('المرتبات من المبيعات',p.sal==null?'...':Math.round(p.sal/p.sales*100)+'٪'):'')+row('متوسط الفاضل في اليوم',money(r2(p.profit/dim(A.month))))+
      (p.draws?row('اتسحب فعلاً (شركا)',money(p.draws)):''))+'</section>'+
    '<small class="muted">تكلفة الخامات هنا = المشتريات المسجّلة في المصروفات.</small>'+
    '<div class="actions"><button class="btn" data-aa="csv">تصدير Excel</button></div>';
}
function saveCsv(name,data){
  const csv='﻿'+data.map(r=>r.map(c=>'"'+String(c==null?'':c).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  try{const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)}
  catch(e){T().toast('مقدرتش أنزّل الملف')}
}
function csv(){
  const p=pnl(),out=[['البند','القيمة'],['مبيعات الشهر',p.sales==null?'':p.sales]];
  Object.keys(p.byCat).forEach(c=>out.push(['مصروف: '+c,p.byCat[c]]));
  out.push(['إجمالي المصروفات',p.exTotal],['مرتبات',p.sal==null?'':p.sal],['إجمالي التكلفة',p.cost==null?'':p.cost],[LEFT,p.profit==null?'':p.profit],['ملحوظة',p.miss?missTxt(p.miss,1):LEFTN],['مسحوبات الشركاء',p.draws]);
  out.push([],['المصروفات'],['التاريخ','البند','النوع','المبلغ','المورّد','اتدفع','الفرع']);
  A.ex.slice().sort((a,b)=>a.date<b.date?-1:1).forEach(x=>out.push([x.date,x.note||'',x.cat,x.amount,x.supplier||'',FROM[x.from]||x.from,brName(x.branch)]));
  saveCsv('tidy-accounts-'+A.month+'.csv',out);
}


/* ---------- تقرير المحاسب ومقارنة الفروع ---------- */
const brName=id=>{const b=brs().concat(shut()).find(x=>x.id===id);return b?b.name:(id?String(id):'—')};
function accData(){
  const p=pnl(),by={},pay={};let credit=0;
  const ids=monthBrs(A.month,A.cfg,A.ex).map(b=>b.id);
  A.ex.forEach(x=>{if(x.cat===DRAW)return;const id=x.branch&&ids.indexOf(x.branch)>=0?x.branch:(ids[0]||'');by[id]=r2((by[id]||0)+n(x.amount));const f=x.from||'drawer';pay[f]=r2((pay[f]||0)+n(x.amount))});
  credit=pay.credit||0;
  const sb=brSales(A.cfg,A.month,A.ex);
  return {p,by,pay,credit,sb,ids};
}
function accRows(d){
  return d.ids.map(id=>{const s=d.sb.m[id],e=d.by[id]||0;return {id,name:brName(id),sales:s==null?null:s,exp:e,net:s==null?null:r2(s-e)}});
}
function tabAcc(){
  const t=T(),{esc}=t;loadSal();const d=accData(),p=d.p,rows=accRows(d),multi=rows.length>1;
  const row=(l,v,cls)=>'<div class="sr'+(cls?' '+cls:'')+'"><span>'+l+'</span><b class="num">'+v+'</b></div>';
  const cats=Object.keys(p.byCat).sort((a,b)=>p.byCat[b]-p.byCat[a]);
  const pc=v=>p.exTotal?' <small class="muted">'+Math.round(v/p.exTotal*100)+'٪</small>':'';
  const cmp=multi?'<section class="sum"><h3>مقارنة الفروع</h3><div class="scroll"><table class="tbl" style="min-width:0"><thead><tr><th>الفرع</th><th>المبيعات</th><th>المصروفات</th><th>الصافي قبل المرتبات</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td class="num">'+(r.sales==null?'—':nf(r.sales))+'</td><td class="num">'+nf(r.exp)+'</td><td class="num '+(r.net<0?'neg':'')+'">'+(r.net==null?'—':sgn(r.net))+'</td></tr>').join('')+'</tbody></table></div><small class="muted">المرتبات مش موزّعة على الفروع، فبتظهر في الإجمالي بس.</small><div class="actions"><button class="btn" data-act="tab" data-t="pnl">افتح ملخص الشهر</button></div></section>':'';
  return monthBar()+
    '<details class="tip"><summary>معلومة عن الصفحة</summary><p>تقرير جاهز تديه للمحاسب: كل الأرقام بتتجمّع من المصروفات والمرتبات والمبيعات المسجّلة.</p></details>'+(p.miss?'<div class="fnote" data-miss>'+esc(missTxt(p.miss))+'</div>':'')+
    '<section class="sum"><h3>الخلاصة</h3>'+row('المبيعات',p.sales==null?'—':money(p.sales))+row('المصروفات',money(p.exTotal))+row('المرتبات',p.sal==null?'...':money(p.sal))+row(LEFT,p.profit==null?'—':money(p.profit),'big')+'<small class="muted">'+LEFTN+'.</small>'+(d.credit?row('مصروفات آجلة لسه متدفعتش',money(d.credit)):'')+(p.draws?row('مسحوبات الشركاء',money(p.draws)):'')+'</section>'+
    cmp+
    '<section class="sum"><h3>المصروفات حسب النوع</h3>'+(cats.map(c=>row(esc(c),money(p.byCat[c])+pc(p.byCat[c]))).join('')||'<div class="muted">مفيش مصروفات</div>')+'</section>'+
    '<section class="sum"><h3>اتدفعت إزاي</h3>'+(Object.keys(d.pay).map(k=>row(esc(FROM[k]||k),money(d.pay[k]))).join('')||'<div class="muted">—</div>')+'</section>'+
    '<div class="actions"><button class="btn pri" data-aa="print">طباعة / PDF</button><button class="btn" data-aa="acsv">تصدير Excel</button></div>';
}
function printReport(){
  const t=T(),{S,esc,toast}=t;const d=accData(),p=d.p,rows=accRows(d);
  const shop=(S.cfg&&S.cfg.shopName)||'المحل';
  const tb=(h,r)=>'<table><thead><tr>'+h.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+r.map(c=>'<tr>'+c.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const body='<h1>'+esc(shop)+' — تقرير '+esc(fmtMonth(A.month))+'</h1>'+
    '<h2>الخلاصة</h2>'+tb(['البند','القيمة'],[['المبيعات',p.sales==null?'—':money(p.sales)],['المصروفات',money(p.exTotal)],['المرتبات',p.sal==null?'—':money(p.sal)],[LEFT,p.profit==null?'—':money(p.profit)],['ملحوظة',p.miss?missTxt(p.miss,1):LEFTN],['مسحوبات الشركاء',money(p.draws)],['مصروفات آجلة',money(d.credit)]])+
    (rows.length>1?'<h2>مقارنة الفروع</h2>'+tb(['الفرع','المبيعات','المصروفات','الصافي قبل المرتبات'],rows.map(r=>[r.name,r.sales==null?'—':nf(r.sales),nf(r.exp),r.net==null?'—':sgn(r.net)])):'')+
    '<h2>المصروفات حسب النوع</h2>'+tb(['النوع','المبلغ'],Object.keys(p.byCat).sort((a,b)=>p.byCat[b]-p.byCat[a]).map(c=>[c,money(p.byCat[c])]))+
    '<h2>تفاصيل المصروفات</h2>'+tb(['التاريخ','البند','النوع','الفرع','المبلغ','اتدفع'],A.ex.slice().sort((a,b)=>a.date<b.date?-1:1).map(x=>[x.date,x.note||'',x.cat,brName(x.branch),nf(n(x.amount)),FROM[x.from]||x.from||'']));
  const w=window.open('','_blank');if(!w){toast('المتصفح منع نافذة الطباعة');return}
  w.document.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقرير '+esc(fmtMonth(A.month))+'</title><style>body{font-family:system-ui,"Segoe UI",Tahoma,sans-serif;padding:24px;color:#111}h1{font-size:20px}h2{font-size:15px;margin:18px 0 6px}table{border-collapse:collapse;width:100%;font-size:13px}th,td{border:1px solid #bbb;padding:5px 8px;text-align:start}th{background:#f1f1f1}</style></head><body>'+body+'</body></html>');
  w.document.close();w.focus();setTimeout(()=>{try{w.print()}catch(e){}},300);
}
function accCsv(){
  const d=accData(),p=d.p,rows=accRows(d),out=[['تقرير '+fmtMonth(A.month)],['المبيعات',p.sales==null?'':p.sales],['المصروفات',p.exTotal],['المرتبات',p.sal==null?'':p.sal],[LEFT,p.profit==null?'':p.profit],['ملحوظة',p.miss?missTxt(p.miss,1):LEFTN],['مصروفات آجلة',d.credit],['مسحوبات الشركاء',p.draws],[]];
  if(rows.length>1){out.push(['مقارنة الفروع'],['الفرع','المبيعات','المصروفات','الصافي قبل المرتبات']);rows.forEach(r=>out.push([r.name,r.sales==null?'':r.sales,r.exp,r.net==null?'':r.net]));out.push([])}
  out.push(['تفاصيل المصروفات'],['التاريخ','البند','النوع','الفرع','المبلغ','المورّد','اتدفع']);
  A.ex.slice().sort((a,b)=>a.date<b.date?-1:1).forEach(x=>out.push([x.date,x.note||'',x.cat,brName(x.branch),x.amount,x.supplier||'',FROM[x.from]||x.from||'']));
  saveCsv('accountant-report-'+A.month+'.csv',out);
}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-aa]');if(!el)return;const t=T();if(!t)return;const {S,$,toast}=t;const a=el.dataset.aa;
  const rerender=()=>{if(S.view==='admin'&&$('#abody')&&TABS.indexOf(S.tab)>=0)$('#abody').innerHTML=tab(S.tab)};
  const setMonth=m=>{A.month=m;A.sal=null;rerender()};
  switch(a){
    case 'mprev':setMonth(shiftM(A.month,-1));break;
    case 'mnext':setMonth(shiftM(A.month,1));break;
    case 'mpick':t.pickMonth(A.month,setMonth);break;
    case 'xquick':e.preventDefault();await saveQuick();break;
    case 'xqfrom':el.closest('.xq-pay').hidden=true;$('#xq-frl').hidden=false;break;
    case 'xedit':xForm(el.dataset.id);break;
    case 'xsave':await saveX();break;
    case 'xdel':{const {wr,closeModal}=t;const id=el.dataset.id,x=A.ex.find(e=>e.id===id)||{};
      /* ضغطتين ورا بعض بسرعة مش تأكيد: التانية تتحسب بعد نص ثانية */
      if(el.dataset.sure==='1'&&Date.now()-el.dataset.at<500)break;
      if(el.dataset.sure!=='1'){el.dataset.sure='1';el.dataset.at=Date.now();el.classList.add('xsure');el.textContent=EN()?'Delete '+titleOf(x)+', '+nf(n(x.amount))+' EGP? Tap again to delete.':'تحذف '+titleOf(x)+'، '+money(n(x.amount))+'؟ اضغط تاني للحذف.';break}
      if(await wr(()=>{const b=S.db.batch();b.delete(S.db.doc('expenses/'+id));t.olog(b,'exp-del',id,titleOf(x),{amount:x.amount==null?null:x.amount,date:x.date||'',cat:x.cat||''});return b.commit()})){closeModal();toast('اتحذف')}}break;
    case 'xcat':A.cat=el.dataset.c;rerender();break;
    case 'csv':csv();break;
    case 'print':printReport();break;
    case 'acsv':accCsv();break;
  }
});
document.addEventListener('submit',e=>{if(e.target.matches&&e.target.matches('[data-aa-form="xquick"]')){e.preventDefault();saveQuick()}});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-aa="xedit"]')){e.preventDefault();e.target.click()}});
document.addEventListener('change',async e=>{
  const x=e.target;if(!x||!x.dataset||!x.dataset.acfg)return;
  const t=T(),{S,wr,toast}=t;const k=x.dataset.acfg;let doc;
  if(k.indexOf('salesBr:')===0){const raw=String(x.value).trim();doc={salesBr:{[A.month]:{[k.slice(8)]:raw===''?firebase.firestore.FieldValue.delete():r2(n(raw))}}}}
  else if(k==='sales'){const raw=String(x.value).trim();doc={sales:{[A.month]:raw===''?firebase.firestore.FieldValue.delete():r2(n(raw))}}}
  else doc={[k]:x.value};
  x.blur();
  if(await wr(()=>S.db.doc('acfg/main').set(doc,{merge:true}))){toast('اتحفظ');if(window.ThrillsDash)window.ThrillsDash.invalidate()}   // الرئيسية ماتفضلش بفاضل قديم 5 دقايق
});
/* الصفحة مابتتحدّثش والمؤشر جوه خانة. لما يخرج منها الأرقام تتحدّث، عشان مايفضلش فاضل قديم ظاهر */
document.addEventListener('focusout',e=>{if(e.target.dataset&&e.target.dataset.acfg)setTimeout(refresh,60)});

/* T-77: رقم الرئيسية يفتح شهره. والنوع بيرجع "الكل" عشان الإجمالي يبقى نفس رقم الرئيسية */
function openMonth(m){if(!/^\d{4}-\d{2}$/.test(m||''))return;A.cat='all';if(A.month!==m){A.month=m;A.sal=null}}
window.ThrillsAcct={openMonth,missTxt,hero:()=>ready()?{month:A.month,cat:A.cat,ex:A.ex,pnl:pnl(),DRAW,range,shiftM}:null,tab,clear,monthPnl:pnlCalc,_t:{r2,pnl,salesOf,accData}};
})();
