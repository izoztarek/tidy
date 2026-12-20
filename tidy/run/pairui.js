/* ربط التابلت بكود: كارت للمدير (يعمل كود 8 حروف صالح 10 دقايق + قايمة الأجهزة المربوطة مع الفصل).
   بيتحط في أي عنصر id="tidy-pair" لوحده (MutationObserver) عشان الصفحات بتعيد الرسم كتير. */
(function(){
'use strict';
var AL='23456789ABCDEFGHJKLMNPQRSTUVWXYZ',LIFE=10*60000;
var C=null,pairUn=null,st={code:null,at:0,used:false,name:'',devs:[],devsReady:false,open:false,busy:false,err:'',rev:null},unsubs=[],tick=null;
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function mkCode(){var a=new Uint8Array(8),o='';(window.crypto||window.msCrypto).getRandomValues(a);for(var i=0;i<8;i++)o+=AL[a[i]%32];return o}
function fmtD(ms){try{return new Date(ms).toLocaleDateString('ar-EG',{day:'numeric',month:'short'})}catch(e){return ''}}
function sv(){try{if(st.code&&!st.used&&C)localStorage.setItem('tidypair.'+C.tid,JSON.stringify({code:st.code,at:st.at,name:st.name}));else if(C)localStorage.removeItem('tidypair.'+C.tid)}catch(e){}}
function ms(v){return v&&v.toMillis?v.toMillis():(typeof v==='number'?v:0)}
function el(){return document.getElementById('tidy-pair')}
function left(){return st.code&&!st.used?Math.max(0,st.at+LIFE-Date.now()):0}
function mmss(x){var s=Math.ceil(x/1000);return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2)}
function html(){
  var l=left(),active=st.code&&(st.used||l>0);
  if(st.devsReady&&st.devs.length&&!st.open&&!active&&!st.err&&!st.code)
    return '<div><button class="btn s" data-tp="open" aria-label="ربط تابلت">'+
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px;margin-inline-end:6px"><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M11 18h2"/></svg>'+
      'تابلت ('+st.devs.length+') · ربط جديد</button></div>';
  var h='<section class="sec"><h3>ربط تابلت المحل'+(st.devs.length?' <button class="btn s" data-tp="close" style="float:inline-end">إغلاق</button>':'')+'</h3><small class="muted">افتح <b dir="ltr">use-tidy.com/tablet</b> على تابلت المحل واكتب الكود. الكود بيشتغل مرة واحدة ولمدة 10 دقايق.</small>';
  if(st.code&&st.used)h+='<div style="margin:12px 0;padding:12px;border:2.5px solid #1B1416;border-radius:14px;background:#CFEFC8;text-align:center;font-weight:700">اتربط التابلت ✓</div>';
  else if(st.code&&l>0)h+='<div style="margin:12px 0;padding:14px;border:2.5px solid #1B1416;border-radius:14px;background:#FFE08A;text-align:center;box-shadow:3px 3px 0 #1B1416"><div dir="ltr" style="font:700 34px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.14em">'+st.code.slice(0,4)+' '+st.code.slice(4)+'</div><small id="tp-left">باقي '+mmss(l)+'</small>'+(st.pending?'<br><small class="muted">بيتأكد من النت… استنى ثواني قبل ما تكتبه في التابلت</small>':'')+'</div>';
  else if(st.code)h+='<div style="margin:12px 0;padding:10px;border:2px dashed #1B1416;border-radius:14px;text-align:center"><small>الكود خلص. اعمل كود جديد.</small></div>';
  h+='<label class="f" style="margin-top:8px"><span>اسم التابلت (اختياري)</span><input id="tp-name" class="inp" maxlength="40" placeholder="مثال: تابلت الكاشير" value="'+esc(st.name)+'"></label>'+
    '<div class="actions"><button class="btn pri" data-tp="new"'+(st.busy?' disabled':'')+'>'+(st.code&&!st.used&&l>0?'كود جديد':'اعمل كود ربط')+'</button></div>'+
    (st.err?'<div class="err" role="alert" style="margin-top:6px">'+esc(st.err)+'</div>':'');
  h+='<h4 style="margin:16px 0 6px">الأجهزة المربوطة</h4>';
  if(!st.devs.length)h+='<small class="muted">مفيش تابلت مربوط لسه.</small>';
  else h+='<ul style="list-style:none;margin:0;padding:0;display:grid;gap:8px">'+st.devs.map(function(d){
    var sure=st.rev===d.id;
    return '<li style="display:flex;align-items:center;gap:8px;justify-content:space-between;border:2px solid #1B1416;border-radius:12px;padding:8px 12px;background:#fff"><span><b>'+esc(d.name||'تابلت')+'</b><br><small class="muted">اتربط '+fmtD(d.at)+'</small></span>'+
      '<button class="btn" data-tp="rev" data-id="'+esc(d.id)+'">'+(sure?'تأكيد الفصل':'فصل')+'</button></li>'}).join('')+'</ul>';
  return h+'</section>';
}
function draw(){var e=el();if(!e)return;var a=document.activeElement;if(a&&a.id==='tp-name'&&e.contains(a)){var s=document.getElementById('tp-left');if(s){var l=left();if(l>0)s.textContent='باقي '+mmss(l)}return}
  e.innerHTML=html()}
function ensureTick(){if(tick)return;tick=setInterval(function(){if(!el())return;var l=left();if(st.code&&!st.used&&l<=0&&!st.expShown){st.expShown=true;draw()}else draw()},1000)}
function unwatchPair(){if(pairUn){try{pairUn()}catch(e){}pairUn=null}}
function newCode(){
  if(!C||st.busy)return;var nm=(document.getElementById('tp-name')||{}).value;st.name=(nm||st.name||'').trim().slice(0,40);
  try{var ae=document.activeElement;if(ae&&ae.id==='tp-name')ae.blur()}catch(e){}/* على الموبايل الزرار مش بياخد الفوكس فكان الرسم بيتجاهل ظهور الكود */
  st.busy=true;st.err='';draw();
  var code=mkCode(),ref=C.db.doc('pairs/'+code),d={tid:C.tid,by:C.uid,createdAt:firebase.firestore.FieldValue.serverTimestamp()};if(st.name)d.name=st.name;
  /* بنعرض الكود فورًا من غير ما نستنى رد السيرفر (النت البطيء كان بيخلي الكود ميظهرش). لو الحفظ فشل بنشيله ونقول السبب. */
  unwatchPair();st.code=code;st.at=Date.now();st.used=false;st.expShown=false;st.busy=false;st.pending=true;draw();
  ref.set(d).then(function(){
    if(st.code!==code)return;st.pending=false;sv();draw();
    unwatchPair();
    var first=true;pairUn=(ref.onSnapshot(function(s){if(st.code!==code)return;if(first){first=false;if(s.exists)return}if(!s.exists){st.used=true;sv();draw();setTimeout(function(){if(st.code===code&&st.used){st.open=false;st.code=null;draw()}},4000)}},function(){}));
  }).catch(function(e){if(st.code===code){st.code=null;st.pending=false}st.busy=false;st.err=(e&&e.code==='permission-denied')?'مفيش صلاحية. اتأكد إن اشتراكك شغال.':'مقدرناش نعمل الكود. اتأكد من النت وجرب تاني.';draw()});
}
function revoke(id){
  if(st.rev!==id){st.rev=id;draw();setTimeout(function(){if(st.rev===id){st.rev=null;draw()}},4000);return}
  st.rev=null;var db=C.db,b=db.batch();
  db.collection('tenants/'+C.tid+'/dauth').where('dev','==',id).get().then(function(q){
    q.forEach(function(x){b.delete(x.ref)});b.delete(db.doc('tenants/'+C.tid+'/devices/'+id));return b.commit();
  }).then(function(){draw()}).catch(function(){st.err='مقدرناش نفصل الجهاز. جرب تاني.';draw()});
}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-tp]');if(!b)return;e.preventDefault();
  if(b.dataset.tp==='open'){st.open=true;draw()}else if(b.dataset.tp==='close'){st.open=false;st.code=null;st.err='';unwatchPair();sv();draw()}else if(b.dataset.tp==='new'){st.open=true;newCode()}else if(b.dataset.tp==='rev')revoke(b.dataset.id)});
new MutationObserver(function(){var e=el();if(e&&C&&!e.dataset.tpOk){e.dataset.tpOk='1';draw()}}).observe(document.documentElement,{childList:true,subtree:true});
window.TidyPair={
  init:function(o){
    if(C&&C.tid===o.tid&&C.db===o.db){C.uid=o.uid;return}
    this.stop();C=o;ensureTick();
    try{var raw=localStorage.getItem('tidypair.'+o.tid),sd=raw&&JSON.parse(raw);
      if(sd&&sd.code&&sd.at&&Date.now()-sd.at<LIFE){var rf=o.db.doc('pairs/'+sd.code);
        rf.get().then(function(s){if(!s.exists||!C||C.tid!==o.tid||st.code)return;
          st.code=sd.code;st.at=sd.at;st.used=false;st.name=sd.name||'';st.open=true;st.expShown=false;draw();
          var first=true;pairUn=rf.onSnapshot(function(x){if(st.code!==sd.code)return;if(first){first=false;if(x.exists)return}if(!x.exists){st.used=true;sv();draw();setTimeout(function(){if(st.code===sd.code&&st.used){st.open=false;st.code=null;draw()}},4000)}},function(){})
        }).catch(function(){})}else if(sd)localStorage.removeItem('tidypair.'+o.tid)}catch(e){}
    unsubs.push(o.db.collection('tenants/'+o.tid+'/devices').onSnapshot(function(q){
      st.devsReady=true;st.devs=q.docs.map(function(d){var x=d.data();return {id:d.id,name:x.name,at:ms(x.createdAt)}}).sort(function(a,b){return b.at-a.at});draw();
    },function(){}));
  },
  stop:function(){unwatchPair();while(unsubs.length)try{unsubs.pop()()}catch(e){}C=null;st={code:null,at:0,used:false,name:'',devs:[],devsReady:false,open:false,busy:false,err:'',rev:null};if(tick){clearInterval(tick);tick=null}}
};
})();
