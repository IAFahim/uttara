import argparse, json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def features(w,layers):
    o=w['origin']; m=w['metersPerDegree']
    def ll(pt):return [round(o['lon']+pt[0]/m['lon'],7),round(o['lat']+pt[1]/m['lat'],7)]
    def ring(p):return [ll(x) for x in p]+[ll(p[0])]
    for layer in layers:
        for r in w[layer]:
            if layer in ('roads','waterways'):
                geom={'type':'LineString','coordinates':[ll(x) for x in r['pts']]}
            elif layer in ('sectors','landmarks'):
                geom={'type':'Point','coordinates':ll(r['center'])}
            else:
                geom={'type':'Polygon','coordinates':[ring(r['pts']),*[ring(p) for p in r.get('holes',[])]]}
            props={k:v for k,v in r.items() if k not in ('id','pts','polygons','holes','center')}
            props['layerType']=layer
            yield {'type':'Feature','id':r['id'],'properties':props,'geometry':geom}
            if layer=='sectors':
                for p in r.get('polygons',[]):
                    yield {'type':'Feature','id':r['id']+':'+p['osmId'],'properties':{'name':r['name'],'osmId':p['osmId'],'coverage':'OSM named area; not cadastral'},'geometry':{'type':'Polygon','coordinates':[ring(p['pts']),*[ring(h) for h in p.get('holes',[])]]}}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--world',type=Path,default=ROOT/'site/data/world.json');p.add_argument('--out',type=Path,required=True);p.add_argument('--layers',nargs='+',default=['roads','buildings','water','waterways','green','sectors','landmarks'])
    a=p.parse_args();w=json.loads(a.world.read_text())
    with a.out.open('w') as f:
        f.write('{"type":"FeatureCollection","license":"ODbL-1.0","attribution":"© OpenStreetMap contributors","features":[')
        for i,feat in enumerate(features(w,a.layers)):f.write((',' if i else '')+json.dumps(feat,ensure_ascii=False,separators=(',',':')))
        f.write(']}\n')
