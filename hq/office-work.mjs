import {websiteProposal,mentionsHostingOrDomain} from './outreach-copy.mjs?v=20261222-wacopy';
const day=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels'}).format(d);
const ideas=[
 ['De belknop','Open je website op je gsm. Probeer nu met één duim je bedrijf te bellen. Hoeveel keer moest je tikken?\n\nJe klant staat misschien net op de werf of aan de kassa. Met een belknop op de juiste plek hoeft die niet eerst door je contactpagina te zoeken.','Film een duim die de website opent en direct de belknop vindt. Verberg het nummer.'],
 ['Een foto bij de offerte','“Kan je mij een prijs geven?”\n\nEen foto, een postcode en één zin over de werken. Laat je klant die meteen meesturen via je website en je kunt al veel gerichter antwoorden.\n\nWat wil jij altijd weten vóór je een offerte maakt?','Toon een leeg formulier naast een voorbeeld met een foto en fictieve postcode.'],
 ['Wie belt terug?','Een klant vraagt op maandag een offerte. Op donderdag belt hij terug. De collega die opnam is een dag vrij.\n\nMet één gedeelde klantenfiche zie je meteen de laatste afspraak, wie opvolgt en wanneer. Dat zijn de eerste drie velden die ik zou inrichten in een CRM.','Drie korte shots van een fictieve klantenfiche met afspraak, verantwoordelijke en datum.'],
 ['Je laatste realisatie','Je beste verkoopargument staat misschien nog in je filmrol.\n\nNeem een foto van voor en na de werken. Schrijf erbij wat de klant vroeg, wat je hebt aangepast en hoe lang het duurde. Zo ziet een volgende klant meteen wat je voor hem kunt doen.','Gebruik enkel eigen projectfoto’s met toestemming. Verberg nummerplaten en adresgegevens.'],
 ['Eén plek voor aanvragen','Een aanvraag via mail, eentje via Instagram en nog een via de website. Hoe onthoud jij wie al een antwoord kreeg?\n\nWij geven elke aanvraag een volgende stap en een datum. Dan hoef je op vrijdag niet door drie inboxen te scrollen.','Laat drie neutrale meldingen overgaan in een takenlijst met fictieve gegevens.'],
 ['Test je eigen formulier','Heb jij deze maand zelf al eens een offerte aangevraagd via je website?\n\nDoe de test op je gsm. Krijg je een bevestiging? Komt de mail bij de juiste persoon aan? Kan die meteen antwoorden aan de klant?','Neem een korte schermopname van een testformulier met verzonnen gegevens.'],
 ['Een nuttige startpagina','Iemand uit je buurt opent je website voor het eerst. Kan die meteen zien wat je doet, waar je werkt en hoe je bereikbaar bent?\n\nLaat een vriend vijf seconden kijken en vraag wat hij onthouden heeft. Dat vertelt vaak meer dan een lange vergadering.','Toon een startpagina vijf seconden en eindig met de drie vragen.']
];
export function prepareWork(data={},date=new Date()){
 const today=day(date),n=Math.floor(Date.parse(today)/86400000),actions=[],agents=[];
 function record(id,title,body,priority,step,key=today){
  if(body)actions.push({id:'local-'+id+'-'+key,agent:id,title,body,priority,local:true,resolved:false});
  agents.push({id,status:'done',last_finished:date.toISOString(),step});
 }
 const open=(data.tasks||[]).filter(t=>!t.done);
 const own=open.filter(t=>!t.auto).sort((a,b)=>Number(b.prio==='hoog')-Number(a.prio==='hoog')||String(a.due||'9999').localeCompare(b.due||'9999'));
 const appointments=(data.appointments||[]).filter(a=>a.date===today).sort((a,b)=>String(a.time).localeCompare(b.time));
 const bills=(data.invoices||[]).filter(i=>i.status==='openstaand'&&['factuur','eindfactuur','voorschot'].includes(i.type));
 const summary=own.length+' eigen taken, '+appointments.length+' afspraken vandaag en '+bills.length+' openstaande facturen.';
 record('planner','Dagplanning · '+today,[
  summary,...appointments.map(a=>(a.time||'Vandaag')+' · '+a.title),
  ...own.slice(0,5).map(t=>'• '+t.title+(t.due?' · '+t.due:'')),
  ...bills.filter(i=>i.due&&i.due<today).map(i=>'Controleer betaalstatus · '+(i.ref||i.type)+' · '+i.due),
  'Controleer bij oudere taken of ze nog actueel zijn. Je vindt alle taken in de tabbladen bovenaan.'
 ].join('\n'),2,summary);
 const [topic,caption,visual]=ideas[n%ideas.length];
 record('content','Sociale post · '+topic,caption+'\n\nBeeldidee\n'+visual,3,'Een tekst en beeldidee klaargezet voor vandaag.');
 const clients=new Set((data.customers||[]).filter(c=>c.type==='klant').map(c=>c.id).filter(Boolean));
 const candidates=(data.deals||[]).filter(d=>d.stage==='nieuw'&&['web','website','websites'].includes(d.segment)&&d.naam&&d.id&&!clients.has(d.customerId)&&d.relationship!=='client'&&d.type!=='klant'&&!d.laatstContact&&!d.contacten?.length&&!d.contactEvents?.length&&!d.doNotContact&&!d.optOut&&!d.waOptOut&&!d.emailOptOut&&!d.unsubscribed&&!/geen interesse|niet meer contacteren|afgemeld/i.test(String(d.note||'')));
 const company=candidates[n%candidates.length];
 const message=company?websiteProposal(company,['fr','en'].includes(company.language)?company.language:'nl'):'';
 const ok=message&&!mentionsHostingOrDomain(message);
 record('proposals',ok?'Websitevoorstel · '+company.naam:'',ok?message:'',2,ok?'Voorstel voor '+company.naam+' voorbereid. Controleer het voor gebruik.':'Geen geschikte nieuwe websiteprospect gevonden.',company?.id);
 return {actions,agents};
}
