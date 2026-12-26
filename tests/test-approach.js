const sourcePath=require('./source-path.cjs');
const fs=require('fs'),vm=require('vm'),path=require('path');
const names=['approach.js','station.js','service.js','batch.js','events.js','robot-1.0.0.js','cargo.js','vector-nozzle.js','thermal-blanket.js','main-1.0.0.js'];
const docs=names.map(n=>[n,fs.readFileSync(sourcePath(n),'utf8')]);
function boot(aspect){let nodes={};const element=()=>({style:{},hidden:true,textContent:'',classList:{toggle(){}},addEventListener(){},cloneNode(){return element()},replaceWith(){}});class Engine{mesh(d){if(!d.length||d.length%27)throw Error('empty mesh');return {count:d.length/9}}render(){}};
 const c={console,Date,Math,Array,Set,Map,Number,Float32Array,URLSearchParams,location:{search:'?demo=1'},performance:{now:()=>1000},innerWidth:aspect*1000,innerHeight:1000,devicePixelRatio:1,document:{body:{classList:{toggle(){}}},querySelector:s=>nodes[s]||(nodes[s]=element()),addEventListener(){}},addEventListener(){},requestAnimationFrame(){},OrbitEngine:Engine,OrbitBackground:class{render(){}},ORBIT_DEMO_DEFAULT:true};c.window=c;c.globalThis=c;vm.createContext(c);docs.forEach(([n,s])=>vm.runInContext(s,c,{filename:n}));return {d:c.orbitDebug,O:c.OrbitApproach};
}
function overlap(a,b){return a.lo.every((x,j)=>Math.min(a.hi[j],b.hi[j])-Math.max(x,b.lo[j])>1e-5);}
for(const aspect of [16/9,16/10,21/9,9/16]){
 const {d,O}=boot(aspect),all=Array.from({length:d.MAX_MODULE_ID+1},(_,i)=>d.plan(i));
 let cycles=0,vertical=0,parallel=0,checks=0,sides=[0,0],worst=0,segments=0,continuous=0,maxSlope=0,minXTravel=Infinity,minZTravel=Infinity,example=null;
 while(d.batch.completedAt(cycles)<d.MAX_MODULE_ID){
 const done=d.batch.completedAt(cycles),groups=d.batch.groupsAt(cycles),installed=all.slice(0,done+1);if(cycles>26)installed.push({id:900000,worldBounds:{lo:[-1.405,2.34,4.8],hi:[1.405,4.215,8]}});
 const z0=d.forecastScale(done,aspect),z1=d.forecastScale(groups.at(-1).endId,aspect),hh=Math.max(z0,z1);
 const r=O.make(groups,installed,{halfHeight:hh,aspect,entryDistance:(m,dir)=>{
 const az=.14,z=Math.hypot(az,1),sin=Math.sin(38*Math.PI/180),cos=Math.cos(38*Math.PI/180),right=[1/z,0,-az/z],up=[-az/z*sin,cos,-sin/z],dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
 const c=[m.x,m.y,m.z],old=all[m.id].worldBounds,local={lo:old.lo.map((x,i)=>x-[all[m.id].x,all[m.id].y,all[m.id].z][i]),hi:old.hi.map((x,i)=>x-[all[m.id].x,all[m.id].y,all[m.id].z][i])};
 const ext=v=>v.reduce((s,x,i)=>s+Math.max(Math.abs(x*local.lo[i]),Math.abs(x*local.hi[i])),0),dr=dot(dir,right),du=dot(dir,up),cr=dot(c,right),cu=dot(c,up);
 return Math.max(4.6,Math.min(Math.abs(dr)<1e-8?Infinity:(hh*aspect+ext(right)+1.2-Math.sign(dr)*cr)/Math.abs(dr),Math.abs(du)<1e-8?Infinity:(hh+ext(up)+1.2-Math.sign(du)*cu)/Math.abs(du)));
 }});
 if(r.length!==groups.length)throw Error('lost group');
 for(const x of r){segments+=x.segments.length;if(x.kind==='front-back'){
 vertical++;sides[x.side>0?0:1]++;worst=Math.max(worst,x.height);
 const a=x.segments[0],b=x.segments[1],az=.14,n=Math.hypot(az,1),rvec=[1/n,0,-az/n],uvec=[-az/n*Math.sin(38*Math.PI/180),Math.cos(38*Math.PI/180),-Math.sin(38*Math.PI/180)/n],dp=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),centre=x.group.bounds.lo.map((v,i)=>(v+x.group.bounds.hi[i])/2),screen=o=>{const p=centre.map((v,i)=>v+o[i]);return [dp(p,rvec)/(hh*aspect),dp(p,uvec)/hh]},start=screen(a.a),end=screen(a.b),final=screen(b.b),slope=Math.abs((start[1]-end[1])/(start[0]-end[0]))/aspect;
 if(Math.abs(a.dir[1])>1e-9||Math.abs(a.dir[2])<.2||Math.abs(a.dir[0])<.8||Math.abs(b.dir[1])<.999||Math.abs(b.dir[0])+Math.abs(b.dir[2])>1e-8)throw Error('wrong physical path');
 const extent=x.group.bounds.lo.map((v,i)=>(x.group.bounds.hi[i]-v)*.5).reduce((n,v,i)=>n+Math.abs(rvec[i])*v,0)/(hh*aspect);if(Math.abs(start[0])-extent<=1||Math.abs(end[0])+extent>.99||slope>.42)throw Error('bad screen path '+JSON.stringify({cycles,ids:x.group.ids,start,end,slope}));
 const wait=O.sample(x,.55);if(wait.speed||wait.thrust||wait.offset.some((v,i)=>Math.abs(v-a.b[i])>1e-9))throw Error('no alignment dwell');
 maxSlope=Math.max(maxSlope,slope);minXTravel=Math.min(minXTravel,Math.abs(a.a[0]-a.b[0]));minZTravel=Math.min(minZTravel,Math.abs(a.a[2]-a.b[2]));if(!example)example={cycle:cycles,ids:x.group.ids,start,end,final,worldEntry:a.a,worldHold:a.b,worldDock:b.b,slope,dwell:[a.end,b.start]};
 }else if(x.group.axis==='y')throw Error('vertical group direct');
 }
 if(r.length>1)parallel++;
 const ticks=Array.from(new Set([0,1,...r.flatMap(x=>x.segments.flatMap(s=>[s.start,s.end]))])).sort((a,b)=>a-b);
 for(let t=1;t<ticks.length;t++){
 const swept=r.map(x=>O.sweep(x.group.bounds,O.sample(x,ticks[t-1]).offset,O.sample(x,ticks[t]).offset));
 for(let i=0;i<swept.length;i++){
 for(const o of installed){continuous++;if(overlap(swept[i],o.worldBounds))throw Error('continuous station clip '+cycles+' '+r[i].group.ids+' with '+o.id);}
 for(let j=0;j<i;j++){continuous++;if(overlap(swept[i],swept[j]))throw Error('continuous group clip '+cycles);}
 }
 }

 for(let t=0;t<=100;t++){
 const boxes=r.map(x=>O.shift(x.group.bounds,O.sample(x,t/100).offset));
 for(let i=0;i<boxes.length;i++){
 for(const o of installed){checks++;if(overlap(boxes[i],o.worldBounds))throw Error('station clipping '+cycles+' '+r[i].group.ids+' '+t+' with '+o.id);}
 for(let j=0;j<i;j++){checks++;if(overlap(boxes[i],boxes[j]))throw Error('group clipping '+cycles+' '+t);}
 }
 }
 cycles++;
 }
 console.log(JSON.stringify({aspect,profile:d.layoutProfile,cycles,vertical,parallel,sides,segments,worst,checks,continuous,maxSlope,minXTravel,minZTravel,example}));
}
