// Short, factual first-contact drafts. This module never sends messages.
export const OUTREACH_STYLE='Write like a considerate person sending a short work message, not a brochure. Dutch: natural Belgian Dutch, je/jullie, no stiff sales vocabulary. English: plain conversational English. Use 60–110 words when including a price, otherwise 45–80 words, two or three short paragraphs and exactly ONE easy question, preferably about a concrete current process with two simple answer options. Start with a real first name only if supplied as a contact. Mention one verified detail or company activity; if none is known, ask a neutral question instead of pretending research was done. Choose one service, no service lists, hype, fake praise, emojis, manufactured urgency, invented problems, free offers or outcome guarantees. Include a relevant price only when explicitly supplied in the current Marleo catalogue or confirmed owner facts. Keep VAT, billing unit, scope and recurring charges clear; do not imply add-ons are included. Vary the opening, angle, sentence rhythm and question for each company using its verified facts rather than swapping just the name. Never vary the price arbitrarily. Do not ask for a meeting in the first message. No phrases such as unlock potential, take to the next level, digital transformation, graag kennismaken, vrijblijvend kennismakingsgesprek or uw digitale aanwezigheid. Never claim an earlier message, call or relationship without a recorded event. Keep source citations and research notes outside the message. Respect a refusal; do not generate pressure or repeated nudges.';
const clean=(s,n=140)=>String(s||'').replace(/[\r\n\t]+/g,' ').trim().slice(0,n);
export function priceContext(products=[],service='web'){
 const find=(id,re)=>products.find(x=>x.id===id)||products.find(x=>re.test(x.name||''));
 const positive=p=>p&&Number.isFinite(Number(p.price))&&Number(p.price)>0?p:null;
 const base=positive(service==='it'?find('prod_it_uur',/^IT-support, per uur/i):['crm','ai','large'].includes(service)?find('prod_crm1',/^CRM op maat.*basis/i):find('prod_web279',/^Website op maat/i));
 const recurring=positive(service==='it'?null:['crm','ai','large'].includes(service)?find('prod_crmhost',/^CRM hosting/i):find('prod_host',/^Domeinnaam en hosting/i));
 if(!base||service==='ai')return null;
 return {name:base.name,scope:clean(base.desc,500),amount:Number(base.price),unit:base.unit||'stuk',recurring:recurring?{name:recurring.name,amount:Number(recurring.price),unit:recurring.unit}:null,service,vat:'excl. btw'};
}
const seed=value=>{let n=2166136261;for(const c of String(value)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return n>>>0;};
export function naturalDraft(p={},channel='email',products=[]){
 if((p.language||p.info?.language)==='fr')return frenchDraft(p,channel,products);
 const lang=p.language||p.info?.language,code=p.countryCode||p.info?.countryCode;
 const en=lang==='en'||(lang!=='nl'&&code&&code!=='BE'),company=clean(p.naam||p.company||p.name||p.title)||(en?'your business':'jullie bedrijf');
 const contact=p.contact||p.contactName||p.prospect?.contact;const full=typeof contact==='string'?clean(contact,70):'',first=full&&!/@|\d|https?:|onbekend|unknown|nvt|info|directie|zaakvoerder/i.test(full)?full.split(/\s+/)[0]:'';
 const variant=seed([p.id||p.email||'',company,channel].join('|'));
 const hi=(en?['Hi','Hello'][variant%2]:['Dag','Hallo'][variant%2])+(first?' '+first:'')+',';
 const sector=clean(p.cat||p.category||p.prospect?.services?.join(' ')).toLowerCase();
 const service=p.segment||p.service||p.seg||p.mode||((p.dossier||p.prospect)?'crm':'web');
 let offer,question,topic;
 if(service==='it'){topic=en?'IT at ':'IT bij ';offer=en?'We help small teams with computers, email and day-to-day IT.':'We helpen kleine teams met computers, e-mail en dagelijkse IT-vragen.';question=en?'Do you have someone looking after IT, or do you handle it yourselves?':'Hebben jullie iemand die de IT opvolgt, of regelen jullie dat zelf?';}
 else if(['crm','ai','large'].includes(service)||p.dossier||p.prospect){topic=en?'Following up enquiries at ':'Aanvragen bij ';offer=en?'We build simple tools to keep enquiries and follow-ups together.':'We maken eenvoudige tools om aanvragen en opvolging bij elkaar te houden.';question=en?'Do you keep customer follow-ups in one system, or mostly in email and spreadsheets?':'Houden jullie klantopvolging in één systeem bij, of vooral in e-mail en Excel?';}
 else{topic=en?'A question about ':'Vraagje over ';
 const angle=/kapper|barber|beauty|salon|hair|kinesi|physio|therap|dentist|tandarts|trainer/.test(sector)?'booking':/restaurant|brasserie|frit|traiteur|horeca|cater/.test(sector)?'food':/bouw|renov|dak|loodgiet|schilder|kuis|schoonmaak|clean|tuin|install|car|garage|detailing/.test(sector)?'quote':'general';
 const copy={booking:en?['We make websites where people can check services and request an appointment.','Do appointments mostly come in through messages, or can people book online?']:['We maken websites waarop mensen de behandelingen kunnen bekijken en een afspraak kunnen aanvragen.','Komen afspraken bij jullie vooral via berichten binnen, of boeken mensen al online?'],food:en?['We make websites where people can find the menu and opening hours without having to message first.','Do people mostly find that information on your website, or on social media?']:['We maken websites waarop mensen meteen het aanbod en de openingsuren vinden.','Vinden mensen die informatie bij jullie vooral op de website, of op sociale media?'],quote:en?['We make websites where people can view past work and send in an enquiry with photos.','Do enquiries mostly arrive through WhatsApp, or through your website?']:['We maken websites waarop mensen jullie werk kunnen bekijken en een aanvraag met foto’s kunnen doorsturen.','Komen aanvragen bij jullie vooral via WhatsApp binnen, of via de website?'],general:en?['We make websites with a clear overview of what a business does and an easy way to get in touch.','Is a new website something you are considering, or is it not a priority right now?']:['We maken websites waarop mensen snel zien wat een bedrijf doet en gemakkelijk contact kunnen opnemen.','Is een nieuwe website iets waar jullie aan denken, of is dat nu niet aan de orde?']};
 [offer,question]=copy[angle];
 const alternatives=en?{
 booking:['A clear overview of treatments, practical information and a simple appointment request: that is the kind of website we build.','We build practice websites where someone can find the right information and request an appointment in one place.'],
 food:['We can put the menu, practical information and contact details together on a straightforward website.','We build websites that make it easy to find the menu and opening hours, especially on a phone.'],
 quote:['We can bring project photos and an enquiry form together on a website, so customers have a clear starting point.','A website can show your past work and give people a simple way to describe what they need. That is what we build.'],
 general:['We build straightforward websites with room for your work, practical information and contact details.','A clear website does not need to be complicated: show what you do and make it easy to ask a question. That is what we build.']
 }:{
 booking:['Een duidelijk overzicht van de behandelingen, praktische info en een eenvoudige afspraakaanvraag: dat soort websites maken we.','We bouwen websites voor praktijken waar iemand snel de juiste info vindt en een afspraak kan aanvragen.'],
 food:['We kunnen het aanbod, de praktische info en de contactgegevens samenbrengen op een overzichtelijke website.','We maken websites waar mensen snel het aanbod en de openingsuren vinden, ook op hun telefoon.'],
 quote:['We kunnen projectfoto’s en een aanvraagformulier op één website samenbrengen, zodat klanten een duidelijk vertrekpunt hebben.','Een website kan jullie werk tonen en mensen makkelijk laten uitleggen wat ze nodig hebben. Dat soort sites maken we.'],
 general:['We bouwen overzichtelijke websites met plaats voor jullie werk, praktische info en contactgegevens.','Een website hoeft niet ingewikkeld te zijn: laten zien wat jullie doen en zorgen dat iemand makkelijk een vraag kan stellen. Daar helpen we bij.']
 };
 offer=[offer,...alternatives[angle]][(variant>>>18)%3];}

 const pricing=priceContext(products,service),fmt=n=>new Intl.NumberFormat(en?'en-IE':'nl-BE',{style:'currency',currency:'EUR',maximumFractionDigits:2}).format(n);
 let price='';
 if(pricing){if(service==='it')price=en?'IT support is '+fmt(pricing.amount)+' per hour, excluding VAT; outside office hours +50%.':'Losse IT-support kost '+fmt(pricing.amount)+' per uur excl. btw; buiten kantooruren +50%.';
 else if(['crm','large'].includes(service))price=en?'The basic CRM starts at '+fmt(pricing.amount)+' excluding VAT. Extensions are quoted separately.':'Een basis-CRM start vanaf '+fmt(pricing.amount)+' excl. btw. Uitbreidingen spreken we apart af.';
 else price=en?'A custom website starts at '+fmt(pricing.amount)+' excluding VAT'+(/ontwerp|bouw/i.test(pricing.scope)&&/contactformulier/i.test(pricing.scope)?' for design, build and a contact form':'')+'. Extra features are separate.':'Een website op maat start vanaf '+fmt(pricing.amount)+' excl. btw'+(/ontwerp|bouw/i.test(pricing.scope)&&/contactformulier/i.test(pricing.scope)?' voor ontwerp, bouw en contactformulier':'')+'. Extra functies apart.';
 if(pricing.recurring){const unit=pricing.recurring.unit==='jaar'?(en?'year':'jaar'):(en?'month':'maand');price+=en?' Hosting: '+fmt(pricing.recurring.amount)+'/'+unit+', excluding VAT, separately.':' Hosting: '+fmt(pricing.recurring.amount)+'/'+unit+' excl. btw, apart.';}
 }
 const intros=en?['Giannis from Marleo here.','Giannis here, from Marleo.']:['Giannis van Marleo hier.','Giannis hier, van Marleo.'];
 const personalOffer=channel==='whatsapp'?offer.replace(/^We /,en?'I ':'Ik ').replace(/^Ik maken/,'Ik maak').replace(/^Ik helpen/,'Ik help').replace(/^Ik kunnen/,'Ik kan').replace(/^Ik bouwen/,'Ik bouw'):offer;
 const place=clean(p.plaats||p.info?.city,70);
 const contexts=en?['A quick question about '+company+'.','I wanted to ask you something about '+company+'.','For '+company+(place?' in '+place:'')+', here is an idea to consider.']:['Even een vraag over '+company+'.','Ik wou je iets vragen over '+company+'.','Misschien iets voor '+company+(place?' in '+place:'')+'.'];
 const questions=en?[question,'Is this something you are looking into, or is it not a priority right now?',pricing?'Would you like a short outline of what fits within that starting price?':'Would you like me to explain what this could involve?']: [question,'Is dit iets waar jullie nu naar kijken, of is dat niet aan de orde?',pricing?'Zal ik kort toelichten wat er binnen die vanafprijs mogelijk is?':'Zal ik kort toelichten wat er mogelijk is?'];
 let chosen=questions[(variant>>>4)%questions.length];
 // Owner-confirmed WhatsApp website offer: fixed price, no extras, unlimited revisions.
 if(channel==='whatsapp'&&!['it','crm','ai','large'].includes(service)&&!p.dossier&&!p.prospect){
  price=en?'Your custom website costs €279 excluding VAT. No extra costs, with unlimited revisions and changes included.':'Ik maak je website op maat voor €279 excl. btw. Geen extra kosten, met onbeperkte revisies en aanpassingen inbegrepen.';
  chosen=en?'Would you like me to send you an idea for your website?':'Zal ik je een idee sturen voor jullie website?';
 }

 const opening=channel==='whatsapp'?hi+' '+intros[(variant>>>7)%intros.length]:hi;
 const context=contexts[(variant>>>10)%contexts.length];
 const body=opening+'\n\n'+context+' '+personalOffer+(price?'\n\n'+price:'')+'\n\n'+chosen+(channel==='whatsapp'?'':en?'\n\nBest,\nMarleo Tech':'\n\nGroeten,\nMarleo Tech');
 const subjects=en?[topic+company,'An idea for '+company,topic+company]:[topic+company,'Een idee voor '+company,'Even afstemmen — '+company];
 return {subject:subjects[(variant>>>14)%subjects.length],body,pricing};
}

function frenchDraft(p,channel,products){
 const company=clean(p.naam||p.company||p.name||p.title)||'votre entreprise';
 const raw=p.contact||p.contactName||p.prospect?.contact;
 const first=typeof raw==='string'&&!/@|\d|https?:|onbekend|unknown|nvt|info|directie|zaakvoerder/i.test(raw)?clean(raw,70).split(/\s+/)[0]:'';
 const service=p.segment||p.service||p.seg||p.mode||((p.dossier||p.prospect)?'crm':'web');
 const web=!['it','crm','ai','large'].includes(service)&&!p.dossier&&!p.prospect;
 const pricing=priceContext(products,service),sector=clean(p.cat||p.category).toLowerCase();
 const ideas=/kapper|beauty|salon|kinesi|physio|therap|dentist|tandarts/.test(sector)?'un site clair pour présenter vos prestations et permettre de demander un rendez-vous':/restaurant|brasserie|frit|traiteur|horeca|cater/.test(sector)?'un site où vos clients trouvent facilement votre offre, vos horaires et vos coordonnées':/bouw|renov|dak|loodgiet|schilder|kuis|clean|tuin|install|garage|detailing/.test(sector)?'un site qui met vos réalisations en valeur, avec un formulaire pour demander un devis':'un site clair avec vos services, vos photos et un moyen simple de vous contacter';
 const intro='Bonjour'+(first?' '+first:'')+','+(channel==='whatsapp'?" c’est Giannis de Marleo.":'');
 const offer=web?'Pour '+company+', je pense à '+ideas+'.':service==='it'?'Nous aidons les petites équipes à gérer leurs ordinateurs, leurs e-mails et leurs questions informatiques au quotidien.':'Nous créons des outils pour regrouper les demandes clients et leur suivi au même endroit.';
 let price=web?'Votre site sur mesure coûte 279 € HT, sans frais supplémentaires, avec des révisions et des modifications illimitées incluses.':'';
 if(!web&&pricing){const amount=new Intl.NumberFormat('fr-BE',{style:'currency',currency:'EUR'}).format(pricing.amount);price=service==='it'?'L’assistance informatique est proposée à partir de '+amount+' HT par heure.':'Un CRM de base est proposé à partir de '+amount+' HT.';}
 const question=web?'Souhaitez-vous que je vous envoie une idée pour votre site ?':'Souhaitez-vous que je vous explique ce que nous pourrions mettre en place pour votre entreprise ?';
 return {subject:'Une idée pour '+company,body:intro+'\n\n'+offer+(price?'\n\n'+price:'')+'\n\n'+question+(channel==='whatsapp'?'':'\n\nBien à vous,\nMarleo Tech'),pricing};
}
