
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
