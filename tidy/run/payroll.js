/* Thrills - المرتبات (للمدير بس): بتحسب من الحضور حسب قواعدك: تأخير، غياب، إجازات، نسيان انصراف، إضافي، سلف، عجز كاشير.
   المرتبات والقواعد في collections مقفولة للمدير (pay, paycfg, payitems, paymonths). */
(function(){
'use strict';
const T=()=>window.__T;
const DEF={divisor:30,grace:30,halfAfter:0,fullAfter:120,lateHalf:0.5,lateFull:1,absentDays:1,leavesMax:3,forgotFree:5,forgotDays:0.5,lateMin:true,permFree:3,permDecideDays:2,permExtraDays:0,permRejDays:0,otRate:1,otMin:15,payDay:5,coverReplace:true};
const P={pay:{},items:[],months:{},cfg:Object.assign({},DEF),month:'',recs:null,recsFor:'',loading:false,uid:null,unsubs:[],ok:{p:false,i:false,m:false,c:false},openId:null,sure:null};
const AR='٠١٢٣٤٥٦٧٨٩';
const n=v=>{const x=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[٫,]/g,'.'));return isFinite(x)?x:0};
const pad=x=>String(x).padStart(2,'0');
const nf=(x,d)=>Number(x).toLocaleString(window.TLOC,{minimumFractionDigits:0,maximumFractionDigits:d==null?2:d});
const c100=v=>Math.round(v*100+1e-9);                  // الفلوس بالقروش (أعداد صحيحة) عشان مفيش فروق تقريب
const money=c=>nf(c/100,2)+' ج';
const sgn=c=>(c>0?'+':c<0?'−':'')+nf(Math.abs(c)/100,2);
const monthOf=k=>k.slice(0,7);
const range=m=>{const p=m.split('-').map(Number);return [m+'-01',m+'-'+pad(new Date(p[0],p[1],0).getDate())]};
const shiftM=(m,d)=>{const p=m.split('-').map(Number);const x=new Date(p[0],p[1]-1+d,1);return x.getFullYear()+'-'+pad(x.getMonth()+1)};
const fmtMonth=m=>{const p=m.split('-').map(Number);return new Date(p[0],p[1]-1,1).toLocaleDateString(window.TLOC,{month:'long',year:'numeric'})};
const payDateTxt=m=>{const p=shiftM(m,1).split('-').map(Number);return new Date(p[0],p[1]-1,P.cfg.payDay).toLocaleDateString(window.TLOC,{day:'numeric',month:'long'})};
const hm=m=>{m=Math.round(m);const h=Math.floor(m/60),x=m%60;return (h?h+' س':'')+(h&&x?' ':'')+(x||!h?x+' د':'')};   // مدة: 5 س 20 د
const defMonth=()=>{const d=new Date();const m=d.getFullYear()+'-'+pad(d.getMonth()+1);return d.getDate()<=P.cfg.payDay?shiftM(m,-1):m};

/* ---------- pure calculation (بتتختبر لوحدها) ---------- */
/* تاريخ سريان المرتب: pay = {salary, from, hist:[{salary, from}]}. أي مرتب من غير from يفضل بنفس الحساب القديم */
function salAt(pay,k){
  if(!pay||!pay.from||k>=pay.from)return n(pay&&pay.salary);
  let v=null,b='';(pay.hist||[]).forEach(h=>{const f=(h&&h.from)||'';if(h&&f<=k&&(v===null||f>=b)){v=n(h.salary);b=f}});
  return v===null?n(pay.salary):v;
}
/* المرتب الجديد: from = بيبدأ من إمتى، و null = تصحيح للرقم نفسه من غير زيادة */
function nextPay(old,salary,from){
  if(!from)return {salary};
  const all=((old&&old.hist)||[]).concat({salary:n(old&&old.salary),from:(old&&old.from)||''}).filter(h=>(h.from||'')<from).map(h=>({salary:h.salary,from:h.from||''}));
  return {salary,from,hist:all};
}
/* وجود الموظف حوالين شيفته بالدقايق: before قبله، after بعده، miss ناقص جواه من غير استئذان، perm استئذان جواه لسه من غير موافقة، permOk استئذان اتوافق عليه */
function pres(rs,start,hrs){
  const end=start+hrs*3600e3,o={before:0,after:0,miss:0,perm:0,permOk:0},mn=(a,b)=>Math.max(0,b-a)/60000;let at=Math.max(start,rs[0].inAt),prev=null,out=0;
  rs.forEach(r=>{
    if(prev){const g=mn(at,Math.min(end,r.inAt)),e=prev.earlyLeave;o[e&&e.perm?(prev.permOk==='ok'?'permOk':'perm'):'miss']+=g}
    if(!r.outAt)return;
    o.before+=mn(Math.max(r.inAt,out),Math.min(start,r.outAt));o.after+=mn(Math.max(end,r.inAt,at),r.outAt);
    at=Math.max(at,r.outAt);out=Math.max(out,r.outAt);prev=r;
  });
  o.miss+=mn(at,end);
  return o;
}
/* T-31: فاضل كام يوم على آخر الشهر بعد النهارده. null = الشهر خلص */
const monthLeft=(m,today)=>{const [a,b]=range(m);return b<today?null:a>today?Number(b.slice(8)):Number(b.slice(8))-Number(today.slice(8))};
const leftTxt=l=>l===null?'':'الشهر لسه ما خلصش. '+(l===0?'النهارده آخر يوم فيه':l===1?'فاضل يوم':l===2?'فاضل يومين':'فاضل '+l+(l<=10?' أيام':' يوم'))+(l?'، وهيتحسبوا من غير غياب ولا تأخير':'');
/* خصم يوم الغياب بالقروش */
const absentCut=(salary,cfg)=>c100(cfg.absentDays*n(salary)/cfg.divisor);
function compute(st,pay,recs,items,cfg,month,env){
  const [from,to]=range(month),salary=salAt(pay,to),day=salary/cfg.divisor,hour=day/env.shiftHours;   // المعروض: مرتب آخر الشهر
  const dayAt=k=>k?salAt(pay,k)/cfg.divisor:day,hourAt=k=>dayAt(k)/env.shiftHours;   // كل يوم بمرتبه وقتها
  const mine=recs.filter(r=>r.staffId===st.id);
  const its=items.filter(i=>i.staffId===st.id&&i.month===month);
  const coverIn=items.filter(i=>i.type==='cover'&&i.month===month&&i.coverId===st.id);   // اللي غطّى
  const coverOut=items.filter(i=>i.type==='cover'&&i.month===month&&i.lateId===st.id);   // المتأخر
  const startK=pay&&/^\d{4}-\d{2}-\d{2}$/.test(pay.start||'')?pay.start:null;   // تاريخ بداية الشغل (اختياري): قبله مفيش غياب والمرتب بيتناسب
  const firstRec=mine.reduce((m,r)=>!m||r.date<m?r.date:m,''),addK=st.createdAt?env.dkey(st.createdAt):null;   // يوم إضافته للنظام: من غير غياب ولا تأخير تلقائي (غالبًا اتضاف بعد ما الشيفت بدأ)
  /* T-51: الغياب التلقائي بيبدأ من يوم الإضافة أو بداية الشغل، الأبعد فيهم. "بداية الشغل" لوحدها بتحدد المرتب بيتناسب من إمتى بس */
  const created=startK&&addK?(startK>addK?startK:addK):startK||addK||(st.orphan&&firstRec)||'0000-00-00';   // موظف اتحذف: مفيش تاريخ إضافة، فبنبدأ من أول حضور
  const endK=(st.active===false||st.orphan)?mine.reduce((m,r)=>r.date>m?r.date:m,'0000-00-00'):null;
  const inBrk=k=>(st.breaks||[]).some(x=>x&&k>=x.a&&(!x.b||k<x.b));   // فترات إيقاف (موظف اتوقف ورجع)   // موظف اتشال: المرتب لحد آخر يوم حضر فيه، وبعده مفيش غياب
  const days=[],lines=[],warns=[],leaves=[],forgot=[],permAll=[];
  const isOffDay=k=>env.isOff?env.isOff(st,k):st.dayOff===env.dow(k),tol=env.earlyTol==null?10:env.earlyTol,offNoOut=[];
  const otMins=k=>its.reduce((a,i)=>a+(i.type==='ot'&&i.date===k?Math.max(0,n(i.mins)):0),0);
  const L=(k,label,cents,date)=>{if(cents)lines.push({k,label,c:cents,date:date||null})};
  let k=from;
  while(k<=to){
    const rs=mine.filter(r=>r.date===k).sort((a,b)=>a.inAt-b.inAt),row={k,status:'',late:0,ot:0,otOk:0,note:''};
    if(k>env.today){row.status='future'}
    else if(rs.length){
      row.status='present';const r0=rs[0];
      const off=r0.shiftStart?env.offsetOf(r0.inAt,r0.shiftStart):null;
      row.late=off!=null&&off>0&&!isOffDay(k)&&k!==addK?Math.round(off):0;   // يوم الإجازة مالوش ميعاد يتأخر عنه
      const waive=its.some(i=>i.type==='late_ok'&&i.date===k),cov=coverOut.find(i=>i.date===k&&i.replace);
      const ha=cfg.halfAfter>cfg.grace?cfg.halfAfter:cfg.grace;   // بعد السماح وقبل حد الخصم = تأخير بيتسجّل من غير خصم
      const hrs=(env.hoursOf?env.hoursOf(r0):env.shiftHours)||9,perMin=cfg.lateMin!==false;
      let dd=perMin?(row.late>cfg.grace?Math.min(1,row.late/60/hrs):0):(row.late>cfg.fullAfter?cfg.lateFull:row.late>ha?cfg.lateHalf:0);
      if(!dd&&row.late>cfg.grace)row.lateWarn=true;
      row.lateDays=dd;
      if(dd&&waive){row.lateWaived=true;dd=0}
      if(dd&&cov){row.lateCover=true;dd=0}
      if(dd)L('late','تأخير '+row.late+' د ('+(perMin?(dd>=1?'يوم (حد أقصى)':'خصم '+row.late+' دقيقة'):(dd===1?'يوم':'نص يوم'))+')',-c100(dd*dayAt(k)),k);
      if(off!=null){
        /* T-52: الإضافي = الدقايق اللي كان موجود فيها فعلًا بعد نهاية الشيفت. الاستئذان جوه الشيفت بيتعوّض منها الأول */
        const p=pres(rs,r0.inAt-off*60000,hrs),m=Math.floor(p.after-p.perm-p.permOk+1e-6);if(m>=cfg.otMin)row.ot=m;
      }
      {   // قرارات المدير: يوم ناقص عن الوردية، أو شغل يوم الإجازة. مفيش خصم ولا زيادة غير لما المدير يختار
        const open=rs.some(r=>!r.outAt),worked=rs.reduce((a,r)=>a+(r.outAt?Math.max(0,(r.outAt-r.inAt)/60000):0),0),has=t=>its.some(i=>i.type===t&&i.date===k);
        if(isOffDay(k)){
          const m=Math.floor(worked-otMins(k));row.ot=0;
          if(open){if(k<env.today)offNoOut.push(k)}
          else if(m>0){row.offMin=m;row.offDec=has('off_ot')?'ot':has('off_ok')?'ok':'';if(row.offDec==='ot')L('ot','شغل يوم الإجازة '+hm(m),c100(m/60*hourAt(k)*cfg.otRate),k)}
        }else if(!open){
          let gap=0,hole=0;for(let i=0;i<rs.length-1;i++){const g=Math.max(0,(rs[i+1].inAt-rs[i].outAt)/60000);if(rs[i].earlyLeave&&rs[i].earlyLeave.perm)gap+=g;else hole+=g}
          const lastR=rs.slice().sort((a,b)=>b.outAt-a.outAt)[0],permOk=!!(lastR.earlyLeave&&lastR.earlyLeave.perm&&lastR.permOk==='ok');   // استأذن ومرجعش: قرار زي أي يوم ناقص. لو الاستئذان اتوافق عليه بيتدفع كامل، والخصم اختياري
          const end=(off!=null?r0.inAt-off*60000+hrs*3600e3:r0.inAt+hrs*3600e3)+gap*60000;
          /* T-52: الناقص = دقايق الشيفت اللي ماكانش موجود فيها. التأخير محسوب لوحده، والاستئذان اللي المدير وافق عليه مش ناقص.
             الوقت اللي اشتغله قبل الشيفت بيعوّض، والرجوع بعد نهاية الشيفت بيتحسب إضافي مش تعويض (إلا لو كان مستأذن) */
          const p=off!=null?pres(rs,r0.inAt-off*60000,hrs):null;
          const m=Math.round(p?Math.max(0,p.miss+Math.max(0,p.perm-p.after)-p.before):Math.min(Math.max(0,(end-lastR.outAt)/60000)+hole,hrs*60-worked));
          if(env.now>=end&&m>tol){
            row.shortOpt=permOk;
            row.shortC=Math.min(c100(m/60/hrs*dayAt(k)),Math.max(0,c100(dayAt(k))-c100(dd*dayAt(k))));   // المبلغ اللي هيتخصم لو المدير ضغط "اخصم الناقص"
            row.short=m;row.shortDec=has('short')?'cut':has('short_ok')?'ok':'';
            if(row.shortDec==='cut')L('early','ناقص '+hm(m)+' من الوردية',-row.shortC,k);
          }
        }
        row.pend=(row.short&&!row.shortDec&&!row.shortOpt?1:0)+(row.offMin&&!row.offDec?1:0);
      }
      {const pe=rs.filter(r=>r.earlyLeave&&r.earlyLeave.perm);pe.forEach(r=>{const e=r.earlyLeave,inf=!!(e&&e.to&&e.to!=='لسه ماستأذنش'&&e.to!=='—'),lapsed=!r.permOk&&!inf&&cfg.permDecideDays>0&&(r.outAt||0)+cfg.permDecideDays*864e5<env.now;permAll.push({k,no:r.permOk==='no'||lapsed,lapsed,ok:r.permOk==='ok'})});if(pe.length){row.perm=pe.length;row.permNo=pe.some(r=>r.permOk==='no');row.permBack=pe.every(r=>rs.some(x=>x!==r&&x.inAt>=(r.outAt||0)))}}
      {const ee=rs.find(r=>r.earlyLeave&&!r.earlyLeave.perm);if(ee)row.early=ee.earlyLeave;else if(rs.some(r=>r.earlyLeave&&r.earlyLeave.perm)&&!row.permBack)row.early=rs.find(r=>r.earlyLeave).earlyLeave}
      if(rs.some(r=>!r.outAt&&(k<env.today||env.now-r.inAt>=env.openMax))){row.forgot=true;forgot.push(k)}
    }else if((endK&&k>endK)||inBrk(k)){row.status='after'}
    else if(k<created&&!(startK&&k>=startK&&its.some(i=>i.type==='leave'&&i.date===k))){row.status='before'}
    else if(env.isOff?env.isOff(st,k):st.dayOff===env.dow(k)){row.status='off'}
    else if(k===env.today){row.status='today'}
    else if(its.some(i=>i.type==='leave'&&i.date===k)){row.status='leave';leaves.push(k)}
    else if(its.some(i=>i.type==='absent_ok'&&i.date===k)){row.status='waived'}
    else if(k===addK){row.status='before'}
    else{row.status='absent';L('absent','غياب من غير إذن '+k.slice(8)+' ('+cfg.absentDays+' أيام)',-c100(cfg.absentDays*dayAt(k)),k)}
    row.otOk=otMins(k);if(row.otOk)L('ot','إضافي '+row.otOk+' د',c100(row.otOk/60*hourAt(k)*cfg.otRate),k);   // أي إضافي المدير سجّله بيتدفع، حتى لو اليوم من غير بصمة أو عليه أكتر من بند
    days.push(row);k=env.addDays(k,1);
  }
  const pend=days.filter(d=>d.pend).length;
  if(pend)warns.push('أيام مستنية قرارك: '+pend+'. المرتب محسوب كأنها كاملة ومن غير زيادة');
  if(offNoOut.length)warns.push('اشتغل يوم إجازته ونسي الانصراف: '+offNoOut.map(d=>d.slice(8)).join('، ')+'. سجّل الانصراف عشان الساعات تتحسب');
  forgot.forEach((d,i)=>{if(i>=cfg.forgotFree)L('forgot','نسيان انصراف رقم '+(i+1)+' (بعد '+cfg.forgotFree+' تحذيرات)',-c100(cfg.forgotDays*dayAt(d)),d)});
  permAll.forEach((q,i)=>{   // الاستئذان: عدد مسموح في الشهر، وأكتر منه أو المرفوض بيتحوّل لجزاء بالمقدار اللي المدير محدده (صفر = علامة بس)
    const extra=i>=cfg.permFree&&!q.ok;
    if(q.no){if(cfg.permRejDays>0)L('perm',q.lapsed?'استئذان من غير قرار (المهلة عدّت)':'استئذان مرفوض',-c100(cfg.permRejDays*dayAt(q.k)),q.k)}
    else if(extra&&cfg.permExtraDays>0)L('perm','استئذان رقم '+(i+1)+' (بعد '+cfg.permFree+' مسموحة)',-c100(cfg.permExtraDays*dayAt(q.k)),q.k);
  });
  if(permAll.length>cfg.permFree)warns.push('استئذانات '+permAll.length+' أكتر من المسموح ('+cfg.permFree+' في الشهر)');
  if(permAll.some(q=>q.no&&!q.lapsed))warns.push('فيه استئذان مرفوض');if(permAll.some(q=>q.lapsed))warns.push('فيه استئذان المهلة عدّت من غير قرار (اتحسب مرفوض)');
  if(forgot.length&&forgot.length<=cfg.forgotFree)warns.push('نسي الانصراف '+forgot.length+' من '+cfg.forgotFree+' (تحذير)');
  /* T-45: اللي مالوش يوم إجازة ثابت بياخد راحته إجازة بإذن، فعددها مش مخالفة. والغياب عليه ممكن يكون راحة ما اتسجلتش */
  const noFix=!st.orphan&&!(st.dayOff>=0),absN=days.filter(d=>d.status==='absent').length;
  if(noFix&&absN)warns.push('مفيش يوم إجازة ثابت، وعليه '+(absN===1?'يوم غياب':absN===2?'يومين غياب':absN<=10?absN+' أيام غياب':absN+' يوم غياب')+'. راجع لو منهم راحة');
  if(leaves.length>cfg.leavesMax)warns.push('إجازات بإذن '+leaves.length+(noFix?'':' أكتر من المسموح ('+cfg.leavesMax+')'));
  if(leaves.some(d=>leaves.indexOf(env.addDays(d,1))>=0))warns.push('فيه إجازات ورا بعض');
  its.forEach(i=>{
    const a=c100(n(i.amount));
    if(i.type==='advance')L('advance','سلفة'+(i.note?' - '+i.note:''),-a,i.date);
    else if(i.type==='credit')L('credit','أجل: '+(i.note||''),-a,i.date);
    else if(i.type==='shortage')L('shortage','عجز كاشير'+(i.note?' - '+i.note:''),-a,i.date);
    else if(i.type==='penalty')L('penalty','جزاء'+(i.note?' - '+i.note:''),-a,i.date);
    else if(i.type==='bonus')L('bonus','مكافأة'+(i.note?' - '+i.note:''),a,i.date);
  });
  coverIn.forEach(i=>L('cover','غطّى مكان زميل '+n(i.hours)+' ساعة',c100(n(i.hours)*hourAt(i.date)*cfg.otRate),i.date));
  coverOut.forEach(i=>L('cover','اتغطّى مكانه '+n(i.hours)+' ساعة',-c100(n(i.hours)*(i.rate||hourAt(i.date))*cfg.otRate),i.date));
  const dim=days.length,preK=startK||(st.orphan&&firstRec)||null,pre=preK?days.filter(d=>d.k<preK).length:0,isPost=d=>d.status!=='present'&&!(preK&&d.k<preK)&&((endK&&d.k>endK)||inBrk(d.k)),post=days.filter(isPost).length;   // أيام بعد ما مشي أو وهو موقوف (حتى لو لسه مجتش)
  if(post>0&&post<dim)warns.push((endK?'اتشال من الشغل: المرتب اتحسب لحد آخر يوم حضر فيه ('+endK.slice(8)+')':'كان موقوف '+post+' يوم في الشهر: المرتب اتحسب من غيرهم')+'. عدّل بمكافأة أو جزاء لو الاتفاق غير كده');
  if(pre>0&&pre<dim&&startK)warns.push('بدأ الشغل يوم '+startK.slice(8)+': المرتب اتحسب على '+(dim-pre-post)+' يوم من '+dim);
  else if(!startK&&st.createdAt&&env.dkey(st.createdAt)>from&&env.dkey(st.createdAt)<=to)warns.push('اتضاف للنظام يوم '+env.dkey(st.createdAt).slice(8)+'. لو بدأ الشغل يومها حدد "بداية الشغل" في إعدادات المرتبات عشان المرتب يتناسب');
  const worked=Math.max(0,dim-pre-post),chg=days.filter((d,i)=>i&&salAt(pay,d.k)!==salAt(pay,days[i-1].k)).map(d=>d.k);   // أيام اتغيّر فيها المرتب جوه الشهر
  const base=c100(chg.length?days.filter(d=>!(preK&&d.k<preK)&&!isPost(d)).reduce((a,d)=>a+salAt(pay,d.k),0)/dim:(pre>0||post>0)&&worked<dim?salary*worked/dim:salary);let net=base;
  chg.forEach(d=>warns.push('المرتب اتغيّر يوم '+d.slice(8)+'. القديم: '+nf(salAt(pay,env.addDays(d,-1)))+' ج. الجديد: '+nf(salAt(pay,d))+' ج. كل يوم اتحسب بمرتبه'));
lines.forEach(l=>{net+=l.c});
  const sum=ks=>lines.filter(l=>ks.indexOf(l.k)>=0).reduce((a,l)=>a+l.c,0);
  if(salary>0&&net<0)warns.push('الصافي سالب');
  /* T-30: ماجاش خالص ولسه ليه أجر أيام الراحة. تحذير بس، والقرار للمدير */
  if(net>0&&absN&&!days.some(d=>d.status==='present')&&(to<env.today||absN>=7))warns.push('ما حضرش ولا يوم في الشهر ده، ولسه ليه '+money(net)+' عن أيام من غير خصم. راجعه قبل الصرف');
  {const dc=c100(day),dcOf=l=>c100(dayAt(l.date))||dc;if(dc>0){   // سقف خصم الجزاءات: مجموع الخصومات الجزائية في الشهر ما يزيدش عن أجر 5 أيام (قانون العمل 14 لسنة 2025، المادة 140). يوم الغياب نفسه مش جزاء، اللي زيادة عنه هو الجزاء.
    const pen=lines.reduce((a,l)=>a+(l.k==='late'||l.k==='forgot'||l.k==='penalty'||l.k==='perm'?-l.c:l.k==='absent'?Math.max(0,-l.c-dcOf(l)):0)*(dc/dcOf(l)),0);
    if(pen>5*dc+1e-6)warns.push('الخصومات الجزائية '+(Math.round(pen/dc*10)/10)+' يوم، وده أكتر من الحد القانوني (5 أيام أجر في الشهر). راجعها قبل الصرف')}}
  return {id:st.id,name:st.name,branch:st.branch,salary,base,day:c100(day),hour:c100(hour),days,lines,warns,net,
    late:sum(['late']),early:sum(['early']),absent:sum(['absent']),forgot:sum(['forgot']),adv:sum(['advance','credit']),short:sum(['shortage']),pen:sum(['penalty','perm']),
    ot:sum(['ot']),bonus:sum(['bonus']),cover:sum(['cover']),
    cnt:{warn:days.filter(d=>d.lateWarn).length,late:days.filter(d=>d.lateDays&&!d.lateWaived).length,absent:days.filter(d=>d.status==='absent').length,leave:leaves.length,forgot:forgot.length,pend}};
}

/* المطلوب دفعه = مجموع الصافي الموجب بس. اللي صافيه بالسالب عليه فلوس للمحل، ومابيقللش حق زمايله */
const payable=rs=>rs.reduce((a,r)=>a+(r.salary>0&&r.net>0?r.net:0),0);
/* الإجمالي = كل الصافي الموجب، وجزء منه اتدفع والباقي لسه */
const split=(rs,paid)=>{const total=payable(rs),pd=payable(rs.filter(r=>paid&&paid[r.id]));return {total,paid:pd,left:total-pd}};
const owed=rs=>rs.reduce((a,r)=>a+(r.salary>0&&r.net<0?-r.net:0),0);

/* ---------- data ---------- */
function env(){
  const t=T();return {today:t.dkey(Date.now()),now:Date.now(),openMax:t.OPEN_MAX,shiftHours:Number(t.S.cfg&&t.S.cfg.shiftHours)||9,earlyTol:t.S.cfg&&t.S.cfg.earlyTol!=null?Number(t.S.cfg.earlyTol):10,offsetOf:t.offsetOf,addDays:t.addDays,dkey:t.dkey,dow:k=>t.fromKey(k).getDay(),isOff:t.isOffOn,hoursOf:t.hoursOf};
}
/* الأجل (credits) بيتدمج مع بنود المرتب كنوع 'credit' وبيتحسب ضمن السلف */
function mergeItems(){P.items=(P.raw||[]).concat((P.cr||[]).map(c=>({id:'cr:'+c.id,type:'credit',staffId:c.staffId,month:c.month,date:c.date,amount:c.amount,note:c.item})))}
function sub(){
  const t=T(),S=t.S;const u=S.fbUser&&S.fbUser.uid;if(!S.db||!u||P.uid===u)return;
  P.unsubs.forEach(f=>{try{f()}catch(e){}});P.unsubs=[];P.uid=u;P.ok={p:false,i:false,m:false,c:false};if(!P.month)P.month=defMonth();
  const fail=()=>{P.uid=null};
  if(!t.seePay()){   // T-06: مفتاح المرتبات مقفول: إجازات وإعفاءات التأخير وقواعد الحساب بس. مفيش أي مبلغ بيتحمّل
    P.pay={};P.months={};P.cr=[];P.ok.p=P.ok.m=true;
    P.unsubs.push(S.db.collection('payitems').where('type','in',['leave','late_ok']).onSnapshot(q=>{P.raw=t.mapDocs(q);mergeItems();P.ok.i=true;refresh()},()=>{P.ok.i=true;fail();refresh()}));
    P.unsubs.push(S.db.doc('paycfg/main').onSnapshot(s=>{P.cfg=Object.assign({},DEF,s.exists?s.data():{});P.ok.c=true;refresh()},()=>{P.ok.c=true;fail();refresh()}));
    return;
  }
  P.unsubs.push(S.db.collection('pay').onSnapshot(q=>{P.pay={};q.docs.forEach(d=>{P.pay[d.id]=d.data()});P.ok.p=true;refresh()},()=>{P.ok.p=true;fail();refresh()}));
  P.unsubs.push(S.db.collection('payitems').onSnapshot(q=>{P.raw=t.mapDocs(q);mergeItems();P.ok.i=true;refresh()},()=>{P.ok.i=true;fail();refresh()}));
  P.unsubs.push(S.db.collection('credits').onSnapshot(q=>{P.cr=t.mapDocs(q);mergeItems();refresh()},()=>{}));
  P.unsubs.push(S.db.collection('paymonths').onSnapshot(q=>{P.months={};q.docs.forEach(d=>{P.months[d.id]=d.data()});P.ok.m=true;refresh()},()=>{P.ok.m=true;fail();refresh()}));
  P.unsubs.push(S.db.doc('paycfg/main').onSnapshot(s=>{P.cfg=Object.assign({},DEF,s.exists?s.data():{});P.ok.c=true;refresh()},()=>{P.ok.c=true;fail();refresh()}));
}
function clear(){
  P.unsubs.forEach(f=>{try{f()}catch(e){}});P.unsubs=[];P.uid=null;P.pay={};P.items=[];P.raw=[];P.cr=[];P.months={};stopRecs();P.cfg=Object.assign({},DEF);P.openId=null;P.month='';
  P.ok={p:false,i:false,m:false,c:false};
}
const ready=()=>P.ok.p&&P.ok.i&&P.ok.m&&P.ok.c;
/* حضور شهر الكشف (T-60): بيتحدّث لوحده طول ما الشهر مفتوح قدام المدير.
   مابنحسبش غير بعد أول رد من السيرفر: نسخة المتصفح ممكن يكون فيها حضور يومين بس، فالباقي يتحسب غياب.
   ولو التحميل فشل، P.recs بتفضل null ومفيش رقم بيظهر. */
const attQ=m=>{const [a,b]=range(m);return T().S.db.collection('attendance').where('date','>=',a).where('date','<=',b)};
const haveRecs=()=>!!P.recs&&P.recsFor===P.month;
function stopRecs(){if(P.recUn)try{P.recUn()}catch(e){}clearTimeout(P.recT);P.recUn=null;P.recM='';P.recs=null;P.recsFor='';P.recErr=P.recSlow=false}
function loadRecs(){
  const m=P.month;if(P.recM===m)return;
  stopRecs();P.recM=m;
  P.recT=setTimeout(()=>{P.recSlow=true;refresh()},8000);
  P.recUn=attQ(m).onSnapshot({includeMetadataChanges:true},q=>{
    if(P.recM!==m)return;
    if(P.recsFor===m){if(!q.docChanges().length)return}
    else if(q.metadata.fromCache)return;
    /* بصمة موظف تاني ماتعيدش رسم التفاصيل المفتوحة قدام المدير */
    const det=()=>P.openId&&P.recs&&ready()?JSON.stringify(rowOf(P.openId)):'',was=det();
    clearTimeout(P.recT);P.recs=T().mapDocs(q);P.recsFor=m;P.recErr=P.recSlow=false;refresh(!!was&&det()===was);
  },()=>{if(P.recM!==m)return;clearTimeout(P.recT);P.recs=null;P.recsFor='';P.recErr=true;refresh()});
}
/* قراية الحضور من السيرفر نفسه قبل تثبيت الشهر. بترمي خطأ لو مفيش نت أو السيرفر مارَدّش.
   الطلب لازم يختلف عن attQ (أكبر من يوم 00 بدل من يوم 01، والنتيجة واحدة): لو نفس الطلب مفتوح، المكتبة بترجّع اللي عندها من غير ما تسأل السيرفر */
async function srvRecs(m){
  if(navigator.onLine===false)throw new Error('offline');
  return T().mapDocs(await Promise.race([T().S.db.collection('attendance').where('date','>',m+'-00').where('date','<=',range(m)[1]).get({source:'server'}),new Promise((_,r)=>setTimeout(()=>r(new Error('slow')),12000))]));
}
function activeStaff(){
  const {S}=T();return S.staff.filter(s=>s.active!==false||(P.recs||[]).some(r=>r.staffId===s.id)).sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
}
/* موظفين الكشف: الشغالين + اللي اتشالوا وليهم حضور + اللي اتحذفوا وليهم حضور أو بنود في الشهر (عشان مرتبهم وسلفهم مايختفوش) */
function staffFor(recs,month){
  const {S}=T(),ids=new Set(S.staff.map(s=>s.id)),seen=new Set();
  const out=S.staff.filter(s=>s.active!==false||recs.some(r=>r.staffId===s.id));
  const add=(id,name,branch)=>{if(!id||ids.has(id)||seen.has(id))return;seen.add(id);out.push({id,name:(name||'موظف')+' (اتحذف)',branch,orphan:true,active:false})};
  recs.forEach(r=>add(r.staffId,r.name,r.branch));
  (P.items||[]).forEach(i=>{if(i.month===month)add(i.staffId,i.staffName||i.name)});
  return out.sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
}
function rows(){
  const snap=P.months[P.month];
  if(snap&&snap.locked&&snap.rows)return snap.rows.map(r=>Object.assign({snap:true},r));
  const e=env();return staffFor(P.recs||[],P.month).map(s=>compute(s,P.pay[s.id],P.recs||[],P.items,P.cfg,P.month,e));
}
function refresh(sameDet){
  const t=T();if(!t)return;const {S,$}=t;
  if(S.view!=='admin'||!$('#abody'))return;
  if(S.tab==='payroll'){
    if(P.sure==='lock'&&!P.lockBusy)P.sure=null;   // الأرقام اتغيّرت بعد أول ضغطة: القفل يتأكد من جديد
    const a=document.activeElement;if(a&&a.closest&&a.closest('#abody')&&/INPUT|SELECT|TEXTAREA/.test(a.tagName))return;
    $('#abody').innerHTML=tabPayroll();
    if(!sameDet&&P.openId&&$('#modal .pd'))openDetail(P.openId);
  }else if(S.tab==='ledger'){t.adminBody()
  }else if(S.tab==='payset'&&!(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#abody')&&/INPUT|SELECT/.test(document.activeElement.tagName))){
    $('#abody').innerHTML=tabSet();
  }
}

/* ---------- statement tab ---------- */
const ST={present:'حاضر',absent:'غياب',leave:'إجازة بإذن',waived:'معفى',off:'إجازة أسبوعية',future:'',before:'',today:'النهارده'};
function tabPayroll(){
  try{autoPub()}catch(e){}
  sub();if(!ready())return '<div class="empty cloading">جاري التحميل...</div>';
  if(!P.month)P.month=defMonth();
  loadRecs();
  const {esc}=T();const snap=P.months[P.month],locked=!!(snap&&snap.locked);
  const head='<h2 style="font-size:1.3rem">مرتبات '+fmtMonth(P.month)+'</h2>'+
    '<div class="ctrl stp-row">'+T().monthStepper(P.month,fmtMonth(P.month),'data-pa="mprev"','data-pa="mnext"','data-pa="mpick"')+'</div><div class="ctrl">'+
    '<span class="pill '+(locked?'ok':'warn')+'">'+(locked?'مقفول':'مفتوح')+'</span><small class="muted">يُصرف '+payDateTxt(P.month)+'</small></div>';
  if(!locked&&P.recErr)return head+'<div class="empty">مقدرتش أحمّل الحضور، فمش هنعرض أرقام ناقصة.<br><button class="btn" data-pa="rload" style="margin-top:12px">جرّب تاني</button></div>';
  if(!locked&&!haveRecs())return head+'<div class="empty">'+(P.recSlow?'النت مقطوع أو بطيء. الأرقام هتظهر لوحدها أول ما الحضور يتحمّل.':'جاري تحميل الحضور...')+'</div>';
  const rs=rows(),tot=a=>rs.reduce((x,r)=>x+(a(r)||0),0);
  const withSal=rs.filter(r=>r.salary>0);
  const noSal=rs.filter(r=>!(r.salary>0));
  const pendN=locked?0:tot(r=>r.cnt&&r.cnt.pend);
  const ded=tot(r=>r.late+(r.early||0)+r.absent+r.forgot+r.adv+r.short+r.pen+Math.min(0,r.cover)),add=tot(r=>r.ot+r.bonus+Math.max(0,r.cover));
  const NT=netOf(P.month),tn=NT.x?NT.n:'إجمالي الصافي';   // tn: نفس الرقم جوه جملة
  const tiles='<div class="tiles"><div class="stat"><b>'+nf(tot(r=>r.base)/100,0)+'</b><span>إجمالي المرتبات</span></div><div class="stat bad"><b>'+nf(Math.abs(ded)/100,0)+'</b><span>خصومات</span></div><div class="stat ok"><b>'+nf(add/100,0)+'</b><span>إضافي ومكافآت</span></div><div class="stat"><b>'+nf(payable(rs)/100,0)+'</b><span>'+NT.n+'</span></div></div>';
  const paid=(snap&&snap.paid)||{};
  const card=r=>'<article class="item rc" data-pa="det" data-id="'+esc(r.id)+'" role="button" tabindex="0"><div class="who">'+window.TidyAv.row(r)+'<div><b>'+esc(r.name)+'</b><small>'+esc((r.branch?T().brName(r.branch):'')+(r.salary>0?' · مرتب '+nf(r.salary,0):''))+'</small></div></div>'+
    '<div class="st">'+(r.salary>0?'':'<span class="pill warn">حدد المرتب</span>')+(r.cnt&&r.cnt.late?'<span class="pill warn">تأخير '+r.cnt.late+'</span>':'')+(r.cnt&&r.cnt.warn?'<span class="pill">تأخير من غير خصم '+r.cnt.warn+'</span>':'')+(r.cnt&&r.cnt.absent?'<span class="pill bad">غياب '+r.cnt.absent+'</span>':'')+(r.cnt&&r.cnt.forgot?'<span class="pill">نسيان '+r.cnt.forgot+'</span>':'')+(r.cnt&&r.cnt.pend&&!locked?'<span class="pill warn">مستني قرارك '+r.cnt.pend+'</span>':'')+((r.warns||[]).length?'<span class="pill warn">⚠ راجع</span>':'')+
    (paid[r.id]?'<span class="pill ok">اتدفع</span>':'')+(r.salary>0?'<b class="num" style="font-family:var(--f-display);font-size:1.15rem">'+money(r.net)+'</b>':'')+'</div></article>';
  const LY=window.ThrillsLayout,tools=LY?LY.bar('pay','<button class="btn pri" data-xa="fin-open">+ بند مالي</button>',[locked?(T().isBoss()?{label:'إعادة فتح الشهر',attrs:'data-pa="unlock"',tone:'bad',keep:true}:null):{label:'اقفل الشهر',attrs:'data-pa="lock"',keep:true},{label:'تصدير Excel (ملخص)',attrs:'data-pa="csv"'},{label:'تصدير Excel (التفاصيل)',attrs:'data-pa="csvd"'}].filter(Boolean)):
    '<div class="ctrl"><button class="btn" data-pa="csv">تصدير Excel (ملخص)</button><button class="btn" data-pa="csvd">تصدير Excel (التفاصيل)</button>'+(locked?(T().isBoss()?'<button class="btn bad sm" data-pa="unlock">إعادة فتح الشهر</button>':''):'<button class="btn pri" data-pa="lock">اقفل الشهر</button>')+'</div>';
  const sumH=LY?LY.sum([{v:nf(tot(r=>r.base)/100,0),l:'إجمالي المرتبات'},{v:nf(Math.abs(ded)/100,0),l:'خصومات',tone:'bad'},{v:nf(add/100,0),l:'إضافي ومكافآت',tone:'ok'},{v:nf(payable(rs)/100,0),l:NT.n,tone:'ok'}]):tiles;
  return head+(window.TidyChart&&rs.length?TidyChart.btn('pay'):'')+sumH+tools+
    (locked?'<div class="fnote" style="background:var(--ok-bg);color:var(--ok)">الشهر مقفول، الأرقام ثابتة ومش هتتأثر بأي تعديل بعد كده. '+(T().isBoss()?'لو محتاج تعدّل افتحه الأول.':'صاحب المحل بس اللي يقدر يفتحه.')+'</div>':'<div class="muted" style="font-size:.9rem">الأرقام مبدئية لحد ما تراجعها وتقفل الشهر. اضغط على أي موظف تشوف التفاصيل وتعدّل.</div>')+
    (NT.x?'<div class="muted" style="font-size:.9rem">'+NT.n+': '+NT.s+'</div>':'')+
    (pendN?'<div class="fnote">⚠ أيام مستنية قرارك: '+pendN+' (يوم ناقص عن الوردية أو شغل يوم إجازة). محسوبة دلوقتي كأنها كاملة ومن غير زيادة.</div>':'')+
    (split(rs,paid).paid?'<div class="fnote">'+tn+': '+money(split(rs,paid).total)+'. اتدفع منه: '+money(split(rs,paid).paid)+'. الباقي: '+money(split(rs,paid).left)+'.</div>':'')+
    (owed(rs)?'<div class="fnote">صافي بالسالب: '+money(owed(rs))+' ('+rs.filter(r=>r.salary>0&&r.net<0).map(r=>esc(r.name)).join('، ')+'). مش مطروح من '+tn+'.</div>':'')+
    '<div class="list">'+(withSal.length?withSal.map(card).join(''):'')+(noSal.length?'<h3 style="margin:10px 0 0">من غير مرتب مسجّل</h3>'+noSal.map(card).join(''):'')+(rs.length?'':'<div class="empty">مفيش موظفين. <div class="actions"><button class="btn pri" data-act="tab" data-t="staff">+ ضيف موظف</button></div></div>')+'</div>';
}

/* ---------- detail ---------- */
/* رسم بياني للمرتبات (قابل للتنزيل كصورة) */
if(window.TidyChart)TidyChart.reg('pay',function(){
  if(!ready()||!P.month)return null;
  const rs=rows();if(!rs.length)return null;const TC=TidyChart,PL=TC.B,tot=a=>rs.reduce((x,r)=>x+(a(r)||0),0);
  const dedOf=r=>Math.abs(r.late+(r.early||0)+r.absent+r.forgot+r.adv+r.short+r.pen+Math.min(0,r.cover))/100;
  const sal=rs.filter(r=>r.salary>0);
  const ded=Math.abs(tot(r=>r.late+(r.early||0)+r.absent+r.forgot+r.adv+r.short+r.pen+Math.min(0,r.cover)))/100,add=tot(r=>r.ot+r.bonus+Math.max(0,r.cover))/100,base=tot(r=>r.base)/100;
  const fm=v=>nf(Math.round(v),0)+' ج';
  const locked=!!(P.months[P.month]&&P.months[P.month].locked);
  const NT=netOf(P.month);
  return {title:'مرتبات '+fmtMonth(P.month),sub:(locked?'الشهر مقفول':'الشهر مفتوح')+' · يُصرف '+payDateTxt(P.month),shop:(T().S.cfg&&T().S.cfg.shopName)||'',file:'payroll-'+P.month,kinds:[
    {id:'net',label:NT.x?NT.n:'صافي كل موظف',type:'hbar',data:sal.map(r=>({l:r.name,v:r.net/100})).filter(d=>d.v>0).sort((a,b)=>b.v-a.v).slice(0,12),fmt:fm,note:NT.x?NT.s:'الصافي بعد الخصومات والإضافي.'},
    {id:'ded',label:'الخصومات',type:'hbar',data:rs.map(r=>({l:r.name,v:dedOf(r),c:PL.coral})).filter(d=>d.v>0).sort((a,b)=>b.v-a.v).slice(0,12),fmt:fm,note:'تأخير وأيام ناقصة وغياب ونسيان وسلف وعجز وجزاءات.'},
    {id:'mix',label:'المرتبات والخصومات',type:'donut',total:fm(payable(rs)/100),totalLabel:NT.n,data:[{l:'إجمالي المرتبات',v:base,c:PL.sky},{l:'خصومات',v:ded,c:PL.coral},{l:'إضافي ومكافآت',v:add,c:PL.mint}],fmt:fm}
  ]};
});
function rowOf(id){return rows().find(r=>r.id===id)}
function openDetail(id){
  const t=T(),{esc,openModal,fmtDateY}=t;const r=rowOf(id);if(!r)return;P.openId=id;const NT=netOf(P.month);
  const locked=!!(P.months[P.month]&&P.months[P.month].locked);
  const lineHTML=l=>'<div class="sr"><span>'+esc(l.label)+(l.date?' <small class="muted">'+esc(l.date.slice(5))+'</small>':'')+'</span><b style="color:var(--'+(l.c<0?'bad':'ok')+')">'+sgn(l.c)+'</b></div>';
  const sum='<div class="sum"><div class="sr"><span>المرتب الأساسي</span><b>'+money(r.base)+'</b></div>'+(r.lines.length?r.lines.map(lineHTML).join(''):'<div class="muted">مفيش خصومات ولا إضافات</div>')+
    '<div class="sr big"><span>'+NT.n+'</span><b>'+money(r.net)+'</b></div>'+(NT.s?'<small class="muted">'+NT.s+'</small>':'')+'</div>';
  const warns=(r.warns||[]).map(w=>'<div class="fnote">⚠ '+esc(w)+'</div>').join('');
  let table='';
  if(!locked&&r.days){
    const act=d=>{
      const b=[];
      if(d.status==='absent')b.push(['leave','إجازة بإذن'],['absent_ok','إعفاء']);
      if(d.lateDays&&!d.lateWaived&&!d.lateCover)b.push(['late_ok','إعفاء'],['cover','اتغطّى مكانه']);
      if(d.short&&!d.shortDec)b.push(['short','اخصم الناقص'+(d.shortC>0?' ('+money(d.shortC)+')':'')],['short_ok',d.lateDays?'اعفيه من الناقص':'اعفيه']);
      if(d.offMin&&!d.offDec)b.push(['off_ot','احسبه إضافي'],['off_ok','من غير زيادة']);
      if(d.ot&&!d.otOk)b.push(['ot','اعتمد '+d.ot+' د']);
      if(d.otOk)b.push(['unot','إلغاء الإضافي']);
      return b.map(x=>'<button class="btn sm" data-pa="day" data-d="'+d.k+'" data-t="'+x[0]+'" data-m="'+(d.ot||0)+'">'+x[1]+'</button>').join(' ');
    };
    const det=d=>{
      const a=[];
      if(d.status==='present'){if(d.late>0)a.push('وصل متأخر '+d.late+' د'+(d.lateWaived?' (معفى)':d.lateCover?' (اتغطّى)':''));else a.push('في الميعاد');
        if(d.early)a.push(d.early.perm?'استأذن ومرجعش (انصرف بدري)':'انصرف بدري وبلّغ '+d.early.to);if(d.perm&&d.permBack)a.push('استأذن ورجع كمّل'+(d.permNo?' (الاستئذان اترفض)':''));if(d.short)a.push('ناقص '+hm(d.short)+' من الوردية'+(d.shortDec==='cut'?' (اتخصم)':d.shortDec==='ok'?' (معفى)':''));if(d.offMin)a.push('اشتغل يوم إجازته '+hm(d.offMin)+(d.offDec==='ot'?' (إضافي)':d.offDec==='ok'?' (من غير زيادة)':''));if(d.forgot)a.push('نسي الانصراف');if(d.ot)a.push('زيادة '+d.ot+' د'+(d.otOk?' (معتمد)':''))}
      else if(d.otOk)a.push('إضافي '+d.otOk+' د (معتمد)');
      return a.join(' · ');
    };
    const vis=r.days.filter(d=>d.status!=='future'&&d.status!=='before'&&(d.status!=='present'||d.late>0||d.ot||d.forgot||d.early||d.permNo||d.short||d.offMin));
    const otp=vis.filter(d=>d.ot&&!d.otOk);
    table='<h3>الأيام اللي محتاجة نظرة <small class="muted">('+vis.length+')</small></h3>'+(otp.length>1?'<div class="actions"><button class="btn sm pri" data-pa="otall">اعتمد كل الإضافي ('+otp.length+' أيام)</button></div>':'')+(vis.length?'<div class="dlist">'+vis.map(d=>'<div class="dday"><div class="dh"><b>'+esc(d.k.slice(8))+'/'+esc(d.k.slice(5,7))+'</b><span class="dst dst-'+esc(d.status)+'">'+esc(ST[d.status]||'')+'</span></div>'+(det(d)?'<div class="dnote">'+esc(det(d))+'</div>':'')+'<div class="dact">'+act(d)+'</div></div>').join('')+'</div>':'<div class="muted">كل الأيام تمام.</div>');
  }
  const its=P.items.filter(i=>i.month===P.month&&(i.staffId===id||i.coverId===id||i.lateId===id)).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  const TL={credit:'أجل',advance:'سلفة',shortage:'عجز كاشير',bonus:'مكافأة',penalty:'جزاء',leave:'إجازة بإذن',absent_ok:'إعفاء غياب',late_ok:'إعفاء تأخير',short:'خصم يوم ناقص',short_ok:'إعفاء يوم ناقص',off_ot:'شغل يوم إجازة: إضافي',off_ok:'شغل يوم إجازة: من غير زيادة',ot:'إضافي',cover:'تغطية'};
  const itemsHTML=its.length&&!locked?'<h3>اللي اتسجّل</h3><div class="list">'+its.map(i=>'<div class="fr"><b>'+esc(TL[i.type]||i.type)+(i.date?' <small class="muted">'+esc(i.date.slice(5))+'</small>':'')+'</b><span>'+(i.amount?nf(i.amount):i.mins?i.mins+' د':i.hours?i.hours+' س':'')+(i.note?' · '+esc(i.note):'')+'</span><button class="btn sm bad" data-pa="delitem" data-id="'+esc(i.id)+'">شيل</button></div>').join('')+'</div>':'';
  const adds=locked?'':'<div class="actions"><button class="btn sm" data-pa="add" data-t="advance">+ سلفة</button><button class="btn sm" data-pa="add" data-t="shortage">+ عجز كاشير</button><button class="btn sm" data-pa="add" data-t="bonus">+ مكافأة</button><button class="btn sm" data-pa="add" data-t="penalty">+ جزاء</button><button class="btn sm" data-pa="add" data-t="leave">+ إجازة بإذن</button><button class="btn sm" data-pa="add" data-t="ot">+ إضافي</button></div>';
  const snap=P.months[P.month],paid=snap&&snap.paid&&snap.paid[id];
  openModal('<div class="pd"><header class="pdh"><h2>'+esc(r.name)+'</h2><span class="pdm">'+fmtMonth(P.month)+'</span></header>'+
    (r.salary>0?'<div class="pdr"><span>اليوم <b>'+money(r.day||0)+'</b></span><span>الساعة <b>'+money(r.hour||0)+'</b></span></div>':'<div class="fnote">مفيش مرتب مسجّل للموظف ده. '+(t.isBoss()?'حدده من "المرتبات والقواعد".':'صاحب المحل هو اللي يحدده.')+'</div>')+
    (warns?'<div class="pdw">'+warns+'</div>':'')+sum+(table?'<section class="pds">'+table+'</section>':'')+(itemsHTML?'<section class="pds">'+itemsHTML+'</section>':'')+(adds?'<section class="pds"><h3>تسجيل بند</h3>'+adds+'</section>':'')+
    (locked&&r.salary>0?'<div class="actions"><button class="btn '+(paid?'':'pri')+'" data-pa="paid" data-id="'+esc(id)+'">'+(paid?'اتدفع ✓ (دوس للإلغاء)':'تم دفع المرتب')+'</button></div>':'')+
    '<div class="actions"><button class="btn" data-act="close">إغلاق</button></div></div>','wide');
}
/* T-06: المرتب مايتحفظش من غير سطر في سجل المالك فيه القديم والجديد (القواعد بترفضه) */
function payWrite(b,id,patch,name){
  const t=T(),old=P.pay[id]||null,now=Object.assign({},old,patch),pk=x=>x?{salary:x.salary==null?null:x.salary,from:x.from||null,start:x.start||null}:null;
  const log=t.olog(b,'salary',id,name||(t.S.staff.find(s=>s.id===id)||{}).name,pk(old),pk(now));
  b.set(t.S.db.doc('pay/'+id),Object.assign({},patch,{log,updatedAt:Date.now()}),{merge:true});
}
const paySave=(id,patch)=>T().wr(()=>{const b=T().S.db.batch();payWrite(b,id,patch);return b.commit()});
async function addItem(o,key){
  const t=T(),S=t.S;const id=key||t.uid('pi');
  const doc=Object.assign({ts:Date.now(),by:(S.fbUser&&S.fbUser.email)||''},o);
  return t.wr(()=>S.db.doc('payitems/'+id).set(doc));
}
function form(type,staffId,preDate){
  const t=T(),{esc,openModal,S}=t;const r=rowOf(staffId);P.openId=null;P.form={type,staffId};
  const today=t.dkey(Date.now()),[a,b]=range(P.month),dflt=preDate||(today>=a&&today<=b?today:b);
  const TTL={advance:'سلفة',shortage:'عجز كاشير',bonus:'مكافأة',penalty:'جزاء',leave:'إجازة بإذن',ot:'إضافي معتمد',cover:'تغطية مكان زميل'};
  const amt='<label class="f">المبلغ (ج)<input id="pf-amt" class="inp num" type="number" inputmode="decimal" min="0" step="any"></label>';
  const dt='<label class="f">التاريخ<input id="pf-date" class="inp" type="date" value="'+dflt+'" min="'+a+'" max="'+b+'"></label>';
  const note='<label class="f">ملاحظة<input id="pf-note" class="inp" autocomplete="off"></label>';
  let body='';
  if(type==='advance')body=amt+'<label class="f">يتخصم على كام شهر؟<input id="pf-parts" class="inp num" type="number" min="1" max="12" value="1"><small>لو أكتر من 1 هتتقسم بالتساوي من الشهر ده.</small></label>'+note;
  else if(type==='shortage')body=amt+dt+note;
  else if(type==='bonus'||type==='penalty')body=amt+note;
  else if(type==='leave')body=dt;
  else if(type==='ot')body=dt+'<label class="f">الدقايق<input id="pf-min" class="inp num" type="number" min="1" step="1"></label>';
  openModal('<div class="pf"><h2>'+TTL[type]+' · '+esc(r?r.name:'')+'</h2>'+body+'<div class="err" id="pf-err"></div><div class="actions"><button class="btn pri" data-pa="formsave">حفظ</button><button class="btn" data-pa="formback">رجوع</button></div></div>');
}
async function saveForm(){
  const {$}=T();const f=P.form;if(!f)return;const err=m=>{$('#pf-err').textContent=m};
  const base={staffId:f.staffId,month:P.month,type:f.type};const val=id=>$(id)?$(id).value:'';
  let ok=true;
  if(f.type==='advance'){
    const amt=n(val('#pf-amt')),parts=Math.max(1,Math.min(12,Math.round(n(val('#pf-parts'))||1)));
    if(!(amt>0))return err('اكتب المبلغ');
    const each=Math.floor(c100(amt)/parts),rem=c100(amt)-each*parts;
    for(let i=0;i<parts&&ok;i++)ok=await addItem(Object.assign({},base,{month:shiftM(P.month,i),amount:(each+(i===parts-1?rem:0))/100,note:val('#pf-note')+(parts>1?' ('+(i+1)+'/'+parts+')':''),date:null}));
  }else if(f.type==='shortage'||f.type==='bonus'||f.type==='penalty'){
    const amt=n(val('#pf-amt'));if(!(amt>0))return err('اكتب المبلغ');
    ok=await addItem(Object.assign({},base,{amount:amt,note:val('#pf-note'),date:val('#pf-date')||null}));
  }else if(f.type==='leave'){
    const d=val('#pf-date');if(!d)return err('اختار التاريخ');
    ok=await addItem(Object.assign({},base,{date:d,month:d.slice(0,7)}));
  }else if(f.type==='ot'){
    const d=val('#pf-date'),m=Math.round(n(val('#pf-min')));if(!d||!(m>0))return err('اكتب التاريخ والدقايق');
    ok=await addItem(Object.assign({},base,{date:d,month:d.slice(0,7),mins:m}));
  }else if(f.type==='cover'){
    const cid=val('#pf-cover'),h=n(val('#pf-hours'));if(!cid||!(h>0))return err('اختار اللي غطّى وعدد الساعات');
    ok=await addItem({type:'cover',month:P.month,date:f.date,lateId:f.staffId,coverId:cid,hours:h,rate:c100(salAt(P.pay[cid],f.date)/P.cfg.divisor/env().shiftHours)/100,replace:$('#pf-rep').checked});
  }
  if(ok){P.form=null;T().toast('اتسجّل');openDetail(f.staffId)}
}
function coverForm(staffId,date){
  const t=T(),{esc,openModal,S}=t;const r=rowOf(staffId),d=r.days.find(x=>x.k===date);P.openId=null;P.form={type:'cover',staffId,date};
  const others=activeStaff().filter(s=>s.id!==staffId);
  openModal('<div class="pf"><h2>اتغطّى مكانه · '+esc(r.name)+'</h2><p class="muted" style="margin:0">'+esc(r.name)+' اتأخر '+d.late+' دقيقة يوم '+esc(date.slice(5))+'. مين اللي استناه أو وقف مكانه؟ إضافي الزميل بيتدفع له وبيتخصم من المتأخر.</p>'+
    '<label class="f">اللي غطّى<select id="pf-cover" class="inp"><option value="">اختار</option>'+others.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join('')+'</select></label>'+
    '<label class="f">عدد ساعات التغطية<input id="pf-hours" class="inp num" type="number" min="0.25" step="0.25" value="'+Math.round(d.late/60*4)/4+'"></label>'+
    '<label class="f" style="flex-direction:row;align-items:center;gap:10px"><input id="pf-rep" type="checkbox" '+(P.cfg.coverReplace?'checked':'')+' style="width:20px;height:20px"> يتخصم من المتأخر بدل خصم التأخير العادي</label>'+
    '<div class="err" id="pf-err"></div><div class="actions"><button class="btn pri" data-pa="formsave">حفظ</button><button class="btn" data-pa="formback">رجوع</button></div></div>');
}

/* ---------- salaries & rules tab ---------- */
/* المرتب الجديد بيبدأ من إمتى */
const salWas=p=>salAt(p,T().addDays(p.from,-1));
function salNote(p){return p&&p.from?'<small class="muted">من '+T().fmtDateY(p.from)+'، وقبلها '+nf(salWas(p))+' ج</small>':''}
/* مفيش تاريخ افتراضي: المدير بيختار الشهر بنفسه، وقبل الحفظ بيشوف كل شهر مفتوح هيتغيّر بالرقم قبل وبعد */
/* T-50: المرتب اللي اتمسح بيفضل متسجّل في was، عشان الجديد يعدّي على نفس النافذة والشهور القديمة تفضل بمرتبها */
const wasOf=p=>p?n(p.salary)||n(p.was):0,everSet=p=>!!p&&(p.salary!=null||n(p.was)>0),oldPay=id=>{const p=P.pay[id]||{};return Object.assign({},p,{salary:wasOf(p)})};
function salEdit(p,v){   // المدير كتب رقم في خانة المرتب: يتحفظ على طول، ولا يعدّي على النافذة، ولا مفيش تغيير
  const old=n(p&&p.salary);
  if(v===old)return {};
  if(!(v>0))return {save:{salary:0,was:old}};
  if(!everSet(p))return {save:{salary:v}};
  if(!old&&n(p.was)===v)return {save:{salary:v,was:null}};   // رجّع نفس الرقم اللي مسحه
  return {ask:true};
}
/* رقم جديد ضعف القديم أو أكتر، أو نصه أو أقل: غالبًا صفر زيادة أو ناقص. تنبيه بس، والحفظ شغال */
function salFar(old,v){if(!(old>0&&v>0))return '';const up=v>=old,r=up?v/old:old/v;if(r<2)return '';const x=Math.round(r*10)/10;return (up?'أكبر':'أصغر')+' من القديم '+(x===2?'مرتين':nf(x,1)+(x>10||x%1?' مرة':' مرات'))}
const mStart=m=>m+'-01',curM=()=>T().dkey(Date.now()).slice(0,7);
function salFloor(id){const t=T(),st=t.S.staff.find(s=>s.id===id)||{},p=P.pay[id]||{};return (p.start||(st.createdAt?t.dkey(st.createdAt):curM()+'-01')).slice(0,7)}
function salForm(id,v){
  const t=T(),{esc,openModal,fmtDateY}=t,p=oldPay(id),gone=!n((P.pay[id]||{}).salary),st=t.S.staff.find(s=>s.id===id)||{},c=curM(),pv=shiftM(c,-1),nx=shiftM(c,1);P.openId=null;P.sal={id,v};
  const o=(m,l)=>'<option value="'+mStart(m)+'">'+fmtMonth(m)+' ('+l+')</option>';
  openModal('<div class="pf psf"><h2>مرتب '+esc(st.name||'')+'</h2><p class="muted" style="margin:0">'+(p.salary>0?'القديم'+(gone?' (اتمسح)':'')+': '+nf(p.salary)+' ج. ':'')+'الجديد: '+nf(v)+' ج.</p>'+
    (p.salary>0?'':'<div class="fnote">المرتب القديم اتمسح ومش متسجّل. أي شهر قبل البداية اللي هتختارها هيفضل من غير مرتب.</div>')+
    (salFar(p.salary,v)?'<div class="fnote">⚠ الرقم الجديد '+salFar(p.salary,v)+'. راجع الأصفار قبل ما تحفظ.</div>':'')+
    '<label class="f">المرتب الجديد بيبدأ من<select id="ps-m" class="inp"><option value="">اختار</option>'+(isLocked(pv)||salFloor(id)>pv?'':o(pv,'الشهر اللي فات'))+o(c,'الشهر الحالي')+o(nx,'الشهر الجاي')+'<option value="d">تاريخ تاني</option><option value="fix">مش زيادة، الرقم القديم كان غلط</option></select></label>'+
    '<label class="f" id="ps-dw" hidden>التاريخ<input id="ps-from" class="inp" type="date" value=""></label>'+
    (p.from?'<div class="fnote">متسجّل قبل كده: '+nf(p.salary)+' ج من '+fmtDateY(p.from)+'. لو اخترت نفس التاريخ أو تاريخ قبله، المرتب الجديد هيحل محله.</div>':'')+
    '<div id="ps-pv" aria-live="polite"></div><div class="err" id="ps-err"></div><div class="actions"><button class="btn pri" data-pa="salsave">حفظ</button><button class="btn" data-act="close">إلغاء</button></div></div>');
}
/* اختيار المدير: undefined = لسه ما اختارش، null = تصحيح، أو تاريخ */
function salPick(){
  const {$}=T(),m=($('#ps-m')||{}).value||'';if(!m)return undefined;if(m==='fix')return null;
  const d=m==='d'?($('#ps-from')||{}).value||'':m;return /^\d{4}-\d{2}-\d{2}$/.test(d)?d:undefined;
}
async function salPreview(){
  const t=T(),{S,$}=t,f=P.sal;if(!f||!$('#ps-pv'))return;
  $('#ps-dw').hidden=$('#ps-m').value!=='d';$('#ps-err').textContent='';
  const from=salPick(),tok=P.salTok=(P.salTok||0)+1,box=h=>{if(tok===P.salTok&&P.sal===f&&$('#ps-pv'))$('#ps-pv').innerHTML=h};f.seen=undefined;
  if(from===undefined)return box('');
  const old=oldPay(f.id),np=Object.assign({},old,nextPay(old,f.v,from)),c=curM(),fl=salFloor(f.id),a=from?from.slice(0,7):(old.from||fl).slice(0,7),all=[];
  for(let m=a>fl?a:fl;m<=c&&all.length<120;m=shiftM(m,1))all.push(m);
  const open=all.filter(m=>!isLocked(m)),show=open.slice(-3),hit=open.indexOf(c)>=0,cn=fmtMonth(c),N=[];
  if(!hit)N.push('<div class="muted">'+(isLocked(c)?cn+' مقفول، مش هيتغيّر.':'الشهر الحالي ('+cn+') مش هيتغيّر.')+'</div>');
  if(show.length){
    box('<div class="muted">بيحسب...</div>');const st=S.staff.find(s=>s.id===f.id);let L=null;
    try{
      const q=await Promise.race([S.db.collection('attendance').where('date','>=',mStart(show[0])).where('date','<=',range(show[show.length-1])[1]).get({source:'server'}),new Promise((_,r)=>setTimeout(()=>r(new Error('slow')),8000))]);
      const e=env(),rc=t.mapDocs(q).filter(r=>r.staffId===f.id),nt=(p,m)=>compute(st,p,rc.filter(r=>r.date.slice(0,7)===m),P.items,P.cfg,m,e).net;
      L=show.map(m=>'<div>'+fmtMonth(m)+': الصافي هيتحسب بـ <b class="num">'+money(nt(np,m))+'</b> بدل <b class="num">'+money(nt(old,m))+'</b></div>');
    }catch(e){L=show.map(m=>'<div>'+fmtMonth(m)+' هيتغيّر، ومقدرتش أحسب الرقم. راجع النت واختار تاني.</div>')}
    N.unshift('<div class="fnote">⚠ '+(hit?'<b>الشهر الحالي هيتغيّر</b>':'<b>شهور فاتت هتتغيّر</b>')+L.join('')+(open.length>show.length?'<div>وكمان شهور مفتوحة قبلهم: '+(open.length-show.length)+'</div>':'')+'</div>');
  }
  if(tok!==P.salTok)return;box(N.join(''));f.seen=from;
}
async function salSave(){
  const t=T(),f=P.sal;if(!f||P.salBusy)return;const from=salPick(),err=m=>{t.$('#ps-err').textContent=m};
  if(from===undefined)return err(t.$('#ps-m').value==='d'?'اختار التاريخ':'اختار المرتب الجديد بيبدأ من إمتى');
  if(f.seen!==from)return err('استنى لحد ما الحساب يظهر');
  P.salBusy=true;try{if(await paySave(f.id,Object.assign(nextPay(oldPay(f.id),f.v,from),{was:null}))){P.sal=null;t.closeModal();t.toast('اتحفظ');refresh()}}finally{P.salBusy=false}
}
function tabSet(){
  sub();if(!ready())return '<div class="empty cloading">جاري التحميل...</div>';
  const {esc,S}=T();const c=P.cfg;
  const f=(k,label,hint,step)=>'<label class="f">'+label+'<input class="inp num" type="number" inputmode="decimal" min="0" step="'+(step||'any')+'" data-pc="'+k+'" value="'+esc(c[k])+'">'+(hint?'<small>'+hint+'</small>':'')+'</label>';
  const list=S.staff.filter(s=>s.active!==false).sort((a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true}));
  return '<h2 style="font-size:1.3rem">المرتبات والقواعد</h2>'+
    '<section class="sec"><h3>مرتب كل موظف (شهري)</h3><small class="muted">المرتبات دي بتظهر ليك، وللمدير اللي فتحت له المرتبات بس.</small><div class="list">'+
    (list.length?list.map(s=>'<div class="item"><div class="who">'+window.TidyAv.h(s)+'<div><b>'+esc(s.name)+'</b><small>'+esc(T().brName(s.branch))+'</small></div></div>'+
      '<div class="psal"><input class="inp num" type="number" inputmode="decimal" min="0" step="any" placeholder="المرتب" data-psal="'+esc(s.id)+'" value="'+((P.pay[s.id]&&P.pay[s.id].salary)||'')+'" aria-label="مرتب '+esc(s.name)+'">'+salNote(P.pay[s.id])+'<label class="pstart">بداية الشغل<input class="inp" type="date" data-pstart="'+esc(s.id)+'" value="'+esc((P.pay[s.id]&&P.pay[s.id].start)||'')+'" aria-label="بداية شغل '+esc(s.name)+'"></label></div></div>').join(''):'<div class="empty">ضيف موظفين الأول. <div class="actions"><button class="btn pri" data-act="tab" data-t="staff">+ ضيف موظف</button></div></div>')+'</div></section>'+
    '<section class="sec"><h3>قواعد الحساب</h3>'+
    '<div class="row2">'+f('divisor','أيام الشهر لحساب قيمة اليوم','المرتب ÷ الرقم ده = قيمة اليوم. ساعة الوردية من الإعدادات.')+f('payDay','يوم صرف المرتب في الشهر','')+'</div>'+
'<details class="sgrp" open><summary>التأخير</summary><div class="sgb">'+
    '<div class="row2">'+f('grace','سماح التأخير للمرتبات (دقيقة)','لحد كده مفيش خصم. منفصل عن "فترة السماح" في الحضور (دي بس بتحدد ظهور "متأخر").')+(c.lateMin!==false?'':f('halfAfter','التأخير اللي بعده خصم (دقيقة)','بين السماح وهنا بيتسجّل تأخير من غير خصم. سيبه 0 لو الخصم يبدأ بعد السماح على طول.')+f('fullAfter','التأخير اللي بعده يوم كامل (دقيقة)','أكتر من كده يتخصم يوم كامل.'))+'</div>'+
    '<label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" data-pcb="lateMin"'+(c.lateMin!==false?' checked':'')+' style="width:24px;height:24px"> خصم التأخير بالدقيقة: لو عدّى السماح يتخصم التأخير كله (٤٠ دقيقة = خصم ٤٠ دقيقة بأجر الدقيقة)</label>'+
    (c.lateMin!==false?'<small class="muted">شيل العلامة لو عايز الخصم بالشرائح (نص يوم / يوم) بدل الدقيقة.</small>':'<div class="row2">'+f('lateHalf','خصم التأخير العادي (يوم)','بعد السماح وقبل الحد الأعلى.')+f('lateFull','خصم التأخير الكبير (يوم)','')+'</div>')+
    '</div></details>'+
'<details class="sgrp"><summary>الغياب ونسيان الانصراف</summary><div class="sgb">'+
    '<div class="row2">'+f('absentDays','خصم الغياب من غير إذن (أيام)','اليوم الواحد = أجر اليوم اللي ما اشتغلوش. أي زيادة عليه بتتحسب جزاء، ومجموع الجزاءات في الشهر ما يزيدش قانونًا عن أجر 5 أيام (قانون العمل 14 لسنة 2025). الجزاء محتاج إخطار وتحقيق مكتوب.')+f('leavesMax','الإجازات بإذن المسموحة في الشهر','')+'</div>'+
    '<div class="row2">'+f('forgotFree','نسيان الانصراف: عدد التحذيرات في الشهر','بعدها كل مرة يتخصم.')+f('forgotDays','خصم كل مرة بعد التحذيرات (يوم)','')+'</div>'+
    '</div></details>'+
'<details class="sgrp"><summary>الاستئذان</summary><div class="sgb">'+
    '<div class="row2">'+f('permFree','الاستئذان: عدد المسموح في الشهر','بعده كل استئذان بيتحوّل لجزاء.')+f('permExtraDays','جزاء كل استئذان زيادة (يوم)','صفر = تنبيه بس من غير خصم.')+'</div>'+
    '<div class="row2">'+f('permRejDays','جزاء الاستئذان المرفوض (يوم)','صفر = علامة بس من غير خصم.')+f('permDecideDays','مهلة قرارك على الاستئذان (يوم)','لو عدّت من غير قرار بيتحسب مرفوض. صفر = من غير مهلة.')+'</div>'+
    '</div></details>'+
'<details class="sgrp"><summary>الإضافي والتغطية</summary><div class="sgb">'+
    '<div class="row2">'+f('otRate','معامل الإضافي','1 = الساعة بنفس سعرها العادي. 1.5 = ساعة ونص.')+f('otMin','أقل إضافي يتعرض للاعتماد (دقيقة)','')+'</div>'+
    '<label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" data-pcb="coverReplace"'+(c.coverReplace?' checked':'')+' style="width:20px;height:20px"> التغطية تخصم من المتأخر بدل خصم التأخير العادي (الافتراضي)</label>'+
    '</div></details>'+
    '<div class="actions"><button class="btn pri" data-pa="cfgsave">حفظ القواعد</button></div></section>';
}

/* ---------- csv ---------- */
function saveCsv(name,data){
  const csv='﻿'+data.map(r=>r.map(c=>'"'+String(c==null?'':c).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  try{const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)}
  catch(e){T().toast('مقدرتش أنزّل الملف')}
}
const E=c=>(c/100).toFixed(2);
function csvSummary(){
  const rs=rows();
  saveCsv('tidy-payroll-'+P.month+'.csv',[['الموظف','الفرع','المرتب','قيمة اليوم','خصم تأخير','خصم يوم ناقص','خصم غياب','خصم نسيان انصراف','سلف','عجز كاشير','جزاءات','إضافي','مكافآت','تغطية',netOf(P.month).n]].concat(
    rs.map(r=>[r.name,r.branch?T().brName(r.branch):'',E(r.base),E(r.day||0),E(r.late),E(r.early||0),E(r.absent),E(r.forgot),E(r.adv),E(r.short),E(r.pen),E(r.ot),E(r.bonus),E(r.cover),E(r.net)])));
}
function csvDetail(){
  const out=[['الموظف','التاريخ','البند','المبلغ']],nn=netOf(P.month).n;
  rows().forEach(r=>{out.push([r.name,'','المرتب الأساسي',E(r.base)]);r.lines.forEach(l=>out.push([r.name,l.date||'',l.label,E(l.c)]));out.push([r.name,'',nn,E(r.net)])});
  saveCsv('tidy-payroll-details-'+P.month+'.csv',out);
}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-pa]');if(!el)return;const t=T();if(!t)return;const {S,$,wr,toast,closeModal}=t;const a=el.dataset.pa;
  const rerender=()=>{if(S.tab==='payroll'&&$('#abody'))$('#abody').innerHTML=tabPayroll()};
  const setMonth=m=>{stopRecs();P.month=m;P.openId=null;rerender()};
  if((a==='lock'||a==='csv'||a==='csvd')&&!haveRecs()&&!isLocked(P.month)){P.sure=null;return toast('استنى لحد ما الحضور يتحمّل')}
  switch(a){
    case 'mprev':setMonth(shiftM(P.month,-1));break;
    case 'mnext':setMonth(shiftM(P.month,1));break;
    case 'mpick':t.pickMonth(P.month,setMonth);break;
    case 'det':openDetail(el.dataset.id);break;
    case 'add':form(el.dataset.t,P.openId||P.lastId);break;
    case 'formback':{const id=P.form&&P.form.staffId;P.form=null;if(id)openDetail(id);else closeModal()}break;
    case 'formsave':if(P.formBusy)break;P.formBusy=true;try{await saveForm()}finally{P.formBusy=false}break;
    case 'salsave':await salSave();break;
    case 'day':{
      const id=P.openId,d=el.dataset.d,ty=el.dataset.t;
      if(ty==='cover'){coverForm(id,d);break}
      if(ty==='unot'){const its=P.items.filter(i=>i.staffId===id&&i.type==='ot'&&i.date===d);if(its.length)await wr(()=>{const b=S.db.batch();its.forEach(i=>b.delete(S.db.doc('payitems/'+i.id)));return b.commit()});break}
      const doc={staffId:id,month:d.slice(0,7),type:ty,date:d};if(ty==='ot')doc.mins=Number(el.dataset.m)||0;
      await addItem(doc,ty==='ot'?'ot_'+id+'_'+d:null);break;   // اعتماد نفس اليوم مرتين = بند واحد
    }
    case 'otall':{
      if(P.otBusy)break;
      const r=rowOf(P.openId);if(!r||!r.days)break;const ex=new Set(P.items.filter(i=>i.staffId===P.openId&&i.type==='ot').map(i=>i.date));
      const ds=r.days.filter(d=>d.ot&&!d.otOk&&!ex.has(d.k));
      /* منع الضغط المزدوج: الزرار بيقفل ويقول جاري الاعتماد لحد ما كل الأيام تتسجل */
      P.otBusy=true;if(el){el.disabled=true;el.textContent='جاري الاعتماد...'}
      try{for(const d of ds){await addItem({staffId:P.openId,month:d.k.slice(0,7),type:'ot',date:d.k,mins:d.ot},'ot_'+P.openId+'_'+d.k)}}
      finally{P.otBusy=false}
      toast('اتعمد الإضافي لـ '+ds.length+' أيام');
    }break;
    case 'delitem':{const di=el.dataset.id;await wr(()=>S.db.doc(di.indexOf('cr:')===0?'credits/'+di.slice(3):'payitems/'+di).delete());break}
    case 'rload':stopRecs();rerender();break;
    case 'lock':{
      if(P.lockBusy)break;
      if(P.sure!=='lock'){P.sure='lock';const pn=rows().reduce((x,r)=>x+((r.cnt&&r.cnt.pend)||0),0);
        const lt=leftTxt(monthLeft(P.month,t.dkey(Date.now())));
        if(lt||pn)toast([lt,pn?'أيام من غير قرار: '+pn+'. لو قفلت دلوقتي هتتحسب كاملة ومن غير زيادة':''].filter(Boolean).join('. '));
        el.textContent=lt||pn?[lt.split('،')[0],pn?'أيام من غير قرار: '+pn:''].filter(Boolean).join('. ')+'. تقفل برضه؟ دوس تاني':'اقفل الشهر؟ دوس تاني (تقدر تفتحه بعدين)';break}
      /* قبل التثبيت: الحضور من السيرفر. لو القراية فشلت مفيش قفل، ولو رقم اتغيّر المدير يشوفه الأول */
      const m=P.month,sig=()=>JSON.stringify(rows().map(r=>[r.id,r.net,(r.cnt&&r.cnt.pend)||0])),was=sig();
      P.lockBusy=true;el.textContent='بيراجع الحضور...';let fresh=null;
      try{fresh=await srvRecs(m)}catch(e){}finally{P.lockBusy=false;P.sure=null}
      if(P.month!==m||S.tab!=='payroll')break;
      if(!fresh){el.textContent='اقفل الشهر';toast('الشهر ما اتقفلش: مقدرتش أراجع الحضور من السيرفر. اتأكد من النت وجرّب تاني');break}
      P.recs=fresh;P.recsFor=m;
      if(sig()!==was){if($('#modal .lmsheet'))closeModal();rerender();toast('وصل حضور جديد والأرقام اتغيّرت. راجعها واقفل تاني');break}
      const rs=rows().map(r=>({id:r.id,name:r.name,branch:r.branch||'',salary:r.salary,base:r.base,day:r.day,hour:r.hour,lines:r.lines,warns:r.warns||[],net:r.net,late:r.late,early:r.early,absent:r.absent,forgot:r.forgot,adv:r.adv,short:r.short,pen:r.pen,ot:r.ot,bonus:r.bonus,cover:r.cover,cnt:r.cnt}));
      const old=P.months[m]||{};
      if(await wr(()=>{const b=S.db.batch();b.set(S.db.doc('paymonths/'+m),{locked:true,lockedAt:Date.now(),by:(S.fbUser&&S.fbUser.email)||'',rows:rs,paid:old.paid||{}});
        t.olog(b,'lock',m,fmtMonth(m),null,{net:payable(rs)/100,n:rs.length});return b.commit()})){if($('#modal .lmsheet'))closeModal();toast('الشهر اتقفل')}
    }break;
    case 'unlock':{
      if(P.sure!=='unlock'){P.sure='unlock';el.textContent='دوس تاني للتأكيد';break}
      P.sure=null;const old=P.months[P.month]||{};
      if(await wr(()=>{const b=S.db.batch(),log=t.olog(b,'unlock',P.month,fmtMonth(P.month),{rows:old.rows||null,lockedAt:old.lockedAt||null,lockedBy:old.by||'',net:payable(old.rows||[])/100});
        b.set(S.db.doc('paymonths/'+P.month),{locked:false,rows:null,paid:old.paid||{},log});return b.commit()})){if($('#modal .lmsheet'))closeModal();toast('الشهر اتفتح')}
    }break;
    case 'paid':{
      const old=P.months[P.month]||{},paid=Object.assign({},old.paid||{});const id=el.dataset.id;if(paid[id])delete paid[id];else paid[id]=Date.now();
      if(await wr(()=>S.db.doc('paymonths/'+P.month).set(Object.assign({},old,{paid}))))openDetail(id);
    }break;
    case 'csv':csvSummary();break;
    case 'csvd':csvDetail();break;
    case 'cfgsave':{
      const c=Object.assign({},P.cfg);document.querySelectorAll('[data-pc]').forEach(i=>{c[i.dataset.pc]=n(i.value)});document.querySelectorAll('[data-pcb]').forEach(i=>{c[i.dataset.pcb]=i.checked});
      if(!(c.divisor>=1))return toast('أيام الشهر لازم تكون 1 أو أكتر');
      if(c.lateMin===false&&c.grace>c.fullAfter)return toast('السماح لازم يكون أقل من حد اليوم الكامل');
      if(c.lateMin===false&&c.halfAfter>0&&c.halfAfter>c.fullAfter)return toast('حد الخصم لازم يكون أقل من حد اليوم الكامل');
      if(await wr(()=>{const b=S.db.batch(),d=t.chg(P.cfg,c);b.set(S.db.doc('paycfg/main'),c);if(d)t.olog(b,'rules','main','',d[0],d[1]);return b.commit()})){P.cfg=Object.assign({},DEF,c);toast('اتحفظت القواعد');publish().catch(()=>{})}
    }break;
  }
  if(a!=='lock'&&a!=='unlock')P.sure=null;
  if(a==='det')P.lastId=el.dataset.id;
});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-pa="det"]')){e.preventDefault();e.target.click()}});
document.addEventListener('change',async e=>{
  const x=e.target;if(!x||!x.dataset)return;const t=T();
  if(x.id==='ps-m'||x.id==='ps-from'){salPreview();return}
  if(x.dataset.pstart){const id=x.dataset.pstart,v=x.value||null;
    if(await paySave(id,{start:v}))t.toast('اتحفظ');return}
  if(!x.dataset.psal)return;
  const v=n(x.value),id=x.dataset.psal,p=P.pay[id],ed=salEdit(p,v);
  if(!ed.save){x.value=(p&&p.salary)||'';if(ed.ask)salForm(id,v);return}   // مرتب متسجّل قبل كده (حتى لو اتمسح): لازم نعرف الجديد بيبدأ من إمتى
  if(await paySave(id,ed.save))t.toast('اتحفظ');
});

async function salaryCost(month){
  sub();
  for(let i=0;i<60&&!ready();i++)await new Promise(r=>setTimeout(r,100));
  if(!ready())return null;
  const snap=P.months[month];
  if(snap&&snap.locked&&snap.rows)return {cents:snap.rows.reduce((a,r)=>a+r.net-(r.adv||0)-(r.short||0),0),locked:true,n:snap.rows.length};
  const t=T(),S=t.S,[a,b]=range(month);let recs;
  if(P.recsFor===month&&P.recs)recs=P.recs;
  else recs=t.mapDocs(await S.db.collection('attendance').where('date','>=',a).where('date','<=',b).get({source:'server'}));
  const e=env(),act=staffFor(recs,month);
  const rs=act.map(s=>compute(s,P.pay[s.id],recs,P.items,P.cfg,month,e));
  return {cents:rs.reduce((x,r)=>x+r.net-r.adv-r.short,0),locked:false,n:rs.length};
}
const isLocked=m=>!!(P.months[m]&&P.months[m].locked);
/* T-64: اسم الصافي حسب حالة الشهر. "متوقع" للشهر اللي لسه ما خلصش بس؛ اللي خلص مفيهوش أيام جاية. n = الاسم، s = السطر اللي تحته */
function netOf(m){
  if(isLocked(m))return {n:'الصافي',s:'',x:false};
  if(m<T().S.today.slice(0,7))return {n:'الصافي',s:'الأرقام مبدئية لحد ما الشهر يتقفل.',x:false};
  return {n:'الصافي المتوقع آخر الشهر',s:'محسوب على إن الأيام الجاية حضور كامل.',x:true};
}


const sleepP=ms=>new Promise(r=>setTimeout(r,ms));
async function ready2(){
  sub();if(!P.month)P.month=defMonth();
  for(let i=0;i<50&&!ready();i++)await sleepP(150);
  return ready();
}
/* ملخص الموظف (من غير مرتبات ولا خصم تأخير بالجنيه) بيتنشر في pub/{id} */
/* T-57: ملخص الموظف بيتقري من التابلت، فمفيهوش أي رقم محسوب من المرتب. المكافآت والجزاءات اللي المدير كتبها بإيده بس، وجزاء الاستئذان عدد من غير مبلغ */
function pubRow(r,month,ff){
  const L=(r.lines||[]).filter(l=>l.k==='bonus'||l.k==='penalty'),sum=k=>L.reduce((a,l)=>a+(l.k===k?Math.abs(l.c):0),0)/100,c=r.cnt||{};
  return {name:r.name,month,ff,late:c.late||0,absent:c.absent||0,leave:c.leave||0,forgot:c.forgot||0,present:(r.days||[]).filter(d=>d.status==='present').length,
    bonus:sum('bonus'),penalty:sum('penalty'),permPen:(r.lines||[]).filter(l=>l.k==='perm').length,lines:L.map(l=>({k:l.k,label:String(l.label||'').slice(0,120),c:l.c,date:l.date||null})),upd:Date.now()};
}
async function publish(){
  const t=T(),S=t.S;if(!t.seePay()||!(await ready2()))return false;
  loadRecs();for(let i=0;i<50&&!haveRecs()&&!P.recErr;i++)await sleepP(150);
  if(!haveRecs()&&!isLocked(P.month))return false;   // من غير حضور كامل مفيش ملخص يتكتب
  const rs=rows().filter(r=>!r.snap||r.lines);const b=S.db.batch();
  rs.forEach(r=>b.set(S.db.doc('pub/'+r.id),pubRow(r,P.month,P.cfg.forgotFree)));
  Object.keys(S.pub||{}).forEach(id=>{if(id[0]!=='_'&&S.pub[id].permPen==null&&!rs.some(r=>r.id===id))b.delete(S.db.doc('pub/'+id))});   // ملخص قديم لموظف مش في الكشف: فيه الإجمالي القديم
  return t.wr(()=>b.commit());
}
function suggest(){
  if(!T().seePay())return [];   // من غير البنود المالية مانعرفش مين عليه جزاء
  return rows().filter(r=>r.cnt&&!r.cnt.late&&!r.cnt.absent&&!r.cnt.forgot&&!r.pen&&(r.days||[]).some(d=>d.status==='present'))
    .map(r=>({id:r.id,name:r.name,present:(r.days||[]).filter(d=>d.status==='present').length,bonus:(r.bonus||0)/100})).sort((a,b)=>b.present-a.present||b.bonus-a.bonus);
}
/* للرئيسية: كشف شهر معيّن من غير ما نغيّر P.month ولا P.recs. fresh=true بيتجاهل لقطة الشهر المقفول (عشان نجيب أيام الحضور) */
function monthRows(month,recs,fresh){
  const snap=P.months[month];
  if(!fresh&&snap&&snap.locked&&snap.rows)return snap.rows.map(r=>Object.assign({snap:true},r));
  const e=env();return staffFor(recs,month).map(s=>compute(s,P.pay[s.id],recs,P.items,P.cfg,month,e));
}
let lastPub=0;function autoPub(){if(Date.now()-lastPub<180000)return;lastPub=Date.now();publish().catch(()=>{})}
/* U-02: كارت الرئيسية يفتح الشهر المكتوب عليه. بيغيّر الشهر المعروض بس، زي أسهم الشهور */
function openMonth(m){if(/^\d{4}-\d{2}$/.test(m||'')&&P.month!==m){stopRecs();P.month=m;P.openId=null}}
window.ThrillsPay={openMonth,payWrite,openId:()=>P.openId,hero(){if(!ready()||!P.month||!T().seePay())return null;const sn=P.months[P.month],lk=!!(sn&&sn.locked);if(!lk&&(P.recsFor!==P.month||!P.recs))return null;return {month:P.month,rows:rows(),paid:(sn&&sn.paid)||{},due:shiftM(P.month,1)+'-'+pad(P.cfg.payDay)}},autoPub,ensure:ready2,monthRows,ready,publish,suggest,month:()=>P.month,items:()=>P.items,defMonth:()=>defMonth(),shiftM,payCfg:()=>P.cfg,addItem,payable,split,owed,salaryCost,isLocked,tab(name){return name==='payset'?tabSet():tabPayroll()},clear,absentCut:(id,salary)=>ready()?absentCut(id?wasOf(P.pay[id]):salary,P.cfg):0,_t:{pubRow,salFar,monthLeft,absentCut,compute,DEF,c100,salAt,nextPay,salEdit,payable,split}};
})();
