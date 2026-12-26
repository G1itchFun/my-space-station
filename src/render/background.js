(()=>{'use strict';
const TAU=Math.PI*2,PAL=[12,27,46,76,118,178,232],MW=2880,MH=1440,FW=720,FH=360;
const rand=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const shade=v=>'rgb('+PAL[v]+','+PAL[v]+','+PAL[v]+')';
  const LAND=[
    [[-168,65],[-166,69],[-155,71],[-145,70],[-139,69],[-132,69],[-128,72],[-119,71],[-111,69],[-104,68],[-96,70],[-88,73],[-82,70],[-84,63],[-92,57],[-87,54],[-79,58],[-77,63],[-68,60],[-65,55],[-58,52],[-57,48],[-64,46],[-67,44],[-70,42],[-74,40],[-76,37],[-80,33],[-81,30],[-80,25],[-83,25],[-85,29],[-89,29],[-94,29],[-97,26],[-97,22],[-92,19],[-88,21],[-87,17],[-90,15],[-86,13],[-84,10],[-80,8],[-77,8],[-80,11],[-85,12],[-90,14],[-96,16],[-102,19],[-106,23],[-110,27],[-114,30],[-115,23],[-110,23],[-109,25],[-112,31],[-117,32],[-120,35],[-124,40],[-124,48],[-129,51],[-131,56],[-138,59],[-144,60],[-152,58],[-160,55],[-163,57],[-160,60],[-165,63]],
    [[-81,9],[-77,11],[-73,12],[-70,12],[-68,10],[-64,10],[-61,9],[-60,6],[-56,5],[-52,3],[-48,0],[-44,-2],[-39,-3],[-35,-6],[-36,-11],[-38,-16],[-40,-20],[-43,-23],[-48,-26],[-50,-29],[-53,-33],[-57,-35],[-62,-38],[-63,-42],[-65,-46],[-68,-50],[-68,-54],[-74,-55],[-75,-51],[-74,-46],[-73,-41],[-72,-37],[-72,-31],[-71,-25],[-70,-19],[-75,-15],[-78,-9],[-80,-5],[-81,-1],[-78,3]],
    [[-73,62],[-65,61],[-56,60],[-45,60],[-42,62],[-39,65],[-34,67],[-28,69],[-25,74],[-20,77],[-24,81],[-34,83],[-43,83],[-50,82],[-57,81],[-64,79],[-69,76],[-72,71],[-73,66]],
    [[-10,36],[-9,42],[-7,44],[-2,46],[-5,48],[-2,49],[2,51],[5,53],[8,55],[8,58],[5,60],[6,64],[14,68],[20,70],[27,71],[33,69],[33,66],[40,67],[45,68],[58,70],[62,73],[75,73],[82,76],[96,77],[104,74],[115,73],[125,73],[136,72],[145,69],[157,68],[166,65],[178,68],[179,64],[170,61],[164,57],[161,54],[157,51],[154,52],[154,57],[149,59],[141,55],[138,51],[136,47],[132,44],[130,40],[127,39],[126,35],[125,34],[121,31],[121,28],[119,25],[115,22],[110,21],[109,19],[108,16],[109,12],[106,10],[103,11],[102,7],[104,2],[100,2],[98,7],[97,13],[94,16],[92,21],[89,22],[86,20],[84,17],[81,13],[79,8],[77,8],[76,12],[73,17],[72,21],[70,23],[67,25],[63,25],[60,26],[58,29],[56,27],[57,22],[52,17],[47,13],[43,13],[42,16],[39,21],[35,28],[34,31],[36,35],[35,36],[33,36],[31,38],[29,41],[27,41],[28,37],[25,36],[23,39],[22,40],[20,40],[19,42],[16,44],[15,40],[17,38],[16,37],[13,39],[12,43],[9,44],[5,43],[3,42],[-1,41],[-5,36]],
    [[-17,15],[-16,20],[-17,23],[-13,28],[-10,31],[-6,35],[-2,35],[3,37],[9,37],[11,34],[15,32],[20,32],[25,31],[29,31],[32,31],[33,28],[36,25],[37,20],[40,15],[43,12],[46,11],[51,10],[50,7],[47,3],[43,-1],[41,-5],[39,-9],[40,-12],[38,-17],[35,-23],[32,-26],[31,-30],[27,-33],[19,-35],[17,-31],[14,-24],[12,-18],[12,-12],[10,-6],[8,-2],[9,3],[4,5],[0,5],[-4,5],[-8,4],[-12,8],[-15,11]],
    [[46,-14],[51,-13],[50,-24],[44,-26]],
    [[113,-22],[114,-27],[114,-33],[118,-35],[124,-34],[129,-32],[134,-33],[138,-35],[140,-38],[146,-39],[150,-37],[153,-29],[152,-25],[149,-21],[146,-17],[143,-13],[142,-11],[139,-15],[137,-17],[134,-14],[135,-12],[130,-11],[127,-14],[124,-15],[121,-19],[116,-20]],
    [[173,-34],[177,-37],[178,-39],[175,-42],[173,-41],[174,-38]],[[170,-41],[173,-43],[170,-46],[167,-47],[166,-45]],[[144,-40],[149,-41],[147,-44],[145,-43]],
    [[-102,78],[-89,74],[-80,78],[-91,82],[-103,82]], [[-9,49],[-5,44+9],[-2,58],[1,53],[-2,50]],[[130,31],[134,35],[140,38],[143,45],[146,43],[139,34],[136,31]],
    [[95,5],[103,5],[108,-4],[114,-8],[124,-7],[133,-5],[145,-8],[140,-3],[120,0],[110,3],[103,2]],
    [[-85,22],[-81,23],[-75,20],[-78,19],[-83,21]], [[-79,19],[-77,19],[-77,18],[-79,17]], [[-74,20],[-71,19],[-68,18],[-71,17],[-74,18]], [[-67,19],[-65,18],[-67,17]],
    [[-63,49],[-58,51],[-55,49],[-54,47],[-57,46],[-61,48]], [[-18,65],[-14,66],[-16,64],[-22,63],[-23,65]],
    [[-8,50],[-6,52],[-9,54],[-8,55],[-5,55],[-5,53],[-6,51]], [[8,58],[11,59],[14,58],[12,56]],
    [[95,5],[98,5],[101,1],[103,-4],[105,-6],[102,-5],[98,-2]], [[106,-6],[111,-6],[115,-8],[112,-9],[107,-8]], [[110,1],[116,7],[119,6],[117,1],[115,-4],[111,-3]], [[120,2],[124,1],[122,-2],[124,-5],[120,-5],[119,-1]],
    [[129,-2],[134,-1],[138,-2],[141,-5],[147,-6],[148,-9],[143,-9],[139,-7],[134,-5],[130,-4]],
    [[120,15],[122,18],[123,17],[122,13]],[[123,10],[125,12],[125,8],[123,7]], [[-154,20],[-155,19],[-156,20]],[[-160,22],[-160,21],[-159,22]],
    [[-180,-73],[-120,-66],[-60,-69],[0,-70],[60,-66],[120,-72],[180,-70],[180,-90],[-180,-90]]
  ];
const WATER=[
[[-93,48],[-91,49],[-87,48],[-84,47],[-85,46],[-89,46],[-92,47]],
[[-88,45],[-85,46],[-84,44],[-86,42],[-88,43]],
[[-84,45],[-82,45],[-81,43],[-83,43]],
[[-83,42],[-81,43],[-79,43],[-80,41],[-82,41]],
[[-80,44],[-76,44],[-77,43],[-79,43]],
[[27,45],[31,46],[35,46],[39,44],[37,42],[31,41],[28,42]],
[[47,47],[51,46],[53,44],[53,40],[50,37],[47,39],[48,43]],
[[58,46],[61,47],[62,45],[61,44],[59,44]],
[[31,1],[33,0],[34,-2],[33,-3],[31,-2]],
[[29,-4],[30,-5],[31,-8],[30,-9],[29,-7]],
[[33,-9],[35,-10],[35,-14],[34,-14],[33,-11]]
];
function path(c,poly,r,rough){
  c.beginPath();
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
    if(i===0)c.moveTo((a[0]+180)*MW/360,(90-a[1])*MH/180);
    const n=Math.max(1,Math.ceil(len/1.1));
    for(let j=1;j<=n;j++){
      const t=j/n,m=j===n||!rough?0:(r()-.5)*Math.min(.60,len*.18);
      const x=a[0]+dx*t+(len?dy/len*m:0),y=a[1]+dy*t-(len?dx/len*m:0);
      c.lineTo((x+180)*MW/360,(90-y)*MH/180);
    }
  }
  c.closePath();c.fill();
}
function field(seed,spec){
  const r=rand(seed),out=new Float32Array(FW*FH);
  for(const [nx,ny,weight] of spec){
    const grid=new Float32Array(nx*(ny+1));for(let i=0;i<grid.length;i++)grid[i]=r();
    const gx=new Uint16Array(FW),tx=new Float32Array(FW);
    for(let x=0;x<FW;x++){const v=x*nx/FW,g=Math.floor(v),t=v-g;gx[x]=g;tx[x]=t*t*(3-2*t);}
    for(let y=0;y<FH;y++){
      const v=y*ny/(FH-1),gy=Math.min(ny-1,Math.floor(v)),d=v-gy,ty=d*d*(3-2*d);
      const row=gy*nx,row2=row+nx,off=y*FW;
      for(let x=0;x<FW;x++){
        const x0=gx[x],x1=(x0+1)%nx,t=tx[x],a=grid[row+x0]+(grid[row+x1]-grid[row+x0])*t,b=grid[row2+x0]+(grid[row2+x1]-grid[row2+x0])*t;
        out[off+x]+=weight*(a+(b-a)*ty);
      }
    }
  }
  return out;
}
function buildAtlas(){
  const cvs=document.createElement('canvas');cvs.width=MW;cvs.height=MH;
  const c=cvs.getContext('2d',{willReadFrequently:true}),r=rand(88355);
  c.fillStyle='#000';c.fillRect(0,0,MW,MH);c.fillStyle='#fff';for(const poly of LAND)path(c,poly,r,true);
  c.fillStyle='#000';for(const poly of WATER)path(c,poly,r,false);
  const rgba=c.getImageData(0,0,MW,MH).data,mask=new Uint8Array(MW*MH);
  for(let i=0;i<mask.length;i++)mask[i]=rgba[i*4]>128?1:0;
  const terrain=field(92314,[[8,5,.32],[25,13,.29],[77,40,.21],[190,95,.12],[360,180,.06]]);
  const wisps=field(9193,[[9,11,.37],[28,35,.30],[75,95,.20],[180,170,.09],[341,270,.04]]);
  const world=new Uint8Array(MW*MH*2),cloud=new Uint8Array(MW*MH*2);
  const fx=new Uint16Array(MW);for(let x=0;x<MW;x++)fx[x]=Math.floor(x*FW/MW);
  for(let y=0;y<MH;y++){
    const lat=90-(y+.5)*180/MH,abs=Math.abs(lat),fy=Math.min(FH-1,Math.floor(y*FH/MH))*FW;
    const row=y*MW,outRow=row*2,up=Math.max(0,y-9)*MW,down=Math.min(MH-1,y+9)*MW;
    const cloudBias=.018*Math.cos(lat*.13)+.055*Math.cos((abs-46)*.14);
    for(let x=0;x<MW;x++){
      const lon=(x+.5)*360/MW-180,n=terrain[fy+fx[x]],cl=wisps[fy+fx[x]]+cloudBias,land=mask[row+x];
      let code=0;
      if(!land){
        const near=mask[row+(x+9)%MW]||mask[row+(x+MW-9)%MW]||mask[up+x]||mask[down+x];
        code=near?3:n>.61?2:n>.41?1:0;
      }else{
        const d0=((lon-14)/34)**2+((lat-24)/10.5)**2;
        const d1=((lon-46)/16)**2+((lat-23)/10.5)**2;
        const d2=((lon-133)/17)**2+((lat+25)/10)**2;
        const d3=((lon-82)/29)**2+((lat-40)/10)**2;
        const d4=((lon+110)/11)**2+((lat-35)/8)**2;
        const dri=Math.min(d0,d1,d2,d3,d4),desert=dri<.72+n*.62;
        const andesX=-73.7+Math.sin((lat+12)*.075)*3.1;
        const andes=((lon-andesX)/4.6)**2+((lat+21)/31)**2;
        const rocky=((lon+112+(lat-45)*.18)/5.5)**2+((lat-45)/20)**2;
        const himalaya=((lon-87)/17)**2+((lat-30-(lon-87)*.13)/4.9)**2;
        const alps=((lon-10)/6.8)**2+((lat-46.2)/2.8)**2;
        const alpine=Math.min(andes,rocky,himalaya,alps)<.52+n*.88;
        const tropical=abs<23;
        if(abs>74+n*5||(lat>64&&lon>-73&&lon<-20&&n>.34)||lat<-68)code=11;
        else if(alpine&&n>.48)code=n>.73?11:10;
        else if(desert)code=dri<.45&&n>.43?9:8;
        else if(abs>59)code=12;
        else if(tropical)code=n>.52?5:4;
        else code=n>.66?7:n>.42?6:5;
      }
      const cv=cl>.68?3:cl>.61?2:cl>.55?1:0;
      world[outRow+x]=world[outRow+x+MW]=code;cloud[outRow+x]=cloud[outRow+x+MW]=cv;
    }
  }
  return {world,cloud};
}
class OrbitBackground{
  static rotationPeriod=MW/6.4;
  static earthTurns(t){return t/OrbitBackground.rotationPeriod;}
  static virtualSeconds(t){return Math.floor(OrbitBackground.earthTurns(t)*86400+1e-7);}
  static elapsedText(s){return Math.floor(s/86400)+"天 "+Math.floor(s%86400/3600)+"时 "+Math.floor(s%3600/60)+"分";}
  static sunAt(t=0){
    const a=-.32+TAU*((t%90)/90);return [.94*Math.sin(a),.342,.94*Math.cos(a)];
  }
  static eclipseAt(t=0){
    const z=OrbitBackground.sunAt(t)[2],x=Math.max(0,Math.min(1,(-z-.48)/.44));return x*x*(3-2*x);
  }
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});
    this.sky=document.createElement('canvas');this.sc=this.sky.getContext('2d',{alpha:false});
    this.globe=document.createElement('canvas');this.gc=this.globe.getContext('2d');
    this.buf=document.createElement('canvas');this.bc=this.buf.getContext('2d',{alpha:false});this.moon=document.createElement('canvas');this.mc=this.moon.getContext('2d');
    this.atlas=buildAtlas();this.W=this.H=0;this.stars=[];this.canvas.style.imageRendering='pixelated';
  }
  resize(){
    const rect=this.canvas.getBoundingClientRect(),W=Math.max(1,Math.round(rect.width||innerWidth)),H=Math.max(1,Math.round(rect.height||innerHeight));
    const dpr=Math.min(2,devicePixelRatio||1),width=Math.round(W*dpr),height=Math.round(H*dpr);
    if(this.W===width&&this.H===height)return false;
    this.W=width;this.H=height;
    this.h=Math.min(720,height);this.w=Math.max(160,Math.round(this.h*W/H));
    this.canvas.width=this.sky.width=this.buf.width=this.w;this.canvas.height=this.sky.height=this.buf.height=this.h;
    this.ctx.imageSmoothingEnabled=this.bc.imageSmoothingEnabled=false;
    this.makeSky();this.makeSphere();this.makeMoon();this.lastComposite=-Infinity;return true;
  }
  makeSky(){
    const c=this.sc,w=this.w,h=this.h,r=rand(124386),n=Math.floor(w*h/(370*4*(h/960)**2));
    c.fillStyle=shade(0);c.fillRect(0,0,w,h);this.stars=[];this.skyPainted=false;this.lastMoonRect=null;this.lastStars=[];
    const sz=Math.max(1,Math.floor(h/1200));
    for(let i=0;i<n;i++){
      const x=Math.floor(r()*w),y=Math.floor(r()*h),z=r();
      if(x<w*.22&&r()<.7)continue;
      c.fillStyle=shade(z>.96?4:z>.69?2:1);c.fillRect(x,y,sz,sz);
      if(z>.95&&x>w*.19)this.stars.push({x,y,sz,phase:r()*TAU});
    }
  }
  makeMoon(){
    const R=Math.max(5,Math.round(12*this.h/960)),D=2*R+1,n=D*D;this.moon.width=this.moon.height=D;this.moonImage=this.mc.createImageData(D,D);this.moonR=R;
    this.moonPixels=new Uint32Array(this.moonImage.data.buffer);this.moonNormals=[];
    for(let y=-R;y<=R;y++)for(let x=-R;x<=R;x++){const xx=x/R,yy=-y/R,z2=1-xx*xx-yy*yy;if(z2<0)continue;const crater=((xx+.33)**2+(yy-.16)**2<.055)||((xx-.25)**2+(yy+.42)**2<.035);this.moonNormals.push([(y+R)*D+x+R,xx,yy,Math.sqrt(z2),crater]);}
  }
  drawMoon(c,t){
    const w=this.w,h=this.h,R=this.moonR,angle=-.84+t*.012,a=Math.max(w*.40,this.R*1.5),b=this.R*.88,u=a*Math.cos(angle),v=b*Math.sin(angle),tilt=-.16;
    const cx=Math.round(w*.5+u*Math.cos(tilt)-v*Math.sin(tilt)),cy=Math.round(h*.5+u*Math.sin(tilt)+v*Math.cos(tilt)),[lx,ly,lz]=OrbitBackground.sunAt(t);
    for(const [i,x,y,z,crater] of this.moonNormals){const light=x*lx+y*ly+z*lz;let tone=light>.65?4:light>.25?3:light>0?2:1;if(crater&&tone>1)tone--;const k=PAL[tone];this.moonPixels[i]=(255<<24)|(k<<16)|(k<<8)|k;}
    this.mc.putImageData(this.moonImage,0,0);c.drawImage(this.moon,cx-R,cy-R);return [cx-R,cy-R,2*R+1,2*R+1];
  }
  makeSphere(){
    const R=Math.floor(this.h*.44),D=R*2+3,cap=D*D;
    this.R=R;this.D=D;this.lastShift=NaN;this.lastCloudShift=NaN;this.lastShiftFraction=NaN;this.lastCloudFraction=NaN;this.lastLightTick=NaN;this.lastClock=-Infinity;this.requestClock=NaN;this.slowCount=0;this.fastCount=0;this.slowMode=false;this.globe.width=this.globe.height=D;
    this.img=this.gc.createImageData(D,D);this.rgba=new Uint32Array(this.img.data.buffer);
    this.indices=new Uint32Array(cap);this.mapIndices=new Uint32Array(cap);this.normals=new Uint32Array(cap);this.phaseDither=new Uint16Array(cap);this.count=0;this.lighting=new Uint8Array(131072);this.lightNormals=new Float64Array(65536*4);for(let n=0;n<65536;n++){const x=(n>>8)/127.5-1,y=(n&255)/127.5-1,z=Math.sqrt(Math.max(0,1-x*x-y*y)),i=n*4;this.lightNormals[i]=x;this.lightNormals[i+1]=y;this.lightNormals[i+2]=z;this.lightNormals[i+3]=.82+.18*Math.min(1,z*4);}
    this.lut=new Uint32Array(16*4*16);
    const colors=[[39,51,64],[48,62,76],[55,70,83],[66,83,92],[75,94,84],[84,101,91],[95,108,94],[105,113,98],[111,112,91],[125,120,102],[108,111,106],[158,166,168],[108,118,112]];
    for(let l=0;l<16;l++)for(let k=0;k<16;k++)for(let cv=0;cv<4;cv++){
      const rgb=colors[Math.min(k,colors.length-1)],light=.11+.89*l/15,mix=cv===1?.12:cv===2?.25:cv===3?.43:0;
      const r=Math.round((rgb[0]*(1-mix)+174*mix)*light),g=Math.round((rgb[1]*(1-mix)+180*mix)*light),b=Math.round((rgb[2]*(1-mix)+183*mix)*light);
      this.lut[l*64+k*4+cv]=(255<<24)|(b<<16)|(g<<8)|r;
    }
    const tilt=.25,ct=Math.cos(tilt),st=Math.sin(tilt);
    for(let y=0;y<D;y++)for(let x=0;x<D;x++){
      const dx=(x-D/2+.5)/R,dy=-(y-D/2+.5)/R,rs=dx*dx+dy*dy;if(rs>1)continue;
      const z=Math.sqrt(Math.max(0,1-rs)),xx=dx*ct+dy*st,yy=-dx*st+dy*ct;
      const lat=Math.asin(Math.max(-1,Math.min(1,yy)))*180/Math.PI,lon=Math.atan2(xx,z)*180/Math.PI;
      const mx=(lon+180)*MW/360,my=Math.max(0,Math.min(MH-1,Math.floor((90-lat)*MH/180)));
      const n=this.count++;this.indices[n]=y*D+x;this.mapIndices[n]=my*MW*2+Math.min(MW-1,Math.floor(mx));
      this.normals[n]=(Math.round((dx+1)*127.5)<<8)|Math.round((dy+1)*127.5)|(((x+y)&1)<<16);const a=(x*73+y*151+(x^y)*29)&255,b=(x*181+y*91+(x+y)*17)&255;this.phaseDither[n]=a|(b<<8);
    }
  }
  render(t=0,clock=NaN,force=false,targetFps=30){
    const changed=this.resize();t=Number.isFinite(t)?t:0;
    const timed=Number.isFinite(clock),baseInterval=1000/Math.max(1,Math.min(30,Number(targetFps)||30));
    if(changed||force){this.requestClock=NaN;this.slowCount=0;this.fastCount=0;this.slowMode=false;}
    if(timed){const dt=clock-this.requestClock;this.requestClock=clock;if(Number.isFinite(dt)&&dt>0&&dt<2000){if(dt>baseInterval*1.55){this.slowCount++;this.fastCount=0;}else if(dt<baseInterval*1.24){this.fastCount++;this.slowCount=0;}else{this.fastCount=0;this.slowCount=0;}if(this.slowCount>=6)this.slowMode=true;if(this.fastCount>=12)this.slowMode=false;}}
    const interval=baseInterval*(this.slowMode?2:1);
    if(!changed&&!force&&t>=this.lastComposite){
      if(timed&&clock>=this.lastClock&&clock-this.lastClock<interval-1.5)return;
      if(!timed&&t===this.lastComposite)return;
    }
    this.lastComposite=t;if(timed)this.lastClock=clock;
    const tick=Math.floor(t*30),qt=tick/30,raw=-50*MW/360+OrbitBackground.earthTurns(t)*MW,rawCloud=-50*MW/360+t*8.5+71,base=Math.floor(raw),baseCloud=Math.floor(rawCloud);
    const shift=((base%MW)+MW)%MW,cshift=((baseCloud%MW)+MW)%MW,sf=Math.floor((raw-base)*256),cf=Math.floor((rawCloud-baseCloud)*256);
    const lightChanged=tick!==this.lastLightTick,textureChanged=shift!==this.lastShift||cshift!==this.lastCloudShift||sf!==this.lastShiftFraction||cf!==this.lastCloudFraction;
    if(lightChanged||textureChanged){
      this.lastShift=shift;this.lastCloudShift=cshift;this.lastShiftFraction=sf;this.lastCloudFraction=cf;this.lastLightTick=tick;
      const {count,indices,mapIndices,normals,phaseDither,lighting,lut,rgba,atlas}=this,{world,cloud}=atlas;
      if(lightChanged){
        const sun=OrbitBackground.sunAt(qt),nrm=this.lightNormals;
        for(let n=0;n<65536;n++){
          const i=n*4,diffuse=nrm[i]*sun[0]+nrm[i+1]*sun[1]+nrm[i+2]*sun[2],q=(diffuse+.13)/.26,a=q<0?0:q>1?1:q,twilight=a*a*(3-2*a),light=(.35+.65*(diffuse>0?diffuse:0))*twilight*nrm[i+3]*15,l=(light+.26)|0,h=(light+.74)|0;
          lighting[n]=l<0?0:l>15?15:l;lighting[n|65536]=h<0?0:h>15?15:h;
        }
      }
      for(let i=0;i<count;i++){
        const m=mapIndices[i],d=phaseDither[i],a=shift+((d&255)<sf?1:0),b=cshift+((d>>8)<cf?1:0);rgba[indices[i]]=lut[lighting[normals[i]]*64+world[m+a]*4+cloud[m+b]];
      }
      this.gc.putImageData(this.img,0,0);
    }
    const c=this.ctx,w=this.w,h=this.h;c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;
    const restore=q=>{if(!q)return;const x=Math.max(0,q[0]),y=Math.max(0,q[1]),rw=Math.min(w,q[0]+q[2])-x,rh=Math.min(h,q[1]+q[3])-y;if(rw>0&&rh>0)c.drawImage(this.sky,x,y,rw,rh,x,y,rw,rh);};
    if(!this.skyPainted){c.drawImage(this.sky,0,0);this.skyPainted=true;}else{restore(this.lastMoonRect);for(const q of this.lastStars)restore(q);}
    this.lastStars=[];for(const s of this.stars){if(Math.sin(t*.6+s.phase)<.25)continue;c.fillStyle=shade(4);c.fillRect(s.x,s.y,s.sz,s.sz);c.fillStyle=shade(2);c.fillRect(s.x-s.sz,s.y,s.sz,s.sz);c.fillRect(s.x+s.sz,s.y,s.sz,s.sz);c.fillRect(s.x,s.y+s.sz,s.sz,s.sz);c.fillRect(s.x,s.y-s.sz,s.sz,s.sz);this.lastStars.push([s.x-s.sz,s.y-s.sz,3*s.sz,3*s.sz]);}
    this.lastMoonRect=this.drawMoon(c,t);
    const px=Math.round(w*.5),py=Math.round(h*.5);c.drawImage(this.globe,px-Math.floor(this.D/2),py-Math.floor(this.D/2));
  }
}
window.OrbitBackground=OrbitBackground;
})();