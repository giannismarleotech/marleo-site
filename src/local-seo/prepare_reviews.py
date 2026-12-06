"""Build sharded, public-only local content and bounded XML sitemap assets."""
import collections, json, shutil
from pathlib import Path
from xml.sax.saxutils import escape
from build_data import OUT, bucket, write
ORIGIN='https://marleo.tech'

def approved(review):
 return (review.get('municipalityVerified') is True and review.get('status')=='approved'
  and review.get('reviewedAt') and len(review.get('sections',[]))>=2
  and all(isinstance(s.get('heading'),str) and isinstance(s.get('body'),str) for s in review['sections'])
  and sum(len(s['body'].split()) for s in review['sections'])>=120
  and any(isinstance(u,str) and u.startswith('https://') for u in review.get('evidenceUrls',[])))

def prepare(snapshot,reviews=None):
 # These directories contain generated artifacts only. Remove stale sitemap entries.
 for name in ('reviews','sitemaps'):
  if (OUT/name).exists():shutil.rmtree(OUT/name)
  (OUT/name).mkdir(parents=True)
 raw=reviews if reviews is not None else json.loads((Path(__file__).parent/'reviews.json').read_text())
 records={r['id']:r for rows in snapshot['records'].values() for r in rows}
 shards=collections.defaultdict(dict);urls=collections.defaultdict(list)
 for id,translations in raw.items():
  if id not in records:raise ValueError(('Unknown reviewed record',id))
  r=records[id];country=r['country']
  for lang,pages in translations.items():
   if lang not in snapshot['content']:raise ValueError(('Unsupported translation',lang))
   for service,review in pages.items():
    if service!='overview' and service not in snapshot['content'][lang]['services']:raise ValueError(('Unknown service',service))
    if approved(review):
     path='/locations/'+lang+'/'+country+'/'+r['slug']+'/'+(service+'/' if service!='overview' else '')
     urls[country].append(ORIGIN+path)
  shards[(country,bucket(id,256))][id]=translations
 for (country,b),reviews in shards.items():
  p=OUT/'reviews'/country/(b+'.json');write(p,reviews)
  if p.stat().st_size>24*1024*1024:raise ValueError(('Review shard too large; increase partition count',str(p)))
 index=[]
 for country,items in sorted(urls.items()):
  assert len(items)==len(set(items))
  for n,start in enumerate(range(0,len(items),5000)):
   name='sitemap-'+country+'-'+str(n)+'.xml'
   xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+escape(u)+'</loc></url>' for u in sorted(items)[start:start+5000])+'</urlset>'
   (OUT/'sitemaps'/name).write_text(xml);index.append(ORIGIN+'/locations/'+name)
 xml='<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<sitemap><loc>'+escape(u)+'</loc></sitemap>' for u in index)+'</sitemapindex>'
 (OUT/'sitemaps/sitemap.xml').write_text(xml)
 print('Reviewed sitemap URLs:',sum(map(len,urls.values())))
