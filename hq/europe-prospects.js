import {naturalDraft} from './outreach-copy.mjs?v=20261211-price15';
/* Shared European search location and outreach defaults. No messages are sent. */
export const countries={BE:'België',NL:'Netherlands',DE:'Germany',FR:'France',LU:'Luxembourg',GB:'United Kingdom',IE:'Ireland',ES:'Spain',PT:'Portugal',IT:'Italy',AT:'Austria',CH:'Switzerland',DK:'Denmark',SE:'Sweden',NO:'Norway',FI:'Finland',IS:'Iceland',PL:'Poland',CZ:'Czechia',SK:'Slovakia',HU:'Hungary',RO:'Romania',BG:'Bulgaria',GR:'Greece',CY:'Cyprus',MT:'Malta',SI:'Slovenia',HR:'Croatia',EE:'Estonia',LV:'Latvia',LT:'Lithuania',AL:'Albania',AD:'Andorra',BA:'Bosnia and Herzegovina',BY:'Belarus',XK:'Kosovo',LI:'Liechtenstein',MD:'Moldova',MC:'Monaco',ME:'Montenegro',MK:'North Macedonia',RU:'Russia',SM:'San Marino',RS:'Serbia',TR:'Türkiye',UA:'Ukraine',VA:'Vatican City',AM:'Armenia',AZ:'Azerbaijan',GE:'Georgia'};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let dataset;
async function geography(){
 if(!dataset)dataset=(async()=>{const r=await fetch('../src/local-seo/snapshot.json.gz');if(!r.ok)throw Error('Locatiebron niet bereikbaar');const data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();if(!data.records||!data.registry?.countries)throw Error('Ongeldige locatiebron');return data;})().catch(e=>{dataset=null;throw e;});
 return dataset;
}
export function languageFor(p){const code=String(p?.countryCode||p?.info?.countryCode||p?.prospect?.countryCode||'').toUpperCase();return p?.language==='en'||p?.language==='nl'?p.language:code&&code!=='BE'?'en':'nl';}
export function mountLocation(field,{countryCode='BE',onChange=()=>{}}={}){
 if(!field)return;
 let code=countries[countryCode]?countryCode:'BE',rows=[],page=0,request=0;
 const box=document.createElement('section');box.className='panelbox';box.style.cssText='padding:14px;margin:12px 0';
 box.innerHTML='<label>Land<select data-country>'+Object.entries(countries).map(([v,n])=>'<option value="'+v+'"'+(v===code?' selected':'')+'>'+n+'</option>').join('')+'</select></label><p data-language class="hint"></p><details><summary style="cursor:pointer;font-weight:650">Kies gemeente of lokaal gebied</summary><label>Zoek een plaats<input type="search" data-town placeholder="Typ de plaatsnaam"></label><p data-status role="status"></p><div data-list style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;max-height:270px;overflow:auto"></div><button type="button" class="btn subtle" data-more>Meer plaatsen</button><p class="hint">Eurostat LAU, referentiejaar 2025; voorlopige editie. Lokale gebieden zijn niet in elk land gemeenten. <a href="https://ec.europa.eu/eurostat/web/nuts/local-administrative-units" target="_blank" rel="noopener noreferrer">Bron</a>. Een plaats kun je ook hierboven zelf invullen.</p></details>';
 field.closest('label')?.after(box);if(!box.isConnected)field.parentElement.after(box);
 const $=s=>box.querySelector(s),meta=()=>({countryCode:code,countryName:countries[code],language:code==='BE'?'nl':'en'});
 function notify(){field.dataset.countryCode=code;field.dataset.language=meta().language;$('[data-language]').textContent='Pitches, e-mails en belscripts: '+(code==='BE'?'Nederlands':'Engels');onChange(meta());}
 function draw(){const q=norm($('[data-town]').value);const matches=rows.filter(t=>norm([t.name,t.latinName,t.fr,t.de,t.id].join(' ')).includes(q));const list=$('[data-list]');list.replaceChildren();for(const t of matches.slice(0,(page+1)*60)){const b=document.createElement('button');b.type='button';b.className='btn subtle';b.textContent=t.name+(t.regionCode?' · '+t.regionCode:'');b.onclick=()=>{field.value=t.name+', '+countries[code];notify();field.dispatchEvent(new Event('input',{bubbles:true}));$('details').open=false;field.focus();};list.append(b);}$('[data-status]').textContent=rows.length?matches.length+' lokale gebieden gevonden':'Geen klikbare lijst voor dit land beschikbaar. Typ hierboven een plaats of regio.';$('[data-more]').hidden=matches.length<=(page+1)*60;}
 async function load(){const seq=++request;rows=[];page=0;$('[data-list]').replaceChildren();$('[data-more]').hidden=true;$('[data-status]').textContent='Plaatsen laden…';try{if(code==='BE'){const r=await fetch('./be-municipalities.json?v=20261209');if(!r.ok)throw Error();const j=await r.json();if(seq!==request)return;rows=j.municipalities;}else{const data=await geography();if(seq!==request)return;rows=data.records[(code==='GR'?'EL':code).toLowerCase()]||[];}draw();}catch{if(seq===request)$('[data-status]').textContent='Plaatsen konden niet laden. Typ hierboven zelf een plaats; je kunt verder zoeken.';}}
 $('[data-country]').onchange=()=>{code=$('[data-country]').value;field.value=countries[code];$('[data-town]').value='';notify();field.dispatchEvent(new Event('input',{bubbles:true}));if($('details').open)load();else{request++;rows=[];}};
 $('details').ontoggle=()=>{if($('details').open)load();};$('[data-town]').oninput=()=>{page=0;draw();};$('[data-more]').onclick=()=>{page++;draw();};notify();return box;
}

export function websitePitch(p){return naturalDraft({...p,language:languageFor(p),segment:'web'},'whatsapp',window.DATA?.products||[]).body;}

function websiteProspect(p){return p?.mode==='web'||p?.seg==='web'||!(p?.mode==='it'||p?.dossier||p?.prospect||(typeof window.dealSeg==='function'&&window.dealSeg(p)==='it'));}

export function englishDraft(p,kind='email'){
 const draft=naturalDraft({...p,language:'en'},kind==='email'?'email':'whatsapp',window.DATA?.products||[]);
 if(kind==='email')return draft;
 if(kind==='call')return 'Hi, Giannis from Marleo here. Is this a good time for one quick question?\n\n'+draft.body.split('\n\n').at(-1)+'\n\nIf not interested: Thanks for letting me know. Have a good day.';
 if(kind==='followup'&&(p.contactEvents||[]).some(e=>e.direction==='out'&&['sent','delivered','confirmed','read'].includes(e.status)))return 'Hi,\n\nJust checking whether the subject of my earlier message is relevant for you at the moment? If not, I will leave it there.\n\nBest,\nMarleo Tech';
 return draft.body;
}

export function openOutreach(p){
 const english=languageFor(p)==='en';const draft=english?englishDraft(p):window.mailMsg(p);
 const call=english?englishDraft(p,'call'):'Hallo, met Giannis van Marleo. Spreek ik met de verantwoordelijke voor jullie website of bedrijfssystemen? Past een korte kennismaking?\n\nWat gebruiken jullie vandaag? Wat willen jullie verbeteren?\n\nZou een vrijblijvend gesprek van 15 minuten nuttig zijn? Welke dag past voor jullie?\n\nGeen interesse? Bedank hen en respecteer dat. Bevestig eerst de bedrijfsgegevens; benoem alleen gecontroleerde feiten.';
 const blocks=[['E-mail',draft.subject+'\n\n'+draft.body],['Korte pitch',english?englishDraft(p,'short'):window.waMsg(p)],['Belscript',call]];
 openM('Contactvoorbereiding · '+(english?'Engels':'Nederlands'),'<p class="hint">Vrijblijvende concepten. Controleer en personaliseer vóór gebruik.</p>'+blocks.map(([label,text])=>'<label>'+label+'<textarea readonly rows="8" style="width:100%">'+esc(text)+'</textarea></label>').join(''),'<button class="btn subtle" onclick="closeM()">Sluiten</button>');
}
window.MarleoEurope={countries,languageFor,englishDraft,openOutreach};
for(const name of ['mailMsg','waMsg','itPitch']){window[name]=function(p){const draft=naturalDraft({...p,language:languageFor(p)},name==='mailMsg'?'email':'whatsapp',window.DATA?.products||[]);return name==='mailMsg'?draft:draft.body;};}


export const sectorChoices=[
 ['Bouw & techniek','Loodgieters','plumbers','web'],['Bouw & techniek','Elektriciens','electricians','web'],['Bouw & techniek','Dakwerkers','roofing contractors','web'],['Bouw & techniek','Schilders','painting contractors','web'],['Bouw & techniek','Tuinonderhoud','garden maintenance companies','web'],['Bouw & techniek','Schrijnwerkers','carpenters','web'],['Bouw & techniek','Renovatiebedrijven','renovation contractors','web'],['Bouw & techniek','Airco & warmtepompen','air conditioning heat pump installers','web'],['Bouw & techniek','Schoonmaakbedrijven','cleaning companies','web'],
 ['Horeca','Restaurants','restaurants','web'],['Horeca','Brasseries','brasseries','web'],['Horeca','Cafés','cafes','web'],['Horeca','Frituren & snackbars','takeaway restaurants snack bars','web'],['Horeca','Traiteurs','catering companies','web'],['Horeca','Bakkers','bakeries','web'],['Horeca','Hotels & B&B’s','hotels bed and breakfast','web'],
 ['Beauty & welzijn','Kappers','hairdressers','web'],['Beauty & welzijn','Schoonheidssalons','beauty salons','web'],['Beauty & welzijn','Nagelstudio’s','nail salons','web'],['Beauty & welzijn','Kinesisten','physiotherapists','web'],['Beauty & welzijn','Tandartsen','dentists','web'],['Beauty & welzijn','Personal trainers','personal trainers','web'],
 ['Auto & mobiliteit','Garages','car repair garages','web'],['Auto & mobiliteit','Autohandelaars','car dealerships','web'],['Auto & mobiliteit','Car detailing','car detailing businesses','web'],['Auto & mobiliteit','Carrosseriebedrijven','auto body repair shops','web'],['Auto & mobiliteit','Rijscholen','driving schools','web'],
 ['Winkels & diensten','Bloemisten','florists','web'],['Winkels & diensten','Kledingwinkels','clothing stores','web'],['Winkels & diensten','Meubelwinkels','furniture stores','web'],['Winkels & diensten','Boekhouders','accounting firms','web'],['Winkels & diensten','Vastgoedkantoren','real estate agencies','web'],['Winkels & diensten','Fotografen','photographers','web'],['Winkels & diensten','Architecten','architects','web'],
 ['Industrie','Machinebouw','machine manufacturing companies','large'],['Industrie','Metaalbewerking','metal fabrication companies','large'],['Industrie','Voedingsproductie','food manufacturing companies','large'],['Industrie','Kunststofproductie','plastic manufacturing companies','large'],['Industrie','Verpakkingsindustrie','packaging manufacturing companies','large'],['Industrie','Chemische industrie','chemical manufacturing companies','large'],
 ['Logistiek & handel','Transportbedrijven','transport companies','large'],['Logistiek & handel','Logistiek & opslag','logistics warehousing companies','large'],['Logistiek & handel','Groothandels','wholesale distributors','large'],['Logistiek & handel','Distributiebedrijven','distribution companies','large'],['Logistiek & handel','Winkelketens','retail chains','large'],
 ['Bouw & zakelijke diensten','Grote bouwbedrijven','construction companies','large'],['Bouw & zakelijke diensten','Installatiebedrijven','installation contractors','large'],['Bouw & zakelijke diensten','Engineeringbedrijven','engineering companies','large'],['Bouw & zakelijke diensten','Facility management','facility management companies','large'],['Bouw & zakelijke diensten','Hotelgroepen','hotel groups','large'],['Bouw & zakelijke diensten','Accountancykantoren','accounting firms','large']
];
export function mountSectors(field,kind='web'){
 if(!field)return;const rows=sectorChoices.filter(x=>x[3]===kind),groups=[...new Set(rows.map(x=>x[0]))];let chosen=null;
 const box=document.createElement('details');box.className='panelbox';box.style.cssText='padding:14px;margin:12px 0';
 box.innerHTML='<summary style="cursor:pointer;font-weight:650">Kies een sector of beroep</summary><p class="hint">Klik op een voorbeeld of typ zelf een beroep in het zoekveld erboven.</p><label>Voorbeelden zoeken<input type="search" data-sector-search placeholder="Bijvoorbeeld bouw, restaurant, garage…"></label><label>Categorie<select data-sector-group><option value="">Alle categorieën</option>'+groups.map(g=>'<option>'+esc(g)+'</option>').join('')+'</select></label><p data-sector-count role="status"></p><div data-sector-list style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:7px;max-height:300px;overflow:auto"></div>';
 const anchor=field.closest('label')||field.parentElement;anchor.after(box);
 const country=()=>field.closest('form')?.querySelector('[data-country]')?.value||document.getElementById('lf_loc')?.dataset.countryCode||window.MarleoSearchCountry||'BE';
 const select=row=>{chosen=row;field.value=country()==='BE'?row[1]:row[2];field.dispatchEvent(new Event('input',{bubbles:true}));};
 function draw(){const q=norm(box.querySelector('[data-sector-search]').value),group=box.querySelector('[data-sector-group]').value,list=box.querySelector('[data-sector-list]'),matches=rows.filter(r=>(!group||r[0]===group)&&norm(r.slice(0,3).join(' ')).includes(q));list.replaceChildren();box.querySelector('[data-sector-count]').textContent=matches.length+' voorbeelden';for(const row of matches){const button=document.createElement('button');button.type='button';button.className='btn subtle';button.style.cssText='text-align:left;white-space:normal;justify-content:flex-start';button.textContent=row[1];button.onclick=()=>{select(row);box.open=false;field.focus();};list.append(button);}}
 box.querySelector('[data-sector-search]').oninput=draw;box.querySelector('[data-sector-group]').onchange=draw;draw();
 const countrySelect=(field.closest('form')||document).querySelector('[data-country]');countrySelect?.addEventListener('change',()=>{if(box.isConnected&&chosen)select(chosen);});
 return box;
}
