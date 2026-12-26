'use strict';
const assert=require('assert'),fs=require('fs'),vm=require('vm'),path=require('path');
global.window=global;
require('./models-pixel-v7.js');require('./approach-v111.js');require('./approach-turn-v120.js');require('./district-stream-v120.js');
const DS=OrbitDistrictStream,C=DS.constants;
const hit=(a,b)=>a.lo.every((v,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(v,b.lo[i])>1e-5),inside=(b,h)=>b.lo.every((v,i)=>v>=-h-1e-5&&b.hi[i]<=h+1e-5),shift=(b,o)=>({lo:b.lo.map((v,i)=>v+o[i]),hi:b.hi.map((v,i)=>v+o[i])});
function primary(){
 const names=['models-pixel-v7.js','service-v6.js','batch-spatial-v7.js','events-v7.js','robot-v7.js','cargo-v7.js','vector-v7.js','blanket-v7.js','main-pixel-v7.js'],docs=names.map(n=>[n,fs.readFileSync(path.join(__dirname,n),'utf8')]);
 let nodes={};const element=()=>({style:{},hidden:true,textContent:'',classList:{toggle(){}},addEventListener(){},cloneNode(){return element()},replaceWith(){}});class Engine{mesh(d){return {count:d.length/9}}render(){}}
 const c={console,Date,Math,Array,Set,Map,Number,Float32Array,URLSearchParams,location:{search:'?demo=1'},performance:{now:()=>1000},innerWidth:1600,innerHeight:900,devicePixelRatio:1,document:{body:{classList:{toggle(){}}},querySelector:s=>nodes[s]||(nodes[s]=element()),addEventListener(){}},addEventListener(){},requestAnimationFrame(){},OrbitEngine:Engine,OrbitBackground:class{render(){}},ORBIT_DEMO_DEFAULT:true};c.window=c;c.globalThis=c;vm.createContext(c);docs.forEach(([n,s])=>vm.runInContext(s,c,{filename:n}));const d=c.orbitDebug,all=Array.from({length:d.MAX_MODULE_ID+1},(_,i)=>d.plan(i));all.push({id:900000,type:'bay',x:0,y:3.2,z:6.4,worldBounds:{lo:[-1.405,2.34,4.8],hi:[1.405,4.215,8]}});
 return {all,halfHeight:d.forecastScale(d.MAX_MODULE_ID,16/9)};
}
const p=primary(),s=DS.create({seed:'v120-QA',primaryRecords:p.all,primaryHalfHeight:p.halfHeight,cacheSize:8});
assert.deepStrictEqual(s.primary.modules.map(m=>[m.x,m.y,m.z,m.type]),p.all.map(m=>[m.x,m.y,m.z,m.type]));assert(inside(s.primary.worldBounds,C.reservedHalf));
let coordinateChecks=0;for(let i=0n;i<1000000n;i++){
 const c=DS.zoneCoord(i);assert.strictEqual(DS.zoneAt(c.x,c.z),i.toString());if(i>0n){const a=DS.zoneCoord(i-1n),dist=(BigInt(a.x)-BigInt(c.x))**2n+(BigInt(a.z)-BigInt(c.z))**2n;assert.strictEqual(dist,1n);}coordinateChecks++;
}
for(const n of [10n**12n,10n**30n,10n**100n,(2n*10n**60n+1n)**2n-1n]){
 const c=DS.zoneCoord(n);assert.strictEqual(DS.zoneAt(c.x,c.z),n.toString());const a=DS.zoneCoord(n-1n);assert.strictEqual((BigInt(a.x)-BigInt(c.x))**2n+(BigInt(a.z)-BigInt(c.z))**2n,1n);coordinateChecks++;
}
let staticPairs=0,sweepChecks=0,sampleChecks=0,moduleCount=0,doglegs=0,substitutions=0,transferChecks=0,turnChecks=0,turns=0,blocked=0,maxExtent=0,maxFocus=0,roles={};const zoneSignatures=new Set();
const ids=[...Array.from({length:400},(_,i)=>BigInt(i+1)),...Array.from({length:50},(_,i)=>10n**(20n+BigInt(i%12))+BigInt(i*17+1))];
for(let ix=0;ix<ids.length;ix++){
 const id=ids[ix],z=s.zone(id),old=[],keys=new Set();roles[z.role]=(roles[z.role]||0)+1;assert.strictEqual(z.modules.length,C.districtCapacity);assert(inside(z.worldBounds,C.structureHalf));substitutions+=z.substitutions.length;
 zoneSignatures.add(JSON.stringify(z.modules.map(m=>[m.type,m.grid,m.axis,m.direction,m.variant])));
 maxExtent=Math.max(maxExtent,...z.worldBounds.lo.map(Math.abs),...z.worldBounds.hi.map(Math.abs));maxFocus=Math.max(maxFocus,z.focusHalfHeight);
 for(const m of z.modules){
  moduleCount++;assert.strictEqual(m.globalId,z.id+':'+m.localId);assert(!keys.has(m.grid.join(',')));keys.add(m.grid.join(','));
  if(m.localId){const parent=z.modules[m.parent];assert(parent&&parent.localId<m.localId);assert.strictEqual(m.parentGlobalId,parent.globalId);
   const v=m.grid.map((x,i)=>x-parent.grid[i]);assert.strictEqual(v.reduce((n,x)=>n+Math.abs(x),0),1);if(parent.type!=='verticalHub'&&parent.type!=='core')assert.strictEqual(['x','y','z'][v.findIndex(x=>x!==0)],parent.axis);
  }
  for(const o of old){staticPairs++;assert(!hit(m.worldBounds,o.worldBounds),'static overlap '+z.id+':'+m.localId);}
  assert(m.route.safe&&m.route.segments.length>0);if(m.axis==='y'){assert.strictEqual(m.route.kind,'front-back');assert(m.route.rotationClearance);doglegs++;}
  for(const b of m.route.sweeps){assert(inside(b,C.constructionHalf));for(const o of old){sweepChecks++;assert(!hit(b,o.worldBounds),'continuous sweep overlap '+z.id+':'+m.localId);}}
  for(const f of [0,.12,.3,.49,.55,.61,.76,.88,1]){const p=DS.sampleApproach(m,f).pos,b=shift(m.worldBounds,p.map((v,i)=>v-[m.x,m.y,m.z][i]));for(const o of old){sampleChecks++;assert(!hit(b,o.worldBounds));}}
  assert(DS.sampleApproach(m,1).pos.every((v,i)=>Math.abs(v-[m.x,m.y,m.z][i])<1e-9));
  if(ix<12){
   const route=DS.asApproachRoute(m),turn=OrbitApproachTurn.make([route],old,{halfHeight:z.focusHalfHeight,aspect:16/9})[0];
   if(turn.turned)turns++;else blocked++;
   for(const f of OrbitApproachTurn.ticks([turn]).slice(1).map((v,i)=>[OrbitApproachTurn.ticks([turn])[i],v])){const b=OrbitApproachTurn.sweep(turn,...f);assert(inside(b,C.constructionHalf));for(const o of old){turnChecks++;assert(!hit(b,o.worldBounds));}}
  }
  old.push(m);
 }
 const prev=id-1n,tr=DS.transferRoute(prev,id,z.modules[0].route.gate),pts=DS.materializeTransfer(tr,id);assert(pts&&pts.every(v=>v.every(Number.isFinite)));
 const prevBound=prev===0n?s.primary.worldBounds:s.zone(prev).worldBounds,off=DS.relative(prev,id);
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],sweep={lo:a.map((v,j)=>Math.min(v,b[j])-2),hi:a.map((v,j)=>Math.max(v,b[j])+2)};
  for(const box of [shift(prevBound,off),z.worldBounds]){transferChecks++;assert(!hit(sweep,box),'inter-zone logistics collision');}
 }
}
const first=s.zone('1'),firstSignature=JSON.stringify(first.modules);for(let i=401;i<430;i++)s.zone(i);assert.strictEqual(JSON.stringify(s.zone('1').modules),firstSignature);
let progressionChecks=0,maxLive=0,maxSaveBytes=0;for(const tick of ['0','1','23','24','25','1000000','1000000000000',(10n**32n).toString(),(10n**100n).toString()]){
 const state=s.progress(tick,.37),saved=JSON.stringify(s.save(state)),restored=s.restore(JSON.parse(saved));assert.deepStrictEqual(state,restored);
 assert.strictEqual(BigInt(state.totalInstalled),BigInt(tick)+BigInt(p.all.length));assert.strictEqual(BigInt(state.activeZone),BigInt(tick)/BigInt(C.districtCapacity)+1n);
 const view=s.views(state,{aspect:16/9});assert.strictEqual(view.primary.halfHeight,p.halfHeight);assert.strictEqual(view.globalScaleShared,false);assert(!view.primary.frame&&!view.construction.frame);
 const active=s.active(state);assert.strictEqual(active.modules.length,state.localInstalled);assert(active.modules.every(m=>m.x===m.renderPos[0]&&m.y===m.renderPos[1]&&m.z===m.renderPos[2]));
 const prior=BigInt(state.activeZone)-1n;if(prior>0n){const m=s.materialize(prior,state,state.activeZone);assert(m&&m.modules.every(q=>q.renderPos[0]===q.x+m.zoneOffset[0]&&q.worldBounds.lo.every((v,i)=>v+m.zoneOffset[i]===q.renderBounds.lo[i])));}
 const live=s.workingSet(state);maxLive=Math.max(maxLive,live.length);assert(live.length<=8);maxSaveBytes=Math.max(maxSaveBytes,Buffer.byteLength(saved));progressionChecks++;
}
const out={coordinateChecks,zones:ids.length,moduleCount,distinctStationLayouts:zoneSignatures.size,roles,staticPairs,sweepChecks,sampleChecks,doglegs,substitutions,transferChecks,actualTurnRouteChecks:turnChecks,actualTurnEvents:turns,zeroTurn:blocked,maxExtent,maxFocus,progressionChecks,maxLive,maxSaveBytes,primaryCount:p.all.length,originalPrimaryHalf:p.halfHeight,cache:s.stats(),status:'PASS'};
console.log(JSON.stringify(out,null,2));
