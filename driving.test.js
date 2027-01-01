import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Car,advanceTraffic,slideTraffic} from './physics.js'
import {bodyDamage,trafficDamage} from './damage.js'
import {rearCamera,parkingGuides,impactShake} from './camera.js'

function run(p,seconds,input){
  for(let i=0;i<seconds*120;i++)p.step(1/120,input)
}

test('disabling damage repairs panels and keeps collision response without wrecking',()=>{
  const p=new Car()
  p.vz=-16
  p.impact(0,1,.03)
  assert.ok(p.damage>0 && p.dents.size>0)
  p.setDamageEnabled(false)
  p.vz=-65
  p.impact(0,1,.1)
  assert.ok(p.collision.energy>650000 && p.speed===0)
  assert.equal(p.crushEnergy,0)
  assert.equal(p.damage,0)
  assert.equal(p.dents.size,0)
  p.setDamageEnabled(true)
  p.vz=-65
  p.impact(0,1,.1)
  assert.equal(p.damage,1)
})

function push(manual,sideways,blocked=false){
  const p=new Car(2,-40,0,manual)
  const t={x:2,dx:sideways?1:0,dz:sideways?0:-1,hw:sideways?2.21:.94,hl:sideways?.94:2.21,
    vx:0,vz:0,v:0,pushX:0,pushZ:0}
  const start=t.z=p.z-2.28-t.hl
  t.lane=t.x*t.dz-t.z*t.dx
  const cars=[t]
  if(blocked)cars.push({...t,z:start-2*t.hl-.3})
  if(manual)p.box.select(1,0,1)
  for(let i=0;i<480;i++){
    p.step(1/120,{gas:true,clutch:i<18?1:0})
    advanceTraffic(t,1/120,cars)
    p.collideTraffic(t)
    if(i<24)assert.equal(t.z,start)
    assert.ok(p.z-t.z>=2.28+t.hl-1e-6)
  }
  assert.ok(p.pushLoad>.9 && p.wheelspin>.3 && p.box.running && p.damage===0)
  const distance=start-t.z
  if(!manual){
    for(let i=0;i<300;i++){
      p.step(1/120,{back:true})
      advanceTraffic(t,1/120,cars)
      p.collideTraffic(t)
    }
    assert.ok(p.gear===-1 && p.pushLoad===0 && p.z-t.z>2.28+t.hl+1)
  }
  return distance
}

test('a sustained push moves a braked car gradually and sideways pushes take more effort',()=>{
  for(const manual of [true,false]){
    const straight=push(manual,false),sideways=push(manual,true)
    assert.ok(straight>1.5 && straight<4)
    assert.ok(sideways>.7 && sideways<straight*.8)
  }
})

test('a pushed car cannot pass through a stopped queue',()=>{
  assert.ok(push(false,false,true)<=.301)
})

function rearEnd(kmh,offset=0,enabled=true){
  const p=new Car(offset,-30,0,false)
  p.setDamageEnabled(enabled)
  p.vz=-kmh/3.6
  const t={x:0,z:-34.4,dx:0,dz:-1,v:10,vx:0,vz:-10,yaw:0,spin:0,damage:0,crushEnergy:0}
  p.collideTraffic(t)
  return {p,t}
}

test('traffic spins in opposite directions for left and right hits and slides to rest',()=>{
  for(const kmh of [150,200,240]){
    const a=rearEnd(kmh,.55),b=rearEnd(kmh,-.55)
    assert.ok(a.t.sliding && a.t.spin<0 && a.t.spin===-b.t.spin)
    assert.ok(a.t.damage>0 && a.t.damage===b.t.damage)
    assert.ok(a.p.speed>kmh/3.6*.4 && a.t.vz< -20)
    for(let i=0;i<1200 && a.t.sliding;i++)slideTraffic(a.t,1/120,[a.t],true)
    assert.ok(a.t.z< -55 && Math.abs(a.t.yaw)>.3)
    assert.ok(!a.t.sliding && a.t.spin===0 && a.t.vz===0)
  }
})

test('impact energy and contact location determine traffic damage, independently of the push',()=>{
  const slow=rearEnd(90).t,fast=rearEnd(200).t,offset=rearEnd(200,.7).t
  assert.ok(fast.damage>slow.damage && fast.damage>offset.damage)
  const dent=[...offset.dents.values()][0]
  assert.ok(dent.zone==='rear' && dent.x>.6 && dent.back<0)
  const off=rearEnd(200,.7,false)
  assert.ok(off.p.damage===0 && off.t.damage===0)
  assert.equal(off.t.spin,offset.spin)
  assert.equal(off.t.vz,offset.vz)
})

test('rotated traffic can take a side hit and transfer momentum to a second vehicle',()=>{
  const p=new Car(1,-30)
  p.vz=-42
  const side={x:0,z:-33,dx:1,dz:0,v:0,vx:0,vz:0,yaw:Math.PI/2}
  p.collideTraffic(side)
  assert.equal([...side.dents.values()][0].zone,'right')
  assert.ok(side.spin<0 && side.vz<0)
  const t=rearEnd(150).t
  const ahead={...t,z:t.z-6,damage:0,dents:null,crushEnergy:0,sliding:false,vz:0}
  for(let i=0;i<20 && !ahead.sliding;i++)slideTraffic(t,1/120,[t,ahead],true)
  assert.ok(ahead.sliding && ahead.vz< -5 && ahead.damage>0)
})

test('damage deforms just the struck traffic clone and recycling restores shared geometry',()=>{
  const source=new T.BoxGeometry(1.88,.7,4.44).translate(0,.62,0)
  source.setAttribute('color',new T.BufferAttribute(new Float32Array(source.attributes.position.count*3).fill(1),3))
  const model=new T.Group()
  model.add(new T.Mesh(source,new T.MeshBasicMaterial()))
  const copy=model.clone(),update=trafficDamage(copy)
  const t=rearEnd(190).t
  update(t)
  const damaged=copy.children[0].geometry
  assert.notEqual(damaged,source)
  assert.equal(model.children[0].geometry,source)
  const {position,color}=damaged.attributes
  let dent=false
  for(let i=0;i<position.count;i++){
    if(position.getZ(i)>1.6 && position.getZ(i)<2.05 && color.getX(i)<.55)dent=true
    if(position.getZ(i)<-2.2)assert.equal(color.getX(i),1)
  }
  assert.ok(dent)
  update({crushEnergy:0})
  assert.equal(copy.children[0].geometry,source)
})

test('damage responds to normal kinetic energy and ignores tangential speed',()=>{
  function strike(v,along=0){
    const p=new Car()
    p.vz=-v
    p.vx=along
    p.impact(0,1,.05,null,1.32)
    return p
  }
  const soft=strike(1),a=strike(10),b=strike(20),scrape=strike(10,32)
  assert.equal(soft.damage,0)
  assert.equal(a.damage,scrape.damage)
  assert.equal(b.collision.energy+1500,4*(a.collision.energy+1500))
  assert.ok(b.damage>a.damage && b.collision.strength>a.collision.strength)
  assert.ok(b.collision.z< -2 && b.collision.back>0)
  const old=a.damage
  a.vz=-10
  a.impact(0,1,.05,null,1.32)
  assert.ok(a.damage>old && a.dents.size===1)
  assert.ok(a.damage<b.damage)
})

test('a real curb strike crushes the struck panel and repair restores its original geometry',()=>{
  const p=new Car(2,-40,Math.PI/2)
  p.vx=25
  run(p,.4,{})
  assert.ok(p.damage>.5)
  const group=new T.Group(),paint=new T.MeshBasicMaterial()
  const model=new T.Mesh(new T.BoxGeometry(2,.8,4.5,6,3,8),paint)
  model.position.y=.55
  group.add(model)
  const update=bodyDamage(group,paint)
  const position=model.geometry.attributes.position
  const original=position.array.slice()
  update(p)
  let crushed=0
  for(let i=0;i<position.count;i++){
    const z=original[i*3+2]
    if(z>2)assert.equal(position.getZ(i),z)
    if(z< -2 && position.getZ(i)-z>.1)crushed++
  }
  assert.ok(crushed>4)
  update(new Car())
  assert.deepEqual(position.array,original)
})

test('traffic uses relative speed and damage reduces drive force',()=>{
  const damaged=new Car(2,-19,0,false),fresh=new Car(2,-19,0,false)
  damaged.vz=-32
  damaged.collideTraffic({x:2,z:-23,hw:.94,hl:2.21,vx:0,vz:0})
  assert.ok(damaged.damage>0 && damaged.damage<1)
  fresh.vz=damaged.vz
  for(const p of [damaged,fresh])run(p,2,{gas:true})
  assert.ok(damaged.forward<fresh.forward-1)
  const moving=new Car(2,-19)
  moving.vz=-25
  moving.collideTraffic({x:2,z:-23,hw:.94,hl:2.21,vx:0,vz:-25})
  assert.equal(moving.damage,0)
})

test('impact camera kicks in the direction of contact then settles',()=>{
  const p=new Car()
  p.vx=18
  p.impact(-1,0,.02,null,1.32)
  const early=new T.PerspectiveCamera(),late=early.clone()
  impactShake(early,p)
  assert.ok(early.position.x<-.06 && early.rotation.z<0)
  run(p,1.1,{})
  impactShake(late,p)
  assert.equal(late.position.length(),0)
})

test('reverse camera points behind at every heading and guides follow steering',()=>{
  const p=new Car(),camera=new T.PerspectiveCamera(),scene=new T.Scene()
  const guides=parkingGuides(scene)
  p.box.select(-1,0,1)
  run(p,.2,{clutch:1})
  for(const yaw of [0,1.3,-1,Math.PI]){
    p.yaw=yaw
    rearCamera(camera,p)
    const rear=new T.Vector3(-Math.sin(yaw),0,Math.cos(yaw))
    assert.ok(camera.getWorldDirection(new T.Vector3()).dot(rear)>.94)
  }
  const group=scene.children[0]
  function guideX(steer){
    p.steer=steer
    guides(p)
    return group.children.at(-1).geometry.attributes.position.getX(0)
  }
  assert.ok(guideX(.25)>guideX(0) && guideX(-.25)<guideX(0))
  assert.ok(group.visible)
  p.box.select(0,0,1)
  guides(p)
  assert.ok(!group.visible)
})

test('overhead reverse view frames the vehicle and curved guides at every heading',()=>{
  const p=new Car(14,-83)
  p.box.gear=-1
  const camera=new T.PerspectiveCamera(58,1,.065,1200)
  const scene=new T.Scene(),guides=parkingGuides(scene)
  for(const aspect of [16/9,1,9/19.5])for(const yaw of [0,1.7,-.65,Math.PI]){
    p.yaw=yaw
    camera.aspect=aspect
    rearCamera(camera,p,true)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const visible=point=>{
      const q=point.project(camera)
      assert.ok(Math.abs(q.x)<1 && Math.abs(q.y)<1 && Math.abs(q.z)<1)
    }
    for(const steer of [-.66,0,.66]){
      p.steer=steer
      guides(p)
      scene.updateMatrixWorld()
      const group=scene.children[0]
      for(const x of [-1,1])for(const z of [-2.33,2.33])for(const y of [0,1.4]){
        visible(group.localToWorld(new T.Vector3(x,y,z)))
      }
      for(const strip of group.children){
        const points=strip.geometry.attributes.position
        for(let i=0;i<points.count;i++)visible(strip.localToWorld(new T.Vector3().fromBufferAttribute(points,i)))
      }
    }
    rearCamera(camera,p)
    assert.ok(camera.position.y<1 && camera.fov>=82)
  }
})

test('tight slow turns stay quiet, hard fast turns skid, releasing catches the slide',()=>{
  function corner(speed,turn){
    const p=new Car(0,0,0,false)
    p.collideBlocks=()=>{}
    p.vz=-speed
    p.box.gear=speed>25 ? 3 : 1
    run(p,.85,{turn})
    return p
  }
  const slow=corner(4,1),hard=corner(34,1),gentle=corner(34,.4)
  assert.ok(slow.steer>.6 && slow.skid===0)
  assert.ok(hard.skid>.75 && hard.rearSlip>.095 && hard.drift===0)
  assert.ok(gentle.skid<.05 && hard.speed<gentle.speed)
  run(hard,.9,{})
  assert.ok(hard.skid<.02 && Math.abs(hard.driftAngle)<.01)
})
