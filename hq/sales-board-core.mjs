
const labels={todo:'Nog contacteren',pending:'Verzending bevestigen',contacted:'Gecontacteerd',conversation:'In gesprek',won:'Klant',lost:'Afgesloten'};
export function contactState(d){
 const events=(d.contactEvents||[]).filter(e=>e&&e.id);
 const confirmed=events.filter(e=>['sent','delivered','read','received','confirmed'].includes(e.status)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const pending=events.filter(e=>e.status==='opened').sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 let key=d.stage==='gewonnen'?'won':d.stage==='verloren'?'lost':pending.length?'pending':['gesprek','demo','offerte'].includes(d.stage)||confirmed.some(e=>e.direction==='in')?'conversation':confirmed.length||d.laatstContact||d.stage==='gecontacteerd'?'contacted':'todo';
 return {key,pending,last:confirmed[0]||null,manual:!confirmed.length&&!!d.laatstContact};
}
export function dailyActivity(deals,day){return periodActivity(deals,day,day);}
export function periodActivity(deals,from='',to=''){
 const seen=new Set(),rows=[];
 for(const d of deals)for(const e of d.contactEvents||[]){
 if(!e.id||seen.has(e.id)||!e.at)continue;
 const date=new Date(e.at);if(isNaN(date))continue;
 const local=date.toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'});
 if((from&&local<from)||(to&&local>to))continue;seen.add(e.id);rows.push({...e,dealId:d.id,company:d.naam});
 }
 rows.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const sent=rows.filter(e=>['email','whatsapp'].includes(e.channel)&&e.direction!=='in'&&['sent','delivered','read','confirmed'].includes(e.status));
 return {rows,sent,companies:new Set(sent.map(e=>e.dealId)).size,replies:rows.filter(e=>e.direction==='in'&&e.status==='received').length,pending:rows.filter(e=>e.status==='opened').length};
}

export function dealAmount(d){const n=Number(d.value);return Number.isFinite(n)&&n>0?n:0;}
export function opportunityTotals(deals){
 const open=deals.filter(d=>!['gewonnen','verloren'].includes(d.stage));
 return {open:open.reduce((n,d)=>n+dealAmount(d),0),won:deals.filter(d=>d.stage==='gewonnen').reduce((n,d)=>n+dealAmount(d),0),offers:open.filter(d=>d.stage==='offerte').reduce((n,d)=>n+dealAmount(d),0),missing:open.filter(d=>!dealAmount(d)).length,count:open.length};
}
export function shiftDay(day,offset){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);}

const pipelineStages=[['nieuw','Nieuw'],['gecontacteerd','Gecontacteerd'],['gesprek','In gesprek'],['demo','Demo'],['offerte','Offerte'],['gewonnen','Gewonnen'],['verloren','Verloren']];
export function pipelineSummary(deals){
 const totals=opportunityTotals(deals);
 return {...totals,total:deals.length,allValue:deals.reduce((n,d)=>n+dealAmount(d),0),
 lost:deals.filter(d=>d.stage==='verloren').reduce((n,d)=>n+dealAmount(d),0),
 stages:pipelineStages.map(([id,label])=>{const rows=deals.filter(d=>(d.stage||'nieuw')===id);return {id,label,count:rows.length,value:rows.reduce((n,d)=>n+dealAmount(d),0)};})};
}

const money=n=>new Intl.NumberFormat('nl-BE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);

export function matchesPipeline(d,query){
 const normal=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const text=normal([d.naam,d.tel,d.email,d.plaats,d.cat,d.website,d.url,d.note,d.volgendeActie,d.service,d.segment,d.stage,d.info?.country,d.info?.address].filter(Boolean).join(' '));
 const q=normal(query).trim();if(!q)return true;
 const digits=q.replace(/\D/g,'');if(digits.length>=4&&/^[+\d\s()./-]+$/.test(q))return String(d.tel||'').replace(/\D/g,'').includes(digits.replace(/^00/,''));
 return q.split(/\s+/).every(word=>text.includes(word));
}

// Geography comes from saved locality plus the bundled Belgian municipality index.
export const normalPlace=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-_.,]/g,' ').replace(/\s+/g,' ').trim();
const provinces={'10000':'Antwerpen','20001':'Vlaams-Brabant','20002':'Waals-Brabant','30000':'West-Vlaanderen','40000':'Oost-Vlaanderen','50000':'Henegouwen','60000':'Luik','70000':'Limburg','80000':'Luxemburg','90000':'Namen'};
const placeAliases={ghent:'gent',antwerp:'antwerpen',bruges:'brugge',brussels:'brussel'};
const municipalityIndexes=new WeakMap();
function municipalityIndex(list){if(!municipalityIndexes.has(list)){const index=new Map();for(const m of list)for(const name of [m.name,m.fr,m.de])if(name)index.set(normalPlace(name),m);municipalityIndexes.set(list,index);}return municipalityIndexes.get(list);}
export function geography(d,municipalities=[]){
 const raw=String(d.plaats||d.info?.city||'').trim(),key=placeAliases[normalPlace(raw)]||normalPlace(raw);
 const country=String(d.countryCode||d.info?.countryCode||d.info?.country||'').trim();
 const belgian=!country||/^(be|belgium|belgie|belgique|belgien)$/i.test(normalPlace(country));
 const found=belgian&&key?municipalityIndex(municipalities).get(key):null;
 const city=found?.name||raw||'Gemeente onbekend';
 return {city,cityKey:normalPlace(city),region:found?(provinces[found.province]||(found.region==='04000'?'Brussels Hoofdstedelijk Gewest':'Regio onbekend')):(d.province||d.info?.province||'Regio onbekend'),country:country||(found?'België':'Land onbekend'),inferred:!!found};
}
export function dealService(d){const s=String(d.segment||d.service||'').toLowerCase();if(['web','website','websites'].includes(s)||d.webId)return 'web';if(s==='it')return 'it';if(['crm','ai'].includes(s))return s;return 'unknown';}
export function contactEvidence(d,from='',to=''){
 const events=[...new Map((Array.isArray(d.contactEvents)?d.contactEvents:[]).filter(e=>e?.id&&Number.isFinite(Date.parse(e.at))).map(e=>[e.id,e])).values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const inside=e=>{const date=new Date(e.at).toLocaleDateString('sv-SE',{timeZone:'Europe/Brussels'});return(!from||date>=from)&&(!to||date<=to);};
 const out=events.filter(e=>e.direction==='out'&&e.channel!=='calendar'&&['sent','delivered','read','confirmed'].includes(e.status));
 const sent=out.filter(inside),replies=events.filter(e=>e.direction==='in'&&e.status==='received'&&e.channel!=='calendar'&&inside(e));
 const pending=events.filter(e=>e.direction==='out'&&e.status==='opened'&&inside(e));
 return {events,out,sent,replies,pending,last:out[0]||null,contacted:sent.length>0,provider:sent.some(e=>e.status!=='confirmed'),manual:sent.some(e=>e.status==='confirmed'),legacy:!out.length&&!!(d.laatstContact||['gecontacteerd','gesprek','demo','offerte','gewonnen'].includes(d.stage))};
}
export function regionalSummary(deals,municipalities=[],from='',to=''){
 const groups=new Map();
 for(const d of deals){const g=geography(d,municipalities),key=g.region;let row=groups.get(key);if(!row){row={region:key,total:0,contacted:0,replied:0,pending:0,legacy:0,unrecorded:0,last:null};groups.set(key,row);}const c=contactEvidence(d,from,to);row.total++;row.contacted+=Number(c.contacted);row.replied+=Number(c.replies.length>0);row.pending+=Number(c.pending.length>0);row.legacy+=Number(c.legacy);row.unrecorded+=Number(!c.out.length&&!c.legacy);if(c.sent[0]&&(!row.last||Date.parse(c.sent[0].at)>Date.parse(row.last)))row.last=c.sent[0].at;}
 return [...groups.values()].sort((a,b)=>b.contacted-a.contacted||b.total-a.total||a.region.localeCompare(b.region,'nl'));
}
