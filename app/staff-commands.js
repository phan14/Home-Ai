// A chat command is a local preview. The owner button is the only entry
// point to submitApproved. Both queues retain their regular review gates.
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').trim();
const MARK='Trao đổi · ';
const V10='V10 · '+MARK;
export const channels={arden:'ardenstyle.vn',giatot:'xuongmaygiatot.vn',tiktok:'TikTok'};
export const commandExamples={
 director:'Tổng hợp các việc cần tôi xử lý hôm nay và đề xuất thứ tự ưu tiên.',
 sales:'Lập danh sách các mã đơn đang chờ xác nhận, chia theo tình trạng.',
 care:'Tổng hợp các đơn cần hỏi lại tiến độ và soạn lời nhắn nội bộ.',
 seo:'Lập dàn ý bài SEO về quy trình may áo polo cho ardenstyle.vn.',
 media:'Viết kịch bản TikTok 30 giây về công đoạn kiểm tra đường may.',
 production:'Kiểm tra các đơn gần hạn và đề xuất thứ tự may ưu tiên.',
 orders:'Rà soát các đơn đang mở chưa có lệnh sản xuất.',
 logistics:'Liệt kê mã đơn gần hạn, đối chiếu số lượng đặt và đã giao.',
 materials:'Kiểm tra tồn kho và các phiếu nhận vải cần đối chiếu.',
 accounting:'Tổng hợp lợi nhuận đã đối chiếu theo từng mã đơn.',
 audit:'Đối chiếu các khoản chi phí chưa đủ chứng từ.',
 quotation:'Tính giá thành theo những đơn có đủ số liệu và liệt kê phần còn thiếu.',
 engineering:'Kiểm tra các mã đơn trùng và lệnh sản xuất chưa khớp.',
 quality:'Tổng hợp phiếu hàng lỗi theo lệnh, nêu những điểm cần kiểm tra.',
 vat:'Rà soát các số liệu cần bổ sung trước khi đối chiếu VAT.',
 analytics:'Lập báo cáo tình hình sản xuất và các đơn cần theo dõi.',
 hr:'Đối chiếu năng suất chuyền với khối lượng công việc đã xác nhận.'
};
export function isCommand(raw,agent){
 let t=fold(raw).replace(/^(?:em|ban|anh) oi[,! ]+/, '');
 for(const name of [agent?.name,agent?.short]){
  if(!name)continue;
  const prefix=fold(name);
  if(t.startsWith(prefix)&&/^[,:!\s]/.test(t.slice(prefix.length))){
   t=t.slice(prefix.length).replace(/^[,:!\s]+/,'').replace(/^oi[,! ]+/,'');break;
  }
 }
 if(/^(?:tinh (?:hinh|trang)|bao cao (?:seo|tiktok|kenh|marketing) (?:gan|moi) nhat)\b/.test(t))return false;
 if(/^\/(giao|lenh|task)(?:\s|$)/.test(t))return true;
 if(/^(?:ai |em |ban |anh |chi |minh |giup |nho |vui long |lam on |hay |gap |can |cho |toi |toi muon |uu tien |ngay |xin |giao cho )*(?:giao viec|giao nhiem vu|giao viec cho|ra lenh|lap|soan|viet|phan tich|doi chieu|tong hop|kiem tra|ra soat|bao cao|len ke hoach|sap xep|tinh|liet ke|de xuat|tong ket|thong ke|danh gia|du bao|chuan bi|kiem ke|lam|tao|tim|xem giup|phan loai|so sanh|kiem lai|theo doi|phan bo|cho anh|gui anh|nhac|bo sung|cap nhat|xu ly|bao lai)\b/.test(t))return true;
 return /\b(?:giup (?:toi|anh|minh)|cho (?:toi|anh|minh) (?:bao cao|danh sach)|giao (?:viec|nhiem vu) cho)\b/.test(t);
}
export function previewCommand(role,raw,context=''){
 const command=raw.trim().replace(/^\/(?:giao|lenh|task)\b\s*/i,'').trim();
 if(!Object.hasOwn(commandExamples,role)||!command||command.length>900)return null;
 const t=fold(command);
 const reference=context&&/^(?:dn[\w./:-]*\d[\w./:-]*)$/i.test(context)&&!/\bdn[\s-]*\d/.test(t)&&/\b(?:don|ma|lo hang) (?:nay|do|vua roi|tren)\b/.test(t)?context:'';
 const marketing=role==='seo'||role==='media';
 const channel=role==='media'?'tiktok':role==='seo'?(/giatot/.test(t)?'giatot':'arden'):null;
 const priority=/\b(?:gap|khan|uu tien cao)\b/.test(t)&&!/\b(?:khong|chua) (?:can )?gap\b/.test(t)?'urgent':'normal';
 return {id:jobId(marketing),role,command,reference,channel,priority};
}
export function requestFor(c){
 const text=(c.reference?c.reference+' · ':'')+c.command;
 const prefix=c.channel?MARK:V10;
 const title=c.title||(prefix+text.replace(/\s+/g,' ').slice(0,100).replace(/[\uD800-\uDBFF]$/,'')).trimEnd();
 return c.channel?{id:c.id,title,channel:c.channel,instructions:text,dueDate:null}:
  {id:c.id,title,role:c.role,request:text,priority:c.priority};
}
export function chatJob(j,id){
 return j.source==='marketing'?j.plan?.[0]===id&&j.title?.startsWith(MARK):
  j.source==='work'&&j.role===id&&j.title?.startsWith(V10);
}
export async function submitApproved(cmd,post){
 const body=requestFor(cmd),marketing=Boolean(cmd.channel);
 const url=marketing?'/api/marketing':'/api/office';
 const matches=j=>j?.id===body.id&&j.title===body.title&&j.plan?.[0]===cmd.role&&
  (marketing?j.channel===body.channel&&j.instructions===body.instructions:
   j.role===body.role&&j.request===body.request&&j.priority===body.priority);
 // Retries reuse the same id even after a lost response. A returned draft
 // has a higher revision and must never be approved by replaying this click.
 const {job}=await post(url+'/job',body);
 if(!matches(job))throw Error('Chưa xác minh đúng nội dung và người nhận.');
 let saved=job;
 if(job.stage==='draft'){
  if(job.revision!==0)throw Error('Nhiệm vụ đã thay đổi. Anh kiểm tra lại trong Việc đã giao.');
  saved=(await post(url+'/decision',{id:job.id,action:'approve',revision:job.revision})).job;
 }
 if(!matches(saved)||!['queued','processing','review','accepted'].includes(saved.stage)||!Number.isInteger(saved.revision)||saved.revision<1)
  throw Error('Chưa xác nhận được trạng thái. Anh kiểm tra trong Việc đã giao.');
 return {...saved,source:marketing?'marketing':'work'};
}

// Keep the exact marker required by the existing hourly ERP reader. Only
// compose titles for new, explicitly scoped requests. Never relabel old jobs.
export function erpTitle(title){
 const clean=String(title??'').trim().replace(/^(?:V10\s*·\s*)+/i,'').trim();
 if(!clean)throw Error('Anh nhập tên nhiệm vụ sau phần V10.');
 if(clean.length>114)throw Error('Tên nhiệm vụ tối đa 114 ký tự, chưa tính phần V10.');
 return 'V10 · '+clean;
}
export function assignment(role,raw,priority,channel){
 const text=raw.trim(),marketing=['media','seo'].includes(role);
 if(!text||!Object.hasOwn(commandExamples,role))throw Error('Chọn nhân viên và nhập nội dung cần giao.');
 if(text.length>2000)throw Error('Nội dung tối đa 2.000 ký tự.');
 if(role==='seo'&&!['giatot','arden'].includes(channel))throw Error('Chọn website cho bài viết.');
 if(!marketing&&!['urgent','normal'].includes(priority))throw Error('Chọn mức ưu tiên.');
 const name=text.replace(/\s+/g,' ').slice(0,100).replace(/[\uD800-\uDBFF]$/,'').trim();
 return {id:jobId(marketing),role,priority:marketing?'normal':priority,reference:'',command:text,
  title:marketing?name:erpTitle(name),channel:role==='media'?'tiktok':role==='seo'?channel:null};
}
export function jobId(marketing=false){
 const p=marketing?'MKTJOB-':'JOB-';
 if(typeof crypto.randomUUID==='function')return p+crypto.randomUUID();
 const bytes=crypto.getRandomValues(new Uint8Array(16));
 bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
 return p+[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
