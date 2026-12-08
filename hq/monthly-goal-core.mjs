export function brusselsDate(now=new Date()) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
export function monthlyGoal(invoices,month,target=25000,today=brusselsDate()) {
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Ongeldige maand');
  if(!Number.isFinite(target)||target<=0)throw Error('Vul een doel groter dan nul in.');
  const [year,m]=month.split('-').map(Number),days=new Date(Date.UTC(year,m,0)).getUTCDate();
  const current=today.slice(0,7),elapsed=month<current?days:month>current?0:Number(today.slice(8))-1;
  const remainingDays=days-elapsed;
  let achieved=0,count=0;
  for(const iv of invoices||[]){
    if(['offerte','quote'].includes(iv.type)||['concept','draft','geannuleerd','cancelled','void'].includes(iv.status)||iv.date?.slice(0,7)!==month||iv.date>today)continue;
    if(!Array.isArray(iv.lines))continue;
    const value=iv.lines.reduce((sum,l)=>sum+(Number.isFinite(Number(l.q)*Number(l.p))?round(Number(l.q)*Number(l.p)):0),0);
    achieved+=iv.type==='creditnota'?-Math.abs(value):value;count++;
  }
  achieved=round(achieved);
  const remaining=round(Math.max(0,target-achieved)),expected=round(target*elapsed/days);
  return {target,achieved,remaining,count,days,remainingDays,expected,gap:round(achieved-expected),percent:achieved/target*100,daily:remainingDays?round(remaining/remainingDays):null,baseDaily:round(target/days),closed:remainingDays===0};
}
