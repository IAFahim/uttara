import copy
import itertools
import json
import math
from pathlib import Path
import random
import unittest
import shapely as s
from shapely.geometry import Point, box, mapping, shape
from lot_compiler import compile_lots, AREAS, SETBACK, unions

D=Path(__file__).resolve().parent


def road(id_,surface,a,b,kind='ground'):
    return dict(id=id_,stratum=kind,geometry=mapping(surface),axis=[a,b],endpointIds=[id_+'-A',id_+'-B'])


def observation(id_,p,k=3):return dict(id=id_,point=p,katha=k)


def reservation(id_,kind,g,blocks=None):
    x=dict(id=id_,kind=kind,geometry=mapping(g))
    if blocks is not None:x['blocksGround']=blocks
    return x


def retained(id_,kind,g,replaces=None):
    x=dict(id=id_,kind=kind,geometry=mapping(g))
    if replaces is not None:x['replacedByObservationId']=replaces
    return x


def unrelated():
    d=box(0,0,160,110); edges=[road('south',box(0,23,160,27),(0,25),(160,25)),road('north',box(0,88,160,92),(0,90),(160,90)),road('west',box(18,0,22,110),(20,0),(20,110)),road('east',box(138,0,142,110),(140,0),(140,110))];
    return dict(schemaVersion=1,frameId='unrelated-synthetic-block-metric',units='local-metres',domain=mapping(d),pavements=edges,reservations=[],observations=[observation('three',(42,36)),observation('five',(61,43),5),observation('seven-half',(87,46),7.5)])


def outcome(result,id_):return next(x for x in result['blocked'] if x['id']==id_)


def substantial(result):return [b for b in result['blocks'] if b['status']=='observed-road-bounded' and b['areaM2']>=AREAS[3]]


class Proof(unittest.TestCase):
    def assert_clear(self,data,result):
        lot=[shape(q['geometry']) for q in result['lots']];shell=[shape(q['shellGeometry']) for q in result['lots']];
        hard=unions([shape(r['geometry'])for r in data['pavements']+data['reservations']]);built={x['observationId'] for x in result['lots']}
        real=[shape(q['geometry']) for q in data.get('retainedStructures',[]) if q.get('replacedByObservationId') not in built]
        for a,b in itertools.combinations(lot,2):self.assertEqual(a.intersection(b).area,0)
        for a,b in zip(lot,shell):
            self.assertTrue(a.is_valid and b.is_valid and a.covers(b))
            self.assertGreaterEqual(a.boundary.distance(b),SETBACK-1e-9)
            self.assertEqual(a.intersection(hard).area,0)
            self.assertEqual(b.intersection(hard).area,0)
            for keep in real:self.assertEqual(a.intersection(keep).area,0)

    def test_presets_no_footprint_sizing_and_untouched_empty_interior(self):
        x=unrelated();r=compile_lots(x);self.assertEqual(len(substantial(r)),1);self.assertEqual(len(r['lots']),3);self.assertEqual(r['blocked'],[])
        self.assertEqual({v['preset']:v['estimatedAreaM2'] for v in r['lots']},AREAS)
        self.assertEqual({v['roadId'] for v in r['lots']},{'south'});self.assert_clear(x,r)
        x['observations']=[];r0=compile_lots(x);self.assertEqual(r0['lots'],[]);self.assertEqual(r['blocks'],r0['blocks'])

    def test_real_material_gap_not_axis_closure(self):
        x=unrelated();r0=compile_lots(x);self.assertEqual(len(substantial(r0)),1)
        east=next(r for r in x['pavements'] if r['id']=='east');east['geometry']=mapping(box(138,0,142,84));
        r=compile_lots(x);self.assertEqual(len(substantial(r)),0);self.assertEqual(r['lots'],[])
        self.assertTrue(all(v['reason']=='region_boundary_touched' for v in r['blocked']));self.assertTrue(all('explicit_hold' in v['disposition'] for v in r['blocked']))

    def test_culdesac_cap_does_not_cut_ground_block_until_pavement_actually_connects(self):
        x=unrelated();p=unions([box(109,20,113,56),Point(111,57).buffer(5)])
        x['pavements'].append(road('dead-end',p,(111,25),(111,57)))
        r=compile_lots(x);self.assertEqual(len(substantial(r)),1);self.assertEqual(len(r['lots']),3)
        x['pavements'][-1]['geometry']=mapping(unions([p,box(109,56,113,92)]));r2=compile_lots(x);self.assertEqual(len(substantial(r2)),2)

    def test_elevated_crossing_masks_shell_but_does_not_split_ground(self):
        x=unrelated();a=compile_lots(x);x['pavements'].append(road('elevated-deck',box(35,37,49,39),(35,38),(49,38),'elevated'))
        b=compile_lots(x);self.assertEqual(a['blocks'],b['blocks']);self.assertGreater(b['protection']['allProtectedProjectionM2'],b['protection']['groundSeparatorM2'])
        self.assertEqual(outcome(b,'three')['reason'],'split_lot_unproven_no_component_invented');self.assert_clear(x,b)

    def test_explicit_parking_only_and_typed_reservations(self):
        x=unrelated();x['reservations']=[reservation('mapped-parking','parking',box(103,61,114,70)),reservation('active-airport','airport',box(117,58,137,80)),reservation('rail-protected','rail',box(97,54,100,75))];
        x['observations'] += [observation('parking-point',(107,65)),observation('airport-point',(127,63)),observation('rail-point',(98,65))]
        r=compile_lots(x);self.assertEqual(outcome(r,'parking-point')['status'],'reserved-parking');self.assertEqual(outcome(r,'airport-point')['protectedKinds'],['airport']);self.assertEqual(outcome(r,'rail-point')['protectedKinds'],['rail']);self.assert_clear(x,r)

    def test_water_hole_is_dry_but_is_not_proven_frontage(self):
        x=unrelated();lake=box(96,47,126,84).difference(box(100,52,121,76));x['reservations'].append(reservation('lake','water',lake))
        x['observations'] += [observation('dry-island',(108,65)),observation('underwater',(97,65))];r=compile_lots(x)
        self.assertEqual(outcome(r,'dry-island')['reason'],'unproven-no-ground-frontage');self.assertEqual(outcome(r,'underwater')['protectedKinds'],['water']);self.assert_clear(x,r)

    def test_tangent_and_minute_positive_projection_are_not_equivalent(self):
        x=unrelated();source=compile_lots(x);a=shape(next(q['geometry'] for q in source['lots'] if q['observationId']=='three'));edge=a.bounds[0]
        x['pavements'].append(road('deck-tangent',box(edge-1,33,edge,36),(edge-1,34),(edge,34),'elevated'))
        clear=compile_lots(x);self.assertIn('three',{q['observationId'] for q in clear['lots']})
        x['pavements'][-1]['geometry']=mapping(box(edge-1,33,edge+1e-9,36));red=compile_lots(x)
        self.assertEqual(outcome(red,'three')['reason'],'preset_does_not_fit_measured_block_or_reservation')
        self.assertEqual(compile_lots(x)['blocks'],source['blocks'])

    def test_corner_duplicate_and_mutually_overlapping_lots(self):
        x=unrelated();x['observations'] += [observation('corner',(25,30)),observation('same-anchor',(42,37)),observation('close-lot',(64,41),5)];r=compile_lots(x)
        self.assertEqual(outcome(r,'corner')['reason'],'competing_corner_frontage_without_evidence');self.assertEqual(outcome(r,'same-anchor')['reason'],'duplicate_stable_frontage_anchor');self.assertEqual(outcome(r,'three')['reason'],'duplicate_stable_frontage_anchor')
        self.assertEqual(sum(x['reason']=='conflicting_estimated_parcel_nonoverlap_required' for x in r['blocked']),1);self.assert_clear(x,r)

    def test_retained_visible_and_landmark_obstacles_cascade(self):
        x=unrelated();x['observations'].append(observation('held-source',(55,35)));x['reservations']=[reservation('kept-parking','parking',box(53,32,56,36))];
        x['retainedStructures']=[retained('visible-neighbor','retained-source',box(46.5,36,56,40),'held-source'),retained('verified-landmark','verified-landmark',box(84,50,95,55))];r=compile_lots(x)
        self.assertEqual(outcome(r,'held-source')['status'],'reserved-parking');self.assertEqual(outcome(r,'three')['reason'],'retained_visible_source_overlap');self.assertEqual(outcome(r,'seven-half')['reason'],'verified_landmark_overlap');self.assertEqual(r['protection']['retainedStructureCount'],2);self.assert_clear(x,r)

    def test_stable_under_pavement_and_observation_order_axis_direction_and_winding(self):
        x=unrelated();x['reservations']=[reservation('park','park',box(105,45,110,50)),reservation('lake','water',box(118,56,128,62))];baseline=compile_lots(x);x['expectedInputRegistrySha256']=baseline['inputRegistrySha256']
        for seed in range(24):
            y=copy.deepcopy(x);rnd=random.Random(seed)
            for k in ('pavements','observations','reservations'):rnd.shuffle(y[k]);
            for p in y['pavements']:
                p['axis'].reverse();p['endpointIds'].reverse()
                p['geometry']['coordinates']=tuple(tuple(reversed(r)) for r in p['geometry']['coordinates'])
            self.assertEqual(compile_lots(y),baseline)
        x['observations'][0]['point']=(42.001,36)
        with self.assertRaisesRegex(ValueError,'pinned input registry'):compile_lots(x)

    def test_actual_road10_available_pavement_and_retained_neighbors(self):
        x=json.loads((D/'road10.fixture.json').read_text());r=compile_lots(x);self.assertEqual(r['inputRegistrySha256'],x['expectedInputRegistrySha256'])
        self.assertEqual(x['renderedReferenceCommit'],'c0b8c1097c548704ac3cfc1333cf5331a578364b');self.assertGreaterEqual(len(substantial(r)),2)
        seen={q['observationId']:q for q in r['lots']}; a=seen['w904367954'];self.assertEqual(a['roadId'],'w441943620:3639344628:4396310084');self.assertEqual(a['estimatedAreaM2'],201.0);self.assertAlmostEqual(a['estimatedShellAreaM2'],121.071429,5)
        paved=unions([shape(q['geometry']) for q in x['pavements']]);self.assertGreater(shape(a['shellGeometry']).distance(paved),1.5);self.assert_clear(x,r)
        y=copy.deepcopy(x);y['pavements'].reverse();y['observations'].reverse();y['retainedStructures'].reverse();self.assertEqual(compile_lots(y),r)


if __name__=='__main__':unittest.main(verbosity=2)
