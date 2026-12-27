import sys,h5py,numpy as np
src=open('/home/user/anafay/digitize.py').read().split("f=h5py.File")[0]; exec(src)
L=np.geomspace(.0005,3,25);R=(.02,.0021,.0004)
f=h5py.File(sys.argv[1]);h=f['hcurves-stats'][:,0,0,:];lo=f['sitecol/lon'][:];la=f['sitecol/lat'][:]
S={x.split()[0]:list(map(float,x.split()[1:])) for x in open('/home/user/anafay/pub_sites.txt').read().strip().split(';')}
at=lambda p:np.array([np.exp(np.interp(-np.log(q),-np.log(np.maximum(p,1e-12)),np.log(L))) for q in R])
for c in 'Izmir Istanbul Diyarbakir Batman Siirt Tarsus Canakkale Corum Tokat Adana Van Mersin'.split():
    a,b=S[c];p=np.array([pub(c,q) for q in R]);w=np.nonzero((abs(lo-b)<.21)&(abs(la-a)<.21))[0]
    r=np.array([at(h[i])/p for i in w]);e=abs(np.log(r)).max(1);o=np.argsort(e)[:3]
    print(c,(a,b),'range475 %.2f-%.2f'%(r[:,1].min(),r[:,1].max()),[(round(float(lo[w[k]]),2),round(float(la[w[k]]),1),r[k].round(2).tolist()) for k in o])
