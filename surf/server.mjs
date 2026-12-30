import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const base=fileURLToPath(new URL('.', import.meta.url));
const types = {'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.glb':'model/gltf-binary','.jpg':'image/jpeg','.mp4':'video/mp4'};
const port=Number(process.env.PORT || 4176);
http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/favicon.ico') {res.writeHead(204); res.end();return}
 const path=resolve(base,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
 if(!path.startsWith(base)||path.split(sep).some(s=>s.startsWith('.'))||!types[extname(path)])throw 404;
 const data=await readFile(path);
 res.writeHead(200,{'Content-Type':types[extname(path)],'Cache-Control':'no-cache'});res.end(data);
 }catch{res.writeHead(404);res.end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('Preview at http://127.0.0.1:'+port));
