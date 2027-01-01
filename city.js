import * as T from 'three'
import {air} from './atmosphere.js'
import {texture,mesh} from './car.js'
import {BLOCK as S, CURB,random} from './physics.js'

function facade(type) {
  const rand=random(type+55)
  const tex=texture(1024,1024,(ctx,w,h)=>{
    ctx.fillStyle=['#293339','#c5b9a7','#647078'][type];ctx.fillRect(0,0,w,h)
    for(let x=0;x<w;x+=64) {
      const tower=rand()*.54+.12
      for(let y=0;y<h;y+=64) {
        const dx=type===1?9:2, dy=type===1?10:type===2?5:1
        const lit=rand()<.083, k=y/1024+rand()*.19
        ctx.save();ctx.translate(x+dx,y+dy)
        ctx.beginPath();ctx.rect(0,0,64-dx*2,64-dy*2);ctx.clip()
        ctx.fillStyle=lit?'#ffd995':k>tower?'#485560':'#9baeb7'
        ctx.fillRect(0,0,64,64)
        ctx.fillStyle='rgba(11,19,29,'+(rand()*.44+k*.24)+')';ctx.fillRect(0,0,64,64)
        const reflection=ctx.createLinearGradient(4,0,16,56)
        reflection.addColorStop(0,lit?'#ffeab687':'#aed5ff45')
        reflection.addColorStop(.48,lit?'#ffc6542b':'#ffd1ac19')
        reflection.addColorStop(1,'#10182689')
        ctx.fillStyle=reflection;ctx.fillRect(0,0,64,64)
        if(!lit && rand()<.18){
          ctx.fillStyle='#cac5b777'
          const len=rand()*49
          ctx.fillRect(0,0,64,len)
          for(let i=0;i<len;i+=3){ctx.fillStyle='#241c1729';ctx.fillRect(0,i,64,1)}
        }
        ctx.fillStyle='#0c1a2499';ctx.fillRect(0,0,64,4);ctx.fillRect(0,0,2,64)
        ctx.fillRect(31-dx,0,2,64);ctx.fillRect(0,51-dy*2,64,10)
        ctx.fillStyle='#ffffff4d';ctx.fillRect(2,0,1,64);ctx.fillRect(0,49-dy*2,64,1)
        if(lit){ctx.fillStyle='white';ctx.fillRect(6,10,15,3)}
        ctx.restore()
      }
    }
    for(let i=0;i<50000;i++) {ctx.fillStyle='#100a040a';ctx.fillRect(rand()*w,rand()*h,rand()*2,rand()*9)}
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=4
  const mat=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.56,envMapIntensity:.43})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.day=air.day
    shader.fragmentShader='uniform float day;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float glass=smoothstep(.003,.027,sampledDiffuseColor.b-sampledDiffuseColor.r);
      float office=smoothstep(.085,.16,sampledDiffuseColor.r-sampledDiffuseColor.b);
      totalEmissiveRadiance+=office*vec3(1.,.62,.26)*(1.-day)*.95;
      roughnessFactor=mix(.86,.26,glass);
    `)
  }
  return mat
}
function paving(){
  const rand=random(408)
  const map=texture(512,512,ctx=>{
    ctx.fillStyle='#68645f';ctx.fillRect(0,0,512,512)
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=i*128,y=j*128
      ctx.fillStyle='#d8cfc2';ctx.fillRect(x+1,y+1,126,126)
      const base=159+Math.floor(rand()*21)
      ctx.fillStyle='rgb('+base+','+(base-6)+','+(base-17)+')'
      ctx.fillRect(x+2,y+2,125,125)
    }
    for(let i=0;i<13000;i++){
      ctx.fillStyle=i%2?'#594c4035':'#fcf4d927'
      ctx.fillRect(rand()*512,rand()*512,1+rand()*2,rand()*3)
    }
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return new T.MeshLambertMaterial({map})
}
const signs=['PACIFIC   ★   HOTEL','S U N D O W N','KŌBA   /   COFFEE','M O T O R S','24   SEVEN','BAY   MARKET','CINEMA','WESTSIDE','E L Y S E','PARK   24H','R O A S T','CLUB  88','G A L L E R Y','SPORT   LAB','N O V A','RIVIERA']
function signBoard(){
  return new T.MeshBasicMaterial({map:texture(1024,2048,(ctx,w)=>{
    signs.forEach((name,i)=>{
      ctx.fillStyle=['#132629','#b33816','#313232','#181b23','#124652'][i%5]
      ctx.fillRect(0,i*128,w,128)
      ctx.fillStyle=i%3?'#fff1cf':'#ffb950';ctx.font='bold 76px Arial';ctx.textAlign='center'
      ctx.fillText(name,512,i*128+91,960)
    })
  })})
}
export function palmLeaf(){
  const rand=random(5664)
  const map=texture(256,512,ctx=>{
    ctx.strokeStyle='#c2ac64';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(128,512);ctx.lineTo(128,0);ctx.stroke()
    for(let i=0;i<104;i++)for(const s of [-1,1]){
      const y=510-i*4.7,t=i/104
      const l=(.65+rand()*.35)*Math.pow(Math.sin(t*Math.PI),.52)*129
      ctx.beginPath();ctx.moveTo(128,y);ctx.quadraticCurveTo(128+s*l*.61,y-5,128+s*l,y-26-rand()*43)
      ctx.quadraticCurveTo(128+s*l*.4,y-6,128,y+10);ctx.fillStyle=['#677034','#879047','#44582c','#354d22','#526833'][Math.floor(rand()*5)];ctx.fill()
    }
  })
  return new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.36,alphaToCoverage:true})
}
const colors=new Map()
export class Batch {
  constructor(){this.pos=[];this.uv=[];this.col=[];this.idx=[]}
  quad(a,b,c,d,color=0xffffff,u=1,v=1,v0=0){
    const n=this.pos.length/3
    this.pos.push(...a,...b,...c,...d)
    this.uv.push(0,v0,u,v0,u,v0+v,0,v0+v)
    if(!colors.has(color))colors.set(color,new T.Color(color).multiplyScalar(65535))
    const {r,g,b:blue}=colors.get(color)
    for(let i=0;i<4;i++)this.col.push(r,g,blue)
    this.idx.push(n,n+1,n+2,n,n+2,n+3)
  }
  box(x,y,z,w,h,d,col,tiled=false) {
    const x1=x-w/2,x2=x+w/2,z1=z-d/2,z2=z+d/2,Y=y+h
    const u=tiled?Math.max(1,Math.round(w/2.62))/16:1,v=tiled?Math.max(1,Math.round(h/3.24))/16:1,t=tiled?Math.max(1,Math.round(d/2.62))/16:1
    this.quad([x1,y,z2],[x2,y,z2],[x2,Y,z2],[x1,Y,z2],col,u,v,1-v)
    this.quad([x2,y,z1],[x1,y,z1],[x1,Y,z1],[x2,Y,z1],col,u,v,1-v)
    this.quad([x1,y,z1],[x1,y,z2],[x1,Y,z2],[x1,Y,z1],col,t,v,1-v)
    this.quad([x2,y,z2],[x2,y,z1],[x2,Y,z1],[x2,Y,z2],col,t,v,1-v)
    this.quad([x1,Y,z2],[x2,Y,z2],[x2,Y,z1],[x1,Y,z1],col)
    if(y>0)this.quad([x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2],col)
  }
  finish(group,mat,shadow=true) {
    if(!this.pos.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('color',new T.Uint16BufferAttribute(this.col,3,true))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geo.setIndex(this.idx);geo.computeVertexNormals()
    const obj=mesh(group,geo,mat)
    obj.matrixAutoUpdate=false
    obj.castShadow=shadow;obj.receiveShadow=true
  }
}
export function palm(solid,leaves,rand,x,z,height) {
  const angle=rand()*6, bend=.28+rand()*.89
  const trunk=(a,t)=>[x+Math.cos(a)*(.217-.089*t)+bend*Math.cos(angle)*t*t,.12+height*t,z+Math.sin(a)*(.217-.089*t)+bend*Math.sin(angle)*t*t]
  for(let i=0;i<6;i++)for(let j=0;j<7;j++){
    const a=j*2*Math.PI/7,b=(j+1)*2*Math.PI/7,t=i/6,u=(i+1)/6
    solid.quad(trunk(b,t),trunk(a,t),trunk(a,u),trunk(b,u),i%2?0x685344:0x75604c)
  }
  const [cx,h,cz]=trunk(0,1)
  for(let j=0;j<19;j++){
    const a=angle+j*2.399, length=2.06+rand()*1.64, slope=j/19*3.63-.98
    const pt=(s,t)=>[cx+Math.cos(a)*length*t-s*Math.sin(a)*.73,h+t*slope-1.99*t*t+.434*Math.sin(t*Math.PI),cz+Math.sin(a)*length*t+s*Math.cos(a)*.73]
    for(let i=0;i<4;i++){
      const t=i/4,u=(i+1)/4
      leaves.quad(pt(-1,t),pt(1,t),pt(1,u),pt(-1,u),0xffffff,1,.25,t)
    }
  }
}
const wrapIndex=(n,m)=>(n%m+m)%m
export function district(i,j) {
  if(i===-1 && j===-1)return 'park'
  if((i===0 && j===-1)||(i===-1 && j===-2))return 'retail'
  const r=random(Math.imul(i,3843717)^Math.imul(j,2728139))()
  return r<.17?'park':r<.48?'retail':'city'
}
export function city(scene) {
  const pavement=paving()
  const facadeMat=[0,1,2].map(facade)
  const solidMat=new T.MeshLambertMaterial({vertexColors:true})
  const leavesMat=palmLeaf(),signMat=signBoard(), lights=new T.MeshBasicMaterial({vertexColors:true})

  const signals=[...Array.from({length:4},()=>new T.MeshBasicMaterial())]
  const tiles=new Map()
  function tile(i,j,detail) {
    const group=new T.Group()
    group.position.set((i+.5)*S,0,(j+.5)*S)
    group.updateMatrix()
    group.matrixAutoUpdate=false
    const seed=Math.imul(i,45215731)^Math.imul(j,33957277)^8541
    const rand=random(seed),foliage=random(seed^3581)
    const solid=new Batch(),facades=[new Batch(),new Batch(),new Batch()],boards=new Batch(),leaves=new Batch(),bulbs=new Batch(),lamps=signals.map(()=>new Batch())
    const kind=district(i,j),g=S/2-CURB
    solid.box(0,-.21,0,g*2,.365,g*2,0xa39c90)
    const walk=new Batch()
    walk.quad([-g,.16,g],[g,.16,g],[g,.16,-g],[-g,.16,-g],0xffffff,15,15)
    walk.finish(group,pavement,false)
    if(kind==='park'){
      solid.box(0,.16,0,2*g-8,.24,2*g-8,0x505e30)
      solid.box(0,.4,0,2*g-8,.04,4.3,0xc7b79c)
      solid.box(0,.4,0,4.3,.04,2*g-8,0xc7b79c)
    }
    // Four street frontages around a square block.
    for(let k=0;k<4;k++) {
      const transform=(x,z)=>[[x,z],[-z,x],[-x,-z],[z,-x]][k]
      function box(batch,x,y,z,w,h,d,col,tile=false){
        const [X,Z]=transform(x,z)
        batch.box(X,y,Z,k%2?d:w,h,k%2?w:d,col,tile)
      }
      const edge=(x,y,z,w,h,d,col)=>box(solid,x,y,z,w,h,d,col)
      edge(0,.153,g-.138,2*g,.059,.276,0xded4c4)
      const max=g-5
      const count=kind==='retail'?4:3
      if(kind!=='park')for(let l=0;l<count;l++) {
        // Consecutive sides own alternating corners.
        const depth=17.5,lot=(2*max-depth)/count, width=lot-.54-rand()*1.5
        const x=-max+lot*(l+.5), z=max-depth/2-rand()*1.4
        const type=kind==='retail'?1:Math.floor(rand()*3)
        const h=3.24*(kind==='retail'?1+Math.floor(rand()*4):3+Math.floor(rand()**1.66*21))
        const trim=[0xe2d8c5,0xc2b6a4,0xb8bfc2,0x56565a,0x948578][Math.floor(rand()*5)]
        const tint=[0xffebd8,0xa2bacb,0xb8b2a9,0xf9f9fa,0x839da5][Math.floor(rand()*5)]
        const front=z+depth/2
        box(facades[type],x,4.3,z,width,h,depth,tint,true)
        edge(x,4.24+h,z,width+.34,.45,depth+.36,trim)
        edge(x,4.6+h,z,width*.57,1.8,depth*.44,0x85807a)
        box(facades[0],x,.16,z,width,4.19,depth,0x909197,true)
        edge(x,3.81,z,width+.45,.64,depth+.75,trim)
        const board=wrapIndex(seed+l*7+k*3,signs.length)
        const signW=Math.min(width-.9,8+rand()*4)
        if(!detail)continue
        for(const s of [-1,1]){
          edge(x+s*(width/2-.26),.156,front,.56,h+4.32,.46,trim)
          edge(x+s*width*.239,.156,front,.31,3.86,.38,trim)
        }
        if(type!==0)for(let y=7.43;y<h+4;y+=3.24)edge(x,y,z,width+.41,.196,depth+.45,trim)
        if(type===2)for(let b=-2;b<=2;b++)edge(x+width*b/6,4.28,front,.18,h,.47,trim)
        // Recessed lintels, paired door pulls and a projecting threshold.
        for(const side of [-1,1]){
          edge(x+side*.13,1.13,front+.33,.037,.74,.058,0xd6c6a5)
          edge(x+side*.185,1.08,front+.28,.09,.84,.055,0x4f4a45)
        }
        edge(x,.17,front+.28,2.63,.074,.58,0x948b80)
        edge(x,2.86,front+.23,width-.24,.105,.15,0x222527)
        edge(x,3.27,front+.65,width,.143,1.52,0x37312e)
        edge(x,.17,front+.04,width,.36,.29,0x373439)
        for(const side of [-1,1]) {
          edge(x+side*1.32,.17,front+.17,.097,2.68,.16,0x26262a)
          edge(x+side*.17,1.06,front+.21,.047,.62,.113,0xaea89b)
          box(bulbs,x+side*width*.32,3.218,front+.53,2.36,.056,.14,0xffe1a3)
        }
        edge(x,2.81,front+.17,2.74,.096,.16,0x26262a)
        edge(x,.17,front+.22,2.94,.088,.61,0x887f76)
        if(board%3===0) {
          for(let floor=7.51;floor<Math.min(h+4,22);floor+=6.48){
            edge(x,floor,front+.49,width*.77,.194,1.34,trim)
            edge(x,floor+1.1,front+1.13,width*.77,.068,.058,0x332e29)
            for(let n=-8;n<=8;n++)edge(x+n*.0475*width,floor,front+1.13,.059,1.13,.059,0x332e29)
          }
        }
        const sign=(u,y)=>{const [X,Z]=transform(x+u,front+1.42);return [X,y,Z]}
        const a=signW/2
        boards.quad(sign(-a,3.37),sign(a,3.37),sign(a,4.58),sign(-a,4.58),0xffffff,1,.06,(15-board)/16+.001)
      }
      if(!detail)continue
      for(let l=-2;l<=2;l++){
        const x=l*17.6+foliage()*2.8
        edge(x,.155,g-1.67,1.42,.023,1.51,0x3a3730)
        palm(solid,leaves,foliage,...transform(x,g-1.67),6.4+foliage()*6.1)
        if(kind==='park' && l%2===0) palm(solid,leaves,foliage,...transform(x+3,g-11),7+foliage()*7)
      }
      for(const x of [-31,10]){
        for(const s of [-1,1])edge(x+s*.91,.16,g-2.05,.135,.51,.68,0x343331)
        edge(x,.63,g-2.05,2.33,.126,.66,0x815b3b)
        edge(x,.77,g-2.31,2.33,.38,.126,0x785438)
        edge(x+1.99,.16,g-1.68,.64,1.154,.64,0x414344)
        edge(x+1.99,1.07,g-1.68,.68,.12,.69,0x151517)
      }
      for(const x of [-25,23]){
        edge(x,.16,g-.57,.168,7.62,.168,0x343639)
        edge(x,.16,g-.57,.322,.85,.322,0x48474a)
        edge(x,7.698,g+.97,.114,.105,3.24,0x363739)
        edge(x,7.615,g+2.6,.448,.189,1.183,0x24272c)
        box(bulbs,x,7.588,g+2.61,.392,.038,1.1,0xffedbb)
      }
      // Signals face the lanes approaching this corner.
      const post=-g+1
      edge(post,.16,g-.74,.192,5.89,.192,0x303237)
      edge(post-4.92,5.82,g-.74,10.02,.134,.144,0x343437)
      for(const offset of [3.26,7.47]){
        edge(post-offset,4.61,g-.74,.469,1.236,.422,0x222228)
        for(let n=0;n<3;n++) {
          const m=(n===1?null:lamps[2*(k%2)+n/2])
          box(m||solid,post-offset,5.493-n*.398,g-.509,.243,.247,.061,0x392819)
        }
      }
    }
    solid.finish(group,solidMat)
    facades.forEach((b,n)=>b.finish(group,facadeMat[n]))
    boards.finish(group,signMat,false);leaves.finish(group,leavesMat);bulbs.finish(group,lights,false)
    lamps.forEach((b,n)=>b.finish(group,signals[n],false))
    scene.add(group)
    return {group,detail}
  }
  let prev='',pending=[]
  function install([key,i,j,detail]){
    if(tiles.has(key))remove(key)
    tiles.set(key,tile(i,j,detail))
  }
  function update(p,time) {
    lights.color.setScalar(1+1.6*(1-air.day.value))
    const phase=wrapIndex(time,24)
    for(let n=0;n<2;n++) {
      const on=(phase+12*n)%24<10
      signals[2*n].color.set(on?0x311a17:0xff3012);signals[2*n+1].color.set(on?0x31ff90:0x13261a)
    }
    const a=Math.round(p.x/S),b=Math.round(p.z/S)
    if(prev===a+','+b){
      if(pending.length)install(pending.shift())
      return
    }
    const jump=!tiles.has(a+','+b)
    pending=[]
    prev=a+','+b
    const keep=new Set()
    for(let i=a-3;i<a+3;i++)for(let j=b-3;j<b+3;j++){
      const key=i+','+j,detail=(i-a+.5)**2+(j-b+.5)**2<4
      const old=tiles.get(key)
      if(!old || old.detail!==detail)pending.push([key,i,j,detail])
      keep.add(key)
    }
    for(const key of tiles.keys())if(!keep.has(key))remove(key)
    if(jump)while(pending.length)install(pending.shift())
  }
  function remove(key){
    const {group}=tiles.get(key)
    scene.remove(group)
    group.children.forEach(m=>m.geometry.dispose())
    tiles.delete(key)
  }
  return update
}
