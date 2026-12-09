import './europe-prospects.js?v=20261209-sectors-pending';
window.lfSearch=async function(){
  var c=lfCfg();var q=document.getElementById('lf_q').value.trim(),loc=document.getElementById('lf_loc').value.trim(),n=parseInt(document.getElementById('lf_n').value)||20;
  if(!q||!loc){toast('Vul wat en waar in',true);return}
  if(!c.apiKey){toast('Vul eerst je Google Places API-key in bij Instellingen',true);return}
  c.lastQ=q;c.lastLoc=loc;saveData();LEADS=[];LEADS_BUSY=true;rLeads();
  try{
    var fr=await sb.functions.invoke('leadfinder',{body:{query:q,location:loc+', '+window.MarleoEurope.countries[window.MarleoSearchCountry||'BE'],max:n,apiKey:c.apiKey,mode:LFMODE,countryCode:window.MarleoSearchCountry||'BE'}});
    if(fr.error){var msg=fr.error.message||'fout';try{var ctx=await fr.error.context.json();if(ctx&&ctx.error)msg=ctx.error}catch(x){}throw new Error(msg)}
    var j=fr.data||{};if(j.error)throw new Error(j.error);
var list=(Array.isArray(j)?j:(j.leads||j.results||[])).slice(0,n);
    LEADS=list.map(function(x){return {naam:x.naam||x.name||'',adres:x.adres||x.address||'',tel:x.tel||x.phone||'',website:x.website||'',rating:x.rating||'',reviews:x.reviews||0,score:parseInt(x.score)||0,flags:x.flags||[],info:x.info||{},maps:x.maps||'',siteSource:x.siteSource||'',cat:q,plaats:loc,mode:LFMODE}})
      .sort(function(a,b){return b.score-a.score});
    logAct('Leadfinder: '+LEADS.length+' resultaten voor "'+q+' '+loc+'"');
    toast('\u2705 '+LEADS.length+' bedrijven gevonden');
  }catch(e){toast('Leadfinder-fout: '+e.message,true)}
  LEADS_BUSY=false;rLeads();
}
;
window.lfCopyPitch=function(i){const l=LEADS[i];if(!l)return;const txt=window.MarleoEurope.languageFor(l)==='en'?window.MarleoEurope.englishDraft(l,'short'):l.mode==='it'?itPitch(l):waMsg(l);navigator.clipboard.writeText(txt).then(()=>toast('Pitch gekopieerd')).catch(()=>toast('Selecteer de tekst in Pitch & belscript.',true));};
window.lfWa=async function(i){const l=LEADS[i];if(!l?.tel)return;const txt=window.MarleoEurope.languageFor(l)==='en'?window.MarleoEurope.englishDraft(l,'short'):waMsg(l);window.open('https://wa.me/'+telDigits(l.tel)+'?text='+encodeURIComponent(txt),'_blank','noopener');let d=DATA.deals.find(d=>d.naam===l.naam);if(!d&&!lfIsKnown(l)){await lfAdd(i,true);d=DATA.deals.find(d=>d.naam===l.naam);}if(d)window.MarleoContacts?.pending(d,'whatsapp',txt);};
