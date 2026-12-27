import csv
g=list(csv.reader(open('sm_grid2.csv')));h=g[0];g=g[1:]
i,j=[k.lower() for k in h].index('lon'),[k.lower() for k in h].index('lat')
lo=min(float(r[i]) for r in g);la=min(float(r[j]) for r in g)
P=[[],[],[],[]]
for r in g:
    a=round((float(r[i])-lo)/.2)%2;b=round((float(r[j])-la)/.2)%2
    P[{(0,0):0,(1,1):1,(0,1):2,(1,0):3}[a,b]].append(r)
seen={(r[i],r[j]) for r in g}
key=lambda r:(round(float(r[i]),3),round(float(r[j]),3))
seen={key(r) for r in g}
ex=[]
for f in('sm_nb.csv','sm_nodes.csv'):
    q=list(csv.reader(open(f)));assert q[0]==h,(q[0],h)
    ex+=q[1:]
have={key(r) for r in P[0]}
for r in ex:
    if key(r) not in have: P[0].append(r);have.add(key(r))
P[1:]=[[r for r in p if key(r) not in have] for p in P[1:]]
ini=open('job_grid2.ini').read()
for n,p in enumerate(P):
    csv.writer(open(f'sm_p{n}.csv','w'),lineterminator='\n').writerows([h]+p)
    open(f'job_p{n}.ini','w').write(ini.replace('sm_grid2.csv',f'sm_p{n}.csv'));print(n,len(p))
