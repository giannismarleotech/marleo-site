import {naturalDraft} from './outreach-copy.mjs?v=20261221-waoffer';
const languages={nl:'Nederlands',en:'Engels',fr:'Frans'};
const key=p=>'marleo-message-language:'+String(p.id||p.email||p.tel||p.naam||p.company||p.name||'default');
export function messageLanguage(p={}){
 let saved;try{saved=localStorage.getItem(key(p));}catch{}
 const chosen=saved||p.language||p.info?.language;
 if(languages[chosen])return chosen;
 const country=String(p.countryCode||p.info?.countryCode||'').toUpperCase();
 return country==='FR'?'fr':country&&country!=='BE'&&country!=='NL'?'en':'nl';
}
function draft(p,language,channel='whatsapp'){return naturalDraft({...p,language},channel,window.DATA?.products||[]);}
export function attachLanguage(textarea,p,{followup=false,onChange=()=>{},getText=lang=>draft(p,lang).body}={}){
 if(!textarea||textarea.dataset.languageReady)return;
 textarea.dataset.languageReady='true';
 let current=messageLanguage(p);const drafts={[current]:textarea.value};
 const label=document.createElement('label');label.textContent='Taal van het bericht';label.style.cssText='display:block;margin:12px 0;font-weight:600';
 const select=document.createElement('select');select.setAttribute('aria-label','Taal van het bericht');select.style.cssText='display:block;width:100%;margin-top:6px;min-height:44px';
 for(const [code,name] of Object.entries(languages)){const option=document.createElement('option');option.value=code;option.textContent=name;select.append(option);}select.value=current;label.append(select);textarea.before(label);
 const hint=document.createElement('p');hint.className='hint';hint.textContent='Je bewerkingen blijven per taal bewaard zolang dit venster openstaat. Controleer het bericht vóór gebruik.';label.after(hint);
 select.onchange=()=>{
  drafts[current]=textarea.value;current=select.value;
  try{localStorage.setItem(key(p),current);}catch{}
  const follow={nl:'Dag, Giannis van Marleo hier. Is mijn eerdere bericht momenteel relevant voor jullie? Als het niet past, laat ik het hierbij.',en:'Hi, Giannis from Marleo here. Is my earlier message relevant for you at the moment? If not, I will leave it there.',fr:'Bonjour, c’est Giannis de Marleo. Mon précédent message est-il pertinent pour vous en ce moment ? Sinon, je vous laisse tranquille.'};
  textarea.value=drafts[current]??(followup?follow[current]:getText(current));
  onChange(current);textarea.dispatchEvent(new Event('input',{bubbles:true}));
 };
 return select;
}
export function openWhatsApp(p,{onOpen,phoneDigits}={}){
 if(p.waOptOut||p.doNotContact||p.optOut||p.unsubscribed||p.emailOptOut){window.toast?.('Dit contact is afgemeld.',true);return}
 const client=p.customerId&&(window.DATA?.customers||[]).find(c=>c.id===p.customerId&&c.type==='klant');
 if(client)p={...p,relationship:'client'};
 const initial=draft(p,messageLanguage(p));
 window.openM('Bericht voorbereiden','<p class="hint">Kies Nederlands, Engels of Frans. Je verstuurt zelf vanuit WhatsApp.</p><label for="ml-message">WhatsApp-bericht</label><textarea id="ml-message" rows="10" style="width:100%;min-height:clamp(280px,44vh,420px);font-size:16px"></textarea><button type="button" class="btn subtle" id="ml-copy">Bericht kopiëren</button> <button type="button" class="btn" id="ml-open">Open in WhatsApp</button><details style="margin-top:18px"><summary>Belscript</summary><textarea id="ml-call" readonly rows="5" style="width:100%"></textarea></details><details style="margin-top:18px"><summary>E-mailvoorbeeld</summary><textarea id="ml-email" readonly rows="10" style="width:100%"></textarea></details>','<button class="btn subtle" onclick="closeM()">Sluiten</button>');
 const text=document.getElementById('ml-message'),email=document.getElementById('ml-email');text.value=initial.body;if(!initial.body)text.placeholder='Bekijk eerst het eerdere contact en schrijf hier je eigen opvolgbericht.';
 const update=lang=>{const d=draft(p,lang,'email');email.value=d.subject+'\n\n'+d.body;document.getElementById('ml-call').value=({nl:'Hallo, met Giannis van Marleo. Past het om kort iets te vragen over jullie website of klantopvolging?\n\nBij geen interesse: bedank hen en sluit het gesprek af.',en:'Hi, Giannis from Marleo here. Is this a good time for a quick question about your website or customer follow-up?\n\nIf not interested: thank them and end the call.',fr:'Bonjour, Giannis de Marleo à l’appareil. Avez-vous un instant pour une question sur votre site ou le suivi de vos clients ?\n\nEn cas de refus : remerciez la personne et terminez l’appel.'})[lang];};update(messageLanguage(p));attachLanguage(text,p,{onChange:update});
 document.getElementById('ml-copy').onclick=()=>navigator.clipboard.writeText(text.value).then(()=>window.toast?.('Bericht gekopieerd')).catch(()=>window.toast?.('Selecteer en kopieer de tekst handmatig',true));
 const phone=String(p.tel||p.phone||'').replace(/\D/g,'');const button=document.getElementById('ml-open');button.disabled=!phone;button.title=phone?'Open het gekozen bericht':'Geen telefoonnummer beschikbaar';
 button.onclick=()=>{window.open('https://wa.me/'+(phoneDigits||(typeof window.telDigits==='function'?window.telDigits(p.tel||p.phone):phone))+'?text='+encodeURIComponent(text.value),'_blank','noopener');if(onOpen)onOpen(text.value);else window.MarleoContacts?.pending?.(p,'whatsapp',text.value);};
}
// Add the same language control to every newly rendered WhatsApp-round message.
new MutationObserver(()=>{const el=document.getElementById('wr_txt');const p=window.WR?.list?.[window.WR.i];if(el&&p)attachLanguage(el,p,{followup:window.WR.mode==='opvolgen'});}).observe(document.body,{childList:true,subtree:true});
window.MarleoMessageLanguage={messageLanguage,openWhatsApp,attachLanguage};
