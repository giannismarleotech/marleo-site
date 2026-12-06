"""Exercise real sitemap partition boundaries without publishing test content."""
import sys,tempfile,xml.etree.ElementTree as ET
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'src/local-seo'))
import prepare_reviews as build
review={'municipalityVerified':True,'status':'approved','reviewedAt':'2026-12-06',
 'sections':[{'heading':'One','body':'word '*70},{'heading':'Two','body':'word '*70}],
 'evidenceUrls':['https://example.test/fixture']}
records=[{'id':f'BE_{n}','country':'be','slug':f'fixture--be_{n}'} for n in range(5002)]
snapshot={'records':{'be':records},'content':{'nl':{'services':{'websites':{}}}}}
reviews={r['id']:{'nl':{'websites':review}} for r in records[:-1]}
reviews[records[-1]['id']]={'nl':{'websites':{**review,'status':'draft'}}}
with tempfile.TemporaryDirectory() as d:
 build.OUT=Path(d);build.prepare(snapshot,reviews)
 ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
 assert len(ET.parse(Path(d)/'sitemaps/sitemap.xml').findall('.//s:sitemap',ns))==2
 sizes=[len(ET.parse(Path(d)/'sitemaps'/f'sitemap-be-{n}.xml').findall('.//s:url',ns)) for n in (0,1)]
 assert sizes==[5000,1],sizes
 build.prepare(snapshot,{})
 assert not (Path(d)/'sitemaps/sitemap-be-0.xml').exists()
 assert not ET.parse(Path(d)/'sitemaps/sitemap.xml').findall('.//s:sitemap',ns)
print('Sitemap partitioning at 5,000 URLs, draft exclusion and stale removal passed.')
