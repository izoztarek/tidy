/* Tidy run: إشعارات Push حقيقية (FCM) بدل ntfy. الجهاز بيسجّل توكن، والسيرفر بيبعت لما التطبيق ينادي الدالة sendPush */
(function(){
  var LK='tidyrun.push.';
  function ok(){return 'serviceWorker' in navigator&&'Notification' in window&&'PushManager' in window&&window.firebase&&firebase.messaging&&(function(){try{return firebase.messaging.isSupported()}catch(e){return false}})()}
  function key(role){var t='';try{t=new URLSearchParams(location.search).get('t')||''}catch(e){}return LK+t+'.'+role}
  function tid(tok){return tok.slice(-40).replace(/[^A-Za-z0-9_-]/g,'_')}
  var P={
    ready:function(){return !!window.TIDY_VAPID},
    supported:ok,
    /* 'unsupported' | 'blocked' | 'on' | 'off' */
    state:function(role){
      if(!ok())return 'unsupported';
      if(Notification.permission==='denied')return 'blocked';
      try{if(Notification.permission==='granted'&&localStorage.getItem(key(role)))return 'on'}catch(e){}
      return 'off';
    },
    enable:function(db,role){
      if(!ok())return Promise.reject({code:'unsupported'});
      if(!window.TIDY_VAPID)return Promise.reject({code:'novapid'});
      return Notification.requestPermission().then(function(p){
        if(p!=='granted')throw {code:'denied'};
        return navigator.serviceWorker.ready;
      }).then(function(reg){
        return firebase.messaging().getToken({vapidKey:window.TIDY_VAPID,serviceWorkerRegistration:reg});
      }).then(function(tok){
        if(!tok)throw {code:'notoken'};
        return db.doc('pushTokens/'+tid(tok)).set({token:tok,to:role,ua:String(navigator.userAgent||'').slice(0,120),ts:firebase.firestore.FieldValue.serverTimestamp()}).then(function(){
          try{localStorage.setItem(key(role),tid(tok))}catch(e){}
          return tok;
        });
      });
    },
    disable:function(db,role){
      var id='';try{id=localStorage.getItem(key(role))||''}catch(e){}
      try{localStorage.removeItem(key(role))}catch(e){}
      var p=id?db.doc('pushTokens/'+id).delete().catch(function(){}):Promise.resolve();
      return p.then(function(){try{return firebase.messaging().deleteToken()}catch(e){}}).catch(function(){});
    },
    /* بيطلب من السيرفر يبعت إشعار لكل أجهزة (manager | factory). مفيش خطأ بيوقف الشغل لو فشل */
    notify:function(db,to,title,msg,kind,hash){
      try{
        var t='';try{t=new URLSearchParams(location.search).get('t')||''}catch(e){}
        if(!t||!firebase.functions)return Promise.resolve();
        var f=firebase.app().functions('europe-west1').httpsCallable('sendPush');
        return f({tid:t,to:to,title:String(title||'Tidy').slice(0,79),msg:String(msg||'').slice(0,399),kind:kind||'tidy',hash:hash||''}).catch(function(){});
      }catch(e){return Promise.resolve()}
    },
    errText:function(e){
      var c=e&&e.code||'';
      if(c==='unsupported')return 'المتصفح ده مش بيدعم الإشعارات. على iPhone ضيف Tidy للشاشة الرئيسية الأول (مشاركة ← إضافة للشاشة الرئيسية).';
      if(c==='denied')return 'الإشعارات متقفلة للموقع ده. افتح إعدادات المتصفح واسمح بيها.';
      if(c==='novapid')return 'الإشعارات لسه مش مفعّلة من عندنا. كلمنا على واتساب.';
      return 'مقدرناش نفعّل الإشعارات. جرّب تاني.';
    }
  };
  window.TidyPush=P;
})();
