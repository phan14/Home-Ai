const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=x=>x==null?'—':Number(x).toLocaleString('vi-VN',{maximumFractionDigits:2});
const dt=x=>x?x.split('-').reverse().join('/'):'—';
const stamp=x=>new Date(x).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const label=(v,k)=>'<span class="dp-label dp-'+k+'">'+esc(v)+'</span>';
const sm=x=>'<small>'+esc(x)+'</small>';
const empty=x=>'<div class="op-empty">'+esc(x)+'</div>';
const table=(headers,rows)=>'<div class="op-table-wrap"><table><thead><tr>'+headers.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const btn=(kind,code,title)=>'<button class="button outline op-mini" data-edit-dp="'+kind+'" data-code="'+esc(code)+'">'+esc(title)+'</button>';
let data=null,busy=false,mode=null,code=null;
function message(t,error=false){$('dpMessage').textContent=t;$('dpMessage').className=error?'op-error':'ld-notice';$('dpMessage').hidden=!t}
function controls(){
 for(const id of ['dpRefresh','dpSync','dpSubmit','dpCancel'])$(id).disabled=busy;
 $('dpApprove').disabled=busy||!data?.fresh||!data?.summary.assigned||data?.approval?.matches;
 for(const b of document.querySelectorAll('[data-edit-dp]'))b.disabled=busy;
}
function orders(){
 if(!data)return;
 const term=$('dpSearch').value.trim().toLocaleLowerCase('vi'),f=$('dpFilter').value;
 const rows=data.rows.filter(r=>(r.code+' '+r.product).toLocaleLowerCase('vi').includes(term)&&(f==='all'||f==='assigned'&&r.slot||f==='waiting'&&!r.slot||f==='late'&&r.slot?.late||f===r.risk));
 $('dpOrders').innerHTML=rows.length?table(['Đơn / Hạn giao','Yêu cầu / Còn may','Chuyền / Giờ công','Dự kiến giao','Xác nhận'],rows.map(r=>{
  const a=r.slot;
  return ['<b>'+esc(r.code)+'</b>'+sm(r.product)+sm(dt(r.due))+(r.risk==='past'?label('Hạn đã qua','danger'):r.risk==='near'?label('Sát hạn','warn'):''),
   n(r.requested)+' / <b>'+n(r.remaining)+'</b>'+sm('Đã may V9: '+n(r.stage.sewing))+(r.current?sm('Ngoài sổ: '+n(r.config.outside)):'')+r.queues.map(sm).join(''),
   a?'<b>'+esc(a.line)+'</b> · '+n(a.needed/60)+' giờ'+sm('May '+dt(a.from)+' – '+dt(a.finish))+sm(n(a.rate)+' SP/giờ · '+a.samples+' phiếu '+(a.exact?'cùng sản phẩm':'bình quân chuyền')):r.blocks.map(esc).join('<br>'),
   a?'<b>'+dt(a.eta)+'</b>'+sm('Sau may: '+r.config.lag+' ngày')+label(a.late?'Sau hạn':'Trong hạn',a.late?'danger':'good')+(a.late?sm(a.extra?'Thiếu '+n(a.short/60)+' giờ, tương đương khoảng '+n(a.extra)+' người thêm mỗi ngày khả dụng.':'Không còn ngày khả dụng trước hạn. Kiểm tra lại lịch giao.'):''):'—',
   r.editable&&data.fresh?btn('order',r.code,r.current?'Điều chỉnh':'Xác nhận'):'—'];
 })) : empty(data.rows.length?'Không có đơn phù hợp.':'Chưa có đơn mở trong nguồn đã đọc.');
 controls();
}
function render(){
 const d=data,s=d.summary;
 $('dpSource').textContent=d.sourceReadAt?'ERP đọc lúc '+stamp(d.sourceReadAt)+' · '+(d.fresh?'Trong 2 giờ qua':'Nguồn quá 2 giờ, cần đồng bộ'):'Chưa có dữ liệu ERP. Bấm Đồng bộ ERP để đọc nguồn.';
 $('dpStats').innerHTML=[['Đơn mở',s.open,s.past+' hạn đã qua · '+s.near+' sát hạn'],['Chuyền có năng suất',s.activeLines,d.lines.length+' chuyền hoạt động'],['Đã xếp chuyền',s.assigned,s.waiting+' đơn cần kiểm tra'],['Dự kiến sau hạn',s.assigned?s.late:null,s.assigned?'Trong số đơn đã xếp':'Chưa đủ dữ liệu dự báo']].map(([t,v,m])=>'<div class="panel op-kpi"><span>'+t+'</span><strong>'+n(v)+'</strong>'+sm(m)+'</div>').join('');
 $('dpBasis').textContent='10 ngày làm việc tới · giờ công theo mã đơn · bỏ Chủ nhật';
 $('dpGantt').innerHTML=!s.assigned?empty(!d.fresh?'Đồng bộ ERP để tính lại lịch.':!d.lines.length?'Chưa có chuyền. Mở Nhân sự & ca làm để thêm chuyền, nhân sự và duyệt sản lượng may. Anh có thể xác nhận tiến độ từng đơn ngay bên dưới.':!s.activeLines?'Thiết lập số người, phút làm việc và kiểm tra phiếu may V11 đã duyệt trong 28 ngày.':'Xác nhận tiến độ, vật tư và thời gian sau may cho từng đơn bên dưới.'):table(['Chuyền',...d.days.map(x=>dt(x).slice(0,5))],d.lines.filter(l=>l.daily).map(l=>['<b>'+esc(l.code)+'</b>'+sm(n(l.daily/60)+' giờ/ngày'),...d.days.map((day,i)=>{
  const work=d.rows.filter(r=>r.slot?.line===l.code&&r.slot.firstDays.some(([idx])=>idx===i));
  if(day<l.available)return 'Chưa rảnh';
  return work.length?'<div class="dp-load '+(work.some(r=>r.slot.late)?'risk':'')+'" style="--load:'+Math.round(100*l.loads[i]/l.daily)+'%">'+work.map(r=>esc(r.code)+sm(n(r.slot.firstDays.find(x=>x[0]===i)[1]/60)+' giờ')).join('')+'</div>':'—';
 })]));
 const a=d.approval;
 $('dpLast').innerHTML=a?'<details><summary>'+esc(a.matches?'Lịch đã duyệt khớp đề xuất':'Lịch đã duyệt trước đây, cần đối chiếu lại')+' · '+stamp(a.at)+'</summary>'+table(['Đơn','Chuyền','SL','Bắt đầu','Xong may','Dự kiến giao'],a.schedule.map(r=>[esc(r.code),esc(r.line),n(r.qty),dt(r.from),dt(r.finish),dt(r.eta)]))+'</details>':'<p>Chưa có lịch duyệt. Lịch được tính lại theo dữ liệu mới mỗi lần mở và khi đồng bộ ERP.</p>';
 $('dpInfo').textContent='Sắp theo hạn giao. Hạn đã qua cần đối chiếu với phiếu giao thực tế.';
 $('dpIssues').innerHTML=d.issues.length?'<p>'+label('Đối chiếu lệnh','warn')+' '+d.issues.map(r=>esc(r.code)+' (dòng '+r.row+')').join(', ')+' chưa khớp duy nhất với đơn ERP.</p>':'';
 $('dpSample').textContent='Phiếu may V11 đã duyệt có ghi sản lượng trong 28 ngày đến '+dt(d.day)+'.';
 $('dpLines').innerHTML=d.lines.length?table(['Mã chuyền','Phiếu đo','SP / giờ công','Kế hoạch mỗi ngày','Giờ đã xếp','Thiết lập'],d.lines.map(l=>[esc(l.code)+sm(l.members+' nhân sự'),n(l.n)+sm(n(l.qty)+' lượt SP'),n(l.rate),l.daily?n(l.config.people)+' người × '+n(l.config.minutes)+' phút'+sm('Từ '+dt(l.available)):l.config?.enabled?'Kiểm tra số người':l.config?'Tạm ngừng':'Chưa cấu hình',n(l.booked/60),l.members?btn('line',l.code,'Thiết lập'):'Cần thêm nhân sự'])):empty('Chưa có chuyền đang hoạt động trong sổ nhân sự.');
 orders();
}
async function request(path,body){
 const res=await fetch(path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const out=await res.json();if(!res.ok)throw Error(out.error||'Không đọc được dữ liệu.');return out;
}
export async function loadDispatch(sync=false){
 if(busy)return;busy=true;controls();message(sync?'Đang đọc 9 bảng ERP…':'Đang tính lịch…');
 try{if(sync){
   try{await request('/api/operations/live',{action:'refresh'})}
   catch(err){data=(await request('/api/dispatch')).data;render();message('Không đồng bộ được ERP. '+err.message+' Đang hiển thị bản đã lưu theo thời điểm ghi ở trên.',true);return}
  }
  data=(await request('/api/dispatch')).data;render();message(data.fresh?'':'Chưa đủ dữ liệu ERP mới để xếp chuyền.',!data.fresh);
 }catch(e){data=null;for(const id of ['dpStats','dpGantt','dpLast','dpOrders','dpIssues','dpLines','dpSource','dpSample'])$(id).replaceChildren();message(e.message+' Thử tải lại hoặc mở Vận hành xưởng để kết nối.',true)}
 finally{busy=false;controls()}
}
const number=(key,title,val,min,max)=>'<label>'+title+'<input type="number" name="'+key+'" min="'+min+'" max="'+max+'" step="1" value="'+esc(val)+'" required></label>';
const date=(key,title,val)=>'<label>'+title+'<input type="date" name="'+key+'" value="'+esc(val)+'" required></label>';
const check=(key,title,val)=>'<label class="ld-check"><input type="checkbox" name="'+key+'" '+(val?'checked':'')+'>'+title+'</label>';
function edit(kind,key){
 if(!data||busy)return;
 mode=kind;code=key;
 const d=data;let title,html;
 if(kind==='approve'){
  title='Duyệt lịch nội bộ';
  html='<p>'+d.summary.assigned+' đơn sẽ được ghi vào phiên bản lịch mới. '+d.summary.waiting+' đơn chưa xếp. Có '+d.summary.late+' đơn dự kiến sau hạn. Lịch trước vẫn được lưu trong lịch sử.</p>'+table(['Đơn','Chuyền','Còn may','Dự kiến giao'],d.rows.filter(r=>r.slot).map(r=>[esc(r.code),esc(r.slot.line),n(r.remaining),dt(r.slot.eta)]))+'<p>Không gửi thông báo cho thợ, không sửa ERP.</p>';
 }else if(kind==='line'){
  const l=d.lines.find(x=>x.code===key),c=l.config;
  title='Thiết lập chuyền '+key;
  html='<p>Chuyền có '+l.members+' nhân sự hoạt động. Nhập thời gian trực tiếp dành cho may sau khi trừ nghỉ và công việc khác.</p>'+check('enabled','Cho phép xếp lịch',c?.enabled??true)+'<div class="op-form">'+number('people','Số người dự kiến',c?.people,1,l.members)+number('minutes','Phút / người / ngày',c?.minutes,1,1440)+date('available','Ngày chuyền sẵn sàng',c?.available||d.days[0])+'</div>';
 }else{
  const r=d.rows.find(x=>x.code===key),c=r.current?r.config:null;
  title='Tiến độ '+key;
  html='<p>'+esc(r.product)+' · Yêu cầu '+n(r.requested)+' SP · '+(r.stage.sewing==null?'Chưa có phiếu may V9':n(r.stage.sewing)+' SP đã may trong V9')+'. Nhập số đã may chưa có trong V9, kể cả 0 nếu đã kiểm tra.</p><div class="op-form">'+number('outside','SP đã may ngoài V9',c?.outside,0,Math.max(0,r.requested-(r.stage.sewing||0)))+number('lag','Ngày làm việc sau may đến giao',c?.lag,0,30)+'<label>Chuyền<select name="line"><option value="">Tự chọn chuyền</option>'+d.lines.map(l=>'<option value="'+esc(l.code)+'" '+(c?.line===l.code?'selected':'')+'>'+esc(l.code)+'</option>').join('')+'</select></label>'+date('readyDate','Ngày có thể bắt đầu may',c?.readyDate||d.days[0])+'</div>'+check('ready','Đã xác nhận vật tư và ngày sẵn sàng đưa vào may',c?.ready)+check('allowAverage','Cho phép dùng năng suất bình quân chuyền khi thiếu mẫu cùng sản phẩm',c?.allowAverage);
 }
 $('dpTitle').textContent=title;$('dpFields').innerHTML=html;$('dpError').hidden=true;$('dpSubmit').textContent=kind==='approve'?'Xác nhận duyệt':'Lưu và tính lại';
 const form=$('dpForm'),sync=()=>{if(kind==='line')for(const el of form.querySelectorAll('.op-form input'))el.disabled=!form.elements.enabled.checked;if(kind==='order')form.elements.readyDate.disabled=!form.elements.ready.checked};
 form.onchange=sync;sync();$('dpDialog').showModal();
}
async function submit(e){
 e.preventDefault();if(busy||!data)return;
 const v=new FormData(e.currentTarget),b={action:mode,token:data.token};
 if(mode==='order')Object.assign(b,{code,outside:Number(v.get('outside')),lag:Number(v.get('lag')),ready:v.has('ready'),readyDate:v.get('readyDate'),line:v.get('line'),allowAverage:v.has('allowAverage')});
 if(mode==='line')Object.assign(b,{code,enabled:v.has('enabled'),people:Number(v.get('people')),minutes:Number(v.get('minutes')),available:v.get('available')});
 busy=true;controls();
 try{data=(await request('/api/dispatch',b)).data;$('dpDialog').close();render();if(mode==='approve'&&!data.approval?.matches)message('Dữ liệu vừa thay đổi. Vui lòng kiểm tra lại lịch đã lưu.',true);else message(mode==='approve'?'Đã lưu lịch duyệt trong Office.':'Đã lưu và tính lại lịch.')}
 catch(e){$('dpError').textContent=e.message;$('dpError').hidden=false}
 finally{busy=false;controls()}
}
export function initDispatch(){
 $('dpRefresh').onclick=()=>loadDispatch();$('dpSync').onclick=()=>loadDispatch(true);$('dpFilter').onchange=orders;$('dpSearch').oninput=orders;
 $('dpApprove').onclick=()=>edit('approve');$('dpForm').onsubmit=submit;$('dpCancel').onclick=()=>$('dpDialog').close();$('dpDialog').oncancel=e=>{if(busy)e.preventDefault()};
 $('page-dispatch').addEventListener('click',e=>{const b=e.target.closest('[data-edit-dp]');if(b)edit(b.dataset.editDp,b.dataset.code)});
}
