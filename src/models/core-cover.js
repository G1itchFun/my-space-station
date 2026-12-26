(function(global){
'use strict';
const S=3.2,J=S/2,E=S+J,D=1.62,BASE=S+D,R=.42,HR=.12,HEM=.065,STEPS=5,memo=new Map(),cornerMemo=new Map();
const addr=(u,v,w)=>[u,v,w].join(','),grid=x=>Math.round(Number(x)/S);
const faces=[{a:0,s:1,u:2,v:1,n:'right'},{a:0,s:-1,u:2,v:1,n:'left'},{a:1,s:1,u:0,v:2,n:'top'},{a:1,s:-1,u:0,v:2,n:'bottom'},{a:2,s:1,u:0,v:1,n:'front'},{a:2,s:-1,u:0,v:1,n:'rear'}];
function records(src){
 if(src instanceof Map)return [...src.values()].flatMap(records);
 if(Array.isArray(src))return src.flatMap(records);
 if(src&&Array.isArray(src.modules))return records(src.modules);
 if(src&&typeof src==='object'&&Number.isFinite(src.x)&&Number.isFinite(src.y)&&Number.isFinite(src.z))return [src];
 if(src&&typeof src==='object')return Object.values(src).flatMap(records);
 return [];
}
function occupancy(src,removedId){
 const occ=new Map();
 for(const m of records(src))if(m.id!==removedId)occ.set(addr(grid(m.x),grid(m.y),grid(m.z)),m);
 return occ;
}
function cellsFor(occ,active,f){
 const cells=new Map(),holes=[];
 for(const [key,m] of occ){
 if(m.type!=='verticalHub')continue;
 const p=key.split(',').map(Number);
 if(Math.max(...p.map(Math.abs))>1||p[f.a]!==f.s)continue;
 const u=p[f.u],v=p[f.v],q=p.slice();q[f.a]+=f.s;
 const neighbor=occ.get(addr(...q))||active.get(addr(...q)),b=neighbor?.worldBounds;
 if(neighbor){
 if(b?.lo&&b?.hi){
 const relief=f.n==='right'&&neighbor.type==='storage'&&q[0]===2&&q[1]===0&&q[2]===0?.105:0,margin=.022+relief;
 holes.push([b.lo[f.u]-margin,b.hi[f.u]+margin,b.lo[f.v]-margin,b.hi[f.v]+margin]);
 }
 else holes.push([u*S-.60,u*S+.60,v*S-.60,v*S+.60]);
 }
 cells.set(addr(u,v),{u,v});
 }
 return {f,cells,holes};
}
function value(u,v){return .055+.018*Math.sin(u*1.22+v*.42)+.014*Math.cos(v*1.55-u*.21)+.009*Math.sin(u*2.6-v*.7);}
function envelope(V,u,v){
 const q=Math.max(0,1-(u/E)**2)*Math.max(0,1-(v/E)**2),d=Math.min(1,...V.holes.map(r=>Math.min(1,dist2(u,v,r)/.72)));
 const fade=d*d*(3-2*d);
 return value(u,v)+.185*q**.8*fade;
}
function rounded(u,v){
 const ax=Math.abs(u),ay=Math.abs(v),q=E-R;
 if(ax<=q||ay<=q)return [u,v];
 const x=ax-q,y=ay-q,d=Math.hypot(x,y);
 return d<=R?[u,v]:[Math.sign(u)*(q+x*R/d),Math.sign(v)*(q+y*R/d)];
}
function shade(u,v,hem,plane){
 const k=.021*Math.sin(u*.83+v*.54)+.016*Math.cos(v*1.25-u*.32)+.006*Math.sin(u*2.6-v*.7)-(hem?.035:0);
 let c=[.47,.63,.82];
 if(u<-3.52&&v>-3.52&&v<3.52)c=[.16,.43,.83];
 if(u>2.56&&u<3.9&&v<-3.52)c=[.39,.64,.91];
 if((plane==='front'||plane==='right'||plane==='rear')&&u>.3&&u<1.7&&v>3.52)c=[.24,.50,.84];
 if((plane==='top'||plane==='bottom'||plane==='left')&&u>.3&&u<1.7&&v<-3.52)c=[.24,.50,.84];
 return c.map(x=>x+k);
}
function boundsRecords(src,removedId){
 const list=[];
 function push(v,dir=null){
 if(v instanceof Map){for(const m of v.values())push(m,dir);return;}
 if(Array.isArray(v)){for(const m of v)push(m,dir);return;}
 if(v&&Array.isArray(v.modules)){for(const m of v.modules)push(m,v.vector||dir);return;}
 const b=v?.worldBounds;
 if(v?.id!==removedId&&b?.lo&&b?.hi)list.push({lo:b.lo.slice(),hi:b.hi.slice(),dir});
 }
 push(src);return list;
}
function rectsFor(all,f,moving){
 const lo=BASE+.002,hi=BASE+.48,rects=[];
 for(const b of all){
 const a=f.s>0?b.lo[f.a]:-b.hi[f.a],z=f.s>0?b.hi[f.a]:-b.lo[f.a],d=moving?(b.dir?.[f.a]||0)*f.s:0;
 if(!(d>0?a<hi:d<0?z>lo:a<hi&&z>lo))continue;
 const r=[b.lo[f.u]-.022,b.hi[f.u]+.022,b.lo[f.v]-.022,b.hi[f.v]+.022];
 if(r[0]<E&&r[1]>-E&&r[2]<E&&r[3]>-E)rects.push(r);
 }
 return rects;
}
const stamp=rects=>rects.map(r=>r.map(x=>x.toFixed(6)).join(',')).sort().join(';'),unique=a=>a.sort((x,y)=>x-y).filter((x,i,z)=>!i||x-z[i-1]>1e-7);
const dist2=(x,y,r)=>Math.hypot(Math.max(r[0]-x,0,x-r[1]),Math.max(r[2]-y,0,y-r[3]));
function normal(p,q,r){
 const a=q.map((x,i)=>x-p[i]),b=r.map((x,i)=>x-p[i]);return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
}
function tri(data,p,q,r,col,axis,sign){
 let n=normal(p,q,r),l=Math.hypot(...n);
 if(l<1e-10||n[axis]*sign<=0)return;
 for(const v of [p,q,r])data.push(...v,...n.map(x=>x/l),...col);
}
function build(V){
 const {f,cells,holes,rects,key}=V,data=[],p0=[0,0,0],has=(u,v)=>cells.has(addr(u,v));
 p0[f.a]=f.s*BASE;
 const point=(u,v)=>{const [a,b]=rounded(u,v),p=[0,0,0];p[f.a]=f.s*envelope(V,a,b);p[f.u]=a;p[f.v]=b;return p;};
 const flip=normal(point(0,0),point(0,1),point(1,1))[f.a]*f.s<0;
 function cuts(lo,hi,extras){return unique([...Array.from({length:STEPS+1},(_,i)=>lo+(hi-lo)*i/STEPS),lo+HEM,hi-HEM,...extras.filter(x=>x>lo&&x<hi)]);}
 for(const {u,v} of cells.values()){
 const ox=u*S,oy=v*S,near=rects.filter(r=>r[0]<ox+J&&r[1]>ox-J&&r[2]<oy+J&&r[3]>oy-J),open=holes.filter(r=>r[0]-HR<ox+J&&r[1]+HR>ox-J&&r[2]-HR<oy+J&&r[3]+HR>oy-J);
 const extra=(i,j,offset)=>open.flatMap(r=>[r[i]-HR,r[i]-HR*.5,r[i],r[j],r[j]+HR*.5,r[j]+HR].map(x=>x-offset));
 const xs=cuts(-J,J,[...near.flatMap(r=>[r[0]-ox,r[1]-ox]),...extra(0,1,ox)]),ys=cuts(-J,J,[...near.flatMap(r=>[r[2]-oy,r[3]-oy]),...extra(2,3,oy)]);
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
 const x0=xs[i],x1=xs[i+1],y0=ys[j],y1=ys[j+1],xm=(x0+x1)/2,ym=(y0+y1)/2;
 if(near.some(r=>ox+xm>r[0]&&ox+xm<r[1]&&oy+ym>r[2]&&oy+ym<r[3])||open.some(r=>dist2(ox+xm,oy+ym,r)<HR))continue;
 const outer=(u===-1&&xm<-J+HEM)||(u===1&&xm>J-HEM)||(v===-1&&ym<-J+HEM)||(v===1&&ym>J-HEM);
 const col=shade(ox+xm,oy+ym,outer,f.n),a=point(ox+x0,oy+y0),b=point(ox+x0,oy+y1),c=point(ox+x1,oy+y1),d=point(ox+x1,oy+y0);
 if(flip){tri(data,a,c,b,col,f.a,f.s);tri(data,a,d,c,col,f.a,f.s);}
 else{tri(data,a,b,c,col,f.a,f.s);tri(data,a,c,d,col,f.a,f.s);}
 }
 }
 return {key,data:new Float32Array(data),pos:p0,rotationY:0,covered:[...cells.values()],face:f.n,axis:f.a,sign:f.s};
}
function handles(V){
 const {f,cells,holes,rects}=V,key=V.key+':handles';
 if(memo.has(key))return memo.get(key);
 const data=[],p0=[0,0,0],locations=[],spots=[[-2.8,.75],[2.8,-.75],[-.95,-.78],[.95,.78],[-.8,2.8],[.8,-2.8],[-2.85,2.6],[2.85,-2.6]];
 p0[f.a]=f.s*BASE;
 function box(u0,u1,v0,v1,n0,n1,color){
 const lo=[0,0,0],hi=[0,0,0];
 lo[f.u]=u0;hi[f.u]=u1;lo[f.v]=v0;hi[f.v]=v1;lo[f.a]=Math.min(f.s*n0,f.s*n1);hi[f.a]=Math.max(f.s*n0,f.s*n1);
 const c=[[lo[0],lo[1],lo[2]],[hi[0],lo[1],lo[2]],[hi[0],hi[1],lo[2]],[lo[0],hi[1],lo[2]],[lo[0],lo[1],hi[2]],[hi[0],lo[1],hi[2]],[hi[0],hi[1],hi[2]],[lo[0],hi[1],hi[2]]];
 for(const ids of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]]){
 for(const t of [[ids[0],ids[1],ids[2]],[ids[0],ids[2],ids[3]]]){
 const n=normal(...t.map(i=>c[i])),l=Math.hypot(...n);
 if(l>1e-10)for(const i of t)data.push(...c[i],...n.map(x=>x/l),...color);
 }
 }
 }
 for(const [u,v] of spots){
 if(locations.length>=2)break;
 if(!cells.has(addr(grid(u),grid(v)))||locations.some(p=>Math.hypot(p[0]-u,p[1]-v)<3))continue;
 const r=[u-.43,u+.43,v-.24,v+.24];
 if([...rects,...holes.map(r=>[r[0]-HR,r[1]+HR,r[2]-HR,r[3]+HR])].some(q=>q[0]<r[1]&&q[1]>r[0]&&q[2]<r[3]&&q[3]>r[2]))continue;
 const h=envelope(V,u,v),c=locations.length?[.18,.22,.28]:[.39,.64,.91],base=[.33,.35,.39];
 box(u-.38,u-.21,v-.105,v+.105,h-.026,h+.016,base);box(u+.21,u+.38,v-.105,v+.105,h-.026,h+.016,base);
 box(u-.31,u-.23,v-.07,v+.07,h,h+.12,c);box(u+.23,u+.31,v-.07,v+.07,h,h+.12,c);box(u-.31,u+.31,v-.07,v+.07,h+.105,h+.16,c);
 locations.push([u,v]);
 }
 const item={key,data:new Float32Array(data),pos:p0,rotationY:0,covered:[],handles:true,face:f.n,locations};memo.set(key,item);return item;
}
function lamps(V,grip){
 const {f,cells,holes,rects}=V,key=V.key+':lamp';
 if(memo.has(key))return memo.get(key);
 const data=[],p0=[0,0,0],locations=[],spots=[[-2.8,-.9],[2.8,.9],[0,-.9],[0,.9],[-2.8,2.5],[2.8,-2.5],[0,2.6],[0,-2.6],[-2.8,-2.5],[2.8,2.5]],limit=f.s>0?2:1;
 p0[f.a]=f.s*BASE;
 function box(u0,u1,v0,v1,n0,n1,color){
 const lo=[0,0,0],hi=[0,0,0];
 lo[f.u]=u0;hi[f.u]=u1;lo[f.v]=v0;hi[f.v]=v1;lo[f.a]=Math.min(f.s*n0,f.s*n1);hi[f.a]=Math.max(f.s*n0,f.s*n1);
 const c=[[lo[0],lo[1],lo[2]],[hi[0],lo[1],lo[2]],[hi[0],hi[1],lo[2]],[lo[0],hi[1],lo[2]],[lo[0],lo[1],hi[2]],[hi[0],lo[1],hi[2]],[hi[0],hi[1],hi[2]],[lo[0],hi[1],hi[2]]];
 for(const ids of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]])for(const t of [[ids[0],ids[1],ids[2]],[ids[0],ids[2],ids[3]]]){
 const n=normal(...t.map(i=>c[i])),l=Math.hypot(...n);
 if(l>1e-10)for(const i of t)data.push(...c[i],...n.map(x=>x/l),...color);
 }
 }
 for(const [u,v] of spots){
 if(locations.length>=limit)break;
 const gu=grid(u),gv=grid(v);
 if(!cells.has(addr(gu,gv))||Math.abs(u-gu*S)+.87>J||Math.abs(v-gv*S)+.29>J||Math.abs(u)+.87>E-R||Math.abs(v)+.29>E-R||locations.some(p=>Math.hypot(p[0]-u,p[1]-v)<2.7))continue;
 const r=[u-.87,u+.87,v-.29,v+.29],occupied=[...rects,...holes.map(r=>[r[0]-HR,r[1]+HR,r[2]-HR,r[3]+HR]),...grip.locations.map(q=>[q[0]-.5,q[0]+.5,q[1]-.3,q[1]+.3])];
 if(occupied.some(q=>q[0]<r[1]&&q[1]>r[0]&&q[2]<r[3]&&q[3]>r[2]))continue;
 const h=envelope(V,u,v),housing=[.23,.27,.31],lens=locations.length&&f.n==='front'?[.7,.89,.99]:[.57,.85,.99];
 box(u-.78,u+.78,v-.15,v+.15,h-.023,h+.035,housing);
 box(u-.71,u+.71,v-.105,v+.105,h+.035,h+.095,lens);
 locations.push([u,v]);
 }
 const item={key,data:new Float32Array(data),pos:p0,rotationY:0,covered:[],lamp:true,face:f.n,locations};memo.set(key,item);return item;
}
function wrap(A,B){
 const a=A.f,b=B.f,k=3-a.a-b.a;
 function coords(t){const q=[0,0,0];q[a.a]=a.s;q[b.a]=b.s;q[k]=t;return q;}
 const blocked=(V,q)=>{
 const fixed=V.f.u===k?'v':'u',i=fixed==='u'?0:2,j=fixed==='u'?2:0,e=q[V.f[fixed]]*E,t=q[k]*S;
 return [...V.rects,...V.holes.map(r=>[r[0]-HR,r[1]+HR,r[2]-HR,r[3]+HR])].some(r=>r[i]<e+.13&&r[i+1]>e-.13&&r[j]<t+J&&r[j+1]>t-J);
 };
 const columns=[-1,0,1].filter(t=>{const q=coords(t);return A.cells.has(addr(q[a.u],q[a.v]))&&B.cells.has(addr(q[b.u],q[b.v]))&&!blocked(A,q)&&!blocked(B,q);});
 if(!columns.length)return null;
 const key='core-cover-v120:wrap:'+a.n+':'+b.n+':'+columns.join(',');
 if(memo.has(key))return memo.get(key);
 const data=[];
 function point(x,t){
 const p=[0,0,0],q=[0,0,0];q[k]=x;q[a.a]=a.s*E;q[b.a]=b.s*E;
 const da=BASE+value(q[a.u],q[a.v])-E,db=BASE+value(q[b.u],q[b.v])-E,angle=t*Math.PI/2;
 p[k]=x;p[a.a]=a.s*(E+da*Math.cos(angle));p[b.a]=b.s*(E+db*Math.sin(angle));return p;
 }
 function emit(p,q,r,col){
 let n=normal(p,q,r),l=Math.hypot(...n);
 if(l<1e-10)return;
 if(n[a.a]*a.s+n[b.a]*b.s<0){n=n.map(x=>-x);[q,r]=[r,q];}
 for(const v of [p,q,r])data.push(...v,...n.map(x=>x/l),...col);
 }
 for(const t of columns){
 const lo=t===-1?-J+R:-J,hi=t===1?J-R:J,c=unique([...Array.from({length:STEPS+1},(_,i)=>-J+2*J*i/STEPS),-J+HEM,J-HEM,lo,hi].filter(x=>x>=lo&&x<=hi)).map(x=>x+t*S);
 for(let i=0;i<c.length-1;i++)for(let j=0;j<3;j++){
 const x0=c[i],x1=c[i+1],t0=j/3,t1=(j+1)/3,col=shade((x0+x1)/2,E,false,'wrap');
 const p=point(x0,t0),q=point(x0,t1),r=point(x1,t1),s=point(x1,t0);emit(p,q,r,col);emit(p,r,s,col);
 }
 }
 const item={key,data:new Float32Array(data),pos:[0,0,0],rotationY:0,covered:[],wrap:true};
 memo.set(key,item);return item;
}
function cornerCap(sign,all,installed,incoming){
 const V=sign.map((s,a)=>all.find(v=>v.f.a===a&&v.f.s===s));
 if(V.some(v=>!v||!v.cells.has(addr(sign[v.f.u],sign[v.f.v]))))return null;
 const q0=E-.84,loop=[],data=[],obstacles=installed.concat(incoming.map(b=>{const lo=b.lo.slice(),hi=b.hi.slice();for(let j=0;j<3;j++){if(b.dir?.[j]>.5)hi[j]=Infinity;else if(b.dir?.[j]<-.5)lo[j]=-Infinity;}return {lo,hi};})).filter(b=>sign.every((s,j)=>Math.min(s>0?b.hi[j]:-b.lo[j],E+.55)-Math.max(s>0?b.lo[j]:-b.hi[j],q0-.05)>1e-5));
 const ck=sign.join(',')+':'+V.map(v=>v.key).join('/')+':'+obstacles.map(b=>b.lo.concat(b.hi).join(',')).sort().join(';');
 if(cornerMemo.has(ck))return cornerMemo.get(ck);if(cornerMemo.size>=128)cornerMemo.delete(cornerMemo.keys().next().value);
 function push(p){const r=p.map((x,j)=>x+sign[j]*.003);if(!loop.length||Math.hypot(...r.map((x,j)=>x-loop.at(-1)[j]))>1e-7)loop.push(r);}
 function faceArc(f,a,b){
 const F=V[f],g=F.f;
 for(const [x,y] of [[E,q0],[E,E-HEM],[E,E],[E-HEM,E],[q0,E]]){
 const q=[0,0,0];q[a]=sign[a]*x;q[b]=sign[b]*y;
 const [u,v]=rounded(q[g.u],q[g.v]);q[g.u]=u;q[g.v]=v;q[f]=sign[f]*(BASE+envelope(F,u,v));push(q);
 }
 }
 function edgeArc(a,b,k){
 const A=V[a].f,B=V[b].f,q=[0,0,0];q[k]=sign[k]*q0;q[a]=sign[a]*E;q[b]=sign[b]*E;
 const da=BASE+value(q[A.u],q[A.v])-E,db=BASE+value(q[B.u],q[B.v])-E;
 for(let i=0;i<=3;i++){const t=i*Math.PI/6,p=q.slice();p[a]=sign[a]*(E+da*Math.cos(t));p[b]=sign[b]*(E+db*Math.sin(t));push(p);}
 }
 faceArc(0,1,2);edgeArc(0,2,1);faceArc(2,0,1);edgeArc(2,1,0);faceArc(1,2,0);edgeArc(1,0,2);
 if(loop.length>2&&Math.hypot(...loop[0].map((x,j)=>x-loop.at(-1)[j]))<1e-7)loop.pop();
 const tip=sign.map(s=>s*(E+.066)),mask=[];
 function hit(a,b,c){
 const lo=a.map((x,j)=>Math.min(x,b[j],c[j])),hi=a.map((x,j)=>Math.max(x,b[j],c[j]));
 return obstacles.some(o=>lo.every((x,j)=>Math.min(hi[j],o.hi[j])-Math.max(x,o.lo[j])>1e-5));
 }
 function emit(a,b,c){
 if(hit(a,b,c)){mask.push('0');return;}
 let n=normal(a,b,c),l=Math.hypot(...n);if(l<1e-10){mask.push('0');return;}
 if(n.reduce((v,x,j)=>v+x*sign[j],0)<0){[b,c]=[c,b];n=n.map(x=>-x);}
 const col=shade((a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3,false,'corner');
 for(const p of [a,b,c])data.push(...p,...n.map(x=>x/l),...col);
 mask.push('1');
 }
 for(let i=0;i<loop.length;i++){
 const a=loop[i],b=loop[(i+1)%loop.length],a1=a.map((x,j)=>(x+tip[j])*.5+sign[j]*.012),b1=b.map((x,j)=>(x+tip[j])*.5+sign[j]*.012);
 emit(a,b,b1);emit(a,b1,a1);emit(a1,b1,tip);
 }
 if(!data.length){cornerMemo.set(ck,null);return null;}
 const key='core-cover-v120:wrap:corner:'+sign.join(',')+':'+mask.join('')+':'+V.map(v=>stamp(v.holes)).join('/');
 if(memo.has(key)){const item=memo.get(key);cornerMemo.set(ck,item);return item;}
 const item={key,data:new Float32Array(data),pos:[0,0,0],rotationY:0,covered:[],wrap:true,corner:true};
 memo.set(key,item);cornerMemo.set(ck,item);if(cornerMemo.size>128)cornerMemo.delete(cornerMemo.keys().next().value);return item;
}
function make(installed,removedId=null,incoming=[]){
 const occ=occupancy(installed,removedId),act=occupancy(incoming,removedId),out=[],b=boundsRecords(installed,removedId),a=boundsRecords(incoming,removedId);
 const all=faces.map(f=>{
 const V=cellsFor(occ,act,f);V.rects=[...rectsFor(b,f,false),...rectsFor(a,f,true)];
 V.key='core-cover-v120:'+f.n+':'+[...V.cells.keys()].sort().join(';')+':'+stamp(V.rects)+':'+stamp(V.holes);return V;
 });
 for(const V of all){
 if(!V.cells.size)continue;
 if(!memo.has(V.key))memo.set(V.key,build(V));
 const item=memo.get(V.key);if(item.data.length)out.push(item);const grip=handles(V);if(grip.data.length)out.push(grip);const light=lamps(V,grip);if(light.data.length)out.push(light);
 }
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)if(all[i].f.a!==all[j].f.a){const q=wrap(all[i],all[j]);if(q)out.push(q);}
 for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){const q=cornerCap([x,y,z],all,b,a);if(q)out.push(q);}
 if(memo.size>256){const live=new Set(out.map(x=>x.key));for(const k of memo.keys()){if(memo.size<=256)break;if(!live.has(k))memo.delete(k);}}
 return out;
}
global.OrbitCoreCover={make};
})(typeof window!=='undefined'?window:globalThis);