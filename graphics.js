import {WebGLRenderer} from 'three'
import {autoTier,powerHint,pixelRatio} from './quality.js'
import {prefs,chooseAutoTier} from './preferences.js'

export function graphicsContext(canvas,options){
  // Ask for an accelerated path first. Retry without MSAA when the browser
  // only offers a slow context, including software WebGL implementations.
  const primary=canvas.getContext('webgl2',{...options,failIfMajorPerformanceCaveat:true})
  if(primary)return {gl:primary,fallback:false}
  const gl=canvas.getContext('webgl2',{powerPreference:'default',antialias:false})
  if(!gl)throw new Error('WebGL 2 is unavailable. Check browser graphics acceleration or try another device.')
  return {gl,fallback:true}
}

// HDR uses its own multisampled geometry buffer. The final full-screen
// composite contains no triangle edges that need a second MSAA resolve.
export function canvasOptions(profile,limited){
  return {
    powerPreference:powerHint(profile.automatic?'auto':profile.id),
    antialias:profile.aa==='On'&&profile.effects==='Off'&&!(profile.automatic&&limited)
  }
}
export function createRenderer(canvas){
  const limited=navigator.hardwareConcurrency<=4||navigator.deviceMemory<=4
  const options=canvasOptions(prefs,limited)
  let {gl,fallback}=graphicsContext(canvas,options)
  const textureLimit=gl.getParameter(gl.MAX_TEXTURE_SIZE)
  const hdr=!!gl.getExtension('EXT_color_buffer_float')
  const tier=autoTier({fallback,cores:navigator.hardwareConcurrency,
    memory:navigator.deviceMemory,textureLimit,hdr})
  if(fallback)prefs.automatic=true
  chooseAutoTier(tier)
  if(fallback){
    prefs.fallback=true
    prefs.pixels=640000
    prefs.fps=20
    prefs.idle=5
  }
  // If an HDR pipeline was requested but unavailable, direct rendering
  // still needs native canvas MSAA. Context attributes are immutable.
  const post=hdr&&prefs.effects!=='Off'
  if(!post&&!fallback&&!options.antialias&&prefs.aa==='On'&&!(prefs.automatic&&limited)){
    const replacement=canvas.cloneNode(false)
    const direct=replacement.getContext('webgl2',{...options,antialias:true})
    if(direct){
      canvas.replaceWith(replacement)
      canvas=replacement;gl=direct
    }
  }
  const renderer=new WebGLRenderer({canvas,context:gl})
  prefs.bufferLimit=Math.min(textureLimit,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS))
  prefs.shadow=Math.min(prefs.shadow,prefs.bufferLimit)
  prefs.samples=Math.min(prefs.samples,renderer.capabilities.getMaxAnisotropy()||1)
  if(!post)prefs.aa=gl.getContextAttributes()?.antialias?'On':'Off'
  else if(prefs.automatic&&limited)prefs.aa='Off'
  return renderer
}

export function resizeView(renderer,camera,budget){
  const {profile,cap,scale}=budget
  const ratio=pixelRatio(profile,innerWidth,innerHeight,devicePixelRatio,scale)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  renderer.setDrawingBufferSize(innerWidth,innerHeight,ratio)
  document.querySelector('#quality b').textContent=profile.label+' · '+cap+' fps'
}

export function graphicsFailure(message){
  const dialog=document.getElementById('graphicsFailure')
  if(dialog.open)return
  dialog.querySelector('p').textContent=message
  dialog.querySelector('button').onclick=()=>{
    try{
      localStorage.setItem('apex.quality','eco')
      localStorage.setItem('apex.custom','0')
    }catch{}
    location.reload()
  }
  dialog.oncancel=e=>e.preventDefault()
  dialog.onkeydown=e=>e.stopPropagation()
  dialog.onpointerdown=e=>e.stopPropagation()
  dialog.showModal()
}
