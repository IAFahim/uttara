import argparse, hashlib, json, re, sqlite3, tempfile
from pathlib import Path
import osmium
from build_world import ROOT, WIDTH, extract, name, sn

SOURCE_SHA='bd87f8b23684831e4bd2cf726f0ef548027166a7f51fb1181b97019c7a7c9f1e'
TAGSET=set('name name:en name:bn type place highway width lanes oneway layer bridge tunnel surface junction access building building:part height building:levels leisure natural water waterway landuse area boundary'.split())
def prepare(pbf,halo,out):
    db=sqlite3.connect(halo)
    ids={k:set() for k in 'nwr'}
    for table in ('points','lines','multipolygons'):
        cur=db.execute('select * from '+table);cols=[d[0] for d in cur.description]
        for row in cur:
            d=dict(zip(cols,row)); t=json.loads(d['other_tags'] or '{}')
            t.update({k:v for k,v in d.items() if k in TAGSET and v is not None});n=name(t)
            if table=='points' and not (sn(t) or re.search('zam\\s*zam.*tower',n,re.I)):continue
            if table=='lines' and not (t.get('highway') in WIDTH or t.get('highway','').endswith('_link') or t.get('waterway')):continue
            if table=='multipolygons' and not (t.get('building') or sn(t) or t.get('natural') in ('water','wood','grassland','scrub','wetland') or t.get('leisure') or t.get('waterway') or t.get('landuse') in ('basin','reservoir','forest','grass','recreation_ground','meadow','farmland','orchard')):continue
            ty='n' if table=='points' else 'w' if table=='lines' or d.get('osm_way_id') else 'r'
            ids[ty].add(int(d.get('osm_way_id') or d['osm_id']))
    with osmium.BackReferenceWriter(str(out),str(pbf),overwrite=True,remove_tags=True,relation_depth=1) as writer:
        for ty,kind in [('n',osmium.osm.NODE),('w',osmium.osm.WAY),('r',osmium.osm.RELATION)]:
            for o in osmium.FileProcessor(str(pbf),kind).with_filter(osmium.filter.IdFilter(ids[ty])):
                tags={i.k:i.v for i in o.tags if i.k in TAGSET}
                writer.add(o.replace(tags=tags,uid=0,user='',changeset=0))
    print({k:len(v) for k,v in ids.items()})
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('pbf',type=Path);p.add_argument('--halo',type=Path);p.add_argument('--out',type=Path,default=ROOT/'data/uttara-source.osm.pbf')
    a=p.parse_args()
    if hashlib.file_digest(a.pbf.open('rb'),'sha256').hexdigest()!=SOURCE_SHA:raise SystemExit('Wrong Bangladesh snapshot (SHA-256).')
    with tempfile.TemporaryDirectory() as tmp:
        halo=a.halo or Path(tmp)/'candidates.gpkg'
        if not halo.exists():extract(a.pbf,halo,True)
        prepare(a.pbf,halo,a.out)
