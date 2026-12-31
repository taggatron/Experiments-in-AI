#!/usr/bin/env node
// Project release verification suite covering bundle hygiene, binary PNG
// compliance, dist -> iOS/Android parity (allowing Capacitor's 0-byte Cordova
// runtime stubs), lockstep build numbers, Xcode project invariants, and Android
// manifest/ProGuard/EdgeToEdge/R8/16KB-ELF gates.
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const platformIdx = args.indexOf('--platform');
const platform = platformIdx >= 0 ? args[platformIdx + 1] : 'all';
const postBuild = args.includes('--post-build');
const skillScripts = path.join(os.homedir(), '.gemini/config/skills/capacitor-store-release/scripts');

const results = [];

function runSkillScript(name, extraArgs) {
  const scriptPath = path.join(skillScripts, name);
  if (!fs.existsSync(scriptPath)) {
    results.push({ id: `${name}:missing`, status: 'warn', message: `Skill helper not found: ${name}` });
    return;
  }
  let stdout = '';
  try {
    stdout = execFileSync(process.execPath, [scriptPath, '--root', ROOT, '--json', ...extraArgs], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    stdout = err.stdout || '';
    if (!stdout.trim()) {
      results.push({ id: name, status: 'fail', message: (err.stderr || err.message || 'failed').trim() });
      return;
    }
  }
  const parsed = JSON.parse(stdout);
  for (const r of parsed.results ?? []) {
    results.push({ ...r, id: `${parsed.tool}:${r.id}` });
  }
}

function hashTree(dir) {
  const map = new Map();
  function walk(cur, base = '') {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      if (entry.name === '.DS_Store') continue;
      const full = path.join(cur, entry.name);
      const rel = base ? `${base}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(full, rel);
      else if (entry.isFile()) {
        const buf = fs.readFileSync(full);
        map.set(rel, {
          sha256: crypto.createHash('sha256').update(buf).digest('hex'),
          size: buf.length,
        });
      }
    }
  }
  walk(dir);
  return map;
}

const CAP_STUBS = new Set(['cordova.js', 'cordova_plugins.js']);
const ICLOUD_CONFLICT_RE = /\s+\d+(?:\.[^.]+)?$/;

function checkNoICloudDuplicates() {
  const roots = ['src', 'public', 'dist', 'ios/App/App', 'android/app/src'];
  const found = [];
  function scan(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (ICLOUD_CONFLICT_RE.test(entry.name)) {
        found.push(path.relative(ROOT, full));
        continue;
      }
      if (entry.isDirectory()) scan(full);
    }
  }
  for (const r of roots) scan(path.join(ROOT, r));
  results.push({
    id: 'icloud-conflict-duplicates',
    status: found.length === 0 ? 'pass' : 'fail',
    message: found.length === 0
      ? 'Zero iCloud conflict duplicates (* 2.* / * 3.*) in source, dist, or native bundles'
      : `Found ${found.length} iCloud conflict duplicate(s): ${found.slice(0, 5).join(', ')}`,
  });
}

function checkParity(label, targetDir) {
  const distDir = path.join(ROOT, 'dist');
  if (!fs.existsSync(distDir)) {
    results.push({ id: `parity:${label}`, status: 'fail', message: 'dist/ missing — run npm run build first' });
    return;
  }
  if (!fs.existsSync(targetDir)) {
    results.push({ id: `parity:${label}`, status: 'fail', message: `Missing ${path.relative(ROOT, targetDir)}` });
    return;
  }
  const distMap = hashTree(distDir);
  const targetMap = hashTree(targetDir);
  const missing = [];
  const stale = [];
  const orphan = [];

  for (const [file, info] of distMap) {
    const t = targetMap.get(file);
    if (!t) missing.push(file);
    else if (t.sha256 !== info.sha256) stale.push(file);
  }
  for (const [file, info] of targetMap) {
    if (distMap.has(file)) continue;
    if (CAP_STUBS.has(file) && info.size === 0) continue;
    orphan.push(file);
  }
  const drift = missing.length + stale.length + orphan.length;
  results.push({
    id: `parity:${label}`,
    status: drift === 0 ? 'pass' : 'fail',
    message: drift === 0
      ? `Exact SHA-256 parity across ${distMap.size} web assets`
      : `Drift: ${missing.length} missing, ${stale.length} stale, ${orphan.length} orphan`,
  });
}

runSkillScript('check-bundle-hygiene.mjs', []);
runSkillScript('check-assets-png.mjs', ['--platform', platform]);
checkNoICloudDuplicates();

if (platform === 'all' || platform === 'ios') {
  checkParity('ios-public', path.join(ROOT, 'ios/App/App/public'));
  runSkillScript('patch-ios-project.mjs', ['--check']);
}
if (platform === 'all' || platform === 'android') {
  checkParity('android-public', path.join(ROOT, 'android/app/src/main/assets/public'));
  const androidArgs = postBuild ? ['--post-build'] : [];
  runSkillScript('check-android-release.mjs', androidArgs);
}

// Verify lockstep build numbers across JS, iOS, and Android.
const versions = [];
const jsVer = fs.readFileSync(path.join(ROOT, 'src/version.js'), 'utf8').match(/APP_BUILD\s*=\s*(\d+)/);
if (jsVer) versions.push(['js', jsVer[1]]);
const pbx = fs.readFileSync(path.join(ROOT, 'ios/App/App.xcodeproj/project.pbxproj'), 'utf8');
const iosVers = [...new Set([...pbx.matchAll(/CURRENT_PROJECT_VERSION\s*=\s*(\d+);/g)].map(m => m[1]))];
if (iosVers.length === 1) versions.push(['ios', iosVers[0]]);
const gradle = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle'), 'utf8');
const andVer = gradle.match(/versionCode\s+(\d+)/);
if (andVer) versions.push(['android', andVer[1]]);
const uniq = [...new Set(versions.map(([, v]) => v))];
results.push({
  id: 'lockstep-build-numbers',
  status: versions.length === 3 && uniq.length === 1 ? 'pass' : 'fail',
  message: versions.length === 3 && uniq.length === 1
    ? `All build numbers aligned at ${uniq[0]} (js, ios, android)`
    : `Version mismatch: ${versions.map(([k, v]) => `${k}=${v}`).join(', ')}`,
});

const fails = results.filter(r => r.status === 'fail');
const warns = results.filter(r => r.status === 'warn');
const passes = results.filter(r => r.status === 'pass');

console.log(`\n[check-release (${platform})] ${fails.length ? 'FAIL' : 'PASS'} (${passes.length} pass, ${warns.length} warn, ${fails.length} fail)`);
for (const r of results) {
  const tag = r.status === 'pass' ? 'OK  ' : r.status === 'warn' ? 'WARN' : 'FAIL';
  console.log(`  [${tag}] ${r.id}: ${r.message}`);
}
process.exit(fails.length ? 1 : 0);
