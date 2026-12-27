const $=id=>document.getElementById('ct'+id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=v=>v==null?'—':v.toLocaleString('vi-VN',{maximumFractionDigits:2});
const money=v=>v==null?'Chưa biết':n(v)+' đ';
const dt=v=>v?v.split('-').reverse().join('/'):'—';
const stamp=v=>v?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'}):'Chưa có bản đọc';
const datePlus=(s,i)=>new Date(Date.parse(s+'T00:00:00Z')+i*864e5).toISOString().slice(0,10);
const opt=(k,t,v)=>'<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(t)+'</option>';
const btn=(action,name,key='',primary=false)=>'<button type="button" class="button '+(primary?'primary':'outline')+'" data-ct="'+esc(action)+'" data-key="'+esc(key)+'">'+esc(name)+'</button>';
const nav=(page,name)=>'<button type="button" class="button outline" data-page="'+page+'">'+name+'</button>';
const card=(title,body,extra='')=>'<section class="panel ctBox"><header><h2>'+esc(title)+'</h2>'+extra+'</header>'+body+'</section>';
const field=(label,key,type='text',v='',att='required')=>'<label>'+esc(label)+'<input type="'+type+'" name="'+key+'" value="'+esc(v)+'" '+att+'></label>';
const num=(label,k,v='',min=0)=>field(label,k,'number',v,'required min="'+min+'" step="1"');
const row=(...a)=>'<div class="ctFlex">'+a.join('')+'</div>';
const block=(t,v,sub='',c='')=>'<div class="ctMetric '+c+'"><span>'+esc(t)+'</span><strong>'+esc(v)+'</strong><small>'+esc(sub)+'</small></div>';
const grid=(...x)=>'<div class="ctMetrics">'+x.join('')+'</div>';
const empty=t=>'<p class="ctHint">'+esc(t)+'</p>';
const actions=(...x)=>'<div class="ctActions">'+x.join('')+'</div>';
const archive=id=>btn('archive','Lưu trữ',id);
const titles={home:'Tổng hợp',quote:'Nhận đơn & báo giá',cash:'Dòng tiền',lead:'Cơ hội bán hàng',review:'Báo cáo AI'};
let reviewTarget='',d=null,tab='home',busy=false,edit='',preset=null,go,scene,opportunity='',listen=null;
const active=()=>[...d.leads,...d.flows,...d.quotes,...d.reviews,d.balance].filter(Boolean);
const byId=k=>active().find(x=>x.id===k);
function say(s,bad=false){$('Note').hidden=!s;$('Note').className=bad?'op-error':'ld-notice';$('Note').textContent=s}
function alerts(){
 const overdue=d.dispatch.filter(r=>r.risk==='past'),near=d.dispatch.filter(r=>r.risk==='near');
 const codes=rs=>rs.map(x=>x.code).slice(0,8).join(', ');
 const todo=[];
 if(!d.fresh)todo.push(['Chưa có nguồn ERP mới','Đồng bộ trước khi quyết định nhận đơn.','watch']);
 if(overdue.length)todo.push(['Đối chiếu ngày giao',codes(overdue)+' • Hạn đã qua, cần xác minh giao thực tế.','operations']);
 if(near.length)todo.push(['Kiểm tra tiến độ',codes(near)+' • Còn tối đa 3 ngày làm việc.','dispatch']);
 if(d.issues.length)todo.push(['Đối chiếu lệnh sản xuất',codes(d.issues)+' • Chưa khớp duy nhất với đơn.','operations']);
 if(!d.summary.activeLines)todo.push(['Bổ sung năng suất','Cần phiếu may đã duyệt và cấu hình chuyền.','workforce']);
 if(d.meetings.stages.review||d.meetings.stages.draft)todo.push(['Phòng họp AI',(d.meetings.stages.review||0)+' chờ nghiệm thu, '+(d.meetings.stages.draft||0)+' chờ duyệt.','meet']);
 if(d.cash.first)todo.push(['Dự kiến thiếu tiền',dt(d.cash.first)+' • Đối chiếu thu chi trước ngày này.','cash']);
 const follow=d.leads.filter(x=>x.body.next&&x.body.next<=d.day);
 if(follow.length)todo.push(['Theo dõi khách hàng',follow.length+' cơ hội đến hẹn hoặc quá ngày hẹn.','lead']);
 if(d.reviews.some(x=>x.state==='review'||x.state==='queued'&&x.outdated))todo.push(['Kiểm tra phân tích AI','Có kết quả chờ duyệt hoặc yêu cầu cần cập nhật.','review']);
 return todo;
}
function home(){
 const s=d.summary,c=d.cash;
 const urgent=d.dispatch.filter(o=>o.risk==='past'||o.risk==='near'||o.late);
 const focus=urgent.length?card('Đơn cần đối chiếu',urgent.slice(0,10).map(o=>'<div class="ctRow"><div><b>'+esc(o.code)+' · '+dt(o.due)+'</b><small>'+esc(o.eta?'Dự kiến '+dt(o.eta)+' • '+o.line:o.blocks.join(' • ')||'Chưa có dự báo')+'</small></div><span class="'+(o.risk==='past'||o.late?'ctRed':'')+'">'+(o.risk==='past'?'Qua ngày hẹn':o.late?'Dự kiến sau hạn':'Sát hạn')+'</span></div>').join(''),nav('dispatch','Xem lịch')):'';
 return grid(block('Đơn đang mở',d.source?s.open:'—',d.source?s.assigned+' đã xếp chuyền':'Cần đọc ERP'),block('Qua ngày hẹn',d.source?s.past:'—','Cần xác minh giao hàng','warn'),block('Sát hạn',d.source?s.near:'—','Trong 3 ngày làm việc'),block('Tiền cuối kỳ',money(c.rest),c.count+' khoản dự kiến • 90 ngày',c.first?'warn':''))+
 '<div class="ctSplit"><div>'+card('Việc cần xử lý',alerts().map(([t,v,p])=>'<div class="ctRow"><div><b>'+esc(t)+'</b><small>'+esc(v)+'</small></div>'+(titles[p]?btn('tab','Xem',p):nav(p,'Xem'))+'</div>').join('')||empty('Chưa ghi nhận việc cần xử lý.'))+focus+
 '</div><div>'+card('Nhận đơn mới',empty('Kiểm tra giá tối thiểu và ngày giao dự kiến trên phần công suất còn lại của chuyền.')+actions(btn('tab','Thử báo giá','quote',true),btn('tab','Theo dõi khách','lead')))+card('Điều hành sản xuất',row('<b>'+s.activeLines+' chuyền đủ dữ liệu</b>','<b>'+d.meetings.activeLessons+' bài học</b>')+actions(nav('dispatch','Lịch chuyền'),nav('ledger','Kho & chi phí'),nav('meet','Phòng họp AI'),nav('overview','Văn phòng 3D')))+
 card('Lợi nhuận đã đối chiếu',empty(money(d.profit.total)+' • '+d.profit.rows.length+' đơn có dữ liệu khớp. Chưa đại diện cho toàn xưởng.')+btn('tab','Xem dòng tiền','cash'))+'</div></div>';
}
function request(kind,id){
 const r=d.reviews.find(x=>x.reference===id&&x.kind===kind&&['queued','review'].includes(x.state));
 return r?btn('tab',r.outdated?'Cần cập nhật':r.state==='review'?'Xem phân tích':'Đang chờ AI','review'):btn('request','Giao AI phân tích',kind+':'+id);
}
function quote(){
 const q=byId(edit)?.body||{};
 return card(edit?'Cập nhật phương án':'Phương án nhận đơn',empty('Nhập tổng chi phí cả lô trước VAT. Khoản không phát sinh ghi 0. Mỗi phương án được thử riêng sau lịch hiện có và không giữ chỗ trên chuyền.')+
 '<form id="ctQuote" class="ctForm">'+field('Tên sản phẩm theo ERP','product','text',q.product,'required maxlength="120" list="ctProducts"')+'<datalist id="ctProducts">'+d.products.map(p=>opt(p,p)).join('')+'</datalist>'+field('Mã mẫu nếu có','model','text',q.model,'maxlength="40"')+num('Số lượng','qty',q.qty,1)+
 field('Ngày sẵn sàng may','ready','date',q.ready,'required min="'+d.day+'"')+field('Hạn giao','due','date',q.due,'required min="'+d.day+'"')+num('Ngày làm việc sau may','lag',q.lag)+
 '<label>Cơ hội liên quan<select name="opportunity">'+opt('','Không liên kết')+d.leads.map(x=>opt(x.id,x.body.company,q.opportunity||opportunity)).join('')+'</select></label>'+
 field('Biên lợi nhuận mục tiêu (%)','margin','number',q.margin==null?'':q.margin/100,'step="0.01" min="0" max="95" required')+
 '<h3>Chi phí cả lô (đồng)</h3>'+d.parts.map((t,i)=>num(t,'part'+i,q.parts?.[i])).join('')+
 '<div class="ctWide">'+actions('<button class="button primary">Tính và lưu phương án</button>',edit?btn('clear','Bỏ chỉnh sửa'):'')+'</div></form>')+
 d.quotes.map(x=>{const b=x.body,t=x.trial,p=t.price,lead=d.leads.find(l=>l.id===b.opportunity);
 return card(b.product+' · '+n(b.qty)+' sản phẩm',empty((b.model?b.model+' · ':'')+(lead?lead.body.company+' · ':'')+'Hạn '+dt(b.due)+' • Biên mục tiêu '+n(b.margin/100)+'%')+
 grid(block('Giá trước VAT / SP',money(p.unit),'Làm tròn lên'),block('Tổng chi phí',money(p.total),'Cả lô'),block('Lãi dự kiến',money(p.profit),'Doanh thu '+money(p.revenue)),block('Dự kiến giao',dt(t.eta),t.line?t.line+' • '+n(t.hours)+' giờ công':'Chưa đủ căn cứ',t.late?'warn':''))+
 empty(t.reason+(t.eta?' Đã tính '+b.lag+' ngày làm việc sau may.':'')+(t.unresolved?' Còn '+t.unresolved+' đơn chưa xếp, chưa trừ nhu cầu của các đơn này.':''))+(x.lessons.length?empty('Kinh nghiệm cùng mã mẫu • '+x.lessons.map(l=>l.lesson).join(' • ')):'')+
 actions(request('quote',x.id),btn('edit','Chỉnh sửa',x.id),btn('copy','Sao chép báo giá',x.id),archive(x.id)));
 }).join('');
}
function cash(){
 const c=d.cash,b=d.balance;
 return grid(block('Tiền đầu kỳ',money(c.open),c.asOf?'Ghi ngày '+dt(c.asOf):'Chưa ghi'),block('Thu dự kiến',money(c.receipts),'Trong 90 ngày'),block('Chi dự kiến',money(c.costs),'Trong 90 ngày'),block('Cuối kỳ',money(c.rest),c.first?'Âm từ '+dt(c.first):'Theo khoản đã nhập',c.first?'warn':''))+
 card('Dự báo 90 ngày',empty('Xác nhận số dư tại đầu ngày hôm nay. Nhập riêng từng khoản dự kiến thu hoặc chi. Công nợ, báo giá và lợi nhuận không tự chuyển thành tiền mặt. '+(c.past?c.past+' khoản cũ chưa lưu trữ, đã loại khỏi kỳ này.':''))+
 '<form id="ctBalance" class="ctActions">'+num('Số dư đầu ngày '+dt(d.day)+' (đ)','amount',c.open??'',-1e12)+'<button class="button outline">Xác nhận số dư</button></form>'+
 '<form id="ctFlow" class="ctForm">'+field('Tên khoản','label','text','','required maxlength="100"')+'<label>Loại<select name="direction"><option value="in">Thu</option><option value="out">Chi</option></select></label>'+num('Số tiền (đ)','amount','',1)+field('Ngày dự kiến','day','date',d.day,'required min="'+d.day+'" max="'+datePlus(d.day,89)+'"')+'<button class="button primary">Thêm khoản</button></form>',request('cash','cash'))+
 card('Số dư cuối ngày',empty(c.open==null?'Cần xác nhận số dư đầu ngày để dự báo.':c.first?'Số dư thấp nhất '+money(c.low)+'. Cần kiểm tra nguồn bù từ '+dt(c.first)+'.':'Chưa thấy số dư âm theo các khoản đã nhập. Chưa tính khoản chưa khai báo.')+
 '<div class="op-table-wrap"><table><thead><tr><th>Ngày</th><th>Thu</th><th>Chi</th><th>Cuối ngày</th></tr></thead><tbody>'+c.calendar.map(r=>'<tr><td>'+dt(r.date)+'</td><td>'+money(r.plus)+'</td><td>'+money(r.minus)+'</td><td class="'+(r.rest<0?'ctRed':'')+'">'+money(r.rest)+'</td></tr>').join('')+'</tbody></table></div>'+
 d.flows.map(x=>'<div class="ctRow"><span>'+dt(x.body.day)+' · '+esc(x.body.label)+' · '+(x.body.direction==='in'?'+':'−')+money(x.body.amount)+'</span>'+archive(x.id)+'</div>').join(''))+
 card('Lợi nhuận theo đơn',empty('Tổng đã đối chiếu '+money(d.profit.total)+' • '+d.profit.rows.length+' đơn. Ưu tiên ERP nếu hai nguồn khớp. Không cộng hai lần.'+(d.profit.conflicts.length?' Loại vì lệch số liệu: '+d.profit.conflicts.join(', '):''))+d.profit.rows.map(x=>row(esc(x.code)+' · '+x.source,'<b>'+money(x.value)+'</b>')).join(''),nav('operations','Đối chiếu'));
}
function lead(){
 const b=byId(edit)?.body||preset||{};
 return card(edit?'Cập nhật cơ hội':'Theo dõi cơ hội',empty('Tìm doanh nghiệp trong CRM hoặc Clay rồi chọn Theo dõi. Chỉ lưu thông tin nghiệp vụ trong Office, không gửi thư.')+
 '<form class="ctForm" id="ctLead">'+field('Doanh nghiệp','company','text',b.company)+field('Tên miền nếu có','domain','text',b.domain,'maxlength="140"')+'<label>Giai đoạn<select name="stage">'+d.stages.map(k=>opt(k,k,b.stage)).join('')+'</select></label>'+field('Hẹn theo dõi','next','date',b.next||d.day,'')+
 '<label class="ctWide">Nhu cầu / bước cần làm<input required name="need" maxlength="220" value="'+esc(b.need)+'" placeholder="Mẫu áo, sản lượng dự kiến, việc cần hỏi thêm"></label>'+actions('<button class="button primary">Lưu cơ hội</button>',edit||preset?btn('clear','Hủy'):'')+'</form>',nav('crm','Tìm khách trong CRM & Clay'))+
 d.leads.map(x=>{const l=x.body;return card(l.company,empty(l.source+' • '+l.stage+' • '+l.need)+(l.next?'<b class="'+(l.next<=d.day?'ctRed':'')+'">Hẹn '+dt(l.next)+'</b>':'')+actions(btn('edit','Cập nhật',x.id),...(!l.next?[]:[btn('quoteLead','Thử báo giá',x.id),request('lead',x.id)]),archive(x.id))) }).join('');
}
function review(){
 return card('Yêu cầu phân tích',empty('Chỉ các yêu cầu anh giao mới được đưa vào lượt ChatGPT tiếp theo. Nghiệm thu chỉ xác nhận báo cáo. Không tự liên hệ khách, thu chi hay chốt đơn.'))+
 (d.reviews.map(r=>{const x=byId(r.reference),t=x?.body?.company||x?.body?.product||'';
 return '<div data-control-review="'+esc(r.id)+'">'+card(titles[r.kind]+' · '+t,empty(({queued:'Chờ ChatGPT',review:'Chờ nghiệm thu',accepted:'Đã nghiệm thu',cancelled:'Đã hủy'})[r.state]+' • '+stamp(r.updated_at)+(r.outdated?' • Dữ liệu đã thay đổi hoặc quá cũ. Cần kiểm tra lại.':''))+(r.answer?'<p>'+esc(r.answer.analysis)+'</p><b>Đề xuất</b><p>'+esc(r.answer.action)+'</p>':'')+
 actions(r.state==='review'&&!r.outdated?btn('accept','Nghiệm thu',r.id,true):'',...(['queued','review'].includes(r.state)?[btn('cancel','Hủy yêu cầu',r.id)]:[]),btn('tab','Mở nghiệp vụ',r.kind)))+'</div>';}).join('')||empty('Chưa có yêu cầu phân tích.'));
}
function render(){
 $('Tabs').innerHTML=Object.keys(titles).map(k=>'<button type="button" data-ct="tab" data-key="'+k+'" aria-pressed="'+(tab===k)+'">'+titles[k]+'</button>').join('');
 $('Body').innerHTML=({home,quote,cash,lead,review})[tab]();
 $('Stamp').textContent='ERP • '+stamp(d.source)+(d.fresh?' • Bản đọc trong 2 giờ qua':' • Cần đồng bộ');
}
function change(k,record='',lead=null,opp=''){tab=k;edit=record;preset=lead;opportunity=opp;render();$('Tabs').scrollIntoView({block:'nearest'})}
async function run(body){
 if(busy)return;busy=true;$('Panel').inert=true;say('');let saved=false;
 try{
  if(body){
   const r=await fetch('/api/control',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
   const j=await r.json();if(!r.ok||!j.saved)throw Error(j.error||'Chưa lưu được.');saved=true;
  }
  const r=await fetch('/api/control',{cache:'no-store'}),j=await r.json();if(!r.ok)throw Error(j.error||'Không đọc được dữ liệu.');
  d=j;$('Stop').click();$('Reply').textContent='Hỏi theo mã đơn hoặc về lịch chuyền, dòng tiền, lợi nhuận và cơ hội bán hàng.';$('Speak').disabled=true;scene(d.rooms,d.reviews);edit='';opportunity='';
  if(body){preset=null;if(body.action==='request')tab='review'}
  render();
  if(reviewTarget){
   const target=[...$('Body').querySelectorAll('[data-control-review]')].find(e=>e.dataset.controlReview===reviewTarget);
   target?.scrollIntoView({block:'center'});reviewTarget='';
  }
  if(saved){say('Đã lưu vào Office.');if(body.kind==='quote'&&body.action==='save')$('Body').querySelector('[data-ct=copy][data-key="'+body.id+'"]')?.closest('section')?.scrollIntoView({block:'nearest'})}
 }catch(e){say((saved?'Đã gửi thay đổi, cần tải lại. ':'')+e.message,true);if(!saved&&!body){d=null;$('Reply').textContent='Chưa xác nhận nguồn.';$('Speak').disabled=true;$('Body').replaceChildren();$('Stamp').textContent='Chưa xác nhận nguồn';$('Tabs').replaceChildren()}}
 finally{busy=false;$('Panel').inert=false}
}
export function loadControl(){return run()}
export function initControl(navigate,onScene){
 go=navigate;scene=onScene;
 $('Reload').onclick=()=>run();
 document.addEventListener('arden-review',e=>{tab='review';reviewTarget=e.detail;edit='';go('control')});
 document.addEventListener('arden-follow',e=>{tab='lead';preset=e.detail;edit='';go('control')});
 $('Panel').addEventListener('submit',e=>{
  e.preventDefault();if(!d||busy)return;
  const f=e.target,x=Object.fromEntries(new FormData(f)),kind=f.id.slice(2).toLowerCase();
  let body=x,old=kind==='balance'?d.balance:byId(edit);
  if(kind==='quote')body={qty:+x.qty,margin:Math.round(+x.margin*100),product:x.product,model:x.model,ready:x.ready,due:x.due,lag:+x.lag,parts:d.parts.map((_,i)=>+x['part'+i]),opportunity:x.opportunity};
  if(kind==='flow'||kind==='balance')body.amount=+body.amount;
  if(kind==='lead')body.source=old?.body.source||preset?.source||'Nội bộ';
  run({action:'save',kind,id:old?.id||(kind==='balance'?'balance':crypto.randomUUID()),revision:old?.revision??0,body});
 });
 $('Panel').onclick=async e=>{
  const b=e.target.closest('[data-ct]');if(!b||busy||!d)return;
  const {ct:a,key:k}=b.dataset,x=byId(k);say('');
  if(a==='tab')change(k);
  else if(a==='edit')change(tab,k);
  else if(a==='clear')change(tab);
  else if(a==='quoteLead')change('quote','',null,k);
  else if(a==='copy'){
   const m=x.body,p=x.trial.price;
   try{await navigator.clipboard.writeText('Arden • Báo giá tham khảo\n'+m.product+' • '+n(m.qty)+' sản phẩm\nĐơn giá trước VAT '+money(p.unit)+'\nTổng trước VAT '+money(p.revenue)+'\nNgày giao cần xác nhận với xưởng.');say('Đã sao chép báo giá tham khảo, chưa gửi khách.')}catch{say('Trình duyệt chưa cho phép sao chép.',true)}
  }else if(a==='request'){const [kind,id]=k.split(':');run({action:a,kind,id})}
  else if(['cancel','accept','archive'].includes(a)&&confirm(a==='archive'?'Lưu trữ và loại hồ sơ này khỏi tính toán?':a==='cancel'?'Hủy yêu cầu phân tích?':'Nghiệm thu báo cáo nội bộ?'))run({action:a,id:k,revision:x.revision});
 };
 setupVoice();
}

export function assistantReply(data,query){
 const q=query.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
 if(/chuyen khoan|chuyen tien|thanh toan|gui (thu|tin|mail|email)|duyet don|chot don|xoa |dat hang/.test(q))return 'Tôi chỉ tra cứu. Không thực hiện thay đổi hay gửi thông tin.';
 if(!data)return 'Chưa tải được dữ liệu điều hành.';
 const s=data.summary,c=data.cash,code=q.match(/\bd\s*n\s*\d+\b/)?.[0].replace(/\s/g,'').toUpperCase();
 const caveat=data.fresh?'':'Nguồn ERP cần cập nhật. ';
 if(code){
  const o=data.dispatch.find(x=>x.code===code);
  return caveat+(o?code+' • Hẹn '+dt(o.due)+'. '+(o.eta?'Dự kiến '+dt(o.eta)+' trên '+o.line:'Chưa dự báo được ngày giao. '+o.blocks.join(', '))+(o.risk==='past'?' Hạn đã qua, cần xác minh giao thực tế.':''):'Không thấy '+code+' trong danh sách đơn đang mở.');
 }
 if(/dong tien|so du|thieu tien|thu chi/.test(q))return c.open==null?'Chưa xác nhận số dư đầu ngày.':'Cuối 90 ngày dự kiến còn '+money(c.rest)+'. '+(c.first?'Dự kiến âm từ '+dt(c.first):'Chưa thấy số dư âm theo các khoản đã nhập.');
 if(/loi nhuan|tien lai/.test(q))return caveat+'Lợi nhuận đã đối chiếu của '+data.profit.rows.length+' đơn là '+money(data.profit.total)+'.';
 if(/co hoi|khach|cham soc/.test(q))return data.leads.filter(x=>x.body.next&&x.body.next<=data.day).length+' cơ hội đến hạn theo dõi.';
 if(/bao gia|nhan don/.test(q))return data.quotes.length+' phương án báo giá. Mở Nhận đơn & báo giá để kiểm tra từng phương án.';
 if(/nghiem thu|cho duyet/.test(q))return data.reviews.filter(x=>x.state==='review').length+' báo cáo điều hành và '+(data.meetings.stages.review||0)+' cuộc họp chờ nghiệm thu.';
 if(!data.source)return 'Chưa có dữ liệu ERP.';
 if(/qua han|tre han|sat han|gan han|giao hang|qua ngay hen/.test(q)){
  const past=/qua han|tre han|qua ngay hen/.test(q),rows=data.dispatch.filter(o=>o.risk===(past?'past':'near'));
  return caveat+rows.length+(past?' đơn qua ngày hẹn, cần xác minh giao thực tế. ':' đơn trong 3 ngày làm việc tới. ')+rows.slice(0,10).map(o=>o.code).join(', ');
 }
 if(/chuyen|san xuat|don hang|tong hop/.test(q))return caveat+s.open+' đơn mở, '+s.assigned+' đã xếp chuyền, '+s.activeLines+' chuyền đủ dữ liệu.';
 return 'Tôi chỉ tra cứu. Anh có thể hỏi về đơn hàng, mã DN, chuyền may, đơn sát hạn, dòng tiền, lợi nhuận hoặc cơ hội bán hàng.';
}
function setupVoice(){
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition,synth=window.speechSynthesis;
 const out=$('Reply'),field=$('Voice'),mic=$('Mic'),speak=$('Speak');
 const reply=t=>{out.textContent=t;speak.disabled=!synth||!window.SpeechSynthesisUtterance};
 const ask=()=>reply(assistantReply(d,field.value));
 $('Ask').onclick=ask;
 field.onkeydown=e=>{if(e.key==='Enter')ask()};
 mic.disabled=!Recognition;
 if(!Recognition)mic.textContent='Micro không hỗ trợ';
 mic.onclick=()=>{
  if(listen)return;
  try{
   synth?.cancel();const a=listen=new Recognition();a.lang='vi-VN';a.continuous=false;a.interimResults=false;
   a.onresult=e=>{if(listen===a){field.value=e.results[0][0].transcript;ask()}};
   a.onerror=()=>{if(listen===a)reply('Không nhận được giọng nói. Anh có thể nhập câu hỏi.')};
   a.onend=()=>{if(listen===a){listen=null;mic.disabled=false;if(out.textContent==='Đang nghe…')reply('Chưa nghe rõ. Anh thử nhập câu hỏi.')}};
   a.start();mic.disabled=true;out.textContent='Đang nghe…';speak.disabled=true;
  }catch{listen=null;mic.disabled=false;reply('Không bật được micro. Anh có thể gõ câu hỏi.')}
 };
 speak.onclick=()=>{synth.cancel();const u=new SpeechSynthesisUtterance(out.textContent);u.lang='vi-VN';u.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))say('Thiết bị chưa đọc được tiếng Việt.',true)};synth.speak(u)};
 $('Stop').onclick=()=>{const a=listen;listen=null;a?.abort();mic.disabled=!Recognition;synth?.cancel();if(a)out.textContent='Đã dừng nghe.'};
 document.addEventListener('arden-stop',()=>$('Stop').click());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)$('Stop').click()});
}
