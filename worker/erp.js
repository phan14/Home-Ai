// Read-only adapter for the explicitly selected Arden ERP copy.
// Connector credentials are provided to each signed-in request by Sites. Never persisted.
const ERP_ID='SAMPLE_ERP_SHEET_ID';
const ERP_NAME='Copy of FULL QuanLyDonHang_v8.5 sỉ - lẻ 2026';
const DRIVE_CONNECTOR='SAMPLE_DRIVE_CONNECTOR';
const ORDERS={sheet_name:'Đơn hàng chi tiết',range:'A2:AH349'};
const ERP_REPORTS={
 overview:{title:'Tổng quan đơn hàng',agents:['director','analytics'],ranges:[ORDERS]},
 orders:{title:'Kiểm tra đơn hàng',agents:['orders','production'],ranges:[ORDERS]},
 debt:{title:'Công nợ và tiền cọc',agents:['accounting','audit'],ranges:[ORDERS,{sheet_name:'DN_DoiChieuThu',range:'A4:J300'}]},
 production:{title:'Tiến độ và hạn giao',agents:['production','orders','logistics'],ranges:[ORDERS,{sheet_name:'GCS_LenhSanXuat',range:'A1:L300'}]},
 delivery:{title:'Đối chiếu số lượng giao',agents:['logistics','quality'],ranges:[ORDERS]},
 vat:{title:'Trạng thái hóa đơn VAT',agents:['vat','accounting'],ranges:[ORDERS,{sheet_name:'GCS_VAT',range:'A1:N300'}]},
 inventory:{title:'Tồn kho và nhận vải',agents:['materials','production'],ranges:[{sheet_name:'GCS_TonKho',range:'A1:E300'},{sheet_name:'GCS_NhanVai',range:'A1:J300'}]},
 quality:{title:'Kiểm soát chất lượng',agents:['quality','production'],ranges:[ORDERS,{sheet_name:'GCS_HangLoi',range:'A1:I300'}]},
 costs:{title:'Giá thành và lợi nhuận',agents:['quotation','accounting'],ranges:[{sheet_name:'Arden_ChiPhi',range:'A1:Z300'}]},
 customers:{title:'Tổng hợp khách hàng',agents:['care','sales'],ranges:[ORDERS]},
 audit:{title:'Kiểm tra dữ liệu ERP',agents:['audit','engineering'],ranges:[ORDERS,{sheet_name:'DN_DoiChieuThu',range:'A4:J300'}]}
};
const nval=v=>typeof v==='number'&&Number.isFinite(v)?v:typeof v==='string'&&/^-?\d+(\.\d+)?$/.test(v.trim())?Number(v):null;
const val=(v)=>nval(v)??0;
const nf=n=>new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(n);
const money=n=>nf(n)+' đ';
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').trim().toLowerCase();
const finite=v=>nval(v)!==null;
const stext=(v)=>String(v??'').slice(0,100);
const datum=v=>{if(typeof v==='number'&&v>20000&&v<100000){let d=new Date(Date.UTC(1899,11,30)+Math.round(v)*86400000);return new Intl.DateTimeFormat('vi-VN',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'}).format(d);}return stext(v)||'—';};
const sum=(arr,idx)=>arr.reduce((a,r)=>a+val(r[idx]),0);
function unpackResult(envelope){
 if(envelope?.status!=='success'){
  const e=new Error(envelope?.message||'Google Sheets chưa trả kết quả xác nhận.');e.status=envelope?.status||'upstream_error';e.requestId=envelope?.requestId;e.retryAfterMs=envelope?.retryAfterMs;throw e;
 }
 let o=envelope.result?.structuredContent;
 if(o&&typeof o==='object')return o;
 for(const c of envelope.result?.content||[]){if(c.type==='text'&&typeof c.text==='string'){try{let j=JSON.parse(c.text);if(j&&typeof j==='object')return j;}catch{}}}
 const e=new Error('Kết quả connector không đúng định dạng.');e.status='upstream_error';throw e;
}
async function getERP(binding,report,code=''){
 if(!binding?.invoke){let e=new Error('Kết nối Google Sheets chưa khả dụng trong phiên này.');e.status='binding_unavailable';throw e;}
 const spec=ERP_REPORTS[report];
 if(!spec){let e=new Error('Loại báo cáo không hợp lệ.');e.status='invalid_request';throw e;}
 const meta=unpackResult(await binding.invoke(DRIVE_CONNECTOR,'get_spreadsheet_metadata',{spreadsheet_id:ERP_ID}));
 const tabs=Array.isArray(meta.sheets)?meta.sheets.map(x=>x.properties?.title):[];
 if(spec.ranges.some(r=>!tabs.includes(r.sheet_name))) {let e=new Error('Cấu trúc bảng ERP đã đổi. Không đọc vùng dữ liệu chưa xác minh.');e.status='schema_changed';throw e;}
 const raw=unpackResult(await binding.invoke(DRIVE_CONNECTOR,'get_spreadsheet_ranges',{spreadsheet_id:ERP_ID,ranges:spec.ranges,value_render_option:'UNFORMATTED_VALUE'}));
 if(!Array.isArray(raw.valueRanges)||raw.valueRanges.length!==spec.ranges.length){let e=new Error('Không đủ vùng dữ liệu được yêu cầu.');e.status='upstream_error';throw e;}
 return summarizeERP(report,raw.valueRanges,code,meta.properties?.title||ERP_NAME);
}
function summarizeERP(report,ranges,code='',name=ERP_NAME){
 const spec=ERP_REPORTS[report],src=spec.ranges.map(r=>r.sheet_name+'!'+r.range);
 const main=spec.ranges[0].sheet_name==='Đơn hàng chi tiết';
 let metrics=[],notes=[],columns=[],rows=[],shortSummary='';
 const metric=(label,value)=>metrics.push({label,value:String(value)});
 let all=[],orderRows=[];
 if(main){
  const vals=ranges[0]?.values||[];
  const head=vals[2]||[];
  if(!norm(head[0]).includes('ma don')||!norm(head[30]).includes('cong no')||!norm(head[18]).includes('giao thuc te')){const e=new Error('Cột đơn hàng đã thay đổi. Không tính toán khi chưa kiểm tra lại mapping.');e.status='schema_changed';throw e;}
  all=vals.slice(3).map((r,i)=>({r,row:i+5})).filter(({r})=>/^DN\s*\d+/i.test(String(r[0]||'').trim())||(/^\S+/.test(String(r[0]||'').trim())&&String(r[1]||'').trim()&&r.length>=18));
  orderRows=code?all.filter(({r})=>String(r[0]||'').trim().toUpperCase()===code.toUpperCase()):all;
  const distinct=new Set(orderRows.map(({r})=>String(r[0]).trim().toUpperCase()));
  const duplicates=orderRows.length-distinct.size;
  metric('Mã đơn duy nhất',nf(distinct.size));
  metric('Dòng đơn hàng',nf(orderRows.length));
  if(duplicates)notes.push('Có '+duplicates+' dòng dùng mã đơn lặp lại; không giả định mỗi dòng là một đơn. Tiền cộng theo dòng nguồn, cần xác minh nếu một mã có khoản tiền ghi trùng.');
  if(code&&!orderRows.length)notes.push('Không thấy mã đơn '+code+' trong phạm vi đã đọc.');
  const data=orderRows.map(x=>x.r);
  const missingMoney=data.filter(r=>!finite(r[30])).length;
  if(report==='overview'||report==='orders'||report==='audit'){
   metric('SL đặt (cộng dòng)',nf(sum(data,17)));metric('SL giao (cộng dòng)',nf(sum(data,18)));
   metric('Doanh thu thực tế (cột W)',money(sum(data,22)));metric('Công nợ còn lại (cột AE)',money(sum(data,30)));
   metric('Tiền cọc (cột AD)',money(sum(data,29)));metric('Tổng + thuế (cột Y)',money(sum(data,24)));
   if(report==='overview'&&!code){const h=vals[0]||[];notes.push('Dòng tổng hợp của sheet ghi: '+[0,3,5,7,9,11,13].filter(i=>h[i]!==undefined&&h[i+1]!==undefined).map(i=>stext(h[i])+' '+stext(h[i+1])).join(' · ')+'.');}
   columns=['Dòng','Mã đơn','SL đặt','SL giao','Tiến độ','Công nợ (đ)'];
   let list=report==='audit'?orderRows.filter(({r})=>!finite(r[30])||val(r[30])<0||val(r[18])<0||val(r[17])<=0):orderRows.slice().reverse();
   if(report==='audit'){metric('Dòng cần rà soát',nf(list.length));notes.push('Điều kiện kiểm tra: thiếu/số âm công nợ, số giao âm hoặc số đặt không dương. Đây là dấu hiệu cần xem, không phải kết luận sai.');}
   rows=list.slice(0,30).map(({r,row})=>[row,stext(r[0]),val(r[17]),val(r[18]),stext(r[27]||r[26])||'—',finite(r[30])?money(val(r[30])):'Chưa có']);
  }else if(report==='debt'){
   const owing=orderRows.filter(({r})=>val(r[30])>0).sort((a,b)=>val(b.r[30])-val(a.r[30]));
   metric('Dòng còn công nợ',nf(owing.length));metric('Công nợ dương',money(sum(owing.map(x=>x.r),30)));metric('Tiền cọc ghi ở AD',money(sum(data,29)));metric('Công nợ âm (cần đối chiếu)',money(sum(data.filter(r=>val(r[30])<0),30)));
   columns=['Dòng','Mã đơn','Tổng + thuế','Cọc AD','Công nợ AE','Trạng thái'];
   rows=owing.slice(0,30).map(({r,row})=>[row,stext(r[0]),money(val(r[24])),money(val(r[29])),money(val(r[30])),stext(r[27]||r[26])]);
   const recon=(ranges[1]?.values||[]).slice(1).filter(r=>String(r[0]||'').trim()&&(!code||norm(r[0])===norm(code)));
   metric('Dòng đối chiếu thu',nf(recon.length));metric('Chưa có phiếu theo bảng đối chiếu',money(sum(recon,7)));
   notes.push('Dùng công nợ và cọc đã ghi ở AD/AE; không tự tính 50% hay tự xác nhận khách đã thanh toán. Đối chiếu phiếu chỉ trong A4:J300.');
  }else if(report==='production'||report==='delivery'||report==='quality'){
   const day=todayVN(),unfinished=orderRows.filter(({r})=>!opClosed(r));
   const late=unfinished.filter(({r})=>opRisk(r,day)==='past_due'),near=unfinished.filter(({r})=>opRisk(r,day)==='near');
   const diff=orderRows.filter(({r})=>finite(r[18])&&val(r[18])!==val(r[17])&&val(r[18])>0);
   metric('Dòng chưa hoàn tất',nf(unfinished.length));metric('Hạn đã qua',nf(late.length));metric('Dòng báo trễ',nf(unfinished.filter(({r})=>val(r[8])>0).length));metric('Hạn ≤ 3 ngày (không CN)',nf(near.length));metric('Dòng giao khác số đặt',nf(diff.length));
   columns=['Dòng','Mã đơn','Hạn giao','SL đặt','SL giao','Cảnh báo'];
   const list=report==='production'?[...late,...unfinished.filter(x=>!late.includes(x)).sort((a,b)=>val(a.r[7])-val(b.r[7]))]:diff;
   rows=list.slice(0,30).map(({r,row})=>[row,stext(r[0]),datum(r[6]),val(r[17]),val(r[18]),({past_due:'Hạn đã qua',near:'Sát hạn',unknown:'Chưa rõ hạn'})[opRisk(r,day)]||stext(r[9]||r[27])]);
   notes.push('Tính từ hạn giao theo ngày Việt Nam, bỏ Chủ nhật. Hạn đã qua cần đối chiếu phiếu giao. Cột báo trễ ERP được thống kê riêng. Giao dư/thiếu là chênh lệch, không mặc định lỗi.');
   if(report==='production'){const logs=(ranges[1]?.values||[]).slice(1).filter(r=>r[0]);metric('Lệnh GCS đã ghi (A1:L300)',nf(logs.length));}
   if(report==='quality'){const logs=(ranges[1]?.values||[]).slice(1).filter(r=>r[0]);metric('Phiếu hàng lỗi GCS (A1:I300)',nf(logs.length));metric('SL lỗi theo phiếu',nf(sum(logs,4)));notes.push('Số lỗi lấy từ phiếu hàng lỗi riêng; không cộng chênh lệch giao/đặt vào hàng lỗi.');}
  }else if(report==='vat'){
   const eligible=orderRows.filter(({r})=>val(r[18])>0&&val(r[23])>0);
   const locked=eligible.filter(({r})=>/(da xuat|khoa)/.test(norm(r[33]))&&!/(chua|khong|huy)/.test(norm(r[33])));
   const pending=eligible.filter(x=>!locked.includes(x));
   metric('Dòng giao thực tế có VAT ghi nhận',nf(eligible.length));metric('Dòng VAT đã xuất/khóa theo AH',nf(locked.length));metric('Dòng VAT chưa thấy khóa',nf(pending.length));metric('VAT theo cột X',money(sum(data,23)));
   columns=['Dòng','Mã đơn','Đợt VAT','Thuế suất lưu trong sheet','VAT (đ)','Trạng thái AH'];
   rows=pending.slice(0,30).map(({r,row})=>[row,stext(r[0]),stext(r[12])||'—',finite(r[28])?nf(val(r[28])*100)+'%':stext(r[28])||'—',money(val(r[23])),stext(r[33])||'Chưa ghi']);
   let gcs=(ranges[1]?.values||[]).slice(1).filter(r=>r[0]);metric('Đợt VAT GCS (A1:N300)',nf(gcs.length));
   notes.push('Chỉ đối chiếu VAT đã ghi, trạng thái AH và SL giao; không quyết định thuế suất pháp lý hoặc tạo/xuất hóa đơn. Cần kế toán xác minh.');
  }else if(report==='customers'){
   const map=new Map();for(const {r} of orderRows){let k=stext(r[1])||'Chưa có mã KH';let m=map.get(k)||{orders:new Set(),debt:0,revenue:0};m.orders.add(stext(r[0]));m.debt+=val(r[30]);m.revenue+=val(r[22]);map.set(k,m);}
   metric('Mã khách hàng',nf(map.size));metric('Mã KH còn công nợ',nf([...map.values()].filter(v=>v.debt>0).length));
   columns=['Mã khách','Số mã đơn','Doanh thu thực tế','Công nợ'];
   rows=[...map.entries()].sort((a,b)=>b[1].debt-a[1].debt).slice(0,30).map(([k,v])=>[k,v.orders.size,money(v.revenue),money(v.debt)]);
   notes.push('Báo cáo dùng mã khách, không gửi email hoặc hiển thị thông tin liên hệ riêng.');
  }
  if(missingMoney)notes.push(nf(missingMoney)+' dòng cột AE trống/không phải số. Tổng công nợ chỉ cộng giá trị số.');
  notes.push('Phạm vi Đơn hàng chi tiết A2:AH349, chỉ dòng có mã đơn. Giá trị là dữ liệu tính sẵn trong bản sao ERP, không phải kết luận kiểm toán.');
 }else if(report==='inventory'){
  const stock=(ranges[0]?.values||[]).slice(1).filter(r=>r[0]||r[1]),fabric=(ranges[1]?.values||[]).slice(1).filter(r=>r[0]);
  const stockTotal=k=>!stock.length?'Chưa có bản ghi':stock.every(r=>opNonnegative(r[k])!==null)?nf(sum(stock,k)):'Chưa đủ dữ liệu';
  metric('Dòng tồn kho',nf(stock.length));metric('SL có thể giao',stockTotal(2));metric('SL chờ sửa sau giao',stockTotal(4));metric('Lần nhận vải',nf(fabric.length));
  let units=new Map();for(let r of fabric){let u=stext(r[5])||'Chưa ghi đơn vị';if(finite(r[4]))units.set(u,(units.get(u)||0)+val(r[4]));}notes.push('Tổng lượng nhận theo từng đơn vị: '+([...units].map(([u,n])=>nf(n)+' '+u).join('; ')||'chưa có số')+'. Không cộng các đơn vị khác nhau.');
  columns=['Mã khách','Mã mẫu','Có thể giao','Chờ sửa'];rows=stock.slice(0,30).map(r=>[stext(r[0]),stext(r[1]),opNonnegative(r[2])??'Chưa biết',opNonnegative(r[4])??'Chưa biết']);
 }else if(report==='costs'){
  let cost=(ranges[0]?.values||[]).slice(1).filter(r=>r[0]&&(!code||norm(r[2])===norm(code)));
  const entries=opCostRows(cost.map((r,i)=>({r,row:i+2})),new Map()).byOrder;
  const list=entries.map(e=>e.record);
  const read=(c,key)=>c?.[key]==null?'Chưa biết':money(c[key]);
  const total=key=>!list.length?'Chưa có bản ghi':list.every(c=>c?.[key]!=null)?money(list.reduce((a,c)=>a+c[key],0)):'Chưa đủ dữ liệu';
  metric('Bản ghi chi phí',nf(cost.length));metric('Mã đơn có chi phí',nf(list.length));metric('Doanh thu trước VAT (bản ghi chọn)',total('revenue'));metric('Chi phí ghi nhận',total('total'));metric('Lợi nhuận ghi nhận',total('reportedProfit'));
  columns=['Mã đơn','Phiên bản','Doanh thu','Chi phí','Lợi nhuận','Trạng thái'];rows=entries.slice(0,30).map(({code,record:c})=>[code,c?.version??'Cần đối chiếu',read(c,'revenue'),read(c,'total'),read(c,'reportedProfit'),c?.status||'Chưa xác minh']);
  notes.push('Số liệu gốc theo phiên bản cao nhất duy nhất. Thiếu hoặc trùng phiên bản thì không chọn. Xem Vận hành xưởng để đối chiếu lợi nhuận thực tế.');
 }
 if(spec.ranges.some(r=>r.range.endsWith('300')))notes.push('Các bảng bổ trợ được đọc tối đa đến dòng 300. Nếu dữ liệu vượt phạm vi này báo cáo có thể chưa đầy đủ.');
 if(rows.length===0)notes.push('Không có dòng chi tiết đáp ứng điều kiện trong phạm vi đọc.');
 return {report,title:spec.title,source:name,sourceUrl:'https://docs.google.com/spreadsheets/d/'+ERP_ID+'/edit',ranges:src,generatedAt:new Date().toISOString(),agents:spec.agents,metrics,notes,columns,rows,readOnly:true,mode:'erp_rules'};
}
function erpText(report){return report.title+'\nNguồn: '+report.source+'\n'+report.metrics.map(m=>m.label+': '+m.value).join('\n')+'\n\n'+report.notes.join('\n');}
