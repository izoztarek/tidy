/* Tidy - قالب الصفحة الثابت: شريط ملخص + شريط أدوات (زرار رئيسي واحد + "المزيد"). بيتشارك بين كل الأقسام.
   "المزيد" بيفتح قايمة بنفس الأزرار القديمة (نفس الـ data-* بالظبط)، فمفيش وظيفة بتتشال. */
(function(){
'use strict';
const T=()=>window.__T,MORE={};
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* cells: [{v,l,tone:'ok|warn|bad',lf:'key:value',on:bool,attrs:'data-act=..'}] */
function sum(cells){
  const c=cells.filter(Boolean);if(!c.length)return '';
  return '<div class="lsum" style="--n:'+c.length+'">'+c.map(x=>{
    const inner='<b class="num">'+E(x.v)+'</b><small>'+E(x.l)+'</small>',cls='lc'+(x.tone?' '+x.tone:'');
    if(x.lf){const p=x.lf.split(':');return '<button type="button" class="'+cls+'" data-lf="'+E(p[1])+'" data-lk="'+E(p[0])+'" aria-pressed="'+(!!x.on)+'">'+inner+'</button>'}
    if(x.attrs)return '<button type="button" class="'+cls+'" '+x.attrs+'>'+inner+'</button>';
    return '<div class="'+cls+'">'+inner+'</div>';
  }).join('')+'</div>';
}
/* primary: HTML الزرار الرئيسي. more: [{label,attrs,href,tone,keep}] · keep = القايمة تفضل مفتوحة (تأكيد بضغطتين) */
function bar(key,primary,more,extra){
  const m=(more||[]).filter(Boolean);if(m.length)MORE[key]=m;
  return '<div class="lbar">'+primary+(extra||'')+(m.length?'<button type="button" class="btn sq lmore" data-lmore="'+E(key)+'" aria-label="المزيد">⋯</button>':'')+'</div>';
}
function openMore(key){
  const t=T(),ex=window.TidyU2&&window.TidyU2.more?window.TidyU2.more():[],m=(MORE[key]||[]).concat(ex);if(!t||!m.length)return;
  t.openModal('<div class="lmsheet"><h2>المزيد</h2><div class="list lml">'+m.map(x=>x.href?
    '<a class="btn lmi" href="'+E(x.href)+'" target="_blank" rel="noopener">'+E(x.label)+'</a>':
    '<button type="button" class="btn lmi'+(x.tone?' '+x.tone:'')+'"'+(x.keep?'':' data-lclose="1"')+' '+x.attrs+'>'+E(x.label)+'</button>').join('')+'</div>'+
    '<div class="actions"><button class="btn" data-act="close">قفل</button></div></div>');
}
document.addEventListener('click',e=>{
  const t=T();if(!t)return;
  const mb=e.target.closest('[data-lmore]');if(mb){openMore(mb.dataset.lmore);return}
  const f=e.target.closest('[data-lf]');
  if(f){const S=t.S;S.lf=S.lf||{};const k=f.dataset.lk,v=f.dataset.lf;S.lf[k]=S.lf[k]===v?'all':v;t.adminBody();return}
  if(e.target.closest('[data-lclose]'))setTimeout(()=>{if(document.querySelector('#modal .lmsheet'))t.closeModal()},0);
});
window.ThrillsLayout={sum,bar,openMore,esc:E};
})();
