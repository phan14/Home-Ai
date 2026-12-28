// V21–23: one owner entry point over existing read-only, authenticated stores.
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('vi-VN'):'Chưa biết';
const money=v=>typeof v==='number'&&Number.isFinite(v)?num(v)+' đ':'Chưa biết';
const stamp=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'Chưa có';
const count=(v,k)=>v?(typeof v[k]==='number'?v[k]:0):'—';
const empty=t=>'<p class="cp-empty">'+esc(t)+'</p>';
const go=(page,label)=>'<button class="button outline" data-page="'+page+'">'+label+'</button>';
const fields=(a)=>'<dl class="cp-fields">'+a.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';
let executive=null,snapshot=null,ledger=null,selected='',busy=false,config=null,errors=[];
export function alignedSource(e,s,l,now=Date.now()){
 const at=s?.readAt;
 return !!(at&&Number.isFinite(Date.parse(at))&&now-Date.parse(at)<=2*3600e3&&Date.parse(at)<=now+5*60e3&&e?.operations?.readAt===at&&e.operations.fresh===true&&e.watch?.status==='success'&&e.watch.sourceReadAt===at&&l?.source?.readAt===at&&l.source.fresh===true);
}
export function orderEvidence(s,l,code){
 const orders=(s?.orders||[]).filter(o=>o.code===code),plans=(s?.plans||[]).filter(p=>p.code===code);
 const cost=(s?.costs?.byOrder||[]).find(c=>c.code===code);
 const local=l?.source?.readAt===s?.readAt?(l?.costRows||[]).filter(r=>r.orderCode===code):[];
 const a=cost?.state==='reconciled'&&Number.isFinite(cost.calculatedProfit)?cost.calculatedProfit:null;
 const b=local.length===1&&local[0].costState==='matched'&&Number.isFinite(local[0].profit)?local[0].profit:null;
 const conflict=a!==null&&b!==null&&(Math.abs(a-b)>1||!!cost?.record?.parts?.some((v,i)=>Math.abs(v-local[0].payload?.parts?.[i])>1));
 const profit=orders.length===1&&orders[0].closed!==false&&local.length<2&&(a===null||cost?.record?.total!==0)&&(b===null||local[0].total!==0)&&!conflict?(a??b):null;
 return {orders,plans,cost,local,conflict,profit,profitSource:profit===null?null:a!==null?'Arden_ChiPhi':'Sổ chi phí đã duyệt'};
}
export function ownerPriority(s){
 const ranks={past_due:0,near:1,unknown:2};
 return (s?.orders||[]).filter(o=>!o.closed&&Object.hasOwn(ranks,o.risk))
  .sort((a,b)=>ranks[a.risk]-ranks[b.risk]||String(a.due||'9999').localeCompare(String(b.due||'9999'))||a.code.localeCompare(b.code));
}
const isFresh=()=>alignedSource(executive,snapshot,ledger);
const roleName=id=>config.agents.find(a=>a.id===id)?.name||id;
function renderSource(){
 const fresh=isFresh(),watch=executive?.watch;
 $('cpSource').className='cp-source panel '+(fresh?'cp-good':'cp-warn');
 $('cpSource').innerHTML='<div><strong>'+(!snapshot?'Chưa đọc được bản ERP đã lưu':fresh?'ERP và giám sát khớp nguồn':'Cần đồng bộ hoặc xác minh lại')+'</strong><p>ERP vận hành: '+esc(stamp(snapshot?.readAt))+' · Giám sát: '+esc(watch?.status==='success'?stamp(watch.checkedAt):watch?.status==='failure'?'Lượt gần nhất lỗi':'Chưa xác nhận')+'</p><p>Tài chính: '+esc(stamp(executive?.erp?.dailyReadAt||(!executive?.erp?.operationsReadAt?executive?.erp?.readAt:null)))+' · Giờ Việt Nam</p></div>'+go('watch','Xem trạng thái')+
 (errors.length?'<p class="cp-error">Không đọc được: '+esc(errors.join(', '))+'. Không dùng kết quả cũ thay cho lượt đọc mới.</p>':'')+
 (snapshot?.ranges?.some(r=>r.clipped)?'<p class="cp-error">Có vùng bị giới hạn 1.000 dòng; không đại diện toàn bộ ERP.</p>':'');
}
function renderMetrics(){
 const e=executive?.erp,metric=k=>e?.metrics?.find(x=>x.key===k),m=snapshot?.metrics;
 const fresh=isFresh(),financial=e?.dailyReadAt||(!e?.operationsReadAt?e?.readAt:null);
 const data=[
 ['Mã đơn trong vùng đọc',m?.uniqueOrders,'ERP vận hành'],
 ['Dòng đang mở',m?.openRows,'Không đồng nghĩa chưa thanh toán'],
 ['Qua ngày hẹn',m?.pastDueRows,'Chưa xác nhận giao trễ'],
 ['Sát hạn',m?.nearRows,'Trong 3 ngày làm việc'],
 ['Công nợ theo AE',metric('debt')?.number,financial?'ERP tài chính · '+stamp(financial):'Chưa có báo cáo',true],
 ['Doanh thu thực tế W',metric('revenue')?.number,financial?'ERP tài chính · '+stamp(financial):'Chưa có báo cáo',true],
 ['Cọc theo AD',metric('deposit')?.number,financial?'ERP tài chính · '+stamp(financial):'Chưa có báo cáo',true],
 ['Tổng gồm VAT (Y)',metric('gross')?.number,financial?'ERP tài chính · '+stamp(financial):'Chưa có báo cáo',true]
 ];
 $('cpMetrics').innerHTML=data.map(([label,value,note,currency])=>'<article class="panel cp-metric"><span>'+esc(label)+'</span><strong>'+esc(currency?money(value):num(value))+'</strong><small>'+esc(note)+(!currency&&!fresh?' · Chưa xác minh mới':currency&&e?.freshness==='stale'?' · Nguồn cũ':'')+'</small></article>').join('');
}
function renderAlerts(){
 const rows=ownerPriority(snapshot),fresh=isFresh();
 $('cpAlerts').innerHTML=!snapshot?empty('Chưa có dữ liệu vận hành.'):(fresh?'':'<p class="cp-warning">Theo bản lưu, chưa dùng làm kết luận hiện tại.</p>')+
 (rows.length?rows.slice(0,10).map(o=>'<button class="cp-alert" data-cp-order="'+esc(o.code)+'"><div><strong>'+esc(o.code)+'</strong><span>'+esc(o.product||'Chưa có tên mẫu')+' · '+esc(o.due||'Chưa rõ hạn')+'</span></div><span class="cp-risk '+(o.risk==='past_due'?'red':'amber')+'">'+({past_due:'Qua hạn',near:'Sát hạn',unknown:'Thiếu hạn'}[o.risk])+'</span></button>').join(''):empty('Không thấy dòng mở qua/sát hạn hoặc thiếu hạn trong bản đọc.'))+
 (rows.length>10?'<p class="cp-muted">Hiển thị 10/'+rows.length+' dòng ưu tiên. Tìm mã đơn bên dưới.</p>':'');
}
function renderInbox(){
 const q=executive?.queue;
 if(!q){$('cpInbox').innerHTML=empty('Chưa đọc được hàng đợi.');return;}
 const pending=q.pending||[],meet=executive.meetings?.stages,control=executive.control,ws=executive.workshop;
 const stats=[['ERP',q.erp,'work'],['Marketing',q.marketing,'marketing'],['Phòng họp',meet,'meet']];
 $('cpInbox').innerHTML='<div class="cp-inbox-summary">'+stats.map(([name,v,page])=>'<button data-page="'+page+'"><b>'+esc(name)+'</b><small>'+esc(count(v,'draft'))+' chờ duyệt · '+esc(count(v,'review'))+' chờ nghiệm thu</small></button>').join('')+'<button data-page="control"><b>Điều hành xưởng</b><small>'+esc(control?.waiting??'—')+' việc đang chờ AI hoặc nghiệm thu</small></button></div>'+
 (ws?.pause?.paused?'<div class="cp-inbox-row"><b>AI đang tạm dừng nhận việc</b><button class="button outline" data-ws-link="audit">Xem quyền AI</button></div>':'')+
 [['lesson','Kinh nghiệm theo mã mẫu','memory'],['need','Định mức theo đơn','supply'],['supplier','Báo giá nhà cung cấp','supply']].filter(([kind])=>ws?.byKind?.[kind]>0).map(([kind,label,tab])=>'<div class="cp-inbox-row"><div><b>'+label+'</b><small>'+num(ws.byKind[kind])+' hồ sơ chờ duyệt</small></div><button class="button outline" data-ws-link="'+tab+'">Xem hồ sơ</button></div>').join('')+
 (pending.length?[...pending].sort((a,b)=>Number(b.priority==='urgent')-Number(a.priority==='urgent')).slice(0,8).map(j=>'<div class="cp-inbox-row"><div><b>'+esc(j.title)+'</b><small>'+esc(j.stage==='draft'?'Chờ duyệt':'Chờ nghiệm thu')+' · '+esc(j.page==='work'?roleName(j.role):'Marketing')+'</small></div><button class="button outline" data-page="'+(j.page==='work'?'work':'marketing')+'" '+(j.page==='work'?'data-open-job="'+esc(j.id)+'"':'data-ex-filter="'+(j.stage==='draft'?'draft':'review')+'"')+'>Xem nhiệm vụ</button></div>').join(''):empty('Không có việc ERP/Marketing chờ quyết định trong hàng đợi.'))+
 (pending.length>8?'<p class="cp-muted">Hiển thị 8 việc đầu. Mở hàng đợi để xem tất cả.</p>':'');
}
function renderOrders(){
 const q=$('cpOrder').value.trim().toUpperCase(),codes=[...new Set([...(snapshot?.orders||[]),...(snapshot?.plans||[])].map(o=>o.code))];
 const priority=[...new Set(ownerPriority(snapshot).map(o=>o.code))];
 const list=(q?codes.filter(c=>c.toUpperCase().includes(q)):priority.concat(codes.filter(c=>!priority.includes(c)))).slice(0,16);
 $('cpOrders').innerHTML=!snapshot?empty('Chưa có bản ERP để tìm mã đơn.'):list.length?list.map(c=>'<button class="cp-code '+(selected===c?'selected':'')+'" data-cp-order="'+esc(c)+'" aria-pressed="'+String(selected===c)+'">'+esc(c)+'</button>').join(''):empty('Không tìm thấy mã trong vùng dữ liệu đã đọc.');
 renderDetail();
}
function renderDetail(){
 const node=$('cpDetail');if(!snapshot||!selected){node.innerHTML=empty('Chọn mã để xem tiến độ, lệnh may và giá thành.');return;}
 const x=orderEvidence(snapshot,ledger,selected),fresh=isFresh(),o=x.orders[0];
 if(!o&&!x.plans.length){node.innerHTML=empty('Mã không còn trong bản hiện tại.');return;}
 const p=x.cost;
 node.innerHTML='<div class="cp-detail-head"><div><h3>'+esc(selected)+'</h3><p>'+esc(x.orders.length>1?'Mã trùng — cần đối chiếu từng dòng':o?.product||'Lệnh chưa khớp đơn hàng')+'</p></div><span class="cp-risk '+(fresh?'':'amber')+'">'+(fresh?'Nguồn khớp':'Chưa xác minh')+'</span></div>'+
 '<div class="cp-detail-grid"><article><h4>Tiến độ</h4>'+(!o?empty('Chưa thấy mã trong Đơn hàng chi tiết.'):x.orders.map(o=>fields([['Dòng ERP',o.row],['Trạng thái',o.status||'Chưa biết'],['Ngày hẹn',o.due||'Chưa biết'],['SL đặt',num(o.ordered)],['SL giao',num(o.delivered)],['SL còn lại theo đặt − giao',num(o.remaining)],['Trễ ghi nhận (I)',num(o.erpLate)]])).join(''))+'</article>'+
 '<article><h4>Lệnh sản xuất</h4>'+ (x.plans.length?x.plans.map(p=>fields([['Dòng lệnh',p.row],['SL yêu cầu',num(p.requested)],['Trạng thái',p.status||'Chưa biết'],['Khớp mã',({open:'Đơn mở',closed:'Đơn đóng',unmatched:'Chưa khớp',duplicate:'Mã đơn trùng'})[p.match]||'Chưa biết']])).join(''):empty('Chưa thấy lệnh sản xuất trong vùng đọc.'))+'<p class="cp-muted">SL yêu cầu không phải sản lượng may thực tế.</p></article>'+
 '<article><h4>Vật tư & chất lượng</h4>'+fields([['Chất liệu ghi trên đơn',x.orders.length===1?(o?.material||'Chưa biết'):'Cần đối chiếu mã'],['Tồn kho theo mã đơn','Chưa xác nhận được liên kết']])+ '<p class="cp-muted">Không suy ra tồn vải hoặc hàng lỗi bằng 0 từ tab trống.</p>'+go('ledger','Sổ vật tư')+'</article>'+
 '<article><h4>Giá thành & lợi nhuận</h4>'+fields([['Doanh thu trước VAT W',x.orders.length===1?money(o?.actualRevenue):'Chưa biết'],['Bản chi phí ERP',p?p.state==='reconciled'?'Đã đối chiếu':'Cần kiểm tra':'Chưa có bản ghi'],['Chi phí nội bộ',ledger?(x.local.length?x.local.length+' bản đã duyệt':'Chưa thấy bản đã duyệt'):'Chưa đọc được sổ'],['Lợi nhuận đối chiếu',fresh?money(x.profit):'Chờ nguồn khớp'],['Nguồn',fresh&&x.profitSource?x.profitSource:'Chưa xác nhận']])+
 (x.conflict?'<p class="cp-error">Hai nguồn chi phí lệch nhau. Không cộng hoặc chọn tùy ý.</p>':'')+'<p class="cp-muted">Không cộng chi phí ERP với sổ nội bộ. Tiền đã thu không suy ra từ doanh thu.</p></article></div>'+
 '<div class="cp-actions"><button class="button primary" id="cpPrepare" '+(!fresh?'disabled':'')+'>Chuẩn bị nhiệm vụ liên phòng ban</button><button class="button outline" data-ws-link="profit" data-order="'+esc(selected)+'">Đối chiếu giá thành</button><button class="button outline" data-cp-chat="production">Hỏi AI Sản xuất</button>'+go('meet','Mở phòng họp')+'</div>'+
 '<p class="cp-muted">Nhiệm vụ là bản nháp; chỉ được xử lý sau khi chủ xưởng duyệt. Không tự chỉnh ERP hay chốt ngày giao.</p>';
}
function render(){renderSource();renderMetrics();renderAlerts();renderInbox();renderOrders();}
async function read(path,key){const r=await fetch(path,{cache:'no-store'});const x=await r.json();if(!r.ok||x.status!=='success'||!(key in x))throw Error('Không đọc được');return x[key];}
export async function loadCockpit(){
 if(busy)return;busy=true;$('cpReload').disabled=true;$('cpReload').textContent='Đang đọc…';
 // Clear the previous result; if one store fails, show partial rather than silently mixing snapshots.
 executive=snapshot=ledger=null;errors=[];render();
 try{
  const result=await Promise.allSettled([read('/api/executive','data'),read('/api/operations','snapshot'),read('/api/ledger','data')]);
  [executive,snapshot,ledger]=result.map(r=>r.status==='fulfilled'?r.value:null);
  errors=result.flatMap((r,i)=>r.status==='rejected'?[['Báo cáo điều hành','ERP vận hành','Sổ nội bộ'][i]]:[]);
 }finally{busy=false;$('cpReload').disabled=false;$('cpReload').textContent='Làm mới';render()}
}
export function initCockpit(options){
 config=options;
 $('cpAgents').innerHTML=config.agents.map(a=>'<button class="cp-agent" data-cp-chat="'+esc(a.id)+'"><span>'+esc(a.initials)+'</span><div><b>'+esc(a.name)+'</b><small>'+esc(a.dept)+'</small></div></button>').join('');
 $('cpReload').onclick=loadCockpit;
 $('cpOrder').oninput=()=>{selected='';renderOrders()};
 $('cpClear').onclick=()=>{$('cpOrder').value='';selected='';renderOrders();$('cpOrder').focus()};
 $('page-cockpit').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.cpOrder){selected=b.dataset.cpOrder;$('cpOrder').value=selected;renderOrders();$('cpDetail').scrollIntoView({block:'nearest'});}
  if(b.dataset.cpChat)config.chat(b.dataset.cpChat,b.closest('#cpDetail')&&selected?'Kiểm tra tiến độ đơn '+selected:'');
  if(b.id==='cpPrepare'&&isFresh()&&selected){
   const code=selected;
   config.prepare({role:'director',priority:'urgent',title:'V10 · Phối hợp xử lý đơn '+code,request:'Đối chiếu mã '+code+' trên ERP mới nhất: sản xuất, kho/vật tư, giao hàng, giá thành và kiểm soát. Phân biệt ngày hẹn đã qua với xác nhận trễ thực tế; kiểm tra lệnh, SL đặt/giao, vật tư, chất lượng, chi phí đã đối chiếu. Nếu thiếu hãy ghi chưa biết, không cộng hai nguồn chi phí, không cam kết lịch giao. Đề xuất từng việc ưu tiên và người phụ trách để chủ xưởng duyệt. Chỉ đọc ERP, không sửa bảng tính, không thực hiện giao dịch.'});
  }
 });
 render();
}
