(function(global){
'use strict';
let hosted=false;
function pixelRatio(){return hosted?1:Math.min(2,Math.max(.1,Number(global.devicePixelRatio)||1))}
function setHosted(value){hosted=value===true;return hosted}
function install(opts={}){
 if(typeof opts.hosted==='boolean')setHosted(opts.hosted);
 const logicalHeight=opts.logicalHeight||270;
 const makeResize=function(){
   return function(){
      const rect=this.canvas.getBoundingClientRect();
      const rw=rect.width||this.canvas.clientWidth||global.innerWidth||480;
      const rh=rect.height||this.canvas.clientHeight||global.innerHeight||270;
      const h=Math.max(1,Math.min(logicalHeight,Math.round(rh*pixelRatio()))),w=Math.max(1,Math.round(h*rw/rh));
      if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}
      this.width=w;this.height=h;
      if(this.gl)this.gl.viewport(0,0,w,h);
      else if(this.ctx)this.ctx.imageSmoothingEnabled=false;
      return this;
   };
 };
 for(const Engine of [global.OrbitEngine,global.OrbitCpuEngine]) {
   if(Engine)Engine.prototype.resize=makeResize();
 }
 if(global.OrbitBackground)global.OrbitBackground.prototype.resize=function(){
    const rect=this.canvas.getBoundingClientRect(),W=Math.max(1,Math.round(rect.width||this.canvas.clientWidth||global.innerWidth||480)),H=Math.max(1,Math.round(rect.height||this.canvas.clientHeight||global.innerHeight||270)),dpr=pixelRatio(),width=Math.max(1,Math.round(W*dpr)),height=Math.max(1,Math.round(H*dpr));
    if(this.W===width&&this.H===height)return false;
    this.W=width;this.H=height;
    this.h=Math.min(720,height);this.w=Math.max(160,Math.round(this.h*W/H));
    this.canvas.width=this.sky.width=this.buf.width=this.w;this.canvas.height=this.sky.height=this.buf.height=this.h;
    this.ctx.imageSmoothingEnabled=this.bc.imageSmoothingEnabled=false;
    this.makeSky();this.makeSphere();this.makeMoon();this.lastComposite=-Infinity;return true;
 };
 if(opts.palette!==false && typeof document!=='undefined' && document.body){
   const ns='http://www.w3.org/2000/svg';
   if(!document.getElementById('orbit-pixel-defs')){
      const svg=document.createElementNS(ns,'svg');
      svg.id='orbit-pixel-defs';svg.setAttribute('width','0');svg.setAttribute('height','0');
      svg.setAttribute('aria-hidden','true');svg.style.position='absolute';svg.style.pointerEvents='none';
      const filter=document.createElementNS(ns,'filter');filter.id='orbit-pixel-mono';
      filter.setAttribute('color-interpolation-filters','sRGB');
      const desat=document.createElementNS(ns,'feColorMatrix');desat.setAttribute('type','saturate');desat.setAttribute('values','0');
      const transfer=document.createElementNS(ns,'feComponentTransfer');
      for(const channel of ['R','G','B','A']){
        const f=document.createElementNS(ns,'feFunc'+channel);f.setAttribute('type','discrete');
        f.setAttribute('tableValues',channel==='A'?'0 1':'0.04 0.16 0.32 0.52 0.74 0.98');transfer.appendChild(f);
      }
      filter.appendChild(desat);filter.appendChild(transfer);svg.appendChild(filter);document.body.appendChild(svg);
   }
   document.body.classList.add('orbit-pixel-palette');
 }
}
global.OrbitPixel={install,setHosted,pixelRatio,get hosted(){return hosted}};
})(window);