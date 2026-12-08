import argparse
from collections import Counter, defaultdict
from hashlib import file_digest
import json
import math
from pathlib import Path
import unicodedata

import osmium
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon

from build_world import ROOT, SOURCE, RIGHTS, ODBL

COUNTRY='bd87f8b23684831e4bd2cf726f0ef548027166a7f51fb1181b97019c7a7c9f1e'
FOOD={'restaurant','cafe','fast_food','food_court','ice_cream'}
TURN={'mini_roundabout','turning_circle','turning_loop'}
STREET_JUNCTION={'roundabout','circular'}
BAD_SHOP={'no','vacant','closed','disused','abandoned','construction','proposed','yes'}
ROAD_NEAR=22.0
MAX_SPAN=110.0

def clean_text(s):
    return ''.join(c for c in s.strip() if unicodedata.category(c) not in ('Cc','Cf'))[:120]

def classify_shop(t):
    if 'disused:shop' in t or 'abandoned:shop' in t or t.get('disused')=='yes' or t.get('abandoned')=='yes':
        return None
    if (s:=t.get('shop')) and s not in BAD_SHOP:
        return s
    return t.get('amenity') if t.get('amenity') in FOOD else None

def require_hash(p, expected):
    with p.open('rb') as f:
        actual=file_digest(f,'sha256').hexdigest()
    if actual!=expected:
        raise ValueError('Expected SHA-256 '+expected+', got '+actual)

class Window:
    def __init__(self,w):
        self.lon,self.lat=w['origin']['lon'],w['origin']['lat']
        self.x,self.z=w['metersPerDegree']['lon'],w['metersPerDegree']['lat']
        self.west,self.south,self.east,self.north=w['metadata']['bboxWgs84']
    def includes(self,p):
        return self.west<=p[0]<=self.east and self.south<=p[1]<=self.north
    def xy(self,p):
        return [round((p[0]-self.lon)*self.x,1),round((p[1]-self.lat)*self.z,1)]

class Buildings:
    def __init__(self,rows):
        self.by_id=defaultdict(list)
        self.shapes=[Polygon(r['pts'],r.get('holes',[])) for r in rows]
        self.rows=rows
        for i,r in enumerate(rows):
            self.by_id[r['osmId']].append(i)
        self.tree=STRtree(self.shapes)
    def attachment(self,center,source=None):
        p=Point(center)
        options=self.tree.query(p,predicate='covered_by')
        if source:
            source_candidates=[i for i in options if self.rows[i]['osmId']==source]
            if len(source_candidates)==1:
                return self.rows[source_candidates[0]]['id'],'same-source-footprint'
        if len(options)==1:
            return self.rows[options[0]]['id'],'unique-cover'
        return None,'ambiguous-cover' if len(options) else 'no-cover'
    def center(self,rid):
        indices=self.by_id.get(rid)
        if indices and len(indices)==1:
            p=self.shapes[indices[0]].representative_point()
            return [round(p.x,1),round(p.y,1)]

def shop_record(t,rid,kind,center,buildings):
    name=clean_text(t.get('name:en') or t.get('name:bn') or t.get('name') or '')
    row={'id':rid,'kind':kind,'center':center}
    if name:
        row['name']=name
    local=clean_text(t.get('name:bn',''))
    if local and local!=name:
        row['localName']=local
    level=t.get('level')
    if level is not None and level.strip() not in ('0','0.0','G','g'):
        bid,why=None,'non-ground-or-unknown-level'
    else:
        bid,why=buildings.attachment(center,rid if rid[0]!='n' else None)
    row.update(buildingId=bid,attachment=why)
    return row

def topology_records(rid,t,chain,win):
    paths=[]
    here=[]
    for node,p in chain:
        if p is None or not win.includes(p):
            if len(here)>1:
                paths.append(here)
            here=[]
        else:
            here.append((node,win.xy(p)))
    if len(here)>1:
        paths.append(here)
    out=[]
    for i,path in enumerate(paths):
        if len({tuple(p) for _,p in path})<2:
            continue
        out.append({'id':rid if len(paths)==1 else f'{rid}:{i}','osmId':rid,'type':t['junction'],
                    'pts':[p for _,p in path],'nodes':[nid for nid,_ in path]})
    return out

def street_spans(rid,chain,poles,in_window,win):
    out=[]
    run=[]
    for node,p in chain:
        if node not in in_window:
            run=[]
            continue
        if node in poles:
            if run:
                run.append((node,poles[node]['pt']))
                pts=[v for _,v in run]
                length=sum(math.dist(a,b) for a,b in zip(pts,pts[1:]))
                if 2<=length<=MAX_SPAN and len({tuple(v) for v in pts})>1:
                    first,last=run[0][0],run[-1][0]
                    out.append({'id':f'{rid}:{first}:{last}','osmId':rid,'type':'minor_line',
                                'nodes':[n for n,_ in run],'pts':pts})
            run=[(node,poles[node]['pt'])]
        elif run:
            run.append((node,win.xy(p)))
    return out

def extract(pbf,w):
    win=Window(w)
    builds=Buildings(w['buildings'])
    roads=STRtree([LineString(r['pts']) for r in w['roads'] if not r.get('bridge') and not r.get('tunnel')])
    stores=[]; poles={}; links=[]; junctions=[]
    raw=Counter({'mappedPowerPoles':0,'mappedPowerTowers':0,'mappedLocalMinorWays':0})
    def common_keys(*items):
        return osmium.filter.KeyFilter(*items)
    processor=(osmium.FileProcessor(str(pbf)).with_locations('flex_mem')
               .with_filter(common_keys('shop','amenity','power','junction','highway')))
    for elem in processor:
        t=dict(elem.tags)
        if elem.is_node():
            p=(elem.location.lon,elem.location.lat)
            if not win.includes(p):
                continue
            center=win.xy(p)
            oid='n'+str(elem.id)
            if (k:=classify_shop(t)):
                stores.append(shop_record(t,oid,k,center,builds))
            if (typ:=t.get('highway')) in TURN:
                junctions.append({'id':oid,'osmId':oid,'type':typ,'center':center})
            if t.get('power') in ('pole','tower'):
                raw['mappedPowerPoles' if t['power']=='pole' else 'mappedPowerTowers']+=1
                if t['power']=='pole' and len(roads.query(Point(center),predicate='dwithin',distance=ROAD_NEAR)):
                    poles[elem.id]={'id':oid,'type':'pole','pt':center}
        elif elem.is_way():
            oid='w'+str(elem.id)
            if (mode:=t.get('power'))!='minor_line' and t.get('junction') not in STREET_JUNCTION and not classify_shop(t):
                continue
            chain=[]
            for n in elem.nodes:
                p=(n.lon,n.lat) if n.location.valid() else None
                chain.append((n.ref,p))
            inside={i for i,p in chain if p is not None and win.includes(p)}
            if not inside:
                continue
            if t.get('junction') in STREET_JUNCTION:
                junctions.extend(topology_records(oid,t,chain,win))
            if mode=='minor_line' and t.get('location') not in ('underground','underwater') and not t.get('layer','').startswith('-'):
                raw['mappedLocalMinorWays']+=1
                links.extend(street_spans(oid,chain,poles,inside,win))
            if (k:=classify_shop(t)):
                center=builds.center(oid)
                if center is None:
                    ps=[win.xy(p) for _,p in chain if p is not None]
                    if len(ps)>3 and ps[0]==ps[-1]:
                        p=Polygon(ps)
                        if p.is_valid and p.area>0:
                            cp=p.representative_point()
                            pos=(win.lon+cp.x/win.x,win.lat+cp.y/win.z)
                            if win.includes(pos):
                                center=[round(cp.x,1),round(cp.y,1)]
                if center is not None:
                    stores.append(shop_record(t,oid,k,center,builds))
        elif elem.is_relation():
            oid='r'+str(elem.id)
            if (k:=classify_shop(t)) and (center:=builds.center(oid)) is not None:
                stores.append(shop_record(t,oid,k,center,builds))
    result={'shops':stores,'poles':list(poles.values()),'lines':links,'junctions':junctions}
    for k,v in result.items():
        v.sort(key=lambda x:x['id'])
        if len(v)!=len({r['id'] for r in v}):
            raise ValueError('Found duplicate IDs in '+k)
    result['metadata']={'schema':'uttara-street-evidence-v1','source':SOURCE,'sourceFileSha256':COUNTRY,
                        'sourceTimestamp':w['metadata']['sourceTimestamp'],'bboxWgs84':w['metadata']['bboxWgs84'],
                        'origin':w['origin'],'attribution':'© OpenStreetMap contributors','copyrightUrl':RIGHTS,'licenseUrl':ODBL,
                        'counts':{**{k:len(v) for k,v in result.items()},**raw,
                                  'shopAttachment':dict(sorted(Counter(r['attachment'] for r in stores).items())),
                                  'junctionTypes':dict(sorted(Counter(r['type'] for r in junctions).items())),
                                  'namedShops':sum('name' in r for r in stores)},
                        'limitations':'Dated OSM evidence only. No current tenant, floor/door position, electrical survey, or complete coverage claim. Lines require two street-adjacent mapped electric poles on the same minor service way, without synthetic endpoints.'}
    return {'schema':'uttara-street-evidence-v1','regionalInputSha256':w['metadata']['regionalInputSha256'],**result}

def main():
    p=argparse.ArgumentParser()
    p.add_argument('pbf',type=Path)
    p.add_argument('--world',type=Path,default=ROOT/'site/data/world.json')
    p.add_argument('--out',type=Path,default=ROOT/'site/data/street-evidence.json')
    a=p.parse_args()
    require_hash(a.pbf,COUNTRY)
    out=extract(a.pbf,json.loads(a.world.read_text()))
    a.out.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(json.dumps(out['metadata']['counts'],sort_keys=True))

if __name__=='__main__':
    main()
