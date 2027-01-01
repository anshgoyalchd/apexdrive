import test from 'node:test'
import assert from 'node:assert/strict'
import {Car} from './physics.js'

function drive(p,seconds,input={}){
  for(let n=0;n<Math.round(seconds*120);n++)p.step(1/120,input)
}
function rolling(gear=2,u=16){
  const p=new Car()
  p.forward=p.speed=u
  p.vz=-u
  p.box.gear=gear
  p.box.rpm=p.box.matchRPM(u)
  return p
}

test('neutral and a depressed clutch isolate the engine from the wheels',()=>{
  const p=new Car()
  assert.equal(p.gear,0)
  assert.equal(p.rpm,900)
  drive(p,.25,{gas:true})
  assert.ok(p.rpm>3000)
  assert.equal(p.speed,0)
  assert.match(p.box.select(1,0,0),/clutch/)
  assert.equal(p.gear,0)
  p.box.select(1,0,1)
  drive(p,1,{clutch:1,gas:true})
  assert.equal(p.gear,1)
  assert.equal(p.speed,0)
  assert.ok(p.rpm>=7300 && p.rpm<7800)
  drive(p,5,{clutch:1})
  assert.ok(Math.abs(p.rpm-900)<1)
})

test('a partial pedal lets the car crawl, dumping the clutch stalls it',()=>{
  const gentle=new Car(), abrupt=new Car()
  for(const p of [gentle,abrupt])p.box.select(1,0,1)
  drive(gentle,1,{clutch:.48})
  assert.ok(gentle.forward>.3 && gentle.forward<2)
  assert.ok(gentle.rpm>gentle.box.matchRPM(gentle.forward))
  drive(gentle,2,{clutch:.48})
  drive(gentle,1)
  assert.ok(gentle.box.running && gentle.forward>2)
  drive(abrupt,2)
  assert.equal(abrupt.rpm,0)
  assert.equal(abrupt.speed,0)
  assert.match(abrupt.box.start(),/clutch/)
  assert.ok(!abrupt.box.running)
  abrupt.box.start(1)
  drive(abrupt,2,{gas:true})
  assert.ok(abrupt.box.running && abrupt.forward>6)
})

test('all five gears lock to road speed and hold until the driver shifts',()=>{
  const p=new Car()
  let last=Infinity
  for(let gear=1;gear<=5;gear++){
    p.box.select(gear,p.forward,1)
    assert.equal(p.gear,0)
    assert.equal(p.box.pending,gear)
    drive(p,.28,{clutch:1})
    assert.equal(p.gear,gear)
    drive(p,1.5,{gas:true})
    assert.ok(p.box.running && p.box.clutch===0)
    for(let n=0;n<3600 && p.rpm<6600;n++)p.step(1/120,{gas:true})
    assert.ok(p.rpm>=6600)
    assert.ok(Math.abs(p.rpm-p.box.matchRPM(p.forward))<15)
    assert.ok(p.rpm/p.forward<last)
    last=p.rpm/p.forward
    drive(p,2,{gas:true})
    assert.equal(p.gear,gear)
    assert.ok(p.rpm<7800)
  }
  assert.ok(p.speed>70)
})

test('the synchronizer takes longer with a larger shaft mismatch',()=>{
  const near=rolling(4,18), far=rolling(4,18)
  near.box.select(3,18,1)
  far.box.select(1,18,1)
  for(const p of [near,far])drive(p,.12,{clutch:1})
  assert.equal(near.gear,3)
  assert.equal(far.gear,0)
  drive(far,.2,{clutch:1})
  assert.equal(far.gear,1)
  assert.ok(far.box.shaft-far.rpm>3500)
})

test('blipping on a downshift reduces clutch drag on re-engagement',()=>{
  const loss=blip=>{
    const p=rolling()
    p.box.select(1,p.forward,1)
    drive(p,.28,{clutch:1})
    drive(p,.18,{clutch:1,gas:blip})
    const speed=p.forward
    drive(p,.25)
    return speed-p.forward
  }
  assert.ok(loss(true)<loss(false)*.55)
})

test('neutral coasts, lower gears give stronger engine braking',()=>{
  const low=rolling(1),high=rolling(3),neutral=rolling()
  neutral.box.select(0,neutral.forward,1)
  for(const p of [low,high,neutral])drive(p,1)
  assert.ok(low.speed<high.speed && high.speed<neutral.speed)
  assert.equal(neutral.gear,0)
})

test('reverse requires a stop and S always brakes in manual mode',()=>{
  const p=rolling(3,27)
  assert.match(p.box.select(-1,p.forward,1),/Stop/)
  assert.match(p.box.select(1,p.forward,1),/too high/)
  assert.equal(p.gear,3)
  drive(p,4,{clutch:1,back:true})
  assert.equal(p.forward,0)
  assert.ok(p.box.running)
  assert.equal(p.gear,3)
  p.box.select(-1,0,1)
  drive(p,2,{gas:true})
  assert.equal(p.gear,-1)
  assert.ok(p.forward< -5)
  assert.match(p.box.select(1,p.forward,1),/Stop/)
  drive(p,2,{back:true})
  assert.equal(p.speed,0)
  assert.equal(p.rpm,0)
  p.box.select(0,0,1)
  p.box.start()
  assert.equal(p.rpm,900)
})

test('a clutch-in throttle blip under braking does not accelerate the car',()=>{
  const p=rolling()
  drive(p,.2,{clutch:1,back:true})
  const speed=p.speed,rpm=p.rpm
  drive(p,.15,{clutch:1,gas:true,back:true})
  assert.ok(p.rpm>rpm+1000)
  assert.ok(p.speed<speed-1)
})

test('manual drift power drops when the clutch is depressed',()=>{
  const p=rolling(1)
  p.collideBlocks=()=>{}
  drive(p,.3,{hand:true,turn:1})
  drive(p,1,{gas:true,turn:1})
  assert.ok(p.wheelspin>.85 && p.driftAngle>.35)
  drive(p,.6,{gas:true,turn:1,clutch:1})
  assert.ok(p.wheelspin<.05 && p.drift<.15)
})

test('changing mode during a shift clears pending gears and retains road speed',()=>{
  const p=rolling(4,40)
  p.box.select(5,p.forward,1)
  p.box.setManual(false,p.forward)
  assert.equal(p.box.pending,null)
  assert.equal(p.gear,4)
  drive(p,.3,{gas:true})
  p.box.setManual(true,p.forward)
  drive(p,.5)
  assert.ok(p.speed>39 && p.box.running)
  assert.equal(p.gear,4)
})

test('dumping the clutch at idle lurches then stops promptly in first and reverse',()=>{
  for(const gear of [1,-1]){
    const p=new Car()
    p.box.select(gear,0,1)
    let peak=0,rock=0,stall,stop
    for(let i=0;i<180;i++){
      drive(p,1/120)
      assert.ok(p.forward*gear>=0)
      peak=Math.max(peak,gear*p.forward)
      if(!p.box.running){
        stall??=i
        rock=Math.max(rock,-gear*p.box.rock)
        if(!p.speed)stop??=i
      }
    }
    assert.ok(peak>.45 && peak<1)
    assert.ok(rock>.6 && stop-stall<30)
    assert.equal(p.speed,0)
    assert.ok(Math.abs(p.box.rock)<.01)
  }
})

test('a tall gear stalls a launch that works smoothly in first',()=>{
  for(const gear of [1,4,5]){
    const p=new Car()
    p.box.select(gear,0,1)
    let rock=0
    for(let i=0;i<240;i++){
      drive(p,1/120,{gas:true})
      rock=Math.max(rock,Math.abs(p.box.rock))
    }
    if(gear===1)assert.ok(p.box.running && p.forward>6 && rock<.01)
    else assert.ok(!p.box.running && !p.speed && rock>.6)
  }
})

test('a missed shift interrupts power then recovers without changing gear or stopping',()=>{
  const p=rolling(2,26)
  assert.match(p.box.select(3,p.forward),/Missed shift/)
  drive(p,.075,{gas:true})
  assert.ok(p.forward<25.9 && p.forward>25 && p.box.rock<-.25)
  assert.equal(p.gear,2)
  drive(p,.8,{gas:true})
  assert.ok(p.box.running && p.forward>26 && Math.abs(p.box.rock)<.01)
  assert.equal(p.box.grind,0)
  const parked=new Car()
  parked.box.select(1,0)
  drive(parked,.4,{gas:true})
  assert.equal(parked.speed,0)
})

test('releasing at mismatched RPM rocks in the direction of clutch torque',()=>{
  function reaction(rpm){
    const p=rolling(1,16)
    p.box.clutch=1
    p.box.rpm=rpm
    drive(p,.17)
    return p.box.rock
  }
  assert.ok(reaction(3300)<-.5)
  assert.ok(reaction(7500)>.3)
  assert.ok(Math.abs(reaction(5900))<.01)
})

test('a loaded engine bucks in fifth at low RPM and settles with the clutch down',()=>{
  const p=rolling(5,8)
  let pulls=0,sags=0
  for(let i=0;i<120;i++){
    const u=p.forward
    drive(p,1/120,{gas:true})
    const acceleration=120*(p.forward-u)
    if(acceleration>1)pulls++
    if(acceleration<-.6)sags++
  }
  assert.ok(pulls>12 && sags>12 && p.box.running)
  drive(p,.15,{gas:true,clutch:1})
  assert.equal(p.box.lug,0)
  assert.ok(Math.abs(p.box.rock)<.01)
})
