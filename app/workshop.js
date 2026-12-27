// V30 | Plan and review within the current private Office.
const $=s=>document.getElementById('ws'+s);
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escapeHtml, number=v=>Number.isFinite(v)?v.toLocaleString('vi-VN',{maximumFractionDigits:3}):'—',cash=v=>Number.isFinite(v)?number(v)+' đ':'Chưa biết';
const date=v=>v?v.split('-').reverse().join('/'):'—';
const time=v=>v?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'}):'Chưa có bản đọc';
const pct=v=>Number.isFinite(v)?number(v)+'%':'—';
const tabs={profit:'Lãi theo đơn',capacity:'Năng suất',memory:'Kinh nghiệm',supply:'Vật tư & nhà cung cấp',trial:'Thử nhận đơn',audit:'Nhật ký & quyền AI'};
const modules={office:'Điều phối AI',watch:'Giám sát',ledger:'Sổ vận hành',control:'Điều hành',meetings:'Phòng họp',dispatch:'Lịch chuyền',workforce:'Nhân sự',pause:'Quyền AI',lesson:'Kinh nghiệm',supplier:'Nhà cung cấp',need:'Định mức'};
const labels={matched:'Đã đối chiếu',missing:'Thiếu chi phí hoặc số giao',conflict:'Chi phí lệch',duplicate:'Trùng mã',open:'Đang mở',stale:'Cần đồng bộ',reconciled:'Đã khớp',provisional:'Tạm tính',changed:'Cần kiểm tra lại',ambiguous:'Trùng phiên bản',review:'Cần kiểm tra',approved:'Đã duyệt',retired:'Ngừng dùng',draft:'Chờ duyệt',paused:'Tạm dừng',running:'Đang nhận việc',processing:'Đang xử lý',queued:'Chờ AI',accepted:'Đã nghiệm thu',cancelled:'Đã hủy',saved:'Đã lưu',failure:'Có lỗi',success:'Thành công',voided:'Đã hủy'};
const acts={approve:'Duyệt',accept:'Nghiệm thu',return:'Yêu cầu làm lại',cancel:'Hủy',archive:'Lưu trữ',void:'Hủy phiếu',job:'Tạo nhiệm vụ',create:'Tạo hồ sơ',draft:'Tạo nháp',request:'Yêu cầu phân tích',retire:'Ngừng sử dụng',save:'Lưu',ask:'Yêu cầu phản biện',team:'Lưu chuyền',staff:'Lưu nhân sự',claim_office_job:'Nhận nhiệm vụ',complete_office_job:'Nộp kết quả',post_meeting_turn:'Đóng góp cuộc họp',submit_control_review:'Nộp phân tích',save_watch_ai_brief:'Báo cáo giám sát',save_office_daily_brief:'Báo cáo điều hành',chatgpt_import:'Đồng bộ ERP',settings_recheck:'Kiểm tra lại cấu hình',manual_live:'Đọc ERP',source_read:'Đọc nguồn',line:'Cấu hình chuyền',order:'Cấu hình đơn',capacity:'Công suất',demand:'Nhu cầu'};
const button=(text,op,key='',primary=false)=>'<button type="button" class="button '+(primary?'primary':'outline')+'" data-ws="'+e(op)+'" data-key="'+e(key)+'">'+e(text)+'</button>';
const nav=(page,name)=>'<button type="button" class="button outline" data-page="'+e(page)+'">'+e(name)+'</button>';
const link=(tab,name)=>'<button type="button" class="button outline" data-ws-link="'+tab+'">'+e(name)+'</button>';
const group=(...x)=>'<div class="ws-actions">'+x.join('')+'</div>';
const hint=t=>'<p class="ws-hint">'+e(t)+'</p>';
const card=(t,body,extra='')=>'<section class="panel ws-card"><header><h2>'+e(t)+'</h2>'+extra+'</header>'+body+'</section>';
const empty=(title,description,actions='')=>'<div class="ws-empty"><b>'+e(title)+'</b>'+hint(description)+actions+'</div>';
const stat=(label,v,meta='')=>'<article><span>'+e(label)+'</span><strong>'+e(v)+'</strong><small>'+e(meta)+'</small></article>';
const stats=(...items)=>'<div class="ws-stats panel">'+items.join('')+'</div>';
const tag=(s,c='')=>'<span class="ws-tag '+c+'">'+e(s)+'</span>';
const field=(label,k,type='text',v='',att='required')=>'<label>'+e(label)+'<input name="'+k+'" type="'+type+'" value="'+e(v)+'" '+att+'></label>';
const amount=(t,k,v='',min=0,max=1e12,step=1)=>field(t,k,'number',v,'required min="'+min+'" max="'+max+'" step="'+step+'" inputmode="'+(step<1?'decimal':'numeric')+'"');
const option=(k,t,v)=>'<option value="'+e(k)+'" '+(k===v?'selected':'')+'>'+e(t)+'</option>';
const select=(label,k,options,att='required')=>'<label>'+e(label)+'<select name="'+k+'" '+att+'>'+options+'</select></label>';
const form=(kind,body,submit)=>'<form data-form="'+kind+'" class="ws-form">'+body+'<div class="ws-all"><button class="button primary" type="submit">'+e(submit)+'</button></div></form>';
const table=(heads,rows,alt='Chưa có dữ liệu.')=>!rows.length?hint(alt):'<div class="ws-table" tabindex="0"><table><thead><tr>'+heads.map(t=>'<th scope="col">'+e(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
let d=null,tab='profit',activeCode='',filter='',needle='',model='',options=null,history=null,area='',page=0,busy=false,seq=0,results=null,variants=[{}],pending=null;
function note(message='',bad=false){$('Notice').hidden=!message;$('Notice').className=bad?'ws-notice danger':'ws-notice';$('Notice').textContent=message;if(bad)$('Notice').scrollIntoView({block:'nearest'})}
async function read(path,b){
 const res=await fetch('/api/workshop'+path,{cache:'no-store',...(b?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}:{})});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data||(!data.data&&!data.saved))throw Error(data?.error||'Không thể xác nhận dữ liệu. Kiểm tra lại kết nối Office.');
 return data;
}
function proof(){
 const p=d.profits;
 return stats(stat('Lợi nhuận trước VAT',cash(p.profit),p.matched+' / '+p.rows.length+' mã đủ căn cứ'),stat('Doanh thu đã đối chiếu',cash(p.revenue),'Chỉ tính các mã đủ dữ liệu'),stat('Chi phí đã đối chiếu',cash(p.cost),'Mỗi mã dùng một nguồn'),stat('Cần kiểm tra',number(p.conflicts)+' lệch',p.matched?number(p.losses)+' mã lỗ đã xác minh':'Chưa thể xác định lãi, lỗ'))+
 card('Đối chiếu theo mã đơn','<div class="ws-toolbar">'+field('Tìm mã hoặc sản phẩm','lookup','search',needle,'id="wsLookup" placeholder="Nhập mã đơn hoặc tên hàng" autocomplete="off"')+
 select('Trạng thái','filter',option('','Tất cả')+Object.keys(labels).slice(0,6).map(s=>option(s,labels[s],filter)).join(''),'id="wsFilter"')+'</div><div id="wsOrderList"></div>',button('Nhập chi phí','ledger','cost'))+
 '<div id="wsDetail"></div>';
}
function proofTable(all=false){
 const rows=d.profits.rows.filter(r=>(!filter||r.status===filter)&&[r.code,r.product].join(' ').toLocaleLowerCase('vi').includes(needle.trim().toLocaleLowerCase('vi')));
 const item=rows.find(r=>r.code===activeCode);
 const list=all?rows:rows.slice(0,20);
 if(item&&!list.includes(item))list.unshift(item);
 $('OrderList').innerHTML=table(['Đơn hàng','SL giao','Doanh thu W','Chi phí','Lợi nhuận','Biên','Tình trạng'],list.map(r=>[
  '<button type="button" class="ws-code" data-ws="order" data-key="'+e(r.code)+'">'+e(r.code)+'</button><small>'+e(r.product||'Chưa khớp')+'</small>',number(r.delivered),cash(r.revenue),cash(r.cost),'<b class="'+(r.profit<0?'ws-loss':'')+'">'+cash(r.profit)+'</b>',pct(r.margin),tag(labels[r.status],r.status==='matched'?'good':r.status==='conflict'?'bad':'')]),'Không tìm thấy đơn phù hợp.')+
  (rows.length>list.length?'<div class="ws-paging">'+hint('Đang xem '+list.length+' / '+rows.length+' mã.')+button('Xem tất cả','all')+'</div>':'');
 const node=$('Detail');node.innerHTML='';
 if(!item)return;
 const r=item;
 node.innerHTML=card(r.code+' · '+(r.product||'Kiểm tra mã'),group(tag(labels[r.status],r.status==='matched'?'good':''),tag('Giá thành / SP · '+cash(r.unitCost)),tag('Nguồn tính · '+(r.source==='V9'?'Sổ nội bộ':r.source||'Chưa đủ')))+
 (r.issues.length?hint(r.issues.join(' ')):'')+
 table(['Khoản mục','Arden_ChiPhi','Sổ đã duyệt','ERP trừ sổ'],d.profits.parts.map((name,i)=>{
  const a=r.erp?.parts?.[i],b=r.book?.parts?.[i];return [e(name),cash(a),cash(b),Number.isFinite(a)&&Number.isFinite(b)?cash(a-b):'—'];
 }).concat([['<b>Tổng</b>',cash(r.erp?.total),cash(r.book?.total),Number.isFinite(r.erp?.total)&&Number.isFinite(r.book?.total)?cash(r.erp.total-r.book.total):'—']]))+
 hint('ERP · '+(labels[r.erp?.state]||'Chưa có bản ghi')+'   /   Sổ · '+(labels[r.book?.state]||'Chưa có bản duyệt')+'. '+(r.erp?.flags||[]).join(' '))+
 hint('Ưu tiên chi phí ERP đã khớp. Khi cả hai nguồn hợp lệ nhưng lệch tổng hoặc từng khoản trên 1 đ, mã này được loại khỏi tổng lãi.')+
 group(button('Mở phiếu chi phí','ledger','cost:'+r.code,true),button('Hỏi kế toán','chat','accounting'),nav('operations','Kiểm tra ERP')));
}
function lineTable(list){
 return table(['Chuyền','Số phiếu','SP / giờ công','Công / SP','Công dự tính','Bắt đầu','Giao dự kiến','So với hạn'],list.map(r=>[e(r.line),number(r.samples),number(r.rate),cash(r.unitWage),cash(r.wage),date(r.start),date(r.eta),r.late?tag('Sau hạn','bad'):tag('Trong hạn','good')]),'Chưa có năng suất cùng sản phẩm đủ để so sánh.');
}
function capacity(){
 const c=d.capacity,s=c.summary;
 const all=c.lines;
 return stats(stat('Chuyền có dữ liệu',number(s.activeLines),'Đã cấu hình và có phiếu may'),stat('Đơn xếp được',d.fresh?number(s.assigned):'—',d.readAt?s.open+' đơn mở':'Chưa đọc ERP'),stat('Chờ xác minh',d.readAt?number(s.waiting):'—','Kiểm tra lệnh và vật tư'),stat('Dự kiến sau hạn',s.assigned?number(s.late):'—','Chỉ trên lịch đã tính'))+
 card('Năng suất may trong 28 ngày',hint('Từ '+date(c.since)+' đến '+date(d.day)+'. Tính trên phiếu công may đã duyệt có sản lượng. Tiền công trên mỗi sản phẩm là bình quân, chưa bao gồm các chi phí khác.')+
 (all.length?table(['Chuyền','Số người hoạt động','Số phiếu','Sản lượng ghi công','Giờ công','SP / giờ công','Công / SP'],all.map(l=>[e(l.code),number(l.members),number(l.n),number(l.qty),number(l.minutes===null?null:l.minutes/60),number(l.rate),cash(l.unitWage)])):
 empty('Chưa có chuyền hoạt động','Tạo chuyền và nhân sự, sau đó duyệt phiếu ca và công đoạn may để có năng suất thực tế.',group(nav('workforce','Mở nhân sự'),nav('dispatch','Cấu hình chuyền')))),nav('workforce','Phiếu nhân công'))+
 (all.length?card('Giờ công còn trống theo ngày',hint('Theo lịch đề xuất hiện tại, đã trừ các đơn xếp được. Ô trống là chưa đủ dữ liệu hoặc chuyền chưa sẵn sàng.')+
 '<div class="ws-load">'+all.map(l=>'<div><b>'+e(l.code)+'</b>'+l.available.map((v,i)=>'<div><span>'+date(c.days[i]).slice(0,5)+'</span><strong>'+number(v===null?null:wsRound(v/60))+'</strong><meter min="0" max="'+(l.minuteLimit||1)+'" value="'+(v??0)+'" '+(v===null?'hidden':'')+' aria-label="Phút còn trống '+date(c.days[i])+'"></meter></div>').join('')+'</div>').join('')+'</div>',nav('dispatch','Lịch chuyền')):'')+
 card('So sánh chuyền theo đơn',hint('Giữ chỗ các đơn khác đã xếp. Ưu tiên trong hạn, sau đó so tiền công may theo cùng sản phẩm. Các phương án được thử riêng, không tự đổi lịch.')+
 (c.rows.map(r=>'<details class="ws-fold"><summary><b>'+e(r.code)+'</b> · '+e(r.product)+' <span>'+e(r.current?'Chuyền '+r.current+' · '+date(r.eta):r.blocks[0]||'Cần đối chiếu')+'</span></summary>'+
 (r.blocks.length?hint(r.blocks.join('. ')):'')+(r.locked?hint('Đơn đã được giới hạn ở chuyền '+r.locked+'.'):'')+
 (r.options.length?hint('Phương án ưu tiên · '+r.options[0].line+(r.saving>0?' · Có thể giảm '+cash(r.saving)+' tiền công so với chuyền hiện tại.':'')+' · SL còn may '+number(r.qty))+lineTable(r.options):r.current?hint('Thiếu phiếu cùng sản phẩm để tính chi phí chuyền.'):'')+
 group(nav('dispatch','Đối chiếu điều phối'),button('Sổ sản lượng','ledger','progress:'+r.code))+'</details>').join('')||hint(d.readAt?'Chưa có đơn mở trong phạm vi đọc.':'Cần đồng bộ ERP để kiểm tra đơn mở.'))+
 (c.issues.length?hint('Lệnh cần đối chiếu riêng · '+c.issues.map(i=>i.code).join(', ')):''));
}
const wsRound=n=>Math.round(n*100)/100;
const kinds={supplier:'Báo giá vật tư',need:'Định mức đơn',lesson:'Kinh nghiệm mẫu'};
function describe(r){
 const b=r.body;
 if(r.kind==='lesson')return [b.model+' · '+b.category,b.lesson];
 if(r.kind==='need')return [b.order+' · '+b.code,number(b.units)+' SP còn cần cấp × '+number(b.perUnit/1000)+' '+b.unit+'/SP · hao hụt '+pct(b.waste/100)+' · cần trước '+date(b.by)];
 return [b.supplier+' · '+b.code,cash(b.price)+' / '+b.unit+' · tối thiểu '+number(b.min/1000)+' '+b.unit+' · '+b.lead+' ngày · đến '+date(b.valid)];
}
function entries(rows){
 return rows.map(r=>{
  const [name,description]=describe(r);
  return '<article class="ws-entry"><div><b>'+e(name)+'</b> '+tag(labels[r.state],r.state==='approved'?'good':'')+'<p>'+e(description)+'</p><small>'+e(kinds[r.kind])+' · '+time(r.at)+' · '+e(r.id.slice(3,11))+'</small></div>'+
  group(r.state==='draft'?button('Xem và duyệt','approve',r.id,true):'',r.kind!=='lesson'?button('Lập bản mới','copy',r.id):'',button(r.state==='approved'?'Ngừng dùng':'Hủy nháp','retire',r.id))+'</article>';
 }).join('')||hint('Chưa có hồ sơ phù hợp.');
}
function memory(){
 return '<div class="ws-split">'+card('Thêm kinh nghiệm theo mã mẫu',hint('Chỉ bài đã duyệt mới được đưa vào cuộc họp và phương án báo giá đúng mã mẫu. Không nhập thông tin liên hệ, tên khách hay bí mật.')+
 form('lesson',field('Mã mẫu','model','text','','required maxlength="40" placeholder="Mã mẫu nội bộ"')+
 select('Nhóm','category',['Kỹ thuật','Chất lượng','Sản xuất','Vật tư','Giá thành','Giao hàng'].map(t=>option(t,t)).join(''))+
 '<label class="ws-all">Kinh nghiệm áp dụng<textarea name="lesson" rows="5" required minlength="6" maxlength="600" placeholder="Công đoạn, điều cần kiểm tra và cách xử lý đã xác minh"></textarea></label>','Lưu nháp'))+
 card('Tra cứu kinh nghiệm',field('Lọc đúng mã mẫu','modelFilter','search',model,'id="wsFindModel" placeholder="Để trống để xem tất cả"')+'<div id="wsRecall"></div>',nav('meet','Phòng họp AI'))+'</div>'+
 card('Hồ sơ do chủ xưởng nhập',entries(d.entries.filter(r=>r.kind==='lesson')));
}
function recall(){
 const found=d.library.filter(r=>!model.trim()||r.model===model.trim().toUpperCase());
 $('Recall').innerHTML=found.map(x=>'<article class="ws-entry"><div><b>'+e(x.model)+' · '+e(x.code)+'</b><p>'+e(x.lesson)+'</p><small>'+e(x.manual?'Chủ xưởng duyệt':'Họp đã nghiệm thu')+' · '+time(x.learnedAt)+'</small></div></article>').join('')||hint('Chưa có kinh nghiệm được duyệt cho mã này.');
}
function supply(){
 const pick=select('Vật tư đã duyệt','code',option('','Chọn vật tư')+d.materials.map(m=>option(m.code,m.code+' · '+m.name+' ('+m.unit+')')).join(''));
 const list=d.entries.filter(r=>['supplier','need'].includes(r.kind));
 const catalog=card('Nhu cầu và phương án nhập',hint('Mỗi mã vật tư dùng một nguồn nhu cầu. Ưu tiên định mức còn hiệu lực theo đơn, hoặc dùng tổng nhu cầu V10 nếu chưa có định mức. Chỉ tính lượng còn cần cấp, không cộng hai nguồn.')+
 (d.materials.map(m=>'<article class="ws-material"><header><h3>'+e(m.code)+' · '+e(m.name)+' ('+e(m.unit)+')</h3>'+tag(m.gap===null?'Chưa rõ nhu cầu':m.gap>0?'Thiếu dự kiến '+number(m.gap)+' '+e(m.unit):'Đủ theo nhu cầu đã khai',m.gap===null?'':m.gap?'bad':'good')+'</header>'+
 hint('Tồn sổ duyệt '+number(m.balance)+' '+m.unit+' · Nhu cầu '+(m.qty===null?'chưa biết':number(m.qty)+' '+m.unit)+(m.source==='orders'?' theo các đơn đã khai':m.source==='watch'?' theo V10':'')+(m.requiredBy?' · Ngày cần sớm nhất '+date(m.requiredBy):''))+
 (m.invalid?hint('Có '+m.invalid+' định mức quá 48 giờ hoặc không khớp nguồn. Đối chiếu, ngừng bản cũ và duyệt lại trước khi tính.'):'')+
 (m.detail.length?hint(m.detail.map(r=>r.order+' · '+(r.valid?number(r.qty)+' '+m.unit:'cần xác minh')).join('   /   ')):'')+
 (m.suppliers.length?table(['Nhà cung cấp','Đơn giá','Tối thiểu','Dự kiến nhận','Lượng đề xuất','Dự chi','Đánh giá'],m.suppliers.map(r=>[e(r.supplier),cash(r.price),number(r.min),date(r.arrival),number(r.qty),cash(r.total),r.expired?tag('Hết hiệu lực','bad'):r.late===null?tag('Chưa có mốc cần'):r.late?tag('Sau ngày cần','bad'):tag('Kịp theo khai báo','good')])):hint('Chưa có báo giá được duyệt cho mã và đơn vị này.'))+'</article>').join('')||
 empty('Chưa có tồn đầu được duyệt','Ghi nhận mã, đơn vị và số kiểm kho thực tế trong Sổ vận hành, rồi kiểm tra và duyệt phiếu.',button('Mở sổ kho','ledger','material',true)))+
 hint('Lượng đề xuất đã xét mức đặt tối thiểu. Thời gian giao tính theo ngày lịch từ hôm nay. Dự chi chỉ tính đơn giá vật tư, chưa gồm phí khác. Không phát sinh đơn mua.'),nav('watch','Nhu cầu V10'));
 const forms=d.materials.length?'<div class="ws-split">'+card('Báo giá nhà cung cấp',form('supplier',field('Tên hoặc mã nhà cung cấp','supplier','text','','required maxlength="75"')+pick+amount('Giá / đơn vị (đ)','price','',1,1e9)+amount('Lượng đặt tối thiểu','min','',0,1e6,.001)+amount('Số ngày giao','lead','',0,365)+field('Hiệu lực đến','valid','date','','required min="'+d.day+'"'),'Lưu báo giá nháp'))+
 card('Định mức cần cấp theo đơn',!d.fresh?hint('Cần ERP và giám sát khớp nguồn.'):!d.orders.length?hint('Cần đơn mở và lệnh sản xuất duy nhất, trùng tên sản phẩm.'):form('need',
 select('Đơn và SL yêu cầu','order',option('','Chọn đơn')+d.orders.map(o=>option(o.code,o.code+' · '+o.product+' · '+number(o.requested)+' SP')).join(''))+pick+
 amount('Số SP còn cần cấp vật tư','units','',1,1e7)+amount('Định mức / SP','perUnit','',.001,100000,.001)+amount('Hao hụt (%)','waste','',0,100,.01)+field('Ngày cần vật tư','by','date','','required min="'+d.day+'"'),'Lưu định mức nháp'))+'</div>':'';
 return catalog+forms+card('Báo giá và định mức đã nhập',hint('Một báo giá đang dùng cho mỗi nhà cung cấp và mã vật tư. Một định mức đang dùng cho mỗi đơn và mã vật tư. Ngừng bản cũ trước khi duyệt bản thay thế.')+entries(list));
}
function variantCard(v,i){
 return '<fieldset class="ws-variant"><legend>Phương án '+String.fromCharCode(65+i)+'</legend>'+
 '<div class="ws-form">'+
 field('Tên sản phẩm theo ERP','product','text',v.product,'required maxlength="120" list="wsProducts"')+
 field('Mã mẫu nếu có','model','text',v.model,'maxlength="40"')+amount('Số lượng','qty',v.qty,1,1e7)+
 field('Sẵn sàng may','ready','date',v.ready,'required min="'+d.day+'"')+field('Hẹn giao','due','date',v.due,'required min="'+d.day+'"')+
 amount('Ngày làm việc sau may','lag',v.lag,0,30)+amount('Biên lợi nhuận mục tiêu (%)','margin',v.margin==null?'':v.margin/100,0,95,.01)+
 field('Giá thử / SP trước VAT (đ)','price','number',v.price??'','min="1" max="10000000000" step="1" placeholder="Để trống dùng giá mục tiêu"')+
 '<b class="ws-all">Chi phí cả lô trước VAT (đ)</b>'+
 d.profits.parts.map((t,j)=>amount(t,'p'+j,v.parts?.[j])).join('')+'</div>'+
 group(variants.length<3?button('Nhân đôi phương án','duplicate',i):'',variants.length>1?button('Bỏ phương án','remove',i):'')+'</fieldset>';
}
function trialOutput(){
 const t=results;if(!t)return '';
 return card('So sánh phương án',hint('Cùng một lịch nền. Mỗi phương án được tính riêng, không giữ chỗ. '+(t.unplanned||t.unmatched?'Còn '+t.unplanned+' đơn chờ xếp và '+t.unmatched+' lệnh cần đối chiếu. Công suất có thể thấp hơn dự kiến.':''))+
 table(['Phương án','Giá hòa vốn / SP','Giá mục tiêu / SP','Giá thử / SP','Lãi dự kiến','Biên','Ngày dự kiến'],t.rows.map((r,i)=>['<b>'+String.fromCharCode(65+i)+'</b> · '+number(r.qty)+' SP',cash(r.breakEven),cash(r.minimum),cash(r.unit),cash(r.profit),tag(pct(r.margin),r.meets?'good':'bad'),date(r.options[0]?.eta)]))+
 t.rows.map((r,i)=>'<article class="ws-material"><h3>'+String.fromCharCode(65+i)+' · '+e(r.product)+'</h3>'+hint('Doanh thu '+cash(r.revenue)+' · Chi phí '+cash(r.total)+' · '+(r.meets?'Đạt biên mục tiêu.':'Chưa đạt biên mục tiêu.')+' '+r.timing)+
 (r.options.length?lineTable(r.options):'')+(r.lessons.length?hint('Kinh nghiệm cùng mã mẫu · '+r.lessons.join(' · ')):'')+'</article>').join('')+
 hint('Công may dự kiến theo chuyền dùng để đối chiếu riêng, không cộng lần hai vào chi phí đã nhập. Ngày giao cần anh xác nhận.'));
}
function trial(){
 const picker=d.quotes.length?'<div class="ws-toolbar">'+select('Lấy dữ liệu từ phương án điều hành','quote',option('','Chọn báo giá có sẵn')+d.quotes.map(q=>option(q.id,q.product+' · '+number(q.qty)+' SP · '+date(q.due))).join(''),'id="wsQuote"')+button('Thêm để so sánh','quote')+'</div>':'';
 return '<div id="wsResults" aria-live="polite">'+trialOutput()+'</div>'+
 card('Thử nhận đơn mới',hint('So sánh tối đa 3 phương án. Chỉ nhập 0 khi đã xác nhận khoản đó không phát sinh. Nhập lại chi phí cả lô khi đổi số lượng. Dữ liệu thử chỉ giữ trong phiên này.')+
 picker+'<datalist id="wsProducts">'+[...new Set(d.profits.rows.map(r=>r.product).filter(Boolean))].map(p=>option(p,p)).join('')+'</datalist>'+
 '<form data-form="trial" id="wsTrial" class="ws-trial">'+variants.map(variantCard).join('')+
 group('<button class="button primary" type="submit">Tính và so sánh</button>',variants.length<3?button('Thêm phương án','add'):'',button('Xóa dữ liệu thử','reset'))+'</form>',nav('control','Điều hành xưởng'));
}
function collect(){
 const parse=v=>v===''?null:Number(v);
 const cards=$('Trial')?.querySelectorAll('fieldset');if(!cards)return;
 variants=Array.from(cards,el=>{
  const get=k=>el.querySelector('[name="'+k+'"]').value.trim();
  return {product:get('product'),model:get('model').toUpperCase(),qty:parse(get('qty')),ready:get('ready'),due:get('due'),lag:parse(get('lag')),price:parse(get('price')),margin:get('margin')===''?null:Math.round(Number(get('margin'))*100),parts:d.profits.parts.map((_,i)=>parse(get('p'+i)))};
 });
}
function audit(){
 const a=history;
 if(!a)return empty('Đang đọc nhật ký','Dữ liệu thuộc tài khoản chủ xưởng.');
 const p=a.pause;
 return card('Quyền xử lý của AI',hint('Tạm dừng sẽ chặn nhận nhiệm vụ ERP mới, các lượt họp AI và gửi phân tích điều hành. Việc ERP đã nhận vẫn được nộp chờ nghiệm thu. Giám sát, báo cáo và lịch Marketing giữ nguyên.')+
 group(tag(p.paused?'Đã tạm dừng':'Đang nhận việc',p.paused?'bad':'good'),button(p.paused?'Cho phép nhận việc':'Tạm dừng nhận việc','pause'),p.at?hint('Cập nhật '+time(p.at)):'')+
 hint('Quyền duyệt và nghiệm thu thuộc chủ xưởng. ERP chỉ đọc. Các thao tác mua hàng và chốt lịch giao không được cấp cho AI.'))+
 card('Nhật ký quyết định',hint('Theo dõi các thao tác từ khi cập nhật V30 và lịch sử giám sát sẵn có. Không lưu nội dung hội thoại hoặc thông tin liên hệ vào nhật ký này.')+
 select('Lọc theo nghiệp vụ','area',option('','Tất cả')+Object.entries(modules).map(([k,t])=>option(k,t,area)).join(''),'id="wsArea"')+
 table(['Giờ Việt Nam','Nghiệp vụ','Thực hiện','Thao tác','Tham chiếu','Kết quả'],a.rows.map(r=>[time(r.at),e(modules[r.module]||r.module),e(({ai:'ChatGPT',owner:'Chủ xưởng',monitor:'Giám sát'})[r.actor]||'Office'),e(acts[r.action]||labels[r.action]||r.action),'<code title="'+e(r.reference)+'">'+e(r.reference?.startsWith('WS-')?r.reference.slice(3,11):r.reference?.slice(0,16)||'—')+'</code>'+(r.revision!=null?' · v'+number(r.revision):''),tag(r.state==='review'?'Chờ nghiệm thu':labels[r.state]||r.state,r.state==='failure'?'bad':'')]),'Chưa có thao tác trong nhóm này.')+
 group(a.page?button('Trang trước','previous'):'',hint('Trang '+(a.page+1)),a.more?button('Trang sau','next'):''));
}
function render(){
 $('Tabs').innerHTML=Object.entries(tabs).map(([k,t])=>'<button type="button" data-ws-link="'+k+'" aria-pressed="'+(tab===k)+'">'+e(t)+'</button>').join('');
 $('MobileTab').value=tab;
 $('Stamp').textContent=d?(d.fresh?'Đã đối chiếu với lượt giám sát':'Cần kiểm tra lại nguồn')+' · ERP '+time(d.readAt)+(d.clipped?' · Có vùng giới hạn 1.000 dòng':'')+(d.pause.paused?' · AI đang tạm dừng nhận việc':''):'Chưa xác minh nguồn ERP.';
 $('Stamp').className=d?.fresh?'':'ws-loss';
 if(!d&&tab!=='audit'){$('Body').innerHTML=empty('Chưa có dữ liệu','Làm mới để đọc lại dữ liệu Office.');return}
 $('Body').innerHTML=({profit:proof,capacity,memory,supply,trial,audit})[tab]();
 if(tab==='profit')proofTable();
 if(tab==='memory')recall();
}
async function refreshJournal(){
 const x=(await read('/audit?area='+encodeURIComponent(area)+'&page='+page)).data;
 return x;
}
async function load(target=tab){
 if(busy)return;
 if(tab==='trial'&&d)collect();
 const ticket=++seq;
 tab=Object.hasOwn(tabs,target)?target:'profit';
 $('Reload').disabled=true;$('Body').setAttribute('aria-busy','true');note();
 $('Body').innerHTML=hint('Đang đọc dữ liệu Office…');
 try{
  const data=tab==='audit'?await refreshJournal():(await read('')).data;
  if(ticket!==seq)return;
  if(tab==='audit'){history=data;if(d)d.pause=history.pause}
  else{d=data;results=null}
  render();
 }catch(err){
  if(ticket!==seq)return;
  if(tab==='audit')history=null;else d=null;
  render();$('Body').innerHTML=empty('Không đọc được dữ liệu','Thử làm mới sau khi kiểm tra kết nối.');note(err.message,true);
 }finally{if(ticket===seq){$('Reload').disabled=false;$('Body').removeAttribute('aria-busy')}}
}
export function loadWorkshop(){return load(tab)}
let navTo;
function goTab(next,code=''){
 if(busy||!Object.hasOwn(tabs,next))return;
 if(next==='profit'&&code){activeCode=code;needle=code;filter=''}
 if(tab==='trial'&&d)collect();
 tab=next;
 if($('Body').closest('.page').hidden)navTo('workshop');else{load(next);$('Tabs').scrollIntoView({block:'nearest'})}
}
function formBody(f){
 const v=Object.fromEntries(new FormData(f)),kind=f.dataset.form;
 if(kind==='lesson')return v;
 const mat=d.materials.find(m=>m.code===v.code);if(!mat)throw Error('Chọn mã vật tư đã duyệt.');
 if(kind==='supplier')return {...v,price:Number(v.price),lead:Number(v.lead),min:Number(v.min),unit:mat.unit};
 return {...v,unit:mat.unit,units:Number(v.units),perUnit:Number(v.perUnit),waste:Math.round(Number(v.waste)*100)};
}
async function save(b){
 if(busy)return;
 busy=true;note('Đang xác nhận hồ sơ…');$('Body').inert=true;$('Reload').disabled=true;
 try{
  const saved=(await read('/entry',b)).saved;
  const expected=b.action==='pause'?(b.paused?'paused':'running'):({draft:'draft',approve:'approved',retire:'retired'})[b.action];
  if(saved?.id!==(b.id||'pause')||saved.state!==expected||saved.revision!==(b.revision||0)+1)throw Error('Chưa xác nhận đúng phiên bản hồ sơ. Tải lại trước khi thử lại.');
  pending=null;busy=false;
  if(tab==='audit')page=0;
  await load();
  if($('Notice').hidden)note(({draft:'Đã lưu bản nháp, chờ anh duyệt.',approve:'Đã duyệt hồ sơ.',retire:'Đã ngừng dùng và giữ lịch sử.',pause:b.paused?'Đã tạm dừng nhận việc AI.':'Đã cho phép AI nhận việc.'})[b.action]);
 }catch(err){note(err.message,true)}
 finally{busy=false;$('Body').inert=false;$('Reload').disabled=false}
}
async function submit(ev){
 const f=ev.target;if(!f.dataset.form)return;ev.preventDefault();if(busy)return;note();
 try{
  if(f.dataset.form==='trial'){
   collect();busy=true;f.inert=true;$('Reload').disabled=true;
   try{
    results=(await read('/trial',{variants,source:d.readAt})).data;
    $('Results').innerHTML=trialOutput();$('Results').scrollIntoView({block:'start'});
   }finally{busy=false;f.inert=false;$('Reload').disabled=false}
  }else{
   const body=formBody(f),kind=f.dataset.form,signature=JSON.stringify([body,kind]);
   if(pending?.signature!==signature)pending={id:'WS-'+crypto.randomUUID(),signature};
   await save({action:'draft',kind,id:pending.id,body,source:d.readAt});
  }
 }catch(err){note(err.message,true)}
}
function click(ev){
 const b=ev.target.closest('[data-ws]');if(!b||busy)return;
 const {ws:op,key}=b.dataset;note();
 if(op==='ledger'){const [mode,...parts]=key.split(':');options.ledger(mode,parts.join(':'));return}
 if(op==='chat'){options.chat(key,activeCode?'Kiểm tra lợi nhuận đơn '+activeCode:'');return}
 if(op==='order'){activeCode=key;proofTable();$('Detail').scrollIntoView({block:'start'});return}
 if(op==='all'){proofTable(true);return}
 if(['next','previous'].includes(op)){page+=op==='next'?1:-1;load();return}
 if(op==='pause'){
  const p=history.pause;
  if(confirm(p.paused?'Cho phép nhận lại nhiệm vụ AI?':'Tạm dừng nhận việc ERP, trao đổi họp và nộp phân tích điều hành? Giám sát vẫn chạy.'))save({action:'pause',paused:!p.paused,revision:p.revision});
  return;
 }
 if(['approve','retire','copy'].includes(op)){
  const row=d.entries.find(x=>x.id===key);if(!row)return;
  if(op==='copy'){
   const f=$('Body').querySelector('[data-form="'+row.kind+'"]');
   if(!f){note('Cần mã vật tư và nguồn ERP hợp lệ trước khi lập bản mới.',true);return}
   for(const [k,v] of Object.entries(row.body))if(f.elements.namedItem(k))f.elements.namedItem(k).value=['perUnit','min'].includes(k)?v/1000:k==='waste'?v/100:v;
   f.scrollIntoView({block:'center'});return;
  }
  const [name,info]=describe(row);
  if(confirm((op==='approve'?'Duyệt để sử dụng':'Ngừng dùng')+' hồ sơ '+name+'?\n\n'+info))save({id:key,revision:row.revision,action:op,source:d.readAt});
  return;
 }
 if(tab==='trial'){
  collect();
  if(op==='quote'){
   const q=d.quotes.find(x=>x.id===$('Quote').value);
   if(!q){note('Chọn báo giá cần so sánh.',true);return}
   const {id,...input}=q,emptyIndex=variants.findIndex(v=>!v.product&&!v.qty&&v.parts.every(n=>n===null));
   if(emptyIndex>=0)variants[emptyIndex]=input;
   else if(variants.length<3)variants.push(input);
   else{note('Đã có 3 phương án. Hãy bỏ một phương án để thêm.',true);return}
  }
  if(op==='duplicate'&&variants.length<3)variants.push({...variants[+key]});
  if(op==='add'&&variants.length<3)variants.push({});
  if(op==='remove'&&variants.length>1)variants.splice(+key,1);
  if(op==='reset'&&confirm('Xóa các phương án thử trong phiên này?'))variants=[{}];
  results=null;render();
 }
}
export function initWorkshop(config){
 options=config;navTo=config.navigate;
 $('Reload').onclick=()=>load();
 $('MobileTab').innerHTML=Object.entries(tabs).map(([k,v])=>option(k,v)).join('');
 $('MobileTab').onchange=ev=>goTab(ev.target.value);
 $('Body').addEventListener('submit',submit);
 $('Body').addEventListener('click',click);
 $('Body').addEventListener('input',ev=>{
  if(ev.target.id==='wsLookup'){needle=ev.target.value;proofTable()}
  if(ev.target.id==='wsFindModel'){model=ev.target.value;recall()}
  if(tab==='trial'&&results){results=null;$('Results').innerHTML=''}
 });
 $('Body').addEventListener('change',ev=>{
  if(ev.target.id==='wsFilter'){filter=ev.target.value;proofTable()}
  if(ev.target.id==='wsArea'){area=ev.target.value;page=0;load()}
 });
 document.addEventListener('click',ev=>{const b=ev.target.closest('[data-ws-link]');if(b)goTab(b.dataset.wsLink,b.dataset.order)});
}
