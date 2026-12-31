#!/usr/bin/env node
// Local iOS build verification & archive helper for Breakwater (Capacitor 9 + CapApp-SPM).
// Supports:
//   --simulator : Build & link for iOS Simulator (no Apple signing cert required)
//   --device    : Build Release arm64 for physical iPhone (CODE_SIGNING_ALLOWED=NO dry compile)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const args = new Set(process.argv.slice(2));
const mode = args.has('--device') ? 'device' : 'simulator';
const auditScript = path.join(ROOT, 'tools/check-release.mjs');

function run(cmd, cmdArgs, opts = {}) {
  console.log(`\n> ${cmd} ${cmdArgs.join(' ')}`);
  execFileSync(cmd, cmdArgs, { stdio: 'inherit', ...opts });
}

const env = { ...process.env, CAP_TELEMETRY_DISABLED: '1', GIT_CEILING_DIRECTORIES: ROOT };
if (fs.existsSync('/Applications/Xcode.app/Contents/Developer')) {
  env.DEVELOPER_DIR = '/Applications/Xcode.app/Contents/Developer';
}

function purgeICloudDuplicates(dir) {
  if (!fs.existsSync(dir)) return;
  const re = /\s+\d+(?:\.[^.]+)?$/;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'build' || entry.name === '.gradle' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (re.test(entry.name)) {
      try { fs.rmSync(full, { recursive: true, force: true }); } catch {}
    } else if (entry.isDirectory()) {
      purgeICloudDuplicates(full);
    }
  }
}

// 1. Build web bundle & sync into ios/App/App/public
run('npm', ['run', 'sync:ios'], { cwd: ROOT, env });
for (const d of ['dist', 'public', 'ios', 'android']) {
  purgeICloudDuplicates(path.join(ROOT, d));
}

// 2. Run iOS compliance audit
if (fs.existsSync(auditScript)) {
  run(process.execPath, [auditScript, '--platform', 'ios'], { cwd: ROOT, env });
}

// 3. Compile Xcode project using shared App scheme & CapApp-SPM
const derivedData = path.join(ROOT, 'ios/App/build/DerivedData');
const common = [
  '-project', path.join(ROOT, 'ios/App/App.xcodeproj'),
  '-scheme', 'App',
  '-derivedDataPath', derivedData,
];

if (mode === 'device') {
  run('xcodebuild', [
    ...common,
    '-sdk', 'iphoneos',
    '-configuration', 'Release',
    '-destination', 'generic/platform=iOS',
    'CODE_SIGNING_ALLOWED=NO',
    'build',
  ], { cwd: ROOT, env });
  console.log('\n[build-ios] Release iphoneos (arm64) compile succeeded.');
} else {
  run('xcodebuild', [
    ...common,
    '-sdk', 'iphonesimulator',
    '-configuration', 'Debug',
    '-destination', 'generic/platform=iOS Simulator',
    'build',
  ], { cwd: ROOT, env });
  console.log('\n[build-ios] iOS Simulator build succeeded.');
}
