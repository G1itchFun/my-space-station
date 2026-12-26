(function(global){
'use strict';
const GRID=3.2,COUNT=24,SPACING=192,RESERVE=64,WORK=56,STRUCT=34,LANE=96,EPS=1e-5,MASK64=(1n<<64n)-1n;
const AXES=['x','y','z'],DIRS=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const ROLES=['research','logistics','energy','habitat','engineering'];
const PATTERNS={
 research:['lab','observation','comms','hab','lab','thermal','medical','greenhouse','dock','storage','workshop','lab','comms','fuel','shipyard','hab'],
 logistics:['storage','dock','fuel','storage','workshop','power','hab','dock','storage','thermal','shipyard','fuel','comms','medical','dock','solar'],
 energy:['power','thermal','solar','fuel','power','storage','thermal','solar','hab','workshop','dock','fuel','thermal','medical','comms','shipyard'],
 habitat:['hab','greenhouse','medical','lab','storage','hab','observation','dock','greenhouse','medical','power','thermal','comms','workshop','fuel','solar'],
 engineering:['workshop','truss','shipyard','lab','power','thermal','storage','comms','medical','dock','workshop','shipyard','fuel','hab','solar','observation']
};
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=v=>mul(v,1/(Math.hypot(...v)||1)),abs=n=>n<0n?-n:n,max=(a,b)=>a>b?a:b;
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*x*(10+x*(-15+6*x));};
const addr=p=>p.join(','),boxOverlap=(a,b)=>a.lo.every((v,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(v,b.lo[i])>EPS);
const shift=(b,p)=>({lo:add(b.lo,p),hi:add(b.hi,p)});
const swept=(b,a,c)=>({lo:b.lo.map((v,i)=>v+Math.min(a[i],c[i])),hi:b.hi.map((v,i)=>v+Math.max(a[i],c[i]))});
const inside=(b,h)=>b.lo.every((v,i)=>v>=-h-EPS&&b.hi[i]<=h+EPS);
const axisOf=d=>d.findIndex(v=>Math.abs(v)>.5);
function integer(v,allowNegative=false){
 let n;
 if(typeof v==='bigint')n=v;
 else if(typeof v==='number'&&Number.isSafeInteger(v))n=BigInt(v);
 else if(typeof v==='string'&&/^-?[0-9]+$/.test(v))n=BigInt(v);
 else throw Error('District indices require a safe integer or decimal string');
 if(!allowNegative&&n<0n)throw Error('District indices cannot be negative');
 return n;
}
function isqrt(n){
 if(n<2n)return n;
 let x=1n<<BigInt(Math.ceil(n.toString(2).length/2));
 while(true){let y=(x+n/x)>>1n;if(y>=x)return x;x=y;}
}
function zoneCoord(v){
 const id=integer(v);if(id===0n)return {id:'0',x:'0',z:'0',ring:'0'};
 const r=(isqrt(id)+1n)/2n,start=(2n*r-1n)**2n,t=id-start,L=2n*r;
 let x,z;
 if(t<L){x=r;z=-r+1n+t;}
 else if(t<2n*L){x=r-1n-(t-L);z=r;}
 else if(t<3n*L){x=-r;z=r-1n-(t-2n*L);}
 else{x=-r+1n+(t-3n*L);z=-r;}
 return {id:id.toString(),x:x.toString(),z:z.toString(),ring:r.toString()};
}
function zoneAt(x0,z0){
 const x=integer(x0,true),z=integer(z0,true),r=max(abs(x),abs(z));if(r===0n)return '0';
 const start=(2n*r-1n)**2n,L=2n*r;let t;
 if(x===r&&z>-r)t=z+r-1n;
 else if(z===r&&x<r)t=L+r-1n-x;
 else if(x===-r&&z<r)t=2n*L+r-1n-z;
 else t=3n*L+x+r-1n;
 return (start+t).toString();
}
function relative(id,anchor,maxCells=3){
 const a=zoneCoord(anchor),b=zoneCoord(id),dx=BigInt(b.x)-BigInt(a.x),dz=BigInt(b.z)-BigInt(a.z),limit=BigInt(Math.max(0,Math.floor(maxCells)));
 if(abs(dx)>limit||abs(dz)>limit)return null;
 return [Number(dx)*SPACING,0,Number(dz)*SPACING];
}
function hash64(s){
 let h=14695981039346656037n;for(let i=0;i<s.length;i++){h^=BigInt(s.charCodeAt(i));h=h*1099511628211n&MASK64;}return h;
}
function rng(seed){
 let x=seed;
 return ()=>{x=x+0x9e3779b97f4a7c15n&MASK64;let z=x;z=(z^(z>>30n))*0xbf58476d1ce4e5b9n&MASK64;z=(z^(z>>27n))*0x94d049bb133111ebn&MASK64;z^=z>>31n;return Number(z>>11n)/9007199254740992;};
}
function segment(a,b,start,end,pos){
 const v=sub(a,b),len=Math.hypot(...v);return {a:sub(a,pos),b:sub(b,pos),start,end,dist:len,dir:len?mul(v,1/len):[0,0,0]};
}
function straightRoute(m,shape,previous){
 const d=m.direction,a=AXES.indexOf(m.axis),dir=DIRS.find(v=>v[a]===d),p=[m.x,m.y,m.z],q=p.slice();
 let radius=0;for(const x of [shape.lo[0],shape.hi[0]])for(const y of [shape.lo[1],shape.hi[1]])for(const z of [shape.lo[2],shape.hi[2]])radius=Math.max(radius,Math.hypot(x,y,z));
 q[a]=d*(WORK-radius-.55);
 if(d*(q[a]-p[a])<GRID*1.5)return null;
 const b=swept(shape,q,p);if(!inside(b,WORK)||previous.some(o=>boxOverlap(b,o.worldBounds)))return null;
 return {kind:'straight',safe:true,rotationClearance:false,entry:q,dock:p,hold:null,gate:q.slice(),segments:[segment(q,p,.03,.88,p)],sweeps:[b],direction:dir.slice(),startOffset:sub(q,p)};
}
function doglegRoute(m,shape,previous,random){
 const d=m.direction,p=[m.x,m.y,m.z],box=m.worldBounds;
 let radius=0;for(const x of [shape.lo[0],shape.hi[0]])for(const y of [shape.lo[1],shape.hi[1]])for(const z of [shape.lo[2],shape.hi[2]])radius=Math.max(radius,Math.hypot(x,y,z));
 radius+=.10;
 const sphere={lo:[-radius,-radius,-radius],hi:[radius,radius,radius]},headings=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]],start=Math.floor(random()*4);
 for(let k=0;k<14;k++){
  const h=GRID*1.5+k*1.6,hold=add(p,[0,d*h,0]),turnBox=shift(sphere,hold),vertical=swept(shape,hold,p);
  if(!inside(turnBox,WORK)||!inside(vertical,WORK)||previous.some(o=>boxOverlap(vertical,o.worldBounds)||boxOverlap(turnBox,o.worldBounds)))continue;
  for(let j=0;j<4;j++){
   const v=headings[(j+start)%4],axis=axisOf(v),entry=hold.slice();entry[axis]=v[axis]*(WORK-radius-.55);
   const horizontal=swept(sphere,entry,hold);
   if(!inside(horizontal,WORK)||previous.some(o=>boxOverlap(horizontal,o.worldBounds)))continue;
   return {kind:'front-back',safe:true,rotationClearance:true,entry,hold,dock:p,gate:entry.slice(),segments:[segment(entry,hold,.03,.49,p),segment(hold,p,.61,.88,p)],sweeps:[horizontal,turnBox,vertical],direction:[0,d,0],startOffset:sub(entry,p),height:h};
  }
 }
 return null;
}
function union(a,b){return {lo:a.lo.map((v,i)=>Math.min(v,b.lo[i])),hi:a.hi.map((v,i)=>Math.max(v,b.hi[i]))};}
function displayHalfHeight(b,aspect=16/9){
 const ar=Math.max(.3,Math.min(4,Number(aspect)||16/9)),e=norm([.14,Math.hypot(.14,1)*Math.tan(38*Math.PI/180),1]),r=norm(cross([0,1,0],e)),u=norm(cross(e,r));
 let w=0,h=0;
 for(const x of [b.lo[0],b.hi[0]])for(const y of [b.lo[1],b.hi[1]])for(const z of [b.lo[2],b.hi[2]]){const p=[x,y,z];w=Math.max(w,Math.abs(dot(p,r)));h=Math.max(h,Math.abs(dot(p,u)));}
 return Math.max(14,(w+1.4)/(.90*ar),(h+1.4)/.90);
}
function create(options={}){
 const seed=String(options.seed??'orbital-workshop-v120'),cacheSize=Math.max(3,Math.min(12,Math.trunc(options.cacheSize||8))),primaryHalfHeight=Number.isFinite(options.primaryHalfHeight)?Math.max(10,options.primaryHalfHeight):42;
 const primaryRecords=Array.isArray(options.primaryRecords)?options.primaryRecords:null;
 const primaryCount=primaryRecords?primaryRecords.length:Math.max(0,Math.trunc(options.primaryCount||0));
 const plans=new Map(),boundsCache=new Map();let generated=0,maxCache=0;
 function shape(type,variant,axis,direction){
  const key=[type,variant,axis,direction].join(':');if(boundsCache.has(key))return boundsCache.get(key);
  if(!global.OrbitModels||typeof global.OrbitModels.makeOriented!=='function')throw Error('OrbitModels must load before district mesh verification');
  const mesh=global.OrbitModels.makeOriented(type,variant,3,(direction<0?'-':'')+axis),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<mesh.length;i+=9)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],mesh[i+j]);hi[j]=Math.max(hi[j],mesh[i+j]);}
  if(!mesh.length||lo.some(v=>!Number.isFinite(v)))throw Error('Invalid district geometry '+key);
  const result={lo,hi};boundsCache.set(key,result);return result;
 }
 function primary(){
  let modules=primaryRecords?primaryRecords.slice():typeof options.primaryPlan==='function'?Array.from({length:primaryCount},(_,i)=>options.primaryPlan(i)):[];
  modules=modules.map((m,i)=>({...m,zoneId:'0',localId:Number.isFinite(m.id)?m.id:i,globalId:'0:'+i}));
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const m of modules){const b=m.worldBounds;if(!b)continue;for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],b.lo[j]);hi[j]=Math.max(hi[j],b.hi[j]);}}
  if(lo[0]===Infinity){lo.fill(0);hi.fill(0);}
  if(!inside({lo,hi},RESERVE))throw Error('Primary station exceeds reserved envelope; choose a larger district spacing before migration');
  return {id:'0',coord:zoneCoord(0n),role:'primary',modules,capacity:primaryCount,worldBounds:{lo,hi},reserved:{lo:[-RESERVE,-RESERVE,-RESERVE],hi:[RESERVE,RESERVE,RESERVE]},focusHalfHeight:primaryHalfHeight};
 }
 const rootPrimary=primary();
 function localModule(zoneId,id,type,parent,gp,dir,variant,previous,r){
  const ax=axisOf(dir),axis=AXES[ax],direction=dir[ax],p=mul(gp,GRID),localShape=shape(type,variant,axis,direction),b=shift(localShape,p);
  if(!inside(b,STRUCT)||previous.some(o=>boxOverlap(b,o.worldBounds)))return null;
  const m={id,localId:id,globalId:zoneId+':'+id,zoneId,type,x:p[0],y:p[1],z:p[2],grid:gp.slice(),axis,direction,rot:axis==='z'?Math.PI/2:0,variant,parent:parent?parent.localId:null,parentGlobalId:parent?parent.globalId:null,worldBounds:b};
  m.route=axis==='y'?doglegRoute(m,localShape,previous,r):straightRoute(m,localShape,previous);
  return m.route?m:null;
 }
 function build(id){
  const zoneId=id.toString(),r=rng(hash64(seed+':'+zoneId)),role=ROLES[Math.floor(r()*ROLES.length)],primaryDir=DIRS[Math.floor(r()*DIRS.length)],mods=[],occupied=new Map(),substitutions=[];
  const origin=localModule(zoneId,0,'verticalHub',null,[0,0,0],primaryDir,Math.floor(r()*2),mods,r);
  if(!origin)throw Error('District core cannot enter reservation '+zoneId);
  mods.push(origin);occupied.set('0,0,0',origin);
  const mandatory=['power','solar','fuel','storage','verticalHub'],pattern=PATTERNS[role];
  for(let id=1;id<COUNT;id++){
   const desired=id<=mandatory.length?mandatory[id-1]:id%6===0?'verticalHub':pattern[(id-mandatory.length-1)%pattern.length],variant=Math.floor(r()*2),choice={};
   const slots=[];
   for(const parent of mods){
    const allowed=parent.type==='verticalHub'||parent.type==='core'?DIRS:DIRS.filter(d=>axisOf(d)===AXES.indexOf(parent.axis));
    for(const dir of allowed){
     const p=add(parent.grid,dir),key=addr(p);if(occupied.has(key)||Math.max(...p.map(Math.abs))>9)continue;
     const radial=Math.hypot(...p),jitter=r()*2.1,aligned=dir.every((v,i)=>v===primaryDir[i])?-.24:0;
     slots.push({parent,p,dir,score:.27*radial+.018*radial*radial+(parent.type==='verticalHub'?-.24:0)+aligned+jitter});
    }
   }
   slots.sort((a,b)=>a.score-b.score||a.parent.localId-b.parent.localId||addr(a.p).localeCompare(addr(b.p)));
   const types=[desired,...['verticalHub','truss','dock','hab','storage'].filter(t=>t!==desired)];
   let found=null;
   for(const type of types){
    for(const slot of slots){
     const m=localModule(zoneId,id,type,slot.parent,slot.p,slot.dir,variant,mods,r);
     if(m){found=m;break;}
    }
    if(found)break;
   }
   if(!found)throw Error('District '+zoneId+' exhausted connected safe slots at '+id);
   if(found.type!==desired)substitutions.push({id,desired,actual:found.type});
   mods.push(found);occupied.set(addr(found.grid),found);
  }
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const m of mods)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],m.worldBounds.lo[j]);hi[j]=Math.max(hi[j],m.worldBounds.hi[j]);}
  let displayBounds={lo:lo.slice(),hi:hi.slice()};
  for(const m of mods)if(m.route.rotationClearance)displayBounds=union(displayBounds,m.route.sweeps[1]);
  return {id:zoneId,coord:zoneCoord(id),role,modules:mods,capacity:COUNT,substitutions,worldBounds:{lo,hi},displayBounds,reserved:{lo:[-RESERVE,-RESERVE,-RESERVE],hi:[RESERVE,RESERVE,RESERVE]},focusHalfHeight:displayHalfHeight(displayBounds)};
 }
 function zone(v){
  const id=integer(v);if(id===0n)return rootPrimary;const key=id.toString();
  if(plans.has(key)){const p=plans.get(key);plans.delete(key);plans.set(key,p);return p;}
  const p=build(id);generated++;if(plans.size>=cacheSize)plans.delete(plans.keys().next().value);plans.set(key,p);maxCache=Math.max(maxCache,plans.size);return p;
 }
 function progress(tick=0,phase=0){
  const n=integer(tick),done=n/BigInt(COUNT),local=Number(n%BigInt(COUNT)),active=done+1n;
  return {schema:1,seed,additionalTick:n.toString(),completedDistricts:done.toString(),activeZone:active.toString(),localInstalled:local,phase:clamp(Number(phase)||0),totalInstalled:(BigInt(primaryCount)+n).toString(),primaryCount,districtCapacity:COUNT};
 }
 function progressFromTicks(total,primaryEnd,phase=0){const t=integer(total),end=integer(primaryEnd);return {...progress(t>end?t-end:0n,phase),primaryBuilding:t<end};}
 function save(state){const p=typeof state==='object'?progress(state.additionalTick,state.phase):progress(state);return {schema:1,seed,additionalTick:p.additionalTick,phase:p.phase};}
 function restore(s){if(!s||s.schema!==1||String(s.seed)!==seed)throw Error('District stream snapshot is incompatible');return progress(s.additionalTick,s.phase);}
 function installedIn(id,state){
  const n=integer(id),active=integer(state.activeZone);
  return n===0n?primaryCount:n<active?COUNT:n===active?state.localInstalled:0;
 }
 function levelAt(id,localId,state){
  const n=integer(id),t=integer(state.additionalTick);
  if(n===0n)return null;
  const builtAt=(n-1n)*BigInt(COUNT)+BigInt(localId)+1n,age=t-builtAt;
  return age<0n?0:age<BigInt(COUNT+localId)?1:age<BigInt(3*COUNT+localId)?2:3;
 }
 function materialize(id,state,anchor=id){
  const off=relative(id,anchor,4);if(!off)return null;const z=zone(id);
  const count=installedIn(id,state);
  const renderRecord=m=>({...m,renderPos:add([m.x,m.y,m.z],off),renderBounds:m.worldBounds?shift(m.worldBounds,off):m.worldBounds,zoneOffset:off.slice(),level:z.id==='0'?undefined:levelAt(id,m.localId,state)});
  const modules=z.modules.slice(0,count).map(renderRecord),next=z.id===state.activeZone&&z.modules[count]?renderRecord(z.modules[count]):null;
  return {id:z.id,coord:z.coord,role:z.role,zoneOffset:off,installed:count,modules,next,phase:z.id===state.activeZone?state.phase:1,focusHalfHeight:z.focusHalfHeight,coordinateMode:'module x/y/z/worldBounds stay district-local; use renderPos/renderBounds only for relative rendering'};
 }
 function nearby(anchor,state,opts={}){
  const a=zoneCoord(anchor),x=BigInt(a.x),z=BigInt(a.z),cap=integer(state.activeZone),radius=Math.max(0,Math.min(3,Math.trunc(opts.radius??1))),limit=Math.max(1,Math.min(cacheSize+1,Math.trunc(opts.limit??5))),ids=[];
  for(let dx=-radius;dx<=radius;dx++)for(let dz=-radius;dz<=radius;dz++){
   const n=integer(zoneAt(x+BigInt(dx),z+BigInt(dz)));if(n>cap)continue;
   ids.push({id:n.toString(),dist:dx*dx+dz*dz});
  }
  ids.sort((a,b)=>a.dist-b.dist||a.id.localeCompare(b.id));return ids.slice(0,limit).map(q=>q.id);
 }
 function cull(anchor,state,opts={}){
  const focus=zone(anchor),cam=opts.camera||{},e=norm(cam.eye||[.14,Math.hypot(.14,1)*Math.tan(38*Math.PI/180),1]),right=norm(cross(Math.abs(e[1])>.999?[0,0,1]:[0,1,0],e)),up=norm(cross(e,right)),target=cam.target||[0,0,0];
  const hh=Number.isFinite(cam.halfHeight)?Math.max(1,cam.halfHeight):focus.focusHalfHeight,aspect=Number.isFinite(opts.aspect)?Math.max(.3,Math.min(4,opts.aspect)):16/9,hw=hh*aspect,margin=opts.margin??2;
  const list=nearby(anchor,state,{radius:Math.min(3,Math.ceil((Math.hypot(hw,hh)+RESERVE)/SPACING)),limit:cacheSize+1}),result=[];
  for(const id of list){
   const off=relative(id,anchor,3);if(!off)continue;
   const b=id==='0'&&rootPrimary.modules.length?rootPrimary.worldBounds:{lo:[-STRUCT,-STRUCT,-STRUCT],hi:[STRUCT,STRUCT,STRUCT]},lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
   for(const x of [b.lo[0],b.hi[0]])for(const y of [b.lo[1],b.hi[1]])for(const z of [b.lo[2],b.hi[2]]){
    const p=sub(add([x,y,z],off),target),q=[dot(p,right),dot(p,up)];for(let j=0;j<2;j++){lo[j]=Math.min(lo[j],q[j]);hi[j]=Math.max(hi[j],q[j]);}
   }
   if(hi[0]<-hw-margin||lo[0]>hw+margin||hi[1]<-hh-margin||lo[1]>hh+margin)continue;
   result.push({id,zoneOffset:off,installed:installedIn(id,state),screenBounds:{lo:[lo[0]/hw,lo[1]/hh],hi:[hi[0]/hw,hi[1]/hh]}});
  }
  return result.slice(0,Math.max(1,Math.min(cacheSize,opts.limit??4)));
 }
 function workingSet(state,opts={}){
  const focus=String(opts.focusZone??state.activeZone),active=integer(state.activeZone),set=new Map([['0','pinned-primary'],[state.activeZone,'active-construction']]);
  if(integer(focus)<=active&&!set.has(focus))set.set(focus,'view-focus');
  if(active>1n&&!set.has((active-1n).toString()))set.set((active-1n).toString(),'warm-previous');
  for(const v of cull(focus,state,{aspect:opts.aspect,camera:opts.camera,limit:cacheSize}))if(!set.has(v.id))set.set(v.id,'frustum-visible');
  return [...set.entries()].slice(0,Math.min(cacheSize+1,Math.max(2,opts.limit||cacheSize))).map(([id,reason])=>({id,reason,role:id==='0'?'primary':zone(id).role,installed:installedIn(id,state),active:id===state.activeZone,focus:id===focus,coord:zoneCoord(id)}));
 }
 function clearInset(aspect){
  const fallback=aspect<1.1?[.08,.70,.84,.27]:[.74,.19,.24,.62];
  if(!rootPrimary.modules.length)return fallback;
  const e=norm([.14,Math.hypot(.14,1)*Math.tan(38*Math.PI/180),1]),r=norm(cross([0,1,0],e)),u=norm(cross(e,r)),hh=primaryHalfHeight,hw=hh*aspect;
  let left=1,right=0,top=1,bottom=0;
  for(const m of rootPrimary.modules){const b=m.worldBounds;if(!b)continue;for(const x of [b.lo[0],b.hi[0]])for(const y of [b.lo[1],b.hi[1]])for(const z of [b.lo[2],b.hi[2]]){
   const p=[x,y,z],sx=(1+dot(p,r)/hw)*.5,sy=(1-dot(p,u)/hh)*.5;left=Math.min(left,sx);right=Math.max(right,sx);top=Math.min(top,sy);bottom=Math.max(bottom,sy);
  }}
  const gap=.024,edge=.018,L=Math.max(0,left-gap-edge),R=Math.max(0,1-right-gap-edge),T=Math.max(0,top-gap-edge),B=Math.max(0,1-bottom-gap-edge),slots=[];
  const push=(x,y,w,h)=>{if(w>=.15&&h>=.15)slots.push([x,y,w,h]);};
  push(1-edge-Math.min(.40,R),.19,Math.min(.40,R),.62);
  push(edge,.19,Math.min(.40,L),.62);
  push(aspect<1.1?.08:.55,edge,aspect<1.1?.84:.42,Math.min(.36,T));
  push(aspect<1.1?.08:.55,1-edge-Math.min(.36,B),aspect<1.1?.84:.42,Math.min(.36,B));
  slots.sort((a,b)=>b[2]*b[3]-a[2]*a[3]);
  return slots[0]||fallback;
 }
 function views(state,opts={}){
  const focus=String(opts.focusZone??state.activeZone),focusId=integer(focus)<=integer(state.activeZone)?focus:state.activeZone,aspect=opts.aspect||16/9,inset=opts.inset||clearInset(aspect),localAspect=aspect*inset[2]/inset[3],activeHalf=focusId==='0'?primaryHalfHeight:displayHalfHeight(zone(focusId).displayBounds,localAspect);
  return {policy:'fixed-core-and-local-construction',composition:'frameless transparent same-art local camera layers',globalScaleShared:false,primary:{zoneId:'0',target:[0,0,0],halfHeight:primaryHalfHeight,screen:[0,0,1,1],frame:false,visible:cull('0',state,{aspect,camera:{halfHeight:primaryHalfHeight}})},construction:{zoneId:focusId,target:[0,0,0],halfHeight:activeHalf,detailHalfHeight:Math.max(10,Math.min(16,activeHalf*.64)),screen:inset,frame:false,visible:cull(focusId,state,{aspect:localAspect,camera:{halfHeight:activeHalf}})},activeZone:state.activeZone,live:workingSet(state,{focusZone:focusId,aspect,limit:opts.limit})};
 }
 function active(state){return materialize(state.activeZone,state,state.activeZone);}
 function stats(){return {cachedDistricts:plans.size,maxCachedDistricts:maxCache,boundsEntries:boundsCache.size,generatedDistricts:generated,cacheLimit:cacheSize,globalHardCap:false};}
 return {seed,zone,progress,progressFromTicks,save,restore,installedIn,levelAt,materialize,nearby,cull,workingSet,views,active,stats,primary:rootPrimary};
}
function sampleApproach(module,phase){
 const r=module.route,p=clamp(Number(phase)||0),s=r.segments.find(x=>p<=x.end+1e-9)||r.segments.at(-1),q=clamp((p-s.start)/(s.end-s.start||1)),offset=s.a.map((x,i)=>x+(s.b[i]-x)*ease(q));
 return {pos:add([module.x,module.y,module.z],offset),offset,leg:r.segments.indexOf(s),stage:p<s.start?'wait':p>=r.segments.at(-1).end?'locked':'approach',locked:p>=r.segments.at(-1).end};
}
function asApproachRoute(m){
 const r=m.route,group={ids:[m.localId],modules:[m],axis:m.axis,direction:m.direction,vector:r.direction.slice(),bounds:m.worldBounds,endId:m.localId,size:1,safe:true};
 return {group,segments:r.segments,kind:r.kind,safe:r.safe,startOffset:r.startOffset.slice(),breaks:[0,1,...r.segments.flatMap(s=>[s.start,s.end])].sort((a,b)=>a-b),height:r.height||0};
}
function transferRoute(from,to,gate=[0,WORK-.55,0]){
 const a=integer(from),b=integer(to),source=a.toString(),dest=b.toString(),g=gate.map(Number);
 if(g.length!==3||g.some(v=>!Number.isFinite(v)||Math.abs(v)>WORK+EPS)||Math.max(...g.map(Math.abs))<STRUCT+3)throw Error('Invalid reserved district gate');
 const points=[{zoneId:source,offset:[0,RESERVE+8,0]},{zoneId:source,offset:[0,LANE,0]}];
 if(g[1]<-STRUCT&&Math.abs(g[0])<STRUCT&&Math.abs(g[2])<STRUCT){
  points.push({zoneId:dest,offset:[RESERVE+12,LANE,0]},{zoneId:dest,offset:[RESERVE+12,-LANE,0]},{zoneId:dest,offset:[g[0],-LANE,g[2]]});
 }else points.push({zoneId:dest,offset:[g[0],LANE,g[2]]});
 points.push({zoneId:dest,offset:g});
 return {from:source,to:dest,points,clearance:LANE-RESERVE,zoneSpacing:SPACING,proof:'transfers use clear ±96 orbital lanes; vertical transitions use ±76 bypass or reserved local gate'};
}
function materializeTransfer(route,anchor=route.to,maxCells=3){
 const p=[];for(const q of route.points){const off=relative(q.zoneId,anchor,maxCells);if(!off)return null;p.push(add(off,q.offset));}return p;
}
global.OrbitDistrictStream={create,zoneCoord,zoneAt,relative,sampleApproach,asApproachRoute,transferRoute,materializeTransfer,constants:Object.freeze({grid:GRID,districtCapacity:COUNT,spacing:SPACING,reservedHalf:RESERVE,constructionHalf:WORK,structureHalf:STRUCT,lane:LANE})};
})(typeof window!=='undefined'?window:globalThis);