// V9 owner-controlled internal records. Never invokes an external write.
const LED_KINDS=['material','progress','cost'];
const LED_UNITS=['m','kg','cái','bộ','cuộn'];
const LED_MOVES=['opening','in','out'];
const LED_STAGES=['cut','sewing','finish','defect'];
const LED_UUID=/^LED-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ledText=(v,max=180)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,max):'';
const ledCode=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$/.test(v.trim())?v.trim().toUpperCase():'';
const ledNumber=(v,min,max,scale=1)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&Math.abs(v*scale-Math.round(v*scale))<1e-6?Math.round(v*scale):null;
const ledCurrent=s=>s&&Date.now()-Date.parse(s.readAt)<=24*3600e3&&Number.isFinite(Date.parse(s.readAt));
function ledDay(v){if(typeof v!=='string'||opDate(v)!==v||v<'2020-01-01'||v>todayVN())fail('Ngày ghi nhận không hợp lệ hoặc ở tương lai.');return v;}
function ledKeys(obj,allowed){if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).some(k=>!allowed.includes(k)))fail('Trường dữ liệu không hợp lệ.');}
function ledOrder(snapshot,code,requireFresh=true){
 if(!snapshot)fail('Chưa có bản đọc ERP V8. Vào Vận hành xưởng và bấm Đọc ERP thực tế.',409);
 if(requireFresh&&!ledCurrent(snapshot))fail('Bản đọc ERP quá 24 giờ. Làm mới trước khi ghi nhận hoặc duyệt.',409);
 const match=snapshot.orders.filter(o=>o.code===code);if(match.length!==1)fail('Mã đơn không có hoặc bị trùng trong ERP đã đọc.',409);return match[0];
}
function ledRef(snapshot,o){return {readAt:snapshot.readAt,row:o.row,code:o.code,product:o.product,ordered:o.ordered,delivered:o.delivered,expectedRevenue:o.expectedRevenue,actualRevenue:o.actualRevenue,closed:o.closed}}
function ledSameRef(a,b){return a&&b&&a.code===b.code&&a.row===b.row&&a.delivered===b.delivered&&a.actualRevenue===b.actualRevenue&&a.ordered===b.ordered&&a.expectedRevenue===b.expectedRevenue}
function ledRow(r){if(!r)return null;let payload;try{payload=JSON.parse(r.payload_json)}catch{fail('Không đọc được nội dung sổ.',503)}return {id:r.id,kind:r.kind,state:r.state,day:r.day,orderCode:r.order_code,materialCode:r.material_code,materialName:r.material_name,unit:r.unit,movement:r.movement,qty:r.qty_milli/1000,stage:r.stage,team:r.team,total:r.total,finalized:r.finalized===1,snapshotAt:r.snapshot_at,payload,createdAt:r.created_at,updatedAt:r.updated_at,approvedAt:r.approved_at,voidedAt:r.voided_at,voidReason:r.void_reason,revision:r.revision};}
async function ledGet(db,owner,id){return ledRow(await db.prepare('SELECT * FROM ops_ledger WHERE owner=? AND id=?').bind(owner,id).first());}
async function ledDraft(db,owner,b){
 ledKeys(b,['id','kind','day','note','orderCode','materialCode','materialName','unit','movement','qty','stage','team','hours','parts','finalized']);
 if(!LED_UUID.test(b.id||'')||!LED_KINDS.includes(b.kind))fail('Mã bản ghi hoặc loại không hợp lệ.');
 const day=ledDay(b.day),note=ledText(b.note,240);if(b.note!=null&&(typeof b.note!=='string'||b.note.length>240))fail('Tham chiếu tối đa 240 ký tự.');
 let orderCode='',materialCode='',materialName='',unit='',movement='',qtyMilli=0,stage='',team='',total=0,finalized=0,snapshotAt=null,payload={note};
 if(b.kind==='material'){
  ledKeys(b,['id','kind','day','note','orderCode','materialCode','materialName','unit','movement','qty']);
  materialCode=ledCode(b.materialCode);materialName=ledText(b.materialName,100);unit=b.unit;movement=b.movement;
  qtyMilli=ledNumber(b.qty,movement==='opening'?0:0.001,1000000,1000);
  if(!materialCode||!materialName||!LED_UNITS.includes(unit)||!LED_MOVES.includes(movement)||qtyMilli===null)fail('Mã/tên vật tư, đơn vị, loại phiếu hoặc lượng không hợp lệ (tối đa 3 chữ số thập phân).');
  if(movement==='out'){orderCode=ledCode(b.orderCode);if(!orderCode)fail('Phiếu xuất cần mã đơn ERP.');const s=await opsLatest(db),o=ledOrder(s,orderCode);if(o.closed)fail('Đơn đã giao/hoàn tất; không tự xuất thêm vào đơn này.',409);snapshotAt=s.readAt;payload.erp=ledRef(s,o);}
  else if(b.orderCode)fail('Tồn đầu và nhập vật tư không gắn mã đơn trong V9.');
 }else if(b.kind==='progress'){
  ledKeys(b,['id','kind','day','note','orderCode','stage','team','qty','hours']);
  orderCode=ledCode(b.orderCode);stage=b.stage;team=ledText(b.team,70);const qty=ledNumber(b.qty,1,1000000);
  if(!orderCode||!LED_STAGES.includes(stage)||!team||qty===null)fail('Cần mã đơn, công đoạn, tổ và SL nguyên dương.');
  const hours=b.hours===null||b.hours===undefined?null:ledNumber(b.hours,0.01,24,100);
  if(b.hours!=null&&hours===null)fail('Giờ làm ghi nhận phải từ 0,01 đến 24 giờ.');
  qtyMilli=qty*1000;const s=await opsLatest(db),o=ledOrder(s,orderCode);snapshotAt=s.readAt;payload={note,erp:ledRef(s,o),hours:hours===null?null:hours/100};
 }else{
  ledKeys(b,['id','kind','day','note','orderCode','parts','finalized']);orderCode=ledCode(b.orderCode);
  if(!orderCode||typeof b.finalized!=='boolean'||!Array.isArray(b.parts)||b.parts.length!==9)fail('Cần mã đơn và đủ chín khoản chi phí.');
  const parts=b.parts.map(v=>ledNumber(v,0,1000000000000));if(parts.some(v=>v===null))fail('Mỗi khoản chi phí phải là số nguyên VND không âm. Khoản chưa phát sinh nhập 0.');
  total=parts.reduce((a,b)=>a+b,0);const s=await opsLatest(db),o=ledOrder(s,orderCode);
  finalized=b.finalized?1:0;if(finalized&&(!(o.actualRevenue>=0)||o.actualRevenue===null||!(o.delivered>0)||!o.closed||total<=0))fail('Chỉ chốt đủ chi phí khi đơn đã giao/hoàn tất, có SL giao, doanh thu W và tổng chi phí dương.',409);
  snapshotAt=s.readAt;payload={note,erp:ledRef(s,o),parts};
 }
 const payloadJson=JSON.stringify(payload),now=isoNow();
 // Idempotent retries use the exact same client-generated id.
 const existing=await ledGet(db,owner,b.id);
 if(existing){
  const same=existing.kind===b.kind&&existing.day===day&&existing.orderCode===orderCode&&existing.materialCode===materialCode&&existing.materialName===materialName&&existing.unit===unit&&existing.movement===movement&&existing.qty===qtyMilli/1000&&existing.stage===stage&&existing.team===team&&existing.total===total&&existing.finalized===Boolean(finalized)&&JSON.stringify(existing.payload)===payloadJson;
  if(!same)fail('Mã bản ghi đã sử dụng; làm mới danh sách.',409);return existing;
 }
 const result=await db.prepare("INSERT OR IGNORE INTO ops_ledger(id,owner,kind,state,day,order_code,material_code,material_name,unit,movement,qty_milli,stage,team,total,finalized,snapshot_at,payload_json,created_at,updated_at) VALUES(?,?,?,'draft',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(b.id,owner,b.kind,day,orderCode,materialCode,materialName,unit,movement,qtyMilli,stage,team,total,finalized,snapshotAt,payloadJson,now,now).run();
 if(!(result.meta?.changes??result.changes))fail('Mã bản ghi đã được sử dụng.',409);
 return ledGet(db,owner,b.id);
}
const LED_BALANCE_SQL="COALESCE((SELECT SUM(CASE movement WHEN 'out' THEN -qty_milli ELSE qty_milli END) FROM ops_ledger x WHERE x.owner=ops_ledger.owner AND x.kind='material' AND x.state='approved' AND x.material_code=ops_ledger.material_code),0)";
async function ledDecision(db,owner,b){
 ledKeys(b,['id','action','revision','reason']);if(!LED_UUID.test(b.id||'')||!['approve','void'].includes(b.action)||!Number.isInteger(b.revision)||b.revision<0)fail('Yêu cầu duyệt/hủy không hợp lệ.');
 const r=await ledGet(db,owner,b.id);if(!r)fail('Không tìm thấy bản ghi.',404);
 if(r.revision!==b.revision)fail('Bản ghi đã thay đổi. Làm mới trước khi thao tác.',409);
 let cond=[],args=[],now=isoNow(),q,reason=null;
 if(b.action==='approve'){
  if(r.state!=='draft')fail('Chỉ duyệt bản nháp.',409);
  if(r.orderCode){const s=await opsLatest(db),o=ledOrder(s,r.orderCode);const ref=ledRef(s,o);
   if(r.kind==='cost'&&!ledSameRef(r.payload.erp,ref))fail('SL/tiền ERP đã thay đổi. Hủy nháp và lập bản mới từ ERP hiện tại.',409);
   if(r.kind==='material'&&o.closed)fail('Đơn đã giao/hoàn tất; rà soát phiếu xuất.',409);
   if(r.kind==='cost'&&r.finalized&&(!o.closed||o.actualRevenue===null||!(o.delivered>0)))fail('Đơn chưa đủ điều kiện chốt.',409);
   cond.push("EXISTS (SELECT 1 FROM operations_snapshot WHERE id='latest' AND read_at=?)");args.push(s.readAt);
  }
  if(r.kind==='material'){
   if(r.movement==='opening')cond.push("NOT EXISTS (SELECT 1 FROM ops_ledger x WHERE x.owner=ops_ledger.owner AND x.kind='material' AND x.state='approved' AND x.material_code=ops_ledger.material_code)");
   else{
    cond.push("EXISTS (SELECT 1 FROM ops_ledger x WHERE x.owner=ops_ledger.owner AND x.kind='material' AND x.state='approved' AND x.movement='opening' AND x.material_code=ops_ledger.material_code AND x.unit=ops_ledger.unit AND x.material_name=ops_ledger.material_name)");
    if(r.movement==='out')cond.push(LED_BALANCE_SQL+'>=qty_milli');
   }
  }
  if(r.kind==='cost')cond.push("NOT EXISTS (SELECT 1 FROM ops_ledger x WHERE x.owner=ops_ledger.owner AND x.kind='cost' AND x.state='approved' AND x.order_code=ops_ledger.order_code)");
  q="UPDATE ops_ledger SET state='approved',approved_at=?,updated_at=?,revision=revision+1 WHERE owner=? AND id=? AND state='draft' AND revision=?"+cond.map(s=>' AND '+s).join('');
 }else{
  if(!['draft','approved'].includes(r.state))fail('Bản ghi đã hủy.',409);reason=ledText(b.reason,240);
  if(typeof b.reason!=='string'||b.reason.length>240||reason.length<5)fail('Cần lý do hủy ít nhất 5 ký tự, tối đa 240 ký tự.');
  if(r.state==='approved'&&r.kind==='material'){
   if(r.movement==='opening')cond.push("NOT EXISTS (SELECT 1 FROM ops_ledger x WHERE x.owner=ops_ledger.owner AND x.kind='material' AND x.state='approved' AND x.material_code=ops_ledger.material_code AND x.id<>ops_ledger.id)");
   if(r.movement==='in')cond.push(LED_BALANCE_SQL+'>=qty_milli');
  }
  q="UPDATE ops_ledger SET state='voided',voided_at=?,updated_at=?,void_reason=?,revision=revision+1 WHERE owner=? AND id=? AND state=? AND revision=?"+cond.map(s=>' AND '+s).join('');
 }
 let result;
 try{result=await db.prepare(q).bind(...(b.action==='approve'?[now,now,owner,b.id,b.revision,...args]:[now,now,reason,owner,b.id,r.state,b.revision,...args])).run()}catch(e){if(/unique/i.test(String(e.message)))fail('Đã có bản được duyệt cùng mã. Kiểm tra lại.',409);throw e}
 if(!(result.meta?.changes??result.changes))fail(b.action==='approve'?'Không thể duyệt: bản ghi đã thay đổi, chưa có tồn đầu đúng tên/đơn vị, thiếu tồn, hoặc đã có bản chi phí được duyệt.':'Không thể hủy: bản ghi đã đổi hoặc sẽ làm tồn kho âm/mất tồn đầu đang có giao dịch.',409);
 return ledGet(db,owner,b.id);
}
async function ledCounts(db,owner){
 const out={material:{draft:0,approved:0,voided:0},progress:{draft:0,approved:0,voided:0},cost:{draft:0,approved:0,voided:0}};
 const rs=await db.prepare('SELECT kind,state,COUNT(*) AS n FROM ops_ledger WHERE owner=? GROUP BY kind,state').bind(owner).all();
 for(const r of rs.results||[])if(out[r.kind]&&Object.hasOwn(out[r.kind],r.state))out[r.kind][r.state]=Number(r.n);
 return out;
}
function ledCostView(r,snapshot){
 const ref=r.payload.erp,arr=snapshot?.orders.filter(o=>o.code===r.orderCode)||[],o=arr.length===1?arr[0]:null,match=o&&ledSameRef(ref,ledRef(snapshot,o)),current=ledCurrent(snapshot);
 let state=!r.finalized?'provisional':!current?'stale':!match?'changed':'matched';
 if(state==='matched'&&(!(ref.delivered>0)||ref.actualRevenue===null||!o.closed))state='changed';
 const profit=state==='matched'?ref.actualRevenue-r.total:null;
 return {...r,costState:state,profit,margin:profit!==null&&ref.actualRevenue>0?profit/ref.actualRevenue*100:null,unitCost:profit!==null?r.total/ref.delivered:null,currentRef:o?ledRef(snapshot,o):null};
}
async function ledgerRead(db,owner,day){
 const snapshot=await opsLatest(db),stats=await ledCounts(db,owner);
 const [bal,rows,costs,progress,team]=await Promise.all([
 db.prepare("SELECT material_code AS code,material_name AS name,unit,SUM(CASE movement WHEN 'out' THEN -qty_milli ELSE qty_milli END) AS balance,SUM(CASE WHEN movement='opening' THEN qty_milli ELSE 0 END) AS opening,SUM(CASE WHEN movement='in' THEN qty_milli ELSE 0 END) AS received,SUM(CASE WHEN movement='out' THEN qty_milli ELSE 0 END) AS issued FROM ops_ledger WHERE owner=? AND kind='material' AND state='approved' GROUP BY material_code,material_name,unit ORDER BY material_code LIMIT 1000").bind(owner).all(),
 db.prepare("SELECT * FROM ops_ledger WHERE owner=? ORDER BY CASE state WHEN 'draft' THEN 0 ELSE 1 END,updated_at DESC LIMIT 250").bind(owner).all(),
 db.prepare("SELECT * FROM ops_ledger WHERE owner=? AND kind='cost' AND state='approved' ORDER BY order_code LIMIT 1000").bind(owner).all(),
 db.prepare("SELECT stage,COUNT(*) AS records,SUM(qty_milli) AS qty FROM ops_ledger WHERE owner=? AND kind='progress' AND state='approved' AND day=? GROUP BY stage").bind(owner,day).all(),
 db.prepare("SELECT team,stage,COUNT(*) AS records,SUM(qty_milli) AS qty FROM ops_ledger WHERE owner=? AND kind='progress' AND state='approved' AND day=? GROUP BY team,stage ORDER BY team,stage LIMIT 250").bind(owner,day).all()
 ]);
 const materialBalances=(bal.results||[]).map(x=>({...x,balance:x.balance/1000,opening:x.opening/1000,received:x.received/1000,issued:x.issued/1000}));
 const costRows=(costs.results||[]).map(r=>ledCostView(ledRow(r),snapshot));
 const progressByStage=(progress.results||[]).map(r=>({...r,qty:r.qty/1000})),teamByStage=(team.results||[]).map(r=>({...r,qty:r.qty/1000}));
 const orders=(snapshot?.orders||[]).filter((o,i,all)=>all.filter(r=>r.code===o.code).length===1).map(o=>({code:o.code,product:o.product,closed:o.closed,ordered:o.ordered,delivered:o.delivered,actualRevenue:o.actualRevenue,expectedRevenue:o.expectedRevenue}));
 return {source:snapshot?{readAt:snapshot.readAt,method:snapshot.method,fresh:ledCurrent(snapshot),metrics:snapshot.metrics}:null,orders,stats,materialBalances,records:(rows.results||[]).map(ledRow),costRows,progressByStage,teamByStage,day,scope:'owner_internal_only',readOnlyERP:true,limits:{records:250,materialBalances:1000,costRows:1000,teamByStage:250}};
}
async function ledgerBrief(db,owner){
 const s=await opsLatest(db),counts=owner?await ledCounts(db,owner):null;
 return {operations:s?{readAt:s.readAt,method:s.method,metrics:s.metrics,fresh:ledCurrent(s)}:null,ledger:counts,readOnlyERP:true};
}
const LEDGER_TOOLS=[{name:'get_ledger_overview',description:'Đọc tổng hợp sổ V9 nội bộ đã duyệt: tồn vật tư từng mã/đơn vị, tiến độ ngày và bản chi phí đã duyệt. Không tạo, duyệt, hủy hay sửa ERP. Tồn là sổ Office riêng; lợi nhuận chỉ đối chiếu khi dữ liệu ERP còn mới và khớp.',inputSchema:{type:'object',properties:{day:{type:'string',description:'YYYY-MM-DD theo giờ Việt Nam; bỏ trống dùng hôm nay'}},additionalProperties:false}}];
async function handleLedgerTool(db,owner,a){
 ledKeys(a,['day']);const day=a.day?ledDay(a.day):todayVN(),data=await ledgerRead(db,owner,day);
 return {source:data.source,stats:data.stats,materialBalances:data.materialBalances,costs:data.costRows.map(r=>({orderCode:r.orderCode,total:r.total,finalized:r.finalized,state:r.costState,profit:r.profit,margin:r.margin,readAt:r.snapshotAt})),progressByStage:data.progressByStage,teamByStage:data.teamByStage,day,limits:data.limits,readOnlyERP:true};
}
async function handleLedger(request,env,url){
 const owner=request.headers.get('oai-authenticated-user-id');if(!owner)return json({status:'reauthentication_required',error:'Cần đăng nhập để xem sổ nội bộ.'},401);
 try{
  const db=requireDB(env);
  if(request.method==='GET'&&url.pathname==='/api/ledger'){const day=url.searchParams.get('day')?ledDay(url.searchParams.get('day')):todayVN();return json({status:'success',data:await ledgerRead(db,owner,day)});}
  if(request.method!=='POST'||!['/api/ledger/draft','/api/ledger/decision'].includes(url.pathname))fail('Thao tác không được hỗ trợ.',405);
  if(request.headers.get('origin')!==url.origin)fail('Nguồn yêu cầu không hợp lệ.',403);
  let b;try{const raw=await request.text();if(raw.length>10000)throw Error();b=JSON.parse(raw)}catch{fail('Dữ liệu yêu cầu không hợp lệ.');}
  const record=url.pathname.endsWith('/draft')?await ledDraft(db,owner,b):await ledDecision(db,owner,b);
  return json({status:'success',record});
 }catch(e){return json({status:'error',error:e.http?e.message:'Không xác nhận được dữ liệu sổ. Vui lòng thử lại.'},e.http||503)}
}
