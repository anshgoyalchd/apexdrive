"""Cross-station RootSIFT matching. Never treat cube faces as independent cameras."""
from cubes import *
import itertools, time
output=root/'matches'
output.mkdir(exist_ok=True)
def features(i):
    target=output/f'{i}.npz'
    if not target.exists():
        sift=cv.SIFT_create(nfeatures=1400, contrastThreshold=.024)
        points=[]; desc=[]; dirs=[]
        for face in 'frbldu':
            im=cv.imread(str(shot(i,face)),0)
            p,d=sift.detectAndCompute(im,None)
            if d is None:continue
            uv=np.float32([kp.pt for kp in p])
            idx=faces.index(face)
            vec=rays(idx,uv,len(im))
            desc.append(np.sqrt(d/(d.sum(axis=1,keepdims=True)+1e-8)))
            points.append(np.c_[np.full(len(uv),idx),uv])
            dirs.append(vec)
        np.savez(target,desc=np.vstack(desc),rays=np.vstack(dirs),pixels=np.vstack(points))
    return dict(np.load(target))
def batch():
    ids=listids()
    start=time.monotonic()
    data={i:features(i) for i in ids}
    print('Extracted',sum(len(d['rays']) for d in data.values()),'keypoints from',len(ids),'panoramas in',round(time.monotonic()-start,2),'s')
    counts=[]
    for j in ids:
        db=data[j]['desc']
        if len(db)<16:continue
        idx=cv.flann_Index(db,dict(algorithm=1,trees=4))
        for i in ids:
            if j<=i:continue
            pair=output/f'{i}-{j}.npz'
            if not pair.exists():
                # Higher accuracy search for putative matches and reciprocal check.
                ids2,d=idx.knnSearch(data[i]['desc'],2,params=dict(checks=32))
                src=np.flatnonzero(d[:,0]<.83**2*d[:,1])
                dst=ids2[src,0]
                if len(dst):
                    check=cv.BFMatcher().knnMatch(db[dst],data[i]['desc'],k=2)
                    ok=[p.trainIdx==src[k] and p.distance<.86*q.distance for k,(p,q) in enumerate(check)]
                    src,dst=src[ok],dst[ok]
                np.savez(pair,src=src,dst=dst)
            with np.load(pair) as ar: counts.append((len(ar['src']),i,j))
    print('Mutual matches:',sorted(counts,reverse=True)[:22],int(time.monotonic()-start),'s')
if __name__=='__main__': batch()
