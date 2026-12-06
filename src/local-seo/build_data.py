"""Import the official LAU workbook without claiming LAU always means municipality.

Usage: python src/local-seo/build_data.py /path/to/eurostat.xlsx
The workbook is downloaded separately from the source listed below. No network calls.
"""
import collections, gzip, hashlib, json, re, sys, unicodedata
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent / 'data'
SOURCE = 'https://ec.europa.eu/eurostat/documents/d/nuts/eu-27-lau-2026-nuts-2024'
SOURCE_PAGE = 'https://ec.europa.eu/eurostat/web/nuts/local-administrative-units'
COUNTRIES = {
 'AL':'Albania','AD':'Andorra','AT':'Austria','BY':'Belarus','BE':'Belgium',
 'BA':'Bosnia and Herzegovina','BG':'Bulgaria','HR':'Croatia','CY':'Cyprus',
 'CZ':'Czechia','DK':'Denmark','EE':'Estonia','FI':'Finland','FR':'France',
 'DE':'Germany','EL':'Greece','HU':'Hungary','IS':'Iceland','IE':'Ireland',
 'IT':'Italy','XK':'Kosovo','LV':'Latvia','LI':'Liechtenstein','LT':'Lithuania',
 'LU':'Luxembourg','MT':'Malta','MD':'Moldova','MC':'Monaco','ME':'Montenegro',
 'NL':'Netherlands','MK':'North Macedonia','NO':'Norway','PL':'Poland',
 'PT':'Portugal','RO':'Romania','RU':'Russia','SM':'San Marino','RS':'Serbia',
 'SK':'Slovakia','SI':'Slovenia','ES':'Spain','SE':'Sweden','CH':'Switzerland',
 'TR':'Türkiye','UA':'Ukraine','GB':'United Kingdom','VA':'Vatican City',
 'AM':'Armenia','AZ':'Azerbaijan','GE':'Georgia'
}
SUBMUNICIPAL = {'EL','IE','ME','PT','RS'}

def slug(value):
 value = unicodedata.normalize('NFKD', value).encode('ascii','ignore').decode().lower()
 return re.sub(r'[^a-z0-9]+','-',value).strip('-') or 'local-area'

def bucket(value,modulus=64):
 h=2166136261
 for b in value.encode():h=((h^b)*16777619)&0xffffffff
 return str(h%modulus)

def write(path, value):
 path.parent.mkdir(parents=True,exist_ok=True)
 path.write_text(json.dumps(value,ensure_ascii=False,separators=(',',':')))

def main(source):
 workbook=openpyxl.load_workbook(source,read_only=True,data_only=True)
 registry={'source':SOURCE,'sourcePage':SOURCE_PAGE,'retrieved':'2026-12-06',
  'edition':'LAU 2026 initial provisional workbook; row periods retained',
  'sha256':hashlib.sha256(Path(source).read_bytes()).hexdigest(),
  'allEuropeComplete':False,'languages':['en','nl','fr','de'],'countries':{}}
 total=0; snapshot={}
 for code,name in COUNTRIES.items():
  if code not in workbook.sheetnames:
   registry['countries'][code.lower()]={'name':name,'count':0,'status':'missing-source'}
   continue
  records={};periods=set();duplicates=[]
  for row in workbook[code].iter_rows(min_row=2,values_only=True):
   if len(row)<6 or not row[3] or not row[4]:continue
   id=str(row[3]).strip().upper()
   if not re.fullmatch(r'[A-Z]{2}_[A-Za-z0-9_-]+',id):raise ValueError(('Invalid ID',id))
   native=str(row[4]).strip();latin=str(row[5] or native).strip()
   record={'id':id,'country':code.lower(),'name':native,'latinName':latin,
    'slug':(slug(native) if re.search(r'[a-zA-Z]',native) else slug(latin))+'--'+id.lower(),'regionCode':str(row[1] or '').strip(),
    'period':str(row[0]),'municipalityVerified':False}
   if id in records:
    if records[id]!=record:raise ValueError(('Conflicting duplicate',id))
    duplicates.append(id);continue
   records[id]=record;periods.add(str(row[0]))
  ordered=sorted(records.values(),key=lambda x:(x['latinName'].casefold(),x['id']))
  snapshot[code.lower()]=ordered
  assert len({r['slug'] for r in ordered})==len(ordered)
  shards=collections.defaultdict(dict)
  for r in ordered:shards[bucket(r['id'])][r['id']]=r
  for shard,items in shards.items():write(OUT/code.lower()/(shard+'.json'),items)
  for n,start in enumerate(range(0,len(ordered),250)):
   write(OUT/code.lower()/('list-'+str(n)+'.json'),ordered[start:start+250])
  registry['countries'][code.lower()]={'name':name,'count':len(ordered),
   'pages':(len(ordered)+249)//250,'periods':sorted(periods),
   'status':'unit-level-review' if code in SUBMUNICIPAL else 'provisional-review',
   'duplicateRowsRemoved':len(duplicates)}
  total+=len(ordered)
 registry['records']=total
 registry['potentialRoutesFourLanguagesTenServices']=total*4*11
 write(OUT/'registry.json',registry)

 sys.path.insert(0,str(ROOT/'src/site'))
 import build as site
 from international import LABELS,DE,services
 content={}
 for lang in LABELS:
  content[lang]={'labels':LABELS[lang], 'services':{k:{'name':n,'lead':lead,'url':u}
   for k,n,lead,u in services(lang,vars(site))}}
 write(OUT/'content.json',content)
 from location_theme import theme
 write(OUT/'theme.json',{lang:theme(vars(site),lang) for lang in content})
 snapshot_path=Path(__file__).resolve().parent/'snapshot.json.gz'
 snapshot_path.write_bytes(gzip.compress(json.dumps({'registry':registry,'records':snapshot,'content':content},ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
 report={'records':total,'coveredCountries':sum(c['count']>0 for c in registry['countries'].values()),
  'missingCountries':[k for k,c in registry['countries'].items() if not c['count']],
  'routes':registry['potentialRoutesFourLanguagesTenServices'],'indexable':0}
 from prepare_reviews import prepare
 prepare({'registry':registry,'records':snapshot,'content':content})
 print(json.dumps(report))

if __name__=='__main__':main(sys.argv[1])
