"""Project south campus details from the original tour faces onto model UVs."""
from pathlib import Path
from reconstruct import cv, np, detailed

def atlas():
    tex = np.zeros((1224,1408,3), np.uint8)
    def face(view, x, y, w, h, quad):
        tex[y:y+h,x:x+w] = detailed(view,quad,w,h)
    # West return of D1/D2 and the D5 recesses beside the library.
    face('19r',0,0,224,304,[433,304,465,313,465,381,433,374])
    face('19b',224,0,224,304,[381,213,471,239,471,327,381,306])
    face('19r',448,0,256,304,[441,236,458,242,458,303,441,299])
    face('23l',704,0,224,304,[161,281,213,296,213,359,161,345])
    face('23l',928,0,480,304,[673,363,787,344,788,468,674,473])
    face('23l',0,304,416,120,[675,476,787,472,787,499,675,501])
    face('19f',416,304,608,200,[0,204,181,259,181,420,0,394])
    face('19l',1024,304,384,200,[603,359,732,316,732,401,603,429])
    face('19f',0,504,320,120,[867,338,899,332,899,347,867,352])
    face('23l',320,504,160,368,[547,279,620,322,620,518,547,528])
    face('23f',480,504,440,368,[137,124,271,189,271,441,137,418])
    face('23l',920,504,488,80,[703,330,781,312,781,324,703,341])
    face('19f',920,584,488,200,[527,451,567,453,567,501,527,501])
    # Scene 39. The notice has lettering in the photograph itself.
    face('39b',0,880,252,340,[397,387,621,387,616,685,396,682])
    face('39b',252,880,200,340,[19,206,193,207,193,509,21,506])
    face('39r',452,880,512,340,[389,665,705,664,811,908,265,910])
    face('39f',964,880,146,340,[180,368,279,375,279,600,181,602])
    out = Path(__file__).resolve().parents[1]/'campus/photos/south.jpg'
    if not cv.imwrite(str(out),tex,[cv.IMWRITE_JPEG_QUALITY,94]):
        raise OSError(out)

if __name__ == '__main__':
    atlas()
