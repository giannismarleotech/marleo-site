
export const emails = s => [...new Set(String(s||'').toLowerCase().match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g)||[])];
export function normalize(raw, provider) {
 if(!raw || raw.provider!==provider || !/^[a-zA-Z0-9_:@.\-]{1,250}$/.test(raw.externalId||'')) throw Error('Invalid event identifier');
 const address=String(raw.address||'').trim().toLowerCase();
 if(emails(address).length!==1 || emails(address)[0]!==address) throw Error('Invalid email');
 const at=Date.parse(raw.at);
 if(!Number.isFinite(at)) throw Error('Invalid event date');
 if(provider==='gmail' && !['in','out'].includes(raw.direction)) throw Error('Invalid direction');
 if(provider==='calendar' && !['scheduled','cancelled'].includes(raw.status)) throw Error('Invalid calendar status');
 return {id:(provider==='gmail'?'mail:':'calendar:')+raw.externalId+':'+address,channel:provider==='gmail'?'email':'calendar',address,at:new Date(at).toISOString(),direction:provider==='gmail'?raw.direction:'none',status:provider==='gmail'?(raw.direction==='out'?'sent':'received'):raw.status,subject:String(raw.subject||'').slice(0,300),source:provider==='gmail'?'Gmail via n8n':'Google Calendar via n8n',automated:raw.automated===true,threadId:provider==='gmail'?String(raw.threadId||'').slice(0,250):undefined,updatedAt:raw.updatedAt&&Number.isFinite(Date.parse(raw.updatedAt))?new Date(raw.updatedAt).toISOString():undefined};
}
export function match(event,deals,customers) {
 const ds=deals.filter(d=>emails(d.email).includes(event.address));
 const cs=customers.filter(c=>emails(c.email).includes(event.address));
 if(ds.length>1||cs.length>1) return null;
 if(!ds.length&&!cs.length) return null;
 if(ds.length&&cs.length&&ds[0].customerId&&ds[0].customerId!==cs[0].id) return null;
 return {deal_id:ds[0]?.id?String(ds[0].id):null,customer_id:cs[0]?.id?String(cs[0].id):null};
}
