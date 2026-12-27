const $=id=>document.getElementById(id),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v==null?'—':Number(v).toLocaleString('vi-VN',{maximumFractionDigits:2});
const money=v=>v==null?'—':fmt(v)+' đ',hours=v=>v==null?'—':fmt(v/60)+' giờ';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const stamp=v=>v?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
const stageNames={cut:'Cắt',sewing:'May',iron:'Ủi',finish:'Hoàn thiện',qc:'Kiểm tra chất lượng',packing:'Đóng gói',other:'Khác'};
const stateNames={draft:'Nháp',approved:'Đã duyệt',voided:'Đã hủy'};
const empty=t=>'<div class="op-empty">'+esc(t)+'</div>';
const tag=(t,c='')=>'<span class="op-badge '+c+'">'+esc(t)+'</span>';
const table=(h,r,no)=>r.length?'<div class="op-table-wrap"><table><thead><tr>'+h.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+r.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty(no);
const num=id=>$(id).value===''?null:Number($(id).value),val=id=>$(id).value;
let data=null,tab='staff',loading=false,writing=false,teamEdit=null,staffEdit=null,pending={},dialogRecord=null,decision=null,onPrepare=null;
const busy=()=>loading||writing;
function notice(id,text){$(id).hidden=!text;$(id).textContent=text||'';}
function choices(id,items,label,key='code'){const opt=$(id),old=opt.value;opt.innerHTML='<option value="">Chọn…</option>'+items.map(x=>'<option value="'+esc(x[key])+'">'+esc(label(x))+'</option>').join('');if(items.some(x=>x[key]===old))opt.value=old;}
function setControls(){
 const ready=!!data&&!busy(),t=data?.teams||[],staff=data?.staff||[],a=data?.attendanceForDay||[];
 for(const id of ['hrReload','hrDay','hrMonth','hrPrepare','hrNewTeam','hrNewStaff'])$(id).disabled=busy();
 $('hrTeamForm').querySelector('button[type=submit]').disabled=!ready;
 $('hrStaffForm').querySelector('button[type=submit]').disabled=!ready||!t.length;
 $('hrAttendanceForm').querySelector('button[type=submit]').disabled=!ready||!staff.some(x=>x.active);
 $('hrLaborForm').querySelector('button[type=submit]').disabled=!ready||!a.some(x=>x.remaining>0)||!data?.source?.fresh||!data?.orders?.length;
 $('hrCsv').disabled=!ready||!data?.payroll.length;
 for(const b of $$('[data-hr-edit],[data-hr-decision]'))b.disabled=!ready;
}
function showTab(key){tab=key;for(const b of $$('[data-hr-tab]')){b.classList.toggle('active',b.dataset.hrTab===key);b.setAttribute('aria-selected',String(b.dataset.hrTab===key));$('hr-'+b.dataset.hrTab).hidden=b.dataset.hrTab!==key;}}
function render(){
 const d=data;if(!d){$('hrSource').textContent='Chưa xác nhận dữ liệu.';$('hrKpis').innerHTML='';for(const id of ['hrTeamList','hrStaffList','hrAttList','hrStageTable','hrPayroll','hrOrderCosts','hrHistory'])$(id).innerHTML=empty('Chưa đọc được sổ.');setControls();return;}
 const s=d.summary;$('hrSource').textContent=d.source?(d.source.fresh?'Đã đọc · ':'Quá 24 giờ · ')+stamp(d.source.readAt)+' · '+fmt(d.source.orderCount)+' mã đơn':'Chưa có bản đọc ERP. Hồ sơ và chấm công vẫn hoạt động.';
 $('hrKpis').innerHTML=[['Nhân sự hoạt động',fmt(s.activeStaff),fmt(s.activeTeams)+' chuyền'],['Ca đã duyệt',fmt(s.attendanceRecords),s.day+' · '+hours(s.attendanceMinutes)],['Giờ phân bổ đơn',hours(s.laborMinutes),fmt(s.laborRecords)+' phiếu đã duyệt'],['Tiền công tháng',money(s.monthWage),s.month+' · '+fmt(s.monthLaborRecords)+' phiếu']].map(([a,b,c])=>'<div class="panel op-kpi"><span>'+esc(a)+'</span><strong>'+esc(b)+'</strong><small>'+esc(c)+'</small></div>').join('');
 choices('hrStaffTeam',d.teams,t=>t.code+' · '+t.name+(t.active?'':' (ngừng)'));
 choices('hrAttStaff',d.staff.filter(x=>x.active),x=>x.code+' · '+x.name);
 choices('hrLaborAttendance',d.attendanceForDay.filter(x=>x.remaining>0),x=>x.staffCode+' · '+x.staffName+' · còn '+x.remaining+' phút','id');
 choices('hrOrder',d.orders,o=>o.code+' · '+o.product+(o.closed?' (đã giao)':''));
 const masterBtn=(kind,code)=>'<button class="button outline op-mini" data-hr-edit="'+kind+'" data-code="'+esc(code)+'">Sửa</button>';
 $('hrTeamList').innerHTML=table(['Mã / Tên','Trạng thái','Thao tác'],d.teams.map(t=>['<b>'+esc(t.code)+'</b><small>'+esc(t.name)+'</small>',tag(t.active?'Hoạt động':'Ngừng',t.active?'good':''),masterBtn('team',t.code)]),'Chưa khai báo chuyền. Thêm chuyền thực tế trước.');
 const names=Object.fromEntries(d.teams.map(t=>[t.code,t.name]));
 $('hrStaffList').innerHTML=table(['Mã / Tên','Chuyền','Trạng thái',''],d.staff.map(t=>['<b>'+esc(t.code)+'</b><small>'+esc(t.name)+'</small>',esc(names[t.teamCode]||t.teamCode),tag(t.active?'Hoạt động':'Ngừng',t.active?'good':''),masterBtn('staff',t.code)]),'Chưa khai báo nhân sự.');
 for(const b of $$('[data-hr-edit]'))b.onclick=()=>editMaster(b.dataset.hrEdit,b.dataset.code);
 $('hrAttList').innerHTML=table(['Nhân sự','Chuyền','Vào / ra','Ca thực tế','Đã phân bổ','Còn lại'],d.attendanceForDay.map(r=>[esc(r.staffCode)+'<small>'+esc(r.staffName)+'</small>',esc(r.teamName),esc(r.payload.start)+' – '+esc(r.payload.end)+(r.payload.overnight?' (+1 ngày)':'')+'<small>Nghỉ '+fmt(r.payload.breakMinutes)+' phút</small>',hours(r.minutes),hours(r.allocated),'<b>'+hours(r.remaining)+'</b>']),'Chưa có ca đã duyệt ngày '+s.day+'. Không kết luận vắng mặt.');
 $('hrStageTable').innerHTML=table(['Chuyền','Công đoạn','Lượt SP đã ghi','Giờ phân bổ','SP / giờ','Tiền công'],d.stageByTeam.map(r=>[esc(r.teamCode),esc(stageNames[r.stage]),fmt(r.qty)+(r.unmeasured?'<small>Chưa đủ SL thực đo</small>':''),hours(r.minutes),fmt(r.qtyPerLaborHour),money(r.wage)]),'Chưa có phiếu công đoạn đã duyệt ngày '+s.day+'.');
 $('hrPayroll').innerHTML=table(['Nhân sự','Số ca','Giờ ca','Giờ phân bổ','Phiếu công','Tiền công'],d.payroll.map(r=>[esc(r.staffCode)+'<small>'+esc(d.staff.find(x=>x.code===r.staffCode)?.name||r.staffName)+'</small>',fmt(r.attendanceRecords),hours(r.attendanceMinutes),hours(r.laborMinutes),fmt(r.laborRecords),'<span class="hr-amount">'+money(r.wage)+'</span>']),'Chưa có dữ liệu đã duyệt trong tháng.');
 $('hrOrderCosts').innerHTML=table(['Mã đơn','Số phiếu','Giờ lao động','Theo SP','Theo giờ','Tổng tiền công'],d.orderCosts.map(r=>[esc(r.orderCode),fmt(r.records),hours(r.minutes),money(r.pieceWage),money(r.hourWage),'<b class="hr-amount">'+money(r.wage)+'</b>']),'Chưa có tiền công đã duyệt theo đơn. Không coi bằng 0.');
 renderHistory();attPreview();laborPreview();setControls();
}
function editMaster(kind,code){
 const t=(kind==='team'?data.teams:data.staff).find(x=>x.code===code);if(!t)return;
 const pre=kind==='team'?'hrTeam':'hrStaff';if(kind==='team')teamEdit=t;else staffEdit=t;
 $(pre+'Code').value=t.code;$(pre+'Code').disabled=true;$(pre+'Name').value=t.name;$(pre+'Active').value=String(t.active);if(kind==='staff')$('hrStaffTeam').value=t.teamCode;$(pre+'Name').focus();
}
function resetMaster(kind){const pre=kind==='team'?'hrTeam':'hrStaff';if(kind==='team')teamEdit=null;else staffEdit=null;$(pre+'Form').reset();$(pre+'Code').disabled=false;setControls();}
function describe(r){return r.kind==='attendance'?'Ca '+r.staffCode+' · '+r.staffName+' · '+hours(r.minutes):r.orderCode+' · '+stageNames[r.stage]+' · '+r.staffCode+' · '+(r.basis==='piece'?fmt(r.qty)+' SP × '+money(r.rate):hours(r.minutes)+' × '+money(r.rate)+'/giờ')+' = '+money(r.wage);}
function renderHistory(){if(!data)return;const state=val('hrState'),kind=val('hrKind'),search=val('hrSearch').trim().toLowerCase();
 const rows=data.records.filter(r=>(state==='all'||r.state===state)&&(kind==='all'||r.kind===kind)&&(!search||(describe(r)+' '+r.payload.note+' '+r.teamName).toLowerCase().includes(search)));
 $('hrHistory').innerHTML=table(['Ngày / ca','Nội dung','Trạng thái','Ghi chú','Thao tác'],rows.map(r=>[esc(r.day)+'<small>'+esc(r.teamName)+' · v'+r.revision+'</small>',esc(describe(r))+'<small>'+esc(stamp(r.updatedAt))+'</small>',tag(stateNames[r.state],r.state==='approved'?'good':r.state==='draft'?'warn':''),esc(r.payload.note||'—')+(r.voidReason?'<small>Hủy: '+esc(r.voidReason)+'</small>':''),r.state==='voided'?'—':'<div class="ld-actions">'+(r.state==='draft'?'<button class="button primary op-mini" data-hr-decision="approve" data-id="'+esc(r.id)+'">Duyệt</button>':'')+'<button class="button outline op-mini" data-hr-decision="void" data-id="'+esc(r.id)+'">Hủy</button></div>']),'Chưa có phiếu phù hợp.');
 for(const b of $$('[data-hr-decision]'))b.onclick=()=>openDecision(b.dataset.id,b.dataset.hrDecision);setControls();
}
function attPreview(){const a=val('hrStart'),b=val('hrEnd'),rest=num('hrBreak');let gross=null;if(a&&b&&rest!==null){const m=t=>Number(t.slice(0,2))*60+Number(t.slice(3));gross=m(b)-m(a)+($('hrOvernight').checked?1440:0)-rest;} $('hrAttPreview').textContent=gross>0?'Thời lượng ca dự kiến ghi: '+hours(gross)+' ('+fmt(gross)+' phút).':'Chưa đủ giờ vào/ra hợp lệ.';}
function laborPreview(){
 const a=data?.attendanceForDay.find(x=>x.id===val('hrLaborAttendance')),basis=val('hrBasis'),q=num('hrQty'),mins=num('hrMinutes'),rate=num('hrRate');
 $('hrQty').min=basis==='piece'?'1':'0';$('hrRateLabel').firstChild.textContent=basis==='piece'?'Đơn giá (đ/SP)':'Đơn giá (đ/giờ)';$('hrMinutes').max=a?Math.max(1,a.remaining):1440;
 const wage=basis==='piece'&&q!==null&&rate!==null?q*rate:basis==='hour'&&mins!==null&&rate!==null?Math.round(mins*rate/60):null;
 $('hrWagePreview').textContent=wage===null?'Chưa đủ dữ liệu tính tiền công.':'Tiền công dự tính: '+money(wage)+' · chỉ hiệu lực khi duyệt.';
 $('hrLaborHint').textContent=!data?.source?.fresh?'Cần đọc ERP trong 24 giờ.':!data?.attendanceForDay.some(x=>x.remaining>0)?'Cần duyệt ca còn phút chưa phân bổ đúng ngày.':a?'Ca còn '+a.remaining+' phút; nhập thời gian trực tiếp.':'Chọn ca đã duyệt. Phiếu theo giờ nhập SL đạt 0 nếu không đo được.';
}
async function req(path,body){const r=await fetch(path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});let x;try{x=await r.json()}catch{throw Error('Không đọc được máy chủ. Kiểm tra đăng nhập.')}if(!r.ok||x.status!=='success')throw Error(x.error||'Chưa xác nhận yêu cầu.');return x;}
export async function loadHR(){if(loading)return;loading=true;notice('hrError','');setControls();try{data=(await req('/api/workforce?day='+encodeURIComponent(val('hrDay'))+'&month='+encodeURIComponent(val('hrMonth')))).data;}catch(e){data=null;notice('hrError',e.message)}finally{loading=false;render();}}
async function write(path,body,success,after){if(busy()||!data)return;writing=true;notice('hrError','');notice('hrNotice','');setControls();try{const out=await req(path,body);after?.(out);notice('hrNotice',success);await loadHR();}catch(e){notice('hrError',e.message+' Kiểm tra và thử lại.')}finally{writing=false;setControls()}}
function create(kind,body,form){const fingerprint=JSON.stringify(body);if(pending[kind]?.fingerprint!==fingerprint)pending[kind]={fingerprint,id:'HR-'+crypto.randomUUID()};write('/api/workforce/draft',{...body,id:pending[kind].id},'Đã lưu phiếu nháp; chỉ được tính sau khi duyệt.',()=>{delete pending[kind];form.reset();attPreview();laborPreview()});}
function openDecision(id,action){if(busy())return;dialogRecord=data.records.find(x=>x.id===id);if(!dialogRecord)return;decision=action;$('hrDlgTitle').textContent=action==='approve'?'Duyệt phiếu':'Hủy phiếu';$('hrDlgSummary').textContent=describe(dialogRecord)+(action==='approve'?'. Chỉ ghi sổ nội bộ, không chi tiền.':'. Lịch sử và lý do được giữ lại.');$('hrReasonWrap').hidden=action!=='void';$('hrReason').value='';notice('hrDlgError','');$('hrDialog').showModal();}
async function decide(){if(busy()||!dialogRecord)return;const reason=val('hrReason').trim();if(decision==='void'&&reason.length<5){notice('hrDlgError','Nhập lý do hủy từ 5 ký tự.');return;}writing=true;$('hrConfirm').disabled=true;$('hrCancel').disabled=true;setControls();try{await req('/api/workforce/decision',{id:dialogRecord.id,revision:dialogRecord.revision,action:decision,reason});$('hrDialog').close();notice('hrNotice',decision==='approve'?'Đã duyệt và cập nhật tổng hợp.':'Đã hủy và lưu lý do.');await loadHR()}catch(e){notice('hrDlgError',e.message)}finally{writing=false;$('hrConfirm').disabled=false;$('hrCancel').disabled=false;setControls()}}
function exportCSV(){if(!data?.payroll.length)return;const cell=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};const rows=[['Tháng','Mã nhân sự','Tên','Số ca','Phút chấm công','Phút phân bổ','Số phiếu','Tiền công VND (nội bộ)'],...data.payroll.map(r=>[data.summary.month,r.staffCode,data.staff.find(x=>x.code===r.staffCode)?.name||r.staffName,r.attendanceRecords,r.attendanceMinutes,r.laborMinutes,r.laborRecords,r.wage])];const blob=new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Arden-TienCong-'+data.summary.month+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function initHR(prepare){
 onPrepare=prepare;$('hrDay').max=today();$('hrDay').value=today();$('hrMonth').max=today().slice(0,7);$('hrMonth').value=today().slice(0,7);
 for(const b of $$('[data-hr-tab]'))b.onclick=()=>showTab(b.dataset.hrTab);$('hrDay').onchange=loadHR;$('hrMonth').onchange=loadHR;$('hrReload').onclick=loadHR;
 $('hrNewTeam').onclick=()=>resetMaster('team');$('hrNewStaff').onclick=()=>resetMaster('staff');
 $('hrTeamForm').onsubmit=e=>{e.preventDefault();write('/api/workforce/team',{code:val('hrTeamCode'),name:val('hrTeamName'),active:val('hrTeamActive')==='true',revision:teamEdit?.revision??null},'Đã lưu chuyền.',()=>resetMaster('team'))};
 $('hrStaffForm').onsubmit=e=>{e.preventDefault();write('/api/workforce/staff',{code:val('hrStaffCode'),name:val('hrStaffName'),teamCode:val('hrStaffTeam'),active:val('hrStaffActive')==='true',revision:staffEdit?.revision??null},'Đã lưu hồ sơ.',()=>resetMaster('staff'))};
 $('hrAttendanceForm').oninput=attPreview;$('hrLaborForm').oninput=laborPreview;$('hrLaborAttendance').onchange=laborPreview;$('hrBasis').onchange=laborPreview;
 $('hrAttendanceForm').onsubmit=e=>{e.preventDefault();create('attendance',{kind:'attendance',day:val('hrDay'),staffCode:val('hrAttStaff'),start:val('hrStart'),end:val('hrEnd'),overnight:$('hrOvernight').checked,breakMinutes:num('hrBreak'),note:val('hrAttNote')},e.currentTarget)};
 $('hrLaborForm').onsubmit=e=>{e.preventDefault();create('labor',{kind:'labor',day:val('hrDay'),attendanceId:val('hrLaborAttendance'),orderCode:val('hrOrder'),stage:val('hrStage'),basis:val('hrBasis'),qty:num('hrQty'),minutes:num('hrMinutes'),rate:num('hrRate'),note:val('hrLaborNote')},e.currentTarget)};
 $('hrState').onchange=renderHistory;$('hrKind').onchange=renderHistory;$('hrSearch').oninput=renderHistory;$('hrCancel').onclick=()=>$('hrDialog').close();$('hrConfirm').onclick=decide;$('hrDialog').addEventListener('cancel',e=>{if(writing)e.preventDefault()});$('hrCsv').onclick=exportCSV;
 $('hrPrepare').onclick=()=>onPrepare?.({title:'V10 · Rà soát chấm công & tiền công V11',request:'Đọc get_workforce_overview ngày '+val('hrDay')+', tháng '+val('hrMonth')+' và bản ERP mới. Chỉ dùng số liệu tổng hợp V11 đã duyệt. Rà phút chấm công/phút phân bổ, năng suất từng công đoạn và tổng tiền công theo mã đơn. Phân công AI Nhân sự, Sản xuất và Kế toán; không đưa tên hoặc lương cá nhân, không ra quyết định nhân sự, không chi tiền, không ghi ERP. Nêu nguồn, dữ liệu thiếu và đề xuất đối chiếu.'});showTab(tab);setControls();
}
