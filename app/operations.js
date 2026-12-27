const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=v=>typeof v==='number'&&Number.isFinite(v)?new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(v):'—';
const vnd=v=>typeof v==='number'&&Number.isFinite(v)?nf(v)+' ₫':'—';
const stamp=v=>v?new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(v)):'Chưa có dữ liệu';
const day=v=>v&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('/'):'—';
const nowDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const riskLabel={closed:'Đã giao/hoàn thành',erp_late:'ERP báo trễ',past_due:'Hạn đã qua',near:'Sát hạn',normal:'Còn thời gian',unknown:'Chưa rõ hạn'};
const matchLabel={open:'Khớp · chưa hoàn tất',closed:'Đã giao · rà lệnh',unmatched:'Chưa thấy mã đơn',duplicate:'Mã đơn trùng'};
const riskColor={closed:'good',erp_late:'urgent',past_due:'urgent',near:'warn',normal:'neutral',unknown:'warn'};
const badge=(t,c='neutral')=>'<span class="op-badge '+c+'">'+esc(t)+'</span>';
let current=null,loading=false,tab='production',prepareJob=null,ordersPage=0,costPage=0,selectedCost='',latestScenario=null;
const size=15,costNames=['Vải','Phụ liệu','Cắt','Công may','In / thêu','Hoàn thiện / đóng gói','Vận chuyển','Chi phí chung phân bổ','Khác'];
function tbl(headers,rows,empty=current?'Chưa có bản ghi trong nguồn đã đọc.':'Chưa đọc dữ liệu nguồn.'){return rows.length?'<div class="op-table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<div class="op-empty">'+esc(current?empty:'Chưa đọc dữ liệu nguồn.')+'</div>';}
const cell=(v)=>esc(v??'—');
const byCode=code=>current?.orders.filter(o=>o.code===code)||[];
const orderOne=code=>byCode(code).length===1?byCode(code)[0]:null;
const costOne=code=>current?.costs.byOrder.find(c=>c.code===code);
const search=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
function priority(o){return {erp_late:0,past_due:0,near:1,normal:2,unknown:3,closed:4}[o.risk]??5}
function switchTab(t){tab=t;document.querySelectorAll('[data-op-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.opTab===t);b.setAttribute('aria-selected',String(b.dataset.opTab===t))});document.querySelectorAll('#page-operations .op-subpage').forEach(e=>e.hidden=e.id!=='op-'+t)}
function tile(label,v,desc,attention=false){return '<article class="panel op-kpi"><span>'+esc(label)+'</span><strong class="'+(attention?'op-attention':'')+'">'+esc(v)+'</strong><small>'+esc(desc)+'</small></article>'}
function renderProduction(){
 const q=search($('opOrderSearch').value),f=$('opOrderFilter').value;
 let orders=current?.orders||[];orders=orders.filter(o=>(!q||search(o.code+' '+o.product+' '+o.material).includes(q))&&(f==='all'||f==='open'&&!o.closed||f==='priority'&&['erp_late','past_due','near'].includes(o.risk)||f==='closed'&&o.closed)).sort((a,b)=>priority(a)-priority(b)||(a.due||'9999').localeCompare(b.due||'9999')||a.row-b.row);
 const pages=Math.max(1,Math.ceil(orders.length/size));ordersPage=Math.min(ordersPage,pages-1);$('opOrderCount').textContent=current?orders.length+' dòng · trang '+(ordersPage+1)+'/'+pages:'Chưa đọc nguồn';
 $('opPrev').disabled=ordersPage<=0;$('opNext').disabled=ordersPage>=pages-1;
 $('opOrders').innerHTML=tbl(['Mã đơn / sản phẩm','Chất liệu','SL đặt','SL giao','Hạn giao','Tiến độ / cảnh báo',''],orders.slice(ordersPage*size,(ordersPage+1)*size).map(o=>['<b>'+esc(o.code)+'</b><small>'+esc(o.product)+' · dòng '+o.row+'</small>',cell(o.material||'—'),nf(o.ordered),nf(o.delivered),day(o.due),badge(riskLabel[o.risk],riskColor[o.risk])+'<small>'+esc(o.status||'Chưa ghi')+(o.erpRemaining!==null?' · ERP còn '+nf(o.erpRemaining)+' ngày':'')+'</small>',o.closed?'—':byCode(o.code).length!==1?badge('Mã trùng','warn'):'<button class="button outline op-mini" data-op-job="'+esc(o.code)+'">Chuẩn bị việc</button>']),current?'Không tìm thấy đơn phù hợp.':'Chưa có dữ liệu; bấm Đọc ERP thực tế.');
 const p=current?.plans||[];
 $('opPlanRows').innerHTML=tbl(['Mã đơn / sản phẩm','SL yêu cầu','Hạn giao ERP','Đối chiếu','Trạng thái nguồn'],p.map(r=>['<b>'+esc(r.code)+'</b><small>'+esc(r.product)+' · dòng '+r.row+'</small>',nf(r.requested),day(r.due),badge(r.planDuplicate?'Lệnh trùng':matchLabel[r.match],r.match==='open'&&!r.planDuplicate?'good':'warn'),cell(r.status||'—')]));
 const m=current?.metrics;
 $('opPlanNote').textContent=m?m.planRows+' lệnh ở bảng Lệnh sản xuất · '+m.unmatchedPlans+' chưa thấy mã đơn · '+m.closedPlans+' đã giao nên cần đối chiếu · '+m.openWithoutPlan+' dòng mở chưa có lệnh.':'Chưa đọc bảng lệnh sản xuất.';
 $('opGcs').innerHTML=tbl(['Mã lệnh / mẫu','SL dự kiến','Hẹn giao','Mã nhận vải'],(current?.gcs||[]).map(r=>['<b>'+esc(r.id)+'</b><small>'+esc(r.sample)+'</small>',nf(r.qty),day(r.due),cell(r.receipt||'—')]));
 $('opEvents').innerHTML=[
 ['Lệnh GCS',m?.gcsJobs],['Phiếu cắt',m?.cutRows],['Phiếu hoàn thành',m?.completionRows],['Phiếu hàng lỗi',m?.defectRows]
 ].map(([l,v])=>'<div><strong>'+nf(v)+'</strong><span>'+esc(l)+'</span></div>').join('');
 const events=[...(current?.cuts||[]).map(r=>[r.id,r.job,'Cắt',r.qty,'']),...(current?.completes||[]).map(r=>[r.id,r.job,r.action||'Hoàn thành',r.qty,r.reversal?'Đảo phiếu: '+r.reversal:'']),...(current?.defects||[]).map(r=>[r.id,r.job,'Hàng lỗi',r.qty,r.category])];
 $('opEventRows').innerHTML=tbl(['Mã phiếu','Mã lệnh','Loại','SL ghi','Ghi nhận'],events.slice(0,100).map(r=>[cell(r[0]),cell(r[1]),cell(r[2]),nf(r[3]),cell(r[4])]),'Chưa có phiếu cắt, hoàn thành hoặc hàng lỗi; chưa đo được năng suất thực tế.');
 $('opEventNote').textContent=events.length>100?'Hiển thị 100 phiếu đầu trong '+events.length+' phiếu.':'Số phiếu nguồn, không cộng số nhập có đảo phiếu thành năng suất.';
}
function dateAdd(s,days=1){let t=new Date(s+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+days);return t.toISOString().slice(0,10)}
function working(s){while(new Date(s+'T00:00:00Z').getUTCDay()===0)s=dateAdd(s);return s}
function validDate(s){return /^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s}
function capacityPlan(plans,teams,rate,start,includeDeposit){
 const candidates=plans.filter(p=>p.match==='open'&&!p.planDuplicate&&Number.isInteger(p.requested)&&p.requested>0&&p.requested<=1e7&&(includeDeposit||!p.unpaidDeposit)).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||a.row-b.row);
 if(!Number.isInteger(teams)||teams<1||teams>20||!Number.isInteger(rate)||rate<1||rate>100000||!validDate(start))return {error:'Nhập ngày bắt đầu, 1–20 tổ và năng lực sản phẩm/ngày hợp lệ.'};
 if(candidates.reduce((n,p)=>n+p.requested,0)/rate>3650)return {error:'Kịch bản kéo dài hơn 10 năm với năng lực đã nhập; hãy kiểm tra số liệu.'};
 const pool=Array.from({length:teams},(_,i)=>({name:'Tổ '+(i+1),date:working(start),remaining:rate})),alloc=[];
 for(const p of candidates){
  pool.sort((a,b)=>a.date.localeCompare(b.date)||b.remaining-a.remaining||a.name.localeCompare(b.name,undefined,{numeric:true}));
  const t=pool[0],begin=t.date;let left=p.requested,finish=t.date;
  while(left>0){const used=Math.min(left,t.remaining);left-=used;t.remaining-=used;finish=t.date;if(t.remaining===0){t.date=working(dateAdd(t.date));t.remaining=rate;}}
  alloc.push({code:p.code,product:p.product,qty:p.requested,team:t.name,begin,finish,due:p.due,risk:!p.due?'Chưa rõ hạn':finish>p.due?'Dự kiến vượt hạn':'Trong hạn giả định'});
 }
 return {alloc,excluded:plans.length-alloc.length,units:alloc.reduce((n,p)=>n+p.qty,0),late:alloc.filter(a=>a.risk==='Dự kiến vượt hạn').length};
}
function renderSchedule(e){e?.preventDefault();if(!current){$('opScheduleResult').textContent='Đọc ERP trước khi lập kịch bản.';return}
 const result=capacityPlan(current.plans,Number($('opTeams').value),Number($('opRate').value),$('opStart').value,$('opIncludeDeposit').checked);
 if(result.error){$('opScheduleResult').textContent=result.error;return}
 latestScenario=result;
 $('opScheduleResult').innerHTML='<div class="op-result-banner"><b>Kịch bản: '+nf(result.alloc.length)+' lệnh · '+nf(result.units)+' sản phẩm</b><span>'+nf(result.late)+' dự kiến vượt hạn · '+nf(result.excluded)+' lệnh loại khỏi kịch bản</span></div>'+tbl(['Mã đơn / sản phẩm','Tổ đề xuất','SL','Bắt đầu','Xong dự kiến','Hạn giao','Dự báo'],result.alloc.map(a=>['<b>'+esc(a.code)+'</b><small>'+esc(a.product)+'</small>',cell(a.team),nf(a.qty),day(a.begin),day(a.finish),day(a.due),badge(a.risk,a.risk==='Dự kiến vượt hạn'?'urgent':a.risk==='Chưa rõ hạn'?'warn':'good')]),'Không có lệnh đủ điều kiện.');}
function renderMaterials(){
 const m=current?.metrics,plans=current?.plans||[],demand=new Map();
 for(const p of plans){if(p.match!=='open'||p.planDuplicate||p.requested===null||p.requested<=0)continue;const k=search(p.material||'Chưa ghi chất liệu');const x=demand.get(k)||{material:p.material||'Chưa ghi chất liệu',qty:0,codes:[]};x.qty+=p.requested;x.codes.push(p.code);demand.set(k,x)}
 $('opMaterialStats').innerHTML=[['Phiếu nhận vải',m?.fabricReceipts,'Không phải tồn vải'],['Dòng tồn thành phẩm',m?.stockRows,'Không phải tồn nguyên liệu'],['Nhóm chất liệu của lệnh mở',current?demand.size:null,'SL sản phẩm theo kế hoạch']].map(([l,n,d])=>tile(l,nf(n),d)).join('');
 $('opDemand').innerHTML=tbl(['Chất liệu từ đơn ERP','Lệnh khớp đang mở','SL sản phẩm yêu cầu'],[...demand.values()].sort((a,b)=>b.qty-a.qty).map(r=>[cell(r.material),'<small>'+esc(r.codes.join(', '))+'</small>',nf(r.qty)]),'Chưa có nhu cầu từ lệnh đủ điều kiện.');
 const fabrics=current?.fabrics||[],totals=new Map();
 for(const f of fabrics){if(f.qty===null||!f.unit||!f.fabric)continue;const k=search(f.fabric)+'|'+search(f.unit);let r=totals.get(k)||{fabric:f.fabric,unit:f.unit,qty:0};r.qty+=f.qty;totals.set(k,r)}
 $('opFabricTotals').innerHTML=tbl(['Loại vải','Đơn vị','Tổng nhận (không phải tồn)'],[...totals.values()].map(x=>[cell(x.fabric),cell(x.unit),nf(x.qty)]),'Chưa có tổng nhận vải được xác nhận.');
 $('opFabricRows').innerHTML=tbl(['Mã nhận','Ngày nhận','Loại vải','SL nhận','Đơn vị'],fabrics.map(r=>[cell(r.id),day(r.date),cell(r.fabric||'—'),nf(r.qty),cell(r.unit||'—')]));
 $('opStockRows').innerHTML=tbl(['Mẫu thành phẩm','Có thể giao','Chờ sửa sau giao'],(current?.stocks||[]).map(r=>[cell(r.sample),nf(r.available),nf(r.repair)]));
}
function inputNum(id,{positive=false,max=1e12}={}){let s=$(id).value.trim(),n=Number(s);return s!==''&&Number.isFinite(n)&&n>=0&&n<=max&&(!positive||n>0)?n:null}
function estimateMaterial(e){e.preventDefault();const qty=inputNum('opMatQty',{positive:true,max:1e7}),per=inputNum('opMatPer',{positive:true,max:1e5}),waste=inputNum('opMatWaste',{max:100}),available=inputNum('opMatAvailable',{max:1e12}),unit=$('opMatUnit').value;if(qty===null||per===null||waste===null){$('opMatResult').textContent='Nhập đủ SL sản phẩm, định mức và hao hụt (0–100%).';return}
 const required=qty*per*(1+waste/100);$('opMatResult').innerHTML='<b>Nhu cầu ước tính: '+nf(required)+' '+esc(unit)+'</b><span>'+(available===null?'Chưa nhập lượng có sẵn; không tính phần thiếu.':'Thiếu ước tính: '+nf(Math.max(0,required-available))+' '+esc(unit)+' · Dư ước tính: '+nf(Math.max(0,available-required))+' '+esc(unit))+'</span><small>Định mức và lượng có sẵn do anh nhập, không phải số tồn ERP.</small>';}
function renderCosts(){
 const q=search($('opCostSearch').value),f=$('opCostFilter').value;
 const orders=current?.orders||[],map=new Map();for(const o of orders){if(!map.has(o.code))map.set(o.code,[]);map.get(o.code).push(o)}
 const unique=[...map].map(([code,list])=>({code,o:list[0],duplicate:list.length>1,c:costOne(code)}));for(const c of current?.costs.byOrder||[])if(!map.has(c.code))unique.push({code:c.code,o:null,duplicate:false,c});
 const state=x=>x.duplicate?'review':x.c?.state||'missing';
 const filtered=unique.filter(x=>(!q||search(x.code+' '+(x.o?.product||'')).includes(q))&&(f==='all'||f===state(x)||f==='review'&&['ambiguous','review'].includes(state(x))));
 const pages=Math.max(1,Math.ceil(filtered.length/size));costPage=Math.min(costPage,pages-1);$('opCostCount').textContent=current?filtered.length+' mã · trang '+(costPage+1)+'/'+pages:'Chưa đọc nguồn';
 $('opCostPrev').disabled=costPage<=0;$('opCostNext').disabled=costPage>=pages-1;
 $('opCostRows').innerHTML=tbl(['Mã đơn / sản phẩm','Doanh thu W','Chi phí nguồn','LN đã đối chiếu','Tình trạng',''],filtered.slice(costPage*size,(costPage+1)*size).map(x=>['<b>'+esc(x.code)+'</b><small>'+esc(x.o?.product||'Chưa thấy trong đơn hàng')+'</small>',vnd(x.duplicate?null:x.o?.actualRevenue),vnd(x.c?.record?.total),vnd(x.duplicate?null:x.c?.calculatedProfit),badge(x.duplicate?'Mã bị trùng':state(x)==='missing'?'Chưa có chi phí':state(x)==='reconciled'?'Đã đối chiếu':'Cần rà bản ghi',state(x)==='reconciled'?'good':'warn'),'<button class="button outline op-mini" data-op-cost="'+esc(x.code)+'">Chi tiết</button>']),current?'Không có mã phù hợp.':'Chưa có dữ liệu; bấm Đọc ERP thực tế.');
 const m=current?.metrics;$('opCostStats').innerHTML=[tile('Mã đơn ERP',nf(m?.uniqueOrders),'Tách mã đơn trùng'),tile('Mã có bản chi phí',nf(m?.costOrders),'Theo tab Arden_ChiPhi'),tile('LN đã đối chiếu',nf(m?.reconciledCosts),'Số mã đủ điều kiện'),tile('Mã còn thiếu bản chi phí',current?nf(unique.filter(x=>x.o&&!x.c).length):'—','Không coi chi phí trống bằng 0',true)].join('');
 if(selectedCost)renderCostDetail(selectedCost);
}
function renderCostDetail(code){
 selectedCost=code;const orders=byCode(code),o=orders.length===1?orders[0]:null,c=costOne(code),r=c?.record;
 $('opSelectedCode').textContent=code+(o?' · '+o.product:'');$('opCostDetail').innerHTML='<div class="op-detail-grid"><div><span>SL đặt / giao</span><b>'+nf(o?.ordered)+' / '+nf(o?.delivered)+'</b></div><div><span>Dự kiến trước VAT (V)</span><b>'+vnd(o?.expectedRevenue)+'</b></div><div><span>Doanh thu thực tế (W)</span><b>'+vnd(o?.actualRevenue)+'</b></div><div><span>Chi phí đã ghi</span><b>'+vnd(r?.total)+'</b></div><div><span>LN đã đối chiếu</span><b>'+vnd(c?.calculatedProfit)+'</b></div><div><span>Biên LN đã đối chiếu</span><b>'+(c?.margin==null?'—':nf(c.margin)+'%')+'</b></div></div>'+(r?'<p class="op-note">Bản dòng '+r.row+' · phiên bản '+nf(r.version)+' · '+esc(r.type||'Chưa ghi loại')+' · '+esc(r.status||'Chưa ghi trạng thái')+' · LN ghi nguồn: '+vnd(r.reportedProfit)+'</p>':'<p class="op-note">Chưa có bản chi phí đã xác minh cho mã này.</p>')+(c?.flags?.length?'<ul class="op-flags">'+c.flags.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>':'');
 $('opCostForm').hidden=!o;$('opCostJob').disabled=!o;
 $('opCostBasis').innerHTML='<option value="">Chọn cơ sở doanh thu</option>'+(o?.expectedRevenue!==null&&o?.expectedRevenue!==undefined?'<option value="expected">Dự kiến (V): '+esc(vnd(o.expectedRevenue))+'</option>':'')+(o?.actualRevenue!==null&&o?.actualRevenue!==undefined?'<option value="actual">Thực tế ghi ở W: '+esc(vnd(o.actualRevenue))+'</option>':'');
 $('opCostForm').reset();$('opCostResult').textContent='Nhập tất cả khoản mục, khoản không phát sinh nhập 0. Kết quả chỉ là kịch bản.';
}
function costScenario(revenue,parts,qty){if(!Number.isFinite(revenue)||revenue<0||!Array.isArray(parts)||parts.length!==9||parts.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1e12))return null;const cost=parts.reduce((a,b)=>a+b,0),profit=revenue-cost;return {cost,profit,margin:revenue>0?profit/revenue*100:null,unit:typeof qty==='number'&&qty>0?cost/qty:null};}
function estimateCost(e){e.preventDefault();const o=orderOne(selectedCost),basis=$('opCostBasis').value,revenue=basis==='actual'?o?.actualRevenue:basis==='expected'?o?.expectedRevenue:null,parts=costNames.map((_,i)=>inputNum('opPart'+i,{max:1e12}));if(revenue==null||parts.some(x=>x===null)){ $('opCostResult').textContent='Chọn cơ sở doanh thu và nhập đủ 9 khoản chi phí (0 nếu không có).';return}
 const qty=basis==='actual'?o.delivered:o.ordered,{cost,profit,margin,unit}=costScenario(revenue,parts,qty);
 $('opCostResult').innerHTML='<div class="op-detail-grid"><div><span>Doanh thu cơ sở</span><b>'+vnd(revenue)+'</b></div><div><span>Tổng chi phí giả định</span><b>'+vnd(cost)+'</b></div><div><span>LN ước tính</span><b class="'+(profit<0?'op-attention':'')+'">'+vnd(profit)+'</b></div><div><span>Biên LN ước tính</span><b>'+(margin!==null?nf(margin)+'%':'—')+'</b></div><div><span>Giá thành / SP</span><b>'+vnd(unit)+'</b></div></div><small>Không gồm VAT trong doanh thu. Chi phí giả định do anh nhập, không lưu vào ERP hoặc báo cáo lợi nhuận thực tế.</small>';}
function renderAll(){
 const m=current?.metrics,stale=current&&Date.now()-Date.parse(current.readAt)>24*3600e3;
 $('opStamp').innerHTML=current?badge(stale?'Dữ liệu quá 24 giờ':'Bản đọc đã lưu',stale?'warn':'good')+' <b>'+esc(stamp(current.readAt))+'</b> · '+esc(current.method==='live_connector'?'Google Sheets trực tiếp':'ChatGPT đọc nguồn'):'Chưa có bản đọc ERP lưu trong Office.';
 $('opCoverage').textContent=current?current.ranges.map(r=>r.tab+'!'+r.range+(r.clipped?' (giới hạn dòng)':'')).join(' · '):'Nguồn cố định: bản sao ERP đã chọn. Không có số mẫu.';
 $('opKpis').innerHTML=[tile('Mã đơn ERP',nf(m?.uniqueOrders),'Mã duy nhất'),tile('Dòng chưa hoàn tất',nf(m?.openRows),'Theo trạng thái và SL giao'),tile('Hạn đã qua',nf(m?.pastDueRows),'Đối chiếu theo ngày đọc',m?.pastDueRows>0),tile('Sát hạn ≤ 3 ngày',nf(m?.nearRows),'Không tính Chủ nhật',m?.nearRows>0),tile('Lệnh sản xuất',nf(m?.planRows),'Bảng Lệnh sản xuất'),tile('Chi phí đã đối chiếu',nf(m?.reconciledCosts),'Số mã đơn, không phải 0 ₫')].join('');
 $('opFlags').innerHTML=current?'<b>Kiểm tra nguồn:</b> '+esc(m.erpLateRows+' dòng ERP ghi trễ; '+m.pastDueRows+' dòng có dấu hiệu quá hạn/ERP báo trễ. '+m.unmatchedPlans+' lệnh chưa khớp mã đơn. '+m.closedPlans+' lệnh khớp đơn đã giao. '+m.duplicateOrderRows+' dòng mã trùng. '+m.ignoredOrders+' dòng mã/sản phẩm chưa hợp lệ.'):'Chưa có dữ liệu. Không suy ra đã hết hàng, hết việc hay chi phí bằng 0.';
 $('opNotes').innerHTML=(current?.notes||[]).map(s=>'<li>'+esc(s)+'</li>').join('');
 $('opScheduleResult').textContent='Nhập năng lực để tính kịch bản. Không chuyển kế hoạch sang ERP.';latestScenario=null;
 renderProduction();renderMaterials();renderCosts();
}
async function load(refresh=false){
 if(loading)return;loading=true;const b=$('opRefresh');b.disabled=true;b.textContent=refresh?'Đang đọc 9 bảng…':'Đang tải…';$('opError').hidden=true;$('opConnect').hidden=true;
 try{const r=await fetch(refresh?'/api/operations/live':'/api/operations',refresh?{method:'POST',headers:{'content-type':'application/json'},body:'{"action":"refresh"}'}:{cache:'no-store'}),x=await r.json();if(!r.ok||x.status!=='success'){if(x.status==='reauthentication_required'&&x.connect)$('opConnect').hidden=false;throw Error(x.error||'Không xác nhận được dữ liệu');}if(refresh&&!x.snapshot)throw Error('Máy chủ chưa trả bản đọc xác nhận. Vui lòng kiểm tra kết nối.');current=x.snapshot;ordersPage=costPage=0;renderAll();}catch(e){$('opError').hidden=false;$('opError').textContent=(current?'Không làm mới được; vẫn hiển thị bản đọc cũ. ':'')+e.message;if(!current)renderAll();}finally{loading=false;b.disabled=false;b.textContent='Đọc ERP thực tế';}}
export function loadOperations(){return load(false)}
export function initOperations(onPrepare){
 prepareJob=onPrepare;$('opStart').value=nowDay();$('opCostParts').innerHTML=costNames.map((t,i)=>'<label>'+esc(t)+' (₫)<input id="opPart'+i+'" type="number" min="0" max="1000000000000" step="1" inputmode="numeric" required placeholder="0 nếu không có"></label>').join('');
 $('opRefresh').addEventListener('click',e=>{e.preventDefault();load(true)});document.querySelectorAll('[data-op-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.opTab));
 $('opOrderSearch').oninput=$('opOrderFilter').onchange=()=>{ordersPage=0;renderProduction()};$('opPrev').onclick=()=>{ordersPage--;renderProduction()};$('opNext').onclick=()=>{ordersPage++;renderProduction()};
 $('opCostSearch').oninput=$('opCostFilter').onchange=()=>{costPage=0;renderCosts()};$('opCostPrev').onclick=()=>{costPage--;renderCosts()};$('opCostNext').onclick=()=>{costPage++;renderCosts()};
 $('opScheduleForm').onsubmit=renderSchedule;$('opMaterialForm').onsubmit=estimateMaterial;$('opCostForm').onsubmit=estimateCost;
 $('opOrders').onclick=e=>{const b=e.target.closest('[data-op-job]');if(!b)return;const o=orderOne(b.dataset.opJob);if(!o)return;prepareJob({role:'production',title:'Rà tiến độ '+o.code,priority:['erp_late','past_due','near'].includes(o.risk)?'urgent':'normal',request:'Đọc lại ERP cho '+o.code+'; nguồn '+current.readAt+', hạn '+(o.due||'chưa ghi')+', dấu hiệu '+riskLabel[o.risk]+'. Đối chiếu lệnh sản xuất, vật tư, số giao và ghi nhận công đoạn. Đề xuất kế hoạch; không sửa ERP.'})};
 $('opCostRows').onclick=e=>{const b=e.target.closest('[data-op-cost]');if(!b)return;renderCostDetail(b.dataset.opCost);$('opCostDetailPanel').hidden=false;$('opCostDetailPanel').scrollIntoView({behavior:'smooth',block:'start'})};
 $('opCostJob').onclick=()=>{const o=orderOne(selectedCost);if(o)prepareJob({role:'quotation',title:'Đối chiếu giá thành '+o.code,priority:'normal',request:'Đọc đơn '+o.code+' và Arden_ChiPhi từ ERP. Liệt kê khoản chi phí còn thiếu, đối chiếu doanh thu W trước VAT, tổng chi phí và phiên bản. Không suy diễn chi phí 0, không sửa ERP; đề xuất thông tin chủ xưởng cần bổ sung.'})};
 switchTab('production');renderAll();
}
export {capacityPlan,costScenario};
