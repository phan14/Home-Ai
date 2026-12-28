const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=v=>v===null||v===undefined?'—':Number(v).toLocaleString('vi-VN',{maximumFractionDigits:3});
const date=v=>v?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
const roles={production:'AI Sản xuất',materials:'AI Kho vật tư',quotation:'AI Giá thành',logistics:'AI Giao hàng',audit:'AI Đối soát',analytics:'AI Báo cáo',orders:'AI Đơn hàng',accounting:'AI Kế toán',director:'Giám đốc AI',hr:'AI Nhân sự'};
const severity={urgent:'Ưu tiên cao',review:'Cần rà soát',info:'Thiếu dữ liệu'};
const stage={draft:'Nháp chờ duyệt',queued:'Đã duyệt',processing:'Đang xử lý',review:'Chờ nghiệm thu',accepted:'Đã nghiệm thu',cancelled:'Đã hủy'};
const stageName={cut:'Cắt',sewing:'May',finish:'Hoàn thiện',defect:'Hàng lỗi'};
const methods={chatgpt_import:'ChatGPT đọc nguồn',manual_live:'Đọc ERP trên Office',settings_recheck:'Tính lại cấu hình',source_read:'Lỗi lần đọc'};
const empty=t=>'<div class="op-empty">'+esc(t)+'</div>';
const table=(h,r,no)=>r.length?'<div class="op-table-wrap"><table><thead><tr>'+h.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+r.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty(no);
const tag=(t,c='')=>'<span class="op-badge '+c+'">'+esc(t)+'</span>';
let data=null,busy=false,initialized=false;
function notice(id,text){$(id).hidden=!text;$(id).textContent=text||'';}
function enable(){for(const id of ['wtReload','wtSync'])$(id).disabled=busy;$('wtCapacityForm').querySelector('button').disabled=busy||!data;$('wtDemandForm').querySelector('button').disabled=busy||!data?.materials?.length;}
function renderAlerts(){
 const report=data?.report,filter=$('wtFilter').value;if(!report){$('wtAlerts').innerHTML=empty('Chưa có lượt giám sát đã lưu. Hãy đồng bộ ERP.');return;}
 const a=report.alerts.filter(x=>filter==='all'||x.severity===filter);
 $('wtAlerts').innerHTML=a.length?'<div class="wt-rows">'+a.map(x=>'<article class="wt-alert '+esc(x.severity)+'"><div class="wt-top"><div><div class="wt-title"><h3>'+esc(x.title)+'</h3>'+tag(severity[x.severity],x.severity==='urgent'?'urgent':x.severity==='review'?'warn':'')+tag(n(x.count)+' dấu hiệu')+'</div><p>'+esc(roles[x.role]||x.role)+' · '+esc(x.action)+'</p><div class="wt-job">'+(x.jobId?'Nhiệm vụ: '+esc(stage[x.jobStage]||'Chưa xác nhận trạng thái'):x.proposalError?'Chưa lưu được nhiệm vụ nháp.':'Chưa có nhiệm vụ')+'</div></div>'+(x.jobId?'<button class="button outline op-mini" data-page="work" data-open-job="'+esc(x.jobId)+'">Xem nhiệm vụ</button>':'')+'</div><details><summary>Chi tiết có nguồn ('+n(x.codeCount)+' mã / nhóm)</summary><ul>'+x.items.map(i=>'<li><b>'+esc(i.code)+'</b>'+esc(i.message)+'</li>').join('')+'</ul>'+(x.truncated?'<p>Chỉ hiện 100 chi tiết; cần mở ERP để rà tiếp.</p>':'')+'</details></article>').join('')+'</div>':empty(filter==='all'?'Không có cảnh báo theo các quy tắc trong bản đọc này; không bảo đảm mọi rủi ro đã được loại trừ.':'Không có cảnh báo thuộc nhóm lọc.');
}
function setMaterial(){const m=data?.materials.find(x=>x.code===$('wtMaterial').value),d=m?data?.settings?.demands?.[m.code]:null;$('wtDemand').value=d?.qty??'';$('wtMatHint').textContent=m?'Tồn đã duyệt: '+n(m.balance)+' '+m.unit+'. Nhập nhu cầu cùng đơn vị; để trống rồi lưu để bỏ xác nhận.':'Khai báo tồn đầu trong Sổ vận hành trước.';}
function render(){
 const r=data?.report,l=data?.latest,s=data?.source,success=data?.lastSuccess;
 const health=!s?'Chưa có ERP':!s.fresh?'Nguồn đã cũ':l?.status==='failure'?'Lần đọc gặp lỗi':!r||data.sourceWarning?'Chờ xác minh giám sát':'Đã xác minh dữ liệu';
 $('wtHealth').textContent=health;$('wtHealth').className=health==='Đã xác minh dữ liệu'?'wt-good':'wt-bad';document.querySelector('.wt-health').classList.toggle('warn',health!=='Đã xác minh dữ liệu');
 $('wtSource').textContent=s?'ERP: '+date(s.readAt)+' · '+n(s.metrics?.uniqueOrders)+' mã đơn':'Chưa xác nhận bản đọc ERP.';
 $('wtLast').textContent=date(l?.checkedAt);$('wtLastDetail').textContent=l?(methods[l.method]||l.method)+' · '+(l.status==='success'?'Đã lưu':'Lỗi nguồn'):'Lịch mục tiêu: mỗi giờ · VN';
 notice('wtWarning',data?.sourceWarning||(l?.status==='failure'?l.reason+' Bản đọc tốt gần nhất được giữ lại.':null));
 const mm=r?.metrics;
 $('wtKpis').innerHTML=[['Đơn chưa hoàn tất',mm?.openRows,'Dòng ERP trong lần giám sát'],['Hạn đã qua',mm?.pastDueRows,'Kiểm tra trạng thái giao'],['Đơn sát hạn',mm?.nearRows,'≤ 3 ngày làm việc'],['Nhóm cần xem',r?.alerts.length,'Cảnh báo có căn cứ']].map(([a,b,c])=>'<article class="panel op-kpi"><span>'+esc(a)+'</span><strong>'+n(b)+'</strong><small>'+esc(c)+'</small></article>').join('');
 renderAlerts();
 const old=$('wtMaterial').value;$('wtMaterial').innerHTML='<option value="">Chọn vật tư…</option>'+((data?.materials||[]).map(x=>'<option value="'+esc(x.code)+'">'+esc(x.code+' · '+x.name+' ('+x.unit+')')+'</option>').join(''));if(data?.materials.some(x=>x.code===old))$('wtMaterial').value=old;setMaterial();
 $('wtCapacity').value=data?.settings.capacity??'';
 $('wtMaterials').innerHTML=table(['Mã / ĐVT','Tồn','Nhu cầu','Thiếu'],(r?.materialForecast||[]).map(x=>[esc(x.code)+'<small>'+esc(x.unit)+'</small>',n(x.balance),x.stale?'Cần xác nhận lại':n(x.demand),x.gap===null?'—':x.gap>0?tag(n(x.gap),'urgent'):n(x.gap)]),'Chưa có số dư đã duyệt trong lần giám sát. Không suy ra tồn kho.');
 const c=r?.capacity;
 $('wtCapacityResult').innerHTML=c?'<div class="wt-scenario"><strong>'+n(c.requested)+' SP</strong> · '+n(c.eligible)+' lệnh đủ tiêu chí<br>Loại khỏi kịch bản: '+n(c.excluded)+' lệnh · '+(c.daily===null?'Chưa có công suất xác nhận.':'Giả định '+n(c.daily)+' SP/ngày.')+'</div>'+table(['Mã / hạn','SL yêu cầu','Lũy kế','Vượt kịch bản'],c.rows.slice(0,30).map(x=>[esc(x.code)+'<small>'+esc(x.due)+'</small>',n(x.requested),n(x.cumulative),x.over===null||x.workdays<0?'—':x.over>0?tag(n(x.over),'warn'):n(x.over)]),'Chưa có lệnh đủ tiêu chí.')+(c.rows.length>30?'<p class="op-note">Hiển thị 30 lệnh gần hạn nhất.</p>':''):empty('Chưa có bản giám sát.');
 $('wtProgress').innerHTML=Object.entries(stageName).map(([k,label])=>{const s=r?.progress.stages.find(x=>x.stage===k);return '<div><span>'+esc(label)+'</span><strong>'+n(s?.qty)+'</strong><span>'+(s?n(s.records)+' phiếu · '+esc(r.progress.day):'Chưa ghi nhận')+'</span></div>'}).join('');
 const ds=data?.dispatch?.summary;$('wtDispatch').textContent=ds?'Điều phối V12 · '+ds.assigned+' đơn xếp được chuyền · '+ds.waiting+' đơn cần kiểm tra · '+ds.late+' dự kiến sau hạn':'Chưa đọc được lịch chuyền.';
 const hs=data?.workforce?.summary; $('wtHR').textContent=hs?'V11 · '+n(hs.activeStaff)+' nhân sự hoạt động · '+n(hs.attendanceRecords)+' ca đã duyệt hôm nay · '+(hs.dayWage===null?'Chưa có tiền công ngày đã duyệt':n(hs.dayWage)+' đ tiền công ngày đã duyệt'):'Chưa xác nhận sổ V11.';
 const costs=r?.costCoverage;$('wtCost').textContent=costs?'Chi phí V9 đã duyệt: '+n(costs.internalApproved)+' mã · ERP: '+n(costs.erpRecorded)+' bản, '+n(costs.erpReconciled)+' mã đối chiếu. '+(!costs.internalApproved&&!costs.erpRecorded?'Chưa đủ dữ liệu lợi nhuận.':'Không cộng chồng hai nguồn.'):'Chưa xác nhận chi phí.';
 const b=data?.brief;$('wtBriefStamp').textContent=b?'Ngày '+b.day+' · Nguồn '+date(b.sourceReadAt)+' · Lưu '+date(b.savedAt):'Chưa có báo cáo AI được lưu.';
 $('wtBrief').innerHTML=b?'<p class="wt-brief">'+esc(b.summary)+'</p><div class="wt-sections">'+b.sections.map(x=>'<article><b>'+esc(roles[x.role]||x.role)+'</b><p>'+esc(x.analysis)+'</p><p><b>Đề xuất:</b> '+esc(x.action)+'</p></article>').join('')+'</div>':empty('Chưa có phân tích ChatGPT riêng cho V10. Cảnh báo theo quy tắc vẫn hiển thị ở trên khi đồng bộ thành công.');
 $('wtHistory').innerHTML=table(['Thời điểm kiểm tra','Nguồn ERP','Trạng thái','Nhóm / ghi chú'],(data?.history||[]).map(x=>[esc(date(x.checkedAt))+'<small>'+esc(methods[x.method]||x.method)+'</small>',esc(date(x.sourceReadAt)),tag(x.status==='success'?'Đã lưu':'Lỗi',x.status==='success'?'good':'urgent'),x.status==='success'?n(x.alerts):esc(x.reason)]),'Chưa có lượt kiểm tra lưu trên máy chủ.');
 enable();
}
async function api(path,body){const r=await fetch(path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});let v;try{v=await r.json()}catch{throw Error('Chưa đọc được máy chủ. Kiểm tra đăng nhập.')}if(!r.ok||v.status!=='success')throw Error(v.error||'Yêu cầu chưa được xác nhận.');return v.watch;}
async function execute(path,body,success){
 if(busy)return;busy=true;enable();notice('wtError','');notice('wtNotice',body?'Đang xử lý yêu cầu…':'');
 try{data=await api(path,body);notice('wtNotice',success||'');}catch(e){notice('wtError',e.message);notice('wtNotice','');if(path!=='/api/watch')try{data=await api('/api/watch')}catch{}else data=null;}
 finally{busy=false;render();}
}
export function loadWatch(){return execute('/api/watch')}
export function initWatch(){
 if(initialized)return;initialized=true;$('wtReload').onclick=loadWatch;$('wtSync').onclick=()=>execute('/api/watch/refresh',{action:'refresh'},'Đã đọc ERP và ghi lượt giám sát.');
 $('wtFilter').onchange=renderAlerts;$('wtMaterial').onchange=setMaterial;$('wtCapacityForm').onsubmit=e=>{e.preventDefault();execute('/api/watch/settings',{action:'capacity',capacity:$('wtCapacity').value===''?null:Number($('wtCapacity').value)},'Đã lưu giả định công suất.')};
 $('wtDemandForm').onsubmit=e=>{e.preventDefault();execute('/api/watch/settings',{action:'demand',materialCode:$('wtMaterial').value,qty:$('wtDemand').value===''?null:Number($('wtDemand').value)},'Đã lưu xác nhận nhu cầu.')};enable();
}
