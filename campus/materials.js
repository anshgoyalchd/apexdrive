import * as T from 'three'
import {texture} from '../texture.js'
import {random} from '../physics.js'
import creativeURL from './photos/creative.jpg'
import a3URL from './photos/a3.jpg'
import forecourtURL from './photos/forecourt.jpg'
import centralURL from './photos/central.jpg'
import topiaryURL from './photos/topiary.jpg'
import dblockURL from './photos/d-block.jpg'
import starURL from './photos/star.jpg'
import footpathURL from './photos/footpath.jpg'
import stationeryURL from './photos/stationery.jpg'
import sandstoneURL from './photos/sandstone.jpg'
import hostelURL from './photos/hostel.jpg'
import a2URL from './photos/a2.jpg'
import paving from './photos/asphalt.jpg'
import cladding from './photos/a1.jpg'
import masonry from './photos/screen.jpg'
import meadow from './photos/grass_ground_diff_1k.jpg'
import pavers from './photos/red_brick_pavers_diff_1k.jpg'
import foliageRGB from './photos/tree_small_02_leaves_diff_1k.jpg'
import foliageAlpha from './photos/tree_small_02_leaves_alpha_1k.jpg'
import planting from './photos/gardens.jpg'
import receptionURL from './photos/reception.jpg'
import southURL from './photos/south.jpg'
import elevationsURL from './photos/elevations.jpg'
import rects from './elevations.json' with {type:'json'}
import countersURL from './photos/counters.jpg'
import {counterMaterials} from './counters.js'
import {buildSouth} from './south.js'
import surveyURL from './photos/survey.jpg'
import reconstruction from './reconstruction.json' with {type:'json'}

// Source rectangles in the tour's 512 px cube-face tiles. Each patch is
// sampled in isolation so mipmaps never include the surrounding panorama.
function patch(photo,x,y,w,h){
  return texture(w,h,c=>c.drawImage(photo,x,y,w,h,0,0,w,h))
}
function tiled(map,mode=T.RepeatWrapping){
  map.wrapS=map.wrapT=mode
  map.anisotropy=8
  return map
}
function facade(photo,style){
  const rng=random(804+style)
  const map=texture(1536,512,(c,W,H)=>{
    const white=style===1
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){
      c.save();c.translate(i*384,j*256)
      if(style===2){
        // Brick lattice on the block opposite the entrance.
        c.drawImage(photo,50+(i%2)*98,209+j*76,99,77,0,0,384,256)
      }else{
        // A1 has two windows per reveal. Retain the photographed lintel,
        // cladding joints and mullions inside each bay.
        if(white){
          c.drawImage(photo,173,1,266,70,0,0,384,256)
        }else{
          c.drawImage(photo,181,157+102*((i+j)%3),265,102,0,0,384,256)
        }
        const left=white?82:109,top=white?0:123
        const width=white?87:77,height=white?186:80
        for(let s=0;s<2;s++){
          const x=left+s*(white?114:109)
          const tint=c.createLinearGradient(x,top,x,top+height)
          tint.addColorStop(0,'rgba(13,38,52,'+(.11+rng()*.24)+')')
          tint.addColorStop(1,'rgba(14,36,45,'+(.24+rng()*.42)+')')
          c.fillStyle=tint;c.fillRect(x,top,width,height)
          if(rng()>.66){
            c.fillStyle='#efe7d63d'
            c.fillRect(x+width*.06,top+height*.26,width*(.18+rng()*.35),height*.69)
          }
        }
      }
      c.fillStyle='rgba(30,17,25,'+(rng()*.08)+')';c.fillRect(0,0,384,256)
      c.restore()
    }
    // Narrow joints around actual stone panels and micro-roughness at close range.
    if(!white&&style!==2){
      for(let i=0;i<W;i+=64)for(let j=0;j<H;j+=64){
        if(i%384>=90&&i%384<300&&j%256<200)continue
        c.strokeStyle='#521a1c20';c.lineWidth=.9;c.strokeRect(i,j,64,64)
      }
    }
    for(let i=0;i<32000;i++){
      c.fillStyle=i%2?'#19131316':'#ffffda0f';c.fillRect(rng()*W,rng()*H,1,rng()*4)
    }
  })
  return new T.MeshLambertMaterial({map:tiled(map),side:T.DoubleSide})
}

// A source quadrilateral consists of the left and right x values followed
// by the heights of its top and bottom edges at each end. Sample in strips
// so that the sloping lines of the photographed perspective are level.
function panel(c,img,[l,r,t1,t2,b1,b2],x,y,w,h){
  for(let i=0;i<w;i+=2){
    const f=i/w,t=t1+(t2-t1)*f,b=b1+(b2-b1)*f
    c.drawImage(img,l+f*(r-l),t,(r-l)*2/w,b-t,x+i,y,2,h)
  }
}
function measuredFacade(img,style){
  const rng=random(319+style)
  const isHostel=style===4
  const map=texture(1536,512,c=>{
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){
      const n=(i+j)%2,x=i*384,y=j*256
      if(isHostel&&i===1){
        panel(c,img,[399,492,180,203,324,341],x,y,384,256)
      }else{
        const source={
          3:[[289,405,241,254,345,359],[405,506,257,270,358,372]],
          4:[[216,330,298,311,450,463],[329,403,312,321,463,475]],
          5:[[261,316,180,174,245,239],[285,338,123,114,181,173]],
          6:[[162,366,314,337,417,435],[162,366,211,236,314,337]],
          7:[[285,353,199,195,239,236],[354,423,195,191,236,232]]
        }[style][n]
        panel(c,img,source,x,y,384,256)
      }
      const shade=c.createLinearGradient(0,y,0,y+256)
      shade.addColorStop(0,'#1b191839');shade.addColorStop(.3,'#27191400');shade.addColorStop(1,'#130c100e')
      c.fillStyle=shade;c.fillRect(x,y,384,256)
      if(style===5){
        c.fillStyle='#e399621e';c.fillRect(x,y,384,256)
      }
      if(style===3||style===7){
        c.fillStyle='rgba(18,48,53,'+(.08+rng()*.16)+')'
        c.fillRect(x+26,y+65,331,108)
      }
    }
    for(let i=0;i<22000;i++){
      c.fillStyle=i%2?'#2b181016':'#fff7da23';c.fillRect(rng()*1536,rng()*512,1,1+rng()*2)
    }
  })
  return new T.MeshLambertMaterial({map:tiled(map),side:T.DoubleSide})
}
function detail(image,quad,w,h,color=0xffffff){
  const map=texture(w,h,c=>panel(c,image,quad,0,0,w,h))
  return new T.MeshLambertMaterial({map:tiled(map),color,side:T.DoubleSide})
}
const opening=style=>({
  0:[.206,.792,.737,.19],1:[.17,.84,.995,.092],3:[.044,.948,.823,.303],
  4:[.249,.614,.76,.203],5:[.39,.67,.716,.155],
  6:[.105,.899,.782,.213],7:[.082,.92,.757,.28]
})[style]
function foliage(diff,alpha){
  // This atlas contains individual leaves and twigs. Apply its coverage
  // channel once so all nearby and distant crowns share a single cutout.
  const mask=texture(1024,1024,c=>{
    c.drawImage(alpha,0,0)
    const p=c.getImageData(0,0,1024,1024)
    for(let i=0;i<p.data.length;i+=4)p.data[i+3]=p.data[i]
    c.putImageData(p,0,0);c.globalCompositeOperation='source-in'
    c.drawImage(diff,0,0)
  })
  return mask.image
}
function tileScan(img){
  const m=new T.Texture(img)
  m.colorSpace=T.SRGBColorSpace;m.needsUpdate=true
  return tiled(m)
}

export async function campusMaterials(){
  const loader=new T.ImageLoader()
  const [stone,screen,green,road,grass,tiles,diff,alpha,
    creative,a3,court,academic,tree,redWall,library,foot,shop,sandstone,hall,a2,sheet,facadeSheet,southSheet,counterSheet,facades]=await Promise.all(
    [cladding,masonry,planting,paving,meadow,pavers,foliageRGB,foliageAlpha,
    creativeURL,a3URL,forecourtURL,centralURL,topiaryURL,dblockURL,starURL,footpathURL,stationeryURL,sandstoneURL,hostelURL,a2URL,surveyURL,receptionURL,southURL,countersURL,elevationsURL].map(url=>loader.loadAsync(url)))
  const elevations={}
  for(const [key,rect] of Object.entries(rects)){
    const map=patch(facades,...rect)
    elevations[key]=new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x59595b})
  }
  const counters=counterMaterials(counterSheet)
  const south=buildSouth((...rect)=>new T.MeshLambertMaterial({map:patch(southSheet,...rect)}))
  for(const m of [south.masonry,south.brick])m.map.wrapS=m.map.wrapT=T.MirroredRepeatWrapping
  const section=(...rect)=>new T.MeshLambertMaterial({map:patch(facadeSheet,...rect)})
  const brick=section(0,896,640,320)
  brick.map.wrapS=brick.map.wrapT=T.MirroredRepeatWrapping
  brick.map.repeat.set(.61,7)
  const entrance={
    brick,rows:[0,224,448,672].map(y=>section(0,y,1536,224)),
    board:section(640,896,640,96),rear:section(640,992,672,224),b4:section(1312,896,208,368),
    bay:section(0,1216,288,192),baySun:section(288,1216,288,192),
    law:section(576,1216,688,304),riser:section(16,1421,502,14),
    masonry:section(1272,1268,220,260),d8:section(0,1536,520,192),
    institute:section(520,1536,544,96),trophy:section(1064,1536,128,240),
    hotel:section(1192,1536,336,156)
  }
  entrance.masonry.map.wrapS=entrance.masonry.map.wrapT=T.MirroredRepeatWrapping
  const survey={}
  for(const [key,rect] of Object.entries(reconstruction.atlas)){
    survey[key]=new T.MeshLambertMaterial({map:patch(sheet,...rect)})
  }
  // Retain some of the captured daylight under the deep A1 overhangs.
  for(const m of [survey.A1entry,entrance.brick,entrance.bay,entrance.baySun,entrance.board,...entrance.rows]){
    m.emissiveMap=m.map
    m.emissive.setRGB(.31,.32,.35)
  }
  const asphalt=tiled(new T.Texture(road),T.MirroredRepeatWrapping)
  asphalt.colorSpace=T.SRGBColorSpace;asphalt.needsUpdate=true
  const red=texture(384,768,c=>{
    for(let i=0;i<3;i++)for(let j=0;j<8;j++){
      c.drawImage(stone,153,162+(j%3)*98,70,78,128*i,96*j,128,96)
      c.strokeStyle='#59142891';c.lineWidth=1.6;c.strokeRect(128*i,96*j,128,96)
    }
  })
  const turf=tiled(patch(court,11,191,212,84),T.MirroredRepeatWrapping)
  const landscape=texture(512,512,c=>{
    const rng=random(209)
    c.drawImage(green,288,48,194,156,0,0,512,512)
    for(let i=0;i<68;i++){
      const w=57+rng()*61
      c.save();c.translate(rng()*512,rng()*512);c.rotate(rng()*6.28)
      c.beginPath();c.arc(0,0,w*.45,0,6.3);c.clip()
      c.drawImage(library,12+rng()*164,409,49,32,-w/2,-w/2,w,w)
      c.restore()
    }
  })
  survey.gate.toneMapped=false
  return {
    asphalt,turf,survey,entrance,south,counters,elevations,grass:tileScan(grass),pavers:tileScan(tiles),leaves:foliage(diff,alpha),
    gateStone:new T.MeshLambertMaterial({map:red,color:0x996d75}),
    hedge:new T.MeshLambertMaterial({map:landscape,color:0xcadaad}),
    topiary:tree,
    paving:tiled(patch(foot,265,4,243,47),T.MirroredRepeatWrapping),
    rail:detail(sandstone,[72,472,176,173,347,344],512,256),
    library:detail(library,[11,385,1,35,135,164],512,196),
    shopfronts:{
      'Creative Foods':detail(creative,[306,480,317,307,349,344],512,94),
      'STATIONERY SHOP':detail(shop,[48,228,294,282,345,335],512,144),
      shutter:detail(shop,[79,232,345,336,453,459],256,196),
      menu:detail(creative,[334,386,352,351,412,411],128,144)
    },
    walls:[facade(stone,0),facade(stone,1),facade(screen,2),...[academic,hall,redWall,a2,a3].map((img,i)=>measuredFacade(img,i+3))]
  }
}

// Fit the window opening to the front of the photographed panel. Recess
// the glass into the wall and make the four reveals catch the moving light.
export function windowWall(w,h,bays,levels,depth,style){
  const xyz=[],uv=[]
  for(let col=0;col<bays;col++)for(let row=0;row<levels;row++){
    function point(x,y,z){
      xyz.push(((x+col)/bays-.5)*w,((y+row)/levels-.5)*h,z)
      uv.push((x+col)/4,(y+row)/2)
    }
    function quad(a,b,c,d){
      for(const v of [a,b,c,c,d,a])point(...v)
    }
    const [l,r,t,b]=opening(style)
    const cut=(x,y)=>[x,y,0]
    const outer=[cut(0,0),cut(1,0),cut(1,1),cut(0,1)]
    const hole=[cut(l,b),cut(r,b),cut(r,t),cut(l,t)]
    const glass=hole.map(([x,y])=>[x+(x===l?.025:-.025),y+(y===b?.029:-.029),depth])
    for(let i=0;i<4;i++){
      const n=(i+1)%4
      quad(outer[i],outer[n],hole[n],hole[i])
      quad(hole[i],hole[n],glass[n],glass[i])
    }
    quad(...glass)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}
