(function(){
 'use strict';
 var hero=document.querySelector('.ai-brand-hero');
 if(!hero)return;
 var fine=window.matchMedia('(pointer:fine)'),reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 var tx=0,ty=0,x=0,y=0,frame=0;
 function paint(){
  frame=0;x+=(tx-x)*.1;y+=(ty-y)*.1;
  hero.style.setProperty('--brand-x',(x*4).toFixed(2)+'px');
  hero.style.setProperty('--brand-y',(y*2).toFixed(2)+'px');
  hero.style.setProperty('--tilt-x',(-y*8).toFixed(2)+'deg');
  hero.style.setProperty('--tilt-y',(x*12).toFixed(2)+'deg');
  if(Math.abs(tx-x)>.002||Math.abs(ty-y)>.002)frame=requestAnimationFrame(paint);
 }
 function reset(){tx=ty=x=y=0;if(frame)cancelAnimationFrame(frame);frame=0;['--brand-x','--brand-y','--tilt-x','--tilt-y','--mx','--my'].forEach(function(k){hero.style.removeProperty(k)})}
 hero.addEventListener('pointermove',function(e){
  if(!fine.matches||reduced.matches||e.pointerType==='touch')return;
  var rect=hero.getBoundingClientRect();
  var px=Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width)),py=Math.min(1,Math.max(0,(e.clientY-rect.top)/rect.height));
  tx=px-.5;ty=py-.5;
  hero.style.setProperty('--mx',(px*100).toFixed(1)+'%');hero.style.setProperty('--my',(py*100).toFixed(1)+'%');
  if(!frame)frame=requestAnimationFrame(paint);
 },{passive:true});
 hero.addEventListener('pointerleave',function(){tx=ty=0;if(!frame&&!reduced.matches)frame=requestAnimationFrame(paint)});
 document.addEventListener('visibilitychange',function(){if(document.hidden)reset()});
 reduced.addEventListener('change',reset);fine.addEventListener('change',reset);
})();

/* Public brand opener. Never delays navigation, forms or access to content. */
(function(){
 'use strict';
 var reduced=matchMedia('(prefers-reduced-motion: reduce)'),intro=null,timer;
 var css=document.createElement('link');css.rel='stylesheet';css.href='/assets/brand-motion.css?v=20261205';document.head.appendChild(css);
 function remove(){if(intro){intro.remove();intro=null;}clearTimeout(timer);}
 function start(){
  if(reduced.matches||document.hidden||location.hash)return;
  try{if(sessionStorage.getItem('marleo-intro-seen'))return;sessionStorage.setItem('marleo-intro-seen','1');}catch(e){return;}
  var source=document.querySelector('.hdr .logo svg');if(!source)return;
  intro=document.createElement('div');intro.className='ml-intro';intro.setAttribute('aria-hidden','true');
  var brand=document.createElement('div');brand.className='ml-intro-brand';var icon=source.cloneNode(true);
  icon.querySelectorAll('[id]').forEach(function(n){var old=n.id;n.id='intro-'+old;icon.querySelectorAll('[stroke],[fill]').forEach(function(p){['stroke','fill'].forEach(function(a){if(p.getAttribute(a)==='url(#'+old+')')p.setAttribute(a,'url(#intro-'+old+')');});});});
  brand.appendChild(icon);var word=document.createElement('div');word.className='ml-intro-word';word.innerHTML='marleo<span>.tech</span>';brand.appendChild(word);intro.appendChild(brand);document.body.appendChild(intro);
  timer=setTimeout(remove,1400);
 }
 css.addEventListener('load',start,{once:true});
 document.addEventListener('pointerdown',remove,{passive:true});document.addEventListener('keydown',remove);
 window.addEventListener('pageshow',function(e){if(e.persisted)remove();});
 document.addEventListener('visibilitychange',function(){if(document.hidden)remove();});
 reduced.addEventListener('change',function(){if(reduced.matches)remove();});
 document.addEventListener('click',function(e){var a=e.target.closest('a,button');if(!a||reduced.matches)return;a.classList.remove('ml-press');requestAnimationFrame(function(){a.classList.add('ml-press');setTimeout(function(){a.classList.remove('ml-press');},260);});});
})();
