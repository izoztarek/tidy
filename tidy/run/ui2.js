/* Tidy - شكل لوحة المدير. شغّال للكل، والمدير يقدر يرجع للشكل القديم من الإعدادات (لكل جهاز: localStorage tidyrun.ui2=0).
   لما يكون مقفول الملف ده بيعرّف المفتاح في الإعدادات وبس. مفيش أي كتابة في Firestore ومفيش حسابات جديدة. */
(function(){
'use strict';
let on=true;try{on=localStorage.getItem('tidyrun.ui2')!=='0'}catch(e){}
window.TidyU2sw={box:()=>'<section class="sec" id="u2sw"><h3>شكل لوحة المدير</h3><small class="muted">بيتغيّر على الجهاز ده بس، وتقدر ترجع في أي وقت. بياناتك وشاشة الحضور زي ما هي.</small><div class="chips" role="group" aria-label="شكل لوحة المدير"><button type="button" class="chip" data-u2set="0" aria-pressed="'+!on+'">الشكل القديم</button><button type="button" class="chip" data-u2set="1" aria-pressed="'+on+'">الشكل الجديد</button></div></section>'};
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-u2set]');if(!b||(b.dataset.u2set==='1')===on)return;
  try{localStorage.setItem('tidyrun.ui2',b.dataset.u2set)}catch(x){return}
  location.reload();
});
if(!on)return;

const T=()=>window.__T,U={q:'',last:'',html:'',fp:false,pid:null,all:false,rows:[],bz:new Map()},LTR=()=>window.__lang==='en';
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
/* خلفية الوش بلون مجموعة الوظيفة، في لوحة المدير بس (شاشة الحضور زي ما هي) */
{const A0=window.TidyAv,h0=A0.h,r0=A0.row,adm=()=>window.__T&&window.__T.S.view==='admin',bg=(h,s)=>adm()&&s&&s.role?h.replace(/--avbg:#[0-9A-Fa-f]{6}/,'--avbg:'+rc(s)):h;
A0.h=(s,x)=>bg(h0(s,x),s);A0.row=r=>bg(r0(r),window.__T&&window.__T.S.staff.find(x=>x.id===r.id)||r)}

/* ---------- الجملة الكبيرة فوق (من الداتا الموجودة) ---------- */
const H={
  /* U-04: كل المستني في قايمة، الأخطر الأول. السطر اللي بيتحفظ (U.bz) بيفضل مكانه وزرايره مقفولة لحد ما الحفظ يخلص */
  home(){
    const HM=window.ThrillsHome;if(!HM||!HM.todo)return '';
    const q=HM.todo(),R=q.rows.slice();U.bz.forEach((b,key)=>{const i=R.findIndex(x=>x.key===key);if(i<0)R.splice(Math.min(b.i,R.length),0,b.x)});U.rows=R;
    if(!R.length)return q.ready?'<h2 tabindex="-1">'+L('كله تمام','All good')+'</h2><p>'+L('مفيش حاجة مستنياك دلوقتي.','Nothing is waiting for you right now.')+'</p>':'<h2 tabindex="-1">'+L('بيحمّل…','Loading…')+'</h2>';
    const W=['',L('مشكلة','Problem'),L('محتاج ردك','Needs your reply'),L('خد بالك','Heads up')],C=['','bad','ask','warn'],show=U.all?R:R.slice(0,5),n=R.length;
    return '<h2 tabindex="-1">'+L(cnt(n,'حاجة واحدة مستنياك','حاجتين مستنيينك','حاجات مستنياك','حاجة مستنياك'),n===1?'1 thing is waiting for you':n+' things are waiting for you')+'</h2><div class="u2ls"><ul>'+
      show.map(x=>{const bz=U.bz.has(x.key),b=bz&&U.bz.get(x.key);return '<li class="'+C[x.k]+(x.wide?' wd':'')+(b&&b.bye?' bye':'')+'" data-key="'+E(x.key)+'" tabindex="-1"'+(bz?' aria-busy="true"':'')+'><span class="ci"'+(x.who?' style="background:'+rc(x.who)+'"':'')+' aria-hidden="true">'+(x.who?av(x.who):HM.icon(x.ic))+'</span><div class="tx">'+(W[x.k]?'<small>'+W[x.k]+'</small>':'')+'<b>'+x.title+'</b><span>'+x.note+'</span></div><div class="ac">'+(bz?x.acts.replace(/<button /g,'<button disabled '):x.acts)+'</div></li>'}).join('')+'</ul>'+
      (n>show.length?'<button type="button" class="mo" data-u2="more">'+L('وكمان '+(n-5),(n-5)+' more')+'</button>':'')+'</div>';
  },
  today(){
    const t=T(),S=t.S,k=S.adm.date,d=t.dayRows(k,S.adm.branch),R=d.rows.filter(x=>!x.st.orphan&&x.status!=='off'&&x.status!=='future');
    if(k>S.today||!d.rows.length)return '';
    const now=k===S.today,A=R.filter(x=>x.status==='absent'),late=x=>!!(x.rs[0]&&x.rs[0].lateMin>0),n=t.esc;
    const ttl=!A.length?(now?'مفيش غياب لحد دلوقتي':'محدش غاب في اليوم ده'):A.length<3?(now?'غياب النهارده: ':'غياب اليوم ده: ')+A.map(x=>n(first(x.st.name))).join(LTR()?' و ':' و'):
      cnt(A.length,'','','غايبين','غايب')+(now?' النهارده':' في اليوم ده');
    const sc=now?hours(R):'';
    const o=A.concat(R.filter(x=>x.status!=='absent'&&late(x)),R.filter(x=>x.status!=='absent'&&!late(x)&&x.rs.length)),show=o.length>6?o.slice(0,5):o;
    return '<h2>'+ttl+'</h2><p>'+(LTR()?(d.c.in+d.c.done)+' of '+R.length+' clocked in':'حضر '+(d.c.in+d.c.done)+' من '+R.length)+(d.c.late?' · المتأخرين '+d.c.late:'')+'</p>'+sc+
      (o.length?'<div class="u2crew">'+show.map(x=>'<button type="button" class="'+(x.status==='absent'?'x':late(x)?'w':'')+'" data-pf="'+n(x.st.id)+'" aria-label="بروفايل '+n(x.st.name)+'">'+av(x.st)+'<span>'+n(first(x.st.name))+'</span></button>').join('')+
        (o.length>6?'<button type="button" data-act="tab" data-t="staff" aria-label="كل الموظفين"><span class="av mr">+'+(o.length-5)+'</span><span>الباقي</span></button>':'')+'</div>':'');
  },
  staff(){
    const S=T().S,a=S.staff.filter(s=>s.active!==false).length;
    return a?'<h2>'+cnt(a,'موظف واحد في الفريق','موظفين اتنين في الفريق','موظفين في الفريق','موظف في الفريق')+'</h2><p>دوس على أي كارت يفتح الكارنيه بتاعه.</p>':'<h2>ضيف أول موظف</h2><p>كل موظف هيبقى له كارنيه فيه حضوره ومرتبه.</p>';
  },
  expiry(){
    const K=window.ThrillsStock;if(!K||!K.ensure()||!K.hasItems())return '';const a=K.attention();
    return '<h2>'+(a.expired?cnt(a.expired,'دفعة واحدة انتهت صلاحيتها','دفعتين انتهت صلاحيتهم','دفعات انتهت صلاحيتها','دفعة انتهت صلاحيتها'):a.soon?cnt(a.soon,'دفعة واحدة قربت تنتهي','دفعتين قربوا ينتهوا','دفعات قربت تنتهي','دفعة قربت تنتهي'):'مفيش دفعة منتهية ولا قربت')+'</h2>';
  }
};

/* ---------- أدوات التفاعل: محاولة على الشاشة بس، مفيش حفظ ---------- */
let memo={};const M1=(k,f)=>k in memo?memo[k]:(memo[k]=f());
const L=(a,b)=>LTR()?b:a,eg=v=>'<span class="num">'+nf(Math.round(v))+'</span> '+L('ج','EGP'),E=s=>T().esc(s==null?'':String(s));
const V={},gv=(k,d)=>V[k]==null?d:V[k];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const sl=(k,label,min,max,step,v)=>'<label class="u2sl" for="u2r">'+label+'</label><div class="u2rg"><button type="button" data-u2="inc" data-d="-1" aria-label="'+L('أقل','Less')+'">−</button><input type="range" id="u2r" data-k="'+E(k)+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"><button type="button" data-u2="inc" data-d="1" aria-label="'+L('أكتر','More')+'">+</button></div>';
const dyn=h=>'<div class="dyn">'+h+'</div>';
const seg=(k,xs,cur)=>'<div class="u2seg" role="group">'+xs.map(x=>'<button type="button" data-u2="pick" data-k="'+E(k)+'" data-v="'+E(x[0])+'" aria-pressed="'+(String(x[0])===String(cur))+'">'+x[1]+'</button>').join('')+'</div>';
const day=k=>E(new Date(T().fromKey(k)).toLocaleDateString(window.TLOC,{day:'numeric',month:'long'}));
const mon=m=>E(new Date(T().fromKey(m+'-01')).toLocaleDateString(window.TLOC,{month:'long'}));
const hm12=h=>{const x=h%24;return (x%12||12)+' '+L(x<12?'ص':'م',x<12?'AM':'PM')};

/* اليوم: العدد المفروض موجود كل ساعة حسب الشيفتات، والمشطوب = غايب */
function hours(R){
  const t=T(),k=t.S.today,P=R.map(x=>{const s=t.shiftAt(t.shiftIdOn(x.st,k),k);if(!s||!/^\d/.test(s.start||''))return null;const p=s.start.split(':').map(Number),a=p[0]+p[1]/60;return {x,a,b:a+(Number(s.hours)||Number(t.S.cfg.shiftHours)||9)}}).filter(Boolean);
  if(P.length<2)return '';
  const a=Math.floor(Math.min(...P.map(p=>p.a))),b=Math.min(a+24,Math.ceil(Math.max(...P.map(p=>p.b))));if(b-a<3)return '';
  const at=h=>{const q=P.filter(p=>p.a<h+1&&p.b>h);return [q.length,q.filter(p=>p.x.status==='absent').length]},H1=[];for(let h=a;h<b;h++)H1.push(at(h));
  const mx=Math.max(1,...H1.map(q=>q[0])),n=new Date(),nh=n.getHours()+(n.getHours()<a?24:0),v=clamp(gv('hr',nh),a,b-1),c=H1[v-a];
  return dyn('<div class="u2bars hrs">'+H1.map((q,i)=>'<span class="'+(i===v-a?'on':'')+'">'+(q[1]?'<s style="height:'+q[1]/mx*100+'%"></s>':'')+'<i style="height:'+(q[0]-q[1])/mx*100+'%"></i></span>').join('')+'</div><div class="u2ax"><span>'+hm12(a)+'</span><b>'+L('الساعة ','')+hm12(v)+': '+(c[0]-c[1])+L(' من ',' of ')+c[0]+'</b><span>'+hm12(b)+'</span></div>')+'<input type="range" class="u2ov" id="u2r" data-k="hr" min="'+a+'" max="'+(b-1)+'" step="1" value="'+v+'" aria-label="'+L('اختار الساعة','Pick an hour')+'">';
}
/* أثر الإجازة: الفرع هيشتغل بكام لو اتوافق */
function lvOn(r){
  const t=T(),S=t.S,X=window.ThrillsX,s=S.staff.find(x=>x.id===r.staffId),b=s&&s.branch,nd=k=>S.staff.filter(x=>x.active!==false&&x.branch===b&&!t.isOffOn(x,k)&&!X.leaves().some(l=>l.status==='approved'&&l.date===k&&l.staffId===x.id)).length;
  return {s,nd,off:!!s&&t.isOffOn(s,r.date),n0:s?nd(r.date):0};
}
function lvFx(r){const o=lvOn(r);return !o.s?'':o.off?L('اليوم ده إجازته أصلًا.','Already a day off.'):L('الفرع هيشتغل بـ '+(o.n0-1)+' بدل '+o.n0+'.','The branch runs with '+(o.n0-1)+' instead of '+o.n0+'.')}
H.ledger=()=>{
  const t=T(),S=t.S,X=window.ThrillsX,Q=((X&&X.leaves&&X.leaves())||[]).filter(r=>r.status==='pending').sort((a,b)=>a.date<b.date?-1:1);
  if(!Q.length)return '<h2>'+L('مفيش طلبات إجازة مستنياك','No leave requests waiting')+'</h2>';
  const r=Q[0],{s,nd,off,n0}=lvOn(r),bz=U.bz.has(r.id)?' disabled':'',days=[-3,-2,-1,0,1,2,3].map(i=>t.addDays(r.date,i));
  return '<div class="u2who">'+(s?'<button type="button" data-pf="'+E(s.id)+'" aria-label="بروفايل '+E(s.name)+'">'+av(s)+'</button>':'')+'<h2>'+L('طلب إجازة: '+E(first(r.staffName||'موظف'))+'، '+E(t.fmtDate(r.date)),'Leave request: '+E(first(r.staffName||''))+', '+E(t.fmtDate(r.date)))+'</h2></div><p>'+
    (s?(off?L('اليوم ده إجازته أصلًا.','Already a day off.'):L('لو وافقت، الفرع هيشتغل بـ '+(n0-1)+' بدل '+n0+'.','If you approve, the branch runs with '+(n0-1)+' instead of '+n0+'.')):'')+(Q.length>1?' '+L('وفي '+(Q.length-1)+' طلب كمان تحت.',(Q.length-1)+' more below.'):'')+'</p>'+
    (s?'<div class="u2wk">'+days.map(k=>'<span class="'+(k===r.date?'on':'')+'"><small>'+E(new Date(t.fromKey(k)).toLocaleDateString(window.TLOC,{weekday:'short'}))+'</small><b>'+(nd(k)-(k===r.date&&!off?1:0))+'</b><small>'+(+k.slice(8))+'</small></span>').join('')+'</div><small class="u2nt">'+L('الرقم: كام واحد في الشيفت لو وافقت.','Number: people on shift if you approve.')+'</small>':'')+
    '<div class="u2ac"><button class="btn pri" data-xa="lv-ok" data-id="'+E(r.id)+'"'+bz+'>'+L('موافق','Approve')+'</button><button class="btn" data-xa="lv-no" data-id="'+E(r.id)+'"'+bz+'>'+L('لأ','Decline')+'</button></div>';
};
/* التقارير: مين محتاج كلام في الفترة المختارة */
H.report=()=>{
  const t=T(),R=t.S.rep;if(!R.recs||R.loading)return '';
  const Q=M1('rep',()=>t.reportRows().filter(x=>!x.st.orphan&&(x.c.abs||x.c.lateM)).sort((a,b)=>(b.c.abs*480+b.c.lateM)-(a.c.abs*480+a.c.lateM)).slice(0,4));
  if(!Q.length)return t.reportRows().some(x=>x.c.present)?'<h2>'+L('الكل ملتزم في الفترة دي','Everyone was on track')+'</h2>':'';
  const q=Q.find(x=>x.st.id===V.rp)||Q[0],c=q.c,D=c.days.filter(d=>d.status==='present'||d.status==='absent'||d.status==='off'),lm=d=>d.status==='present'&&d.rs[0].lateMin>0?d.rs[0].lateMin:0;
  let B;if(D.length<=8)B=D.map(d=>({l:E(new Date(t.fromKey(d.k)).toLocaleDateString(window.TLOC,{weekday:'short'})),m:lm(d),a:d.status==='absent'?1:0}));
  else{B=[];for(let i=0;i<D.length;i+=7){const w=D.slice(i,i+7);B.push({l:day(w[0].k),m:w.reduce((a,d)=>a+lm(d),0),a:w.filter(d=>d.status==='absent').length})}}
  const mx=Math.max(1,...B.map(b=>b.m)),nm=E(first(q.st.name)),one=c.abs===1?L('غياب يوم','1 day absent'):c.abs===2?L('غياب يومين','2 days absent'):c.abs?L('غياب '+c.abs+' أيام',c.abs+' days absent'):'';
  return '<div class="u2chf">'+Q.map(x=>'<button type="button" data-u2="pick" data-k="rp" data-v="'+E(x.st.id)+'" aria-pressed="'+(x===q)+'">'+av(x.st)+'<span>'+E(first(x.st.name))+'</span></button>').join('')+'</div>'+
    '<h2>'+nm+': '+[one,c.lateM?L('تأخير ','late ')+E(t.fmtDur(c.lateM)):''].filter(Boolean).join(L(' و',', '))+'</h2><p>'+L('حضور ','Present ')+c.present+L(' من ',' of ')+c.exp+L(' يوم في الفترة دي.',' days in this period.')+'</p>'+
    '<div class="u2bars rp">'+B.map(b=>'<span><b>'+(b.m?Math.round(b.m):b.a?'':'0')+'</b>'+(b.a?'<s style="height:'+(b.m?18:66)+'%"></s>':'')+'<i class="'+(b.m?'x':'')+'" style="height:'+(b.m?Math.max(8,b.m/mx*(b.a?48:66)):b.a?0:5)+'%"></i><small>'+b.l+'</small></span>').join('')+'</div><small class="u2nt">'+L('الرقم: دقايق التأخير. المشطوب: غياب.','Number: minutes late. Hatched: absent.')+'</small>'+
    '<div class="u2ac"><button class="btn pri" data-pf="'+E(q.st.id)+'">'+L('افتح كارنيه '+nm,'Open '+nm+"'s badge")+'</button></div>';
};
H.orders=()=>{
  const t=T(),O=(window.ThrillsOrders.hero&&window.ThrillsOrders.hero())||[],Q=O.filter(o=>o.status==='new'||o.status==='prep').sort((a,b)=>a.at-b.at);
  if(!O.length)return '';if(!Q.length)return '<h2>'+L('مفيش طلبات مفتوحة','No open orders')+'</h2>';
  const o=Q.find(x=>x.id===V.or)||Q[0],sent=O.filter(x=>x.sentAt&&x.at),avg=sent.length>2?sent.reduce((a,x)=>a+x.sentAt-x.at,0)/sent.length/6e4:0,m=(Date.now()-o.at)/6e4,late=avg&&m>avg,st=(c,ic,a,b)=>'<div class="'+c+'"><em>'+ic+'</em>'+a+'<small>'+b+'</small></div>';
  return '<h2>'+L('طلب '+E(o.branchName||'الفرع')+' مستني من ',E(o.branchName||'Branch')+' order waiting ')+E(t.fmtDur(m))+'</h2>'+(avg?'<p>'+L('العادي عندك الطلب بيتبعت في ','Usually sent in ')+E(t.fmtDur(avg))+'.</p>':'')+
    (Q.length>1?seg('or',Q.slice(0,4).map(x=>[x.id,E(x.branchName||'')+(Q.filter(y=>y.branchName===x.branchName).length>1?' '+E(t.fmtT(x.at)):'')]),o.id):'')+
    '<div class="u2trk">'+st('d','✓',L('الطلب','Ordered'),E(t.fmtT(o.at)))+st(o.status==='prep'?'d':'',o.status==='prep'?'✓':'2',L('التجهيز','Preparing'),o.status==='prep'?(o.prepAt?E(t.fmtT(o.prepAt)):L('شغالين عليه','in progress')):L('لسه ما بدأش','not started'))+st(late?'w':'','3',L('الإرسال','Sent'),late?L('متأخر ','late ')+E(t.fmtDur(m-avg)):L('لسه','pending'))+'</div>';
};
/* المخزون: برطمان لكل خامة. لو عندك جردين، بنعرف الاستهلاك وتقدر تسحب لقدّام */
H.stock=()=>{
  const K=window.ThrillsStock;if(!K||!K.ensure()||!K.hasItems()||!K.hero)return '';
  const a=K.attention(),I=M1('stk',()=>K.hero().items.filter(g=>g.min>0||g.have>0).sort((x,y)=>(y.expired-x.expired)||((x.min?x.have/x.min:9)-(y.min?y.have/y.min:9))).slice(0,6));
  const ttl='<h2>'+(a.low?cnt(a.low,'خامة واحدة تحت الحد الأدنى','خامتين تحت الحد الأدنى','خامات تحت الحد الأدنى','خامة تحت الحد الأدنى'):'مفيش خامة تحت الحد الأدنى')+'</h2>';
  if(!I.length)return ttl;
  const rt=I.some(g=>g.rate>0),d=rt?gv('dy',0):0;
  return ttl+dyn('<div class="u2jars">'+I.map(g=>{const mx=Math.max(g.have,g.min*2)||1,h=g.rate>0?Math.max(0,g.have-g.rate*d):g.have,x=Math.min(h,g.exp),dl=g.rate>0?Math.floor(h/g.rate):null;
    return '<button type="button" data-sk="open" data-id="'+E(g.id)+'"><b>'+(dl!=null?(dl>99?'+99':dl)+'<small>'+L('يوم','d')+'</small>':g.min?Math.round(h/g.min*100)+'<small>%</small>':'·')+'</b><span class="j"><i style="height:'+(h-x)/mx*100+'%"></i>'+(x>0?'<s style="bottom:'+(h-x)/mx*100+'%;height:'+x/mx*100+'%"></s>':'')+(g.min?'<u style="bottom:'+g.min/mx*100+'%"></u>':'')+'</span><span>'+E(g.name.split(' ')[0])+'</span></button>'}).join('')+'</div>'+
    (rt?'<small class="u2nt">'+(d?L('بعد '+d+' يوم، تقدير من معدل استهلاكك في الجرد.','After '+d+' days, estimated from your counts.'):L('الأيام تقدير من معدل استهلاكك في الجرد.','Days are estimated from your counts.'))+'</small>':'<small class="u2nt">'+L('النسبة من الحد الأدنى. الخط هو الحد، والمشطوب منتهي أو قرّب ينتهي.','Percent of minimum. The line is the minimum, hatched is expired or expiring.')+'</small>'))+
    (rt?sl('dy',L('اسحب وشوف قدّام','Drag to look ahead'),0,14,1,d):'')+(a.low?'<div class="u2ac"><button class="btn pri" data-sk="po-from-stock">'+L('اعمل أمر شراء','Create purchase order')+'</button></div>':'');
};
H.po=()=>{const K=window.ThrillsStock;if(!K||!K.ensure()||!K.hasItems()||!K.hero)return '';const x=K.hero().need();
  return x.n?'<h2>'+(x.v>0?L('النواقص بحوالي ','Shortages worth about ')+eg(x.v):L(cnt(x.n,'خامة واحدة ناقصة','خامتين ناقصين','خامات ناقصة','خامة ناقصة'),x.n+' items short'))+'</h2><p>'+(x.v>0?L(cnt(x.n,'خامة واحدة','خامتين','خامات','خامة')+' تحت الحد',x.n+' items below minimum')+(x.miss?L('، و'+x.miss+' من غير سعر',', '+x.miss+' without a price'):'')+'.':'')+'</p>':'<h2>'+L('مفيش نواقص محتاجة طلب','Nothing needs ordering')+'</h2>'};
/* الجرد: الخامة اللي بتنقص في كل جرد */
H.count=()=>{const K=window.ThrillsStock;if(!K||!K.ensure()||!K.hero)return '';const h=K.hero(),Q=(h.counts||[]).filter(c=>c.lines).slice(0,4).reverse();if(h.counting)return '';
  if(!Q.length)return '<h2>'+L('أول جرد هيقولك إيه اللي بينقص','Your first count shows what goes missing')+'</h2>';
  const m={};Q.forEach((c,i)=>c.lines.forEach(l=>{const x=m[l.id]=m[l.id]||{n:l.name,v:Q.map(()=>0),t:0,c:0};if(l.val<0){x.v[i]=-l.val;x.t-=l.val;x.c++}}));
  const X=Object.keys(m).map(k=>m[k]).filter(x=>x.t>0).sort((a,b)=>b.t-a.t).slice(0,3);if(!X.length)return '<h2>'+L('مفيش عجز في آخر جرد','No shortage in the latest counts')+'</h2>';
  const mx=Math.max(...X.map(x=>Math.max(...x.v))),b=X[0];
  return '<h2>'+L(E(b.n)+(b.c>1?' نقص '+cnt(b.c,'','مرتين','مرات','مرة'):' ناقص')+' بـ ',E(b.n)+' short by ')+eg(b.t)+'</h2><p>'+L('من آخر '+cnt(Q.length,'جرد','جردين','جردات','جرد')+'.','Over your last '+Q.length+' counts.')+'</p><div class="u2mx" style="--n:'+Q.length+'">'+X.map(x=>'<b>'+E(x.n)+'</b>'+x.v.map(v=>'<span><i style="width:'+(v?Math.max(8,Math.sqrt(v/mx)*38):4)+'px"></i></span>').join('')+'<strong>'+eg(x.t)+'</strong>').join('')+'</div><small class="u2nt">'+L('كل دايرة جرد، من القديم للجديد. كل ما تكبر، النقص أغلى.','Each circle is a count, oldest first. Bigger means costlier.')+'</small>'};
H.recs=()=>{
  const C=window.ThrillsCost,A0=C&&C.hero&&C.hero();if(!A0)return '';const Q=A0.filter(r=>r.price>0&&r.per>0&&!r.unpriced).sort((a,b)=>a.mg-b.mg).slice(0,8);if(!Q.length)return '';
  const r=Q.find(x=>x.id===V.rc)||Q[0],lo=Math.max(1,Math.ceil(r.per)),hi=Math.ceil(Math.max(r.price,lo)*1.6),k='pr:'+r.id,p=clamp(gv(k,r.price),lo,hi),g=p-r.per,d=p-r.price;
  return (Q.length>1?seg('rc',Q.map(x=>[x.id,E(x.name)]),r.id):'')+dyn('<h2>'+L('مكسبك في '+E(r.name)+' ','You keep ')+'<span class="num">'+nf(Math.round(g*10)/10)+'</span> '+L('ج','EGP per '+E(r.name))+'</h2><p>'+L('لو بعته بـ ','Selling at ')+eg(p)+(Math.abs(d)>.01?L(d>0?'، يعني '+nf(Math.round(d*10)/10)+' ج زيادة في كل واحد.':'، يعني '+nf(Math.round(-d*10)/10)+' ج أقل في كل واحد.',', '+(d>0?'+':'−')+nf(Math.round(Math.abs(d)*10)/10)+' each.'):L('، سعرك دلوقتي.',', your price now.'))+'</p><div class="u2pb"><span class="a" style="flex:'+Math.max(r.per,p*.16)+'">'+nf(Math.round(r.per*10)/10)+'</span><span class="b" style="flex:'+Math.max(g,p*.16)+'">'+L('ليك ','yours ')+Math.round(g/p*100)+'%</span></div><small class="u2nt">'+L('الأسود تكلفة الخامات. الباقي قبل المرتبات والإيجار.','Black is ingredient cost. The rest is before wages and rent.')+'</small>')+sl(k,L('جرّب سعر تاني','Try another price'),lo,hi,1,Math.round(p));
};
/* المرتبات: تشيل كام كل يوم عشان الفلوس تجهز في ميعادها */
H.payroll=()=>{
  const P=window.ThrillsPay,h=P&&P.hero&&M1('pay',()=>P.hero());if(!h)return '';const t=T(),S=t.S,R=h.rows.filter(r=>r.salary>0&&r.net>0);if(!R.length)return '';
  const sp=P.split(h.rows,h.paid),due=Math.round(sp.left/100),tot=eg(Math.round(sp.total/100)),n=Math.round((t.fromKey(h.due)-t.fromKey(S.today))/864e5);
  if(due<=0)return '<h2>'+L('مرتبات '+mon(h.month)+' اتدفعت كلها',mon(h.month)+' salaries are all paid')+'</h2><p>'+L('إجمالي الصافي ','Total net pay ')+tot+'.</p>';
  if(n<=0)return '<h2>'+L('الباقي عليك ','Left to pay: ')+eg(due)+L(' مرتبات',' in salaries')+'</h2><p>'+L('من إجمالي ','Out of ')+tot+L('. مرتبات ','. ')+L(mon(h.month)+'، ميعادها ',mon(h.month)+', due ')+day(h.due)+'.</p>';
  if(n>62)return '';
  const st=due/n>500?50:10,need=Math.ceil(due/n/st)*st,lo=Math.max(st,Math.round(need*.5/st)*st),hi=Math.round(need*2/st)*st,k='sv:'+h.month,v=clamp(gv(k,need),lo,hi),f=Math.ceil(due/v),B=Math.min(12,n);
  return dyn('<h2>'+L('شيل ','Set aside ')+eg(v)+L(' كل يوم',' a day')+'</h2><p>'+L('الباقي ','The remaining ')+eg(due)+L(' من إجمالي ',' of ')+tot+(f<=n?L(' يجهز يوم ',' is ready by ')+day(t.addDays(S.today,f))+L(f<n?'، قبل الميعاد.':'، في الميعاد.',f<n?', early.':', on time.'):L(' هيتأخر لـ ',' slips to ')+day(t.addDays(S.today,f))+L('. الميعاد ','. Due ')+day(h.due)+'.')+'</p><div class="u2bars pay">'+Array.from({length:B},(_,i)=>{const x=Math.min(1,v*Math.round((i+1)*n/B)/due);return '<span><i class="'+(x>=.999?'y':'')+'" style="height:'+x*100+'%"></i></span>'}).join('')+'</div><div class="u2ax"><span>'+L('بكرة','Tomorrow')+'</span><b>'+day(h.due)+'</b></div>')+sl(k,L('جرّب تشيل كام في اليوم؟','How much a day?'),lo,hi,st,v)+'<small class="u2nt">'+(h.month>=S.today.slice(0,7)?L('محسوبة كأنك بتبدأ من النهارده، على الصافي المتوقع آخر الشهر.','Assumes you start today, on expected net at month end.'):L('محسوبة كأنك بتبدأ من النهارده، على إجمالي الصافي.','Assumes you start today, on total net pay.'))+'</small>';
};
/* المصروفات: البند اللي أعلى من عادته. بيقرا 3 شهور فاتوا مرة واحدة */
const PX={};
function past(h){
  const S=T().S,k=(S.fbUser&&S.fbUser.uid)+'|'+h.month;if(PX[k])return PX[k].m;
  PX[k]={m:null};const a=h.shiftM(h.month,-3),b=h.shiftM(h.month,-1);
  S.db.collection('expenses').where('date','>=',a+'-01').where('date','<=',b+'-31').get().then(q=>{const m={};for(let i=3;i>0;i--)m[h.shiftM(h.month,-i)]={};T().mapDocs(q).forEach(x=>{const y=m[String(x.date).slice(0,7)];if(y&&x.cat!==h.DRAW)y[x.cat]=(y[x.cat]||0)+(Number(x.amount)||0)});PX[k].m=m;later()}).catch(()=>{PX[k].m={}});return null;
}
H.exps=()=>{
  const h=window.ThrillsAcct&&window.ThrillsAcct.hero&&window.ThrillsAcct.hero();if(!h)return '';const cur={};h.ex.forEach(x=>{if(x.cat!==h.DRAW)cur[x.cat]=(cur[x.cat]||0)+(Number(x.amount)||0)});
  const cs=Object.keys(cur).sort((a,b)=>cur[b]-cur[a]);if(!cs.length)return '<h2>'+L('لسه مفيش مصروفات في '+mon(h.month),'No expenses in '+mon(h.month)+' yet')+'</h2>';
  const m=past(h)||{},Ms=Object.keys(m).filter(k=>Object.keys(m[k]).length),avg=c=>{const v=Ms.map(k=>m[k][c]||0).filter(x=>x>0);return v.length>1?v.reduce((a,b)=>a+b,0)/v.length:0};
  let c=h.cat!=='all'&&cur[h.cat]?h.cat:cs.filter(x=>avg(x)&&cur[x]>avg(x)*1.1).sort((a,b)=>(cur[b]-avg(b))-(cur[a]-avg(a)))[0];
  if(c&&Ms.length){const a=avg(c),up=a&&cur[c]>a*1.1,B=Ms.map(k=>[mon(k),m[k][c]||0]),mx=Math.max(cur[c],...B.map(b=>b[1]));
    return '<h2>'+(up?L(E(c)+' أعلى من العادي بـ ',E(c)+' above usual by ')+eg(cur[c]-a):E(c)+': '+eg(cur[c]))+'</h2><p>'+(a?L('العادي حوالي ','Usually about ')+eg(a)+L(' في الشهر.',' a month.'):L('في '+mon(h.month)+'.','In '+mon(h.month)+'.'))+'</p><div class="u2bars ex">'+B.map(b=>'<span><b>'+nf(Math.round(b[1]))+'</b><i style="height:'+Math.max(3,b[1]/mx*76)+'%"></i><small>'+b[0]+'</small></span>').join('')+'<span><b>'+nf(Math.round(cur[c]))+'</b>'+(up?'<s style="height:'+(cur[c]-a)/mx*76+'%"></s>':'')+'<i class="k" style="height:'+(up?a:cur[c])/mx*76+'%"></i><small>'+mon(h.month)+'</small></span></div>'}
  const T1=cs.reduce((a,x)=>a+cur[x],0),X=cs.slice(0,4),mx=cur[X[0]];c=X[0];
  return '<h2>'+L(E(c)+' أكبر مصروف: ','Biggest expense, '+E(c)+': ')+eg(cur[c])+'</h2><p>'+L('من إجمالي ','Out of ')+eg(T1)+L(' في ',' in ')+mon(h.month)+'.</p><div class="u2bars ex">'+X.map((x,i)=>'<span><b>'+nf(Math.round(cur[x]))+'</b><i class="'+(i?'':'k')+'" style="height:'+Math.max(3,cur[x]/mx*76)+'%"></i><small>'+E(x)+'</small></span>').join('')+'</div>';
};
/* المكسب: الشهر كله أيام. كام يوم بيروح لمين */
H.pnl=()=>{
  const h=window.ThrillsAcct&&window.ThrillsAcct.hero&&window.ThrillsAcct.hero();if(!h)return '';const p=h.pnl;if(p.sal==null)return '';
  if(!(p.sales>0))return '<h2>'+(p.miss?E(window.ThrillsAcct.missTxt(p.miss)):L('اكتب مبيعات الشهر تعرف فاضلك كام','Add this month\'s sales to see what is left'))+'</h2>'+(p.cost>0?'<p>'+L('تكلفتك لحد دلوقتي ','Your cost so far is ')+eg(p.cost)+L('. اللي فوقها هو الفاضل.','. Anything above that is what is left.')+'</p>':'');
  const D=+h.range(h.month)[1].slice(8),st=p.sales>20000?1000:100,lo=Math.max(st,Math.round(p.sales*.5/st)*st),hi=Math.round(p.sales*2/st)*st,k='sa:'+h.month,s=clamp(gv(k,p.sales),lo,hi),mat=p.byCat['خامات ومشتريات']||0,oth=p.exTotal-mat,pf=s-p.cost,B=Math.max(s,p.cost);
  const Q=[['k',p.sal],['x',mat],['w',oth],['y',Math.max(0,pf)]].map(q=>({c:q[0],e:D*q[1]/B})),fl=pf<0?D*s/p.cost:D;Q.forEach(q=>q.n=Math.floor(q.e));let left=D-Q.reduce((a,q)=>a+q.n,0);Q.slice().sort((a,b)=>(b.e%1)-(a.e%1)).forEach(q=>{if(left-->0)q.n++});
  let i=0;
  return dyn('<h2>'+(pf<0?L('ناقصك ','You are short ')+eg(-pf)+L(' عشان تغطي الشهر',' to cover the month'):pf>0?L('فاضلك حوالي ','About ')+eg(pf)+L(' بعد مصروفات الشهر',' left after this month\'s expenses'):L('الشهر يادوب مغطي نفسه','The month just breaks even'))+'</h2><p><span class="u2est">'+L('تقديري','Estimate')+'</span> '+(pf<0?L('المبيعات ','Sales ')+eg(s)+L(' والتكلفة ',' against costs of ')+eg(p.cost)+'.':L('من مبيعات ','From sales of ')+eg(s)+L('. المشتريات محسوبة كلها، حتى اللي لسه في المخزن.','. All purchases are counted, even stock still on the shelf.'))+'</p><div class="u2mo" aria-hidden="true">'+Q.map(q=>Array.from({length:q.n},()=>{i++;return '<i class="'+q.c+(i>fl?' o':'')+'">'+i+'</i>'}).join('')).join('')+'</div><div class="u2lg2"><span><i class="k"></i>'+L('مرتبات','Salaries')+'</span><span><i class="x"></i>'+L('خامات','Ingredients')+'</span><span><i class="w"></i>'+L('إيجار ومصاريف','Rent and other')+'</span><span><i class="y"></i>'+L('الفاضل','Left')+'</span></div>')+
    sl(k,L('جرّب: لو بعت بكام في الشهر؟','What if monthly sales were'),lo,hi,st,s)+'<small class="u2nt">'+L('كل دايرة يوم مبيعات. رقم تقديري بنفس المرتبات والمصروفات.','Each circle is a day of sales. Estimate with the same costs.')+'</small>';
};
/* القواعد: مثال بنفس معادلة المرتبات */
H.payset=()=>{
  const P=window.ThrillsPay;if(!P||!P.ready())return '';const c=P.payCfg(),pm=c.lateMin!==false,hrs=Number(T().S.cfg.shiftHours)||9,mx=pm?60:180,v=gv('lt',Math.min(mx,(Number(c.grace)||0)+15)),one=6000/(Number(c.divisor)||30),ha=c.halfAfter>c.grace?c.halfAfter:c.grace;
  const f=m=>pm?(m>c.grace?Math.min(1,m/60/hrs):0):(m>c.fullAfter?Number(c.lateFull):m>ha?Number(c.lateHalf):0),d=f(v)*one,stp=mx/12;
  return dyn('<h2>'+(d>0?L('لو اتأخر '+v+' دقيقة، يتخصم ',v+' minutes late costs ')+eg(d):L('لو اتأخر '+v+' دقيقة، مفيش خصم',v+' minutes late, no deduction'))+'</h2><p>'+(d>0?(pm?L('عدّى سماح الـ '+c.grace+' دقيقة، فالتأخير كله بيتحسب.','Past the '+c.grace+'-minute grace, so every minute counts.'):L('حسب شرايح التأخير اللي إنت محددها.','Based on the tiers you set.')):L('لسه في السماح ('+c.grace+' دقيقة).','Within the grace period ('+c.grace+' minutes).'))+'</p><div class="u2mn">'+Array.from({length:12},(_,i)=>'<i class="'+((i+1)*stp<=v+.01?(d>0?'b':'g'):'')+'"></i>').join('')+'</div><div class="u2ax"><span>'+L('في الميعاد','On time')+'</span><span>'+(pm?L('ساعة','1 hour'):L('3 ساعات','3 hours'))+'</span></div>')+
    sl('lt',L('جرّب دقايق تأخير','Try minutes late'),0,mx,5,v)+'<small class="u2nt">'+L('مثال على مرتب 6,000 ج ووردية '+hrs+' ساعات. القواعد نفسها بتتعدّل من تحت.','Example: 6,000 EGP salary, '+hrs+'-hour shift. Edit the rules below.')+'</small>';
};
/* T-64: الرقم محسوب على الشهر كله، فاسمه "متوقع" لحد ما الشهر يتقفل */
const NET=()=>L('الصافي المتوقع آخر الشهر','Expected net at month end'),NETS=()=>L('محسوب على إن الأيام الجاية حضور كامل.','Assumes full attendance for the coming days.');
/* كارتين الرئيسية */
function two(dr,M){
  const c=dr.c,R=dr.rows.filter(x=>!x.st.orphan),inn=R.filter(x=>x.status==='in'),exp=R.filter(x=>x.status!=='off'&&x.status!=='future').length,p=M&&M.week&&M.week.pay;
  return '<div class="u2two"><button type="button" class="b" data-act="tab" data-t="today">'+(R.length&&!exp&&!(c.in+c.done)?'<strong>'+L('النهارده إجازة','Day off today')+'</strong>':'<strong>'+(c.in+c.done)+'/'+exp+'</strong><span>'+L('حضروا النهارده','came in today')+'</span>')+'<span class="fs">'+inn.slice(0,3).map(x=>av(x.st)).join('')+(inn.length>3?'<span class="av mr">+'+(inn.length-3)+'</span>':'')+'</span></button>'+
    (p?'<button type="button" class="l" data-act="tab" data-t="payroll" data-pm="'+E(p.forMonth)+'"><strong>'+(p.overdue||p.left<0?L('متأخرة','Late'):p.left===0?L('النهارده','Today'):p.left+' '+L(p.left>2&&p.left<11?'أيام':'يوم','days'))+'</strong><span>'+L('على مرتبات ','to pay ')+mon(p.forMonth)+'</span><span class="fs"><small>'+(p.locked?L('الشهر مقفول وجاهز','Closed and ready'):L('الشهر لسه مفتوح','Still open'))+'</small></span></button>':'')+'</div>';
}
/* تحريك السلايدر بيغيّر الجزء المتغيّر بس */
function redo(){
  const el=document.getElementById('u2h'),t=T();if(!el||!H[t.S.tab])return;const h=H[t.S.tab]();el.__h=h;
  const x=document.createElement('template');x.innerHTML=h;const A1=el.querySelectorAll('.dyn'),B1=x.content.querySelectorAll('.dyn');A1.forEach((a,i)=>{if(B1[i])a.innerHTML=B1[i].innerHTML});
}
document.addEventListener('input',e=>{if(e.target.id!=='u2r')return;V[e.target.dataset.k]=Number(e.target.value);redo()});
const dr=v=>e=>{if(!v&&U.drag){U.drag=0;later()}else if(v&&e.target.id==='u2r')U.drag=1};
document.addEventListener('pointerdown',dr(1));['pointerup','pointercancel'].forEach(k=>document.addEventListener(k,dr(0)));

/* ===================== العمق: كل نافذة وفورم وقايمة جوّه الأقسام =====================
   تحسين فوق نفس الخانات والأزرار الأصلية (نفس الـ ids والـ data-*): مفيش وظيفة اتشالت ولا حساب اتغيّر. */
const mk=(h)=>{const x=document.createElement('template');x.innerHTML=h;return x.content.firstElementChild};
const XI='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const fire=(el,t)=>el.dispatchEvent(new Event(t,{bubbles:true}));
/* قايمة منسدلة → اختيارات بلمسة، والموظف → وشوش */
function pick(s){
  if(s.__u2||s.closest('.cl,.line,.xr,.po-l,.u2pk')||s.multiple||s.querySelector('optgroup')||s.dataset.lu!=null)return;
  const real=[...s.options].filter(o=>o.value!==''&&!o.disabled),staff=T().S.staff,fc=real.length&&real.every(o=>o.value==='all'||staff.some(x=>x.id===o.value));
  if(real.length<1||(!fc&&real.length>12))return;
  s.__u2=1;s.classList.add('u2hs');s.tabIndex=-1;s.setAttribute('aria-hidden','true');
  const lb=s.closest('label'),nm=lb?(lb.childNodes[0].textContent||'').trim():'',b=mk('<div class="u2pk'+(fc?' fc':'')+(s.dataset.wrap?' wr':'')+'" role="group"></div>');if(nm)b.setAttribute('aria-label',nm);
  if(lb)lb.after(b);else s.after(b);
  let q=null;if(fc&&real.length>10){q=mk('<input class="inp u2pq" type="search" autocomplete="off" placeholder="دوّر بالاسم" aria-label="دوّر على موظف">');b.before(q);q.addEventListener('input',()=>{const v=nrm(q.value);b.querySelectorAll('button').forEach(x=>{x.hidden=!!v&&nrm(x.textContent).indexOf(v)<0})})}
  const draw=()=>{const O=[...s.options].filter(o=>o.value!=='');b.__n=O.map(o=>o.value).join('|');
    b.innerHTML=O.map(o=>{const st=fc&&staff.find(x=>x.id===o.value);return '<button type="button" data-pv="'+E(o.value)+'">'+(fc?(st?av(st):'<span class="av mr">'+L('الكل','All')+'</span>')+'<span>'+E(st?first(st.name):o.textContent)+'</span>':E(o.textContent))+'</button>'}).join('');mark(1)};
  const mark=k=>{let on=null;b.querySelectorAll('button').forEach(x=>{const y=x.dataset.pv===s.value;x.setAttribute('aria-pressed',y);if(y)on=x});b.classList.toggle('off',s.disabled);if(k&&on&&b.scrollWidth>b.clientWidth)b.scrollLeft+=on.getBoundingClientRect().left-b.getBoundingClientRect().left-b.clientWidth/2+on.offsetWidth/2};
  b.addEventListener('click',e=>{const x=e.target.closest('button');if(!x||s.disabled)return;e.preventDefault();s.value=x.dataset.pv;mark();fire(s,'input');fire(s,'change')});
  s.__sync=()=>{const n=[...s.options].filter(o=>o.value!=='').map(o=>o.value).join('|');if(n!==b.__n)draw();else mark()};s.__show=()=>mark(1);draw();
}
/* رقم صغير → زرارين + و − جنب الخانة */
function step(i){
  if(i.__u2||i.disabled||i.readOnly||i.closest('.cl,.line,.item,.xr,.po-l,.cnt-in,.psal,.qadd'))return;const v=i.value.trim();if(!/^\d{1,3}$/.test(v)||+v>180||(i.dataset.acfg&&i.dataset.acfg!=='partners'))return;
  if(/amt|sal|price|qty|pin|cost/i.test(i.id))return;
  i.__u2=1;const w=mk('<div class="u2st"></div>'),d=+v>=60?15:+v>=20?5:1,lb=i.closest('label'),nm=(i.getAttribute('aria-label')||(lb?[...lb.childNodes].filter(x=>x.nodeType===3).map(x=>x.data).join(' '):'')).replace(/\s+/g,' ').trim();
  /* زرار − بقى أول عنصر جوه الـ label، فلازم الاسم يتربط بالخانة نفسها، وإلا الضغط على الاسم بينقّص الرقم */
  if(lb){if(!i.id){const k='u2n-'+(Object.values(i.dataset).join('-').replace(/[^\w-]/g,'')||'x');let q=k,j=1;while(document.getElementById(q))q=k+'-'+(++j);i.id=q}lb.htmlFor=i.id}
  if(nm)i.setAttribute('aria-label',nm);
  i.replaceWith(w);
  const mkb=(k,l)=>{const b=mk('<button type="button" aria-label="'+E(l+(nm?L('، ',', ')+nm:''))+'">'+(k<0?'−':'+')+'</button>');let tm;b.addEventListener('click',e=>{e.preventDefault();const lo=i.min===''?0:+i.min,hi=i.max===''?9999:+i.max;i.value=clamp((parseFloat(i.value)||0)+k*d,lo,hi);fire(i,'input');clearTimeout(i.__t);i.__t=setTimeout(()=>{if(i.isConnected)fire(i,'change')},900)});return b};
  w.append(mkb(-1,L('أقل','Less')),i,mkb(1,L('أكتر','More')));
}
/* تاريخ → النهارده / إمبارح */
function dchips(i){
  if(i.__u2||!/^(r-date|x[a-z]*-date|xf-date|fx-date)$/.test(i.id))return;i.__u2=1;const S=T().S,D=[[S.today,L('النهارده','Today')],[T().addDays(S.today,-1),L('إمبارح','Yesterday')]];
  const b=mk('<div class="u2pk" role="group">'+D.map(x=>'<button type="button" data-pv="'+x[0]+'">'+x[1]+'</button>').join('')+'</div>'),m=()=>b.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.pv===i.value));
  (i.closest('label')||i).after(b);b.addEventListener('click',e=>{const x=e.target.closest('button');if(!x)return;e.preventDefault();i.value=x.dataset.pv;fire(i,'input');fire(i,'change');m()});i.addEventListener('change',m);m();
}
function forms(root){root.querySelectorAll('select').forEach(pick);root.querySelectorAll('input[type=number]').forEach(step);root.querySelectorAll('input[type=date]').forEach(dchips)}
/* اللمس على الاختيارات ما يسحبش التركيز من الخانة (الكيبورد كان بيقفل والزرار يتحرك من تحت الصباع) */
document.addEventListener('mousedown',e=>{if(e.target.closest&&e.target.closest('.u2pk button,.u2st button'))e.preventDefault()});
const resync=()=>setTimeout(()=>document.querySelectorAll('select.u2hs').forEach(s=>s.__sync&&s.__sync()),0);
['click','change','input'].forEach(k=>document.addEventListener(k,resync));

/* النوافذ: عنوان كبير بلون القسم + X، وزرار الحفظ ثابت تحت */
function sheet(sh){
  if(sh.querySelector('.u2top'))return;
  if(!sh.__u2){
    sh.__u2=1;const h=sh.querySelector('h2');
    if(h&&!h.querySelector('.u2x')){const hd=h.closest('.pdh')||h;hd.classList.add('u2mt');if(!h.children.length||h.textContent.trim())hd.append(mk('<button type="button" class="u2x" data-act="close" aria-label="'+L('قفل','Close')+'">'+XI+'</button>'));sh.classList.add('u2sh')}
    if(!h)return;
    const F=[...sh.querySelectorAll('.actions')].filter(a=>a.querySelector('[data-act=close],.pri')&&!a.closest('.pds,.list,.item,.sec,.best')),f=F.filter(a=>a.querySelector('[data-act=close]')).pop()||F.pop();
    if(f){const c=f.querySelector('[data-act=close]:not([id]):not(.pri)');if(c)c.classList.add('u2gone');
      const v=[...f.children].filter(x=>!x.classList.contains('u2gone')&&!x.hidden);if(v.length){f.classList.add('u2ft');if(v.length===1)f.classList.add('one')}else f.classList.add('u2gone')}
    slip(sh);
  }
  forms(sh);
}
/* تفاصيل المرتب: الشهر كله تقويم، وتدوس على اليوم اللي محتاج قرار */
function slip(sh){
  const pd=sh.querySelector('.pd');if(!pd)return;const P=window.ThrillsPay,id=P.openId&&P.openId(),t=T(),s=t.S.staff.find(x=>x.id===id),h=pd.querySelector('.pdh');
  if(s&&h&&!h.querySelector('.av'))h.prepend(mk('<span class="u2pav">'+av(s)+'</span>'));
  const dl=pd.querySelector('.dlist'),H1=P.hero&&P.hero(),r=H1&&H1.rows.find(x=>x.id===id);if(!dl||!r||!r.days)return;
  const m={};dl.querySelectorAll('.dday').forEach(d=>{const k=d.querySelector('.dh b').textContent.trim().split('/');m[H1.month.slice(0,4)+'-'+k[1]+'-'+k[0]]=d});
  const D=r.days.filter(d=>d.k<=t.S.today),todo=Object.keys(m).filter(k=>m[k].querySelector('.dact .btn')).sort();if(U.pdw!==id+H1.month){U.pdw=id+H1.month;U.pdk=''}
  const sel=m[U.pdk]?U.pdk:todo[0]||'',lead=(t.fromKey(H1.month+'-01').getDay()+1)%7,W=LTR()?['Sa','Su','Mo','Tu','We','Th','Fr']:['س','ح','ن','ث','ر','خ','ج'];
  const c=mk('<div class="u2cm">'+W.map(x=>'<span class="h">'+x+'</span>').join('')+'<span></span>'.repeat(lead)+D.map(d=>{const k=kOf(d);return '<button type="button" class="k-'+k+(todo.includes(d.k)?' td':'')+'" data-pdk="'+d.k+'" aria-pressed="'+(d.k===sel)+'" aria-label="'+(+d.k.slice(8))+(KN[k]?'، '+KN[k]:'')+'">'+(+d.k.slice(8))+'</button>'}).join('')+'</div>'),ln=mk('<p class="u2dl"></p>');
  const show=k=>{U.pdk=k;c.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pdk===k));Object.keys(m).forEach(q=>m[q].hidden=q!==k);const d=D.find(x=>x.k===k);ln.hidden=!!m[k]||!k;ln.textContent=d?t.fmtDate(k)+': '+({p:L('حضور في الميعاد','On time'),w:L('تأخير ','Late ')+t.fmtDur(d.late||0),o:L('إجازة','Day off'),b:L('غياب','Absent'),t:L('لسه ماسجّلش النهارده','Not clocked in yet')}[kOf(d)]||L('مفيش تسجيل','No record')):''};
  c.addEventListener('click',e=>{const b=e.target.closest('button');if(b)show(b.dataset.pdk)});
  const h3=dl.parentNode.querySelector('h3');if(h3)h3.textContent=todo.length?L(cnt(todo.length,'يوم واحد محتاج قرارك','يومين محتاجين قرارك','أيام محتاجة قرارك','يوم محتاج قرارك'),todo.length+' days need your decision'):L('شهره يوم بيوم','Day by day');
  dl.before(c,ln);dl.classList.add('u2dd');show(sel);
  c.after(mk('<div class="u2lg">'+['p','w','b','o'].map(k=>'<span><i class="k-'+k+'"'+(k==='p'?' style="background:var(--u-card)"':'')+'></i>'+KN[k]+'</span>').join('')+'</div>'));
}

/* الصفحات: كل حاجة ثانوية بتتلم في "المزيد" أو بتتقفل، والأساسي يفضل قدامك */
const fold=(el,k,title,open)=>{if(el.closest('details[data-uf]'))return;const d=mk('<details class="sgrp" data-uf="'+k+'"'+((U.f&&U.f[k]!=null?U.f[k]:open)?' open':'')+'><summary><span class="sg-t">'+title+'</span></summary><div class="sg-b"></div></details>');el.before(d);d.lastElementChild.append(el);{const h=el.querySelector('h3');if(h&&(el.matches('.sec')||el.id==='pushbox'))h.classList.add('u2gone')}d.addEventListener('toggle',()=>{(U.f=U.f||{})[k]=d.open});return d};
function page(b){
  const tab=T().S.tab,q=s=>b.querySelector(s);
  if(tab==='report'){
    const c=[...b.querySelectorAll('.ctrl')].find(x=>x.querySelector('#rfrom')),pr=q('.chips');
    if(c&&pr&&!pr.querySelector('.u2cp')){const x=mk('<button type="button" class="chip u2cp" aria-pressed="'+!!U.cp+'">'+L('فترة تانية','Custom')+'</button>');pr.append(x);c.hidden=!U.cp;x.addEventListener('click',()=>{U.cp=!U.cp;c.hidden=!U.cp;x.setAttribute('aria-pressed',U.cp);if(U.cp)U.ps=''});pr.querySelectorAll('[data-act=preset]').forEach(p=>p.setAttribute('aria-pressed',!U.cp&&(U.ps||'week')===p.dataset.p))}
    const em=q('.rep-emp'),tb=q('.scroll'),ch=q('.sec.chart'),is=q('.insights');
    if(is&&is.closest('.sec'))is.closest('.sec').hidden=true;
    if(tb)fold(tb,'rt',L('الجدول كامل','Full table'),false);if(ch)fold(ch,'rh',L('ساعات العمل لكل موظف','Hours per person'),false);if(em)fold(em,'re',L('تقرير موظف واحد','One employee'),T().S.rep.emp!=='all');
  }
  if(tab==='payset'){const s=q('[data-psal]');if(s&&s.closest('.sec')){const x=s.closest('.sec'),n=[...x.querySelectorAll('[data-psal]')],m=n.filter(i=>!i.value).length;fold(x,'ps',L('مرتب كل موظف','Salaries')+(m?' <span class="pill warn">'+L(m+' من غير مرتب',m+' missing')+'</span>':''),m>0)}}
  if(tab==='exps'){const f=q('.qadd');if(f){if(!q('.u2nx')){const x=mk('<button type="button" class="btn pri u2nx">'+L('+ مصروف','+ Expense')+'</button>');f.before(x);x.addEventListener('click',()=>{U.xq=1;f.hidden=false;x.hidden=true;const i=f.querySelector('input');f.querySelectorAll('select.u2hs').forEach(s=>s.__show&&s.__show());i&&i.focus()})}f.hidden=!U.xq;q('.u2nx').hidden=!!U.xq}}
  if(tab==='ledger'){b.querySelectorAll(':scope>.sec').forEach(s=>{const h=s.querySelector('h3');if(!h||s.closest('details'))return;const x=h.textContent.trim(),k=/سجل تعديلات/.test(x)?'la':/البنود المالية/.test(x)?'lf':/تبديلات/.test(x)?'lw':'';if(k){h.classList.add('u2gone');fold(s,k,E(x),false)}});const pb=b.querySelector('#pushbox');if(pb&&!pb.closest('details')){const h=pb.querySelector('h3');h&&h.classList.add('u2gone');fold(pb,'lp',L('إشعارات الموبايل','Phone notifications'),false)}}
  /* U-07: زرار أسود واحد ظاهر. المخزون: أمر الشراء، وبعده خطوة التجهيز، وبعدها الاستلام */
  if(tab==='stock'){const K=window.ThrillsStock,h=!!(K&&K.ensure()&&K.attention().low),s=q('.setup .btn[data-sk]'),r=q('[data-sk=recv]');if(s)s.classList.toggle('pri',!h);if(r)r.classList.toggle('pri',!h&&!s)}
  if(tab==='ledger'){const x=q(':scope>.actions [data-xa=fin-open]');if(x)x.classList.toggle('pri',!window.ThrillsX.pendingLeaves());const y=q('.sec .bar [data-xa=fin-open]');if(y&&!y.closest('details'))y.classList.remove('pri')}
  if(tab==='count'&&!q('[data-ct]')){[...b.querySelectorAll(':scope>.sec')].slice(1).forEach((s,i)=>{const h=s.querySelector('h3');if(h){h.classList.add('u2gone');fold(s,'c'+i,E(h.textContent.trim()),false)}})}
  forms(b);
}
document.addEventListener('click',e=>{const p=e.target.closest&&e.target.closest('[data-act=preset]');if(p){U.ps=p.dataset.p;U.cp=0}},true);
/* "المزيد": الرسم البياني وملفات Excel بقوا هنا بدل ما ياخدوا أول الصفحة */
function more(){
  const o=[],c=document.querySelectorAll('#abody [data-chart]');if(c.length===1)o.push({label:L('نزّل رسم بياني كصورة','Download a chart image'),attrs:'data-chart="'+E(c[0].dataset.chart)+'"'});
  if(document.querySelector('.databar'))o.push({label:L('ارفع ملف Excel','Upload an Excel file'),attrs:'data-ca="uimport"'},{label:L('ملفات Excel جاهزة للتعبئة','Ready-made Excel files'),attrs:'data-ca="xmodal"'});return o;
}
/* الرئيسية: تحت قايمة المستني، كارتين وكارت الهالك، وبعدهم الأرقام سطور */
function home(dr,M,D,o){
  const P=M&&M.pay,X=M&&M.exp,W=M&&M.waste,PN=M&&M.pnl,st=D&&D.state?D.state():{},c=v=>Math.round((v||0)/100),la=P?c(P.late):0,ab=P?c(P.absent):0,w=W?Math.round(W.cur.v):0;
  const ln=(k,l,v,d)=>'<button type="button" class="u2ln" data-hm="d" data-k="'+d+'"><i style="background:'+k+'"></i><span>'+l+'</span><b>'+eg(v)+'</b></button>';
  /* T-39: "ضاع منك" للهالك بس. خصم الموظف فلوس ما اتدفعتش، مش خسارة */
  const lost=(M&&M.hid?'':!o.invOk?'':W?'<div class="u2ink"><small>'+L('ضاع منك الشهر ده','Lost this month')+'</small><strong>'+eg(w)+'</strong>'+ln('#A9DFC6',L('هالك ومنتهي','Waste'),w,'waste')+'</div>':st.err?'':'<div class="u2ink"><small>'+L('ضاع منك الشهر ده','Lost this month')+'</small><strong>…</strong></div>')+
    (st.err&&!P&&!(M&&M.hid)?'<div class="fnote">'+L('مقدرتش أحمّل أرقام الشهر.','Could not load this month.')+' <button class="btn sm" data-hm="retry">'+L('جرّب تاني','Retry')+'</button></div>':'');
  const row=(l,v,d,s)=>'<button type="button" class="u2rw" data-hm="d" data-k="'+d+'"><span>'+l+(s?'<small>'+s+'</small>':'')+'</span><b>'+v+'</b></button>';
  const R=(P?row(P.locked?L('الصافي','Net'):NET(),eg(c(P.net)),'pay',P.locked?'':NETS())+row(L('خصومات الغياب والتأخير','Absence and lateness deductions'),eg(la+ab),'lateabs',la+ab?L('غياب ','Absence ')+eg(ab)+L(' · تأخير ',' · lateness ')+eg(la):'')+(P.adv?row(L('سلف','Advances'),eg(c(P.adv)),'adv'):'')+(P.add?row(L('إضافي ومكافآت','Overtime and bonuses'),eg(c(P.add)),'add'):''):'')+(X?row(L('مصروفات الشهر','Expenses this month'),eg(X.month),'exp',L('النهارده ','Today ')+eg(X.today)):'')+
    (PN&&PN.profit!=null?row(L('الفاضل بعد المصروفات','Left after expenses'),eg(PN.profit),'profit',L('المشتريات محسوبة كلها، حتى اللي لسه في المخزن','All purchases are counted, even stock still on the shelf')+(P&&!P.locked?L(' · تقديري',' · Estimate'):'')):PN&&PN.sales==null?'<button type="button" class="u2rw" data-act="tab" data-t="pnl" data-pm="'+E(M.month)+'"><span>'+L('الفاضل بعد المصروفات','Left after expenses')+'<small>'+(PN.miss?E(window.ThrillsAcct.missTxt(PN.miss)):L('اكتب مبيعات الشهر عشان يتحسب','Add this month\'s sales first'))+'</small></span><b>'+L('اكتبها','Add')+'</b></button>':'');
  return two(dr,M)+lost+(o.lock||'')+(R?'<section class="dh-s"><h3 class="dh-h">'+L('الشهر لحد دلوقتي','This month so far')+'</h3><div class="u2rs">'+R+'</div>'+(P&&P.noSalary?'<div class="dh-note">'+L(P.noSalary+' موظف من غير مرتب مسجّل، مش داخلين في الأرقام دي.',P.noSalary+' employees have no salary set and are not included.')+'</div>':'')+'</section>':'');
}
function deep(){try{const m=document.querySelector('#modal .sheet');if(m&&document.body.classList.contains('adm'))sheet(m);const b=document.getElementById('abody');if(b&&T())page(b)}catch(e){}}
new MutationObserver(deep).observe(document.getElementById('modal'),{childList:true,subtree:true});
new MutationObserver(m=>{if(m.some(r=>r.target.closest&&(r.target.id==='app'||r.target.closest('#abody'))))deep()}).observe(document.getElementById('app'),{childList:true,subtree:true});

function sync(){
  const t=T(),el=document.getElementById('u2h');if(!t||!el||U.drag)return;memo={};
  const S=t.S,sh=el.closest('.shell'),tab=S.tab;
  document.body.dataset.sec=sh.dataset.sec;
  if(U.last!==tab){U.last=tab;U.all=false;sh.classList.add('go');setTimeout(()=>sh.classList.remove('go'),700);
    const c=sh.querySelector('.subtabs [aria-pressed=true]');if(c&&c.parentNode.scrollWidth>c.parentNode.clientWidth)c.scrollIntoView({inline:'center',block:'nearest'})}
  let h='';try{const lk=window.TIDY&&window.TIDY.locked&&window.TIDY.locked(tab);h=H[tab]&&!lk?H[tab]():''}catch(e){h=''}
  if(el.__h!==h){const f=el.contains(document.activeElement)&&document.activeElement,li=f&&f.closest('li[data-key]'),fk=li&&li.dataset.key,fi=li?[...li.querySelectorAll('button,a')].indexOf(f):-1;
    el.__h=h;el.innerHTML=h;sh.classList.toggle('hh',!!h);
    if(fk){const l=el.querySelector('li[data-key="'+CSS.escape(fk)+'"]');if(l){const b=l.querySelectorAll('button,a')[fi];(b&&!b.disabled?b:l).focus({preventScroll:true})}}}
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
  if(U.pid!==id||!t.seePay()){U.pid=id;U.fp=false}
  const P=window.ThrillsProfile,c=P.calc(P.rowOf(id)),sh=t.shiftOf(s.shift),rl=window.TidyAv.roleLabel(s.role),mo=S.today.slice(0,7);
  let st='';try{const x=t.dayRows(S.today,'all').rows.find(q=>q.st.id===id);st=x?x.status:''}catch(x){}
  const inn=S.att.find(q=>q.staffId===id&&!q.outAt&&Date.now()-q.inAt<t.OPEN_MAX);
  const pl=s.active===false?['','موقوف']:({in:['ok','جوه المحل'+(inn?' من '+e(t.fmtT(inn.inAt)):'')],done:['','خلّص النهارده'],absent:['bad','غايب النهارده'],off:['','إجازة النهارده']})[st];
  const mn=e(new Date(t.fromKey(mo+'-01')).toLocaleDateString(window.TLOC,{month:'long'}));
  const sub=[rl||'حدد الوظيفة',(S.cfg.branches||[]).length>1?t.brName(s.branch):'',sh?sh.name+' '+t.fmtHM(sh.start):''].filter(Boolean).map(e).join(' · ');
  const PL=!!(window.ThrillsPay&&window.ThrillsPay.isLocked(mo)),back=!c?'<p class="muted">بيحمّل أرقام المرتب...</p>':!(c.salary>0)?'<p class="muted">المرتب لسه متحددش للموظف ده. حدده من المالية.</p>':
    money('المرتب الأساسي',c.base,'')+money(LTR()?'Deductions':'خصومات',c.ded,'−')+money('سلف',c.adv,'−')+money('إضافي ومكافآت',c.add,'+')+'<div class="u2kv t"><span>'+(PL?L('الصافي','Net'):NET())+'</span><b class="num">'+nf(Math.round(c.net/100))+' ج</b></div>'+(PL?'':'<small class="u2nt">'+NETS()+'</small>');
  let cal='';
  if(c){
    const lead=(t.fromKey(mo+'-01').getDay()+1)%7,W=[6,0,1,2,3,4,5].map(i=>LTR()?['Su','Mo','Tu','We','Th','Fr','Sa'][i]:['ح','ن','ث','ر','خ','ج','س'][i]);   // الأسبوع بيبدأ السبت
    const D=c.days.filter(x=>x.k<=S.today&&x.k.slice(0,7)===mo),sel=S.today;
    cal='<div><h2>'+(c.present+c.absent?(LTR()?'Present '+c.present+' of '+(c.present+c.absent)+' days':'حضور '+c.present+' من '+(c.present+c.absent)+' يوم'):'لسه مفيش أيام متسجّلة الشهر ده')+'</h2>'+(c.late?'<p>'+cnt(c.late,'تأخير مرة واحدة','تأخير مرتين','مرات تأخير','مرة تأخير')+(c.lateMin?' · '+e(t.fmtDur(c.lateMin)):'')+'</p>':c.present?'<p>مفيش تأخير الشهر ده.</p>':'')+'</div>'+
      '<div class="u2cm">'+W.map(x=>'<span class="h">'+x+'</span>').join('')+'<span></span>'.repeat(lead)+D.map(x=>{const k=kOf(x);return '<button type="button" class="k-'+k+'" data-u2="day" data-id="'+e(id)+'" data-k="'+x.k+'" aria-pressed="'+(x.k===sel)+'" aria-label="'+(+x.k.slice(8))+(KN[k]?'، '+KN[k]:'')+'">'+(+x.k.slice(8))+'</button>'}).join('')+'</div>'+
      '<div class="u2dl" id="u2dl" aria-live="polite">'+dayLine(id,sel)+'</div>'+LG().replace('k-p"','" style="background:var(--u-card)"');
  }else cal='<p>بيحمّل…</p>';
  t.openModal('<div class="u2" style="--rc:'+rc(s)+'"><div class="u2top"><div class="u2bar"><button type="button" data-act="close">قفل</button><button type="button" data-act="staff-edit" data-id="'+e(id)+'">تعديل</button></div>'+
    '<div class="u2bw"><div class="u2bd'+(U.fp?' on':'')+'" id="u2bd"><div class="u2fc a"'+(U.fp?' inert':'')+'><div class="u2ph">'+av(s)+'</div><div class="tx"><h2>'+e(s.name)+'</h2><p>'+sub+'</p>'+(pl?'<span class="pill '+pl[0]+'">'+pl[1]+'</span>':'')+'</div>'+(t.seePay()?'<button type="button" class="u2fl" data-u2="flip">اقلب الكارت وشوف المرتب</button>':'')+'</div>'+
    (t.seePay()?'<div class="u2fc b"'+(U.fp?'':' inert')+'><h2>مرتب '+mn+'</h2>'+back+'<button type="button" class="u2fl" data-u2="flip">رجّع الكارت</button></div>':'')+'</div></div>'+
    '<div class="u2act">'+(t.seePay()?'<button class="btn pri" data-xa="fin-open" data-id="'+e(id)+'">سلفة أو خصم أو مكافأة</button>':'')+'<button class="btn" data-pfa="rec" data-id="'+e(id)+'">سجل الحضور</button><button class="btn" data-xa="fin-open" data-id="'+e(id)+'" data-type="leave">تسجيل إجازة</button></div></div>'+
    '<div class="u2dn">'+cal+'</div></div>','u2p');
}

document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-u2]');if(!b)return;
  if(b.dataset.u2==='inc'){const q=document.getElementById('u2r');const v=clamp(Number(q.value)+b.dataset.d*q.step,+q.min,+q.max);q.value=v;V[q.dataset.k]=v;redo()}
  else if(b.dataset.u2==='pick'){V[b.dataset.k]=b.dataset.v;const l=b.parentNode.scrollLeft;sync();const n=document.querySelector('#u2h [data-u2=pick][data-v="'+CSS.escape(b.dataset.v)+'"]');if(n){n.parentNode.scrollLeft=l;n.focus({preventScroll:true})}}
  else if(b.dataset.u2==='more'){U.all=true;sync();const n=document.querySelectorAll('#u2h li')[5];if(n)n.focus({preventScroll:true})}
  else if(b.dataset.u2==='flip'){U.fp=!U.fp;const d=document.getElementById('u2bd');d.classList.toggle('on',U.fp);d.querySelector('.a').inert=U.fp;d.querySelector('.b').inert=!U.fp;d.querySelector(U.fp?'.b .u2fl':'.a .u2fl').focus({preventScroll:true})}
  else if(b.dataset.u2==='day'){document.querySelectorAll('.u2cm button').forEach(x=>x.setAttribute('aria-pressed',x===b));document.getElementById('u2dl').innerHTML=dayLine(b.dataset.id,b.dataset.k)}
});
/* حفظ من سطر: الزراير تتقفل، والسطر يختفي بعد نجاح الحفظ بس. لو فشل يفضل مكانه */
async function hold(key,f){
  if(U.bz.has(key))return;const i=U.rows.findIndex(x=>x.key===key),home=T().S.tab==='home'&&i>=0,row=U.rows[i];
  const h=document.getElementById('u2h'),foc=home&&h&&h.contains(document.activeElement);
  U.bz.set(key,home?{i,x:row}:{i:1e9,x:null});
  if(!home)U.bz.get(key).x={k:2,key,ic:'cal',title:'',note:'',acts:''};
  try{const p=f();sync();await p}
  finally{
    const b=U.bz.get(key),still=()=>window.ThrillsHome.todo().rows.some(x=>x.key===key);
    if(home&&T().S.tab==='home'&&!still()){
      if(!matchMedia('(prefers-reduced-motion:reduce)').matches){b.bye=true;sync();await new Promise(r=>setTimeout(r,200))}
      U.bz.delete(key);sync();
      if(foc){const l=document.querySelectorAll('#u2h li'),n=l[Math.min(i,l.length-1)]||document.querySelector('#u2h h2');if(n)n.focus({preventScroll:true})}
    }else{U.bz.delete(key);sync()}
  }
}
window.TidyU2={L,cnt,first,lvFx,hold,sync,card,open,search,two,more,home};
})();
