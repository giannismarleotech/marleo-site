import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import worker,{bucket} from '../src/local-seo/worker.mjs';
const root=resolve('src/local-seo/data');
const env={INDEX_REVIEWED:'false',ASSETS:{async fetch(req){
 const path=resolve(root,'.'+new URL(req.url).pathname);
 if(!path.startsWith(root+'/'))return new Response('',{status:404});
 try{return new Response(await readFile(path));}catch{return new Response('',{status:404});}
}}};
const get=(path,custom=env,origin='https://marleo.tech')=>worker.fetch(new Request(origin+path),custom);
const registry=JSON.parse(await readFile(root+'/registry.json'));
assert.equal(registry.allEuropeComplete,false);
let checked=0;
for(const [country,meta] of Object.entries(registry.countries)){
 if(!meta.count)continue;
 let count=0;const ids=new Set(),slugs=new Set();
 for(let p=0;p<meta.pages;p++){
  const rows=JSON.parse(await readFile(root+'/'+country+'/list-'+p+'.json'));
  for(const r of rows){assert(!ids.has(r.id));assert(!slugs.has(r.slug));ids.add(r.id);slugs.add(r.slug);count++;
   assert.equal(r.municipalityVerified,false);
  }
 }
 assert.equal(count,meta.count);checked+=count;
 const r=JSON.parse(await readFile(root+'/'+country+'/list-0.json'))[0];
 const shard=JSON.parse(await readFile(root+'/'+country+'/'+bucket(r.id)+'.json'));
 assert.equal(shard[r.id].slug,r.slug);
 for(const lang of ['en','nl','fr','de']){
  const base='/locations/'+lang+'/'+country+'/'+r.slug+'/';
  const response=await get(base);assert.equal(response.status,200);assert.equal(response.headers.get('x-robots-tag'),'noindex, follow');
  const html=await response.text();assert(html.includes('class="local-pages"'));assert(html.includes('/assets/europe.css'));assert(html.includes('class="ftr"'));assert(html.includes('class="burger"'));assert(html.includes('class="sheet"'));assert(html.includes('<html lang="'+lang+'"'));assert(html.includes('rel="canonical" href="https://marleo.tech'+base+'"'));
  for(const service of ['websites','webshop','branding','ai-infrastructuur','development','custom-crm','managed-it','cloud','security','games']){
   const detail=await get(base+service+'/');assert.equal(detail.status,200);assert.equal(detail.headers.get('x-robots-tag'),'noindex, follow');
  }
  assert.equal((await get(base+'invented-service/')).status,404);
  assert.equal((await get('/locations/'+lang+'/'+country+'/wrong--'+r.id.toLowerCase()+'/')).status,308);
 }
}
assert.equal(checked,registry.records);
for(const path of ['/hq/','/locations/xx/','/locations/en/zz/','/locations/en/be/unknown--be_000000/','/locations/en/be/?page=-1','/locations/en/be/?page=999999'])assert.equal((await get(path)).status,404,path);
assert.equal((await get('/locations/en')).status,308);
assert.equal((await worker.fetch(new Request('https://marleo.tech/locations/en/',{method:'POST'}),env)).status,405);
assert(!(await (await get('/locations/sitemap.xml')).text()).includes('<sitemap>'));
// Approved content is indexable only on the real host, after explicit release.
const sample=JSON.parse(await readFile(root+'/be/list-0.json'))[0];
const reviews={[sample.id]:{nl:{websites:{status:'approved',municipalityVerified:true,reviewedAt:'2026-12-06',evidenceUrls:['https://example.test/evidence'],sections:[{heading:'Scope',body:'Specific '.repeat(70)},{heading:'Delivery',body:'Reviewed '.repeat(70)}]}}}};
const reviewed={INDEX_REVIEWED:'true',ASSETS:{fetch(req){return new URL(req.url).pathname.startsWith('/reviews/')?Promise.resolve(new Response(JSON.stringify(reviews))):env.ASSETS.fetch(req);}}};
const path='/locations/nl/be/'+sample.slug+'/websites/';
assert.equal((await get(path,reviewed)).headers.get('x-robots-tag'),'index, follow');
assert.equal((await get(path,reviewed,'https://preview.example')).headers.get('x-robots-tag'),'noindex, follow');
assert.equal((await get('/locations/sitemap-be-9999.xml',reviewed)).status,404);
console.log(`${checked} source records checked; four-language routes, ten services, duplicates, redirects, 404s and indexation gates passed.`);

const nlDirectory=await (await get('/locations/nl/')).text();
assert(nlDirectory.includes('België'));assert(nlDirectory.includes('Duitsland'));
const pagingRedirect=await get('/locations/nl/be?page=1');
assert.equal(pagingRedirect.headers.get('location'),'https://marleo.tech/locations/nl/be/?page=1');
const head=await worker.fetch(new Request('https://marleo.tech/locations/nl/',{method:'HEAD'}),env);
assert.equal(head.status,200);assert.equal(await head.text(),'');
assert.equal(head.headers.get('x-robots-tag'),'noindex, follow');
