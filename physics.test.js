import test from 'node:test'
import assert from 'node:assert/strict'
import {Car, BLOCK, grid, CURB, random, wrap} from './physics.js'

const autoCar=(x,z,yaw)=>new Car(x,z,yaw,false)

function run(p,seconds,controls) {
  for(let n=0;n<seconds*120;n++)p.step(1/120,{turn:0,...controls})
}
test('accelerates, shifts, brakes to a stop and then reverses',()=>{
  const p=autoCar()
  run(p,5,{gas:true})
  assert.ok(p.speed*3.6>96 && p.speed*3.6<104)
  assert.equal(p.gear,2)
  const z=p.z
  run(p,3,{back:true})
  assert.ok(z-p.z>29 && z-p.z<34)
  assert.equal(p.speed,0)
  assert.ok(p.gear>0)
  run(p,1.8,{back:true})
  assert.equal(p.gear,-1)
  assert.ok(p.forward<-5)
  run(p,2,{gas:true})
  assert.ok(p.forward>0)
})
test('turn direction is symmetric at an open junction',()=>{
  const r=autoCar(0,4),l=autoCar(0,4)
  run(r,1.7,{gas:true,turn:1})
  run(l,1.7,{gas:true,turn:-1})
  assert.ok(r.yaw>.65 && r.x>1)
  assert.equal(r.x,-l.x)
  assert.equal(r.z,l.z)
})
test('handbrake decelerates and breaks rear traction',()=>{
  const p=autoCar(0,9)
  p.vz=-14
  run(p,.7,{turn:1,hand:true})
  assert.ok(p.speed<13 && p.slip>.75 && p.yawRate>1)
})
test('high speed collision with a curb removes normal speed',()=>{
  const p=autoCar(2,-44,Math.PI/2)
  p.vx=76
  run(p,.1,{})
  assert.ok(p.hit>30)
  assert.equal(p.vx,0)
  assert.equal(p.speed,0)
  assert.ok(p.x+2.26<CURB)
  run(p,.6,{gas:true})
  assert.equal(p.speed,0)
  run(p,1.2,{back:true})
  assert.ok(p.vx < -2)
})
test('traffic impact uses relative velocity',()=>{
  const p=autoCar(2,-19)
  p.vz=-25
  const ai={x:2,z:-23,hw:.94,hl:2.21,vx:0,vz:-10}
  p.collideTraffic(ai)
  assert.ok(p.hit===15 && p.z>-19)
  assert.ok(p.speed>15 && p.speed<18 && ai.vz<p.vz)
  assert.ok(Math.abs(1480*(p.vz+25)+1550*(ai.vz+10))<1e-6)
  assert.equal(ai.spin,0)
})
test('oncoming traffic shares momentum with a stationary driver only once',()=>{
  const p=autoCar(2,-19)
  const ai={x:2,z:-23,hw:.94,hl:2.21,vx:0,vz:15,v:15}
  p.collideTraffic(ai)
  assert.equal(ai.v,0)
  assert.ok(p.vz>ai.vz && p.vz<9)
  assert.ok(Math.abs(1480*p.vz+1550*ai.vz-1550*15)<1e-6)
  assert.equal(p.hit,15)
  const z=p.z,damage=p.damage
  for(let n=0;n<120;n++)p.collideTraffic(ai)
  assert.ok(Math.abs(z-p.z)<1e-6)
  assert.equal(p.damage,damage)
})
test('a glancing curb impact scrubs speed but preserves travel along the road',()=>{
  const p=autoCar(9.5,-40)
  p.vx=6;p.vz=-24
  run(p,.05,{})
  assert.ok(Math.abs(p.vx)<.12)
  assert.ok(p.vz<-20 && p.vz>-24)
})
// Isolate the tire model from the grid so hitting a curb can't mask a spin.
function track(kmh){
  const p=autoCar(0,0)
  p.collideBlocks=()=>{}
  p.vz=-kmh/3.6
  p.box.gear=kmh<75?1:kmh<115?2:kmh<150?3:kmh<190?4:5
  return p
}
test('foot braking through a turn keeps the rear planted',()=>{
  for(const kmh of [60,80,100,150]){
    const p=track(kmh)
    for(let i=0;i<120;i++){
      p.step(1/120,{back:true,turn:1})
      assert.equal(p.drift,0)
      if(p.speed>8)assert.ok(Math.abs(wrap(p.yaw-Math.atan2(p.vx,-p.vz)))<.055)
    }
    const course=Math.atan2(p.vx,-p.vz)
    assert.ok(course>.5 && course<.85)
  }
})
test('a handbrake tap and throttle sustain controlled slides in either direction',()=>{
  for(const side of [-1,1]){
    const p=track(60)
    run(p,.30,{hand:true,turn:side})
    run(p,1.1,{gas:true,turn:side})
    assert.ok(p.wheelspin>.8 && p.handPressure===0)
    assert.ok(p.steer*side<-.1)
    for(let i=0;i<60;i++){
      p.step(1/120,{gas:true,turn:side})
      const actual=side*wrap(p.yaw-Math.atan2(p.vx,-p.vz))
      assert.ok(actual>.35 && actual<.68)
      assert.ok(Math.abs(actual-side*p.driftAngle)<1e-6)
      assert.ok(p.rearSlip>.3 && p.speed>11)
    }
    run(p,.4,{gas:true,turn:-side})
    assert.ok(Math.abs(p.driftAngle)<.23)
    run(p,.8,{gas:true})
    assert.ok(Math.abs(p.driftAngle)<.02 && p.drift===0)
    assert.ok(Math.abs(p.yawRate)<.05)
  }
})
test('lifting off restores grip and hard impacts cancel a drift',()=>{
  for(const impact of [true,false]){
    const p=track(65)
    run(p,.25,{hand:true,turn:1,back:true})
    run(p,1,{gas:true,turn:1})
    assert.ok(p.driftAngle>.3)
    if(impact){
      p.impact(-p.vx/p.speed,-p.vz/p.speed,.05)
      assert.equal(p.speed,0)
    } else {
      run(p,1.3,{})
      assert.ok(p.speed>8)
    }
    assert.equal(p.drift,0)
    assert.ok(Math.abs(p.driftAngle)<.02)
  }
})
test('a powered drift clears a street corner and exits facing down the road',()=>{
  const p=autoCar(2,-BLOCK+22)
  p.vz=-60/3.6
  for(let n=0;n<408;n++){
    p.step(1/120,{turn:n<240?1:n<288?-1:0,hand:n<36,gas:n>=36})
    assert.equal(p.hit,0)
    if(n===180)assert.ok(p.driftAngle>.35)
  }
  assert.ok(Math.abs(p.z+BLOCK)<6 && p.x>35)
  assert.ok(Math.abs(p.yaw-Math.PI/2)<.06 && p.speed>16)
})
test('light taps build less pressure and release smoothly',()=>{
  const tap=track(100), hold=track(100)
  run(tap,.1,{back:true})
  assert.ok(tap.brakePressure>.15 && tap.brakePressure<.4)
  const initial=tap.brakePressure
  run(tap,.05,{})
  assert.ok(tap.brakePressure>0 && tap.brakePressure<initial)
  run(tap,.15,{})
  run(hold,.3,{back:true})
  assert.equal(tap.brakePressure,0)
  assert.ok(hold.brakePressure>.95)
  assert.ok(tap.speed*3.6>96 && hold.speed*3.6<93)
  assert.ok(hold.pitch<-.02)
  run(hold,.7,{})
  assert.ok(Math.abs(hold.pitch)<.005)
})
test('a sustained brake builds force, then eases into a stable stop',()=>{
  const p=track(100)
  let initial,peak=0,crawl,stopped
  for(let n=0;n<360;n++){
    const v=n?p.speed:100/3.6
    p.step(1/120,{back:true})
    const decel=(v-p.speed)*120
    if(n===5)initial=decel
    if(v>1 && v<1.1)crawl=decel
    peak=Math.max(peak,decel)
    if(!p.speed && !stopped)stopped=n
    assert.ok(p.forward>=0)
  }
  assert.ok(initial>1 && initial<4)
  assert.ok(peak>13 && peak<16)
  assert.ok(crawl>2 && crawl<peak*.4)
  assert.ok(stopped>2.3*120 && stopped<2.9*120)
  assert.ok(Math.abs(p.pitch)<.002)
  assert.equal(p.speed,0)
})
test('steering stays responsive and settles under throttle, coasting and braking',()=>{
  for(const kmh of [55,80,100,135,180,240]){
    for(const mode of [{gas:true},{},{back:true}]){
      const p=track(kmh)
      let released
      for(let n=0;n<300;n++){
        p.step(1/120,{turn:n<120?1:0,gas:mode.gas,back:n<120 && mode.back})
        if(n===119) {
          released=p.yaw
          // Braking at lower entry speeds leaves less travel for the turn.
          const minShift=mode.back && kmh===55 ? 1 : kmh>=100 ? 3 : 1.5
          assert.ok(p.x>minShift && released>.45)
        }
        const slide=wrap(p.yaw-Math.atan2(p.vx,-p.vz))
        if(p.speed>.5)assert.ok(Math.abs(slide)<.15)
        assert.ok(Math.abs(p.yawRate)<1.1)
      }
      assert.ok(Math.abs(p.yaw-released)<.10)
      assert.ok(Math.abs(p.yawRate)<.01)
      assert.equal(p.steer,0)
    }
  }
})
test('both brakes stop in a straight line, even with the accelerator held',()=>{
  for(const kmh of [60,100,150,200]){
    for(const key of ['back','hand']){
      const p=track(kmh)
      const v=kmh/3.6
      let previous=v
      for(let n=0;n<600;n++){
        p.step(1/120,{[key]:true,gas:true})
        assert.ok(p.speed<=previous)
        previous=p.speed
      }
      assert.equal(p.speed,0)
      assert.equal(p.x,0)
      // Allow for pressure buildup and the low-speed taper, while bounding
      // full-stroke stopping distance for each input at each starting speed.
      const limits=key==='back' ? {60:14,100:33,150:68,200:112} :
        {60:15,100:37,150:78,200:130}
      assert.ok(p.distance<limits[kmh])
    }
  }
})
test('sustained high-speed steering changes the actual path and releases cleanly',()=>{
  for(const kmh of [100,150,200,240]){
    const p=track(kmh)
    run(p,1,{turn:1,gas:true})
    const course=Math.atan2(p.vx,-p.vz)
    assert.ok(course>.44 && course<.65)
    assert.ok(p.x>5.5)
    run(p,.6,{gas:true})
    assert.ok(Math.abs(p.yaw-course)<.10)
  }
})
test('braking into a 90-degree junction from 100 km/h clears both curbs',()=>{
  const p=autoCar(2,-BLOCK+28)
  p.vz=-100/3.6
  p.box.gear=2
  for(let n=0;n<400;n++){
    const back=n<130
    p.step(1/120,{turn:p.yaw<1.49?1:0,back,gas:!back})
    assert.equal(p.hit,0)
  }
  assert.ok(p.x>28 && Math.abs(p.z+BLOCK)<6)
  assert.ok(Math.abs(p.yaw-Math.PI/2)<.07)
})
test('brief high-speed taps allow small course corrections',()=>{
  const p=track(100)
  run(p,.15,{turn:1})
  run(p,1,{})
  assert.ok(p.yaw>.01 && p.yaw<.045)
  assert.ok(p.x>.2 && p.x<1)
})
test('a 40 km/h street corner can be taken without sliding into a curb',()=>{
  const p=autoCar(2,-100)
  p.vz=-40/3.6
  for(let n=0;n<420;n++){
    p.step(1/120,{turn:p.yaw<1.47?1:0,gas:p.yaw>1.33})
    assert.equal(p.hit,0)
  }
  assert.ok(p.x>30 && Math.abs(p.z+BLOCK)<5)
  assert.ok(Math.abs(p.yaw-Math.PI/2)<.06)
})
test('long drives remain stable across positive and negative grid boundaries',()=>{
  const p=autoCar(-BLOCK*1000+2,3000*BLOCK)
  run(p,600,{gas:true})
  assert.ok(p.distance>40000 && p.gear===5)
  assert.ok(p.speed<92 && p.speed>66)
  assert.equal(p.x-grid(p.x),2)
})
test('random controls cannot tunnel through blocks',()=>{
  const p=autoCar(),r=random(9384)
  for(let n=0;n<1800;n++){
    run(p,.12,{turn:Math.round(r()*2-1),gas:r()>.25,hand:r()>.9,back:r()<.1})
    assert.ok(Math.min(Math.abs(p.x-grid(p.x)),Math.abs(p.z-grid(p.z)))<CURB)
    assert.ok(Number.isFinite(p.rpm+p.yaw+p.speed))
  }
})
