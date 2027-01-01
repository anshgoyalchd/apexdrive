import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene,PerspectiveCamera} from 'three'
import {gate,gateYaw,makeLayout} from './campus/layout.js'
import {within} from './campus/sites.js'
import {inRamp} from './campus/passage.js'
import {rider,stepBike,CAMPUS_KMH} from './campus/ride.js'
import {security} from './campus/security.js'
import {advancePerson,population} from './campus/pedestrians.js'
import {walkingNetwork} from './campus/walkways.js'
import {campusPeople} from './campus/people.js'

const read=file=>JSON.parse(readFileSync(new URL('./campus/'+file,import.meta.url)))
const map=makeLayout(read('campus.geojson'),read('inventory.json'))
const scene=new Scene()
const update=security(scene,map,{box(){},part(){},label(){}})
const arms=scene.children.filter(mesh=>mesh.isGroup)
const network=walkingNetwork(map)
const crowd=population(map,network)
const away=rider({x:0,z:0,yaw:0})

test('approaching either side of either lane raises only that arm and clears the bike at speed',()=>{
  assert.equal(arms.length,2)
  for(const side of [-1,1])for(const dir of [-1,1])for(const speed of [0,CAMPUS_KMH/3.6]){
    update(away,2)
    const [x,z]=gate(side*5.45,dir*30-7.35)
    const p=rider({x,z,yaw:gateYaw+(dir===1?Math.PI:0)})
    p.speed=speed
    const arm=arms[side===1?1:0],other=arms[side===1?0:1]
    let crossed=false,raised=false
    for(let i=0;i<720;i++){
      stepBike(p,map,{gas:true,turn:0},1/120)
      update(p,1/120)
      const [,v]=within(p.x,p.z,...gate(0,-7.35),-gateYaw)
      assert.equal(p.bump,0)
      assert.ok(Math.abs(other.rotation.z)<.001)
      if(Math.abs(v)<6){
        assert.ok(Math.abs(arm.rotation.z)>1.4)
        raised=true
      }
      if(v*dir>30){crossed=true;break}
    }
    assert.ok(raised&&crossed)
    update(away,2)
    assert.ok(Math.abs(arm.rotation.z)<.001)
  }
})

test('boards stop a bike while barricades and students leave both underpass mouths open',()=>{
  const [x,z]=gate(-1.94,-12.6)
  const p=rider({x,z,yaw:gateYaw})
  p.speed=6
  map.resolve(p)
  assert.ok(p.bump>0)
  assert.ok(map.solids.every(o=>!inRamp(o.x,o.z)))
  for(const a of crowd)assert.ok(!inRamp(a.x,a.z))
  for(const path of network.paths){
    if(path.height)continue
    const samples=Math.ceil(path.length*4)
    for(let i=0;i<=samples;i++){
      const u=path.length*i/samples
      const x=path.x+path.dx*u,z=path.z+path.dz*u
      assert.ok(map.walkable(x,z,path.crossing),'blocked route at '+x+', '+z)
    }
  }
})

test('students climb the steps, pass through the door, attend class and leave on a new trip',()=>{
  for(const name of ['A1','A2','B3','D1','Star Library']){
    const a=crowd.find(a=>a.state==='enter'&&a.path.name===name)
    assert.ok(a)
    const stairs=a.path
    let entered=-1,climbing=false,left=false
    for(let i=0;i<2200;i++){
      advancePerson(a,map,away,i/20,.05)
      if(a.path)assert.ok(a.u>=0&&a.u<=a.path.length)
      if(a.y>.65&&a.pace>0&&a.pace<1.2)climbing=true
      if(a.hidden){
        assert.equal(a.state,'class')
        assert.equal(a.y,stairs.tread(stairs.length))
        const dx=a.x-stairs.b.x,dz=a.z-stairs.b.z
        assert.ok(Math.abs(dx*stairs.dx+dz*stairs.dz)<.01)
        assert.ok(Math.abs(dx*stairs.dz-dz*stairs.dx-stairs.lane)<.01)
        if(entered<0)entered=i
      }
      if(a.state==='leave'){
        assert.ok(entered>=0&&i-entered>=18*20)
        assert.equal(a.direction,-1)
        left=true
      }
      if(left&&a.path!==stairs)break
    }
    assert.ok(climbing&&left&&a.path&&a.path!==stairs)
  }
})

test('the crossing marshal signals while a student waits for a gap, crosses and continues',()=>{
  const guard=crowd.find(a=>a.crossing&&a.crossing.length<15)
  const path=guard.crossing
  const a=crowd.find(a=>a.path===path)
  const p=rider({x:a.x+path.dz*9,z:a.z-path.dx*9,yaw:0})
  Object.assign(p,{speed:10,vx:-path.dz*10,vz:path.dx*10})
  a.wait=0
  const kerb=a.u
  advancePerson(a,map,p,0,.1)
  assert.equal(a.state,'yield')
  assert.equal(a.u,kerb)
  for(let i=0;i<10;i++)advancePerson(a,map,away,i*.1,.1)
  assert.equal(a.state,'cross')
  advancePerson(guard,map,p,1,.3)
  assert.equal(guard.state,'stop')
  assert.equal(guard.signal,1)
  for(let i=0;i<120&&a.path===path;i++)advancePerson(a,map,away,1+i*.1,.1)
  assert.ok(a.path&&a.path!==path)
  assert.ok(!path.traffic.has(a))
  guard.brief=0
  advancePerson(guard,map,p,16,.5)
  assert.equal(guard.signal,0)
  assert.equal(guard.state,'wave')
  assert.ok(guard.wave>.9)
})

test('student trips continue past junctions and a shop visit ends with a new route',()=>{
  const walkers=crowd.filter(a=>a.state==='walk'&&a.route.length>=5).slice(0,25)
  const shoppers=crowd.filter(a=>a.state==='order')
  assert.ok(walkers.length===25&&shoppers.length>0)
  for(const a of [...walkers,...shoppers]){
    const visited=new Set()
    const {x,z}=a
    let distance=0
    for(let i=0;i<600;i++){
      const last=a.path
      advancePerson(a,map,away,i/10,.1)
      distance=Math.max(distance,Math.hypot(a.x-x,a.z-z))
      if(a.path)visited.add(a.path)
      if(last&&last!==a.path)assert.ok(!last.traffic.has(a))
      if(visited.size>=5&&distance>14)break
    }
    assert.ok(visited.size>=2&&distance>5)
    if(walkers.includes(a))assert.ok(visited.size>=5)
  }
})

test('guards patrol, acknowledge nearby riders and ignore the lower level',()=>{
  const guard={...crowd.find(a=>a.kind==='guard')}
  const {x,z}=guard
  for(let i=0;i<150&&Math.hypot(guard.x-x,guard.z-z)<.5;i++)advancePerson(guard,map,away,i*.1,.1)
  assert.equal(guard.state,'patrol')
  assert.ok(Math.hypot(guard.x-x,guard.z-z)>=.5)
  const p=rider({x:guard.x+2,z:guard.z,yaw:0})
  advancePerson(guard,map,p,1,.5)
  assert.ok(guard.wave>.9)
  p.passage=true
  advancePerson(guard,map,p,2,.5)
  assert.ok(guard.wave<.1)
  const a={...crowd.find(a=>a.state==='walk'&&a.path.length>3)}
  const feet=a.u
  Object.assign(p,{passage:false,x:a.x+1.5,z:a.z,speed:6,vx:-6,vz:0})
  advancePerson(a,map,p,3,.1)
  assert.equal(a.u,feet)
  advancePerson(a,map,away,4,.1)
  assert.notEqual(a.u,feet)
})

test('crowd meshes are reused and animated within each quality budget',()=>{
  const camera=new PerspectiveCamera(75,16/9,.05,300)
  const p=rider(map.spawn(0)),[x,z]=gate(0,0)
  camera.position.set(p.x,2,p.z)
  camera.lookAt(x,1,z)
  const people=campusPeople(new Scene(),map)
  const batches=[...people.group.children]
  for(const [id,max] of [['eco',24],['balanced',44],['high',60]]){
    const n=people.update(p,camera,{id},.1)
    assert.ok(n>=4&&n<=max)
    for(const mesh of batches){
      assert.ok(mesh.isInstancedMesh&&mesh.count<=mesh.instanceMatrix.count)
      assert.ok(mesh.instanceMatrix.array.subarray(0,16*mesh.count).every(Number.isFinite))
    }
    // Looking behind must not leave the shared pose inverted for the next student.
    const shirts=batches.find(b=>b.geometry.type==='LatheGeometry')
    for(let i=0;i<shirts.count;i++)assert.ok(shirts.instanceMatrix.array[16*i+5]>.7)
    const poses=batches[0].instanceMatrix.array.slice()
    people.update(p,camera,{id},.1)
    assert.ok(poses.some((v,i)=>v!==batches[0].instanceMatrix.array[i]))
    assert.ok(batches.every((mesh,i)=>mesh===people.group.children[i]))
  }
})
