const sourcePath=require('./source-path.cjs');
const fs=require('fs'),vm=require('vm'),path=require('path');
const names=['approach.js','approach-turn.js','station.js','service.js','batch.js','events.js','robot-1.0.0.js','cargo.js','vector-nozzle.js','thermal-blanket.js','main-1.0.0.js'];
const docs=names.map(n=>[n,fs.readFileSync(sourcePath(n),'utf8')]);
function boot(aspect){let nodes={};const element=()=>({style:{},hidden:true,textContent:'',classList:{toggle(){}},addEventListener(){},cloneNode(){return element()},replaceWith(){}});class Engine{mesh(d){if(!d.length||d.length%27)throw Error('empty mesh');return {count:d.length/9}}render(){}};
 const c={console,Date,Math,Array,Set,Map,Number,Float32Array,URLSearchParams,location:{search:'?demo=1'},performance:{now:()=>1000},innerWidth:aspect*1000,innerHeight:1000,devicePixelRatio:1,document:{body:{classList:{toggle(){}}},querySelector:s=>nodes[s]||(nodes[s]=element()),addEventListener(){}},addEventListener(){},requestAnimationFrame(){},OrbitEngine:Engine,OrbitBackground:class{render(){}},ORBIT_DEMO_DEFAULT:true};c.window=c;c.globalThis=c;vm.createContext(c);docs.forEach(([n,s])=>vm.runInContext(s,c,{filename:n}));return {d:c.orbitDebug,O:c.OrbitApproach,T:c.OrbitApproachTurn};
}
function overlap(a,b){return a.lo.every((x,j)=>Math.min(a.hi[j],b.hi[j])-Math.max(x,b.lo[j])>1e-5);}
for(const aspect of [16/9,16/10,21/9,9/16]){
 const {d,O,T}=boot(aspect),all=Array.from({length:d.MAX_MODULE_ID+1},(_,i)=>d.plan(i));
 let cycles=0,vertical=0,horizontal=0,turned=0,full90=0,under50=0,straight=0,minVertical=Infinity,minHorizontal=Infinity,raised=0,checks=0,continuous=0,parallel=0,stationHits=0,pairHits=0,rotationFrames=0,angles={},example=null;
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
 const turns=T.make(r,installed,{halfHeight:hh,aspect});if(turns.length!==r.length)throw Error('turn lost group');
 if(turns.length>1)parallel++;
 for(const p of turns){
  const deg=Math.round(Math.abs(p.angleMax)*180/Math.PI),vert=p.vertical;
  if(vert){vertical++;minVertical=Math.min(minVertical,deg);if(deg===90)full90++;if(deg<50)under50++;if(p.route.height>(r[turns.indexOf(p)].height||0)+1e-6)raised++;}
  else{horizontal++;minHorizontal=Math.min(minHorizontal,deg);}
  if(deg)turned++;else straight++;
  angles[(vert?'Y':'H')+deg]=(angles[(vert?'Y':'H')+deg]||0)+1;
  const st=T.sample(p,0),mid=T.sample(p,(p.start+p.end)/2),end=T.sample(p,p.end),locked=T.sample(p,1);
  if(Math.abs(end.angle)>1e-8||Math.abs(locked.angle)>1e-8)throw Error('not aligned');
  if(vert&&deg&&(!mid.turning||mid.speed!==0||mid.thrust!==0))throw Error('turn not stationary');
  for(const m of p.route.group.modules){const q=T.position(locked,[m.x,m.y,m.z]);if(q.some((x,i)=>Math.abs(x-[m.x,m.y,m.z][i])>1e-7))throw Error('final position not exact');}
  if(vert&&deg&&!example)example={cycle:cycles,ids:p.route.group.ids,degrees:deg,centre:p.centre,axis:p.axis,start:p.start,end:p.end,hold:p.route.segments[0].b,midAngle:mid.angle*180/Math.PI};
 }
 const ticks=T.ticks(turns);
 for(let t=1;t<ticks.length;t++){
  const swept=turns.map(p=>T.sweep(p,ticks[t-1],ticks[t]));
  for(let i=0;i<swept.length;i++){
   for(const o of installed){continuous++;if(overlap(swept[i],o.worldBounds)){stationHits++;throw Error('continuous station clip '+cycles+':'+turns[i].route.group.ids+' vs '+o.id);}}
   for(let j=0;j<i;j++){continuous++;if(overlap(swept[i],swept[j])){pairHits++;throw Error('continuous pair clip '+cycles);}}
  }
 }
 for(let k=0;k<=40;k++){
  const t=k/40,boxes=turns.map(p=>T.sweep(p,t,t));if(turns.some(p=>T.sample(p,t).turning))rotationFrames++;
  for(let i=0;i<boxes.length;i++){for(const o of installed){checks++;if(overlap(boxes[i],o.worldBounds))throw Error('sample station clip '+cycles);}
   for(let j=0;j<i;j++){checks++;if(overlap(boxes[i],boxes[j]))throw Error('sample group clip '+cycles);}
  }
 }
 cycles++;
 }
 console.log(JSON.stringify({aspect,profile:d.layoutProfile,cycles,vertical,horizontal,turned,full90,under50,straight,minVertical,minHorizontal,raised,parallel,checks,continuous,rotationFrames,stationHits,pairHits,angles,example}));
}
