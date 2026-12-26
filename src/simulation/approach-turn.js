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
function mix32(x){x=(x^(x>>>16))>>>0;x=Math.imul(x,0x7feb352d)>>>0;x=(x^(x>>>15))>>>0;x=Math.imul(x,0x846ca68b)>>>0;return (x^(x>>>16))>>>0;}
function seedFor(r,seed){
 let h=(Number.isFinite(seed)?seed:0x6f726269)>>>0;
 for(const v of r.group.ids||r.group.modules.map(m=>m.id)){h=mix32(h^Math.imul((Number(v)||0)+1,0x9e3779b1));}
 return h;
}
function prefFor(r,seed){
 const h=seedFor(r,seed),vertical=r.kind==='front-back';
 const degrees=vertical?[45,60,75,90][h%4]:[6,9,12,15,18,21][h%6];
 const heading=[-18,-10,0,10,18][(h>>>6)%5],roll=[-.16,-.08,0,.08,.16][(h>>>11)%5],sign=(h>>>17)&1?-1:1;
 const axisType=vertical?'arrival-heading':['yaw','pitch','banked'][(h>>>19)%3];
 const timing=(h>>>23)%4,profile=['smooth','early','late','two-step'][(h>>>27)%4];
 return {h,degrees,heading,roll,sign,axisType,timing,profile};
}
function motionProgress(kind,x){
 x=clamp(x);
 if(kind==='early')return ease(Math.pow(x,.78));
 if(kind==='late')return ease(Math.pow(x,1.28));
 if(kind==='two-step'){
  if(x<.46)return .58*ease(x/.46);
  if(x<.57)return .58;
  return .58+.42*ease((x-.57)/.43);
 }
 return ease(x);
}
function turnSpec(r,degrees,settings={}){
 const vertical=r.kind==='front-back',v=r.group.vector,sign=settings.sign||1;
 let axis;
 if(vertical){
  const heading=(settings.heading||0)*RAD,d=rotate(r.segments[0].dir,v,heading),base=norm(cross(v,d));
  axis=norm(add(base,mul(v,settings.roll||0)));
 }else{
  const pitch=norm(cross(v,[0,1,0]));
  axis=settings.axisType==='pitch'?pitch:settings.axisType==='banked'?norm(add([0,1,0],mul(pitch,settings.roll<0?-.48:.48))):[0,1,0];
 }
 const angle=degrees*RAD*(vertical?1:sign),timing=settings.timing||0;
 let start,end;
 if(vertical){
  const a=r.segments[0].end,b=r.segments[1].start,dt=b-a;
  const times=[[0,1],[0,.82],[.18,1],[.08,.94]][timing%4];
  start=a+dt*times[0];end=a+dt*times[1];
 }else{
  const times=[[.07,.40],[.12,.52],[.19,.59],[.25,.66]][timing%4];
  start=Math.max(times[0],r.segments[0].start);end=Math.min(times[1],r.segments[0].end-.10);
 }
 return {route:r,axis,centre:centreOf(r.group.bounds),angleMax:angle,start,end,vertical,turned:degrees>0,safe:true,profile:settings.profile||'smooth',seed:settings.h||0,desiredDegrees:settings.degrees||degrees,heading:settings.heading||0,roll:settings.roll||0,axisType:vertical?'arrival-heading':settings.axisType||'yaw',timing};
}
function rawAngleAt(p,t){return p.angleMax*(1-motionProgress(p.profile,((t-p.start)/(p.end-p.start||1))));}
function angleAt(p,t){
 const raw=rawAngleAt(p,t),q=Math.min(Math.abs(p.angleMax),Math.round(Math.abs(raw)/STEP)*STEP);
 return Math.sign(raw)*q;
}
function sample(p,phase){
 const fs=OrbitApproach.sample(p.route,phase),angle=angleAt(p,phase),dt=.0008;
 const before=rawAngleAt(p,phase-dt),now=rawAngleAt(p,phase),after=rawAngleAt(p,phase+dt);
 const turning=p.turned&&phase>=p.start&&phase<p.end&&Math.abs(after-before)>1e-8;
 const acceleration=after-2*now+before,torqueSign=Math.abs(acceleration)>1e-8?Math.sign(acceleration):-Math.sign(p.angleMax);
 return {...fs,rotationAxis:p.axis.slice(),angle,centre:p.centre.slice(),turning,angleMax:p.angleMax,turnTorque:turning?mul(p.axis,torqueSign):[0,0,0],turnProfile:p.profile,turnTiming:p.timing,turnSeed:p.seed};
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
function validHeading(p){
 if(!p.turned)return true;
 const v=p.route.group.vector,initial=rotate(v,p.axis,p.angleMax);
 if(p.vertical){
  const h=[initial[0],0,initial[2]],n=Math.hypot(...h);
  return n<.10||dot(mul(h,1/n),p.route.segments[0].dir)>.86;
 }
 return dot(v,initial)>.90;
}
function* candidates(r,idx,obstacles,opts){
 const pref=prefFor(r,opts.seed),vertical=r.kind==='front-back';
 const seen=new Set();
 function valid(p){
  const key=[p.route.height||0,p.angleMax.toFixed(7),...p.axis.map(v=>v.toFixed(6)),p.start.toFixed(5),p.end.toFixed(5),p.profile].join('|');
  if(seen.has(key))return false;seen.add(key);
  return validHeading(p)&&visibleHold(p,opts)&&stationSafe(p,obstacles);
 }
 if(vertical){
  const angles=[pref.degrees,...[90,75,60,45,35,25,15,5].filter(v=>v!==pref.degrees)];
  const heights=[0,.8,1.6,2.4,3.2,4.8,6.4,8];
  const poses=[pref,{...pref,heading:-pref.heading,roll:-pref.roll},{...pref,heading:0,roll:0},{...pref,heading:0,roll:0,timing:0,profile:'smooth'}];
  for(const deg of angles){
   for(const h of heights)for(const settings of poses){
    const p=turnSpec(taller(r,h),deg,settings);if(valid(p))yield p;
   }
  }
 }else{
  const angles=[pref.degrees,...[21,18,15,12,9,6,3].filter(v=>v!==pref.degrees)];
  const poses=[pref,{...pref,sign:-pref.sign},{...pref,axisType:'yaw',sign:pref.sign},{...pref,axisType:'yaw',sign:-pref.sign,timing:0,profile:'smooth'}];
  for(const deg of angles)for(const settings of poses){const p=turnSpec(r,deg,settings);if(valid(p))yield p;}
 }
 const base=turnSpec(r,0,{...pref,timing:0,profile:'smooth'});if(valid(base))yield base;
}
function make(routes,installed,opts={}){
 const obstacles=(installed||[]).map(boxOf).filter(b=>b&&Array.isArray(b.lo)&&Array.isArray(b.hi)),picked=[];
 function solve(i){
  if(i===routes.length)return true;
  for(const p of candidates(routes[i],i,obstacles,opts)){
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
global.OrbitApproachTurn={make,sample,vector,inverseVector,position,socket,transformRaw,sweep:sweepRotation,reservations,ticks:ticksFor,angleAt,stationSafe,pairSafe,prefFor,rawAngleAt};
})(typeof window!=='undefined'?window:globalThis);