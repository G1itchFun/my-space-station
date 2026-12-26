(function(g){
'use strict';
const V=2,EPS=1e-6,L=x=>Math.max(1,Math.min(3,Math.trunc(Number(x)||1))),count=x=>Math.max(0,Math.floor(Number(x)||0)),clamp=x=>Math.max(0,Math.min(1,x));
const arr=x=>x instanceof Map?[...x.values()]:Array.isArray(x)?x:x&&typeof x==='object'?Object.values(x):[],clone=x=>JSON.parse(JSON.stringify(x)),validId=x=>typeof x==='string'||Number.isFinite(x),readyId=x=>typeof x==='object'?x.id:x;
const priorities={solar:0,power:1,storage:2,fuel:3,thermal:4,workshop:5,shipyard:5,lab:6,hab:6,medical:6,observation:7,comms:7,dock:8,truss:9,verticalHub:12,core:12};
function levelMap(input,records=[]){
 const out={};if(typeof input==='function'){for(const m of records)if(validId(m.id))out[m.id]=L(input(m.id,m));return out;}
 if(input instanceof Map){for(const [id,v] of input)if(validId(id))out[id]=L(v);return out;}
 if(Array.isArray(input)){for(let i=0;i<input.length;i++){const x=input[i];if(x&&typeof x==='object'&&validId(x.id))out[x.id]=L(x.level);else if(Number.isFinite(x))out[i]=L(x);}return out;}
 if(input&&typeof input==='object')for(const [id,v] of Object.entries(input))if(Number.isFinite(Number(v)))out[id]=L(v);return out;
}
function validSnapshot(s){return s&&[1,V].includes(s.version)&&s.initialized===true&&s.levels&&typeof s.levels==='object'&&Number.isFinite(s.kitsUsed)&&s.kitsUsed>=0;}
function create(options={}){
 const s=validSnapshot(options.snapshot)?clone(options.snapshot):{version:V,initialized:false,levels:{},baselineKitsUsed:0,kitsUsed:0,serial:0,active:null,completed:[],nextAttemptAt:0,cursor:0,blocked:{},lastTime:0};
 if(s.version!==V){s.version=V;if(s.active&&!s.active.plan?.homes?.length)s.active=null;}
 s.levels=levelMap(s.levels);s.baselineKitsUsed=count(s.baselineKitsUsed);s.kitsUsed=Math.max(s.baselineKitsUsed,count(s.kitsUsed));s.serial=count(s.serial);s.completed=Array.isArray(s.completed)?s.completed.slice(-256):[];s.blocked=s.blocked&&typeof s.blocked==='object'?s.blocked:{};s.nextAttemptAt=Number.isFinite(s.nextAttemptAt)?s.nextAttemptAt:0;s.cursor=count(s.cursor);s.lastTime=Number.isFinite(s.lastTime)?s.lastTime:0;
 let activePlan=null,status='idle';
 const levelOf=id=>L(s.levels[id]);
 const kitStock=ctx=>Number.isFinite(ctx.totalDeliveredKits)?Math.max(0,count(ctx.totalDeliveredKits)-s.kitsUsed):count(ctx.availableKits??ctx.kitsAvailable);
 const readyRobots=ctx=>{const r=ctx.readyRobots??ctx.availableRobots??[];return Array.isArray(r)?r.filter(x=>typeof x!=='object'||((!Number.isFinite(x.charge)||x.charge>=.995)&&(!Number.isFinite(x.gas)||x.gas>=.995)&&(!x.mode||['docked','ready'].includes(x.mode)))):Array.from({length:count(r)},(_,i)=>i);};
 function initialize(ctx,records,now){if(s.initialized)return false;s.levels=levelMap(options.baselineLevels??ctx.baselineLevels??ctx.currentLevels,records);for(const m of records)if(validId(m.id)&&!(m.id in s.levels))s.levels[m.id]=L(m.level);s.baselineKitsUsed=count(options.baselineKitsUsed??ctx.baselineKitsUsed??ctx.currentKitsUsed);s.kitsUsed=s.baselineKitsUsed;s.initialized=true;s.lastTime=now;return true;}
 function snapshot(){return clone(s);}
 function restore(records){
 const a=s.active;if(!a)return null;const m=records.find(x=>x.id===a.moduleId);
 if(!m||a.from!==levelOf(a.moduleId)||a.to!==a.from+1||!a.materialReserved||!Number.isInteger(a.partIndex))return null;
 if(activePlan&&activePlan.target?.id===m.id&&activePlan.from===a.from&&activePlan.to===a.to&&['type','axis','direction','x','y','z'].every(k=>activePlan.target[k]===m[k]))return activePlan;
 if(!a.plan?.homes?.length&&options.allowDetachedCrew!==true)return null;activePlan=g.OrbitRobotUpgrade?.decode(a.plan,m);return activePlan;
 }
 function candidateList(records,ctx){
 const map=new Map(records.map(m=>[m.id,m])),explicit=ctx.candidates||ctx.candidateIds;
 if(Array.isArray(explicit)&&explicit.length)return explicit.map((v,i)=>{const id=typeof v==='object'?v.id??v.moduleId:v,m=map.get(id),from=levelOf(id),to=typeof v==='object'&&Number.isFinite(v.to)?L(v.to):from+1;return {m,from,to,priority:i};}).filter(v=>v.m&&v.from<3&&v.to===v.from+1);
 return records.filter(m=>validId(m.id)&&levelOf(m.id)<3&&g.OrbitModels?.types?.includes(m.type)&&!['jet','tug','solarwing'].includes(m.type)).map(m=>({m,from:levelOf(m.id),to:levelOf(m.id)+1,priority:(priorities[m.type]??10)*1000+Number(m.id||0)})).sort((a,b)=>a.priority-b.priority);
 }
 function partCorridors(P,index){const p=P?.parts[index];return p?g.OrbitRobotUpgrade.corridors({...P,parts:[p]},p.begin/P.total):[];}
 function release(ctx,a,P,reason,used=true){
 if(typeof ctx.release!=='function')return true;
 const part=P.parts[a.partIndex],usage=used?part.home?.usage||{}:Object.fromEntries(a.robotIds.map(id=>[id,{charge:0,gas:0}])),poses=part.home?.poses||{};
 const z=ctx.release({id:a.sortieId,eventId:a.id,moduleId:a.moduleId,partIndex:a.partIndex,part:part.group.name,robotIds:a.robotIds.slice(),token:a.token,reason,returned:true,returnedAt:used?a.sortieStart+a.sortieDuration:a.sortieStart,usage,poses,materialUsed:used,sourceId:part.source.id});
 return z!==false&&z?.ok!==false&&z?.granted!==false&&typeof z?.then!=='function';
 }
 function reserveSortie(a,P,now,ctx,first=false){
 const part=P.parts[a.partIndex],ids=P.workerIds.slice(0,part.count),ready=readyRobots(ctx),byId=new Map(ready.map(x=>[readyId(x),x]));
 if(ids.some(id=>!byId.has(id))){status='waiting-home-recharge';return false;}
 if(part.home)for(const leg of part.home.legs){const x=byId.get(leg.home.id),rest=x?.rest||x?.bay?.rest||x?.position;if(!rest||rest.length!==3||Math.hypot(...rest.map((v,i)=>v-leg.home.rest[i]))>.045||String(x.homeBay??x.bay?.id)!==String(leg.home.homeBay)){status='waiting-original-home';return false;}}
 const speed=Math.max(.1,Number(ctx.workRate??options.workRate)||1),duration=Math.max(Number(ctx.minimumSortieDuration??options.minimumSortieDuration)||.4,part.duration/speed),sortieId=a.id+':'+a.partIndex;
 const request={id:sortieId,eventId:a.id,moduleId:a.moduleId,from:a.from,to:a.to,partIndex:a.partIndex,part:part.group.name,requiredRobots:part.count,robotIds:ids.slice(),robots:ids.map(id=>byId.get(id)),sourceIds:[part.source.id],start:now,duration,materialKits:first?1:0,corridors:partCorridors(P,a.partIndex),usage:part.home?.usage||{},homePoses:part.home?.poses||{},type:'upgrade'};
 let token=null;
 if(typeof ctx.reserve==='function'){
 const r=ctx.reserve(request);
 if(!r||typeof r.then==='function'||r.ok===false||r.granted===false){status='reservation-denied';return false;}
 if(typeof r==='object'){
 const accepted=Array.isArray(r.robotIds)?r.robotIds:Array.isArray(r.robots)?r.robots.map(readyId):ids;
 if(accepted.length!==ids.length||ids.some(id=>!accepted.includes(id))){if(typeof ctx.release==='function')ctx.release({...request,reason:'invalid-reservation',returned:true,usage:{},poses:request.homePoses,materialUsed:false});status='invalid-reservation';return false;}
 if(r.token!==undefined)token=clone(r.token);
 }
 }
 a.sortieId=sortieId;a.robotIds=ids.slice();a.token=token;a.sortieStart=now;a.sortieDuration=duration;a.pausedAt=null;a.stage='flying';
 if(first&&typeof ctx.reserveMaterial==='function'){
 const r=ctx.reserveMaterial({...request,token});if(!r||r.ok===false||typeof r.then==='function'){release(ctx,a,P,'material-denied',false);a.stage='waiting';status='material-denied';return false;}
 }
 status='working';return true;
 }
 function schedule(now,ctx,records){
 if(kitStock(ctx)<1){status='waiting-material';return false;}const ready=readyRobots(ctx);if(!ready.length){status='waiting-robots';return false;}if(now+EPS<s.nextAttemptAt){status='retry-pending';return false;}
 const candidates=candidateList(records,ctx);if(!candidates.length){status='no-upgrade-candidates';return false;}
 let attempted=0,tries=0,reason='no-clear-candidate',limit=Math.max(1,Math.min(12,count(ctx.maxCandidatesPerAttempt??options.maxCandidatesPerAttempt??3)||1)),retryDelay=Math.max(.3,Number(ctx.retrySeconds??options.retrySeconds)||2);
 while(tries<candidates.length&&attempted<limit){
 const k=(s.cursor+tries)%candidates.length,z=candidates[k],key=z.m.id+':'+z.from+':'+z.to,blocked=s.blocked[key];tries++;if(blocked&&now<blocked.retryAt)continue;attempted++;
 const P=g.OrbitRobotUpgrade.plan(z.m,z.from,z.to,{records,sources:ctx.sources,source:ctx.source,availableRobots:ready,cargoReady:true,incoming:ctx.incoming,routes:ctx.routes,extraObstacles:ctx.extraObstacles,precise:ctx.precise===true,levelOf:m=>levelOf(m.id),allowDetachedCrew:ctx.allowDetachedCrew===true||options.allowDetachedCrew===true});
 if(!P.safe){reason=P.reason;s.blocked[key]={reason,retryAt:now+Math.max(2,Number(ctx.blockedRetrySeconds)||12)};continue;}
 const a={id:'upgrade-work-'+(++s.serial),moduleId:z.m.id,from:z.from,to:z.to,start:now,duration:P.total/(Math.max(.1,Number(ctx.workRate??options.workRate)||1)),partIndex:0,stage:'waiting',robotIds:[],planRobotIds:P.workerIds.slice(),sourceIds:P.sourceIds.slice(),materialReserved:false,kitOrdinal:s.kitsUsed+1,pausedAt:null,plan:g.OrbitRobotUpgrade.encode(P)};
 if(!reserveSortie(a,P,now,ctx,true)){reason=status;s.blocked[key]={reason,retryAt:now+retryDelay};continue;}
 s.kitsUsed++;a.materialReserved=true;s.active=a;activePlan=P;delete s.blocked[key];s.cursor=(k+1)%candidates.length;s.nextAttemptAt=now;return true;
 }
 s.cursor=(s.cursor+Math.max(1,tries))%candidates.length;s.nextAttemptAt=now+retryDelay;
 const keys=Object.keys(s.blocked);if(keys.length>384)for(const key of keys.sort((a,b)=>s.blocked[a].retryAt-s.blocked[b].retryAt).slice(0,keys.length-256))delete s.blocked[key];status=reason;return false;
 }
 function frameFor(a,P,now){if(!a||!P)return null;if(a.stage!=='flying')return {meshes:g.OrbitRobotUpgrade.settled(P,a.partIndex),robots:[],phase:'waiting-home-recharge'};const p=clamp(((a.pausedAt??now)-a.sortieStart)/a.sortieDuration);return g.OrbitRobotUpgrade.partSample(P,a.partIndex,p);}
 function advance(time,ctx={}){
 const records=arr(ctx.records||ctx.installed||[]).filter(x=>x&&validId(x.id)),now=Math.max(0,Number.isFinite(time)?time:s.lastTime),completed=[],interrupted=[],sortieCompleted=[];
 let changed=initialize(ctx,records,now);
 if(now<s.lastTime-EPS){status='clock-rewind';return result(frameFor(s.active,s.active?restore(records):null,s.lastTime),completed,interrupted,sortieCompleted,changed);}
 s.lastTime=now;
 if(s.active){
 const a=s.active,P=restore(records);
 if(!P||!P.parts[a.partIndex]){status='waiting-target-or-plan';return result(null,completed,interrupted,sortieCompleted,changed);}
 if(a.stage==='waiting'){
 if(ctx.allowNewSortie===false){status='waiting-bay-deployment';return result(frameFor(a,P,now),completed,interrupted,sortieCompleted,changed);}
 if(ctx.paused||ctx.routeBlocked===true){status='paused';return result(frameFor(a,P,now),completed,interrupted,sortieCompleted,changed);}
 if(now>=s.nextAttemptAt){
 const blocked=typeof ctx.routeBlocked==='function'&&ctx.routeBlocked({task:a,plan:P,corridors:partCorridors(P,a.partIndex)});
 if(blocked){status='waiting-clear-route';s.nextAttemptAt=now+1;}
 else if(reserveSortie(a,P,now,ctx,false)){changed=true;}
 else{s.nextAttemptAt=now+.5;}
 }
 return result(frameFor(a,P,now),completed,interrupted,sortieCompleted,changed);
 }
 const finished=a.pausedAt==null&&now>=a.sortieStart+a.sortieDuration-EPS,blocked=!finished&&(typeof ctx.routeBlocked==='function'?!!ctx.routeBlocked({task:a,plan:P,corridors:partCorridors(P,a.partIndex)}):ctx.routeBlocked===true),paused=!finished&&(ctx.paused===true||blocked);
 if(paused&&a.pausedAt==null){a.pausedAt=now;changed=true;}
 if(!paused&&a.pausedAt!=null){a.sortieStart+=Math.max(0,now-a.pausedAt);a.pausedAt=null;changed=true;}
 const p=clamp(((a.pausedAt??now)-a.sortieStart)/a.sortieDuration);
 if(p>=1-EPS&&!paused){
 if(!release(ctx,a,P,'home-return',true)){status='waiting-home-release';return result(g.OrbitRobotUpgrade.partSample(P,a.partIndex,1),completed,interrupted,sortieCompleted,changed);}
 const doneAt=a.sortieStart+a.sortieDuration;sortieCompleted.push({id:a.sortieId,eventId:a.id,moduleId:a.moduleId,partIndex:a.partIndex,part:P.parts[a.partIndex].group.name,returnedAt:doneAt,robotIds:a.robotIds.slice(),usage:P.parts[a.partIndex].home?.usage||{}});
 a.partIndex++;a.robotIds=[];a.token=null;changed=true;s.nextAttemptAt=now;
 if(a.partIndex>=P.parts.length){s.levels[a.moduleId]=a.to;const done={id:a.id,moduleId:a.moduleId,from:a.from,to:a.to,completedAt:doneAt,kitOrdinal:a.kitOrdinal};completed.push(done);s.completed.push(done);s.completed=s.completed.slice(-256);s.active=null;activePlan=null;status='completed';}
 else{a.stage='waiting';a.sortieStart=null;a.sortieDuration=null;a.sortieId=null;a.pausedAt=null;status='waiting-home-recharge';return result(frameFor(a,P,now),completed,interrupted,sortieCompleted,changed);}
 }else{status=blocked?'waiting-clear-route':paused?'paused':'working';return result(frameFor(a,P,now),completed,interrupted,sortieCompleted,changed);}
 }
 if(!s.active&&!ctx.paused&&ctx.routeBlocked!==true&&!completed.length&&!sortieCompleted.length&&ctx.enabled!==false){const started=schedule(now,ctx,records);changed=changed||started;}
 return result(frameFor(s.active,activePlan,now),completed,interrupted,sortieCompleted,changed);
 }
 function result(frame,completed,interrupted,sortieCompleted,changed){
 const a=s.active,P=activePlan,part=P?.parts[a?.partIndex],p=a&&part?(part.begin+(a.stage==='flying'?clamp(((a.pausedAt??s.lastTime)-a.sortieStart)/a.sortieDuration)*part.duration:0))/P.total:0;
 return {meshes:frame?.meshes||[],robots:frame?.robots||[],active:a?{id:a.id,moduleId:a.moduleId,from:a.from,to:a.to,start:a.start,duration:a.duration,progress:p,phase:frame?.phase||status,sourceIds:a.sourceIds.slice(),partIndex:a.partIndex,partCount:P?.parts.length||0,sortieId:a.sortieId,sortieStart:a.sortieStart,sortieDuration:a.sortieDuration,stage:a.stage}:null,completed,sortieCompleted,levelDelta:completed.map(x=>({id:x.moduleId,level:x.to})),interrupted,levels:{...s.levels},kitsUsed:s.kitsUsed,kitsUsedNew:s.kitsUsed-s.baselineKitsUsed,changed,reservedRobotIds:a?.stage==='flying'?a.robotIds.slice():[],reservedCorridors:P&&a?.stage==='flying'?partCorridors(P,a.partIndex):[],status};
 }
 return {advance,levelOf,snapshot,hasActive:()=>!!s.active};
}
g.OrbitUpgradeWork={create};
})(typeof window!=='undefined'?window:globalThis);