import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {rooms,desks,seats,startPath,journey,planMeeting} from '../app/floor.js';
const hooks=registerHooks({resolve(id,ctx,next){
 if(id==='three')return {shortCircuit:true,url:new URL('../app/vendor/three.module.min.js',import.meta.url).href};
 return next(id,ctx);
}});
const {figure,pose,palette}=await import('../app/staff.js');
hooks.deregister();
const main=readFileSync(new URL('../app/main.js',import.meta.url),'utf8');
const ids=[...main.split('const AGENTS=[')[1].split('];')[0].matchAll(/id:'(\w+)'/g)].map(m=>m[1]);
assert.equal(ids.length,17);
assert.deepEqual(rooms.flatMap(r=>r.staff).sort(),[...ids].sort());
assert.equal(new Set(Object.values(desks).map(d=>[d.x,d.z].join(','))).size,17);
assert.equal(new Set(ids.map(i=>JSON.stringify(palette(i)))).size,17);
const starts=[];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
for(const [i,id] of ids.entries()){
 const actor=figure(id),d=desks[id],route=journey(startPath(id));
 const far=d.room.z>0?d.index>=2:d.index<2;
 starts.push({...route,delay:far?i%3*.066:.19+i%3*.061});
 const end=route.sample(route.duration);
 assert(distance(end,d)<1e-6);assert.equal(end.sit,1);assert.equal(route.sample(0).sit,0);
 for(let t=0;t<=route.duration;t+=.11){
  const p=route.sample(t);pose(actor,p,t,i,'running',false,false,true);
  actor.root.updateMatrixWorld(true);
  actor.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
 }
 assert.equal(actor.legs.length,2);assert.equal(actor.arms.length,2);
 actor.root.traverse(o=>{if(o.isMesh){assert(o.geometry.attributes.color);assert(o.geometry.attributes.position.array.every(Number.isFinite))}});
}
function clear(routes,step){
 const end=Math.max(...routes.map(r=>r.duration+r.delay));
 assert(end<24,'Excessive delay on approach');
 for(let time=0;time<=end;time+=step){
  const pos=routes.map(r=>r.sample(time-r.delay));
  for(let i=0;i<pos.length;i++){
   const p=pos[i];
   assert(Math.abs(p.x)<11.7&&Math.abs(p.z)<7.11);
   for(let j=0;j<i;j++)if(distance(p,pos[j])<.54)throw Error('Collision '+routes[i].id+' / '+routes[j].id+' at '+time);
   if(Math.abs(Math.abs(p.z)-1)<.16)assert(Math.abs(p.x-Math.round(p.x/7.8)*7.8)<.65,'Door clearance');
   if(p.z>3.58&&p.z<5.06)assert(p.x<-.2||p.x>2.75,'Table clearance');
  }
 }
}
clear(starts,.025);
const members=ids.filter(id=>id!=='director');
let count=0;
for(const a of members)for(const b of members)for(const c of members){
 if(a===b||b===c||a===c)continue;
 const team=[a,b,c,'director'];count++;
 for(const back of [false,true]){
  const routes=planMeeting(team,back);
  clear(routes,.075);
  for(const [i,r] of routes.entries()){
   assert(distance(r.sample(0),back?seats[i]:desks[r.id])<1e-6);
   assert(distance(r.sample(r.duration),back?desks[r.id]:seats[i])<1e-6);
   assert.equal(r.sample(r.duration).sit,1);
  }
 }
}
console.log('Studio: 17 distinct articulated people and desks, 5 departments and meeting room, '+count+' team arrangements to table and back, door and separation checks passed.');

// Floor hit targets, including edges, keep the hall outside the rooms.
const {roomAt}=await import('../app/floor.js');
for(const r of rooms){
 assert.equal(roomAt(r.x,r.z),r.id);
 for(const id of r.staff)assert.equal(roomAt(desks[id].x,desks[id].z),r.id);
 for(const z of [-.9,0,.9])assert.equal(roomAt(r.x,z),undefined);
}
for(const x of [-12,-3.9,3.9,12])assert.equal(roomAt(x,4),undefined);

const {questions,officeFacts,answerFor,jobReply}=await import('../app/staff-answers.js');
assert.deepEqual(Object.keys(questions).sort(),[...ids].sort());
const readAt='2026-12-20T03:00:00.000Z';
const data={fresh:true,day:'2026-12-20',source:readAt,quotes:[],leads:[],issues:[],summary:{past:1,assigned:0,waiting:2,activeLines:0},profit:{rows:[],conflicts:[]},dispatch:[
 {code:'DN70',due:'2026-12-10',risk:'past',remaining:null,line:null,eta:null,blocks:['Chưa xác nhận tiến độ và vật tư']},
 {code:'DN71',due:'2026-12-21',risk:'near',remaining:0,line:null,eta:null,blocks:[]}
]};
const snapshot={readAt,orders:data.dispatch.map(r=>({code:r.code,closed:false,due:r.due,ordered:123,delivered:null,erpLate:null})),metrics:{stockRows:0,fabricReceipts:2,defectRows:0,openWithoutPlan:0}};
const lookup=(text,context='')=>officeFacts('production',text,data,snapshot,context);
const stock=lookup('Còn vật tư không?');
assert.match(stock.body,/tồn kho/);assert.doesNotMatch(stock.body,/hóa đơn/);
assert.match(lookup('DN 70').body,/chưa rõ/);
assert.match(lookup('DN70').body,/chưa đủ để kết luận/);
assert.match(lookup('Hạn giao đơn này?','DN70').body,/10\/12\/2026/);
assert.doesNotMatch(lookup('DN7').body,/DN70|123/);
assert.doesNotMatch(lookup('DN70-A').body,/Đặt 123/);
assert.match(lookup('DN70, DN71').body,/DN71/);
assert.match(lookup('Đơn nào gần hạn?').body,/DN71/);
assert.doesNotMatch(lookup('Đơn nào gần hạn?').body,/DN70/);
assert.match(lookup('DN71 đã may xong chưa?').body,/thêm 0 sản phẩm/);
assert.match(lookup('Đơn nào đã trễ?').body,/ghi trễ trong ERP 0/);
assert.match(lookup('DN70 lợi nhuận?').body,/Chưa đủ/);
assert.match(lookup('DN70 VAT?').body,/cột AH/);
assert.match(lookup('DN70 công nợ?').body,/phiếu thu/);
for(const fail of [{...data,source:'drift'},{...data,fresh:false},null]){
 const msg=officeFacts('logistics','DN70',fail,snapshot);
 assert(!msg.at);assert.doesNotMatch(msg.body,/123/);
}
const duplicate={...snapshot,orders:[...snapshot.orders,snapshot.orders[0]]};
assert.match(officeFacts('orders','DN70',data,duplicate).body,/2 dòng ERP/);
const doneJob={stage:'review',plan:['production','orders'],result:{sections:[{role:'orders',analysis:'Kiểm tra A',action:'Đối chiếu B'}]}};
assert.equal(jobReply(doneJob,'orders'),'Kiểm tra A\nĐối chiếu B');
assert.equal(jobReply(doneJob,'production'),'');
assert.equal(jobReply({...doneJob,stage:'draft'},'orders'),'');
assert.equal(jobReply({...doneJob,outdated:true},'orders'),'');
assert.equal(jobReply({...doneJob,plan:['production']},'orders'),'');
const originalFetch=globalThis.fetch;
try{
 const fixtures={'/api/control':data,'/api/operations':{snapshot},'/api/marketing/work':{reports:[{result:{channels:['arden','giatot','tiktok'].map(channel=>({channel,status:'verified',readAt,metrics:[{label:'Kênh',value:channel}]}))}}]}};
 globalThis.fetch=async(path,init)=>{
  assert.equal(init?.method??'GET','GET');
  assert(Object.hasOwn(fixtures,path));
  return {ok:true,json:async()=>fixtures[path]};
 };
 for(const id of ids){
  const answer=await answerFor({id},questions[id],'',{fmt:s=>s});
  assert(!/chưa trả lời|undefined|NaN|chưa trả lời được/i.test(answer.body),id+' failed. '+answer.body);
  if(id==='media'){assert.match(answer.body,/tiktok/);assert.doesNotMatch(answer.body,/giatot/)}
  else if(id==='seo'){assert.match(answer.body,/giatot/);assert.doesNotMatch(answer.body,/tiktok/)}
  else assert.equal(answer.at,readAt,id);
 }
}finally{globalThis.fetch=originalFetch}
console.log('Floor and conversations: 6 room targets, 17 roles, read-only prompts, order identification, safe unknowns, stale-data refusal, job attribution passed.');
