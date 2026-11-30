/* Invoice reminders: explicit review, send acknowledgement, then audit history. */
(function () {
  'use strict';
  let active = null, sending = false;
  const emailOK = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
  window.canRemindInvoice = iv => !!iv && !['offerte','creditnota'].includes(iv.type) &&
    !['concept','betaald','geannuleerd','vervallen-offerte'].includes(iv.status) && invTot(iv) > 0;
  const find = id => DATA.invoices.find(iv => iv.id === id);
  window.remindMail = function (id) {
    if (sending) return;
    const iv = find(id);
    if (!canRemindInvoice(iv)) return toast('Alleen openstaande facturen kunnen een betalingsherinnering krijgen.', true);
    const c = customer(iv.customerId) || {}, co = coCfg(), english = iv.lang === 'en';
    const subject = (english ? 'Payment reminder: invoice ' : 'Betalingsherinnering: factuur ') + iv.ref;
    const text = english ? 'Dear '+(c.contact || c.name || 'customer')+',\n\nOur records show that invoice '+iv.ref+' for '+money(invTot(iv))+' remains outstanding.'+(iv.due?' The due date is '+fmtD(iv.due)+'.':'')+'\n\nPlease transfer the outstanding amount to '+co.iban+' with reference '+iv.ref+'.\n\nIf you have already paid, please disregard this reminder. Any questions? Simply reply to this email.\n\nKind regards,\nGiannis Baert\nMarleo' :
      'Beste '+(c.contact || c.name || 'klant')+',\n\nVolgens onze administratie staat factuur '+iv.ref+' van '+money(invTot(iv))+' nog open.'+(iv.due?' De vervaldatum is '+fmtD(iv.due)+'.':'')+'\n\nWil je het openstaande bedrag overmaken op '+co.iban+' met mededeling '+iv.ref+'?\n\nHeb je ondertussen betaald? Dan mag je deze herinnering negeren. Bij vragen mag je gewoon op deze mail antwoorden.\n\nMet vriendelijke groeten,\nGiannis Baert\nMarleo';
    active = id;
    openM('Betalingsherinnering · '+iv.ref,
      '<p class="hint">Controleer de betaling en het bericht voordat je verstuurt. Er worden geen extra kosten toegevoegd.</p>'+
      '<div class="fgroup"><label for="ir-to">E-mailadres klant</label><input id="ir-to" type="email" value="'+esc(c.email || '')+'" placeholder="klant@bedrijf.be"></div>'+
      (!emailOK(c.email)?'<p class="hint">Er ontbreekt een geldig e-mailadres. Vul het hieronder in voordat je verstuurt.</p>':'')+
      '<div class="fgroup"><label for="ir-subject">Onderwerp</label><input id="ir-subject" value="'+esc(subject)+'"></div>'+
      '<div class="fgroup"><label for="ir-text">Bericht</label><textarea id="ir-text" style="min-height:260px;width:100%;box-sizing:border-box">'+esc(text)+'</textarea></div>'+
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="ir-pdf" checked> Factuur als PDF bijvoegen</label>'+
      '<p class="hint" id="ir-status" role="status"></p>'+
      '<h4>Verzonden herinneringen</h4>'+((iv.reminderHistory || []).length ? '<ul>'+iv.reminderHistory.map(r=>'<li>'+esc(new Date(r.at).toLocaleString('nl-BE'))+' · '+esc(r.to)+'</li>').join('')+'</ul>' : '<p class="hint">Nog geen bevestigde verzending geregistreerd.</p>'),
      '<button class="btn subtle" id="ir-back" type="button">Terug naar factuur</button><button class="btn" id="ir-send" type="button">Herinnering versturen</button>', true);
    document.getElementById('ir-back').onclick = () => { if (!sending) vInvoice(id); };
    document.getElementById('ir-send').onclick = send;
  };
  async function send() {
    if (sending) return;
    const id=active, iv=find(id), el=key=>document.getElementById('ir-'+key);
    if (!canRemindInvoice(iv)) return toast('Deze factuur staat niet meer open.',true);
    const to=el('to').value.trim(), subject=el('subject').value.trim(), text=el('text').value.trim();
    if (!emailOK(to) || !subject || !text) return toast('Vul een geldig e-mailadres, onderwerp en bericht in.',true);
    const button=el('send'), status=el('status'), pdf=el('pdf').checked;
    sending=true;button.disabled=true;button.textContent='Versturen…';status.textContent='';
    try {
      if (typeof mxSrvCheck === 'function' && !MXSRV.ready) await mxSrvCheck();
      const server=typeof MXSRV!=='undefined' && MXSRV.ready;
      if (!server && !(typeof gConnected==='function' && gConnected())) throw new Error('Koppel eerst je e-mail bij Instellingen.');
      let attach;
      if (pdf) {
        await new Promise((resolve,reject)=>{loadJsPDF(()=>{try {const p=buildInvPdf(iv,true);attach={name:p.name,b64:p.b64,type:'application/pdf'};resolve();} catch(e){reject(e);}});});
      }
      if (!canRemindInvoice(find(id))) throw new Error('Deze factuur staat niet meer open.');
      await gmSend({to,subject,text,attach,from:server?'info':undefined,noSig:true});
      const current=find(id);
      if(current){
        const at=new Date().toISOString();
        (current.reminderHistory=current.reminderHistory||[]).push({at,to,subject});
        (current.log=current.log||[]).push({t:Date.now(),txt:'Betalingsherinnering verstuurd naar '+to});
        current.reminded=today();saveData();
      }
      logAct('Betalingsherinnering '+iv.ref+' verstuurd naar '+to);
      toast('Betalingsherinnering verstuurd naar '+to);
      if(active===id && document.getElementById('ir-send')===button) vInvoice(id);
    } catch(error) {
      status.textContent='Niet verstuurd: '+error.message;
      toast('Herinnering niet verstuurd: '+error.message,true);
    } finally {sending=false;button.disabled=false;button.textContent='Herinnering versturen';}
  }
})();
