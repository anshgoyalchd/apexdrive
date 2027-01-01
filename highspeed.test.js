import test from 'node:test'
import assert from 'node:assert/strict'
import {Car,BLOCK} from './physics.js'
import {EngineVoice} from './sound.js'

const dt=1/120
function rolling(kmh,gear,manual){
  const p=new Car(0,-30,0,manual)
  p.speed=p.forward=kmh/3.6
  p.vz=-p.speed
  p.box.gear=gear
  p.box.rpm=p.box.matchRPM(p.forward)
  return p
}

test('full throttle from 150 through 240 cuts the intake on both upshifts, then blips on kickdown',()=>{
  const p=rolling(150,3,false),voice=new EngineVoice()
  let prev,peak=0,shifts=[],dips=0
  for(let n=0;n<1800;n++){
    const t=n*dt,gas=t<11.5 || t>=13.1
    const wasShifting=p.box.shift
    p.step(dt,{gas,back:t>=11.9 && !gas})
    const tone=voice.update(p,gas,t)
    peak=Math.max(peak,p.speed*3.6)
    if(!wasShifting && p.box.shift && t<11.5){
      assert.ok(tone.intake<prev.intake*.4)
      dips++
    }
    if(tone.shift){
      shifts.push(tone.shift)
      if(tone.shift<0)assert.ok(tone.intake>.9 && p.rpm>5100)
      else assert.ok(p.rpm<5800 && tone.intake>prev.intake*3)
    }
    assert.ok(tone.cycle===p.rpm/120 && Number.isFinite(tone.cutoff))
    prev=tone
  }
  assert.ok(peak>=240)
  assert.equal(dips,2)
  assert.deepEqual(shifts,[1,1,-1])
})

for(const [kmh,gear] of [[150,3],[200,4],[240,5]]){
  test('holding the handbrake turns down either cross street at '+kmh+' km/h',()=>{
    for(const manual of [true,false])for(const side of [-1,1])for(const release of [85,95]){
      const p=rolling(kmh,gear,manual)
      p.x=2
      p.z=-BLOCK+({150:38,200:53,240:62})[kmh]
      let peak=0
      for(let i=0;i<360;i++){
        const hold=p.turnAngle*side<release*Math.PI/180
        p.step(dt,{gas:true,hand:hold,turn:hold?side:0})
        assert.equal(p.hit,0)
        peak=Math.max(peak,p.driftAngle*side)
      }
      assert.ok(peak>.69 && p.x*side>65)
      assert.ok(Math.abs(p.z+BLOCK)<6 && Math.abs(side*p.yaw-Math.PI/2)<.03)
      assert.ok(Math.abs(p.driftAngle)<.01 && p.exitGrip===0)
    }
  })

  test('held slides keep rotating past a half-turn in open space at '+kmh+' km/h',()=>{
    const p=rolling(kmh,gear,false)
    p.collideBlocks=()=>{}
    for(let i=0;i<300;i++){
      p.step(dt,{hand:true,turn:-1})
      if(i===47)assert.ok(-p.turnAngle<.38)
      if(i===95)assert.ok(-p.turnAngle<1.25 && -p.turnAngle>.8)
      if(i>150 && i<235)assert.ok(p.driftAngle<-.93 && p.rearSlip>.9)
    }
    assert.ok(p.turnAngle< -Math.PI && p.speed>15)
  })

  if(gear<5)test('manual engine load, upshift and downshift at '+kmh+' km/h',()=>{
    const p=rolling(kmh,gear,true),voice=new EngineVoice()
    const loaded=voice.update(p,true,0),lift=voice.update(p,false,.01)
    assert.ok(lift.lift && loaded.intake>lift.intake*2 && loaded.cutoff>lift.cutoff)
    const shifts=[]
    for(let i=0;i<192;i++){
      if(i===0 || i===96)assert.equal(p.box.select(i?gear:gear+1,p.forward,1),undefined)
      p.step(dt,{clutch:i%96<24?1:0})
      if(i%4)continue // 30 fps audio control rate
      const tone=voice.update(p,false,.02+i*dt)
      if(tone.shift)shifts.push(tone.shift)
      if(i===92)assert.ok(tone.cycle<loaded.cycle*.8)
    }
    assert.deepEqual(shifts,[1,-1])
    assert.ok(p.rpm>6000 && p.rpm<7600)
  })

  test('short slides clear the curbs in both directions at '+kmh+' km/h',()=>{
    for(const side of [1,-1])for(const manual of [true,false]){
      const p=rolling(kmh,gear,manual)
      let peak=0
      for(let n=0;n<180;n++){
        p.step(dt,{gas:true,hand:n<19,turn:n<54?side:n<84?-side:0})
        peak=Math.max(peak,side*p.driftAngle)
        assert.ok(p.hit===0 && p.forward>0 && p.rpm<7700)
        if(n===83)assert.ok(Math.abs(p.driftAngle)<.065)
      }
      assert.ok(peak>.15 && peak<.32)
      assert.ok(Math.abs(p.driftAngle)<.01 && Math.abs(p.yawRate)<.01)
      assert.ok(side*p.x>2 && side*p.x<7 && p.speed*3.6>kmh*.94)
    }
  })

  test('sustained drift and recovery on open pavement at '+kmh+' km/h',()=>{
    for(const manual of [true,false]){
      const p=rolling(kmh,gear,manual)
      p.collideBlocks=()=>{}
      for(let n=0;n<360;n++){
        p.step(dt,{gas:n<240,hand:n<20,turn:n<240?1:0})
        if(n>=100 && n<240)assert.ok(p.driftAngle>.18 && p.driftAngle<.36)
        assert.ok(p.rpm<=7700 && p.forward>0 && Math.abs(p.yawRate)<1.1)
      }
      assert.ok(p.drift===0 && Math.abs(p.driftAngle)<.01)
      assert.ok(Math.abs(p.yawRate)<.02)
    }
  })
}
