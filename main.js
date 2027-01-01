import {lens} from './lens.js'
import {createRenderer,graphicsFailure} from './graphics.js'
import {pauseMenu,performanceDisplay} from './menu.js'
import * as T from 'three'
import {prefs,settings} from './preferences.js'
import {air,atmosphere} from './atmosphere.js'
import {Car,grid,wrap,BLOCK as S} from './physics.js'
import {environment} from './road.js'
import {sportsCar,mesh} from './car.js'
import {city} from './city.js'
import {traffic} from './traffic.js'
import {drawHUD,el,toast} from './hud.js'
import {audio,DEFAULT_VOLUME} from './sound.js'
import {bodyReflections,skidMarks,tireSmoke} from './effects.js'
import {parkingGuides,rearCamera,impactShake} from './camera.js'
import {profiles,FrameBudget,pixelRatio} from './quality.js'
import {wreckEffects,BLAST,RESULT,RESTART,countdown} from './wreck.js'
import {controlGuide} from './guide.js'
import {campusRide} from './campus/index.js'

async function boot(){
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(58,1,.065,1200)
  const renderer=createRenderer(el('view'))
  settings()
  const showMenu=pauseMenu(false),meter=performanceDisplay(renderer)
  document.body.classList.add('automatic')
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.02
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const profile=prefs
  let budget=new FrameBudget(profile)
  let resizePending=true
  function qualityLabel(){
    el('quality').querySelector('b').textContent=profile.label+' · '+budget.cap+' fps'
  }
  function resize(){
    qualityLabel()
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    renderer.setDrawingBufferSize(innerWidth,innerHeight,pixelRatio(profile,innerWidth,innerHeight,devicePixelRatio,budget.scale))
    resizePending=false
  }
  resize()
  addEventListener('resize',()=>{resizePending=true})
  const world=await environment(scene,camera)
  el('message').textContent='Preparing the streets…'
  await new Promise(resolve=>requestAnimationFrame(resolve))
  const present=lens(scene,camera,renderer,false)
  const climate=atmosphere(scene,camera,renderer,false)
  const driver=sportsCar()
  scene.add(driver.group)
  const reflect=bodyReflections(scene,renderer,driver),skid=skidMarks(scene)
  const smoke=tireSmoke(scene)
  const guides=parkingGuides(scene)
  const fire=wreckEffects(scene)
  let wreck=null
  const guide=controlGuide()
  const updateCity=city(scene), ai=traffic(scene), sfx=audio()
  let damageEnabled=true
  try{damageEnabled=localStorage.getItem('apex.damage')!=='off'}catch{}
  function createCar(x,z,yaw,manual=false){
    const car=new Car(x,z,yaw,manual)
    car.setDamageEnabled(damageEnabled)
    return car
  }
  let p=createCar(),clock=0,camYaw=0,cam=0,speedZoom=0,paused=false,muted=false,driving=false
  let inspecting=false,clearance=0,reverseOverhead=false
  let race=false,elapsed=0,best=0,stage=0,peak=0
  try{best=Number(localStorage.getItem('apex.best'))||0}catch{}
  const route=[[2,-S+24],[S-25,-S+2],[S+2,-2*S+24],[2*S-25,-2*S+2],[2*S+2,-3*S+25],[2*S+2,-4*S+18]].map(([x,z])=>({x,z}))
  const gate=new T.Group()
  const gateMat=new T.MeshBasicMaterial({color:0xff962b,transparent:true,opacity:.77})
  for(const x of [-8,8])mesh(gate,new T.BoxGeometry(.23,6,.23),gateMat,x,3,0)
  mesh(gate,new T.BoxGeometry(16,.04,1),gateMat,0,.035,0)
  mesh(gate,new T.BoxGeometry(16,6,.06),new T.MeshBasicMaterial({color:0xff9400,transparent:true,opacity:.11}),0,3,0)
  const point=mesh(gate,new T.ConeGeometry(1.24,1.55,4),gateMat,0,5.9,0)
  point.rotation.z=Math.PI
  scene.add(gate)
  const held=new Set()
  const pedal=()=>held.has('ShiftLeft')||held.has('ShiftRight')||held.has('KeyX') ? 1 : held.has('KeyF') ? .48 : 0
  const gears={Digit1:1,Digit2:2,Digit3:3,Digit4:4,Digit5:5,KeyN:0,Digit0:0,KeyB:-1}
  function press(code){
    held.add(code)
    if(!p.box.manual)return
    let gear=gears[code]
    const current=p.box.pending??p.gear
    if(code==='KeyE')gear=Math.min(5,current+1)
    if(code==='KeyQ')gear=Math.max(-1,current-1)
    let error
    if(gear!==undefined)error=p.box.select(gear,p.forward,pedal())
    if(code==='KeyI')error=p.box.start(pedal())
    if(error)toast(error)
  }
  function inputs(){
    const has=(a,b)=>held.has(a)||held.has(b)
    return {gas:has('KeyW','ArrowUp'),back:has('KeyS','ArrowDown'),hand:held.has('Space'),clutch:pedal(),
      turn:Number(has('KeyD','ArrowRight'))-Number(has('KeyA','ArrowLeft'))}
  }
  const volume=el('volume')
  let lastVolume=DEFAULT_VOLUME
  function applyVolume(value){
    if(value>0)lastVolume=value
    volume.value=String(value)
    el('volumeValue').textContent=value+'%'
    muted=value===0
    el('sound').classList.toggle('off',muted)
    sfx.setVolume(value)
  }
  let savedVolume
  try{savedVolume=localStorage.getItem('apex.volume')}catch{}
  applyVolume(/^([0-9]{1,2}|100)$/.test(savedVolume)?Number(savedVolume):DEFAULT_VOLUME)
  volume.oninput=()=>{
    applyVolume(volume.valueAsNumber)
    try{localStorage.setItem('apex.volume',volume.value)}catch{}
  }
  function sound(){
    applyVolume(muted?lastVolume:0)
    if(muted)sfx.sleep()
    else sfx.start()
    toast(muted?'Sound off':'Sound on')
  }
  function view(){
    if(p.gear<0){
      reverseOverhead=!reverseOverhead
      el('rear').textContent=reverseOverhead?'PARKING VIEW':'REAR CAMERA'
      return
    }
    if(inspecting){inspecting=false;return}
    cam=(cam+1)%3;camYaw=p.yaw
    toast(['Chase camera','Wide camera','Hood camera'][cam])
  }
  function inspect(){
    if(!p.damage)return
    if(p.speed>.8 || p.gear<0){toast('Stop and exit reverse to inspect');return}
    inspecting=!inspecting
  }
  function pause(value,finished=false){
    if(wreck!==null)return
    const resume=paused && !value
    paused=value
    held.clear()
    document.querySelectorAll('.active').forEach(b=>b.classList.remove('active'))
    showMenu(paused)
    el('overlay').classList.toggle('finished',finished)
    el('heading').textContent=finished?'Finish': 'Paused'
    el('stats').textContent=finished?'Sprint time  ·  '+elapsed.toFixed(2)+' s':(p.distance/1000).toFixed(2)+' km driven   ·   '+Math.round(peak*3.6)+' km/h peak'
    el('best').textContent=best?'Best sprint   ·   '+best.toFixed(2)+' s':''
    el('sprint').textContent=race?'End sprint and free roam':'Start checkpoint sprint'
    el('reset').textContent=race?'Restart sprint':'Repair and reset car'
    sfx.update(p,!muted&&!paused,false)
    if(paused){
      guide.open(p.box.manual)
      cancelAnimationFrame(frameId)
      sfx.sleep()
    }else if(resume){
      if(!muted)sfx.start()
      budget.reset()
      lastRender=last=performance.now()
      frameId=requestAnimationFrame(frame)
    }
  }
  function reset(){
    wreck=null
    fire.clear()
    el('wreck').hidden=true
    el('flash').style.opacity=0
    el('view').classList.remove('burnt')
    if(race){
      p=createCar(undefined,undefined,0,p.box.manual);elapsed=0;stage=0;clock=0;ai.reset(p)
      toast('Pass all 6 gates  ·  Drive to start')
    }else{
      const vert=Math.abs(p.x-grid(p.x))<=Math.abs(p.z-grid(p.z))
      const sign=(vert?Math.cos(p.yaw):Math.sin(p.yaw))>=0?1:-1
      let x=vert?grid(p.x)+sign*2.15:p.x,z=vert?p.z:grid(p.z)+sign*2.15
      for(let i=0;i<12 && ai.cars.some(t=>Math.hypot(x-t.x,z-t.z)<7);i++){
        if(vert)z+=8;else x+=8
      }
      const distance=p.distance
      p=createCar(x,z,vert?(sign>0?0:Math.PI):sign*Math.PI/2,p.box.manual)
      p.distance=distance
      toast('Car reset')
    }
    skid(p,false,true)
    smoke.reset()
    driving=inspecting=false;camYaw=p.yaw;speedZoom=clearance=0
    el('tips').style.opacity=1
    pause(false)
  }
  el('resume').onclick=()=>pause(false)
  el('restart').onclick=reset
  el('camera').onclick=view
  el('inspect').onclick=inspect
  el('pause').onclick=()=>pause(true)
  el('sound').onclick=sound
  el('reset').onclick=reset
  const damageToggle=el('damageToggle')
  function damageLabel(){
    damageToggle.setAttribute('aria-checked',String(damageEnabled))
    damageToggle.querySelector('b').textContent=damageEnabled?'On':'Off'
  }
  damageLabel()
  damageToggle.onclick=()=>{
    damageEnabled=!damageEnabled
    p.setDamageEnabled(damageEnabled)
    inspecting=false
    damageLabel()
    try{localStorage.setItem('apex.damage',damageEnabled?'on':'off')}catch{}
  }
  el('transmission').onclick=()=>{
    p.box.setManual(!p.box.manual,p.forward)
    el('transmission').querySelector('b').textContent=p.box.manual?'5-speed manual':'5-speed auto'
    document.body.classList.toggle('automatic',!p.box.manual)
    guide.open(p.box.manual)
  }

  el('fullscreen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{el('fullscreen').textContent='Fullscreen unavailable'}
  }
  el('sprint').onclick=()=>{
    race=!race;peak=0;p=createCar(undefined,undefined,0,p.box.manual)
    if(!race)ai.reset(p)
    el('mode').textContent=race?'SPRINT':'FREE ROAM'
    reset()
  }
  addEventListener('pointerdown',()=>{if(!paused&&!muted)sfx.start()})
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(paused && (e.target===volume&&e.code.startsWith('Arrow')||e.code==='Space'&&e.target.closest?.('button')||
      e.target===el('monitorDetail')&&e.code!=='Escape'))return
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
    if(e.repeat)return
    if(wreck!==null){
      if(e.code==='KeyR'||e.code==='Enter')reset()
      return
    }
    if(e.code==='Escape'||e.code==='KeyP'){pause(!paused);return}
    if(paused){if(!el('controls').hidden)guide.key(e.code,true);return}
    if(!muted)sfx.start()
    press(e.code)
    if(e.code==='KeyM')sound()
    if(e.code==='KeyC')view()
    if(e.code==='KeyV')inspect()
    if(e.code==='KeyR')reset()
  })
  addEventListener('keyup',e=>{
    held.delete(e.code)
    if(paused)guide.key(e.code,false)
  })
  addEventListener('blur',()=>{held.clear();if(driving&&!paused)pause(true)})
  el('view').addEventListener('webglcontextlost',()=>{sfx.sleep();cancelAnimationFrame(frameId)})
  document.addEventListener('visibilitychange',()=>{
    if(wreck!==null){
      last=performance.now()
      if(document.hidden)sfx.sleep()
      else if(!muted)sfx.start()
    }else if(document.hidden&&!paused)pause(true)
  })
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(b.dataset.key);b.classList.add('active')}
    b.onlostpointercapture=()=>{held.delete(b.dataset.key);b.classList.remove('active')}
    b.oncontextmenu=e=>e.preventDefault()
  }
  function simulate(dt,keys){
    if(!driving && p.speed>.35){
      driving=true;el('tips').style.opacity=0
    }
    clock+=dt
    const previous=p.collision
    if(keys.gas || p.gear<0 || p.speed>.8)inspecting=false
    p.wet=air.wet.value
    p.step(dt,keys)
    ai.step(p,dt,clock)
    if(p.damage>=1){
      wreck=0
      held.clear()
      el('hud').hidden=true
      inspecting=false
      p.box.running=false
      p.box.gear=0
      p.vx=p.vz=p.speed=p.forward=p.box.rpm=0
      p.steer=p.ay=p.pitch=p.wheelspin=0
      smoke.reset()
      return
    }
    if(p.collision!==previous && p.collision.strength>.17 && navigator.vibrate){
      navigator.vibrate(Math.round(p.collision.strength*140))
    }
    skid(p,p.handPressure>.6)
    smoke.step(p,dt,profile.id!=='eco')
    peak=Math.max(p.speed,peak)
    if(race && driving){
      elapsed+=dt
      const t=route[stage]
      const dx=Math.abs(t.x-p.x),dz=Math.abs(t.z-p.z)
      if([1,3].includes(stage)?dx<1 && dz<8.9:dz<1 && dx<8.9){
        if(++stage===route.length){
          race=false
          if(!best||elapsed<best)best=elapsed
          try{localStorage.setItem('apex.best',best)}catch{}
          el('mode').textContent='FREE ROAM'
          pause(true,true)
        }else toast('Checkpoint  '+stage+' / 6')
      }
    }
  }
  function render(dt){
    meter.begin()
    updateCity(p,clock)
    ai.detail(p)
    driver.update(p,dt,profile.id==='high')
    const tall=Math.max(0,1.5-camera.aspect)
    // In a drift, follow the road ahead of the moving car so the rear is
    // visible stepping out. The hood camera stays attached to the chassis.
    const fast=Math.max(0,Math.min(1,(p.speed-27)/33))
    const follow=p.drift+(1-p.drift)*fast*.88
    const chaseYaw=p.yaw-.78*follow*Math.max(-.72,Math.min(.72,p.driftAngle))
    camYaw=wrap(camYaw+wrap(chaseYaw-camYaw)*(1-Math.exp(-dt*(6.6+fast*2))))
    const angle=cam===2?p.yaw:camYaw,s=Math.sin(angle),c=Math.cos(angle)
    const rock=p.box.rock
    const dist=[6.36,9.35,-.74][cam]+(cam===2?.045*rock:tall*2.1+.18*rock)
    const height=[2.23+.36*fast,3.85+.52*fast,1.276][cam]
    // Raise the chase view when traffic sits between the camera and car.
    const blocked=cam!==2 && ai.cars.some(t=>{
      const dx=t.x-p.x,dz=t.z-p.z
      const behind=dz*c-dx*s
      return behind>1.9 && behind<dist+1.9 && Math.abs(dx*c+dz*s)<1.85
    })
    clearance+=(Number(blocked)-clearance)*(1-Math.exp(-dt*(blocked?9:3)))
    const lift=cam===2?0:3.3*clearance
    speedZoom+=(Math.min(p.speed*.18,9)-speedZoom)*(1-Math.exp(-dt*4))
    const fov=[56,62,72][cam]+speedZoom+tall*12
    camera.fov=fov+prefs.fov-speedZoom*(1-prefs.motion/100)
    camera.position.set(p.x-s*dist,height+lift,p.z+c*dist)
    camera.rotation.set(-[.155,.238,.066][cam]-Math.atan2(lift,dist>0?dist:1)*.82,-angle,-p.ay*.00065,'YXZ')
    camera.rotation.x+=cam===2 ? p.pitch*.56+.023*rock : .009*rock
    if(p.gear<0)rearCamera(camera,p,reverseOverhead)
    else if(inspecting){
      const hit=p.collision
      const a=Math.atan2(hit.x,hit.z)-p.yaw
      const range=5.3+2*tall
      camera.position.set(p.x+range*Math.sin(a),3.25,p.z+range*Math.cos(a))
      camera.lookAt(p.x,.58,p.z)
      camera.fov=55+tall*16
    }
    // Buildings start beyond the sidewalk. Trace the boom through both
    // street axes so the camera can swing freely at open intersections.
    if(cam!==2||p.gear<0||inspecting){
      const deltaX=camera.position.x-p.x,deltaZ=camera.position.z-p.z
      const n=Math.ceil(Math.hypot(deltaX,deltaZ)*4)
      for(let i=1;i<=n;i++){
        const x=p.x+deltaX*i/n,z=p.z+deltaZ*i/n
        if(Math.abs(x-grid(x))<14||Math.abs(z-grid(z))<14)continue
        const f=Math.max(0,(i-2)/n)
        camera.position.x=p.x+deltaX*f;camera.position.z=p.z+deltaZ*f
        if(inspecting)camera.lookAt(p.x,.58,p.z)
        else camera.rotation.x-=.23*(1-f)
        break
      }
    }
    if(el('inspect').textContent!==(inspecting?'EXIT VIEW':'INSPECT'))el('inspect').textContent=inspecting?'EXIT VIEW':'INSPECT'
    el('view').classList.toggle('reverse',p.gear<0)
    if(wreck!==null)fire.update(p,wreck,camera)
    else if(prefs.motion)impactShake(camera,p,prefs.motion/100)
    camera.updateProjectionMatrix()
    gate.visible=race && wreck===null
    el('challenge').hidden=!race
    const t=race?route[stage]:null
    if(t){
      gate.position.set(t.x,0,t.z)
      gate.rotation.y=[1,3].includes(stage)?Math.PI/2:0
      point.position.y=5.94+.3*Math.sin(clock*4)
      el('challenge').textContent='GATE '+(stage+1)+'/6   ·   '+Math.round(Math.hypot(p.x-t.x,p.z-t.z))+' m   ·   '+elapsed.toFixed(2)+' s'
    }
    const refreshShadow=world(p,profile)
    climate(p,dt)
    camera.updateMatrixWorld()
    if(!muted)sfx.spatial(p,camera,ai.cars)
    guides(p)
    if(wreck===null)reflect(p,profile,clock,cam===2||p.gear<0)
    renderer.shadowMap.needsUpdate=refreshShadow||prefs.light==='Cycle'||prefs.light!=='Original'
    present(p,dt)
    meter.end()
    if(wreck===null)drawHUD(p,ai.cars,t,clock)
  }
  let last=performance.now(),lastRender=last,acc=0,frameId
  function frame(now){
    if(el('graphicsFailure').open)return
    if(document.hidden){last=now;frameId=requestAnimationFrame(frame);return}
    if(paused)return
    const delta=Math.max(0,(now-last)*.001)
    const dt=Math.min(.1,delta);last=now
    if(wreck!==null){
      if(!document.hidden)wreck+=delta
      if(!document.hidden && wreck<5){
        acc+=dt
        while(acc>=1/120){ai.step(p,1/120,clock,true);acc-=1/120}
      }
      if(wreck>=RESTART)reset()
      else{
        el('flash').style.opacity=wreck<BLAST?0:Math.exp(-(wreck-BLAST)*9)
        el('wreck').hidden=wreck<RESULT
        el('view').classList.toggle('burnt',wreck>=RESULT)
        const remaining=String(countdown(wreck))
        if(el('seconds').textContent!==remaining)el('seconds').textContent=remaining
        el('timerBar').style.transform='scaleX('+Math.min(1,(RESTART-wreck)/10)+')'
        if(budget.due(now,wreck<RESULT) || resizePending){
          if(resizePending)resize()
          if(!muted)sfx.update(p,true,false,wreck)
          render(dt)
        }
        frameId=requestAnimationFrame(frame)
        return
      }
    }
    const keys=inputs()
    acc+=dt
    while(acc>=1/120&&!paused&&wreck===null){simulate(1/120,keys);acc-=1/120}
    if(wreck!==null)acc=0
    if(paused)return
    const active=held.size>0 || p.speed>.1 || p.hit>.05 || p.box.pending!==null ||
      p.box.clutch>.01 || p.box.knock>.01 || (p.collision && p.collision.age<.8)
    if(budget.due(now,active) || resizePending){
      const elapsed=Math.max(0,(now-lastRender)*.001)
      lastRender=now
      if(active && budget.sample(elapsed))resizePending=true
      if(resizePending)resize()
      const gas=!p.box.manual && p.gear<0 ? keys.back : keys.gas
      if(!muted)sfx.update(p,true,gas && (!p.brake || p.box.clutch>=.72))
      render(Math.min(.12,elapsed))
    }
    frameId=requestAnimationFrame(frame)
  }
  ai.step(p,0,0);render(.016)
  el('loading').hidden=true
  lastRender=last=performance.now()
  frameId=requestAnimationFrame(frame)
}
const campus=location.hash!=='#city'
document.addEventListener('webglcontextlost',event=>{
  if(event.target!==el('view'))return
  event.preventDefault()
  graphicsFailure('The browser lost the graphics connection. Restart with lighter settings to continue.')
},true)
addEventListener('hashchange',()=>{
  if((location.hash!=='#city')!==campus)location.reload()
})
el('mapRide').onclick=el('switchWorld').onclick=()=>{location.hash=campus?'city':'campus'}
;(campus?campusRide():boot()).catch(error=>{
  console.error(error)
  graphicsFailure('Unable to start. '+error.message)
})
