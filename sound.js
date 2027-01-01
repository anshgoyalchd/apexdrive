import {BLAST} from './wreck.js'
import {random} from './physics.js'

const unit=x=>Math.min(1,Math.max(0,x))
export const DEFAULT_VOLUME=55

// One cycle spans two crank revolutions. The two exhaust banks of a
// cross-plane V8 fire at uneven intervals. Combine them with slightly
// different pulse strengths and collector delays to retain that rumble.
const cycles=23
function exhaustWave(ctx,twin){
  const re=new Float32Array(18*cycles+1),im=new Float32Array(re.length)
  const rand=random(4133)
  const pulses=twin?[1,.93]:[1,.91,.44,1.04,.48,.45,.96,.49]
  // Bake small differences in burn pressure and pulse arrival into a
  // multi-cycle wavetable once, without per-cylinder work during play.
  for(let i=0;i<cycles*pulses.length;i++){
    const bank=pulses[i%pulses.length]
    const weight=bank*(.78+.44*rand())
    // A 270-degree motorcycle twin fires twice per 720-degree cycle.
    const pulse=twin?Math.floor(i/2)+(i%2)*.375:i/8+(bank<.8?.026:0)
    const phase=(pulse+.027*(rand()-.5))/cycles
    for(let n=1;n<re.length;n++){
      const order=n/cycles
      // Keep the bank rumble, roll off the repetitive firing tone and
      // its upper harmonics before they reach the output limiter.
      const level=(twin?.225:.114)*weight/cycles*Math.min(1,order/2)/(1+(order/5.3)**2.7)
      const a=2*Math.PI*n*phase
      re[n]+=level*Math.cos(a)
      im[n]+=level*Math.sin(a)
    }
  }
  return ctx.createPeriodicWave(re,im,{disableNormalization:true})
}

// Follow actual shaft motion, including a driver's clutch-in blip. Keep
// the last engaged gear across the neutral interval of a manual shift.
export class EngineVoice {
  update(p,gas,t){
    const b=p.box
    if(this.box!==b){
      this.box=b
      this.gear=b.gear
      this.rpm=b.rpm
      this.time=t
      this.shiftTime=-Infinity
      this.direction=0
      this.loaded=false
    }
    const dt=Math.max(.001,t-this.time)
    const rise=unit((b.rpm-this.rpm)/dt/7500)
    this.rpm=b.rpm
    this.time=t
    const coupled=b.gear!==0 && (b.manual ? b.clutch<.52 : !b.shift)
    let shift=0
    if(coupled || (!b.gear && !b.pending && b.clutch<.1)){
      if(b.gear>0 && this.gear>0 && b.gear!==this.gear){
        this.direction=shift=Math.sign(b.gear-this.gear)
        this.shiftTime=t
      }
      this.gear=b.gear
    }
    const rev=unit((b.rpm-900)/6700)
    const firing=b.running && !b.limiter && !b.grind
    const load=firing && gas && (b.manual || !b.shift) ? (coupled?1:.55) : 0
    const age=t-this.shiftTime
    const down=this.direction<0 ? Math.exp(-age*6) : 0
    const blip=Math.max(down,rise*(b.shift || !coupled ? 1 : .5))
    const lift=this.loaded && load<.8 && rev>.35 && !b.limiter
    this.loaded=load>.8
    const overrun=coupled && !gas ? rev : 0
    return {
      cycle:Math.max(4,b.rpm/120),
      exhaust:.43+.13*rev+.35*load+.23*overrun+.17*down,
      intake:.055+.13*rev+load*(.30+.32*rev)+.36*blip,
      cutoff:165+rev*185+load*(100+rev*110)+blip*70,
      lift,shift
    }
  }
}

export function audio(createContext=()=>new AudioContext(),engineType='v8'){
  let ctx,main,motor,engine,low,intake,breath,skid,squeal,scrape,crash,metal,wind,gearbox
  let output,volume=DEFAULT_VOLUME/100
  const voice=new EngineVoice()
  let thump,rainBed,echo,passing,footfall,footIndex=0
  function spatial(p,camera,sources,students=false){
    if(!ctx||!passing)return
    const t=ctx.currentTime,axis=camera.matrixWorld.elements
    let best=Infinity,pan=0,rate=180
    for(const a of sources){
      if(a.hidden||!Number.isFinite(a.x))continue
      const x=a.x-camera.position.x,z=a.z-camera.position.z,d=Math.hypot(x,z)
      if(d>36)continue
      const side=Math.max(-1,Math.min(1,(x*axis[0]+z*axis[2])/Math.max(1,d)))
      if(students){
        const phase=Math.floor(a.phase/Math.PI)
        if(d<10&&a.pace>.4&&a.footBeat!=null&&phase!==a.footBeat&&!p.passage){
          const f=footfall[footIndex++%footfall.length]
          if(t>f.until){
            f.pan.value=side
            f.frequency.value=(a.path?.height?610:390)+a.id%7*22
            f.gain.cancelScheduledValues(t)
            f.gain.setValueAtTime(.0001,t)
            f.gain.linearRampToValueAtTime(.065/(1+d*.4),t+.009)
            f.gain.exponentialRampToValueAtTime(.0001,t+.112)
            f.until=t+.12
          }
        }
        a.footBeat=phase
      }else if(d<best&&a.v>1){
        best=d;pan=side
        const closing=((p.vx-a.dx*a.v)*x+(p.vz-a.dz*a.v)*z)/Math.max(1,d)
        rate=(145+a.v*8)*343/(343-Math.min(100,closing))
      }
    }
    passing.gain.setTargetAtTime(.19*Math.max(0,1-best/36)**2,t,.08)
    passing.frequency.setTargetAtTime(rate,t,.045)
    passing.pan.setTargetAtTime(pan,t,.055)
  }
  function pulse(t,rate,level){
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=thump
    source.playbackRate.value=rate
    gain.gain.value=level
    source.connect(gain).connect(main)
    source.start(t)
  }
  function start(){
    if(ctx){ctx.resume();return}
    ctx=createContext()
    main=ctx.createGain();main.gain.value=0
    // Leave normal driving untouched and round off peaks when effects overlap.
    // Scale the mix into the shaper's [-1, 1] input range with 12 dB of headroom.
    const trim=ctx.createGain(),limiter=ctx.createWaveShaper()
    trim.gain.value=.25
    limiter.curve=Float32Array.from({length:4097},(_,i)=>{
      const x=(i/2048-1)/trim.gain.value
      return Math.abs(x)<=.72 ? x : Math.sign(x)*(.72+.27*Math.tanh((Math.abs(x)-.72)/.27))
    })
    // Set the listening level after peak control so even collisions
    // and full-throttle downshifts respect the player's volume setting.
    output=ctx.createGain()
    output.gain.value=volume
    const treble=ctx.createBiquadFilter()
    treble.type='highshelf';treble.frequency.value=1350;treble.gain.value=-6
    main.connect(treble).connect(trim).connect(limiter).connect(output).connect(ctx.destination)
    motor=ctx.createGain()
    low=ctx.createBiquadFilter()
    low.frequency.value=200;low.Q.value=-3;motor.connect(low).connect(main)
    engine=ctx.createOscillator()
    engine.setPeriodicWave(exhaustWave(ctx,engineType==='twin'))
    engine.frequency.value=7.5/cycles
    motor.gain.value=0
    engine.connect(motor)
    // The intake opens under load. Keep both voices phase-locked while
    // the engine speed sweeps through a resonance or drops on a shift.
    intake=ctx.createGain()
    intake.gain.value=0
    breath=ctx.createOscillator()
    const harmonics=new Float32Array([0,0,.22,0,.13,0,.042,0,.036,0,.019,0,.012])
    breath.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length),harmonics,{disableNormalization:true}))
    breath.frequency.value=7.5
    breath.connect(intake).connect(low)
    const now=ctx.currentTime
    engine.start(now);breath.start(now)
    // Short damped low-frequency transients on lift and gear engagement.
    thump=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.18),ctx.sampleRate)
    const body=thump.getChannelData(0)
    for(let i=0;i<body.length;i++){
      const t=i/ctx.sampleRate
      body[i]=(Math.sin(2*Math.PI*(69*t+1.42*(1-Math.exp(-52*t))))+
        .25*Math.sin(t*1490)*Math.exp(-70*t))*Math.exp(-35*t)
    }
    const buff=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buff.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    // Tiny shared crank-speed variations soften the steady high-RPM
    // harmonics. The modulation signal never goes to the speakers.
    const variation=ctx.createBufferSource(),smooth=ctx.createBiquadFilter(),depth=ctx.createGain()
    variation.buffer=buff;variation.loop=true
    smooth.frequency.value=34;smooth.Q.value=0;depth.gain.value=290
    variation.connect(smooth).connect(depth)
    depth.connect(engine.detune);depth.connect(breath.detune)
    variation.start()
    function noise(freq,q,side){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
      filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q;gain.gain.value=0
      src.buffer=buff;src.loop=true;gain.gain.value=0
      src.connect(filter).connect(gain)
      let pan
      if(side!==undefined){
        const stereo=ctx.createStereoPanner()
        pan=stereo.pan;pan.value=side
        gain.connect(stereo).connect(main)
      }else gain.connect(main)
      src.start(0,Math.random()*1.9)
      return {gain:gain.gain,frequency:filter.frequency,pan,until:-1}
    }
    skid=noise(840,4);squeal=noise(680,10);scrape=noise(420,3)
    wind=noise(390,.5);crash=noise(110,.6);metal=noise(2350,1.2)
    gearbox=noise(920,2)
    rainBed=[noise(1140,.5,-.8),noise(1430,.5,.8)]
    passing=noise(180,1.2,0)
    footfall=engineType==='twin'?Array.from({length:4},()=>noise(450,.85,0)):[]
    echo=ctx.createGain();echo.gain.value=0
    const delay=ctx.createDelay(.3),wall=ctx.createBiquadFilter()
    delay.delayTime.value=.081;wall.frequency.value=980
    low.connect(delay).connect(wall).connect(echo).connect(main)
  }
  function setVolume(percent){
    volume=unit(percent/100)
    if(output)output.gain.setTargetAtTime(volume,ctx.currentTime,.035)
  }
  return {start,spatial,setVolume,sleep(){ctx?.suspend()},update(p,on,gas,wreckTime=null,t=ctx?.currentTime){
    if(!ctx)return
    const wrecked=wreckTime!==null
    const blast=wrecked && wreckTime>=BLAST ? Math.exp(-(wreckTime-BLAST)*3.6) : 0
    const fade=wrecked ? Math.exp(-wreckTime*10) : 1
    for(const bed of rainBed)bed.gain.setTargetAtTime((p.rain||0)*.04,t,.25)
    echo.gain.setTargetAtTime(p.passage?.26:0,t,.22)
    const tone=voice.update(p,gas,t)
    engine.frequency.setTargetAtTime(tone.cycle/cycles,t,.024)
    breath.frequency.setTargetAtTime(tone.cycle,t,.024)
    low.frequency.setTargetAtTime(tone.cutoff,t,.036)
    main.gain.setTargetAtTime(on ? .89 : 0,t,.035)
    const box=p.box
    const stumble=box.lug*(.5-.5*Math.sin(box.phase))
    const strain=p.pushLoad*Math.sin(p.pushPhase)
    const level=box.running && !wrecked ? .80*(1-.66*stumble+.11*strain) : 0
    motor.gain.setTargetAtTime(level*tone.exhaust*(engineType==='twin'?.7:1),t,.024)
    intake.gain.setTargetAtTime(level*tone.intake*(engineType==='twin'?.7:1),t,.018)
    if(on && level && tone.lift)pulse(t,.84,.15)
    if(on && level && tone.shift)pulse(t,tone.shift>0?1.13:1.42,.24)
    gearbox.gain.setTargetAtTime(box.grind*1.6*fade,t,.012)
    wind.gain.setTargetAtTime(wrecked?0:Math.min(.046,Math.max(0,p.speed-13)*.001),t,.16)
    const spin=p.wheelspin*unit(p.rearSlip/.19)
    const slip=Math.max(p.slip,p.skid,spin,p.handPressure*Math.min(1,p.speed/15)*.55)
    const scrub=wrecked?0:Math.max(0,(slip-.13)/.87)
    const pitch=445+Math.min(p.speed,75)*3.7+scrub*75+spin*88
    const flutter=1+.045*Math.sin(t*39)+.027*Math.sin(t*81)
    skid.frequency.setTargetAtTime(pitch*1.24,t,.052)
    squeal.frequency.setTargetAtTime(pitch*flutter,t,.017)
    skid.gain.setTargetAtTime(scrub*.20,t,.055)
    squeal.gain.setTargetAtTime(scrub*scrub*.145,t,.055)
    scrape.gain.setTargetAtTime(scrub*.11+(wrecked?0:.09*p.pushLoad),t,.05)
    const hit=p.collision
    const crunch=hit ? hit.strength*Math.exp(-hit.age*8) : 0
    metal.frequency.setTargetAtTime(940+2150*crunch,t,.014)
    metal.gain.setTargetAtTime(crunch*.82*fade+.76*blast*blast,t,.009)
    crash.frequency.setTargetAtTime(98+110*blast,t,.025)
    crash.gain.setTargetAtTime(Math.min(2,p.hit*.12+box.knock+.22*stumble)*fade+2.6*blast,t,.015)
  }}
}
