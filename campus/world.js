import {relief} from '../surface.js'
import * as T from 'three'
import {air,skyLight,pavement,foliage} from '../atmosphere.js'
import {prefs} from '../preferences.js'
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {mesh,texture} from '../car.js'
import {Batch,palm,palmLeaf} from '../city.js'
import {random} from '../physics.js'
import skyURL from '../assets/sky.hdr'
import {campusMaterials,windowWall} from './materials.js'
import normalURL from '../assets/normal.jpg'
import {bounds,gate,gateYaw,parking} from './layout.js'
import {inside,contains,zones,retail,fountain,world,within} from './sites.js'
import {profile,portal,shops,surveyDetails} from './architecture.js'
import survey from './reconstruction.json' with {type:'json'}
import canopyCentres from './planting.json' with {type:'json'}
import {landmarks} from './landmarks.js'
import {reception} from './a1.js'
import {academicDetails,residenceWall} from './elevations.js'
import {underpass,underpassCutout} from './underpass.js'
import {centralDetails} from './central.js'
import {westDetails} from './west.js'
import {forecourt,keepClear,onApron,aprons} from './sites.js'
import {gardens,vehicles} from './grounds.js'
import {security} from './security.js'
import {walkingNetwork,gateCrossing} from './walkways.js'

export function trace(c,path,close=false){
  c.moveTo(...path[0])
  for(let i=1;i<path.length;i++)c.lineTo(...path[i])
  if(close)c.closePath()
}
const flat=color=>new T.MeshLambertMaterial({color})
const mapped=map=>new T.MeshLambertMaterial({map})
const rect=(c,col,...box)=>{c.fillStyle=col;c.fillRect(...box)}
function repeat(map){
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}
// Reuse static geometry in neighbourhood-sized groups for frustum culling.
function builder(scene){
  const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(1,1,1,9)
  const solid=new T.MeshLambertMaterial(),groups=new Map(),dummy=new T.Object3D()
  function part(geo,mat,x,y,z,w,h,d,yaw=0,roll=0){
    const color=typeof mat==='number'?new T.Color(mat):null
    if(color)mat=solid
    const key=[geo.id,mat.id,Math.floor(x/135),Math.floor(z/135)].join('/')
    if(!groups.has(key))groups.set(key,{geo,mat,items:[]})
    dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,roll,'YXZ');dummy.scale.set(w,h,d)
    dummy.updateMatrix()
    groups.get(key).items.push({matrix:dummy.matrix.clone(),color})
  }
  function finish(){
    for(const {geo,mat,items} of groups.values()){
      const item=new T.InstancedMesh(geo,mat,items.length)
      items.forEach(({matrix,color},i)=>{item.setMatrixAt(i,matrix);if(color)item.setColorAt(i,color)})
      item.castShadow=item.receiveShadow=mat.blending!==T.AdditiveBlending
      scene.add(item)
    }
    groups.clear()
  }
  const signs=new Map()
  function label(text,w,h,x,y,z,yaw,ink='#fff',bg='#a61d23'){
    const key=[text,w,h,ink,bg].join('/')
    if(!signs.has(key)){
      const res=w<3?256:w<8?512:1024
      const map=texture(res,Math.min(res,Math.round(res*h/w)),(c,W,H)=>{
        rect(c,bg,0,0,W,H);c.textAlign='center';c.textBaseline='middle'
        c.font='900 '+H*.76+'px Arial';c.fillStyle=ink;c.fillText(text,W/2,H*.55,W*.94)
      })
      signs.set(key,new T.MeshBasicMaterial({map,transparent:bg==='transparent'}))
    }
    mesh(scene,new T.PlaneGeometry(w,h),signs.get(key),x,y,z).rotation.y=yaw
  }
  return {box:(...a)=>part(cube,...a),pole:(mat,x,z,h,r)=>part(cyl,mat,x,h/2,z,r,h,r),part,label,finish}
}
function blocks(scene,layout,kit,photos){
  const {box}=kit,{walls}=photos
  const roof=flat(0xaea897),batches=new Map()
  roof.side=T.DoubleSide
  for(const block of layout.buildings){
    if(block.arcade||block.id==='relation/22789702')continue
    const shopBack=block.id==='way/1590616651'
    if(retail(block)&&!shopBack)continue
    const {box:[l,t,r,b],x,z,rings}=block
    const {type,H,name,hostel,brick,star,pavilion,nc}=profile(block)
    const levels=({A1:8,A2:6,A3:6,B1:6,B2:6,B3:6,C1:7,C3:7})[name.split(' ')[0]]||Math.max(1,Math.round(H/3.35))
    const batch=mat=>{
      const key=[Math.floor(x/175),Math.floor(z/175),mat.id].join('/')
      if(!batches.has(key))batches.set(key,{mat,geos:[]})
      return batches.get(key).geos
    }
    const vecs=ring=>ring.map(([a,b])=>new T.Vector2(a,b))
    const shape=new T.Shape(vecs(rings[0]))
    shape.holes=rings.slice(1).map(r=>new T.Path(vecs(r)))
    const top=new T.ShapeGeometry(shape).rotateX(Math.PI/2).translate(0,H,0)
    batch(roof).push(top.toNonIndexed())
    let longest=0,main
    for(const ring of rings)for(let i=1;i<ring.length;i++){
      const [a,b]=ring[i-1],[c,d]=ring[i],w=Math.hypot(c-a,d-b)
      if(w<.02)continue
      const u=(a+c)/2,v=(b+d)/2,yaw=-Math.atan2(d-b,c-a)
      const bays=Math.max(1,Math.round(w/(type===2?4.6:type===4?2.68:brick?3.45:type===3?3.89:type===7?4.79:6.25)))
      const side=layout.building(u+Math.sin(yaw)*.15,v+Math.cos(yaw)*.15)?1:-1
      function wall(style,low,high){
        const floors=Math.max(1,Math.round((high-low)/H*levels))
        let g
        if(style!==2&&w>2){
          g=windowWall(w,high-low,bays,floors,side*(style===5?.48:style===3?.36:.24),style)
        }else{
          g=new T.PlaneGeometry(w,high-low).toNonIndexed()
          const uv=g.attributes.uv
          for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*bays/4,uv.getY(k)*floors/2)
        }
        batch(walls[style]).push(g.rotateY(yaw).translate(u,(low+high)/2,v))
      }
      if(nc&&w>4){
        residenceWall(kit,photos.elevations,u,v,yaw+(side>0?Math.PI:0),w,H)
        continue
      }
      if(shopBack){
        box(0xdac4a6,u,H/2,v,w,H,.15,yaw)
        continue
      }else if(name==='A1'){wall(0,0,H*.7);wall(1,H*.7,H)}
      else if(star&&w>5){
        wall(5,0,3.85)
        const g=new T.PlaneGeometry(w,H-3.85).toNonIndexed()
        const uv=g.attributes.uv
        for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*w/9,uv.getY(k)*(H-3.85)/3.0)
        batch(photos.library).push(g.rotateY(yaw).translate(u,(H+3.85)/2,v))
      }else wall(type,0,H)
      box(0xded9ca,u,H+.22,v,w+.25,.5,.42,yaw)
      box(0x948779,u,.27,v,w+.05,.56,.24,yaw)
      if(w>7){
        if(type===1||type===3||type===7||name==='A2'){
          for(let floor=1;floor<levels;floor++)box(0xe8dfd2,u,floor*H/levels,v,w+.16,.19,type===7?.76:1.15,yaw)
        }else if(name==='A1'){
          box(0xe3ddd4,u,H*.7,v,w+.1,.21,.58,yaw)
        }
        if(type===1||type===3||type===7||(brick&&!/^D[2-8]/.test(name))||name==='A2')for(let k=0;k<bays;k+=brick?3:2){
          const f=k/bays
          box(!brick?0xebe5d9:0xa34635,a+(c-a)*f,H/2,b+(d-b)*f,brick?.39:.34,H,brick?.63:.82,yaw)
        }
      }
      // Choose the long road-facing side instead of the back of a U-shaped wing.
      const dist=layout.closest(u,v,true).d
      const score=w/(1+Math.min(80,dist)*.024)
      if(score>longest && ring===rings[0]){longest=score;main={u,v,yaw,w}}
    }
    if(!shopBack && r-l>14 && b-t>14 && layout.building(x,z)){
      box(0xddd6ca,x,H+1,z,7,2,4)
      for(let i=-1;i<=1;i++)box(0x888887,x+i*1.9,H+2.28,z,1.45,.6,1.45)
    }
    if(!nc&&(name||pavilion||hostel)&&main)portal(layout,kit,photos,block,main)
  }
  for(const {mat,geos} of batches.values()){
    mat.side=T.DoubleSide
    const m=mesh(scene,mergeGeometries(geos),mat)
    m.castShadow=m.receiveShadow=true
  }
  surveyDetails(kit,photos.survey)
  reception(layout,kit,photos)
  academicDetails(layout,kit,photos)
  underpass(layout,kit,photos)
  centralDetails(layout,kit,photos)
  westDetails(layout,kit,photos)
}

function entrance(layout,{box,label,pole,part},{gateStone:brick,survey:detail,hedge}){
  const yaw=-gateYaw,rand=random(93)
  const steel=0x303539,ivory=0xf4e9d6,cap=0x792421
  function block(mat,u,y,v,w,h,d,roll=0){
    const [x,z]=gate(u,v)
    box(mat,x,y,z,w,h,d,yaw,roll)
  }
  const sign=(text,u,h,v,w,ht,ink,bg)=>{
    const [x,z]=gate(u,v)
    label(text,w,ht,x,h,z,yaw,ink,bg)
  }
  function pier(u,h,w){
    block(brick,u,h/2,0,w,h,3.6)
    block(cap,u,.45,0,w+.4,.9,4)
    for(let i=0;i<3;i++)block(i===0?steel:cap,u,h+.13+i*.26,0,w+.55-.21*i,.26,4.1-.19*i)
    for(const s of [-1,1])block(0x942d21,u+s*(w/2-.14),h/2,-1.84,.24,h,.23)
    for(let v=-1;v<=1;v++)layout.obstacle(...gate(u,v),w*.53)
  }
  const tower=survey.roof.Gate-.78
  pier(0,tower,3.85)
  const [ex,ez]=gate(0,-1.82)
  part(new T.PlaneGeometry(),detail.gate,ex,(tower+3.6)/2,ez,3.46,tower-3.6,1,yaw)
  block(brick,0,2.51,0,4.18,2.27,4.03)
  block(cap,0,1.03,0,4.42,1.92,4.41)
  for(const s of [-1,1]){
    pier(s*11.45,survey.roof.Pier-.78,3.45);pier(s*18,6.65,1.7)
    block(brick,s*15.2,5.86,0,6.8,1.32,3.5)
    block(cap,s*15.2,6.56,0,6.8,.24,3.74)
    for(const v of [-2.59,-1.22,.13,1.45,2.59]){
      for(const h of [8.96,10.22])block(steel,s*5.95,h,v,9.4,.15,.16)
      for(let i=0;i<8;i++)block(steel,s*(1.8+i*1.14),9.59,v,.104,1.78,.1,s*(i%2?1:-1)*.735)
    }
    for(let i=0;i<16;i++)block(steel,s*(1.6+i*.56),10.33,0,.19,.12,5.54)
    block(0x767a78,s*5.94,10.42,0,9.02,.12,5.6)
    block(ivory,s*9.8,1.37,-4,2.2,2.74,2.36)
    block(0x274555,s*9.8,1.8,-4,2.26,1.08,2.42)
    for(let k=-1;k<2;k++)block(ivory,s*9.8+k*1.07,1.79,-5.22,.063,1.15,.075)
    for(let k=-1;k<2;k++)block(ivory,s*8.67,1.79,-4+k*1.16,.074,1.15,.073)
    block(0x706355,s*9.8,.17,-4,2.48,.32,2.64)
    sign('SECURITY',s*9.8,2.56,-5.23,2.01,.38,'#fff7e4','#801d23')
    block(cap,s*9.8,2.85,-4,2.64,.19,2.8)
    layout.obstacle(...gate(s*9.8,-4),1.44)
    for(let i=0;i<7;i++){
      if(s<0&&i===4)continue
      const v=7+i*6.6,u=s*10.67
      pole(0xb0b4b5,...gate(u,v),6.25,.041)
      block(i%2?ivory:0xbc1726,u,4.78,v,.065,2.91,1.16)
      const [xx,zz]=gate(u-s*.036,v)
      label('CU',1.06,.72,xx,5.22,zz,yaw-s*Math.PI/2,i%2?'#bc1726':'#ffffff',i%2?'#fcf3df':'#be1821')
    }
    for(const [lo,hi] of [[-23,-4],[2.6,gateCrossing-2],[gateCrossing+2,50.6]]){
      const v=(lo+hi)/2,len=hi-lo
      block(ivory,s*.83,.135,v,.22,.3,len)
      block(0x625f3b,0,.085,v,1.58,.17,len)
    }
  }
  const bush=new T.IcosahedronGeometry(1,1),flower=new T.IcosahedronGeometry(1,0)
  const fabric=new T.PlaneGeometry(1.38,.89,12,5)
  const points=fabric.attributes.position
  for(let k=0;k<points.count;k++){
    const t=points.getX(k)+.69,h=points.getY(k)
    points.setXYZ(k,t,h-.38*t*t+.05*t*Math.cos(t*5),t*.19*Math.sin(t*6+h))
  }
  fabric.computeVertexNormals()
  const flags=[0xd31522,0xfff4ea].map(color=>new T.MeshLambertMaterial({color,side:T.DoubleSide}))
  for(let i=0;i<3;i++){
    for(const u of [-10.52,0,10.52]){
      const along=-20+i*6.15
      const [x,z]=gate(u,along)
      pole(0xd2c8b8,x,z,4.4,.038)
      part(fabric,flags[i%2],x,3.92,z,1,1,1,yaw+2.46+rand()*.24)
      layout.obstacle(x,z,.08)
    }
  }
  // Clipped hedges and low burgundy edging along the entrance gardens.
  const edge=hedge.clone();edge.color.setHex(0xe3457e)
  for(const side of [-1,1]){
    for(let t=-25;t<47;t+=.64){
      if(Math.abs(t)<6||Math.abs(t-gateCrossing)<2.6)continue
      const [x,z]=gate(10.99*side,t)
      part(bush,hedge,x,.46,z,.67,.44+rand()*.15,.73,rand()*2)
      const [a,b]=gate(10.31*side,t)
      part(bush,edge,a,.24,b,.27,.23,.51,yaw)
      if(rand()>.8){
        const [u,v]=gate((17.14+rand()*.38)*side,t)
        part(bush,hedge,u,.75,v,1+rand()*.45,.88+rand()*.54,1.22,rand()*3)
      }
    }
  }
  for(let i=-22;i<=50;i+=.43){
    if(Math.abs(i)<3||Math.abs(i-gateCrossing)<2.5)continue
    for(const s of [-1,1]){
      const [x,z]=gate(s*.24,i)
      part(bush,hedge,x,.5,z,.41,.34+rand()*.07,.59,rand()*3)
      const [u,v]=gate(s*.625,i)
      part(bush,edge,u,.31,v,.17,.18,.41,yaw)
      if(rand()<.22)for(let k=0;k<5;k++)
        part(flower,k%2?0xd0325b:0xff96ae,x+rand()*.21-.1,.87+rand()*.12,z+rand()*.24-.12,.055,.061,.046)
    }
    layout.obstacle(...gate(0,i),.67)
  }
  // The four short curved road links surround a small planted island.
  const cx=629.85,cz=-242.77,base=new T.CylinderGeometry(1,1,1,40)
  part(base,ivory,cx,.15,cz,2.54,.31,2.54)
  part(base,0x465a23,cx,.31,cz,2.38,.09,2.38)
  layout.obstacle(cx,cz,2.46)
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18
    const x=cx+Math.sin(a)*1.75,z=cz+Math.cos(a)*1.75
    part(bush,hedge,x,.53,z,.51,.37,.46,a)
    for(let k=0;k<4;k++)part(flower,k%2?0xf9854d:0xffc755,x+rand()*.4-.2,.88+rand()*.09,z+rand()*.4-.2,.08,.08,.08)
  }
  part(base,cap,cx,.83,cz,.85,1.21,.85)
  part(base,ivory,cx,1.49,cz,.94,.17,.94)
  pole(0x999da2,cx,cz,8.4,.058)
  box(0xa92329,cx+1.12*Math.cos(yaw),7.45,cz-1.12*Math.sin(yaw),2.24,1.48,.048,yaw)
  for(const side of [-1,1]){
    label('CU',2.1,1.4,cx+1.12*Math.cos(yaw)+side*.028*Math.sin(yaw),7.45,cz-1.12*Math.sin(yaw)+side*.028*Math.cos(yaw),yaw+(side<0?Math.PI:0),'#ffefcd','#ad1a22')
  }
  // Directions are painted on one board so they remain readable at an angle.
  const guide=mapped(texture(768,512,c=>{
    rect(c,'#182934',0,0,768,512);rect(c,'#9f202a',0,0,768,105)
    c.fillStyle='#fff';c.font='bold 46px Arial';c.fillText('CHANDIGARH UNIVERSITY',45,69)
    for(const [row,name] of ['A1  /  Academic Block','Star Library','B & C Blocks'].entries()){
      const y=194+row*126
      rect(c,'#58717a',35,y+38,695,2)
      c.fillStyle='#ffcc73';c.font='bold 85px Arial';c.fillText(row===2?'↑':'→',44,y)
      c.fillStyle='#ffffff';c.font='bold 50px Arial';c.fillText(name,157,y)
    }
  }))
  const [gx,gz]=gate(-11.82,38.7)
  pole(steel,gx,gz,2.67,.096)
  box(steel,gx,2.22,gz,3.15,2.14,.14,yaw)
  const [fx,fz]=gate(-11.82,38.61)
  part(new T.PlaneGeometry(),guide,fx,2.22,fz,3.08,2.06,1,yaw)
  layout.obstacle(gx,gz,.23)
}

function crownMaterial(map,color){
  const mat=new T.MeshLambertMaterial({map,color,alphaTest:.39,side:T.DoubleSide})
  // Give the crossed leaf sprays a shared upward-facing lighting basis.
  // Otherwise each card reads as a dark vertical slice as the rider turns.
  mat.onBeforeCompile=s=>{
    foliage(s)
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal=normalize(mat3(viewMatrix)*vec3(.13,1.,.1));')
  }
  return mat
}
function grassEdges(layout,kit){
  const rand=random(1021)
  const map=texture(512,128,c=>{
    const colors=['#648035','#909a43','#435e27','#597c34','#afbb63','#899f46']
    for(let i=0;i<540;i++){
      const x=rand()*512,y=rand()*81+18,d=(rand()-.5)*35
      c.fillStyle=colors[i%6];c.beginPath();c.moveTo(x-1.64,128)
      c.quadraticCurveTo(x-2,y+22,x+d,y);c.quadraticCurveTo(x+2,y+25,x+2.9,128);c.fill()
    }
  })
  const blade=new T.PlaneGeometry(),mat=crownMaterial(map,0xdcdfad)
  for(const {a,b,width,kind,len} of layout.segments){
    if(kind==='trunk'||len<5||Math.abs(a[0])>760||Math.abs(a[1])>710)continue
    const angle=-Math.atan2(b[1]-a[1],b[0]-a[0])
    for(const side of [-1,1]){
      for(let d=1+rand()*2;d<len;d+=(1.32+rand()*1.9)*100/prefs.grass){
        const off=side*(width/2+(kind==='path'?.32:1.54)+rand()*.46)
        const x=a[0]+d*Math.cos(angle)+off*Math.sin(angle),z=a[1]-d*Math.sin(angle)+off*Math.cos(angle)
        if(layout.surface(x,z)||layout.building(x,z)||!inside([x,z],layout.perimeter))continue
        const h=.073+rand()**2*.164
        kit.part(blade,mat,x,h*.427,z,.61+rand()*1.55,h,1,angle+rand()*.46-.215)
      }
    }
  }
}
function canopy(seed,leaves,photo){
  const rand=random(seed)
  // Branches and small overlapping sprays leave gaps for sunlight.
  return texture(1024,1024,c=>{
    c.scale(2,2)
    function branch(x,y,x1,y1,w){
      c.strokeStyle='#463b2b';c.lineCap='round';c.lineWidth=w
      c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.stroke()
    }
    const clusters=[]
    branch(256,334,251,226,8)
    for(let j=0;j<57;j++){
      const angle=rand()*6.28,r=Math.sqrt(rand())*(.82+.14*Math.sin(angle*5+seed)+.12*rand())
      const x=256+Math.sin(angle)*r*220,y=189+Math.cos(angle)*r*(seed===6?153:126)
      const a=x*.43+145,b=y*.45+146
      branch(255,323-rand()*52,a,b,3+rand()*4);branch(a,b,x,y,2.2)
      clusters.push([x,y])
    }
    clusters.sort((a,b)=>b[1]-a[1])
    for(const [x,y] of clusters){
      for(let i=0;i<15;i++){
        const a=x+rand()*65-32,b=y+rand()*52-26
        const size=16+rand()*21
        c.save();c.translate(a,b);c.rotate(rand()*Math.PI*2)
        if(seed===113&&i%4===0){
          c.beginPath();c.ellipse(0,0,size*.73,size*.545,0,0,Math.PI*2);c.clip()
          c.drawImage(photo,6+rand()*233,rand()*49,142,95,-size*.75,-size*.55,size*1.5,size*1.12)
        }
        c.drawImage(leaves,0,0,425,570,-size*.5,-size*.73,size,size*1.32)
        c.restore()
      }
    }
    c.globalCompositeOperation='source-atop'
    const tint=c.createLinearGradient(0,0,0,378)
    tint.addColorStop(0,seed===6?'#a1b34c4a':'#88a85332')
    tint.addColorStop(.55,seed===6?'#7a9a242e':'#536c2f15')
    tint.addColorStop(1,'#0e1b10ad')
    c.fillStyle=tint;c.fillRect(0,0,512,512)
  })
}
function landscape(scene,layout,kit,{gateStone,hedge,leaves,topiary},shadows){
  const {part,box,pole}=kit,rand=random(119)
  const leaf=new T.PlaneGeometry(1,1,4,4),limb=new T.CylinderGeometry(.6,1,1,6)
  const points=leaf.attributes.position
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i)
    points.setZ(i,Math.sin(x*10+y*6)*.078+Math.cos(y*4)*.077)
  }
  const crowns=[crownMaterial(canopy(6,leaves,topiary),0xe0e6c1),crownMaterial(canopy(113,leaves,topiary),0xc1d8a9)]
  // Use one instanced tapered limb geometry across every generation.
  function fork(x,y,z,len,r,yaw,tilt,level){
    const reach=Math.sin(tilt)*len,dx=Math.cos(yaw)*reach,dz=-Math.sin(yaw)*reach,dy=len*Math.cos(tilt)
    part(limb,0x594731,x+dx/2,y+dy/2,z+dz/2,r,len,r,yaw,-tilt)
    if(level>0)for(const sign of [-1,1]){
      fork(x+dx,y+dy,z+dz,len*(.6+.062*sign),r*.65,yaw+sign*.73,tilt+sign*.31,level-1)
    }
  }
  function tree(x,z,h,planted=false,fromGroundView=false){
    if(!fromGroundView&&keepClear(x,z))return
    if(x>431&&x<481&&z>5&&z<26)return
    if(x>566&&x<604&&z>-94&&z< -79||x>506&&x<535&&Math.abs(z-6)<8)return
    if(x>320&&x<445&&Math.abs(z+.025*(400-x))<10.5)h=Math.min(h,5.5)
    if(x>286&&x<326&&z>150&&z<178)return
    if(layout.surface(x,z)!==0||!layout.safe(x,z))return
    if(!planted&&(zones.some(q=>contains(q,x,z))||Math.hypot(x-fountain.x,z-fountain.z)<35))return
    const crown=crowns[rand()>.5?0:1]
    const yaw=rand()*3
    const width=(crown===crowns[0]?.71:.93)+rand()*.38
    for(let i=0;i<3;i++)part(leaf,crown,x,h/2,z,h*width,h,h*.68,yaw+i*1.047,(rand()-.5)*.28)
    pole(0x594731,x,z,h*.48,h*.017)
    if(planted){
      pole(0xede3c8,x,z,1.04,h*.0196)
      pole(0xa85835,x,z,.24,h*.021)
      for(let i=0;i<3;i++){
        const a=yaw+i*2.09
        fork(x,h*.33,z,h*.282,h*.011,a,.66,prefs.id==='eco'?0:prefs.id==='balanced'?1:2)
        part(leaf,crown,x+Math.cos(a)*h*.187,h*(.535+rand()*.1),z-Math.sin(a)*h*.187,h*.49,h*.53,h*.36,a+.64,(rand()-.5)*.69)
      }
    }
    layout.obstacle(x,z,h*.016)
    shadows.push([x,z,h*.45])
  }
  // Candidate crowns from the aerial cube faces. Exact trunks are hidden
  // by the canopy, so also filter points over paving and known open ground.
  for(const [x,z,h] of canopyCentres){
    if(inside([x,z],layout.perimeter)&&!(x>590&&z< -235))tree(x,z,h)
  }
  const lampLens=new T.MeshStandardMaterial({color:0xfff5d1,emissive:0xffdc9c,roughness:.62})
  const pools=texture(128,128,(c,w)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#ffdda4');g.addColorStop(.52,'#ffbd7360');g.addColorStop(1,'#ffbd7300')
    c.fillStyle=g;c.fillRect(0,0,w,w)
  })
  const pool=new T.MeshBasicMaterial({map:pools,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  const disc=new T.PlaneGeometry(12,12).rotateX(-Math.PI/2)
  function lamp(x,z,yaw){
    if(x>615&&z< -245){
      const [u,v]=within(x,z,...gate(0,gateCrossing),-gateYaw)
      if(Math.abs(u)<15&&Math.abs(v)<2.1)[x,z]=gate(u,gateCrossing+3.1)
    }
    if(keepClear(x,z))return
    if(layout.building(x,z)||layout.surface(x,z)===2)return
    if(x>439&&x<457&&z>5&&z<20)return
    pole(0x454b4c,x,z,7,.068);pole(0x262629,x,z,1,.14)
    box(0x4d545c,x+Math.sin(yaw)*.65,7,z+Math.cos(yaw)*.65,.23,.17,1.57,yaw)
    kit.part(disc,pool,x+Math.sin(yaw)*2.1,.025,z+Math.cos(yaw)*2.1,1,1,1)
    box(lampLens,x+Math.sin(yaw)*1.15,6.9,z+Math.cos(yaw)*1.15,.22,.1,.52,yaw)
    layout.obstacle(x,z,.12)
  }
  for(const {a,b,len,width,kind} of layout.segments){
    if(kind==='path'||len<13)continue
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    for(let d=10;d<len;d+=32)lamp(a[0]+d*dx+dz*(width/2+1),a[1]+d*dz-dx*(width/2+1),Math.atan2(-dz,dx))
  }
  for(const t of [78,93,108,123,132]){
    tree(...gate(-78,t),9)
    if(t!==108)lamp(...gate(-14,t),-gateYaw-Math.PI/2)
  }
  for(const u of [-72,-60,-48,-36,-24]){
    tree(...gate(u,139),9)
    tree(...gate(u,72),7.5)
  }
  const [px,pz]=gate(-15,94)
  pole(0x575c61,px,pz,3,.07);layout.obstacle(px,pz,.09)
  for(const a of [0,Math.PI])kit.label('P',1.2,1.32,px,2.58,pz,-gateYaw+Math.PI/2+a,'#fff','#145c98')
  // Preserve the generation order and exact meshes, but let both cameras
  // and the shadow frustum reject distant avenues independently.
  const groves=new Map()
  function plantPalm(x,z,h){
    const cell=Math.floor(x/72)+','+Math.floor(z/72)
    if(!groves.has(cell))groves.set(cell,[new Batch(),new Batch()])
    palm(...groves.get(cell),rand,x,z,h)
  }
  for(const s of [-1,1]){
    for(let i=-20;i<58;i+=11){
      if(Math.abs(i)<6)continue
      const [x,z]=gate(s*12.84,i),h=i<0?3.6:4.6
      plantPalm(x,z,h)
      layout.obstacle(x,z,.2);shadows.push([x,z,2.1])
    }
    for(let i=-29;i<55;i+=9)tree(...gate(s*18.5,i),9)
  }
  function avenuePalm(x,z,h){
    if(layout.surface(x,z)||!layout.safe(x,z))return
    plantPalm(x,z,h)
    layout.obstacle(x,z,.2);shadows.push([x,z,2.12])
  }
  for(const side of [-1,1])for(const [u,v,h] of [[17.8,10.4,5.5],[24,8.65,4.74],[30,7.8,5.25],[38,6.7,5.7],[46,6.1,5.1],[54,5.7,4.6]]){
    const [x,z]=forecourt(side*u,v)
    if(!layout.roadGrade(x,z)&&!layout.building(x,z)){
      plantPalm(x,z,h);layout.obstacle(x,z,.24);shadows.push([x,z,2.65])
    }
  }
  for(const [x,z,h] of [[...survey.shops.palms[0],4.7],[...survey.shops.palms[1],4.65],
    [455.9,10.6,4.77],[462,10.5,5.06],[473,11.63,4.6],[455,-4.3,4.4],[471,-3.6,4.7]]){
    plantPalm(x,z,h);layout.obstacle(x,z,.2);shadows.push([x,z,2.16])
  }
  for(let i=0;i<7;i++){
    avenuePalm(590.25-i*.42,2+i*8.6,5.3)
    avenuePalm(283-i*.24,-92+i*7.65,4.8)
    avenuePalm(303.8-i*.28,-92+i*7.65,5)
    avenuePalm(270-i*.6,169+i*13,6)
    avenuePalm(446+i*7.3,-22-i*.12,4.6)
  }
  // Street-level references 39f and 52f. The small trees sit beyond the
  // hedge beds of the arcade and behind the hostel garden terrace.
  for(const [u,v,h] of [[-7,-23,6.2],[-7.5,-34,5.4],[6.9,-24,6.8],[7.1,-37,5.6]])
    tree(...world(-269,-232,.96,u,v),h,true,true)
  for(const [u,v,h] of [[-6.1,-15,5.4],[7.3,-15.2,6.3],[12,-16,5.5]])
    tree(...world(117.5,523.11,-63.11*Math.PI/180,u,v),h,true,true)
  // Trees frame the playing fields. Leave the pitch and the sight line
  // from the western approach to the Fountain Park amphitheatre clear.
  for(const [x,z,u,v,n,h] of [[361,-113,362,-67,5,7],[367,-48,399,-15,6,7],
    [476,-100,490,-64,5,8],[457,-90,480,-73,4,9],[492,-49,472,-33,4,7],
    [396,-110,430,-116,6,9],[202,177,197,246,7,7],[255,179,249,248,6,6],
    [-465,93,-363,98,10,8],[-500,216,-348,223,13,10],[-318,100,-328,220,11,9],
    // Trees beside the central ground (69f/69r), courts (21/30) and the
    // approach to D3/4 (40f). Openings at entrances are cut by keepClear.
    [289,191,284,269,12,7.8],[196,159,194,246,14,7.1],
    [269,104,268,151,7,6.6],[254,159,205,158,8,6.8],
    [-191,-104,-245,-135,9,5.3],[-206,-83,-251,-109,7,6.4],
    [103,37,141,39,5,8.7],[182,42,217,43,6,7.8],
    [-126,-76,-85,-59,7,7],[-54,-45,25,-12,12,7.2],
    [531,-226,465,-238,10,8.7],[587,-215,548,-223,7,8.5],
    [289,-89,286,-53,4,4.2],[298,-89,296,-51,4,4.6],[574,1,572,50,6,5.8],
    [223,398,111,346,9,9],[-268,-201,-233,-178,5,4.6],[-292,-507,-291,-451,7,7]]){
    for(let j=0;j<n;j++){
      const t=j/(n-1)
      tree(x+t*(u-x),z+t*(v-z),h,true)
    }
  }
  const clump=new T.IcosahedronGeometry(1,1),head=new T.IcosahedronGeometry(1,0)
  for(const [x,z,u,v,color] of [[304,-96,302,-44,0xd0282b],[281,-96,280,-42,0xf6b232],
    [290,-39,302,-39,0xd3182b],[270,174,265,254,0xd42838],[589,-1,587,52,0xec9c19],
    [575,-4,592,-3,0xe33328],[-273,-212,-232,-185,0xe2422a],[-288,-187,-236,-156,0xf29031],
    [349,-64,389,-61,0xd02928],[355,-54,393,-54,0xffe495],[-347,-177,-323,-168,0xffd67a],
    [56,516,101,518,0xe77947],[184,530,227,532,0xdb3843],
    [602,-44,607,-43.7,0xea5b32],[620,-43.5,632,-43,0xffdf76],
    [560,-24,558,-1,0xe44f25],[570,-30,591,-29,0xf4c342],
    [-304,-275,-288,-301,0xb61740],[-328,-235,-312,-259,0xf6af4c]]){
    const len=Math.ceil(Math.hypot(u-x,v-z)/.79)
    for(let i=0;i<=len;i++){
      const a=x+(u-x)*i/len,b=z+(v-z)*i/len
      if(layout.roadGrade(a,b)||layout.building(a,b))continue
      part(clump,hedge,a,.34,b,.61,.45+rand()*.16,.64,rand()*3)
      for(let j=0;j<6;j++)part(head,rand()>.16?color:0xffceb2,a+(rand()-.5)*.6,.72+rand()*.18,b+(rand()-.5)*.6,.052,.063,.064)
    }
  }
  for(const [x,z] of [[305,-96],[304,-42],[301,-96],[300,-42],[277,157],[285,158]]){
    if(layout.surface(x,z)===2)continue
    pole(0xc1c4c3,x,z,5,.035)
    box(0xbe1924,x+.56,4.46,z,1.15,.78,.035,.18)
    kit.label('CU',1.05,.71,x+.56,4.46,z+.034,.18)
  }
  const bark=new T.MeshLambertMaterial({vertexColors:true}),leavesMat=palmLeaf()
  for(const [trunks,fronds] of groves.values()){
    trunks.finish(scene,bark)
    fronds.finish(scene,leavesMat)
  }
  const [l,t,r,b]=bounds
  // Break the perimeter into capped masonry spans visible from the lot.
  for(const [x,z,length,yaw] of [[l,t,b-t,0],[r,t,b-t,0],[l,t,r-l,Math.PI/2],[l,b,r-l,Math.PI/2]]){
    const count=Math.ceil(length/7),span=length/count
    for(let i=0;i<count;i++){
      const u=x+(i+.5)*span*Math.sin(yaw),v=z+(i+.5)*span*Math.cos(yaw)
      box(gateStone,u,1,v,.43,2,span,yaw)
      box(0xd1c3b0,u,2.06,v,.56,.13,span,yaw)
      box(0x982e2a,u-span*.5*Math.sin(yaw),1.09,v-span*.5*Math.cos(yaw),.63,2.18,.6,yaw)
    }
  }
  const shrub=new T.IcosahedronGeometry(1,1)
  for(let z=-306;z< -128;z+=1.4){
    if(layout.surface(r-2,z)!==0)continue
    part(shrub,hedge,r-1.4,.7,z,1.12,.73+rand()*.82,1.28,rand()*3)
  }
  return ()=>{
    const dusk=1-air.day.value
    pool.visible=dusk>.015
    pool.opacity=dusk*.32
    lampLens.emissiveIntensity=dusk*2.8
  }
}

// Split the physical kerbs and painted lines wherever another road joins.
function verges(layout,{box}){
  for(const {a,b,len,width,kind} of layout.segments){
    if(kind==='path'||kind==='track'||!len||Math.min(a[0],b[0])>740||Math.max(a[0],b[0])< -800||Math.max(a[1],b[1])< -635||Math.min(a[1],b[1])>740)continue
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    const yaw=-Math.atan2(dz,dx),steps=Math.ceil(len/.48)
    for(const side of [-1,1]){
      const point=(t,off)=>[a[0]+dx*t+side*dz*off,a[1]+dz*t-side*dx*off]
      let start=null
      for(let i=0;i<=steps;i++){
        const t=len*i/steps
        const end=i===steps||onApron(...point(t,width/2+.12))||layout.roadGrade(...point(t+len/(2*steps),width/2+.09))===2
        if(end&&start!==null){
          const mid=(start+t)/2
          const [x,z]=point(mid,width/2+.12),[u,v]=point(mid,width/2-.32)
          box(0xe6ddcf,x,.07,z,t-start+.018,.155,.23,yaw)
          if((inside([x,z],layout.perimeter)||x>569&&x<649&&Math.abs(z+38)<12)&&kind!=='trunk'){
            for(let at=start;at<t-.05;at+=1.28){
              const len=Math.min(.64,t-at),[a,b]=point(at+len*.5,width/2+.12)
              box(0x363739,a,.073,b,len,.162,.244,yaw)
            }
          }
          box(0xe3e0d3,u,.007,v,t-start,.01,.115,yaw)
          start=null
        }else if(!end&&start===null)start=t
      }
    }
  }
}
function roads(scene,layout,shadows,{asphalt:map,turf,grass,pavers,paving},normal){
  const chunks=layout.roads.filter(r=>r.id!=='way/1590616681').map(r=>{
    const p=new Path2D()
    trace(p,r.path)
    return {...r,p}
  })
  function paint(c,w,cx,cz,size){
    const detail=true
    c.save();c.scale(w/size,w/size);c.translate(size/2-cx,size/2-cz)
    rect(c,'#86a44d',cx-size/2,cz-size/2,size,size)
    const rand=random(157)
    for(let i=0;i<3200;i++){
      const x=rand()*1700-850,z=rand()*1700-850
      const r=rand()*19+4
      if(Math.abs(x-cx)>size/2+26||Math.abs(z-cz)>size/2+26)continue
      c.fillStyle=i%2?'#c8ab591a':'#38613b19'
      c.beginPath();c.arc(x,z,r,0,6.29);c.fill()
    }
    c.lineCap=c.lineJoin='round'
    gardens(c,layout)
    for(const s of [-1,1]){
      c.beginPath();trace(c,[gate(s*14.9,-23),gate(s*14.9,47)])
      c.strokeStyle='#d3b89f';c.lineWidth=3.38;c.stroke()
      c.beginPath();trace(c,[gate(s*14.9,gateCrossing),gate(s*9.2,gateCrossing)]);c.stroke()
    }
    for(const [x,z,yaw,width,depth,v=0,u=0] of aprons){
      c.save();c.translate(x,z);c.rotate(-yaw)
      c.fillStyle=x===510.2?'#e1cfc1':'#c3b1a6'
      c.fillRect(u-width/2,v,width,depth)
      c.restore()
    }
    for(const {rings} of layout.buildings){
      c.beginPath();for(const ring of rings)trace(c,ring,true)
      c.strokeStyle='#bfb6a0';c.lineWidth=6;c.stroke()
      c.strokeStyle='#46353670';c.lineWidth=2;c.stroke()
    }
    for(const foot of [true,false]){
      const lines=chunks.filter(r=>(r.kind==='path')===foot)
      for(const [inc,col] of foot?[[.3,'#a58876'],[0,'#ddc5aa']]:
        [[2.97,'#978e74'],[2.6,'#cdbfae'],[.57,'#a49987'],[.18,'#544f4b'],[0,'#747374'],[-.49,'#878685']]){
        c.strokeStyle=col
        for(const r of lines){c.lineWidth=r.width+inc;c.stroke(r.p)}
      }
      if(foot)continue
      c.setLineDash([3.2,4.3]);c.lineCap='butt';c.lineWidth=.123;c.strokeStyle='#fffbee'
      for(const r of lines)if(['trunk','tertiary','residential','unclassified'].includes(r.kind))c.stroke(r.p)
      c.setLineDash([])
    }
    if(detail)for(const {a,b,width,len,kind} of layout.segments){
      if(kind==='path'||len<6||Math.abs(a[0]-cx)>size/2+len||Math.abs(a[1]-cz)>size/2+len)continue
      const rng=random(Math.floor(a[0]*1000+a[1]))
      c.save();c.translate(...a);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]))
      for(const s of [-1,1]){
        for(let i=0;i<len;i+=1.1)rect(c,'#514c403d',i,s*width/2,.076,s*1.32)
        for(let i=0;i<17;i++)rect(c,'#1c192008',rng()*len*.3,s*(.88+1.9*(i%2)+rng()*.48),len*.69,.09+rng()*.26)
      }
      for(let i=0;i<len*.24;i++){
        c.beginPath();let x=rng()*len,y=(rng()-.5)*(width-1);c.moveTo(x,y)
        for(let j=0;j<9;j++){x+=rng()*.34;y+=rng()*.43-.21;c.lineTo(x,y)}
        c.strokeStyle='#22212778';c.lineWidth=.038;c.stroke()
      }
      c.restore()
    }
    c.beginPath();trace(c,parking,true);c.fillStyle='#878685';c.fill()
    c.save();c.translate(...gate(0,0));c.rotate(gateYaw)
    for(const u of [-75,-21]){
      rect(c,'#f8eaccba',u===-75?u:u+4.9,-133,.12,56)
      for(let j=0;j<=20;j++){
        const v=77+2.8*j
        if(u===-21&&v>94&&v<111)continue
        rect(c,'#f8eaccc5',u,-v,5,.12)
      }
    }
    // Rounded turn marks on the busier part of the apron.
    for(let i=0;i<8;i++){
      c.beginPath();c.arc(-37-i*.22,-103,9+i*.27,2.2,4.8)
      c.lineWidth=.25;c.strokeStyle='#352b2815';c.stroke()
    }
    for(const s of [-1,1]){
      for(let j=0;j<8;j++)rect(c,'#f4f1e6',s*(2.13+j*.83)-.22,6,.44,2.78)
      rect(c,'#fffceb',s*5.09-3.54,9.9,7.08,.28)
      for(let i=0;i<22;i++)rect(c,'#47383410',s*(4.1+rand()*2.2),rand()*16-29,.24,40)
    }
    c.restore()
    if(detail){
      for(const [x,z,r] of shadows){
        if(Math.abs(x-cx)>size/2+r||Math.abs(z-cz)>size/2+r)continue
        const g=c.createRadialGradient(x,z,0,x,z,r)
        g.addColorStop(0,'#141a0ca8');g.addColorStop(1,'#1b200b00')
        rect(c,g,x-r,z-r,r*2,r*2)
      }
    }
    c.restore()
  }
  // Bake the finite campus once. Fine grain and paving remain in world space.
  const res=prefs.shadow>=2048?4096:prefs.id==='eco'?2048:3072
  const atlas=texture(res,res,(c,w)=>paint(c,w,0,0,1700))
  atlas.anisotropy=map.anisotropy=prefs.samples
  map.repeat.set(517,517)
  repeat(normal);normal.repeat.set(262,262);normal.anisotropy=4
  const mat=new T.MeshStandardMaterial({map,roughness:.9,envMapIntensity:.46,normalMap:normal,normalScale:new T.Vector2(.26,.26)})
  relief(mat,1700)
  mat.onBeforeCompile=shader=>{
    pavement(shader,'pos','1.-grass')
    Object.assign(shader.uniforms,{lawn:{value:turf},meadow:{value:grass},pavers:{value:pavers},apron:{value:paving},distant:{value:atlas}})
    shader.vertexShader='varying vec2 pos;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n pos=vec2(position.x,-position.y);')
    shader.fragmentShader='varying vec2 pos; uniform sampler2D lawn,meadow,pavers,apron,distant;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
      #include <map_fragment>
      ${underpassCutout}
      vec3 road=texture2D(distant,.5+pos*vec2(1.,-1.)/1700.).rgb;
      vec3 asphalt=diffuseColor.rgb;
      float detail=texture2D(map,pos*vec2(1.03,.98)).g;
      float grass=smoothstep(.025,.095,road.g-road.r);
      vec3 turf=texture2D(lawn,pos*vec2(.207,.49)).rgb;
      vec3 grain=vec3(.08)+asphalt*3.15+detail*.86;
      vec3 blades=.42+turf*vec3(1.72,1.14,1.86)+detail*.54;
      vec3 field=texture2D(meadow,pos*.185).rgb;
      blades*=.39+field*vec3(2.88,2.83,5.45);
      // Sidewalks use warm pigments in the ground atlas. Blocks are laid
      // in staggered courses, with the photographed paving over the joints.
      vec2 tile=pos*vec2(3.9,6.4);
      tile.x+=.5*mod(floor(tile.y),2.);
      vec2 edge=abs(fract(tile)-.5);
      float mortar=smoothstep(.41,.495,max(edge.x,edge.y))*(1.-smoothstep(.17,.84,fwidth(tile.y)));
      float walks=smoothstep(.024,.083,road.r-road.g);
      vec3 bricks=texture2D(pavers,pos*.37).rgb;
      float tone=mod(floor(tile.x)+floor(tile.y),3.)*(1.-smoothstep(.17,.84,fwidth(tile.y)));
      vec3 stone=mix(vec3(.68),bricks*vec3(6.,18.,22.),.56)+detail*.86;
      stone*=(.58+texture2D(apron,pos*vec2(.32,1.29)).g)*(.94-.32*mortar+.046*tone);
      diffuseColor.rgb=road*mix(mix(grain,stone,walks),blades,grass);
      `)
  }
  // Tile the original five-metre grid in local coordinates. Preserve its
  // UVs and triangle order so displacement and underpass cutouts line up.
  const grid=new T.PlaneGeometry(1700,1700,340,340)
  for(let y=0;y<340;y+=20)for(let x=0;x<340;x+=20){
    const tile=new T.BufferGeometry()
    for(const [key,attr] of Object.entries(grid.attributes))tile.setAttribute(key,attr)
    const indices=new Uint32Array(20*20*6)
    for(let row=0;row<20;row++){
      const first=((y+row)*340+x)*6
      indices.set(grid.index.array.subarray(first,first+120),row*120)
    }
    tile.setIndex(new T.BufferAttribute(indices,1))
    tile.boundingSphere=new T.Sphere(new T.Vector3(5*x-800,800-5*y,0),71)
    const m=mesh(scene,tile,mat)
    m.rotation.x=-Math.PI/2;m.receiveShadow=true;m.renderOrder=8
  }
}

export async function createWorld(scene,layout){
  const loader=new T.TextureLoader()
  const [sky,photos,normal]=await Promise.all([new HDRLoader().loadAsync(skyURL),campusMaterials(),loader.loadAsync(normalURL)])
  performance.mark('CU/assets')
  sky.mapping=T.EquirectangularReflectionMapping
  scene.environment=sky;scene.environmentIntensity=.62
  const dome=mesh(scene,new T.SphereGeometry(270,40,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sky:{value:sky}},
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;
    uniform sampler2D sky;
    void main(){
      vec3 d=normalize(dir);
      vec3 t=texture2D(sky,vec2(fract(atan(d.z,d.x)/6.283+.74),.51+asin(d.y)*.241)).rgb;
      vec3 rgb=mix(vec3(1.22,1.56,1.9),vec3(.043,.252,.86),smoothstep(-.1,.47,d.y));
      rgb*=mix(vec3(1.),clamp(.65+t*.46,.68,1.65),smoothstep(.04,.32,d.y)*.72);
      rgb+=vec3(.55,.48,.38)*smoothstep(1.2,4.7,t.r)*smoothstep(.04,.35,d.y);
      gl_FragColor=vec4(rgb,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  skyLight(dome.material)
  dome.renderOrder=12
  scene.fog=new T.FogExp2(0xc2d9e3,.0056)
  const sun=new T.DirectionalLight(0xffedd4,2.84)
  scene.add(sun,sun.target,new T.HemisphereLight(0xddeaff,0xf1d4bf,1.58))
  sun.castShadow=true;sun.shadow.normalBias=.026;sun.shadow.bias=-.00022;sun.shadow.radius=2
  const kit=builder(scene)
  blocks(scene,layout,kit,photos);entrance(layout,kit,photos)
  const checkpoint=security(scene,layout,kit)
  verges(layout,kit)
  shops(layout,kit,photos)
  landmarks(layout,kit,photos)
  grassEdges(layout,kit)
  const shadows=[]
  vehicles(layout,kit,shadows)
  const lamps=landscape(scene,layout,kit,photos,shadows)
  performance.mark('CU/scenery')
  const network=walkingNetwork(layout)
  // Separate thin, opaque paint from the low frequency surface mask.
  for(const {x,z,dx,dz,length,paint} of network.stripes){
    const bars=Math.floor(paint/.87),step=paint/bars
    for(let j=0;j<bars;j++){
      const along=length/2-paint/2+step*(j+.48)
      kit.box(0xe5e1d5,x+dx*along,.009,z+dz*along,step*.48,.009,2.86,-Math.atan2(dz,dx))
    }
  }
  kit.finish()
  performance.mark('CU/network')

  roads(scene,layout,shadows,photos,normal)
  performance.mark('CU/atlas')
  function drawWorld(p,camera,quality){
    lamps()
    dome.position.copy(camera.position)

    const s=sun.shadow
    if(s.mapSize.width!==quality.shadow){
      s.map?.dispose();s.map=null;s.mapSize.setScalar(quality.shadow)
      const size=quality.extent
      Object.assign(s.camera,{left:-size,right:size,bottom:-size,top:size,near:1,far:250})
      s.camera.updateProjectionMatrix()
    }
    const grid=quality.extent*2/quality.shadow
    const x=Math.round(p.x/grid)*grid,z=Math.round(p.z/grid)*grid
    sun.position.set(x+55,85,z-37);sun.target.position.set(x,0,z)
  }
  return {drawWorld,checkpoint,network}
}
