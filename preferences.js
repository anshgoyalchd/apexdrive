import {profiles} from './quality.js'
const read=(k,d)=>{try{return localStorage.getItem('apex.'+k)??d}catch{return d}}
const save=(k,v)=>{try{localStorage.setItem('apex.'+k,v)}catch{}}
const custom={
  pixels:['Pixel budget',[640000,950000,1550000,2850000,4150000,8300000]],
  shadow:['Shadow map',[1024,1536,2048,3072,4096]],
  probe:['Car reflections / s',[3,8,15,22,30]],
  samples:['Texture filtering',[1,2,4,8,12,16]],
  fps:['FPS limit',[20,30,45,60,90,120]],
  distance:['Haze distance %',[70,85,100,115]],
  grass:['Campus grass %',[40,75,100,150]],
  particles:['Rain density %',[25,50,75,100]],
  effects:['Lens and lighting',['Off','Standard','Full']],
  mirrors:['Wet road reflections',['Off','On']],
  aa:['MSAA',['On','Off']]
}
const common={
  light:['Time of day',['Original','Cycle','Noon','Sunset','Night']],
  weather:['Weather',['Clear','Rain','Changing']],
  blur:['Speed blur %',[50,0,100]],
  motion:['Camera motion %',[100,50,0]],
  fov:['Field of view offset',[0,-10,-5,5,10]],
  display:['Instruments',['Full','Minimal','Hidden']]
}
function defaults(profile){
  const n=['eco','balanced','high','ultra','cinematic'].indexOf(profile.id)
  return {...profile,effects:n===0?'Off':n===1?'Standard':'Full',mirrors:n>=2?'On':'Off',samples:[2,4,8,12,16][n],aa:'On',grass:[40,75,100,150,150][n],particles:[25,50,75,100,100][n],distance:[85,100,100,115,115][n]}
}
const selected=profiles.find(p=>p.id===read('quality','auto'))
const isCustom=read('custom','0')==='1'
const base=defaults(selected||profiles[0])
export const prefs={...base,automatic:!selected&&!isCustom}
let automaticBase=base
export function chooseAutoTier(tier){
  automaticBase=defaults(profiles.find(p=>p.id===tier)||profiles[0])
  if(prefs.automatic)Object.assign(prefs,automaticBase,{label:'Auto'})
}
for(const [key,[,options]] of Object.entries({...custom,...common})){
  if(!isCustom&&key in custom)continue
  const fallback=prefs[key]??options[0]
  prefs[key]=options.find(v=>String(v)===read(key,String(fallback)))??fallback
}
if(isCustom){prefs.label='Custom';prefs.dpr=Math.sqrt(prefs.pixels/950000)*1.1}
export function settings(){
  document.body.dataset.instruments=prefs.display
  const dialog=document.createElement('dialog')
  dialog.className='tuning'
  dialog.innerHTML='<form><header><strong>Graphics &amp; weather</strong><button type="button" aria-label="Close settings">×</button></header><section></section><details><summary>Advanced graphics</summary><section></section></details><footer><small>Graphics changes reload this drive</small><button>Apply</button></footer></form>'
  document.body.append(dialog)
  const form=dialog.querySelector('form'),fields={}
  function field(key,name,options,selected){
    const l=document.createElement('label')
    l.textContent=name
    const s=document.createElement('select')
    for(const value of options)s.add(new Option(value,value))
    s.value=selected;s.setAttribute('aria-label',name)
    l.append(s);form.querySelector(key in custom?'details section':'section').append(l)
    fields[key]=s
  }
  field('preset','Graphics',['Auto','Low','Medium','High','Ultra','Cinematic','Custom'],prefs.label)
  for(const [k,[name,values]] of Object.entries({...common,...custom}))field(k,name,values,prefs[k])
  const preset=fields.preset
  const hint=document.createElement('small')
  hint.className='autoHint'
  hint.textContent=prefs.fallback?'Limited WebGL support. Using reduced graphics at up to 20 fps.':
    'Auto adjusts resolution and frame rate to keep the game responsive.'
  preset.parentElement.after(hint)
  const refreshHint=()=>hint.hidden=preset.value!=='Auto'
  if(prefs.fallback){
    preset.disabled=true
    form.querySelector('details').hidden=true
  }
  let id=base.id
  preset.onchange=()=>{
    refreshHint()
    const p=preset.value==='Auto'?automaticBase:profiles.find(p=>p.label===preset.value)
    if(!p){form.querySelector('details').open=true;return}
    id=p.id
    for(const k in custom)fields[k].value=defaults(p)[k]
  }
  for(const k in custom)fields[k].onchange=()=>{preset.value='Custom';refreshHint()}
  dialog.onkeydown=e=>e.stopPropagation()
  form.querySelector('header button').onclick=()=>dialog.close()
  document.getElementById('quality').onclick=()=>{
    id=prefs.id
    for(const [key,input] of Object.entries(fields))input.value=key==='preset'?prefs.label:prefs[key]
    refreshHint()
    form.querySelector('details').open=false
    dialog.showModal()
    dialog.scrollTop=0
  }
  form.onsubmit=e=>{
    e.preventDefault()
    if(!prefs.fallback){
      save('custom',Number(preset.value==='Custom'));save('quality',preset.value==='Auto'?'auto':id)
    }
    let reload=false
    for(const k in fields){
      if(k==='preset'||prefs.fallback&&k in custom)continue
      const value=fields[k].value
      save(k,value)
      if(k in custom){if(String(prefs[k])!==value)reload=true}
      else prefs[k]=typeof prefs[k]==='number'?Number(value):value
    }
    document.body.dataset.instruments=prefs.display
    dialog.close()
    if(reload||prefs.id!==id||prefs.label!==preset.value)location.reload()
  }
}
