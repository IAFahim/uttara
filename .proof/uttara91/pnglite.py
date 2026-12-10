import struct
import zlib

def decode(data):
    assert data[:8] == b'\x89PNG\r\n\x1a\n', 'not PNG'
    offset = 8
    parts = []
    size = None
    end = False
    while offset + 12 <= len(data):
        n, tag = struct.unpack_from('>I4s', data, offset)
        assert offset + n + 12 <= len(data), 'truncated PNG chunk'
        body = data[offset+8:offset+8+n]
        crc = struct.unpack_from('>I', data, offset+8+n)[0]
        assert zlib.crc32(tag + body) == crc, ('invalid PNG checksum', tag)
        offset += n + 12
        if tag == b'IHDR':
            assert size is None and offset == 33
            w,h,bits,kind,comp,fil,inter = struct.unpack('>IIBBBBB', body)
            assert 0 < w <= 2300 and 0 < h <= 1600 and bits == 8 and kind in (2,6) and (comp,fil,inter) == (0,0,0)
            nc = 3 if kind == 2 else 4
            size = w,h
        elif tag == b'IDAT':
            assert size
            parts.append(body)
        elif tag == b'IEND':
            assert not n and offset == len(data)
            end = True
            break
    assert end and parts
    stride = w*nc
    raw = zlib.decompress(b''.join(parts))
    assert len(raw) == (stride+1)*h
    rows = []
    prev = bytearray(stride)
    for i in range(0,len(raw),stride+1):
        f=raw[i]
        assert f <= 4
        row=bytearray(raw[i+1:i+1+stride])
        if f:
            for j,k in enumerate(row):
                a=row[j-nc] if j>=nc else 0
                b=prev[j]
                c=prev[j-nc] if j>=nc else 0
                if f==1: m=a
                elif f==2: m=b
                elif f==3: m=(a+b)//2
                else:
                    q=a+b-c
                    da,db,dc=abs(q-a),abs(q-b),abs(q-c)
                    m=a if da<=db and da<=dc else b if db<=dc else c
                row[j]=(k+m)&255
        if nc==3: rows.append(bytes(row))
        else:
            assert min(row[3::4])==255, 'Composited screenshot not opaque'
            rgb=bytearray(w*3); rgb[0::3]=row[0::4];rgb[1::3]=row[1::4];rgb[2::3]=row[2::4]
            rows.append(bytes(rgb))
        prev=row
    return size,rows

def polygon_points(points,w,h):
    selected=[]
    for y in range(max(0,int(min(b for _,b in points))),min(h,int(max(b for _,b in points))+1)):
        for x in range(max(0,int(min(a for a,_ in points))),min(w,int(max(a for a,_ in points))+1)):
            inside=False
            for (a,b),(c,d) in zip(points,points[1:]+points[:1]):
                if (b>y+.5)!=(d>y+.5) and x+.5 < a+(c-a)*(y+.5-b)/(d-b):
                    inside=not inside
            if inside:selected.append((x,y))
    return selected
