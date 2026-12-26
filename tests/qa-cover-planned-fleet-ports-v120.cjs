const fs=require('fs'),vm=require('vm'),path=require('path');
const names=['core-cover-v120.js','cover-port-runtime-v120.js','courier-v71.js','robot-bay-v71.js','robot-fleet-scalable-v120.js','approach-v71.js','models-pixel-v7.js','service-v6.js','batch-spatial-v7.js','events-v7.js','robot-v7.js','cargo-v7.js','vector-v7.js','blanket-v7.js','main-pixel-v7.js'];
const docs=names.map(n=>[n,fs.readFileSync(path.join(__dirname,n),'utf8')]);
function boot(aspect){let nodes={};const element=()=>({style:{},hidden:true,textContent:'',classList:{toggle(){}},addEventListener(){},cloneNode(){return element()},replaceWith(){}});class Engine{mesh(d){if(!d.length||d.length%27)throw Error('empty mesh');return {count:d.length/9}}render(){}};
 const c={console,Date,Math,Array,Set,Map,Number,Float32Array,URLSearchParams,location:{search:'?demo=1'},performance:{now:()=>1000},innerWidth:aspect*1000,innerHeight:1000,devicePixelRatio:1,document:{body:{classList:{toggle(){}}},querySelector:s=>nodes[s]||(nodes[s]=element()),addEventListener(){}},addEventListener(){},requestAnimationFrame(){},OrbitEngine:Engine,OrbitBackground:class{render(){}},ORBIT_DEMO_DEFAULT:true};c.window=c;c.globalThis=c;vm.createContext(c);docs.forEach(([n,s])=>vm.runInContext(s,c,{filename:n}));return {d:c.orbitDebug,O:c.OrbitApproach,C:c.OrbitCoreCover,P:c.OrbitCoverPorts,F:c.OrbitRobotFleet};
}

for(const aspect of [16/9,16/10,21/9,9/16]){
 const {d,C,P,F}=boot(aspect),all=Array.from({length:d.MAX_MODULE_ID+1},(_,i)=>d.plan(i)),old={id:900000,type:'robotBay',x:0,y:3.2,z:6.4,worldBounds:{lo:[-1.405,2.34,4.8],hi:[1.405,4.215,8]}},lay=F.layout(all,{existingBays:[old],maxBays:8}),bayRecords=lay.bays.map((b,i)=>({id:930000+i,type:'robotBay',x:b.pos[0],y:b.pos[1],z:b.pos[2],worldBounds:b.bounds}));let cycles=0,checks=0,blocked=[];
 while(d.batch.completedAt(cycles)<d.MAX_MODULE_ID){
 const done=d.batch.completedAt(cycles),installed=all.slice(0,done+1),future=P.planned(all.concat(bayRecords),installed),covers=C.make(installed,null,future);
 for(const m of future){checks++;if(!P.actualClear(covers,[m.worldBounds]))blocked.push([cycles,m.id]);}
 cycles++;
 }
 console.log(JSON.stringify({aspect,cycles,checks,blocked}));if(blocked.length)process.exitCode=1;
}
