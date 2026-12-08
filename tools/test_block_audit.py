from pathlib import Path
import json
import unittest

from shapely.geometry import Point, box
from audit_blocks import Features, ROOT, crossing_kind, key, sha

def road(w, start, end, pts, layer=0):
    return dict(osmId=w, startNode=start, endNode=end, pts=pts, layer=layer, bridge=layer>0)

class GeometryTests(unittest.TestCase):
    def test_interior_bridge_cross_is_not_a_junction(self):
        a=road('w1',1,2,[[-10,0],[10,0]])
        b=road('w2',3,4,[[0,-10],[0,10]],layer=1)
        self.assertEqual(crossing_kind(a,b,Point(0,0)),'separated')

    def test_source_id_required_for_same_coordinate(self):
        a=road('w1',1,2,[[0,0],[10,0]])
        b=road('w2',3,4,[[0,0],[0,10]])
        self.assertEqual(crossing_kind(a,b,Point(0,0)),'unjoinedSameGrade')
        b['startNode']=1
        b['layer']=1
        self.assertIsNone(crossing_kind(a,b,Point(0,0)))

    def test_tile_counts_by_overlap_without_touch_only_polygons(self):
        buildings=Features([dict(id='a',pts=[[255,100],[300,100],[300,110],[255,110]]),
                            dict(id='b',pts=[[256,100],[260,100],[260,110],[256,110]])],True)
        self.assertEqual([r['id'] for r,_ in buildings.overlap(box(0,0,256,256))],['a'])
        self.assertEqual({r['id'] for r,_ in buildings.overlap(box(256,0,512,256))},{'a','b'})
        self.assertEqual(key((-1.0,256.0)),(-1,1))

    def test_checked_snapshot_digest_and_coverage(self):
        site=ROOT/'site/data'
        d=json.loads((site/'block-audit.json').read_text())
        self.assertEqual(d['worldSha256'],sha(site/'world.json'))
        self.assertEqual(d['regionalSourceSha256'],sha(ROOT/'data/uttara-source.osm.pbf'))
        self.assertEqual(len(d['tiles']),1008)
        self.assertEqual(d['summary']['validatedSegments'],7866)
        self.assertEqual(d['summary']['verifiedBuildingHeightStatuses'],67067)
        world=json.loads((site/'world.json').read_text())
        expected={b['osmId'] for b in world['buildings'] if 'heightReview' in b}
        self.assertEqual(expected,{'w350986462','w444145118','w499025854'})
        self.assertEqual(d['summary']['conflictingBuildingHeightTags'],len(expected))
        self.assertGreaterEqual(sum(t['conflictingBuildingHeightTags'] for t in d['tiles']),len(expected))
        self.assertTrue(all(t['buildingHeightStatus']['height']==0
                            for t in d['tiles'] if 'buildingHeightsAllEstimatedInCell' in t['flags']))
        self.assertEqual([p['number'] for p in d['sectorAndLandmarkProbes'] if p['number']],list(range(1,19)))
        self.assertEqual(len(d['separatedCrossingEvidence']),d['summary']['separatedCrossingPairs'])
        self.assertGreater(d['summary']['separatedCrossingPairs'],0)
        self.assertEqual(len(d['unresolvedInteriorEndpoints']),d['summary'].get('unresolvedInteriorEndpoints',0))

if __name__=='__main__':
    unittest.main()
