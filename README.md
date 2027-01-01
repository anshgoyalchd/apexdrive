# Apex Drive

<a href="https://apexdrive.anshgoyal.tech"><img src="docs/play-now.svg" alt="Play Now" width="166" height="46"></a>&nbsp;&nbsp;<a href="https://github.com/anshgoyalchd/apexdrive/raw/refs/heads/main/docs/APEX_DRIVE_Compact_Stereo_1080p.mp4"><img src="docs/trailer.svg" alt="Official Trailer" width="218" height="46"></a>

The [official trailer](https://github.com/anshgoyalchd/apexdrive/raw/refs/heads/main/docs/APEX_DRIVE_Compact_Stereo_1080p.mp4) runs 67 seconds and features both maps. **1080p · Stereo · MP4 · 18.14 MB**

Ride a motorcycle through Chandigarh University or take a five-speed car out into an endless city. Apex Drive runs in a WebGL 2 browser. You can play both maps offline after building the game.

| Campus · approaching the Tuck Shops | City · free roam |
| --- | --- |
| ![Motorcycle approaching the campus shops and clock](docs/campus.jpg) | ![Chase camera behind the car on a city street](docs/city.jpg) |

[Driving guide](docs/driving.md) · [Development](docs/development.md) · [Campus survey](survey/README.md) · [Credits](CREDITS.txt)

## Run locally

Use [Node.js](https://nodejs.org/) with npm. The project is tested with Node 24.

```sh
git clone https://github.com/anshgoyalchd/apexdrive.git
cd apexdrive
npm ci
npm run build
npm start
```

Open [Campus](http://127.0.0.1:4173/#campus) or [City](http://127.0.0.1:4173/#city). The server listens on this computer only. Press Ctrl+C in the terminal to stop it.

**For offline play**, open `Apex Drive.html` after the build. The single file includes the game, sound engine, textures and menus. You can also download the **apex-drive-offline** artifact from a successful [Actions run](https://github.com/anshgoyalchd/apexdrive/actions/workflows/check.yml) and unzip it. The hardware overlay needs the local server.

## First drive

**Campus** opens at Gate 1. Pull up to the barrier and wait for the arm to lift. Watch for the guard at the crossing. The bike shifts automatically and tops out at 80 km/h. Click the minimap to pick another start. Try **Parking · Drift** for an open practice area or **Underpass N** to ride through to the hostel side.

**City** starts in automatic. Choose **City · Drive car** to switch maps, then press Esc and select **Start checkpoint sprint** for a timed run through six gates. The clock starts when the car moves. To drive a manual, open **Settings → Transmission** and follow the [clutch and shifting guide](docs/driving.md#five-speed-manual).

| Action | Keyboard |
| --- | --- |
| Accelerate / brake | W / S |
| Steer or lean | A / D |
| Reverse in automatic or walk the bike back | Hold S after stopping |
| Reverse in manual | Stop, hold Shift, tap B, then accelerate as you release Shift |
| Start a slide | Steer and press Space |
| Cycle cameras / reset vehicle | C / R |
| Pause and view controls | Esc |
| Sound / performance monitor | M / F3 |

Touch controls appear on small screens and touch devices. Audio starts with the first input. Switching maps starts a new drive.

## Graphics and monitoring

Start with **Auto** under **Settings → Graphics & weather**. If the laptop runs hot, try **Low**, which caps driving at 30 FPS. F3 shows frame timings, draw calls and render resolution. In the local Windows build, **Settings → Monitor detail → Game + hardware** adds system readings. Sensor availability varies. [How to read the overlay](docs/driving.md#advanced-windows-monitoring).

## Campus data and credits

The campus is a playable reconstruction. Building footprints, photo matches and estimated details are documented in the [survey notes](survey/README.md). The optional raw panorama archive is excluded. Both maps work without it.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the ODbL. The game uses [Three.js](https://threejs.org/) and CC0 assets from [Poly Haven](https://polyhaven.com/). See [CREDITS.txt](CREDITS.txt) for attribution and the Three.js license.

Campus materials include crops from the [Chandigarh University virtual tour](https://iviewd.com/cu2/). Redistribution rights for those photographs have not been verified. Review the [photo inventory](campus/photos/README.md) before redistributing the game or reusing its textures.
