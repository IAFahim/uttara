import argparse
from collections import Counter, defaultdict
from hashlib import file_digest
import json
import math
from pathlib import Path

import osmium
import shapely as geo
from shapely.geometry import LineString, Point, Polygon, box

from build_world import ROOT, height_facts, point

SIZE = 256
PROBE = 256
HIST = ('height', 'levels-estimate', 'type-estimate')
TOL = 0.15

def sha(path):
    with path.open('rb') as f:
        return file_digest(f, 'sha256').hexdigest()

def need(condition, message):
    if not condition:
        raise ValueError(message)

def key(p):
    return tuple(math.floor(v / SIZE) for v in p)

def xy(p):
    return (round(p.x, 1), round(p.y, 1))

def points(g):
    if g.geom_type == 'Point':
        if not g.is_empty:
            yield g
    elif g.geom_type in ('MultiPoint', 'GeometryCollection'):
        for part in g.geoms:
            yield from points(part)

def crossing_kind(a, b, p):
    if a['osmId'] == b['osmId']:
        return None
    ids = lambda r: {i for i, q in zip((r['startNode'], r['endNode']), (r['pts'][0], r['pts'][-1]))
                     if i is not None and math.dist(q, (p.x, p.y)) < TOL}
    if ids(a) & ids(b):
        return None
    return 'separated' if (a['layer'], a['bridge'], bool(a.get('tunnel'))) != (
        b['layer'], b['bridge'], bool(b.get('tunnel'))) else 'unjoinedSameGrade'

class Features:
    def __init__(self, rows, polygon):
        self.rows = rows
        self.shapes = [Polygon(r['pts'], r.get('holes', [])) if polygon else LineString(r['pts']) for r in rows]
        self.tree = geo.STRtree(self.shapes)
        self.polygon = polygon

    def overlap(self, region):
        hits = [(i, self.shapes[i].intersection(region))
                for i in self.tree.query(region, predicate='intersects')]
        return [(self.rows[i], g) for i, g in hits if (g.area if self.polygon else g.length) > 1e-7]

def source_audit(world, source):
    roads = defaultdict(list)
    for r in world['roads']:
        roads[int(r['osmId'][1:])].append(r)
    building_ids = defaultdict(list)
    for r in world['buildings']:
        oid = r['osmId']
        building_ids[oid].append(r)
    objs = {}
    refs = {}
    node_loc = {}
    place_tags = {}
    for w in osmium.FileProcessor(str(source), osmium.osm.WAY).with_filter(osmium.filter.IdFilter(
            set(roads) | {int(i[1:]) for i in building_ids if i.startswith('w')})):
        tags = dict(w.tags)
        if w.id in roads:
            refs[w.id] = ([n.ref for n in w.nodes], tags)
        if (k := 'w'+str(w.id)) in building_ids:
            objs[k] = tags
    for w in osmium.FileProcessor(str(source), osmium.osm.RELATION).with_filter(osmium.filter.IdFilter(
            {int(i[1:]) for i in building_ids if i.startswith('r')})):
        objs['r'+str(w.id)] = dict(w.tags)
    sector_ids = {int(s['labelOsmId'][1:]): s for s in world['sectors']}
    landmark_ids = {int(i[1:]): m for m in world['landmarks'] for i in m.get('sourceIds', [m['id']])}
    required_nodes = set(sector_ids) | set(landmark_ids) | {n for node_ids, _ in refs.values() for n in node_ids}
    for n in osmium.FileProcessor(str(source), osmium.osm.NODE).with_filter(osmium.filter.IdFilter(required_nodes)):
        node_loc[n.id] = point((n.location.lon, n.location.lat))
        if n.id in sector_ids or n.id in landmark_ids:
            place_tags[n.id] = dict(n.tags)
    need(required_nodes == node_loc.keys(), 'Missing required source nodes')
    need(roads.keys() == refs.keys(), 'Missing mapped source ways')
    need(building_ids.keys() == objs.keys(), 'Missing mapped source buildings')
    topology = defaultdict(list)
    stats = Counter()
    unresolved = []
    for sid, rows in roads.items():
        nodes, t = refs[sid]
        need(len(nodes) > 1, f'w{sid}: missing source geometry')
        original = LineString([node_loc[i] for i in nodes]).buffer(TOL)
        for r in rows:
            need(t.get('highway') == r['highway'], r['id']+': road class differs from source')
            affirmative = lambda k: t.get(k, 'no') not in ('no', 'false', '0')
            need(bool(r['bridge']) == affirmative('bridge') and bool(r.get('tunnel')) == affirmative('tunnel'),
                 r['id']+': grade flag differs from source')
            tagged = t.get('layer', '')
            layer = int(tagged) if tagged.lstrip('+-').isdigit() and len(tagged.lstrip('+-')) <= 2 else (1 if r['bridge'] else -1 if r.get('tunnel') else 0)
            need(r['layer'] == layer,r['id']+': relative layer differs from source')
            need(original.covers(LineString(r['pts'])), r['id']+': geometry not supported by original OSM way')
            stats['validatedSegments'] += 1
            for k, p in zip(('startNode', 'endNode'), (r['pts'][0], r['pts'][-1])):
                node = r[k]
                if node is None:
                    if any(abs(v-q) <= TOL for bound in (world['bounds'][:2],world['bounds'][2:]) for v,q in zip(p,bound)):
                        stats['boundaryCutEndpoints'] += 1
                    else:
                        unresolved.append({'segment':r['id'],'osmId':r['osmId'],'slot':k,'point':p,
                                           'tile':list(key(p)),'coincidentSourceNodes':sorted({n for n in nodes if node_loc[n]==p})})
                        stats['unresolvedInteriorEndpoints'] += 1
                    continue
                need(node in nodes and p == node_loc[node], r['id']+': endpoint differs from source')
                topology[node].append(r)
    for sid, records in building_ids.items():
        for b in records:
            derived = height_facts(objs[sid])
            need(tuple(b[k] for k in ('height', 'levels', 'heightSource')) == derived[:3]
                 and b.get('heightReview') == derived[3], b['id']+': height provenance differs from source')
            stats['verifiedBuildingHeightStatuses'] += 1
            stats['conflictingBuildingHeightTags'] += int(derived[3] is not None)
    for id, s in sector_ids.items():
        need(s['center'] == node_loc[id] and place_tags[id].get('place') in ('quarter', 'neighbourhood', 'suburb', 'locality'),
             s['id']+': source sector place node not verified')
        stats['verifiedSectorLabels'] += 1
    need(len({s['number'] for s in sector_ids.values()}) == 18 and {s['number'] for s in sector_ids.values()} == set(range(1,19)),
         'Not all 18 sector labels are present')
    stats['sourceRoadWays'] = len(refs)
    stats['sourceFootprintFeatures'] = len(building_ids)
    stats['sourceStreetEndpoints'] = len(topology)
    return topology, node_loc, stats, unresolved

def audit(world, source):
    topology, node_loc, stats, unresolved = source_audit(world, source)
    layers = {k: Features(world[k], k in ('buildings', 'water', 'green'))
              for k in ('roads', 'buildings', 'water', 'waterways', 'green')}
    for k, layer in layers.items():
        ids = {r['id'] for r in layer.rows}
        need(len(ids) == len(layer.rows), k+': duplicate record IDs')
        for r, g in zip(layer.rows, layer.shapes):
            need(g.is_valid and (g.area if layer.polygon else g.length) > 0, r['id']+': invalid or empty geometry')
    worldbox = box(*world['bounds'])
    grade = defaultdict(lambda: Counter({'separated':0, 'unjoinedSameGrade':0}))
    witnesses = []
    roads = layers['roads']
    for i, line in enumerate(roads.shapes):
        candidates = roads.tree.query(line, predicate='intersects')
        for j in sorted(int(j) for j in candidates if j > i):
            a, b = roads.rows[i], roads.rows[j]
            for p in points(line.intersection(roads.shapes[j])):
                kind = crossing_kind(a,b,p)
                if kind is None:
                    continue
                grade[key((p.x,p.y))][kind] += 1
                if kind=='separated':
                    witnesses.append({'tile':list(key((p.x,p.y))), 'point':xy(p),
                                      'ways':[a['osmId'],b['osmId']], 'segments':[a['id'],b['id']],
                                      'layers':[a['layer'],b['layer']], 'bridge':[a['bridge'],b['bridge']]})
    street_tile=defaultdict(Counter)
    for node, incident in topology.items():
        t=street_tile[key(node_loc[node])]
        t['sourceStreetNodes']+=1
        if len({r['id'] for r in incident}) >= 3:
            t['junctions']+=1
        if len({(r['layer'],r['bridge'],bool(r.get('tunnel'))) for r in incident})>1:
            t['sharedGradeTransitions']+=1
    def measure(region):
        r = layers['roads'].overlap(region)
        b = layers['buildings'].overlap(region)
        w = layers['water'].overlap(region)
        g = layers['green'].overlap(region)
        waterways = layers['waterways'].overlap(region)
        hh = Counter(x['heightSource'] for x,_ in b)
        need(hh.keys() <= set(HIST), 'Unexpected footprint height provenance')
        length = sum(p.length for _, p in r)
        out = {'roadSegments':len(r),'roadWays':len({x['osmId'] for x,_ in r}),
               'roadLengthM':round(length,2), 'bridges':sum(bool(x['bridge']) for x,_ in r),
               'buildings':len(b),'buildingHeightStatus':{k:hh[k] for k in HIST},
               'conflictingBuildingHeightTags':sum('heightReview' in x for x,_ in b),
               'waterPolygons':len(w),'waterwayLines':len(waterways),'greenPolygons':len(g),
               'waterPercent':round(100 * geo.union_all([p for _,p in w]).area / region.area,2),
               'mappedLandCoverPercent':round(100 * geo.union_all([p for _,p in w+g]).area / region.area,2)}
        return out, r, b
    unresolved_by_tile = Counter(tuple(r["tile"]) for r in unresolved)
    tiles = []
    for x in range(math.floor(world['bounds'][0]/SIZE), math.ceil(world['bounds'][2]/SIZE)):
        for z in range(math.floor(world['bounds'][1]/SIZE), math.ceil(world['bounds'][3]/SIZE)):
            region = worldbox.intersection(box(x*SIZE,z*SIZE,(x+1)*SIZE,(z+1)*SIZE))
            if region.area == 0:
                continue
            measures, _, _ = measure(region)
            tid=(x,z)
            issues=[]
            if not measures['roadSegments']: issues.append('noMappedRoadInCell')
            if measures['roadSegments'] and not measures['buildings']: issues.append('mappedRoadWithoutFootprintsInCell')
            if measures['buildings'] and not measures['buildingHeightStatus']['height']:issues.append('buildingHeightsAllEstimatedInCell')
            if grade[tid]['unjoinedSameGrade']:issues.append('unjoinedSameGradeGeometryReview')
            if unresolved_by_tile[tid]:issues.append('unresolvedInteriorEndpoints')
            tiles.append({'tile':list(tid),'bounds':region.bounds,'clippedAreaM2':round(region.area,1),
                          **measures,'sourceStreetNodes':street_tile[tid]['sourceStreetNodes'],'sourceJunctions':street_tile[tid]['junctions'],
                          'sharedGradeTransitionNodes':street_tile[tid]['sharedGradeTransitions'],
                          'separatedCrossingPairs':grade[tid]['separated'],'unjoinedSameGradeCrossingPairs':grade[tid]['unjoinedSameGrade'],'flags':issues})
    probes=[]
    for r in [*world['sectors'],*world['landmarks']]:
        orig=Point(r['center'])
        circle=worldbox.intersection(orig.buffer(PROBE,quad_segs=64))
        measures, _, _ = measure(circle)
        center_tile=key(r['center'])
        near_road=min(((orig.distance(layers['roads'].shapes[i]),layers['roads'].rows[i]) for i in
                       layers['roads'].tree.query(circle,predicate='intersects')), key=lambda x:(x[0],x[1]['id']),default=None)
        near_building=min(((orig.distance(layers['buildings'].shapes[i]),layers['buildings'].rows[i]) for i in
                           layers['buildings'].tree.query(circle,predicate='intersects')),key=lambda x:(x[0],x[1]['id']),default=None)
        rs={'id':r['id'],'name':r['name'],'number':r.get('number'),'center':r['center'],'tile':list(center_tile),
            'centerOsmId':r.get('labelOsmId',r['id']),'mappedAreaOsmIds':[p['osmId'] for p in r.get('polygons',[])],
            'geography':'probe, not sector/landmark boundary','radiusM':PROBE,**measures}
        if near_road:
            rs['nearestRoad']={'distanceM':round(near_road[0],2), 'osmId':near_road[1]['osmId'], 'name':near_road[1]['name']}
        if near_building:
            rs['nearestMappedFootprint']={'distanceM':round(near_building[0],2),'osmId':near_building[1]['osmId'],
                                         'heightSource':near_building[1]['heightSource'],'isLandmarkFootprintVerified':False}
        probes.append(rs)
    stats.update({'tiles':len(tiles),'tilesWithRoads':sum(t['roadSegments']>0 for t in tiles),
                  'tilesWithFootprints':sum(t['buildings']>0 for t in tiles),
                  'trueSourceJunctions':sum(t['sourceJunctions'] for t in tiles),
                  'separatedCrossingPairs':sum(t['separatedCrossingPairs'] for t in tiles),
                  'unjoinedSameGradeCrossingPairs':sum(t['unjoinedSameGradeCrossingPairs'] for t in tiles),
                  'sharedGradeTransitionNodes':sum(t['sharedGradeTransitionNodes'] for t in tiles)})
    stats['coverageFlags']=dict(sorted(Counter(f for t in tiles for f in t['flags']).items()))
    return {'schema':'uttara-block-audit-v1','cellSizeM':SIZE,'origin':world['origin'],'bounds':world['bounds'],
            'axes':'local metres: x east, z north','source':'OpenStreetMap contributors via the Geofabrik Bangladesh extract',
            'license':'ODbL 1.0','licenseURL':world['metadata']['licenseUrl'],'snapshot':world['metadata']['sourceTimestamp'],
            'scope':'256 m fixed audit grid including all 18 OSM sector labels and neighboring areas. Not a parcel survey or official sector perimeter.',
            'countSemantics':'Records count in every tile or probe with strictly positive intersection length (line) or area (polygon). A record can count in several cells.',
            'junctionSemantics':'Only equal original OSM endpoint IDs connect segments. Cross-layer endpoints sharing an OSM node are retained as mapped transitions; crossings with no shared endpoint do not connect.',
            'summary':dict(stats),'tiles':tiles,'sectorAndLandmarkProbes':probes,'unresolvedInteriorEndpoints':unresolved,
            'separatedCrossingEvidence':sorted(witnesses,key=lambda v:(v['tile'],v['segments'],v['point']))}

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--world',type=Path,default=ROOT/'site/data/world.json')
    p.add_argument('--source',type=Path,default=ROOT/'data/uttara-source.osm.pbf')
    p.add_argument('--out',type=Path,default=ROOT/'site/data/block-audit.json')
    a=p.parse_args()
    report=audit(json.loads(a.world.read_text(encoding='utf-8')),a.source)
    report['worldSha256']=sha(a.world)
    report['regionalSourceSha256']=sha(a.source)
    a.out.write_text(json.dumps(report,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(json.dumps(report['summary'],sort_keys=True))

if __name__=='__main__':
    main()
