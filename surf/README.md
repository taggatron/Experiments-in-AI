# Breakwater

**Breakwater** is a real-time 3D ocean surfing game built for the **Web (PWA)**, **iOS (Apple App Store — iPhone & iPad)**, and **Android (Google Play Store)** from a single source of truth (`src/`).

## How to Play

1. Choose **Barrel** (hollow pitching reef break with 3×–4× tube scoring) or **Standard** (forgiving spilling beach break) at the top left, then tap **Ride wave** (or press `Enter`).
2. **Paddle in:** Hold **Paddle** (or `Space`) until the meter passes the white marker.
3. **Catch & Pop up:** Release, tap **Catch wave**, then tap **Pop up** before the window expires.
4. **Carve & Thread the Tube:** Hold **Left** (`A` / `←` or touch left half) to carve down the face for bottom-turn speed, and **Right** (`D` / `→` or touch right half) to climb high into the barrel pocket.
5. **Watch Mode:** Tap **Exit** (`Esc`) to return to free-camera mode with five presets (Barrel, In the tube, Shoreline, Aerial, Surfer), orbit/pinch zoom, wave height (3.0–4.8 m), spray density, slow motion, and offline sound toggle.

Breakwater runs **100% offline** with zero external network requests, no sign-in wall, and local-only high-score storage.

## Web App & PWA Development

```bash
npm install
npm run dev          # Vite dev server at http://127.0.0.1:4176/
npm run build        # Production PWA build -> dist/ (with manifest.webmanifest & sw.js)
npm run preview      # Preview production dist/ locally
npm run start        # Zero-bundler local static server (node server.mjs)
npm run build:offline # Rebuild standalone single-file Breakwater.html
```

## iOS (Apple App Store — iPhone & iPad)

Breakwater uses **Capacitor 9** with Swift Package Manager (`ios/App/CapApp-SPM`), Universal iPhone/iPad deployment (`IPHONEOS_DEPLOYMENT_TARGET = 16.0`), `PrivacyInfo.xcprivacy`, `ITSAppUsesNonExemptEncryption = false`, ProMotion support, and ambient `AVAudioSession`.

```bash
npm run sync:ios         # Build dist/ and sync into ios/App/App/public
npm run audit:ios        # Run iOS bundle, PNG, parity, privacy manifest & Swift checks
npm run build:ios:sim    # Compile & link for iOS Simulator
npm run build:ios:device # Compile Release arm64 binary for physical iPhone (unsigned dry run)
npx cap open ios         # Open ios/App/App.xcodeproj in Xcode to select Team & Archive for TestFlight / App Store
```

Store listing copy and privacy policy HTML live in `store/app-store/`.

## Android (Google Play Store)

Breakwater targets **Android 15+ (targetSdk 37)** with Edge-to-Edge `WindowInsetsCompat` CSS inset forwarding in `MainActivity.java`, R8 shrinking + Capacitor keep rules (`proguard-rules.pro`), adaptive launcher icons (`mdpi`–`xxxhdpi`), and 16 KB ELF alignment verification.

```bash
npm run sync:android          # Build dist/ and sync into android/app/src/main/assets/public
npm run audit:android         # Run Android manifest, theme, ProGuard, asset & parity checks
npm run build:android:release # Build Release .aab with R8 and verify mapping.txt + 16 KB ELF alignment
npx cap open android          # Open android/ in Android Studio
```

To sign the release `.aab` for Google Play upload, create a gitignored `android/keystore.properties`:

```properties
storeFile=/absolute/path/to/upload-keystore.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=YOUR_KEY_ALIAS
keyPassword=YOUR_KEY_PASSWORD
```

Store listing copy, privacy policy HTML, `icon-512.png`, and `feature-graphic-1024x500.png` live in `store/play-store/`.

## Verification Suites

```bash
npm test          # Node unit tests for wave-riding physics & edge cases (tests/game.test.mjs)
npm run test:e2e  # Playwright E2E suite on dist/ (PWA, zero external requests, 320px/390px/844px/1280px, Barrel & Standard rides)
npm run test:offline # Playwright verification of standalone Breakwater.html
npm run audit:all # Full Web + iOS + Android store-readiness compliance audit
npm run bump:build # Atomic lockstep build number bump across src/version.js, Xcode, and Gradle
```

## Portable 3D Assets

The original standalone GLB exports (`Surfer.glb`, `Barrel.glb`, `Beach.glb`) and generator scripts (`tools/models.js`, `tools/reimport.js`) remain preserved in the repository.
