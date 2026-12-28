const el=(tag,value='')=>{const n=document.createElement(tag);n.textContent=value;return n};
const filters={open:'Van agents',mine:'Eigen taken',auto:'Automatisch',bills:'Facturen',quotes:'Offertes',done:'Afgehandeld'};
const empty={open:'Geen openstaande agentacties.',mine:'Geen openstaande eigen taken.',auto:'Geen openstaande automatische taken.',bills:'Geen openstaande facturen.',quotes:'Geen openstaande offertes.',done:'Nog geen afgehandelde agentacties.'};
const dateLabel=v=>String(v||'').replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');
const money=new Intl.NumberFormat('nl-BE',{style:'currency',currency:'EUR'});
const normalize=v=>String(v||'').toLocaleLowerCase('nl-BE').normalize('NFD').replace(/[\u0300-\u036f]/g,'');

export function actionQueue(shadow,client,owner,refresh,departments){
 const host=shadow.querySelector('#tasks'),jump=shadow.querySelector('#jump');
 const head=el('div'),heading=el('h3','Jouw actielijst'),urgent=el('span'),tabs=el('div'),items=el('div');
 const more=el('button','Meer tonen'),note=el('small'),footer=el('div'),warning=el('p'),search=el('input'),find=el('label');
 head.className='queue-head';heading.id='queue-title';urgent.className='queue-urgent';head.append(heading,urgent);
 host.setAttribute('aria-labelledby',heading.id);
 tabs.className='queue-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Kies een actielijst');
 items.className='queue-rows';footer.className='queue-foot';footer.append(more,note);
 warning.className='queue-warning';warning.setAttribute('role','status');
 find.className='queue-find';search.type='search';search.placeholder='Zoek in deze lijst';search.setAttribute('aria-label','Zoek in deze lijst');find.append(search);
 note.setAttribute('role','status');
 host.append(head,tabs,warning,find,items,footer);
 let current='open',limit=6,groups={},key='',pending=true;
 for(const [id,title] of Object.entries(filters)){
  const btn=el('button');btn.type='button';btn.dataset.group=id;
  btn.append(el('span',title),el('b'));btn.onclick=()=>open(id);tabs.append(btn);
 }
 function open(filter='open',agent,id){
  current=filter;search.value='';limit=6;
  const i=agent||id ? groups.open?.findIndex(x=>id?x.id===id:x.agent===agent) : -1;
  if(i>=0)limit=Math.max(i+1,6);
  draw();
  if(i>=0){
   const entry=items.children[i];entry.open=true;
   const title=entry.querySelector('summary');title.focus({preventScroll:true});title.scrollIntoView({block:'center'});return true;
  }
  host.scrollIntoView({block:'start'});
 }
 jump.onclick=()=>open();
 search.oninput=()=>{limit=6;draw()};
 more.onclick=()=>{
  const first=items.children.length;
  limit+=12;draw(true);
  items.children[first]?.querySelector('summary')?.focus({preventScroll:true});
 };
 function draw(preserve=false){
  const source=groups[current]||[],q=normalize(search.value.trim());
  const list=q?source.filter(a=>normalize([a.title,a.badge,a.meta,a.body,departments.get(a.agent)].join(' ')).includes(q)):source;
  const keep=new Set(preserve?[...items.children].filter(c=>c.open).map(c=>c.dataset.entry).filter(Boolean):[]);
  const count=source.filter(a=>!a.resolved&&a.priority===1).length;
  urgent.hidden=!count;urgent.textContent=count?count+' dringend':'';
  find.hidden=source.length<=6&&!search.value;
  for(const btn of tabs.children){
   const id=btn.dataset.group,total=groups[id]?.length||0;
   btn.lastChild.textContent=pending&&['open','done'].includes(id)?'…':total;
   btn.setAttribute('aria-pressed',String(current===id));
  }
  items.replaceChildren();
  for(const a of list.slice(0,limit)){
   const d=el('details'),s=el('summary');if(a.id)d.dataset.entry=a.id;
   const badge=a.resolved?'Afgehandeld':a.badge||({1:'Dringend',2:'Actie',3:'Idee'})[a.priority]||'Actie';
   const label=el('span'),meta=a.meta||departments.get(a.agent);
   label.className='queue-label';label.append(el('b',badge));
   if(meta)label.append(el('span',meta));
   d.dataset.tone=a.resolved?'done':a.tone|| (a.priority===1?'urgent':'normal');
   const title=String(a.title||'Taak');
   const line=el('strong',badge==='Dringend'?title.replace(/^dringend\s*[:·–-]\s*(?=\S)/i,''):title);
   s.append(label,line);
   const actions=el('div');actions.className='queue-actions';
   d.append(s,el('p',a.body||'Open het dossier voor meer informatie.'),actions);
   if(a.show){const b=el('button','Open in HQ');b.onclick=a.show;actions.append(b)}
   else{
    if(/^[a-f0-9]{12,24}$/.test(a.gmail_id)){
     const link=el('a','Open in Gmail');link.href='https://mail.google.com/mail/u/?authuser=giannismarleotech%40gmail.com#all/'+a.gmail_id;link.target='_blank';link.rel='noopener noreferrer';actions.append(link)
    }
    if(a.local&&a.agent!=='planner'){
     const copy=el('button','Tekst kopiëren');copy.onclick=async()=>{try{await navigator.clipboard.writeText(a.body.split('\n\nBeeldidee\n')[0]);copy.textContent='Gekopieerd'}catch{copy.textContent='Selecteer de tekst hierboven'}};actions.append(copy);
    }
    const b=el('button',a.resolved?'Opnieuw openen':a.local?'Afhandelen op dit toestel':'Afhandelen in HQ');actions.append(b);
    b.onclick=async()=>{
     b.disabled=true;
     try{
      if(a.local){
       localStorage.setItem('hq-done-'+owner+a.id,a.resolved?'0':'1');
       b.textContent='Opgeslagen';refresh();return;
      }
      const r=await client.from('hq_office_actions').update({resolved:!a.resolved}).eq('id',a.id).eq('user_id',owner).select('id').single();
      if(r.error||!r.data)throw Error();
      b.textContent='Opgeslagen';refresh()
     }catch{b.textContent='Opnieuw proberen';b.disabled=false}
    };
   }
   d.open=keep.has(d.dataset.entry);
   items.append(d)
  }
  if(!list.length)items.append(el('p',q?'Geen resultaten voor deze zoekopdracht.':pending&&['open','done'].includes(current)?warning.hidden?'Acties laden…':'Acties niet beschikbaar.':empty[current]));
  more.hidden=limit>=list.length;
  footer.hidden=more.hidden&&!q;
  note.textContent=q?list.length+(list.length===1?' resultaat':' resultaten'):more.hidden?'':'Nog '+(list.length-limit)+(list.length-limit===1?' item':' items');
 }
 function render(data){
  const db=window.DATA||{},invoices=db.invoices||[];
  const next=JSON.stringify([data.actions,data.extraError,db.tasks?.map(t=>[t.id,t.done,t.title,t.due,t.auto,t.prio,t.desc]),invoices.map(i=>[i.id,i.status,i.type,i.ref,i.customerId,i.due,i.date,i.lines,i.discount,i.vat]),db.customers?.map(c=>[c.id,c.name])]);
  if(next===key)return;key=next;
  pending=!Array.isArray(data.actions);
  warning.hidden=!data.extraError;
  warning.textContent=data.extraError?'Acties zijn mogelijk verouderd. Vernieuw het overzicht.':'';
  const actions=data.actions||[],tasks=(db.tasks||[]).filter(t=>!t.done).sort((a,b)=>Number(b.prio==='hoog')-Number(a.prio==='hoog')||String(a.due||'9999').localeCompare(b.due||'9999'));
  const bills=window.hqLedger.issued(db).filter(r=>r.status==='vervallen'||r.status==='openstaand');
  const customers=new Map((db.customers||[]).map(c=>[c.id,c.name]));
  const task=t=>({id:t.id,title:t.title,body:t.desc,badge:t.prio==='hoog'?'Hoge prioriteit':'Open',tone:t.prio==='hoog'?'urgent':'normal',meta:dateLabel(t.due),show:()=>window.mTaskEdit?.(t.id)});
  const bill=r=>({id:r.id,title:[r.customer,r.ref].filter(Boolean).join(' · '),badge:r.status==='vervallen'?'Vervallen':'Onbetaald',tone:'bill',meta:money.format(r.total),body: r.due?'Vervaldatum '+dateLabel(r.due):'Geen vervaldatum opgegeven.',show:()=>window.vInvoice?.(r.id)});
  const quote=i=>({id:i.id,title:[customers.get(i.customerId)||'Offerte',i.ref].filter(Boolean).join(' · '),badge:'Open',meta:dateLabel(i.due),show:()=>window.vInvoice?.(i.id)});
  groups={open:actions.filter(a=>!a.resolved),done:actions.filter(a=>a.resolved),mine:tasks.filter(t=>!t.auto).map(task),auto:tasks.filter(t=>t.auto).map(task),bills:bills.map(bill),quotes:invoices.filter(x=>x.type==='offerte'&&x.status==='openstaand').map(quote)};
  jump.textContent=data.extraError?'Acties nakijken':pending?'Actielijst':'Actielijst · '+groups.open.length;
  draw(true);
 }
 return {open,render};
}

// This section lives inside the office shadow root, outside the document stylesheet.
export const queueCss=`
#tasks{
 --gutter:clamp(14px,4cqi,24px);
 background:#fff;color:var(--ink);border-top:1px solid var(--edge);
 padding:20px var(--gutter) 6px;overflow-wrap:anywhere;scroll-margin-block-start:12px
}
#tasks [hidden]{display:none!important}
.queue-head,.queue-label,.queue-actions,.queue-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.queue-head{justify-content:space-between;margin-bottom:16px}
#tasks h3{margin:0;font:690 20px/1.26 var(--font);letter-spacing:-.04em}
.queue-urgent{font-size:13px;font-weight:650;color:var(--accent)}
.queue-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-bottom:14px}
#tasks :is(button,a){
 display:flex;align-items:center;justify-content:center;text-align:center;min-width:0;max-width:100%;
 font:590 13px/1.4 var(--font);text-decoration:none;padding:9px 13px;border-radius:10px;
 min-height:44px;background:white;color:var(--ink);border:1px solid #dcdcdc
}
#tasks .queue-tabs button{justify-content:space-between;gap:4px;padding:8px 10px;letter-spacing:-.018em;text-align:left}
.queue-tabs b{font-size:12px;font-weight:650;letter-spacing:0;font-variant-numeric:tabular-nums;line-height:22px;min-width:22px;padding:0 6px;border-radius:7px;background:#f3f3f3;color:#454545;text-align:center}
#tasks button[aria-pressed=true]{background:var(--ink);color:white;border-color:var(--ink)}
.queue-tabs [aria-pressed=true] b{color:#fff;background:#393939}
.queue-find{display:flex;align-items:center;position:relative;margin:0 0 14px}
.queue-find input{width:100%;min-width:0;min-height:44px;background:#fff;color:var(--ink);border:1px solid #dadada;border-radius:10px;appearance:none;padding:8px 12px 8px 39px;font:400 16px/1.35 var(--font)}
.queue-find input::placeholder{font-size:14px;color:#666;opacity:1}
.queue-find::before,.queue-find::after{position:absolute;content:"";pointer-events:none}
.queue-find::before{width:11px;height:11px;border:1.75px solid #565656;border-radius:50%;left:14px;top:calc(50% - 8px)}
.queue-find::after{height:2px;width:7px;left:25px;top:calc(50% + 5px);border-radius:1px;transform:rotate(45deg);background:#565656}
#tasks details{background:white;border-top:1px solid var(--edge);scroll-margin-block:12px}
#tasks summary{
 list-style:none;display:grid;grid-template-columns:minmax(0,1fr) 16px;align-items:center;
 gap:4px 10px;padding:13px 0;min-height:54px;color:var(--ink);cursor:pointer
}
#tasks summary::-webkit-details-marker{display:none}
#tasks summary::after{
 content:"";justify-self:center;grid-column:2;grid-row:1/3;width:7px;height:7px;
 border:solid #555;border-width:0 1.8px 1.8px 0;transform:rotate(45deg) translate(-1px,-1px)
}
#tasks details[open] summary::after{transform:rotate(225deg) translate(-1px,-1px)}
.queue-label{gap:4px 9px;color:var(--secondary);font-size:12px;line-height:1.45;font-weight:500}
.queue-label b{display:inline-flex;align-items:center;gap:6px;color:#4a4a4a;font-weight:670}
.queue-label b::before,.queue-urgent::before{content:'';flex:none;width:7px;height:7px;display:inline-block;border-radius:50%;background:#888}
.queue-label span{padding-left:9px;border-left:1px solid #d4d4d4;line-height:1.2}
[data-tone=urgent] .queue-label b{color:var(--accent)}
[data-tone=urgent] .queue-label b::before,.queue-urgent::before{background:var(--brand)}
.queue-urgent::before{margin:0 6px 1px 0}
[data-tone=bill] .queue-label b::before{background:#cc3036}
[data-tone=done] .queue-label b::before{background:#168452}
#tasks summary strong{font-size:15px;line-height:1.42;letter-spacing:-.017em;font-weight:590}
#tasks p{margin:0 0 14px;color:#424242;line-height:1.56;white-space:pre-wrap;max-width:76ch}
#tasks .queue-warning{color:var(--accent);font-weight:550}
#tasks .queue-rows>p{margin:0;padding:16px 0;border-top:1px solid var(--edge)}
#tasks details[open] summary{padding-bottom:8px}
.queue-actions{padding:0 0 16px}
#tasks .queue-actions > *{padding:9px 12px}
#tasks .queue-actions a{background:var(--ink);color:#fff;border-color:var(--ink)}
.queue-foot{padding:12px 0 10px;justify-content:space-between;border-top:1px solid var(--edge)}
.queue-foot small{color:var(--secondary);font-size:13px}
#tasks button:disabled{cursor:default;color:var(--secondary)}
@media(hover:hover){
 #tasks :is(button,a):hover{border-color:var(--ink)}
 #tasks summary:hover strong{text-decoration:underline;text-underline-offset:3px}
 #tasks details:has(summary:hover) summary::after{border-color:var(--accent)}
}
@container(max-width:325px){
 #tasks{--gutter:11px}
 #tasks .queue-tabs button{font-size:12px;padding:6px;gap:3px}
 .queue-tabs b{font-size:11.5px;min-width:20px;padding:0 4px}
 .queue-tabs{gap:6px}
 .queue-actions > *{flex:1 1 100%}
 #tasks h3{font-size:18px}
}
@container(min-width:535px){.queue-tabs{grid-template-columns:repeat(3,minmax(0,1fr))}}
@container(min-width:800px){
 #tasks{padding-top:24px}
 #tasks h3{font-size:22px}
 #tasks summary{grid-template-columns:205px minmax(0,1fr) 20px;gap:20px;min-height:62px}
 #tasks summary::after{grid-column:3;grid-row:1}
 #tasks details[open] :is(p,.queue-actions){margin-left:225px}
 #tasks details[open] summary{min-height:56px}
 .queue-find{max-width:440px}
 .queue-foot{justify-content:flex-start;gap:14px}
}
@container(min-width:965px){.queue-tabs{grid-template-columns:repeat(6,minmax(0,1fr))}}
`;
