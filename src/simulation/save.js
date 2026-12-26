(function(global){
'use strict';
const KEY='orbital-workshop-save',BACKUP=KEY+'-backup-v1',DB='orbital-workshop-progress-v1',STORE='checkpoints',SCHEMA=1,MAX_STAGE=1e8,MAX_STEP=86400*365,MAX_EXTRA=65536;
const wall=()=>Date.now(),mono=()=>global.performance&&typeof global.performance.now==='function'?global.performance.now():Date.now();
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const rates=[0,1,2,4],oldRates=[.25,.5],clockKey='_orbitClockRate',eventsKey='_orbitEventModes',rateSwitchKey='_orbitEventRateSwitch';
function validRateSwitch(value){return Number.isSafeInteger(value)&&value>=0&&value<=MAX_STAGE+1}
function rateOf(extra){return rates.includes(extra?.[clockKey])?extra[clockKey]:1}
function historicalRate(extra){return oldRates.includes(extra?.[clockKey])?extra[clockKey]:rateOf(extra)}
function cleanExtra(v){if(v===undefined||v===null)return null;if(typeof v!=='object'||Array.isArray(v))return null;try{const s=JSON.stringify(v);return s.length<=MAX_EXTRA?JSON.parse(s):null}catch{return null}}
function record(elapsed,step,savedAt,extra,revision=0){return {schema:SCHEMA,elapsed,step,stage:Math.floor(elapsed/step),savedAt,revision,extra:cleanExtra(extra)}}
function validate(text){let a;try{a=typeof text==='string'?JSON.parse(text):text}catch{return null}if(!a||typeof a!=='object'||Array.isArray(a)||a.schema!==SCHEMA||!finite(a.elapsed)||a.elapsed<0||!finite(a.step)||a.step<=0||a.step>MAX_STEP||!Number.isInteger(a.stage)||a.stage!==Math.floor(a.elapsed/a.step)||a.stage>MAX_STAGE||!finite(a.savedAt)||a.savedAt<=0||a.savedAt>8.64e15)return null;return record(a.elapsed,a.step,a.savedAt,a.extra,Number.isSafeInteger(a.revision)&&a.revision>=0?a.revision:0)}
function open(opts={}){
 const step=Number(opts.step)||20,legacyKey=opts.legacyKey||'orbital-workshop-epoch-pixel-v2',speedLegacy=Number(opts.speedLegacy)||1800;
 if(!(step>0&&step<=MAX_STEP&&speedLegacy>0))throw Error('Invalid OrbitSave step');
 let localOK=false,sessionOK=false,idbOK=false,extra=null,anchorElapsed=0,anchorWall=wall(),anchorMono=mono(),last=0,lastRecord=null,rate=1,controlled=opts.controlled===true,db=null,dbRecord=null,initializing=false,ready,writeChain=Promise.resolve(),revision=0;
 const get=(kind,k)=>{try{return global[kind]?.getItem(k)??null}catch{return null}};
 const put=(kind,k,v)=>{try{const backend=global[kind];if(!backend)return false;backend.setItem(k,v);return backend.getItem(k)===v}catch{return false}};
 const storageOK=()=>localOK||sessionOK||idbOK;
 function newer(a,b,at=wall()){if(!a)return b;if(!b)return a;const av=translate(a),bv=translate(b);if(Math.abs(av-bv)>1e-6)return av>bv?a:b;if(a.savedAt!==b.savedAt)return a.savedAt>b.savedAt?a:b;return (a.revision||0)>=(b.revision||0)?a:b}
 function load(includeDB=true){let best=includeDB?dbRecord:null;for(const kind of ['localStorage','sessionStorage'])for(const k of [KEY,BACKUP])best=newer(best,validate(get(kind,k)));return best}
 function writeSync(r){const text=JSON.stringify(r),results={};for(const kind of ['localStorage','sessionStorage']){let ok=false;for(const k of [KEY,BACKUP]){const old=validate(get(kind,k));if(old&&newer(old,r)===old&&JSON.stringify(old)!==JSON.stringify(r)){ok=true;continue}ok=put(kind,k,text)||ok}results[kind]=ok}localOK=results.localStorage;sessionOK=results.sessionStorage;return storageOK()}
 const limit=x=>Math.max(0,Math.min((MAX_STAGE+.999999)*step,finite(x)?x:0));
 const translate=r=>limit(r.elapsed/r.step*step);
 const projected=(r,at=wall())=>limit(translate(r)+Math.max(0,(at-r.savedAt)/1000)*historicalRate(r.extra));
 function elapsed(){const dt=Math.max(0,(wall()-anchorWall)/1000,(mono()-anchorMono)/1000);last=Math.max(last,limit(anchorElapsed+dt*rate));return last}
 function rollover(value,time,metadata){last=anchorElapsed=limit(value);anchorWall=time;anchorMono=mono();extra=cleanExtra(metadata)}
 function adopt(r){const n=wall();rollover(projected(r,n),Math.max(n,r.savedAt),r.extra);revision=Math.max(revision,r.revision||0);if(controlled)rate=rateOf(r.extra)}
 const stored=load();
 if(stored){adopt(stored)}
 else{
  const migrations=[{key:legacyKey,oldStep:speedLegacy},{key:'orbital-workshop-epoch-pixel-v6',oldStep:20}];
  let best=0;
  for(const m of migrations){const epoch=Number(get('localStorage',m.key)),peak=Number(get('localStorage',m.key+'-elapsed'));const old=Math.max(finite(peak)&&peak>=0?peak:0,finite(epoch)&&epoch>0?Math.max(0,(wall()-epoch)/1000):0);if(finite(old))best=Math.max(best,limit(old/m.oldStep*step))}
  rollover(best,wall(),null);
 }
 function metadataWithControl(metadata,previous){
  const x=cleanExtra(metadata)||{},h=previous?.[eventsKey],c=previous?.[rateSwitchKey];if(Array.isArray(h))x[eventsKey]=h;if(validRateSwitch(c))x[rateSwitchKey]=c;
  if(controlled&&rate!==1)x[clockKey]=rate;else delete x[clockKey];
  return Object.keys(x).length?x:null;
 }
 function writeIDB(r){if(!db||initializing)return;const job=()=>new Promise(resolve=>{let tx,verified=false;try{tx=db.transaction(STORE,'readwrite');const os=tx.objectStore(STORE),read=os.get(KEY);read.onsuccess=()=>{const old=validate(read.result),best=newer(old,r);if(best===old&&old){dbRecord=old;verified=true;return}const text=JSON.stringify(r),write=os.put(text,KEY);write.onsuccess=()=>{const check=os.get(KEY);check.onsuccess=()=>{const back=validate(check.result);verified=check.result===text&&!!back;if(verified)dbRecord=back}}};tx.oncomplete=()=>{idbOK=verified;resolve(verified)};tx.onerror=tx.onabort=()=>{idbOK=false;resolve(false)}}catch{idbOK=false;resolve(false)}});writeChain=writeChain.then(job,job)}
 function checkpoint(value,metadata){
  let n=wall(),m=mono(),v=Math.max(elapsed(),finite(value)?limit(value):0),stamp=Math.max(n,anchorWall+Math.max(0,m-anchorMono));
  const other=load();let previous=extra;if(other){const ov=projected(other,n);if(ov>v+1e-6){v=ov;metadata=other.extra;previous=other.extra;stamp=Math.max(stamp,n,other.savedAt)}}
  if(metadata===undefined)metadata=extra;
  metadata=metadataWithControl(metadata,previous);
  revision=Math.min(Number.MAX_SAFE_INTEGER-1,Math.max(revision,other?.revision||0)+1);const r=record(v,step,stamp,metadata,revision);rollover(v,stamp,r.extra);lastRecord=r;if(!initializing){writeSync(r);writeIDB(r)}return {...r,persisted:storageOK()};
 }
 function readIDB(){let driver;try{driver=global.indexedDB}catch{return null}if(!driver||typeof driver.open!=='function')return null;initializing=true;return new Promise(resolve=>{let done=false,req,timer;const finish=(opened,raw)=>{if(done){try{opened?.close()}catch{}return}done=true;if(timer!==undefined)global.clearTimeout?.(timer);db=opened||null;dbRecord=validate(raw);idbOK=!!dbRecord;const best=load();if(best)adopt(best);initializing=false;checkpoint();resolve({persisted:storageOK(),local:localOK,session:sessionOK,indexedDB:idbOK})};try{req=driver.open(DB,1);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE)};req.onerror=req.onblocked=()=>finish(null,null);req.onsuccess=()=>{const d=req.result;if(done){try{d.close()}catch{}return}try{const tx=d.transaction(STORE,'readonly'),read=tx.objectStore(STORE).get(KEY);let value=null;read.onsuccess=()=>{value=read.result};tx.oncomplete=()=>finish(d,value);tx.onerror=tx.onabort=()=>{try{d.close()}catch{}finish(null,null)}}catch{try{d.close()}catch{}finish(null,null)}};if(typeof global.setTimeout==='function')timer=global.setTimeout(()=>finish(null,null),2000)}catch{finish(null,null)}})}

 function snapshot(){let v=elapsed(),n=wall(),stamp=Math.max(n,anchorWall+Math.max(0,mono()-anchorMono)),r=load();if(r){const ov=projected(r,n);if(ov>v){v=ov;stamp=Math.max(stamp,r.savedAt);return record(v,step,stamp,r.extra,r.revision)}}return record(v,step,stamp,metadataWithControl(extra,extra),revision)}
 function exportText(){return JSON.stringify(snapshot(),null,2)}
 function importText(text){
  const r=validate(text);if(!r)return {ok:false,reason:'Invalid or unsupported OrbitSave data'};
  const incoming=projected(r),current=elapsed(),kept=Math.max(current,incoming);
  if(incoming>current){rollover(incoming,Math.max(wall(),r.savedAt),r.extra)}
  const saved=checkpoint(kept);
  return {ok:true,elapsed:saved.elapsed,stage:saved.stage,persisted:saved.persisted,usedIncoming:incoming>current};
 }
 function setRate(next,nextControlled=true){
  if(oldRates.includes(next))next=1;if(!rates.includes(next))throw Error('Invalid OrbitSave rate');
  const taken=elapsed(),stamp=Math.max(wall(),anchorWall+Math.max(0,mono()-anchorMono));
  rollover(taken,stamp,extra);controlled=nextControlled===true;rate=controlled?next:1;
  return checkpoint(taken);
 }
 function setEventModes(history){
  if(!Array.isArray(history)||history.length>1024)throw Error('Invalid event history');
  const copy=cleanExtra({[eventsKey]:history});if(!copy)throw Error('Event history too large');
  extra={...(extra||{}),[eventsKey]:copy[eventsKey]};return checkpoint(elapsed());
 }
 function setEventRateSwitch(cycle){
  if(!validRateSwitch(cycle))throw Error('Invalid event rate switch');
  if(validRateSwitch(extra?.[rateSwitchKey]))return extra[rateSwitchKey];
  extra={...(extra||{}),[rateSwitchKey]:cycle};checkpoint(elapsed());return cycle;
 }
 ready=readIDB()||undefined;if(!ready)checkpoint();
 function download(text){
  try{
   if(!global.document||!global.URL||!global.Blob)return false;
   const u=global.URL.createObjectURL(new global.Blob([text],{type:'application/json'})),a=global.document.createElement('a');
   a.href=u;a.download='orbital-workshop-progress.json';a.style.display='none';global.document.body.appendChild(a);a.click();a.remove();global.setTimeout(()=>global.URL.revokeObjectURL(u),30000);return true;
  }catch{return false}
 }
 function askImport(){
  if(typeof global.prompt==='function'){const s=global.prompt('粘贴已保存的轨道工坊 JSON 进度（较早备份不会覆盖现有进度）');if(s)importText(s)}
 }
 function bindShortcuts(){
  if(!global.addEventListener||bound)return;bound=true;
  global.addEventListener('keydown',e=>{
   if(!e.altKey||!e.shiftKey||e.ctrlKey||e.metaKey||e.repeat)return;
   const key=String(e.key).toLowerCase();
   if(key==='e'){e.preventDefault();const text=exportText(),clip=global.navigator&&global.navigator.clipboard,manual=()=>{if(typeof global.prompt==='function')global.prompt('复制轨道工坊进度 JSON',text)};if(clip&&typeof clip.writeText==='function'){try{clip.writeText(text).catch(manual)}catch{manual()}}else if(!download(text))manual()}
   if(key==='i'){e.preventDefault();if(global.navigator&&global.navigator.clipboard&&global.navigator.clipboard.readText)global.navigator.clipboard.readText().then(s=>{if(!importText(s).ok)askImport()}).catch(askImport);else askImport()}
  });
 }
 function bindLifecycle(){if(!global.addEventListener)return;const sync=()=>checkpoint();global.addEventListener('pagehide',sync);global.addEventListener('beforeunload',sync);global.addEventListener('freeze',sync);if(global.document&&global.document.addEventListener){global.document.addEventListener('visibilitychange',()=>{if(global.document.hidden)sync()});global.document.addEventListener('freeze',sync)}}
 let bound=false;if(opts.shortcuts!==false)bindShortcuts();if(opts.lifecycle!==false)bindLifecycle();
 return {elapsed,checkpoint,exportText,importText,bindShortcuts,setRate,setEventModes,setEventRateSwitch,get eventRateSwitch(){return validRateSwitch(extra?.[rateSwitchKey])?extra[rateSwitchKey]:null},get rate(){return rate},get controlled(){return controlled},get eventModes(){return cleanExtra({m:extra?.[eventsKey]||[]}).m},get storageOK(){return storageOK()},get durableOK(){return localOK||idbOK},get persistence(){return {localStorage:localOK,sessionStorage:sessionOK,indexedDB:idbOK,initializing}},ready,flush(){return writeChain},get stage(){return Math.floor(elapsed()/step)},get extra(){return cleanExtra(extra)},get lastRecord(){return lastRecord&&JSON.parse(JSON.stringify(lastRecord))},key:KEY,backupKey:BACKUP};
}
global.OrbitSave={open,key:KEY,backupKey:BACKUP};
})(window);