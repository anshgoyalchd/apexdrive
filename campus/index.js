import {lens} from '../lens.js'
import {createRenderer} from '../graphics.js'
import {pauseMenu,performanceDisplay} from '../menu.js'
import {controlGuide} from '../guide.js'
import * as T from 'three'
import {prefs,settings} from '../preferences.js'
import {air,atmosphere} from '../atmosphere.js'
import data from './campus.geojson'
import inventory from './inventory.json'
import {makeLayout,destinations as places,bounds,parking,tourScenes} from './layout.js'
import {approach,passageHeight,passageCameraBlocked,route} from './passage.js'
import {drawZones} from './grounds.js'
import {retail,promenade,markers} from './sites.js'
import {createWorld,trace} from './world.js'
import {makeBike} from './bike.js'
import {rider,stepBike,CAMPUS_KMH} from './ride.js'
import {skidMarks,tireSmoke} from '../effects.js'
import {el,tachometer,toast} from '../hud.js'
import {audio,DEFAULT_VOLUME} from '../sound.js'
import {profiles,FrameBudget,pixelRatio} from '../quality.js'
import {clamp,wrap} from '../physics.js'
import {comparison} from './comparison.js'
import {fronts,blockStart} from './matches.js'
import {campusPeople} from './people.js'

function campusMap(layout,travel){
  const ctx=el('map').getContext('2d')
  const guide=el('destinations')
  guide.innerHTML=`<div class="guideHead"><h2>Campus map</h2><select id="blocks" aria-label="Ride to academic block"><option value="">Ride to block…</option></select></div>
    <div class="mapLayout"><canvas id="overview" width="960" height="800" aria-label="Campus roads and starting points"></canvas>
    <div id="locations"></div></div>
    <div class="campusSources"><button id="photoMatch" hidden>Compare with 360°</button><a id="nearbyTour" href="https://iviewd.com/cu2/" target="_blank" rel="noopener">Open CU virtual tour ↗</a>
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></div>`
  const atlas=document.createElement('canvas')
  atlas.width=atlas.height=2400
  const c=atlas.getContext('2d')
  c.translate(1200,1200);c.scale(1.5,1.5)
  c.fillStyle='#1d2a37';c.fillRect(-800,-800,1600,1600)
  c.beginPath();c.rect(bounds[0],bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]);c.clip()
  c.fillStyle='#2d4c45';c.beginPath();trace(c,layout.perimeter,true);c.fill()
  c.strokeStyle='#ffa259';c.lineWidth=2;c.strokeRect(bounds[0],bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1])
  drawZones(c,true)
  c.fillStyle='#e1b06f';c.beginPath();trace(c,promenade,true);c.fill()
  for(const b of layout.buildings){c.fillStyle=retail(b)?'#f2ac62':'#84929b';c.beginPath();for(const r of b.rings)trace(c,r,true);c.fill('evenodd')}
  c.lineJoin=c.lineCap='round'
  for(const {path,kind,width} of layout.roads){
    c.beginPath();trace(c,path);c.strokeStyle=kind==='path'?'#698680':'#dae0e2';c.lineWidth=width;c.stroke()
  }
  c.beginPath();trace(c,route);c.strokeStyle='#13343a';c.lineWidth=6.2;c.stroke()
  c.strokeStyle='#6ce6da';c.lineWidth=3.2;c.setLineDash([3.2,3.4]);c.stroke();c.setLineDash([])
  c.beginPath();trace(c,parking,true);c.fillStyle='#e0ae75';c.fill()
  const blocks=el('blocks')
  for(const name of Object.keys(fronts)){
    const option=new Option(name==='D6'?'D6 · Star Library':name,name)
    option.disabled=!blockStart(layout,name)
    blocks.append(option)
  }
  blocks.onchange=()=>{
    const name=blocks.value
    blocks.value=''
    if(name)travel(name)
  }
  const pins=places.map((_,i)=>{
    const q=layout.spawn(i)
    const button=document.createElement('button')
    button.innerHTML='<b>'+(i+1)+'</b>'+q.name+(q.name==='Parking'?' · Drift':'')
    if(q.name==='Parking')button.classList.add('parking')
    if(q.name.startsWith('Underpass'))button.classList.add('passage')
    button.onclick=()=>travel(i);el('locations').append(button)
    const x=480+(q.x+28)*.555,y=400+(q.z-45)*.555
    return {x,y,anchorX:x,anchorY:y}
  })
  // Separate labels without changing the geographic destinations.
  for(let step=0;step<20;step++)for(const a of pins)for(const b of pins){
    if(a===b)continue
    const dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)
    if(d>=72)continue
    const push=(72-d)/2
    a.x+=push*(d?dx/d:1);a.y+=push*(d?dy/d:0)
    b.x-=push*(d?dx/d:1);b.y-=push*(d?dy/d:0)
  }
  const full=el('overview')
  let paintPins=()=>{}
  const buttons=Array.from(el('locations').children)
  buttons.forEach((button,i)=>{
    button.onpointerenter=button.onfocus=()=>paintPins(i)
    button.onpointerleave=button.onblur=()=>paintPins()
  })
  function pinAt(e){
    const r=full.getBoundingClientRect()
    const scale=Math.min(r.width/960,r.height/800)
    const x=480+(e.clientX-r.left-r.width/2)/scale,y=400+(e.clientY-r.top-r.height/2)/scale
    let i=-1,d=41
    pins.forEach((o,n)=>{const r=Math.hypot(o.x-x,o.y-y);if(r<d){d=r;i=n}})
    return i
  }
  full.onpointermove=e=>{
    const i=pinAt(e)
    full.style.cursor=i===-1?'default':'pointer'
    buttons.forEach((button,n)=>button.classList.toggle('pointed',n===i))
    paintPins(i)
  }
  full.onpointerleave=()=>{
    buttons.forEach(button=>button.classList.remove('pointed'))
    paintPins()
  }
  full.onclick=e=>{
    const i=pinAt(e)
    if(i!==-1)travel(i)
  }
  function tourLink(i){
    el('photoMatch').dataset.station=tourScenes[i]
    el('nearbyTour').href='https://iviewd.com/cu2/?startscene='+tourScenes[i]
    el('nearbyTour').textContent='CU virtual tour · '+places[i][0]+' ↗'
  }
  function overview(p){
    const nearest=places.reduce((best,[,x,z],i)=>Math.hypot(p.x-x,p.z-z)<Math.hypot(p.x-places[best][1],p.z-places[best][2])?i:best,0)
    tourLink(nearest)
    if(fronts[p.name]&&Math.hypot(p.x-fronts[p.name][2],p.z-fronts[p.name][3])<38){
      const id=fronts[p.name][4]
      el('photoMatch').dataset.station=id
      el('nearbyTour').href='https://iviewd.com/cu2/?startscene='+id
      el('nearbyTour').textContent='CU virtual tour · '+p.name+' area ↗'
    }
    buttons.forEach((btn,i)=>btn.classList.toggle('here',i===nearest))
    const c=full.getContext('2d')
    let previous=null
    paintPins=(highlight=-1)=>{
      if(previous===highlight)return
      previous=highlight
      c.fillStyle='#1d2a37';c.fillRect(0,0,960,800)
      c.drawImage(atlas,480-772*.555,400-845*.555,1600*.555,1600*.555)
      c.textAlign='center';c.textBaseline='middle';c.font='bold 32px Arial'
      c.lineWidth=4;c.strokeStyle='#ffd8b5'
      for(const {x,y,anchorX,anchorY} of pins){
        c.beginPath();c.moveTo(x,y);c.lineTo(anchorX,anchorY);c.stroke()
      }
      pins.forEach(({x,y},i)=>{
        c.beginPath();c.arc(x,y,highlight===i?32:27,0,Math.PI*2)
        c.fillStyle=highlight===i?'#ffffff':'#ff984f';c.fill()
        c.strokeStyle=i===nearest?'#ffffff':'#171e29';c.stroke()
        c.fillStyle='#171e29';c.fillText(i+1,x,y+1)
      })
      const x=480+(p.x+28)*.555,y=400+(p.z-45)*.555
      c.beginPath();c.arc(x,y,36,0,Math.PI*2)
      c.strokeStyle='#fff';c.lineWidth=4;c.stroke()
    }
    paintPins()
  }
  let last=-Infinity
  function update(p,now,force){
    if(!force&&now-last<65)return
    last=now
    ctx.save();ctx.translate(240,240)
    ctx.fillStyle='#16202c';ctx.fillRect(-240,-240,480,480)
    ctx.rotate(-p.yaw)
    ctx.drawImage(atlas,-(800+p.x)*2,-(800+p.z)*2,3200,3200)
    ctx.translate(0,-205);ctx.rotate(p.yaw)
    ctx.fillStyle='#172635';ctx.beginPath();ctx.arc(0,0,23,0,6.29);ctx.fill()
    ctx.fillStyle='#fff';ctx.font='bold 26px Arial';ctx.textAlign='center';ctx.fillText('N',0,9)
    ctx.restore()
    ctx.fillStyle='#ff7228';ctx.lineWidth=6;ctx.strokeStyle='white'
    ctx.beginPath();ctx.moveTo(240,205);ctx.lineTo(262,266);ctx.lineTo(240,256);ctx.lineTo(218,266);ctx.closePath();ctx.fill();ctx.stroke()
    let name='Campus map',distance=100
    for(const [label,x,z] of places){
      const d=Math.hypot(p.x-x,p.z-z)
      if(d<distance){name=label;distance=d}
    }
    // Draw names upright regardless of the angle of the minimap. Avoid
    // covering the player arrow, the north pointer or another nearby label.
    const labels=[]
    const sa=Math.sin(p.yaw),ca=Math.cos(p.yaw)
    ctx.save();ctx.font='600 27px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
    for(const [label,x,z] of markers){
      const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
      if(d<distance&&d<42){name=label;distance=d}
      if(d>93||d<28)continue
      const a=2*(dx*ca+dz*sa),b=2*(dz*ca-dx*sa)
      const w=ctx.measureText(label).width+17
      if(Math.hypot(Math.abs(a)+w/2,Math.abs(b)+20)>211||Math.abs(a)<w/2&&Math.abs(b)<52||
        labels.some(([u,v,t])=>Math.abs(b-v)<43&&Math.abs(a-u)<(w+t)/2+3))continue
      labels.push([a,b,w])
      ctx.fillStyle='#102636de';ctx.fillRect(a+240-w/2,220+b,w,40)
      ctx.fillStyle='#ffebc9';ctx.fillText(label,a+240,b+241)
    }
    ctx.restore()
    el('street').textContent=p.passage?'Underpass':name
  }
  return {update,overview,atlas}
}

export async function campusRide(){
  document.title='Chandigarh University · Apex Drive'
  document.body.classList.add('automatic','campus')
  el('message').textContent='Loading Chandigarh University…'
  el('view').setAttribute('aria-label','Motorcycle ride through Chandigarh University')
  el('mode').textContent='CU CAMPUS'
  el('mapRide').querySelector('span').textContent='City · Drive car'
  el('switchWorld').innerHTML='City · Drive car <span>↗</span>'
  el('tips').innerHTML='<span><kbd>W</kbd>Throttle</span><span><kbd>A D</kbd>Lean</span><span><kbd>A/D + Space</kbd>Drift</span><span><kbd>S</kbd>Brake</span>'
  document.querySelector('#touch [data-key="Space"]').textContent='DRIFT'
  const limit=document.createElement('div')
  limit.id='campusLimit';limit.textContent=CAMPUS_KMH;limit.title='Campus speed limit · '+CAMPUS_KMH+' km/h'
  el('tach').append(limit)
  el('stats').textContent='Chandigarh University'
  document.querySelector('#options h3').textContent='Audio'
  const controls=controlGuide(true)
  controls.open(false)
  for(const id of ['sprint','transmission','damageToggle'])el(id).hidden=true
  el('reset').textContent='Reset bike · R'
  const mapButton=el('mapbox')
  mapButton.setAttribute('role','button');mapButton.tabIndex=0;mapButton.title='Open campus map (Esc)'
  const credit=document.createElement('a')
  credit.href='https://www.openstreetmap.org/copyright';credit.target='_blank';credit.rel='noopener'
  credit.className='mapCredit';credit.textContent='© OpenStreetMap contributors';el('hud').append(credit)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,1,.055,300)
  const renderer=createRenderer(el('view'))
  settings()
  const showMenu=pauseMenu(true),meter=performanceDisplay(renderer)
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  let redraw=true,wasMoving=false
  const layout=makeLayout(data,inventory)
  const {drawWorld,checkpoint,network}=await createWorld(scene,layout)
  const present=lens(scene,camera,renderer,true)
  const climate=atmosphere(scene,camera,renderer,true)
  el('message').textContent='Connecting campus routes…'
  await new Promise(resolve=>requestAnimationFrame(resolve))
  const crowd=campusPeople(scene,layout,network)
  performance.mark('CU/crowd')
  const drawBike=makeBike(scene)
  const tire={rear:.744,track:0,halfWidth:.088}
  const mark=skidMarks(scene,tire),smoke=tireSmoke(scene,tire)
  let puffs=false
  const keys=new Set(),sfx=audio(undefined,'twin')
  let locationIndex=0,p=rider(layout.spawn(0)),cam=0,yaw=p.yaw,paused=false
  let quality=prefs,level=DEFAULT_VOLUME,lastVolume=DEFAULT_VOLUME
  try{

    level=Number(localStorage.getItem('apex.volume')??DEFAULT_VOLUME)
  }catch{}
  let budget=new FrameBudget(quality)
  function resize(){
    redraw=true
    camera.aspect=innerWidth/innerHeight
    renderer.setDrawingBufferSize(innerWidth,innerHeight,pixelRatio(quality,innerWidth,innerHeight,devicePixelRatio,budget.scale))
    camera.updateProjectionMatrix()
    el('quality').querySelector('b').textContent=quality.label+' · '+budget.cap+' fps'
  }
  function volume(n){
    level=n;el('volume').value=n;el('volumeValue').textContent=n+'%'
    el('sound').classList.toggle('off',!n);sfx.setVolume(n)
    if(n)lastVolume=n
    else sfx.sleep()
  }
  volume(level);resize();addEventListener('resize',resize)
  el('volume').oninput=()=>{
    volume(el('volume').valueAsNumber)
    try{localStorage.setItem('apex.volume',level)}catch{}
  }
  el('sound').onclick=()=>{volume(level?0:lastVolume);if(level)sfx.start()}

  el('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
  const map=campusMap(layout,travel)
  const compare=comparison(el('photoMatch'),renderer,matched=>{
    crowd.group.visible=false
    drawBike(p,false,true)
    drawWorld(matched.position,matched,quality)
    renderer.shadowMap.needsUpdate=true
    present.preview(matched)
  },()=>{
    crowd.group.visible=true
    drawBike(p,cam===1)
    drawWorld(p,camera,quality)
    renderer.shadowMap.needsUpdate=true
    present.preview(camera)
    redraw=true
  },map.atlas)
  // The camera can orbit a stopped bike or pan in helmet view. Looking
  // around has no effect on steering, momentum or the north indicator.
  let drag,look=0,tilt=0,returning=false
  const view=el('view')
  view.onpointerdown=e=>{
    if(paused||e.button!==0||drag)return
    view.setPointerCapture(e.pointerId)
    returning=false
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,look,tilt}
  }
  view.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    look=wrap(drag.look+(drag.x-e.clientX)*Math.PI*1.6/innerWidth)
    tilt=clamp(drag.tilt+(e.clientY-drag.y)*1.58/innerHeight,-.45,.93)
    redraw=true
  }
  view.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
  function recenter(){
    if(drag&&view.hasPointerCapture(drag.id))view.releasePointerCapture(drag.id)
    drag=null;look=tilt=0;returning=false;redraw=true
  }
  view.ondblclick=recenter
  function pause(value){
    if(value)recenter()
    paused=value;keys.clear();showMenu(value)
    document.querySelectorAll('#touch .active').forEach(b=>b.classList.remove('active'))
    if(value){map.overview(p);sfx.sleep()}
    else if(level)sfx.start()
    budget.reset();redraw=true
  }
  function travel(i){
    const name=i===1?'A1':typeof i==='string'?i:null
    const start=name?blockStart(layout,name):layout.spawn(i)
    if(!start){toast('Entrance unavailable');return}
    recenter()
    locationIndex=i;p=rider(start);yaw=p.yaw
    if(name){
      look=wrap(start.view-yaw)
      tilt=clamp(Math.atan2(11,start.range+5),.24,.49)
    }
    mark(p,false,true);smoke.reset();puffs=false
    toast(p.name==='Parking'?'At 40 km/h, hold left + drift':p.name);pause(false)
  }
  mapButton.onclick=el('pause').onclick=()=>pause(true)
  mapButton.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();pause(true)}}
  el('resume').onclick=()=>pause(false)
  el('reset').onclick=()=>travel(locationIndex)
  el('camera').onclick=()=>{cam=(cam+1)%3;recenter();toast(['Chase','Helmet','Wide chase'][cam])}
  addEventListener('keydown',e=>{
    if(compare.open||e.ctrlKey||e.metaKey||e.altKey)return
    if(e.code==='Escape'&&!e.repeat){pause(!paused);return}
    if(paused){
      if(!el('controls').hidden&&!e.repeat)controls.key(e.code,true)
      return
    }
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
    if(e.repeat)return
    if(e.code==='KeyR')travel(locationIndex)
    if(e.code==='KeyQ'||e.code==='KeyE')recenter()
    if(e.code==='KeyC')el('camera').click()
    if(e.code==='KeyM')el('sound').click()
    if(level)sfx.start()
    keys.add(e.code)
  })
  addEventListener('keyup',e=>{
    if(paused)controls.key(e.code,false)
    if(keys.has(e.code)&&(e.code==='KeyQ'||e.code==='KeyE'))returning=true
    keys.delete(e.code)
  })
  addEventListener('blur',()=>{if(!paused)pause(true)})
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused)pause(true)})
  el('view').addEventListener('webglcontextlost',()=>{keys.clear();sfx.sleep()})
  for(const b of document.querySelectorAll('#touch [data-key]')){
    b.onpointerdown=e=>{
      if(level)sfx.start()
      b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);b.classList.add('active')
    }
    b.onlostpointercapture=()=>{keys.delete(b.dataset.key);b.classList.remove('active')}
  }
  const down=(a,b)=>keys.has(a)||keys.has(b)
  let last=performance.now(),shown=last,acc=0
  function frame(now){
    if(el('graphicsFailure').open)return
    const dt=Math.max(0,Math.min(.09,(now-last)/1000));last=now
    requestAnimationFrame(frame)
    if(paused||document.hidden){shown=now;return}
    const input={gas:down('KeyW','ArrowUp'),brake:down('KeyS','ArrowDown'),stop:keys.has('Space'),
      turn:Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft'))}
    p.wet=p.passage?0:air.wet.value
    acc+=dt
    while(acc>=1/120){stepBike(p,layout,input,1/120);acc-=1/120}
    const glance=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'))
    if(!drag&&(glance||Math.abs(p.speed)>.01||returning)){
      const ease=1-Math.exp(-dt*8)
      look+=wrap(glance*1.41-look)*ease
      tilt*=1-ease
      returning=!glance&&Math.abs(look)+Math.abs(tilt)>.002
      if(!glance&&!returning)look=tilt=0
    }
    const active=returning||puffs||keys.size>0||Math.abs(p.speed)>.01||p.bump>0||p.brake>.01||Math.abs(p.lean)>.01||Math.abs(p.rpm-1300)>10
    if(!budget.due(now,active)&&!redraw)return
    const elapsed=(now-shown)/1000;shown=now
    if(active&&budget.sample(elapsed))resize()
    if(level)sfx.update(p,true,input.gas&&!input.brake&&(!input.stop||p.drift>.08))
    const follow=cam===1?p.yaw:p.course+.24*p.driftAngle
    yaw+=wrap(follow-yaw)*(cam===1?1:1-Math.exp(-9*elapsed))
    const v=Math.max(0,p.speed),helmet=cam===1
    const fx=Math.sin(yaw+look),fz=-Math.cos(yaw+look)
    const tunnel=p.passage?1:approach(p.x,p.z)
    let distance=[5.04,-.24,7][cam]+(helmet?0:v*.022)
    if(!helmet)distance+=((cam===2?5.4:4.65)-distance)*tunnel
    for(let d=.22;d<=distance+.11;d+=.22){
      const x=p.x-fx*d,z=p.z-fz*d
      if((tunnel&&passageCameraBlocked(x,z))||(!p.passage&&layout.blocked(x,z))){
        distance=Math.max(.25,d-.48);break
      }
    }
    // Follow the ramp at both ends of the camera boom. The lowest
    // overhead beam leaves less clearance than the normal wide camera.
    const h=[2.15,1.65,3.86][cam],shake=prefs.motion*.01*p.bump*Math.sin(now*.093)*.065
    const cx=p.x-fx*distance,cz=p.z-fz*distance,ahead=10-tunnel*7
    const tx=p.x+fx*ahead,tz=p.z+fz*ahead
    const eye=h+(helmet?(p.dive||0)*.43*prefs.motion*.01:0)+tunnel*([2.26,1.65,2.55][cam]-h)
    const aim=[1.33,.74,.9][cam]
    camera.position.set(cx,eye+shake+(tunnel?passageHeight(cx,cz)*tunnel:0),cz)
    camera.lookAt(tx,aim+(tunnel?(passageHeight(tx,tz)+[1.04,1.46,1][cam]-aim)*tunnel:0),tz)
    camera.rotateX(tilt)
    camera.rotateZ((helmet?-.34:-.049)*p.lean*prefs.motion*.01+shake*.16)
    const inspect=clamp(tilt*2.25,0,1)
    camera.fov=(helmet?76:61+inspect*18)+prefs.fov+prefs.motion*.01*Math.min(10,v*.27)+Math.max(0,1-camera.aspect)*23
    camera.updateProjectionMatrix()
    const frameTime=Math.min(.15,elapsed)
    const visible=crowd.update(p,camera,quality,frameTime)
    if(level)sfx.spatial(p,camera,crowd.people,true)
    const movingGate=checkpoint(p,frameTime)
    const moving=active||visible>0||movingGate||prefs.light==='Cycle'||prefs.weather!=='Clear'||air.rain.value>.001
    if(!moving&&!redraw&&!wasMoving)return
    wasMoving=moving
    meter.begin()
    drawWorld(p,camera,quality);climate(p,frameTime);drawBike(p,helmet||distance<1.16)
    mark(p,p.asphalt&&p.skid>.3)
    puffs=smoke.step(p,Math.min(.09,elapsed),quality.id!=='eco')
    renderer.shadowMap.needsUpdate=true
    present(p,frameTime)
    meter.end()
    redraw=false
    tachometer({...p,speed:Math.abs(p.speed)},6)
    map.update(p,now,!active)
    const drifting=p.rearSlip>.11&&p.speed>3
    el('drift').hidden=!drifting
    if(drifting)el('angle').textContent=Math.round(p.rearSlip*180/Math.PI)+'°'
    limit.classList.toggle('governed',v*3.6>=CAMPUS_KMH-.5)
    el('tips').style.opacity=p.distance>16||drifting?0:1
    el('loading').hidden=true
  }
  el('message').textContent='Preparing materials…'
  drawWorld(p,camera,quality)
  await present.prepare()
  performance.mark('CU/ready')
  requestAnimationFrame(frame)
}
