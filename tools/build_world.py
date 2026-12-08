import argparse, collections, hashlib, json, math, re, sqlite3, subprocess, tempfile
from pathlib import Path

import osmium
import shapely
from shapely.geometry import box

ROOT = Path(__file__).resolve().parents[1]
BBOX = (90.335,23.832,90.423,23.894)
HALO = (90.33,23.825,90.430,23.905)
ORIGIN = ((BBOX[0]+BBOX[2])/2,(BBOX[1]+BBOX[3])/2)
CLIP = box(*BBOX)
RAD = math.pi/180
PHI = ORIGIN[1]*RAD
E2 = 6.6943799901413165e-3
R = 6378137.0
DEN = 1-E2*math.sin(PHI)**2
MX = RAD*R*math.cos(PHI)/math.sqrt(DEN)
MZ = RAD*R*(1-E2)/DEN**1.5
SOURCE = 'https://download.geofabrik.de/asia/bangladesh/bangladesh-261207.osm.pbf'
RIGHTS = 'https://www.openstreetmap.org/copyright'
ODBL = 'https://opendatacommons.org/licenses/odbl/1-0/'
WIDTH = dict(motorway=13,trunk=12,primary=11,secondary=9,tertiary=8,residential=5.5,unclassified=5.5,living_street=4.5,service=3.5,track=3.3,footway=1.8,cycleway=2.4,path=1.6,pedestrian=3.5,steps=1.8,bridleway=2.5,busway=7,road=5.5)
BANGLA = str.maketrans('০১২৩৪৫৬৭৮৯','0123456789')
def point(xy):
    return [round((xy[0]-ORIGIN[0])*MX,1),round((xy[1]-ORIGIN[1])*MZ,1)]
def coords(ring,polygon=False):
    out=[]
    for xy in ring:
        pt=point(xy)
        if not out or pt!=out[-1]: out.append(pt)
    if polygon and len(out)>1 and out[-1]==out[0]: out.pop()
    return out
def metric(value):
    if not isinstance(value,str): return None
    m=re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*(m|ft|metres|meters|\x27)?\s*',value,re.I)
    if not m: return None
    return float(m[1])*(.3048 if (m[2] or '').lower() in ('ft',"'") else 1)
def bounded(v,lo,hi): return v if v is not None and lo<=v<=hi else None
def width(t,k):
    tag=bounded(metric(t.get('width')),0.4,80)
    if tag: return round(tag,1),'width'
    lanes=t.get('lanes','')
    if lanes.isdigit() and 1<=int(lanes)<=16: return int(lanes)*3.2,'lanes-estimate'
    return WIDTH.get(k,5.5) if not k.endswith('_link') else WIDTH.get(k[:-5],8)*.62,'class-estimate'
def height_facts(t):
    raw=t.get('height')
    tagged=bounded(metric(raw),0.5,1000)
    lv=bounded(metric(t.get('building:levels')),0.1,200)
    review=None
    if tagged is not None:
        if lv is None or lv<2 or 1.8<=tagged/lv<=8:
            return round(tagged,1),lv,'height',review
        review={'reason':'height-level-ratio-outside-1.8-to-8m','osmHeight':raw,'osmHeightM':tagged,'osmLevels':lv}
    if lv is not None: return round(lv*3.1,1),lv,'levels-estimate',review
    return {'garage':3.1,'garages':3.1,'shed':3.1,'roof':3.5,'hut':3,'industrial':6,'warehouse':6,'apartments':15.5,'commercial':9.3,'retail':6.2,'hotel':12.4,'house':6.2}.get(t.get('building'),9.3),None,'type-estimate',review
def heights(t):
    return height_facts(t)[:3]
def name(t): return t.get('name:en') or t.get('name') or ''
def sn(t):
    for s in [t.get('name:en',''),t.get('name',''),t.get('name:bn','')]:
        v=s.translate(BANGLA).lower().strip()
        m=re.fullmatch(r'(?:(?:uttara|উত্তরা)[ ,-]+)?(?:sector|সেক্টর)[\s\-–:]*(\d{1,2})(?:[ ,\-]+(?:uttara|উত্তরা))?',v)
        if m and 1<=int(m[1])<=18: return int(m[1])
def parts(g,k):
    if g.is_empty: return []
    if g.geom_type==k: return [g]
    if g.geom_type in ('GeometryCollection','MultiPolygon','MultiLineString'): return [gg for c in g.geoms for gg in parts(c,k)]
    return []
def rows(conn,table,errors):
    cur=conn.execute('SELECT * FROM '+table)
    keys=[d[0] for d in cur.description]
    for row in cur:
        d=dict(zip(keys,row)); blob=bytes(d.pop('geom'))
        start=8+[0,32,48,48,64][(blob[3]>>1)&7]; g=shapely.from_wkb(blob[start:],on_invalid="fix")
        if g is None:
            errors["invalid_"+table+"_in_halo_skipped"]+=1
            continue
        if g.is_empty or not g.intersects(CLIP): continue
        sid=('w'+str(d['osm_way_id']) if d.get('osm_way_id') else ('n' if table=='points' else 'r' if table=='multipolygons' else 'w')+str(d['osm_id']))
        tags=json.loads(d.pop('other_tags') or '{}')
        tags.update({k:str(v) for k,v in d.items() if k not in ('fid','osm_id','osm_way_id','z_order') and v is not None})
        yield sid,tags,g
def endpoint_nodes(xy,rn,start,stop,line):
    first,last=line.coords[0],line.coords[-1]
    n0=rn[start] if xy[start]==first else None
    n1=rn[stop] if xy[stop]==last else None
    if first==last and (n0 is None or n1 is None):
        matches={rn[i] for i in range(start,stop+1) if xy[i]==first and rn[i] is not None}
        if len(matches)==1:
            node=matches.pop()
            n0=n0 if n0 is not None else node
            n1=n1 if n1 is not None else node
    return n0,n1
def clip_rows(g):
    if not g.is_valid:g=shapely.make_valid(g)
    if CLIP.covers(g):return parts(g,'Polygon')
    return parts(g.intersection(CLIP),'Polygon')
def pg(g):
    pts=coords(g.exterior.coords,True)
    if len(pts)<3:return None
    out={'pts':pts}
    inside=[r for i in g.interiors if len(r:=coords(i.coords,True))>=3]
    if inside:out['holes']=inside
    return out
def extract(pbf,gpkg,halo=True):
    subprocess.run(['ogr2ogr','-f','GPKG',*(['-spat',*map(str,HALO)] if halo else []),'-oo','TAGS_FORMAT=JSON','-oo','COMPRESS_NODES=YES','-oo','MAX_TMPFILE_SIZE=200','-lco','SPATIAL_INDEX=NO',str(gpkg),str(pbf),'points','lines','multipolygons'],check=True)
def build(pbf,gpkg):
    db=sqlite3.connect(gpkg)
    roads=[]; buildings=[]; water=[]; green=[]; waterways=[]; sectors={}; landmarks=[]; errors=collections.Counter()
    def sector(t,sid,g,polygon=None):
        n=sn(t)
        if n is None:return
        if polygon is None and t.get('place') not in ('quarter','neighbourhood','suburb','locality','borough','village'):return
        if polygon and t.get('place') not in ('quarter','neighbourhood','suburb','locality') and not ('landuse' in t or 'boundary' in t):return
        s=sectors.setdefault(n,{'id':'sector-'+str(n),'number':n,'name':'Sector '+str(n)})
        if polygon is not None:
            polys=s.setdefault('polygons',[])
            polys.append(dict(osmId=sid,**polygon))
            s['source']='OSM named area, not a surveyed sector boundary'
            z=g.representative_point()
            if 'center' not in s:s['center']=point(z.coords[0])
        else:
            s['center']=point(g.coords[0]);s['labelOsmId']=sid
            if 'source' not in s:s['source']='OSM place label; boundary unavailable'
    for sid,t,g in rows(db,'points',errors):
        sector(t,sid,g)
        nm=name(t)
        if re.search(r'\bzam\s*zam\b',nm,re.I) and re.search(r'tower',nm,re.I):
            landmarks.append({'id':sid,'name':nm,'center':point(g.coords[0]),'source':'OSM point'})
    raw_ways=[]
    for sid,t,g in rows(db,'lines',errors):
        if t.get('waterway') in ('river','stream','canal','drain','ditch'):
            for ix,line in enumerate(parts(g.intersection(CLIP),'LineString')):
                ps=coords(line.coords)
                if len(ps)>1:waterways.append({'id':sid+':'+str(ix),'osmId':sid,'kind':t['waterway'],'name':name(t),'pts':ps})
        k=t.get('highway','')
        if k not in WIDTH and not (k.endswith('_link') and k[:-5] in WIDTH): continue
        if t.get('area')=='yes' or g.geom_type!='LineString':continue
        raw_ways.append((sid,t,g))
    wanted={int(s[1:]) for s,_,_ in raw_ways}
    refs={w.id:[n.ref for n in w.nodes] for w in osmium.FileProcessor(str(pbf),osmium.osm.WAY).with_filter(osmium.filter.IdFilter(wanted))}
    degrees=collections.Counter()
    for w in refs.values():degrees.update(set(w))
    for sid,t,g in raw_ways:
        k=t['highway']; w,ws=width(t,k); l=t.get('layer',''); bridge=t.get('bridge','no') not in ('no','false','0'); tunnel=t.get('tunnel','no') not in ('no','false','0')
        z=int(l) if re.fullmatch(r'[-+]?\d{1,2}',l) else (1 if bridge else -1 if tunnel else 0)
        xy=list(g.coords); rn=refs.get(int(sid[1:]),[])
        if len(rn)!=len(xy):
            errors['ways_without_matched_node_sequence']+=1
            rn=[None]*len(xy)
        cut=[0]+[i for i in range(1,len(xy)-1) if rn[i] is not None and degrees[rn[i]]>1]+[len(xy)-1]
        for start,stop in zip(cut,cut[1:]):
            src=shapely.LineString(xy[start:stop+1])
            for ix,line in enumerate(parts(src.intersection(CLIP) if not CLIP.covers(src) else src,'LineString')):
                ps=coords(line.coords)
                if len(ps)<2:continue
                n0,n1=endpoint_nodes(xy,rn,start,stop,line)
                rid=f'{sid}:{rn[start] or "p"+str(start)}:{rn[stop] or "p"+str(stop)}'+(f':{ix}' if ix else '')
                row={'id':rid,'osmId':sid,'name':name(t),'highway':k,'width':round(w,1),'widthSource':ws,'layer':z,'bridge':bridge,'startNode':n0,'endNode':n1,'pts':ps}
                for key in ('surface','lanes','oneway','junction','access'):
                    if t.get(key):row[key]=t[key]
                if tunnel:row['tunnel']=True
                roads.append(row)
    for sid,t,g in rows(db,'multipolygons',errors):
        for ix,p in enumerate(clip_rows(g)):
            body=pg(p)
            if not body:continue
            uid=sid if ix==0 else f'{sid}:{ix}'; nm=name(t)
            if sn(t): sector(t,sid,p,body)
            if t.get('building') and t['building'] not in ('no','construction','demolished') and not t.get('building:part'):
                h,lv,hs,review=height_facts(t)
                rec={'id':uid,'osmId':sid,'type':t['building'],'height':h,'heightSource':hs,'levels':lv,**body}
                if review is not None:rec['heightReview']=review
                if nm:rec['name']=nm
                buildings.append(rec)
                if re.search(r'\bzam\s*zam\b',nm,re.I) and re.search(r'tower',nm,re.I):
                    landmarks.append({'id':sid,'name':nm,'center':point(p.representative_point().coords[0]),'source':'OSM footprint','buildingId':uid})
            elif t.get('natural')=='water' or t.get('waterway')=='riverbank' or t.get('landuse') in ('reservoir','basin'):
                water.append({'id':uid,'osmId':sid,'kind':t.get('water') or t.get('waterway') or t.get('landuse') or 'water','name':nm,**body})
            elif t.get('leisure') in ('park','garden','pitch','golf_course','recreation_ground') or t.get('landuse') in ('forest','grass','recreation_ground','meadow','farmland','orchard') or t.get('natural') in ('wood','grassland','scrub','wetland'):
                green.append({'id':uid,'osmId':sid,'kind':t.get('leisure') or t.get('landuse') or t.get('natural'),'name':nm,**body})
    for s in sectors.values():
        polys=s.get('polygons',[])
        if len(polys)==1:s['pts']=polys[0]['pts']
        s['confidence']='mapped area, not cadastral' if polys else 'label only'
    coll={'roads':roads,'buildings':buildings,'water':water,'green':green,'waterways':waterways,'landmarks':landmarks}
    for v in coll.values(): v.sort(key=lambda r:r['id'])
    corr=collections.Counter(s['widthSource'] for s in roads); hh=collections.Counter(s['heightSource'] for s in buildings)
    if len(landmarks)>1:
        keep=[]
        for record in landmarks:
            group=next((r for r in keep if re.sub(r'\W','',r['name']).casefold()==re.sub(r'\W','',record['name']).casefold() and math.dist(r['center'],record['center'])<30),None)
            if group is None: keep.append(record)
            else:group.setdefault('sourceIds',[group['id']]).append(record['id'])
        landmarks[:]=keep
    date='2026-12-07T21:21:35Z'
    meta={'source':SOURCE,'sourceTimestamp':date,'attribution':'© OpenStreetMap contributors','license':'ODbL 1.0','licenseUrl':ODBL,'copyrightUrl':RIGHTS,'sourceFileSha256':'bd87f8b23684831e4bd2cf726f0ef548027166a7f51fb1181b97019c7a7c9f1e','regionalInputSha256':hashlib.file_digest(pbf.open('rb'),'sha256').hexdigest(),'bboxWgs84':BBOX,'projection':'WGS84 local tangent-plane approximation at origin; x east and z north in metres, 0.1 m storage precision, not surveying accuracy.','boundsMeaning':'Rectangular Uttara study window including neighboring context; not a cadastral boundary.','officialReference':'https://wplrs.rajuk.gov.bd/wplrs/ProjectList.aspx','counts':{**{k:len(v) for k,v in coll.items()},'roadWays':len({r['osmId'] for r in roads}),'sectors':len(sectors),'sectorPolygons':sum(bool(s.get('polygons')) for s in sectors.values()),'roadWidthSources':dict(corr),'buildingHeightSources':dict(hh)},'sourceDiagnostics':dict(errors),'elevation':'No measured elevation dataset loaded; layer gives relative stack order, not deck or terrain height.','coverage':'Existing OSM highway classes only. Proposed/construction highway and addresses are not rendered. No unmapped roads, buildings, or official cadastral boundaries are synthesized.'}
    return {'formatVersion':1,'origin':{'lat':ORIGIN[1],'lon':ORIGIN[0]},'metersPerDegree':{'lon':MX,'lat':MZ},'bounds':point(BBOX[:2])+point(BBOX[2:]),'metadata':meta,'sectors':[sectors[i] for i in sorted(sectors)],**coll}
def main():
    p=argparse.ArgumentParser();p.add_argument('pbf',type=Path,nargs='?',default=ROOT/'data/uttara-source.osm.pbf');p.add_argument('--gpkg',type=Path);p.add_argument('--out',type=Path,default=ROOT/'site/data/world.json')
    a=p.parse_args();a.out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        gp=a.gpkg or Path(tmp)/'uttara.gpkg'
        if not gp.exists():extract(a.pbf,gp,False)
        world=build(a.pbf,gp)
    a.out.write_text(json.dumps(world,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf-8')
    print(json.dumps(world['metadata'],indent=2));print([(q['number'],q['source']) for q in world['sectors']])
if __name__=='__main__':main()
