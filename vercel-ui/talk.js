import {guides,localAnswer,privateOnly} from './advice.js?v=2';
const $=id=>document.getElementById(id);
const issues={
 verification:'Vercel yêu cầu chủ tài khoản xác minh thẻ. Anh có thể dùng AI trên máy mà không cần thẻ.',
 quota:'Vercel không có đủ hạn mức. Không có yêu cầu nạp tiền tự động.',
 authorization:'Tài khoản Vercel chưa được phép dùng mô hình này.',
 identity:'Chưa xác thực được dịch vụ trò chuyện trên Vercel.',
 pricing:'Chưa xác nhận được mô hình miễn phí. Đã dừng trước khi gửi nội dung đến mô hình.',
 protected:'Nội dung cần được xử lý trong Office riêng.',
 busy:'Đang có nhiều yêu cầu. Anh thử lại sau một phút nhé.',
 timeout:'Kết nối AI bị gián đoạn. Anh có thể gửi lại.',
 incomplete:'AI chưa trả về câu trả lời hoàn chỉnh.',
 origin:'Anh mở lại đường dẫn chính của văn phòng để dùng dịch vụ AI.',
 provider:'Mô hình tạm thời chưa trả lời được.'
};
function node(tag,txt,cls){
 const el=document.createElement(tag);
 el.textContent=txt;
 if(cls)el.className=cls;
 return el;
}
function button(text,fn){
 const b=node('button',text);b.type='button';b.onclick=fn;return b;
}
export function initTalk(){
 const dialog=$('talk'),feed=$('feed'),box=$('say'),send=$('send'),form=$('message');
 const threads=new Map();
 let agent=null,worker=null,current=null,ready=false,deviceState='';
 function updateDevice(){
  const t=get(),busy=current?.thread===t;
  $('engineStatus').hidden=!ready&&!busy;
  $('stopEngine').textContent=current?'Dừng':'Tắt AI trên máy';
  $('running').textContent=busy?deviceState:current?'AI đang trả lời nhân viên khác.':'Qwen trên máy · Kiểm tra lại thông tin quan trọng.';
  $('useDevice').disabled=!!current;
  $('useDevice').textContent=current?'AI đang bận':ready?'Hỏi trên máy':'Tải và hỏi trên máy';
  $('sizeInfo').hidden=ready;
 }
 function finishDevice(answer,error){
  const task=current;
  if(!task)return;
  current=null;clearTimeout(task.timeout);
  const t=task.thread;
  t.busy=false;t.sending='';
  if(error){
   t.draft=task.q;
   append(t,{question:task.q,kind:'error',text:error});
   release();
  }else append(t,{question:task.q,kind:'device',text:answer});
  if(dialog.open&&get()===t){box.value=t.draft;render();focus()}
  else if(dialog.open)updateDevice();
 }
 function release(){
  worker?.terminate();worker=null;ready=false;
  if(dialog.open)updateDevice();
 }
 function onDevice(){
  if(current)return;
  const t=get(),q=t.pending;
  if(!q||privateOnly(q))return;
  t.pending=null;t.busy=true;t.sending=q;
  current={thread:t,q,timeout:setTimeout(()=>finishDevice(null,'Máy tải hoặc trả lời quá lâu. Anh có thể sao chép câu hỏi để hỏi ChatGPT.'),300000)};
  deviceState=ready?'Đang phân tích trên máy…':'Đang tải Qwen, anh có thể dừng bất cứ lúc nào.';
  render();
  const messages=[
   {role:'system',content:'Bạn là trợ lý '+guides[agent.id][0]+' cho xưởng may. Chỉ trả lời bằng tiếng Việt, ngắn gọn, tối đa 3 câu. Không có quyền truy cập dữ liệu xưởng. Không tự bịa số liệu hoặc nói đã thực hiện công việc.'},
   ...t.turns.filter(x=>x.kind==='device').slice(-2).flatMap(x=>[{role:'user',content:x.question},{role:'assistant',content:x.text.slice(0,650)}]),
   {role:'user',content:q}
  ];
  try{
   if(!worker)worker=new Worker('/device-worker.js',{type:'module',credentials:'omit'});
   const run=current;
   worker.onmessage=({data})=>{
    if(current!==run)return;
    if(data.error)return finishDevice(null,({module:'Không tải được bộ chạy AI. Kiểm tra kết nối với jsDelivr.',model:'Chưa tải được mô hình từ Hugging Face. Kiểm tra mạng và bộ nhớ máy.',reply:'Mô hình chưa tạo được câu trả lời. Anh thử rút ngắn câu hỏi.'})[data.error]||'AI trên máy gặp lỗi.');
    if(data.text)return finishDevice(data.text);
    if(data.ready){ready=true;deviceState='Đang phân tích trên máy…'}
    else if(Number.isFinite(data.progress))deviceState=data.progress===100?'Đang mở mô hình…':'Đang tải Qwen · '+data.progress+'%';
    if(dialog.open)updateDevice();
   };
   worker.onerror=()=>{if(current===run)finishDevice(null,'Trình duyệt chưa mở được AI trên máy. Anh có thể dùng ChatGPT.')};
   worker.postMessage({messages});
  }catch{finishDevice(null,'Máy chưa hỗ trợ mô hình này. Anh có thể dùng ChatGPT.')}
 }
 $('useDevice').onclick=onDevice;
 $('stopEngine').onclick=()=>{
  if(current){
   const t=current.thread;clearTimeout(current.timeout);current=null;
   t.pending=t.sending;t.sending='';t.busy=false;
  }
  release();render();
 };
 $('toClipboard').onclick=async()=>{
  const t=get();
  if(!t.pending||privateOnly(t.pending))return;
  const hint=$('copyHint');
  const text='Hãy đóng vai '+agent.name+' của xưởng may Arden. Trả lời bằng tiếng Việt, chỉ tư vấn, không tự thực hiện thao tác hay suy đoán dữ liệu thiếu.\n'+t.pending;
  try{
   await navigator.clipboard.writeText(text);
   hint.textContent='Đã sao chép. Anh mở ChatGPT rồi dán và gửi câu hỏi.';
  }catch{hint.textContent='Không sao chép tự động được. Anh chọn câu hỏi ở trên và sao chép thủ công.'}
  if(get()===t)hint.hidden=false;
 };
 function get(){
  if(!threads.has(agent.id))threads.set(agent.id,{turns:[],draft:'',pending:null,busy:false});
  return threads.get(agent.id);
 }
 function updatePortrait(){
  if(!agent)return;
  const image=$('chatPic'),pic=$('picture');
  image.hidden=pic.hidden||!pic.src;
  if(!image.hidden)image.src=pic.src;
  $('chatInitial').textContent=image.hidden?agent.short.slice(0,2).toUpperCase():'';
 }
 function line(label,text,cls=''){
  const row=node('div','','talkBubble '+cls);
  row.append(node('b',label),node('p',text));
  feed.append(row);
  return row;
 }
 function focus(){if(!get().pending&&dialog.open)box.focus({preventScroll:true})}
 function render(){
  const t=get(),guide=guides[agent.id];
  feed.replaceChildren();
  line(agent.name,'Chào anh! Em phụ trách '+guide[0]+'. Anh muốn trao đổi việc gì ạ?');
  for(const turn of t.turns){
   line('Anh',turn.question,'mine');
   const {kind,text}=turn;
   const row=line(kind==='device'?agent.name+' · Qwen trên máy':kind==='ai'?agent.name+' · Nemotron':kind==='error'?'Chưa có phản hồi AI':kind==='private'?'Office riêng':agent.short+' · Trả lời nhanh',text,kind);
   if(kind==='private'){
    const link=$('privateChat').cloneNode(false);link.removeAttribute('id');
    link.textContent='Mở trao đổi riêng với '+agent.short;
    row.append(link);
   }
   if(kind==='error'&&!t.busy&&!t.pending&&turn===t.turns.at(-1)){
    row.append(button('Sửa và gửi lại',()=>{box.value=t.draft=turn.question;focus()}));
   }
  }
  if(t.busy){
   line('Anh',t.sending,'mine');
   line(agent.short,'Đang trả lời…','waiting');
  }
  if(t.pending)line('Anh · Chưa gửi',t.pending,'mine');
  const quick=$('suggest');
  quick.replaceChildren();
  quick.hidden=!!(t.busy||t.pending);
  if(!quick.hidden){
   const sample=guide[1];
   const next=agent.id==='production'?'600 áo trong 3 ngày':agent.id==='accounting'?'100 áo giá 150.000đ, cọc 50%':'Bạn phụ trách gì?';
   for(const text of [sample,next])quick.append(button(text,()=>ask(text,true)));
  }
  $('approval').hidden=!t.pending;
  $('cloudChoice').open=false;
  $('copyHint').hidden=true;
  updateDevice();
  form.hidden=!!t.pending;
  $('newChat').hidden=!t.turns.length||t.busy||!!t.pending;
  box.disabled=t.busy&&current?.thread===t;
  send.disabled=t.busy;send.textContent=t.busy?'Đợi…':'Gửi';
  box.placeholder='Nhắn '+agent.short+'…';
  feed.scrollTop=feed.scrollHeight;
 }
 function open(next){
  agent=next;
  $('chatTitle').textContent=agent.name;
  $('chatDept').textContent=agent.dept;
  updatePortrait();
  box.value=get().draft;
  if(!dialog.open)dialog.showModal();
  render();focus();
 }
 function append(t,turn){
  t.turns.push(turn);
  if(t.turns.length>25)t.turns.shift();
 }
 async function consult(t,id,q){
  t.pending=null;t.busy=true;t.sending=q;
  const messages=t.turns.filter(x=>x.kind==='ai'&&!privateOnly(x.text)).slice(-3)
   .flatMap(x=>[{role:'user',content:x.question},{role:'assistant',content:x.text.slice(0,1500)}]);
  messages.push({role:'user',content:q});
  render();
  try{
   const r=await fetch('/api/chat',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({agent:id,consent:true,messages}),signal:AbortSignal.timeout(38000)});
   const data=await r.json();
   if(r.ok&&data.reply?.trim())append(t,{question:q,kind:'ai',text:data.reply});
   else append(t,{question:q,kind:'error',text:(Object.hasOwn(issues,data.error)?issues[data.error]:issues.provider)+' Anh vẫn có thể dùng câu hỏi gợi ý hoặc mở Office riêng.'});
  }catch{append(t,{question:q,kind:'error',text:issues.timeout})}
  finally{
   t.busy=false;t.sending='';
   if(dialog.open&&agent.id===id)render();
  }
 }
 function ask(raw,keep=false){
  const t=get(),q=raw.trim();
  if(t.busy||t.pending||!q){focus();return}
  const result=localAnswer(agent,q,t.turns.at(-1)?.question);
  if(!keep)box.value=t.draft='';
  if(result){append(t,{question:q,...result});render();focus();return}
  t.pending=q;
  if(ready&&!current)return onDevice();
  render();$('revise').focus({preventScroll:true});
 }
 $('revise').onclick=()=>{
  const t=get();box.value=t.draft=t.pending;t.pending=null;
  render();focus();
 };
 $('askAI').onclick=()=>{
  const t=get();
  if(t.pending&&!t.busy)consult(t,agent.id,t.pending);
 };
 $('exitChat').onclick=()=>dialog.close();
 $('newChat').onclick=()=>{
  if(get().busy)return;
  threads.delete(agent.id);box.value='';render();focus();
 };
 box.oninput=()=>{get().draft=box.value};
 box.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
   e.preventDefault();ask(box.value);
  }
 };
 form.onsubmit=e=>{e.preventDefault();ask(box.value)};
 dialog.onclose=()=>{
  if(location.hash==='#chat/'+agent.id)history.replaceState(null,'',location.pathname+location.search);
  $('chat').focus({preventScroll:true});
 };
 return {open,updatePortrait};
}
