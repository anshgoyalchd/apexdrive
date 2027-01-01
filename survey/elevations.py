"""Perspective rectification of storeys, doors and masonry from the CU capture."""
from reconstruct import detailed, cv, np, root, size
import json
dst=root.parent/'campus'
sheet=np.zeros((2048,2048,3),np.uint8)
sections={}
x=y=height=0
def face(key,source,w,h,points):
    global x,y,height
    if x+w+8>2048:
        x=0
        y+=height+8
        height=0
    patch=detailed(source,points,w,h)
    assert y+h+8<=2048
    sheet[y:y+h+8,x:x+w+8]=cv.copyMakeBorder(patch,4,4,4,4,cv.BORDER_REPLICATE)
    sections[key]=[x+4,y+4,w,h]
    height=max(height,h)
    x+=w+8

# Use the unobscured upper windows. Lower rows include a tree and the
# courtyard lamp that should appear only once across the whole elevation.
face('redBay','10f',336,150,[390,191,497,204,497,243,390,232])
face('artGlass','10f',480,200,[405,447,532,448,532,503,405,503])
face('paleBay','41l',432,166,[881,375,963,370,963,393,881,397])
face('artHall','41l',512,197,[653,488,737,487,737,514,653,514])
face('office','16f',736,195,[342,375,602,381,602,457,342,452])
face('welfareBay','16f',560,176,[340,45,607,65,607,142,340,124])
face('granite','16f',384,96,[311,491,475,490,475,526,311,527])
face('academic','15l',496,198,[244,149,306,161,306,188,244,179])
face('annexe','15l',424,172,[60,71,155,96,155,128,60,111])
face('b4Brick','17f',264,234,[422,287,501,305,501,361,422,345])
face('lawWall','18f',176,460,[140,59,207,89,207,465,140,457])
face('cBay','69r',496,182,[662,325,721,317,721,334,662,341])
face('cStair','69r',256,161,[486,347,521,343,521,365,486,369])
face('faculty','69f',320,146,[355,335,399,354,399,368,355,351])
face('tower','69f',192,477,[449,371,484,365,484,435,449,435])
face('ncWall','52b',640,335,[112,31,397,30,397,177,112,178])
face('jaali','52b',112,178,[208,32,244,32,244,102,208,103])
face('ncDoors','52f',352,174,[2,217,242,240,242,315,2,300])
face('gardenStone','52f',346,113,[502,308,632,302,632,331,502,337])
def landing(key,side,w,h,points):
    face(key,'70'+side,w,h,[v*size(70)/448 for v in points])
landing('sandWall','r',300,280,[240,84,416,24,416,318,240,283])
landing('tunnelBrick','f',300,170,[300,218,441,185,441,319,300,264])
landing('sandFloor','f',300,162,[36,306,169,306,195,408,5,408])
print(len(sections),'panels',y+height)
cv.imwrite(str(dst/'photos/elevations.jpg'),sheet[:y+height+8],[cv.IMWRITE_JPEG_QUALITY,93])
(dst/'elevations.json').write_text(json.dumps(sections,indent=2)+'\n')
cv.imwrite(str(root/'facades-check.jpg'),cv.resize(sheet[:y+height+8],(812,int((y+height+8)*.4))))
