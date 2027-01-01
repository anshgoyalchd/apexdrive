import * as T from 'three'
import {random} from './physics.js'

// Periodic value noise. Wrap lattice corners before interpolating so the
// derivatives agree across the seam, including at coarse mip levels.
export function noiseField(seed,size=256){
  const rand=random(seed),field=new Float32Array(size*size)
  for(let n=4,weight=.46;n<=size;n*=2,weight*=.55){
    const cells=Float32Array.from({length:n*n},rand)
    for(let y=0;y<size;y++){
      const v=y*n/size,j=Math.floor(v),a=v-j,t=a*a*(3-2*a),row=j*n,next=((j+1)%n)*n
      for(let x=0;x<size;x++){
        const u=x*n/size,i=Math.floor(u),b=u-i,s=b*b*(3-2*b),k=(i+1)%n
        field[y*size+x]+=weight*((1-t)*(cells[row+i]*(1-s)+cells[row+k]*s)+t*(cells[next+i]*(1-s)+cells[next+k]*s))
      }
    }
  }
  return field
}
let maps
export function surfaces(){
  if(maps)return maps
  const n=256,h=noiseField(67),mix=noiseField(118)
  const packed=new Uint8ClampedArray(n*n*4),flow=new Uint8ClampedArray(n*n*4)
  for(let i=0;i<h.length;i++){
    const j=4*i
    packed[j]=255*h[i] // displacement
    packed[j+1]=255*(.49+.46*h[i]+.17*mix[i]) // roughness
    packed[j+2]=255*(.68+.53*h[i]) // cavity visibility
    packed[j+3]=255*mix[i]
    const angle=mix[i]*9.4
    flow[j]=128+115*Math.sin(angle);flow[j+1]=128+115*Math.cos(angle)
    flow[j+2]=255*h[i];flow[j+3]=255
  }
  function tile(data){
    const t=new T.DataTexture(new Uint8Array(data.buffer),n,n)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
    t.generateMipmaps=true;t.needsUpdate=true
    return t
  }
  return maps={packed:tile(packed),flow:tile(flow)}
}
export const mirror={reflectionTex:{value:null},reflectionMatrix:{value:new T.Matrix4()},mirrorStrength:{value:0}}
export function relief(material,span){
  const tex=surfaces().packed.clone()
  tex.repeat.set(span/56,span/56)
  // Keep the highest grit below the collision surface and lane decals.
  material.displacementMap=tex
  material.displacementScale=.017
  material.displacementBias=-.016
  material.roughnessMap=tex
  material.userData.road=true
}
export function wetSurface(shader){
  Object.assign(shader.uniforms,mirror)
  shader.fragmentShader='uniform sampler2D reflectionTex; uniform mat4 reflectionMatrix; uniform float mirrorStrength;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`
      vec4 reliefSample=texture2D(roughnessMap,vRoughnessMapUv);
      diffuseColor.rgb*=mix(.83,1.12,reliefSample.b)*mix(.9,1.08,reliefSample.a);
    `)
    .replace('#include <opaque_fragment>',`
      if(mirrorStrength*soak>.005){
        vec3 hit=cameraPosition-transpose(mat3(viewMatrix))*vViewPosition;
        hit.y=0.;
        vec4 projected=reflectionMatrix*vec4(hit,1.);
        vec2 st=projected.xy/max(projected.w,.01);
        float fringe=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
        float puddle=smoothstep(.22,.71,1.-reliefSample.r);
        float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        // Filter in mirror texels. Fine asphalt normals should not throw a
        // bright edge across several pixels as the road recedes.
        vec2 texel=1./vec2(textureSize(reflectionTex,0));
        vec2 ripple=(transpose(mat3(viewMatrix))*normal).xz*texel*3.;
        float lod=.55+roughnessFactor+smoothstep(12.,52.,projected.w)*.65;
        vec3 reflected=textureLod(reflectionTex,st+ripple,lod).rgb;
        outgoingLight=mix(outgoingLight,reflected,mirrorStrength*soak*puddle*(.095+.38*fresnel)*smoothstep(0.,.08,fringe));
      }
      #include <opaque_fragment>
    `)
}
