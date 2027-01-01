import * as T from 'three'
import {mesh,texture} from './car.js'
import {clamp,random} from './physics.js'
import {paintScuffs} from './damage.js'

// A moving local reflection probe. Refresh one face at a time, with no
// extra shadow passes, and use the sky for the physical diffuse lighting.
export function bodyReflections(scene,renderer,driver) {
  const target=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType})
  const probe=new T.CubeCamera(.45,1200,target)
  probe.coordinateSystem=renderer.coordinateSystem
  probe.updateCoordinateSystem()
  const abrasion=texture(512,512,ctx=>{
    const rng=random(437)
    ctx.fillStyle='black';ctx.fillRect(0,0,512,512)
    for(let band=0;band<25;band++){
      const x=rng()*512,y=rng()*512,slope=rng()*.26-.13
      for(let i=0;i<18;i++){
        const start=rng()*85,span=12+rng()**2*155,offset=rng()*32
        for(const repeat of [-512,0]){
          ctx.beginPath()
          for(let j=0;j<10;j++){
            const t=start+span*j/9
            ctx.lineTo(x+t+repeat,y+offset+t*slope+rng()*2)
          }
          ctx.lineWidth=.9+rng()**3*4;ctx.strokeStyle='#ff0045';ctx.stroke()
          ctx.lineWidth*=.43;ctx.strokeStyle='#ffeebb';ctx.stroke()
        }
      }
    }
  })
  abrasion.colorSpace=T.NoColorSpace
  abrasion.wrapS=abrasion.wrapT=T.RepeatWrapping
  for(const mat of [driver.paint,driver.glass]){
    mat.onBeforeCompile=shader=>{
      if(mat===driver.paint)paintScuffs(shader,abrasion)
      shader.uniforms.localCity={value:target.texture}
      shader.fragmentShader='uniform samplerCube localCity;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 rDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec3 detail=textureCube(localCity,rDir).rgb;
        float coatFresnel=pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.);
        outgoingLight=outgoingLight*(.82-coatFresnel*.17)+min(detail,vec3(3.2))*(.054+.24*coatFresnel);
        #include <opaque_fragment>
      `)
    }
  }
  let face=-1,prevX=Infinity,prevZ=Infinity,last=-Infinity
  return function update(p,profile,time,hidden) {
    if(face>=0 && (hidden || (time>=last && time-last<1/profile.probe)))return
    const distance=Math.hypot(p.x-prevX,p.z-prevZ)
    if(distance<1.4)return
    last=time
    probe.position.set(p.x,1.26,p.z)
    probe.updateMatrixWorld()
    driver.group.visible=false
    for(let n=0;n<(distance>70?6:1);n++){
      face=(face+1)%6
      renderer.setRenderTarget(target,face)
      renderer.render(scene,probe.children[face])
    }
    renderer.setRenderTarget(null)
    driver.group.visible=true
    prevX=p.x;prevZ=p.z
  }
}

export function skidMarks(scene,{rear=1.34,track=.885,halfWidth=.115}={}){
  const capacity=640
  const vertices=new T.BufferAttribute(new Float32Array(capacity*18),3).setUsage(T.DynamicDrawUsage)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',vertices)
  const marks=mesh(scene,geometry,new T.MeshBasicMaterial({color:0x120e0c,transparent:true,opacity:.46,side:T.DoubleSide,depthWrite:false}))
  marks.frustumCulled=false
  let slot=0,prev=null
  return function update(p,hand,clear=false){
    if(clear){vertices.array.fill(0);vertices.needsUpdate=true}
    if(clear || p.hit>2 || p.speed<2.6 || (!hand && p.skid<.56 && (p.rearSlip<.20 || p.drift<.08))){prev=null;return}
    if(prev && Math.hypot(p.x-prev.x,p.z-prev.z)<.18)return
    const s=Math.sin(p.yaw), c=Math.cos(p.yaw)
      const point=x=>[p.x+x*c-s*rear,(p.rearHeight??0)+.012,p.z+x*s+c*rear]
    const edges=track?[point(-track-halfWidth),point(-track+halfWidth),point(track-halfWidth),point(track+halfWidth)]:
      [point(-halfWidth),point(halfWidth)]
    const t={x:p.x,z:p.z,edges}
    if(prev)for(let i=0;i<edges.length;i+=2){
      const a=prev.edges[i],b=prev.edges[i+1],c=t.edges[i],d=t.edges[i+1]
      vertices.array.set([...a,...b,...c,...c,...b,...d],slot*18)
      slot=(slot+1)%capacity
      vertices.needsUpdate=true
    }
    prev=t
  }
}

// One draw call for a fixed pool of camera-facing puffs. Emit from the tire
// contact patches and let each puff expand, lose momentum and disperse.
export function tireSmoke(scene,{rear=1.34,track=.9}={}) {
  const sides=track?[-1,1]:[0]
  const rand=random(2025),count=88
  const map=texture(128,128,ctx=>{
    for(let i=0;i<52;i++){
      const a=rand()*Math.PI*2,d=rand()*39,r=10+rand()*15
      const x=64+Math.cos(a)*d,y=64+Math.sin(a)*d
      const cloud=ctx.createRadialGradient(x,y,0,x,y,r)
      cloud.addColorStop(0,'rgba(255,255,255,.48)')
      cloud.addColorStop(1,'rgba(255,255,255,0)')
      ctx.fillStyle=cloud
      ctx.fillRect(x-r,y-r,2*r,2*r)
    }
  })
  const plane=new T.PlaneGeometry()
  const geo=new T.InstancedBufferGeometry()
  geo.setIndex(plane.index)
  geo.setAttribute('position',plane.attributes.position)
  geo.setAttribute('uv',plane.attributes.uv)
  const centers=new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const params=new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('centerPos',centers)
  geo.setAttribute('puff',params)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{cloud:{value:map}},
    vertexShader:`
      attribute vec3 centerPos,puff;
      varying vec2 coords;
      varying float opacity;
      void main(){
        vec4 c=modelViewMatrix*vec4(centerPos,1.);
        float s=sin(puff.z),co=cos(puff.z);
        c.xy+=mat2(co,s,-s,co)*position.xy*puff.x;
        coords=uv;
        opacity=puff.y*smoothstep(.6,2.4,-c.z);
        gl_Position=projectionMatrix*c;
      }`,
    fragmentShader:`
      varying vec2 coords;
      varying float opacity;
      uniform sampler2D cloud;
      void main(){
        gl_FragColor=vec4(.74,.74,.75,texture2D(cloud,coords).a*opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const cloud=mesh(scene,geo,mat)
  cloud.frustumCulled=false
  const particles=Array.from({length:count},()=>({life:0}))
  let next=0,credit=0
  function reset(){
    for(const b of particles)b.life=0
    credit=next=geo.instanceCount=0
    cloud.visible=false
  }
  reset()
  function step(p,dt,high){
    const scrub=Math.max(.3*p.pushLoad,.42*p.skid*p.skid,clamp((p.rearSlip-.15)*3,0,1)*clamp((p.speed-4)/8,0,1)*p.drift)
    credit+=dt*scrub*(high?32:15)
    if(credit>=1){
      credit--
      const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
        for(const side of sides){
        const b=particles[next]
        next=(next+1)%count
          b.x=p.x+track*side*c-rear*s
          b.z=p.z+track*side*s+rear*c
        b.y=(p.rearHeight??0)+.14
        b.vx=p.vx*.22+side*c+rand()-.5
        b.vz=p.vz*.22+side*s+rand()-.5
        b.angle=rand()*6.28
        b.life=b.duration=.72+rand()*.54
        b.density=(.20+.18*p.wheelspin)*scrub
      }
    }
    let n=0
    for(const b of particles){
      if(b.life<=0)continue
      b.life-=dt
      const age=1-b.life/b.duration
      b.x+=dt*b.vx;b.z+=dt*b.vz;b.y+=dt*(.44+age*.4)
      b.vx*=1-3*dt;b.vz*=1-3*dt
      centers.setXYZ(n,b.x,b.y,b.z)
      params.setXYZ(n,.66+2.35*age,b.density*(1-age)**2,b.angle+age)
      n++
    }
    cloud.visible=n>0
    geo.instanceCount=n
    if(n)centers.needsUpdate=params.needsUpdate=true
    return n>0
  }
  return {step,reset}
}
