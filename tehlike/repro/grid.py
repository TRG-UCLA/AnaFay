# select ESHM20 site-model nodes inside Türkiye (Natural Earth 1:10m via world-atlas)
import json,csv,sys
from shapely.geometry import Polygon,MultiPolygon,Point
from shapely import prepare
D,step=sys.argv[1],int(sys.argv[2])
t=json.load(open('/tmp/work/geo/package/countries-10m.json'))
s,o=t['transform']['scale'],t['transform']['translate']
arcs=[]
for a in t['arcs']:
    x=y=0;p=[]
    for dx,dy in a: x+=dx;y+=dy;p.append((x*s[0]+o[0],y*s[1]+o[1]))
    arcs.append(p)
def ring(r):
    out=[]
    for i in r:
        p=arcs[i] if i>=0 else arcs[~i][::-1]; out+=p if not out else p[1:]
    return out
g=[g for g in t['objects']['countries']['geometries'] if g.get('id')=='792'][0]
polys=[g['arcs']] if g['type']=='Polygon' else g['arcs']
P=MultiPolygon([Polygon(ring(p[0])) for p in polys]).buffer(0)
json.dump([[[round(x,3),round(y,3)] for x,y in q.simplify(0.015).exterior.coords] for q in P.geoms if q.area>.004],open('/home/user/anafay/turkiye.json','w'))
B=P.buffer(0.08);prepare(B)
rows=[r for r in csv.DictReader(open(D+'/eshm20_site_model_v06d.csv')) if 25<float(r['lon'])<45.5 and 35<float(r['lat'])<43 and B.contains(Point(float(r['lon']),float(r['lat'])))]
print('all nodes',len(rows)); 
lons=sorted({round(float(r['lon']),2) for r in rows})
sel=[r for r in rows if round(float(r['lat'])*10)%step==0 and round((float(r['lon'])-0.08213)*10)%step==0]
print('selected',len(sel),lons[:4])
w=csv.DictWriter(open(D+'/sm_grid%d.csv'%step,'w',newline=''),list(rows[0]));w.writeheader();w.writerows(sel)
