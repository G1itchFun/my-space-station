(function(global){
'use strict';
const norm=v=>{let n=Math.hypot(...v)||1;return v.map(x=>x/n)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],light=norm([-.62,.96,.52]);
const endian=new Uint32Array(new Uint8Array([1,0,0,0]).buffer)[0]===1;
const sat=x=>Math.max(0,Math.min(255,Math.round(x*255)));
const sm=(lo,hi,x)=>{let t=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return t*t*(3-2*t)};
function shade(nx,ny,nz,e,r,g,b,eclipse=0){
 let d=nx*light[0]+ny*light[1]+nz*light[2],a=sm(-.31,-.27,d),bb=sm(.16,.22,d),c=sm(.60,.68,d),k=.78+.09*a+.08*bb+.05*c,t=a*.67+bb*.33,rim=(1-sm(.08,.28,Math.abs(nx*e[0]+ny*e[1]+nz*e[2 ])))*.13;
 const high=Math.max(r,g,b),low=Math.min(r,g,b),emit=sm(.32,.64,high)*sm(.18,.46,high-low),dim=1-.22*eclipse*(1-emit);r*=dim;g*=dim;b*=dim;
 let R=sat((r*k*(.90+.10*t)+c*.012)*(1-rim*.32)),G=sat((g*k*(.94+.05*t)+c*.012)*(1-rim*.25)),B=sat((b*k*(1-.02*t)+c*.010)*(1-rim*.17));
 return endian?(0xff000000|(B<<16)|(G<<8)|R)>>>0:((R<<24)|(G<<16)|(B<<8)|255)>>>0;
}
let nextMeshId=1;
const defaults=[1,1,1],origin=[0,0,0];
class OrbitCpuEngine{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});if(!this.ctx)throw Error('Canvas 2D fallback unavailable');this.cpu=true;this.fast=true;this.prev=[];this.baseCount=0;this.baseKey='';this.triangles=0;this.resize();}
 resize(){const c=this.canvas,r=c.getBoundingClientRect(),p=Math.min(1.25,global.devicePixelRatio||1),w=Math.max(1,Math.round((r.width||c.clientWidth||c.width)*p)),h=Math.max(1,Math.round((r.height||c.clientHeight||c.height)*p));if(c.width!==w||c.height!==h){c.width=w;c.height=h;}this.width=w;this.height=h;return this;}
 mesh(data){if(!(data instanceof Float32Array))data=new Float32Array(data);if(data.length%27)throw Error('Orbit CPU: expected triangle stride 9');let rr=0;for(let i=0;i<data.length;i+=9)rr=Math.max(rr,data[i]*data[i]+data[i+1]*data[i+1]+data[i+2]*data[i+2]);return {data,count:data.length/9,radius:Math.sqrt(rr),id:nextMeshId++,cache:new Map()};}
 disposeMesh(m){if(m&&m.cache)m.cache.clear();}
 _alloc(w,h){const n=w*h;this.image=this.ctx.createImageData(w,h);this.color=new Uint32Array(this.image.data.buffer);this.depth=new Float32Array(n);this.baseColor=new Uint32Array(n);this.baseDepth=new Float32Array(n);this.baseW=w;this.baseH=h;this.prev=[];this.baseCount=0;this.baseKey='';}
 _template(mesh,sc,rot,cam){
   const key=cam.projKey+'|'+sc.join(',')+'|'+rot;let out=mesh.cache.get(key);if(out)return out;
   const d=mesh.data,e=cam.e,r=cam.r,u=cam.u,s=cam.scale,c=Math.cos(rot),q=Math.sin(rot);
   const X0=(r[0]*c-r[2]*q)*sc[0]*s,X1=r[1]*sc[1]*s,X2=(r[0]*q+r[2]*c)*sc[2]*s;
   const Y0=-(u[0]*c-u[2]*q)*sc[0]*s,Y1=-u[1]*sc[1]*s,Y2=-(u[0]*q+u[2]*c)*sc[2]*s;
   const Z0=(e[0]*c-e[2]*q)*sc[0],Z1=e[1]*sc[1],Z2=(e[0]*q+e[2]*c)*sc[2];
   const ix=1/Math.max(.00001,Math.abs(sc[0])),iy=1/Math.max(.00001,Math.abs(sc[1])),iz=1/Math.max(.00001,Math.abs(sc[2]));
   const ax=new Float64Array(d.length/27*11),cc=new Uint32Array(d.length/27);let n=0;
   for(let i=0;i<d.length;i+=27){
    let nx=d[i+3]*ix,ny=d[i+4]*iy,nz=d[i+5]*iz;const a=nx*c+nz*q,b=-nx*q+nz*c,k=1/(Math.hypot(a,ny,b)||1);nx=a*k;ny*=k;nz=b*k;
    if(nx*e[0]+ny*e[1]+nz*e[2]<=-.0001)continue;
    let x0=X0*d[i]+X1*d[i+1]+X2*d[i+2],y0=Y0*d[i]+Y1*d[i+1]+Y2*d[i+2],z0=Z0*d[i]+Z1*d[i+1]+Z2*d[i+2];
    let x1=X0*d[i+9]+X1*d[i+10]+X2*d[i+11],y1=Y0*d[i+9]+Y1*d[i+10]+Y2*d[i+11],z1=Z0*d[i+9]+Z1*d[i+10]+Z2*d[i+11];
    let x2=X0*d[i+18]+X1*d[i+19]+X2*d[i+20],y2=Y0*d[i+18]+Y1*d[i+19]+Y2*d[i+20],z2=Z0*d[i+18]+Z1*d[i+19]+Z2*d[i+20];
    let A=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(Math.abs(A)<.008)continue;
    if(A<0){[x1,x2]=[x2,x1];[y1,y2]=[y2,y1];[z1,z2]=[z2,z1];A=-A;}
    const j=n*11;ax[j]=x0;ax[j+1]=y0;ax[j+2]=z0;ax[j+3]=x1;ax[j+4]=y1;ax[j+5]=z1;ax[j+6]=x2;ax[j+7]=y2;ax[j+8]=z2;ax[j+9]=A;ax[j+10]=1/A;
    cc[n]=shade(nx,ny,nz,e,d[i+6],d[i+7],d[i+8],cam.eclipse);n++;
   }
   out={ax,cc,n};if(mesh.cache.size>=10)mesh.cache.clear();mesh.cache.set(key,out);return out;
 }
 _draw(it,cam,pix,depth){
   if(!it||!it.mesh||!it.mesh.count||it.visible===false)return 0;
   const mesh=it.mesh,p=it.pos||origin,sc=it.scale===undefined?defaults:typeof it.scale==='number'?[it.scale,it.scale,it.scale]:it.scale,rot=it.rotationY||0;
   const {W,H,scale:s,r,u,e,t,cx,cy}=cam;const px=p[0]-t[0],py=p[1]-t[1],pz=p[2]-t[2];
   const ox=cx+(r[0]*px+r[1]*py+r[2]*pz)*s,oy=cy-(u[0]*px+u[1]*py+u[2]*pz)*s,oz=e[0]*px+e[1]*py+e[2]*pz;
   const radius=mesh.radius*Math.max(Math.abs(sc[0]),Math.abs(sc[1]),Math.abs(sc[2]))*s+1;
   if(ox+radius<0||ox-radius>=W||oy+radius<0||oy-radius>=H)return 0;
   const tpl=this._template(mesh,sc,rot,cam),a=tpl.ax,cc=tpl.cc;let drawn=0;
   for(let n=0;n<tpl.n;n++){
    let j=n*11,x0=a[j]+ox,y0=a[j+1]+oy,z0=a[j+2]+oz,x1=a[j+3]+ox,y1=a[j+4]+oy,z1=a[j+5]+oz,x2=a[j+6]+ox,y2=a[j+7]+oy,z2=a[j+8]+oz;
    let xmin=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-.5)),xmax=Math.min(W-1,Math.floor(Math.max(x0,x1,x2)-.5));
    let ymin=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),ymax=Math.min(H-1,Math.floor(Math.max(y0,y1,y2)-.5));if(xmin>xmax||ymin>ymax)continue;
    const dx0=x2-x1,dy0=y2-y1, dx1=x0-x2,dy1=y0-y2, dx2=x1-x0,dy2=y1-y0;
    const fx=xmin+.5,fy=ymin+.5;
    let w0row=dx0*(fy-y1)-dy0*(fx-x1),w1row=dx1*(fy-y2)-dy1*(fx-x2),w2row=dx2*(fy-y0)-dy2*(fx-x0);
    const iz=a[j+10],color=cc[n],dzx=(-dy0*z0-dy1*z1-dy2*z2)*iz,dzy=(dx0*z0+dx1*z1+dx2*z2)*iz;
    let zrow=(w0row*z0+w1row*z1+w2row*z2)*iz;let hit=false;
    for(let y=ymin;y<=ymax;y++){let w0=w0row,w1=w1row,w2=w2row,z=zrow,off=y*W+xmin;
      for(let x=xmin;x<=xmax;x++,off++){if(w0>=-1e-7&&w1>=-1e-7&&w2>=-1e-7&&z>=depth[off]-1e-6){depth[off]=z;pix[off]=color;hit=true;}w0-=dy0;w1-=dy1;w2-=dy2;z+=dzx;}
      w0row+=dx0;w1row+=dx1;w2row+=dx2;zrow+=dzy;
    }
    if(hit)drawn++;
   }return drawn;
 }
 _signature(it){if(!it||!it.mesh||it.visible===false)return '-';const sc=it.scale===undefined?defaults:typeof it.scale==='number'?[it.scale,it.scale,it.scale]:it.scale;return it.mesh.id+'|'+(it.pos||origin).join(',')+'|'+sc.join(',')+'|'+(it.rotationY||0);}
 render(list,camera){
   this.resize();const W=this.width,H=this.height;if(!this.image||this.baseW!==W||this.baseH!==H)this._alloc(W,H);
   const t=camera.target||origin,e=norm(camera.eye||[.4,.6,1]),r=norm(cross(Math.abs(e[1])>.9999?[0,0,1]:[0,1,0],e)),u=norm(cross(e,r)),scale=H/(2*Math.max(.01,camera.halfHeight||10)),cx=W*(1+(camera.xOffset||0))*.5,cy=H*.5;
   const eclipse=Math.round((camera.eclipse||0)*24)/24,projKey=e.join(',')+'|'+scale+'|'+eclipse,cam={W,H,t,e,r,u,scale,cx,cy,projKey,eclipse};
   const cameraKey=projKey+'|'+t.join(',')+'|'+cx+','+cy,cur=list.map(it=>this._signature(it));
   let common=0;if(this.prevKey===cameraKey)while(common<cur.length&&common<this.prev.length&&cur[common]===this.prev[common])common++;
   if(this.baseKey!==cameraKey||this.baseCount!==common){
     this.baseColor.fill(0);this.baseDepth.fill(-Infinity);let n=0;for(let i=0;i<common;i++)n+=this._draw(list[i],cam,this.baseColor,this.baseDepth);
     this.baseCount=common;this.baseKey=cameraKey;this.baseTriangles=n;
   }
   this.color.set(this.baseColor);this.depth.set(this.baseDepth);
   let n=this.baseTriangles||0;for(let i=common;i<list.length;i++)n+=this._draw(list[i],cam,this.color,this.depth);
   this.ctx.putImageData(this.image,0,0);this.triangles=n;this.cachedModules=common;this.prev=cur;this.prevKey=cameraKey;
 }
}
global.OrbitCpuEngine=OrbitCpuEngine;
})(window);