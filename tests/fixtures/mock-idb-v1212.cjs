'use strict';
module.exports=function mockIDB(rows=new Map()){
 let failWrite=false,queue=[],running=false;
 function pump(){if(running||!queue.length)return;running=true;queue.shift()()}
 const db={objectStoreNames:{contains:()=>true},close(){},transaction(name,mode){
  let started=false,done=false,pending=0,scheduled=false,snapshot=null,aborted=false,jobs=[];
  const tx={objectStore(){return{get(k){return enqueue(()=>snapshot.get(k))},put(v,k){return enqueue(()=>{snapshot.set(k,v);return k})}}},abort(){aborted=true;finish()}};
  function end(){if(done)return;done=true;if(!aborted&&mode==='readwrite'&&failWrite){failWrite=false;aborted=true}if(!aborted&&mode==='readwrite'){rows.clear();for(const [k,v]of snapshot)rows.set(k,v)}if(aborted)tx.onabort?.();else tx.oncomplete?.();running=false;pump()}
  function finish(){if(!started||scheduled||done)return;scheduled=true;setImmediate(()=>{scheduled=false;if(!pending||aborted)end()})}
  function enqueue(f){const r={};pending++;const job=()=>setImmediate(()=>{if(done||aborted){pending--;finish();return}try{r.result=f();r.onsuccess?.()}catch(e){aborted=true;r.onerror?.(e)}pending--;finish()});if(started)job();else jobs.push(job);return r}
  queue.push(()=>{snapshot=new Map(rows);started=true;for(const job of jobs)job();jobs=[];finish()});pump();return tx
 }};
 return {rows,failNextWrite(){failWrite=true},open(){const r={result:db};setImmediate(()=>r.onsuccess?.());return r}}
};
