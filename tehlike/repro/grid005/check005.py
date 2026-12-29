"""Compare the 0.05 degree points with the 0.1 degree nodes. usage: python check005.py curves_full.npz [OUT.csv]"""
import numpy as np,sys,csv
from scipy.spatial import cKDTree
z=np.load(sys.argv[1]);k=z['kind'];P=z['poe_1yr_mean'].astype(float);L=np.log(np.broadcast_to(z['levels_g'],(8,25)));xy=np.c_[z['lon']*np.cos(np.radians(39)),z['lat']]*111.2
g=k==0;f=k==2;print('grid',g.sum(),'extra',(k==1).sum(),'fine',f.sum(),'measures',[str(x) for x in z['imt']])
def im(p,j):  # ground motion at annual probability p
    o=np.empty(len(P))
    for i in range(len(P)):
        y=-np.log(np.maximum(P[i,j],1e-12));o[i]=np.interp(-np.log(p),y,L[j])
    return np.exp(o)
tg=cKDTree(xy[g]);R=[]
for j,name in enumerate(z['imt']):
  for rp in (475,2475):
    v=im(1/rp,j);d,n=tg.query(xy[f],4);nb=v[g][n];r=v[f]/nb[:,0]
    dist4=d[:,3]<16;lo,hi=nb.min(1),nb.max(1)
    out=(v[f]<lo*.9)|(v[f]>hi*1.1)
    print(f'{str(name):8} {rp:5} ratio to nearest: median {np.median(r):.3f} 1/99% {np.percentile(r,1):.2f} {np.percentile(r,99):.2f}  >10%: {np.mean(abs(r-1)>.1):.0%}  >25%: {np.mean(abs(r-1)>.25):.0%}  >10% beyond the 4 neighbours: {out[dist4].sum()} of {dist4.sum()}')
    if j==0 and rp==475:
        lon,lat=z['lon'][f],z['lat'][f];s=np.where(dist4,np.maximum(v[f]/hi,lo/v[f]),0);o=np.argsort(-s)[:8]
        print('largest beyond neighbours:',[(round(float(lon[i]),2),round(float(lat[i]),2),round(float(v[f][i]),3),nb[i].round(3).tolist()) for i in o])
        tf=cKDTree(xy[f]);dd,nn=tf.query(xy[f],2);rr=abs(np.log(v[f]/v[f][nn[:,1]]));m=dd[:,1]<7
        dd,nn=tg.query(xy[g],2);r2=abs(np.log(v[g]/v[g][nn[:,1]]));print('step between neighbours, 95%%: fine %.3f coarse %.3f (log ratio)'%(np.percentile(rr[m],95),np.percentile(r2,95)))
