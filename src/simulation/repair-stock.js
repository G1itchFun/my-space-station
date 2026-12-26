(function(g){
'use strict';
const safe=n=>Number.isSafeInteger(n)&&n>=0,copy=x=>JSON.parse(JSON.stringify(x)),hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(16)},slotKits=i=>Math.floor(16*(6-i)/6)-Math.floor(16*(5-i)/6);
function create(opts={}){
 const key=opts.storageKey||'orbital-repair-stock-v1203',storage=opts.storage,volatile=opts.volatile===true;
 let data={schema:1,revision:0,highCycle:-1,slots:{},credits:[],receipts:{},used:0,delivered:0},blocked=false,durable=volatile;
 const encode=d=>{const body=JSON.stringify(d);return JSON.stringify({body,checksum:hash(body)});};
 function decode(raw){try{const o=JSON.parse(raw);if(hash(o.body)!==o.checksum)return null;const d=JSON.parse(o.body);if(d.schema!==1||!safe(d.revision)||!safe(d.used)||!safe(d.delivered)||d.used>d.delivered||!Number.isSafeInteger(d.highCycle)||!Array.isArray(d.credits)||!d.slots||!d.receipts||d.credits.some(c=>!safe(c.left)||!safe(c.slot)||c.slot>5||typeof c.id!=='string')||d.credits.reduce((s,c)=>s+c.left,0)!==d.delivered-d.used)return null;return d;}catch{return null;}}
 if(!volatile&&storage)try{const a=storage.getItem(key),b=storage.getItem(key+':backup'),q=[decode(a),decode(b)].filter(Boolean).sort((x,y)=>y.revision-x.revision)[0];if(q){data=q;durable=true;}else if(a||b)blocked=true;}catch{blocked=true;}
 function commit(next){if(blocked)return false;next.revision=data.revision+1;const raw=encode(next);if(!volatile){if(!storage)return false;try{storage.setItem(key+':backup',raw);if(storage.getItem(key+':backup')!==raw)return false;storage.setItem(key,raw);if(storage.getItem(key)!==raw)return false;}catch{return false;}}data=next;durable=true;return true;}
 function observe(service,slot,route,confirmed){if(blocked||!confirmed||service?.type!=='storage'||!safe(service.cycle)||!safe(slot)||slot>5||route?.safe!==true||route.type!=='storage'||route.slot!==slot||!Array.isArray(route.goal)||!route.goal.every(Number.isFinite))return false;
  const cycle=service.cycle;if(cycle<data.highCycle)return false;const next=copy(data);if(cycle>next.highCycle){next.highCycle=cycle;next.slots={};}if(next.slots[slot])return true;
  const amount=slotKits(slot),id='service:'+cycle+':slot:'+slot;next.slots[slot]=true;next.credits.push({id,slot,left:amount});next.delivered+=amount;return commit(next);
 }
 function get(id){return data.receipts[id]?copy(data.receipts[id]):null;}
 function prepare(task,module,input={}){if(blocked||!task||typeof task.id!=='string'||!safe(task.kits))return null;const previous=get(task.id);if(previous)return {receipt:previous,previous:true};const stock=data.delivered-data.used;if(task.kits>stock||task.kits>Math.max(0,Math.floor(Number(input.availableGlobalKits)||0)))return null;
  const ctx=input.ctx,records=input.records||ctx?.records||[],fleet=input.fleet,installed=records.filter(m=>m.type==='storage'&&m.id!==module?.id).sort((a,b)=>Math.hypot(a.x-module.x,a.y-module.y,a.z-module.z)-Math.hypot(b.x-module.x,b.y-module.y,b.z-module.z));
  const source=installed.find(m=>fleet?.workFace(m,ctx));if(!source)return null;const next=copy(data),lots=[];let need=task.kits,slot=0;for(const c of next.credits){if(!need)break;const n=Math.min(need,c.left);if(!n)continue;c.left-=n;need-=n;slot=c.slot;lots.push(c.id+':'+c.left+'+'+n);}if(need)return null;
  const receipt={taskId:task.id,reservedKits:task.kits,sourceId:lots.length?lots.join('/'):'inspection:'+task.id,delivered:true,sourceModuleId:source.id,slot};next.credits=next.credits.filter(c=>c.left>0);next.used+=task.kits;next.receipts[task.id]=receipt;return {next,receipt};
 }
 function preview(task,module,input={}){const q=prepare(task,module,input);return q?copy(q.receipt):null;}
 function reserve(task,module,input={}){const q=prepare(task,module,input);if(!q)return null;if(!q.previous&&!commit(q.next))return null;return copy(q.receipt);}
 return Object.freeze({observe,reserve,preview,get,state:()=>({used:data.used,delivered:data.delivered,available:data.delivered-data.used,durable,blocked,revision:data.revision}),get used(){return data.used;}});
}
g.OrbitRepairStock=Object.freeze({create,slotKits});
})(typeof window!=='undefined'?window:globalThis);
