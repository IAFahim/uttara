import json
import unittest

from extract_street_evidence import Buildings, COUNTRY, ROOT, Window, classify_shop, shop_record, street_spans, topology_records

class SourceEvidenceTests(unittest.TestCase):
    def test_overlapping_footprints_not_marketed_as_frontage(self):
        rows=[{'id':'w10','osmId':'w10','pts':[[0,0],[6,0],[6,6],[0,6]]},
              {'id':'w20','osmId':'w20','pts':[[4,0],[8,0],[8,6],[4,6]]}]
        b=Buildings(rows)
        self.assertEqual(b.attachment([2,2]),('w10','unique-cover'))
        self.assertEqual(b.attachment([5,2]),(None,'ambiguous-cover'))
        self.assertEqual(b.attachment([5,2],'w20'),('w20','same-source-footprint'))
        self.assertEqual(b.attachment([20,20]),(None,'no-cover'))
        self.assertEqual(shop_record({'level':'1'},'n1','cafe',[2,2],b)['buildingId'],None)
        self.assertNotIn('name',shop_record({},'n1','cafe',[2,2],b))
        self.assertEqual(classify_shop({'shop':'supermarket'}),'supermarket')
        self.assertEqual(classify_shop({'shop':'vacant'}),None)
        self.assertEqual(classify_shop({'amenity':'fast_food'}),'fast_food')

    def test_no_spans_without_two_same_way_refs(self):
        w=Window({'origin':{'lat':23,'lon':90},'metersPerDegree':{'lat':110000,'lon':100000},
                  'metadata':{'bboxWgs84':[90,23,90.01,23.01]}})
        chain=[(1,(90,23)),(2,(90.00005,23)),(3,(90.0001,23))]
        poles={1:{'pt':[0,0]},3:{'pt':[10,0]}}
        out=street_spans('w2',chain,poles,{1,2,3},w)
        self.assertEqual(out[0]['nodes'],[1,2,3])
        self.assertEqual(out[0]['pts'],[[0,0],[5,0],[10,0]])
        self.assertEqual(street_spans('w2',chain,{1:poles[1]},{1,2,3},w),[])
        self.assertEqual(street_spans('w2',chain,poles,{1,3},w),[])
        self.assertEqual(topology_records('w2',{'junction':'roundabout'},chain,w)[0]['nodes'],[1,2,3])

    def test_snapshot_links_only_known_bound_features(self):
        site=ROOT/'site/data'
        world=json.loads((site/'world.json').read_text(encoding='utf-8'))
        sidecar=json.loads((site/'street-evidence.json').read_text(encoding='utf-8'))
        self.assertEqual(sidecar['schema'],'uttara-street-evidence-v1')
        self.assertEqual(sidecar['regionalInputSha256'],world['metadata']['regionalInputSha256'])
        self.assertEqual(sidecar['metadata']['sourceFileSha256'],COUNTRY)
        known={r['id'] for r in world['buildings']}|{None}
        poles={int(r['id'][1:]):r['pt'] for r in sidecar['poles']}
        dims=world['bounds']
        for row in sidecar['shops']:
            self.assertIn(row['buildingId'],known)
            self.assertEqual(row['buildingId'] is not None,row['attachment'] in ('unique-cover','same-source-footprint'))
        for row in sidecar['lines']:
            self.assertEqual(poles[row['nodes'][0]],row['pts'][0])
            self.assertEqual(poles[row['nodes'][-1]],row['pts'][-1])
        counts=sidecar['metadata']['counts']
        self.assertGreater(counts['shops'],0)
        for k in ('shops','poles','lines','junctions'):
            self.assertEqual(counts[k],len(sidecar[k]))
            for r in sidecar[k]:
                for x,z in r.get('pts',[r.get('point',r.get('pt',r.get('center')))]):
                    self.assertTrue(dims[0]-.11<=x<=dims[2]+.11 and dims[1]-.11<=z<=dims[3]+.11)

if __name__=='__main__':
    unittest.main()
