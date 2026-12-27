import {readdir,mkdir,writeFile,rm,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {source} from './config.mjs';
const MIME={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'application/javascript; charset=utf-8',txt:'text/plain; charset=utf-8',json:'application/json; charset=utf-8'};
const assets={};
async function collect(dir,prefix=''){for(const ent of await readdir(dir,{withFileTypes:true})){const path=join(dir,ent.name),key=prefix+'/'+ent.name;if(ent.isDirectory())await collect(path,key);else assets[key]={type:MIME[ent.name.split('.').pop()]||'text/plain',body:await source(path)};}}
await collect('app');
await rm('dist',{recursive:true,force:true});
await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
const files=["erp.js", "office-work.js", "crm.js", "marketing.js", "executive.js", "operations.js", "ledger.js", "watch.js", "workforce.js", "dispatch.js", "memory.js", "meetings.js", "control.js", "workshop.js", "index.js"];
const code=await Promise.all(files.map(f=>source(join('worker',f))));
await writeFile('dist/server/index.js','const ASSETS='+JSON.stringify(assets)+';\n'+code.join('\n'));
await writeFile('dist/.openai/hosting.json',await source('.openai/hosting.example.json'));
await cp('drizzle','dist/drizzle',{recursive:true});
console.log('Worker built with '+Object.keys(assets).length+' assets');
