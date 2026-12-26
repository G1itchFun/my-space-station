(function(global){
'use strict';
const EPS=1e-5,RAD=Math.PI/180,STEP=2*RAD;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(v,s)=>v.map(x=>x*s),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=v=>mul(v,1/(Math.hypot(...v)||1));
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=x=>{x=clamp(x);return x*x*x*(10+x*(-15+6*x));};
const overlap=(a,b)=>a.lo.every((x,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(x,b.lo[i])>EPS);
const boxOf=x=>x.worldBounds||x;
const cache=new Map();
function rotate(v,axis,angle){
 if(Math.abs(angle)<1e-10)return v.slice();
 const c=Math.cos(angle),s=Math.sin(angle);return add(add(mul(v,c),mul(cross(axis,v),s)),mul(axis,dot(axis,v)*(1-c)));
}
function centreOf(b){return b.lo.map((x,i)=>(x+b.hi[i])/2);}
function segment(a,b,start,end){const d=sub(a,b),dist=Math.hypot(...d);return {a,b,start,end,dist,dir:dist?mul(d,1/dist):[0,0,0]};}
function taller(r,extra){
 if(extra===0)return r;
 const shift=[0,(r.group.vector[1]<0?-1:1)*extra,0],a=r.segments[0],b=r.segments[1];
 const segs=[segment(add(a.a,shift),add(a.b,shift),a.start,a.end),segment(add(b.a,shift),b.b.slice(),b.start,b.end)];
 return {...r,segments:segs,startOffset:segs[0].a.slice(),height:(r.height||0)+extra,breaks:[0,1,...segs.flatMap(s=>[s.start,s.end])].sort((a,b)=>a-b)};
}
function turnSpec(r,degrees,sign=1){
 const vertical=r.kind==='front-back',axis=vertical?norm(cross(r.group.vector,r.segments[0].dir)):[0,1,0],angle=degrees*RAD*(vertical?1:sign);
 const start=vertical?r.segments[0].end:Math.max(.08,r.segments[0].start),end=vertical?r.segments[1].start:Math.min(.56,r.segments[0].end-.12);
 return {route:r,axis,centre:centreOf(r.group.bounds),angleMax:angle,start,end,vertical,turned:degrees>0,safe:true};
}
function angleAt(p,t){
 const raw=p.angleMax*(1-ease((t-p.start)/(p.end-p.start||1)));
 const q=Math.min(Math.abs(p.angleMax),Math.round(Math.abs(raw)/STEP)*STEP);
 return Math.sign(raw)*q;
}
function sample(p,phase){
 const fs=OrbitApproach.sample(p.route,phase),angle=angleAt(p,phase),turning=p.turned&&phase>=p.start&&phase<p.end;
 return {...fs,rotationAxis:p.axis.slice(),angle,centre:p.centre.slice(),turning,angleMax:p.angleMax,turnTorque:turning?mul(p.axis,-Math.sign(p.angleMax)):[0,0,0]};
}
function vector(p,v){return rotate(v,p.rotationAxis||p.axis,p.angle||0);}
function inverseVector(p,v){return rotate(v,p.rotationAxis||p.axis,-(p.angle||0));}
function position(p,v){return add(add(p.centre,vector(p,sub(v,p.centre))),p.offset||[0,0,0]);}
function socket(p,modulePos,local){return add(position(p,modulePos),vector(p,local));}
function sweepRotation(plan,t0,t1){
 const b=plan.route.group.bounds,c=plan.centre,axis=plan.axis,a0=angleAt(plan,t0),a1=angleAt(plan,t1),loA=Math.min(a0,a1),hiA=Math.max(a0,a1);
 const o0=OrbitApproach.sample(plan.route,t0).offset,o1=OrbitApproach.sample(plan.route,t1).offset;
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let x of [b.lo[0],b.hi[0]])for(let y of [b.lo[1],b.hi[1]])for(let z of [b.lo[2],b.hi[2]]){
  const r=sub([x,y,z],c),along=mul(axis,dot(axis,r)),A=sub(r,along),B=cross(axis,r);
  for(let j=0;j<3;j++){
   const f=t=>c[j]+along[j]+A[j]*Math.cos(t)+B[j]*Math.sin(t);
   let mn=Math.min(f(loA),f(hiA)),mx=Math.max(f(loA),f(hiA));
   if(hiA-loA>1e-12){
    const e=Math.atan2(B[j],A[j]);
    for(let k=Math.ceil((loA-e)/Math.PI);k<=Math.floor((hiA-e)/Math.PI);k++){const v=f(e+k*Math.PI);mn=Math.min(mn,v);mx=Math.max(mx,v);}
   }
   lo[j]=Math.min(lo[j],mn+Math.min(o0[j],o1[j]));hi[j]=Math.max(hi[j],mx+Math.max(o0[j],o1[j]));
  }
 }
 return {lo,hi};
}
function ticksFor(plans){
 const n=32,out=[0,1];
 for(let i=1;i<n;i++)out.push(i/n);
 for(const p of plans)out.push(p.start,p.end,...p.route.segments.flatMap(s=>[s.start,s.end]));
 return [...new Set(out.map(v=>Math.round(v*1e9)/1e9))].sort((a,b)=>a-b);
}
function envelopes(p,ticks){return ticks.slice(1).map((v,i)=>sweepRotation(p,ticks[i],v));}
function projection(b,v){let lo=0,hi=0;for(let j=0;j<3;j++){const a=b.lo[j]*v[j],c=b.hi[j]*v[j];lo+=Math.min(a,c);hi+=Math.max(a,c);}return [lo,hi];}
function visibleHold(p,opts){
 if(!p.vertical||!p.turned||!Number.isFinite(opts.halfHeight)||!Number.isFinite(opts.aspect))return true;
 const az=.14,n=Math.hypot(az,1),a=38*RAD,r=opts.right||[1/n,0,-az/n],u=opts.up||[-az/n*Math.sin(a),Math.cos(a),-Math.sin(a)/n];
 const b=sweepRotation(p,p.start,p.end),x=projection(b,r),y=projection(b,u),hh=opts.halfHeight,hw=hh*opts.aspect;
 return Math.max(Math.abs(x[0]),Math.abs(x[1]))<hw*.99&&Math.max(Math.abs(y[0]),Math.abs(y[1]))<hh*.98;
}
function stationSafe(p,obstacles){
 const ticks=ticksFor([p]),bb=envelopes(p,ticks);
 return bb.every(b=>!obstacles.some(o=>overlap(b,o)));
}
function pairSafe(a,b){
 const t=ticksFor([a,b]),aa=envelopes(a,t),bb=envelopes(b,t);
 return aa.every((p,i)=>!overlap(p,bb[i]));
}
function candidates(r,idx,obstacles,opts){
 const result=[],vertical=r.kind==='front-back';
 if(vertical){
  const shifts=[0,.8,1.6,2.4,3.2,4.8,6.4,8];
  for(const deg of [90,85,80,75,70,65,60,55,50,45,40,35,30,25,20,15,10,5]){
   for(const extra of shifts){const p=turnSpec(taller(r,extra),deg);if(visibleHold(p,opts)&&stationSafe(p,obstacles))result.push(p);}
   if(result.length>=9&&deg<=50)break;
  }
 }else{
  for(const deg of [15,12,9,6,3])for(const s of [idx%2?-1:1,idx%2?1:-1]){
   const p=turnSpec(r,deg,s);if(stationSafe(p,obstacles))result.push(p);
  }
 }
 const base=turnSpec(r,0);if(stationSafe(base,obstacles))result.push(base);return result;
}
function make(routes,installed,opts={}){
 const obstacles=(installed||[]).map(boxOf).filter(b=>b&&Array.isArray(b.lo)&&Array.isArray(b.hi));
 const sets=routes.map((r,i)=>candidates(r,i,obstacles,opts)),picked=[];
 function solve(i){
  if(i===sets.length)return true;
  for(const p of sets[i]){
   if(picked.some(o=>!pairSafe(p,o)))continue;
   picked.push(p);if(solve(i+1))return true;picked.pop();
  }
  return false;
 }
 if(!solve(0))throw Error('No collision-free attitude-turn solution');
 return picked;
}
function reservations(p){
 const t=ticksFor([p]),b=envelopes(p,t);
 return b.map((worldBounds,i)=>({id:950000+i,type:'approachTurnSweep',worldBounds}));
}
function transformRaw(raw,p,sourceKey='mesh'){
 const angle=p.angle||0,axis=p.rotationAxis||p.axis||[0,1,0];
 if(Math.abs(angle)<1e-10)return {key:sourceKey,data:raw};
 const key='approach-turn:'+sourceKey+':'+axis.map(v=>v.toFixed(5)).join(',')+':'+(angle/RAD).toFixed(3);
 if(cache.has(key)){const v=cache.get(key);cache.delete(key);cache.set(key,v);return v;}
 const out=new Float32Array(raw.length),[x,y,z]=axis,c=Math.cos(angle),s=Math.sin(angle),t=1-c;
 const m00=c+x*x*t,m01=x*y*t-z*s,m02=x*z*t+y*s,m10=y*x*t+z*s,m11=c+y*y*t,m12=y*z*t-x*s,m20=z*x*t-y*s,m21=z*y*t+x*s,m22=c+z*z*t;
 for(let i=0;i<raw.length;i+=9){
  const px=raw[i],py=raw[i+1],pz=raw[i+2],nx=raw[i+3],ny=raw[i+4],nz=raw[i+5];
  out[i]=m00*px+m01*py+m02*pz;out[i+1]=m10*px+m11*py+m12*pz;out[i+2]=m20*px+m21*py+m22*pz;
  out[i+3]=m00*nx+m01*ny+m02*nz;out[i+4]=m10*nx+m11*ny+m12*nz;out[i+5]=m20*nx+m21*ny+m22*nz;
  out[i+6]=raw[i+6];out[i+7]=raw[i+7];out[i+8]=raw[i+8];
 }
 const result={key,data:out};if(cache.size>=36)cache.delete(cache.keys().next().value);cache.set(key,result);return result;
}
global.OrbitApproachTurn={make,sample,vector,inverseVector,position,socket,transformRaw,sweep:sweepRotation,reservations,ticks:ticksFor,angleAt,stationSafe,pairSafe};
})(typeof window!=='undefined'?window:globalThis);