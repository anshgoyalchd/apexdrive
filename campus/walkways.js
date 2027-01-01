import {clamp} from '../physics.js'
import {gate,gateYaw} from './layout.js'
import {world,within} from './sites.js'
import survey from './reconstruction.json' with {type:'json'}

const walks=new Set([1171107387,1171107388,1171107390,1171107391,1171107394,1171107396,
  1171107397,1171107398,1590616659,1590616700,1590616701,1590616702])
const streets=new Set([733440059,733440061,733440065,734321321,734321322,734360095,734360099,
  734360101,734360102,734716699,744528317,1051428730,1102485688,1102486132,1102489370,
  1102486130,1102494074,1102495120,1171107385,1171272463,1171272465,1590616653])

// Centre, outward angle, first riser distance, tread, rise, count, approach,
// door plane, lateral offset. End inside the opaque door, out of sight.
const steps=[
  ['A1',510.2,-287.37,-.18,10.28,.419,.15,11,13.4,.515,-.55,1.09],
  ['A2',602.4,-86,-1.594,7.67,.356,.186,16,10,1.02,0,1.31],
  ['A3',533,6.3,-1.607,1.9,.298,.145,5,4,.61],
  ['B1',267.97,-74.7,1.521,1.9,.298,.145,5,3.6,.4],
  ['B2',283,-26.45,Math.PI-.02,1.45,.124,.18,5,1.72,.81],
  ['B3',235.83,40.32,-.0706,7.04,.342,.186,13,8.15,.61,-.84,.42],
  ['B5',-53.95,-97.8,-.615,7,7/17,.17,17,9,.64],
  ['D1',-205.75,-267.94,2.553,5.06,4.62/15,.17,15,7,.55,2.32],
  ['Star Library',-316.55,-272.4,.982,8.55,5/6,.17,6,9.8,3.91,-1.8],
  ['D7',-269.35,-329.1,.963,4.5,4.5/12,.17,12,6,.62],
  ['D8',-191,-368,.962,8.79,8.3/20,.17,20,10.8,.78,-4.08]
]

export const gateCrossing=29.5
const crossings=[
  [506,-267],[567,-76],[474,2],[452,1],[234,54],[209,54],[160,49],[277,-74],[310,-85],
  [280,206],[275,314],[188,199],[-185,-92],[-196,-296],[-302,-262],[-250,-314],
  [154,582],[-465,-43],[326,-35],[283,167],[180,290],[510,42],[-64,-79]
]

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function segment(a,b,extra={}){
  const length=distance(a,b),dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
  return {a,b,x:a.x,z:a.z,length,dx,dz,yaw:Math.atan2(dx,dz),traffic:new Set(),...extra}
}
export const otherEnd=(path,node)=>node===path.a?path.b:path.a

// Build once after trees, parked vehicles and security hardware have been
// placed. Connect only short, clear lines of sight, except for the marked
// crossings and the stairs that intentionally pass the bike's colliders.
export function walkingNetwork(layout){
  const nodes=[],paths=[],stripes=[],doors=[],grid=new Map()
  const cell=x=>Math.floor(x/10)
  function neighbours(x,z,fn){
    for(let i=cell(x)-1;i<=cell(x)+1;i++)for(let j=cell(z)-1;j<=cell(z)+1;j++){
      const bucket=grid.get(i*10000+j)
      if(bucket)for(const n of bucket)fn(n)
    }
  }
  function point([x,z],type='path',exact=false){
    if(!layout.walkable(x,z))return
    let near
    neighbours(x,z,n=>{if(Math.hypot(n.x-x,n.z-z)<(exact?.12:1.28))near=n})
    if(near)return near
    const n={x,z,type,edges:[]},key=cell(x)*10000+cell(z)
    if(!grid.has(key))grid.set(key,[])
    grid.get(key).push(n)
    nodes.push(n)
    return n
  }
  function link(a,b,extra){
    const path=segment(a,b,extra)
    a.edges.push(path);b.edges.push(path);paths.push(path)
    return path
  }
  function clear(a,b,crossing=false){
    const n=Math.ceil(distance(a,b)/.25)
    for(let i=1;i<n;i++){
      if(!layout.walkable(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,crossing))return false
    }
    return true
  }
  function line([x,z],[u,v],offset=0){
    const len=Math.hypot(u-x,v-z)
    if(len<.5)return
    const dx=(u-x)/len,dz=(v-z)/len,n=Math.ceil(len/5.8)
    for(let i=0;i<=n;i++){
      const at=off=>[x+dx*len*i/n+dz*off,z+dz*len*i/n-dx*off]
      if(!point(at(offset))&&offset)point(at(offset+Math.sign(offset)*.8))
    }
  }
  function crossing(left,right,paint){
    if(!layout.walkable(...left)||!layout.walkable(...right))return false
    const a={x:left[0],z:left[1]},b={x:right[0],z:right[1]}
    if(!clear(a,b,true))return false
    const path=link(point(left,'kerb',true),point(right,'kerb',true),{crossing:true,paint})
    stripes.push(path)
    return true
  }
  for(const [x,z] of crossings){
    const r=layout.closest(x,z,true),dx=(r.b[0]-r.a[0])/r.len,dz=(r.b[1]-r.a[1])/r.len
    for(const shift of [0,-1.6,1.6,-3.4,3.4,-5.5,5.5,-8,8]){
      const edge=s=>[r.x+dx*shift+s*dz*(r.width/2+1),r.z+dz*shift-s*dx*(r.width/2+1)]
      if(crossing(edge(-1),edge(1),r.width))break
    }
  }
  crossing(gate(-9.9,gateCrossing),gate(9.9,gateCrossing),18.7)
  for(const s of [-1,1]){
    point(gate(s*14.9,gateCrossing),'path',true)
    line(gate(s*14.9,-22),gate(s*14.9,46))
    line(gate(s*9.74,4),gate(s*9.74,31))
  }
  // Where the geometry is known, match both the toe of the stair flight
  // and its actual landing. Porticos register their dimensions at build time.
  for(const [name,x,z,yaw,base,run,rise,count,from,plane,offset=0,lane=.48] of [...steps,...layout.entrances]){
    const spot=v=>world(x,z,yaw,offset,v)
    const start=point(spot(from),'porch',true)
    if(!start)continue
    const [u,v]=spot(plane-.65),end={x:u,z:v,type:'inside',name,edges:[]}
    const height=d=>rise*clamp((base-from+d)/run+.5,0,count)
    const tread=d=>rise*clamp(Math.floor((base-from+d)/run)+1,0,count)
    const path=link(start,end,{height,tread,name,lane})
    doors.push(path)
    // Bridge the paved forecourt up to the public path, stopping at the road.
    for(let d=from+4;d<from+26;d+=4){
      if(!layout.walkable(...spot(d)))break
      point(spot(d))
    }
  }
  for(const {id,path,width} of layout.roads){
    const code=Number(id.slice(4)),foot=walks.has(code)
    if(!foot&&!streets.has(code))continue
    for(let i=1;i<path.length;i++){
      if(foot)line(path[i-1],path[i])
      else for(const s of [-1,1])line(path[i-1],path[i],s*(width/2+.85))
    }
  }
  for(const [a,b] of [
    [[434,8.3],[478,12.6]],[[203,64.8],[221.4,65.6]],[[515,7],[530,7]],
    [[144,40.5],[181,42.4]],[[284,188],[283,224]],[[287,207],[297,207]],
    [[103,544],[135,545]],[[127,573],[216,576]],[[251,173],[281,174]],
    [[-274,-235],[-302,-255]],[[-193,-293],[-150,-293]],
    [[-217,-145],[-184,-125]],[[578,-258],[521,-268]],
    [[-447,80],[-386,86]],[[540,13],[558,14]],[[177,324],[174,374]],
    [[452,7],[451,16]],[[466,9],[467,19]],[[202,57],[203,65]]
  ])line(a,b)
  const {origin,yaw}=survey.shops
  for(const u of [3.7,9.6,14.7,18.9,20.4,28.7,29.7,34.4]){
    const counter=point(world(...origin,yaw,u,1.32),'counter',true)
    if(counter)counter.face=yaw+Math.PI
    point(world(...origin,yaw,u,4.2))
  }
  for(const [x,z] of [[221,68],[218.9,68],[205,68.4],[454,9.7],[153,39.6],
    [163,42],[294,186],[-182,-64],[-301,-262],[520,-274],[303,-19],[198,386]]){
    const a=point([x,z],'meet',true),b=point([x+.94,z+.27],'meet',true)
    if(a&&b){a.face=1.29;b.face=-1.85}
  }
  for(const n of nodes){
    neighbours(n.x,n.z,m=>{
      if(n.x>m.x||n.x===m.x&&n.z>=m.z||distance(n,m)>8.4)return
      if(n.type==='counter'&&m.type==='counter')return
      // Don't let a shortcut cut through the continuous hedge at Gate 1.
      if(n.x>600&&n.z< -245){
        const [a,v]=within(n.x,n.z,...gate(0,0),-gateYaw)
        const [b,w]=within(m.x,m.z,...gate(0,0),-gateYaw)
        if((Math.abs(a)-11)*(Math.abs(b)-11)<0&&
            (Math.abs(v+gateCrossing)>1.5||Math.abs(w+gateCrossing)>1.5))return
      }
      if(clear(n,m))link(n,m)
    })
  }
  // Restore disconnected sidewalk ends after the scenery has registered
  // its obstacles. Only clear pedestrian corridors may join islands.
  const parent=new Map()
  function root(n){
    while(parent.has(n))n=parent.get(n)
    return n
  }
  function join(a,b){
    const u=root(a),v=root(b)
    if(u!==v)parent.set(u,v)
  }
  for(const edge of paths)join(edge.a,edge.b)
  const candidates=[]
  for(const a of nodes){
    if(a.type==='counter')continue
    for(let i=cell(a.x)-2;i<=cell(a.x)+2;i++)for(let j=cell(a.z)-2;j<=cell(a.z)+2;j++){
      const bucket=grid.get(i*10000+j)
      if(!bucket)continue
      for(const b of bucket){
        if(a.x>b.x||a.x===b.x&&a.z>=b.z||b.type==='counter'||root(a)===root(b))continue
        const d=distance(a,b)
        if(d<19&&!(a.x>600&&a.z< -245))candidates.push({a,b,d})
      }
    }
  }
  candidates.sort((a,b)=>a.d-b.d)
  const tries=new Map()
  for(const {a,b,d} of candidates){
    if(root(a)===root(b))continue
    const u=root(a),v=root(b)
    if(!tries.has(u))tries.set(u,new Map())
    const history=tries.get(u),attempts=history.get(v)||0
    if(attempts>=12)continue
    history.set(v,attempts+1)
    if(clear(a,b)){link(a,b);join(a,b);continue}
    // Walk around a lamp, hedge end or parked vehicle instead of through it.
    for(const side of [1.3,-1.3,2.8,-2.8,4.6,-4.6]){
      const mid={x:(a.x+b.x)/2+side*(b.z-a.z)/d,z:(a.z+b.z)/2-side*(b.x-a.x)/d}
      if(!layout.walkable(mid.x,mid.z)||!clear(a,mid)||!clear(mid,b))continue
      Object.assign(mid,{type:'bend',edges:[]})
      link(a,mid);link(mid,b);join(a,b);join(a,mid)
      nodes.push(mid)
      break
    }
  }
  return {nodes,paths,doors,stripes}
}
