/* Marleo HQ service worker: push-meldingen + offline cache */
var CACHE='marleo-hq-workspace-v30-price15';
self.addEventListener('install',function(e){self.skipWaiting()});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(key){return key.startsWith('marleo-hq-')&&key!==CACHE}).map(function(key){return caches.delete(key)}));
  }).then(function(){return self.clients.claim()}));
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
  var urls=new Set([self.registration.scope]);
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
    return fetch(new Request(request,{cache:'no-cache'})).then(function(response){
      if(cache&&response.ok&&response.status===200&&!response.redirected){
        var copy=response.clone();
        writes.push(cache.put(navigation?self.registration.scope:request,copy).catch(function(){}));
      }
      return response;
    });
  }
  var result=caches.open(CACHE).catch(function(){return null}).then(async function(cache){
    if(!cache)return network(null);
    if(!navigation&&(immutable||versioned)&&request.cache!=='reload'&&request.cache!=='no-cache'){
      var hit=await cache.match(request).catch(function(){return null});
      if(hit){
        // Revalidate other versioned resources off the critical path.
        if(!immutable)writes.push(network(cache).catch(function(){}));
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
  e.waitUntil(self.registration.showNotification(d.title,{body:d.body,tag:d.tag,icon:'./icon-192.png',badge:'./icon-192.png',data:{url:d.url},renotify:true}));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  var url=(e.notification.data&&e.notification.data.url)||'./';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(function(cs){
    for(var i=0;i<cs.length;i++){if(cs[i].url.indexOf('/hq/')>=0&&'focus' in cs[i]){cs[i].navigate&&cs[i].navigate(url);return cs[i].focus()}}
    return clients.openWindow(url)}));
});
self.addEventListener('pushsubscriptionchange',function(e){
  e.waitUntil(self.registration.pushManager.subscribe(e.oldSubscription?e.oldSubscription.options:{userVisibleOnly:true}).then(function(sub){
    return clients.matchAll({type:'window'}).then(function(cs){cs.forEach(function(c){c.postMessage({type:'MARLEO_RESUBSCRIBE',sub:sub.toJSON()})})})}));
});
