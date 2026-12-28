/* Leads share the existing CRM navigation and actions. Never fetch or persist here. */
(() => {
  const root = document.getElementById('mainArea');
  if (!root) return;
  const pages = {agents:'Bedrijven',websiteleads:'Websites',leadfinder:'Grote bedrijven',n8nimports:'Import'};
  const titles = {agents:'Bedrijven & leads',websiteleads:'Websiteklanten zoeken',leadfinder:'Grote bedrijven zoeken',n8nimports:'Leadimport'};
  const set = (el, text) => { if(el) el.textContent = text; };
  function decorate() {
    const route = window.VIEW;
    if (route==='webhub') {
      const title=root.querySelector('#web-hub > .wh-label');
      if(title && !title.hasAttribute('role')) {
        set(title,'Websiteklanten');
        title.setAttribute('role','heading');
        title.setAttribute('aria-level','1');
      }
      return;
    }
    if (!Object.hasOwn(pages, route)) return;
    const header = root.querySelector(({agents:'.pr-header',websiteleads:':scope > .topbar',leadfinder:'.lf-header',n8nimports:'.ni-workspace .topbar'})[route]);
    if (!header || header.classList.contains('lv-header')) return;
    header.classList.add('lv-header');
    const title = header.querySelector('h1,h2');
    if (!title) return;
    set(title, titles[route]);
    const links = document.createElement('nav');
    links.className = 'lv-links';
    links.setAttribute('aria-label','Leads');
    for (const [view,label] of Object.entries(pages)) {
      const link = document.createElement('button');
      link.type = 'button';
      link.textContent = label;
      link.title = titles[view];
      link.setAttribute('aria-label',titles[view]);
      if(view===route) link.setAttribute('aria-current','page');
      link.onclick = () => { if (window.VIEW !== view) window.go(view); };
      links.append(link);
    }
    header.after(links);
    if (route==='agents') {
      set(header.querySelector('#pr-search-new'),'Bedrijven zoeken');
      const labels = {all:'Prospects',fresh:'Nieuw vandaag',large:'Grotere bedrijven',today:'Opvolgen',review:'Te controleren',clients:'Klanten'};
      root.querySelectorAll('.pr-view-tabs [data-mode]').forEach(button => {
        const count=button.querySelector('span');
        if (count && labels[button.dataset.mode]) button.replaceChildren(labels[button.dataset.mode]+' ',count);
      });
      set(root.querySelector('.pr-list-caption > span + span'),'Opvolging eerst');
      root.querySelectorAll('.pr-company-card').forEach(card => {
        const stage = card.querySelector('.pr-stage');
        if(stage) card.querySelector('.pr-chips')?.prepend(stage);
        const next = card.querySelector('.pr-next span');
        if(next) set(next,next.textContent.replace('VOLGENDE STAP','Volgende stap').replace(/(\d{4})-(\d{2})-(\d{2})/,'$3/$2/$1'));
        const button=card.querySelector('[data-pr-open]');
        if (button) button.setAttribute('aria-label','Bekijk bedrijf '+card.querySelector('h2')?.textContent);
      });
    }
    if (route==='leadfinder') {
      const presets=root.querySelector('.lf-presets');
      const picker=root.querySelector('#lf-form > details');
      if(presets && picker) picker.querySelector('summary')?.after(presets);
      const size=root.querySelector('[name=minEmployees]');
      if(size) for(const opt of size.options) {
        const label={'0':'Alle groottes','50':'50+ met bronbewijs','250':'250+ met bronbewijs'}[opt.value];
        if(label)opt.textContent=label;
      }
      set(root.querySelector('.lf-search-note b'),'Maximaal 4 bedrijven per zoekopdracht');
      set(root.querySelector('.lf-search-note p'),'Met bronnen voor contact en bedrijfsgrootte, indien beschikbaar.');
      set(root.querySelector('.lf-help'),'Het aanbod is een voorstel voor je gesprek.');
      set(root.querySelector('.lf-number ~ p'),'Kies een sector en regio om bedrijven te vinden.');
    }
    if (route==='n8nimports') {
      const field = root.querySelector('#ni-search');
      if(field)field.placeholder='Naam, telefoon, mail of plaats';
    }
    if (route==='websiteleads') {
      const form = root.querySelector('#lf_q')?.closest('.frow3');
      if (!form) return;
      form.classList.add('lv-form');
      form.parentElement.classList.add('lv-box');
      const controls=document.createElement('div');
      controls.className='lv-actions';
      controls.append(...header.querySelectorAll('div > button'));
      if(!controls.children.length) {
        for(const [name,label] of [['mScan','Losse scan'],['mDemo','Demo maken']]) {
          if(typeof window[name]!=='function') continue;
          const button=document.createElement('button');
          button.type='button';
          button.className='btn subtle';
          button.textContent=label;
          button.onclick=()=>window[name]();
          controls.append(button);
        }
      }
      if(controls.children.length) header.append(controls);
      const query=form.querySelector('#lf_q'), area=form.querySelector('#lf_loc');
      query.placeholder='Bijv. dakwerker';
      area.placeholder='Bijv. Gent';
      for(const [id,label] of [['lf_q','Sector of beroep'],['lf_loc','Gemeente of regio'],['lf_n','Aantal']]) {
        const el=form.querySelector('#'+id)?.previousElementSibling;
        if(el){el.htmlFor=id;set(el,label);}
      }
      set(form.querySelector('#lf_btn:not(:disabled)'),'Zoek bedrijven');
      const contact = form.querySelector('#ws-contact-filter');
      if(contact) {
        const labels = {all:'Alle bedrijven',phone:'Met telefoon',email:'Met e-mail',both:'Telefoon en e-mail'};
        for(const opt of contact.options)if(labels[opt.value]) opt.textContent=labels[opt.value];
      }
      set(form.parentElement.querySelector(':scope > .hint'),'Controleer voor je contact opneemt of de website bij het bedrijf hoort en of die echt aan vernieuwing toe is.');
      const tabs=root.querySelector(':scope > .tabs');
      if(tabs) {
        tabs.classList.add('lv-filters');
        tabs.setAttribute('role','group');
        tabs.setAttribute('aria-label','Website selecteren');
        if(!root.querySelector('.leadgrid') && !tabs.querySelector('button:nth-child(n+2)[aria-pressed=true]')) tabs.hidden=true;
        const labels=['Alle resultaten','Geen website gevonden','Vernieuwing mogelijk','Overige'];
        Array.from(tabs.children).forEach((b,i)=>{
          const num=b.textContent.match(/\((\d+)\)$/);
          if(!num||!labels[i])return;
          const count=document.createElement('span');count.textContent=num[1];
          b.replaceChildren(labels[i]+' ',count);
        });
      }
      root.querySelectorAll('.leadcard').forEach(card=>{
        const details=document.createElement('details');
        details.className='lv-details';
        const summary=document.createElement('summary');
        summary.textContent='Contact en acties';
        details.append(summary,...card.querySelectorAll(':scope > section,:scope > .lc-acts'));
        card.append(details);
      });
      // A filter re-renders the search form. Keep unsubmitted criteria in this view only.
      function preserve() {
        const previous=['lf_q','lf_loc','lf_n'].map(id=>[id,form.querySelector('#'+id)?.value]);
        queueMicrotask(()=>{
          if(form.isConnected || window.VIEW!=='websiteleads')return;
          for(const [id,value] of previous) {
            const field=root.querySelector('#'+id);
            if(field && value!==undefined) field.value=value;
          }
        });
      }
      contact?.addEventListener('change',preserve);
      tabs?.addEventListener('click',preserve);
      const empty=root.querySelector(':scope > .empty');
      if(empty)empty.setAttribute('role','status');
    }
    for (const d of root.querySelectorAll(':is(.lv-form,#lf-form)>details.panelbox')) {
      set(d.querySelector('summary'),'Sector kiezen');
    }
    for (const d of root.querySelectorAll(':is(.lv-form,#lf-form)>section.panelbox')) {
      set(d.querySelector('summary'),'Plaats kiezen');
    }
  }
  // Existing routes replace the direct children on each filter or route change.
  new MutationObserver(decorate).observe(root,{childList:true});
  decorate();
})();
