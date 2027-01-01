"""Refine hand-placed viewpoints against the new game geometry.
Landmarks are [local horizontal, depth, height, column, row] measured on
334 px front-face previews. Dimensions are approximate. Never feed the
results back into the independent photogrammetry solution.
"""
import math
import numpy as np
from scipy.optimize import least_squares


def fit(station, origin, initial, landmarks, y=1.7):
    cx,cz,angle=origin
    c,s=math.cos(angle),math.sin(angle)
    u,v,h,col,row=np.array(landmarks).T
    x,z=cx+c*u+s*v,cz-s*u+c*v
    def residual(camera):
        a,b,yaw,pitch=camera
        theta=math.radians(yaw)
        depth=(x-a)*math.sin(theta)-(z-b)*math.cos(theta)
        offset=(x-a)*math.cos(theta)+(z-b)*math.sin(theta)
        p=math.radians(-pitch)
        norm=np.maximum(.1,depth*math.cos(p)+(h-y)*math.sin(p))
        dx=167+167*offset/norm-col
        dy=167-167*((h-y)*math.cos(p)-depth*math.sin(p))/norm-row
        return np.r_[dx,dy,(camera-initial)/[1.85,1.85,8,.33]]
    out=least_squares(residual,initial,loss='soft_l1',f_scale=5)
    a,b,yaw,pitch=out.x
    print(station,[round(float(k),2) for k in [a,y,b,yaw,pitch,0]],'median px',round(np.median(abs(out.fun[:-4])),1))

if __name__ == '__main__':
    fit(23,(-191,-368,.962),[-205,-311,15,0],[
        [-35,.54,0,-9,173],[-32.4,.55,3,24,142],[-22.8,.55,3,115,149],
        [-22.8,.55,19.9,115,57],[-18.4,.6,6.94,142,138],
        [1,.6,6.94,188,147],[1.5,1,20.71,191,99],[35,.6,0,225,168],[35,.6,22,225,122]])
    fit(2,(-191,-368,.962),[-97.3,-287.2,-51.94,0],[
        [-35,.54,0,99,241],[-35,.54,22,99,203],[-22.8,.55,3,124,235],
        [-18.4,.6,6.94,137,228],[1,.6,6.94,173,228],[1.5,1,20.71,173,202],
        [35,.6,0,236,240],[35,.6,22,236,201]],53.6)
    fit(16,(235.83,40.32,-.0706),[233,52.8,18.84,0],[
        [-4.46,3.45,6.95,82,83],[4.46,3.45,6.95,230,89],
        [-4.46,3.45,6,82,103],[4.46,3.45,6,229,105],
        [0,7.04,0,171,211],[0,2.936,2.42,155,146],[0,.5,4.6,152,125]],1.65)
    fit(17,(160.8,30.83,-.06),[142,50,49,0],[
        [-13.75,1.6,0,115,183],[-13.75,8.35,0,172,198],[-8,9.72,0,212,191],
        [-8,9.72,4.36,212,128],[-2.6,9.72,4.36,244,138],[8,9.72,4.36,276,146],
        [8,9.72,0,276,180],[11.9,10.6,14.8,294,77],[0,1.6,5.8,185,138]])
    fit(18,(-53.95,-97.8,-.615),[-61,-78,18,0],[
        [-8.1,5.3,0,105,182],[-8.1,5.3,8,105,115],[8.1,5.3,8,215,136],
        [8.1,5.3,23.5,215,19],[8.1,5.3,0,215,168],
        [-12.2,.7,6.7,58,107],[-12.2,.7,20.5,58,40]])
    fit(19,(-316.55,-272.4,.982),[-302,-262,-29,0],[
        [-4.4,7.55,0,89,178],[-4.4,7.55,8.44,89,89],[0,7.55,0,127,178],
        [0,7.55,8.44,127,80],[4.4,7.55,0,167,179],[4.4,7.55,8.44,167,74],
        [8.3,8.93,8.75,214,60]])
