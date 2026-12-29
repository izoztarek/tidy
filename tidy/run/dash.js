/* Tidy - بيانات داشبورد المدير (الرئيسية). كل الأرقام الشهرية بتتحمّل مرة واحدة (get) وبتتخزّن 5 دقايق،
   والحساب نفسه بنفس معادلات المرتبات (ThrillsPay.monthRows → compute) ومعادلة الربح (ThrillsAcct.monthPnl).
   مبتغيّرش P.month ولا A.month ولا أي حالة في التبويبات التانية. مفيش كتابة في Firestore. */
(function(){
'use strict';
const T=()=>window.__T;
const pad=x=>String(x).padStart(2,'0');
const rangeOf=m=>{const p=m.split('-').map(Number);return [m+'-01',m+'-'+pad(new Date(p[0],p[1],0).getDate())]};
const shiftM=(m,d)=>{const p=m.split('-').map(Number);const x=new Date(p[0],p[1]-1+d,1);return x.getFullYear()+'-'+pad(x.getMonth()+1)};
const D={key:'',ts:0,busy:null,base:null,err:false,prev:null,hidden:new Set(),TTL:300000};

function keyNow(){const t=T();if(!t)return '';const S=t.S,u=S.fbUser&&S.fbUser.uid;return u&&S.today?u+'|'+S.today:''}
const inv=()=>!window.TIDY||window.TIDY.modOk('inv');

async function run(key){
  const t=T(),S=t.S,Pay=window.ThrillsPay,today=S.today,month=today.slice(0,7),[ms,me]=rangeOf(month),pm=shiftM(month,-1),[pms]=rangeOf(pm);
  const w0=t.addDays(today,-14),from=w0<ms?w0:ms,nextTo=t.addDays(today,7);
  /* من السيرفر بس: لو رجعت من الكاش المحلي (حضور اليومين اللي الشاشة سامعاهم بس) الأرقام الشهرية بتطلع متضخمة.
     لو فشل الجلب بنعيد المحاولة، ولو فشل في الآخر بنعرض "مقدرتش أحمّل" بدل رقم غلط. */
  const ok=p=>p.then(x=>x,()=>null);
  const col=c=>S.db.collection(c);
  const srv=q=>ok(q.get({source:'server'}));
  const fetchAll=()=>Promise.all([
    srv(col('attendance').where('date','>=',from)),
    srv(col('expenses').where('date','>=',pms).where('date','<=',me)),
    srv(col('closings').where('date','>=',ms).where('date','<=',me)),
    t.seePay()?srv(S.db.doc('acfg/main')):Promise.resolve({exists:false}),
    srv(col('leavereqs').where('date','>',today).where('date','<=',nextTo)),
    inv()?srv(col('inv_moves').where('date','>=',pms).where('date','<=',me)):Promise.resolve(null),
    Pay?ok(Pay.ensure()):Promise.resolve(false)
  ]);
  let res=await fetchAll();
  for(let i=0;i<2&&!res[0];i++){await new Promise(r=>setTimeout(r,1500*(i+1)));if(keyNow()!==key)return;res=await fetchAll()}
  const [att,ex,cl,cfg,lv,mv,payOk]=res;
  if(keyNow()!==key)return;   // اتغيّر اليوزر أو اليوم وإحنا بنحمّل
  D.base={month,pm,pms,from,
    recs:att?t.mapDocs(att):null,
    ex:ex?t.mapDocs(ex):null,
    cl:cl?t.mapDocs(cl):[],            // الإقفالات مصدر مبيعات قديم بس: لو فشل ماينفعش نوقف الباقي
    cfg:cfg?(cfg.exists?cfg.data():{}):null,
    lv:lv?t.mapDocs(lv):null,
    moves:mv?t.mapDocs(mv):(inv()?null:[]),
    payOk:!!payOk};
  D.key=key;D.ts=Date.now();D.err=!att;
}

function load(force){
  const t=T();if(!t)return Promise.resolve();const S=t.S,key=keyNow();
  if(!key||!S.db||!S.isAdmin)return Promise.resolve();
  if(D.busy)return D.busy;
  if(!force&&D.key===key&&Date.now()-D.ts<D.TTL)return Promise.resolve();
  D.busy=run(key).catch(()=>{D.key=key;D.ts=Date.now();D.err=true;D.base=D.base||null}).then(()=>{D.busy=null;const H=window.ThrillsHome;if(H&&H.refresh)H.refresh();const PF=window.ThrillsProfile;if(PF&&PF.refresh)PF.refresh()});
  return D.busy;
}
/* مرة تانية من الأول (بعد تعديل حضور قديم) */
function invalidate(id){if(id)D.hidden.add(id);D.ts=0}
function clear(){D.prev=null;D.key='';D.ts=0;D.busy=null;D.base=null;D.err=false;D.hidden=new Set()}

/* T-40: أول الشهر، قرارات الشهر اللي فات لسه مطلوبة لحد ما يتقفل. حضوره بيتقرا مرة كل نص ساعة، مش مع كل تحميل */
function prevRecs(pm){
  const key=keyNow()+'|'+pm,x=D.prev;if(x&&x.key===key&&(x.busy||Date.now()-x.ts<(x.recs?1800000:60000)))return x.recs;
  const [a,b]=rangeOf(pm),me=D.prev={key,busy:true,ts:0,recs:x&&x.key===key?x.recs:null},t=T();
  const done=recs=>{if(D.prev!==me)return;me.busy=false;me.ts=Date.now();if(recs)me.recs=recs;const H=window.ThrillsHome;if(H&&H.refresh)H.refresh()};
  t.S.db.collection('attendance').where('date','>=',a).where('date','<=',b).get({source:'server'}).then(q=>done(t.mapDocs(q)),()=>done(null));
  return me.recs;
}
/* حضور قديم اتعدّل (برا الأيام اللي الشاشة سامعاها): نقرا من الأول */
function touched(k){if(!k||k>=(T().S.attFrom||''))return;D.ts=0;if(D.prev&&D.prev.key.slice(-7)===k.slice(0,7))D.prev=null}
/* حضور الشهر: اللي اتحمّل + الحي من S.att (إمبارح والنهارده دايمًا الأحدث) */
function recsNow(){
  const t=T(),S=t.S,B=D.base;if(!B||!B.recs)return null;
  const live=new Map((S.att||[]).map(r=>[r.id,r])),from=S.attFrom||'9999';
  const out=B.recs.filter(r=>r.date<from&&!live.has(r.id));
  live.forEach(r=>out.push(r));
  return out;
}
const rec=id=>{const B=D.base;return B&&B.recs?(B.recs.find(r=>r.id===id)||null):null};

/* نسيان انصراف لأي يوم في الشهر (والـ 14 يوم اللي فاتوا) */
function forgot(branch){
  const t=T(),rs=recsNow();if(!rs)return null;
  return rs.filter(r=>!r.outAt&&Date.now()-r.inAt>=t.OPEN_MAX&&!D.hidden.has(r.id)&&(!branch||branch==='all'||r.branch===branch)).sort((a,b)=>b.inAt-a.inAt);
}

function metrics(branch){
  const B=D.base;if(!B)return null;
  const t=T(),S=t.S,Pay=window.ThrillsPay,Acct=window.ThrillsAcct,Stk=window.ThrillsStock,today=S.today,month=B.month,[ms,me]=rangeOf(month);
  const br=branch||'all',inBr=x=>br==='all'||x===br;
  const recs=recsNow(),see=t.seePay(),M={month,branch:br,hid:!see,ok:{pay:false,ex:false,waste:false,trend:false,lv:false}};
  const staffBr=new Map((S.staff||[]).map(s=>[s.id,s.branch]));
  /* ---- المرتبات (نفس compute بتاع تبويب المرتبات) ---- */
  if(see&&B.payOk&&Pay&&Pay.ready&&Pay.ready()&&recs){
    const recsM=recs.filter(r=>r.date>=ms&&r.date<=me);
    const all=Pay.monthRows(month,recsM),rows=all.filter(r=>inBr(r.branch));
    const sum=(rs,f)=>rs.reduce((a,r)=>a+(f(r)||0),0);
    const sal=sum(all,r=>r.net-(r.adv||0)-(r.short||0));   // نفس معادلة ThrillsPay.salaryCost
    M.pay={locked:Pay.isLocked(month),rows,n:rows.length,noSalary:rows.filter(r=>!(r.salary>0)).length,
      net:Pay.payable(rows),owed:Pay.owed(rows),base:sum(rows,r=>r.base),
      adv:-sum(rows,r=>r.adv),
      ded:-sum(rows,r=>(r.late||0)+(r.early||0)+(r.absent||0)+(r.forgot||0)+(r.short||0)+(r.pen||0)+Math.min(0,r.cover||0)),
      add:sum(rows,r=>(r.ot||0)+(r.bonus||0)+Math.max(0,r.cover||0)),
      late:-sum(rows,r=>r.late),absent:-sum(rows,r=>r.absent),salCents:sal};
    M.ok.pay=true;
    /* T-40: نفس عدد "أيام مستنية قرارك" في الكشف، لكل شهر مفتوح */
    const pd=(m,rs)=>{const w=rs.filter(r=>inBr(r.branch)&&r.cnt&&r.cnt.pend);if(w.length)M.pend.push({m,n:sum(w,r=>r.cnt.pend),names:w.map(r=>r.name)})};
    M.pend=[];M.pendOk=true;
    if(!Pay.isLocked(B.pm)&&(S.staff||[]).some(s=>s.createdAt&&t.dkey(s.createdAt)<ms)){const pr=prevRecs(B.pm);if(pr)pd(B.pm,Pay.monthRows(B.pm,pr.filter(r=>r.date>=B.pms&&r.date<ms)));else M.pendOk=false}
    if(!M.pay.locked)pd(month,all);
  }
  /* ---- المصروفات والربح ---- */
  if(B.ex&&B.cfg){
    const exAll=B.ex.filter(x=>x.date>=ms),exOld=B.ex.filter(x=>x.date<ms&&x.date>=B.pms),ex=exAll.filter(x=>inBr(x.branch));
    const DRAW='مسحوبات الشركاء',amt=x=>Number(x.amount)||0;
    const real=ex.filter(x=>x.cat!==DRAW);
    const prevTot=Math.round(exOld.filter(x=>x.cat!==DRAW&&inBr(x.branch)).reduce((a,x)=>a+amt(x),0)*100)/100;
    M.exp={prev:prevTot,month:Math.round(real.reduce((a,x)=>a+amt(x),0)*100)/100,today:Math.round(real.filter(x=>x.date===today).reduce((a,x)=>a+amt(x),0)*100)/100,
      rows:real,todayRows:real.filter(x=>x.date===today),n:real.length};
    M.ok.ex=true;
    if(see&&Acct&&Acct.monthPnl)M.pnl=Acct.monthPnl(exAll,B.cfg,B.cl||[],month,M.pay?M.pay.salCents:null);
  }
  /* ---- هالك الشهر مقابل اللي فات (Pro+) ---- */
  if(inv()&&B.moves&&Stk&&Stk.wasteValue&&Stk.ensure&&Stk.ensure()){
    const w=B.moves.filter(x=>x.type==='waste'),cur=w.filter(x=>x.date>=ms),prev=w.filter(x=>x.date<ms);
    M.waste={cur:Stk.wasteValue(cur),prev:Stk.wasteValue(prev),curRows:cur};M.ok.waste=true;
  }
  /* ---- التزام الحضور: آخر 7 أيام (لحد إمبارح) مقابل الـ 7 اللي قبلهم ---- */
  if(Pay&&Pay.ready&&Pay.ready()&&recs){
    const a1=t.addDays(today,-7),b1=t.addDays(today,-1),a0=t.addDays(today,-14),b0=t.addDays(today,-8);
    const months=[...new Set([a0.slice(0,7),b1.slice(0,7)])],cnt={cur:{p:0,a:0},prev:{p:0,a:0}},absList=[],daily={};
    months.forEach(m=>{
      const [x,y]=rangeOf(m),rows=Pay.monthRows(m,recs.filter(r=>r.date>=x&&r.date<=y),true).filter(r=>inBr(r.branch));
      rows.forEach(r=>(r.days||[]).forEach(d=>{
        const w=d.k>=a1&&d.k<=b1?'cur':(d.k>=a0&&d.k<=b0?'prev':'');if(!w)return;
        if(w==='cur'&&(d.status==='present'||d.status==='absent')){const q=daily[d.k]=daily[d.k]||{p:0,a:0};if(d.status==='present')q.p++;else q.a++}
        if(d.status==='present')cnt[w].p++;else if(d.status==='absent'){cnt[w].a++;if(w==='cur')absList.push({name:r.name,k:d.k})}
      }));
    });
    const rate=c=>c.p+c.a>0?Math.round(c.p/(c.p+c.a)*100):null;
    M.trend={cur:rate(cnt.cur),prev:rate(cnt.prev),curN:cnt.cur,prevN:cnt.prev,abs:absList.sort((a,b)=>a.k<b.k?1:-1),daily:Array.from({length:7},(_,i)=>{const k=t.addDays(today,-7+i),q=daily[k];return {k,rate:q&&q.p+q.a>0?Math.round(q.p/(q.p+q.a)*100):null}})};M.ok.trend=true;
  }
  /* ---- الأسبوع الجاي ---- */
  {
    const to=t.addDays(today,7),days=[];for(let i=1;i<=7;i++)days.push(t.addDays(today,i));
    const lv=(B.lv||[]).filter(r=>r.status==='approved'&&inBr(staffBr.get(r.staffId))).sort((a,b)=>a.date<b.date?-1:1);
    const sw=(S.swapreqs||[]).filter(x=>x.status!=='cancelled'&&x.date>today&&x.date<=to&&(br==='all'||inBr(staffBr.get(x.aId))||inBr(staffBr.get(x.bId))));
    (S.staff||[]).filter(s=>s.active!==false&&inBr(s.branch)&&s.swaps).forEach(s=>days.forEach(k=>{const w=s.swaps[k];if(w&&w.solo)sw.push({date:k,aName:s.name,solo:true})}));
    sw.sort((a,b)=>a.date<b.date?-1:1);
    const off=[];days.forEach(k=>{(S.staff||[]).filter(s=>s.active!==false&&inBr(s.branch)).forEach(s=>{if(t.isOffOn(s,k))off.push({k,name:s.name,id:s.id})})});
    M.week={lv,sw,off,days,ok:!!B.lv};
    if(see&&Pay&&Pay.ready&&Pay.ready()){
      const cfg=Pay.payCfg(),pd=Math.min(28,Math.max(1,Number(cfg.payDay)||5)),dd=Number(today.slice(8));
      const pm=B.pm,hadPrev=(S.staff||[]).some(s=>s.createdAt&&t.dkey(s.createdAt)<ms),prevOpen=hadPrev&&!Pay.isLocked(pm);
      /* مرتبات الشهر اللي فات بتتصرف يوم payDay من الشهر ده. لو اتقفلت (أو المحل جديد) بنبص على الشهر الحالي ويتصرف يوم payDay من الشهر الجاي */
      const forM=prevOpen?pm:month,due=shiftM(forM,1)+'-'+pad(pd);
      M.week.pay={forMonth:forM,due,left:Math.round((t.fromKey(due)-t.fromKey(today))/864e5),locked:Pay.isLocked(forM),overdue:prevOpen&&dd>pd};
    }
  }
  return M;
}

/* كشف الشهر لكل موظف (لبطاقات وبروفايل الموظفين). بيتحسب مرة ويتخزّن لحد ما الداتا تتغيّر */
function staffMonth(){
  const B=D.base,Pay=window.ThrillsPay;if(!B||!Pay||!Pay.ready||!Pay.ready())return null;
  const recs=recsNow();if(!recs)return null;
  const month=B.month,ck=D.ts+'|'+month+'|'+recs.length+'|'+(Pay.items?Pay.items().length:0)+'|'+Pay.isLocked(month);
  if(D._sm&&D._sm.k===ck)return D._sm.map;
  const [ms,me]=rangeOf(month),map=new Map();
  try{
    const mr=recs.filter(r=>r.date>=ms&&r.date<=me);Pay.monthRows(month,mr,true).forEach(r=>map.set(r.id,r));
    /* الشهر المقفول: الفلوس من لقطة القفل زي الكشف بالظبط، وأيام الحضور بس من السجلات */
    if(Pay.isLocked(month))Pay.monthRows(month,mr).forEach(r=>{const f=map.get(r.id);if(r.snap&&f)map.set(r.id,Object.assign({},f,r,{days:f.days}))});
  }catch(e){return null}
  D._sm={k:ck,map};return map;
}
window.ThrillsDash={load,metrics,forgot,rec,invalidate,clear,staffMonth,touched,state:()=>({loaded:!!D.base,busy:!!D.busy,err:D.err})};
})();
