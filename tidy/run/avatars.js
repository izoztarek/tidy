/* Tidy: شخصيات الموظفين (وظيفة إجبارية + شكل شخصية).
   الموظف في Firestore: role (مفتاح الوظيفة) و av (مثلاً barista-b). الصور في avatars/<role>-<look>.webp.
   لو الصورة مش موجودة أو ماتحمّلتش بيرجع الحرف الأول زي الأول. من غير أي حقول كتابة جديدة. */
(function(){
  var LOOKS=['a','b','c','d'];
  var ROLES={
    barista:['باريستا','#F28C82'],chef:['شيف','#FFC93C'],cook:['طباخ','#8FD6B5'],delivery:['دليفري','#7FB8D8'],
    manager:['مدير','#B9B4F5'],cashier:['كاشير','#FFC93C'],waiter:['ويتر','#7FB8D8'],assistant:['مساعد','#8FD6B5'],
    hallmgr:['مدير صالة','#B9B4F5'],dessert:['صانع حلويات','#F28C82'],seller:['بائع','#FFC93C'],baker:['خبّاز','#F28C82'],
    storekeeper:['أمين مخزن','#8FD6B5'],employee:['موظف','#B9B4F5']
  };
  var LISTS={
    'كافيه':['barista','cashier','waiter','manager','assistant'],
    'مطعم':['chef','cook','waiter','cashier','delivery','hallmgr','manager'],
    'آيس كريم / حلويات':['dessert','seller','cashier','delivery','manager'],
    'مخبز':['baker','assistant','seller','delivery','manager'],
    'محل تجزئة':['seller','cashier','storekeeper','delivery','manager'],
    'أخرى':['employee','cashier','delivery','manager']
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
    return '<span class="'+cls+' av3d" style="--avbg:'+ROLES[p.role][1]+'" data-ini="'+esc(first(n))+'"><img src="avatars/'+p.role+'-'+p.look+'.webp?v=152" alt="" width="256" height="256" decoding="async"></span>';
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
    var list=bizList().slice();if(st.role&&list.indexOf(st.role)<0)list.push(st.role);
    function draw(box){
      var chips=list.map(function(r){return '<button type="button" class="chip" data-av-role="'+r+'" aria-pressed="'+(st.role===r)+'">'+esc(ROLES[r][0])+'</button>'}).join('');
      var looks=st.role?LOOKS.map(function(l){
        return '<button type="button" class="avpick" data-av-look="'+l+'" aria-pressed="'+(st.look===l)+'" aria-label="شكل '+l+'">'+h({name:(s&&s.name)||'',av:st.role+'-'+l})+'</button>';
      }).join(''):'<small class="muted">اختار الوظيفة الأول وبعدين الشخصية</small>';
      box.innerHTML='<div class="f-lbl">الوظيفة <b class="req">لازم</b></div><div class="chips avroles" role="group" aria-label="الوظيفة">'+chips+'</div>'+
        '<div class="f-lbl">الشخصية</div><div class="avlooks" role="group" aria-label="الشخصية">'+looks+'</div>';
    }
    return {
      html:'<div id="s-avbox" class="avbox"></div>',
      mount:function(root){
        var box=root.querySelector('#s-avbox');if(!box)return;draw(box);
        box.addEventListener('click',function(e){
          var b=e.target.closest&&e.target.closest('button');if(!b)return;
          var er=document.getElementById('s-err');if(er)er.textContent='';
          if(b.dataset.avRole){st.role=b.dataset.avRole;draw(box)}
          else if(b.dataset.avLook){st.look=b.dataset.avLook;draw(box)}
        });
      },
      value:function(){return st.role?{role:st.role,av:st.role+'-'+st.look}:null}
    };
  }
  /* صف جاي من حسابات (id واسم بس): نجيب الموظف الأصلي عشان الشخصية */
  function row(r){var T=window.__T,st=T&&T.S&&T.S.staff&&T.S.staff.find(function(x){return x.id===r.id});return h(st||r)}
  window.TidyAv={h:h,row:row,ROLES:ROLES,roleLabel:roleLabel,picker:picker,parse:parse,bizList:bizList};
})();
