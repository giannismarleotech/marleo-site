// Match only actual open CRM records. No generated sample work and no sends.
const localDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels'});
export function priorities(rows,data,now=new Date()){
 const today=localDay.format(now);
 const byId=new Map(rows.map(r=>[r.id,r]));
 const seen=new Set();
 function add(agent,kind,item,title,high){
  const key=kind+'-'+item.id;
  const r=byId.get(agent);if(!item.id||seen.has(key)||!r)return;
  seen.add(key);
  const due=/^\d{4}-\d{2}-\d{2}/.test(item.due||'')?item.due.slice(0,10):'';
  const date=due===today?'vandaag':due?due.split('-').reverse().join('/'):'';
  const overdue=due&&due<today;
  const a={kind,ref:item.id,due,priority:high||overdue||due===today?1:2,
   title:title+(date?' · '+(overdue?'vervallen op ':'')+date:'')};
  if(!r.handover.some(v=>v.title===a.title))r.handover.push(a)
 }
 for(const v of data?.invoices||[]){
  if(v.status!=='openstaand')continue;
  if(['factuur','eindfactuur','voorschot'].includes(v.type))add('billing','invoice',v,'Betaling controleren · '+(v.ref||v.type));
  if(v.type==='offerte')add('quotes','invoice',v,'Offerte opvolgen · '+(v.ref||'open offerte'))
 }
 for(const v of data?.tasks||[]){
  if(!v.auto&&!v.done&&(v.prio==='hoog'||(v.due&&v.due.slice(0,10)<=today)))add('planner','task',v,v.title||'Taak controleren',v.prio==='hoog')
 }
 for(const row of rows){
  row.handover.sort((a,b)=>a.priority-b.priority||(a.due||'9999').localeCompare(b.due||'9999'));
  row.attention=row.handover.length
 }
}

