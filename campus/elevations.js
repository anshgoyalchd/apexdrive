import * as T from 'three'
import {local} from './architecture.js'
import survey from './reconstruction.json' with {type:'json'}

const plane=new T.PlaneGeometry(),leaf=new T.IcosahedronGeometry(1,1)
const cream=0xeee7db,stone=0xcac2b8,lintel=0xe3ddcf,shade=0x4b4945

// Repeat a measured window bay between real returns. Projections sit in
// front of the fallback shell and behind the edges of the floor slabs.
function windows(wall,material,u,y,v,width,height,ac=false){
  const {part,block}=wall
  part(plane,material,u,y,v,width,height,1)
  block(lintel,u,y-height*.5,v+.09,width+.035,.16,.61)
  block(cream,u-width*.5,y,v+.055,.2,height,.44)
  if(ac){
    const x=u+width*.24,b=y-height*.33
    block(0xddd7cc,x,b,v+.22,.92,.59,.44)
    for(let i=-1;i<=1;i++)block(0x63645e,x,b+i*.11,v+.451,.61,.053,.03)
    block(shade,x,b-.33,v+.25,.99,.075,.52)
  }
}

function art(kit,m){
  const a2=local(kit,602.45,-86,-1.59383)
  // 10f. Projecting rectangular frames overlap around the entrance.
  for(const [centre,floor,w,h] of [[-4.65,1,21,14.3],[15.83,1,16.8,19.7]]){
    for(const s of [-1,1])a2.block(cream,centre+s*w*.5,floor+h*.5,.81,1.17,h,.78)
    a2.block(cream,centre,floor+h,.81,w+1.17,1.12,.78)
  }
  for(let row=0;row<5;row++)for(let i=-3;i<=6;i++){
    const u=i*5.61,y=3.4+row*5.02
    if(Math.abs(u)<8&&row<2||row>=3&&u> -7&&u<23)continue
    windows(a2,m.redBay,u,y,.46,5.61,4.95,(i===-2||i===4)&&row===2)
  }
  a2.part(plane,m.artGlass,0,5.23,1.065,7.37,4.17,1)
  for(let i=-2;i<=2;i++)a2.block(stone,i*1.82,5.14,1.12,.063,4.16,.12)
  const a3=local(kit,533.13,6.3,-1.60684)
  for(const side of [-1,1]){
    a3.block(cream,side*7.19,15.2,.88,.58,24.5,1.02)
    for(let j=0;j<5;j++)for(let i=0;i<5;i++){
      const u=side*(10.46+6.39*i),y=4.86+j*4.44
      if(Math.abs(u)<22&&y>18.1)continue
      windows(a3,m.paleBay,u,y,.47,6.39,4.31,i===1&&j%2===0)
    }
  }
  // Entry soffit and transom behind the stair at the end of the shop walk.
  a3.part(plane,m.artHall,0,2.65,.61,10.92,3.92,1)
  a3.block(stone,0,4.78,1.02,11.64,.25,1.46)
  for(const u of [-4.64,-2.19,0,2.19,4.64])a3.block(cream,u,2.56,.66,.092,3.64,.12)
}

function central(kit,m){
  // B1 and B2 face each other across the planted square. The inscription
  // on the central stair core is already in the single-view wall texture.
  for(const [x,z,yaw,code] of [[267.97,-74.7,1.521,'B1'],[283,-26.45,Math.PI-.02,'B2']]){
    const hall=local(kit,x,z,yaw),height=survey.roof[code]
    const low=code==='B1'?7.39:14.49
    for(let i=-5;i<=5;i++){
      const u=i*6.41
      if(code==='B2'&&u< -25)continue
      for(let j=0;j<6;j++){
        const y=(j+.5)*height/6
        if(Math.abs(u)<9&&j<2)continue
        if(y>low&&(code==='B1'?Math.abs(u+2)<20:u> -31&&u<10))continue
        windows(hall,i===-3||i===4?m.annexe:m.academic,u,y,.46,6.41,height/6,i===3&&j===3)
      }
    }
    for(const s of [-1,1])hall.block(cream,5.51*s,height*.55,.59,.52,height*.84,.79)
  }
  const b1=local(kit,267.97,-74.7,1.521)
  b1.block(lintel,0,25.81,1.03,12.37,1.18,1.36)
  b1.block(shade,0,25.15,1.02,10.13,.1,1.27)
  const b3=local(kit,235.83,40.32,-.0706)
  for(let j=0;j<4;j++)windows(b3,m.welfareBay,0,9.1+j*4.16,.63,8.06,4.13)
  for(const s of [-1,1])b3.block(cream,s*4.12,15,.64,.72,18.66,.81)
  b3.part(plane,m.office,0,3.94,.61,7.24,3.02,1)
  for(let i=0;i<13;i++)b3.part(plane,m.granite,0,.093+i*.186,7.049-i*.342,8.09,.18,1)
  const side=local(kit,257.42,36,-.06)
  for(let i=0;i<4;i++)for(let j=0;j<6;j++)windows(side,m.welfareBay,(i-1.5)*8.19,(j+.5)*4.04,.59,8.16,4)
  // B4's brick bays and sheltered stair returns appear in 17f and 17l.
  const b4=local(kit,160.8,30.83,-.06)
  for(let i=-7;i<=9;i++){
    if(Math.abs(i)<3)continue
    for(let j=0;j<6;j++){
      const u=i*6.27,y=1.88+j*3.9
      windows(b4,m.b4Brick,u,y,.53,6.24,3.86,Math.abs(i)===4&&j===1)
      b4.block(0xe8dcc6,u,y,.63,.15,2.39,.25)
    }
  }
  const law=local(kit,-77.07,-101.13,-.574)
  for(const u of [-7.66,0,7.66]){
    law.part(plane,m.lawWall,u,11.81,.72,7.69,23.38,1)
    law.block(0x9b463b,u-3.78,11.75,.6,.34,23.51,.74)
  }
  // Follow the existing curved corner in the footprint, including its
  // short returns, rather than projecting a flat slab through the curve.
  const curve=[[-109,-100],[-108,-101],[-103,-99],[-99,-100],[-95,-100],[-91,-103],[-89,-106],[-88,-108]]
  for(let i=1;i<curve.length;i++){
    const [x,z]=curve[i-1],[a,b]=curve[i],w=Math.hypot(a-x,b-z)
    const wall=local(kit,(a+x)/2,(b+z)/2,-Math.atan2(b-z,a-x))
    for(let j=0;j<6;j++){
      wall.block(0x934232,0,1.9+j*3.9,.31,w+.27,3.91,.66)
      wall.block(0x33444a,0,2.28+j*3.9,.68,w*.73,1.51,.095)
      wall.block(0xb67460,0,1.48+j*3.9,.74,w*.79,.12,.29)
    }
  }
}

function groundFronts(kit,m){
  // 69f sees the C1 roof and the projecting stair return, with C2 receding
  // on its right. The two portico heights differ across the gap.
  const c1=local(kit,299.96,205.8,-1.607)
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const u=side*(2.75+i*5.42)
      for(let j=0;j<7;j++)windows(c1,m.academic,u,2.15+4.29*j,.52,5.41,4.26)
    }
  }
  c1.block(cream,0,26.68,.75,32.66,1.34,1.24)
  for(const u of [-14,-10,-6,-2,2,6,10,14]){
    c1.part(plane,m.faculty,u,28.32,.76,3.95,2.28,1)
  }
  const tower=local(kit,288.12,227.74,-1.603)
  for(let j=-1;j<=1;j++)tower.part(plane,m.tower,j*3.74,17.55,.7,3.77,24.36,1)
  tower.block(cream,0,30.56,.58,12.65,.38,2.97)
  const c2=local(kit,294.93,313.96,-1.609)
  for(let i=-3;i<=3;i++){
    const u=i*7.78
    for(let j=0;j<6;j++){
      if(!i&&j===0)continue
      windows(c2,m.academic,u,2.16+4.39*j,.54,7.55,4.32)
    }
    for(const s of [-1,1])c2.block(cream,u+s*3.45,14.6,.63,.61,26.32,.9)
    for(const y of [8.78,17.56,26.34])c2.block(cream,u,y,.69,7.69,.47,1.12)
  }
  // Intersections of the 69r jambs with the C3 wall, in metres from
  // its centre. Retain the continuous source photo above the third row,
  // including its one sign. The last bay is beyond that photo crop.
  const c3=local(kit,181.46,199.9,1.541)
  const trim=0xb0bec2,frame=0x526d75
  c3.block(cream,0,10.39,.48,95.41,12.11,.42)
  c3.block(cream,41.11,22.75,.52,13.08,12.6,.42)
  const intervals=[[-45.64,-38.8],[-35.41,-32.97],[-30.59,-23.5],[-20.3,-17.58],
    [-15.1,-8.34],[8.23,14.83],[17.91,20.76],[23.53,31.13],[33.73,36.36],[39.14,46.87]]
  for(const [a,b] of intervals){
    const u=(a+b)/2,w=b-a
    for(let j=0;j<6;j++){
      const y=6.33+j*3.77
      if(j<3||b>34.58){
        c3.part(plane,m.cBay,u,y,.77,w,2.61,1)
        c3.block(frame,u,y+.44,.81,w,.19,.09)
        c3.block(trim,u,y-.47,.82,w,.095,.08)
      }
      c3.block(lintel,u,y-1.31,.87,w+.18,.145,.47)
      if(w>5)c3.block(cream,u,y,.88,.39,2.7,.32)
      for(const edge of [a,b])c3.block(cream,edge,y,.83,.14,2.77,.34)
    }
  }
  // Narrow windows at the landing between the two academic wings.
  c3.block(0xd6d9d5,.71,16.58,.79,7.63,24.49,.28)
  for(let j=0;j<6;j++){
    const y=6.51+j*3.77
    c3.part(plane,m.cStair,.71,y,.95,5.79,3.73,1)
    for(let i=0;i<=6;i++)c3.block(cream,-2.18+i*.963,y,1,.28,3.73,.25)
    c3.block(cream,.71,y-1.72,1.02,5.86,.46,.24)
  }
  for(const u of [-3.99,5.39])c3.block(cream,u,16.58,.9,.65,24.49,.73)
}

export function residenceWall(kit,m,x,z,angle,w,h){
  const {block,part}=local(kit,x,z,angle)
  const lobby=4.5,faceH=(h-lobby)/4
  const bays=Math.max(1,Math.round(w/20))
  for(let i=0;i<bays;i++){
    const u=((i+.5)/bays-.5)*w
    for(let j=0;j<4;j++){
      const y=lobby+(j+.5)*faceH
      part(plane,m.ncWall,u,y,.055,w/bays+.02,faceH+.03,1)
      if(w>9){
        const pos=u+(j%2?-.106:.25)*w/bays
        block(0x66473f,pos,y,.08,w/bays*.135,faceH,.35)
        part(plane,m.jaali,pos,y,.271,w/bays*.136,faceH,1)
      }
    }
    part(plane,m.ncDoors,u,lobby*.5,.045,w/bays+.03,lobby,1)
  }
  const count=Math.ceil(w/4.8)
  for(let j=0;j<count;j++)block(0xcbbfb1,(j/count-.5)*w,lobby*.5,.22,.52,lobby,.67)
  block(stone,0,lobby,.15,w,.21,.49)
  block(lintel,0,h+.12,0,w+.03,.26,.38)
}

function hostelCourt(layout,kit,m,hedge){
  // Back-project the stage and two visible wings of the stepped edge
  // from 52f and 52b. Ground level is the bottom of the grass bowl.
  const site=local(kit,117.5,523.11,-63.11*Math.PI/180)
  const [x,z]=site.spot(.98,-7.87)
  const wall=local(kit,x,z,-1.616)
  const terrace=0xb95e48
  wall.block(terrace,0,.09,0,10.5,.18,4.99)
  wall.block(0xd69077,0,.246,-.24,10.12,.135,4.58)
  wall.part(plane,m.gardenStone,0,.104,2.508,10.49,.192,1)
  for(let i=-5;i<=5;i++)layout.obstacle(...wall.spot(i,2.25),.54)
  for(const s of [-1,1]){
    wall.block(terrace,s*3.47,.89,-2.16,3.59,1.3,.65)
    for(let i=0;i<5;i++){
      wall.block(0xc57156,0,.34+i*.165,-1.13-i*.4,3.38,.17,.4)
      wall.block(0xb2624e,s*(10.87+i*.45),.15+i*.247,5.85,1.28,.3,14.92)
      wall.block(0xe3997c,s*(10.34+i*.45),.294+i*.247,5.85,.18,.045,14.93)
    }
    for(let i=0;i<15;i++)layout.obstacle(...wall.spot(s*10.56,i-1),.51)
    for(let i=0;i<3;i++){
      const u=s*(5.82+i*1.5)
      wall.block(terrace,u,.82,-2.22,1.51,1.62,1.31)
      wall.part(leaf,hedge,u,1.97,-2.22,.52,.57,.48)
    }
  }
  for(let j=0;j<5;j++)wall.block(terrace,0,.135+j*.244,13.47+j*.44,21.56,.27,.52)
  for(let i=-10;i<=10;i++)layout.obstacle(...wall.spot(i,13.58),.51)
  for(let i=0;i<14;i++)for(const s of [-1,1]){
    wall.block(0xd09a82,s*4.53,.009,3.21+i*.714,8.93,.017,.36)
  }
}

export function academicDetails(layout,kit,{elevations:m,hedge}){
  art(kit,m)
  central(kit,m)
  groundFronts(kit,m)
  hostelCourt(layout,kit,m,hedge)
}
