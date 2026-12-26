(function(global){
'use strict';
const EPS=1e-5,GRID=3.2,clamp=(p,a=0,b=1)=>Math.min(b,Math.max(a,p));
const zero=[0,0,0],copy=v=>v.slice(),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(v,k)=>v.map(x=>x*k),lerp=(a,b,p)=>a.map((v,i)=>v+(b[i]-v)*p),len=v=>Math.hypot(...v),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),unit=v=>mul(v,1/len(v));
const boxOf=b=>b.worldBounds||b,overlap=(a,b)=>a.lo.every((x,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(x,b.lo[i])>EPS);
const shift=(b,o)=>({lo:add(b.lo,o),hi:add(b.hi,o)});
const sweep=(b,a,c)=>({lo:b.lo.map((v,i)=>v+Math.min(a[i],c[i])),hi:b.hi.map((v,i)=>v+Math.max(a[i],c[i]))});
const axisOf=v=>v.findIndex(x=>Math.abs(x)>.5);
function easing(p){
 p=clamp(p);
 if(p<=0||p>=1)return {progress:p,speed:0,thrust:0,stage:p?'locked':'wait'};
 const a=.23,b=.77,k=1/(1-a);
 if(p<a)return {progress:k*p*p/(2*a),speed:k*p/a,thrust:1,stage:'accelerate'};
 if(p<b)return {progress:k*(p-a/2),speed:k,thrust:0,stage:'coast'};
 return {progress:1-k*(1-p)*(1-p)/(2*a),speed:k*(1-p)/a,thrust:-1,stage:'brake'};
}
function segment(a,b,start,end){const delta=a.map((v,i)=>v-b[i]),dist=len(delta);return {a,b,start,end,dist,dir:dist?mul(delta,1/dist):copy(zero)}}
function route(g,segments,kind){return {group:g,segments,kind,safe:true,startOffset:copy(segments[0].a),breaks:[0,1,...segments.flatMap(s=>[s.start,s.end])].sort((a,b)=>a-b)}}
function sample(r,phase){
 const p=clamp(phase),ss=r.segments;
 let s=ss.find(v=>p<=v.end+1e-10)||ss.at(-1),local=clamp((p-s.start)/(s.end-s.start)),v=easing(local);
 const offset=lerp(s.a,s.b,v.progress),wait=p<s.start-1e-9;
 const locked=p>=ss.at(-1).end-1e-9;
 return {offset,dir:s.dir,thrust:wait||locked?0:v.thrust,gap:s.dist*(1-v.progress),speed:v.speed*s.dist/(s.end-s.start),stage:locked?'locked':wait?'wait':v.stage,locked,leg:ss.indexOf(s),phase:local,progress:v.progress};
}
function factory(groups,installed,opts={}){
 const grid=opts.grid||GRID,margin=opts.clearance??.35,az=.14,an=Math.hypot(az,1),sa=Math.sin(38*Math.PI/180),ca=Math.cos(38*Math.PI/180),right=opts.right||[1/an,0,-az/an],up=opts.up||[-az/an*sa,ca,-sa/an],halfWidth=Number(opts.halfHeight)*Number(opts.aspect);
 const bs=installed.map(boxOf).filter(b=>b&&Array.isArray(b.lo)&&Array.isArray(b.hi));
 const distance=(g,dir,offset)=>Math.max(grid*1.5,...g.modules.map(m=> {
 const pos={...m,x:m.x+offset[0],y:(m.y||0)+offset[1],z:m.z+offset[2]};
 return Number(opts.entryDistance?.(pos,dir))||50;
 }))+grid*g.modules.length*.45;
 function projection(b,v){let lo=0,hi=0;for(let i=0;i<3;i++){const a=v[i]*b.lo[i],c=v[i]*b.hi[i];lo+=Math.min(a,c);hi+=Math.max(a,c)}return [lo,hi]}
 function clear(r){return r.segments.every(s=>!bs.some(b=>overlap(sweep(r.group.bounds,s.a,s.b),b)))}
 function pairClear(a,b){
 const ticks=Array.from(new Set([...a.breaks,...b.breaks])).sort((x,y)=>x-y);
 for(let i=1;i<ticks.length;i++){
 const t0=ticks[i-1],t1=ticks[i],a0=sample(a,t0).offset,a1=sample(a,t1).offset,b0=sample(b,t0).offset,b1=sample(b,t1).offset;
 if(overlap(sweep(a.group.bounds,a0,a1),sweep(b.group.bounds,b0,b1)))return false;
 }
 return true;
 }
 function candidates(g,idx){
 const dir=g.vector,ax=axisOf(dir);
 if(ax!==1){const d=distance(g,dir,zero);return [route(g,[segment(mul(dir,d),copy(zero),.03,.85)],'straight')]}
 const b=g.bounds,sign=dir[1],centreZ=(b.lo[2]+b.hi[2])/2,preferred=Math.abs(centreZ)>EPS?Math.sign(centreZ):idx%2?-1:1;
 let min=grid*1.4,limit=min;
 for(const q of bs)limit=Math.max(limit,sign>0?q.hi[1]-b.lo[1]+margin:b.hi[1]-q.lo[1]+margin);
 const out=[];
 for(let i=0;i<=Math.ceil(Math.max(0,limit-min)/(grid*.55))+10;i++){
 const h=min+i*grid*.55,turn=[0,sign*h,0];
 for(const z of [preferred,-preferred])for(const x of [-z,z])for(const ratio of [.4,.55,.28]){
 const v=unit([x,0,z*ratio]),dr=dot(v,right),du=dot(v,up);
 if(Math.abs(dr)<.25||Math.abs(du/dr)>.42)continue;
 let d=distance(g,v,turn);if(Number.isFinite(halfWidth)&&halfWidth>0){const ext=projection(shift(b,turn),right),toEdge=dr>0?(halfWidth+1.2-ext[0])/dr:(-halfWidth-1.2-ext[1])/dr;d=Math.max(d,toEdge)}
 d=Math.max(d,grid*1.8/Math.abs(v[2]));
 const entry=add(turn,mul(v,d)),r=route(g,[segment(entry,turn,.03,.49),segment(turn,copy(zero),.61,.88)],'front-back');
 r.side=z;r.screenSide=x;r.height=h;r.screenSlope=Math.abs(du/dr);
 if(clear(r))out.push(r);
 }
 }
 return out;
 }
 const sets=groups.map(candidates),picked=[];
 const dfs=i=>{
 if(i===sets.length)return true;
 for(const r of sets[i]){
 if(!clear(r)||picked.some(p=>!pairClear(p,r)))continue;
 picked.push(r);if(dfs(i+1))return true;picked.pop();
 }
 return false;
 };
 if(dfs(0))return picked;
 throw Error('No collision-free pre-docking corridor for '+groups.map(g=>g.ids.join(',')).join(';'));
}
global.OrbitApproach={make:factory,sample,shift,sweep,overlap};
})(window);