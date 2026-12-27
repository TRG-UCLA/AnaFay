# read the solid blue (ESHM20 mean) line from the published 800x800 curve plots
from PIL import Image; import numpy as np, h5py, sys
d='/tmp/work/eshm20/repo/additional_materials/comparison_plots/ESHM20vsESHM13/haz_curves_comparison_plots/haz_curve_TR_%s_eshm13_vs_eshm20.png'
C=['Istanbul','Ankara','Izmir','Hatay','Erzurum','Erzincan','Antalya','Adana','Trabzon','Malatya','Kahramanmaras','Duzce','Van']
def pub(c,rate):
    a=np.asarray(Image.open(d%c).convert('RGB')).astype(int)
    m=(a[...,0]<40)&(a[...,1]<40)&(a[...,2]>220)
    y=720 if 0 else 0
    top,bot,left,right=80,720,80,720   # axes box, 1..1e-4 and 5e-4..5 g
    top,bot,left,right=[v*0.5*1.0 if False else v for v in (top,bot,left,right)]
    row=top+(bot-top)*(-np.log10(rate)/4)
    xs=[np.mean(np.nonzero(m[r,left:right])[0]) for r in (int(row),int(row)+1) if m[r,left:right].any()]
    x=np.mean(xs); return 5e-4*10**(x/(right-left)*4)
f=h5py.File(sys.argv[1]); m=f['hcurves-stats'][:,0,0,:]; P=np.geomspace(.0005,3,25)
for i,c in enumerate(C):
    r=np.maximum(m[i],1e-12); o=[]
    for q in (0.02,0.0021,0.0004):
        mine=np.exp(np.interp(-np.log(q),-np.log(r),np.log(P))); p=pub(c,q); o.append((round(mine,3),round(p,3),round(mine/p,2)))
    print(c,o)
