# Breakwater

Open **Breakwater.html** in a WebGL 2 browser to see the full animation offline. The scene opens at water level. Try **Aerial** to see how the barrel sits relative to the beach, then **In the tube** at half speed to inspect the lip and the rail spray.

Drag to orbit, scroll or pinch to change the field of view, and double tap to return to the camera preset. Use the sliders button to change the nominal wave height from 3.0 to 4.8 metres, adjust spray or hide the surfer. The controls fade during playback and return on touch or mouse movement. A keyboard also works. Use Space for playback, the left and right arrow keys for cameras, R to reframe and F for full screen where supported.

## Files for an app

| File | Contents |
| --- | --- |
| Breakwater.html | One offline document with the renderer, original procedural models, shaders and textures embedded. It can run inside a WebGL 2 enabled web view. |
| Surfer.glb | Board, fins, leash and articulated rider with a six-second looping **Surf** animation. Fifteen rigid meshes, 13,410 triangles. No external textures or skeleton required. |
| Barrel.glb | A six-second **Swell** loop for the near section. Fifteen position and normal morph targets, plus the base shape. Includes a baked ocean texture. |
| Beach.glb | A static composition with a camera, the coast, water, surfer and frozen spray. The ocean texture is baked from the barrel camera. Use a sky background and scene lighting for the rider and land. |
| Breakwater.jpg | Still from the live renderer. |
| src, assets, vendor | Editable scene, seamless noise maps and local Three.js r170 modules. The Three.js MIT licence is in vendor. |

The separate GLBs are intended for an engine with glTF 2.0 support, including morph animation for the barrel, unlit materials for the baked water, and vertex colours for the athlete. The two animation clips are independent. The live renderer handles contact between rider and wave, moving spray, animated ripples, glints, reflection and the sky. These effects need their own implementation in another engine. The wave GLB uses a forward and reverse cycle so its surface returns smoothly to its initial pose.

## Coordinates and motion

One unit is one metre. Y points up, X runs along the wave towards the nose of the board, and Z points towards shore. The origin is near the break. The virtual camera travels with the breaking section. The wave uses connected cubic curves across the water, which let the crest hang above the trough. The changing profile is a visual approximation. It does not solve the Navier–Stokes equations or predict surf conditions.

For direct integration, use **src/wave.js** for the cross-section and contact functions. The call `ride(seconds, waveScale)` returns the board's nominal contact coordinates, slope and pitch. The rig from `createRider()` exposes `root` and `update(seconds, compression, turn)`. Compression spans 0 to 1 and turn spans −1 to 1. See **src/main.js** for the board pose and camera. **src/spray.js** samples staggered droplets and mist under gravity, and **src/shaders.js** controls foam coverage, sun, sky and water colour.

## Local development

Run `node server.mjs` from this folder and open [the local scene](http://127.0.0.1:4176/). Run `node tools/build.js` after editing the modules to refresh the offline document. No network connection or package installation is needed to view or rebuild the scene. The optional texture generator uses Python, NumPy and Pillow.

For automated capture, add `?pause&clean&time=3.55&view=0` to the viewer URL. Camera numbers run from 0 to 4. Call `window.preview(seconds, cameraNumber)` for a fixed pose or `window.advanceTime(milliseconds)` for deterministic stepping while paused. The preview includes a low-detail mesh and fewer particles for narrow screens.

The optional export and QA scripts in tools use Node.js with Playwright and Chromium installed. With the local server running, use `node tools/models.js` to regenerate the GLBs, then `node tools/reimport.js` to load and inspect them. Create the output/playwright directory before capturing screenshots. The video script also uses FFmpeg. The recorded film is distributed separately.

## Checks and limits

The offline document was exercised in Chromium at 390 × 844 and 844 × 390, including view changes, pausing, wave settings, orbit and reset. All three exported GLBs were reloaded and the two animations sampled. These are browser tests. Physical-device frame rate, thermal load, native wrapper behaviour and store submission remain untested. Profile on target handsets before choosing production render resolution and particle counts.
