'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const port=Number(process.env.ORBIT_TEST_PORT),ai=process.env.ORBIT_TEST_AI,wall=process.env.ORBIT_TEST_WALLPAPER,origin='http://127.0.0.1:'+port,root=process.argv[2];
const storage=new Map(),fetchLog=[],ctx={console,Math,Array,Map,Set,Number,Float32Array,Uint8Array,crypto:crypto.webcrypto,performance,AbortController,setTimeout,clearTimeout,fetch:async(u,o)=>{fetchLog.push(u);return fetch(u,{...o,headers:{...o.headers,Origin:'null'}})}};
ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
for(const f of ['models/station.js','simulation/approach.js','simulation/construction-extension.js','simulation/construction-runtime.js','integration/construction-protocol.js','integration/construction-host-bridge.js'])vm.runInContext(fs.readFileSync(path.join(root,'src',f),'utf8'),ctx,{filename:f});
const opts={basePlan:[{id:0,type:'verticalHub',x:0,y:0,z:0,axis:'x',direction:1,parent:null,level:1},{id:1,type:'hab',x:3.2,y:0,z:0,axis:'x',direction:1,parent:0,level:1}],baseRevision:'broker-fixture',baselineBatches:[[[1]]],maxModules:8,halfExtents:[20,20,20],context:{installedIds:[0,1],resources:{generation:50,load:5,fuel:20,fuelCapacity:60,buffer:18,cargoKits:20},cycle:200,installCycles:{0:0,1:10}},storage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}};
const runtime=ctx.OrbitConstructionRuntime.create(opts),bridge=ctx.OrbitConstructionHostBridge.create({runtime,port,autoPoll:false}),sleep=ms=>new Promise(r=>setTimeout(r,ms)),raw=JSON.stringify({schema:1,id:'new',action:'add',parentId:0,direction:'-x',moduleType:'storage'});
async function request(p,method='GET',body,token=ai,headers={}){const r=await fetch(origin+p,{method,headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},body});return{status:r.status,headers:r.headers,body:await r.json()}}
async function relay(p,m,b){const q=request(p,m,b);await sleep(45);await bridge.tick();return q}
(async()=>{
assert.notEqual(ai,wall);assert.equal(runtime.getBuildState().externalEnabled,false);assert.equal(await bridge.tick(),false);assert.equal(fetchLog.length,0);
assert.equal((await request('/v1/build-state')).status,503);
assert.equal((await request('/v1/build-state','GET',undefined,wall)).status,401);
assert.equal((await request('/v1/build-state','GET',undefined,ai,{Origin:'https://example.invalid'})).status,403);
assert.equal(await new Promise((resolve,reject)=>require('node:http').get({hostname:'127.0.0.1',port,path:'/v1/build-state',headers:{Host:'example.invalid',Authorization:'Bearer '+ai}},r=>{r.resume();resolve(r.statusCode)}).on('error',reject)),403);
assert.equal((await request('/v1/wallpaper/poll','GET',undefined,ai)).status,401);
const pf=await fetch(origin+'/v1/wallpaper/poll',{method:'OPTIONS',headers:{Origin:'null','Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization'}});assert.equal(pf.status,204);assert.equal(pf.headers.get('Access-Control-Allow-Origin'),'null');
assert.equal(bridge.start({wallpaperToken:wall},false),false);assert.equal(bridge.start({wallpaperToken:wall},true),true);assert.equal(await bridge.tick(),true);
const state=await relay('/v1/build-state');assert.equal(state.status,200);assert.equal(state.body.state.installed.length,2);
const before=runtime.snapshot(),pv=await relay('/v1/preview','POST',raw);assert.equal(pv.status,200);assert.equal(runtime.snapshot(),before);assert.ok(pv.body.receipt.preview);
const r=await relay('/v1/commands','POST',raw);assert.equal(r.status,202);assert.ok(r.body.receipt.queued);assert.equal(runtime.getBuildState().queue.length,1);assert.ok(storage.size>=2);
const repeat=await relay('/v1/commands','POST',raw);assert.equal(repeat.status,200);assert.ok(repeat.body.receipt.idempotent);assert.equal(runtime.getBuildState().queue.length,1);
const change=await relay('/v1/commands','POST',raw.replace('storage','lab'));assert.equal(change.status,409);
assert.equal((await request('/v1/commands','POST',raw)).status,429);
await sleep(1100);assert.equal(await bridge.tick(),true);assert.equal((await relay('/v1/commands','POST',raw)).status,200);
assert.equal((await request('/v1/commands','POST','x'.repeat(2050))).status,413);
assert.equal((await request('/v1/nope')).status,404);
const persisted=ctx.OrbitConstructionRuntime.create(opts);assert.equal(persisted.getBuildState().queue.length,1);assert.equal(persisted.getBuildState().externalEnabled,false);
bridge.suspend(true);const n=fetchLog.length;assert.equal(await bridge.tick(),false);assert.equal(fetchLog.length,n);await sleep(2600);assert.equal((await request('/v1/build-state')).status,503);assert.equal(bridge.enabled,true);
bridge.suspend(false);assert.equal(await bridge.tick(),true);assert.equal((await relay('/v1/build-state')).status,200);bridge.stop();assert.equal(runtime.getBuildState().externalEnabled,false);assert.equal(await bridge.tick(),false);
console.log(JSON.stringify({pass:true,realLoopback:true,actualRuntime:true,previewReadOnly:true,queuedOnce:true,checkpointRestored:true,wrongTokenRejected:true,remoteOriginHostRejected:true,rateCooldown:true,suspendZeroRequests:true,networkRequests:fetchLog.length}));
})().catch(e=>{console.error(e);bridge.stop();process.exitCode=1});
