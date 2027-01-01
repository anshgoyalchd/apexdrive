import * as T from 'three'
import {texture} from '../texture.js'
import {random} from '../physics.js'
import survey from './reconstruction.json' with {type:'json'}
import {local} from './architecture.js'

const cream=0xede8db,glass=0x254455,steel=0x454747
const pot=new T.CylinderGeometry(1,.62,1,9)
const leaves=new T.IcosahedronGeometry(1,0)

// Tour 16. The DSW porch occupies the small southwest return, not the
// centre of the longest wall. The block plaque position is an estimate.
function welfare(layout,kit){
  const {block,part,label,spot}=local(kit,235.83,40.32,-.0706)
  const centre=local(kit,279.5,43.43,-.061)
  const y=survey.roof.B3-.68
  centre.block(cream,0,y,.43,11.18,1.84,.89)
  centre.label('ACADEMIC BLOCK',-.93,y,.9,9.17,1.61,'#2e3437','#ede8dd')
  centre.label('B3',4.61,y,.9,1.86,1.61,'#fff4de','#a03038')

  // Landing, box canopy and door transoms set back under its leading edge.
  block(cream,0,4.33,.15,8.77,4.07,.41)
  block(0xafa698,0,6.02,1.62,8.72,.17,3.36)
  block(cream,0,6.51,1.68,8.96,.93,3.49)
  block(steel,0,7,1.68,9,.1,3.59)
  block(steel,0,6.51,3.45,8.82,.91,.09)
  label('DEPARTMENT OF STUDENTS WELFARE',0,6.51,3.51,8.66,.8,'#2c3132','#eee9dd')
  block(steel,0,5.92,1.85,.58,.08,.58)
  block(0xffe9c3,0,5.86,1.85,.44,.05,.44)
  for(const s of [-1,1]){
    block(cream,4.08*s,4.08,3.07,.55,4.4,.65)
    block(0xc7ab8d,4.08*s,2.6,3.07,.6,.82,.7)
    block(steel,s*3.3,7.14,3.26,.48,.24,.26)
    block(glass,s*2.63,4.49,.39,1.43,.73,.12)
    block(cream,s*2.63,4.49,.46,.052,.74,.058)
    for(const i of [0,1]){
      const u=s*(.41+.83*i)
      block(0x1b3035,u,3.55,.4,.79,2.22,.1)
      block(0x2d4448,u,5.06,.4,.79,.68,.1)
      block(steel,u,3.53,.48,.8,.06,.08)
    }
    block(0xc7c4b7,s*.093,3.53,.54,.045,.47,.075)
  }
  // Thirteen granite treads, tiled parapets and three rows of flower pots.
  const rise=.186,run=.342
  for(let i=0;i<13;i++){
    const d=7.04-i*run,h=rise*(i+1),w=9.55-i*.073
    block(i%2?0xa47e71:0x977367,0,h-rise/2,d/2,w,rise,d)
    block(0xc4a193,0,h-.02,d,w,.043,.048)
    for(const s of [-1,1]){
      const top=rise*(Math.ceil((i+1)/3)*3)+.39
      block(0xbda083,s*4.34,top/2,d-run/2,.37,top,run+.003)
      block(0xe0cdb0,s*4.34,top-.033,d-run/2,.39,.068,run+.008)
    }
    for(const j of [-1,0,1]){
      const u=j*3.94,v=d-run/2
      part(pot,0xa74d34,u,h+.106,v,.132,.212,.132)
      part(leaves,0x41692f,u,h+.26,v,.158,.147,.166)
      for(const s of [-1,1]){
        part(leaves,j?0xf5ecdf:i%3?0xa92237:0xf2dbac,u+.063*s,h+.37+.02*s,v,.092,.083,.115)
      }
    }
  }
  for(let i=-4;i<=4;i++)layout.obstacle(...spot(i,6.56),.49)
  for(const s of [-1,1])for(let i=0;i<6;i++)layout.obstacle(...spot(4.24*s,i+.52),.51)
}

// Sawtooth workshop roof and the counter openings facing the DSW junction.
// Only readable shop names from the rear and left faces of 16 are lettered.
function workshopRow(layout,kit,photos){
  const {spot,block,label,part}=local(kit,202.02,70.95,Math.PI-.028)
  // Intersections of 16b and 16l sign-edge rays with the workshop wall.
  // Some tenants span more than one of the sawtooth roof modules.
  const edges=[-22.26,-18.7,-11.6,-3.3,.7,10.3,18,22.26]
  const names=[null,'Juice Bar & Fruit Shop',null,'HOT & COLD',null,'TRENDING FOOD',null]
  const signKeys=[null,'fresh',null,'cold',null,'trending',null]
  const panel=new T.PlaneGeometry()
  const signs=[null,'#2a1c21',null,'#37383c',null,'#55232a',null]
  block(0xc5cccb,0,3.93,.12,44.7,7.92,.34)
  block(steel,0,3.84,1.59,44.8,.13,3.21)
  block(0x909c9d,0,3.97,1.59,44.84,.075,3.29)
  for(let i=0;i<6;i++){
    const width=7.42
    const u=(i-2.5)*width
    block(0x435153,u,6.08,.31,width-.42,2.66,.22)
    for(let j=-2;j<=2;j++)block(steel,u+1.35*j,6.1,.45,.057,2.67,.093)
    block(steel,u,6.12,.45,width-.43,.083,.092)
    block(0x6197a9,u,7.56,.26,width,.17,.62)
    block(cream,u-width/2,5.93,.27,.42,4.19,.85)
  }
  for(let i=0;i<names.length;i++){
    const width=edges[i+1]-edges[i],u=edges[i]+width/2
    block(0x393432,u,1.42,.43,width-.12,2.77,.25)
    block(0x252225,u,3.19,.57,width-.04,.94,.65)
    const sign=photos?.counters?.[signKeys[i]]?.sign
    if(sign)part(panel,sign,u,3.19,.93,width-.19,.87,1)
    else if(names[i])label(names[i],u,3.19,.93,width-.19,.81,i===3?'#cee9f3':'#ffcc6e',signs[i])
    else for(const s of [-1,1])block(s<0?0x78503e:0x482726,u+s*width*.24,3.19,.93,width*.46,.74,.06)
    block(0x95806a,u-.65,.49,1.09,width-1.92,.98,1.32)
    block(0xc9c2ae,u-.65,1.01,1.15,width-1.79,.09,1.44)
    block(0xc8b5a1,u+width/2-1,1.19,.55,1.18,2.38,.14)
    const bays=Math.max(1,Math.round((width-2)/1.04)),step=(width-2)/bays
    for(let j=0;j<bays;j++){
      const x=u-.65+(j-(bays-1)/2)*step
      block(j%2?0xb98d5d:0xc5b292,x,1.97,.61,step-.08,.85,.06)
      block(0x97523f,x,2.25,.65,step-.08,.15,.06)
    }
    block(cream,u-width/2,1.92,2.65,.34,3.85,.42)
    block(0xffd59a,u,3.74,1.85,2.72,.08,.18)
    layout.obstacle(...spot(u-width/2,2.65),.22)
    for(let j=.75;j<width-1.1;j+=.94)layout.obstacle(...spot(edges[i]+j,1.21),.55)
  }
  for(const u of [-21.75,-8.17,6.84]){
    block(u<0?0x256658:0x20578a,u,.46,2.63,.53,.91,.59)
    block(0x193e3b,u,.96,2.63,.57,.15,.61)
    layout.obstacle(...spot(u,2.63),.34)
  }
}

// Tour 30. The baskets sit in the eastern part of the field tagged as a
// baseball ground, directly across the approach from the C1 water tower.
function basketball(layout,kit){
  const {part,block,spot}=local(kit,282,120,-.05)
  const paint=texture(576,1088,c=>{
    c.scale(32,32)
    c.translate(9,17)
    c.fillStyle='#b36760'
    c.fillRect(-9,-17,18,34)
    c.fillStyle='#7195a1'
    c.fillRect(-7.5,-14,15,28)
    c.lineWidth=.088
    c.strokeStyle='#f4e9d9'
    c.strokeRect(-7.5,-14,15,28)
    c.fillStyle='#b26458'
    for(let i=0;i<2;i++){
      c.rotate(Math.PI)
      c.fillRect(-2.45,8.2,4.9,5.8)
      c.strokeRect(-2.45,8.2,4.9,5.8)
      c.beginPath();c.arc(0,8.2,1.8,0,2*Math.PI);c.fill();c.stroke()
      c.beginPath();c.moveTo(-6.75,14)
      c.arc(0,12.425,6.75,Math.PI,2*Math.PI)
      c.lineTo(6.75,14);c.stroke()
    }
    c.beginPath();c.arc(0,0,1.83,0,2*Math.PI);c.fill();c.stroke()
    c.beginPath();c.moveTo(-7.5,0);c.lineTo(7.5,0);c.stroke()
    const rand=random(30)
    for(let k=0;k<28000;k++){
      c.fillStyle=k%2?'#392c2517':'#f6e1d51e'
      c.fillRect(rand()*18-9,rand()*34-17,.13*rand(),.14*rand())
    }
  })
  part(new T.PlaneGeometry(18,34).rotateX(-Math.PI/2),new T.MeshLambertMaterial({map:paint}),0,.039,0,1,1,1)
  const rim=new T.TorusGeometry(.225,.022,5,16).rotateX(Math.PI/2)
  for(const s of [-1,1]){
    block(0x1d4a84,0,.38,s*15.64,1.31,.76,1.87)
    block(0x2260a2,0,1.03,s*15.53,.73,.61,1.14)
    block(cream,0,2.33,s*15.66,.22,2.11,.25)
    block(cream,0,3.32,s*14.2,.19,.19,3.04)
    for(const j of [-1,1]){
      block(0xc5d8df,j*.88,3.48,s*12.8,.069,1.1,.079)
      block(0xc5d8df,0,3.48+j*.53,s*12.8,1.82,.069,.079)
      block(cream,j*.31,3.31,s*12.78,.046,.51,.05)
      block(cream,0,3.31+j*.25,s*12.78,.65,.047,.05)
    }
    part(rim,0xad3523,0,3.05,s*12.48,1,1,1)
    for(let i=0;i<12;i++)block(cream,.193*Math.cos(i*Math.PI/6),2.89,s*12.48+.193*Math.sin(i*Math.PI/6),.012,.314,.012)
    layout.obstacle(...spot(0,s*15.64),1.03)
  }
}

export function centralDetails(layout,kit,photos){
  welfare(layout,kit)
  workshopRow(layout,kit,photos)
  basketball(layout,kit)
}
