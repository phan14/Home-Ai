import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const req=(path,init={})=>new Request('https://test.invalid'+path,init);
const html=await worker.fetch(req('/'));assert.equal(html.status,200);assert.match(await html.text(),/Arden AI Office/);
assert.equal((await worker.fetch(req('/vendor/three.module.min.js'))).status,200);
const status=await (await worker.fetch(req('/api/status'))).json();assert.equal(status.configured,false);
assert.equal((await worker.fetch(req('/api/run',{method:'POST',headers:{origin:'https://test.invalid'}}))).status,401);
assert.equal((await worker.fetch(req('/api/run',{method:'POST',headers:{origin:'https://test.invalid','oai-authenticated-user-id':'test'}}))).status,503);
assert.equal((await worker.fetch(req('/api/run',{method:'POST',headers:{origin:'https://other.invalid','oai-authenticated-user-id':'test'}}))).status,403);
console.log('Worker, assets, auth and unconfigured API checks passed.');
const auth={'origin':'https://test.invalid','oai-authenticated-user-id':'test','content-type':'application/json'};
const mkReq=(body,headers=auth)=>req('/api/erp',{method:'POST',headers,body:JSON.stringify(body)});
assert.equal((await worker.fetch(mkReq({report:'overview'},{}))).status,403);
assert.equal((await worker.fetch(mkReq({report:'overview'}, {origin:'https://test.invalid'}))).status,401);
assert.equal((await worker.fetch(mkReq({report:'bogus'}))).status,400);
assert.equal((await worker.fetch(mkReq({report:'overview'}))).status,503);
const header=Array(34).fill('');header[0]='Mã đơn';header[18]='SL giao thực tế';header[30]='Công nợ còn lại';
const row=Array(34).fill('');row[0]='DN1';row[1]='KH001';row[17]=100;row[18]=120;row[22]=18000000;row[23]=1440000;row[24]=19440000;row[29]=7500000;row[30]=11940000;row[27]='Đã giao';
let callNames=[];const bind={invoke:async(id,tool,args)=>{callNames.push(tool);assert.equal(args.spreadsheet_id,'SAMPLE_ERP_SHEET_ID');const result=tool==='get_spreadsheet_metadata'?{properties:{title:'TEST SOURCE'},sheets:[{properties:{title:'Đơn hàng chi tiết'}}]}:{valueRanges:[{values:[[],[],header,row]}]};return {status:'success',result:{structuredContent:result,content:[]}}}};
const rr=await worker.fetch(mkReq({report:'overview'}),{}, {props:{CONNECTORS:bind}});assert.equal(rr.status,200);const data=await rr.json();assert.equal(data.status,'success');assert.equal(data.report.metrics.find(x=>x.label==='Mã đơn duy nhất').value,'1');assert.equal(data.report.metrics.find(x=>x.label==='Công nợ còn lại (cột AE)').value,'11.940.000 đ');assert.equal(data.report.source,'TEST SOURCE');assert.deepEqual(callNames,['get_spreadsheet_metadata','get_spreadsheet_ranges']);
const er=await worker.fetch(mkReq({report:'overview'}),{}, {props:{CONNECTORS:{invoke:()=>({status:'reauthentication_required',message:'Connect'})}}});assert.equal(er.status,401);assert.equal((await er.json()).status,'reauthentication_required');
console.log('ERP connection contract, source allowlist, authentication, aggregation, and error checks passed.');
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
const sql=new DatabaseSync(':memory:');for(const name of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+name,'utf8'));
const db={prepare(query){const stmt=sql.prepare(query);return {bind(...args){return {first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>stmt.run(...args)};}};}};
const env={DB:db},browserAuth={'origin':'https://test.invalid','oai-authenticated-user-id':'test','content-type':'application/json'};
const api=(path,body,headers=browserAuth)=>worker.fetch(req(path,{method:'POST',headers,body:JSON.stringify(body)}),env);
const callMCP=async(name,args={},headers=browserAuth)=>await (await api('/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}},headers)).json();
const discover=await (await api('/mcp',{jsonrpc:'2.0',id:1,method:'tools/list'})).json();assert.equal(discover.result.tools.length,24);assert(discover.result.tools.some(t=>t.name==='get_workshop_overview'));
assert.equal((await worker.fetch(req('/api/office'),env)).status,401);
assert.equal((await callMCP('get_office_queue',{},{})).error.code,-32001);
const job={id:'JOB-'+crypto.randomUUID(),title:'Rà soát công nợ',request:'Chỉ đọc dữ liệu ERP',role:'accounting'};
assert.equal((await api('/api/office/job',job,{...browserAuth,origin:'https://other.invalid'})).status,403);
assert.equal((await api('/api/office/job',job)).status,200);
assert.equal((await api('/api/office/job',job)).status,200);
assert.equal((await callMCP('get_office_queue')).result.structuredContent.queue.length,0,'Unapproved drafts invisible');
assert.equal((await callMCP('claim_office_job',{id:job.id})).result.isError,true);
const approve=await api('/api/office/decision',{id:job.id,action:'approve'});assert.equal(approve.status,200);
let q=(await callMCP('get_office_queue')).result.structuredContent.queue;assert.equal(q.length,1);assert.equal(q[0].id,job.id);assert.deepEqual(q[0].plan,['accounting','vat','audit']);
const claimed=(await callMCP('claim_office_job',{id:job.id})).result.structuredContent.job;assert.equal(claimed.stage,'processing');
assert.equal((await callMCP('claim_office_job',{id:job.id})).result.isError,true);
assert.equal((await callMCP('get_office_queue')).result.structuredContent.queue.length,0);
let payload={summary:'Kiểm thử dữ liệu giả lập',sourceReadAt:new Date().toISOString(),ranges:['Đơn hàng chi tiết!A2:AH349'],metrics:[{label:'Mã đơn',value:'1 (test)'}],sections:['accounting','vat','audit'].map(role=>({role,analysis:'Kiểm tra giả lập',action:'Rà soát'}))};
assert.equal((await callMCP('complete_office_job',{id:job.id,revision:claimed.revision-1,...payload})).result.isError,true);
assert.equal((await callMCP('complete_office_job',{id:job.id,revision:claimed.revision,...payload,sections:payload.sections.slice(0,1)})).result.isError,true);
const delivered=(await callMCP('complete_office_job',{id:job.id,revision:claimed.revision,...payload})).result.structuredContent.saved;assert.equal(delivered.stage,'review');
assert.equal((await api('/api/office/cancel',{id:job.id})).status,409);
assert.equal((await api('/api/office/decision',{id:job.id,action:'return',note:''})).status,400);
assert.equal((await api('/api/office/decision',{id:job.id,action:'return',note:'Cần đối chiếu phiếu thu'})).status,200);
assert.equal((await callMCP('get_office_queue')).result.structuredContent.queue.length,0);
assert.equal((await api('/api/office/decision',{id:job.id,action:'approve'})).status,200);
const retry=(await callMCP('claim_office_job',{id:job.id})).result.structuredContent.job;
assert.notEqual(retry.revision,claimed.revision);
assert.equal((await callMCP('complete_office_job',{id:job.id,revision:claimed.revision,...payload})).result.isError,true);
assert.equal((await callMCP('complete_office_job',{id:job.id,revision:retry.revision,...payload})).result.structuredContent.saved.stage,'review');
assert.equal((await api('/api/office/decision',{id:job.id,action:'accept',note:'Đã rà'})).status,200);
const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
assert.equal((await callMCP('save_office_daily_brief',{date,...payload})).result.structuredContent.saved.id,'DAILY-'+date);
assert.equal((await callMCP('save_office_daily_brief',{date,...payload})).result.structuredContent.saved.id,'DAILY-'+date);
assert.equal((await callMCP('get_office_daily_brief')).result.structuredContent.report.result.mode,'chatgpt_analysis');
assert.equal((await callMCP('save_office_daily_brief',{date,...payload,sourceReadAt:'2020-01-01'})).result.isError,true);
const listing=await (await worker.fetch(req('/api/office',{headers:browserAuth}),env)).json();assert.equal(listing.reports.length,1);assert.equal(listing.jobs.length,1);assert.equal(listing.jobs[0].status,'done');assert.equal(listing.jobs[0].stage,'accepted');
console.log('V3: database migration, authenticated queue, idempotency, MCP report write/readback, validation and unauthorized write checks passed (local fixtures only).');

const another={...job,id:'JOB-'+crypto.randomUUID(),title:'Hạn giao',role:'production',priority:'urgent'};
assert.equal((await api('/api/office/job',another)).status,200);
assert.equal((await api('/api/office/decision',{id:another.id,action:'approve'})).status,200);
const firstClaim=(await callMCP('claim_office_job',{id:another.id})).result.structuredContent.job;
sql.prepare("UPDATE office_work SET lease_until=? WHERE id=?").run('2020-01-01T00:00:00Z',another.id);
assert.equal((await callMCP('get_office_queue')).result.structuredContent.queue[0].id,another.id);
const secondClaim=(await callMCP('claim_office_job',{id:another.id})).result.structuredContent.job;
assert.equal(secondClaim.revision,firstClaim.revision+1);
assert.equal((await api('/api/office/cancel',{id:another.id})).status,200);
assert.equal((await callMCP('complete_office_job',{id:another.id,revision:secondClaim.revision,...payload})).result.isError,true);
console.log('V4: owner approval gate, specialist plan, claim lease, revision checks, mandatory review, return/re-approve, accept and cancel passed.');

// V5 fixtures verify explicit allowlists, no Gmail message body disclosure, bounded CRM and Clay.
const crmReq=(action,headers=auth)=>req('/api/crm',{method:'POST',headers,body:JSON.stringify({action})});
assert.equal((await worker.fetch(crmReq('leads',{}))).status,403);
assert.equal((await worker.fetch(crmReq('leads',{origin:auth.origin}))).status,401);
assert.equal((await worker.fetch(crmReq('send'))).status,400);
assert.equal((await worker.fetch(crmReq('leads'))).status,503);
const ch=['Doanh nghiệp','Khu vực','Website','Tên miền','Quy mô','Ngành','Mô hình kinh doanh','Email công khai','Điện thoại công khai','Trang liên hệ','Nguồn email','Nguồn điện thoại','LinkedIn','Ưu tiên sơ bộ','Trạng thái','Ngày tìm','Xác minh'];
const cr=['Test company','HCM','javascript:alert(1)','example.test','','Fashion','','sales@example.test','0123','','https://example.test/contact','','','Cao','Chưa liên hệ','','Chưa kiểm tra'];
const cr2=['Test company 2','','https://example.test','','','','','invalid-mail','','','','','','Trung bình','Đã liên hệ','',''];
let calls=[],wrongAccount=false,badSchema=false;
const crmBinding={invoke:async(id,tool,args)=>{
 calls.push(tool);let value;
 if(tool.startsWith('get_spreadsheet')){assert.equal(id,'SAMPLE_DRIVE_CONNECTOR');assert.equal(args.spreadsheet_id,'SAMPLE_CRM_SHEET_ID');}
 if(tool==='get_spreadsheet_metadata')value={sheets:[{properties:{title:'Khách hàng'}}],properties:{title:'FIXTURE'}};
 else if(tool==='get_spreadsheet_ranges'){assert.deepEqual(args.ranges,[{sheet_name:'Khách hàng',range:'A1:Z201'}]);value={valueRanges:[{values:[badSchema?[]:ch,cr,cr2,[]]}]}}
 else if(tool==='get_profile'||tool==='list_drafts'){assert.equal(id,'SAMPLE_GMAIL_CONNECTOR');assert.equal(args.link_id,'SAMPLE_GMAIL_LINK');value=tool==='get_profile'?{email:wrongAccount?'wrong@example.test':'office@example.invalid'}:{drafts:[{subject:'PRIVATE SUBJECT',to:['private@example.test']}],next_page_token:'more'};}
 else if(tool==='search_companies'){assert.equal(id,'SAMPLE_CLAY_CONNECTOR');assert.match(args.dslQuery,/Ho Chi Minh City/);value={taskId:'mcp-task_fixture'}}
 else if(tool==='get_task_context'){assert.equal(args.taskId,'mcp-task_fixture');value={taskId:args.taskId,companies:{a:{name:'Local',country:'Vietnam',locality:'HCM',website:'https://example.test'},b:{name:'Foreign',country:'United States',locality:'Ohio'}}}}
 else throw Error('unexpected connector tool');
 return {status:'success',result:{structuredContent:value}};
}};
const invokeCRM=action=>worker.fetch(crmReq(action),{}, {props:{CONNECTORS:crmBinding}});
const crmTest=await (await invokeCRM('leads')).json();assert.deepEqual(crmTest.data.metrics,{total:2,high:1,email:1,phone:1,uncontacted:1});assert.equal(crmTest.data.leads[0].website,'');assert.equal(crmTest.data.leads[1].email,'');assert.deepEqual(calls,['get_spreadsheet_metadata','get_spreadsheet_ranges']);
badSchema=true;assert.equal((await (await invokeCRM('leads')).json()).status,'schema_changed');badSchema=false;
calls=[];wrongAccount=true;assert.equal((await (await invokeCRM('gmail')).json()).status,'account_mismatch');assert.deepEqual(calls,['get_profile']);wrongAccount=false;
calls=[];const gmail=await (await invokeCRM('gmail')).json();assert.equal(gmail.data.draftCount,1);assert.equal(gmail.data.hasMore,true);assert(!JSON.stringify(gmail).includes('PRIVATE SUBJECT'));assert(!JSON.stringify(gmail).includes('private@example.test'));assert.deepEqual(calls,['get_profile','list_drafts']);
calls=[];const clay=await (await invokeCRM('prospect')).json();assert.equal(clay.data.companies.length,1);assert.equal(clay.data.scanned,2);assert.deepEqual(calls,['search_companies','get_task_context']);
assert.match(await (await worker.fetch(req('/'))).text(),/id="page-crm"/);
assert.equal((await worker.fetch(req('/crm.js'))).status,200);
console.log('V5: CRM mapping, metrics, authorization and schema checks; Gmail account guard and draft privacy; bounded Clay search and location filters; UI asset passed (local fixtures).');

// V6 live Marketing adapter: only fixed account/site reads; no writes, independent partial data.
const mkReqLive=(channel,action='read',headers=auth)=>req('/api/marketing/live',{method:'POST',headers,body:JSON.stringify({channel,action})});
assert.equal((await worker.fetch(mkReqLive('arden','read',{}))).status,403);
assert.equal((await worker.fetch(mkReqLive('arden','read',{origin:auth.origin}))).status,401);
assert.equal((await worker.fetch(mkReqLive('https://unknown.invalid'))).status,400);
assert.equal((await worker.fetch(mkReqLive('arden','publish'))).status,400);
assert.equal((await worker.fetch(mkReqLive('tiktok','audit'))).status,400);
assert.equal((await worker.fetch(mkReqLive('arden'))).status,503);
let mcalls=[],mismatch=false,restFail=false;
const nativeJSON=x=>({status:'success',result:{structuredContent:x}});
const nativeText=x=>({status:'success',result:{content:[{type:'text',text:x}]}});
const fakeMK={invoke:async(id,tool,args)=>{
 mcalls.push(tool);
 if(['site_info','rest_api','audit_page'].includes(tool)){assert.equal(id,'SAMPLE_WPVIBE_CONNECTOR');assert(['https://ardenstyle.vn','https://xuongmaygiatot.vn'].includes(args.site_url))}
 if(tool==='site_info')return nativeText(JSON.stringify({site_url:args.site_url,site_name:'FIXTURE',plugins:['seo-by-rank-math/rank-math.php','seo-by-rank-math-pro/rank-math-pro.php'],connection_verification:{state:'verified'}})+'\n\nWPVibe usage: fixture');
 if(tool==='rest_api'){assert.equal(args.method,'GET');assert.equal(args.route,'/wp/v2/posts');assert.equal(args.query.per_page,10);if(restFail)return {status:'upstream_error'};return nativeJSON([{id:1,status:'publish',title:{rendered:'Fixture article'},date:'2026-12-25T10:00:00',link:args.site_url+'/fixture/?tracking=1',featured_media:3,meta:{rank_math_focus_keyword:'a'}},{id:2,status:'draft',title:{rendered:'Private'}}])}
 if(tool==='audit_page'){assert.deepEqual(args.categories,['seo']);assert.equal(args.page_url,args.site_url+'/');return nativeText('SEO 93/100  (mobile) — '+args.site_url+'/\n\n## SEO — 93/100')}
 if(['list_users','get_analytics','get_media'].includes(tool))assert.equal(id,'SAMPLE_UPLOAD_POST_CONNECTOR');
 if(tool==='list_users')return nativeJSON({result:{success:true,plan:'Free',profiles:[{username:'default',social_accounts:{tiktok:{handle:mismatch?'wrong-account':'xuongmayarden',reauth_required:false}}}]}});
 if(tool==='get_analytics'){assert.equal(args.profileUsername,'default');assert.deepEqual(args.platforms,['tiktok']);return nativeJSON({result:{tiktok:{followers:100,video_count:4,impressions:22,period_totals:{window_days:30,views:11,posts:2}}}})}
 if(tool==='get_media'){assert.equal(args.user,'default');assert.equal(args.platform,'tiktok');assert.equal(args.limit,10);return nativeJSON({result:{success:true,media:[{id:'test',caption:'Fixture video',timestamp:1798240000,permalink:'https://www.tiktok.com/@xuongmayarden/video/test?token=hidden'}]}})}
 throw Error('unexpected marketing connector tool')
}};
const fetchMK=(channel,action)=>worker.fetch(mkReqLive(channel,action),{}, {props:{CONNECTORS:fakeMK}});
let mk=await (await fetchMK('arden','read')).json();assert.equal(mk.data.connection,'verified');assert.equal(mk.data.rankMathPro,true);assert.equal(mk.data.posts.length,1);assert.equal(mk.data.posts[0].rankMathScore,null);assert.equal(mk.data.posts[0].link,'https://ardenstyle.vn/fixture/');assert.deepEqual(mcalls,['site_info','rest_api']);
restFail=true;mk=await (await fetchMK('giatot','read')).json();assert.equal(mk.data.posts,null);assert.equal(mk.data.connection,'verified');restFail=false;
mk=await (await fetchMK('giatot','audit')).json();assert.equal(mk.data.score,93);assert.match(mk.data.method,/không phải Rank Math/);
mcalls=[];mismatch=true;assert.equal((await (await fetchMK('tiktok','read')).json()).status,'account_mismatch');assert.deepEqual(mcalls,['list_users']);mismatch=false;
mk=await (await fetchMK('tiktok','read')).json();assert.equal(mk.data.analytics.followers,100);assert.equal(mk.data.analytics.period.views,11);assert.equal(mk.data.publishAvailable,false);assert.equal(mk.data.media[0].link,'https://www.tiktok.com/@xuongmayarden/video/test');assert(!JSON.stringify(mk).includes('token=hidden'));
assert.equal((await worker.fetch(req('/api/marketing/work'),env)).status,401);
assert.equal((await api('/api/marketing/job',{id:'not-allowed'},{})).status,401);
const mjob={id:'MKTJOB-'+crypto.randomUUID(),channel:'arden',title:'Test SEO',instructions:'Prepare a fixture ONLY',dueDate:date};
assert.equal((await api('/api/marketing/job',mjob,{...browserAuth,origin:'https://other.invalid'})).status,403);
assert.equal((await api('/api/marketing/job',mjob)).status,200);
assert.equal((await api('/api/marketing/job',mjob)).status,200);
assert.equal((await callMCP('get_marketing_queue')).result.structuredContent.queue.length,0);
assert.equal((await callMCP('claim_marketing_job',{id:mjob.id})).result.isError,true);
assert.equal((await api('/api/marketing/decision',{id:mjob.id,action:'approve'})).status,200);
assert.equal((await callMCP('get_marketing_queue')).result.structuredContent.queue[0].id,mjob.id);
assert.equal((await callMCP('get_office_queue')).result.structuredContent.queue.length,0);
const mclaimed=(await callMCP('claim_marketing_job',{id:mjob.id})).result.structuredContent.job;
assert.deepEqual(mclaimed.plan,['seo','sales','audit']);
assert.equal((await callMCP('claim_marketing_job',{id:mjob.id})).result.isError,true);
const mout={id:mjob.id,revision:mclaimed.revision,summary:'Test only',deliverable:'Test draft, not published',evidence:[],qa:['Fixture not a verified fact']};
assert.equal((await callMCP('complete_marketing_job',{...mout,revision:mclaimed.revision-1})).result.isError,true);
assert.equal((await callMCP('complete_marketing_job',mout)).result.structuredContent.saved.stage,'review');
assert.equal((await api('/api/marketing/decision',{id:mjob.id,action:'return',note:''})).status,409);
assert.equal((await api('/api/marketing/decision',{id:mjob.id,action:'return',note:'Review'})).status,200);
assert.equal((await api('/api/marketing/decision',{id:mjob.id,action:'approve'})).status,200);
const newClaim=(await callMCP('claim_marketing_job',{id:mjob.id})).result.structuredContent.job;
assert.equal((await callMCP('complete_marketing_job',mout)).result.isError,true);
assert.equal((await callMCP('complete_marketing_job',{...mout,revision:newClaim.revision})).result.structuredContent.saved.result.externalWrite,false);
assert.equal((await api('/api/marketing/decision',{id:mjob.id,action:'accept'})).status,200);
const reportData={date,summary:'Marketing test',channels:[{channel:'arden',status:'verified',readAt:new Date().toISOString(),note:'Fixture only',metrics:[{label:'posts',value:'10'}]}],recommendations:['Review topics']};
assert.equal((await callMCP('save_marketing_report',{...reportData,date:'2020-01-01'})).result.isError,true);
assert.equal((await callMCP('save_marketing_report',reportData)).result.structuredContent.saved.id,'MKTREP-'+date);
assert.equal((await callMCP('save_marketing_report',{...reportData,channels:[{channel:'arden',status:'unavailable',note:'fixture access failure',readAt:'',metrics:[]}]})).result.structuredContent.saved.result.channels[0].status,'verified');
assert.equal((await callMCP('get_marketing_report')).result.structuredContent.report.result.mode,'chatgpt_marketing_report');
const mw=await (await worker.fetch(req('/api/marketing/work',{headers:browserAuth}),env)).json();
assert.equal(mw.jobs[0].stage,'accepted');assert.equal(mw.reports.length,1);
assert.match(await (await worker.fetch(req('/'))).text(),/id="page-marketing"/);
assert.equal((await worker.fetch(req('/marketing.js'))).status,200);
console.log('V6: live connector contracts and cross-site allowlist, partial reads, SEO score separation, TikTok account guard and bounded reads, independent marketing DB/report, authenticated drafting queue, lease/revision/review and no external writes passed.');

// V7 read-only executive summary: real report schema and synthetic isolated fixtures.
const getEx=()=>worker.fetch(req('/api/executive',{headers:browserAuth}),env);
assert.equal((await worker.fetch(req('/api/executive'),env)).status,401);
assert.equal((await api('/api/executive',{action:'write'})).status,405);
assert.equal((await worker.fetch(req('/api/executive',{headers:browserAuth}),{})).status,503);
let ex=(await (await getEx()).json()).data;
assert.equal(ex.erp.metrics.find(x=>x.key==='orders').number,null);assert.equal(ex.alerts.length,0);
assert.equal(ex.marketing.channels.find(x=>x.channel==='giatot').status,'missing');
const reportFixture={...payload,date,sourceReadAt:new Date(Date.now()+1000).toISOString(),metrics:[
 {label:'Mã đơn duy nhất',value:'77'},{label:'Dòng chưa hoàn tất',value:'9'},{label:'Hạn ≤ 3 ngày (không CN)',value:'7'},
 {label:'Dòng báo trễ',value:'0'},{label:'Công nợ còn lại (AE)',value:'65.137.320 đ'},{label:'Dòng công nợ dương',value:'10'},
 {label:'Doanh thu thực tế (W)',value:'1.048.749.000 đ'},{label:'Dòng VAT chưa thấy khóa',value:'3'},
 {label:'Dòng giao khác số đặt',value:'68'},{label:'Dòng tồn kho',value:'Chưa có bản ghi'},{label:'Bản ghi chi phí',value:'—'}
]};
assert.equal((await callMCP('save_office_daily_brief',reportFixture)).result.structuredContent.saved.id,'DAILY-'+date);
const draft={...job,id:'JOB-'+crypto.randomUUID(),priority:'urgent',title:'Draft fixture'};
assert.equal((await api('/api/office/job',draft)).status,200);
const mDraft={...mjob,id:'MKTJOB-'+crypto.randomUUID(),title:'MKT fixture draft'};
assert.equal((await api('/api/marketing/job',mDraft)).status,200);
const before=sql.prepare('SELECT COUNT(*) AS n FROM office_work').get().n;
const exResponse=await getEx();assert.equal(exResponse.status,200);assert.equal(exResponse.headers.get('cache-control'),'no-store');
ex=(await exResponse.json()).data;
assert.equal(ex.erp.metrics.find(x=>x.key==='debt').number,65137320);
assert.equal(ex.erp.metrics.find(x=>x.key==='late').number,0);
assert.equal(ex.erp.metrics.find(x=>x.key==='inventory').number,null);
assert.deepEqual(ex.alerts.map(a=>a.key),['near','debtRows','vat','difference']);
assert(ex.alerts.every(a=>a.readAt===ex.erp.readAt));
assert(ex.queue.pending.some(x=>x.id===draft.id&&x.stage==='draft'));assert(ex.queue.pending.some(x=>x.id===mDraft.id));
assert(ex.queue.erp.draft>=1&&ex.queue.marketing.draft>=1);assert.equal(ex.externalWrite,false);
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM office_work').get().n,before);
assert.equal((await callMCP('get_executive_overview',{},{})).error.code,-32001);
assert.equal((await callMCP('get_executive_overview',{unexpected:true})).result.isError,true);
assert.equal((await callMCP('get_executive_overview')).result.structuredContent.overview.erp.id,ex.erp.id);
const execCRM=(body={action:'summary'},headers=auth)=>worker.fetch(req('/api/executive/crm',{method:'POST',headers,body:JSON.stringify(body)}),env,{props:{CONNECTORS:crmBinding}});
assert.equal((await execCRM({action:'summary'},{})).status,401);
assert.equal((await execCRM({action:'summary'},{...auth,origin:'https://other.invalid'})).status,403);
assert.equal((await execCRM({action:'send'})).status,400);
assert.equal((await execCRM({action:'summary',sheet:'other'})).status,400);
calls=[];let ecrm=await (await execCRM()).json();assert.deepEqual(ecrm.data.metrics,{...crmTest.data.metrics,highUncontacted:1});assert(!JSON.stringify(ecrm).includes('sales@example.test'));assert(!JSON.stringify(ecrm).includes('Test company'));assert.deepEqual(calls,['get_spreadsheet_metadata','get_spreadsheet_ranges']);
badSchema=true;assert.equal((await execCRM()).status,503);badSchema=false;
const old=JSON.parse(sql.prepare("SELECT result_json FROM office_work WHERE kind='daily' LIMIT 1").get().result_json);old.sourceReadAt='2020-01-01T00:00:00Z';
sql.prepare("UPDATE office_work SET result_json=? WHERE kind='daily'").run(JSON.stringify(old));ex=(await (await getEx()).json()).data;assert.equal(ex.erp.freshness,'stale');assert(ex.alerts.every(x=>x.stale));
sql.prepare("DELETE FROM office_work WHERE kind='daily'").run();sql.prepare("DELETE FROM marketing_work WHERE kind='report'").run();
ex=(await (await getEx()).json()).data;assert.equal(ex.erp,null);assert.equal(ex.marketing,null);assert.equal(ex.alerts.length,0);assert.equal(ex.history.length,0);
assert.match(await (await worker.fetch(req('/'))).text(),/id="page-executive"/);
assert.equal((await worker.fetch(req('/executive.js?v=7'))).status,200);
console.log('V7: private executive overview, unknown vs zero, freshness, evidence-linked alerts, all-queue counts, non-mutating reads, aggregate-only CRM and empty states passed.');

// V8 operational read and private snapshot; fixtures only, never mutate Google Sheets.
const opsHead=[
 {tab:'Đơn hàng chi tiết',start:4,end:'AH',width:34,cols:{0:'Mã đơn (Lần đặt SP)',4:'Ngày bắt đầu',6:'Hạn bàn giao (auto)',7:'Số ngày còn lại (không CN)',8:'Số ngày trễ',9:'Cảnh báo hạn',11:'Tên sản phẩm',13:'Chất liệu',17:'Số lượng đặt',18:'SL giao thực tế',21:'Thành tiền (dự kiến)',22:'Thành tiền (thực tế)',26:'Trạng thái (nhập)',27:'Trạng thái (auto)'}},
 {tab:'Lệnh sản xuất',start:4,end:'I',width:9,cols:{0:'Mã đơn',3:'Sản phẩm',6:'SL đặt',7:'SL yêu cầu',8:'Trạng thái'}},
 {tab:'GCS_LenhSanXuat',start:1,end:'L',width:12,cols:{0:'Mã lệnh',3:'Mã mẫu',4:'SL dự kiến',5:'Mã nhận',6:'Hẹn giao',8:'Tên mẫu'}},
 {tab:'GCS_NhanVai',start:1,end:'J',width:10,cols:{0:'Mã nhận',2:'Ngày nhận',3:'Loại vải',4:'Số lượng',5:'Đơn vị'}},
 {tab:'GCS_TonKho',start:1,end:'E',width:5,cols:{1:'Mẫu',2:'Có thể giao',4:'Chờ sửa sau giao'}},
 {tab:'GCS_CatHang',start:1,end:'H',width:8,cols:{0:'Mã cắt',3:'Mã lệnh',4:'SL cắt'}},
 {tab:'GCS_HoanThanh',start:1,end:'M',width:13,cols:{0:'Mã ghi',1:'Lệnh',5:'Thao tác',6:'SL nhập',9:'Đảo phiếu'}},
 {tab:'GCS_HangLoi',start:1,end:'I',width:9,cols:{0:'Mã phiếu',3:'Mã lệnh',4:'SL',5:'Phân loại'}},
 {tab:'Arden_ChiPhi',start:1,end:'Z',width:26,cols:{0:'Mã bản',2:'Mã đơn',4:'Loại',5:'Phiên bản',6:'SL',8:'Doanh thu trước VAT',9:'Vải',10:'Phụ liệu',11:'Cắt',12:'Công may',13:'In / thêu',14:'Hoàn thiện / đóng gói',15:'Vận chuyển',16:'Chi phí chung phân bổ',17:'Khác',18:'Tổng chi phí',19:'Giá thành / SP',20:'Lợi nhuận',21:'Biên lợi nhuận',23:'Trạng thái'}}
];
const opsRow=(i,vals)=>{const a=Array(opsHead[i].width).fill(null);for(const [k,v] of Object.entries(vals))a[k]=v;return a};
const plusDay=(s,n)=>new Date(Date.parse(s+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const opsRows=opsHead.map((s,i)=>[opsRow(i,s.cols)]);
opsRows[0].push(opsRow(0,{0:'DN901',2:'PRIVATE CUSTOMER',6:plusDay(date,-1),7:0,11:'Fixture polo',13:'Cotton',17:100,21:10000000,26:'Đang may',27:'Đang may'}));
opsRows[0].push(opsRow(0,{0:'DN902',6:plusDay(date,2),11:'Fixture shirt',13:'Kate',17:50,18:60,21:5000000,22:6000000,27:'Chưa thanh toán'}));
opsRows[0].push(opsRow(0,{0:'DN903',6:plusDay(date,2),11:'Fixture shorts',13:'Jean',17:50,21:5000000,27:'Chưa cọc'}));
opsRows[0].push(opsRow(0,{0:'DN904',6:'31/02/2026',11:'Fixture missing date',17:10,27:'Đang SX'}));
opsRows[1].push(opsRow(1,{0:'DN901',3:'Fixture polo',6:100,7:100,8:'Giữ kế hoạch'}),opsRow(1,{0:'DN902',3:'Fixture shirt',7:3}),opsRow(1,{0:'DN999',3:'Unmatched',7:40}),opsRow(1,{0:'DN903',3:'Fixture shorts',7:50}));
opsRows[3].push(opsRow(3,{0:'REC1',3:'Cotton',4:10,5:'kg'}),opsRow(3,{0:'REC2',3:'Cotton',4:20,5:'m'}));
opsRows[8].push(opsRow(8,{0:'C1',2:'DN902',4:'Thực tế',5:1,6:60,8:6000000,9:1000000,10:100000,11:200000,12:1000000,13:0,14:300000,15:0,16:200000,17:200000,18:3000000,20:3000000,23:'Đã chốt'}));
let opsCalls=[],opsBadHeader=false,opsReadFail=false;
const opsBinding={invoke:async(id,tool,args)=>{
 opsCalls.push(tool);assert.equal(id,'SAMPLE_DRIVE_CONNECTOR');assert.equal(args.spreadsheet_id,'SAMPLE_ERP_SHEET_ID');
 if(tool==='get_spreadsheet_metadata')return nativeJSON({sheets:opsHead.map((s,i)=>({properties:{title:s.tab,gridProperties:{rowCount:i===0?349:1200,columnCount:s.width}}}))});
 assert.equal(tool,'get_spreadsheet_ranges');assert.equal(args.value_render_option,'UNFORMATTED_VALUE');assert.deepEqual(args.ranges,opsHead.map((s,i)=>({sheet_name:s.tab,range:'A'+s.start+':'+s.end+(i===0?349:1000)})));
 if(opsReadFail)return {status:'reauthentication_required',message:'Connect fixture'};
 const copy=structuredClone(opsRows);if(opsBadHeader)copy[8][0][18]='Changed header';return nativeJSON({valueRanges:copy.map(values=>({values}))});
}};
const opGet=()=>worker.fetch(req('/api/operations',{headers:auth}),env);
const opLive=(body={action:'refresh'},headers=auth,binding=opsBinding)=>worker.fetch(req('/api/operations/live',{method:'POST',headers,body:JSON.stringify(body)}),env,{props:{CONNECTORS:binding}});
assert.equal((await worker.fetch(req('/api/operations'),env)).status,401);
assert.equal((await (await opGet()).json()).snapshot,null);
assert.equal((await opLive({action:'refresh'},{})).status,401);
assert.equal((await opLive({action:'refresh'},{...auth,origin:'https://wrong.invalid'})).status,403);
assert.equal((await opLive({action:'write'})).status,400);
assert.equal((await opLive({action:'refresh',spreadsheet_id:'other'})).status,400);
assert.equal((await opLive({action:'refresh'},auth,{})).status,503);
opsCalls=[];let oresp=await opLive();assert.equal(oresp.status,200);assert.equal(oresp.headers.get('cache-control'),'no-store');let odata=(await oresp.json()).snapshot;
assert.deepEqual(opsCalls,['get_spreadsheet_metadata','get_spreadsheet_ranges']);
assert.equal(odata.metrics.uniqueOrders,4);assert.equal(odata.metrics.openRows,3);assert.equal(odata.metrics.pastDueRows,1);assert.equal(odata.metrics.erpLateRows,0);assert.equal(odata.metrics.nearRows,1);assert.equal(odata.metrics.unknownDueRows,1);
assert.equal(odata.orders[0].actualRevenue,null);assert.equal(odata.orders[0].delivered,null);assert.equal(odata.orders[0].remaining,null);assert.equal(odata.orders[1].closed,true);assert.equal(odata.orders[3].due,null);
assert.equal(odata.metrics.unmatchedPlans,1);assert.equal(odata.metrics.closedPlans,1);assert.equal(odata.metrics.openWithoutPlan,1);
assert.equal(odata.metrics.fabricReceipts,2);assert.deepEqual(odata.fabrics.map(x=>x.unit),['kg','m']);assert.equal(odata.metrics.stockRows,0);
assert.equal(odata.metrics.costRecords,1);assert.equal(odata.costs.byOrder[0].calculatedProfit,3000000);assert.equal(odata.costs.byOrder[0].margin,50);
assert.equal(odata.ranges[0].clipped,false);assert.equal(odata.ranges[1].clipped,true);assert(!JSON.stringify(odata).includes('PRIVATE CUSTOMER'));assert.equal(odata.method,'live_connector');
assert.equal((await (await opGet()).json()).snapshot.readAt,odata.readAt);
opsBadHeader=true;assert.equal((await opLive()).status,503);opsBadHeader=false;assert.equal((await (await opGet()).json()).snapshot.readAt,odata.readAt,'Old snapshot survives schema failure');
opsReadFail=true;assert.equal((await opLive()).status,401);opsReadFail=false;
opsRows[8].push(opsRow(8,{0:'C2',2:'DN902',4:'Thực tế',5:1,8:6000000,18:3000000}));
odata=(await (await opLive()).json()).snapshot;assert.equal(odata.costs.byOrder[0].state,'ambiguous');assert.equal(odata.costs.byOrder[0].calculatedProfit,null);
opsRows[8].pop();opsRows[8][1][9]=null;odata=(await (await opLive()).json()).snapshot;assert.equal(odata.costs.byOrder[0].state,'review');assert.equal(odata.costs.byOrder[0].calculatedProfit,null);
opsRows[8]=[opsRows[8][0]];odata=(await (await opLive()).json()).snapshot;assert.equal(odata.metrics.costOrders,0);assert.equal(odata.metrics.reconciledCosts,0);assert.equal(odata.costs.byOrder.length,0);
const projected=opsHead.map((s,i)=>({tab:s.tab,lastRow:i===0?349:1000,clipped:i!==0,rows:opsRows[i].map(r=>r.map((x,j)=>Object.hasOwn(s.cols,j)?x:null))}));
const mpayload={sourceReadAt:new Date(Date.now()+1000).toISOString(),sheets:projected};
assert.equal((await callMCP('get_operations_snapshot',{},{})).error.code,-32001);
assert.equal((await callMCP('save_operations_snapshot',{...mpayload,sourceReadAt:'2020-01-01'})).result.isError,true);
const unsafe=structuredClone(mpayload);unsafe.sheets[0].rows[1][2]='PRIVATE CUSTOMER';assert.equal((await callMCP('save_operations_snapshot',unsafe)).result.isError,true);
const savedOps=(await callMCP('save_operations_snapshot',mpayload)).result.structuredContent.saved;assert.equal(savedOps.method,'chatgpt_verified_read');assert.equal(savedOps.metrics.uniqueOrders,4);
assert.equal((await callMCP('get_operations_snapshot')).result.structuredContent.snapshot.method,'chatgpt_verified_read');
const countBefore=sql.prepare('SELECT COUNT(*) AS n FROM operations_snapshot').get().n;assert.equal(countBefore,1);
assert.match(await (await worker.fetch(req('/'))).text(),/id="page-operations"/);assert.equal((await worker.fetch(req('/operations.js?v=8'))).status,200);
const {capacityPlan}=await import('../app/operations.js');
const example=capacityPlan([{code:'A',row:1,product:'Fixture',match:'open',requested:120,due:'2026-12-28',unpaidDeposit:false},{code:'B',row:2,match:'open',requested:30,due:'2026-12-28',unpaidDeposit:true},{code:'C',row:3,match:'unmatched',requested:50}],1,100,'2026-12-26',false);
assert.equal(example.alloc.length,1);assert.equal(example.alloc[0].finish,'2026-12-28','Sunday excluded');assert.equal(example.excluded,2);assert.equal(example.late,0);
assert.equal(capacityPlan([],0,100,'2026-12-26',false).error!==undefined,true);
assert.equal(capacityPlan([{code:'A',row:1,match:'open',requested:500,due:'2026-12-27'}],1,100,'2026-12-26',true).late,1);
console.log('V8: fixed nine-sheet live read, scoped snapshot, schema/error retention, order/due/plan cross-check, unit separation, blank-cost and version guards, privacy, MCP import, and Sunday-excluding capacity scenario passed.');
const {costScenario}=await import('../app/operations.js');
assert.deepEqual(costScenario(2000000,[300000,20000,100000,500000,0,80000,50000,50000,0],100),{cost:1100000,profit:900000,margin:45,unit:11000});
assert.equal(costScenario(1000000,[null,0,0,0,0,0,0,0,0],100),null);
assert.equal(costScenario(0,[1,0,0,0,0,0,0,0,0],0).margin,null);
assert.equal(costScenario(10,[20,0,0,0,0,0,0,0,0],1).profit,-10);
console.log('V8 client price scenario: full parts, margin, negative profit and no divide-by-zero passed.');

// V9 private owner ledger, isolated SQLite only.
{
const ledgerGet=(headers=auth)=>worker.fetch(req('/api/ledger?day='+date,{headers}),env);
const ledApi=(path,body,headers=auth)=>worker.fetch(req('/api/ledger/'+path,{method:'POST',headers,body:JSON.stringify(body)}),env);
const uuid=()=> 'LED-'+crypto.randomUUID();
const draft=(b,headers=auth)=>ledApi('draft',{id:uuid(),day:date,note:'QA fixture',...b},headers);
const decide=(r,action='approve',reason='',headers=auth)=>ledApi('decision',{id:r.id,revision:r.revision,action,reason},headers);
const rec=async promise=>{const r=await promise;const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d.record};
const ledData=async(headers=auth)=>(await (await ledgerGet(headers)).json()).data;
const mat={kind:'material',materialCode:'QA-KATE',materialName:'Fixture kate',unit:'kg'};
const other={...auth,'oai-authenticated-user-id':'other'};
assert.equal((await ledgerGet({})).status,401);
assert.equal((await draft({...mat,movement:'opening',qty:10},{...auth,origin:'https://wrong.invalid'})).status,403);
assert.equal((await draft({...mat,movement:'opening',qty:-1})).status,400);
assert.equal((await draft({...mat,movement:'opening',qty:.0001})).status,400);
assert.equal((await draft({...mat,movement:'out',qty:1,orderCode:'UNKNOWN'})).status,409);
let d=await ledData();assert.equal(d.source.fresh,true);assert.equal(d.orders.length,4);assert.equal(d.stats.material.approved,0);assert.equal(d.materialBalances.length,0);
const opBody={...mat,movement:'opening',qty:10,id:uuid(),day:date,note:'QA fixture'};
let opening=await rec(ledApi('draft',opBody));assert.equal((await rec(ledApi('draft',opBody))).id,opening.id);
assert.equal((await ledApi('draft',{...opBody,qty:11})).status,409);
assert.equal((await ledData()).materialBalances.length,0);
assert.equal((await decide(opening,'approve','',other)).status,404);
assert.equal((await ledData(other)).records.length,0);
let early=await rec(draft({...mat,movement:'in',qty:5}));assert.equal((await decide(early)).status,409);
opening=await rec(decide(opening));assert.equal((await ledData()).materialBalances[0].balance,10);
let duplicate=await rec(draft({...mat,movement:'opening',qty:10}));assert.equal((await decide(duplicate)).status,409);
let wrongUnit=await rec(draft({...mat,unit:'m',movement:'in',qty:5}));assert.equal((await decide(wrongUnit)).status,409);
let receipt=await rec(decide(early));assert.equal((await ledData()).materialBalances[0].balance,15);
assert.equal((await draft({...mat,movement:'out',qty:1,orderCode:'DN902'})).status,409);
let issue=await rec(draft({...mat,movement:'out',qty:12,orderCode:'DN901'}));issue=await rec(decide(issue));assert.equal((await ledData()).materialBalances[0].balance,3);
let over=await rec(draft({...mat,movement:'out',qty:4,orderCode:'DN901'}));assert.equal((await decide(over)).status,409);
assert.equal((await decide(receipt,'void','Fixture void')).status,409);
assert.equal((await decide(opening,'void','Fixture void')).status,409);
assert.equal((await decide(issue,'void','x')).status,400);
let voided=await rec(decide(issue,'void','Fixture return'));assert.equal(voided.state,'voided');assert.equal(voided.voidReason,'Fixture return');assert.equal((await ledData()).materialBalances[0].balance,15);
assert.equal((await decide(issue,'void','Fixture retry')).status,409);
await rec(decide(receipt,'void','Fixture reversal'));assert.equal((await ledData()).materialBalances[0].balance,10);
await rec(decide(opening,'void','Fixture reset'));assert.equal((await ledData()).materialBalances.length,0);
for(const [stage,qty] of [['cut',100],['sewing',40],['finish',25],['defect',2]]){
 const p=await rec(draft({kind:'progress',orderCode:'DN901',stage,team:'QA team',qty,hours:8}));await rec(decide(p));
}
d=await ledData();assert.equal(d.progressByStage.find(x=>x.stage==='cut').qty,100);assert.equal(d.progressByStage.find(x=>x.stage==='sewing').qty,40);assert.equal(d.progressByStage.find(x=>x.stage==='defect').qty,2);
assert.equal((await draft({kind:'progress',orderCode:'DN901',stage:'cut',team:'Q',qty:1.5})).status,400);
const costParts=[1000000,100000,200000,1000000,0,300000,0,200000,200000];
assert.equal((await draft({kind:'cost',orderCode:'DN902',parts:[1,2],finalized:true})).status,400);
assert.equal((await draft({kind:'cost',orderCode:'DN901',parts:costParts,finalized:true})).status,409);
const co=await rec(draft({kind:'cost',orderCode:'DN902',parts:costParts,finalized:true}));await rec(decide(co));
const cp=await rec(draft({kind:'cost',orderCode:'DN901',parts:costParts,finalized:false}));await rec(decide(cp));
d=await ledData();assert.equal(d.costRows.find(r=>r.orderCode==='DN902').profit,3000000);assert.equal(d.costRows.find(r=>r.orderCode==='DN902').margin,50);assert.equal(d.costRows.find(r=>r.orderCode==='DN901').profit,null);
const dupCost=await rec(draft({kind:'cost',orderCode:'DN902',parts:costParts,finalized:true}));assert.equal((await decide(dupCost)).status,409);
const ledgerMCP=await callMCP('get_ledger_overview',{day:date});assert.equal(ledgerMCP.result.structuredContent.readOnlyERP,true);assert.equal(ledgerMCP.result.structuredContent.costs.length,2);assert(!JSON.stringify(ledgerMCP).includes('QA fixture'));
const e9=(await callMCP('get_executive_overview',{})).result.structuredContent.overview;assert.equal(e9.ledger.progress.approved,4);assert.equal(e9.operations.metrics.uniqueOrders,4);

const changed=structuredClone(mpayload);changed.sourceReadAt=new Date(Date.now()+2000).toISOString();changed.sheets[0].rows[2][22]=6500000;
await callMCP('save_operations_snapshot',changed);
d=await ledData();assert.equal(d.costRows.find(r=>r.orderCode==='DN902').costState,'changed');assert.equal(d.costRows.find(r=>r.orderCode==='DN902').profit,null);
assert.equal((await decide(dupCost)).status,409);
const row=sql.prepare("SELECT * FROM operations_snapshot WHERE id='latest'").get();
const staleData=JSON.parse(row.data_json);staleData.readAt='2020-01-01T00:00:00Z';sql.prepare("UPDATE operations_snapshot SET read_at=?,data_json=? WHERE id='latest'").run(staleData.readAt,JSON.stringify(staleData));
d=await ledData();assert.equal(d.source.fresh,false);assert.equal(d.costRows.find(r=>r.orderCode==='DN902').costState,'stale');assert.equal((await draft({kind:'progress',orderCode:'DN901',stage:'cut',team:'Q',qty:1})).status,409);
sql.prepare("DELETE FROM operations_snapshot").run();d=await ledData();assert.equal(d.source,null);assert.equal((await draft({kind:'cost',orderCode:'DN902',parts:costParts,finalized:true})).status,409);
const alone=await rec(draft({...mat,movement:'opening',qty:0}));await rec(decide(alone));assert.equal((await ledData()).materialBalances[0].balance,0);
assert.match(await (await worker.fetch(req('/'))).text(),/id="page-ledger"/);assert.equal((await worker.fetch(req('/ledger.js?v=9'))).status,200);
console.log('V9: owner isolation, same-origin + idempotency, approval/revision, opening/receipt/issue, no negative inventory, void constraints, staged quantities, validated nine-part cost, unique approved cost, profit reconciliation and read-only MCP passed (local fixtures only).');
}

// V10: watch rules / durable scheduler writer / scoped settings and approval-gated proposals; fixtures only.
{
const watchGet=(headers=auth)=>worker.fetch(req('/api/watch',{headers}),env);
const watchData=async(headers=auth)=>(await (await watchGet(headers)).json()).watch;
assert.equal((await watchGet({})).status,401);
assert.equal((await api('/api/watch/settings',{action:'capacity',capacity:100},{...auth,origin:'https://wrong.invalid'})).status,403);
const other={...auth,'oai-authenticated-user-id':'private-other'};
assert.equal((await watchData(other)).report,null);
const fresh=structuredClone(mpayload);fresh.sourceReadAt=new Date(Date.now()+3000).toISOString();fresh.sheets[0].rows[3][27]='Đang may';
let res=(await callMCP('save_operations_snapshot',fresh)).result.structuredContent;
assert.equal(res.monitor.status,'success');assert.equal(res.monitor.sourceReadAt,fresh.sourceReadAt);
let w=await watchData();assert.equal(w.source.fresh,true);assert.equal(w.report.metrics.uniqueOrders,4);assert.equal(w.report.alerts.find(a=>a.category==='late').codeCount,1);assert(w.report.alerts.find(a=>a.category==='near'));assert(w.report.alerts.find(a=>a.category==='plan'));assert(w.report.alerts.find(a=>a.category==='evidence'));
assert(w.report.alerts.every(a=>a.jobId&&a.jobStage==='draft'));assert.equal(w.report.capacity.daily,null);assert(w.report.materialForecast.some(x=>x.code==='QA-KATE'&&x.balance===0&&x.demand===null&&x.gap===null));
assert(!JSON.stringify(w).includes('PRIVATE CUSTOMER'));
const priorJobs=sql.prepare("SELECT COUNT(*) n FROM office_work WHERE title LIKE 'V10%'").get().n;
const priorRuns=sql.prepare("SELECT COUNT(*) n FROM watch_runs WHERE owner='test'").get().n;
assert.equal((await callMCP('save_operations_snapshot',fresh)).result.structuredContent.monitor.status,'success');
assert.equal(sql.prepare("SELECT COUNT(*) n FROM watch_runs WHERE owner='test'").get().n,priorRuns);
assert.equal(sql.prepare("SELECT COUNT(*) n FROM office_work WHERE title LIKE 'V10%'").get().n,priorJobs);
assert.equal((await callMCP('claim_office_job',{id:w.report.alerts[0].jobId})).result.isError,true);
assert.equal((await api('/api/watch/settings',{action:'capacity',capacity:0})).status,400);
assert.equal((await api('/api/watch/settings',{action:'capacity',capacity:1})).status,200);
w=await watchData();assert.equal(w.settings.capacity,1);assert(w.report.alerts.find(a=>a.category==='capacity'));assert.equal(w.lastSuccess.method,'settings_recheck');
assert.equal((await watchData(other)).settings.capacity,null);
assert.equal((await api('/api/watch/settings',{action:'demand',materialCode:'NOT-MATERIAL',qty:10})).status,409);
assert.equal((await api('/api/watch/settings',{action:'demand',materialCode:'QA-KATE',qty:5})).status,200);
w=await watchData();let mat=w.report.materialForecast.find(x=>x.code==='QA-KATE');assert.equal(mat.gap,5);assert.equal(mat.unit,'kg');assert.equal(w.settings.demands['QA-KATE'].qty,5);
assert(w.report.alerts.some(x=>x.category==='material'));
assert.equal((await api('/api/watch/settings',{action:'demand',materialCode:'QA-KATE',qty:null})).status,200);
w=await watchData();assert.equal(w.report.materialForecast.find(x=>x.code==='QA-KATE').gap,null);
const loss=structuredClone(fresh);loss.sourceReadAt=new Date(Date.now()+4000).toISOString();
loss.sheets[0].rows[2][22]=1000000; // Existing V9 record mismatches current ERP; must not declare actual loss.
assert.equal((await callMCP('save_operations_snapshot',loss)).result.structuredContent.monitor.status,'success');
w=await watchData();assert(w.report.alerts.find(a=>a.category==='cost').items.some(x=>x.code==='DN902'&&x.message.includes('ERP thay đổi')));
const brief={sourceReadAt:loss.sourceReadAt,summary:'QA báo cáo theo dữ liệu kiểm thử',sections:[{role:'production',analysis:'Kiểm tra lệnh',action:'Rà soát công đoạn'}]};
assert.equal((await callMCP('save_watch_ai_brief',{...brief,sourceReadAt:'2020-01-01'})).result.isError,true);
assert.equal((await callMCP('save_watch_ai_brief',brief)).result.structuredContent.saved.mode,'chatgpt_analysis');
assert.equal((await watchData()).brief.summary,brief.summary);
const financeRows=sql.prepare("SELECT COUNT(*) n FROM office_work WHERE kind='daily'").get().n;
const compat=(await callMCP('save_office_daily_brief',{date,sourceReadAt:brief.sourceReadAt,summary:brief.summary,sections:brief.sections,ranges:['Đơn hàng chi tiết!A4:AH349'],metrics:[{label:'Loại báo cáo',value:'GIAM_SAT_V10'}]})).result;
assert.equal(compat.structuredContent.saved.mode,'chatgpt_analysis');
assert.equal(sql.prepare("SELECT COUNT(*) n FROM office_work WHERE kind='daily'").get().n,financeRows);

assert.equal((await watchData(other)).brief,null);
assert.equal((await callMCP('record_watch_failure',{reason:'source_unavailable'})).result.structuredContent.logged.status,'failure');
w=await watchData();assert.equal(w.latest.status,'failure');assert.equal(w.report.sourceReadAt,loss.sourceReadAt);assert.equal(w.lastSuccess.sourceReadAt,loss.sourceReadAt);
assert.equal((await callMCP('record_watch_failure',{reason:'unknown'})).result.isError,true);
assert.equal((await callMCP('get_executive_overview')).result.structuredContent.overview.watch.status,'failure');
assert.equal((await callMCP('get_watch_overview',{},{})).error.code,-32001);
const oldRow=sql.prepare("SELECT * FROM operations_snapshot WHERE id='latest'").get(), stale=JSON.parse(oldRow.data_json);stale.readAt='2020-01-01T00:00:00Z';
sql.prepare("UPDATE operations_snapshot SET read_at=?,data_json=? WHERE id='latest'").run(stale.readAt,JSON.stringify(stale));w=await watchData();assert.equal(w.source.fresh,false);assert(w.sourceWarning);
assert.equal((await api('/api/watch/refresh',{action:'refresh'})).status,503);
assert.match(await (await worker.fetch(req('/'))).text(),/id="page-watch"/);assert.equal((await worker.fetch(req('/watch.js?v=10'))).status,200);
console.log('V10: scheduled import writer and readback, grouped alerts, durable deduped draft-only proposals, owner scope, capacity/demand validation, cost mismatch, AI brief gating, failure history, stale source and existing workflows passed (local fixtures).');
}

// V11: local synthetic fixtures only. No employee records or pay written to production.
{
const day=plusDay(date,-1),month=day.slice(0,7),other={...auth,'oai-authenticated-user-id':'hr-other'};
const id=()=> 'HR-'+crypto.randomUUID();
const hget=(headers=auth,d=day,m=month)=>worker.fetch(req('/api/workforce?day='+d+'&month='+m,{headers}),env);
const hd=async(headers=auth,d=day,m=month)=>(await (await hget(headers,d,m)).json()).data;
const hapi=(p,b,headers=auth)=>api('/api/workforce/'+p,b,headers);
const record=async p=>{const r=await p,d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d.record};
const decision=(r,action='approve',reason='',headers=auth)=>hapi('decision',{id:r.id,revision:r.revision,action,reason},headers);
const snap=structuredClone(mpayload);snap.sourceReadAt=new Date(Date.now()+5000).toISOString();assert.equal((await callMCP('save_operations_snapshot',snap)).result.structuredContent.monitor.status,'success');
assert.equal((await hget({})).status,401);
assert.equal((await hapi('team',{},{...auth,origin:'https://wrong.invalid'})).status,403);
let h=await hd();assert.equal(h.summary.activeStaff,0);assert.equal(h.summary.monthWage,null);assert.equal(h.orders.length,4);
const team={code:'QA-TEAM',name:'Fixture team',active:true,revision:null};
const t=await record(hapi('team',team));assert.equal((await hapi('team',team)).status,409);
const staff={code:'QA-NV',name:'QA_PERSON_PRIVATE',teamCode:'QA-TEAM',active:true,revision:null};
assert.equal((await hapi('staff',{...staff,teamCode:'MISSING'})).status,409);
assert.equal((await hapi('staff',staff,other)).status,409);
const st=await record(hapi('staff',staff));assert.equal((await hapi('team',{...team,active:false,revision:t.revision})).status,409);
assert.equal((await hapi('staff',{...staff,revision:99})).status,409);
assert.equal((await hd(other)).staff.length,0);
const att={id:id(),kind:'attendance',day,staffCode:staff.code,start:'08:00',end:'17:00',overnight:false,breakMinutes:60,note:'QA_NOTE_PRIVATE'};
assert.equal((await hapi('draft',{...att,breakMinutes:600})).status,400);
assert.equal((await hapi('draft',{...att,day:plusDay(date,1)})).status,400);
let a=await record(hapi('draft',att));assert.equal(a.minutes,480);assert.equal((await record(hapi('draft',att))).id,a.id);
assert.equal((await hapi('draft',{...att,end:'16:00'})).status,409);
let piece={id:id(),kind:'labor',day,attendanceId:a.id,orderCode:'DN901',stage:'sewing',basis:'piece',qty:100,minutes:240,rate:5000,note:'QA_LABOR_PRIVATE'};
assert.equal((await hapi('draft',piece)).status,409);
assert.equal((await decision(a,'approve','',other)).status,404);
assert.equal((await hd()).summary.attendanceMinutes,null);
a=await record(decision(a));assert.equal((await hd()).summary.attendanceMinutes,480);
const duplicateAtt=await record(hapi('draft',{...att,id:id()}));assert.equal((await decision(duplicateAtt)).status,409);
assert.equal((await hapi('draft',{...piece,orderCode:'MISSING'})).status,409);
assert.equal((await hapi('draft',{...piece,qty:0})).status,400);
let pay=await record(hapi('draft',piece));assert.equal(pay.wage,500000);assert.equal((await hd()).summary.monthWage,null);
pay=await record(decision(pay));h=await hd();assert.equal(h.summary.dayWage,500000);assert.equal(h.stageByTeam[0].qtyPerLaborHour,25);assert.equal(h.attendanceForDay[0].remaining,240);assert.equal(h.orderCosts[0].wage,500000);
const hour={...piece,id:id(),orderCode:'DN902',stage:'cut',basis:'hour',qty:0,minutes:120,rate:60000};
let hourly=await record(hapi('draft',hour));assert.equal(hourly.wage,120000);hourly=await record(decision(hourly));
h=await hd();assert.equal(h.summary.monthWage,620000);assert.equal(h.stageByTeam.find(x=>x.stage==='cut').qtyPerLaborHour,null);assert.equal(h.orderCosts.find(x=>x.orderCode==='DN902').hourWage,120000);assert.equal(h.payroll[0].wage,620000);
const over=await record(hapi('draft',{...hour,id:id(),stage:'iron',minutes:121}));assert.equal((await decision(over)).status,409);
const dup=await record(hapi('draft',{...hour,id:id(),orderCode:'DN901',stage:'sewing',minutes:60}));assert.equal((await decision(dup)).status,409);
assert.equal((await decision(a,'void','QA reversal')).status,409);
assert.equal((await decision(hourly,'void','x')).status,400);
await record(decision(hourly,'void','QA reversal'));h=await hd();assert.equal(h.summary.monthWage,500000);assert.equal(h.attendanceForDay[0].remaining,240);
const round=await record(hapi('draft',{...hour,id:id(),stage:'iron',minutes:61,rate:12345}));assert.equal(round.wage,12551);
const agg=(await callMCP('get_workforce_overview',{day,month})).result.structuredContent.workforce;
assert.equal(agg.summary.monthWage,500000);assert.equal(agg.orderCosts[0].orderCode,'DN901');assert(!JSON.stringify(agg).includes('QA_PERSON_PRIVATE'));assert(!JSON.stringify(agg).includes('QA-NV'));assert(!JSON.stringify(agg).includes('QA_NOTE_PRIVATE'));assert.equal((await callMCP('get_workforce_overview',{},{})).error.code,-32001);
const exe=(await callMCP('get_executive_overview')).result.structuredContent.overview;assert.equal(exe.workforce.activeStaff,1);
const watch=(await callMCP('get_watch_overview')).result.structuredContent;assert(!JSON.stringify(watch).includes('QA_PERSON_PRIVATE'));assert(JSON.stringify(watch).includes('"workforce"'));
const snap2=structuredClone(snap);snap2.sourceReadAt=new Date(Date.now()+6000).toISOString();
assert.equal((await callMCP('save_operations_snapshot',snap2)).result.structuredContent.monitor.status,'success');
// Explicitly test changed and stale source using snapshot storage.
const raw=sql.prepare("SELECT * FROM operations_snapshot WHERE id='latest'").get(),parsed=JSON.parse(raw.data_json);
const order=parsed.orders.find(x=>x.code==='DN902');order.product='changed';
sql.prepare("UPDATE operations_snapshot SET data_json=? WHERE id='latest'").run(JSON.stringify(parsed));
assert.equal((await decision(round)).status,409);
parsed.readAt='2020-01-01T00:00:00Z';sql.prepare("UPDATE operations_snapshot SET read_at=?,data_json=? WHERE id='latest'").run(parsed.readAt,JSON.stringify(parsed));
assert.equal((await hapi('draft',{...hour,id:id()})).status,409);assert.equal((await decision(round)).status,409);
await record(decision(pay,'void','QA reversal'));assert.equal((await hd()).summary.monthWage,null);
await record(decision(a,'void','QA reversal'));assert.equal((await hd()).summary.attendanceMinutes,null);
const night=await record(hapi('draft',{...att,id:id(),day:plusDay(day,-1),start:'22:00',end:'02:00',overnight:true,breakMinutes:0}));await record(decision(night));
const overlapping=await record(hapi('draft',{...att,id:id(),start:'01:00',end:'03:00',breakMinutes:0}));assert.equal((await decision(overlapping)).status,409);
const endStaff=await record(hapi('staff',{...staff,active:false,revision:st.revision}));assert.equal(endStaff.active,false);
await record(hapi('team',{...team,active:false,revision:t.revision}));assert.equal((await hd()).summary.activeTeams,0);
assert.match(await (await worker.fetch(req('/'))).text(),/id="page-workforce"/);assert.equal((await worker.fetch(req('/workforce.js?v=11'))).status,200);
console.log('V11: master revision/owner isolation, real-time/overnight/overlap checks, draft/idempotency, piece/hour rounding, ERP source guards, approved-minute allocation, no duplicate stage, void dependencies, private and aggregate reports, unknown output, dashboard and watch integrations passed (local fixtures).');
}

// V12 owner-scoped integration with the existing ERP, V9, V10 and V11 workflows.
{
 const owner='dispatch-fixture',headers={...auth,'oai-authenticated-user-id':owner};
 const read=async(h=headers)=>(await (await worker.fetch(req('/api/dispatch',{headers:h}),env)).json()).data;
 const write=(b,h=headers)=>api('/api/dispatch',b,h);
 const ok=async p=>{const res=await p,body=await res.json();assert.equal(res.status,200,JSON.stringify(body).slice(0,220));return body.data||body.record};
 const hr=(name,b)=>ok(api('/api/workforce/'+name,b,headers));
 const accept=async b=>{const r=await hr('draft',{...b,id:'HR-'+crypto.randomUUID()});return hr('decision',{id:r.id,revision:r.revision,action:'approve'})};
 const snap=structuredClone(mpayload);
 const refresh=async n=>{snap.sourceReadAt=new Date(Date.now()+10000+n*1000).toISOString();const data=(await callMCP('save_operations_snapshot',snap,headers)).result;assert.equal(data.structuredContent?.monitor?.status,'success',JSON.stringify(data).slice(0,180))};
 const addOrder=(code,qty,due,product='Fixture polo')=>{
  snap.sheets[0].rows.push(opsRow(0,{0:code,6:due,11:product,17:qty,27:'Đang may'}));
  snap.sheets[1].rows.push(opsRow(1,{0:code,3:product,6:qty,7:qty,8:'Giữ kế hoạch'}));
 };
 addOrder('DN905',80,plusDay(date,7));addOrder('DN906',40,plusDay(date,8));addOrder('DN907',30,plusDay(date,9),'Khác mẫu');
 await refresh(0);
 assert.equal((await worker.fetch(req('/api/dispatch'),env)).status,401);
 assert.equal((await write({},{...headers,origin:'https://other.invalid'})).status,403);
 assert.equal((await callMCP('get_dispatch_overview',{},{})).error.code,-32001);
 let d=await read();const row=code=>d.rows.find(r=>r.code===code);
 assert.equal(d.summary.assigned,0);assert.equal(d.summary.open,6);assert.equal(d.issues[0].code,'DN999');
 assert.equal(row('DN903').editable,false);assert.equal(row('DN904').editable,false);assert(!row('DN902'));assert.equal(row('DN901').remaining,null);
 assert.equal((await write({action:'approve',token:d.token})).status,409);
 const set=async b=>{d=await ok(write({...b,token:d.token}))};
 const order=(code,extra={})=>({action:'order',code,outside:0,lag:1,line:'',ready:true,readyDate:d.days[0],allowAverage:false,...extra});
 const line=code=>({action:'line',code,people:1,minutes:480,enabled:true,available:d.days[0]});
 assert.equal((await write({...order('DN903'),token:d.token})).status,409);
 assert.equal((await write({...order('DN901',{outside:-1}),token:d.token})).status,400);
 const labour=async (team,qty,day)=>{
  const staffCode='NV-'+team;
  await hr('team',{code:team,name:'Team '+team,active:true,revision:null});
  await hr('staff',{code:staffCode,name:'PRIVATE_TEST_NAME',teamCode:team,active:true,revision:null});
  const a=await accept({kind:'attendance',staffCode,day,start:'08:00',end:'17:00',overnight:false,breakMinutes:60});
  await accept({kind:'labor',day,attendanceId:a.id,orderCode:'DN901',stage:'sewing',basis:'piece',qty,minutes:480,rate:22222,note:'PRIVATE_TEST_NOTE'});
 };
 await labour('MAY1',80,plusDay(date,-1));await labour('MAY2',60,plusDay(date,-2));await labour('MAY3',200,plusDay(date,-29));
 d=await read();assert.equal(d.lines[0].rate,10);assert.equal(d.lines[2].rate,null);
 assert.equal((await write({...line('MAY1'),people:2,token:d.token})).status,400);
 await set(line('MAY1'));await set(line('MAY2'));
 const stale=d.token;await set(order('DN901',{outside:20,ready:false}));assert.equal(row('DN901').slot,null);
 assert.equal((await write({...order('DN905'),token:stale})).status,409);
 await set(order('DN901',{outside:20}));await set(order('DN905'));await set(order('DN906'));await set(order('DN907'));
 assert.equal(row('DN901').remaining,80);assert.equal(row('DN901').slot.line,'MAY1');assert.equal(row('DN901').slot.needed,480);
 assert(row('DN901').slot.late);assert.equal(row('DN901').slot.eta,d.days[1]);assert.equal(row('DN905').slot.line,'MAY2');
 assert.equal(row('DN907').slot,null);await set(order('DN907',{allowAverage:true,line:'MAY2'}));assert.equal(row('DN907').slot.exact,false);assert.equal(row('DN907').slot.line,'MAY2');
 assert(d.days.every(x=>new Date(x+'T00:00:00Z').getUTCDay()!==0));assert(d.lines.every(l=>l.loads.every(m=>m<=l.daily)));
 assert.equal(d.summary.assigned,4);assert.equal(d.summary.late,1);
 // V25 & V28 must respect the dispatch already calculated, including partial shifts.
 {
  const data=await ok(worker.fetch(req('/api/workshop',{headers}),env));
  assert.equal(data.fresh,true);assert.equal(data.capacity.lines[0].unitWage,22222);
  const rec=data.capacity.rows.find(o=>o.code==='DN901');
  assert.equal(rec.options.find(o=>o.line==='MAY1').minutes,480);
  assert.equal(rec.options.find(o=>o.line==='MAY1').start,d.days[0]);
  assert.equal(data.capacity.lines[0].available[0],0);
  const trial={product:'Fixture polo',model:'QA',qty:80,ready:date,due:d.days[1],lag:0,parts:[3200000,0,0,0,0,0,0,0,0],margin:2000,price:null};
  const preview=await ok(api('/api/workshop/trial',{source:snap.sourceReadAt,variants:[trial,{...trial,price:35000},{...trial,product:'no history'}]},headers));
  const [a,b,c]=preview.rows;
  assert.equal(a.unit,50000);assert.equal(a.profit,800000);assert.equal(a.margin,20);assert.equal(b.meets,false);assert.equal(b.profit,-400000);
  assert.equal(a.options.length,2);assert(a.options.every(o=>o.start>d.days[0]&&o.wage===80*22222));
  assert.deepEqual(c.options,[]);assert.equal((await read()).token,d.token);
  console.log('V25/V28: approved 28-day wages, reserved capacity, independent simulations, target margins and no booking passed.');
 }
 const first=d.token;await set({action:'approve'});assert.equal(d.approval.matches,true);assert.equal(d.approval.schedule.length,4);
 assert.equal((await write({action:'approve',token:first})).status,409);
 assert.equal((await write({action:'approve',token:d.token})).status,409);
 const separate=await read({...auth,'oai-authenticated-user-id':'dispatch-other'});assert.equal(separate.approval,null);assert.equal(separate.lines.length,0);
 const led=async(stage,qty)=>{const r=await ok(api('/api/ledger/draft',{kind:'progress',id:'LED-'+crypto.randomUUID(),orderCode:'DN901',team:'MAY1',stage,qty,day:date,hours:1},headers));await ok(api('/api/ledger/decision',{id:r.id,revision:r.revision,action:'approve'},headers))};
 const before=d.token;await led('cut',80);await led('sewing',20);d=await read();
 assert.equal(row('DN901').remaining,60);assert.equal(row('DN901').queues.length,1);assert.equal(d.approval.matches,false);assert.equal(d.approval.schedule.length,4);
 assert.equal((await write({action:'approve',token:before})).status,409);
 await set({action:'approve'});assert.equal(d.approval.revision,2);
 await refresh(1);d=await read();assert.equal(d.approval.matches,true);
 const watch=(await callMCP('get_watch_overview',{},headers)).result.structuredContent.watch;
 assert.equal(watch.dispatch.summary.assigned,4);assert(watch.report.alerts.find(a=>a.category==='dispatch'&&a.jobStage==='draft'));
 const mcp=(await callMCP('get_dispatch_overview',{},headers)).result.structuredContent.dispatch;
 assert.equal(mcp.approved,true);assert.equal(mcp.orders.find(r=>r.code==='DN901').remaining,60);assert(!/PRIVATE_TEST|NV-MAY|22222|staffCode|wage/.test(JSON.stringify(mcp)));
 await set({...line('MAY2'),enabled:false});assert.equal(row('DN907').slot,null);
 snap.sheets[1].rows[1][7]=101;await refresh(2);d=await read();assert.equal(row('DN901').current,false);assert.equal(row('DN901').slot,null);
 snap.sheets[1].rows.push(structuredClone(snap.sheets[1].rows[1]));await refresh(3);d=await read();assert.equal(row('DN901').editable,false);
 const old=JSON.parse(sql.prepare("SELECT data_json FROM operations_snapshot WHERE id='latest'").get().data_json);old.readAt='2020-01-01T00:00:00Z';sql.prepare("UPDATE operations_snapshot SET read_at=?,data_json=? WHERE id='latest'").run(old.readAt,JSON.stringify(old));
 d=await read();assert.equal(d.fresh,false);assert.equal(d.summary.assigned,0);assert.equal((await write({action:'approve',token:d.token})).status,409);
 assert.equal((await worker.fetch(req('/dispatch.js?v=12'))).status,200);
 console.log('V12: ERP gates, real approved V9 vs V11 isolation, 28-day cutoff, capacity and alternate lines, Sunday rules, delivery buffer, risk, partial approvals, source drift, replay protection, V10 and private AI readback passed.');
}
// V12.1 original reports and V13/V14 private meetings. No live connections.
{
 const reports=async(report,values)=>{
  const c={invoke:async(_,name)=>nativeJSON(name==='get_spreadsheet_metadata'?{sheets:opsHead.map(s=>({properties:{title:s.tab}}))}:{valueRanges:values.map(values=>({values}))})};
  const response=await worker.fetch(mkReq({report}),{}, {props:{CONNECTORS:c}});
  assert.equal(response.status,200);return (await response.json()).report;
 };
 const row1=[...row];row1[17]=100;row1[18]=20;row1[6]=plusDay(date,-1);row1[7]=0;row1[8]=0;row1[27]='Chưa hoàn thành';
 const row2=[...row1];row2[0]='DN2';row2[6]=plusDay(date,2);row2[27]='Đã giao một phần';
 const p=await reports('production',[[[],[],header,row1,row2],[]]);
 for(const [key,count] of [['Dòng chưa hoàn tất',2],['Hạn đã qua',1],['Hạn ≤ 3 ngày (không CN)',1],['Dòng báo trễ',0]])assert.equal(p.metrics.find(x=>x.label===key).value,String(count));
 const cost=['C1',null,'DN1',null,'Thực tế',1,2,null,1000];
 assert.equal((await reports('costs',[[[],cost]])).rows[0][3],'Chưa biết');
 cost[18]=0;assert.equal((await reports('costs',[[[],cost]])).rows[0][3],'0 đ');
 assert.equal((await reports('costs',[[[],cost,cost]])).rows[0][3],'Chưa biết');
 assert.deepEqual((await reports('inventory',[[[],['','Cotton',null,null,0]],[]])).rows[0].slice(2),['Chưa biết',0]);
 console.log('V12.1: partial delivery, unfinished orders, separate due windows, missing vs zero and ambiguous versions passed.');
}
// Meeting fixture (isolated)
{
 const hdr={...auth,'oai-authenticated-user-id':'meeting-fixture'};
 const other={...hdr,'oai-authenticated-user-id':'meeting-other'};
 const readRooms=async(h=hdr)=>await (await worker.fetch(req('/api/meetings',{headers:h}),env)).json();
 const mutate=async(body,h=hdr)=>api('/api/meetings',body,h);
 const okRoom=async body=>{const r=await mutate(body),b=await r.json();assert.equal(r.status,200,b.error);return b.room};
 const tool=async(name,args={},h=hdr)=>(await callMCP(name,args,h)).result;
 const inbox=async(h=hdr)=>(await tool('get_meeting_queue',{},h)).structuredContent;
 const fresh=structuredClone(mpayload);
 fresh.sheets[0].rows[1][27]='Chưa hoàn thành';
 fresh.sheets[0].rows[2][11]=fresh.sheets[0].rows[1][11];fresh.sheets[0].rows[2][13]=fresh.sheets[0].rows[1][13];
 const sync=async n=>{fresh.sourceReadAt=new Date(Date.now()+20000+n*1000).toISOString();assert.equal((await tool('save_operations_snapshot',fresh)).structuredContent.monitor.status,'success')};
 await sync(1);
 const newRoom=(model='polo-01')=>({action:'create',id:'MT-'+crypto.randomUUID(),code:'DN901',model,subject:'Rà soát lệnh may và đối chiếu vật tư',lead:'production',peer:'materials',critic:'audit'});
 const draft=await okRoom(newRoom());
 const act=(m,action,extra={})=>({id:m.id,revision:m.revision,action,...extra});
 assert.equal((await readRooms()).orders.find(r=>r.code==='DN901').similar.closed,1);
 assert.equal((await inbox()).queue.length,0);
 assert.equal((await mutate(act(draft,'approve'),other)).status,404);
 assert.equal((await mutate(act(draft,'approve'),{...hdr,origin:'https://other.invalid'})).status,403);
 assert.equal((await mutate({...newRoom(),peer:'production'})).status,400);
 assert.equal((await mutate({...newRoom(),subject:'hello@example.test'})).status,400);
 assert.equal((await tool('post_meeting_turn',{id:draft.id,revision:0})).isError,true);
 await okRoom(act(draft,'approve'));assert.equal((await inbox(other)).queue.length,0);
 const send=async()=>{
  const q=await inbox(),r=q.queue[0],{from,kind}=r.next;
  const b={id:r.id,revision:r.revision,from,kind,text:'Kiểm tra theo nguồn ERP. Lượt '+kind,evidence:'ERP',key:r.key,sourceReadAt:q.sourceReadAt};
  assert.equal((await tool('post_meeting_turn',{...b,from:'owner'})).isError,true);
  assert.equal((await tool('post_meeting_turn',{...b,sourceReadAt:'2024-01-01'})).isError,true);
  const result=await tool('post_meeting_turn',b);assert(result.structuredContent?.saved,result.content[0].text.slice(0,160));
  assert.equal((await tool('post_meeting_turn',b)).isError,true);
  return result.structuredContent.saved;
 };
 await send();fresh.sheets[1].rows[1][7]=110;await sync(2);
 assert((await inbox()).queue[0].drift);
 let m;for(let i=0;i<5;i++)m=await send();
 assert.equal(m.stage,'review');assert.equal(m.round,2);assert.equal(m.messages.length,6);
 assert.equal((await inbox()).queue.length,0);
 fresh.sheets[1].rows[1][7]=112;await sync(3);
 assert.equal((await mutate(act(m,'accept'))).status,409);
 m=await okRoom(act(m,'ask',{note:'Kiểm tra lại số lượng'}));assert.equal(m.stage,'draft');
 await okRoom(act(m,'approve'));
 for(let i=0;i<5;i++)m=await send();
 m=await okRoom(act(m,'accept',{lesson:'Kiểm tra bo cổ trước khi cắt.'}));
 assert.equal((await readRooms()).library[0].model,'POLO-01');assert.equal((await readRooms(other)).library.length,0);
 const b=await okRoom(newRoom('POLO-02'));await okRoom(act(b,'approve'));
 assert.equal((await inbox()).queue[0].facts.V14.lessons.length,0);
 await okRoom(act((await inbox()).queue[0],'cancel'));
 const c=await okRoom(newRoom());await okRoom(act(c,'approve'));
 assert.equal((await inbox()).queue[0].facts.V14.lessons.length,1);
 await okRoom(act(m,'retire'));assert.equal((await inbox()).queue[0].facts.V14.lessons.length,0);
 const overview=(await tool('get_executive_overview')).structuredContent.overview;
 assert.equal(overview.meetings.activeLessons,0);assert.equal(overview.meetings.stages.accepted,1);assert.equal(overview.erp.metrics.find(x=>x.key==='past').number,1);
 assert.equal(overview.erp.metrics.find(x=>x.key==='near').number,1);
 assert(!JSON.stringify(await inbox()).includes('PRIVATE CUSTOMER'));
 assert.equal((await worker.fetch(req('/api/meetings'),env)).status,401);
 console.log('V13 and V14: private approvals, Q&A, challenge, rechecks, five turns, stale inputs, owner decisions, exact model recall, isolation and retirement passed.');
}
// V15–20. No live source, calls, microphone or bookings.
{
 const headers={...auth,'oai-authenticated-user-id':'dispatch-fixture'};
 const read=async(h=headers)=>{
  const r=await worker.fetch(req('/api/control',{headers:h}),env),x=await r.json();assert.equal(r.status,200,x.error);return x
 };
 const write=(b,h=headers)=>api('/api/control',b,h);
 const ok=async b=>{const r=await write(b),x=await r.json();assert.equal(r.status,200,x.error);assert(x.saved)};
 const save=(kind,id,body,revision=0)=>({action:'save',kind,id,revision,body});
 const tool=async(name,args={})=>(await callMCP(name,args,headers)).result;
 const inbox=async()=>(await tool('get_control_queue')).structuredContent;
 assert.equal((await worker.fetch(req('/api/control'),env)).status,401);
 assert.equal((await write({},{...headers,origin:'https://other.invalid'})).status,403);
 let d=await read();assert.equal(d.cash.rest,null);assert(d.fresh);
 const before=d.dispatch,lead=crypto.randomUUID(),quote=crypto.randomUUID(),flow=crypto.randomUUID();
 const b={company:'PRIVATE COMPANY',domain:'example.invalid',stage:d.stages[0],next:d.day,need:'Cần áo polo',source:'CRM'};
 await ok(save('lead',lead,b));
 assert.equal((await write(save('lead',crypto.randomUUID(),b))).status,409);
 const q={product:'Fixture polo',model:'POLO',qty:100,due:plusDay(d.day,14),ready:d.day,lag:1,parts:[1000000,0,0,0,0,0,0,0,0],margin:2000,opportunity:lead};
 assert.equal((await write(save('quote',quote,{...q,parts:[1]}))).status,400);
 await ok(save('quote',quote,q));
 d=await read();const t=d.quotes[0].trial;
 assert.equal(t.price.unit,12500);assert.equal(t.price.profit,250000);
 assert.equal(t.hours,10,JSON.stringify(t));assert(t.eta);assert.deepEqual(d.dispatch,before);
 await ok(save('quote',crypto.randomUUID(),{...q,product:'Chưa có dữ liệu',qty:3}));
 d=await read();const alt=d.quotes.find(x=>x.id!==quote).trial;assert.equal(alt.eta,null);assert.equal(alt.price.unit,416667);
 assert.equal((await read(auth)).quotes.length,0);
 const debit={day:plusDay(d.day,2),direction:'out',amount:200000,label:'Vật tư'};
 await ok(save('flow',flow,debit));assert.equal((await read()).cash.rest,null);
 await ok(save('balance','balance',{amount:150000}));d=await read();assert.equal(d.cash.first,debit.day);assert.equal(d.cash.rest,-50000);
 assert.equal((await write(save('balance','balance',{amount:0}))).status,409);
 assert.equal((await inbox()).queue.length,0);
 for(const [kind,id] of [['quote',quote],['cash','cash'],['lead',lead]])await ok({action:'request',kind,id});
 assert.equal((await write({action:'request',kind:'quote',id:quote})).status,409);
 const {queue,sourceReadAt}=await inbox();assert.equal(queue.length,3);assert(!JSON.stringify(queue).includes('PRIVATE COMPANY'));
 const {id,key,revision}=queue.find(x=>x.kind==='quote');
 const submit={id,key,revision,sourceReadAt,analysis:'Cần kiểm tra công suất trước khi nhận đơn.',action:'Xác nhận đủ vải và lịch may.'};
 assert((await tool('submit_control_review',{...submit,key:'old'})).isError);
 const {saved}=(await tool('submit_control_review',submit)).structuredContent;
 assert.equal(saved.state,'review');assert.equal(saved.source_at,sourceReadAt);
 assert((await tool('submit_control_review',submit)).isError);
 await ok({action:'accept',id,revision:saved.revision});
 await ok({action:'archive',id:flow,revision:d.flows[0].revision});
 assert.equal((await read()).cash.first,null);
 await ok(save('lead',lead,{...b,stage:d.stages.at(-1)},d.leads[0].revision));
 assert.equal((await read()).leads[0].body.next,null);
 assert.equal((await inbox()).queue.length,0);
 assert.equal((await read({...headers,'oai-authenticated-user-id':'meeting-fixture'})).rooms[0].roles.length,4);
 const {assistantReply}=await import('../app/control.js');
 assert.match(assistantReply(d,'Dòng tiền'),/50.000/);assert.match(assistantReply(d,'DN 901'),/DN901/);assert.match(assistantReply(d,'chuyển khoản'),/chỉ tra cứu/);
 assert.equal((await tool('get_executive_overview')).structuredContent.overview.control.version,20);
 console.log('V15–20 passed: price, unchanged dispatch, no matching rate, daily deficit, revisions, owner isolation, CRM, meetings, read-only voice queries, stale and replay guards, explicit AI workflow.');
}
// All 17 office roles can participate in internal discussions. Production
// approvals, evidence and owner review are still required.
{
 const headers={...auth,'oai-authenticated-user-id':'studio-fixture'};
 const meet=async b=>{const r=await api('/api/meetings',b,headers),j=await r.json();assert.equal(r.status,200,j.error);return j.room};
 const list=async()=>await (await worker.fetch(req('/api/meetings',{headers}),env)).json();
 const tool=async(n,b)=> (await callMCP(n,b,headers)).result.structuredContent;
 const roster=await list();
 assert.equal(Object.keys(roster.roles).length,16);
 for(const role of ['seo','media','sales','production','accounting','engineering'])assert(roster.roles[role]);
 const draft=await meet({action:'create',id:'MT-'+crypto.randomUUID(),code:'DN901',model:'P-21',subject:'Xác minh tiến độ may trước khi chuẩn bị hình ảnh và thông tin mẫu.',lead:'seo',peer:'media',critic:'production'});
 assert.equal(draft.stage,'draft');assert.equal((await tool('get_meeting_queue',{})).queue.length,0);
 await meet({id:draft.id,revision:draft.revision,action:'approve'});
 for(const role of ['seo','media','production','seo','director']){
  const {sourceReadAt,queue}=await tool('get_meeting_queue',{}),r=queue[0];
  assert.equal(r.next.from,role);
  const {saved}=await tool('post_meeting_turn',{id:r.id,revision:r.revision,key:r.key,sourceReadAt,kind:r.next.kind,from:role,text:'Đối chiếu số lượng theo báo cáo ERP nội bộ. Vai trò '+role,evidence:'ERP'});
  assert.equal(saved.messages.at(-1).from,role);
 }
 const room=(await list()).rooms[0];
 assert.equal(room.steps,5);assert.equal(room.messages.at(-1).kind,'report');assert.equal(room.stage,'review');
 assert.equal((await tool('get_meeting_queue',{})).queue.length,0);
 for(const path of ['/office.js?v=21','/staff.js?v=21','/floor.js?v=21','/canvas-renderer.js?v=21'])assert.equal((await worker.fetch(req(path))).status,200);
 console.log('Studio: all participant roles available. Marketing + production discussion and director summary returned for owner review only.');
}
await import('./test-studio.mjs');
// Inline chat uses the same private, in-memory queues as the production
// Worker contract. No connected account or actual workshop record is touched.
{
 const {isCommand,previewCommand,commandExamples,submitApproved,requestFor,chatJob}=await import('../app/staff-commands.js');
 const {jobReply,questions}=await import('../app/staff-answers.js');
 const {rooms}=await import('../app/floor.js');
 assert.deepEqual(Object.keys(commandExamples).sort(),rooms.flatMap(r=>r.staff).sort());
 const post=async(path,body)=>{
  const r=await api(path,body),j=await r.json();
  if(!r.ok)throw Error(j.error);
  return j;
 };
 const get=async kind=>(await callMCP('get_'+kind+'_queue')).result.structuredContent.queue;
 for(const example of Object.values(commandExamples))assert(isCommand(example),example);
 for(const q of Object.values(questions))assert(!isCommand(q),q);
 for(const q of ['DN70','Đơn nào gần hạn?','Bạn đang làm gì?','Duyệt','OK','Giao hàng khi nào?'])assert(!isCommand(q),q);
 for(const q of ['Kiểm tra gấp đơn DN70','kiem tra hang loi','/giao đối chiếu','Em hãy lập danh sách các đơn','nhờ bạn kiểm tra giúp tôi'])assert(isCommand(q),q);
 assert.equal(previewCommand('production',' /giao '),null);
 assert.equal(previewCommand('production','a'.repeat(901)),null);
 assert.equal(previewCommand('stranger','Duyệt việc'),null);
 const ref=previewCommand('production','Rà soát đơn này','DN70');
 assert.equal(requestFor(ref).request,'DN70 · Rà soát đơn này');
 assert(!requestFor(previewCommand('production','Kiểm tra DN71','DN70')).request.includes('DN70'));
 const c=previewCommand('production','Kiểm tra gấp tình trạng đơn DN901');
 assert.equal(c.priority,'urgent');
 assert.equal(previewCommand('production','Lập báo cáo, không gấp').priority,'normal');
 const count=id=>sql.prepare('SELECT count(*) AS n FROM office_work WHERE id=?').get(id).n;
 assert.equal(count(c.id),0);
 // A preview and an interrupted draft are invisible to the monitor.
 const created=await post('/api/office/job',requestFor(c));
 assert.equal(created.job.stage,'draft');
 assert(!(await get('office')).some(x=>x.id===c.id));
 assert.equal((await api('/api/office/decision',{id:c.id,action:'approve',revision:4})).status,409);
 assert.equal((await api('/api/office/decision',{id:c.id,action:'approve',revision:0},{})).status,401);
 const lost=async(path,b)=>{
  const r=await post(path,b);
  if(path.endsWith('decision'))throw Error('Test lost response');
  return r;
 };
 await assert.rejects(submitApproved(c,lost),/Test lost response/);
 const sent=await submitApproved(c,post);
 assert.equal(count(c.id),1);
 assert.equal(sent.revision,1);
 assert.equal(sent.stage,'queued');assert(chatJob(sent,'production'));assert(!chatJob(sent,'orders'));
 const entry=(await get('office')).find(x=>x.id===c.id);
 assert.equal(entry.role,'production');assert(entry.title.startsWith('V10 · '));assert.equal(entry.priority,'urgent');
 const taken=(await callMCP('claim_office_job',{id:c.id})).result.structuredContent.job;
 const delivery={...payload,sourceReadAt:new Date().toISOString(),id:c.id,revision:taken.revision,sections:taken.plan.map(role=>({role,analysis:'Fixture '+role,action:'Đối chiếu trước khi nhận.'}))};
 const review=(await callMCP('complete_office_job',delivery)).result.structuredContent.saved;
 assert.equal(review.stage,'review');assert.match(jobReply(review,'production'),/Fixture production/);
 assert.doesNotMatch(jobReply(review,'production'),/Fixture orders/);
 await post('/api/office/decision',{id:c.id,action:'return',note:'Fixture'});
 await assert.rejects(submitApproved(c,post),/thay đổi/);
 assert(!(await get('office')).some(x=>x.id===c.id));
 await post('/api/office/cancel',{id:c.id});
 for(const id of Object.keys(commandExamples)){
  const cmd=previewCommand(id,commandExamples[id]);
  assert(cmd);
  if(cmd.channel){
   assert.equal(cmd.channel,id==='media'?'tiktok':'arden');
   await post('/api/marketing/job',requestFor(cmd));
   assert.equal((await api('/api/marketing/decision',{id:cmd.id,action:'approve',revision:9})).status,409);
   assert(!(await get('marketing')).some(x=>x.id===cmd.id));
  }
  const saved=await submitApproved(cmd,post);
  assert(chatJob(saved,id));assert.equal(saved.stage,'queued');
  assert.equal(saved.plan[0],id);
  const q=await get(cmd.channel?'marketing':'office');
  assert(q.some(x=>x.id===cmd.id));
  if(cmd.channel)await post('/api/marketing/decision',{id:cmd.id,action:'cancel'});
  else await post('/api/office/cancel',{id:cmd.id});
 }
 // The same owner-approved flow must work for every employee from the task page.
 const {assignment,erpTitle}=await import('../app/staff-commands.js');
 const {taskFeed,taskKey}=await import('../app/assignment.js');
 assert(isCommand('Giao nhiệm vụ kiểm tra đơn thử'));
 assert.equal(erpTitle('  V10 · V10 · Kiểm tra  '),'V10 · Kiểm tra');
 assert.equal(erpTitle('x'.repeat(114)).length,120);
 assert.throws(()=>erpTitle('V10 · '));
 assert.throws(()=>erpTitle('x'.repeat(115)));
 assert.throws(()=>assignment('sales','  ','normal'));
 assert.throws(()=>assignment('unknown','QA','normal'));
 assert.throws(()=>assignment('seo','QA','normal','unexpected'));
 assert.throws(()=>assignment('production','x'.repeat(2001),'normal'));
 for(const filler of [' ', '🧵']){
  const chat=requestFor(previewCommand('sales','a'.repeat(99)+filler+'text'));
  assert.equal(chat.title,'V10 · Trao đổi · '+'a'.repeat(99));
 }
 const feed=taskFeed([{id:'A',createdAt:'03',stage:'processing',expired:true,role:'sales',plan:[]}],
  [{id:'A',createdAt:'02',stage:'accepted',plan:['seo']}],[{id:'A',created:'01',status:'running',agents:['hr']}]);
 assert.deepEqual(feed.map(taskKey),['work:A','marketing:A','local:A']);
 assert.deepEqual(feed.map(x=>x.status),['queued','done','running']);
 assert.deepEqual(feed[0].agents,['sales']);
 for(const [id,text] of Object.entries(commandExamples)){
  const cmd=assignment(id,id==='sales'?'tìm khách':id==='seo'?'Kiểm tra nội dung trang thử':text,'urgent','giatot');
  const endpoint=cmd.channel?'marketing':'office';
  const url='/api/'+endpoint;
  const body=requestFor(cmd);
  if(cmd.channel)assert.equal(body.channel,id==='seo'?'giatot':'tiktok');
  else{assert.match(body.title,/^V10 · /);assert.equal(body.priority,'urgent');assert.equal(count(cmd.id),0)}
  assert(!(await get(endpoint)).some(x=>x.id===cmd.id));
  const draft=await post(url+'/job',body);
  assert.equal(draft.job.stage,'draft');
  assert(!(await get(endpoint)).some(x=>x.id===cmd.id));
  // Losing the response after server approval should reuse the same ID.
  await assert.rejects(submitApproved(cmd,lost),/Test lost response/);
  const noReplay=async(path,b)=>{assert.equal(path,url+'/job');return post(path,b)};
  const saved=await submitApproved(cmd,noReplay);
  assert.equal(saved.revision,1);assert.equal(saved.stage,'queued');assert.equal(saved.plan[0],id);
  const queued=(await get(endpoint)).filter(x=>x.id===cmd.id);
  assert.equal(queued.length,1);assert.equal(queued[0].title,body.title);
  const list=await worker.fetch(req(url+(cmd.channel?'/work':''),{headers:browserAuth}),env);
  const loaded=await list.json();assert.equal(list.status,200);
  if(!cmd.channel)assert.equal(loaded.paused,false);
  assert.equal(loaded.jobs.filter(x=>x.id===cmd.id&&x.stage==='queued').length,1);
  if(cmd.channel)await post(url+'/decision',{id:cmd.id,action:'cancel',revision:saved.revision});
  else await post(url+'/cancel',{id:cmd.id,revision:saved.revision});
  await assert.rejects(submitApproved(cmd,noReplay),/Chưa xác nhận/);
 }
 assert.equal((await worker.fetch(req('/assignment.js?v=30.1'))).status,200);
 console.log('Assignments: 17 employees, draft gate, routing, status filters, readback, dropped responses, retries and cancellation passed.');
 assert.equal(previewCommand('seo','Lập kế hoạch cho xuongmaygiatot.vn').channel,'giatot');
 assert.equal((await worker.fetch(req('/staff-commands.js?v=23'))).status,200);
 console.log('Chat: 17 role-specific commands, both real queue contracts on local fixtures, explicit approval, status/reply, lost response and replay safety passed.');
}
// Controller contract, without a browser or network. The worker and queues
// use only this test process's SQLite database and the synthetic order keys.
{
 const {createConversations}=await import('../app/conversation.js');
 const {desks}=await import('../app/floor.js');
 const markup=readFileSync('app/index.html','utf8');
 const nodes=Object.fromEntries([...markup.matchAll(/id="(\w+)"/g)].map(([,id])=>[id,{
  value:'',innerHTML:'',dataset:{},style:{setProperty(){}},focus(){},replaceChildren(){},setAttribute(){},
  showModal(){this.open=true},close(){this.open=false;this.onclose?.()}
 }]));
 const agents={production:{id:'production',name:'AI Sản xuất',short:'Sản xuất',desc:'Sản xuất'},materials:{id:'materials',name:'AI Kho',short:'Kho',desc:'Kho'}};
 const calls=[];let work=[];
 const post=async(path,body)=>{
  calls.push(path);
  const r=await api(path,body);
  const data=await r.json();assert.equal(r.status,200,data.error);
  return data;
 };
 const refresh=async()=>{
  const r=await worker.fetch(req('/api/office',{headers:browserAuth}),env);
  work=(await r.json()).jobs.map(x=>({...x,source:'work'}));
 };
 const beforeDoc=globalThis.document,beforeMedia=globalThis.matchMedia;
 try{
  globalThis.document={getElementById:id=>nodes[id]};
  globalThis.matchMedia=()=>({matches:false});
  const settings={agents,desks,fmt:String,esc:s=>String(s).replaceAll('<','&lt;'),flowLabel:{queued:'Đã duyệt',review:'Chờ nghiệm thu'},getJobs:()=>work,loaded:()=>true,refresh,post,schedule:{work:'Hàng giờ'}};
  const conversation=createConversations(settings);
  const send=text=>{nodes.talkText.value=text;nodes.talkForm.onsubmit({preventDefault(){}})};
  const click=chat=>nodes.talkLog.onclick({target:{closest:()=>({dataset:{chat}})}});
  const text='AI Sản xuất, kiểm tra gấp đơn DN9912';
  conversation.open('production');send(text);
  assert.equal(calls.length,0);assert.match(nodes.talkLog.innerHTML,/Duyệt &amp; giao việc/);
  await click('edit');assert.equal(nodes.talkText.value,text);
  send(text);await click('discard');assert.equal(calls.length,0);
  send(text);await Promise.all([click('approve'),click('approve')]);
  assert.deepEqual(calls,['/api/office/job','/api/office/decision']);
  assert.equal(nodes.staffTalk.open,true);assert.match(nodes.talkLog.innerHTML,/Đã duyệt/);
  const chosen=work.find(j=>j.request===text);assert(chosen);assert.equal(chosen.priority,'urgent');
  nodes.staffTalk.close();conversation.open('materials');
  assert.doesNotMatch(nodes.talkLog.innerHTML,/DN9912/);
  nodes.staffTalk.close();
  const reopened=createConversations(settings);reopened.open('production');
  assert.match(nodes.talkLog.innerHTML,/DN9912/);
  const claimed=(await callMCP('claim_office_job',{id:chosen.id})).result.structuredContent.job;
  const finished=await callMCP('complete_office_job',{...payload,sourceReadAt:new Date().toISOString(),id:chosen.id,revision:claimed.revision,sections:claimed.plan.map(role=>({role,analysis:'Fixture '+role,action:'Xác nhận'}))});
  assert.equal(finished.result.structuredContent.saved.stage,'review');
  await refresh();reopened.sync();
  assert.match(nodes.talkLog.innerHTML,/Chờ nghiệm thu/);assert.match(nodes.talkLog.innerHTML,/Fixture production/);
  assert.doesNotMatch(nodes.talkLog.innerHTML,/Fixture logistics/);
  console.log('Chat controller: preview, edit, discard, duplicate click, ERP queue, employee isolation, reopen and real Worker reply retrieval passed offline.');
 }finally{globalThis.document=beforeDoc;globalThis.matchMedia=beforeMedia}
}

// V21–23 owner cockpit, actual report format, explicit multi-department draft.
{
 const {alignedSource,orderEvidence,ownerPriority}=await import('../app/cockpit.js');
 const at=new Date().toISOString();
 const s={readAt:at,orders:[{code:'DN2',due:'2026-12-29',risk:'near'},{code:'DN1',due:'2026-12-22',risk:'past_due'},{code:'DN3',closed:true,risk:'past_due'}],plans:[{code:'DN1',requested:100}],costs:{byOrder:[{code:'DN1',state:'reconciled',calculatedProfit:100}]}};
 const e={operations:{readAt:at,fresh:true},watch:{status:'success',sourceReadAt:at}},l={source:{readAt:at,fresh:true},costRows:[{orderCode:'DN1',costState:'matched',profit:100}]};
 assert(alignedSource(e,s,l));assert(!alignedSource({...e,watch:{...e.watch,status:'failure'}},s,l));assert(!alignedSource(e,s,l,Date.parse(at)+2*3600e3+1));
 assert(!alignedSource(e,s,{...l,source:{...l.source,readAt:'2020-01-01T00:00:00Z'}}));
 assert.deepEqual(ownerPriority(s).map(x=>x.code),['DN1','DN2']);
 assert.equal(orderEvidence(s,l,'DN1').profit,100);assert.equal(orderEvidence(s,l,'DN1').profitSource,'Arden_ChiPhi');
 assert.equal(orderEvidence(s,{...l,costRows:[{orderCode:'DN1',costState:'matched',profit:120}]},'DN1').profit,null);
 assert.equal(orderEvidence(s,l,'DN2').profit,null);assert.equal(orderEvidence({...s,orders:[...s.orders,s.orders[0],s.orders[1]]},l,'DN1').profit,null);
 assert.equal(orderEvidence(s,l,'DN1').plans.length,1);
 const daily={...payload,date,sourceReadAt:new Date(Date.now()+5000).toISOString(),metrics:[
  {label:'Công nợ AE dương',value:'65.137.320 đ · 10 dòng'},{label:'Doanh thu thực tế W',value:'1.048.749.000 đ'},{label:'AH chưa xuất',value:'12 đơn'},{label:'Chưa chốt (K)',value:'10'}
 ]};
 // Update fixture in the isolated DB, never a live report.
 const savedDaily=(await callMCP('save_office_daily_brief',daily)).result.structuredContent.saved;
 assert.equal(savedDaily.id,'DAILY-'+date);
 const overview=(await callMCP('get_executive_overview')).result.structuredContent.overview;
 for(const [k,n] of [['debt',65137320],['debtRows',10],['revenue',1048749000],['vat',12]])assert.equal(overview.erp?.metrics.find(m=>m.key===k)?.number,n);
 assert.equal(overview.erp.metrics.find(m=>m.key==='vat').label,'Mã đơn AH chưa xuất');
 // New report labels and timestamp, using synthetic numbers only.
 const newDaily={...daily,sourceReadAt:new Date(Date.now()+6000).toISOString(),metrics:[
  {label:'Công nợ theo AE',value:'123.456 đ'},{label:'Dòng AE dương',value:'5'},
  {label:'Thành tiền thực tế (W)',value:'987.654 đ'},{label:'AH ghi Chưa xuất',value:'4'},
  {label:'Chưa chốt (K)',value:'8'},{label:'Chưa có SL giao (S)',value:'6'},
  {label:'Cọc theo AD',value:'12.000 đ'},{label:'VAT (X)',value:'100 đ'},
  {label:'Tổng gồm VAT (Y)',value:'987.754 đ'},{label:'AE khi đã có SL giao',value:'10.000 đ'},
  {label:'Cọc có phiếu trong đối chiếu',value:'8.000 đ'},{label:'Số dòng giao khác đặt',value:'3'}
 ]};
 assert.equal((await callMCP('save_office_daily_brief',newDaily)).result.structuredContent.saved.id,'DAILY-'+date);
 const current=(await callMCP('get_executive_overview')).result.structuredContent.overview;
 for(const [key,n] of [['debt',123456],['debtRows',5],['revenue',987654],['vat',4],['unclosed',8],['undelivered',6],['deposit',12000],['vatAmount',100],['gross',987754],['deliveredDebt',10000],['depositReceipts',8000],['difference',3]]){
  const m=current.erp.metrics.find(m=>m.key===key);assert.equal(m.number,n);assert.equal(m.readAt,newDaily.sourceReadAt);
 }
 assert.equal(current.erp.metrics.find(m=>m.key==='vat').label,'AH ghi Chưa xuất');
 assert.equal(current.erp.metrics.find(m=>m.key==='cost').number,null);

 const job23={id:'JOB-'+crypto.randomUUID(),title:'V10 · Phối hợp xử lý đơn DN1',role:'director',priority:'urgent',request:'Đối chiếu mã DN1 theo nguồn mới, chỉ đọc.'};
 assert.equal((await api('/api/office/job',job23)).status,200);
 assert.equal((await callMCP('claim_office_job',{id:job23.id})).result.isError,true);
 assert.equal((await api('/api/office/decision',{id:job23.id,action:'approve',note:''})).status,200);
 const claim=(await callMCP('claim_office_job',{id:job23.id})).result.structuredContent.job;
 assert.deepEqual(claim.plan,['director','production','materials','logistics','quotation','accounting','quality']);
 const result={...payload,id:job23.id,revision:claim.revision,sourceReadAt:new Date().toISOString(),sections:claim.plan.map(role=>({role,analysis:'Fixture '+role,action:'Xác minh'}))};
 assert.equal((await callMCP('complete_office_job',{...result,sections:result.sections.slice(0,3)})).result.isError,true);
 assert.equal((await callMCP('complete_office_job',result)).result.structuredContent.saved.stage,'review');
 assert.match(await (await worker.fetch(req('/'))).text(),/id="page-cockpit"/);
 assert.equal((await worker.fetch(req('/cockpit.js?v=24'))).status,200);
 console.log('V21–23: aligned source within 2h, failure and drift, order priority, cost conflicts/duplicates/missing, actual finance report format, explicit seven-role draft, owner approval and complete-section review passed.');
}

// V24–30, isolated D1 and synthetic order data only. Never touch a live owner.
{
 const headers={...auth,'oai-authenticated-user-id':'testing-v30'};
 const ok=async p=>{let r=await p,x=await r.json();assert.equal(r.status,200,JSON.stringify(x).slice(0,160));return x.data||x.saved||x.record};
 const get=(s='',h=headers)=>worker.fetch(req('/api/workshop'+s,{headers:h}),env);
 const read=()=>ok(get());
 const post=(b,h=headers)=>api('/api/workshop/entry',b,h);
 const tool=async(n,b={})=>(await callMCP(n,b,headers)).result;
 const snap=structuredClone(mpayload);
 const sync=async n=>{snap.sourceReadAt=new Date(Date.now()+60000+n*1000).toISOString();const a=await tool('save_operations_snapshot',snap);assert.equal(a.structuredContent?.monitor?.status,'success',JSON.stringify(a).slice(0,180))};
 const ledger=async b=>{const a=await ok(api('/api/ledger/draft',{kind:'material',id:'LED-'+crypto.randomUUID(),day:date,...b},headers));return ok(api('/api/ledger/decision',{id:a.id,revision:a.revision,action:'approve'},headers))};
 const draft=(kind,body)=>({action:'draft',kind,id:'WS-'+crypto.randomUUID(),source:snap.sourceReadAt,body});
 const act=(r,action='approve')=>({action,id:r.id,revision:r.revision,source:snap.sourceReadAt});
 assert.equal((await get('',{})).status,401);
 assert.equal((await post({},{...headers,origin:'https://other.invalid'})).status,403);
 await sync(1);
 assert.equal((await read()).profits.profit,null);
 const parts=[1000000,100000,200000,1000000,0,300000,0,200000,200000];
 await ledger({kind:'cost',orderCode:'DN902',parts,finalized:true});
 assert.equal((await read()).profits.profit,3000000);
 snap.sheets[8].rows.push(opsRow(8,{0:'C1',2:'DN902',4:'Thực tế',5:1,6:60,8:6000000,9:1000000,10:100000,11:200000,12:1000000,13:0,14:300000,15:0,16:200000,17:200000,18:3000000,20:3000000,23:'Đã chốt'}));
 await sync(2);let d=await read();
 assert.equal(d.profits.cost,3000000);assert.equal(d.profits.profit,3000000);assert.equal(d.profits.matched,1);
 assert.equal(d.profits.rows.find(o=>o.code==='DN902').unitCost,50000);
 snap.sheets[8].rows[1][9]+=1000;snap.sheets[8].rows[1][10]-=1000;
 await sync(3);d=await read();assert.equal(d.profits.conflicts,1);assert.equal(d.profits.profit,null);
 assert.equal(d.profits.rows.find(o=>o.code==='DN901').profit,null);
 console.log('V24: unknowns, actual delivered qty, one source, matching data and conflicting components passed.');
 const lesson=draft('lesson',{model:'Q-01',category:'Kỹ thuật',lesson:'Kiểm tra độ co vải trước khi cắt.'});
 const init=await ok(post(lesson));assert.equal((await read()).library.length,0);assert.equal((await post(lesson)).status,409);
 const active=await ok(post(act(init)));assert.equal((await post(act(init))).status,409);
 assert.equal((await read()).library[0].model,'Q-01');
 assert.equal((await ok(get('',{...headers,'oai-authenticated-user-id':'other-workshop'}))).library.length,0);
 const v={product:'Fixture polo',model:'Q-01',qty:60,ready:date,due:plusDay(date,10),lag:2,margin:1500,price:null,parts};
 const trial=(variants,source=snap.sourceReadAt)=>api('/api/workshop/trial',{source,variants},headers);
 const sim=await ok(trial([v,{...v,model:'Q-02'}]));assert.equal(sim.rows[0].lessons.length,1);assert.equal(sim.rows[1].lessons.length,0);
 assert.equal((await trial([v],'2025-01-01')).status,409);
 assert.equal((await trial([v,v,v,v])).status,400);assert.equal((await trial([{...v,parts:[0]}])).status,400);
 await ok(post(act(active,'retire')));assert.equal((await read()).library.length,0);
 console.log('V26: manual approval, exact model match, isolation, revisions and retirement passed.');
 await ledger({materialCode:'QA01',materialName:'Fixture Cotton',unit:'m',movement:'opening',qty:50});
 const material={code:'QA01',unit:'m'};
 assert.equal((await read()).materials[0].gap,null);
 const need={...material,order:'DN901',units:60,perUnit:1.5,waste:1000,by:plusDay(date,1)};
 const q=await ok(post(draft('need',need)));
 assert.equal((await read()).materials[0].qty,null);
 assert.equal((await post({...act(q),source:'2025-01-01'})).status,409);
 await ok(post(act(q)));
 const again=await ok(post(draft('need',need)));assert.equal((await post(act(again))).status,409);
 const offer=await ok(post(draft('supplier',{...material,supplier:'NCC QA',price:10000,min:60,lead:2,valid:plusDay(date,15)})));
 await ok(post(act(offer)));
 const m=(await read()).materials[0];assert.equal(m.qty,99);assert.equal(m.gap,49);
 assert.equal(m.suppliers[0].total,600000);assert.equal(m.suppliers[0].late,true);
 const stats=(await tool('get_workshop_overview')).structuredContent.workshop;
 assert.equal(stats.version,30);assert.equal(stats.shortages[0].gap,49);assert.equal(stats.pending,1);assert.equal((await tool('get_executive_overview')).structuredContent.overview.workshop.byKind.need,1);
 assert.equal(JSON.stringify(stats).includes('NCC QA'),false);
 snap.sheets[1].rows[1][7]=80;await sync(4);assert.equal((await read()).materials[0].gap,null);
 assert.equal((await post(act(again))).status,409);
 console.log('V27: opening stock, draft exclusion, demand, waste, minimum quantity, supplier delay, duplicate and drift gates passed.');
 const pause={action:'pause',revision:0,paused:true};
 await ok(post(pause));assert.equal((await post(pause)).status,409);
 for(const n of ['get_office_queue','get_meeting_queue','get_control_queue'])assert.equal((await tool(n)).structuredContent.paused,true);
 assert.equal((await tool('get_watch_overview')).structuredContent.watch.latest.status,'success');
 assert.equal((await tool('get_executive_overview')).structuredContent.overview.workshop.pause.paused,true);
 assert.equal((await tool('claim_office_job',{id:'JOB-'+crypto.randomUUID()})).isError,true);
 await ok(post({...pause,paused:false,revision:1}));assert.equal((await read()).pause.paused,false);
 const history=await ok(get('/audit?area=lesson&page=0'));
 assert.equal(history.rows.length,3);assert.equal(JSON.stringify(history).includes('độ co vải'),false);
 assert.equal((await ok(get('/audit?area=ledger'))).rows.length,4);
 assert.equal((await get('/audit?page=-1')).status,400);
 assert.equal((await tool('record_watch_failure',{reason:'source_unavailable'})).structuredContent!=null,true);
 assert.equal((await read()).fresh,false);assert.equal((await ok(trial([v]))).fresh,false);
 for(const asset of ['/workshop.js?v=30','/workshop.css?v=30','/office.js?v=30'])assert.equal((await worker.fetch(req(asset),env)).status,200);
 console.log('V29/V30: private aggregate, pause/resume with monitoring live, journal filtering, revision control, stale source, UI assets passed.');
}

// Owner list exposes older draft and targeted archived job, without changing approvals.
{
 const old={id:'JOB-'+crypto.randomUUID(),title:'V10 · Fixture draft',role:'production',request:'Kiểm thử nháp'};
 const archived={...old,id:'JOB-'+crypto.randomUUID(),title:'Fixture archived'};
 for(const j of [old,archived])assert.equal((await api('/api/office/job',j)).status,200);
 assert.equal((await api('/api/office/cancel',{id:archived.id})).status,200);
 sql.prepare('UPDATE office_work SET created_at=? WHERE id IN (?,?)').run('2001-01-01T00:00:00Z',old.id,archived.id);
 for(let i=0;i<28;i++){
  const j={...old,id:'JOB-'+crypto.randomUUID(),title:'Fixture '+i};
  assert.equal((await api('/api/office/job',j)).status,200);
  assert.equal((await api('/api/office/cancel',{id:j.id})).status,200);
 }
 const get=async(path)=>await (await worker.fetch(req(path,{headers:browserAuth}),env)).json();
 const list=await get('/api/office');
 assert(list.jobs.some(j=>j.id===old.id&&j.stage==='draft'));assert(!list.jobs.some(j=>j.id===archived.id));
 const exact=await get('/api/office?job='+archived.id);
 assert(exact.jobs.some(j=>j.id===archived.id&&j.stage==='cancelled'));
 assert((await callMCP('claim_office_job',{id:old.id})).result.isError);
 for(const path of ['/executive.js','/cockpit.js','/watch.js'])assert.match(await (await worker.fetch(req(path))).text(),/data-open-job/);
 console.log('Repair: report aliases and per-source timestamps, older drafts, exact job links, untouched approval gates passed.');
}
