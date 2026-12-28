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
      const status = credit ? 'creditnota' : iv.status === 'betaald' ? 'betaald'
        : gross <= 0 ? 'nulsaldo' : due && due < today ? 'vervallen' : 'openstaand';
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
  hqLedger.summary = summary;
  hqLedger.totals = function (data = DATA) {
    const all = summary(issued(data));
    const exp = (data.expenses || []).reduce((s, e) => s + Number(e.amount || 0), 0);
    return {inv:all.gross, paid:all.paid, open:all.open, overdue:all.overdue,
      cntOpen:all.openCount, cntOverdue:all.overdueCount, exp};
  };
  globalThis.hqLedger = hqLedger;
})();
