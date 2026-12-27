// Fixed, read-only business adapters. No external mutations, no connector response cache.
const CRM_ID='SAMPLE_CRM_SHEET_ID';
const CRM_TAB='Khách hàng', CRM_RANGE='A1:Z201';
const CRM_GMAIL='office@example.invalid', CRM_GMAIL_LINK='SAMPLE_GMAIL_LINK';
const GMAIL_CONNECTOR='SAMPLE_GMAIL_CONNECTOR';
const CLAY_CONNECTOR='SAMPLE_CLAY_CONNECTOR';
const crmText=(v,max=200)=>String(v??'').trim().slice(0,max);
const crmEmail=v=>{const s=crmText(v,254);return /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(s)?s:''};
const crmURL=v=>{try{const x=new URL(crmText(v,1500));return ['http:','https:'].includes(x.protocol)&&!x.username&&!x.password?x.href:''}catch{return ''}};
function crmError(message,status='upstream_error'){return Object.assign(new Error(message),{status})}
async function crmCall(binding,id,tool,args){
 if(!binding?.invoke)throw crmError('Kết nối chưa khả dụng trong phiên này.','binding_unavailable');
 try{return unpackResult(await binding.invoke(id,tool,args));}
 catch(e){throw crmError(e.status==='reauthentication_required'?'Cần kết nối tài khoản và cấp quyền chỉ đọc.':'Connector chưa trả dữ liệu xác nhận. Vui lòng kiểm tra kết nối hoặc thử lại.',e.status||'upstream_error')}
}
async function readCRM(binding){
 const meta=await crmCall(binding,DRIVE_CONNECTOR,'get_spreadsheet_metadata',{spreadsheet_id:CRM_ID});
 if(!meta.sheets?.some(s=>s.properties?.title===CRM_TAB))throw crmError('Không thấy tab Khách hàng đã xác minh.','schema_changed');
 const raw=await crmCall(binding,DRIVE_CONNECTOR,'get_spreadsheet_ranges',{spreadsheet_id:CRM_ID,ranges:[{sheet_name:CRM_TAB,range:CRM_RANGE}],value_render_option:'FORMATTED_VALUE'});
 const values=raw.valueRanges?.[0]?.values;
 const cols={0:'Doanh nghiệp',1:'Khu vực',2:'Website',3:'Tên miền',5:'Ngành',7:'Email công khai',8:'Điện thoại công khai',10:'Nguồn email',13:'Ưu tiên sơ bộ',14:'Trạng thái',16:'Xác minh'};
 if(!Array.isArray(values)||!Object.entries(cols).every(([i,h])=>norm(values[0]?.[i])===norm(h)))throw crmError('Cột CRM đã đổi, cần xác minh lại.','schema_changed');
 const leads=values.slice(1,201).map((r,i)=>({row:i+2,name:crmText(r[0]),area:crmText(r[1]),website:crmURL(r[2]),domain:crmText(r[3]),industry:crmText(r[5]),email:crmEmail(r[7]),phone:crmText(r[8],90),contact:crmURL(r[9]),emailSource:crmURL(r[10]),priority:crmText(r[13]),status:crmText(r[14]),verification:crmText(r[16],300)})).filter(r=>r.name);
 return {name:meta.properties?.title||'CRM Arden',range:CRM_TAB+'!'+CRM_RANGE,url:'https://docs.google.com/spreadsheets/d/'+CRM_ID+'/edit',readAt:new Date().toISOString(),bounded:values.length>=201,leads,metrics:{total:leads.length,high:leads.filter(r=>norm(r.priority)==='cao').length,email:leads.filter(r=>r.email).length,phone:leads.filter(r=>r.phone).length,uncontacted:leads.filter(r=>norm(r.status)==='chua lien he').length}};
}
async function readGmailCRM(binding){
 const profile=await crmCall(binding,GMAIL_CONNECTOR,'get_profile',{link_id:CRM_GMAIL_LINK});
 if(String(profile.email||'').toLowerCase()!==CRM_GMAIL)throw crmError('Tài khoản Gmail không khớp hộp thư Arden. Đã ngừng đọc.','account_mismatch');
 const result={email:CRM_GMAIL,readAt:new Date().toISOString(),draftCount:null,hasMore:false,unavailable:0};
 try{const d=await crmCall(binding,GMAIL_CONNECTOR,'list_drafts',{link_id:CRM_GMAIL_LINK,max_results:25});
 if(!Array.isArray(d.drafts))throw crmError('Không nhận được danh sách nháp.');
 result.draftCount=d.drafts.length;result.hasMore=Boolean(d.next_page_token);result.unavailable=Number(d.unavailable_draft_count)||0;
 }catch(e){result.draftError=e.status==='reauthentication_required'?'Cần cấp quyền đọc bản nháp.':'Chưa xác nhận được số bản nháp.'}
 return result;
}
async function readClayCRM(binding){
 const query='select from companies where industry in ("Apparel and Fashion", "Retail Apparel and Fashion") and locations.any(city = "Ho Chi Minh City")';
 const search=await crmCall(binding,CLAY_CONNECTOR,'search_companies',{dslQuery:query,intent:'Tìm doanh nghiệp thời trang có địa bàn TP.HCM để chủ xưởng sàng lọc.'});
 if(typeof search.taskId!=='string'||!/^mcp-task[-_]/.test(search.taskId))throw crmError('Chưa xác nhận tác vụ tìm kiếm Clay.');
 const check=await crmCall(binding,CLAY_CONNECTOR,'get_task_context',{taskId:search.taskId,page:1});
 if(!check.companies||typeof check.companies!=='object'||check.taskId!==search.taskId)throw crmError('Chưa có kết quả doanh nghiệp được xác nhận.');
 const all=Object.values(check.companies).slice(0,100);
 const companies=all.filter(c=>norm(c.country)==='vietnam'&&/ho chi minh|hcm|saigon|sai gon/.test(norm(c.locality))).map(c=>({name:crmText(c.name),domain:crmText(c.domain),website:crmURL(c.website),industry:crmText(c.industry),area:crmText(c.locality)})).filter(c=>c.name);
 return {companies,scanned:all.length,hasMore:Boolean(check.hasMore),readAt:new Date().toISOString()};
}
async function handleCRM(request,url,binding){
 if(request.method!=='POST')return json({status:'invalid_request',error:'Chỉ hỗ trợ POST.'},405);
 if(request.headers.get('origin')!==url.origin)return json({status:'invalid_request',error:'Nguồn yêu cầu không hợp lệ.'},403);
 if(!request.headers.get('oai-authenticated-user-id'))return json({status:'reauthentication_required',error:'Đăng nhập để truy cập CRM.'},401);
 let b;try{const body=await request.text();if(body.length>3000)throw Error();b=JSON.parse(body);}catch{return json({status:'invalid_request',error:'Yêu cầu không hợp lệ.'},400)}
 if(!b||Object.keys(b).length!==1||!['leads','gmail','prospect'].includes(b.action))return json({status:'invalid_request',error:'Chỉ hỗ trợ các tác vụ đọc đã định nghĩa.'},400);
 try{const data=await (b.action==='leads'?readCRM(binding):b.action==='gmail'?readGmailCRM(binding):readClayCRM(binding));return json({status:'success',data});}
 catch(e){return json({status:e.status||'upstream_error',error:e.message||'Chưa nhận được kết quả xác nhận.'},e.status==='reauthentication_required'?401:503)}
}
