// Public build. Only the floor, generic roles and public chat assets
// are served here. The private Worker and data never enter this directory.
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {rooms} from '../app/floor.js';
const destination='https://arden-ai-office-v1.x-ng-may-ard-4216.chatgpt.site/';
const main=await readFile('app/main.js','utf8');
const agents=main.split('const AGENTS=[')[1].split('];')[0].split(/(?=\{id:')/).filter(line=>line.includes("{id:'")).map(line=>{
 const fields=Object.fromEntries([...line.matchAll(/\b(id|name|short|dept|desc):'([^']+)'/g)].map(([,key,value])=>[key,value]));
 if(Object.keys(fields).length!==5)throw Error('Invalid staff record');
 return fields;
});
const keys=new Set(agents.map(a=>a.id));
if(keys.size!==17||!rooms.every(r=>r.staff.every(id=>keys.has(id))))throw Error('Unexpected office layout');
await rm('web',{recursive:true,force:true});
await mkdir('web/v30/vendor',{recursive:true});
for(const file of ['floor.js','office.js','staff.js','canvas-renderer.js','vendor/three.core.min.js','vendor/three.module.min.js','vendor/OrbitControls.js','vendor/THREE-LICENSE.txt']){
 const src=await readFile('app/'+file,'utf8');
 await writeFile('web/v30/'+file,src.replaceAll("from 'three'","from '/v30/vendor/three.module.min.js'").replaceAll("from '/vendor/","from '/v30/vendor/").replaceAll("from '/canvas-renderer","from '/v30/canvas-renderer"));
}
await writeFile('web/team.js','export const agents='+JSON.stringify(agents)+';\n');
for(const file of ['entry.js','talk.js','advice.js','device-worker.js','entry.css','index.html','mark.svg']){
 const text=await readFile('vercel-ui/'+file,'utf8');
 await writeFile('web/'+file,text.replaceAll('OFFICE_URL/',destination));
}
console.log('Vercel web · '+keys.size+' roles · '+rooms.length+' rooms');
