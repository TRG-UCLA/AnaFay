"""Combine OpenQuake part runs into the module's data files.
usage: python combine.py STEP OUT_DIR GRID_CSV calc_a.hdf5 calc_b.hdf5 ..."""
import h5py,numpy as np,sys,json,csv,os,datetime
step=float(sys.argv[1]);out,gridcsv,*calcs=sys.argv[2:]
P=[0,.1,.2,.3,.5,1,2,3];mx=[3,5,5,5,4,3,2,1]
key=lambda a,b:(round(float(a),2),round(float(b),2))   # lon, lat
grid={key(r['lon'],r['lat']) for r in csv.DictReader(open(gridcsv))}
H={}
for c in calcs:
    with h5py.File(c) as f:
        h=f['hcurves-stats'][:,0]; assert h.shape[1:]==(8,25),h.shape
        assert np.isfinite(h).all() and (np.diff(h,axis=2)<=1e-6).all(),c
        for lo,la,x in zip(f['sitecol/lon'][:],f['sitecol/lat'][:],h): H[key(lo,la)]=x
miss=grid-set(H); print('sites',len(H),'grid',len(grid),'missing',len(miss)); assert not miss
K=sorted(H,key=lambda k:(k not in grid,k[1],k[0]))
L=[np.geomspace(.0005,m,25) for m in mx]
poe=np.array([H[k] for k in K],float); rate=-np.log1p(-np.clip(poe,0,1-1e-7))
names=['PGA']+['SA(%s)'%p for p in ('0.1','0.2','0.3','0.5','1.0','2.0','3.0')]
np.savez_compressed(out+'/curves_full.npz',lon=[k[0] for k in K],lat=[k[1] for k in K],on_grid=[k in grid for k in K],imt=names,levels_g=np.array(L),poe_1yr_mean=poe.astype('f4'))
q=np.round(np.log10(np.maximum(rate,1e-7))*100).astype(int)
here=os.path.dirname(os.path.abspath(__file__))
rec=[dict(T=P,L=[[float('%.4g'%v) for v in l] for l in L],step=step,outline=json.load(open(here+'/turkiye.json')),method=json.load(open(here+'/method.json')))]
for i,k in enumerate(K): rec.append([k[0],k[1],q[i].tolist()]+([] if k in grid else [1]))
open(out+'/hazard.json','w').write('[\n'+',\n'.join(json.dumps(x,separators=(',',':'),ensure_ascii=False) for x in rec)+'\n]')
def gm(r,l,T):
    t=1/T
    if r[0]<t or r[-1]>t: return None
    i=int(np.argmax(r<=t))
    if i==0: return float(l[0])
    a,b=np.log(r[i-1]),np.log(max(r[i],1e-12)); w=0 if a==b else (a-np.log(t))/(a-b)
    return float(l[i-1]*(l[i]/l[i-1])**w)
lons=sorted({k[0] for k in grid});lats=sorted({k[1] for k in grid});lo0,la0=lons[0],lats[0]
nlon=round((lons[-1]-lo0)/step)+1;nlat=round((lats[-1]-la0)/step)+1
sr=['PGA','SA0P1','SA0P2','SA0P3','SA0P5','SA1P0','SA2P0','SA3P0'];lev=[]
for T in (43,72,475,975,2475):
    m={n:[-1]*(nlat*nlon) for n in sr}
    for i,k in enumerate(K):
        if k not in grid: continue
        a=round((k[1]-la0)/step)*nlon+round((k[0]-lo0)/step)
        for j,n in enumerate(sr):
            v=gm(rate[i,j],L[j],T); m[n][a]=-1 if v is None else round(v/1e-4)
    lev.append(dict(id=f'rp{T}',label=f'{T:,}-year return period',measures=m))
i='anafay-tr-eshm20-'+str(step).replace('.','p')
json.dump({'format':'shakeready-hazard-grid/1','id':i,'title':'Türkiye, ESHM20 mean hazard recomputed on a %g degree grid (preliminary)'%step,'kind':'probabilistic','site_condition':'Vs30 = 800 m/s','units':'g','scale':1e-4,'nodata':-1,'grid':dict(lat_min=la0,lon_min=lo0,dlat=step,dlon=step,nlat=nlat,nlon=nlon),'levels':lev,
 'source':dict(title='2020 European Seismic Hazard Model (ESHM20) main region inputs, mean hazard recomputed with OpenQuake 3.25.1 for AnaFay',publisher='AnaFay, from EFEHR ESHM20 input files (CC BY 4.0)',url='https://gitlab.seismo.ethz.ch/efehr/eshm20',doi='10.12686/ESHM20-OQ-INPUT',version='v12e, preliminary',retrieved_utc=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'))},open(out+f'/{i}.json','w'),separators=(',',':'),ensure_ascii=False)
