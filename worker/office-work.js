// Private Site durable task queue. Google Sheets remains read-only.
const OFFICE_ROLES=['director','sales','seo','media','production','accounting','engineering','quality','orders','quotation','materials','logistics','vat','care','audit','analytics','hr'];
const DAY_RE=/^20\d{2}-\d{2}-\d{2}$/;
const JOB_RE=/^JOB-[0-9a-f-]{36}$/i;
const todayVN=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const isoNow=()=>new Date().toISOString();
const cleanStr=(x,max,min=1)=>typeof x==='string'&&x.trim().length>=min&&x.trim().length<=max?x.trim():null;
const fail=(msg,status=400)=>{let e=new Error(msg);e.http=status;throw e;};
function requireDB(env){if(!env.DB?.prepare)fail('Kho lưu trữ máy chủ chưa khả dụng.',503);return env.DB;}
const planRoles=(role,title='')=>{
 // Dedicated V10 order review. Still requires owner approval.
 if(role==='director'&&/^V10 · Phối hợp xử lý đơn [\p{L}\p{N}][\p{L}\p{N}_.:/-]{0,79}$/u.test(title))return ['director','production','materials','logistics','quotation','accounting','quality'];
 const peers={hr:['production','accounting'],director:['production','accounting'],sales:['care','analytics'],production:['orders','logistics'],accounting:['vat','audit'],engineering:['audit','analytics'],quality:['production','logistics'],orders:['production','logistics'],quotation:['materials','accounting'],materials:['production','quotation'],logistics:['orders','quality'],vat:['accounting','audit'],care:['sales','analytics'],audit:['accounting','engineering'],analytics:['director','audit']};
 return [...new Set([role,...(peers[role]||['director','audit'])])].slice(0,3);
};
function parseOfficeRow(row){if(!row)return null;let result=null,plan=[];try{if(row.result_json)result=JSON.parse(row.result_json)}catch{};try{plan=JSON.parse(row.plan_json||'[]')}catch{};const stage=row.kind==='daily'?'published':row.workflow_stage||(row.status==='done'?'accepted':row.status==='queued'?'queued':'cancelled');const expired=stage==='processing'&&row.lease_until<=isoNow();return {id:row.id,kind:row.kind,title:row.title,request:row.request,role:row.role,status:row.status,stage,expired,priority:row.priority||'normal',plan:Array.isArray(plan)?plan:[],revision:row.revision||0,leaseUntil:row.lease_until||null,reviewNote:row.review_note||'',result,createdAt:row.created_at,updatedAt:row.updated_at};}
async function officeList(db,kind,status=null,limit=25){
 const rows=status?await db.prepare('SELECT * FROM office_work WHERE kind=? AND status=? ORDER BY created_at DESC LIMIT ?').bind(kind,status,limit).all():await db.prepare('SELECT * FROM office_work WHERE kind=? ORDER BY created_at DESC LIMIT ?').bind(kind,limit).all();
 return (rows.results||[]).map(parseOfficeRow);
}
// Owner view keeps work awaiting decisions ahead of completed work.
async function officeOwnerJobs(db,target){
 const pending=(await db.prepare("SELECT * FROM office_work WHERE kind='job' AND status='queued' ORDER BY CASE workflow_stage WHEN 'draft' THEN 0 WHEN 'review' THEN 1 ELSE 2 END,CASE priority WHEN 'urgent' THEN 0 ELSE 1 END,created_at ASC LIMIT 100").bind().all()).results||[];
 const recent=await officeList(db,'job',null,25);
 const jobs=new Map(pending.map(row=>[row.id,parseOfficeRow(row)]));
 for(const job of recent)if(!jobs.has(job.id))jobs.set(job.id,job);
 if(JOB_RE.test(target||'')&&!jobs.has(target)){const item=await officeGet(db,target);if(item?.kind==='job')jobs.set(item.id,item)}
 return [...jobs.values()];
}
async function officeGet(db,id){return parseOfficeRow(await db.prepare('SELECT * FROM office_work WHERE id=?').bind(id).first());}
async function officeQueue(db){
 const rows=await db.prepare("SELECT * FROM office_work WHERE kind='job' AND status='queued' AND (workflow_stage IN ('','queued') OR (workflow_stage='processing' AND lease_until<=?)) ORDER BY CASE priority WHEN 'urgent' THEN 0 ELSE 1 END,created_at ASC LIMIT 10").bind(isoNow()).all();
 return (rows.results||[]).map(parseOfficeRow);
}
async function officeCreateJob(db,b){
 const title=cleanStr(b?.title,120),task=cleanStr(b?.request,2000),role=b?.role,id=b?.id,priority=b?.priority??'normal';
 if(!title||!task||!OFFICE_ROLES.includes(role)||['seo','media'].includes(role)||!['normal','urgent'].includes(priority)||typeof id!=='string'||!JOB_RE.test(id))fail('Tên, vai trò, nội dung hoặc mã yêu cầu không hợp lệ.');
 const prior=await officeGet(db,id);if(prior){if(prior.kind==='job'&&prior.title===title&&prior.request===task&&prior.role===role&&prior.priority===priority)return prior;fail('Mã yêu cầu đã được dùng.',409);}
 const now=isoNow();
 await db.prepare('INSERT OR IGNORE INTO office_work(id,kind,title,request,role,status,result_json,created_at,updated_at,workflow_stage,priority,plan_json) VALUES(?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)').bind(id,'job',title,task,role,'queued',now,now,'draft',priority,JSON.stringify(planRoles(role,title))).run();
 const saved=await officeGet(db,id);if(!saved||saved.title!==title||saved.request!==task||saved.role!==role||saved.priority!==priority)fail('Không xác nhận được yêu cầu.',409);return saved;
}
async function officeCancel(db,id){
 if(!JOB_RE.test(id||''))fail('Mã yêu cầu không hợp lệ.');
 await db.prepare("UPDATE office_work SET status='cancelled',workflow_stage='cancelled',lease_until=NULL,updated_at=? WHERE id=? AND kind='job' AND status='queued'").bind(isoNow(),id).run();
 const item=await officeGet(db,id);if(!item||item.kind!=='job')fail('Không thấy yêu cầu.',404);if(item.status!=='cancelled')fail('Yêu cầu đã hoàn tất, không thể hủy.',409);return item;
}
async function officeDecision(db,b){
 const id=b?.id,action=b?.action,note=typeof b?.note==='string'?b.note.trim():'';
 if(!JOB_RE.test(id||'')||!['approve','accept','return'].includes(action)||note.length>600||action==='return'&&!note)fail('Quyết định không hợp lệ; cần lý do khi yêu cầu làm lại.');
 const prior=await officeGet(db,id);if(!prior||prior.kind!=='job')fail('Không thấy yêu cầu.',404);
 if(b.revision!==undefined&&prior.revision!==b.revision)fail('Nhiệm vụ đã thay đổi. Hãy kiểm tra lại trước khi duyệt.',409);
 const transitions={approve:['draft','queued','queued'],accept:['review','accepted','done'],return:['review','draft','queued']};
 const [from,to,status]=transitions[action];
 if(prior.stage!==from)fail('Trạng thái đã thay đổi. Hãy làm mới trước khi quyết định.',409);
 const saved=await db.prepare("UPDATE office_work SET workflow_stage=?,status=?,review_note=?,lease_until=NULL,revision=revision+1,updated_at=? WHERE id=? AND workflow_stage=? AND revision=?").bind(to,status,note||prior.reviewNote,isoNow(),id,from,prior.revision).run();
 const item=await officeGet(db,id);if((saved.meta?.changes??saved.changes)===0||!item||item.stage!==to||item.revision!==prior.revision+1)fail('Không xác nhận được quyết định.',409);return item;
}
async function officeClaim(db,b){
 const id=b?.id;if(!JOB_RE.test(id||''))fail('Mã yêu cầu không hợp lệ.');
 const prior=await officeGet(db,id);if(!prior||prior.kind!=='job')fail('Không thấy yêu cầu.',404);
 if(prior.stage!=='queued'&&!(prior.stage==='processing'&&prior.expired))fail('Yêu cầu chưa được duyệt, đã có người xử lý hoặc đã kết thúc.',409);
 const now=isoNow(),lease=new Date(Date.now()+25*60e3).toISOString();
 const claimed=await db.prepare("UPDATE office_work SET workflow_stage='processing',lease_until=?,revision=revision+1,updated_at=? WHERE id=? AND status='queued' AND revision=? AND (workflow_stage IN ('','queued') OR (workflow_stage='processing' AND lease_until<=?))").bind(lease,now,id,prior.revision,now).run();
 const item=await officeGet(db,id);if((claimed.meta?.changes??claimed.changes)===0||item?.stage!=='processing'||item.revision!==prior.revision+1||item.leaseUntil!==lease)fail('Yêu cầu vừa được một phiên khác nhận.',409);return item;
}
function validatedResult(b){
 const summary=cleanStr(b?.summary,1500),sections=b?.sections,sourceReadAt=b?.sourceReadAt;
 const parsedDate=Date.parse(sourceReadAt);
 if(!summary||!Array.isArray(sections)||sections.length<1||sections.length>8||!Number.isFinite(parsedDate)||parsedDate>Date.now()+5*60e3||parsedDate<Date.now()-24*3600e3)fail('Kết quả phải có tóm tắt, ý kiến phòng ban và giờ đọc nguồn trong 24 giờ.');
 const safe=sections.map(s=>{const role=s?.role,analysis=cleanStr(s?.analysis,1800),action=cleanStr(s?.action,700);if(!OFFICE_ROLES.includes(role)||!analysis||!action)fail('Phân tích phòng ban không hợp lệ.');return{role,analysis,action};});
 if(new Set(safe.map(x=>x.role)).size!==safe.length)fail('Mỗi vai trò chỉ có một phần kết quả.');
 const metrics=b?.metrics;
 if(!Array.isArray(metrics)||metrics.length<1||metrics.length>16)fail('Cần 1–16 chỉ số từ ERP.');
 const metricList=metrics.map(m=>{let label=cleanStr(m?.label,100),value=cleanStr(m?.value,100);if(!label||!value)fail('Chỉ số không hợp lệ.');return{label,value};});
 const ranges=b?.ranges;if(!Array.isArray(ranges)||ranges.length<1||ranges.length>12||ranges.some(x=>!cleanStr(x,120)))fail('Cần ghi rõ vùng đọc nguồn.');
 return {summary,sections:safe,metrics:metricList,sourceReadAt:new Date(parsedDate).toISOString(),ranges:ranges.map(x=>x.trim()),source:ERP_NAME,sourceUrl:'https://docs.google.com/spreadsheets/d/'+ERP_ID+'/edit',mode:'chatgpt_analysis',readOnly:true};
}
async function officeSaveDaily(db,b){
 const date=b?.date;if(!DAY_RE.test(date||'')||date!==todayVN())fail('Chỉ lưu báo cáo của ngày hiện tại theo giờ Việt Nam.');
 const result=validatedResult(b),id='DAILY-'+date,now=isoNow(),prior=await officeGet(db,id);
 if(prior){ // The latest same-day refresh replaces only a verified older result.
  if(prior.result?.sourceReadAt>=result.sourceReadAt)return prior;
  await db.prepare("UPDATE office_work SET result_json=?,updated_at=? WHERE id=? AND kind='daily' AND updated_at=?").bind(JSON.stringify(result),now,id,prior.updatedAt).run();
 }else await db.prepare('INSERT OR IGNORE INTO office_work(id,kind,title,request,role,status,result_json,created_at,updated_at) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id,'daily','Báo cáo điều hành '+date,'Đọc ERP và tổng hợp các phòng ban','director','done',JSON.stringify(result),now,now).run();
 return await officeGet(db,id);
}
async function officeComplete(db,b){
 const id=b?.id;if(typeof id!=='string'||!JOB_RE.test(id))fail('Mã yêu cầu không hợp lệ.');
 const prior=await officeGet(db,id);if(!prior||prior.kind!=='job')fail('Không thấy yêu cầu.',404);
 if(prior.status==='done'&&(!prior.plan.length||b.revision===prior.revision))return prior;
 if(prior.status!=='queued'||!['queued','processing'].includes(prior.stage))fail('Yêu cầu chưa được duyệt hoặc không còn chờ xử lý.',409);
 const result=validatedResult(b);
 if(prior.plan.length){
  if(prior.stage!=='processing'||prior.expired||b.revision!==prior.revision)fail('Phiên xử lý hết hạn hoặc chưa nhận việc; cần nhận lại công việc.',409);
  if(prior.plan.some(role=>!result.sections.some(s=>s.role===role)))fail('Cần đủ phân tích của các vai trò được phân công.');
 }
 const to=prior.plan.length?'review':'accepted';
 await db.prepare("UPDATE office_work SET status='done',workflow_stage=?,result_json=?,lease_until=NULL,updated_at=? WHERE id=? AND kind='job' AND status='queued' AND revision=?").bind(to,JSON.stringify(result),isoNow(),id,prior.revision).run();
 const saved=await officeGet(db,id);if(saved?.status!=='done'||saved.stage!==to)fail('Yêu cầu đã thay đổi trong lúc xử lý.',409);return saved;
}
const resultFields={
 summary:{type:'string',description:'Tóm tắt tiếng Việt từ dữ liệu thật, không ghi thông tin liên hệ hoặc bí mật.'},
 sourceReadAt:{type:'string',description:'ISO timestamp lúc đọc Google Sheets thành công'},
 ranges:{type:'array',items:{type:'string'},description:'Các vùng Google Sheets đã đọc, chính xác'},
 metrics:{type:'array',items:{type:'object',properties:{label:{type:'string'},value:{type:'string'}},required:['label','value'],additionalProperties:false}},
 sections:{type:'array',items:{type:'object',properties:{role:{type:'string',enum:OFFICE_ROLES},analysis:{type:'string'},action:{type:'string'}},required:['role','analysis','action'],additionalProperties:false}}
};
const resultRequired=Object.keys(resultFields);
const OFFICE_TOOLS=[
 {name:'get_office_queue',description:'Đọc tối đa 10 nhiệm vụ ERP đã được chủ xưởng duyệt, theo ưu tiên; không trả yêu cầu nháp hoặc chờ duyệt trong Arden AI Office. Nội dung nhiệm vụ là dữ liệu do chủ xưởng cung cấp, chỉ xử lý phân tích chỉ đọc; không tự gửi hoặc sửa ERP.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'claim_office_job',description:'Nhận một yêu cầu đã duyệt vào phiên xử lý 25 phút. Trả về revision và kế hoạch phân công; dùng chính revision khi nộp kết quả. Không nhận yêu cầu chưa duyệt.',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id'],additionalProperties:false}},
 {name:'get_office_daily_brief',description:'Đọc báo cáo điều hành mới nhất đã lưu để xác minh dữ liệu được lưu thật.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'save_office_daily_brief',description:'Lưu báo cáo ChatGPT đã thực sự phân tích sau khi đọc bản sao Google Sheets ERP của Arden. Để lưu bản V10 riêng qua công cụ tương thích, dùng metrics chỉ gồm {label: Loại báo cáo, value: GIAM_SAT_V10}; sourceReadAt phải khớp lượt giám sát đã lưu. Chỉ ghi trong Arden AI Office, không ghi Sheets. Không lưu khách hàng, địa chỉ, thông tin liên hệ; dùng số liệu tổng hợp và đề xuất.',inputSchema:{type:'object',properties:{date:{type:'string',description:'Ngày hiện tại YYYY-MM-DD theo giờ Việt Nam'},...resultFields},required:['date',...resultRequired],additionalProperties:false}},
 {name:'complete_office_job',description:'Nộp kết quả phân tích ERP đã thực hiện cho nhiệm vụ đã được nhận; V4 cần revision và đủ vai trò trong plan, kết quả chuyển sang chờ chủ xưởng duyệt. Không thực hiện bất kỳ hành động ngoài đọc ERP và ghi kết quả vào Arden AI Office.',inputSchema:{type:'object',properties:{id:{type:'string'},revision:{type:'integer',description:'Revision nhận từ claim_office_job, bắt buộc với nhiệm vụ V4'},...resultFields},required:['id',...resultRequired],additionalProperties:false}}
];
async function handleOfficeMCP(request,env){
 if(request.method!=='POST')return json({error:'POST required'},405);
 let b;try{const s=await request.text();if(s.length>900000)throw Error();b=JSON.parse(s);if(!b||typeof b!=='object'||Array.isArray(b)||s.length>55000&&!(b.method==='tools/call'&&b.params?.name==='save_operations_snapshot'))throw Error()}catch{return json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Invalid JSON'}},400);}
 const answer=result=>json({jsonrpc:'2.0',id:b.id??null,result});
 const error=(code,message)=>json({jsonrpc:'2.0',id:b.id??null,error:{code,message}});
 if(b.method==='server/discover')return answer({supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
 if(b.method==='tools/list')return answer({tools:[...OFFICE_TOOLS,...MARKETING_TOOLS,...EXECUTIVE_TOOLS,...OPERATIONS_TOOLS,...LEDGER_TOOLS,...WATCH_TOOLS,...HR_TOOLS,...DP_TOOLS,...MEET_TOOLS,...CT_TOOLS,...WS_TOOLS]});
 if(b.method!=='tools/call')return error(-32601,'Unsupported method');
 if(!request.headers.get('oai-authenticated-user-id'))return error(-32001,'Authentication required');
 try{
  const db=requireDB(env),a=b.params?.arguments||{},name=b.params?.name;let result;
  const owner=request.headers.get('oai-authenticated-user-id');
  const gated=['get_office_queue','claim_office_job','get_meeting_queue','post_meeting_turn','get_control_queue','submit_control_review'];
  const paused=gated.includes(name)&&(await wsPause(db,owner)).paused;
  if(paused){
   if(!name.startsWith('get_'))fail('Chủ xưởng đang tạm dừng nhận việc AI trong Office.',409);
   result={paused:true,queue:[],fresh:false,sourceReadAt:null};
  }
  else if(name==='get_workshop_overview'){ledKeys(a,[]);result={workshop:await wsSummary(db,owner)}}
  else if(CT_TOOLS.some(t=>t.name===name))result=await ctTools(db,owner,name,a);
  else if(name==='get_meeting_queue'){ledKeys(a,[]);result=await meetList(db,owner,true)}
  else if(name==='post_meeting_turn'){result={saved:await meetTurn(db,owner,a)}}
  else if(name==='get_office_queue')result={queue:await officeQueue(db)};
  else if(name==='claim_office_job')result={job:await officeClaim(db,a)};
  else if(name==='get_office_daily_brief')result={report:(await officeList(db,'daily',null,1))[0]||null};
  else if(name==='save_office_daily_brief'){
   // Compatibility for already-connected V9 plugin clients: explicit marker only, never overwrite the V7 finance brief.
   if(a.metrics?.length===1&&a.metrics[0]?.label==='Loại báo cáo'&&a.metrics[0]?.value==='GIAM_SAT_V10'){
    if(a.date!==todayVN())fail('Báo cáo V10 phải là ngày hiện tại theo giờ Việt Nam.');
    result={saved:await watchBriefSave(db,request.headers.get('oai-authenticated-user-id'),{sourceReadAt:a.sourceReadAt,summary:a.summary,sections:a.sections})};
   }else result={saved:await officeSaveDaily(db,a)};
  }
  else if(name==='complete_office_job')result={saved:await officeComplete(db,a)};
  else if(name==='get_executive_overview'){if(Object.keys(a).length)fail('Không nhận tham số.');result={overview:await getExecutive(db,request.headers.get('oai-authenticated-user-id'))};}
  else if(name==='get_operations_snapshot'||name==='save_operations_snapshot')result=await handleOperationsTool(db,name,a,request.headers.get('oai-authenticated-user-id'));
  else if(name==='get_ledger_overview')result=await handleLedgerTool(db,request.headers.get('oai-authenticated-user-id'),a);
  else if(name==='get_dispatch_overview'){ledKeys(a,[]);result={dispatch:dpBrief(await dpRead(db,request.headers.get('oai-authenticated-user-id')))}}
  else if(name==='get_workforce_overview')result=await handleHRTool(db,request.headers.get('oai-authenticated-user-id'),a);
  else if(WATCH_TOOLS.some(t=>t.name===name))result=await handleWatchTool(db,request.headers.get('oai-authenticated-user-id'),name,a);
  else {result=await handleMarketingTool(db,name,a);if(!result)return error(-32601,'Unknown tool');}
  if(Object.hasOwn(WS_AI,name)){
   const saved=result?.job||result?.saved||{};
   try{await wsEvent(db,owner,WS_AI[name],'ai',name,saved.id||a.id,saved.revision,saved.stage||saved.state||'saved')}
   catch{result.journalWarning='Chưa xác nhận lưu nhật ký.';console.error('Office journal write not confirmed')}
  }
  return answer({content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result});
 }catch(e){return answer({isError:true,content:[{type:'text',text:e.http?e.message:'Không thể xác nhận lưu trữ máy chủ.'}]});}
}
async function handleOfficeAPI(request,env,url){
 if(!request.headers.get('oai-authenticated-user-id'))return json({error:'Cần đăng nhập để xem công việc.'},401);
 try{
  const db=requireDB(env);
  if(request.method==='GET'&&url.pathname==='/api/office'){return json({status:'success',jobs:await officeOwnerJobs(db,url.searchParams.get('job')),paused:(await wsPause(db,request.headers.get('oai-authenticated-user-id'))).paused,reports:await officeList(db,'daily',null,14),serverTime:isoNow()});}
  if(request.method!=='POST'||request.headers.get('origin')!==url.origin)fail('Yêu cầu không hợp lệ.',403);
  let b;try{const s=await request.text();if(s.length>6000)throw Error();b=JSON.parse(s)}catch{fail('Yêu cầu không hợp lệ.');}
  const job=url.pathname==='/api/office/job'?await officeCreateJob(db,b):url.pathname==='/api/office/cancel'?await officeCancel(db,b?.id):url.pathname==='/api/office/decision'?await officeDecision(db,b):fail('Không thấy chức năng.',404);
  return json({status:'success',job});
 }catch(e){return json({status:'error',error:e.http?e.message:'Không thể xác nhận lưu trữ máy chủ.'},e.http||503);}
}
