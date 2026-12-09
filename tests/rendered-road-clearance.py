import argparse
import hashlib
import json
import math
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

import shapely as s
from shapely.geometry import LineString, Point, Polygon

ROOT = Path(__file__).resolve().parents[1]
REFERENCE='c0b8c1097c548704ac3cfc1333cf5331a578364b'
EPS = 0.0


def fixed(rings):
    p = Polygon(rings[0], rings[1:])
    assert p.is_valid and p.area>0, 'invalid footprint in pinned dataset'
    return p


def projected(points):
    a, b, c = zip(points[::2], points[1::2])
    p = Polygon((a, b, c))
    if p.area:
        return p
    line = s.convex_hull(p)
    return line if line.geom_type == 'LineString' else None


def measure(shape, solid):
    if shape is None or shape.is_empty or not shape.intersects(solid):
        return 0., 0.
    cut = shape.intersection(solid)
    return cut.area, cut.difference(solid.boundary).length if shape.geom_type in ('LineString', 'MultiLineString') else 0.


def cross_sections(pavement, axis, solid):
    a,b=axis
    dx,dn=b[0]-a[0],b[1]-a[1]
    d=math.hypot(dx,dn)
    u,n=dx/d,dn/d
    corners=s.get_coordinates(solid)
    spans=[(x-a[0])*u+(z-a[1])*n for x,z in corners]
    start=max(0,min(spans))
    stop=min(d,max(spans))
    samples=max(1,math.ceil((stop-start)/.25))
    widths=[]
    for i in range(samples+1):
        station=start+(stop-start)*i/samples
        x,z=a[0]+station*u,a[1]+station*n
        cross=LineString([(x-30*n,z+30*u),(x+30*n,z-30*u)])
        slice_=pavement.intersection(cross)
        widths.append((max((c.length for c in s.get_parts(slice_) if c.geom_type=='LineString'),default=0),station))
    w,station=min(widths)
    return dict(sample_stations=len(widths),min_contiguous_width_m=round(w,6),station_m=round(station,6),pavement_to_w904367954_m=round(s.distance(pavement,solid),6) if not pavement.is_empty else None)


def audit(site, capture=False):
    rows = subprocess.Popen(['node', ROOT/'tests/rendered-road-inventory.mjs', site], stdout=subprocess.PIPE, text=True)
    names, footprints, index = [], [], None
    road_ids, triangles, covered, conflicts, area_sum = set(), Counter(), {}, {}, Counter()
    fp_digest=hashlib.sha256()
    wall_pairs, center_pairs, asphalt_pairs, fly_pairs = set(), set(), set(), set()
    road_areas, empty, pairs, source_pairs, effective_pairs = {}, [], [], 0, 0
    details = []
    street_witness=None
    try:
        for line in rows.stdout:
            kind, *args = json.loads(line)
            if kind == 'inventory':
                nr, nb, source_hash, drawn_buildings, building_triangles = args
                assert nb == drawn_buildings == 67067
            elif kind == 'b':
                id_, src, effective = args
                fp_digest.update(line.encode())
                assert index is None
                names.append(id_)
                a, b = fixed(src), fixed(effective)
                assert not a.is_empty and not b.is_empty, id_
                footprints.append((a, b, a.union(b)))
            elif kind == 'r':
                id_, rawline, highway, width, ends, tunnel, fly, raw = args
                if index is None:
                    assert len(names) == len(set(names)) == nb == 67067
                    index = s.STRtree([c for _, _, c in footprints])
                assert id_ not in road_ids
                road_ids.add(id_)
                surfaces, walls, asphalt, walks = [], [], [], []
                for category, *pts in raw:
                    g = projected(pts)
                    triangles[category] += 1
                    if g is None:
                        continue
                    if g.geom_type == 'LineString':
                        walls.append(g)
                    else:
                        surfaces.append(g)
                        if category != 'structure':
                            walks.append(g)
                        if category == 'asphalt':
                            asphalt.append(g)
                if not surfaces:
                    if not tunnel:
                        empty.append(id_)
                    if not walls:
                        if capture:
                            covered[id_] = (s.Polygon(),rawline,highway,width,tunnel,ends)
                        continue
                surface = s.union_all(surfaces)
                carriageway=surface if len(walks)==len(surfaces) else s.union_all(walks)
                if id_=='w441943620:3639344628:4396310084':
                    street_witness=cross_sections(carriageway,rawline,footprints[names.index('w904367954')][2])
                if capture:
                    covered[id_] = (carriageway,rawline,highway,width,tunnel,ends)
                if not surface.is_empty:
                    road_areas[id_] = surface.area
                wall = s.union_all(walls) if walls else None
                line_geom = LineString(rawline)
                asphalt = s.union_all(asphalt) if asphalt else None
                for j in index.query(surface.envelope if wall is None else surface.envelope.union(wall.envelope).envelope):
                    source, effective, bound = footprints[j]
                    pair = (id_, names[j])
                    a = measure(surface, source)[0]
                    b = measure(surface, effective)[0]
                    aw = measure(wall, bound)[1]
                    if aw > 0:
                        wall_pairs.add(pair)
                    if max(a,b) <= EPS:
                        continue
                    source_pairs += a > EPS
                    effective_pairs += b > EPS
                    combined = surface.intersection(bound)
                    conflicts.setdefault(names[j], []).append(combined)
                    if measure(line_geom, bound)[1] > 1e-6:
                        center_pairs.add(pair)
                    if measure(asphalt, bound)[0] > EPS:
                        asphalt_pairs.add(pair)
                    if fly:
                        fly_pairs.add(pair)
                    pairs.append(pair)
                    area_sum['source'] += a
                    area_sum['effective'] += b
                    if names[j] == 'w904367954':
                        details.append([id_, round(a,6), round(b,6), round(aw,6)])
        assert rows.wait() == 0, 'rendered-scene capture failed'
    finally:
        rows.stdout.close()
        if rows.poll() is None:
            rows.terminate()
            rows.wait()
    assert len(road_ids) == nr == 7866
    union = s.union_all([s.union_all(shapes) for shapes in conflicts.values()])
    report = dict(source_sha256=source_hash,effective_sha256=fp_digest.hexdigest(),footprints=len(names),rendered_wall_buildings=drawn_buildings,building_triangles=building_triangles,roads=len(road_ids),roads_with_surface=len(road_areas),missing_non_tunnel_roads=empty,triangles=dict(triangles),road_area_sum_m2=round(sum(road_areas.values()),6),positive_area_pairs=len(pairs),positive_area_roads=len({r for r,b in pairs}),positive_area_buildings=len(conflicts),positive_area_footprint_street_union_m2=round(union.area,6),source_pairs=source_pairs,effective_pairs=effective_pairs,source_pair_sum_m2=round(area_sum['source'],6),effective_pair_sum_m2=round(area_sum['effective'],6),asphalt_pairs=len(asphalt_pairs),flyover_pairs=len(fly_pairs),interior_wall_pairs=len(wall_pairs),centerline_conflict_pairs=len(center_pairs),model_town_w904367954=details,model_town_cross_sections=street_witness)
    return report, covered, footprints


def polygons(g):
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g]
    return [p for c in getattr(g, 'geoms', []) for p in polygons(c)]


def lane_path(surface, axis, width, highway):
    if surface.is_empty:
        return False
    foot=highway in ('footway','steps','path','pedestrian','cycleway','bridleway')
    radius=min(width,.9 if foot else 2.7)/2-.015
    tolerance=width*1.5+radius+.025
    axis=LineString(axis)
    return any(c.buffer(tolerance).covers(axis) for c in polygons(surface.buffer(.003).buffer(-radius)))


def continuity(base, now, obstacles, axis, highway, width=4):
    if base.is_empty:
        return None
    if not now.is_empty and base.equals(now):
        return None
    near = .003
    allowable = base if obstacles.is_empty else base.difference(obstacles.buffer(.025))
    live = now.buffer(near)
    unmet = allowable.difference(live)
    radius = .35 if highway in ('footway','steps','path','pedestrian','cycleway','bridleway') else .75
    clear = [g for g in polygons(allowable.buffer(-radius)) if g.area > .25]
    dead = len(clear) if now.is_empty else 0
    spans = [g for g in polygons(live) if g.area > .25]
    split = []
    if not now.is_empty:
        for component in clear:
            members = [c for c in spans if c.intersects(component) and c.intersection(component).area > .1]
            if not members:
                dead += 1
            if len(members)>1:
                split.append(len(members))
    outside = unmet.area if obstacles.is_empty else unmet.difference(obstacles.buffer(15)).area
    axis = LineString(axis)
    open_axis=axis.intersection(base.buffer(near)).difference(obstacles.buffer(.025))
    lost_open_axis=open_axis.difference(live).length
    before=lane_path(base,axis.coords,width,highway)
    after=lane_path(now,axis.coords,width,highway)
    feasible=lane_path(allowable,axis.coords,width,highway)
    return dict(lost_lane_path=before and not after,recoverable_lane_path=feasible and not after,area_before_m2=round(base.area,5),surface_remaining_m2=round(now.area,5),clear_area_m2=round(allowable.area,5),newly_missing=now.is_empty,missing_viable_regions=dead,split_viable_regions=split,offsite_lost_m2=round(outside,5),source_clear_axis_lost_m=round(lost_open_axis,5))


def socket_links(shapes, region):
    pieces=[(i,p) for i,g in enumerate(shapes) for p in polygons(g.intersection(region))]
    groups=list(range(len(pieces)))
    def root(k):
        while groups[k]!=k:
            k=groups[k]
        return k
    for i,(_,a) in enumerate(pieces):
        for j,(_,b) in enumerate(pieces[:i]):
            if s.dwithin(a,b,.004):
                groups[root(i)]=root(j)
    members=defaultdict(set)
    for j,(owner,p) in enumerate(pieces):
        members[root(j)].add(owner)
    return {(i,j) for owners in members.values() for i in owners for j in owners if i>j}


def node_guard(old,new):
    junctions=defaultdict(list)
    for id_,(surf,axis,h,w,tunnel,ends) in old.items():
        if tunnel:
            continue
        for k,(node,y) in enumerate(ends):
            if node is not None:
                junctions[node,tuple(axis[-1 if k else 0]),round(y,2)].append((id_,w))
    broken={}
    for (node,coords,y),entries in junctions.items():
        if len(entries)<2:
            continue
        ids=list(dict.fromkeys(id_ for id_,w in entries))
        if len(ids)<2:
            continue
        before=[old[id_][0] for id_ in ids]
        after=[new[id_][0] for id_ in ids]
        if all(a.equals(b) for a,b in zip(before,after)):
            continue
        radius=max(8,1.5*max(w for id_,w in entries)+2)
        region=Point(coords).buffer(radius)
        removed=socket_links(before,region)-socket_links(after,region)
        if removed:
            broken[str(node)+'@'+str(y)]=[[ids[j],ids[i]] for i,j in sorted(removed)]
    return broken


def compare(old, new, footprints):
    assert old.keys() == new.keys(), 'source road identity changed'
    index = s.STRtree(footprints)
    counts, cases = Counter(), {}
    for id_, (base, axis, highway, width, tunnel, ends) in old.items():
        cur, axis2, h2, w2, t2, e2 = new[id_]
        assert (axis, highway, width, tunnel, ends) == (axis2, h2, w2, t2, e2), id_
        if base.equals(cur):
            continue
        ids = index.query(base.envelope.buffer(15))
        wall = s.union_all([footprints[j] for j in ids])
        row=continuity(base,cur,wall,axis,highway,width)
        if not row:
            continue
        if row['lost_lane_path']:
            counts['formerly_connected_lane_lost']+=1
        if row['recoverable_lane_path']:
            counts['lane_lost_with_viable_source_corridor']+=1
        if row['newly_missing']:
            counts['formerly_visible_road_erased']+=1
        if row['missing_viable_regions']:
            counts['roads_with_lost_viable_regions']+=1
        if row['split_viable_regions']:
            counts['roads_with_severed_viable_regions']+=1
        if row['offsite_lost_m2'] > .05:
            counts['roads_losing_surface_over_15m_from_buildings']+=1
        if row['source_clear_axis_lost_m'] > .05:
            counts['roads_losing_source_clear_centerline']+=1
        if row['lost_lane_path'] or row['newly_missing'] or row['missing_viable_regions'] or row['split_viable_regions'] or row['offsite_lost_m2']>.05 or row['source_clear_axis_lost_m']>.05:
            cases[id_] = row
    broken=node_guard(old,new)
    counts['disconnected_shared_nodes']=len(broken)
    return dict(counts),cases,broken


def controls():
    box=s.box
    solid=box(0,0,10,10)
    assert measure(box(10,0,12,3),solid)==(0.,0.)
    assert measure(box(1,1,3,3),fixed([solid.exterior.coords,box(.5,.5,4,4).exterior.coords]))==(0.,0.)
    assert measure(box(-2,3,12,4),solid)[0]==10
    junction_cap=projected([9,9,12,9,9,12])
    assert measure(junction_cap,solid)[0] == 1
    assert measure(projected([-1,5,5,5,11,5]),solid)==(0.,10.)
    assert measure(projected([-1,0,5,0,11,0]),solid)==(0.,0.)
    road=box(-20,-2,20,2)
    axis=[[-20,0],[20,0]]
    assert measure(LineString(axis),solid)[1]==0
    assert measure(LineString(axis),box(-5,-1,5,1))[1]==10
    pads=[box(-8,-1,-1,1),box(1,-1,8,1),box(-1,-2,1,2)]
    assert socket_links(pads,Point(0,0).buffer(8))=={(1,0),(2,0),(2,1)}
    assert not socket_links(pads[:2],Point(0,0).buffer(8))
    broken_middle=pads[2].difference(box(-.1,-3,.1,3))
    assert socket_links([*pads[:2],broken_middle],Point(0,0).buffer(8))=={(2,0),(2,1)}
    missing=continuity(road,s.Polygon(),s.Polygon(),axis,'service')
    assert missing['newly_missing'] and missing['offsite_lost_m2'] == 160 and missing['missing_viable_regions']==1
    broken=road.difference(box(-.5,-5,.5,5))
    assert continuity(road,broken,s.Polygon(),axis,'service')['split_viable_regions']==[2]
    assert lane_path(road,axis,4,'service')
    assert not lane_path(broken,axis,4,'service')
    assert not lane_path(box(-20,-.2,20,.2),axis,4,'service')
    assert lane_path(box(-20,1,20,5),axis,4,'service')
    flank=box(-1,.5,1,3)
    assert not continuity(road,road.difference(flank.buffer(.03)),flank,axis,'service')['split_viable_regions']
    all_blocked=continuity(road,s.Polygon(),road.buffer(1),axis,'service')
    assert all_blocked['newly_missing'] and all_blocked['clear_area_m2']==0 and not all_blocked['missing_viable_regions']
    assert measure(box(-1,-1,1,1),solid)[0] == 1
    assert 0 < measure(box(9.999999999,9.999999999,11,11),solid)[0] < 1e-12
    probe=cross_sections(road,axis,box(-1,4,1,6))
    assert probe['min_contiguous_width_m']==4 and probe['pavement_to_w904367954_m']==2


if __name__ == '__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--site',type=Path,default=ROOT/'site')
    p.add_argument('--reference-site',type=Path)
    p.add_argument('--cases',type=Path)
    p.add_argument('--report-only',action='store_true')
    p.add_argument('--self-test',action='store_true')
    args=p.parse_args()
    controls()
    if args.self_test:
        print('PASS: area, line, hole, touch, junction cap, interior centerline, disappearance, split corridor and wholly conflicted fixtures.')
        sys.exit()
    if not args.report_only and args.reference_site is None:
        p.error('use --reference-site <c0b8c109 checkout>/site for acceptance, or --report-only for measurements')
    rs,base,footprints=None,None,None
    if not __debug__:
        p.error('assertions must be enabled for geometry validation')
    if args.reference_site is not None:
        subprocess.run(['git','-C',args.reference_site,'diff','--quiet','--no-ext-diff',REFERENCE,'--','.'],check=True)
        rs,base,footprints=audit(args.reference_site,True)
        assert rs['source_sha256']=='4a8905eb73d510743220a513326040977dbab321e04bd6e67b61910bc7154cdc'
        assert rs['positive_area_pairs']==13054 and rs['roads_with_surface']==7725 and rs['model_town_w904367954'][0][1]==24.750245,'wrong reference render'
    report,current,_=audit(args.site,base is not None)
    if base is not None:
        assert rs['source_sha256']==report['source_sha256'] and rs['effective_sha256']==report['effective_sha256'],'source or effective footprints changed'
        guards,cases,junctions=compare(base,current,[g for a,b,g in footprints])
        report['continuity']=guards
        report['continuity_examples']=list(cases.items())[:3]
        report['disconnected_node_examples']=list(junctions.items())[:3]
        if args.cases:
            args.cases.write_text(json.dumps(dict(roads=cases,nodes=junctions),sort_keys=True,indent=2)+'\n')
    print(json.dumps(report,indent=2))
    w=report['model_town_cross_sections']
    if not args.report_only and (not w or w['min_contiguous_width_m']<2.7-.003 or w['pavement_to_w904367954_m']<1.49 or report['positive_area_pairs'] or report['interior_wall_pairs'] or report['missing_non_tunnel_roads'] or any(report.get('continuity',{}).get(k,0) for k in ('formerly_visible_road_erased','formerly_connected_lane_lost','roads_losing_surface_over_15m_from_buildings','disconnected_shared_nodes'))):
        sys.exit(1)
