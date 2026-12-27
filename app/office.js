import * as THREE from 'three';
import { OrbitControls } from '/vendor/OrbitControls.js';
import { CanvasRenderer } from '/canvas-renderer.js?v=21';
const P=(x,y,z)=>new THREE.Vector3(x,y,z);
const CUBE=new THREE.BoxGeometry(1,1,1), SPHERE=new THREE.SphereGeometry(1,12,8), CYLINDER=new THREE.CylinderGeometry(1,1,1,12), CAPSULE=new THREE.CapsuleGeometry(.5,1,4,8);
const mat=(color,opts={})=>new THREE.MeshStandardMaterial({color,roughness:.72,metalness:.04,...opts});
const materials={wall:mat('#fff9f1'),trim:mat('#a5b7b0'),metal:mat('#506364',{metalness:.65,roughness:.36}),black:mat('#263237'),dark:mat('#25444a'),wood:mat('#ae835d'),desk:mat('#e0b98b'),white:mat('#eeede4'),monitor:mat('#192d38',{roughness:.27}),screen:mat('#6d9eae',{emissive:'#365d6d',emissiveIntensity:.45,roughness:.25}),teal:mat('#378a82'),leather:mat('#514d48'),chair:mat('#344f51'),glass:mat('#b8dce1',{transparent:true,opacity:.24,roughness:.12,metalness:.05,depthWrite:false}),leaf:mat('#4a7651'),leaf2:mat('#77925c'),pot:mat('#f0e6d1'),soil:mat('#595348'),fabric:mat('#546e76'),paper:mat('#f6f7ef'),machine:mat('#e1e2d9'),cream:mat('#e9dfc9'),cloth:mat('#a7b7b3'),light:mat('#fff4cf',{emissive:'#f8e1a5',emissiveIntensity:.8}),rug:mat('#7caba4'),floorEdge:mat('#5e7775')};
function mesh(g,m,pos,scale,parent,rot=0,cast=true){const o=new THREE.Mesh(g,m);o.position.copy(pos);o.scale.set(...scale);o.rotation.y=rot;o.castShadow=cast;o.receiveShadow=true;parent.add(o);return o;}
function box(parent,x,y,z,w,h,d,m,rot=0,cast=true){return mesh(CUBE,m,P(x,y,z),[w,h,d],parent,rot,cast);}
function sphere(parent,x,y,z,w,h,d,m,cast=true){return mesh(SPHERE,m,P(x,y,z),[w,h,d],parent,0,cast);}
function cyl(parent,x,y,z,r,h,m,rotZ=0){let o=mesh(CYLINDER,m,P(x,y,z),[r,h,r],parent);o.rotation.z=rotZ;return o;}
function group(parent,x=0,y=0,z=0,rot=0){let o=new THREE.Group();o.position.set(x,y,z);o.rotation.y=rot;parent.add(o);return o;}
function lineBetween(parent,a,b,r,m){const dir=new THREE.Vector3().subVectors(b,a),o=mesh(CYLINDER,m,a.clone().add(b).multiplyScalar(.5),[r,dir.length(),r],parent);o.quaternion.setFromUnitVectors(P(0,1,0),dir.normalize());return o;}
function sign(parent,label,x,y,z,w=2.5,h=.4,rotation=0,dark=true){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle=dark?'#2a4947':'#dce2db';ctx.fillRect(0,0,512,128);ctx.fillStyle=dark?'#f2f7ee':'#3c6159';ctx.font='bold 45px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,65,480);let t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;let face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide}));face.position.set(x,y,z);face.rotation.y=rotation;parent.add(face);}
function plant(p,x,z,size=.8){let g=group(p,x,0,z);cyl(g,0,.24*size,0,.22*size,.45*size,materials.pot);cyl(g,0,.47*size,0,.18*size,.04,materials.soil);for(let j=0;j<6;j++){const t=j*1.04,r=.3*size;lineBetween(g,P(0,.42*size,0),P(Math.cos(t)*r,1.04*size,Math.sin(t)*r),.017*size,materials.leaf);const leaf=sphere(g,Math.cos(t)*r,.91*size,Math.sin(t)*r,.18*size,.3*size,.08*size,j%2?materials.leaf:materials.leaf2);leaf.rotation.z=.6*Math.sign(Math.cos(t));}return g}
function chair(p,x,z,rot=0,swivel=true){let g=group(p,x,0,z,rot);if(swivel){cyl(g,0,.25,0,.055,.46,materials.metal);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;lineBetween(g,P(0,.08,0),P(Math.cos(a)*.33,.08,Math.sin(a)*.33),.025,materials.black);sphere(g,Math.cos(a)*.33,.07,Math.sin(a)*.33,.055,.07,.055,materials.black)}}else for(let a of [-1,1])for(let b of [-1,1])box(g,a*.2,.23,b*.20,.045,.46,.045,materials.metal);
 box(g,0,.49,0,.54,.12,.52,materials.chair);box(g,0,.84,-.24,.55,.61,.11,materials.chair);for(let a of [-1,1]){box(g,a*.32,.64,-.025,.04,.30,.04,materials.metal);box(g,a*.32,.78,.0,.085,.055,.30,materials.black);}return g;}
function cabinet(p,x,z,w=1.3,rot=0,h=1.05){let g=group(p,x,0,z,rot);box(g,0,h/2,0,w,h,.46,materials.wood);box(g,0,h+.025,0,w+.035,.052,.49,materials.desk);for(let i=0;i<3;i++){let y=h*(i+.5)/3;box(g,0,y,.237,w-.075,h/3-.035,.025,materials.white);box(g,0,y,.261,.24,.04,.032,materials.metal);}return g;}
const hueCache={};function colored(c){return hueCache[c]||(hueCache[c]=mat(c))}
function meeting(p,x,z){let g=group(p,x,0,z);box(g,0,.025,0,3.4,.03,2.55,materials.rug,0,false);box(g,0,.78,0,2.65,.12,1.16,materials.desk);for(let a of [-1,1]){box(g,a*.97,.40,0,.14,.7,.8,materials.metal);for(let b of [-1,1])chair(g,a*.81,b*1.11,b>0?Math.PI:0,false);}box(g,-.75,.849,0,.34,.035,.45,materials.paper);box(g,.52,.85,0,.42,.035,.38,materials.black);box(g,.87,.86,.12,.20,.024,.15,materials.paper);}
function machine(p,x,z,rot=0,variant=0){let g=group(p,x,0,z,rot);box(g,0,.77,0,1.36,.09,.82,materials.cream);for(let a of [-1,1]){box(g,a*.57,.39,0,.075,.74,.70,materials.metal);box(g,a*.57,.16,.0,.075,.045,.8,materials.metal);}box(g,0,.18,0,1.12,.055,.055,materials.metal);box(g,.2,.85,.07,.78,.08,.31,materials.machine);box(g,.47,1.02,.07,.24,.32,.30,materials.machine);box(g,.12,1.19,.07,.74,.20,.29,materials.machine);box(g,-.19,1.06,.07,.14,.27,.225,materials.machine);box(g,.54,1.11,.07,.045,.19,.19,materials.teal);cyl(g,-.19,.95,.07,.014,.19,materials.metal);cyl(g,.36,1.39,.26,.035,.33,materials.metal);cyl(g,.36,1.50,.26,.082,.17,colored(variant%2?'#c8c9c2':'#4d6372'));cyl(g,.59,1.05,.07,.09,.06,materials.black,Math.PI/2);box(g,-.12,.83,-.13,.46,.018,.35,colored(['#778f9b','#a2b0a0','#d9c8ad','#6e7380'][variant%4]));box(g,.16,.16,-.15,.32,.055,.19,materials.dark);return g;}
function fabricRack(p,x,z,rot=0){let g=group(p,x,0,z,rot);for(let a of [-1,1])for(let b of [-1,1])box(g,a*.77,1.04,b*.32,.065,2.08,.065,materials.metal);for(let i=0;i<3;i++){let h=.16+i*.67;box(g,0,h,0,1.62,.075,.74,materials.wood);for(let j=0;j<3;j++){let o=cyl(g,-.5+j*.5,h+.19,0,.145,.62,colored(['#a8b5b1','#59777d','#b9aa8d','#586876','#494f5d','#c3c4b5'][(i*3+j)%6]));o.rotation.x=Math.PI/2;cyl(g,-.5+j*.5,h+.19,.32,.055,.03,materials.cream,0).rotation.x=Math.PI/2;}}}
function clothesRack(p,x,z,rot=0){let g=group(p,x,0,z,rot);for(let a of [-1,1]){box(g,a*.9,.95,0,.07,1.9,.07,materials.metal);box(g,a*.9,.08,0,.1,.1,.55,materials.black);}box(g,0,1.82,0,1.92,.07,.07,materials.metal);for(let i=0;i<6;i++){const X=-.72+i*.28;let T=group(g,X,1.63,0,.18);lineBetween(T,P(0,.15,0),P(0,.01,0),.02,materials.metal);let m=colored(['#edf0e9','#597b88','#7b8d75','#e2d6bd','#68777b','#45656a'][i]);box(T,0,-.32,0,.42,.58,.085,m);box(T,-.24,-.16,0,.14,.24,.10,m,.15);box(T,.24,-.16,0,.14,.24,.10,m,-.15);box(T,0,-.03,.047,.12,.06,.018,materials.white);}}
function storageBox(p,x,y,z,w=.65,h=.4,d=.55){let m=colored('#b6a080');box(p,x,y+h/2,z,w,h,d,m);box(p,x,y+h+.015,z,w+.018,.045,d+.018,colored('#cab59a'));box(p,x,y+h*.6,z+d/2+.002,w*.38,.11,.004,materials.paper,0,false);}
function batchStatic(root){
 root.updateMatrixWorld(true);
 const meshes=[];root.traverse(o=>{if(o.isMesh&&[CUBE,SPHERE,CYLINDER,CAPSULE].includes(o.geometry)&&!o.material.transparent)meshes.push(o)});
 const by=new Map();
 for(let o of meshes){const k=o.geometry.uuid+'|'+o.material.uuid+'|'+o.castShadow; if(!by.has(k))by.set(k,[]);by.get(k).push(o);}
 for(let arr of by.values()){if(arr.length<3)continue;const instance=new THREE.InstancedMesh(arr[0].geometry,arr[0].material,arr.length);instance.castShadow=arr[0].castShadow;instance.receiveShadow=true;arr.forEach((o,i)=>{instance.setMatrixAt(i,o.matrixWorld);o.removeFromParent()});instance.instanceMatrix.needsUpdate=true;root.add(instance);}
}
import {rooms,desks,journey,startPath,planMeeting,roomAt} from './floor.js?v=22';
import {figure,pose,portraitOf} from './staff.js?v=21';
export {rooms,desks};
export const portrait=id=>portraitOf(id,CanvasRenderer);
let shadowMat;
function shadow(root,x,z,w,d,y=.032){
 if(!shadowMat){
  const c=document.createElement('canvas');c.width=c.height=96;
  const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(48,48,0,48,48,48);
  grad.addColorStop(0,'rgba(39,31,26,.37)');grad.addColorStop(.5,'rgba(42,32,27,.17)');grad.addColorStop(1,'rgba(65,42,23,0)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  shadowMat=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false});
 }
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,d),shadowMat);
 plane.position.set(x,y,z);plane.rotation.x=-Math.PI/2;root.add(plane);return plane;
}
function workstation(root,d){
 const {x,z,side,room,id}=d,desk=group(root,x,0,z+.83),accent=colored(room.color);
 shadow(root,x,z+.61,3.1,2.02);shadow(root,x,z,1.5,1.28);chair(root,x,z);
 const w=id==='director'?2.16:1.88;
 box(desk,0,.759,0,w,.088,.827,materials.desk);
 box(desk,0,.709,0,w-.065,.037,.784,materials.wood);
 for(const s of [-1,1])for(const b of [-1,1])box(desk,s*(w*.5-.118),.36,b*.30,.062,.72,.062,materials.metal);
 const rack=group(desk,side*(w*.5-.287),0,.018);
 box(rack,0,.354,0,.405,.665,.616,materials.white);
 for(const k of [.2,.4,.59]){
  box(rack,0,k,.316,.384,.174,.021,materials.paper);box(rack,0,k,.33,.128,.02,.01,materials.metal);
 }
 const screen=group(desk,side*.39,.8,.132,-side*.28);
 box(screen,0,.024,0,.317,.051,.198,materials.black);
 box(screen,0,.201,0,.074,.357,.045,materials.metal);
 box(screen,0,.391,0,.706,.442,.056,materials.monitor);
 box(screen,0,.391,-.033,.665,.395,.013,materials.screen);
 for(let i=0;i<4;i++)box(screen,-.097,.513-i*.073,-.041,.246+(i%2)*.101,.021,.006,materials.white);
 for(let i=0;i<3;i++)box(screen,.115+i*.063,.262+i*.035,-.041,.049,.088+i*.07,.006,i===1?accent:materials.white);
 box(screen,0,.391,.032,.061,.057,.015,materials.trim);
 box(desk,.014,.818,-.286,.504,.027,.181,materials.black);
 for(let i=0;i<3;i++)box(desk,.012,.836,-.33+i*.05,.45,.008,.029,materials.metal);
 sphere(desk,-side*.328,.826,-.284,.052,.029,.084,materials.paper);
 for(let i=0;i<3;i++)box(desk,-side*.622,.82+.037*i,.021,.276,.036,.38,i===2?accent:i?materials.paper:materials.wood,i*.082);
 cyl(desk,side*.744,.892,-.21,.067,.159,materials.cream);
 cyl(desk,side*.744,.975,-.21,.059,.006,materials.leather);
}
function binders(root,x,z,count,accent){
 for(let i=0;i<count;i++){
  const m=[materials.white,accent,materials.dark,materials.teal][i%4];
  box(root,x+i*.109,1.25,z,.094,.36,.25,m);
  box(root,x+i*.109,1.22,z+.129,.044,.122,.012,materials.cream);
 }
}
function plants(root,x,z,h){
 plant(root,x,z,h);shadow(root,x,z,h*1.05,h*.98);
}
function poster(root,x,z,color,second,style){
 const p=group(root,x,1.53,z);
 box(p,0,0,0,1.02,1.3,.082,materials.wood);box(p,0,0,.048,.943,1.22,.026,materials.paper);
 if(style===0){
  cyl(p,-.09,.126,.071,.31,.018,color).rotation.x=Math.PI*.5;
  box(p,.132,-.162,.086,.424,.485,.012,second);
 }else{
  for(let i=0;i<4;i++)box(p,-.32+i*.207,-.287+i*.076,.092,.132,.316+i*.152,.018,i%2?color:second);
  box(p,0,.415,.084,.738,.048,.018,materials.dark);
 }
}
// Each suite is an independent, batched cutaway. Hide neighbouring rooms at
// the end of a camera move, keeping the corridor clear for animated walks.
function buildFloor(parent){
 const building=group(parent);building.userData.building=true;
 const common=group(building),suites=new Map();
 box(common,0,-.37,0,23.92,.43,14.56,materials.floorEdge);
 box(common,0,-.127,0,23.78,.082,14.42,materials.dark);
 box(common,0,-.04,0,23.42,.107,1.93,colored('#587576'));
 for(let i=0;i<23;i++)box(common,i-11,.016,0,.987,.008,1.89,colored(i%2?'#809995':'#879f9a'),0,false);
 for(const side of [-1,1]){
  box(common,0,.022,side*.79,23.38,.012,.044,materials.paper,0,false);
  box(common,side*11.739,.182,0,.124,.38,1.984,materials.wall);
 }
 batchStatic(common);
 for(const r of rooms){
  const root=group(building);suites.set(r.id,root);
  const g=group(root,r.x,0,r.z),accent=colored(r.color),bg=colored(r.wall);
  const back=r.z<0,edge=back?2.989:-2.989;
  // Coloured textile flooring, oak border and a matching inlaid threshold.
  box(g,0,-.138,0,7.77,.2,6.14,accent);
  box(g,0,-.028,0,7.73,.064,6.042,materials.desk);
  box(g,0,.006,0,7.36,.016,5.704,bg,0,false);
  box(g,0,.016,edge,1.91,.022,.193,accent,0,false);
  for(const side of [-1,1]){
   box(g,side*3.605,.015,0,.045,.007,5.57,accent,0,false);
   box(g,0,.015,side*2.771,7.216,.007,.044,accent,0,false);
   // Side walls use frosted glazing above an opaque skirting. Paired
   // dividers are deliberately separate so either room can stand alone.
   const x=side*3.806;
   box(g,x,.382,0,.153,.768,6.04,materials.wall);
   box(g,x,.804,0,.166,.08,6.04,accent);
   box(g,x,1.34,0,.044,.985,5.966,materials.glass);
   for(const k of [-2.946,-.97,.97,2.946])box(g,x,1.324,k,.09,1.057,.075,materials.dark);
   box(g,x,1.864,0,.116,.084,6.013,accent);
   const dx=side*2.37;
   box(g,dx,.255,edge,2.828,.508,.129,materials.wall);
   box(g,dx,.536,edge,2.862,.08,.156,accent);
   for(const k of [-1,1])box(g,dx+k*1.378,.679,edge,.075,1.361,.113,materials.metal);
   box(g,dx,.952,edge,2.718,.756,.049,materials.glass);
   box(g,dx,1.342,edge,2.834,.071,.089,accent);
   box(g,side*.978,.827,edge,.122,1.656,.162,accent);
   box(g,side*.978,1.687,edge,.136,.068,.172,materials.light);
  }
  if(back){
   box(g,0,1.324,-3.033,7.785,2.65,.14,bg);
   box(g,0,.147,-2.944,7.768,.213,.056,materials.white);
   for(const side of [-1,1]){
    const x=side*2.583;
    box(g,x,1.638,-2.931,2.215,1.594,.08,materials.white);
    for(const k of [-1,1])box(g,x+k*.528,1.644,-2.879,1.002,1.468,.035,colored('#b5d9e1'));
    box(g,x,1.775,-2.845,2.216,.064,.059,materials.white);
    box(g,x,.825,-2.82,2.335,.078,.243,materials.desk);
   }
   for(let i=0;i<16;i++)box(g,-1.213+i*.162,1.305,-2.931,.098,2.607,.065,materials.wood);
   sign(g,'A R D E N',0,1.931,-2.861,1.975,.49);
  }else{
   box(g,0,.105,3.012,7.653,.209,.127,materials.wall);
   box(g,0,.239,3.012,7.661,.059,.131,accent);
  }
  for(const id of r.staff)workstation(root,desks[id]);
  plants(g,3.282,2.431,1.03);plants(g,-3.304,-2.302,1.175);
  if(r.id==='marketing'){
   clothesRack(g,-2.6,2.42,0);
   poster(g,-2.55,-2.773,accent,materials.teal,0);
   // Photo studio: backdrop, product display and a tripod.
   box(g,2.001,.951,1.923,2.079,1.829,.071,bg);
   box(g,2.001,.037,1.278,2.08,.054,1.31,bg);
   const top=group(g,2,1.664,1.794);
   box(top,0,-.45,0,.619,.835,.057,accent);box(top,0,-.051,0,.197,.092,.07,materials.paper);
   for(const s of [-1,1])box(top,s*.378,-.254,0,.196,.39,.067,accent).rotation.z=s*.498;
   const tripod=group(g,1.202,0,.66);
   for(let i=0;i<3;i++)lineBetween(tripod,P(0,1.26,0),P(Math.cos(2.094*i)*.308,.03,Math.sin(2.094*i)*.308),.022,materials.metal);
   box(tripod,0,1.371,0,.399,.239,.211,materials.monitor);
   cyl(tripod,0,1.371,.157,.095,.144,materials.black).rotation.x=1.571;
  }else if(r.id==='finance'){
   cabinet(g,1.99,1.827,2.076);binders(g,1.237,1.856,9,accent);plant(g,2.752,1.87,.45).position.y=1.081;
   poster(g,2.55,-2.766,accent,materials.dark,1);
  }else if(r.id==='tech'){
   machine(g,1.798,1.742,0,1);fabricRack(g,3.29,-.44,-1.57);
   for(let i=0;i<3;i++)storageBox(g,2.789,i*.41,1.788,.479,.409,.416);
  }else if(r.id==='board'){
   meeting(g,1.27,4.32-r.z);
   shadow(g,1.27,.32,4.265,3.146,.063);
   cabinet(g,-2.057,2.49,2.053);binders(g,-2.886,2.481,6,accent);
   sign(g,'A R D E N',-1.641,1.338,2.506,1.098,.426);
  }else if(r.id==='factory'){
   fabricRack(g,-3.35,.054,Math.PI/2);
   machine(g,3.293,-.222,-Math.PI/2,0);
   for(let i=0;i<3;i++)storageBox(g,3.336,.418*i,1.16,.6,.417,.56);
  }else{
   clothesRack(g,-3.378,.257,Math.PI/2);plants(g,3.326,-1.96,1.22);
  }
  batchStatic(root);
 }
 let shown='';
 return id=>{
  if(id===shown)return false;
  shown=id;common.visible=!id;
  for(const [key,node] of suites)node.visible=!id||key===id;
  return true;
 };
}
const allView={x:0,y:.93,z:0,width:25.48,height:17.48,yaw:.067,pitch:.935};
const boardView={x:1.27,y:1,z:4.32,width:5.36,height:4.36,yaw:.49,pitch:.586};
const seatPose=(id)=>({x:desks[id].x,z:desks[id].z,yaw:0,walk:0,stride:0,sit:1});

const ease=x=>x*x*(3-2*x);
export function createOffice({container,labels,agents,onSelect,onZone,onReady,onError,onMovement}){
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.05,145);
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const mobile=matchMedia('(max-width:720px)');
 let renderer,controls,observer,frame=0,disposed=false,quality='auto',selected='director',view='all',close='',hover='';
 const people={},buttons={},roomButtons={},states={};
 let playing=null,roll=0,meeting=null,flight=null,fit=allView,prev=0,elapsed=0,first=true,dirty=true;
 let W=0,H=0,visibleArea=true,offscreen=null,scale=1,frames=0,frameCost=0,suspended=false;
 const constrained=mobile.matches||navigator.connection?.saveData===true||(navigator.deviceMemory||8)<=4;
 try{
  try{
   const canvas=document.createElement('canvas'),options={antialias:!constrained,alpha:true,powerPreference:constrained?'low-power':'high-performance'};
   const context=canvas.getContext('webgl2',options);
   renderer=context?new THREE.WebGLRenderer({canvas,context,...options}):new CanvasRenderer();
  }
  catch{renderer=new CanvasRenderer()}
  renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  const canvas=renderer.domElement;container.appendChild(canvas);
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.enabled=!constrained&&!renderer.isSoftware;
  const sun=new THREE.DirectionalLight('#fff6e6',1.86);
  sun.position.set(-10,18,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-15,right:15,bottom:-15,top:15,near:.5,far:54});
  sun.shadow.normalBias=.019;sun.shadow.bias=-.00018;
  const fill=new THREE.DirectionalLight('#e4f9ff',.68);fill.position.set(8,5,3);
  scene.add(new THREE.HemisphereLight('#fffdf9','#e6dacc',1.81),sun,fill);
  const isolate=buildFloor(scene);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.422,.46,40),new THREE.MeshBasicMaterial({color:'#1d9281',side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;scene.add(ring);
  for(const a of agents){
   const h=figure(a.id);people[a.id]=h;states[a.id]='idle';h.root.userData.staffId=a.id;
   scene.add(h.root);h.shade=shadow(scene,0,0,1.4,1.06,.068);
   h.p=seatPose(a.id);
   const el=document.createElement('button');el.className='agent-label';el.dataset.agent=a.id;
   el.setAttribute('aria-label','Chọn '+a.name);el.innerHTML='<span class="dot green"></span>';
   el.append(a.short);el.onclick=()=>onSelect(a.id);
   labels.append(el);buttons[a.id]=el;
  }
  for(const r of rooms){
   const el=document.createElement('button');el.className='floorTag';
   el.style.setProperty('--room',r.color);
   const name=document.createElement('span'),count=document.createElement('b');
   name.textContent=r.title;count.textContent=r.staff.length+' AI';el.append(name,count);
   el.setAttribute('aria-label','Đến '+r.title+' · '+r.staff.length+' nhân viên');
   el.onclick=()=>onZone(r.id);labels.append(el);roomButtons[r.id]=el;
  }
  controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.18;
  controls.enablePan=true;controls.minPolarAngle=.25;controls.maxPolarAngle=1.34;controls.zoomSpeed=.82;controls.rotateSpeed=.65;
  controls.minZoom=.25;controls.maxZoom=17;
  controls.addEventListener('start',()=>{flight=null;dirty=true});
  controls.addEventListener('change',()=>{dirty=true});
  function zoomFor(f){return Math.min(17,Math.max(.25,Math.min(18*W/H/f.width,18/f.height)))}
  function look(f,instant=false){
   fit=f;
   const end=P(f.x,f.y,f.z);
   const offset=P(42*Math.cos(f.pitch)*Math.sin(f.yaw),42*Math.sin(f.pitch),42*Math.cos(f.pitch)*Math.cos(f.yaw));
   const to=end.clone().add(offset),zoom=zoomFor(f);
   if(instant||first||motion.matches){
    flight=null;camera.position.copy(to);controls.target.copy(end);camera.zoom=zoom;
    camera.updateProjectionMatrix();controls.update();dirty=true;return;
   }
   flight={origin:camera.position.clone(),target:controls.target.clone(),to,end,fromZoom:camera.zoom,zoom,progress:0};
  }
  function resolution(){
   if(!W||!H)return;
   const limit=quality==='low'?850000:constrained?1400000:3800000;
   const ratio=quality==='low'?1:Math.min(devicePixelRatio||1,constrained?1.35:renderer.isSoftware?1.6:1.8)*scale;
   renderer.setPixelRatio(Math.min(ratio,Math.sqrt(limit/(W*H))));renderer.setSize(W,H,false);dirty=true;
  }
  function resize(){
   const w=container.clientWidth,h=container.clientHeight;
   if(!w||!h)return;
   W=w;H=h;
   labels.classList.toggle('compactPlan',W<575);
   labels.classList.toggle('tinyPlan',W<390);
   for(const r of rooms)roomButtons[r.id].firstChild.textContent=W<575?r.compact:r.title;camera.left=-9*w/h;camera.right=-camera.left;camera.top=9;camera.bottom=-9;
   resolution();
   look(fit,true);
  }
  function select(id){
   selected=id;
   for(const [key,b] of Object.entries(buttons))b.classList.toggle('selected',id===key);
   dirty=true;
  }
  function setStatuses(obj){
   Object.assign(states,obj);dirty=true;
   for(const [id,st] of Object.entries(states)){
    const dot=buttons[id]?.firstChild;if(dot)dot.className='dot '+({running:'blue',queued:'amber',error:'red'}[st]||'green');
   }
  }
  function finish(){
   if(!playing)return;
   for(const r of playing.routes)people[r.id].p=r.sample(r.duration);
   const mode=playing.mode;playing=null;dirty=true;onMovement('');
   if(mode==='gather'&&meeting)look(boardView);
  }
  function play(mode,routes){
   roll=0;playing={mode,routes,total:Math.max(...routes.map(r=>r.duration+r.delay))};
   onMovement(mode);dirty=true;
   if(motion.matches)finish();
  }
  function entrance(){
   if(meeting)return;
   finish();
   play('enter',agents.map(({id},i)=>{
    const r=journey(startPath(id));
    const front=desks[id].room.z>0,far=front?desks[id].index>=2:desks[id].index<2;
    return {id,...r,delay:far?i%3*.066:.19+i%3*.061};
   }));
  }
  function home(){close='';view='all';look(allView)}
  function leave(){
   if(!meeting)return;
   finish();const roles=meeting.roles;meeting=null;home();
   play('return',planMeeting(roles,true));
  }
  function gather(r){
   if(meeting&&r.id===meeting.id){
    meeting=r;view='board';close='';
    if(!playing)look(boardView);
    return;
   }
   if(meeting){leave();finish()}
   finish();
   meeting=r;view='board';close='';look(allView);
   play('gather',planMeeting(r.roles));
  }
  function updateMeeting(r){if(meeting?.id===r.id){meeting=r;dirty=true}}
  function zone(value){
   leave();
   if(value==='all'){home();return}
   const r=rooms.find(r=>r.id===value);if(!r)return;
   view=value;close='';
   look({x:r.x,y:1.02,z:r.z,width:9.59,height:7.72,yaw:r.x>0?-.185:.185,pitch:.786});
  }
  function focus(id){
   if(playing&&playing.mode!=='gather')finish();
   const d=desks[id];if(!d)return;select(id);
   if(meeting&&meeting.roles.includes(id)){if(!playing)look(boardView);return}
   leave();view=d.room.id;close=id;
   look({x:d.x,y:1.019,z:d.z+.166,width:3.46,height:2.92,yaw:-d.side*.47,pitch:.369});
  }
  const ray=new THREE.Raycaster(),mouse=new THREE.Vector2(),actors=Object.values(people).map(o=>o.root);
  const floorPlane=new THREE.Plane(P(0,1,0),0),contact=P(0,0,0);
  const visible=id=>people[id].root.visible;
  function floorHit(){
   if(view!=='all'||meeting||flight||playing?.mode==='return')return '';
   return ray.ray.intersectPlane(floorPlane,contact)&&roomAt(contact.x,contact.z)||'';
  }
  let down=null,pointTime=0,touches=new Set();
  function hit(e){
   const rect=canvas.getBoundingClientRect();
   mouse.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
   ray.setFromCamera(mouse,camera);
   const result=ray.intersectObjects(actors.filter(o=>o.visible),true);
   for(const {object} of result){
    let o=object;
    while(o&&o.visible&&!o.userData.staffId)o=o.parent;
    if(o?.visible&&o.userData.staffId)return o.userData.staffId;
   }
   // Small accessibility halo for distant figures and touch.
   let best='',radius=e.pointerType==='touch'?21:11;
   for(const [id,h] of Object.entries(people)){
    if(!visible(id))continue;
    const p=P(h.p.x,h.hips.position.y+.48,h.p.z).project(camera);
    const dist=Math.hypot((p.x-mouse.x)*W/2,(p.y-mouse.y)*H/2);
    if(dist<radius){best=id;radius=dist}
   }
   return best;
  }
  canvas.addEventListener('pointerdown',e=>{touches.add(e.pointerId);down=touches.size===1?[e.clientX,e.clientY]:null;hover='';dirty=true});
  canvas.addEventListener('pointerup',e=>{
   touches.delete(e.pointerId);
   const start=down;down=null;
   if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>6)return;
   const id=hit(e);if(id){onSelect(id);return}
   const zoneId=floorHit();if(zoneId)onZone(zoneId);
  });
  canvas.addEventListener('pointercancel',()=>{down=null;touches.clear()});
  canvas.addEventListener('pointermove',e=>{
   if(touches.size||e.pointerType==='touch'||e.timeStamp-pointTime<65)return;
   pointTime=e.timeStamp;hover=hit(e);canvas.style.cursor=hover||floorHit()?'pointer':'grab';dirty=true;
  });
  canvas.addEventListener('pointerleave',()=>{hover='';dirty=true});
  const vec=P(0,0,0);
  function place(el,x,y,z,spare=0){
   vec.set(x,y,z).project(camera);
   let left=(1+vec.x)*W/2,top=(1-vec.y)*H/2;
   el.hidden=left<3||left>W-3||top<13||top>H-10;
   if(el.hidden)return;
   el.style.left=Math.min(W-spare,Math.max(spare,left))+'px';el.style.top=Math.max(top,30)+'px';
  }
  function reserve(el,occupied){
   const left=parseFloat(el.style.left),bottom=parseFloat(el.style.top);
   const w=el.offsetWidth*.5,h=el.offsetHeight;
   if(occupied.some(q=>Math.abs(q.left-left)<w+q.w+3&&Math.abs(bottom-q.bottom)<Math.max(h,q.h)+3))el.hidden=true;
   else occupied.push({left,bottom,w,h});
  }
  function projectLabels(){
   const far=!close&&!meeting&&view==='all'&&camera.zoom<zoomFor(allView)*1.64;
   const inTransit=playing?.mode==='gather'||playing?.mode==='return'||flight&&meeting;
   const occupied=[];
   for(const r of rooms){
    const tag=roomButtons[r.id];tag.hidden=!far||!!inTransit;
    if(!tag.hidden){
     place(tag,r.x,r.z<0?2.04:1.18,r.z-2.61,tag.offsetWidth*.5+3);
     if(!tag.hidden)reserve(tag,occupied);
    }
   }
   const order=Object.keys(people).sort((a,b)=>Number(b===selected)-Number(a===selected));
   for(const id of order){
    const h=people[id],el=buttons[id];
    const show=id===hover||(inTransit?selected===id:meeting?meeting.roles.includes(id):close?close===id:far?selected===id:desks[id].room.id===view||view==='all');
    el.hidden=!show||!visible(id)||!!(far&&W<575&&!hover);
    if(el.hidden)continue;
    el.classList.toggle('speaking',meeting?.next===id);
    place(el,h.p.x,h.hips.position.y+1.076,h.p.z,48);
    if(!el.hidden)reserve(el,occupied);
   }
  }
  function animate(now){
   if(disposed)return;
   frame=0;
   if(document.hidden||!visibleArea||suspended){prev=0;return}
   frame=requestAnimationFrame(animate);
   if(!container.clientWidth||!container.clientHeight){prev=0;return}
   if(!W||!H)resize();
   if(first){first=false;if(!playing&&!meeting)entrance()}
   const moving=!!(playing||flight);
   const fps=!moving&&!dirty?(renderer.isSoftware||constrained||quality==='low'?7:16):renderer.isSoftware?20:quality==='low'?22:constrained?30:48;
   if(prev&&now-prev<1000/fps-1&&!dirty)return;
   const dt=prev?Math.min(.38,(now-prev)/1000):0;prev=now;elapsed+=dt;
   if(flight){
    const f=flight;f.progress=Math.min(1,f.progress+dt/.61);
    const t=ease(f.progress);
    camera.position.lerpVectors(f.origin,f.to,t);controls.target.lerpVectors(f.target,f.end,t);
    camera.zoom=f.fromZoom+(f.zoom-f.fromZoom)*t;
    camera.updateProjectionMatrix();
    if(t===1)flight=null;
    dirty=true;
   }
   controls.update();
   if(playing){
    roll+=dt*(playing.mode==='enter'?1:1.58);
    for(const r of playing.routes)people[r.id].p=r.sample(roll-r.delay);
    if(roll>=playing.total||motion.matches)finish();
    dirty=true;
   }
   if(motion.matches&&!dirty)return;
   const suite=view==='all'||flight||playing?'':view;
   if(isolate(suite)&&renderer.isSoftware)renderer.cache=null;
   let k=0;
   for(const [id,h] of Object.entries(people)){
    const show=!suite||(meeting?meeting.roles.includes(id):desks[id].room.id===suite);
    h.root.visible=h.shade.visible=show;
    if(id===selected)ring.visible=show;
    if(!show)continue;
    const p=h.p;pose(h,p,elapsed,k++*.778,states[id],meeting?.next===id&&!playing,motion.matches,camera.zoom*H>1330);
    h.shade.position.set(p.x,.068,p.z);
    if(id===selected)ring.position.set(p.x,.073,p.z);
   }
   const begin=performance.now();
   renderer.render(scene,camera);
   projectLabels();dirty=false;
   if(quality==='auto'&&moving){
    frameCost+=performance.now()-begin;
    if(++frames>=25){
     const cost=frameCost/frames,prior=scale;
     if(cost>34)scale=Math.max(.66,scale-.12);
     else if(cost<11)scale=Math.min(1,scale+.06);
     if(scale!==prior)resolution();
     frames=frameCost=0;
    }
   }
  }
  function resume(){
   if(disposed)return;
   if(document.hidden||!visibleArea||suspended){if(frame)cancelAnimationFrame(frame);frame=0;prev=0;return}
   dirty=true;if(!frame)frame=requestAnimationFrame(animate);
  }
  document.addEventListener('visibilitychange',resume);
  if(typeof IntersectionObserver!=='undefined'){
   offscreen=new IntersectionObserver(entries=>{visibleArea=entries[0].isIntersecting;resume()});
   offscreen.observe(container);
  }
  select(selected);resize();observer=new ResizeObserver(resize);observer.observe(container);
  resume();
  onReady(renderer.isSoftware===true);
  return {select,setStatuses,focus,zone,gather,updateMeeting,reset:()=>zone('all'),entrance,finish,
   zoom(factor){flight=null;camera.zoom=THREE.MathUtils.clamp(camera.zoom*factor,.25,17);camera.updateProjectionMatrix();dirty=true},
   quality(q){quality=q;scale=1;renderer.shadowMap.enabled=!constrained&&!renderer.isSoftware&&q!=='low';renderer.shadowMap.needsUpdate=true;resolution()},
   suspend(value){suspended=value;resume()},
   dispose(){disposed=true;cancelAnimationFrame(frame);offscreen?.disconnect();document.removeEventListener('visibilitychange',resume);observer.disconnect();controls.dispose();renderer.dispose()}
  };
 }catch(e){disposed=true;cancelAnimationFrame(frame);offscreen?.disconnect();observer?.disconnect();controls?.dispose();renderer?.dispose();console.error(e);onError?.(e);return null}
}
