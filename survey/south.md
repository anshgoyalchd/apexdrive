# South campus review

The [university student services directory](https://www.cuchd.in/dsaa/students-welfare.php) lists D1 through D8 and locates the D-block service centre in D4, room 111. The directory confirms the block names. The supplied map and the following [tour](https://iviewd.com/cu2/) views provide the placement evidence.

| Location | What the model uses | Limits |
| --- | --- | --- |
| D1 | [23 left](https://iviewd.com/cu2/?startscene=23) shows the signed staircase, double-height column line and staggered small upper windows. A finned tower stands near D7. | The sign identifies one frontage within the D2 polygon. Its internal boundary is unknown. |
| D2 | The gallery at the edge of [23 back](https://iviewd.com/cu2/?startscene=23) agrees with [2 left](https://iviewd.com/cu2/?startscene=2). Bands of glass, cream corridors and red infill alternate. | The street view does not establish where a D2 sign would go. |
| D3 and D4 | [40 front](https://iviewd.com/cu2/?startscene=40) shows the pair of signed brick ends with light stair cores and narrow staggered openings. The map supplies the turns in D4’s footprint. | The parking lane is estimated. The façade behind the trees is partly hidden. |
| D5 | [19 back](https://iviewd.com/cu2/?startscene=19) shows recessed window bays beside projecting brick ends across the walk from D6. | Association with D5 uses the footprint and viewing direction. A sign and portico could not be established on this face. |
| D6 | [19](https://iviewd.com/cu2/?startscene=19) and [39 front](https://iviewd.com/cu2/?startscene=39) show the column line, triangular beams, brick screens and hedged terrace. [Architecture Hunter](https://awards.architecturehunter.com/aha-winner/chandigarh-university-d-6/) describes the two interlocking triangular volumes and the dining, library and guest-house levels. | The geometry behind the screens is simplified. |
| D7 | [23 left](https://iviewd.com/cu2/?startscene=23) supplies the actual entrance sign and perforated screen. [19 front](https://iviewd.com/cu2/?startscene=19) shows glazed connectors between brick wings on columns. | Wall heights are estimated from the visible floor count. |
| D8 | [Aerial 2](https://iviewd.com/cu2/?startscene=2) and [23 front](https://iviewd.com/cu2/?startscene=23) show the MAKA banner, narrow window strips, stair, entrance and tall fins. | D8 was absent in the map. The footprint depth and the rear are estimates. |
| Auditorium passage | [39](https://iviewd.com/cu2/?startscene=39) faces D6. The brick stair enclosure behind the directory corresponds to relation 22789702. The open walkway follows the canopy outline of way 1590616687. | The directory and camera are positioned along the stair-tower to D6 axis. Roof height, pillars and beam spacing are approximations. |

[south.py](south.py) extracts the panels from the saved cube faces. The projections are used on separate pieces of geometry in [south.js](../campus/south.js) and [west.js](../campus/west.js). Some distant windows have few source pixels, so repeated neighbouring bays use the same material. Signage printed inside the photographs is preserved once.
