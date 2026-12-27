// Original articulated office figures. The profile uses the same model and palette as the scene.
import * as T from 'three';
const styles={
 // complexion, hair, cut, garment, fabric, undershirt, accessory
 director:['#e7ac84','#252130','part','suit','#203e50','#f6faf7','tie'],
 seo:['#ffcca5','#5b3027','bun','coat','#bd513d','#ffead3','gold'],
 media:['#d7936a','#262032','crop','tee','#344b6a','#9ddcd4','phones'],
 sales:['#ffca9f','#3e2226','wave','coat','#13877e','#fff2de','gold'],
 care:['#f5b493','#332438','bob','tee','#9562a1','#ffe8cb','phones'],
 orders:['#d69a78','#26262d','side','polo','#287089','#f8f5e8','badge'],
 quotation:['#efb58a','#452822','curl','suit','#7e5548','#f1e6cf','specs'],
 accounting:['#f6c6a2','#38202a','bob','coat','#ac723b','#fff8ea','specs'],
 vat:['#ffd1ab','#633b32','tail','polo','#238c85','#ffefd7','gold'],
 audit:['#cf9069','#34323b','part','suit','#39476a','#faf4e6','specs'],
 engineering:['#e6a77d','#222638','sweep','tee','#4167b5','#a7e2da','specs'],
 quality:['#f6bc96','#2f2427','bun','polo','#b95a61','#fff4e3','tape'],
 analytics:['#e6ab85','#482a29','wave','coat','#505494','#f5e5f1','specs'],
 production:['#d89a72','#272627','side','polo','#277461','#ffedbd','tape'],
 hr:['#fac7a1','#532c28','tail','coat','#cb7351','#fff9e7','gold'],
 materials:['#c8835d','#282330','curl','polo','#587446','#e2f4df','badge'],
 logistics:['#efaa7d','#30262b','crop','tee','#d27a2e','#ffdfab','badge']
};
export const palette=id=>styles[id];
const V=(x,y,z)=>new T.Vector3(x,y,z);
const shared=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:0});
const basic=new T.MeshBasicMaterial({color:0xffffff});
const ball=[new T.SphereGeometry(1,9,6),new T.SphereGeometry(1,22,16)];
const cube=new T.BoxGeometry(1,1,1);
const ref=new T.Vector3(),normal=new T.Vector3();
function group(parent,x=0,y=0,z=0){
 const q=new T.Group();q.position.set(x,y,z);parent?.add(q);return q;
}
function part(parent,geometry,c,x,y,z,w=1,h=1,d=1){
 const m=new T.Mesh(geometry,basic);m.userData.tint=new T.Color(c);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
}
// A vertical stack of elliptical sections, from the chin or hem upwards.
function surface(sections,n){
 const a=[],idx=[];
 for(const [i,[y,rx,rz,c=0]] of sections.entries()){
  for(let j=0;j<n;j++){
   const angle=2*Math.PI*j/n;
   a.push(rx*Math.sin(angle),y,c+rz*Math.cos(angle));
   if(i){const lo=(i-1)*n+j,next=(i-1)*n+(j+1)%n;idx.push(lo,next,lo+n,lo+n,next,next+n)}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
// Combine rigid costume components per joint, keeping articulation and reducing draw calls.
function weld(joint){
 const pieces=joint.children.filter(m=>m.isMesh);
 if(!pieces.length)return;
 const p=[],n=[],c=[],ix=[],nm=new T.Matrix3();
 for(const m of pieces){
  m.updateMatrix();nm.getNormalMatrix(m.matrix);
  const geom=m.geometry,{position,normal:vn}=geom.attributes,off=p.length/3,tint=m.userData.tint;
  for(let i=0;i<position.count;i++){
   ref.fromBufferAttribute(position,i).applyMatrix4(m.matrix);normal.fromBufferAttribute(vn,i).applyNormalMatrix(nm);
   p.push(ref.x,ref.y,ref.z);n.push(normal.x,normal.y,normal.z);c.push(tint.r,tint.g,tint.b);
  }
  if(geom.index)for(const i of geom.index.array)ix.push(off+i);
  else for(let i=0;i<position.count;i++)ix.push(off+i);
  m.removeFromParent();
 }
 const geom=new T.BufferGeometry();
 for(const [key,values] of [['position',p],['normal',n],['color',c]])geom.setAttribute(key,new T.Float32BufferAttribute(values,3));
 geom.setIndex(ix);geom.computeBoundingSphere();
 const batch=new T.Mesh(geom,shared);batch.castShadow=true;batch.receiveShadow=true;joint.add(batch);
}
export function figure(id,portrait=false){
 const [skin,hair,cut,outfit,cloth,lining,accessory]=styles[id];
 const long=['bun','tail','bob','wave'].includes(cut),jacket=['suit','coat'].includes(outfit),pants=jacket?'#293748':'#35435a';
 const shade=(c,l)=>new T.Color(c).multiplyScalar(l);
 const hairHi=shade(hair,1.65),fold=shade(cloth,1.36),gold='#efb760',dark='#332635';
 const detail=portrait?1:0;
 const oval=(q,c,x,y,z,w,h,d,tilt=0)=>{const m=part(q,ball[detail],c,x,y,z,w,h,d);m.rotation.z=tilt;return m};
 const bar=(q,c,x,y,z,w,h,d,tilt=0)=>{const m=part(q,cube,c,x,y,z,w,h,d);m.rotation.z=tilt;return m};
 const shape=(q,c,rings,x=0,y=0,z=0)=>part(q,surface(rings,portrait?36:14),c,x,y,z);
 const arc=(q,c,r,...ps)=>part(q,new T.TubeGeometry(new T.CatmullRomCurve3(ps.map(a=>V(...a))),portrait?16:6,r,portrait?8:5,false),c,0,0,0);
 const root=group(),hips=group(root,0,.895,0),body=group(hips),head=group(body,0,.715,.01);
 const face=group(head),eyes=group(face,0,-.005,0),arms=[],legs=[];
 const small=group(face);
 const sx=long?.94:1;
 face.scale.set(sx,1,1);
 shape(face,skin,[[-.193,.005,.01,.043],[-.183,.061,.070,.042],[-.16,.106,.108,.03],[-.132,.142,.131,.019],[-.072,.169,.153,.013],[-.01,.178,.168,.002],[.057,.18,.17,0],[.124,.158,.151,-.005],[.179,.117,.111,-.012],[.2,.006,.006,0]]);
 const iris=long?'#643927':'#50342d';
 for(const s of [-1,1]){
  oval(face,skin,s*.17,-.024,-.003,.036,.052,.036,-s*.18);
  oval(small,'#d68b6d',s*.188,-.023,.022,.012,.026,.012);
  if(long)oval(face,gold,s*.183,-.069,.026,.013,.017,.013);
  const x=.073*s;
  oval(eyes,'#fff8eb',x,.001,.154,.038,.032,.014,s*.07);
  oval(eyes,iris,x,.001,.164,.024,.029,.012);
  oval(eyes,'#201821',x,.002,.173,.016,.022,.006);
  oval(eyes,'#fffef9',x-.007,.014,.179,.007,.007,.004);
  arc(small,hair,.005,[x-.034*s,-.004,.161],[x-.019*s,.021,.166],[x+.007*s,.027,.159],[x+.034*s,.012,.144],[x+.04*s,.016,.137]);
  arc(face,hair,long?.007:.009,[s*.037,.055,.17],[s*.075,.068,.156],[s*.115,.055,.134]);
  if(accessory==='specs'){
   const f=part(small,new T.TorusGeometry(.053,.0052,6,portrait?36:16),dark,x,-.002,.183,1,.86,1);
   f.rotation.y=s*.16;bar(small,dark,s*.145,0,.09,.009,.01,.182).rotation.y=-s*.20;
  }
 }
 if(accessory==='specs')arc(small,dark,.005,[-.022,0,.19],[0,.009,.191],[.022,0,.19]);
 oval(face,skin,0,-.044,.168,.022,.027,.024);
 oval(small,shade(skin,.86),0,-.06,.171,.017,.008,.012);
 arc(face,long?'#a6444a':'#833e37',.0058,[-.044,-.095,.151],[-.022,-.106,.151],[0,-.108,.152],[.024,-.104,.151],[.045,-.091,.151]);
 if(long)arc(small,'#dc7568',.0035,[-.021,-.112,.15],[0,-.114,.15],[.019,-.111,.15]);
 // Scalp, tapered side locks and individually swept layers.
 oval(head,hair,0,.094,-.044,.197,.155,.176);
 oval(head,hair,0,.019,-.084,.185,.175,.132);
 for(const s of [-1,1]){
  oval(head,hair,s*.159,.068,.015,.037,.107,.09,s*.075);
  if(long)oval(head,hair,s*.161,.015,.076,.018,.101,.032,-s*.12);
 }
 if(cut==='bun'||cut==='tail'){
  oval(head,hair,0,.164,-.102,.175,.116,.132);
  oval(head,gold,0,.2,-.192,.082,.045,.062);
  if(cut==='bun'){
   oval(head,hair,0,.237,-.175,.125,.121,.126);
   oval(head,hairHi,-.043,.289,-.162,.073,.058,.087,-.45);
  }else{
   oval(head,hair,0,.066,-.235,.103,.212,.099).rotation.x=-.37;
   oval(head,hair,.034,-.13,-.26,.09,.164,.084,-.33);
  }
 }
 if(cut==='bob'||cut==='wave'){
  const extended=cut==='wave';
  oval(head,hair,0,-.06,-.132,.203,extended?.313:.188,.114);
  for(const s of [-1,1]){
   oval(head,hair,s*.171,-.043,-.05,.061,.201,.141,s*.03);
   oval(head,hairHi,s*.178,-.077,.034,.031,.155,.06,s*.12);
   if(extended){
    oval(head,hair,s*.187,-.196,-.016,.067,.157,.111,s*.32);
    oval(head,hair,s*.16,-.302,.02,.058,.128,.083,-s*.3);
   }
  }
 }
 if(cut==='curl'){
  for(let i=0;i<10;i++){
   const a=i*Math.PI/5;
   oval(head,i%3?hair:hairHi,.136*Math.cos(a),.157+Math.sin(i*4)*.019,.123*Math.sin(a),.076,.073,.077);
  }
  oval(head,hair,0,.207,-.005,.152,.085,.126);
 }else{
  const flip=['side','wave','tail'].includes(cut)?-1:1,h=cut==='crop'?.13:.162;
  oval(head,hair,-flip*.06,h,.087,.139,.078,.105,flip*.45);
  oval(head,hair,flip*.126,.142,.059,.081,.072,.09,-flip*.58);
  oval(head,hairHi,-flip*.062,h+.017,.138,.109,.033,.05,flip*.47);
  if(cut==='sweep'||cut==='part')oval(head,hair,-.035,.204,.084,.146,.065,.105,.32);
  if(cut==='crop')for(let i=-2;i<=2;i++)oval(head,hair,i*.054,.158,.134-.011*i*i,.042,.05,.044,.25);
 }
 if(accessory==='phones'){
  for(const s of [-1,1]){
   oval(head,dark,s*.196,-.019,0,.05,.079,.071);
   oval(head,lining,s*.226,-.018,0,.028,.055,.052);
  }
  arc(head,dark,.017,[-.2,.005,0],[-.187,.16,0],[0,.263,0],[.187,.16,0],[.2,.005,0]);
 }
 // Fitted shirts, contrasting lapels and individual work accessories.
 oval(body,skin,0,.524,.013,.082,.128,.078);
 const w=long?.184:.203;
 shape(body,cloth,[[-.025,.145,.095],[.008,.182,.123],[.11,w*.88,.118],[.32,w,.146],[.41,w,.129],[.446,w*.89,.117],[.48,.103,.086],[.485,.066,.073]]);
 oval(hips,pants,0,-.022,0,.181,.098,.125);
 if(jacket){
  shape(body,lining,[[.167,.001,.008],[.32,.057,.023],[.444,.095,.016],[.471,.075,.012]],0,0,.131);
  for(const s of [-1,1]){
   bar(body,fold,s*.065,.333,.152,.043,.258,.012,-s*.39);
   bar(body,fold,s*.107,.421,.14,.045,.125,.014,s*.57);
   bar(body,lining,s*.055,.444,.153,.051,.088,.016,-s*.56);
  }
  bar(body,lining,.123,.302,.133,.071,.015,.011,.08);
  if(accessory==='tie'){
   bar(body,'#cf9652',0,.354,.16,.038,.141,.01);
   bar(body,'#dba362',0,.428,.165,.038,.04,.011,.78);
  }
  for(const y of [.17,.09])oval(body,gold,0,y,.13,.011,.011,.009);
 }else{
  oval(body,lining,0,.457,.064,.103,.034,.061);
  if(outfit==='polo')for(const s of [-1,1])bar(body,lining,s*.066,.435,.116,.057,.096,.028,-s*.59);
  bar(body,lining,.102,.352,.137,.05,.013,.005);
 }
 if(accessory==='badge'||accessory==='tape'){
  const ribbon=accessory==='tape'?'#edb84c':'#243947';
  for(const s of [-1,1]){
   const tx=accessory==='tape'?s*.099:0;
   arc(body,ribbon,.014,[s*.093,.476,.03],[s*.113,.415,.126],[tx,.218,.165]);
   if(accessory==='tape'){
    bar(body,ribbon,tx,.168,.165,.03,.14,.012);
    for(let j=0;j<6;j++)bar(body,dark,tx,.11+j*.02,.172,.014,.004,.004);
   }
  }
  if(accessory==='badge'){bar(body,'#fbfaf1',0,.203,.164,.089,.114,.014);bar(body,cloth,0,.236,.173,.081,.026,.004)}
 }
 for(const s of [-1,1]){
  const arm=group(body,s*w,.39,0),fore=group(arm,0,-.271,0);
  oval(arm,cloth,0,-.101,0,.074,.175,.08);
  if(!jacket){bar(arm,lining,0,-.178,0,.141,.025,.143);oval(arm,skin,0,-.224,0,.056,.102,.06)}
  oval(fore,jacket?cloth:skin,0,-.103,0,.059,.169,.064);
  if(jacket)oval(fore,lining,0,-.228,0,.052,.033,.055);
  oval(fore,skin,0,-.286,.009,.049,.077,.043);
  oval(fore,skin,-s*.038,-.267,.027,.021,.039,.02,-s*.2);
  const thigh=group(hips,s*.101,-.018,0),shin=group(thigh,0,-.393,0);
  shape(thigh,pants,[[-.436,.014,.03],[-.388,.078,.083],[-.126,.09,.103],[-.025,.091,.109],[.042,.079,.089]]);
  shape(shin,pants,[[-.366,.066,.067],[-.24,.067,.076],[-.106,.08,.094],[0,.078,.085],[.045,.045,.055]]);
  oval(shin,'#263344',0,-.405,.038,.079,.067,.137);
  oval(shin,lining,0,-.441,.047,.081,.027,.143);
  arms.push({arm,fore,s});legs.push({thigh,shin,s});
 }
 const joints=[];root.traverse(q=>{if(q.isGroup)joints.push(q)});joints.forEach(weld);
 return {id,root,hips,body,head,small,eyes,arms,legs};
}
export function pose(actor,p,sec,phase,state,speaker=false,still=false,close=false){
 const {root,hips,body,head,small,eyes,arms,legs}=actor;
 root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;
 const t=still?0:sec+phase,s=p.sit,a=p.walk,step=Math.sin(p.stride),wave=still?0:Math.sin(t*1.65);
 const typing=!still&&state==='running'&&!speaker;
 hips.position.y=.895-.265*s-a*(.013+.053*step*step);
 hips.rotation.y=step*a*.08;
 body.rotation.y=-step*a*.16;
 body.rotation.x=s*.065+wave*.01;
 head.rotation.y=(still?0:Math.sin(t*.72)*.13)+s*(speaker?.1:.12);
 head.rotation.x=s*(speaker?-.045+.077*wave:typing?.11:.022)+a*.024;
 head.rotation.z=wave*.028;
 small.visible=close;eyes.scale.y=!still&&(t%4.47)<.125?.09:1;
 for(const {thigh,shin,s:side} of legs){
  const lift=Math.max(0,Math.cos(p.stride)*side);
  thigh.rotation.x=-s*1.208-a*(step*side*.43+lift*.24);
  shin.rotation.x=s*1.32+a*(.11+lift*.54);
 }
 for(const {arm,fore,s:side} of arms){
  const gesture=side===1&&speaker&&!still?1:0;
  arm.rotation.z=side*(.072+gesture*.24*s);
  arm.rotation.x=-.115-s*.693+side*a*step*.49-gesture*s*.103;
  fore.rotation.x=-.185-s*(.932+(typing?.064*Math.sin(t*10+side):0)+gesture*(.75+.16*wave));
 }
}

const pictures=new Map();
export function portraitOf(id,Renderer){
 if(pictures.has(id))return pictures.get(id);
 const scene=new T.Scene(),actor=figure(id,true),r=new Renderer();
 scene.add(actor.root);
 actor.body.rotation.y=.24;actor.head.rotation.y=-.34;actor.head.rotation.z=-.032;
 const camera=new T.OrthographicCamera(-.471,.471,.426,-.426,.01,10);
 camera.position.set(0,1.59,3);camera.lookAt(0,1.56,0);
 r.setSize(400,362);r.render(scene,camera);
 const url=r.domElement.toDataURL('image/png');pictures.set(id,url);r.dispose();
 actor.root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
 return url;
}
