import numpy as np
from collections import defaultdict
v=[];uv=[];fs=defaultdict(list)
for s in open('sample-base.obj'):
 if s.startswith('v '): v.append(list(map(float,s.split()[1:])))
 if s.startswith('vt '):uv.append(list(map(float,s.split()[1:3])))
 if s.startswith('g '): g=s.split()[1]
 if s.startswith('f '):fs[g].append([[int(a)-1 for a in b.split('/')[:2]] for b in s.split()[1:]])
v=np.array(v);uv=np.array(uv)
def target(n):
 a=v.copy()
 for s in open(n+'.target'):
  if s[0].isdigit():
   i,*d=s.split();a[int(i)]+=np.array(d,float)
 return a
def joint(a,n):
 return a[list(set(p[0] for face in fs['joint-'+n] for p in face))].mean(axis=0)
