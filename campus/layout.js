import {inside,isLot,onCourt,onPlaza,zones,contains} from './sites.js'
import {alignRoads} from './road-clearance.js'
import {clamp} from '../physics.js'
import survey from './reconstruction.json' with {type:'json'}
import westFootprints from './west-footprints.json' with {type:'json'}
import {starts as passageStarts,north,inRamp} from './passage.js'

// Local metres, east +X and north -Z. The bounds include the western
// buildings and trim the long road stubs beyond the downloaded district.
export const bounds=[-765,-610,712,704]
export const gateYaw=Math.PI+Math.atan2(9,38)
export const gate=(across,along)=>[644+Math.cos(gateYaw)*across+Math.sin(gateYaw)*along,
  -308+Math.sin(gateYaw)*across-Math.cos(gateYaw)*along]
export const places=[
  ['Gate 1',...gate(-5.1,-29),gateYaw],
  ['A1',554,-258,-1.38],
  ['B1',310,-86,.023],
  ['Star Library',-307,-260,.534],
  ['C Block',277,296,.055],
  ['Hostels',156,580,-Math.PI/2+.037],
  ['Parking',...gate(-26,89),gateYaw],
  ['Tuck Shops',...survey.stations[41],1.612],
  ['Fountain Park',372,-58,Math.PI/2+.054],
  ['Sports Complex',-465,-43,Math.PI+.013],
  ['Central Ground',282,245,.0565],
  ['A2',...survey.stations[10],Math.PI+.046]
]
export const destinations=[...places,...passageStarts]
export const tourScenes=[3,9,15,19,21,52,40,41,26,73,69,10,70,70]
// Approximate the parking apron visible in the aerial view and the
// entrance from the east side of the approach. Coordinates follow Gate 1.
export const parking=[[-76,75],[-16,75],[-16,96],[-5,96],[-5,109],[-16,109],[-16,135],[-76,135],[-76,75]].map(a=>gate(...a))
export const inParking=(x,z)=>isLot(x,z)||insidePractice(x,z)
export const insidePractice=(x,z)=>x>610&&z< -150&&z> -260&&inside([x,z],parking)
const metric=([lon,lat])=>[(lon-76.573)*111320*Math.cos(30.769*Math.PI/180),(30.769-lat)*111320]
export function nearest([x,z],[u,v],px,pz){
  const dx=u-x,dz=v-z
  const t=clamp(((px-x)*dx+(pz-z)*dz)/(dx*dx+dz*dz||1),0,1)
  const a=x+dx*t,b=z+dz*t
  return {x:a,z:b,d:Math.hypot(a-px,b-pz)}
}
export function makeLayout(data,inventory){
  const buildings=[],sourceRoads=[],segments=[],edges=[],solids=[],entrances=[]
  let perimeter
  for(const f of data.features){
    const {geometry:g,properties:p}=f
    if(g.type==='Polygon'){
      const info=inventory.buildings.find(b=>b.id===f.id)
      const rings=g.coordinates.map(r=>r.map(metric))
      if(!info){perimeter=rings[0];continue}
      const pts=rings[0]
      // A1, scene 5. The two outer vertices trace the reception canopy.
      // Use its recessed wall for both the building mesh and collisions.
      if(f.id==='way/441673347')pts.splice(15,2)
      const xs=pts.map(v=>v[0]),zs=pts.map(v=>v[1])
      const box=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
      buildings.push({...info,rings,box,kind:p.building,arcade:f.id==='way/1590616687'})
    }else if(g.type==='LineString'){
      const foot=['steps','path','footway','pedestrian'].includes(p.highway)
      const width=foot?2.6:({trunk:10,tertiary:8,residential:7,track:4.2})[p.highway]||8.4
      sourceRoads.push({id:f.id,path:g.coordinates.map(metric),width,kind:foot?'path':p.highway})
    }
  }
  // Tour-derived outlines are already in the game's local coordinate frame.
  buildings.push(...westFootprints)
  const enclosed=buildings.filter(b=>!b.arcade)
  for(const {rings} of enclosed)for(const ring of rings){
    for(let i=1;i<ring.length;i++)edges.push({a:ring[i-1],b:ring[i]})
  }
  const roads=alignRoads(sourceRoads)
  for(const road of roads){
    // Connect the paved walk to the open end of the new ramp, not the
    // fence. Preserve the two mapped junctions at either end of the way.
    if(road.id==='way/1590616682'){
      const p=road.path
      road.path=[p[0],p[1],[222.7,305.7],[221.4,309.1],[219.6,310.8],
        north(17,0),north(9.8,0),north(-1.2,0),p.at(-1)]
      road.width=5
    }
    if(road.id==='way/1590616680')road.width=5
    // The crossing has its own floor below the road. Never paint a path
    // or generate grass, kerbs or extra tyre grip above its roof.
    if(road.id==='way/1590616681')continue
    const {path,width,kind}=road
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i]
      segments.push({a,b,width,kind,len:Math.hypot(b[0]-a[0],b[1]-a[1])})
    }
  }
  // Index local road and collision queries once. Include the entire contact
  // radius so queries only need the current cell, even across cell edges.
  const grid=new Map(),cell=x=>Math.floor(x/20)
  function index(item,type,[x,z],[u,v],margin){
    for(let i=cell(Math.min(x,u)-margin);i<=cell(Math.max(x,u)+margin);i++)
      for(let j=cell(Math.min(z,v)-margin);j<=cell(Math.max(z,v)+margin);j++){
        const k=i*10000+j
        if(!grid.has(k))grid.set(k,{edges:[],roads:[],objects:[]})
        grid.get(k)[type].push(item)
      }
  }
  const empty={edges:[],roads:[],objects:[]}
  const nearby=(x,z)=>grid.get(cell(x)*10000+cell(z))||empty
  for(const s of segments)index(s,'roads',s.a,s.b,s.width/2+1.26)
  for(const e of edges)index(e,'edges',e.a,e.b,1.3)
  function building(x,z){
    return enclosed.find(({rings,box:[l,t,r,b]})=>x>=l&&x<=r&&z>=t&&z<=b&&
      inside([x,z],rings[0])&&!rings.slice(1).some(h=>inside([x,z],h)))
  }
  function closest(x,z,driveOnly=false){
    let dist=Infinity,result
    for(const s of segments){
      if(driveOnly && s.kind==='path')continue
      const hit=nearest(s.a,s.b,x,z)
      if(hit.d<dist){dist=hit.d;result={...hit,...s}}
    }
    return result
  }
  function roadGrade(x,z){
    let grade=0
    for(const s of nearby(x,z).roads){
      const d=nearest(s.a,s.b,x,z).d
      if(d<s.width/2 && s.kind!=='path')return 2
      if(d<s.width/2+1.25)grade=1
    }
    return grade
  }
  function surface(x,z){
    const road=roadGrade(x,z)
    if(road===2||inParking(x,z))return 2
    return road||Number(onCourt(x,z)||onPlaza(x,z))
  }
  function obstacle(x,z,r){
    const o={x,z,r}
    solids.push(o);index(o,'objects',[x,z],[x,z],r+1.15)
  }
  function blocked(x,z){
    return building(x,z)||zones.some(q=>q.kind==='water'&&contains(q,x,z))||nearby(x,z).objects.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.23)
  }
  function resolve(p){
    const [l,t,r,b]=bounds
    function contact(x,z){
      const dx=x-p.x,dz=z-p.z,r=Math.hypot(dx,dz)||1
      p.x=x;p.z=z
      const speed=Math.abs(p.speed),side=Math.sign(p.speed)
      if(!Number.isFinite(p.course)){p.speed=0;p.bump=Math.min(1,speed/15);return}
      const nx=dx/r,nz=dz/r,vx=Math.sin(p.course)*side,vz=-Math.cos(p.course)*side
      const inward=-(vx*nx+vz*nz)
      if(inward<=0)return
      const impact=speed*inward
      if(speed>2)p.bump=Math.max(p.bump,Math.min(1,(impact+speed*.1)/15))
      if(inward>.68||speed<1.5){p.speed=0;return}
      p.speed=side*Math.max(0,speed*Math.sqrt(1-inward*inward)-.28*impact)
      p.course=Math.atan2(side*(vx+nx*inward),-side*(vz+nz*inward))
      p.yaw=p.course+p.driftAngle
    }
    const x=clamp(p.x,l+1,r-1),z=clamp(p.z,t+1,b-1)
    if(x!==p.x||z!==p.z)contact(x,z)
    function circle(cx,cz,r){
      const dx=p.x-cx,dz=p.z-cz
      if(Math.abs(dx)>=r||Math.abs(dz)>=r)return
      const d=Math.hypot(dx,dz)
      if(d<r)contact(cx+(d?dx/d:1)*r,cz+(d?dz/d:0)*r)
    }
    const local=nearby(x,z)
    for(const e of local.edges){
      const hit=nearest(e.a,e.b,p.x,p.z)
      if(hit.d<.88)circle(hit.x,hit.z,.88)
    }
    for(const o of local.objects)circle(o.x,o.z,o.r+.51)
  }
  const safe=(x,z)=>!building(x,z)&&!zones.some(q=>q.kind==='water'&&contains(q,x,z))&&!nearby(x,z).objects.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+1.1)&&
    !nearby(x,z).edges.some(e=>nearest(e.a,e.b,x,z).d<1.15)
  // Sample walking routes after placing lamp posts, trees and vehicles.
  function walkable(x,z,crossing=false){
    const cell=nearby(x,z)
    return (crossing||roadGrade(x,z)!==2)&&!inRamp(x,z)&&!building(x,z)&&
      !cell.objects.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.39)&&
      !cell.edges.some(e=>nearest(e.a,e.b,x,z).d<.38)&&
      !zones.some(q=>q.kind==='water'&&contains(q,x,z))
  }
  function spawn(index){
    const [name,x,z,yaw]=destinations[index]
    // These starts face the ramp from the footpath. Snapping to the
    // nearest vehicle road would place the rider behind the side rail.
    if(index>=places.length)return {x,z,yaw,name}
    if((inParking(x,z)||name==='Fountain Park')&&safe(x,z))return {x,z,yaw,name}
    const choices=segments.filter(s=>s.kind!=='path').map(s=>({...nearest(s.a,s.b,x,z),s})).sort((a,b)=>a.d-b.d)
    const pos=choices.find(q=>safe(q.x,q.z))
    return {x:pos.x,z:pos.z,yaw,name}
  }
  // Actual pool edges stop the rider. The irregular western pond is not
  // a solid cylinder, so collisions there follow each shoreline segment.
  for(const water of zones.filter(zone=>zone.kind==='water')){
    for(let i=1;i<water.path.length;i++){
      const a=water.path[i-1],b=water.path[i]
      index({a,b},'edges',a,b,1.3)
    }
  }
  return {perimeter,roadGrade,roads,buildings,segments,obstacle,solids,closest,building,blocked,surface,resolve,spawn,safe,walkable,entrances}
}
