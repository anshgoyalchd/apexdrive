# Chandigarh University campus reconstruction

The comparison steps require the optional local `.survey` archive, which is excluded from Git. Build the game with `npm ci` and `npm run build`. Start the server with `npm start` and open [the campus ride](http://127.0.0.1:4173/#campus). Press Esc and choose **Compare with 360°**. Choose **Tuck Shops** and drag left and right to compare the shop signs, clock, palms, road and A3. Try **Main Gate**, **Art Block** and **Sports Field** for other viewpoints. Select **Back to map** to return to the same ride.

## Coverage and limits

The white security boards at Gate 1, cones on the approach and wheeled barriers near the workshops are based on tour faces 03f, 04b and 16b. Student routes connect mapped footways, clear sections of pavement, shop counters and modelled entrance steps. The additional zebra crossings, sliding doors at A1 and A2, lifting arms, guard patrols and student schedules are gameplay additions. Class visits take place off camera.

The ride uses 76 supplied footprints and an estimated D8 footprint. [The iViewD tour](https://iviewd.com/cu2/) supplied 39 panoramas in the local capture, with 936 base tiles assembled into 234 faces and 245 extra zoom tiles. Twelve cameras have a survey fit. The manual review adds 13 estimated viewpoints, 10 building or area markers and four photos without a reliable map position. In total, 25 photos have a split view.

Choose **Esc → Ride to block** to start on a nearby street looking at a block. Starting to ride returns the camera to the direction of travel. **Compare with 360° → Location** explains what was identified. A filled dot marks a camera, a translucent circle indicates an approximate area, and a missing map indicates an unplaced view. The linked tour for a block can show a nearby junction or aerial view.

### Block review

The [shop and parking review](shops.md) describes the photographed counters and occupied parking areas. The [south campus review](south.md) describes the evidence for individual wings, signs and the arcade. The [photo inventory](../campus/photos/README.md) links to the source projections. Where a roof sign cannot be seen, a name in the ride menu alone does not establish a sign on that wall.

| Block | Tour stations and visible details | Remaining uncertainty |
| --- | --- | --- |
| A1 | [9](https://iviewd.com/cu2/?startscene=9) shows the front steps, split side flights, brick towers, roof sign, windows and palm rows. [5](https://iviewd.com/cu2/?startscene=5) shows a glazed entrance under a canopy. | The north driveway association and its dimensions are inferred. |
| A2 | [10](https://iviewd.com/cu2/?startscene=10) shows the signed façade, red window frames, stairs and landing. | Side and rear walls follow the map. |
| A3 | [41](https://iviewd.com/cu2/?startscene=41) shows the sign and shop approach. | Recess depth and some shop bays are estimated. |
| B1 | [15](https://iviewd.com/cu2/?startscene=15) shows the small Academic Block-1 inscription above the central windows. The entrance has a separate university name. | The rear elevation is inferred. |
| B2 | 15 left shows Hotel Management and Corner Café. 46 and 63 are interiors. | The canopy is shortened for road clearance. The [hospitality facilities](https://www.cuchd.in/uithm/hospitality/bsc-hhm-labs.php) marker represents the building. |
| B3 | [16](https://iviewd.com/cu2/?startscene=16) shows the welfare stairs, flower pots and opposite counters. 22 shows the desks. The [university directory](https://www.cuchd.in/dsaa/students-welfare.php) links student services to B3. | The precise roof plaque position is unknown. |
| B4 | [17](https://iviewd.com/cu2/?startscene=17) shows the paired columns, stone bases and lateral steps. 48 is the DST lobby. The [IEEE venue listing](https://ieeeday.org/venue/bldg-block-b4-kalpana-chawla-centre-chandigarh-university-gauran-chandigarh-university-gauran-mohali-punjab-india-141003/) links 34 to B4. | Estimated portico placement and lobby marker. |
| B5 | [18](https://iviewd.com/cu2/?startscene=18) shows the Legal Studies screen, entrance and curved wing. [CU Legal Studies](https://www.cuchd.in/uils/legal-studies/bcom-llb-activities.php) describes a law event in room 401 of B5. | The supplied footprint says DACA. The placement of the entrance uses the surrounding buildings in aerial 2. |
| C1 | 21 and 69 show the west and north faces. | Estimated shop placements. |
| C2 | The upper wall is visible beyond C1 in 69. The map supplies the footprint. | The entrance and sign are inferred. |
| C3 | [69 right](https://iviewd.com/cu2/?startscene=69) shows a single sign, alternating paired and single window bays and six narrow openings across the stair core. The jamb positions use intersections with the mapped wall. | Tree cover obscures the lower levels. |
| D1 | [23](https://iviewd.com/cu2/?startscene=23) left shows the colonnade and D1 sign. | Treated as the northeast frontage of the combined D2 footprint. The internal division is unknown. |
| D2 | The map, aerial 2 and the rear of 23 support the gallery and alternating bands of glazing and brick. | No verified roof board. |
| D3 | [40](https://iviewd.com/cu2/?startscene=40) shows the second signed stair tower on the parking approach. | Window and tower spacing estimated. |
| D4 | 40 shows the first signed tower. | The far side is beyond the street view. |
| D5 | The view opposite D6 in 19 shows the projecting brick ends and recessed windows west of D4. | The footprint and heading support this identification. No verified roof board. |
| D6 | [19](https://iviewd.com/cu2/?startscene=19) shows the Star Library columns, screen and triangular soffit. [The architectural description](https://awards.architecturehunter.com/aha-winner/chandigarh-university-d-6/) supports the ground-floor dining atrium in 20 and guest accommodation above. | The exact room in 13 is unknown. |
| D7 | 23 left shows the signed projecting screen. | Entrance depth estimated. |
| D8 | [2](https://iviewd.com/cu2/?startscene=2) and 23 show vertical fins, a blue MAKA banner and the stepped opening. | Footprint inferred from these views. Depth and rear extent are unverified. |

### All 27 additional views

The location records in [central.json](central.json), [west.json](west.json) and [matches.js](../campus/matches.js) include the visible features used for each decision. The 12 original survey poses remain in the generated catalog. Scene 9 uses a display correction for the horizontal door sill. [manual.py](manual.py) fits six of the new viewpoints to selected corners of the model. This measures agreement with the reconstruction and gives no independent guarantee of location accuracy.

| Coverage | Stations |
| --- | --- |
| Estimated camera with split view | 2, 5, 16, 17, 18, 19, 23, 30, 39, 40, 52, 70, 72 |
| Building or area only | 20, 22, 34, 46, 48, 75, 76 |
| Possible building | 13, 63, 71 |
| Unplaced | 24 aircraft hangar, 44 Block 5 auditorium, 60 Computing lobby, 62 patent wall |

### Follow-up on the 17 uncertain views

| Views | Result and limits |
| --- | --- |
| 39 | The stair tower behind the directory and the view towards D6 place the camera in the [covered arcade](https://www.openstreetmap.org/way/1590616687). Column spacing and hedges are estimated from the photograph. |
| 52 | [Hostel fitting](hostels.py) compares 19 roof-edge observations with six mapped NC buildings. The best estimate puts the camera between NC4 and NC5 at x 117.5, z 523.11. The estimated roof height is 37.47 m. These values are model inputs, with no independent survey of the courtyard. |
| 70 | The [mapped pedestrian tunnel](https://www.openstreetmap.org/way/1590616681) and the buildings above the stairs support the northern landing. The [southern footpath](https://www.openstreetmap.org/way/1590616680) constrains the far exit. Its stair design is inferred from the north entrance. The central motorcycle ramps, widened approaches and directional signs are gameplay additions. The 4.17 m drop is estimated. |
| 75 and 76 | [CU’s accreditation report, page 706](https://www.cuchd.in/usb/business-management/brochure/sar_mba.pdf#page=706), shows geotagged badminton and boxing facilities beside the sports track. The markers identify the reference photos. The panorama cameras may have been several metres away. |
| 20, 22, 34, 46 and 48 | The D6 dining area, B3 welfare desk, B4 Kalpana Chawla Centre, B2 Corner Café and B4 DST lobby have building-level evidence as listed above. The points do not specify an indoor camera orientation or a floor plan. |
| 13, 63 and 71 | Upper D6 guest rooms, B2 hospitality training and Food Republic near C1 are plausible matches. The [hospitality facilities list](https://www.cuchd.in/uithm/hospitality/bsc-hhm-labs.php) and [dining guide](https://blog.cuchd.in/2026/07/best-eating-spots-chandigarh-university.html?m=0) identify venues. The interior photos do not establish their rooms. |
| 24, 44, 60 and 62 | The aircraft and lab signs do not identify a workshop footprint. The flat-floor Block 5 auditorium differs from the tiered D1 auditorium. A current Computing address cannot locate the old South Block lobby. The patent corridor mentions Project Lab 2 without a block code. These photos remain available with no assigned coordinates. |

Road alignments use the same geometry for drawing, navigation and collision checks. The rear canopy at A1 is open to traffic. Original junctions are retained. [Road tests](../road-clearance.test.js) check the paved width and verge against walls and water. [Scenery tests](../scenery-clearance.test.js) check low geometry and collision volumes at entrances, kiosks, landmarks and parked vehicles. Tree types, some shop signs and buildings outside the photographed areas remain approximations.

| Area | Evidence used for the model |
| --- | --- |
| Gate 1, A1 and administration | [Aerial](https://iviewd.com/cu2/?startscene=0), [outside](https://iviewd.com/cu2/?startscene=3), [inside](https://iviewd.com/cu2/?startscene=4) and [A1 passage](https://iviewd.com/cu2/?startscene=9) views constrain tower, piers and roofs. |
| A2, A3, B1–B3 and shops | [Aerial](https://iviewd.com/cu2/?startscene=1), [A2](https://iviewd.com/cu2/?startscene=10), [Central Passage](https://iviewd.com/cu2/?startscene=15), [amphitheatre](https://iviewd.com/cu2/?startscene=26) and [shops](https://iviewd.com/cu2/?startscene=41) establish common corners. Two matched corners define the shop line. Single-view projections onto the ground or wall estimate other details. |
| C1 and water tower | [Intersection](https://iviewd.com/cu2/?startscene=21) and [ground](https://iviewd.com/cu2/?startscene=69) views constrain the building corner and tank. C3 uses a single view and map constraints. |
| Pavilion and football | [Sports field](https://iviewd.com/cu2/?startscene=73) gives a single-view estimate using the mapped building and assumed goal dimensions. The [inside view](https://iviewd.com/cu2/?startscene=72) supplies brickwork and signage. |

This is a sparse exterior reconstruction. The game keeps the [OpenStreetMap](https://www.openstreetmap.org/#map=17/30.769/76.573) footprint edges for collision stability. It uses estimated geometry to close gaps. Turning a camera in place adds coverage but no stereo baseline. A dense survey would require overlapping images from separate positions along streets, behind buildings and above roofs, plus independent scale and position checks. Lighting and vegetation differ between captures and the game.

## How it works

1. [cubes.py](cubes.py) assembles exported panorama tiles. It treats all six cube faces as one camera with 90° faces. The saved faces are already assembled under `.survey/cube/NN` and indexed in `.survey/catalog.json`. The temporary source manifests used for assembly are unnecessary for subsequent runs.
2. [match.py](match.py) computes RootSIFT descriptors, compares all 741 station pairs and checks reciprocal matches. [solve.py](solve.py) fits camera poses and shared heights against manually identified map features using a robust loss and approximate camera-height priors. Positions are local metres east, up and south of the supplied map origin.
3. [reconstruct.py](reconstruct.py) triangulates matched rays, rejects points behind cameras and enforces a minimum 12° baseline angle. It also verifies corresponding façade patches with a forward and reverse search. Maximum allowed image error is 9 pixels for control landmarks, 6 for patches and 5 for free matches, normalized to a 1,024-pixel face.
4. [campus.ply](campus.ply) contains 142 filtered points including 29 manually identified landmarks, 108 patch matches and 5 RootSIFT matches. The median maximum image error per track is 3.21 pixels and the 95th percentile is 7.13. These are in-sample alignment statistics. They do not provide an independent estimate of distance accuracy. The full observations and poses are saved in `.survey/model.json`.
5. The offline build embeds [reconstruction.json](../campus/reconstruction.json) and the [photo sheets](../campus/photos/README.md). [Planting](planting.py) projects green canopy candidates from the three aerial views. The game filters candidates against streets, buildings and open spaces. Street views supply additional planted rows. Trunk positions, heights and crown shapes are approximations.

## Rebuild and verify

From the project root, use a Python environment with NumPy 2.3.5, SciPy 1.15.3 and opencv-python-headless 4.11.0.86. The current workspace already contains the assembled faces, zoom tiles and feature cache. Keep the local `.survey` folder when reprocessing. The game itself needs no Python installation.

```powershell
python survey/match.py
python survey/reconstruct.py
python survey/frontage.py
python survey/elevations.py
python survey/south.py
python survey/counters.py
python survey/planting.py
python survey/hostels.py
python survey/manual.py
python survey/verify.py
npm run build
npm test
npm start
```

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [tour photos](https://iviewd.com/cu2/) and their derivatives have separate rights. Permission for public redistribution has not been verified.
