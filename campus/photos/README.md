# Campus photo sources

The [Chandigarh University 360° tour on iViewD](https://iviewd.com/cu2/) supplied the 17 original JPEG tiles below. The game now uses the Gate 1 panel from the higher resolution sheet instead of the original tower crop. [The materials module](../materials.js) samples the other tiles for repeating surfaces.

The new `survey.jpg` sheet packs 21 perspective-corrected areas from the tour. [The reconstruction script](../../survey/reconstruct.py) lists each scene, face and source quadrilateral. These include the gate, entrances, roofs, mural, signs, sports stand and windows. [Reconstruction notes](../../survey/README.md) describe which dimensions the photographs support.

The other sheets use the same captured faces and their available zoom tiles. Each linked script records the source face and the four corners used for each projection.

| Sheet | Where the projections are used |
| --- | --- |
| [reception.jpg](../../survey/frontage.py) | A1 front steps and brick wings, B2 hospitality entrance, Legal Studies and D8 |
| [elevations.jpg](../../survey/elevations.py) | 22 panels for A, B and C block windows, entrances, NC residences, the courtyard and the pedestrian underpass |
| [south.jpg](../../survey/south.py) | D-block glazing, brick screens, signs, columns, floors and directory |
| [counters.jpg](../../survey/counters.py) | Ten paired sign and counter regions from the workshops and south parking approach |

### Original tiles

| Local file | Panorama | Tile within the panorama | Material |
| --- | --- | --- | --- |
| tower.jpg | Main Gate | f/l2/2/l2_f_2_2.jpg | Gate 1 lettering and crest |
| asphalt.jpg | Main Gate | d/l1/1/l1_d_1_1.jpg | Asphalt aggregate |
| a1.jpg | Inside Campus | f/l3/3/l3_f_3_5.jpg | Red and white A1 window bays, gate masonry |
| screen.jpg | Inside Campus | f/l3/3/l3_f_3_3.jpg | Perforated brick screens |
| gardens.jpg | Inside Campus | f/l3/4/l3_f_4_6.jpg | Shrub backing |
| creative.jpg | [Tuck Shops](https://iviewd.com/cu2/?startscene=41) | f/l2/2/l2_f_2_2.jpg | Creative Foods sign and menu |
| stationery.jpg | Tuck Shops | f/l2/2/l2_f_2_3.jpg | Stationery sign, shutter and counter |
| footpath.jpg | Tuck Shops | f/l2/3/l2_f_3_2.jpg | Forecourt paver detail |
| a3.jpg | Tuck Shops | l/l2/2/l2_l_2_3.jpg | A3 window bays |
| a2.jpg | [Academic Block A2](https://iviewd.com/cu2/?startscene=10) | f/l2/1/l2_f_1_2.jpg | Red cladding and blue window groups |
| central.jpg | [Central Passage](https://iviewd.com/cu2/?startscene=15) | f/l3/2/l3_f_2_2.jpg | Ivory façade and recessed strip windows |
| forecourt.jpg | Central Passage | f/l2/2/l2_f_2_2.jpg | Lawn |
| topiary.jpg | Central Passage | l/l3/3/l3_l_3_5.jpg | Broadleaf foliage |
| d-block.jpg | [Star Building](https://iviewd.com/cu2/?startscene=19) | f/l2/2/l2_f_2_3.jpg | D Block brick and narrow window bays |
| star.jpg | Star Building | f/l2/2/l2_f_2_1.jpg | Library perforated masonry and hedges |
| hostel.jpg | [Hostels](https://iviewd.com/cu2/?startscene=52) | f/l3/2/l3_f_2_3.jpg | Lattice screens and windows |
| sandstone.jpg | Hostels | f/l3/3/l3_f_3_3.jpg | Terracotta retaining walls and steps |

The tour imagery is separate from the Poly Haven assets. Redistribution rights for the photographs have not been verified.

## Supplemental scans

The grass detail, brick paving grain, and leaf colour and opacity maps use the 1K JPEG versions of [Grass Ground](https://polyhaven.com/a/grass_ground), [Red Brick Pavers](https://polyhaven.com/a/red_brick_pavers) and [Tree Small 02](https://polyhaven.com/a/tree_small_02) from Poly Haven (CC0). These provide surface detail at riding distance. They do not identify the species of each campus tree.
