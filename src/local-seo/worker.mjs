/* Dedicated /locations/ Worker. Never intercept HQ, forms or other site routes. */
const ORIGIN = 'https://marleo.tech';
const LANGS = ['en','nl','fr','de'];
const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text = {
 en:{directory:'Locations',choose:'Choose your location',area:'Local area',services:'Services',title:'Digital services',back:'All locations',contact:'Discuss your project',subject:'Project enquiry',brief:'Tell us your goals, current systems and preferred timing. We can work remotely or visit by appointment; we agree travel, scope and working language in advance.',source:'Location data',note:'Adapted from Eurostat. Eurostat is not responsible for this adaptation.',privacy:'Privacy (Dutch)'},
 nl:{directory:'Locaties',choose:'Kies je locatie',area:'Lokaal gebied',services:'Diensten',title:'Digitale diensten',back:'Alle locaties',contact:'Bespreek je project',subject:'Projectaanvraag',brief:'Vertel ons je doelen, huidige systemen en gewenste planning. We werken op afstand of komen op afspraak langs; verplaatsing, omvang en werktaal spreken we vooraf af.',source:'Locatiegegevens',note:'Bewerkt op basis van Eurostat. Eurostat is niet verantwoordelijk voor deze bewerking.',privacy:'Privacy'},
 fr:{directory:'Localités',choose:'Choisissez votre localité',area:'Zone locale',services:'Services',title:'Services numériques',back:'Toutes les localités',contact:'Parlons de votre projet',subject:'Demande de projet',brief:'Indiquez vos objectifs, vos systèmes actuels et vos délais. Nous travaillons à distance ou sur place sur rendez-vous ; déplacement, périmètre et langue sont convenus au préalable.',source:'Données géographiques',note:'Adaptation de données Eurostat. Eurostat ne peut être tenu responsable de cette adaptation.',privacy:'Confidentialité (néerlandais)'},
 de:{directory:'Standorte',choose:'Wählen Sie Ihren Standort',area:'Lokales Gebiet',services:'Leistungen',title:'Digitale Dienstleistungen',back:'Alle Standorte',contact:'Projekt besprechen',subject:'Projektanfrage',brief:'Beschreiben Sie Ihre Ziele, bestehenden Systeme und gewünschten Termine. Wir arbeiten aus der Ferne oder nach Vereinbarung vor Ort; Anreise, Umfang und Arbeitssprache stimmen wir vorher ab.',source:'Ortsdaten',note:'Bearbeitung von Eurostat-Daten. Eurostat ist für diese Bearbeitung nicht verantwortlich.',privacy:'Datenschutz (Niederländisch)'}
};
export function bucket(id,modulus=64){let h=2166136261;for(const b of new TextEncoder().encode(id))h=Math.imul(h^b,16777619)>>>0;return String(h%modulus);}
const regionName = (lang,country) => new Intl.DisplayNames([lang],{type:'region'}).of(country==='el'?'GR':country.toUpperCase());
const local = (lang,country='',slug='',service='') => '/locations/'+lang+'/'+[country,slug,service].filter(Boolean).join('/')+((country||slug||service)?'/':'');
const json = async (env,path) => {const r=await env.ASSETS.fetch(new Request('https://assets.internal/'+path));return r.ok?r.json():null;};
const response = (body,status=200,type='text/html; charset=utf-8',indexable=false) => new Response(body,{status,headers:{'Content-Type':type,'X-Robots-Tag':indexable?'index, follow':'noindex, follow','Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
function reviewFor(reviews,id,lang,service=''){
 const r=reviews?.[id]?.[lang]?.[service||'overview'];
 // A municipality record and a substantive, sourced local brief must be reviewed.
 return r?.municipalityVerified===true && r?.status==='approved' && r?.reviewedAt &&
  Array.isArray(r?.sections) && r.sections.length>=2 &&
  r.sections.every(s=>typeof s.heading==='string' && typeof s.body==='string') &&
  r.sections.reduce((n,s)=>n+s.body.trim().split(/\s+/).length,0)>=120 &&
  Array.isArray(r?.evidenceUrls) && r.evidenceUrls.some(u=>/^https:\/\//.test(u)) ? r:null;
}
function shell({lang,path,title,description,body,alternates,indexable=false,schema=[],theme,lead=description}){
 const t=text[lang];
 const alts=alternates?LANGS.map(l=>`<link rel="alternate" hreflang="${l}" href="${ORIGIN+alternates(l)}">`).join('')+`<link rel="alternate" hreflang="x-default" href="${ORIGIN+alternates('en')}">`:'';
 const structured=JSON.stringify({'@context':'https://schema.org','@graph':schema}).replace(/</g,'\\u003c');
 let markup=`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | Marleo</title><meta name="description" content="${esc(description)}"><meta name="robots" content="${indexable?'index, follow':'noindex, follow'}"><link rel="canonical" href="${ORIGIN+path}">${alts}<meta property="og:title" content="${esc(title)} | Marleo"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${ORIGIN+path}"><meta property="og:image" content="${ORIGIN}/assets/og.jpg"><link rel="icon" href="${ORIGIN}/favicon.svg"><link rel="stylesheet" href="${ORIGIN}/assets/site.css"><link rel="stylesheet" href="${ORIGIN}/assets/international.css"><script type="application/ld+json">${structured}</script></head><body><header class="hdr intl-nav"><div class="wrap"><a class="logo" href="${ORIGIN}"><img width="28" height="32" src="${ORIGIN}/favicon.svg" alt=""><span>marleo<span class="gt">.tech</span></span></a><nav aria-label="Language">${LANGS.map(l=>`<a lang="${l}" href="${alternates?alternates(l):local(l)}"${l===lang?' aria-current="page"':''}>${l.toUpperCase()}</a>`).join('')}</nav></div></header><main><section class="wrap intl-hero"><a href="${local(lang)}">${esc(t.back)}</a><h1>${esc(title)}</h1><p class="lead">${esc(lead)}</p></section>${body}</main><footer class="wrap intl-footer"><span>Marleo · Nevele, Belgium</span><a href="mailto:info@marleo.tech">info@marleo.tech</a><a href="${ORIGIN}/privacy/">${esc(t.privacy)}</a></footer></body></html>`;
 if(theme){
  const links=LANGS.map(l=>`<a href="${alternates?alternates(l):local(l)}" hreflang="${l}"${l===lang?' class="on" aria-current="true"':''}>${l.toUpperCase()}</a>`).join('');
  const absolute=m=>m.replace(/(href|src)="\/(?!\/|locations\/)/g,'$1="'+ORIGIN+'/');
  markup=markup.replace(/<header[\s\S]*?<\/header>/,absolute(theme.header.replaceAll('__LOCAL_LANGS__',links))).replace(/<footer[\s\S]*?<\/footer>/,absolute(theme.footer));
  markup=markup.replace('<body>','<body class="local-pages">').replace('<main>','<main id="main" class="eu-inner">');
  markup=markup.replace('<h1>','<div class="local-signature" aria-hidden="true">'+theme.mark+'<span>marleo<span class="gt">.tech</span></span></div><h1>');
  markup=markup.replace('</head>',`<link rel="preload" href="${ORIGIN}/assets/fonts/inter.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${ORIGIN}/assets/ai-positioning.css"><link rel="stylesheet" href="${ORIGIN}/assets/europe.css"><link rel="stylesheet" href="${ORIGIN}/assets/local-pages.css?v=20261206"><link rel="stylesheet" href="${ORIGIN}/assets/brand-motion.css"><script defer src="${ORIGIN}/assets/site.js"></script><script defer src="${ORIGIN}/assets/brand-header.js"></script></head>`);
 }
 return response(markup,200,'text/html; charset=utf-8',indexable);
}
export default {async fetch(request,env){
 if(request.method==='HEAD'){const result=await this.fetch(new Request(request.url,{method:'GET',headers:request.headers}),env);return new Response(null,{status:result.status,headers:result.headers});}
 const url=new URL(request.url);let parts;
 try{parts=decodeURIComponent(url.pathname).split('/').filter(Boolean);}catch{return response('Invalid URL',400);}
 if(!['GET','HEAD'].includes(request.method))return response('Method not allowed',405);
 if(parts[0]!=='locations')return response('Not found',404);
 if(parts.length===1)return Response.redirect(ORIGIN+local('en'),308);
 if(!url.pathname.endsWith('/') && !url.pathname.endsWith('.xml'))return Response.redirect(url.origin+url.pathname+'/'+url.search,308);
 const registry=await json(env,'registry.json');if(!registry)return response('Temporarily unavailable',503);
 // Prebuilt, partitioned sitemaps avoid scanning millions of records per request.
 if(parts[1]==='sitemap.xml' || /^sitemap-[a-z]{2}-[0-9]+\.xml$/.test(parts[1])){
  if(parts.length!==2)return response('Not found',404);
  if(env.INDEX_REVIEWED!=='true'||url.origin!==ORIGIN)return response('<?xml version="1.0"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>',200,'application/xml; charset=utf-8');
  const file=await env.ASSETS.fetch(new Request('https://assets.internal/sitemaps/'+parts[1]));
  if(!file.ok)return response('Not found',404);
  return response(await file.text(),200,'application/xml; charset=utf-8');
 }
 const [,lang,country,slug,service]=parts;
 if(!LANGS.includes(lang)||parts.length>5)return response('Not found',404);
 const t=text[lang];const allContent=await json(env,'content.json');const content=allContent?.[lang];const theme=(await json(env,'theme.json'))?.[lang];
 if(!content)return response('Temporarily unavailable',503);
 if(!country){
  const body='<section class="wrap intl-section intl-markets">'+Object.entries(registry.countries).filter(([,v])=>v.count).map(([c,v])=>`<a href="${local(lang,c)}">${esc(regionName(lang,c))}</a>`).join('')+'</section>';
  return shell({lang,theme,path:local(lang),title:t.directory,description:t.choose,body,alternates:l=>local(l)});
 }
 const countryData=registry.countries[country];if(!countryData?.count)return response('Not found',404);
 const countryName=regionName(lang,country);
 if(!slug){
  const n=Number(url.searchParams.get('page')||'0');if(!Number.isInteger(n)||n<0||n>=countryData.pages)return response('Not found',404);
  const list=await json(env,country+'/list-'+n+'.json');if(!list)return response('Temporarily unavailable',503);
  const listPath=local(lang,country)+(n?'?page='+n:'');
  const body='<section class="wrap intl-section intl-markets">'+list.map(r=>`<a href="${local(lang,country,r.slug)}">${esc(r.name)}</a>`).join('')+'</section><nav class="wrap intl-section" aria-label="Pagination">'+(n?`<a href="${local(lang,country)}${n>1?'?page='+(n-1):''}">← ${n}</a> `:'')+(n+1<countryData.pages?`<a href="${local(lang,country)}?page=${n+1}">${n+2} →</a>`:'')+'</nav>';
  return shell({lang,theme,path:listPath,title:t.directory+' — '+countryName,description:t.choose,body,alternates:l=>local(l,country)+(n?'?page='+n:'')});
 }
 const id=slug.split('--').at(-1).toUpperCase();if(!id.startsWith(country.toUpperCase()+'_')||!/^[A-Z]{2}_[A-Z0-9_-]+$/.test(id))return response('Not found',404);
 const record=(await json(env,country+'/'+bucket(id)+'.json'))?.[id];
 if(!record || (service&&!content.services[service]))return response('Not found',404);
 if(slug!==record.slug)return Response.redirect(ORIGIN+local(lang,country,record.slug,service),308);
 const path=local(lang,country,slug,service);const selected=service?content.services[service]:null;
 const title=(selected?.name||t.title)+' — '+record.name;
 const rawDescription=title+'. '+(selected?.lead||content.labels.about);
 const description=rawDescription.length>180?rawDescription.slice(0,177)+'…':rawDescription;
 const reviews=await json(env,'reviews/'+country+'/'+bucket(id,256)+'.json')||{};const review=reviewFor(reviews,id,lang,service);
 const live=url.origin===ORIGIN && env.INDEX_REVIEWED==='true';
 const indexable=Boolean(live&&review);
 const completeTranslations=LANGS.every(l=>reviewFor(reviews,id,l,service));
 const subject=t.subject+' — '+record.name+' — '+(selected?.name||t.title);
 let body=`<nav class="wrap intl-section" aria-label="Breadcrumb"><a href="${local(lang)}">${esc(t.directory)}</a> / <a href="${local(lang,country)}">${esc(countryName)}</a> / <a href="${local(lang,country,slug)}">${esc(record.name)}</a>${selected?' / '+esc(selected.name):''}</nav><section class="wrap intl-section"><p>${esc(record.name)} · ${esc(countryName)}</p><p>${esc(content.labels.about)}</p></section>`;
 if(review)body+='<section class="wrap intl-section">'+review.sections.map(s=>`<article><h2>${esc(s.heading)}</h2><p>${esc(s.body)}</p></article>`).join('')+'</section>';
 if(selected)body+=`<section class="wrap intl-section"><h2>${esc(selected.name)}</h2><p>${esc(selected.lead)}</p><a href="${ORIGIN+selected.url}">${esc(content.labels.detail)}</a></section>`;
 else body+='<section class="wrap intl-section"><h2>'+esc(t.services)+'</h2><div class="intl-services">'+Object.entries(content.services).map(([k,s])=>`<article><h3><a href="${local(lang,country,slug,k)}">${esc(s.name)} — ${esc(record.name)}</a></h3><p>${esc(s.lead)}</p></article>`).join('')+'</div></section>';
 body+=`<section class="wrap intl-section"><h2>${esc(t.contact)}</h2><p>${esc(t.brief)}</p><a class="btn btn-p" href="mailto:info@marleo.tech?subject=${encodeURIComponent(subject)}">${esc(t.contact)}</a></section><section class="wrap intl-section"><small>${esc(t.source)}: <a href="${registry.sourcePage}">Eurostat LAU</a> · ${esc(record.id)} · ${esc(record.period)}. ${esc(t.note)}</small></section>`;
 const schema=[{'@type':'WebPage',url:ORIGIN+path,name:title,inLanguage:lang},{'@type':'BreadcrumbList',itemListElement:[{name:t.directory,item:ORIGIN+local(lang)},{name:countryName,item:ORIGIN+local(lang,country)},{name:record.name,item:ORIGIN+local(lang,country,slug)},...(service?[{name:selected.name,item:ORIGIN+path}]:[])].map((x,i)=>({'@type':'ListItem',position:i+1,...x}))}];
 if(selected)schema.push({'@type':'Service',name:selected.name,url:ORIGIN+path,provider:{'@id':ORIGIN+'/#organization'},areaServed:{'@type':'Place',name:record.name}});
 return shell({lang,theme,path,title,description,lead:selected?.lead||content.labels.about,body,indexable,schema,alternates:(!indexable||completeTranslations)?l=>local(l,country,slug,service):null});
}};
