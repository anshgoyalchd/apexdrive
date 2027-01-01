# Apex Drive · Driving guide

[Setup](../README.md#run-locally) · [Campus](#university-motorcycle-ride) · [Manual gearbox](#five-speed-manual) · [Graphics](#graphics-and-power) · [Collisions](#collisions) · [Drifting](#drifting)

After building, open **Apex Drive.html** in a WebGL 2 browser to play offline. It includes the engine, game code, textures and interface. The smaller index.html uses game.js and style.css from the same directory.

Campus opens by default. Select **City · Drive car** to start in automatic. Drive freely or press Esc and select **Start checkpoint sprint**. Pass through six amber gates in order. The timer starts when the car starts moving. The minimap marks the next gate. The fastest finish is saved when browser storage is available.

## University motorcycle ride

Select **University · Ride bike** or open [Chandigarh University](http://127.0.0.1:4173/#campus) while the local server is running. **City · Drive car** returns to the original game. Switching maps starts a new ride.

At **Gate 1**, ride between the security boards. The arm for your lane lifts automatically. At the zebra crossing beyond the gate, a guard raises a hand while students cross and waves you through once the crossing clears. Brake with **S** and wait for the signal. You control the bike throughout.

Watch students enter and leave **A1** through the sliding doors, order food at **Tuck Shops** and continue on foot to their next destination. Students look for the bike before crossing and can hurry to clear the road. Trips continue off camera. Class attendance is simulated behind the doors and people have no impact damage.

Use **W** for throttle, **A/D** to lean, **S** to brake and **Space** to stop in a straight line. Hold **S** after stopping to walk the bike backwards. The motorcycle shifts automatically through six gears and has an **80 km/h** speed limit throughout the university. The city car retains its original top speed. **C** cycles between chase, helmet and wide views. **R** returns to your selected start.

For a drift, press **Esc** or tap the minimap and choose **7 Parking · Drift**. Accelerate to about **40 km/h**, then hold **W + A + Space** for a left circle. Use **D** instead of **A** to slide right when you have room. On touchscreens hold **Gas**, a direction and **Drift**. The rear wheel starts to slide on asphalt above 23 km/h. Ease off the throttle to tighten the circle. Release **Space** and straighten up to regain grip.

Press **Esc** or tap the minimap to jump to any of 14 starts. Try **8 Tuck Shops** for the A3 approach or **9 Fountain Park** for the amphitheatre. The CU virtual tour link in the pause menu opens a reference panorama for the nearest start. These links require an internet connection. The game and all textures run offline.

**13 Underpass N** starts on the C Block side and heads toward the hostels. **14 Underpass S** starts on the hostel side and heads toward C Block. Hold **W** to follow the ramps and tight bend. **A/D** override the steering assist. The bike slows automatically inside the passage. The road above remains open.

Select **Esc → Ride to block** to visit any of 19 academic blocks. With the optional local panorama archive installed and the server running, open **Esc → Compare with 360°** to browse the 39 captured panoramas. Drag to look around and scroll to zoom. The 12 survey fits and 13 estimated camera positions support split views. Ten more photos have a building or area marker and four have no reliable location. Choose **Location** to see the evidence and uncertainty for a photo. **Back to map** returns to your paused ride. The viewer loads one panorama at a time from the local `.survey` folder and requires files excluded from this repository and the offline build.

Drag the view to look around. When stopped, release to keep that view. Double-click to centre it or start riding to follow the bike again. Hold **Q** or **E** for a quick side view. **C** switches to helmet view for a closer look at the shop signs.

### How closely the ride matches CU

The orange boundary encloses a finite 1.48 × 1.31 km area including the nearby approach roads. The supplied campus data has 76 building footprints, 122 road features and 19 paths. The additional [grounds data](../campus/osm-reference.json) contains 39 mapped features and 11 public location markers. These include 17 parking areas, the two water features, sports facilities and gardens. This extract retains the original OpenStreetMap IDs in local coordinates. Coordinates use metres east and south of 30.769° N, 76.573° E. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. [View the source map](https://www.openstreetmap.org/#map=17/30.769/76.573).

The campus combines mapped footprints, [sparse photogrammetry](../survey/README.md) and [photographed materials](../campus/photos/README.md) from the [CU virtual tour](https://iviewd.com/cu2/). The tour and [CU dining guide](https://blog.cuchd.in/2026/07/best-eating-spots-chandigarh-university.html?m=0) give exterior details and outlet names. The fitted geometry constrains selected buildings, the gate, shop row and water tower. Other heights, entrances, road widths, kerbs, pitch markings, parked vehicles, trees and landscaping remain estimates. Some windows and vegetation repeat. The practice apron near Gate 1 is a gameplay addition. The model covers exteriors on flat terrain.

## Five-speed manual

Choose **Esc → Settings → Transmission** to switch to manual. The engine starts at idle in neutral. Hold **Shift**, tap **1**, then press **W** as you release Shift. For a slower start, hold **F** as you release Shift to keep the clutch at the bite point. Let the car roll, then release F. On a touchscreen, hold **CLUTCH**, tap a gear, then press **GAS** as you release **CLUTCH**.

Lift off W and hold Shift to change gear. Select the new gear, release Shift and get back on the gas. The gearbox passes through neutral while the synchronizer matches shaft speed. For a smooth downshift, briefly tap W with the clutch down to bring engine RPM near the **MATCH** value on the dial. The game blocks downshifts that would exceed 7,600 RPM.

Press the clutch before stopping or the engine can stall. Hold Shift and press **I** to restart, then choose first gear before driving away. On touchscreens, hold the clutch and tap the stall message. To back up, stop, hold Shift, select **B** and use W as you release the clutch.

If the car bucks under throttle at low RPM, ease off and shift down. Trying to shift without the clutch briefly interrupts power and leaves the previous gear selected. Releasing the clutch with the engine spinning too fast makes the car surge forward in a forward gear. Too few revs cause a tug in the other direction. At a crawl the engine can stall and bring the car to a sharp stop.

The city defaults to five-speed automatic. Change modes under **Esc → Settings → Transmission**. In automatic, W drives forward and holding S after a stop selects reverse. Resetting or starting a sprint keeps your current mode.

Selecting reverse switches to a mirrored rear camera in either transmission mode. Press **C** or tap the camera button to switch between the bumper view and an elevated parking view that shows the entire car. Both show steering guides. Leaving reverse restores your driving camera. The game remembers your reverse view until you reload.

| Control | Action |
| --- | --- |
| W / ↑ | Throttle |
| S / ↓ | Brake |
| Shift or X | Hold clutch down |
| F | Hold partial clutch |
| 1–5 / N / B | Select a forward gear, neutral or reverse with clutch down |
| Q / E | Shift down or up with clutch down |
| I | Restart in neutral or with clutch down |
| A D / ← → | Steer |
| Space | Handbrake / initiate drift |
| C | Chase, wide, or hood camera |
| V | Inspect the latest impact while stopped and out of reverse |
| R | Repair and return to a lane or restart the sprint |
| M | Toggle sound |
| Esc or P | Pause, switch mode, change graphics or toggle fullscreen |

Touch controls appear on touchscreens and narrow screens. Use landscape orientation for a wider view. Sound starts after the first keyboard or pointer input.

## Graphics and power

Press **F3** or enable **Settings → Performance monitor** while paused to display FPS, frame time, CPU render submission time, sampled GPU draw time, JavaScript heap usage, draw calls, triangles and render size. Unsupported measurements show N/A. These are game metrics, not system-wide usage percentages.

### Advanced Windows monitoring

Run `npm start` from the project directory and open [the local game](http://127.0.0.1:4173/). In **Esc → Settings → Monitor detail** select **Game + hardware**. This turns on the display. **F3** hides or restores it. Select **Game only** to return to the browser counters. The standalone HTML and hosted copies do not collect hardware data.

Readings cover the whole PC. The local Node server measures CPU load and used/total physical RAM. On Windows, its read-only helper uses built-in Windows PowerShell and .NET Framework to read GPU performance counters, dedicated and shared memory, and supported driver sensors. It displays the adapter with the busiest engine, which can change during play. Integrated graphics may use mostly shared memory. Dedicated capacity on such devices can be reserved system RAM.

CPU package temperature (or hottest core), GPU temperature, power and fan speed depend on available providers. If [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor) or OpenHardwareMonitor is already running with WMI sensors available, the helper reads them as well. **Zone max** is the hottest thermal zone reported by Windows. Its physical location can vary by device. CPU and GPU fields stay at N/A unless a component sensor supplies a reading. No administrator prompt, sensor driver installation or hardware control is part of the game. The worker stops after about six seconds without requests. The server only accepts monitor requests from the local game origin. No telemetry is uploaded.

### Graphics settings

Press **Esc** and open **Settings → Graphics & weather** to select a preset or customize individual settings. Changes to rendering resources restart the drive. The choice is saved when browser storage is available.

Choose a time of day or enable the daylight cycle. Rain gradually reduces grip and the road takes time to dry. The original lighting and clear weather are the defaults.

| Preset | Driving cap | Parked cap | Best use |
| --- | --- | --- | --- |
| Auto | Up to 60 fps | 5–12 fps | Default on a fresh install. Starts at Low or Medium and adapts to sustained load |
| Medium | 60 fps | 12 fps | Everyday driving |
| Low | 30 fps | 10 fps | Lower power use and heat |
| High | 60 fps | 15 fps | Sharper shadows, wet-road reflections and a higher resolution limit |
| Ultra | 60 fps | 15 fps | Larger displays and sharper shadows |
| Cinematic | 60 fps | 20 fps | Highest resolution and reflection budgets |

**Lens and lighting** adds bloom, color grading and adjustable speed blur on Medium. High and above also enable depth-based ambient occlusion, sun shafts and wet-road planar reflections. Set **Speed blur %** to zero for a sharp image at speed. Low skips the lens passes, as do devices without HDR render target support.

The game adapts 3D resolution to sustained frame rate drops. The instruments keep their original resolution and physics still runs at 120 Hz. Pausing or hiding the tab stops rendering, simulation and audio until you resume.

## Steering

Tap left or right for small adjustments. At low speeds the steering turns faster and the wheels turn farther. Hard turns at speed can make the car slide, squeal and leave tire marks. Ease off and unwind the steering to regain grip. For a tight junction, brake on approach and ease back onto the accelerator as you turn.

## Collisions

Use **Esc → Settings → Car damage** to turn damage off or on. Switching it off repairs the car in place, restores power, and prevents further damage and wrecks. Impacts still stop or deflect the car. The setting is saved for future drives.

To push a stopped car, line up your bumper and hold **W** or **GAS**. Use first gear in manual. The engine loads up and the tires start slipping before the other car moves. Pushing across its tires takes more effort than pushing from behind. A curb or another car can block it.

At higher closing speeds, both vehicles take part in the impact. A centered hit mainly pushes the struck car along the road. A hit near a corner also rotates it. Skidding traffic can hit curbs and other cars. The **Car damage** switch controls dents on both vehicles while leaving momentum transfer active.

At 100% damage the car catches fire and explodes. On the **Wrecked** screen, choose **Restart now**, press **R** or **Enter**, or wait 10 seconds. A wreck during a sprint restarts that sprint. The countdown pauses while the tab is hidden.

Press **Esc** to explore the interactive controls. Pick a topic and select a tile or press a driving key to see its action without moving the car.

Damage depends on relative speed into the surface, impact direction and the mass involved. Glancing blows leave smaller dents than direct hits at the same road speed. Impacts shake the camera and can trigger a short vibration on supported devices. Accumulated damage reduces power under acceleration. Stop and select **INSPECT** or press **V** to see the struck area. Press **R** or choose **Repair and reset car** in the pause menu to restore the car. Resetting during a sprint restarts the run.

Tap S or ↓ to trim speed. Hold for about 0.3 seconds to build full brake pressure. The brakes ease off near a stop and take priority over the throttle at the wheels. Space brakes both axles with extra rear braking for deliberate slides.

## Drifting

For a short slide, steer and tap **Space** or **DRIFT** for about 0.15 seconds. Release the handbrake, feed in power and briefly countersteer to catch the rear.

For a fast right-angle turn, hold **A or D + Space** together, or hold a direction and **DRIFT** on touch. Allow about a second for the car to rotate. Start before the intersection center, about 38 m at 150 km/h, 53 m at 200 km/h or 62 m at 240 km/h. These distances assume a straight approach and a clear exit. **DRIFT** measures sideways slip. **TURN** tracks how far the nose has rotated. Release both controls near **TURN 90°** and accelerate out. Keep holding for a larger rotation if there's room. The handbrake drains speed and the car will eventually stop.

For a tight street corner at lower speeds, try this sequence.

1. Approach a clear intersection at 50–65 km/h. Use S to adjust your speed.
2. Steer into the turn and briefly press Space or the touch **DRIFT** button for about a quarter of a second. Release the brakes.
3. Keep steering into the corner and accelerate to keep the rear tires spinning. The drift readout shows the angle between the car and its direction of travel.
4. Ease off the accelerator or briefly steer the other way to catch the slide. Straighten the wheel as the car lines up with the exit.

The game assists with countersteering to make slides manageable on a keyboard. Ordinary foot braking preserves rear grip. The handbrake can initiate a drift above about 33 km/h in forward gear.
