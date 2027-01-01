import * as T from 'three'
import {local} from './architecture.js'
import {southDetails} from './south.js'

const round=new T.CylinderGeometry(1,1,1,14)
const shrub=new T.IcosahedronGeometry(1,1)
const red=0x9e4734, light=0xe1b0a1, shadow=0x391f1c, glass=0x283843
const cream=0xf2ece1, white='#f5f0e9'
const panel=new T.PlaneGeometry()
function brickFace(wall,material,u,y,v,w,h){
  const face=new T.PlaneGeometry()
  const uv=face.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/7,uv.getY(i)*h/7)
  wall.part(face,material,u,y,v,w,h,1)
}
function board(wall,id,u,y,v,width){
  const h=width*.134
  wall.block(cream,u,y,v,width,h,.2)
  wall.label('ACADEMIC BLOCK',u-width*.092,y,v+.11,width*.81,h,'#282e37',white)
  wall.label(id,u+width*.41,y,v+.12,width*.18,h,white,'#ba4041')
}

// Keep the stair toe and both cheeks physical, including the corners.
function stairs(layout,wall,u,w,start,count,run,rise=.17){
  for(let j=0;j<count;j++){
    const d=run*(1-j/count)
    wall.block(j%2?0xa5796c:0xb88877,u,(j+.5)*rise,start+d*.5,w,rise+.003,d)
    wall.block(0xd6ad97,u,(j+1)*rise,start+d,w,.035,.045)
  }
  for(let i=0;i<=Math.ceil(w);i++)
    layout.obstacle(...wall.spot(u-w/2+w*i/Math.ceil(w),start+run-.27),.52)
  for(let i=.5;i<start+run-.3;i++)for(const s of [-1,1])
    layout.obstacle(...wall.spot(u+s*(w/2-.2),i),.54)
}

// The D7 east end (23 left) and Legal Studies (18 front) share a deep
// coffered opening. Only the latter has the institute sign and flower pots.
function screen(layout,kit,photos,legal){
  const wall=legal?local(kit,-53.95,-97.8,-.615):local(kit,-269.35,-329.1,.963)
  const {part,block,label}=wall
  const h=legal?23.5:19.5,w=legal?16.2:15,soffit=legal?8:5.9
  const depth=legal?5.3:3.7
  block(shadow,0,soffit/2,.24,w,soffit,.63)
  if(legal)part(panel,photos.entrance.law,0,5.27,.64,w-.12,5.26,1)
  else part(panel,photos.south?.gateway,0,3.93,.62,w,3.94,1)
  block(red,0,(h+soffit)/2,depth/2,w,h-soffit,depth)
  if(!legal){
    part(panel,photos.south?.d7,0,(h+soffit)/2,depth+.03,w,h-soffit,1)
    for(let row=1;row<4;row++)block(0x873029,0,soffit+row*(h-soffit)/4,depth+.11,w,.08,.18)
  }else for(let row=0;row<4;row++){
    const height=(h-soffit)/4
    for(const s of [-1,1])part(panel,photos.library,s*w*.25,soffit+(row+.5)*height,depth+.026,w*.5,height,1)
  }
  for(let i=0;i<4;i++){
    const v=depth-i*.54
    for(const s of [-1,1])block(light,s*(w*.5+.18-i*.095),h/2,v,.22,h,.6)
    block(light,0,h-i*.12,v,w+.7-i*.19,.21,.59)
  }
  for(const s of [-1,1])block(red,s*(w*.5+.72),h*.5,depth*.5,1.27,h,depth+.22)
  for(let i=-5;i<=5;i++)block(0xaa806b,i*w/11,soffit-.11,depth*.5,.23,.23,depth)
  for(let i=1;i<depth;i++)block(0xb88d7e,0,soffit-.1,i,w,.2,.15)
  stairs(layout,wall,0,w+.75,0,legal?17:12,legal?7:4.5)
  if(legal){
    label('UNIVERSITY INSTITUTE OF LEGAL STUDIES',0,soffit+1.1,depth+.11,13,1.06,'#66221c',white)
    for(let i=0;i<8;i++){
      part(round,0xa44d2c,0,.34+i*.34,6.84-i*.824,.18,.29,.18)
      part(shrub,photos.hedge,0,.54+i*.34,6.84-i*.824,.24,.23,.24)
    }
    block(light,-12.2,13,.31,2.65,16,.79)
    for(let i=0;i<5;i++)block(glass,-12.2,6.7+i*3.45,.74,2.61,1.65,.13)
    for(const s of [-1,1])for(let i=0;i<9;i++){
      const u=10.13*s,v=i*1.03+1
      if(layout.roadGrade(...wall.spot(u,v)))continue
      part(shrub,photos.hedge,u,.51,v,.6,.54,.73)
      if(i%3===1){
        block(0x524031,u,1.03,v,.12,2.06,.12)
        part(shrub,photos.hedge,u,2.28,v,.76,.91,.68)
      }
    }
  }else{
    block(cream,0,h+.86,depth,10.82,1.72,.19)
    part(panel,photos.south?.crest,0,h+.86,depth+.115,10.78,1.68,1)
  }
}

function starLibrary(layout,kit,photos,brick){
  // The front is a projecting wedge, with a trellis carried on round
  // columns. Align the beam ends to the drive, not the diagonal back wall.
  const wall=local(kit,-316.55,-272.4,.982)
  const {part,block}=wall
  block(0x231c19,0,2.5,3.6,15,5,.55)
  block(red,0,6.57,3.6,15,3.75,.73)
  for(const s of [-1,1]){
    part(panel,photos.south?.trellis,3.74*s,6.6,4,7.5,3.74,1)
    part(panel,photos.south?.hall,3.74*s,2.85,3.91,7.5,3.79,1)
  }
  const wing=local(kit,-334.89,-256.32,.757)
  wing.block(red,0,4.16,.36,21.6,8.32,.42)
  for(const s of [-1,1]){
    wing.part(panel,photos.south?.strip,s*5.39,5.4,.61,10.8,5.77,1)
    wing.block(photos.hedge,s*5.39,8.55,.36,10.8,.53,.52)
  }
  block(0x814332,0,8.75,2.6,16.6,.41,12.6)
  brickFace(wall,brick,0,13.36,8.93,16.6,9.15)
  block(red,0,13.36,2.6,16.6,9.13,12.6)
  for(let i=-1;i<=1;i++){
    part(round,0xbf7c65,i*4.4,4.22,7.55,.34,8.44,.34)
    part(round,0x955844,i*4.4,.49,7.55,.46,.98,.46)
    for(const s of [-1,1]){
      const [x,z]=wall.spot(i*4.4,6.3)
      kit.box(0x9c563a,x,8.41,z,6.34,.32,.26,.982+s*.78)
    }
  }
  for(const v of [4,7.55])block(0xa35640,0,8.42,v,16.3,.31,.29)
  stairs(layout,wall,0,13,3.55,6,5)
  for(const s of [-1,1]){
    for(let i=0;i<8;i++)part(shrub,photos.hedge,s*7.15,.55,.6+i,1,.62,.95)
    layout.obstacle(...wall.spot(7.15*s,7.55),.65)
  }
}

// Station 23 looks along the long northeast wall of the mapped D2
// polygon. The stairs and shaded colonnade there carry the D1 sign.
function d1(layout,kit,brick,photo){
  const wall=local(kit,-205.75,-267.94,2.553)
  const {block,part}=wall
  block(shadow,0,3.35,.24,42,6.7,.55)
  for(let i=-4;i<=4;i++)part(round,0x8e857a,i*4.92,4.43,1.96,.29,4.5,.29)
  block(red,0,11.5,1,42,9.8,2.65)
  brickFace(wall,brick,0,11.5,2.34,42,9.8)
  for(let j=0;j<3;j++){
    for(let i=-5;i<=5;i++){
      const x=i*3.7,y=8.06+j*3.25
      if(j===2){
        for(const k of [-1,1]){
          block(glass,x+k*.85,y+k*.4,2.39,.45,.87,.11)
          block(0x936457,x+k*.85,y+k*.4-.47,2.47,.59,.061,.21)
        }
      }else{
        part(panel,photo.d1,x,y+.14,2.37,2.53,2.91,1)
        block(0x9a8176,x-.1,y-.65,2.48,1.05,.062,.21)
      }
    }
    block(0x833e2e,0,6.81+j*3.24,2.42,42,.25,.41)
  }
  board(wall,'D1',9,15.73,2.54,12.6)
  stairs(layout,wall,0,42,.44,15,4.62)
  const tower=local(kit,-249.13,-305.66,2.498)
  tower.block(red,0,8.27,.43,20.51,16.54,.74)
  tower.part(panel,photo.column,5.08,8.25,.86,10.22,16.5,1)
  for(let i=0;i<16;i++)tower.block(0x773932,-10.02+i*.64,8.25,1.05,.28,16.51,1.16)
}

function d8(layout,kit,photos,brick){
  const wall=local(kit,-191,-368,.962)
  const {block,part}=wall
  block(red,0,11,.17,70,22,.7)
  brickFace(wall,brick,0,11,.54,70,22)
  for(const u of [-32.4,-22.8]){
    block(glass,u,11.4,.55,1.67,17,.14)
    for(let i=-4;i<=4;i++)block(0x635856,u,11.5+i*1.81,.67,1.72,.095,.11)
  }
  block(shadow,15,10.26,.63,27,20,.17)
  for(let j=0;j<5;j++){
    block(0x7d3527,15,j*3.85+2,.82,27,1.51,.25)
    for(let i=0;i<13;i++)block(glass,3+i*2,3.8+j*3.85,.77,1.55,1.54,.09)
  }
  for(let i=0;i<=14;i++)block(red,1.5+i*1.93,10.37,1.15,.51,20.71,1.38)
  block(shadow,-8.7,3.47,.56,19.4,6.94,.2)
  block(light,-8.7,7.04,1.24,19.48,.38,1.68)
  part(panel,photos.entrance.trophy,-32.4,16.37,.79,4.57,9.32,1)
  part(panel,photos.entrance.d8,-8.7,3.48,.78,19.37,6.93,1)
  part(panel,photos.entrance.institute,-13.26,7.68,1.48,10.31,1.4,1)
  board(wall,'D8',7.5,21.38,1.84,12)
  stairs(layout,wall,-4.08,11,.49,20,8.3)
  for(let j=0;j<19;j++){
    const u=-34+j*.79
    part(shrub,photos.hedge,u,.33,4.84,.58,.34,.67)
    if(j%5===1){
      block(0x675348,u,1,4.84,.11,2,.11)
      part(shrub,photos.hedge,u,2.1,4.84,.77,.77,.77)
      layout.obstacle(...wall.spot(u,4.84),.21)
    }
    if(j%5===3){
      block(0xcacac5,u,1.75,7,.064,3.5,.07)
      block(0xbc2631,u+.31,2.97,7,.59,.93,.043)
      block(cream,u+.31,2.97,7.03,.59,.14,.041)
      layout.obstacle(...wall.spot(u,7),.11)
    }
  }
}

// Five counters and four legible names on the rear and left of station 40.
// Intersect the rays to the plinths with ground level and align adjoining
// bays along each frontage. The panel crops cross shop boundaries in the
// atlas, so resolve each opening by its original image, separately from signs.
function parkingShops(layout,kit,photos){
  const windows={kulcha:'hotspot',hotspot:'cold',sizzling:'rasoi',yellowKiosk:'fresh'}
  const shops=[
    [-178.03,-68.34,-1.79,'KULCHA JUNCTION',0x262934,'#24252d','kulcha'],
    [-179.11,-63.49,-1.79,'HotSpot',0xa61e1f,'#b72713','hotspot'],
    [-180.19,-58.64,-1.79,'SAI RASOI',0x252833,'#1a2029','rasoi'],
    [-187.21,-55.82,2.98,'SIZZLING REFRESHMENTS',0xddd9cb,'#943129','sizzling'],
    [-192.11,-56.62,2.98,null,0xe2a032,null,'yellowKiosk']
  ]
  for(const [x,z,yaw,name,trim,bg,key] of shops){
    const {spot,block,label,part}=local(kit,x,z,yaw)
    const image=photos.counters?.[key]
    block(trim,0,1.65,-1.9,4.89,3.3,3.67)
    block(0x24221f,0,1.68,0,4.55,2.5,.08)
    const window=photos.counters?.[windows[key]]?.panel
    if(window)part(panel,window,0,1.86,.07,3.5,1.44,1)
    block(trim,.13,.56,.27,4.19,1.12,.66)
    block(0xc0bbb2,.13,1.14,.32,4.29,.095,.78)
    if(key==='rasoi'){
      block(0x3b474d,-.61,1.57,.33,1.41,.84,.58)
      for(const h of [1.43,1.78])block(0x878582,-.61,h,.64,1.35,.06,.08)
    }
    block(trim,0,3.4,-1.59,5.02,.23,4.9)
    block(trim,0,3.04,.55,4.88,.72,.42)
    if(image)part(panel,image.sign,0,3.04,.78,4.77,.69,1)
    else if(name)label(name,0,3.04,.78,4.77,.65,white,bg)
    else block(0x8a2928,0,2.94,.83,3.27,.41,.43)
    if(key==='kulcha'||key==='sizzling'||key==='yellowKiosk'){
      if(image)part(panel,image.panel,0,.59,.62,3.87,.95,1)
      const roof=key==='kulcha'?0x444958:0x8b1834
      for(let i=0;i<8;i++)block(roof,0,3.58+.11*i,-1.65,5.15-i*.49,.13,4.87-i*.44)
    }
    for(let i=-2;i<=2;i++)for(let j=0;j<4;j++)layout.obstacle(...spot(i,-j),.56)
  }
  // Blue bins at the two walk-up counters. The small potted palms follow
  // the approach to the rainwater installation just past the yellow kiosk.
  for(const [x,z] of [[-181.41,-64.3],[-192.03,-59.3]]){
    kit.part(round,0x185ea8,x,.42,z,.31,.84,.31)
    kit.part(shrub,0x1f64ab,x,.87,z,.32,.24,.32)
    layout.obstacle(x,z,.32)
  }
  const garden=local(kit,-195.21,-57.82,2.98)
  for(let j=0;j<2;j++)for(let i=0;i<6;i++){
    const u=i*.71+j*.26,v=1+j*1.37
    garden.part(round,0x9d4f33,u,.19,v,.2,.38,.2)
    garden.part(round,0xbf674a,u,.37,v,.23,.065,.23)
    garden.part(shrub,photos.hedge,u,.59,v,.25,i===2?.41:.27,.24)
    layout.obstacle(...garden.spot(u,v),.21)
  }
}

export function westDetails(layout,kit,photos){
  const brick=photos.entrance.masonry
  screen(layout,kit,photos,true)
  screen(layout,kit,photos,false)
  starLibrary(layout,kit,photos,brick)
  d1(layout,kit,brick,photos.south||{})
  d8(layout,kit,photos,brick)
  parkingShops(layout,kit,photos)
  southDetails(layout,kit,photos.south||{},board)
}
