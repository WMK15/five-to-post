import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
const base=resolve('dist/client');
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const port=Number(process.env.PORT)||4173;
createServer(async(req,res)=>{
  let path;
  try{path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}catch{res.writeHead(400).end();return;}
  const full=resolve(base,'.'+(path==='/'?'/index.html':path));
  if(!full.startsWith(base+sep)||!types[extname(full)]){res.writeHead(404).end();return;}
  try{const data=await readFile(full);res.writeHead(200,{'Content-Type':types[extname(full)],'Cache-Control':'no-store'}).end(data);}
  catch{res.writeHead(404).end();}
}).listen(port,'127.0.0.1',()=>console.log('Five to Post: http://127.0.0.1:'+port));
