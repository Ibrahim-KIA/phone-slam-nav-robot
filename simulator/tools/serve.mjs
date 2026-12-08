import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const base=new URL('../',import.meta.url);
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',mjs:'text/javascript; charset=utf-8',json:'application/json'};
const publicFiles=new Set(['/index.html','/src/ui.css','/src/app.mjs','/src/nav.mjs','/results/phone-scan.json','/results/raycast-scene.json','/src/isometric.mjs']);
const server=createServer(async(req,res)=>{
 let path;
 try{path=new URL(req.url,'http://localhost').pathname;}catch{res.writeHead(400).end();return;}
 if(path==='/')path='/index.html';
 if(!publicFiles.has(path)||!['GET','HEAD'].includes(req.method)){res.writeHead(404).end();return;}
 try{
  const data=await readFile(fileURLToPath(new URL('.'+path,base)));
  res.writeHead(200,{'content-type':types[path.split('.').at(-1)],'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
  res.end(req.method==='HEAD'?undefined:data);
 }catch{res.writeHead(500).end();}
});
server.listen(Number(process.env.PORT||4179),'127.0.0.1',()=>console.log('DW simulator http://127.0.0.1:'+server.address().port));
