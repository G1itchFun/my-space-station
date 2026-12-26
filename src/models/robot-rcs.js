(function(g){
'use strict';
const EPS=1e-6,MAX=.115,MAX_CACHE=144,STATE_CAP=192,add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1)),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),yawBasis=y=>[[Math.cos(y),0,-Math.sin(y)],[0,1,0],[Math.sin(y),0,Math.cos(y)]],basisMap=(B,p)=>add(add(mul(B[0],p[0]),mul(B[1],p[1])),mul(B[2],p[2])),invMap=(B,p)=>B.map(a=>dot(p,a)),finite=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
const rgb=x=>[(x>>16&255)/255,(x>>8&255)/255,(x&255)/255],P={ink:0x283544,metal:0x8497a6,white:0xe8eef1,blue:0x689ed5,ice:0xc6eaff,warm:0xffd391,hot:0xfff6df};
function tri(out,a,b,c,col){const n=norm(cross(sub(b,a),sub(c,a))),v=rgb(col);for(const p of [a,b,c])out.push(...p,...n,...v);}
function cone(out,a,b,r0,r1,col,n=8,caps=true){const d=norm(sub(b,a)),u=norm(cross(Math.abs(d[1])>.8?[1,0,0]:[0,1,0],d)),v=cross(d,u),A=[],B=[];for(let i=0;i<n;i++){const t=(i+.5)*Math.PI*2/n,q=add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));A.push(add(a,mul(q,r0)));B.push(add(b,mul(q,r1)));}
 for(let i=0;i<n;i++){const j=(i+1)%n;tri(out,A[i],A[j],B[j],col);tri(out,A[i],B[j],B[i],col);if(caps){tri(out,a,A[j],A[i],col);tri(out,b,B[i],B[j],col);}}
}
function rayTri(p,d,a,b,c){const u=sub(b,a),v=sub(c,a),h=cross(d,v),det=dot(u,h);if(Math.abs(det)<EPS)return Infinity;const s=sub(p,a),f=1/det,x=dot(s,h)*f;if(x<-EPS||x>1+EPS)return Infinity;const q=cross(s,u),y=dot(d,q)*f;if(y<-EPS||x+y>1+EPS)return Infinity;const t=dot(v,q)*f;return t>=-EPS?Math.max(0,t):Infinity;}
function rayMesh(raw,p,d,furthest=false){let hit=furthest?-Infinity:Infinity;for(let i=0;i<raw.length;i+=27){const a=Array.from(raw.subarray(i,i+3)),b=Array.from(raw.subarray(i+9,i+12)),c=Array.from(raw.subarray(i+18,i+21)),t=rayTri(p,d,a,b,c);if(Number.isFinite(t))hit=furthest?Math.max(hit,t):Math.min(hit,t);}return hit;}
function box(raw){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<raw.length;i+=9)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],raw[i+j]);hi[j]=Math.max(hi[j],raw[i+j]);}return{lo,hi};}
function fit(raw,outer){const b=box(raw);return b.lo.every((v,j)=>v>=outer.lo[j]-1e-6&&b.hi[j]<=outer.hi[j]+1e-6);}
let geometry=null;
function build(){
 if(geometry)return geometry;const raw=g.OrbitCourier.make(),outer=box(raw),defs=[
 ['rear-left',[-.34572,-.0387,-.10],[-1,0,0],true],['rear-right',[-.34572,-.0387,.10],[-1,0,0],true],
 ['front-left',[0,-.072,-.105],[1,0,0],false],['front-right',[0,-.072,.105],[1,0,0],false],
 ['left',[-.24,-.037,0],[0,0,-1],false],['right',[-.24,-.037,0],[0,0,1],false],
 ['upper',[-.25,0,0],[0,1,0],false],['lower',[-.16,0,0],[0,-1,0],false]];
 const mounts=[],hard=[];for(let i=0;i<defs.length;i++){const [id,p,d,old]=defs[i];let surface=p;if(!old){const h=rayMesh(raw,p,d,true);if(!Number.isFinite(h))throw Error('Visual port not attached '+id);surface=add(p,mul(d,h));}
 const radius=old?.032:.026,extension=old?.0:.019,lip=add(surface,mul(d,extension));const shell=[];if(!old){cone(shell,add(surface,mul(d,-.007)),add(surface,mul(d,.008)),radius,radius,P.ink);cone(shell,add(surface,mul(d,.008)),lip,radius,radius*.83,P.metal);cone(shell,add(lip,mul(d,-.001)),lip,radius*.65,radius*.65,P.ink);}
 if(shell.length&&!fit(new Float32Array(shell),outer))throw Error('Visual port outside prevalidated robot box '+id);hard.push(...shell);
 const exit=add(lip,mul(d,.003));const u=norm(cross(Math.abs(d[1])>.8?[1,0,0]:[0,1,0],d)),v=cross(d,u);let clearance=Infinity;for(const a of [0,1,2,3,4,5,6,7]){const t=a*Math.PI/4,q=add(exit,add(mul(u,Math.cos(t)*.023),mul(v,Math.sin(t)*.023)));clearance=Math.min(clearance,rayMesh(raw,q,d));}
 if(clearance<.028)throw Error('Existing body obstructs visual port '+id+' '+clearance);mounts.push({id,index:i,exit,direction:d,radius,clearance,existing:old});}
 let i0=0,i1=9,i2=18;
 for(let i=9;i<raw.length;i+=9)if(Math.hypot(...sub(Array.from(raw.subarray(i,i+3)),Array.from(raw.subarray(i0,i0+3))))>.05){i1=i;break;}
 for(let i=9;i<raw.length;i+=9){const A=Array.from(raw.subarray(i0,i0+3)),B=Array.from(raw.subarray(i1,i1+3)),C=Array.from(raw.subarray(i,i+3));if(Math.hypot(...cross(sub(B,A),sub(C,A)))>.003){i2=i;break;}}
 geometry={raw,outer,mounts,hardware:new Float32Array(hard),basisIds:[i0,i1,i2]};return geometry;
}
function localBasis(raw,idx){const a=Array.from(raw.subarray(idx[0],idx[0]+3)),b=Array.from(raw.subarray(idx[1],idx[1]+3)),c=Array.from(raw.subarray(idx[2],idx[2]+3)),x=norm(sub(b,a)),z=norm(cross(x,sub(c,a))),y=cross(z,x);return[x,y,z];}
const orientationCache=new Map();
function pose(r){
 const G=build(),y=Number(r.rotationY??r.yaw)||0,B=yawBasis(y),raw=r.data;
 if(!raw||raw===G.raw)return {B,key:'base',yaw:y,baked:false};
 if(raw.length!==G.raw.length)return null;const pk=r.key||null;
 let axes=pk?orientationCache.get(pk):null;if(!axes){const A=localBasis(G.raw,G.basisIds),Q=localBasis(raw,G.basisIds);axes=[[1,0,0],[0,1,0],[0,0,1]].map(v=>basisMap(Q,invMap(A,v)));
  for(let i=0;i<raw.length;i+=Math.max(9,Math.floor(raw.length/9/100)*9)){const v=basisMap(axes,Array.from(G.raw.subarray(i,i+3))),z=Array.from(raw.subarray(i,i+3));if(Math.hypot(...sub(v,z))>2e-5)return null;}
  if(pk){if(orientationCache.size>=MAX_CACHE)orientationCache.delete(orientationCache.keys().next().value);orientationCache.set(pk,axes);}}
 return {B:axes.map(v=>basisMap(B,v)),key:pk||axes.flat().map(x=>x.toFixed(4)).join(','),yaw:y,baked:true,local:axes};
}
function transform(raw,B){const out=new Float32Array(raw);for(let i=0;i<raw.length;i+=9){out.set(basisMap(B,Array.from(raw.subarray(i,i+3))),i);out.set(basisMap(B,Array.from(raw.subarray(i+3,i+6))),i+3);}return out;}
function clearAABB(p,d,raw,radius){const b=raw?.worldBounds||raw?.bounds||raw;if(!b?.lo||!b?.hi)return Infinity;let lo=0,hi=Infinity;for(let i=0;i<3;i++){const a=b.lo[i]-radius,b1=b.hi[i]+radius;if(Math.abs(d[i])<1e-9){if(p[i]<a||p[i]>b1)return Infinity;}else{const x=(a-p[i])/d[i],y=(b1-p[i])/d[i];lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));if(hi<lo)return Infinity;}}return hi>=0?Math.max(0,lo):Infinity;}
const meshCache=new Map();function cached(key,fn){if(meshCache.has(key)){const v=meshCache.get(key);meshCache.delete(key);meshCache.set(key,v);return v;}if(meshCache.size>=MAX_CACHE)meshCache.delete(meshCache.keys().next().value);const v=fn();meshCache.set(key,v);return v;}
function plume(m,len,kind){const q=[],p=m.exit,d=m.direction,a=t=>add(p,mul(d,len*t)),r=.0165;cone(q,a(0),a(.28),r,r*1.10,kind==='brake'?P.warm:P.hot,8);cone(q,a(.28),a(.66),r*1.10,r*.76,P.ice,8);cone(q,a(.66),a(1),r*.76,r*.39,P.blue,8);return new Float32Array(q);}
function angleDelta(a,b){const d=Math.atan2(Math.sin(a-b),Math.cos(a-b));return d;}
function create(){
 const previous=new Map(),state={frames:0,unknown:0,blocked:0};
 function cue(r,opts,ps){const id=r.id??opts.id,now=Number(opts.elapsed),pos=r.pos||r.robotPos;if(!finite(pos)||!Number.isFinite(now))return{kind:'idle',pulse:0};const prior=id!==undefined?previous.get(id):null,dt=prior?now-prior.t:0,velocity=finite(r.velocity)?r.velocity:prior&&dt>1e-4&&dt<3?mul(sub(pos,prior.pos),1/dt):[0,0,0],speed=Math.hypot(...velocity),pulse=clamp(Number(r.pulse??opts.pulse)||0),phase=r.phase||opts.phase||r.stage,progress=Number(r.segmentProgress??opts.segmentProgress);
  const yaw=Number(r.yaw??r.rotationY)||0,dy=prior&&dt>1e-4&&dt<3?angleDelta(yaw,prior.yaw):0,delta=prior&&dt>1e-4&&dt<3?speed-prior.speed:0,travel=speed>.001?norm(velocity):finite(r.thrust)&&Math.hypot(...r.thrust)>.001?norm(mul(r.thrust,-1)):null;
  if(id!==undefined){if(previous.size>=STATE_CAP&&!previous.has(id))previous.delete(previous.keys().next().value);previous.set(id,{pos:pos.slice(),t:now,speed,yaw});}
  if(r.mode==='docked'||r.mode==='packed'||r.mode==='carrier'||['home-docked','fasten','locked','waiting'].includes(phase)||pulse<.025)return{kind:'idle',pulse:0};
  if(travel&&Number.isFinite(progress)){return{kind:progress<.5?'accelerate':'brake',direction:progress<.5?mul(travel,-1):travel,pulse};}
  if(travel&&prior&&Math.abs(delta)>.0015)return{kind:delta>0?'accelerate':'brake',direction:delta>0?mul(travel,-1):travel,pulse};
  if(prior&&Math.abs(dy)>.008){return{kind:'turn',direction:ps.B[2].map(x=>x*(dy>0?1:-1)),pulse:Math.min(pulse,.8),turn:dy>0?1:-1};}
  if(travel&&Math.abs(dot(travel,ps.B[0]))<.55)return{kind:'side',direction:mul(travel,-1),pulse:pulse*.75};
  return{kind:'idle',pulse:0};
 }
 function frame(r,opts={}){
  const G=build(),ps=pose(r),pos=r.pos||r.robotPos,s=Array.isArray(r.scale)?r.scale[0]:Number(r.scale??r.robotScale??.82),scale=[s,s,s];if(!ps||!finite(pos)||!(s>0)){state.unknown++;return{meshes:[],active:[],kind:'unknown'};}
  const hk='robot-rcs:hardware'+(ps.baked?':'+ps.key:''),hd=ps.baked?cached(hk,()=>transform(G.hardware,ps.local)):G.hardware,meshes=[{key:hk,data:hd,pos,rotationY:ps.yaw,scale,localLight:.2,kind:'hardware'}],active=[],v=cue(r,opts,ps);state.frames++;
  if(!v.direction||v.pulse<.05)return{meshes,active,kind:v.kind};
  const obstacles=[...(opts.obstacles||[]),...(opts.payloadBounds?[opts.payloadBounds]:[])],dir=norm(invMap(ps.B,v.direction));
  for(const m of G.mounts){let score=dot(m.direction,dir);if(v.kind==='turn'&&m.id.startsWith('rear'))score=0;if(score<.50)continue;
   const p=add(pos,mul(basisMap(ps.B,m.exit),s)),worldD=basisMap(ps.B,m.direction);let cl=m.clearance;
   for(const o of obstacles){if(o?.robotId===r.id&&r.id!==undefined)continue;cl=Math.min(cl,clearAABB(p,worldD,o,.021*s)/s);}
   let length=Math.min(MAX*v.pulse*Math.max(.62,score),cl-.007);length=Math.floor(Math.max(0,length)/.012)*.012;
   if(length<.024){state.blocked++;continue;}const key='robot-rcs:'+m.id+':'+v.kind+':'+Math.round(length*1000)+(ps.baked?':'+ps.key:''),raw=cached(key,()=>{const q=plume(m,length,v.kind);return ps.baked?transform(q,ps.local):q;});
   meshes.push({key,data:raw,pos,rotationY:ps.yaw,scale,localLight:.95,importantLamp:true,kind:'exhaust',mount:m.id,length:length*s});active.push({mount:m.id,length:length*s,origin:p,end:add(p,mul(worldD,length*s)),kind:v.kind});}
  return{meshes,active,kind:v.kind};
 }
 return{frame,stats:()=>({...state,cacheSize:meshCache.size,tracked:previous.size}),reset:()=>previous.clear()};
}
g.OrbitRobotRCS={create,inspect:()=>build(),maxLength:MAX,cacheLimit:MAX_CACHE,pose};
})(typeof window!=='undefined'?window:globalThis);
