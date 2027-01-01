import * as T from 'three'
import {texture} from '../texture.js'

// The UV grid matches survey/counters.py. Separate textures avoid mipmaps
// pulling lettering across the edges of adjacent shopfronts at a distance.
export function counterMaterials(image){
  return ['kulcha','hotspot','rasoi','sizzling','fresh','cold','trending','awning','cola','yellow'].reduce((out,key,i)=>{
    const section=(offset,h)=>{
      const map=texture(320,h,c=>c.drawImage(image,(i%3)*320,Math.floor(i/3)*224+offset,320,h,0,0,320,h))
      return new T.MeshLambertMaterial({map,emissiveMap:map,emissive:offset?0x343434:0x858585})
    }
    out[key]={sign:section(0,72),panel:section(72,152)}
    return out
  },{})
}
