const $=id=>document.getElementById(id), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v===null||v===undefined?'—':Number(v).toLocaleString('vi-VN',{maximumFractionDigits:3});
const money=v=>v===null||v===undefined?'—':fmt(v)+' đ';
const dateVN=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const stamp=v=>v?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
const kinds={material:'Kho vật tư',progress:'Tiến độ',cost:'Chi phí'}, moves={opening:'Tồn đầu',in:'Nhập kho',out:'Xuất kho'}, stages={cut:'Cắt',sewing:'May',finish:'Hoàn thiện',defect:'Hàng lỗi'}, states={draft:'Nháp',approved:'Đã duyệt',voided:'Đã hủy'};
const parts=['Vải','Phụ liệu','Cắt','Công may','In / thêu','Hoàn thiện / đóng gói','Vận chuyển','Chi phí chung phân bổ','Khác'];
let data=null,tab='material',loading=false,posting=false,dialogRecord=null,action=null,pending={},ready=false;
const msg=(id,text)=>{$(id).textContent=text||'';$(id).hidden=!text};
const empty=text=>'<div class="op-empty">'+esc(text)+'</div>';
const table=(head,rows,none)=>rows.length?'<div class="op-table-wrap"><table><thead><tr>'+head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty(none);
const badge=(s,cls='')=>'<span class="op-badge '+cls+'">'+esc(s)+'</span>';
const options=(el,items,getLabel)=>{const prior=el.value;el.innerHTML='<option value="">Chọn…</option>'+items.map(x=>'<option value="'+esc(x.code)+'">'+esc(getLabel(x))+'</option>').join('');if(items.some(x=>x.code===prior))el.value=prior;};
const byOrder=id=>data?.orders.find(x=>x.code===$(id).value);
const fresh=()=>!!data?.source?.fresh;
const number=id=>$(id).value===''?null:Number($(id).value);
const val=id=>$(id).value;
const busy=()=>loading||posting||!ready;
function showTab(t){tab=t;for(const b of $$('[data-ld-tab]')){b.classList.toggle('active',b.dataset.ldTab===t);b.setAttribute('aria-selected',String(b.dataset.ldTab===t));$('ld-'+b.dataset.ldTab).hidden=b.dataset.ldTab!==t;}renderHistory();}
function setControls(){
 const move=val('ldMove'),opening=move==='opening',out=move==='out',available=!!data?.materialBalances.length;
 for(const id of ['ldCode','ldName','ldUnit']){$(id).parentElement.hidden=!opening;$(id).disabled=!opening;}
 $('ldExisting').hidden=opening;$('ldMaterialSelect').disabled=opening;$('ldMaterialSelect').required=!opening;
 $('ldOutOrderWrap').hidden=!out;$('ldOutOrder').disabled=!out;$('ldOutOrder').required=out;
 $('ldMatQty').min=opening?'0':'.001';$('ldMatForm').querySelector('button').disabled=busy()||(!opening&&!available)||(out&&!fresh());
 $('ldMatHint').textContent=!opening&&!available?'Cần duyệt ít nhất một phiếu tồn đầu trước.':out&&!fresh()?'Cần bản đọc ERP trong 24 giờ để gắn đơn.':'';
 $('ldProgressForm').querySelector('button').disabled=busy()||!fresh()||!data?.orders.length;
 $('ldProgHint').textContent=!fresh()?'Cần làm mới nguồn ERP trước khi ghi tiến độ.':'';
 const o=byOrder('ldCostOrder'),eligible=fresh()&&o?.closed&&o.delivered>0&&o.actualRevenue!==null&&o.actualRevenue>=0;
 $('ldFinal').disabled=!eligible;if(!eligible)$('ldFinal').checked=false;
 $('ldCostForm').querySelector('button').disabled=busy()||!fresh()||!data?.orders.length;
 $('ldCostHint').textContent=!fresh()?'Cần làm mới nguồn ERP.':!o?'Chọn mã đơn.':!eligible?'Đơn chưa đủ điều kiện chốt; chỉ được ghi chi phí tạm.':'Đủ điều kiện đối chiếu ERP; chỉ đánh dấu chốt khi chi phí đã đầy đủ.';
 $('ldOrderRef').textContent=o?'SL đặt '+fmt(o.ordered)+' · SL giao '+fmt(o.delivered)+' · Doanh thu W '+money(o.actualRevenue):'Chọn mã đơn.';
 $('ldReload').disabled=loading||posting;$('ldReportDay').disabled=loading||posting;
 for(const b of $$('[data-ld-action]'))b.disabled=busy();
}
function render(){
 if(!data){$('ldKpis').innerHTML='';for(const id of ['ldBalances','ldCosts','ldTeamRows','ldHistory'])$(id).innerHTML=empty('Chưa xác nhận dữ liệu sổ.');$('ldStageKpis').innerHTML='';$('ldSource').textContent='Chưa xác nhận nguồn ERP.';setControls();return;}
 const totals=Object.values(data.stats),draft=totals.reduce((s,x)=>s+x.draft,0),approved=totals.reduce((s,x)=>s+x.approved,0);
 $('ldSource').textContent=data.source?(data.source.fresh?'Đã đọc · ':'Quá 24 giờ · ')+stamp(data.source.readAt)+' · '+fmt(data.orders.length)+' mã đơn đối chiếu':'Chưa có bản đọc ERP V8. Kho tồn đầu vẫn có thể sử dụng.';
 $('ldKpis').innerHTML=[['Nháp chờ duyệt',draft,'Chưa tính vào báo cáo'],['Bản ghi đã duyệt',approved,'Kho, tiến độ và chi phí'],['Mã vật tư có tồn đầu',data.materialBalances.length,'Theo từng mã và đơn vị']].map(([a,b,c])=>'<div class="panel op-kpi"><span>'+esc(a)+'</span><strong>'+fmt(b)+'</strong><small>'+esc(c)+'</small></div>').join('');
 const orderLabel=o=>o.code+' · '+o.product+(o.closed?' (đã giao)':'');
 options($('ldOutOrder'),data.orders.filter(o=>!o.closed),orderLabel);options($('ldProgOrder'),data.orders,orderLabel);options($('ldCostOrder'),data.orders,orderLabel);options($('ldMaterialSelect'),data.materialBalances,m=>m.code+' · '+m.name+' ('+m.unit+')');
 $('ldBalances').className='';$('ldBalances').innerHTML=table(['Mã / tên','ĐVT','Tồn đầu','Nhập','Xuất','Tồn hiện tại'],data.materialBalances.map(r=>['<b>'+esc(r.code)+'</b><small>'+esc(r.name)+'</small>',esc(r.unit),fmt(r.opening),fmt(r.received),fmt(r.issued),'<b>'+fmt(r.balance)+'</b>']),'Chưa có tồn đầu đã duyệt. Không xác định số dư.');
 $('ldStageKpis').innerHTML=Object.entries(stages).map(([k,label])=>{const r=data.progressByStage.find(x=>x.stage===k);return '<div><span>'+esc(label)+'</span><strong>'+fmt(r?.qty)+'</strong><span>'+(r?fmt(r.records)+' phiếu':'Chưa ghi nhận')+'</span></div>'}).join('');
 $('ldTeamRows').innerHTML=table(['Tổ / chuyền','Công đoạn','SL','Số phiếu'],data.teamByStage.map(r=>[esc(r.team),esc(stages[r.stage]),fmt(r.qty),fmt(r.records)]),'Chưa có tiến độ đã duyệt ngày '+data.day+'.');
 const costState={matched:'Đã đối chiếu',provisional:'Chi phí tạm',stale:'ERP cũ',changed:'ERP thay đổi'};
 $('ldCosts').innerHTML=table(['Mã đơn','Tổng chi phí','Doanh thu W đã ghi','Trạng thái','Giá thành/SP','Lợi nhuận','Biên'],data.costRows.map(r=>[esc(r.orderCode),money(r.total),money(r.payload.erp?.actualRevenue),badge(costState[r.costState],r.costState==='matched'?'good':'warn'),money(r.unitCost),r.profit===null?'—':'<b class="'+(r.profit<0?'op-attention':'')+'">'+money(r.profit)+'</b>',r.margin===null?'—':fmt(r.margin)+'%']),'Chưa có chi phí được duyệt. Không suy ra lợi nhuận.');
 renderHistory();setControls();
}
function describe(r){return r.kind==='material'?moves[r.movement]+' · '+r.materialCode+' · '+fmt(r.qty)+' '+r.unit+(r.orderCode?' · '+r.orderCode:''):r.kind==='progress'?r.orderCode+' · '+stages[r.stage]+' · '+r.team+' · '+fmt(r.qty)+' SP':r.orderCode+' · '+money(r.total)+(r.finalized?' · Chốt':' · Tạm');}
function renderHistory(){
 if(!data)return;const state=val('ldState'),query=val('ldSearch').trim().toLowerCase();
 const records=data.records.filter(r=>r.kind===tab&&(state==='all'||r.state===state)&&(!query||(describe(r)+' '+r.payload.note+' '+r.id+' '+r.materialName).toLowerCase().includes(query)));
 $('ldHistory').innerHTML=table(['Ngày / bản ghi','Nội dung','Trạng thái','Tham chiếu / lý do','Thao tác'],records.map(r=>[esc(r.day)+'<small>'+esc(r.id.slice(0,12))+' · v'+r.revision+' · '+esc(stamp(r.updatedAt))+'</small>',esc(describe(r))+(r.kind==='progress'&&r.payload.hours!=null?'<small>'+fmt(r.payload.hours)+' giờ</small>':''),badge(states[r.state],r.state==='approved'?'good':r.state==='draft'?'warn':''),esc(r.payload.note||'—')+(r.voidReason?'<small>Hủy: '+esc(r.voidReason)+'</small>':''),r.state==='voided'?'—':'<div class="ld-actions">'+(r.state==='draft'?'<button class="button primary op-mini" data-ld-action="approve" data-id="'+esc(r.id)+'">Duyệt</button>':'')+'<button class="button outline op-mini" data-ld-action="void" data-id="'+esc(r.id)+'">Hủy</button></div>']),'Chưa có bản ghi phù hợp.')+(data.records.length>=data.limits.records?'<p class="op-note">Hiển thị tối đa '+data.limits.records+' bản ghi gần nhất, ưu tiên nháp.</p>':'');
 for(const b of $$('[data-ld-action]')){b.disabled=busy();b.onclick=()=>openDecision(b.dataset.id,b.dataset.ldAction);}
}
async function request(path,body){const r=await fetch(path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});let d;try{d=await r.json()}catch{throw Error('Chưa xác nhận dữ liệu. Kiểm tra đăng nhập và thử lại.')}if(!r.ok||d.status!=='success')throw Error(d.error||'Yêu cầu chưa được xác nhận.');return d;}
let requestedLedger=null;
export function targetLedger(mode,code){requestedLedger={mode,code}}
export async function loadLedger(){
 if(loading)return;loading=true;ready=false;msg('ldError','');setControls();
 try{const d=await request('/api/ledger?day='+encodeURIComponent(val('ldReportDay')||dateVN()));data=d.data;ready=true;}catch(e){data=null;msg('ldError',e.message);}
 finally{loading=false;render();
  if(requestedLedger&&data){
   const {mode,code}=requestedLedger;requestedLedger=null;
   if(!['material','progress','cost'].includes(mode))return;
   showTab(mode);
   const id=mode==='progress'?'ldProgOrder':'ldCostOrder';
   if(code&&data.orders.some(o=>o.code===code)){
    const form=$(id).closest('form');
    if($(id).value!==code&&Array.from(form.querySelectorAll('input:not([type=date]):not([type=checkbox]),textarea')).some(el=>el.value.trim()))msg('ldError','Còn nội dung phiếu đang nhập. Hãy kiểm tra mã đơn trước khi lưu.');
    else{$(id).value=code;setControls();}
   }
   $('ld-'+mode).scrollIntoView({block:'start'});
  }
 }
}
function sumParts(){const values=parts.map((_,i)=>number('ldPart'+i));$('ldCostSum').textContent=values.some(v=>v===null||!Number.isInteger(v)||v<0)?'Chưa nhập đủ và hợp lệ 9 khoản.':'Tổng chi phí ghi nhận: '+money(values.reduce((a,b)=>a+b,0));return values;}
async function create(kind,body,form){
 if(busy())return;const fingerprint=JSON.stringify(body);if(pending[kind]?.fingerprint!==fingerprint)pending[kind]={fingerprint,id:'LED-'+crypto.randomUUID()};
 posting=true;setControls();msg('ldError','');msg('ldNotice','');
 try{await request('/api/ledger/draft',{...body,id:pending[kind].id});delete pending[kind];form.reset();const day=form.querySelector('input[type=date]');if(day)day.value=dateVN();sumParts();msg('ldNotice','Đã lưu nháp. Kiểm tra nhật ký và duyệt để có hiệu lực.');await loadLedger();}
 catch(e){msg('ldError',e.message+' Nếu mạng gián đoạn, thử lại cùng nội dung hoặc làm mới nhật ký.');}
 finally{posting=false;setControls();}
}
function openDecision(id,a){if(busy())return;dialogRecord=data.records.find(x=>x.id===id);if(!dialogRecord)return;action=a;$('ldDialogTitle').textContent=a==='approve'?'Duyệt bản ghi':'Hủy bản ghi';$('ldDialogSummary').textContent=describe(dialogRecord)+(a==='approve'?'. Bản ghi sẽ được tính vào sổ nếu đáp ứng các điều kiện.':'. Bản ghi không còn được tính; lịch sử và lý do vẫn được lưu.');$('ldReasonWrap').hidden=a!=='void';$('ldReason').value='';msg('ldDialogError','');$('ldDialog').showModal();}
async function decide(){if(posting||!dialogRecord)return;const reason=val('ldReason').trim();if(action==='void'&&reason.length<5){msg('ldDialogError','Nhập lý do hủy ít nhất 5 ký tự.');return;}posting=true;$('ldConfirm').disabled=true;$('ldCancel').disabled=true;msg('ldDialogError','');setControls();
 try{await request('/api/ledger/decision',{id:dialogRecord.id,action,revision:dialogRecord.revision,reason});$('ldDialog').close();msg('ldNotice',action==='approve'?'Đã duyệt bản ghi.':'Đã hủy và lưu lý do.');await loadLedger();}
 catch(e){msg('ldDialogError',e.message);}
 finally{posting=false;$('ldConfirm').disabled=false;$('ldCancel').disabled=false;setControls();}
}
export function initLedger(){
 for(const id of ['ldMatDay','ldProgDay','ldCostDay','ldReportDay']){$(id).value=dateVN();$(id).max=dateVN();}
 $('ldCostParts').innerHTML=parts.map((p,i)=>'<label>'+esc(p)+'<input id="ldPart'+i+'" type="number" min="0" max="1000000000000" step="1" required placeholder="VND"></label>').join('');
 for(const b of $$('[data-ld-tab]'))b.onclick=()=>showTab(b.dataset.ldTab);
 $('ldReload').onclick=loadLedger;$('ldReportDay').onchange=loadLedger;$('ldMove').onchange=setControls;$('ldCostOrder').onchange=setControls;$('ldCostParts').oninput=sumParts;
 $('ldState').onchange=renderHistory;$('ldSearch').oninput=renderHistory;$('ldCancel').onclick=()=>$('ldDialog').close();$('ldConfirm').onclick=decide;$('ldDialog').addEventListener('cancel',e=>{if(posting)e.preventDefault()});
 $('ldMatForm').onsubmit=e=>{e.preventDefault();const movement=val('ldMove'),m=data?.materialBalances.find(x=>x.code===val('ldMaterialSelect'));const body={kind:'material',day:val('ldMatDay'),movement,materialCode:movement==='opening'?val('ldCode'):m?.code||'',materialName:movement==='opening'?val('ldName'):m?.name||'',unit:movement==='opening'?val('ldUnit'):m?.unit||'',qty:number('ldMatQty'),note:val('ldMatNote')};if(movement==='out')body.orderCode=val('ldOutOrder');create('material',body,e.currentTarget)};
 $('ldProgressForm').onsubmit=e=>{e.preventDefault();create('progress',{kind:'progress',day:val('ldProgDay'),orderCode:val('ldProgOrder'),stage:val('ldStage'),team:val('ldTeam'),qty:number('ldProgQty'),hours:number('ldHours'),note:val('ldProgNote')},e.currentTarget)};
 $('ldCostForm').onsubmit=e=>{e.preventDefault();create('cost',{kind:'cost',day:val('ldCostDay'),orderCode:val('ldCostOrder'),parts:sumParts(),finalized:$('ldFinal').checked,note:val('ldCostNote')},e.currentTarget)};
 showTab(tab);setControls();
}
