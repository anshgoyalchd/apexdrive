"""Project unobstructed storeys and entrance details onto separate 3D components.
Run from the project root after the original survey has been downloaded.
"""
from pathlib import Path
from reconstruct import cv, np, detailed

def atlas():
    image = np.zeros((1792, 1536, 3), np.uint8)
    def face(key, x, y, w, h, corners):
        image[y:y+h,x:x+w] = detailed(key, corners, w, h)
    # A1, looking towards the reception from inside the forecourt.
    face('9f',0,0,1536,224,[201,154,700,182,700,245,201,220])
    face('9f',0,224,1536,224,[201,63,702,97,702,157,201,122])
    face('9u',0,448,1536,224,[260,935,682,966,689,1003,249,966])
    face('9u',0,672,1536,224,[294,874,649,903,657,932,285,900])
    face('9f',0,896,640,320,[358,303,566,310,566,416,358,414])
    face('9u',640,896,640,96,[383,829,579,844,581,868,377,850])
    face('5f',640,992,672,224,[157,214,572,215,572,379,157,379])
    face('17f',1312,896,208,368,[410,173,512,210,512,469,410,482])
    face('9f',0,1216,288,192,[847,153,937,157,937,213,847,210])
    face('9f',288,1216,288,192,[847,229,937,231,937,288,847,286])
    face('18f',576,1216,688,304,[356,362,616,405,616,490,356,456])
    face('9f',0,1410,544,104,[189,522,664,520,775,570,67,577])
    face('23f',1272,1268,220,260,[131,58,275,149,275,434,131,404])
    face('23f',0,1536,520,192,[435,427,577,454,577,501,435,522])
    face('23f',520,1536,544,96,[435,411,522,430,522,445,435,427])
    face('23f',1064,1536,128,240,[4,2,111,16,115,254,4,218])
    face('15l',1192,1536,336,156,[398,293,450,294,450,318,398,318])
    dst = Path(__file__).resolve().parents[1]/'campus/photos/reception.jpg'
    if not cv.imwrite(str(dst), image, [cv.IMWRITE_JPEG_QUALITY,92]):
        raise OSError(dst)

if __name__ == '__main__':
    atlas()
