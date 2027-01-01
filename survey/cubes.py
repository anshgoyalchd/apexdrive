"""Recover calibrated 90 degree cube faces from local panorama tile exports.
Run from the project root. This script only reads already captured assets.
"""
import json, re, sys, shutil
from pathlib import Path
root=Path(__file__).resolve().parent.parent/'.survey'
sys.path.insert(0,str(root/'lib'))
import cv2 as cv
import numpy as np
cv.setNumThreads(3)
faces='frblud'
# In the local panorama frame y is down, z is forward. Each matrix maps
# face camera (pixel right, pixel down, forward) into panorama coordinates.
axes=np.array([
    [[1,0,0],[0,1,0],[0,0,1]],
    [[0,0,1],[0,1,0],[-1,0,0]],
    [[-1,0,0],[0,1,0],[0,0,-1]],
    [[0,0,-1],[0,1,0],[1,0,0]],
    [[1,0,0],[0,0,-1],[0,1,0]],
    [[1,0,0],[0,0,1],[0,-1,0]]
],float)

def rays(i,uv,size):
    v=np.c_[(np.array(uv)+.5)*2/size-1,np.ones(len(uv))] @ axes[i].T
    return v/np.linalg.norm(v,axis=1,keepdims=True)

def shot(n,face):
    return root/'cube'/f'{n:02d}'/(face+'.jpg')

def read(n,face):
    return cv.imread(str(shot(n,face)))

def listids():
    return sorted(int(d.name) for d in (root/'cube').iterdir() if (d/'meta.json').exists())

def ingest(n,manifest,level=1):
    tiles={}
    title=None
    for a in json.loads(manifest.read_text())['assets']:
        m=re.fullmatch(r'l(\d+)_([fbrlud])_(\d+)_(\d+)\.jpg',a['name'])
        if m is None or int(m[1])!=level:continue
        name=a['url'].split('/')[-5].removesuffix('.tiles')
        if title is None:title=name
        if title!=name:raise ValueError('Mixed stations')
        tiles[(m[2],int(m[3]),int(m[4]))]=Path(a['path'])
    if not tiles:raise ValueError('No source tiles found')
    folder=shot(n,'f').parent
    folder.mkdir(exist_ok=True,parents=True)
    size=0
    for face in faces:
        side=max([r for f,r,c in tiles if f==face]+[0])
        if side<1 or any((face,r,c) not in tiles for r in range(1,side+1) for c in range(1,side+1)):
            raise ValueError(f'{n}: incomplete {face} face')
        im=np.vstack([np.hstack([cv.imread(str(tiles[face,r,c])) for c in range(1,side+1)]) for r in range(1,side+1)])
        if size and im.shape[0]!=size or im.shape[0]!=im.shape[1]:raise ValueError('Invalid face size')
        size=im.shape[0]
        if not cv.imwrite(str(shot(n,face)),im,[cv.IMWRITE_JPEG_QUALITY,97]):raise IOError(folder)
    print(f'{n:02d} {title} {size}px')
    (folder/'meta.json').write_text(json.dumps(dict(title=title,size=size,tiles=len(tiles),level=level,source=f'https://iviewd.com/cu2/?startscene={n}')))

def sheet(ids,width,name):
    rows=[]
    for i in ids:
        ims=[cv.resize(read(i,f),(width,width),interpolation=cv.INTER_AREA) for f in faces]
        for f,im in zip(faces,ims):
            cv.rectangle(im,(0,0),(38,18),(0,0,0),-1)
            cv.putText(im,f'{i}{f}',(3,14),0,.53,(255,255,255),1,cv.LINE_AA)
        rows.append(np.hstack(ims))
    cv.imwrite(str(root/(name+'.jpg')),np.vstack(rows))
if __name__=='__main__':
    inputs=json.loads((root/'input.json').read_text(encoding='utf-8-sig'))
    for key,path in inputs.items():
        n=int(key)
        if not (shot(n,'f').parent/'meta.json').is_file():
            ingest(n,Path(path)/'manifest.json')
    sheet(sorted(map(int,inputs)),140,'survey')
