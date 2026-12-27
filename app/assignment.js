import {assignment,channels,submitApproved} from './staff-commands.js?v=30.1';

export const taskKey=j=>j.source+':'+j.id;
export function taskFeed(office,marketing,device){
 const server=(jobs,source)=>jobs.map(j=>{
  const stage=j.expired?'queued':j.stage;
  return {id:j.id,title:j.title,created:j.createdAt,updated:j.updatedAt,
   source,agents:j.plan?.length?j.plan:[j.role],status:({processing:'running',accepted:'done'})[stage]||stage,
   stage,expired:j.expired,original:{...j,source}};
 });
 return [...server(office,'work'),...server(marketing,'marketing'),...device.map(t=>({...t,source:'local'}))]
  .sort((a,b)=>String(b.updated||b.created).localeCompare(String(a.updated||a.created)));
}
export function initAssignment({agents,post,refresh,showJob,flowLabel,record,paused}){
 const by=id=>document.getElementById('give'+id);
 const modal=by('Dialog'),form=by('Form'),role=by('Role'),input=by('Text'),yes=by('OK'),edit=by('Edit'),error=by('Error');
 let cmd=null,saved=null,busy=false,locked=false;
 const message=t=>{error.textContent=t;error.hidden=!t;if(t)error.scrollIntoView({block:'nearest'})};
 const display=step=>{
  for(const id of ['Form','Review','Receipt'])by(id).hidden=id!==step;
  by('Heading').textContent=({Form:'Giao nhiệm vụ',Review:'Kiểm tra trước khi giao',Receipt:'Đã lưu trên Office'})[step];
  modal.scrollTop=0;message('');
 };
 for(const agent of agents)role.add(new Option(agent.name,agent.id));
 const name=id=>agents.find(a=>a.id===id)?.name||id;
 const update=()=>{
  const isSEO=role.value==='seo',mkt=isSEO||role.value==='media';
  by('Site').hidden=!isSEO;by('Level').hidden=mkt;
  by('Help').textContent=(mkt?'Marketing · '+(isSEO?channels[by('Channel').value]:'TikTok')+' · Chỉ soạn nội dung, không tự đăng.':'ERP V10 · Chỉ phân tích nội bộ. Không sửa đơn hay gửi liên hệ.')+' Anh sẽ xem lại trước khi duyệt.';
 };
 role.onchange=by('Channel').onchange=update;
 const timings=c=>c.channel?'Nhóm Marketing xử lý theo lịch 08:15 hằng ngày. Kết quả sẽ chờ anh nghiệm thu.':
  paused()?'AI đang tạm dừng nhận việc. Nhiệm vụ đã duyệt sẽ chờ đến khi anh bật lại.':'ChatGPT nhận việc theo lượt giám sát hằng giờ, ưu tiên việc gấp. Kết quả sẽ chờ anh nghiệm thu.';
 function open(id='director',channel='arden',priority='normal'){
  if(busy)return;
  if(!locked){
   form.reset();cmd=saved=null;role.value=agents.some(a=>a.id===id)?id:'director';
   by('Priority').value=priority==='urgent'?'urgent':'normal';by('Channel').value=channel==='giatot'?'giatot':'arden';update();display('Form');
  }
  if(!modal.open)modal.showModal();
  if(!locked)input.focus();
 }
 form.onsubmit=ev=>{
  ev.preventDefault();if(busy||locked||form.hidden)return;
  try{
   cmd=assignment(role.value,input.value,by('Priority').value,by('Channel').value);
   by('Who').textContent=name(cmd.role);
   by('Scope').textContent=cmd.channel?'Marketing · '+channels[cmd.channel]+' · Chỉ soạn nháp':'ERP V10 · '+(cmd.priority==='urgent'?'Ưu tiên cao':'Bình thường')+' · Chỉ đọc';
   by('Content').textContent=cmd.command;
   by('When').textContent=timings(cmd);
   edit.textContent='Sửa lại';yes.textContent='Duyệt & giao việc';
   display('Review');edit.focus();
  }catch(err){message(err.message)}
 };
 const close=()=>{if(!busy){modal.close();locked=false;cmd=null}};
 by('Back').onclick=by('Done').onclick=by('Close').onclick=close;
 modal.oncancel=ev=>{if(busy)ev.preventDefault();else close()};
 edit.onclick=()=>{
  if(busy)return;
  if(locked){close();refresh();return}
  cmd=null;display('Form');input.focus();
 };
 yes.onclick=async()=>{
  if(!cmd||busy||by('Review').hidden)return;
  busy=true;message('');yes.disabled=edit.disabled=by('Close').disabled=true;yes.textContent='Đang xác nhận…';
  try{
   saved=await submitApproved(cmd,post);
  }catch(err){
   locked=true;yes.textContent='Thử lại cùng mã';edit.textContent='Đóng';
   message((err.message||'Chưa xác nhận được trạng thái.')+' Kiểm tra mục Nhiệm vụ hoặc thử lại cùng mã để tránh tạo trùng. Mã '+cmd.id);
   refresh();return;
  }finally{
   busy=false;yes.disabled=edit.disabled=by('Close').disabled=false;
  }
  locked=false;
  by('Stage').textContent=name(cmd.role)+' · '+flowLabel[saved.stage];
  by('Next').textContent=saved.stage==='queued'?timings(cmd):'Mở nhiệm vụ để xem tiến độ và kết quả đã lưu.';
  by('Number').textContent=saved.id;
  display('Receipt');by('Detail').focus();record(saved);refresh();
 };
 by('Detail').onclick=()=>{if(saved){const job=saved;close();showJob(job)}};
 return open;
}
