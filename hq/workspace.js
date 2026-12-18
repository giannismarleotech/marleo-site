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
    (document.querySelector('body.hq-phone #brand-more')||menu).focus();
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
 --ph-bottom:calc(62px + env(safe-area-inset-bottom,0px));--ph-top:calc(56px + env(safe-area-inset-top,0px));
 --ph-panel:#fff;--ph-ink:#262033;--ph-muted:#525064;--ph-accent:#a8244c;--ph-bg:#ffedf1;--ph-edge:#dedde6
 }
 html[data-hq-ui][data-theme=dark] body.hq-phone{--ph-panel:#101018;--ph-ink:#faf9ff;--ph-muted:#c6c5d6;--ph-accent:#ffad83;--ph-bg:#35212b;--ph-edge:#343240}
 html[data-hq-ui] body.hq-phone #appView.active #hqDock{
 display:flex!important;position:fixed;inset:auto 0 0;z-index:85;box-sizing:border-box;height:var(--ph-bottom);
 padding:5px max(5px,env(safe-area-inset-right)) env(safe-area-inset-bottom) max(5px,env(safe-area-inset-left));background:var(--ph-panel)!important;border-top:1px solid var(--ph-edge);box-shadow:0 -4px 20px #0000000a
 }
 html[data-hq-ui] body.hq-phone #appView #hqDock button{position:relative;display:flex!important;flex:1 1 0;min-width:0;align-items:center;justify-content:center;flex-direction:column;gap:4px;height:52px;padding:0!important;font:600 clamp(11px,3vw,13px)/1.2 Inter,system-ui!important;letter-spacing:0!important;color:var(--ph-muted)!important;-webkit-text-fill-color:currentColor!important;background:transparent!important;border:none!important;border-radius:14px;touch-action:manipulation;box-shadow:none!important}
 html[data-hq-ui] body.hq-phone #appView #hqDock button[aria-current]{background:var(--ph-bg)!important;color:var(--ph-accent)!important}
 #hqDock button[aria-current]:before{content:'';position:absolute;top:-6px;background:linear-gradient(95deg,#ff892d,#fa297c);width:32px;height:3px;border-radius:6px}
 #hqDock svg{width:22px;height:22px;color:inherit!important;stroke:currentColor!important}
 html[data-hq-ui] body.hq-phone :is(#mnav,#menuToggle,#hqMobileHeader){display:none!important}
 html[data-hq-ui] body.hq-phone #appView.active #st-workspacebar{height:var(--ph-top)!important;padding:env(safe-area-inset-top) max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left))!important;box-sizing:border-box;z-index:87!important;gap:6px!important}
 html[data-hq-ui] body.hq-phone #appView #st-workspacebar :is(nav,.board-workspace-label){display:none!important}
 html[data-hq-ui] body.hq-phone #appView #st-workspacebar button{height:44px!important;min-height:44px!important;touch-action:manipulation}
 html[data-hq-ui] body.hq-phone #appView.active #mainArea{position:fixed!important;inset:var(--ph-top) 0 var(--ph-bottom)!important;margin:0!important;height:auto!important;min-height:0!important;width:100%!important;box-sizing:border-box!important;padding:14px max(12px,env(safe-area-inset-right)) 36px max(12px,env(safe-area-inset-left))!important;scroll-padding-block:12px 20px;overflow:auto!important;overscroll-behavior-y:contain}
 html[data-hq-ui] body.hq-phone #appView.active #sidebar.open{display:flex!important;position:fixed!important;inset:0 auto 0 0!important;transform:none!important;width:min(88vw,350px)!important;height:100dvh!important;z-index:105!important;padding:calc(10px + env(safe-area-inset-top)) 12px calc(10px + env(safe-area-inset-bottom))!important;overflow-y:auto!important;overscroll-behavior:contain}
 html[data-hq-ui] body.hq-phone #appView #sidebar #navmenu{overflow:auto!important;min-height:90px;overscroll-behavior:contain}
 html[data-hq-ui] body.hq-phone #appView #sidebar #navmenu button{min-height:46px!important;font-size:15px!important}
 html[data-hq-ui] body.hq-phone #appView #sidebar.open #brand-close{display:block!important;min-height:44px!important;flex-shrink:0}
 html[data-hq-ui] body.hq-phone #sbBack.on{display:block!important;opacity:1!important;pointer-events:auto!important;z-index:102!important}
 html[data-hq-ui] body.hq-phone #marleo-assistant-launcher{bottom:calc(var(--ph-bottom) + 10px)!important;right:12px!important}
 html[data-hq-ui] body.hq-phone :is(#mainArea,#mBox) :is(input:not([type=checkbox],[type=radio],[type=hidden],[type=range],[type=color]),textarea,select){min-height:44px!important;min-width:0!important;max-width:100%!important;font-size:16px!important;box-sizing:border-box}
 html[data-hq-ui] body.hq-phone :is(#mainArea,#mBox) :is(.btn,.tab,.iconbtn,.modal-close){min-height:44px!important;touch-action:manipulation}
 /* Keep the native filter separate from the wrapping action groups. */
 html[data-hq-ui] body.hq-phone #appView #mainArea {
  & #home-dashboard .home-welcome{
   display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;flex-wrap:nowrap!important;padding:0 0 12px!important;margin:0!important
  }
  & #home-dashboard .home-welcome :is(.home-eyebrow,p){display:none!important}
  & #home-dashboard .home-welcome h1{margin:0!important;font-size:clamp(20px,5.7vw,26px)!important;font-weight:700!important}
  & #home-dashboard #home-refresh{display:flex!important;align-items:center!important;justify-content:center!important;margin:0!important;min-height:44px!important;width:44px!important;flex:none!important;padding:0!important;font-size:0!important;line-height:0!important;gap:0!important}
  & #home-refresh:before{content:"";width:20px;height:20px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' stroke='black' stroke-width='2' fill='none' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21 4v6h-6M3 20v-6h6M4 9a8.6 8.6 0 0 1 14-3l3 4M20 15a8.6 8.6 0 0 1-14 3l-3-4'/%3E%3C/svg%3E") center/contain no-repeat}
  & #home-refresh:disabled{opacity:.5!important}
  & #alex-desk{margin:12px 0 16px!important;padding:12px!important;min-width:0!important}
  & #alex-desk>.ax-brand{display:none}
  & #alex-desk>.ax-flex{gap:8px;display:grid;grid-template-columns:minmax(0,1fr) auto}
  & #alex-desk>.ax-flex h2{font-size:clamp(17px,4.7vw,20px)!important;line-height:1.28!important;overflow-wrap:normal!important}
  & #alex-desk>.ax-flex input{grid-column:1/-1;width:100%!important}
  & #alex-desk .ax-hide{font-size:13px!important}
  & #alex-desk .ax-today{font-size:13px!important;margin:6px 0 10px}
  & #alex-desk #gsm-round>.hq-compact-filter,& #alex-desk:not(.ax-fold)>.hq-compact-filter,& #web-hub>.hq-compact-filter{
   display:block!important;width:100%!important;max-width:100%!important;height:46px!important;min-width:0!important;appearance:auto!important;border-radius:11px!important;padding:0 10px!important;font:600 16px/1.3 system-ui!important;margin:8px 0!important
  }
  & #alex-desk #gsm-round:has(>.hq-compact-filter)>.ax-tabs,& #alex-desk:has(>.hq-compact-filter)>.ax-tabs,& #web-hub:has(>.hq-compact-filter)>.wh-tabs{display:none!important}
  & #alex-desk>.ax-repeated{position:absolute!important;width:1px!important;height:1px!important;clip-path:inset(50%);overflow:hidden}
  & #alex-desk>[aria-live]{font-size:13px!important;margin:10px 0 6px}
  & #alex-desk .ax-list article{padding:12px!important;margin:8px 0 14px!important}
  & #alex-desk article .ax-flex{align-items:flex-start;gap:6px}
  & #alex-desk .ax-flex h3{margin:0!important;font-size:17px!important;line-height:1.35!important}
  & #alex-desk .ax-tag{font-size:12px!important;line-height:1.45!important;padding:4px 8px!important;overflow-wrap:normal}
  & #alex-desk article p:not(.ax-text){font-size:14px!important;line-height:1.45!important;margin:6px 0 10px}
  & #alex-desk article .ax-contact{display:grid;gap:1px;font-size:15px;line-height:1.4;margin:8px 0}
  & #alex-desk article details{padding:3px 0}
  & #alex-desk article summary{min-height:44px;line-height:1.4;padding:11px 0;touch-action:manipulation}
  & #alex-desk .ax-list article .ax-tabs,& #gsm-round .ax-tabs{
   display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch;gap:8px;width:100%;min-width:0;overflow:visible
  }
  & #alex-desk .ax-tabs>:is(button,a),& #alex-desk .ax-flex button,& #web-hub .wh-line>:is(button,a){
   min-width:0!important;min-height:46px!important;height:auto!important;line-height:1.3!important;white-space:normal!important;overflow-wrap:normal!important;word-break:normal!important;
   justify-content:center;text-align:center;padding:10px 6px!important;touch-action:manipulation;font-size:14px!important;gap:6px;letter-spacing:normal
  }
  & #alex-desk .ax-tabs>:last-child:nth-child(odd){grid-column:1/-1}
  & #alex-desk .ax-tabs>a[href^="https://wa.me/"],& #web-hub .wh-line>a[href^="https://wa.me/"]{
   color:#fff!important;background:#076044!important;border:1px solid #269575!important;-webkit-text-fill-color:currentColor!important;font-weight:700!important
  }
  & #alex-desk .ax-quick svg{color:inherit!important;stroke:currentColor!important}
  & #alex-desk .ax-quick span{color:inherit!important;-webkit-text-fill-color:currentColor!important}
  & #alex-desk .ax-quick:has(a[href^="https://wa.me/"]) .ax-main:not(a){background:var(--ax-button)!important;color:var(--ax-ink)!important;border-color:var(--ax-border)!important}
  & #alex-desk article button.ax-more{
   display:flex!important;width:100%;justify-content:space-between;align-items:center;min-height:44px!important;padding:9px 2px!important;color:var(--ax-accent)!important;background:none!important;border:none!important
  }
  & #alex-desk button.ax-more:after{content:'';margin-right:5px;width:8px;height:8px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg) translate(-1px,-1px)}
  & #alex-desk button.ax-more[aria-expanded=true]:after{transform:rotate(225deg)}
  & #alex-desk .ax-list article .ax-more[aria-expanded=false]+.ax-other{display:none!important}
  & #alex-desk article p.ax-hint{margin:8px 0 0!important;font-size:13px!important}
  & #alex-desk .ax-list>button,& #alex-desk>button{width:100%;justify-content:center;min-height:46px!important}
  & #alex-desk>button{margin-bottom:14px}
  & #gsm-round .ax-flex strong{flex-basis:100%;order:-1;text-align:center}
  & #gsm-round .ax-flex button{flex:1}
  & #gsm-round .actions>a.hot{grid-column:1/-1}
  & #alex-desk #gsm-round .actions>:last-child:nth-child(odd){grid-column:auto}
  & #alex-desk #gsm-round .actions>:last-child:nth-child(even){grid-column:1/-1}
  & #gsm-round .result{grid-template-columns:1fr}
  & #sales-board :is(select,input[type=search],input[type=text],input[type=date]){min-height:46px!important;font-size:16px!important;max-width:100%!important;min-width:0!important}
  & #sales-board :is(.sb-deal,.sb-card-top,.sb-card-bottom,.sb-contact){min-width:0;white-space:normal;overflow-wrap:anywhere}
  & #alex-desk .ax-flex h3{flex:1 1 155px}
  & #alex-desk .ax-tag{max-width:100%;text-align:left}
  & #alex-desk .ax-hide{white-space:nowrap!important}
  & #gsm-round :is(textarea,select){min-width:0!important;max-width:100%!important}
  & #web-hub{background:var(--ph-panel)!important;color:var(--ph-ink)!important;padding:12px!important;border:1px solid var(--ph-edge)}
  & #web-hub :is(.wh-label,.wh-info,.wh-info b,.wh-info span,.wh-label b){color:var(--ph-ink)!important;-webkit-text-fill-color:currentColor!important}
  & #web-hub .wh-row{display:block;padding:14px 0;border-color:var(--ph-edge)}
  & #web-hub .wh-line:not(.wh-tabs){display:grid;grid-template-columns:minmax(0,1fr);margin-top:10px}
  & #web-hub .wh-line :is(p,textarea){margin:0;width:100%;min-width:0;text-align:left}
  & #web-hub .wh-line button{background:var(--ph-bg)!important;color:var(--ph-ink)!important;border-color:var(--ph-edge)!important}
  & #web-hub #alex-desk{padding:0!important;border:none!important;background:transparent!important;box-shadow:none!important}
  & #sales-board .sb-heading button,& :is(.sb-heading,.sb-toolbar,.sb-filters,.sr-service,.st-section-nav,.home-panel,.ac-page) button{min-height:44px!important;touch-action:manipulation}
  @media(max-width:359px){
   & #alex-desk .ax-quick svg{display:none}
   & #alex-desk .ax-list article{padding:10px!important}
   & #alex-desk button.ax-hide{padding:7px!important}
   & #alex-desk .ax-list article .ax-other{grid-template-columns:1fr}
  }
  @media(min-width:640px){
   & #alex-desk .ax-list article .ax-quick{grid-template-columns:repeat(4,minmax(0,1fr))}
   & #alex-desk .ax-list article .ax-quick>:last-child{grid-column:auto}
  }
 }
 html[data-hq-ui] body.hq-phone #mBackdrop.open{z-index:150!important;align-items:end!important;padding:0!important}
 html[data-hq-ui] body.hq-phone #mBackdrop #mBox{display:flex;flex-direction:column;max-height:calc(100dvh - env(safe-area-inset-top) - 12px)!important;width:100%!important;border-radius:20px 20px 0 0!important;margin:0!important;overflow:hidden}
 body.hq-phone #mBody{min-height:0;overflow:auto!important;overscroll-behavior:contain}
 body.hq-phone #mFoot{padding-bottom:calc(14px + env(safe-area-inset-bottom))!important;flex-wrap:wrap;max-height:35dvh;overflow:auto}
 body.hq-phone #mTitle{overflow-wrap:anywhere;min-width:0}
 body.hq-phone #mainArea :is(.tabs,.hq-scroll-table,.a2tw){max-width:100%;overflow-x:auto;overscroll-behavior-inline:contain}
 body.hq-phone #mainArea .tabs{flex-wrap:nowrap!important}
 body.hq-phone #mainArea .tabs .tab{flex:none}
 body.hq-phone:has(#mainArea :is(input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=button],[type=submit]),textarea):focus){--ph-bottom:0px!important}
 html[data-hq-ui] body.hq-phone:has(#mainArea :is(input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=button],[type=submit]),textarea):focus) #appView.active #hqDock{display:none!important}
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
