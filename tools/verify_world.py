import argparse,collections,json,math
from pathlib import Path
import osmium, shapely
from build_world import ROOT,point

def run(world,source):
    w=json.loads(world.read_text()); b=w['bounds']; meta=w['metadata']; bynode={}
    assert meta['attribution']=='© OpenStreetMap contributors' and meta['license']=='ODbL 1.0'
    assert [s['number'] for s in w['sectors']]==list(range(1,19))
    def coord(pt):assert len(pt)==2 and all(math.isfinite(v) for v in pt) and b[0]-.11<=pt[0]<=b[2]+.11 and b[1]-.11<=pt[1]<=b[3]+.11
    for k in ('roads','buildings','water','waterways','green','landmarks','sectors'):
        rows=w[k];assert len({r['id'] for r in rows})==len(rows)
        for r in rows:
            if 'center'in r:coord(r['center'])
            if k in ('buildings','water','green'):
                p=shapely.Polygon(r['pts'],r.get('holes',[]));assert p.is_valid and p.area>0,r['id']
                for ring in [r['pts'],*r.get('holes',[])]:
                    for pt in ring:coord(pt)
            if k in ('roads','waterways'):
                for pt in r['pts']:coord(pt)
                assert len(r['pts'])>=2
            if k=='roads':
                assert r['width']>0 and r['widthSource'] in ('width','lanes-estimate','class-estimate')
                for node,pt in ((r['startNode'],r['pts'][0]),(r['endNode'],r['pts'][-1])):
                    if node is not None:
                        assert bynode.setdefault(node,pt)==pt,(r['id'],node)
            if k=='buildings':assert r['height']>0 and r['heightSource'] in ('height','levels-estimate','type-estimate')
    for s in w['sectors']:
        bynode[int(s['labelOsmId'][1:])]=s['center']
    hit=0
    for n in osmium.FileProcessor(str(source),osmium.osm.NODE).with_filter(osmium.filter.IdFilter(bynode)):
        assert bynode[n.id]==point((n.location.lon,n.location.lat)),n.id
        hit+=1
    assert hit==len(bynode)
    assert meta['counts']['roadWays']==len({r['osmId'] for r in w['roads']})
    print('PASS',hit,'distinct true OSM endpoint/sector nodes,',len(w['roads']),'road records,',sum(map(len,[w['buildings'],w['water'],w['green']])),'valid positive-area polygons, IDs unique, all coordinates bounded, all 18 sector labels')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--world',type=Path,default=ROOT/'site/data/world.json');p.add_argument('--source',type=Path,default=ROOT/'data/uttara-source.osm.pbf');a=p.parse_args();run(a.world,a.source)
