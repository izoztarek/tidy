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
/* T-41: علامة لكل إشعار (النوع + الكلام)، فإشعار موظف مابيمسحش إشعار زميله. نفس الإشعار لو وصل مرتين بيفضل واحد */
const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h.toString(36)};
/* الضغط يفتح مكان الإشعار في لوحة المدير */
const GO={late:'today',early:'today',absent:'today',forgot:'today',leave:'today',perm:'home',ask:'ledger',swap:'ledger'};
self.addEventListener('push',e=>{
  let d={};try{const j=e.data.json();d=j.data||j.notification||j}catch(x){try{d={body:e.data.text()}}catch(y){}}
  e.waitUntil(self.registration.showNotification(d.title||'Tidy',{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:(d.tag||'tidy')+'-'+hash(d.body||''),renotify:true,dir:'rtl',lang:'ar',data:{link:d.link||'',go:GO[d.tag]||''}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const link=(e.notification.data&&e.notification.data.link)||'./';
  const go=(e.notification.data&&e.notification.data.go)||'',u=new URL(link,location.origin+location.pathname.replace(/sw\.js$/,''));
  if(go&&u.hash==='#manager')u.hash='manager.'+go;
  const url=u.href,key=x=>{const q=new URL(x);return q.pathname+'|'+(q.searchParams.get('t')||'')};
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    for(const c of cs){if(key(c.url)===key(url)&&'focus' in c){if(go)c.postMessage({tidyGo:go,url});return c.focus()}}
    return self.clients.openWindow(url);
  }));
});
