(function(global){
'use strict';
const S=3.2,EPS=1e-5;
const groupsMemo=new Map(),poseMemo=new Map(),pathMemo=new Map();
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*x*(10+x*(-15+6*x));};
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const mul=(a,t)=>a.map(v=>v*t);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1));
const sgn=x=>x<0?-1:1;
function orient(v,axis){
 const [x,y,z]=v;
 switch(axis){case '-x':return[-x,y,-z];case 'y':return[-y,x,z];case '-y':return[y,-x,z];case 'z':return[-z,y,x];case '-z':return[z,y,-x];default:return[x,y,z];}
}
function axisOf(m){return (m.direction<0?'-':'')+(m.axis||'x');}
function bounds(data){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<data.length;i+=9)for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],data[i+a]);hi[a]=Math.max(hi[a],data[i+a]);}
 return {lo,hi};
}
function translateBox(b,p){return {lo:add(b.lo,p),hi:add(b.hi,p)};}
function sweptBox(b,p){return {lo:b.lo.map((v,i)=>v+Math.min(0,p[i])),hi:b.hi.map((v,i)=>v+Math.max(0,p[i]))};}
function overlaps(a,b){return a.lo.every((v,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(v,b.lo[i])>EPS);}
function samePrefix(a,b){if(b.length<=a.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
function components(delta){
 const n=delta.length/27,parent=new Int32Array(n),rank=new Uint8Array(n),seen=new Map();
 for(let i=0;i<n;i++)parent[i]=i;
 function find(a){while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a];}return a;}
 function join(a,b){a=find(a);b=find(b);if(a===b)return;if(rank[a]<rank[b]){const c=a;a=b;b=c;}parent[b]=a;if(rank[a]===rank[b])rank[a]++;}
 for(let t=0;t<n;t++)for(let j=0;j<3;j++){const i=t*27+j*9,key=[delta[i],delta[i+1],delta[i+2]].map(v=>Math.round(v*100000)).join(',');const prev=seen.get(key);if(prev===undefined)seen.set(key,t);else join(t,prev);}
 const out=new Map();
 for(let t=0;t<n;t++){const id=find(t);if(!out.has(id))out.set(id,{indices:[],lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]});const c=out.get(id);c.indices.push(t);for(let j=0;j<3;j++)for(let k=0;k<3;k++){const v=delta[t*27+j*9+k];c.lo[k]=Math.min(c.lo[k],v);c.hi[k]=Math.max(c.hi[k],v);}}
 return [...out.values()].map(c=>({...c,center:c.lo.map((v,i)=>(v+c.hi[i])/2),span:c.lo.map((v,i)=>c.hi[i]-v)}));
}
function bucket(type,from,c){
 const [x,y,z]=c.center;
 if(type==='verticalHub')return 'corner:'+sgn(x)+':'+sgn(y)+':'+sgn(z);
 if(type==='solar'){
  const side=sgn(z),tip=from===1?4.55:5.66;
  if(Math.abs(z)>tip)return 'tip:'+side;
  let row=Math.max(0,Math.min(3,Math.round((Math.abs(z)-1.65)/1.09)));
  return 'bank:'+side+':'+sgn(x)+':'+row;
 }
 if(type==='storage'){
  const split=from===1?1.06:1.58;
  if(y<split)return 'mount:0';
  return 'crate:'+sgn(x);
 }
 const topPriority=y>.88&&['core','hab','observation','medical','fuel','greenhouse','thermal','lab','power','dock','shipyard','workshop','truss'].includes(type);
 if(topPriority)return c.span[0]>1.2&&c.span[1]<.2?'mount:top':'top:main';
 const isSide=Math.abs(z)>.45&&c.span[2]<1.20;
 if(isSide)return 'side:'+sgn(z);
 if(y>.45)return c.span[0]>1.2&&c.span[1]<.2?'mount:top':'top:main';
 if(Math.abs(x)>.65&&c.span[0]<.45)return 'end:'+sgn(x);
 return 'main:0';
}
function rotatePoint(v,a,theta){const c=Math.cos(theta),s=Math.sin(theta);return add(add(mul(v,c),mul(cross(a,v),s)),mul(a,dot(a,v)*(1-c)));}
function solarHinge(name,box,axis){
 const b=name.split(':'),tip=b[0]==='tip',sign=Number(b[tip?1:2])||1;
 const pivot=box.lo.map((v,i)=>(v+box.hi[i])/2);
 const dim=tip?2:0,p=sign>0?box.lo[dim]:box.hi[dim];
 pivot[dim]=p;
 const ax=orient(tip?[1,0,0]:[0,0,1],axis);
 return {pivot:orient(pivot,axis),axis:ax,angle:(tip?-sign:sign)*.90};
}
function orderName(name){
 if(name.startsWith('mount:'))return 0;
 if(name.startsWith('bank:'))return 1+Number(name.split(':')[3]);
 if(name.startsWith('tip:'))return 6;
 if(name.startsWith('corner:'))return 1+(name.includes(':-1')?1:0);
 if(name.startsWith('side:'))return 2;
 if(name.startsWith('crate:'))return 3;
 if(name.startsWith('top:'))return 3;
 return 1;
}
function groups(m,from,to){
 const type=m.type,variant=Math.abs(Number(m.id)||0)%2,axis=axisOf(m),key=type+':'+variant+':'+axis+':'+from+':'+to;
 if(groupsMemo.has(key))return groupsMemo.get(key);
 const localA=OrbitModels.make(type,variant,from),localB=OrbitModels.make(type,variant,to);
 const finalA=OrbitModels.makeOriented(type,variant,from,axis),finalB=OrbitModels.makeOriented(type,variant,to,axis);
 if(!samePrefix(localA,localB)||!samePrefix(finalA,finalB)){groupsMemo.set(key,[]);return [];}
 const raw=localB.slice(localA.length),dest=finalB.slice(finalA.length),map=new Map();
 for(const c of components(raw)){const n=bucket(type,from,c);if(!map.has(n))map.set(n,[]);map.get(n).push(...c.indices);}
 const out=[];
 for(const [name,idx] of map){
  idx.sort((a,b)=>a-b);const local=new Float32Array(idx.length*27),data=new Float32Array(idx.length*27);
  for(let i=0;i<idx.length;i++){local.set(raw.subarray(idx[i]*27,idx[i]*27+27),i*27);data.set(dest.subarray(idx[i]*27,idx[i]*27+27),i*27);}
  const localBounds=bounds(local),box=bounds(data),center=box.lo.map((v,i)=>(v+box.hi[i])/2);
  out.push({key:'upgrade:'+key+':'+name,name,data,indices:idx,box,center,hinge:type==='solar'?solarHinge(name,localBounds,axis):null,rank:orderName(name)});
 }
 out.sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name));groupsMemo.set(key,out);return out;
}
function posed(group,step){
 if(!step||!group.hinge)return {data:group.data,box:group.box,key:group.key};
 const key=group.key+':hinge:'+step;
 if(poseMemo.has(key))return poseMemo.get(key);
 const {axis,pivot,angle}=group.hinge,t=angle*step/16,from=group.data,out=new Float32Array(from.length);
 for(let i=0;i<from.length;i+=9){
  const p=add(pivot,rotatePoint(sub([from[i],from[i+1],from[i+2]],pivot),axis,t));
  const n=rotatePoint([from[i+3],from[i+4],from[i+5]],axis,t);
  out.set([p[0],p[1],p[2],n[0],n[1],n[2],from[i+6],from[i+7],from[i+8]],i);
 }
 const p={key,data:out,box:bounds(out)};
 poseMemo.set(key,p);return p;
}
function obstaclesOf(src,m){
 const arr=src instanceof Map?[...src.values()]:Array.isArray(src)?src:src&&typeof src==='object'?Object.values(src):[];
 const out=[];
 for(const item of arr){
  if(!item||item.id===m.id)continue;
  const b=item.worldBounds||item.bounds;
  if(b&&Array.isArray(b.lo)&&Array.isArray(b.hi)){out.push(b);continue;}
  if(Number.isFinite(item.x)&&Number.isFinite(item.y)&&Number.isFinite(item.z))out.push({lo:[item.x-1.59,item.y-1.59,item.z-1.59],hi:[item.x+1.59,item.y+1.59,item.z+1.59]});
 }
 return out;
}
function candidates(g){
 const v=g.center,dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 dirs.sort((a,b)=>dot(b,v)-dot(a,v));
 if(Math.hypot(...v)>.05)dirs.unshift(unit(v));
 return dirs;
}
function motionBox(group,dir,distance,hingeSteps,t,base){
 const travel=1-ease(t),hs=group.hinge?Math.round(hingeSteps*(1-ease(t))):0,p=posed(group,hs);
 return translateBox(p.box,add(base,mul(dir,distance*travel)));
}
function route(group,m,obstacles){
 const base=[m.x||0,m.y||0,m.z||0],final=translateBox(group.box,base),near=obstacles.filter(b=>overlaps(sweptBox(sweptBox(final,[5,5,5]),[-5,-5,-5]),b));
 const initialCollision=near.some(b=>overlaps(final,b));
 if(initialCollision)return {safe:false,dir:[0,0,0],distance:0,hingeSteps:0,reason:'final-bounds-overlap'};
 const dirs=candidates(group);
 for(const distance of [2.25,1.5,.95,.60,.36,.22,.14]){
  for(const dir of dirs){
   if(dot(dir,group.center)<-.03)continue;
   for(const hs of group.hinge?[16,10,5,0]:[0]){
    const sweep=hs?null:sweptBox(final,mul(dir,distance));
    if(sweep&&near.some(b=>overlaps(sweep,b)))continue;
    let ok=true;
    if(hs){for(let j=0;j<=32;j++){const b=motionBox(group,dir,distance,hs,j/32,base);if(near.some(q=>overlaps(b,q))){ok=false;break;}}}
    if(ok)return {safe:true,dir,distance,hingeSteps:hs};
   }
  }
 }
 return {safe:false,dir:[0,0,0],distance:0,hingeSteps:0,reason:'no-clear-approach'};
}
function routes(m,from,to,installed){
 const obs=obstaclesOf(installed,m),gs=groups(m,from,to),stamp=obs.map(b=>b.lo.concat(b.hi).map(v=>v.toFixed(3)).join(',')).sort().join(';');
 const key=[m.id,m.type,axisOf(m),m.x,m.y,m.z,from,to,stamp].join(':');
 if(pathMemo.has(key))return pathMemo.get(key);
 const result=gs.map(g=>({group:g,route:route(g,m,obs)}));if(pathMemo.size>160)pathMemo.clear();pathMemo.set(key,result);return result;
}
function frame(m,from,to,progress,installed=[]){
 const p=clamp(Number(progress)||0),parts=routes(m,from,to,installed),rankMax=Math.max(1,...parts.map(x=>x.group.rank)),base=[m.x||0,m.y||0,m.z||0],out=[];
 for(const {group:g,route:r} of parts){
  let start=.06+.31*g.rank/rankMax,end=.76+.21*g.rank/rankMax;
  if(m.type==='solar'){
    if(g.name.startsWith('tip:')){start=.68;end=.98;}
    else {start=.045+.047*Math.max(0,g.rank-1);end=.52+.047*Math.max(0,g.rank-1);}
  }else if(m.type!=='verticalHub'){
    if(g.rank===0){start=.04;end=.34;}
    else if(g.rank<=2){start=.26;end=.72;}
    else {start=.54;end=.97;}
  }
  const q=clamp((p-start)/(end-start));
  if(p<start)continue;
  if(!r.safe)continue;
  const t=ease(q),hs=g.hinge?Math.round(r.hingeSteps*(1-t)):0,pose=posed(g,hs);
  out.push({key:pose.key,data:pose.data,pos:add(base,mul(r.dir,r.distance*(1-t))),rotationY:0,scale:[1,1,1],safe:true,settled:q>=1,part:g.name,offset:r.distance*(1-t),hingeStep:hs});
 }
 out.blocked=parts.filter(x=>!x.route.safe).map(x=>({part:x.group.name,reason:x.route.reason}));
 return out;
}
function inspect(m,from,to,installed=[]){
 return routes(m,from,to,installed).map(({group:g,route:r})=>({name:g.name,triangles:g.data.length/27,indices:g.indices.slice(),...r}));
}
global.OrbitUpgradeAnimation={frame,inspect,groups,canAnimate:(m,from,to,installed=[])=>routes(m,from,to,installed).every(x=>x.route.safe)};
})(typeof window!=='undefined'?window:globalThis);