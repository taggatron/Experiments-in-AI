import { defineConfig } from 'vite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ICLOUD_CONFLICT_RE = /\s+\d+(?:\.[^.]+)?$/;

function listDistFiles(dir, base = '') {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const full = path.join(dir, entry.name);
    if (ICLOUD_CONFLICT_RE.test(entry.name)) {
      if (entry.isFile()) {
        try { fs.unlinkSync(full); } catch {}
      }
      continue;
    }
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...listDistFiles(full, rel));
    } else if (entry.isFile()) {
      files.push(rel);
    }
  }
  return files.sort();
}

// Copy procedural ocean & sky texture maps from root assets/ into dist/assets/
// and stamp the complete build precache manifest + content hash into dist/sw.js
// so offline PWA reloads work reliably on the very first visit.
function copyRuntimeAssetsAndStampSW() {
  const textures = ['capillary.png', 'cloud.png', 'surface.png', 'tradewind.png', 'earth.jpg'];
  return {
    name: 'copy-runtime-assets-and-stamp-sw',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const outAssets = path.join(distDir, 'assets');
      fs.mkdirSync(outAssets, { recursive: true });
      for (const file of textures) {
        const src = path.resolve(process.cwd(), 'assets', file);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(outAssets, file));
        }
      }

      const swPath = path.join(distDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        const files = listDistFiles(distDir).filter(f => f !== 'sw.js');
        const hash = crypto.createHash('sha256');
        for (const rel of files) {
          hash.update(rel);
          hash.update(fs.readFileSync(path.join(distDir, rel)));
        }
        const cacheName = `breakwater-${hash.digest('hex').slice(0, 10)}`;
        const precache = ['./', ...files.map(f => `./${f}`)];
        const sw = fs.readFileSync(swPath, 'utf8')
          .replace(/\/\*__SW_CACHE__\*\/[\s\S]*?\/\*__SW_CACHE_END__\*\//, JSON.stringify(cacheName))
          .replace(/\/\*__SW_PRECACHE__\*\/[\s\S]*?\/\*__SW_PRECACHE_END__\*\//, JSON.stringify(precache, null, 2));
        fs.writeFileSync(swPath, sw);
      }
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsDir: 'chunks',
    sourcemap: false,
    target: 'es2020',
  },
  server: {
    host: '127.0.0.1',
    port: 4176,
  },
  plugins: [copyRuntimeAssetsAndStampSW()],
});
