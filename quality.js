// Budgets are for the 3D canvas only. Controls and instruments stay sharp.
export const profiles=[
  {id:'balanced',label:'Medium',fps:60,idle:12,pixels:1550000,dpr:1.35,shadow:1536,extent:40,probe:8},
  {id:'eco',label:'Low',fps:30,idle:10,pixels:950000,dpr:1,shadow:1024,extent:34,probe:3},
  {id:'high',label:'High',fps:60,idle:15,pixels:2850000,dpr:1.65,shadow:2048,extent:46,probe:15},
  {id:'ultra',label:'Ultra',fps:60,idle:15,pixels:4150000,dpr:2,shadow:3072,extent:56,probe:22},
  {id:'cinematic',label:'Cinematic',fps:60,idle:20,pixels:8300000,dpr:2.5,shadow:4096,extent:68,probe:30}
]

// Hints only. The browser and OS own adapter selection.
export function powerHint(id){
  if(id==='eco')return 'low-power'
  if(['high','ultra','cinematic'].includes(id))return 'high-performance'
  return 'default'
}

export function autoTier({fallback,cores,memory,textureLimit,hdr}){
  return fallback||cores<=4||memory<=4||textureLimit<=4096||!hdr?'eco':'balanced'
}

export function pixelRatio(profile,width,height,dpr,scale){
  const fit=(profile.bufferLimit??Infinity)/Math.max(1,width,height)
  return Math.min(fit,dpr,profile.dpr,Math.sqrt(profile.pixels/Math.max(1,width*height)))*scale
}

// Gate expensive work independently of simulation and display refresh.
// Carry fractional frame time so a 144 Hz screen still averages 60 fps.
export class FrameBudget {
  constructor(profile){
    this.profile=profile
    this.cap=profile.fps
    this.scale=1
    this.reset()
  }
  reset(){
    this.next=0
    this.sampleTime=this.frames=this.fast=0
    this.lastRate=0
  }
  due(now,active){
    const rate=active ? this.cap : this.profile.idle
    if(rate!==this.lastRate){
      this.reset()
      this.lastRate=rate
    }
    const period=1000/rate
    if(now+.6<this.next)return false
    this.next=this.next && now-this.next<period ? this.next+period : now+period
    return true
  }
  // Only change resolution on sustained load, never on isolated slow frames.
  sample(seconds){
    this.sampleTime+=Math.min(seconds,3/this.cap)
    this.frames++
    if(this.sampleTime<2)return false
    const ratio=this.frames/(this.sampleTime*this.cap)
    this.sampleTime=this.frames=0
    const old=this.scale
    this.fast=ratio>.96?this.fast+1:0
    // Once pixel reduction fails to restore frame pacing, leave headroom
    // for simulation. Keep the lower cap until reload to avoid cycling.
    if(this.profile.automatic&&ratio<.81&&this.scale<=.801&&this.cap>20){
      this.cap=this.cap>30?30:20
      this.reset()
      return true
    }
    if(ratio<.81)this.scale=Math.max(this.profile.automatic?.55:.7,this.scale-.1)
    else if(this.fast>=5){
      this.scale=Math.min(1,this.scale+.05)
      this.fast=0
    }
    return Math.abs(old-this.scale)>.001
  }
}
