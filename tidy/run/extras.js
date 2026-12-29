/* Thrills - إضافات: تبديل الشيفت من الموظف، سجل الموظف والموظف المثالي، تسجيل البنود المالية من الداشبورد، النسخة الاحتياطية. */
(function(){
'use strict';
const T=()=>window.__T;
const AR='٠١٢٣٤٥٦٧٨٩';
const num=v=>{const x=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[٫,]/g,'.'));return isFinite(x)?x:0};
const nf=x=>Number(x).toLocaleString(window.TLOC,{maximumFractionDigits:2});
const tsMs=v=>v&&v.toMillis?v.toMillis():(typeof v==='number'?v:0);
const FT={late_ok:'إعفاء تأخير',advance:'سلفة',bonus:'مكافأة',penalty:'جزاء',leave:'إجازة بإذن',absent_ok:'غياب بعذر (معفى)',shortage:'عجز كاشير',short:'خصم يوم ناقص',short_ok:'إعفاء يوم ناقص',off_ot:'شغل يوم إجازة: إضافي',off_ok:'شغل يوم إجازة: من غير زيادة'};
const SWD=7;                       // الموظف يقدر يبدّل لحد كام يوم قدّام
const state={fin:null,swap:null};

/* ---------- تبديل الشيفت من الموظف ---------- */
function swapOpen(meId){
  const t=T(),{S,esc,openModal,addDays,fmtDate}=t;const me=S.staff.find(x=>x.id===meId);if(!me)return;
  state.swap={a:meId,d:S.today,b:''};swapDraw();
}
function swapDraw(){
  const t=T(),{S,esc,openModal,addDays,fmtDate}=t,w=state.swap;if(!w)return;
  const me=S.staff.find(x=>x.id===w.a);if(!me)return;
  const days=[];for(let i=0;i<=SWD;i++)days.push(addDays(S.today,i));
  const busy=(st,k)=>!!t.swapOf(st,k);
  const others=S.staff.filter(s=>s.active!==false&&s.id!==me.id).sort((x,y)=>x.name.localeCompare(y.name,'ar',{numeric:true}));
  const opts='<option value="">اختار زميلك</option>'+others.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===w.b?' selected':'')+(busy(s,w.d)?' disabled':'')+'>'+esc(s.name)+' - '+esc(t.swTxt(s,w.d))+(busy(s,w.d)?' · عليه تبديل':'')+'</option>').join('');
  const B=S.staff.find(x=>x.id===w.b);
  const prev=B?'<div class="sec" style="padding:12px"><div><b>إنت</b>: '+esc(t.swTxt(me,w.d))+' ← <b>'+esc(t.swTxt(B,w.d))+'</b></div><div><b>'+esc(B.name)+'</b>: '+esc(t.swTxt(B,w.d))+' ← <b>'+esc(t.swTxt(me,w.d))+'</b></div></div>':'<small>اختار اليوم وزميلك.</small>';
  const mine=busy(me,w.d);
  t.openModal('<h2>تبديل شيفت</h2><label class="f">اليوم<select id="xs-d" class="inp">'+days.map(k=>'<option value="'+k+'"'+(k===w.d?' selected':'')+'>'+esc(fmtDate(k))+(k===S.today?' (النهارده)':'')+'</option>').join('')+'</select></label>'+
    '<label class="f">مع مين؟<select id="xs-b" class="inp">'+opts+'</select></label>'+
    (mine?'<span class="pill warn">إنت عليك تبديل في اليوم ده</span>':prev)+
    '<div class="err" id="xs-err"></div><div class="actions"><button class="btn pri" data-xa="swap-go"'+(mine||!B?' disabled':'')+'>تأكيد التبديل</button><button class="btn" data-act="close">رجوع</button></div>'+
    '<small>التبديل بيتم فوراً لليوم ده بس، والمدير بيتبلّغ باسمك ووقت التبديل.</small>');
  document.getElementById('xs-d').onchange=e=>{w.d=e.target.value;w.b='';swapDraw()};
  document.getElementById('xs-b').onchange=e=>{w.b=e.target.value;swapDraw()};
}
async function swapGo(){
  const t=T(),{S,wr,toast,closeModal,push,fmtDate,uid}=t,w=state.swap;if(!w)return;
  const A=S.staff.find(x=>x.id===w.a),B=S.staff.find(x=>x.id===w.b),k=w.d,err=m=>{const e=document.getElementById('xs-err');if(e)e.textContent=m};
  if(!A||!B||A.id===B.id)return err('اختار زميلك');
  if(k<S.today)return err('اليوم ده عدّى');
  if(t.swapOf(A,k)||t.swapOf(B,k))return err('حد منكم عليه تبديل في اليوم ده');
  if(S.att.some(r=>r.date===k&&(r.staffId===A.id||r.staffId===B.id)))return err('حد منكم سجّل حضور اليوم ده خلاص');
  const aNew={shift:t.shiftIdOn(B,k),off:t.isOffOn(B,k)},bNew={shift:t.shiftIdOn(A,k),off:t.isOffOn(A,k)};
  const ta=t.swTxt(A,k),tb=t.swTxt(B,k);
  const id=uid('sw'),doc={date:k,aId:A.id,aName:A.name,bId:B.id,bName:B.name,aNew,bNew,status:'active',by:A.id,ts:firebase.firestore.FieldValue.serverTimestamp()};
  const btn=document.querySelector('[data-xa=swap-go]');if(btn)btn.disabled=true;
  if(await wr(()=>S.db.doc('swapreqs/'+id).set(doc))){
    push('🔄 '+A.name+' بدّل شيفته مع '+B.name+' يوم '+fmtDate(k)+'\n'+A.name+': '+ta+' ← '+tb+'\n'+B.name+': '+tb+' ← '+ta,'swap');
    toast('اتبدّل الشيفت مع '+B.name);closeModal();state.swap=null;t.render();
  }else if(btn)btn.disabled=false;
}

/* ---------- سجل الموظف ---------- */
function bestBanner(){
  const S=T().S,b=S.pub&&S.pub._best;if(!b||!b.name)return '';
  return '<div class="best"><span class="star" aria-hidden="true">★</span><div><b>الموظف المثالي'+(b.label?' · '+T().esc(b.label):'')+'</b><span>'+T().esc(b.name)+(b.note?' — '+T().esc(b.note):'')+'</span></div></div>';
}
const MS={};   // حالة شاشة سجلي: الموظف والشهر
const monthOf=(k,back)=>{const p=k.split('-').map(Number);const d=new Date(p[0],p[1]-1-(back||0),1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
function myRecord(meId,month){
  const t=T(),{S}=t;if(!S.staff.find(x=>x.id===meId))return;
  MS.id=meId;MS.month=month||S.today.slice(0,7);MS.recs=null;MS.lv=null;
  recDraw();
  S.db.collection('leavereqs').where('staffId','==',meId).get().then(q=>{if(MS.id!==meId)return;MS.lv=t.mapDocs(q).sort((x,y)=>x.date<y.date?1:-1).slice(0,6);recDraw()}).catch(()=>{});
  const m=MS.month;
  S.db.collection('attendance').where('date','>=',m+'-01').where('date','<=',m+'-31').get()
    .then(q=>{if(MS.month!==m||MS.id!==meId)return;MS.recs=t.mapDocs(q).filter(r=>r.staffId===meId);recDraw()})
    .catch(()=>{if(MS.month!==m)return;MS.recs=[];MS.err=true;recDraw()});
}
function recDraw(){
  const t=T(),{S,esc,openModal,fmtT,fmtDate,fmtDur,dkey}=t,st=S.staff.find(x=>x.id===MS.id);if(!st)return;
  const m=MS.month,cur=S.today.slice(0,7),prev=monthOf(cur,1);
  const chips='<div class="chips" role="group"><button class="chip" data-xa="rec-month" data-m="'+cur+'" aria-pressed="'+(m===cur)+'">الشهر ده</button><button class="chip" data-xa="rec-month" data-m="'+prev+'" aria-pressed="'+(m===prev)+'">الشهر اللي فات</button></div>';
  let body;
  if(MS.recs==null)body='<div class="empty">بيحمّل...</div>';
  else{
    const recs=MS.recs,start=dkey(st.createdAt||0),days=[];
    const last=m===cur?S.today:m+'-31';
    let late=0,lateMin=0,forgot=0,early=0,absent=0,present=0,mins=0;
    for(let d=1;d<=31;d++){
      const k=m+'-'+String(d).padStart(2,'0');if(k>last||k>S.today)break;
      const rs=recs.filter(r=>r.date===k).sort((a,b)=>a.inAt-b.inAt);
      if(rs.length){
        present++;
        rs.forEach(r=>{if(r.lateMin>0){late++;lateMin+=r.lateMin}if(r.early)early++;
          if(r.outAt)mins+=Math.max(0,(r.outAt-r.inAt)/60000);if(r.forgotOut||(!r.outAt&&Date.now()-r.inAt>=t.OPEN_MAX))forgot++});
        days.push({k,rs});
      }else if(k>=start&&t.dayStatus(st,rs,k)==='absent'){absent++;days.push({k,rs:[],absent:true})}
    }
    const row=x=>{
      if(x.absent)return '<div class="item" style="padding:8px 0"><b>'+esc(fmtDate(x.k))+'</b><span class="pill bad" style="margin-inline-start:auto">مفيش حضور</span></div>';
      return x.rs.map(r=>'<div class="item" style="padding:8px 0;flex-wrap:wrap"><b>'+esc(fmtDate(x.k))+'</b><span class="num muted">'+fmtT(r.inAt)+' ← '+(r.outAt?fmtT(r.outAt):'لسه')+'</span>'+
        '<span style="margin-inline-start:auto;display:flex;gap:6px;flex-wrap:wrap">'+(r.lateMin>0?'<span class="pill warn">متأخر '+fmtDur(r.lateMin)+'</span>':'')+(r.early?'<span class="pill">انصراف بدري</span>':'')+
        (!r.outAt&&Date.now()-r.inAt>=t.OPEN_MAX?'<span class="pill bad">من غير انصراف</span>':'')+'</span></div>').join('')};
    body='<div class="tiles"><div class="stat ok"><b class="num">'+present+'</b><span>يوم حضور</span></div><div class="stat warn"><b class="num">'+late+'</b><span>مرات تأخير'+(lateMin?' · '+fmtDur(lateMin):'')+'</span></div>'+
      '<div class="stat bad"><b class="num">'+absent+'</b><span>أيام من غير حضور</span></div><div class="stat"><b class="num">'+forgot+'</b><span>نسيان انصراف</span></div></div>'+
      '<small class="muted">ساعات الشغل: <b class="num">'+nf(Math.round(mins/6)/10)+'</b> ساعة'+(early?' · انصراف بدري '+early+' مرة':'')+'</small>'+
      '<h3>الأيام</h3>'+(days.length?'<div class="list">'+days.slice().reverse().map(row).join('')+'</div>':'<small class="muted">مفيش تسجيلات في الشهر ده.</small>');
  }
  // من المدير: الموظف المثالي والمكافآت والجزاءات
  const p=S.pub&&S.pub[MS.id],pm=p&&p.month===m?p:null,best=S.pub&&S.pub._best&&S.pub._best.staffId===MS.id;
  const lrow=l=>'<div class="item" style="padding:8px 0"><span>'+esc(String(l.label||'').replace(/^(مكافأة|جزاء)( - )?/,'')||(l.k==='bonus'?'مكافأة':'جزاء'))+'</span><b class="num" style="margin-inline-start:auto;color:var('+(l.k==='bonus'?'--ok':'--bad')+')">'+(l.k==='bonus'?'+':'−')+nf(Math.abs(l.c)/100)+' ج</b></div>';
  const bon=pm?(pm.lines||[]).filter(l=>l.k==='bonus'):[],pen=pm?(pm.lines||[]).filter(l=>l.k==='penalty'):[];
  const mgr='<h3>مكافآت ('+nf(pm?pm.bonus||0:0)+' ج)</h3>'+(bon.length?'<div class="list">'+bon.map(lrow).join('')+'</div>':'<small class="muted">مفيش.</small>')+
    '<h3>جزاءات ('+nf(pm?pm.penalty||0:0)+' ج)</h3>'+(pen.length?'<div class="list">'+pen.map(lrow).join('')+'</div>':'<small class="muted">مفيش.</small>')+
    (pm&&pm.permPen?'<small class="muted">وعليك جزاء استئذان. اسأل المدير عن المبلغ.</small>':'');
  const lv=MS.lv&&MS.lv.length?'<h3>طلبات الإجازة</h3><div class="list">'+MS.lv.map(r=>'<div class="item" style="padding:8px 0"><b>'+esc(fmtDate(r.date))+'</b><small class="muted">'+esc(r.kind||'')+'</small><span class="pill '+(LS[r.status]||LS.pending)[1]+'" style="margin-inline-start:auto">'+(LS[r.status]||LS.pending)[0]+'</span></div>').join('')+'</div>':'';
  openModal('<h2>سجلي · '+esc(st.name)+'</h2>'+(best?'<div class="best"><span class="star">★</span><div><b>مبروك! إنت الموظف المثالي</b></div></div>':'')+chips+lv+body+mgr+
    '<div class="actions"><button class="btn" data-act="close">قفل</button></div>','wide');
}

/* ---------- تسجيل بنود مالية من الداشبورد (للمدير) ---------- */
async function finOpen(preStaff,preType){
  const t=T(),{S,esc,openModal}=t;const P=window.ThrillsPay;if(!P)return;
  openModal('<div class="empty">بيحمّل...</div>');
  await P.ensure();
  state.fin={type:preType==='leave'||!t.seePay()?'leave':'advance',staff:preStaff||''};finDraw();
}
function finDraw(){
  const t=T(),{S,esc,openModal,dkey}=t,f=state.fin;if(!f)return;
  const act=S.staff.filter(s=>s.active!==false).sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
  const today=dkey(Date.now());
  const types=t.seePay()?['advance','bonus','penalty','leave','absent_ok','shortage']:['leave','late_ok'];   // T-06: المرتبات مقفولة = من غير مبالغ
  const needDate=f.type==='leave'||f.type==='late_ok'||f.type==='absent_ok'||f.type==='shortage';
  const needAmt=f.type==='advance'||f.type==='bonus'||f.type==='penalty'||f.type==='shortage';
  openModal('<h2>تسجيل بند</h2><label class="f">الموظف<select id="fn-st" class="inp"><option value="">اختار موظف</option>'+act.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===f.staff?' selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></label>'+
    '<div class="chips" role="group">'+types.map(k=>'<button class="chip" data-xa="fin-type" data-k="'+k+'" aria-pressed="'+(f.type===k)+'">'+FT[k]+'</button>').join('')+'</div>'+
    (needAmt?'<label class="f">المبلغ (ج)<input id="fn-amt" class="inp num" type="number" inputmode="decimal" min="0" step="any"></label>':'')+
    (f.type==='advance'?'<label class="f">يتخصم على كام شهر؟<input id="fn-parts" class="inp num" type="number" min="1" max="12" value="1"></label>':'')+
    (needDate?'<label class="f">التاريخ<input id="fn-date" class="inp" type="date" value="'+today+'"></label>':'')+
    (f.type!=='leave'&&f.type!=='late_ok'&&f.type!=='absent_ok'?'<label class="f">السبب / ملاحظة<input id="fn-note" class="inp" autocomplete="off"></label>':'')+
    (f.type==='bonus'||f.type==='penalty'?'<small>السبب بيظهر للموظف في سجله.</small>':'')+
    '<div class="err" id="fn-err"></div><div class="actions"><button class="btn pri" data-xa="fin-save">حفظ</button><button class="btn" data-act="close">قفل</button></div>'+
    '<small>الخصم والإضافة بيتحسبوا تلقائي في كشف المرتبات. غياب من غير إذن بيتحسب لوحده من الحضور.</small>');
  document.getElementById('fn-st').onchange=e=>{f.staff=e.target.value};
}
async function finSave(){
  const t=T(),{S,wr,toast,closeModal}=t,P=window.ThrillsPay,f=state.fin;if(!f||!P)return;
  const err=m=>{document.getElementById('fn-err').textContent=m},val=id=>{const e=document.getElementById(id);return e?e.value:''};
  if(!f.staff)return err('اختار الموظف');
  const base={staffId:f.staff,type:f.type},month=P.defMonth();let ok=true;
  const amt=num(val('fn-amt')),note=val('fn-note').trim(),d=val('fn-date');
  if(f.type==='advance'){
    if(!(amt>0))return err('اكتب المبلغ');
    const parts=Math.max(1,Math.min(12,Math.round(num(val('fn-parts'))||1))),total=Math.round(amt*100),each=Math.floor(total/parts),rem=total-each*parts;
    for(let i=0;i<parts&&ok;i++)ok=await P.addItem(Object.assign({},base,{month:P.shiftM(month,i),amount:(each+(i===parts-1?rem:0))/100,note:note+(parts>1?' ('+(i+1)+'/'+parts+')':''),date:null}));
  }else if(f.type==='bonus'||f.type==='penalty'){
    if(!(amt>0))return err('اكتب المبلغ');
    ok=await P.addItem(Object.assign({},base,{month,amount:amt,note,date:null}));
  }else if(f.type==='shortage'){
    if(!(amt>0))return err('اكتب المبلغ');if(!d)return err('اختار التاريخ');
    ok=await P.addItem(Object.assign({},base,{month,amount:amt,note,date:d}));
  }else{
    if(!d)return err('اختار التاريخ');
    ok=await P.addItem(Object.assign({},base,{month:d.slice(0,7),date:d}));
  }
  if(ok){toast('اتسجّل');closeModal();state.fin=null;P.publish().catch(()=>{});if(t.S.tab==='ledger')t.adminBody()}
}

/* ---------- تاب السجل ---------- */
function tabLedger(){
  const t=T(),{S,esc,fmtDate,fmtT}=t,P=window.ThrillsPay;
  if(P&&!P.items().length)P.ensure();
  const nm=id=>{const s=S.staff.find(x=>x.id===id);return s?s.name:'—'};
  const reqs=(S.swapreqs||[]).slice().sort((a,b)=>tsMs(b.ts)-tsMs(a.ts)).slice(0,30);
  const swaps='<section class="sec"><h3>تبديلات الشيفت</h3>'+(reqs.length?'<div class="list">'+reqs.map(r=>
    '<article class="item"><div class="who" style="flex:1 1 220px"><div><b>'+esc(r.aName)+' ⇄ '+esc(r.bName)+'</b><small>'+esc(fmtDate(r.date))+' · عمله '+esc(r.byName||r.aName)+(tsMs(r.ts)?' · '+esc(fmtDate(t.dkey(tsMs(r.ts))))+' '+esc(fmtT(tsMs(r.ts))):'')+'</small></div></div>'+
    '<div class="st">'+(r.status==='cancelled'?'<span class="pill">اتلغى</span>':(r.date<S.today?'<span class="pill">تم</span>':'<span class="pill ok">ساري</span><button class="btn sm bad" data-xa="swap-cancel" data-id="'+esc(r.id)+'">إلغاء</button>'))+'</div></article>').join('')+'</div>':'<div class="empty">مفيش تبديلات من الموظفين لسه.</div>')+'</section>';
  let fin='';
  if(P){
    const m=P.month(),its=P.items().slice().sort((a,b)=>(b.ts||0)-(a.ts||0)).slice(0,40);
    const see=t.seePay();fin='<section class="sec"><h3>'+(see?'البنود المالية':'الإجازات وإعفاءات التأخير')+'</h3><div class="bar"><small>'+(see?'شهر المرتبات الحالي: '+esc(m||''):'')+'</small><button class="btn sm pri" data-xa="fin-open">+ تسجيل بند</button></div>'+
      (its.length?'<div class="list">'+its.map(i=>'<article class="item"><div class="who" style="flex:1 1 200px"><div><b>'+esc(nm(i.staffId))+'</b><small>'+esc(FT[i.type]||i.type)+(i.note?' · '+esc(i.note):'')+(i.date?' · '+esc(i.date):'')+'</small></div></div>'+
        '<div class="st">'+(i.amount!=null?'<b class="num">'+nf(i.amount)+' ج</b>':'')+'<span class="pill">'+esc(i.month||'')+'</span>'+(see?'':'<button class="btn sm bad" data-pa="delitem" data-id="'+esc(i.id)+'">شيل</button>')+'</div></article>').join('')+'</div>':'<div class="empty">مفيش بنود.</div>')+
      (see?'<small>التعديل والمسح من تفاصيل الموظف في تبويب المرتبات.</small>':'')+'</section>';
  }
  return '<div class="actions"><button class="btn pri" data-xa="fin-open">'+(t.seePay()?'+ تسجيل بند مالي':'+ إجازة أو إعفاء تأخير')+'</button><button class="btn" data-act="swap-open">تبديل شيفت (مدير)</button></div>'+leaveSection()+swaps+fin+(t.isBoss()?ologBox():'')+auditBox();
}
/* الموظف المثالي: بيظهر في تبويب الموظفين */
function bestBox(){
  const t=T(),{S,esc}=t,P=window.ThrillsPay;
  const best=S.pub&&S.pub._best,sg=P&&P.suggest?P.suggest():[];
  const act=S.staff.filter(s=>s.active!==false).sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
  try{window.ThrillsPay.autoPub()}catch(e){}
  const idl='<details class="sgrp" style="margin-top:12px"><summary>الموظف المثالي وسجل الموظفين</summary><div class="sgb">'+(best?'<div class="best"><span class="star">★</span><div><b>الحالي: '+esc(best.name)+'</b><span>'+esc(best.label||'')+(best.note?' — '+esc(best.note):'')+'</span></div></div>':'')+
    (sg.length?'<small>مرشحين تلقائي (من غير تأخير ولا غياب ولا جزاءات): '+sg.slice(0,5).map(x=>'<b>'+esc(x.name)+'</b>').join('، ')+'</small>':'<small class="muted">لسه مفيش مرشح تلقائي للشهر ده.</small>')+
    '<div class="row2"><label class="f">الموظف<select id="xb-st" class="inp"><option value="">اختار</option>'+act.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join('')+'</select></label>'+
    '<label class="f">الشهر<input id="xb-lbl" class="inp" value="'+esc(P?P.month():'')+'" autocomplete="off"></label></div>'+
    '<label class="f">ملاحظة (اختياري)<input id="xb-note" class="inp" autocomplete="off" placeholder="مثلاً: ولا يوم تأخير وعمل ممتاز"></label>'+
    '<div class="actions"><button class="btn pri" data-xa="best-set">اعتمد الموظف المثالي</button>'+(best?'<button class="btn bad" data-xa="best-clear">شيل</button>':'')+'</div>'+
    '<small>سجل كل موظف (الحضور والتأخير والمكافآت والجزاءات) بيتحدّث لوحده على التابلت.</small></div></details>';
  return idl;
}
/* سجل تدقيق الحضور: كل تعديل/حذف/تسجيل يدوي من المدير */
let AUD=null,audBusy=false;
const AL={create:'تسجيل يدوي',edit:'تعديل',delete:'حذف','fix-forgot':'قفل نسيان انصراف'};
function auditLoad(){
  const t=T();if(audBusy)return;audBusy=true;
  t.S.db.collection('audit').orderBy('ts','desc').limit(40).get().then(q=>{AUD=t.mapDocs(q);audBusy=false;if(t.S.view==='admin'&&t.S.tab==='ledger')t.adminBody()}).catch(()=>{AUD=[];audBusy=false});
}
/* T-06: سجل المالك. المالك بس بيشوفه */
let OL=null,olUid='',olBusy=false,olN=20;
const OK={salary:'مرتب',lock:'قفل شهر',unlock:'فتح شهر مقفول','staff-del':'حذف موظف','exp-del':'حذف مصروف',settings:'تعديل إعدادات',rules:'تعديل قواعد المرتبات',closed:'أيام الإغلاق',invite:'دعوة مدير',uninvite:'إلغاء دعوة','mgr-del':'شيل مدير','mgr-pay':'مفتاح مرتبات المدير'};
const CK={shopName:'اسم المحل',branches:'الفروع',shifts:'الشيفتات',grace:'السماح',earlyMin:'حضر بدري',absentAfter:'تنبيه الغياب',forgotHours:'نسيان الانصراف',shiftHours:'ساعات الوردية',earlyTol:'سماح الانصراف المبكر',owners:'الملّاك',alertOn:'التنبيهات',geoLock:'قفل الموقع',geoRadius:'المسافة',permitOn:'الاستئذان',divisor:'أيام الشهر',payDay:'يوم الصرف',halfAfter:'حد خصم التأخير',fullAfter:'حد اليوم الكامل',lateHalf:'خصم التأخير العادي',lateFull:'خصم التأخير الكبير',lateMin:'التأخير بالدقيقة',absentDays:'خصم الغياب',leavesMax:'الإجازات المسموحة',forgotFree:'تحذيرات نسيان الانصراف',forgotDays:'خصم نسيان الانصراف',permFree:'الاستئذانات المسموحة',permDecideDays:'مهلة الاستئذان',permExtraDays:'جزاء الاستئذان الزيادة',permRejDays:'جزاء الاستئذان المرفوض',otRate:'معامل الإضافي',otMin:'أقل إضافي',coverReplace:'التغطية'};
const CKE={shopName:'Shop name',branches:'Branches',shifts:'Shifts',grace:'Grace',earlyMin:'Early arrival',absentAfter:'Absence alert',forgotHours:'Forgotten clock-out',shiftHours:'Shift hours',earlyTol:'Early leave grace',owners:'Owners',alertOn:'Alerts',geoLock:'Location lock',geoRadius:'Distance',permitOn:'Permission to leave',divisor:'Days in month',payDay:'Pay day',halfAfter:'Late deduction limit',fullAfter:'Full day limit',lateHalf:'Normal late deduction',lateFull:'Big late deduction',lateMin:'Late by the minute',absentDays:'Absence deduction',leavesMax:'Leave days allowed',forgotFree:'Forgotten clock-out warnings',forgotDays:'Forgotten clock-out deduction',permFree:'Permissions allowed',permDecideDays:'Permission decision time',permExtraDays:'Extra permission penalty',permRejDays:'Refused permission penalty',otRate:'Overtime rate',otMin:'Minimum overtime',coverReplace:'Cover'};
function ologTxt(a){
  const en=window.__lang==='en',lb=k=>(en?CKE:CK)[k]||k;
  const dt=k=>k?T().fmtDateY(k):'—',b=a.before||{},c=a.after||{},g=v=>!v?'من غير مرتب':nf(v)+' ج',v=x=>x==null?'—':x===true?(en?'on':'شغال'):x===false?(en?'off':'مقفول'):typeof x==='object'?'':String(x);
  if(a.kind==='salary'){const o=[];if((b.salary==null?null:b.salary)!==(c.salary==null?null:c.salary))o.push((!b.salary?(en?'New salary: ':'المرتب بقى ')+g(c.salary):!c.salary?(en?'Cleared, was ':'اتمسح، وكان ')+g(b.salary):(en?'':'من ')+g(b.salary)+(en?' → ':' لـ ')+g(c.salary))+(c.from?'، بداية من '+dt(c.from):''));else if((b.from||null)!==(c.from||null))o.push('بداية المرتب: '+dt(c.from));if((b.start||null)!==(c.start||null))o.push('بداية الشغل: '+dt(c.start));return o.join('. ')||'اتحفظ من غير تغيير'}
  const m=v=>nf(v||0)+' ج';
  if(a.kind==='lock')return 'إجمالي الصافي '+m(c.net);
  if(a.kind==='unlock')return 'الأرقام اللي كانت مقفولة محفوظة هنا. إجمالي الصافي كان '+m(b.net);
  if(a.kind==='exp-del')return m(b.amount)+(b.date?' · '+dt(b.date):'');
  if(a.kind==='mgr-pay'||a.kind==='invite')return c.pay?'يشوف المرتبات':'مايشوفش المرتبات';
  if(a.kind==='closed')return [(c.days||[]).length?'اتقفل: '+c.days.map(dt).join('، '):'',(b.days||[]).length?'اتشال: '+b.days.map(dt).join('، '):''].filter(Boolean).join('. ');
  if(a.kind==='settings'||a.kind==='rules')return Object.keys(c).map(k=>lb(k)+(typeof c[k]==='object'&&c[k]||typeof b[k]==='object'&&b[k]?'':': '+v(b[k])+(en?' → ':' ← ')+v(c[k]))).join('، ');
  return '';
}
function ologSnap(id){
  const t=T(),a=(OL||[]).find(x=>x.id===id),R=a&&a.before&&a.before.rows;if(!R)return;
  t.openModal('<h2>'+t.esc(a.name||a.ref)+' قبل الفتح</h2><div class="list">'+R.map(r=>'<div class="item"><div class="who"><div><b>'+t.esc(r.name||'')+'</b><small>المرتب '+nf((r.base||0)/100)+' ج</small></div></div><div class="st"><b class="num">'+nf((r.net||0)/100)+' ج</b></div></div>').join('')+'</div><div class="actions"><button class="btn" data-act="close">قفل</button></div>');
}
function ologBox(){
  const t=T(),{S,esc,fmtT,fmtDate}=t,u=S.fbUser&&S.fbUser.uid;if(olUid!==u){olUid=u;OL=null;olBusy=false}
  if(OL===null&&!olBusy){olBusy=true;S.db.collection('olog').orderBy('ts','desc').limit(olN+1).onSnapshot(q=>{OL=t.mapDocs(q);if(S.view==='admin'&&S.tab==='ledger')t.adminBody()},()=>{OL=[];olUid=''})}
  return '<section class="sec"><h3>سجل المالك</h3>'+(OL===null?'<div class="empty">بيحمّل…</div>':OL.length?'<div class="list">'+OL.slice(0,olN).map(a=>{const x=ologTxt(a);
    return '<article class="item"><div class="who" style="flex:1 1 240px"><div><b>'+esc(OK[a.kind]||a.kind)+(a.name?' · '+esc(a.name):'')+'</b>'+(x?'<small style="display:block">'+esc(x)+'</small>':'')+'<small class="muted" style="display:block"><span dir="ltr">'+esc(a.email||'')+'</span>'+(tsMs(a.ts)?' · '+esc(fmtDate(t.dkey(tsMs(a.ts))))+' '+esc(fmtT(tsMs(a.ts))):'')+'</small>'+
      (a.kind==='unlock'&&a.before&&a.before.rows?'<button class="btn sm" style="margin-top:8px" data-xa="ol-snap" data-id="'+esc(a.id)+'">شوف الأرقام القديمة</button>':'')+'</div></div></article>'}).join('')+'</div>'+(OL.length>olN?'<small>آخر '+olN+' حركة.</small>':''):'<div class="empty">مفيش حركات لسه.</div>')+
    '<small>مرتبات، وقفل وفتح شهور، وحذف، وإعدادات، ومديرين. إنت بس اللي بتشوفه، ومحدش يقدر يعدّله أو يمسحه.</small></section>';
}
function auditBox(){
  const t=T(),{esc,fmtT,fmtDate}=t;if(AUD===null)auditLoad();
  const tm=r=>r&&r.inAt?fmtT(r.inAt)+' ← '+(r.outAt?fmtT(r.outAt):'—'):'—';
  return '<section class="sec"><h3>سجل تعديلات الحضور</h3>'+(AUD===null?'<div class="empty">بيحمّل…</div>':AUD.length?'<div class="list">'+AUD.map(a=>
    '<article class="item"><div class="who" style="flex:1 1 240px"><div><b>'+esc(a.name||'')+' · '+esc(AL[a.action]||a.action)+'</b><small>يوم '+esc(a.date||'')+(tsMs(a.ts)?' · اتعمل '+esc(fmtDate(t.dkey(tsMs(a.ts))))+' '+esc(fmtT(tsMs(a.ts))):'')+'</small></div></div>'+
    '<div class="tm"><small>قبل: '+esc(tm(a.before))+'</small><small>بعد: '+esc(a.after?tm(a.after):'اتحذف')+'</small></div></article>').join('')+'</div>':'<div class="empty">مفيش تعديلات لسه.</div>')+'<small>السجل ثابت: محدش يقدر يعدّله أو يمسحه.</small></section>';
}
async function bestSet(){
  const t=T(),{S,wr,toast}=t,id=document.getElementById('xb-st').value;if(!id)return toast('اختار الموظف');
  const st=S.staff.find(x=>x.id===id);
  if(await wr(()=>S.db.doc('pub/_best').set({staffId:id,name:st.name,label:document.getElementById('xb-lbl').value.trim(),note:document.getElementById('xb-note').value.trim(),ts:Date.now()}))){toast('اتعتمد');t.adminBody()}
}
async function bestClear(){const t=T();if(await t.wr(()=>t.S.db.doc('pub/_best').delete()))t.toast('اتشال');t.adminBody()}
async function swapCancelReq(id){const t=T();if(await t.wr(()=>t.S.db.doc('swapreqs/'+id).update({status:'cancelled'}))){t.toast('اتلغى التبديل');t.adminBody()}}


/* ---------- طلبات الإجازة: الموظف بيطلب، والمدير بيوافق (بتتحوّل لبند "إجازة بإذن" في المرتبات) ---------- */
const LK=['إجازة عادية','ظرف طارئ','مرضي'];
const LS={pending:['مستنية','warn'],approved:['اتوافق عليها','ok'],rejected:['اترفضت','bad']};
const LV={list:[],uid:null,unsub:null,ok:false};
function lvSub(){
  const t=T(),S=t.S;const u=S.fbUser&&S.fbUser.uid;if(!S.isAdmin||!u||!S.db||LV.uid===u)return;
  if(LV.unsub){try{LV.unsub()}catch(e){}}LV.uid=u;LV.ok=false;
  LV.unsub=S.db.collection('leavereqs').orderBy('ts','desc').limit(40).onSnapshot({includeMetadataChanges:true},q=>{
    if(!q.metadata.fromCache)LV.ok=true;   // رد السيرفر وصل، مش نسخة المتصفح بس
    LV.list=t.mapDocs(q);const a=document.activeElement;
    if(S.view==='admin'&&!document.querySelector('#modal .sheet')&&!(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName))){if(S.tab==='ledger')t.adminBody();else if(S.tab==='home'&&window.ThrillsHome)window.ThrillsHome.refresh()}
  },()=>{});
}
const pendingLeaves=()=>LV.list.filter(r=>r.status==='pending').length;
function leaveSection(){
  const t=T(),{esc,fmtDate}=t;lvSub();
  /* الشكل الجديد: أول طلب معروض فوق، فهنا الباقي بس */
  const all=LV.list.filter(r=>r.status==='pending').sort((a,b)=>a.date<b.date?-1:1),u2=!!window.TidyU2&&all.length>0,pend=u2?all.slice(1):all,done=LV.list.filter(r=>r.status!=='pending').slice(0,8);
  const row=(r,btns)=>'<article class="item"><div class="who" style="flex:1 1 200px"><div><b>'+esc(r.staffName||'—')+'</b><small>'+esc(fmtDate(r.date))+' · '+esc(r.kind||'')+'</small></div></div><div class="st">'+btns+'</div></article>';
  if(u2&&!pend.length)return done.length?'<section class="sec"><h3>آخر القرارات</h3><div class="list">'+done.map(r=>row(r,'<span class="pill '+(LS[r.status]||LS.pending)[1]+'">'+(LS[r.status]||LS.pending)[0]+'</span>')).join('')+'</div></section>':'';
  return '<section class="sec"><h3>'+(u2?'باقي طلبات الإجازة':'طلبات الإجازة')+(pend.length?' <span class="pill warn">'+pend.length+'</span>':'')+'</h3>'+
    (pend.length?'<div class="list">'+pend.map(r=>row(r,'<button class="btn sm ok" data-xa="lv-ok" data-id="'+esc(r.id)+'">موافقة</button><button class="btn sm bad" data-xa="lv-no" data-id="'+esc(r.id)+'">رفض</button>')).join('')+'</div>':'<div class="empty">مفيش طلبات مستنية.</div>')+
    (done.length?'<small class="muted">آخر القرارات</small><div class="list">'+done.map(r=>row(r,'<span class="pill '+(LS[r.status]||LS.pending)[1]+'">'+(LS[r.status]||LS.pending)[0]+'</span>')).join('')+'</div>':'')+
    '<small>الموافقة بتسجّل اليوم ده "إجازة بإذن" في المرتبات تلقائي (من غير خصم غياب).</small></section>';
}
/* زراير السطر بتتقفل لحد ما الحفظ يخلص */
const hold=(id,f)=>window.TidyU2?window.TidyU2.hold(id,f):f();
async function leaveDecide(id,ok){
  const t=T(),{S,wr,toast,uid}=t;const r=LV.list.find(x=>x.id===id);if(!r||r.status!=='pending')return;
  const b=S.db.batch();
  b.update(S.db.doc('leavereqs/'+id),{status:ok?'approved':'rejected',decidedAt:Date.now()});
  if(ok)b.set(S.db.doc('payitems/'+uid('pi')),{staffId:r.staffId,month:r.date.slice(0,7),type:'leave',date:r.date,note:'طلب إجازة: '+(r.kind||''),reqId:id,ts:Date.now(),by:(S.fbUser&&S.fbUser.email)||''});
  if(await wr(()=>b.commit()))toast(ok?'اتوافق على الإجازة':'اترفض الطلب');
}
async function leaveOpen(id){
  const t=T(),{S,addDays}=t;const st=S.staff.find(x=>x.id===id);if(!st)return;
  state.lv={id,name:st.name,date:addDays(S.today,1),kind:LK[0],mine:null,busy:false};leaveDraw();
  try{const q=await S.db.collection('leavereqs').where('staffId','==',id).get();state.lv.mine=t.mapDocs(q).sort((a,b)=>a.date<b.date?1:-1).slice(0,8)}catch(e){state.lv.mine=[]}
  if(state.lv&&state.lv.id===id)leaveDraw();
}
function leaveDraw(){
  const t=T(),{S,esc,openModal,addDays,fmtDate}=t,w=state.lv;if(!w)return;
  const mine=w.mine;
  openModal('<h2>طلب إجازة — '+esc(w.name)+'</h2><small>اختار اليوم ونوع الإجازة. المدير هيوافق أو يرفض وهتشوف الرد هنا.</small>'+
    '<label class="f">اليوم<input id="lv-d" class="inp" type="date" value="'+esc(w.date)+'" min="'+esc(S.today)+'" max="'+esc(addDays(S.today,90))+'"></label>'+
    '<div class="f" style="gap:6px"><span>النوع</span><div class="chips" id="lv-k" style="flex-wrap:wrap;overflow:visible">'+LK.map(k=>'<button type="button" class="chip" data-xa="lv-kind" data-k="'+esc(k)+'" aria-pressed="'+(w.kind===k)+'" style="min-height:48px">'+esc(k)+'</button>').join('')+'</div></div>'+
    '<div class="err" id="lv-err"></div><div class="actions"><button class="btn pri" data-xa="lv-go" style="min-height:52px">ابعت الطلب</button><button class="btn" data-act="close">رجوع</button></div>'+
    '<section class="sec"><h3>طلباتي</h3>'+(mine==null?'<small class="muted">بيحمّل…</small>':mine.length?'<div class="list">'+mine.map(r=>'<div class="item"><div class="who"><div><b>'+esc(fmtDate(r.date))+'</b><small>'+esc(r.kind||'')+'</small></div></div><div class="st"><span class="pill '+(LS[r.status]||LS.pending)[1]+'">'+(LS[r.status]||LS.pending)[0]+'</span></div></div>').join('')+'</div>':'<small class="muted">مفيش طلبات قبل كده.</small>')+'</section>');
  const d=document.getElementById('lv-d');if(d)d.onchange=e=>{w.date=e.target.value};
}
async function leaveGo(){
  const t=T(),{S,wr,toast,uid,push,fmtDate}=t,w=state.lv;if(!w||w.busy)return;
  const err=m=>{const e=document.getElementById('lv-err');if(e)e.textContent=m};
  const d=(document.getElementById('lv-d')||{}).value||w.date;w.date=d;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d<S.today)return err('اختار يوم من النهارده وطالع');
  if((w.mine||[]).some(r=>r.date===d&&r.status!=='rejected'))return err('عندك طلب في اليوم ده بالفعل');
  w.busy=true;const btn=document.querySelector('[data-xa=lv-go]');if(btn)btn.disabled=true;
  const ok=await wr(()=>S.db.doc('leavereqs/'+uid('lv')).set({staffId:w.id,staffName:w.name,date:d,kind:w.kind,status:'pending',by:w.id,ts:firebase.firestore.FieldValue.serverTimestamp()}));
  w.busy=false;
  if(ok){push('🏖️ '+w.name+' طلب إجازة يوم '+fmtDate(d)+' ('+w.kind+')','leave');toast('اتبعت الطلب للمدير');await leaveOpen(w.id)}else if(btn)btn.disabled=false;
}


/* ---------- أجل: الموظف يسجّل اللي اشتراه من المحل وبيتخصم من مرتبه تلقائي ---------- */
async function creditOpen(id){
  const t=T(),{S}=t;const st=S.staff.find(x=>x.id===id);if(!st)return;
  state.cr={id,name:st.name,mine:null,busy:false};creditDraw();
  try{const q=await S.db.collection('credits').where('staffId','==',id).get();state.cr.mine=t.mapDocs(q).filter(r=>r.month===S.today.slice(0,7)).sort((a,b)=>(a.ts&&a.ts.toMillis?a.ts.toMillis():0)<(b.ts&&b.ts.toMillis?b.ts.toMillis():0)?1:-1)}catch(e){state.cr.mine=[]}
  if(state.cr&&state.cr.id===id)creditDraw();
}
function creditDraw(){
  const t=T(),{esc,openModal,fmtDate}=t,w=state.cr;if(!w)return;
  const mine=w.mine,tot=(mine||[]).reduce((a,r)=>a+(+r.amount||0),0);
  const nf=v=>(Math.round(v*100)/100).toLocaleString('en-US');
  const keep=(i)=>{const e=document.getElementById(i);return e?e.value:''};
  const it=keep('cr-i'),am=keep('cr-a');
  openModal('<h2>أجل — '+esc(w.name)+'</h2><small>سجّل اللي خدته من المحل. بيتخصم من مرتبك آخر الشهر، والمدير بيشوفه من غير ما تبعتله.</small>'+
    '<label class="f">اللي خدته<input id="cr-i" class="inp" maxlength="60" autocomplete="off" placeholder="مثلاً: ساندوتش ومياه"></label>'+
    '<label class="f">المبلغ (ج)<input id="cr-a" class="inp num" type="number" inputmode="decimal" min="1" max="2000" step="any"></label>'+
    '<div class="err" id="cr-err"></div><div class="actions"><button class="btn pri" data-xa="cr-go" style="min-height:52px">سجّل</button><button class="btn" data-act="close">رجوع</button></div>'+
    '<section class="sec"><h3>أجل الشهر ده'+(mine&&mine.length?' · '+nf(tot)+' ج':'')+'</h3>'+(mine==null?'<small class="muted">بيحمّل…</small>':mine.length?'<div class="list">'+mine.map(r=>'<div class="item"><div class="who"><div><b>'+esc(r.item||'')+'</b><small>'+esc(fmtDate(r.date))+'</small></div></div><div class="st"><span class="num">'+nf(+r.amount||0)+' ج</span></div></div>').join('')+'</div>':'<small class="muted">مفيش حاجة متسجلة الشهر ده.</small>')+'</section>');
  const i=document.getElementById('cr-i'),a=document.getElementById('cr-a');if(i)i.value=it;if(a)a.value=am;
}
async function creditGo(){
  const t=T(),{S,wr,toast,uid}=t,w=state.cr;if(!w||w.busy)return;
  const err=m=>{const e=document.getElementById('cr-err');if(e)e.textContent=m};
  const item=((document.getElementById('cr-i')||{}).value||'').trim().slice(0,60),amt=Math.round(parseFloat((document.getElementById('cr-a')||{}).value)*100)/100;
  if(S.isAdmin&&!t.seePay())return err('الأجل بيتسجّل من تابلت المحل.');   // T-56: حساب المدير اللي مرتباته مقفولة
  if(!item)return err('اكتب اللي خدته');
  if(!(amt>0))return err('اكتب المبلغ');
  if(amt>2000)return err('المبلغ كبير. كلّم المدير');
  w.busy=true;const btn=document.querySelector('[data-xa=cr-go]');if(btn)btn.disabled=true;
  const ok=await wr(()=>S.db.doc('credits/'+uid('cr')).set({staffId:w.id,staffName:w.name,item,amount:amt,date:S.today,month:S.today.slice(0,7),status:'open',by:w.id,ts:firebase.firestore.FieldValue.serverTimestamp()}));
  w.busy=false;
  if(ok){toast('اتسجّل ✓');await creditOpen(w.id)}else if(btn)btn.disabled=false;
}

function curTheme(){try{return localStorage.getItem('tidyrun.theme')==='dark'?'dark':'light'}catch(e){return 'light'}}
function setTheme(v){try{localStorage.setItem('tidyrun.theme',v)}catch(e){}document.documentElement.setAttribute('data-theme',v);const m=document.querySelector('meta[name=theme-color]');if(m)m.content=v==='dark'?'#231C1A':'#FCF6EC'}
function themeBox(){
  const c=curTheme();
  return '<section class="sec"><h3>المظهر</h3><small>الافتراضي فاتح. الاختيار بيتحفظ على الجهاز ده بس.</small>'+
    '<div class="chips" style="flex-wrap:wrap"><button class="chip" data-xa="theme" data-v="light" aria-pressed="'+(c==='light')+'">فاتح</button><button class="chip" data-xa="theme" data-v="dark" aria-pressed="'+(c==='dark')+'">داكن</button></div></section>';
}
/* ---------- من شاشة الكاشير: اختار اسمك + الرقم السري ---------- */
function whoOpen(kind){
  const t=T(),{S,esc,openModal}=t;
  const list=S.staff.filter(s=>s.active!==false&&(S.branch==='all'||s.branch===S.branch)).sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
  const WT={swap:'تبديل شيفت',rec:'سجلي',inv:'استلام خامات',leave:'طلب إجازة',credit:'أجل (مشتريات)'};
  openModal('<h2>'+(WT[kind]||'سجلي')+'</h2><small>اختار اسمك وبعدين اكتب رقمك السري.</small><div class="grid" style="grid-template-columns:1fr 1fr">'+
    (list.length?list.map(s=>'<button class="tile" data-xa="who-pick" data-kind="'+kind+'" data-id="'+esc(s.id)+'">'+window.TidyAv.h(s)+'<span class="tname">'+esc(s.name)+'</span></button>').join(''):'<div class="empty">مفيش موظفين.</div>')+
    '</div><div class="actions"><button class="btn" data-act="close">إلغاء</button></div>','wide');
}
function whoPick(kind,id){
  const t=T(),st=t.S.staff.find(x=>x.id===id);if(!st)return;
  t.openPin({key:id,name:st.name,title:kind==='swap'?'تبديل شيفت':kind==='inv'?'استلام خامات':kind==='leave'?'طلب إجازة':kind==='credit'?'أجل (مشتريات)':'سجلي',verify:p=>t.hashPin(st.id,p).then(h=>h===st.pinHash),onOk:()=>{if(kind==='swap')swapOpen(id);else if(kind==='leave')leaveOpen(id);else if(kind==='credit')creditOpen(id);else if(kind==='inv'){if(window.ThrillsStock)window.ThrillsStock.kioskOpen(id)}else myRecord(id)}});
}

/* ---------- أحداث ---------- */
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-xa]');if(!b)return;const a=b.dataset.xa,t=T();if(!t)return;
  switch(a){
    case 'theme':setTheme(b.dataset.v);document.querySelectorAll('[data-xa=theme]').forEach(c=>c.setAttribute('aria-pressed',String(c.dataset.v===b.dataset.v)));break;
    case 'who-swap':whoOpen('swap');break;
    case 'who-rec':whoOpen('rec');break;
    case 'who-inv':whoOpen('inv');break;
    case 'who-leave':whoOpen('leave');break;
    case 'who-cr':whoOpen('credit');break;
    case 'cr-go':await creditGo();break;
    case 'leave-me':leaveOpen(t.S.me);break;
    case 'lv-kind':if(state.lv){state.lv.kind=b.dataset.k;document.querySelectorAll('#lv-k .chip').forEach(c=>c.setAttribute('aria-pressed',String(c===b)))}break;
    case 'lv-go':await leaveGo();break;
    case 'lv-ok':await hold(b.dataset.id,()=>leaveDecide(b.dataset.id,true));break;
    case 'lv-no':await hold(b.dataset.id,()=>leaveDecide(b.dataset.id,false));break;
    case 'who-pick':whoPick(b.dataset.kind,b.dataset.id);break;
    case 'swap-me':swapOpen(t.S.me);break;
    case 'swap-go':await swapGo();break;
    case 'my-rec':myRecord(t.S.me);break;
    case 'rec-month':myRecord(MS.id,b.dataset.m);break;
    case 'fin-open':await finOpen(b.dataset.id,b.dataset.type);break;
    case 'fin-type':if(state.fin){const keep=document.getElementById('fn-st');if(keep)state.fin.staff=keep.value;state.fin.type=b.dataset.k;finDraw()}break;
    case 'fin-save':await finSave();break;
    case 'best-set':await bestSet();break;
    case 'best-clear':await bestClear();break;
    case 'ol-snap':ologSnap(b.dataset.id);break;
    case 'swap-cancel':await swapCancelReq(b.dataset.id);break;
  }
});

window.ThrillsX={leaves:()=>LV.list,leavesOk:()=>LV.ok,bestBox,pendingLeaves,leaveSub:lvSub,tabLedger,themeBox,bestBanner,myRecord,whoOpen};
})();
