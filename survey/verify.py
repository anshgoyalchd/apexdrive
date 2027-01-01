"""Check source imagery, matching, triangulation and game output together."""
import itertools
from solve import *
from collections import Counter

def verify():
    data=json.loads((root/'model.json').read_text())
    c={int(k):np.array(v) for k,v in data['cameras'].items()}
    catalog=json.loads((root/'catalog.json').read_text())
    assert listids()==[e['id'] for e in catalog]
    assert {e['id'] for e in catalog if e.get('pose')}==set(c)
    tile_count=0
    for n in listids():
        meta=json.loads((shot(n,'f').parent/'meta.json').read_text())
        tile_count+=meta['tiles']
        for k in faces:
            assert read(n,k).shape[:2]==(size(n),size(n)),(n,k)
    pairs=list(itertools.combinations(listids(),2))
    for i,j in pairs:
        with np.load(root/'matches'/f'{i}-{j}.npz') as matches:
            assert len(matches['src'])==len(matches['dst'])
    obs=data['observations']
    lines=(Path(__file__).parent/'campus.ply').read_text().split('end_header\n')[1].splitlines()
    assert len(lines)==len(obs)
    for row,line in zip(obs,lines):
        v=row['views']
        assert len({viewkey(k)[0] for k in v})==len(v)>=2
        p,a,e=intersect(c,v)
        assert a>=11.95 and e<=9.05,(row['feature'],a,e)
        assert np.linalg.norm(p-np.array(row['xyz']))<.12,row['feature']
        assert list(map(float,line.split()))==row['xyz']+row['rgb']
    folder=root.parent/'campus'
    geom=json.loads((folder/'reconstruction.json').read_text())
    img=cv.imread(str(folder/'photos/survey.jpg'))
    h,w=img.shape[:2]
    for label,(x,y,a,b) in geom['atlas'].items():
        assert 0<=x<x+a<=w and 0<=y<y+b<=h,label
        assert img[y:y+b,x:x+a].std()>6,label
    for key in geom['walls']:
        assert key in geom['atlas']
    elevations=json.loads((folder/'elevations.json').read_text())
    sheet=cv.imread(str(folder/'photos/elevations.jpg'))
    for key,(x,y,a,b) in elevations.items():
        crop=sheet[y:y+b,x:x+a]
        assert x>=0 and y>=0 and crop.shape==(b,a,3) and crop.std()>4,key
    foliage=json.loads((folder/'planting.json').read_text())
    assert all(n in (0,1,2) and h>0 and np.isfinite([x,z,h]).all() for x,z,h,n in foliage)
    print(f'{len(elevations)} elevation patches and {len(foliage)} candidate tree crowns checked')
    for n,p in c.items():
        assert np.allclose(geom['stations'][str(n)],p[[0,2]],atol=.01)
    print(f'{tile_count} base tiles, {len(catalog)*6} cube faces, {len(pairs)} image pairs checked')
    print(f'{len(c)} camera fits, {len(obs)} points, {len(geom["atlas"])} rectified patches')
    print(dict(Counter(r['method'] for r in obs)))
    print('Median and 95th percentile max reprojection error per track (1024 px face)',
          np.percentile([r['error'] for r in obs],[50,95]).round(2))
if __name__=='__main__':verify()
