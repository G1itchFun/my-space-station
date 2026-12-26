(function(g){
'use strict';
const EPS=1e-7,S=3.2,clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)},sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),unit=a=>mul(a,1/(Math.hypot(...a)||1));
const overlap=(a,b)=>a.lo.every((x,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(x,b.lo[i])>1e-5);
const axisNames=['x','y','z'],meta={right:[0,1,2,1],left:[0,-1,2,1],top:[1,1,0,2],bottom:[1,-1,0,2],front:[2,1,0,1],rear:[2,-1,0,1]};
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(36)};
const signature=c=>c.map(x=>x.key).sort().join('|');
const role=d=>d.lamp?'lamp':d.handles?'handles':d.wrap?'wrap':'cloth';
const identity=d=>d.installSource||(d.wrap?'wrap:'+String(d.key).split(':').slice(2,4).join(':'):String(d.face)+':'+role(d));
const splitCache=new WeakMap(),triKeyCache=new WeakMap();
function split(data){if(splitCache.has(data))return splitCache.get(data);const out=[];for(let i=0;i<data.length;i+=27){const t=[];for(let a=0;a<3;a++){const v=[];for(let j=0;j<9;j++)v.push(data[i+a*9+j]);t.push(v);}out.push(t);}splitCache.set(data,out);return out;}
function keyTri(t){if(triKeyCache.has(t))return triKeyCache.get(t);const k=t.map(v=>Math.round(v[0]*1e5)+','+Math.round(v[1]*1e5)+','+Math.round(v[2]*1e5)).sort().join(';');triKeyCache.set(t,k);return k;}
function extent(poly,u,v){let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;for(const p of poly){a=Math.min(a,p[u]);b=Math.max(b,p[u]);c=Math.min(c,p[v]);d=Math.max(d,p[v]);}return[a,b,c,d];}
const near=(a,b)=>Math.min(a[1],b[1])-Math.max(a[0],b[0])>EPS&&Math.min(a[3],b[3])-Math.max(a[2],b[2])>EPS;
function area(poly,u,v){let z=0;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];z+=p[u]*q[v]-p[v]*q[u];}return z*.5;}
function clip(poly,d,inside=true){
 const out=[];
 for(let i=0;i<poly.length;i++){
 const a=poly[i],b=poly[(i+1)%poly.length],x=d(a),y=d(b),A=inside?x>=-EPS:x<=EPS,B=inside?y>=-EPS:y<=EPS;
 if(A)out.push(a);
 if(A!==B&&Math.abs(x-y)>EPS)out.push(lerp(a,b,clamp(x/(x-y))));
 }
 return out;
}
function clipBoth(poly,d){const outside=[],inside=[],ds=poly.map(d);for(let i=0;i<poly.length;i++){const j=(i+1)%poly.length,a=poly[i],b=poly[j],x=ds[i],y=ds[j],ao=x<=EPS,bo=y<=EPS,ai=x>=-EPS,bi=y>=-EPS;if(ao)outside.push(a);if(ai)inside.push(a);if(Math.abs(x-y)>EPS&&(ao!==bo||ai!==bi)){const q=lerp(a,b,clamp(x/(x-y)));if(ao!==bo)outside.push(q);if(ai!==bi)inside.push(q);}}return {outside,inside};}
function subtract(poly,t,u,v){
 let remaining=poly,out=[],sign=area(t,u,v)>=0?1:-1;
 for(let i=0;i<3&&remaining.length>=3;i++){
 const a=t[i],b=t[(i+1)%3],d=p=>sign*((b[u]-a[u])*(p[v]-a[v])-(b[v]-a[v])*(p[u]-a[u]));
 const part=clipBoth(remaining,d),outside=part.outside;if(outside.length>=3&&Math.abs(area(outside,u,v))>EPS)out.push(outside);
 remaining=part.inside;
 }
 return {out,inside:remaining.length>=3&&Math.abs(area(remaining,u,v))>EPS?remaining:null};
}
function flatten(polys,recompute=false){const data=[];for(const p of polys)for(let i=1;i<p.length-1;i++){const a=p[0],b=p[i],c=p[i+1],abx=b[0]-a[0],aby=b[1]-a[1],abz=b[2]-a[2],acx=c[0]-a[0],acy=c[1]-a[1],acz=c[2]-a[2],n=[aby*acz-abz*acy,abz*acx-abx*acz,abx*acy-aby*acx],l=Math.hypot(...n);if(l<EPS)continue;if(recompute){const z=mul(n,1/l);for(const v of [a,b,c])data.push(...v.slice(0,3),...z,...v.slice(6,9));}else data.push(...a,...b,...c);}return new Float32Array(data);}
function descriptor(d,key,polys,recompute=false){const data=flatten(polys,recompute);return data.length?{...d,key,data,installSource:d.installSource||identity(d)}:null;}
const idOf=d=>d.installSource||identity(d);
function surface(old,d,seed){
 const [axis,sign,u,v]=meta[d.face],before=old.flatMap(x=>split(x.data)),exact=new Set(before.map(keyTri)),bins=new Map(),fixed=[],patches=new Map();
 const binsOf=b=>{const a=[];for(let i=Math.floor(b[0]/.8);i<=Math.floor(b[1]/.8);i++)for(let j=Math.floor(b[2]/.8);j<=Math.floor(b[3]/.8);j++)a.push(i+','+j);return a;};
 for(const p of before){const b=extent(p,u,v),item={p,b};for(const k of binsOf(b)){if(!bins.has(k))bins.set(k,[]);bins.get(k).push(item);}}
 let mark=0;
 for(const t of split(d.data)){
 if(exact.has(keyTri(t))){fixed.push(t);continue;}
 const b=extent(t,u,v),candidates=[];mark++;for(const k of binsOf(b))for(const x of bins.get(k)||[]){if(x.mark===mark)continue;x.mark=mark;if(near(x.b,b))candidates.push(x);}let rem=[t],covered=[];
 for(const oldTri of candidates){
 const next=[];
 for(const p of rem){if(!near(extent(p,u,v),oldTri.b)){next.push(p);continue;}const part=subtract(p,oldTri.p,u,v);next.push(...part.out);if(part.inside)covered.push(part.inside);}
 rem=next;if(!rem.length)break;
 }
 if(!rem.length){fixed.push(t);continue;}
 fixed.push(...covered);
 const cu=Math.round((t[0][u]/3+t[1][u]/3+t[2][u]/3)/S),cv=Math.round((t[0][v]/3+t[1][v]/3+t[2][v]/3)/S),k=cu+','+cv;
 if(!patches.has(k))patches.set(k,{id:(d.installSource||d.face)+':'+k,axis,sign,u,v,face:d.face,descriptor:d,polys:[]});
 patches.get(k).polys.push(...rem);
 }
 const items=[];
 for(const p of patches.values()){
 p.bounds=extent(p.polys.flat(),u,v);p.area=p.polys.reduce((n,a)=>n+Math.abs(area(a,u,v)),0);p.base=d.pos[axis]*sign;p.direction=1;
 if(p.area>1e-5)items.push(p);
 }
 return {fixed:descriptor(d,'cover-install-fixed:'+seed+':'+(d.installSource||d.face),fixed),patches:items};
}
function extras(old,d,seed){
 const exact=new Set(old.flatMap(x=>split(x.data)).map(keyTri)),fixed=[],fresh=[];
 for(const t of split(d.data))(exact.has(keyTri(t))?fixed:fresh).push(t);
 const b=[0,1,2].map(i=>[Math.min(...fresh.flatMap(t=>t.map(p=>p[i]))),Math.max(...fresh.flatMap(t=>t.map(p=>p[i])))]),u=b.map(x=>x[1]-x[0]).indexOf(Math.max(...b.map(x=>x[1]-x[0])));
 return {fixed:descriptor(d,'cover-install-fixed:'+seed+':'+hash(identity(d)),fixed),fresh:{descriptor:d,polys:fresh,axis:u,bounds:b[u]||[0,0]}};
}
function obstaclesOf(input,output=[],vector=null,physical=false){
 if(!input)return output;
 if(Array.isArray(input)){for(const x of input)obstaclesOf(x,output,vector,physical);return output;}
 if(input instanceof Map){for(const x of input.values())obstaclesOf(x,output,vector,physical);return output;}
 if(Array.isArray(input.modules))return obstaclesOf(input.modules,output,input.vector||vector,physical);
 const b=input.worldBounds||input.bounds||input;
 if(b.lo&&b.hi){const q={lo:[...b.lo],hi:[...b.hi]};if(physical&&input.id!==undefined)q.moduleId=input.id;if(vector)for(let i=0;i<3;i++){if(vector[i]>.5)q.hi[i]=Infinity;if(vector[i]<-.5)q.lo[i]=-Infinity;}output.push(q);}
 return output;
}
function bound(data,scale=1){const b={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]};for(let i=0;i<data.length;i+=9)for(let j=0;j<3;j++){b.lo[j]=Math.min(b.lo[j],data[i+j]*scale);b.hi[j]=Math.max(b.hi[j],data[i+j]*scale);}return b;}
function shiftBounds(b,p){return {lo:add(b.lo,p),hi:add(b.hi,p)}}
function union(a,b){return {lo:a.lo.map((x,i)=>Math.min(x,b.lo[i])),hi:a.hi.map((x,i)=>Math.max(x,b.hi[i]))}}
const sweep=(b,a,c)=>union(shiftBounds(b,a),shiftBounds(b,c));
const robotCache=new Map(),rollCache=new Map();
function orientData(raw,f,up){
 const z=cross(f,up),data=new Float32Array(raw.length);
 for(let i=0;i<raw.length;i+=9)for(const j of [0,3]){
 const p=raw.subarray(i+j,i+j+3);
 for(let k=0;k<3;k++)data[i+j+k]=f[k]*p[0]+up[k]*p[1]+z[k]*p[2];
 if(j===3)data.set(unit(Array.from(data.subarray(i+3,i+6))),i+3);
 if(j===0)data.set(raw.subarray(i+6,i+9),i+6);
 }
 return data;
}
function robotFor(p){
 if(!g.OrbitCourier?.make)return null;
 const key='cover-courier:'+p.face;if(robotCache.has(key))return robotCache.get(key);
 let normal=[0,0,0],up=[0,0,0];normal[p.axis]=p.sign;up[p.v]=1;const forward=mul(normal,-1),raw=orientData(g.OrbitCourier.make(),forward,up),scale=.82,grip=add(mul(forward,(g.OrbitCourier.gripPoint?.[0]||.3956)*scale),mul(up,(g.OrbitCourier.gripPoint?.[1]||.02236)*scale));
 const item={key,data:raw,scale:[scale,scale,scale],grip,normal,bounds:bound(raw,scale)};robotCache.set(key,item);return item;
}
function rollFor(p,stage){
 const key='cover-fabric-roll:'+p.face+':'+stage;if(rollCache.has(key))return rollCache.get(key);
 const data=[],r=.14-.009*stage,L=.94,N=10,ax=p.v,side=[0,1,2].filter(i=>i!==ax),P=(t,j)=>{const q=[0,0,0];q[ax]=t;q[side[0]]=Math.cos(j*Math.PI*2/N)*r;q[side[1]]=Math.sin(j*Math.PI*2/N)*r;return q;};
 function emit(a,b,c,col,outside){
 let n=cross(sub(b,a),sub(c,a)),mid=mul(add(add(a,b),c),1/3);if(dot(n,outside??mid)<0){[b,c]=[c,b];n=mul(n,-1);}n=unit(n);for(const q of [a,b,c])data.push(...q,...n,...col);
 }
 for(let j=0;j<N;j++){
 const a=P(-L/2,j),b=P(-L/2,j+1),c=P(L/2,j+1),d=P(L/2,j),col=[36/255,81/255,184/255];
 emit(a,b,c,col);emit(a,c,d,col);
 for(const side of [-1,1]){const center=[0,0,0],n=[0,0,0];center[ax]=side*L/2;n[ax]=side;emit(center,P(center[ax],j),P(center[ax],j+1),[36/255,81/255,184/255],n);}
 }
 const raw=new Float32Array(data),item={key,data:raw,bounds:bound(raw)};rollCache.set(key,item);return item;
}
function route(p,opts,obstacles){
 if(p.descriptor?.adjacent){const hull=Array.isArray(opts.adjacentHullVolumes)?opts.adjacentHullVolumes:[],ids=new Set(hull.map(b=>b.moduleId));obstacles=obstacles.filter(b=>!ids.has(b.moduleId)).concat(hull,opts.adjacentObstacles||[]);}
 const rb=robotFor(p);if(!rb)return null;
 const roll=rollFor(p,0),carry=union(roll.bounds,shiftBounds(rb.bounds,mul(rb.grip,-1))),[l,h,b,t]=p.bounds,normal=rb.normal,span=h-l;
 let faceH=-Infinity;for(const poly of p.polys)for(const x of poly)faceH=Math.max(faceH,x[p.axis]*p.sign+p.base);
 const safe=(a,b)=>{const l0=carry.lo[0]+Math.min(a[0],b[0]),l1=carry.lo[1]+Math.min(a[1],b[1]),l2=carry.lo[2]+Math.min(a[2],b[2]),h0=carry.hi[0]+Math.max(a[0],b[0]),h1=carry.hi[1]+Math.max(a[1],b[1]),h2=carry.hi[2]+Math.max(a[2],b[2]);for(const q of obstacles)if(Math.min(h0,q.hi[0])-Math.max(l0,q.lo[0])>1e-5&&Math.min(h1,q.hi[1])-Math.max(l1,q.lo[1])>1e-5&&Math.min(h2,q.hi[2])-Math.max(l2,q.lo[2])>1e-5)return false;return true;},pos=(u,v,j)=>{const a=[0,0,0];a[p.axis]=p.sign*(faceH+j);a[p.u]=u;a[p.v]=v;return a;};
 for(const delta of [.18,.28,.40,.65,1,1.55,2.4,3.2,4.2])for(const margin of [.13,.42,.72,1,1.25])for(const dir of [1,-1])for(const f of [.5,.3,.7,.15,.85,-.16,1.16,-.32,1.32]){
 const inset=Math.min(margin,span*.48),a=l+inset,z=h-inset,v=b+(t-b)*f,start=pos(dir>0?a:z,v,delta),end=pos(dir>0?z:a,v,delta);
 if(!safe(start,end))continue;
 for(const offset of [.80,1.35,2]){
 const source=add(start,mul(normal,offset)),dest=add(end,mul(normal,offset));
 if(safe(source,start)&&safe(end,dest))return {robot:rb,source,start,end,dest,dir,safe:true,rollBounds:roll.bounds,carry,envelope:union(union(sweep(carry,source,start),sweep(carry,start,end)),sweep(carry,end,dest))};
 }
 }
 return null;
}
function plan(previous,target,opts={}){
 const old=new Map();
 for(const d of previous||[]){if(d.temporary)continue;const k=idOf(d);if(!old.has(k))old.set(k,[]);old.get(k).push(d);}
 const seed=hash(signature(previous||[])+'>>'+signature(target||[])),fixed=[],patches=[],other=[],obstacles=obstaclesOf(opts.obstacles||[],[],null,true);
 obstaclesOf(opts.incoming||[],obstacles);
 if(Array.isArray(opts.routes))for(const r of opts.routes)for(const s of r.segments||[])for(const m of r.group?.modules||[]){const b=m.worldBounds;if(b)obstacles.push(sweep(b,s.a,s.b));}
 for(const d of target||[]){
 const oldItems=old.get(idOf(d))||[];
 if(oldItems.some(x=>x.key===d.key)){fixed.push(d);continue;}
 if(role(d)==='cloth'&&meta[d.face]){
 const s=surface(oldItems,d,seed);if(s.fixed)fixed.push(s.fixed);for(const p of s.patches){p.route=route(p,opts,obstacles);if(p.route)p.direction=p.route.dir;patches.push(p);}
 }else{
 const s=extras(oldItems,d,seed);if(s.fixed)fixed.push(s.fixed);if(s.fresh.polys.length)other.push(s.fresh);
 }
 }
 const bundled=[];for(const p of patches){if(!p.descriptor.adjacent||p.descriptor.moduleType!=='robotBay')continue;const role=p.descriptor.bundleRole,preferred=p.descriptor.portY<0?'lower':'upper',candidates=patches.filter(q=>q.descriptor.moduleId===p.descriptor.moduleId&&['upper','lower'].includes(q.descriptor.bundleRole)&&q.route&&q!==p),parent=candidates.find(q=>q.descriptor.bundleRole===preferred)||candidates[0];if(!parent)continue;if(role==='side'||(['upper','lower'].includes(role)&&!p.route)){p.bundle=parent;p.bundleKind=role==='side'?'side':'opposite';p.bundleDirection=parent.descriptor.bundleRole==='lower'?1:-1;p.route=null;const pts=p.polys.flat();p.vertical=[Math.min(...pts.map(x=>x[1])),Math.max(...pts.map(x=>x[1]))];p.crossAxis=p.descriptor.portAxis==='x'?2:0;p.transverse=[Math.min(...pts.map(x=>x[p.crossAxis])),Math.max(...pts.map(x=>x[p.crossAxis]))];bundled.push(p);}}
 const waves=[];
 for(const p of patches){if(p.bundle)continue;
 let w=0;
 if(p.route&&p.area>.015){while(waves[w]?.some(x=>x.route&&overlap(x.route.envelope,p.route.envelope))||(p.descriptor.adjacent&&(waves[w]||[]).length>=4)||(waves[w]?.some(x=>x.descriptor.adjacent)&&(waves[w]||[]).length>=4))w++;if(!waves[w])waves[w]=[];waves[w].push(p);}
 p.wave=w;
 }
 for(const p of bundled)p.wave=p.bundle.wave;const pending=patches.filter(p=>p.descriptor.adjacent&&!p.route&&!p.bundle),blockedModules=[...new Set(pending.map(p=>p.descriptor.moduleId))],blocked=new Set(blockedModules),effective=target.filter(d=>!d.adjacent||!blocked.has(d.moduleId)).concat((previous||[]).filter(d=>d.adjacent&&blocked.has(d.moduleId)&&!d.temporary));const cleanPatches=patches.filter(p=>!p.descriptor.adjacent||!blocked.has(p.descriptor.moduleId)),cleanFixed=fixed.filter(d=>!d.adjacent||!blocked.has(d.moduleId)).concat((previous||[]).filter(d=>d.adjacent&&blocked.has(d.moduleId)&&!d.temporary)),cleanOther=other.filter(x=>!x.descriptor.adjacent||!blocked.has(x.descriptor.moduleId));return {seed,target:effective,fixed:cleanFixed,patches:cleanPatches,other:cleanOther,blockedModules,bundled:bundled.length,pending:pending.map(p=>p.id),ready:pending.length===0,waves:Math.max(1,waves.length),stageCache:new Map(),steps:Math.max(8,Math.min(32,Number(opts.steps)||20)),obstacles,active:cleanPatches.length>0||cleanOther.length>0};
}
function robotSample(p,phase){
 const r=p.route;if(!r)return null;
 let pos,stage,pulse;
 if(phase<.22){pos=lerp(r.source,r.start,smooth(phase/.22));stage=0;pulse=.65;}
 else if(phase<.70){const k=smooth((phase-.22)/.48);pos=lerp(r.start,r.end,k);stage=Math.min(9,Math.floor(k*10));pulse=.24;}
 else if(phase<.92){pos=r.end;stage=10;pulse=.14;}
 else{pos=lerp(r.end,r.dest,smooth((phase-.92)/.08));stage=10;pulse=.65;}
 const rb=r.robot,robotPos=sub(pos,rb.grip),yaw=Math.atan2(rb.normal[2],-rb.normal[0]);
 return {robot:{...rb,pos:robotPos,rotationY:0,yaw,pulse,temporary:true,patchId:p.id,role:'cover-robot'},roll:stage<10?{...rollFor(p,stage),pos,rotationY:0,scale:[1,1,1],temporary:true,patchId:p.id,role:'cover-roll'}:null};
}
function sample(p,phase){
 const t=clamp(phase),meshes=[],robots=[];
 if(!p.active||t>=1){return {meshes:p.target,robots,active:false,blocked:!!p.blockedModules?.length,blockedModules:p.blockedModules||[],patches:p.patches.length,safeRobots:p.patches.filter(x=>x.route).length}}
 meshes.push(...p.fixed);
 const facePieces=new Map(),waveT=t*p.waves;
 let totalProgress=0;
 for(const d of p.patches){
 const local=clamp(waveT-d.wave),amount=d.bundle?(d.bundleKind==='opposite'?smooth((local-.82)/.10):smooth((local-.70)/.12)):smooth((local-.22)/.48),q=Math.round(amount*p.steps),progress=q/p.steps,qi=Math.round((d.bundle?smooth((local-.92)/.06):smooth((local-.70)/.22))*p.steps),inflate=qi/p.steps;
 totalProgress+=progress;
 const key=d.descriptor.installSource||d.face;if(!facePieces.has(key))facePieces.set(key,{d,items:[],stages:[]});const face=facePieces.get(key);face.stages.push(q+'i'+qi);if(progress>0)face.items.push({d,progress,inflate});
 if(d.route&&d.area>.015&&waveT>=d.wave&&waveT<d.wave+1){const e=robotSample(d,local);if(e){robots.push(e.robot);if(e.roll)meshes.push(e.roll);}}
 }
 for(const [face,item] of facePieces){
 const key='cover-install-new:'+p.seed+':'+face+':'+item.stages.join('-');let mesh=p.stageCache.get(key);
 if(!p.stageCache.has(key)){
 const polys=[];
 for(const {d,progress,inflate} of item.items){
 const threshold=d.direction>0?d.bounds[0]+(d.bounds[1]-d.bounds[0])*progress:d.bounds[1]-(d.bounds[1]-d.bounds[0])*progress;
 const a=progress>=1?d.polys:d.polys.flatMap(x=>{if(d.bundleKind==='opposite'){const [l,h]=d.transverse,w=(h-l)*progress*.5,k=d.crossAxis;return [clip(x,v=>l+w-v[k],true),clip(x,v=>v[k]-(h-w),true)];}return [d.bundle?clip(x,v=>d.bundleDirection>0?d.vertical[0]+(d.vertical[1]-d.vertical[0])*progress-v[1]:v[1]-(d.vertical[1]-(d.vertical[1]-d.vertical[0])*progress),true):clip(x,v=>d.direction*(threshold-v[d.u]),true)];}).filter(x=>x.length>=3&&Math.abs(area(x,d.u,d.v))>EPS);
 const [lo,hi,bo,to]=d.bounds,wu=Math.max(EPS,hi-lo),wv=Math.max(EPS,to-bo);
 const deformed=inflate>=1?a:a.map(poly=>poly.map(x=>{const y=x.slice(),du=Math.min((x[d.u]-lo)/wu,(hi-x[d.u])/wu),dv=Math.min((x[d.v]-bo)/wv,(to-x[d.v])/wv),w=smooth(Math.min(du,dv)*5),z=x[d.axis]*d.sign,flat=Math.min(z,.032);y[d.axis]=d.sign*(z-(z-flat)*w*(1-inflate));return y;}));
 polys.push(...deformed);
 }
 mesh=descriptor(item.d.descriptor,key,polys,true);if(mesh)mesh.static=false;p.stageCache.set(key,mesh);
 }
 if(mesh)meshes.push(mesh);
 }
 const progress=totalProgress/Math.max(1,p.patches.length);
 const extra=smooth((t-.90)/.10),k=Math.round(extra*p.steps)/p.steps;
 if(k>0)for(const x of p.other){
 const key='cover-install-extra:'+p.seed+':'+hash(identity(x.descriptor))+':'+Math.round(k*p.steps);let d=p.stageCache.get(key);if(!p.stageCache.has(key)){const q=x.bounds[0]+(x.bounds[1]-x.bounds[0])*k,polys=k>=1?x.polys:x.polys.map(t=>clip(t,v=>q-v[x.axis],true)).filter(t=>t.length>=3);d=descriptor(x.descriptor,key,polys);if(d)d.static=false;p.stageCache.set(key,d);}if(d)meshes.push(d);
 }
 return {meshes,robots,active:true,patches:p.patches.length,safeRobots:p.patches.filter(x=>x.route).length,progress};
}
function create(defaults={}){
 let current=null,last=null,start=0,transition=null,lastTime=-Infinity;
 function frame(target,now,opts={}){
 const config={...defaults,...opts},duration=Math.max(.4,Number(config.duration)||5),key=signature(target);
 if(current===null||now<lastTime-1e-6||now-lastTime>duration*3){current=key;last=target;transition=null;lastTime=now;return {meshes:target,robots:[],active:false,patches:0,safeRobots:0};}
 if(key!==current){const from=transition?sample(transition,(now-start)/duration).meshes.filter(d=>!d.temporary):last;transition=plan(from,target,config);start=now;current=key;last=target;}
 lastTime=now;
 if(!transition)return {meshes:target,robots:[],active:false,patches:0,safeRobots:0};
 const r=sample(transition,(now-start)/duration);if(!r.active)transition=null;return r;
 }
 return {frame,reset(){current=null;last=null;transition=null;lastTime=-Infinity;}};
}
g.OrbitCoverInstall={create,plan,sample};
})(typeof window!=='undefined'?window:globalThis);