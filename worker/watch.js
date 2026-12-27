// V10: deterministic watch on verified imports, persistent runs, owner-reviewed task proposals.
const WATCH_CATEGORIES={
 late:{title:'Đơn có hạn đã qua',role:'logistics',severity:'urgent',action:'Đối chiếu hạn giao, SL giao thực tế và xác nhận phương án với sản xuất.'},
 near:{title:'Đơn sát hạn (≤ 3 ngày làm việc)',role:'production',severity:'review',action:'Ưu tiên lệnh gần hạn, kiểm tra vải, tiến độ và lịch giao.'},
 plan:{title:'Lệnh/đơn cần đối soát',role:'orders',severity:'review',action:'Đọc lại lệnh và mã đơn, kiểm tra thiếu/trùng/không khớp; không tự sửa ERP.'},
 material:{title:'Vật tư cần chuẩn bị',role:'materials',severity:'urgent',action:'Đối chiếu kiểm kho, nhu cầu còn lại và đơn vị; xác nhận trước khi báo mua hàng.'},
 capacity:{title:'Khối lượng vượt kịch bản năng lực',role:'production',severity:'review',action:'Kiểm tra sản lượng thực tế, công suất từng tổ và điều chỉnh lịch đề xuất.'},
 cost:{title:'Chi phí / lợi nhuận cần rà',role:'quotation',severity:'urgent',action:'Đối chiếu doanh thu trước VAT, chứng từ và chi phí V9/ERP riêng biệt; không tự chốt giá.'},
 workforce:{title:'Chấm công và phân bổ nhân công cần xác minh',role:'hr',severity:'info',action:'Kiểm tra sổ V11, ca làm và phút đã phân bổ; không suy diễn nghỉ việc, hiệu suất cá nhân hoặc lương chưa chi.'},
 evidence:{title:'Thiếu dữ liệu vận hành',role:'audit',severity:'info',action:'Xác minh chứng từ và ghi nhận số thật; không suy diễn số 0, tồn kho, năng suất hay lợi nhuận.'}
};
const WATCH_ROLES=['production','materials','quotation','logistics','audit','analytics','orders','accounting','director','hr'];
const WATCH_FRESH_MS=2*3600e3;
function watchSettingsDefault(){return {capacity:null,demands:{}}}
async function watchSettings(db,owner){const r=await db.prepare('SELECT settings_json,updated_at FROM watch_settings WHERE owner=?').bind(owner).first();if(!r)return {...watchSettingsDefault(),updatedAt:null};try{return {...watchSettingsDefault(),...JSON.parse(r.settings_json),updatedAt:r.updated_at}}catch{fail('Không đọc được cấu hình giám sát.',503)}}
function watchFresh(s,now=Date.now()){const time=Date.parse(s?.readAt);return Number.isFinite(time)&&now-time<=WATCH_FRESH_MS&&time<=now+5*60e3;}
function watchCompute(s,ledger,settings,checkedAt,workforce){
 const categories={},details=[],m=s.metrics,day=opToday(checkedAt),oMap=opGroupBy(s.orders,o=>o.code);
 const add=(key,code,message)=>{if(!categories[key])categories[key]=[];categories[key].push({code:opText(code,80),message:opText(message,360)});};
 const open=s.orders.filter(o=>!o.closed);
 for(const o of open){
  if(o.risk==='past_due')add('late',o.code,'Hạn '+(o.due||'chưa xác minh')+' · '+(o.product||'')+' · '+(o.delivered===null?'chưa ghi SL giao':'SL giao '+o.delivered));
  else if(o.risk==='near')add('near',o.code,'Hạn '+o.due+' · '+o.workdays+' ngày làm việc còn lại · '+(o.product||''));
  if(o.erpLate>0&&o.risk!=='past_due')add('plan',o.code,'Cột báo trễ ERP chưa khớp hạn giao, cần đối chiếu.');
  if(o.risk==='unknown')add('plan',o.code,'Chưa xác minh được hạn giao.');
  if((oMap.get(o.code)||[]).length!==1)add('plan',o.code,'Mã đơn trùng; không tự chọn dòng.');
  if(!s.plans.some(p=>p.code===o.code))add('plan',o.code,'Chưa có lệnh sản xuất khớp mã.');
 }
 for(const p of s.plans)if(p.match==='unmatched'||p.match==='duplicate'||p.planDuplicate)add('plan',p.code,'Lệnh dòng '+p.row+' chưa khớp duy nhất; cần kiểm tra.');
 if(m.ignoredOrders>0)add('plan','ERP','Có '+m.ignoredOrders+' dòng mã đơn bị bỏ qua do thiếu cấu trúc/mã/sản phẩm.');
 if(!ledger.materialBalances.length)add('evidence','KHO','Chưa có mã tồn đầu V9 đã duyệt. Không xác định thiếu hoặc đủ nguyên phụ liệu.');
 if(open.length&&!ledger.progressByStage.length)add('evidence','SX','Chưa có phiếu sản lượng V9 đã duyệt ngày '+day+'; không phải năng suất bằng 0.');
 if(!m.costRecords&&!ledger.costRows.length)add('evidence','COST','Chưa có bản chi phí ERP hoặc V9 đã duyệt. Chưa xác định lãi/lỗ.');
 if(!m.fabricReceipts)add('evidence','GCS','Chưa ghi phiếu nhận vải GCS, không suy ra tồn nguyên phụ liệu.');
 if(s.ranges.some(x=>x.clipped))add('evidence','RANGE','Một số vùng đọc giới hạn 1.000 dòng; không kết luận đã rà toàn bộ nếu vượt phạm vi.');
 const hs=workforce?.summary;
 if(hs?.activeStaff>0&&!hs.attendanceRecords)add('workforce','HR','Chưa có chấm công đã duyệt ngày '+hs.day+'; không kết luận người lao động nghỉ.');
 else if(hs?.attendanceRecords>0&&hs.attendanceMinutes>(hs.laborMinutes??0))add('workforce','HR','Còn '+(hs.attendanceMinutes-(hs.laborMinutes??0))+' phút ca chưa phân bổ vào mã đơn; không kết luận giờ này là nhàn rỗi.');
 const demandRows=ledger.materialBalances.map(b=>{
  const d=settings.demands[b.code],due=Number.isFinite(Date.parse(d?.confirmedAt))&&Date.parse(checkedAt)-Date.parse(d.confirmedAt)<=48*3600e3&&d.unit===b.unit?d.qty:null;
  const gap=due===null?null:Math.max(0,due-b.balance);
  if(gap!==null&&gap>0)add('material',b.code,'Số dư '+b.balance+' '+b.unit+'; nhu cầu còn lại do chủ xưởng xác nhận '+due+'; kịch bản thiếu '+gap+' '+b.unit+'.');
  else if(b.balance===0)add('material',b.code,'Tồn đã duyệt bằng 0 '+b.unit+'; chưa khẳng định thiếu nếu chưa có nhu cầu.');
  return {code:b.code,name:b.name,unit:b.unit,balance:b.balance,demand:due,gap,confirmedAt:d?.confirmedAt??null,stale:!!d&&due===null};
 });
 const costState=new Map(ledger.costRows.map(c=>[c.orderCode,c]));
 for(const c of ledger.costRows){
  if(c.costState==='matched'&&c.profit<0)add('cost',c.orderCode,'Chi phí V9 đã duyệt: lợi nhuận đối chiếu âm '+Math.abs(c.profit)+' đ trước VAT.');
  if(c.costState==='changed'||c.costState==='stale')add('cost',c.orderCode,'Cần đối chiếu lại chi phí V9: '+(c.costState==='changed'?'ERP thay đổi':'nguồn ERP cũ')+'.');
  if(c.costState==='provisional'){
   const o=(oMap.get(c.orderCode)||[]);if(o.length===1&&o[0].expectedRevenue!==null&&c.total>o[0].expectedRevenue)add('cost',c.orderCode,'Chi phí tạm đã duyệt vượt doanh thu dự kiến '+(c.total-o[0].expectedRevenue)+' đ; chưa phải lỗ thực tế.');
  }
 }
 for(const c of s.costs.byOrder){if(c.state==='reconciled'&&c.calculatedProfit<0)add('cost',c.code,'Chi phí ERP thực tế đối chiếu âm '+Math.abs(c.calculatedProfit)+' đ; không cộng chi phí V9.');else if(c.state!=='reconciled')add('cost',c.code,'Bản chi phí ERP cần đối chiếu: '+c.flags.slice(0,2).join('; '));else if(costState.has(c.code)&&costState.get(c.code).total!==c.record?.total)add('cost',c.code,'Chi phí ERP và V9 khác nhau; kiểm tra nguồn, không cộng chồng.');}
 const candidates=s.plans.filter(p=>p.match==='open'&&!p.planDuplicate&&!p.unpaidDeposit&&p.requested!==null&&p.requested>0&&p.due).sort((a,b)=>a.due.localeCompare(b.due));
 let assigned=0;const capacityRows=[];
 for(const p of candidates){assigned+=p.requested;const days=opWorkdays(day,p.due),capacity=settings.capacity!==null&&days!==null?settings.capacity*Math.max(0,days):null;const over=capacity===null?null:Math.max(0,assigned-capacity);capacityRows.push({code:p.code,due:p.due,requested:p.requested,cumulative:assigned,workdays:days,capacity,over});
  if(over>0&&days>=0)add('capacity',p.code,'Tích lũy '+assigned+' SP đến '+p.due+' > '+capacity+' SP theo giả định '+settings.capacity+' SP/ngày. Chưa trừ sản lượng đã làm.');
 }
 if(!settings.capacity&&candidates.length)add('evidence','CAPACITY','Chưa khai báo công suất xác nhận; không khẳng định thiếu tổ may.');
 if(ledger.materialBalances.length&&!demandRows.some(r=>r.demand!==null))add('evidence','DEMAND','Chưa có nhu cầu còn lại theo mã và đơn vị được xác nhận trong 48 giờ; không dự báo thiếu vật tư.');
 for(const [category,items] of Object.entries(categories)){const uniqueCodes=[...new Set(items.map(x=>x.code))].sort();const rule=WATCH_CATEGORIES[category];details.push({category,...rule,count:items.length,codeCount:uniqueCodes.length,codes:uniqueCodes.slice(0,1000),items:items.slice(0,100),truncated:items.length>100,jobId:null});}
 details.sort((a,b)=>({urgent:0,review:1,info:2}[a.severity]-{urgent:0,review:1,info:2}[b.severity]||a.category.localeCompare(b.category)));
 return {day,sourceReadAt:s.readAt,sourceMethod:s.method,readOnlyERP:true,metrics:m,alerts:details,materialForecast:demandRows.slice(0,1000),capacity:{daily:settings.capacity,eligible:candidates.length,excluded:s.plans.length-candidates.length,requested:assigned,rows:capacityRows.slice(0,1000)},progress:{day:ledger.day,stages:ledger.progressByStage,teams:ledger.teamByStage},costCoverage:{internalApproved:ledger.costRows.length,erpRecorded:m.costRecords,erpReconciled:m.reconciledCosts},notes:['Cảnh báo theo quy tắc trên lần đọc đã xác minh; chỉ là đề xuất cần chủ xưởng kiểm tra.','Dự báo vật tư dùng nhu cầu còn lại do anh xác nhận trong 48 giờ, cùng đơn vị với tồn V9 đã duyệt. Không dự báo tự động từ tên chất liệu.','Năng lực: giả định bắt đầu ngày kế tiếp, bỏ Chủ nhật, SL yêu cầu lệnh chưa trừ sản lượng đã làm; không phải lịch sản xuất đã duyệt.','Chi phí V9 và ERP là hai nguồn riêng. Không tự động đặt hàng, gửi tin, ghi Sheets, duyệt phiếu hoặc giao việc ngoài Office.']};
}
async function watchDigest(s){const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));return [...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');}
function watchUUID(d){return d.slice(0,8)+'-'+d.slice(8,12)+'-'+d.slice(12,16)+'-'+d.slice(16,20)+'-'+d.slice(20,32)}
async function watchPropose(db,owner,alert){
 // Stable per category/evidence. Keep an existing pending draft/queued/review job even as counts change.
 const signature=await watchDigest(alert.category+'|'+alert.codes.join('|'));
 const prior=await db.prepare('SELECT * FROM watch_proposals WHERE owner=? AND category=?').bind(owner,alert.category).first();
 if(prior){const j=await officeGet(db,prior.job_id);if(j&&(prior.signature===signature||['draft','queued','processing','review'].includes(j.stage)))return j.id;}
 const id='JOB-'+watchUUID(await watchDigest(owner+'|watch|'+alert.category+'|'+signature));
 const title='V10 · '+alert.title;
 const request='Đọc lại dữ liệu ERP và Trung tâm giám sát V10 mới nhất trước khi phân tích nhóm "'+alert.title+'". '+alert.action+' Liệt kê mã liên quan, nguồn/thời điểm đọc, đề xuất và điều kiện cần chủ xưởng xác nhận. Không ghi ERP, không gửi tin, không tự duyệt phiếu.';
 const job=await officeCreateJob(db,{id,title,request,role:alert.role,priority:alert.severity==='urgent'?'urgent':'normal'});
 await db.prepare('INSERT INTO watch_proposals(owner,category,signature,job_id,created_at) VALUES(?,?,?,?,?) ON CONFLICT(owner,category) DO UPDATE SET signature=excluded.signature,job_id=excluded.job_id,created_at=excluded.created_at').bind(owner,alert.category,signature,id,isoNow()).run();
 return job.id;
}
function watchParse(r){if(!r)return null;return {id:r.id,checkedAt:r.checked_at,sourceReadAt:r.source_at,status:r.status,method:r.method,report:JSON.parse(r.report_json)}}
async function watchLast(db,owner,status=null){return watchParse(status?await db.prepare('SELECT * FROM watch_runs WHERE owner=? AND status=? ORDER BY checked_at DESC,id DESC LIMIT 1').bind(owner,status).first():await db.prepare('SELECT * FROM watch_runs WHERE owner=? ORDER BY checked_at DESC,id DESC LIMIT 1').bind(owner).first())}
async function watchRun(db,owner,s,method='erp_import',force=false){
 if(!owner||!s||!watchFresh(s))fail('Nguồn ERP chưa được đọc trong 2 giờ; cần đồng bộ mới để giám sát.',409);
 // Never create a run from a stale/replayed artifact. Duplicate imports are safe to retry.
 const id=(force?'CONFIG-'+crypto.randomUUID():'ERP-'+s.readAt),prior=await db.prepare('SELECT * FROM watch_runs WHERE owner=? AND id=?').bind(owner,id).first();if(prior)return watchParse(prior);
 const checkedAt=isoNow(),settings=await watchSettings(db,owner),ledger=await ledgerRead(db,owner,opToday(checkedAt)),workforce=await hrRead(db,owner,opToday(checkedAt),opToday(checkedAt).slice(0,7),true),report=watchCompute(s,ledger,settings,checkedAt,workforce);
 report.workforce=workforce;
 const dispatch=dpBrief(await dpRead(db,owner,s));report.dispatch=dispatch;
 const lateLines=dispatch.orders.filter(o=>o.late);
 if(lateLines.length)report.alerts.unshift({category:'dispatch',title:'Dự kiến giao sau hạn theo lịch chuyền V12',severity:'urgent',role:'production',count:lateLines.length,codeCount:lateLines.length,codes:lateLines.map(o=>o.code),items:lateLines.slice(0,100).map(o=>({code:o.code,message:'Chuyền '+o.line+' · dự kiến '+o.eta+' · hạn '+o.due})),truncated:lateLines.length>100,action:'Kiểm tra lịch V12, thời lượng và khả năng đổi chuyền. Dự báo cần chủ xưởng xác nhận.',jobId:null});
 // Grouped draft only. Nothing is approved, executed or written to ERP automatically.
 for(const alert of report.alerts){try{alert.jobId=await watchPropose(db,owner,alert);}catch{alert.proposalError=true}}
 await db.prepare("INSERT OR IGNORE INTO watch_runs(owner,id,checked_at,source_at,status,method,report_json) VALUES(?,?,?,?,?,?,?)").bind(owner,id,checkedAt,s.readAt,'success',method,JSON.stringify(report)).run();
 return watchParse(await db.prepare('SELECT * FROM watch_runs WHERE owner=? AND id=?').bind(owner,id).first());
}
const WATCH_FAILURES={source_unavailable:'Không đọc được nguồn Google Sheets.',schema_changed:'Cấu trúc ERP thay đổi hoặc phạm vi không khớp.',storage_error:'Chưa xác nhận được lưu báo cáo.',authorization:'Kết nối cần cấp quyền lại.',other:'Phiên đọc chưa được xác nhận.'};
async function watchFailure(db,owner,reason){if(!Object.hasOwn(WATCH_FAILURES,reason))fail('Mã lỗi không hợp lệ.');const checkedAt=isoNow(),id='ERROR-'+checkedAt.slice(0,13);await db.prepare("INSERT OR IGNORE INTO watch_runs(owner,id,checked_at,source_at,status,method,report_json) VALUES(?,?,?,NULL,'failure','source_read',?)").bind(owner,id,checkedAt,JSON.stringify({reason,message:WATCH_FAILURES[reason]})).run();return watchLast(db,owner);}
async function watchBriefSave(db,owner,a){
 ledKeys(a,['sourceReadAt','summary','sections']);const last=await watchLast(db,owner,'success');if(!last||a.sourceReadAt!==last.sourceReadAt||!watchFresh({readAt:a.sourceReadAt}))fail('Báo cáo AI phải dùng lượt giám sát mới nhất trong 2 giờ.',409);
 const summary=cleanStr(a.summary,1800),sections=a.sections;if(!summary||!Array.isArray(sections)||!sections.length||sections.length>8)fail('Cần tóm tắt và phân tích phòng ban hợp lệ.');
 const safe=sections.map(x=>{if(!WATCH_ROLES.includes(x.role)||!cleanStr(x.analysis,1000)||!cleanStr(x.action,500))fail('Phân tích AI không hợp lệ.');return{role:x.role,analysis:x.analysis.trim(),action:x.action.trim()}});
 if(new Set(safe.map(x=>x.role)).size!==safe.length)fail('Trùng phòng ban.');
 const day=opToday(a.sourceReadAt),now=isoNow();await db.prepare('INSERT INTO watch_briefs(owner,day,source_at,saved_at,brief_json) VALUES(?,?,?,?,?) ON CONFLICT(owner,day) DO UPDATE SET source_at=excluded.source_at,saved_at=excluded.saved_at,brief_json=excluded.brief_json WHERE excluded.source_at>=watch_briefs.source_at').bind(owner,day,a.sourceReadAt,now,JSON.stringify({summary,sections:safe,mode:'chatgpt_analysis'})).run();return watchBriefLatest(db,owner);
}
async function watchBriefLatest(db,owner){const r=await db.prepare('SELECT * FROM watch_briefs WHERE owner=? ORDER BY day DESC LIMIT 1').bind(owner).first();return r?{day:r.day,sourceReadAt:r.source_at,savedAt:r.saved_at,...JSON.parse(r.brief_json)}:null}
async function watchOverview(db,owner){
 const [last,success,settings,history,brief,source,ledger,workforce]=await Promise.all([watchLast(db,owner),watchLast(db,owner,'success'),watchSettings(db,owner),db.prepare('SELECT id,checked_at,source_at,status,method,report_json FROM watch_runs WHERE owner=? ORDER BY checked_at DESC LIMIT 24').bind(owner).all(),watchBriefLatest(db,owner),opsLatest(db),ledgerRead(db,owner,todayVN()),hrRead(db,owner,todayVN(),todayVN().slice(0,7),true)]);
 const report=success?.report??null;if(report)for(const a of report.alerts){const j=a.jobId?await officeGet(db,a.jobId):null;a.jobStage=j?.stage??null;}
 const current=source?{readAt:source.readAt,fresh:watchFresh(source),metrics:source.metrics}:null;
 return {dispatch:dpBrief(await dpRead(db,owner,source)),workforce,latest:last?{id:last.id,checkedAt:last.checkedAt,sourceReadAt:last.sourceReadAt,status:last.status,method:last.method,reason:last.status==='failure'?last.report.message:null}:null,lastSuccess:success?{checkedAt:success.checkedAt,sourceReadAt:success.sourceReadAt,method:success.method}:null,source:current,report,settings,materials:ledger.materialBalances.map(b=>({code:b.code,name:b.name,unit:b.unit,balance:b.balance})),brief,history:(history.results||[]).map(r=>{const x=watchParse(r);return {checkedAt:x.checkedAt,sourceReadAt:x.sourceReadAt,status:x.status,method:x.method,alerts:x.status==='success'?x.report.alerts.length:null,reason:x.status==='failure'?x.report.message:null}}),readOnlyERP:true,intervalMinutes:60,sourceWarning:!current||!current.fresh?'Nguồn quá 2 giờ hoặc chưa đọc; không dùng cảnh báo làm kết luận hiện tại.':success?.sourceReadAt!==current.readAt?'Có bản ERP mới hơn lượt giám sát đã lưu.':null};
}
async function watchUpdateSettings(db,owner,a){
 ledKeys(a,['action','capacity','materialCode','qty']);const cfg=await watchSettings(db,owner);
 if(a.action==='capacity'){if(a.capacity!==null&&ledNumber(a.capacity,1,1000000)===null)fail('Công suất phải là SL nguyên dương hoặc để trống.');cfg.capacity=a.capacity;}
 else if(a.action==='demand'){
  const code=ledCode(a.materialCode),ledger=await ledgerRead(db,owner,todayVN()),mat=ledger.materialBalances.find(x=>x.code===code);
  if(!mat)fail('Chỉ khai báo nhu cầu cho mã tồn đầu đã duyệt.',409);
  if(a.qty===null)delete cfg.demands[code];else{if(ledNumber(a.qty,0,1000000,1000)===null)fail('Nhu cầu không hợp lệ.');if(!cfg.demands[code]&&Object.keys(cfg.demands).length>=50)fail('Tối đa 50 mã nhu cầu.');cfg.demands[code]={qty:a.qty,unit:mat.unit,confirmedAt:isoNow()};}
 }else fail('Cấu hình không được hỗ trợ.');
 const now=isoNow();await db.prepare('INSERT INTO watch_settings(owner,settings_json,updated_at) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET settings_json=excluded.settings_json,updated_at=excluded.updated_at').bind(owner,JSON.stringify({capacity:cfg.capacity,demands:cfg.demands}),now).run();
 const s=await opsLatest(db);if(s&&watchFresh(s))await watchRun(db,owner,s,'settings_recheck',true);
 return watchOverview(db,owner);
}
const WATCH_TOOLS=[
 {name:'get_watch_overview',description:'Đọc tổng hợp lượt giám sát V10, cảnh báo có nguồn, nháp phân công, cấu hình và báo cáo ChatGPT. Chỉ đọc; không sửa ERP.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'record_watch_failure',description:'Ghi nhận lượt đồng bộ ERP V10 không thành công (không tạo dữ liệu, không xóa bản đọc có thật). Chỉ gọi nếu lần đọc nguồn thực tế thất bại.',inputSchema:{type:'object',properties:{reason:{type:'string',enum:Object.keys(WATCH_FAILURES)}},required:['reason'],additionalProperties:false}},
 {name:'save_watch_ai_brief',description:'Lưu báo cáo điều hành V10 của ChatGPT sau khi đọc get_watch_overview (sourceReadAt đúng lần giám sát mới nhất). Tiếng Việt, chỉ dữ liệu có nguồn, nêu dữ liệu thiếu, không khách hàng/liên hệ, không tự approve hay sửa ERP.',inputSchema:{type:'object',properties:{sourceReadAt:{type:'string'},summary:{type:'string'},sections:{type:'array',items:{type:'object',properties:{role:{type:'string',enum:WATCH_ROLES},analysis:{type:'string'},action:{type:'string'}},required:['role','analysis','action'],additionalProperties:false}}},required:['sourceReadAt','summary','sections'],additionalProperties:false}}
];
async function handleWatchTool(db,owner,name,a){if(name==='get_watch_overview'){ledKeys(a,[]);return {watch:await watchOverview(db,owner)}}if(name==='record_watch_failure'){ledKeys(a,['reason']);return{logged:await watchFailure(db,owner,a.reason)}}if(name==='save_watch_ai_brief')return{saved:await watchBriefSave(db,owner,a)};return null;}
async function handleWatch(request,env,url,binding){
 const owner=request.headers.get('oai-authenticated-user-id');if(!owner)return json({status:'reauthentication_required',error:'Cần đăng nhập để giám sát.'},401);
 try{const db=requireDB(env);if(request.method==='GET'&&url.pathname==='/api/watch')return json({status:'success',watch:await watchOverview(db,owner)});
  if(request.method!=='POST'||request.headers.get('origin')!==url.origin)fail('Nguồn yêu cầu không hợp lệ.',403);
  let a;try{const body=await request.text();if(body.length>2000)throw Error();a=JSON.parse(body)}catch{fail('Dữ liệu yêu cầu không hợp lệ.')}
  if(url.pathname==='/api/watch/settings')return json({status:'success',watch:await watchUpdateSettings(db,owner,a)});
  if(url.pathname==='/api/watch/refresh'){ledKeys(a,['action']);if(a.action!=='refresh')fail('Chỉ đọc ERP cố định.');let s;try{s=await opsSave(db,await readOperations(binding))}catch(e){await watchFailure(db,owner,e.status==='reauthentication_required'?'authorization':e.status==='schema_changed'?'schema_changed':'source_unavailable');throw e}await watchRun(db,owner,s,'manual_live');return json({status:'success',watch:await watchOverview(db,owner)});}
  fail('Không có chức năng.',404);
 }catch(e){return json({status:'error',error:e.http||e.status?e.message:'Chưa xác nhận được giám sát. Vui lòng thử lại.'},e.http||503);}
}
