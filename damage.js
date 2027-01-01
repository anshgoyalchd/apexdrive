import * as T from 'three'
import {TessellateModifier} from 'three/examples/jsm/modifiers/TessellateModifier.js'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Smooth radial falloff keeps adjacent pieces of trim, lamps and panels
// together. Opposing dents are always evaluated on the undamaged shell.
function deform(point,dents){
  const {x,y,z}=point
  let dx=0,dy=0,dz=0,wear=0
  for(const dent of dents.values()){
    const depth=dent.depth
    const width=.53+depth*.64
    const r2=((x-dent.x)**2+(z-dent.z)**2)/(width*width)
    if(r2>5)continue
    const crush=depth*Math.exp(-r2)*T.MathUtils.smoothstep(1.22-y,0,.49)
    const along=(x-dent.x)*dent.back-(z-dent.z)*dent.right
    const crease=Math.exp(-((y-.56+along*.21)**2)*85)
    const buckle=Math.exp(-((along+.26*y)**2)*18)
    const force=crush*(.82+.36*crease+.17*buckle)
    dx+=dent.right*force*.245
    dz+=dent.back*force*.43
    dy+=crush*(.035+.15*buckle)*T.MathUtils.smoothstep(y,.27,.89)
    wear+=crush*(.71+.42*crease+.19*buckle)
  }
  point.set(x+T.MathUtils.clamp(dx,-.26,.26),y+Math.min(.19,dy),z+T.MathUtils.clamp(dz,-.45,.45))
  return Math.min(.8,wear)
}

// Bake a paint transfer mask once. The red and green channels distinguish
// torn clear coat and exposed metal. Project it in local space on dented areas.
export function paintScuffs(shader,mask){
  shader.uniforms.abrasion={value:mask}
  shader.vertexShader='varying vec3 panel;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    panel=position;`)
  shader.fragmentShader='varying vec3 panel;uniform sampler2D abrasion;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      float wear=1.-vColor.r;
      float bare=0.;
      if(wear>.028){
        vec2 uv=vec2(panel.x+panel.z*.86,panel.y*1.6+panel.z*.67+panel.x*.065);
        vec3 scars=texture2D(abrasion,uv*.59).rgb;
        float chip=smoothstep(.12,.65,wear+scars.b*.21);
        bare=chip*scars.g;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.034,.029,.027),chip*scars.r);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.45,.41),bare);
      }`)
    .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=min(1.,roughnessFactor+.55*wear+.18*bare);`)
}

export function bodyDamage(body,paint){
  const panels=[],lights=[],point=new T.Vector3()
  const refine=new TessellateModifier(.34,5)
  const n=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3()
  paint.vertexColors=true
  for(const part of body.children){
    if(part.isSprite){
      lights.push({part,origin:part.position.clone()})
      continue
    }
    if(!part.isMesh)continue
    // Bake each fixed panel into body space on its own geometry so dents
    // never leak to shared wheel, traffic or environment meshes.
    part.updateMatrix()
    const source=part.geometry.clone().applyMatrix4(part.matrix)
    const geo=part.geometry=mergeVertices(refine.modify(source))
    part.position.set(0,0,0)
    part.rotation.set(0,0,0)
    part.scale.setScalar(1)
    const {position,normal}=geo.attributes
    if(part.material===paint){
      geo.setAttribute('color',new T.BufferAttribute(new Float32Array(position.count*3).fill(1),3))
    }
    panels.push({geo,rest:position.clone(),normals:normal.clone()})
  }
  let previous=0
  return function update(p){
    if(p.damage===previous)return
    previous=p.damage
    for(const {part,origin} of lights)deform(part.position.copy(origin),p.dents)
    for(const {geo,rest,normals} of panels){
      const {position,color,normal}=geo.attributes
      normal.copyArray(normals.array)
      for(let i=0;i<rest.count;i++){
        point.fromBufferAttribute(rest,i)
        const wear=deform(point,p.dents)
        if(wear>.005){
          // Bend the original smooth normal using two displaced tangents.
          // Recomputing face normals would facet even untouched bodywork.
          n.fromBufferAttribute(normals,i).normalize()
          if(Math.abs(n.y)<.9)u.set(n.z,0,-n.x)
          else u.set(0,n.z,-n.y)
          u.normalize().multiplyScalar(.012)
          v.crossVectors(n,u)
          n.fromBufferAttribute(rest,i)
          deform(u.add(n),p.dents)
          deform(v.add(n),p.dents)
          n.crossVectors(u.sub(point),v.sub(point)).normalize()
          normal.setXYZ(i,n.x,n.y,n.z)
        }
        position.setXYZ(i,point.x,point.y,point.z)
        if(color)color.setXYZ(i,1-wear,1-wear,1-wear)
      }
      position.needsUpdate=true
      if(color)color.needsUpdate=true
      normal.needsUpdate=true
      geo.computeBoundingSphere()
    }
  }
}

// Traffic clones normally share all geometry. Only detach the vertex
// buffers on a struck vehicle, and return them on repair or recycling.
const refined=new WeakMap()
export function trafficDamage(model){
  const parts=model.children.filter(part=>part.isMesh && part.geometry.attributes.color)
    .map(part=>({part,source:part.geometry}))
  let previous=0
  const point=new T.Vector3()
  return t=>{
    if(t.crushEnergy===previous)return
    previous=t.crushEnergy
    for(const {part,source} of parts){
      if(!previous){
        if(part.geometry!==source)part.geometry.dispose()
        part.geometry=source
        continue
      }
      // Add enough points for a center impact to bend a wide, flat panel.
      if(!refined.has(source))refined.set(source,new TessellateModifier(.5,4).modify(source))
      const template=refined.get(source)
      if(part.geometry===source)part.geometry=template.clone()
      const {position,color}=part.geometry.attributes
      const rest=template.attributes
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(rest.position,i)
        const wear=deform(point,t.dents)
        position.setXYZ(i,point.x,point.y,point.z)
        const shade=1-.86*wear
        color.setXYZ(i,rest.color.getX(i)*shade,rest.color.getY(i)*shade,rest.color.getZ(i)*shade)
      }
      position.needsUpdate=color.needsUpdate=true
      part.geometry.computeBoundingSphere()
    }
  }
}
