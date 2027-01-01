#!/usr/bin/env node
// Local Android release builder (AAB + optional APK) with Homebrew OpenJDK 21 / Android SDK
// auto-detection, pre-build compliance audit, and post-build R8 + 16 KB ELF alignment verification.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const args = new Set(process.argv.slice(2));
const alsoApk = args.has('--apk');
const skillScripts = path.join(os.homedir(), '.gemini/config/skills/capacitor-store-release/scripts');
const auditScript = path.join(ROOT, 'tools/check-release.mjs');
const postBuildScript = path.join(skillScripts, 'check-android-release.mjs');

function detectJavaHome() {
  const candidates = [
    process.env.JAVA_HOME,
    '/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home',
    '/usr/local/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home',
    '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
  ].filter(Boolean);
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'bin/java'))) return dir;
  }
  return null;
}

function detectAndroidSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    path.join(os.homedir(), 'Library/Android/sdk'),
  ].filter(Boolean);
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'platforms'))) return dir;
  }
  return null;
}

const javaHome = detectJavaHome();
const androidHome = detectAndroidSdk();
if (!javaHome) {
  console.error('Could not locate OpenJDK 21. Install via `brew install openjdk@21` or set JAVA_HOME.');
  process.exit(1);
}
if (!androidHome) {
  console.error('Could not locate Android SDK. Set ANDROID_HOME or install to ~/Library/Android/sdk.');
  process.exit(1);
}

const env = {
  ...process.env,
  CAP_TELEMETRY_DISABLED: '1',
  JAVA_HOME: javaHome,
  ANDROID_HOME: androidHome,
  ANDROID_SDK_ROOT: androidHome,
  PATH: `${path.join(javaHome, 'bin')}:${path.join(androidHome, 'platform-tools')}:${process.env.PATH || ''}`,
};

function run(cmd, cmdArgs, opts = {}) {
  console.log(`\n> ${cmd} ${cmdArgs.join(' ')}`);
  execFileSync(cmd, cmdArgs, { stdio: 'inherit', ...opts });
}

function purgeICloudDuplicates(dir, { skipBuild = true } = {}) {
  if (!fs.existsSync(dir)) return;
  const re = /\s+\d+(?:\.[^.]+)?$/;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if ((skipBuild && entry.name === 'build') || entry.name === '.gradle' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (re.test(entry.name)) {
      try { fs.rmSync(full, { recursive: true, force: true }); } catch {}
    } else if (entry.isDirectory()) {
      purgeICloudDuplicates(full, { skipBuild });
    }
  }
}

// 1. Build web bundle & sync into android/app/src/main/assets/public
run('npm', ['run', 'sync:android'], { cwd: ROOT, env });
for (const d of ['dist', 'public', 'ios', 'android']) {
  purgeICloudDuplicates(path.join(ROOT, d));
}
for (const d of ['android/app/build/intermediates', 'android/app/build/generated']) {
  purgeICloudDuplicates(path.join(ROOT, d), { skipBuild: false });
}

// 2. Run pre-build Android compliance audit
if (fs.existsSync(auditScript)) {
  run(process.execPath, [auditScript, '--platform', 'android'], { cwd: ROOT, env });
}

// 3. Build release Android App Bundle (.aab) via Gradle with R8 shrinking
const gradleTasks = ['bundleRelease'];
if (alsoApk) gradleTasks.push('assembleRelease');
run('./gradlew', [...gradleTasks, '--no-daemon', '--no-watch-fs'], { cwd: path.join(ROOT, 'android'), env });

// 4. Verify R8 mapping.txt (Capacitor bridge survived) and 16 KB ELF alignment
if (fs.existsSync(postBuildScript)) {
  run(process.execPath, [postBuildScript, '--root', ROOT, '--post-build'], { cwd: ROOT, env });
}

console.log('\n[build-android-release] Android release bundle built and verified successfully.');
