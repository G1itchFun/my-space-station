(function(global){
'use strict';
const norm=v=>{let n=Math.hypot(...v)||1;return v.map(x=>x/n)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],light=norm([-.62,.96,.52]);
const endian=new Uint32Array(new Uint8Array([1,0,0,0]).buffer)[0]===1;
const sat=x=>Math.max(0,Math.min(255,Math.round(x*255)));
const sm=(lo,hi,x)=>{let t=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return t*t*(3-2*t)};
function shade(nx,ny,nz,e,r,g,b,eclipse=0,emissive=null,localLight=0,lampPulse=1,lampOverride=false){
 let d=nx*light[0]+ny*light[1]+nz*light[2],a=sm(-.31,-.27,d),bb=sm(.16,.22,d),c=sm(.60,.68,d),k=.78+.09*a+.08*bb+.05*c,t=a*.67+bb*.33,rim=(1-sm(.08,.28,Math.abs(nx*e[0]+ny*e[1]+nz*e[2 ])))*.13;
 const high=Math.max(r,g,b),low=Math.min(r,g,b),emit=sm(.32,.64,high)*sm(.18,.46,high-low),dim=1-.22*eclipse*(1-emit);if(emissive===null){r*=dim;g*=dim;b*=dim;}
 const finalDim=emissive===null?1:global.OrbitLighting.factor(emissive*lampPulse,eclipse,localLight)-(lampOverride?(1-eclipse)*emissive*(1-Math.max(.18,lampPulse)):0);
 let R=sat((r*k*(.90+.10*t)+c*.012)*(1-rim*.32)*finalDim),G=sat((g*k*(.94+.05*t)+c*.012)*(1-rim*.25)*finalDim),B=sat((b*k*(1-.02*t)+c*.010)*(1-rim*.17)*finalDim);
 return endian?(0xff000000|(B<<16)|(G<<8)|R)>>>0:((R<<24)|(G<<16)|(B<<8)|255)>>>0;
}
let nextMeshId=1;
const defaults=[1,1,1],origin=[0,0,0],lightValue=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0,pulseValue=v=>Number.isFinite(v)?Math.max(.5,Math.min(1,v)):1;

function union(a,b){if(!a)return b&&b.slice();if(!b)return a.slice();return[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];}
function covered(depth,W,x0,y0,x1,y1,zmax){
 const limit=zmax+2e-5;if((x1-x0+1)*(y1-y0+1)<16)return false;
 if(!(depth[y0*W+x0]>limit&&depth[y0*W+x1]>limit&&depth[y1*W+x0]>limit&&depth[y1*W+x1]>limit&&depth[((y0+y1)>>1)*W+((x0+x1)>>1)]>limit))return false;
 for(let y=y0;y<=y1;y++){let a=y*W+x0,b=y*W+x1;for(let i=a;i<=b;i++)if(!(depth[i]>limit))return false;}return true;
}
function screenBox(mesh,sc,rot,cam,ox,oy,oz){
 const lo=mesh.localBounds[0],hi=mesh.localBounds[1],c=Math.cos(rot),q=Math.sin(rot),sz=cam.scale,r=cam.r,u=cam.u,e=cam.e;
 const a=[(lo[0]+hi[0])*.5*sc[0],(lo[1]+hi[1])*.5*sc[1],(lo[2]+hi[2])*.5*sc[2]],h=[(hi[0]-lo[0])*.5*Math.abs(sc[0]),(hi[1]-lo[1])*.5*Math.abs(sc[1]),(hi[2]-lo[2])*.5*Math.abs(sc[2])];
 const p=[c*a[0]+q*a[2],a[1],-q*a[0]+c*a[2]];
 function proj(v){return[p[0]*v[0]+p[1]*v[1]+p[2]*v[2],Math.abs(v[0]*c-v[2]*q)*h[0]+Math.abs(v[1])*h[1]+Math.abs(v[0]*q+v[2]*c)*h[2]]}
 const x=proj(r),y=proj(u),z=proj(e),cx=ox+x[0]*sz,cy=oy-y[0]*sz,rx=x[1]*sz,ry=y[1]*sz;
 return {box:[Math.max(0,Math.floor(cx-rx-.5)),Math.max(0,Math.floor(cy-ry-.5)),Math.min(cam.W-1,Math.ceil(cx+rx+.5)),Math.min(cam.H-1,Math.ceil(cy+ry+.5))],zmax:oz+z[0]+z[1]};
}
const noHinge={axis:[0,0,1],angle:0};
function hingeOf(it){const h=it.hinge;return h&&h.axis&&Math.abs(h.angle)>1e-12?{axis:norm(h.axis),angle:h.angle}:noHinge;}
function hingeRotate(v,h,reverse=false){if(h===noHinge)return v;const a=h.axis,c=Math.cos(h.angle),s=Math.sin(h.angle)*(reverse?-1:1),q=cross(a,v),d=a.reduce((n,k,i)=>n+k*v[i],0);return v.map((x,i)=>c*x+s*q[i]+(1-c)*a[i]*d);}
function hingeBounds(mesh,h){if(h===noHinge)return mesh;const b=mesh.localBounds,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const x of [b[0][0],b[1][0]])for(const y of [b[0][1],b[1][1]])for(const z of [b[0][2],b[1][2]]){const p=hingeRotate([x,y,z],h);for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i]);}}return {localBounds:[lo,hi]};}
class OrbitCpuEngine{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});if(!this.ctx)throw Error('Canvas 2D fallback unavailable');this.cpu=true;this.fast=true;this.prev=[];this.baseCount=0;this.baseKey='';this.triangles=0;this.resize();}
 resize(){const c=this.canvas,r=c.getBoundingClientRect(),p=Math.min(1.25,global.devicePixelRatio||1),w=Math.max(1,Math.round((r.width||c.clientWidth||c.width)*p)),h=Math.max(1,Math.round((r.height||c.clientHeight||c.height)*p));if(c.width!==w||c.height!==h){c.width=w;c.height=h;}this.width=w;this.height=h;return this;}
 mesh(data){if(!(data instanceof Float32Array))data=new Float32Array(data);if(data.length%27)throw Error('Orbit CPU: expected triangle stride 9');let rr=0,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<data.length;i+=9){rr=Math.max(rr,data[i]*data[i]+data[i+1]*data[i+1]+data[i+2]*data[i+2]);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],data[i+k]);hi[k]=Math.max(hi[k],data[i+k]);}}return {data,count:data.length/9,radius:Math.sqrt(rr),localBounds:[lo,hi],id:nextMeshId++,cache:new Map(),emission:global.OrbitLighting?global.OrbitLighting.mask(data):null};}
 disposeMesh(m){if(m&&m.cache)m.cache.clear();}
 _alloc(w,h){const n=w*h;this.image=this.ctx.createImageData(w,h);this.color=new Uint32Array(this.image.data.buffer);this.depth=new Float32Array(n);this.baseColor=new Uint32Array(n);this.baseDepth=new Float32Array(n);this.baseMaterial=new Uint32Array(n);this.materials=[];this.materialMap=new Map();this.baseBounds=null;this.baseShadeKey="";this.baseW=w;this.baseH=h;this.prev=[];this.baseCount=0;this.baseKey='';this.baseSig=[];this.prevDirty=null;}
 _template(mesh,sc,rot,cam,hinge=noHinge){
   const key=cam.templateKey+'|'+sc.join(',')+'|'+rot;let out=hinge===noHinge?mesh.cache.get(key):null;if(out)return out;
   const d=mesh.data,e=cam.e,r=cam.r,u=cam.u,s=1,c=Math.cos(rot),q=Math.sin(rot);
   const X=hingeRotate([(r[0]*c-r[2]*q)*sc[0]*s,r[1]*sc[1]*s,(r[0]*q+r[2]*c)*sc[2]*s],hinge,true);
   const Y=hingeRotate([-(u[0]*c-u[2]*q)*sc[0]*s,-u[1]*sc[1]*s,-(u[0]*q+u[2]*c)*sc[2]*s],hinge,true);
   const Z=hingeRotate([(e[0]*c-e[2]*q)*sc[0],e[1]*sc[1],(e[0]*q+e[2]*c)*sc[2]],hinge,true);
   const [X0,X1,X2]=X,[Y0,Y1,Y2]=Y,[Z0,Z1,Z2]=Z,hnx=hingeRotate([1,0,0],hinge,true),hny=hingeRotate([0,1,0],hinge,true),hnz=hingeRotate([0,0,1],hinge,true);
   const ix=1/Math.max(.00001,Math.abs(sc[0])),iy=1/Math.max(.00001,Math.abs(sc[1])),iz=1/Math.max(.00001,Math.abs(sc[2]));
   const ax=new Float64Array(d.length/27*11),cc=new Uint32Array(d.length/27),meta=new Float64Array(d.length/27*7);let n=0;
   for(let i=0;i<d.length;i+=27){
    const x=d[i+3],y=d[i+4],z=d[i+5];let nx=(hnx[0]*x+hnx[1]*y+hnx[2]*z)*ix,ny=(hny[0]*x+hny[1]*y+hny[2]*z)*iy,nz=(hnz[0]*x+hnz[1]*y+hnz[2]*z)*iz;const a=nx*c+nz*q,b=-nx*q+nz*c,k=1/(Math.hypot(a,ny,b)||1);nx=a*k;ny*=k;nz=b*k;
    if(nx*e[0]+ny*e[1]+nz*e[2]<=-.0001)continue;
    let x0=X0*d[i]+X1*d[i+1]+X2*d[i+2],y0=Y0*d[i]+Y1*d[i+1]+Y2*d[i+2],z0=Z0*d[i]+Z1*d[i+1]+Z2*d[i+2];
    let x1=X0*d[i+9]+X1*d[i+10]+X2*d[i+11],y1=Y0*d[i+9]+Y1*d[i+10]+Y2*d[i+11],z1=Z0*d[i+9]+Z1*d[i+10]+Z2*d[i+11];
    let x2=X0*d[i+18]+X1*d[i+19]+X2*d[i+20],y2=Y0*d[i+18]+Y1*d[i+19]+Y2*d[i+20],z2=Z0*d[i+18]+Z1*d[i+19]+Z2*d[i+20];
    let A=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(Math.abs(A)<1e-15)continue;
    if(A<0){[x1,x2]=[x2,x1];[y1,y2]=[y2,y1];[z1,z2]=[z2,z1];A=-A;}
    const j=n*11;ax[j]=x0;ax[j+1]=y0;ax[j+2]=z0;ax[j+3]=x1;ax[j+4]=y1;ax[j+5]=z1;ax[j+6]=x2;ax[j+7]=y2;ax[j+8]=z2;ax[j+9]=A;ax[j+10]=1/A;
    const em=mesh.emission?mesh.emission[i/27]:null;cc[n]=shade(nx,ny,nz,e,d[i+6],d[i+7],d[i+8],cam.eclipse,em,cam.localLight||0,cam.lampPulse,cam.lampOverride);const mi=n*7;meta[mi]=nx;meta[mi+1]=ny;meta[mi+2]=nz;meta[mi+3]=d[i+6];meta[mi+4]=d[i+7];meta[mi+5]=d[i+8];meta[mi+6]=em===null?-1:em;n++;
   }
   out={ax,cc,meta,n};if(hinge===noHinge){if(mesh.cache.size>=4)mesh.cache.clear();mesh.cache.set(key,out);}return out;
 }
 _draw(it,cam,pix,depth){
   if(!it||!it.mesh||!it.mesh.count||it.visible===false)return 0;
   const mesh=it.mesh,p=it.pos||origin,sc=it.scale===undefined?defaults:typeof it.scale==='number'?[it.scale,it.scale,it.scale]:it.scale,rot=it.rotationY||0,hinge=hingeOf(it);
   const {W,H,scale:s,r,u,e,t,cx,cy}=cam;const px=p[0]-t[0],py=p[1]-t[1],pz=p[2]-t[2];
   const ox=cx+(r[0]*px+r[1]*py+r[2]*pz)*s,oy=cy-(u[0]*px+u[1]*py+u[2]*pz)*s,oz=e[0]*px+e[1]*py+e[2]*pz;
   const radius=mesh.radius*Math.max(Math.abs(sc[0]),Math.abs(sc[1]),Math.abs(sc[2]))*s+1;
   if(ox+radius<0||ox-radius>=W||oy+radius<0||oy-radius>=H){this._outside++;return 0;}
   const sb=screenBox(hingeBounds(mesh,hinge),sc,rot,cam,ox,oy,oz),br=sb.box;if(br[0]>br[2]||br[1]>br[3]){this._outside++;return 0;}
   if(covered(depth,W,br[0],br[1],br[2],br[3],sb.zmax)){this._occludedItems++;return 0;}
   const localLight=lightValue(it.localLight),alarm=Number.isFinite(it.lampPulse),pulse=alarm?Math.round(lightValue(it.lampPulse)*16)/16:cam.lampPulse,litCam=localLight||alarm?{...cam,localLight,lampPulse:pulse,lampOverride:alarm,templateKey:cam.templateKey+'|L'+localLight+'|I'+pulse+'|A'+alarm}:cam;
   const tpl=this._template(mesh,sc,rot,litCam,hinge),a=tpl.ax,cc=tpl.cc;let drawn=0;
   for(let n=0;n<tpl.n;n++){
    let j=n*11;if(a[j+9]*s*s<.008)continue;let x0=a[j]*s+ox,y0=a[j+1]*s+oy,z0=a[j+2]+oz,x1=a[j+3]*s+ox,y1=a[j+4]*s+oy,z1=a[j+5]+oz,x2=a[j+6]*s+ox,y2=a[j+7]*s+oy,z2=a[j+8]+oz;
    let xmin=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-.5)),xmax=Math.min(W-1,Math.floor(Math.max(x0,x1,x2)-.5));
    let ymin=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),ymax=Math.min(H-1,Math.floor(Math.max(y0,y1,y2)-.5));if(xmin>xmax||ymin>ymax)continue;
    if(covered(depth,W,xmin,ymin,xmax,ymax,Math.max(z0,z1,z2))){this._occludedTriangles++;continue;}
    const dx0=x2-x1,dy0=y2-y1, dx1=x0-x2,dy1=y0-y2, dx2=x1-x0,dy2=y1-y0;
    const fx=xmin+.5,fy=ymin+.5;
    let w0row=dx0*(fy-y1)-dy0*(fx-x1),w1row=dx1*(fy-y2)-dy1*(fx-x2),w2row=dx2*(fy-y0)-dy2*(fx-x0);
    const iz=a[j+10]/(s*s),color=this._materialPass?this._material(tpl.meta,n,localLight,alarm,pulse):cc[n],dzx=(-dy0*z0-dy1*z1-dy2*z2)*iz,dzy=(dx0*z0+dx1*z1+dx2*z2)*iz;
    let zrow=(w0row*z0+w1row*z1+w2row*z2)*iz;let hit=false;
    for(let y=ymin;y<=ymax;y++){let w0=w0row,w1=w1row,w2=w2row,z=zrow,off=y*W+xmin;
      for(let x=xmin;x<=xmax;x++,off++){if(w0>=-1e-7&&w1>=-1e-7&&w2>=-1e-7&&z>=depth[off]-1e-6){depth[off]=z;pix[off]=color;hit=true;}w0-=dy0;w1-=dy1;w2-=dy2;z+=dzx;}
      w0row+=dx0;w1row+=dx1;w2row+=dx2;zrow+=dzy;
    }
    if(hit){drawn++;if(this._track)this._dirty=union(this._dirty,[xmin,ymin,xmax,ymax]);}
   }return drawn;
 }
 _material(meta,n,localLight,alarm,pulse){
  const i=n*7,m=[meta[i],meta[i+1],meta[i+2],meta[i+3],meta[i+4],meta[i+5],meta[i+6],localLight,alarm?pulse:-1],k=m.join('|');let idx=this.materialMap.get(k);
  if(idx===undefined){idx=this.materials.length+1;this.materials.push(m);this.materialMap.set(k,idx)}
  return idx;
 }
 _recolor(cam){
  const colors=new Uint32Array(this.materials.length+1);
  for(let j=0;j<this.materials.length;j++){const m=this.materials[j];colors[j+1]=shade(m[0],m[1],m[2],cam.e,m[3],m[4],m[5],cam.eclipse,m[6]<0?null:m[6],m[7],m[8]<0?cam.lampPulse:m[8],m[8]>=0)}
  const q=this.baseBounds,W=cam.W;
  if(q)for(let y=q[1];y<=q[3];y++){let i=y*W+q[0],end=y*W+q[2]+1;for(;i<end;i++)this.baseColor[i]=colors[this.baseMaterial[i]];}
 }
 _restoreRect(q,W){if(!q)return;for(let y=q[1];y<=q[3];y++){const a=y*W+q[0],b=y*W+q[2]+1;this.color.set(this.baseColor.subarray(a,b),a);this.depth.set(this.baseDepth.subarray(a,b),a);}}
 _signature(it,night){if(!it||!it.mesh||it.visible===false)return '-';const sc=it.scale===undefined?defaults:typeof it.scale==='number'?[it.scale,it.scale,it.scale]:it.scale;return it.mesh.id+'|'+(it.pos||origin).join(',')+'|'+sc.join(',')+'|'+(it.rotationY||0)+'|'+(it.hinge?it.hinge.axis.join(',')+':'+it.hinge.angle:'-')+'|'+lightValue(it.localLight)+'|'+(Number.isFinite(it.lampPulse)?Math.round(lightValue(it.lampPulse)*16)/16:'-');}
 render(list,camera){
   this.resize();const W=this.width,H=this.height;if(!this.image||this.baseW!==W||this.baseH!==H)this._alloc(W,H);
   const t=camera.target||origin,e=norm(camera.eye||[.4,.6,1]),r=norm(cross(Math.abs(e[1])>.9999?[0,0,1]:[0,1,0],e)),u=norm(cross(e,r)),scale=H/(2*Math.max(.01,camera.halfHeight||10)),cx=W*(1+(camera.xOffset||0))*.5,cy=H*.5;
   const eclipse=Math.round(lightValue(camera.eclipse)*24)/24,lampPulse=eclipse>0?Math.round(pulseValue(camera.lampPulse)*16)/16:1,templateKey=e.join(',')+'|'+eclipse+'|P'+lampPulse,projKey=templateKey+'|'+scale,cam={W,H,t,e,r,u,scale,cx,cy,projKey,templateKey,eclipse,lampPulse};
   const cameraKey=e.join(',')+'|'+scale+'|'+t.join(',')+'|'+cx+','+cy,cur=list.map(it=>this._signature(it,eclipse>0));
   let common=0,explicit=0;while(explicit<list.length&&list[explicit]&&list[explicit].static===true)explicit++;
   if(explicit)common=explicit;else if(this.prevKey===cameraKey)while(common<cur.length&&common<this.prev.length&&cur[common]===this.prev[common])common++;
   let rebuild=this.baseKey!==cameraKey||this.baseCount!==common||!this.baseSig||this.baseSig.length!==common;
   if(!rebuild)for(let i=0;i<common;i++)if(this.baseSig[i]!==cur[i]){rebuild=true;break;}
   this._occludedItems=0;this._occludedTriangles=0;this._outside=0;this._track=false;this._dirty=null;
   const shadeKey=templateKey,shadeChanged=this.baseShadeKey!==shadeKey;
   if(rebuild){
     this.baseColor.fill(0);this.baseMaterial.fill(0);this.baseDepth.fill(-Infinity);this.materials=[];this.materialMap.clear();this._materialPass=true;this._track=true;let n=0;
     try{for(let i=0;i<common;i++)n+=this._draw(list[i],cam,this.baseMaterial,this.baseDepth);}finally{this._materialPass=false;this._track=false;}
     this.baseBounds=this._dirty;this._dirty=null;this._recolor(cam);this.baseShadeKey=shadeKey;
     this.baseCount=common;this.baseKey=cameraKey;this.baseTriangles=n;this.baseSig=cur.slice(0,common);
     this.color.set(this.baseColor);this.depth.set(this.baseDepth);this.prevDirty=null;
   }else{
     if(shadeChanged){this._recolor(cam);this.baseShadeKey=shadeKey;this._restoreRect(this.baseBounds,W);}
     this._restoreRect(this.prevDirty,W);
   }
   const old=this.prevDirty;this._track=true;let n=this.baseTriangles||0;for(let i=common;i<list.length;i++)n+=this._draw(list[i],cam,this.color,this.depth);
   const changed=rebuild?[0,0,W-1,H-1]:union(union(old,this._dirty),shadeChanged?this.baseBounds:null);let pixels=0;
   if(changed){const w=changed[2]-changed[0]+1,h=changed[3]-changed[1]+1;if(w>0&&h>0){this.ctx.putImageData(this.image,0,0,changed[0],changed[1],w,h);pixels=w*h;}}
   this.prevDirty=this._dirty;this.triangles=n;this.cachedModules=common;this.prev=cur;this.prevKey=cameraKey;this.stats={cachedModules:common,occludedItems:this._occludedItems,occludedTriangles:this._occludedTriangles,offscreenItems:this._outside,uploadedPixels:pixels,framePixels:W*H,fullRebuild:rebuild,lightingOnly:!rebuild&&shadeChanged,materials:this.materials.length};

 }

}
global.OrbitCpuEngine=OrbitCpuEngine;
})(window);
