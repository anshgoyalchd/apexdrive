import * as T from 'three'
import {local} from './architecture.js'
import survey from './reconstruction.json' with {type:'json'}

const panel=new T.PlaneGeometry(),round=new T.CylinderGeometry(1,1,1,16)
const bush=new T.IcosahedronGeometry(1,1),flower=new T.IcosahedronGeometry(1,0)
const ivory=0xf8f3e9,stone=0xbaa197,cap=0x937e72,red=0xa14737

export function reception(layout,kit,{entrance,hedge}){
  const {spot,block,part}=local(kit,510.2,-287.37,-.18)
  const H=survey.roof.A1
  // The lower doors are in the measured survey atlas. Scene 9's up face
  // continues the same elevation above the third row of windows.
  block(red,0,19.78,.19,19.2,18.6,.52)
  for(let j=0;j<5;j++){
    const y=10.94+3.43*j
    part(panel,entrance.rows[[0,1,0,2,3][j]],0,y+1.71,.52,19.2,3.43,1)
    // Recess the photographed band behind a projecting sill and drip edge.
    block(0x51382d,0,y+.14,.58,19.15,.21,.12)
    block(0xdacabc,0,y+.27,.715,19.15,.07,.31)
    block(0xf6f1e9,0,y+.063,1.91,19.54,.07,.055)
    block(ivory,0,y,1.09,19.5,.22,1.63)
    block(0x8a6955,0,y-.136,1.01,19.45,.065,1.31)
  }
  block(ivory,0,4.97,.94,19.5,.19,1.3)
  block(ivory,0,H-.56,1.07,19.6,2.35,1.94)
  block(red,0,H+.46,1.11,19.8,.22,2.01)
  block(0xeee8de,0,H-.03,2.18,10.8,1.83,.33)
  // Both wings share the photographed roof board.
  part(panel,entrance.board,0,H-.03,2.37,10.65,1.7,1)
  for(const s of [-1,1]){
    block(entrance.brick,s*11.55,H/2+.29,1,4.01,H+.58,2.14)
    block(ivory,s*11.55,H+.66,1,4.05,.16,2.21)
    for(let j=0;j<7;j++){
      block(0x692e22,s*12.64,4.7+j*3.48,2.09,.58,1.2,.09)
      block(0x333837,s*12.64,4.7+j*3.48,2.14,.39,1,.05)
      block(ivory,s*12.64,4.09+j*3.48,2.17,.61,.068,.16)
    }
    // Side flights rise outwards, with a level break in the middle.
    for(const [x,y,n] of [[5.05,1.65,13],[12.46,3.6,11]]){
      const run=n*.424,rise=n*.15,end=x+run
      for(let i=0;i<n;i++){
        const h=y+.15*(i+1)
        block(stone,s*(x+.424*(i+.5)),h/2,3.31,.428,h,3.52)
      }
      const len=Math.hypot(run,rise),angle=s*Math.atan2(rise,run)
      block(ivory,s*(x+run/2),y+rise/2+.46,5.18,len+.12,1.07,.43,angle)
      block(cap,s*(x+run/2),y+rise/2+1.03,5.18,len+.14,.085,.47,angle)
      const extent=n===13?12.46:21.1
      block(ivory,s*(end+extent)/2,(y+rise+.98)/2,5.18,extent-end+.24,y+rise+.98,.43)
      block(stone,s*(end+extent)/2,(y+rise)/2,3.28,extent-end+.01,y+rise,3.53)
      block(cap,s*(end+extent)/2,y+rise+1.005,5.18,extent-end+.16,.08,.48)
    }
    for(let i=0;i<9;i++)layout.obstacle(...spot(s*(12.4+i),5),.54)
    // Clipped topiary in paired beds, leaving a clear sight line up the steps.
    block(0x605848,s*21.6,.095,7.47,17.8,.19,3.48)
    block(hedge,s*21.6,.32,8.78,17.8,.51,.6)
    for(let j=0;j<7;j++){
      const u=s*(13.6+j*2.63)
      part(round,0x654737,u,.69,7.53,.086,1.24,.086)
      block(hedge,u,1.62,7.53,1.91,1.37,1.57)
      part(bush,hedge,u,1.48,7.53,1.18,.81,.94)
      for(let k=-2;k<=2;k++)part(bush,hedge,u+k*.38,2.17+.045*Math.sin(k*2+j),7.55,.51,.24,.79)
      layout.obstacle(...spot(u,7.53),.79)
    }
    for(let j=0;j<20;j++)block(j%2?ivory:0x343538,s*(13.1+j*.91),.14,9.33,.91,.27,.33)
  }
  // Eleven stone risers. The upper one continues back to the doors.
  for(let i=0;i<11;i++){
    const d=10.28-.419*i,w=24.25-.45*i,h=.15*(i+1)
    block(stone,0,h/2,d/2,w,h,d)
    part(panel,entrance.riser,0,h-.075,d+.009,w,.148,1)
    block(0x745f51,0,h-.07,d,w,.042,.03)
    block(0xd8bfb1,0,h-.016,d+.02,w+.025,.039,.062)
  }
  for(let i=-12;i<=12;i++)layout.obstacle(...spot(i,10.05),.54)
  for(const s of [-1,1])for(let i=0;i<5;i++)layout.obstacle(...spot(12*s,5.65+i),.54)

  // White frames and deep reveals on either side follow the actual OSM
  // offsets. Neither wing is coplanar with the projecting entrance.
  for(const [x,z,yaw,w] of [[485.19,-295.21,-.204,25.6],[537.99,-283.97,-.213,28.64]]){
    const wing=local(kit,x,z,yaw)
    for(let j=0;j<=8;j++){
      wing.block(ivory,0,j*H/8,.54,w,.35,1.29)
      if(j<8)for(let k=0;k<5;k++){
          const u=(k-2)*w/5,low=j*H/8
          wing.block(0xbca592,u,low+.37,.58,w/5-.45,.13,.34)
          wing.block(0x6e5750,u,low+H/8-.22,.54,w/5-.48,.09,.19)
          wing.block(0xebe1d7,u,low+H/16,.64,.095,H/8-.36,.28)
        wing.part(panel,(j+k)%3?entrance.bay:entrance.baySun,(k-2)*w/5,(j+.5)*H/8,.44,w/5,H/8,1)
      }
    }
    for(let j=0;j<=5;j++)wing.block(ivory,(j/5-.5)*w,H/2,.68,j%5===0?1.15:.51,H,1.26)
    wing.block(ivory,0,H-.11,.77,w+1.17,1.04,1.46)
    for(let j=0;j<5;j++)for(let k=0;k<3;k++){
      const u=(k-1)*w*.2+1.18*(j%2?1:-1),y=4.1+3.65*j
      wing.block(0xe0dace,u,y,.77,.91,.66,.71)
      wing.block(0x777573,u,y,1.14,.56,.48,.036)
    }
  }
  for(const [x,z,yaw,w] of [[460.51,-300.15,-.185,25.51],[563.65,-276.1,-.203,24.48]]){
    const wing=local(kit,x,z,yaw)
    for(let j=0;j<=8;j++){
      const band=j<6?0xc35245:ivory
      wing.block(band,0,j*H/8,.41,w,j<6?1.46:.58,1.51)
    }
    for(const u of [-1,0,1]){
      wing.block(0xc35245,u*(w/2-1),H*.375,.44,2.06,H*.75,1.72)
      wing.block(ivory,u*(w/2-1),H*.875,.44,1.8,H*.25,1.72)
    }
  }
  coveredDrive(layout,kit,entrance,hedge)
}

// Scene 5, opposite side of A1. The roof spans a live service lane.
// Place only the two outside lines of supports at ground level.
function coveredDrive(layout,kit,entrance,hedge){
  const hall=local(kit,517.4,-322.3,Math.PI-.223)
  const {part,block,spot}=hall
  block(ivory,0,9.22,0,23.8,.79,17.2)
  block(0xcac2b6,0,9.73,0,23.94,.22,17.26)
  block(ivory,0,4.5,-8,23.52,9,.8)
  part(panel,entrance.rear,0,4.32,-7.53,14.65,5.56,1)
  for(let i=0;i<10;i++){
    const d=4.16-.296*i
    block(stone,0,.08+i*.153,-8.2+d/2,22.7,.16,d)
    block(0x89776e,0,.11+i*.153,-8.2+d,22.72,.04,.04)
  }
  for(let u=-11;u<=11;u++)layout.obstacle(...spot(u,-4.32),.52)
  for(const s of [-1,1]){
    for(const v of [-5.16,5.92])for(const u of [6.52,8.27]){
      part(round,ivory,s*u,4.47,v,.64,8.94,.64)
      if(!layout.roadGrade(...spot(s*u,v)))layout.obstacle(...spot(s*u,v),.65)
    }
    for(let i=0;i<8;i++){
      const u=s*(4.6+.9*i),y=i<5?1.08:.47,v=i<5?-6.11:-4.97
      part(round,0xb95b32,u,y+.21,v,.224,.42,.224)
      part(round,0xdb7540,u,y+.41,v,.262,.086,.262)
      part(bush,hedge,u,y+.53,v,.32,.19,.29)
      for(let j=0;j<5;j++)part(flower,i%2?0xd03266:0x902569,u+.18*Math.sin(j*5),y+.67,v+.16*Math.cos(j*5),.084,.08,.08)
    }
  }
}
