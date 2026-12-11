
import {createClient} from 'npm:@supabase/supabase-js@2.108.2';
import {OWNER,normalize,existingMatch,norm,hash} from './core.mjs';
const url=Deno.env.get('SUPABASE_URL')!;
const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const cors={'Access-Control-Allow-Origin':'https://marleo.tech','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
function check(r:any){if(r.error)throw Error('DATABASE_ERROR');return r.data;}
async function body(req:Request){const reader=req.body?.getReader();if(!reader)throw Error('EMPTY_BODY');const chunks=[];let size=0;for(;;){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>100000){await reader.cancel();throw Error('BODY_TOO_LARGE');}chunks.push(r.value);}const all=new Uint8Array(size);let off=0;for(const c of chunks){all.set(c,off);off+=c.length;}return JSON.parse(new TextDecoder().decode(all));}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return reply({ok:false,error:'Gebruik POST.'},405);
 try{
 const token=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
 let owner=false,key:any=null;
 if(/^hqimp_[a-f0-9]{64}$/.test(token)){
  key=check(await db.from('hq_import_keys').select('id,user_id').eq('token_hash',await hash(token)).eq('user_id',OWNER).is('revoked_at',null).gt('expires_at',new Date().toISOString()).maybeSingle());
  if(!key)return reply({ok:false,error:'Ongeldige of verlopen importsleutel.'},401);
 }else{
  const {data,error}=await db.auth.getUser(token);
  if(error||data.user?.id!==OWNER)return reply({ok:false,error:'Meld je aan als HQ-beheerder.'},401);
  owner=true;
 }
 const b=await body(req);
 if(owner&&b.action==='status'){
  const keys=check(await db.from('hq_import_keys').select('id,label,created_at,expires_at,revoked_at,last_used_at').eq('user_id',OWNER).order('created_at',{ascending:false}));
  return reply({ok:true,keys,endpoint:url+'/functions/v1/hq-n8n-import',tavilyConfigured:!!Deno.env.get('TAVILY_API_KEY')});
 }
 if(owner&&b.action==='create_key'){
  const active=await db.from('hq_import_keys').select('id',{count:'exact',head:true}).eq('user_id',OWNER).is('revoked_at',null).gt('expires_at',new Date().toISOString());
  if(active.error)throw Error('DATABASE_ERROR');if((active.count||0)>=3)return reply({ok:false,error:'Trek eerst een bestaande importsleutel in.'},409);
  const bytes=crypto.getRandomValues(new Uint8Array(32));const secret='hqimp_'+[...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');
  const inserted=check(await db.from('hq_import_keys').insert({user_id:OWNER,token_hash:await hash(secret),label:'n8n prospectimport'}).select('id,expires_at').single());
  return reply({ok:true,...inserted,token:secret});
 }
 if(owner&&b.action==='revoke_key'){
  if(!/^[a-f0-9-]{36}$/.test(b.id))return reply({ok:false,error:'Ongeldige sleutel.'},400);
  check(await db.from('hq_import_keys').update({revoked_at:new Date().toISOString()}).eq('id',b.id).eq('user_id',OWNER));
  return reply({ok:true});
 }
 if(owner&&b.action==='list'){
  const offset=Math.max(0,Math.min(100000,Number(b.offset)||0));
  const rows=check(await db.from('hq_import_candidates').select('*').eq('user_id',OWNER).order('created_at',{ascending:false}).range(offset,offset+99));
  return reply({ok:true,rows});
 }
 if(b.action&&b.action!=='import')return reply({ok:false,error:'Deze sleutel mag alleen prospects aanleveren.'},403);
 const raw=Array.isArray(b.records)?b.records:[b.hqPayload||b];
 if(!raw.length||raw.length>50)return reply({ok:false,error:'Lever 1 tot 50 bedrijven per aanvraag aan.'},400);
 const rows=raw.map(normalize);
 const collections=check(await db.from('crm_state').select('collection,data').eq('user_id',OWNER).in('collection',['customers','clients','deals','agentWorkspaces']));
 for(const c of rows){
  const match=existingMatch(c,collections);
  if(match){c.status=match.customer?'existing_customer':'existing_prospect';c.match_record_id=match.id;c.reasons=[match.customer?'Mogelijke match met bestaande klant — niet opnieuw benaderen.':'Mogelijke match met bestaand prospectdossier — controleer het bestaande dossier.',...c.reasons];}
  c.user_id=OWNER;c.fingerprint=await hash(norm(c.company_name)+'|'+norm(c.address||c.phone||c.website||c.sources[0]));
 }
 if(b.dryRun!==false)return reply({ok:true,dryRun:true,validated:rows.length,written:0});
 const unique=[...new Map(rows.map(c=>[c.fingerprint,c])).values()];
 const saved=check(await db.from('hq_import_candidates').upsert(unique,{onConflict:'user_id,fingerprint',ignoreDuplicates:true}).select('id'));
 if(key)check(await db.from('hq_import_keys').update({last_used_at:new Date().toISOString()}).eq('id',key.id));
 return reply({ok:true,dryRun:false,received:rows.length,created:saved.length,alreadyPresent:rows.length-saved.length});
 }catch(e){const code=String(e?.message||'');return reply({ok:false,error:code==='DATABASE_ERROR'?'Opslaan is mislukt. Probeer later opnieuw.':code==='BODY_TOO_LARGE'?'Aanvraag te groot.':code==='EMPTY_BODY'?'Aanvraag ontbreekt.':e instanceof SyntaxError?'Ongeldige JSON.':code.slice(0,180)||'Aanvraag kon niet worden verwerkt.'},code==='DATABASE_ERROR'?503:400);}
});
