// the player works without internet: its own files are kept on the phone
const C='bmpv-v10', FILES=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
// a file shared to the app (Telegram → שיתוף → ויונסיה): kept for the page, which then opens and imports it
function keepShared(files){ return new Promise((res,rej)=>{ const r=indexedDB.open('bmpvshare',1); r.onupgradeneeded=()=>r.result.createObjectStore('f'); r.onsuccess=()=>{ const t=r.result.transaction('f','readwrite'); const st=t.objectStore('f'), g=st.get('files'); g.onsuccess=()=>st.put([...(g.result||[]),...files],'files'); /* added to a share the page has not read yet */ t.oncomplete=res; t.onerror=()=>rej(t.error); }; r.onerror=()=>rej(r.error); }); }
self.addEventListener('fetch',e=>{ const u=new URL(e.request.url);
  if(e.request.method==='POST'&&u.pathname.endsWith('/share')){ e.respondWith((async()=>{ try{ const fd=await e.request.formData(); const files=fd.getAll('files').filter(f=>f&&typeof f!=='string'); await keepShared(files); }catch(err){} return Response.redirect('./?share=1',303); })()); return; }
  if(e.request.method!=='GET') return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{ const cp=res.clone(); caches.open(C).then(c=>c.put(e.request,cp)); return res; }).catch(()=>caches.match('index.html')))); });
