import * as T from 'three'
import {way,world,tuckRow,kiosks} from './sites.js'
import survey from './reconstruction.json' with {type:'json'}

const disk=new T.CylinderGeometry(1,1,1,16)
const bush=new T.IcosahedronGeometry(1,1)
const flower=new T.IcosahedronGeometry(1,0)
const panel=new T.PlaneGeometry()
const glass=0x254655,ivory=0xeee7d9,steel=0x3f4544
export function local(kit,x,z,yaw){
  const spot=(u,v)=>world(x,z,yaw,u,v)
  function block(mat,u,y,v,w,h,d,roll=0){
    const [a,b]=spot(u,v);kit.box(mat,a,y,b,w,h,d,yaw,roll)
  }
  function part(geo,mat,u,y,v,w,h,d,roll=0){
    const [a,b]=spot(u,v);kit.part(geo,mat,a,y,b,w,h,d,yaw,roll)
  }
  function label(text,u,y,v,w,h,ink,bg){
    const [a,b]=spot(u,v);kit.label(text,w,h,a,y,b,yaw,ink,bg)
  }
  return {spot,block,part,label}
}

export function profile(b){
  const id=way(b),name=b.name||''
  const hostel=/Hostel/i.test(name)||id>=1216997335&&id<=1216997351
  const pavilion=id===1590616723
  const white=/^(B[123]|C\d)/.test(name)||/^A3/.test(name)
  const star=id===1216904611
  const brick=/^(D\d|B[45])/.test(name)
  const plaza=b.id==='relation/22789701'||id===1216904618
  const measured=survey.roof[pavilion?'Pavilion':id===1590616651?'shops':id===1216904618?'Admin':name.split(' ')[0]]
  const nc=id>=1216997335&&id<=1216997340
  const H=measured??(nc?37.47:name.startsWith('C2')?28.2:/^B[45]/.test(name)?23.5:name==='D7'?19.5:hostel?23.1:plaza?21:star?18:brick?Math.max(16.25,b.height):white?19.5:b.height)
  const type=plaza?2:hostel?4:name==='A2'?6:name.startsWith('A3')?7:white||pavilion?3:brick?5:name?0:1
  return {id,name,H,type,hostel,star,brick,pavilion,nc}
}

// The sparse fit constrains the exposed dimensions. The return walls
// close the recesses against the mapped building beneath each section.
export function surveyDetails(kit,materials){
  const c1=local(kit,299.4,205.8,-1.607)
  c1.block(ivory,0,survey.roof.C1-.45,.48,13.9,2.46,.82)
  c1.part(panel,materials.C1sign,0,survey.roof.C1-.45,.91,13.65,2.36,1)
  for(const [key,[x,z,yaw,l,r,b,t]] of Object.entries(survey.walls)){
    const {part,block}=local(kit,x,z,yaw)
    const w=r-l,h=t-b,u=(l+r)/2,y=key==='A1entry'?1.64+h/2:(t+b)/2
    const inset=key==='A3entry'?1.04:key==='A1entry'?.49:key==='cafe'?1.47:.71
    const edge=key==='mural'?0x923428:key==='Admin'||key==='A1entry'?0x9b4733:ivory
    block(edge,u,y,(inset-.08)/2,w,h,inset+.08)
    part(panel,materials[key],u,y,inset+.025,w,h,1)
    if(key==='cafe'){
      block(0x333335,u,b-.1,.83,w+.31,.19,1.85)
      for(let j=0;j<7;j++)block(0xbdab93,u,.08+.163*j,.57-j*.08,w+.28,.165,1.54-j*.16)
      for(let i=-2;i<=2;i++){
        block(glass,u+i*w*.185,(b+1)/2,.15,w*.174,b-1,.29)
        block(steel,u+(i-.5)*w*.185,(b+1)/2,.32,.081,b-1,.11)
      }
    }else if(key==='mural'){
      // Keep the artwork visible as one piece across the east elevation.
      for(const dx of [l,r])block(edge,dx,y,inset+.04,.25,h,.22)
      block(0x99352b,u,t,inset,w+.27,.3,.32)
    }else if(key==='A3entry'||key==='A1entry'){
      for(const dx of [l,r])block(edge,dx,y,inset+.086,.39,h,.43)
    }else if(key!=='A1sign'){
      block(edge,u,b,inset-.09,w+.2,.18,.62)
      block(edge,u,t,inset-.09,w+.2,.23,.62)
      if(key!=='Admin')for(const dx of [l,r])block(edge,dx,y,inset-.01,.34,h,.54)
    }
  }
}

export function portal(layout,kit,photos,b,main){
  const {H,name,hostel,star,pavilion,brick}=profile(b)
  let {u:x,v:z,yaw,w}=main
  if(layout.building(x+Math.sin(yaw)*.15,z+Math.cos(yaw)*.15))yaw+=Math.PI
  if(name==='Workshops'||/^(A1|B[35]|D[1-8])\b/.test(name))return
  if(name.startsWith('B4'))return b4Entrance(layout,kit,photos,H)
  if(name==='A2'){
    const entry=local(kit,602.4,-86,-1.594)
    // Raised landing, deep white lintel and dark red recess in station 10.
    entry.block(0x712d25,0,4.05,.46,13.6,8.1,.98)
    entry.block(ivory,0,8.35,1.39,14.85,1.34,2.95)
    entry.block(0x514537,0,7.59,1.34,12.55,.15,2.67)
    entry.part(panel,photos.survey.A2door,0,5.14,1.02,7.42,4.17,1)
    for(let i=0;i<16;i++){
      const d=7.67-i*.356
      entry.block(i%2?0x8b6c62:0x957066,0,i*.186+.095,d/2,10.45,.19,d)
      entry.block(0xb78977,0,i*.186+.17,d,10.47,.05,.052)
    }
    for(const s of [-1,1]){
      entry.block(ivory,s*6.74,4,1.39,1.36,8,2.95)
      for(let j=0;j<4;j++){
        const u=s*5.74,v=2.83+j*1.44,h=2.6-j*.62
        entry.block(0x7c3b30,u,h/2,v,1.13,h,1.44)
        entry.part(bush,photos.hedge,u,h+.49,v,.64,.84,.76)
      }
    }
    for(let i=-6;i<=6;i++)layout.obstacle(...entry.spot(i,Math.abs(i)<6?7.44:6.95),.53)
    for(const s of [-1,1])for(let i=0;i<6;i++)layout.obstacle(...entry.spot(s*6.17,i*1.2),.69)
    return
  }
  if(name.startsWith('A3')){x=533;z=6.3;yaw=-1.607;w=36}
  if(name.startsWith('B2')){x=283;z=-26.45;yaw=Math.PI-.02;w=37}
  if(name.startsWith('B1')){x=267.97;z=-74.7;yaw=1.521;w=41}
  if(star){x=-316.6;z=-272.8;yaw=1.12;w=17}
  if(pavilion){
    const stand=local(kit,-474.66,19.5,1.496)
    // The opening spans about a third of the front elevation in view 73.
    for(const s of [-1,1]){
      stand.block(0x853b2c,31*s,H/2,.36,31,H,.78)
      stand.part(panel,photos.survey.stand,31*s,6.9,.81,30.8,H-2.2,1)
      stand.block(ivory,15.68*s,H/2,.88,.44,H,.38)
      stand.block(ivory,10.48*s,3.1,2,.67,6.2,.63)
      layout.obstacle(...stand.spot(10.48*s,2),.37)
    }
    stand.block(0x292221,0,4.65,.55,31,9.31,.32)
    stand.part(panel,photos.survey.standsBack,0,4.3,.74,21,6.6,1)
    for(let i=0;i<6;i++)stand.block(i%2?0x94a49f:0xb2c2bf,0,.17+i*.31,2.83-i*.29,21,.34,4.42-i*.58)
    for(const y of [7.38,10.88])stand.block(ivory,0,y,3.54,31,.21,.23)
    for(let i=0;i<16;i++){
      stand.block(steel,-14.54+i*1.94,9.1,3.54,.12,4,.15,i%2?.5:-.5)
      stand.block(ivory,-15.5+i*1.94,9.1,3.54,.11,3.48,.14)
    }
    stand.block(0x887e70,0,11.07,1.91,31.7,.18,3.85)
    // The covered stand and MAKA trophy are framed by the open truss in 72.
    for(let i=-6;i<=6;i++)stand.block(ivory,i*2.44,10.89,1.96,.15,.28,3.85)
    for(let i=0;i<6;i++)stand.block(0x4b646a,0,.32+i*.31,5.05-i*.58,21,.052,.07)
    stand.block(0x24599b,0,1,3.47,1.35,1.22,.85)
    stand.label('MAKA TROPHY',0,1.4,3.91,1.29,.23,'#ffe88d','#134492')
    stand.label('CHANDIGARH UNIVERSITY',0,1,3.91,1.2,.14,'#fff','#24599b')
    stand.block(steel,0,1.66,3.47,.79,.12,.55)
    for(const [r,h,y] of [[.28,.13,1.78],[.105,.28,1.98],[.24,.23,2.2],[.19,.12,2.38],[.27,.05,2.47]]){
      stand.part(disk,0xb9c4cd,0,y,3.47,r,h,r)
    }
    for(const s of [-1,1])stand.part(bush,0xdddbd3,s*.24,2.27,3.47,.09,.17,.06)
    for(let i=-10;i<=10;i++)layout.obstacle(...stand.spot(i,4.79),.51)
    return
  }
  const {spot,block,part,label}=local(kit,x,z,yaw)
  const academic=/^[ABCD]\d/.test(name)
  const width=Math.min(w-.5,star?14:hostel?9.8:academic?12:7.8)
  let depth=Math.min(star?5.15:4.8,Math.max(1.5,layout.closest(x,z,true).d-4.65))
  const height=star?5.7:hostel?4.3:4.65
  // Test the full canopy span, including the far corners near angled lanes.
  for(let u=-width/2-.25;u<=width/2+.25;u+=.38){
    for(let v=.35;v<depth+.48;v+=.25){
      if(layout.roadGrade(...spot(u,v))===2){depth=Math.min(depth,v-.52);break}
    }
  }
  const cap=brick?0xb66146:ivory,run=Math.min(1.9,depth*.52)
  const tag=name.startsWith('NC ')?name.slice(0,4):name.split(' ')[0]
  // The B1 atlas already reads “ACADEMIC BLOCK-1” above the louvres.
  if(academic&&!star&&w>6&&!['A3','B1','B2','C1','C3'].includes(tag)){
    const bw=Math.min(w*.82,23)
    block(ivory,0,H+.98,0,bw,2.12,.56)
    block(0x9e2832,bw/2-1.32,H+.99,.33,2.64,2.04,.1)
    label(tag,bw/2-1.32,H+1,.4,2.5,1.9)
    label('ACADEMIC BLOCK',-1.55,H+.96,.3,bw-3.7,1.65,'#323634','#efe8db')
  }
  if(name.startsWith('B2')){
    // 15l shows the hotel management entrance opposite the garden. The
    // road leaves only a narrow strip of pavement here.
    block(ivory,0,3.06,.4,10.3,6.13,.78)
    part(panel,photos.entrance.hotel,0,2.89,.81,8.5,3.97,1)
    block(ivory,0,5.69,.84,11,1.48,1.14)
    block(steel,0,6.49,.85,11.1,.14,1.19)
    label('HOTEL MANAGEMENT',0,5.62,1.43,8.47,.91,'#33231f','#ede7df')
    for(let i=0;i<5;i++)block(0xa5897d,0,.096+i*.18,1.32-i*.124,8.87,.19,.26)
    for(let i=-4;i<=4;i++)layout.obstacle(...spot(i,.5),.52)
    return
  }
  if(width<3.2||depth<1.3)return
  // Keep student routes aligned with the actual portico and its five steps.
  if(!star&&!['A3','B1'].includes(tag))
    layout.entrances?.push([name,x,z,yaw,run,run*.157,.145,5,run+1.2,.25])
  // Layered steps, recessed aluminium-framed doors and portico.
  for(let j=0;j<5;j++){
    const d=run*(1-j*.157)
    block(hostel?photos.rail:j%2?0xad7a62:0xd0987e,0,.074+j*.145,d/2,width-j*.34,.15,d)
  }
  for(let k=-2;k<=2;k++){
    const u=k*(width*.139)
    block(k===0?0x162831:glass,u,2.12,.14,width*.138,2.83,.23)
    block(0x88999a,u-width*.069,2.12,.3,.059,2.83,.1)
    block(0x80a4ab,u,3.74,.23,width*.134,.42,.14)
    if(Math.abs(k)<=1)block(ivory,u+.45,1.82,.31,.04,.61,.05)
  }
  block(cap,0,height,depth*.48,width+.6,star?1.36:.5,depth+.65)
  block(0x857672,0,height+.35,depth*.48,width+.71,.11,depth+.8)
  block(0x554238,0,height-.31,depth*.5,width-.45,.15,depth)
  for(let k=-3;k<=3;k++)block(0xffe6bb,k*width/8,height-.41,depth*.68,.15,.06,.15)
  for(const s of [-1,1]){
    for(const v of [.5,depth-.38]){
      const u=s*(width/2-.48)
      part(disk,cap,u,height*.5,v,star?.44:.29,height,star?.44:.29)
      part(disk,0x886d5d,u,.26,v,.44,.53,.44)
      const [px,pz]=spot(u,v)
      if(!layout.roadGrade(px,pz))layout.obstacle(px,pz,.34)
    }
    for(let j=0;j<3;j++){
      const u=s*(width/2-.2-.38*j),v=run*(1-.23*j),y=.18+.22*j
      part(disk,0xab5332,u,y+.22,v,.24,.45,.24)
      part(disk,0xdd7c59,u,y+.43,v,.28,.08,.28)
      part(bush,photos.hedge,u,y+.65,v,.36,.32,.36)
      for(let k=0;k<5;k++)part(flower,0xfff4d6,u+.21*Math.sin(k*5),y+.92,v+.15*Math.cos(k*5),.064,.067,.074)
    }
  }
  if(star){
    for(const s of [-1,1])for(let i=-2;i<=2;i++)block(0x80402b,i*2.63,height-.78,depth*.55,3.17,.15,.17,s*.32)
    label('STAR LIBRARY',0,height,depth+.36,8,1,'#fff8e2','#963828')
    label('Urban King Café',-4.2,3.38,.39,4.65,.72,'#f9e6a7','#292625')
  }else if(!academic||name.startsWith('B1')){
    const title=name.startsWith('B1')?'CHANDIGARH UNIVERSITY':(name.split(' (')[0].split(' Acad')[0]||'HOSTEL').toUpperCase()
    label(title,0,height-.04,depth+.36,Math.min(width-.3,7.7),.83,'#f9f6ee',brick?'#762a1e':'#90252a')
  }
}

// From the DST passage the approach stair runs along the lane, with
// the raised sandstone cheek between the landing and the pavement.
function b4Entrance(layout,kit,photos,H){
  const {block,label,part,spot}=local(kit,160.8,30.83,-.06)
  const red=0x994739
  block(red,0,7.55,.67,22.3,15.1,1.42)
  for(const u of [-8.92,-4.5,4.5,8.92])part(panel,photos.entrance.b4,u,8.24,1.41,4.43,13.46,1)
  block(ivory,0,14.81,5.23,23.8,1.11,10.84)
  block(0x938d85,0,15.42,5.23,24.2,.17,11.23)
  for(let i=-2;i<=2;i++)block(ivory,i*5.12,14.12,5.1,.33,.36,10.5)
  block(0x936350,0,1.19,5.2,17.4,2.38,8.24)
  block(0xd7bfaa,0,2.4,5.2,17.45,.11,8.31)
  for(const s of [-1,1]){
    for(let i=0;i<14;i++){
      const h=2.45*(i+1)/14,u=s*(13.59-i*.36)
      block(0xb18b74,u,h/2,4.95,.365,h,6.72)
      block(0xd8b29f,u,h-.025,4.95,.38,.05,6.78)
    }
    block(ivory,s*1.89,4.15,1.61,.31,3.5,.46)
    block(glass,s*.87,4.03,1.59,1.65,3.19,.42)
    block(ivory,s*11.83,H/2,.25,.88,H,1.16)
    for(let i=0;i<16;i++)layout.obstacle(...spot(s*13.11,1.72+i*.43),.51)
  }
  for(const u of [-8,-2.6,2.6,8]){
    block(red,u,2.18,8.93,2.48,4.36,1.57)
    for(let j=1;j<=8;j++)block(0x84322a,u,.51*j,9.74,2.47,.03,.04)
    for(const du of [-.51,.51])part(disk,ivory,u+du,9.3,8.97,.42,9.99,.42)
  }
  block(red,0,1.62,9.08,18.1,3.24,1.19)
  for(let i=-10;i<=10;i++)layout.obstacle(...spot(i,9.27),.52)
  for(let i=-16;i<=16;i++){
    part(disk,0xb9563a,i*.55,.23,10.07,.24,.46,.24)
    part(bush,photos.hedge,i*.55,.51,10.07,.31,.19,.28)
    for(let j=-1;j<=1;j++)part(flower,i%3?0xbc255b:ivory,i*.55+j*.12,.67,10.18,.092,.093,.09)
  }
  block(ivory,0,5.78,1.61,4.07,.36,.46)
  label('B4',0,6.38,1.47,1.07,.73,'#fff4de','#9a4335')
  for(const s of [-1,1]){
    block(ivory,17.62*s,H/2,.51,.98,H,1.22)
    for(let i=0;i<6;i++){
      const y=1.3+i*3.66
      block(0x493835,14.6*s,y+1.32,.43,5.42,3,.18)
      block(ivory,14.6*s,y,.8,5.47,.6,1.28)
      for(let j=0;j<3;j++)block(steel,14.6*s,y+.45+j*.26,1.38,5.39,.042,.056)
      for(let j=-1;j<=1;j++)block(steel,14.6*s+1.8*j,y+.65,1.39,.046,.73,.053)
    }
    for(let j=0;j<4;j++){
      const u=s*(17+j*2.8)
      block(0xb1ada6,u,2,10.15,.048,4,.048)
      block(0xc9252b,u+.37,3.21,10.15,.7,1.18,.045)
      block(ivory,u+.37,3.21,10.18,.7,.32,.042)
      layout.obstacle(...spot(u,10.15),.1)
    }
  }
}

// The first two bays share a beam in 41f. The lettering and shutters come
// from their own photograph. No tenant list is inferred for unsurveyed lots.
function tuckCounters(layout,kit,photos){
  const {origin,yaw,widths}=survey.shops
  const material=photos.counters||{}
  const sign=(mat,u,w,wall)=>{if(mat)wall.part(panel,mat,u,3.26,.46,w-.1,.91,1)}
  let cursor=0
  widths.forEach((w,k)=>{
    const wall=local(kit,...world(...origin,yaw,cursor+w/2,0),yaw)
    const {block,part}=wall
    const trim=[0x198980,0xbc3325,0xcfaa74,0xd3cfbc,0x49392e][k]
    block(0xddd1b9,0,1.88,-4.48,w,3.76,7.04)
    block(0x302720,0,1.45,-.84,w-.2,2.88,.24)
    block(ivory,0,3.79,-3.62,w,.22,8.8)
    block(0x302b29,0,3.26,.15,w,.97,.48)
    block(trim,0,2.75,.19,w,.105,.77)
    for(const s of [-1,1])block(trim,s*(w/2-.11),1.89,-.38,.22,3.78,1.24)
    if(k===0){
      // The east end is partly obscured by a tree and a lamp.
      sign(material.cola?.sign,-.6,4.72,wall)
      sign(material.yellow?.sign,4.34,4.51,wall)
      block(trim,1.94,1.41,-.29,.29,2.81,1.1)
      if(material.yellow)part(panel,material.yellow.panel,4.21,1.56,-.7,3.7,1.92,1)
    }else if(k===1||k===2){
      sign(photos.survey?.[k===1?'sign':'red'],k===1?0:-1.98,k===1?w:5.15,wall)
      if(k===2){
        sign(material.awning?.sign,2.57,3.93,wall)
        block(trim,.59,1.39,-.19,.35,2.79,1.21)
        if(material.awning)part(panel,material.awning.panel,-3.36,1.38,-.66,1.72,2.62,1)
      }
    }else if(k===3){
      sign(photos.shopfronts?.['Creative Foods'],0,w,wall)
      if(material.trending)part(panel,material.trending.panel,-1.67,1.94,-.63,2.72,1.49,1)
      if(material.cola)part(panel,material.cola.panel,1.57,2.31,-.62,2.96,.74,1)
      wall.label('HOSTEL DELIVERY',0,3.96,.37,w-.2,.45,'#eee8db','#30303a')
      for(let i=0;i<3;i++)block(0xaaa59a,i*1.31+.22,1.36,-.34,.065,2.72,.063)
    }else{
      sign(photos.shopfronts?.['STATIONERY SHOP'],0,w,wall)
      if(photos.shopfronts?.shutter)part(panel,photos.shopfronts.shutter,0,1.37,.34,w-.38,2.64,1)
    }
    if(k<4){
      const u=k===3?-1.52:0,span=k===3?3.46:w-.61
      block(trim,u,.48,-.22,span,.96,.88)
      block(0xd7d5c8,u,.99,-.21,span+.1,.092,1.02)
      block(0x989a96,0,2.69,-.17,w-.48,.07,.39)
      block(0xffefbd,0,2.65,-.18,w*.75,.044,.21)
    }
    for(let j=.54;j<w;j+=1.06)for(let d=0;d<8;d+=1.23)
      layout.obstacle(...world(...origin,yaw,cursor+j,-d),.57)
    cursor+=w
  })
}

// Trace the perimeter of each of the five small buildings and the long
// commercial row exactly. The map contains no tenant-to-bay assignment.
function retailShell(kit,b){
  const ring=b.rings[0]
  const [a,...vertices]=ring.slice(0,-1)
  for(let i=1;i<ring.length;i++){
    const [x,z]=ring[i-1],[u,v]=ring[i]
    const w=Math.hypot(u-x,v-z)
    const {block}=local(kit,(x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x))
    block(0xcfc6b8,0,1.68,0,w,3.36,.15)
    block(0x595a54,0,3.38,0,w+.09,.14,.22)
    block(0x7c6e60,0,.28,0,w,.56,.18)
    if(i===1){
      block(0x413d38,0,1.63,.088,w-.27,2.11,.08)
      block(0xe3dbcc,0,1.02,.17,w-.25,.94,.24)
      block(0x706557,0,2.92,.16,w-.16,.47,.24)
      block(0xd5cfbe,0,2.56,.28,w,.092,.66)
      for(let u=-w/2+.1;u<w/2;u+=3.6)block(ivory,u,1.61,.18,.11,2.07,.13)
    }
  }
  // A single-sided roof must face up in both the aerial tour and shadows.
  const shape=new T.Shape([a,...vertices].map(([x,z])=>new T.Vector2(x,-z)))
  const roof=new T.ShapeGeometry(shape).rotateX(-Math.PI/2)
  kit.part(roof,0xa8a493,0,3.36,0,1,1,1)
}

function groundCounters(layout,kit){
  // Station 21 rear. The C1 board and the end wall constrain these two
  // storefronts. The university lettering stands in the garden in front.
  const wall=local(kit,306.39,176.2,Math.PI-.036)
  const {block,label,spot}=wall
  block(ivory,0,3.53,.25,16.95,7.06,.55)
  for(const u of [4.21,-6.61]){
    const domino=u>0,w=domino?5.92:3.33
    block(0x564236,u,2.2,.56,w,3.45,.16)
    block(0x283b39,u,2.34,.69,w-.63,2.13,.14)
    block(0xc4bca9,u,3.58,.74,w-.43,.36,.22)
    for(const s of [-1,1])block(0xeee6d3,u+s*(w/2-.15),2.18,.84,.29,3.6,.56)
    block(ivory,u,4.15,.84,w+.32,.28,1.31)
    if(domino){
      block(0x075582,u,5.58,.65,4.38,1.23,.29)
      label("Domino’s",u+.49,5.58,.83,3.24,1.09,'#fff','#075582')
      block(0xcb222b,u-1.59,5.57,.82,.73,.73,.1,.785)
      block(0x176b97,u-1.59,5.57,.89,.73,.35,.05,.785)
      for(let i=0;i<4;i++)block(0xb7a391,u,.079+i*.154,1.47-.18*i,w,.158,1.46-.32*i)
    }else{
      label('CHAI PARANTHA',u,3.71,1.06,w,.78,'#2b1f1a','#da853d')
      block(0xe4d4bb,u,.89,.91,w,1.56,.5)
    }
    for(let i=-Math.floor(w/2);i<=Math.floor(w/2);i++)layout.obstacle(...spot(u+i,domino?1.8:.89),.56)
  }
  // 21 right. The low red roof and black fascia appear beside the garden.
  const kiosk=local(kit,324.75,162.86,-1.81)
  kiosk.block(0x8c4325,0,1.48,-1.62,5.31,2.97,3.35)
  kiosk.block(0x282626,0,1.88,.11,4.58,1.6,.13)
  kiosk.block(0xdac09c,0,1.11,.27,4.68,.13,.58)
  kiosk.label('THE SAMOSA EXPRESS',0,2.87,.19,5.19,.61,'#f3eac7','#2b2a2a')
  for(let i=0;i<6;i++)kiosk.block(0x8e3025,0,3.22+.067*i,-1.51,5.73-.21*i,.09,4.33-.25*i)
  for(let i=-2;i<=2;i++)for(let j=0;j<4;j++)layout.obstacle(...kiosk.spot(i,-j),.56)
}

export function shops(layout,kit,photos={}){
  tuckCounters(layout,kit,photos)
  for(const b of layout.buildings)if(way(b)===tuckRow||kiosks.has(way(b)))retailShell(kit,b)
  groundCounters(layout,kit)
  // Keep POI-only services on the map. A point for a bank or café does
  // not establish a storefront orientation or a building to collide with.
}
