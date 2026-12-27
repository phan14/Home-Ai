// V12. ERP is a snapshot, V9 counts physical output, V11 supplies per-labor-hour rates.
const dpAdd=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+86400000*n).toISOString().slice(0,10);
const dpSunday=d=>new Date(d+'T00:00:00Z').getUTCDay()===0;
const dpKey=v=>String(v||'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi');
const dpRef=(o,p)=>[o.row,o.product,o.ordered,o.delivered,o.status,o.due,o.start,p?.row,p?.product,p?.requested,p?.status].join('|');
function dpCalendar(day){
 const days=[];for(let i=1;days.length<396;i++){const d=dpAdd(day,i);if(!dpSunday(d))days.push(d)}
 return days;
}
async function dpInputs(db,owner,day){
 const query=async(sql,...args)=>(await db.prepare(sql).bind(owner,...args).all()).results||[];
 const [cfg,teams,samples,progress,last]=await Promise.all([
 query("SELECT kind,code,config,revision,updated_at FROM dispatch_inputs WHERE owner=? ORDER BY kind,code"),
 query("SELECT t.code,COUNT(s.code) AS members FROM hr_teams t LEFT JOIN hr_staff s ON s.owner=t.owner AND s.team_code=t.code AND s.active=1 WHERE t.owner=? AND t.active=1 GROUP BY t.code ORDER BY t.code"),
 query("SELECT team_code AS team,day,json_extract(payload_json,'$.erp.product') AS product,SUM(qty) AS qty,SUM(minutes) AS mins,SUM(wage) AS wage,COUNT(*) AS n FROM hr_records WHERE owner=? AND kind='labor' AND state='approved' AND stage='sewing' AND qty>0 AND day BETWEEN ? AND ? GROUP BY team_code,day,product ORDER BY team_code,day,product",dpAdd(day,-27),day),
 query("SELECT order_code AS code,stage,json_extract(payload_json,'$.erp.product') AS product,SUM(qty_milli)/1000 AS qty FROM ops_ledger WHERE owner=? AND kind='progress' AND state='approved' AND day<=? GROUP BY order_code,stage,product ORDER BY order_code,stage,product",day),
 query("SELECT * FROM dispatch_approvals WHERE owner=? ORDER BY revision DESC LIMIT 1")]);
 return {cfg,teams,samples,progress,last:last[0]};
}
function dpBuild(s,day,inputs,fresh,tailCode=null,allocations=null){
 const days=dpCalendar(day), configs=new Map(inputs.cfg.map(c=>[c.kind+':'+c.code,{...JSON.parse(c.config),revision:c.revision,updatedAt:c.updated_at}]));
 const history=opGroupBy(inputs.samples,x=>x.team),byOrder=opGroupBy(inputs.progress,x=>x.code);
 const lines=inputs.teams.map(t=>{
  const c=configs.get('line:'+t.code),samples=history.get(t.code)||[],byProduct=new Map();
  let qty=0,mins=0,n=0;
  for(const x of samples){const k=dpKey(x.product);if(!k)continue;const a=byProduct.get(k)||{qty:0,mins:0,n:0};a.qty+=x.qty;a.mins+=x.mins;a.n+=x.n;byProduct.set(k,a);qty+=x.qty;mins+=x.mins;n+=x.n;}
  const daily=c?.enabled&&c.people<=t.members?c.people*c.minutes:0;
  return {...t,config:c||null,qty,mins,n,rate:mins?qty*60/mins:null,daily,byProduct,booked:0,slots:new Map(),available:c?.available||days[0]};
 });
 const orderMap=opGroupBy(s?.orders||[],x=>x.code),planMap=opGroupBy(s?.plans||[],x=>x.code);
 const rows=[];
 for(const [code,os] of orderMap){
  if(os.every(o=>o.closed))continue;
  const o=os.find(x=>!x.closed),ps=planMap.get(code)||[],p=ps[0],ref=dpRef(o,p);
  const c=configs.get('order:'+code),current=c&&c.ref===ref,stage={},blocks=[];
  const logs=byOrder.get(code)||[];
  for(const x of logs)if(dpKey(x.product)===dpKey(o.product))stage[x.stage]=(stage[x.stage]||0)+x.qty;
  if(os.length!==1||ps.length!==1||p?.match!=='open'||p?.planDuplicate)blocks.push('Kiểm tra mã đơn và lệnh sản xuất');
  if(o.unpaidDeposit||[o.status,p?.status].some(status=>/^(?:chua coc|tam dung|tam hoan|huy|da huy|ngung|cho coc|da giao|hoan thanh|da hoan thanh|dung san xuat)$/.test(norm(status))))blocks.push(o.unpaidDeposit?'Chưa cọc':'Kiểm tra trạng thái lệnh');
  if(!o.due)blocks.push('Thiếu hạn giao');
  if(!Number.isInteger(p?.requested)||p.requested<1)blocks.push('Thiếu SL yêu cầu');
  if(p?.product&&dpKey(o.product)!==dpKey(p.product))blocks.push('Tên sản phẩm không khớp');
  if(logs.some(x=>dpKey(x.product)!==dpKey(o.product)))blocks.push('Kiểm tra sản phẩm trên phiếu V9');
  const editable=blocks.length===0;
  let remaining=null;
  if(editable){
   if(!current)blocks.push(c?'ERP đã đổi, xác nhận lại':'Chưa xác nhận tiến độ và vật tư');
   else {
    remaining=p.requested-c.outside-(stage.sewing||0);
    if(remaining<0||remaining>p.requested||o.delivered>p.requested-remaining){blocks.push('Đối chiếu SL giao và SL đã may');remaining=null;}
    if(!c.ready)blocks.push('Đang chờ vật tư hoặc cắt');
   }
  }
  if(!fresh)blocks.push('Cần đồng bộ ERP');
  const due=o.due,limit=due?days.filter(d=>d<=due).length:null;
  const risk=!due?'unknown':due<day?'past':limit<=3?'near':'normal';
  const queues=[];
  if(stage.cut!=null&&stage.sewing!=null&&stage.cut>stage.sewing)queues.push((stage.cut-stage.sewing)+' SP chênh cắt – may');
  if(stage.sewing!=null&&stage.finish!=null&&stage.sewing>stage.finish)queues.push((stage.sewing-stage.finish)+' SP chênh may – hoàn thiện');
  if(stage.defect)queues.push(stage.defect+' lượt lỗi');
  rows.push({code,product:o.product,due,start:o.start,requested:p?.requested??null,delivered:o.delivered,ref,editable,stage,queues,risk,remaining,blocks,config:c||null,current:!!current,limit,slot:null});
 }
 rows.sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||a.code.localeCompare(b.code,'vi',{numeric:true}));
 if(tailCode)rows.sort((a,b)=>Number(a.code===tailCode)-Number(b.code===tailCode));
 for(const r of rows){
  if(r.blocks.length)continue;
  const c=r.config;
  if(r.remaining===0){r.blocks.push('Đã đủ số may, kiểm tra hoàn thiện và giao');continue;}
  const candidates=[];
  for(const l of lines){
   if(!l.daily||!l.rate||(c.line&&l.code!==c.line))continue;
   const exact=l.byProduct.get(dpKey(r.product));
   if(!exact&&!c.allowAverage)continue;
   const sample=exact||l,needed=Math.ceil(r.remaining*sample.mins/sample.qty);
   const earliest=[days[0],c.readyDate,r.start,l.available].filter(Boolean).sort().at(-1);
   let left=needed,first=null,finish=null,freeBefore=0,availableDays=0;
   const alloc=[];
   for(let i=0;i<365;i++){
    if(days[i]<earliest)continue;
    const free=l.daily-(l.slots.get(i)||0);
    if(i+c.lag<r.limit){freeBefore+=free;availableDays++}
    if(free<=0||left<=0)continue;
    const used=Math.min(free,left);left-=used;alloc.push([i,used]);first??=i;finish=i;
    if(!left)break;
   }
   if(left>0)continue;
   const short=Math.max(0,needed-freeBefore);
   candidates.push({line:l.code,from:days[first],finish:days[finish],eta:days[finish+c.lag],needed,rate:sample.qty*60/sample.mins,samples:sample.n,exact:!!exact,alloc,short,extra:short&&availableDays?Math.ceil(short/(availableDays*l.config.minutes)):null,endLoad:(l.slots.get(finish)||0)+alloc.at(-1)[1],lineObj:l});
  }
  candidates.sort((a,b)=>a.eta.localeCompare(b.eta)||Number(b.exact)-Number(a.exact)||a.endLoad/a.lineObj.daily-b.endLoad/b.lineObj.daily||a.line.localeCompare(b.line));
  if(!candidates.length){
   const available=lines.filter(l=>l.daily&&(!c.line||l.code===c.line));
   r.blocks.push(!available.length?'Chưa có chuyền khả dụng':!available.some(l=>l.rate&&(c.allowAverage||l.byProduct.has(dpKey(r.product))))?'Thiếu năng suất may phù hợp trong 28 ngày':'Vượt khung 365 ngày làm việc');continue;
  }
  const {lineObj,alloc,endLoad,...selected}=candidates[0];
  for(const [i,m] of alloc)lineObj.slots.set(i,(lineObj.slots.get(i)||0)+m);
  if(allocations){allocations.byTeam.set(lineObj.code,lineObj.slots);allocations.byOrder.set(r.code,{line:lineObj.code,slots:new Map(alloc)});}
  lineObj.booked+=selected.needed;
  r.slot={...selected,late:selected.eta>r.due,days:alloc.length,firstDays:alloc.filter(([i])=>i<10)};
 }
 const assigned=rows.filter(r=>r.slot), late=assigned.filter(r=>r.slot.late);
 const issues=(s?.plans||[]).filter(p=>p.match==='unmatched'||p.planDuplicate||p.match==='duplicate').map(p=>({code:p.code,row:p.row}));
 return {day,days:days.slice(0,10),fresh,sourceReadAt:s?.readAt||null,readOnlyERP:true,rows,issues,lines:lines.map(({byProduct,slots,...l})=>({...l,loads:days.slice(0,10).map((_,i)=>slots.get(i)||0)})),summary:{open:rows.length,assigned:assigned.length,waiting:rows.length-assigned.length,late:late.length,past:rows.filter(r=>r.risk==='past').length,near:rows.filter(r=>r.risk==='near').length,activeLines:lines.filter(l=>l.daily&&l.rate).length,unmatched:issues.length}};
}
function dpBrief(d){
 return {day:d.day,sourceReadAt:d.sourceReadAt,fresh:d.fresh,summary:d.summary,approved:d.approval?.matches===true,orders:d.rows.map(r=>({code:r.code,due:r.due,risk:r.risk,remaining:r.remaining,line:r.slot?.line??null,eta:r.slot?.eta??null,late:r.slot?.late??null,blocks:r.blocks,queues:r.queues})),issues:d.issues,readOnlyERP:true};
}
async function dpRead(db,owner,s=undefined){
 if(s===undefined)s=await opsLatest(db);
 const day=todayVN(),inputs=await dpInputs(db,owner,day),last=inputs.last;
 const d=dpBuild(s,day,inputs,watchFresh(s));
 const fingerprint=await watchDigest(JSON.stringify([day,d.rows,d.lines,d.issues]));
 const revision=last?.revision||0;
 d.approval=last?{revision,at:last.approved_at,sourceReadAt:last.source_at,matches:d.fresh&&last.fingerprint===fingerprint,schedule:JSON.parse(last.schedule_json)}:null;
 d.fingerprint=fingerprint;
 d.token=await watchDigest(JSON.stringify([owner,fingerprint,d.sourceReadAt,revision,d.fresh]));
 return d;
}
async function dpWrite(db,owner,b){
 if(!b||!['line','order','approve'].includes(b.action))fail('Thao tác không hợp lệ.');
 const started=isoNow(),d=await dpRead(db,owner);
 if(b.token!==d.token)fail('Nguồn hoặc lịch đã thay đổi. Tải lại trước khi lưu.',409);
 const now=isoNow();
 if(b.action==='approve'){
  ledKeys(b,['action','token']);
  if(!d.fresh||!d.summary.assigned||d.approval?.matches)fail('Không có lịch mới đủ điều kiện duyệt.',409);
  const schedule=d.rows.filter(r=>r.slot).map(r=>({code:r.code,due:r.due,qty:r.remaining,line:r.slot.line,from:r.slot.from,finish:r.slot.finish,eta:r.slot.eta,minutes:r.slot.needed}));
  const rev=d.approval?.revision||0;
  const changed=await db.prepare("INSERT OR IGNORE INTO dispatch_approvals(owner,revision,fingerprint,source_at,approved_at,schedule_json) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM operations_snapshot WHERE id='latest' AND read_at=?) AND COALESCE((SELECT MAX(revision) FROM dispatch_approvals WHERE owner=?),0)=? AND NOT EXISTS(SELECT 1 FROM dispatch_inputs WHERE owner=? AND updated_at>?) AND NOT EXISTS(SELECT 1 FROM hr_records WHERE owner=? AND updated_at>? AND kind='labor' AND stage='sewing') AND NOT EXISTS(SELECT 1 FROM ops_ledger WHERE owner=? AND updated_at>? AND kind='progress') AND NOT EXISTS(SELECT 1 FROM hr_staff WHERE owner=? AND updated_at>?) AND NOT EXISTS(SELECT 1 FROM hr_teams WHERE owner=? AND updated_at>?)").bind(owner,rev+1,d.fingerprint,d.sourceReadAt,now,JSON.stringify(schedule),d.sourceReadAt,owner,rev,owner,started,owner,started,owner,started,owner,started,owner,started).run();
  if(!hrChanges(changed))fail('Lịch đã thay đổi. Vui lòng tải lại.',409);
 }else{
  let config,prev;
  if(b.action==='line'){
   ledKeys(b,['action','token','code','people','minutes','available','enabled']);
   const line=d.lines.find(l=>l.code===b.code);
   if(!line||typeof b.enabled!=='boolean')fail('Chuyền không hợp lệ.');
   if(b.enabled&&(!hrInteger(b.people,1,line.members)||!hrInteger(b.minutes,1,1440)||!b.available||opDate(b.available)!==b.available||b.available>dpAdd(d.day,365)))fail('Kiểm tra số người hoạt động, phút mỗi người và ngày sẵn sàng.');
   config=b.enabled?{people:b.people,minutes:b.minutes,available:b.available,enabled:true}:{enabled:false};prev=line.config;
  }else{
   ledKeys(b,['action','token','code','outside','ready','readyDate','lag','line','allowAverage']);
   const row=d.rows.find(r=>r.code===b.code);
   if(!d.fresh||!row?.editable)fail('Đơn chưa đủ điều kiện hoặc ERP quá 2 giờ.',409);
   if(hrInteger(b.outside,0,row.requested)===null||b.outside+(row.stage.sewing||0)>row.requested||hrInteger(b.lag,0,30)===null||typeof b.ready!=='boolean'||typeof b.allowAverage!=='boolean'||(b.line!==''&&!d.lines.some(l=>l.code===b.line))||(b.ready&&(!b.readyDate||opDate(b.readyDate)!==b.readyDate||b.readyDate>dpAdd(d.day,365))))fail('Kiểm tra số đã may ngoài V9, ngày sẵn sàng, chuyền và thời gian sau may.');
   config={ref:row.ref,outside:b.outside,ready:b.ready,readyDate:b.ready?b.readyDate:null,lag:b.lag,line:b.line,allowAverage:b.allowAverage};prev=row.config;
  }
  const rev=prev?.revision||0;
  const result=await db.prepare("INSERT INTO dispatch_inputs(owner,kind,code,config,updated_at,revision) SELECT ?,?,?,?,?,1 WHERE (?='line' OR EXISTS (SELECT 1 FROM operations_snapshot WHERE id='latest' AND read_at=?)) ON CONFLICT(owner,kind,code) DO UPDATE SET config=excluded.config,updated_at=excluded.updated_at,revision=dispatch_inputs.revision+1 WHERE dispatch_inputs.revision=?").bind(owner,b.action,b.code,JSON.stringify(config),now,b.action,d.sourceReadAt,rev).run();
  if(!hrChanges(result))fail('Dữ liệu đã thay đổi. Tải lại trước khi sửa.',409);
 }
 return dpRead(db,owner);
}
async function handleDispatch(request,env,url){
 const owner=request.headers.get('oai-authenticated-user-id');
 if(!owner)return json({error:'Đăng nhập để đọc lịch xưởng.'},401);
 try{
  const db=requireDB(env);
  if(request.method==='GET')return json({data:await dpRead(db,owner)});
  if(request.method!=='POST'||request.headers.get('origin')!==url.origin)fail('Nguồn yêu cầu không hợp lệ.',403);
  let b;try{const str=await request.text();if(str.length>3000)throw Error();b=JSON.parse(str)}catch{fail('Dữ liệu không hợp lệ.')}
  return json({data:await dpWrite(db,owner,b)});
 }catch(e){return json({error:e.http?e.message:'Chưa xác nhận được lịch. Hãy tải lại.'},e.http||503)}
}
const DP_TOOLS=[{name:'get_dispatch_overview',description:'Đọc đề xuất điều phối V12 và rủi ro giao theo mã đơn, dựa trên ERP, sản lượng V9 và năng suất V11 đã duyệt. Chỉ đọc, không duyệt lịch hoặc ghi ERP.',inputSchema:{type:'object',properties:{},additionalProperties:false}}];
