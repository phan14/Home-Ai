// V24–29. All reads use the existing internal ERP projection. Only the signed-in
// browser can propose and approve internal records. There is no external writer.
const WS_CURRENT="NOT EXISTS (SELECT 1 FROM workshop_records nx WHERE nx.owner=r.owner AND nx.id=r.id AND nx.revision>r.revision)";
const wsIdPattern=/^WS-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const wsDecode=r=>({...r,body:JSON.parse(r.body)});
async function wsEntries(db,owner,kind=null){
 const list=await db.prepare("SELECT id,kind,revision,state,body,created_at AS at,source_at AS source FROM workshop_records r WHERE r.owner=? AND r.state IN ('draft','approved') AND "+WS_CURRENT+(kind?" AND r.kind=?":"")+" ORDER BY created_at DESC,id").bind(owner,...(kind?[kind]:[])).all();
 return list.results.map(wsDecode);
}
async function wsPause(db,owner){
 const r=await db.prepare("SELECT revision,state,created_at AS at FROM workshop_records WHERE owner=? AND id='pause' ORDER BY revision DESC LIMIT 1").bind(owner).first();
 return {paused:r?.state==='paused',revision:r?.revision||0,at:r?.at??null};
}
const wsActive=(s,last)=>!!(s&&watchFresh(s)&&last?.status==='success'&&last.sourceReadAt===s.readAt);
const wsSafe=(a,n=2)=>Number.isFinite(a)?Math.round(a*10**n)/10**n:null;
function wsProfits(s,ledger,fresh){
 const out=[],groups=opGroupBy(s?.orders||[],o=>o.code),costs=new Map((s?.costs?.byOrder||[]).map(x=>[x.code,x]));
 const books=opGroupBy(ledger.costRows,r=>r.orderCode);
 for(const [code,orders] of groups){
  const o=orders.length===1?orders[0]:null,c=costs.get(code),l=books.get(code)||[],b=l.length===1?l[0]:null;
  const a=c?.state==='reconciled'?c.record:null,book=b?.costState==='matched'?b:null;
  const issues=[];
  if(!fresh)issues.push('Cần bản ERP khớp lượt giám sát trong 2 giờ.');
  if(!o)issues.push('Mã đơn trùng trong ERP.');
  else{
   if(!o.closed)issues.push('Đơn đang mở.');
   if(!(o.delivered>0))issues.push('Chưa có số giao dương.');
   if(!Number.isFinite(o.actualRevenue)||o.actualRevenue<0)issues.push('Thiếu doanh thu thực tế W hợp lệ.');
  }
  if(l.length>1)issues.push('Nhiều phiếu chi phí đã duyệt.');
  if(!a&&!book)issues.push('Cần bản chi phí thực tế đã đối chiếu.');
  const conflict=!!(a&&book&&(Math.abs(a.total-book.total)>1||a.parts.some((v,i)=>Math.abs(v-book.payload.parts[i])>1)));
  if(conflict)issues.push('Chi phí ERP và sổ duyệt khác tổng hoặc khác khoản mục.');
  const chosen=a||book,parts=a?.parts||book?.payload.parts;
  if(chosen&&(!(chosen.total>0)||parts?.length!==9||!parts.every(n=>Number.isFinite(n)&&n>=0)||Math.abs(parts.reduce((n,x)=>n+x,0)-chosen.total)>1))issues.push('Cần đủ 9 khoản và tổng chi phí dương, khớp nhau.');
  const ok=issues.length===0;
  const profit=ok?o.actualRevenue-chosen.total:null;
  out.push({code,product:o?.product||null,closed:o?.closed??null,delivered:o?.delivered??null,revenue:o?.actualRevenue??null,
   status:ok?'matched':conflict?'conflict':!fresh?'stale':!o?'duplicate':!o.closed?'open':'missing',issues,
   cost:ok?chosen.total:null,profit,margin:ok&&o.actualRevenue>0?wsSafe(profit/o.actualRevenue*100):null,
   unitCost:ok?wsSafe(chosen.total/o.delivered):null,source:ok?(a?'ERP':'V9'):null,
   erp:c?{state:c.state,parts:c.record?.parts??null,total:c.record?.total??null,flags:c.flags,version:c.record?.version??null}:null,
   book:b?{state:b.costState,total:b.total,parts:b.payload.parts,approvedAt:b.approvedAt}:null});
 }
 const matched=out.filter(r=>r.status==='matched'),sum=k=>matched.length?matched.reduce((n,r)=>n+r[k],0):null;
 return {rows:out,parts:OPS_COST_LABELS,matched:matched.length,conflicts:out.filter(x=>x.status==='conflict').length,profit:sum('profit'),revenue:sum('revenue'),cost:sum('cost'),losses:matched.filter(r=>r.profit<0).length};
}
// Work in minutes and exact product names. Every trial reserves the current
// schedule first and excludes only the allocation of the order being rechecked.
function wsLineOptions(plan,allocations,inputs,order){
 if(!plan.fresh||!order.qty)return [];
 const days=dpCalendar(plan.day),byTeam=opGroupBy(inputs.samples.filter(x=>dpKey(x.product)===dpKey(order.product)),x=>x.team),options=[];
 for(const line of plan.lines){
  if(!line.daily||order.locked&&line.code!==order.locked)continue;
  const samples=byTeam.get(line.code)||[];
  const total=k=>samples.reduce((n,r)=>n+r[k],0),q=total('qty'),mins=total('mins');
  if(!(mins>0&&q>0))continue;
  const slots=allocations.byTeam.get(line.code)||new Map(),own=allocations.byOrder.get(order.code);
  const taken=own?.line===line.code?own.slots:null;
  const ready=[order.ready,line.available,days[0]].sort().at(-1);
  let need=Math.ceil(order.qty*mins/q),left=need,start=null,finish=null,short=0;
  for(let i=0;i<365&&left>0;i++){
   if(days[i]<ready)continue;
   const capacity=line.daily-(slots.get(i)||0)+(taken?.get(i)||0);
   if(capacity<=0)continue;
   const use=Math.min(left,capacity);
   if(days[i+order.lag]>order.due)short+=use;
   left-=use;start??=days[i];finish=i;
  }
  if(left||finish===null)continue;
  const eta=days[finish+order.lag],wages=samples.every(x=>Number.isFinite(x.wage))?total('wage'):null;
  options.push({line:line.code,qty:order.qty,start,finish:days[finish],eta,late:eta>order.due,short,minutes:need,rate:wsSafe(q*60/mins),unitWage:wages===null?null:wsSafe(wages/q),wage:wages===null?null:Math.round(wages*order.qty/q),samples:total('n')});
 }
 return options.sort((a,b)=>Number(a.late)-Number(b.late)||(a.late?a.eta.localeCompare(b.eta):0)||((a.wage??Infinity)-(b.wage??Infinity))||a.eta.localeCompare(b.eta)||a.line.localeCompare(b.line));
}
function wsCapacity(plan,allocations,inputs){
 const lines=plan.lines.map(l=>{
  const rows=inputs.samples.filter(r=>r.team===l.code&&dpKey(r.product)),wage=rows.length&&rows.every(x=>Number.isFinite(x.wage))?rows.reduce((n,r)=>n+r.wage,0):null;
  const available=plan.days.map((d,i)=>plan.fresh&&l.daily&&l.rate&&d>=l.available?l.daily-l.loads[i]:null);
  return {code:l.code,members:l.members,minuteLimit:l.daily||null,qty:l.n?l.qty:null,minutes:l.n?l.mins:null,n:l.n,rate:wsSafe(l.rate),unitWage:wage!==null&&l.qty?wsSafe(wage/l.qty):null,wage,available};
 });
 const rows=plan.rows.map(r=>{
  const options=r.slot?wsLineOptions(plan,allocations,inputs,{code:r.code,qty:r.remaining,product:r.product,ready:[r.start,r.config.readyDate].filter(Boolean).sort().at(-1),due:r.due,lag:r.config.lag,locked:r.config.line}):[];
  const current=options.find(x=>x.line===r.slot?.line),best=options[0];
  return {code:r.code,product:r.product,due:r.due,qty:r.remaining,current:r.slot?.line??null,eta:r.slot?.eta??null,locked:r.config?.line||null,blocks:r.blocks,options,
   saving:current?.wage!=null&&best?.wage!=null&&!best.late?Math.max(0,current.wage-best.wage):null};
 });
 return {lines,rows,summary:plan.summary,days:plan.days,since:dpAdd(plan.day,-27),issues:plan.issues};
}
function wsRequirement(body){
 // perUnit and the rounding step are thousandths, waste is in basis points.
 const qty=BigInt(body.units)*BigInt(body.perUnit)*BigInt(10000+body.waste);
 const scaled=Number((qty+9999n)/10000n);
 if(!Number.isSafeInteger(scaled)||scaled>1e12)fail('Nhu cầu vượt giới hạn tính toán an toàn.');
 return scaled;
}
function wsRef(s,code){
 const orders=s?.orders.filter(x=>x.code===code)||[],plans=s?.plans.filter(x=>x.code===code)||[],o=orders[0],p=plans[0];
 if(orders.length!==1||!o||o.closed||plans.length!==1||p.match!=='open'||p.planDuplicate||p.requested<=0||!Number.isInteger(p.requested)||p.product&&dpKey(p.product)!==dpKey(o.product))return null;
 return {code,ref:JSON.stringify([dpRef(o,p),o.material]),requested:p.requested,product:o.product,due:o.due};
}
function wsMaterials(s,ledger,settings,entries,fresh,day,now=Date.now()){
 const active=entries.filter(x=>x.state==='approved'),needs=active.filter(r=>r.kind==='need'),offers=active.filter(r=>r.kind==='supplier');
 return ledger.materialBalances.map(m=>{
  const relevant=needs.filter(r=>r.body.code===m.code),due=settings.demands[m.code];
  const confirmed=due&&due.unit===m.unit&&Date.parse(due.confirmedAt)<=now&&now-Date.parse(due.confirmedAt)<=48*3600e3?due.qty:null;
  let invalid=0,required=0,requiredBy=null;
  const detail=relevant.map(r=>{
   const b=r.body,ref=wsRef(s,b.order);
   const valid=!!(fresh&&ref&&b.ref===ref.ref&&b.unit===m.unit&&Date.parse(r.at)<=now&&now-Date.parse(r.at)<=48*3600e3);
   const need=valid?wsRequirement(b):null;
   if(!valid)invalid++;else{required+=need;requiredBy=requiredBy&&requiredBy<b.by?requiredBy:b.by}
   return {order:b.order,qty:valid?need/1000:null,by:b.by,valid};
  });
  // Do not add V10's aggregate to the per-order plan. Unconfirmed or stale
  // order rows block recommendations for this material.
  const qty=!fresh?null:relevant.length?(invalid?null:required/1000):confirmed;
  const gap=qty===null?null:Math.max(0,Math.round(qty*1000)-Math.round(m.balance*1000));
  const suppliers=offers.filter(r=>r.body.code===m.code&&r.body.unit===m.unit).map(r=>{
   const b=r.body,arrival=dpAdd(day,b.lead),expired=b.valid<day;
   const amount=gap>0&&!expired?Math.max(gap,b.min):null;
   const raw=amount===null||!Number.isSafeInteger(amount)?null:Number((BigInt(amount)*BigInt(b.price)+999n)/1000n);
   return {supplier:b.supplier,price:b.price,min:b.min/1000,lead:b.lead,valid:b.valid,expired,arrival,late:requiredBy?arrival>requiredBy:null,qty:amount===null?null:amount/1000,total:Number.isSafeInteger(raw)?raw:null};
  }).sort((a,b)=>Number(a.expired)-Number(b.expired)||Number(a.late)-Number(b.late)||(a.total??Infinity)-(b.total??Infinity)||a.arrival.localeCompare(b.arrival));
  return {code:m.code,name:m.name,unit:m.unit,balance:m.balance,source:relevant.length?'orders':confirmed!==null?'watch':null,qty,requiredBy,watchQty:confirmed,detail,invalid,gap:gap===null?null:gap/1000,suppliers};
 });
}
async function wsBase(db,owner){
 const day=todayVN();
 const [s,ledger,inputs,last,settings,entries,quotes,library,pause]=await Promise.all([
  opsLatest(db),ledgerRead(db,owner,day),dpInputs(db,owner,day),watchLast(db,owner),watchSettings(db,owner),wsEntries(db,owner),
  db.prepare("SELECT id,body FROM control_items WHERE owner=? AND kind='quote' AND state='active' ORDER BY updated_at DESC LIMIT 100").bind(owner).all(),modelLibrary(db,owner),wsPause(db,owner)]);
 const fresh=wsActive(s,last)&&ledger.source?.readAt===s?.readAt;
 const allocations={byOrder:new Map(),byTeam:new Map()};
 const plan=dpBuild(s,day,inputs,fresh,null,allocations);
 return {s,day,ledger,inputs,plan,allocations,settings,library,entries,fresh,pause,quotes:quotes.results.map(q=>{const {opportunity,...b}=JSON.parse(q.body);return {id:q.id,...b}})};
}
async function wsOverview(db,owner){
 const c=await wsBase(db,owner),{s,ledger,entries,day,fresh}=c;
 const orders=[...new Set((s?.orders||[]).filter(o=>!o.closed).map(o=>o.code))].map(code=>wsRef(s,code)).filter(Boolean).map(({ref,...o})=>o);
 const data={version:30,day,fresh,readAt:s?.readAt??null,clipped:!!s?.ranges?.some(r=>r.clipped),readOnlyERP:true,
  profits:wsProfits(s,ledger,fresh),capacity:wsCapacity(c.plan,c.allocations,c.inputs),
  materials:wsMaterials(s,ledger,c.settings,entries,fresh,day),orders,entries:entries.map(r=>{const {ref,...body}=r.body;return {...r,body}}),
  library:c.library,quotes:c.quotes,pause:c.pause};
 return data;
}
async function wsSummary(db,owner){
 const d=await wsOverview(db,owner);
 return {version:d.version,day:d.day,fresh:d.fresh,sourceReadAt:d.readAt,readOnlyERP:true,clipped:d.clipped,paused:d.pause.paused,
  profit:{orders:d.profits.matched,conflicts:d.profits.conflicts,total:d.profits.profit,losses:d.profits.losses},
  capacity:d.capacity.summary,activeLessons:d.library.length,suppliers:d.entries.filter(r=>r.kind==='supplier'&&r.state==='approved'&&r.body.valid>=d.day).length,
  materialCodes:d.materials.length,knownDemand:d.materials.filter(m=>m.qty!==null).length,shortages:d.materials.filter(m=>m.gap>0).map(m=>({code:m.code,gap:m.gap,unit:m.unit})).slice(0,50),
  pending:d.entries.filter(r=>r.state==='draft').length};
}
async function wsValidate(db,owner,kind,b,source){
 const day=todayVN();
 if(kind==='lesson'){
  ledKeys(b,['model','category','lesson']);
  const model=ledCode(b.model),category=b.category;
  if(!model||!['Kỹ thuật','Chất lượng','Sản xuất','Vật tư','Giá thành','Giao hàng'].includes(category))fail('Kiểm tra mã mẫu và nhóm kinh nghiệm.');
  const lesson=ctText(b.lesson,600);
  if(lesson.length<6)fail('Ghi rõ điều cần lưu ý cho lần sản xuất tiếp theo.');
  return {scope:'lesson:'+model,body:{model,category,lesson}};
 }
 if(!['supplier','need'].includes(kind))fail('Loại hồ sơ không hợp lệ.');
 const ledger=await ledgerRead(db,owner,day);
 const mat=ledger.materialBalances.find(m=>m.code===b.code&&m.unit===b.unit);
 if(!mat)fail('Chọn đúng mã và đơn vị có tồn đầu đã duyệt.',409);
 const code=mat.code,unit=mat.unit;
 if(kind==='supplier'){
  ledKeys(b,['code','unit','supplier','price','min','lead','valid']);
  const supplier=ctText(b.supplier,75),min=ledNumber(b.min,0,1e6,1000);
  if(!ctDay(b.valid)||b.valid<day||min===null)fail('Cần hạn hiệu lực từ hôm nay và lượng tối thiểu hợp lệ.');
  return {scope:JSON.stringify([kind,code,dpKey(supplier)]),body:{supplier,code,unit,price:ctNumber(b.price,1,1e9),min,lead:ctNumber(b.lead,0,365),valid:b.valid}};
 }
 ledKeys(b,['code','unit','order','units','perUnit','waste','by']);
 const s=await opsLatest(db),last=await watchLast(db,owner);
 if(!wsActive(s,last)||s.readAt!==source||ledger.source?.readAt!==source)fail('ERP cũ hoặc vừa thay đổi. Tải lại để đối chiếu.',409);
 const ref=wsRef(s,b.order);
 if(!ref)fail('Cần mã đơn mở có một lệnh khớp duy nhất.',409);
 const perUnit=ledNumber(b.perUnit,.001,100000,1000);
 if(!ctDay(b.by)||b.by<day||perUnit===null)fail('Kiểm tra ngày cần hàng và định mức mỗi sản phẩm.');
 const body={code,unit,order:b.order,ref:ref.ref,units:ctNumber(b.units,1,Math.min(1e7,ref.requested)),perUnit,waste:ctNumber(b.waste,0,10000),by:b.by};
 wsRequirement(body);
 return {scope:JSON.stringify([kind,code,b.order]),body};
}
async function wsWrite(db,owner,b){
 const now=isoNow();
 if(b.action==='pause'){
  ledKeys(b,['action','revision','paused']);
  if(typeof b.paused!=='boolean'||!Number.isSafeInteger(b.revision))fail('Trạng thái điều hành không hợp lệ.');
  const current=await wsPause(db,owner);
  if(b.revision!==current.revision||current.paused===b.paused)fail('Cài đặt đã thay đổi, vui lòng tải lại.',409);
  const state=b.paused?'paused':'running';
  const changed=await db.prepare("INSERT OR IGNORE INTO workshop_records(owner,id,revision,kind,state,scope,body,created_at) VALUES(?,'pause',?,'pause',?,'pause','{}',?)").bind(owner,b.revision+1,state,now).run();
  if(!hrChanges(changed))fail('Cài đặt đã thay đổi.',409);
  return {id:'pause',state,revision:b.revision+1};
 }
 if(!wsIdPattern.test(b.id))fail('Mã hồ sơ không hợp lệ.');
 if(b.action==='draft'){
  ledKeys(b,['id','action','kind','body','source']);
  const {body,scope}=await wsValidate(db,owner,b.kind,b.body,b.source);
  const source=b.kind==='need'?b.source:null;
  const changed=await db.prepare("INSERT OR IGNORE INTO workshop_records(owner,id,revision,kind,state,scope,body,source_at,created_at) VALUES(?,?,1,?,'draft',?,?,?,?)").bind(owner,b.id,b.kind,scope,JSON.stringify(body),source,now).run();
  if(!hrChanges(changed))fail('Mã này đã được lưu. Tải lại để kiểm tra.',409);
  return {id:b.id,revision:1,state:'draft'};
 }
 ledKeys(b,['action','id','revision','source']);
 const prev=await db.prepare('SELECT * FROM workshop_records WHERE owner=? AND id=? ORDER BY revision DESC LIMIT 1').bind(owner,b.id).first();
 if(!prev||prev.revision!==b.revision||prev.state==='retired')fail('Hồ sơ không còn ở phiên bản đã chọn.',409);
 if(!['approve','retire'].includes(b.action)||b.action==='approve'&&prev.state!=='draft')fail('Chỉ duyệt bản nháp hoặc ngừng sử dụng hồ sơ.');
 const state=b.action==='approve'?'approved':'retired',body=JSON.parse(prev.body),source=prev.kind==='need'&&state==='approved'?b.source:prev.source_at;
 if(state==='approved'){
  let original=body;
  if(prev.kind==='supplier')original={...body,min:body.min/1000};
  if(prev.kind==='need'){const {ref,...form}=body;original={...form,perUnit:body.perUnit/1000}}
  const checked=await wsValidate(db,owner,prev.kind,original,source);
  if(JSON.stringify(checked.body)!==prev.body)fail('Đơn hoặc lệnh sản xuất đã đổi. Hãy đối chiếu và lập bản mới.',409);
 }
 const unique=state==='approved'&&prev.kind!=='lesson';
 const extra=(unique?" AND NOT EXISTS (SELECT 1 FROM workshop_records r WHERE r.owner=? AND r.scope=? AND r.state='approved' AND "+WS_CURRENT+")":"")+
  (prev.kind==='need'&&state==='approved'?" AND EXISTS (SELECT 1 FROM operations_snapshot WHERE id='latest' AND read_at=?)":"");
 const changed=await db.prepare("INSERT OR IGNORE INTO workshop_records(owner,id,revision,kind,state,scope,body,source_at,created_at) SELECT owner,id,revision+1,kind,?,scope,body,?,? FROM workshop_records WHERE owner=? AND id=? AND revision=?"+extra)
  .bind(state,source,now,owner,b.id,prev.revision,...(unique?[owner,prev.scope]:[]),...(prev.kind==='need'&&state==='approved'?[source]:[])).run();
 if(!hrChanges(changed))fail('Đã có bản đang sử dụng cho mã này hoặc nguồn đã thay đổi. Kiểm tra trước khi duyệt lại.',409);
 return {id:b.id,revision:prev.revision+1,state};
}
async function wsSimulate(db,owner,b){
 ledKeys(b,['variants','source']);
 if(!Array.isArray(b.variants)||b.variants.length<1||b.variants.length>3)fail('Chọn từ một đến ba phương án.');
 const c=await wsBase(db,owner);
 if((c.s?.readAt??null)!==b.source)fail('ERP vừa thay đổi. Tải lại trước khi so sánh.',409);
 const rows=b.variants.map(x=>{
  ledKeys(x,['product','model','qty','ready','due','lag','parts','margin','price']);
  const {price,...rest}=x;
  const input=ctValidate('quote',rest,c.day),target=ctPrice(input),unit=price===null?target.unit:ctNumber(price,1,1e10);
  if(!Number.isSafeInteger(unit*input.qty))fail('Giá trị đơn vượt giới hạn an toàn.');
  const revenue=unit*input.qty,profit=revenue-target.total;
  const options=wsLineOptions(c.plan,c.allocations,c.inputs,input);
  return {qty:input.qty,product:input.product,model:input.model,unit,minimum:target.unit,total:target.total,revenue,profit,margin:wsSafe(100*profit/revenue),
   meets:unit>=target.unit,breakEven:Math.ceil(target.total/input.qty),options,lessons:input.model?c.library.filter(l=>l.model===input.model).slice(0,5).map(l=>l.lesson):[],
   timing:!c.fresh?'Cần giám sát ERP thành công trong 2 giờ.':!options.length?'Chưa có chuyền đủ năng suất đúng sản phẩm và công suất trong kỳ.':options[0].late?'Các chuyền phù hợp đều dự kiến sau hạn.':'Có phương án trong hạn theo phần công suất đã xác định.'};
 });
 return {rows,readAt:c.s?.readAt??null,fresh:c.fresh,unplanned:c.plan.summary.waiting,unmatched:c.plan.issues.length,day:c.day};
}
// Append-only decisions. The journal deliberately excludes request bodies,
// names, contact data, free text and financial amounts.
async function wsEvent(db,owner,module,actor,action,reference,revision,state){
 const safe=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,100}$/.test(x)?x:'';
 await db.prepare('INSERT INTO workshop_events(owner,module,actor,action,reference,revision,state,event_at) VALUES(?,?,?,?,?,?,?,?)').bind(owner,safe(module),safe(actor),safe(action),safe(reference),Number.isSafeInteger(revision)?revision:null,safe(state),isoNow()).run();
}
const WS_BROWSER={
 '/api/office/job':'office','/api/office/decision':'office','/api/office/cancel':'office',
 '/api/ledger/draft':'ledger','/api/ledger/decision':'ledger','/api/meetings':'meetings',
 '/api/dispatch':'dispatch','/api/control':'control','/api/watch/settings':'watch',
 '/api/workforce/team':'workforce','/api/workforce/staff':'workforce','/api/workforce/draft':'workforce','/api/workforce/decision':'workforce'
};
async function wsBrowserJournal(request,env,ctx,path){
 const copy=request.clone(),response=await ardenRoute(request,env,ctx);
 if(response.ok){
  try{
   const b=await copy.json(),r=await response.clone().json(),o=r.job||r.record||r.room||r.data?.approval||{};
   await wsEvent(env.DB,request.headers.get('oai-authenticated-user-id'),WS_BROWSER[path],'owner',b.action||path.split('/').pop(),o.id||b.id||b.code||b.materialCode,o.revision??b.revision,o.stage||o.state||'saved');
  }catch{response.headers.set('x-arden-journal','unconfirmed');console.error('Office journal write not confirmed')}
 }
 return response;
}
const WS_AI={claim_office_job:'office',complete_office_job:'office',post_meeting_turn:'meetings',submit_control_review:'control',save_watch_ai_brief:'watch',save_office_daily_brief:'office'};
async function wsAudit(db,owner,url){
 const area=url.searchParams.get('area')||'',page=Number(url.searchParams.get('page')||0);
 if(!['','lesson','supplier','need','pause','office','meetings','ledger','control','dispatch','workforce','watch'].includes(area)||!Number.isSafeInteger(page)||page<0||page>10000)fail('Bộ lọc nhật ký không hợp lệ.');
 const sql="SELECT * FROM (SELECT kind AS module,'owner' AS actor,state AS action,id AS reference,revision,state,created_at AS at FROM workshop_records WHERE owner=? UNION ALL SELECT module,actor,action,reference,revision,state,event_at AS at FROM workshop_events WHERE owner=? UNION ALL SELECT 'watch','monitor',method,id,NULL,status,checked_at FROM watch_runs WHERE owner=?) WHERE (?='' OR module=?) ORDER BY at DESC,reference,revision DESC LIMIT 31 OFFSET ?";
 const list=(await db.prepare(sql).bind(owner,owner,owner,area,area,30*page).all()).results;
 return {rows:list.slice(0,30),more:list.length>30,page,area,pause:await wsPause(db,owner)};
}
async function handleWorkshop(request,env,url){
 const owner=request.headers.get('oai-authenticated-user-id');
 if(!owner)return json({error:'Đăng nhập để xem dữ liệu xưởng.'},401);
 try{
  const db=requireDB(env);
  if(request.method==='GET'&&url.pathname==='/api/workshop')return json({data:await wsOverview(db,owner)});
  if(request.method==='GET'&&url.pathname==='/api/workshop/audit')return json({data:await wsAudit(db,owner,url)});
  if(request.method!=='POST'||!['/api/workshop/entry','/api/workshop/trial'].includes(url.pathname))fail('Thao tác không hỗ trợ.',405);
  if(request.headers.get('origin')!==url.origin)fail('Nguồn yêu cầu không hợp lệ.',403);
  let b;try{const body=await request.text();if(body.length>6500)throw Error();b=JSON.parse(body);if(!b||Array.isArray(b)||typeof b!=='object')throw Error()}catch{fail('Kiểm tra lại biểu mẫu.')}
  if(url.pathname==='/api/workshop/trial')return json({data:await wsSimulate(db,owner,b)});
  return json({saved:await wsWrite(db,owner,b)});
 }catch(e){return json({error:e.http?e.message:'Không đọc được dữ liệu xưởng. Vui lòng tải lại.'},e.http||503)}
}
const WS_TOOLS=[{name:'get_workshop_overview',description:'Tổng hợp V30 chỉ đọc theo dữ liệu đã lưu của chủ xưởng. Gồm trạng thái nguồn, lợi nhuận đối chiếu, năng lực chuyền, số bài học, vật tư và tình trạng nghỉ nhận việc. Không cung cấp liên hệ, không sửa ERP, không duyệt.',inputSchema:{type:'object',properties:{},additionalProperties:false}}];
