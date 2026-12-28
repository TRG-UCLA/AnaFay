"""Join the 0.2 degree results with the 24 new parts; same outputs as combine.py. usage: python final01.py OUT_DIR"""
import numpy as np,h5py,csv,glob,sys,os,subprocess
out=sys.argv[1];D='/tmp/work/eshm20/repo/oq_computational/oq_configuration_eshm20_v12e_region_main/'
z=np.load('/home/user/anafay/v02/curves_full.npz');F=[(z['lon'],z['lat'],z['poe_1yr_mean'])]
P=sorted(glob.glob('/tmp/work/g01/g*.npz'));assert len(P)==24,len(P)
for p in P: q=np.load(p);F.append((q['lon'],q['lat'],q['poe']))
# old values win at shared nodes, so put them last
F=F[1:]+F[:1];lo,la,h=[np.concatenate([f[i] for f in F]) for i in range(3)]
t='/tmp/work/g01/joined.hdf5'
with h5py.File(t,'w') as f: f['hcurves-stats']=h[:,None];f['sitecol/lon']=lo;f['sitecol/lat']=la
subprocess.check_call([sys.executable,'/home/user/anafay/combine.py','0.1',out,D+'sm_grid1.csv',t])
z=np.load(out+'/curves_full.npz');print(z['poe_1yr_mean'].shape,int(z['on_grid'].sum()))
