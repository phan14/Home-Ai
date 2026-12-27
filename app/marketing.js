import {jobId} from './staff-commands.js?v=30.1';
const $=id=>document.getElementById(id);
const names={arden:'ardenstyle.vn',giatot:'xuongmaygiatot.vn',tiktok:'@xuongmayarden'};
const plans={arden:'SEO → Kinh doanh → Kiểm toán',giatot:'SEO → Chăm sóc khách → Kiểm toán',tiktok:'Truyền thông → Kinh doanh → Kiểm toán'};
const stages={draft:'Chờ duyệt yêu cầu',queued:'Đã duyệt · chờ AI',processing:'Đang xử lý',review:'Chờ duyệt kết quả',accepted:'Đã nghiệm thu',cancelled:'Đã hủy'};
const states={verified:'Đã đọc',partial:'Đã đọc một phần',unavailable:'Chưa đọc được'};
const readableTime=time=>{try{return new Date(time).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}catch{return '—'}};
const num=v=>v===null||v===undefined?'—':typeof v==='number'?v.toLocaleString('vi-VN'):String(v);
const make=(tag,text,cls='')=>{let e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=text;if(cls)e.className=cls;return e};
const safeLink=(url,label)=>{try{const u=new URL(url);if(!['https:','http:'].includes(u.protocol))throw Error();const a=make('a',label,'mk-link');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a}catch{return make('span',label)}};
const msg=(id,t)=>{$(id).textContent=t};
const channelData={};let work=null,loadSeq=0,jobBatch=null,jobRequestPending=null,onJobs=()=>{};
const btn=(title,cls,click)=>{const b=make('button',title,'button '+cls);b.type='button';b.onclick=click;return b};
const append=(parent,...nodes)=>nodes.forEach(n=>parent.append(n));
const paragraph=(root,text,cls='mk-meta')=>root.append(make('p',text,cls));
const metric=(label,value)=>{const d=make('div',null,'mk-metric');append(d,make('small',label),make('strong',num(value)));return d};
function metrics(root,pairs){const d=make('div',null,'mk-metrics');for(const [l,v] of pairs)d.append(metric(l,v));root.append(d)}
async function api(path,body){const r=await fetch('/api/marketing/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store'});let j;try{j=await r.json()}catch{throw Error('Phiên chưa xác thực hoặc máy chủ chưa trả JSON.')};if(!r.ok||j.status!=='success')throw Error(j.error||'Chưa xác nhận được kết quả.');return j}
function renderLive(c,data){
 const root=$('mk-'+c+'-data');root.className='mk-live';root.replaceChildren();
 if(c==='tiktok'){
  const a=data.analytics;
  if(a){metrics(root,[['Người theo dõi',a.followers],['Video tài khoản',a.videoCount],['Lượt xem (nguồn tổng hợp)',a.impressions],['Lượt xem bài trong '+(a.period.days||'—')+' ngày',a.period.views]]);if(a.asOf)paragraph(root,'Số liệu tính đến '+readableTime(a.asOf)+'. '+(a.coverage||''));}else paragraph(root,data.analyticsError||'Chưa có thống kê.');
  paragraph(root,data.media?data.media.length+' video đọc được.':data.mediaError||'Chưa có video.');
  paragraph(root,'Gói Upload-Post: '+(data.plan||'chưa rõ')+' · Office chỉ đọc, không có quyền đăng.', 'mk-policy');
 }else{
  paragraph(root,'Rank Math: '+(data.rankMath?'có trong danh sách plugin':'chưa thấy')+' · Pro: '+(data.rankMathPro?'có trong danh sách plugin':'chưa thấy'));
  if(data.posts){const p=data.posts;const dateVN=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());metrics(root,[['Bài đọc được',p.length],['Bài hôm nay trong mẫu',p.filter(x=>x.date.slice(0,10)===dateVN).length],['Có ảnh đại diện',p.filter(x=>x.hasImage===true).length],['Có điểm Rank Math',p.filter(x=>x.rankMathScore!==null).length]]);if(!p.some(x=>x.rankMathScore!==null))paragraph(root,'REST chưa trả điểm Rank Math từng bài; không lấy Lighthouse thay thế.');}else paragraph(root,data.postsError||'Chưa có danh sách bài.');
 }
}
async function live(c,action,b){
 b.disabled=true;const status=$('mk-'+c+'-status'),audit=$('mk-'+c+'-audit');
 if(action==='audit'){audit.replaceChildren(make('small','Đang kiểm tra Lighthouse SEO…'))}else status.textContent='Đang đọc nguồn…';
 try{
  const j=await api('live',{channel:c,action}),d=j.data;
  if(action==='audit'){audit.replaceChildren(make('small','Lighthouse SEO · mobile · trang chủ'),make('strong',d.score+'/100'),make('small','Đọc '+readableTime(d.readAt)+' · không phải Rank Math hoặc GSC'));if(d.notes)audit.append(make('p',d.notes,'mk-meta'));}
  else{channelData[c]=d;status.textContent='Đã xác minh nguồn · '+readableTime(d.readAt);renderLive(c,d);$('mkContentChannel').value=c;renderContent();}
 }catch(e){if(action==='audit')audit.replaceChildren(make('small','Chưa kiểm tra được SEO'),make('p',e.message,'mk-error'));else status.textContent=e.message+' Dữ liệu cũ (nếu có) chưa được làm mới.';}finally{b.disabled=false}
}
function renderContent(){
 const c=$('mkContentChannel').value,d=channelData[c],root=$('mkContentBody');root.replaceChildren();
 if(!d){paragraph(root,'Chưa đọc trực tiếp kênh '+names[c]+'.');return}
 let list=c==='tiktok'?d.media:d.posts;
 if(!list){paragraph(root,c==='tiktok'?d.mediaError:d.postsError);return}
 if(!list.length){paragraph(root,'Không thấy bản ghi trong phạm vi đọc.');return}
 for(let p of list){const row=make('article',null,'mk-content-row');const title=c==='tiktok'?(p.caption||'Video không có caption'):p.title;const meta=c==='tiktok'?(p.timestamp?readableTime(p.timestamp*1000):'Chưa có ngày'):[p.date?.slice(0,10),p.hasImage===true?'Có ảnh đại diện':p.hasImage===false?'Thiếu ảnh đại diện':'Ảnh chưa xác minh',p.keyword?'Từ khóa: '+p.keyword:'Từ khóa: chưa nhận',p.rankMathScore!==null?'Rank Math: '+p.rankMathScore+'/100':'Rank Math: chưa nhận'].filter(Boolean).join(' · ');
 const info=make('div',null);append(info,make('b',title),make('small',meta));row.append(info);if(p.link)row.append(safeLink(p.link,c==='tiktok'?'Xem video':'Xem bài'));root.append(row)}
}
function renderReport(){
 const root=$('mkReportBody'),r=work?.reports?.[0];root.replaceChildren();
 if(!r?.result){msg('mkReportStatus','Chưa có báo cáo ChatGPT lưu trên máy chủ.');msg('mkReportDate','—');paragraph(root,'Có thể đọc từng kênh trực tiếp; không sử dụng số liệu mẫu.');return}
 const result=r.result;msg('mkReportStatus','Báo cáo đã lưu · nguồn đọc được ghi riêng');msg('mkReportDate',r.id.replace('MKTREP-','')+' · '+readableTime(r.updatedAt));
 paragraph(root,result.summary,'mk-summary');
 const grid=make('div',null,'mk-report-grid');for(const ch of result.channels||[]){const card=make('div',null,'mk-source-summary');const head=make('div',null,'mk-source-title');append(head,make('b',names[ch.channel]||ch.channel),make('span',states[ch.status]||ch.status,'mk-label '+(ch.status==='verified'?'ok':'warn')));card.append(head);if(ch.readAt)paragraph(card,'Đọc '+readableTime(ch.readAt));const dl=make('dl',null,'mk-definition');for(const m of ch.metrics||[]){const item=make('div');append(item,make('dt',m.label),make('dd',m.value));dl.append(item);}card.append(dl);paragraph(card,ch.note,'mk-note');grid.append(card);}root.append(grid);
 root.append(make('h3','Đề xuất tiếp theo'));const ul=make('ul',null,'mk-recs');for(const r of result.recommendations||[])ul.append(make('li',r));root.append(ul);
}
function plan(){msg('mkJobPlan',plans[$('mkJobChannel').value]||'')}
function renderJobs(){
 const root=$('mkJobs'),filter=$('mkJobFilter').value;root.replaceChildren();
 const jobs=work?.jobs||[],matched=jobs.filter(x=>!filter||x.stage===filter);
 msg('mkQueueStatus',jobs.length+' nhiệm vụ gần nhất · '+jobs.filter(j=>j.stage==='queued').length+' chờ AI');
 if(!matched.length){paragraph(root,'Không có nhiệm vụ ở trạng thái này.');return;}
 for(const j of matched){
  const item=make('article',null,'mk-job');item.dataset.studioJob=j.id;const head=make('div',null,'mk-job-head');const inf=make('div');append(inf,make('h3',j.title),make('small',[names[j.channel],j.dueDate?'Dự kiến '+j.dueDate:'Chưa có hạn',plans[j.channel]].join(' · ')));head.append(inf,make('span',stages[j.stage]||j.stage,'mk-label '+(j.stage==='accepted'?'ok':'warn')));item.append(head);
  paragraph(item,j.instructions,'mk-instructions');if(j.reviewNote)paragraph(item,'Ghi chú duyệt: '+j.reviewNote);
  if(j.result?.deliverable){const details=make('details');details.append(make('summary','Xem sản phẩm ChatGPT và kiểm tra chất lượng'));paragraph(details,j.result.summary,'mk-summary');details.append(make('pre',j.result.deliverable,'mk-deliverable'));if(j.result.evidence?.length){details.append(make('h4','Nguồn đã dùng'));for(let x of j.result.evidence)paragraph(details,x)}details.append(make('h4','Kiểm tra chất lượng'));for(let x of j.result.qa||[])paragraph(details,x);paragraph(details,'Chỉ lưu trong Office, chưa xuất bản.');details.append(btn('Sao chép nội dung','outline',async()=>{try{await navigator.clipboard.writeText(j.result.deliverable);msg('mkJobStatus','Đã sao chép nội dung.')}catch{msg('mkJobStatus','Không sao chép được; chọn và sao chép thủ công.')}}));item.append(details);}
  const actions=make('div',null,'mk-actions');const action=(label,a,cls='outline')=>actions.append(btn(label,cls,()=>decide(j,a)));
  if(j.stage==='draft')action('Duyệt để AI xử lý','approve','primary');if(['draft','queued','processing'].includes(j.stage))action('Hủy yêu cầu','cancel');
  if(j.stage==='review'){action('Nghiệm thu nội dung','accept','primary');action('Yêu cầu làm lại','return')}
  if(j.stage==='queued')paragraph(item,'Yêu cầu đã vào hàng đợi ChatGPT. Anh có thể yêu cầu ChatGPT xử lý các việc đã duyệt.','mk-note');
  if(j.stage==='processing'&&j.expired)paragraph(item,'Phiên xử lý hết hạn, có thể nhận lại.');
  item.append(actions);root.append(item)
 }
}
export async function loadMarketingWork(){
 const seq=++loadSeq;$('mkRefresh').disabled=true;msg('mkReportStatus','Đang đọc kho Marketing…');
 try{const response=await api('work');if(seq!==loadSeq)return;work=response;renderReport();renderJobs();onJobs(work.jobs||[])}catch(e){if(seq!==loadSeq)return;onJobs(null);msg('mkReportStatus',e.message);msg('mkQueueStatus','Chưa xác nhận được hàng đợi.')}finally{if(seq===loadSeq)$('mkRefresh').disabled=false}
}
async function decide(j,action){
 if(jobBatch)return;let note='';
 if(action==='return'){note=window.prompt('Nhập lý do cần làm lại:')||'';if(!note.trim())return}
 if(action==='cancel'&&!window.confirm('Hủy yêu cầu này trong Office?'))return;
 jobBatch=true;try{
  const {job}=await api('decision',{id:j.id,action,note,revision:j.revision});
  if(job?.id!==j.id||job.stage!==({approve:'queued',cancel:'cancelled',return:'draft',accept:'accepted'})[action]||job.revision!==j.revision+1)throw Error('Chưa xác nhận được trạng thái mới.');
  $('mkJobFilter').value='';msg('mkJobStatus',stages[job.stage]+' · '+job.id);await loadMarketingWork()
 }
 catch(e){msg('mkJobStatus',e.message);await loadMarketingWork()}finally{jobBatch=false}
}
export function marketingChannel(channel){if(names[channel]){$('mkJobChannel').value=channel;plan();$('mkJobTitle').scrollIntoView({behavior:'smooth',block:'center'});$('mkJobTitle').focus();}}
export function initMarketing(callback){if(typeof callback==='function')onJobs=callback;
 document.querySelectorAll('[data-mk-read]').forEach(b=>b.onclick=()=>live(b.dataset.mkRead,'read',b));document.querySelectorAll('[data-mk-audit]').forEach(b=>b.onclick=()=>live(b.dataset.mkAudit,'audit',b));
 $('mkCopyPrompt').onclick=async()=>{try{await navigator.clipboard.writeText('Hãy dùng Arden AI Office đọc get_marketing_queue, nhận từng công việc đã duyệt bằng claim_marketing_job, sử dụng đúng kênh, yêu cầu và phân công. Đọc dữ liệu thật qua WPVibe hoặc Upload-Post khi cần; không bịa điểm Rank Math, GSC hoặc số liệu. Soạn sản phẩm hoàn chỉnh bằng tiếng Việt, kiểm tra chất lượng, lưu qua complete_marketing_job đúng revision và đọc lại trạng thái chờ duyệt. Không sửa hoặc xuất bản trên WordPress, TikTok hay gửi email.');msg('mkJobStatus','Đã sao chép nội dung; dán vào ChatGPT để xử lý hàng đợi.')}catch{msg('mkJobStatus','Không sao chép được. Hãy nhắn ChatGPT xử lý hàng đợi Marketing đã duyệt.')}};
 $('mkRefresh').onclick=loadMarketingWork;$('mkContentChannel').onchange=renderContent;$('mkJobFilter').onchange=renderJobs;$('mkJobChannel').onchange=plan;plan();
 $('mkJobForm').onsubmit=async e=>{e.preventDefault();if(jobBatch)return;jobBatch=true;const form=e.currentTarget,submit=form.querySelector('[type=submit]');submit.disabled=true;
 const input={channel:$('mkJobChannel').value,title:$('mkJobTitle').value.trim(),instructions:$('mkJobInstructions').value.trim(),dueDate:$('mkJobDue').value||null};
 const fingerprint=JSON.stringify(input);
 try{
  if(!jobRequestPending||jobRequestPending.fingerprint!==fingerprint)jobRequestPending={fingerprint,id:jobId(true)};
  const {job}=await api('job',{id:jobRequestPending.id,...input});
  if(job?.id!==jobRequestPending.id||Object.entries(input).some(([k,v])=>job[k]!==v)||!Object.hasOwn(stages,job.stage))throw Error('Chưa xác minh được nhiệm vụ Marketing.');
  jobRequestPending=null;$('mkJobFilter').value='';
  msg('mkJobStatus','Đã lưu · '+stages[job.stage]+' · '+job.id);form.reset();plan();await loadMarketingWork()
 }
 catch(err){msg('mkJobStatus',err.message+' Có thể thử lại với cùng nội dung.')}finally{jobBatch=false;submit.disabled=false}
 };
}
