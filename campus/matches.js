import west from '../survey/west.json' with {type:'json'}
import central from '../survey/central.json' with {type:'json'}

export const reviews=[...central,...west,{
  id:5,block:'A1 · Reception drive',confidence:'approximate',pose:[518.5,1.64,-327.2,-167.2,0,0],
  evidence:'The glazed entrance, round pillars in pairs, steps and the road behind the photographer fit the north canopy. Both side views show the red end wings.'
},{
  id:72,block:'Sports pavilion',confidence:'approximate',pose:[-468.46,2.43,19.96,-85.7,0,0],
  evidence:'The MAKA trophy stands in front of the brickwork and stepped seating. The steel truss, open side and pitch correspond to the stand in 73.'
}]

export function matchCatalog(catalog){
  return catalog.map(station=>{
    if(station.pose)return {...station,confidence:'fitted'}
    return {...station,...reviews.find(r=>r.id===station.id)}
  })
}

export function precision(station){
  if(station.confidence==='fitted')return 'Survey fit'
  if(station.pose)return 'Estimated viewpoint'
  if(station.anchor&&[13,63,71].includes(station.id))return 'Possible building'
  if(station.id===75||station.id===76)return 'Geotagged reference'
  if(station.anchor)return station.confidence==='interior'?'Building only':'Estimated area'
  return 'Location unconfirmed'
}

// View across the street from each entrance. The bike always faces down
// the street. The orbit camera looks towards the building until you move.
export const fronts={
  A1:[510,-287,506,-267,9],A2:[602,-86,572,-89,10],A3:[533,6,510,6,41],
  B1:[268,-75,289,-74,15],B2:[283,-26,283,-48,15],B3:[236,40,234,54,16],
  B4:[161,31,160,49,17],B5:[-54,-98,-63,-78,18],
  C1:[299,206,280,206,21],C2:[295,314,271,314,21],C3:[182,199,204,199,69],
  D1:[-206,-268,-196,-296,23],D2:[-176,-231,-157,-218,2],D3:[-208,-184,-189,-170,40],
  D4:[-239,-133,-219,-119,40],D5:[-318,-219,-337,-230,2],D6:[-317,-272,-302,-262,19],
  D7:[-269,-329,-248,-314,23],D8:[-191,-368,-168,-352,23]
}

export function blockStart(layout,name){
  const [tx,tz,x,z]=fronts[name]
  const lane=layout.closest(x,z,true)
  const yaw=Math.atan2(lane.b[0]-lane.a[0],lane.a[1]-lane.b[1])
  for(const d of [0,1,-1,2,-2,3,-3,5,-5,7,-7]){
    const a=lane.x+Math.sin(yaw)*d,b=lane.z-Math.cos(yaw)*d
    if(layout.roadGrade(a,b)!==2||!layout.safe(a,b))continue
    return {x:a,z:b,name,yaw,view:Math.atan2(tx-a,b-tz),range:Math.hypot(tx-a,tz-b)}
  }
  return null
}
