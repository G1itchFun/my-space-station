(function(global){
'use strict';
const modes=['off','low','normal','high'],speeds=[1,2,4],legacySpeeds=[.25,.5],eventsAllowed=['dock','fault','repair','upgrade','celebrate','idle'],base='http://127.0.0.1:37641',DEFAULT=0x4f524249,START=14;
const priorFrequencies={off:[Infinity,Infinity],low:[8000,2000],normal:[2000,500],high:[500,125]},frequencies={off:[Infinity,Infinity],low:[4000,60],normal:[1200,15],high:[400,6]};
const modeValid=m=>modes.includes(m);
function cleanHistory(value){
 if(!Array.isArray(value)||value.length>1024)return [];
 const a=[];let last=-1,mode='normal';
 for(const r of value){
  if(!Array.isArray(r)||r.length!==2||!Number.isSafeInteger(r[0])||r[0]<0||r[0]<=last||!modeValid(r[1]))return [];
  last=r[0];if(r[1]!==mode){a.push([last,r[1]]);mode=r[1]}
 }
 return a
}
function legacyEvents({history,seed=DEFAULT,initial=START,rateSwitch=0}={}){
 rateSwitch=Number.isSafeInteger(rateSwitch)&&rateSwitch>=0?rateSwitch:0;
 let changes=cleanHistory(history),records=[],next=Math.max(START,Math.floor(initial)||START),lost=0;
 initial=next;seed=seed>>>0;
 const random=(cycle,salt=0)=>global.OrbitEvents.hash((seed^(salt>>>0))>>>0,cycle);
 function modeAt(cycle){
  let lo=0,hi=changes.length-1,result='normal';
  while(lo<=hi){const m=(lo+hi)>>1;if(changes[m][0]<=cycle){result=changes[m][1];lo=m+1}else hi=m-1}return result
 }
 function ensure(t){while(next<=t){
  const start=next,[impact,fault]=(start<rateSwitch?priorFrequencies:frequencies)[modeAt(start)];
  const kind=impact!==Infinity&&random(start,0x93a5f12d)%impact===0?'impact':fault!==Infinity&&random(start,0x731bc4a9)%fault===0?'fault':null;
  if(kind){const length=kind==='impact'?3:1;records.push({start,length,kind,lostBefore:lost,targetSeed:random(start,0xb725903d)});lost+=length;next+=length}else next++;
 }}
 function at(timeCycle){
  if(!Number.isFinite(timeCycle)||timeCycle<0)throw Error('Invalid time cycle');
  const t=Math.floor(timeCycle),fraction=timeCycle-t;ensure(t);
  let lo=0,hi=records.length-1,i=-1;while(lo<=hi){const m=(lo+hi)>>1;if(records[m].start<=t){i=m;lo=m+1}else hi=m-1}
  const ev=i>=0?records[i]:null,active=!!ev&&t<ev.start+ev.length;
  const spent=ev?ev.lostBefore+Math.max(0,Math.min(ev.length,t-ev.start)):0;
  const phaseIndex=active?t-ev.start:-1,kind=active?ev.kind:null,phase=active?(kind==='impact'?['damage','depart','replace'][phaseIndex]:'repair'):null;
  return {active,kind,phase,start:active?ev.start:null,buildCycle:t-spent,buildProgress:active?0:fraction,phaseIndex,phaseProgress:active?fraction:0,targetSeed:active?ev.targetSeed:null,length:active?ev.length:0,timeCycle:t}
 }
 function setMode(mode,timeCycle){
  if(!modeValid(mode)||!Number.isFinite(timeCycle)||timeCycle<0)return false;
  const from=Math.floor(timeCycle)+1,old=modeAt(from),future=changes.some(r=>r[0]>from);
  if(old===mode&&!future)return false;
  const revised=changes.filter(r=>r[0]<from);if(modeAt(from-1)!==mode)revised.push([from,mode]);
  if(revised.length>1024)return false;
  changes=revised;
  if(from<next){records=[];next=initial;lost=0}
  return true
 }
 return {at,hash:random,modeAt,setMode,get history(){return changes.map(r=>r.slice())},seed,initial,rateSwitch}
}
function makeEvents(options={}){return global.OrbitEventCheckpoint?.make?global.OrbitEventCheckpoint.make(options):legacyEvents(options)}
function localContext(){
 const l=global.location;if(!l)return false;
 if(l.protocol==='file:')return true;
 if(['http:','https:'].includes(l.protocol)&&(['localhost','127.0.0.1'].includes(l.hostname)||/^[0-9a-f]{1,63}\.localhost$/i.test(l.hostname)))return true;
 return (l.protocol==='about:'||l.protocol==='blob:')&&l.origin==='null'
}
function validCommand(c){return c&&typeof c==='object'&&!Array.isArray(c)&&Number.isSafeInteger(c.seq)&&c.seq>=0&&(speeds.includes(c.speed)||legacySpeeds.includes(c.speed))&&typeof c.paused==='boolean'&&modeValid(c.eventMode)}
const telemetryNumbers=['fuel','fuelCapacity','generation','load','bufferCapacity','cargoDelivered','kitsUsed','installed'],telemetryStates=['normal','fault','impact','depart','replace'];
function telemetryForm(snapshot){
 if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))return null;
 const keys=Object.keys(snapshot);
 if(keys.length!==telemetryNumbers.length+1||keys.some(k=>k!=='status'&&!telemetryNumbers.includes(k))||!telemetryStates.includes(snapshot.status))return null;
 for(const k of telemetryNumbers){
  const v=snapshot[k],integer=k==='kitsUsed'||k==='installed';
  if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1e9||(integer&&!Number.isSafeInteger(v)))return null
 }
 if(snapshot.fuel>snapshot.fuelCapacity+.001||snapshot.kitsUsed>snapshot.cargoDelivered+.001||snapshot.installed>100000)return null;
 const body=telemetryNumbers.map(k=>k+'='+((k==='kitsUsed'||k==='installed')?String(snapshot[k]):snapshot[k].toFixed(3))).join('&')+'&status='+snapshot.status;
 return body.length<=256?body:null
}
function open(opts={}){
 const save=opts.save||null,step=Number(opts.step)||20,time=typeof opts.elapsed==='function'?opts.elapsed:()=>save?save.elapsed():0;
 const rateSwitch=save?(save.eventRateSwitch??(Math.floor(Math.max(0,time())/step)+1)):0;
 if(save?.setEventRateSwitch&&save.eventRateSwitch===null)save.setEventRateSwitch(rateSwitch);
 let eventStorage=null;if(save){try{eventStorage=opts.eventStorage===undefined?global.localStorage:opts.eventStorage}catch{}}
 const events=makeEvents({history:save?.eventModes||opts.history,rateSwitch,storage:eventStorage,storageKey:opts.eventStorageKey||'orbital-workshop-events-checkpoint-v120',autoCheckpoint:!!eventStorage}),fetcher=typeof opts.fetch==='function'?opts.fetch:typeof global.fetch==='function'?global.fetch.bind(global):null,allowed=localContext()&&!!fetcher,manual=opts.manual===true;
 const pauseRate=save?.rate??1;
 const reset=opts.reset&&typeof opts.reset.getRunId==='function'&&typeof opts.reset.onRequest==='function'?opts.reset:null;
 const resetToken=v=>typeof v==='string'&&/^[0-9a-f]{32}$/.test(v),resetRun=v=>v==='legacy'||resetToken(v);
 let resetClient=null,resetHandled=null;
 function resetNonce(){try{const raw=new Uint8Array(16);global.crypto.getRandomValues(raw);return Array.from(raw,b=>b.toString(16).padStart(2,'0')).join('')}catch{return null}}
 if(reset)resetClient=resetNonce();

 let active=false,connected=false,suspended=false,progressProtocol=0,generation=0,timer=null,busy=false,telemetryBusy=false,lastTelemetry=-Infinity,failures=0,last=null,command={seq:0,speed:speeds.includes(pauseRate)?pauseRate:1,paused:pauseRate===0,eventMode:events.modeAt(Math.floor(Math.max(0,time())/step)+1)};
 const schedule=()=>{if(!active||suspended||manual||timer!==null||!global.setTimeout)return;timer=global.setTimeout(()=>{timer=null;void poll()},Math.min(8000,1000*2**Math.min(3,failures)))};
 function applyMode(mode){if(events.setMode(mode,Math.max(0,time())/step)){if(save?.setEventModes)save.setEventModes(events.history);events.checkpoint?.();return true}return false}
 function apply(c){
  if(!validCommand(c))return false;if(legacySpeeds.includes(c.speed))c={...c,speed:1};
  if(last&&last.seq===c.seq&&last.speed===c.speed&&last.paused===c.paused&&last.eventMode===c.eventMode)return true;
  const desired=c.paused?0:c.speed;
  if(save?.setRate&&(save.rate!==desired||!save.controlled))save.setRate(desired,true);
  applyMode(c.eventMode);
  command={seq:c.seq,speed:c.speed,paused:c.paused,eventMode:c.eventMode};
  last=command;
  if(typeof opts.onCommand==='function')opts.onCommand({...command});
  return true
 }
 function restoreNormal(){
  if(save?.setRate&&(save.rate!==1||save.controlled))save.setRate(1,false);
  applyMode('normal');command={seq:0,speed:1,paused:false,eventMode:'normal'};last=null;
  if(typeof opts.onCommand==='function')opts.onCommand({...command})
 }
 function setEnabled(on){
  on=on===true&&allowed;if(on===active)return active;
  active=on;generation++;connected=false;progressProtocol=0;failures=0;last=null;lastTelemetry=-Infinity;
  if(timer!==null){global.clearTimeout?.(timer);timer=null}
  if(active){if(!suspended&&!manual&&!busy)void poll()}else restoreNormal();
  return active
 }
 async function request(path,opt={}){
  const controller=typeof global.AbortController==='function'?new global.AbortController():null;
  const timeout=controller&&global.setTimeout?global.setTimeout(()=>controller.abort(),1500):null;
  try{
   const r=await fetcher(base+path,{credentials:'omit',cache:'no-store',redirect:'error',mode:'cors',...(controller?{signal:controller.signal}:{}),...opt});
   if(!['/command','/reset-sync'].includes(path)||!r.ok)return {status:r.status,ok:r.ok};
   const size=Number(r.headers?.get?.('Content-Length')||0);if(size>512)throw Error('Local command too large');
   let data='';
   if(r.body?.getReader&&typeof global.TextDecoder==='function'){
    const reader=r.body.getReader(),decoder=new global.TextDecoder();let length=0;
    try{while(true){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>512){void reader.cancel();throw Error('Local command too large')}data+=decoder.decode(value,{stream:true})}data+=decoder.decode()}
    finally{reader.releaseLock()}
   }else data=await r.text();
   if(data.length>512)throw Error('Local command too large');return {status:r.status,ok:r.ok,data}
  }
  finally{if(timeout!==null)global.clearTimeout?.(timeout)}
 }
 async function syncReset(g){
  if(!reset||!resetClient||!active||suspended||g!==generation)return;
  let runId;try{runId=reset.getRunId()}catch{return}if(!resetRun(runId))return;
  const bind='clientId='+resetClient+'&runId='+runId;
  const sync=async(body)=>{const challenge=resetNonce();if(!challenge)return null;const r=await request('/reset-sync',{method:'POST',headers:{'Content-Type':'text/plain'},body:body+'&challenge='+challenge});if(!r.ok)return null;const data=JSON.parse(r.data);if(!data||typeof data!=='object'||Array.isArray(data)||data.challenge!==challenge)return null;return data};
  const matching=(a,id)=>a&&Object.keys(a).length===5&&a.confirmed===true&&resetToken(a.requestId)&&(!id||a.requestId===id)&&a.expectedRunId===runId&&a.clientId===resetClient&&resetToken(a.challenge);
  let answer;try{answer=await sync(bind+'&phase=offer')}catch{return}
  if(!active||suspended||g!==generation||!matching(answer)||resetHandled===answer.requestId)return;
  resetHandled=answer.requestId;
  let result,proof=null,verified=false;
  const verifyPending=async()=>{
   if(verified||!active||suspended||g!==generation||reset.getRunId()!==runId)return false;
   try{const a=await sync(bind+'&phase=verify&requestId='+answer.requestId);if(!active||suspended||g!==generation||reset.getRunId()!==runId||!matching(a,answer.requestId)||a.challenge===answer.challenge)return false;proof=a.challenge;verified=true;return true}catch{return false}
  };
  try{result=await reset.onRequest(Object.freeze({requestId:answer.requestId,expectedRunId:runId,clientId:resetClient}),verifyPending)}catch{}
  const applied=verified&&result?.result==='applied'&&resetRun(result.runId)&&result.runId!==runId;
  const receipt={result:applied?'applied':'rejected',runId:applied?result.runId:runId,requestId:answer.requestId};
  try{
   await sync('clientId='+resetClient+'&runId='+receipt.runId+'&phase=receipt&requestId='+receipt.requestId+'&result='+receipt.result+(applied?'&proof='+proof:''));
  }catch{}
  finally{if(applied)try{reset.afterAck?.(receipt)}catch{}}
 }
 async function poll(){
  if(!active||suspended||busy)return false;busy=true;const g=generation;
  try{
   const res=await request('/command',{method:'GET'});
   if(!active||g!==generation)return false;
   if(!res.ok)throw Error('Local command unavailable');
   const raw=res.data;
   const c=JSON.parse(raw);if(!validCommand(c))throw Error('Invalid local command');
   if(!active||g!==generation)return false;
   apply(c);progressProtocol=c.progressProtocol===1?1:0;connected=true;failures=0;await syncReset(g);return true
  }catch{if(g===generation){connected=false;progressProtocol=0;failures++}return false}
  finally{busy=false;schedule()}
 }
 async function notify(event){
  if(!active||suspended||!connected||!eventsAllowed.includes(event))return false;
  try{const response=await request('/event',{method:'POST',headers:{'Content-Type':'text/plain'},body:event});return response.status===204}catch{return false}
 }
 async function telemetry(snapshot){
  if(!active||!connected||suspended||telemetryBusy)return false;
  let body=telemetryForm(snapshot),path='/telemetry';if(body===null)return false;
  if(progressProtocol===1&&save){let elapsed;try{elapsed=Math.floor(typeof opts.displayElapsed==='function'?opts.displayElapsed():save.elapsed())}catch{}if(Number.isSafeInteger(elapsed)&&elapsed>=0){const extended=body+'&elapsedSeconds='+String(elapsed);if(extended.length<=288){body=extended;path='/telemetry/v2';}}}
  const now=global.performance?.now?.()??Date.now();
  if(now-lastTelemetry<1000&&now>=lastTelemetry)return false;
  lastTelemetry=now;telemetryBusy=true;const g=generation;
  try{const response=await request(path,{method:'POST',headers:{'Content-Type':'text/plain'},body});return active&&g===generation&&response.status===204}catch{return false}
  finally{telemetryBusy=false}
 }
 if(opts.enabled===true&&allowed)setEnabled(true);
 else if(save?.controlled||events.history.length)restoreNormal();
 if(eventStorage&&typeof global.addEventListener==='function'){global.addEventListener('pagehide',()=>events.checkpoint?.());global.addEventListener('beforeunload',()=>events.checkpoint?.());}
 return {events,poll,notify,telemetry,setEnabled,prewarmEvents:(cycle,settings)=>events.prewarm?.(cycle,settings)??Promise.resolve(true),suspend(on){on=on===true;if(suspended===on)return;suspended=on;generation++;if(timer!==null){global.clearTimeout?.(timer);timer=null}if(suspended){connected=false;progressProtocol=0;events.checkpoint?.();}else if(active&&!manual&&!busy){void poll();}},get suspended(){return suspended},get enabled(){return active},get connected(){return connected},get progressProtocol(){return progressProtocol},get available(){return allowed},get command(){return {...command}},close(){setEnabled(false)}}
}
global.OrbitBridge={open,makeEvents,validCommand,telemetryForm};
})(window);