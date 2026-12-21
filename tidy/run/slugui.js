/* رابط المحل القصير: use-tidy.com/اسم. كارت للمالك بس. بيتحط في أي عنصر id="tidy-slug" لوحده (MutationObserver).
   الاسم بيتخزن في slugs/{اسم} = {tid}. صفحة 404.html بتقراه وتحوّل لتطبيق المحل. الروابط القديمة (?t=) فاضلة شغالة. */
(function(){
'use strict';
var RESERVED=['tidy','tablet','admin','ceo','app','run','auth','api','www','k','features','pricing','contact','order','privacy','terms','index','login','signup','support','help','demo','test','static','assets','use-tidy'];
var C=null,st={slug:null,ready:false,input:'',err:'',busy:false,edit:false,copied:false};
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function el(){return document.getElementById('tidy-slug')}
function check(v){
  if(v.length<3)return 'الاسم لازم يبقى 3 حروف على الأقل';
  if(v.length>30)return 'الاسم أطول من 30 حرف';
  if(!/^[a-z]/.test(v))return 'الاسم لازم يبدأ بحرف إنجليزي';
  if(!/^[a-z0-9-]+$/.test(v))return 'حروف إنجليزي صغيرة وأرقام وشرطة (-) بس';
  if(/-$/.test(v))return 'الاسم مينفعش ينتهي بشرطة';
  if(RESERVED.indexOf(v)>=0)return 'الاسم ده محجوز، اختار اسم تاني';
  return '';
}
function link(s){return 'use-tidy.com/'+s}
function draw(){
  var e=el();if(!e||!C)return;
  var h='<div class="tslug"><b>رابط محلك</b>';
  if(!st.ready){h+='<small class="muted" style="display:block;margin-top:6px">بيحمّل…</small>'}
  else if(st.slug&&!st.edit){
    h+='<div style="margin:8px 0;direction:ltr;text-align:left;font-weight:700;word-break:break-all">'+esc(link(st.slug))+'</div>'+
      '<div class="row2"><button class="btn s" type="button" data-ts="copy">'+(st.copied?'اتنسخ ✓':'انسخ الرابط')+'</button><button class="btn s g" type="button" data-ts="edit">غيّر الاسم</button></div>'+
      '<small class="muted" style="display:block;margin-top:8px">الرابط القديم الطويل لسه شغال. لو غيّرت الاسم الرابط القصير القديم هيقف.</small>';
  }else{
    h+='<small class="muted" style="display:block;margin:6px 0">اختار اسم قصير لمحلك (حروف إنجليزي صغيرة وأرقام وشرطة).</small>'+
      '<div style="display:flex;align-items:center;gap:6px;direction:ltr"><span class="muted" style="white-space:nowrap">use-tidy.com/</span><input class="inp" id="ts-in" maxlength="30" autocapitalize="none" autocomplete="off" spellcheck="false" dir="ltr" style="flex:1;min-width:0" placeholder="my-shop" value="'+esc(st.input)+'"></div>'+
      '<div class="err" style="color:var(--bad,#b3261e);min-height:18px;margin-top:6px" role="alert">'+esc(st.err)+'</div>'+
      '<div class="row2"><button class="btn pri s" type="button" data-ts="save"'+(st.busy?' disabled':'')+'>'+(st.busy?'بيحفظ…':'احفظ')+'</button>'+(st.slug?'<button class="btn s" type="button" data-ts="cancel">إلغاء</button>':'')+'</div>';
  }
  e.innerHTML=h+'</div>';
}
function load(){
  st.ready=false;draw();
  C.db.collection('slugs').where('tid','==',C.tid).get().then(function(q){
    st.slug=q.empty?null:q.docs[0].id;st.ready=true;st.edit=!st.slug;draw();
  }).catch(function(){st.ready=true;st.edit=false;st.err='';draw()});
}
function save(){
  var v=(st.input||'').trim().toLowerCase();st.input=v;
  var m=check(v);if(m){st.err=m;draw();return}
  if(v===st.slug){st.edit=false;st.err='';draw();return}
  st.busy=true;st.err='';draw();
  var b=C.db.batch(),old=st.slug;
  if(old)b.delete(C.db.doc('slugs/'+old));
  b.set(C.db.doc('slugs/'+v),{tid:C.tid,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
  b.commit().then(function(){st.slug=v;st.edit=false;st.busy=false;st.input='';draw()}).catch(function(e){
    st.busy=false;
    st.err=(e&&e.code==='permission-denied')?'الاسم ده مأخوذ أو مش مسموح. جرب اسم تاني.':'حصلت مشكلة في الحفظ. جرب تاني.';draw();
  });
}
document.addEventListener('click',function(ev){
  var b=ev.target.closest&&ev.target.closest('[data-ts]');if(!b||!el()||!el().contains(b)||!C)return;
  var a=b.getAttribute('data-ts');
  if(a==='save'){var i=document.getElementById('ts-in');if(i)st.input=i.value;save()}
  else if(a==='edit'){st.edit=true;st.input=st.slug||'';st.err='';draw()}
  else if(a==='cancel'){st.edit=false;st.err='';draw()}
  else if(a==='copy'){var u='https://'+link(st.slug);
    var done=function(){st.copied=true;draw();setTimeout(function(){st.copied=false;draw()},1800)};
    try{navigator.clipboard.writeText(u).then(done,function(){})}catch(e){}}
});
document.addEventListener('input',function(ev){if(ev.target&&ev.target.id==='ts-in'){st.input=ev.target.value.toLowerCase();if(ev.target.value!==st.input)ev.target.value=st.input}});
new MutationObserver(function(){var e=el();if(e&&C&&!e.dataset.tsOk){e.dataset.tsOk='1';draw()}}).observe(document.documentElement,{childList:true,subtree:true});
window.TidySlug={
  check:check,
  init:function(o){C={db:o.db,tid:o.tid};st={slug:null,ready:false,input:'',err:'',busy:false,edit:false,copied:false};load()},
  stop:function(){C=null}
};
})();
