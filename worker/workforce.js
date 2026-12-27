// V11 strictly owner-scoped personnel, verified time and approved labor cost ledger.
// No external writes, tax/payroll/payment, biometric collection, or employment decisions.
const HR_STAGES=['cut','sewing','iron','finish','qc','packing','other'];
const HR_UUID=/^HR-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HR_MONTH=/^20\d{2}-(0[1-9]|1[0-2])$/;
const hrCode=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,29}$/.test(v.trim())?v.trim().toUpperCase():'';
const hrName=(v,max=100)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f]/.test(v)?v.trim():'';
const hrInteger=(v,min,max)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max?v:null;
const hrChanges=r=>Number(r.meta?.changes??r.changes??0);
const hrMonth=v=>{if(typeof v!=='string'||!HR_MONTH.test(v)||v<'2020-01'||v>todayVN().slice(0,7))fail('Tháng báo cáo không hợp lệ.');return v;};
function hrTimes(day,start,end,overnight,breakMinutes,now=Date.now()){
 if(typeof start!=='string'||typeof end!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||typeof overnight!=='boolean'||hrInteger(breakMinutes,0,720)===null)fail('Giờ vào/ra và thời gian nghỉ không hợp lệ.');
 const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),gross=minutes(end)-minutes(start)+(overnight?1440:0);
 if(gross<=0||gross>1440||breakMinutes>=gross)fail('Ca phải có thời lượng dương, tối đa 24 giờ; nghỉ nhỏ hơn thời lượng ca.');
 if(Date.parse(day+'T'+start+':00+07:00')+gross*60000>now+60000)fail('Giờ ra chưa xảy ra; chỉ ghi chấm công thực tế.');
 return gross-breakMinutes;
}
function hrWage(basis,qty,minutes,rate){if(basis==='piece')return qty*rate;if(basis==='hour')return Math.round(minutes*rate/60);return null;}
const hrTeamRow=r=>r?{code:r.code,name:r.name,active:r.active===1,revision:r.revision,updatedAt:r.updated_at}:null;
const hrStaffRow=r=>r?{code:r.code,name:r.name,teamCode:r.team_code,active:r.active===1,revision:r.revision,updatedAt:r.updated_at}:null;
const hrRecordRow=r=>r?{id:r.id,kind:r.kind,state:r.state,day:r.day,staffCode:r.staff_code,staffName:r.staff_name,teamCode:r.team_code,teamName:r.team_name,orderCode:r.order_code,stage:r.stage,basis:r.basis,qty:r.qty,minutes:r.minutes,rate:r.rate,wage:r.wage,attendanceId:r.attendance_id,payload:JSON.parse(r.payload_json),createdAt:r.created_at,updatedAt:r.updated_at,approvedAt:r.approved_at,voidedAt:r.voided_at,voidReason:r.void_reason,revision:r.revision}:null;
async function hrTeam(db,owner,code){return hrTeamRow(await db.prepare('SELECT * FROM hr_teams WHERE owner=? AND code=?').bind(owner,code).first());}
async function hrStaff(db,owner,code){return hrStaffRow(await db.prepare('SELECT * FROM hr_staff WHERE owner=? AND code=?').bind(owner,code).first());}
async function hrRecord(db,owner,id){return hrRecordRow(await db.prepare('SELECT * FROM hr_records WHERE owner=? AND id=?').bind(owner,id).first());}
async function hrSaveMaster(db,owner,b,kind){
 const team=kind==='team';ledKeys(b,team?['code','name','active','revision']:['code','name','teamCode','active','revision']);
 const code=hrCode(b.code),name=hrName(b.name),active=b.active,rev=b.revision;
 if(!code||!name||typeof active!=='boolean'||(rev!==null&&hrInteger(rev,0,1000000000)===null))fail('Mã, tên, trạng thái hoặc phiên bản không hợp lệ.');
 const target=team?'hr_teams':'hr_staff',get=team?hrTeam:hrStaff,old=await get(db,owner,code),now=isoNow();
 let teamCode=null;
 if(!team){teamCode=hrCode(b.teamCode);const t=await hrTeam(db,owner,teamCode);if(!t||active&&!t.active)fail('Cần chọn chuyền đang hoạt động cho nhân sự hoạt động.',409);}
 if(rev===null){
  if(old)fail('Mã đã tồn tại; chọn chỉnh sửa.',409);
  const r=team?await db.prepare('INSERT OR IGNORE INTO hr_teams(owner,code,name,active,created_at,updated_at) VALUES(?,?,?,?,?,?)').bind(owner,code,name,+active,now,now).run():await db.prepare('INSERT OR IGNORE INTO hr_staff(owner,code,name,team_code,active,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM hr_teams WHERE owner=? AND code=? AND (active=1 OR ?=0))').bind(owner,code,name,teamCode,+active,now,now,owner,teamCode,+active).run();
  if(!hrChanges(r))fail('Chưa lưu được mã mới; làm mới dữ liệu.',409);
 }else{
  if(!old||old.revision!==rev)fail('Bản ghi thay đổi; làm mới trước khi sửa.',409);
  const r=team?await db.prepare('UPDATE hr_teams SET name=?,active=?,revision=revision+1,updated_at=? WHERE owner=? AND code=? AND revision=? AND (?=1 OR NOT EXISTS (SELECT 1 FROM hr_staff WHERE owner=? AND team_code=? AND active=1))').bind(name,+active,now,owner,code,rev,+active,owner,code).run():await db.prepare('UPDATE hr_staff SET name=?,team_code=?,active=?,revision=revision+1,updated_at=? WHERE owner=? AND code=? AND revision=? AND EXISTS (SELECT 1 FROM hr_teams WHERE owner=? AND code=? AND (active=1 OR ?=0))').bind(name,teamCode,+active,now,owner,code,rev,owner,teamCode,+active).run();
  if(!hrChanges(r))fail('Không lưu được: phiên bản thay đổi hoặc chuyền vẫn có nhân sự hoạt động.',409);
 }
 return get(db,owner,code);
}
async function hrDraft(db,owner,b){
 ledKeys(b,['id','kind','day','staffCode','start','end','overnight','breakMinutes','attendanceId','orderCode','stage','basis','qty','minutes','rate','note']);
 if(!HR_UUID.test(b.id||'')||!['attendance','labor'].includes(b.kind))fail('Mã hoặc loại phiếu không hợp lệ.');
 const day=ledDay(b.day),note=b.note==null?'':b.note;if(typeof note!=='string'||note.length>240)fail('Ghi chú tối đa 240 ký tự.');
 const prior=await hrRecord(db,owner,b.id);
 // Compare canonical input rather than current ERP timestamp; repeating identical submission cannot double pay.
 const input=JSON.stringify(Object.fromEntries(Object.entries(b).filter(([k])=>k!=='id').sort(([a],[z])=>a.localeCompare(z))));
 if(prior){if(prior.payload.input===input)return prior;fail('Mã phiếu đã dùng; làm mới dữ liệu.',409);}
 let staffCode,staffName,teamCode,teamName,orderCode='',stage='',basis='',qty=0,minutes=0,rate=0,wage=0,attendanceId='',payload={note:note.trim(),input};
 if(b.kind==='attendance'){
  ledKeys(b,['id','kind','day','staffCode','start','end','overnight','breakMinutes','note']);
  staffCode=hrCode(b.staffCode);const st=await hrStaff(db,owner,staffCode);
  if(!st?.active)fail('Chọn nhân sự đang hoạt động.',409);const t=await hrTeam(db,owner,st.teamCode);if(!t?.active)fail('Chuyền chưa hoạt động.',409);
  staffName=st.name;teamCode=t.code;teamName=t.name;minutes=hrTimes(day,b.start,b.end,b.overnight,b.breakMinutes);
  const startAt=new Date(day+'T'+b.start+':00+07:00').toISOString(),endAt=new Date(Date.parse(startAt)+(minutes+b.breakMinutes)*60000).toISOString();payload={...payload,start:b.start,end:b.end,overnight:b.overnight,breakMinutes:b.breakMinutes,startAt,endAt};
 }else{
  ledKeys(b,['id','kind','day','attendanceId','orderCode','stage','basis','qty','minutes','rate','note']);
  attendanceId=b.attendanceId;const a=HR_UUID.test(attendanceId||'')?await hrRecord(db,owner,attendanceId):null;
  if(!a||a.kind!=='attendance'||a.state!=='approved'||a.day!==day)fail('Chọn phiếu chấm công đã duyệt đúng ngày.',409);
  staffCode=a.staffCode;staffName=a.staffName;teamCode=a.teamCode;teamName=a.teamName;orderCode=ledCode(b.orderCode);stage=b.stage;basis=b.basis;
  qty=hrInteger(b.qty,basis==='piece'?1:0,1000000);minutes=hrInteger(b.minutes,1,1440);rate=hrInteger(b.rate,1,1000000000);
  if(!orderCode||!HR_STAGES.includes(stage)||!['piece','hour'].includes(basis)||qty===null||minutes===null||rate===null||minutes>a.minutes)fail('Mã đơn, công đoạn, SL, phút làm hoặc đơn giá không hợp lệ.');
  const s=await opsLatest(db),o=ledOrder(s,orderCode);payload.erp={readAt:s.readAt,row:o.row,code:o.code,product:o.product};wage=hrWage(basis,qty,minutes,rate);
  if(!Number.isSafeInteger(wage)||wage>1000000000000||wage<=0)fail('Tiền công phiếu không hợp lệ.');
 }
 const now=isoNow(),r=await db.prepare("INSERT OR IGNORE INTO hr_records(owner,id,kind,state,day,staff_code,staff_name,team_code,team_name,order_code,stage,basis,qty,minutes,rate,wage,attendance_id,payload_json,created_at,updated_at) VALUES(?,?,?,'draft',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(owner,b.id,b.kind,day,staffCode,staffName,teamCode,teamName,orderCode,stage,basis,qty,minutes,rate,wage,attendanceId,JSON.stringify(payload),now,now).run();
 if(!hrChanges(r)){const saved=await hrRecord(db,owner,b.id);if(saved?.payload.input===input)return saved;fail('Chưa xác nhận được phiếu nháp.',409);}
 return hrRecord(db,owner,b.id);
}
async function hrDecision(db,owner,b){
 ledKeys(b,['id','revision','action','reason']);if(!HR_UUID.test(b.id||'')||hrInteger(b.revision,0,1000000000)===null||!['approve','void'].includes(b.action))fail('Quyết định không hợp lệ.');
 const r=await hrRecord(db,owner,b.id);if(!r)fail('Không tìm thấy phiếu.',404);if(r.revision!==b.revision)fail('Phiếu đã thay đổi; làm mới.',409);
 const now=isoNow(),conditions=[],args=[];let q,params,reason=null;
 if(b.action==='approve'){
  if(r.state!=='draft')fail('Chỉ duyệt phiếu nháp.',409);
  if(r.kind==='attendance'){conditions.push("NOT EXISTS (SELECT 1 FROM hr_records a WHERE a.owner=hr_records.owner AND a.kind='attendance' AND a.state='approved' AND a.staff_code=hr_records.staff_code AND (a.day=hr_records.day OR (json_extract(a.payload_json,'$.startAt')<json_extract(hr_records.payload_json,'$.endAt') AND json_extract(a.payload_json,'$.endAt')>json_extract(hr_records.payload_json,'$.startAt'))))");}
  else{
   const snapshot=await opsLatest(db),o=ledOrder(snapshot,r.orderCode);
   if(r.payload.erp.row!==o.row||r.payload.erp.product!==o.product)fail('Mã/dòng/sản phẩm ERP thay đổi; hủy nháp và kiểm tra lại.',409);
   conditions.push("EXISTS (SELECT 1 FROM operations_snapshot WHERE id='latest' AND read_at=?)");args.push(snapshot.readAt);
   conditions.push("EXISTS (SELECT 1 FROM hr_records a WHERE a.owner=hr_records.owner AND a.id=hr_records.attendance_id AND a.kind='attendance' AND a.state='approved' AND a.staff_code=hr_records.staff_code AND a.day=hr_records.day AND a.minutes>=hr_records.minutes+COALESCE((SELECT SUM(l.minutes) FROM hr_records l WHERE l.owner=hr_records.owner AND l.kind='labor' AND l.state='approved' AND l.attendance_id=a.id),0))");
   conditions.push("NOT EXISTS (SELECT 1 FROM hr_records l WHERE l.owner=hr_records.owner AND l.kind='labor' AND l.state='approved' AND l.attendance_id=hr_records.attendance_id AND l.order_code=hr_records.order_code AND l.stage=hr_records.stage)");
  }
  q="UPDATE hr_records SET state='approved',approved_at=?,updated_at=?,revision=revision+1 WHERE owner=? AND id=? AND state='draft' AND revision=?";params=[now,now,owner,r.id,b.revision,...args];
 }else{
  if(!['draft','approved'].includes(r.state))fail('Phiếu đã hủy.',409);reason=hrName(b.reason,240);if(reason.length<5)fail('Cần lý do hủy từ 5 đến 240 ký tự.');
  if(r.kind==='attendance'&&r.state==='approved')conditions.push("NOT EXISTS (SELECT 1 FROM hr_records l WHERE l.owner=hr_records.owner AND l.kind='labor' AND l.state='approved' AND l.attendance_id=hr_records.id)");
  q="UPDATE hr_records SET state='voided',voided_at=?,void_reason=?,updated_at=?,revision=revision+1 WHERE owner=? AND id=? AND state=? AND revision=?";params=[now,reason,now,owner,r.id,r.state,b.revision];
 }
 q+=conditions.map(c=>' AND '+c).join('');
 let result;try{result=await db.prepare(q).bind(...params).run()}catch(e){if(/unique/i.test(String(e.message)))fail('Đã có phiếu duyệt trùng ca/mã đơn/công đoạn. Kiểm tra lại.',409);throw e;}
 if(!hrChanges(result))fail(b.action==='approve'?'Không thể duyệt: trùng ca/công đoạn, thiếu giờ chấm công đã duyệt, vượt phút còn lại hoặc ERP đổi.':'Không thể hủy khi còn phiếu tiền công đã duyệt hoặc phiên bản đã đổi.',409);
 return hrRecord(db,owner,r.id);
}
async function hrBrief(db,owner,day=todayVN(),month=day.slice(0,7)){
 const [teams,staff,attendance,labor,monthLabor,draft]=await Promise.all([
 db.prepare("SELECT COUNT(*) AS n FROM hr_teams WHERE owner=? AND active=1").bind(owner).first(),
 db.prepare("SELECT COUNT(*) AS n FROM hr_staff WHERE owner=? AND active=1").bind(owner).first(),
 db.prepare("SELECT COUNT(*) AS n,SUM(minutes) AS minutes FROM hr_records WHERE owner=? AND kind='attendance' AND state='approved' AND day=?").bind(owner,day).first(),
 db.prepare("SELECT COUNT(*) AS n,SUM(minutes) AS minutes,SUM(wage) AS wage FROM hr_records WHERE owner=? AND kind='labor' AND state='approved' AND day=?").bind(owner,day).first(),
 db.prepare("SELECT COUNT(*) AS n,SUM(wage) AS wage,SUM(minutes) AS minutes FROM hr_records WHERE owner=? AND kind='labor' AND state='approved' AND substr(day,1,7)=?").bind(owner,month).first(),
 db.prepare("SELECT COUNT(*) AS n FROM hr_records WHERE owner=? AND state='draft'").bind(owner).first()
 ]);
 return {day,month,activeTeams:teams.n,activeStaff:staff.n,attendanceRecords:attendance.n,attendanceMinutes:attendance.minutes,laborRecords:labor.n,laborMinutes:labor.minutes,dayWage:labor.wage,monthLaborRecords:monthLabor.n,monthWage:monthLabor.wage,monthLaborMinutes:monthLabor.minutes,drafts:draft.n,readOnlyERP:true};
}
async function hrRead(db,owner,day,month,aggregate=false){
 const summary=await hrBrief(db,owner,day,month),s=await opsLatest(db);
 const byStage=await db.prepare("SELECT team_code AS teamCode,stage,SUM(qty) AS qty,SUM(minutes) AS minutes,SUM(wage) AS wage,COUNT(*) AS records,SUM(CASE WHEN basis='hour' AND qty=0 THEN 1 ELSE 0 END) AS unmeasured FROM hr_records WHERE owner=? AND kind='labor' AND state='approved' AND day=? GROUP BY team_code,stage ORDER BY team_code,stage LIMIT 1000").bind(owner,day).all();
 const byOrder=await db.prepare("SELECT order_code AS orderCode,COUNT(*) AS records,SUM(wage) AS wage,SUM(minutes) AS minutes,SUM(CASE WHEN basis='piece' THEN wage ELSE 0 END) AS pieceWage,SUM(CASE WHEN basis='hour' THEN wage ELSE 0 END) AS hourWage FROM hr_records WHERE owner=? AND kind='labor' AND state='approved' GROUP BY order_code ORDER BY order_code LIMIT 1000").bind(owner).all();
 const result={summary,stageByTeam:(byStage.results||[]).map(x=>({...x,qtyPerLaborHour:x.minutes>0&&!x.unmeasured?x.qty*60/x.minutes:null})),orderCosts:byOrder.results||[],source:s?{readAt:s.readAt,fresh:ledCurrent(s),method:s.method,orderCount:s.metrics.uniqueOrders}:null,scope:'approved_work_only',readOnlyERP:true,limits:{records:250,masters:1000,orderCosts:1000}};
 if(aggregate)return result; // No worker names/IDs, individual attendance, pay or notes in AI tools.
 const [teams,staff,dayAttendance,records,payroll]=await Promise.all([
 db.prepare('SELECT * FROM hr_teams WHERE owner=? ORDER BY active DESC,code LIMIT 1000').bind(owner).all(),
 db.prepare('SELECT * FROM hr_staff WHERE owner=? ORDER BY active DESC,code LIMIT 1000').bind(owner).all(),
 db.prepare("SELECT a.*,COALESCE((SELECT SUM(l.minutes) FROM hr_records l WHERE l.owner=a.owner AND l.kind='labor' AND l.state='approved' AND l.attendance_id=a.id),0) AS allocated FROM hr_records a WHERE a.owner=? AND a.kind='attendance' AND a.state='approved' AND a.day=? ORDER BY a.staff_code LIMIT 1000").bind(owner,day).all(),
 db.prepare("SELECT * FROM hr_records WHERE owner=? AND (substr(day,1,7)=? OR day=?) ORDER BY CASE state WHEN 'draft' THEN 0 ELSE 1 END,updated_at DESC LIMIT 250").bind(owner,month,day).all(),
 db.prepare("SELECT staff_code AS staffCode,MAX(staff_name) AS staffName,SUM(CASE WHEN kind='attendance' THEN minutes ELSE 0 END) AS attendanceMinutes,SUM(CASE WHEN kind='labor' THEN minutes ELSE 0 END) AS laborMinutes,SUM(CASE WHEN kind='labor' THEN wage ELSE NULL END) AS wage,SUM(CASE WHEN kind='attendance' THEN 1 ELSE 0 END) AS attendanceRecords,SUM(CASE WHEN kind='labor' THEN 1 ELSE 0 END) AS laborRecords FROM hr_records WHERE owner=? AND state='approved' AND substr(day,1,7)=? GROUP BY staff_code ORDER BY staff_code LIMIT 1000").bind(owner,month).all()
 ]);
 return {...result,teams:(teams.results||[]).map(hrTeamRow),staff:(staff.results||[]).map(hrStaffRow),attendanceForDay:(dayAttendance.results||[]).map(a=>({...hrRecordRow(a),allocated:a.allocated,remaining:a.minutes-a.allocated})),records:(records.results||[]).map(hrRecordRow),payroll:payroll.results||[],orders:(s?.orders||[]).filter((o,_,all)=>all.filter(q=>q.code===o.code).length===1).map(o=>({code:o.code,product:o.product,closed:o.closed}))};
}
const HR_TOOLS=[{name:'get_workforce_overview',description:'Đọc báo cáo V11 tổng hợp đã duyệt: lượt chấm công, phút lao động, năng suất theo chuyền/công đoạn và tiền công nội bộ theo mã đơn. Không trả nhân sự định danh, tiền công cá nhân, ghi chú hoặc giờ vào/ra. Không ghi ERP, duyệt phiếu, trả lương hoặc ra quyết định nhân sự.',inputSchema:{type:'object',properties:{day:{type:'string',description:'YYYY-MM-DD theo giờ VN'},month:{type:'string',description:'YYYY-MM'}},additionalProperties:false}}];
async function handleHRTool(db,owner,a){ledKeys(a,['day','month']);const day=a.day?ledDay(a.day):todayVN(),month=a.month?hrMonth(a.month):day.slice(0,7);return {workforce:await hrRead(db,owner,day,month,true)}}
async function handleHR(request,env,url){
 const owner=request.headers.get('oai-authenticated-user-id');if(!owner)return json({status:'reauthentication_required',error:'Cần đăng nhập để xem nhân sự.'},401);
 try{const db=requireDB(env);
  if(request.method==='GET'&&url.pathname==='/api/workforce'){const day=url.searchParams.get('day')?ledDay(url.searchParams.get('day')):todayVN(),month=url.searchParams.get('month')?hrMonth(url.searchParams.get('month')):day.slice(0,7);return json({status:'success',data:await hrRead(db,owner,day,month)});}
  if(request.method!=='POST'||request.headers.get('origin')!==url.origin)fail('Nguồn yêu cầu không hợp lệ.',403);
  let b;try{const t=await request.text();if(t.length>6000)throw Error();b=JSON.parse(t)}catch{fail('Dữ liệu không hợp lệ.')}
  const record=url.pathname==='/api/workforce/team'?await hrSaveMaster(db,owner,b,'team'):url.pathname==='/api/workforce/staff'?await hrSaveMaster(db,owner,b,'staff'):url.pathname==='/api/workforce/draft'?await hrDraft(db,owner,b):url.pathname==='/api/workforce/decision'?await hrDecision(db,owner,b):fail('Không có chức năng.',404);
  return json({status:'success',record});
 }catch(e){return json({status:'error',error:e.http?e.message:'Chưa xác nhận được dữ liệu nhân sự. Thử làm mới.'},e.http||503);}
}
