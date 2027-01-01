import * as T from 'three'
import {local} from './architecture.js'
import {floor,landing,ramps,westWall,eastWall} from './passage.js'

// North landing of OSM Underpass 1590616681. Match the ground opening to
// the same local axes used by the walls. The diagonal street stays at y=0.
// The centre of the portal at local (-5.2,4.6) is the north endpoint.
// Follow the long section of the tunnel. The panorama sees straight down it.
const [x,z,yaw]=landing,halfWidth=9.8,halfDepth=4.6
export const underpassCutout=`
  if(abs(pos.x-191.)<4.9 && pos.y>367. && pos.y<382.) discard;
  if(abs(pos.x-${x})<11. && abs(pos.y-${z})<6.){
    vec2 off=pos-vec2(${x},${z});
    vec2 well=vec2(dot(off, vec2(${Math.cos(yaw)},${-Math.sin(yaw)})),
                   dot(off, vec2(${Math.sin(yaw)},${Math.cos(yaw)})));
    if(abs(well.x)<${halfWidth} && abs(well.y)<${halfDepth}) discard;
  }`

// A bike-width route through the middle of each photographed stair flight.
// The top face meets the two floor heights, with paint on both edges.
function ramp({block},[lo,hi],width){
  const span=hi-lo,len=Math.hypot(span,floor),angle=Math.atan2(-floor,span)
  const mid=(hi+lo)/2
  function strip(mat,u,v,w,d,h,offset){
    const normal=offset-h/2
    block(mat,mid+u*Math.cos(angle)-normal*Math.sin(angle),
      floor/2+u*Math.sin(angle)+normal*Math.cos(angle),v,w,h,d,angle)
  }
  strip(0xa99686,0,0,len,width,.23,0)
  for(const s of [-1,1]){
    strip(0xffd680,0,s*(width/2-.16),len,.105,.012,.012)
    strip(0xbab0a5,0,s*(width/2-.04),len,.12,.25,.21)
  }
  for(let i=-7;i<=7;i++)strip(0x857469,i*.68,0,.036,width-.47,.005,.005)
}

export function underpass(layout,kit,photos){
  const {block,spot}=local(kit,x,z,yaw)
  const {sandWall:stone,tunnelBrick:brick,sandFloor}=photos.elevations
  const edge=0xe8c9b1,white=0xebe1d6,metal=0x545963
  const light=new T.MeshBasicMaterial({color:0xfff1ca,toneMapped:false})
  ramp({block},ramps.north,6.24)
  // Paved transition from the two footpaths to the ramp lips.
  block(sandFloor,14.68,-.046,0,9.76,.11,6.24)
  block(0xdeb475,9.88,.017,0,.16,.012,6.24)
  for(const s of [-1,1]){
    for(let i=0;i<=25;i++)layout.obstacle(...spot(-halfWidth+i*19.6/25,s*4.55),.43)
    for(const v of [3.49,4.16])layout.obstacle(...spot(9.76,s*v),.43)
  }
  for(let i=1;i<12;i++)layout.obstacle(...spot(-9.76,-4.6+i*9.2/12),.43)
  block(sandFloor,0,floor-.09,0,19.9,.18,9.5)
  block(0x774632,-5.2,floor+.009,4.49,8.3,.018,.17)
  for(let i=0;i<63;i++)block(metal,-9.26+i*.13,floor+.021,4.49,.056,.012,.158)
  // 70l shows wide sandstone steps, a mid-flight landing, planter steps and
  // a luminous strip under a metal safety fence. The depth is estimated.
  for(let i=0;i<24;i++){
    const u=-.34+i*.38+(i>=12?1.02:0),y=floor+(i+1)*(-floor/24)
    for(const s of [-1,1]){
      block(i%2?0xc59478:0xc89273,u,(floor+y)/2,s*3.62,.384,y-floor,1.01)
      block(edge,u-.18,y-.019,s*3.62,.064,.039,1.01)
      if(i===11)block(stone,u+.69,(floor+y)/2,s*3.62,1.04,y-floor,1.01)
    }
    if(i%3===0)for(const s of [-1,1]){
      const w=i===9?2.16:1.14
      block(stone,u+w/2-.19,(floor+y)/2+.29,4.29*s,w,.58+y-floor,.49)
      block(photos.hedge??0x677544,u+w/2-.19,y+.59,4.29*s,w-.1,.1,.29)
      block(light,u+.24,y+.67,4.28*s,.23,.1,.12)
    }
  }
  block(stone,9.79,floor/2,0,.18,-floor,9.24)
  for(let i=0;i<4;i++)block(stone,-7.35+i*4.9,-1.89,-4.68,4.9,4.58,.2)
  for(let i=0;i<2;i++){
    block(stone,1.91+i*5.26,-1.89,4.68,5.26,4.58,.2)
    block(stone,-9.89,-1.89,-2.3+i*4.6,.22,4.58,4.6)
  }
  for(const s of [-1,1]){
    block(light,0,.38,4.56*s,19.66,.082,.089)
    block(edge,0,.46,4.65*s,19.78,.105,.31)
    for(let i=0;i<=12;i++)block(metal,-9.8+i*19.6/12,.85,4.65*s,.044,.91,.044)
    for(let i=0;i<4;i++)block(metal,0,.59+i*.22,4.65*s,19.6,.031,.036)
  }
  block(edge,-9.8,.45,0,.34,.13,9.4)
  block(light,-9.68,.38,0,.08,.082,9.2)
  for(let i=0;i<=6;i++)block(metal,-9.8,.85,-4.6+i*9.2/6,.045,.95,.045)
  for(let i=0;i<4;i++)block(metal,-9.8,.59+i*.22,0,.045,.033,9.2)
  // The tread-to-passage turn leads under the roadway. The brick piers,
  // cream beam and coffered soffit frame 70f. Keep the light sources local
  // to the surfaces so the tunnel doesn't add shadow-casting lights.
  for(const u of [-9.38,-1.02]){
    block(brick,u,-2.15,4.7,.74,4.1,.81)
    block(edge,u,-.5,4.58,.85,.43,.92)
  }
  block(white,-5.2,-.61,4.76,9.14,1.14,1.29)
  for(let i=0;i<4;i++){
    const u=-8.59+i*2.26
    block(brick,u,.63,4.59,2.24,1.39,.64)
    block(0xb98972,u-1.12,.63,4.5,.12,1.39,.89)
    block(0x9c6957,u,1.34,4.59,2.26,.068,.71)
  }
  const right=westWall,left=eastWall
  for(let i=1;i<right.length;i++){
    for(const [chain,s] of [[right,-1],[left,1]]){
      const [a,b]=chain[i-1],[c,d]=chain[i]
      const side=local(kit,(a+c)/2,(b+d)/2,-Math.atan2(d-b,c-a)),w=Math.hypot(a-c,b-d)
      const n=Math.ceil(w/5.3)
      side.block(0x544b44,0,-3.99,s*.138,w,.36,.08)
      side.block(0x756761,0,-1.05,s*.13,w,.4,.12)
      for(let k=0;k<n;k++){
        const along=((k+.5)/n-.5)*w
        side.block(0x927862,along,-2.43,s*.134,.17,2.87,.16)
        side.block(metal,along,-1.25,s*.21,1.32,.15,.12)
        side.block(light,along,-1.28,s*.29,1.18,.075,.054)
        side.block(0xdfc88c,along,-3.76,s*.218,.09,.18,.025)
      }
      for(let j=0;j<n;j++)side.block(brick,((j+.5)/n-.5)*w,-2.16,0,w/n+.07,4.14,.22)
      side.block(metal,0,-1.2,s*.13,w,.065,.05)
    }
    const a=(left[i-1][0]+right[i-1][0])/2,b=(left[i-1][1]+right[i-1][1])/2
    const c=(left[i][0]+right[i][0])/2,d=(left[i][1]+right[i][1])/2
    const corridor=local(kit,(a+c)/2,(b+d)/2,-Math.atan2(d-b,c-a)),w=Math.hypot(a-c,b-d)
    corridor.block(0x948980,0,-.46,0,w+1.2,.8,9.1)
    corridor.block(sandFloor,0,floor-.12,0,w+2,.238,9.1)
    const sections=Math.ceil(w/2.2)
    for(let j=0;j<sections;j++)corridor.block(white,((j+.5)/sections-.5)*w,-1.01,0,.24,.34,8.3)
  }
  // At 367 m way 1590616681 meets the uncovered way 1590616680. The
  // footpath runs south before it turns west. Reuse the observed north
  // tread spacing here, as no close-up is available for this flight.
  const far=local(kit,191,367,0)
  // Wall returns close the offset between the mapped tunnel and the
  // wider open stairwell. Keep the beam above the rider's head.
  far.block(stone,-4.72,-2.08,.02,.5,4.18,.47)
  far.block(stone,4.18,-2.08,.02,1.52,4.18,.47)
  far.block(white,-.65,-.56,.05,8.6,1.14,.55)
  far.block(white,0,.15,0,9.92,.3,.48)
  for(let i=0;i<=6;i++)far.block(metal,-4.92+i*1.64,.77,0,.052,1.02,.052)
  for(let i=0;i<4;i++)far.block(metal,0,.54+i*.22,0,9.86,.035,.035)
  ramp(local(kit,191,0,-Math.PI/2),ramps.south,6.4)
  far.block(sandFloor,0,-.046,19.93,6.4,.11,9.86)
  far.block(0xdeb475,0,.017,15.08,6.4,.012,.16)
  far.block(sandFloor,0,floor-.09,7.5,10,.18,15.25)
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)far.block(stone,4.97*s,-1.95,2.5+5*i,.22,4.5,5)
    far.block(light,s*4.83,.31,7.5,.08,.09,15)
    for(let i=0;i<4;i++)far.block(metal,s*4.92,.54+i*.22,7.5,.035,.035,15)
    for(let i=0;i<=10;i++)far.block(metal,s*4.92,.78,1.5*i,.052,1.02,.052)
    for(let i=0;i<=19;i++)layout.obstacle(...far.spot(s*4.9,i*15/19),.43)
    for(const u of [3.55,4.22])layout.obstacle(...far.spot(s*u,15),.43)
  }
  for(let i=1;i<=11;i++)layout.obstacle(...far.spot(-4.9+i*9.8/12,0),.43)
  for(let i=0;i<24;i++){
    const v=5.05+i*.38+(i>=12?1.02:0),rise=-floor*(i+1)/24
    for(const s of [-1,1]){
      far.block(0xc18f75,s*4.06,floor+rise/2,v,1.72,rise,.39)
      far.block(edge,s*4.06,floor+rise-.019,v-.179,1.72,.04,.062)
      if(i===11)far.block(stone,s*4.06,floor+rise/2,v+.69,1.72,rise,1.04)
    }
  }
  far.block(stone,0,floor/2,14.99,9.84,-floor,.24)
  // Direction boards are gameplay aids. Keep the line of sight clear at
  // both exits and label the turn before a rider reaches the north landing.
  if(kit.label){
    const board=(wall,text,u,h,v,w)=>wall.label(text,u,h,v,w,.55,'#fff6db','#185649')
    for(const [pos,angle,destination,exit] of [[spot(9.87,0),yaw+Math.PI/2,'HOSTELS','C BLOCK'],
                                             [[191,382.07],0,'C BLOCK','HOSTELS']]){
      const gate=local(kit,...pos,angle)
      for(const s of [-1,1])gate.block(metal,s*3.56,1.76,0,.13,3.52,.16)
      gate.block(metal,0,3.37,0,7.27,.75,.18)
      board(gate,'UNDERPASS   •   '+destination,0,3.38,.1,6.99)
      board(local(kit,...gate.spot(0,-.1),Math.PI+angle),'EXIT   •   '+exit,0,3.38,0,6.99)
    }
    board(local(kit,...spot(-9.62,0),yaw+Math.PI/2),'←   HOSTELS',0,floor+1.54,0,3.35)
    board(local(kit,...spot(-5.2,-4.51),yaw),'C BLOCK   →',0,floor+1.54,0,3.35)
    board(local(kit,...spot(-5.2,5.44),yaw),'EXIT   •   C BLOCK',0,-.72,0,4.1)
    board(local(kit,190.35,366.75,Math.PI),'EXIT   •   HOSTELS',0,-.91,0,4.1)
  }
  block(0x1b856f,-1.48,floor+.36,4.04,.44,.72,.46)
  block(0x155847,-1.48,floor+.76,4.04,.51,.14,.5)
}
