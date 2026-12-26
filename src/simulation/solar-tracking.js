(function(global){
'use strict';
const RAD=Math.PI/180,LIMIT=50*RAD,STEP=0,MAX_RATE=8*RAD,EPS=1e-5;
const geometryCache=new Map(),boundsCache=new Map(),states=new Map();
const add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function orient(v,axis){
 const [x,y,z]=v;
 switch(axis){case '-x':return[-x,y,-z];case 'y':return[-y,x,z];case '-y':return[y,-x,z];case 'z':return[-z,y,x];case '-z':return[z,y,-x];default:return[x,y,z];}
}
function axisOf(m){return (m.direction<0?'-':'')+(m.axis||'x');}
function components(data){
 const N=data.length/27,parent=new Int32Array(N),rank=new Uint8Array(N),map=new Map();
 for(let i=0;i<N;i++)parent[i]=i;
 function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
 function join(a,b){a=root(a);b=root(b);if(a===b)return;if(rank[a]<rank[b]){const c=a;a=b;b=c;}parent[b]=a;if(rank[a]===rank[b])rank[a]++;}
 for(let i=0;i<N;i++)for(let j=0;j<3;j++){
  const k=i*27+j*9,key=Math.round(data[k]*1e5)+','+Math.round(data[k+1]*1e5)+','+Math.round(data[k+2]*1e5),prev=map.get(key);
  if(prev===undefined)map.set(key,i);else join(prev,i);
 }
 const result=new Map();
 for(let i=0;i<N;i++){
  const k=root(i);if(!result.has(k))result.set(k,{ids:[],lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]});
  const c=result.get(k);c.ids.push(i);
  for(let j=0;j<3;j++)for(let a=0;a<3;a++){const v=data[i*27+j*9+a];c.lo[a]=Math.min(c.lo[a],v);c.hi[a]=Math.max(c.hi[a],v);}
 }
 return [...result.values()].map(c=>({...c,center:c.lo.map((v,i)=>(v+c.hi[i])/2),span:c.lo.map((v,i)=>c.hi[i]-v)}));
}
function bounds(data){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<data.length;i+=9)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],data[i+j]);hi[j]=Math.max(hi[j],data[i+j]);}return {lo,hi};}
function baseGeometry(m){
 const axis=axisOf(m),variant=Math.abs(Number(m.id)||0)%2,key=variant+':'+axis;
 if(geometryCache.has(key))return geometryCache.get(key);
 const local=OrbitModels.make('solar',variant,3),raw=OrbitModels.makeOriented('solar',variant,3,axis);
 const sets={fixed:[],negative:[],positive:[]};
 for(const c of components(local)){
  const z=c.center[2],shaft=c.span[0]<.22&&c.span[1]<.23&&c.span[2]>2.5;
  const key=Math.abs(z)<1.15||shaft?'fixed':z<0?'negative':'positive';
  sets[key].push(...c.ids);
 }
 const result={key,axis,groups:[]};
 for(const [name,ids] of Object.entries(sets)){
  ids.sort((a,b)=>a-b);
  const localData=new Float32Array(ids.length*27),data=new Float32Array(ids.length*27);
  for(let i=0;i<ids.length;i++){localData.set(local.subarray(ids[i]*27,ids[i]*27+27),i*27);data.set(raw.subarray(ids[i]*27,ids[i]*27+27),i*27);}
  result.groups.push({name,key:'solar-track:'+key+':'+name,data,local:localData,ids,box:bounds(localData)});
 }
 geometryCache.set(key,result);return result;
}
function sunWorld(t,camera){
 const s=global.OrbitBackground&&typeof global.OrbitBackground.sunAt==='function'?global.OrbitBackground.sunAt(t):[0,.342,.94];
 if(!camera||!camera.eye)return norm(s);
 const eye=norm(camera.eye),right=norm(cross(Math.abs(eye[1])>.9999?[0,0,1]:[0,1,0],eye)),up=norm(cross(eye,right));
 return norm(add(add(mul(right,s[0]),mul(up,s[1])),mul(eye,s[2])));
}
function desired(m,t,camera){
 const s=sunWorld(t,camera),axis=axisOf(m),x=dot(s,orient([1,0,0],axis)),y=dot(s,orient([0,1,0],axis));
 if(Math.hypot(x,y)<.08)return 0;
 const side=Math.tanh(y/.13),theta=Math.atan2(-x*side,Math.abs(y)+.055);
 return clamp(theta,-LIMIT,LIMIT);
}
function rotate(v,a){
 const c=Math.cos(a),s=Math.sin(a);return [c*v[0]-s*v[1],s*v[0]+c*v[1],v[2]];
}
function worldBox(local,angle,axis,pos){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let x of [local.lo[0],local.hi[0]])for(let y of [local.lo[1],local.hi[1]])for(let z of [local.lo[2],local.hi[2]]){
  const p=add(orient(rotate([x,y,z],angle),axis),pos);
  for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j]);}
 }
 return {lo,hi};
}
function sweepBox(local,a0,a1,axis,pos){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],l=Math.min(a0,a1),h=Math.max(a0,a1);
 for(const x of [local.lo[0],local.hi[0]])for(const y of [local.lo[1],local.hi[1]])for(const z of [local.lo[2],local.hi[2]]){
  const A=orient([x,y,0],axis),B=orient([-y,x,0],axis),C=orient([0,0,z],axis);
  for(let k=0;k<3;k++){const f=a=>A[k]*Math.cos(a)+B[k]*Math.sin(a)+C[k]+pos[k],p=f(l),q=f(h);let mn=Math.min(p,q),mx=Math.max(p,q),u=Math.atan2(B[k],A[k]);for(let j=Math.ceil((l-u)/Math.PI);j<=Math.floor((h-u)/Math.PI);j++){const v=f(u+j*Math.PI);mn=Math.min(mn,v);mx=Math.max(mx,v);}lo[k]=Math.min(lo[k],mn);hi[k]=Math.max(hi[k],mx);}
 }
 return {lo,hi};
}
function intersects(a,b){return a.lo.every((v,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(v,b.lo[i])>EPS);}
function obs(src,m){
 const arr=src instanceof Map?[...src.values()]:Array.isArray(src)?src:src&&typeof src==='object'?Object.values(src):[];
 const out=[];
 for(const p of arr){
  if(!p||p.id===m.id)continue;
  const b=p.worldBounds||p.bounds;
  if(b&&Array.isArray(b.lo)&&Array.isArray(b.hi))out.push(b);
  else if([p.x,p.y,p.z].every(Number.isFinite))out.push({lo:[p.x-1.59,p.y-1.59,p.z-1.59],hi:[p.x+1.59,p.y+1.59,p.z+1.59]});
 }
 return out;
}
function range(m,geometry,neighbors){
 const pos=[m.x||0,m.y||0,m.z||0],wings=geometry.groups.filter(g=>g.name!=='fixed'),all=obs(neighbors,m);
 const reachBoxes=wings.map(g=>{
  const l=g.box.lo,h=g.box.hi;
  const reach=Math.max(Math.hypot(l[0],l[1]),Math.hypot(h[0],h[1]),Math.hypot(l[0],h[1]),Math.hypot(h[0],l[1]));
  return worldBox({lo:[-reach,-reach,l[2]],hi:[reach,reach,h[2]]},0,geometry.axis,pos);
 });
 const near=all.filter(b=>reachBoxes.some(q=>intersects(q,b)));
 const stamp=near.map(b=>b.lo.concat(b.hi).map(v=>v.toFixed(4)).join(',')).sort().join(';');
 const key=[m.id,m.x,m.y,m.z,geometry.key,stamp].join(':');
 if(boundsCache.has(key))return boundsCache.get(key);
 const safe=(a,b=a)=>wings.every(g=>{const sweep=sweepBox(g.box,a,b,geometry.axis,pos);return !near.some(p=>intersects(sweep,p));});
 const limits=[0,0];
 if(safe(0))for(let n=0;n<2;n++){
  const sign=n?1:-1;
  for(let k=1;k<=Math.round(LIMIT/RAD);k++){
   const a=k*RAD*sign;
   if(!safe(limits[n],a))break;
   limits[n]=a;
  }
 }
 const result={min:limits[0],max:limits[1],safe:safe(0),near:near.length};
 if(boundsCache.size>256)boundsCache.clear();boundsCache.set(key,result);return result;
}
function frame(m,level,t,installed=[],camera=null){
 if(!m||m.type!=='solar'||level<3)return null;
 t=Number.isFinite(t)?t:0;
 const geometry=baseGeometry(m),limit=range(m,geometry,installed),key=[m.id,m.x,m.y,m.z,geometry.key].join(':'),target=limit.safe?clamp(desired(m,t,camera),limit.min,limit.max):0;
 let st=states.get(key);
 if(!st){st={angle:0,t};states.set(key,st);if(states.size>512)states.delete(states.keys().next().value);}
 const dt=clamp(t-st.t,0,.10),initial=st.angle;
 if(dt>0){const eased=(target-st.angle)*(1-Math.exp(-2.2*dt));st.angle+=clamp(eased,-MAX_RATE*dt,MAX_RATE*dt);}
 st.angle=clamp(st.angle,limit.min,limit.max);st.t=t;
 const pos=[m.x||0,m.y||0,m.z||0],hingeAxis=orient([0,0,1],geometry.axis),result=geometry.groups.map(group=>{
  const fixed=group.name==='fixed',angle=fixed?0:st.angle;return {key:group.key,data:group.data,pos:pos.slice(),rotationY:0,scale:[1,1,1],part:group.name,angle,rawAngle:angle,hinge:fixed?null:{axis:hingeAxis,angle},safe:limit.safe};
 });
 result.angle=st.angle;result.target=target;result.limit=limit;result.safetyCorrection=Math.abs(st.angle-initial)>MAX_RATE*dt+1e-7;return result;
}
function sweep(m,a,b){const g=baseGeometry(m),pos=[m.x||0,m.y||0,m.z||0];return g.groups.filter(x=>x.name!=='fixed').map(x=>sweepBox(x.box,a,b,g.axis,pos));}
function inspect(m,installed=[]){const g=baseGeometry(m);return {groups:g.groups.map(x=>({name:x.name,indices:x.ids.slice(),triangles:x.data.length/27,box:x.box})),limit:range(m,g,installed)};}
function reset(){states.clear();}
global.OrbitSolarTracking={frame,inspect,desired,reset,geometry:baseGeometry,sweep,maxRate:MAX_RATE,step:STEP};
})(typeof window!=='undefined'?window:globalThis);
