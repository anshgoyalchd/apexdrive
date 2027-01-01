import {random} from '../physics.js'
import {zones,feature,lots,bays,contains,field,fountain,central,bGarden,dGarden,world,promenade} from './sites.js'
import survey from './reconstruction.json' with {type:'json'}
import {CylinderGeometry} from 'three'
import {insidePractice,nearest} from './layout.js'
const axle=new CylinderGeometry(1,1,1,12)

// First stall centre, row bearing in degrees, reverse parking, observed
// roof colours. Each run is read along the row's local +X axis. Stations
// and offsets are documented in survey/shops.md. Dots leave empty spaces.
const parkingRows={
  // 0f, visitor parking facing the administration building
  1273070040:[
    [559,-150,84,false,'wwsww.wdwwsww.w'],
    [571,-148,84,true, 'wswwwddwwswwwwdsw'],
    [577,-147,84,false,'wswdswwswdw.wwsww'],
    [589,-151,84,true, 'wwswdwwws.wwdww'],
    [595,-153,84,false,'wws.wwdw.swwsw']
  ],
  // 1l, double row visible across the tree-lined central passage
  1590616679:[
    [346,62,89,true, 'wwwswwdswwdwsww'],
    [352,62,89,false,'wdswswdw.swssww']
  ],
  // 2f, red D8 frontage. The paired rows sit either side of the median.
  1590616707:[
    [-159,-371,5,true, 'wwwwww.wwww'],
    [-159,-381,5,false,'wwsddddddww'],
    [-159,-387,5,true, '.d.wws'],
    [-159,-396,5,false,'wswdww'],
    [-159,-402,5,true, '.w.d'],
    [-159,-415,5,false,'mmmmmmm.mm.mmmm']
  ],
  // 2d, car groups and two-wheeler ranks by the planted verge
  1590616720:[
    [-84,-334,88,true, 'www.w.w'],
    [-72.5,-333,88,false,'d...wwwd'],
    [-59,-333,88,true, 'wwd'],
    [-85,-282,88,true, 'mmmmmm...mmmmmmmmmmmmmmm.mmmmmmmmm'],
    [-80,-303,88,false,'mm.mmmmm.mmmmmmm'],
    [-74,-304,88,true, 'mmmm..mmmm.mmmmm'],
    [-69,-306,88,false,'mmm.mmmmmmmmm']
  ],
  // 40r and 40f, white hatchback and service van, bikes by the hedge
  1171272470:[
    [-189.5,-105.25,56,true,'w'],
    [-187.5,-124,90,true,'v'],
    [-220,-116,55,false,'mmmm.mmm.mmmmmmm']
  ]
}
const paint={w:0xf0ede8,s:0xb7c1c7,d:0x263343,v:0xe3ded1,m:0x252930}
function* observedBays(lot,layout){
  for(const [x,z,bearing,reverse,row] of parkingRows[lot.id]){
    const yaw=bearing*Math.PI/180
    const bike=row.includes('m'),w=bike?1.15:2.72,d=bike?2.34:5.05
    for(let i=0;i<row.length;i++){
      const center=world(x,z,yaw,i*w,0)
      if(![-1,1].every(s=>[-1,1].every(t=>contains(lot,...world(...center,yaw,s*w/2,t*d/2)))))continue
      if(layout&&[-1,0,1].some(s=>[-1,0,1].some(t=>layout.roadGrade(...world(...center,yaw,s*w*.44,t*d*.46))===2)))continue
      yield {center,w,d,angle:yaw+(reverse?Math.PI:0),kind:row[i]}
    }
  }
}

export function plot(c,points,close=true){
  c.beginPath()
  for(const [x,z] of points)c.lineTo(x,z)
  if(close)c.closePath()
}
const fill=(c,col)=>{c.fillStyle=col;c.fill()}
const line=(c,col,w)=>{c.strokeStyle=col;c.lineWidth=w;c.stroke()}
const stroke=(c,pts,col,w)=>{plot(c,pts,false);line(c,col,w)}
function ellipse(c,x,z,w,d,color,border,width){
  c.beginPath();c.ellipse(x,z,w,d,0,0,Math.PI*2)
  if(color)fill(c,color)
  if(border)line(c,border,width)
}
export const zoneColor={parking:'#556971',water:'#3aacc8',park:'#497962',theatre:'#cd8a65',hospital:'#81b0bf',
  volleyball:'#bd9377',basketball:'#eb775e',baseball:'#729269',water_tower:'#b1b5b0',recreation_ground:'#4f8c64'}
export function drawZones(c,atlas=false,layout){
  // Large lawns under the courts, pool, parking etc. that occupy them.
  for(const park of [true,false])for(const zone of zones){
    if((zone.kind==='park')!==park||zone.kind==='cricket')continue
    plot(c,zone.path)
    if(atlas)fill(c,zoneColor[zone.kind]||'#71976a')
    else{
      const col={park:'#789f42',parking:'#999591',water:'#4397ae',theatre:'#c38777',hospital:'#c5ada0',
        basketball:'#b86448',volleyball:'#bf8968',recreation_ground:'#679138',baseball:'#80a44b'}
      fill(c,col[zone.kind]||'#8e9c55')
      if(zone.kind==='parking')line(c,'#b7afa2',.34)
    }
  }
  if(atlas){
    ellipse(c,...survey.pitch,62,31,null,'#bb987b',4)
    return
  }
  for(const lot of lots){
    c.save()
    c.lineWidth=.105;c.strokeStyle='#fff6d998';c.beginPath()
    if(parkingRows[lot.id]){
      for(const {center,angle,w,d} of observedBays(lot,layout)){
        c.save();c.translate(...center);c.rotate(-angle);c.rect(-w/2,-d/2,w,d);c.restore()
      }
    }else{
      c.translate(lot.x,lot.z);c.rotate(-lot.angle)
      for(const {u,v,w,d} of bays(lot))c.rect(u-w/2,v-d/2,w,d)
    }
    c.stroke();c.restore()
  }
}

export function gardens(c,layout){
  // Long rectangular agricultural plots outside the mapped perimeter.
  c.save()
  c.beginPath();c.rect(-870,-870,1740,1740)
  c.moveTo(...layout.perimeter[0])
  for(const p of layout.perimeter)c.lineTo(...p)
  c.closePath();c.clip('evenodd')
  c.rotate(.16)
  const rng=random(321)
  // Batch the furrows so the complicated perimeter clip runs once.
  const furrows=new Path2D()
  for(let i=-11;i<11;i++)for(let j=-7;j<7;j++){
    const x=i*111,z=j*179
    c.fillStyle=['#a5aa56','#879e49','#a8b961','#7d9247','#b5ac60'][Math.floor(rng()*5)]
    c.fillRect(x,z,110,178)
    for(let a=0;a<110;a+=3.4)furrows.rect(x+a,z,1.2,178)
  }
  c.fillStyle='#463e2311';c.fill(furrows)
  c.restore()

  drawZones(c,false,layout)
  for(const garden of [dGarden,bGarden,feature(1590616652),feature(1590616692),
    feature(1590616703),feature(1590616704),feature(1590616714),feature(1590616667)]){
    const {left:l,right:r,top:t,bottom:b,x,z}=garden
    c.save();plot(c,garden.path);c.clip()
    line(c,'#caa28e',3)
    for(const path of [[[x,t],[x,b]],[[l,z],[r,z]],[[l,t],[r,b]],[[l,b],[r,t]]]){
      if(garden===bGarden&&path[0][0]!==path[1][0]&&path[0][1]!==path[1][1])continue
      stroke(c,path,'#a98672',1.95);stroke(c,path,'#d4af95',1.55)
    }
    ellipse(c,x,z,5.2,5.2,'#95b952','#e3c6a4',1.1)
    ellipse(c,x,z,2.8,2.8,'#758836','#587936',.55)
    c.restore()
  }
  // Flagstone approaches and the pale stone ring around the pool.
  const {x,z}=fountain
  ellipse(c,x,z,12.7,12.7,'#dfc7ae','#b67e68',.4)
  ellipse(c,x,z,8.2,8.2,'#509aab','#b96c55',.74)
  for(const a of [-1.16,-.54,.05,.65,1.21]){
    stroke(c,[[x+12*Math.cos(a),z+12*Math.sin(a)],[x+31*Math.cos(a),z+31*Math.sin(a)]],'#d6b8a7',1.8)
  }
  stroke(c,[[422,-64],[417,-82],[416,-97]],'#ccb9a2',2.3)
  stroke(c,[[421,-44],[417,-33],[417,-25]],'#ccb9a2',2.3)
  stroke(c,[[450,-55],[478,-55],[502,-56]],'#d1b19a',2.5)
  stroke(c,[[390,-57],[414,-56]],'#ddc7b0',4.2)
  stroke(c,[[594,60],[598,-8]],'#c99982',10.2)
  plot(c,promenade);fill(c,'#c5b095')
  for(const z of [7.8,9.2,11.5])stroke(c,[[432,z],[479,z+2.3]],'#c48972',.27)
  // Paths to the A3 stairs and by the four B1 garden gates.
  stroke(c,[[505,4],[533,6.3]],'#d0b39d',15)
  stroke(c,[[567,-87],[603,-86]],'#c77865',10)
  stroke(c,[[266,-75],[310,-73]],'#d5b9a1',6)
  stroke(c,[[429,-262],[469,-253]],'#c2a591',14)
  // Green cricket oval and grass practice strips, inside the field boundary.
  c.save();plot(c,field.path);c.clip()
  for(const [x,z,angle,w,d] of [[-408,150,.077,105,81],[...survey.pitch,.08,62,31]]){
    c.save();c.translate(x,z);c.rotate(angle)
    for(let i=-6;i<6;i++){
      c.fillStyle=i%2?'#66913f':'#709944'
      c.fillRect(i*w/6,-d,w/6+.02,d*2)
    }
    c.restore()
  }
  c.restore()
  ellipse(c,-412,151,76,63,null,'#ede7cd',.21)
  stroke(c,feature(1590616721).path,'#cdbc86',3.5)
  c.save();c.translate(...survey.pitch);c.rotate(.08)
  c.strokeStyle='#eeeada';c.lineWidth=.18
  c.strokeRect(-53,-27,106,54);c.strokeRect(-.06,-27,.12,54)
  ellipse(c,0,0,9.15,9.15,null,'#f3f2d6',.18)
  for(const s of [-1,1]){
    c.strokeRect(s*53,-19,-s*16,38);c.strokeRect(s*53,-9,-s*5,18)
    ellipse(c,s*42,0,.25,.25,'#fffadc')
  }
  c.restore()
  c.save();plot(c,central.path);c.clip()
  line(c,'#c29e83',4.8)
  for(let i=-5;i<5;i++){
    c.fillStyle=i%2?'#698e3e':'#709946';c.fillRect(central.x+i*7,174,7.01,78)
  }
  c.restore()
  const net=feature(1590616725)
  c.save();c.translate(net.x,net.z);c.rotate(.03)
  c.strokeStyle='#fbebd9';c.lineWidth=.13
  for(const x of [-7,7]){c.strokeRect(x-4.5,-9,9,18);c.strokeRect(x-4.5,-3,9,6)}
  c.restore()
  // The terraced NC court belongs only at 52. See elevations.js.
  c.save();c.translate(117.5,523.11);c.rotate(1.616)
  c.fillStyle='#709444';c.fillRect(-11,-10,22,19)
  c.restore()
}

export function vehicles(layout,{box,part},shadows){
  // Test against existing scenery first. Neighbouring motorcycles can be
  // much closer together than a rider's spawn clearance.
  const contacts=[]
  for(const lot of lots){
    if(!parkingRows[lot.id])continue
    for(const {center:[x,z],angle,kind,w,d} of observedBays(lot,layout)){
      if(kind==='.')continue
      const pos=(a,b)=>world(x,z,angle,a,b)
      const ok=(u,v)=>layout.safe(u,v)&&!insidePractice(u,v)
      if(!ok(x,z)||![-1,1].every(s=>[-1,1].every(j=>ok(...pos(s*w*.38,j*d*.42)))))continue
      // Keep contact volumes and the rider's radius beyond the road edge.
      const reach=kind==='m'?.66:kind==='v'?4.58*.26:4.16*.26
      const clearance=kind==='m'?.8:1.47
      if([-1,0,1].some(s=>{
        const [a,b]=pos(0,s*reach)
        return layout.segments.some(r=>r.kind!=='path'&&nearest(r.a,r.b,a,b).d<r.width/2+clearance)
      }))continue
      const piece=(mat,a,y,b,W,H,D)=>{
        const [px,pz]=pos(a,b);box(mat,px,y,pz,W,H,D,angle)
      }
      const paintwork=paint[kind]
      if(kind==='m'){
        piece(paintwork,0,.51,0,.43,.4,1.11)
        piece(0x18191b,0,.79,-.26,.37,.14,.98)
        piece(0x555c65,0,.83,.43,.42,.23,.46)
        piece(0x232529,0,1.08,.56,.75,.08,.09)
        piece(0xefead8,0,.91,.7,.23,.16,.08)
        for(const s of [-1,1]){
          const [a,b]=pos(0,s*.66)
          part(axle,0x1b1e21,a,.315,b,.315,.15,.315,angle,Math.PI/2)
          part(axle,0x777b7c,a,.315,b,.21,.16,.21,angle,Math.PI/2)
          contacts.push([a,b,.29])
        }
        shadows.push([x,z,1.05])
        continue
      }
      const van=kind==='v',L=van?4.58:4.16,W=1.8,H=van?1.39:1.06
      const glass=0x243641
      piece(paintwork,0,H*.57,0,W,H*.72,L)
      piece(0x222526,0,.25,0,W*.93,.14,L*.97)
      piece(glass,0,H*1.12,-.16,W*.9,H*.5,L*.57)
      piece(paintwork,0,H*1.398,-.16,W*.91,.08,L*.52)
      if(van)piece(paintwork,0,1.62,-.95,1.92,1.88,2.68)
      for(const s of [-1,1]){
        piece(paintwork,0,H*1.14,s*L*.251-.14,W*.91,H*.45,.112)
        piece(0x252a2c,0,H*1.12,0,W*.912,H*.47,.1)
        piece(0xf7f1d4,s*W*.32,H*.68,L*.5,.39,.16,.045)
        piece(0xb82023,s*W*.36,H*.73,-L*.5,.38,.16,.045)
        for(const k of [-1,1]){
          const [u,v]=pos(s*W*.464,k*L*.324)
          const r=.315
          part(axle,0x222429,u,r,v,r,.23,r,angle,Math.PI/2)
          const [a,b]=pos(s*(W*.464+.12),k*L*.324)
          part(axle,0xa4a6a6,a,r,b,r*.64,.03,r*.64,angle,Math.PI/2)
        }
        contacts.push([...pos(0,s*L*.26),W*.53])
        shadows.push([...pos(0,s*L*.23),W*1.23])
      }
      piece(0x222427,0,H*.52,L*.505,.85,.19,.035)
      piece(0xf0f0de,0,H*.46,-L*.505,.47,.12,.028)
      contacts.push([x,z,W*.51])
    }
  }
  for(const contact of contacts)layout.obstacle(...contact)
}
