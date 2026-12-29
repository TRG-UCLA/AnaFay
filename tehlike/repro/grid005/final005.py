"""Add the 0.05 degree parts to the 0.1 degree files. usage: python final005.py OUT_DIR
Fine points get a fourth value of 2 in hazard.json; the first record gains fineStep."""
import numpy as np,json,glob,csv,sys
out=sys.argv[1];D='/tmp/work/eshm20/repo/oq_computational/oq_configuration_eshm20_v12e_region_main/'
k=lambda a,b:(round(float(a),2),round(float(b),2))
z=np.load('/home/user/anafay/v01/curves_full.npz');old={k(a,b) for a,b in zip(z['lon'],z['lat'])}
want={k(r['lon'],r['lat']) for f in glob.glob(D+'sm_h[0-9][0-9].csv') for r in csv.DictReader(open(f))}-old
N={}
for p in sorted(glob.glob('/tmp/work/g005/h*.npz')):
    q=np.load(p)
    for a,b,h in zip(q['lon'],q['lat'],q['poe']):
        if k(a,b) not in old: N[k(a,b)]=h
assert set(N)==want,(len(N),len(want))
K=sorted(N,key=lambda t:(t[1],t[0]));H=np.array([N[t] for t in K]);assert np.isfinite(H).all() and (np.diff(H,axis=2)<=1e-6).all()
rec=json.load(open('/home/user/anafay/v01/hazard.json'));rec[0]['method']=json.load(open('/home/user/anafay/method.json'));rec[0]['fineStep']=.05
q=np.round(np.log10(np.maximum(-np.log1p(-np.clip(H.astype(float),0,1-1e-7)),1e-7))*100).astype(int)
rec+=[[t[0],t[1],x.tolist(),2] for t,x in zip(K,q)]
open(out+'/hazard.json','w').write('[\n'+',\n'.join(json.dumps(x,separators=(',',':'),ensure_ascii=False) for x in rec)+'\n]')
kind=np.concatenate([np.where(z['on_grid'],0,1),np.full(len(K),2)])
np.savez_compressed(out+'/curves_full.npz',lon=np.r_[z['lon'],[t[0] for t in K]],lat=np.r_[z['lat'],[t[1] for t in K]],on_grid=np.r_[z['on_grid'],np.zeros(len(K),bool)],kind=kind,imt=z['imt'],levels_g=z['levels_g'],poe_1yr_mean=np.concatenate([z['poe_1yr_mean'],H.astype('f4')]))
print('fine',len(K),'total',len(rec)-1)
