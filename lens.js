import * as T from 'three'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {prefs} from './preferences.js'
import {air} from './atmosphere.js'
import {mirror} from './surface.js'
import {random,clamp} from './physics.js'

function dustCloud(scene,bike){
  const count=Math.ceil(prefs.particles*1.6),rand=random(397)
  const points=new Float32Array(count*3),vel=new Float32Array(count*3),age=new Float32Array(count).fill(2)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(points,3))
  geo.setAttribute('age',new T.BufferAttribute(age,1))
  const dust=new T.Points(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...air,scale:{value:400}},
    vertexShader:`attribute float age; uniform float scale; varying float fade;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp((.15+age*1.3)*scale/max(.5,-eye.z),1.,160.);
      fade=smoothstep(0.,.08,age)*(1.-smoothstep(.12,1.,age))*smoothstep(.4,2.,-eye.z);
    }`,
    fragmentShader:`uniform float day;varying float fade;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float a=fade*(1.-smoothstep(.01,.98,dot(q,q)));
      if(a<.006)discard;
      gl_FragColor=vec4(vec3(.66,.48,.32)*(.15+.85*day),a*.17);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  dust.frustumCulled=false;dust.layers.set(1);scene.add(dust)
  let index=0,carry=0
  return (p,dt,height)=>{
    const v=Math.abs(p.speed),dry=1-air.wet.value
    const intensity=p.passage?0:dry*clamp((v-2)/10,0,1)*(p.loose?1:Math.max(p.skid||0,p.drift||0)*.37)
    carry+=dt*count*intensity
    const x=Math.sin(p.yaw),z=-Math.cos(p.yaw)
    while(carry>=1){
      carry--
      const i=index++%count,k=i*3,s=(index%2?1:-1)*(bike?.08:.81),r=bike?.74:1.38
      age[i]=0
      points[k]=p.x-r*x+s*z;points[k+1]=.09;points[k+2]=p.z-r*z-s*x
      vel[k]=rand()*1.4-.3+s*z;vel[k+1]=.26+rand()*.74;vel[k+2]=rand()-.5-s*x
    }
    let live=false
    for(let i=0;i<count;i++)if(age[i]<1){
      live=true;age[i]+=dt*.86
      for(let k=i*3;k<i*3+3;k++)points[k]+=dt*vel[k]
    }
    dust.visible=live&&!p.passage
    if(live){
      dust.material.uniforms.scale.value=height
      geo.attributes.position.needsUpdate=geo.attributes.age.needsUpdate=true
    }
  }
}

// A planar image depends on the current eye position. Reprojecting a cached
// image onto the road cannot correct parallax above the plane.
function planar(scene,renderer,camera){
  const ground=scene.children.find(o=>o.material?.userData?.road)
  if(!ground||prefs.mirrors!=='On')return ()=>{}
  const plane=new Reflector(new T.PlaneGeometry(),{textureWidth:512,textureHeight:288,multisample:0})
  plane.rotation.x=-Math.PI/2;plane.updateMatrixWorld()
  const inverse=plane.matrixWorld.clone().invert()
  const texture=plane.getRenderTarget().texture
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  return p=>{
    mirror.mirrorStrength.value=0
    if(p.passage||camera.position.y<.08||air.wet.value<.11)return
    camera.updateMatrixWorld()
    const update=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    ground.visible=false
    try{
      plane.onBeforeRender(renderer,scene,camera)
      mirror.reflectionMatrix.value.multiplyMatrices(plane.material.uniforms.textureMatrix.value,inverse)
      mirror.reflectionTex.value=texture
    }finally{
      ground.visible=true
      renderer.shadowMap.needsUpdate=update
    }
    mirror.mirrorStrength.value=T.MathUtils.smoothstep(air.wet.value,.11,.72)
  }
}

const vertexShader=`varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`
const bright=`uniform sampler2D frame; uniform vec2 px; varying vec2 st;
void main(){
  vec3 sum=vec3(0.);
  for(int i=0;i<4;i++){
    vec2 shift=vec2(float(i%2),float(i/2))*2.-1.;
    vec3 c=texture2D(frame,st+px*shift).rgb;
    float v=max(max(c.r,c.g),c.b);
    sum+=min(c,vec3(7.))*smoothstep(1.35,3.2,v);
  }
  gl_FragColor=vec4(.25*sum,1.);
}`
const composite=`varying vec2 st;
uniform sampler2D frame,glow,zbuf;
uniform vec2 px,clipRange,sunUV;
uniform float speedBlur,light,night;
float meters(vec2 t){
  float z=texture2D(zbuf,t).r;
  return clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x));
}
void main(){
  vec3 c=texture2D(frame,st).rgb;
  float depth=meters(st);
  vec2 axis=st-vec2(.5,.53);
  float amount=speedBlur*smoothstep(.16,.61,length(axis))*smoothstep(1.,4.,depth);
  if(amount>.0001){
    vec3 streak=c;
    float weight=1.;
    for(int i=1;i<=4;i++){
      vec2 q=st-axis*amount*float(i)*.25;
      float w=1.-smoothstep(.13,.55,abs(meters(q)/depth-1.));
      streak+=texture2D(frame,q).rgb*w;
      weight+=w;
    }
    c=streak/weight;
  }
  #ifdef FULL
    // Compare opposing depth samples. A flat sloping plane cancels out.
    if(depth<60.){
      float occlusion=0.;
      vec2 radius=px*clamp(.31/(depth*px.y),1.5,16.);
      for(int i=0;i<4;i++){
        float angle=float(i)*.785398;
        vec2 delta=vec2(cos(angle),sin(angle))*radius;
        vec2 dz=depth-vec2(meters(st+delta),meters(st-delta));
        vec2 w=1.-smoothstep(vec2(.25),vec2(.9),abs(dz));
        occlusion+=clamp(dot(clamp(dz*6.,-1.,1.),w)-.055,0.,1.);
      }
      c*=1.-.068*occlusion*(1.-smoothstep(25.,60.,depth));
    }
    // Accumulate light along the projected solar ray, rejecting geometry.
    if(light>.001){
      // Integrate homogeneous single scattering over the visible segment.
      float pathLength=min(depth,145.);
      float extinction=1.-exp(-.006*pathLength);
      float phase=pow(max(0.,1.-length(st-sunUV)),3.);
      c+=vec3(1.,.84,.57)*extinction*phase*light*.13;
      float rays=0.;
      vec2 toward=sunUV-st;
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      for(int i=0;i<12;i++){
        float t=(float(i)+jitter)/12.;
        vec2 q=st+toward*t;
        rays+=smoothstep(.62,1.,meters(q)/clipRange.y)*t;
      }
      c+=vec3(1.,.76,.49)*light*rays*.024*exp(-dot(toward,toward)*5.);
    }
  #endif
  vec3 halo=texture2D(glow,st).rgb*.24;
  for(int i=0;i<8;i++){
    float a=float(i)*.785398;
    vec2 dir=vec2(cos(a),sin(a))*px;
    halo+=texture2D(glow,st+dir*4.).rgb*.065+texture2D(glow,st+dir*9.).rgb*.03;
  }
  c+=halo*(.13+.11*night);
  float luma=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(luma),c,1.045)*mix(vec3(.966,1.,1.046),vec3(1.035,1.,.955),smoothstep(.04,.78,luma));
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function lens(scene,camera,renderer,bike){
  const dust=dustCloud(scene,bike)
  const size=new T.Vector2(),sun=new T.Vector3()
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const reflect=hdr?planar(scene,renderer,camera):()=>{}
  const enabled=prefs.effects!=='Off'&&hdr
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1),samples:prefs.aa==='On'?2:0})
  const bloom=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const uniforms={
    frame:{value:target.texture},glow:{value:bloom.texture},zbuf:{value:target.depthTexture},
    px:{value:new T.Vector2()},clipRange:{value:new T.Vector2(camera.near,camera.far)},
    sunUV:{value:new T.Vector2()},light:{value:0},night:{value:0},speedBlur:{value:0}
  }
  // A single triangle covers the screen, with no internal diagonal.
  const quad=new T.BufferGeometry()
  quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  quad.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2))
  const eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const pass=fragmentShader=>new T.Mesh(quad,new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,
    defines:prefs.effects==='Full'?{FULL:1}:{}
  }))
  const down=pass(bright),final=pass(composite)
  // Comparison mode uses a different camera but still needs the same
  // multisampled scene target, since the final canvas is a flat image.
  const copy=pass(`varying vec2 st; uniform sampler2D frame;
    void main(){
      gl_FragColor=texture2D(frame,st);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`)
  function blit(destination,mesh){
    renderer.setRenderTarget(destination)
    const clear=renderer.autoClear
    renderer.autoClear=false
    try{renderer.render(mesh,eye)}finally{renderer.autoClear=clear}
  }
  present.preview=view=>{
    if(!enabled){renderer.render(scene,view);return}
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    renderer.setRenderTarget(target)
    renderer.render(scene,view)
    blit(null,copy)
  }
  function present(p,dt){
    renderer.getDrawingBufferSize(size)
    const {x:w,y:h}=size
    dust(p,Math.min(dt,.09),h)
    reflect(p)
    if(!enabled){renderer.render(scene,camera);return}
    target.setSize(w,h);bloom.setSize(Math.ceil(w/4),Math.ceil(h/4))
    uniforms.px.value.set(1/w,1/h)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    sun.copy(air.solar.value).multiplyScalar(100).add(camera.position).project(camera)
    uniforms.sunUV.value.set(.5+.5*sun.x,.5+.5*sun.y)
    uniforms.light.value=sun.z<1&&!p.passage&&Math.max(Math.abs(sun.x),Math.abs(sun.y))<1?
      air.day.value*(1-air.rain.value):0
    uniforms.night.value=1-air.day.value
    uniforms.speedBlur.value=.054*prefs.blur*.01*prefs.motion*.01*T.MathUtils.smoothstep(Math.abs(p.speed),bike?9:22,bike?23:68)
    blit(bloom,down)
    blit(null,final)
  }
  present.prepare=async()=>{
    if(!renderer.compileAsync)return
    // Offscreen HDR shaders use different output and tone mapping defines.
    if(enabled)renderer.setRenderTarget(target)
    try{await renderer.compileAsync(scene,camera)}
    finally{renderer.setRenderTarget(null)}
  }
  return present
}
