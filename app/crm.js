// Session-only CRM data and editable draft; no external writes or persistence.
const el=id=>document.getElementById(id);
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').trim().toLowerCase();
const dom=s=>norm(s).replace(/^https?:\/\//,'').replace(/^www\./,'').split('/')[0];
let crm=null,clay=null,page=0;
const cell=(row,content,tag='td')=>{let c=document.createElement(tag);if(typeof content==='string')c.textContent=content;else if(content)c.append(content);row.append(c);return c};
const node=(tag,v,cls='')=>{let n=document.createElement(tag);n.textContent=v;if(cls)n.className=cls;return n};
const link=(url,label)=>{try{const u=new URL(url);if(!['http:','https:'].includes(u.protocol))throw Error();let a=node('a',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return node('span',label)}};
const msg=(target,v)=>{el(target).textContent=v};
const timestamp=s=>new Date(s).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
async function run(action,button,status,success){
 const b=el(button);if(b.disabled)return;b.disabled=true;msg(status,'Đang đọc dữ liệu…');
 try{let res=await fetch('/api/crm',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action}),cache:'no-store'});let j=await res.json();if(!res.ok||j.status!=='success')throw Error(j.error||'Không nhận được dữ liệu.');success(j.data)}
 catch(e){msg(status,e.message+' Kết quả cũ (nếu có) chưa được làm mới.');}finally{b.disabled=false}
}
function followButton(item,source){
 const b=node('button','Theo dõi','button outline');b.type='button';
 b.onclick=()=>document.dispatchEvent(new CustomEvent('arden-follow',{detail:{company:item.name,domain:dom(item.domain||item.website||''),source}}));
 return b;
}
function blank(tbody,text){tbody.replaceChildren();let r=document.createElement('tr');cell(r,text).colSpan=4;tbody.append(r)}
function renderCRM(){
 if(!crm)return;
 const q=norm(el('crmSearch').value),pri=norm(el('crmPriority').value),emailOnly=el('crmEmailFilter').value==='yes';
 const list=crm.leads.filter(r=>(!q||norm([r.name,r.domain,r.industry,r.area].join(' ')).includes(q))&&(!pri||norm(r.priority)===pri)&&(!emailOnly||r.email));
 const size=12;page=Math.min(page,Math.max(0,Math.ceil(list.length/size)-1));const body=el('crmRows');body.replaceChildren();
 if(!list.length)blank(body,'Không có doanh nghiệp phù hợp bộ lọc.');
 for(let item of list.slice(page*size,(page+1)*size)){
  let r=document.createElement('tr'),n=node('div','');n.append(item.website?link(item.website,item.name):node('b',item.name));n.append(node('small',[item.area,item.industry].filter(Boolean).join(' · ')));cell(r,n);
  let p=node('div','');p.append(node('b',item.priority||'Chưa phân loại',norm(item.priority)==='cao'?'crm-high':''),node('small',item.status||'Chưa rõ'));cell(r,p);
  let c=node('div','');c.append(node('span',item.email||'Chưa có email đúng định dạng'),node('small',item.phone||'Chưa có điện thoại'));if(item.emailSource)c.append(link(item.emailSource,'Kiểm tra nguồn email'));if(item.verification)c.append(node('small',item.verification));cell(r,c);
  const b=node('button','Soạn nháp','button outline');b.disabled=!item.email;b.onclick=()=>draft(item);const tools=node('div','','ctActions');tools.append(b,followButton(item,'CRM'));cell(r,tools);body.append(r);
 }
 msg('crmCount',list.length?((page*size+1)+'–'+Math.min((page+1)*size,list.length)+' / '+list.length):'0 kết quả');el('crmPrev').disabled=page===0;el('crmNext').disabled=(page+1)*size>=list.length;
}
function draft(item){
 el('crmRecipient').value=item.email;el('crmSubject').value='Arden – Hợp tác gia công may cùng '+item.name;
 el('crmBody').value='Chào anh/chị '+item.name+',\n\nEm là đại diện xưởng may Arden tại TP.HCM. Xưởng bên em nhận gia công các mẫu áo thun, polo, sơ mi và sản phẩm thời trang theo yêu cầu. Nếu bên mình đang tìm đối tác sản xuất hoặc cần tham khảo báo giá cho mẫu mới, em rất mong được trao đổi thêm về chất liệu, số lượng và tiến độ phù hợp.\n\nAnh/chị có thể gửi mẫu hoặc yêu cầu để bên em tư vấn cụ thể. Cảm ơn anh/chị đã dành thời gian đọc thư.\n\nTrân trọng,\nXưởng may Arden';
 el('crmCopy').disabled=false;msg('crmDraftStatus','Bản nháp theo mẫu, chưa lưu Gmail. Kiểm tra nguồn email và chỉnh nội dung trước khi sử dụng.');el('crmSubject').scrollIntoView({behavior:'smooth',block:'center'});el('crmSubject').focus();
}
function renderClay(){
 if(!clay)return;const body=el('clayRows');body.replaceChildren();
 const domains=new Set((crm?.leads||[]).map(r=>dom(r.domain||r.website)).filter(Boolean)),names=new Set((crm?.leads||[]).map(r=>norm(r.name)));
 if(!clay.companies.length)blank(body,'Trang kết quả không có doanh nghiệp thỏa điều kiện địa bàn.');
 for(const c of clay.companies){let r=document.createElement('tr'),n=node('div','');n.append(c.website?link(c.website,c.name):node('b',c.name),node('small',c.domain));cell(r,n);cell(r,c.area);cell(r,c.industry);const info=node('div',!crm?'Chưa đọc CRM':(domains.has(dom(c.domain||c.website))||names.has(norm(c.name)))?'Đã có trong CRM':'Chưa thấy · cần xác minh');info.append(followButton(c,'Clay'));cell(r,info);body.append(r)}
}
export function initCRM(){
 el('crmLoad').onclick=()=>run('leads','crmLoad','crmStatus',data=>{crm=data;page=0;msg('crmStatus','Đã đọc '+data.range+' · '+timestamp(data.readAt)+(data.bounded?' · Chạm giới hạn 200 dòng, có thể còn dữ liệu.':''));const m=el('crmMetrics').querySelectorAll('b');[data.metrics.total,data.metrics.high,data.metrics.email,data.metrics.phone,data.metrics.uncontacted].forEach((x,i)=>m[i].textContent=x.toLocaleString('vi-VN'));renderCRM();renderClay()});
 ['crmSearch','crmPriority','crmEmailFilter'].forEach(id=>el(id).addEventListener(id==='crmSearch'?'input':'change',()=>{page=0;renderCRM()}));
 el('crmPrev').onclick=()=>{page--;renderCRM()};el('crmNext').onclick=()=>{page++;renderCRM()};
 el('gmailLoad').onclick=()=>run('gmail','gmailLoad','gmailStatus',data=>{msg('gmailStatus','Đã xác minh đúng tài khoản · '+timestamp(data.readAt));msg('gmailCount',data.draftCount===null?(data.draftError||'Chưa xác nhận số thư nháp.'):(data.hasMore?'Ít nhất ':'')+data.draftCount+' bản nháp đọc được'+(data.unavailable?' · '+data.unavailable+' bản chưa đọc được':'')+'. Không tạo hoặc gửi thư.');});
 el('clayLoad').onclick=()=>run('prospect','clayLoad','clayStatus',data=>{clay=data;msg('clayStatus','Đã xem '+data.scanned+' kết quả · '+data.companies.length+' có địa bàn TP.HCM theo Clay'+(data.hasMore?' · Còn trang kết quả khác.':'.'));renderClay()});
 el('crmCopy').onclick=async()=>{const v='Gửi đến: '+el('crmRecipient').value+'\nTiêu đề: '+el('crmSubject').value+'\n\n'+el('crmBody').value;try{await navigator.clipboard.writeText(v);msg('crmDraftStatus','Đã sao chép. Chưa lưu vào Gmail và chưa gửi.')}catch{msg('crmDraftStatus','Không sao chép tự động được; vui lòng chọn nội dung và sao chép thủ công.')}};
}
