"""Triangulate a sparse, map-constrained model and export the game assets.

The input polygons identify corresponding pieces of masonry, not point
measurements. Require texture agreement in both directions and intersect
the original spherical bearings before accepting any feature.
"""
import itertools
from solve import *
from collections import Counter

dest=root.parent/'campus'
# top left, top right, bottom right, bottom left, on original faces
pairs=[
 ('A1','3f',[877,317,1019,254,1019,345,877,380],'4f',[629,243,810,239,810,333,629,333]),
 ('A1','3f',[878,317,1021,254,1021,273,878,331],'4f',[629,243,812,239,812,261,629,266]),
 ('Admin','0f',[181,365,244,372,244,416,181,411],'4f',[9,335,366,349,366,475,9,486]),
 ('A1','0f',[265,376,310,385,310,449,265,437],'4f',[627,268,835,260,835,466,623,471]),
 ('B1','1f',[226,339,300,339,300,398,226,398],'15f',[62,125,267,158,267,282,62,284]),
 ('B1','1f',[300,339,337,339,337,398,300,398],'15f',[267,158,339,172,339,284,267,282]),
 ('B2','1f',[9,373,120,349,120,429,9,480],'15l',[58,52,366,132,366,279,58,286]),
 ('B2','1f',[120,349,141,343,141,414,120,429],'15l',[366,132,433,148,433,279,366,279]),
 ('mural','1l',[531,356,638,375,636,541,530,473],'41r',[665,395,774,386,773,509,666,510]),
 ('A3','1b',[313,312,415,312,415,360,313,360],'41l',[450,377,698,351,699,487,450,487]),
 ('A3','1b',[415,312,492,312,492,343,415,343],'41l',[698,351,980,322,980,428,699,439]),
 ('A2','1b',[226,308,295,309,295,338,226,341],'10f',[337,88,919,182,919,336,337,318]),
 ('shops','1b',[532,394,582,414,582,431,532,404],'41f',[149,475,335,457,335,546,149,529]),
 ('shops','1b',[586,415,642,439,642,454,586,432],'41f',[420,463,725,432,725,557,420,552])
]
# Rectification of selected *unobstructed* areas for the rendered buildings.
# Width and height here are texture samples. Spatial dimensions come from
# the reconstructed roof heights, bearing intersections and mapped outlines.
samples={
 'mural':('1l',[531,356,638,375,636,539,530,472],168,196),
 'A1':('4f',[628,270,834,264,834,432,626,443],240,206),
 'A1sign':('4f',[629,243,824,239,824,261,629,266],224,28),
 'A1entry':('9f',[217,258,690,273,692,505,218,503],448,234),
 'Admin':('4f',[12,339,364,352,364,434,11,447],384,104),
 'B1':('15f',[178,148,391,181,391,284,178,281],256,141),
 'B2':('15l',[163,78,443,145,443,231,163,193],312,120),
 'cafe':('15l',[35,257,154,263,154,281,35,276],128,20),
 'A2':('10f',[381,99,825,170,824,334,381,299],512,208),
 'A2door':('10f',[402,452,496,454,496,506,402,505],142,75),
 'A3':('41l',[572,364,832,338,832,415,572,425],300,88),
 'A3entry':('41l',[656,367,746,358,746,480,656,483],108,151),
 'C1':('69l',[752,149,934,99,935,355,748,367],202,278),
 'C1north':('21b',[257,148,571,24,574,289,255,355],328,262),
 'C3':('69r',[265,368,751,295,750,387,264,437],512,107),
 'stand':('73f',[389,257,555,260,554,301,389,302],192,53),
 'standsBack':('72f',[48,169,1008,176,1006,480,44,477],480,154),
 'red':('41f',[268,462,332,457,332,478,268,483],96,30),
 'sign':('41f',[221,465,266,461,266,480,221,485],64,26),
 'gate':('3f',[486,323,523,324,522,451,485,451],46,156),
 'C1sign':('69f',[258,271,332,302,332,324,258,294],92,26),
}
@lru_cache(None)
def photo(key):return read(int(key[:-1]),key[-1])

def rectify(key,quad,w,h):
    p=np.float32(quad).reshape(4,2)
    m=cv.getPerspectiveTransform(np.float32([[0,0],[w-1,0],[w-1,h-1],[0,h-1]]),p)
    frame=cv.warpPerspective(photo(key),m,(w,h),flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP)
    return frame,m

def detailed(key,quad,w,h):
    # Composite only the portions of the zoom pyramid that cover these UVs.
    # Use level 1 where a higher level does not exist. The cameras and
    # matching pipeline always operate on the original complete cube.
    n=int(key[:-1])
    frame,m=rectify(key,quad,w,h)
    rows=np.arange(h,dtype=np.float32)
    u,v=np.meshgrid(np.arange(w,dtype=np.float32),rows)
    xy=cv.perspectiveTransform(np.dstack([u,v]),m)
    for level,side in enumerate(([1280,2560] if size(n)==640 else [1792,3584]),2):
        pixels=(xy+.5)*(side/size(n))-.5
        a,b,c,d=cv.boundingRect(pixels.reshape(-1,1,2))
        a-=2;b-=2;c+=4;d+=4
        area=np.zeros((d,c,3),np.uint8)
        mask=np.zeros((d,c),np.uint8)
        for file in (root/'detail'/str(n)).glob(f'l{level}_{key[-1]}_*.jpg'):
            row,col=map(int,file.stem.split('_')[2:])
            x=(col-1)*512-a;y=(row-1)*512-b
            if x>=c or y>=d or x+512<=0 or y+512<=0:continue
            img=cv.imread(str(file))
            left,right=max(x,0),min(x+img.shape[1],c)
            top,bot=max(y,0),min(y+img.shape[0],d)
            if right<=left or bot<=top:continue
            area[top:bot,left:right]=img[top-y:bot-y,left-x:right-x]
            mask[top:bot,left:right]=255
        if not np.any(mask):continue
        local=pixels-np.float32([a,b])
        valid=cv.remap(mask,local,None,cv.INTER_LINEAR)==255
        frame[valid]=cv.remap(area,local,None,cv.INTER_LINEAR)[valid]
    return frame

def atlas():
    page=np.zeros((3072,2048,3),np.uint8)
    offsets={}
    x=y=high=0
    def dimensions(label,raw):
        scale={'mural':1,'gate':3,'C1sign':3,'A3':3,'A3entry':3,
               'A1sign':3,'sign':3,'red':3,'B1':3,'stand':3}.get(label,2)
        return (*raw[:2],raw[2]*scale,raw[3]*scale)
    patches={label:dimensions(label,item) for label,item in samples.items()}
    for label,(key,quad,w,h) in sorted(patches.items(),key=lambda a:-a[1][3]):
        if x+w+8>page.shape[1]:x=0;y+=high;high=0
        if y+h+8>len(page):raise ValueError('Atlas overflow')
        frame=detailed(key,quad,w,h)
        page[y:y+h+8,x:x+w+8]=cv.copyMakeBorder(frame,4,4,4,4,cv.BORDER_REPLICATE)
        offsets[label]=[x+4,y+4,w,h]
        x+=w+8;high=max(high,h+8)
    if not cv.imwrite(str(dest/'photos/survey.jpg'),page[:y+high],[cv.IMWRITE_JPEG_QUALITY,94]):
        raise IOError('Atlas')
    return offsets

def search(src,dst,p,radius=4,reach=4):
    x,y=p
    r=radius;d=r+reach
    a=src[y-r:y+r+1,x-r:x+r+1]
    b=dst[y-d:y+d+1,x-d:x+d+1]
    if a.std()<7 or b.shape!=(2*d+1,)*2:return None
    corr=cv.matchTemplate(b,a,cv.TM_CCOEFF_NORMED)
    _,score,_,(u,v)=cv.minMaxLoc(corr)
    if score<.72 or abs(u-reach)==reach or abs(v-reach)==reach:return None
    return np.array([u+x-reach,v+y-reach])

def matches(k1,q1,k2,q2):
    p=np.float32(q1).reshape(-1,2)
    w,h=[max(32,round(1.5*np.linalg.norm(p[i]-p[0]))) for i in [1,3]]
    def grey(key,q):
        img,m=rectify(key,q,w,h)
        return cv.GaussianBlur(cv.cvtColor(img,cv.COLOR_BGR2GRAY),(3,3),.7),m
    a,m=grey(k1,q1);b,n=grey(k2,q2)
    found=cv.goodFeaturesToTrack(a,400,.005,3,blockSize=3)
    if found is None:return
    def point(mat,p):
        v=mat@np.r_[p,1.]
        return v[:2]/v[2]
    for p in np.int32(found[:,0,:]):
        if min(*p,w-1-p[0],h-1-p[1])<10:continue
        q=search(a,b,p)
        if q is None:continue
        back=search(b,a,q)
        if back is not None and np.linalg.norm(back-p)<=1:
            yield {k1:point(m,p),k2:point(n,q)}

def sift(c):
    cache=root/'matches'
    for i,j in itertools.combinations(sorted(c),2):
        with np.load(cache/f'{i}-{j}.npz') as a:
            p=np.load(cache/f'{i}.npz')['pixels'][a['src']]
            q=np.load(cache/f'{j}.npz')['pixels'][a['dst']]
        for u,v in zip(p,q):
            yield {str(i)+faces[int(u[0])]:u[1:],str(j)+faces[int(v[0])]:v[1:]}

# Maximum deviations from observed planes in metres. These prevent repeated
# window grids on unrelated buildings from generating phantom structures.
def surface(label,p):
    x,y,z=p
    if not -.6<=y<=34:return False
    return {
     'A1':abs(x-576+(z+274)*.15)<6 and -304<z<-269,
     'Admin':abs(x-551+(z+243)*.06)<9 and -249<z<-184,
     'B1':abs(x-268+(z+77)*.05)<6 and -119<z<-34,
     'B2':abs(z+26)<5 and 228<x<324,
     'mural':abs(x-320)<5 and -28<z<9,
     'A2':abs(x-602)<5 and -112<z<-40,
     'A3':abs(x-533+(z-6)*.036)<6 and -49<z<60,
     'shops':abs(z-19-.22*(x-455))<5 and 432<x<480 and y<4.8
    }[label]

def track(c,v):
    p,a,e=intersect(c,v)
    return p,float(a),float(e)

def ground(c,key,uv):
    p=c[int(key[:-1])][:3];r=light_ray(c,key,uv)
    if r[1]>=0:raise ValueError('Point above horizon')
    return (p-r*p[1]/r[1])[[0,2]].round(2).tolist()

def pitch_center(c):
    # Fit a regulation goal to the four corners of its frame in scene 73.
    # Keep the existing pitch bearing and 106 m length for the far goal.
    def residual(p):
        return np.concatenate([
            project(c,'73f',[p[0]-sin(.08)*i,h,p[1]+cos(.08)*i])-[u,v]
            for i,u in [(3.66,94),(-3.66,182)] for h,v in [(0,329),(2.44,306)]])
    west=least_squares(residual,[-451.,42.]).x
    return (west+53*np.array([cos(.08),sin(.08)])).round(2).tolist()

def walls(c,roof,rows):
    # Attach to the same footprint as collision detection. From the median
    # feature depth and known wall normal, recover the spatial extent of the
    # rectified patch. Snap shared eaves and ground seams, not the camera.
    # (wall, x, z, yaw, usable half-span, top constraint, bottom constraint)
    anchors={
      'A1':('A1',577.59,-286.54,1.4207,12.98,'roof',None),
      'A1sign':('A1',577.59,-286.54,1.4207,12.98,'sign',None),
      'A1entry':('A1',510.2,-287.37,-.18,12.78,None,.48),
      'Admin':('Admin',549.36,-218.54,1.5162,24.4,'roof',None),
      'A2':('A2',602.45,-86,-1.59383,21.8,'roof',None),
      'A3':('A3',533.13,6.3,-1.60684,38.6,'roof',None),
      'A3entry':('A3',533.13,6.3,-1.60684,38.6,None,5.5),
      'B1':('B1',268.1,-77,1.52007,36.7,'roof',None),
      'B2':('B2',283,-26.27,3.122,36.7,'roof',None),
      'cafe':('B2',311.7,-25.71,3.122,8.39,None,None),
      'mural':('B2',319.87,-9.72,1.53574,15.57,'roof',.38),
      'C1':('C1',297.39,182.6,-1.612,6.3,'roof',None),
      'C1north':('C1',312.75,176.98,3.086,14.28,None,None),
      'C3':('C3',181.46,199.9,1.541,47.3,'roof',None)
    }
    result={}
    for name,(b,x,z,yaw,span,top,bottom) in anchors.items():
        k,q,*_=samples[name]
        axis=np.array([cos(yaw),0,-sin(yaw)])
        normal=np.array([sin(yaw),0,cos(yaw)])
        o=np.array([x,0,z])
        pts=[np.array(r['xyz']) for r in rows if r['feature']==name]
        camera=c[int(k[:-1])][:3]
        plane=o+normal*np.median([(p-o)@normal for p in pts] or [0])
        corners=[]
        for uv in np.reshape(q,(4,2)):
            d=light_ray(c,k,uv)
            p=camera+d*((plane-camera)@normal)/(d@normal)-o
            corners.append([p@axis,p[1]])
        a=np.array(corners)
        left=max(-span,a[[0,3],0].mean())
        right=min(span,a[[1,2],0].mean())
        hi=a[:2,1].mean()
        lo=a[2:,1].mean()
        if top=='sign':lo=roof[b]+.28;hi=lo+(hi-a[2:,1].mean())
        if top=='roof':hi=roof[b]
        if bottom is not None:lo=bottom
        # The photograph includes three full upper courses. Align their
        # bottom edge with the fourth slab to avoid clipping a window.
        if name=='A2':
            lo=roof[b]/2
            bay=62.71/10
            left=-23.23+round((left+23.23)/bay)*bay
            right=-23.23+round((right+23.23)/bay)*bay
        if name=='A3':lo=roof[b]*.6
        assert hi>lo and right>left
        result[name]=[x,z,yaw,*np.round([left,right,lo,hi],2)]
    return result

def main():
    c,H=solve()
    rows=[];landmarks={};heights={}
    def keep(label,method,v,p,a,e):
        key,uv=list(v.items())[-1]
        x,y=np.rint(uv).astype(int)
        rgb=photo(key)[y,x,::-1].tolist()
        rows.append(dict(feature=label,method=method,xyz=p.round(3).tolist(),rgb=rgb,
                         angle=round(a,2),error=round(e,3),
                         views={k:np.round(pt,2).tolist() for k,pt in v.items()}))
    for label,(x,z),h,w,views in controls:
        options=[]
        for count in range(len(views),1,-1):
            for seq in itertools.combinations(views,count):
                v={k:views[k] for k in seq}
                p,a,e=track(c,v)
                d=np.linalg.norm(p-[x,H.get(h,h),z])
                if a>=12 and e<=9 and d<=8 and (isinstance(h,str) or abs(p[1]-h)<1.6):
                    options.append((-count,e+.6*d,list(v),p,a,e,v))
        if options:
            _,_,_,p,a,e,v=min(options)
            keep(label,'landmark',v,p,a,e)
            landmarks[label]=p
            if isinstance(h,str):heights.setdefault(h,[]).append(p[1])
    for label,k,q,j,r in pairs:
        for v in matches(k,q,j,r):
            p,a,e=track(c,v)
            if a>=12 and e<=6 and surface(label,p):keep(label,'patch',v,p,a,e)
    # Free matches must also lie inside the corresponding patch on BOTH
    # cameras, or on the A1 rooftop sign viewed from outside and inside.
    for v in sift(c):
        p,a,e=track(c,v)
        if a<12 or e>5:continue
        for label,k,q,j,r in pairs+[('A1','3f',[875,312,1023,250,1023,285,875,344],
                                           '4f',[625,239,829,235,829,268,625,276])]:
            if k not in v or j not in v or not surface(label,p):continue
            if all(cv.pointPolygonTest(np.float32(poly).reshape(-1,2),tuple(map(float,v[key])),False)>=0
                   for key,poly in [(k,q),(j,r)]):
                keep(label,'sift',v,p,a,e);break
    # Thin duplicate samples (multiple feature scales or overlapping methods).
    grid={}
    for row in sorted(rows,key=lambda row:(row['method']!='landmark',row['error'])):
        grid.setdefault(tuple(np.round(np.array(row['xyz'])*5)),row)
    rows=list(grid.values())
    report=dict(cameras={n:p.round(4).tolist() for n,p in c.items()},
        solvedHeights=H,observations=rows)
    (root/'model.json').write_text(json.dumps(report,indent=2))
    out=root.parent/'survey'
    with (out/'campus.ply').open('w') as f:
        print('ply\nformat ascii 1.0\ncomment CU sparse reconstruction, metres Y up',file=f)
        print('element vertex',len(rows),file=f)
        for name in 'xyz':print('property float',name,file=f)
        for name in ['red','green','blue']:print('property uchar',name,file=f)
        print('end_header',file=f)
        for r in rows:print(*r['xyz'],*r['rgb'],file=f)
    # Use medians across independently triangulated roof features. A shared
    # estimate from bundle fitting supplies the fallback for unpaired roofs.
    roof={k:round(float(np.median(heights.get(k,[v]))),2) for k,v in H.items()}
    east=landmarks['shop east'][[0,2]]
    join=landmarks['shop join'][[0,2]]
    axis=(join-east)/np.linalg.norm(join-east)
    # Only two roof corners resolve in the aerial image. Derive the next
    # storefront widths from the ground view along the same frontage.
    def distance(pixel):
        r=light_ray(c,'41f',pixel)[[0,2]]
        return np.linalg.solve(np.column_stack([axis,-r]),c[41][[0,2]]-east)[0]
    cuts=[0,*[distance(pixel) for pixel in [(219,465),(267,461),(419,464),(613,443),(728,432)]]]
    assert min(np.diff(cuts))>1
    data=dict(roof=roof,atlas=atlas(),walls=walls(c,roof,rows),shops=dict(origin=east.round(2).tolist(),
        yaw=round(float(np.arctan2(-axis[1],axis[0])),5),widths=np.round(np.diff(cuts),2).tolist(),
        clock=ground(c,'41l',[901,562]),cycle=ground(c,'41l',[805,562]),bins=ground(c,'41l',[515,553]),
        palms=[ground(c,'41f',xy) for xy in [(433,582),(758,558)]]),
        groundSign=ground(c,'21b',[355,539]),pitch=pitch_center(c),
        stations={str(i):p[[0,2]].round(2).tolist() for i,p in c.items()})
    catalog=[]
    for i in listids():
        meta=json.loads((shot(i,'f').parent/'meta.json').read_text())
        entry=dict(id=i,title=meta['title'].replace('_',' ').strip())
        if i in c:entry['pose']=report['cameras'][i]
        catalog.append(entry)
    (root/'catalog.json').write_text(json.dumps(catalog,indent=2)+'\n')
    (dest/'reconstruction.json').write_text(json.dumps(data,indent=2)+'\n')
    print(data['roof'],data['shops'])
    print(Counter((r['feature'],r['method']) for r in rows if r['method']!='landmark'))
    print('Used',len(rows),Counter(r['method'] for r in rows),'median error',np.median([r['error'] for r in rows]))
    print('landmarks:',list(landmarks))

if __name__=='__main__':main()
