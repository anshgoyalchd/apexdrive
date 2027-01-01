import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Pack rigid parts once at model creation. Keep animated and textured
// parts separate, and bake per-part colors where materials share a finish.
export function packParts(group,finish=material=>material,exclude=null){
  const batches=new Map()
  for(const part of group.children){
    if(!part.isMesh || part.material.map || part===exclude)continue
    const material=finish(part.material)
    if(!batches.has(material))batches.set(material,[])
    batches.get(material).push(part)
  }
  for(const [material,parts] of batches){
    if(parts.length===1 && parts[0].material===material)continue
    const geometries=parts.map(part=>{
      part.updateMatrix()
      const g=part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()
      g.applyMatrix4(part.matrix)
      g.deleteAttribute('uv')
      if(material.vertexColors){
        const array=new Float32Array(g.attributes.position.count*3)
        for(let i=0;i<array.length;i+=3)part.material.color.toArray(array,i)
        g.setAttribute('color',new T.BufferAttribute(array,3))
      }
      group.remove(part)
      return g
    })
    group.add(new T.Mesh(mergeGeometries(geometries),material))
  }
}
