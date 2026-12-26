'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {spawn}=require('child_process'),readline=require('node:readline'),{createCanvas,ImageData,GlobalFonts}=require('@napi-rs/canvas');
const base=path.resolve(process.argv[2]||path.join(__dirname,'project')),root=path.join(base,'Source/Wallpaper'),out=path.resolve(process.argv[3]||path.join(__dirname,'qa-packed-ai-result'));fs.mkdirSync(out,{recursive:true});
const W=640,H=360,FPS=12,step=1000/FPS,script=fs.readFileSync(path.join(root,'demo.html'),'utf8'),sources=Array.from(script.matchAll(/<script>([\s\S]*?)<\/script>/g),v=>v[1]);
let renderEngine=null,renderInputs=null,mono=1000,raf=null,seq=0,events={},layers=[],nodes={},local={},webOpts,body,apiLog=[],frames=[],frameNo=0;
const classList={toggle(){},add(){},remove(){}};
function canvas(initial=false){const c=createCanvas(1,1),get=c.getContext.bind(c);c.style={};c.classList=classList;c.getBoundingClientRect=()=>({left:parseFloat(c.style.left)||0,top:parseFloat(c.style.top)||0,width:parseFloat(c.style.width)||W,height:parseFloat(c.style.height)||H});c.getContext=(t,...a)=>t==='2d'?get(t,...a):null;c.cloneNode=()=>canvas();c.replaceWith=()=>{};c.addEventListener=()=>{};c.removeEventListener=()=>{};c.remove=()=>body.removeChild(c);return c}
body={classList,getBoundingClientRect:()=>({left:0,top:0,width:W,height:H}),appendChild(c){if(!layers.includes(c))layers.push(c);c.parentNode=body;return c},removeChild(c){layers=layers.filter(x=>x!==c);c.parentNode=null}};
nodes['#space']=canvas(true);nodes['#station']=canvas(true);for(const n of Object.values(nodes))n.parentNode=body;
const el=()=>({style:{},hidden:true,textContent:'',classList,addEventListener(){},requestFullscreen(){return Promise.resolve()}});
const C={console,Math,Array,Map,Set,WeakMap,Number,Float32Array,Uint32Array,Uint8Array,ImageData,URLSearchParams,AbortController,TextDecoder,crypto:crypto.webcrypto,location:{protocol:'file:',hostname:'',origin:'null',search:'?demo=1'},performance:{now:()=>mono},innerWidth:W,innerHeight:H,devicePixelRatio:1,document:{body,hidden:false,querySelector:s=>nodes[s]||(nodes[s]=el()),createElement:t=>t==='canvas'?canvas():el(),documentElement:el(),addEventListener(n,f){events[n]=f}},localStorage:{getItem:k=>local[k]??null,setItem:(k,v)=>local[k]=v},fetch:(u,opt)=>fetch(u,{...opt,headers:{...opt.headers,Origin:'null'}}),setTimeout,clearTimeout,setInterval,clearInterval,addEventListener(n,f){events[n]=f},requestAnimationFrame:f=>{raf=f;return ++seq},cancelAnimationFrame(){raf=null}};
C.window=C;C.globalThis=C;vm.createContext(C);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const runBroker=()=>{const p=spawn('python',['-u','-c','import sys,json;sys.path.insert(0,sys.argv[1]);from broker import Broker;b=Broker(0);print(json.dumps({"port":b.server_port,"ai":b.keys["ai"],"wall":b.keys["wallpaper"]}),flush=True);b.serve_forever(poll_interval=.1)',path.join(base,'AIBridge')],{stdio:['ignore','pipe','pipe']});const lines=readline.createInterface({input:p.stdout});return new Promise((resolve,reject)=>{lines.once('line',line=>resolve({p,...JSON.parse(line)}));p.on('error',reject);p.on('exit',c=>reject(Error('broker exited '+c)))})};
function frame(dt=step){mono+=dt;const f=raf;raf=null;if(f)f(mono);if(C.orbitError)throw Error(C.orbitError)}
function raster(){const ctxOut=createCanvas(W,H),g=ctxOut.getContext('2d');g.imageSmoothingEnabled=false;g.fillStyle='#050810';g.fillRect(0,0,W,H);for(const c of [nodes['#space'],...layers.filter(l=>l!==renderEngine.canvas),renderEngine.canvas]){if(c.hidden||c.style?.display==='none'||c.style?.visibility==='hidden'||!c.width||!c.height||typeof c.getContext!=='function')continue;let x=parseFloat(c.style.left)||0,y=parseFloat(c.style.top)||0,w=parseFloat(c.style.width)||W,h=parseFloat(c.style.height)||H;g.drawImage(c,x,y,w,h)}return ctxOut}
function capture(kind,detail={}){
 const n=frameNo++,d=C.orbitDebug,v=d.constructionRuntime?.view,stats=d.stats;
 frames.push({n,kind,elapsed:stats.elapsed,installed:stats.installed,construction:v?{active:v.active,lastCompleted:v.lastCompleted,motions:v.motions?.map(m=>({taskId:m.taskId,id:m.module.id,pos:m.pos,phase:m.phase,role:m.role})),added:v.addedModules?.map(m=>({id:m.id,type:m.type,x:m.x,y:m.y,z:m.z})),blocked:v.blocked}:null,...detail});
}

(async()=>{let broker;
 try{
  broker=await runBroker();const endpoint='http://127.0.0.1:'+broker.port;
  async function req(p,body){const r=await fetch(endpoint+p,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+broker.ai,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});const data=await r.json();apiLog.push({at:Date.now(),method:body?'POST':'GET',path:p,body:body||null,status:r.status,response:data});return{status:r.status,data}}
  for(const [i,original] of sources.entries()){const src=original;vm.runInContext(src,C,{filename:'packed-demo-inline-'+i});if(C.OrbitCpuEngine?.prototype&&!C.__engine){C.__engine=C.OrbitCpuEngine.prototype.render;C.OrbitCpuEngine.prototype.render=function(list,camera){renderEngine=this;renderInputs=[list,{...camera}];};}if(C.OrbitWebPet&&!webOpts&&src.includes('function open(')&&!C.orbitDebug){C.OrbitWebPet={...C.OrbitWebPet,open(opts){webOpts=opts;return{}}};}}
  for(let i=0;i<20&&!C.orbitDebug;i++)await sleep(50);
  const d=C.orbitDebug;assert(d);assert(webOpts,'actual web pet callbacks unavailable');assert(d.mode==='demo'&&d.renderer==='CPU');
  let end=0;while(d.batch.completedAt(end)<d.MAX_MODULE_ID&&end<500)end++;console.error('base end',end,'max',d.MAX_MODULE_ID);
  // Choose a fully built demo scene. No user's persistent save is loaded.
  let cycle=end+20;
  d.seek(cycle);console.error('seek',d.stats.elapsed,d.stats.done,d.stats.installed);
  for(let i=0;i<4;i++){frame(100);await sleep(20)}
  assert(webOpts.onEnableExternal({wallpaperToken:broker.wall,port:broker.port},true));await sleep(800);
  const state=await req('/v1/build-state');assert.equal(state.status,200);const S=state.data.state;assert(d.stats.done===d.MAX_MODULE_ID);assert(d.connectedDistrict.view().reservations.length>0);console.error('actual guard reservations',d.connectedDistrict.view().reservations.length);console.error('state',S.installed.length,S.resources,S.limits);
  const poss=S.installed.flatMap(m=>m.ports.filter(p=>p.candidate).map(p=>({m,p}))).sort((a,b)=>Math.hypot(...b.m.position)-Math.hypot(...a.m.position));
  console.error('candidates',poss.slice(0,14).map(x=>[x.m.id,x.m.type,x.m.position,x.p.direction]));
  let selected,pre;for(let i=0;i<Math.min(18,poss.length);i++){const x=poss[i],cmd={schema:1,id:'ai-demo-'+(i+1),action:'add',parentId:x.m.id,direction:x.p.direction,moduleType:'hab'};const v=await req('/v1/preview',cmd);console.error('preview',cmd.id,cmd.parentId,cmd.direction,v.status,v.data.code||v.data.receipt?.code);if(v.status===200&&v.data.ok){selected=cmd;pre=v;break}}
  assert(selected,'no successful candidate');const illegal={...selected,id:'qa-occupied',parentId:0,direction:'+x'};const denied=await req('/v1/preview',illegal);assert.equal(denied.status,422);console.error('selected',selected,JSON.stringify(pre.data).slice(0,800));capture('before',{selected,baselineCount:S.installed.length});
  const submit=await req('/v1/commands',selected);assert.equal(submit.status,202);console.error('submitted',JSON.stringify(submit.data).slice(0,700));capture('queued',{selected});
  let motionFrames=0,completed=false,start=Date.now(),startSim=d.stats.elapsed;
  for(let i=0;i<700;i++){
   frame();const v=d.constructionRuntime.view;
   if(v?.motions?.length){capture('motion');motionFrames++;}
   else if(v?.lastCompleted?.id===selected.id){capture('completed');completed=true;break;}
   else if(i%24===0)console.error('waiting',i,d.stats.elapsed,JSON.stringify(v?.blocked),JSON.stringify(v?.active),d.stats.done,d.stats.fleet?.bays);
   if(i%60===0)console.error('frame',i,'elapsed sec',(Date.now()-start)/1000,'motion',motionFrames);
   if(i%6===0)await sleep(1);if(i%25===0&&global.gc)global.gc();
  }
  assert(completed,'command did not complete');assert(motionFrames>20,'insufficient motion');
  const final=await req('/v1/build-state');assert.equal(final.status,200);const newModule=final.data.state.installed.find(m=>!S.installed.some(x=>x.id===m.id));assert(newModule&&newModule.type===selected.moduleType&&newModule.parentId===selected.parentId);assert(!final.data.state.queue.some(q=>q.id===selected.id));assert.equal(final.data.state.installed.length,S.installed.length+1);const idem=await req('/v1/commands',selected);assert.equal(idem.status,200);assert(idem.data.receipt.idempotent);console.error('DONE',newModule,final.data.state.installed.length,'motion frames',motionFrames,'wall sec',(Date.now()-start)/1000);
  for(let i=0;i<18;i++){frame();capture('after')}
  fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify({source:'actual packed demo.html, observed renderer inputs (raster not generated by QA), simulation-time sampling '+FPS+'fps, isolated in-memory DOM/canvas adapter; real broker.py loopback',sourceSha256:crypto.createHash('sha256').update(script).digest('hex'),testOnly:true,realBroker:true,baselineCount:S.installed.length,afterCount:final.data.state.installed.length,selected,newModule,pre:pre.data,submit:submit.data,lastComplete:d.constructionRuntime.view.lastCompleted,frames,apiLog},null,2));
  webOpts.onDisableExternal();console.error('PASS')
 }catch(e){console.error(e);fs.writeFileSync(path.join(out,'partial-log.json'),JSON.stringify({frames,apiLog},null,2));process.exitCode=1}
 finally{broker?.p.kill();setTimeout(()=>process.exit(process.exitCode||0),100)}
})();
