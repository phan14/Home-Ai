// V7: read-only executive view derived from stored reports, never from invented values.
const EXEC_METRICS=[
 {key:'orders',label:'Mã đơn duy nhất',aliases:['Mã đơn duy nhất']},
 {key:'open',label:'Dòng chưa hoàn tất',aliases:['Dòng chưa hoàn tất']},
 {key:'unclosed',label:'Chưa chốt (K)',aliases:['Chưa chốt (K)']},
 {key:'undelivered',label:'Chưa có SL giao (S)',aliases:['Chưa có SL giao (S)']},
 {key:'near',label:'Hạn ≤ 3 ngày',aliases:['Hạn ≤ 3 ngày (không CN)','Hạn ≤ 3 ngày','Gần hạn (≤ 3 ngày)']},
 {key:'late',label:'Dòng báo trễ',aliases:['Dòng báo trễ','Dòng trễ hạn']},
 {key:'debt',label:'Công nợ còn lại (AE)',aliases:['Công nợ còn lại (AE)','Công nợ còn lại (cột AE)','Công nợ AE dương','Công nợ theo AE'],money:true},
 {key:'debtRows',label:'Dòng công nợ dương',aliases:['Dòng công nợ dương','Dòng còn công nợ','Công nợ AE dương','Dòng AE dương']},
 {key:'revenue',label:'Doanh thu thực tế (W)',aliases:['Doanh thu thực tế (W)','Doanh thu thực tế (cột W)','Doanh thu thực tế W','Thành tiền thực tế (W)'],money:true},
 {key:'vat',label:'VAT chưa thấy khóa',aliases:['Dòng VAT chưa thấy khóa','Dòng VAT chưa khóa','AH chưa xuất','AH ghi Chưa xuất']},
 {key:'difference',label:'Dòng giao khác số đặt',aliases:['Dòng giao khác số đặt','Số dòng giao khác đặt']},
 {key:'vatAmount',label:'VAT (X)',aliases:['VAT (X)'],money:true},
 {key:'gross',label:'Tổng gồm VAT (Y)',aliases:['Tổng gồm VAT (Y)'],money:true},
 {key:'deposit',label:'Cọc theo AD',aliases:['Cọc theo AD'],money:true},
 {key:'deliveredDebt',label:'AE khi đã có SL giao',aliases:['AE khi đã có SL giao'],money:true},
 {key:'depositReceipts',label:'Cọc có phiếu trong đối chiếu',aliases:['Cọc có phiếu trong đối chiếu'],money:true},
 {key:'inventory',label:'Dòng tồn kho',aliases:['Dòng tồn kho']},
 {key:'cost',label:'Bản ghi chi phí',aliases:['Bản ghi chi phí']}
];
function execNumber(value,money=false){
 if(typeof value!=='string')return null;
 const s=value.trim().replace(money?/\s*(?:đ|₫|VND)$/i:/$^/,'');
 if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(s))return null;
 const n=Number(s.replace(/\./g,''));return Number.isSafeInteger(n)&&n>=0?n:null;
}
function execMetrics(r){return EXEC_METRICS.map(m=>{
 const matches=(r?.metrics||[]).filter(x=>m.aliases.includes(x.label));
 const val=matches.length===1?matches[0]:null;
 let value=val?.value??null;
 // Daily report V4 reports positive AE and row count together, and AH by order.
 // Accept only the exact documented format; don't reinterpret unrelated counts.
 if(val?.label==='Công nợ AE dương'){
  const parts=String(value).trim().match(/^([\d.]+\s*(?:đ|₫|VND))\s*·\s*([\d.]+)\s*dòng$/i);
  value=parts?(m.key==='debt'?parts[1]:parts[2]):null;
 }
 if(val?.label==='AH chưa xuất')value=String(value).trim().match(/^([\d.]+)\s*đơn$/)?.[1]??null;
 return {key:m.key,label:val?.label==='AH chưa xuất'?'Mã đơn AH chưa xuất':val?.label==='AH ghi Chưa xuất'?'AH ghi Chưa xuất':val?.label==='Công nợ theo AE'?'Công nợ theo AE':m.label,sourceLabel:val?.label??null,value,number:execNumber(value,m.money)};
})}
function execFresh(readAt,now){const t=Date.parse(readAt);return Number.isFinite(t)?(Date.parse(now)-t>24*3600e3?'stale':'recent'):'missing'}
function execERP(row,now){const r=row?.result;if(!r)return null;return {id:row.id,readAt:r.sourceReadAt,updatedAt:row.updatedAt,freshness:execFresh(r.sourceReadAt,now),source:r.source,ranges:r.ranges,summary:r.summary,metrics:execMetrics(r).map(m=>({...m,readAt:m.sourceLabel?r.sourceReadAt:null,stale:execFresh(r.sourceReadAt,now)!=='recent'}))}}
function execMarketing(row,now){
 const r=row?.result;if(!r)return null;
 return {id:row.id,updatedAt:row.updatedAt,summary:r.summary,channels:['arden','giatot','tiktok'].map(channel=>{
 const c=r.channels?.find(x=>x.channel===channel);
 return c?{channel,status:c.status,readAt:c.readAt||null,freshness:c.status==='unavailable'?'missing':execFresh(c.readAt,now),note:c.note,metrics:c.metrics,source:c.source}:{channel,status:'missing',readAt:null,freshness:'missing',note:'Chưa có báo cáo cho kênh.',metrics:[]};
 })};
}
function execAlerts(erp){
 const rules=[
 ['past','urgent','logistics','Kiểm tra đơn đã qua hạn hẹn','Đối chiếu chứng từ giao hàng trước khi xác nhận giao trễ.'],
 ['late','urgent','production','Rà soát đơn báo trễ','Kiểm tra hạn giao thực tế và đề xuất lịch xử lý.'],
 ['near','urgent','production','Rà soát đơn sát hạn','Đối chiếu các dòng gần hạn theo lịch không Chủ nhật với tiến độ và vật tư.'],
 ['debtRows','review','accounting','Đối chiếu công nợ','Kiểm tra tiền cọc, phiếu thu và cột AE; chưa khẳng định khách còn nợ nếu chưa đối chiếu.'],
 ['vat','review','vat','Kiểm tra hồ sơ VAT','Đối chiếu số giao thực tế, VAT và trạng thái khóa; không phát hành hóa đơn.'],
 ['difference','review','quality','Đối chiếu số lượng giao','Rà các dòng có số lượng giao khác số đặt; chênh lệch có thể được khách chấp thuận.']
 ];
 return rules.flatMap(([key,severity,role,title,action])=>{
 const metric=erp?.metrics.find(m=>m.key===key);
 if(!(metric?.number>0))return [];
 return [{key,severity,role,title,action,number:metric.number,value:metric.value,sourceLabel:metric.sourceLabel,readAt:metric.readAt||erp.readAt,stale:metric.stale??(erp.freshness==='stale')}];
 });
}
async function execQueue(db,now){
 const results=await Promise.all([
 db.prepare("SELECT CASE WHEN workflow_stage='' THEN CASE status WHEN 'done' THEN 'accepted' WHEN 'queued' THEN 'queued' ELSE 'cancelled' END ELSE workflow_stage END AS stage, COUNT(*) AS n FROM office_work WHERE kind='job' GROUP BY stage").bind().all(),
 db.prepare("SELECT stage, COUNT(*) AS n FROM marketing_work WHERE kind='job' GROUP BY stage").bind().all(),
 db.prepare("SELECT COUNT(*) AS n FROM office_work WHERE kind='job' AND workflow_stage='processing' AND lease_until<=?").bind(now).first(),
 db.prepare("SELECT COUNT(*) AS n FROM marketing_work WHERE kind='job' AND stage='processing' AND lease_until<=?").bind(now).first(),
 db.prepare("SELECT id,title,role,workflow_stage AS stage,priority,created_at FROM office_work WHERE kind='job' AND workflow_stage IN ('draft','review') ORDER BY CASE priority WHEN 'urgent' THEN 0 ELSE 1 END,created_at ASC LIMIT 12").bind().all(),
 db.prepare("SELECT id,title,channel,stage,due_date,created_at FROM marketing_work WHERE kind='job' AND stage IN ('draft','review') ORDER BY COALESCE(due_date,'9999-12-31'),created_at ASC LIMIT 12").bind().all()
 ]);
 const counts=r=>{const out={draft:0,queued:0,processing:0,review:0,accepted:0,cancelled:0};for(const x of r.results||[])if(Object.hasOwn(out,x.stage))out[x.stage]=Number(x.n);return out};
 return {erp:counts(results[0]),marketing:counts(results[1]),expired:{erp:Number(results[2]?.n||0),marketing:Number(results[3]?.n||0)},pending:[...(results[4].results||[]).map(r=>({id:r.id,title:r.title,role:r.role,stage:r.stage,priority:r.priority,page:'work'})),...(results[5].results||[]).map(r=>({id:r.id,title:r.title,channel:r.channel,stage:r.stage,dueDate:r.due_date,page:'marketing'}))],pendingLimitPerGroup:12};
}
async function getExecutive(db,owner){
 const now=isoNow(),[erpRows,mkRows,queue]=await Promise.all([officeList(db,'daily',null,14),mkList(db,'report',1),execQueue(db,now)]);
 const history=erpRows.map(r=>execERP(r,now)).filter(Boolean),daily=history[0]||null,marketing=execMarketing(mkRows[0],now);
 const snapshot=await opsLatest(db);
 let erp=daily;
 if(snapshot){
  const day=todayVN(),open=snapshot.orders.filter(x=>!x.closed),due=x=>opWorkdays(day,x.due);
  const near=open.filter(x=>due(x)!==null&&due(x)>=0&&due(x)<=3),past=open.filter(x=>due(x)<0);
  const counts={orders:snapshot.metrics.uniqueOrders,open:open.length,near:near.length,past:past.length,late:open.filter(x=>x.erpLate>0).length};
  const fields=[...(daily?.metrics||execMetrics(null)),{key:'past',label:'Hạn đã qua'}];
  const metrics=fields.map(x=>Object.hasOwn(counts,x.key)?{...x,number:counts[x.key],value:String(counts[x.key]),sourceLabel:x.label+' · ERP vận hành',readAt:snapshot.readAt,stale:!watchFresh(snapshot)}:x);
  erp={...(daily||{readAt:snapshot.readAt,source:snapshot.source,ranges:[],freshness:execFresh(snapshot.readAt,now)}),metrics,operationsReadAt:snapshot.readAt,operationsFresh:watchFresh(snapshot),summary:open.length+' dòng đang mở. '+past.length+' đã qua ngày hẹn, '+near.length+' sát hạn trong 3 ngày làm việc. Đối chiếu phiếu giao để xác nhận trễ thực tế.',dailySummary:daily?.summary??null,dailyReadAt:daily?.readAt??null};
 }
 const operations=await ledgerBrief(db,owner),workforce=owner?await hrBrief(db,owner):null;
 const latestWatch=owner?await watchLast(db,owner):null,successWatch=owner?await watchLast(db,owner,'success'):null,watchBrief=owner?await watchBriefLatest(db,owner):null;
 const waiting=owner?(await db.prepare("SELECT kind,COUNT(*) AS n FROM workshop_records r WHERE r.owner=? AND r.state='draft' AND "+WS_CURRENT+" GROUP BY kind").bind(owner).all()).results:[];
 const workshop=owner?{version:30,pause:await wsPause(db,owner),pending:waiting.reduce((n,r)=>n+r.n,0),byKind:Object.fromEntries(waiting.map(r=>[r.kind,r.n]))}:null;
 return {workshop,control:owner?await ctStats(db,owner):null,meetings:owner?await meetingStats(db,owner):null,generatedAt:now,erp,marketing,operations:operations.operations,ledger:operations.ledger,workforce,watch:latestWatch?{checkedAt:latestWatch.checkedAt,status:latestWatch.status,sourceReadAt:successWatch?.sourceReadAt??null,alerts:successWatch?.report.alerts.map(a=>({category:a.category,count:a.count,severity:a.severity,jobId:a.jobId}))??[],brief:watchBrief?{day:watchBrief.day,savedAt:watchBrief.savedAt,sourceReadAt:watchBrief.sourceReadAt}:null,readOnlyERP:true}:null,alerts:execAlerts(erp),queue,history:history.map(r=>({id:r.id,readAt:r.readAt,metrics:r.metrics.filter(m=>['orders','open','near','debt','revenue'].includes(m.key))})),scope:'stored_reports_and_office_queue',externalWrite:false};
}
const EXECUTIVE_TOOLS=[{name:'get_executive_overview',description:'Đọc bảng điều hành V7 từ báo cáo ERP/Marketing đã lưu và thống kê công việc Office. Chỉ đọc; không xác nhận dữ liệu mới hơn sourceReadAt/readAt, không tự tạo hoặc duyệt nhiệm vụ, không trả liên hệ CRM.',inputSchema:{type:'object',properties:{},additionalProperties:false}}];
async function handleExecutive(request,env,url,binding){
 if(!request.headers.get('oai-authenticated-user-id'))return json({status:'reauthentication_required',error:'Cần đăng nhập để xem điều hành.'},401);
 if(url.pathname==='/api/executive'&&request.method==='GET'){
 try{return json({status:'success',data:await getExecutive(requireDB(env),request.headers.get('oai-authenticated-user-id'))})}catch{return json({status:'error',error:'Chưa đọc được kho báo cáo. Vui lòng thử lại.'},503)}
 }
 if(url.pathname!=='/api/executive/crm'||request.method!=='POST')return json({status:'invalid_request',error:'Thao tác không được hỗ trợ.'},405);
 if(request.headers.get('origin')!==url.origin)return json({status:'invalid_request',error:'Nguồn yêu cầu không hợp lệ.'},403);
 try{const raw=await request.text();if(raw.length>100)throw Error();const b=JSON.parse(raw);if(!b||Object.keys(b).length!==1||b.action!=='summary')throw Error()}catch{return json({status:'invalid_request',error:'Chỉ hỗ trợ đọc tổng hợp CRM.'},400)}
 try{const r=await readCRM(binding);return json({status:'success',data:{metrics:{...r.metrics,highUncontacted:r.leads.filter(x=>norm(x.priority)==='cao'&&norm(x.status)==='chua lien he').length},name:r.name,range:r.range,readAt:r.readAt,bounded:r.bounded}})}catch(e){return json({status:e.status||'upstream_error',error:e.message||'Chưa xác nhận được CRM.'},e.status==='reauthentication_required'?401:503)}
}
