import * as T from 'three'
import {clamp} from '../physics.js'
import {matchCatalog,precision} from './matches.js'

// Same cube convention as survey/cubes.py. Planes face the origin. The
// projection of a given pixel is shared by the panorama and 3D cameras.
const half=Math.PI/2
const axes={f:[0,0],r:[0,-half],b:[0,Math.PI],l:[0,half],u:[half,0],d:[-half,0]}
const rad=Math.PI/180
const headings={0:-12,1:-25,3:0,4:-3,9:-6,10:0,15:-14,17:-14,21:180,26:0,41:-54,69:45,73:0}
export function fittedRotation([,,,yaw,pitch,roll]){
  const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-yaw*rad)
  const v=new T.Vector3(-pitch,0,-roll).multiplyScalar(rad)
  const angle=v.length()
  return angle?q.multiply(new T.Quaternion().setFromAxisAngle(v.normalize(),angle)):q
}

export function comparison(button,renderer,renderModel,restore,atlas){
  const dialog=document.createElement('dialog')
  dialog.id='tourCompare'
  dialog.setAttribute('aria-label','Campus photography and model comparison')
  dialog.innerHTML=`
    <div class="tourHead">
      <label><span>CHANDIGARH UNIVERSITY</span><select aria-label="Tour location"></select></label>
      <div class="tourActions">
        <button type="button" class="tourNote" aria-expanded="false" aria-controls="tourEvidence">Location</button>
        <button type="button" class="tourClose">Back to map <kbd>Esc</kbd></button>
      </div>
    </div>
    <aside id="tourEvidence" hidden>
      <canvas width="510" height="224" aria-label="Approximate area on campus"></canvas>
      <strong></strong><p></p><nav aria-label="Location sources"></nav>
    </aside>
    <div class="tourSplit" hidden><span>Tour</span><span>3D</span></div>
    <div class="tourFoot">
      <div class="tourModes">
        <button data-mode="photo">360° photo</button>
        <button data-mode="split">Compare</button>
        <button data-mode="model">3D model</button>
      </div>
      <small role="status"></small>
      <a href="https://iviewd.com/cu2/" target="_blank" rel="noopener">iViewD · CU virtual tour ↗</a>
    </div>`
  document.body.append(dialog)
  const select=dialog.querySelector('select'),line=dialog.querySelector('.tourSplit')
  const status=dialog.querySelector('small'),modes=dialog.querySelectorAll('[data-mode]')
  const note=dialog.querySelector('.tourNote'),detail=dialog.querySelector('aside')
  note.onclick=()=>{
    detail.hidden=!detail.hidden
    note.setAttribute('aria-expanded',String(!detail.hidden))
  }
  function evidence(){
    const canvas=detail.querySelector('canvas')
    const pos=entry.anchor||(entry.pose&&[entry.pose[0],entry.pose[2]])
    canvas.hidden=!pos
    detail.querySelector('strong').textContent=entry.block||entry.title
    detail.querySelector('p').textContent=entry.evidence||'The camera was fitted using visible landmarks and the campus map. The marker shows the estimated camera position.'
    const links=detail.querySelector('nav')
    links.replaceChildren()
    for(const source of entry.sources||[]){
      const url=new URL(source)
      if(url.protocol!=='https:')continue
      const a=document.createElement('a')
      a.href=url.href;a.target='_blank';a.rel='noopener noreferrer'
      const host=url.hostname.replace(/^www\./,'')
      const name={'cuchd.in':'CU','iviewd.com':'Tour','openstreetmap.org':'OSM',
        'github.com':'CU Navigator','awards.architecturehunter.com':'Architecture Hunter',
        'blog.cuchd.in':'CU dining guide','ieeeday.org':'IEEE venue'}[host]||host
      const label=url.searchParams.get('startscene')||url.hash.replace('#page=','p. ')||
        (host==='openstreetmap.org'?url.pathname.split('/').at(-1):'')
      a.textContent=[name,label,'↗'].filter(Boolean).join(' ')
      links.append(a)
    }
    if(!pos)return
    const c=canvas.getContext('2d'),[x,z]=pos
    c.fillStyle='#1d2a37';c.fillRect(0,0,510,224)
    c.drawImage(atlas,255-1.5*(800+x),112-1.5*(800+z))
    c.beginPath();c.arc(255,112,entry.anchor?26:11,0,2*Math.PI)
    c.fillStyle=entry.anchor?'#ff84387d':'#ff803a';c.fill()
    c.strokeStyle='#fff';c.lineWidth=4;c.stroke()
  }
  const box=new T.Scene(),camera=new T.PerspectiveCamera(61,1,.055,320)
  const plane=new T.PlaneGeometry(2,2),loader=new T.ImageLoader()
  const size=new T.Vector2()
  let catalog=[],entry,mode,yaw,pitch,fov,drag,pending=false,revision=0,ready=false
  // No panorama downloads while riding, and no animation loop when idle.
  function repaint(){
    if(!dialog.open||pending||!ready)return
    pending=true
    requestAnimationFrame(()=>{
      pending=false
      if(!dialog.open||!ready)return
      renderer.getSize(size)
      camera.aspect=size.x/size.y
      camera.fov=fov;camera.updateProjectionMatrix()
      camera.position.set(0,0,0)
      camera.rotation.set(pitch,-yaw,0,'YXZ')
      if(mode!=='model')renderer.render(box,camera)
      if(mode==='photo')return
      camera.position.fromArray(entry.pose)
      // Level the A1 entrance against the sill at the centre of face 9f.
      const pose=entry.id===9?[...entry.pose.slice(0,4),.24,.43]:entry.pose
      camera.quaternion.premultiply(fittedRotation(pose))
      if(mode==='split'){
        const mid=Math.floor(size.x/2)
        renderer.setScissor(mid,0,size.x-mid,size.y)
        renderer.setScissorTest(true)
      }
      try{renderModel(camera)}finally{renderer.setScissorTest(false)}
    })
  }
  function show(which){
    mode=which
    for(const b of modes){
      b.hidden=!entry.pose&&b.dataset.mode!=='photo'
      b.setAttribute('aria-pressed',String(mode===b.dataset.mode))
    }
    line.hidden=which!=='split'||!ready
    if(ready)status.textContent=precision(entry)+'  ·  Drag to look around'
    repaint()
  }
  function clear(){
    for(const wall of box.children){
      wall.material.map.dispose()
      wall.material.dispose()
    }
    box.clear()
  }
  async function load(){
    const id=Number(select.value),token=++revision
    entry=catalog.find(e=>e.id===id)
    evidence()
    ready=false;drag=null;clear()
    dialog.classList.add('pending')
    status.textContent='Loading panorama…'
    dialog.querySelector('.tourFoot a').href='https://iviewd.com/cu2/?startscene='+id
    yaw=(headings[id]||0)*rad
    pitch=({0:-.49,1:-.19,2:-.54,3:.12,4:.12,5:.1,9:.45,10:.34,15:.24,16:.25,17:.24,18:.27,19:.31,21:.37,23:.2,39:.05,40:.14,41:.07,52:.2,69:.08,70:.09,72:.12})[id]||0
    fov=id===70?89:id===9?79:entry.confidence==='approximate'?78:68
    show(entry.pose?'split':'photo')
    try{
      const photos=await Promise.all(Object.keys(axes).map(face=>
        loader.loadAsync('/tour/'+String(id).padStart(2,'0')+'/'+face+'.jpg')))
      if(token!==revision)return
      Object.values(axes).forEach(([x,y],i)=>{
        const map=new T.Texture(photos[i])
        map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
        const wall=new T.Mesh(plane,new T.MeshBasicMaterial({map,toneMapped:false}))
        wall.rotation.set(x,y,0)
        wall.position.set(0,0,-1).applyQuaternion(wall.quaternion)
        box.add(wall)
      })
      ready=true;dialog.classList.remove('pending');show(mode)
    }catch{
      if(token===revision)status.textContent='Local image unavailable. Open the CU tour below.'
    }
  }
  select.onchange=load
  for(const b of modes)b.onclick=()=>show(b.dataset.mode)
  dialog.onpointerdown=e=>{
    if(e.target!==dialog||e.button!==0||drag)return
    dialog.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch}
  }
  dialog.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const scale=fov*rad/innerHeight
    yaw=drag.yaw+(drag.x-e.clientX)*scale
    pitch=clamp(drag.pitch+(e.clientY-drag.y)*scale,-half,half)
    repaint()
  }
  dialog.onlostpointercapture=()=>{drag=null}
  dialog.onwheel=e=>{
    if(e.target===select||detail.contains(e.target))return
    e.preventDefault();fov=clamp(fov+e.deltaY*.05,27,94);repaint()
  }
  dialog.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dialog.close();return}
    if(e.target===select||!e.key.startsWith('Arrow'))return
    e.preventDefault()
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=e.key==='ArrowRight'?.09:-.09
    else pitch=clamp(pitch+(e.key==='ArrowUp'?.09:-.09),-half,half)
    repaint()
  }
  dialog.querySelector('.tourClose').onclick=()=>dialog.close()
  dialog.onclose=()=>{
    revision++;ready=false;drag=null
    if(!detail.hidden)note.click()
    clear();restore();button.focus()
  }
  addEventListener('resize',repaint)
  button.onclick=()=>{
    select.value=button.dataset.station
    if(!select.value)select.value=String(catalog[0].id)
    dialog.showModal();load()
  }
  if(location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname)){
    fetch('/tour/catalog.json').then(async response=>{
      if(!response.ok)return
      catalog=matchCatalog(await response.json())
      for(const [title,filter] of [
        ['Survey fits',e=>e.confidence==='fitted'],['Manual comparisons',e=>e.pose&&e.confidence!=='fitted'],
        ['Building or area only',e=>e.anchor],['Unconfirmed locations',e=>!e.anchor&&!e.pose]
      ]){
        const group=document.createElement('optgroup')
        group.label=title
        for(const e of catalog.filter(filter))group.append(new Option(e.title,e.id))
        select.append(group)
      }
      button.hidden=false
    }).catch(()=>{button.hidden=true})
  }
  return dialog
}
