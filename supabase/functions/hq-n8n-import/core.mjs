
export const OWNER='77f6201e-8836-46b8-9c7a-0c118c4db61e';
const txt=(v,n=500)=>typeof v==='string'?v.trim().slice(0,n):'';
export const norm=v=>txt(v).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export const phone=v=>txt(v).replace(/[^0-9]/g,'').replace(/^00/,'');
export function safeUrl(v){try{const u=new URL(txt(v,2000));if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.hostname.includes('.')||/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(u.hostname))return null;u.hash='';return u.href;}catch{return null;}}
export const host=v=>{try{return new URL(v).hostname.toLowerCase().replace(/^www\./,'');}catch{return '';}};
const dirs=['facebook.com','instagram.com','linkedin.com','google.com','goo.gl','g.page','gouden gids.be','goudengids.be','yelp.com','companyweb.be'];
export const official=v=>safeUrl(v)&&!dirs.some(d=>host(v)===d||host(v).endsWith('.'+d))?safeUrl(v):null;
export async function hash(v){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))].map(x=>x.toString(16).padStart(2,'0')).join('');}
export function normalize(input){
 const p=input?.hqPayload||input;if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Ongeldig bedrijfsrecord.');
 const c=p.company||p, name=txt(c.name||c.companyName,200);if(!name)throw Error('Bedrijfsnaam ontbreekt.');
 const website=official(c.website), tel=txt(c.phone,60)||null, email=txt(c.email||c.publicEmail,254)||null;
 const sourceInput=p.sourceUrls||p.sources||c.sourceUrls||[];
 const sources=[...new Set((Array.isArray(sourceInput)?sourceInput:[]).map(x=>safeUrl(typeof x==='string'?x:x?.url)).filter(Boolean))].slice(0,20);
 if(!sources.length)throw Error('Minstens één bron-URL is vereist.');
 const category=txt(c.originalCategory||c.category||p.originalCategory,200)||null;
 const mismatch=p.classification?.qualityBucket==='Niet passend bij zoekopdracht'||p.qualityBucket==='Niet passend bij zoekopdracht';
 return {company_name:name,website,phone:tel,email:email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:null,address:txt(c.address,500)||null,category,sources,
 status:mismatch?'mismatch':'review',reasons:[...new Set([mismatch?'Categorie past mogelijk niet bij de zoekopdracht.':'Bedrijfsidentiteit en dienstenmatch nog controleren.',website?'Officiële website en contacten nog controleren.':'Website niet gevonden — nog te verifiëren.','Geen bevestigde interesse of koopintentie.'])],
 payload:{source:'n8n-apify',schemaVersion:'hq-import-v1',leadApproved:false,websiteStatus:website?'found_unverified':'not_found_unverified',query:p.query||null,researchedAt:txt(p.researchedAt,50)||null,classification:{qualityBucket:mismatch?'Niet passend bij zoekopdracht':'Te controleren'}}};
}
export function existingMatch(c,collections){
 const matches=[];
 for(const col of collections||[])for(const r of Array.isArray(col.data)?col.data:[]){
 const n=norm(r.name||r.naam||r.company), web=r.website||r.web||r.dossier?.website, tel=r.phone||r.tel||r.prospect?.phone, em=r.email||r.prospect?.email;
 const sameName=n&&n===norm(c.company_name), sameDomain=host(c.website)&&host(c.website)===host(web),samePhone=phone(c.phone).length>=8&&phone(c.phone)===phone(tel),sameEmail=c.email&&String(em||'').toLowerCase()===c.email.toLowerCase();
 if(sameName||sameDomain||samePhone||sameEmail)matches.push({id:String(r.id||''),customer:['customers','clients'].includes(col.collection)||r.relationship==='client'||r.stage==='gewonnen'||!!r.customerId});
 }
 return matches.find(x=>x.customer)||matches[0]||null;
}
