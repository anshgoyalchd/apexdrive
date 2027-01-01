import {BLOCK as S,advanceTraffic,slideTraffic,grid,random,clamp,wrap} from './physics.js'
import * as T from 'three'
import {commuter} from './car.js'
import {trafficDamage} from './damage.js'
export const signal=(time,horizontal)=>((time+(horizontal?12:0))%24)<10

export function traffic(scene){
  const rand=random(757)
  const colors=[0x849494,0x24415c,0xaf3922,0xeeeae0,0x48484b,0xafaba7,0x28272e,0xa7967f]
  const models=colors.map((color,i)=>commuter(color,i%3===0))
  const cars=Array.from({length:28},(_,i)=>{
    const model=models[i%models.length].clone()
    scene.add(model)
    const dx=[0,0,1,-1][i%4],dz=[-1,1,0,0][i%4]
    model.rotation.y=-Math.atan2(dx,-dz)
    return {model,dx,dz,updateDamage:trafficDamage(model),x:Infinity,z:Infinity,hw:dx?2.21:.94,hl:dx?.94:2.21,
      cruise:9+rand()*6,v:0,vx:0,vz:0}
  })
  // Two shared passes for nearby wheels and illuminated stop lamps.
  const spoke=new T.InstancedMesh(new T.BoxGeometry(.022,.38,.042),new T.MeshStandardMaterial({color:0xbac1ca,metalness:.66,roughness:.32}),cars.length*12)
  const brake=new T.InstancedMesh(new T.BoxGeometry(.42,.078,.019),new T.MeshBasicMaterial({color:0xff5940,toneMapped:false}),cars.length*2)
  const hub=new T.Object3D()
  for(const batch of [spoke,brake]){
    batch.frustumCulled=false;batch.count=0
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(batch)
  }
  function detail(p){
    spoke.count=brake.count=0
    for(const t of cars){
      if(!t.model.visible||t.damage>.45)continue
      const d=(t.x-p.x)**2+(t.z-p.z)**2
      if(d>80**2)continue
      t.model.updateMatrix()
      for(const side of [-1,1]){
        if(t.stopping||t.v<.3){
          hub.rotation.set(0,0,0);hub.position.set(side*.629,.771,2.244)
          hub.updateMatrix();brake.setMatrixAt(brake.count++,hub.matrix.premultiply(t.model.matrix))
        }
        if(d>37**2)continue
        for(const z of [-1.42,1.42])for(let j=0;j<3;j++){
          hub.position.set(side*.991,.33,z)
          hub.rotation.set(t.roll+j*Math.PI/3,0,0)
          hub.updateMatrix();spoke.setMatrixAt(spoke.count++,hub.matrix.premultiply(t.model.matrix))
        }
      }
    }
    spoke.instanceMatrix.needsUpdate=brake.instanceMatrix.needsUpdate=true
  }
  function spawn(t,p,initial){
    for(let n=0;n<18;n++){
      const lane=rand()>.36?6.35:2.12
      const street=rand()<.64?0:rand()>.5?S:-S
      const overtaking=p.vx*t.dx+p.vz*t.dz>t.cruise
      const d=initial?(rand()-.5)*302:(overtaking?1:-1)*(147+rand()*38)
      const x=t.dx?p.x+d*t.dx:grid(p.x)+street-lane*t.dz
      const z=t.dz?p.z+d*t.dz:grid(p.z)+street+lane*t.dx
      if(Math.hypot(x-p.x,z-p.z)<34 || cars.some(b=>b!==t && Math.hypot(x-b.x,z-b.z)<16))continue
      if(Math.abs((t.dx?x:z)-grid(t.dx?x:z))<16)continue
      Object.assign(t,{x,z,v:t.cruise,wait:0,pushX:0,pushZ:0,scrubPhase:0,displaced:false,lane:x*t.dz-z*t.dx,
        roll:0,stopping:false,damage:0,crushEnergy:0,dents:null,sliding:false,disabled:false,yaw:Math.atan2(t.dx,-t.dz),spin:0})
      return
    }
  }
  function step(p,dt,time,wreck=false) {
    const obstacles=[...cars,p]
    for(const t of cars){
      if(Math.max(Math.abs(t.x-p.x),Math.abs(t.z-p.z))>191)spawn(t,p,!Number.isFinite(t.x))
      if(!Number.isFinite(t.x)){t.model.visible=false;continue}
      t.model.visible=true
      if(t.sliding){
        slideTraffic(t,dt,cars,p.damageEnabled)
        continue
      }
      if(wreck)continue
      let gap=Infinity
      const along=t.x*t.dx+t.z*t.dz
      const next=Math.ceil((along+13.9)/S)*S-along
      if(!signal(time,!!t.dx) && next>=14.2)gap=next-14.2
      for(const b of obstacles){
        if(t===b)continue
        const dx=b.x-t.x,dz=b.z-t.z
        const d=dx*t.dx+dz*t.dz
        if(d>0 && Math.abs(dx*t.dz-dz*t.dx)<1.96)gap=Math.min(gap,d-5.4)
      }
      t.wait=Math.max(0,t.wait-dt)
      const target=t.wait>0 || t.disabled ? 0 : Math.min(t.cruise*(1-.19*(p.wet||0)),Math.sqrt(9*(1-.29*(p.wet||0))*Math.max(0,gap)))
      t.stopping=t.v-target>.4
      t.roll-=t.v*dt/.33
      t.v+=clamp(target-t.v,-6.6*dt,2.6*dt)
      if(t.v>0 && !t.disabled)t.yaw+=clamp(wrap(Math.atan2(t.dx,-t.dz)-t.yaw),-dt,dt)
      advanceTraffic(t,dt,cars)
    }
    for(const t of cars){
      if(!t.model.visible)continue
      if(!wreck)p.collideTraffic(t)
      if(!p.damageEnabled && t.crushEnergy){
        t.damage=t.crushEnergy=0
        t.dents=null
      }
      t.updateDamage(t)
      t.model.rotation.y=-t.yaw
      t.model.position.set(t.x,0,t.z)
    }
  }
  function reset(p) {
    for(const t of cars)t.x=t.z=Infinity
    step(p,0,0)
  }
  return {cars,step,reset,detail}
}
