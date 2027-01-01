import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeLayout,places,bounds,nearest,inParking} from './campus/layout.js'
import {rider,stepBike,CAMPUS_KMH} from './campus/ride.js'
import {zones,contains,fountain,court,bays,lots,onCourt,onPlaza,poi,world} from './campus/sites.js'
import {vehicles} from './campus/grounds.js'
import {shops,profile,portal,surveyDetails} from './campus/architecture.js'
import {fittedRotation} from './campus/comparison.js'
import {reviews,matchCatalog,fronts} from './campus/matches.js'
import {reception} from './campus/a1.js'
import {underpass} from './campus/underpass.js'
import {forecourt,keepClear} from './campus/sites.js'
import {Vector3} from 'three'
import {landmarks} from './campus/landmarks.js'
import {random} from './physics.js'

const read=file=>JSON.parse(readFileSync(new URL('./campus/'+file,import.meta.url)))
const map=makeLayout(read('campus.geojson'),read('inventory.json'))
test('Bridge View frames the portal between the two brick piers as in face 70f',()=>{
  const {pose}=reviews.find(e=>e.id===70)
  const inverse=fittedRotation(pose).invert()
  const brick={},piers=[]
  const kit={box(mat,x,y,z,w,h,d){
    if(mat===brick&&w<1&&h>4&&d>.5){
      const p=new Vector3(x-pose[0],y-pose[1],z-pose[2]).applyQuaternion(inverse)
      assert.ok(p.z<0)
      piers.push(p.x/-p.z)
    }
  }}
  underpass({obstacle(){}},kit,{elevations:{tunnelBrick:brick}})
  // The left pier is one quarter across the face, the right one spans
  // the seam with 70r. Keep these bounds loose for future refinements.
  piers.sort((a,b)=>a-b)
  assert.equal(piers.length,2)
  assert.ok(piers[0]>-.65&&piers[0]<-.27)
  assert.ok(piers[1]>.88&&piers[1]<1.45)
})
const straight={surface:()=>2,resolve(){}}
const survey=read('reconstruction.json')
test('all 27 additional stations have evidence and only supported comparisons get cameras',()=>{
  const ids=[2,5,13,16,17,18,19,20,22,23,24,30,34,39,40,44,46,48,52,60,62,63,70,71,72,75,76]
  assert.deepEqual(reviews.map(r=>r.id).sort((a,b)=>a-b),ids)
  const initial=Object.keys(survey.stations).map(id=>({id:+id,pose:[0,1,2,3,4,5]}))
  const merged=matchCatalog([...initial,...ids.map(id=>({id}))])
  assert.equal(new Set(merged.map(e=>e.id)).size,39)
  for(const {id,pose} of initial)assert.equal(merged.find(e=>e.id===id).pose,pose)
  assert.equal(merged.filter(e=>e.pose).length,25)
  assert.equal(merged.filter(e=>e.anchor).length,10)
  assert.deepEqual(merged.filter(e=>!e.pose&&!e.anchor).map(e=>e.id),[24,44,60,62])
  for(const e of reviews){
    assert.ok(e.block&&e.evidence.length>40)
    if(!e.pose)continue
    assert.ok(e.pose.length===6&&e.pose.every(Number.isFinite))
    const [x,y,z]=e.pose
    if(y<5)assert.ok(!map.building(x,z),e.block)
  }
  assert.equal(Object.keys(fronts).length,19)
  for(const q of Object.values(fronts))assert.ok(merged.some(e=>e.id===q[4]))
})
test('A1 has one roof board, eleven separate front risers and two sloping stair parapets',()=>{
  const layout=makeLayout(read('campus.geojson'),read('inventory.json'))
  const panels=[],slopes=[]
  const kit={
    box(mat,x,y,z,w,h,d,yaw,roll){if(roll&&h>1)slopes.push(Math.sign(roll))},
    part(geo,mat,x,y,z){if(mat)panels.push({mat,x,y,z})}
  }
  reception(layout,kit,{entrance:{rows:[],board:'board',riser:'riser'}})
  assert.equal(panels.filter(p=>p.mat==='board').length,1)
  assert.deepEqual(slopes,[-1,-1,1,1])
  const steps=panels.filter(p=>p.mat==='riser')
  assert.equal(steps.length,11)
  for(let i=1;i<steps.length;i++){
    assert.ok(steps[i].y>steps[i-1].y&&steps[i].z<steps[i-1].z)
  }
  assert.ok(layout.blocked(...forecourt(0,10)))
  assert.ok(!layout.blocked(...forecourt(0,15)))
  for(const p of [[236,46],[160,39],[-470,20],[-320,-220],[530,6],[270,-74]])assert.ok(keepClear(...p))
})
test('photographed codes and custom façades do not receive another generic block sign',()=>{
  const codes=[]
  const kit={box(){},part(){},label(text){if(/^[ABCD]\d$/.test(text))codes.push(text)}}
  const layout=makeLayout(read('campus.geojson'),read('inventory.json'))
  for(const b of layout.buildings.filter(b=>/^[ABCD]\d/.test(b.name))){
    portal(layout,kit,{survey:{},entrance:{}},b,{u:b.x,v:b.z,w:30,yaw:0})
  }
  assert.deepEqual(codes.sort(),['B4','C2'])
})
test('tour façades and calibrated roofs feed the rendered geometry',()=>{
  for(const name of ['A1','A2','A3','B1','B2','B3','C1','C3']){
    const b=map.buildings.find(b=>b.name?.split(' ')[0]===name)
    assert.equal(profile(b).H,survey.roof[name])
  }
  assert.equal(profile(map.buildings.find(b=>b.id==='way/1590616723')).H,survey.roof.Pavilion)
  assert.ok(survey.roof.Tower>survey.roof.Rim)
  const seen=new Set()
  const kit={box(){},part(g,key,x,y,z,w,h,d){
    assert.ok([x,y,z,w,h,d].every(Number.isFinite))
    assert.ok(w>0&&h>0&&d>0)
    seen.add(key)
  }}
  surveyDetails(kit,Object.fromEntries(Object.keys(survey.atlas).map(k=>[k,k])))
  for(const key of Object.keys(survey.walls))assert.ok(seen.has(key),key)
})
test('tour and game share yaw, vertical and roll conventions',()=>{
  const vector=(yaw,pitch,roll,v=[0,0,-1])=>new Vector3(...v).applyQuaternion(fittedRotation([0,0,0,yaw,pitch,roll]))
  assert.ok(vector(90,0,0).distanceTo(new Vector3(1,0,0))<1e-6)
  assert.ok(vector(0,90,0).distanceTo(new Vector3(0,-1,0))<1e-6)
  assert.ok(vector(0,0,90,[1,0,0]).distanceTo(new Vector3(0,-1,0))<1e-6)
})
const advance=(p,steps,input,layout=straight)=>{
  for(let n=0;n<steps;n++)stepBike(p,layout,{turn:0,...input},1/120)
}
test('campus perimeter is distinct from all mapped structures',()=>{
  assert.equal(map.buildings.length,77)
  assert.equal(map.roads.length,141)
  assert.equal(map.roads.filter(r=>r.kind==='path').length,19)
  assert.ok(map.perimeter.length>40)
  assert.ok(map.buildings.every(b=>b.height>0))
  assert.equal(map.building(538,-294).name,'A1')
})
test('road starts face open asphalt and Fountain Park follows its paved approach',()=>{
  for(let i=0;i<places.length;i++){
    const p=rider(map.spawn(i))
    const park=p.name==='Fountain Park'
    assert.ok(map.safe(p.x,p.z),p.name)
    assert.ok(Math.hypot(p.x-places[i][1],p.z-places[i][2])<14)
    for(let n=0;n<400;n++){
      stepBike(p,map,{gas:true,turn:0},1/120)
      assert.equal(map.surface(p.x,p.z),park?1:2,p.name)
    }
    assert.ok(p.distance>(park?25:35),p.name)
    assert.equal(p.bump,0)
  }
})
test('contact grid preserves every surface type at arbitrary cell boundaries',()=>{
  const rng=random(222)
  for(let i=0;i<450;i++){
    const x=Math.round(rng()*70-35)*20+rng()*.001,z=Math.round(rng()*60-30)*20-rng()*.001
    let expected=inParking(x,z)?2:Number(onCourt(x,z)||onPlaza(x,z))
    for(const s of map.segments){
      const d=nearest(s.a,s.b,x,z).d
      if(s.kind!=='path'&&d<s.width/2){expected=2;break}
      if(d<s.width/2+1.25)expected=Math.max(1,expected)
    }
    assert.equal(map.surface(x,z),expected)
  }
})
test('bike stops at walls, gate posts and the edge of the map',()=>{
  const p=rider({x:540,z:-276,yaw:0})
  p.speed=38
  advance(p,70,{gas:true},map)
  assert.ok(!map.building(p.x,p.z));assert.equal(p.speed,0)
  const q=rider({x:bounds[2]-2,z:0,yaw:Math.PI/2})
  q.speed=38
  advance(q,20,{gas:true},map)
  assert.ok(q.x<bounds[2]);assert.equal(q.speed,0)
  const testMap=makeLayout(read('campus.geojson'),read('inventory.json'))
  testMap.obstacle(20,20,.25)
  const r=rider({x:20,z:22,yaw:0})
  r.speed=35;advance(r,10,{gas:true},testMap)
  assert.equal(r.speed,0);assert.ok(r.bump>.5)
})
test('all six gears operate below the campus governor, braking and reverse still work',()=>{
  const p=rider(map.spawn(0)),gears=new Set()
  for(let i=0;i<2700;i++){
    advance(p,1,{gas:true});gears.add(p.gear)
    assert.ok(p.rpm>=1300&&p.rpm<8000)
    assert.ok(p.speed*3.6<=80)
  }
  assert.deepEqual([...gears],[1,2,3,4,5,6])
  assert.equal(p.speed*3.6,80)
  advance(p,650,{stop:true})
  assert.equal(p.speed,0)
  advance(p,40,{brake:true});assert.equal(p.speed,0)
  advance(p,180,{brake:true});assert.equal(p.speed,-1.75)
  advance(p,120,{});assert.equal(p.speed,0)
})
test('lean builds gradually, fast turns respect grip and grass slows the bike',()=>{
  const p=rider(map.spawn(0))
  p.speed=CAMPUS_KMH/3.6
  const yaw=p.yaw
  advance(p,1,{turn:1});assert.ok(p.lean<.01)
  advance(p,119,{turn:1});assert.ok(p.lean>.7&&p.lean<.84)
  assert.ok(p.yaw-yaw>.36&&p.yaw-yaw<.5)
  advance(p,240,{gas:true},{surface:()=>0,resolve(){}})
  assert.ok(p.speed<20&&p.lean<.01)
})
test('rear slip needs speed, steering and the drift control on asphalt',()=>{
  for(const [speed,turn,stop,surface] of [[4,1,true,2],[21,0,true,2],[20,1,false,2],[18,1,true,0],[18,1,true,1]]){
    const p=rider(map.spawn(0))
    p.speed=speed
    advance(p,56,{turn,stop},{...straight,surface:()=>surface})
    assert.equal(p.driftAngle,0)
  }
})
test('left and right slides build progressively, rotate continuously and recover grip',()=>{
  for(const turn of [-1,1]){
    const p=rider(map.spawn(0)),initial=p.yaw,input={turn,gas:true,stop:true}
    p.speed=80/3.6
    advance(p,10,input)
    assert.ok(Math.abs(p.driftAngle)<.045)
    advance(p,110,input)
    assert.ok(p.driftAngle*turn>.45&&p.rearSlip<.75)
    assert.ok(Math.abs(p.yaw-p.course)>.4)
    assert.ok(p.skid>.4)
    for(let n=0;n<1200;n++){
      advance(p,1,input)
      assert.ok(p.speed*3.6<=80&&p.speed>8)
    }
    assert.ok((p.course-initial)*turn>Math.PI*2)
    advance(p,180,{gas:true})
    assert.ok(Math.abs(p.yaw-p.course)<.005)
    assert.ok(p.skid<.01&&Math.abs(p.lean)<.01)
  }
})
test('backing off the throttle during a slide stops the bike without engaging reverse',()=>{
  const p=rider(map.spawn(0))
  p.speed=80/3.6
  advance(p,400,{turn:1,stop:true})
  assert.equal(p.speed,0)
  assert.equal(p.driftAngle,0)
  assert.ok(p.course-map.spawn(0).yaw>Math.PI/2)
})
test('the parking start has room for a full powered drift at 40 km/h',()=>{
  const p=rider(map.spawn(places.findIndex(q=>q[0]==='Parking')))
  const start=p.course
  advance(p,202,{gas:true},map)
  assert.ok(p.speed*3.6>38&&p.speed*3.6<44)
  for(let i=0;i<1300;i++){
    advance(p,1,{gas:true,stop:true,turn:-1},map)
    assert.ok(inParking(p.x,p.z))
    assert.equal(p.bump,0)
  }
  assert.ok(start-p.course>2*Math.PI)
})

test('mapped lots stay on their source polygons and preserve the practice lot',()=>{
  assert.equal(zones.length,39)
  assert.equal(lots.length,17)
  for(const lot of lots){
    for(const {center:[x,z]} of bays(lot)){
      assert.ok(contains(lot,x,z))
      assert.equal(map.surface(x,z),2)
    }
  }
  assert.equal(poi(13167501118).name,'HR CAFE')
  assert.equal(map.surface(court.x,court.z),1)
  assert.equal(map.surface(232,221),0)
})
test('the fountain and western pond stop the rider at the mapped waterline',()=>{
  for(const {x,z} of [fountain,zones.find(q=>q.id===1590616709)]){
    assert.ok(map.blocked(x,z))
    assert.ok(!map.safe(x,z))
    const p=rider({x:x-25,z,yaw:Math.PI/2})
    p.speed=21
    advance(p,320,{gas:true},map)
    assert.equal(p.speed,0)
    assert.ok(p.x<x-7)
  }
})
test('scenery keeps every start clear of parked cars, kiosk walls and park furniture',()=>{
  const layout=makeLayout(read('campus.geojson'),read('inventory.json'))
  // Skip the WebGL draw calls while keeping all generated collision volumes.
  const noop=()=>{},kit={box:noop,part:noop,pole:noop,label:noop}
  const ctx=new Proxy({},{get:()=>noop})
  const doc=globalThis.document
  try{
    globalThis.document={createElement:()=>({getContext:()=>ctx})}
    shops(layout,kit)
    landmarks(layout,kit,{hedge:0})
    for(const block of layout.buildings){
      if(block.name==='A2'||profile(block).pavilion)portal(layout,kit,{survey:{},hedge:0},block,{u:block.x,v:block.z,yaw:0,w:42})
    }
  }finally{
    if(doc===undefined)delete globalThis.document
    else globalThis.document=doc
  }
  vehicles(layout,kit,[])
  const {origin,yaw,widths,clock}=survey.shops
  assert.ok(layout.blocked(...clock))
  assert.ok(layout.blocked(595,-86))
  assert.ok(!layout.blocked(...survey.stations[73]))
  assert.ok(layout.blocked(...world(...survey.pitch,-.08,-53,3.66)))
  let u=0
  for(const w of widths){
    assert.ok(layout.blocked(...world(...origin,yaw,u+w/2,-.2)))
    u+=w
  }
  assert.ok(Math.hypot(layout.spawn(7).x-survey.stations[41][0],layout.spawn(7).z-survey.stations[41][1])<2)
  assert.ok(layout.solids.length>350)
  for(const [i,[name]] of places.entries()){
    const p=rider(layout.spawn(i))
    assert.ok(layout.safe(p.x,p.z),name)
    advance(p,400,{gas:true},layout)
    assert.equal(p.bump,0,name)
    assert.ok(p.distance>(name==='Fountain Park'?25:35),name)
  }
})
