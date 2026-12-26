(function(global){
'use strict';
const W=28,H=34,SPEEDS=[.25,.5,1,2,4],MODES=['off','low','normal','high'];
const P={ink:'#1b2435',dark:'#323e53',gray:'#92a1b1',light:'#d9e0df',white:'#fff9e9',visor:'#173655',blue:'#4176a7',ice:'#a0e3ee',red:'#c9514f',gold:'#f2c450'};
function sprite(canvas,motion='idle',frame=0,dir=1){
 const c=canvas.getContext?canvas.getContext('2d'):canvas;c.clearRect(0,0,W,H);c.save();if(dir<0){c.translate(W,0);c.scale(-1,1)}
 const phase=frame%4;let bob=0,leg=0;if(motion==='walk'){bob=phase%2;leg=phase<2?-2:2}if(motion==='celebrate')bob=phase===1||phase===2?4:1;if(motion==='repair')bob=-1;
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const R=(x,y,w,h,color)=>box(x,y-bob,w,h,color),D=(x,y,color)=>R(x,y,1,1,color),L=(x,y,X,Y,color)=>{let dx=Math.abs(X-x),sx=x<X?1:-1,dy=-Math.abs(Y-y),sy=y<Y?1:-1,err=dx+dy;while(true){D(x,y,color);if(x===X&&y===Y)break;let q=2*err;if(q>=dy){err+=dy;x+=sx}if(q<=dx){err+=dx;y+=sy}}};
 box(7,32,14,1,'rgba(28,35,51,.36)');box(8,31,12,1,'rgba(28,35,51,.22)');
 R(5,17,5,10,P.ink);R(5,18,4,8,P.gray);R(6,19,2,6,P.light);R(5,21,2,2,P.red);
 R(10-leg,24,5,7,P.ink);R(11-leg,25,3,5,P.white);R(10-leg,29,6,3,P.ink);R(11-leg,30,4,1,P.gray);
 R(15+leg,24,5,7,P.ink);R(16+leg,25,3,5,P.light);R(15+leg,29,6,3,P.ink);R(16+leg,30,4,1,P.gray);
 R(9,16,12,10,P.ink);R(10,17,10,8,P.light);R(11,17,8,7,P.white);R(10,23,10,2,P.gray);R(12,18,5,4,P.dark);R(13,19,3,2,P.blue);D(13,19,P.ice);D(16,19,P.red);D(16,20,P.gold);R(12,23,5,1,P.gold);
 if(motion==='celebrate'){R(7,12,4,9,P.ink);R(8,13,2,7,P.white);R(19,12,4,9,P.ink);R(20,13,2,7,P.light);R(6,10,4,4,P.ink);R(7,11,2,2,P.white);R(20,10,4,4,P.ink);R(21,11,2,2,P.white);if(phase===0||phase===2){box(3,7,3,1,P.gold);box(4,6,1,3,P.gold);box(23,5,3,1,P.ice);box(24,4,1,3,P.ice)}else{box(7,3,3,1,P.ice);box(8,2,1,3,P.ice);box(22,7,3,1,P.gold);box(23,6,1,3,P.gold)}}
 else if(motion==='repair'){R(7,18,4,6,P.ink);R(8,19,2,4,P.light);R(19,19,5,5,P.ink);R(20,20,3,3,P.white);R(22,18,3,3,P.ink);L(23,19,25,15,P.gray);D(25,15,P.ink);D(26,15,P.gray);D(25,14,P.gray);if(phase===0||phase===2){D(26,12,P.gold);D(24,13,P.gold);D(27,14,P.ice)}else{D(25,13,P.gold);D(27,12,P.gold)}}
 else{const a=motion==='walk'?leg/2:0;R(7,17+a,4,7,P.ink);R(8,18+a,2,5,P.light);R(19,17-a,4,7,P.ink);R(20,18-a,2,5,P.white);D(20,22-a,P.gray)}
 R(9,5,11,2,P.ink);R(7,7,15,9,P.ink);R(9,4,11,2,P.ink);R(8,6,13,10,P.white);R(9,5,10,2,P.light);R(7,10,2,5,P.gray);R(9,8,12,7,P.dark);R(10,9,11,5,P.visor);R(11,9,7,2,P.blue);R(12,9,4,1,P.ice);D(11,10,P.ice);R(18,10,2,3,P.blue);R(8,15,13,2,P.gray);R(11,16,8,1,P.ink);R(8,6,2,2,P.light);D(20,7,P.red);D(21,11,P.gold);if(motion==='idle'&&frame%12===11)R(11,12,9,1,P.ink);c.restore();
}
const finite=x=>typeof x==='number'&&Number.isFinite(x),pick=(...a)=>a.find(finite),add=(a,b)=>finite(a)?a+(finite(b)?b:0):undefined;
const statuses=['normal','fault','impact','depart','replace'];
function normalize(s={}){
 if(!s||typeof s!=='object')s={};
 const r=s.resource||s,u=r.upgrades||{},event=s.event;
 let status=statuses.includes(s.status)?s.status:event&&event.active?event.kind==='fault'?'fault':event.phase==='depart'?'depart':event.phase==='replace'?'replace':'impact':event&&event.active===false?'normal':null;
 return {fuel:pick(s.fuel,r.fuel),fuelCapacity:pick(s.fuelCapacity,r.fuelCapacity,add(r.capacity,u.fuelCapacity)),generation:pick(s.generation,add(r.generation,u.generation)),load:pick(s.load,add(r.load,u.load)),bufferCapacity:pick(s.bufferCapacity,r.bufferCapacity,add(r.buffer,u.buffer)),cargoDelivered:pick(s.cargoDelivered,r.cargoDelivered),kitsUsed:pick(s.kitsUsed,r.kitsUsed,u.kits),installed:pick(s.installed,finite(s.done)?s.done+1:undefined),cap:pick(s.cap,s.totalModules),status,upgrade:pick(s.upgrade?.completed,s.completedUpgrades)};
}
const TEXT={
 zh:{caption:'轨道助手',subtitle:'网页桌宠 · 本地运行',open:'打开轨道助手',close:'关闭控制面板',speed:'建造速度',event:'随机事件',pause:'暂停建造',resume:'继续建造',off:'关闭',low:'低',normal:'正常',high:'高',fuel:'燃料 / 容量',power:'发电 / 用电',buffer:'储能容量',cargo:'货运 / 已用组件',progress:'已建舱段',fault:'故障状态',normalState:'正常',faultState:'小故障检修',impactState:'撞击受损',departState:'受损舱脱离',replaceState:'替换舱对接',units:'资源数值为模拟单位',unavailable:'数据尚未就绪',reject:'无法应用设置'},
 en:{caption:'Orbit assistant',subtitle:'Web pet · local only',open:'Open Orbit assistant',close:'Close control panel',speed:'Construction speed',event:'Random events',pause:'Pause construction',resume:'Resume construction',off:'Off',low:'Low',normal:'Normal',high:'High',fuel:'Fuel / capacity',power:'Generation / load',buffer:'Storage capacity',cargo:'Cargo / kits used',progress:'Modules installed',fault:'Fault status',normalState:'Normal',faultState:'Repair in progress',impactState:'Impact damage',departState:'Damaged module departing',replaceState:'Replacement docking',units:'Resources are simulation units',unavailable:'Waiting for data',reject:'Setting not applied'}
};
const CSS=`
:host{all:initial;position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:1000;display:block;pointer-events:none;font-family:system-ui,"Segoe UI","Microsoft YaHei",sans-serif;color:#e4ecee;line-height:1.4}
.wrap{position:relative;display:flex;flex-direction:column;align-items:flex-end;gap:5px}
.pet{border:0;background:transparent;padding:4px;display:grid;place-items:center;cursor:pointer;border-radius:12px;pointer-events:auto;min-width:68px;min-height:82px;outline-offset:4px}
.pet:hover{background:#17263566}
.pet:focus-visible,.panel button:focus-visible{outline:2px solid #95dbe5}
.pet canvas{width:70px;height:85px;display:block;image-rendering:crisp-edges;image-rendering:pixelated;filter:drop-shadow(0 2px 3px #0008);animation:orbit-pet-float 3.6s ease-in-out infinite}
@keyframes orbit-pet-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
.panel{pointer-events:auto;box-sizing:border-box;width:min(320px,calc(100vw - 28px));max-height:min(62vh,470px);overflow:auto;overscroll-behavior:contain;background:#141e2b;box-shadow:0 12px 36px #0009;border:1px solid #54697b;border-radius:11px;padding:12px 13px 13px;color:#e4ecee}
.panel[hidden]{display:none}
.head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:10px}
.name{font-size:14px;font-weight:750;letter-spacing:.01em;color:#f9f6e9}
.sub{font-size:10px;color:#91a7b6;margin-top:2px}
.close{width:27px;height:27px;border:1px solid #425466;border-radius:6px;background:#243347;color:#e6eef0;font-size:19px;line-height:1;cursor:pointer}
.metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-bottom:11px}
.metric{background:#202d3c;border:1px solid #34485a;border-radius:6px;min-width:0;padding:7px 8px;display:grid;gap:3px}
.metric .key{font-size:10px;color:#9db0bd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.metric .value{font-size:13px;font-weight:650;font-variant-numeric:tabular-nums;color:#e9f3f3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.metric[data-fault] .value{color:#e9c56a}
.metric[data-ok] .value{color:#96d8b2}
.group{display:grid;gap:5px;margin:7px 0}
.label{font-weight:600;font-size:11px;color:#bccad0}
.choices{display:grid;gap:4px}
.choices.speed{grid-template-columns:repeat(5,minmax(0,1fr))}
.choices.event{grid-template-columns:repeat(4,minmax(0,1fr))}
.choice,.pause{border:1px solid #4b6274;background:#253647;border-radius:6px;padding:6px 2px;color:#d9e5e8;font-size:11px;cursor:pointer;min-width:0;white-space:nowrap}
.choice[aria-pressed=true]{background:#344b60;border-color:#a0d7e3;color:#f5ffff;box-shadow:inset 0 -2px #80bfd0}
.choice:hover,.pause:hover{border-color:#a0d7e3}
.pause{display:block;width:100%;margin-top:10px;padding:7px;font-size:12px;font-weight:700}
.pause[aria-pressed=true]{background:#4d4230;border-color:#c4a765;color:#fff4d0}
.hint{font-size:10px;color:#8196a8;margin-top:8px;min-height:14px}
.error{color:#e8b2a5}
@media(max-width:600px),(max-height:550px){:host{right:max(8px,env(safe-area-inset-right));bottom:max(7px,env(safe-area-inset-bottom))}.pet canvas{width:56px;height:68px}.pet{min-width:58px;min-height:70px;padding:2px}.panel{max-height:min(60vh,420px);padding:10px;width:min(300px,calc(100vw - 16px))}.metrics{gap:4px}}
@media(prefers-reduced-motion:reduce){.pet canvas{animation:none}}
`;
function open(opts={}){
 const doc=global.document,enabled=opts.enabled===undefined?global.ORBIT_DEMO_DEFAULT!==false:opts.enabled===true;
 if(!enabled||!doc||!doc.body)return{enabled:false,destroy(){},refresh(){},openPanel(){},closePanel(){}};
 if(typeof opts.getStats!=='function')throw Error('OrbitWebPet requires getStats');
 const lang=opts.lang||(doc.documentElement.lang||'zh'),t=String(lang).toLowerCase().startsWith('en')?TEXT.en:TEXT.zh;
 const host=doc.createElement('orbit-web-pet');host.setAttribute('data-orbit-web-pet','');host.style.position='fixed';host.style.zIndex='1000';
 const root=host.attachShadow?host.attachShadow({mode:'open'}):host;
 const style=doc.createElement('style');style.textContent=CSS;root.appendChild(style);
 const make=(tag,cls,txt)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
 const wrap=make('div','wrap'),panel=make('section','panel'),pet=make('button','pet'),canvas=make('canvas');canvas.width=W;canvas.height=H;canvas.setAttribute('aria-hidden','true');pet.type='button';pet.setAttribute('aria-label',t.open);pet.setAttribute('aria-expanded','false');pet.setAttribute('aria-controls','orbit-pet-panel');pet.appendChild(canvas);
 panel.hidden=true;panel.id='orbit-pet-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','false');panel.setAttribute('aria-label',t.caption);
 const head=make('div','head'),title=make('div'),name=make('div','name',t.caption),sub=make('div','sub',t.subtitle),close=make('button','close','×');title.append(name,sub);close.type='button';close.setAttribute('aria-label',t.close);head.append(title,close);panel.appendChild(head);
 const metrics=make('div','metrics'),values={};
 for(const k of ['fuel','power','buffer','cargo','progress','fault']){const item=make('div','metric'),label=make('div','key',t[k]),value=make('div','value','—');item.append(label,value);metrics.appendChild(item);values[k]={item,value}}
 panel.appendChild(metrics);
 let state={speed:1,paused:false,eventMode:'normal'},seq=0,opened=false,destroyed=false,last=null,celebrateUntil=0,motion='idle',frame=0,timer=null,commandPending=false,errorUntil=0;
 const speedButtons=[],eventButtons=[];
 function button(text,val,kind){const q=make('button','choice',text);q.type='button';q.setAttribute('aria-pressed','false');q.addEventListener('click',()=>command({[kind]:val}));return q}
 function group(label,kind,items,out){const g=make('div','group'),l=make('div','label',label),list=make('div','choices '+kind);for(const v of items){const q=button(kind==='speed'?v+'×':t[v],v,kind==='speed'?'speed':'eventMode');list.appendChild(q);out.push([v,q])}g.append(l,list);panel.appendChild(g)}
 group(t.speed,'speed',SPEEDS,speedButtons);group(t.event,'event',MODES,eventButtons);
 const pause=make('button','pause',t.pause);pause.type='button';pause.setAttribute('aria-pressed','false');pause.addEventListener('click',()=>command({paused:!state.paused}));panel.appendChild(pause);
 const hint=make('div','hint',t.units);panel.appendChild(hint);wrap.append(panel,pet);root.appendChild(wrap);(opts.mount||doc.body).appendChild(host);
 const valid=s=>({speed:SPEEDS.includes(s?.speed)?s.speed:state.speed,paused:typeof s?.paused==='boolean'?s.paused:state.paused,eventMode:MODES.includes(s?.eventMode)?s.eventMode:state.eventMode});
 function updateControls(){for(const [v,q] of speedButtons)q.setAttribute('aria-pressed',String(v===state.speed));for(const [v,q] of eventButtons)q.setAttribute('aria-pressed',String(v===state.eventMode));pause.setAttribute('aria-pressed',String(state.paused));pause.textContent=state.paused?t.resume:t.pause}
 function markError(){errorUntil=Date.now()+1800;hint.textContent=t.reject;hint.classList.add('error')}
 function applyResult(result,before){if(result===false){state=before;markError()}else if(result&&typeof result==='object')state=valid(result);commandPending=false;updateControls()}
 function command(delta){
  if(commandPending||typeof opts.onCommand!=='function')return false;
  const before={...state};state=valid({...state,...delta});seq++;updateControls();try{const result=opts.onCommand({...state,seq});if(result&&typeof result.then==='function'){commandPending=true;result.then(r=>applyResult(r,before)).catch(()=>applyResult(false,before))}else applyResult(result,before);return true}catch{applyResult(false,before);return false}
 }
 const number=v=>finite(v)?v.toLocaleString(lang,{maximumFractionDigits:1}):'—',count=v=>finite(v)?Math.floor(v).toLocaleString(lang):'—',pair=(a,b)=>number(a)+' / '+number(b);
 function updateMetrics(s){values.fuel.value.textContent=pair(s.fuel,s.fuelCapacity);values.power.value.textContent=pair(s.generation,s.load);values.buffer.value.textContent=number(s.bufferCapacity);values.cargo.value.textContent=number(s.cargoDelivered)+' / '+count(s.kitsUsed);values.progress.value.textContent=count(s.installed)+(finite(s.cap)?' / '+count(s.cap):'');const k=s.status;values.fault.value.textContent=k?t[k+'State']||'—':'—';values.fault.item.toggleAttribute('data-fault',k!==null&&k!=='normal');values.fault.item.toggleAttribute('data-ok',k==='normal')}
 function refresh(){
  if(destroyed)return;let raw;try{raw=opts.getStats()||{}}catch{raw={}}
  const s=normalize(raw);if(last&&((finite(s.installed)&&finite(last.installed)&&s.installed>last.installed)||(finite(s.upgrade)&&finite(last.upgrade)&&s.upgrade>last.upgrade)))celebrateUntil=Date.now()+1800;
  last=s;motion=s.status&&s.status!=='normal'?'repair':Date.now()<celebrateUntil?'celebrate':'idle';
  try{if(typeof opts.getControls==='function'&&!commandPending)state=valid(opts.getControls())}catch{}
  if(opened){updateMetrics(s);updateControls();if(Date.now()>=errorUntil){hint.classList.remove('error');hint.textContent=s.status===null&&!finite(s.installed)?t.unavailable:t.units}}
  return s
 }
 function setOpen(v){if(destroyed)return;opened=!!v;panel.hidden=!opened;pet.setAttribute('aria-expanded',String(opened));if(opened){refresh();close.focus({preventScroll:true})}else pet.focus({preventScroll:true})}
 pet.addEventListener('click',()=>setOpen(!opened));close.addEventListener('click',()=>setOpen(false));
 const keydown=e=>{if(e.key==='Escape'&&opened){e.preventDefault();setOpen(false)}};doc.addEventListener('keydown',keydown);root.addEventListener('keydown',e=>{if(e.key===' '||e.code==='Space'||e.key==='ArrowLeft'||e.key==='ArrowRight')e.stopPropagation()});
 let tick=0;const loop=()=>{if(destroyed)return;tick++;if(!doc.hidden){if(opened||tick%4===0)refresh();sprite(canvas,motion,frame++%48)}timer=global.setTimeout(loop,200)};
 refresh();sprite(canvas,motion,0);timer=global.setTimeout(loop,200);
 const api={enabled:true,host,openPanel:()=>setOpen(true),closePanel:()=>setOpen(false),refresh,command,get opened(){return opened},get controls(){return {...state}},destroy(){if(destroyed)return;destroyed=true;if(timer!==null)global.clearTimeout(timer);doc.removeEventListener('keydown',keydown);host.remove()}};
 return api;
}
global.OrbitWebPet={open,sprite,normalize};
})(typeof window!=='undefined'?window:globalThis);