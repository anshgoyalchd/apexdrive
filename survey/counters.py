"""Project sign and counter panels from CU street panoramas for the game."""
from pathlib import Path
from reconstruct import cv, np, detailed

# Face, top left, top right, bottom right, bottom left. Keep shoppers,
# signposts and trees out of the textures where they cross the openings.
signs=[
    ('40b',[593,480,694,483,694,495,593,494]),
    ('40b',[742,459,806,464,806,483,742,478]),
    ('40b',[810,452,863,466,863,479,810,469]),
    ('40l',[5,470,134,474,134,493,5,490]),
    ('16b',[764,466,918,467,918,501,764,501]),
    ('16l',[50,486,100,488,100,503,50,502]),
    ('16l',[179,489,218,491,218,505,179,503]),
    ('41f',[378,477,424,476,424,493,378,494]),
    ('41f',[146,472,177,469,177,487,146,489]),
    ('41f',[186,467,218,466,218,484,186,486])
]
panels=[
    ('40b',[592,526,658,526,658,558,592,559]),
    ('40b',[596,495,659,496,659,524,596,524]),
    ('40l',[35,496,111,496,111,526,35,526]),
    ('40l',[5,531,110,530,110,551,5,551]),
    ('40l',[140,519,191,519,191,548,140,548]),
    ('40b',[682,496,732,498,732,524,682,521]),
    ('41f',[484,493,523,492,523,533,484,533]),
    ('41f',[271,485,283,484,283,524,271,524]),
    ('41f',[530,490,587,488,587,502,530,504]),
    ('41f',[197,491,219,491,219,512,197,512])
]

if __name__=='__main__':
    sheet=np.zeros((900,960,3),np.uint8)
    for i,(sign,panel) in enumerate(zip(signs,panels)):
        x,y=(i%3)*320,(i//3)*224
        sheet[y:y+72,x:x+320]=detailed(*sign,320,72)
        sheet[y+72:y+224,x:x+320]=detailed(*panel,320,152)
    dst=Path(__file__).resolve().parents[1]/'campus/photos/counters.jpg'
    assert cv.imwrite(str(dst),sheet,[cv.IMWRITE_JPEG_QUALITY,94])
