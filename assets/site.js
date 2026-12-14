(function(){
var d=document,h=d.documentElement,L=h.lang||'nl',UI=window.__UI||{};
function $(s,r){return (r||d).querySelector(s)}function $$(s,r){return [].slice.call((r||d).querySelectorAll(s))}

/* Replace decorative marks in the shared public UI without touching copy or icons with other meanings. */
var markDirections={'→':'next','➜':'next','←':'back','↗':'external','↓':'down','↑':'up','×':'close'};
function mark(direction){
 var el=d.createElement('span');
 el.className='marleo-mark marleo-mark--'+direction;
 el.setAttribute('aria-hidden','true');
 return el;
}
function applyMarks(){
 $$('a svg,button svg').forEach(function(svg){
  var path=svg.querySelector(':scope > path:only-child');
  if(!path)return;
  var shape=path.getAttribute('d');
  if(shape==='M2 8h11M9 4l4 4-4 4')svg.replaceWith(mark('next'));
  if(shape==='M5 11 11 5M6 5h5v5')svg.replaceWith(mark('external'));
 });
 var walker=d.createTreeWalker(d.body,NodeFilter.SHOW_TEXT);
 var nodes=[],node;
 while((node=walker.nextNode())){
  var parent=node.parentElement;
  if(/[→➜←↗↑↓×]/.test(node.data)&&parent.closest('a,button,summary')&&!parent.closest('script,style,svg,pre,code'))nodes.push(node);
 }
 nodes.forEach(function(text){
  var parent=text.parentElement;
  var close=parent.closest('button[aria-label]');
  var fragment=d.createDocumentFragment();
  text.data.split(/([→➜←↗↑↓×])/).forEach(function(part){
   if(!part)return;
   if(markDirections[part]&&(part!=='×'||(close&&close.textContent.trim()==='×')))fragment.appendChild(mark(markDirections[part]));
   else fragment.appendChild(d.createTextNode(part));
  });
  text.replaceWith(fragment);
 });
}
applyMarks();

/* oude #/pagina-links doorsturen */
var hs=location.hash.replace(/^#\/?/,'');if(hs&&/^[a-z0-9-]+$/.test(hs)&&$('a[data-slug="'+hs+'"]')){location.replace($('a[data-slug="'+hs+'"]').getAttribute('href'));return}

/* taalkeuze onthouden */
$$('.langs a').forEach(function(a){a.addEventListener('click',function(){try{localStorage.setItem('mlang',a.getAttribute('hreflang'))}catch(e){}})});
try{localStorage.setItem('mlang',L)}catch(e){}
/* subpagina's (afspraak, privacy...) in dezelfde taal openen */
$$('a[href^="/afspraak"],a[href^="/privacy"],a[href^="/voorwaarden"],a[href^="/nis2"]').forEach(function(a){var u=a.getAttribute('href');if(u.indexOf('lang=')<0)a.setAttribute('href',u+(u.indexOf('?')<0?'?':'&')+'lang='+L)});

/* header + voortgangsbalk */
var hdr=$('.hdr'),pg=$('.prog'),tick=false;
function onScroll(){tick=false;var y=window.scrollY||0;if(hdr)hdr.classList.toggle('sc',y>8);if(pg){var m=h.scrollHeight-innerHeight;pg.style.transform='scaleX('+(m>0?Math.min(1,y/m):0)+')'}}
addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(onScroll)}},{passive:true});onScroll();

/* Dropdown and mobile navigation: consistent state, keyboard and focus. */
function closeDropdowns(){ $$('.dd.open').forEach(function(x){x.classList.remove('open');var b=$('button',x);if(b)b.setAttribute('aria-expanded','false')}) }
$$('.dd').forEach(function(p){
 var b=$('button',p);if(!b)return;
 function open(){closeDropdowns();p.classList.add('open');b.setAttribute('aria-expanded','true')}
 function close(){p.classList.remove('open');b.setAttribute('aria-expanded','false')}
 b.addEventListener('click',function(e){e.stopPropagation();if(p.classList.contains('open'))close();else open()});
 p.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse'&&!p.contains(d.activeElement))close()});
 p.addEventListener('focusout',function(e){if(!p.contains(e.relatedTarget))close()});
 b.addEventListener('keydown',function(e){if(e.key==='ArrowDown'){e.preventDefault();open();var first=$('a',p);if(first)first.focus()}});
 p.addEventListener('keydown',function(e){if(e.key==='Escape'){e.stopPropagation();close();b.focus()}});
});
d.addEventListener('click',closeDropdowns);
var sh=$('.sheet'),sheetOpener=null;
if(sh){sh.id=sh.id||'ml-navigation';sh.inert=true;sh.setAttribute('role','dialog');sh.setAttribute('aria-label',L==='fr'?'Navigation':L==='en'?'Navigation':'Navigatie')}
function sheetBackground(disabled){[$('main'),$('.hdr'),$('.ftr')].forEach(function(el){if(el)el.inert=disabled})}
function openSheet(e){if(!sh)return;sheetOpener=e&&e.currentTarget||d.activeElement;sh.scrollTop=0;sheetOpener.setAttribute('aria-expanded','true');sh.inert=false;sh.classList.add('open');sh.setAttribute('aria-hidden','false');sh.setAttribute('aria-modal','true');h.style.overflow='hidden';sheetBackground(true);var x=$('.x',sh);if(x)x.focus()}
function closeSheet(){if(!sh||!sh.classList.contains('open'))return;sh.classList.remove('open');sh.setAttribute('aria-hidden','true');sh.removeAttribute('aria-modal');sh.inert=true;h.style.overflow='';sheetBackground(false);if(sheetOpener){sheetOpener.setAttribute('aria-expanded','false');sheetOpener.focus({preventScroll:true})}}
$$('.burger').forEach(function(b){if(sh)b.setAttribute('aria-controls',sh.id);b.setAttribute('aria-expanded','false');b.addEventListener('click',openSheet)});
$$('.sheet details').forEach(function(item){item.addEventListener('toggle',function(){if(item.open){$$('.sheet details').forEach(function(other){if(other!==item)other.open=false});requestAnimationFrame(function(){if(!item.open||!sh.classList.contains('open'))return;var y=item.getBoundingClientRect().top-$('.sheet-top',sh).getBoundingClientRect().bottom;if(y<0||y>sh.clientHeight*.45)sh.scrollBy({top:y-8,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})})}})});
addEventListener('resize',function(){if(sh&&sh.classList.contains('open')&&sheetOpener&&!sheetOpener.getClientRects().length)closeSheet()});
addEventListener('pagehide',closeSheet);
$$('.sheet .x, .sheet a').forEach(function(b){b.addEventListener('click',closeSheet)});
d.addEventListener('keydown',function(e){
 if(e.key==='Escape'){closeDropdowns();closeSheet()}
 if(e.key==='Tab'&&sh&&sh.classList.contains('open')){
  var focusable=$$('a,button,summary,input,select,textarea,[tabindex="0"]',sh).filter(function(el){return !el.disabled&&el.getClientRects().length});
  var first=focusable[0],last=focusable[focusable.length-1];
  if(e.shiftKey&&d.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&d.activeElement===last){e.preventDefault();first.focus()}
 }
});

/* reveal bij scrollen */
if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target)}})},{rootMargin:'0px 0px 96px 0px',threshold:0});
 $$('.rv').forEach(function(el){io.observe(el)});
}else $$('.rv').forEach(function(el){el.classList.add('in')});

/* Hero movement lives in brand-header.js and stays scoped to the header. */

/* contactformulier -> aanvraag (+ WhatsApp-bevestiging na opt-in) */
var API='https://ufzwdhbrmycjtlewstaw.supabase.co/functions/v1/';
var f=$('#cform');
if(f)f.addEventListener('submit',async function(e){e.preventDefault();if(f.dataset.busy==='true')return;var m=$('.fmsg',f),b=$('button[type=submit]',f),g=function(n){return (f.elements[n]||{}).value||''};
 var data={naam:g('naam'),bedrijf:g('bedrijf'),email:g('email').trim().toLowerCase(),telefoon:g('telefoon'),bericht:g('bericht'),bron:'marleo.tech',website_url:g('website_url')};
 $$('[aria-invalid]',f).forEach(function(el){el.removeAttribute('aria-invalid')});
 if(data.email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email)){m.textContent=UI.required;f.elements.email.setAttribute('aria-invalid','true');f.elements.email.focus();return}
 if(!data.naam.trim()||(!data.email&&!data.telefoon.trim())){m.textContent=UI.required;var invalid=!data.naam.trim()?f.elements.naam:f.elements.email;invalid.setAttribute('aria-invalid','true');invalid.focus();return}
 var o=b.textContent;f.dataset.busy='true';f.setAttribute('aria-busy','true');b.disabled=true;b.textContent=UI.sending;var controller=new AbortController(),timeout=setTimeout(function(){controller.abort()},20000);
 try{var r=await fetch(API+'aanvraag',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});var j=await r.json();if(!r.ok||!j.ok)throw Error('Request failed');
  var wa=f.elements.waopt;if(wa&&wa.checked&&data.telefoon.trim())fetch(API+'whatsapp',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({optin:'lead',email:data.email,telefoon:data.telefoon})}).catch(function(){});
  f.reset();m.textContent=UI.sent}catch(x){m.textContent=UI.err}
 clearTimeout(timeout);delete f.dataset.busy;f.removeAttribute('aria-busy');b.disabled=false;b.textContent=o});

/* domeincheck */
var df=$('#domform');
if(df)df.addEventListener('submit',async function(e){e.preventDefault();var out=$('#domres'),inp=df.elements.q,b=$('button',df),U=UI.dom||{};
 var raw=(inp.value||'').trim().toLowerCase().replace(/^https?:\/\//,'').replace(/^www\./,'').replace(/\/.*$/,'');
 if(!raw||!/^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)*$/.test(raw)){out.innerHTML='<p class="muted">'+U.invalid+'</p>';return}
 var names=raw.indexOf('.')>=0?[raw]:['be','nl','com','eu'].map(function(t){return raw+'.'+t});
 b.disabled=true;b.textContent=U.checking;out.innerHTML=names.map(function(n){return '<div><b>'+n+'</b><em>'+U.st.checking+'</em></div>'}).join('');
 var res=await Promise.all(names.map(async function(n){try{var r=await fetch('https://dns.google/resolve?name='+encodeURIComponent(n)+'&type=NS'),j=await r.json();if(j.Status===3)return[n,'free'];if(j.Status===0&&j.Answer)return[n,'taken'];var r2=await fetch('https://dns.google/resolve?name='+encodeURIComponent(n)+'&type=A'),j2=await r2.json();if(j2.Status===3)return[n,'free'];return[n,j2.Answer?'taken':'unknown']}catch(x){return[n,'error']}}));
 var col={free:'#22c27a',taken:'#ff2a86'};
 out.innerHTML=res.map(function(r){return '<div class="'+(r[1]==='free'?'free':'')+'"><b>'+r[0]+'</b><em style="color:'+(col[r[1]]||'#8f8b93')+'">'+U.st[r[1]]+'</em></div>'}).join('')+(res.some(function(r){return r[1]==='free'})?'<a class="btn btn-p" href="'+U.ctaHref+'">'+U.cta+'</a>':'');
 b.disabled=false;b.textContent=U.button});
})();

;(()=>{const root=document.querySelector('#walk[data-lab]');if(!root)return
const steps=[...root.querySelectorAll('.steps button')],frames=[...root.querySelectorAll('.scene')],play=root.querySelector('.play'),next=root.querySelector('.advance'),line=root.querySelector('.line'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
let active=0,clock
function pause(){clearInterval(clock);clock=null;play.textContent=active===3?play.dataset.replay:play.dataset.play;play.setAttribute('aria-pressed','false')}
function show(i){active=i;frames.forEach((f,j)=>{f.hidden=i!==j;steps[j].setAttribute('aria-pressed',String(i===j))})
line.style.transform='scaleX('+((i+1)/4)+')'
next.textContent=i===3?steps[0].textContent.replace(/^01/,''):next.dataset.next
if(!reduce.matches)frames[i].querySelector('.paper').animate([{opacity:.3,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:380,easing:'ease-out'})
if(i===3||!clock)pause()}
steps.forEach((b,i)=>b.onclick=()=>{pause();show(i)})
next.onclick=()=>{pause();show((active+1)%4)}
play.onclick=()=>{if(clock)return pause();if(active===3)show(0);play.textContent=play.dataset.pause;play.setAttribute('aria-pressed','true');clock=setInterval(()=>show(active+1),6200)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
if('IntersectionObserver' in window)new IntersectionObserver(items=>{if(!items[0].isIntersecting)pause()}).observe(root)
root.classList.add('interactive');show(0)})()