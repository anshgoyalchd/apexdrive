import mapped from './osm-reference.json' with {type:'json'}

// Zones are separate from the building inventory. Some are nested, such as
// the theatre inside the park. Keep the way IDs to make future edits traceable.
export const zones=mapped.zones.map(zone=>{
  const xs=zone.path.map(p=>p[0]),zs=zone.path.map(p=>p[1])
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
  return {...zone,left,right,top,bottom,x:(left+right)/2,z:(top+bottom)/2}
})
export const feature=id=>zones.find(zone=>zone.id===id)
export const poi=id=>mapped.points.find(p=>p.id===id)
export const fountain=feature(1216904619)
export const court=feature(1171107395)
export const field=feature(1590616728)
export const central=feature(1216904624)
export const bGarden=feature(1590616689)
export const dGarden=feature(1590616684)
export const way=b=>Number(b.id.split('/')[1])
export const tuckRow=1590616654
export const kiosks=new Set([1216904614,1216904615,1590616661,1590616662,1590616663])
export const retail=b=>way(b)===tuckRow||way(b)===1590616651||kiosks.has(way(b))

// These are public location markers. A point near a hostel or bank need
// not correspond to its entrance, so do not use it as a collision volume.
export const markers=mapped.points.map(({id,name,position})=>[
  id===4393950585?'SBI ATM':id===4393950584?'SBI':id===4393899629?'LC Girls Hostel':name.split(' (')[0],
  ...position
])
for(const [name,id] of [['Basketball',1171107395],['Volleyball',1590616725],['Medical Centre',1216904632],
  ['Water tower',1171107386],['Amphitheatre',1585848211],['Cricket',1590616721]]){
  const {x,z}=feature(id)
  markers.push([name,x,z])
}

export function inside([x,z],ring){
  let hit=false
  for(let i=1;i<ring.length;i++){
    const [a,b]=ring[i-1],[c,d]=ring[i]
    if((b>z)!=(d>z) && x<(c-a)*(z-b)/(d-b)+a)hit=!hit
  }
  return hit
}
export function contains(zone,x,z){
  return x>=zone.left&&x<=zone.right&&z>=zone.top&&z<=zone.bottom&&inside([x,z],zone.path)
}
export function within(x,z,cx,cz,angle){
  const dx=x-cx,dz=z-cz
  return [dx*Math.cos(angle)-dz*Math.sin(angle),dx*Math.sin(angle)+dz*Math.cos(angle)]
}
export function world(cx,cz,angle,u,v){
  return [cx+u*Math.cos(angle)+v*Math.sin(angle),cz-u*Math.sin(angle)+v*Math.cos(angle)]
}
// The parking stripes follow the longest straight side of each surveyed lot.
export const lots=zones.filter(z=>z.kind==='parking').map(z=>{
  let longest=0,angle=0
  for(let i=1;i<z.path.length;i++){
    const [a,b]=z.path[i-1],[c,d]=z.path[i],length=Math.hypot(c-a,d-b)
    if(length>longest){longest=length;angle=-Math.atan2(d-b,c-a)}
  }
  const points=z.path.map(([x,y])=>within(x,y,z.x,z.z,angle))
  const us=points.map(p=>p[0]),vs=points.map(p=>p[1])
  return {...z,angle,u0:Math.min(...us),u1:Math.max(...us),v0:Math.min(...vs),v1:Math.max(...vs)}
})
export const isLot=(x,z)=>lots.some(zone=>contains(zone,x,z))
export const onCourt=(x,z)=>contains(court,x,z)||contains(feature(1590616725),x,z)
export const promenade=[[432,6],[480,8],[480,28],[432,21],[432,6]]
export const forecourt=(u,v)=>world(510.2,-287.37,-.18,u,v)
// Keep procedural planting off the photographed steps and approaches.
// Each rectangle starts at its wall and extends out towards the kerb.
export const aprons=[
  [510.2,-287.37,-.18,28.4,19],[517.4,-322.3,Math.PI-.223,23.8,17,-8.5],
  [235.83,40.32,-.0706,12,12],[160.8,30.83,-.06,30,18],
  [-53.95,-97.8,-.615,19,29],[-316.55,-272.4,.982,15,17],
  [-269.35,-329.1,.963,16,19],[-205.75,-267.94,2.553,44,14],
  [-191,-368,.962,19,18,0,-8.7],[-474.66,19.5,1.496,31,9],
  [283,-26.45,Math.PI-.02,14,4],[299.4,205.8,-1.607,15,18],
  [-318.45,-219,-2.135,15,23],[533,6.3,-1.607,12,24],
  [267.97,-74.7,1.521,12,11],[295,314,-1.605,14,20]
]
export function onApron(x,z,pad=0){
  for(const [a,b,yaw,w,d,start=0,offset=0] of aprons){
    if(Math.abs(x-a)>50+pad||Math.abs(z-b)>50+pad)continue
    const [u,v]=within(x,z,a,b,yaw)
    if(Math.abs(u-offset)<w/2+pad&&v>=start-pad&&v<=start+d+pad)return true
  }
  return false
}
export function keepClear(x,z){
  if(x>=188&&x<=220&&z>=302&&z<=321)return true
  if(x>=185&&x<=197&&z>=366&&z<=393)return true
  if(x> -310&&x< -191&&z> -264&&z< -173){
    const [u,v]=within(x,z,-261,-238,-.57)
    if(Math.abs(u)<12&&Math.abs(v)<74||u> -6&&u<79&&Math.abs(v)<7)return true
  }
  if(Math.hypot(x-117.5,z-523.1)<25)return true
  if(atReception(x,z)||onApron(x,z,4))return true
  const [u,v]=within(x,z,-191,-368,.962)
  if(u> -42&&u<39&&v> -2&&v<32)return true
  return (x> -94&&x< -35&&z> -108&&z< -68)||(x> -327&&x< -288&&z> -284&&z< -248)
}
export function atReception(x,z){
  if(x<440||x>580||z< -338||z> -250)return false
  const [u,v]=within(x,z,510.2,-287.37,-.18)
  return Math.abs(u)<58&&v> -3&&v<20||Math.abs(u)<14&&v> -46&&v< -27
}
export function onPlaza(x,z){
  if(onApron(x,z))return true
  if(Math.abs(x-282+.05*(z-120))<9&&Math.abs(z-120)<17)return true
  return Math.hypot(x-fountain.x,z-fountain.z)<12.7||contains(feature(1585848211),x,z)
    ||(x>432&&x<480&&inside([x,z],promenade))
    ||(x>591&&x<604&&z>=-9&&z<64)||(x>426&&x<471&&z>=-268&&z< -246)
}

export function* bays(lot){
  const {x,z,u0,u1,v0,v1,angle,id}=lot
  const big=id===1273070039
  const w=big?3.75:2.72,d=big?11.5:5.05
  const side=v1-v0<d*2+5?1:2
  for(let k=0;k<side;k++){
    const v=k?v1-d/2-.8:v0+d/2+.8
    for(let u=u0+w*.6;u<u1-w*.5;u+=w){
      if(![-1,1].every(i=>[-1,1].every(j=>contains(lot,...world(x,z,angle,u+i*w*.46,v+j*d*.48)))))continue
      yield {u,v,w,d,big,k,center:world(x,z,angle,u,v)}
    }
  }
}
