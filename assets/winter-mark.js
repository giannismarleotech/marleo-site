/* Marleo · Winter 2026. A suspended, gilded ornament in the original lettering. */
(() => {
  'use strict';
  const end=Date.parse('2027-01-03T00:00:00+01:00');
  const newYear=Date.parse('2027-01-01T00:00:00+01:00');
  const hero=document.querySelector('.eu-home .eu-hero');
  const signature=hero?.querySelector('.eu-brand-signature');
  const word=signature?.querySelector('.eu-wordmark');
  if(!word||word.textContent!=='MARLEO'||Date.now()>=end||document.getElementById('ml-winter'))return;
  const language=document.documentElement.lang.slice(0,2);
  const wishes=({nl:['Fijne feestdagen','Gelukkig 2027'],fr:['Joyeuses fêtes','Bonne année 2027']})[language]||['Happy holidays','Happy New Year'];
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const art=document.createElement('div');
  art.id='ml-winter';
  art.setAttribute('aria-hidden','true');
  const ornament=new Image();
  ornament.alt='';
  ornament.decoding='async';
  ornament.src='/assets/marleo-noel-26.webp';
  const sheet=document.createElement('style');
  sheet.textContent=`
    .eu-home .eu-hero .eu-brand-signature.ml-winter-on .word{
      clip-path:inset(-20% var(--ml-cut) -20% -10%);
      animation:none;transform:none;
    }
    #ml-winter,#ml-winter *{box-sizing:border-box;pointer-events:none;user-select:none}
    #ml-winter{position:absolute;inset:0;isolation:isolate;line-height:1;z-index:1}
    #ml-winter .pendant{position:absolute;left:var(--ml-x);top:var(--ml-y);width:var(--ml-size);aspect-ratio:1;transform-origin:50% var(--ml-pin)}
    #ml-winter .pendant:before{content:"";position:absolute;top:calc(var(--ml-pin) - 25px);bottom:95%;left:calc(50% - .5px);width:1px;background:linear-gradient(180deg,#fbd99433,#ffdb8dcd)}
    #ml-winter .pendant:after{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(closest-side,#e5283c45 47%,#f512330c 86%,transparent);transform:scale(1.38)}
    #ml-winter img{position:absolute;display:block;width:100%;height:auto;max-width:none;inset:0;margin:0;padding:0;filter:drop-shadow(0 .035em .025em #0003)}
    #ml-winter .glint{position:absolute;left:32%;top:29%;width:17%;aspect-ratio:1;background:radial-gradient(closest-side,#fffff0aa,transparent);transform:translate(-50%,-50%);opacity:.28;mix-blend-mode:screen}
    #ml-winter .glint:before,#ml-winter .glint:after{content:"";position:absolute;inset:0;background:#fff8db;clip-path:polygon(47% 47%,50% 1%,53% 47%,100% 50%,53% 53%,50% 99%,47% 53%,0 50%)}
    #ml-winter .glint:after{transform:rotate(45deg) scale(.43);opacity:.74}
    #ml-winter .gilt{top:41%;left:66%;width:12%;opacity:0}
    #ml-winter .wish{display:flex;align-items:center;justify-content:center;position:absolute;top:calc(100% + clamp(22px,3vw,40px));transform:translateY(-50%);white-space:nowrap;inset-inline:0;color:#ffdfbe;gap:clamp(11px,1.3vw,20px);font:500 clamp(14px,1.44vw,22px)/1.2 Inter,system-ui,sans-serif;letter-spacing:-.02em}
    #ml-winter .wish:before,#ml-winter .wish:after{content:"";width:clamp(30px,5.25vw,85px);height:1px;background:linear-gradient(90deg,transparent,#ffc187aa)}
    #ml-winter .wish:after{transform:rotate(180deg)}
    #ml-winter .dust{position:absolute;inset:-72px calc(50% - 50vw) -12px;isolation:isolate;z-index:-2}
    #ml-winter .dust i{display:block;position:absolute;background:#fff7e2;border-radius:100%;aspect-ratio:1}
    #ml-winter .dust i.soft{filter:blur(1.8px);background:#ffd6b0}
    #ml-winter .dust i.far{box-shadow:0 0 5px #ffe4c9}
    @media print{#ml-winter{display:none}.eu-home .eu-hero .eu-brand-signature.ml-winter-on .word{clip-path:none}}
  `;
  art.innerHTML='<div class="dust"></div><div class="pendant"><i class="glint"></i><i class="glint gilt"></i></div><div class="wish"></div>';
  const swing=art.querySelector('.pendant'),dust=art.querySelector('.dust'),wish=art.querySelector('.wish');
  swing.prepend(ornament);
  const flights=[];
  const anim=(element,frames,duration,delay=0,easing='ease-in-out')=>{
    if(!motion.matches&&element.animate)flights.push(element.animate(frames,{duration,delay,easing,fill:'backwards'}));
  };
  let resize,timer,frame;
  const season=()=>{
    clearTimeout(timer);
    const now=Date.now();
    if(now>=end) {
      signature.classList.remove('ml-winter-on');
      art.remove();sheet.remove();resize?.disconnect();cancelAnimationFrame(frame);
      window.removeEventListener('resize',queue);window.removeEventListener('pageshow',season);
      motion.removeEventListener?.('change',stop);return;
    }
    wish.textContent=wishes[Number(now>=newYear)];
    timer=setTimeout(season,(now>=newYear?end:newYear)-now+25);
  };
  function fit(){
    // The range uses the rendered Inter font and its real letter spacing at any width.
    const range=document.createRange(),node=word.firstChild;
    range.setStart(node,5);range.setEnd(node,6);
    const bounds=range.getBoundingClientRect(),box=signature.getBoundingClientRect();
    const em=parseFloat(getComputedStyle(word).fontSize);
    if(!bounds.width||!em)return;
    const size=.954*em;
    const center=bounds.left-box.left+bounds.width/2+.071*em;
    const top=(word.offsetHeight-size)/2;
    const pivot=hero.getBoundingClientRect().top-box.top-top;
    signature.style.setProperty('--ml-cut',Math.max(0,box.right-bounds.left-.013*em)+'px');
    art.style.setProperty('--ml-size',size+'px');
    art.style.setProperty('--ml-x',(center-size/2)+'px');
    art.style.setProperty('--ml-y',top+'px');
    art.style.setProperty('--ml-pin',pivot+'px');
    signature.classList.add('ml-winter-on');
  }
  function queue(){cancelAnimationFrame(frame);frame=requestAnimationFrame(fit);}
  function stop(){if(motion.matches)flights.splice(0).forEach(f=>f.cancel());}
  function animate() {
    // Damped oscillation about the top of the thread, settling into the O.
    const delay=document.querySelector('.ml-intro')?Math.max(0,840-performance.now()):0;
    const pendulum=Array.from({length:121},(_,i)=>{
      const t=i/120, a=-8.5*Math.exp(-5*t)*Math.cos(5.5*Math.PI*t);
      return {transform:'rotate('+a.toFixed(3)+'deg)'};
    });
    anim(swing,pendulum,4350,delay,'linear');
    anim(wish,[{opacity:0,transform:'translateY(calc(-50% + 6px))'},{opacity:1,transform:'translateY(-50%)'}],770,delay+180,'cubic-bezier(.25,.68,.32,1)');
    for(const [i,el] of [...art.querySelectorAll('.glint')].entries()){
      anim(el,[{opacity:0,transform:'translate(-50%,-50%) rotate(-18deg) scale(.3)'},{opacity:.95,offset:.46,transform:'translate(-50%,-50%) rotate(9deg) scale(1.05)'},{opacity:i?0:.28,transform:'translate(-50%,-50%) rotate(28deg) scale(.8)'}],1380,delay+300+i*1320);
    }
    // A sparse, deterministic field. The centre and reading area stay clear.
    let seed=3841; const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
    const mobile=hero.clientWidth<700;
    for(let i=0;i<(mobile?36:78);i++){
      const dot=document.createElement('i');
      const x=rnd(), y=rnd(), depth=rnd();
      if(x>.14 && x<.86 && y>.81)continue;
      const front=depth>.9;
      const alpha=front ? .34 : .21+rnd()*.55;
      const size=(front?5+rnd()*3:1.1+2*depth)*(mobile ? .85 : 1);
      const distance=(mobile?20:38)*(1+depth*1.6);
      dot.className=front?'soft':'far';
      dot.style.cssText='left:'+x*100+'%;top:'+y*100+'%;width:'+size+'px;opacity:'+alpha;
      dust.append(dot);
      const drift=(rnd()-.38)*distance*.45;
      anim(dot,[{opacity:0,transform:'translate('+drift+'px,-'+distance+'px)'},{opacity:alpha,offset:.3},{opacity:alpha,transform:'translate(0,0)'}],3250+rnd()*1180,delay,'cubic-bezier(.19,.42,.44,1)');
    }
  }
  Promise.all([ornament.decode(),document.fonts.ready]).then(()=>{
    if(!signature.isConnected||Date.now()>=end)return;
    document.head.append(sheet);signature.append(art);season();fit();
    if(window.ResizeObserver){resize=new ResizeObserver(queue);resize.observe(word);}
    window.addEventListener('resize',queue,{passive:true});
    window.addEventListener('pageshow',season);
    motion.addEventListener?.('change',stop);
    animate();
  }).catch(()=>{signature.classList.remove('ml-winter-on');art.remove();sheet.remove();});
})();
