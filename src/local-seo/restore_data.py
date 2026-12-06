"""Rebuild local Worker assets from the pinned, attributed source snapshot."""
import collections, gzip, json
from pathlib import Path
from build_data import OUT, bucket, write
snapshot=json.loads(gzip.decompress((Path(__file__).parent/'snapshot.json.gz').read_bytes()))
for country,records in snapshot['records'].items():
 shards=collections.defaultdict(dict)
 for r in records:shards[bucket(r['id'])][r['id']]=r
 for shard,items in shards.items():write(OUT/country/(shard+'.json'),items)
 for n,start in enumerate(range(0,len(records),250)):write(OUT/country/('list-'+str(n)+'.json'),records[start:start+250])
write(OUT/'registry.json',snapshot['registry'])
write(OUT/'content.json',snapshot['content'])
from prepare_reviews import prepare
prepare(snapshot)
print('Restored',snapshot['registry']['records'],'source records; no indexability changes.')
