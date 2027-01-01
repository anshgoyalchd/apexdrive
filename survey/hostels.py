"""Fit the top edges of NC hostel roofs in the up face of station 52.
An upward cube face gives the horizontal roof displacement in units of
roof height above the lens. Also penalize any building over visible sky.
"""
import json, math
import numpy as np
import cv2 as cv
from scipy.optimize import least_squares
from pathlib import Path
root=Path(__file__).parent.parent
maps=json.loads((root/'campus/campus.geojson').read_text(encoding='utf8'))
houses=[]
for f in maps['features']:
    if 1216997335<=int(f['id'].split('/')[1])<=1216997340:
        ring=np.array(f['geometry']['coordinates'][0])
        houses.append((ring-[76.573,30.769])*[111320*math.cos(math.radians(30.769)),-111320])
edge=np.array([[251,41],[331,42],[410,44],[500,45],[507,305],[568,269],[565,411],[534,353],[589,451],[631,528],[42,406],[95,436],[149,463],[181,502],[271,550],[310,577],[371,610],[0,90],[40,165]])
sky=np.array([[x,y] for x in range(0,641,40) for y in range(0,641,40) if math.hypot(x-320,y-320)<217 or (x>417 and y<256 and y>=70) or (x<147 and 189<y<380) or (x>420 and x<530 and 390<y<640)])
uv=(np.vstack([edge,sky])-[320,320])*[1/320,-1/320]
scale=6
mask=np.zeros((200*scale,300*scale),np.uint8)
for path in houses:cv.fillPoly(mask,[np.round((path-[0,420])*scale).astype(np.int32)],1)
dist=(cv.distanceTransform(1-mask,cv.DIST_L2,5)-cv.distanceTransform(mask,cv.DIST_L2,5))/scale
def project(x,z,yaw,h):
    c,s=math.cos(yaw),math.sin(yaw)
    return uv@np.array([[c,s],[-s,c]])*h+[x,z]
def residual(p):
    pts=project(*p)
    a=cv.remap(dist,np.float32((pts-[0,420])*scale).reshape(1,-1,2),None,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE).ravel()
    a[len(edge):]=np.minimum(a[len(edge):]-.4,0)
    return np.r_[a,(p[3]-29)*.25]
if __name__=='__main__':
    fits=[]
    x,z=np.meshgrid(np.arange(50,240,2),np.arange(490,568,2))
    for yaw in np.deg2rad(np.arange(0,360,4)):
        for h in [22,26,30,34]:
            pts=project(0,0,yaw,h)[:len(edge)]
            xy=np.stack([x.ravel(),z.ravel()-420],axis=1)
            a=cv.remap(dist,np.float32((xy[:,None,:]+pts)*scale),None,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
            score=np.mean(abs(a),axis=1)
            for i in np.argsort(score)[:2]:
                start=[x.ravel()[i],z.ravel()[i],yaw,h]
                fits.append((np.linalg.norm(residual(start)),start))
    out=[]
    for _,p in sorted(fits)[:50]:
        opt=least_squares(residual,p,diff_step=[.001,.0002,.004,.01],max_nfev=60,loss='soft_l1')
        a,b,y,h=opt.x
        if any(abs(a-i[1])+abs(b-i[2])<4 for i in out):continue
        out.append((np.median(abs(opt.fun[:len(edge)])),a,b,math.degrees(y),h))
    for o in sorted(out)[:5]:print(np.round(o,2))
