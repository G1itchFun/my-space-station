const sourcePath=require('./source-path.cjs');
const fs=require('fs'),vm=require('vm'),path=require('path');
const names=['core-cover.js','approach-1.1.0.js','station.js','service.js','batch.js','events.js','robot-1.0.0.js','cargo.js','vector-nozzle.js','thermal-blanket.js','main-1.0.0.js'];
const docs=names.map(n=>[n,fs.readFileSync(sourcePath(n),'utf8')]);
function boot(aspect){let nodes={};const element=()=>({style:{},hidden:true,textContent:'',classList:{toggle(){}},addEventListener(){},cloneNode(){return element()},replaceWith(){}});class Engine{mesh(d){if(!d.length||d.length%27)throw Error('empty mesh');return {count:d.length/9}}render(){}};
 const c={console,Date,Math,Array,Set,Map,Number,Float32Array,URLSearchParams,location:{search:'?demo=1'},performance:{now:()=>1000},innerWidth:aspect*1000,innerHeight:1000,devicePixelRatio:1,document:{body:{classList:{toggle(){}}},querySelector:s=>nodes[s]||(nodes[s]=element()),addEventListener(){}},addEventListener(){},requestAnimationFrame(){},OrbitEngine:Engine,OrbitBackground:class{render(){}},ORBIT_DEMO_DEFAULT:true};c.window=c;c.globalThis=c;vm.createContext(c);docs.forEach(([n,s])=>vm.runInContext(s,c,{filename:n}));return {d:c.orbitDebug,O:c.OrbitApproach,C:c.OrbitCoreCover};
}
function overlap(a,b){return a.lo.every((x,j)=>Math.min(a.hi[j],b.hi[j])-Math.max(x,b.lo[j])>1e-5);}
for(const aspect of [16/9,16/10,21/9,9/16]){
 const {d,O,C}=boot(aspect),all=Array.from({length:d.MAX_MODULE_ID+1},(_,i)=>d.plan(i));
 let clothChecks=0;let cycles=0,vertical=0,parallel=0,checks=0,sides=[0,0],worst=0,segments=0;
 while(d.batch.completedAt(cycles)<d.MAX_MODULE_ID){
 const done=d.batch.completedAt(cycles),groups=d.batch.groupsAt(cycles),installed=all.slice(0,done+1);
 const z0=d.forecastScale(done,aspect),z1=d.forecastScale(groups.at(-1).endId,aspect),hh=Math.max(z0,z1);
 const r=O.make(groups,installed,{entryDistance:(m,dir)=>{
 const az=.14,z=Math.hypot(az,1),sin=Math.sin(38*Math.PI/180),cos=Math.cos(38*Math.PI/180),right=[1/z,0,-az/z],up=[-az/z*sin,cos,-sin/z],dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
 const c=[m.x,m.y,m.z],old=all[m.id].worldBounds,local={lo:old.lo.map((x,i)=>x-[all[m.id].x,all[m.id].y,all[m.id].z][i]),hi:old.hi.map((x,i)=>x-[all[m.id].x,all[m.id].y,all[m.id].z][i])};
 const ext=v=>v.reduce((s,x,i)=>s+Math.max(Math.abs(x*local.lo[i]),Math.abs(x*local.hi[i])),0),dr=dot(dir,right),du=dot(dir,up),cr=dot(c,right),cu=dot(c,up);
 return Math.max(4.6,Math.min(Math.abs(dr)<1e-8?Infinity:(hh*aspect+ext(right)+1.2-Math.sign(dr)*cr)/Math.abs(dr),Math.abs(du)<1e-8?Infinity:(hh+ext(up)+1.2-Math.sign(du)*cu)/Math.abs(du)));
 }});
 if(r.length!==groups.length)throw Error('lost group');
 const covers=C.make(installed,null,groups),cloth=[];
 for(const c of covers)for(let i=0;i<c.data.length;i+=27){
 const lo=[0,1,2].map(j=>Math.min(c.data[i+j],c.data[i+j+9],c.data[i+j+18])+c.pos[j]);
 const hi=[0,1,2].map(j=>Math.max(c.data[i+j],c.data[i+j+9],c.data[i+j+18])+c.pos[j]);
 cloth.push({lo,hi});
 }
 for(const v of cloth){
 for(const m of installed){clothChecks++;if(overlap(v,m.worldBounds))throw Error('cloth intersects installed '+cycles+' '+m.id);}
 for(const route of r)for(const g of route.segments)for(const m of route.group.modules){clothChecks++;if(overlap(v,O.sweep(m.worldBounds,g.a,g.b)))throw Error('cloth intersects docking '+cycles+' '+m.id+' '+JSON.stringify({v,g}));}
 }

 for(const x of r){segments+=x.segments.length;if(x.kind==='front-back'){
 vertical++;sides[x.side>0?0:1]++;worst=Math.max(worst,x.height);
 if(Math.abs(x.segments[0].dir[2])<.999||Math.abs(x.segments[1].dir[1])<.999)throw Error('wrong path');
 }else if(x.group.axis==='y')throw Error('vertical group direct');
 }
 if(r.length>1)parallel++;
 for(let t=0;t<=100;t++){
 const boxes=r.map(x=>O.shift(x.group.bounds,O.sample(x,t/100).offset));
 for(let i=0;i<boxes.length;i++){
 for(const o of installed){checks++;if(overlap(boxes[i],o.worldBounds))throw Error('station clipping '+cycles+' '+r[i].group.ids+' '+t+' with '+o.id);}
 for(let j=0;j<i;j++){checks++;if(overlap(boxes[i],boxes[j]))throw Error('group clipping '+cycles+' '+t);}
 }
 }
 cycles++;
 }
 console.log(JSON.stringify({aspect,profile:d.layoutProfile,cycles,vertical,parallel,sides,segments,worst,checks,clothChecks}));
}
