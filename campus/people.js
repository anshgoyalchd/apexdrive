import * as T from 'three'
import {clamp} from '../physics.js'
import {population,advancePerson} from './pedestrians.js'
import {walkingNetwork} from './walkways.js'

const skin=[0xbd7e55,0x985c3c,0xd19a72,0xb97750,0x7c4d36,0xc1835b,0xd3a27e]
const hair=[0x191417,0x291c19,0x22181a,0x38231d]
const tops=[0x257192,0xe5c9a3,0xa33946,0x356549,0xdeb45d,0x293950,0xece8dd,
  0x99618d,0x44548b,0xc06544,0x1c7772,0x272934,0x9bbfdb,0x8e2d37,0xd5ddd2]
const denim=[0x263757,0x29313b,0x576985,0x222635,0x95795c,0x41454a]
const bags=[0x30313b,0x19364b,0x6c353a,0x495447,0x7d583e,0x2e3138,0x383963]
const black=0x1c1b23,cream=0xece9dd,navy=0x202e46,gold=0xf4c35b
const tau=2*Math.PI

// Each shape is shared across the entire visible crowd. The animation
// updates instance transforms, never rebuilding meshes or loading clips.
function mannequins(group){
  const mat=new T.MeshLambertMaterial()
  const batches=[]
  function batch(geo,capacity,material=mat){
    const mesh=new T.InstancedMesh(geo,material,capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.castShadow=material===mat
    mesh.receiveShadow=material===mat
    group.add(mesh)
    mesh.count=0
    batches.push(mesh)
    return mesh
  }
  const ball=batch(new T.SphereGeometry(1,9,7),1800)
  const block=batch(new T.BoxGeometry(),1600)
  const limb=batch(new T.CylinderGeometry(1,.76,1,9),1024)
  const shirt=batch(new T.LatheGeometry([
    [.151,0],[.165,.04],[.147,.21],[.173,.38],[.191,.471],[.174,.506],[.071,.55],[.061,.52]
  ].map(([x,y])=>new T.Vector2(x,y)),12),64)
  const shadow=batch(new T.CircleGeometry(1,15),64,
    new T.MeshBasicMaterial({color:0x261b25,transparent:true,opacity:.29,depthWrite:false}))
  const base=new T.Object3D(),part=new T.Object3D(),joint=new T.Matrix4()
  const color=new T.Color(),axis=new T.Vector3(0,1,0),vec=new T.Vector3()
  function put(mesh,tint){
    part.updateMatrix()
    joint.multiplyMatrices(base.matrix,part.matrix)
    mesh.setMatrixAt(mesh.count,joint)
    if(mesh!==shadow)mesh.setColorAt(mesh.count,color.setHex(tint))
    mesh.count++
  }
  function shape(mesh,tint,x,y,z,w,h,d,pitch=0,yaw=0,roll=0){
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    part.rotation.set(pitch,yaw,roll,'YXZ')
    put(mesh,tint)
  }
  function bone(tint,x,y,z,x2,y2,z2,r){
    vec.set(x-x2,y-y2,z-z2)
    part.position.set((x+x2)*.5,(y+y2)*.5,(z+z2)*.5)
    part.scale.set(r,vec.length()+.02,r)
    part.quaternion.setFromUnitVectors(axis,vec.normalize())
    put(limb,tint)
  }

  // The two glazed bays on each side of the central mullion are separate
  // entrances. Slide the inner leaves behind the sidelights as people pass.
  function doorway(path,dt){
    const {dx,dz,b,length,lane}=path
    base.position.set(b.x-dx*.68,path.height(length),b.z-dz*.68)
    base.scale.setScalar(1)
    base.rotation.set(0,path.yaw+Math.PI,0)
    base.updateMatrix()
    let moving=false
    for(const dir of [-1,1]){
      let open=false
      for(const a of path.traffic)if(a.direction===dir&&length-a.u<2.3)open=true
      const state=dir===1?'inlet':'outlet',before=path[state]||0
      const slide=path[state]=clamp(before+dt*(open?2.1:-1.5),0,1)
      moving||=before!==slide
      const u=-dir*lane,h=2.42
      shape(block,0x101c26,u,h/2,0,1.52,h,.023)
      for(const s of [-1,1]){
        const x=u+s*(.37+.56*slide)
        shape(block,0x244654,x,h/2,.031,.73,h-.03,.029)
        shape(block,0x9ba5a6,x-s*.352,h/2,.057,.029,h,.034)
        shape(block,0xbac3c4,x-s*.261,1.17,.084,.026,.42,.044)
        shape(block,0x82999f,x,1.46,.052,.72,.041,.012)
        shape(block,0x48515b,x,.09,.052,.73,.16,.013)
      }
    }
    return moving
  }
  function draw(a,time,near){
    const {id,phase,scale}=a,guard=a.kind==='guard',chat=a.state==='chat'||a.state==='order'
    const motion=clamp(a.pace/1.18,0,1),run=clamp((a.pace-1.64)/1.28,0,1)
    const idle=Math.sin(time*(1.62+.065*(id%9))+id)
    const woman=!guard&&(id%5===2||id%5===3)
    const turban=!woman&&!guard&&id%8===0
    const coat=guard?navy:tops[id%tops.length]
    const pants=guard?0x182236:denim[(id*5)%denim.length]
    const tone=skin[id%skin.length],locks=hair[id%hair.length]
    const bag=bags[(id*3)%bags.length]
    const hip=.895-(.027+.022*run)*Math.cos(phase*2)*motion
    const curl=.026+.184*run+.037*motion+idle*.009
    const lift=Math.sin(curl),sway=.023*Math.sin(phase)*motion
    const zTop=lift*.5,shoulder=hip+.487+idle*.004-run*.01
    const twist=.092*Math.sin(phase)*motion
    const shoe=guard||id%3===1?black:cream
    const full=guard||id%3===0
    base.position.set(a.x,a.y,a.z);base.scale.setScalar(scale)
    base.rotation.set(0,a.yaw,0)
    base.updateMatrix()
    if(!a.y)shape(shadow,0,0,.022,0,.276,guard?.23:.373,1,-Math.PI/2)
    shape(ball,pants,0,hip-.017,0,.162,.118,.124)
    shape(shirt,coat,0,hip-.013,0,woman?.947:1,1,.732,curl,twist,sway)
    const head=shoulder+.215
    shape(limb,tone,0,shoulder+.074,zTop,.064,.144,.062)
    // Pivot around the neck when looking for traffic. Keep the shoulders,
    // backpack and legs facing along the route.
    const glance=a.head+.11*Math.sin(time*.78+id)*(.9-motion*.8)
    if(glance){
      base.translateZ(zTop*scale)
      base.rotation.set(0,a.yaw+glance,0)
      base.translateZ(-zTop*scale)
      base.updateMatrix()
    }
    shape(ball,tone,0,head,zTop+.026,.093,.122,.102,-.065)
    shape(ball,locks,0,head+.048,zTop-.002,.104,.099,.115,-.039)
    if(woman){
      shape(ball,locks,0,head-.009,zTop-.048,.114,.132,.093)
      shape(ball,locks,.035*Math.sin(phase)*motion,head-.117,zTop-.155,.057,.171,.057,.41+run*.17)
    }
    if(turban){
      shape(ball,id%16===0?0x9d2433:0x1e2b4b,0,head+.108,zTop+.006,.122,.099,.138)
      shape(ball,locks,0,head-.081,zTop+.061,.086,.073,.072)
    }
    if(near){
      shape(ball,tone,0,head-.022,zTop+.123,.015,.021,.018)
      shape(ball,0x753e35,0,head-.057,zTop+.116,.023,.004,.007)
      for(const side of [-1,1]){
        shape(ball,tone,side*.092,head-.012,zTop+.009,.02,.03,.017)
        shape(ball,black,side*.035,head+.002,zTop+.119,.009,((time+id*.239)%(3.2+id%4*.4)<.112?.001:.0065),.006)
        shape(block,locks,side*.036,head+.021,zTop+.118,.033,.006,.005)
      }
    }
    if(glance){
      base.position.set(a.x,a.y,a.z)
      base.rotation.set(0,a.yaw,0)
      base.updateMatrix()
    }
    if(guard){
      shape(ball,navy,0,head+.11,zTop+.016,.119,.064,.122)
      shape(ball,black,0,head+.074,zTop+.115,.111,.014,.077,.16)
      shape(block,black,0,hip+.056,.004,.338,.057,.248)
      if(near){
        shape(block,gold,0,head+.118,zTop+.134,.029,.038,.012)
        shape(block,gold,0,hip+.055,.136,.062,.038,.014)
        shape(block,black,-.177,hip+.072,0,.063,.15,.074)
        shape(block,0xc5cfdd,.082,shoulder-.126,zTop+.113,.076,.032,.021)
        for(const x of [-.155,.155]){
          shape(block,black,x,shoulder+.018,zTop,.115,.019,.074,0,0,-.1*Math.sign(x))
          shape(block,gold,x,shoulder+.031,zTop,.02,.005,.065)
        }
      }
    }else{
      shape(ball,bag,0,hip+.244,zTop-.187,.164,.249,.113,curl)
      if(near){
        shape(block,bag,0,hip+.197,zTop-.209,.29,.292,.165,curl)
        shape(ball,0x202435,0,hip+.148,zTop-.277,.133,.094,.045,curl)
        shape(block,0xd1b99c,0,hip+.211,zTop-.312,.061,.023,.015,curl)
        for(const s of [-1,1]){
          bone(bag,s*.137,shoulder+.001,zTop+.04,s*.131,hip+.225,.107,.026)
          bone(bag,s*.137,shoulder+.001,zTop+.04,s*.11,shoulder-.01,zTop-.128,.029)
        }
      }
    }
    if(near&&!guard){
      for(const s of [-1,1])bone(0x8c1728,s*.078,shoulder+.036,zTop+.079,0,hip+.281,zTop+.143,.009)
      shape(block,cream,0,hip+.236,zTop+.139,.066,.094,.012,curl)
      shape(block,0xb82030,0,hip+.266,zTop+.146,.065,.024,.009,curl)
    }

    for(const s of [-1,1]){
      // Feet travel backwards at walking speed during stance. During
      // swing the heel rises and the bent knee leads the next footfall.
      const t=(phase/tau+(s===1?.5:0))%1,stance=.565-.181*run
      const f=clamp((t-stance)/(1-stance),0,1)
      const swing=Math.sin(Math.PI*f),arc=motion*swing
      const stride=(.685+.325*run)*stance
      const ankleZ=motion*(t<stance?stride*(1-2*t/stance):-stride*Math.cos(f*Math.PI)-.11*Math.sin(f*tau))
      const tread=a.path?.tread
      const ground=tread?(tread(a.u+ankleZ*scale*a.direction)-a.y)/scale:0
      const ankleY=.093+ground+arc*(.135+run*(.29+.074*Math.sin(f*tau)))
      const ankleX=s*(.102-.035*motion)
      const drop=hip-ankleY,len=Math.hypot(drop,ankleZ)
      const bend=.031*(1-motion)+motion*Math.sqrt(Math.max(0,.439**2-len*len/4))
      const kneeY=hip-drop*.5+bend*ankleZ/len
      const kneeZ=ankleZ*.5+bend*drop/len
      bone(pants,s*.094,hip,0,s*.089,kneeY,kneeZ,.094)
      bone(pants,s*.089,kneeY,kneeZ,ankleX,ankleY,ankleZ,.075)
      shape(ball,shoe,ankleX,ankleY-.026,ankleZ+.054,.066,.061,.142,arc*.58)
      if(near){
        shape(ball,pants,s*.089,kneeY,kneeZ,.073,.076,.073)
        shape(ball,guard?black:0xdedfd9,ankleX,ankleY-.071,ankleZ+.055,.069,.023,.144,arc*.58)
      }
      const wave=s===-1?a.wave:0
      const halt=guard&&s===1?a.signal:0
      const phone=s===-1&&a.phone||0
      const chatGesture=chat&&s===1?.42+.31*Math.sin(time*2.68+id):0
      const swingArm=-Math.cos(t*tau)*motion*(.57+.26*run)
      const upper=swingArm-.12-.32*run+wave*1.29+chatGesture*.51+halt*1.86+.54*phone
      const lower=upper+.34+run*.97+chatGesture+wave*(1.16+.24*Math.sin(time*5))+.73*halt+1.67*phone
      const x=s*(woman?.173:.192)
      const elbowX=s*(.231+.108*wave),elbowY=shoulder-.309*Math.cos(upper)
      const elbowZ=zTop+.309*Math.sin(upper)
      const palmX=s*(.218+wave*(.191+.086*Math.sin(time*5))-.139*phone),palmY=elbowY-.278*Math.cos(lower)
      const palmZ=elbowZ+.278*Math.sin(lower)
      bone(coat,x,shoulder,zTop,elbowX,elbowY,elbowZ,.073)
      bone(full?coat:tone,elbowX,elbowY,elbowZ,palmX,palmY,palmZ,.055)
      shape(ball,tone,palmX,palmY-.026+.098*halt,palmZ,.044+.021*halt,.073+.036*halt,.045,-lower*(1-halt))
      if(near){
        if(phone>.25){
          shape(block,black,palmX,palmY+.054,palmZ,.076,.148,.013,-.43)
          shape(block,0x87adc8,palmX,palmY+.048,palmZ-.009,.068,.128,.008,-.43)
        }
        shape(ball,coat,x,shoulder,zTop,.073,.069,.071)
        if(guard)shape(ball,0xb82030,s*.241,shoulder-.1,zTop+.106*Math.sin(upper),.019,.041,.035)
      }
    }
  }
  return {
    draw,doorway,
    begin(){for(const mesh of batches)mesh.count=0},
    finish(){
      for(const mesh of batches){
        mesh.visible=mesh.count>0
        if(!mesh.visible)continue
        mesh.instanceMatrix.needsUpdate=true
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
      }
    }
  }
}

export function campusPeople(scene,layout,network=walkingNetwork(layout)){
  const group=new T.Group()
  scene.add(group)
  const people=population(layout,network,Math.floor(Math.random()*4294967296)),rig=mannequins(group)
  const doors=network.doors.filter(path=>path.name==='A1'||path.name==='A2')
  const view=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),1.3)
  const visible=[]
  let time=0
  return {
    group,people,
    update(p,camera,quality,dt){
      time+=dt
      visible.length=0
      camera.updateMatrixWorld()
      view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      const eco=quality.id==='eco',range=eco?56:85
      for(const a of people){
        const dx=a.x-camera.position.x,dz=a.z-camera.position.z
        const far=Math.abs(dx)>range||Math.abs(dz)>range
        // Continue distant trips at a lower tick rate so students don't
        // freeze at the edge of the view, even during a long class.
        a.elapsed=(a.elapsed||0)+dt
        if(far&&a.elapsed<.28+(a.id%9)*.02)continue
        advancePerson(a,layout,p,time,a.elapsed)
        a.elapsed=0
        if(far||a.hidden)continue
        a.dist=dx*dx+dz*dz
        bounds.center.set(a.x,a.y+.9,a.z)
        if(a.dist>range*range||!view.intersectsSphere(bounds))continue
        visible.push(a)
      }
      visible.sort((a,b)=>a.dist-b.dist)
      const count=Math.min(visible.length,eco?24:quality.shadow>=2048?60:44)
      rig.begin()
      let changing=false
      for(const path of doors){
        if(Math.hypot(path.b.x-p.x,path.b.z-p.z)<range)
          changing=rig.doorway(path,dt)||changing
      }
      for(let i=0;i<count;i++)rig.draw(visible[i],time,visible[i].dist<(eco?16:28)**2)
      rig.finish()
      return count||Number(changing)
    }
  }
}
