(function(g){
'use strict';
const VERSION=2,PERIOD=360,MIN=180,OLD_PERIOD=30240,OLD_MIN=720,MAX_AFFECTED=9,MAX_TASKS=36,MAX_RUNNING=3,MAX_SAVE=16384,PHASES=['warning','impact','assessment','awaitingSupply','repair','cleanup','complete'],FORBIDDEN=new Set(['core','verticalHub','dock','robotBay','serviceBay','solar','power','fuel','storage']);
const safe=x=>Number.isSafeInteger(x)&&x>=0,num=x=>typeof x==='number'&&Number.isFinite(x),copy=x=>JSON.parse(JSON.stringify(x)),validId=x=>safe(x),clamp=x=>Math.max(0,Math.min(1,x)),pos=m=>[m.x,m.y||0,m.z],hash=(seed,slot,salt=0)=>{let x=(seed^Math.imul(slot>>>0,0x9e3779b9)^Math.imul(Math.floor(slot/4294967296),0x85ebca6b)^salt)>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0};
function checksum(s){let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return(n>>>0).toString(16).padStart(8,'0')}
function create(opts={}){
 const period=safe(opts.period)&&opts.period>=128?opts.period:PERIOD,minimum=safe(opts.minimumCycle)?opts.minimumCycle:MIN,seed=(opts.seed??0x53455633)>>>0,initial=safe(opts.initialCycle)?opts.initialCycle:0,windowCycles=safe(opts.recentWindow)&&opts.recentWindow>=1?Math.min(opts.recentWindow,period/4):72,rebuildEvery=safe(opts.rebuildEvery)&&opts.rebuildEvery>=2?opts.rebuildEvery:12,key=opts.storageKey||'orbital-workshop-severe-v1',storage=opts.storage;
 let clock=initial,cursor=-1,incident=null,lastCompleted=null,skipped=0,revision=0,durable=false,error=null,context=null,epoch=0,slotBase=0,legacySchedule=false,migrationPending=false;
 function scheduleDue(slot,p,m,e=0,b=0){return e+m+(slot-b)*p+Math.floor(p/4)+hash(seed,slot,0x174c9)%Math.floor(p/2)}
 function scheduleLatest(t,p,m,e=0,b=0){let i=Math.floor((t-e-m)/p)+b;if(i<b)return b-1;if(scheduleDue(i,p,m,e,b)>t)i--;return i}
 function due(slot){if(!safe(slot))throw Error('Invalid accident slot');return slot<slotBase&&legacySchedule?scheduleDue(slot,OLD_PERIOD,OLD_MIN):scheduleDue(slot,period,minimum,epoch,slotBase)}
 function latest(t){return scheduleLatest(t,period,minimum,epoch,slotBase)}
 cursor=latest(initial);
 function cleanContext(c){if(!c||!Array.isArray(c.records)||!c.resources)return null;const r=c.resources;if(!['cargoKits','fuel','fuelReserve','generation','load','powerReserve','availableRobots'].every(k=>num(r[k])&&r[k]>=0)||!safe(r.cargoKits)||!safe(r.availableRobots))return null;
  const records=c.records.filter(m=>m&&validId(m.id)&&typeof m.type==='string'&&num(m.x)&&num(m.z)&&num(m.y??0)&&['x','y','z'].includes(m.axis||'x')&&[-1,1].includes(m.direction??1)),ids=new Set(records.map(m=>m.id));if(ids.size!==records.length||records.length>2048)return null;
  return {records,resources:{...r},protectedIds:new Set(c.protectedIds||[]),busyIds:new Set(c.busyIds||[]),allowReplacement:c.allowReplacement===true}
 }
 function select(slot,c){const all=c.records,children=new Map(),eligible=new Map(),edges=new Map();
  for(const m of all){if(validId(m.parent)){if(!children.has(m.parent))children.set(m.parent,[]);children.get(m.parent).push(m.id)}if(m.parent!==null&&m.id!==0&&!c.protectedIds.has(m.id)&&!c.busyIds.has(m.id)&&!['core','robotBay','serviceBay','verticalHub'].includes(m.type))eligible.set(m.id,m)}
  for(const m of eligible.values())edges.set(m.id,new Set());
  const connect=(a,b)=>{if(a!==b&&edges.has(a)&&edges.has(b)){edges.get(a).add(b);edges.get(b).add(a)}};
  const cell=new Map(),cellKey=p=>p.map(x=>Math.round(x/3.2)).join(',');for(const m of eligible.values()){cell.set(cellKey(pos(m)),m.id);if(validId(m.parent))connect(m.id,m.parent)}
  for(const m of eligible.values()){const p=pos(m);for(let k=0;k<3;k++)for(const s of [-1,1]){const q=p.map((v,i)=>v+(i===k?s*3.2:0)),id=cell.get(cellKey(q));if(id!==undefined&&Math.hypot(...pos(eligible.get(id)).map((v,i)=>v-p[i]))<=3.25)connect(m.id,id)}}
  const order=[...eligible.keys()].sort((a,b)=>hash(seed,slot,a)-hash(seed,slot,b)||a-b),target=5+hash(seed,slot,0x23fb)%5;let selected=[];
  for(const root of order){const seen=new Set([root]),queue=[root];while(queue.length<target){const candidates=[...new Set(queue.flatMap(id=>[...edges.get(id)]))].filter(id=>!seen.has(id)).sort((a,b)=>hash(seed,slot,a^0x1317)-hash(seed,slot,b^0x1317)||a-b);if(!candidates.length)break;seen.add(candidates[0]);queue.push(candidates[0])}if(queue.length>=5){selected=queue;break}}
  if(selected.length<5)return null;
  let replaceId=null;if(c.allowReplacement&&hash(seed,slot,0x77d9)%rebuildEvery===0){const terminals=selected.filter(id=>!children.get(id)?.length&&!FORBIDDEN.has(eligible.get(id).type));for(const id of terminals)if(typeof opts.canReplace==='function'&&opts.canReplace(copy(eligible.get(id)),c.records.map(copy))===true){replaceId=id;break}}
  const affected=selected.map(id=>{const m=eligible.get(id),damageSeed=hash(seed,slot,id^0x14673),replacement=id===replaceId;return {id,moduleType:m.type,position:pos(m),axis:m.axis||'x',direction:m.direction??1,level:m.level||1,severity:replacement?'replacing':damageSeed%4===0?'critical':'damaged',repairKits:replacement?4:damageSeed%4===0?2:1,damageSeed,repairState:'waiting'}});
  const id='severe-'+slot,fragments=[],tasks=[];for(const a of affected){const n=2+(a.damageSeed%2);for(let j=0;j<n;j++)fragments.push({id:id+'-f'+a.id+'-'+j,moduleId:a.id,seed:hash(seed,slot,a.damageSeed^j),state:'drifting'});tasks.push({id:id+'-r'+a.id,kind:a.severity==='replacing'?'replace':'repair',moduleId:a.id,kits:a.repairKits,state:'waiting'});tasks.push({id:id+'-c'+a.id,kind:'cleanup',moduleId:a.id,kits:0,state:'waiting'})}
  const prepared=opts.prepareVisual?.(copy(affected),copy(fragments),c.records.map(copy),id);if(prepared){for(const a of affected){const p=prepared.anchors?.[a.id];if(p)a.anchor=copy(p);}for(const f of fragments)if(Object.prototype.hasOwnProperty.call(prepared.routes||{},f.id)){f.driftRoute=copy(prepared.routes[f.id]);f.routeExamined=true;}}return{id,slot,startCycle:due(slot),phase:'warning',phaseStart:due(slot),affected,fragments,tasks}
 }
 function snapshot(){const body=JSON.stringify({schema:VERSION,seed,period,minimum,rebuildEvery,windowCycles,epoch,slotBase,legacySchedule,clock,cursor,skipped,revision,incident,lastCompleted});return JSON.stringify({body,checksum:checksum(body)})}
 function persist(){if(error)return false;revision++;if(!storage){durable=opts.volatile===true;return durable}try{const raw=snapshot();storage.setItem(key,raw);durable=storage.getItem(key)===raw;return durable}catch{durable=false;return false}}
 function restore(raw){if(typeof raw!=='string'||raw.length>MAX_SAVE)return false;let x;try{const o=JSON.parse(raw);if(typeof o.body!=='string'||checksum(o.body)!==o.checksum)return false;x=JSON.parse(o.body)}catch{return false}
  const old=x.schema===1,convert=old&&x.period===OLD_PERIOD&&x.minimum===OLD_MIN&&period===PERIOD&&minimum===MIN,same=old&&x.period===period&&x.minimum===minimum;
  if((!old&&x.schema!==VERSION)||(!old&&(x.period!==period||x.minimum!==minimum))||old&&!convert&&!same||x.seed!==seed||x.rebuildEvery!==rebuildEvery||x.windowCycles!==windowCycles||!num(x.clock)||x.clock<0||x.clock>Number.MAX_SAFE_INTEGER||!Number.isSafeInteger(x.cursor)||x.cursor<-1||!safe(x.skipped)||!safe(x.revision))return false;
  const se=old?0:x.epoch,sb=old?0:x.slotBase,sl=old?false:x.legacySchedule;
  if(!safe(se)||!safe(sb)||typeof sl!=='boolean'||!sl&&(se!==0||sb!==0)||x.cursor<sb-1||x.cursor>scheduleLatest(x.clock,x.period,x.minimum,se,sb))return false;
  const savedDue=slot=>!old&&sl&&slot<sb?scheduleDue(slot,OLD_PERIOD,OLD_MIN):scheduleDue(slot,x.period,x.minimum,se,sb);
  const q=x.incident;if(q!==null){if(!q||!safe(q.slot)||q.slot>x.cursor||q.id!=='severe-'+q.slot||q.startCycle!==savedDue(q.slot)||!PHASES.includes(q.phase)||q.phase==='complete'||!safe(q.phaseStart)||q.phaseStart<q.startCycle||q.phaseStart>x.clock||!Array.isArray(q.affected)||q.affected.length<5||q.affected.length>MAX_AFFECTED||!Array.isArray(q.tasks)||q.tasks.length!==q.affected.length*2||q.tasks.length>MAX_TASKS||!Array.isArray(q.fragments)||q.fragments.length>MAX_AFFECTED*3)return false;
   const ids=new Set();let replacements=0;
   for(const a of q.affected){if(!validId(a.id)||a.id===0||ids.has(a.id)||typeof a.moduleType!=='string'||['core','robotBay','serviceBay','verticalHub'].includes(a.moduleType)||!Array.isArray(a.position)||a.position.length!==3||!a.position.every(num)||!['x','y','z'].includes(a.axis)||![-1,1].includes(a.direction)||!['damaged','critical','replacing'].includes(a.severity)||!['waiting','running','complete'].includes(a.repairState)||a.damageSeed!==hash(seed,q.slot,a.id^0x14673)||a.repairKits!==(a.severity==='replacing'?4:a.severity==='critical'?2:1))return false;if(a.severity==='replacing'&&(FORBIDDEN.has(a.moduleType)||++replacements>1))return false;if(a.anchor&&(!Array.isArray(a.anchor.centre)||a.anchor.centre.length!==3||!a.anchor.centre.every(num)||Math.hypot(...a.anchor.centre.map((x,i)=>x-a.position[i]))>12||!Array.isArray(a.anchor.normal)||a.anchor.normal.length!==3||a.anchor.normal.filter(x=>Math.abs(x)===1).length!==1||!a.anchor.normal.every(x=>x===0||Math.abs(x)===1)))return false;ids.add(a.id)}
   const names=new Set();for(const t of q.tasks){const a=q.affected.find(v=>v.id===t.moduleId);if(!a||names.has(t.id)||!['repair','replace','cleanup'].includes(t.kind)||t.id!==q.id+'-'+(t.kind==='cleanup'?'c':'r')+t.moduleId||!['waiting','running','complete'].includes(t.state)||t.kits!==(t.kind==='cleanup'?0:a.repairKits)||t.kind!=='cleanup'&&(t.kind==='replace')!==(a.severity==='replacing')||t.kind!=='cleanup'&&a.repairState!==t.state)return false;names.add(t.id)}
   if(q.tasks.filter(t=>t.state==='running').length>MAX_RUNNING)return false;
   const fids=new Set();for(const f of q.fragments){const a=q.affected.find(v=>v.id===f.moduleId);if(!a||fids.has(f.id)||!['drifting','collecting','cleared'].includes(f.state)||!Array.from({length:2+a.damageSeed%2},(_,j)=>q.id+'-f'+a.id+'-'+j).includes(f.id))return false;if(f.routeExamined!==undefined&&typeof f.routeExamined!=='boolean')return false;if(f.driftRoute!==undefined&&f.driftRoute!==null){const d=f.driftRoute;if(!['start','end','d'].every(k=>Array.isArray(d[k])&&d[k].length===3&&d[k].every(num))||Math.hypot(...d.end.map((x,i)=>x-d.start[i]))>6||Math.hypot(...d.start.map((x,i)=>x-a.position[i]))>12)return false;}fids.add(f.id);const task=q.tasks.find(t=>t.kind==='cleanup'&&t.moduleId===f.moduleId);if(f.state!==({waiting:'drifting',running:'collecting',complete:'cleared'}[task.state]))return false}
   if(q.fragments.length!==q.affected.reduce((n,a)=>n+2+a.damageSeed%2,0))return false
  }
  if(x.lastCompleted!==null&&(!x.lastCompleted||typeof x.lastCompleted.id!=='string'||!safe(x.lastCompleted.completedCycle)||x.lastCompleted.completedCycle>x.clock))return false;
  clock=x.clock;cursor=x.cursor;skipped=x.skipped;revision=x.revision;incident=q;lastCompleted=x.lastCompleted;epoch=convert?Math.ceil(Math.max(initial,x.clock)):se;slotBase=convert?x.cursor+1:sb;legacySchedule=convert||sl;migrationPending=old;durable=!migrationPending;return true
 }
 let hadSnapshot=false;if(opts.snapshot!==undefined){hadSnapshot=true;if(!restore(opts.snapshot))error='SAVE_REJECTED'}else if(storage)try{const raw=storage.getItem(key);if(raw){hadSnapshot=true;if(!restore(raw))error='SAVE_REJECTED'}}catch{}
 if(!hadSnapshot&&!error&&period===PERIOD&&minimum===MIN){epoch=initial;slotBase=Math.max(0,scheduleLatest(initial,OLD_PERIOD,OLD_MIN)+1);legacySchedule=initial>0;cursor=slotBase-1;migrationPending=true;}
 if(migrationPending&&persist())migrationPending=false;
 function transition(phase,at){incident.phase=phase;incident.phaseStart=at;persist()}
 function view(){if(!incident)return {active:false,incident:null,phase:null,phaseProgress:0,affectedIds:[],alarm:false,lastCompleted:copy(lastCompleted),clock,skipped,storageOK:durable,error};
  const q=copy(incident);for(const a of q.affected){a.repaired=a.repairState==='complete';a.status=a.repaired?(a.severity==='replacing'?'replaced':'repaired'):a.repairState}const total=q.tasks.length,complete=q.tasks.filter(t=>t.state==='complete').length,phaseProgress=q.phase==='warning'?clamp(clock-q.phaseStart):q.phase==='impact'?clamp(clock-q.phaseStart):q.phase==='assessment'?clamp((clock-q.phaseStart)/2):q.phase==='repair'?q.tasks.filter(t=>t.kind!=='cleanup'&&t.state==='complete').length/q.affected.length:q.phase==='cleanup'?q.tasks.filter(t=>t.kind==='cleanup'&&t.state==='complete').length/q.affected.length:0;
  return{active:true,incident:q,phase:q.phase,phaseProgress,affectedIds:q.affected.map(a=>a.id),alarm:q.phase!=='warning',progress:complete/total,lastCompleted:copy(lastCompleted),clock,skipped,storageOK:durable,error}
 }
 function ready(c,t){const r=c.resources,active=incident.tasks.filter(q=>q.state==='running').length;let held={};try{held=opts.reservationStatus?.(copy(t))||{}}catch{}if(active>=MAX_RUNNING||(!held.workerAssigned&&active>=r.availableRobots)||r.fuel<r.fuelReserve||r.generation-r.load<r.powerReserve||(!held.partsReserved&&r.cargoKits<t.kits))return false;if(c.busyIds.has(t.moduleId)||c.protectedIds.has(t.moduleId)||!c.records.some(m=>m.id===t.moduleId))return false;if(t.kind==='replace'){const m=c.records.find(m=>m.id===t.moduleId);if(!c.allowReplacement||FORBIDDEN.has(m.type)||c.records.some(n=>n.parent===m.id)||typeof opts.canReplace!=='function'||opts.canReplace(copy(m),c.records.map(copy))!==true)return false}return true}
 function advance(time,ctx){if(!num(time)||time<clock||time>Number.MAX_SAFE_INTEGER)throw Error('Invalid accident elapsed cycle');clock=time;context=cleanContext(ctx);if(error||!context)return view();if(migrationPending){if(!persist())return view();migrationPending=false;}
  const slot=latest(clock);if(!incident&&slot>cursor){const previous=cursor;cursor=slot;if(clock-due(slot)<=windowCycles){incident=select(slot,context);skipped+=Math.max(0,slot-previous-1)+(incident?0:1)}else skipped+=slot-previous;persist()}
  else if(incident&&slot>cursor){skipped+=slot-cursor;cursor=slot;persist()}
  if(!incident)return view();const elapsed=clock-incident.startCycle;
  if(incident.phase==='warning'&&elapsed>=1)transition('impact',incident.startCycle+1);
  if(incident.phase==='impact'&&elapsed>=2)transition('assessment',incident.startCycle+2);
  if(incident.phase==='assessment'&&elapsed>=4)transition('awaitingSupply',incident.startCycle+4);
  const repairs=incident.tasks.filter(t=>t.kind!=='cleanup'),cleanups=incident.tasks.filter(t=>t.kind==='cleanup');
  if(['awaitingSupply','repair'].includes(incident.phase)){
   if(repairs.every(t=>t.state==='complete'))transition('cleanup',Math.floor(clock));
   else if(repairs.some(t=>t.state==='running')&&incident.phase!=='repair')transition('repair',Math.floor(clock))
  }
  if(incident.phase==='cleanup'&&cleanups.every(t=>t.state==='complete')){lastCompleted={id:incident.id,completedCycle:Math.floor(clock),affectedIds:incident.affected.map(a=>a.id),replacementCount:incident.affected.filter(a=>a.severity==='replacing').length};incident=null;persist()}
  return view()
 }
 function claimNext(ctx=context,options={}){const c=ctx?.protectedIds instanceof Set?ctx:cleanContext(ctx);if(error||migrationPending||!incident||!c||!['awaitingSupply','repair','cleanup'].includes(incident.phase))return {ok:false,code:'NO_TASK'};
  if(!durable&&!persist())return {ok:false,code:'PERSIST_PENDING'};
  const skip=new Set(options.skipTaskIds||[]),mode=options.kind==='cleanup'?'cleanup':options.kind==='repair'?'repair':incident.phase==='cleanup'?'cleanup':'repair',task=incident.tasks.find(t=>t.state==='waiting'&&!skip.has(t.id)&&(mode==='cleanup'?t.kind==='cleanup':t.kind!=='cleanup')&&!(t.kind==='cleanup'&&incident.tasks.some(q=>q.moduleId===t.moduleId&&q.kind!=='cleanup'&&q.state==='running'))&&ready(c,t));if(!task)return {ok:false,code:'WAIT_RESOURCES'};
  if(typeof opts.acceptTask!=='function')return {ok:false,code:'HOST_NOT_ACCEPTED'};let receipt;try{receipt=opts.acceptTask(copy(task),copy(c.resources))}catch{return {ok:false,code:'HOST_NOT_ACCEPTED'}}if(!receipt||receipt.accepted!==true||receipt.taskId!==task.id||receipt.reservedKits!==task.kits)return {ok:false,code:'HOST_NOT_ACCEPTED'};
  task.state='running';const a=incident.affected.find(v=>v.id===task.moduleId);if(task.kind==='cleanup'){for(const f of incident.fragments.filter(v=>v.moduleId===task.moduleId))f.state='collecting'}else{a.repairState='running';if(incident.phase!=='repair'){incident.phase='repair';incident.phaseStart=Math.floor(clock)}}
  if(!persist())return{ok:false,code:'PERSIST_PENDING',acceptedInMemory:true,task:copy(task)};return {ok:true,task:copy(task)}
 }
 function completeTask(id,evidence){if(error||migrationPending||!incident)return {ok:false,code:'NO_TASK'};const t=incident.tasks.find(q=>q.id===id);if(!t)return {ok:false,code:'UNKNOWN_TASK'};if(t.state==='complete')return durable||persist()?{ok:true,duplicate:true}:{ok:false,code:'PERSIST_PENDING',acceptedInMemory:true};if(t.state!=='running'||typeof opts.verifyCompletion!=='function'||opts.verifyCompletion(copy(t),evidence)!==true)return {ok:false,code:'EVIDENCE'};
  t.state='complete';if(t.kind==='cleanup'){for(const f of incident.fragments.filter(v=>v.moduleId===t.moduleId))f.state='cleared'}else incident.affected.find(a=>a.id===t.moduleId).repairState='complete';
  if(!persist())return{ok:false,code:'PERSIST_PENDING',acceptedInMemory:true};return {ok:true}
 }
 return Object.freeze({advance,view,claimNext,completeTask,snapshot,checkpoint:persist,due,latest,get error(){return error}})
}
g.OrbitSevereAccident=Object.freeze({create,period:PERIOD,minimumCycle:MIN,maxDamage:MAX_AFFECTED});
})(typeof window!=='undefined'?window:globalThis);
