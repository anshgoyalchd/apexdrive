import {relief} from './surface.js'
import * as T from 'three'
import {skyLight,pavement} from './atmosphere.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import skyURL from './assets/sky.hdr'
import roadURL from './assets/road.jpg'
import normalURL from './assets/normal.jpg'
import {texture,mesh} from './car.js'
import {random,BLOCK} from './physics.js'

function markings() {
  const tex=texture(2048,2048,(ctx,w)=>{
    ctx.fillStyle='#878787';ctx.fillRect(0,0,w,w)
    ctx.translate(w/2,w/2);ctx.scale(w/BLOCK,w/BLOCK)
    const rand=random(33)
    function rect(color,x,y,w,h) {ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
    for(let i=0;i<4;i++) {
      ctx.rotate(Math.PI/2)
      for(const x of [-6.34,-2.12,2.12,6.34]){
        for(let k=0;k<26;k++) rect('#16191a03',x+(rand()-.5)*.86+(k%2?-.79:.79),rand()*12,.15+rand()*.47,45+rand()*20)
      }
      for(const s of [-1,1]){
        const line='#ffd253'
        rect(line,.12*s-.066,11,.132,46)
        rect('#fdfbf1',s*8.53-.065,13,.13,44)
        for(let y=15;y<56;y+=7.2)rect('#fffffa',s*4.27-.078,y,.156,3.22)
        for(let y=16;y<55;y+=6.9) {
          rect('#353437',s*10.26-.19,y,.38,.724)
          for(let l=0;l<7;l++)rect('#686663',s*10.26-.16,y+l*.1,.32,.038)
        }
        for(let x=.57;x<10;x+=.985)rect('#dedbd4',s*x-.253,9.17,.506,2.65)
      }
      rect('#faf8f3',.27,12.53,8.32,.394)
      for(const x of [2.13,6.34]){
        rect('#ede8da',x-.103,18.6,.206,3.515)
        ctx.beginPath();ctx.moveTo(x,17.53);ctx.lineTo(x-.68,19.61);ctx.lineTo(x,19.21);ctx.lineTo(x+.68,19.61);ctx.fill()
      }
      const shade=ctx.createLinearGradient(8.6,0,10.7,0)
      shade.addColorStop(0,'#16141400');shade.addColorStop(.84,'#15141244');shade.addColorStop(1,'#070601bb')
      rect(shade,8.6,10.6,2.1,46)
      for(let i=0;i<34;i++){
        let x=rand()*20-10, y=rand()*48+8
        ctx.beginPath();ctx.moveTo(x,y)
        for(let j=0;j<14;j++){x+=rand()*.6-.3;y+=rand()*.34;ctx.lineTo(x,y)}
        ctx.strokeStyle='#13131358';ctx.lineWidth=.025;ctx.stroke()
      }
      for(let i=0;i<5300;i++)rect('#605f5c50',rand()*21-10.5,rand()*56,.04+rand()*.11,rand()*.24)
    }
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8
  return tex
}
export async function environment(scene,camera) {
  const loader=new T.TextureLoader()
  const [sky,map,normal]=await Promise.all([new HDRLoader().loadAsync(skyURL),loader.loadAsync(roadURL),loader.loadAsync(normalURL)])
  sky.mapping=T.EquirectangularReflectionMapping
  scene.environment=sky
  scene.environmentIntensity=.53
  const sunDir=new T.Vector3(-.353,.197,-1).normalize()
  const skyBall=mesh(scene,new T.SphereGeometry(820,48,24),new T.ShaderMaterial({
    uniforms:{tex:{value:sky},sunDir:{value:sunDir}},
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;
    uniform sampler2D tex;
    uniform vec3 sunDir;
    void main(){
      vec3 d=normalize(dir);
      float a=atan(d.z,d.x)+2.536;
      vec3 color=texture2D(tex,vec2(fract(a/6.283185+.5),.5+asin(d.y)*.166)).rgb;
      color=pow(color*vec3(.33,.28,.24),vec3(1.32));
      color*=mix(vec3(1.18,.89,.87),vec3(.27,.61,1.14),smoothstep(.09,.43,d.y));
      float glow=max(0.,dot(d,sunDir));
      color+=vec3(.09,.062,.04)*pow(glow,20.);
      color=mix(vec3(1.64,1.037,.72),color,smoothstep(-.095,.098,d.y));
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  // Draw sky behind opaque geometry using early depth rejection.
  skyLight(skyBall.material)
  skyBall.renderOrder=10
  scene.fog=new T.FogExp2(0xfdd7ba,.00645)
  const sun=new T.DirectionalLight(0xffdbad,3.55)
  scene.add(sun,sun.target,new T.HemisphereLight(0xbfdcff,0xffdcbc,1.1))
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{near:1,far:290})
  sun.shadow.normalBias=.032;sun.shadow.bias=-.00015;sun.shadow.radius=2
  map.colorSpace=T.SRGBColorSpace
  for(const tex of [map,normal]) {
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.repeat.set(140,140);tex.anisotropy=8
  }
  const paint=markings()
  // Dry, diffuse asphalt. Keep the aggregate and lane paint in the same light.
  const roadMat=new T.MeshStandardMaterial({map,roughness:.88,envMapIntensity:.31,normalMap:normal,normalScale:new T.Vector2(.29,.29)})
  relief(roadMat,896)
  roadMat.onBeforeCompile=shader=>{
    pavement(shader,'ground')
    shader.uniforms.paint={value:paint}
    shader.fragmentShader='uniform float day;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec2 cell=mod(ground+56.,112.)-56.;
      vec2 lamp=abs(vec2(abs(cell.x)-8.,abs(cell.y)-32.));
      vec2 lamp2=abs(vec2(abs(cell.y)-8.,abs(cell.x)-32.));
      float pool=exp(-min(dot(lamp,lamp),dot(lamp2,lamp2))*.039);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.715,.43)*pool*(1.-day)*1.6;
    `)
    shader.vertexShader='varying vec2 ground;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      ground=vec2(position.x,-position.y);`)
    shader.fragmentShader='varying vec2 ground;uniform sampler2D paint;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 lines=texture2D(paint,ground*vec2(1.,-1.)/112.+.5).rgb;
      diffuseColor.rgb*=lines*3.05;
      diffuseColor.rgb+=max(lines-.25,0.)*.43;`)
  }
  const road=mesh(scene,new T.PlaneGeometry(896,896,224,224),roadMat)
  road.rotation.x=-Math.PI/2;road.receiveShadow=true;road.renderOrder=8
  const sunOffset=new T.Vector3(-.51,.56,-1).multiplyScalar(117)
  const axisX=new T.Vector3().crossVectors(new T.Vector3(0,1,0),sunOffset).normalize()
  const axisY=new T.Vector3().crossVectors(sunOffset,axisX).normalize()
  let prevX=Infinity,prevZ=Infinity,lastProfile
  return (p,profile)=>{
    skyBall.position.copy(camera.position)
    road.position.set(Math.round(p.x/BLOCK)*BLOCK,0,Math.round(p.z/BLOCK)*BLOCK)
    const changed=lastProfile!==profile
    if(changed){
      lastProfile=profile
      const r=profile.extent
      Object.assign(sun.shadow.camera,{left:-r,right:r,bottom:-r,top:r})
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.map?.dispose()
      sun.shadow.map=null
      sun.shadow.mapSize.set(profile.shadow,profile.shadow)
      map.anisotropy=paint.anisotropy=profile.samples
      normal.anisotropy=profile.id==='high'?8:4
      map.needsUpdate=paint.needsUpdate=normal.needsUpdate=true
    }
    // Keep static shadows cached. Snap the light in shadow texels to
    // stop edges on palms and railings crawling when the window moves.
    const step=profile.shadow>=2048?.1:profile.id==='eco'?11:7
    if(!changed && Math.hypot(p.x-prevX,p.z-prevZ)<step)return false
    prevX=p.x;prevZ=p.z
    const texel=profile.extent*2/profile.shadow
    const center=sun.target.position.set(p.x,0,p.z)
    for(const axis of [axisX,axisY]){
      const offset=center.dot(axis)
      center.addScaledVector(axis,Math.round(offset/texel)*texel-offset)
    }
    sun.position.copy(center).add(sunOffset)
    return true
  }
}
