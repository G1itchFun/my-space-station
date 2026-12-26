const sourcePath=require('./source-path.cjs');
'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const c={window:null};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(sourcePath('events.js'),'utf8'),c);
const api=c.OrbitEvents,a=api.make(),b=api.make(),N=1000000;
let impacts=0,faults=0,eligible=0,normal=0,active=0;
for(let i=0;i<N;i++){
 const x=a.at(i+.375);assert.equal(x.timeCycle,i);assert.equal(x.buildCycle,normal);
 if(i<14)assert.equal(x.active,false);
 else if(!x.active||x.phaseIndex===0)eligible++;
 if(x.active){
  active++;assert.equal(x.buildProgress,0);assert.equal(x.phaseProgress,.375);assert.ok(x.targetSeed>=0);
  if(x.kind==='impact'){assert.equal(x.length,3);assert.equal(x.phase,['damage','depart','replace'][x.phaseIndex]);if(x.phaseIndex===0)impacts++;else assert.equal(a.at(i-1).start,x.start)}
  else{assert.equal(x.kind,'fault');assert.equal(x.phase,'repair');assert.equal(x.length,1);faults++}
 }else{normal++;assert.equal(x.buildProgress,.375)}
 if(i<1000||i%99991===0)assert.equal(JSON.stringify(x),JSON.stringify(b.at(i+.375)));
}
assert.equal(normal+active,N);assert.ok(Math.abs(impacts-eligible/2000)<5*Math.sqrt(eligible/2000));assert.ok(Math.abs(faults-eligible/500)<5*Math.sqrt(eligible/500));
const fast=api.make({seed:123,impactEvery:4,faultEvery:3}),reload=api.make({seed:123,impactEvery:4,faultEvery:3});
let starts=0;for(let i=0;i<1000;i++){let x=fast.at(i);if(x.active&&x.phaseIndex===0)starts++;assert.equal(JSON.stringify(x),JSON.stringify(reload.at(i)));if(x.active&&x.phaseIndex>0)assert.equal(fast.at(i-1).start,x.start)}
assert.ok(starts>0);
console.log(JSON.stringify({testedTimeCycles:N,eligible,impactEvents:impacts,faultEvents:faults,impactOneIn:eligible/impacts,faultOneIn:eligible/faults,activeCycles:active,normalBuildCycles:normal,acceleratedTestStarts:starts},null,2));
console.log('PASS: deterministic reload, no overlap, initial quiet period, exact incident durations and progress freeze, fault no detach, expected rare probabilities.');
