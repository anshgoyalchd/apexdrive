"""Trace candidate canopies from textured green regions of the aerials.
The map rejects candidates on buildings, paving, pitches and sightlines.
"""
import json
from solve import orientation,rays,faces,size
from reconstruct import cv, np, root, photo

catalog=json.loads((root/'catalog.json').read_text())
cameras={e['id']:np.array(e['pose']) for e in catalog if e['id']<2}
cameras[2]=np.array(json.loads((root.parent/'survey/west.json').read_text())[0]['pose'])
candidates=[]
for n,p in cameras.items():
    for k,face in enumerate(faces):
        if face=='u':continue
        image=photo(str(n)+face)
        h,s,v=cv.split(cv.cvtColor(image,cv.COLOR_BGR2HSV))
        v=v.astype(np.float32)
        # Lawn has much lower fine-scale contrast than leaf clusters.
        local=cv.blur(v*v,(9,9))-cv.blur(v,(9,9))**2
        good=(h>28)&(h<86)&(s>40)&(v<200)&(v>37)&(local>150)
        score=cv.blur(good.astype(np.float32),(15,15))
        yy,xx=np.where((score>.48)&(score>=cv.dilate(score,np.ones((11,11),np.uint8))))
        if len(yy)==0:continue
        directions=rays(k,np.column_stack([xx,yy]),size(n))@orientation(p).T
        for pixel,d in zip(zip(yy,xx),directions):
            if d[1]>-.24:continue
            x,_,z=p[:3]+d*((5-p[1])/d[1])
            if x>670 or z< -330:continue
            candidates.append((round(float(score[pixel]),4),round(float(x),1),round(float(z),1),n))
out=[]
for f,x,z,n in sorted(candidates,reverse=True):
    if not any((x-u)**2+(z-v)**2<38 for u,v,_,_ in out):
        out.append([x,z,round(5+4*f,1),n])
print(len(out),'candidate canopy centres')
(root.parent/'campus/planting.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
