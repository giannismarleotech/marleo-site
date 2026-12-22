// Server checks on the two operations floors.
export const specialists=[["watch-01", "Jasper", "Dagplanning", "Taken die vandaag vervallen controleren"],
 ["watch-02", "Sara", "Achterstand", "Eigen taken over tijd controleren"],
 ["watch-03", "Axel", "Prioriteiten", "Open taken met hoge prioriteit controleren"],
 ["watch-04", "Hanne", "Taakplanning", "Eigen taken zonder datum controleren"],
 ["watch-05", "Omar", "Weekplanning", "Open taken voor de komende zeven dagen controleren"],
 ["watch-06", "Eva", "Automatisering", "Achterstallige automatische taken controleren"],
 ["watch-07", "Sam", "Afspraken", "Afspraken van vandaag controleren"],
 ["watch-08", "Elise", "Voorbereiding", "Afspraken van morgen controleren"],
 ["watch-09", "Bilal", "Agendabeheer", "Komende afspraken zonder uur controleren"],
 ["watch-10", "Ada", "Debiteuren", "Vervallen open facturen controleren"],
 ["watch-11", "Leon", "Betaalplanning", "Facturen die deze week vervallen controleren"],
 ["watch-12", "Lou", "Factuurcontrole", "Open facturen zonder vervaldatum controleren"],
 ["watch-13", "Wout", "Concepten", "Documenten in concept controleren"],
 ["watch-14", "Rania", "Offertebeheer", "Open offertes voorbij hun datum controleren"],
 ["watch-15", "Mats", "Creditnota’s", "Openstaande creditnota’s controleren"],
 ["watch-16", "Elena", "Voorschotten", "Open voorschotfacturen controleren"],
 ["watch-17", "Louis", "Boekhouding", "Betaalde facturen zonder betaaldatum controleren"],
 ["watch-18", "Jade", "Documenten", "Documenten zonder klantkoppeling controleren"],
 ["watch-19", "Mila", "Intake", "Nieuwe leads zonder telefoon en mail controleren"],
 ["watch-20", "Finn", "E-mailkwaliteit", "Onvolledig gevormde e-mailadressen bij leads controleren"],
 ["watch-21", "Sofia", "Regioplanning", "Nieuwe leads zonder plaats controleren"],
 ["watch-22", "Vince", "Gesprekken", "Lopende gesprekken zonder opvolgdatum controleren"],
 ["watch-23", "Ines", "Demo’s", "Demodossiers zonder vervolgdatum controleren"],
 ["watch-24", "Theo", "Terugbellen", "Open dossiers met opvolging vandaag controleren"],
 ["watch-25", "Maryam", "Verkoopplanning", "Open dossiers met verstreken opvolgdatum controleren"],
 ["watch-26", "Daan", "Overdracht", "Gewonnen deals zonder klantkoppeling controleren"],
 ["watch-27", "Ella", "Kanaalkeuze", "Gecontacteerde leads zonder kanaal controleren"],
 ["watch-28", "Bram", "Klantcontact", "Klanten zonder contactpersoon controleren"],
 ["watch-29", "Julie", "Dossierbeheer", "Klanten zonder e-mailadres controleren"],
 ["watch-30", "Timo", "Telefonie", "Klanten zonder telefoonnummer controleren"],
 ["watch-31", "Yara", "Adrescontrole", "Klanten zonder adres controleren"],
 ["watch-32", "Mathis", "Btw-controle", "Klanten zonder btw-nummer controleren"],
 ["watch-33", "Zoe", "Servicedesk", "Klanten zonder geregistreerde dienst controleren"],
 ["watch-34", "Ilyas", "Beschikbaarheid", "Websites met mislukte laatste meting controleren"],
 ["watch-35", "Nina", "Prestaties", "Websites met een responstijd boven twee seconden controleren"],
 ["watch-36", "Dries", "Meetkwaliteit", "Websites zonder meting in de laatste twee uur controleren"]];
export const annex=specialists.map(([id,person,department,role],j)=>{
 const level=6+Math.floor(j/18),i=j+24,col=Math.floor((j%18)/3);
 const dir=col<3?1:-1;
 const x=[-421,-84,253,1043,1380,1717][col],z=382+j%3*363;
 return {i,x,z,dir,level,bay:col%3}
});
export function expand(base,records=[]){
 const byId=new Map(records.map(a=>[a.id,a]));
 return base.concat(specialists.map(([id,person,department,role],j)=>{
  const a=byId.get(id),last=a?.last_finished,next=a?.next_run;
  const state=a?.status==='done'&&Date.parse(next)+120000<Date.now()?'stale':a?.status||'unknown';
  return {id,index:j+24,person,department,role,name:person+' · '+department,state,last,next,start:a?.last_started,
   detail:a?.step||'Nog geen controle ontvangen.',report:a?.report,checks:a?.checks||0,attention:0,handover:[],review:0}
 }))
}
