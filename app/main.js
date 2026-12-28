import {initAssignment,taskFeed,taskKey} from '/assignment.js?v=30.1';
import {erpTitle,jobId} from '/staff-commands.js?v=30.1';
import {initWorkshop,loadWorkshop} from '/workshop.js?v=30';
import {initCockpit,loadCockpit} from '/cockpit.js?v=30';
import {createConversations} from '/conversation.js?v=30.1';
import {initControl,loadControl} from '/control.js?v=21';
import {initMeet,loadMeet,targetMeeting} from '/meetings.js?v=30';
import {initDispatch,loadDispatch} from '/dispatch.js?v=12';
import {initHR,loadHR} from '/workforce.js?v=11';
import {initWatch,loadWatch} from '/watch.js?v=11';
import {initLedger,loadLedger,targetLedger} from '/ledger.js?v=30';
import {initOperations,loadOperations} from '/operations.js?v=14';
import {initExecutive,loadExecutive} from '/executive.js?v=14';
import {createOffice,rooms,desks,portrait} from '/office.js?v=30';
import {initCRM} from '/crm.js?v=20';
import {initMarketing,loadMarketingWork,marketingChannel} from '/marketing.js?v=30.1';
const $=(s)=>document.querySelector(s), $$=(s)=>[...document.querySelectorAll(s)];
const icons={talk:'<path d="M4 4h16v13H9l-5 4zM8 9h8M8 13h5"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 list:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
 users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 10a4 4 0 0 0 0-8M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
 activity:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',plug:'<path d="M12 22v-5M9 7V2m6 5V2m-9 5h12v3a6 6 0 0 1-12 0z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',check:'<path d="m5 12 4 4L19 6"/>',reset:'<path d="M3 12a9 9 0 1 0 3-7m-3-2v6h6"/>',
 expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',mouse:'<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>',right:'<path d="m9 18 6-6-6-6"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 download:'<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>',shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m9 12 2 2 4-4"/>',play:'<path d="m8 5 12 7-12 7Z"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>',target:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',brief:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18m-11-1h4v3h-4Z"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18 13 13 0 0 1 0-18Z"/>',video:'<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',factory:'<path d="M3 21V10l6 3V8l6 3V3h4l2 18ZM7 17h2m3 0h2m3 0h2"/>',calculator:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h1m6 0h1m-8 4h1m6 0h1m-8 4h1m6 0h1"/>',code:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',file:'<path d="M6 3h8l4 4v14H6zM14 3v5h5M9 12h6m-6 4h6"/>',alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.01"/>'
};const icon=n=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+(icons[n]||icons.file)+'</svg>';for(let e of $$('[data-icon]'))e.innerHTML=icon(e.dataset.icon);
const AGENTS=[
 {id:'director',name:'Giám đốc AI',short:'Giám đốc',initials:'GD',dept:'Điều hành & chiến lược',icon:'brief',color:'#37685f',desc:'Điều phối đội ngũ, phân công nhiệm vụ và tổng hợp kết quả cho chủ doanh nghiệp.',skills:['Điều phối','Lập kế hoạch','Báo cáo'],examples:'Phân chia yêu cầu thành các đầu việc, phân công phòng ban và xác định bước kiểm tra cuối.'},
 {id:'sales',name:'AI Kinh doanh',short:'Kinh doanh',initials:'KD',dept:'CRM & phát triển khách hàng',icon:'users',color:'#58877c',desc:'Tìm kiếm khách hàng phù hợp, chuẩn bị email chào hàng và phát triển CRM Arden.',skills:['CRM','Khách hàng tiềm năng','Email'],examples:'Xác định nhóm khách hàng, chuẩn bị mẫu tiếp cận và cột thông tin CRM. Chưa có liên hệ đã được xác minh.'},
 {id:'seo',name:'AI Marketing & SEO',short:'Marketing',initials:'SEO',dept:'Website & nội dung',icon:'globe',color:'#8a7564',desc:'Lên kế hoạch SEO, viết nội dung website và đề xuất chủ đề phù hợp cho hai thương hiệu.',skills:['SEO','WordPress','Từ khóa'],examples:'Phân nhóm từ khóa, lập dàn ý và lịch nội dung riêng cho từng website. Kiểm tra trùng lặp từ khóa trước khi đăng.'},
 {id:'media',name:'AI Truyền thông',short:'Truyền thông',initials:'TT',dept:'TikTok & sản phẩm',icon:'video',color:'#58738e',desc:'Lên ý tưởng video ngắn, xây dựng kịch bản sản phẩm cụ thể và kế hoạch truyền thông.',skills:['TikTok','Kịch bản','Nội dung'],examples:'Đề xuất hook, cảnh quay sản phẩm thật, lời thoại và CTA. Không đăng video khi chưa được duyệt.'},
 {id:'production',name:'AI Sản xuất',short:'Sản xuất',initials:'SX',dept:'Xưởng & tiến độ',icon:'factory',color:'#527a73',desc:'Lập kế hoạch may, theo dõi giao hàng và phối hợp xử lý các đơn gần đến hạn.',skills:['Tiến độ','Đơn hàng','Kanban'],examples:'Chuẩn bị danh sách cần lấy: mã đơn, ngày giao, kế hoạch cắt/may, số lượng thực tế và mức độ ưu tiên.'},
 {id:'accounting',name:'AI Kế toán',short:'Kế toán',initials:'KT',dept:'Tài chính & công nợ',icon:'calculator',color:'#8a795f',desc:'Rà soát tiền cọc, thanh toán, doanh thu, công nợ và dữ liệu VAT theo quy trình xưởng.',skills:['Công nợ','Tiền cọc','VAT'],examples:'Rà các trường: số lượng giao thực tế, giá unit, tiền cọc và khoản đã thu; chỉ tính khi có chứng từ và dữ liệu.'},
 {id:'engineering',name:'AI Kỹ thuật',short:'Kỹ thuật',initials:'IT',dept:'ERP & công cụ',icon:'code',color:'#536c8c',desc:'Phân tích lỗi ERP, lên kế hoạch nâng cấp Google Apps Script và đề xuất ca kiểm thử.',skills:['Apps Script','Google Sheets','Kiểm thử'],examples:'Xác định lỗi, ghi lại ca tái hiện, đề xuất sửa trên bản sao và kiểm tra hồi quy trước khi triển khai.'},
 {id:'quality',name:'AI Kiểm soát',short:'Kiểm soát',initials:'KS',dept:'Kiểm soát chất lượng',icon:'shield',color:'#6d847c',desc:'Rà soát kết quả, phát hiện rủi ro và bảo đảm các tác vụ nhạy cảm cần phê duyệt.',skills:['Kiểm tra chéo','Rủi ro','Phê duyệt'],examples:'Đối chiếu yêu cầu, nguồn dữ liệu, tiêu chí nghiệm thu và liệt kê những điểm cần người quản lý xác nhận.'}  ,{id:'orders',name:'AI Quản lý đơn hàng',short:'Đơn hàng',initials:'DH',dept:'Tiếp nhận & hồ sơ đơn',icon:'list',color:'#347d78',desc:'Đối chiếu mã đơn, số lượng, yêu cầu mẫu và tình trạng hồ sơ.',skills:['Đơn hàng','Mã đơn','Hồ sơ'],examples:'Kiểm tra mã đơn, số lượng đặt và trạng thái hiện tại.'}
 ,{id:'quotation',name:'AI Báo giá & giá thành',short:'Báo giá',initials:'BG',dept:'Định mức & lợi nhuận',icon:'calculator',color:'#a0784f',desc:'Rà soát chi phí may, vải, phụ liệu, giá thành và biên lợi nhuận từng đơn.',skills:['Báo giá','Chi phí','Lợi nhuận'],examples:'Đọc các bản ghi chi phí và làm rõ phần chưa có dữ liệu.'}
 ,{id:'materials',name:'AI Kho & vật tư',short:'Kho vật tư',initials:'KV',dept:'Nguyên liệu & tồn kho',icon:'factory',color:'#657e62',desc:'Theo dõi vải nhận, tồn kho, phụ liệu và số lượng hàng chờ sửa.',skills:['Nhận vải','Tồn kho','Vật tư'],examples:'Tổng hợp lượng vải theo đơn vị, không gộp kg và mét.'}
 ,{id:'logistics',name:'AI Điều phối giao hàng',short:'Giao hàng',initials:'GH',dept:'Lịch giao & đối chiếu',icon:'clock',color:'#537b98',desc:'Kiểm tra hạn giao, số lượng thực giao và chênh lệch so với số đặt.',skills:['Hạn giao','Phiếu giao','Giao thiếu/dư'],examples:'Đối chiếu số giao thực tế và báo những dòng cần kiểm tra.'}
 ,{id:'vat',name:'AI Chứng từ & VAT',short:'VAT',initials:'VAT',dept:'Hóa đơn & chứng từ',icon:'file',color:'#8c7656',desc:'Rà trạng thái xuất hóa đơn, đợt VAT và dữ liệu đủ điều kiện theo ERP.',skills:['VAT','Chứng từ','Đợt gộp'],examples:'Kiểm tra trạng thái AH, không tự phát hành hóa đơn.'}
 ,{id:'care',name:'AI Chăm sóc khách hàng',short:'CSKH',initials:'CS',dept:'Chăm sóc & tái đặt hàng',icon:'users',color:'#7d658b',desc:'Tổng hợp lịch sử đơn hàng theo mã khách và đề xuất chăm sóc.',skills:['Khách hàng','Lịch sử','Nhắc việc'],examples:'Lập danh sách chăm sóc khách dựa trên lịch sử đã xác minh.'}
 ,{id:'audit',name:'AI Đối soát & kiểm toán',short:'Đối soát',initials:'DS',dept:'An toàn tài chính & dữ liệu',icon:'shield',color:'#607c86',desc:'Tìm dòng bất thường, công nợ âm hoặc thiếu, kiểm tra phiếu thu.',skills:['Đối soát','Kiểm tra dữ liệu','Kiểm soát'],examples:'Đánh dấu bất thường, không tự sửa bảng tính.'}
 ,{id:'analytics',name:'AI Báo cáo quản trị',short:'Báo cáo',initials:'BC',dept:'KPI & phân tích vận hành',icon:'activity',color:'#486d7e',desc:'Tổng hợp số liệu sản xuất, doanh thu, công nợ và tiến độ cho chủ xưởng.',skills:['KPI','Dashboard','Báo cáo'],examples:'Tổng hợp chỉ tiêu từ nguồn có xác nhận và ghi rõ phạm vi.'}
 ,{id:'hr',name:'AI Nhân sự & tiền công',short:'Nhân sự',initials:'NS',dept:'Chấm công · Chuyền may · Tiền công',icon:'users',color:'#8c7163',desc:'Đọc tổng hợp V11 đã duyệt, kiểm tra phút ca và phân bổ đơn hàng. Không ra quyết định nhân sự, không tự trả lương.',skills:['Chấm công','Năng suất','Tiền công'],examples:'Đối chiếu phút đã duyệt và tiền công nội bộ từng mã đơn; không suy diễn năng suất cá nhân.'}
];
const amap=Object.fromEntries(AGENTS.map(a=>[a.id,a]));const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const STORAGE='arden-ai-office-v2-2026';let tasks=[],logs=[],selected='director',filter='all',page='cockpit',office=null,quality='auto',api={configured:false,connected:false},resultId=null,lastSuccess=false,toastTimer;
try{const d=JSON.parse(localStorage.getItem(STORAGE)||'{}');tasks=Array.isArray(d.tasks)?d.tasks:[];logs=Array.isArray(d.logs)?d.logs:[];lastSuccess=d.lastSuccess===true;}catch{}
const save=()=>{try{localStorage.setItem(STORAGE,JSON.stringify({tasks,logs,lastSuccess}));}catch{toast('Không thể lưu thêm dữ liệu trên thiết bị.')}};
const modeLabel=mode=>mode==='erp'?'ERP thực tế':mode==='real'?'AI thực tế':'Mô phỏng';
let marketingJobs=[];
let roomData=[],controlReviews=[],inRoom=false,spotlight=false,activeRoom='',studioRefresh=0;
let marketingOK=null,officeOK=null,meetingOK=null,controlOK=null;
const planByType={quote:['quotation','production'],cash:['accounting'],lead:['sales','care']};
const topicByType={quote:'Kiểm tra báo giá',lead:'Theo dõi cơ hội',cash:'Dự báo dòng tiền'};
const participantIds=m=>[m.lead,m.peer,m.critic,'director'];
const currentRemoteJobs=()=>[
 ...officeJobs.map(x=>({...x,source:'work'})),
 ...marketingJobs.map(x=>({...x,source:'marketing'})),
 ...roomData.map(r=>({id:r.id,title:'Họp • '+r.code+' · '+r.subject,source:'meet',stage:r.stage,plan:participantIds(r),steps:r.steps,updatedAt:r.updated_at})),
 ...controlReviews.map(r=>({id:r.id,title:topicByType[r.kind],source:'control',stage:r.state,plan:planByType[r.kind],updatedAt:r.updated_at,outdated:r.outdated}))];
const zoneOptions=[{id:'all',title:'Toàn cảnh',color:'#146c61'},...rooms];
const demoRoom={id:'preview',roles:['production','materials','logistics','director'],code:'Xem thử',steps:0};
const availableRooms=()=>roomData.filter(r=>['queued','review','accepted'].includes(r.stage));
const chosenRoom=()=>availableRooms().find(r=>r.id===activeRoom);
function meetingForScene(m){
 return m?{id:m.id,roles:participantIds(m),next:m.available&&!m.drift?m.next?.from:null}:demoRoom;
}
function setRooms(_,reviews){
 controlReviews=reviews;controlOK=true;updateStats();renderDetail();renderAgents();
}
async function refreshRoom(){
 const seq=++studioRefresh;
 async function read(path){
  const r=await fetch(path,{cache:'no-store'});if(!r.ok)throw Error();return r.json();
 }
 const results=await Promise.allSettled([read('/api/meetings'),read('/api/control')]);
 if(seq!==studioRefresh)return;
 const [m,c]=results;
 meetingOK=Array.isArray(m.value?.rooms);controlOK=Array.isArray(c.value?.reviews);
 roomData=meetingOK?m.value.rooms:[];
 controlReviews=controlOK?c.value.reviews:[];
 if(inRoom&&activeRoom!=='preview'){
  if(!chosenRoom()){office?.reset();closeRoom();toast('Hồ sơ họp không còn khả dụng. Đã trở về văn phòng.')}
  else office?.updateMeeting(meetingForScene(chosenRoom()));
 }
 roomPanel();renderSeats();updateStats();renderDetail();renderAgents();
}
function roomPanel(){
 const choices=availableRooms(),r=chosenRoom(),demo=!r;
 $('#roomView').textContent=inRoom?'Rời bàn họp':demo?'Xem thử cuộc họp':'Xem cuộc họp 3D';
 $('#roomCaption').textContent=meetingOK===false?'Không tải được hồ sơ. Chỉ xem thử.':inRoom?(demo?'Xem thử • Không tạo nhiệm vụ':r.code+' · '+flowLabel[r.stage]):meetingOK==null?'Đang tải hồ sơ…':choices.length?choices.length+' cuộc họp đã duyệt':'Chưa có cuộc họp đã duyệt';
 $('#roomFeed').hidden=$('#roomTurns').hidden=!inRoom;
 $('#walkAgain').hidden=inRoom;
 if(!inRoom)return;
 const selection=[...choices.map(m=>({id:m.id,label:m.code+' · '+flowLabel[m.stage]+' · '+m.subject.slice(0,38)})),{id:'preview',label:'Xem thử chỗ ngồi'}];
 $('#roomFeed').innerHTML='<select aria-label="Chọn hồ sơ họp" id="sceneMeeting">'+selection.map(m=>'<option value="'+esc(m.id)+'" '+(m.id===activeRoom?'selected':'')+'>'+esc(m.label)+'</option>').join('')+'</select><button class="button outline" id="readMeeting">'+(demo?'Hộp thư họp':'Xem hồ sơ')+'</button>';
 $('#sceneMeeting').onchange=e=>enterMeeting(e.target.value);
 $('#readMeeting').onclick=()=>{if(!demo)targetMeeting(r.id);navigate('meet')};
 const plan=r?.plan||[],turns=r?.messages.filter(m=>m.round===r.round&&m.kind!=='owner')||[];
 const names=['Đặt câu hỏi','Trả lời','Phản biện','Điều chỉnh','Tổng hợp'];
 const note=demo?'Xem thử vị trí của bốn vai trò. Chọn Tạo cuộc họp để thảo luận theo mã đơn.':r.drift?'Nguồn ERP đã đổi. Cần kiểm tra lại kết luận.':!r.available&&r.stage!=='accepted'?'Chờ ERP hợp lệ.':r.next?'Chờ '+amap[r.next.from]?.short+' trong lượt ChatGPT tiếp theo.':flowLabel[r.stage];
 const expanded=Array.from($$('#roomTurns details'),el=>el.open);
 const prior=$('#roomTurns').dataset.source;
 $('#roomTurns').dataset.source=activeRoom;
 $('#roomTurns').innerHTML='<b>'+esc(demo?'Bàn họp liên phòng ban':r.code+' · '+r.subject)+'</b><p>'+esc(note)+'</p>'+
 (demo?'':'<div class="turnTrack">'+plan.map((a,i)=>'<span class="'+(i<r.steps?'passed':'')+'">'+names[i]+'<small>'+esc(amap[a.from]?.short)+'</small></span>').join('')+'</div>'+
 turns.map(m=>'<details '+(m.kind==='report'?'open':'')+'><summary>'+esc(amap[m.from]?.name)+' · '+names[plan.findIndex(p=>p.kind===m.kind)]+'</summary><p>'+esc(m.text)+'</p></details>').join(''));
 if(prior===activeRoom)$$('#roomTurns details').forEach((el,i)=>{if(i<expanded.length)el.open=expanded[i]});
}
function markZone(id){
 $('#officeZone').value=id;
 for(const el of $$('#roomBar button'))el.setAttribute('aria-pressed',String(el.dataset.zone===id));
 $('#showWider').hidden=!spotlight||inRoom;
 $('#showWider').textContent='Xem cả phòng';
 const r=rooms.find(x=>x.id===id),crumb=$('#zoneCrumb');
 crumb.hidden=!r;
 if(r){
  crumb.style.setProperty('--room',r.color);
  crumb.querySelector('b').textContent=r.title;
  $('#zoneCount').textContent=inRoom?'4 chỗ họp':r.staff.length+' nhân viên';
 }
 $('#stage .stage-hint').innerHTML=icon('mouse')+(r?' Chọn nhân viên · Kéo để xoay':' Chọn phòng · Kéo để xoay · Cuộn để phóng to');
 renderSeats();renderAgents();
}
function closeRoom(){
 inRoom=false;spotlight=false;activeRoom='';roomPanel();markZone('all');
}
function enterMeeting(id){
 if(!office){toast('Chưa tải xong văn phòng 3D.');return}
 const list=availableRooms(),r=id==='preview'?null:list.find(m=>m.id===id)||list[0];
 const scene=meetingForScene(r);
 setView('3d');inRoom=true;activeRoom=scene.id;spotlight=false;
 if(!scene.roles.includes(selected))selected='director';
 office.gather(scene);office.select(selected);
 markZone('board');roomPanel();renderDetail();
 if(!document.fullscreenElement)$('#stage').scrollIntoView({block:'nearest'});
}
function visitZone(id){
 if(inRoom)closeRoom();
 setView('3d');spotlight=false;
 const r=rooms.find(k=>k.id===id);
 if(r&&!r.staff.includes(selected))selected=r.staff[0];
 office?.zone(id);office?.select(selected);markZone(id);renderDetail();
}
function renderSeats(){
 const zone=$('#officeZone').value;
 const ids=inRoom?meetingForScene(chosenRoom()).roles:rooms.find(r=>r.id===zone)?.staff||[];
 $('#seatList').hidden=!ids.length;
 $('#seatList').innerHTML=ids.map(id=>'<button type="button" data-person="'+id+'" aria-pressed="'+(id===selected)+'">'+esc(amap[id]?.short)+'</button>').join('');
}
function selectAgent(id){
 if(!amap[id])return;
 const atTable=inRoom&&meetingForScene(chosenRoom()).roles.includes(id);
 if(inRoom&&!atTable)closeRoom();
 selected=id;spotlight=!atTable;setView('3d');
 office?.focus(id);markZone(atTable?'board':desks[id].room.id);renderDetail();
 if(!document.fullscreenElement&&matchMedia('(max-width:1050px)').matches){
  $('.detail-panel').scrollIntoView({block:'nearest',behavior:'auto'});
 }
}
function initStudio(){
 $('#staffCount').textContent=AGENTS.length;
 $('#roomBar').innerHTML=zoneOptions.map(r=>'<button type="button" data-zone="'+r.id+'" style="--room:'+r.color+'">'+esc(r.title)+'</button>').join('');
 $('#roomBar').onclick=e=>{const b=e.target.closest('[data-zone]');if(b)visitZone(b.dataset.zone)};
 $('#officeZone').innerHTML=zoneOptions.map(r=>'<option value="'+r.id+'">'+esc(r.title)+'</option>').join('');
 $('#officeZone').onchange=e=>visitZone(e.target.value);
 $('#staffPicker').innerHTML=rooms.map(r=>'<optgroup label="'+esc(r.title)+'">'+r.staff.map(id=>'<option value="'+id+'">'+esc(amap[id].name)+'</option>').join('')+'</optgroup>').join('');
 $('#staffPicker').onchange=e=>selectAgent(e.target.value);
 $('#seatList').onclick=e=>{if(e.target.dataset.person)selectAgent(e.target.dataset.person)};
 $('#showWider').onclick=()=>visitZone(desks[selected].room.id);
 $('#backToFloor').onclick=()=>visitZone('all');
 $('#wsStaffChat').onclick=$('#fullTalk').onclick=()=>conversations.open(selected);
 $('#resetCamera').onclick=()=>visitZone('all');
 $('#roomView').onclick=()=>{if(inRoom){visitZone('all');$('#stage').scrollIntoView({block:'nearest'})}else enterMeeting()};
 $('#newMeeting').onclick=()=>{targetMeeting('',selected);navigate('meet')};
 $('#walkAgain').onclick=()=>{visitZone('all');office?.entrance();$('#stage').scrollIntoView({block:'nearest'})};
 $('#walkSkip').onclick=()=>office?.finish();
 $('#fullProfile').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();$('.detail-panel').scrollIntoView({block:'nearest'})};
 $('#fullScreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('#stage').requestFullscreen)await $('#stage').requestFullscreen();else toast('Trình duyệt chưa hỗ trợ toàn màn hình.')}catch{toast('Không thể bật toàn màn hình.')}};
 try{quality=localStorage.getItem('arden-office-quality')==='low'?'low':'auto'}catch{}
 const labelQuality=()=>{$('#qualityToggle').textContent=quality==='low'?'Đồ họa tiết kiệm':'Đồ họa tự động';$('#qualityToggle').setAttribute('aria-pressed',String(quality==='low'))};
 labelQuality();
 $('#qualityToggle').onclick=()=>{quality=quality==='auto'?'low':'auto';office?.quality(quality);labelQuality();try{localStorage.setItem('arden-office-quality',quality)}catch{}};
 markZone('all');roomPanel();
}
function movement(mode){
 const text=({enter:'Nhân viên đang về bàn',gather:'Đang đến phòng họp',return:'Đang trở về bàn'})[mode];
 $('#walkHud').hidden=!text;$('#walkHud span').textContent=text||'';
 $('.stage-hint').hidden=!!text;$('#walkAgain').disabled=!!text;
}
let erpVerified=false,erpCurrent=null,erpBusy=false,erpSelected='overview';
const timestamp=()=>new Date().toISOString();
const fmt=(d)=>new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(d));
function toast(text){const e=$('#toast');e.textContent=text;e.className='toast show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.className='toast',3500);}
function log(text,detail=''){logs.unshift({time:timestamp(),text,detail});logs=logs.slice(0,300);save();}
for(let t of tasks){if(['running','queued'].includes(t.status)){t.status='error';t.progress=0;t.error='Phiên trước bị gián đoạn. Không tự gọi lại API. Hãy tạo nhiệm vụ mới nếu cần.';log('Nhiệm vụ bị gián đoạn',t.title);}}
function badge(status,agent=false){const label=({idle:'Sẵn sàng',queued:'Chờ xử lý',running:'Đang xử lý',done:'Hoàn thành',error:'Lỗi'})[status]||'Sẵn sàng';const dot=status==='running'?'blue':status==='queued'?'amber':status==='error'?'red':'green';return '<span class="status-pill '+status+'"><span class="dot '+dot+'"></span>'+label+'</span>'}
function statusFor(id){const remote=currentRemoteJobs().filter(j=>j.plan?.includes(id)||j.role===id);if(remote.some(j=>j.stage==='processing'&&!j.expired))return'running';if(remote.some(j=>['draft','queued','review'].includes(j.stage)||j.expired))return'queued';const related=tasks.filter(t=>t.agents.includes(id));if(related.some(t=>t.status==='running'))return'running';if(related.some(t=>t.status==='queued'))return'queued';if(related[0]?.status==='error')return'error';return'idle';}
function updateStats(){const count=s=>tasks.filter(t=>t.status===s).length;$('#metricRunning').textContent=count('running')+currentRemoteJobs().filter(j=>j.stage==='processing'&&!j.expired).length;$('#metricQueued').textContent=count('queued')+currentRemoteJobs().filter(j=>['draft','queued','review'].includes(j.stage)||j.expired).length;$('#metricDone').textContent=count('done')+currentRemoteJobs().filter(j=>j.stage==='accepted').length;renderTasks();$('#doneLabel').textContent=tasks.some(t=>t.mode==='demo')?'Gồm cả việc mô phỏng':'Theo việc gần đây';office?.setStatuses(Object.fromEntries(AGENTS.map(a=>[a.id,statusFor(a.id)])));}
function profile(a){
 return '<div class="agent-profile"><div class="agent-avatar" data-headshot="'+a.id+'" style="background:'+a.color+'">'+icon(a.icon)+'</div><div><h3>'+esc(a.name)+'</h3><p>'+esc(a.dept)+'</p></div></div>'}
async function showJob(j){
 if(j.source==='local'){openResult(j.id);return}
 if(j.source==='meet'){targetMeeting(j.id);navigate('meet');return}
 if(j.source==='control'){document.dispatchEvent(new CustomEvent('arden-review',{detail:j.id}));return}
 const isMarketing=j.source==='marketing',filter=isMarketing?$('#mkJobFilter'):$('#workFilter');
 filter.value=isMarketing?'':'all';
 await navigate(j.source,isMarketing?null:j.id);
 if(page!==j.source)return;
 const article=$$('[data-studio-job]').find(el=>el.dataset.studioJob===j.id);
 if(article){article.scrollIntoView({block:'center'});article.setAttribute('tabindex','-1');article.focus({preventScroll:true})}
 else toast('Chưa tìm thấy nhiệm vụ trong danh sách gần đây. Hãy làm mới hàng đợi.');
}
function renderDetail(){
 conversations.sync();
 $('#wsStaffName').textContent=amap[selected].name;
 $('#wsStaffDept').textContent=amap[selected].dept;
 const a=amap[selected],desk=desks[selected],ad=['seo','media'].includes(selected);
 const assigned=currentRemoteJobs().filter(j=>j.plan?.includes(a.id)||j.role===a.id);
 const local=tasks.filter(t=>t.agents.includes(a.id)).map(t=>({...t,source:'local',updatedAt:t.created,stage:t.status}));
 const jobs=assigned.concat(local).sort((x,y)=>Number(['accepted','done','cancelled'].includes(x.stage))-Number(['accepted','done','cancelled'].includes(y.stage))||String(y.updatedAt).localeCompare(String(x.updatedAt)));
 const label=j=>j.source==='local'?modeLabel(j.mode)+' · '+({done:'Hoàn thành',running:'Đang chạy',queued:'Đang chờ',error:'Lỗi'}[j.stage]||j.stage):j.expired?'Chờ nhận lại':(flowLabel[j.stage]||j.stage)+(j.outdated?' · Kiểm tra nguồn':'');
 const track=j=>'<button class="staffJob" data-jump="'+jobs.indexOf(j)+'"><b>'+esc(j.title)+'</b><span>'+esc(label(j))+(j.steps!=null?' · '+j.steps+'/5 lượt':'')+'</span>'+(j.source==='local'&&j.stage==='running'?'<progress max="100" value="'+Number(j.progress||0)+'"></progress>':'')+'</button>';
 const stale=[officeOK,marketingOK,meetingOK,controlOK].includes(false);
 const load=[officeOK,marketingOK,meetingOK,controlOK].includes(null);
 const note=stale?'Chưa đọc đủ các hàng đợi.':load?'Đang tải tiến độ…':'';
 let picture='';
 if(page==='overview'){
  try{picture='<img alt="" src="'+portrait(a.id)+'">'}catch{}
 }
 const status=stale||load?'<span class="studioPending">'+(stale?'Cần cập nhật':'Đang tải')+'</span>':badge(statusFor(a.id),true);
 const panel=$('#agentDetail'),keep=panel.querySelector('details')?.open,position=panel.querySelector('.staffJobs')?.scrollTop||0;
 panel.innerHTML='<div class="staffHero" style="--team:'+desk.room.color+';--paper:'+desk.room.wall+'">'+picture+'<div><small>'+esc(desk.room.id==='board'?'Điều hành':desk.room.title)+'</small><h3>'+esc(a.name)+'</h3>'+status+'</div></div>'+
 '<p class="staffDesc">'+esc(a.desc)+'</p>'+
 '<div class="primaryJob"><button class="button primary" id="talkToStaff">'+icon('talk')+' Trao đổi riêng</button><button class="button outline" id="assignRealWork">'+icon('brief')+' '+(ad?'Giao việc Marketing':'Giao việc ChatGPT')+'</button><button class="button outline" id="focusAgent">'+icon('target')+' Xem vị trí</button></div>'+
 '<div class="progressHead"><h3>Tiến độ công việc</h3><button class="text-btn" id="refreshStaff">Làm mới</button></div>'+
 (note?'<p class="staffNote">'+note+'</p>':'')+
 '<div class="staffJobs">'+(jobs.map(track).join('')||(!note?'<p class="staffNote">Chưa có nhiệm vụ trong danh sách gần đây.</p>':''))+'</div>'+
 '<details class="staffExtra" '+(keep?'open':'')+'><summary>Chuyên môn và công cụ</summary>'+
 '<div class="skill-list">'+a.skills.map(s=>'<span class="skill">'+esc(s)+'</span>').join('')+'</div>'+
 (reportForAgent(a.id)?'<button class="button outline" id="agentERP">Đọc ERP theo vai trò</button>':'')+
 (a.id==='hr'?'<button class="button outline" data-page="workforce">Nhân sự và tiền công</button>':'')+
 '<button class="button outline" id="assignAgent">Mô phỏng hoặc dùng API</button></details>';
 panel.querySelector('.staffJobs').scrollTop=position;
 panel.querySelector('.staffJobs').onclick=e=>{const b=e.target.closest('[data-jump]');if(b)showJob(jobs[+b.dataset.jump])};
 $('#staffPicker').value=selected;
 $('#fullStaff b').textContent=a.name;
 $('#talkToStaff').onclick=()=>conversations.open(a.id);
 $('#assignRealWork').onclick=()=>assignTask(a.id);
 $('#assignAgent').onclick=()=>openTask(a.id);
 if($('#agentERP'))$('#agentERP').onclick=()=>{chooseERP(reportForAgent(a.id));navigate('erp')};
 $('#focusAgent').onclick=()=>{setView('3d');selectAgent(a.id);$('#stage').scrollIntoView({block:'nearest'})};
 $('#refreshStaff').onclick=()=>{loadOfficeWork();loadMarketingWork();refreshRoom()};
}
function showHeadshots(){
 const active=page==='agents'?'#allAgents':page==='overview'&&!$('#inlineAgents').hidden?'#inlineAgents':'';
 if(!active)return;
 const stack=$$(active+' [data-headshot]');
 function paint(){
  const el=stack.shift();if(!el||!el.isConnected||!el.offsetWidth)return;
  const id=el.dataset.headshot;
  try{
   el.style.background=desks[id].room.wall;
   el.innerHTML='<img alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit" src="'+portrait(id)+'">';
  }catch{}
  if(stack.length)requestAnimationFrame(paint);
 }
 requestAnimationFrame(paint);
}
function renderAgents(){
 const zone=$('#officeZone').value,here=inRoom?meetingForScene(chosenRoom()).roles:rooms.find(r=>r.id===zone)?.staff;
 const card=id=>{
  const a=amap[id];
  return '<button class="agent-card" data-agent-card="'+id+'">'+profile(a)+badge(statusFor(id))+'<p>'+esc(a.desc)+'</p><span class="text-btn">Chọn nhân viên</span></button>';
 };
 const grouped=rooms.map(r=>'<h3 class="rosterDept" style="--room:'+r.color+'">'+esc(r.title)+' <small>'+r.staff.length+'</small></h3>'+r.staff.map(card).join('')).join('');
 $('#inlineAgents').innerHTML=here?here.map(card).join(''):grouped;
 $('#allAgents').innerHTML=grouped;
 showHeadshots();
}
function taskRows(items,emptyTitle){
 if(!items.length)return '<div class="empty"><b>'+esc(emptyTitle)+'</b><button type="button" class="button primary" data-open-task>'+icon('plus')+' Tạo nhiệm vụ mới</button></div>';
 return '<div class="task-list">'+items.map(t=>{
  const local=t.source==='local';
  const desc=local?modeLabel(t.mode):t.source==='marketing'?'Marketing':t.title.startsWith('V10 · ')?'ERP V10':'ERP';
  const action=local?'data-task="'+esc(t.id)+'"':'data-remote-task="'+esc(taskKey(t))+'"';
  const status=local?badge(t.status):'<span class="status-pill '+(t.status==='done'?'idle':t.status==='running'?'running':'queued')+'">'+esc(t.expired?'Chờ nhận lại':flowLabel[t.stage]||t.stage)+'</span>';
  return '<button class="task-row" '+action+'><div class="task-icon">'+icon('file')+'</div><div class="task-main"><b>'+esc(t.title)+'</b><small>'+esc(t.agents.map(id=>amap[id]?.short||id).join(' · '))+' · '+fmt(t.updated||t.created)+'</small>'+(local&&t.status==='running'?'<div class="progress-track" role="progressbar" aria-label="Tiến độ quy trình" aria-valuenow="'+t.progress+'"><div style="width:'+t.progress+'%"></div></div>':'')+'</div><span class="task-mode '+(t.mode!=='demo'?'real':'')+'">'+desc+'</span>'+status+icon('right')+'</button>';
 }).join('')+'</div>';
}
const allAssignments=()=>taskFeed(officeJobs,marketingJobs,tasks);
function renderTasks(){
 const q=$('#taskSearch').value.trim().toLowerCase(),all=allAssignments(),ready=officeOK&&marketingOK;
 const missing=[officeOK===false?'ERP':'',marketingOK===false?'Marketing':''].filter(Boolean);
 const info=missing.length?'Chưa xác minh được hàng đợi '+missing.join(' và ')+'. Hãy làm mới để kiểm tra.':!ready?'Đang đọc hàng đợi Office…':'Hiển thị tối đa 25 việc gần nhất mỗi hàng đợi và lịch sử trên thiết bị.';
 $('#navCount').textContent=ready?all.length:all.length?all.length+'+':'…';
 $('#tasksSync').textContent=info;
 const empty=ready?'Chưa có nhiệm vụ phù hợp':info;
 $('#recentTasks').innerHTML=taskRows(all.slice(0,4),empty);
 const list=all.filter(t=>(filter==='all'||t.status===filter)&&(!q||[t.title,t.id,...t.agents.map(id=>amap[id]?.name)].join(' ').toLowerCase().includes(q)));
 $('#allTasks').innerHTML=taskRows(list,empty);
}
function recordAssignment(job){
 const key=job.source==='marketing'?'marketing':'work';
 const stored=key==='marketing'?marketingJobs:officeJobs;
 const replaced=[job,...stored.filter(j=>j.id!==job.id)].slice(0,25);
 if(key==='marketing')marketingJobs=replaced;else officeJobs=replaced;
 if(page===key&&job.stage==='queued'){
  if(key==='marketing')$('#mkJobFilter').value='';
  else $('#workFilter').value='all';
 }
 if(page==='tasks'){
  filter='all';$('#taskSearch').value='';$$('.filter').forEach(b=>b.classList.toggle('active',b.dataset.filter==='all'));
 }
 updateStats();renderDetail();renderAgents();
}
function refreshAssignments(){return Promise.all([loadOfficeWork(),loadMarketingWork()])}
function renderLogs(){const items=logs.length?logs:[{time:timestamp(),text:'Văn phòng đã sẵn sàng',detail:'Chưa có nhiệm vụ nào được thực hiện.'}];$('#logsList').innerHTML=items.map(l=>'<div class="log-row"><span class="log-icon">'+icon('activity')+'</span><div><p>'+esc(l.text)+'</p><small>'+esc(l.detail)+' · '+fmt(l.time)+'</small></div></div>').join('');}
const connections=[
 {name:'OpenAI',abbr:'AI',desc:'Nền tảng xử lý nhiệm vụ phân tích và soạn nội dung cho 17 vai trò AI.',primary:true},
 {name:'Claude / Claude Code',abbr:'CL',desc:'Dự kiến bổ sung AI phân tích và kiểm tra code trong phiên bản tiếp theo.'},
 {name:'Codex',abbr:'CX',desc:'Dự kiến tích hợp tác vụ lập trình có quyền truy cập riêng vào repository.'},
 {name:'Google Sheets & ERP',abbr:'GS',desc:'Kết nối bản sao v8.5, đọc trực tiếp theo từng báo cáo. Không sửa dữ liệu.',erp:true},
 {name:'CRM & Google Sheets',abbr:'CRM',desc:'Đọc danh sách doanh nghiệp, lọc ưu tiên và chuẩn bị thư theo mẫu.',crm:true},
 {name:'Gmail Arden',abbr:'GM',desc:'Xác minh hộp thư và số bản nháp, không gửi email.',crm:true},
 {name:'Clay',abbr:'CLY',desc:'Tìm doanh nghiệp thời trang ở TP.HCM để sàng lọc.',crm:true},
 {name:'WordPress & SEO',abbr:'WP',desc:'WPVibe: đọc bài mới, kiểm tra Rank Math và Lighthouse SEO; không chỉnh website.',marketing:true},
 {name:'TikTok Arden',abbr:'TT',desc:'Upload-Post: đọc hiệu suất và video; không đăng tự động.',marketing:true},
 {name:'n8n',abbr:'n8n',desc:'Tự động hóa luồng công việc có kiểm soát và tích hợp API.'}
];
function renderConnections(){let connected=api.configured&&lastSuccess;$('#apiDot').className='dot '+(erpVerified||connected||officeVerified?'green':'amber');$('#apiLabel').textContent=erpVerified?'ERP đã phản hồi':connected?'AI đã phản hồi':officeVerified?'Kho công việc đã kết nối':api.configured?'API đã cấu hình':api.erpAvailable?'ERP sẵn sàng kiểm tra':'Chưa kiểm tra kết nối';$('#sideMode').textContent=erpVerified?'ERP đang kết nối':connected?'Có AI thực tế':officeVerified?(officeReports.length?'ChatGPT · có báo cáo':'Điều phối đã kết nối'):api.erpAvailable?'ERP chờ kiểm tra':'Đang kiểm tra Office';$('#sideModeDescription').textContent=erpVerified?'Chỉ đọc · Google Sheets':connected?'Đã có lần gọi AI thành công':officeVerified?'Công việc lưu trên máy chủ':'Chưa xác minh kết nối ở phiên này';
$('#connectionCards').innerHTML=connections.map(c=>'<article class="panel connection-card"><div class="connection-icon">'+esc(c.abbr)+'</div><h3>'+esc(c.name)+'</h3><p>'+esc(c.desc)+'</p><span class="status-pill '+((c.primary&&connected||c.erp&&erpVerified)?'idle':'queued')+'"><span class="dot '+((c.primary&&connected||c.erp&&erpVerified)?'green':'amber')+'"></span>'+(c.erp?(erpVerified?'Đã đọc dữ liệu thật':api.erpAvailable?'Chờ kiểm tra quyền đọc':'Kết nối chưa xác minh'):c.primary?(connected?'Đã có phản hồi API':api.configured?'Đã cấu hình · chưa kiểm thử':'Chưa cấu hình'):(c.crm||c.marketing)?'Đã khai báo · chờ kiểm tra':'Chưa tích hợp')+'</span>'+(c.primary?'<button class="button outline" id="openSetup">'+icon('plug')+' Hướng dẫn kết nối</button>':c.erp?'<button class="button outline" data-page="erp">'+icon('calculator')+' Mở trung tâm ERP</button>':c.crm?'<button class="button outline" data-page="crm">'+icon('users')+' Kiểm tra kết nối</button>':c.marketing?'<button class="button outline" data-page="marketing">'+icon('globe')+' Mở Marketing</button>':'')+'</article>').join('');$('#openSetup').onclick=()=>$('.guide').scrollIntoView({behavior:'smooth',block:'start'});let r=$('input[name="mode"][value="real"]');r.disabled=!api.configured;$('#realHelp').textContent=api.configured?'Gọi API thực tế · có thể tính phí':'Chưa cấu hình API';}
async function checkApi(show=false){if(location.protocol==='file:'){api={configured:false};renderConnections();renderDetail();if(show)toast('Bản mở trực tiếp chỉ hỗ trợ mô phỏng; cần triển khai máy chủ để sử dụng API.');return;}try{const r=await fetch('/api/status',{cache:'no-store'});if(!r.ok)throw Error('status');const x=await r.json();api={...x,configured:x.configured===true};}catch{api={configured:false};if(show)toast('Không thể kiểm tra máy chủ hiện tại.');}renderConnections();renderDetail();if(show&&api.configured)toast('Đã cấu hình API; cần thực thi nhiệm vụ để xác minh.');else if(show)toast(api.erpAvailable?'Google Sheets có kết nối khai báo. Mở dữ liệu ERP và bấm đọc để xác minh.':'Chưa có API AI; kiểm tra quyền ERP trong trung tâm dữ liệu.');}
function render(){updateStats();renderDetail();renderAgents();renderLogs();if(resultId&&$('#resultDialog').open)renderResult(resultId);save();}

function setView(v){const is3d=v==='3d';if(is3d&&!office&&$('#sceneLoading').dataset.error){toast('Thiết bị chưa hỗ trợ WebGL, hãy dùng danh sách.');return;}$('#stage').hidden=!is3d;office?.suspend(!is3d||page!=='overview');$('#inlineAgents').hidden=is3d;$('#view3d').classList.toggle('selected',is3d);$('#viewList').classList.toggle('selected',!is3d);if(!is3d)showHeadshots();}
const pages={workshop:'Kế hoạch & giá thành',cockpit:'Trung tâm chủ xưởng',control:'Điều hành xưởng',meet:'Phòng họp AI',overview:'Văn phòng 3D',executive:'Báo cáo tổng hợp',watch:'Giám sát 24/7',dispatch:'Điều phối chuyền may',operations:'Vận hành xưởng',ledger:'Sổ vận hành',workforce:'Nhân sự & tiền công',erp:'Dữ liệu ERP',crm:'Kinh doanh & CRM',marketing:'Marketing & SEO',work:'Điều phối AI',tasks:'Nhiệm vụ',agents:'Đội ngũ AI',logs:'Nhật ký hoạt động',connections:'Kết nối'};
function navigate(p,jobId=null){if(!Object.hasOwn(pages,p))p='overview';page=p;for(let e of $$('.page'))e.hidden=e.id!=='page-'+p;for(let e of $$('.nav'))e.classList.toggle('active',e.dataset.page===p);$('#breadcrumb').textContent=pages[p];$('#sidebar').classList.remove('open');if(location.hash!=='#'+p)history.replaceState(null,'','#'+p);window.scrollTo({top:0,behavior:'instant'});for(const el of $$('.ws-dock button'))el.setAttribute('aria-current',el.dataset.page===p?'page':'false');
 if(p==='workshop')loadWorkshop();if(p==='cockpit')loadCockpit();if(p==='control')loadControl();else document.dispatchEvent(new Event('arden-stop'));
 office?.suspend(p!=='overview'||$('#stage').hidden);if(p==='agents')showHeadshots();if(p==='overview'){startFloor();renderDetail();refreshRoom()}else if(inRoom){office?.reset();office?.finish();closeRoom()}
 if(p==='connections')renderConnections();if(p==='executive')loadExecutive();if(p==='operations')loadOperations();if(p==='ledger')loadLedger();if(p==='watch')loadWatch();if(p==='meet')loadMeet();if(p==='dispatch')loadDispatch();if(p==='workforce')loadHR();if(p==='marketing')return loadMarketingWork();if(p==='work')return loadOfficeWork(jobId);if(['tasks','overview','cockpit'].includes(p))return refreshAssignments();}
function openTask(id='auto'){const f=$('#taskForm');f.reset();$('#erpAIOption').hidden=true;$('#erpAIReport').disabled=true;$('#erpAIConsentLabel').hidden=true;$('#erpAIConsent').required=false;$('#taskAgent').value=id;$('#taskInput').value='';$('#consentLine').hidden=true;$('#consent').required=false;$('#taskDialog').showModal();$('#taskInput').focus();}
$('#taskAgent').insertAdjacentHTML('beforeend',AGENTS.map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join(''));
const deaccent=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase();
function route(text){const s=deaccent(text),keys={sales:/khach hang|crm|chao hang|kinh doanh|email|lien he|local brand/,seo:/seo|wordpress|tu khoa|bai viet|website|ardenstyle|xuongmaygiatot/,media:/tiktok|video|kich ban|truyen thong|quay phim/,production:/san xuat|tien do|giao hang|lich may|cat vai|kanban/,accounting:/cong no|tien coc|ke toan|vat|doanh thu|thanh toan|phieu thu/,engineering:/erp|code|apps script|lap trinh|bug|loi he thong|api|phan mem/,quality:/kiem soat|kiem tra cheo|rui ro|chat luong|kiem thu/};Object.assign(keys,{hr:/nhan su|cham cong|tien cong|cong nhan|chuyen may|luong/,orders:/ma don|don hang|hop dong/,quotation:/bao gia|gia thanh|dinh muc|chi phi|loi nhuan/,materials:/ton kho|vat tu|nhan vai|phu lieu/,logistics:/han giao|giao hang|phieu giao/,vat:/hoa don|vat|dot vat/,care:/cham soc|tai dat|nhac khach/,audit:/doi soat|kiem toan|bat thuong/,analytics:/bao cao|kpi|dashboard/});let matches=Object.entries(keys).filter(([k,re])=>re.test(s)).map(([k])=>k);return matches.length?matches.slice(0,3):['director'];}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function transition(t,status,progress){t.status=status;t.progress=progress;render();}
async function execute(t){try{
 transition(t,'queued',0);log('Đã giao nhiệm vụ '+t.id,t.agents.map(id=>amap[id].name).join(', ')+' · '+(modeLabel(t.mode)));await wait(300);transition(t,'running',10);log('Bắt đầu xử lý '+t.id,t.mode==='demo'?'Mô phỏng quy trình, không gọi API':'Gọi API các vai trò đã chọn');
 if(t.mode==='demo'){
  await wait(650);transition(t,'running',35);await wait(700);transition(t,'running',65);
  t.outputs=t.agents.map(id=>({agent:id,text:'MÔ PHỎNG MẪU — Không phải kết quả AI thực tế.\n\n'+amap[id].examples+'\n\nBước tiếp theo: cấp quyền và bổ sung dữ liệu thật trước khi thực hiện yêu cầu.'}));
  if(t.agents.length>1)t.synthesis={text:'Mô phỏng điều phối: '+t.agents.map(id=>amap[id].name).join(', ')+' nhận đầu việc song song. Giám đốc sẽ tổng hợp kết quả và chuyển anh duyệt. Chưa có hành động ngoài hệ thống.'};
  await wait(600);transition(t,'done',100);log('Hoàn thành mô phỏng '+t.id,'Không gọi AI, không thay đổi dữ liệu doanh nghiệp.');
 }else{
  transition(t,'running',25);
  const res=await fetch('/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({task:t.title,agents:t.agents,consent:true,...(t.erpReport?{erpReport:t.erpReport,erpConsent:true}:{})}),signal:AbortSignal.timeout(190000)});
  let data;try{data=await res.json()}catch{throw Error('Máy chủ không trả dữ liệu hợp lệ.');}if(!res.ok)throw Error(data.error||('Lỗi HTTP '+res.status));
  t.outputs=data.outputs;t.synthesis=data.synthesis;t.model=data.model;t.erpSource=data.erpSource;
  if(!data.successful)throw Error('Không có phản hồi AI thành công. Xem chi tiết lỗi từng tác nhân.');
  lastSuccess=true;renderConnections();if(data.successful<t.agents.length||data.synthesis?.error){t.error='Một phần kết quả chưa hoàn thành. Kiểm tra từng phản hồi.';transition(t,'error',100);log('Kết quả AI một phần '+t.id,t.error);}else{transition(t,'done',100);log('Hoàn thành phân tích AI '+t.id,'Nhận kết quả thật từ '+data.model+'; chưa ghi dữ liệu ngoài.');}
 }
 }catch(e){t.error=e.message||'Không thể xử lý nhiệm vụ.';transition(t,'error',0);log('Không hoàn thành '+t.id,t.error);} finally{render();}}
function renderResult(id){const t=tasks.find(x=>x.id===id);if(!t)return;$('#resultSubtitle').textContent=t.id+' · '+fmt(t.created)+' · '+(modeLabel(t.mode));let html='<div class="result-info"><b>Yêu cầu</b>\n'+esc(t.title)+'\n\n'+badge(t.status)+' · '+esc(t.agents.map(a=>amap[a]?.name||a).join(' · '))+'</div>';if(t.mode==='demo')html+='<div class="result-warning">Kết quả mẫu mô phỏng. Không có cuộc gọi AI hay dữ liệu thực tế nào được sử dụng.</div>';else if(t.mode==='erp')html+='<div class="result-warning">Báo cáo ERP thực tế theo quy tắc, chỉ đọc; không sử dụng mô hình AI trả phí.</div>';else html+='<div class="result-warning">Bản nháp / phân tích từ AI. Không có thao tác ghi, gửi, đăng bài hoặc chỉnh sửa ERP.</div>';if(t.error)html+='<div class="result-warning result-error">'+esc(t.error)+'</div>';if(t.status==='running'||t.status==='queued')html+='<div class="result-info">Đang xử lý — '+t.progress+'%</div>';
 if(t.erpSource)html+='<div class="result-info">Nguồn ERP: '+esc(t.erpSource.source)+' · '+esc(t.erpSource.generatedAt)+'</div>';
 if(t.synthesis?.text)html+='<div class="result-block"><h3>Tổng hợp của Giám đốc AI</h3><pre>'+esc(t.synthesis.text)+'</pre></div>';else if(t.synthesis?.error)html+='<div class="result-warning result-error">Tổng hợp: '+esc(t.synthesis.error)+'</div>';
 html+=(t.outputs||[]).map(o=>'<div class="result-block"><h3>'+esc(amap[o.agent]?.name||o.agent)+'</h3><pre>'+esc(o.text||o.error)+(o.usage?'\n\nToken vào: '+o.usage.input+' · Token ra: '+o.usage.output:'')+'</pre></div>').join('');$('#resultBody').innerHTML=html;$('#copyResult').disabled=!(t.outputs?.length||t.synthesis?.text);resultId=id;}
function openResult(id){renderResult(id);$('#resultDialog').showModal();}
function download(name,text,type){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([text],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
$('#newTask').onclick=()=>{
 if(page==='marketing'){
  const channel=$('#mkJobChannel').value;
  return assignTask(channel==='tiktok'?'media':'seo',channel);
 }
 if(page==='work')return assignTask($('#jobRole').value,undefined,$('#jobPriority').value);
 assignTask(page==='overview'?selected:'director');
};
$$('.task-create').forEach(b=>b.onclick=()=>assignTask());
$('#localTask').onclick=()=>openTask();
$('#reloadTasks').onclick=refreshAssignments;
$('#mobileMenu').onclick=()=>$('#sidebar').classList.toggle('open');$('#nextAgent').onclick=()=>{
 const team=inRoom?meetingForScene(chosenRoom()).roles:desks[selected].room.staff;
 const roster=rooms.flatMap(r=>r.staff);
 const ids=$('#officeZone').value!=='all'&&team.length>1?team:roster;
 selectAgent(ids[(ids.indexOf(selected)+1)%ids.length]);
};$('#view3d').onclick=()=>setView('3d');$('#viewList').onclick=()=>setView('list');
$('#zoomIn').onclick=()=>office?.zoom(1.17);$('#zoomOut').onclick=()=>office?.zoom(1/1.17);
$('#refreshConnection').onclick=()=>checkApi(true);$('#exportLog').onclick=()=>download('Arden-AI-Office-nhat-ky.json',JSON.stringify({tasks,logs},null,2),'application/json');$('#taskSearch').oninput=renderTasks;
$('#copyResult').onclick=async()=>{let t=tasks.find(t=>t.id===resultId);if(!t)return;const s=[t.title,modeLabel(t.mode),t.synthesis?.text,...(t.outputs||[]).map(o=>(amap[o.agent]?.name||o.agent)+'\n'+(o.text||o.error))].filter(Boolean).join('\n\n');try{await navigator.clipboard.writeText(s);toast('Đã sao chép kết quả.')}catch{toast('Không thể sao chép tự động. Anh có thể chọn và sao chép nội dung.');}};
$$('input[name="mode"]').forEach(r=>r.onchange=()=>{$('#consentLine').hidden=r.value!=='real';$('#consent').required=r.value==='real';$('#erpAIOption').hidden=r.value!=='real';$('#erpAIConsent').required=r.value==='real'&&$('#erpAIUse').checked;});
$('#taskForm').onsubmit=e=>{e.preventDefault();const task=$('#taskInput').value.trim();if(!task){toast('Vui lòng nhập nhiệm vụ.');return;}const mode=new FormData(e.target).get('mode');if(mode==='real'&&(!api.configured||!$('#consent').checked||($('#erpAIUse').checked&&!$('#erpAIConsent').checked))){toast('Cần cấu hình API và xác nhận trước.');return;}
 const selectedAgent=$('#taskAgent').value;const t={id:'NV-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,5).toUpperCase(),title:task,agents:selectedAgent==='auto'?route(task):[selectedAgent],mode,...(mode==='real'&&$('#erpAIUse').checked?{erpReport:$('#erpAIReport').value}:{}),status:'queued',progress:0,created:timestamp(),outputs:[]};tasks.unshift(t);$('#taskDialog').close();navigate('overview');execute(t);toast(mode==='demo'?'Đang chạy mô phỏng trên thiết bị.':'Đang thực hiện trên thiết bị.');};
document.addEventListener('click',e=>{const target=e.target.closest('button');if(!target)return;if(target.dataset.openJob&&target.dataset.page==='work'){showJob({source:'work',id:target.dataset.openJob});return}if(target.dataset.page){navigate(target.dataset.page);if(target.dataset.exFilter){const select=$(target.dataset.page==='work'?'#workFilter':'#mkJobFilter');if(select){select.value=target.dataset.exFilter;select.dispatchEvent(new Event('change'));select.scrollIntoView({block:'center',behavior:'smooth'});}}}if(target.dataset.openTask!==undefined)assignTask(page==='overview'?selected:'director');if(target.dataset.remoteTask){const row=allAssignments().find(t=>taskKey(t)===target.dataset.remoteTask);if(row?.original)showJob(row.original);}if(target.dataset.agentCard){navigate('overview');selectAgent(target.dataset.agentCard);}if(target.dataset.task)openResult(target.dataset.task);if(target.dataset.close)document.getElementById(target.dataset.close).close();if(target.dataset.example){$('#taskInput').value=target.dataset.example;}if(target.dataset.filter){filter=target.dataset.filter;$$('.filter').forEach(b=>b.classList.toggle('active',b.dataset.filter===filter));renderTasks();}});
// A public employee link can open a blank dialog only. Never accept a
// task payload, approval or identity from the URL.
function visitOfficeLink(){
 const pageName=location.hash.slice(1)||'cockpit';
 const pick=pageName.match(/^(assign|chat)\/([a-z]+)$/);
 if(!pick||!Object.hasOwn(amap,pick[2]))return navigate(pageName);
 const [,mode,role]=pick;
 if(document.querySelector('dialog[open]'))return;
 navigate('overview');
 selectAgent(role);
 if(mode==='chat')conversations.open(role);
 else assignTask(role);
}
window.addEventListener('hashchange',visitOfficeLink);
$('#today').textContent=new Intl.DateTimeFormat('vi-VN',{weekday:'short',day:'numeric',month:'numeric',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());

const ERP_REPORTS={
overview:{title:'Tổng quan đơn hàng',agents:['director','analytics'],desc:'Đếm dòng, doanh thu, cọc và công nợ'},
orders:{title:'Kiểm tra đơn hàng',agents:['orders','production'],desc:'Đọc số lượng, tiến độ và mã đơn'},
debt:{title:'Công nợ & tiền cọc',agents:['accounting','audit'],desc:'Đối chiếu AE, AD và phiếu thu'},
production:{title:'Tiến độ & hạn giao',agents:['production','orders','logistics'],desc:'Trễ hạn, gần hạn, lệnh sản xuất'},
delivery:{title:'Đối chiếu giao hàng',agents:['logistics','quality'],desc:'Số giao khác số đặt'},
vat:{title:'Hóa đơn VAT',agents:['vat','accounting'],desc:'Trạng thái AH và các đợt VAT'},
inventory:{title:'Kho & nhận vải',agents:['materials','production'],desc:'Tồn kho, chờ sửa, lượng nhận'},
quality:{title:'Kiểm soát chất lượng',agents:['quality','production'],desc:'Phiếu lỗi và chênh lệch số lượng'},
costs:{title:'Giá thành & lợi nhuận',agents:['quotation','accounting'],desc:'Các bản ghi chi phí theo đơn'},
customers:{title:'Tổng hợp khách hàng',agents:['care','sales'],desc:'Tổng đơn và công nợ theo mã KH'},
audit:{title:'Kiểm tra dữ liệu ERP',agents:['audit','engineering'],desc:'Dòng số âm hoặc thiếu dữ liệu'}
};
function reportForAgent(id){return ({director:'overview',analytics:'overview',orders:'orders',accounting:'debt',production:'production',logistics:'delivery',vat:'vat',materials:'inventory',quality:'quality',quotation:'costs',care:'customers',sales:'customers',audit:'audit',engineering:'audit'})[id];}
function chooseERP(key){if(!ERP_REPORTS[key])return;erpSelected=key;const spec=ERP_REPORTS[key];$('#erpReportList').innerHTML=Object.entries(ERP_REPORTS).map(([k,r])=>'<button class="erp-report-option '+(k===key?'selected':'')+'" data-report="'+k+'" type="button"><b>'+esc(r.title)+'</b><small>'+esc(r.desc)+'</small></button>').join('');$('#erpAssigned').innerHTML='<b>Phân công</b><div>'+spec.agents.map(id=>'<span class="skill">'+esc(amap[id].name)+'</span>').join('')+'</div>';$('#erpOrder').disabled=key==='inventory';if(key==='inventory')$('#erpOrder').value='';}
function erpReportText(rep){return 'Nguồn: '+rep.source+'\nThời điểm: '+fmt(rep.generatedAt)+'\nPhạm vi: '+rep.ranges.join('; ')+'\n\n'+rep.metrics.map(m=>m.label+': '+m.value).join('\n')+'\n\n'+rep.notes.join('\n');}
function renderERP(rep){$('#erpReportTitle').textContent=rep.title;$('#erpTime').textContent='Đọc lúc '+fmt(rep.generatedAt)+' · Chỉ đọc';$('#erpOutput').innerHTML='<div class="erp-metrics">'+rep.metrics.map(m=>'<div class="erp-metric"><span>'+esc(m.label)+'</span><strong>'+esc(m.value)+'</strong></div>').join('')+'</div><div class="erp-details"><h3>Dòng chi tiết '+(rep.rows.length?'('+rep.rows.length+' dòng)':'')+'</h3>'+(rep.rows.length?'<div class="erp-table-wrap"><table><thead><tr>'+rep.columns.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rep.rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="muted">Không có dòng chi tiết trong phạm vi.</p>')+'<div class="erp-notes"><b>Phạm vi & lưu ý</b><ul>'+rep.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul><small>'+esc(rep.ranges.join(' · '))+'</small></div></div>';$('#exportERP').disabled=!rep.columns.length;}
async function runERP(){if(erpBusy)return;const spec=ERP_REPORTS[erpSelected],key=erpSelected,code=$('#erpOrder').value.trim().toUpperCase();if(code&&!/^[A-Z0-9_-]{1,30}$/.test(code)){toast('Mã đơn không hợp lệ.');return;}
erpBusy=true;$('#runERP').disabled=true;$('#runERP').innerHTML=icon('activity')+' Đang đọc Google Sheets…';$('#erpState').textContent='Đang xác minh dữ liệu trực tiếp…';$('#erpError').hidden=true;
let t={id:'ERP-'+Date.now().toString(36).toUpperCase(),title:spec.title+(code?' · '+code:''),agents:spec.agents,mode:'erp',status:'running',progress:20,created:timestamp(),outputs:[]};tasks.unshift(t);log('Bắt đầu đọc ERP '+t.id,'Chỉ đọc · '+spec.title);render();
try{const r=await fetch('/api/erp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({report:key,code}),signal:AbortSignal.timeout(90000)});const x=await r.json();if(!r.ok||x.status!=='success'||!x.report){const e=new Error(x.error||'ERP chưa trả kết quả xác nhận.');e.data=x;throw e;}
const rep=x.report;erpCurrent=rep;erpVerified=true;$('#erpState').textContent='Đã đọc dữ liệu thật · '+fmt(rep.generatedAt);renderERP(rep);t.erpSource={source:rep.source,ranges:rep.ranges,generatedAt:rep.generatedAt};t.outputs=[{agent:spec.agents[0],text:erpReportText(rep)}];t.synthesis={text:'Báo cáo đã được tạo từ dữ liệu thật theo quy tắc, dùng các trường ERP có sẵn. Không thay đổi đơn hàng.'};transition(t,'done',100);log('Hoàn thành báo cáo '+t.id,'Google Sheets · '+spec.title+' · chỉ đọc');toast('Đã nhận báo cáo ERP thực tế.');
}catch(e){erpVerified=false;$('#erpState').textContent=erpCurrent?'Kết quả trước có thể đã cũ · lần đọc mới lỗi':'Chưa xác minh được quyền đọc';const d=e.data||{};$('#erpError').hidden=false;$('#erpError').innerHTML='<div class="erp-error"><b>Không đọc được dữ liệu ERP</b><p>'+esc(e.message)+'</p>'+(erpCurrent?'<p>Kết quả đang hiển thị là lần đọc trước, có thể đã cũ.</p>':'')+(d.status==='reauthentication_required'&&d.connect?'<a class="button outline" target="_top" href="'+esc(d.connect)+'">Kết nối Google Sheets</a>':'')+(d.retryAfterMs?'<p>Thử lại sau '+Math.ceil(d.retryAfterMs/1000)+' giây.</p>':'')+'</div>';t.error=e.message;transition(t,'error',0);log('Lỗi đọc ERP '+t.id,e.message);toast('Chưa xác minh được dữ liệu ERP.');}finally{erpBusy=false;$('#runERP').disabled=false;$('#runERP').innerHTML=icon('play')+' Đọc và lập báo cáo';renderConnections();render();}}
function initERP(){chooseERP('overview');$('#erpReportList').addEventListener('click',e=>{const b=e.target.closest('[data-report]');if(b&&!erpBusy)chooseERP(b.dataset.report);});$('#runERP').onclick=runERP;$('#exportERP').onclick=()=>{if(!erpCurrent)return;const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';let csv='\ufeff'+[erpCurrent.columns,...erpCurrent.rows].map(r=>r.map(quote).join(',')).join('\r\n');download('Arden-ERP-'+erpCurrent.report+'.csv',csv,'text/csv;charset=utf-8');};$('#erpAIReport').innerHTML=Object.entries(ERP_REPORTS).map(([k,r])=>'<option value="'+k+'">'+esc(r.title)+'</option>').join('');$('#erpAIUse').onchange=e=>{$('#erpAIReport').disabled=!e.target.checked;$('#erpAIConsentLabel').hidden=!e.target.checked;$('#erpAIConsent').required=e.target.checked;};$('#goERPTask').onclick=()=>{const key=reportForAgent($('#taskAgent').value)||reportForAgent(route($('#taskInput').value)[0])||'overview';chooseERP(key);$('#taskDialog').close();navigate('erp');};}

let officeReports=[],officeJobs=[],workLoadId=0,officeVerified=false,officePaused=false;
function workResult(r){
 if(!r||!r.result)return '<div class="empty">Chưa có báo cáo được lưu.</div>';
 const z=r.result;
 return '<div class="work-result"><h3>'+esc(r.title)+'</h3><p class="work-summary">'+esc(z.summary)+'</p><div class="erp-metrics">'+z.metrics.map(m=>'<div class="erp-metric"><span>'+esc(m.label)+'</span><strong>'+esc(m.value)+'</strong></div>').join('')+'</div><h3>Ý kiến các phòng ban</h3><div class="work-sections">'+z.sections.map(a=>'<article><div class="work-role">'+esc(amap[a.role]?.name||a.role)+'</div><p>'+esc(a.analysis)+'</p><div class="work-action"><b>Việc đề xuất</b><p>'+esc(a.action)+'</p></div></article>').join('')+'</div><div class="erp-notes"><b>Nguồn & giới hạn</b><p>'+esc(z.source)+' · '+fmt(z.sourceReadAt)+'</p><small>'+esc(z.ranges.join(' · '))+'</small><p>Kết quả ChatGPT, cần người quản lý xác minh đề xuất; không ghi dữ liệu ERP.</p></div></div>';
}
const flowLabel={draft:'Chờ duyệt',queued:'Đã duyệt · chờ AI',processing:'Đang xử lý',review:'Chờ nghiệm thu',accepted:'Đã nghiệm thu',cancelled:'Đã hủy'};
function effectiveStage(j){return j.expired?'queued':j.stage||({done:'accepted',queued:'queued',cancelled:'cancelled'}[j.status]||'draft');}
function renderOfficeWork(){
 let select=$('#briefDate'),prev=select.value;
 select.innerHTML=officeReports.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.id.slice(6))+'</option>').join('');
 select.hidden=!officeReports.length;if(officeReports.some(r=>r.id===prev))select.value=prev;
 const selected=officeReports.find(r=>r.id===select.value)||officeReports[0];
 $('#dailyBrief').innerHTML=workResult(selected);
 $('#briefStamp').textContent=selected?'Lần đọc nguồn: '+fmt(selected.result.sourceReadAt)+(Date.now()-Date.parse(selected.result.sourceReadAt)>86400000?' · Dữ liệu có thể đã cũ':' · Đã lưu máy chủ'):'Chưa có kết quả được lưu';
 const queued=officeJobs.filter(j=>effectiveStage(j)==='queued').length;$('#queueStamp').textContent=officeJobs.length+' nhiệm vụ hiển thị · '+queued+' đã duyệt';
 const ids={draft:'flowDraft',queued:'flowQueued',processing:'flowProcessing',review:'flowReview',accepted:'flowAccepted'};
 for(const [k,id] of Object.entries(ids))$('#'+id).textContent=officeJobs.filter(j=>effectiveStage(j)===k).length;
 const wanted=$('#workFilter').value,items=officeJobs.filter(j=>wanted==='all'||effectiveStage(j)===wanted);
 $('#officeQueue').innerHTML=items.length?items.map(j=>{
 const st=effectiveStage(j),id=esc(j.id),roleList=(j.plan?.length?j.plan:[j.role]).map(role=>'<span class="skill">'+esc(amap[role]?.name||role)+'</span>').join('');
 const action=(name,label,kind='outline')=>'<button class="button '+kind+'" data-job-action="'+name+'" data-job-id="'+id+'">'+label+'</button>';
 let controls='';
 if(st==='draft')controls=action('approve','Duyệt & giao việc','primary')+action('cancel','Hủy yêu cầu');
 else if(['queued','processing'].includes(st))controls=action('cancel','Hủy yêu cầu');
 else if(st==='review')controls='<label class="review-label" for="note-'+id+'">Ghi chú nghiệm thu / lý do làm lại</label><textarea class="review-note" id="note-'+id+'" maxlength="600" rows="2" placeholder="Bắt buộc ghi lý do nếu yêu cầu làm lại."></textarea>'+action('accept','Nghiệm thu','primary')+action('return','Yêu cầu làm lại');
 const statusStyle=st==='accepted'?'idle':st==='processing'?'running':st==='cancelled'?'error':'queued',dot=st==='accepted'?'green':st==='processing'?'blue':st==='cancelled'?'red':'amber';
 return '<article data-studio-job="'+id+'" class="work-job"><div class="work-job-head"><div><b>'+esc(j.title)+'</b><small>'+esc(amap[j.role]?.name||j.role)+' · '+fmt(j.createdAt)+' · Cập nhật '+fmt(j.updatedAt)+'</small></div><div class="work-job-badges">'+(j.priority==='urgent'?'<span class="priority-urgent">Ưu tiên cao</span>':'')+'<span class="status-pill '+statusStyle+'"><span class="dot '+dot+'"></span>'+esc(flowLabel[st]||st)+'</span></div></div><p class="work-job-request">'+esc(j.request)+'</p><div class="work-plan"><b>Nhóm phụ trách</b><div>'+roleList+'</div></div>'+(st==='queued'&&j.title.startsWith('V10 · ')?'<p class="give-info">'+(officePaused?'AI đang tạm dừng nhận việc.':'Đã giao · Chờ lượt giám sát ERP hằng giờ.')+'</p>':'')+(j.expired?'<p class="muted">Phiên nhận việc đã hết hạn, có thể nhận lại.</p>':'')+(j.reviewNote?'<p class="review-history"><b>Ghi chú chủ xưởng:</b> '+esc(j.reviewNote)+'</p>':'')+(j.result?'<details '+(st==='review'?'open':'')+'><summary>'+(st==='draft'||st==='queued'||st==='processing'?'Kết quả cũ · đang chờ làm lại':'Xem kết quả phân tích')+'</summary>'+workResult(j)+'</details>':'')+'<div class="work-actions">'+controls+'</div></article>';
 }).join(''):'<div class="empty"><b>Chưa có nhiệm vụ phù hợp</b>Hãy giao yêu cầu phân tích ERP hoặc chọn trạng thái khác.</div>';
 updateStats();renderDetail();renderAgents();
}
async function loadOfficeWork(jobId=null){
 const loadId=++workLoadId;$('#reloadWork').disabled=true;$('#workError').hidden=true;
 try{const r=await fetch('/api/office'+(typeof jobId==='string'?'?job='+encodeURIComponent(jobId):''),{cache:'no-store'}),x=await r.json();if(loadId!==workLoadId)return;if(!r.ok||x.status!=='success'||!Array.isArray(x.jobs)||!Array.isArray(x.reports))throw Error(x.error||'Không đọc được kho công việc.');officeOK=true;officePaused=x.paused===true;officeJobs=x.jobs;officeReports=x.reports;officeVerified=true;renderOfficeWork();renderConnections();}
 catch(e){if(loadId!==workLoadId)return;officeVerified=false;officeOK=false;officeJobs=[];updateStats();renderDetail();renderConnections();$('#workError').hidden=false;$('#workError').textContent=e.message+' Kết quả đang hiển thị (nếu có) là lần đọc trước.';$('#queueStamp').textContent='Chưa xác minh kho máy chủ';$('#officeQueue').querySelectorAll('[data-job-action]').forEach(b=>b.disabled=true);}finally{if(loadId===workLoadId)$('#reloadWork').disabled=false;}
}
async function workPost(path,body){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),25000);
 let r,x;
 try{
  r=await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:controller.signal});
  x=await r.json().catch(()=>null);
 }catch{throw Error('Kết nối với Office bị gián đoạn. Chưa xác nhận được trạng thái.')}
 finally{clearTimeout(timer)}
 if(r.status===401||r.redirected&&!x)throw Error('Phiên đăng nhập đã hết. Hãy đăng nhập lại vào Office.');
 if(!r.ok||x?.status!=='success'||!x.job||x.job.id!==body.id)throw Error(x?.error||'Office chưa xác nhận được nhiệm vụ.');
 return x;
}
function initOfficeWork(){
 $('#jobRole').innerHTML=AGENTS.filter(a=>!['seo','media'].includes(a.id)).map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('');
 $('#reloadWork').onclick=loadOfficeWork;$('#briefDate').onchange=renderOfficeWork;$('#workFilter').onchange=renderOfficeWork;
 $('#workStats').onclick=e=>{const b=e.target.closest('[data-work-filter]');if(b){$('#workFilter').value=b.dataset.workFilter;renderOfficeWork();$('.work-queue').scrollIntoView({behavior:'smooth',block:'start'});}};

 let pending=null;
 const feedback=(text,bad=false)=>{
  const el=$('#jobFeedback');el.textContent=text;el.hidden=!text;el.dataset.error=String(bad);
  if(bad)el.scrollIntoView({block:'nearest'});
 };
 $('#officeJobForm').onsubmit=async e=>{
  e.preventDefault();
  const form=e.currentTarget,b=$('#createOfficeJob');if(b.disabled)return;
  const request=$('#jobRequest').value.trim(),role=$('#jobRole').value,priority=$('#jobPriority').value;
  try{
   const title=erpTitle($('#jobTitle').value);
   if(!request)throw Error('Anh nhập yêu cầu phân tích.');
   const same=pending&&pending.title===title&&pending.request===request&&pending.role===role&&pending.priority===priority;
   if(!same)pending={id:jobId(),title,request,role,priority};
   b.disabled=true;feedback('Đang lưu nháp…');
   const {job}=await workPost('/api/office/job',pending);
   if(job.title!==title||job.role!==role||job.request!==request||job.priority!==priority)throw Error('Chưa xác nhận đúng nội dung và người nhận.');
   pending=null;form.reset();feedback('Đã lưu · '+flowLabel[job.stage]+' · '+job.id);
   $('#workFilter').value=effectiveStage(job);
   recordAssignment({...job,source:'work'});
   renderOfficeWork();await loadOfficeWork();
   const match=$$('[data-studio-job]').find(el=>el.dataset.studioJob===job.id);
   if(match&&page==='work'){match.setAttribute('tabindex','-1');match.focus({preventScroll:true});match.scrollIntoView({block:'center'})}
   toast(job.stage==='draft'?'Đã lưu nháp. Anh chọn Duyệt & giao việc để gửi.':flowLabel[job.stage]);
  }catch(err){feedback(err.message+(pending?' Thử lại với cùng nội dung để kiểm tra mã đã gửi.':''),true)}
  finally{b.disabled=false}
 };
 $('#officeQueue').onclick=async e=>{
  const b=e.target.closest('[data-job-action]');if(!b||b.disabled)return;
  const action=b.dataset.jobAction,id=b.dataset.jobId,note=document.getElementById('note-'+id)?.value.trim()||'';
  const current=officeJobs.find(j=>j.id===id);
  if(!officeVerified||!current){toast('Hãy làm mới để xác minh lại nhiệm vụ.');return}
  if(action==='return'&&!note){toast('Anh hãy ghi lý do yêu cầu làm lại.');return;}
  const controls=[...b.parentElement.querySelectorAll('button')];
  controls.forEach(c=>c.disabled=true);
  try{
   const {job}=await workPost(action==='cancel'?'/api/office/cancel':'/api/office/decision',{id,action,note,revision:current.revision});
   if(job.stage!==({approve:'queued',return:'draft',accept:'accepted',cancel:'cancelled'})[action])throw Error('Office chưa xác nhận trạng thái mới.');
   $('#workFilter').value='all';feedback('');
   recordAssignment({...job,source:'work'});renderOfficeWork();
   toast(({approve:officePaused?'Đã duyệt. AI đang tạm dừng nhận việc.':'Đã duyệt, chờ ChatGPT nhận việc.',accept:'Đã nghiệm thu kết quả.',return:'Đã trả về chờ duyệt lại.',cancel:'Đã hủy yêu cầu.'})[action]);
   await loadOfficeWork();
  }catch(err){toast(err.message);await loadOfficeWork(id)}
 };
 $('#copyWorkPrompt').onclick=async()=>{try{await navigator.clipboard.writeText('Hãy dùng kết nối Arden AI Office để đọc tối đa 10 yêu cầu đã duyệt bằng get_office_queue. Nhận từng việc bằng claim_office_job, ghi nhớ revision và plan, đọc bản sao ERP Google Sheets ID SAMPLE_ERP_SHEET_ID, phân tích đầy đủ các vai trò trong plan rồi nộp complete_office_job kèm revision. Đọc lại kết quả, chỉ báo thành công nếu đã lưu và chờ chủ xưởng nghiệm thu. Không sửa Sheets, không gửi email, không phát hành VAT.');toast('Đã sao chép. Dán vào ChatGPT để yêu cầu xử lý.');}catch{toast('Không thể sao chép tự động. Hãy yêu cầu ChatGPT xử lý hàng đợi Arden.');}};
 setInterval(()=>{if(!document.hidden&&!document.activeElement?.matches('textarea,input,select')){if(['overview','work','tasks'].includes(page))loadOfficeWork();if(['overview','marketing','tasks'].includes(page))loadMarketingWork();if(page==='overview')refreshRoom();}},45000);

}
const assignTask=initAssignment({agents:AGENTS,post:workPost,refresh:refreshAssignments,showJob,flowLabel,record:recordAssignment,paused:()=>officePaused});
const conversations=createConversations({agents:amap,desks,portrait,esc,fmt,flowLabel,showJob,
 getJobs:currentRemoteJobs,refresh:async()=>{await Promise.all([loadOfficeWork(),loadMarketingWork(),refreshRoom()])},
 loaded:()=>[officeOK,marketingOK,meetingOK,controlOK].every(Boolean),
 post:workPost,record:recordAssignment,
 schedule:{work:'Giám sát ERP hằng giờ',marketing:'Marketing lúc 08:15 mỗi ngày (giờ Việt Nam)'}
});
initWorkshop({navigate,chat:(id,text)=>conversations.open(id,text),ledger:(mode,code)=>{targetLedger(mode,code);navigate('ledger')}});
initCockpit({agents:AGENTS,chat:(id,prefill)=>conversations.open(id,prefill),prepare:a=>{
 navigate('work');$('#jobRole').value=a.role;$('#jobTitle').value=a.title;$('#jobPriority').value=a.priority;$('#jobRequest').value=a.request;$('#jobTitle').focus();toast('Đã điền nháp. Kiểm tra nội dung, lưu rồi duyệt nếu phù hợp.');
}});initStudio();initControl(navigate,setRooms);initMeet();initDispatch();initHR(a=>{navigate('work');$('#jobRole').value='hr';$('#jobTitle').value=a.title;$('#jobPriority').value='normal';$('#jobRequest').value=a.request;$('#jobTitle').focus();});initWatch();initLedger();initOfficeWork();initERP();initCRM();initOperations(a=>{navigate('work');$('#jobRole').value=a.role;$('#jobTitle').value=a.title;$('#jobPriority').value=a.priority;$('#jobRequest').value=a.request;$('#jobTitle').focus();toast('Đã điền nháp. Kiểm tra, lưu và duyệt nếu phù hợp.');});initExecutive(a=>{
 navigate('work');$('#jobRole').value=a.role;$('#jobTitle').value=a.title;$('#jobPriority').value=a.severity==='urgent'?'urgent':'normal';
 $('#jobRequest').value=a.sourceLabel+': '+a.value+' (báo cáo '+new Date(a.readAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+'). '+a.action+' Đọc lại nguồn ERP mới nhất, chỉ phân tích và đề xuất, không sửa Sheets, không gửi email hoặc phát hành VAT. Nêu nguồn và kết quả cần chủ xưởng xác nhận.';
 $('#jobTitle').focus();toast('Đã điền nháp; kiểm tra nội dung rồi lưu và duyệt nếu phù hợp.');
});initMarketing((jobs)=>{marketingOK=!!jobs;marketingJobs=jobs||[];updateStats();renderDetail();renderAgents();});render();renderConnections();visitOfficeLink();checkApi();
function startFloor(){
 if(office||$('#sceneLoading').dataset.error)return;
 office=createOffice({
  container:$('#sceneCanvas'),labels:$('#agentLabels'),agents:AGENTS,onSelect:selectAgent,onZone:visitZone,onMovement:movement,
  onReady:(software)=>{
   $('#sceneLoading').hidden=true;
   if(software)$('#qualityToggle').textContent='Canvas 3D · Tự động';
  },
  onError:()=>{
   $('#sceneLoading').textContent='Thiết bị chưa hỗ trợ 3D. Dùng danh sách nhân viên.';
   $('#sceneLoading').dataset.error='true';setView('list');toast('Chưa khởi tạo được 3D. Đã chuyển sang danh sách.');
  }
 });
 if(office){if(quality==='low'){office.quality(quality);$('#qualityToggle').textContent='Đồ họa tiết kiệm'}office.select(selected);updateStats()}
}
