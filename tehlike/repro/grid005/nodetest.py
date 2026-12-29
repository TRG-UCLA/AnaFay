"""At cities whose nearest point changed, which point fits the published PGA curve best? 
Tests whether the published curves belong to the 0.1 degree nodes."""
import csv,numpy as np
z=np.load('v005/curves_full.npz');L=np.log(np.geomspace(.0005,3,25));lo,la,k=z['lon'],z['lat'],z['kind'];P=z['poe_1yr_mean'][:,0]
b={r['city']:r for r in csv.DictReader(open('v005/validation_nearest_point.csv'))};Q=[.02,.0021,.0004]
at=lambda i:np.array([np.exp(np.interp(-np.log(q),-np.log(np.maximum(P[i],1e-12)),L)) for q in Q])
n=dict(coarse=0,fine=0);E={'coarse':[],'fine':[]}
for c,r in b.items():
    d=np.hypot((lo-float(r['city_lon']))*111.2*np.cos(np.radians(float(r['city_lat']))),(la-float(r['city_lat']))*111.2)
    ic=np.where(k==0,d,9e9).argmin();jf=np.where(k==2,d,9e9).argmin()
    if d[jf]>=d[ic]: continue
    p=np.array([float(r['pub_poe%s'%q]) for q in('0.02','0.0021','0.0004')])
    e=[np.abs(np.log(at(i)/p)).max() for i in(ic,jf)];E['coarse'].append(e[0]);E['fine'].append(e[1]);n['coarse' if e[0]<e[1] else 'fine']+=1
    mark='*' if max(e)>.15 else ''
    print(f"{c:14} coarse {d[ic]:.1f} km err {e[0]:.2f} | fine {d[jf]:.1f} km err {e[1]:.2f} {mark}")
print(n,{a:(round(float(np.median(x)),3),round(float(np.max(x)),3)) for a,x in E.items()})
