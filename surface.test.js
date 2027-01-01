import test from 'node:test'
import assert from 'node:assert/strict'
import {noiseField,surfaces,relief} from './surface.js'
import {rider,stepBike} from './campus/ride.js'
import {MeshStandardMaterial,RepeatWrapping} from 'three'

test('noise stays deterministic and varies across seeds',()=>{
  const a=noiseField(42,64)
  assert.deepEqual(a,noiseField(42,64))
  assert.notDeepEqual(a,noiseField(43,64))
  assert.ok(a.every(v=>v>=0&&v<=1))
})
test('road detail is aligned across city recentering and stays below paint',()=>{
  const m=new MeshStandardMaterial()
  relief(m,896)
  assert.equal(m.roughnessMap.wrapS,RepeatWrapping)
  assert.equal(m.displacementMap,m.roughnessMap)
  assert.equal(m.roughnessMap.repeat.x*112/896,2)
  const data=m.displacementMap.image.data
  for(let j=0;j<data.length;j+=4)
    assert.ok(data[j]/255*m.displacementScale+m.displacementBias<=0)
  assert.notEqual(surfaces().flow,surfaces().packed)
})
test('wet rear tire breaks away further and recovers progressively',()=>{
  function slide(wet){
    const a=rider({x:0,z:0,yaw:0}),layout={surface:()=>2,resolve(){}}
    a.wet=wet;a.speed=21
    for(let i=0;i<60;i++)stepBike(a,layout,{gas:true,turn:1,stop:true},1/120)
    const peak=a.driftAngle
    for(let i=0;i<36;i++)stepBike(a,layout,{turn:0},1/120)
    assert.ok(a.driftAngle>0&&a.driftAngle<peak)
    return [peak,a.driftAngle/peak]
  }
  const dry=slide(0),wet=slide(1)
  assert.ok(wet[0]>dry[0]&&wet[1]>dry[1])
})
