/* Dashboard figures use the issue date, just like the monthly goal. Payment
   status describes the invoice today, not cash flow on the payment date. */
(function () {
  'use strict';
  const dateBE = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const months = ['Januari','Februari','Maart','April','Mei','Juni',
    'Juli','Augustus','September','Oktober','November','December'];
  const short = ['Jan','Feb','Mrt','Apr','Mei','Jun','Jul','Aug','Sep','Okt','Nov','Dec'];
  const span = {month: 1, quarter: 3, year: 12};
  const excluded = new Set(['concept','draft','geannuleerd','cancelled','canceled','void','vervallen-offerte']);
  const cents = n => Math.round(n * 100);
  const iso = d => d.toISOString().slice(0, 10);
  const date = value => typeof value === 'string' ? value.slice(0, 10) : '';
  const newest = (a, b) => a.date === b.date ? 0 : a.date > b.date ? -1 : 1;
  function byDue(a, b) {
    if (a.due === b.due) return newest(a, b);
    return (a.due || '9999-12-31') < (b.due || '9999-12-31') ? -1 : 1;
  }

  function bounds(period, offset, today) {
    const n = span[period], y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1;
    const first = (Math.floor(m / n) + offset) * n;
    const start = new Date(Date.UTC(y, first, 1));
    const end = new Date(Date.UTC(y, first + n, 0));
    const month = start.getUTCMonth();
    const prefix = n === 12 ? '' : (n === 3 ? 'Q' + (month / 3 + 1) : months[month]) + ' ';
    return {start: iso(start), end: iso(end), label: prefix + start.getUTCFullYear(),
      month, size: n === 1 ? end.getUTCDate() : n};
  }

  // Use the same rule for totals, individual invoice views and customer records.
  // A sent e-mail never establishes a payment.
  function issuedState(iv, gross, due, today) {
    return iv.type === 'creditnota' ? 'creditnota' : iv.status === 'betaald' ? 'betaald'
      : gross <= 0 ? 'nulsaldo' : due && due < today ? 'vervallen' : 'openstaand';
  }
  function paymentState(iv, today = dateBE.format(new Date())) {
    if (!iv) return 'controle';
    if (iv.type === 'offerte' || iv.type === 'quote') return 'offerte';
    if (iv.status === 'concept' || iv.status === 'draft') return 'concept';
    if (excluded.has(iv.status)) return 'geannuleerd';
    if (date(iv.date) > today) return 'gepland';
    if (!Array.isArray(iv.lines) || iv.lines.some(l => !l)) return 'controle';
    const gross = invTot(iv);
    if (!Number.isSafeInteger(cents(invSub(iv))) || !Number.isSafeInteger(cents(gross))) return 'controle';
    return issuedState(iv, gross, date(iv.due), today);
  }
  const paymentLabels = {betaald:'Betaald',openstaand:'Onbetaald',vervallen:'Vervallen',
    concept:'Concept',creditnota:'Creditnota',geannuleerd:'Geannuleerd',gepland:'Gepland',
    nulsaldo:'Nulsaldo',controle:'Controle',offerte:'Offerte'};
  function paymentBadge(state) {
    if (typeof state !== 'string' || !Object.hasOwn(paymentLabels,state)) state = 'controle';
    const hint = state === 'vervallen' ? ' title="Onbetaald en vervallen" aria-label="Onbetaald en vervallen"' : '';
    return '<span class="pp-pill pp-payment" data-state="'+state+'"'+hint+'>'+paymentLabels[state]+'</span>';
  }

  // Keep the PDF's exact line, discount and VAT rounding. A final invoice
  // already contains just the remainder in its lines, never add project.total.
  function issued(data = DATA, today = dateBE.format(new Date())) {
    const names = new Map(), rows = [];
    for (const c of data.customers || []) if (c) names.set(c.id, c.name);
    for (const iv of data.invoices || []) {
      if (!iv || excluded.has(iv.status) || iv.type === 'offerte' || iv.type === 'quote') continue;
      const day = date(iv.date), due = date(iv.due);
      if (day > today || !Array.isArray(iv.lines) || iv.lines.some(l => !l)) continue;
      const sub = invSub(iv), gross = invTot(iv);
      if (!Number.isSafeInteger(cents(sub)) || !Number.isSafeInteger(cents(gross))) continue;
      const credit = iv.type === 'creditnota';
      const status = issuedState(iv, gross, due, today);
      rows.push({iv, id: iv.id, ref: iv.ref || '', customer: names.get(iv.customerId) || '—',
        date: day, due, paidDate: date(iv.paidDate), type: iv.type || 'factuur', status,
        net: cents(credit ? -Math.abs(sub) : sub) / 100, total: credit ? -Math.abs(gross) : gross});
    }
    return rows.sort(newest);
  }

  function summary(rows) {
    let net = 0, gross = 0, paid = 0, open = 0, overdue = 0, credits = 0;
    const paidRows = [], openRows = [], creditRows = [];
    for (const row of rows) {
      const amount = cents(row.total);
      net += cents(row.net);
      gross += amount;
      if (row.status === 'creditnota') {
        creditRows.push(row);
        credits += cents(row.net);
      } else if (row.status === 'betaald') {
        paidRows.push(row);
        paid += amount;
      } else if (amount > 0) {
        openRows.push(row);
        open += amount;
        if (row.status === 'vervallen') overdue += amount;
      }
    }
    openRows.sort(byDue);
    const overdueRows = openRows.filter(r => r.status === 'vervallen');
    return {rows, paidRows, openRows, overdueRows, creditRows, count: rows.length,
      invoiceCount: rows.length - creditRows.length, creditCount: creditRows.length,
      paidCount: paidRows.length, openCount: openRows.length, overdueCount: overdueRows.length,
      revenue: net / 100, gross: gross / 100, vat: (gross - net) / 100, credits: credits / 100,
      paid: paid / 100, open: open / 100, overdue: overdue / 100};
  }

  function hqLedger(period = 'year', offset = 0, data = DATA, now = new Date()) {
    if (![1, 3, 12].includes(span[period]) || !Number.isInteger(offset)) throw Error('Ongeldige periode');
    const today = dateBE.format(now);
    const current = bounds(period, offset, today), prev = bounds(period, offset - 1, today);
    const all = summary(issued(data, today));
    const {start, end, label, size, month} = current;
    const rows = [], values = Array(size).fill(0), last = Array(prev.size).fill(0);
    const daily = period === 'month';
    const index = (day, first) => daily ? Number(day.slice(8)) - 1 : Number(day.slice(5, 7)) - 1 - first;
    let previous = 0;
    for (const row of all.rows) {
      if (row.date >= start && row.date <= end) {
        rows.push(row);
        values[index(row.date, month)] += cents(row.net);
      } else if (row.date >= prev.start && row.date <= prev.end) {
        previous += cents(row.net);
        last[index(row.date, prev.month)] += cents(row.net);
      }
    }
    const trend = values.map((value, i) => ({
      label: daily ? String(i + 1) : short[month + i],
      value: value / 100, previous: (last[i] || 0) / 100,
      future: iso(new Date(Date.UTC(Number(start.slice(0, 4)), month + (daily ? 0 : i), daily ? i + 1 : 1))) > today
    }));
    return {period, offset, label, start, end, today, prevLabel: prev.label, previous: previous / 100,
      ...summary(rows), trend, all};
  }
  // Share the same rules across the existing report and customer screens.
  hqLedger.issued = issued;
  hqLedger.paymentState = paymentState;
  hqLedger.paymentBadge = paymentBadge;
  hqLedger.summary = summary;
  hqLedger.totals = function (data = DATA) {
    const all = summary(issued(data));
    const exp = (data.expenses || []).reduce((s, e) => s + Number(e.amount || 0), 0);
    return {inv:all.gross, paid:all.paid, open:all.open, overdue:all.overdue,
      cntOpen:all.openCount, cntOverdue:all.overdueCount, exp};
  };
  // One source of dates and cent-level amounts for overview, chart, reports
  // and every detail row. Never substitute issue date for a missing payment date.
  function insights(period='year',offset=0,data=DATA,now=new Date()) {
    const ledger=hqLedger(period,offset,data,now);
    const {today,all,start,end,trend}=ledger, prev=bounds(period,offset-1,today);
    const month=Number(start.slice(5,7))-1, daily=period==='month';
    const ix=(d,first)=>daily?Number(d.slice(8,10))-1:Number(d.slice(5,7))-1-first;
    const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d<=today;
    const names=new Map((data.customers||[]).filter(Boolean).map(c=>[c.id,c.name]));
    const out={},invoices=(data.invoices||[]).filter(Boolean);
    const linked=new Set(invoices.flatMap(i=>[i.quoteId,i.sourceOfferId]).filter(Boolean));
    const series=(key,label,unit,note)=>{
      out[key]={key,label,unit,note,current:[],prior:[],total:0,previous:0,trend:trend.map(r=>({...r,value:0,previous:0}))};
    };
    series('revenue','Omzet','excl. btw','Op factuurdatum, na aftrek van creditnota’s.');
    series('billed','Gefactureerd','incl. btw','Facturen min creditnota’s op factuurdatum. Concepten tellen niet mee.');
    series('received','Ontvangen','incl. btw','Betaalde facturen op betaaldatum, ook als de factuur ouder is.');
    series('offers','Offertewaarde','excl. btw','Op offertedatum. Concepten, afgewezen, geannuleerde, als vervallen gemarkeerde en omgezette offertes tellen niet mee.');
    series('cost','Uitgaven','excl. btw','Geregistreerde uitgaven op uitgavedatum.');
    series('result','Resultaat','excl. btw','Omzet min de geregistreerde uitgaven, vóór belastingen. Alleen ingevoerde kosten tellen mee.');
    series('vat','Btw op verkoop','btw','Btw op uitgaande facturen min die op creditnota’s. Inkoop-btw is hier nog niet afgetrokken.');
    series('credits','Creditnota’s','excl. btw','Deze bedragen zijn al van de omzet afgetrokken.');
    series('open','Openstaand','incl. btw','Nu onbetaald, gegroepeerd op factuurdatum, inclusief vervallen facturen.');
    series('late','Vervallen','incl. btw','Nog open na de vervaldatum, gegroepeerd op factuurdatum.');
    series('paid','Betaald','incl. btw','Betaalde facturen gegroepeerd op factuurdatum.');
    series('customers','Klanten','met factuur','Unieke klanten met een uitgereikte factuur. De bedragen zijn hun omzet in deze periode, exclusief btw.');
    function add(key,row,amount,day=row.date,kind='invoice'){
      if(!valid(day)||day<prev.start||day>end||!Number.isSafeInteger(amount))return;
      const m=out[key], current=day>=start, bucket=ix(day,current?month:prev.month);
      if(bucket<0||bucket>=(current?trend.length:prev.size))return;
      const arr=current?m.current:m.prior;
      arr.push({row,amount:amount/100,day,kind,bucket});
      m[current?'total':'previous']+=amount;
      // Months can differ in length. Keep extra dates in the comparison total.
      if(m.trend[bucket])m.trend[bucket][current?'value':'previous']+=amount;
    }
    let missing=0;
    for(const r of all.rows){
      const net=cents(r.net),gross=cents(r.total);
      add('revenue',r,net);add('billed',r,gross);add('result',r,net);
      add('vat',r,gross-net);
      if(r.status==='creditnota')add('credits',r,net);
      else if(r.status==='betaald'){
        add('paid',r,gross);
        if(valid(r.paidDate))add('received',r,gross,r.paidDate);
        else missing++;
      }else if(gross>0){add('open',r,gross);if(r.status==='vervallen')add('late',r,gross);}
    }
    if(missing)out.received.note+=' Zonder geldige betaaldatum over alle jaren: '+missing+'.';
    for(const iv of invoices){
      if(iv.type!=='offerte'||!Array.isArray(iv.lines)||iv.lines.some(l=>!l)||iv.convertedInvoiceId||linked.has(iv.id)||excluded.has(iv.status)||
         ['geweigerd','afgewezen','vervallen','rejected','declined','omgezet'].includes(iv.status))continue;
      add('offers',{id:iv.id,ref:iv.ref,customer:names.get(iv.customerId)||'—',status:iv.signed?'getekend':iv.status},cents(invSub(iv)),date(iv.date),'quote');
    }
    for(const e of data.expenses||[]){
      if(!e)continue;
      const amount=cents(Number(e.amount)),row={id:e.id,customer:e.supplier||'Uitgave',ref:e.desc||e.cat||e.category||'Uitgave'};
      add('cost',row,amount,date(e.date),'expense');add('result',row,-amount,date(e.date),'expense');
    }
    for(const m of Object.values(out)){
      for(const rows of [m.current,m.prior])rows.sort((a,b)=>a.day===b.day?0:a.day>b.day?-1:1);
      m.total/=100;m.previous/=100;
      for(const r of m.trend){r.value/=100;r.previous/=100;}
    }
    for(const part of ['current','prior']){
      const groups=new Map(), tag=part==='current'?'value':'previous';
      for(const entry of out.revenue[part]){
        const {row,amount,bucket}=entry,id=row.iv.customerId;
        if(!id||!names.has(id))continue;
        if(!groups.has(id))groups.set(id,{id,net:0,periods:new Set(),count:0});
        const g=groups.get(id);g.net+=cents(amount);
        if(row.status!=='creditnota'){g.periods.add(bucket);g.count++;}
      }
      const c=out.customers;
      for(const {id,count,net,periods} of groups.values()){
        if(!count)continue;
        c[part].push({kind:'customer',row:{id,customer:names.get(id),ref:count+(count===1?' factuur':' facturen')},amount:net/100});
        for(const i of periods)if(c.trend[i])c.trend[i][tag]++;
      }
      c[part].sort((a,b)=>b.amount-a.amount);
      c[part==='current'?'total':'previous']=c[part].length;
    }
    return {...ledger,metrics:out};
  }
  hqLedger.insights=insights;

  globalThis.hqLedger = hqLedger;
})();
