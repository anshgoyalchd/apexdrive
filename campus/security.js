import * as T from 'three'
import {gate,gateYaw} from './layout.js'
import {local} from './architecture.js'
import {within} from './sites.js'
import {clamp} from '../physics.js'

const red=0xc7252b,white=0xf5f2e7,steel=0x343942
const wheel=new T.CylinderGeometry(1,1,1,10)
const coneBody=new T.CylinderGeometry(.021,.145,.68,14)
const stripe=new T.CylinderGeometry(.066,.094,.15,14)
const braces=[-.32,.32].map(v=>[v,new T.CylinderGeometry(.022,.022,.62,8).rotateX(-Math.atan2(v,.53))])

// 03f shows a pair of white checkpoint boards and 16b shows the tubular
// red and white mobile barriers beside the workshops.
function barricade(layout,kit,x,z,yaw,board=false){
  const {block,part,spot,label}=local(kit,x,z,yaw)
  const w=board?1.72:2.36
  for(const s of [-1,1]){
    const u=s*(w/2-.095)
    block(red,u,.16,0,.068,.074,.79)
    for(const [v,brace] of braces){
      part(wheel,steel,u,.071,v,.07,.048,.07,Math.PI/2)
      block(steel,u,.126,v,.047,.08,.05)
      part(brace,red,u,.42,v*.5,1,1,1)
    }
    for(const i of [0,1])block(i?white:red,u,.431+i*.517,0,.063,.52,.063)
    layout.obstacle(...spot(u,0),.32)
  }
  for(let i=0;i<2;i++)block(i?white:red,0,.24+i*.93,0,w,.066,.069)
  if(board){
    block(white,0,.712,0,w-.19,.845,.064)
    label('CU   SECURITY',0,.965,.037,w-.29,.217,'#fff','#9b1b29')
    label('SLOW',0,.652,.038,1.24,.35,'#273448','#fcf9ef')
    for(let i=-3;i<=3;i++)block(red,i*.208,.37,.04,.124,.085,.018,.37)
  }else{
    for(let i=-5;i<=5;i++)for(let j=0;j<2;j++)
      block(j?white:red,i*.175,.475+j*.46,0,.04,.46,.04)
  }
  for(let i=-1;i<=1;i++)layout.obstacle(...spot(i*w/4,0),.24)
}

// Open from either side. A raised arm stays up until the bike is clear.
export function gateLift(p,side,old,dt){
  const [u,back]=within(p.x,p.z,...gate(0,-7.35),-gateYaw)
  const distance=Math.abs(back)
  const incoming=side*u>-.3&&side*u<11
  const goal=incoming&&distance<Math.max(old>.1?24:20,Math.abs(p.speed)*1.55)?1:0
  if(incoming&&distance<5)return 1
  return clamp(old+clamp(goal-old,-.64*dt,1.18*dt),0,1)
}

export function security(scene,layout,kit){
  const cone=(x,z)=>{
    kit.box(0x352f31,x,.026,z,.37,.052,.37,-gateYaw)
    kit.part(coneBody,0xff481b,x,.392,z,1,1,1)
    kit.part(stripe,white,x,.42,z,1,1,1)
    layout.obstacle(x,z,.151)
  }
  const arms=[]
  for(const s of [-1,1]){
    const yaw=-gateYaw
    const {block,part}=local(kit,...gate(8.26*s,-7.35),yaw)
    block(steel,0,.096,0,.61,.192,.68)
    block(0xf9a124,0,.68,0,.49,1.03,.53)
    block(steel,0,1.15,0,.52,.33,.55)
    block(white,0,.69,.281,.35,.42,.028)
    part(wheel,steel,0,1.16,.29,.135,.28,.135,Math.PI/2)
    layout.obstacle(...gate(s*8.26,-7.35),.37)
    const pivot=new T.Group(),[x,z]=gate(s*8.26,-7.35)
    pivot.position.set(x,1.16,z);pivot.rotation.y=yaw
    const box=new T.BoxGeometry()
    const bar=(color,u,w,h,d)=>{
      const m=new T.Mesh(box,new T.MeshLambertMaterial({color}))
      m.position.set(-s*u,0,.448);m.scale.set(w,h,d);m.castShadow=true
      pivot.add(m)
    }
    bar(white,3.235,6.47,.134,.09)
    for(let j=0;j<9;j++)bar(red,.31+j*.754,.37,.139,.097)
    const lamp=new T.Mesh(new T.SphereGeometry(.099,10,6),new T.MeshBasicMaterial({color:red,toneMapped:false}))
    lamp.position.set(x,1.39,z)
    scene.add(pivot,lamp)
    arms.push({pivot,lamp,s,lift:0})
    for(const u of [1.94,8.22])barricade(layout,kit,...gate(s*u,u<3?-12.6:-11.7),yaw,true)
    for(const v of [-19,-16.1,-9.5,4.9,8.2,11.5])cone(...gate(s*1.39,v))
    for(const v of [-17.7,-14.6,17.6,20.1,22.6])cone(...gate(s*8.52,v))
  }
  // Keep the wheeled rails on the forecourt and parallel to the kerb.
  for(const [x,z,yaw] of [[214,58.1,-.054],[216.65,58.24,-.054],
    [240,59.64,-.052],[242.64,59.78,-.052],[435.5,6.86,-.063],
    [438.15,7.03,-.063],[215,305.6,-.1],[199.7,390.9,0]]){
    const road=layout.closest(x,z,true)
    if(layout.safe(x,z)&&road.d>road.width/2+1.25)barricade(layout,kit,x,z,yaw)
  }
  return (p,dt)=>{
    let changed=false
    for(const arm of arms){
      const {pivot,lamp,s,lift}=arm
      arm.lift=gateLift(p,s,lift,dt)
      changed||=lift!==arm.lift
      const t=arm.lift
      pivot.rotation.z=-s*t*t*(3-2*t)*1.46
      lamp.material.color.setHex(t>.75?0x41ff93:0xff2c17)
    }
    return changed
  }
}
