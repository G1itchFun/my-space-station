(function(global){
'use strict';
const TAU=2*Math.PI;
function make(length,width,variant=0){
  const l=Math.max(.05,Math.abs(Number(length)||0)),w=Math.max(.05,Math.abs(Number(width)||0));
  const v=Number.isFinite(variant)?Math.floor(variant):0,phase=((v*1.618)%TAU+TAU)%TAU;
  const nx=Math.max(5,Math.min(42,Math.ceil(l*3.1))),nz=Math.max(5,Math.min(14,Math.ceil(w*4.4)));
  const a=[];
  const base=[[.77,.79,.80],[.80,.80,.78],[.73,.76,.78]][((v%3)+3)%3];
  function ht(x,z){
    const u=x/l+.5,r=z/w+.5,edge=Math.pow(Math.abs(2*r-1),7),end=Math.pow(Math.abs(2*u-1),10);
    const broad=.009*Math.sin(TAU*u+phase*.7)*Math.sin(Math.PI*r);
    const folds=.012*Math.sin(x*TAU/1.8+phase+.7*Math.sin(TAU*r))*Math.sin(Math.PI*r);
    const cross=.005*Math.cos(r*TAU*2.3+u*1.8+phase*.6);
    return .046+.022*edge+.014*end+broad+folds+cross;
  }
  const p=(x,z,offset=0)=>[x,ht(x,z)+offset,z];
  const color=(k)=>base.map(c=>Math.max(0,Math.min(1,c+k)));
  function tri(a0,b,c,col){
    const ux=b[0]-a0[0],uy=b[1]-a0[1],uz=b[2]-a0[2],vx=c[0]-a0[0],vy=c[1]-a0[1],vz=c[2]-a0[2];
    const xx=uy*vz-uz*vy,yy=uz*vx-ux*vz,zz=ux*vy-uy*vx,d=Math.hypot(xx,yy,zz);
    if(d<1e-9)return;
    const n=[xx/d,yy/d,zz/d];
    for(const pt of [a0,b,c])a.push(...pt,...n,...col);
  }
  function quad(q0,q1,q2,q3,col){tri(q0,q1,q2,col);tri(q0,q2,q3,col);}
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const x0=-l/2+i*l/nx,x1=-l/2+(i+1)*l/nx,z0=-w/2+j*w/nz,z1=-w/2+(j+1)*w/nz;
    const delta=.009*Math.sin(i*.9+j*.81+phase)+.005*Math.cos(i*.42-j*1.1);
    quad(p(x0,z0),p(x0,z1),p(x1,z1),p(x1,z0),color(delta));
  }
  const hem=color(-.095),seam=color(-.055),edgeCol=color(-.12),edgeW=Math.min(.065,w*.045,l*.035);
  for(let i=0;i<nx;i++){
    const x0=-l/2+i*l/nx,x1=-l/2+(i+1)*l/nx;
    for(const z of [-w/2,w/2]){
      const z0=z<0?z:z-edgeW,z1=z<0?z+edgeW:z;
      quad(p(x0,z0,.004),p(x0,z1,.004),p(x1,z1,.004),p(x1,z0,.004),hem);
      if(z<0)quad(p(x0,z),p(x1,z),[x1,.003,z],[x0,.003,z],edgeCol);
      else quad(p(x1,z),p(x0,z),[x0,.003,z],[x1,.003,z],edgeCol);
    }
  }
  for(let j=0;j<nz;j++){
    const z0=-w/2+j*w/nz,z1=-w/2+(j+1)*w/nz;
    for(const x of [-l/2,l/2]){
      const x0=x<0?x:x-edgeW,x1=x<0?x+edgeW:x;
      quad(p(x0,z0,.005),p(x0,z1,.005),p(x1,z1,.005),p(x1,z0,.005),hem);
      if(x<0)quad(p(x,z1),p(x,z0),[x,.003,z0],[x,.003,z1],edgeCol);
      else quad(p(x,z0),p(x,z1),[x,.003,z1],[x,.003,z0],edgeCol);
    }
  }
  const panels=Math.max(1,Math.round(l/2.3)),sW=Math.min(.035,l*.009);
  for(let k=1;k<panels;k++){
    const x=-l/2+k*l/panels;
    for(let j=0;j<nz;j++){
      const z0=-w/2+edgeW+j*(w-2*edgeW)/nz,z1=-w/2+edgeW+(j+1)*(w-2*edgeW)/nz;
      quad(p(x-sW/2,z0,.0055),p(x-sW/2,z1,.0055),p(x+sW/2,z1,.0055),p(x+sW/2,z0,.0055),seam);
    }
  }
  return new Float32Array(a);
}
global.OrbitBlanket={make};
})(typeof window!=='undefined'?window:globalThis);