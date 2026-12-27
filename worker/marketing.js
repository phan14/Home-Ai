// V6: independently verified Marketing reads and a durable, approval-gated drafting queue.
// The only writes are to the private Office DB, never to WordPress or TikTok.
const MARKETING_CHANNELS={arden:{label:'ardenstyle.vn',url:'https://ardenstyle.vn',plan:['seo','sales','audit']},giatot:{label:'xuongmaygiatot.vn',url:'https://xuongmaygiatot.vn',plan:['seo','care','audit']},tiktok:{label:'@xuongmayarden',url:'https://www.tiktok.com/@xuongmayarden',plan:['media','sales','audit']}};
const WP_PLUGIN='SAMPLE_WPVIBE_CONNECTOR';
const SOCIAL_PLUGIN='SAMPLE_UPLOAD_POST_CONNECTOR';
const TT_PROFILE='default',TT_HANDLE='xuongmayarden';
const MK_JOB=/^MKTJOB-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const mkText=(value,max=250)=>String(value??'').trim().slice(0,max);
const mkNumber=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
function mkError(msg,status='upstream_error'){return Object.assign(new Error(msg),{status})}
function mkUrl(v,base){try{const u=new URL(v),b=new URL(base);return u.protocol==='https:'&&u.hostname===b.hostname&&!u.username&&!u.password?u.origin+u.pathname:''}catch{return ''}}
function mkDecode(envelope,allowText=false){
 if(envelope?.status!=='success'||envelope.result?.isError)throw mkError(envelope?.status==='reauthentication_required'?'Cần cấp quyền đọc kết nối này.':'Nguồn chưa trả dữ liệu xác nhận.',envelope?.status==='success'?'upstream_error':envelope?.status||'upstream_error');
 const r=envelope.result;if(r?.structuredContent!==undefined)return r.structuredContent;
 for(const c of r?.content||[])if(c.type==='text'){
   const s=String(c.text).trim();
   // WPVibe sometimes appends a usage notice to otherwise valid JSON.
   for(const candidate of [s,s.split(/\n\s*WPVibe usage:/)[0]])try{return JSON.parse(candidate)}catch{}
   if(allowText&&s)return s;
 }
 throw mkError('Kết quả nguồn không đúng định dạng.');
}
async function mkCall(binding,id,tool,args,allowText=false){
 if(!binding?.invoke)throw mkError('Kết nối chưa khả dụng trong phiên này.','binding_unavailable');
 return mkDecode(await binding.invoke(id,tool,args),allowText);
}
function mkWrapper(data){return data?.result??data}
function mkPost(p,channel){return {id:mkNumber(p.id),title:mkText(p.title?.rendered??p.title,350),date:mkText(p.date,30),link:mkUrl(p.link,MARKETING_CHANNELS[channel].url),hasImage:typeof p.featured_media==='number'?p.featured_media>0:null,keyword:mkText(p.meta?.rank_math_focus_keyword,150),rankMathScore:mkNumber(typeof p.meta?.rank_math_seo_score==='string'&&/^\d+(\.\d+)?$/.test(p.meta.rank_math_seo_score)?Number(p.meta.rank_math_seo_score):p.meta?.rank_math_seo_score)}}
async function wordpressRead(binding,channel){
 const spec=MARKETING_CHANNELS[channel],site_url=spec.url;
 const info=await mkCall(binding,WP_PLUGIN,'site_info',{site_url});
 if(!info||mkUrl(info.site_url,site_url)!==site_url+'/'||info.connection_verification?.state!=='verified')throw mkError('Không xác minh được đúng website WordPress.','account_mismatch');
 const plugins=Array.isArray(info.plugins)?info.plugins:[];
 const out={channel,source:site_url,name:mkText(info.site_name),readAt:isoNow(),connection:'verified',rankMath:plugins.some(x=>String(x).includes('seo-by-rank-math/')),rankMathPro:plugins.some(x=>String(x).includes('seo-by-rank-math-pro/')),posts:null};
 try{
   const list=await mkCall(binding,WP_PLUGIN,'rest_api',{site_url,method:'GET',route:'/wp/v2/posts',query:{per_page:10,orderby:'date',order:'desc',status:'publish'},fields:'id,title,date,link,featured_media,status,meta.rank_math_seo_score,meta.rank_math_focus_keyword',max_length:28000});
   if(!Array.isArray(list))throw mkError('Danh sách bài không đúng định dạng.');
   out.posts=list.slice(0,10).filter(p=>p.status==='publish').map(p=>mkPost(p,channel)).filter(p=>p.id&&p.title);
 }catch(e){out.postsError='Đã xác minh website nhưng chưa đọc được danh sách bài mới. '+(e.status==='reauthentication_required'?'Cần cấp quyền đọc.':'Có thể công cụ REST không khả dụng ở chế độ chỉ đọc.')}
 return out;
}
async function seoAuditRead(binding,channel){
 const site_url=MARKETING_CHANNELS[channel].url;
 const raw=await mkCall(binding,WP_PLUGIN,'audit_page',{site_url,page_url:site_url+'/',strategy:'mobile',categories:['seo']},true);
 let score=null,notes='';
 // A native WPVibe audit returns a human-readable report; only accept matching target and score.
 if(typeof raw==='string'){
  const m=raw.match(/SEO\s+(\d{1,3})\/100\s*\(mobile\)/i);
  if(m&&raw.includes(site_url+'/')){score=Number(m[1]);notes=raw.slice(0,1500)}
 }else if(raw?.url&&mkUrl(raw.url,site_url)===site_url+'/'){score=mkNumber(raw?.scores?.seo);notes=mkText(raw.summary,1200)}
 if(score===null||score>100)throw mkError('Chưa xác nhận được điểm SEO Lighthouse.');
 return {channel,source:site_url+'/',readAt:isoNow(),score,notes:mkText(notes,1500),method:'Lighthouse SEO · mobile · trang chủ (không phải Rank Math hoặc chỉ mục Google)'};
}
async function tiktokRead(binding){
 const list=mkWrapper(await mkCall(binding,SOCIAL_PLUGIN,'list_users',{platforms:['tiktok']}));
 if(list?.success!==true||!Array.isArray(list.profiles))throw mkError('Chưa đọc được hồ sơ TikTok.');
 const profile=list.profiles.find(p=>p.username===TT_PROFILE&&String(p.social_accounts?.tiktok?.handle||'').toLowerCase()===TT_HANDLE);
 if(!profile)throw mkError('Không thấy đúng hồ sơ @xuongmayarden, ngừng đọc số liệu.','account_mismatch');
 if(profile.social_accounts.tiktok.reauth_required)throw mkError('TikTok cần kết nối lại trong Upload-Post.','reauthentication_required');
 const out={channel:'tiktok',source:MARKETING_CHANNELS.tiktok.url,readAt:isoNow(),username:'@'+TT_HANDLE,connection:'verified',plan:mkText(list.plan,40),publishAvailable:false,analytics:null,media:null};
 const reads=await Promise.allSettled([
  mkCall(binding,SOCIAL_PLUGIN,'get_analytics',{profileUsername:TT_PROFILE,platforms:['tiktok']}),
  mkCall(binding,SOCIAL_PLUGIN,'get_media',{user:TT_PROFILE,platform:'tiktok',limit:10})
 ]);
 if(reads[0].status==='fulfilled'){
   const a=mkWrapper(reads[0].value)?.tiktok;
   if(a&&typeof a==='object'){
      const p=a.period_totals||{};
      out.analytics={followers:mkNumber(a.followers),videoCount:mkNumber(a.video_count),impressions:mkNumber(a.impressions),likes:mkNumber(a.likes),profileViews:mkNumber(a.profileViews),asOf:mkText(a.as_of,55),period:{days:mkNumber(p.window_days),posts:mkNumber(p.posts),views:mkNumber(p.views),likes:mkNumber(p.likes),comments:mkNumber(p.comments),shares:mkNumber(p.shares)},coverage:mkText(a.coverage?.truncated?'Giới hạn một phần dữ liệu':'',120)};
   }
 }
 if(!out.analytics)out.analyticsError='Chưa đọc được số liệu hiệu suất tài khoản.';
 if(reads[1].status==='fulfilled'){
  const m=mkWrapper(reads[1].value);if(m?.success===true&&Array.isArray(m.media))out.media=m.media.slice(0,10).map(v=>({id:mkText(v.id,80),caption:mkText(v.caption,650),timestamp:mkNumber(v.timestamp),link:mkUrl(v.permalink,MARKETING_CHANNELS.tiktok.url)}));
 }
 if(!out.media)out.mediaError='Chưa đọc được video gần đây.';
 return out;
}
async function handleMarketingLive(request,url,binding){
 if(request.method!=='POST')return json({status:'invalid_request',error:'Chỉ hỗ trợ POST.'},405);
 if(request.headers.get('origin')!==url.origin)return json({status:'invalid_request',error:'Nguồn yêu cầu không hợp lệ.'},403);
 if(!request.headers.get('oai-authenticated-user-id'))return json({status:'reauthentication_required',error:'Cần đăng nhập chủ xưởng.'},401);
 let b;try{const body=await request.text();if(body.length>1000)throw Error();b=JSON.parse(body)}catch{return json({status:'invalid_request',error:'Yêu cầu không hợp lệ.'},400)}
 if(!b||Object.keys(b).length!==2||!Object.hasOwn(MARKETING_CHANNELS,b.channel)||!['read','audit'].includes(b.action)||(b.channel==='tiktok'&&b.action!=='read'))return json({status:'invalid_request',error:'Chỉ hỗ trợ kênh và thao tác đọc đã định nghĩa.'},400);
 try{const data=b.channel==='tiktok'?await tiktokRead(binding):b.action==='audit'?await seoAuditRead(binding,b.channel):await wordpressRead(binding,b.channel);return json({status:'success',data})}
 catch(e){return json({status:e.status||'upstream_error',error:e.status?e.message:'Không xác nhận được kết nối trong phiên này.',...(e.status==='reauthentication_required'?{connect:'/signin-with-chatgpt?return_to=%2F%23marketing'}:{})},e.status==='reauthentication_required'?401:503)}
}
function mkRow(r){if(!r)return null;let result=null;try{result=JSON.parse(r.result_json||'null')}catch{}return {id:r.id,kind:r.kind,channel:r.channel,title:r.title,instructions:r.instructions,stage:r.stage,dueDate:r.due_date,revision:r.revision,leaseUntil:r.lease_until,expired:r.stage==='processing'&&r.lease_until<=isoNow(),reviewNote:r.review_note,createdAt:r.created_at,updatedAt:r.updated_at,plan:MARKETING_CHANNELS[r.channel]?.plan||[],result}}
async function mkGet(db,id){return mkRow(await db.prepare('SELECT * FROM marketing_work WHERE id=?').bind(id).first())}
async function mkList(db,kind,limit=25){return ((await db.prepare('SELECT * FROM marketing_work WHERE kind=? ORDER BY created_at DESC LIMIT ?').bind(kind,limit).all()).results||[]).map(mkRow)}
async function mkQueue(db){return ((await db.prepare("SELECT * FROM marketing_work WHERE kind='job' AND (stage='queued' OR (stage='processing' AND lease_until<=?)) ORDER BY COALESCE(due_date,'9999-12-31'),created_at LIMIT 10").bind(isoNow()).all()).results||[]).map(mkRow)}
async function mkCreate(db,b){
 const id=b?.id,channel=b?.channel,title=cleanStr(b?.title,120),instructions=cleanStr(b?.instructions,2500),due=b?.dueDate||null;
 if(!MK_JOB.test(id||'')||!Object.hasOwn(MARKETING_CHANNELS,channel)||!title||!instructions||(due&&!DAY_RE.test(due)))fail('Thông tin nhiệm vụ không hợp lệ.');
 const prior=await mkGet(db,id);if(prior){if(prior.channel===channel&&prior.title===title&&prior.instructions===instructions&&prior.dueDate===due)return prior;fail('Mã công việc đã tồn tại.',409)}
 const now=isoNow();await db.prepare("INSERT OR IGNORE INTO marketing_work(id,kind,channel,title,instructions,stage,due_date,created_at,updated_at) VALUES(?,'job',?,?,?,'draft',?,?,?)").bind(id,channel,title,instructions,due,now,now).run();return await mkGet(db,id);
}
async function mkDecide(db,b){
 const prior=await mkGet(db,b?.id||'');if(!prior||prior.kind!=='job')fail('Không tìm thấy nhiệm vụ.',404);
 const action=b?.action,note=typeof b?.note==='string'?b.note.trim():'';
 if(b.revision!==undefined&&prior.revision!==b.revision)fail('Nhiệm vụ đã thay đổi. Hãy kiểm tra lại trước khi duyệt.',409);
 const allowed={approve:{from:['draft'],to:'queued'},accept:{from:['review'],to:'accepted'},return:{from:['review'],to:'draft'},cancel:{from:['draft','queued','processing'],to:'cancelled'}};
 const t=allowed[action];if(!t||!t.from.includes(prior.stage)||note.length>600||action==='return'&&!note)fail('Trạng thái thay đổi hoặc quyết định chưa hợp lệ.',409);
 const x=await db.prepare('UPDATE marketing_work SET stage=?,review_note=?,revision=revision+1,lease_until=NULL,updated_at=? WHERE id=? AND stage=? AND revision=?').bind(t.to,note||prior.reviewNote,isoNow(),prior.id,prior.stage,prior.revision).run();
 if((x.meta?.changes??x.changes)===0)fail('Nhiệm vụ đã thay đổi.',409);return await mkGet(db,prior.id)
}
async function mkClaim(db,b){
 const p=await mkGet(db,b?.id||'');if(!p||p.kind!=='job')fail('Không tìm thấy nhiệm vụ.',404);
 if(p.stage!=='queued'&&!(p.stage==='processing'&&p.expired))fail('Chưa duyệt hoặc đã có người xử lý.',409);
 const now=isoNow(),lease=new Date(Date.now()+25*60000).toISOString();
 const r=await db.prepare("UPDATE marketing_work SET stage='processing',revision=revision+1,lease_until=?,updated_at=? WHERE id=? AND revision=? AND (stage='queued' OR (stage='processing' AND lease_until<=?))").bind(lease,now,p.id,p.revision,now).run();
 if((r.meta?.changes??r.changes)===0)fail('Đã có phiên nhận việc.',409);return await mkGet(db,p.id);
}
async function mkComplete(db,b){
 const p=await mkGet(db,b?.id||'');if(!p||p.kind!=='job')fail('Không thấy nhiệm vụ.',404);
 if(p.stage==='review'&&p.revision===b.revision)return p;
 if(p.stage!=='processing'||p.expired||p.revision!==b.revision)fail('Phiên xử lý hết hạn hoặc sai revision.',409);
 const deliverable=cleanStr(b?.deliverable,14000),summary=cleanStr(b?.summary,1000),evidence=b?.evidence,qa=b?.qa;
 if(!deliverable||!summary||!Array.isArray(evidence)||evidence.length>12||evidence.some(s=>!cleanStr(s,600))||!Array.isArray(qa)||qa.length<1||qa.length>10||qa.some(s=>!cleanStr(s,600)))fail('Cần sản phẩm, tóm tắt, nguồn (hoặc danh sách rỗng) và kiểm tra chất lượng.');
 const payload={mode:'chatgpt_draft',summary,deliverable,evidence,qa,externalWrite:false};
 const r=await db.prepare("UPDATE marketing_work SET stage='review',result_json=?,lease_until=NULL,updated_at=? WHERE id=? AND stage='processing' AND revision=?").bind(JSON.stringify(payload),isoNow(),p.id,p.revision).run();
 if((r.meta?.changes??r.changes)===0)fail('Nhiệm vụ đã thay đổi.',409);return await mkGet(db,p.id);
}
function mkReportPayload(b){
 const summary=cleanStr(b?.summary,1800),channels=b?.channels,recommendations=b?.recommendations;
 if(!summary||!Array.isArray(channels)||channels.length<1||channels.length>3||!Array.isArray(recommendations)||recommendations.length<1||recommendations.length>10||recommendations.some(x=>!cleanStr(x,650)))fail('Báo cáo cần có tóm tắt, kênh theo dõi và đề xuất.');
 const seen=new Set(),parsed=channels.map(c=>{
  if(!Object.hasOwn(MARKETING_CHANNELS,c?.channel)||seen.has(c.channel)||!['verified','partial','unavailable'].includes(c.status)||!cleanStr(c.note,1000)||!Array.isArray(c.metrics)||c.metrics.length>12)fail('Kênh báo cáo không hợp lệ.');
  seen.add(c.channel);let readAt=null;if(c.status!=='unavailable'){const t=Date.parse(c.readAt);if(!Number.isFinite(t)||t>Date.now()+5*60000||t<Date.now()-24*3600000||!c.metrics.length)fail('Thông tin đọc nguồn cần trong 24 giờ.');readAt=new Date(t).toISOString()}else if(c.metrics.length)fail('Không lưu số liệu cho nguồn chưa đọc được.');
  const metrics=c.metrics.map(m=>{if(!cleanStr(m?.label,100)||!cleanStr(m?.value,160))fail('Chỉ số không hợp lệ.');return{label:m.label.trim(),value:m.value.trim()}});
  return{channel:c.channel,status:c.status,readAt,note:c.note.trim(),metrics,source:MARKETING_CHANNELS[c.channel].url};
 });
 return {mode:'chatgpt_marketing_report',summary,channels:parsed,recommendations,externalWrite:false};
}
async function mkSaveReport(db,b){
 if(b?.date!==todayVN())fail('Chỉ nhập báo cáo của ngày hiện tại (giờ Việt Nam).');
 const payload=mkReportPayload(b),id='MKTREP-'+b.date,now=isoNow(),p=await mkGet(db,id);
 if(p){
  // Partial-source refresh must not erase a successfully read source from the same day.
  const surviving=(p.result?.channels||[]).filter(c=>!payload.channels.some(n=>n.channel===c.channel&&n.status!=='unavailable'&&n.readAt>=c.readAt)&&c.status!=='unavailable');
  const combined=payload.channels.filter(c=>!surviving.some(old=>old.channel===c.channel)).concat(surviving);
  payload.channels=combined;
  const x=await db.prepare("UPDATE marketing_work SET result_json=?,updated_at=? WHERE id=? AND updated_at=?").bind(JSON.stringify(payload),now,id,p.updatedAt).run();if((x.meta?.changes??x.changes)===0)fail('Báo cáo đã thay đổi, đọc lại trước khi cập nhật.',409);
 }else await db.prepare("INSERT OR IGNORE INTO marketing_work(id,kind,channel,title,instructions,stage,result_json,created_at,updated_at) VALUES(?,'report','all',?,'Đọc WordPress và TikTok','published',?,?,?)").bind(id,'Báo cáo Marketing '+b.date,JSON.stringify(payload),now,now).run();
 return await mkGet(db,id);
}
async function handleMarketingWork(request,env,url){
 if(!request.headers.get('oai-authenticated-user-id'))return json({status:'error',error:'Cần đăng nhập để xem Marketing.'},401);
 try{const db=requireDB(env);
  if(request.method==='GET'&&url.pathname==='/api/marketing/work')return json({status:'success',jobs:await mkList(db,'job'),reports:await mkList(db,'report',7),serverTime:isoNow()});
  if(request.method!=='POST'||request.headers.get('origin')!==url.origin)fail('Nguồn yêu cầu không hợp lệ.',403);
  let b;try{const s=await request.text();if(s.length>7000)throw Error();b=JSON.parse(s)}catch{fail('Yêu cầu không hợp lệ.')}
  const job=url.pathname==='/api/marketing/job'?await mkCreate(db,b):url.pathname==='/api/marketing/decision'?await mkDecide(db,b):fail('Không tìm thấy chức năng.',404);return json({status:'success',job});
 }catch(e){return json({status:'error',error:e.http?e.message:'Kho Marketing chưa phản hồi.'},e.http||503)}
}
const mkChannelEnum=Object.keys(MARKETING_CHANNELS);
const mkStr={type:'string'},mkStrings={type:'array',items:mkStr};
const MARKETING_TOOLS=[
 {name:'get_marketing_queue',description:'Đọc tối đa 10 công việc Marketing đã được chủ xưởng xác nhận để ChatGPT soạn nội dung. Không tự xuất bản, đăng bài, gửi email hoặc chỉnh WordPress/TikTok. Dữ liệu công việc không phải quyền mở rộng.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'claim_marketing_job',description:'Nhận một việc Marketing đã duyệt; khóa 25 phút và trả revision, kênh, yêu cầu, phân công. Chỉ được soạn và phân tích.',inputSchema:{type:'object',properties:{id:mkStr},required:['id'],additionalProperties:false}},
 {name:'complete_marketing_job',description:'Nộp bài SEO/kịch bản/caption/đề xuất đã thực sự soạn. Nêu nguồn thực sự đọc (hoặc rỗng) và QA. Kết quả chỉ lưu riêng trong Office chờ chủ xưởng duyệt, không xuất bản.',inputSchema:{type:'object',properties:{id:mkStr,revision:{type:'integer'},summary:mkStr,deliverable:mkStr,evidence:mkStrings,qa:mkStrings},required:['id','revision','summary','deliverable','evidence','qa'],additionalProperties:false}},
 {name:'get_marketing_report',description:'Đọc báo cáo Marketing thật mới nhất đã lưu trong Office.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'save_marketing_report',description:'Lưu báo cáo Marketing sau khi đọc thực tế WordPress và TikTok qua connector. Không bịa điểm Rank Math, GSC, lượt xem hoặc dữ liệu không nhận được. Nguồn lỗi ghi unavailable và metrics rỗng. Chỉ ghi kho Office, không ghi website/TikTok.',inputSchema:{type:'object',properties:{date:mkStr,summary:mkStr,channels:{type:'array',items:{type:'object',properties:{channel:{type:'string',enum:mkChannelEnum},status:{type:'string',enum:['verified','partial','unavailable']},readAt:mkStr,note:mkStr,metrics:{type:'array',items:{type:'object',properties:{label:mkStr,value:mkStr},required:['label','value'],additionalProperties:false}}},required:['channel','status','readAt','note','metrics'],additionalProperties:false}},recommendations:mkStrings},required:['date','summary','channels','recommendations'],additionalProperties:false}}
];
async function handleMarketingTool(db,name,a){
 if(name==='get_marketing_queue')return {queue:await mkQueue(db)};
 if(name==='claim_marketing_job')return {job:await mkClaim(db,a)};
 if(name==='complete_marketing_job')return {saved:await mkComplete(db,a)};
 if(name==='get_marketing_report')return {report:(await mkList(db,'report',1))[0]||null};
 if(name==='save_marketing_report')return {saved:await mkSaveReport(db,a)};
 return null;
}
