import {Drivetrain} from './drivetrain.js'

export const BLOCK = 112, CURB = 10.6
export const clamp = (v, min, max) => Math.max(min, Math.min(v, max))
export const grid = v => Math.round(v / BLOCK) * BLOCK
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const MASS = 1480, TRAFFIC_MASS=1550, L = 2.71, FRONT = 1.47, REAR = L - FRONT, GRAVITY = 9.81
const TRAFFIC_INERTIA=TRAFFIC_MASS*(2.21**2+.94**2)/3

function recordDent(car,x,z,right,back,energy){
  const side=Math.abs(right)>.7
  const zone=side ? (x<0?'left':'right') : (z<0?'front':'rear')
  const key=zone+Math.round(side ? z/1.32 : x*1.5)
  car.dents??=new Map()
  const total=energy+(car.dents.get(key)?.energy??0)
  car.dents.set(key,{x,z,right,back,zone,energy:total,depth:1-Math.exp(-total/105000)})
  car.crushEnergy=(car.crushEnergy||0)+energy
  car.damage=car.crushEnergy>=650000 ? 1 : Math.min(.994,
    Math.expm1(-car.crushEnergy/365000)/Math.expm1(-650000/365000))
}

function trafficDent(t,rx,rz,nx,nz,energy){
  const c=Math.cos(t.yaw),s=Math.sin(t.yaw)
  recordDent(t,rx*c+rz*s,rz*c-rx*s,nx*c+nz*s,nz*c-nx*s,energy)
}

function trafficImpulse(t,ix,iz,rx,rz){
  t.vx+=ix/TRAFFIC_MASS
  t.vz+=iz/TRAFFIC_MASS
  t.spin=clamp((t.spin||0)+(rx*iz-rz*ix)/TRAFFIC_INERTIA,-5,5)
  t.sliding=true
  t.v=t.pushX=t.pushZ=0
  t.wait=1.4
}

export class Car {
  constructor(x = 2.18, z = -30, yaw = 0, manual = true) {
    this.box=new Drivetrain(manual)
    Object.assign(this, { x, z, yaw, vx:0, vz:0, yawRate:0, steer:0, steeringInput:0,
      speed:0, forward:0, ax:0, ay:0, slip:0, distance:0, hit:0, brake:false,
      pedalTravel:0, brakePressure:0, handPressure:0, pitch:0, pitchRate:0,
      drift:0, driftSide:0, driftHold:0, driftAngle:0, rearSlip:0, wheelspin:0, skid:0,
      handTurnTime:0, sweep:0, arcRate:0, turnAngle:0, exitGrip:0, exitTime:0,
      pushing:false, pushLoad:0, pushPhase:0, driveForce:0,
      damageEnabled:true, damage:0, crushEnergy:0, dents:new Map(), collision:null })
  }

  get gear(){return this.box.gear}
  get rpm(){return this.box.rpm}

  setDamageEnabled(enabled){
    this.damageEnabled=enabled
    if(!enabled){
      this.damage=this.crushEnergy=0
      this.dents.clear()
    }
  }

  // Keyboard and touch emulate pedal travel. Pads bite early, then the
  // pressure rises more steeply as the driver presses through the stroke.
  updateBrakes(dt,braking,hand,throttle) {
    this.pedalTravel=clamp(this.pedalTravel+dt*(braking?4.8:-13),0,1)
    const t=this.pedalTravel
    const target=t*(.68+.32*t)
    const response=throttle?75:braking?31:40
    this.brakePressure+=(target-this.brakePressure)*(1-Math.exp(-response*dt))
    this.handPressure+=(Number(!!hand)-this.handPressure)*(1-Math.exp(-dt*(hand?22:45)))
    if(!braking && this.brakePressure<.001)this.brakePressure=0
    if(!hand && this.handPressure<.001)this.handPressure=0
    this.brake=!!braking || !!hand || this.brakePressure>.08 || this.handPressure>.08
  }

  // The handbrake unloads the rear axle. Allow a short window for the
  // driver to release it and pick up the slide with rear-wheel torque.
  updateDrift(dt,u,turn,hand,braking,throttle,fast) {
    const ready=u>9 && this.gear>0 && this.hit<1
    if(!this.driftSide && ready && hand && Math.abs(turn)>.12){
      this.driftSide=Math.sign(turn)
    }
    const into=turn*this.driftSide
    const counter=into<-.15
    const pulling=hand && into>0
    if(pulling)this.driftHold=.30-.15*fast
    else this.driftHold=Math.max(0,this.driftHold-dt)
    if(counter || (fast>.5 && !turn && !hand))this.driftHold=0
    const power=throttle && into>.12 && this.drift>.08
    const engaged=this.driftSide && !counter && (!braking || hand) && (this.driftHold>0 || power)
    const target=engaged ? clamp((Math.max(u,this.sweep*this.speed)-5)/4,0,1) : 0
    const release=(counter?6:4)+fast*(counter?5:3)+6*this.exitGrip
    this.drift+=(target-this.drift)*(1-Math.exp(-dt*(target>this.drift?14:release)))
    if(this.drift<.01 && !target) {
      this.drift=this.driftSide=this.driftHold=0
    }
    const spin=throttle && !counter && !this.box.shift ? this.drift*clamp((u-4)/6,0,1)*(1-.32*fast) : 0
    this.wheelspin+=(spin-this.wheelspin)*(1-Math.exp(-dt*9))
  }

  // Fixed 120 Hz bicycle model. Speeds are in m/s, wheel forces in newtons.
  step(dt, input) {
    const {sin, cos, atan2, abs, sign, hypot, tanh} = Math
    const s = sin(this.yaw), c = cos(this.yaw)
    let u = this.vx*s - this.vz*c, v = this.vx*c + this.vz*s
    const speed = abs(u)
    // Ramp keyboard/touch commands progressively, but unwind quickly on release.
    // Limit curvature by tire grip as well as steering lock at parking speeds.
    const turn=clamp(input.turn ?? 0,-1,1)
    const centering=!turn || this.steeringInput*turn<0
    const parking=clamp((10-speed)/6,0,1)
    const rate=centering?10:4.3+2.7*parking
    this.steeringInput+=clamp(turn-this.steeringInput,-rate*dt,rate*dt)
    const speed2=u*u+v*v
    const blend=clamp((Math.sqrt(speed2)-25)/18,0,1)
    const fast=blend*blend*(3-2*blend)
    const lock=abs(this.steeringInput)
    const demand=this.steeringInput*(.59+.41*lock-fast*.48*lock*(1-lock))
    const friction=1-.26*(this.wet||0)
    const cornerLimit=(9.6+speed2*.00064)*friction
    const radius=4.35-.83*parking
    const curvature=demand/hypot(radius,speed2/cornerLimit)
    const requestedYaw=curvature*u
    const cornering=abs(curvature)*speed2/cornerLimit
    this.steer=Math.atan(L*curvature)+.024*curvature*speed2/cornerLimit
    const box=this.box
    if(box.manual)box.updateClutch(dt,u,Number(input.clutch??0))
    else box.autoDirection(dt,input,u,speed2)
    const reverse = !box.manual && this.gear < 0
    const throttle = !input.hand && (reverse ? input.back && !input.gas : input.gas && !input.back)
    const braking = reverse ? input.gas : input.back
    const hand=input.hand && (!braking || (!reverse && abs(turn)>.1))
    this.updateBrakes(dt,braking,hand,throttle)
    const powered=throttle && box.running && this.gear>0 && box.clutch<.65
    // A sustained bumper contact loads the driveline. Let the rear tires
    // slip in first instead of locking the engine to a stationary bumper.
    const pressing=this.pushing && throttle
    this.pushLoad=clamp(this.pushLoad+dt*(pressing?3.1:-8),0,1)
    this.pushPhase=(this.pushPhase+dt*22)%(Math.PI*2)
    this.pushing=false
    // Respond to countersteer as soon as the driver changes direction,
    // even while the steering rack is still crossing center.
    const counter=turn*this.driftSide<0 && fast>.5
    this.updateDrift(dt,u,counter?turn:this.steeringInput,hand,braking,powered,fast)
    if(pressing && this.gear===1){
      const spin=clamp((1480-box.matchRPM(u))/1550,.4,1)
      this.wheelspin=spin*(.9+.08*Math.sin(this.pushPhase))
    }
    const drift=this.drift, side=this.driftSide
    // A tap kicks out the rear as before. A sustained pull with steering
    // progressively tightens the path and lets the body rotate farther.
    // Use ground speed so going broadside doesn't cancel the maneuver.
    const travel=Math.sqrt(speed2)
    const holding=hand && side*turn>.12 && drift>.05 && travel>11 && this.hit<1
    if(holding && (travel>22 || this.handTurnTime>0)){
      if(!this.handTurnTime)this.turnAngle=0
      this.handTurnTime+=dt
      // Let the rear break loose before building lateral force. Increasing
      // speed stretches the transition instead of sharpening it.
      const ramp=clamp((this.handTurnTime-.16)/(.53+.19*fast),0,1)
      this.sweep=ramp*ramp*(3-2*ramp)*clamp((travel-11)/8,0,1)
      this.exitGrip=0
    }else{
      if(this.sweep>0){
        this.exitGrip=this.sweep
        this.exitTime=.72
      }
      this.exitTime=Math.max(0,this.exitTime-dt)
      if(!this.exitTime)this.exitGrip=0
      this.sweep=this.handTurnTime=0
    }
    const sweep=this.sweep
    const exit=this.exitGrip*clamp(this.exitTime/.16,0,1)
    // Keep the front tires pointed along the exit when catching the rear.
    // A deliberate countersteer catches sooner than simply lifting off.
    const recovering=!turn || braking || (!powered && !hand)
    const catchInput=counter ? 1 : recovering ? .74 : 0
    const catching=fast*clamp(drift*(counter?32:5),0,1)*catchInput
    const sideSlip=atan2(v,Math.max(3,speed))
    // Above street speeds, a sustained demand near the grip limit adds
    // steering lock and progressively loads the tires beyond peak grip.
    const overload=clamp((speed-17)/13,0,1)*clamp((cornering-.68)/.32,0,1)
      *(1-this.brakePressure)*(1-drift)*(1-this.handPressure)
    this.steer+=demand*.055*overload
    // Caster self-alignment points the front wheels into the direction of
    // travel. Steering in or out varies the front slip and the yaw moment.
    const wheelPath=atan2(v+FRONT*this.yawRate,Math.max(4,speed))
    const counterSteer=wheelPath+side*.065+demand*.065
    this.steer+=drift*(clamp(counterSteer,-.61,.61)-this.steer)
    this.steer+=catching*(wheelPath-side*(counter?.105:.066)-this.steer)
    // A driver may blip the throttle under braking with the clutch down.
    const blip=input.gas && box.clutch>=.72
    const drive=box.manual ? box.manualForce(dt,u,throttle||blip,this.wheelspin,MASS)
      : box.automaticForce(dt,u,throttle,this.wheelspin,sweep>0 || exit>0,this.pushLoad)
    const autoDrag=!box.manual && !throttle ? Math.min(880,speed*42) : 0
    const drag=(.416*u*u+185+autoDrag+1050*this.skid)*tanh(u*3)
    const load = MASS*GRAVITY + .64*u*u
    const fz = clamp((REAR*load - MASS*this.ax*.49)/L, load*.26, load*.74)
    // Ease pressure near walking pace like a driver feathering the last
    // part of a stop. Limit each axle independently as weight moves forward.
    const feather=.22+.78*speed2/(speed2+12)
    const frontBias=.65+.36*(fz/load-.60)
    const pressure=this.brakePressure*feather
    const request=1.46*load*pressure
    const maxBrake=1.42
    const capacity=friction*maxBrake*(.97-.20*cornering*cornering)
    const park=this.handPressure*(.45+.55*feather)
    const brakeF=Math.max(Math.min(request*frontBias,capacity*fz),
      park*fz*(.98-.52*cornering)*(1-.85*drift))
    // Retain a larger lateral reserve on the lightly loaded rear tires
    // when trail braking. Pulling the handbrake deliberately overrides it.
    const rearCapacity=capacity*(1-.21*cornering*cornering)
    const brakeR=Math.max(Math.min(request*(1-frontBias),rearCapacity*(load-fz)),
      park*(load-fz)*1.34)
    // A spinning rear tire trades forward thrust for slip. Keep the engine
    // on power without accelerating as quickly as a straight-line launch.
    const driveLimit=1.16*(load-fz)*((.81-.58*cornering)*(1-this.wheelspin)+.62*this.wheelspin)
    const powerLoss=drive*u>=0 ? 1-.38*this.damage : 1
    const fxR=clamp(drive,-driveLimit,driveLimit)*powerLoss*(1-Math.max(this.brakePressure,this.handPressure))
    this.driveForce=throttle ? fxR : 0
    const reserve=(force,weight)=>Math.sqrt(Math.max(0,1-(force/(maxBrake*weight))**2))
    // Slip at each axle, projected into the steered wheel frame.
    const a = this.steer, ca = cos(a), sa = sin(a)
    const vf = v + FRONT*this.yawRate
    const slipF = atan2(vf*ca-u*sa,Math.max(2.8,abs(u*ca+vf*sa)))
    const slipR = atan2(v-REAR*this.yawRate,Math.max(2.8,speed))
    const fyF = -friction*tanh(14*slipF)*1.12*fz*reserve(brakeF,fz)*(1-.10*overload)
    const rearSlide=clamp((abs(slipR)-.06)/.18,0,1)
    const rearGrip=(1-.32*this.handPressure)*(1-drift*rearSlide*(.22+.12*this.wheelspin))*(1-.16*overload)
    const fyR = -friction*tanh(17*slipR)*1.16*(load-fz)*reserve(fxR-brakeR,load-fz)*rearGrip
    const lateral = fyF*ca
    // Brake along the direction of travel. A turned front wheel must not
    // push the car sideways or reverse its velocity in the last braking step.
    // More energy is scrubbed off once the locked rear wheels are
    // sliding sideways at highway speed.
    const decel=(brakeF+brakeR)/MASS+fast*this.handPressure*rearSlide*3.2
    const lon = (fxR-fyF*sa-drag)/MASS, lat = (lateral+fyR)/MASS
    // Stability assist opposes excess rotation and steers back into a slide.
    // Leave more yaw authority to the driver during intentional handbrake turns.
    const slipLimit=.055-.03*this.brakePressure+.048*overload
    const excess=sideSlip-clamp(sideSlip,-slipLimit,slipLimit)
    const correction=sign(u)*excess*clamp(speed/10,0,1)
    const assist=hand?5:12
    const unwind=!turn && !hand ? this.skid*sideSlip*2.7 : 0
    const desired=requestedYaw+(hand?2.2:braking?6:3.8)*correction+unwind
    const tireYaw=(FRONT*lateral-REAR*fyR)/2330
    const limit=hand ? 2.05*cornerLimit/Math.max(9,Math.sqrt(speed2)) :
      Math.min(1.09,speed/radius,(1.14+.17*overload)*cornerLimit/Math.max(9,Math.sqrt(speed2)))
    let yawAccel=tireYaw+assist*(desired-this.yawRate)
    if(drift>0){
      // Yaw relative to the actual velocity vector determines drift angle.
      // Feed back that error as a bounded stabilizing moment, leaving
      // lateral acceleration and the corner radius to the tire forces.
      const courseRate=(u*lat-v*lon)/Math.max(36,speed2)
      const into=side*demand
      const rearTorque=clamp(fxR/(load-fz),0,1)
      const breakaway=.19+.065*(this.wet||0)*this.handPressure+.12*into+.18*this.handPressure+.30*rearTorque
      const normalAngle=breakaway*clamp(1.25-speed/60,.57,1.06)*(1-catching)
      const loadedAngle=.98+.065*clamp((travel-38)/16,0,1)
      const angle=side*(normalAngle+(loadedAngle-normalAngle)*sweep)
      const driftYaw=courseRate+clamp((angle+sideSlip)*(2.9+fast+2*catching),-1.3,1.3)
      const driftAccel=tireYaw*(1-.68*fast)+clamp((driftYaw-this.yawRate)*(9+4*fast),-9,9)
      yawAccel+=(driftAccel-yawAccel)*drift
      // Keep the yaw damper active as rear grip returns. Otherwise front
      // tire torque can carry the nose past the driver's intended exit.
      const align=courseRate+clamp(sideSlip*(counter?7:5),-1.2,1.2)
      yawAccel+=((counter?17:12)*(align-this.yawRate)-yawAccel)*catching*(1-sweep)
      yawAccel+=((driftYaw-this.yawRate)*8-yawAccel)*sweep
    }
    // Only allow extra rotation back toward the travel vector. Without
    // it the normal high-speed cornering cap also blocks countersteer.
    const catchLimit=catching*clamp(abs(sideSlip)*8,0,1)*1.28
    const yawLimit=limit+(1.62-.61*fast-limit)*drift+.25*sweep+.48*exit
    // On release let the tires catch up to the nose. Near a perpendicular
    // street, help a centered steering wheel settle parallel to that road.
    const street=Math.round(this.yaw/(Math.PI/2))
    const error=street*Math.PI/2-this.yaw
    const across=street%2 ? this.z : this.x
    const settle=exit && !turn && abs(across-grid(across))<CURB && abs(error)<.30
    const exitYaw=settle ? error*6 : 0
    yawAccel+=(14*(exitYaw-this.yawRate)-yawAccel)*exit
    const maxAccel=exit ? 8 : 4.2
    if(sweep || exit)yawAccel=clamp(yawAccel,-maxAccel,maxAccel)
    this.yawRate=clamp(this.yawRate+dt*yawAccel,
      -Math.max(yawLimit,sideSlip<0?catchLimit:0),Math.max(yawLimit,sideSlip>0?catchLimit:0))
    this.ay += (lat-this.ay)*dt*7
    const initialU=u
    u += dt*lon
    v += dt*lat
    if(decel>0){
      const keep=Math.max(0,1-decel*dt/Math.max(.001,hypot(u,v)))
      u*=keep
      v*=keep
    }
    const rest=decel>0 ? .006 : !box.running && drive ? .032 : .12
    const pulling=box.running && (box.manual ? drive*u>0 || (!u && drive) : throttle)
    if(speed < rest && !pulling) u = 0
    if(hypot(u,v)<rest && !pulling) {
      u=v=this.yawRate=0
    }
    // Actual longitudinal acceleration drives load transfer and a damped
    // chassis pitch. Keep the pitch independent of the rendering frame rate.
    const acceleration=(u-initialU)/dt
    this.ax+=(acceleration-this.ax)*(1-Math.exp(-dt*10))
    const pitchTarget=clamp(acceleration*.0027,-.046,.026)
    this.pitchRate+=dt*(180*(pitchTarget-this.pitch)-20*this.pitchRate)
    this.pitch+=dt*this.pitchRate
    // Street driving assist: a sustained turn at speed bends the trajectory
    // and the chassis together without adding speed or building up sideslip.
    // Fade the assist out on key release, during slides and near parking speed.
    const turnBoost=clamp(.70-cornerLimit/Math.max(speed,1),0,.43)
    const grip=clamp(1-abs(excess)*5,0,1)
    const extra=turnBoost*demand*abs(demand)*sign(u)*grip*(hand ? .35 : 1)*(1-drift)*(1-catching)*dt
    // Extend the street steering assist to a locked rear axle. Rotate
    // velocity and body together, preserving speed and the slide angle.
    const arc=side*sweep*abs(demand)*this.handPressure*clamp(45/Math.max(travel,1),1.08,1.18)
    const slew=arc ? 2.4 : 7
    this.arcRate+=clamp(arc-this.arcRate,-slew*dt,slew*dt)
    const heading=this.yaw+(1-exit)*extra+this.arcRate*dt
    // While braking, help the tires regain lateral grip before coming to rest.
    // Correct only excess slip, leaving the ordinary slip angle of a turn.
    const straighten=sideSlip*(1-Math.exp(-dt*6.4))*exit*clamp((.72-this.exitTime)/.085,0,1)
    const path=heading-sign(u)*excess*(1-Math.exp(-dt*20*this.brakePressure*(1-drift)))*(1-exit)-straighten
    this.vx = u*sin(path) + v*cos(path)
    this.vz = -u*cos(path) + v*sin(path)
    this.forward = u
    this.speed = hypot(u,v)
    const rotation=heading-this.yaw+this.yawRate*dt
    if(this.handTurnTime)this.turnAngle+=rotation
    this.yaw = wrap(this.yaw+rotation)
    this.driftAngle=this.speed>3 && u>0 ? wrap(this.yaw-atan2(this.vx,-this.vz)) : 0
    this.rearSlip=abs(slipR)
    const scrub=clamp((Math.max(abs(slipF)*.84,this.rearSlip)-.066)/.075,0,1)
    const skidTarget=scrub*clamp((speed-16)/10,0,1)*(1-drift)
    this.skid+=(skidTarget-this.skid)*(1-Math.exp(-dt*(skidTarget>this.skid?11:6)))
    this.slip = clamp((Math.max(abs(slipF)*.78,this.rearSlip)-.12)*3.6,0,1)*clamp(this.speed/6,0,1)
    this.x += this.vx*dt
    this.z += this.vz*dt
    this.hit *= Math.exp(-dt*11)
    if(this.collision)this.collision.age+=dt
    this.collideBlocks()
    this.distance += this.speed*dt
  }

  impact(nx,nz,depth,other=null,d=0) {
    this.x += nx*depth
    this.z += nz*depth
    const normal=this.vx*nx+this.vz*nz
    const otherNormal=other ? other.vx*nx+other.vz*nz : 0
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    const right=nx*c+nz*s,back=nz*c-nx*s
    // Contact point velocities include the rotation of both bodies.
    const rx=other ? this.x+d*s-.96*nx-other.x : 0
    const rz=other ? this.z-d*c-.96*nz-other.z : 0
    const arm=rx*nz-rz*nx
    const closing=otherNormal-normal+(other ? arm*(other.spin||0)-d*right*this.yawRate : 0)
    if(closing<=0)return
    this.hit=Math.max(this.hit,closing)
    // Off-center hits spend some of the available energy on rotation.
    const dynamic=other && (closing>3 || other.sliding)
    const mass=other ? 1/(1/MASS+1/TRAFFIC_MASS+arm*arm/TRAFFIC_INERTIA+(d*right)**2/2330) : MASS
    const restitution=dynamic ? .09 : 0
    const loss=.5*mass*closing*closing*(1-restitution**2)
    const energy=Math.max(0,loss*(other ? .5 : 1)-1500)
    if(energy>0){
      const strength=1-Math.exp(-Math.sqrt(energy/245000))
      const x=-right*.96,z=-d-back*.96
      if(this.damageEnabled){
        recordDent(this,x,z,right,back,energy)
        if(other)trafficDent(other,rx,rz,-nx,-nz,energy)
      }
      if(!this.collision || strength>this.collision.strength*Math.exp(-8*this.collision.age)){
        this.collision={age:0,strength,right,back,x,z,energy}
      }
    }
    if(closing>3){
      this.drift=this.driftSide=this.driftHold=this.wheelspin=this.driftAngle=0
      this.handTurnTime=this.sweep=this.arcRate=this.exitGrip=0
    }
    if(dynamic){
      const j=(1+restitution)*mass*closing
      // Tangential tire/body friction also spins a car during a sideswipe.
      const tangent=(other.vz-this.vz)*nx-(other.vx-this.vx)*nz
      const drag=clamp(tangent*mass*.35,-.18*j,.18*j)
      const ix=nx*j-nz*drag, iz=nz*j+nx*drag
      trafficImpulse(other,-ix,-iz,rx,rz)
      this.vx+=ix/MASS
      this.vz+=iz/MASS
      this.yawRate=clamp(this.yawRate+((d*s-.96*nx)*iz+(d*c+.96*nz)*ix)/2330,-1.65,1.65)
      this.speed=Math.hypot(this.vx,this.vz)
      this.forward=this.vx*s-this.vz*c
      return
    }
    // At parking speed the other driver holds the brakes.
    if(otherNormal>0){
      other.v=other.vx=other.vz=0
      other.pushX=other.pushZ=0
      other.wait=.65
    }
    let impulse=Math.max(0,Math.min(0,otherNormal)-normal)
    // At walking speed, share the normal impulse after the tires break
    // static friction. Only sustained drive into the obstacle can push it.
    const thrust=this.driveForce*back
    if(other && this.speed<4 && closing<1.4 && normal<0 && thrust>800 && Math.abs(other.v)<.35){
      this.pushing=true
      other.wait=.65
      if(this.pushLoad>.7 && thrust>TRAFFIC_MASS*2.9){
        const transfer=impulse*MASS/(MASS+TRAFFIC_MASS)
        impulse-=transfer
        other.pushX=(other.pushX||0)-nx*transfer
        other.pushZ=(other.pushZ||0)-nz*transfer
        other.vx-=nx*transfer
        other.vz-=nz*transfer
      }
    }
    const tangent=-this.vx*nz+this.vz*nx
    const friction=clamp(tangent,-.22*impulse,.22*impulse)
    this.vx+=nx*impulse+nz*friction
    this.vz+=nz*impulse-nx*friction
    this.yawRate*=Math.exp(-.35*closing)
    // An off-centre strike produces a small yaw impulse. Bound rotation
    // so a scrape cannot turn into a spin as the tires regain contact.
    this.yawRate+=clamp(d*right*impulse*MASS/2330,-.32,.32)
    this.speed=Math.hypot(this.vx,this.vz)
    this.forward=this.vx*Math.sin(this.yaw)-this.vz*Math.cos(this.yaw)
    if(this.speed<.12 && !this.pushing)this.vx=this.vz=this.speed=this.forward=this.yawRate=0
  }
  collideBlocks() {
    // Three overlapping circles approximate the chassis against raised sidewalk edges.
    for (const d of [-1.32,0,1.32]) {
      const x=this.x+d*Math.sin(this.yaw), z=this.z-d*Math.cos(this.yaw)
      const u=x-grid(x), v=z-grid(z)
      const dx=Math.max(0,CURB-Math.abs(u)), dz=Math.max(0,CURB-Math.abs(v))
      const dist=Math.hypot(dx,dz)
      if(dist>0 && dist<.965) this.impact(-Math.sign(u)*dx/dist,-Math.sign(v)*dz/dist,.965-dist,null,d)
    }
  }
  collideTraffic(other) {
    if(Math.abs(this.x-other.x)>5 || Math.abs(this.z-other.z)>5) return
    const s=Math.sin(this.yaw), c=Math.cos(this.yaw)
    other.yaw??=Math.atan2(other.dx||0,-(other.dz??-1))
    const a=Math.sin(other.yaw),b=Math.cos(other.yaw)
    for(const d of [-1.32,0,1.32]) {
      const wx=this.x+d*s-other.x, wz=this.z-d*c-other.z
      const x=wx*b+wz*a,z=wz*b-wx*a
      const dx=x-clamp(x,-.94,.94), dz=z-clamp(z,-2.21,2.21)
      const len=Math.hypot(dx,dz)
      if(len>=.96)continue
      if(len>0)this.impact((dx*b-dz*a)/len,(dx*a+dz*b)/len,.96-len,other,d)
      else if(.94-Math.abs(x)<2.21-Math.abs(z)){
        const side=Math.sign(x)||1
        this.impact(side*b,side*a,.94-Math.abs(x)+.96,other,d)
      }else{
        const end=Math.sign(z)||1
        this.impact(-end*a,end*b,2.21-Math.abs(z)+.96,other,d)
      }
    }
  }
}

// Skidding traffic remains a free body until the tires dissipate the
// impact. Its lane controller must not overwrite velocity every frame.
export function slideTraffic(t,dt,cars,damageEnabled){
  t.x+=t.vx*dt
  t.z+=t.vz*dt
  t.yaw=wrap(t.yaw+t.spin*dt)
  const s=Math.sin(t.yaw),c=Math.cos(t.yaw)
  const speed=Math.hypot(t.vx,t.vz)
  const lateral=Math.abs(t.vx*c+t.vz*s)
  const keep=Math.max(0,1-dt*(5.4+3*lateral/Math.max(speed,.01))/Math.max(speed,.01))
  t.vx*=keep;t.vz*=keep
  t.spin-=clamp(t.spin,-dt*(1.4+Math.abs(t.spin)*.64),dt*(1.4+Math.abs(t.spin)*.64))
  // Resolve the same raised sidewalks as the player, including torque
  // when a spinning corner strikes the curb.
  for(const d of [-1.27,0,1.27]){
    const x=t.x+d*s,z=t.z-d*c
    const u=x-grid(x),v=z-grid(z)
    const dx=Math.max(0,CURB-Math.abs(u)),dz=Math.max(0,CURB-Math.abs(v))
    const dist=Math.hypot(dx,dz)
    if(dist>=.94 || dist===0)continue
    const nx=-Math.sign(u)*dx/dist,nz=-Math.sign(v)*dz/dist
    t.x+=nx*(.94-dist);t.z+=nz*(.94-dist)
    const rx=d*s-.94*nx,rz=-d*c-.94*nz
    const arm=rx*nz-rz*nx
    const closing=-(t.vx*nx+t.vz*nz+t.spin*arm)
    if(closing<=0)continue
    const j=closing/(1/TRAFFIC_MASS+arm*arm/TRAFFIC_INERTIA)
    trafficImpulse(t,nx*j,nz*j,rx,rz)
    if(damageEnabled && closing>3)trafficDent(t,rx,rz,nx,nz,j*closing*.5)
  }
  // Project both oriented rectangles onto their four edge normals.
  // Transfer momentum again if the slide reaches another vehicle.
  for(const b of cars){
    if(t===b || Math.abs(t.x-b.x)>5 || Math.abs(t.z-b.z)>5)continue
    const a=Math.sin(b.yaw),k=Math.cos(b.yaw)
    let depth=Infinity,nx,nz
    for(const [x,z] of [[c,s],[-s,c],[k,a],[-a,k]]){
      const delta=(t.x-b.x)*x+(t.z-b.z)*z
      const overlap=.94*(Math.abs(c*x+s*z)+Math.abs(k*x+a*z))+
        2.21*(Math.abs(c*z-s*x)+Math.abs(k*z-a*x))-Math.abs(delta)
      if(overlap<depth){
        depth=overlap;nx=x*Math.sign(delta);nz=z*Math.sign(delta)
      }
    }
    if(depth<=0)continue
    t.x+=nx*depth;t.z+=nz*depth
    const closing=(b.vx-t.vx)*nx+(b.vz-t.vz)*nz
    if(closing<=0)continue
    const rx=(b.x-t.x)*.5,rz=(b.z-t.z)*.5,arm=rx*nz-rz*nx
    const j=closing/(2/TRAFFIC_MASS+2*arm*arm/TRAFFIC_INERTIA)
    trafficImpulse(t,nx*j,nz*j,rx,rz)
    trafficImpulse(b,-nx*j,-nz*j,-rx,-rz)
    if(damageEnabled && closing>3){
      trafficDent(t,rx,rz,nx,nz,j*closing*.25)
      trafficDent(b,-rx,-rz,-nx,-nz,j*closing*.25)
    }
  }
  if(Math.hypot(t.vx,t.vz)<.08 && Math.abs(t.spin)<.04){
    t.sliding=false
    t.spin=t.vx=t.vz=0
    t.displaced=true
    t.disabled=t.damage>.45 || Math.abs(wrap(t.yaw-Math.atan2(t.dx,-t.dz)))>.55
  }
}

// Keep motion imparted by a bumper separate from the AI's cruise speed.
// A car with its brakes on resists sideways motion more than rolling.
export function advanceTraffic(t,dt,cars){
  const speed=Math.hypot(t.pushX,t.pushZ)
  if(speed>0){
    const sideways=Math.abs(t.pushX*t.dz-t.pushZ*t.dx)/speed
    // Grip alternates between sticking and slipping as the braked tires
    // scrub along the road. Rolling resistance rises with push speed.
    t.scrubPhase=((t.scrubPhase||0)+dt*(12+speed*4))%(2*Math.PI)
    const drag=2.95+.64*sideways+1.28*speed+.85*Math.sin(t.scrubPhase)
    const keep=Math.max(0,1-drag*dt/speed)
    t.pushX*=keep
    t.pushZ*=keep
  }
  t.vx=t.v*t.dx+t.pushX
  t.vz=t.v*t.dz+t.pushZ
  let x=t.x+t.vx*dt,z=t.z+t.vz*dt
  if(speed || t.displaced){
    // Ease back into the original lane once the other driver can move.
    const offset=t.lane-(t.x*t.dz-t.z*t.dx)
    const adjust=clamp(offset,-dt*t.v*.32,dt*t.v*.32)
    x+=adjust*t.dz;z-=adjust*t.dx
    const curb=Math.abs(x-grid(x))+t.hw>CURB && Math.abs(z-grid(z))+t.hl>CURB
    const blocked=cars.some(b=>b!==t && Math.abs(x-b.x)<t.hw+b.hw && Math.abs(z-b.z)<t.hl+b.hl)
    if(curb || blocked){
      t.v=t.vx=t.vz=t.pushX=t.pushZ=0
      return
    }
    t.displaced=Math.abs(offset-adjust)>.001 || speed>0
  }
  t.x=x;t.z=z
}
