import * as T from 'three'
import {random,clamp} from './physics.js'

export const BLAST=1.25, RESULT=2.05, RESTART=RESULT+10
export function countdown(time){
  return Math.max(0,Math.min(10,Math.ceil(RESTART-time)))
}

// One instanced pass for buoyant smoke, flames, expanding fireball and sparks.
// Motion is evaluated from elapsed time so Eco and High show the same blast.
export function wreckEffects(scene){
  const group=new T.Group()
  scene.add(group)
  group.visible=false
  const rng=random(8345), count=184
  const seed=Array.from({length:count},()=>[rng(),rng(),rng(),rng()])
  const plane=new T.PlaneGeometry()
  const geo=new T.InstancedBufferGeometry()
  geo.setIndex(plane.index)
  geo.setAttribute('position',plane.attributes.position)
  const center=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
  const params=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  geo.setAttribute('offsetPos',center)
  geo.setAttribute('sizeHeat',params)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 offsetPos;
      attribute vec4 sizeHeat;
      varying vec2 p;
      varying vec2 heat;
      varying float phase;
      void main(){
        phase=offsetPos.y*4.+offsetPos.x*5.;
        vec4 v=modelViewMatrix*vec4(offsetPos,1.);
        v.xy+=position.xy*sizeHeat.xy;
        p=position.xy*2.;
        heat=sizeHeat.zw;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying vec2 heat;
      varying float phase;
      void main(){
        float ripple=sin(p.x*9.+phase)*sin(8.*p.y-phase)+.52*sin(p.y*19.+p.x*7.+phase);
        float r=length(p)+ripple*.095;
        float alpha=(1.-smoothstep(.31,.93,r))*heat.y;
        if(alpha<.01) discard;
        float h=clamp(heat.x-r*.46,0.,1.);
        vec3 smoke=mix(vec3(.055,.047,.051),vec3(.28,.245,.213),r);
        vec3 fire=mix(vec3(.8,.105,.012),vec3(1.,.62,.035),smoothstep(.16,.7,h));
        fire=mix(fire,vec3(1.,.99,.72),smoothstep(.65,1.,h));
        gl_FragColor=vec4(heat.x<0.?smoke:fire,alpha);
      }`
  })
  const cloud=new T.Mesh(geo,mat)
  cloud.frustumCulled=false
  cloud.renderOrder=6
  group.add(cloud)
  const ring=new T.Mesh(new T.PlaneGeometry(8,8),new T.ShaderMaterial({
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    uniforms:{power:{value:0}},
    vertexShader:'varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float power; varying vec2 v; void main(){gl_FragColor=vec4(1.,.22,.02,power*(1.-smoothstep(.0,.5,length(v))));}'
  }))
  ring.rotation.x=-Math.PI/2
  ring.position.set(0,.04,-.9)
  group.add(ring)
  return {clear(){group.visible=false},update(p,time,camera){
    group.visible=true
    group.position.set(p.x,0,p.z)
    group.rotation.y=-p.yaw
    const t=time-BLAST,burst=t>=0?Math.exp(-t*4.7):0
    const rise=clamp(time*2,0,1)
    ring.material.uniforms.power.value=rise*(.32+.065*Math.sin(time*23))+burst
    let n=0
    function emit(x,y,z,w,h,temp,alpha){
      center.setXYZ(n,x,y,z)
      params.setXYZW(n++,w,h,temp,alpha)
    }
    for(let i=0;i<count;i++){
      const [a,b,c,d]=seed[i],angle=6.283*a
      const x=Math.cos(angle),z=Math.sin(angle)
      if(i<42){
        const f=(b+time*(.34+c*.17))%1
        if(f>time*.52)continue
        const size=.65+f*2.6+burst
        emit(x*d+f*.87,1+f*5,-1.2+z*d+f,size,size,-1,.68*(1-f)*rise)
      }else if(i<102){
        const f=(c+time*(.92+d*.77))%1
        const s=(1-f)*rise*(.74+.44*b)
        emit(x*b*.93+.14*Math.sin(17*time+angle),.76+f*(1.4+b)*rise,-1.32+z*d+.95*burst,s,s*(1.4+d),1.08-f,.88*(1-f))
      }else if(t>=0 && i<138 && t<1.1){
        const r=(1-Math.exp(-4*t))*(1+b*2)
        emit(x*r,1+r*c+t*1.7,-.48+z*r,1.6+d*2,1.9+d*2,1.35-t,1-t/1.1)
      }else if(t>=0 && i>=138 && t<2){
        const y=.91+t*(2+c*8)-4.905*t*t
        if(y>0)emit(x*t*(2+b*7),y,z*t*(2+b*7),.05,.095+d*.16,1.2,1-t/2)
      }
    }
    geo.instanceCount=n
    center.needsUpdate=params.needsUpdate=true
    const angle=.66-p.yaw+.19*Math.min(time,3)
    const dist=6.5+1.3*burst+Math.max(0,1-camera.aspect)*5
    camera.position.set(p.x+Math.sin(angle)*dist,2.4+.8*burst,p.z+Math.cos(angle)*dist)
    camera.lookAt(p.x,1.23+.18*burst*Math.sin(65*t),p.z)
    camera.rotation.z+=.09*burst*Math.cos(51*t)
    camera.fov=59
  }}
}
