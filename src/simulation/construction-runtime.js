(function(g){
'use strict';
const copy=o=>JSON.parse(JSON.stringify(o)),num=v=>typeof v==='number'&&Number.isFinite(v),point=m=>[m.x,m.y,m.z],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(v,k)=>v.map(x=>x*k),len=v=>Math.hypot(...v),clamp=v=>Math.max(0,Math.min(1,v)),bad=(code,message)=>({ok:false,code,message}),isMotion=a=>['add','remove','replace'].includes(a);
const defaultDuration={add:14,remove:14,replace:28};
function create(opts={}){
 const E=g.OrbitConstructionExtension,A=g.OrbitApproach,T=g.OrbitApproachTurn;if(!E||!A)throw Error('Construction planner and approach solver required');
 const key=opts.storageKey||'orbital-workshop-construction-v1:'+encodeURIComponent(opts.baseRevision||''),storage=opts.storage===undefined?g.localStorage:opts.storage,backup=key+':backup';
 const duration={...defaultDuration,...opts.durations};for(const a of Object.keys(defaultDuration))if(!num(duration[a])||duration[a]<1||duration[a]>3600)throw Error('Invalid motion duration');
 let manual=false,external=false,externalPending=false,active=null,elapsed=0,serial=0,savedRevision=0,preview=null,context=opts.initialContext||opts.context,contextKey=JSON.stringify(context),durable=false,error=null,blocked=null,lastCompleted=null,lastView=null;
 if(!context)throw Error('Trusted initial construction context required');const engine=E.create({...opts,context,snapshot:undefined});
 function read(raw){try{const o=JSON.parse(raw);if(o.schema!==1||o.baseRevision!==opts.baseRevision||!Number.isSafeInteger(o.serial)||o.serial<0||!Number.isSafeInteger(o.savedRevision)||o.savedRevision<0||!num(o.elapsed)||o.elapsed<0||typeof o.journal!=='string'||o.journal.length>65536||o.active!==null&&(!o.active||typeof o.active.taskId!=='string'||!['waiting','motion','service'].includes(o.active.phase)||o.active.phase!=='waiting'&&(!num(o.active.start)||o.active.start<0||o.active.start>o.elapsed)))return null;return o}catch{return null}}
 const sources=[];if(typeof opts.snapshot==='string')sources.push(opts.snapshot);else if(storage){for(const k of [key,backup])try{const v=storage.getItem(k);if(v)sources.push(v)}catch{}}
 const candidates=sources.map(read).filter(Boolean).sort((a,b)=>b.savedRevision-a.savedRevision);
 if(sources.length){let restored=false;for(const s of candidates){const r=engine.restore(s.journal);if(!r.ok)continue;const running=engine.report().queue.find(t=>t.status==='running');if((running?.command.id||null)!==(s.active?.taskId||null)){error='RUNNING_JOURNAL_MISMATCH';break}if(s.active?.phase==='motion'&&(!isMotion(running?.command.action)||s.active.duration!==duration[running.command.action]||!s.active.plan)){error='INVALID_ACTIVE_MOTION';break}if(s.active?.phase==='service'&&isMotion(running?.command.action)){error='INVALID_ACTIVE_SERVICE';break}
   active=s.active;serial=s.serial;elapsed=s.elapsed;savedRevision=s.savedRevision;lastCompleted=s.lastCompleted||null;durable=typeof opts.snapshot!=='string'&&!!storage;restored=true;break}if(!restored)error=error||'EXTENSION_SAVE_REJECTED'}
 function snapshot(){return JSON.stringify({schema:1,baseRevision:opts.baseRevision,serial,savedRevision,elapsed,journal:engine.snapshot(),active,lastCompleted})}
 function persist(){if(error)return false;savedRevision++;const raw=snapshot();durable=false;if(storage)for(const k of [key,backup])try{storage.setItem(k,raw);durable=storage.getItem(k)===raw||durable}catch{}return durable}
 function toggle(){engine.setEnabled(manual||external);preview=null}
 function setManualEnabled(v,confirmed=false){manual=v===true&&confirmed===true&&!error;toggle();return manual}
 function setExternalEnabled(v,confirmed=false){external=v===true&&confirmed===true&&!error;toggle();return external}
 function refresh(ctx){if(!ctx)return;if(JSON.stringify(ctx)!==contextKey){engine.updateContext(ctx);context=copy(ctx);contextKey=JSON.stringify(ctx);preview=null}}
 function state(){const s=engine.getBuildState();return {...s,revision:s.stateVersion,modules:[...s.installed,...s.reserved],moduleTypes:E.types.slice(),manualEnabled:manual,externalEnabled:external,storageOK:durable,error}}
 function previewCommand(draft,meta={}){
  if(!manual||error)return bad('DISABLED','Enable local editing explicitly first');if(meta.revision!==engine.stateVersion)return bad('STALE','Construction state changed');if(!draft||typeof draft!=='object'||Array.isArray(draft)||Object.hasOwn(draft,'id')||Object.hasOwn(draft,'schema'))return bad('SCHEMA','Invalid structured request');
  const id='manual-'+(serial+1),raw=JSON.stringify({schema:1,id,...draft}),cmd=E.validateCommand(raw);if(!cmd)return bad('SCHEMA','Unsupported request');
  const result=engine.previewCommand(raw);if(!result.ok){preview=null;return result}const token=id+':'+engine.stateVersion;preview={token,raw,cmd,revision:engine.stateVersion};return {...result,token,revision:preview.revision,message:'Validated; ready to queue'};
 }
 function submitCommand(draft,result,meta={}){
  if(!manual||error)return bad('DISABLED','Local editing disabled');const p=preview;preview=null;if(!p||result?.token!==p.token||meta.revision!==p.revision||engine.stateVersion!==p.revision)return bad('STALE','Preview changed; validate again');
  const cmd=E.validateCommand(JSON.stringify({schema:1,id:p.cmd.id,...draft}));if(!cmd||JSON.stringify(cmd)!==JSON.stringify(p.cmd))return bad('STALE','Request differs from preview');const r=engine.submit(p.raw);if(r.ok){serial++;persist()}return r.ok?{...r,message:'Queued'}:r;
 }
 function externalPreview(raw){if(!external||error)return bad('DISABLED','External construction input disabled');const cmd=E.validateCommand(raw);if(!cmd||cmd.id.startsWith('manual-'))return bad('SCHEMA','Invalid external request');return engine.previewCommand(raw)}
 function externalSubmit(raw){if(!external||error)return bad('DISABLED','External construction input disabled');const cmd=E.validateCommand(raw);if(!cmd||cmd.id.startsWith('manual-'))return bad('SCHEMA','Invalid external request');const r=engine.submit(raw);if(r.ok){if(!r.duplicate)preview=null;externalPending=!persist();if(externalPending)return {...r,ok:false,code:'PERSIST_PENDING',message:'Accepted in memory; checkpoint not yet verified',acceptedInMemory:true}}return r}
 function groupFor(m){const v=[0,0,0],i=['x','y','z'].indexOf(m.axis);v[i]=m.direction;return{axis:m.axis,axisIndex:i,direction:m.direction,vector:v,ids:[m.id],modules:[m],bounds:m.worldBounds}}
 function moduleFor(task){if(task.module)return task.module;return engine.moduleRecords.find(m=>m.id===task.command.targetId)}
 function obstacles(m){const s=engine.getBuildState(),ids=new Set(s.installed.map(m=>m.id));return engine.moduleRecords.filter(q=>q.id!==m.id&&ids.has(q.id)).concat((opts.protectedVolumes||[]),(context?.protectedVolumes||[]))}
 function exactArrival(task,m){const way=task.departure.waypoints.slice().reverse(),n=way.length-1,segments=[];for(let i=0;i<n;i++){const a=way[i],b=way[i+1],d=sub(a,b),dist=len(d);segments.push({a:a.slice(),b:b.slice(),start:n===2?(i===0?0:.61):i/n,end:n===2?(i===0?.49:1):(i+1)/n,dist,dir:dist?mul(d,1/dist):[0,0,0]})}return{group:groupFor(m),segments,kind:task.departure.routeKind,safe:true,startOffset:way[0].slice(),breaks:[0,1,...segments.flatMap(s=>[s.start,s.end])].sort((a,b)=>a-b)}}
 function makePlan(task){const m=moduleFor(task);if(!m)throw Error('Missing construction module');const obs=obstacles(m);if(task.command.action!=='add')return{route:exactArrival(task,m),turn:null};
  const route=A.make([groupFor(m)],obs,opts.approachOptions||{})[0];if(!route?.safe)throw Error('No safe arrival route');if(T){const turn=T.make([route],obs,opts.approachOptions||{})[0];return {route:turn.route,turn}}return{route,turn:null};
 }
 function validatePlan(task,plan){try{const m=moduleFor(task),r=plan.route;if(!m||!r||JSON.stringify(r.group)!==JSON.stringify(groupFor(m))||!Array.isArray(r.segments)||!r.segments.length||r.segments.length>8)return false;let prev=null,end=-1;for(const s of r.segments){if(!s.a.every(num)||!s.b.every(num)||s.a.length!==3||s.b.length!==3||s.a.concat(s.b).some(x=>Math.abs(x)>1000)||!num(s.start)||!num(s.end)||s.start<end||s.start<0||s.end>1||s.end<=s.start||prev&&len(sub(prev,s.a))>1e-6||Math.abs(s.dist-len(sub(s.a,s.b)))>1e-6||!s.dir.every(num))return false;prev=s.b;end=s.end}if(len(prev)>1e-6||end<=0||end>1||JSON.stringify(r.startOffset)!==JSON.stringify(r.segments[0].a))return false;
   if(task.command.action!=='add'&&JSON.stringify(r)!==JSON.stringify(exactArrival(task,m)))return false;
   const obs=obstacles(m),boxes=obs.map(x=>x.worldBounds||x);if(plan.turn){if(!T||JSON.stringify(plan.turn.route)!==JSON.stringify(r)||!num(plan.turn.angleMax)||Math.abs(plan.turn.angleMax)>Math.PI/2+1e-6||!T.stationSafe(plan.turn,boxes))return false}
   else if(r.segments.some(s=>boxes.some(b=>A.overlap(A.sweep(r.group.bounds,s.a,s.b),b))))return false;
   return true}catch{return false}
 }
 function reservations(plan,taskId){if(!plan)return[];const b=plan.turn&&T?T.reservations(plan.turn).map(x=>x.worldBounds):plan.route.segments.map(s=>A.sweep(plan.route.group.bounds,s.a,s.b));return b.map((r,i)=>({id:'extension-'+taskId.slice(0,24)+'-'+i,lo:r.lo,hi:r.hi}))}
 function flight(task,plan,p,depart){const m=moduleFor(task),q=depart?1-p:p,fs=plan.turn&&T?T.sample(plan.turn,q):{...A.sample(plan.route,q),rotationAxis:[0,1,0],angle:0,centre:point(m),turning:false,turnTorque:[0,0,0]},position=plan.turn&&T?T.position(fs,point(m)):add(point(m),fs.offset);
  if(depart){fs.dir=mul(fs.dir,-1);fs.thrust=-fs.thrust;fs.turnTorque=mul(fs.turnTorque,-1)}
  return{taskId:task.command.id,module:{...m,level:task.departure?.level||m.level},pos:position,flight:fs,role:depart?'departing':'arriving',replacement:task.command.action==='replace',phase:p,scale:[1,1,1]}
 }
 function view(){const report=engine.report(),state=engine.getBuildState(),levels=Object.fromEntries(state.installed.map(m=>[m.id,m.level])),hidden=[],motions=[],res=[];if(active?.phase==='motion'){
   const task=report.queue.find(t=>t.command.id===active.taskId);if(task){const p=clamp(((active.pausedAt!==undefined?active.motionTime??active.start:elapsed)-active.start)/active.duration),a=task.command.action,depart=a==='remove'||a==='replace'&&p<.5;if(a!=='add')hidden.push(task.command.targetId);if(!error)motions.push(flight(task,active.plan,a==='replace'?(depart?p*2:(p-.5)*2):p,depart));res.push(...reservations(active.plan,active.taskId))}
  }
  return {addedModules:engine.completedExtensions.filter(m=>!hidden.includes(m.id)).map(m=>({...m,level:levels[m.id]||m.level})),retiredIds:report.removedIds.slice(),hiddenIds:hidden,motions,reservations:res,levels,resources:report.resources,queue:report.queue,active:active?{taskId:active.taskId,phase:active.phase,start:active.start??null,duration:active.duration??null}:null,lastCompleted,elapsed,storageOK:durable,error,blocked};
 }
 function accept(task,plan){if(typeof opts.acceptTask!=='function')return false;let r;try{r=opts.acceptTask(copy(task),copy(context),copy(plan));}catch{return false}return r===true||r?.accepted===true}
 function completeMotion(task,at){const r=engine.complete(task.command.id);if(!r.ok){blocked=r;return false}lastCompleted={id:task.command.id,action:task.command.action,elapsed:at};active=null;persist();return true}
 function advance(at,ctx){if(!num(at)||at<0)throw Error('Invalid construction elapsed time');elapsed=Math.max(elapsed,at);blocked=null;if(error)return view();try{refresh(ctx)}catch(e){blocked=bad('CONTEXT',String(e.message||e));return view()}
  let task=active?engine.report().queue.find(t=>t.command.id===active.taskId):null;
  if(active&&!task){error='ACTIVE_TASK_MISSING';return view()}
  if(active?.phase==='motion'){
   if(!validatePlan(task,active.plan)){if(active.pausedAt===undefined){active.pausedAt=elapsed;active.motionTime=active.motionTime??active.start;persist()}blocked=bad('ACTIVE_ROUTE_BLOCKED','Reserved path needs trusted local reconciliation');return view()}
   if(active.pausedAt!==undefined){active.start+=Math.max(0,elapsed-(active.motionTime??active.pausedAt));delete active.pausedAt;persist()}active.motionTime=elapsed;const end=active.start+active.duration;if(elapsed>=end){if(!completeMotion(task,end))return view();task=null}else return view();
  }
  if(active?.phase==='service')return view();
  if(!active){if(externalPending){externalPending=!persist();if(externalPending){blocked=bad('PERSIST_PENDING','External task checkpoint not verified; dispatch held');return view()}}if(typeof opts.acceptTask!=='function'||typeof opts.canClaim==='function'&&!opts.canClaim(copy(context)))return view();const r=engine.claimNext();if(!r.ok){blocked=r;return view()}task=r.task;if(!task)return view();active={taskId:task.command.id,phase:'waiting'};persist()}
  if(active.phase==='waiting'){
   let plan=null;if(isMotion(task.command.action)){try{plan=makePlan(task);if(!validatePlan(task,plan))throw Error('Route validation failed')}catch(e){blocked=bad('ROUTE',String(e.message||e));return view()}}
   if(!accept(task,plan)){blocked=bad('AWAITING_HOST','Waiting for verified fleet/host acceptance');return view()}
   active=isMotion(task.command.action)?{taskId:task.command.id,phase:'motion',start:elapsed,motionTime:elapsed,duration:duration[task.command.action],plan}:{taskId:task.command.id,phase:'service',start:elapsed};persist();
  }
  return view()
 }
 function completeTrusted(id,evidence){if(error||!active||active.taskId!==id||active.phase!=='service'||typeof opts.verifyCompletion!=='function')return bad('STATE','Verified service completion required');const task=engine.report().queue.find(t=>t.command.id===id);if(!task)return bad('STATE','Task not found');let ok=false;try{ok=opts.verifyCompletion(copy(task),evidence,copy(context))===true}catch{}if(!ok)return bad('EVIDENCE','Actual delivery/installation/repair not confirmed');return completeMotion(task,elapsed)?{ok:true}:blocked}
 function cancel(id){const r=engine.cancel(id);if(r.ok){preview=null;persist()}return r}
 function recordSalvage(id,cumulative,evidence){if(typeof opts.verifySalvage!=='function'||opts.verifySalvage(id,cumulative,evidence)!==true)return bad('EVIDENCE','Verified actual salvage required');const r=engine.recordSalvage(id,cumulative);if(r.ok)persist();return r}
 return Object.freeze({getBuildState:state,previewCommand,submitCommand,externalPreview,externalSubmit,setManualEnabled,setExternalEnabled,advance,completeTrusted,cancel,recordSalvage,snapshot,checkpoint:persist,get view(){return view()},get storageOK(){return durable},get error(){return error}});
}
g.OrbitConstructionRuntime=Object.freeze({create});
})(typeof window!=='undefined'?window:globalThis);