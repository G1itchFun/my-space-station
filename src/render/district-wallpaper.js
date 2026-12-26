(function(g){
'use strict';
const norm=v=>{let d=Math.hypot(...v)||1;return v.map(x=>x/d)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sub=(a,b)=>a.map((v,i)=>v-b[i]);
function slot(bounds,camera,width,height){
 if(!bounds||!width||!height)return null;
 const e=norm(camera.eye||[.14,.79,1]),r=norm(cross(Math.abs(e[1])>.9999?[0,0,1]:[0,1,0],e)),u=norm(cross(e,r)),hh=camera.halfHeight,hw=hh*width/height,t=camera.target||[0,0,0],ox=(camera.xOffset||0)*.5;let left=1,right=0,top=1,bottom=0;
 if(!(hh>0))return null;
 for(const b of (Array.isArray(bounds)?bounds:[bounds])){
  const p=[(b.lo[0]+b.hi[0])*.5-t[0],(b.lo[1]+b.hi[1])*.5-t[1],(b.lo[2]+b.hi[2])*.5-t[2]],h=[(b.hi[0]-b.lo[0])*.5,(b.hi[1]-b.lo[1])*.5,(b.hi[2]-b.lo[2])*.5],sx=.5+ox+dot(p,r)/(2*hw),sy=.5-dot(p,u)/(2*hh),dx=(Math.abs(r[0])*h[0]+Math.abs(r[1])*h[1]+Math.abs(r[2])*h[2])/(2*hw)+1e-8,dy=(Math.abs(u[0])*h[0]+Math.abs(u[1])*h[1]+Math.abs(u[2])*h[2])/(2*hh)+1e-8;
  left=Math.min(left,sx-dx);right=Math.max(right,sx+dx);top=Math.min(top,sy-dy);bottom=Math.max(bottom,sy+dy);
 }

 const edge=.018,gap=.026,L=Math.max(0,left-gap-edge),R=Math.max(0,1-right-gap-edge),T=Math.max(0,top-gap-edge),B=Math.max(0,1-bottom-gap-edge),out=[];
 function push(x,y,w,h){if(w*width>=110&&h*height>=100)out.push({rect:[x,y,w,h],score:Math.min(w*width,h*height)**2*(x>.5?1.12:1)});}
 push(1-edge-Math.min(.41,R),.19,Math.min(.41,R),.62);
 push(edge,.19,Math.min(.41,L),.62);
 push(.15,edge,.70,Math.min(.34,T));
 push(.15,1-edge-Math.min(.34,B),.70,Math.min(.34,B));
 out.sort((a,b)=>b.score-a.score);
 return out.length?out[0].rect:null;
}
function clearStrip(v,bounds,camera,W,H){
 if(!v||v.width!==W||v.height!==H)return false;
 const e=norm(camera.eye||[.14,.79,1]),r=norm(cross(Math.abs(e[1])>.9999?[0,0,1]:[0,1,0],e)),u=norm(cross(e,r)),s=H/(2*camera.halfHeight),t=camera.target||[0,0,0],cx=W*(1+(camera.xOffset||0))*.5,cy=H*.5;
 let x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity;
 for(const b of bounds){const p=[(b.lo[0]+b.hi[0])*.5-t[0],(b.lo[1]+b.hi[1])*.5-t[1],(b.lo[2]+b.hi[2])*.5-t[2]],h=b.hi.map((x,i)=>(x-b.lo[i])*.5),x=cx+dot(p,r)*s,y=cy-dot(p,u)*s,dx=h.reduce((a,q,i)=>a+q*Math.abs(r[i]),0)*s,dy=h.reduce((a,q,i)=>a+q*Math.abs(u[i]),0)*s;x1=Math.min(x1,x-dx);x2=Math.max(x2,x+dx);y1=Math.min(y1,y-dy);y2=Math.max(y2,y+dy);}
 const a=v.area,gapX=Math.max(3,W*.016),gapY=Math.max(3,H*.016);
 return v.side==='right'?x2+gapX<=a[0]:v.side==='left'?x1-gapX>=a[0]+a[2]:v.side==='top'?y1-gapY>=a[1]+a[3]:y2+gapY<=a[1];
}
function init(opts={}){
 if(!opts.resource||!opts.primaryCanvas)throw Error('District wallpaper needs resource planner and primary canvas');
 const resource=opts.resource,primary=opts.primaryCanvas,doc=opts.document||g.document,host=opts.host||primary.parentNode||doc.body,baseline=resource.stream.primary.modules.filter(m=>m.worldBounds).map(m=>m.worldBounds);
 let canvas=null,engine=null,adapter=null,mode=null,rect=null,arrivalView=null,disposed=false,shown=false,lastTime=-Infinity,lastKey='',lastState=null,draws=0,contextListener=null;const routes=new Map();
 const makeCanvas=opts.createCanvas||(()=>doc.createElement('canvas'));
 function disposeEngine(){if(contextListener&&canvas){canvas.removeEventListener?.('webglcontextlost',contextListener);contextListener=null;}adapter?.dispose();adapter=null;if(engine?.gl){try{engine.gl.getExtension('WEBGL_lose_context')?.loseContext()}catch{}}engine=null;}
 function detach(){if(canvas){if(contextListener)canvas.removeEventListener?.('webglcontextlost',contextListener);contextListener=null;canvas.remove?.();if(canvas.parentNode===host)host.removeChild?.(canvas);}canvas=null;}
 function install(forceCPU=false){
  if(disposed)return false;disposeEngine();detach();canvas=makeCanvas();canvas.id='orbital-district-layer';canvas.setAttribute?.('aria-hidden','true');
  const style=canvas.style;Object.assign(style,{position:'absolute',inset:'auto',margin:'0',padding:'0',border:'0',background:'transparent',pointerEvents:'none',zIndex:'1',display:'none'});
  if(rect)place(rect);host.appendChild(canvas);
  try{engine=forceCPU?new g.OrbitCpuEngine(canvas):new g.OrbitEngine(canvas);mode=forceCPU?'CPU':'WebGL';}
  catch(error){if(forceCPU){detach();return false}return install(true)}
  adapter=frameAdapter(engine);
  if(mode==='WebGL'){
   contextListener=e=>{e.preventDefault?.();if(disposed)return;install(true);lastTime=-Infinity;lastKey='';};
   canvas.addEventListener?.('webglcontextlost',contextListener);
  }
  shown=false;return true;
 }
 function frameAdapter(renderer){
  const meshes=new Map();
  return {render(state,phase,cam,physical=null){
   const f=physical?{items:physical,arrivalValid:true}:resource.renderFrame?resource.renderFrame(state,phase,{aspect:cam.aspect,elapsed:cam.visualTime}):resource.frame(state,phase,{aspect:cam.aspect}),key=[state.activeZone,state.slot,arrivalView.side,arrivalView.rect.join(','),arrivalView.area.join(','),cam.eye.join(','),cam.halfHeight].join('|');
   let route;if(routes.has(key))route=routes.get(key);else{route=g.OrbitDistrictArrival.plan(state,resource.schedule(state.activeZone).zone,arrivalView,cam);if(routes.size>=24)routes.delete(routes.keys().next().value);routes.set(key,route)}
   const items=f.items.map(it=>{let mesh=meshes.get(it.key);if(mesh)meshes.delete(it.key);else mesh=renderer.mesh(it.data);meshes.set(it.key,mesh);while(meshes.size>256){const k=meshes.keys().next().value,m=meshes.get(k);meshes.delete(k);renderer.disposeMesh?.(m)}const moving=it.kind==='construction'||it.kind==='supply';return {mesh,pos:!physical&&moving&&route?g.OrbitDistrictArrival.motion(route,state):it.pos,rotationY:it.rotationY,scale:it.scale,localLight:it.localLight,importantLamp:it.importantLamp,static:it.kind==='installed'||it.static===true}});
   renderer.render(items,cam);return {...f,arrivalPlan:route,arrivalValid:!f.items.some(i=>i.kind==='construction'||i.kind==='supply')||!!route,arrivalCamera:cam,arrivalView};
  },dispose(){for(const m of meshes.values())renderer.disposeMesh?.(m);meshes.clear()},get meshCount(){return meshes.size}};
 }
 function place(q){
  rect=q;const st=canvas?.style;if(!st)return;st.left=q[0]+'px';st.top=q[1]+'px';st.width=q[2]+'px';st.height=q[3]+'px';
 }
 function hide(){shown=false;if(canvas)canvas.style.display='none';}
 function resize(camera,primaryBounds){
  if(disposed)return null;const current=opts.getPrimaryCanvas?.()||primary,b=current.getBoundingClientRect(),W=b.width||current.clientWidth||g.innerWidth,H=b.height||current.clientHeight||g.innerHeight,hb=host.getBoundingClientRect?.()||{left:0,top:0};
  const valid=b=>b&&Array.isArray(b.lo)&&Array.isArray(b.hi)&&b.lo.length===3&&b.hi.length===3&&b.lo.every((v,i)=>Number.isFinite(v)&&Number.isFinite(b.hi[i])&&v<=b.hi[i]),dynamic=(Array.isArray(primaryBounds)?primaryBounds:primaryBounds?[primaryBounds]:[]).map(v=>v?.worldBounds||v?.renderBounds||v).filter(valid),bounds=[...(baseline.length?baseline:[resource.stream.primary.worldBounds]),...dynamic],q=slot(bounds,camera,W,H);if(!q&&!clearStrip(arrivalView,bounds,camera,W,H)){hide();return null}
  const keep=clearStrip(arrivalView,bounds,camera,W,H),fraction=keep?arrivalView.fraction:q,px=keep?arrivalView.rect:[Math.ceil(q[0]*W),Math.ceil(q[1]*H),Math.floor(q[2]*W)-2,Math.floor(q[3]*H)-2],local=keep?arrivalView:{...g.OrbitDistrictArrival.extend(px,W,H),fraction:q.slice()},area=local.area,position=[Math.ceil((b.left||0)-(hb.left||0)+area[0]),Math.ceil((b.top||0)-(hb.top||0)+area[1]),area[2],area[3]];arrivalView=local;
  if(!rect||position.some((v,i)=>v!==rect[i])){place(position);lastKey='';}
  return {fraction,width:W,height:H,pixels:position};
 }
 function update(input={}){
  if(disposed)return null;
  if(input.enabled===false){hide();return null;}
  if(input.paused||input.visible===false||doc.hidden)return lastState;
  if(!input.camera||input.tick===undefined)return null;
  const view=resize(input.camera,input.primaryBounds);if(!view)return null;
  if(!engine&&!install(opts.forceCPU===true))return null;
  const now=Number(input.now??g.performance?.now?.()??Date.now()),limit=mode==='CPU'?Math.min(20,opts.maxFps||20):Math.min(30,opts.maxFps||30),state=typeof input.tick==='object'?input.tick:resource.state(input.tick,input.phase||0),key=[state.resourceTick,state.phase,input.camera.eclipse||0,rect.join(','),input.physicalItems?input.physicalItems.map(x=>x.pos.join(',')).join('|'):''].join(':');
  if(!input.force&&shown&&now-lastTime<1000/limit)return lastState;
  if(!input.force&&shown&&key===lastKey)return lastState;
  const c=resource.stream.views(state.streamState,{aspect:view.width/view.height,inset:view.fraction}).construction;
  canvas.style.display='block';shown=true;
  const cam=g.OrbitDistrictArrival.camera(arrivalView,{target:c.target,eye:input.camera.eye||[.14,.79,1],halfHeight:c.halfHeight,xOffset:0,eclipse:input.camera.eclipse||0,lampPulse:input.camera.lampPulse||1,visualTime:input.visualTime??input.camera.visualTime??now/1000,aspect:rect[2]/rect[3]});
  lastState=adapter.render(state,state.phase,cam,input.physicalItems||null);lastTime=now;lastKey=key;draws++;return lastState;
 }
 function destroy(){if(disposed)return;disposed=true;shown=false;disposeEngine();detach();rect=null;lastState=null;}
 return {update,resize,hide,destroy,get canvas(){return canvas},get stats(){return{mode,draws,shown,rect:rect?.slice()||null,meshCount:adapter?.meshCount||0,arrivalSide:arrivalView?.side||null,arrivalValid:lastState?.arrivalValid??null,disposed,background:false,primaryCameraUnchanged:true}}};
}
g.OrbitDistrictWallpaper={init,slot};
})(typeof window!=='undefined'?window:globalThis);