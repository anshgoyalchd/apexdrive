// Signed input-shaft radians per metre of rear wheel travel.
const ratios=[0,3.56,2.35,1.64,1.19,.89]
export const TIRE_RADIUS=.345
const reduction=gear=>(gear<0?-3.55:ratios[gear])*3.55/TIRE_RADIUS
const RPM=60/(2*Math.PI), IDLE=900, REDLINE=7600
const limit=(x,min,max)=>Math.max(min,Math.min(max,x))
const engineTorque=rpm=>492-162*((rpm-4830)/4000)**2

export class Drivetrain {
  constructor(manual=true){
    this.manual=manual
    this.gear=manual?0:1
    this.rpm=IDLE
    this.running=true
    this.clutch=0 // Pedal position, 1 fully depressed
    this.pending=null
    this.shaft=IDLE
    this.shift=0
    this.reverseTime=0
    this.limiter=false
    this.resetShock()
  }

  resetShock(){
    this.grind=this.compression=this.knock=0
    this.surge=this.surgeRate=0
    this.lug=this.phase=0
  }

  // A sharp change in driveline load rocks the chassis on its mounts.
  kick(strength){
    this.surgeRate=limit(this.surgeRate+strength*35,-38,38)
    this.knock=Math.max(this.knock,Math.abs(strength))
  }

  matchRPM(u,gear=this.pending??this.gear){
    return Math.max(0,u*reduction(gear)*RPM)
  }

  rearSpeed(u,spin){
    if(!this.manual)return u+12*spin
    if(this.gear<=0)return u
    const extraRPM=limit(7400-this.matchRPM(u),0,1550)
    return u+spin*extraRPM/(RPM*reduction(this.gear))
  }

  setManual(manual,u){
    this.resetShock()
    this.manual=manual
    this.pending=null
    this.reverseTime=this.shift=0
    if(manual){
      if(Math.abs(u)<.5)this.gear=0
      this.clutch=this.gear ? 1 : 0
    }else{
      this.start(1)
      this.clutch=0
      this.gear=u<-.5 ? -1 : 1
      while(this.gear<5 && this.gear>0 && this.matchRPM(u)>6000)this.gear++
    }
  }

  // Handle a key chord even when both keys go down between physics ticks.
  select(gear,u,pedal=0){
    if(!this.manual || !Number.isInteger(gear) || gear< -1 || gear>5)return
    if(gear===(this.pending??this.gear))return
    if((gear<0 && Math.abs(u)>.5) || (gear>0 && u<-.5))return 'Stop before changing direction'
    if(this.matchRPM(u,gear)>REDLINE)return 'Speed too high for gear '+gear
    if(pedal<.9){
      // The gear refuses to engage. Unload the current gear briefly
      // without transferring drive through neutral or forcing a shift.
      if(this.running && !this.grind && !this.pending){
        this.grind=.16
        if(this.gear && Math.abs(u)>.3)this.kick(-Math.sign(u)*.62)
      }
      return 'Missed shift · Hold the clutch'
    }
    if(this.gear)this.shaft=this.matchRPM(u)
    this.clutch=1
    this.grind=0
    this.gear=0
    this.pending=gear || null
    this.shift=gear ? .095 : 0
  }

  start(pedal=0){
    if(this.running)return
    if(this.gear && pedal<.9)return 'Press the clutch or select neutral'
    if(pedal>=.9)this.clutch=1
    this.rpm=IDLE
    this.running=true
    this.compression=0
    this.limiter=false
  }

  // The synchronizer matches the unloaded gearbox shaft to the new
  // ratio. The flywheel stays free until the driver lets out the clutch.
  updateClutch(dt,u,pedal){
    this.grind=Math.max(0,this.grind-dt)
    this.knock*=Math.exp(-dt*12)
    this.compression*=Math.exp(-dt*6)
    this.surgeRate-=dt*(720*this.surge+17*this.surgeRate)
    this.surge+=dt*this.surgeRate
    if(this.pending!==null){
      const target=this.matchRPM(u)
      this.shaft+=limit(target-this.shaft,-18000*dt,18000*dt)
      this.shift=Math.max(0,this.shift-dt)
      if(!this.shift && Math.abs(this.shaft-target)<1){
        if(target<=REDLINE)this.gear=this.pending
        this.pending=null
      }
      return
    }
    // Slower take-up at parking speeds lets a keyboard driver feed in gas.
    const release=1.12+3.9*limit((Math.abs(u)-3)/7,0,1)
    const before=this.clutch
    this.clutch+=limit(pedal-this.clutch,-dt*release,dt*18)
    if(this.running && this.gear && before>.4 && this.clutch<=.4){
      const error=this.rpm-this.matchRPM(u)
      const severity=limit((Math.abs(error)-650)/1850,0,1)
      const rate=limit(((before-this.clutch)/dt-1.12)/3.9,0,1)
      this.kick(Math.sign(error*this.gear)*severity*rate)
    }
    if(!this.gear){
      const target=this.clutch>.7 ? 0 : this.rpm
      this.shaft+=(target-this.shaft)*(1-Math.exp(-dt*(this.clutch>.7?1.6:35)))
    }
  }

  manualForce(dt,u,gas,spin,mass){
    const inertia=.34, efficiency=.9
    const k=reduction(this.gear)
    const bite=limit((.72-this.clutch)/.62,0,1)
    const capacity=k ? 660*bite*bite : 0
    this.lug=0
    if(!this.running){
      // The first compression stroke arrests a crawling car sharply.
      // Respect clutch capacity and the rear tire grip limit in Car.step.
      const crawl=limit((3-Math.abs(u))/1.5,0,1)
      const resistance=Math.min(capacity,48+420*this.compression+135*crawl)
      return -Math.tanh(6*u)*Math.abs(k)*resistance
    }
    if(this.rpm>=REDLINE)this.limiter=true
    if(this.rpm<REDLINE-210)this.limiter=false
    const drag=20+.010*this.rpm
    const idle=limit((IDLE-this.rpm)*.52,-drag,100)
    // Ease a digital accelerator into the launch while the plates slip.
    // Keep free revs and throttle blips available with the pedal down.
    const launch=k && this.clutch<1 ? limit((4-Math.abs(u))/1.5,0,1) : 0
    const ease=launch*limit((this.rpm-1400)/1500,0,1)*.94
    // Under load at low revs, pulses of torque excite the driveline.
    // Slipping the clutch, lifting or downshifting takes the load off.
    const load=limit((this.gear-1)*.56,0,1)*limit((bite-.65)/.35,0,1)
    this.lug=gas ? load*limit((1450-this.rpm)/690,0,1) : 0
    this.phase=(this.phase+dt*2*Math.PI*(2.6+this.rpm*.0016))%(2*Math.PI)
    const pulse=this.lug*Math.sin(this.phase)
    const power=engineTorque(this.rpm)*(1-ease)*(1-.76*this.lug+.78*pulse)
    const torque=gas && !this.limiter && !this.grind ? power : idle
    const free=this.rpm/RPM+dt*torque/inertia
    // Solve for the torque that would lock the clutch in this tick,
    // accounting for both the flywheel and reflected vehicle inertia.
    // Friction limits it while the plates slip through the bite point.
    const wheelOmega=this.rearSpeed(u,spin)*k
    const lock=(free-wheelOmega)/(dt*(1/inertia+efficiency*k*k/mass))
    const transmitted=limit(lock,-capacity,capacity)
    this.rpm=(free-dt*transmitted/inertia)*RPM
    if(this.rpm<430+140*load){
      this.kick(-Math.sign(k))
      this.compression=1
      this.lug=0
      this.running=false
      this.rpm=0
    }
    const clash=this.grind ? Math.min(capacity,120*this.grind/.16) : 0
    return transmitted*k*efficiency-Math.tanh(3*u)*clash*Math.abs(k)
  }

  get rock(){
    return limit(this.surge+.34*this.lug*Math.sin(this.phase),-1,1)
  }

  autoDirection(dt,input,u,speed2){
    if(input.back && !input.gas && !input.hand){
      if(speed2>.25)this.reverseTime=-.55
      else this.reverseTime+=dt
    }else this.reverseTime=0
    if(this.reverseTime>.30)this.gear=-1
    if(input.gas && u>-.25 && this.gear<0)this.gear=1
  }

  automaticForce(dt,u,gas,spin,sliding=false,pushLoad=0){
    this.shift=Math.max(0,this.shift-dt)
    if(this.gear>0 && !this.shift && !sliding){
      const rpm=this.matchRPM(u)
      // Choose ratios from road speed. A flare from spinning tires must
      // neither trigger an upshift nor a kickdown mid-slide.
      const kickdown=gas && spin<.04 && this.gear>=4 && this.matchRPM(u,this.gear-1)<6300
      if(rpm>7320 && this.gear<5){ this.gear++; this.shift=.16 }
      else if((rpm<3190 || kickdown) && this.gear>1){ this.gear--; this.shift=.14 }
    }
    const rpm=this.matchRPM(u)
    const flare=spin*limit(7500-rpm,0,1550)
    const target=limit(Math.max(rpm+flare,gas?2350-960*pushLoad:885),850,7700)
    this.rpm+=(target-this.rpm)*(1-Math.exp(-dt*(this.shift?18:14)))
    this.limiter=rpm>=7700
    if(!gas)return 0
    if(this.shift || this.limiter || (this.gear<0 && Math.abs(u)>=15))return 0
    return engineTorque(this.rpm)*reduction(this.gear)*.9
  }
}
