# DW Drive Lab
A phone-guided indoor model car simulation. Replay calibrated synthetic phone-depth frames, tap the reconstructed floor plan, then watch the model car route, brake, detour and stop. The app includes a phone-width controller and a synchronized desktop isometric view.

## Run
Node.js 22 or newer. The viewer and core tests have no dependencies.
```sh
npm run serve
# Open http://127.0.0.1:4179/
npm test
node tools/generate-scan.mjs --scene
node tools/export-trace.mjs
```

1. Click **Replay scan**. Blue is observed free, terracotta is occupied and dark is unknown.
2. Tap the marked blue destination or choose **Drive to marker**. The car accepts only mapped free space with footprint clearance.
3. While it starts driving, choose **Inject obstacle** to watch it brake and replan. **Stop rover** leaves it holding position. **Replay scan** resets the demo.

The standalone copy can be generated with `node tools/package-viewer.mjs` and opened directly from `results/media/DW-Drive-Lab-Offline.html`; it makes no network requests.

## What is being simulated
- A calibrated pinhole camera's horizontal slice ray-casts 81 depth samples from each of 27 known poses. Samples include invalid readings and confidence; the recorded fixture contains poses, intrinsics and measurements.
- The mapper back-projects optical-axis depth, integrates ray evidence into a 60 × 45 metric grid at 0.12 m/cell, and leaves unobserved cells unknown. The navigation code never imports the scene geometry. The isometric view uses it only to depict the simulation.
- Footprint-aware A* treats obstacles and unknown as blocked, prevents diagonal corner cutting, checks continuous movement against the grid, and caps the model at 0.26 m/s. A scripted proximity event writes a sensed obstruction, brakes the model before replanning, and holds if no safe detour exists. A route cannot be followed through unknown space.
- The clearance model uses a conservative 0.17 m radius. Route following is a planar turn-and-go abstraction, not tested Ackermann steering, dynamics, localization, or sensing hardware.

## Evidence
`results/report.json`: three successful goals, 6.216 m nominal route and 6.566 m detour, 333 clearance-checked detour poses, and brake/replan/arrival events. Of 2,700 cells, 1,823 were observed free, 301 occupied and 576 unknown. Coverage means the simulator observed these cells; it is not an estimate of real sensor accuracy.

`results/rover-trace.json`: timed rover positions, heading, state and reconstructed map. `results/phone-scan.json`: complete synthetic measurement replay. `results/browser-check.json`: desktop and Pixel-width UX checks if generated.

Optional browser tests and MP4 rendering require Playwright, Chromium, Axe and FFmpeg. Start the server and run:
```sh
npm install --no-save @playwright/test @axe-core/playwright
npx playwright install chromium
node tools/check-browser.mjs
node tools/record.mjs
```
Set `DW_CHROMIUM` to use an existing compatible Chromium executable, and set `PORT` if overriding the default server port.

## Editable 3D concept

`design/render_dw.py` generates the DW-01 visual concept, editable Blender scene and studio JPEG. Run `blender -b --python design/render_dw.py -- results/media`. Its geometry is for design presentation, not a tested mechanical or manufacturing design.

## Next proof
The browser does **not** capture an actual phone scan. The depth and camera poses are synthetic, and the proximity trigger is scripted. Next: collect private Android device data with [ARCore Raw Depth](https://developers.google.com/ar/develop/java/depth/raw-depth), compare map scale and drift against room measurements, register the physical car to the map, and separately verify real short-range sensing and a hardware stop. No handset, electronics, actual car or indoor deployment was tested in this build.
