import * as T from 'three'

// Trace the approximate rear axle path on the street. The strips are
// depth tested, so nearby cars and obstacles occlude the parking guides.
export function parkingGuides(scene){
  const group=new T.Group()
  scene.add(group)
  const strips=[]
  function strip(from,to,color,side){
    const count=side ? 24 : 1
    const geo=new T.PlaneGeometry(1,1,1,count)
    const line=new T.Mesh(geo,new T.MeshBasicMaterial({color,side:T.DoubleSide,
      transparent:true,opacity:.87,toneMapped:false,depthWrite:false}))
    line.frustumCulled=false
    group.add(line)
    strips.push({from,to,side,count,points:geo.attributes.position})
  }
  for(const [start,end,color] of [[1.8,2.48,0xff4137],[2.54,4.15,0xffc331],[4.21,6.8,0x6dedb0]]){
    for(const side of [-1,1])strip(start,end,color,side)
    strip(end-.03,end+.03,color,0)
  }
  return p=>{
    group.visible=p.gear<0
    if(!group.visible)return
    group.rotation.y=-p.yaw
    group.position.set(p.x,.028,p.z)
    const k=Math.tan(p.steer)/2.71
    for(const {from,to,side,count,points} of strips){
      for(let i=0;i<=count;i++){
        const length=from+(to-from)*i/count
        const a=k*length
        const cx=Math.abs(k)<1e-5?0:(1-Math.cos(a))/k
        const cz=1.24+(Math.abs(k)<1e-5?length:Math.sin(a)/k)
        for(let j=0;j<2;j++){
          const offset=side ? side*1.02+(j-.5)*.065 : (2*j-1)*1.02
          points.setXYZ(i*2+j,cx+offset*Math.cos(a),0,cz-offset*Math.sin(a))
        }
      }
      points.needsUpdate=true
    }
  }
}

export function rearCamera(camera,p,overhead=false){
  // Look back from above the front bumper to frame the entire car and
  // the steering guides. Both views use the same mirrored screen axes.
  const portrait=Math.max(0,1-camera.aspect)
  const offset=overhead ? 3.2 : -2.34
  const height=overhead ? 7.3+portrait*3 : .98
  camera.position.set(p.x+offset*Math.sin(p.yaw),height,p.z-offset*Math.cos(p.yaw))
  camera.rotation.set(overhead ? -.98 : -.28,-p.yaw-Math.PI,0,'YXZ')
  // Keep enough horizontal coverage for full steering lock on phones.
  camera.fov=overhead ? Math.max(68,2*Math.atan(.5/camera.aspect)*180/Math.PI) : 82+portrait*28
}

export function impactShake(camera,p,scale=1){
  const hit=p.collision
  if(!hit || hit.age>1)return
  const t=hit.age
  const amount=scale*hit.strength*Math.exp(-t*5.4)
  const pulse=amount*(Math.cos(33*t)+.32*Math.sin(95*t))
  const shake=amount*Math.sin(79*t)
  const direction=p.gear<0 ? -1 : 1
  camera.translateX(direction*hit.right*pulse*.18)
  camera.translateY(shake*.062)
  camera.translateZ(direction*hit.back*pulse*.22)
  camera.rotation.x+=.035*pulse*hit.back+.014*shake
  camera.rotation.z+=.054*pulse*hit.right+.011*shake
  camera.rotation.y+=.027*pulse*hit.right
}
