import {clamp,random,wrap} from '../physics.js'
import {walkingNetwork,otherEnd} from './walkways.js'
import {advanceGuard,postGuards} from './guards.js'

// Find reachable destinations along the local footway network. Keep the
// shortest way to each, not just the first intersection in front of us.
function destinations(start){
  if(start.choices)return start.choices
  const first={node:start,d:0},queue=[first],best=new Map([[start,first]])
  for(let i=0;i<queue.length;i++){
    const at=queue[i]
    if(at!==best.get(at.node)||at!==first&&['counter','inside'].includes(at.node.type))continue
    for(const path of at.node.edges){
      const node=otherEnd(path,at.node),d=at.d+path.length+(path.crossing?3:0)
      if(d>230||d>=(best.get(node)?.d??Infinity)-.001)continue
      const option={node,d,path,prev:at,first:at.first||path}
      best.set(node,option)
      queue.push(option)
    }
  }
  best.delete(start)
  return start.choices=[...best.values()]
}

function plan(a,node){
  let choice,high=-1
  for(const option of destinations(node)){
    const {node:to,d,first}=option
    const inside=to.type==='inside',social=to.type==='meet'||to.type==='counter'
    // Go on through the junction instead of turning on the spot. Prefer
    // actual destinations and vary the route when leaving a class.
    if(to.type==='bend'||to.type==='kerb'||d<12&&!inside&&!social)continue
    let score=(inside?22:social?6:1)*Math.min(1,d/30)*Math.min(1,102/d)
    if(first===a.lastPath&&node.edges.length>1)score*=.002
    if(to===a.previous)score*=.01
    if(inside&&a.lastClass===to)score*=.003
    else if(inside&&a.lastClass)score*=3
    if(social&&(d>65||to.visitor&&to.visitor!==a))continue
    if(!inside&&!social){
      const incoming=otherEnd(option.path,to)
      if(!to.edges.some(path=>{
        const next=otherEnd(path,to)
        return (next.x-to.x)*(to.x-incoming.x)+(next.z-to.z)*(to.z-incoming.z)>=0
      }))score*=.04
    }
    score/=.01-Math.log(.0001+.9999*a.rand())
    if(score>high){choice=option;high=score}
  }
  if(!choice)return false
  a.goal=choice.node
  a.previous=node
  if(['meet','counter'].includes(a.goal.type))a.goal.visitor=a
  a.route=[]
  for(let step=choice;step.path;step=step.prev)a.route.push(step.path)
  a.hurry=a.rand()<(a.goal.type==='inside'?.52:.17)
  return true
}

function enter(a,node){
  const path=a.path=a.route.pop()
  a.direction=node===path.a?1:-1
  a.u=a.direction>0?0:path.length
  a.state=path.crossing?'look':path.height?(a.direction>0?'enter':'leave'):'walk'
  a.wait=path.crossing?.5+.85*a.rand():0
  a.hidden=false
  path.traffic.add(a)
}

// Keep a second student from settling at an occupied phone stop.
function occupiedStop(a){
  if(!a.space)return false
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const group=a.space.get(a.cell+i*4096+j)
    if(group)for(const b of group){
      if(b!==a&&!b.hidden&&!b.path&&Math.abs(b.y-a.y)<.34&&
        Math.hypot(b.x-a.x,b.z-a.z)<.68)return true
    }
  }
  return false
}

function arrive(a){
  const path=a.path,node=a.direction>0?path.b:path.a
  path.traffic.delete(a)
  a.lastPath=path
  if(a.route.length){enter(a,node);return}
  a.path=null
  a.at=node
  a.hidden=node.type==='inside'
  if(node.type==='path'&&occupiedStop(a)){
    a.state='continue'
    a.wait=0
    return
  }
  if(a.hidden)a.lastClass=node
  a.state=a.hidden?'class':node.type==='counter'?'order':node.type==='meet'?'chat':'pause'
  if(a.state==='pause'&&(node.edges.length<2||a.rand()<.16))a.state='phone'
  a.wait=a.hidden?18+54*a.rand():a.state==='pause'?.4+1.25*a.rand():7+15*a.rand()
}

export function population(layout,network=walkingNetwork(layout),seed=3917){
  const people=[],rand=random(seed),space=new Map()
  function create(kind,x,z,yaw){
    const id=people.length
    const a={space,id,x,z,y:0,yaw,kind,phase:rand()*6.28,pace:0,wave:0,side:0,wait:0,head:0,
      scale:kind==='guard'?1.02:.925+.17*rand(),speed:1.2+.41*rand(),sprint:2.7+.9*rand(),
      rand:random(Math.floor(rand()*4294967296)),route:[],hidden:false}
    people.push(a)
    return a
  }
  function begin(node,first=null,t=0){
    const a=create('student',node.x,node.z,0)
    if(first){
      const next=otherEnd(first,node)
      a.lastPath=first
      if(next.type!=='inside')plan(a,next)
      a.route.push(first)
    }else if(!plan(a,node)){
      people.pop()
      return
    }
    enter(a,node)
    const {path,direction}=a
    a.yaw=path.yaw+(direction===1?0:Math.PI)
    a.u+=direction*path.length*t
    a.x=path.x+path.dx*a.u;a.z=path.z+path.dz*a.u
    a.y=path.height?.(a.u)||0
    return a
  }
  // Start some visits already in progress before assigning the next queue.
  for(const node of network.nodes){
    if(['meet','counter'].includes(node.type)&&destinations(node).some(q=>q.d>15)){
      const a=create('student',node.x,node.z,node.face||0)
      a.state=node.type==='meet'?'chat':'order'
      a.at=node;node.visitor=a
      a.wait=4+rand()*17
    }
  }
  for(const path of network.doors){
    if(path.a.edges.length<2)continue
    begin(path.a,path,.25).hurry=true
    begin(path.b,path,.28)
    const attending=begin(path.a,path,1)
    arrive(attending)
    attending.wait=4+10*rand()
  }
  for(const path of network.stripes){
    if(path.a.edges.length<2||path.b.edges.length<2)continue
    const first=rand()<.5?path.a:path.b
    const a=begin(first,path)
    a.wait+=rand()*2
  }
  for(const node of network.nodes){
    if(node.type==='path'&&node.edges.length>=2&&rand()<.225)begin(node)
  }
  postGuards(layout,network,create)
  return people
}

// Closest distance between the bike's predicted travel and the pedestrian's
// time on the crossing. Ignore riders already going away or below the street.
export function crossingRisk(a,p,speed){
  if(p.passage)return false
  const {dx,dz,length}=a.path,x=p.x-a.x,z=p.z-a.z
  if(Math.abs(p.speed)<.35)return Math.hypot(x,z)<1.6
  const vx=p.vx-dx*speed*a.direction,vz=p.vz-dz*speed*a.direction
  const remaining=a.direction>0?length-a.u:a.u
  const t=clamp(-(x*vx+z*vz)/(vx*vx+vz*vz+.001),0,Math.min(3.5,remaining/speed))
  return Math.hypot(x+t*vx,z+t*vz)<2.45
}

// Maintain an incremental grid so far actors can tick less frequently.
function occupy(a){
  const i=Math.floor(a.x/2),j=Math.floor(a.z/2),key=i*4096+j
  if(a.cell===key)return
  if(a.cell!==undefined)a.space.get(a.cell).delete(a)
  let set=a.space.get(key)
  if(!set)a.space.set(key,set=new Set())
  set.add(a);a.cell=key
}
function stepAside(a,layout,p,dist){
  const {path,u}=a
  if(path.height)return 0
  if(dist<12){
    const dx=p.x-a.x,dz=p.z-a.z
    const t=clamp(-(dx*p.vx+dz*p.vz)/(p.speed*p.speed+.01),0,.95)
    const x=dx+p.vx*t,z=dz+p.vz*t
    if(Math.hypot(x,z)<1.95){
      const side=x*path.dz-z*path.dx>0?-1:1
      if(layout.walkable(path.x+path.dx*u+side*path.dz*1.08,
        path.z+path.dz*u-side*path.dx*1.08,path.crossing))return side*1.08
    }
  }
  if(a.space&&!path.crossing){
    const {dx,dz}=path
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const others=a.space.get(a.cell+i*4096+j)
      if(!others)continue
      for(const b of others){
        if(b===a||b.hidden||Math.abs(a.y-b.y)>.34||b.path===path)continue
        const rx=b.x-a.x,rz=b.z-a.z,forward=(rx*dx+rz*dz)*a.direction
        const offset=a.side+rx*dz-rz*dx
        if(forward<-.42||forward>1.58||Math.abs(offset)>.66)continue
        const sign=Math.abs(offset)<.09?a.direction:offset>0?-1:1
        for(const side of [sign*.74,-sign*.74]){
          if(Math.abs(side-offset)>.55&&layout.walkable(path.x+dx*u+side*dz,path.z+dz*u-side*dx))return side
        }
      }
    }
  }
  if(path.traffic.size>1)for(const b of path.traffic){
    if(a===b||Math.abs(u-b.u)>3.6)continue
    const side=a.direction!==b.direction?a.direction:a.id<b.id?1:-1
    for(const offset of [side*.37,-side*.74]){
      if(layout.walkable(path.x+path.dx*u+path.dz*offset,path.z+path.dz*u-path.dx*offset,path.crossing))return offset
    }
  }
  return 0
}

export function advancePerson(a,layout,p,time,dt){
  if(a.space)occupy(a)
  if(a.kind==='guard'){advanceGuard(a,p,time,dt);return}
  const ease=1-Math.exp(-dt*7)
  a.head*=1-ease
  a.phone=((a.phone||0)*(1-ease))+(a.state==='phone'?ease:0)
  if(!a.path){
    a.pace*=1-ease
    const node=a.at
    if(node.face!==undefined)a.yaw+=wrap(node.face+.14*Math.sin(time+a.id)-a.yaw)*ease
    if((a.wait-=dt)>0)return
    if(node.visitor===a)node.visitor=null
    if(!a.route.length&&!plan(a,node)){a.wait=4;return}
    if(a.state==='pause'&&a.route.at(-1)===a.lastPath&&!occupiedStop(a)){
      // At the end of an isolated footway, stop to check the phone
      // before heading back out to the next junction.
      a.state='phone';a.wait=7+11*a.rand()
      return
    }
    enter(a,node)
    if(node.type==='inside')a.yaw=a.path.yaw+Math.PI
  }
  const {path,direction}=a
  const d=p.passage?Infinity:Math.hypot(a.x-p.x,a.z-p.z)
  const target=path.yaw+(direction<0?Math.PI:0)
  const left=direction>0?path.length-a.u:a.u
  const crossing=path.crossing
  let speed=a.hurry?a.sprint:a.speed*(1+.21*(p.rain||0))
  let heading=target
  if(crossing){
    speed=Math.max(speed,1.55)
    const danger=d<80&&crossingRisk(a,p,speed)
    if(a.state!=='cross'){
      a.wait-=dt
      if(danger||a.wait>0){
        a.state=danger?'yield':'look'
        const glance=danger?wrap(Math.atan2(p.x-a.x,p.z-a.z)-target):Math.sin(time*4)*1.2
        heading+=glance*.39
        a.head=clamp(glance*.62,-.88,.88)
        if(danger)a.wait=Math.max(a.wait,.46)
        speed=0
      }else a.state='cross'
    }else if(danger)speed=a.sprint
  }
  if(path.height)speed=Math.min(speed,a.y>0?1.04:1.58)
  a.yaw+=wrap(heading-a.yaw)*ease
  speed*=Math.max(0,Math.cos(target-a.yaw))
  if(a.route.length===0&&!path.height)speed*=clamp(left*1.7,.25,1)
  if(!crossing&&!path.height&&d<1.85)speed=0
  const side=stepAside(a,layout,p,d)
  a.side+=(side-a.side)*ease
  if(!crossing&&!path.height&&Math.abs(side-a.side)>.35)speed*=.58
  if(!crossing&&!path.height&&speed>0)speed=Math.min(speed,a.pace+dt*(a.hurry?4.8:2.9))
  const travel=Math.min(left,speed*dt)
  a.u+=direction*travel
  a.pace+=((travel>0?speed:0)-a.pace)*ease
  a.phase+=travel*Math.PI/(a.scale*(.685+.325*clamp((a.pace-1.64)/1.28,0,1)))
  // Keep the walking lane consistent across adjoining edges. Give opposite
  // directions separate halves of the stair flight and the doorway.
  const lane=path.height?path.lane*Math.min(1,a.u/2.4):
    crossing?.34*Math.min(1,a.u,path.length-a.u):0
  const offset=direction*lane+a.side
  a.x=path.x+path.dx*a.u+path.dz*offset
  a.z=path.z+path.dz*a.u-path.dx*offset
  a.y=path.height?.(a.u)||0
  if(travel>=left)arrive(a)
}
