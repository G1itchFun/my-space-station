const sourcePath=require('./source-path.cjs');
'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const c={window:null};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(sourcePath('batch.js'),'utf8'),c);
const p=[{id:0,type:'core',x:0,y:0,z:0}];let pos=0,neg=0,posId=0,negId=0;
function add(sign){const id=p.length,prev=sign>0?posId:negId;if(sign>0){pos++;posId=id}else{neg--;negId=id}p.push({id,type:'hab',x:(sign>0?pos:neg)*3.2,y:0,z:0,parent:prev,axis:'x',direction:sign})}
for(let i=0;i<24;i++)add(1);for(let i=0;i<500;i++)for(let j=0;j<3;j++)add(i%2?-1:1);
const b=c.OrbitBatch.make(i=>p[i]);for(let i=0;i<24;i++){assert.equal(b.completedAt(i),i);assert.equal(b.groupsAt(i).length,1);assert.equal(b.groupsAt(i)[0].size,1)}
assert.equal(b.groupsAt(24).length,2);assert.equal(b.groupsAt(24)[0].size,3);assert.equal(b.groupsAt(24)[1].size,3);assert.equal(b.completedAt(25),30);
let seen=new Set([0]),simultaneous=0,chains=0;
for(let cycle=0;cycle<100;cycle++){const before=b.completedAt(cycle),groups=b.groupsAt(cycle);if(groups.length===2)simultaneous++;for(const g of groups){assert.ok(g.safe);assert.ok(g.anchor<=before);if(g.size>1)chains++;for(const id of g.ids){assert.ok(!seen.has(id),'duplicate');seen.add(id)}for(let i=1;i<g.size;i++)assert.equal(p[g.ids[i]].parent,g.ids[i-1]);}assert.equal(b.completedAt(cycle+1),seen.size-1);assert.equal(b.cycleAtModule(seen.size-1),cycle+1)}
assert.equal(simultaneous,76);assert.equal(chains,152);
const unsafe=[{id:0,x:0,z:0},{id:1,x:3.2,z:0,parent:0,axis:'x',direction:1},{id:2,x:0,z:3.2,parent:0,axis:'z',direction:1},{id:3,x:3.2,z:3.2,parent:2,axis:'x',direction:1,halfExtents:[1.6,1.6,2]}];
const u=c.OrbitBatch.make(i=>unsafe[i]||{id:i,x:3.2*i,z:3.2,parent:i-1,axis:'x',direction:1},{startAfter:99});assert.equal(u.groupsAt(2)[0].safe,false);assert.equal(u.groupsAt(2)[0].obstruction,1);
console.log('PASS: 100 cycles, '+seen.size+' unique module IDs, '+chains+' three-module chains, '+simultaneous+' simultaneous opposite groups; valid prior anchors, deterministic cumulative completion, reverse progress lookup, explicit clearance overlap flagged.');
