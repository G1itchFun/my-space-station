(function (global) {
  'use strict';
  const vertexSource = `
    precision highp float;
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    attribute float aEmissive;
    attribute vec3 aOffset;
    uniform float uBatch;
    uniform vec3 uPosition;
    uniform vec3 uScale;
    uniform vec2 uRotation;
    uniform vec3 uHingeAxis;
    uniform vec2 uHingeRotation;
    uniform vec3 uTarget;
    uniform vec3 uRight;
    uniform vec3 uUp;
    uniform mediump vec3 uEye;
    uniform mediump float uEclipse;
    uniform mediump float uStrictLighting;
    uniform mediump float uLocalLight;
    uniform mediump float uLampPulse;
    uniform mediump float uLampOverride;
    uniform vec2 uSize;
    uniform float uDepth;
    uniform float uXOffset;
    varying mediump vec3 vNormal;
    varying mediump vec3 vColor;
    varying mediump float vEmissive;
    vec3 rotateY(vec3 p) {
      return vec3(uRotation.x*p.x + uRotation.y*p.z, p.y,
                 -uRotation.y*p.x + uRotation.x*p.z);
    }
    vec3 hingeRotate(vec3 p) {
      return p*uHingeRotation.x+cross(uHingeAxis,p)*uHingeRotation.y+uHingeAxis*dot(uHingeAxis,p)*(1.0-uHingeRotation.x);
    }
    void main() {
      vec3 p = rotateY(hingeRotate(aPosition) * uScale) + (uBatch > .5 ? aOffset : uPosition) - uTarget;
      gl_Position = vec4(dot(p,uRight)/uSize.x + uXOffset,
                         dot(p,uUp)/uSize.y, -dot(p,uEye)/uDepth, 1.0);
      vNormal = normalize(rotateY(hingeRotate(aNormal) / max(abs(uScale), vec3(.00001))));
      vColor = aColor;
      vEmissive = aEmissive;
    }`;
  const fragmentSource = `
    precision mediump float;
    varying mediump vec3 vNormal;
    varying mediump vec3 vColor;
    varying mediump float vEmissive;
    uniform mediump vec3 uEye;
    uniform mediump float uEclipse;
    uniform mediump float uStrictLighting;
    uniform mediump float uLocalLight;
    uniform mediump float uLampPulse;
    uniform mediump float uLampOverride;
    void main() {
      vec3 n = normalize(vNormal);
      vec3 light = normalize(vec3(-.62, .96, .52));
      float d = dot(n, light);
      float a = smoothstep(-.31,-.27,d);
      float b = smoothstep(.16,.22,d);
      float c = smoothstep(.60,.68,d);
      float k = .78 + .09*a + .08*b + .05*c;
      vec3 tint = mix(vec3(.90,.94,1.0),vec3(1.0,.99,.98),a*.67+b*.33);
      vec3 col = vColor * k * tint;
      col += c * vec3(.012,.012,.010);
      float rim = 1.0-smoothstep(.08,.28,abs(dot(n, normalize(uEye))));
      col = mix(col,col*vec3(.68,.75,.83),rim*.13);
      float high = max(vColor.r,max(vColor.g,vColor.b));
      float low = min(vColor.r,min(vColor.g,vColor.b));
      float emit = smoothstep(.32,.64,high)*smoothstep(.18,.46,high-low);
      col *= uStrictLighting>.5 ? mix(1.0-uLampOverride*step(.5,vEmissive)*(1.0-max(.18,uLampPulse)),max(.20+.26*step(.5,vEmissive)*uLampPulse,uLocalLight),uEclipse) : 1.0-uEclipse*.22*(1.0-emit);
      gl_FragColor = vec4(clamp(col,0.0,1.0),1.0);
    }`;
  const norm = (v) => { const n=Math.hypot(...v)||1; return v.map(x=>x/n); };
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const compile = (gl,type,source) => {
    const s=gl.createShader(type); gl.shaderSource(s,source); gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) {
      const log=gl.getShaderInfoLog(s); gl.deleteShader(s); throw Error('Orbit shader: '+log);
    }
    return s;
  };

  const origin=[0,0,0],one=[1,1,1],lightValue=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0,pulseValue=v=>Number.isFinite(v)?Math.max(.5,Math.min(1,v)):1;
  function solid(mesh){
    if(mesh.closed!==undefined)return mesh.closed;
    const d=mesh.data,n=d.length/27,edges=new Map(),par=new Int32Array(n),vol=new Float64Array(n),valid=new Uint8Array(n);
    for(let i=0;i<n;i++)par[i]=i;
    const find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i;};
    const unite=(i,j)=>{i=find(i);j=find(j);if(i!==j)par[j]=i;};
    const key=i=>Math.round(d[i]*1e5)+','+Math.round(d[i+1]*1e5)+','+Math.round(d[i+2]*1e5);
    for(let i=0,f=0;i<d.length;i+=27,f++){
      const keys=[key(i),key(i+9),key(i+18)];if(keys[0]===keys[1]||keys[1]===keys[2]||keys[2]===keys[0])continue;
      valid[f]=1;vol[f]=(d[i]*(d[i+10]*d[i+20]-d[i+11]*d[i+19])+d[i+1]*(d[i+11]*d[i+18]-d[i+9]*d[i+20])+d[i+2]*(d[i+9]*d[i+19]-d[i+10]*d[i+18]))/6;
      for(let j=0;j<3;j++){const a=keys[j],b=keys[(j+1)%3],k=a<b?a+'|'+b:b+'|'+a,sgn=a<b?1:-1,old=edges.get(k);if(old){old.balance+=sgn;unite(f,old.face)}else edges.set(k,{balance:sgn,face:f});}
    }
    for(const x of edges.values())if(x.balance!==0)return mesh.closed=false;
    const volumes=new Map();for(let i=0;i<n;i++)if(valid[i]){const j=find(i);volumes.set(j,(volumes.get(j)||0)+vol[i]);}
    for(const v of volumes.values())if(!(v>1e-11))return mesh.closed=false;
    return mesh.closed=volumes.size>0;
  }
  function boxVisible(mesh,pos,sc,co,si,target,right,up,eye,hw,hh,offset,depth,W,H){
    const a=mesh.bounds[0],b=mesh.bounds[1],cx=(a[0]+b[0])*.5*sc[0],cy=(a[1]+b[1])*.5*sc[1],cz=(a[2]+b[2])*.5*sc[2];
    const p=[co*cx+si*cz+pos[0]-target[0],cy+pos[1]-target[1],-si*cx+co*cz+pos[2]-target[2]];
    const h=[(b[0]-a[0])*.5*Math.abs(sc[0]),(b[1]-a[1])*.5*Math.abs(sc[1]),(b[2]-a[2])*.5*Math.abs(sc[2])];
    const project=v=>[p[0]*v[0]+p[1]*v[1]+p[2]*v[2],Math.abs(v[0]*co-v[2]*si)*h[0]+Math.abs(v[1])*h[1]+Math.abs(v[0]*si+v[2]*co)*h[2]];
    const x=project(right),y=project(up),z=project(eye),nx=x[0]+offset*hw;
    return nx+x[1]>=-hw-2*hw/W&&nx-x[1]<=hw+2*hw/W&&y[0]+y[1]>=-hh-2*hh/H&&y[0]-y[1]<=hh+2*hh/H&&z[0]+z[1]>=-depth&&z[0]-z[1]<=depth;
  }
  const noHinge={axis:[0,0,1],angle:0};
  function hingeOf(item){const h=item.hinge;return h&&h.axis&&Math.abs(h.angle)>1e-12?{axis:norm(h.axis),angle:h.angle}:noHinge;}
  function hingeBounds(mesh,h){if(h===noHinge)return mesh;const c=Math.cos(h.angle),s=Math.sin(h.angle),a=h.axis,b=mesh.bounds,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const x of [b[0][0],b[1][0]])for(const y of [b[0][1],b[1][1]])for(const z of [b[0][2],b[1][2]]){const v=[x,y,z],q=cross(a,v),d=a.reduce((n,k,i)=>n+k*v[i],0);for(let i=0;i<3;i++){const p=c*v[i]+s*q[i]+(1-c)*a[i]*d;lo[i]=Math.min(lo[i],p);hi[i]=Math.max(hi[i],p);}}return {bounds:[lo,hi]};}
  class OrbitEngine {
    constructor(canvas) {
      if (!canvas || !canvas.getContext) throw Error('OrbitEngine requires a canvas');
      this.canvas=canvas;
      const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,depth:true,stencil:false,powerPreference:'low-power'}) || canvas.getContext('experimental-webgl',{alpha:true,antialias:true,depth:true});
      if(!gl) throw Error('WebGL 3D is unavailable on this device');
      this.gl=gl;
      const vs=compile(gl,gl.VERTEX_SHADER,vertexSource), fs=compile(gl,gl.FRAGMENT_SHADER,fragmentSource);
      const p=gl.createProgram(); gl.attachShader(p,vs); gl.attachShader(p,fs); gl.linkProgram(p);
      gl.deleteShader(vs); gl.deleteShader(fs);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error('Orbit program: '+gl.getProgramInfoLog(p));
      this.program=p; gl.useProgram(p);
      this.a={}; this.u={};
      ['aPosition','aNormal','aColor','aEmissive','aOffset'].forEach(n=>this.a[n]=gl.getAttribLocation(p,n));
      ['uPosition','uScale','uRotation','uTarget','uRight','uUp','uEye','uSize','uDepth','uXOffset','uEclipse','uStrictLighting','uLocalLight','uLampPulse','uLampOverride','uBatch','uHingeAxis','uHingeRotation'].forEach(n=>this.u[n]=gl.getUniformLocation(p,n));
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
      gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);this.uintIndices=!!gl.getExtension('OES_element_index_uint');this.strictLighting=!!global.OrbitLighting;
      gl.disable(gl.BLEND); gl.clearColor(0,0,0,0);
      this.batchRuns=[];this.batchReady=typeof gl.disableVertexAttribArray==='function'&&this.a.aOffset>=0;this.resize();
    }
    resize() {
      const c=this.canvas;
      const rect=c.getBoundingClientRect();
      const dpr=Math.min(1.75,global.devicePixelRatio||1);
      const w=Math.max(1,Math.round((rect.width||c.clientWidth||c.width||1)*dpr));
      const h=Math.max(1,Math.round((rect.height||c.clientHeight||c.height||1)*dpr));
      if(c.width!==w||c.height!==h) {c.width=w;c.height=h;}
      this.gl.viewport(0,0,w,h);
      this.width=w; this.height=h;
      return this;
    }
    mesh(data) {
      if(!(data instanceof Float32Array)) data=new Float32Array(data);
      if(data.length%27) throw Error('OrbitEngine mesh data must be triangles with stride 9');
      const gl=this.gl,buffer=gl.createBuffer(),packed=new Float32Array(data.length/9*10),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
      const mask=this.strictLighting?global.OrbitLighting.mask(data):null;
      for(let i=0,j=0;i<data.length;i+=9,j+=10){packed.set(data.subarray(i,i+9),j);packed[j+9]=mask?mask[Math.floor(i/27)]:0;for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],data[i+k]);hi[k]=Math.max(hi[k],data[i+k]);}}
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,packed,gl.STATIC_DRAW);
      return {buffer,count:data.length/9,data,bounds:[lo,hi],indices:new Map(),mask};
    }
    disposeMesh(mesh) {if(mesh&&mesh.buffer){this.gl.deleteBuffer(mesh.buffer);for(const x of mesh.indices.values())this.gl.deleteBuffer(x.buffer);mesh.indices.clear();}}
    frontIndex(mesh,sc,co,si,dir){
      if(!mesh.closed||sc.some(x=>!(x>0)))return null;
      const x=(dir[0]*co-dir[2]*si)/sc[0],y=dir[1]/sc[1],z=(dir[0]*si+dir[2]*co)/sc[2],len=Math.hypot(x,y,z)||1,view=[x/len,y/len,z/len],key=view.join(',');
      let item=mesh.indices.get(key);if(item)return item;
      const gl=this.gl,wide=mesh.count>65535;if(wide&&!this.uintIndices)return null;
      const idx=wide?new Uint32Array(mesh.count):new Uint16Array(mesh.count),d=mesh.data;let n=0;
      for(let j=0;j<mesh.count;j+=3){const k=j*9;if(d[k+3]*view[0]+d[k+4]*view[1]+d[k+5]*view[2]>=-1e-6){idx[n++]=j;idx[n++]=j+1;idx[n++]=j+2;}}
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx.subarray(0,n),gl.STATIC_DRAW);
      if(mesh.indices.size>=4){const old=mesh.indices.keys().next().value;gl.deleteBuffer(mesh.indices.get(old).buffer);mesh.indices.delete(old);}
      item={buffer,count:n,type:wide?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,vertices:idx.subarray(0,n)};mesh.indices.set(key,item);return item;
    }
    _batchMatch(run,entries,dir){
      if(!run||run.entries.length!==entries.length||run.dir!==dir)return false;
      for(let i=0;i<entries.length;i++){const a=run.entries[i],b=entries[i];if(a.mesh!==b.mesh||a.ind!==b.ind||a.pos[0]!==b.pos[0]||a.pos[1]!==b.pos[1]||a.pos[2]!==b.pos[2])return false;}
      return true;
    }
    _batchRun(entries,dir,old){
      if(this._batchMatch(old,entries,dir))return old;
      if(old)this.gl.deleteBuffer(old.buffer);
      const gl=this.gl,count=entries.reduce((n,e)=>n+(e.ind?e.ind.count:e.mesh.count),0),d=new Float32Array(count*13);let j=0;
      for(const e of entries){const raw=e.mesh.data,indices=e.ind?.vertices,vertices=e.ind?.count??e.mesh.count,mask=e.mesh.mask;
        for(let i=0;i<vertices;i++){const k=(indices?indices[i]:i)*9;for(let q=0;q<9;q++)d[j+q]=raw[k+q];d[j+9]=mask?mask[Math.floor(k/27)]:0;d[j+10]=e.pos[0];d[j+11]=e.pos[1];d[j+12]=e.pos[2];j+=13;}
      }
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);
      return {buffer,count,dir,entries:entries.map(e=>({mesh:e.mesh,ind:e.ind,pos:e.pos.slice()}))};
    }
    _setAttributes(stride){
      const gl=this.gl,a=this.a;gl.vertexAttribPointer(a.aPosition,3,gl.FLOAT,false,stride,0);gl.vertexAttribPointer(a.aNormal,3,gl.FLOAT,false,stride,12);gl.vertexAttribPointer(a.aColor,3,gl.FLOAT,false,stride,24);gl.vertexAttribPointer(a.aEmissive,1,gl.FLOAT,false,stride,36);
    }
    render(list,camera) {
      const gl=this.gl, u=this.u, a=this.a;
      if(gl.isContextLost()) return;
      this.resize();
      gl.useProgram(this.program);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const target=camera.target||[0,0,0];
      const dir=norm(camera.eye||[.4,.6,1]);
      const axis=Math.abs(dir[1])>.9999?[0,0,1]:[0,1,0];
      const right=norm(cross(axis,dir));
      const up=norm(cross(dir,right));
      const hh=Math.max(.01,camera.halfHeight||10), hw=hh*this.width/this.height;
      gl.uniform3fv(u.uTarget,target); gl.uniform3fv(u.uEye,dir); gl.uniform3fv(u.uRight,right); gl.uniform3fv(u.uUp,up);
      gl.uniform2f(u.uSize,hw,hh); gl.uniform1f(u.uDepth,Math.max(50,hh*30)); gl.uniform1f(u.uXOffset,camera.xOffset||0);const eclipse=lightValue(camera.eclipse);gl.uniform1f(u.uEclipse,eclipse);
      gl.uniform1f(u.uStrictLighting,this.strictLighting?1:0);const lampPulse=eclipse>0?pulseValue(camera.lampPulse):1;
      gl.enableVertexAttribArray(a.aPosition);gl.enableVertexAttribArray(a.aNormal);gl.enableVertexAttribArray(a.aColor);gl.enableVertexAttribArray(a.aEmissive);
      let total=0,submitted=0,culled=0,offscreen=0,calls=0,cached=0,cull=false,batches=0,batchedItems=0;
      const offset=camera.xOffset||0,depth=Math.max(50,hh*30),visible=[];
      for(const item of list){
        if(!item||!item.mesh||!item.mesh.count||item.visible===false)continue;
        const mesh=item.mesh,sc=item.scale===undefined?one:typeof item.scale==='number'?[item.scale,item.scale,item.scale]:item.scale,pos=item.pos||origin;
        const angle=item.rotationY||0,co=Math.cos(angle),si=Math.sin(angle),hinge=hingeOf(item);total+=mesh.count/3;
        if(!boxVisible(hingeBounds(mesh,hinge),pos,sc,co,si,target,right,up,dir,hw,hh,offset,depth,this.width,this.height)){offscreen++;continue;}
        if(item.static===true&&hinge===noHinge&&mesh.closed===undefined)solid(mesh);
        const canCull=mesh.closed===true&&sc.every(v=>v>0),ind=item.static===true&&hinge===noHinge&&canCull?this.frontIndex(mesh,sc,co,si,dir):null;
        if(ind&&ind.count===0){culled+=mesh.count/3;continue;}
        const alarm=Number.isFinite(item.lampPulse),local=lightValue(item.localLight),pulse=alarm?lightValue(item.lampPulse):lampPulse,eligible=this.batchReady&&item.static===true&&hinge===noHinge&&angle===0&&sc.every(v=>v===1);
        visible.push({mesh,sc,pos,co,si,hinge,canCull,ind,alarm,local,pulse,eligible,key:canCull+'|'+local+'|'+alarm+'|'+(alarm?pulse:0)});
      }
      const useCull=e=>{if(e.canCull!==cull){if(e.canCull)gl.enable(gl.CULL_FACE);else gl.disable(gl.CULL_FACE);cull=e.canCull;}};
      const uniforms=e=>{gl.uniform3fv(u.uHingeAxis,e.hinge.axis);gl.uniform2f(u.uHingeRotation,Math.cos(e.hinge.angle),Math.sin(e.hinge.angle));gl.uniform1f(u.uLocalLight,e.local);gl.uniform1f(u.uLampOverride,e.alarm?1:0);gl.uniform1f(u.uLampPulse,e.pulse)};
      const count=e=>{submitted+=(e.ind?e.ind.count:e.mesh.count)/3;culled+=e.ind?(e.mesh.count-e.ind.count)/3:0;if(e.ind)cached++};
      let runIndex=0;const ray=dir.join(',');
      if(this.batchReady)gl.disableVertexAttribArray(a.aOffset);gl.uniform1f(u.uBatch,0);
      for(let i=0;i<visible.length;){
        const e=visible[i];let j=i+1;
        if(e.eligible)while(j<visible.length&&visible[j].eligible&&visible[j].key===e.key)j++;
        if(j-i>=3){
          const run=visible.slice(i,j),batch=this._batchRun(run,ray,this.batchRuns[runIndex]);this.batchRuns[runIndex++]=batch;
          useCull(e);uniforms(e);gl.uniform3fv(u.uPosition,origin);gl.uniform3fv(u.uScale,one);gl.uniform2f(u.uRotation,1,0);gl.uniform1f(u.uBatch,1);
          gl.bindBuffer(gl.ARRAY_BUFFER,batch.buffer);this._setAttributes(52);gl.enableVertexAttribArray(a.aOffset);gl.vertexAttribPointer(a.aOffset,3,gl.FLOAT,false,52,40);
          gl.drawArrays(gl.TRIANGLES,0,batch.count);gl.disableVertexAttribArray(a.aOffset);gl.uniform1f(u.uBatch,0);
          for(const q of run)count(q);calls++;batches++;batchedItems+=run.length;i=j;
        }else{
          useCull(e);uniforms(e);gl.uniform3fv(u.uPosition,e.pos);gl.uniform3fv(u.uScale,e.sc);gl.uniform2f(u.uRotation,e.co,e.si);
          gl.bindBuffer(gl.ARRAY_BUFFER,e.mesh.buffer);this._setAttributes(40);
          if(e.ind){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e.ind.buffer);gl.drawElements(gl.TRIANGLES,e.ind.count,e.ind.type,0);}else gl.drawArrays(gl.TRIANGLES,0,e.mesh.count);
          count(e);calls++;i++;
        }
      }
      for(let k=runIndex;k<this.batchRuns.length;k++)gl.deleteBuffer(this.batchRuns[k].buffer);this.batchRuns.length=runIndex;
      if(cull)gl.disable(gl.CULL_FACE);
      this.stats={totalTriangles:total,submittedTriangles:submitted,backfaceTriangles:culled,offscreenItems:offscreen,drawCalls:calls,cachedItems:cached,staticBatches:batches,batchedItems};

    }
  }
  global.OrbitEngine=OrbitEngine;
})(window);
