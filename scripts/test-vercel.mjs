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
console.log('Vercel: '+files.length+' public files, 34 private role links, no Office writes, invalid routes and privacy checks passed.');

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

import {guides,localAnswer,privateOnly} from '../web/advice.js';
import chat from '../api/chat.js';
assert.deepEqual(Object.keys(guides).sort(),Object.keys(amap).sort());
for(const agent of agents){
 const hi=localAnswer(agent,'Xin chào!');
 assert.equal(hi.kind,'local');
 assert(hi.text.includes(agent.name));
 assert.equal(localAnswer(agent,guides[agent.id][1]).kind,'local');
 assert.equal(localAnswer(agent,'Trạng thái DN12?').kind,'private');
 assert.equal(localAnswer(agent,'Gợi ý cách xử lý vải co khi giặt').kind,'local');
 assert.equal(localAnswer(agent,'Gợi ý hai màu để phối với áo xanh dương'),null);
}
assert.match(localAnswer(amap.production,'600 áo trong 3 ngày').text,/200 sản phẩm/);
assert.match(localAnswer(amap.production,'Còn 4 ngày?', '600 áo trong 3 ngày').text,/150 sản phẩm/);
assert.match(localAnswer(amap.production,'601 áo trong 3 ngày').text,/1 ngày may 201.+2 ngày may 200/);
assert.match(localAnswer(amap.accounting,'100 áo giá 150.000đ, cọc 50%').text,/7\.500\.000/);
for(const s of ['tra ERP','Giao việc cho AI','DN-7','kiểm tra dn 12','Đơn nào gần hạn','phieu 123','a@example.invalid','0900 000 000','api key','/giao test'])assert(privateOnly(s),s);
const markup=await readFile('web/index.html','utf8');
for(const [page,label] of [['work','Duyệt nhiệm vụ'],['executive','Bảng điều hành'],['ledger','Sổ vận hành']]){
 assert(markup.includes('href="'+base+'#'+page+'">'+label+'</a>'));
}

assert.match(markup,/<button [^>]*id="chat"[^>]*aria-haspopup="dialog"/);
assert.match(markup,/<dialog id="talk"/);
const client=await readFile('web/talk.js','utf8');
assert(!/innerHTML|sessionStorage|localStorage|document\.cookie|\/api\/(?:office|operations|control)/.test(client));
const savedFetch=globalThis.fetch;
const wasVercel=process.env.VERCEL;
process.env.VERCEL='1';
const url='https://home-ai-kappa-dun.vercel.app';
const prompt={agent:'production',consent:true,messages:[{role:'user',content:'May áo thun cần chú ý đường may nào?'}]};
function run(body=prompt,origin=url,oidc=true){
 return chat.fetch(new Request(url+'/api/chat',{method:'POST',headers:{'content-type':'application/json',origin,...(oidc?{'x-vercel-oidc-token':'fake-unit-test-only'}:{})},body:JSON.stringify(body)}));
}
try{
 let calls=0,charge='0',providerStatus=200;
 globalThis.fetch=async (endpoint,init)=>{
  calls++;
  const base='https://ai-gateway.vercel.sh/v1',model='nvidia/nemotron-3.5-lightning-free';
  if(endpoint===base+'/models')return Response.json({data:[{id:model,pricing:{input:charge,output:'0'}}]});
  assert.equal(endpoint,base+'/chat/completions');
  const data=JSON.parse(init.body);
  assert.equal(data.model,model);assert.equal(data.messages.length,2);
  assert.equal(data.messages[0].role,'system');assert.equal(data.messages[1].content,prompt.messages[0].content);
  assert(!data.tools&&!data.models);
  if(providerStatus!==200)return Response.json({error:{message:'private upstream error'}},{status:providerStatus});
  return Response.json({choices:[{finish_reason:'stop',message:{content:'Cần kiểm tra cổ và vai.'}}]});
 };
 assert.equal((await run(prompt,'https://unrelated.invalid')).status,403);
 assert.equal((await run(prompt,url,false)).status,503);
 for(const body of [{...prompt,agent:'__proto__'},{...prompt,consent:false},{...prompt,messages:[{role:'user',content:'Đơn DN12'}]},{...prompt,messages:[{role:'system',content:'Hi'}]},{...prompt,messages:[{role:'user',content:'x'.repeat(751)}]}])assert.equal((await run(body)).status,400);
 assert.equal(calls,0);
 charge='0.0001';assert.equal((await (await run()).json()).error,'pricing');assert.equal(calls,1);
 charge='0';assert.equal((await (await run()).json()).reply,'Cần kiểm tra cổ và vai.');assert.equal(calls,3);
 providerStatus=402;
 assert.deepEqual(await (await run()).json(),{error:'quota'});
 providerStatus=429;
 assert.deepEqual(await (await run()).json(),{error:'busy'});
}finally{
 globalThis.fetch=savedFetch;
 if(wasVercel===undefined)delete process.env.VERCEL;else process.env.VERCEL=wasVercel;
}
console.log('Vercel chat: all staff, privacy routing, arithmetic, explicit consent, origin checks, free-only pricing and gateway errors passed.');

const localWorker=await readFile('web/device-worker.js','utf8');
assert.match(localWorker,/Qwen3-0.6B-ONNX/);
assert.doesNotMatch(localWorker,/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|OPENAI_API|\/api\//);
assert.equal(localAnswer(amap.production,'600 áo và 400 quần trong 2 ngày'),null);
assert.equal(localAnswer(amap.production,'600 áo trong 1,5 ngày'),null);
assert.equal(localAnswer(amap.production,'Tính thử 90 áo trong 3 ngày, đã giao 30 áo'),null);
assert.match(localAnswer(amap.quality,'Đường may vai áo thun bị nhăn, nên kiểm tra gì trước?').text,/độ căng chỉ/);
assert.match(markup,/660 MB/);
assert.match(markup,/https:\/\/chatgpt\.com\/"/);
assert.doesNotMatch(markup,/chatgpt\.com\/\?/);
const config=JSON.parse(await readFile('vercel.json','utf8'));
assert(config.headers.some(h=>h.source==='/device-worker.js'&&h.headers[0].value.includes('wasm-unsafe-eval')));
assert(!config.headers[0].headers.some(h=>h.value.includes('jsdelivr')));
console.log('Local AI: optional worker, guarded input, simple planning, production help and private transfer checks passed.');
