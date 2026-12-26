(function(global){
'use strict';
const GRID=3.2,EPS=1e-5,AX=['x','y','z'];
const axisOf=v=>typeof v==='string'?AX.indexOf(v.toLowerCase()):Number.isInteger(v)&&v>=0&&v<=2?v:-1;
const pt=m=>Array.isArray(m.pos)?m.pos.map(Number):[Number(m.x),Number(m.y||0),Number(m.z)];
const near=(a,b)=>Math.abs(a-b)<=EPS, key=p=>p.map(v=>Math.round(v/EPS)).join(','), overlap=(a,b)=>a.lo.every((x,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(x,b.lo[i])>EPS);
function make(getPlan,options={}){
 if(typeof getPlan!=='function')throw Error('OrbitBatch requires a plan function');
 const grid=Number(options.grid)||GRID,startAfter=Number.isInteger(options.startAfter)?options.startAfter:24,maxGroup=Math.max(2,Math.min(3,Number(options.maxGroup)||3)),maxId=Number.isInteger(options.maxModuleId)?options.maxModuleId:Infinity;
 const indexed=[],byAddress=new Map(),byId=new Map(),cycles=[],ends=[0];
 const bins=[new Map(),new Map(),new Map()];
 function worldBox(m,p){
  if(m.worldBounds){const b=Array.isArray(m.worldBounds)?{lo:m.worldBounds[0],hi:m.worldBounds[1]}:m.worldBounds;if(b.lo&&b.hi&&b.lo.every(Number.isFinite)&&b.hi.every(Number.isFinite))return{lo:[...b.lo],hi:[...b.hi]}}
  let h=m.halfExtents||m.halfSize;if(!Array.isArray(h)||h.length!==3||!h.every(v=>Number.isFinite(v)&&v>0))h=[grid/2,grid/2,grid/2];
  return{lo:p.map((v,i)=>v-h[i]),hi:p.map((v,i)=>v+h[i])}
 }
 function read(i){
  while(indexed.length<=i){
   const j=indexed.length,m=getPlan(j);if(!m||typeof m!=='object')throw Error('Missing plan record '+j);
   const p=pt(m);if(p.length!==3||!p.every(Number.isFinite))throw Error('Invalid position at '+j);
   const id=m.id===undefined?j:m.id;if(byId.has(id)||byAddress.has(key(p)))throw Error('Duplicate plan ID/address '+j);
   let par=-1,ax=axisOf(m.axis),sgn=0;
   if(Array.isArray(m.direction)){let a=m.direction.findIndex(v=>Math.abs(v)>EPS);if(a>=0){ax=a;sgn=Math.sign(m.direction[a])}}else if(Number.isFinite(m.direction))sgn=Math.sign(m.direction);
   if(m.parent!==undefined&&m.parent!==null){const q=typeof m.parent==='object'?m.parent.id??null:m.parent;par=byId.get(q)??(Array.isArray(m.parent)?byAddress.get(key(m.parent))??-1:-1);if(par<0&&Number.isInteger(q)&&q>=0&&q<j)par=q}
   if(j&&par<0){
    if(ax<0&&Number.isFinite(m.rot))ax=Math.abs(Math.sin(m.rot))>.5?2:0;
    const candidates=[];for(let d=0;d<3;d++)if(ax<0||ax===d)for(const s of [-1,1])if(!sgn||sgn===s){let q=p.slice();q[d]-=s*grid;let prev=byAddress.get(key(q));if(prev!==undefined)candidates.push([prev,d,s])}
    if(candidates.length===1){[par,ax,sgn]=candidates[0]}
    else if(candidates.length){const hinted=candidates.filter(v=>Math.sign(p[v[1]])===v[2]);if(hinted.length===1)[par,ax,sgn]=hinted[0]}
   }
   if(j){
    if(par<0||par>=j)throw Error('Missing prior parent for module '+j);
    const dp=p.map((v,d)=>v-indexed[par].p[d]),nonzero=dp.map((v,k)=>Math.abs(v)>EPS?k:-1).filter(k=>k>=0);
    if(nonzero.length!==1||!near(Math.abs(dp[nonzero[0]]),grid))throw Error('Parent not on adjacent axial port at module '+j);
    const a=nonzero[0],s=Math.sign(dp[a]);if(ax>=0&&ax!==a||sgn&&sgn!==s)throw Error('Axis/direction mismatch at module '+j);ax=a;sgn=s;
   }
   indexed.push({idx:j,id,m,p,par,ax,sgn,b:worldBox(m,p)});byId.set(id,j);byAddress.set(key(p),j);
  }return indexed[i];
 }
 function lanes(box,axis,fn){const others=[0,1,2].filter(v=>v!==axis);const a=others[0],b=others[1];const lo=i=>Math.floor((box.lo[i]+EPS)/grid),hi=i=>Math.floor((box.hi[i]-EPS)/grid);for(let x=lo(a);x<=hi(a);x++)for(let y=lo(b);y<=hi(b);y++)fn(x+','+y)}
 function register(item){for(let a=0;a<3;a++)lanes(item.b,a,k=>{let list=bins[a].get(k);if(!list)bins[a].set(k,list=[]);list.push(item)})}
 function bounds(group){const b={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]};for(const q of group)for(let i=0;i<3;i++){b.lo[i]=Math.min(b.lo[i],q.b.lo[i]);b.hi[i]=Math.max(b.hi[i],q.b.hi[i])}return b}
 function sweep(b,a,s){const q={lo:[...b.lo],hi:[...b.hi]};if(s>0)q.hi[a]=Infinity;else q.lo[a]=-Infinity;return q}
 function obstacle(group){const head=group[0],corr=sweep(bounds(group),head.ax,head.sgn),found=new Set();let hit=null;lanes(corr,head.ax,k=>{for(const item of bins[head.ax].get(k)||[])if(!found.has(item.idx)){found.add(item.idx);if(overlap(corr,item.b)&&!hit)hit=item}});return hit}
 function chain(from,done,limit){
  if(from>maxId)return [];const head=read(from);if(head.par>done)return [];
  const arr=[head];for(let i=1;i<limit&&from+i<=maxId;i++){const q=read(from+i);if(!arr.some(a=>a.idx===q.par)||arr.some(a=>overlap(a.b,q.b)))break;arr.push(q)}
  while(arr.length>1&&obstacle(arr))arr.pop();
  return arr;
 }
 function group(arr,done){const a=arr[0],v=[0,0,0];v[a.ax]=a.sgn;const b=bounds(arr),o=obstacle(arr);return {ids:arr.map(q=>q.id),modules:arr.map(q=>q.m),axis:AX[a.ax],axisIndex:a.ax,direction:a.sgn,vector:v,anchor:indexed[a.par].id,startId:a.id,endId:arr.at(-1).id,startIndex:a.idx,endIndex:arr.at(-1).idx,size:arr.length,completedBefore:done,safe:!o,obstruction:o?o.id:null,bounds:b,corridor:sweep(b,a.ax,a.sgn)}}
 register(read(0));
 function ensure(cycle){if(!Number.isInteger(cycle)||cycle<0)throw Error('Invalid cycle');while(cycles.length<=cycle){
   const done=ends.at(-1);if(done>=maxId)return;const limit=done<startAfter?1:maxGroup,one=chain(done+1,done,limit);if(!one.length)throw Error('Batch depends on uninstalled module '+(done+1));
   const g1=group(one,done),out=[g1];let used=one.slice();
   if(done>=startAfter&&g1.safe&&options.simultaneous!==false){const two=chain(done+1+one.length,done,maxGroup);if(two.length){const g2=group(two,done);
    if(g2.safe&&g1.axisIndex===g2.axisIndex&&!overlap(g1.corridor,g2.corridor)){out.push(g2);used.push(...two)}
   }}
   for(const q of used)register(q);cycles.push(out);ends.push(done+used.length);
 }}
 function completedAt(cycle){if(!Number.isInteger(cycle)||cycle<0)throw Error('Invalid cycle');if(cycle===0)return 0;if(ends.at(-1)===maxId&&cycle>=ends.length-1)return maxId;ensure(cycle-1);return ends[cycle]??maxId}
 function groupsAt(cycle){if(ends.at(-1)===maxId&&cycle>=ends.length-1)return [];ensure(cycle);return cycles[cycle]||[]}
 function cycleAtModule(id){if(!Number.isInteger(id)||id<0||id>maxId)throw Error('Invalid module stage');while(ends.at(-1)<id)ensure(cycles.length);let lo=0,hi=ends.length-1;while(lo<hi){let m=(lo+hi)>>1;if(ends[m]<id)lo=m+1;else hi=m}return lo}
 return {completedAt,groupsAt,cycleAtModule};
}
global.OrbitBatch={make};
})(window);