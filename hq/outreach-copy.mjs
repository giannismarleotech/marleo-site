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
// Use the customer's own detail where available. Never copy internal notes or
// a previous price into a new sales message.
function openingDetail(p) {
 const text=String(p.alexDraft||'').trim();
 const m=/^((?:Dag|Hallo|Hey|Beste)(?: [\p{L}’' -]{1,45})?[,!])\s+((?:ik |op |via |in |bij |jullie |je |voor |toen )[^?!]+?[.!])\s+(?=[^?]*\?)/iu.exec(text);
 if(!m || /vanaf|https?:|@|[€$]|\b279\b|\b(?:bron|log|concept|marleo|offerteprijs)\b|geen (?:eigen )?(?:web)?site (?:heb|is)|\n\s*\n/i.test(m[2]))return null;
 const s=clean(m[2],500);
 if(s.length>220||s.length<12)return null;
 return {hi:m[1],line:s.charAt(0).toUpperCase()+s.slice(1)};
}
function ideaFor(p,lang) {
 const category=clean(p.cat||p.category||p.prospect?.sector||p.sector).toLowerCase();
 const ideas=[
  [/fiet|vélo|bike/, 'Op de site zou ik klanten meteen een foto van hun fiets laten meesturen met een korte uitleg over wat er scheelt.', 'I’d separate sales and repairs so someone can send a photo of their bike and explain what needs fixing.', 'Je séparerais la vente des réparations pour que chacun puisse envoyer une photo du vélo et décrire la panne.'],
  [/bloem|boeket|fleur|florist|planten/, 'Ik zou het seizoensaanbod met foto’s tonen en klanten laten doorgeven wat ze graag willen afhalen.', 'I’d show what’s in season and let people ask for a bouquet to pick up.', 'Je présenterais les fleurs de saison avec une option pour demander un bouquet à retirer sur place.'],
  [/hotel|b&b|vakantie|logies/, 'Ik zou de ruimtes in beeld brengen en bezoekers meteen een datum en het aantal gasten laten doorgeven.', 'I’d show the spaces and let guests enquire with their dates and group size.', 'Je présenterais les lieux avec un formulaire pour indiquer les dates et le nombre de personnes.'],
  [/frit|restaurant|brasserie|\bijs(salon)?\b|bakker|traiteur|café|cafe|broodjes|snack|coffee|catering|boulanger/, 'Ik zou de kaart en openingsuren meteen op het eerste scherm zetten. Zo ziet iemand op de gsm in één oogopslag wat er te krijgen is en wanneer jullie open zijn.', 'I’d put the menu and opening hours together so people can check both on their phone before heading over.', 'Je mettrais la carte et les horaires sur le premier écran pour que les clients puissent les consulter sur leur téléphone avant de venir.'],
  [/kapper|kapsalon|barber|beauty|salon|\bsport|massage|coiff|hair|kinesi|praktijk|tandarts|verzorging|chirurg|honden/, 'Ik zou bij elke dienst meteen laten zien hoeveel tijd je ervoor voorziet. Klanten kunnen dan een afspraak aanvragen en hun voorkeur doorgeven.', 'I’d show the services and how long each takes, then let people request a time that suits them.', 'Je présenterais les prestations et leur durée avec la possibilité de proposer un créneau pour un rendez-vous.'],
  [/tuin|jardin|garden|groen/, 'Ik zou een paar tuinen voor en na de werken tonen. Via een kort formulier kunnen mensen meteen een foto van hun tuin en hun gemeente doorgeven.', 'I’d show before-and-after photos and let people send a picture of their garden and their location.', 'Je montrerais des photos avant et après les travaux et proposerais aux visiteurs d’envoyer une photo de leur jardin et leur commune.'],
  [/auto|garage|detailing|carross|banden/, 'Ik zou per dienst een voorbeeld tonen. Wie een prijs wil, kan meteen het automodel en een foto doorsturen.', 'I’d show an example for each service and let customers send their car model and a photo when asking for a quote.', 'Je montrerais un exemple par service et proposerais de joindre le modèle du véhicule et une photo à la demande de devis.'],
  [/kleding|naai|couture|schoen|retouch|droogkuis/, 'Ik zou met enkele foto’s laten zien wat jullie doen. Klanten kunnen dan een foto meesturen om vooraf een prijs te vragen.', 'I’d show examples of your work and let customers attach a photo when asking for a price.', 'Je présenterais des exemples de votre travail et proposerais de joindre une photo à la demande de prix.'],
  [/bouw|metsel|afbraak|loodgiet|verwarm|ele[ck]tr|schilder|behang|install|dak|vloer|renov|rénov|sanitair|techniek|schrijn|interieur|glas|maatkast|grondwerk|domotica|kuis|schoonmaak|clean|toiture|paint|plumb/, 'Ik zou per soort werk een paar realisaties tonen. Wie iets gelijkaardigs wil, kan meteen een foto en de locatie meesturen voor een offerte.', 'I’d show a few completed projects by service and let people attach a photo and location when asking for a quote.', 'Je présenterais vos réalisations par service avec un formulaire pour joindre une photo et le lieu des travaux à la demande de devis.'],
  [/.*/, 'Ik zou jullie aanbod met eigen foto’s tonen. Bij elke dienst komt een knop om meteen een vraag te stellen of te bellen.', 'I’d show what you offer with your own photos and give each service a button to call or ask a question.', 'Je présenterais vos services avec vos propres photos et un bouton pour appeler ou poser une question directement.']
 ];
 return ideas.find(([re])=>re.test(category))[{nl:1,en:2,fr:3}[lang]];
}
export function websiteProposal(p={},lang='nl',products=[]){
 if(p.waOptOut||p.doNotContact||p.optOut||p.unsubscribed||p.emailOptOut)return '';
 const raw=clean(p.contact||p.contactName||p.prospect?.contact,70);
 const first=/^[\p{L}'’-]+(?: [\p{L}'’-]+)*$/u.test(raw)&&!/(onbekend|unknown|nvt|info|directie|zaakvoerder|team|contact|klant|^de heer|^mevrouw)/i.test(raw)?' '+raw.split(' ')[0]:'';
 const name=clean(p.naam||p.company||p.name||p.title,110);
 const city=clean(p.plaats||p.info?.city||p.city,70);
 const place=city&&!name.toLowerCase().includes(city.toLowerCase())?(lang==='fr'?' à ':' in ')+city:'';
 const target=(name||({nl:'jullie zaak',fr:'votre entreprise',en:'your business'})[lang])+place;
 if(p.type==='klant'||p.relationship==='client'||p.stage==='gewonnen'){
  return ({
   nl:'Dag'+first+', Giannis van Marleo Tech hier.\n\nIk wou even horen hoe het gaat met de website van '+target+'. Kloppen de diensten, foto’s en contactgegevens nog? Als er iets veranderd is, stuur me gerust een korte uitleg of de nieuwe foto’s. Dan kijk ik mee en laat ik je weten wat ik kan aanpassen.',
   en:'Hi'+first+', Giannis from Marleo Tech here.\n\nHow is the website for '+target+' working out? If your services, photos or contact details have changed, send me a quick note and I’ll take a look at what we can update.',
   fr:'Bonjour'+first+', c’est Giannis de Marleo Tech.\n\nComment se passe l’utilisation du site de '+target+' ? Si vos services, vos photos ou vos coordonnées ont changé, envoyez-moi un petit mot et je regarderai ce que nous pouvons mettre à jour.'
  })[lang];
 }
 // Previous conversations need a personal follow-up, never another opening pitch.
 if(p.laatstContact||p.contacten?.length||p.contactEvents?.some?.(ev=>ev.direction==='in'||['sent','confirmed','delivered','read','opened'].includes(ev.status))||['gecontacteerd','gesprek','demo','offerte','verloren'].includes(p.stage))return '';
 const idea=ideaFor(p,lang);
 const renew=priceContext(products,'web')?.recurring;
 const annual=renew?.unit==='jaar'&&/domein.*hosting/i.test(renew.name||'')?renew.amount.toFixed(2):'';
 const redesign=p.alexType==='improve'||p.alexType==='existing';
 if(lang==='fr')return [
  'Bonjour'+first+', c’est Giannis de Marleo Tech.',
  'J’ai une idée pour '+(redesign?'la refonte du site de ':'un site pour ')+target+'. '+idea,
  'Je crée le site sur mesure pour un prix fixe de 279 € HT, en une fois. La version mobile, le formulaire de contact, le référencement de base et les modifications illimitées sont inclus sans supplément. Le site vous appartient, sans abonnement.',
  annual?'Si vous le souhaitez, je peux aussi gérer le nom de domaine et l’hébergement pour '+annual.replace('.',',')+' € HT par an.':'Je peux aussi vous aider pour le nom de domaine et l’hébergement si besoin.',
  'Puis-je vous préparer gratuitement une première maquette, sans engagement ?'
 ].join('\n\n');
 if(lang==='en')return [
  'Hi'+first+', Giannis from Marleo Tech here.',
  'I have an idea for '+(redesign?'a website redesign for ':'a website for ')+target+'. '+idea,
  'I’d design and build the site for a fixed €279 excl. VAT, paid once. The mobile layout, contact form, basic SEO and unlimited revisions and changes are included at no extra cost. You own the site, with no subscription.',
  annual?'If you’d like us to handle the domain and hosting too, that’s an optional €'+annual+' a year excl. VAT.':'I can also help with the domain and hosting if needed.',
  'Would you like me to make a free homepage mockup for you, with no strings attached?'
 ].join('\n\n');
 const detail=openingDetail(p);
 const opening=detail?detail.line:'Ik heb een idee voor '+(redesign?'de website van ':'een website voor ')+target+'.';
 const site=redesign?'een vernieuwde website op maat':'een website op maat';
 const price='Voor eenmalig €279 excl. btw maak ik '+site+' die ook op de gsm goed werkt. Dat is een vaste prijs, inclusief een contactformulier, basis-SEO en onbeperkte revisies en aanpassingen zonder meerkosten. Je bent zelf eigenaar, zonder abonnement.';
 const host=annual?'Domeinnaam en hosting regel ik alleen als je dat wilt, voor €'+annual.replace('.',',')+' per jaar excl. btw.':'Als je wil, help ik ook met de domeinnaam en hosting.';
 const ask=detail&&name&&name.length<46&&!opening.includes(name)?'Zal ik gratis en vrijblijvend een voorbeeld maken voor '+name+'?':'Zal ik gratis en vrijblijvend een voorbeeld van de startpagina maken?';
 return [(detail?.hi||'Dag'+first+',')+' Giannis van Marleo Tech hier.',opening+' '+idea,price,host,ask].join('\n\n');
}

export function naturalDraft(p={},channel='email',products=[]){
 const kind=p.segment||p.service||p.seg||p.mode||((p.dossier||p.prospect)?'crm':'web');
 if(channel==='whatsapp'&&['web','website','websites'].includes(kind)){
  const country=p.countryCode||p.info?.countryCode;
  const language=p.language||p.info?.language;
  const lang=['fr','en','nl'].includes(language)?language:country==='FR'?'fr':country&&!['BE','NL'].includes(country)?'en':'nl';
  const subject=({nl:'Website voor ',en:'Website for ',fr:'Site web pour '})[lang]+clean(p.naam||p.company||p.name||p.title);
  return {subject,body:websiteProposal(p,lang,products),pricing:priceContext(products,'web')};
 }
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
