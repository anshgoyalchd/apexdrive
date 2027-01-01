import {district} from './city.js'
import {BLOCK as S,grid} from './physics.js'
export const el=id=>document.getElementById(id)
const dial=el('dial').getContext('2d'),map=el('map').getContext('2d')
const orange='#ff782f'
function arc(ctx,x,y,r,a,b,col,w){
  ctx.beginPath();ctx.lineWidth=w;ctx.strokeStyle=col;ctx.arc(x,y,r,a,b);ctx.stroke()
}
let lastTicks=-1,lastMap=-Infinity,lastTarget
function drawDial(ticks){
  if(ticks===lastTicks)return
  lastTicks=ticks
  const ctx=dial
  ctx.clearRect(0,0,600,500)
  ctx.save();ctx.translate(300,280)
  const fade=ctx.createRadialGradient(0,0,30,0,0,267)
  fade.addColorStop(0,'#131a264d');fade.addColorStop(.76,'#14192447');fade.addColorStop(1,'#14192400')
  ctx.fillStyle=fade;ctx.fillRect(-270,-270,540,490)
  const angle=n=>Math.PI*(.78+n*.18)
  arc(ctx,0,0,239,angle(0),angle(8),'#ffffff66',3)
  for(let i=0;i<80;i++){
    const a=angle(i/10)
    arc(ctx,0,0,253,a,a+.047,i<ticks?orange:i>=66?'#ff4828':'#ffffff8a',16)
  }
  ctx.textAlign='center';ctx.textBaseline='middle'
  for(let i=0;i<=40;i++){
    const a=angle(i/5),major=i%5===0
    const color=i>=34?'#ff6336':'#fff'
    ctx.strokeStyle=color;ctx.lineWidth=major?5:2
    const point=r=>[Math.cos(a)*r,Math.sin(a)*r]
    ctx.beginPath();ctx.moveTo(...point(237));ctx.lineTo(...point(major?213:225));ctx.stroke()
    if(major){
      ctx.fillStyle=color;ctx.font='italic 700 26px Arial'
      ctx.fillText(i/5,...point(189))
    }
  }
  ctx.restore()
}
export function tachometer(p,gears=5){
  drawDial(Math.ceil(p.rpm/100))
  const box=p.box
  const label=g=>g<0?'R':g||'N'
  el('gear').textContent=label(p.gear)
  const shifting=box.pending!==null
  const up=p.gear>0 && p.gear<5 && p.rpm>6700 && box.clutch<.4
  const down=box.running && p.gear>1 && p.rpm<1550 && box.clutch<.4
  el('shiftCue').textContent=!box.manual?gears+' AT':shifting?'→ '+label(box.pending):
    up?'↑ '+(p.gear+1):down?'↓ '+(p.gear-1):'5 MT'
  el('shiftCue').classList.toggle('highlight',box.manual && (up||down||shifting))
  el('revs').textContent=Math.round(p.rpm/10)*10+' RPM'
  el('revs').classList.toggle('highlight',p.rpm>6700)
  if(box.manual){
    const gauge=el('clutchGauge')
    gauge.querySelector('i').style.transform='scaleX('+box.clutch+')'
    const match=box.clutch>.6 && (p.gear || shifting) && p.speed>4
    gauge.querySelector('span').textContent=match?'MATCH '+Math.round(box.matchRPM(p.forward)/10)*10:'CLUTCH'
    el('first').hidden=el('gas').hidden=!!p.gear || shifting
    el('launch').hidden=!p.gear && !shifting
    el('touchTip').textContent=p.gear || shifting ? 'Press GAS and release CLUTCH' : 'Hold CLUTCH and tap 1'
  }
  el('shifter').hidden=!box.manual || box.clutch<.9
  el('starter').hidden=box.running
  el('tips').hidden=!box.running
  el('speed').textContent=String(Math.round(p.speed*3.6)).padStart(3,'0')
  el('distance').textContent=(p.distance/1000).toFixed(2)+' KM'
}
const avenues=['Sunset Blvd','Ocean Drive','Vista Ave','Palm Avenue','Grand Blvd','Bay Street','Harbor Way']
const streets=['Main Street','West 8th St','Marina Blvd','Coral Street','Hill Street','Silver Ave','Pacific Ave']
function minimap(p,traffic,target){
  const ctx=map
  ctx.clearRect(0,0,480,480)
  ctx.save();ctx.translate(240,240)
  ctx.rotate(-p.yaw)
  const x=grid(p.x)/S,z=grid(p.z)/S,scale=1.46
  ctx.save();ctx.scale(scale,scale);ctx.translate(-p.x,-p.z)
  for(let i=x-3;i<=x+2;i++)for(let j=z-3;j<=z+2;j++){
    ctx.fillStyle=district(i,j)==='park'?'#39544f':'#212c38'
    ctx.fillRect(i*S+7,j*S+7,S-14,S-14)
    ctx.strokeStyle='#ffffff12';ctx.lineWidth=2
    ctx.strokeRect(i*S+16,j*S+16,S-32,S-32)
    ctx.fillStyle='#7e8894'
    ctx.fillRect(i*S-7,j*S-7,S,14);ctx.fillRect(i*S-7,j*S-7,14,S)
  }
  for(const t of traffic){ctx.fillStyle='#fff';ctx.fillRect(t.x-2,t.z-2,4,4)}
  ctx.restore()
  if(target){
    const dx=target.x-p.x,dz=target.z-p.z
    const f=Math.min(scale,201/Math.max(1,Math.hypot(dx,dz)))
    arc(ctx,dx*f,dz*f,12,0,6.29,orange,9)
    arc(ctx,dx*f,dz*f,6,0,6.29,'white',7)
  }
  ctx.fillStyle='#111b28';ctx.beginPath();ctx.arc(0,-211,23,0,6.29);ctx.fill()
  ctx.translate(0,-211);ctx.rotate(p.yaw)
  ctx.fillStyle='white';ctx.font='bold 28px Arial';ctx.textAlign='center';ctx.fillText('N',0,10)
  ctx.restore()
  ctx.save();ctx.translate(240,240)
  ctx.fillStyle=orange;ctx.lineWidth=5;ctx.strokeStyle='#fff';ctx.lineJoin='round'
  ctx.shadowBlur=13;ctx.shadowColor='#000';ctx.beginPath();ctx.moveTo(0,-34);ctx.lineTo(23,25);ctx.lineTo(0,15);ctx.lineTo(-23,25);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()
  el('street').textContent=Math.abs(p.x-grid(p.x))<Math.abs(p.z-grid(p.z))?avenues[Math.abs(x)%7]:streets[Math.abs(z)%7]
}
export function drawHUD(p,cars,target,time){
  tachometer(p)
  if(time<lastMap || time-lastMap>=.05 || target!==lastTarget){
    minimap(p,cars,target)
    lastMap=time
    lastTarget=target
  }
  el('rear').hidden=p.gear>=0
  el('damage').hidden=p.damage<.005
  if(!el('damage').hidden)el('condition').textContent='DAMAGE '+Math.round(p.damage*100)+'%'
  const angle=Math.round(Math.abs(p.driftAngle)*180/Math.PI)
  el('drift').hidden=p.drift<.12 || angle<7 || p.speed<5
  if(!el('drift').hidden){
    el('angle').textContent=angle+'°'
    el('sweep').hidden=!p.sweep
    if(p.sweep)el('rotation').textContent=Math.round(Math.abs(p.turnAngle)*180/Math.PI)+'°'
  }
}
let timer
export function toast(message){
  clearTimeout(timer)
  el('toast').textContent=message
  timer=setTimeout(()=>el('toast').textContent='',1700)
}
