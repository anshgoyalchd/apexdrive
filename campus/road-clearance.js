// Local metres, matching layout.js. The GeoJSON supplies centre lines, but
// several service ways cut across a building or have less room than the
// default 8.4 m carriageway. These are clearance fits, not survey points.
// "move" and "before" refer to original vertex indices on each OSM way.
const alignments={
  // A1 portico and east approach, A3 shops and northeast service lane.
  1590616678:{width:5,move:{1:[470,-333],2:[485,-329.65],3:[541,-316.95],4:[558.1,-316.3]}},
  733440064:{move:{4:[390.3,-161.1],5:[405.9,-161.2]}},
  1171272459:{width:5,move:{1:[585.2,-290.4],2:[581.2,-267.8]}},
  1171272460:{width:4.5,move:{1:[590.1,-266]}},
  1051428730:{width:8.1,move:{3:[562,62.8]}},
  1590616653:{width:6,move:{1:[575.4,-5.8],2:[587.8,-4],3:[593.4,0.9],4:[591,53],5:[589.3,56.2],6:[586.5,58.5]}},
  1102485690:{width:8,move:{1:[367.2,-338.2]}},
  1590616676:{move:{6:[398.4,-319.8],7:[393,-319.9]}},

  // Academic streets B1–B5. The two narrow links between B2, B3 and B4
  // are single lanes, with bends to clear the corners on both sides.
  // Shift the Tuck Shops lane clear of the parked bike at station 41.
  733440061:{width:7.4,move:{11:[489.4,2.25],12:[436.6,.37],14:[326.4,-3.5],15:[327.6,-33],16:[309.4,-33.3]}},
  733440065:{move:{15:[275.5,-32.25],16:[277.8,-98.3]}},
  734360095:{width:6.3,move:{0:[224,-32]}},
  734360096:{width:3.5,move:{0:[226.55,6.3]},
    before:{1:[[234,6.63],[263,7.95]]}},
  734360097:{width:6,move:{4:[216,1.5]}},
  734360098:{width:6,move:{0:[185.4,0.2]}},
  734360100:{width:3.8,move:{1:[226.5,52]},
    before:{2:[[227.5,34.9],[228.7,12.3],[228.4,8.85]],3:[[222.55,-2],[222.8,-10]]}},
  1102485689:{width:5,move:{3:[113.2,-3.1],4:[108.3,-4.4],5:[106.5,-6.2]}},
  1102483614:{width:8,move:{1:[20.6,-154.9],2:[21.9,-208.7]}},
  1590616698:{move:{1:[-119,-164],2:[-95.5,-161.6],4:[-59,-156.1],5:[-29.5,-139.4],6:[-25.2,-133.4],7:[-34.6,-95.6]}},

  // B3 east side, C3, southern hostel loop and its shared junction.
  734321322:{width:7.2,move:{1:[331,10.5],2:[323.8,58]},
    before:{2:[[331.6,38],[330,48],[327.1,54]]}},
  734360101:{width:8},
  1171107385:{width:8},
  734360102:{width:6.8,move:{3:[189.2,153.7],4:[188.9,162.4],5:[185.3,297.4]},
    before:{5:[[186,261.5]]}},
  744528317:{move:{32:[249,585],33:[256,582],34:[259.5,576],35:[259.6,566.5],36:[255.3,546],37:[252.5,533],38:[250.4,522.9]}},
  1102479411:{width:8.1,move:{7:[240.3,488.3],8:[234.5,485]},
    before:{9:[[223.6,485.1]]}},

  // D2, D6 library approach, D7 and the Shivalik hostel frontage.
  734360099:{move:{27:[-285,-308.3],28:[-280,-311.7],29:[-273.5,-312.2]},
    before:{27:[[-309.9,-254.9],[-291.1,-286.7]]}},
  1102485688:{move:{4:[-177.1,-267.2],5:[-168,-260.4],6:[-161.9,-249],7:[-161.3,-235.7]}},
  1216904612:{width:6.6,move:{3:[-386.4,-189.3],4:[-356.6,-228.4]}},
  1216904613:{width:5.5,move:{7:[-428,-264]}},

  // Sports pavilion, west campus and the northern service courts.
  1102494074:{width:6.2,move:{1:[-465.3,68]}},
  1102495117:{move:{1:[-228.9,-445.3]}},
  1102495118:{move:{0:[-300,-564.1]}},
  1102495120:{width:6.2,move:{13:[-290.2,-363.9],14:[-295.8,-367.9],15:[-297.4,-374.2],16:[-297.6,-417.3]}},
  1171107380:{move:{1:[-594,-305.7],2:[-596.1,-272.5],3:[-597.6,-236]}},
  1171107382:{move:{1:[-662.2,-275.5],2:[-663.6,-239.5]}},
  1590616705:{width:5,branch:[[-312.1,-454.3],[-319.8,-455.7],[-330.8,-455.6],[-335.5,-453],[-340.3,-452.6],[-342.4,-454.2],[-343.1,-455.9],
    [-344,-463.6],[-344.3,-470.2],[-344.2,-482.1],[-344.3,-487.3],[-343.4,-489.6],[-341.8,-490.7],[-339.5,-491]]}
}

// Moving a node on one way must also move every other way that meets it.
// Build the junction table before adding any new bends.
export function alignRoads(roads){
  const moved=new Map()
  const fit=r=>alignments[r.id.split('/')[1]]
  for(const road of roads){
    for(const [i,point] of Object.entries(fit(road)?.move||{})){
      moved.set(String(road.path[i]),point)
    }
  }
  return roads.map(road=>{
    const {width,before,branch}=fit(road)||{}
    const path=road.path.flatMap((p,i)=>[...(before?.[i]||[]),moved.get(String(p))||p])
    // The northern dead end has a single junction, at its first node.
    return {...road,width:width??road.width,path:branch?[path[0],...branch]:path}
  })
}
