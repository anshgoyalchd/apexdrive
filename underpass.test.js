import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeLayout,places} from './campus/layout.js'
import {starts,floor,north,passageHeight} from './campus/passage.js'
import {underpass} from './campus/underpass.js'
import {security} from './campus/security.js'
import {rider,stepBike} from './campus/ride.js'

const read=file=>JSON.parse(readFileSync(new URL('./campus/'+file,import.meta.url)))
const map=makeLayout(read('campus.geojson'),read('inventory.json'))
security({add(){}},map,{box(){},part(){},label(){}})
underpass(map,{box(){},label(){}},{elevations:{}})
const step=(p,input={gas:true})=>stepBike(p,map,{turn:0,...input},1/120)
const start=side=>rider(map.spawn(places.length+side))

for(const [i,[name]] of starts.entries()){
  test(name+' reaches the opposite side at different entry speeds and offsets',()=>{
    for(const speed of [0,12,80/3.6])for(const offset of [-1.8,0,1.8]){
      const p=start(i)
      p.x+=Math.cos(p.yaw)*offset
      p.z+=Math.sin(p.yaw)*offset
      p.speed=speed
      let bottom=false,up=false,down=false
      for(let j=0;j<2100;j++){
        const last=p.y
        step(p)
        assert.ok(Math.abs(p.y-last)<.09,'no step at the lip')
        assert.equal(p.bump,0)
        if(p.pitch<-.25)down=true
        if(p.pitch>.25)up=true
        if(p.passage&&p.y===floor&&p.z>330&&p.z<350)bottom=true
        if(bottom&&!p.passage)break
      }
      assert.ok(down&&bottom&&up)
      assert.equal(p.passage,false)
      for(let n=0;n<64;n++)step(p)
      const [x,z]=i?north(13.5,0):[191,386]
      assert.ok(Math.hypot(p.x-x,p.z-z)<2)
      assert.equal(p.y,0)
      assert.equal(p.bump,0)
    }
  })

  test(name+' allows braking on the ramp and reversing back outside',()=>{
    const p=start(i)
    for(let t=0;t<300&&!p.passage;t++)step(p)
    assert.equal(p.passage,true)
    for(let t=0;t<220;t++)step(p,{stop:true})
    assert.ok(p.y<0&&p.y>floor)
    assert.equal(p.speed,0)
    for(let t=0;t<1000;t++)step(p,{brake:true})
    assert.equal(p.passage,false)
    assert.equal(p.y,0)
    assert.ok(p.speed<0)
  })
}

test('the overhead street and the tunnel have independent collisions',()=>{
  const p=rider({x:183,z:322,yaw:3*Math.PI/4})
  let crossed=false
  for(let n=0;n<330;n++){
    step(p)
    if(Math.abs(p.x-191)<.5){
      assert.equal(passageHeight(p.x,p.z),floor)
      crossed=true
    }
    assert.equal(p.passage,false)
    assert.equal(p.bump,0)
    assert.equal(p.y,0)
  }
  assert.ok(crossed)
  const q=rider({x:190,z:337,yaw:Math.PI/2})
  q.passage=true
  for(let n=0;n<180;n++)step(q,{gas:true,turn:.01})
  assert.ok(q.x>191&&q.x<194)
  assert.equal(q.y,floor)
  assert.equal(q.passage,true)
})
