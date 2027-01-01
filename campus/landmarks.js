import {surfaces} from '../surface.js'
import * as T from 'three'
import {air} from '../atmosphere.js'
import {texture} from '../texture.js'
import {random} from '../physics.js'
import {fountain,court,feature} from './sites.js'
import {local} from './architecture.js'
import survey from './reconstruction.json' with {type:'json'}

const cylinder=new T.CylinderGeometry(1,1,1,16)
const drum=new T.CylinderGeometry(1,1,1,64)
const shrub=new T.IcosahedronGeometry(1,1)
const globe=new T.SphereGeometry(1,10,7)
const white=0xf6efdc,steel=0x394444,stone=0xd4ac91,red=0xab4334
const front=new T.PlaneGeometry()
const tyre=new T.TorusGeometry(.266,.067,7,22).rotateY(Math.PI/2)
const rimRing=new T.TorusGeometry(.188,.019,5,22).rotateY(Math.PI/2)
function parkedBike(layout,kit,x,z,yaw,colour){
  const {block,part,spot}=local(kit,x,z,yaw)
  for(const s of [-1,1]){
    part(tyre,0x17181b,0,.323,s*.676,1,1,1)
    part(rimRing,0xaca99b,0,.323,s*.676,1,1,1)
    part(cylinder,0x666969,0,.323,s*.676,.109,.21,.109,Math.PI/2)
    layout.obstacle(...spot(0,s*.52),.32)
    block(steel,.099*s,.58,-.63,.044,.57,.049)
    block(0x232224,s*.105,.35,.42,.067,.07,.49)
    block(steel,.265*s,1.07,-.49,.022,.185,.024,-s*.42)
    part(globe,0x151c20,.303*s,1.166,-.49,.079,.049,.042)
  }
  part(globe,colour,0,.788,-.208,.223,.19,.356)
  block(steel,0,.478,0,.36,.39,.48)
  for(let j=0;j<6;j++)block(0x8b9698,0,.43+.031*j,-.185,.38,.014,.16)
  block(steel,0,.959,-.476,.713,.045,.042)
  block(steel,0,.877,-.514,.053,.24,.13)
  block(0x322e29,0,.77,-.621,.29,.194,.24)
  block(white,0,.77,-.749,.24,.13,.034)
  part(globe,0x232123,0,.786,.313,.18,.083,.38)
  block(colour,0,.69,.449,.32,.145,.57)
  block(0xaa2416,0,.724,.758,.29,.089,.066)
  block(0xe7dfcb,0,.603,.763,.225,.093,.028)
  block(0x999795,.188,.326,.43,.098,.093,.64)
  block(steel,-.151,.188,.111,.028,.422,.024,-.39)
}
function bench(kit,x,z,yaw){
  const {block}=local(kit,x,z,yaw)
  for(const u of [-.78,.78]){
    block(steel,u,.27,0,.095,.51,.47)
    block(steel,u,.66,-.21,.075,.47,.07)
  }
  for(let j=0;j<3;j++)block(0x986044,0,.52,j*.17-.17,1.92,.075,.145)
  for(let j=0;j<2;j++)block(0xaa6a46,0,.686+.157*j,-.19,1.92,.14,.074)
}
function fountainPark(layout,kit,{hedge}){
  const {x,z}=fountain,{part,box,pole}=kit
  const water=new T.MeshStandardMaterial({color:0x216b78,roughness:.14,metalness:.02,envMapIntensity:1.35})
  water.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,air,{currentMap:{value:surfaces().flow}})
    shader.fragmentShader='uniform sampler2D currentMap; uniform float gust,rain;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 p=(transpose(mat3(viewMatrix))*vViewPosition-cameraPosition).xz;
      vec2 current=texture2D(currentMap,p*.063).rg*2.-1.;
      float phase=fract(gust*.21);
      vec2 waveA=texture2D(currentMap,p*.26-current*phase*.18).rg;
      vec2 waveB=texture2D(currentMap,p*.26-current*fract(phase+.5)*.18).rg;
      vec2 flow=2.*mix(waveA,waveB,abs(2.*phase-1.))-1.+.55*vec2(sin(4.7*p.x+gust*2.+sin(3.*p.y)),cos(7.1*p.y-gust*2.2+cos(p.x*4.)));
      flow+=rain*.52*sin(p.yx*36.+gust*9.);
      normal=normalize(normal+mat3(viewMatrix)*vec3(flow.x,0.,flow.y)*.09);
    `)
  }
  const spray=new T.MeshBasicMaterial({color:0xe3fbff,transparent:true,opacity:.68,depthWrite:false})
  const ring=(r,h,y,color)=>part(drum,color,x,y,z,r,h,r)
  ring(8.27,.28,.14,stone);ring(7.94,.36,.35,0xca826c);ring(7.8,.18,.58,white)
  ring(7.42,.05,.67,water)
  for(let i=0;i<3;i++)ring(3.7-i*.81,.24,.76+i*.24,i===2?white:0xd6b599)
  ring(1.49,.1,1.52,water)
  const point=(r,a)=>[x+r*Math.cos(a),z+r*Math.sin(a)]
  for(let i=0;i<13;i++){
    const a=i*Math.PI/6
    const r0=i===12?.17:3.74,r1=i===12?.18:6.43,h=i===12?3.8:1.49
    const path=new T.CatmullRomCurve3(Array.from({length:8},(_,j)=>{
      const q=j/7,[u,v]=point(r0+(r1-r0)*q,a)
      return new T.Vector3(u,1.54-.88*q+h*4*q*(1-q),v)
    }))
    part(new T.TubeGeometry(path,16,i===12?.12:.04,5,false),spray,0,0,0,1,1,1)
    const [u,v]=point(r1,a)
    part(globe,spray,u,.73,v,.44,.09,.44)
  }
  // Open circular aisles point at the ends of the mapped theatre.
  for(let j=0;j<6;j++){
    const r=17.4+j*1.91,top=.33+j*.29
    for(let i=0;i<56;i++){
      if(i%14===0||i%14===13)continue
      const a=-1.22+(i+.5)*2.44/56
      const [u,v]=point(r,a),yaw=Math.PI/2-a,w=r*2.44/56
      box(0xc08272,u,top/2,v,w+.018,top,1.02,yaw)
      box(0xe2b19e,u,top+.055,v,w+.036,.12,1.1,yaw)
      const [b,c]=point(r+.92,a)
      box(0x7d9847,b,top/2,c,w+.06,top,.89,yaw)
      if(j===0||j===5)layout.obstacle(u,v,.65)
    }
  }
  for(let i=0;i<30;i++){
    const a=i*Math.PI/15,r=Math.abs(Math.sin(a))<.9&&Math.cos(a)>0?31:15
    if(Math.abs(Math.sin(a))<.16)continue
    const [u,v]=point(r,a)
    if(layout.roadGrade(u,v))continue
    if(i%2===0){
      pole(steel,u,v,3.22,.065);pole(steel,u,v,.58,.184)
      part(globe,white,u,3.38,v,.24,.25,.24)
      layout.obstacle(u,v,.18)
    }else{
      part(shrub,hedge,u,.71,v,.86,.78,.86,a)
      if(r===15){
        const [b,c]=point(13.38,a)
        bench(kit,b,c,-Math.PI/2-a);layout.obstacle(b,c,.74)
      }
    }
  }
  const pond=feature(1590616709)
  const shape=new T.Shape(pond.path.map(([a,b])=>new T.Vector2(a-pond.x,-b+pond.z)))
  part(new T.ShapeGeometry(shape).rotateX(-Math.PI/2),water,pond.x,.11,pond.z,1,1,1)
  pond.path.slice(1).forEach(([u,v],i)=>{
    const [a,b]=pond.path[i]
    box(stone,(a+u)/2,.15,(b+v)/2,Math.hypot(u-a,v-b)+.22,.36,.42,-Math.atan2(v-b,u-a))
  })
}

function sports(layout,kit){
  const {part,box,pole}=kit
  const {x,z,path}=court
  const yaw=Math.atan2(path[1][0]-path[0][0],path[1][1]-path[0][1])
  const paint=texture(768,1536,c=>{
    c.scale(43,43);c.translate(384/43,768/43)
    c.fillStyle='#ae5941';c.fillRect(-10,-18,20,36)
    c.fillStyle='#48857c';c.fillRect(-7.5,-14,15,28)
    c.strokeStyle='#fff2da';c.lineWidth=.093;c.strokeRect(-7.5,-14,15,28)
    c.beginPath();c.arc(0,0,1.8,0,6.29);c.stroke()
    c.beginPath();c.moveTo(-7.5,0);c.lineTo(7.5,0);c.stroke()
    for(let j=0;j<2;j++){
      c.rotate(Math.PI)
      c.fillStyle='#b65745';c.fillRect(-2.45,8.2,4.9,5.8);c.strokeRect(-2.45,8.2,4.9,5.8)
      c.beginPath();c.arc(0,8.2,1.8,0,6.29);c.stroke()
      c.beginPath();c.moveTo(-6.75,14);c.arc(0,12.425,6.75,Math.PI,Math.PI*2);c.lineTo(6.75,14);c.stroke()
    }
    const rand=random(233)
    for(let i=0;i<46000;i++){
      c.fillStyle=i%2?'#63211716':'#e4dcc61d';c.fillRect(rand()*18-9,rand()*36-18,rand()*.135,rand()*.067)
    }
  })
  const {spot,block,part:piece}=local(kit,x,z,yaw)
  part(new T.PlaneGeometry(16.3,35.8).rotateX(-Math.PI/2),new T.MeshLambertMaterial({map:paint}),x,.025,z,1,1,1,yaw)
  // Horizontal plane before rotating about the up axis.
  for(const s of [-1,1]){
    block(0x234987,0,.45,15.8*s,1.45,.89,1.89)
    block(white,0,1.89,15.45*s,.18,3.36,.23)
    block(white,0,3.52,14.16*s,.22,.19,2.76)
    block(white,0,3.56,12.82*s,1.83,1.1,.072)
    for(const j of [-1,1]){
      block(red,j*.34,3.33,12.77*s,.044,.51,.04)
      block(red,0,3.33+.25*j,12.77*s,.71,.046,.04)
    }
    piece(rim,0xb53323,0,3.05,12.47*s,1,1,1)
    for(let i=0;i<10;i++)block(white,.186*Math.sin(i*.628),2.896,12.47*s+.186*Math.cos(i*.628),.012,.28,.012)
    layout.obstacle(...spot(0,15.78*s),1)
  }
  // Football nets, volleyball nets, pitch wickets and floodlights.
  const pitch=local(kit,...survey.pitch,-.08)
  for(const s of [-1,1]){
    for(let j=0;j<=9;j++){
      pitch.block(white,s*55,2.44-j*.27,0,.022,.022,7.32)
    }
    for(const k of [-1,1]){
      pitch.block(white,53*s,1.22,3.66*k,.125,2.46,.125)
      pitch.block(white,54*s,2.44,3.66*k,2,.08,.08)
      layout.obstacle(...pitch.spot(53*s,3.66*k),.1)
    }
    pitch.block(white,53*s,2.44,0,.12,.12,7.44)
    for(let i=-15;i<=15;i++)pitch.block(white,55*s,1.21,i*.24,.018,2.41,.018)
    const net=feature(1590616725)
    for(const k of [-1,1]){
      const a=net.x+7*s+5*k,b=net.z
      pole(white,a,b,2.6,.069);layout.obstacle(a,b,.08)
    }
    for(let i=0;i<9;i++)box(i?steel:white,net.x+s*7,2.43-i*.12,net.z,10,i?.018:.075,.02)
    for(let i=-24;i<=24;i++)box(steel,net.x+s*7+i*.2,1.96,net.z,.012,.93,.012)
    for(let i=-1;i<=1;i++)pole(0xe0b872,-408.5+s*1.47+i*.108,133-s*9.89,.74,.025)
  }
  for(const [x,z] of [[-441,-18],[-299,-9],[-448,75],[-305,82],[-499,148],[-342,212]]){
    pole(0x93999b,x,z,21,.184);pole(0x65686c,x,z,1,.32)
    box(steel,x,21,z,5.2,2.64,.34)
    for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)box(white,x+i,21+j*.83,z+(z<40?.21:-.21),.81,.67,.18)
    layout.obstacle(x,z,.28)
  }
}
const rim=new T.TorusGeometry(.225,.025,5,24).rotateX(Math.PI/2)

function streetClock(layout,{part,pole,box}){
  const [x,z]=survey.shops.clock
  const face=texture(384,384,c=>{
    c.translate(192,192)
    c.fillStyle='#f8f1d5';c.beginPath();c.arc(0,0,185,0,6.29);c.fill()
    c.fillStyle='#211c1b';c.font='bold 29px Georgia';c.textAlign='center';c.textBaseline='middle'
    for(let i=0;i<60;i++){
      c.rotate(Math.PI/30);c.fillRect(-2,-178,4,i%5?8:17)
    }
    for(let i=1;i<=12;i++)c.fillText(i,138*Math.sin(i*Math.PI/6),-138*Math.cos(i*Math.PI/6))
    c.rotate(-1);c.fillRect(-7,-94,14,111);c.rotate(1.94);c.fillRect(-4,-123,8,144)
  })
  const clock=new T.MeshBasicMaterial({map:face,alphaTest:.51})
  pole(0x8c1d20,x,z,3.52,.095);pole(0x902025,x,z,.76,.228)
  for(const y of [.77,2.8,3.05])part(cylinder,0xe9c784,x,y,z,.163,.102,.163)
  part(cylinder,0x9c2124,x,3.65,z,.69,.23,.69,0,Math.PI/2)
  for(const s of [-1,1])part(front,clock,x+.121*s,3.65,z,1.25,1.25,1,s*Math.PI/2)
  box(0x98252a,x,4.31,z,.22,.093,.65)
  layout.obstacle(x,z,.22)
}
function passage(layout,kit,photos){
  const {part,pole,box}=kit
  const axis=local(kit,...survey.groundSign,Math.PI-.05)
  axis.block(0x24201e,0,.34,0,16,.68,1.47)
  axis.block(0x49403a,0,.697,0,16.23,.084,1.55)
  axis.label('I',-7.33,2.9,.69,1.02,1.77,'#ffffff','transparent')
  axis.label('♥',-5.74,2.88,.72,2.52,2.61,'#db1626','transparent')
  axis.label('CHANDIGARH',1.61,2.84,.71,11.99,1.78,'#ffffff','transparent')
  axis.label('UNIVERSITY',.11,1.52,.71,15.23,2.05,'#ffffff','transparent')
  for(let i=-7;i<=7;i++){
    axis.block(steel,i,1.96,.22,.062,2.52,.08)
    layout.obstacle(...axis.spot(i,0),.7)
    axis.part(shrub,photos.hedge,i,.39,1.08,.87,.45,.68)
  }
  const tower=feature(1171107386)
  const {x,z}=tower
  const {Rim:rim,Tower:top}=survey.roof
  const band=(top-rim)/2
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    const u=x+Math.sin(a)*3.63,v=z+Math.cos(a)*3.63
    pole(0xe3ddcb,u,v,rim,.27);layout.obstacle(u,v,.32)
    for(let j=1;j<=5;j++)box(0xded7c9,x+Math.sin(a+.393)*3.35,j*rim/6,z+Math.cos(a+.393)*3.35,2.92,.33,.34,a+.393)
  }
  part(drum,0xede9da,x,rim+band,z,4.48,top-rim,4.48)
  part(drum,0xe1d9c7,x,rim,z,4.93,.57,4.93)
  part(globe,0xebe9de,x,top-.45,z,4.48,.82,4.48)
  for(const s of [-1,1])pole(0x797d7a,x-4.65,z+s*.34,top+.45,.06)
  for(let i=0;i<top*2;i++)box(steel,x-4.65,i*.5,z,.045,.058,.69)
  layout.obstacle(x-4.65,z,.36)
  const h=feature(1216904632)
  box(0xe3dfd4,h.x,3.85,h.z,45.2,7.7,12.8,-.065)
  const clinic=local(kit,h.x,h.z,-.065)
  for(let j=-5;j<=5;j++){
    clinic.block(glassBlue,j*3.95,5.33,6.45,3.24,1.86,.18)
    clinic.block(glassBlue,j*3.95,1.96,6.45,3.21,2.21,.18)
    for(const v of [-4,0,4])layout.obstacle(...clinic.spot(j*3.95,v),2.36)
  }
  clinic.block(white,0,3.57,7.1,12,.52,3.3)
  clinic.label('MEDICAL CENTRE',0,3.85,8.8,10,1.08,'#ffffff','#207667')
  for(const s of [-1,1]){
    clinic.block(0x227657,s*7,7.72,6.52,.55,1.84,.19)
    clinic.block(0x227657,s*7,7.72,6.52,1.84,.54,.21)
  }
}
const glassBlue=0x32575e
export function landmarks(layout,kit,photos){
  streetClock(layout,kit)
  // The black and yellow strip behind camera 41 crosses the service lane.
  // Its ends must stay flush with the kerbs even if the road is updated.
  const stripe=layout.closest(438.9,2,true)
  const roadYaw=Math.atan2(stripe.b[0]-stripe.a[0],stripe.a[1]-stripe.b[1])
  const strip=local(kit,stripe.x,stripe.z,roadYaw)
  const width=(stripe.width-.3)/23
  for(let i=-11;i<=11;i++)strip.block(i%2?0x332f2b:0xe7af31,i*width,.024,0,width,.063,.29)
  parkedBike(layout,kit,...survey.shops.cycle,.88,0xb71d22)
  const [x,z]=survey.shops.bins
  for(const [i,col] of [0xe3af29,0x167c75,0x1b67a8].entries()){
    const a=x+.05*i,b=z+.59*i
    kit.part(cylinder,col,a,.58,b,.23,.78,.23)
    kit.part(globe,col,a,.993,b,.25,.21,.25)
    kit.box(steel,a-.217,1,b,.064,.11,.205)
    kit.pole(steel,a,b,.38,.051)
    layout.obstacle(a,b,.24)
  }
  parkedBike(layout,kit,334.6,-185.4,-.9,0x2c4559)
  parkedBike(layout,kit,336,-185.2,-.78,0x3a393e)
  fountainPark(layout,kit,photos)
  sports(layout,kit)
  passage(layout,kit,photos)
  for(const [x,z,yaw] of [[289,-91,1.56],[285,-48,1.55],[578,18,1.56],[577,37,1.56],[196,187,1.56],[260,212,-1.56]]){
    bench(kit,x,z,yaw);layout.obstacle(x,z,.81)
  }
}
