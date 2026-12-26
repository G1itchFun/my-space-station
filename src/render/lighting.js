(function(global){
'use strict';
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const markers=[[147/255,193/255,241/255]];
function isMarker(r,g,b){
  for(const m of markers)if(Math.abs(r-m[0])<=.014&&Math.abs(g-m[1])<=.014&&Math.abs(b-m[2])<=.014)return true;
  return false;
}
function triangle(data,i=0){
  if(!isMarker(data[i+6],data[i+7],data[i+8]))return 0;
  const ax=data[i],ay=data[i+1],az=data[i+2],bx=data[i+9]-ax,by=data[i+10]-ay,bz=data[i+11]-az,cx=data[i+18]-ax,cy=data[i+19]-ay,cz=data[i+20]-az;
  const dx=bx-cx,dy=by-cy,dz=bz-cz;
  if(Math.max(bx*bx+by*by+bz*bz,cx*cx+cy*cy+cz*cz,dx*dx+dy*dy+dz*dz)>.074)return 0;
  const nx=by*cz-bz*cy,ny=bz*cx-bx*cz,nz=bx*cy-by*cx;
  return nx*nx+ny*ny+nz*nz<=.002304?1:0;
}
function mask(data){
  const out=new Uint8Array(Math.floor(data.length/27));
  for(let i=0,j=0;j<out.length;i+=27,j++)out[j]=triangle(data,i);
  return out;
}
function exposure(eclipse,emissive=0,localLight=0){
  const e=clamp(eclipse),m=clamp(emissive),local=clamp(localLight);return 1-e*(1-Math.max(.20+.26*m,local));
}
function apply(rgb,eclipse,emissive=0,localLight=0){
  const f=exposure(eclipse,emissive,localLight);return rgb.map(v=>clamp(v*f));
}
global.OrbitLighting={nightHull:.20,nightLamp:.46,triangle,mask,exposure,factor:(emissive,eclipse,localLight=0)=>exposure(eclipse,emissive,localLight),apply,isMarker};
})(typeof window!=='undefined'?window:globalThis);