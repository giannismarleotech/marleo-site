const el=(tag,value='')=>{const n=document.createElement(tag);n.textContent=value;return n};
export function actionQueue(shadow,client,owner,refresh){
 const host=shadow.querySelector('#tasks'),jump=shadow.querySelector('#jump');
 const tabs=el('div'),items=el('div'),more=el('button','Meer tonen'),note=el('small');
 host.append(el('h3','Jouw actielijst'),tabs,items,more,note);
 let current='open',limit=6,groups={},key='';
 function open(filter='open',agent,id){
  current=filter;limit=6;draw();if(agent||id){const i=groups.open?.findIndex(x=>id?x.id===id:x.agent===agent);if(i>=0){limit=Math.max(i+1,6);draw();items.children[i].open=true;items.children[i].querySelector("summary").focus({preventScroll:true});items.children[i].scrollIntoView({block:"center"});return true}}host.scrollIntoView({block:'start'});
 }
 jump.onclick=()=>open();more.onclick=()=>{limit+=12;draw()};
 function draw(){
  const list=groups[current]||[];
  tabs.replaceChildren();items.replaceChildren();
  for(const [id,title] of Object.entries({open:'Van agents',mine:'Eigen taken',auto:'Automatisch',bills:'Facturen',quotes:'Offertes',done:'Afgehandeld'})){
   const btn=el('button',title+' · '+(groups[id]?.length||0));btn.setAttribute('aria-pressed',String(current===id));btn.onclick=()=>open(id);tabs.append(btn)
  }
  for(const a of list.slice(0,limit)){
   const d=el('details'),s=el('summary');if(a.id)d.dataset.entry=a.id;
   s.append(el('b',a.badge||({1:'Dringend',2:'Actie',3:'Idee'})[a.priority]),document.createTextNode(a.title||'Taak'));
   d.append(s,el('p',a.body||'Open het dossier voor meer informatie.'));
   if(a.show){const b=el('button','Open in HQ');b.onclick=a.show;d.append(b)}
   else{
    if(/^[a-f0-9]{12,24}$/.test(a.gmail_id)){
     const link=el('a','Open in Gmail');link.href='https://mail.google.com/mail/u/?authuser=giannismarleotech%40gmail.com#all/'+a.gmail_id;link.target='_blank';link.rel='noopener noreferrer';d.append(link)
    }
    if(a.local&&a.agent!=='planner'){
     const copy=el('button','Tekst kopiëren');copy.onclick=async()=>{try{await navigator.clipboard.writeText(a.body.split('\n\nBeeldidee\n')[0]);copy.textContent='Gekopieerd'}catch{copy.textContent='Selecteer de tekst hierboven'}};d.append(copy);
    }
    const b=el('button',a.resolved?'Opnieuw openen':a.local?'Afhandelen op dit toestel':'Afhandelen in HQ');d.append(b);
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
   items.append(d)
  }
  if(!list.length)items.append(el('p','Geen openstaande items in deze selectie.'));
  more.hidden=limit>=list.length;note.textContent=limit<list.length?' Nog '+(list.length-limit)+' items':'';
 }
 function render(data){
  const next=JSON.stringify([data.actions,data.extraError,window.DATA?.tasks?.map(t=>[t.id,t.done,t.title,t.due]),window.DATA?.invoices?.map(i=>[i.id,i.status])]);
  if(next===key)return;key=next;
  const actions=data.actions||[],tasks=(window.DATA?.tasks||[]).filter(t=>!t.done).sort((a,b)=>Number(b.prio==='hoog')-Number(a.prio==='hoog')||String(a.due||'9999').localeCompare(b.due||'9999'));
  const bills=[...window.hqLedger.issued({invoices:window.DATA?.invoices}).filter(r=>r.status==='vervallen'||r.status==='openstaand').map(r=>r.iv),...(window.DATA?.invoices||[]).filter(x=>x.type==='offerte'&&x.status==='openstaand')];
  const task=t=>({id:t.id,title:t.title,body:t.desc,badge:[t.prio==='hoog'?'Hoog':'',t.due].filter(Boolean).join(' · ')||'Open',show:()=>window.mTaskEdit?.(t.id)});
  const bill=i=>({id:i.id,title:[i.type,i.ref].filter(Boolean).join(' · '),badge:i.due||'Open',show:()=>window.vInvoice?.(i.id)});
  groups={open:actions.filter(a=>!a.resolved),done:actions.filter(a=>a.resolved),mine:tasks.filter(t=>!t.auto).map(task),auto:tasks.filter(t=>t.auto).map(task),bills:bills.filter(x=>x.type!=='offerte').map(bill),quotes:bills.filter(x=>x.type==='offerte').map(bill)};
  jump.textContent=data.extraError?'Acties nakijken':groups.open.length+(groups.open.length===1?' agentactie':' agentacties');
  const keep=new Set([...items.children].filter(c=>c.open).map(c=>c.dataset.entry).filter(Boolean));draw();for(const box of items.children)if(keep.has(box.dataset.entry))box.open=true;
  if(data.extraError)note.textContent='Acties zijn mogelijk verouderd. Vernieuw het overzicht.';
 }
 return {open,render};
}
