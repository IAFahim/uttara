from pathlib import Path
from collections import Counter
import argparse
import hashlib
import json
import sys
from shapely.geometry import Point,shape
import shapely as sh

D=Path(__file__).resolve().parent
GROUPS=('closed','open')


def load(directory,k,ext):
    return json.loads((directory/f'sector3-{k}.{ext}.json').read_bytes())


def main():
    cli=argparse.ArgumentParser();cli.add_argument('--fixture-dir',type=Path,default=D);cli.add_argument('--verifier-dir',type=Path,default=D);args=cli.parse_args()
    dir_=args.fixture_dir;sys.path.insert(0,str(args.verifier_dir.resolve()))
    from verify_fixture_outputs import verify
    records={}
    for k in GROUPS:
        raw=load(dir_,k,'fixture');out=load(dir_,k,'receipt');plan=load(dir_,k,'preregistration')
        assert hashlib.sha256((dir_/f'sector3-{k}.fixture.json').read_bytes()).hexdigest()==plan['fixtureFileSha256']
        assert out['inputRegistrySha256']==raw['expectedInputRegistrySha256']==plan['expectedInputRegistrySha256'] and plan['didNotUseLotOutcomes']
        assert plan['atlasSourceCommit']==raw['renderedReferenceCommit']=='c0b8c1097c548704ac3cfc1333cf5331a578364b'
        assert plan['atlasWorldSha256']==raw['sourceRawWorldSha256']=='4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc'
        report=verify(raw,out);records[k]=raw,out,report,plan
    close,cresult,cverify,cplan=records['closed']
    cut,oresult,overify,oplan=records['open']
    def exact_rows(rows):return {r['id']:r for r in rows}
    assert len(close['observations'])==12 and len(cresult['lots'])==8 and len(cresult['blocked'])==4
    assert len(cut['observations'])==7 and len(oresult['blocked'])==7
    assert Counter(r['reason'] for r in cresult['blocked'])=={'region_boundary_touched':3,'competing_corner_frontage_without_evidence':1}
    assert Counter(r['preset'] for r in cresult['lots'])=={3:5,5:3}
    assert Counter(r['stratum'] for r in close['pavements'])=={'ground':22,'elevated':2}
    assert Counter(r['stratum'] for r in cut['pavements'])=={'ground':11,'elevated':2}
    assert cverify['retained']==57 and overify['retained']==44
    roads=exact_rows(close['pavements'])
    assert all(roads[r['id']]==r for r in cut['pavements'])
    old={r['id']:r for r in close['observations']}
    assert all(old[r['id']]==r for r in cut['observations'])
    assert all(r['reason']=='region_boundary_touched' for r in oresult['blocked']) and not oresult['lots']
    cd=shape(close['domain']);od=shape(cut['domain']);assert cd.covers(od) and od.area<cd.area
    rc=lambda s:[shape(r['geometry']) for r in s['pavements'] if r['stratum']=='ground']
    g=cd.difference(sh.union_all(rc(close)))
    anchor=cplan['nominalCenterMetres'];f=[p for p in sh.get_parts(g) if p.covers(Point(*anchor))]
    assert len(f)==1 and not f[0].intersects(cd.boundary)
    n=od.difference(sh.union_all(rc(cut)))
    q=[p for p in sh.get_parts(n) if p.covers(Point(*anchor))]
    assert len(q)==1 and q[0].intersects(od.boundary)
    accepted={r['observationId'] for r in cresult['lots']}
    opened={r['id'] for r in oresult['blocked']}
    assert len(accepted&opened)==5
    print(json.dumps(dict(closed=cverify,openCut=overify,sharedUnchangedRoadPolygons=len(cut['pavements']),closedCenterComponentAreaM2=f[0].area,croppedOpenCenterComponentAreaM2=q[0].area,sameObservationsAcceptedClosedButHeldWithMissingNorthEdge=sorted(accepted&opened),registryFixtureByteSha256={k:records[k][3]['fixtureFileSha256'] for k in GROUPS}),sort_keys=True))


if __name__=='__main__':main()
