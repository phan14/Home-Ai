// Orthographic, depth-tested fallback for machines without WebGL. Renders the
// Three.js meshes directly. Cache the static building while the camera rests.
import * as T from 'three';
const colors=new WeakMap(), images=new WeakMap();
const transfer=x=>Math.min(255,Math.max(0,Math.round(255*(x<.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055))));
function albedo(g,mat){
 if(!mat.vertexColors)return null;
 if(!colors.has(g))colors.set(g,g.attributes.color.array.map(transfer));
 return colors.get(g);
}
function pixels(image){
 if(!image)return null;
 if(!images.has(image))images.set(image,image.getContext('2d').getImageData(0,0,image.width,image.height));
 return images.get(image);
}
export class CanvasRenderer {
 constructor(){
  this.domElement=document.createElement('canvas');
  this.ctx=this.domElement.getContext('2d',{alpha:true});
  if(!this.ctx)throw Error('Canvas không khả dụng');
  this.shadowMap={enabled:false};this.isSoftware=true;this.ratio=1;
  this.mvp=new T.Matrix4();this.vp=new T.Matrix4();this.norm=new T.Matrix3();
  this.frustum=new T.Frustum();this.world=new T.Matrix4();this.inst=new T.Matrix4();
  this.buf=new Float32Array(1024);this.cam=new T.Matrix4();
 }
 setClearColor(){}
 setPixelRatio(x){this.ratio=Math.min(1.6,x);if(this.width)this.setSize(this.width,this.height)}
 setSize(w,h){
  this.width=w;this.height=h;
  this.w=this.domElement.width=Math.max(1,Math.round(w*this.ratio));
  this.h=this.domElement.height=Math.max(1,Math.round(h*this.ratio));
  this.domElement.style.width=w+'px';this.domElement.style.height=h+'px';
  this.img=this.ctx.createImageData(this.w,this.h);
  this.z=new Float32Array(this.w*this.h);this.cache=null;
 }
 draw(mesh,matrix){
  const g=mesh.geometry,m=mesh.material,{position,normal,uv}=g.attributes;
  if(!position||!normal||!m?.color)return;
  const pos=position.array,nor=normal.array,ci=albedo(g,m),ct=position.count,
   tex=m.map?pixels(m.map.image):null,alpha=m.opacity,flat=m.isMeshBasicMaterial,
   red=transfer(m.color.r),green=transfer(m.color.g),blue=transfer(m.color.b),
   p=this.mvp.multiplyMatrices(this.vp,matrix).elements,n=this.norm.getNormalMatrix(matrix).elements;
  if(this.buf.length<ct*6)this.buf=new Float32Array(ct*6);
  const v=this.buf,w=this.w,h=this.h;
  let minx=w,miny=h,maxx=0,maxy=0;
  for(let i=0;i<ct;i++){
   const k=3*i,j=6*i,x=pos[k],y=pos[k+1],z=pos[k+2];
   const xx=(p[0]*x+p[4]*y+p[8]*z+p[12]+1)*w*.5,yy=(1-p[1]*x-p[5]*y-p[9]*z-p[13])*h*.5;
   v[j]=xx;v[j+1]=yy;v[j+2]=p[2]*x+p[6]*y+p[10]*z+p[14];
   minx=Math.min(minx,xx);maxx=Math.max(maxx,xx);miny=Math.min(miny,yy);maxy=Math.max(maxy,yy);
   const a=nor[k],b=nor[k+1],c=nor[k+2];
   const nx=n[0]*a+n[3]*b+n[6]*c,ny=n[1]*a+n[4]*b+n[7]*c,nz=n[2]*a+n[5]*b+n[8]*c;
   const len=1/Math.sqrt(nx*nx+ny*ny+nz*nz||1);
   const lum=flat?1:.77+.26*Math.max(0,(-nx*.53+ny*.7+nz*.55)*len)+.067*ny*len+.053*nz*len;
   v[j+3]=(ci?ci[k]:red)*lum;
   v[j+4]=(ci?ci[k+1]:green)*lum;
   v[j+5]=(ci?ci[k+2]:blue)*(.97*lum+.03);
  }
  if(maxx<0||minx>w||maxy<0||miny>h)return;
  const idx=g.index?.array,count=idx?idx.length:ct,rgba=this.img.data,depth=this.z,st=uv?.array;
  const two=m.side===T.DoubleSide;
  for(let i=0;i<count;i+=3){
   const a=(idx?idx[i]:i)*6,b=(idx?idx[i+1]:i+1)*6,c=(idx?idx[i+2]:i+2)*6;
   const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
   const x1=bx-ax,x2=cx-ax,y1=by-ay,y2=cy-ay,area=x1*y2-x2*y1;
   if((!two&&area>0)||Math.abs(area)<.016)continue;
   const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),y0=Math.max(0,Math.floor(Math.min(ay,by,cy)));
   const xe=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx))),ye=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
   const inv=1/area,du=y2*inv,dv=-y1*inv;
   for(let y=y0;y<=ye;y++){
    let u=((x0+.5-ax)*y2-(y+.5-ay)*x2)*inv,vl=((y+.5-ay)*x1-(x0+.5-ax)*y1)*inv;
    for(let x=x0;x<=xe;x++,u+=du,vl+=dv){
     const t=1-u-vl;
     if(t<-.00001||u<-.00001||vl<-.00001)continue;
     const at=y*w+x,z=t*v[a+2]+u*v[b+2]+vl*v[c+2];
     if(z>depth[at]||z< -1||z>1)continue;
     let r=t*v[a+3]+u*v[b+3]+vl*v[c+3],g1=t*v[a+4]+u*v[b+4]+vl*v[c+4],b1=t*v[a+5]+u*v[b+5]+vl*v[c+5],op=alpha;
     if(tex){
      const tx=(st[a/3]*t+st[b/3]*u+st[c/3]*vl),ty=1-(st[a/3+1]*t+st[b/3+1]*u+st[c/3+1]*vl);
      const q=4*(Math.max(0,Math.min(tex.height-1,Math.floor(ty*tex.height)))*tex.width+Math.max(0,Math.min(tex.width-1,Math.floor(tx*tex.width))));
      const image=tex.data;r*=image[q]/255;g1*=image[q+1]/255;b1*=image[q+2]/255;op*=image[q+3]/255;
     }
     if(op<=.005)continue;
     const j=at*4;
     if(op<.997){r=r*op+rgba[j]*(1-op);g1=g1*op+rgba[j+1]*(1-op);b1=b1*op+rgba[j+2]*(1-op)}
     rgba[j]=r;rgba[j+1]=g1;rgba[j+2]=b1;rgba[j+3]=op*255+(1-op)*rgba[j+3];
     if(m.depthWrite)depth[at]=z;
    }
   }
  }
 }
 paint(root){
  const late=[];
  root.traverseVisible(o=>{
   if(!o.isMesh||!this.frustum.intersectsObject(o))return;
   if(o.material.transparent){late.push(o);return}
   if(o.isInstancedMesh){
    for(let i=0;i<o.count;i++){o.getMatrixAt(i,this.inst);this.draw(o,this.world.multiplyMatrices(o.matrixWorld,this.inst))}
   }else this.draw(o,o.matrixWorld);
  });
  for(const o of late)this.draw(o,o.matrixWorld);
 }
 render(scene,camera){
  scene.updateMatrixWorld();camera.updateMatrixWorld();
  this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  this.frustum.setFromProjectionMatrix(this.vp);
  const base=scene.children.find(o=>o.userData.building);
  if(base&&this.cache&&this.cam.equals(this.vp)){
   this.img.data.set(this.cache);this.z.set(this.depthCache);
  }else{
   this.img.data.fill(0);this.z.fill(2);
   if(base){
    this.paint(base);
    if(!this.cache){this.cache=new Uint8ClampedArray(this.img.data.length);this.depthCache=new Float32Array(this.z.length)}
    this.cache.set(this.img.data);this.depthCache.set(this.z);this.cam.copy(this.vp);
   }
  }
  for(const o of scene.children)if(o!==base&&!o.isLight)this.paint(o);
  this.ctx.putImageData(this.img,0,0);
 }
 dispose(){this.domElement.remove();this.cache=this.depthCache=null}
}
