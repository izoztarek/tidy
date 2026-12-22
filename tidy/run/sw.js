/* Tidy run: تخزين مؤقت بسيط عشان الشاشة تفتح حتى لو النت قطع. الشبكة الأول، ولو فشلت بنرجع للنسخة المحفوظة. */
const C='tidy-run-v1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(!(u.origin===location.origin||['www.gstatic.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return;
  e.respondWith(fetch(r).then(res=>{
    if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp)).catch(()=>{})}
    return res;
  }).catch(()=>caches.match(r).then(m=>m||(r.mode==='navigate'?caches.match(location.pathname.replace(/sw\.js$/,'')+location.search):undefined)||Response.error())));
});

/* إشعارات Push (FCM): السيرفر بيبعت data بس، وإحنا اللي بنعرض الإشعار */
self.addEventListener('push',e=>{
  let d={};try{const j=e.data.json();d=j.data||j.notification||j}catch(x){try{d={body:e.data.text()}}catch(y){}}
  e.waitUntil(self.registration.showNotification(d.title||'Tidy',{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:d.tag||'tidy',renotify:true,dir:'rtl',lang:'ar',data:{link:d.link||''}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const link=(e.notification.data&&e.notification.data.link)||'./';
  const url=new URL(link,location.origin+location.pathname.replace(/sw\.js$/,'')).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){if(c.url.split('#')[0]===url.split('#')[0]&&'focus' in c)return c.focus()}
    return self.clients.openWindow(url);
  }));
});
