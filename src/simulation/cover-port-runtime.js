(function(g){'use strict';
const S=3.2,E=4.8,FACE=4.82,OUTER=5.72,EPS=1e-6,clamp=x=>Math.max(0,Math.min(1,x)),sig=a=>a.map(x=>x.key).sort().join('|'),finite=Number.isFinite;
const bounds=m=>m?.worldBounds||m?.bounds||m;
function valid(b){return Array.isArray(b?.lo)&&Array.isArray(b?.hi)&&b.lo.length===3&&b.hi.length===3&&b.lo.every((x,i)=>finite(x)&&finite(b.hi[i])&&x<=b.hi[i]);}
function overlap(a,b){return a.lo.every((x,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(x,b.lo[i])>EPS)}
function crossing(m){const b=bounds(m);if(!valid(b))return false;for(let i=0;i<3;i++)for(const sign of [-1,1]){const lo=sign>0?b.lo[i]:-b.hi[i],hi=sign>0?b.hi[i]:-b.lo[i];if(lo<OUTER&&hi>FACE&&[0,1,2].every(j=>j===i||b.lo[j]<E&&b.hi[j]>-E))return true;}return false;}
function planned(records,installed=[]){const ids=new Set(installed.map(x=>typeof x==='object'?x.id:x));return records.filter(m=>!ids.has(m.id)&&crossing(m));}
function norm(m){const b=bounds(m);return valid(b)?{id:m.id,type:m.type,x:m.x,y:m.y,z:m.z,worldBounds:{lo:b.lo.slice(),hi:b.hi.slice()}}:null;}
function sweepFor(plan){if(!plan)return [];if(plan.turn&&g.OrbitApproachTurn?.reservations)return g.OrbitApproachTurn.reservations(plan.turn).map(x=>x.worldBounds||x);const route=plan.route;if(!route?.group?.bounds||!Array.isArray(route.segments)||!g.OrbitApproach?.sweep)return [];return route.segments.map(s=>g.OrbitApproach.sweep(route.group.bounds,s.a,s.b));}
function triangleBox(v,b){const center=b.lo.map((x,i)=>(x+b.hi[i])*.5),half=b.lo.map((x,i)=>Math.max(0,(b.hi[i]-x)*.5-EPS)),p=v.map(q=>q.map((x,i)=>x-center[i])),sub=(a,z)=>a.map((x,i)=>x-z[i]),cross=(a,z)=>[a[1]*z[2]-a[2]*z[1],a[2]*z[0]-a[0]*z[2],a[0]*z[1]-a[1]*z[0]],edges=[sub(p[1],p[0]),sub(p[2],p[1]),sub(p[0],p[2])],axes=[[1,0,0],[0,1,0],[0,0,1]],tests=[...axes,cross(edges[0],edges[1]),...edges.flatMap(e=>axes.map(a=>cross(a,e)))];for(const a of tests){if(Math.hypot(...a)<EPS)continue;const ps=p.map(q=>q.reduce((n,x,i)=>n+x*a[i],0)),r=half.reduce((n,x,i)=>n+x*Math.abs(a[i]),0);if(Math.min(...ps)>r||Math.max(...ps)<-r)return false;}return true;}
function actualClear(meshes,boxes){for(const m of meshes){if(m.temporary||!m.data?.length)continue;const p=m.pos||[0,0,0],s=Array.isArray(m.scale)?m.scale:[1,1,1],c=Math.cos(m.rotationY||0),si=Math.sin(m.rotationY||0);for(let i=0;i<m.data.length;i+=27){const v=[i,i+9,i+18].map(k=>{let x=m.data[k]*s[0],y=m.data[k+1]*s[1],z=m.data[k+2]*s[2];return[x*c+z*si+p[0],y+p[1],-x*si+z*c+p[2]]}),lo=[0,1,2].map(j=>Math.min(...v.map(q=>q[j]))),hi=[0,1,2].map(j=>Math.max(...v.map(q=>q[j])));if(boxes.some(b=>lo.every((x,i)=>hi[i]>b.lo[i]+EPS&&x<b.hi[i]-EPS)&&triangleBox(v,b)))return false;}}return true;}
function createGate(){
 const pending=new Map();
 function accept(task,plan=null){const id=task?.command?.id;if(typeof id!=='string')return false;const a=task.command.action;if(!['add','remove','replace'].includes(a))return true;let items=[norm(task.module)].filter(Boolean);for(const b of sweepFor(plan))if(crossing(b))items.push({id:'cover-preopen:'+id+':'+items.length,type:'extensionSweep',worldBounds:{lo:b.lo.slice(),hi:b.hi.slice()}});items=items.filter(crossing);if(!items.length)return true;const key=JSON.stringify(items);let e=pending.get(id);if(!e||e.key!==key){e={id,key,items,ready:false,checked:false,lastMeshKey:null};pending.set(id,e);}return e.ready;
 }
 function reservations(){return [...pending.values()].flatMap(e=>e.items)}
 function sync(queue){if(!Array.isArray(queue))return;const keep=new Set(queue.map(t=>t.command?.id||t.id));for(const id of pending.keys())if(!keep.has(id))pending.delete(id);}
 function markRendered(frame,reserved=reservations()){
  if(!frame||frame.active)return false;
  const keys=new Set(reserved.map(m=>JSON.stringify(m)));let all=true;
  for(const e of pending.values()){if(e.ready)continue;if(!e.items.every(m=>keys.has(JSON.stringify(m)))){all=false;continue;}const meshKey=sig(frame.meshes);if(meshKey!==e.lastMeshKey){e.checked=true;e.lastMeshKey=meshKey;e.ready=actualClear(frame.meshes,e.items.map(bounds));}if(!e.ready)all=false;}
  return all;
 }
 return {accept,reservations,sync,markRendered,status:()=>[...pending.values()].map(e=>({id:e.id,ready:e.ready,checked:e.checked,count:e.items.length}))};
}
function create(defaults={}){
 let current=[],key=null,start=0,lastTime=null,transition=null,duration=1,revision=0,initialized=false,retry=null,doneKeys=new Set(),resume=null,saveRev=0,saveMark='',storageOK=defaults.volatile===true;
 const storage=defaults.storage,storageKey=defaults.storageKey||'orbital-workshop-adjacent-cover-v1203',digest=x=>{let h=2166136261;for(const c of x)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16)},seed=t=>[t.remove?.seed||'',t.add?.seed||''].join(':');
 function decode(raw){try{const q=JSON.parse(raw);if(digest(q.body)!==q.checksum)return null;const x=JSON.parse(q.body);if(x.schema!==1||!Number.isSafeInteger(x.rev)||!Array.isArray(x.completed)||x.completed.length>256||x.completed.some(k=>typeof k!=='string'||!k.startsWith('core-cover-v120:adjacent:')))return null;return x;}catch{return null;}}
 if(storage)try{const q=[decode(storage.getItem(storageKey)),decode(storage.getItem(storageKey+':backup'))].filter(Boolean).sort((a,b)=>b.rev-a.rev)[0];if(q){doneKeys=new Set(q.completed);resume=q.resume;saveRev=q.rev;storageOK=true;}}catch{}
 function persist(p=0,force=false){if(!storage){storageOK=defaults.volatile===true;return storageOK;}const pending=transition?{sig:key,from:transition.fromSig,seed:seed(transition),progress:clamp(p),duration}:null,mark=[...doneKeys].sort().join('|')+'#'+(pending?[pending.sig,pending.seed,Math.floor(pending.progress*20)].join('|'):'done');if(!force&&mark===saveMark)return storageOK;const body=JSON.stringify({schema:1,rev:++saveRev,completed:[...doneKeys],resume:pending}),raw=JSON.stringify({body,checksum:digest(body)});try{storage.setItem(storageKey+':backup',raw);if(storage.getItem(storageKey+':backup')!==raw)throw Error('readback');storage.setItem(storageKey,raw);if(storage.getItem(storageKey)!==raw)throw Error('readback');storageOK=true;saveMark=mark;}catch{storageOK=false;}return storageOK;}
 function remember(){doneKeys=new Set(current.filter(d=>d.adjacent&&d.key.startsWith('core-cover-v120:adjacent:')).map(d=>d.key));}
 function sample(t,p){if(t.remove&&p<t.split){const q=1-p/t.split,r=g.OrbitCoverInstall.sample(t.remove,q);return {...r,active:true,phase:'opening',openingProgress:1-q};}if(t.add){const q=t.remove?clamp((p-t.split)/(1-t.split)):p,r=g.OrbitCoverInstall.sample(t.add,q);return {...r,phase:'installing',openingProgress:1};}return {meshes:t.target,robots:[],active:false,progress:1,phase:'settled',openingProgress:1};}
 function prepare(from,target,config){
  const reverse=g.OrbitCoverInstall.plan(target,from,{...config,incoming:config.clearanceObstacles||config.incoming});
  if(reverse.blockedModules?.length)return {target:from,remove:null,add:null,split:0,active:false,blocked:reverse.blockedModules,fromSig:sig(from),waveScale:1};
  const remove=reverse.active&&reverse.patches.some(x=>x.area>EPS)||reverse.active&&reverse.other.some(x=>x.polys?.length);
  const middle=remove?g.OrbitCoverInstall.sample(reverse,0).meshes.filter(x=>!x.temporary):from;
  const forward=g.OrbitCoverInstall.plan(middle,target,config),add=forward.active,adjacent=reverse.patches.some(p=>p.descriptor?.adjacent)||forward.patches.some(p=>p.descriptor?.adjacent),rw=remove?reverse.waves:0,aw=add?forward.waves:0,waves=Math.max(1,rw+aw);
  return {target:forward.target||target,remove:remove?reverse:null,add:add?forward:null,split:remove?(add?(adjacent?rw/waves:.5):1):0,active:remove||add,blocked:forward.blockedModules||[],fromSig:sig(from),waveScale:adjacent?Math.max(1,waves/2):1};
 }
 function settle(now,period){const t=transition;current=t.target;retry=t.blocked?.length?{sig:key,at:now+period,ids:t.blocked.slice()}:null;transition=null;remember();persist(0,true);}
 function idle(){return {meshes:current,robots:[],active:false,progress:1,revision,crewSource:'legacy-construction',phase:'settled',adjacentComplete:doneKeys.size,adjacentPending:retry?.ids||[],adjacentStorageOK:storageOK};}
 function frame(target,now,opts={}){
  if(!Array.isArray(target)||!finite(now))throw Error('Invalid cover input');
  const config={...defaults,...opts},period=Math.max(.4,Number(config.duration)||5),nextKey=sig(target);
  if(lastTime!==null&&now<lastTime-EPS){current=[];key=null;transition=null;retry=null;initialized=false;if(defaults.volatile){doneKeys.clear();resume=null;}}
  if(!initialized){initialized=true;current=config.migrateExisting?target.filter(d=>!d.adjacent||doneKeys.has(d.key)):[];key=sig(current);}
  if(transition){const oldPhase=clamp((now-start)/duration);if(oldPhase>=1){settle(now,period);}else if(nextKey!==key)current=sample(transition,oldPhase).meshes.filter(x=>!x.temporary);}
  if(retry&&(retry.sig!==nextKey||now>=retry.at)){retry=null;key=null;}
  if(nextKey!==key){transition=prepare(current,target,config);start=now;duration=period*transition.waveScale;key=nextKey;revision++;
   if(resume&&resume.sig===nextKey&&resume.from===transition.fromSig&&resume.seed===seed(transition)&&finite(resume.progress)&&finite(resume.duration)&&resume.duration>0){duration=Math.max(duration,resume.duration);start=now-clamp(resume.progress)*duration;}resume=null;
   if(!transition.active)settle(now,period);else persist(clamp((now-start)/duration),true);
  }
  lastTime=now;
  if(!transition)return idle();
  const p=clamp((now-start)/duration),r=sample(transition,p);
  if(p>=1){settle(now,period);return idle();}
  persist(p);
  return {...r,active:true,revision,progress:p,crewSource:'legacy-construction',adjacentComplete:doneKeys.size,adjacentPending:transition.blocked||[],adjacentStorageOK:storageOK};
 }
 return {frame,checkpoint(){return persist(transition&&lastTime!==null?clamp((lastTime-start)/duration):0,true)},reset(){current=[];key=null;start=0;lastTime=null;transition=null;retry=null;initialized=false;if(defaults.volatile){doneKeys.clear();resume=null;}}};
}
g.OrbitCoverPorts={crossing,planned,createGate,actualClear};
g.OrbitCoverPortRuntime={create};
})(typeof window!=='undefined'?window:globalThis);