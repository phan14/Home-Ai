import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {agents} from '../web/team.js';
import {rooms} from '../web/v30/floor.js';
import {join,normalize,dirname} from 'node:path';
const files=(await readdir('web',{recursive:true,withFileTypes:true})).filter(x=>x.isFile()).map(x=>join(x.parentPath,x.name));
assert.equal(agents.length,17);
assert.deepEqual(agents.map(a=>a.id).sort(),rooms.flatMap(r=>r.staff).sort());
const main=await readFile('app/main.js','utf8');
const route=main.slice(main.indexOf('function visitOfficeLink()'),main.indexOf("window.addEventListener('hashchange'"));
assert(route.length>40);
assert.doesNotMatch(route,/fetch\(|submitApproved|workPost|\.submit\(/);
for(const f of files){
 const contents=await readFile(f,'utf8');
 assert(!/\/worker\/|\/server\/|\.sql$|\.json$|\.env|\.openai/.test(f));
 assert(!/(?:@gmail\.com|SAMPLE_ERP|appgprj_|link_[\da-f]{30}|OPENAI_API_KEY|OFFICE_URL\/|docs\.google\.com\/spreadsheets)/.test(contents),f);
 if(f.endsWith('.js'))for(const [,name] of contents.matchAll(/(?:from\s*|import\()['"]([./][^'"]+)['"]/g)){
  const target=normalize((name.startsWith('/')?'web/':dirname(f)+'/')+name.split('?')[0]);
  assert(files.includes(target),f+' -> '+name);
 }
}
const browser=await readFile('web/entry.js','utf8');
const base=browser.match(/const officeURL='([^']+)'/)[1];
assert.equal(new URL(base).protocol,'https:');
assert(!/fetch\(|XMLHttpRequest|localStorage|sessionStorage|document\.cookie/.test(browser));
assert(!/\/api\//.test(browser));
const mock=Function('location','amap','document','navigate','selectAgent','conversations','assignTask',route+'; return visitOfficeLink()');
const amap=Object.fromEntries(agents.map(a=>[a.id,a]));
function open(hash,hasModal=false){
 const log=[];
 mock({hash},amap,{querySelector:()=>hasModal},p=>log.push(p),id=>log.push(id),{open:id=>log.push('chat:'+id)},id=>log.push('assign:'+id));
 return log;
}
for(const mode of ['assign','chat']){
 assert(browser.includes('officeURL+'+"'#"+mode+"/'"+'+id'));
 for(const {id} of agents){
  const target=new URL('#'+mode+'/'+id,base);
  assert.deepEqual(open(target.hash),['overview',id,mode+':'+id]);
  assert.deepEqual(open(target.hash,true),[]);
 }
}
for(const bad of ['#assign/unknown','#approve/production','#chat/constructor','#assign/production?approve=true','#assign/__proto__','#chat/director/extra']){
 assert.equal(open(bad).length,1);
}
console.log('Vercel: '+files.length+' public files, 34 role links, no direct writes, invalid routes and privacy checks passed.');

import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
const hooks=registerHooks({resolve(id,ctx,next){
 if(id.startsWith('/v30/'))return {shortCircuit:true,url:pathToFileURL('web'+id.split('?')[0]).href};
 return next(id,ctx);
}});
try{
 const {createOffice,portrait}=await import('../web/v30/office.js');
 assert.equal(typeof createOffice,'function');
 assert.equal(typeof portrait,'function');
 console.log('Vercel: production 3D module graph loads without external imports.');
}finally{hooks.deregister()}
