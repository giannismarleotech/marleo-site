/* Websitecontrole – presentation and read-only measurement history.
   Keep the CRM's own add, pause, delete, sync and notification handlers. */
(function () {
  'use strict';
  const HOUR = 3600000, DAY = HOUR * 24;
  const paths = {
    plus:'M5 12h14M12 5v14', arrow:'m9 6 6 6-6 6', down:'m6 9 6 6 6-6',
    refresh:'M20 5v6h-6M4 19v-6h6M5 8a8 8 0 0 1 14.8 1.8M19 16a8 8 0 0 1-14.8-1.8',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
    sort:'M8 20V4m-4 4 4-4 4 4m4-4v16m-4-4 4 4 4-4',
    launch:'M14 4h6v6m0-6L10 14m0-9H4v15h15v-6', stop:'M8 5v14M16 5v14',
    play:'M6 4v16l13-8Z', trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
    pulse:'M2 12h5l4-9 4 18 3-9h4', users:'M3 20v-1a6 6 0 0 1 12 0v1M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-3a4 4 0 0 1 0 7m1 3a5 5 0 0 1 3 5v1'
  };
  const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
  const groups = [['all','Totaal'],['attention','Aandacht'],['online','In orde'],['paused','Pauze']];
  const time = new Intl.DateTimeFormat('nl-BE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'});
  const date = new Intl.DateTimeFormat('nl-BE',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Brussels'});
  const pct = new Intl.NumberFormat('nl-BE',{maximumFractionDigits:1});
  const names = new Intl.Collator('nl-BE',{numeric:true,sensitivity:'base'});
  const relative = (ts,now) => {
    const n = Math.floor((now-ts)/60000);
    return !ts ? 'Geen meting' : n < 1 ? 'Zojuist' : n < 60 ? n+' min geleden' : n < 1440 ? Math.floor(n/60)+' u geleden' : date.format(ts);
  };
  const readable = s => String(s||'').replace(/^https?:\/\/(www\.)?/i,'').replace(/\/+$/,'');
  const current = () => document.getElementById('mon_box');
  const stamp = ts => ts ? date.format(ts)+' · '+time.format(ts) : 'Nog geen meting';
  function safeLink(url) {
    try {
      const u = new URL(monNorm(url));
      return ['https:','http:'].includes(u.protocol) && !u.username && !u.password ? u.href : '';
    } catch {return '';}
  }
  function describe(site, records, now, status) {
    const history=records.filter(m=>m.ts>now-DAY && typeof m.ok==='boolean');
    const last=records[0], ts=last?.ts, paused=site.active===false;
    const exp=Date.parse(last?.domain_expires);
    const remaining = Math.ceil((exp-now)/DAY);
    const warning = remaining<=30 && !paused;
    const failed = ts && now-ts<=2*HOUR && last.ok===false;
    const ok = ts && now-ts<=2*HOUR && last.ok===true;
    const mode = paused?'paused':status!=='ready'?'unknown':failed?'down':ok?'online':'waiting';
    const group = paused?'paused':mode==='unknown'?'unknown':ok&&!warning?'online':'attention';
    const label = {paused:'Gepauzeerd',unknown:status==='loading'?'Laden…':'Onbekend',down:'Offline',online:'Online',waiting:ts?'Verouderd':'Geen meting'}[mode];
    const reason = warning ? remaining<0?'Vervaldatum voorbij':remaining===0?'Domein vervalt vandaag':'Domein vervalt over '+remaining+(remaining===1?' dag':' dagen') : '';
    const successes=history.filter(m=>m.ok).length;
    const up=history.length?100*successes/history.length:null;
    const bars=Array(24).fill('');
    for(const m of history) {
      const i=Math.min(23,Math.max(0,23-Math.floor((now-m.ts)/HOUR)));
      if(!m.ok)bars[i]='bad';
      else if(!bars[i])bars[i]='ok';
    }
    const cust=site.name||(site.cust?custName(site.cust):'');
    const name=cust && String(cust).trim()!==','?String(cust):'';
    const ms=last?.ms!=null && last.ms!=='' && Number.isFinite(+last.ms)?Math.round(+last.ms):null;
    return {site,mode,label,group,reason,ts,exp,last,name,ms,bars,history,successes,
      sort:paused?5:failed?0:warning?1:!ok?2:3,
      url:readable(site.url),up,rate:up==null?'—':up<100&&up>99.9?'>99,9%':pct.format(up)+'%'};
  }
  const graph = row => `<span class="wm-chart" aria-hidden="true">${row.bars.map(c=>`<i class="${c}"></i>`).join('')}</span>`;
  function detail(r,i) {
    const href=safeLink(r.site.url);
    const failed=r.last?.ok===false;
    const expiry=r.exp?date.format(r.exp):'Onbekend';
    return `<div class="wm-detail" id="wm-details-${i}" hidden>
      <div class="wm-url">${href?`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(r.site.url)} ${icon('launch')}</a>`:esc(r.site.url)}</div>
      ${r.name?`<div class="wm-client">${esc(r.name)}</div>`:''}
      ${failed?`<div class="wm-problem">${esc(r.last.error||'De laatste controle is mislukt.')}</div>`:''}
      <dl>
        <div><dt>Laatste controle</dt><dd>${stamp(r.ts)}</dd></div>
        <div><dt>HTTP-status</dt><dd>${r.last?.status?esc(r.last.status):'—'}</dd></div>
        <div><dt>Reactietijd</dt><dd>${r.ms===null?'—':r.ms+' ms'}</dd></div>
        <div><dt>Domein vervalt</dt><dd>${expiry}</dd></div>
      </dl>
      <div class="wm-history"><span>Uptime · 24 uur</span><span>${r.history.length?`${r.successes} van ${r.history.length} geslaagd`:'Geen metingen'}</span></div>
      ${graph(r)}
      <div class="wm-axis"><span>24 u geleden</span><span>Grijs = geen meting</span><span>Nu</span></div>
      <div class="wm-actions">
        <button type="button" class="wm-btn" data-action="toggle">${r.mode==='paused'?icon('play')+' Hervatten':icon('stop')+' Pauzeren'}</button>
        <button type="button" class="wm-btn" data-action="remove">${icon('trash')} Verwijderen</button>
      </div>
    </div>`;
  }
  function row(r,i,now) {
    const ms=r.ms==null?'—':r.ms+' ms';
    return `<div class="wm-item" data-index="${i}">
      <button type="button" class="wm-row" aria-expanded="false" aria-controls="wm-details-${i}">
        <span class="wm-id"><span class="wm-domain">${esc(r.url)}</span>
        ${r.name?`<span class="wm-name">${esc(r.name)}</span>`:''}</span>
        <span class="wm-flag" data-state="${r.mode}">${r.label}</span>
        <span class="wm-percent"><span><span class="wm-small">Uptime 24 u </span>${esc(r.rate)}</span>${graph(r)}</span>
        <span class="wm-speed"><span class="wm-sr">Reactietijd </span>${ms}</span>
        <span class="wm-time" title="${stamp(r.ts)}">${relative(r.ts,now)}</span>
        <span class="wm-arrow">${icon('down')}</span>
        ${r.reason?`<span class="wm-alert">${esc(r.reason)}</span>`:''}
      </button>${detail(r,i)}</div>`;
  }
  const layout=`<div class="wm-head">
    <div><h1>Websitecontrole</h1><p id="wm-stamp">Metingen ophalen…</p></div>
    <div class="wm-actions">
      <button type="button" class="wm-btn wm-primary" id="wm-check">${icon('refresh')} <span>Nu controleren</span></button>
      <div class="wm-addbox"><button type="button" class="wm-btn" id="wm-add" aria-expanded="false" aria-controls="wm-options">${icon('plus')} Toevoegen</button>
        <div id="wm-options" hidden>
          <button type="button" data-action="single">${icon('plus')} Eén website</button>
          <button type="button" data-action="suggest">${icon('users')} Uit klantenlijst</button>
        </div></div>
    </div></div>
    <div class="wm-summary" role="group" aria-label="Filter op status">
      ${groups.map(([key,label])=>`<button type="button" data-filter="${key}" aria-pressed="false"><span>${label}</span><b>—</b></button>`).join('')}
    </div>
    <div class="wm-tools">
      <div class="wm-find">${icon('search')}<input type="search" autocomplete="off" placeholder="Zoek website of klant" id="wm-search" aria-label="Zoek website of klant"></div>
      <label class="wm-sort">${icon('sort')}<select id="wm-sort" aria-label="Sorteren op">
        <option value="priority">Prioriteit</option><option value="name">Website A–Z</option><option value="client">Klant A–Z</option><option value="uptime">Uptime ↑</option><option value="latency">Traagste eerst</option>
      </select>${icon('down')}</label>
    </div>
    <div id="wm-notice" role="status"></div>
    <div id="wm-live" class="wm-sr" role="status"></div>
    <div id="wm-list"></div>`;
  let checking=null;
  function draw(box) {
    if(!box?.isConnected || box.owner!==CLOUD.uid)return;
    const now=Date.now(),state=box.state, data=box.records;
    const all=monSites().map(site=>describe(site,data.get(monNorm(site.url))||[],now,box.phase));
    const query=box.querySelector('#wm-search').value.toLowerCase().trim();
    const order=box.querySelector('#wm-sort').value;
    const priority = (a,b)=>a.sort-b.sort;
    const compare={priority,name:()=>0,client:(a,b)=>names.compare(a.name||a.url,b.name||b.url),
      uptime:(a,b)=>(a.up??101)-(b.up??101),latency:(a,b)=>(b.ms??-1)-(a.ms??-1)}[order];
    const shown=all.filter(r=>(state.filter==='all'||r.group===state.filter)&&(!query||(r.site.url+' '+r.name).toLowerCase().includes(query)));
    shown.sort((a,b)=>compare(a,b)||names.compare(a.url,b.url));
    box.rows=shown;
    const latest=all.reduce((t,r)=>Math.max(t,r.ts||0),0);
    const subtitle=box.querySelector('#wm-stamp');
    subtitle.textContent=!all.length?'Elk uur een automatische controle':box.phase==='loading'?'Metingen ophalen…':box.phase==='error'?'Meetgegevens niet beschikbaar':
       latest?'Elk uur · Laatste meting '+(date.format(now)===date.format(latest) ? 'om '+time.format(latest) : date.format(latest)):'Elk uur · Nog geen metingen';
    const check=box.querySelector('#wm-check');
    check.disabled=checking===box.owner || !all.some(r=>r.mode!=='paused');
    check.querySelector('span').textContent=checking===box.owner?'Controleren…':'Nu controleren';
    box.querySelectorAll('[data-filter]').forEach(btn=>{
      const k=btn.dataset.filter, unknown=box.phase!=='ready' && !['all','paused'].includes(k);
      btn.setAttribute('aria-pressed',String(k===state.filter));
      btn.disabled=unknown;
      btn.querySelector('b').textContent=unknown?'—':k==='all'?all.length:all.filter(r=>r.group===k).length;
    });
    box.querySelector('#wm-notice').innerHTML=box.phase==='error'?
      'Metingen laden is mislukt. <button data-action="retry" class="wm-btn">Opnieuw proberen</button>':'';
    box.querySelector('#wm-live').textContent=shown.length+' van '+all.length+' websites';
    box.querySelector('.wm-tools').hidden=!all.length;
    const list=box.querySelector('#wm-list');
    const active=document.activeElement?.closest?.('.wm-item');
    const focused=active&&box.contains(active)?active.querySelector('.wm-row')?.getAttribute('aria-controls'):null;
    if(!shown.length) {
      list.innerHTML=`<div class="wm-empty">${!all.length?'Voeg een website toe om te starten.':box.phase==='loading'?'Metingen ophalen…':box.phase==='error'?'Dit filter is tijdelijk niet beschikbaar.':'Geen websites gevonden.'}${all.length&&box.phase!=='loading'?'<button type="button" class="wm-btn" data-action="clear">Alle websites tonen</button>':''}</div>`;
      return;
    }
    list.innerHTML=`<div aria-hidden="true" class="wm-cols"><span>Website en klant</span><span>Status</span><span>Uptime · 24 uur</span><span>Reactietijd</span><span>Laatste controle</span></div>`+shown.map((r,i)=>row(r,i,now)).join('');
    for(const el of list.querySelectorAll('.wm-item')) {
      if(shown[el.dataset.index].site.id===state.open) {
        el.querySelector('.wm-row').setAttribute('aria-expanded','true');
        el.querySelector('.wm-detail').hidden=false;
      }
    }
    if(focused)list.querySelector('[aria-expanded="true"]')?.focus({preventScroll:true});
  }

  // Page only the measured interval. Older results supply the last check,
  // never any part of the 24-hour availability figure.
  async function fill() {
    const box=current();
    if(!box)return;
    touched=Date.now();
    const uid=box.owner, request=++box.request;
    const valid=()=>current()===box && CLOUD.uid===uid && request===box.request;
    const rowsByUrl=new Map();
    const urls=new Set(monSites().map(s=>monNorm(s.url)));
    if(urls.size)try {
      if(!sb||!uid)throw new Error('session');
      const since=new Date(Date.now()-DAY).toISOString();
      const query=()=>sb.from('monitor_checks').select('url,ok,status,ms,error,domain_expires,checked_at').eq('user_id',uid);
      const ingest=rows=>{
        for(const m of rows) {
          const key=monNorm(m.url),ts=Date.parse(m.checked_at);
          if(!urls.has(key)||!Number.isFinite(ts)||ts>Date.now()+60000)continue;
          if(!rowsByUrl.has(key))rowsByUrl.set(key,[]);
          rowsByUrl.get(key).push({...m,ts});
        }
      };
      for(let from=0;;) {
        const {data,error}=await query().gte('checked_at',since).order('checked_at',{ascending:false}).order('url').range(from,from+499);
        if(!valid())return;
        if(error||!Array.isArray(data))throw error||new Error('data');
        ingest(data);
        if(data.length<500)break;
        from+=data.length;
      }
      const missing=[...urls].filter(u=>!rowsByUrl.has(u)&&u.length<=300 && !/[,()"]/.test(u));
      if(missing.length) {
        // Only request missing sites, so active high-frequency sites cannot crowd them out.
        for(let i=0;i<missing.length;i+=15) {
          const keys=missing.slice(i,i+15);
          const {data,error}=await query().in('url',keys).lt('checked_at',since).order('checked_at',{ascending:false}).limit(150);
          if(!valid())return;
          if(!error&&Array.isArray(data))ingest(data.filter(m=>Date.parse(m.checked_at)<Date.parse(since)));
        }
      }
      for(const rows of rowsByUrl.values())rows.sort((a,b)=>b.ts-a.ts);
    } catch {
      if(valid()){box.records=new Map();box.phase='error';draw(box);}
      return;
    }
    if(!valid())return;
    box.records=rowsByUrl;
    box.phase='ready';
    draw(box);
  }
  async function check() {
    const uid=CLOUD.uid;
    if(!sb||!uid)return toast('Log in om websites te controleren.',true);
    if(checking===uid)return;
    checking=uid;
    draw(current());
    try {
      await cloudPushChanged();
      if(CLOUD.uid!==uid)return;
      const {data,error}=await sb.functions.invoke('monitor',{body:{check:true}});
      if(CLOUD.uid!==uid)return;
      if(error||!data?.ok)throw error||new Error('check');
      const failures=(data.results||[]).filter(r=>r.ok===false).length;
      const n=data.checked??data.results?.length;
      toast(failures?failures+(failures===1?' website offline':' websites offline'):n==null?'Controle voltooid':n+(n===1?' website gecontroleerd':' websites gecontroleerd'),!!failures);
      if(current())await fill();
    } catch {
      if(CLOUD.uid===uid)toast('Controle mislukt. Probeer het opnieuw.',true);
    } finally {
      if(checking===uid)checking=null;
      draw(current());
    }
  }
  let saved=null;
  window.hqWebsiteMonitor={
    snapshot(){
      const box=current();
      return box?{...box.state,query:box.querySelector('#wm-search').value,order:box.querySelector('#wm-sort').value}:null;
    },
    restore(state){saved=state;}
  };
  function mount() {
    const old=current(),reuse=old && old.owner===CLOUD.uid;
    if(reuse) {
      if(monSites().length>old.size) {
        old.state.filter='all';
        old.querySelector('#wm-search').value='';
      }
      old.size=monSites().length;
      draw(old);
      return fill();
    }
    main().innerHTML='<section id="mon_box" aria-label="Websitecontrole">'+layout+'</section>';
    const box=current();
    Object.assign(box,{owner:CLOUD.uid,request:0,records:new Map(),phase:'loading',size:monSites().length,state:{filter:'all',open:null}});
    const one=sel=>box.querySelector(sel);
    if(saved && window.MarleoNavigation?.restoring()){
      box.state={filter:saved.filter,open:saved.open};
      one('#wm-search').value=saved.query;
      one('#wm-sort').value=saved.order;
    }
    saved=null;
    const add=one('#wm-add'),options=one('#wm-options');
    const menu=open=>{
      add.setAttribute('aria-expanded',String(open));
      options.hidden=!open;
    };
    one('#wm-search').oninput=one('#wm-sort').onchange=()=>draw(box);
    box.addEventListener('keydown',e=>{if(e.key==='Escape'&&!options.hidden){menu(false);add.focus();}});
    box.addEventListener('focusout',e=>{if(e.relatedTarget && !e.relatedTarget.closest('.wm-addbox'))menu(false);});
    box.onclick=e=>{
      const btn=e.target.closest('button');
      if(btn===add){menu(options.hidden);return;}
      menu(false);
      if(!btn)return;
      if(btn.id==='wm-check')return check();
      if(btn.dataset.filter){box.state.filter=btn.dataset.filter;draw(box);return;}
      const item=btn.closest('.wm-item');
      const site=item&&box.rows[item.dataset.index]?.site;
      if(site && btn.classList.contains('wm-row')) {
        const open=btn.getAttribute('aria-expanded')!=='true';
        box.state.open=open?site.id:null;
        const before=btn.getBoundingClientRect().top;
        for(const el of box.querySelectorAll('.wm-item')) {
          const yes=open&&el===item;
          el.querySelector('.wm-row').setAttribute('aria-expanded',String(yes));
          el.querySelector('.wm-detail').hidden=!yes;
        }
        const shift=btn.getBoundingClientRect().top-before;
        if(shift<0)window.scrollBy(0,shift);
        return;
      }
      switch(btn.dataset.action) {
        case 'clear': one('#wm-search').value='';box.state.filter='all';draw(box);one('#wm-search').focus();break;
        case 'toggle': if(site){box.state.open=null;monToggle(site.id);}break;
        case 'remove': if(site)monDel(site.id);break;
        case 'single': mMonSite();break;
        case 'suggest': monSuggest();break;
        case 'retry': box.phase='loading';draw(box);fill();break;
      }
    };
    draw(box);
    return fill();
  }
  document.addEventListener('pointerdown',e=>{
    const opts=current()?.querySelector('#wm-options:not([hidden])');
    if(opts&&!opts.parentElement.contains(e.target)){
      opts.hidden=true;
      document.getElementById('wm-add').setAttribute('aria-expanded','false');
    }
  },{passive:true});
  // Refresh read-only data while the page is open. Never trigger a manual scan on navigation.
  let touched=Date.now();
  function update() {
    const box=current();
    if(!box||document.hidden||checking||VIEW!=='monitor'||box.owner!==CLOUD.uid)return;
    if(Date.now()-touched>300000){touched=Date.now();fill();}
    else if(!box.contains(document.activeElement)&&!box.state.open)draw(box);
  }
  document.addEventListener('visibilitychange',update);
  setInterval(update,60000);
  window.rMonitor=mount;
  window.monFill=fill;
  window.monCheckNow=check;
})();

