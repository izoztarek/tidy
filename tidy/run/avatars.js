/* Tidy: شخصيات الموظفين (وظيفة إجبارية + شكل شخصية).
   الموظف في Firestore: role (مفتاح الوظيفة) و av (مثلاً barista-b). الصور في avatars/<role>-<look>.webp.
   لو الصورة مش موجودة أو ماتحمّلتش بيرجع الحرف الأول زي الأول. من غير أي حقول كتابة جديدة. */
(function(){
  var LOOKS=['a','b','c','d'];
  /* [الاسم، لون الخلفية]: لكل وظيفة 4 صور في avatars/<الوظيفة>-<a..d>.webp */
  var ROLES={
    barista:['باريستا','#F28C82'],chef:['شيف','#FFC93C'],cook:['طباخ','#8FD6B5'],delivery:['دليفري','#7FB8D8'],
    manager:['مدير','#B9B4F5'],cashier:['كاشير','#FFC93C'],waiter:['ويتر','#7FB8D8'],assistant:['مساعد','#8FD6B5'],
    hallmgr:['مدير صالة','#B9B4F5'],dessert:['صانع حلويات','#F28C82'],seller:['بائع','#FFC93C'],baker:['خبّاز','#F28C82'],
    storekeeper:['أمين مخزن','#8FD6B5'],employee:['موظف','#B9B4F5'],
    headbarista:['هيد باريستا','#F28C82'],baristaassist:['مساعد باريستا','#FFC93C'],bartender:['بارتندر','#B9B4F5'],
    steward:['ستيوارد','#8FD6B5'],cleaner:['عامل نظافة','#7FB8D8'],runner:['رانر','#8FD6B5'],
    host:['مضيف استقبال','#F28C82'],captain:['كابتن صالة','#FFC93C'],supervisor:['مشرف شيفت','#B9B4F5'],
    execchef:['شيف تنفيذي','#B9B4F5'],souschef:['سو شيف','#F28C82'],partiechef:['شيف قسم','#7FB8D8'],pizzaiolo:['بيتزا ميكر','#F28C82'],
    commis:['مساعد شيف','#FFC93C'],grill:['شوّاي','#F28C82'],fry:['مسؤول القلاية','#FFC93C'],prep:['تحضير وتقطيع','#8FD6B5'],
    pastrychef:['شيف حلويات','#FFC93C'],icecream:['صانع آيس كريم','#7FB8D8'],scooper:['بائع آيس كريم','#F28C82'],
    headbaker:['رئيس خبّازين','#B9B4F5'],dough:['عجّان','#FFC93C'],bakeassist:['مساعد خبّاز','#8FD6B5'],
    callorders:['موظف طلبات','#7FB8D8'],accountant:['محاسب','#B9B4F5'],admin:['إداري','#FFC93C'],
    security:['أمن','#7FB8D8'],driver:['سواق','#8FD6B5'],maintenance:['صيانة','#FFC93C'],
    merch:['مسؤول عرض بضاعة','#F28C82'],inventory:['مسؤول مخزون','#B9B4F5'],packer:['تغليف وتجهيز','#8FD6B5']
  };
  var LISTS={
    'كافيه':['headbarista','barista','baristaassist','bartender','cashier','waiter','runner','host','steward','cleaner','supervisor'],
    'مطعم':['execchef','souschef','partiechef','chef','pizzaiolo','grill','fry','cook','commis','prep','steward','waiter','captain','runner','host','cashier','callorders','delivery','hallmgr','supervisor'],
    'آيس كريم / حلويات':['pastrychef','icecream','dessert','scooper','seller','cashier','packer','steward','delivery','supervisor'],
    'مخبز':['headbaker','baker','dough','bakeassist','seller','cashier','packer','delivery','supervisor'],
    'محل تجزئة':['seller','cashier','merch','storekeeper','inventory','packer','delivery','supervisor'],
    'أخرى':['employee','cashier','accountant','admin','security','cleaner','driver','maintenance','delivery','supervisor']
  };
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function first(n){return Array.from(String(n||''))[0]||'؟'}
  function parse(av){var m=/^([a-z]+)-([a-d])$/.exec(av||'');return m&&ROLES[m[1]]?{role:m[1],look:m[2]}:null}
  function bizList(){
    var t=(window.TIDY&&window.TIDY.tenant)||{};
    return LISTS[t.bizType]||LISTS['أخرى'];
  }
  function roleLabel(r){return ROLES[r]?ROLES[r][0]:''}
  /* دايرة الشخصية: لو الموظف عنده av بتبقى صورة، غير كده الحرف الأول */
  function h(s,extra){
    var n=s&&s.name,p=s&&parse(s.av),cls='av'+(extra?' '+extra:'');
    if(!p)return '<span class="'+cls+'">'+esc(first(n))+'</span>';
    return '<span class="'+cls+' av3d" style="--avbg:'+ROLES[p.role][1]+'" data-ini="'+esc(first(n))+'"><img src="avatars/'+(ROLES[p.role][2]||p.role)+'-'+p.look+'.webp?v=155" alt="" width="256" height="256" decoding="async"></span>';
  }
  /* لو الصورة ماتحمّلتش نرجع للحرف */
  document.addEventListener('error',function(e){
    var im=e.target;if(!im||im.tagName!=='IMG')return;
    var sp=im.parentNode;if(!sp||!sp.classList||!sp.classList.contains('av3d'))return;
    sp.classList.remove('av3d');sp.removeAttribute('style');sp.textContent=sp.getAttribute('data-ini')||'؟';
  },true);
  /* منتقي الوظيفة والشكل جوه شاشة الموظف: ضغط بس، من غير كتابة */
  function picker(s){
    var st={role:s&&ROLES[s.role]?s.role:'',look:(parse(s&&s.av)||{}).look||'a'};
    var mine=bizList().slice();
    function opt(r){return '<option value="'+r+'"'+(st.role===r?' selected':'')+'>'+esc(ROLES[r][0])+'</option>'}
    var rest=Object.keys(ROLES).filter(function(r){return mine.indexOf(r)<0});
    function drawLooks(box){
      box.innerHTML=st.role?LOOKS.map(function(l){
        return '<button type="button" class="avpick" data-av-look="'+l+'" aria-pressed="'+(st.look===l)+'" aria-label="شكل '+l+'">'+h({name:(s&&s.name)||'',av:st.role+'-'+l})+'</button>';
      }).join(''):'<small class="muted">اختار الوظيفة الأول وبعدين الشخصية</small>';
    }
    return {
      html:'<div id="s-avbox" class="avbox"><label class="f"><span>الوظيفة <b class="req">لازم</b></span><select id="s-role" class="inp"><option value="">اختار الوظيفة</option>'+
        '<optgroup label="وظايف نشاطك">'+mine.map(opt).join('')+'</optgroup><optgroup label="وظايف تانية">'+rest.map(opt).join('')+'</optgroup></select></label>'+
        '<div class="f-lbl">الشخصية</div><div class="avlooks" id="s-avlooks" role="group" aria-label="الشخصية"></div></div>',
      mount:function(root){
        var box=root.querySelector('#s-avbox'),lk=root.querySelector('#s-avlooks'),sel=root.querySelector('#s-role');if(!box)return;
        drawLooks(lk);
        sel.addEventListener('change',function(){
          var er=document.getElementById('s-err');if(er)er.textContent='';
          st.role=sel.value;drawLooks(lk);
        });
        lk.addEventListener('click',function(e){
          var b=e.target.closest&&e.target.closest('button');if(!b||!b.dataset.avLook)return;
          st.look=b.dataset.avLook;drawLooks(lk);
        });
      },
      value:function(){return st.role?{role:st.role,av:st.role+'-'+st.look}:null}
    };
  }
  /* صف جاي من حسابات (id واسم بس): نجيب الموظف الأصلي عشان الشخصية */
  function row(r){var T=window.__T,st=T&&T.S&&T.S.staff&&T.S.staff.find(function(x){return x.id===r.id});return h(st||r)}
  window.TidyAv={h:h,row:row,ROLES:ROLES,roleLabel:roleLabel,picker:picker,parse:parse,bizList:bizList};
})();
