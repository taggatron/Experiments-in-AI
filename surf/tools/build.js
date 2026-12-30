// Package the same modules and textures for a single offline WebView document.
import {readFileSync,writeFileSync} from 'node:fs';
const read=f=>readFileSync(f,'utf8');
const sources={};
for(const file of ['vendor/three.module.js','src/wave.js','src/reflection.js','src/spray.js','src/rider.js','src/coast.js','src/sky.js','src/shaders.js','src/controls.js','src/main.js']){
  const key=file.split('/').pop();
  sources[key]=read(file).replace(/from ['"](?:\.\.\/vendor\/|\.\/)([\w.]+)['"]/g,"from '$1'");
}
for(const tex of ['surface','cloud','tradewind','capillary']){
  sources['main.js']=sources['main.js'].replace('./assets/'+tex+'.png','data:image/png;base64,'+readFileSync('assets/'+tex+'.png').toString('base64'));
}
const code=`<script type="module">
const sources=${JSON.stringify(sources).replaceAll('<','\\u003c')};
const urls={};
for(const [key,code] of Object.entries(sources)){
 const js=code.replace(/from '([\\w.]+)'/g,(m,k)=>urls[k]?"from '"+urls[k]+"'":m);
 urls[key]=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
}
try{await import(urls['main.js'])}catch(e){console.error(e);document.getElementById('loading').textContent='This scene needs WebGL 2 and a current browser.'}
</script>`;
const html=read('index.html').replace('<script type="module" src="./src/main.js"></script>',()=>code);
writeFileSync('Breakwater.html',html.replace('</html>',()=>'<\x21--\n'+read('vendor/LICENSE-THREE.txt')+'-->\n</html>'));
