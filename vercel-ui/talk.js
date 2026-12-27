import {guides,localAnswer,privateOnly} from './advice.js';
const $=id=>document.getElementById(id);
const issues={
 verification:'Vercel chưa cấp quyền dùng mô hình miễn phí cho dự án này.',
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
 let agent=null;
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
   const row=line(kind==='ai'?agent.name+' · Nemotron':kind==='error'?'Chưa có phản hồi AI':kind==='private'?'Office riêng':agent.short+' · Trả lời nhanh',text,kind);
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
  form.hidden=!!t.pending;
  $('newChat').hidden=!t.turns.length||t.busy||!!t.pending;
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
  t.pending=q;render();$('revise').focus({preventScroll:true});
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
