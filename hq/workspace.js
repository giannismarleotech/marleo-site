/* Shared navigation, mobile tables and dialog behavior for Marleo HQ. */
const app = document.getElementById('appView');
const content = document.getElementById('mainArea');
const sidebar = document.getElementById('sidebar');
const nav = document.getElementById('mnav');
const scrim = document.getElementById('sbBack');
const backdrop = document.getElementById('mBackdrop');
const dialog = document.getElementById('mBox');
const mobile = matchMedia('(max-width: 860px)');

const style = document.createElement('link');
style.rel = 'stylesheet';
style.href = new URL('./workspace.css', import.meta.url).href;
document.head.append(style);

const header = document.createElement('header');
header.id = 'hqMobileHeader';
header.innerHTML = '<button type="button" class="btn subtle sm" id="hqMobileMenu" aria-label="Menu openen">☰</button><span class="hq-wordmark gtext">Marleo HQ</span><button type="button" class="btn subtle sm">Zoeken</button>';
app.prepend(header);
const search = header.querySelector('button:last-child');
header.querySelector('#hqMobileMenu').addEventListener('click',()=>menu.click());
const openSearch = window.gSearchOpen;
window.gSearchOpen = function () {
  if (SESSION?.role === 'admin') return openSearch.apply(this, arguments);
};
search.addEventListener('click', () => window.gSearchOpen());

nav.setAttribute('aria-label', 'Hoofdnavigatie');
const menu = nav.querySelector('[data-v="more"]');
menu.setAttribute('aria-controls', sidebar.id);
for (const [view, label, icon] of MENU_CLIENT) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.v = view;
  button.dataset.portal = '';
  button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">' + icon + '</svg>' + label;
  nav.insertBefore(button, menu);
}

function refreshNavigation() {
  const admin = SESSION?.role === 'admin';
  const opened = sidebar.classList.contains('open');
  const inApp = app.classList.contains('active');
  sidebar.inert = mobile.matches && !opened;
  nav.hidden = !inApp;
  search.hidden = !admin;
  for (const button of nav.querySelectorAll('button')) {
    const isMenu = button === menu;
    const active = isMenu ? opened : button.dataset.v === VIEW;
    button.hidden = !isMenu && (admin === button.hasAttribute('data-portal'));
    if (isMenu) { button.setAttribute('aria-expanded', String(opened)); header.querySelector('#hqMobileMenu').setAttribute('aria-expanded', String(opened)); }
    else if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
}
const navigationObserver = new MutationObserver(refreshNavigation);
navigationObserver.observe(app, {attributes: true, attributeFilter: ['class']});
navigationObserver.observe(sidebar, {attributes: true, attributeFilter: ['class']});
navigationObserver.observe(nav, {subtree: true, attributes: true, attributeFilter: ['class']});
mobile.addEventListener('change', refreshNavigation);
refreshNavigation();

function prepareTables() {
  for (const table of content.querySelectorAll('table')) {
    const rows = [...table.querySelectorAll('tbody > tr')];
    const labels = [...table.querySelectorAll('thead th')].map(cell => cell.textContent.trim());
    const wrapper = table.parentElement;
    if (wrapper.childElementCount === 1) wrapper.classList.add('hq-scroll-table');
    if (labels.length < 7 || !rows.some(row => row.getAttribute('onclick')?.startsWith('vInvoice('))) continue;
    table.classList.add('hq-invoice-table');
    for (const row of rows) {
      if (row.cells.length !== labels.length || row.hasAttribute('data-hq-ready')) continue;
      row.dataset.hqReady = '';
      row.tabIndex = 0;
      row.addEventListener('keydown', event => {
        if (event.target !== row || (event.key !== 'Enter' && event.key !== ' ')) return;
        event.preventDefault();
        row.click();
      });
      [...row.cells].forEach((cell, index) => {
        if (labels[index]) cell.dataset.hqColumn = labels[index];
      });
    }
  }
  const invoiceSearch = document.getElementById('invSearch');
  if (invoiceSearch) invoiceSearch.setAttribute('aria-label', 'Zoek op factuurnummer of klant');
}
new MutationObserver(prepareTables).observe(content, {childList: true});
prepareTables();

dialog.setAttribute('role', 'dialog');
dialog.setAttribute('aria-modal', 'true');
dialog.setAttribute('aria-labelledby', 'mTitle');
const close = dialog.querySelector('.modal-close');
close.setAttribute('aria-label', 'Venster sluiten');
let opener;
new MutationObserver(() => {
  const open = backdrop.classList.contains('open');
  document.body.classList.toggle('hq-dialog-open', open);
  if (open) {
    if (!dialog.contains(document.activeElement)) {
      opener = document.activeElement;
      close.focus({preventScroll: true});
    }
  } else {
    if (opener?.isConnected) opener.focus({preventScroll: true});
    opener = null;
  }
}).observe(backdrop, {attributes: true, attributeFilter: ['class']});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && sidebar.classList.contains('open') && mobile.matches && !backdrop.classList.contains('open')) {
    event.stopPropagation();
    scrim.click();
    menu.focus();
    return;
  }
  if (event.key !== 'Tab' || !backdrop.classList.contains('open')) return;
  const items = [...dialog.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')]
    .filter(item => !item.disabled && item.tabIndex >= 0 && item.getClientRects().length);
  const first = items[0];
  const last = items.at(-1);
  if (!first) return;
  if (!dialog.contains(document.activeElement) || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}, true);

/* Mobile HQ. Reuse the existing view router and menu permissions. */
const dock=document.createElement('nav');
dock.id='hqDock';
dock.setAttribute('aria-label','Snel naar');
for(const [id,label,path] of [
 ['studio','Start','M3 10 12 3 21 10V21H15V14H9V21H3Z'],
 ['pipeline','Pipeline','M3 4H21L14 12V19L10 21V12Z'],
 ['customers','Klanten','M15 21V19A6 6 0 0 0 3 19V21M13 7A4 4 0 1 1 5 7A4 4 0 0 1 13 7M17 4Q23 7 17 10M18 14Q22 15 21 21'],
 ['analytics','Stats','M4 20V12M12 20V4M20 20V8'],
 ['agentcenter','Agents','M12 3V7M5 7H19Q21 7 21 9V18Q21 20 19 20H5Q3 20 3 18V9Q3 7 5 7M8 12V14M16 12V14']
]){
 const b=document.createElement('button');b.type='button';b.dataset.route=id;
 b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85" aria-hidden="true"><path d="'+path+'"/></svg>'+label;
 b.onclick=()=>{
  if(!mobile.matches||window.SESSION?.role!=='admin')return;
  if(b.hasAttribute('aria-current')){content.scrollTo({top:0,behavior:'auto'});return}
  window.go(id);
  content.scrollTop=0;
 };
 dock.append(b);
}
app.append(dock);
const phoneStyle=document.createElement('style');
phoneStyle.textContent=`
#hqDock{display:none}
@media(max-width:860px){
 html[data-hq-ui] body.hq-phone{
 --ph-bottom:calc(68px + env(safe-area-inset-bottom,0px));--ph-top:calc(56px + env(safe-area-inset-top,0px));
 --ph-panel:#fff;--ph-ink:#262033;--ph-muted:#525064;--ph-accent:#a8244c;--ph-bg:#ffedf1;--ph-edge:#dedde6
 }
 html[data-hq-ui][data-theme=dark] body.hq-phone{--ph-panel:#101018;--ph-ink:#faf9ff;--ph-muted:#c6c5d6;--ph-accent:#ffad83;--ph-bg:#35212b;--ph-edge:#343240}
 html[data-hq-ui] body.hq-phone #appView.active #hqDock{
 display:flex!important;position:fixed;inset:auto 0 0;z-index:85;box-sizing:border-box;height:var(--ph-bottom);
 padding:5px max(5px,env(safe-area-inset-right)) env(safe-area-inset-bottom) max(5px,env(safe-area-inset-left));background:var(--ph-panel)!important;border-top:1px solid var(--ph-edge);box-shadow:0 -4px 20px #0000000a
 }
 html[data-hq-ui] body.hq-phone #appView #hqDock button{position:relative;display:flex!important;flex:1 1 0;min-width:0;align-items:center;justify-content:center;flex-direction:column;gap:4px;height:56px;padding:0!important;font:600 clamp(11px,3vw,13px)/1.2 Inter,system-ui!important;letter-spacing:0!important;color:var(--ph-muted)!important;-webkit-text-fill-color:currentColor!important;background:transparent!important;border:none!important;border-radius:14px;touch-action:manipulation;box-shadow:none!important}
 html[data-hq-ui] body.hq-phone #appView #hqDock button[aria-current]{background:var(--ph-bg)!important;color:var(--ph-accent)!important}
 #hqDock button[aria-current]:before{content:'';position:absolute;top:-6px;background:linear-gradient(95deg,#ff892d,#fa297c);width:32px;height:3px;border-radius:6px}
 #hqDock svg{width:22px;height:22px;color:inherit!important;stroke:currentColor!important}
 html[data-hq-ui] body.hq-phone :is(#mnav,#menuToggle,#hqMobileHeader){display:none!important}
 html[data-hq-ui] body.hq-phone #appView.active #st-workspacebar{height:var(--ph-top)!important;padding:env(safe-area-inset-top) max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left))!important;box-sizing:border-box;z-index:87!important;gap:6px!important}
 html[data-hq-ui] body.hq-phone #appView #st-workspacebar :is(nav,.board-workspace-label){display:none!important}
 html[data-hq-ui] body.hq-phone #appView #st-workspacebar button{height:44px!important;min-height:44px!important;touch-action:manipulation}
 html[data-hq-ui] body.hq-phone #appView.active #mainArea{margin:var(--ph-top) 0 0!important;height:calc(100dvh - var(--ph-top) - var(--ph-bottom))!important;box-sizing:border-box!important;padding:14px max(12px,env(safe-area-inset-right)) 36px max(12px,env(safe-area-inset-left))!important;scroll-padding-block:16px 80px;overflow:auto!important;overscroll-behavior-y:contain}
 html[data-hq-ui] body.hq-phone #appView.active #sidebar.open{display:flex!important;position:fixed!important;inset:0 auto 0 0!important;transform:none!important;width:min(88vw,350px)!important;height:100dvh!important;z-index:105!important;padding:calc(10px + env(safe-area-inset-top)) 12px calc(10px + env(safe-area-inset-bottom))!important;overflow-y:auto!important;overscroll-behavior:contain}
 html[data-hq-ui] body.hq-phone #appView #sidebar #navmenu{overflow:auto!important;min-height:90px;overscroll-behavior:contain}
 html[data-hq-ui] body.hq-phone #appView #sidebar #navmenu button{min-height:46px!important;font-size:15px!important}
 html[data-hq-ui] body.hq-phone #appView #sidebar.open #brand-close{display:block!important;min-height:44px!important;flex-shrink:0}
 html[data-hq-ui] body.hq-phone #sbBack.on{display:block!important;opacity:1!important;pointer-events:auto!important;z-index:102!important}
 html[data-hq-ui] body.hq-phone #marleo-assistant-launcher{bottom:calc(var(--ph-bottom) + 10px)!important;right:12px!important}
 html[data-hq-ui] body.hq-phone :is(#mainArea,#mBox) :is(input:not([type=checkbox],[type=radio],[type=hidden],[type=range],[type=color]),textarea,select){min-height:44px!important;min-width:0!important;max-width:100%!important;font-size:16px!important;box-sizing:border-box}
 html[data-hq-ui] body.hq-phone :is(#mainArea,#mBox) :is(.btn,.tab,.iconbtn,.modal-close){min-height:44px!important;touch-action:manipulation}
 html[data-hq-ui] body.hq-phone #appView #mainArea #alex-desk:not(.ax-fold) .ax-tabs{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto;gap:7px;scroll-snap-type:x proximity;padding:4px 0 8px;overscroll-behavior-inline:contain}
 html[data-hq-ui] body.hq-phone #appView #mainArea #alex-desk .ax-tabs button{flex:none!important;white-space:nowrap!important;font-size:14px!important;padding-inline:14px!important;scroll-snap-align:start;border-radius:24px!important}
 html[data-hq-ui] body.hq-phone #appView #mainArea #alex-desk .ax-list article{padding:14px!important}
 html[data-hq-ui] body.hq-phone #appView #mainArea #alex-desk input{width:100%!important}
 html[data-hq-ui] body.hq-phone #mBackdrop.open{z-index:150!important;align-items:end!important;padding:0!important}
 html[data-hq-ui] body.hq-phone #mBackdrop #mBox{display:flex;flex-direction:column;max-height:calc(100dvh - env(safe-area-inset-top) - 12px)!important;width:100%!important;border-radius:20px 20px 0 0!important;margin:0!important;overflow:hidden}
 body.hq-phone #mBody{min-height:0;overflow:auto!important;overscroll-behavior:contain}
 body.hq-phone #mFoot{padding-bottom:calc(14px + env(safe-area-inset-bottom))!important;flex-wrap:wrap;max-height:35dvh;overflow:auto}
 body.hq-phone #mTitle{overflow-wrap:anywhere;min-width:0}
 body.hq-phone #mainArea :is(.tabs,.hq-scroll-table,.a2tw){max-width:100%;overflow-x:auto;overscroll-behavior-inline:contain}
 body.hq-phone #mainArea .tabs{flex-wrap:nowrap!important}
 body.hq-phone #mainArea .tabs .tab{flex:none}
 body.hq-phone:has(#mainArea :is(input,textarea):focus){--ph-bottom:0px!important}
 html[data-hq-ui] body.hq-phone:has(#mainArea :is(input,textarea):focus) #appView.active #hqDock{display:none!important}
 @media(prefers-reduced-motion:no-preference){
 body.hq-phone #hqDock button{transition:background-color .15s,color .15s,transform .15s}
 body.hq-phone #hqDock button:active{transform:scale(.94)}
 body.hq-phone #sidebar.open{animation:hqSlide .19s ease-out}
 @keyframes hqSlide{from{translate:-24px 0;opacity:.5}to{translate:0;opacity:1}}
 }
}`;
document.head.append(phoneStyle);
function syncPhone(){
 const enabled=mobile.matches&&app.classList.contains('active')&&window.SESSION?.role==='admin'&&!!document.getElementById('st-workspacebar');
 const was=document.body.classList.contains('hq-phone');
 document.body.classList.toggle('hq-phone',enabled);
 if(!enabled&&!was)return;
 const opened=enabled&&sidebar.classList.contains('open');
 scrim.classList.toggle('on',opened);
 dock.inert=opened;
 if(!enabled)return;
 const route=window.VIEW==='dashboard'?'studio':window.VIEW;
 for(const b of dock.children){
 if(b.dataset.route===route)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
}
const phoneWatch=new MutationObserver(syncPhone);
phoneWatch.observe(app,{childList:true,attributes:true,attributeFilter:['class']});
phoneWatch.observe(sidebar,{attributes:true,attributeFilter:['class']});
phoneWatch.observe(content,{childList:true});
phoneWatch.observe(document.body,{attributes:true,attributeFilter:['data-st-view']});
mobile.addEventListener('change',syncPhone);
syncPhone();
