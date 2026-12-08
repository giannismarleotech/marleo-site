/* Missing search data is not evidence that a company has no website. */
(function(){
 function valid(value){try{var raw=String(value||'').trim();if(!raw||/\s/.test(raw))return '';var u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);return /^https?:$/.test(u.protocol)&&u.hostname.includes('.')&&!u.username&&!u.password?u.href:'';}catch(e){return '';}}
 window.pipelineWebsite=function(d){if(window.MarleoDirectory)return MarleoDirectory.website(d)||MarleoDirectory.website(MarleoDirectory.customer(d)||{});var direct=valid(d.website);if(direct)return direct;var note=/Website:\s*(https?:\/\/[^\s<>]+)/i.exec(d.note||'');if(note&&valid(note[1]))return valid(note[1]);var c=d.customerId&&(window.DATA?.customers||[]).find(function(c){return c.id===d.customerId;});return c?valid(c.website):'';};
 window.pipelineWebsiteLabel=function(d){return pipelineWebsite(d)?'Website geregistreerd · kwaliteit nog te controleren':'Website nog te controleren';};
 window.leadHasWeb=function(d){return !!pipelineWebsite(d);};
 window.leadSituation=function(d){return pipelineWebsite(d)?'ok':'unknown';};
 window.cpWebKind=function(d){return pipelineWebsite(d)?'heeft':'onbekend';};
 if(window.CPWEB){CPWEB['heeft']='Website geregistreerd (kwaliteit onbekend)';CPWEB['onbekend']='Website nog te controleren';}
 window.dealNoSite=function(d){return !pipelineWebsite(d);};
 window.waMsg=function(d){var name=d.naam||d.name||'jullie bedrijf';return 'Dag! Ik ben Giannis van Marleo Tech. We helpen bedrijven met IT-beheer, AI-automatisering, CRM op maat en websites.\n\nIk maak graag kennis met '+name+' om te bekijken welke processen jullie willen verbeteren. Wie is hiervoor de juiste contactpersoon?\n\nGroeten,\nGiannis · Marleo Tech';};
 window.MSG_TPL=function(d){return waMsg(d);};
 window.pipelineWebsiteHTML=function(d){var u=pipelineWebsite(d);return u?'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(new URL(u).hostname)+'</a><span class="sb"> · kwaliteit niet beoordeeld</span>':'<span class="sb">Website nog te controleren</span>';};
 const prior=window.rPipeline;window.rPipeline=function(){var result=prior.apply(this,arguments);var box=main().querySelector('.topbar');if(box&&!main().querySelector('.pipeline-data-note')){var note=document.createElement('p');note.className='hint pipeline-data-note';note.textContent='Een ontbrekende link betekent niet dat het bedrijf geen website heeft. Oude importgegevens zijn niet automatisch geverifieerd. Een bestaande website sluit een kans voor IT, AI of CRM niet uit.';box.after(note);}return result;};
})();
