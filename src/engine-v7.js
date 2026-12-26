(function (global) {
  'use strict';
  const vertexSource = `
    precision highp float;
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    uniform vec3 uPosition;
    uniform vec3 uScale;
    uniform vec2 uRotation;
    uniform vec3 uTarget;
    uniform vec3 uRight;
    uniform vec3 uUp;
    uniform mediump vec3 uEye;
    uniform mediump float uEclipse;
    uniform vec2 uSize;
    uniform float uDepth;
    uniform float uXOffset;
    varying mediump vec3 vNormal;
    varying mediump vec3 vColor;
    vec3 rotateY(vec3 p) {
      return vec3(uRotation.x*p.x + uRotation.y*p.z, p.y,
                 -uRotation.y*p.x + uRotation.x*p.z);
    }
    void main() {
      vec3 p = rotateY(aPosition * uScale) + uPosition - uTarget;
      gl_Position = vec4(dot(p,uRight)/uSize.x + uXOffset,
                         dot(p,uUp)/uSize.y, -dot(p,uEye)/uDepth, 1.0);
      vNormal = normalize(rotateY(aNormal / max(abs(uScale), vec3(.00001))));
      vColor = aColor;
    }`;
  const fragmentSource = `
    precision mediump float;
    varying mediump vec3 vNormal;
    varying mediump vec3 vColor;
    uniform mediump vec3 uEye;
    uniform mediump float uEclipse;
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
      col *= 1.0-uEclipse*.22*(1.0-emit);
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
      ['aPosition','aNormal','aColor'].forEach(n=>this.a[n]=gl.getAttribLocation(p,n));
      ['uPosition','uScale','uRotation','uTarget','uRight','uUp','uEye','uSize','uDepth','uXOffset','uEclipse'].forEach(n=>this.u[n]=gl.getUniformLocation(p,n));
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND); gl.clearColor(0,0,0,0);
      this.resize();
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
      const gl=this.gl, buffer=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buffer); gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      return {buffer, count:data.length/9};
    }
    disposeMesh(mesh) { if(mesh&&mesh.buffer) this.gl.deleteBuffer(mesh.buffer); }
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
      gl.uniform2f(u.uSize,hw,hh); gl.uniform1f(u.uDepth,Math.max(50,hh*30)); gl.uniform1f(u.uXOffset,camera.xOffset||0);gl.uniform1f(u.uEclipse,camera.eclipse||0);
      gl.enableVertexAttribArray(a.aPosition); gl.enableVertexAttribArray(a.aNormal); gl.enableVertexAttribArray(a.aColor);
      for(const item of list) {
        if(!item || !item.mesh || !item.mesh.count || item.visible===false) continue;
        const mesh=item.mesh, sc=item.scale===undefined?[1,1,1]:typeof item.scale==='number'?[item.scale,item.scale,item.scale]:item.scale;
        const angle=item.rotationY||0;
        gl.uniform3fv(u.uPosition,item.pos||[0,0,0]);gl.uniform3fv(u.uScale,sc);gl.uniform2f(u.uRotation,Math.cos(angle),Math.sin(angle));
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
        gl.vertexAttribPointer(a.aPosition,3,gl.FLOAT,false,36,0);
        gl.vertexAttribPointer(a.aNormal,3,gl.FLOAT,false,36,12);
        gl.vertexAttribPointer(a.aColor,3,gl.FLOAT,false,36,24);
        gl.drawArrays(gl.TRIANGLES,0,mesh.count);
      }
    }
  }
  global.OrbitEngine=OrbitEngine;
})(window);