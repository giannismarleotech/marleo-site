/* App lock for the signed-in Marleo HQ owner. No unlock grant survives
   a background transition, a navigation, a reload or a change of account. */
(() => {
  'use strict';
  if (!window.hqMobileDevice) return;
  const root = document.documentElement;
  let gate, ui, output, markers, heading, signOut, keypad;
  let armed = false, locked = false, pending = null, resetAt = 0, timer;
  let digits = '', attempt = null, revision = 0, signingOut = false;
  const mount = () => {
    gate = document.createElement('dialog');
    gate.id = 'hq-mobile-lock';
    gate.setAttribute('aria-label','Marleo HQ ontgrendelen');
    gate.setAttribute('aria-modal','true');
    gate.setAttribute('closedby','none');
    const content = document.createElement('div');
    content.style.cssText='height:100%;width:100%;display:block';
    gate.append(content);
    ui = content.attachShadow({mode:'open'});
    ui.innerHTML = `
      <style>
        :host{color-scheme:light}
        *{box-sizing:border-box}
        .frame{min-height:100%;display:flex;align-items:center;justify-content:center;flex-direction:column;
          padding:max(20px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(20px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));
          background:#fff;color:#161616;font:500 15px/1.4 MarleoInter,system-ui,sans-serif;
          text-align:center;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
        .intro{display:flex;align-items:center;flex-direction:column;justify-content:center;max-width:100%}
        .brand{display:flex;align-items:center;gap:9px;letter-spacing:-.055em;font-size:25px;font-weight:770;line-height:1;color:#101010}
        .brand svg{height:32px;width:28px}
        h1{font-size:clamp(20px,5.75vw,24px);line-height:1.2;font-weight:650;letter-spacing:-.04em;margin:clamp(24px,6dvh,52px) 0 0;outline:0}
        .dots{display:flex;gap:19px;margin:22px 0 0;align-items:center}
        .dots span{width:15px;height:15px;border:1.7px solid #939393;border-radius:50%;background:white}
        .dots .filled{background:#161616;border-color:#161616}
        .dots.bad span{border-color:#b7184c}
        .msg{color:#5d5d5d;font-size:14px;min-height:48px;width:min(292px,100%);line-height:1.35;display:grid;place-items:center;margin:5px 0 7px;text-wrap:balance}
        .msg.error{color:#af1644}
        .keys{--d:clamp(56px,min(19vw,10dvh),80px);display:grid;grid-template-columns:repeat(3,var(--d));gap:clamp(8px,1.8dvh,16px) clamp(18px,7vw,32px);align-items:center}
        button{font:inherit;color:#171717;display:grid;place-items:center;appearance:none;-webkit-appearance:none;touch-action:manipulation;cursor:pointer;border:none;padding:0;background:none}
        .keys button{width:var(--d);height:var(--d);border-radius:50%;font-size:clamp(24px,7vw,29px);font-variant-numeric:tabular-nums;font-weight:520;background:#f4f4f5;transition:background .1s,transform .12s}
        .keys button[data-key="0"]{grid-column:2}
        .keys button[data-key="delete"]{background:transparent}
        .keys button:active{background:#e5e5e6;transform:scale(.94)}
        button:focus-visible{outline:2px solid #cd235b;outline-offset:3px}
        .keys[aria-busy=true]{opacity:.64}
        .exit{min-height:44px;min-width:112px;font-size:14px;color:#535353;margin-top:clamp(10px,4dvh,32px);border-radius:12px}
        @media(max-height:610px){
          .frame{padding-block:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-bottom))}
          .dots{margin-top:16px}.msg{min-height:40px;margin:4px 0 8px}h1{margin-top:22px}.exit{margin-top:8px}
        }
        @media(orientation:landscape) and (max-height:520px) and (min-width:480px){
          .frame{display:grid;grid-template-columns:min(38vw,290px) max-content;grid-template-rows:auto auto;align-content:center;column-gap:5vw;justify-items:center}
          .keys{--d:clamp(44px,17dvh,68px);grid-column:2;grid-row:1/3;gap:clamp(6px,2.4dvh,12px) 4vw}
          .keys button{font-size:23px}
          .brand{font-size:21px}.brand svg{height:26px;width:23px}
          h1{font-size:19px;margin-top:24px}.dots{gap:15px}.dots span{width:13px;height:13px}
          .msg{margin:8px auto 0;font-size:13px}.exit{margin:0}
        }
        @media(prefers-reduced-motion:reduce){.keys button{transition:none}}
      </style>
      <div class="frame">
        <div class="intro">
          <div class="brand" aria-label="Marleo Tech">marleo.tech</div>
          <h1 tabindex="-1">Voer je code in</h1>
          <div class="dots" role="img" aria-label="0 van 4 cijfers ingevuld"><span></span><span></span><span></span><span></span></div>
          <div class="msg" role="status" aria-live="polite" aria-atomic="true"></div>
        </div>
        <div class="keys" role="group" aria-label="Toetsenbord"></div>
        <button type="button" class="exit">Uitloggen</button>
      </div>`;
    const mark = document.querySelector('#hq-opening svg');
    if (mark) ui.querySelector('.brand').prepend(mark.cloneNode(true));
    heading = ui.querySelector('h1');
    output = ui.querySelector('.msg');
    markers = ui.querySelector('.dots');
    signOut = ui.querySelector('.exit');
    keypad = ui.querySelector('.keys');
    for (const key of [...'1234567890','delete']) {
      const button = document.createElement('button');
      button.type='button';
      button.dataset.key=key;
      if (key==='delete') {
        button.setAttribute('aria-label','Wis laatste cijfer');
        button.innerHTML='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-7-7zM12 9l6 6m0-6-6 6"/></svg>';
      } else button.textContent=key;
      button.addEventListener('click',()=>press(key));
      keypad.append(button);
    }
    signOut.onclick = leave;
    ui.addEventListener('click',e=>e.stopPropagation());
    gate.addEventListener('cancel',e=>e.preventDefault());
    gate.addEventListener('close',()=>{if (locked && !gate.open) show()});
    document.body.append(gate);
  };
  function say(message='',error=false) {
    output.textContent=message;
    output.classList.toggle('error',error);
    markers.classList.toggle('bad',error);
  }
  function paint() {
    [...markers.children].forEach((el,i)=>el.classList.toggle('filled',i<digits.length));
    markers.setAttribute('aria-label',digits.length+' van 4 cijfers ingevuld');
    keypad.setAttribute('aria-busy',String(!!attempt || signingOut || Date.now()<resetAt));
  }
  function countdown(){
    clearTimeout(timer);
    if (!locked || signingOut) return;
    const remaining = Math.ceil((resetAt-Date.now())/1000);
    if (remaining>0){
      const seconds=String(remaining%60).padStart(2,'0');
      say('Te veel pogingen. Probeer opnieuw over '+Math.floor(remaining/60)+':'+seconds+'.',true);
      timer=setTimeout(countdown,1000);
    } else {
      resetAt=0;
      if (navigator.onLine===false) say('Maak verbinding met internet om te ontgrendelen.',true);
      else say();
    }
    paint();
  }
  function press(key) {
    if (!locked || document.hidden || attempt || signingOut || Date.now()<resetAt) return;
    if (navigator.onLine===false){digits='';countdown();return}
    clearTimeout(timer);
    say();
    if (key==='delete') digits=digits.slice(0,-1);
    else if (/^[0-9]$/.test(key) && digits.length<4) digits+=key;
    paint();
    if (digits.length===4) verify();
  }
  async function verify() {
    const current=revision, controller=new AbortController();
    attempt=controller;
    const payload={p_pin:digits};
    digits='';
    keypad.setAttribute('aria-busy','true');
    say('Code controleren…');
    const expired=setTimeout(()=>controller.abort(),12000);
    try {
      const response=await sb.rpc('hq_verify_mobile_pin',payload).abortSignal(controller.signal);
      if (current!==revision || !locked || document.hidden || hqLeaving) return;
      if (controller.signal.aborted || response.error || typeof response.data?.ok!=='boolean') {
        if (response.status===401 || response.status===403) say('Log opnieuw in om je code te controleren.',true);
        else say('Controle mislukt. Controleer je verbinding en probeer opnieuw.',true);
        return;
      }
      if (response.data.ok===true) {
        const session=(await sb.auth.getSession()).data?.session;
        if (current!==revision || !locked || document.hidden || hqLeaving || controller.signal.aborted) return;
        if (session?.user?.id!==owner || hqAccount!==owner) {
          say('Je sessie is verlopen. Log opnieuw in.',true);
          return;
        }
        unlock();
      } else if (response.data.retry_after>0) {
        resetAt=Date.now()+response.data.retry_after*1000;
        countdown();
      } else if(response.data.configured===false){
        say('De toegangscode is niet beschikbaar. Probeer het later opnieuw.',true);
      } else say('Onjuiste code. Probeer opnieuw.',true);
    } catch (_) {
      if (current===revision && locked) say('Controle mislukt. Controleer je verbinding en probeer opnieuw.',true);
    } finally {
      clearTimeout(expired);
      payload.p_pin='';
      if (current===revision){attempt=null;paint()}
    }
  }
  function invalidate(){
    ++revision;
    clearTimeout(timer);
    if (attempt) attempt.abort();
    attempt=null;
    digits='';
  }
  function show() {
    if (!gate.open) {
      if (gate.showModal) gate.showModal();
      else gate.setAttribute('open','');
    }
    heading.focus({preventScroll:true});
  }
  function lock(){
    if (!armed || signingOut || hqLeaving) return;
    invalidate();
    locked=true;
    root.setAttribute('data-hq-locked','');
    if (!gate) mount();
    document.getElementById('appView').inert=true;
    countdown();
    show();
  }
  function closeGate(){
    invalidate();
    locked=false;
    resetAt=0;
    document.getElementById('appView').inert=false;
    if (gate?.open) {
      if (gate.close) gate.close();
      else gate.removeAttribute('open');
    }
    root.removeAttribute('data-hq-locked');
  }
  function unlock(){
    const next=pending;
    pending=null;
    if (next) root.classList.add('hq-start');
    closeGate();
    if (next) {
      setTimeout(()=>hqRetry(false),12000);
      next(true);
    }
  }
  function stop(){
    if (!hqLeaving && window.SESSION) return;
    armed=false;
    if (locked) closeGate();
    if (pending) pending(false);
    pending=null;
  }
  async function leave(){
    if (signingOut || !locked) return;
    signingOut=true;
    invalidate();
    paint();
    if (!confirm('Uitloggen op dit toestel? Je hebt daarna je wachtwoord en toegangscode nodig.')) {
      signingOut=false;
      lock();
      return;
    }
    say('Uitloggen…');
    try{
      const result=await sb.auth.signOut({scope:'local'});
      if (result?.error) throw result.error;
      location.reload();
    }catch(_){
      signingOut=false;paint();say('Afmelden mislukt. Controleer je verbinding.',true);
    }
  }
  const owner='77f6201e-8836-46b8-9c7a-0c118c4db61e';
  window.hqMobileLock=Object.freeze({
    request(uid){
      if(uid!==owner)return Promise.resolve(false);
      if (armed) return Promise.resolve(false);
      armed=true;
      return new Promise(resolve=>{pending=resolve;lock()});
    },
    stop
  });
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden || (armed && !locked)) lock();
    else if (locked && !signingOut) {countdown();show()}
  },true);
  window.addEventListener('blur',e=>{if(e.target===window)lock()});
  window.addEventListener('pagehide',lock,true);
  window.addEventListener('pageshow',e=>{if(e.persisted)lock()},true);
  document.addEventListener('freeze',lock,true);
  window.addEventListener('offline',()=>{if(locked && !signingOut)lock()});
  window.addEventListener('online',()=>{if(locked && !attempt && !signingOut)countdown()});
  window.addEventListener('keydown',e=>{
    if (!locked) return;
    e.stopImmediatePropagation();
    if (e.key==='Tab' || (gate.contains(e.target) && (e.key==='Enter'||e.key===' '))) return;
    if (!e.metaKey && !e.ctrlKey && !e.altKey) {
      if (/^[0-9]$/.test(e.key)) {if (!e.repeat)press(e.key)}
      else if (e.key==='Backspace' || e.key==='Delete') press('delete');
    }
    if (!e.metaKey && !e.ctrlKey || e.key.toLowerCase()==='k') e.preventDefault();
  },true);
})();
