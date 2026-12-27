// Deterministic, read-only shortcuts. Only completed, attributed jobs contain
// ChatGPT answers. No text in the index or the ERP is ever run as a command.
export const questions={
 director:'Việc nào cần ưu tiên?',production:'Đơn nào cần xếp chuyền?',logistics:'Đơn nào gần hạn?',
 orders:'Có bao nhiêu đơn đang mở?',materials:'Tình hình kho thế nào?',quality:'Có phiếu hàng lỗi không?',
 engineering:'Có lệnh nào chưa khớp?',accounting:'Lợi nhuận đã đối chiếu?',audit:'Chi phí có chênh lệch không?',
 vat:'Có dữ liệu VAT không?',quotation:'Có bao nhiêu báo giá?',hr:'Có bao nhiêu chuyền đủ dữ liệu?',
 analytics:'Tổng quan xưởng hôm nay',sales:'Có bao nhiêu cơ hội?',care:'Cơ hội nào đến hạn chăm sóc?',
 seo:'Báo cáo SEO gần nhất',media:'Báo cáo TikTok gần nhất'
};
const fold=t=>String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').trim();
const dateVN=value=>/^\d{4}-\d\d-\d\d$/.test(value)?value.split('-').reverse().join('/'):'chưa có ngày';
const qty=x=>Number.isFinite(x)?x.toLocaleString('vi-VN'):'chưa rõ';
const amount=x=>Number.isFinite(x)?qty(x)+' đ':'chưa rõ';
const codeList=rows=>[...new Set(rows.map(r=>r.code))].slice(0,8).join(', ')+(new Set(rows.map(r=>r.code)).size>8?'…':'');
const list=(label,rows)=>label+' '+rows.length+(rows.length?' ('+codeList(rows)+')':'')+'.';
// Exact identifiers only. Do not silently shorten a suffix or map DN70 to DN7.
const requestedCodes=txt=>[...new Set([...txt.matchAll(/\bdn[\s-]*(\d[a-z0-9]*(?:[_.:/-][a-z0-9]+)*)\b/gi)].map(m=>'DN'+m[1].toUpperCase()))];
const incoming=txt=>requestedCodes(txt).length>0;
const followUp=t=>/^(con |vay |the |don (do|nay|vua roi)|ma nay|da giao|da may|khi nao|bao gio|han giao|con lai|loi nhuan|tien do|tinh trang|so luong|giao du|chi phi)/.test(t);
const isProfit=t=>/\b(loi nhuan|lai lo|tien lai|chi phi|gia thanh)\b/.test(t);
const isVAT=t=>/\b(vat(?!\s+tu\b)|hoa don)\b/.test(t);
const isDue=t=>/\b(han|tre|cham giao|sap giao|ngay giao)\b/.test(t);
const vatHelp='Bản giám sát không có cột AH. Mở Dữ liệu ERP và chọn báo cáo VAT để kiểm tra chứng từ. Chưa thể xác nhận tình trạng xuất hóa đơn.';
const unavailable='Chưa có bản ERP mới và đồng nhất. Anh kiểm tra mục Giám sát 24/7 rồi hỏi lại. Chưa thể xác nhận số liệu hiện tại.';
const freeText='Tra cứu nhanh chưa trả lời được câu này. Bấm “Giao việc” để yêu cầu ChatGPT phân tích câu hỏi này ngay trong cuộc trò chuyện.';
const lateNote='Hạn đã qua chưa đủ để kết luận giao trễ.';
export function addressedTo(job,id){
 return job.role===id||job.plan?.includes(id);
}
export function jobReply(job,id){
 if(!addressedTo(job,id)||job.outdated||!['accepted','review'].includes(job.stage))return '';
 const section=job.result?.sections?.find(s=>s.role===id);
 if(section)return [section.analysis,section.action].filter(Boolean).join('\n');
 if(job.source==='marketing'&&job.plan?.[0]===id)return job.result?.summary||'';
 return '';
}
function profit(d,code){
 const p=d.profit;
 if(code){
  if(p.conflicts.includes(code))return 'Hai nguồn chi phí chưa khớp. Chưa kết luận lãi lỗ.';
  const a=p.rows.find(r=>r.code===code);
  return a?'Lợi nhuận đối chiếu theo '+a.source+' là '+amount(a.value)+'.':'Chưa đủ số liệu để kết luận lợi nhuận.';
 }
 return (p.rows.length?'Đã đối chiếu '+p.rows.length+' đơn, tổng lợi nhuận '+amount(p.total)+'.':'Chưa có đơn đủ dữ liệu đối chiếu lợi nhuận.')+
 (p.conflicts.length?' Cần rà soát chênh lệch ở '+p.conflicts.slice(0,8).join(', ')+'.':'')+' Mỗi đơn chỉ dùng một nguồn chi phí.';
}
function orderAnswer(code,t,id,d,s){
 const matches=s.orders.filter(o=>o.code===code);
 if(!matches.length)return code+' không có trong phạm vi ERP đã đọc. Anh kiểm tra lại mã.';
 if(matches.length!==1)return code+' có '+matches.length+' dòng ERP. Cần đối chiếu trước khi tính.';
 const o=matches[0],r=d.dispatch.find(x=>x.code===code);
 const out=[code+' · '+(o.closed?'Đã đóng':'Đang mở')+' · Hạn giao '+dateVN(o.due)+'.'];
 if(isVAT(t))out.push(vatHelp);
 else if(isProfit(t)||['accounting','audit','quotation'].includes(id)&&!isDue(t))out.push(profit(d,code));
 else if(/cong no|thanh toan|tien coc/.test(t))out.push('Cần đối chiếu phiếu thu và tiền cọc trong báo cáo công nợ. Bản giám sát chưa đủ dữ liệu.');
 else {
  out.push('Đặt '+qty(o.ordered)+' · Đã giao '+qty(o.delivered)+'.');
  if(!o.closed){
   if(o.erpLate>0)out.push('ERP ghi trễ '+qty(o.erpLate)+' ngày.');
   else if(r?.risk==='past'||o.due&&o.due<d.day)out.push(lateNote);
   if(r&&Number.isFinite(r.remaining))out.push('Cần may thêm '+qty(r.remaining)+' sản phẩm theo số đã xác nhận.');
   if(r?.blocks?.length)out.push('Cần kiểm tra. '+r.blocks.slice(0,3).join(' · ')+'.');
   if(r?.eta&&r.line&&!r.blocks?.length)out.push('Dự kiến theo cấu hình chuyền '+r.line+' vào '+dateVN(r.eta)+'. Chưa chốt giao.');
   else out.push('Chưa có dự báo ngày hoàn thành đủ căn cứ.');
  }
  if(id==='materials'||/ton kho|vai|vat tu/.test(t))out.push('Phiếu nhận vải chưa xác nhận đủ vật tư cho đơn này.');
 }
 return out.join('\n');
}
export function officeFacts(id,text,d,s,context=''){
 if(!d?.fresh||!d.source||d.source!==s?.readAt||!s.metrics||!Array.isArray(s.orders)||!Array.isArray(d.dispatch))return {body:unavailable};
 const t=fold(text),m=s.metrics,r=d.dispatch,b=d.summary;
 const codes=requestedCodes(t);
 const manual=s.orders.find(o=>o.code&&o.code===text.trim().toUpperCase());
 if(manual&&!codes.includes(manual.code))codes.splice(0,codes.length,manual.code);
 if(!codes.length&&context&&followUp(t)&&!/(nao|nhung|tat ca|bao nhieu don|toan xuong)/.test(t))codes.push(context);
 const result=body=>({body,at:d.source,code:codes.length===1?codes[0]:''});
 if(codes.length>5)return result('Anh tra cứu tối đa 5 mã đơn mỗi lần để dễ đối chiếu.');
 if(codes.length)return result(codes.map(c=>orderAnswer(c,t,id,d,s)).join('\n\n'));
 if(isVAT(t))return result(vatHelp);
 if(/cong no|tien coc|thanh toan/.test(t))return result('Cần đối chiếu phiếu thu trong Dữ liệu ERP. Bản giám sát không có số dư công nợ đáng tin cậy.');
 if(isProfit(t))return result(profit(d));
 if(/dong tien|thieu tien/.test(t))return result(d.cash.open==null?'Chưa có số dư đầu ngày, chưa thể dự báo dòng tiền.':'Số dư đầu ngày '+amount(d.cash.open)+'. '+(d.cash.count?'Sau các khoản dự kiến còn '+amount(d.cash.rest)+'. Đây là dự báo dòng tiền.':'Chưa có dòng tiền dự kiến.'));
 if(/\b(chuyen|nang suat|cong suat)\b/.test(t)){
  const waiting=r.filter(x=>!x.line);
  return result(qty(b.activeLines)+' chuyền đủ dữ liệu công suất. '+list('Đơn chưa xếp chuyền',waiting)+'\n'+(waiting.length?'Kiểm tra vật tư, tiến độ xác nhận và công suất trước khi chốt kế hoạch.':'Xem Điều phối chuyền để đối chiếu kế hoạch.'));
 }
 if(/bao gia/.test(t))return result('Office đang có '+d.quotes.length+' hồ sơ báo giá. Cần kiểm tra giá trước VAT và công suất cho từng hồ sơ trước khi nhận đơn.');
 if(/co hoi|cham soc|khach tiem nang/.test(t))return result('Có '+d.leads.length+' cơ hội trong Điều hành, trong đó '+d.leads.filter(l=>l.body?.next&&l.body.next<=d.day).length+' hồ sơ có lịch chăm sóc đến hôm nay hoặc đã qua. Xem hồ sơ trước khi liên hệ.');
 if(/\b(kho|vai|vat tu|phu lieu)\b/.test(t))return result((m.stockRows?'Kho thành phẩm có '+m.stockRows+' dòng, '+s.stocks.filter(x=>x.available!=null).length+' dòng ghi số tồn.':'Chưa có dòng tồn kho thành phẩm.')+'\n'+(m.fabricReceipts?'Có '+m.fabricReceipts+' phiếu nhận vải. ':'')+'Chưa thể suy ra tồn vải, phụ liệu từ số nhận.');
 if(/hang loi|kiem soat chat luong|phieu loi/.test(t))return result(m.defectRows?'Đã ghi nhận '+m.defectRows+' dòng trên phiếu hàng lỗi. Đối chiếu theo lệnh trước khi tính tỷ lệ.':'Chưa thấy phiếu hàng lỗi. Cần kiểm tra biên bản trước khi kết luận chất lượng.');
 if(/khop|lenh san xuat|loi du lieu/.test(t))return result(list('Dòng lệnh cần đối chiếu',d.issues)+' Số dòng đơn mở chưa có lệnh là '+qty(m.openWithoutPlan)+'.');
 const past=r.filter(x=>x.risk==='past'),near=r.filter(x=>x.risk==='near'),late=s.orders.filter(o=>!o.closed&&o.erpLate>0);
 if(isDue(t)||/uu tien|can xu ly|can chu y/.test(t)){
  if(/gan han|sap (den han|giao|han)|sat han/.test(t))return result('Đơn gần hạn '+near.length+'.'+(near.length?'\n'+near.slice(0,8).map(x=>x.code+' · '+dateVN(x.due)).join('\n')+(near.length>8?'\nXem thêm trong Điều phối chuyền.':''):''));
  return result([list('Đơn qua hạn',past),list('Dòng đơn mở có ghi trễ trong ERP',late),list('Đơn gần hạn',near),lateNote].join('\n'));
 }
 if(/tong quan|don (dang )?mo|tinh hinh xuong|bao nhieu don|tien do (don|xuong)/.test(t))return result(list('Đơn mở trong bảng điều phối',r)+'\n'+qty(b.assigned)+' đã xếp chuyền, '+qty(b.waiting)+' đang chờ. '+qty(b.past)+' đơn đã qua hạn. '+lateNote);
 return {body:freeText};
}
async function get(url){
 const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw Error();
 return res.json();
}
export async function answerFor(agent,text,context,{getJobs,refresh,loaded,fmt}){
 const id=agent.id,t=fold(text),personal=questions[id];
 if(/^(xin chao|chao|hello|hi|chao em)\b/.test(t))return {body:'Chào anh, tôi là '+agent.name+'. '+agent.desc+'\nAnh có thể hỏi “'+personal+'”'};
 if(/ban la ai|chuyen mon|lam duoc gi|phu trach gi|giup duoc gi/.test(t))return {body:agent.desc+'\n'+agent.skills.join(' · ')};
 if(/viec (cua|duoc giao|dang lam)|dang lam gi|nhiem vu|tien do cong viec/.test(t)&&!incoming(t)){
  await refresh();if(!loaded())return {body:'Chưa tải đủ hàng đợi. Anh thử cập nhật lại trong Việc đã giao.'};
  const work=getJobs().filter(j=>addressedTo(j,id)&&['queued','processing','draft','review'].includes(j.stage));
  const n=st=>work.filter(j=>j.stage===st).length;
  return {body:'Trong các việc gần đây tôi tham gia có '+n('draft')+' nháp, '+n('queued')+' đã duyệt, '+work.filter(j=>j.stage==='processing'&&!j.expired).length+' đang xử lý và '+n('review')+' chờ nghiệm thu.'+(work.some(x=>x.expired)?' Có phiên nhận việc đã hết hạn.':'')+'\nAnh mở “Việc đã giao” để xem từng kết quả.'};
 }
 if(['media','seo'].includes(id)&&/bao cao|kenh|luot xem|hieu suat/.test(t)&&!incoming(t)){
  const {reports}=await get('/api/marketing/work');
  const channels=id==='media'?['tiktok']:/giatot/.test(t)?['giatot']:/ardenstyle/.test(t)?['arden']:['arden','giatot'];
  const titles={tiktok:'TikTok',arden:'ardenstyle.vn',giatot:'xuongmaygiatot.vn'};
  return {body:channels.map(c=>{
   const row=reports.flatMap(r=>r.result?.channels||[]).filter(r=>r.channel===c).sort((a,b)=>String(b.readAt||'').localeCompare(String(a.readAt||'')))[0];
   return titles[c]+' · '+(!row?.readAt?'Chưa có số liệu xác minh trong báo cáo gần nhất.':fmt(row.readAt)+(row.status==='partial'?' (một phần)':'')+'\n'+row.metrics.slice(0,4).map(m=>m.label+' '+m.value).join(' · '));
  }).join('\n\n')};
 }
 if(!incoming(t)&&!/^\w+[-_.:/]?\d+$/i.test(t)&&!(context&&followUp(t))&&!/don|chuyen|vat|loi|cham|kho|co hoi|bao gia|khop|chi phi|dong tien|thieu tien|phu lieu|vai|tong quan|uu tien|xuong|hoa don|san xuat|cong no|coc|thanh toan|tre|han|cong suat/.test(t))return {body:freeText};
 const [d,{snapshot}]=await Promise.all([get('/api/control'),get('/api/operations')]);
 return officeFacts(id,text,d,snapshot,context);
}
