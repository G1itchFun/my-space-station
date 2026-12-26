
(function(global){
'use strict';
const LEVELS=[.24,.30,.38,.46,.54,.62,.70],memo=new Map(),LIMIT=112;
const FACE={right:[0,2,1],left:[0,2,1],top:[1,0,2],bottom:[1,0,2],front:[2,0,1],rear:[2,0,1]};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
function world(v,d){const a=d.rotationY||0,c=Math.cos(a),s=Math.sin(a),p=d.pos||[0,0,0];return add([c*v[0]+s*v[2],v[1],-s*v[0]+c*v[2]],p);}
function raw(d){return d.data||d.raw;}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
const sourceCache=new WeakMap();
function sourceSegments(d){const data=raw(d);if(!data||!data.length)return [];const k=JSON.stringify([d.face,d.locations,d.pos,d.rotationY]);let by=sourceCache.get(data);if(!by){by=new Map();sourceCache.set(data,by);}if(by.has(k))return by.get(k);const v=sourceSegmentsRaw(d);if(by.size>=4)by.delete(by.keys().next().value);by.set(k,v);return v;}
function sourceSegmentsRaw(d){
 const data=raw(d),f=FACE[d.face],out=[];
 if(!data||!data.length)return out;
 if(f&&Array.isArray(d.locations)&&d.locations.length){
  const [a,u,v]=f;
  for(const loc of d.locations){
   let lo=Infinity,hi=-Infinity,normal=0,across=0,count=0;
   for(let i=0;i<data.length;i+=9){
    if(Math.max(data[i+6],data[i+7],data[i+8])<.53)continue;
    if(Math.abs(data[i+u]-loc[0])>.91||Math.abs(data[i+v]-loc[1])>.32)continue;
    lo=Math.min(lo,data[i+u]);hi=Math.max(hi,data[i+u]);normal+=data[i+a];across+=data[i+v];count++;
   }
   if(!count){lo=loc[0]-.70;hi=loc[0]+.70;normal=0;across=loc[1];count=1;}
   const p=[0,0,0],q=[0,0,0];p[a]=q[a]=normal/count;p[u]=lo;q[u]=hi;p[v]=q[v]=across/count;
   out.push({a:world(p,d),b:world(q,d),face:d.face});
  }
 }else{
  for(let i=0;i<data.length;i+=27){
   if(Math.max(data[i+6],data[i+7],data[i+8])<.53)continue;
   const a=world([data[i],data[i+1],data[i+2]],d),b=world([data[i+9],data[i+10],data[i+11]],d),c=world([data[i+18],data[i+19],data[i+20]],d);
   const pairs=[[a,b],[a,c],[b,c]].sort((x,y)=>dot(sub(y[0],y[1]),sub(y[0],y[1]))-dot(sub(x[0],x[1]),sub(x[0],x[1])));
   out.push({a:pairs[0][0],b:pairs[0][1],face:d.face});
  }
 }
 return out;
}
function prepareSources(sources){return sources.map(s=>{const vx=s.b[0]-s.a[0],vy=s.b[1]-s.a[1],vz=s.b[2]-s.a[2];return{face:s.face,ax:s.a[0],ay:s.a[1],az:s.a[2],vx,vy,vz,den:vx*vx+vy*vy+vz*vz||1};});}
function lightAt(px,py,pz,nx,ny,nz,sources,face,wrap){let distance=Infinity;for(const q of sources){if(face&&!wrap&&q.face&&q.face!==face)continue;const wx=px-q.ax,wy=py-q.ay,wz=pz-q.az,t=clamp((wx*q.vx+wy*q.vy+wz*q.vz)/q.den),dx=q.ax+q.vx*t-px,dy=q.ay+q.vy*t-py,dz=q.az+q.vz*t-pz,k=Math.hypot(dx,dy,dz);if(wrap&&nx*dx+ny*dy+nz*dz<-.45*k)continue;distance=Math.min(distance,k);}if(!Number.isFinite(distance))return 0;const value=.24+.46*Math.exp(-Math.pow(distance/1.00,1.8));let zone=0,best=Infinity;for(let i=0;i<LEVELS.length;i++){const e=Math.abs(value-LEVELS[i]);if(e<best){best=e;zone=i;}}return zone;}
function split(d,sources,stamp){
 const data=raw(d);if(!data||!data.length)return [];
 const key=(d.key||'core-zone')+':light-zones:'+stamp;
 if(memo.has(key)){const v=memo.get(key);memo.delete(key);memo.set(key,v);return v;}
 const groups=Array.from({length:LEVELS.length},()=>[]),angle=d.rotationY||0,c=Math.cos(angle),s=Math.sin(angle),pos=d.pos||[0,0,0];
 for(let i=0;i<data.length;i+=27){
  const x=(data[i]+data[i+9]+data[i+18])/3,y=(data[i+1]+data[i+10]+data[i+19])/3,z=(data[i+2]+data[i+11]+data[i+20])/3,px=c*x+s*z+pos[0],py=y+pos[1],pz=-s*x+c*z+pos[2],nx=c*data[i+3]+s*data[i+5],ny=data[i+4],nz=-s*data[i+3]+c*data[i+5];
  const zone=lightAt(px,py,pz,nx,ny,nz,sources,d.face,d.wrap);
  groups[zone].push(i);
 }
 const out=[];
 groups.forEach((inds,z)=>{
  if(!inds.length)return;
  const part=new Float32Array(inds.length*27);
  for(let i=0;i<inds.length;i++)for(let j=0;j<27;j++)part[i*27+j]=data[inds[i]+j];
  const q={...d,key:key+':'+z,data:part,localLight:LEVELS[z],lamp:false,zone:z,sourceKey:d.key};
  if(d.raw)q.raw=part;
  out.push(q);
 });
 if(memo.size>=LIMIT)memo.delete(memo.keys().next().value);memo.set(key,out);return out;
}
function make(descriptors,eclipse=null){
 const all=Array.isArray(descriptors)?descriptors:[];
 if(eclipse!==null&&Number(eclipse)<=0)return all.map(d=>({...d,localLight:d.lamp?.92:.24}));
 const sources=all.filter(d=>d.lamp).flatMap(sourceSegments);
 const signature=hash(sources.map(x=>[x.face,...x.a,...x.b].map(v=>typeof v==='number'?v.toFixed(4):v).join(',')).sort().join(';'));
 const out=[],prepared=prepareSources(sources);
 for(const d of all){
  if(d.lamp){out.push({...d,localLight:.92,importantLamp:true});continue;}
  out.push(...split(d,prepared,signature));
 }
 return out;
}
global.OrbitCoreLightZones={make,split:make,levels:LEVELS.slice(),sources:sourceSegments};
})(typeof window!=='undefined'?window:globalThis);
