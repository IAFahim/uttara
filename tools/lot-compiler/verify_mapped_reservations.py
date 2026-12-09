import hashlib
import json
import sys
from pathlib import Path
from shapely.affinity import translate
from shapely.geometry import Point, mapping, shape
from lot_compiler import compile_lots
from test_lot_compiler import unrelated

SOURCES={
    'w622496483':(20,'airport',True),
    'w595190033':(6,'rail',True),
    'w1014196019':(10,'rail',False),
    'w1014126002':(6,'rail',False),
    'w1014195292':(11,'rail',False),
    'w32561594':(5,'rail',False),
}
HOLD={'mrt6-physical-envelope','mainline-railway-right-of-way'}


def scaffold(x,y):
    data=unrelated()
    dx,dy=x-42,y-36
    def shift(poly):return mapping(translate(shape(poly),dx,dy))
    data.update(frameId='uttara-world-origin-pinned',domain=shift(data['domain']),observations=[dict(id='probe',point=[x,y],katha=3)])
    for r in data['pavements']:
        r['geometry']=shift(r['geometry'])
        r['axis']=[[a+dx,b+dy] for a,b in r['axis']]
    return data


def probe(row,x,y,edge):
    data=scaffold(x,y)
    without=compile_lots(data)
    lot,=without['lots']
    geom=shape(row['geometry'])
    assert not without['blocked'] and lot['observationId']=='probe'
    assert all(shape(lot[key]).intersection(geom).area>0 for key in ('geometry','shellGeometry'))
    assert geom.covers(Point(x,y)) != edge
    data['reservations']=[row]
    with_mask=compile_lots(data)
    blocked,=with_mask['blocked']
    mask,=with_mask['reservations']
    assert mask['id']==row['id'] and shape(mask['geometry']).equals(geom.intersection(shape(data['domain'])))
    assert not with_mask['lots'] and blocked['id']=='probe' and blocked['status']=='blocked'
    assert blocked['disposition']=='retain_unmodified_source_with_explicit_hold_no_clearance_claim'
    if edge:
        assert blocked['reason']=='preset_does_not_fit_measured_block_or_reservation'
    else:
        assert blocked['reason']=='source_point_in_protected_projection' and blocked['protectedKinds']==[row['kind']]
    assert (without['blocks']!=with_mask['blocks'])==row['blocksGround']


def clear_probe(row):
    geom=shape(row['geometry'])
    x,y=max(geom.exterior.coords)
    data=scaffold(x+25,y)
    lot,=compile_lots(data)['lots']
    assert all(shape(lot[key]).distance(geom)>0 for key in ('geometry','shellGeometry'))
    data['reservations']=[row]
    result=compile_lots(data)
    candidate,=result['lots']
    assert not result['blocked'] and candidate['observationId']=='probe'
    for key in ('geometry','shellGeometry'):
        assert shape(lot[key]).equals(shape(candidate[key]))


def run(path):
    if not __debug__:raise RuntimeError('Assertions must be enabled')
    blob=path.read_bytes()
    assert hashlib.sha256(blob).hexdigest()=='282d1435fe1fd3ce67e657e38197b81027573a3f06be94d440e6a7a667590348'
    data=json.loads(blob)
    assert data['frameId']=='uttara-world-origin-pinned' and {r['id'] for r in data['coverage'] if r['state']=='unresolved'}==HOLD
    rows=data['reservations']
    assert len(rows)==len(SOURCES) and {r['id'] for r in rows}==set(SOURCES)
    for row in rows:
        assert (row['source']['version'],row['kind'],row['blocksGround'])==SOURCES[row['id']]
        geom=shape(row['geometry'])
        mid=geom.representative_point()
        probe(row,mid.x,mid.y,False)
        clear_probe(row)
        if not row['blocksGround']:
            x,y=max(geom.exterior.coords)
            probe(row,x+1,y,True)
    print('Mapped reservations: 6 interior probes and 4 outside-anchor overlap probes held, 6 disjoint controls unchanged; interstation envelope and mainline right-of-way unresolved.')


if __name__=='__main__':run(Path(sys.argv[1]))
