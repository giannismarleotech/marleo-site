export const GMAIL_SIGNATURE='<table data-marleo-signature="gmail" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="border-collapse:collapse;color:#24232b;font-family:Arial,Helvetica,sans-serif"><tbody><tr><td valign="top" style="padding:3px 22px 0 0;vertical-align:top"><br><a href="https://marleo.tech/" style="text-decoration:none"><img src="https://marleo.tech/assets/marleo-email-logo-light-20261209.png" width="180" height="39" alt="marleo.tech" style="display:block;width:180px;height:39px;border:0"></a><div style="padding-top:12px;font-size:12px;line-height:20px;color:#49434e">AI systems<br>Custom CRM<br>IT engineering</div></td><td valign="top" style="padding:0 0 0 22px;border-left:1px solid #e8dce2;vertical-align:top"><div style="font-size:21px;line-height:27px;font-weight:bold">Giannis Baert</div><div style="padding-top:3px;font-size:14px;line-height:21px;color:#49434e">Founder</div><div style="padding-top:13px;font-size:14px;line-height:25px"><a href="tel:+32456920025" style="color:#302b34;text-decoration:none">+32 456 92 00 25</a><br><a href="mailto:giannis@marleo.tech" style="color:#302b34;text-decoration:none">giannis@marleo.tech</a><br><a href="https://marleo.tech/" style="font-weight:bold;color:#ff0000">marleo.tech</a></div></td></tr></tbody></table>';
export const SIGNATURE_TEXT="Giannis Baert\nFounder · Marleo Tech\n+32 456 92 00 25\ngiannis@marleo.tech\nhttps://marleo.tech/";
export function withSignature(html){
 const value=String(html||'');
 if(value.includes('data-marleo-signature="gmail"'))return value;
 const block='<div style="padding:24px;background:#fff">'+GMAIL_SIGNATURE+'</div>';
 return /<\/body>/i.test(value)?value.replace(/<\/body>/i,block+'</body>'):value+block;
}
// Remove only a known signature at the end; body mentions and the closing greeting stay intact.
const knownTextSignatures=[
 SIGNATURE_TEXT,SIGNATURE_TEXT.replace(/\/$/,''),
 'Giannis Baert\nFounder\nT +32 456 92 00 25\nE giannis@marleo.tech\nW marleo.tech',
 'Giannis Baert\nMarleo Tech\nhttps://marleo.tech/',
 'Giannis Baert\nMarleo Tech\nhttps://marleo.tech',
 'Giannis Baert\nMarleo Tech','Giannis Baert, Marleo Tech'
];
const signatureEnds=knownTextSignatures.map(signature=>new RegExp('(?:^|\\r?\\n)[\\t ]*'+signature.split('\n').map(line=>line.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('[\\t ]*\\r?\\n[\\t ]*')+'[\\t ]*$'));
export function stripTextSignature(text){
 let value=String(text||'').trimEnd(),previous;
 do{previous=value;for(const tail of signatureEnds)value=value.replace(tail,'').trimEnd();}while(value!==previous);
 return value;
}
export function withTextSignature(text){
 const value=stripTextSignature(text);
 return (value?value+'\n\n':'')+SIGNATURE_TEXT;
}
// Campaign identity is company-only; personal correspondence keeps the Gmail signature.
export const MARKETING_SIGNATURE='<div data-marleo-signature="company" style="font:14px/1.8 Arial,Helvetica,sans-serif;color:#302b34"><b>Marleo Tech</b><br><a href="https://marleo.tech/" style="color:#a42661">marleo.tech</a><br><a href="mailto:info@marleo.tech" style="color:#302b34">info@marleo.tech</a></div>';
export function marketingCopy(value){
 return stripTextSignature(value).replace(/Ik ben Giannis van Marleo(?: Tech| uit Nevele)?\./gi,'Wij zijn Marleo Tech.')
 .replace(/giannis@marleo\.tech/gi,'info@marleo.tech')
 .replace(/Giannis(?:\s+Baert)?/gi,'Marleo Tech')
 .replace(/(?:\+32|0032|0)[\s().-]*4[\s().-]*5[\s().-]*6[\s().-]*9[\s().-]*2[\s().-]*0[\s().-]*0[\s().-]*2[\s().-]*5/g,'');
}
export function withMarketingText(text){
 const value=marketingCopy(text).replace(/(?:\n\s*)?Marleo Tech\nhttps:\/\/marleo\.tech\/?\ninfo@marleo\.tech\s*$/,'').trimEnd();
 return value+'\n\nMarleo Tech\nhttps://marleo.tech/\ninfo@marleo.tech';
}
export function withMarketingSignature(html){
 let value=String(html||'').replace(/<table\b[^>]*data-marleo-signature=["']gmail["'][^>]*>[\s\S]*?<\/table>/gi,'');
 value=value.replace(/<a\b[^>]*href=["']tel:[^"']*["'][^>]*>[\s\S]*?<\/a>/gi,link=>/456.*92|456920025/.test(link)?'':link);
 value=marketingCopy(value);
 if(value.includes('data-marleo-signature="company"'))return value;
 const block='<div style="padding:24px;background:#fff">'+MARKETING_SIGNATURE+'</div>';
 return /<\/body>/i.test(value)?value.replace(/<\/body>/i,block+'</body>'):value+block;
}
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
export function brandedMail(subject,body,{unsubUrl='',email=BRAND.email,marketing=false}={}){
 const content=marketing?marketingCopy(body):stripTextSignature(body);
 checkCopy(subject,content);
 const footer=unsubUrl?'<p style="font:12px/1.6 Arial,sans-serif;color:#655f6d;margin:18px 0 0"><a href="'+esc(unsubUrl)+'" style="color:#655f6d;text-decoration:underline">Afmelden / Unsubscribe</a></p>':'';
 return '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#f3f4f6"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#fff;border:1px solid #e1dee5;border-radius:12px"><tr><td style="padding:28px 28px 22px"><a href="'+BRAND.website+'"><img src="'+BRAND.logo+'" width="220" height="48" alt="marleo.tech" style="display:block;border:0;width:220px;max-width:100%;height:auto"></a></td></tr><tr><td style="height:3px;background:#ff2a86;background-image:linear-gradient(90deg,#ff8a2b,#ff2a86);font-size:0">&nbsp;</td></tr><tr><td style="padding:28px">'+paragraphs(content)+'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #e4e0e7"><tr><td style="padding-top:20px;font:13px/1.7 Arial,sans-serif;color:#655f6d">'+(marketing?MARKETING_SIGNATURE:GMAIL_SIGNATURE)+footer+'</td></tr></table></td></tr></table></td></tr></table></body></html>';
}

if(typeof window!=='undefined'){
 window.SIG_HTML=GMAIL_SIGNATURE; window.SIG_TXT=SIGNATURE_TEXT;
 if(typeof window.utHtml==='function')window.utHtml=(subject,body)=>brandedMail(subject,body);
}
