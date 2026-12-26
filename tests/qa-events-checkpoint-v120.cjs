'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict'),{performance}=require('perf_hooks');
const c=global;global.window=global;for(const name of ['events-v7.js','bridge-v111.js','events-checkpoint-v120.js'])eval(fs.readFileSync(path.join(__dirname,name),'utf8'));
const A=c.OrbitBridge,B=c.OrbitEventCheckpoint,equal=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b)),year=Math.floor(365.25*86400/20),N=year*2,block=B.blockSize;
const opts={seed:0x4f524249,rateSwitch:year/2|0,history:[[100,'low'],[4095,'high'],[4097,'off'],[8194,'normal'],[100000,'off'],[250000,'high'],[500000,'normal'],[year,'low']]};
let legacy=A.makeEvents(opts),fast=B.make(opts),comparisons=0,t0=performance.now();
const times=[0,13.9,14,99.2,100,4094.9,4095,4096,4097,4098,8191,8192,8193,8194,99999,100000,250001,500001,opts.rateSwitch-1,opts.rateSwitch,opts.rateSwitch+1,year-1,year,year+1,N-3,N-2,N-1,N];
for(let i=0;i<10000;i++)times.push(i+.375);
for(let i=0;i<200;i++)times.push(Math.floor(N*i/199)+.125);
for(const t of times.sort((a,b)=>a-b)){equal(fast.at(t),legacy.at(t));comparisons++}
const coldMs=performance.now()-t0,coldStats=fast.stats;
assert.ok(coldStats.cachedBlocks<=8);assert.ok(coldStats.checkpointCount<=Math.ceil(N/block)+1);
let raw=fast.snapshot(),restored=B.make({...opts,checkpoint:raw});assert.equal(restored.stats.restored,true);let restoredStart=performance.now();equal(restored.at(N+.75),legacy.at(N+.75));const warmMs=performance.now()-restoredStart,warmStats=restored.stats;assert.ok(warmStats.scannedCandidates<=block*2);
for(let i=0;i<30;i++){let t=Math.floor(N*(i*.61803398875%1))+.5;equal(restored.at(t),legacy.at(t));comparisons++}
for(const [m,t] of [['high',N-200],['off',500123],['normal',10000],['high',4094],['low',4096]]){
 assert.equal(restored.setMode(m,t),legacy.setMode(m,t));equal(restored.history,legacy.history);for(const x of [t-1,t,t+.75,t+1,t+2,t+3,t+block,N]){equal(restored.at(x),legacy.at(x));comparisons++}
}
const corrupt=JSON.parse(raw);corrupt.checksum='deadbeef';assert.equal(B.make({...opts,checkpoint:JSON.stringify(corrupt)}).stats.restored,false);assert.equal(B.make({...opts,seed:1,checkpoint:raw}).stats.restored,false);assert.equal(B.make({...opts,history:[],checkpoint:raw}).stats.restored,false);
const off=B.make({history:[[0,'off']]});equal(off.at(B.maxCycle),{active:false,kind:null,phase:null,start:null,buildCycle:B.maxCycle,buildProgress:0,phaseIndex:-1,phaseProgress:0,targetSeed:null,length:0,timeCycle:B.maxCycle});assert.equal(off.stats.scannedCandidates,0);assert.ok(off.stats.checkpointCount<=Math.ceil(B.maxCycle/block)+1);assert.throws(()=>off.at(B.maxCycle+1));
const storage=new Map(),host={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},persisted=B.make({...opts,storage:host,storageKey:'qa'});persisted.at(year);assert.equal(persisted.checkpoint(),true);assert.equal(B.make({...opts,storage:host,storageKey:'qa'}).stats.restored,true);
const blocked=B.make({...opts,storage:{setItem(){throw Error('denied')},getItem(){return null}},storageKey:'qa'});assert.equal(blocked.checkpoint(),false);equal(blocked.at(321),A.makeEvents(opts).at(321));
console.log(JSON.stringify({simulatedYears:2,cycles:N,comparisons,coldMs:Math.round(coldMs),warmMs:Number(warmMs.toFixed(2)),coldStats,warmStats,snapshotBytes:Buffer.byteLength(raw),offAtMax:off.stats}));
console.log('PASS deterministic legacy equivalence, block edges and mode history rollback, bounded LRU, two-year restart checkpoint, stale/corrupt checkpoint rejection, disabled storage and maximum stage off fast path');
