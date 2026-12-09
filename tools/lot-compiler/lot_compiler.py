import argparse
import hashlib
import json
import math
from collections import Counter
from pathlib import Path
import shapely as s
from shapely.geometry import LineString, Point, Polygon, mapping, shape

AREAS={3:201.,5:335.,7.5:502.5}
FRONTAGES={3:10.5,5:13.,7.5:16.}
RESERVATIONS={'water','rail','airport','park','parking'}
SETBACK=1.5


def polys(g):
    if g.is_empty:return []
    if g.geom_type=='Polygon':return [g]
    return [x for p in getattr(g,'geoms',()) for x in polys(p)]


def geometric_key(g):
    return s.normalize(g).wkb_hex


def unions(g):
    return s.union_all(sorted((x for x in g if not x.is_empty),key=geometric_key))


def parse_poly(raw):
    g=shape(raw)
    if g.geom_type not in ('Polygon','MultiPolygon') or not g.is_valid or g.area<=0 or not all(math.isfinite(v) for p in s.get_coordinates(g) for v in p):
        raise ValueError('requires valid nonempty polygons in local metres')
    return s.normalize(g)


def parse_point(q):
    if len(q)!=2 or not all(isinstance(v,(int,float)) and math.isfinite(v) for v in q):raise ValueError('invalid metre coordinate')
    return Point(q)


def ordered(rows):
    ids=[q['id'] for q in rows]
    if any(not isinstance(k,str) or not k for k in ids) or len(ids)!=len(set(ids)):raise ValueError('missing or duplicate stable input ID')
    return sorted(rows,key=lambda q:q['id'])


def typed_road(row,domain):
    st=row['stratum']
    if st not in ('ground','elevated'):raise ValueError('roads need explicit ground/elevated stratum')
    geom=parse_poly(row['geometry']).intersection(domain)
    ax,ends,trace=None,None,[]
    if st=='ground':
        ends=list(row.get('endpointIds',[]));trace=[parse_point(p).coords[0] for p in row.get('axis',[])]
        if len(ends)==2 and str(ends[0])>str(ends[1]):ends.reverse();trace.reverse()
        if len(ends)==2 and ends[0]==ends[1] and trace:
            if len(trace)>2 and trace[0]==trace[-1]:
                u=trace[:-1]; all_starts=[v[k:]+v[:k] for v in (u,u[::-1]) for k in range(len(v))];u=min(all_starts);trace=u+[u[0]]
            else:trace=min(trace,trace[::-1])
        if len(ends)==2 and ends[0]!=ends[1] and all(z not in ('None','',None) for z in ends) and len(trace)>=2 and not any(p==q for p,q in zip(trace,trace[1:])):
            trial=LineString(trace);ax=trial if trial.is_simple and trial.length>0 else None
    return dict(id=row['id'],stratum=st,geom=geom,axis=ax,ends=ends,trace=trace)


def typed_reservation(row,domain):
    k=row['kind']
    if k not in RESERVATIONS:raise ValueError('unknown reservation type')
    if not isinstance(row.get('blocksGround',k in {'water','airport'}),bool):raise ValueError('blocksGround must be boolean')
    return dict(id=row['id'],kind=k,geom=parse_poly(row['geometry']).intersection(domain),blocksGround=row.get('blocksGround',k in {'water','airport'}))


def wire_id(namespace,stem):
    return namespace+'-'+hashlib.sha256(('uttara84/v1|'+stem).encode()).hexdigest()[:22]


def anchor_id(r,side,station):
    return wire_id('lot',f"{r['id']}|{r['ends'][0]}|{r['ends'][1]}|{side}|{round(station*100)}")


def merge_station_intersections(g):
    if g.geom_type=='LineString' and not g.is_empty:return [g]
    return [u for q in getattr(g,'geoms',()) for u in merge_station_intersections(q)]


def station_record(road, observation, block):
    axis=road['axis']; where=axis.project(observation); near=axis.interpolate(where);
    a=axis.interpolate(max(0,where-.15));b=axis.interpolate(min(axis.length,where+.15)); ux,uz=b.x-a.x,b.y-a.y
    length=math.hypot(ux,uz)
    if length<=0:return None
    ux,uz=ux/length,uz/length
    signed=-(observation.x-near.x)*uz+(observation.y-near.y)*ux
    if abs(signed)<1e-5:return None
    side=1 if signed>0 else -1
    nx,nz=-uz*side,ux*side
    return where,near,side,(ux,uz),(nx,nz)


def fit_site(observed,preset,road,block,hard):
    station=station_record(road,observed,block)
    if not station:return 'no_frontage_side',None
    at,pt,side,(ux,uz),(nx,nz)=station
    width=FRONTAGES[preset];half=width/2;depth=AREAS[preset]/width
    if at<half+1 or at>road['axis'].length-half-1:return 'corner_or_incomplete_frontage',None
    def xy(u,d):return (pt.x+u*ux+d*nx,pt.y+u*uz+d*nz)
    def radial(p):return (p[0]-pt.x)*nx+(p[1]-pt.y)*nz
    chords=[]
    for frac in (-.5,-.375,-.25,-.125,0,.125,.25,.375,.5):
        u=frac*width
        cross=LineString([xy(u,-30),xy(u,30)])
        segments=merge_station_intersections(road['geom'].intersection(cross))
        curb=[max(radial(t) for t in q.coords) for q in segments if q.distance(Point(xy(u,0)))<=.35]
        if not curb:return 'unproven_actual_curb_along_frontage',None
        chords.append(max(curb))
    if max(chords)-min(chords)>.35:return 'curved_or_irregular_curb',None
    offset=max(chords)+.016
    lot=Polygon([xy(-half,offset),xy(half,offset),xy(half,offset+depth),xy(-half,offset+depth)])
    overlap=lot.intersection(hard).area
    clipped=lot.intersection(block).difference(hard)
    if len(polys(clipped))>1:return 'split_lot_unproven_no_component_invented',None
    if not block.covers(lot) or overlap>0:return 'preset_does_not_fit_measured_block_or_reservation',None
    if not lot.covers(observed):return 'source_point_not_within_supported_preset_lot',None
    along=LineString([xy(-half,offset),xy(half,offset)])
    if along.intersection(road['geom'].buffer(.42)).length<width*.85:return 'inadequate_measured_road_frontage',None
    shell=lot.buffer(-SETBACK,join_style='mitre')
    if shell.is_empty or shell.geom_type!='Polygon' or shell.area<30 or shell.intersection(hard).area>0:return 'no_buildable_inset_after_protected_projection',None
    if not lot.covers(shell) or lot.boundary.distance(shell)<SETBACK-1e-8:raise AssertionError('invalid lot inset')
    return None,dict(id=anchor_id(road,side,at),roadId=road['id'],side='canonical-left' if side>0 else 'canonical-right',stationCentimetres=round(at*100),preset=preset,requestedAreaM2=AREAS[preset],estimatedAreaM2=round(lot.area,6),estimatedShellAreaM2=round(shell.area,6),setbackM=SETBACK,presetFrontageM=width,lot=lot,shell=shell)


def candidates(road, ground_block):
    return road['geom'].boundary.intersection(ground_block.boundary).length>=3.


def typed_retained(row,domain):
    k=row['kind']
    if k not in ('retained-source','verified-landmark'):raise ValueError('unknown retained obstacle kind')
    o=row.get('replacedByObservationId')
    if k=='verified-landmark' and o is not None:raise ValueError('verified landmark cannot be a replaceable map observation')
    if o is not None and (not isinstance(o,str) or not o):raise ValueError('invalid retained structure replaceable observationId')
    return dict(id=row['id'],kind=k,geom=parse_poly(row['geometry']).intersection(domain),replacedBy=o)


def input_fingerprint(data,domain,roads,reservations,observations,retained):
    payload=dict(schema=data['schemaVersion'],frame=data['frameId'],origin=data.get('origin'),units=data['units'],domain=geometric_key(domain),sourceRawWorldSha256=data.get('sourceRawWorldSha256'),renderedReferenceCommit=data.get('renderedReferenceCommit'),pavements=[[r['id'],r['stratum'],geometric_key(r['geom']),r['ends'],r['trace']] for r in roads],reservations=[[q['id'],q['kind'],q['blocksGround'],geometric_key(q['geom'])] for q in reservations],observations=[[r['id'],tuple(parse_point(r['point']).coords[0]),r.get('katha',3)] for r in observations],retainedStructures=[[r['id'],r['kind'],r['replacedBy'],geometric_key(r['geom'])] for r in retained])
    return hashlib.sha256(json.dumps(payload,sort_keys=True,separators=(',',':'),allow_nan=False).encode()).hexdigest()


def canonical_registry_fingerprint(data):
    if data.get('schemaVersion')!=1 or data.get('units')!='local-metres':raise ValueError('unsupported proof input schema/metric frame')
    domain=parse_poly(data['domain']);roads=[typed_road(q,domain) for q in ordered(data['pavements'])];pas=[typed_reservation(q,domain) for q in ordered(data.get('reservations',[]))];obs=ordered(data.get('observations',[]));ret=[typed_retained(q,domain) for q in ordered(data.get('retainedStructures',[]))]
    return input_fingerprint(data,domain,roads,pas,obs,ret)


def compile_lots(data):
    if data['schemaVersion']!=1 or data['units']!='local-metres':raise ValueError('unknown proof input schema/metric frame')
    domain=parse_poly(data['domain']); crs=data['frameId'];
    if not isinstance(crs,str) or not crs:raise ValueError('missing stable local frame')
    roads=[typed_road(q,domain) for q in ordered(data['pavements'])]
    reserves=[typed_reservation(q,domain) for q in ordered(data.get('reservations',[]))]
    observations=ordered(data.get('observations',[]));retained=[typed_retained(q,domain) for q in ordered(data.get('retainedStructures',[]))];sourceHash=input_fingerprint(data,domain,roads,reserves,observations,retained)
    if any(q['replacedBy'] is not None and q['replacedBy'] not in {r['id'] for r in observations} for q in retained):raise ValueError('retained structure can only be replaced by an explicit observation')
    if 'expectedInputRegistrySha256' in data and data['expectedInputRegistrySha256']!=sourceHash:raise ValueError('pinned input registry SHA-256 mismatch')
    land_streets=[q for q in roads if q['stratum']=='ground' and not q['geom'].is_empty]
    separators=unions([r['geom'] for r in land_streets]+[r['geom'] for r in reserves if r['blocksGround']]); ground=domain.difference(separators)
    hard=unions([r['geom'] for r in roads+reserves]);prep=[];blocks=[];lots=[];blocked=[]
    for g in sorted(polys(ground),key=geometric_key):
        id_=wire_id('block',crs+'|'+geometric_key(g));open_=g.boundary.intersects(domain.boundary);front=[r for r in land_streets if r['axis'] is not None and candidates(r,g)]
        state='unproven-crop-boundary' if open_ else 'unbuildable-below-smallest-preset' if g.area<AREAS[3] else 'observed-road-bounded' if front else 'unproven-no-ground-frontage'
        blocks.append(dict(id=id_,status=state,areaM2=round(g.area,6),roadIds=[r['id'] for r in front],geometry=mapping(g)))
        prep.append((id_,g,state,front))
    choices=[]
    for row in observations:
        o=parse_point(row['point']);preset=row.get('katha',3)
        if preset not in AREAS:raise ValueError('supported estimates are 3, 5, or 7.5 katha')
        b=[(id_,g,state,front) for id_,g,state,front in prep if g.contains(o)]
        if hard.covers(o):
            statuses=sorted({r['kind'] for r in reserves if r['geom'].covers(o)})
            knownParking=[r for r in reserves if r['kind']=='parking' and r['geom'].covers(o)]
            if knownParking and 'water' not in statuses and 'rail' not in statuses and 'airport' not in statuses and not any(r['geom'].covers(o) for r in roads):
                blocked.append(dict(id=row['id'],status='reserved-parking',reason='explicit_mapped_parking_keep_empty',reservations=[r['id'] for r in knownParking]));continue
            blocked.append(dict(id=row['id'],status='blocked',reason='source_point_in_protected_projection',protectedKinds=statuses));continue
        if len(b)!=1:blocked.append(dict(id=row['id'],status='blocked',reason='source_point_not_in_unique_ground_block'));continue
        id_,g,state,front=b[0]
        if state!='observed-road-bounded':blocked.append(dict(id=row['id'],status='blocked',blockId=id_,reason=('region_boundary_touched' if state=='unproven-crop-boundary' else state)));continue
        offers=[]
        for r in front:
            curb=g.boundary.intersection(r['geom'].boundary)
            if curb.length>0:offers.append((curb.distance(o),r['id'],r))
        offers.sort(key=lambda x:(x[0],x[1]));
        if not offers or offers[0][0]>30.:blocked.append(dict(id=row['id'],status='blocked',blockId=id_,reason='no_near_measured_frontage'));continue
        if len(offers)>1 and offers[1][0]-offers[0][0]<.45:
            blocked.append(dict(id=row['id'],status='blocked',blockId=id_,reason='competing_corner_frontage_without_evidence',roadIds=[offers[0][1],offers[1][1]]));continue
        error,proposal=fit_site(o,preset,offers[0][2],g,hard)
        if error:blocked.append(dict(id=row['id'],status='blocked',blockId=id_,roadId=offers[0][1],reason=error));continue
        choices.append(dict(proposal,observationId=row['id'],blockId=id_,distance=offers[0][0]))
    n=Counter(q['id'] for q in choices)
    used=[]
    for q in sorted(choices,key=lambda x:(x['id'],x['distance'],x['observationId'])):
        id_=q['observationId']; block=q['blockId']
        if n[q['id']]>1:blocked.append(dict(id=id_,status='blocked',blockId=block,reason='duplicate_stable_frontage_anchor'));continue
        if any(q['lot'].intersection(b['lot']).area>0 for b in used):blocked.append(dict(id=id_,status='blocked',blockId=block,reason='conflicting_estimated_parcel_nonoverlap_required'));continue
        used.append(q)
    while used:
        proposed={q['observationId'] for q in used}; survivors=[]
        for q in used:
            conflicts=[r for r in retained if r['replacedBy'] not in proposed and q['lot'].intersection(r['geom']).area>0]
            if conflicts:
                blocked.append(dict(id=q['observationId'],status='blocked',blockId=q['blockId'],reason='verified_landmark_overlap' if any(x['kind']=='verified-landmark' for x in conflicts) else 'retained_visible_source_overlap',obstacles=[r['id'] for r in conflicts]));continue
            survivors.append(q)
        if len(survivors)==len(used):break
        used=survivors
    for q in used:
        copy={k:v for k,v in q.items() if k not in ('lot','shell','distance')};lots.append(dict(copy,geometry=mapping(q['lot']),shellGeometry=mapping(q['shell']),status='estimated_plot_not_surveyed'))
    preserved=[r for r in retained if r['replacedBy'] not in {q['observationId'] for q in used}]
    for i,q in enumerate(used):
        assert q['lot'].intersection(hard).area==0 and q['shell'].intersection(hard).area==0
        assert all(q['lot'].intersection(r['geom']).area==0 and q['shell'].intersection(r['geom']).area==0 for r in preserved)
        assert not any(q['lot'].intersection(p['lot']).area>0 or q['shell'].intersection(p['shell']).area>0 for p in used[:i])
    for q in blocked:
        q['disposition']='retain_unmodified_source_with_explicit_hold_no_clearance_claim' if q['status']=='blocked' else 'keep_empty_only_explicit_parking_reservation'
    return dict(schemaVersion=1,inputRegistrySha256=sourceHash,frameId=crs,units='local-metres',basis='estimated lots from paved frontage and point observations, not cadastral or surveyed',blocks=blocks,lots=lots,blocked=sorted(blocked,key=lambda q:q['id']),reservations=[dict(id=r['id'],kind=r['kind'],status='reserved-keep-empty',geometry=mapping(r['geom'])) for r in reserves if not r['geom'].is_empty],protection=dict(groundSeparatorM2=round(separators.area,6),allProtectedProjectionM2=round(hard.area,6),pavedGroundRoads=len(land_streets),retainedStructureCount=len(preserved),verifiedLandmarkCount=sum(q['kind']=='verified-landmark' for q in preserved),unbuildableMicrocomponents=sum(g.area<1 for _,g,_,_ in prep)))


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('input',type=Path);parser.add_argument('--output',type=Path);args=parser.parse_args()
    data=compile_lots(json.loads(args.input.read_text()));out=json.dumps(data,indent=2,allow_nan=False)+'\n'
    if args.output:args.output.write_text(out)
    else:print(out,end='')
