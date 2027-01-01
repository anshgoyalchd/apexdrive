"""Map-assisted multi-view reconstruction in game metres, +Y up, -Z north.

Coordinates are pixel centres on *whole* cube faces. A panorama is one
optical centre even when two faces see the same feature. Control points
use the supplied footprint coordinates. Heights have loose prior ranges.
"""
from cubes import *
from scipy.optimize import least_squares
from math import radians, sin, cos
from functools import lru_cache
import itertools

# Camera seeds are approximate, not coordinates from the tour provider.
# Pose parameters: x, height, z, heading, downward pitch, roll (degrees).
poses={
    0:[657,54,-363,232,0,0], 3:[655,1.8,-350,194,0,0], 4:[630,1.8,-251,274,0,0],
    9:[510,1.7,-268,12,0,0], 26:[440,1.7,-54,-94,0,0],
    1:[378,32,-63,-83,0,0], 15:[308,1.8,-56,-65,0,0],
    41:[469,1.8,3,161,0,0],10:[568,1.8,-89,78,0,0],
    21:[303,1.8,151,-35,0,0],69:[264,1.8,174,174,0,0],
    73:[-426,1.7,20,-87,0,0],
}
heightSeeds={'A1':30,'Gate':17,'Pier':11,'Admin':24,'B1':23,'B2':23,'A3':24,'A2':24,'shops':4.3,'B3':23}
heightSeeds.update(C1=27,C3=26,Tower=30,Rim=24,Pavilion=10)
def gate(c,v):
    a=radians(193.32)
    return (644+c*cos(a)+v*sin(a),-308+c*sin(a)-v*cos(a))
# (name, XZ, Y or shared roof, pixel uncertainty in a 1024px image,
# observations keyed by station and cube face). Approximate outline
# corners are weighted less than direct tie points.
controls=[
 ('tower top',gate(0,0),'Gate',6,{'0f':[70,540],'3f':[505,322],'4r':[600,350]}),
 ('west pier',gate(11.45,0),'Pier',7,{'0f':[143,542],'3f':[628,394],'4r':[479,412]}),
 ('east pier',gate(-11.45,0),'Pier',7,{'3f':[372,388],'4r':[723,414]}),
 ('tower base',gate(0,0),0,6,{'3f':[505,522],'4r':[598,534]}),
 ('west foot',gate(11.45,0),0,10,{'0f':[145,604],'3f':[627,521],'4r':[480,530]}),

 ('A1 southeast',(576,-274),'A1',5,{'0f':[266,372],'4f':[627,268],'3f':[867,338],'9r':[289,240]}),
 ('A1 northeast',(580,-299),'A1',5,{'0f':[310,383],'4f':[835,260],}),
 ('A1 right foot',(580,-299),0,10,{'0f':[311,474],'4f':[834,521]}),
 ('A1 left foot',(576,-274),0,9,{'0f':[264,446],'4f':[625,519]}),

 ('A1 entry',(510,-287),0,9,{'9f':[455,515]}),
 ('A1 entry sign',(510,-287),'A1',9,{'9u':[480,835]}),
 ('A1 entry left',(497,-290),'A1',10,{'9u':[250,818]}),
 ('A1 entry right',(524,-285),'A1',10,{'9u':[705,860]}),
 ('admin north',(551,-243),'Admin',7,{'0f':[244,372],'4f':[366,349],'9r':[627,253],'3f':[803,408]}),
 ('admin south',(548,-192),'Admin',9,{'0f':[180,365],'4f':[8,334],'3f':[679,434]}),
 ('admin corner',(545,-120),'Admin',11,{'0f':[113,360]}),
 ('B1 south',(266,-37),'B1',6,{'1f':[203,339],'15l':[619,119]}),
 ('B1 inner',(270,-115),'B1',5,{'1f':[420,338],'15f':[479,198]}),
 ('B1 end',(297,-114),'B1',6,{'1f':[465,344]}),
 ('B1 north',(298,-137),'B1',9,{'1f':[532,344]}),
 ('B1 foot',(266,-37),0,9,{'1f':[204,418]}),
 ('B1 gate',(268,-77),0,7,{'1f':[317,419],'15f':[309,321]}),
 ('B1 sign',(268,-77),'B1',5,{'1f':[318,339],'15f':[303,165]}),
 ('B2 east',(320,-26),'B2',6,{'15l':[30,44]}),
 ('B2 west',(230,-27),'B2',7,{'1f':[189,334]}),
 ('B2 stairs',(320,-26),0,8,{'15l':[30,344]}),
 ('B2 main',(283,-26),'B2',12,{'15l':[400,142],'1f':[129,345]}),
 ('court left',(379,-110),0,7,{'1r':[301,525]}),
 ('court right',(395,-109),0,7,{'1r':[408,517]}),
 ('pool',(422.64,-55.09),.4,7,{'1b':[300,532],'26f':[525,553]}),
 ('B3 south',(325,38),'B3',8,{'1l':[451,345],'26f':[210,435]}),
 ('B3 north',(325,15),'B3',8,{'1l':[479,345],'26f':[276,433]}),
 ('B1 southeast',(266,-37),'B1',10,{'26f':[497,448]}),
 ('B1 northeast',(298,-137),'B1',12,{'26f':[817,424]}),
 ('A3 south',(534,56),'A3',6,{'1b':[507,312],'41f':[90,349]}),
 ('A3 north',(538,-45),'A3',7,{'1b':[307,312],'41l':[431,379],'10r':[687,258]}),
 ('A3 banner',(534,6),'A3',5,{'1b':[415,311],'41l':[698,351]}),
 ('A3 entrance',(534,6),0,6,{'1b':[415,368],'41l':[700,531]}),

 ('A3 NE',(561,-43),'A3',9,{'10r':[462,236]}),
 ('A3 NW base',(538,-45),0,10,{'10r':[687,523]}),
 ('A2 north',(603,-109),'A2',6,{'1b':[206,308],'10f':[70,41],'0l':[639,363]}),
 ('A2 NE',(631,-108),'A2',9,{'0l':[576,359]}),
 ('A2 south',(602,-47),'A2',7,{'1b':[298,309],'10f':[954,185]}),
 ('A2 south base',(602,-47),0,10,{'1b':[297,357],'10f':[949,539]}),
 ('A2 door',(602,-86),0,10,{'1b':[236,354],'10f':[467,549]}),
 ('mural south',(319,6),'B2',12,{'41r':[666,395],'1l':[531,356],'26f':[328,426]}),
 ('mural north',(320,-26),'B2',12,{'41r':[774,386],'1l':[639,375],'26f':[405,423]}),
 ('mural base S',(319,6),0,10,{'1l':[530,474],'41r':[665,510]}),
 ('mural base N',(320,-26),0,10,{'1l':[637,542],'41r':[774,510]}),
 ('shop east',(479,27),'shops',10,{'1b':[530,390],'41f':[118,487]}),
 ('shop west',(441,24),'shops',12,{'41f':[728,432]}),
 ('shop join',(458,22),'shops',10,{'1b':[568,407],'41f':[347,458]}),
 ('shop corners',(458,22),0,10,{'1b':[567,420],'41f':[347,550]}),
 # The northern end of C1 and the water tower are visible from the
 # intersection and from the grass. The aerial view sees the eastern side.
 ('tower crown',(325.3,162.9),'Tower',9,{'21u':[835,229],'69l':[621,222]}),
 ('tower rim',(325.3,162.9),'Rim',12,{'21u':[908,157],'69l':[620,285]}),
 ('C1 west cap',(298,176),'C1',7,{'21u':[435,96],'69l':[750,144]}),
 ('C1 west foot',(298,176),0,10,{'21b':[614,537],'69l':[749,536]}),
 ('C1 east',(327,178),'C1',14,{'21b':[212,127]}),



 ('C3 north',(183,152),'C3',9,{'69r':[885,275]}),
 ('C3 south',(180,248),'C3',9,{'69r':[261,365]}),
 ('C3 foot',(180,248),0,8,{'69r':[261,521]}),
 ('C3 door',(183,198),0,9,{'69r':[500,524]}),
 ('stand centre',(-474.6,19.5),'Pavilion',6,{'73f':[302,255]}),
 ('stand south',(-478,66),'Pavilion',9,{'73f':[1,250]}),
 ('stand north',(-471,-27),'Pavilion',6,{'73f':[556,260]}),
 ('stand base',(-474.6,19.5),0,8,{'73f':[302,324]}),
 ('stand north foot',(-471,-27),0,8,{'73f':[556,320]}),
]
@lru_cache(None)
def size(n):
    return json.loads((shot(n,'f').parent/'meta.json').read_text())['size']

def orientation(p):
    a,b,c=np.deg2rad(p[3:6])
    return np.array([[cos(a),0,sin(a)],[0,-1,0],[sin(a),0,-cos(a)]]) @ cv.Rodrigues(np.array([-b,0.,c]))[0]
def viewkey(key):
    return int(key[:-1]),faces.index(key[-1])
def light_ray(cameras,key,uv):
    n,k=viewkey(key)
    return rays(k,[uv],size(n))[0] @ orientation(cameras[n]).T
def project(cameras,key,xyz):
    n,k=viewkey(key); p=cameras[n]
    a=(np.array(xyz)-p[:3]) @ orientation(p) @ axes[k]
    return (a[...,:2]/np.maximum(.001,a[...,2:])+1)*size(n)/2-.5

def solve():
    cams=list(poses)
    heads=list(heightSeeds)
    initial=np.r_[np.array(list(poses.values())).flatten(),list(heightSeeds.values())]
    std=np.r_[np.array([[25,15 if n<3 else .32,25,15,1.8,1.2] for n in cams]).flatten(),[6 if k!='shops' else 1 for k in heads]]
    obs=[(idx,xy,h,w,key,uv) for idx,(_,xy,h,w,views) in enumerate(controls) for key,uv in views.items()]
    coords=np.array([[x,0,z] for _,(x,z),h,w,key,uv in obs],float)
    ids=np.array([cams.index(viewkey(key)[0]) for *_,key,uv in obs])
    heights=np.array([6*len(cams)+heads.index(h) if isinstance(h,str) else 0 for _,xy,h,*__ in obs])
    fixed=np.array([h if not isinstance(h,str) else 0 for _,xy,h,*__ in obs])
    target=np.vstack([rays(viewkey(key)[1],[uv],size(viewkey(key)[0])) for *_,key,uv in obs])
    weights=np.array([512/w for _,xy,h,w,key,uv in obs])[:,None]
    def residual(t):
        pose=t[:len(cams)*6].reshape(-1,6)
        rots=np.stack([orientation(p) for p in pose])
        coords[:,1]=np.where(heights,t[heights],fixed)
        predicted=np.einsum('ij,ijk->ik',coords-pose[ids,:3],rots[ids])
        predicted/=np.linalg.norm(predicted,axis=1,keepdims=True)
        return np.r_[((predicted-target)*weights).flatten(),(t-initial)/std]
    fitted=least_squares(residual,initial,loss='soft_l1',max_nfev=100,x_scale='jac')
    a=fitted.x
    return dict(zip(cams,a[:len(cams)*6].reshape(-1,6))),dict(zip(heads,a[len(cams)*6:]))

def inspect(cameras,H):
    for n,p in cameras.items():print(n,np.round(p,2))
    print('Y',dict((k,round(float(v),1)) for k,v in H.items()))
    for name,(x,z),h,w,views in controls:
        diffs={key:np.round(project(cameras,key,[x,H.get(h,h),z])-uv).astype(int).tolist() for key,uv in views.items()}
        print(name,diffs)

if __name__=='__main__':inspect(*solve())

def intersect(cams,views):
    if len(set(viewkey(k)[0] for k in views))!=len(views):
        raise ValueError('A rotated view is not a stereo baseline')
    centers=np.array([cams[viewkey(k)[0]][:3] for k in views])
    rays3=np.array([light_ray(cams,k,uv) for k,uv in views.items()])
    P=np.eye(3)-np.einsum('ni,nj->nij',rays3,rays3)
    m=P.sum(axis=0)
    xyz=np.linalg.solve(m,(P@centers[...,None]).sum(axis=0).flatten())
    depth=((xyz-centers)*rays3).sum(axis=1)
    if depth.min()<=0:return xyz,0,1e6
    angle=np.degrees(np.arccos(np.clip(np.abs(rays3@rays3.T).min(),0,1)))
    error=max(np.linalg.norm(project(cams,k,xyz)-uv)*1024/size(viewkey(k)[0]) for k,uv in views.items())
    return xyz,angle,error
def analyze():
    c,H=solve()
    for i,p in c.items():print(i,' '.join(f'{v:.1f}' for v in p))
    for name,(x,z),h,w,views in controls:
        if len(views)<2:continue
        p,a,e=intersect(c,views)
        print(name,' '.join(f'{v:.1f}' for v in p), 'angle',round(a,1),'error',round(e,1))
    return c,H
