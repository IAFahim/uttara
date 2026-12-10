from pathlib import Path
import json,hashlib,sys
from pnglite import decode,polygon_points

roots=[Path(p) for p in sys.argv[1:]]
assert len(roots)==2
read=lambda p:json.loads(p.read_text())
meta=[read(p/'chrome-preview.json') for p in roots]
frames=[read(p/'frames.json') for p in roots]
pin=read(Path(__file__).with_name('pin.json'))
wasm=sorted(n for n,_,_ in pin['runtime'] if n.endswith('.wasm'))
assert all(m['sourceTree']==pin['site'] and m['wasm']==wasm and m['confirmedSHA']=='34132fb9ba3d8dbfd657f948dc455fc761496cdd476dc56d634911687ab71503' for m in meta)
assert [m['kit'] for m in meta]==['off','on']
assert all(m['preview'] and m['writes']==[] and m['view']=='street' and m['browserVersion']=='158.0.8127.88' for m in meta)
view=frames[0]['views']['street']
assert view==frames[1]['views']['street'], 'camera or projected anchor mismatch'
clip=view['clip']
w,h=clip['width'],clip['height']
shop=polygon_points([(p['x']-clip['x'],p['y']-clip['y']) for p in view['fronts']['shop']],w,h)
out={}
moments={}
def change(a,b):
    return sum(max(abs(a[y][3*x+i]-b[y][3*x+i]) for i in range(3))>6 for x,y in shop)
def require_visible(a,b,light):
    n=change(a,b)
    assert len(shop)>100 and n>max(16,len(shop)*.02), ('no visible difference on projected storefront',light,len(shop),n)
    return n
for light in ('day','night'):
    imgs=[]
    for m,f,p in zip(meta,frames,roots):
        key=m['kit']+'-repaired-shop-street-'+light
        raw=(p/(key+'.png')).read_bytes()
        sha=hashlib.sha256(raw).hexdigest()
        assert f['frames'][key]=={'sha256':sha,'preset':light.title(),'uiExcluded':True}
        size,img=decode(raw)
        assert size==(w,h)
        imgs.append(img)
    moments[light]=imgs
    changed=require_visible(*imgs,light)
    try: require_visible(imgs[0],imgs[0],light)
    except AssertionError: pass
    else: raise AssertionError('identical-image plant slipped through')
    out[light]={'shopPixels':len(shop),'pixelsChangedByMoreThan6':changed,'crop':clip,'identicalPlant':'rejected'}
for day,night in zip(moments['day'],moments['night']):
    assert sum(map(sum,day)) > sum(map(sum,night)) + w*h*15, 'Night was not recognizably darker than Day'
print(json.dumps(out,indent=2))
