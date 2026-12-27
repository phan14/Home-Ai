// Isolated local preview: in-memory database, mock identity, no live connector/API.
import http from 'node:http';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit'});
const {default:worker}=await import('../dist/server/index.js');
const sqlite=new DatabaseSync(':memory:');
for(const f of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+f,'utf8'));
const db={prepare(q){const stmt=sqlite.prepare(q);return{bind(...args){return{first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>stmt.run(...args)}}}}};
const pi=process.argv.indexOf('--port'),port=Number(pi>=0?process.argv[pi+1]:process.env.PORT||5173);
http.createServer(async(req,res)=>{
 try{
  const origin='http://'+req.headers.host,url=new URL(req.url,origin),head=new Headers(req.headers);head.set('oai-authenticated-user-id','local-preview-only');
  const chunks=[];for await(const chunk of req)chunks.push(chunk);const data=Buffer.concat(chunks);
  const response=await worker.fetch(new Request(url,{method:req.method,headers:head,...(req.method!=='GET'&&req.method!=='HEAD'?{body:data}:{} )}),{DB:db},{});
  res.writeHead(response.status,Object.fromEntries(response.headers.entries()));res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){res.writeHead(500,{'content-type':'text/plain; charset=utf-8'});res.end('Lỗi bản xem trước');}
}).listen(port,'127.0.0.1',()=>console.log('Preview on port '+port+' (database local, no ERP credentials)'));
