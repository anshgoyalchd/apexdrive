import * as T from 'three'
import {wetSurface} from './surface.js'
import {prefs} from './preferences.js'
import {random,clamp} from './physics.js'

export const air={wet:{value:0},gust:{value:0},rain:{value:0},day:{value:1},solar:{value:new T.Vector3()}}
export function pavement(shader,coord,mask='1.'){
  Object.assign(shader.uniforms,air)
  shader.fragmentShader='uniform float wet;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec2 meters=${coord};
    float patchNoise=texture2D(map,meters*.057).r;
    float soak=wet*(${mask});
    float film=smoothstep(.01,.095,patchNoise)*soak;
    float roughnessFactor=clamp(reliefSample.g+.11-.85*patchNoise-.43*soak-.23*film,.17+.12*soak,.98);
    diffuseColor.rgb*=clamp(.81+1.1*patchNoise,.76,1.)*(1.-.31*soak-.14*film);
  `)
  wetSurface(shader)
}
export function foliage(shader){
  shader.uniforms.gust=air.gust
  shader.vertexShader='uniform float gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    #ifdef USE_INSTANCING
      float seed=dot(instanceMatrix[3].xz,vec2(.34,.24));
      float sway=.023*sin(gust+seed)+.009*sin(3.6*gust+seed*5.);
      transformed.x+=sway*pow(clamp(uv.y,0.,1.),2.);
    #endif
  `)
}
export function skyLight(mat){
  Object.assign(mat.uniforms,air)
  mat.fragmentShader='uniform float day,rain,gust; uniform vec3 solar;\n'+mat.fragmentShader.replace('#include <tonemapping_fragment>',`
    float facing=max(dot(d,solar),0.);
    vec3 haze=mix(vec3(.045,.078,.15),vec3(1.2,1.36,1.54),day);
    vec3 night=mix(vec3(.045,.071,.128),vec3(.004,.009,.035),smoothstep(0.,.65,d.y));
    float stars=step(.997,fract(sin(dot(floor(d.xz/max(.1,d.y)*790.),vec2(73.13,53.79)))*4321.));
    night+=stars*.19*(1.-rain)*smoothstep(.12,.38,d.y);
    vec3 skyColor=mix(night,gl_FragColor.rgb,day);
    float lowSun=1.-smoothstep(.08,.5,solar.y);
    skyColor=mix(skyColor,vec3(1.15,.42,.14),lowSun*day*pow(facing,4.)*.58);
    skyColor+=mix(vec3(.6,.75,1.),vec3(1.,.85,.62),day)*(smoothstep(.99991,.99996,facing)*5.+pow(facing,64.)*.4);
    gl_FragColor.rgb=mix(skyColor,haze*(.68-.27*max(d.y,0.)),rain*.83);
    #include <tonemapping_fragment>`)
}
export function atmosphere(scene,camera,renderer,campus){
  const sun=scene.children.find(o=>o.isDirectionalLight),sky=scene.children.find(o=>o.isHemisphereLight)
  const baseFog=scene.fog.color.clone(),fog=scene.fog.density,env=scene.environmentIntensity
  const warm=new T.Color(0xffb078),white=new T.Color(0xfff2dc),blue=new T.Color(0x98baff)
  const nightFog=new T.Color(0x233554),storm=new T.Color(0x93a3af)
  const beam=new T.SpotLight(0xfff1d3,0,62,.52,.62,1.6)
  scene.add(beam,beam.target)
  const rand=random(713),coords=new Float32Array(1800*6)
  for(let i=0;i<coords.length;i+=6){
    coords[i]=rand()*36;coords[i+1]=rand()*16;coords[i+2]=rand()*36
    coords[i+3]=coords[i]-.055;coords[i+4]=coords[i+1]+.48;coords[i+5]=coords[i+2]+.032
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(coords,3))
  const origin=new T.Vector3()
  const drops=new T.LineSegments(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...air,origin:{value:origin}},
    vertexShader:`uniform vec3 origin;uniform float gust;varying float alpha;
    void main(){
      vec3 size=vec3(36.,16.,36.);
      vec3 a=position+vec3(.94,-9.,-.42)*gust;
      vec3 endOffset=mod(float(gl_VertexID),2.)*vec3(-.055,.48,.032);
      vec3 b=mod(a-endOffset-origin+size*.5,size)-size*.5+endOffset;
      alpha=smoothstep(0.,1.,min(8.-abs(b.y),18.-max(abs(b.x),abs(b.z))));
      gl_Position=projectionMatrix*viewMatrix*vec4(origin+b,1.);
    }`,
    fragmentShader:`uniform float rain,day;varying float alpha;void main(){gl_FragColor=vec4(vec3(.63,.72,.8)*(.23+.77*day),.21*alpha*rain);}`
  }))
  drops.frustumCulled=false
  // Camera-local particles should never appear twice in a road reflection.
  camera.layers.enable(1)
  drops.layers.set(1)
  scene.add(drops)
  let time=0,angle=campus?1.02:.46,exposure=1.02
  const offset=new T.Vector3()
  return (p,dt)=>{
    time+=dt
    const target=prefs.weather==='Rain'?1:prefs.weather==='Changing'?clamp(.4-.8*Math.cos(time*.044),0,1):0
    const rain=air.rain.value+=(target-air.rain.value)*(1-Math.exp(-dt*.7))
    air.wet.value+=(rain-air.wet.value)*(1-Math.exp(-dt*(rain>air.wet.value?.28:.043)))
    air.gust.value+=dt*(1.35+rain*.7)
    const wanted={Original:campus?1.02:.46,Noon:1.23,Sunset:.13,Night:-1.1,Cycle:1.02-time*.013}[prefs.light]
    angle+=Math.atan2(Math.sin(wanted-angle),Math.cos(wanted-angle))*(1-Math.exp(-dt*1.7))
    const h=Math.sin(angle),day=air.day.value=T.MathUtils.smoothstep(h,-.23,.35)
    const dir=air.solar.value.set((campus?.83:-.47)*Math.cos(angle),Math.max(.17,Math.abs(h)),(campus?-.56:-.88)*Math.cos(angle)).normalize()
    offset.copy(dir).multiplyScalar(123)
    sun.position.copy(sun.target.position).add(offset)
    sun.color.copy(warm).lerp(white,clamp(h,0,1)).lerp(blue,1-day)
    sun.intensity=(.45+day*(campus?2.48:3.14))*(1-.84*rain)
    sky.intensity=(.48+day*(campus?1.03:.78))*(1+.17*rain)
    scene.environmentIntensity=env*(.19+.81*day)*(1-.24*rain)
    scene.fog.color.copy(nightFog).lerp(baseFog,day).lerp(storm,rain*day*.72)
    scene.fog.density=fog*(1+.72*rain)*100/prefs.distance
    exposure+=((1.02+.23*(1-day)+.12*rain+(p.passage?.14:0))-exposure)*(1-Math.exp(-dt*3))
    renderer.toneMappingExposure=exposure
    // Keep the light count stable to avoid a shader rebuild on tunnel entry.
    beam.intensity=(campus?62:145)*(p.passage?1:1-day)
    const x=Math.sin(p.yaw),z=-Math.cos(p.yaw),d=campus?1.07:2.45
    beam.position.set(p.x+d*x,(p.y||0)+.86,p.z+d*z)
    beam.target.position.set(p.x+x*15,p.y||0,p.z+z*15)
    drops.visible=rain>.02&&!p.passage
    if(drops.visible){
      origin.copy(camera.position)
      geometry.setDrawRange(0,2*Math.floor(18*prefs.particles*rain))
    }
    p.rain=p.passage?0:rain
  }
}
