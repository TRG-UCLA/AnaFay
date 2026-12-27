"""Compare computed mean PGA curves with the published ESHM20 curves at 72 Turkish cities.
usage: python validate.py CALC.hdf5 OUT.csv"""
import sys,csv,h5py,numpy as np
src=open('/home/user/anafay/digitize.py').read().split("f=h5py.File")[0]; exec(src)
L=np.geomspace(.0005,3,25);R=(.02,.0021,.0004)
f=h5py.File(sys.argv[1]);h=f['hcurves-stats'][:,0,0,:];lo=f['sitecol/lon'][:];la=f['sitecol/lat'][:]
S=[x.split() for x in open('/home/user/anafay/pub_sites.txt').read().strip().split(';')]
at=lambda p:np.array([np.exp(np.interp(-np.log(q),-np.log(np.maximum(p,1e-12)),np.log(L))) for q in R])
O=[]
for c,a,b in S:
    dk=np.hypot((lo-float(b))*111.2*np.cos(np.radians(float(a))),(la-float(a))*111.2);i=int(dk.argmin())
    m=at(h[i]);p=np.array([pub(c,q) for q in R]);O.append([c,float(a),float(b),round(float(lo[i]),3),round(float(la[i]),3),round(float(dk[i]),1)]+[round(float(v),4) for v in m]+[round(float(v),4) for v in p]+[round(float(v),3) for v in m/p])
with open(sys.argv[2],'w') as g:
    w=csv.writer(g,lineterminator='\n');w.writerow('city,city_lat,city_lon,node_lon,node_lat,km,ours_poe0.02,ours_poe0.0021,ours_poe0.0004,pub_poe0.02,pub_poe0.0021,pub_poe0.0004,ratio_poe0.02,ratio_poe0.0021,ratio_poe0.0004'.split(','));w.writerows(O)
r=np.array([o[-3:] for o in O]);print('median',np.median(r,0),'within 5%',(abs(r-1)<=.05).sum(0),'10%',(abs(r-1)<=.1).sum(0),'of',len(O))
for o in sorted(O,key=lambda o:o[-2]):
    if max(abs(np.array(o[-3:])-1))>.08: print(o)
