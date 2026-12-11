export const BRAND={logo:'https://marleo.tech/assets/marleo-email-logo-light-20261209.png',website:'https://marleo.tech/',email:'hello@marleo.tech',version:'20261211'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function checkCopy(subject,body){
 if(!String(subject||'').trim()||/[\r\n]/.test(subject)||String(subject).length>200)throw Error('Controleer het onderwerp.');
 if(!String(body||'').trim())throw Error('De berichttekst ontbreekt.');
 if(/\{\{[^}]+\}\}|\{[a-z_][\w .-]*\}|\[(?:voornaam|naam|first.?name|name|company|bedrijf|link|url|insert|vul|datum|date)[^\]]*\]/i.test(subject+' '+body))throw Error('Vul eerst alle voorbeeldvelden in.');
 if(/(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|example\.(?:com|org)|bedrijf\.be)(?:[\/:\s]|$)/i.test(body))throw Error('Vervang de voorbeeldlink door een echte publieke link.');
 if(/(?:javascript|data|file):/i.test(body))throw Error('Deze linksoort mag niet in een klantmail.');
}
function paragraphs(body){return String(body).split(/\n\s*\n/).map(p=>'<p style="margin:0 0 18px;font:16px/1.7 Arial,Helvetica,sans-serif;color:#27232e">'+p.split(/(https?:\/\/[^\s<>]+)/g).map((s,i)=>{if(i%2){let end=s.match(/[.,;!?)]+$/)?.[0]||'';const u=end?s.slice(0,-end.length):s;try{const url=new URL(u);if(!url.username&&!url.password)return '<a href="'+esc(url.href)+'" style="color:#a42661;text-decoration:underline;text-underline-offset:3px">'+esc(u)+'</a>'+esc(end);}catch{}}return esc(s).replace(/\n/g,'<br>');}).join('')+'</p>').join('');}
export function brandedMail(subject,body,{unsubUrl='',email=BRAND.email}={}){
 checkCopy(subject,body);
 const footer=unsubUrl?'<p style="font:12px/1.6 Arial,sans-serif;color:#655f6d;margin:18px 0 0"><a href="'+esc(unsubUrl)+'" style="color:#655f6d;text-decoration:underline">Afmelden / Unsubscribe</a></p>':'';
 return '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#f3f4f6"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#fff;border:1px solid #e1dee5;border-radius:12px"><tr><td style="padding:28px 28px 22px"><a href="'+BRAND.website+'"><img src="'+BRAND.logo+'" width="220" height="48" alt="marleo.tech" style="display:block;border:0;width:220px;max-width:100%;height:auto"></a></td></tr><tr><td style="height:3px;background:#ff2a86;background-image:linear-gradient(90deg,#ff8a2b,#ff2a86);font-size:0">&nbsp;</td></tr><tr><td style="padding:28px">'+paragraphs(body)+'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #e4e0e7"><tr><td style="padding-top:20px;font:13px/1.7 Arial,sans-serif;color:#655f6d"><b style="color:#27232e">Marleo Tech</b><br>AI · CRM · IT · Web<br><a href="mailto:'+esc(email)+'" style="color:#a42661">'+esc(email)+'</a> &nbsp;·&nbsp; <a href="'+BRAND.website+'" style="color:#a42661;text-decoration:underline">marleo.tech</a>'+footer+'</td></tr></table></td></tr></table></td></tr></table></body></html>';
}

// Apply the same approved shell to the existing template composer.
if(typeof window!=='undefined'&&typeof window.utHtml==='function'){window.utHtml=(subject,body)=>brandedMail(subject,body,{email:'info@marleo.tech'});}
