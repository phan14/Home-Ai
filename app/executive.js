const e$=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>typeof v==='number'?new Intl.NumberFormat('vi-VN').format(v):'—';
const date=v=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'}).format(new Date(v)):'Chưa có dữ liệu';
const stageLabel={draft:'Chờ duyệt',queued:'Đã duyệt',processing:'Đang xử lý',review:'Chờ nghiệm thu',accepted:'Đã nghiệm thu',cancelled:'Đã hủy'};
const channels={arden:'ardenstyle.vn',giatot:'xuongmaygiatot.vn',tiktok:'@xuongmayarden'};
const freshLabel={recent:'Đọc trong 24 giờ',stale:'Quá 24 giờ',missing:'Chưa có dữ liệu'};
const tag=(txt,c='neutral')=>'<span class="ex-tag '+c+'">'+esc(txt)+'</span>';
let executive=null,prepare=null,loading=false;
const def=[['orders','Mã đơn duy nhất','Phạm vi bản sao ERP'],['open','Dòng chưa hoàn tất','Tiến độ sản xuất'],['near','Sát hạn ≤ 3 ngày','Không tính Chủ nhật'],['debt','Công nợ còn lại (AE)','Số ghi nhận trên ERP'],['revenue','Doanh thu thực tế (W)','Số ghi nhận trên ERP'],['vat','VAT chưa thấy khóa','Dòng cần đối chiếu']];
function renderExecutive(){
 if(!executive)return;
 const {erp,marketing,alerts,queue,history,generatedAt}=executive;
 const metric=key=>erp?.metrics.find(m=>m.key===key);
 e$('exStamp').textContent='Máy chủ: '+date(generatedAt)+' (giờ VN)';
 e$('exSources').innerHTML='<div><b>ERP · Google Sheets</b>'+tag(freshLabel[erp?.freshness||'missing'],erp?.freshness==='recent'?'good':'warn')+'<small>'+esc(date(erp?.readAt))+'</small><button class="ex-link" data-page="erp">Đọc ERP ↗</button></div><div><b>Marketing</b>'+tag(marketing?'Báo cáo đã lưu':'Chưa có báo cáo',marketing?'good':'warn')+'<small>'+esc(date(marketing?.updatedAt))+' · giờ lưu</small><button class="ex-link" data-page="marketing">Xem báo cáo ↗</button></div><div><b>CRM · Google Sheets</b>'+tag('Đọc theo yêu cầu')+'<small>Chỉ số tổng hợp, không lưu liên hệ</small><button class="ex-link" data-page="crm">Mở CRM ↗</button></div>';
 e$('exMetrics').innerHTML=def.map(([key,title,note])=>'<article class="panel ex-kpi"><small>'+esc(title)+'</small><strong class="'+(['near','vat'].includes(key)&&metric(key)?.number>0?'ex-attn':'')+'">'+esc(metric(key)?.value??'—')+'</strong><span>'+esc(key==='near'&&erp?.operationsReadAt?'Đã qua hạn hẹn • '+num(metric('past')?.number):note)+'</span></article>').join('');
 e$('exCoverage').textContent=erp?'Kho: '+(metric('inventory')?.value??'Chưa có chỉ số')+' · Chi phí: '+(metric('cost')?.value??'Chưa có chỉ số')+' · Chưa đủ dữ liệu thì không tính lợi nhuận.':'Chưa có dữ liệu tồn kho và chi phí.';
 e$('exContext').textContent=erp?'Nguồn '+erp.source+' · '+erp.ranges.join(' · ')+(erp.freshness==='stale'?' · Cần đọc lại nguồn trước khi quyết định.':' · Chỉ số theo lần đọc đã lưu, không phải dữ liệu trực tiếp từng giây.'):'Chưa có báo cáo ERP được lưu. Không có số liệu giả lập.';
 const ledger=executive.ledger,op=executive.operations,watch=executive.watch,hr=executive.workforce;
 e$('exHR').textContent=hr?'V11 · '+num(hr.activeStaff)+' nhân sự hoạt động · '+num(hr.attendanceRecords)+' ca đã duyệt · Tiền công tháng: '+(hr.monthWage===null?'chưa ghi nhận':num(hr.monthWage)+' đ'):'V11 chưa xác minh dữ liệu nhân sự.';
 e$('exWatchLink').textContent=watch?'Giám sát V10: '+date(watch.checkedAt)+' · '+(watch.status==='success'?'Đã lưu '+watch.alerts.length+' nhóm cảnh báo':'Lần đọc gặp lỗi'):'Chưa có lượt giám sát V10.';
 e$('exLedgerSource').textContent=op?(op.fresh?'ERP vận hành đã đọc: ':'ERP vận hành quá 24 giờ: ')+date(op.readAt):'Chưa có bản đọc ERP V8; kho nội bộ có thể ghi tồn đầu.';
 e$('exLedgerCounts').innerHTML=['material','progress','cost'].map((k,i)=>'<div><strong>'+num(ledger?.[k]?.draft)+'</strong><span>'+['Phiếu kho nháp','Tiến độ nháp','Chi phí nháp'][i]+'</span><small>Đã duyệt: '+num(ledger?.[k]?.approved)+'</small></div>').join('');
 const meetings=executive.meetings;
 if(meetings)e$('exMeetingStats').textContent=(meetings.stages.draft||0)+' chờ duyệt · '+(meetings.stages.queued||0)+' chờ AI · '+(meetings.stages.review||0)+' chờ nghiệm thu · '+meetings.activeLessons+' bài học đang dùng';
 e$('exSummary').textContent=(erp?.operationsReadAt?('Tiến độ từ ERP lúc '+date(erp.operationsReadAt)+(erp.operationsFresh?' • ':' • Nguồn quá 2 giờ • ')):'')+(erp?.summary||'Chưa có tổng hợp từ ChatGPT.');
 if(erp?.dailySummary)e$('exSummary').insertAdjacentHTML('beforeend','<details style="margin-top:10px"><summary>Báo cáo gốc lúc '+esc(date(erp.dailyReadAt))+' • có thể khác số liệu hiện tại</summary>'+esc(erp.dailySummary)+'</details>');
 e$('exAlertCount').textContent=alerts.length+' mục theo quy tắc';
 e$('exAlerts').innerHTML=alerts.length?alerts.map(a=>'<div class="ex-alert"><div class="ex-alert-mark '+(a.severity==='urgent'?'urgent':'review')+'">'+esc(num(a.number))+'</div><div class="ex-alert-body"><div class="ex-alert-title"><b>'+esc(a.title)+'</b>'+tag(a.stale?'Nguồn cũ':a.severity==='urgent'?'Ưu tiên cao':'Cần đối chiếu',a.severity==='urgent'?'warn':'neutral')+'</div><p>'+esc(a.action)+'</p><small>'+esc(a.sourceLabel)+' · '+esc(date(a.readAt))+'</small></div><button class="button outline ex-prepare" data-ex-alert="'+esc(a.key)+'">Chuẩn bị việc</button></div>').join(''):'<div class="empty">'+(erp?'Không có cảnh báo dương trong các chỉ số đọc được. Chỉ số thiếu không được xem là bằng 0.':'Chưa có báo cáo để xác định cảnh báo.')+'</div>';
 const total=k=>queue.erp[k]+queue.marketing[k];
 e$('exQueue').innerHTML=['draft','review','queued','processing','accepted'].map(k=>'<div><strong>'+num(total(k))+'</strong><span>'+stageLabel[k]+'</span><small>ERP '+num(queue.erp[k])+' · MKT '+num(queue.marketing[k])+'</small></div>').join('');
 const pending=total('draft')+total('review'),expired=queue.expired.erp+queue.expired.marketing;
 e$('exPendingLabel').textContent=pending+' việc cần anh xem'+(expired?' · '+expired+' phiên xử lý hết hạn; sẽ được nhận lại theo hàng đợi.':'')+(queue.pending.length<pending?' · Hiển thị tối đa 12 mỗi nhóm.':'');
 e$('exPending').innerHTML=queue.pending.length?queue.pending.map(j=>'<div class="ex-pending-row"><div><b>'+esc(j.title)+'</b><small>'+esc(j.page==='work'?'ERP · '+j.role:'Marketing · '+(channels[j.channel]||j.channel))+(j.dueDate?' · Hạn '+esc(j.dueDate):'')+'</small></div>'+tag(stageLabel[j.stage],'warn')+'<button class="button outline" data-page="'+j.page+'" data-ex-filter="'+esc(j.stage)+'">Xem</button></div>').join(''):'<div class="empty">Không có việc chờ phê duyệt hoặc nghiệm thu.</div>';
 e$('exMkt').innerHTML=Object.keys(channels).map(id=>{const c=marketing?.channels.find(x=>x.channel===id);return '<div class="ex-channel"><div class="ex-channel-head"><b>'+channels[id]+'</b>'+tag(!c||c.status==='missing'||c.status==='unavailable'?'Chưa đọc được':c.status==='partial'?'Một phần':'Đã xác minh',c?.status==='verified'?'good':'warn')+'</div><small>'+esc(date(c?.readAt))+' · '+esc(freshLabel[c?.freshness||'missing'])+'</small><dl>'+((c?.metrics||[]).slice(0,5).map(m=>'<div><dt>'+esc(m.label)+'</dt><dd>'+esc(m.value)+'</dd></div>').join('')||'<div><dt>Chỉ số</dt><dd>—</dd></div>')+'</dl><p>'+esc(c?.note||'Chưa có báo cáo.')+'</p></div>'}).join('');
 e$('exHistory').innerHTML=history.length?'<div class="ex-table-wrap"><table><thead><tr><th>Ngày báo cáo</th><th>Mã đơn</th><th>Chưa hoàn tất</th><th>Sát hạn</th><th>Công nợ</th><th>Doanh thu</th></tr></thead><tbody>'+history.map(r=>'<tr><td>'+esc(r.id.replace('DAILY-',''))+'<small>'+esc(date(r.readAt))+'</small></td>'+['orders','open','near','debt','revenue'].map(k=>'<td>'+esc(r.metrics.find(m=>m.key===k)?.value??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<div class="empty">Chưa có lịch sử. Các ngày có báo cáo sẽ xuất hiện ở đây.</div>';
 e$('exError').hidden=true;
}
export async function loadExecutive(){
 if(loading)return;loading=true;e$('exReload').disabled=true;e$('exReload').textContent='Đang đọc…';
 try{const r=await fetch('/api/executive',{cache:'no-store'}),x=await r.json();if(!r.ok||x.status!=='success')throw Error(x.error||'Chưa xác nhận dữ liệu');executive=x.data;renderExecutive();}catch(e){e$('exError').hidden=false;e$('exError').textContent=(executive?'Không làm mới được; số đang hiển thị là lần đọc trước. ':'')+e.message;}finally{loading=false;e$('exReload').disabled=false;e$('exReload').textContent='Làm mới báo cáo';}
}
async function loadExecutiveCRM(){
 const b=e$('exCRMRead');b.disabled=true;b.textContent='Đang đọc…';e$('exCRMStatus').textContent='Đang xác minh nguồn Google Sheets.';
 try{const r=await fetch('/api/executive/crm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'summary'})}),x=await r.json();if(!r.ok||x.status!=='success')throw Error(x.error||'Chưa xác nhận CRM');const d=x.data;e$('exCRMStats').innerHTML=[['total','Doanh nghiệp'],['highUncontacted','Ưu tiên cao chưa liên hệ'],['uncontacted','Chưa liên hệ'],['email','Có email hợp lệ cú pháp'],['phone','Có số điện thoại']].map(([k,t])=>'<div><strong>'+num(d.metrics[k])+'</strong><span>'+esc(t)+'</span></div>').join('');e$('exCRMStatus').textContent=d.name+' · '+d.range+' · '+date(d.readAt)+(d.bounded?' · Tối đa 200 dòng; có thể còn dữ liệu ngoài vùng.':' · Số liệu chỉ đọc.');}
 catch(e){e$('exCRMStats').innerHTML='';e$('exCRMStatus').textContent=e.message+' Không hiển thị số liệu chưa xác nhận.';}finally{b.disabled=false;b.textContent='Đọc tổng hợp CRM';}
}
export function initExecutive(onPrepare){
 prepare=onPrepare;e$('exReload').onclick=loadExecutive;e$('exCRMRead').onclick=loadExecutiveCRM;
 e$('exAlerts').onclick=e=>{const b=e.target.closest('[data-ex-alert]');if(!b)return;const a=executive?.alerts.find(x=>x.key===b.dataset.exAlert);if(a)prepare(a);};
}
