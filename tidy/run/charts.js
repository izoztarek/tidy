/* Tidy: رسوم بيانية قابلة للتنزيل كصورة. بدون مكتبات: بنرسم على canvas بنفس هوية Tidy (ألوان، خطوط، حدود حبر وظل صلب).
   الاستخدام: TidyChart.reg('id', ()=>spec) في كل تبويب، وTidyChart.btn('id') بيرجّع زرار الأيقونة.
   spec = {title, sub, shop, file, kinds:[{id,label,type:'hbar'|'col'|'donut',data:[{l,v,c?,t?}],fmt?(v),total?,totalLabel?,note?}]} */
(function(){
'use strict';
var B={bg:'#FBF3E4',card:'#FFFDF8',ink:'#1B1416',muted:'#5A4D51',coral:'#F28C82',yellow:'#FFC93C',mint:'#8FD6B5',lav:'#B9B4F5',sky:'#7FB8D8'};
var PAL=[B.coral,B.yellow,B.mint,B.lav,B.sky];
var HF='"Baloo Bhaijaan 2","Readex Pro",sans-serif',TF='"Readex Pro",system-ui,sans-serif';
var REG={},CUR=null,logoImg=null,logoTried=false;
function nf(v,d){v=+v||0;return v.toLocaleString('en-US',{maximumFractionDigits:d==null?0:d})}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function T(){return window.__T||{}}
var ICON='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>';
function btn(id){return '<div class="chart-row"><button type="button" class="chart-btn" data-chart="'+esc(id)+'" aria-label="رسم بياني" title="رسم بياني">'+ICON+'<span>رسم بياني</span></button></div>'}
function reg(id,fn){REG[id]=fn}

/* ---------- رسم ---------- */
function rr(c,x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.arcTo(x+w,y,x+w,y+r,r);c.lineTo(x+w,y+h-r);c.arcTo(x+w,y+h,x+w-r,y+h,r);c.lineTo(x+r,y+h);c.arcTo(x,y+h,x,y+h-r,r);c.lineTo(x,y+r);c.arcTo(x,y,x+r,y,r);c.closePath()}
function fit(c,s,maxW,font){if(font)c.font=font;s=String(s);if(c.measureText(s).width<=maxW)return s;while(s.length>1&&c.measureText(s+'…').width>maxW)s=s.slice(0,-1);return s+'…'}
function txt(c,s,x,y,font,color,align){c.font=font;c.fillStyle=color||B.ink;c.textAlign=align||'right';c.textBaseline='alphabetic';c.fillText(s,x,y)}
function loadFonts(){
  var f=['800 40px "Baloo Bhaijaan 2"','500 28px "Readex Pro"','600 28px "Readex Pro"'];
  var p=Promise.all(f.map(function(x){return document.fonts&&document.fonts.load?document.fonts.load(x,'أبجد 123'):Promise.resolve()}));
  return Promise.race([p,new Promise(function(r){setTimeout(r,1500)})]).catch(function(){});
}
function loadLogo(){
  /* بنقرا مسارات اللوجو من الملف نفسه ونرسمها بـ Path2D (من غير صورة) عشان الـ canvas ما يتلوّثش ويفضل التنزيل شغال */
  if(logoImg||logoTried)return Promise.resolve();logoTried=true;
  return fetch('logo.svg').then(function(r){return r.ok?r.text():''}).then(function(t){
    if(!t)return;var d=new DOMParser().parseFromString(t,'image/svg+xml'),svg=d.documentElement;
    var vb=(svg.getAttribute('viewBox')||'').split(/[\s,]+/).map(Number);if(vb.length!==4||vb.some(isNaN))return;
    var ps=[].slice.call(d.querySelectorAll('path')).map(function(el){
      var f=el.getAttribute('fill'),q=el.parentNode;while(!f&&q&&q.getAttribute){f=q.getAttribute('fill');q=q.parentNode}
      return {p:new Path2D(el.getAttribute('d')),f:f||B.ink}});
    if(ps.length)logoImg={vb:vb,ps:ps};
  }).catch(function(){});
}
var W=1080,PAD=100;
function layout(kind){
  var n=kind.data.length;
  if(kind.type==='hbar')return {H:300+Math.max(1,n)*76+230};
  if(kind.type==='col')return {H:1060};
  return {H:1000+Math.max(1,n)*62};
}
function draw(cv,spec,kind){
  var L=layout(kind),H=L.H,S=2;
  cv.width=W*S;cv.height=H*S;
  var c=cv.getContext('2d');c.setTransform(S,0,0,S,0,0);
  try{c.direction='rtl'}catch(e){}
  c.fillStyle=B.bg;c.fillRect(0,0,W,H);
  /* كارت بحدود حبر وظل صلب */
  var U2=!!window.TidyU2;
  if(!U2){rr(c,52,52,W-80,H-80,34);c.fillStyle=B.ink;c.fill()}
  rr(c,40,40,W-80,H-80,U2?64:34);c.fillStyle=B.card;c.fill();c.lineWidth=U2?3:5;c.strokeStyle=B.ink;c.stroke();
  var R=W-PAD,Lf=PAD;
  /* ترويسة */
  txt(c,fit(c,spec.title||'',W-2*PAD,'800 58px '+HF),R,142,'800 58px '+HF,B.ink,'right');
  if(spec.sub)txt(c,fit(c,spec.sub,W-2*PAD,'500 27px '+TF),R,196,'500 27px '+TF,B.muted,'right');
  /* شريحة اسم الرسم */
  var lab=kind.label||'';c.font='600 27px '+TF;var lw=c.measureText(lab).width+44;
  rr(c,R-lw,224,lw,52,26);c.fillStyle=B.yellow;c.fill();c.lineWidth=3.5;c.strokeStyle=B.ink;c.stroke();
  txt(c,lab,R-22,260,'600 27px '+TF,B.ink,'right');
  var top=316,fmt=kind.fmt||function(v){return nf(v)};
  var data=kind.data.filter(function(d){return d&&isFinite(d.v)});
  if(kind.type==='hbar')hbar(c,data,top,H,fmt,R,Lf);
  else if(kind.type==='col')col(c,data,top,H,fmt,R,Lf);
  else donut(c,data,top,H,fmt,R,Lf,kind);
  /* ذيل */
  var fy=H-150;c.beginPath();c.moveTo(Lf,fy);c.lineTo(R,fy);c.lineWidth=2.5;c.strokeStyle=B.ink;c.setLineDash(U2?[]:[2,8]);c.lineCap='round';c.stroke();c.setLineDash([]);
  var shop=spec.shop||'',dt=spec.stamp||'';
  txt(c,fit(c,shop,520,'700 30px '+TF),R,fy+52,'700 30px '+TF,B.ink,'right');
  if(dt)txt(c,dt,R,fy+88,'400 24px '+TF,B.muted,'right');
  if(logoImg){var lh=54,k=lh/logoImg.vb[3];c.save();c.translate(Lf,fy+22);c.scale(k,k);c.translate(-logoImg.vb[0],-logoImg.vb[1]);logoImg.ps.forEach(function(o){c.fillStyle=o.f==='none'?B.ink:o.f;c.fill(o.p)});c.restore()}
  else txt(c,'TIDY',Lf+110,fy+70,'800 46px '+HF,B.ink,'right');
}
function hbar(c,data,top,H,fmt,R,Lf){
  var rows=data.slice(0,12),mx=Math.max.apply(null,rows.map(function(d){return Math.abs(d.v)}).concat([1e-9]));
  var labW=280,x0=R-labW-20,xEnd=Lf+170,span=x0-xEnd,y=top+10;
  if(!rows.length){txt(c,'مفيش بيانات في الفترة دي',W/2,top+120,'500 32px '+TF,B.muted,'center');return}
  rows.forEach(function(d,i){
    var cy=y+i*76+38;
    txt(c,fit(c,d.l,labW,'600 30px '+TF),R,cy+11,'600 30px '+TF,B.ink,'right');
    var len=Math.max(d.v?14:0,Math.abs(d.v)/mx*span),bh=36,col=d.c||(window.TidyU2?(i?'#D8CBB4':B.ink):PAL[i%PAL.length]);
    rr(c,x0-span,cy-bh/2,span,bh,18);c.fillStyle='#F3E8D2';c.fill();c.lineWidth=3;c.strokeStyle=B.ink;c.stroke();
    if(len>0){rr(c,x0-len,cy-bh/2,len,bh,18);c.fillStyle=col;c.fill();c.lineWidth=3.5;c.strokeStyle=B.ink;c.stroke()}
    txt(c,fmt(d.v),Lf+150,cy+13,'800 36px '+HF,B.ink,'right');
  });
}
function col(c,data,top,H,fmt,R,Lf){
  var n=data.length;if(!n){txt(c,'مفيش بيانات في الفترة دي',W/2,top+120,'500 32px '+TF,B.muted,'center');return}
  var area={x:Lf+78,w:W-2*PAD-78,y:top+50,h:H-top-50-150-90};
  var mx=Math.max.apply(null,data.map(function(d){return d.v}).concat([1e-9]));
  /* خطوط شبكة */
  for(var g=0;g<=3;g++){var gy=area.y+area.h-g/3*area.h;c.beginPath();c.moveTo(area.x,gy);c.lineTo(area.x+area.w,gy);c.lineWidth=2;c.strokeStyle='rgba(27,20,22,.18)';c.setLineDash(g?[4,10]:[]);c.stroke();c.setLineDash([]);
    if(g)txt(c,fmt(mx*g/3),Lf,gy-8,'500 22px '+TF,B.muted,'left')}
  var gap=Math.min(14,area.w/n*.25),bw=(area.w-gap*(n-1))/n,showV=n<=16;
  var imax=data.reduce(function(m,d,i){return d.v>data[m].v?i:m},0);
  data.forEach(function(d,i){
    var x=area.x+area.w-(i+1)*bw-i*gap,h=Math.max(d.v>0?8:0,d.v/mx*area.h),y=area.y+area.h-h;
    if(h>0){rr(c,x,y,bw,h,Math.min(12,bw/2));c.fillStyle=window.TidyU2?(i===imax?B.ink:(d.c||'#E9DCC3')):i===imax?B.yellow:(d.c||B.mint);c.fill();c.lineWidth=3;c.strokeStyle=B.ink;c.stroke()}
    if(showV&&d.v>0)txt(c,fmt(d.v),x+bw/2,y-12,'800 '+(bw>56?30:24)+'px '+HF,B.ink,'center');
    var every=n>24?3:n>16?2:1;
    if(i%every===0)txt(c,fit(c,d.l,bw*every+gap,'500 '+(n>16?21:25)+'px '+TF),x+bw/2,area.y+area.h+40,'500 '+(n>16?21:25)+'px '+TF,B.muted,'center');
  });
  c.beginPath();c.moveTo(area.x,area.y+area.h);c.lineTo(area.x+area.w,area.y+area.h);c.lineWidth=4;c.strokeStyle=B.ink;c.stroke();
}
function donut(c,data,top,H,fmt,R,Lf,kind){
  var tot=data.reduce(function(a,d){return a+Math.max(0,d.v)},0),cx=W/2,cy=top+250,ro=230,ri=132;
  if(!(tot>0)){txt(c,'مفيش بيانات في الفترة دي',W/2,top+120,'500 32px '+TF,B.muted,'center');return}
  var a0=-Math.PI/2;
  data.forEach(function(d,i){
    if(!(d.v>0))return;var a1=a0+d.v/tot*Math.PI*2*(-1);   /* RTL: عقارب الساعة عكسيًا */
    c.beginPath();c.arc(cx,cy,ro,a0,a1,true);c.arc(cx,cy,ri,a1,a0,false);c.closePath();
    c.fillStyle=d.c||PAL[i%PAL.length];c.fill();c.lineWidth=4;c.strokeStyle=B.ink;c.lineJoin='round';c.stroke();a0=a1;
  });
  var tt=String(kind.total!=null?kind.total:fmt(tot)),fs=70;c.font='800 '+fs+'px '+HF;while(fs>28&&c.measureText(tt).width>2*ri-44){fs-=4;c.font='800 '+fs+'px '+HF}
  txt(c,tt,cx,cy+10,'800 '+fs+'px '+HF,B.ink,'center');
  /* الاسم الطويل على سطرين جوه الدايرة */
  var tl=String(kind.totalLabel||'الإجمالي'),ws=tl.split(' ');c.font='500 26px '+TF;
  if(c.measureText(tl).width>2*ri-30&&ws.length>1){var h2=Math.ceil(ws.length/2);[ws.slice(0,h2),ws.slice(h2)].forEach(function(w,i){txt(c,w.join(' '),cx,cy+48+i*32,'500 26px '+TF,B.muted,'center')})}
  else txt(c,tl,cx,cy+56,'500 26px '+TF,B.muted,'center');
  var ly=cy+ro+70;
  data.forEach(function(d,i){
    var y=ly+i*62;
    rr(c,R-34,y-26,34,34,10);c.fillStyle=d.c||PAL[i%PAL.length];c.fill();c.lineWidth=3;c.strokeStyle=B.ink;c.stroke();
    txt(c,fit(c,d.l,520,'600 30px '+TF),R-52,y+1,'600 30px '+TF,B.ink,'right');
    var pc=tot>0?Math.round(Math.max(0,d.v)/tot*100):0;
    txt(c,pc+'%',Lf,y+1,'800 32px '+HF,B.ink,'left');txt(c,fmt(d.v),Lf+130,y+1,'700 28px '+HF,B.muted,'left');
  });
}

/* ---------- نافذة العرض والتنزيل ---------- */
function canShareFiles(){try{return !!(navigator.canShare&&navigator.canShare({files:[new File([''],'a.png',{type:'image/png'})]}))}catch(e){return false}}
function chips(spec,cur){
  if(spec.kinds.length<2)return '';
  return '<div class="chips ch-k" role="group" aria-label="نوع الرسم">'+spec.kinds.map(function(k,i){return '<button type="button" class="chip" data-ch-k="'+i+'" aria-pressed="'+(i===cur)+'">'+esc(k.label)+'</button>'}).join('')+'</div>';
}
function show(spec,idx){
  var t=T();if(!t.openModal)return;
  CUR={spec:spec,idx:idx||0};
  t.openModal('<h2>'+esc(spec.title)+'</h2>'+(spec.sub?'<small class="muted">'+esc(spec.sub)+'</small>':'')+chips(spec,CUR.idx)+
    '<div class="ch-wrap"><canvas id="ch-cv" role="img" aria-label="'+esc(spec.title)+'"></canvas></div>'+
    (spec.kinds[CUR.idx].note?'<small class="muted" id="ch-note">'+esc(spec.kinds[CUR.idx].note)+'</small>':'<small class="muted" id="ch-note"></small>')+
    '<div class="actions"><button type="button" class="btn pri" data-ch-dl>تنزيل كصورة</button>'+(canShareFiles()?'<button type="button" class="btn" data-ch-share>مشاركة</button>':'')+'<button type="button" class="btn" data-act="close">إغلاق</button></div>','chart');
  paint();
}
function paint(){
  var cv=document.getElementById('ch-cv');if(!cv||!CUR)return;
  var k=CUR.spec.kinds[CUR.idx];
  Promise.all([loadFonts(),loadLogo()]).then(function(){
    var cv2=document.getElementById('ch-cv');if(!cv2||!CUR)return;draw(cv2,CUR.spec,k);
    var nt=document.getElementById('ch-note');if(nt)nt.textContent=k.note||'';
  });
}
function fname(){
  var s=CUR.spec,d=new Date(),p=function(x){return (x<10?'0':'')+x};
  return 'tidy-'+(s.file||'chart')+'-'+(CUR.spec.kinds[CUR.idx].id||CUR.idx)+'-'+d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'.png';
}
function blob(cb){var cv=document.getElementById('ch-cv');if(!cv)return;cv.toBlob(cb,'image/png')}
function download(){
  blob(function(b){if(!b){if(t().toast)t().toast('مقدرتش أجهّز الصورة');return}
    var u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=fname();a.rel='noopener';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000)});
}
function t(){return T()}
function share(){
  blob(function(b){if(!b)return;var f=new File([b],fname(),{type:'image/png'});
    navigator.share({files:[f],title:CUR.spec.title}).catch(function(){})});
}
function open(id){
  var fn=REG[id];if(!fn)return;var spec;
  try{spec=fn()}catch(e){spec=null}
  if(!spec||!spec.kinds||!spec.kinds.length){if(t().toast)t().toast('مفيش بيانات كفاية للرسم');return}
  spec.kinds=spec.kinds.filter(function(k){return k&&k.data&&k.data.some(function(d){return isFinite(d.v)&&d.v!==0})});
  if(!spec.kinds.length){if(t().toast)t().toast('مفيش بيانات كفاية للرسم');return}
  if(!spec.stamp){try{spec.stamp='اتعمل من Tidy · '+new Date().toLocaleDateString('en-GB')}catch(e){}}
  if(!spec.shop){try{spec.shop=(t().S&&t().S.cfg&&t().S.cfg.shopName)||''}catch(e){}}
  show(spec,0);
}
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('[data-chart]');
  if(b){e.preventDefault();open(b.getAttribute('data-chart'));return}
  if(!CUR)return;
  var k=e.target.closest('[data-ch-k]');
  if(k){CUR.idx=+k.getAttribute('data-ch-k');[].forEach.call(document.querySelectorAll('[data-ch-k]'),function(x){x.setAttribute('aria-pressed',x===k)});paint();return}
  if(e.target.closest('[data-ch-dl]')){download();return}
  if(e.target.closest('[data-ch-share]')){share();return}
});
window.TidyChart={reg:reg,btn:btn,open:open,PAL:PAL,B:B,nf:nf};
})();
