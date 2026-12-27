(function(){
'use strict';
// رقم واتساب خدمة العملاء بصيغة دولية من غير +. display = الشكل المعروض.
var CONFIG={whatsapp:'201033612556',display:'01033612556'};
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function wa(msg){return 'https://wa.me/'+CONFIG.whatsapp+'?text='+encodeURIComponent(msg)}
function validPhone(v){return /^(\+?20|0)?1[0125]\d{8}$/.test(String(v||'').replace(/[\s-]/g,''))}
function normPhone(v){var d=String(v||'').replace(/\D/g,'');if(d.indexOf('20')===0)d='0'+d.slice(2);if(d.length===10&&d[0]==='1')d='0'+d;return d}
var wnum=$('#wnum');if(wnum)wnum.textContent=CONFIG.display;

/* ===== حفظ الطلب في Firestore (قواعد create بس) + تنبيه Push للمالك عن طريق الدالة notifyLead ===== */
var db=null;
function getDb(){
  if(db)return db;
  try{
    if(!window.firebase||!window.FIREBASE_CONFIG)return null;
    if(!firebase.apps.length)firebase.initializeApp(window.FIREBASE_CONFIG);
    db=firebase.firestore();return db;
  }catch(e){return null}
}
function recently(){try{var t=Number(localStorage.getItem('tidy_lead_ts')||0);return Date.now()-t<45000}catch(e){return false}}
function mark(){try{localStorage.setItem('tidy_lead_ts',String(Date.now()))}catch(e){}}
function notify(id){
  /* السيرفر بيتأكد من الطلب وبيبعت Push للمالك. أي فشل هنا ما بيوقفش حفظ الطلب */
  try{fetch('https://europe-west1-tidy-platform.cloudfunctions.net/notifyLead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:{id:id}}),keepalive:true}).catch(function(){})}catch(e){}
}
function saveLead(data){
  var d=getDb();
  if(!d)return Promise.reject(new Error('nodb'));
  if(recently())return Promise.reject(new Error('rate'));
  var doc=Object.assign({status:'new',createdAt:firebase.firestore.FieldValue.serverTimestamp()},data);
  return d.collection('leads').add(doc).then(function(ref){mark();
    notify(ref.id);
  });
}

/* ===== قايمة الانتظار (order.html): التسجيل مقفول، بنحفظ الاسم والرقم في leads ===== */
var wf=$('#wf');
if(wf){
  var sending=false;
  var werr=function(t){var e=$('#we');e.textContent=t;e.hidden=!t};
  wf.addEventListener('submit',function(e){
    e.preventDefault();if(sending||$('#whp').value)return;
    var n=$('#wn').value.trim(),p=$('#wp').value.trim(),s=$('#ws').value.trim(),b=$('#wgo'),t=b.textContent;
    if(n.length<2)return werr('اكتب اسمك.');
    if(!validPhone(p))return werr('رقم الموبايل لازم يكون مصري (01xxxxxxxxx).');
    werr('');sending=true;b.disabled=true;b.textContent='بيتبعت...';
    var d={kind:'trial',name:n.slice(0,80),phone:normPhone(p),type:$('#wt').value,message:'قايمة الانتظار'};if(s)d.shop=s.slice(0,80);
    Promise.race([saveLead(d),new Promise(function(_,r){setTimeout(function(){r(new Error('slow'))},12000)})]).then(function(){
      $('#wfa').hidden=true;$('#wfb').hidden=false;$('#wok').focus();
    }).catch(function(x){
      sending=false;b.disabled=false;b.textContent=t;
      werr(x&&x.message==='rate'?'استنى شوية قبل ما تبعت تاني.':'مقدرناش نبعت رقمك. اتأكد من النت وجرّب تاني، أو كلّمنا على واتساب '+CONFIG.display+'.');
    });
  });
}

/* ===== صفحة التواصل ===== */
var cf=$('#cf');
if(cf){
  function cmsg(){
    var n=$('#n').value.trim(),p=$('#p').value.trim(),m=$('#m').value.trim();
    return 'السلام عليكم، '+(m||'عندي سؤال عن Tidy.')+(n?'\nالاسم: '+n:'')+(p?'\nالواتساب: '+p:'');
  }
  function setWaLive(){$('#cwa').href=wa(cmsg())}
  function sync(){
    var p=$('#p').value.trim(),e=$('#ce');
    if(p&&!validPhone(p)){e.textContent='رقم الواتساب مش صح.';e.hidden=false}else{e.hidden=true}
    setWaLive();
  }
  $('#csend').addEventListener('click',function(){
    var e=$('#ce'),n=$('#n').value.trim(),p=$('#p').value.trim(),m=$('#m').value.trim();
    if($('#chp').value)return;
    if(!n||!m){e.textContent='اكتب اسمك ورسالتك.';e.hidden=false;return}
    if(!validPhone(p)){e.textContent='رقم الواتساب لازم يكون رقم موبايل مصري صحيح.';e.hidden=false;return}
    e.hidden=true;var b=$('#csend');b.disabled=true;
    saveLead({kind:'message',name:n.slice(0,80),phone:normPhone(p),message:m.slice(0,500)}).then(function(){
      $('#cok').hidden=false;b.textContent='اتبعتت';
    }).catch(function(x){
      b.disabled=false;
      e.textContent=(x&&x.message==='rate')?'استنى شوية قبل ما تبعت رسالة تانية.':'تعذّر الإرسال من الموقع. استخدم واتساب بدل كده.';e.hidden=false;
    });
  });
  cf.addEventListener('input',sync);cf.addEventListener('submit',function(e){e.preventDefault()});
  setWaLive();
}
})();

/* v3: ظهور هادي للأقسام تحت الشاشة. بيتعطّل مع reduced-motion، وأي فشل بيسيب الصفحة ظاهرة. */
(function(){try{if(!('IntersectionObserver' in window)||(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches))return;
var vh=window.innerHeight,els=[].slice.call(document.querySelectorAll('main>section'));
var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('rv-in');io.unobserve(x.target)}})},{rootMargin:'0px 0px -6% 0px'});
els.forEach(function(e){if(e.getBoundingClientRect().top>vh*0.92){e.classList.add('rv');io.observe(e)}});
setTimeout(function(){els.forEach(function(e){e.classList.add('rv-in')})},6000)}catch(e){}})();
