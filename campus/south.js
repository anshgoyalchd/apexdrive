import * as T from 'three'
import {local} from './architecture.js'

// UV rectangles are shared by window and masonry instances on the D campus.
export function buildSouth(section){
  return {
    slit:section(0,0,224,304),bay:section(224,0,224,304),masonry:section(448,0,256,304),
    d1:section(704,0,224,304),d7:section(928,0,480,304),gateway:section(0,304,416,120),
    trellis:section(416,304,608,200),strip:section(1024,304,384,200),
    glass:section(0,504,320,120),column:section(320,504,160,368),brick:section(480,504,440,368),
    crest:section(920,504,488,80),hall:section(920,584,488,200),
    notice:section(0,880,252,340),tower:section(252,880,200,340),
    stone:section(452,880,512,340),pier:section(964,880,146,340)
  }
}

const plane=new T.PlaneGeometry()
const pearl=0xc6cdd0,trim=0x797873,iron=0x324550

// Preserve the source ring instead of assuming square corners. In particular
// D4 has three short turns between its long sides.
function elevation(layout,kit,id,index){
  const b=layout.buildings.find(b=>b.name===id)
  const ring=b.rings[0]
  const [x,z]=ring[index-1],[u,v]=ring[index]
  return {...local(kit,(x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x)),w:Math.hypot(u-x,v-z)}
}

function facing(wall,mat,u,v,w,h,y=h/2){
  const mesh=new T.PlaneGeometry()
  const uv=mesh.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/5,uv.getY(i)*h/5)
  wall.part(mesh,mat,u,y,v,w,h,1)
}

// Alternating rows of four and three slit windows, as viewed from
// the parking approach (40f) and west side of the court (19r).
function stagger(wall,photo,u,w,h,rows,cols,base=0){
  const rise=(h-base)/rows
  facing(wall,photo.masonry,u,.42,w,h-base,(base+h)/2)
  for(let i=0;i<rows;i++){
    const n=cols-(rows-1-i)%2
    for(let j=0;j<n;j++){
      const x=u+(j-(n-1)/2)*w/cols,y=h-(i+.53)*rise
      // The uppermost row sits beneath the name board.
      const yy=i===0?y-.32:y
      wall.part(plane,photo.slit,x,yy,.44,1.9,2.77,1)
      wall.block(0x824734,x,yy+.71,.5,.83,.105,.26)
      wall.block(0xd2b4a2,x,yy-.84,.52,.9,.084,.26)
      wall.block(trim,x,yy+.36,.49,.71,.057,.05)
    }
  }
}

function core(wall,x,width,h,rows){
  const {block}=wall
  block(pearl,x,h/2+.59,.53,width,h+1.18,1.19)
  block(0xcfd4cf,x,h+1.19,.6,width+.1,.11,1.28)
  for(let i=0;i<rows*2;i++){
    const y=1+i*(h-.36)/(rows*2)
    for(let k=0;k<(i%2?2:3);k++){
      const u=x+(k-(i%2?.5:1))*width*.294
      block(0x859093,u,y,1.132,.38,1.06,.065)
      block(iron,u,y,1.172,.279,.94,.04)
    }
  }
}

// Red brick spandrels interrupted by horizontal glazed corridors. The
// projected panels sit behind the slab edge and the vertical mullions.
function glazed(wall,photo,u,w,h,rows){
  const wid=w/3,rise=h/rows
  for(let j=0;j<rows;j++){
    const y=(j+.5)*rise
    for(let k=-1;k<2;k++){
      const x=u+k*wid
      wall.part(plane,photo.bay,x,y,.45,wid,rise,1)
      wall.block(trim,x+wid/2,y,.51,.067,rise,.14)
    }
    wall.block(pearl,u,y-rise*.47,.55,w,.24,.44)
    wall.block(0x677582,u,y+rise*.36,.49,w,.06,.13)
  }
}

function parkingFronts(layout,kit,photo,board){
  for(const [id,index,height,width,rows] of [['D4',2,16.25,10.2,5],['D3',2,19.5,12.32,6]]){
    const wall=elevation(layout,kit,id,index)
    const left=-wall.w/2,x=left+width
    stagger(wall,photo,left+width/2,width,height,rows,4)
    core(wall,x+2,4,height,rows)
    board(wall,id,left+width/2,height-.51,.84,width*.93)
    if(id==='D4'){
      const turn=elevation(layout,kit,id,3)
      glazed(turn,photo,0,turn.w,height,rows)
    }else{
      const remaining=wall.w-width-4
      glazed(wall,photo,x+4+remaining/2,remaining,height,rows)
    }
  }
}

function gallery(layout,kit,photo){
  // The light bands, four-window red infills and glazed upper floor on
  // this return are visible in both aerial 2l and the left edge of 23b.
  const wall=elevation(layout,kit,'D2',6),h=16.25
  const {w,block,part}=wall
  facing(wall,photo.brick,0,.4,w,h)
  const span=w*.71,offset=-w*.055
  for(let i=0;i<5;i++){
    const y=1.62+i*3.25
    block(pearl,offset,y,.61,span,3.28,.43)
    if(i%2===0){
      for(let k=-1;k<=1;k++)part(plane,photo.glass,offset+k*span/3,y,.84,span/3,2.24,1)
      for(let k=-6;k<=6;k++)block(trim,offset+k*span/13,y,.87,.072,2.29,.1)
    }else{
      facing(wall,photo.brick,offset-span*.11,.86,span*.78,3.25,y)
      for(let k=0;k<5;k++){
        const u=offset+span*(-.4+k*.144)
        block(iron,u,y,.89,.78,1.87,.09)
        block(pearl,u,y-.96,.94,.93,.091,.23)
      }
      for(let k=0;k<3;k++)block(iron,offset+span*.39+(k-1)*1.1,y,.87,.3,1.43,.12)
    }
    block(pearl,offset,y+1.52,.83,span+.1,.19,.55)
  }
  const west=elevation(layout,kit,'D2',1)
  stagger(west,photo,-5.4,17.7,h,5,4)
  core(west,5.65,4.4,h,5)
  facing(west,photo.masonry,11.38,.41,6.87,h)
  west.block(0x724928,.6,1.46,.55,2.66,2.92,.45)
  for(const s of [-1,1])west.block(0xbf8b49,.6+s*.61,1.31,.8,1.17,2.61,.1)
}

function libraryWalk(layout,kit,photo){
  // The library-facing view in 19b has brick piers, clipped shrubs
  // and a strip of recessed glazing repeated along the long elevation.
  const wall=elevation(layout,kit,'D5',1),width=wall.w/3
  const h=16.25
  for(let i=-1;i<=1;i++){
    const u=i*width
    glazed(wall,photo,u+width*.305,width*.39,h,5)
    stagger(wall,photo,u-width*.195,width*.61,h,5,3)
    for(const f of [-.5,.11]){
      const x=u+width*f
      wall.block(0xa34a38,x,h/2,.76,.64,h,1.33)
      facing(wall,photo.masonry,x,1.437,.64,h)
    }
    wall.block(0x9b4532,u+width*.305,.58,.64,width*.39,1.16,.74)
  }
}

function libraryWings(layout,kit,photo){
  // In 19f the projecting brick ends stand on a ground-floor arcade.
  for(const i of [1,5,9]){
    const wall=elevation(layout,kit,'D7',i)
    const {w,block}=wall
    stagger(wall,photo,0,w,19.5,5,4,3.3)
    block(0x422f29,0,1.65,.34,w,3.3,.19)
    for(let j=0;j<=4;j++)block(0x954130,(j/4-.5)*(w-.48),1.65,.66,.52,3.3,.8)
  }
  for(const i of [3,7])glazed(elevation(layout,kit,'D7',i),photo,0,15.85,19.5,6)
  const side=elevation(layout,kit,'D7',13)
  stagger(side,photo,0,side.w,19.5,6,18)
}

export function southDetails(layout,kit,photo,board){
  parkingFronts(layout,kit,photo,board)
  gallery(layout,kit,photo)
  libraryWalk(layout,kit,photo)
  libraryWings(layout,kit,photo)
  passage(layout,kit,photo)
}

// At 39b a freestanding circular stair enclosure sits behind the directory.
// 39f looks through the arcade to the end of the D6 walkway. Keep the entire
// space between supports open. The mapped outline is the roof edge.
function passage(layout,kit,photo){
  const mapped=id=>layout.buildings.find(b=>b.id===id)?.rings[0]
  const ring=mapped('way/1590616687'),tower=mapped('relation/22789702')
  if(!ring||!tower)return
  const stone=photo.stone
  if(stone?.map)stone.map.wrapS=stone.map.wrapT=T.MirroredRepeatWrapping
  for(const [y,side,mat] of [[.034,1,stone],[4.88,-1,0xe9dfd5],[5.24,1,0xcfc6b8]]){
    const slab=new T.ShapeGeometry(new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z*side))))
    const uv=slab.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/3.4,uv.getY(i)/2.4)
    slab.rotateX(-Math.PI/2*side)
    kit.part(slab,mat,0,y,0,1,1,1,0)
  }
  const cement=0xe5dbd1
  for(let i=1;i<ring.length;i++){
    const [x,z]=ring[i-1],[a,b]=ring[i]
    const span=Math.hypot(a-x,b-z)
    kit.box(cement,(x+a)/2,4.84,(z+b)/2,span+.12,.84,.21,-Math.atan2(b-z,a-x))
  }
  const path=local(kit,-269,-232,.96)
  const post=new T.CylinderGeometry(1,1,1,16)
  function pillar(wall,u,v,w,mat){
    const [x,z]=wall.spot(u,v)
    if(layout.roadGrade(x,z)===2)return
    wall.block(mat,u,2.46,v,w,4.92,.93)
    layout.obstacle(x,z,w*.5)
  }
  for(let i=0;i<21;i++){
    const u=-61.6+4.55*i,v=-.038*u
    pillar(path,u,v+2.51,1.22,photo.tower)
    if(Math.abs(u)<12){
      // Front pair in 39f sit at the left and right cube seams.
      const col=Math.sign(u)*(Math.abs(u)<3?3.27:Math.abs(u)+.81)
      path.part(post,cement,col,2.43,-3.27,.265,4.86,.265)
      layout.obstacle(...path.spot(col,-3.27),.28)
    }else pillar(path,u,v-3.51,1.16,photo.pier)
    path.block(cement,u,4.65,v-.53,.32,.47,6.63)
    path.block(0xfff3ce,u+1.42,4.81,v-.64,1.13,.085,.078)
  }
  // 39f shows a broad paved walk continuing beyond the sheltered crossing.
  // Leave the gap at its centre and both ends of the walk open.
  path.block(0xb9b6ac,0,.008,-26.14,6.92,.035,32.14)
  for(let i=0;i<32;i++)path.block(0x928e88,0,.026,-10.31-i,6.9,.003,.03)
  for(const s of [-1,1]){
    path.block(0xdfd6c9,s*3.44,.029,-26.14,.23,.046,32.16)
    for(const v of [-16.7,-32.6]){
      path.block(0x62792e,s*5.28,.38,v,1.62,.71,9.56)
      path.block(0x84963e,s*5.28,.76,v,1.48,.13,9.48)
      for(let j=-4;j<=4;j++)layout.obstacle(...path.spot(s*5.28,v+j),.81)
    }
    for(const [u,v] of [[5.56,-9.95],[10.52,-7.1]])pillar(path,s*u,v,1.88,photo.pier)
    for(const u of [1.97,5.77])path.block(cement,u*s,4.63,-6.63,.42,.53,7.51)
    path.block(0xfff3cf,3.31*s,4.78,-6.61,.11,.128,1.48)
  }
  path.block(0x575354,-.08,1.36,3.78,2.11,2.72,.27)
  // Front faces the photographer, who is on the negative-depth side.
  const [cx,cz]=path.spot(-.08,3.63)
  kit.part(plane,photo.notice,cx,1.36,cz,2.06,2.67,1,.96+Math.PI)
  for(let i=-1;i<=1;i++)layout.obstacle(...path.spot(i*.8,3.78),.39)
  // Narrow right-angle branch continuing to the southeast.
  const [ax,az]=ring[5],[bx,bz]=ring[6]
  const run=Math.hypot(ax-bx,az-bz)
  const branch=local(kit,ax,az,-Math.atan2(bz-az,bx-ax))
  for(let i=1;i<=16;i++){
    const d=run*i/16
    pillar(branch,d,-.37,.65,photo.tower)
    pillar(branch,d,-3.02,.65,photo.tower)
    branch.block(cement,d,4.61,-1.7,.33,.58,3.44)
  }
  for(let i=1;i<tower.length;i++){
    const [x,z]=tower[i-1],[a,b]=tower[i]
    const side=local(kit,(x+a)/2,(z+b)/2,-Math.atan2(b-z,a-x))
    const width=Math.hypot(a-x,b-z)
    for(let j=0;j<3;j++)side.block(photo.tower,0,1.35+j*2.7,0,width+.08,2.71,.25)
    side.block(cement,0,8.11,0,width+.16,.14,.49)
  }
  const [tx,tz]=tower.slice(1).reduce(([x,z],[u,v])=>[x+u/(tower.length-1),z+v/(tower.length-1)],[0,0])
  kit.part(post,cement,tx,8.05,tz,4.14,.16,4.14)
}
