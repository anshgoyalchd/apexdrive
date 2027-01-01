import test from 'node:test'
import assert from 'node:assert/strict'
import {autoTier,powerHint,profiles,pixelRatio,FrameBudget} from './quality.js'
import {graphicsContext,canvasOptions} from './graphics.js'

test('avoid duplicate canvas MSAA when the effects target handles AA',()=>{
  const profile={aa:'On',effects:'Full'}
  assert.equal(canvasOptions(profile,false).antialias,false)
  assert.equal(canvasOptions({...profile,effects:'Off'},true).antialias,true)
  assert.equal(canvasOptions({...profile,effects:'Off',automatic:true},true).antialias,false)
})

test('automatic startup delegates GPU choice and respects constrained devices',()=>{
  const capable={cores:12,memory:8,textureLimit:16384,hdr:true}
  assert.equal(powerHint('auto'),'default')
  assert.equal(powerHint('eco'),'low-power')
  assert.equal(powerHint('high'),'high-performance')
  assert.equal(autoTier(capable),'balanced')
  assert.equal(autoTier({...capable,memory:undefined}),'balanced')
  for(const limit of [{cores:4},{memory:2},{textureLimit:4096},{hdr:false},{fallback:true}]){
    assert.equal(autoTier({...capable,...limit}),'eco')
  }
})

test('WebGL requests retry without MSAA only if the preferred context fails',()=>{
  for(const success of [1,2,3]){
    const attempts=[],gl={}
    const canvas={getContext(type,options){
      assert.equal(type,'webgl2')
      attempts.push(options)
      return attempts.length===success?gl:null
    }}
    const get=()=>graphicsContext(canvas,{antialias:true,powerPreference:'default'})
    if(success===3)assert.throws(get,/WebGL 2/)
    else assert.deepEqual(get(),{gl,fallback:success===2})
    assert.equal(attempts.length,Math.min(success,2))
    assert.equal(attempts[0].failIfMajorPerformanceCaveat,true)
    if(success>1)assert.equal(attempts[1].antialias,false)
  }
})

test('Auto throttles only after sustained overload, preserving the selected preset',()=>{
  const profile={...profiles[0],automatic:true}
  const b=new FrameBudget(profile)
  b.sample(.5)
  for(let i=0;i<200;i++)b.sample(1/60)
  assert.equal(b.cap,60)
  assert.equal(b.scale,1)
  for(let i=0;i<220;i++)b.sample(1/30)
  assert.equal(b.cap,30)
  b.reset()
  for(let i=0;i<250;i++)b.sample(1/12)
  assert.equal(b.cap,20)
  assert.equal(b.scale,.55)
  assert.equal(profile.fps,60)
  let count=0
  for(let i=0;i<600;i++)if(b.due(i*1000/60,true))count++
  assert.equal(count,200)
})

test('extreme aspect ratios stay within device buffer dimensions',()=>{
  const p={...profiles[4],bufferLimit:4096}
  for(const [w,h] of [[13000,350],[350,13000]]){
    const r=pixelRatio(p,w,h,2,1)
    assert.ok(Math.max(w,h)*r<=4096)
  }
})
