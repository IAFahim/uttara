from collections import Counter
from itertools import combinations
from pathlib import Path
import hashlib
import json
import sys
import shapely as sh
from shapely.geometry import Point, shape

D=Path(__file__).resolve().parent


def read(name):
    return json.loads((D/name).read_bytes())


def measured(subjects, surfaces):
    return [(name,key,g.intersection(mask).area) for name,g in subjects for key,mask in surfaces if g.intersects(mask)]


def verify(source, out):
    domain=shape(source['domain'])
    obs={r['id']:Point(r['point']) for r in source['observations']}
    roads=[(r['id'],shape(r['geometry'])) for r in source['pavements']]
    reservations=[(r['id'],shape(r['geometry'])) for r in source['reservations']]
    accepted={r['observationId']:r for r in out['lots']}
    held={r['id']:r for r in out['blocked']}
    blocks={r['id']:r for r in out['blocks']}
    assert len(accepted)==len(out['lots']) and len(held)==len(out['blocked']) and len(blocks)==len(out['blocks'])
    assert not accepted.keys() & held.keys() and accepted.keys() | held.keys() == obs.keys()
    assert out['inputRegistrySha256']==source['expectedInputRegistrySha256'] and out['units']=='local-metres'
    retained=[(r['id'],shape(r['geometry'])) for r in source['retainedStructures'] if r.get('replacedByObservationId') not in accepted]
    assert len(retained)==out['protection']['retainedStructureCount']
    ground=[shape(r['geometry']) for r in source['pavements'] if r['stratum']=='ground']
    ground += [shape(r['geometry']) for r in source['reservations'] if r.get('blocksGround',r['kind'] in {'water','airport'})]
    land=domain.difference(sh.union_all(ground))
    lot_geoms=[]; shell_geoms=[]
    for oid,r in accepted.items():
        g, shell=shape(r['geometry']), shape(r['shellGeometry'])
        lot_geoms.append((r['id'],g));shell_geoms.append((r['id'],shell))
        assert g.is_valid and shell.is_valid and domain.covers(g) and g.covers(obs[oid])
    intersections={}
    for label, blocker in (('road',roads),('reservation',reservations),('retained',retained)):
        for kind,geom in (('lot',lot_geoms),('shell',shell_geoms)):
            receipt=measured(geom,blocker)
            positive=[item for item in receipt if item[2]>0]
            assert not positive, (kind,label,positive)
            intersections[f'{kind}-{label}']={'pairsChecked':len(geom)*len(blocker),'positivePairs':len(positive),'maxPositiveAreaM2':max((item[2] for item in receipt),default=0)}
    for kind,geom in (('lot',lot_geoms),('shell',shell_geoms)):
        pairs=list(combinations(geom,2))
        assert all(x[1].intersection(y[1]).area==0 for x,y in pairs),kind
        intersections[f'{kind}-pair']={'pairsChecked':len(pairs),'positivePairs':0,'maxPositiveAreaM2':0}
    for oid,r in accepted.items():
        g,shell=shape(r['geometry']),shape(r['shellGeometry'])
        b=blocks[r['blockId']]
        reported_component=shape(b['geometry'])
        true_components=[p for p in sh.get_parts(land) if p.covers(obs[oid])]
        assert len(true_components)==1, oid
        true_component=true_components[0]
        assert not true_component.intersects(domain.boundary) and b['status']=='observed-road-bounded',oid
        assert abs(true_component.symmetric_difference(reported_component).area)<1e-7, oid
        assert true_component.covers(g),oid
        assert r['status']=='estimated_plot_not_surveyed' and r['setbackM']==1.5
        assert abs(g.area-67*float(r['preset']))<1e-7 and r['preset'] in (3,5,7.5)
        assert g.covers(shell) and shell.boundary.distance(g.boundary)>=1.5-1e-9
        assert g.buffer(-1.5,join_style='mitre').symmetric_difference(shell).area<1e-7
    for oid,r in held.items():
        assert r['reason'] and (r['disposition'].startswith('retain_unmodified_source') or r['disposition']=='keep_empty_only_explicit_parking_reservation')
        if r['reason']=='region_boundary_touched':
            assert blocks[r['blockId']]['status']=='unproven-crop-boundary'
            region=[p for p in sh.get_parts(land) if p.covers(obs[oid])]
            assert len(region)==1 and region[0].intersects(domain.boundary),oid
    prior=measured(retained,roads)
    return dict(accepted=len(accepted),retained=len(retained),held=Counter(r['reason'] for r in held.values()),blockStatuses=Counter(r['status'] for r in blocks.values()),pavements=len(roads),reservations=Counter(r['kind'] for r in source['reservations']),intersections=intersections,existingRetainedRoadPositivePairs=sum(a>0 for _,_,a in prior),existingRetainedRoadMaxAreaM2=max((a for _,_,a in prior),default=0),zeroNewIntersectionsIsVacuous=not accepted)


if __name__=='__main__':
    for case in sys.argv[1:]:
        input_name=case+'.fixture.json'
        raw_hash=hashlib.sha256((D/input_name).read_bytes()).hexdigest()
        source,result=read(input_name),read(case+'.receipt.json')
        prereg=D/(case+'.preregistration.json')
        if prereg.exists():
            registration=json.loads(prereg.read_bytes())
            assert registration['outcomeNotUsed'] and registration['fixtureFileSha256']==raw_hash
            assert registration['expectedInputRegistrySha256']==source['expectedInputRegistrySha256']
        print(json.dumps(dict(case=case,fixtureFileSha256=raw_hash,**verify(source,result)),allow_nan=False,sort_keys=True))
