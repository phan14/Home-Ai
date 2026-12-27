// V8: fixed ERP reads, private runtime snapshot; never write back to Sheets.
const OPS_SPECS=[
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
const OPS_COST_LABELS=['Vải','Phụ liệu','Cắt','Công may','In / thêu','Hoàn thiện / đóng gói','Vận chuyển','Chi phí chung phân bổ','Khác'];
const OPS_CAP=1000;
function opsErr(message,status='schema_changed'){return Object.assign(new Error(message),{status})}
const opText=(v,max=150)=>String(v??'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,max);
const opId=v=>{let s=opText(v,80).replace(/^DN\s+(?=\d)/i,'DN').toUpperCase();return /^[\p{L}\p{N}][\p{L}\p{N}_.:/-]{0,79}$/u.test(s)?s:''};
const opNum=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e14?v:typeof v==='string'&&/^-?\d+(\.\d+)?$/.test(v.trim())&&Math.abs(Number(v))<=1e14?Number(v):null;
const opNonnegative=v=>{const n=opNum(v);return n!==null&&n>=0?n:null};
function opDate(v){
 if(typeof v==='number'&&Number.isInteger(v)&&v>=25000&&v<=100000)return new Date(Date.UTC(1899,11,30)+v*86400000).toISOString().slice(0,10);
 let s=opText(v,25),m=s.match(/^(\d{1,2})\/(\d{1,2})\/(20\d{2})$/);if(m)s=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
 if(!/^20\d{2}-\d{2}-\d{2}$/.test(s))return null;
 const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?s:null;
}
const opToday=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
function opWorkdays(from,to){if(!from||!to)return null;let a=Date.parse(from+'T00:00:00Z'),b=Date.parse(to+'T00:00:00Z');if(b<a)return -1;let n=0;if(b-a>3660*864e5)return null;for(let t=a+864e5;t<=b;t+=864e5)if(new Date(t).getUTCDay()!==0)n++;return n;}
function opClosed(r){
 const status=norm(r[27]||r[26]),ordered=opNonnegative(r[17]),delivered=opNonnegative(r[18]);
 return /^(da giao|hoan thanh|da hoan thanh)$/.test(status)||(ordered!==null&&ordered>0&&delivered!==null&&delivered>=ordered);
}
function opRisk(r,day){
 if(opClosed(r))return 'closed';
 const due=opDate(r[6]),n=opWorkdays(day,due);
 if(!due||n===null)return 'unknown';
 return n<0?'past_due':n<=3?'near':'normal';
}
function opSourceRanges(meta){
 return OPS_SPECS.map(s=>{
  const p=meta?.sheets?.find(x=>x.properties?.title===s.tab)?.properties,grid=p?.gridProperties;
  if(!grid||!Number.isInteger(grid.rowCount)||grid.rowCount<s.start||grid.columnCount<s.width)throw opsErr('Thiếu bảng hoặc cấu trúc cột: '+s.tab);
  const end=Math.min(grid.rowCount,OPS_CAP);
  return {sheet_name:s.tab,range:'A'+s.start+':'+s.end+end,clipped:grid.rowCount>end,lastRow:end};
 });
}
function opProjection(spec,rows,lastRow){
 if(!Array.isArray(rows)||!rows.length||rows.length>lastRow-spec.start+1||!Array.isArray(rows[0])||!Object.entries(spec.cols).every(([k,h])=>norm(rows[0][k])===norm(h)))throw opsErr('Tiêu đề hoặc phạm vi không khớp: '+spec.tab);
 return rows.slice(1).map((r,i)=>{
  if(!Array.isArray(r)||r.length>spec.width)throw opsErr('Dòng không hợp lệ: '+spec.tab);
  return {r,row:spec.start+1+i};
 });
}
function opGroupBy(items,key){const out=new Map();for(const item of items){const k=key(item);if(!k)continue;if(!out.has(k))out.set(k,[]);out.get(k).push(item)}return out}
function opCostRows(costs,orderMap){
 const list=costs.filter(({r})=>opId(r[0])&&opId(r[2])).map(({r,row})=>({row,id:opId(r[0]),code:opId(r[2]),type:opText(r[4],70),version:opNonnegative(r[5]),qty:opNonnegative(r[6]),revenue:opNum(r[8]),parts:Array.from({length:9},(_,i)=>opNonnegative(r[i+9])),total:opNonnegative(r[18]),unit:opNonnegative(r[19]),reportedProfit:opNum(r[20]),reportedMargin:opNum(r[21]),status:opText(r[23],70)}));
 const by=opGroupBy(list,r=>r.code),out=[];
 for(const [code,records] of by){
  const valid=records.every(r=>r.version!==null&&Number.isInteger(r.version));
  const max=valid?Math.max(...records.map(r=>r.version)):null;
  const best=valid?records.filter(r=>r.version===max):[];
  if(best.length!==1){out.push({code,state:'ambiguous',recordCount:records.length,record:null,calculatedProfit:null,margin:null,flags:['Phiên bản thiếu, không hợp lệ hoặc trùng; chưa chọn bản chi phí.']});continue}
  const c=best[0],order=orderMap.get(code),flags=[];
  const partsComplete=c.parts.length===9&&c.parts.every(n=>n!==null);
  if(!partsComplete)flags.push('Thiếu khoản mục chi phí; khoản không phát sinh cần ghi 0.');
  const partsTotal=partsComplete?c.parts.reduce((a,b)=>a+b,0):null;
  if(c.total===null)flags.push('Chưa có tổng chi phí.');
  else if(partsTotal!==null&&Math.abs(partsTotal-c.total)>1)flags.push('Tổng các khoản lệch tổng chi phí.');
  if(c.revenue===null||c.revenue<0)flags.push('Thiếu doanh thu trước VAT.');
  const computed=c.total!==null&&c.revenue!==null&&c.revenue>=0?c.revenue-c.total:null;
  if(computed!==null&&c.reportedProfit!==null&&Math.abs(computed-c.reportedProfit)>1)flags.push('Lợi nhuận ghi nhận lệch doanh thu trừ chi phí.');
  if(!order||order.length!==1)flags.push('Mã đơn chưa đối chiếu duy nhất.');
  else {if(order[0].actualRevenue===null||c.revenue===null||Math.abs(order[0].actualRevenue-c.revenue)>1)flags.push('Doanh thu bản chi phí chưa khớp cột W thực tế.');if(c.qty===null||order[0].delivered===null||c.qty!==order[0].delivered)flags.push('Số lượng bản chi phí chưa khớp số giao thực tế.');}
  if(c.unit!==null&&c.total!==null&&c.qty>0&&Math.abs(c.unit-c.total/c.qty)>1)flags.push('Giá thành trên sản phẩm lệch tổng chia số lượng.');
  if(/^(nhap|chua chot|cho duyet|du kien)$/.test(norm(c.status)))flags.push('Bản chi phí đang nháp/chờ duyệt.');
  // Empty source at rollout: only an explicitly marked actual type qualifies as actual cost.
  const actual=/^(thuc te|chi phi thuc te|gia thanh thuc te)$/.test(norm(c.type));
  if(!actual)flags.push('Chưa xác nhận loại bản ghi là chi phí thực tế.');
  const ready=flags.length===0&&computed!==null;
  out.push({code,state:ready?'reconciled':'review',recordCount:records.length,record:c,calculatedProfit:ready?computed:null,margin:ready&&c.revenue>0?computed/c.revenue*100:null,flags});
 }
 return {records:list.length,byOrder:out};
}
function summarizeOperations(raw,sourceRanges,readAt,method){
 if(!Array.isArray(raw)||raw.length!==OPS_SPECS.length||sourceRanges.length!==OPS_SPECS.length)throw opsErr('Thiếu vùng ERP.');
 const day=opToday(readAt);
 const tables=OPS_SPECS.map((s,i)=>opProjection(s,raw[i]?.values,sourceRanges[i].lastRow));
 const orders=tables[0].filter(({r})=>opId(r[0])&&opText(r[11])).map(({r,row})=>{
  const ordered=opNonnegative(r[17]),delivered=opNonnegative(r[18]),closed=opClosed(r),due=opDate(r[6]);return {row,code:opId(r[0]),product:opText(r[11]),material:opText(r[13],80),start:opDate(r[4]),due,erpRemaining:opNonnegative(r[7]),erpLate:opNonnegative(r[8]),erpWarning:opText(r[9],80),ordered,delivered,remaining:ordered!==null&&delivered!==null?Math.max(0,ordered-delivered):null,expectedRevenue:opNonnegative(r[21]),actualRevenue:opNonnegative(r[22]),status:opText(r[27]||r[26],80),closed,risk:opRisk(r,day),workdays:opWorkdays(day,due),unpaidDeposit:norm(r[27]||r[26])==='chua coc'};
 });
 const ignoredOrders=tables[0].filter(({r})=>opText(r[0])&&(!opId(r[0])||!opText(r[11]))).length;
 const om=opGroupBy(orders,o=>o.code);
 const plans=tables[1].filter(({r})=>opId(r[0])).map(({r,row})=>{
  const code=opId(r[0]),matched=om.get(code)||[],o=matched.length===1?matched[0]:null;return {row,code,product:opText(r[3]),ordered:opNonnegative(r[6]),requested:opNonnegative(r[7]),status:opText(r[8],80),match:matched.length>1?'duplicate':!o?'unmatched':o.closed?'closed':'open',due:o?.due??null,material:o?.material||'',risk:o?.risk??'unknown',unpaidDeposit:o?.unpaidDeposit??false};
 });
 const pm=opGroupBy(plans,p=>p.code);
 for(const p of plans){p.planDuplicate=(pm.get(p.code)?.length||0)>1}
 const gcs=tables[2].filter(({r})=>opId(r[0])).map(({r,row})=>({row,id:opId(r[0]),sample:opText(r[8]||r[3]),qty:opNonnegative(r[4]),receipt:opId(r[5])||null,due:opDate(r[6])}));
 const fabrics=tables[3].filter(({r})=>opId(r[0])).map(({r,row})=>({row,id:opId(r[0]),date:opDate(r[2]),fabric:opText(r[3]),qty:opNonnegative(r[4]),unit:opText(r[5],35)}));
 const stocks=tables[4].filter(({r})=>opText(r[1])).map(({r,row})=>({row,sample:opText(r[1]),available:opNonnegative(r[2]),repair:opNonnegative(r[4])}));
 const cuts=tables[5].filter(({r})=>opId(r[0])).map(({r,row})=>({row,id:opId(r[0]),job:opId(r[3]),qty:opNonnegative(r[4])}));
 const completes=tables[6].filter(({r})=>opId(r[0])).map(({r,row})=>({row,id:opId(r[0]),job:opId(r[1]),action:opText(r[5],80),qty:opNum(r[6]),reversal:opText(r[9],60)}));
 const defects=tables[7].filter(({r})=>opId(r[0])).map(({r,row})=>({row,id:opId(r[0]),job:opId(r[3]),qty:opNonnegative(r[4]),category:opText(r[5],80)}));
 const costs=opCostRows(tables[8],om);
 const missing=orders.filter(o=>!o.closed&&!pm.has(o.code));
 const metrics={uniqueOrders:om.size,orderRows:orders.length,duplicateOrderRows:orders.length-om.size,ignoredOrders,openRows:orders.filter(o=>!o.closed).length,pastDueRows:orders.filter(o=>['erp_late','past_due'].includes(o.risk)).length,nearRows:orders.filter(o=>o.risk==='near').length,unknownDueRows:orders.filter(o=>o.risk==='unknown').length,erpLateRows:orders.filter(o=>!o.closed&&o.erpLate>0).length,planRows:plans.length,unmatchedPlans:plans.filter(p=>p.match==='unmatched').length,closedPlans:plans.filter(p=>p.match==='closed').length,duplicatePlans:plans.filter(p=>p.planDuplicate).length,openWithoutPlan:missing.length,gcsJobs:gcs.length,fabricReceipts:fabrics.length,stockRows:stocks.length,cutRows:cuts.length,completionRows:completes.length,defectRows:defects.length,costRecords:costs.records,costOrders:costs.byOrder.length,reconciledCosts:costs.byOrder.filter(c=>c.state==='reconciled').length};
 return {source:ERP_NAME,sourceUrl:'https://docs.google.com/spreadsheets/d/'+ERP_ID+'/edit',readAt:new Date(readAt).toISOString(),asOfDate:day,method,readOnly:true,ranges:sourceRanges.map(r=>({tab:r.sheet_name,range:r.range,clipped:!!r.clipped})),metrics,orders,plans,gcs,fabrics,stocks,cuts,completes,defects,costs,notes:['Hạn so với ngày đọc theo giờ Việt Nam; bỏ Chủ nhật khi đếm ngày làm việc còn lại. Hạn đã qua chỉ là dấu hiệu cần xác minh, không khẳng định trễ thực tế.','SL yêu cầu từ Lệnh sản xuất, chưa phải số sản xuất thực tế. Chênh lệch, dòng không khớp và mã trùng không tự sửa.','GCS_NhanVai là phiếu nhận, GCS_TonKho là tồn thành phẩm; không suy ra tồn vải hoặc phụ liệu từ số nhận. Không cộng khác đơn vị.','Lợi nhuận đối chiếu chỉ khi đủ 9 khoản mục, tổng chi phí và doanh thu trước VAT khớp cột W, phiên bản duy nhất và loại bản ghi thực tế. Các khoản chưa ghi không coi bằng 0.']};
}
async function readOperations(binding){
 if(!binding?.invoke)throw opsErr('Kết nối Google Sheets chưa khả dụng trong phiên này.','binding_unavailable');
 let meta=unpackResult(await binding.invoke(DRIVE_CONNECTOR,'get_spreadsheet_metadata',{spreadsheet_id:ERP_ID}));
 const ranges=opSourceRanges(meta);
 const raw=unpackResult(await binding.invoke(DRIVE_CONNECTOR,'get_spreadsheet_ranges',{spreadsheet_id:ERP_ID,ranges:ranges.map(({sheet_name,range})=>({sheet_name,range})),value_render_option:'UNFORMATTED_VALUE'}));
 return summarizeOperations(raw.valueRanges,ranges,isoNow(),'live_connector');
}
async function opsLatest(db){const row=await db.prepare("SELECT data_json FROM operations_snapshot WHERE id='latest'").bind().first();if(!row)return null;try{return JSON.parse(row.data_json)}catch{throw opsErr('Kho báo cáo không đọc được.','storage_error')}}
async function opsSave(db,data){
 const body=JSON.stringify(data);if(body.length>950000)throw opsErr('Báo cáo quá lớn để lưu; hãy thu hẹp phạm vi qua quản trị.','invalid_request');
 await db.prepare("INSERT INTO operations_snapshot(id,read_at,data_json) VALUES('latest',?,?) ON CONFLICT(id) DO UPDATE SET read_at=excluded.read_at,data_json=excluded.data_json WHERE excluded.read_at>=operations_snapshot.read_at").bind(data.readAt,body).run();
 const saved=await opsLatest(db);if(!saved)throw opsErr('Không xác nhận được lưu báo cáo.','storage_error');return saved;
}
// Native ChatGPT can also save a verified reading, using a positional projection without private customer information.
function opsImport(a){
 if(!a||Object.keys(a).some(k=>!['sourceReadAt','sheets'].includes(k))||!Array.isArray(a.sheets)||a.sheets.length!==OPS_SPECS.length)fail('Thiếu vùng dữ liệu đã đọc.');
 const t=Date.parse(a.sourceReadAt);if(!Number.isFinite(t)||t>Date.now()+5*60e3||t<Date.now()-24*3600e3)fail('Thời điểm nguồn phải trong 24 giờ.');
 const ranges=[],raw=[];
 for(let i=0;i<OPS_SPECS.length;i++){
  const spec=OPS_SPECS[i],s=a.sheets[i],max=s?.lastRow;
  if(s?.tab!==spec.tab||!Number.isInteger(max)||max<spec.start||max>OPS_CAP||typeof s.clipped!=='boolean'||!Array.isArray(s.rows)||s.rows.length>max-spec.start+1)fail('Sai vùng đọc: '+spec.tab);
  const allowed=new Set(Object.keys(spec.cols).map(Number));
  for(const row of s.rows){if(!Array.isArray(row)||row.length>spec.width||row.some((v,j)=>!(v===null||typeof v==='number'||typeof v==='string')||typeof v==='string'&&v.length>180||!allowed.has(j)&&v!==null&&v!==''))fail('Chỉ gửi các cột nghiệp vụ đã định nghĩa, không gửi dữ liệu khách hàng.');}
  ranges.push({sheet_name:spec.tab,range:'A'+spec.start+':'+spec.end+max,lastRow:max,clipped:s.clipped});raw.push({values:s.rows});
 }
 try{return summarizeOperations(raw,ranges,new Date(t).toISOString(),'chatgpt_verified_read')}catch(e){fail(e.message)}
}
const OPERATIONS_TOOLS=[
 {name:'get_operations_snapshot',description:'Đọc bản điều hành sản xuất, vật tư, giá thành V8 đã lưu; dữ liệu theo readAt, không phải live nếu chưa làm mới. Không trả thông tin khách hàng.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'save_operations_snapshot',description:'Lưu bản đọc thật ERP copy vào kho riêng Office V8. Đọc đúng 9 sheet và thứ tự: Đơn hàng chi tiết A4:AH..., Lệnh sản xuất A4:I..., GCS_LenhSanXuat A1:L..., GCS_NhanVai A1:J..., GCS_TonKho A1:E..., GCS_CatHang A1:H..., GCS_HoanThanh A1:M..., GCS_HangLoi A1:I..., Arden_ChiPhi A1:Z...; tối đa dòng 1000. Bắt buộc giữ vị trí cột/header và dòng; chỉ cho cột zero-based theo thứ tự: 0,4,6,7,8,9,11,13,17,18,21,22,26,27 / 0,3,6,7,8 / 0,3,4,5,6,8 / 0,2,3,4,5 / 1,2,4 / 0,3,4 / 0,1,5,6,9 / 0,3,4,5 / 0,2,4,5,6,8,9,10,11,12,13,14,15,16,17,18,19,20,21,23. Các cột khác để null, không lưu tên khách, liên hệ, ghi chú. Dữ liệu lấy UNFORMATTED_VALUE. Không sửa ERP hoặc tạo dữ liệu giả.',inputSchema:{type:'object',properties:{sourceReadAt:{type:'string'},sheets:{type:'array',items:{type:'object',properties:{tab:{type:'string'},lastRow:{type:'integer'},clipped:{type:'boolean'},rows:{type:'array',items:{type:'array',items:{type:['string','number','null']}}}},required:['tab','lastRow','clipped','rows'],additionalProperties:false}}},required:['sourceReadAt','sheets'],additionalProperties:false}}
];
async function handleOperationsTool(db,name,a,owner){
 if(name==='get_operations_snapshot'){if(Object.keys(a).length)fail('Không nhận tham số.');return {snapshot:await opsLatest(db)};}
 if(name==='save_operations_snapshot'){const saved=await opsSave(db,opsImport(a));let monitor;try{const w=await watchRun(db,owner,saved,'chatgpt_import');monitor={status:'success',checkedAt:w.checkedAt,sourceReadAt:w.sourceReadAt,alertGroups:w.report.alerts.length,drafts:w.report.alerts.filter(x=>x.jobId).length}}catch(e){monitor={status:'error',message:e.http?e.message:'Đã lưu ERP nhưng chưa xác nhận lượt giám sát.'}}return {saved:{readAt:saved.readAt,method:saved.method,metrics:saved.metrics},monitor};}
 return null;
}
async function handleOperations(request,env,url,binding){
 if(!request.headers.get('oai-authenticated-user-id'))return json({status:'reauthentication_required',error:'Cần đăng nhập để đọc ERP.'},401);
 try{
  const db=requireDB(env);
  if(request.method==='GET'&&url.pathname==='/api/operations')return json({status:'success',snapshot:await opsLatest(db)});
  if(request.method!=='POST'||url.pathname!=='/api/operations/live')return json({status:'invalid_request',error:'Chỉ hỗ trợ đọc.'},405);
  if(request.headers.get('origin')!==url.origin)return json({status:'invalid_request',error:'Nguồn yêu cầu không hợp lệ.'},403);
  const body=await request.text();if(body.length>100||body.trim()!=='{"action":"refresh"}')return json({status:'invalid_request',error:'Chỉ đọc vùng ERP cố định.'},400);
  const data=await readOperations(binding),saved=await opsSave(db,data);let monitor;try{const w=await watchRun(db,request.headers.get('oai-authenticated-user-id'),saved,'manual_live');monitor={status:'success',checkedAt:w.checkedAt}}catch{monitor={status:'error'}}return json({status:'success',snapshot:saved,monitor});
 }catch(e){const s=e.status||'storage_error';return json({status:s,error:e.status?e.message:'Chưa xác nhận dữ liệu hoặc kho lưu trữ.',...(s==='reauthentication_required'?{connect:'/signin-with-chatgpt?return_to=%2F%23operations'}:{})},s==='reauthentication_required'?401:503)}
}
