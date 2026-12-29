"""Choose 0.05 degree nodes where 475-year PGA changes by about 20% or more between 0.1 degree neighbours (the major fault
zones), plus everything within about 0.2 degrees of 15 big cities. Site parameters come from the nearest ESHM20 node."""
import csv,sys,numpy as np
from shapely.geometry import Polygon,MultiPolygon,Point
from shapely import prepare
import json
D='/tmp/work/eshm20/repo/oq_computational/oq_configuration_eshm20_v12e_region_main/'
z=np.load('/home/user/anafay/v01/curves_full.npz');L=np.geomspace(.0005,3,25);h=z['poe_1yr_mean'][:,0]
v=np.array([np.exp(np.interp(-np.log(1/475),-np.log(np.maximum(-np.log1p(-x),1e-12)),np.log(L))) for x in h])
R=list(csv.DictReader(open(D+'sm_grid1.csv')));lo0=min(float(r['lon']) for r in R);la0=min(float(r['lat']) for r in R)
ix=lambda a,b:(round((float(a)-lo0)*20),round((float(b)-la0)*20))
K={ix(a,b):i for i,(a,b) in enumerate(zip(z['lon'],z['lat']))};S0={ix(r['lon'],r['lat']):r for r in R}
assert all(k[0]%2==0 and k[1]%2==0 for k in S0)
S=set()
for k,i in K.items():
    for d,e in((2,0),(0,2)):
        j=K.get((k[0]+d,k[1]+e))
        if j is not None and abs(np.log(v[i]/v[j]))>.2: S|={(k[0]+a+x,k[1]+b+y) for a,b in((0,0),(d,e)) for x in(-1,0,1) for y in(-1,0,1)}
big='Istanbul Ankara Izmir Bursa Antalya Adana Konya Gaziantep Sanliurfa Kocaeli Mersin Diyarbakir Hatay Manisa Kayseri'.split()
for x in open('/home/user/anafay/pub_sites.txt').read().strip().split(';'):
    c,a,b=x.split()
    if c in big: p=ix(b,a);S|={(p[0]+x,p[1]+y) for x in range(-4,5) for y in range(-4,5)}
# close narrow gaps (up to two 0.1 degree cells) so a fault crest between two steep flanks is not left out
S|={(x+a,y+b) for x,y in list(S) for d,e in((1,0),(0,1)) for n in(2,3,4) if (x+n*d,y+n*e) in S for a,b in((i*d,i*e) for i in range(1,n))}
P=MultiPolygon([Polygon(q) for q in json.load(open('/home/user/anafay/turkiye.json'))]).buffer(0).buffer(.05);prepare(P)
new=[s for s in S if s not in K and P.contains(Point(lo0+s[0]/20,la0+s[1]/20))]
rows=[]
for s in sorted(new):
    c=[S0[q] for q in sorted(((s[0]+x,s[1]+y) for x in(-2,-1,0,1,2) for y in(-2,-1,0,1,2)),key=lambda q:((q[0]-s[0])**2*.6+(q[1]-s[1])**2,q)) if q in S0]
    if not c: continue
    r=dict(c[0]);r['lon']='%.5f'%(lo0+s[0]/20);r['lat']='%.5f'%(la0+s[1]/20);rows.append(r)
def cut(rows,n):
    if n==1: return [rows]
    A=np.array([[float(r['lon']),float(r['lat'])] for r in rows]);w=np.ptp(A,0);a='lon' if w[0]*.78>w[1] else 'lat'
    rows=sorted(rows,key=lambda r:(float(r[a]),float(r['lon']),float(r['lat'])));m=n//2;i=len(rows)*m//n
    return cut(rows[:i],m)+cut(rows[i:],n-m)
n=round(len(rows)/272);T=cut(rows,n);ini=open(D+'job_grid2.ini').read()
for i,p in enumerate(T):
    c=np.mean([[float(r['lon']),float(r['lat'])] for r in p],0);g=sorted(R,key=lambda r:(float(r['lon'])-c[0])**2+(float(r['lat'])-c[1])**2)[:3]
    with open(D+f'sm_h{i:02d}.csv','w') as f: w=csv.DictWriter(f,list(R[0]),lineterminator='\n');w.writeheader();w.writerows(p+g)
    open(D+f'job_h{i:02d}.ini','w').write(ini.replace('sm_grid2.csv',f'sm_h{i:02d}.csv'))
print('new',len(rows),'parts',n,'of candidates',len(new))
