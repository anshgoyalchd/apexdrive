import {clamp} from '../physics.js'
import {within,world} from './sites.js'

// Shared by the two ramp meshes, wheel contact, steering and camera.
// Local +u at the north landing points out towards C Block.
export const landing=[199.3,309.46,-.1],floor=-4.17
export const north=(u,v)=>world(...landing,u,v)
const local=(x,z)=>within(x,z,...landing)
export const westWall=[north(-9.38,4.58),[187.1,325.7],[184.82,347.3],[185.03,354.95],[186.24,367]]
export const eastWall=[north(-1.02,4.58),[195.4,326.8],[193.04,347.45],[193.25,354.85],[194.46,367]]
export const ramps={north:[-.53,9.8],south:[371.86,382]}
export const starts=[
  ['Underpass N',...north(17,0),-Math.PI/2-landing[2]],
  ['Underpass S',191,390,0]
]

// Include a short run-out on each side so steering can follow the same
// line in either direction. Round off the right angle under the north stairs.
export const route=[north(17,0),north(9.8,0),north(-1.2,0)]
for(let i=1;i<=8;i++){
  const angle=Math.PI*i/16
  route.push(north(-1.2-4*Math.sin(angle),4-4*Math.cos(angle)))
}
westWall.forEach(([x,z],i)=>route.push([(x+eastWall[i][0])/2,(z+eastWall[i][1])/2]))
route.push([191,371.86],[191,382],[191,390])

function segments(points){
  const lines=[]
  let length=0
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z
    const len=Math.hypot(dx,dz)
    lines.push({x,z,tx:dx/len,tz:dz/len,len,start:length})
    length+=len
  }
  return lines
}
const path=segments(route)
const walls=[
  ...segments([north(10,-3.12),north(-.53,-3.12),north(-1.3,-4.5),north(-9.7,-4.5),
    north(-9.7,4.5),...westWall,[187.8,371.86],[187.8,382]]),
  ...segments([north(10,3.12),north(-.53,3.12),north(-1.56,4.04),...eastWall,[194.2,371.86],[194.2,382]])
]

function nearest(lines,x,z){
  let best=Infinity,line,t,dx,dz
  for(const s of lines){
    const u=x-s.x,v=z-s.z,d=clamp(u*s.tx+v*s.tz,0,s.len)
    const a=u-d*s.tx,b=v-d*s.tz,dist=a*a+b*b
    if(dist<best){best=dist;line=s;t=d;dx=a;dz=b}
  }
  return {line,t,dx,dz,distance:Math.sqrt(best)}
}

function slope(u,[a,b]){
  return u>=b?0:floor*Math.min((b-u)/(b-a),1)
}
// Only sample on the lower level. At the same X,Z there may be a road.
export function passageHeight(x,z){
  if(z>367)return slope(z,ramps.south)
  if(z<316){
    const [u,v]=local(x,z)
    if(v<4.7)return slope(u,ramps.north)
  }
  return floor
}

export function approach(x,z){
  if(x<185||x>220||z<304||z>392)return 0
  if(z>=382&&Math.abs(x-191)<3.2)return clamp((392-z)/7,0,1)
  const [u,v]=local(x,z)
  return u>=9.8&&Math.abs(v)<3.12?clamp((19.8-u)/7,0,1):0
}

// Leave the open stairwells and the bike's run-out clear of street furniture.
export function inRamp(x,z){
  if(x<185||x>220||z<302||z>393)return false
  if(z>=366.5)return Math.abs(x-191)<5.3
  const [u,v]=local(x,z)
  return u>=-10.2&&u<=20&&Math.abs(v)<5
}

export function passageCameraBlocked(x,z){
  return nearest(walls,x,z).distance<.39
}

export function wheelPose(p){
  if(!p.passage&&!approach(p.x,p.z)){
    p.y=p.pitch=p.rearHeight=0
    return
  }
  const fx=.74*Math.sin(p.yaw),fz=-.74*Math.cos(p.yaw)
  const front=passageHeight(p.x+fx,p.z+fz),rear=passageHeight(p.x-fx,p.z-fz)
  p.y=(front+rear)*.5
  p.rearHeight=rear
  p.pitch=Math.atan2(front-rear,1.48)
}

// Only the two lips change the rider's level. In particular the diagonal
// road crossing the tunnel must never send a surface rider underground.
export function resolvePassage(p){
  if(!p.passage&&(p.x<187||p.x>211||p.z<304||p.z>382))return false
  const [u,v]=local(p.x,p.z)
  if(!p.passage){
    const northGate=u<=9.8&&u>=9.5&&Math.abs(v)<3.12
    const southGate=p.z>=381.7&&p.z<=382&&Math.abs(p.x-191)<3.2
    if(!northGate&&!southGate)return false
    p.passage=true
  }
  if((u>9.8&&Math.abs(v)<4)||p.z>382){
    p.passage=false
    return false
  }
  const {dx,dz,distance,line}=nearest(walls,p.x,p.z)
  if(distance<.72&&distance>0){
    const nx=dx/distance,nz=dz/distance
    p.x+=nx*(.72-distance);p.z+=nz*(.72-distance)
    const inward=(p.vx||0)*nx+(p.vz||0)*nz
    if(inward<0){
      p.bump=Math.max(p.bump,Math.min(.6,-inward/12))
      p.speed*=Math.abs(Math.sin(p.course)*line.tx-Math.cos(p.course)*line.tz)
      if(Math.abs(p.speed)<.1)p.speed=0
      p.vx=Math.sin(p.course)*p.speed;p.vz=-Math.cos(p.course)*p.speed
    }
  }
  return true
}

// A short look-ahead lets a rider hold throttle through the blind turn.
// Manual steering always takes priority. Cap corner speed from the radius
// and available lateral grip, then allow acceleration in the straight.
export function passageGuide(p){
  const {line,t}=nearest(path,p.x,p.z)
  const along=line.start+t
  const dir=Math.sin(p.course)*line.tx-Math.cos(p.course)*line.tz>=0?1:-1
  const aim=along+dir*clamp(3.15+Math.abs(p.speed)*.16,3.15,5)
  const s=path.find(s=>s.start+s.len>=aim)||path.at(-1)
  const a=s.x+s.tx*(aim-s.start)-p.x,b=s.z+s.tz*(aim-s.start)-p.z
  const curve=2*(a*Math.cos(p.course)+b*Math.sin(p.course))/Math.max(1,a*a+b*b)
  const bendStart=path[2].start,bendEnd=path[10].start
  const gap=dir>0?bendStart-along:along-bendEnd
  const turnLimit=Math.sqrt(5.1**2+14*Math.max(0,gap-1.5))
  const clear=dir>0?along>bendEnd:along<bendStart
  const maxSpeed=along<bendEnd+1||p.z>367?7.1:10.5
  return {curve,maxSpeed:clear?maxSpeed:Math.min(maxSpeed,turnLimit)}
}
