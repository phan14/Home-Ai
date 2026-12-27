import {questions,answerFor,addressedTo,jobReply} from './staff-answers.js?v=23';
import {isCommand,commandExamples,previewCommand,submitApproved,requestFor,chatJob,channels} from './staff-commands.js?v=30.1';

export function createConversations(options){
 const {agents,desks,portrait,fmt,esc,flowLabel,getJobs,showJob,loaded,refresh,post,schedule}=options;
 const $=id=>document.getElementById(id),dialog=$('staffTalk'),input=$('talkText'),log=$('talkLog'),history=$('talkJobs');
 const threads=new Map();
 let who=null,mode='now',list=[],version=0,focusBack=null;
 function thread(id){
  if(!threads.has(id))threads.set(id,{messages:[],input:'',busy:false,context:'',pending:null,error:'',locked:false});
  return threads.get(id);
 }
 function record(t,m){
  t.messages.push(m);
  if(t.messages.length>32)t.messages.shift();
 }
 const active=id=>dialog.open&&who===id&&mode==='now';
 function sync(){
  if(!active(who))return;
  const t=thread(who);
  if(t.busy||t.pending)return;
  // Restore only commands led by this employee. Other assignments still
  // appear under Việc đã giao. No raw conversation is stored in the browser.
  const recent=getJobs().filter(j=>chatJob(j,who)).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)).slice(-10);
  const additions=[];
  let changed=false;
  for(const job of recent){
   const m=t.messages.find(m=>m.job?.id===job.id);
   if(!m){additions.push({question:job.request||job.instructions,job});continue}
   if(job.revision<m.job.revision)continue;
   if(job.stage!==m.job.stage||job.revision!==m.job.revision||job.expired!==m.job.expired){m.job=job;changed=true}
  }
  if(additions.length)t.messages=[...additions,...t.messages].slice(-32);
  if(changed||additions.length)render();
 }
 function receipt(j){
  const reply=jobReply(j,who);
  const state=j.expired?'Chờ nhận lại':flowLabel[j.stage]||j.stage;
  const label=j.stage==='queued'?schedule[j.source]+' · Chờ lượt xử lý':
   j.stage==='draft'?'Chưa giao. Anh mở chi tiết để kiểm tra bản nháp.':
   j.stage==='processing'&&!j.expired?'ChatGPT đang xử lý.':'';
  const stamp=j.result?.sourceReadAt||j.updatedAt;
  return '<div class="speech chatReceipt"><b>'+esc(state)+'</b><small>'+esc(agents[who].short)+' · '+esc(fmt(stamp))+'</small>'+
   (label?'<p>'+esc(label)+'</p>':'')+
   (reply?'<p><strong>ChatGPT · '+esc(agents[who].short)+'</strong><br>'+esc(reply)+'</p>':'')+
   '<div class="chatLinks"><button type="button" data-chat="detail" data-id="'+esc(j.id)+'">Mở chi tiết</button>'+
   (['draft','processing','queued'].includes(j.stage)?'<button type="button" data-chat="refresh">Cập nhật</button>':'')+'</div></div>';
 }
 function preview(t){
  const c=t.pending,body=requestFor(c);
  const blocked=t.busy||t.locked?'disabled':'';
  const choice=(name,items,value)=>'<select aria-label="'+name+'" data-setting '+blocked+'>'+Object.entries(items).map(([k,label])=>'<option value="'+k+'" '+(k===value?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
  const setting=c.role==='seo'?choice('Website',{arden:channels.arden,giatot:channels.giatot},c.channel):
   c.channel?'<span>TikTok</span>':choice('Mức ưu tiên',{normal:'Bình thường',urgent:'Ưu tiên cao'},c.priority);
  return '<section class="chatApproval" aria-label="Xác nhận giao việc">'+
   '<small>'+(t.busy?'Đang kiểm tra hàng đợi…':t.locked?'Chưa xác nhận giao việc':'Chờ anh duyệt')+'</small>'+
   '<h3>'+esc(agents[c.role].name)+'</h3><p>'+esc(body.request||body.instructions)+'</p>'+
   '<div class="chatConfig">'+setting+'<span>'+esc(schedule[c.channel?'marketing':'work'])+'</span></div>'+
   '<small>'+(c.channel?'Chỉ tạo nội dung nháp trong Office. Không tự đăng.':'Chỉ phân tích nội bộ. Không sửa ERP hoặc gửi liên hệ.')+'</small>'+
   (t.error?'<p class="chatError" role="alert">'+esc(t.error)+'</p>':'')+
   '<div class="chatChoices">'+
   (t.locked?'<button type="button" data-chat="discard">Đóng</button>':'<button type="button" data-chat="discard" '+blocked+'>Bỏ</button><button type="button" data-chat="edit" '+blocked+'>Sửa lệnh</button>')+
   '<button type="button" class="button primary" data-chat="approve" '+(t.busy?'disabled':'')+'>'+(t.busy?'Đang gửi…':t.locked?'Thử giao lại':'Duyệt &amp; giao việc')+'</button></div></section>';
 }
 function render(){
  const agent=agents[who],t=thread(who),room=desks[who].room;
  $('talkRoom').textContent=room.title+' · '+agent.dept;
  $('talkName').textContent=agent.name;
  dialog.style.setProperty('--room',room.color);dialog.style.setProperty('--paper',room.wall);
  const introduction='<div class="speech"><b>'+esc(agent.short)+'</b><p>'+esc(agent.desc)+'</p><button class="chatExample" type="button" data-chat="example">Thử lệnh “'+esc(commandExamples[who])+'”</button></div>';
  log.innerHTML=introduction+t.messages.map(m=>
   '<div class="speech mine"><b>Anh</b><p>'+esc(m.question)+'</p></div>'+
   (m.job?receipt(m.job):'<div class="speech"><b>Tra cứu Office'+(m.at?' · ERP lúc '+esc(fmt(m.at)):'')+'</b><p>'+esc(m.body)+'</p></div>')
  ).join('')+(t.pending?preview(t):t.busy?'<div class="speech" role="status">Đang tra cứu…</div>':'');
  $('talkForm').hidden=$('talkQuick').hidden=!!t.pending;
  $('talkSend').disabled=$('talkDraft').disabled=t.busy;
  const chips=[questions[who],'Bạn đang làm gì?','Bạn phụ trách gì?'];
  if(t.context)chips.unshift('Hạn giao đơn này?');
  $('talkQuick').innerHTML=chips.map(q=>'<button type="button" '+(t.busy?'disabled':'')+'>'+esc(q)+'</button>').join('');
  log.scrollTop=log.scrollHeight;
 }
 async function jobs(){
  const id=who,key=++version;
  history.innerHTML='<p>Đang kiểm tra công việc…</p>';list=[];
  await refresh();
  if(key!==version||id!==who||!dialog.open||mode!=='jobs')return;
  list=getJobs().filter(j=>addressedTo(j,id)).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
  history.innerHTML=(!loaded()?'<p>Chưa đọc đủ các hàng đợi. Anh thử cập nhật lại.</p>':'')+
    (list.map((j,i)=>{
     const reply=jobReply(j,id);
     const stage=j.expired?'Chờ nhận lại':flowLabel[j.stage]||j.stage;
     const stamp=j.result?.sourceReadAt||j.updatedAt;
     return '<article><small>'+esc(stage)+(stamp?' · '+esc(fmt(stamp)):'')+'</small><h3>'+esc(j.title)+'</h3>'+
      (reply?'<p><b>ChatGPT · '+esc(agents[id].short)+'</b><br>'+esc(reply)+'</p>':'')+
      (j.outdated?'<p>Dữ liệu đã thay đổi. Cần kiểm tra lại.</p>':'')+
      '<button class="text-btn" data-job="'+i+'">Mở chi tiết</button></article>';
    }).join('')||(loaded()?'<p>Chưa có nhiệm vụ gần đây cho '+esc(agents[id].name)+'.</p>':''));
 }
 function switchMode(next){
  mode=next;
  const past=mode==='jobs';
  $('talkNow').setAttribute('aria-pressed',String(!past));
  $('talkSaved').setAttribute('aria-pressed',String(past));
  $('talkForm').hidden=log.hidden=$('talkQuick').hidden=past;
  history.hidden=$('talkHistoryFoot').hidden=!past;
  if(past)jobs();else{sync();render()}
 }
 function remember(){if(who)thread(who).input=input.value}
 function open(id,prefill=''){
  if(!agents[id])return;
  if(dialog.open)remember();
  who=id;focusBack=document.activeElement;
  const t=thread(id);if(!t.pending&&!t.busy&&!t.input&&prefill)t.input=prefill;input.value=t.input;
  const photo=$('talkPhoto');photo.replaceChildren();
  try{const img=new Image();img.alt='';img.src=portrait(who);photo.append(img)}catch{photo.textContent=agents[id].initials}
  if(!dialog.open)dialog.showModal();
  switchMode('now');
  input.placeholder='Hỏi hoặc ra lệnh cho '+agents[id].short+'…';
  if(!t.pending&&!matchMedia('(pointer:coarse)').matches)input.focus({preventScroll:true});
 }
 function fill(text){
  input.value=text;remember();input.focus();
 }
 function makePreview(raw){
  const t=thread(who);
  if(t.busy||t.pending)return;
  const pending=previewCommand(who,raw,t.context);
  if(!pending){input.focus();input.placeholder='Nhập việc anh muốn giao…';input.setCustomValidity?.('Nhập nội dung nhiệm vụ trước khi giao.');input.reportValidity?.();input.setCustomValidity?.('');return}
  t.pending=pending;t.locked=false;t.error='';input.value=t.input='';
  render();log.focus({preventScroll:true});
 }
 async function approve(){
  const id=who,t=thread(id),cmd=t.pending;
  if(!cmd||t.busy)return;
  t.busy=true;t.error='';render();
  try{
   const job=await submitApproved({...cmd},post);
   record(t,{question:job.request||job.instructions,job});
   options.record?.(job);
   t.pending=null;t.locked=false;t.context='';
  }catch(err){
   t.locked=true;
   t.error=(err.message||'Không thể kiểm tra trạng thái.')+' Anh có thể kiểm tra trong Việc đã giao hoặc thử lại cùng mã.';
  }finally{
   t.busy=false;
   if(active(id))render();
  }
  await refresh();
  if(active(id))sync();
  else if(dialog.open&&who===id&&mode==='jobs')jobs();
 }
 async function ask(raw,quick=false){
  const id=who,t=thread(id),q=raw.trim();
  if(!q||t.busy||t.pending)return;
  if(!quick&&isCommand(q,agents[id])){makePreview(q);return}
  if(!quick){t.input='';input.value=''}
  t.busy=true;render();
  let response;
  try{response=await answerFor(agents[id],q,t.context,options)}
  catch{response={body:'Chưa kết nối được kho dữ liệu Office. Anh thử tra cứu lại sau.'}}
  const {body,at,code}=response;
  record(t,{question:q,body,at,context:code||''});
  t.context=code||'';t.busy=false;
  if(active(id))render();
 }
 input.oninput=remember;
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(input.value)}};
 $('talkForm').onsubmit=e=>{e.preventDefault();ask(input.value)};
 $('talkQuick').onclick=e=>{if(e.target.matches('button'))ask(e.target.textContent,true)};
 $('talkNow').onclick=$('newTalk').onclick=()=>switchMode('now');
 $('talkSaved').onclick=()=>switchMode('jobs');
 $('reloadTalkJobs').onclick=jobs;
 history.onclick=e=>{
  const btn=e.target.closest('[data-job]');
  if(!btn)return;
  const job=list[Number(btn.dataset.job)];
  if(job){dialog.close();showJob(job)}
 };
 $('talkDraft').onclick=()=>{
  const t=thread(who),last=t.messages.at(-1);
  makePreview(input.value.trim()||(!last?.job&&last?.question)||'');
 };
 log.onchange=e=>{
  const t=thread(who),c=t.pending;
  if(!c||t.busy||t.locked||!e.target.matches('[data-setting]'))return;
  if(c.role==='seo')c.channel=e.target.value;
  else if(!c.channel)c.priority=e.target.value;
 };
 log.onclick=async e=>{
  const b=e.target.closest('[data-chat]'),id=who,t=thread(id);
  if(!b||t.busy)return;
  const op=b.dataset.chat;
  if(op==='approve')return approve();
  if(op==='discard'||op==='edit'){
   const text=t.pending?.command||'';
   t.pending=null;t.error='';t.locked=false;sync();render();
   if(op==='edit')fill(text);
   return;
  }
  if(t.pending)return;
  if(op==='example'){
   if(input.value.trim()){input.focus();return}
   fill(commandExamples[id]);return;
  }
  if(op==='refresh'){
   b.disabled=true;b.textContent='Đang kiểm tra…';
   await refresh();
   if(active(id)){sync();if(b.isConnected){b.disabled=false;b.textContent=loaded()?'Đã cập nhật':'Chưa đọc đủ dữ liệu'}}
  }
  if(op==='detail'){
   const job=t.messages.find(m=>m.job?.id===b.dataset.id)?.job;
   if(job){if(document.fullscreenElement)await document.exitFullscreen();dialog.close();showJob(job)}
  }
 };
 dialog.onclose=()=>{
  if(dialog.open)return;
  remember();version++;
  if(focusBack?.isConnected&&focusBack.offsetWidth)focusBack.focus({preventScroll:true});
  else $('talkToStaff')?.focus({preventScroll:true});
 };
 return {open,sync};
}
