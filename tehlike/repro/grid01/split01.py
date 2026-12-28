import csv,json,numpy as np
D='/tmp/work/eshm20/repo/oq_computational/oq_configuration_eshm20_v12e_region_main/'
k=lambda a,b:(round(float(a),2),round(float(b),2))
z=np.load('/home/user/anafay/v02/curves_full.npz');H={k(a,b) for a,b in zip(z['lon'],z['lat'])}
R=[r for r in csv.DictReader(open(D+'sm_grid1.csv')) if k(r['lon'],r['lat']) not in H]
def cut(rows,n):
    if n==1: return [rows]
    w=(max(float(r['lon']) for r in rows)-min(float(r['lon']) for r in rows))*.78;h=max(float(r['lat']) for r in rows)-min(float(r['lat']) for r in rows)
    a='lon' if w>h else 'lat';rows=sorted(rows,key=lambda r:(float(r[a]),float(r['lon']),float(r['lat'])));m=n//2;i=len(rows)*m//n
    return cut(rows[:i],m)+cut(rows[i:],n-m)
P=cut(R,24);ini=open(D+'job_grid2.ini').read()
for i,p in enumerate(P):
    # overlap check: add 3 already-computed nodes to every part
    g=[r for r in csv.DictReader(open(D+'sm_grid2.csv'))];c=np.mean([[float(r['lon']),float(r['lat'])] for r in p],0)
    g.sort(key=lambda r:(float(r['lon'])-c[0])**2+(float(r['lat'])-c[1])**2)
    q=p+g[:3]
    with open(D+f'sm_g{i:02d}.csv','w') as f: w=csv.DictWriter(f,list(q[0]),lineterminator='\n');w.writeheader();w.writerows(q)
    open(D+f'job_g{i:02d}.ini','w').write(ini.replace('sm_grid2.csv',f'sm_g{i:02d}.csv').replace('/tmp/work/run/out','/tmp/work/run/out'))
print([len(p) for p in P],sum(map(len,P)),[tuple(np.round(np.mean([[float(r['lon']),float(r['lat'])] for r in p],0),1)) for p in P])
