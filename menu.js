import {telemetry} from './telemetry.js'
import {DEFAULT_VOLUME} from './sound.js'
const el=id=>document.getElementById(id)
// The slider is persistent. Muting is temporary and remembers the last level.
export function volumeControls(sfx,notify){
  const slider=el('volume'),button=el('sound')
  let level=DEFAULT_VOLUME,lastVolume=DEFAULT_VOLUME
  function apply(value){
    level=value
    if(level>0)lastVolume=level
    slider.value=String(level)
    el('volumeValue').textContent=level+'%'
    button.classList.toggle('off',level===0)
    sfx.setVolume(level)
    if(!level)sfx.sleep()
  }
  let saved
  try{saved=localStorage.getItem('apex.volume')}catch{}
  apply(/^([0-9]{1,2}|100)$/.test(saved)?Number(saved):DEFAULT_VOLUME)
  slider.oninput=()=>{
    apply(slider.valueAsNumber)
    try{localStorage.setItem('apex.volume',slider.value)}catch{}
  }
  button.onclick=()=>{
    apply(level?0:lastVolume)
    if(level)sfx.start()
    notify?.(level?'Sound on':'Sound off')
  }
  return {get enabled(){return level>0}}
}

export function pauseMenu(campus){
  el('fullscreen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{el('fullscreen').textContent='Fullscreen unavailable'}
  }
  const overlay=el('overlay'),tabs=[...overlay.querySelectorAll('[data-panel]')]
  const first=campus?'destinations':'controls'
  tabs[0].hidden=!campus
  el('worldTitle').textContent=campus?'Campus ride':'City drive'
  function show(name){
    for(const tab of tabs){
      const selected=tab.dataset.panel===name
      tab.setAttribute('aria-pressed',String(selected))
      el(tab.dataset.panel).hidden=!selected
    }
    el(name).scrollTop=0
  }
  for(const tab of tabs)tab.onclick=()=>show(tab.dataset.panel)
  overlay.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return
    const controls=[...overlay.querySelectorAll('button,input,select,a[href],summary')].filter(n=>n.getClientRects().length&&!n.disabled)
    const start=controls[0],end=controls.at(-1)
    if(e.shiftKey?e.target===start:e.target===end){
      e.preventDefault();(e.shiftKey?end:start).focus()
    }
  })
  return paused=>{
    el('hud').hidden=paused
    el('monitor').hidden=paused||!monitorOn
    overlay.hidden=!paused
    if(paused){
      show(first)
      overlay.querySelector('.menu').scrollTop=0
      el('resume').focus({preventScroll:true})
    }else if(overlay.contains(document.activeElement))document.activeElement.blur()
  }
}

let monitorOn=false
export function performanceDisplay(renderer){
  const box=el('monitor'),toggle=el('resourceToggle')
  const stats=el('renderStats'),hardware=telemetry(el('hardwareStats'))
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const info=renderer.info
  let pending=null,timing=false,gpu=null,next=0,started=0,frames=0,cpu=0,last=0
  function set(on){
    monitorOn=on
    toggle.setAttribute('aria-checked',String(on))
    toggle.querySelector('b').textContent=on?'On':'Off'
    box.hidden=!on||!el('overlay').hidden
    info.autoReset=!on
    started=frames=cpu=last=next=0;gpu=null
    if(pending){gl.deleteQuery(pending);pending=null}
    if(on)stats.textContent='Measuring performance…'
    else hardware.stop()
  }
  let saved=false
  try{saved=localStorage.getItem('apex.monitor')==='on'}catch{}
  set(saved)
  toggle.onclick=()=>{
    set(!monitorOn)
    try{localStorage.setItem('apex.monitor',monitorOn?'on':'off')}catch{}
  }
  addEventListener('keydown',e=>{
    if(e.code!=='F3'||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return
    e.preventDefault()
    if(!e.repeat)toggle.click()
  })
  return {
    begin(){
      if(!monitorOn||box.hidden)return
      const now=performance.now()
      if(!last||now-last>2500){started=now;frames=cpu=0}
      last=now
      info.reset()
      if(!ext)return
      if(pending&&gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE)){
        gpu=gl.getParameter(ext.GPU_DISJOINT_EXT)?null:gl.getQueryParameter(pending,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(pending);pending=null
      }
      if(!pending&&now>=next&&!gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){
        pending=gl.createQuery()
        if(pending){gl.beginQuery(ext.TIME_ELAPSED_EXT,pending);timing=true;next=now+250}
      }
    },
    end(){
      if(!monitorOn||box.hidden)return
      if(timing){gl.endQuery(ext.TIME_ELAPSED_EXT);timing=false}
      const now=performance.now(),span=last-started
      if(span>=500&&frames){
        const heap=performance.memory?.usedJSHeapSize
        const {calls,triangles}=info.render
        const lines=[Math.round(frames*1000/span)+' FPS   '+(span/frames).toFixed(1)+' ms/frame',
          'CPU draw  '+(cpu/frames).toFixed(1)+' ms',
          'GPU draw  '+(gpu===null?'N/A':gpu.toFixed(1)+' ms'),
          'JS heap   '+(heap?Math.round(heap/1048576)+' MiB':'N/A'),
          calls+' calls · '+Math.round(triangles/1000)+'k tris',
          renderer.domElement.width+' × '+renderer.domElement.height]
        stats.textContent=lines.join('\n')
        hardware.refresh(now)
        started=last;frames=cpu=0
      }
      frames++;cpu+=now-last
    }
  }
}
