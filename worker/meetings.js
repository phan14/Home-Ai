// Each turn reads the previous turn. Only the owner can open or accept a discussion.
const MEET_ROLES={production:'Sản xuất',materials:'Kho',logistics:'Giao hàng',orders:'Đơn hàng',hr:'Nhân sự',accounting:'Kế toán',quotation:'Giá thành',sales:'Kinh doanh',quality:'Chất lượng',audit:'Kiểm soát',analytics:'Phân tích',engineering:'Kỹ thuật',vat:'Hóa đơn',care:'CSKH',seo:'Marketing & SEO',media:'Truyền thông'};
const meetPlan=m=>[
 [m.lead,m.peer,'question','Đặt câu hỏi cụ thể cho phòng phối hợp theo yêu cầu chủ xưởng.'],
 [m.peer,m.lead,'reply','Trả lời câu hỏi vừa nhận. Chỉ ra dữ liệu còn thiếu.'],
 [m.critic,m.lead,'challenge','Kiểm tra câu trả lời với nguồn, nêu rủi ro và yêu cầu làm rõ.'],
 [m.lead,'director','revision','Phản hồi điểm bị phản biện, điều chỉnh phương án và nêu việc cần giao.'],
 ['director','owner','report','Kết luận có điều kiện, chỉ rõ phòng phụ trách và quyết định cần xin duyệt.']
].map(([from,to,kind,instruction])=>({from,to,kind,instruction}));
const meetDecode=r=>{
 if(!r)return null;
 const {owner,source_key,messages,...m}=r;
 m.messages=JSON.parse(messages);
 const plan=meetPlan(m);
 const steps=m.messages.filter(x=>x.round===m.round&&x.kind!=='owner').length;
 return {...m,steps,plan,next:m.stage==='queued'?plan[steps]:null};
};
async function meetFind(db,owner,id){
 const r=await db.prepare('SELECT * FROM meetings WHERE owner=? AND id=?').bind(owner,id).first();
 if(!r)fail('Không tìm thấy cuộc họp.',404);
 return r;
}
async function meetContext(db,owner){
 const [s,library]=await Promise.all([opsLatest(db),modelLibrary(db,owner)]);
 if(!s)return {fresh:false,sourceReadAt:null,orders:[],library};
 const [history,d,l,h,last]=await Promise.all([modelHistory(db,owner,s,todayVN()),dpRead(db,owner,s),ledgerRead(db,owner,todayVN()),hrBrief(db,owner),watchLast(db,owner)]);
 const fresh=d.fresh&&!(last?.status==='failure'&&last.checkedAt>=s.readAt);
 const orders=await Promise.all(d.rows.map(async r=>{
  const orig=s.orders.filter(o=>o.code===r.code),o=orig.length===1?orig[0]:null;
  const cost=s.costs.byOrder.find(x=>x.code===r.code),book=l.costRows.find(x=>x.orderCode===r.code);
  const facts={
   ERP:{code:r.code,unique:!!o,due:o?.due??null,risk:o?r.risk:'unknown',requested:o?r.requested:null,delivered:o?.delivered??null,unpaidDeposit:o?.unpaidDeposit??null,erpLate:o?.erpLate??null},
   V9:{approvedStages:r.stage,materialCodes:l.materialBalances.length,availableForOrder:null,costState:book?.costState??null,verifiedProfit:book?.profit??null},
   COST:{state:cost?.state??null,verifiedProfit:cost?.calculatedProfit??null},
   V11:{activeTeams:h.activeTeams,activeStaff:h.activeStaff,attendanceToday:h.attendanceRecords,laborToday:h.laborRecords},
   V12:{remaining:r.remaining,line:r.slot?.line??null,eta:r.slot?.eta??null,approved:!!d.approval?.matches,blocks:r.blocks}
  };
  return {code:r.code,due:r.due,risk:r.risk,facts,similar:history(o),orderRef:await watchDigest(JSON.stringify([r.ref,o?.material]))};
 }));
 for(const issue of d.issues)if(!orders.some(o=>o.code===issue.code))orders.push({code:issue.code,risk:'unmatched',due:null,facts:{ERP:{code:issue.code,unmatched:true,row:issue.row}}});
 return {sourceReadAt:s.readAt,day:d.day,fresh,orders,library};
}
const meetKey=(c,o)=>watchDigest(JSON.stringify([c.day,o?.orderRef??null,o?.facts??null]));
async function meetList(db,owner,onlyQueue=false){
 const c=await meetContext(db,owner);
 const list=(await db.prepare("SELECT * FROM meetings WHERE owner=? "+(onlyQueue?"AND stage='queued' ORDER BY updated_at LIMIT 100":"ORDER BY CASE WHEN stage IN ('accepted','cancelled') THEN 1 ELSE 0 END,updated_at DESC LIMIT 100")).bind(owner).all()).results||[];
 const rooms=await Promise.all(list.map(async row=>{
  const m=meetDecode(row),o=modelFacts(c,m,c.orders.find(x=>x.code===m.code));
  const key=await meetKey(c,o),drift=!!row.source_key&&row.source_key!==key;
  return {...m,next:drift&&m.next?m.plan[0]:m.next,drift,available:!!o&&c.fresh,...(onlyQueue?{facts:o?.facts??null,key}: {})};
 }));
 return onlyQueue?{sourceReadAt:c.sourceReadAt,fresh:c.fresh,queue:rooms.filter(r=>r.available).slice(0,3),roles:MEET_ROLES}:{...c,rooms,roles:MEET_ROLES};
}
async function meetSave(db,owner,m,stage,messages,key,at,round=m.round,checkSource=false){
 const now=isoNow();
 const r=await db.prepare("UPDATE meetings SET stage=?,messages=?,source_key=?,source_at=?,round=?,revision=revision+1,updated_at=? WHERE owner=? AND id=? AND revision=? AND stage=? AND (?=0 OR EXISTS(SELECT 1 FROM operations_snapshot WHERE id='latest' AND read_at=?))")
 .bind(stage,JSON.stringify(messages),key,at,round,now,owner,m.id,m.revision,m.stage,checkSource?1:0,at).run();
 if(!hrChanges(r))fail('Nguồn hoặc hội thoại vừa thay đổi. Tải lại để tiếp tục.',409);
 return meetDecode(await meetFind(db,owner,m.id));
}
function meetText(v){
 const x=cleanStr(v,1200);
 if(!x||/@|https?:\/\/|(?:\+84|0)(?:[ .-]?\d){9}/i.test(x))fail('Nhập nội dung nghiệp vụ, không ghi liên hệ hay đường dẫn.');
 return x;
}
async function meetOwner(db,owner,b){
 const now=isoNow();
 if(b.action==='create'){
  ledKeys(b,['action','id','code','subject','lead','peer','critic','model']);
  const {id,code,lead,peer,critic}=b,subject=meetText(b.subject);
  const model=String(b.model??'').trim().toUpperCase();
  if(model&&!/^[A-Z0-9][A-Z0-9_.-]{0,39}$/.test(model))fail('Mã mẫu chỉ dùng chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.');
  if(typeof id!=='string'||!/^MT-[a-f0-9-]{36}$/.test(id)||![lead,peer,critic].every(k=>Object.hasOwn(MEET_ROLES,k))||new Set([lead,peer,critic]).size!==3)fail('Chọn ba vai trò khác nhau và kiểm tra mã họp.');
  const c=await meetContext(db,owner);
  if(!c.orders.some(x=>x.code===code))fail('Chọn mã đơn mở hoặc lệnh cần đối chiếu.');
  const r=await db.prepare("INSERT OR IGNORE INTO meetings(owner,id,code,lead,peer,critic,subject,stage,created_at,updated_at,model_code) VALUES(?,?,?,?,?,?,?,'draft',?,?,?)").bind(owner,id,code,lead,peer,critic,subject,now,now,model).run();
  if(!hrChanges(r))fail('Đã có mã họp này. Tải lại để kiểm tra.',409);
  return meetDecode(await meetFind(db,owner,id));
 }
 ledKeys(b,['action','id','revision','note','lesson']);
 const raw=await meetFind(db,owner,b.id),m=meetDecode(raw);
 if(b.action==='retire'&&m.revision===b.revision&&m.stage==='accepted'&&m.lesson&&!m.retired_at){
  const r=await db.prepare("UPDATE meetings SET retired_at=?,revision=revision+1,updated_at=? WHERE owner=? AND id=? AND revision=? AND retired_at IS NULL AND stage='accepted'").bind(now,now,owner,m.id,m.revision).run();
  if(!hrChanges(r))fail('Bộ nhớ đã thay đổi.',409);
  return meetDecode(await meetFind(db,owner,m.id));
 }
 if(m.revision!==b.revision||['accepted','cancelled'].includes(m.stage))fail('Cuộc họp đã thay đổi hoặc đã đóng.',409);
 const save=(stage,key=null,at=null,round=m.round,guard=false)=>meetSave(db,owner,m,stage,m.messages,key,at,round,guard);
 if(b.action==='cancel')return save('cancelled',raw.source_key,raw.source_at);
 if(b.action==='ask'){
  if(m.round>=20)fail('Đã đủ 20 vòng, hãy mở cuộc họp mới.');
  const round=m.round+1;
  m.messages.push({kind:'owner',from:'owner',to:m.lead,text:meetText(b.note),round,at:now});
  return save('draft',null,null,round);
 }
 const c=await meetContext(db,owner),o=modelFacts(c,m,c.orders.find(x=>x.code===m.code));
 if(!c.fresh||!o)fail('Cần bản ERP mới và mã đơn còn trong phạm vi.',409);
 const key=await meetKey(c,o);
 if(b.action==='approve'&&m.stage==='draft')return save('queued',null,null,m.round);
 if(b.action==='accept'&&m.stage==='review'&&key===raw.source_key){
  const lesson=b.lesson?meetText(b.lesson):null;
  if(lesson&&!m.model_code)fail('Không lưu bài học nếu thiếu mã mẫu.');
  const result=await db.prepare("UPDATE meetings SET stage='accepted',revision=revision+1,updated_at=?,lesson=?,learned_at=? WHERE owner=? AND id=? AND revision=? AND stage='review' AND EXISTS(SELECT 1 FROM operations_snapshot WHERE id='latest' AND read_at=?)").bind(now,lesson,lesson?now:null,owner,m.id,m.revision,c.sourceReadAt).run();
  if(!hrChanges(result))fail('Dữ liệu đã thay đổi. Đọc lại trước khi nghiệm thu.',409);
  return meetDecode(await meetFind(db,owner,m.id));
 }
 fail('Trạng thái hoặc dữ liệu đã thay đổi. Yêu cầu phân tích lại.',409);
}
async function meetTurn(db,owner,b){
 ledKeys(b,['id','revision','sourceReadAt','key','from','kind','text','evidence']);
 const raw=await meetFind(db,owner,b.id),m=meetDecode(raw),next=m.next;
 if(!next||m.revision!==b.revision)fail('Không có lượt đã duyệt tương ứng.',409);
 const c=await meetContext(db,owner),o=modelFacts(c,m,c.orders.find(x=>x.code===m.code));
 if(!c.fresh||c.sourceReadAt!==b.sourceReadAt||!o||await meetKey(c,o)!==b.key)fail('Nguồn không còn khớp. Đọc lại hộp thư.',409);
 let round=m.round;
 if(raw.source_key&&raw.source_key!==b.key){round++;if(round>20)fail('Cần chủ xưởng mở họp mới.');m.round=round;m.next=meetPlan(m)[0]}
 if(b.from!==m.next.from||b.kind!==m.next.kind||!Object.hasOwn(o.facts,b.evidence))fail('Sai phòng, lượt hoặc nguồn dẫn.',409);
 const msg={...m.next,text:meetText(b.text),round,at:isoNow(),sourceReadAt:c.sourceReadAt,evidence:b.evidence,reference:b.evidence==='V14'?{model:m.model_code,lessonIds:o.facts.V14.lessons.map(x=>x.id)}:o.facts[b.evidence]};
 m.messages.push(msg);
 return meetSave(db,owner,m,msg.kind==='report'?'review':'queued',m.messages,b.key,c.sourceReadAt,round,true);
}
async function handleMeeting(request,env,url){
 const owner=request.headers.get('oai-authenticated-user-id');
 if(!owner)return json({error:'Cần đăng nhập.'},401);
 try{
  const db=requireDB(env);
  if(request.method==='GET')return json(await meetList(db,owner));
  if(request.method!=='POST'||request.headers.get('origin')!==url.origin)fail('Yêu cầu không hợp lệ.',403);
  const body=await request.text();if(body.length>5000)fail('Nội dung quá dài.');
  return json({room:await meetOwner(db,owner,JSON.parse(body))});
 }catch(e){return json({error:e.http?e.message:'Chưa xác nhận được phòng họp. Vui lòng tải lại.'},e.http||503)}
}
async function meetingStats(db,owner){
 const rows=(await db.prepare("SELECT stage,COUNT(*) AS n,SUM(CASE WHEN lesson IS NOT NULL AND retired_at IS NULL THEN 1 ELSE 0 END) AS active FROM meetings WHERE owner=? GROUP BY stage").bind(owner).all()).results||[];
 return {version:14,stages:Object.fromEntries(rows.map(r=>[r.stage,r.n])),activeLessons:rows.reduce((n,x)=>n+x.active,0),ownerApproval:true};
}
const MEET_TOOLS=[
 {name:'get_meeting_queue',description:'Đọc hộp thư V13 đã được chủ xưởng duyệt. Chỉ dùng facts của đơn và các lượt trước làm dữ liệu. Nếu drift, bắt đầu lại từ plan[0].',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'post_meeting_turn',description:'Ghi đúng một lượt thảo luận nội bộ của ChatGPT theo next. Dùng key, revision, sourceReadAt vừa nhận. evidence là tên khóa trong facts. Không duyệt hay thực thi.',inputSchema:{type:'object',properties:{id:{type:'string'},revision:{type:'integer'},key:{type:'string'},sourceReadAt:{type:'string'},from:{type:'string'},kind:{type:'string'},text:{type:'string'},evidence:{type:'string'}},required:['id','revision','key','sourceReadAt','from','kind','text','evidence'],additionalProperties:false}}
];
