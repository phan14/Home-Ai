// Metres, +Z faces the camera. Each office opens onto the same central aisle.
export const rooms=[
 {id:'marketing',title:'Marketing',compact:'Marketing',color:'#a44437',wall:'#f4c8b7',x:-7.8,z:-4,staff:['seo','media']},
 {id:'sales',title:'Kinh doanh',compact:'Kinh doanh',color:'#146960',wall:'#afdacb',x:0,z:-4,staff:['sales','care','orders','quotation']},
 {id:'finance',title:'Kế toán',compact:'Kế toán',color:'#885216',wall:'#f4dda4',x:7.8,z:-4,staff:['accounting','vat','audit']},
 {id:'tech',title:'Kỹ thuật',compact:'Kỹ thuật',color:'#385998',wall:'#bcd2ee',x:-7.8,z:4,staff:['engineering','quality','analytics']},
 {id:'board',title:'Phòng họp',compact:'Phòng họp',color:'#504674',wall:'#d6cce5',x:0,z:4,staff:['director']},
 {id:'factory',title:'Quản lý sản xuất',compact:'Sản xuất',color:'#466526',wall:'#ccddac',x:7.8,z:4,staff:['production','hr','materials','logistics']}
];
// Keep navigation, the model and the 3 × 2 plan on the same bounds.
export const roomWidth=7.8,roomDepth=6;
export function roomAt(x,z){
 return rooms.find(r=>Math.abs(x-r.x)<roomWidth/2-.05&&Math.abs(z-r.z)<roomDepth/2-.05)?.id;
}
export const desks={};
for(const room of rooms)room.staff.forEach((id,i)=>{
 const side=i%2?1:-1;
 const back=i<2;
 const x=room.x+side*(room.id==='board'?2.23:1.78);
 const z=room.id==='board'?3.5:room.z+(back?-1.37:1.14);
 desks[id]={id,room,x,z,side,index:i};
});
// Two pairs of seats. Enter each side of the table from the outside, not through the tabletop.
export const seats=[0,1,2,3].map(i=>({x:i%2?2.08:.46,z:i<2?3.21:5.43,yaw:i<2?0:Math.PI}));
const pt=(x,z)=>({x,z});
const door=(d,lane)=>pt(d.room.x+d.side*.39,lane);
const branch=d=>pt(d.room.x+d.side*.39,d.z);
const edge=d=>pt(d.x-d.side*.54,d.z);
export function startPath(id){
 const d=desks[id],sign=Math.sign(d.room.z);
 if(id==='director')return [pt(-.45,1.25),branch(d),edge(d),pt(d.x,d.z)];
 const near=d.index<2?sign>0:sign<0;
 return [pt(d.room.x+d.side*.39,sign*(near?.38:1.69)),branch(d),edge(d),pt(d.x,d.z)];
}
export function meetingPath(id,i){
 const d=desks[id],s=seats[i],right=i%2===1,aisle=right?3.23:-.67;
 const lane=d.room.z<0?-.29:.29;
 const from=id==='director'?[pt(d.x,d.z),edge(d),pt(-.97,3.5),pt(-.97,2.04)]:
  [pt(d.x,d.z),edge(d),branch(d),door(d,lane),pt(right?.4:-.4,lane),pt(right?.4:-.4,2.04)];
 return [...from,pt(aisle,2.04),pt(aisle,s.z),pt(s.x+(right?.53:-.53),s.z),pt(s.x,s.z)];
}
const lerp=(a,b,p)=>a+(b-a)*p;
const clamp=t=>Math.min(1,Math.max(0,t));
const ease=x=>x*x*(3-2*x);
export const turn=(a,b,p)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*p;
export function journey(path,fromSeat=false,fromYaw=0,toYaw=0){
 const nodes=path.filter((p,i)=>i===0||Math.hypot(p.x-path[i-1].x,p.z-path[i-1].z)>.001);
 const legs=[];let time=0,travel=0;
 for(let i=1;i<nodes.length;i++){
  const a=nodes[i-1],b=nodes[i],length=Math.hypot(b.x-a.x,b.z-a.z);
  const up=fromSeat&&i===1,down=i===nodes.length-1;
  const duration=up||down?.58:length/1.62;
  legs.push({a,b,yaw:Math.atan2(b.x-a.x,b.z-a.z),start:time,end:time+duration,duration,up,down,travel,length});
  time+=duration;travel+=length;
 }
 const sample=t=>{
  t=Math.max(0,Math.min(t,time));
  const index=legs.findIndex(l=>l.end>=t),leg=legs[index],{a,b,up,down,start,end,duration}=leg;
  const p=clamp((t-start)/duration),u=up||down?ease(p):p;
  let yaw=leg.yaw;
  if(up)yaw=turn(fromYaw,yaw,u);
  else if(down)yaw=turn(yaw,toYaw,ease(clamp(p*1.8)));
  else {
   const before=legs[index-1],after=legs[index+1];
   if(before&&t-start<.15)yaw=turn(before.yaw,yaw,.5+.5*(t-start)/.15);
   if(after&&end-t<.15)yaw=turn(yaw,after.yaw,.5-.5*(end-t)/.15);
  }
  const sit=down?ease(clamp((p-.35)/.65)):up?1-ease(clamp(p/.65)):0;
  return {x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),yaw,sit,walk:down||up?0:clamp(Math.min((t-(fromSeat?.58:0))*6,(time-.58-t)*6)),stride:(leg.travel+leg.length*p)*Math.PI/.54};
 };
 return {duration:time,sample};
}
// Reserve shared aisle space only during the meeting transition.
export function planMeeting(ids,returning=false){
 const routes=ids.map((id,i)=>{
  const path=meetingPath(id,i),yaw=seats[i].yaw;
  return {id,...journey(returning?path.reverse():path,true,returning?yaw:0,returning?0:yaw),delay:0};
 });
 const step=.075;
 const points=routes.map(r=>Array.from({length:Math.ceil(r.duration/step)+1},(_,i)=>r.sample(i*step)));
 const occupied=[];
 for(const [i,r] of routes.entries()){
  let wait=i*2;
  for(;wait<800;wait++){
   if(!points[i].some((p,j)=>occupied[j+wait]?.some(o=>(p.x-o.x)**2+(p.z-o.z)**2<.61**2)))break;
  }
  points[i].forEach((p,j)=>(occupied[j+wait]??=[]).push(p));
  r.delay=wait*step;
 }
 return routes;
}
