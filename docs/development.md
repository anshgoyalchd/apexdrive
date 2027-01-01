# Working on Apex Drive

[Back to the README](../README.md) · [Driving guide](driving.md)

## Edit, build, run

Run `npm ci` once from the root. Use `npm run build` after editing JavaScript, styles, HTML or textures. Keep `npm start` running in another terminal and refresh the browser after each build. Restart the server after editing its Node code.

The browser loads `game.js`, which esbuild generates from `main.js`. The build also writes `Apex Drive.html` and refreshes `CREDITS.txt`. Edit the credits in `build.js` so they survive the next build. For static hosting, copy `index.html`, `style.css` and the generated `game.js` together. The standalone file is independent of those three files.

## Where to make a change

| Area | Start here |
| --- | --- |
| Startup, input and city frame loop | [main.js](../main.js) |
| City streets, traffic and road materials | [city.js](../city.js), [traffic.js](../traffic.js), [road.js](../road.js) |
| Tire grip, collisions, clutch and gearbox | [physics.js](../physics.js), [drivetrain.js](../drivetrain.js) |
| Campus routes, geometry and motorcycle handling | [campus/index.js](../campus/index.js), [layout.js](../campus/layout.js), [world.js](../campus/world.js), [ride.js](../campus/ride.js) |
| Pedestrians and gate behavior | [pedestrians.js](../campus/pedestrians.js), [guards.js](../campus/guards.js), [security.js](../campus/security.js) |
| Renderer, frame budget and post-processing | [graphics.js](../graphics.js), [quality.js](../quality.js), [lens.js](../lens.js) |
| Menus and instruments | [index.html](../index.html), [menu.js](../menu.js), [hud.js](../hud.js), [style.css](../style.css) |
| Local hardware readings | [telemetry.js](../telemetry.js), [hardware.js](../hardware.js), [WindowsSensors.cs](../WindowsSensors.cs) |

The city streams a moving neighborhood of 112 m blocks. The campus uses a fixed map, with positions measured in metres east and south of its origin. When moving a building, check the visible facade, collision boundary and pedestrian entrances together. The [survey directory](../survey/README.md) records the reference data and optional Python tools. Normal builds use the checked-in data and texture sheets directly.

## Before opening a pull request

Run `npm test` and `npm run build`. The Node tests cover handling, high-speed braking, gear changes, collisions, road clearance, pedestrian routes, graphics settings and hardware readings. For changes that affect what players see or hear, also try these checks in a browser.

1. Ride through Gate 1 and try the underpass from both ends. Check that the bike stays on the correct road level.
2. Switch to the city, reverse, change camera and drive forward again. Try a manual launch and one downshift.
3. Change weather, compare the same route with F3 visible and check the actual render size. Adaptive resolution can change the cost of a frame even at the same preset.
4. Open the standalone HTML offline. Check both maps and trigger audio with a key press.

## Troubleshooting

- **Blank screen or missing game.js** — Build from the repository root before starting the server. Check that WebGL 2 and browser graphics acceleration are available.
- **Port 4173 already in use** — Check whether the local game is already running. Stop the previous server before starting another copy.
- **Missing temperature** — Use the local Windows server and enable hardware detail. A driver may expose load without exposing temperature. Zone max is a separate Windows reading.
- **Missing panorama comparison** — The server looks for a local `.survey/catalog.json` and cubemap faces under `.survey/cube/`. The raw survey archive is optional and excluded from Git.
