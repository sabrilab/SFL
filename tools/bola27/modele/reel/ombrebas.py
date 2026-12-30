import sys, numpy as np
D=sys.argv[1]; d=dict(np.load(f'{D}/maillot.npz')); v=d['v']; t=d['t']; a=d['a'].astype(float).copy(); a0=a.copy()
_,un,inv=np.unique(np.round(v*2e4).astype(int),axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
# l'endroit et l'envers sont deux feuilles : on lisse par arête, sans les mélanger
E=np.unique(np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),axis=1),axis=0); w=1/np.maximum(np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1),3e-3)
r=np.hypot(v[:,0],v[:,2]+.012); dehors=(d['n'][:,0]*v[:,0]+d['n'][:,2]*(v[:,2]+.012))>0
ok=(v[:,1]<.985)&(np.abs(v[:,0])<.23)&dehors; print('ombre au bas, avant', np.percentile(a[ok],[1,10,50,90]).round())
E=E[ok[E[:,0]]&ok[E[:,1]]]; w=w[:len(E)]*0+1/np.maximum(np.linalg.norm(v[E[:,0]]-v[E[:,1]],axis=1),3e-3)
for _ in range(30):
    s=a*w.mean(); c=np.full(len(a),w.mean()); np.add.at(s,E[:,0],a[E[:,1]]*w); np.add.at(s,E[:,1],a[E[:,0]]*w); np.add.at(c,E[:,0],w); np.add.at(c,E[:,1],w); a=np.where(ok,s/c,a0)
k=np.clip((.985-v[:,1])/.02,0,1); a=a0*(1-k)+a*k; a=np.where(ok&(v[:,1]<.955),np.maximum(a,200),a); print('après', np.percentile(a[ok],[1,10,50,90]).round()); d['a']=np.round(a).astype(d['a'].dtype); np.savez(f'{D}/maillot.npz',**d)
