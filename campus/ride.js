import {clamp} from '../physics.js'
import {approach,passageGuide,resolvePassage,wheelPose} from './passage.js'

const change=(from,to,rate,dt)=>from+(to-from)*(1-Math.exp(-rate*dt))
const ratios=[0,535,388,321,275,235,198]
const up=[0,11.4,15.3,18,20,21.7,Infinity]
export const CAMPUS_KMH=80
const limit=CAMPUS_KMH/3.6
export function rider(spawn){
  return {...spawn,y:0,pitch:0,rearHeight:0,passage:false,speed:0,distance:0,rpm:1300,gear:1,steer:0,lean:0,brake:0,back:0,bump:0,spin:0,rearSpin:0,
    course:spawn.yaw,drift:0,driftAngle:0,vx:0,vz:0,asphalt:true,
    box:{gear:1,rpm:1300,shift:0,pending:null,running:true,manual:false,grind:0,knock:0,lug:0,phase:0},
    pushLoad:0,pushPhase:0,wheelspin:0,rearSlip:0,slip:0,skid:0,handPressure:0,hit:0}
}
// Fixed 120 Hz simulation. Course follows momentum, yaw follows the bike.
// Rear-wheel braking allows the rear to step out without instantly rotating
// the velocity vector. The two realign as the rear tyre regains grip.
export function stepBike(p,layout,input,dt){
  const v=Math.abs(p.speed),b=p.box
  const guide=p.passage?passageGuide(p):null
  const entry=!guide&&approach(p.x,p.z)
  const grade=guide||entry?2:layout.surface(p.x,p.z)
  p.loose=grade===0
  p.asphalt=grade===2
  const grip=[4.5,7.3,10.6][grade]*(1-.26*(p.wet||0))
  const slide=!guide&&!entry&&input.stop&&input.turn&&!input.brake&&p.asphalt&&p.speed>(p.drift>.25?4:6.2)
  p.drift=change(p.drift,slide?1:0,slide?4.5:5.7,dt)
  const assist=guide&&!input.turn&&p.speed>=0
  const steer=assist?clamp(guide.curve/.337,-1,1):input.turn
  p.steer=change(p.steer,steer,guide?14:input.turn?6.1:9,dt)
  const braking=input.brake||(input.stop&&!slide)
  const brakeTarget=braking?1:slide?(input.gas?.12:.29):0
  p.brake=change(p.brake,brakeTarget,braking?9:16,dt)
  p.back=input.brake&&!input.gas&&!input.stop&&p.speed<.08?p.back+dt:0
  const lateral=grip*Math.sqrt(1-.7*p.brake**2)
  const curve=Math.min(.337,lateral/Math.max(.1,v*v))
  const yawRate=(assist?clamp(guide.curve,-curve,curve):curve*p.steer)*p.speed
  p.lean=change(p.lean,Math.atan2(yawRate*p.speed,9.81)*(1-.32*p.drift),8.8,dt)
  p.course+=yawRate*dt
  const slipTarget=p.steer*p.drift*clamp((p.speed-3)/6,0,1)*(.49+.17*v/limit+.09*(p.wet||0))
  p.driftAngle=change(p.driftAngle,slipTarget,slide?6.4:5.1*(1-.26*(p.wet||0)),dt)
  p.yaw=p.course+p.driftAngle
  const accel=input.gas&&!braking&&p.speed>=0
  const drag=.28+.0028*v*v+(grade===0?2.15*Math.tanh(v*.17):grade===1?.65*Math.tanh(v*.16):0)
  // Roll off torque near the governor and bleed speed under lateral scrub.
  const torque=Math.min(grip*(grade===0?.55:.81),7.8-b.gear*.42)
  const maxSpeed=guide?guide.maxSpeed:entry?8.5:limit
  const gravity=9.81*Math.sin(p.pitch)
  const drive=accel&&!b.shift?Math.max(0,Math.min(torque,drag+gravity+.4+3*(maxSpeed-v))):0
  const scrub=Math.abs(Math.sin(p.driftAngle))
  const force=drag+(accel?0:Math.min(.9,v*.09))+p.brake*grip*(braking&&input.stop?1.1:.98)+scrub*v*.64
  if(p.back>.46)p.speed=Math.max(-1.75,p.speed-2.2*dt)
  else if(p.speed<0)p.speed=Math.min(0,p.speed+dt*(input.gas?6:3))
  else{
    // Hold a stopped bike on the ramps. Engine braking also checks the
    // descent before the tight turn onto the north landing.
    const slope=p.speed>.01||accel?gravity:0
    const governor=guide||entry?clamp((v-maxSpeed)*8,0,14):0
    p.speed=clamp(p.speed+(drive-force-slope-governor)*dt,0,limit)
  }
  p.vx=Math.sin(p.course)*p.speed;p.vz=-Math.cos(p.course)*p.speed
  // A damped pitch mode for fork compression, independent of ramp grade.
  const targetPitch=clamp((Math.abs(p.speed)-v)/dt*.005,-.061,.035)
  p.forkRate=(p.forkRate||0)+dt*(185*(targetPitch-(p.dive||0))-21*(p.forkRate||0))
  p.dive=(p.dive||0)+p.forkRate*dt
  p.x+=p.vx*dt;p.z+=p.vz*dt
  const d=p.speed*dt
  p.distance+=Math.abs(d);p.spin-=d/.324
  p.rearSpin-=d/.324*(1+p.drift*(accel?.4:-.78))
  p.bump=Math.max(0,p.bump-2.5*dt)
  if(!resolvePassage(p))layout.resolve(p)
  p.vx=Math.sin(p.course)*p.speed;p.vz=-Math.cos(p.course)*p.speed
  wheelPose(p)
  if(!p.speed){
    p.vx=p.vz=0
    p.course=p.yaw;p.driftAngle=p.drift=0
  }
  p.hit=p.bump*3.5
  p.rearSlip=Math.abs(p.driftAngle)
  p.wheelspin=accel?p.drift*.62:0
  p.skid=p.asphalt&&p.speed>3?Math.max(input.stop?p.brake*.42:0,Math.min(.82,p.rearSlip*1.38)):0
  b.shift=Math.max(0,b.shift-dt)
  if(!b.shift){
    if(p.speed>up[b.gear]){b.gear++;b.shift=.105}
    else if(b.gear>1&&p.speed<up[b.gear-1]-2.1){b.gear--;b.shift=.099}
  }
  const target=Math.max(accel?2450:1300,Math.max(0,p.speed)*ratios[b.gear])*(1+p.wheelspin*.43)
  p.rpm=b.rpm=change(p.rpm,Math.min(target,7880),14,dt)
  p.gear=p.speed<0?-1:b.gear
}
