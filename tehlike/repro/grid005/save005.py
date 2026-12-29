import sys,h5py,numpy as np,os
c,n=sys.argv[1:];f=h5py.File(c);h=f['hcurves-stats'][:,0];lo,la=f['sitecol/lon'][:],f['sitecol/lat'][:]
z=np.load('/home/user/anafay/v01/curves_full.npz');K={(round(float(a),2),round(float(b),2)):i for i,(a,b) in enumerate(zip(z['lon'],z['lat']))}
d=[]
for a,b,x in zip(lo,la,h):
    i=K.get((round(float(a),2),round(float(b),2)))
    if i is not None: m=x>4e-4;d.append(np.abs(z['poe_1yr_mean'][i][m]/x[m]-1).max())
assert h.shape[1:]==(8,25) and np.isfinite(h).all();print(n,h.shape,'overlap nodes',len(d),'max diff %.1e'%max(d))
p=f'/data/tehlike-work/g005/{n}.npz';np.savez_compressed('/tmp/work/g005/%s.npz'%n,lon=lo,lat=la,poe=h)
import shutil;shutil.copyfile('/tmp/work/g005/%s.npz'%n,p)
