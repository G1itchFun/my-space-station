'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const KEY='orbital-workshop-save',now0=1760000000000,day=86400000,src=fs.readFileSync(path.join(__dirname,'../src/simulation/save.js'),'utf8'),record=(e,r,at)=>JSON.stringify({schema:1,elapsed:e,step:20,stage:Math.floor(e/20),savedAt:at,revision:r,extra:{layoutProfile:'balanced'}}),rows=new Map([[KEY,record(840,30,now0-day*40)]]),local=new Map([[KEY,record(600,50,now0+day*40)]]);
function driver(){
 const database={objectStoreNames:{contains:()=>true},close(){},transaction(){
  let pending=0,scheduled=false,done=false;
  const t={objectStore(){return{get(k){return enqueue(()=>rows.get(k))},put(v,k){return enqueue(()=>{rows.set(k,v);return k})}}}};
  function finish(){if(scheduled||done)return;scheduled=true;setImmediate(()=>{scheduled=false;if(!pending&&!done){done=true;t.oncomplete?.()}})}
  function enqueue(f){const r={};pending++;setImmediate(()=>{r.result=f();r.onsuccess?.();pending--;finish()});return r}
  finish();return t
 }};
 return{open(){const r={result:database};setImmediate(()=>r.onsuccess?.());return r}};
}
async function boot(wall){let mono=0;const c={Date:{now:()=>wall},performance:{now:()=>mono},localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v)},indexedDB:driver(),setTimeout,clearTimeout,console};c.window=c;vm.createContext(c);vm.runInContext(src,c);const s=c.OrbitSave.open({step:20,initiallySuspended:true,shortcuts:false,lifecycle:false});await s.ready;await s.flush();s.setSuspended('startup',false);await s.flush();return{s,advance(ms){mono+=ms}}}
(async()=>{const a=await boot(now0+day*500);assert.equal(a.s.elapsed(),840);assert(a.s.persistence.indexedDB);a.advance(2000);assert.equal(a.s.elapsed(),842);a.s.checkpoint();await a.s.flush();assert.equal(JSON.parse(rows.get(KEY)).elapsed,842);local.clear();const b=await boot(now0-day*500);assert.equal(b.s.elapsed(),842);assert(b.s.persistence.indexedDB);console.log(JSON.stringify({pass:true,mockIDB:true,higherSavedElapsedRecovered:840,localMissingRecovered:842,wallClockGapIgnored:true,writeReadback:true}));})().catch(e=>{console.error(e);process.exitCode=1});
