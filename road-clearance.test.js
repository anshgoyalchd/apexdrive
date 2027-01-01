import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeLayout,nearest} from './campus/layout.js'
import {inside,zones} from './campus/sites.js'

const read=file=>JSON.parse(readFileSync(new URL('./campus/'+file,import.meta.url)))
const source=read('campus.geojson')
const layout=makeLayout(source,read('inventory.json'))

// Check whole segments. Sampling points can miss a corner between samples,
// and endpoint distances alone miss a road crossing through a long wall.
function segmentGap(a,b,c,d){
  const side=([x,z],[u,v],[px,pz])=>(u-x)*(pz-z)-(v-z)*(px-x)
  if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)return 0
  return Math.min(nearest(a,b,...c).d,nearest(a,b,...d).d,nearest(c,d,...a).d,nearest(c,d,...b).d)
}

test('all road surfaces and verges clear every building and shoreline',()=>{
  const outlines=[
    ...layout.buildings.map(b=>[b.name||b.id,b.rings[0]]),
    ...zones.filter(z=>z.kind==='water').map(z=>['shoreline',z.path])
  ]
  for(const [name,ring] of outlines){
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
    const left=Math.min(...xs),top=Math.min(...zs),right=Math.max(...xs),bottom=Math.max(...zs)
    for(const {id,path,width,kind} of layout.roads){
      // Renderer strokes an extra 2.97 m across driveways. Contact queries
      // include 1.25 m on either side even on pedestrian paths.
      const radius=width/2+(kind==='path'?1.25:2.97/2)
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i]
        if(Math.max(a[0],b[0])<left-radius||Math.min(a[0],b[0])>right+radius||
           Math.max(a[1],b[1])<top-radius||Math.min(a[1],b[1])>bottom+radius)continue
        const label=`${id} segment ${i} at ${name}`
        assert.ok(!inside(a,ring)&&!inside(b,ring),label)
        for(let j=1;j<ring.length;j++){
          assert.ok(segmentGap(a,b,ring[j-1],ring[j])>=radius,label)
        }
      }
    }
  }
})

test('all original junctions stay connected when shared nodes move',()=>{
  const original=source.features.filter(f=>f.geometry.type==='LineString')
  function junctions(ways){
    const nodes=new Map()
    for(const [id,path] of ways)for(const p of path){
      const k=String(p)
      if(!nodes.has(k))nodes.set(k,new Set())
      nodes.get(k).add(id)
    }
    return [...nodes.values()].filter(s=>s.size>1).map(s=>[...s].sort().join(',')).sort()
  }
  assert.deepEqual(layout.roads.map(r=>r.id),original.map(f=>f.id))
  assert.deepEqual(junctions(layout.roads.map(r=>[r.id,r.path])),
    junctions(original.map(f=>[f.id,f.geometry.coordinates])))
  assert.ok(layout.segments.every(s=>Number.isFinite(s.len)&&s.len>0))
})

test('A1 reception has a through lane under its canopy, with a solid wall behind',()=>{
  assert.equal(layout.building(515,-311)?.name,'A1')
  for(let dx=-14;dx<=14;dx++){
    const x=517.4+dx,z=-322.3+dx*.2268
    assert.equal(layout.roadGrade(x,z),2)
    assert.ok(layout.safe(x,z))
  }
})

test('D8 has a physical footprint and stops the bike at its outer wall',()=>{
  assert.equal(layout.building(-199,-377)?.name,'D8')
  const p={x:-212.2,z:-377,speed:12}
  layout.resolve(p)
  assert.equal(p.speed,0)
  assert.ok(!layout.building(p.x,p.z))
})
