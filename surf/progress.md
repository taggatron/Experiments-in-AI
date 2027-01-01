Original prompt: Please create a vey high quality model (think high quality graphics and fluid mechanics and ocean spray and barrel waves etc) of surf on a beach for an upcoming surfing ios and play store app. Ideally create a model of a syrfer too.

- New standalone surf viewer for WebGL2 and portable glTF assets. No app or target engine was present. Three.js r170 vendored for offline use. The breaking wave uses a moving frame, a parametric free surface, and ballistic particles.
- First integrated renders confirmed the tube, beach and surfer silhouette. Added procedural mist, airborne droplets and impact spray, adjusted the board contact and reduced the overbright trailing foam.
- Added smooth wave normals, spray depth inside the hollow section and shoreward swash. The Playwright web game client rendered the integrated scene at 1280 × 720.
- Viewer controls include five camera angles, orbit, pinch zoom, slow motion, wave size, spray and surfer visibility. Added a local reflection pass and a single-file offline build. Rendering a 14-second moving camera study.
- Verified the bundled document via file URL with Chromium at 390 × 844 and 844 × 390. Camera presets, speed, pause, wave size, spray, surfer visibility, orbit, reset and arrow keys passed. Checked 420 frames and a 14-second H.264 runtime by stream metadata and reviewed the contact sheet.
- Reimported Surfer, Barrel and Beach GLBs. Verified every exported geometry attribute was finite and indices were in range. Both animated clips validated at six seconds. Added static spray to the beach and brought shorts piping flush with the fabric.
- Optional next step for native integration is device profiling with the intended engine or WebView. No physical device or app project was provided.

Revision request: make the water, breaking behaviour, spray and surfer movement much more photorealistic. Preserve the live viewer and reusable model exports. Saved the original build for side-by-side checks.

- The current app now includes native integration, a skinned rider and playable states. Retaining these as the base for the selection menu and tricks. Latest request adds distinct surfer and board handling and air points, jumps and cutbacks.
