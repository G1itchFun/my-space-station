(function(global){
'use strict';
const S=3.2,OUT=1.235,JOIN=S/2,HOLE=.58,HEM=.055;
const memo=new Map();
const addr=(x,y,z)=>x+','+y+','+z;
function records(src){if(src instanceof Map)return [...src.values()];if(Array.isArray(src))return src;return src&&typeof src==='object'?Object.values(src):[];}
function grid(x){return Math.round(Number(x)/S);}
function cellsFor(occ,axis){
  const out=new Map();
  for(const [key,m] of occ){
    if(m.type!=='verticalHub')continue;
    const [x,y,z]=key.split(',').map(Number);
    if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>1)continue;
    if(axis==='top'?y!==1:z!==1)continue;
    if(occ.has(axis==='top'?addr(x,y+1,z):addr(x,y,z+1)))continue;
    const u=x,v=axis==='top'?z:y;out.set(u+','+v,{u,v});
  }
  const selected=new Map();
  for(const [key,p] of out){
    if([[1,0],[-1,0],[0,1],[0,-1]].some(([du,dv])=>out.has((p.u+du)+','+(p.v+dv))))selected.set(key,p);
  }
  return selected;
}
function build(plane,cells){
  const data=[],top=plane==='top';
  const has=(x,y)=>cells.has(x+','+y);
  const shade=k=>[.79+k,.805+k,.82+k];
  function h(u,v){return .066+.023*Math.sin(u*2.7+v*.7)+.017*Math.cos(v*3.1-u*.42)+.008*Math.sin(u*5.8+v*2.6);}
  const point=(u,v)=>top?[u,h(u,v),v]:[u,v,h(u,v)];
  function tri(p,q,r,col){
    const ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2],vx=r[0]-p[0],vy=r[1]-p[1],vz=r[2]-p[2];
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,n=Math.hypot(x,y,z);
    if(n<1e-10)return;
    for(const a of [p,q,r])data.push(...a,x/n,y/n,z/n,...col);
  }
  function cuts(lo,hi){
    const arr=[lo,lo+HEM,-HOLE-HEM,-HOLE,HOLE,HOLE+HEM,hi-HEM,hi];
    for(let i=-3;i<=3;i++){const v=i*.58;if(v>lo&&v<hi)arr.push(v);}
    arr.sort((a,b)=>a-b);return arr.filter((v,i)=>v>=lo&&v<=hi&&(i===0||Math.abs(v-arr[i-1])>1e-6));
  }
  for(const {u,v} of cells.values()){
    const L=has(u-1,v),R=has(u+1,v),B=has(u,v-1),T=has(u,v+1);
    const l=L?-JOIN:-OUT,r=R?JOIN:OUT,b=B?-JOIN:-OUT,t=T?JOIN:OUT;
    const xs=cuts(l,r),ys=cuts(b,t),ou=u*S,ov=v*S;
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
      const x0=xs[i],x1=xs[i+1],y0=ys[j],y1=ys[j+1],xm=(x0+x1)/2,ym=(y0+y1)/2;
      if(Math.abs(xm)<HOLE&&Math.abs(ym)<HOLE)continue;
      const rimHole=(Math.abs(xm)<HOLE+HEM&&Math.abs(ym)<HOLE+HEM);
      const rimOuter=(!L&&xm<l+HEM)||(!R&&xm>r-HEM)||(!B&&ym<b+HEM)||(!T&&ym>t-HEM);
      const seam=(L&&xm<l+HEM)||(R&&xm>r-HEM)||(B&&ym<b+HEM)||(T&&ym>t-HEM);
      const delta=.014*Math.sin((ou+xm)*2.7+(ov+ym)*.7)+.008*Math.cos((ov+ym)*3.1-(ou+xm)*.42)-(rimHole?.105:rimOuter?.072:seam?.028:0),col=shade(delta);
      const a=point(ou+x0,ov+y0),b0=point(ou+x0,ov+y1),c=point(ou+x1,ov+y1),d=point(ou+x1,ov+y0);
      if(top){tri(a,b0,c,col);tri(a,c,d,col);}
      else{tri(a,c,b0,col);tri(a,d,c,col);}
    }
  }
  const signature=[...cells.keys()].sort().join(';'),key='core-cover:'+plane+':'+signature;
  return {key,data:new Float32Array(data),pos:top?[0,S+1.245,0]:[0,0,S+1.245],rotationY:0};
}
function make(installed,removedId=null){
  const occ=new Map();
  for(const m of records(installed)){
    if(!m||m.id===removedId||!Number.isFinite(m.x)||!Number.isFinite(m.y)||!Number.isFinite(m.z))continue;
    occ.set(addr(grid(m.x),grid(m.y),grid(m.z)),m);
  }
  const out=[];
  for(const plane of ['top','front']){
    const cells=cellsFor(occ,plane);if(cells.size<2)continue;
    const key='core-cover:'+plane+':'+[...cells.keys()].sort().join(';');
    if(!memo.has(key))memo.set(key,build(plane,cells));
    out.push(memo.get(key));
  }
  return out;
}
global.OrbitCoreCover={make};
})(typeof window!=='undefined'?window:globalThis);