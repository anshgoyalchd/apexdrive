import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Car} from './physics.js'
import {BLAST,RESULT,RESTART,countdown,wreckEffects} from './wreck.js'

test('single severe and repeated moderate impacts both reach exactly 100% damage',()=>{
  for(const speed of [35,13]){
    const p=new Car()
    for(let i=0;i<8 && p.damage<1;i++){
      p.vz=-speed
      p.impact(0,1,.05,null,1.32)
      if(!i && speed<20)assert.ok(p.damage<1)
    }
    assert.equal(p.damage,1)
  }
})

test('countdown starts after the blast and gives 10 full seconds to restart',()=>{
  assert.ok(BLAST<RESULT)
  assert.equal(countdown(RESULT),10)
  assert.equal(countdown(RESULT+5.1),5)
  assert.equal(countdown(RESTART-.01),1)
  assert.equal(countdown(RESTART),0)
  assert.equal(RESTART-RESULT,10)
})

test('wreck particles stay within the shared buffer and clear after a restart',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),p=new Car()
  const fx=wreckEffects(scene),group=scene.children[0]
  const geo=group.children[0].geometry
  assert.equal(group.visible,false)
  for(const t of [.4,BLAST+.12,RESULT,7]){
    fx.update(p,t,camera)
    assert.ok(geo.instanceCount>0 && geo.instanceCount<=geo.attributes.offsetPos.count)
    assert.ok(geo.attributes.offsetPos.array.every(Number.isFinite))
    assert.ok(geo.attributes.sizeHeat.array.every(Number.isFinite))
  }
  fx.clear()
  assert.equal(group.visible,false)
})
