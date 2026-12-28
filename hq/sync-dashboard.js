import './finance.js?v=20261228-live3-d186a087cb';
/* Cloud snapshots are authoritative on sign-in. Writes use optimistic locking. */
const copy = value => JSON.parse(JSON.stringify(value));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const baseline = Object.create(null);
let confirmedAt = 0, pending = null, activeUid = null;
// Only IDs of locally changed/deleted records accompany the existing private
// snapshot. If a browser closes mid-save, reapply those edits to fresh rows.
function keyChanges(base, local) {
  if (!Array.isArray(base) || !Array.isArray(local) ||
      !base.every(x=>x?.id) || !local.every(x=>x?.id)) return {whole:true};
  const removed = new Map(base.map(row=>[row.id,row])), touched = [];
  for (const row of local) {
    if (!same(row, removed.get(row.id))) touched.push(row.id);
    removed.delete(row.id);
  }
  return {touched, removed:[...removed.keys()]};
}
window.hqSyncMarker = (data, uid) => {
  if (uid!==activeUid || uid!==CLOUD.uid) return null;
  const changes = Object.assign(Object.create(null),pending);
  for (const key of Object.keys(data)) {
    if (key==='lastSyncStats' || same(data[key],baseline[key])) continue;
    const update=keyChanges(baseline[key],data[key]), previous=changes[key];
    if (!previous) changes[key]=update;
    else if (previous.whole || update.whole) changes[key]={whole:true};
    else {
      const have = new Set(data[key].map(item=>item.id));
      const ids = new Set([...update.removed,...previous.removed,...update.touched,...previous.touched]);
      changes[key]={touched:[...ids].filter(id=>have.has(id)),removed:[...ids].filter(id=>!have.has(id))};
    }
  }
  return {uid, confirmedAt, changes};
};
function mergePending(change, local, remote) {
  if (!change || change.whole || !Array.isArray(local) || !Array.isArray(remote)) return local;
  const rows = new Map(remote.map(row=>[row.id,row]));
  const touched = new Set(change.touched);
  for (const id of change.removed) rows.delete(id);
  for (const row of local) if (touched.has(row.id)) rows.set(row.id,row);
  return [...rows.values()];
}
window.hqPrimeSnapshot = (uid, marker, hasBackup) => {
  activeUid=uid;
  confirmedAt=marker?.confirmedAt||0;
  pending=Object.keys(marker?.changes||{}).length ? marker.changes : null;
  for (const key of cloudCollections()) {
    const hash=cloudHash(DATA[key]);
    if (hash!==undefined) {
      CLOUD.hashes[key]=hash;
      baseline[key]=JSON.parse(hash);
    }
  }
};

let queued = Promise.resolve();

export function mergeRecords(base, local, remote) {
  if (!Array.isArray(base) || !Array.isArray(local) || !Array.isArray(remote) ||
      [...base, ...local, ...remote].some(item => !item?.id)) return local;
  const before = new Map(base.map(item => [item.id, item]));
  const here = new Map(local.map(item => [item.id, item]));
  const there = new Map(remote.map(item => [item.id, item]));
  for (const [id, original] of before) {
    if (!here.has(id)) there.delete(id);
    else if (there.has(id) && !same(original, here.get(id))) there.set(id, here.get(id));
  }
  for (const [id, item] of here) if (!before.has(id)) there.set(id, item);
  return [...there.values()];
}

function serial(task) {
  const result = queued.then(task);
  queued = result.catch(() => {});
  return result;
}
function persist() {
  // Browser-cache failures are reported separately and never turn cloud success into failure.
  if (window.HQCache) return window.HQCache.save(DATA);
  try { localStorage.setItem(LS_KEY, JSON.stringify(DATA)); } catch (_) {}
}
function redraw() {
  // Do not destroy editable agent drafts or reset the job workspace during background sync.
  if (['agents','controlcenter','agentcenter','communication'].includes(VIEW)) return;
  if (document.querySelector('.modal-backdrop.open,dialog[open],input:focus,textarea:focus,[contenteditable=true]:focus')) return;
  if (SESSION && VIEW==='studio' && window.MarleoStudio) { MarleoStudio.render('studio'); return; }
  if (SESSION && VIEW && !document.querySelector('.modal-backdrop.open')) go(VIEW);
}
async function readCollection(key) {
  const result = await sb.from('crm_state').select('data,updated_at')
    .eq('user_id', CLOUD.uid).eq('collection', key).maybeSingle();
  if (result.error) throw result.error;
  return result.data;
}
async function push() {
  if (!sb || !CLOUD.uid || !navigator.onLine || pending) return;
  try {
    const uid=CLOUD.uid;
    let wrote = false;
    for (const key of cloudCollections()) {
      if (cloudHash(DATA[key]) === CLOUD.hashes[key]) continue;
      const sent = copy(DATA[key]);
      const base = baseline[key] ?? JSON.parse(CLOUD.hashes[key] || 'null');
      let saved;
      for (let attempt = 0; attempt < 4; attempt++) {
        if(uid!==CLOUD.uid||uid!==activeUid)return;
        const remote = await readCollection(key);
        if(uid!==CLOUD.uid||uid!==activeUid)return;
        const merged = remote ? mergeRecords(base, sent, remote.data) : sent;
        const row = {user_id: CLOUD.uid, collection: key, data: merged, updated_at: new Date().toISOString()};
        let result;
        if (remote) {
          result = await sb.from('crm_state').update(row).eq('user_id', CLOUD.uid)
            .eq('collection', key).eq('updated_at', remote.updated_at).select('data');
        } else {
          result = await sb.from('crm_state').insert(row).select('data');
          if (result.error?.code === '23505') continue;
        }
        if(uid!==CLOUD.uid||uid!==activeUid)return;
        if (result.error) throw result.error;
        if (result.data?.length) { saved = merged; break; }
      }
      if (saved === undefined) throw new Error('Gelijktijdige wijziging. Probeer opnieuw te synchroniseren.');
      // Preserve edits made while this request was in flight.
      DATA[key] = mergeRecords(sent, DATA[key], saved);
      baseline[key] = copy(saved);
      CLOUD.hashes[key] = cloudHash(saved);
      wrote = true;
    }
    if (wrote) { persist(); cloudSetStatus('Opgeslagen in de cloud'); }
  } catch (error) {
    cloudSetStatus('Opslaan mislukt: ' + error.message, true);
  }
}
window.cloudPushChanged = () => serial(push);
window.cloudPull = (initial, prepared, hasBackup, warm) => serial(async () => {
  if (!sb || !CLOUD.uid) return;
  try {
    const uid = CLOUD.uid;
    if (navigator.onLine===false) throw Error('Offline');
    if (!initial && !pending) await push();
    if (uid!==activeUid || uid!==CLOUD.uid) return false;
    // A prepared snapshot is valid only on initial restore for this account.
    const ready = initial && prepared?.uid === CLOUD.uid ? await prepared.read : null;
    const result = ready || await sb.from('crm_state').select('collection,data,updated_at').eq('user_id', CLOUD.uid);
    if (result.error) throw result.error;
    if (uid!==activeUid || uid!==CLOUD.uid) return false;
    if (initial && !result.data.length) {
      if (hasBackup) throw Error('Lege cloudrespons');
      // Preserve the existing first-login setup for a genuinely empty account.
      for (const key of cloudCollections()) delete CLOUD.hashes[key];
      await push();
      return;
    }
    let changed = false, edited = false;
    for (const row of result.data) {
      const key = row.collection;
      if (key==='__proto__' || key==='constructor' || key==='prototype') continue;
      const hash=cloudHash(row.data), local=cloudHash(DATA[key]);
      const change=pending?.[key];
      const dirty=(!initial||warm) && local!==CLOUD.hashes[key];
      // The cloud response may arrive after an inline edit. Apply remote
      // changes to untouched rows only; queue normal optimistic saves after.
      const restored = change ? mergePending(change, baseline[key], row.data) : row.data;
      const next = dirty ? mergeRecords(baseline[key], DATA[key], restored) : restored;
      const applied = next===row.data ? hash : cloudHash(next);
      if (local!==applied) {
        changed=true;
        DATA[key]=JSON.parse(applied);
      }
      edited ||= applied!==hash;
      baseline[key]=row.data;
      CLOUD.hashes[key]=hash;
    }
    pending=null;
    confirmedAt=Date.now();
    if (initial || changed) persist();
    if (changed && (!initial||warm)) redraw();
    if (edited) cloudSchedulePush();
    cloudSetStatus('Gesynchroniseerd ' + new Date().toLocaleTimeString('nl-BE', {hour:'2-digit',minute:'2-digit'}));
  } catch (error) {
    if (initial) {
      // On reconnect, merge only actual edits against this user's snapshot.
      // Never publish empty seed data after an unsuccessful cloud read.
      if (!hasBackup) return false;
      cloudSetStatus('Offline · lokale kopie. Controleer de cijfers na synchronisatie.', true);
    } else cloudSetStatus('Synchroniseren mislukt: ' + error.message, true);
  }
});

export function monthlyTotals(invoices, year) {
  return Array.from({length:12}, (_, month) => {
    const key = year + '-' + String(month + 1).padStart(2, '0');
    const list = invoices.filter(invoice => invoice.date?.startsWith(key) && invoice.type !== 'offerte' && invoice.status !== 'concept');
    const amount = invoice => invoice.type === 'creditnota' ? -Math.abs(invSub(invoice)) : invSub(invoice);
    const total = list.reduce((sum, invoice) => sum + amount(invoice), 0);
    const paid = list.filter(invoice => invStatus(invoice) === 'betaald').reduce((sum, invoice) => sum + (invoice.type === 'creditnota' ? -Math.abs(invTot(invoice)) : invTot(invoice)), 0);
    const open = list.filter(invoice => invStatus(invoice) !== 'betaald').reduce((sum, invoice) => sum + (invoice.type === 'creditnota' ? -Math.abs(invTot(invoice)) : invTot(invoice)), 0);
    return {key, count:list.length, total, paid, open};
  });
}
let selectedYear = new Date().getFullYear();
function monthlyDashboard() {
  if (window.renderFinance) { window.renderFinance(); return; }
  if (SESSION?.role !== 'admin' || !['dashboard','stats','reports'].includes(VIEW)) return;
  document.getElementById('monthlyInvoices')?.remove();
  const years = [...new Set([selectedYear, new Date().getFullYear(), ...DATA.invoices.map(invoice => Number(invoice.date?.slice(0,4))).filter(Boolean)])].sort((a,b)=>b-a);
  const section = document.createElement('section');
  section.id = 'monthlyInvoices';
  section.className = 'panelbox';
  section.style.marginBlock = '20px';
  section.innerHTML = '<div class="topbar"><div><h3>Facturen per maand</h3><p class="hint">Omzet excl. btw op factuurdatum. Betaald en openstaand incl. btw, gegroepeerd op factuurmaand. Offertes en concepten zijn uitgesloten.</p></div><label>Jaar<select id="monthlyYear">' +
    years.map(year => '<option '+(year===selectedYear?'selected':'')+'>'+year+'</option>').join('') +
    '</select></label></div><div style="overflow-x:auto"><table><thead><tr><th>Maand</th><th>Facturen</th><th>Omzet excl. btw</th><th>Betaald incl. btw</th><th>Open incl. btw</th><th>Details</th></tr></thead><tbody>' +
    monthlyTotals(DATA.invoices, selectedYear).map(row => '<tr><td>'+new Date(row.key+'-01T12:00:00').toLocaleDateString('nl-BE',{month:'long'})+'</td><td>'+row.count+'</td><td>'+eur(row.total)+'</td><td>'+eur(row.paid)+'</td><td>'+eur(row.open)+'</td><td><button class="btn sm subtle" data-month="'+row.key+'">Bekijken</button></td></tr>').join('') +
    '</tbody></table></div>';
  main().append(section);
  section.querySelector('select').onchange = event => { selectedYear = Number(event.target.value); monthlyDashboard(); };
  section.addEventListener('click', event => {
    const month = event.target.closest('[data-month]')?.dataset.month;
    if (!month) return;
    const list = DATA.invoices.filter(invoice => invoice.date?.startsWith(month) && invoice.type !== 'offerte' && invoice.status !== 'concept');
    openM('Facturen · '+month, invTable(list), '', true);
  });
}
const previousGo = window.go;
window.go = function () {
  const result = previousGo.apply(this, arguments);
  monthlyDashboard();
  return result;
};
monthlyDashboard();
