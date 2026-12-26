const sourcePath=require('./source-path.cjs');
const fs=require('fs'),vm=require('vm'),path=require('path');
const names=['station.js','service.js','batch.js','events.js','bridge.js','cargo.js','vector-nozzle.js','thermal-blanket.js','core-cover.js','courier.js','courier-route.js','robot-bay.js','approach.js','upgrade-animation.js','solar-tracking.js','main.js'];
const docs=names.map(n=>[n,fs.readFileSync(sourcePath(n),'utf8')]);
function boot(aspect){let nodes={};const element=()=>({style:{},hidden:true,textContent:'',classList:{toggle(){}},addEventListener(){},cloneNode(){return element()},replaceWith(){}});class Engine{mesh(d){if(!d.length||d.length%27)throw Error('empty mesh');return {count:d.length/9}}render(){}};
 const c={console,Date,Math,Array,Set,Map,Number,Float32Array,URLSearchParams,location:{search:'?demo=1'},performance:{now:()=>1000},innerWidth:aspect*1000,innerHeight:1000,devicePixelRatio:1,document:{body:{classList:{toggle(){}}},querySelector:s=>nodes[s]||(nodes[s]=element()),addEventListener(){}},addEventListener(){},requestAnimationFrame(){},OrbitEngine:Engine,OrbitBackground:class{render(){}},ORBIT_DEMO_DEFAULT:true};c.window=c;c.globalThis=c;vm.createContext(c);docs.forEach(([n,s])=>vm.runInContext(s,c,{filename:n}));return c.orbitDebug;
}
function overlap(a,b){return a.lo.every((x,j)=>Math.min(a.hi[j],b.hi[j])-Math.max(x,b.lo[j])>1e-5);}
for(const aspect of [16/9,16/10,21/9,9/16]){
 const d=boot(aspect),all=[];let pos=new Set(),pairs=0,maxY=0,minY=0,minPower=Infinity,minFuel=Infinity;
 for(let i=0;i<=d.MAX_MODULE_ID;i++){const m=d.plan(i),k=[m.x,m.y,m.z].join(',');if(pos.has(k))throw Error('duplicate '+k);pos.add(k);if(i&&!(m.parent>=0&&m.parent<i))throw Error('parent missing '+i);for(const o of all){pairs++;if(overlap(m.worldBounds,o.worldBounds)){console.log('collision',m,o);throw Error('static overlap '+i+' '+o.id);}}all.push(m);maxY=Math.max(maxY,m.y);minY=Math.min(minY,m.y);const r=d.resourceAt(i);minPower=Math.min(minPower,r.generation-r.load);minFuel=Math.min(minFuel,r.fuel);}
 let cycle=0,clusters=0,parallel=0,bad=[];while(d.batch.completedAt(cycle)<d.MAX_MODULE_ID){const groups=d.batch.groupsAt(cycle);for(const g of groups){if(!g.safe)bad.push({cycle,ids:g.ids,obstruction:g.obstruction});if(g.size>1)clusters++;}if(groups.length>1)parallel++;cycle++;if(cycle>500)throw Error('cap not reached');}
 if(bad.length){console.log('bad groups',bad.slice(0,12));throw Error('unsafe groups '+bad.length);}
 let frames=0,maxX=0,maxV=0;for(let i=0;i<=cycle+18;i++)for(let f of [0,.3,.75,.99]){d.seek(i+f);let z=d.stats;if(z.frameBounds.x>.43||z.frameBounds.y>.43)throw Error('frame '+JSON.stringify(z.frameBounds));maxX=Math.max(maxX,z.frameBounds.x);maxV=Math.max(maxV,z.frameBounds.y);frames++;}
 console.log(JSON.stringify({aspect,profile:d.layoutProfile,modules:all.length,maxY,minY,staticPairs:pairs,cycles:cycle,clusters,parallel,frames,maxX,maxV,minPower,minFuel,bayCycle:d.bayCycle(),courierRoutes:d.courierCache.size,courierSafe:[...d.courierCache.values()].filter(Boolean).length,emptyReturns:d.returnCache.size,emptyReturnsSafe:[...d.returnCache.values()].filter(r=>r.safe).length}));
}
