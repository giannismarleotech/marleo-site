// Each room is drawn in local coordinates. Only a confirmed job moves hands and screen data.
export const palettes=[
 ['#80dfff','#4178c5','#f6bc89','#3a223a'],['#ffb96f','#f36b47','#aa603c','#1d1b32'],
 ['#84edcf','#218e98','#feb775','#412638'],['#ffa5c4','#d65085','#ffc29c','#b05c35'],
 ['#d4a9ff','#8967da','#9c533e','#281c35'],['#a6ceff','#4c7deb','#e79968','#392735'],
 ['#ffe387','#f39a42','#f8c68a','#9d482e'], ['#ffb3cb','#cf4360','#ecaf80','#27192e'],['#7fe3ec','#2189c8','#ae6844','#251829'],['#bcb8fd','#6556ca','#fab68d','#9e4b38'],['#ffb46e','#d27745','#bb7549','#211f2d'],['#a1edb7','#329e78','#fac392','#492537']
];
for(let i=0;i<12;i++){
 const [,coat,skin,hair]=palettes[(i+3)%12];
 palettes.push([['#ffce87','#8db1ff','#92e9c4','#ff96e2'][i%4],i===0?'#394f81':coat,skin,hair]);
}
const repeat=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('');
export function skyline(){
 let k=791;
 const rand=()=>((k=k*16807%2147483647)/2147483647);
 return '<svg class="sky" viewBox="0 0 1000 550" preserveAspectRatio="none" aria-hidden="true">'+
 repeat(52,()=>'<circle cx="'+rand()*1000+'" cy="'+rand()*195+'" r="'+(.4+rand())+'" opacity="'+rand()+'" fill="#fff"/>')+
 repeat(3,z=>repeat(30,i=>{
  const x=i*36-15,y=84+z*98+rand()*138;
  return '<g transform="translate('+x+' '+y+')" fill="'+['#453c66','#282c50','#171f39'][z]+'"><path d="M0 500V0H6V-7H16V-29h2V-7H30V0H39V500"/>'+
   repeat(17,()=>'<rect x="'+(4+Math.floor(rand()*5)*6)+'" y="'+(5+Math.floor(rand()*27)*7)+'" width="3" height="3" fill="'+(rand()>.42?'#ffc981':'#97c2ff')+'" opacity="'+rand()*.83+'"/>')+'</g>'
 }))+'</svg>';
}
export function room(i){
 const [light,coat,skin,hair]=palettes[i],g='of'+i,flip=i%2;
 const screen=i===12?'<path d="M3 9L10 15L19 4L29 15L37 9L32 23H8Z"/>':i===13?'<rect x="4" y="5" width="32" height="21" rx="3"/><path d="M4 12H36M11 2V8M29 2V8M12 19H17"/>':i===14?'<path d="M6 22L8 16A13 11 0 1 1 15 24L6 27ZM15 9Q13 17 26 19"/>':[
 '<rect x="4" y="5" width="32" height="19" rx="2"/><path d="M4 6L20 17L36 6"/>',
 '<circle cx="18" cy="12" r="8"/><path d="M24 18l7 7M14 12h8m-4-4v8"/>',
 '<path d="M4 5H32M4 10H23M4 15H20M4 20H13"/><circle cx="31" cy="19" r="5"/>',
 '<path d="M3 23L13 14L18 17L34 5M24 5H34V15"/>',
 '<path d="M3 12H11L29 5V24L11 18H3ZM11 18L15 25M33 10Q38 14 33 19"/>',
 '<path d="M1 15H9L14 3L20 26L25 11L30 15H39"/>',
 '<path d="M3 6L6 9L11 3M3 16L6 19L11 13M15 7H36M15 17H30M15 25H27"/>'
 ][i%7];
 const plant='<path fill="#19665e" d="M0 0Q-28-25-20-30Q-3-22 0 0M0 0Q23-28 17-34Q1-22 0 0"/><path fill="#47ba9d" d="M0 0Q-12-47 1-49Q11-28 0 0M0 0Q20-23 23-19Q19-5 0 0"/><path fill="#a5b7cd" d="M-11-3H11L8 16H-8Z"/><path stroke="#e8e8ef" stroke-width="4" d="M-12-3H12"/>';
 const hairdo=[
 'M62 65Q52 32 76 33Q99 29 99 57L89 46L78 56L75 70H61Z',
 'M62 59Q53 51 59 44Q56 30 69 34Q77 24 83 32Q102 27 100 46H77V57Z',
 'M61 70V42Q66 29 82 32Q99 32 99 47H78L74 57L72 72Z',
 'M61 54V41Q59 35 73 35L96 28Q103 38 94 44L76 46V58Z',
 'M56 79Q49 50 58 38Q69 23 88 34Q101 35 100 51L86 43L74 58L78 77Z',
 'M61 57V37Q63 30 92 33Q100 36 99 45L75 44V58Z',
 'M61 73Q55 36 72 35Q95 29 100 48Q94 45 90 40L75 56L73 75Z'
 ][i%7];
 return `<svg viewBox="0 0 220 145" aria-hidden="true">
 <defs>
 <linearGradient id="${g}wall" x2="0" y2="1"><stop stop-color="#111b32"/><stop offset="1" stop-color="#475976"/></linearGradient>
 <linearGradient id="${g}floor" x2="0" y2="1"><stop stop-color="#53627a"/><stop offset="1" stop-color="#25314a"/></linearGradient>
 <linearGradient id="${g}coat" x2="1" y2=".6"><stop stop-color="${coat}"/><stop offset="1" stop-color="${light}"/></linearGradient>
 <radialGradient id="${g}wash"><stop stop-color="${light}" stop-opacity=".55"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient></defs>
 <g transform="${flip?'translate(220 0) scale(-1 1)':''}">
 <path fill="url(#${g}wall)" d="M0 0H220V145H0Z"/><path fill="url(#${g}floor)" d="M0 145L17 107H203L220 145"/>
 <path fill="#10192a" opacity=".8" d="M0 0L17 13V107L0 145M220 0L203 13V107L220 145"/>
 <path fill="#090f20" d="M0 0H220L203 13H17Z"/>
 <path stroke="#ffffff" opacity=".12" d="M0 126H220M17 107H203M35 145L52 107M185 145L168 107"/>
 <rect x="22" y="17" width="116" height="74" fill="#1e3453" stroke="#141e36" stroke-width="4"/>
 <path fill="#344974" d="M23 18H137V88H23Z"/>
 ${repeat(10,n=>{let h=32+(n*17+i*13)%31;return '<path d="M'+(23+n*11.4)+' 89v-'+h+'h11v'+h+'" fill="#182945"/><path stroke="'+light+'" opacity=".65" stroke-dasharray="2 6" stroke-width="3" d="M'+(28+n*11.4)+' 86v-'+(h-4)+'"/>'})}
 <path d="M58 17V90M98 17V90M23 43H137" stroke="#142035" stroke-width="3"/>
 <ellipse cx="104" cy="18" rx="111" ry="118" fill="url(#${g}wash)"/>
 <path d="M54 5H164" stroke="${light}" stroke-width="3" stroke-linecap="round"/>
 <path d="M54 5H164" stroke="#fff" opacity=".75"/>
 <path stroke="#181d34" stroke-width="3" d="M147 41H200M147 70H200"/>
 ${repeat(6,n=>'<rect x="'+(151+6*n)+'" y="'+(22+(4*n+i)%8)+'" width="5" height="'+(18-(4*n+i)%8)+'" fill="'+[coat,light,'#bacce0','#9399b8'][(n+i)%4]+'"/>')}
 <g transform="translate(189 67) scale(.43)">${plant}</g>
 <path fill="#10182d" d="M156 88H202V116H156Z"/><path stroke="#788397" d="M160 97H197M160 106H197"/>
 <g transform="translate(30 103) scale(.76)">${plant}</g>
 <ellipse cx="110" cy="130" rx="87" ry="10" fill="#0b1124" opacity=".56"/>
 <path class="bodypart" stroke="#151b36" stroke-width="12" d="M69 94L104 100L111 125M79 94L93 105L91 126" fill="none" stroke-linejoin="round"/>
 <path stroke="#bacedc" stroke-width="6" stroke-linecap="round" d="M109 126h11M90 127h10"/>
 <path d="M68 101V125M49 130L68 124L88 130" fill="none" stroke="#12192f" stroke-width="5"/><path stroke="#7d89a9" stroke-width="3" d="M68 104v13"/>
 <rect x="45" y="61" width="22" height="39" rx="9" fill="#121a31"/><rect x="48" y="63" width="14" height="35" rx="6" fill="#394460"/>
 <rect x="48" y="95" width="46" height="9" rx="4" fill="#171c34"/>
 <g class="bodypart"><path stroke="${skin}" stroke-width="7" stroke-linecap="round" d="M90 73L104 78L121 78"/>
 <path fill="url(#${g}coat)" d="M59 96Q57 63 77 63Q94 62 94 95Z"/>
 <path stroke="${skin}" stroke-width="9" d="M78 56V68"/>
 <g class="head" style="animation-delay:-${i*.83}s">
 <rect x="63" y="35" width="34" height="30" rx="12" fill="${skin}"/>
 ${i===0||i===4?'<circle cx="60" cy="34" r="11" fill="'+hair+'"/>':''}
 <path fill="${hair}" d="${hairdo}"/>
 <circle cx="75" cy="54" r="4" fill="${skin}"/>
 <path d="M87 58q3 2 6-1" stroke="#7d403d" stroke-width="1.25" fill="none"/>
 <ellipse class="eye" cx="91" cy="51" rx="1.7" ry="2.4" fill="#15162a"/>
 ${i===2||i===5?'<path d="M74 49H98L96 55H86L84 49" stroke="#1b243b" stroke-width="2" fill="none"/>':''}
 ${i===0||i===3||i===6?'<path d="M69 54Q64 29 86 33M71 54Q70 64 87 63" fill="none" stroke="#121b2c" stroke-width="3"/><rect x="66" y="46" rx="4" width="11" height="15" fill="'+coat+'" stroke="#2b344e" stroke-width="2"/>':''}
 </g>
 </g><path d="M98 89V129M170 89V129" stroke="#161d32" stroke-width="6"/>
 <path fill="#b38973" d="M87 83L98 77H184L180 83V90H87Z"/><path stroke="#f6caaa" d="M87 83H180" stroke-width="2"/>
 <path d="M102 80H126M139 80H162M150 80V65" stroke="#141b36" stroke-width="4"/>
 <g transform="translate(129 40)"><rect width="44" height="32" rx="3" fill="#101626" stroke="#93a6c2" stroke-width="1.8"/>
 <g class="screen" transform="translate(2 2)" stroke="${light}" stroke-width="1.9" fill="none" stroke-linejoin="round">${screen}</g>
 <path class="scan" stroke="#b6ffe3" stroke-width="2" d="M3 4H41"/></g>
 <g class="typing"><path fill="none" stroke="${skin}" stroke-linecap="round" stroke-width="7" d="M80 76L92 83L112 79"/><path d="M76 74L90 83" stroke="${coat}" stroke-linecap="round" stroke-width="11"/></g>
 <path fill="#f3e7dd" d="M171 68H182V79H172Z"/><circle cx="182" cy="73" r="3" fill="none" stroke="#f3e7dd" stroke-width="2"/>
 <path fill="#fff" fill-opacity=".034" d="M51 0H89L40 145H2ZM184 0H197L149 145H136Z"/>
 <path d="M0 143H220" stroke="${light}" opacity=".68" stroke-width="3"/>
 </g></svg>`;
}
