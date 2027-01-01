import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeLayout,nearest} from './campus/layout.js'
import {within,retail} from './campus/sites.js'
import {portal,shops,surveyDetails,profile} from './campus/architecture.js'
import {reception} from './campus/a1.js'
import {centralDetails} from './campus/central.js'
import {westDetails} from './campus/west.js'
import {buildSouth} from './campus/south.js'
import {academicDetails,residenceWall} from './campus/elevations.js'
import {underpass} from './campus/underpass.js'
import {counterMaterials} from './campus/counters.js'
import {landmarks} from './campus/landmarks.js'
import {vehicles} from './campus/grounds.js'
import {blockStart,fronts} from './campus/matches.js'

const read=file=>JSON.parse(readFileSync(new URL('./campus/'+file,import.meta.url)))
const layout=makeLayout(read('campus.geojson'),read('inventory.json'))
const driveways=layout.segments.filter(s=>s.kind!=='path')

// Work in the object's local axes so that a corner projecting over a
// curved approach cannot hide between samples. Allow canopies overhead.
const conflicts=new Map()
let source
function record(type,gap,x,z){
  const key=source+' '+type
  if((conflicts.get(key)?.gap??0)>gap)conflicts.set(key,{gap,x,z})
}
function check(x,z,w,d,yaw,round=false){
  assert.ok([x,z,w,d,yaw].every(Number.isFinite),source)
  const r=Math.hypot(w,d)
  for(const {a,b,width} of driveways){
    const m=width/2+r
    if(x<Math.min(a[0],b[0])-m||x>Math.max(a[0],b[0])+m||
       z<Math.min(a[1],b[1])-m||z>Math.max(a[1],b[1])+m)continue
    if(round){
      record('collision',nearest(a,b,x,z).d-width/2-w,x,z)
      continue
    }
    const p=within(...a,x,z,yaw),q=within(...b,x,z,yaw)
    const dx=q[0]-p[0],dz=q[1]-p[1]
    const endpoint=([u,v])=>Math.hypot(Math.max(0,Math.abs(u)-w),Math.max(0,Math.abs(v)-d))
    const separation=Math.abs(p[0]*dz-p[1]*dx)-w*Math.abs(dz)-d*Math.abs(dx)
    const crosses=separation<=0&&Math.abs(p[0]+q[0])<=2*w+Math.abs(dx)&&Math.abs(p[1]+q[1])<=2*d+Math.abs(dz)
    const gap=crosses?0:Math.min(endpoint(p),endpoint(q),
      nearest(p,q,w,d).d,nearest(p,q,w,-d).d,nearest(p,q,-w,d).d,nearest(p,q,-w,-d).d)
    record('geometry',gap-width/2,x,z)
  }
}

const noop=()=>{}
const kit={
  label:noop,
  pole(mat,x,z,h,r){check(x,z,r,r,0)},
  box(mat,x,y,z,w,h,d,yaw=0,roll=0){
    const c=Math.abs(Math.cos(roll)),s=Math.abs(Math.sin(roll))
    // Exclude flush road paint and the 55 mm rumble strip by the tuck shops.
    if(y+(h*c+w*s)/2>.06&&y-(h*c+w*s)/2<2.1)check(x,z,(w*c+h*s)/2,d/2,yaw)
  },
  part(geo,mat,x,y,z,w,h,d,yaw,roll){
    if(geo.type==='CylinderGeometry')kit.box(mat,x,y,z,2*w,h,2*d,yaw,roll)
    if(geo.type==='IcosahedronGeometry')kit.box(mat,x,y,z,2*w,2*h,2*d,yaw,roll)
    if(geo.type==='PlaneGeometry'&&geo.parameters.width===1)kit.box(mat,x,y,z,w,h,.01,yaw,roll)
  }
}
const photos={entrance:{rows:[]},survey:{},library:{map:{image:{}}},shopfronts:{},elevations:read('elevations.json'),south:buildSouth(()=>({map:{}}))}
function draw(name,fn){
  source=name
  const start=layout.solids.length
  fn()
  // Include the rider's contact radius used by layout.resolve().
  for(const {x,z,r} of layout.solids.slice(start))check(x,z,r+.51,0,0,true)
}

test('street surfaces stay clear of entrance details and collision volumes',()=>{
  const doc=globalThis.document
  const ctx=new Proxy({},{get:()=>noop})
  try{
    globalThis.document={createElement:()=>({getContext:()=>ctx})}
    photos.counters=counterMaterials({})
    draw('A1',()=>reception(layout,kit,photos))
    draw('facades',()=>academicDetails(layout,kit,photos))
    draw('underpass',()=>underpass(layout,kit,photos))
    draw('central',()=>centralDetails(layout,kit,photos))
    draw('west',()=>westDetails(layout,kit,photos))
    draw('survey',()=>surveyDetails(kit,photos.survey))
    for(const b of layout.buildings){
      const {name,hostel,pavilion,nc,H}=profile(b)
      if(!(name||hostel||pavilion)||retail(b))continue
      let score=0,main
      for(const [i,[x,z]] of b.rings[0].entries()){
        if(i===0)continue
        const [a,c]=b.rings[0][i-1],w=Math.hypot(x-a,z-c),u=(a+x)/2,v=(c+z)/2
        if(nc&&w>4){
          const yaw=-Math.atan2(z-c,x-a)
          const flip=layout.building(u+Math.sin(yaw)*.15,v+Math.cos(yaw)*.15)
          draw('NC',()=>residenceWall(kit,photos.elevations,u,v,yaw+(flip?Math.PI:0),w,H))
        }
        const s=w/(1+.024*Math.min(80,layout.closest(u,v,true).d))
        if(s>score){score=s;main={u,v,w,yaw:-Math.atan2(z-c,x-a)}}
      }
      draw(name||b.id,()=>portal(layout,kit,photos,b,main))
    }
    draw('shops',()=>shops(layout,kit,photos))
    draw('landmarks',()=>landmarks(layout,kit,photos))
    draw('parked vehicles',()=>vehicles(layout,kit,[]))
  }finally{
    if(doc===undefined)delete globalThis.document
    else globalThis.document=doc
  }
  assert.deepEqual([...conflicts],[])
  for(const name of Object.keys(fronts)){
    const start=blockStart(layout,name)
    assert.ok(start,name)
    assert.equal(layout.roadGrade(start.x,start.z),2,name)
    assert.ok(!layout.blocked(start.x,start.z),name)
  }
})
