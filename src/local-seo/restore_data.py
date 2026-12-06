"""Rebuild local Worker assets from the pinned, attributed source snapshot."""
import collections, gzip, json, re
from pathlib import Path
from build_data import OUT, bucket, write, slug
snapshot=json.loads(gzip.decompress((Path(__file__).parent/'snapshot.json.gz').read_bytes()))
for country,records in snapshot['records'].items():
 for r in records:r['slug']=(slug(r['name']) if re.search(r'[a-zA-Z]',r['name']) else slug(r['latinName']))+'--'+r['id'].lower()
 shards=collections.defaultdict(dict)
 for r in records:shards[bucket(r['id'])][r['id']]=r
 for shard,items in shards.items():write(OUT/country/(shard+'.json'),items)
 for n,start in enumerate(range(0,len(records),250)):write(OUT/country/('list-'+str(n)+'.json'),records[start:start+250])
write(OUT/'registry.json',snapshot['registry'])
write(OUT/'content.json',snapshot['content'])
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'site'))
import build as site
from location_theme import theme
write(OUT/'theme.json',{lang:theme(vars(site),lang) for lang in snapshot['content']})
from prepare_reviews import prepare
prepare(snapshot)
print('Restored',snapshot['registry']['records'],'source records; no indexability changes.')
