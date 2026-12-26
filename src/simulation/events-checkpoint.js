(function(g){
'use strict';
const DEFAULT=0x4f524249,START=14,MAX_CYCLE=100000000,BLOCK=4096,BLOCK_CACHE=8,MAX_SAVED=64,MODES=['off','low','normal','high'],PRIOR={off:[Infinity,Infinity],low:[8000,2000],normal:[2000,500],high:[500,125]},FREQ={off:[Infinity,Infinity],low:[4000,60],normal:[1200,15],high:[400,6]};
const validMode=m=>MODES.includes(m),int=x=>Number.isSafeInteger(x),copy=a=>a.map(r=>r.slice());
function cleanHistory(value){if(!Array.isArray(value)||value.length>1024)return [];const a=[];let last=-1,mode='normal';for(const r of value){if(!Array.isArray(r)||r.length!==2||!int(r[0])||r[0]<0||r[0]<=last||!validMode(r[1]))return [];last=r[0];if(r[1]!==mode){a.push([last,r[1]]);mode=r[1]}}return a}
function checksum(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,'0')}
function make(opts={}){
 if(!g.OrbitEvents||typeof g.OrbitEvents.hash!=='function')throw Error('Legacy event hash required');
 let {history,seed=DEFAULT,initial=START,rateSwitch=0}=opts;
 rateSwitch=int(rateSwitch)&&rateSwitch>=0?rateSwitch:0;initial=Math.max(START,Math.floor(initial)||START);seed=seed>>>0;
 if(!int(initial)||initial>MAX_CYCLE+3)throw Error('Initial cycle out of supported range');
 let changes=cleanHistory(history),points=new Map(),keys=[],blocks=new Map(),scanned=0,restored=false,generation=0;
 const random=(cycle,salt=0)=>g.OrbitEvents.hash((seed^(salt>>>0))>>>0,cycle),origin=[0,initial,0,-1,0,0,0];
 function bound(arr,target,key=x=>x){let lo=0,hi=arr.length;while(lo<hi){const m=(lo+hi)>>1;if(key(arr[m])<=target)lo=m+1;else hi=m}return lo}
 function modeAt(cycle){const i=bound(changes,cycle,r=>r[0])-1;return i>=0?changes[i][1]:'normal'}
 function futureChange(cycle){return changes[bound(changes,cycle,r=>r[0])]?.[0]??Infinity}
 function kindAt(cycle){const f=(cycle<rateSwitch?PRIOR:FREQ)[modeAt(cycle)];return f[0]!==Infinity&&random(cycle,0x93a5f12d)%f[0]===0?2:f[1]!==Infinity&&random(cycle,0x731bc4a9)%f[1]===0?1:0}
 function point(cp){const i=cp[0];if(!points.has(i))keys.splice(bound(keys,i),0,i);points.set(i,cp)}
 point(origin);
 function event(cp){if(cp[4]===0)return null;return{start:cp[3],length:cp[4],kind:cp[5]===2?'impact':'fault',lostBefore:cp[2]-cp[4],targetSeed:cp[6]}}
 function block(i,cp,keep){let [,next,lost,lastStart,lastLength,lastKind,targetSeed]=cp;const end=(i+1)*BLOCK-1,events=keep?(event(cp)?[event(cp)]:[]):null;
  while(next<=end){
   if(modeAt(next)==='off'){next=Math.min(end+1,futureChange(next));continue}
   const start=next,kind=kindAt(start);scanned++;
   if(kind){const length=kind===2?3:1;lastStart=start;lastLength=length;lastKind=kind;targetSeed=random(start,0xb725903d);if(keep)events.push({start,length,kind:kind===2?'impact':'fault',lostBefore:lost,targetSeed});lost+=length;next+=length}else next++;
  }
  const outgoing=[i+1,next,lost,lastStart,lastLength,lastKind,targetSeed];point(outgoing);
  if(keep){blocks.delete(i);blocks.set(i,events);while(blocks.size>BLOCK_CACHE)blocks.delete(blocks.keys().next().value)}
  return outgoing
 }
 function ensure(i){let cp=points.get(i);if(cp)return cp;const start=keys[bound(keys,i)-1];cp=points.get(start);for(let j=start;j<i;j++)cp=block(j,cp,false);return cp}
 function at(timeCycle){
  if(!Number.isFinite(timeCycle)||timeCycle<0||Math.floor(timeCycle)>MAX_CYCLE)throw Error('Invalid or unsupported time cycle');
  const t=Math.floor(timeCycle),fraction=timeCycle-t,i=Math.floor(t/BLOCK);let records=blocks.get(i);
  if(!records){block(i,ensure(i),true);records=blocks.get(i)}else{blocks.delete(i);blocks.set(i,records)}
  const k=bound(records,t,e=>e.start)-1,ev=k>=0?records[k]:null,active=!!ev&&t<ev.start+ev.length,spent=ev?ev.lostBefore+Math.max(0,Math.min(ev.length,t-ev.start)):0;
  if(opts.autoCheckpoint===true&&keys.at(-1)!==savedFrontier)checkpoint();
  const phaseIndex=active?t-ev.start:-1,kind=active?ev.kind:null,phase=active?(kind==='impact'?['damage','depart','replace'][phaseIndex]:'repair'):null;
  return {active,kind,phase,start:active?ev.start:null,buildCycle:t-spent,buildProgress:active?0:fraction,phaseIndex,phaseProgress:active?fraction:0,targetSeed:active?ev.targetSeed:null,length:active?ev.length:0,timeCycle:t}
 }
 function setMode(mode,timeCycle){if(!validMode(mode)||!Number.isFinite(timeCycle)||timeCycle<0||Math.floor(timeCycle)>MAX_CYCLE)return false;
  const from=Math.floor(timeCycle)+1,old=modeAt(from),future=changes.some(r=>r[0]>from);if(old===mode&&!future)return false;
  const revised=changes.filter(r=>r[0]<from);if(modeAt(from-1)!==mode)revised.push([from,mode]);if(revised.length>1024)return false;
  changes=revised;generation++;savedFrontier=-1;const i=Math.floor(from/BLOCK);for(const k of blocks.keys())if(k>=i)blocks.delete(k);const cut=bound(keys,i);for(const k of keys.slice(cut))points.delete(k);keys.length=cut;return true
 }
 function snapshot(){const selected=new Set([0]);for(const k of keys.slice(-48))selected.add(k);for(let j=1;j<=15&&keys.length>1;j++)selected.add(keys[Math.floor(j*(keys.length-1)/16)]);const data={schema:1,block:BLOCK,seed,initial,rateSwitch,history:copy(changes),points:[...selected].sort((a,b)=>a-b).map(k=>points.get(k).slice())};const body=JSON.stringify(data);return JSON.stringify({body,checksum:checksum(body)})}
 function restore(raw){if(typeof raw!=='string'||raw.length>65536)return false;let data;try{const o=JSON.parse(raw);if(typeof o.body!=='string'||o.checksum!==checksum(o.body))return false;data=JSON.parse(o.body)}catch{return false}
  if(data.schema!==1||data.block!==BLOCK||data.seed!==seed||data.initial!==initial||data.rateSwitch!==rateSwitch||JSON.stringify(data.history)!==JSON.stringify(changes)||!Array.isArray(data.points)||data.points.length<1||data.points.length>MAX_SAVED)return false;
  let previous=null;
  for(const cp of data.points){if(!Array.isArray(cp)||cp.length!==7||!cp.every(int))return false;const [i,next,lost,start,length,kind,target]=cp,boundary=i*BLOCK;
   if(i<0||i>Math.floor(MAX_CYCLE/BLOCK)+1||previous&&i<=previous[0]||next<Math.max(initial,boundary)||next>Math.max(initial,boundary+2)||lost<0||lost>Math.max(0,next-initial)||previous&&lost<previous[2])return false;
   if(i===0&&JSON.stringify(cp)!==JSON.stringify(origin)||!previous&&i!==0)return false;
   if(length===0){if(start!==-1||kind!==0||target!==0||lost!==0)return false}
   else if(![1,3].includes(length)||kind!==(length===3?2:1)||start<initial||start>=boundary||start+length>next||lost<length||kindAt(start)!==kind||target!==random(start,0xb725903d))return false;
   if(previous&&start<previous[3])return false;previous=cp
  }
  generation++;points.clear();keys=[];blocks.clear();for(const cp of data.points)point(cp.slice());restored=true;return true
 }
 if(opts.checkpoint!==undefined)restore(opts.checkpoint);
 const storage=opts.storage,storageKey=typeof opts.storageKey==='string'&&opts.storageKey?opts.storageKey:null;let savedFrontier=-1;
 if(opts.checkpoint===undefined&&storage&&storageKey)try{restore(storage.getItem(storageKey))}catch{}
 if(restored)savedFrontier=keys.at(-1);
 function checkpoint(){if(!storage||!storageKey)return false;savedFrontier=keys.at(-1);try{const s=snapshot();storage.setItem(storageKey,s);return storage.getItem(storageKey)===s}catch{return false}}
 async function prewarm(timeCycle,settings={}){if(!Number.isFinite(timeCycle)||timeCycle<0||Math.floor(timeCycle)>MAX_CYCLE)return false;const i=Math.floor(timeCycle/BLOCK),id=generation,yieldEvery=int(settings.yieldEvery)?Math.max(1,Math.min(64,settings.yieldEvery)):16,yieldControl=typeof settings.yieldControl==='function'?settings.yieldControl:()=>typeof g.setTimeout==='function'?new Promise(resolve=>g.setTimeout(resolve,0)):Promise.resolve(),cancelled=()=>id!==generation||typeof settings.cancelled==='function'&&settings.cancelled()===true;let n=0;
  while(!points.has(i)){if(cancelled())return false;const start=keys[bound(keys,i)-1],cp=points.get(start);block(start,cp,false);if(++n%yieldEvery===0)await yieldControl()}
  return !cancelled()
 }
 return Object.freeze({at,hash:random,modeAt,setMode,snapshot,restore,checkpoint,prewarm,get history(){return copy(changes)},get stats(){return{checkpointCount:keys.length,cachedBlocks:blocks.size,cachedRecords:[...blocks.values()].reduce((n,a)=>n+a.length,0),scannedCandidates:scanned,restored}},seed,initial,rateSwitch,maxCycle:MAX_CYCLE})
}
g.OrbitEventCheckpoint=Object.freeze({make,maxCycle:MAX_CYCLE,blockSize:BLOCK});
})(typeof window!=='undefined'?window:globalThis);