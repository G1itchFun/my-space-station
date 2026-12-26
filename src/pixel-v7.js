(function(global){
'use strict';
function install(opts={}){
 const logicalHeight=opts.logicalHeight||270;
 const makeResize=function(){
   return function(){
      const rect=this.canvas.getBoundingClientRect();
      const rw=rect.width||this.canvas.clientWidth||global.innerWidth||480;
      const rh=rect.height||this.canvas.clientHeight||global.innerHeight||270;
      const h=Math.max(1,Math.min(logicalHeight,Math.round(rh*Math.min(2,global.devicePixelRatio||1)))),w=Math.max(1,Math.round(h*rw/rh));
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
global.OrbitPixel={install};
})(window);