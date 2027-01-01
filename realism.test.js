import test from 'node:test'
import assert from 'node:assert/strict'
import {Car} from './physics.js'
import {rider,stepBike} from './campus/ride.js'
import {profiles,FrameBudget} from './quality.js'

const dt=1/120
function stopBike(v,grade,wet=0){
  const p=rider({x:0,z:0,yaw:0})
  p.speed=v/3.6;p.wet=wet
  const layout={surface:()=>grade,resolve(){}}
  for(let i=0;i<1200&&p.speed>.08;i++)stepBike(p,layout,{turn:0,brake:true},dt)
  assert.ok(p.speed<=.08&&Math.abs(p.dive)<.07)
  return p.distance
}
for(const speed of [40,60,80])test('braking by surface at '+speed+' km/h',()=>{
  const dry=stopBike(speed,2)
  assert.ok(dry<stopBike(speed,2,1))
  assert.ok(dry<stopBike(speed,1)&&stopBike(speed,1)<stopBike(speed,0))
})
test('wet city roads reduce available braking force',()=>{
  function stop(wet){
    const p=new Car(2,0,0,false)
    p.wet=wet;p.forward=p.speed=200/3.6;p.vz=-p.speed
    p.box.gear=4;p.box.rpm=p.box.matchRPM(p.forward)
    for(let i=0;i<1200&&p.speed>.08;i++)p.step(dt,{back:true})
    assert.ok(p.speed<=.08)
    return -p.z
  }
  assert.ok(stop(1)>stop(0)*1.05)
})
test('one initialization stall does not permanently lower resolution',()=>{
  for(const profile of profiles){
    const b=new FrameBudget(profile)
    for(let i=0;i<profile.fps*3;i++)b.sample(i===15?.75:1/profile.fps)
    assert.equal(b.scale,1)
  }
})
