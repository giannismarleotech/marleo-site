
import {createClient} from 'npm:@supabase/supabase-js@2.108.2';
import {normalize,match} from './core.mjs';
const OWNER='77f6201e-8836-46b8-9c7a-0c118c4db61e';
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const headers={'Access-Control-Allow-Origin':'https://marleo.tech','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
async function checked(q){const r=await q;if(r.error)throw Error('Database operation failed');return r.data;}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({ok:false,error:'POST required'},405);
 try{
 const token=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
 let key=null;
 if(/^hqcontact_[a-f0-9]{64}$/.test(token)){
 key=await checked(db.from('hq_contact_agent_keys').select('id,user_id').eq('token_hash',await hash(token)).eq('user_id',OWNER).is('revoked_at',null).gt('expires_at',new Date().toISOString()).maybeSingle());
 if(!key)return reply({ok:false,error:'Invalid contactagent key'},401);
 } else {const {data,error}=await db.auth.getUser(token);if(error||data?.user?.id!==OWNER)return reply({ok:false,error:'Not authorized'},401);}
 const reader=req.body?.getReader();let size=0,chunks=[];if(reader){while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>200000){await reader.cancel();return reply({ok:false,error:'Body too large'},413);}chunks.push(value);}}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 let b;try{b=JSON.parse(new TextDecoder().decode(bytes));}catch{return reply({ok:false,error:'Invalid JSON'},400);}
 if(key&&!['ingest','report_error'].includes(b.action))return reply({ok:false,error:'Ingest-only key'},403);
 if(b.action==='status'&&!key){
 const keys=await checked(db.from('hq_contact_agent_keys').select('id,label,expires_at,revoked_at,last_used_at').eq('user_id',OWNER).order('created_at',{ascending:false}));
 const runs=await checked(db.from('hq_contact_agent_runs').select('*').eq('user_id',OWNER).order('created_at',{ascending:false}).limit(40));
 return reply({ok:true,keys,runs,endpoint:Deno.env.get('SUPABASE_URL')+'/functions/v1/hq-contact-agent'});
 }
 if(b.action==='create_key'&&!key){
 const keys=await checked(db.from('hq_contact_agent_keys').select('id').eq('user_id',OWNER).is('revoked_at',null).gt('expires_at',new Date().toISOString()));
 if(keys.length>=3)return reply({ok:false,error:'Trek eerst een oude contactsleutel in.'},409);
 const token='hqcontact_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
 await checked(db.from('hq_contact_agent_keys').insert({user_id:OWNER,token_hash:await hash(token)}));
 return reply({ok:true,token});
 }
 if(b.action==='revoke_key'&&!key){await checked(db.from('hq_contact_agent_keys').update({revoked_at:new Date().toISOString()}).eq('id',b.id).eq('user_id',OWNER));return reply({ok:true});}
 if(!['gmail','calendar'].includes(b.provider))return reply({ok:false,error:'Invalid provider'},400);
 if(b.action==='report_error'){await checked(db.from('hq_contact_agent_runs').insert({user_id:OWNER,provider:b.provider,dry_run:b.dryRun!==false,received:0,matched:0,unmatched:0,skipped:0,status:'error',error:'Provider read failed; inspect n8n execution.'}));return reply({ok:true});}
 if(b.action!=='ingest'||!Array.isArray(b.events)||b.events.length>100)return reply({ok:false,error:'Maximum 100 events'},400);
 let events;try{events=b.events.map(e=>normalize(e,b.provider));}catch(e){return reply({ok:false,error:e.message},400);}
 const state=await checked(db.from('crm_state').select('collection,data').eq('user_id',OWNER).in('collection',['deals','customers']));
 const get=c=>{const d=state.find(x=>x.collection===c)?.data;return Array.isArray(d)?d:[];};
 const counts={received:events.length,matched:0,unmatched:0,skipped:0};
 const unique=new Map();
 for(const event of events){if(event.automated&&event.direction==='in'){counts.skipped++;continue;}const m=match(event,get('deals'),get('customers'));if(!m){counts.unmatched++;continue;}counts.matched++;unique.set(event.id,{id:event.id,user_id:OWNER,provider:b.provider,...m,payload:event,updated_at:new Date().toISOString()});}
 const dryRun=b.dryRun!==false;
 if(!dryRun&&unique.size)await checked(db.from('hq_contact_events').upsert([...unique.values()],{onConflict:'id'}));
 await checked(db.from('hq_contact_agent_runs').insert({user_id:OWNER,provider:b.provider,dry_run:dryRun,...counts,status:'success'}));
 if(key)await checked(db.from('hq_contact_agent_keys').update({last_used_at:new Date().toISOString()}).eq('id',key.id));
 return reply({ok:true,dryRun,...counts,stored:dryRun?0:unique.size});
 }catch{return reply({ok:false,error:'Contactagent request failed'},500);}
});
