export function mount(root,sb,en=false,admin=false){
 const t=(nl,eng)=>en?eng:nl;
 const wrap=document.createElement('section');wrap.className=admin?'panelbox':'card';wrap.style.cssText='margin:16px 0;padding:16px;min-width:0;max-width:100%;box-sizing:border-box';
 const el=(p,tag,txt,css='')=>{let e=document.createElement(tag);e.textContent=txt;e.style.cssText=css;p.append(e);return e};
 let top=el(wrap,'div','','display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px');
 let title=el(top,'h2',t('Mijn websites','My websites'),'font-size:19px;margin:0 auto 0 0');
 let search=admin?el(top,'input','','max-width:180px;padding:9px'):null;
 if(search){search.placeholder='Zoek domein';search.setAttribute('aria-label','Zoek domein');search.oninput=draw}
 let period=el(top,'select','','padding:9px;width:auto');period.setAttribute('aria-label',t('Periode','Period'));
 for(let d of [1,7,30,90])el(period,'option',d===1?'24 '+t('uur','hours'):d+t(' dagen',' days')).value=d;
 period.value=30;period.onchange=read;
 let refresh=el(top,'button',t('Vernieuwen','Refresh'),'padding:9px;width:auto');refresh.className='quiet';refresh.onclick=read;
 let output=el(wrap,'div','','max-height:490px;overflow:auto;overscroll-behavior:auto');output.setAttribute('aria-live','polite');
 el(wrap,'p',t('Bereikbaarheid = aandeel controles met HTTP 200–399. Tijd = gemiddelde responstijd daarvan. Bezoekers zijn schattingen. Geen bezoekmeting betekent dat er geen paginaweergaven zijn geregistreerd.','Availability is the share of checks with HTTP 200–399. Time is their average response time. Visitors are estimates. No traffic data means no recorded page views.'),'font-size:13px;line-height:1.55;margin:12px 0 0');
 root.append(wrap);let rows=null,seq=0;
 function draw(){
 if(!rows)return;
 output.replaceChildren();
 let list=rows.filter(r=>!search||r.host.includes(search.value.trim().toLowerCase()));
 title.textContent=t('Mijn websites','My websites')+' · '+rows.length;
 if(!list.length){output.textContent=rows.length?'Geen resultaten':t('Nog geen website gekoppeld aan dit account.','No website linked to this account yet.');return}
 for(let r of list){
 let card=el(output,'article','','border-top:1px solid #8886;padding:14px 0;line-height:1.45');
 el(card,'strong',r.host,'overflow-wrap:anywhere;font-size:16px');
 let grid=el(card,'div','','display:grid;grid-template-columns:repeat(auto-fit,minmax(min(114px,100%),1fr));gap:10px;margin:10px 0');
 function metric(name,v){let x=el(grid,'div','');el(x,'div',name,'font-size:13px');el(x,'b',v,'font-size:17px')}
 metric(t('Bereikbaar','Available'),r.checks?(100*r.healthy/r.checks).toLocaleString(en?'en':'nl-BE',{maximumFractionDigits:2})+'%':'—');
 metric(t('Controles','Checks'),r.checks??'—');metric(t('Reactietijd','Response'),r.ms==null?'—':r.ms+' ms');
 if(r.views){metric(t('Bezoekers','Visitors'),r.visitors||'—');metric(t('Weergaven','Views'),r.views);metric(t('Acties','Actions'),r.actions)}
 else el(card,'div',t('Geen bezoekmeting in deze periode','No traffic data in this period'),'font-weight:600;font-size:14px');
 el(card,'div',r.last_check?t('Laatste controle ','Last check ')+new Date(r.last_check).toLocaleString(en?'en-GB':'nl-BE',{dateStyle:'short',timeStyle:'short'})+' · '+(r.latest?'HTTP '+r.latest:t('geen antwoord','no response')):t('Geen controles','No checks'),'margin-top:5px;font-size:13px')
 }}
 async function read(){let token=++seq;rows=null;output.textContent=t('Laden…','Loading…');try{
 let {data,error}=await sb.rpc('marleo_web_overview',{days:Number(period.value)});
 if(token!==seq||!wrap.isConnected)return;if(error||!Array.isArray(data))throw Error();rows=data;draw()
 }catch{if(token===seq)output.textContent=t('Statistieken tijdelijk niet beschikbaar. Probeer opnieuw.','Statistics unavailable. Please retry.')}}
 read()
}