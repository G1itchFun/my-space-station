(function(g){
'use strict';
function create(opts={}){
 const runtime=opts.runtime,Protocol=g.OrbitConstructionProtocol;if(!runtime||!Protocol||typeof runtime.externalPreview!=='function'||typeof runtime.externalSubmit!=='function')throw Error('Trusted construction runtime required');
 const port=Number(opts.port||37642);if(!Number.isSafeInteger(port)||port<1024||port>65535)throw Error('Invalid port');
 const origin='http://127.0.0.1:'+port,valid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{32,128}$/.test(x),fetcher=opts.fetch||g.fetch?.bind(g);
 const protocol=Protocol.create({construction:{getBuildState:()=>runtime.getBuildState(),previewCommand:raw=>runtime.externalPreview(raw),submitCommand:raw=>runtime.externalSubmit(raw)},port});
 let enabled=false,suspended=false,key=null,localKey=null,timer=null,active=null,epoch=0,lastError=null;
 const interval=Math.max(250,Math.min(10000,Number(opts.interval)||500));
 function cancelWork(){epoch++;if(timer!==null)g.clearTimeout(timer);timer=null;if(active){g.clearTimeout(active.timeout);active.controller.abort();active=null}}
 function stop(){cancelWork();enabled=false;key=null;localKey=null;protocol.revoke();runtime.setExternalEnabled(false,true);return false}
 function schedule(){if(opts.autoPoll!==false&&enabled&&!suspended&&timer===null)timer=g.setTimeout(()=>{timer=null;void tick().finally(schedule)},interval)}
 function suspend(v=true){const next=v===true;if(next===suspended)return suspended;suspended=next;if(suspended)cancelWork();else schedule();return suspended}
 async function request(path,body,signal){const response=await fetcher(origin+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+key,...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('Bridge HTTP '+response.status);const text=await response.text();if(text.length>1100000)throw Error('Bridge response exceeded limit');return JSON.parse(text)}
 async function tick(){if(!enabled||suspended||active)return false;const run=epoch,controller=new AbortController(),work={controller,timeout:g.setTimeout(()=>controller.abort(),5000)};active=work;const current=()=>enabled&&!suspended&&run===epoch&&active===work&&!controller.signal.aborted;try{
  const envelope=await request('/v1/wallpaper/poll',undefined,controller.signal);if(!current())return false;if(envelope.job===null){lastError=null;return true}
  const j=envelope.job;if(!j||typeof j.ticket!=='string'||!/^[a-f0-9]{32}$/.test(j.ticket)||!['GET','POST'].includes(j.method)||!['/v1/build-state','/v1/preview','/v1/commands'].includes(j.path)||typeof j.body!=='string'||j.body.length>2048)throw Error('Malformed broker job');
  const r=protocol.handle({peerAddress:'127.0.0.1',host:'127.0.0.1:'+port,origin:'',method:j.method,path:j.path,authorization:'Bearer '+localKey,contentType:j.method==='POST'?'application/json':'',body:j.body});
  if(!current())return false;await request('/v1/wallpaper/result',{ticket:j.ticket,status:r.status,body:r.body},controller.signal);if(!current())return false;lastError=null;return true
 }catch(e){if(current())lastError=String(e.message||e);return false}finally{g.clearTimeout(work.timeout);if(active===work)active=null}}
 function start(settings={},confirmed=false){if(confirmed!==true||!valid(settings.wallpaperToken)||typeof fetcher!=='function')return false;stop();if(!runtime.setExternalEnabled(true,true))return false;try{localKey=protocol.issueToken();protocol.authorize(localKey)}catch{runtime.setExternalEnabled(false,true);return false}key=settings.wallpaperToken;enabled=true;lastError=null;schedule();return true}
 return Object.freeze({start,stop,suspend,tick,get enabled(){return enabled},get suspended(){return suspended},get lastError(){return lastError}});
}
g.OrbitConstructionHostBridge=Object.freeze({create});
})(typeof window!=='undefined'?window:globalThis);