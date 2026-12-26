(function(g){'use strict';
const S=3.2,EPS=1e-5,SCHEMA=1,AX=['x','y','z'],DIR=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,n)=>a.map(v=>v*n),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),dist=(a,b)=>Math.hypot(...sub(a,b)),clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*x*(10+x*(-15+6*x))},same=(a,b)=>dist(a,b)<EPS,copy=x=>JSON.parse(JSON.stringify(x)),pos=m=>[m.x,m.y||0,m.z],valid=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite),dirAxis=d=>AX[d.findIndex(x=>x!==0)],orientation=d=>(d.find(x=>x!==0)<0?'-':'')+dirAxis(d),key=m=>m.globalId||'0:'+m.id;
function box(raw){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<raw.length;i+=9)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],raw[i+j]);hi[j]=Math.max(hi[j],raw[i+j]);}return{lo,hi};}
const shift=(b,p)=>({lo:add(b.lo,p),hi:add(b.hi,p)}),union=(a,b)=>({lo:a.lo.map((x,i)=>Math.min(x,b.lo[i])),hi:a.hi.map((x,i)=>Math.max(x,b.hi[i]))}),hit=(a,b)=>a.lo.every((x,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(x,b.lo[i])>EPS),sweep=(b,a,z)=>union(shift(b,a),shift(b,z));
function allBox(ms){return ms.map(m=>m.worldBounds||m).reduce(union);}
function normModule(m,zone,off=[0,0,0]){const p=add(pos(m),off);return{...m,zoneId:String(zone),globalId:zone==='0'?key(m):String(zone)+':'+(m.localId??m.id),x:p[0],y:p[1],z:p[2],worldBounds:shift(m.worldBounds,off)};}
const proof=new Map();
function port(m,d){
 if(!m||!m.worldBounds||['robotBay','serviceBay','bay','tug','jet','solarwing'].includes(m.type))return false;
 if(m.type!=='verticalHub'&&m.type!=='core'&&m.axis!==dirAxis(d))return false;
 const axis=d.findIndex(x=>x!==0),sign=d[axis],orient=(m.direction<0?'-':'')+(m.axis||'x'),k=[m.type,m.variant??m.id,orient,axis,sign].join(':');
 if(proof.has(k))return proof.get(k);
 const raw=g.OrbitModels.makeOriented(m.type,m.variant??m.id,3,orient);
 let face=0;for(let i=0;i<raw.length;i+=9)if(Math.abs(raw[i+axis]*sign-S*.5)<.0002){let r=0;for(let j=0;j<3;j++)if(j!==axis)r+=raw[i+j]**2;if(r<.85**2)face++;}
 const ok=face>=3;proof.set(k,ok);return ok;
}
function freePorts(mods,occupied,guards=[]){
 const out=[];for(const m of mods)for(const d of DIR){if(!port(m,d))continue;const p=add(pos(m),mul(d,S));if(occupied.some(q=>same(pos(q),p)))continue;const collar={lo:p.map((v,i)=>v-Math.abs(d[i])*.5-.5),hi:p.map((v,i)=>v+Math.abs(d[i])*.5+.5)};if(guards.some(b=>hit(collar,b)))continue;out.push({m,d,p});}return out;
}
function bridgeAt(zone,n,p,d){const axis=dirAxis(d),direction=d[AX.indexOf(axis)],shape=box(g.OrbitModels.makeOriented('truss',n%2,1,orientation(d)));return{type:'truss',id:n,localId:n,zoneId:String(zone),globalId:'link:'+zone+':'+n,x:p[0],y:p[1],z:p[2],axis,direction,variant:n%2,level:1,worldBounds:shift(shape,p),link:true};}
function clear(b,obs){return !obs.some(q=>hit(b,q.worldBounds||q));}
function bridgeRoute(m,dir,obs){const p=pos(m),local=shift(m.worldBounds,mul(p,-1)),stage=add(p,mul(dir,4.8));for(const a of [1,0,2]){if(dir[a])continue;for(const sign of [1,-1])for(const length of [22,38,64]){let start=stage.slice();start[a]+=sign*length;if(clear(sweep(local,start,stage),obs)&&clear(sweep(local,stage,p),obs))return{points:[start,stage,p],sweeps:[sweep(local,start,stage),sweep(local,stage,p)]};}}return null;}
function workVolumes(zone,resource){const a=zone.modules.flatMap(m=>[m.worldBounds,...(m.route?.sweeps||[])]);if(resource){const schedule=resource.schedule(zone.id);for(const e of schedule.events)if(e.route?.sweep)a.push(e.route.sweep);if(schedule.maintenanceRoute?.sweep)a.push(schedule.maintenanceRoute.sweep);}else a.push({lo:[-56,-56,-56],hi:[56,56,56]});return a;}
function candidate(parent,child,zone,obs,guards,n,workVolumesLocal=null){
 const d=parent.d,p=pos(parent.m),q=pos(child.m),offset=sub(add(p,mul(d,S*(n+1))),q),final=zone.modules.map(m=>normModule(m,zone.id,offset));
 const staticObs=obs.concat(guards),bridges=Array.from({length:n},(_,i)=>bridgeAt(zone.id,i+1,add(p,mul(d,S*(i+1))),d));
 for(let k=0;k<bridges.length;k++)if(!clear(bridges[k].worldBounds,staticObs.concat(bridges.slice(0,k))))return null;
 if(final.some(m=>!clear(m.worldBounds,staticObs.concat(bridges))))return null;
 const from=parent.m.worldBounds,first=bridges[0].worldBounds,last=bridges.at(-1).worldBounds,connect=final.find(m=>m.localId===child.m.localId),axis=d.findIndex(x=>x!==0),sign=d[axis];
 function gap(a,b){return sign>0?b.lo[axis]-a.hi[axis]:a.lo[axis]-b.hi[axis];}
 if(Math.abs(gap(from,first))>.001||Math.abs(gap(last,connect.worldBounds))>.001)return null;
 for(let i=1;i<bridges.length;i++)if(Math.abs(gap(bridges[i-1].worldBounds,bridges[i].worldBounds))>.001)return null;
 for(const distance of [80,112,144,192,256,320,448,640,896]){
  const approach=mul(d,distance),work=add(offset,approach),workBoxes=(workVolumesLocal||workVolumes(zone,null)).map(b=>shift(b,work));
  if(workBoxes.some(b=>!clear(b,staticObs.concat(bridges))))continue;
  const clusterSweeps=final.map(m=>sweep(m.worldBounds,approach,[0,0,0]));if(clusterSweeps.some(b=>!clear(b,staticObs.concat(bridges))))continue;
  const packed=final.map(m=>shift(m.worldBounds,approach)),routes=[];
  let good=true;for(const m of bridges){const route=bridgeRoute(m,d,staticObs.concat(packed,bridges.slice(0,routes.length)));if(!route){good=false;break;}routes.push(route);}if(!good)continue;
  const cost={kits:n,fuel:Number((n*1.25+zone.modules.length*(.35+Math.min(.9,distance*.0025))).toFixed(3)),energy:Number((n*.8+zone.modules.length*.15).toFixed(3))};
  return {zoneId:String(zone.id),parentZone:parent.m.zoneId||'0',parentId:key(parent.m),childId:child.m.localId,axis:dirAxis(d),direction:d,offset,workOffset:work,distance,bridgeCount:n,bridges,routes,modules:final,clusterSweeps,cost,contacts:[from,first,last,connect.worldBounds],worldBounds:allBox(final)};
 }
 return null;
}
function projectBox(b,cam){const norm=v=>mul(v,1/(Math.hypot(...v)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],e=norm(cam.eye||[.14,.79,1]),r=norm(cross([0,1,0],e)),u=norm(cross(e,r)),p=b.lo.map((x,i)=>(x+b.hi[i])*.5-(cam.target||[0,0,0])[i]),h=b.lo.map((x,i)=>(b.hi[i]-x)*.5),x=dot(p,r),y=dot(p,u),dx=dot(h,r.map(Math.abs)),dy=dot(h,u.map(Math.abs));return [x-dx,y-dy,x+dx,y+dy];}
function interArea(a,b){return Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));}
function visualPenalty(modules,fixed,cam){if(!cam||!(cam.halfHeight>0))return 0;const h=cam.halfHeight,w=h*(cam.aspect||16/9),view=[-w,-h,w,h],projected=fixed.map(m=>projectBox(m.worldBounds,cam));let total=0,off=0,blocked=0;for(const m of modules){const q=projectBox(m.worldBounds,cam),a=(q[2]-q[0])*(q[3]-q[1]);if(a<1e-8)continue;total+=a;off+=a-interArea(q,view);let overlap=0;for(const b of projected)overlap=Math.max(overlap,interArea(q,b));blocked+=overlap;}return total>0?(off/total*180+blocked/total*180):200;}
function plan(zone,attached,opts={}){
 if(!zone||!Array.isArray(zone.modules)||zone.modules.length!==24||String(zone.id)==='0')return{ok:false,reason:'district-not-complete'};
 const guards=(opts.guards||[]).map(v=>v.worldBounds||v),fixed=attached.filter(m=>m.worldBounds),parents=freePorts(fixed,fixed,guards),children=freePorts(zone.modules,zone.modules),maxTruss=Math.max(1,Math.min(3,Math.trunc(opts.maxTruss||2))),center=opts.center||[0,0,0],budget=opts.budget;
 const occupancy=[...new Set(fixed.map(m=>m.zoneId||'0'))].length,work=workVolumes(zone,opts.resource);let count=0;
 parents.sort((a,b)=>{const score=x=>{const z=pos(x.m),out=dot(z,x.d),lateral=Math.hypot(...sub(z,mul(x.d,out)));return out*.15+lateral*.08+Math.hypot(...sub(z,center))*.10+(x.m.zoneId==='0'?0:2);};return score(a)-score(b)||key(a.m).localeCompare(key(b.m));});
 let best=null,bestScore=Infinity;
 for(const a of parents.slice(0,Math.max(64,Math.min(180,parents.length)))){
  const ch=children.filter(b=>same(b.d,mul(a.d,-1))).sort((x,y)=>dot(pos(y.m),y.d)-dot(pos(x.m),x.d)||x.m.localId-y.m.localId);
  for(const b of ch.slice(0,8))for(let n=1;n<=maxTruss;n++){count++;const c=candidate(a,b,zone,fixed,guards,n,work);if(!c)continue;
   const score=Math.hypot(...c.offset)*.8+c.distance*.07+n*2+(a.m.zoneId==='0'?0:1.0)+visualPenalty(c.modules,fixed,opts.camera);
   if(score<bestScore){best=c;bestScore=score;}if(best&&count>=(opts.camera?1500:800))break;}
  if(best&&count>=(opts.camera?1500:800))break;
 }
 if(!best)return{ok:false,reason:'no-safe-physical-docking-route',checked:count,clusters:occupancy};
 const required={kits:best.cost.kits,fuel:best.cost.fuel+5,energy:best.cost.energy+1};if(!opts.preview&&(!budget||!['kits','fuel','energy'].every(k=>Number.isFinite(budget[k])&&budget[k]+EPS>=required[k])||Number.isFinite(budget.fuelCapacity)&&budget.fuelCapacity+EPS<required.fuel))return{ok:false,reason:'physical-supply-required',required,candidate:{parentId:best.parentId,childId:best.childId,bridgeCount:best.bridgeCount}};
 return{ok:true,...best,checked:count,required,preview:opts.preview===true};
}
function motion(points,t){let lengths=points.slice(1).map((p,i)=>dist(points[i],p)),total=lengths.reduce((a,b)=>a+b,0),n=clamp(t)*total;for(let i=0;i<lengths.length;i++){if(n<=lengths[i]||i===lengths.length-1)return add(points[i],mul(sub(points[i+1],points[i]),ease(n/(lengths[i]||1))));n-=lengths[i];}return points.at(-1);}
function sample(p,phase){
 phase=clamp(phase);const progress=phase*(p.bridgeCount+2),bridgePhase=Math.min(p.bridgeCount,progress),count=Math.min(p.bridgeCount,Math.floor(bridgePhase)),models=p.bridges.slice(0,count).map(m=>({...m,status:'attached'})),moving=[];
 if(count<p.bridgeCount){const m=p.bridges[count],r=p.routes[count],t=bridgePhase-count,world=motion(r.points,t);moving.push({...m,pos:world,worldBounds:shift(m.worldBounds,sub(world,pos(m))),status:'bridge-arrival',pulse:Math.sin(Math.PI*t)});}
 const q=clamp((progress-p.bridgeCount)/2),offset=mul(p.direction,p.distance*(1-ease(q))),cluster=p.modules.map(m=>({...m,pos:add(pos(m),offset),worldBounds:shift(m.worldBounds,offset),status:q>=1?'attached':q>0?'cluster-docking':'work-zone',pulse:q>0&&q<1?Math.sin(Math.PI*q):0}));
 return{phase:q>=1?'connected':q>0?'cluster-docking':'bridge-assembly',progress:phase,bridgeInstalled:models.length,moving:[...moving,...cluster],bridges:models,cluster,complete:phase>=1};
}
function create(opts={}){
 if(!opts.stream||!Array.isArray(opts.primaryRecords))throw Error('Verified district stream and primary geometry required');
 const stream=opts.stream,primary=opts.primaryRecords.map(m=>normModule(m,'0')),guards=(opts.guards||[]).map(v=>v.worldBounds||v),edges=[],maxNodes=Math.max(1,Math.min(128,Math.trunc(opts.maxNodes||64)));let active=null,prepared=null;
 function materializeEdge(e){const z=stream.zone(e.zoneId),mods=z.modules.map(m=>normModule(m,e.zoneId,e.offset)),parent=all().find(m=>key(m)===e.parentId);if(!parent)throw Error('Invalid persistent parent port');const link=Array.from({length:e.bridgeCount},(_,i)=>bridgeAt(e.zoneId,i+1,add(pos(parent),mul(e.direction,S*(i+1))),e.direction));return mods.concat(link);}
 const installed=primary.slice();
 function all(){return installed.slice();}
 function serial(p){return{zoneId:p.zoneId,parentZone:p.parentZone,parentId:p.parentId,childId:p.childId,axis:p.axis,direction:p.direction.slice(),offset:p.offset.slice(),workOffset:p.workOffset.slice(),distance:p.distance,bridgeCount:p.bridgeCount,cost:copy(p.cost)};}
 function prepare(zoneId){const id=String(zoneId);if(active)return{ok:false,reason:'another-district-docking'};if(prepared)return prepared.zoneId===id?{ok:true,edge:serial(prepared),required:copy(prepared.required),reservations:reservations() }:{ok:false,reason:'another-worksite-reserved'};if(edges.length>=maxNodes||edges.some(e=>e.zoneId===id))return{ok:false,reason:'district-graph-unavailable'};const z=stream.zone(id),p=plan(z,installed,{guards,maxTruss:opts.maxTruss,resource:opts.resource,camera:opts.camera,preview:true});if(!p.ok)return p;prepared=p;return{ok:true,edge:serial(p),required:copy(p.required),reservations:reservations()};}
 function reservations(){if(active)return active.plan.clusterSweeps.concat(active.plan.routes.flatMap(r=>r.sweeps)).map(copy);if(prepared){const z=stream.zone(prepared.zoneId);return workVolumes(z,opts.resource).map(b=>shift(b,prepared.workOffset)).concat(prepared.clusterSweeps,prepared.routes.flatMap(r=>r.sweeps)).map(copy);}return[];}
 function begin(zoneId,now,evidence){const id=String(zoneId);if(active)return{ok:false,reason:'another-district-docking'};if(edges.length>=maxNodes)return{ok:false,reason:'local-graph-checkpoint-needed'};if(edges.some(e=>e.zoneId===id))return{ok:false,reason:'already-attached'};if(!evidence||evidence.completed!==true||evidence.installed!==24||typeof opts.reserve!=='function')return{ok:false,reason:'actual-district-completion-required'};if(opts.requirePrepared&&(!prepared||prepared.zoneId!==id||!valid(evidence.workOffset)||!same(evidence.workOffset,prepared.workOffset)))return{ok:false,reason:'district-worksite-not-verified'};if(prepared&&prepared.zoneId!==id)return{ok:false,reason:'another-worksite-reserved'};const z=stream.zone(id),p=prepared||plan(z,installed,{guards,budget:evidence.budget,maxTruss:opts.maxTruss,resource:opts.resource,camera:opts.camera});if(!p.ok)return p;const need=p.required||{kits:p.cost.kits,fuel:p.cost.fuel+5,energy:p.cost.energy+1},budget=evidence.budget;if(!budget||!['kits','fuel','energy'].every(k=>Number.isFinite(budget[k])&&budget[k]+EPS>=need[k])||Number.isFinite(budget.fuelCapacity)&&budget.fuelCapacity+EPS<need.fuel)return{ok:false,reason:'physical-supply-required',required:copy(need)};
  const token=opts.reserve(id,copy(p.cost),copy(evidence));if(!token)return{ok:false,reason:'resource-reservation-denied'};prepared=null;active={plan:p,start:Number(now)||0,duration:Math.max(12,Number(opts.duration)||25,p.distance/6+p.bridgeCount*5),token:String(token)};return{ok:true,edge:serial(p),duration:active.duration};
 }
 function frame(now){return active?sample(active.plan,(Number(now)-active.start)/active.duration):null;}
 function commit(now){if(!active||!frame(now).complete)return{ok:false,reason:'physical-docking-not-complete'};const a=active;if(typeof opts.consume!=='function'||opts.consume(a.token,copy(a.plan.cost))!==true)return{ok:false,reason:'supply-accounting-not-confirmed'};const e=serial(a.plan);edges.push(e);installed.push(...a.plan.bridges,...a.plan.modules);active=null;return{ok:true,edge:copy(e),attached:edges.length};}
 function save(){return{schema:SCHEMA,seed:opts.seed||'district-docking',edges:copy(edges),prepared:prepared?serial(prepared):null,active:active?{plan:serial(active.plan),start:active.start,duration:active.duration,token:active.token}:null};}
 function restore(s){if(!s||s.schema!==SCHEMA||s.seed!==(opts.seed||'district-docking')||!Array.isArray(s.edges)||s.edges.length>maxNodes)throw Error('Incompatible docking graph');installed.splice(primary.length);edges.splice(0);active=null;prepared=null;
  for(const e of s.edges){if(edges.some(q=>q.zoneId===e.zoneId)||!DIR.some(d=>same(d,e.direction))||!valid(e.offset)||!valid(e.workOffset)||!Number.isInteger(e.bridgeCount)||e.bridgeCount<1||e.bridgeCount>3)throw Error('Invalid graph edge');const ms=materializeEdge(e),parent=installed.find(m=>key(m)===e.parentId),child=ms.find(m=>!m.link&&m.localId===e.childId);if(!parent||!child||!port(parent,e.direction)||!port(child,mul(e.direction,-1))||!same(pos(child),add(pos(parent),mul(e.direction,S*(e.bridgeCount+1))))||ms.some(m=>!clear(m.worldBounds,installed.concat(guards))))throw Error('Persistent physical contact failed');for(let i=0;i<ms.length;i++)if(ms.slice(0,i).some(m=>hit(m.worldBounds,ms[i].worldBounds)))throw Error('Persistent geometry overlap');edges.push(copy(e));installed.push(...ms);}
  if(s.prepared){const e=s.prepared,z=stream.zone(e.zoneId),parent=installed.find(m=>key(m)===e.parentId),child=z.modules.find(m=>m.localId===e.childId);if(!parent||!child||!port(parent,e.direction)||!port(child,mul(e.direction,-1)))throw Error('Saved worksite port lost');const p=candidate({m:parent,d:e.direction},{m:child,d:mul(e.direction,-1)},z,installed,guards,e.bridgeCount,workVolumes(z,opts.resource));if(!p||JSON.stringify(serial(p))!==JSON.stringify(e))throw Error('Saved worksite route changed');prepared={ok:true,...p,required:{kits:p.cost.kits,fuel:p.cost.fuel+5,energy:p.cost.energy+1},preview:true};}
  if(s.active){if(prepared)throw Error('Conflicting worksite and transfer');const e=s.active.plan,z=stream.zone(e.zoneId),parent=installed.find(m=>key(m)===e.parentId),child=z.modules.find(m=>m.localId===e.childId);if(!parent||!child||!port(parent,e.direction)||!port(child,mul(e.direction,-1)))throw Error('Saved docking port lost');const p=candidate({m:parent,d:e.direction},{m:child,d:mul(e.direction,-1)},z,installed,guards,e.bridgeCount,workVolumes(z,opts.resource));if(!p||JSON.stringify(serial(p))!==JSON.stringify(e)||!Number.isFinite(s.active.start)||!Number.isFinite(s.active.duration)||s.active.duration<=0||!s.active.token)throw Error('Saved docking route changed');active={plan:{ok:true,...p},start:s.active.start,duration:s.active.duration,token:s.active.token};}
  return api;
 }
 function visible(camera){const near=Number(camera?.halfHeight)||42,aspect=Number(camera?.aspect)||16/9,center=camera?.target||[0,0,0],eye=camera?.eye||[.14,.79,1],norm=a=>mul(a,1/(Math.hypot(...a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],right=norm(cross([0,1,0],eye)),up=norm(cross(eye,right));function show(m){const b=m.worldBounds,p=b.lo.map((x,i)=>(x+b.hi[i])*.5),h=b.hi.map((x,i)=>(x-b.lo[i])*.5),q=sub(p,center);return Math.abs(dot(q,right))<=near*aspect+dot(h,right.map(Math.abs))&&Math.abs(dot(q,up))<=near+dot(h,up.map(Math.abs));}return installed.filter(m=>m.zoneId==='0'||show(m));}
 const api={prepare,reservations,begin,frame,commit,save,restore,all,visible,status:()=>({attachedDistricts:edges.length,attachedModules:installed.length,active:active?serial(active.plan):null,prepared:prepared?serial(prepared):null,edges:copy(edges)})};if(opts.snapshot)restore(opts.snapshot);return api;
}
g.OrbitDistrictDocking={plan,sample,create,port,hit,shift,box};
})(typeof window!=='undefined'?window:globalThis);
