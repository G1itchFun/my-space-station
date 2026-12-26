/* ORBIT / retro aerospace pixel station kit. Real 3D. Mostly neutral, precise primary-color accents. */
(function(g){'use strict';
const P={black:0x090909,ink:0x171717,carbon:0x333333,shade:0x595959,mid:0x858585,metal:0xb3b3b3,light:0xdcdcdc,white:0xfafafa,navy:0x192a50,solar:0x2c4475,solarL:0x527bb1,ice:0x93c1f1,red:0xb93538,yellow:0xd8a82b};
const rgb=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255];const sub=(a,b)=>a.map((x,i)=>x-b[i]);const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const unit=a=>{let n=Math.hypot(...a)||1;return a.map(x=>x/n)};
class Mesh{constructor(){this.a=[]}tri(a,b,c,col){let n=unit(cross(sub(b,a),sub(c,a))),v=rgb(col);for(const p of [a,b,c])this.a.push(...p,...n,...v)}quad(a,b,c,d,col){this.tri(a,b,c,col);this.tri(a,c,d,col)}box(c,d,col){let [x,y,z]=c,[a,b,e]=d.map(v=>v/2);let p=[[-a,-b,-e],[a,-b,-e],[a,b,-e],[-a,b,-e],[-a,-b,e],[a,-b,e],[a,b,e],[-a,b,e]].map(v=>[v[0]+x,v[1]+y,v[2]+z]);for(let q of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]])this.quad(...q.map(i=>p[i]),col)}
// X-aligned chamfered rectangular prism. End widths independently controlled for blocky steps.
prism(x1,x2,ry,rz,ry2,rz2,col,y=0,z=0,ch=.56){const ring=(x,a,b)=>[[a*(1-ch),b],[a,b*(1-ch)],[a,-b*(1-ch)],[a*(1-ch),-b],[-a*(1-ch),-b],[-a,-b*(1-ch)],[-a,b*(1-ch)],[-a*(1-ch),b]].map(([q,r])=>[x,q+y,r+z]);let A=ring(x1,ry,rz),B=ring(x2,ry2,rz2);for(let i=0;i<8;i++){let j=(i+1)%8;this.quad(A[j],A[i],B[i],B[j],col);this.tri([x1,y,z],A[i],A[j],col);this.tri([x2,y,z],B[j],B[i],col)}}
bar(a,b,r,col){const v=sub(b,a),n=unit(v),ref=Math.abs(n[1])>.85?[1,0,0]:[0,1,0],u=unit(cross(n,ref)),w=cross(n,u);const q=(p,s,t)=>p.map((x,i)=>x+r*(u[i]*s+w[i]*t));let A=[q(a,-1,-1),q(a,1,-1),q(a,1,1),q(a,-1,1)],B=[q(b,-1,-1),q(b,1,-1),q(b,1,1),q(b,-1,1)];for(let i=0;i<4;i++)this.quad(A[i],A[(i+1)%4],B[(i+1)%4],B[i],col);this.quad(A[3],A[2],A[1],A[0],col);this.quad(...B,col)}finish(){return new Float32Array(this.a)}}
function ports(m){for(let s of [-1,1]){let a=s*1.31,b=s*1.47,c=s*1.575,d=s*1.6;m.prism(Math.min(a,b),Math.max(a,b),.34,.34,.34,.34,P.carbon);m.prism(Math.min(b,c),Math.max(b,c),.43,.43,.43,.43,P.light);m.prism(Math.min(c,d),Math.max(c,d),.30,.30,.30,.30,P.ink);for(let y of [-.27,.27])for(let z of [-.27,.27])m.box([s*1.58,y,z],[.04,.11,.11],z*s>0?P.red:P.yellow)}}
function branchPorts(m){let index=m.a.length;ports(m);for(let i=index;i<m.a.length;i+=9){let x=m.a[i],z=m.a[i+2],nx=m.a[i+3],nz=m.a[i+5];m.a[i]=-z;m.a[i+2]=x;m.a[i+3]=-nz;m.a[i+5]=nx;}for(const sign of [-1,1]){m.box([0,0,sign*1.06],[.66,.64,.52],P.metal);m.box([0,0,sign*.94],[.83,.82,.20],P.carbon);}}
function shell(m,y=.69,z=.74,c=P.light){m.prism(-1.28,-.98,.40,.40,y,z,P.metal);m.prism(-.98,.98,y,z,y,z,c);m.prism(.98,1.28,y,z,.40,.40,P.metal);ports(m)}
function bands(m,x,y=.71,z=.76){m.prism(x-.075,x+.075,y,z,y,z,P.carbon)}
function side(m,x,y,s,w,h,z,col=P.ink){m.box([x,y,s*z],[w,h,.08],col)}
function window(m,x,y,s,w,h,z){side(m,x,y,s,w+.12,h+.12,z,P.carbon);side(m,x,y,s,w,h,z+.055,P.navy);side(m,x-w*.25,y+h*.25,s,w*.22,h*.20,z+.103,P.ice)}
function top(m,x,y,z,w,h,d,c=P.light){m.box([x,y,z],[w,h,d],c)}
function antenna(m,x,z,y=.90){top(m,x,y,z,.22,.24,.24,P.carbon);top(m,x,y+.30,z,.09,.43,.10,P.light);top(m,x,y+.48,z,.30,.08,.10,P.white)}
function core(m){shell(m,.83,.85,P.white);bands(m,-.75,.85,.87);bands(m,.75,.85,.87);for(let s of [-1,1]){window(m,-.4,.17,s,.42,.31,.86);window(m,.4,.17,s,.42,.31,.86);side(m,0,-.38,s,1.41,.20,.82,P.shade);for(let x of [-.50,0,.50])side(m,x,-.38,s,.24,.09,.88,x===0?P.yellow:P.light)}top(m,0,.88,0,1.18,.18,1.12,P.carbon);top(m,0,1.04,0,.9,.18,.84,P.light);top(m,0,1.19,0,.63,.15,.60,P.navy);top(m,0,1.31,0,.73,.09,.69,P.white);antenna(m,-.83,0,.85);branchPorts(m)}
function hab(m,v){shell(m,.66,.68,v?P.metal:P.light);bands(m,-.89,.69,.71);bands(m,.89,.69,.71);for(let s of [-1,1]){for(let x of [-.61,0,.61])window(m,x,.16,s,.31,.30,.69);side(m,0,-.30,s,1.55,.15,.69,P.carbon);for(let x of [-.56,0,.56])side(m,x,-.30,s,.28,.10,.75,P.light)}top(m,0,.72,0,1.38,.13,.70,P.black);for(let x of [-.42,0,.42])top(m,x,.81,0,.32,.12,.57,P.light)}
function storage(m,v){m.box([0,0,0],[2.75,.41,.41],P.carbon);ports(m);for(let s of [-1,1])for(let q of [-1,1]){let z=s*.49,y=q*.40,co=q===1?P.white:P.metal;m.box([0,y,z],[2.32,.66,.72],co);for(let x of [-1.01,1.01])m.box([x,y,z],[.17,.70,.77],P.carbon);for(let x of [-.56,0,.56])m.box([x,y,z+s*.38],[.10,.50,.11],P.shade);side(m,.29,y,s,.36,.22,.91,P.black);side(m,.29,y,s,.16,.10,1.0,q===1?P.yellow:P.red)}top(m,0,.86,0,.57,.17,.39,P.ink)}
function power(m){shell(m,.58,.62,P.metal);bands(m,-.89,.61,.64);bands(m,.89,.61,.64);for(let s of [-1,1]){m.prism(-1.03,1.03,.25,.24,.25,.24,P.white,.25,s*.66,.12);for(let x of [-.76,0,.76]){m.box([x,.25,s*.67],[.13,.53,.53],P.carbon);m.box([x,-.27,s*.60],[.43,.47,.49],P.carbon);m.box([x,-.27,s*.89],[.34,.34,.17],P.black);m.box([x,-.27,s*.98],[.17,.17,.06],P.red)}}top(m,0,.68,0,1.62,.15,.78,P.ink);for(let x of [-.62,-.31,0,.31,.62])top(m,x,.89,0,.13,.40,1.04,P.light)}
function lab(m){shell(m,.67,.68,P.white);bands(m,-.94,.69,.70);bands(m,.94,.69,.70);for(let s of [-1,1]){side(m,0,.14,s,1.45,.47,.68,P.carbon);side(m,0,.14,s,1.23,.32,.75,P.navy);for(let x of [-.40,0,.40])side(m,x,.14,s,.08,.32,.82,P.light);side(m,0,-.30,s,1.48,.15,.72,P.shade)}top(m,0,.73,0,.79,.18,.67,P.ink);top(m,0,.91,0,.60,.26,.52,P.white);top(m,0,1.07,0,.36,.09,.40,P.navy);antenna(m,-.84,0,.80)}
function dock(m){shell(m,.64,.65,P.metal);bands(m,-.94,.67,.67);bands(m,.94,.67,.67);for(let s of [-1,1]){m.box([0,0,s*.73],[1.12,1.05,.40],P.carbon);m.box([0,0,s*.96],[.89,.84,.19],P.white);m.box([0,0,s*1.08],[.64,.59,.08],P.black);m.box([0,0,s*1.14],[.38,.36,.07],P.mid);for(let x of [-.37,.37])side(m,x,.33,s,.13,.13,1.08,x>0?P.red:P.yellow)}top(m,0,.72,0,.88,.17,.85,P.light)}
function truss(m){m.box([0,0,0],[2.75,.25,.25],P.ink);ports(m);for(let x of [-1.03,0,1.03])for(let s of [-1,1]){m.box([x,s*.48,0],[.14,.13,1.04],P.light);m.box([x,0,s*.48],[.14,1.04,.13],P.mid)}for(let y of [-.48,.48])for(let z of [-.48,.48])m.box([0,y,z],[2.57,.12,.12],P.white);for(let k=0;k<2;k++){let a=-1.03+k*1.03,b=a+1.03;for(let s of [-1,1]){m.bar([a,-.48,s*.48],[b,.48,s*.48],.065,P.mid);m.bar([a,s*.48,.48],[b,s*.48,-.48],.065,P.metal)}}}
function wing(m,s){m.box([0,0,s*2.41],[.17,.17,4.0],P.light);for(let j=0;j<3;j++){let z=s*(1.65+j*1.09);m.box([0,0,z],[1.77,.14,1.04],P.white);m.box([0,.085,z],[1.58,.09,.87],P.black);m.box([0,-.085,z],[1.58,.09,.87],P.black);for(let x of [-.52,0,.52])for(let k of [-1,0,1]){let zz=z+k*.27,col=(j+k+Math.round(x/.52))%3===0?P.solarL:P.solar;m.box([x,.143,zz],[.46,.035,.22],col);m.box([x,-.143,zz],[.46,.035,.22],col)}m.box([0,.13,z],[.07,.045,1.0],P.light)}m.box([0,0,s*4.48],[.33,.29,.30],P.yellow);m.box([0,0,s*.96],[.36,.37,.37],P.mid)}
function solar(m){m.prism(-1.38,1.38,.44,.44,.44,.44,P.light);ports(m);bands(m,-.7,.47,.47);bands(m,.7,.47,.47);top(m,0,.54,0,.69,.18,.80,P.carbon);wing(m,-1);wing(m,1)}
function observation(m){shell(m,.62,.64,P.light);for(let s of [-1,1]){window(m,-.72,.01,s,.30,.26,.65);window(m,.72,.01,s,.30,.26,.65)}top(m,0,.70,0,1.40,.16,1.32,P.carbon);top(m,0,.86,0,1.29,.18,1.20,P.white);top(m,0,1.05,0,1.12,.28,1.02,P.navy);for(let x of [-.53,0,.53])top(m,x,1.05,0,.09,.29,1.07,P.light);for(let s of [-1,1])top(m,0,1.05,s*.49,1.14,.29,.09,P.light);top(m,0,1.22,0,.90,.10,.80,P.white);top(m,0,1.30,0,.60,.09,.54,P.metal)}
function comms(m){shell(m,.57,.60,P.metal);bands(m,-.82,.60,.62);bands(m,.82,.60,.62);antenna(m,-.95,0,.68);top(m,.15,.72,0,.37,.30,.34,P.carbon);top(m,.15,.89,0,.56,.15,.55,P.light);for(let dx of [-1,0,1])for(let dz of [-1,0,1]){let corner=Math.abs(dx)+Math.abs(dz);let y=1.08+corner*.11;top(m,.15+dx*.40,y,dz*.40,.39,.12,.39,corner===2?P.metal:P.white)}for(let s of [-1,1]){top(m,.15+s*.60,1.41,0,.11,.10,.52,P.white);top(m,.15,1.41,s*.60,.52,.10,.11,P.white)}top(m,.15,1.36,0,.105,.51,.105,P.carbon);top(m,.15,1.64,0,.24,.11,.24,P.red);}
function tug(m){m.prism(-.51,.40,.26,.28,.26,.28,P.white);m.prism(.40,.65,.26,.28,.12,.14,P.light);m.box([-.54,0,0],[.15,.45,.43],P.carbon);m.box([-.63,0,0],[.06,.23,.23],P.white);for(let s of [-1,1]){m.box([-.29,-.06,s*.34],[.59,.27,.26],P.light);m.box([-.59,-.06,s*.34],[.13,.30,.29],P.black);m.box([-.67,-.06,s*.34],[.04,.16,.16],P.red);m.box([.18,.06,s*.28],[.30,.18,.08],P.navy)}top(m,0,.30,0,.44,.12,.34,P.ink);top(m,0,.40,0,.23,.10,.20,P.yellow)}
// Four compact RCS nozzle ports at each axial end; all hardware lies within the old bounds.
function rcs(m){for(const side of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){const y=sy*.35,z=sz*.35;let a=side*1.31,b=side*1.40,c=side*1.50,d=side*1.515;m.prism(Math.min(a,b),Math.max(a,b),.095,.095,.095,.095,P.shade,y,z,.45);m.prism(Math.min(b,c),Math.max(b,c),.085,.085,.085,.085,P.light,y,z,.45);m.prism(Math.min(c,d),Math.max(c,d),.057,.057,.057,.057,P.ink,y,z,.45);}}
function jet(m,v){const t=v?1.0:.82;const white=0xf6fcff,pale=0xb8dffb,blue=0x668ec6;m.prism(0,.14*t,.065,.065,.127,.127,white,0,0,.55);m.prism(.14*t,.33*t,.127,.127,.100,.100,pale,0,0,.55);m.prism(.33*t,.49*t,.100,.100,.057,.057,blue,0,0,.55);m.prism(.49*t,.58*t,.057,.057,.018,.018,pale,0,0,.55);}
// Six additional self-docking modules, each kept to a narrow Z envelope for branch compatibility.
function thermal(m){
 m.prism(-1.33,1.33,.34,.34,.34,.34,P.light);ports(m);bands(m,-.91,.36,.36);bands(m,.91,.36,.36);
 // Two longitudinal radiator banks with distinct coolant pipes and black ceramic heat fins.
 for(const side of [-1,1]){
  m.box([0,.04,side*.48],[2.05,.80,.10],P.carbon);
  m.box([0,.04,side*.56],[1.91,.69,.08],P.mid);
  for(let x of [-.79,-.53,-.26,0,.26,.53,.79])m.box([x,.04,side*.61],[.17,.64,.07],P.light);
  for(let y of [-.33,.41])m.box([0,y,side*.49],[2.17,.11,.20],P.ink);
  for(let x of [-1.09,1.09]){m.box([x,.04,side*.49],[.13,.82,.21],P.white);m.box([x,.36,side*.63],[.11,.12,.10],P.yellow);}
 }
 m.box([0,.46,0],[.77,.22,.56],P.shade);m.box([0,.60,0],[.45,.10,.45],P.white);m.box([0,.65,0],[.16,.08,.16],P.red);
}
function greenhouse(m){
 const moss=0x42666a,leaf=0x697c51,leafL=0x89a36d,glass=0x355459;
 shell(m,.50,.56,P.light);bands(m,-.98,.52,.58);bands(m,.98,.52,.58);
 // Bright greenhouse ribs and dark glass, foliage silhouette under each bay.
 m.box([0,.56,0],[2.06,.14,1.16],P.carbon);m.box([0,.72,0],[1.92,.31,1.06],glass);m.box([0,.91,0],[1.78,.10,.88],moss);
 for(let x of [-.92,-.46,0,.46,.92]){m.box([x,.72,0],[.075,.35,1.15],P.white);m.box([x,.96,0],[.075,.065,.98],P.white);}
 for(let side of [-1,1]){for(let x of [-.68,-.22,.23,.68]){m.box([x,.70,side*.55],[.29,.085,.025],leaf);m.box([x-.06,.78,side*.56],[.085,.13,.025],leafL);m.box([x+.04,.75,side*.57],[.11,.09,.025],leaf);}window(m,0,.12,side,.39,.18,.555);}
 m.box([0,.99,0],[1.80,.07,.07],P.light);m.box([0,-.42,0],[1.55,.16,.54],P.shade);
}
function fuel(m){
 const r=.61; m.prism(-1.38,-1.03,.32,.32,r,r,P.metal);m.prism(-1.03,1.03,r,r,r,r,P.white);m.prism(1.03,1.38,r,r,.32,.32,P.metal);ports(m);
 for(let x of [-.70,0,.70])m.prism(x-.09,x+.09,r+.035,r+.035,r+.035,r+.035,x===0?P.yellow:P.carbon);
 // Reinforced tank service spine, pressure manifold and red valve caps.
 m.box([0,.62,0],[1.83,.14,.40],P.shade);m.box([0,.76,0],[1.46,.14,.29],P.light);
 for(let x of [-.57,.57]){m.box([x,.89,0],[.25,.16,.25],P.carbon);m.box([x,.99,0],[.18,.07,.18],P.red);}
 for(let side of [-1,1]){m.box([.31,0,side*.615],[.55,.23,.13],P.ink);m.box([.31,0,side*.687],[.38,.10,.025],P.yellow);}
}
function workshop(m){
 // Small pressurised workshop with recessed tool-bay side panels and overhead maintenance rail.
 shell(m,.53,.61,P.metal);bands(m,-.99,.55,.64);bands(m,.99,.55,.64);
 for(let side of [-1,1]){m.box([0,.02,side*.605],[1.72,.65,.10],P.carbon);m.box([0,.02,side*.656],[1.57,.52,.025],P.black);for(let x of [-.53,0,.53]){m.box([x,.02,side*.671],[.42,.44,.025],P.shade);m.box([x,.12,side*.687],[.31,.12,.025],x===0?P.red:P.light);m.box([x,-.11,side*.687],[.23,.08,.025],P.white);}}
 m.box([0,.64,0],[2.06,.14,.74],P.carbon);
 for(let x of [-.82,.82])for(let z of [-.31,.31])m.box([x,.83,z],[.11,.35,.11],P.light);
 m.box([0,1.0,0],[1.91,.12,.81],P.yellow);m.box([.18,.86,0],[.28,.16,.44],P.shade);m.box([.18,.72,0],[.14,.18,.14],P.ink);
}
function medical(m){
 shell(m,.62,.56,P.white);bands(m,-.95,.64,.58);bands(m,.95,.64,.58);
 // Clear red rescue insignia built from actual box geometry, not a texture.
 for(let s of [-1,1]){
  m.box([0,.06,s*.59],[.75,.65,.09],P.white);m.box([0,.06,s*.64],[.16,.51,.035],P.red);m.box([0,.06,s*.655],[.51,.16,.035],P.red);window(m,-.64,.10,s,.19,.25,.555);window(m,.64,.10,s,.19,.25,.555);
  m.box([0,-.37,s*.56],[1.54,.10,.14],P.red);
 }
 m.box([0,.65,0],[1.15,.15,.74],P.carbon);m.box([0,.77,0],[.93,.13,.57],P.white);m.box([0,.86,0],[.25,.10,.25],P.red);
}
function shipyard(m){
 // Open axial assembly berth with two ring frames and a visible gantry trolley.
 m.box([0,-.43,0],[2.70,.19,.61],P.carbon);m.box([0,-.33,0],[2.36,.10,.51],P.mid);ports(m);
 for(let x of [-1.10,1.10]){for(let s of [-1,1]){m.box([x,.15,s*.53],[.18,1.04,.14],P.light);m.box([x,.66,s*.47],[.20,.16,.26],P.white);}m.box([x,.70,0],[.18,.13,1.12],P.carbon);m.box([x,-.39,0],[.20,.19,1.18],P.light);m.box([x,-.56,0],[.19,.12,.67],P.shade);}
 for(let s of [-1,1]){m.box([0,.71,s*.48],[2.36,.14,.14],P.light);m.box([0,-.39,s*.58],[2.45,.18,.14],P.light);for(let x of [-.78,.78])m.box([x,-.25,s*.49],[.29,.12,.20],P.yellow);}
 m.box([-.26,.73,0],[.32,.19,1.02],P.yellow);m.box([-.26,.58,0],[.23,.17,.30],P.carbon);m.box([-.26,.34,0],[.09,.31,.09],P.light);m.box([-.26,.16,0],[.23,.11,.21],P.red);
 m.box([0,-.14,0],[1.13,.27,.37],P.shade);m.box([0,.02,0],[.78,.08,.31],P.metal);for(let x of [-.48,.48])m.box([x,.02,0],[.15,.16,.47],P.white);
}
// Upgrade geometry is strictly additive. Level 1 keeps the original data byte-for-byte;
// levels 2 and 3 add physically visible capacities/structures while preserving connection planes.
function pod(m,x,len,y,z,ry,rz,colour=P.light){let a=x-len/2,b=x+len/2,tip=Math.min(.20,len*.2);m.prism(a,a+tip,ry*.72,rz*.72,ry,rz,P.metal,y,z);m.prism(a+tip,b-tip,ry,rz,ry,rz,colour,y,z);m.prism(b-tip,b,ry,rz,ry*.72,rz*.72,P.metal,y,z);for(let t of [a+tip+.08,b-tip-.08])m.prism(t-.045,t+.045,ry+.02,rz+.02,ry+.02,rz+.02,P.carbon,y,z);}
function payloadRack(m,x,y,z,l=1.7,w=.46){m.box([x,y,z],[l,.10,w],P.carbon);for(let t of [-1,1])m.box([x+t*(l/2-.10),y-.09,z],[.16,.22,w*.76],P.metal);}
function addWindow(m,x,y,z,s,w=.3,h=.24){window(m,x,y,s,w,h,Math.abs(z))}
const upgrades={
 core(m,L){
  // A wider command/control deck on top of the original hub, then a high-gain relay tower.
  payloadRack(m,0,1.31,0,1.64,1.1);pod(m,0,1.63,1.55,0,.28,.53,P.white);
  for(let s of [-1,1])for(let x of [-.42,.12,.62])addWindow(m,x,1.56,s*.53,s,.27,.20);
  if(L>=3){m.box([0,1.84,0],[1.43,.15,1.05],P.carbon);m.box([0,1.96,0],[.96,.16,.76],P.light);m.box([0,2.09,0],[.54,.12,.48],P.navy);m.box([0,2.18,0],[.40,.10,.40],P.white);antenna(m,.55,.26,1.95);}
 },
 hab(m,L){
  // Stacked sealed residential pressure hull, additional living pods at level 3.
  payloadRack(m,0,.88,0,1.81,.76);pod(m,0,1.82,1.16,0,.31,.53,P.white);
  for(let s of [-1,1])for(let x of [-.55,0,.55])addWindow(m,x,1.16,s*.53,s,.28,.22);
  if(L>=3){for(let s of [-1,1]){pod(m,0,1.85,.19,s*.90,.28,.35,P.light);m.box([0,.43,s*.84],[1.48,.10,.30],P.carbon);for(let x of [-.53,0,.53])addWindow(m,x,.18,s*1.25,s,.25,.19);}}
 },
 storage(m,L){
  // Several visually distinct new cargo crates, with tie-down rails and access hatches.
  payloadRack(m,0,.91,0,2.21,1.16);
  for(let i of [-1,1]){m.box([i*.56,1.16,0],[1.07,.43,.96],P.light);for(let x of [i*.56-.40,i*.56+.40])m.box([x,1.16,0],[.12,.46,1.02],P.carbon);m.box([i*.56,1.40,0],[.44,.075,.53],P.yellow);}
  if(L>=3){payloadRack(m,0,1.45,0,2.14,1.06);for(let i of [-1,1]){m.box([i*.52,1.70,0],[.98,.43,.89],P.metal);for(let x of [i*.52-.38,i*.52+.38])m.box([x,1.70,0],[.11,.46,.98],P.carbon);m.box([i*.52,1.94,0],[.32,.07,.45],P.white);}}
 },
 power(m,L){
  // Paired generator expansion units and a high-power radiator tower.
  for(let s of [-1,1]){m.box([0,.12,s*.89],[1.65,.19,.44],P.carbon);pod(m,0,1.78,.38,s*.92,.29,.32,P.white);m.box([0,.68,s*.94],[1.33,.12,.45],P.yellow);for(let x of [-.52,0,.52])m.box([x,.32,s*1.23],[.25,.18,.09],P.ink);}
  if(L>=3){m.box([0,1.08,0],[1.55,.16,.90],P.carbon);for(let x of [-.66,-.33,0,.33,.66])m.box([x,1.43,0],[.16,.62,1.38],P.light);m.box([0,1.76,0],[1.54,.10,.82],P.yellow);}
 },
 lab(m,L){
  // Paired scientific external payload lockers and an elevated experiment chamber.
  for(let s of [-1,1]){payloadRack(m,0,.51,s*.72,1.79,.45);pod(m,0,1.76,.76,s*.76,.25,.30,P.light);m.box([0,.79,s*1.06],[.70,.24,.08],P.navy);m.box([0,.80,s*1.11],[.15,.16,.06],P.ice);}
  if(L>=3){payloadRack(m,0,1.10,0,1.64,.74);pod(m,0,1.62,1.38,0,.32,.50,P.white);for(let s of [-1,1])addWindow(m,0,1.38,s*.5,s,.61,.28);m.box([.47,1.74,0],[.27,.16,.28],P.red);}
 },
 dock(m,L){
  // Bulkhead docking gear at sides and another upper airlock for upgraded traffic handling.
  for(let s of [-1,1]){m.box([0,0,s*1.19],[1.00,1.00,.29],P.carbon);m.box([0,0,s*1.37],[.80,.80,.10],P.white);m.box([0,0,s*1.43],[.54,.54,.04],P.ink);for(let x of [-.34,.34])m.box([x,.35,s*1.44],[.12,.12,.02],P.red);}
  if(L>=3){m.box([0,.83,0],[1.08,.27,1.04],P.metal);m.box([0,1.06,0],[.90,.26,.88],P.carbon);m.box([0,1.26,0],[.77,.16,.73],P.white);m.box([0,1.36,0],[.50,.08,.49],P.black);}
 },
 truss(m,L){
  // Reinforce the axial lattice with additional utility conduits and a second upper frame.
  for(let s of [-1,1]){m.box([0,.56,s*.47],[2.48,.10,.12],P.yellow);m.box([0,.64,s*.47],[2.44,.11,.11],P.metal);for(let x of [-1.04,0,1.04])m.box([x,.54,s*.47],[.15,.33,.15],P.carbon);}
  if(L>=3){for(let s of [-1,1]){m.box([0,1.10,s*.52],[2.48,.12,.12],P.white);for(let x of [-1.03,0,1.03])m.box([x,.86,s*.52],[.13,.53,.13],P.light);m.bar([-1.03,.61,s*.52],[0,1.10,s*.52],.055,P.metal);m.bar([0,1.10,s*.52],[1.03,.61,s*.52],.055,P.metal);}for(let x of [-1.03,0,1.03])m.box([x,1.10,0],[.14,.12,1.10],P.carbon);}
 },
 solar(m,L){
  // Original arrays stay in place. Upgrades attach larger panel banks at the outer tips.
  function widen(Z,j,cx,w,field){m.box([cx,0,Z],[w,.13,1.04],P.light);m.box([cx,.086,Z],[field,.07,.88],P.ink);m.box([cx,-.086,Z],[field,.07,.88],P.ink);for(let k of [-1,0,1])for(let y of [-.13,.13])m.box([cx,y,Z+k*.27],[field-.025,.026,.225],(k+j)%2?P.solarL:P.solar);}
  function tip(s,Z,len,width,cols){let c=s*Z;let first=Z-len/2,last=Z+len/2;m.box([0,0,s*(first-.075)],[.18,.16,.18],P.metal);m.box([0,0,c],[width,.14,len],P.white);m.box([0,.085,c],[width-.16,.09,len-.14],P.black);m.box([0,-.085,c],[width-.16,.09,len-.14],P.black);
   const cw=(width-.20)/cols,dh=(len-.18)/3;for(let i=0;i<cols;i++)for(let j=0;j<3;j++){const x=-width/2+.10+cw*(i+.5),z=s*(first+.09+dh*(j+.5));for(let y of [-.143,.143])m.box([x,y,z],[cw-.035,.035,dh-.038],(i+j)%3===0?P.solarL:P.solar);}
   m.box([0,.13,c],[.065,.05,len],P.light);m.box([0,-.13,c],[.065,.05,len],P.light);m.box([0,0,s*(last+.035)],[.29,.27,.09],P.yellow);
  }
  for(let s of [-1,1])for(let j=0;j<3;j++){let Z=s*(1.65+j*1.09);for(let d of [-1,1]){
    let cx=d*1.073; m.box([cx,0,Z],[.405,.13,1.04],P.white);m.box([cx,.086,Z],[.342,.07,.88],P.black);m.box([cx,-.086,Z],[.342,.07,.88],P.black);
    for(let k of [-1,0,1])for(let y of [-.13,.13])m.box([cx,y,Z+k*.27],[.31,.026,.225],(k+j)%2?P.solar:P.solarL);
  }}
  for(let s of [-1,1])tip(s,5.14,.96,2.55,7);
  if(L>=3){
   for(let s of [-1,1])for(let j=0;j<3;j++)for(let d of [-1,1])widen(s*(1.65+j*1.09),j,d*1.398,.29,.235);
   for(let s of [-1,1])for(let d of [-1,1]){let cx=d*1.405,Z=s*5.14;m.box([cx,0,Z],[.285,.14,.96],P.light);m.box([cx,.085,Z],[.225,.09,.82],P.ink);m.box([cx,-.085,Z],[.225,.09,.82],P.ink);for(let k of [-1,0,1])for(let y of [-.143,.143])m.box([cx,y,Z+k*.26],[.20,.035,.22],(k+1)%2?P.solar:P.solarL);}
   for(let s of [-1,1])tip(s,6.19,.92,3.08,9);
  }
 },
 observation(m,L){
  // The original observation dome receives a larger optical deck and external telescope.
  payloadRack(m,0,1.31,0,1.33,1.16);m.box([0,1.53,0],[1.30,.28,1.20],P.navy);for(let x of [-.61,0,.61])m.box([x,1.53,0],[.08,.30,1.22],P.light);for(let s of [-1,1])m.box([0,1.53,s*.60],[1.30,.30,.08],P.light);m.box([0,1.71,0],[1.09,.12,1.00],P.white);
  if(L>=3){m.box([0,1.84,0],[.63,.19,.63],P.carbon);pod(m,0,1.46,2.08,0,.24,.24,P.light);m.box([.74,2.08,0],[.12,.56,.56],P.ink);m.box([.82,2.08,0],[.06,.40,.40],P.navy);m.box([.86,2.08,0],[.03,.22,.22],P.ice);}
 },
 comms(m,L){
  // Twin phased-array panels and a larger segmented high-gain dish assembly.
  for(let s of [-1,1]){m.box([0,.69,s*.55],[.21,.55,.45],P.metal);m.box([0,.82,s*.94],[.79,.80,.12],P.white);m.box([0,.82,s*1.02],[.62,.64,.09],P.navy);for(let x of [-.24,0,.24])m.box([x,.82,s*1.07],[.055,.61,.04],P.light);}
  if(L>=3){m.box([0,1.63,0],[.32,.24,.33],P.carbon);for(let x of [-1,0,1])for(let z of [-1,0,1]){let r=Math.abs(x)+Math.abs(z);m.box([x*.52,1.76+r*.14,z*.52],[.51,.15,.51],r===2?P.metal:P.white);}m.box([0,2.08,0],[.12,.48,.13],P.carbon);m.box([0,2.34,0],[.22,.10,.22],P.red);}
 },
 thermal(m,L){
  // Doubled longitudinal fin banks on both sides; level 3 adds the top radiator rack.
  for(let s of [-1,1]){m.box([0,.03,s*.74],[1.94,.17,.27],P.carbon);m.box([0,.19,s*.92],[2.12,.80,.14],P.ink);for(let x of [-.81,-.54,-.27,0,.27,.54,.81])m.box([x,.19,s*1.01],[.18,.70,.08],P.light);m.box([0,.61,s*.92],[2.15,.11,.19],P.metal);}
  if(L>=3){m.box([0,.67,0],[1.71,.15,.69],P.shade);for(let x of [-.74,-.49,-.25,0,.25,.49,.74])m.box([x,1.00,0],[.12,.58,1.72],P.light);m.box([0,1.32,0],[1.61,.10,.52],P.carbon);}
 },
 greenhouse(m,L){
  // Side hydroponics pods, followed by a much larger upper greenhouse glass deck.
  const moss=0x42666a,leaf=0x697c51,leafL=0x89a36d,glass=0x355459;
  for(let s of [-1,1]){payloadRack(m,0,.16,s*.76,1.73,.48);m.box([0,.43,s*.91],[1.70,.44,.50],glass);for(let x of [-.78,-.4,0,.4,.78])m.box([x,.43,s*.91],[.075,.44,.56],P.white);for(let x of [-.60,-.20,.20,.60]){m.box([x,.45,s*1.17],[.25,.09,.04],leaf);m.box([x,.53,s*1.18],[.10,.12,.04],leafL);}}
  if(L>=3){m.box([0,1.02,0],[1.94,.12,1.12],P.carbon);m.box([0,1.27,0],[1.84,.39,1.02],moss);for(let x of [-.85,-.43,0,.43,.85])m.box([x,1.27,0],[.08,.40,1.12],P.light);m.box([0,1.51,0],[1.76,.10,.92],glass);for(let s of [-1,1])for(let x of [-.62,-.21,.21,.62])m.box([x,1.31,s*.52],[.23,.13,.035],leafL);}
 },
 fuel(m,L){
  // Increased tank capacity: two auxiliary pressure bottles and a further upper tank.
  for(let s of [-1,1]){m.box([0,.04,s*.68],[1.56,.26,.30],P.carbon);pod(m,0,1.98,.13,s*.92,.32,.34,P.white);m.box([0,.48,s*.92],[.20,.12,.35],P.yellow);m.box([.59,.47,s*.92],[.15,.12,.18],P.red);}
  if(L>=3){payloadRack(m,0,1.02,0,1.79,.62);pod(m,0,1.89,1.35,0,.34,.40,P.white);m.box([0,1.72,0],[.22,.10,.55],P.yellow);m.box([.55,1.70,0],[.16,.16,.20],P.red);}
 },
 workshop(m,L){
  // Larger tool cabinets and a more capable overhead rail/manipulator.
  for(let s of [-1,1]){payloadRack(m,0,-.16,s*.72,1.88,.60);m.box([0,.07,s*.94],[1.86,.35,.54],P.light);for(let x of [-.62,0,.62]){m.box([x,.08,s*1.22],[.45,.24,.05],P.ink);m.box([x,.13,s*1.25],[.22,.07,.04],P.yellow);}}
  if(L>=3){for(let x of [-.88,.88])m.box([x,1.18,0],[.14,.35,.81],P.metal);m.box([0,1.40,0],[1.91,.14,.82],P.yellow);m.box([.36,1.49,0],[.33,.18,.50],P.ink);m.box([.36,1.25,.15],[.09,.41,.10],P.light);m.box([.36,1.03,.15],[.24,.11,.26],P.red);}
 },
 medical(m,L){
  // An expanded triage and refuge deck; recognisable rescue marks remain visible.
  payloadRack(m,0,.90,0,1.87,.80);pod(m,0,1.78,1.19,0,.29,.52,P.white);for(let s of [-1,1]){m.box([0,1.19,s*.53],[.18,.39,.07],P.red);m.box([0,1.19,s*.56],[.45,.15,.06],P.red);for(let x of [-.52,.52])addWindow(m,x,1.19,s*.53,s,.19,.18);}
  if(L>=3){for(let s of [-1,1]){payloadRack(m,0,-.04,s*.68,1.63,.51);pod(m,0,1.64,.27,s*.89,.27,.33,P.light);m.box([0,.27,s*1.23],[.13,.32,.07],P.red);m.box([0,.27,s*1.26],[.30,.13,.06],P.red);}}
 },
 shipyard(m,L){
  // Expand fabrication berth into two new lateral platforms, then add a taller crane frame.
  for(let s of [-1,1]){m.box([0,-.42,s*.86],[2.55,.19,.68],P.carbon);m.box([0,-.30,s*.86],[2.32,.10,.55],P.metal);m.box([0,-.22,s*1.14],[2.34,.11,.12],P.yellow);for(let x of [-.98,.98])m.box([x,.01,s*1.11],[.15,.65,.13],P.light);}
  if(L>=3){for(let s of [-1,1])for(let x of [-1.07,1.07])m.box([x,.78,s*1.11],[.16,1.31,.15],P.light);for(let s of [-1,1])m.box([0,1.43,s*1.11],[2.43,.15,.15],P.yellow);for(let x of [-1.07,1.07])m.box([x,1.43,0],[.15,.15,2.34],P.carbon);m.box([.32,1.44,0],[.31,.21,2.28],P.yellow);m.box([.32,1.13,0],[.21,.45,.20],P.light);m.box([.32,.88,0],[.34,.15,.32],P.red);}
 }
};

// Six-way junction for genuinely volumetric, layered extension. Connectable faces on all axes.
function orientTriple(x,y,z,axis){switch(axis){case '-x':return[-x,y,-z];case 'y':return[-y,x,z];case '-y':return[y,-x,z];case 'z':return[-z,y,x];case '-z':return[z,y,-x];default:return[x,y,z]}}
function orientPart(m,start,axis){for(let q=start;q<m.a.length;q+=9){let p=orientTriple(m.a[q],m.a[q+1],m.a[q+2],axis),n=orientTriple(m.a[q+3],m.a[q+4],m.a[q+5],axis);for(let k=0;k<3;k++){m.a[q+k]=p[k];m.a[q+k+3]=n[k]}}}
function hubAxis(m,axis){let start=m.a.length;for(let s of [-1,1]){m.prism(Math.min(s*.58,s*.86),Math.max(s*.58,s*.86),s>0?.51:.37,s>0?.51:.37,s>0?.37:.51,s>0?.37:.51,P.metal);m.prism(Math.min(s*.86,s*1.31),Math.max(s*.86,s*1.31),.37,.37,.37,.37,P.white);m.prism(Math.min(s*1.02,s*1.14),Math.max(s*1.02,s*1.14),.40,.40,.40,.40,P.carbon);}ports(m);if(axis!=='x')rcs(m);orientPart(m,start,axis);}
function verticalHub(m){
 m.prism(-.70,.70,.72,.72,.72,.72,P.light,0,0,.30);m.prism(-.17,.17,.74,.74,.74,.74,P.carbon,0,0,.30);
 for(const axis of ['x','y','z'])hubAxis(m,axis);
 for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){
  m.box([sx*.54,sy*.55,sz*.55],[.26,.24,.24],P.white);m.box([sx*.66,sy*.55,sz*.55],[.09,.14,.14],sx*sy*sz>0?P.yellow:P.ice);
 }
}
upgrades.verticalHub=function(m,L){
 // Add corner-mounted utility pods without covering any of the six axial docking ports.
 for(let x of [-1,1])for(let y of [-1,1])for(let z of [-1,1]){
  let sign=[x,y,z],a=sign.map(v=>v*.47),b=sign.map(v=>v*.79);m.bar(a,b,.075,P.metal);m.box(b,[.30,.30,.30],P.light);m.box([x*.96,y*.79,z*.79],[.09,.17,.17],(x*y*z>0)?P.yellow:P.ink);
 }
 if(L>=3)for(let x of [-1,1])for(let y of [-1,1])for(let z of [-1,1]){
  let a=[x*.82,y*.82,z*.82],b=[x*1.02,y*1.02,z*1.02];m.bar(a,b,.07,P.carbon);m.box(b,[.29,.29,.29],P.metal);m.box([x*1.19,y*1.02,z*1.02],[.10,.16,.16],P.red);
 }
};
const types={core,verticalHub,hab,storage,power,lab,dock,truss,solar,observation,comms,thermal,greenhouse,fuel,workshop,medical,shipyard,tug,jet,solarwing:(m,v)=>wing(m,v%2===0?1:-1)};let cache=new Map();function make(type,v=0,level=1){v=Math.abs(Number(v)||0)%2;level=Math.max(1,Math.min(3,Math.floor(Number(level)||1)));const k=type+':'+v+':'+level;if(cache.has(k))return cache.get(k);let m=new Mesh();(types[type]||hab)(m,v);if(!["tug","jet","solarwing"].includes(type))rcs(m);if(level>1&&upgrades[type])upgrades[type](m,level);let a=m.finish();cache.set(k,a);return a;}const orientCache=new Map();function makeOriented(type,v=0,level=1,axis='x'){axis=typeof axis==='number'?(['x','y','z'][axis]||'x'):String(axis||'x').toLowerCase().replace('+','');if(!['x','-x','y','-y','z','-z'].includes(axis))axis='x';const src=make(type,v,level);if(axis==='x')return src;const key=type+':'+v+':'+level+':'+axis;if(orientCache.has(key))return orientCache.get(key);const out=new Float32Array(src);for(let q=0;q<out.length;q+=9){let p=orientTriple(src[q],src[q+1],src[q+2],axis),n=orientTriple(src[q+3],src[q+4],src[q+5],axis);for(let k=0;k<3;k++){out[q+k]=p[k];out[q+k+3]=n[k]}}orientCache.set(key,out);return out;}g.OrbitModels={make,makeOriented,types:Object.keys(types),palette:P};
})(typeof window!=='undefined'?window:globalThis);
