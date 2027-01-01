// Package the same modules and textures for a single offline WebView document.
import { readFileSync, writeFileSync } from 'node:fs';

const read = f => readFileSync(f, 'utf8');
const sources = {};
const files = [
  'vendor/three.module.js',
  'src/version.js',
  'src/wave.js',
  'src/riderTextures.js',
  'src/riderMesh.js',
  'src/reflection.js',
  'src/spray.js',
  'src/rider.js',
  'src/coast.js',
  'src/sky.js',
  'src/shaders.js',
  'src/audio.js',
  'src/native.js',
  'src/gear.js',
  'src/thumbnails.js',
  'src/tour.js',
  'src/flight.js',
  'src/globe.js',
  'src/map.js',
  'src/lineup.js',
  'src/game.js',
  'src/controls.js',
  'src/hud.js',
  'src/main.js',
];

for (const file of files) {
  const key = file.split('/').pop();
  sources[key] = read(file).replace(/from ['"](?:\.\.\/vendor\/|\.\/)([\w.]+)['"]/g, "from '$1'");
}
for (const tex of ['surface', 'cloud', 'tradewind', 'capillary']) {
  sources['main.js'] = sources['main.js'].replace(
    './assets/' + tex + '.png',
    'data:image/png;base64,' + readFileSync('assets/' + tex + '.png').toString('base64'),
  );
}
sources['globe.js'] = sources['globe.js'].replace(
  './assets/earth.jpg',
  'data:image/jpeg;base64,' + readFileSync('assets/earth.jpg').toString('base64'),
);
const code = `<script type="module">
const sources=${JSON.stringify(sources).replaceAll('<', '\\u003c')};
const urls={};
for(const [key,code] of Object.entries(sources)){
 const js=code.replace(/from '([\\w.]+)'/g,(m,k)=>urls[k]?"from '"+urls[k]+"'":m);
 urls[key]=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
}
try{await import(urls['main.js'])}catch(e){console.error(e);document.getElementById('loading').textContent='This scene needs WebGL 2 and a current browser.'}
</script>`;

const html = read('index.html')
  .replace(/<link rel="(?:manifest|apple-touch-icon|icon)"[^>]*>\n?/g, '')
  .replace('<script type="module" src="./src/main.js"></script>', () => code);

writeFileSync(
  'Breakwater.html',
  html.replace('</html>', () => '<!--\n' + read('vendor/LICENSE-THREE.txt') + '-->\n</html>'),
);
console.log('Built offline Breakwater.html');
