const $=id=>document.getElementById('mt'+id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=x=>x?new Date(x).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'}):'Chưa có';
const day=x=>x?x.split('-').reverse().join('/'):'Chưa ghi';
const options=(obj,val)=>Object.entries(obj).map(([k,t])=>'<option value="'+esc(k)+'" '+(val===k?'selected':'')+'>'+esc(t)+'</option>').join('');
const state={draft:'Chờ duyệt',queued:'Đang chờ AI',review:'Chờ nghiệm thu',accepted:'Đã nghiệm thu',cancelled:'Đã hủy'};
const steps={owner:'Chủ xưởng hỏi thêm',question:'Đặt câu hỏi',reply:'Trả lời',challenge:'Phản biện',revision:'Điều chỉnh',report:'Báo cáo'};
const risk={past:'Đã qua ngày hẹn',near:'Sát hạn',normal:'Còn thời gian',unknown:'Thiếu hạn giao',unmatched:'Lệnh chưa khớp'};
let data,id='',busy=false,compose=false;
const room=()=>data.rooms.find(x=>x.id===id);
const name=k=>({director:'Giám đốc AI',owner:'Chủ xưởng',...data.roles})[k]||k;
const badge=(c,t)=>'<span class="mtBadge '+c+'">'+esc(t)+'</span>';
const action=(k,t,primary=false,disabled=false)=>'<button type="button" class="button '+(primary?'primary':'outline')+'" data-meet="'+k+'" '+(disabled?'disabled':'')+'>'+t+'</button>';
function notice(t,error=false){$('Notice').hidden=!t;$('Notice').className=error?'op-error':'ld-notice';$('Notice').textContent=t}
async function request(body){
 const r=await fetch('/api/meetings',{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const j=await r.json();if(!r.ok)throw Error(j.error||'Không thể kết nối.');return j;
}
function list(){
 const role=$('Role').value,stage=$('State').value;
 const rooms=data.rooms.filter(m=>(!role||[m.lead,m.peer,m.critic,'director'].includes(role))&&(!stage||stage===m.stage));
 $('List').innerHTML=rooms.map(m=>'<button class="mtItem '+(id===m.id&&!compose?'selected':'')+'" data-room="'+esc(m.id)+'"><span><b>'+esc(m.code)+'</b>'+badge(m.stage,state[m.stage])+'</span><strong>'+esc(m.subject)+'</strong><small>'+esc(m.next?'Chờ '+name(m.next.from):name(m.lead))+' • '+date(m.updated_at)+'</small></button>').join('')||'<p>Chưa có cuộc họp trong hộp thư này.</p>';
 return rooms;
}
function facts(code){
 const o=data.orders.find(x=>x.code===code);
 if(!o)return '<p class="mtWarn">Mã này đã ra khỏi danh sách cần theo dõi. Kiểm tra ERP trước khi kết luận.</p>';
 const a=o.facts.ERP,d=o.facts.V12;
 return '<div class="mtFacts"><div>'+badge(o.risk,risk[o.risk])+' <b>'+esc(o.code)+'</b></div>'+(a.unmatched?'Lệnh dòng '+a.row+' chưa khớp duy nhất với đơn ERP. Cần kiểm tra mã trước khi xếp chuyền.':'<div>Hạn '+day(o.due)+' · Yêu cầu '+(a.requested??'—')+' · Đã giao '+(a.delivered??'—')+' · Còn may '+(d.remaining??'—')+'</div><div>'+esc(d.blocks.join(' • ')||(d.eta?'Dự kiến giao '+day(d.eta):'Chưa có dự báo'))+'</div>')+'</div>';
}
function lessons(model,code){
 const items=data.library.filter(x=>x.model===model.trim().toUpperCase()).slice(0,5);
 const g=data.orders.find(x=>x.code===code)?.similar;
 return '<strong>Kinh nghiệm sản xuất</strong>'+(items.length?items.map(x=>'<p><b>'+esc(x.model)+' · '+esc(x.code)+'</b> • '+date(x.learnedAt)+'<br>'+esc(x.lesson)+'</p>').join(''):'<small>Chưa có bài học đã nghiệm thu cho mã mẫu này.</small>')+
 (g?'<small>Tham khảo riêng • '+g.closed+' đơn đã đóng cùng tên sản phẩm và chất liệu ('+esc(g.codes.join(', '))+'). Chưa xác nhận cùng mẫu. '+(g.unitsPerLaborHour28d==null?'Chưa có năng suất đo được.':g.unitsPerLaborHour28d+' SP/giờ công từ '+g.measuredRecords28d+' phiếu may đã duyệt trong 28 ngày.')+'</small>':'');
}
function library(){
 const q=$('Search').value.trim().toUpperCase();
 $('Count').textContent='· '+data.library.length+' bài học';
 $('Library').innerHTML=data.library.filter(x=>(x.model+' '+x.code).includes(q)).map(x=>'<article><b>'+esc(x.model)+' · '+esc(x.code)+'</b> • '+date(x.learnedAt)+'<p>'+esc(x.lesson)+'</p>'+(x.manual?'<button class="button outline" data-ws-link="memory">Quản lý kinh nghiệm</button>':'<button class="button outline" data-hide="'+esc(x.id)+'">Ngừng dùng bài học</button>')+'</article>').join('')||'<p>Chưa có bài học phù hợp. Khi nghiệm thu, anh có thể ghi kinh nghiệm để dùng lại cho đúng mã mẫu.</p>';
}
function form(){
 if(!data.orders.length){$('Body').innerHTML='<h2>Chưa có đơn cần đối chiếu</h2><p>Kiểm tra bản ERP gần nhất để mở cuộc họp theo mã đơn.</p><button class="button primary" data-page="watch">Xem giám sát</button>';return}
 const group=(label,field,val)=>'<label>'+label+'<select name="'+field+'">'+options(data.roles,val)+'</select></label>';
 $('Body').innerHTML='<h2>Giao việc liên phòng ban</h2><p>Chọn đơn và ba vai trò khác nhau. Giám đốc AI tổng hợp sau khi các bên trao đổi.</p><form id="mtForm"><label>Đơn hàng hoặc lệnh sản xuất<select name="code" id="mtCode">'+options(Object.fromEntries(data.orders.map(o=>[o.code,o.code+' · '+risk[o.risk]])))+'</select></label><div id="mtFacts">'+facts(data.orders[0].code)+'</div><label>Mã mẫu nội bộ (nếu có)<input id="mtModel" name="model" maxlength="40" placeholder="Ví dụ POLO-01" list="mtModels" autocomplete="off"></label><datalist id="mtModels">'+[...new Set(data.library.map(x=>x.model))].map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist><div id="mtRecall" class="mtRecall"></div><div class="mtThree">'+group('Chủ trì','lead','production')+group('Phối hợp','peer','materials')+group('Phản biện','critic','logistics')+'</div><label>Yêu cầu của anh<textarea required maxlength="1200" name="subject" rows="4" placeholder="Ví dụ: Kiểm tra vải, số lượng còn may và khả năng kịp ngày hẹn."></textarea></label><small>Chỉ ghi dữ liệu nghiệp vụ. Không nhập tên khách, thông tin liên hệ hay ghi chú riêng.</small><div class="mtActions"><button class="button primary">Lưu nháp</button>'+(room()?action('back','Quay lại'):'')+'</div></form>';
 const refresh=()=>{$('Facts').innerHTML=facts($('Code').value);$('Recall').innerHTML=lessons($('Model').value,$('Code').value)};
 $('Code').onchange=refresh;$('Model').oninput=refresh;refresh();
 $('Form').onsubmit=e=>{e.preventDefault();run({action:'create',id:'MT-'+crypto.randomUUID(),...Object.fromEntries(new FormData(e.currentTarget))})};
}
function show(){
 list();const m=room();
 if(compose||!m)return form();
 const closed=['cancelled','accepted'].includes(m.stage);
 const trail=m.plan.map((x,i)=>'<div class="'+(i<m.steps?'done':i===m.steps?'current':'')+'"><b>'+esc(steps[x.kind])+'</b><small>'+esc(name(x.from))+'</small></div>').join('');
 const posts=m.messages.map(x=>'<article class="mtPost '+x.kind+'"><div class="mtAv">'+esc(name(x.from).split(' ').slice(0,2).map(t=>t[0]).join('').toUpperCase())+'</div><div><strong>'+esc(name(x.from))+'</strong> gửi '+esc(name(x.to))+'<small>Vòng '+x.round+' · '+steps[x.kind]+' · '+date(x.at)+'</small><p>'+esc(x.text)+'</p>'+(x.evidence?'<small>Nguồn '+esc(x.evidence)+' · ERP '+date(x.sourceReadAt)+'</small>':'')+'</div></article>').join('');
 let buttons='';
 if(m.stage==='draft')buttons=action('approve','Duyệt cho AI họp',true,!m.available);
 if(m.stage==='review')buttons=action('accept','Nghiệm thu báo cáo',true,!m.available||m.drift);
 $('Body').innerHTML='<div class="mtTop"><h2>'+esc(m.code)+(m.model_code?' · '+esc(m.model_code):'')+' · Vòng '+m.round+'</h2>'+badge(m.stage,state[m.stage])+'</div><p class="mtSubject">'+esc(m.subject)+'</p>'+facts(m.code)+'<div class="mtRecall">'+lessons(m.model_code,m.code)+'</div><div class="mtTrail">'+trail+'</div>'+posts+
 (m.stage==='review'&&m.model_code?'<label>Bài học khi nghiệm thu (tùy chọn)<textarea maxlength="1200" id="mtLesson" rows="3" placeholder="Chỉ nhập kinh nghiệm đã kiểm chứng. Để trống nếu không muốn lưu vào bộ nhớ."></textarea></label>':'')+
 (m.retired_at?'<p>Đã ngừng dùng bài học này.</p>':'')+
 (!closed?'<div class="mtInfo">'+(m.drift?'Số liệu đã đổi. '+(m.stage==='review'?'Hãy yêu cầu phân tích lại.':'Lượt sau sẽ bắt đầu vòng mới.'):!m.available?'Chờ dữ liệu ERP mới, hợp lệ.':m.next?'Tiếp theo • '+esc(name(m.next.from))+' — '+esc(m.next.instruction):m.stage==='draft'?'Anh duyệt để ChatGPT xử lý trong lượt giám sát tiếp theo.':'Báo cáo đang chờ anh nghiệm thu. Không tự thực hiện đề xuất.')+'</div><div class="mtActions">'+buttons+action('cancel','Hủy cuộc họp')+'</div><details><summary>Hỏi thêm hoặc yêu cầu phân tích lại</summary><textarea id="mtNote" maxlength="1200" placeholder="Nêu điểm cần làm rõ…" rows="3"></textarea>'+action('ask','Lưu vòng mới chờ duyệt')+'</details>':'');
}
async function run(body){
 if(busy)return;busy=true;$('Grid').inert=true;notice('');
 let saved;
 try{
  if(body){saved=(await request(body)).room;id=saved.id;compose=false}
  const d=await request();
  data=d;library();
  if(!body&&destination){
   const target=destination;destination=null;
   $('Role').value='';$('State').value='';
   id=target.roomId||'';compose=!id;
   if(id&&!room()){notice('Không tìm thấy hồ sơ đã chọn trong danh sách hiện tại.',true);compose=false}
   $('Role').innerHTML=options({'':'Tất cả phòng',...d.roles,director:'Giám đốc AI'},'');
   $('State').innerHTML=options({'':'Mọi trạng thái',...state},'');
   $('Foot').textContent='ERP đọc lúc '+date(d.sourceReadAt)+' · Quyền phê duyệt thuộc chủ xưởng.';
   show();
   if(compose&&$('Form')&&Object.hasOwn(d.roles,target.lead)){
    const els=$('Form').elements;els.lead.value=target.lead;
    const others=['production','materials','logistics'].filter(k=>k!==target.lead);
    els.peer.value=others[0];els.critic.value=others[1];
   }
   $('Body').scrollIntoView({block:'nearest'});return;
  }
  if(!saved&&compose&&$('Form')){notice('Đã cập nhật hộp thư. Mở lại biểu mẫu để dùng danh sách đơn mới.');list();return}
  if(saved&&data.rooms.find(r=>r.id===id)?.revision!==saved.revision)throw Error('Hãy kiểm tra lại trạng thái mới nhất.');
  $('Role').innerHTML=options({'':'Tất cả phòng',...d.roles,director:'Giám đốc AI'},saved?'':$('Role').value);
  $('State').innerHTML=options({'':'Mọi trạng thái',...state},saved?'':$('State').value);
  if(!room())id=d.rooms[0]?.id||'';
  $('Foot').textContent='ERP đọc lúc '+date(d.sourceReadAt)+' (giờ Việt Nam) · '+(d.fresh?'Nguồn trong 2 giờ qua':'Cần đồng bộ lại')+' · Chỉ phân tích nội bộ. Nghiệm thu không thay đổi ERP hoặc lịch chuyền.';
  show();if(saved)notice('Đã lưu • '+state[saved.stage]);
 }catch(e){notice((saved?'Đã gửi thay đổi, cần tải lại. ':'')+e.message,true)}
 finally{busy=false;$('Grid').inert=false}
}
let destination=null;
export function targetMeeting(roomId,lead){
 destination={roomId,lead};
}
export function loadMeet(){return run()}
export function initMeet(){
 $('Search').oninput=()=>{if(data)library()};
 $('Library').onclick=e=>{
  const item=data?.library.find(x=>x.id===e.target.dataset.hide);
  if(item&&!busy&&confirm('Ngừng sử dụng bài học trong các cuộc họp sau? Lịch sử nghiệm thu vẫn còn.'))run({action:'retire',id:item.id,revision:item.revision});
 };
 $('Reload').onclick=()=>{compose=false;run()};
 $('New').onclick=()=>{if(!busy&&data){compose=true;show();$('Body').scrollIntoView({block:'nearest'})}};
 $('State').onchange=$('Role').onchange=()=>{compose=false;id=list()[0]?.id||'';show()};
 $('Grid').onclick=e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  if(b.dataset.room){id=b.dataset.room;compose=false;notice('');show();$('Body').scrollIntoView({block:'nearest'});return}
  const a=b.dataset.meet,m=room();if(!a||!m)return;
  if(a==='back'){compose=false;show();return}
  if(a==='cancel'&&!confirm('Hủy cuộc họp này và dừng các lượt tiếp theo?'))return;
  run({action:a,id:m.id,revision:m.revision,...(a==='ask'?{note:$('Note').value}:a==='accept'?{lesson:$('Lesson')?.value.trim()||''}:{})});
 };
}
