from collections import defaultdict
import argparse
import json
from pathlib import Path
from PIL import Image, ImageChops

ap=argparse.ArgumentParser()
ap.add_argument('before',type=Path)
ap.add_argument('after',type=Path)
a=ap.parse_args()

def cases(path):
    out=defaultdict(dict)
    for f in json.loads((path/'frames.json').read_text())['frames']:
        out[f['scene']][f['mode']]=f
    return out

def pixels(path,x,y):
    p=Image.open(path/x['file']).convert('RGB')
    q=Image.open(path/y['file']).convert('RGB')
    delta=ImageChops.difference(p,q)
    if hasattr(delta,'get_flattened_data'):
        colors=delta.get_flattened_data()
    else:
        colors=delta.getdata()
    return sum(max(c)>8 for c in colors),p.tobytes()==q.tobytes()

def by_host(v):
    result=defaultdict(dict)
    for identifier,anchor in v['partAnchors'].items():
        edge=identifier.split(' / ',1)[0]
        host, sep, ix=edge.rpartition('-')
        if not sep or not ix.isdigit():host=edge
        result[host][identifier]=anchor
    return result

def changed_hosts(x,y):
    a,b=by_host(x),by_host(y)
    return sorted(k for k in a.keys()&b.keys() if a[k]!=b[k]),len(a.keys()&b.keys())

old,new=cases(a.before),cases(a.after)
assert old.keys()==new.keys()
out=[]
for name,pre in old.items():
    post=new[name]
    for sets,path in [(pre,a.before),(post,a.after)]:
        for p,q in [('before','repeat-before'),('cross-cell-pan','repeat-cross-cell'),('before','return-before'),('before','wide-return')]:
            assert sets[p]['pose']==sets[q]['pose']
            assert pixels(path,sets[p],sets[q])[1],(name,p,q)
            assert sets[p]['detailSha256']==sets[q]['detailSha256'],(name,p,q)
    for mode in pre:
        assert pre[mode]['pose']==post[mode]['pose']
    def transition(x,y):
        m=changed_hosts(post[x],post[y])
        assert not m[0],(name,x,y,m)
        return m[1]
    overlapping=[transition('before','wide-pan-a'),transition('wide-pan-a','wide-pan-b'),transition('wide-pan-b','wide-return')]
    assert not post['cross-cell-pan']['rebuild']
    assert post['cross-cell-pan']['detailSha256']==post['same-cell-pan']['detailSha256']
    o=pre['same-cell-pan'];p=pre['cross-cell-pan']
    replaced,shared=changed_hosts(o,p)
    out.append({'case':name,'six_mm_boundary_pan_before':{'partCount':[o['parts'],p['parts']],'movedSurvivingSources':replaced,'sharedSources':shared,'edgeIdsRemoved':sorted(set(o['facades'])-set(p['facades'])),'edgeIdsAdded':sorted(set(p['facades'])-set(o['facades'])),'pixelsChanged':pixels(a.before,o,p)[0]},'six_mm_boundary_pan_after':{'meshRebuilt':post['cross-cell-pan']['rebuild'],'partCount':[post['same-cell-pan']['parts'],post['cross-cell-pan']['parts']],'pixelsChanged':pixels(a.after,post['same-cell-pan'],post['cross-cell-pan'])[0]},'wideTransitionsSharedStableSources':overlapping})
assert any(row['six_mm_boundary_pan_before']['edgeIdsAdded'] or row['six_mm_boundary_pan_before']['edgeIdsRemoved'] for row in out)
print(json.dumps({'fixed_and_return_pairs_bit_identical_per_version':4*len(out),'cases':out},indent=2))
