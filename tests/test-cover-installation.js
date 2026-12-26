const sourcePath=require('./source-path.cjs');
const fs=require('fs'),vm=require('vm'),path=require('path');
const names=['core-cover.js','courier.js','cover-installation.js','approach-1.1.0.js','station.js','service.js','batch.js','events.js','robot-1.0.0.js','cargo.js','vector-nozzle.js','thermal-blanket.js','main-1.0.0.js'];
const docs=names.map(n=>[n,fs.readFileSync(sourcePath(n),'utf8')]);
function boot(aspect){let nodes={};const element=()=>({style:{},hidden:true,textContent:'',classList:{toggle(){}},addEventListener(){},cloneNode(){return element()},replaceWith(){}});class Engine{mesh(d){if(!d.length||d.length%27)throw Error('empty mesh');return {count:d.length/9}}render(){}};
 const c={console,Date,Math,Array,Set,Map,Number,Float32Array,URLSearchParams,location:{search:'?demo=1'},performance:{now:()=>1000},innerWidth:aspect*1000,innerHeight:1000,devicePixelRatio:1,document:{body:{classList:{toggle(){}}},querySelector:s=>nodes[s]||(nodes[s]=element()),addEventListener(){}},addEventListener(){},requestAnimationFrame(){},OrbitEngine:Engine,OrbitBackground:class{render(){}},ORBIT_DEMO_DEFAULT:true};c.window=c;c.globalThis=c;vm.createContext(c);docs.forEach(([n,s])=>vm.runInContext(s,c,{filename:n}));return {d:c.orbitDebug,O:c.OrbitApproach,C:c.OrbitCoreCover,I:c.OrbitCoverInstall};
}
function overlap(a,b){return a.lo.every((x,j)=>Math.min(a.hi[j],b.hi[j])-Math.max(x,b.lo[j])>1e-5);}

function bounds(item){const a={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]};const sc=item.scale||[1,1,1];for(let i=0;i<item.data.length;i+=9)for(let j=0;j<3;j++){const v=item.data[i+j]*sc[j]+item.pos[j];a.lo[j]=Math.min(a.lo[j],v);a.hi[j]=Math.max(a.hi[j],v);}return a;}
for(const aspect of [16/9,16/10,21/9,9/16]){
 const {d,O,C,I}=boot(aspect),all=Array.from({length:d.MAX_MODULE_ID+1},(_,i)=>d.plan(i));
 let prev=[],cycles=0,transitions=0,patches=0,robots=0,checks=0,revealChecks=0,short=0,pairHits=0,maxWaves=0,unsafeLarge=0,clothChecks=0;
 while(d.batch.completedAt(cycles)<d.MAX_MODULE_ID){
 const done=d.batch.completedAt(cycles),groups=d.batch.groupsAt(cycles),installed=all.slice(0,done+1),next=C.make(installed,null,groups);
 const z0=d.forecastScale(done,aspect),z1=d.forecastScale(groups.at(-1).endId,aspect),hh=Math.max(z0,z1),routes=O.make(groups,installed,{entryDistance:()=>hh*6+12});
 if(prev.map(x=>x.key).join('|')===next.map(x=>x.key).join('|')){cycles++;continue;}
 const tr=I.plan(prev,next,{obstacles:installed,incoming:groups,routes});transitions++;
 maxWaves=Math.max(maxWaves,tr.waves);unsafeLarge+=tr.patches.filter(x=>!x.route&&x.area>.015).length;patches+=tr.patches.length;robots+=tr.patches.filter(x=>x.route).length;short+=tr.patches.filter(x=>x.area<.015).length;
 let last=0;
 for(const t of [0,.1,.22,.32,.43,.57,.71,.82,.94,1]){
 const f=I.sample(tr,t),items=[...f.meshes.filter(x=>x.temporary),...f.robots],b=items.map(bounds),activeArea=f.meshes.filter(x=>x.key.startsWith('cover-install-new')).reduce((a,x)=>a+x.data.length,0);
 for(let j=0;j<b.length;j++){for(const o of tr.obstacles){checks++;if(overlap(b[j],o))throw Error('robot intersects installed/approach '+cycles+' '+t+' '+items[j].key);}
 for(let k=0;k<j;k++){if(items[j].patchId===items[k].patchId)continue;if(overlap(b[j],b[k]))throw Error('parallel crew collision '+cycles+' '+t+' '+items[j].patchId+' '+items[k].patchId);}}
 for(const x of f.meshes.filter(x=>x.key.startsWith('cover-install-new')))for(let i=0;i<x.data.length;i+=27){
 const a={lo:[0,1,2].map(j=>Math.min(x.data[i+j],x.data[i+j+9],x.data[i+j+18])+x.pos[j]),hi:[0,1,2].map(j=>Math.max(x.data[i+j],x.data[i+j+9],x.data[i+j+18])+x.pos[j])};
 for(const o of tr.obstacles){clothChecks++;if(overlap(a,o))throw Error('inflating cloth touches installed/approach '+cycles+' '+t+' '+x.face);}
 }
 const q=f.meshes.filter(x=>x.key.startsWith('cover-install-new')).map(x=>x.data.length).reduce((a,b)=>a+b,0);if(t===0&&q)throw Error('new cloth popped');if(t===1&&f.meshes!==next)throw Error('final not exact');revealChecks++;
 }
 prev=next;cycles++;
 }
 console.log(JSON.stringify({aspect,profile:d.layoutProfile,cycles,transitions,patches,robots,short,checks,revealChecks,pairHits,maxWaves,unsafeLarge,clothChecks}));
}
