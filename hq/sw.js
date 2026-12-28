/* Marleo HQ service worker: push-meldingen + offline cache */
var CACHE='marleo-hq-workspace-v33-scope';
self.addEventListener('install',function(e){self.skipWaiting()});
self.addEventListener('activate',function(e){
  e.waitUntil((async function(){
    // An older worker can still own the first navigation after an update.
    // Reuse static assets, but only allow a guarded entry page in this cache.
    const keys=(await caches.keys()).filter(key=>key.startsWith('marleo-hq-')&&key!==CACHE);
    const previous=keys[keys.length-1];
    if(previous){
      try{
        const old=await caches.open(previous), change=await caches.open(CACHE);
        const requests=await old.keys();
        for(const request of requests){
          const url=new URL(request.url);
          // Never migrate an older, unguarded HTML shell. Static assets remain reusable.
          if(!staticFile(url))continue;
          if(await change.match(request))continue;
          const file=await old.match(request);
          if(file?.ok)await change.put(request,file);
        }
        await Promise.all(keys.map(key=>caches.delete(key)));
      }catch(_){/* Low storage must not block worker activation. */}
    }
    try{
      const cache=await caches.open(CACHE);
      if(!await cache.match(self.registration.scope)){
        const shell=await fetch(self.registration.scope,{cache:'no-store'});
        if(shell.ok && !shell.redirected && (await shell.clone().text()).includes('name="hq-mobile-gate"')){
          await cache.put(self.registration.scope,shell);
          // A phone can go offline before the first unlock. Seed all changed
          // shell dependencies, even when the previous workspace was cached.
          await Promise.allSettled([
            'mobile-lock.js?v=20261228-pin1','hq-sdk.35855c153b12.js','hq-core.15372e217222.js',
            'website-catalog.json?v=20261123-sites',
            ...['website-monitor.js','website-monitor.css','workbench.css','leads-view.css',
                'leads-view.js','sales-view.css','enterprise.js','agent-center.js',
                'n8n-imports.js','studio.js','sales-board.mjs'].map(f=>f+'?v=20261228-scope1')
          ].map(async name=>{
            const url=new URL(name,self.registration.scope).href;
            if(!await cache.match(url))await cache.add(url);
          }));
        }
      }
    }catch(_){}
    await self.clients.claim();
  })());
});
// The initial navigation and a few assets can precede worker activation.
// Only static files are eligible. Never cache an API, CRM data or auth URLs.
function staticFile(url){
  if(url.origin!==self.location.origin||!/^(?:\?v=[\w.-]+)?$/.test(url.search))return false;
  return /^\/hq\/(?:[\w.-]+\/)*[\w.-]+\.(?:m?js|css|woff2?|svg|png|webp|ico|jpe?g)$/.test(url.pathname)
      || /^\/hq\/(?:cuts|tailoring|portraits|faceuv)\.bin$/.test(url.pathname)
      || /^\/hq\/(?:website-catalog|be-municipalities|manifest)\.json$/.test(url.pathname)
      || /^\/assets\/(?:pdf-documents\.js|seo-schema\.mjs|fonts\/inter\.woff2|marleo-email-logo-20261209\.png)$/.test(url.pathname);
}
self.addEventListener('message',function(e){
  if(e.data?.type!=='HQ_FILL_SHELL'||!Array.isArray(e.data.files)||!e.source?.url.startsWith(self.registration.scope))return;
  var urls=new Set([self.registration.scope,new URL('mark-192.png?v=20261228-live3-d186a087cb',self.registration.scope).href]);
  for(var file of e.data.files.slice(0,200)){
    if(typeof file!=='string'||!file.startsWith('/'))continue;
    var u=new URL(file,self.registration.scope);
    if(staticFile(u))urls.add(u.href);
  }
  e.waitUntil(caches.open(CACHE).then(async function(cache){
    var pending=Array.from(urls);
    async function addMissing(){
      while(pending.length){
        var url=pending.shift();
        try{
          if(await cache.match(url))continue;
          var response=await fetch(url,{cache:'force-cache'});
          if(url===self.registration.scope && !(await response.clone().text()).includes('name="hq-mobile-gate"'))continue;
          if(response.ok&&response.status===200&&!response.redirected)await cache.put(url,response);
        }catch(_){}
      }
    }
    await Promise.all(Array.from({length:6},addMissing));
  }).catch(function(){}));
});
self.addEventListener('fetch',function(e){
  var request=e.request;
  if(request.method!=='GET')return;
  var url=new URL(request.url);
  var asset=staticFile(url);
  var navigation=request.mode==='navigate'&&url.origin===self.location.origin&&/^\/hq\/(?:index\.html)?$/.test(url.pathname);
  if(!asset&&!navigation)return;
  var immutable=/\/hq-(?:core|sdk)\.[0-9a-f]{12}\.js$/.test(url.pathname);
  var versioned=asset&&url.searchParams.has('v');
  var writes=[];
  function network(cache){
    return fetch(new Request(request,{cache:'no-cache'})).then(async function(response){
      if(navigation && response.ok && !(await response.clone().text()).includes('name="hq-mobile-gate"'))return null;
      if(cache&&response.ok&&response.status===200&&!response.redirected){
        var copy=response.clone();
        writes.push(cache.put(navigation?self.registration.scope:request,copy).catch(function(){}));
      }
      return response;
    });
  }
  var result=caches.open(CACHE).catch(function(){return null}).then(async function(cache){
    if(!cache)return (await network(null))||Response.error();
    if(navigation){
      // Check the newest shell every time. Keep slow connections off the
      // critical path when a previously installed workspace is available.
      const current=network(cache).catch(()=>null);
      const old=await cache.match(self.registration.scope).catch(()=>null);
      if(!old)return (await current)||Response.error();
      writes.push(current);
      const fresh=await Promise.race([current,new Promise(done=>setTimeout(done,90))]);
      return fresh?.ok ? fresh : old;
    }
    if(request.cache!=='reload' || immutable || versioned){
      var hit=await cache.match(request).catch(function(){return null});
      if(hit){
        // A release changes the asset URL. Rechecking all 80+ versioned
        // resources each time competes with the authenticated data request.
        if(!immutable&&!versioned)writes.push(network(cache).catch(function(){}));
        return hit;
      }
    }
    try{return await network(cache)}
    catch(err){
      var cached=await cache.match(request);
      if(cached)return cached;
      if(navigation){
        var home=await cache.match(self.registration.scope);
        if(home)return home;
      }
      return Response.error();
    }
  });
  // Keep the worker alive for both the fetch and any subsequent cache.put.
  e.waitUntil(result.then(async function(){for(var i=0;i<writes.length;i++)await writes[i]}).catch(function(){}));
  e.respondWith(result);
});
self.addEventListener('push',function(e){
  var d={title:'Marleo HQ',body:'Nieuwe melding',url:'./',tag:'marleo'};
  try{if(e.data){var j=e.data.json();d.title=j.title||d.title;d.body=j.body||d.body;d.url=j.url||d.url;d.tag=j.tag||d.tag}}catch(x){try{d.body=e.data.text()}catch(y){}}
  e.waitUntil(self.registration.showNotification(d.title,{body:d.body,tag:d.tag,icon:'./mark-192.png?v=20261228-live3-d186a087cb',badge:'./mark-192.png?v=20261228-live3-d186a087cb',data:{url:d.url},renotify:true}));
});
// Reuse a ready workspace via the in-app router. Never reload an editing tab.
function routeNotification(tab,view){
  return new Promise(resolve=>{
    if(!tab?.postMessage||typeof MessageChannel==='undefined')return resolve(false);
    const channel=new MessageChannel(),port=channel.port1;
    const finish=ok=>{clearTimeout(timer);port.close();resolve(ok)};
    const timer=setTimeout(()=>finish(false),850);
    port.onmessage=e=>finish(e.data===true);
    try{tab.postMessage({type:'HQ_OPEN_NOTIFICATION',view,expires:Date.now()+750},[channel.port2])}
    catch(_){finish(false)}
  });
}
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  const target=new URL(self.registration.scope);
  target.searchParams.set('view','studio');
  try{
    const received=new URL(e.notification.data?.url||'./',target);
    const view=received.searchParams.get('view');
    if(received.origin===target.origin&&/^\/hq\/(?:index\.html)?$/.test(received.pathname)&&/^[a-z0-9_-]{1,40}$/i.test(view||''))
      target.searchParams.set('view',view);
  }catch(_){}
  e.waitUntil((async function(){
    const windows=await clients.matchAll({type:'window',includeUncontrolled:true}).catch(()=>[]);
    const tab=windows.find(c=>c.url.startsWith(self.registration.scope)&&'focus' in c);
    if(tab&&await routeNotification(tab,target.searchParams.get('view'))){
      try{return await tab.focus()}catch(_){}
    }
    try{return await clients.openWindow(target.href)}
    catch(_){if(tab)return tab.focus().catch(()=>null)}
  })());
});
self.addEventListener('pushsubscriptionchange',function(e){
  e.waitUntil(self.registration.pushManager.subscribe(e.oldSubscription?e.oldSubscription.options:{userVisibleOnly:true}).then(function(sub){
    return clients.matchAll({type:'window'}).then(function(cs){cs.forEach(function(c){c.postMessage({type:'MARLEO_RESUBSCRIBE',sub:sub.toJSON()})})})}));
});
