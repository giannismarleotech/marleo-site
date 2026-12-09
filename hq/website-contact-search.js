
/* Belgian location picker and source-linked contacts for the existing website finder. */
const provinces={'10000':'Antwerpen','20001':'Vlaams-Brabant','20002':'Waals-Brabant','30000':'West-Vlaanderen','40000':'Oost-Vlaanderen','50000':'Henegouwen','60000':'Luik','70000':'Limburg','80000':'Luxemburg','90000':'Namen'};
const regions={'02000':'Vlaanderen','03000':'Wallonië','04000':'Brussel'};
let towns=[],loadError='',townSearch='',province='',region='',contactFilter='all',loaded=false;
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const escape=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=s=>{try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}};
const social=s=>{try{return /(^|\.)(facebook\.com|instagram\.com|linktr\.ee|linkedin\.com)$/.test(new URL(s).hostname);}catch{return false;}};
function contacts(l){
 const all=Array.isArray(l.info?.contacts)?l.info.contacts.slice():[];
 if(l.tel&&!all.some(c=>c.kind==='phone'&&norm(c.value).replace(/\D/g,'')===norm(l.tel).replace(/\D/g,'')))all.unshift({kind:'phone',value:l.tel,source:l.maps||''});
 if(l.info?.email&&!all.some(c=>c.kind==='email'&&c.value===l.info.email))all.push({kind:'email',value:l.info.email,source:l.website||''});
 return all.filter(c=>(c.kind==='email'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value))||(c.kind==='phone'&&/^\+?[\d ()/.-]{8,25}$/.test(c.value)));
}
function contactMatch(l){const cs=contacts(l);return contactFilter==='all'||contactFilter==='email'&&cs.some(c=>c.kind==='email')||contactFilter==='phone'&&cs.some(c=>c.kind==='phone')||contactFilter==='both'&&['email','phone'].every(k=>cs.some(c=>c.kind===k));}
function choices(){
 const box=document.getElementById('ws-town-options');if(!box)return;
 const list=towns.filter(t=>(!region||t.region===region)&&(!province||t.province===province)&&norm([t.name,t.fr,t.de,t.id].join(' ')).includes(norm(townSearch)));
 box.replaceChildren();
 const count=document.getElementById('ws-town-count');if(count)count.textContent=loadError||(!loaded?'Gemeenten laden…':list.length+' gemeenten — klik om te kiezen');
 for(const t of list){
  const button=document.createElement('button');button.type='button';button.className='btn subtle';button.style.cssText='text-align:left;justify-content:flex-start;white-space:normal';
  button.textContent=t.name+(t.fr&&t.fr!==t.name?' / '+t.fr:'');
  button.title=(provinces[t.province]||regions[t.region]||'België')+' · NIS '+t.id;
  button.onclick=()=>{const loc=document.getElementById('lf_loc');loc.value=t.name+', België';const status=document.getElementById('ws-chosen');status.textContent='Gekozen: '+t.name;document.getElementById('ws-towns').open=false;loc.focus();};
  box.append(button);
 }
}
function decorate(){
 if(window.VIEW!=='websiteleads')return;
 const root=main(),loc=document.getElementById('lf_loc');
 if(!loc)return;
 loc.placeholder='Kies een gemeente hieronder of typ een plaats';loc.autocomplete='off';
 const picker=document.createElement('details');picker.id='ws-towns';picker.className='panelbox';
 picker.innerHTML='<summary style="cursor:pointer;font-weight:700">Kies een Belgische gemeente</summary><p id="ws-chosen" role="status">565 gemeenten beschikbaar, zoeken in Nederlands, Frans of Duits.</p><div style="display:flex;flex-wrap:wrap;gap:12px"><label style="flex:1 1 200px">Gemeente zoeken<input id="ws-town-search" type="search" placeholder="Bijvoorbeeld Gent, Liège, Eupen…" value="'+escape(townSearch)+'"></label><label style="flex:1 1 150px">Gewest<select id="ws-region"><option value="">Alle gewesten</option>'+Object.entries(regions).map(([v,n])=>'<option value="'+v+'"'+(region===v?' selected':'')+'>'+n+'</option>').join('')+'</select></label><label style="flex:1 1 150px">Provincie<select id="ws-province"><option value="">Alle provincies</option>'+Object.entries(provinces).map(([v,n])=>'<option value="'+v+'"'+(province===v?' selected':'')+'>'+n+'</option>').join('')+'</select></label></div><p id="ws-town-count" role="status"></p><div id="ws-town-options" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;max-height:300px;overflow:auto;padding:6px"></div><p class="hint">Gemeentegrenzen: REFNIS 2025. <a href="https://belgium-in-maps.be/en/data/municipality-profile-data/" target="_blank" rel="noopener noreferrer">Bron gemeentelijst</a>. Google kan ook bedrijven uit de omgeving tonen: controleer het adres.</p>';
 root.querySelector('.panelbox')?.after(picker);
 document.getElementById('ws-town-search').oninput=e=>{townSearch=e.target.value;choices();};
 document.getElementById('ws-region').onchange=e=>{region=e.target.value;province='';document.getElementById('ws-province').value='';choices();};
 document.getElementById('ws-province').onchange=e=>{province=e.target.value;choices();};
 picker.open=!loc.value.trim();choices();
 const filter=document.createElement('label');filter.style.cssText='display:block;margin:16px 0;max-width:320px';filter.innerHTML='Contactgegevens<select id="ws-contact-filter">'+[['all','Alle bedrijven'],['phone','Met telefoonnummer'],['email','Met e-mailadres'],['both','Met telefoon én e-mail']].map(([v,n])=>'<option value="'+v+'"'+(contactFilter===v?' selected':'')+'>'+n+'</option>').join('')+'</select>';picker.after(filter);
 document.getElementById('ws-contact-filter').onchange=e=>{contactFilter=e.target.value;window.rLeads();};
 root.querySelectorAll('.leadcard').forEach((card,i)=>{
  const l=LEADS[i];if(!l)return;l.email=contacts(l).find(c=>c.kind==='email')?.value||'';
  if(!contactMatch(l)){card.hidden=true;card.style.display='none';}
  const section=document.createElement('section');section.style.cssText='margin:12px 0;padding:14px;border:1px solid var(--line);border-radius:12px';
  const cs=contacts(l),web=safeUrl(l.website);
  let state=!web?'Website nog niet bevestigd':social(web)?'Alleen een sociaal profiel gevonden':'Website gevonden op bedrijfsprofiel';
  if(web&&!social(web)&&(l.flags||[]).some(f=>/laadt niet|timeout|onbereikbaar/i.test(f)))state='Website gevonden · bereikbaarheid niet bevestigd';
  if(l.info?.websiteReview?.status==='identity_match')state='Website gevonden · naam en contact of locatie komen overeen';
  if(l.info?.websiteReview?.status==='protected')state='Website gevonden · automatische controle geblokkeerd';
  section.innerHTML='<b>'+escape(state)+'</b><p class="hint">'+(!web?'Geen eigen website in de gevonden bronnen. Controleer het Google-profiel vóór je dit als bedrijf zonder website benadert.':social(web)?'Een sociaal profiel is geen eigen website.':'Controleer of naam en vestiging overeenkomen; een gevonden site is geen bevestiging van een vernieuwingsbehoefte.')+'</p><h4>Contactgegevens</h4>';
  for(const c of cs){
   const row=document.createElement('p');row.style.cssText='display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:8px 0';
   const a=document.createElement('a');a.textContent=c.value;a.href=c.kind==='email'?'mailto:'+encodeURIComponent(c.value):'tel:'+c.value.replace(/[^\d+]/g,'');a.style.cssText='font-weight:600;overflow-wrap:anywhere;color:var(--text)';row.append(a);
   const source=safeUrl(c.source);if(source){const link=document.createElement('a');link.textContent='Bron ↗';link.href=source;link.target='_blank';link.rel='noopener noreferrer';row.append(link);}
   const copy=document.createElement('button');copy.className='btn sm subtle';copy.textContent='Kopieer';copy.onclick=async()=>{try{await navigator.clipboard.writeText(c.value);copy.textContent='Gekopieerd';}catch{toast('Kopiëren niet beschikbaar; selecteer de contactgegevens.',true);}};row.append(copy);section.append(row);
  }
  for(const [kind,label] of [['phone','Telefoonnummer'],['email','E-mailadres']])if(!cs.some(c=>c.kind===kind)){const p=document.createElement('p');p.className='hint';p.textContent=label+': niet gevonden in de gecontroleerde bronnen';section.append(p);}
  if(l.info?.checkedAt){const p=document.createElement('p');p.className='hint';p.textContent='Gecontroleerd: '+new Date(l.info.checkedAt).toLocaleString('nl-BE');section.append(p);}
  card.querySelector('.lc-acts')?.before(section);
 });
 const title=root.querySelector('.leadgrid')?.closest('.panelbox')?.querySelector('h3');
 if(title)title.textContent=[...root.querySelectorAll('.leadcard')].filter(c=>!c.hidden).length+' bedrijven in deze selectie';
}
const previousRender=window.rLeads;window.rLeads=function(){const r=previousRender.apply(this,arguments);decorate();return r;};
const previousAdd=window.lfAdd;window.lfAdd=async function(i,silent){
 const lead=LEADS[i];if(!lead)return;
 const before=new Set(DATA.deals.map(d=>d.id));const result=await previousAdd.apply(this,arguments);
 const deal=DATA.deals.find(d=>!before.has(d.id)&&d.naam===lead.naam);
 if(deal){deal.website=lead.website||'';deal.email=contacts(lead).find(c=>c.kind==='email')?.value||'';deal.tel=lead.tel||contacts(lead).find(c=>c.kind==='phone')?.value||'';deal.contacts=contacts(lead);deal.info={...(deal.info||{}),...lead.info};deal.websiteCheckedAt=lead.info?.checkedAt||'';deal.note=(deal.note||'')+'\nContactbronnen:\n'+contacts(lead).map(c=>c.value+' — '+c.source).join('\n');saveData();}
 return result;
};
fetch('./be-municipalities.json?v=20261209').then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{if(!Array.isArray(data.municipalities)||data.municipalities.length!==565)throw Error();towns=data.municipalities.sort((a,b)=>a.name.localeCompare(b.name,'nl'));loaded=true;choices();}).catch(()=>{loadError='De gemeentelijst kon niet laden. Je kunt de plaats hierboven wel handmatig invullen.';choices();});
if(window.VIEW==='websiteleads')window.rLeads();
