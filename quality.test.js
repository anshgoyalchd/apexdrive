import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {FrameBudget,profiles,pixelRatio} from './quality.js'
import {packParts} from './batch.js'

test('driving and parked frame budgets hold on standard and high refresh displays',()=>{
  for(const profile of profiles){
    for(const hz of [60,90,120,144,165]){
      const budget=new FrameBudget(profile)
      for(const active of [true,false,true]){
        const expected=active?profile.fps:profile.idle
        let count=0
        for(let i=0;i<5*hz;i++){
          if(budget.due(i*1000/hz,active))count++
        }
        assert.ok(Math.abs(count-expected*5)<=1,profile.id+' @ '+hz+'Hz rendered '+count+' frames')
      }
    }
  }
})

test('waking from idle immediately allows a frame and avoids a backlog after pause',()=>{
  const budget=new FrameBudget(profiles[0])
  assert.ok(budget.due(100,false))
  assert.ok(!budget.due(110,false))
  assert.ok(budget.due(111,true))
  budget.reset()
  assert.ok(budget.due(30000,true))
  assert.ok(!budget.due(30002,true))
})

test('sustained slow frames lower resolution and sustained recovery raises it gradually',()=>{
  const budget=new FrameBudget(profiles[0])
  budget.sample(.12)
  assert.equal(budget.scale,1)
  for(let i=0;i<300;i++)budget.sample(1/25)
  assert.ok(Math.abs(budget.scale-.7)<1e-6)
  for(let i=0;i<660;i++)budget.sample(1/60)
  assert.ok(Math.abs(budget.scale-.75)<1e-6)
  for(let i=0;i<4000;i++)budget.sample(1/60)
  assert.equal(budget.scale,1)
})

test('pixel budgets constrain wide, portrait and high density displays',()=>{
  for(const p of profiles){
    for(const [w,h,dpr] of [[3840,2160,1],[480,1000,3],[1440,900,2]]){
      const r=pixelRatio(p,w,h,dpr,1)
      assert.ok(w*h*r*r<=p.pixels+1 && r<=dpr && r<=p.dpr)
    }
  }
})

test('packing preserves part positions, source geometry, colors and separate lights',()=>{
  const group=new T.Group(),geom=new T.BoxGeometry()
  const finish=new T.MeshStandardMaterial({vertexColors:true})
  const parts=[0xff0000,0x00ff00,0xffffff].map((color,i)=>{
    const part=new T.Mesh(geom,new T.MeshBasicMaterial({color}))
    part.position.x=i*4
    group.add(part)
    return part
  })
  packParts(group,()=>finish,parts[2])
  assert.equal(group.children.length,2)
  assert.ok(group.children.includes(parts[2]))
  const packed=group.children.find(m=>m.material===finish).geometry
  packed.computeBoundingBox()
  assert.equal(packed.boundingBox.max.x,4.5)
  assert.equal(packed.attributes.color.getX(0),1)
  assert.equal(packed.attributes.color.getY(36),1)
  geom.computeBoundingBox()
  assert.equal(geom.boundingBox.max.x,.5)
})
