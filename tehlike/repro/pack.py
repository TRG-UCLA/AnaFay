"""Pack hazard.json into a compact pair for the web page: python pack.py IN.json OUT_DIR
OUT_DIR/hazard-meta.json : first record of hazard.json plus n, scale (100), quantity order
OUT_DIR/hazard.bin.gz    : gzip of  int16 lon*100[n], int16 lat*100[n], uint8 kind[n] (0 grid, 1 extra, 2 fine grid),
                           then per measure, per level: n values (uint8; level 0 = 100 - v, level i = v[i-1]-v[i]),
                           v = 100*log10(annual rate), little endian. Same numbers as hazard.json, nothing lost
                           except coordinates, which are kept to 0.01 degree."""
import json,gzip,sys,numpy as np
src,out=sys.argv[1:];r=json.load(open(src));m,r=r[0],r[1:]
kind=lambda x:x[3] if len(x)>3 else 0
r.sort(key=lambda x:(kind(x),x[1],x[0]))
v=np.array([x[2] for x in r]);d=np.concatenate([100-v[:,:,:1],v[:,:,:-1]-v[:,:,1:]],2)
esc=d>255
assert d.min()>=0
# rare steps above 255 cannot be stored in one byte: fail rather than clip
assert not esc.any(),(int(esc.sum()),int(d.max()))
b=np.round(np.array([x[0] for x in r])*100).astype('<i2').tobytes()+np.round(np.array([x[1] for x in r])*100).astype('<i2').tobytes()+np.array([kind(x) for x in r],'u1').tobytes()+d.astype('u1').transpose(1,2,0).tobytes()
open(out+'/hazard.bin.gz','wb').write(gzip.compress(b,9,mtime=0));m.update(n=len(r),format='anafay-hazard-packed/1');json.dump(m,open(out+'/hazard-meta.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(r),'points',len(b),'bytes raw',len(open(out+'/hazard.bin.gz','rb').read()),'gz')
