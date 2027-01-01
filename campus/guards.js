import {clamp,wrap} from '../physics.js'
import {gate,gateYaw} from './layout.js'
import {gateCrossing} from './walkways.js'

// A post can have multiple patrol points, but never send a guard across a
// live lane or through a booth. The crossing marshal stays by the kerb.
export function postGuards(layout,network,create){
  function post(home,yaw,stops=[],crossing=null){
    const beat=[home]
    for(const stop of stops){
      const [x,z]=home,dx=stop[0]-x,dz=stop[1]-z
      const count=Math.ceil(Math.hypot(dx,dz)/.33)
      let clear=true
      for(let i=1;i<=count;i++){
        if(!layout.walkable(x+dx*i/count,z+dz*i/count,true)){clear=false;break}
      }
      if(clear)beat.push(stop)
    }
    const guard=create('guard',...home,yaw)
    Object.assign(guard,{beat,postYaw:yaw,crossing,stop:0,hold:2+guard.rand()*8,
      state:'watch',signal:0,brief:0,seen:false})
  }
  for(const s of [-1,1]){
    post(gate(s*7.9,-5.86),-gateYaw+s*.3,[gate(s*8.05,-2.3)])
    post(gate(s*2.84,2.44),-gateYaw-s*.75,[gate(s*2.25,6.9),gate(s*2.36,10.35)])
  }
  for(const [x,z,heading] of [[217,59.5,3.1],[440.5,6.2,2.5],[213,305.5,1.3],
    [197,388,-2.1],[289,165,-1.62],[-180.4,-89.25,-2.1]]){
    if(layout.walkable(x,z))post([x,z],heading,[[x+3,z],[x-3,z],[x,z+3]])
  }
  for(const path of network.stripes){
    if(path.length>18){
      post(gate(-9.64,gateCrossing-2.1),-gateYaw+.5,[],path)
    }else if(Math.abs(path.x-452)<5||Math.abs(path.x-506)<5&&path.z< -250||
        Math.abs(path.x-305)<4&&path.z< -79){
      for(const side of [1,-1]){
        const x=path.a.x+side*path.dz*2.2,z=path.a.z-side*path.dx*2.2
        if(layout.walkable(x,z)){
          post([x,z],path.yaw,[],path)
          break
        }
      }
    }
  }
}

export function advanceGuard(a,p,time,dt){
  const dx=p.x-a.x,dz=p.z-a.z,d=p.passage?Infinity:Math.hypot(dx,dz)
  const approach=dx*p.vx+dz*p.vz<0
  let walking=false,waiting=false,occupied=false
  if(a.crossing)for(const person of a.crossing.traffic){
    if(person.state==='cross')occupied=true
    else waiting=true
  }
  if(d>19)a.seen=false
  if(d<13&&!a.seen){a.brief=2.5;a.seen=true}
  a.brief=Math.max(0,a.brief-dt)
  const look=d<15||approach&&d<30
  let heading=a.postYaw+.53*Math.sin(.62*time+a.id)
  const stop=occupied&&look
  // A rider may wait longer than the ordinary arrival greeting.
  if(a.state==='stop'&&look&&!occupied)a.brief=2.2
  if(look){
    a.state=stop?'stop':a.brief>0?'wave':'watch'
    heading=Math.atan2(dx,dz)
  }else if(occupied||waiting){
    a.state='direct'
    heading=a.crossing.yaw
  }else if(a.beat.length>1&&(a.hold-=dt)<=0){
    if(a.state!=='patrol'&&Math.hypot(a.x-a.beat[a.stop][0],a.z-a.beat[a.stop][1])<.08)
      a.stop=a.stop===0?1+Math.floor(a.rand()*(a.beat.length-1)):0
    const [x,z]=a.beat[a.stop],r=Math.hypot(x-a.x,z-a.z)
    if(r>.04){
      a.state='patrol'
      heading=Math.atan2(x-a.x,z-a.z)
      const step=Math.min(r,.98*dt*Math.max(0,Math.cos(heading-a.yaw)))
      a.x+=(x-a.x)*step/r;a.z+=(z-a.z)*step/r
      a.phase+=step*Math.PI/.635
      walking=step>0
    }else{
      a.state='watch'
      a.hold=3+a.rand()*10
    }
  }else a.state='watch'
  const ease=1-Math.exp(-dt*6)
  a.yaw+=wrap(heading-a.yaw)*ease
  a.pace+=((walking?.98:0)-a.pace)*ease
  a.wave+=((a.state==='wave'||a.state==='direct'?1:0)-a.wave)*ease
  a.signal=clamp(a.signal+(stop?5:-4)*dt,0,1)
}
