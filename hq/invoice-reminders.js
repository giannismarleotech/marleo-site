/* Invoice reminders: explicit review, send acknowledgement, then audit history. */
(function () {
  'use strict';
  let active = null, sending = false;
  const emailOK = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
  window.canRemindInvoice = iv => !!iv && !['offerte','creditnota'].includes(iv.type) &&
    !['concept','betaald','geannuleerd','vervallen-offerte'].includes(iv.status) && invTot(iv) > 0;
  const find = id => DATA.invoices.find(iv => iv.id === id);
  const labels = {friendly:'Vriendelijke herinnering', late:'Vervallen factuur', urgent:'Dringend betalingsverzoek', final:'Laatste verzoek vóór incasso'};
  const el = key => document.getElementById('ir-'+key);
  const day = date => Date.parse(date+'T00:00:00Z') / 86400000;
  const daysLate = iv => day(today()) - day(iv.due);
  function suggested(iv) {
    const days = daysLate(iv);
    if (days >= 30) return 'urgent';
    return days > 0 ? 'late' : 'friendly';
  }
  function message(iv, stage, fee, deadline, notice=0) {
    const c=customer(iv.customerId)||{}, co=coCfg(), en=iv.lang==='en';
    const titles=en?{friendly:'Friendly reminder',late:'Overdue invoice',urgent:'Urgent payment request',final:'Final request before collection'}:labels;
    const past=daysLate(iv)>0, total=invTot(iv);
    const paragraphs=[
      (en?'Dear ':'Beste ')+(c.contact||c.name||(en?'customer':'klant'))+',',
      (en?'Invoice ':'Factuur ')+iv.ref+(en?' has an outstanding balance of ':' heeft een openstaand saldo van ')+money(total)+'.'+(iv.due?' '+(en?'Due date':'Vervaldatum')+': '+fmtD(iv.due)+'.':'')
    ];
    if (stage==='late' && past) paragraphs.push(en?'The payment term has passed. Please arrange payment.':'De betalingstermijn is verstreken. Wil je de betaling in orde brengen?');
    if (stage==='late') {
      const details=(iv.lines||[]).map(l=>l.d).filter(Boolean).join(', ');
      paragraphs.push([co.legal||co.name,co.vat,details].filter(Boolean).join(' · '));
      const until=fmtD(new Date((day(today())+14)*86400000).toISOString().slice(0,10));
      paragraphs.push(en?'This reminder is free. Please pay by '+until+'.':'Deze herinnering is gratis. Je hebt tot en met '+until+' om te betalen.');
      if(notice>0) paragraphs.push(en?'After that date the contractual fixed compensation of '+money(notice)+' may become payable.':'Bij uitblijven van betaling na die datum kan de contractueel bedongen forfaitaire vergoeding van '+money(notice)+' verschuldigd worden.');
    }
    if (stage==='urgent') paragraphs.push(en?'Please give this invoice priority and confirm when we can expect payment.':'We vragen je deze factuur met voorrang te betalen en ons de betaaldatum te bevestigen.');
    if (fee>0) paragraphs.push((en?'Fixed compensation: ':'Forfaitaire vergoeding: ')+money(fee)+'. '+(en?'Total payable: ':'Totaal te betalen: ')+money(total+fee)+'.');
    if (stage==='final') paragraphs.push((en?'Please pay by ':'Gelieve uiterlijk op ')+fmtD(deadline)+(en?'. If payment remains outstanding after that date, we may refer the file to a collection agency.':' te betalen. Als de betaling daarna uitblijft, kunnen we het dossier aan een incassobureau overmaken.'));
    paragraphs.push((en?'Please use ':'Gebruik ')+(co.iban?(en?'account ':'rekening ')+co.iban+(en?' and ': ' en '):'')+(en?'payment reference ':'betalingsmededeling ')+iv.ref+'.',
      en?'If possible, please use an instant bank transfer. The reference helps us match your payment to the invoice automatically.'+(iv.type==='voorschot'?' That helps us get started on your project promptly.':''):
        'Betaal bij voorkeur via een instantoverschrijving. Met de juiste mededeling kan ons systeem je betaling snel en automatisch aan de factuur koppelen.'+(iv.type==='voorschot'?' Dan kunnen we vlot met je opdracht starten.':''),
      en?'Already paid or have a question about the invoice? Please reply to this email.':'Heb je al betaald of heb je een vraag over de factuur? Laat het ons gerust weten door op deze mail te antwoorden.',
      (en?'Kind regards,':'Met vriendelijke groeten,')+'\nGiannis Baert\nMarleo');
    return {subject:titles[stage]+' · '+iv.ref,text:paragraphs.join('\n\n')};
  }
  function feeLimit(amount) {
    const limit=amount<=150?20:amount<=500?30+(amount-150)*0.10:Math.min(2000,65+(amount-500)*0.05);
    return Math.floor(limit*100+1e-7)/100;
  }
  function options(iv) {
    const stage=el('stage').value, escalated=['urgent','final'].includes(stage);
    const fee=escalated?Number(el('fee').value):0, deadline=el('deadline').value;
    if (stage!=='friendly' && !(daysLate(iv)>0)) throw Error('Kies een vriendelijke herinnering zolang de factuur niet vervallen is.');
    if (stage==='final' && !(day(deadline)>day(today()))) throw Error('Kies een toekomstige uiterste betaaldatum.');
    if (!Number.isFinite(fee)||fee<0||Math.abs(fee*100-Math.round(fee*100))>0.000001) throw Error('Vul een geldig bedrag in tot op de cent.');
    if (fee && !el('terms').checked) throw Error('Bevestig dat het bedrag volgens de overeengekomen voorwaarden verschuldigd is.');
    if (fee && el('party').value!=='business') {
      const first=day(el('first').value);
      if (!(first>day(iv.due) && day(today())-first>=15)) throw Error('Controleer de verzenddatum van de eerste gratis herinnering en de wachttermijn van 14 kalenderdagen.');
      if (fee>feeLimit(invTot(iv))) throw Error('De maximale forfaitaire vergoeding voor dit saldo is '+money(feeLimit(invTot(iv)))+'.');
    }
    const notice=stage==='late'?Number(el('notice').value):0;
    if (!Number.isFinite(notice)||notice<0||notice>feeLimit(invTot(iv))||Math.abs(notice*100-Math.round(notice*100))>1e-6) throw Error('Controleer de aangekondigde vergoeding en het wettelijke maximum.');
    if (notice && (!(iv.lines||[]).some(l=>l.d)||!coCfg().vat||!(coCfg().legal||coCfg().name))) throw Error('Vul de bedrijfsnaam, het ondernemingsnummer en de factuuromschrijving in.');
    return {stage,fee,deadline:stage==='final'?deadline:null,notice};
  }
  window.remindMail = function (id) {
    if (sending) return;
    const iv = find(id);
    if (!canRemindInvoice(iv)) return toast('Alleen openstaande facturen kunnen een betalingsherinnering krijgen.', true);
    const c=customer(iv.customerId)||{}, stage=suggested(iv);
    const draft=message(iv,stage,0,'');
    const {subject,text}=draft;
    active = id;
    openM('Betalingsherinnering · '+iv.ref,
      '<div class="fgroup"><label for="ir-stage">Soort herinnering</label><select id="ir-stage">'+Object.entries(labels).map(([key,label])=>'<option value="'+key+'" '+(key===stage?'selected ':'')+(key!=='friendly' && !(daysLate(iv)>0)?'disabled':'')+'>'+label+'</option>').join('')+'</select></div>'+
      '<label id="ir-noticebox" hidden>Contractueel voorziene vergoeding bij latere niet-betaling (€). Deze eerste herinnering blijft gratis.<input id="ir-notice" type="number" min="0" step="0.01" value="0"></label>'+
      '<div id="ir-end" hidden class="fgroup"><label for="ir-deadline">Uiterste betaaldatum vóór mogelijke incasso</label><input type="date" id="ir-deadline"></div>'+
      '<div id="ir-costs" hidden><div class="fgroup"><label for="ir-fee">Eenmalige forfaitaire vergoeding (€)</label><input id="ir-fee" type="number" min="0" step="0.01" value="0"></div>'+
      '<div id="ir-proof" hidden><label for="ir-party">De klant handelt als</label><select id="ir-party"><option value="consumer">Particulier</option><option value="business">Onderneming (beroepsmatige aankoop)</option></select>'+
      '<label id="ir-firstbox">Verzenddatum eerste gratis e-mail met alle wettelijke vermeldingen en aangekondigde vergoeding<input id="ir-first" type="date"></label>'+
      '<label><input type="checkbox" id="ir-terms"> Ik heb de voorwaarden, het openstaande saldo en de eerdere correspondentie gecontroleerd. Dit bedrag is verschuldigd.</label></div></div>'+
      '<div class="fgroup"><label for="ir-to">E-mailadres klant</label><input id="ir-to" type="email" value="'+esc(c.email || '')+'" placeholder="klant@bedrijf.be"></div>'+
      (!emailOK(c.email)?'<p class="hint">Er ontbreekt een geldig e-mailadres. Vul het hieronder in voordat je verstuurt.</p>':'')+
      '<div class="fgroup"><label for="ir-subject">Onderwerp</label><input id="ir-subject" value="'+esc(subject)+'"></div>'+
      '<div class="fgroup"><label for="ir-text">Bericht</label><textarea id="ir-text" style="min-height:260px;width:100%;box-sizing:border-box">'+esc(text)+'</textarea></div>'+
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="ir-pdf" checked> Factuur als PDF bijvoegen</label>'+
      '<p class="hint" id="ir-status" role="status"></p>'+
      '<h4>Verzonden herinneringen</h4>'+((iv.reminderHistory || []).length ? '<ul>'+iv.reminderHistory.map(r=>'<li>'+esc(new Date(r.at).toLocaleString('nl-BE'))+' · '+esc(r.to)+' · '+esc(r.subject||'Betalingsherinnering')+(r.fee?' · '+esc(money(r.fee)):'')+'</li>').join('')+'</ul>' : '<p class="hint">Nog geen bevestigde verzending geregistreerd.</p>'),
      '<button class="btn subtle" id="ir-back" type="button">Terug naar factuur</button><button class="btn" id="ir-send" type="button">Herinnering versturen</button>', true);
    function refresh() {
      const kind=el('stage').value, costs=['urgent','final'].includes(kind);
      const fee=costs?Number(el('fee').value)||0:0;
      el('noticebox').hidden=kind!=='late'; el('costs').hidden=!costs; el('proof').hidden=!fee;
      el('firstbox').hidden=el('party').value==='business'; el('end').hidden=kind!=='final';
      const next=message(iv,kind,fee,el('deadline').value,Number(el('notice').value)||0);
      el('subject').value=next.subject; el('text').value=next.text;
    }
    el('deadline').value=new Date((day(today())+14)*86400000).toISOString().slice(0,10);
    const prior=(iv.reminderHistory||[]).find(r=>r.stage==='late' && r.notice>0);
    if(prior) el('first').value=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels'}).format(new Date(prior.at));
    for(const key of ['stage','fee','deadline','notice']) el(key).oninput=refresh;
    el('party').onchange=()=>{el('firstbox').hidden=el('party').value==='business';el('terms').checked=false;};
    refresh();
    document.getElementById('ir-back').onclick = () => { if (!sending) vInvoice(id); };
    document.getElementById('ir-send').onclick = send;
  };
  async function send() {
    if (sending) return;
    const id=active, iv=find(id), el=key=>document.getElementById('ir-'+key);
    if (!canRemindInvoice(iv)) return toast('Deze factuur staat niet meer open.',true);
    const to=el('to').value.trim(), subject=el('subject').value.trim(), text=el('text').value.trim();
    if (!emailOK(to) || !subject || !text) return toast('Vul een geldig e-mailadres, onderwerp en bericht in.',true);
    let settings;
    try { settings=options(iv); } catch(error) {return toast(error.message,true);}
    const evidence=settings.fee?{party:el('party').value,first:el('party').value==='consumer'?el('first').value:null}:{};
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
        (current.reminderHistory=current.reminderHistory||[]).push({at,to,subject,text,...settings,...evidence});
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
