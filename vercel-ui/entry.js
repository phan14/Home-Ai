import {initTalk} from './talk.js?v=2';
import {agents} from './team.js';
import {rooms,desks} from './v30/floor.js?v=22';
const $=id=>document.getElementById(id);
const roster=rooms.flatMap(r=>r.staff);
const people=new Map(agents.map(a=>[a.id,a]));
const officeURL='OFFICE_URL/';
let selected='director',zone='all',model=null,picture=null;
const controls=new Map();
function highlight(id){
 zone=id;
 for(const [key,button] of controls)button.setAttribute('aria-pressed',String(id===key));
}
function person(id,focus=true){
 const a=people.get(id);
 if(!a)return;
 selected=a.id;
 const room=desks[id].room;
 $('person').value=id;
 $('name').textContent=a.name;
 $('dept').textContent=a.dept;
 $('desc').textContent=a.desc;
 $('counter').textContent=(roster.indexOf(id)+1)+' / '+roster.length;
 $('privateChat').href=officeURL+'#chat/'+id;
 $('privateJob').href=officeURL+'#assign/'+id;
 $('assign').href=officeURL+'#assign/'+id;
 $('card').style.setProperty('--tint',room.wall);
 $('card').style.setProperty('--ink',room.color);
 $('monogram').textContent=a.short;
 let src;
 try{if(picture)src=picture(id)}catch{src=null}
 $('picture').hidden=!src;$('monogram').hidden=!!src;
 if(src)$('picture').src=src;
 model?.select(id);
 if(focus){highlight(room.id);model?.focus(id)}
}
function roomView(id){
 const room=rooms.find(r=>r.id===id);
 if(!room&&id!=='all')return;
 highlight(id);
 if(room&&!room.staff.includes(selected))person(room.staff[0],false);
 model?.zone(id);
}
for(const r of [{id:'all',title:'Toàn cảnh',color:'#244e42'},...rooms]){
 const b=document.createElement('button');
 b.type='button';b.textContent=r.title;b.style.setProperty('--room',r.color);
 b.onclick=()=>roomView(r.id);
 controls.set(r.id,b);$('zones').append(b);
 if(!r.staff)continue;
 const group=document.createElement('optgroup');group.label=r.title;
 for(const id of r.staff)group.append(new Option(people.get(id).name,id));
 $('person').append(group);
}
$('person').onchange=e=>person(e.target.value);
function change(step){person(roster[(roster.indexOf(selected)+step+roster.length)%roster.length])}
$('next').onclick=()=>change(1);$('prev').onclick=()=>change(-1);
$('reset').onclick=()=>roomView('all');
$('plus').onclick=()=>model?.zoom(1.21);
$('minus').onclick=()=>model?.zoom(1/1.21);
highlight('all');person(selected,false);
const talk=initTalk();
function talkWith(id){
 if(!people.has(id))return;
 if(id!==selected)person(id);
 talk.open(people.get(id));
}
$('chat').onclick=()=>talkWith(selected);
function openFromLink(){
 const match=location.hash.match(/^#chat\/([a-z]+)$/);
 if(match&&people.has(match[1])&&!$('talk').open){
  talkWith(match[1]);
 }
}
window.addEventListener('hashchange',openFromLink);
openFromLink();
function unavailable(){
 $('hint').textContent='Chọn nhân viên trong danh sách để giao việc.';
 $('stage').classList.add('unavailable');
}
try{
 const {createOffice,portrait}=await import('./v30/office.js');
 picture=portrait;
 model=createOffice({container:$('scene'),labels:$('labels'),agents,onSelect:id=>{person(id);talkWith(id)},onZone:roomView,
  onReady:()=>{$('hint').textContent='Chọn phòng hoặc nhân viên · Kéo để xoay'},
  onMovement:mode=>{$('hint').textContent=mode==='enter'?'Nhân viên đang về bàn':'Chọn phòng hoặc nhân viên · Kéo để xoay'},
  onError:unavailable});
 person(selected,false);
 talk.updatePortrait();
 if(zone!=='all')model?.zone(zone);
}catch(error){console.error('Office 3D',error.message);unavailable()}
