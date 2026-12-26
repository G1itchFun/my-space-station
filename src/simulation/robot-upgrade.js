(function(g){
'use strict';
const EPS=1e-5,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)},add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>mul(a,1/(len(a)||1)),mix=(a,b,p)=>add(a,mul(sub(b,a),p)),dist=(a,b)=>len(sub(a,b));
const AX=['x','y','z'],DIRS=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const bounds=data=>g.OrbitCourierRoute?.boxRaw?g.OrbitCourierRoute.boxRaw(data):localBounds(data);
function localBounds(data){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=0;i<data.length;i+=9)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],data[i+j]);hi[j]=Math.max(hi[j],data[i+j]);}return {lo,hi};}
const shift=(b,p)=>({lo:add(b.lo,p),hi:add(b.hi,p)}),union=(a,b)=>({lo:a.lo.map((x,i)=>Math.min(x,b.lo[i])),hi:a.hi.map((x,i)=>Math.max(x,b.hi[i]))});
const overlap=(a,b)=>g.OrbitCourierRoute?.overlap?g.OrbitCourierRoute.overlap(a,b,EPS):a.lo.every((x,i)=>Math.min(a.hi[i],b.hi[i])-Math.max(x,b.lo[i])>EPS);
const sweep=(b,a,c)=>union(shift(b,a),shift(b,c)),origin=m=>Array.isArray(m.pos)?m.pos.slice():[m.x||0,m.y||0,m.z||0],axisOf=m=>(m.direction<0?'-':'')+(m.axis||'x'),dirAxis=d=>d.findIndex(x=>Math.abs(x)>.5);
function boxOf(m){const b=m?.worldBounds||m?.bounds;if(b?.lo&&b?.hi)return b;const p=origin(m);return {lo:p.map(x=>x-1.59),hi:p.map(x=>x+1.59)};}
function list(src){if(src instanceof Map)return [...src.values()];if(Array.isArray(src))return src;return src&&typeof src==='object'?Object.values(src):[];}
function componentBoxes(raw){
 const count=raw.length/27,parents=new Int32Array(count),seen=new Map(),out=new Map();for(let i=0;i<count;i++)parents[i]=i;
 function find(a){while(a!==parents[a]){parents[a]=parents[parents[a]];a=parents[a];}return a;}
 for(let i=0;i<count;i++)for(let j=0;j<3;j++){let k=i*27+j*9,key=[raw[k],raw[k+1],raw[k+2]].map(x=>Math.round(x*1e5)).join(','),prev=seen.get(key);if(prev!==undefined){const a=find(prev),b=find(i);if(a!==b)parents[b]=a;}else seen.set(key,i);}
 for(let i=0;i<count;i++){const k=find(i);if(!out.has(k))out.set(k,{lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]});const b=out.get(k);for(let t=0;t<3;t++)for(let j=0;j<3;j++){const x=raw[i*27+t*9+j];b.lo[j]=Math.min(b.lo[j],x);b.hi[j]=Math.max(b.hi[j],x);}}
 return [...out.values()];
}
const compMemo=new Map(),robotMemo=new Map(),cargoMemo=new Map(),boundMemo=new Map(),poseMemo=new Map();
function levelOf(m,opts){const x=typeof opts.levelOf==='function'?opts.levelOf(m):typeof opts.levelAt==='function'?opts.levelAt(m.id):m.level;if(Number.isFinite(x))return Math.max(1,Math.min(3,Math.floor(x)));return 3;}
function installedBox(m,opts){
 if(!g.OrbitModels.types.includes(m.type)||(!opts.levelOf&&!opts.levelAt&&!Number.isFinite(m.level)))return boxOf(m);
 const l=levelOf(m,opts),k=m.type+':'+(m.id%2)+':'+axisOf(m)+':'+l;
 if(!boundMemo.has(k))boundMemo.set(k,bounds(g.OrbitModels.makeOriented(m.type,m.id,l,axisOf(m))));
 return shift(boundMemo.get(k),origin(m));
}
function baseComponents(m,level){const key=m.type+':'+(m.id%2)+':'+axisOf(m)+':'+level;if(!compMemo.has(key))compMemo.set(key,componentBoxes(g.OrbitModels.makeOriented(m.type,m.id,level,axisOf(m))));return compMemo.get(key).map(b=>shift(b,origin(m)));}
function incomingBoxes(items,out=[]){for(const m of items||[]){if(m?.modules){for(const p of m.modules){const b=boxOf(p),q={lo:b.lo.slice(),hi:b.hi.slice()};for(let i=0;i<3;i++){if(m.vector?.[i]>.5)q.hi[i]=Infinity;else if(m.vector?.[i]<-.5)q.lo[i]=-Infinity;}out.push(q);}}else if(m?.worldBounds||m?.bounds)out.push(boxOf(m));}return out;}
function routeBoxes(routes,out){for(const r of routes||[])for(const s of r.segments||[])for(const m of r.group?.modules||[])out.push(sweep(boxOf(m),s.a,s.b));return out;}
function inflate(obs,shape,margin=.025){return obs.map(b=>({lo:b.lo.map((x,i)=>x-shape.hi[i]-margin),hi:b.hi.map((x,i)=>x-shape.lo[i]+margin)}));}
function segmentHit(a,b,o){let t0=0,t1=1;for(let i=0;i<3;i++){const d=b[i]-a[i],lo=o.lo[i]+EPS,hi=o.hi[i]-EPS;if(Math.abs(d)<EPS){if(a[i]<=lo||a[i]>=hi)return false;continue;}let x=(lo-a[i])/d,y=(hi-a[i])/d;if(x>y)[x,y]=[y,x];t0=Math.max(t0,x);t1=Math.min(t1,y);if(t1<=t0)return false;}return t1>0&&t0<1&&t1-t0>EPS;}
function lineClear(a,b,obs){return !obs.some(o=>segmentHit(a,b,o)||a.every((x,i)=>x>o.lo[i]+EPS&&x<o.hi[i]-EPS)||b.every((x,i)=>x>o.lo[i]+EPS&&x<o.hi[i]-EPS));}
const pathClear=(p,obs)=>p.every((v,i)=>!i||lineClear(p[i-1],v,obs)),pathLen=p=>p.reduce((n,x,i)=>n+(i?dist(x,p[i-1]):0),0),compact=p=>p.filter((x,i)=>!i||dist(x,p[i-1])>EPS);
function shortcut(p,obs){const a=[p[0]];let i=0;while(i<p.length-1){let j=p.length-1;while(j>i+1&&!lineClear(p[i],p[j],obs))j--;a.push(p[j]);i=j;}return compact(a);}
function cruise(start,end,boxes){
 if(lineClear(start,end,boxes))return compact([start,end]);
 let best=null,bestLen=Infinity;
 function consider(p){p=compact(p);const n=pathLen(p);if(n>=bestLen||!pathClear(p,boxes))return;best=shortcut(p,boxes);bestLen=pathLen(best);}
 for(const perm of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]){const p=[start],q=start.slice();for(const i of perm){q[i]=end[i];p.push(q.slice());}consider(p);}
 for(let i=0;i<3;i++){
 const v=[start[i],end[i],Math.min(start[i],end[i])-1.2,Math.max(start[i],end[i])+1.2];
 for(const b of boxes){if(Number.isFinite(b.lo[i]))v.push(b.lo[i]-.12);if(Number.isFinite(b.hi[i]))v.push(b.hi[i]+.12);}
 const vals=[...new Set(v.map(x=>Math.round(x*1e3)/1e3))].sort((a,b)=>Math.abs(a-start[i])+Math.abs(a-end[i])-Math.abs(b-start[i])-Math.abs(b-end[i])).slice(0,20);
 for(const k of vals){const a=start.slice(),b=end.slice();a[i]=k;b[i]=k;consider([start,a,b,end]);for(const j of [0,1,2].filter(x=>x!==i)){const c=a.slice();c[j]=b[j];consider([start,a,c,b,end]);}}
 }
 if(best)return best;
 const step=1.1,lo=start.map((x,i)=>Math.min(x,end[i])-7),hi=start.map((x,i)=>Math.max(x,end[i])+7);
 for(const b of boxes)for(let i=0;i<3;i++){if(Number.isFinite(b.lo[i]))lo[i]=Math.min(lo[i],Math.max(b.lo[i]-step,Math.min(start[i],end[i])-16));if(Number.isFinite(b.hi[i]))hi[i]=Math.max(hi[i],Math.min(b.hi[i]+step,Math.max(start[i],end[i])+16));}
 const dims=lo.map((x,i)=>Math.ceil((hi[i]-x)/step)+1),node=p=>p.map((x,i)=>Math.round((x-lo[i])/step)),point=k=>k.map((x,i)=>lo[i]+x*step),valid=k=>k.every((x,i)=>x>=0&&x<dims[i]),key=k=>k.join(','),open=[],seen=new Map(),closed=new Set();let n=0,center=node(start);
 function push(k,gCost,parent){if(!valid(k))return;const id=key(k),old=seen.get(id),p=point(k);if(old&&old.g<=gCost)return;const q={id,k,p,g:gCost,f:gCost+dist(p,end),parent};seen.set(id,q);open.push(q);}
 for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++){const k=add(center,[x,y,z]),p=point(k);if(valid(k)&&lineClear(start,p,boxes))push(k,dist(start,p),null);}
 while(open.length&&n<4200){
 let at=0;for(let j=1;j<open.length;j++)if(open[j].f<open[at].f)at=j;const q=open.splice(at,1)[0];if(closed.has(q.id)||seen.get(q.id)!==q)continue;closed.add(q.id);n++;
 if(dist(q.p,end)<step*4&&lineClear(q.p,end,boxes)){const p=[end];let c=q;while(c){p.push(c.p);c=c.parent;}p.push(start);return shortcut(p.reverse(),boxes);}
 for(const d of DIRS){const k=add(q.k,d),p=point(k);if(valid(k)&&!closed.has(key(k))&&lineClear(q.p,p,boxes))push(k,q.g+step,q);}
 }
 return null;
}
function centered(group){if(cargoMemo.has(group.key))return cargoMemo.get(group.key);const raw=new Float32Array(group.data);for(let i=0;i<raw.length;i+=9)for(let j=0;j<3;j++)raw[i+j]-=group.center[j];const item={key:group.key+':robot-cargo',data:raw,box:bounds(raw),group};cargoMemo.set(group.key,item);return item;}
function robotFacing(dir,scale){
 const k=dir.join(',')+':'+scale;if(robotMemo.has(k))return robotMemo.get(k);
 const raw=g.OrbitCourier.make(),f=mul(dir,-1),up=Math.abs(f[1])>.5?[0,0,1]:[0,1,0],right=cross(f,up),out=new Float32Array(raw.length),p=g.OrbitCourier.gripPoint||[.3956,.02236,0],grip=mul(add(add(mul(f,p[0]),mul(up,p[1])),mul(right,p[2])),scale);
 for(let i=0;i<raw.length;i+=9){for(const o of [0,3])for(let j=0;j<3;j++)out[i+o+j]=f[j]*raw[i+o]+up[j]*raw[i+o+1]+right[j]*raw[i+o+2];out.set(raw.subarray(i+6,i+9),i+6);}
 const b=bounds(out),item={key:'upgrade-courier:'+k,data:out,grip,scale,bounds:{lo:mul(b.lo,scale),hi:mul(b.hi,scale)},dir};
 robotMemo.set(k,item);return item;
}
function workerCount(group,type){const span=sub(group.box.hi,group.box.lo),max=Math.max(...span);return max>=2.8?3:max>=1.65?2:type==='solar'&&group.name.startsWith('tip:')?2:1;}
function carrier(cargo,dir,count){
 const i=dirAxis(dir),sign=dir[i],other=[0,1,2].filter(x=>x!==i).sort((a,b)=>(cargo.box.hi[b]-cargo.box.lo[b])-(cargo.box.hi[a]-cargo.box.lo[a])),long=other[0],span=cargo.box.hi[long]-cargo.box.lo[long],scale=.82,r=robotFacing(dir,scale),raw=cargo.data,ext=sign>0?cargo.box.hi[i]:cargo.box.lo[i],surface=[];
 for(let j=0;j<raw.length;j+=9){if((ext-raw[j+i])*sign<=.12)surface.push([raw[j],raw[j+1],raw[j+2]]);}
 if(!surface.length)return null;
 const workers=[];let carry=cargo.box;
 for(let k=0;k<count;k++){
 const goal=count===1?0:cargo.box.lo[long]+span*(.17+.66*k/(count-1)),preferred=surface.slice().sort((a,b)=>Math.abs(a[long]-goal)+Math.abs(a[other[1]])*.35-Math.abs(b[long]-goal)-Math.abs(b[other[1]])*.35),pick=preferred.find(p=>{
 const q=p.slice();q[i]=ext+sign*.016;const pos=sub(q,r.grip),b=shift(r.bounds,pos);return !overlap(b,cargo.box)&&!workers.some(w=>overlap(b,w.box));
 });
 if(!pick)return null;
 const contact=pick.slice();contact[i]=ext+sign*.016;const pos=sub(contact,r.grip),box=shift(r.bounds,pos);workers.push({contact,pos,box,robot:r});carry=union(carry,box);
 }
 return {workers,carry,dir};
}
function sourcePorts(records,sources,m){
 const all=(list(sources).length?list(sources):records.filter(x=>['storage','shipyard','workshop','robotBay','cargo'].includes(x.type))).filter(x=>x&&x.id!==m.id);
 const out=[];
 for(const s of all){
 if(s.port&&s.outward){out.push({id:s.id??s.name,record:s,port:s.port.slice(),outward:unit(s.outward),box:s.worldBounds||s.bounds});continue;}
 if(s.pos&&!Number.isFinite(s.x)&&!s.worldBounds){for(const d of (s.outward?[s.outward]:DIRS))out.push({id:s.id??s.name,record:s,port:s.pos.slice(),outward:d,box:null});continue;}
 const c=origin(s),b=boxOf(s);
 for(const d of DIRS){const i=dirAxis(d),q=c.slice();q[i]=d[i]>0?b.hi[i]:b.lo[i];out.push({id:s.id,record:s,port:q,outward:d,box:b});}
 }
 return out;
}
function sourcePoint(port,carry,margin=.24){const d=port.outward,i=dirAxis(d),r=d[i]>0?-carry.lo[i]:carry.hi[i];return add(port.port,mul(d,Math.max(.15,r)+margin));}
function pointPath(points,p){const lengths=points.slice(1).map((x,i)=>dist(x,points[i])),total=lengths.reduce((a,b)=>a+b,0);if(total<EPS)return points.at(-1).slice();let n=clamp(p)*total;for(let i=0;i<lengths.length;i++){if(n<=lengths[i]+EPS)return mix(points[i],points[i+1],ease(n/Math.max(EPS,lengths[i])));n-=lengths[i];}return points.at(-1).slice();}
function staticSafe(shape,points,boxes,margin=.01){return pathClear(points,inflate(boxes,shape,margin));}
const vec=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite);
const sameBox=(a,b)=>a?.lo&&a?.hi&&b?.lo&&b?.hi&&a.lo.every((x,i)=>Math.abs(x-b.lo[i])<EPS&&Math.abs(a.hi[i]-b.hi[i])<EPS);
function homesOf(opts){
 const v=opts.availableRobots??opts.reservation?.robots??opts.robots??[];
 if(!Array.isArray(v))return [];
 const out=[];
 for(const r of v){
 if(!r||typeof r!=='object'||r.id==null||(!Number.isFinite(r.charge)?false:r.charge<.995)||(!Number.isFinite(r.gas)?false:r.gas<.995)||r.mode&&!['docked','ready','reserved'].includes(r.mode))continue;
 const b=r.bay||{},rest=r.rest||b.rest||r.position,mouth=r.mouth||b.mouth,dir=r.direction||b.direction,bounds=r.bounds||b.bounds,yaw=Number.isFinite(r.yaw)?r.yaw:vec(dir)?Math.atan2(-dir[2],dir[0]):NaN;
 if(!vec(rest)||!vec(mouth)||!vec(dir)||!Number.isFinite(yaw)||!bounds?.lo||!bounds?.hi||r.homeBay==null&&b.id==null)continue;
 out.push({id:r.id,homeBay:r.homeBay??b.id,rest:rest.slice(),position:rest.slice(),mouth:mouth.slice(),direction:unit(dir),yaw,bounds:{lo:bounds.lo.slice(),hi:bounds.hi.slice()},charge:Number.isFinite(r.charge)?r.charge:1,gas:Number.isFinite(r.gas)?r.gas:1});
 }
 return out;
}
function quat(f,u){
 const r=cross(f,u),m=[[f[0],u[0],r[0]],[f[1],u[1],r[1]],[f[2],u[2],r[2]]],t=m[0][0]+m[1][1]+m[2][2];let q;
 if(t>0){const a=Math.sqrt(t+1)*2;q=[(m[2][1]-m[1][2])/a,(m[0][2]-m[2][0])/a,(m[1][0]-m[0][1])/a,a/4];}
 else if(m[0][0]>m[1][1]&&m[0][0]>m[2][2]){const a=Math.sqrt(1+m[0][0]-m[1][1]-m[2][2])*2;q=[a/4,(m[0][1]+m[1][0])/a,(m[0][2]+m[2][0])/a,(m[2][1]-m[1][2])/a];}
 else if(m[1][1]>m[2][2]){const a=Math.sqrt(1+m[1][1]-m[0][0]-m[2][2])*2;q=[(m[0][1]+m[1][0])/a,a/4,(m[1][2]+m[2][1])/a,(m[0][2]-m[2][0])/a];}
 else{const a=Math.sqrt(1+m[2][2]-m[0][0]-m[1][1])*2;q=[(m[0][2]+m[2][0])/a,(m[1][2]+m[2][1])/a,a/4,(m[1][0]-m[0][1])/a];}
 return mul(q,1/(Math.hypot(...q)||1));
}
function slerp(a,b,t){let d=dot(a,b);if(d<0){b=mul(b,-1);d=-d;}if(d>.9995){const q=mix(a,b,t);return mul(q,1/(Math.hypot(...q)||1));}const x=Math.acos(Math.max(-1,Math.min(1,d))),s=Math.sin(x);return add(mul(a,Math.sin((1-t)*x)/s),mul(b,Math.sin(t*x)/s));}
function qrot(q,v){const u=q.slice(0,3),a=cross(u,v);return add(v,add(mul(a,2*q[3]),mul(cross(u,a),2)));}
function homePose(h,w,t=0){
 const scale=w?.scale||.82,step=Math.round(clamp(t)*16),k='upgrade-home-pose:'+h.yaw.toFixed(6)+':'+(w?.dir?.join(',')||'rest')+':'+step;
 if(w&&step===16)return w;
 if(poseMemo.has(k))return poseMemo.get(k);
 const raw=g.OrbitCourier.make(),f=[Math.cos(h.yaw),0,-Math.sin(h.yaw)],a=quat(f,[0,1,0]),b=w?quat(mul(w.dir,-1),Math.abs(w.dir[1])>.5?[0,0,1]:[0,1,0]):a,q=slerp(a,b,step/16),data=new Float32Array(raw.length);
 for(let i=0;i<raw.length;i+=9){data.set(qrot(q,Array.from(raw.subarray(i,i+3))),i);data.set(qrot(q,Array.from(raw.subarray(i+3,i+6))),i+3);data.set(raw.subarray(i+6,i+9),i+6);}
 const box=bounds(data),r={key:k,data,scale,bounds:{lo:mul(box.lo,scale),hi:mul(box.hi,scale)},dir:h.direction};poseMemo.set(k,r);return r;
}
function freeRobotShape(scale){let max=0;const raw=g.OrbitCourier.make();for(let i=0;i<raw.length;i+=9)max=Math.max(max,Math.hypot(raw[i],raw[i+1],raw[i+2])*scale);return{lo:[-max,-max,-max],hi:[max,max,max]};}
function homeLeg(h,w,goal,obs){
 const at=homePose(h,w,0),free=freeRobotShape(w.scale),other=obs.filter(b=>!sameBox(b,h.bounds));
 for(const out of [0,.14,.32,.52]){
 const mouth=add(h.mouth,mul(h.direction,out)),egress=compact([h.rest,h.mouth,mouth]);
 if(!staticSafe(at.bounds,egress,other,.006))continue;
 for(const gap of [.72,1.05,1.6,.42]){
 const approach=add(goal,mul(w.dir,gap)),final=[approach,goal];
 if(!staticSafe(w.bounds,final,obs,.008))continue;
 const middle=cruise(mouth,approach,inflate(obs,free,.025));if(!middle)continue;
 const sections=[egress,middle,final],lengths=sections.map(pathLen),durations=lengths.map((x,i)=>Math.max(.12,x/(i===1?1.8:1.05)));
 return {home:h,goal,sections,lengths,durations,length:lengths.reduce((a,b)=>a+b,0),duration:durations.reduce((a,b)=>a+b,0),dir:w.dir,scale:w.scale};
 }
 }
 return null;
}
function permutations(n){const out=[];function visit(p){if(p.length===n){out.push(p);return;}for(let j=0;j<n;j++)if(!p.includes(j))visit([...p,j]);}visit([]);return out;}
function homeCrew(part,homes,obstacles){
 if(!homes.length)return null;
 const workers=part.carrier.workers,chosen=homes.slice(0,workers.length),goals=workers.map(w=>add(part.crewStart,w.pos)),parkedBase=chosen.map(h=>h.bounds),rack=part.rack?shift(bounds(part.rack.data),part.rack.pos):null;
 const obs=[...obstacles,...parkedBase,shift(part.cargo.box,part.sourcePos)];if(rack)obs.push(rack);
 for(const order of permutations(workers.length)){
 let total=0,legs=[],parked=[],ok=true;
 for(const index of order){const w=workers[index],l=homeLeg(chosen[index],w.robot,goals[index],[...obs,...parked]);if(!l){ok=false;break;}l.worker=index;l.offset=total;total+=l.duration;legs.push(l);parked.push(shift(w.robot.bounds,goals[index]));}
 if(!ok)continue;
 const usage={},poses={};
 for(const l of legs){
 const w=workers[l.worker],distance=l.length*2+dist(part.crewStart,part.sourcePos)+part.distance+pathLen(part.returnPoints);
 const duration=total*2+Math.max(4.4,2.4+part.distance*.10+pathLen(part.returnPoints)*.08);
 const charge=.055+distance*.004+duration*.00065,gas=.045+distance*.0045+duration*.0002;
 if(charge>Math.min(l.home.charge,.995)-.12+EPS||gas>Math.min(l.home.gas,.995)-.12+EPS){ok=false;break;}
 usage[l.home.id]={charge,gas,distance};poses[l.home.id]={pos:l.home.rest.slice(),yaw:l.home.yaw};
 }
 if(ok)return {legs,duration:total,usage,poses,order};
 }
 return null;
}
function homeRobot(l,w,phase,returning=false){
 const t=clamp(phase)*l.duration,u=returning?l.duration-t:t,ds=l.durations,ss=l.sections;let j=0,a=u;
 while(j<ds.length-1&&a>ds[j]){a-=ds[j];j++;}
 const p=clamp(a/ds[j]),pos=pointPath(ss[j],p),blend=j===0?0:j===2?1:p,mesh=homePose(l.home,w,blend);
 return {...mesh,pos,rotationY:0,scale:[mesh.scale,mesh.scale,mesh.scale],id:l.home.id,homeBay:l.home.homeBay,yaw:j===0?l.home.yaw:Math.atan2(w.dir[2],-w.dir[0]),task:'upgrade',phase:returning?'home-return':'home-departure',pulse:phase>0&&phase<1?.5:0,payloadAttached:false};
}
function homeFrame(part,t,returning){
 const H=part.home,out=[];
 for(const l of H.legs){const w=part.carrier.workers[l.worker].robot,offset=returning?H.duration-l.offset-l.duration:l.offset,p=clamp((t-offset)/l.duration);out.push(homeRobot(l,w,p,returning));}
 return out;
}
function rackFor(part,obstacles){
 const s=part.source,dir=s.outward,i=dirAxis(dir),sign=dir[i],js=[0,1,2].filter(x=>x!==i),face=sign>0?part.cargo.box.lo[i]:part.cargo.box.hi[i],raw=part.cargo.data,points=[];
 for(let n=0;n<raw.length;n+=9){const p=Array.from(raw.subarray(n,n+3));if(Math.abs(p[i]-face)>.04||js.some(j=>Math.abs(p[j])>.46))continue;points.push(add(p,part.sourcePos));}
 points.sort((a,b)=>js.reduce((v,j)=>v+Math.abs(a[j]-s.port[j])-Math.abs(b[j]-s.port[j]),0));
 const data=[],railBoxes=[];
 function emitBox(b,col){const lo=b.lo,hi=b.hi,c=[[lo[0],lo[1],lo[2]],[hi[0],lo[1],lo[2]],[hi[0],hi[1],lo[2]],[lo[0],hi[1],lo[2]],[lo[0],lo[1],hi[2]],[hi[0],lo[1],hi[2]],[hi[0],hi[1],hi[2]],[lo[0],hi[1],hi[2]]];for(const q of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]])for(const t of [[q[0],q[1],q[2]],[q[0],q[2],q[3]]]){const n=unit(cross(sub(c[t[1]],c[t[0]]),sub(c[t[2]],c[t[0]])));for(const k of t)data.push(...c[k],...n,...col);}}
 for(const p of points){
 if(railBoxes.length>=2)break;
 if(railBoxes.some(b=>js.every(j=>p[j]>b.lo[j]-.10&&p[j]<b.hi[j]+.10)))continue;
 const a=p.slice(),b=p.slice();a[i]=s.port[i]+sign*.012;b[i]-=sign*.008;
 if((b[i]-a[i])*sign<.07)continue;
 const box={lo:a.map((x,j)=>j===i?Math.min(x,b[j]):x-.042),hi:a.map((x,j)=>j===i?Math.max(x,b[j]):x+.042)};
 if(obstacles.some(o=>overlap(box,o))||part.points.some((x,j)=>j&&overlap(box,sweep(part.cargo.box,part.points[j-1],x)))||part.carrier.workers.some(w=>overlap(box,sweep(w.box,part.crewStart,part.sourcePos))||part.returnPoints.some((x,j)=>j&&overlap(box,sweep(w.box,part.returnPoints[j-1],x)))))continue;
 railBoxes.push(box);emitBox(box,[.55,.58,.64]);
 }
 if(!data.length)return null;
 return {key:'upgrade-source-rack:'+part.group.key+':'+s.id+':'+part.sourcePos.map(x=>x.toFixed(4)).join(','),data:new Float32Array(data),pos:[0,0,0],rotationY:0,scale:[1,1,1],sourceId:s.id,role:'source-rack',static:true,attached:false};
}
function choosePart(group,m,from,opts,context,installedParts){
 const cargo=centered(group),count=workerCount(group,m.type),end=add(origin(m),group.center),targetBase=context.base,baseBox=context.baseBox,other=context.other,ownParts=installedParts.map(x=>shift(x.box,origin(m))),all=[...other,...ownParts],ranking=DIRS.slice().sort((a,b)=>dot(b,group.center)-dot(a,group.center));
 const inspect=context.inspect.find(x=>x.name===group.name);
 if(inspect?.safe&&inspect.dir){const d=DIRS.slice().sort((a,b)=>dot(b,inspect.dir)-dot(a,inspect.dir))[0];if(d)ranking.unshift(d);}
 const dirs=[...new Map(ranking.map(d=>[d.join(','),d])).values()];
 for(const dir of dirs){
 if(dot(dir,group.center)<-.03)continue;
 const c=carrier(cargo,dir,count);if(!c)continue;
 const i=dirAxis(dir),sign=dir[i],clearance=sign>0?baseBox.hi[i]-(end[i]+c.carry.lo[i]):end[i]+c.carry.hi[i]-baseBox.lo[i];
 const near=Math.max(.63,clearance+.18),distances=[near,Math.max(1.4,near+.5),Math.max(2.2,near+1.2)];
 for(const d of distances){
 const stage=add(end,mul(dir,d));
 const nonContact=ownParts.filter(b=>!overlap(shift(cargo.box,end),b));if(!staticSafe(c.carry,[stage,end],other,.004)||!staticSafe(cargo.box,[stage,end],nonContact,.001))continue;
 if(c.workers.some(w=>!staticSafe(w.box,[stage,end],[...targetBase,...ownParts],.004)))continue;
 const ports=context.ports.map(s=>({s,p:sourcePoint(s,c.carry)})).sort((a,b)=>dist(a.p,stage)-dist(b.p,stage));
 for(const {s,p} of ports.slice(0,32)){
 if(!staticSafe(c.carry,[p,p],[...all,baseBox],.015))continue;
 const incoming=cruise(p,stage,inflate([...all,baseBox],c.carry,.04));if(!incoming)continue;
 const stand=add(p,mul(dir,.62)),workerShapes=c.workers.map(w=>w.box);
 if(workerShapes.some(b=>!staticSafe(b,[stand,p],[...all,baseBox],.01)))continue;
 let returnSafe=true;for(const w of c.workers)if(!staticSafe(w.box,[end,stage,...incoming.slice(0,-1).reverse(),stand],[...other,...targetBase,...ownParts,shift(cargo.box,end)],.001)){returnSafe=false;break;}
 if(!returnSafe)continue;
 const part={safe:true,group,cargo,count,source:s,sourcePos:p,crewStart:stand,stage,end,dir,carrier:c,points:compact([...incoming,end]),returnPoints:compact([end,...incoming.slice().reverse(),stand]),distance:pathLen([...incoming,end]),inspect:inspect||null};part.rack=rackFor(part,[...all,baseBox]);if(context.homes.length){part.home=homeCrew(part,context.homes,[...all,baseBox]);if(!part.home)continue;}return part;
 }
 }
 }
 return {safe:false,group,count,reason:'no-clear-crew-transport',inspect:inspect||null};
}
function robotIds(opts){const v=opts.availableRobots??opts.reservation?.robots??opts.robots??0;return Array.isArray(v)?v.filter(x=>typeof x!=='object'||((!Number.isFinite(x.charge)||x.charge>=.995)&&(!Number.isFinite(x.gas)||x.gas>=.995)&&(!x.mode||['docked','ready','reserved'].includes(x.mode)))).map((x,i)=>typeof x==='object'?x.id??i:x):Array.from({length:Math.max(0,Math.min(64,Number(v)||0))},(_,i)=>i);}
function plan(m,from,to,opts={}){
 if(!g.OrbitUpgradeAnimation?.groups||!g.OrbitCourier?.make)return {safe:false,reason:'missing-geometry',parts:[],requiredRobots:0};
 const groups=g.OrbitUpgradeAnimation.groups(m,from,to),need=Math.max(0,...groups.map(x=>workerCount(x,m.type))),homes=homesOf(opts).sort((a,b)=>dist(a.rest,origin(m))-dist(b.rest,origin(m))),ids=opts.allowDetachedCrew===true?robotIds(opts):homes.map(x=>x.id);
 const fail=(reason,parts=[])=>({safe:false,reason,requiredRobots:need,parts,target:m,from,to,workerIds:ids.slice(0,need),cargoReady:!!opts.cargoReady});
 if(!groups.length)return fail('no-upgrade-parts');
 if(opts.cargoReady!==true&&!(Number(opts.kitsAvailable)>0)&&opts.reservation?.materialReady!==true)return fail('waiting-material');
 if(ids.length<need)return fail(opts.allowDetachedCrew===true?'waiting-robots':'waiting-home-bay-robots');
 const records=list(opts.records||opts.installed||[]).map(x=>x&&({...x,worldBounds:installedBox(x,opts)})).filter(Boolean),other=[];
 for(const x of records)if(x.id!==m.id){
 if(opts.precise===true&&g.OrbitModels.types.includes(x.type)&&dist(origin(x),origin(m))<9.7)other.push(...baseComponents(x,levelOf(x,opts)));
 else other.push(boxOf(x));
 }
 for(const b of opts.extraObstacles||[]){if(b?.lo&&b?.hi)other.push(b);else if(b?.worldBounds||b?.bounds)other.push(boxOf(b));}
 incomingBoxes(opts.incoming,other);routeBoxes(opts.routes,other);for(const h of homes)if(!other.some(b=>sameBox(b,h.bounds)))other.push(h.bounds);
 const base=baseComponents(m,from),baseBox=base.reduce((a,b)=>a?union(a,b):b,null),ports=sourcePorts(records,opts.sources||opts.source&&[opts.source],m);
 if(!ports.length)return fail('waiting-storage-source');
 const context={base,baseBox,ports,other,homes:homes.slice(0,need),inspect:g.OrbitUpgradeAnimation.inspect(m,from,to,records)},parts=[],installed=[];
 for(const group of groups){
 const part=choosePart(group,m,from,opts,context,installed);parts.push(part);
 if(!part.safe)return fail('blocked-part:'+group.name,parts);
 installed.push(group);
 }
 const workers=ids.slice(0,need);let total=0;
 for(const p of parts){p.begin=total;p.workDuration=Math.max(4.4,2.4+p.distance*.10+pathLen(p.returnPoints)*.08);p.duration=p.workDuration+2*(p.home?.duration||0);total+=p.duration;p.endTime=total;}
 return {safe:true,reason:null,target:m,from,to,parts,requiredRobots:need,workerIds:workers,homes:homes.slice(0,need),sourceIds:[...new Set(parts.map(p=>p.source.id))],minimumSeconds:total,total,cargoReady:true,obstacles:other,base,baseBox};
}
function partMesh(part,pos,settled=false){
 const d=settled?part.group:part.cargo,p=settled?sub(pos,part.group.center):pos;
 return {key:d.key,data:d.data,pos:p,rotationY:0,scale:[1,1,1],part:part.group.name,settled,attached:!settled,sourceId:part.source.id,static:settled};
}
function crew(p,pos,ids,phase,pulse){
 return p.carrier.workers.map((w,i)=>({...w.robot,pos:add(pos,w.pos),rotationY:0,scale:[w.robot.scale,w.robot.scale,w.robot.scale],id:ids[i],homeBay:p.home?.legs?.find(x=>x.home.id===ids[i])?.home?.homeBay,yaw:Math.atan2(w.robot.dir[2],-w.robot.dir[0]),task:'upgrade',part:p.group.name,phase,pulse,gripPoint:add(pos,w.contact),payloadAttached:phase==='transport'||phase==='install'}));
}
function sample(P,progress){
 const p=clamp(Number(progress)||0),meshes=[],robots=[];
 if(!P?.safe)return {ready:false,complete:false,meshes,robots,phase:'waiting',reason:P?.reason||'invalid'};
 const t=p*P.total;
 for(const part of P.parts){
 if(t>=part.endTime-EPS){meshes.push(partMesh(part,part.end,true));continue;}
 if(t<part.begin)break;
 const local=t-part.begin,h=part.home?.duration||0,work=part.workDuration||part.duration,ids=P.workerIds.slice(0,part.count);if(part.rack)meshes.push(part.rack);
 if(part.home&&local<h){meshes.push({...partMesh(part,part.sourcePos),attached:false,staged:true,static:true});robots.push(...homeFrame(part,local,false));return {ready:true,complete:false,meshes,robots,phase:'home-departure',sourceId:part.source.id,part:part.group.name};}
 if(part.home&&local>=h+work){meshes.push(partMesh(part,part.end,true));robots.push(...homeFrame(part,local-h-work,true));return {ready:true,complete:false,meshes,robots,phase:'home-return',sourceId:part.source.id,part:part.group.name};}
 const q=clamp((local-h)/work);
 if(q<.14){meshes.push({...partMesh(part,part.sourcePos),attached:false,staged:true,static:true});robots.push(...crew(part,mix(part.crewStart,part.sourcePos,ease(q/.14)),ids,'pickup',.65));return {ready:true,complete:false,meshes,robots,phase:'pickup',sourceId:part.source.id,part:part.group.name};}
 if(q<.66){
 const k=(q-.14)/.52,pos=pointPath(part.points,k),phase=k>.83?'install':'transport';
 meshes.push(partMesh(part,pos));robots.push(...crew(part,pos,ids,phase,.48));
 return {ready:true,complete:false,meshes,robots,phase,sourceId:part.source.id,part:part.group.name};
 }
 meshes.push(partMesh(part,part.end,true));
 if(q<.75){robots.push(...crew(part,part.end,ids,'fasten',.06));return {ready:true,complete:false,meshes,robots,phase:'fasten',sourceId:part.source.id,part:part.group.name};}
 robots.push(...crew(part,pointPath(part.returnPoints,(q-.75)/.25),ids,'return',.62));return {ready:true,complete:false,meshes,robots,phase:'return',sourceId:part.source.id,part:part.group.name};
 }
 return {ready:true,complete:p>=1-EPS,meshes,robots,phase:'complete',sourceIds:P.sourceIds};
}
function settled(P,n){return P?.safe?P.parts.slice(0,Math.max(0,n)).map(p=>partMesh(p,p.end,true)):[];}
function partSample(P,index,progress){
 if(!P?.safe||!P.parts[index])return {ready:false,complete:false,meshes:[],robots:[],phase:'waiting'};
 const part=P.parts[index],p=clamp(progress);
 if(p>=1-EPS){const robots=part.home?homeFrame(part,part.home.duration,true):[];return {ready:true,complete:true,meshes:settled(P,index+1),robots,phase:'home-docked',sourceId:part.source.id,part:part.group.name};}
 return sample(P,(part.begin+p*part.duration)/P.total);
}
function encode(P){
 if(!P?.safe)return null;
 return {version:1,moduleId:P.target.id,from:P.from,to:P.to,requiredRobots:P.requiredRobots,workerIds:P.workerIds.slice(),total:P.total,homes:P.homes||[],sourceIds:P.sourceIds.slice(),parts:P.parts.map(p=>({name:p.group.name,count:p.count,source:{id:p.source.id,port:p.source.port,outward:p.source.outward},sourcePos:p.sourcePos,crewStart:p.crewStart,stage:p.stage,end:p.end,dir:p.dir,points:p.points,returnPoints:p.returnPoints,begin:p.begin,duration:p.duration,workDuration:p.workDuration,endTime:p.endTime,distance:p.distance,home:p.home||null,workers:p.carrier.workers.map(w=>({contact:w.contact,pos:w.pos,dir:w.robot.dir,scale:w.robot.scale})),rack:p.rack?{key:p.rack.key,data:Array.from(p.rack.data),pos:p.rack.pos,sourceId:p.rack.sourceId}:null}))};
}
function decode(raw,m){
 const vec=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite),path=p=>Array.isArray(p)&&p.length>0&&p.length<200&&p.every(vec);
 if(!raw||raw.version!==1||raw.moduleId!==m?.id||![1,2].includes(raw.from)||raw.to!==raw.from+1||!Number.isFinite(raw.total)||raw.total<=0||!Array.isArray(raw.parts)||!Array.isArray(raw.workerIds))return null;
 const gs=g.OrbitUpgradeAnimation.groups(m,raw.from,raw.to);if(gs.length!==raw.parts.length)return null;
 const parts=[];
 for(let j=0;j<gs.length;j++){
 const v=raw.parts[j],group=gs[j],cargo=centered(group);
 if(v.name!==group.name||!vec(v.source?.port)||!vec(v.source?.outward)||![v.sourcePos,v.crewStart,v.stage,v.end,v.dir].every(vec)||!path(v.points)||!path(v.returnPoints)||![v.begin,v.duration,v.endTime,v.distance].every(Number.isFinite)||v.duration<=0||!Array.isArray(v.workers)||v.workers.length!==v.count||v.count!==workerCount(group,m.type)||v.endTime>raw.total+EPS||dist(v.end,add(origin(m),group.center))>1e-4||dist(v.points[0],v.sourcePos)>EPS||dist(v.points.at(-1),v.end)>EPS||dist(v.returnPoints[0],v.end)>EPS)return null;
 let carry=cargo.box;const workers=[];
 for(const w of v.workers){if(!vec(w.contact)||!vec(w.pos)||!vec(w.dir)||!Number.isFinite(w.scale)||w.scale<.5||w.scale>1.1||dirAxis(w.dir)<0)return null;const robot=robotFacing(w.dir,w.scale),box=shift(robot.bounds,w.pos);if(dist(add(w.pos,robot.grip),w.contact)>1e-4)return null;workers.push({contact:w.contact,pos:w.pos,box,robot});carry=union(carry,box);}
 if(raw.homes?.length){
 const H=v.home;if(!H||!Array.isArray(H.legs)||H.legs.length!==v.count||!Number.isFinite(H.duration)||H.duration<=0||!Number.isFinite(v.workDuration)||Math.abs(v.duration-v.workDuration-2*H.duration)>1e-4)return null;
 const used=new Set();let cursor=0;
 for(const l of H.legs){
 const h=raw.homes[l.worker],worker=workers[l.worker];if(!h||!worker||used.has(l.worker)||l.home.id!==h.id||l.home.homeBay!==h.homeBay||raw.workerIds[l.worker]!==h.id||!vec(h.rest)||!vec(h.mouth)||!Number.isFinite(h.yaw)||!Array.isArray(l.sections)||l.sections.length!==3||!l.sections.every(path)||!Array.isArray(l.durations)||l.durations.length!==3||l.durations.some(x=>!Number.isFinite(x)||x<=0)||Math.abs(l.offset-cursor)>1e-4||Math.abs(l.duration-l.durations.reduce((a,b)=>a+b,0))>1e-4||dist(l.sections[0][0],h.rest)>EPS||dist(l.sections[0].at(-1),l.sections[1][0])>EPS||dist(l.sections[1].at(-1),l.sections[2][0])>EPS||dist(l.sections[2].at(-1),add(v.crewStart,worker.pos))>EPS)return null;
 const u=H.usage?.[h.id],p=H.poses?.[h.id];if(!u||!Number.isFinite(u.charge)||!Number.isFinite(u.gas)||u.charge<0||u.gas<0||u.charge>.875+EPS||u.gas>.875+EPS||!vec(p?.pos)||dist(p.pos,h.rest)>EPS||Math.abs(p.yaw-h.yaw)>EPS)return null;
 used.add(l.worker);cursor+=l.duration;
 }
 if(Math.abs(cursor-H.duration)>1e-4)return null;
 }
 const p={...v,safe:true,group,cargo,carrier:{workers,carry,dir:v.dir},source:v.source,rack:null};
 if(v.rack&&Array.isArray(v.rack.data)&&v.rack.data.length<10000&&v.rack.data.length%27===0&&v.rack.data.every(Number.isFinite)&&vec(v.rack.pos))p.rack={...v.rack,data:new Float32Array(v.rack.data),rotationY:0,scale:[1,1,1],role:'source-rack',static:true,attached:false};
 parts.push(p);
 }
 if(parts.some((p,j)=>Math.abs(p.begin-(j?parts[j-1].endTime:0))>1e-4)||Math.abs(parts.at(-1).endTime-raw.total)>1e-4||raw.workerIds.length<Math.max(...parts.map(x=>x.count)))return null;
 return {safe:true,target:m,from:raw.from,to:raw.to,parts,requiredRobots:Math.max(...parts.map(x=>x.count)),workerIds:raw.workerIds,sourceIds:raw.sourceIds||[],homes:raw.homes||[],total:raw.total,minimumSeconds:raw.total,cargoReady:true};
}
function corridors(P,progress=0){
 if(!P?.safe)return [];
 const out=[];
 for(const p of P.parts){
 if(p.endTime<=clamp(progress)*P.total+EPS)continue;
 for(const l of p.home?.legs||[]){const shape=freeRobotShape(l.scale);for(const sec of l.sections)for(let j=1;j<sec.length;j++)out.push({...sweep(shape,sec[j-1],sec[j]),part:p.group.name,phase:'home-transit',robotId:l.home.id});}
 for(let j=1;j<p.points.length;j++)out.push({...sweep(p.carrier.carry,p.points[j-1],p.points[j]),part:p.group.name,phase:'transport'});
 for(const w of p.carrier.workers){out.push({...sweep(w.box,p.crewStart,p.sourcePos),part:p.group.name,phase:'pickup'});for(let j=1;j<p.returnPoints.length;j++)out.push({...sweep(w.box,p.returnPoints[j-1],p.returnPoints[j]),part:p.group.name,phase:'return'});}
 }
 return out;
}
g.OrbitRobotUpgrade={plan,sample,partSample,settled,workerCount,cruise,encode,decode,corridors};
})(typeof window!=='undefined'?window:globalThis);