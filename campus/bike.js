import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mesh,texture} from '../car.js'
import {packParts} from '../batch.js'

export function makeBike(scene){
  const root=new T.Group(),body=new T.Group(),fork=new T.Group()
  scene.add(root);root.add(body);body.add(fork)
  const material=(color,metalness=.08,roughness=.56)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const red=material(0xe52613,.48,.24),onyx=material(0x161b22,.42,.32),steel=material(0x989eaa,.8,.28)
  const alloy=material(0x3c4047,.65,.37),gold=material(0xffbb58,.64,.25)
  const fabric=material(0x1d2029),rubber=material(0x111216,0,.86),visor=material(0x1d2932,.68,.12)
  const white=material(0xe8e5da),stripe=material(0xef3415),tail=new T.MeshBasicMaterial({color:0xff321b})
  const ball=new T.SphereGeometry(1,22,16)
  function oval(parent,mat,x,y,z,w,h,d,tilt=0){
    const obj=mesh(parent,ball,mat,x,y,z)
    obj.scale.set(w,h,d);obj.rotation.x=tilt
    return obj
  }
  function block(parent,mat,x,y,z,w,h,d,tilt=0){
    const m=mesh(parent,new RoundedBoxGeometry(w,h,d,2,.032),mat,x,y,z)
    m.rotation.x=tilt;return m
  }
  const up=new T.Vector3(0,1,0)
  function rod(parent,mat,a,b,r,q=r){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a))
    const m=mesh(parent,new T.CylinderGeometry(q,r,v.length(),12),mat)
    m.position.set(...a).addScaledVector(v,.5);m.quaternion.setFromUnitVectors(up,v.normalize())
    return m
  }
  const wheels=[]
  fork.position.set(0,.324,-.744)
  function wheel(front){
    const w=new T.Group()
    wheels.push(w)
    if(front)fork.add(w)
    else {body.add(w);w.position.set(0,.324,.744)}
    for(const [r,t,m] of [[.316,.055,rubber],[.22,.023,onyx],[.151,.012,steel],[.205,.009,red]]){
      const ring=mesh(w,new T.TorusGeometry(r,t,16,56),m)
      ring.rotation.y=Math.PI/2
      if(m===rubber)ring.scale.set(.88,.88,front?1.28:1.95)
    }
    rod(w,steel,[-.128,0,0],[.128,0,0],.047)
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5
      rod(w,alloy,[0,0,0],[0,.21*Math.cos(a),.21*Math.sin(a)],.023,.011)
    }
    packParts(w)
  }
  wheel(false);wheel(true)
  for(const s of [-1,1]){
    rod(body,alloy,[s*.114,.326,.745],[s*.129,.45,.02],.039)
    rod(body,onyx,[s*.12,.44,.018],[s*.113,.868,.592],.033)
    rod(body,red,[s*.107,.878,.628],[s*.13,.677,-.221],.028)
    rod(fork,steel,[s*.103,0,0],[s*.103,.267,.11],.025)
    rod(fork,gold,[s*.103,.195,.088],[s*.103,.706,.293],.032)
    rod(body,onyx,[0,.981,-.443],[s*.361,1.003,-.443],.023)
    rod(body,onyx,[s*.302,1.02,-.444],[s*.426,1.19,-.456],.012)
    oval(body,onyx,s*.44,1.194,-.462,.083,.047,.032)
    oval(body,steel,s*.44,1.194,-.443,.076,.038,.019)
    block(body,red,s*.159,.682,-.309,.147,.34,.451,.36)
    rod(body,steel,[s*.12,.31,.01],[s*.25,.33,.133],.023)
    rod(body,alloy,[s*.18,.275,.223],[s*.205,.488,.736],.058,.084)
    rod(body,steel,[s*.205,.483,.724],[s*.205,.502,.76],.087)
    rod(body,rubber,[s*.205,.5,.759],[s*.205,.51,.775],.068)
    block(body,onyx,s*.115,.896,.568,.078,.109,.492,-.26)
    block(body,red,s*.115,.938,.58,.093,.061,.496,-.26)
    rod(body,onyx,[0,.77,.864],[s*.189,.77,.864],.009)
    oval(body,material(0xfe8516),s*.179,.769,.869,.038,.018,.035)
  }
  block(body,alloy,0,.479,-.054,.363,.42,.555)
  for(let j=0;j<6;j++)block(body,steel,0,.42+j*.031,-.131,.38,.013,.265)
  oval(body,red,0,.873,-.209,.225,.186,.357,.12)
  oval(body,onyx,0,.916,-.548,.212,.184,.215)
  oval(body,visor,0,1.067,-.592,.183,.15,.112,.36)
  block(body,new T.MeshBasicMaterial({color:0xfffeeb}),0,.93,-.741,.29,.066,.068)
  oval(body,fabric,0,.851,.29,.173,.068,.359,-.1)
  block(body,onyx,0,.91,.751,.217,.135,.161,-.21)
  block(body,tail,0,.941,.838,.202,.045,.026)
  block(body,rubber,0,.769,.845,.055,.272,.037,-.27)
  const plate=texture(256,88,c=>{
    c.fillStyle='#fffaf0';c.fillRect(0,0,256,88);c.fillStyle='#16191c';c.font='900 41px Arial'
    c.fillText('PB 65  4173',10,60,236)
  })
  mesh(body,new T.PlaneGeometry(.237,.081),new T.MeshLambertMaterial({map:plate}),0,.693,.9).rotation.x=-.29
  // Bent legs, leather jacket with separate panels and a full-face helmet.
  for(const s of [-1,1]){
    rod(body,fabric,[.097*s,.976,.189],[.227*s,.634,-.116],.111,.088)
    rod(body,fabric,[.227*s,.633,-.116],[.216*s,.387,.17],.083,.062)
    oval(body,onyx,.224*s,.643,-.127,.085,.092,.099)
    oval(body,rubber,.218*s,.37,.094,.072,.061,.159)
    oval(body,onyx,.216*s,.446,.13,.071,.127,.075,.52)
    rod(body,fabric,[s*.194,1.345,-.011],[s*.304,1.116,-.077],.084,.066)
    oval(body,stripe,s*.202,1.35,-.012,.083,.083,.093)
    rod(body,white,[s*.222,1.275,-.029],[s*.239,1.244,-.038],.085)
    rod(body,onyx,[s*.304,1.116,-.077],[s*.32,1.017,-.412],.075,.05)
    oval(body,rubber,s*.323,1.013,-.42,.063,.054,.085)
  }
  oval(body,fabric,0,.977,.189,.193,.126,.157)
  rod(body,fabric,[0,1.005,.18],[0,1.334,-.012],.154,.202).scale.x=1.13
  oval(body,onyx,0,1.376,-.023,.209,.091,.142,.41)
  block(body,onyx,0,1.239,.199,.297,.323,.069,-.516)
  for(const s of [-1,1])block(body,stripe,.135*s,1.26,.213,.033,.265,.016,-.516)
  const badge=texture(256,112,c=>{
    c.fillStyle='#161b22';c.fillRect(0,0,256,112)
    c.fillStyle='#fafafa';c.font='italic 1000 74px Arial';c.fillText('APEX',16,82,218)
  })
  mesh(body,new T.PlaneGeometry(.211,.093),new T.MeshLambertMaterial({map:badge}),0,1.288,.223).rotation.x=.52
  oval(body,onyx,0,1.455,-.078,.088,.11,.081)
  oval(body,white,0,1.62,-.127,.157,.168,.18,.19)
  oval(body,red,0,1.638,-.116,.129,.159,.18,.12)
  oval(body,onyx,0,1.642,-.112,.067,.16,.188,.12)
  oval(body,visor,0,1.609,-.186,.164,.104,.164,.15)
  oval(body,rubber,0,1.51,-.108,.148,.044,.167)
  packParts(fork);packParts(body)
  body.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true})
  const contact=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#0b0908ca');g.addColorStop(1,'#0b090800')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const shadow=mesh(root,new T.PlaneGeometry(1.23,2.8),new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false}),0,.016,0)
  shadow.rotation.x=-Math.PI/2
  return (p,helmet,hidden=false)=>{
    root.visible=!hidden
    if(hidden)return
    root.position.set(p.x,p.y,p.z);root.rotation.set(p.pitch,-p.yaw,0,'YXZ')
    body.rotation.set(p.dive||0,0,-p.lean,'ZXY')
    // Counter the chassis pitch at each contact patch.
    const travel=.744*Math.sin(p.dive||0)
    fork.position.y=.324-travel
    wheels[0].position.y=.324+travel
    body.visible=!helmet
    fork.rotation.y=-p.steer*.42/(1+p.speed*p.speed*.035)+p.driftAngle*.75
    wheels[0].rotation.x=p.rearSpin;wheels[1].rotation.x=p.spin
    tail.color.set(p.brake>.12?0xff3535:0x980103).multiplyScalar(p.brake>.12?4.5:1.5)
  }
}
