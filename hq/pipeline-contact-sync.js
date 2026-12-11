/* Record actual provider acknowledgements; opening an external app is not a send. */
const OWNER='77f6201e-8836-46b8-9c7a-0c118c4db61e';
const allowed=()=>window.CLOUD?.uid===OWNER&&window.SESSION?.role==='admin';
const emails=s=>String(s||'').toLowerCase().match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g)||[];
const phone=s=>{let n=String(s||'').replace(/[^\d+]/g,'');if(n.startsWith('00'))n=n.slice(2);if(n.startsWith('0'))n='32'+n.slice(1);return n.replace(/\D/g,'');};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let mailboxToken=null;
let dirty=false,pending=null,busy=false,mailStatus='Mailbox niet gekoppeld voor lezen',syncStatus='Nog niet gesynchroniseerd';
export function matchingDeals(deals,event){if(event.dealId)return deals.filter(d=>d.id===event.dealId);const matches=deals.filter(d=>event.channel==='email'?emails(d.email).some(e=>emails(event.address).includes(e)):phone(d.tel)&&phone(d.tel)===phone(event.address));return matches.length===1?matches:[];}
export function applyEvent(deal,event){
 if(!event.id||!Number.isFinite(Date.parse(event.at)))return false;
 const list=deal.contactEvents||(deal.contactEvents=[]),prior=list.find(x=>x.id===event.id);
 const previousStatus=prior?.status;if(prior&&prior.status===event.status&&(event.channel!=='calendar'||(prior.at===event.at&&prior.subject===event.subject&&prior.updatedAt===event.updatedAt)))return false;
 if(prior)Object.assign(prior,event);else list.push(event);
 list.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const confirmed=event.channel!=='calendar'&&['sent','delivered','read','received','confirmed'].includes(event.status);
 if(confirmed){const date=event.at.slice(0,10);if(!deal.laatstContact||date>=deal.laatstContact){deal.laatstContact=date;deal.kanaal=event.channel==='email'?'E-mail':event.channel==='phone'?'Telefoon':'WhatsApp';}
  if(deal.stage==='nieuw')deal.stage='gecontacteerd';
  if(event.direction==='in'&&['nieuw','gecontacteerd'].includes(deal.stage))deal.stage='gesprek';
 }
 if(!prior||previousStatus!==event.status){(deal.log||(deal.log=[])).push({t:Date.parse(event.at),eventId:event.id,txt:(event.channel==='calendar'?'Agenda':event.channel==='email'?'E-mail':event.channel==='phone'?'Telefoon':'WhatsApp')+' · '+(event.channel==='calendar'?(event.status==='cancelled'?'Afspraak geannuleerd':'Afspraak gepland'):event.direction==='in'?'Reactie ontvangen':event.status==='failed'?'Verzending mislukt':event.status==='confirmed'?'Door jou bevestigd':event.status==='opened'?'Geopend — verzending onbevestigd':event.status==='not_sent'?'Niet verstuurd':'Verzending bevestigd')+(event.subject?' · '+event.subject:'')});}
 return true;
}
function record(event){if(!allowed())return false;let changed=false;for(const d of matchingDeals(DATA.deals||[],event))changed=applyEvent(d,event)||changed;if(changed){if(busy)dirty=true;else saveData();}return changed;}
const send=window.gmSend;
if(send)window.gmSend=async function(o){const result=await send.apply(this,arguments);for(const address of emails(o.to))record({id:'mail:'+(result?.id||result?.resend_id||crypto.randomUUID())+':'+address,channel:'email',direction:'out',address,subject:o.subject||'',text:o.text||'',status:'sent',at:new Date().toISOString(),source:'Verzendbevestiging CRM'});return result;};
export function pendingContacts(deals){return deals.flatMap(d=>(d.contactEvents||[]).filter(e=>e.status==='opened').map(e=>({...e,dealId:d.id,company:d.naam}))).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));}
const callbacks=new Map();
function queue(d,channel,text='',after=null){if(!d||!allowed())return;const previous=(d.contactEvents||[]).find(e=>e.channel===channel&&e.status==='opened');const event={id:previous?.id||'opened:'+crypto.randomUUID(),dealId:d.id,channel,address:channel==='email'?d.email:d.tel,text,direction:'out',status:'opened',at:previous?.at||new Date().toISOString(),source:'Contactvenster geopend; verzending onbevestigd'};record(event);pending=event;if(after)callbacks.set(event.id,after);paint();}
function finishPending(p,sent){const d=DATA.deals.find(d=>d.id===p.dealId),event=d?.contactEvents?.find(e=>e.id===p.id);if(!event||event.status!=='opened')return;record({...event,openedAt:event.at,at:sent?new Date().toISOString():event.at,status:sent?'confirmed':'not_sent',resolvedAt:new Date().toISOString(),source:sent?'Door jou bevestigd als verstuurd':'Door jou bevestigd als niet verstuurd'});const cb=callbacks.get(p.id);callbacks.delete(p.id);if(pending?.id===p.id)pending=null;closeM();if(sent&&cb)cb();if(window.VIEW==='pipeline')window.rPipeline();toast(sent?'WhatsApp-contact bevestigd in de pipeline':'Niet verstuurd — bijgehouden in de pipeline');}
function askPending(item){const p=item?.id?item:pending||pendingContacts(DATA.deals||[])[0];if(!p||!allowed())return;pending=null;const d=DATA.deals.find(d=>d.id===p.dealId);openM('Contact bevestigen · '+(d?.naam||''),'<p>Heb je '+(p.channel==='phone'?'het gesprek gevoerd':'het bericht daadwerkelijk verstuurd')+'?</p><p class="hint">Geopend op '+esc(new Date(p.at).toLocaleString('nl-BE'))+'. Dit blijft onbevestigd totdat je kiest.</p>','<button class="btn subtle" id="pc-later">Later beslissen</button><button class="btn subtle" id="pc-no">Niet verstuurd</button><button class="btn" id="pc-yes">Ja, verstuurd</button>');document.getElementById('pc-later').onclick=closeM;document.getElementById('pc-no').onclick=()=>finishPending(p,false);document.getElementById('pc-yes').onclick=()=>finishPending(p,true);}

document.addEventListener('click',event=>{const a=event.target.closest('a[href]');if(!a||!allowed())return;let channel,address,text='';try{const u=new URL(a.href);if(u.protocol==='mailto:'){channel='email';address=decodeURIComponent(u.pathname);text=u.searchParams.get('body')||'';}else if(u.protocol==='tel:'){channel='phone';address=u.pathname;}else if(['wa.me','api.whatsapp.com'].includes(u.hostname)){channel='whatsapp';address=u.hostname==='wa.me'?u.pathname.slice(1):u.searchParams.get('phone');text=u.searchParams.get('text')||'';}else return;}catch{return;}const matches=matchingDeals(DATA.deals||[],{channel,address});if(matches.length!==1)return;event.stopImmediatePropagation();queue(matches[0],channel,text);},true);
window.addEventListener('focus',()=>{if(allowed()&&(pending||pendingContacts(DATA.deals||[]).length))setTimeout(askPending,500);});
window.pipeWaLog=function(event,id){event?.stopPropagation();queue(DATA.deals.find(d=>d.id===id),'whatsapp');};
window.lfWaLog=async function(i){const lead=window.LEADS?.[i];if(!lead)return;try{let d=DATA.deals.find(d=>d.naam===lead.naam);if(!d&&!lfIsKnown(lead)){await lfAdd(i,true);d=DATA.deals.find(d=>d.naam===lead.naam);}if(d)queue(d,'whatsapp',waMsg(lead));}catch{toast('De WhatsApp-klik kon niet worden bewaard. Controleer je verbinding.',true);}};
if(window.wrSend)window.wrSend=function(){const d=WR.list[WR.i];if(!d)return;const text=document.getElementById('wr_txt')?.value||'';window.open('https://wa.me/'+phone(d.tel)+'?text='+encodeURIComponent(text),'_blank','noopener');queue(d,'whatsapp',text,()=>{WR.sent++;WR.i++;saveData();wrShow();});};
window.MarleoContacts={pending:queue,confirm:id=>askPending(pendingContacts(DATA.deals||[]).find(p=>p.id===id)),sync:()=>sync(),connectMailbox};
async function gmailRead(){
 if(!mailboxToken?.token||mailboxToken.exp<Date.now()+10000){mailStatus='Koppel je mailbox om antwoorden te lezen';return;}
 const headers={Authorization:'Bearer '+mailboxToken.token};
 const request=async path=>{const r=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/'+path,{headers});if(!r.ok)throw Error(r.status===403?'Geef Gmail-leestoegang via Mailbox koppelen':'Mailbox opnieuw koppelen');return r.json();};
 const since=Number(DATA.settings?.contactSyncSince)||Date.now()-7*86400000;
 let next=DATA.settings?.contactSyncPage||'',latest=Math.max(since,Number(DATA.settings?.contactSyncLatest)||0),scanned=0;
 do{const list=await request('messages?maxResults=50&q='+encodeURIComponent('after:'+Math.floor((since-60000)/1000)+' (in:sent OR in:inbox)')+(next?'&pageToken='+encodeURIComponent(next):''));
  for(const item of list.messages||[]){const m=await request('messages/'+encodeURIComponent(item.id)+'?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Auto-Submitted&metadataHeaders=Precedence');const hs=m.payload?.headers||[],value=n=>hs.find(x=>x.name.toLowerCase()===n)?.value||'',out=m.labelIds?.includes('SENT');const automated=!out&&((value('auto-submitted')&&value('auto-submitted')!=='no')||/bulk|list|junk/i.test(value('precedence')));const addresses=automated?[]:emails(value(out?'to':'from'));for(const address of addresses)record({id:'mail:'+m.id+':'+address,channel:'email',direction:out?'out':'in',address,subject:value('subject'),text:m.snippet||'',status:out?'sent':'received',at:new Date(Number(m.internalDate)).toISOString(),source:'Gmail',threadId:m.threadId});latest=Math.max(latest,Number(m.internalDate)||since);scanned++;}
  next=list.nextPageToken;
 }while(next&&scanned<200);
 // Do not advance past unread pages; replay is idempotent on message ID.
 DATA.settings.contactSyncPage=next||'';DATA.settings.contactSyncLatest=latest;if(!next)DATA.settings.contactSyncSince=latest;dirty=true;
 mailStatus=next?'Meer berichten beschikbaar; synchronisatie vervolgen':'Gmail bijgewerkt · zolang HQ open en Google verbonden is';
}
let cloudCursor='1970-01-01T00:00:00.000Z';
async function cloudContactRead(){
 const started=new Date().toISOString();let offset=0;
 while(true){
  const r=await sb.from('hq_contact_events').select('id,deal_id,payload,updated_at').eq('user_id',OWNER).gte('updated_at',cloudCursor).lte('updated_at',started).order('updated_at',{ascending:true}).order('id',{ascending:true}).range(offset,offset+499);
  if(r.error)throw Error('Cloudcontacten niet bereikbaar');
  for(const row of r.data||[]){
   const event=row.payload;if(!event||!['email','calendar'].includes(event.channel))continue;
   if(row.deal_id)record({...event,dealId:row.deal_id});
   else if(event.channel==='email')record(event);
  }
  if((r.data||[]).length<500)break;offset+=500;
 }
 cloudCursor=started;
}
async function sync(){if(busy||!allowed()||document.hidden)return;busy=true;try{
 const r=await sb.from('mail_queue').select('id,resend_id,deal_id,to_email,subject,body_text,status,sent_at,delivered_at,bounced').not('sent_at','is',null).order('sent_at',{ascending:false}).limit(1000);if(r.error)throw Error('CRM-mailstatus niet bereikbaar');
 for(const m of r.data||[])record({id:m.resend_id?'mail:'+m.resend_id+':'+m.to_email.toLowerCase():'queue:'+m.id,dealId:m.deal_id||'',channel:'email',direction:'out',address:m.to_email,subject:m.subject,text:m.body_text||'',status:m.bounced?'failed':m.delivered_at?'delivered':'sent',at:m.sent_at,source:'CRM-mailserver'});
 const w=await sb.from('wa_messages').select('id,wa_id,direction,body,msg_id,status,ts').eq('user_id',OWNER).order('ts',{ascending:false}).limit(1000);if(w.error)throw Error('WhatsApp-status niet bereikbaar');
 for(const m of w.data||[])record({id:'wa:'+(m.msg_id||m.id),channel:'whatsapp',direction:m.direction==='in'?'in':'out',address:m.wa_id,text:m.body||'',status:m.direction==='in'?'received':m.status||'sent',at:m.ts,source:'WhatsApp Business'});
 await cloudContactRead();syncStatus='CRM- en cloudcontacten bijgewerkt: '+new Date().toLocaleTimeString('nl-BE');try{await gmailRead();}catch(e){mailStatus=e.message;}
 }catch(e){syncStatus=e.message;}finally{busy=false;if(dirty){dirty=false;saveData();}window.MarleoSalesBoard?.refresh?.();paint();}}
function connectMailbox(){gLoad(()=>{const tc=google.accounts.oauth2.initTokenClient({client_id:gCfg().clientId,scope:'https://www.googleapis.com/auth/gmail.readonly',include_granted_scopes:false,callback:r=>{if(r.error){mailStatus='Mailboxkoppeling niet voltooid';paint();return;}mailboxToken={token:r.access_token,exp:Date.now()+Number(r.expires_in||3600)*1000};sync();}});tc.requestAccessToken({prompt:'consent'});});}
function paint(){if(!allowed()||VIEW!=='pipeline')return;let box=document.getElementById('pipeline-contact-status');if(!box){box=document.createElement('section');box.id='pipeline-contact-status';box.className='panelbox';box.style.cssText='padding:14px;margin:12px 0';main().prepend(box);}box.innerHTML='<b>Automatische contactopvolging</b><p>'+esc(syncStatus)+'</p><p class="hint">'+esc(mailStatus)+'. WhatsApp buiten HQ vereist een Business-koppeling of jouw verzendbevestiging. Ontbrekende of dubbel gebruikte contactgegevens worden niet automatisch toegewezen.</p><button class="btn subtle" id="pc-sync">Nu synchroniseren</button> <button class="btn subtle" id="pc-connect">Mailbox koppelen voor antwoorden</button>'+(pending?' <button class="btn subtle" id="pc-confirm">Verzending bevestigen</button>':'');const waiting=pendingContacts(DATA.deals||[]);if(waiting.length){const section=document.createElement('div');section.innerHTML='<h3>Verzending nog bevestigen ('+waiting.length+')</h3>';for(const item of waiting){const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;gap:12px;padding:8px 0;flex-wrap:wrap';const label=document.createElement('span');label.textContent=item.company+' · '+(item.channel==='whatsapp'?'WhatsApp':item.channel)+' geopend · '+new Date(item.at).toLocaleString('nl-BE');const button=document.createElement('button');button.className='btn subtle sm';button.textContent='Verstuurd of niet?';button.onclick=()=>askPending(item);row.append(label,button);section.append(row);}box.append(section);}box.querySelector('#pc-sync').onclick=sync;box.querySelector('#pc-connect').onclick=connectMailbox;box.querySelector('#pc-confirm')?.addEventListener('click',askPending);}
const oldQuick=window.quickContact;
window.quickContact=function(ev,id,channel){if(!['WhatsApp','E-mail'].includes(channel))return oldQuick?.apply(this,arguments);ev.stopPropagation();const d=DATA.deals.find(d=>d.id===id);if(!d)return;if(channel==='WhatsApp'){if(!d.tel)return toast('Geen telefoonnummer',true);const text=waMsg(d);queue(d,'whatsapp',text);window.open(dealWa(d),'_blank','noopener');}else{if(!d.email)return toast('Geen e-mailadres',true);queue(d,'email');window.open(dealMail(d),'_blank','noopener');}if(window.VIEW==='pipeline')window.rPipeline();};
const originalCard=window.dealCard;
if(originalCard)window.dealCard=function(d){let html=originalCard.apply(this,arguments);const event=(d.contactEvents||[]).filter(e=>e.channel==='whatsapp').sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0];if(!event)return html;const labels={opened:'WhatsApp geopend · verzending onbevestigd',confirmed:'WhatsApp verstuurd · door jou bevestigd',not_sent:'WhatsApp niet verstuurd',sent:'WhatsApp verstuurd',delivered:'WhatsApp afgeleverd',read:'WhatsApp gelezen',received:'WhatsApp-antwoord ontvangen',failed:'WhatsApp-verzending mislukt'};const badge='<div style="padding:8px;margin-top:8px;border:1px solid var(--line);border-radius:8px;font-size:12px;color:var(--text)">'+esc(labels[event.status]||event.status)+'<br><small>'+esc(new Date(event.at).toLocaleString('nl-BE'))+'</small></div>';const end=html.lastIndexOf('</div>');return html.slice(0,end)+badge+html.slice(end);};
const render=window.rPipeline;if(render)window.rPipeline=function(){const r=render.apply(this,arguments);paint();return r;};
setInterval(()=>{if(allowed())sync();},60000);
setTimeout(()=>{if(allowed())sync();},3000);

const detail=window.vDeal;if(detail)window.vDeal=function(id){const result=detail.apply(this,arguments),d=(DATA.deals||[]).find(d=>d.id===id),body=document.getElementById('mBody');if(d&&body){const section=document.createElement('section');section.className='notecard';section.innerHTML='<h3>Contacttijdlijn</h3>'+((d.contactEvents||[]).length?(d.contactEvents||[]).slice(0,40).map(x=>'<details style="padding:8px 0"><summary>'+esc(new Date(x.at).toLocaleString('nl-BE'))+' · '+esc(x.channel)+' · '+esc(x.direction==='in'?'Reactie ontvangen':({sent:'Verstuurd',delivered:'Afgeleverd',read:'Gelezen',failed:'Mislukt',opened:'Geopend — verzending onbevestigd',not_sent:'Niet verstuurd',confirmed:'Verstuurd — door jou bevestigd'}[x.status]||x.status))+'</summary><b>'+esc(x.subject||'')+'</b><p style="white-space:pre-wrap">'+esc(x.text||'Geen berichttekst beschikbaar')+'</p><small>'+esc(x.source||'')+'</small></details>').join(''):'<p>Nog geen bevestigde contacten. Openen van een app telt niet als verzending.</p>');body.append(section);}return result;};
