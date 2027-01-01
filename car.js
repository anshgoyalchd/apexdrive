import * as T from 'three'
import {TIRE_RADIUS} from './drivetrain.js'
import {bodyDamage} from './damage.js'
import {packParts} from './batch.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

import {texture} from './texture.js'
export {texture}
export function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const m=new T.Mesh(geometry,material)
  m.position.set(x,y,z)
  parent.add(m)
  return m
}
const basic=color=>new T.MeshBasicMaterial({color})
const metal=(color,metalness=.4,roughness=.28)=>new T.MeshStandardMaterial({color,metalness,roughness})
const rubber=metal(0x101115,0,.84), trim=metal(0x10131a,.4,.28), steel=metal(0xc9caca,.85,.2)
const dark=basic(0x060609)
const boxGeo=new T.BoxGeometry()
function box(parent,mat,x,y,z,w,h,d,r=0) {
  const m=mesh(parent,r?new RoundedBoxGeometry(w,h,d,2,r):boxGeo,mat,x,y,z)
  if(!r) m.scale.set(w,h,d)
  return m
}
function tube(parent,mat,points,r) {
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return mesh(parent,new T.TubeGeometry(path,points.length*3,r,6,false),mat)
}
function skin(parent,rows,material) {
  const pos=[],index=[]
  const n=rows[0].length
  rows.forEach((row,i)=>row.forEach((p,j)=>{
    pos.push(...p)
    const k=i*n+j
    if(i*j)index.push(k-n-1,k-1,k,k-n-1,k,k-n)
  }))
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(index);geo.computeVertexNormals()
  material.side=T.DoubleSide
  return mesh(parent,geo,material)
}
const shadowMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(128,256,(ctx,w,h)=>{
  ctx.fillStyle='rgba(5,7,11,.68)';ctx.filter='blur(7px)';ctx.fillRect(13,18,w-26,h-36)
  ctx.fillStyle='rgba(0,1,4,.93)';ctx.filter='blur(3px)';ctx.fillRect(24,32,w-48,h-64)
  for(const x of [26,102])for(const y of [68,188]){
    ctx.beginPath();ctx.ellipse(x,y,11,18,0,0,2*Math.PI);ctx.fill()
  }
})})
export function shadow(group) {
  const m=mesh(group,new T.PlaneGeometry(3.05,5.8),shadowMat,0,.022,0)
  m.rotation.x=-Math.PI/2
}
const glowTex=texture(128,128,(ctx)=>{
  const grad=ctx.createRadialGradient(64,64,0,64,64,64)
  grad.addColorStop(0,'#fff');grad.addColorStop(.25,'#ffffff66');grad.addColorStop(1,'#ffffff00')
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
})
export function halo(parent,x,y,z,w,h,color,opacity) {
  const m=new T.Sprite(new T.SpriteMaterial({map:glowTex,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity}))
  m.position.set(x,y,z);m.scale.set(w,h,1);parent.add(m)
  return m.material
}

export function sportsCar() {
  const group=new T.Group(), body=new T.Group()
  group.add(body)
  shadow(group)
  const paint=new T.MeshPhysicalMaterial({color:0xff5006,metalness:.52,roughness:.195,clearcoat:1,clearcoatRoughness:.067})
  const glass=metal(0x101823,.65,.095)
  const led=basic(0xff1725), head=basic(0xfffaff)
  const wheels=[], glows=[]
  // Contours from front splitter to rear haunches. Width, belt and shoulder height vary along the body.
  const profile=[
    [-2.31,.74,.46,.42],[-2.24,.92,.55,.54],[-2.04,1.008,.69,.655],[-1.78,1.03,.815,.699],
    [-1.43,1.046,.865,.722],[-1.08,1.02,.845,.764],[-.76,.99,.797,.798],
    [-.16,.98,.75,.779],[.4,1.003,.79,.797],[.85,1.055,.886,.846],
    [1.27,1.074,.948,.884],[1.62,1.067,.952,.912],[1.93,1.048,.91,.907],
    [2.13,1.01,.89,.885],[2.23,.914,.86,.87]]
  const sections=profile.map(([z,w,h,t])=>{
    const dz=Math.min(Math.abs(z-1.34),Math.abs(z+1.37))
    const low=dz<.427 ? .35+Math.sqrt(.427**2-dz**2) : .18
    const half=[[w*.96,low],[w,Math.max(low,h-.185)],[w,h-.065],[w*.977,h-.009],[w*.905,h+.012],[w*.75,t+.01],[w*.48,t],[0,t+.015]]
    return [...half.map(([x,y])=>[-x,y,z]),...half.slice(0,-1).reverse().map(([x,y])=>[x,y,z])]
  })
  skin(body,sections,paint)
  box(body,trim,0,.235,0,1.72,.2,4.37,.07)
  box(body,paint,0,.39,-2.09,1.93,.39,.4,.14)
  box(body,trim,0,.198,-2.16,1.99,.09,.41,.04)
  box(body,dark,0,.35,-2.286,1.56,.21,.05,.025)
  // Curved panoramic glass with roof and pillars.
  const canopy=[[-1.05,.863,.78,.8],[-.89,.839,.788,.92],[-.36,.72,.80,1.235],[-.18,.698,.812,1.276],
    [.21,.703,.834,1.307],[.53,.713,.85,1.28],[.88,.756,.86,1.18],[1.41,.82,.881,.984],[1.59,.85,.89,.92]]
  skin(body,canopy.map(([z,w,b,t])=>[-1,-.89,-.8,-.72,-.46,0,.46,.72,.8,.89,1].map(k=>{
    const p=Math.abs(k)
    return [k*w,b+(t-b)*(1-p**9*.92-p*p*.08),z]
  })),glass)
  skin(body,canopy.slice(2,6).map(([z,w,b,t])=>[-.82,-.77,-.66,-.48,0,.48,.66,.77,.82].map(k=>[k*w,t+.012-(t-b)*(Math.abs(k)**9*.92+k*k*.08),z])),trim)
  for(const side of [-1,1]) {
    tube(body,paint,canopy.slice(0,6).map(([z,w,b,t])=>[side*w*.805,t-(t-b)*.18,z]),.035)
    skin(body,canopy.slice(5).map(([z,w,b,t])=>[[side*w*.74,t-.088*(t-b),z],[side*w*.81,t-.153*(t-b),z],[side*w*.99,b+.017,z],[side*.93,b,z]]),paint)
    box(body,trim,side*.99,.164,0,.1,.09,1.93,.036)
    tube(body,trim,[[side*.86,.84,-.59],[side*.984,.889,-.61],[side*1.079,.918,-.63]],.027)
    box(body,paint,side*1.09,.943,-.64,.267,.119,.185,.054)
    box(body,glass,side*1.09,.944,-.55,.216,.087,.024,.012)
    box(body,head,side*.737,.611,-2.139,.39,.039,.078,.019).rotation.y=-side*.34
    box(body,trim,side*.999,.674,.334,.038,.032,.193,.014)
    for(const z of [-1.37,1.34]) {
      const hub=new T.Group()
      group.add(hub);hub.position.set(side*.897,.352,z)
      const rim=new T.Group()
      hub.add(rim)
      const cylinder=(mat,r,depth,x)=>{
        const m=mesh(rim,new T.CylinderGeometry(r,r,depth,40),mat,x,0,0)
        m.rotation.z=Math.PI*.5
      }
      cylinder(rubber,.353,.294,0)
      cylinder(trim,.28,.301,0)
      cylinder(steel,.224,.014,side*.152)
      cylinder(trim,.082,.068,side*.15)
      mesh(rim,new T.TorusGeometry(.269,.012,6,48),steel,side*.154,0,0).rotation.y=Math.PI*.5
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5
        box(rim,trim,side*.17,.15*Math.cos(a),.15*Math.sin(a),.041,.245,.036).rotation.x=a+.14
      }
      packParts(rim)
      wheels.push({hub,rim,front:z<0})
    }
  }
  for(let i=0;i<4;i++)box(body,trim,0,1.119-.042*i,1.104+.118*i,1.118+i*.046,.029,.072,.012).rotation.x=.24
  // Recessed lamp panel, deck lip and finned rear aero.
  box(body,paint,0,.569,2.017,2.035,.538,.465,.158)
  const bumper=[[-1,.045],[-.955,.012],[-.91,0],[-.52,-.014],[-.36,0],[0,.012],[.36,0],[.52,-.014],[.91,0],[.955,.012],[1,.045]]
  skin(body,bumper.map(([x,inset])=>[
    [x,.636,2.236-inset],[x,.589,2.265-inset],[x*.987,.551,2.272-inset],
    [x*.97,.462,2.263-inset],[x*.948,.378,2.221-inset]]),paint)
  box(body,paint,0,.846,2.159,1.97,.103,.218,.044)
  box(body,trim,0,.912,2.141,2.005,.048,.188,.019).rotation.x=-.116
  for(const s of [-1,1]){
    box(body,trim,s*.965,.92,2.143,.066,.081,.227,.018).rotation.x=-.214
    box(body,trim,s*.71,.495,2.258,.451,.123,.056,.028).rotation.z=s*.064
    for(let i=0;i<4;i++) box(body,metal(0x27272a),s*(.584+.081*i),.496,2.29,.016,.112,.029).rotation.z=-s*.443
    box(body,led,s*.761,.579,2.279,.234,.013,.012)
  }
  box(body,trim,0,.724,2.199,1.97,.212,.137,.066)
  box(body,dark,0,.713,2.259,1.824,.151,.031,.015)
  box(body,trim,0,.284,2.113,1.967,.281,.303,.097)
  box(body,dark,0,.278,2.194,1.89,.222,.168,.076)
  box(body,trim,0,.157,2.135,1.987,.073,.367,.03)
  for(let i=-3;i<=3;i++)box(body,trim,i*.146,.207,2.255,.025,.166,.183,.01).rotation.x=-.32
  const badge=texture(768,96,ctx=>{
    ctx.fillStyle='white';ctx.font='bold 64px Arial';ctx.textAlign='center';ctx.fillText('V  E  L  O  C  E',384,69)
  })
  mesh(body,new T.PlaneGeometry(.531,.067),new T.MeshBasicMaterial({map:badge,transparent:true}),0,.704,2.278)
  for(const side of [-1,1]) {
    const strip=[[.316,.754,2.28],[.56,.757,2.28],[.843,.763,2.275],[.913,.754,2.252],[.888,.704,2.263],[.77,.693,2.28],[.584,.693,2.28]].map(([x,y,z])=>[x*side,y,z])
    tube(body,led,strip,.018)
    tube(body,basic(0xffbeb2),strip.map(([x,y,z])=>[x,y,z+.014]),.005)
    glows.push(halo(body,side*.69,.739,2.311,1.02,.31,0xff0a01,.54))
    for(const x of [.648,.825]){
      mesh(body,new T.CylinderGeometry(.079,.082,.201,24),steel,side*x,.286,2.232).rotation.x=Math.PI/2
      mesh(body,new T.CircleGeometry(.066,24),dark,side*x,.286,2.334)
    }
  }
  const centerLight=box(body,led,0,.871,2.273,.443,.021,.014)
  const plate=texture(384,112,(ctx,w,h)=>{
    const grad=ctx.createLinearGradient(0,0,0,h)
    grad.addColorStop(0,'#304058');grad.addColorStop(1,'#080e19')
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
    ctx.strokeStyle='#b4bcc5';ctx.lineWidth=5;ctx.strokeRect(3,3,w-6,h-6)
    ctx.fillStyle='#ffe39b';ctx.font='bold 83px Arial';ctx.textAlign='center';ctx.fillText('APEX',w/2,87)
    for(const x of [24,w-24]){ctx.beginPath();ctx.arc(x,h/2,6,0,Math.PI*2);ctx.fill()}
  })
  box(body,trim,0,.489,2.266,.555,.196,.067,.024)
  mesh(body,new T.PlaneGeometry(.484,.144),new T.MeshBasicMaterial({map:plate}),0,.49,2.301)
  // Recessed diffuser strakes and a fine grille behind the rear vents.
  for(const side of [-1,1]){
    for(let j=0;j<5;j++)box(body,trim,side*.7,.456+.019*j,2.289,.42,.007,.009)
    box(body,steel,.19*side,.611,2.272,.074,.01,.02)
    for(let j=0;j<4;j++)box(body,dark,side*(.457+.041*j),.265,2.28,.012,.11,.05)
  }
  packParts(body,mat=>mat,centerLight)
  body.traverse(m=>{if(m.isMesh)m.receiveShadow=true})
  const updateDamage=bodyDamage(body,paint)
  let dynamicShadow=false
  return {group, paint, glass, update(p,dt,high=false){
    if(high!==dynamicShadow){
      dynamicShadow=high
      for(const part of body.children)if(part.isMesh)part.castShadow=high
    }
    updateDamage(p)
    group.position.set(p.x,0,p.z)
    group.rotation.y=-p.yaw
    body.rotation.x=p.pitch+.032*p.box.rock+.006*p.pushLoad*Math.sin(p.pushPhase)
    body.rotation.z=-p.ay*.0029
    const hit=p.collision
    if(hit && hit.age<.7){
      const jolt=hit.strength*Math.exp(-hit.age*6)*Math.sin(hit.age*25)
      body.rotation.x-=hit.back*jolt*.096
      body.rotation.z-=hit.right*jolt*.085
    }
    for(const {hub,rim,front} of wheels){
      hub.rotation.y=front?-p.steer:0
      const treadSpeed=front ? p.forward : p.box.rearSpeed(p.forward,p.wheelspin)*(1-p.handPressure)
      rim.rotation.x-=treadSpeed*dt/TIRE_RADIUS
    }
    centerLight.visible=p.brake
    led.color.set(p.brake?0xff655b:0xff1320).multiplyScalar(p.brake?4.8:1.65)
    glows.forEach(m=>m.opacity=p.brake?1:.52)
  }}
}

export function commuter(color,suv) {
  const group=new T.Group(), paint=metal(color,.35,.31)
  shadow(group)
  const height=suv?1.633:1.414,tail=suv?1.79:1.04
  box(group,rubber,0,.23,0,1.82,.24,4.31,.086)
  box(group,paint,0,.621,0,1.88,.694,4.44,.169)
  const profile=[[-1.35,.906,.847],[-.509,height-.012,.704],[-.317,height,.72],[tail-.25,height,.712],[tail,height-.039,.69],[suv?2.06:1.788,.921,.845]]
  skin(group,profile.map(([z,h,w])=>[[-.874,.91,z],[-w,h-.039,z],[0,h,z],[w,h-.039,z],[.874,.91,z]]),glassMat)
  box(group,paint,0,height-.012,(tail-.53)/2,1.452,.082,tail+.573,.041)
  box(group,trim,0,.543,-2.219,1.291,.226,.029)
  box(group,trim,0,.34,-2.181,1.646,.111,.057)
  box(group,trim,0,.583,2.221,.505,.164,.021)
  box(group,steel,0,.583,2.236,.448,.113,.014)
  box(group,trim,0,.339,2.184,1.747,.164,.071)
  for(const s of [-1,1]){
    box(group,tailMat,s*.629,.771,2.21,.473,.119,.051)
    box(group,whiteMat,s*.642,.759,-2.21,.423,.099,.051)
    box(group,trim,s*.796,(height+.88)/2,.37,.065,height-.852,.103).rotation.z=s*.21
    box(group,trim,s*.915,.969,-.798,.229,.102,.156)
    box(group,trim,s*.936,.836,.14,.026,.032,.2)
    box(group,trim,s*.936,.836,1.179,.026,.032,.2)
    tube(group,paint,profile.map(([z,h,w])=>[s*w,h-.045,z]),.044)
    for(const z of [-1.42,1.42]){
      mesh(group,wheelGeo,rubber,s*.836,.33,z).rotation.z=Math.PI/2
      mesh(group,rimGeo,trim,s*.966,.33,z).rotation.z=Math.PI/2
      mesh(group,hubGeo,steel,s*.977,.33,z).rotation.z=Math.PI/2
    }
  }
  packParts(group,mat=>mat.isMeshBasicMaterial ? trafficLights :
    mat===paint || mat===glassMat ? trafficShell : trafficTrim)
  for(const part of group.children)if(!part.material.transparent)part.receiveShadow=true
  return group
}
const trafficShell=new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.44,side:T.DoubleSide})
const trafficTrim=new T.MeshPhongMaterial({vertexColors:true,shininess:24,specular:0x27262a})
const trafficLights=new T.MeshBasicMaterial({vertexColors:true})
const wheelGeo=new T.CylinderGeometry(.33,.33,.243,16),rimGeo=new T.CylinderGeometry(.2,.2,.014,12)
const hubGeo=new T.CylinderGeometry(.136,.136,.021,12)
const tailMat=basic(0xff1a0d),whiteMat=basic(0xfffbea),glassMat=metal(0x121c26,.63,.146)
