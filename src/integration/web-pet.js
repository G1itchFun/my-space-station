(function(global){
'use strict';
const W=28,H=34,SPEEDS=[1,2,4],MODES=['off','low','normal','high'];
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
 zh:{caption:'我的空间站助手',subtitle:'网页桌宠 · 本地运行',open:'打开我的空间站助手',close:'关闭控制面板',speed:'建造速度',event:'随机事件',pause:'暂停建造',resume:'继续建造',off:'关闭',low:'低',normal:'正常',high:'高',fuel:'燃料 / 容量',power:'发电 / 用电',buffer:'储能容量',cargo:'货运 / 已用组件',progress:'已建舱段',fault:'故障状态',normalState:'正常',faultState:'小故障检修',impactState:'撞击受损',departState:'受损舱脱离',replaceState:'替换舱对接',units:'资源数值为模拟单位',unavailable:'数据尚未就绪',reject:'无法应用设置',edit:'编辑',action:'操作',add:'新增',upgrade:'升级',remove:'拆除',replace:'替换',module:'目标舱段',parent:'连接舱段',axis:'方向',moduleType:'模块类型',level:'目标等级',preview:'验证预览',submit:'提交队列',pending:'正在验证…',valid:'已通过验证',invalid:'验证未通过',queued:'已提交队列',noModules:'没有可选舱段',ai:'本机 AI 接入',aiStart:'连接本机 AI',aiStop:'断开 AI 并禁用',aiPort:'本机端口',aiToken:'壁纸专用密钥',aiPrepare:'核对授权',aiConfirm:'确认允许本机 AI 提交建造',aiCancel:'取消',aiNotice:'仅限 127.0.0.1。AI 可提交结构化建造任务；不会执行代码。关闭时断开壁纸端，并关闭本机服务以撤销密钥。',aiConfirmNotice:'确认授权此本机服务读取建设状态及提交任务。',aiConnected:'已启用壁纸端联动',aiDisabled:'本机 AI 已禁用',aiInvalid:'端口或壁纸密钥无效',aiFailed:'联动设置失败'},
 en:{caption:'My Space Station Pet',subtitle:'Web pet · local only',open:'Open My Space Station Pet',close:'Close control panel',speed:'Construction speed',event:'Random events',pause:'Pause construction',resume:'Resume construction',off:'Off',low:'Low',normal:'Normal',high:'High',fuel:'Fuel / capacity',power:'Generation / load',buffer:'Storage capacity',cargo:'Cargo / kits used',progress:'Modules installed',fault:'Fault status',normalState:'Normal',faultState:'Repair in progress',impactState:'Impact damage',departState:'Damaged module departing',replaceState:'Replacement docking',units:'Resources are simulation units',unavailable:'Waiting for data',reject:'Setting not applied',edit:'Construction',action:'Action',add:'Add',upgrade:'Upgrade',remove:'Remove',replace:'Replace',module:'Module',parent:'Parent',axis:'Axis',moduleType:'Type',level:'Level',preview:'Validate preview',submit:'Submit',pending:'Validating…',valid:'Validated',invalid:'Not valid',queued:'Queued',noModules:'No available modules',ai:'Local AI connection',aiStart:'Connect local AI',aiStop:'Disconnect and disable AI',aiPort:'Local port',aiToken:'Wallpaper-only token',aiPrepare:'Review authorization',aiConfirm:'Confirm local AI construction access',aiCancel:'Cancel',aiNotice:'127.0.0.1 only. AI can submit structured construction tasks, not code. Stop the local service too to revoke its tokens.',aiConfirmNotice:'Confirm this local service may read construction state and submit tasks.',aiConnected:'Wallpaper-side connection enabled',aiDisabled:'Local AI disabled',aiInvalid:'Invalid port or wallpaper token',aiFailed:'Connection setting failed'}
};
const CSS=`
:host{all:initial;position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:1000;display:block;pointer-events:none;font:12px/1.25 ui-monospace,"Cascadia Mono","Consolas","Microsoft YaHei",monospace;color:#dbe4eb}
*{box-sizing:border-box}
.wrap{display:flex;flex-direction:column;align-items:flex-end;gap:10px}
.pet{border:0;background:transparent;padding:2px;display:grid;place-items:center;cursor:pointer;pointer-events:auto;outline-offset:2px}
.pet canvas{width:56px;height:68px;display:block;image-rendering:crisp-edges;image-rendering:pixelated;animation:orbit-pet-float 3.6s steps(4,end) infinite}
.pet:hover{background:#23334388;box-shadow:2px 0 #607c91,-2px 0 #607c91,0 2px #607c91,0 -2px #607c91}
@keyframes orbit-pet-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
.panel{pointer-events:auto;width:min(298px,calc(100vw - 28px));max-height:min(72dvh,420px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#72879e #161e29;background:#151c26;box-shadow:0 -2px #889bac,0 2px #050910,-2px 0 #889bac,2px 0 #889bac,4px 4px #050910;outline:2px solid #080d14;outline-offset:2px;color:#dbe4eb;position:relative;padding:0 8px 9px}
.panel[hidden]{display:none}
.head{display:flex;align-items:center;justify-content:space-between;gap:6px;height:30px;margin:0 -8px 7px;padding:0 7px;background:#29394c;border-bottom:2px solid #70859a}
.name{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:700;letter-spacing:.03em;color:#f2f4ee}
.name:before{content:"";display:block;height:8px;width:8px;background:#9bc4e2;box-shadow:2px 2px #172737,-2px -2px #dbe4eb}
.close{width:20px;height:20px;display:grid;place-items:center;padding:0;border:1px solid #a5b9cb;border-right:2px solid #101722;border-bottom:2px solid #101722;background:#40566f;color:#f5f7f5;font:700 16px/1 monospace;cursor:pointer}
.metrics{display:grid;gap:0;border-top:1px solid #334657;margin-bottom:10px}
.metric{min-width:0;padding:5px 1px 4px;display:grid;grid-template-columns:minmax(0,1fr) auto 48px;align-items:center;gap:6px;border-bottom:1px solid #334657;min-height:25px}
.metric .key{font-size:11px;color:#a1b1c0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.metric .value{font-size:11px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.035em;color:#f1f4f2;text-align:right;white-space:nowrap}
.meter{display:grid;grid-template-columns:repeat(8,1fr);gap:1px;height:7px}
.meter i{background:#26384b;border-bottom:1px solid #0b1420}
.meter i[data-active]{background:#9bc4e2;border-bottom-color:#53718b}
.meter[data-danger] i[data-active]{background:#e5b45f;border-bottom-color:#885c2c}
.metric[data-fault] .value{color:#e5b45f}
.metric[data-ok] .value{color:#a6c4d9}
.marker{justify-self:end;width:8px;height:8px;background:#45596b;box-shadow:2px 2px #080d14}
.metric[data-ok] .marker{background:#9bc4e2}
.metric[data-fault] .marker{background:#e5b45f}
.group{display:grid;grid-template-columns:1fr;gap:3px;margin:7px 0}
.label{font-weight:700;font-size:10px;letter-spacing:.045em;color:#91a5b8;text-transform:uppercase}
.choices{display:grid;gap:3px}
.choices.speed{grid-template-columns:repeat(3,minmax(0,1fr))}
.choices.event{grid-template-columns:repeat(4,minmax(0,1fr))}
.choice,.pause{appearance:none;border:1px solid #52677e;border-top:2px solid #72879e;border-left:2px solid #72879e;border-right:2px solid #0a111b;border-bottom:2px solid #0a111b;background:#2b3b4f;padding:5px 2px;color:#dbe4eb;line-height:1.1;font-family:inherit;font-size:11px;font-weight:700;cursor:pointer;min-width:0;white-space:nowrap}
.choice[aria-pressed=true]{background:#adcce0;border-top-color:#dae8ee;border-left-color:#dae8ee;border-right-color:#46647d;border-bottom-color:#46647d;color:#122131}
.choice:hover,.pause:hover,.close:hover{outline:1px solid #dbe4eb;outline-offset:-2px}
.choice:active,.pause:active,.close:active{transform:translate(1px,1px)}
.pet:focus-visible,.panel button:focus-visible{outline:2px solid #dbe4eb;outline-offset:2px}
.pause{display:block;width:100%;margin-top:9px;padding:7px;font-size:12px;background:#34465b}
.pause[aria-pressed=true]{background:#d3b475;color:#292014;border-top-color:#f0deb0;border-left-color:#f0deb0;border-right-color:#8b6b39;border-bottom-color:#8b6b39}
.edit-toggle{appearance:none;display:block;width:100%;margin-top:6px;border:1px solid #52677e;background:#1d2937;padding:5px;color:#abc5d9;line-height:1.2;font-weight:700;font-family:inherit;font-size:11px;cursor:pointer;text-align:left}
.edit-toggle::before{content:"+ ";color:#dbe4eb}.edit-toggle[aria-expanded=true]::before{content:"− "}
.edit{border-top:1px solid #52677e;margin-top:6px;padding-top:5px}
.edit[hidden],.edit-row[hidden]{display:none}
.edit-row{display:grid;grid-template-columns:1fr 1.3fr;align-items:center;gap:5px;margin:4px 0;color:#a1b1c0;font-size:11px}
.edit-row select,.edit-row input{min-width:0;width:100%;appearance:auto;border:1px solid #61788c;background:#26384b;color:#e2eaf1;border-radius:0;padding:4px;font-family:inherit;font-size:11px}
.edit-actions{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:6px 0}
.edit-actions button:disabled{opacity:.4;cursor:not-allowed}
.edit-status{display:block;white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px;color:#a6c4d9;line-height:1.3;min-height:14px}
.edit-status[data-invalid]{color:#f1b48a}
.ai-box{border-top:1px solid #52677e;margin-top:9px;padding-top:6px}
.ai-box [hidden]{display:none}
.ai-note{font-size:10px;line-height:1.35;color:#a1b1c0;margin:5px 0;overflow-wrap:anywhere}
.ai-confirm{display:block;width:100%;white-space:normal;margin-top:6px}
.ai-box .edit-row input{font-variant-numeric:tabular-nums}
.hint{font-size:10px;color:#a9b9c7;margin-top:6px;text-align:right}
.hint[hidden]{display:none}
.error{color:#f1b48a}
@media(max-width:600px){:host{right:max(8px,env(safe-area-inset-right));bottom:max(7px,env(safe-area-inset-bottom))}.panel{width:min(286px,calc(100vw - 22px));max-height:calc(100dvh - 94px)}}
@media(max-height:470px) and (min-width:560px){.wrap{flex-direction:row;align-items:flex-end}.panel{width:min(292px,calc(100vw - 94px));max-height:calc(100dvh - 20px)}}
@media(max-height:300px){.pet canvas{width:28px;height:34px}.panel{max-height:calc(100dvh - 60px)}}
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
 panel.tabIndex=-1;
 const metrics=make('div','metrics'),values={};
 for(const k of ['fuel','power','buffer','cargo','progress','fault']){const item=make('div','metric'),label=make('div','key',t[k]),value=make('div','value','—');const meter=make('span',k==='fault'?'marker':'meter');meter.setAttribute('aria-hidden','true');const cells=[];if(['fuel','power','progress'].includes(k))for(let n=0;n<8;n++){const c=make('i');cells.push(c);meter.appendChild(c)}item.append(label,value,meter);metrics.appendChild(item);values[k]={item,value,meter,cells}}
 panel.appendChild(metrics);
 let state={speed:1,paused:false,eventMode:'normal'},seq=0,opened=false,destroyed=false,last=null,celebrateUntil=0,motion='idle',frame=0,timer=null,commandPending=false,errorUntil=0;
 const speedButtons=[],eventButtons=[];
 function button(text,val,kind){const q=make('button','choice',text);q.type='button';q.setAttribute('aria-pressed','false');q.addEventListener('click',()=>command({[kind]:val}));return q}
 function group(label,kind,items,out){const g=make('div','group'),l=make('div','label',label),list=make('div','choices '+kind);for(const v of items){const q=button(kind==='speed'?v+'×':t[v],v,kind==='speed'?'speed':'eventMode');list.appendChild(q);out.push([v,q])}g.append(l,list);panel.appendChild(g)}
 group(t.speed,'speed',SPEEDS,speedButtons);group(t.event,'event',MODES,eventButtons);
 const pause=make('button','pause',t.pause);pause.type='button';pause.setAttribute('aria-pressed','false');pause.addEventListener('click',()=>command({paused:!state.paused}));panel.appendChild(pause);
 const hint=make('div','hint','');hint.hidden=true;panel.appendChild(hint);
 const editEnabled=['getBuildState','onPreviewCommand','onSubmitCommand'].every(k=>typeof opts[k]==='function');
 let editor=null;
 if(editEnabled){
  const toggle=make('button','edit-toggle',t.edit),body=make('div','edit'),rows={},controls={};toggle.type='button';toggle.setAttribute('aria-expanded','false');body.hidden=true;
  let openedEdit=false,revision=0,buildState={},approved=null,busy=false;
  function option(v,txt){const o=make('option','',txt);o.value=String(v);return o}
  function options(key,items){const el=controls[key];const current=el.value;el.textContent='';for(const [v,txt] of items)el.appendChild(option(v,txt));el.value=items.some(([v])=>String(v)===current)?current:items.length?String(items[0][0]):''}
  function row(key,label){const r=make('label','edit-row'),l=make('span','',label),input=make('select');input.setAttribute('aria-label',label);r.append(l,input);body.appendChild(r);rows[key]=r;controls[key]=input;input.addEventListener('change',()=>{if(key==='action')showFields();invalidate()});return input}
  for(const [key,label] of [['action',t.action],['moduleId',t.module],['parentId',t.parent],['axis',t.axis],['moduleType',t.moduleType],['level',t.level]])row(key,label);
  options('action',['add','upgrade','remove','replace'].map(v=>[v,t[v]]));options('axis',['+x','-x','+y','-y','+z','-z'].map(v=>[v,v]));options('level',[[2,'L2'],[3,'L3']]);
  const actions=make('div','edit-actions'),check=make('button','choice',t.preview),submit=make('button','choice',t.submit),message=make('output','edit-status');check.type=submit.type='button';submit.disabled=true;message.setAttribute('aria-live','polite');actions.append(check,submit);body.append(actions,message);panel.append(toggle,body);
  function feedback(value,bad=false){message.textContent=String(value||'').slice(0,240);message.toggleAttribute('data-invalid',bad)}
  function invalidate(){revision++;approved=null;submit.disabled=true;feedback('')}
  function showFields(){const a=controls.action.value;rows.moduleId.hidden=a==='add';rows.parentId.hidden=a!=='add';rows.axis.hidden=a!=='add';rows.moduleType.hidden=a!=='add';rows.level.hidden=a!=='upgrade'}
  function load(){try{const input=opts.getBuildState()||{};buildState=input&&typeof input==='object'?input:{} }catch{buildState={}}
   const all=Array.isArray(buildState.modules)?buildState.modules.filter(m=>Number.isInteger(m?.id)&&m.id>=0):[];
   const items=all.slice(0,512).map(m=>[m.id,'#'+m.id+(m.type?' '+String(m.type).slice(0,32):'')+(finite(m.level)?' L'+m.level:'')]);
   options('moduleId',items);options('parentId',items);
   const types=(Array.isArray(buildState.moduleTypes)?buildState.moduleTypes:[]).filter(v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(v));options('moduleType',types.map(v=>[v,v]));showFields();invalidate();if(!items.length)feedback(t.noModules,true)
  }
  function draft(){const action=controls.action.value;if(!['add','upgrade','remove','replace'].includes(action))return null;const d={action};
   if(action==='add'){if(!controls.parentId.value||!controls.axis.value||!controls.moduleType.value)return null;d.parentId=Number(controls.parentId.value);d.direction=controls.axis.value;d.moduleType=controls.moduleType.value}
   else{if(controls.moduleId.value==='')return null;d.targetId=Number(controls.moduleId.value);if(action==='upgrade')d.level=Number(controls.level.value)}
   return d;
  }
  function sameRevision(expected){try{return opts.getBuildState()?.revision===expected}catch{return false}}
  async function previewBuild(){if(busy)return false;invalidate();if(!sameRevision(buildState.revision)){load();feedback(t.invalid,true);return false}const d=draft();if(!d){feedback(t.invalid,true);return false}const version=revision,stateRevision=buildState.revision;busy=true;check.disabled=true;feedback(t.pending);
   try{const result=await opts.onPreviewCommand({...d},{revision:stateRevision});if(version!==revision||!sameRevision(stateRevision)){invalidate();feedback(t.invalid,true);return false}if(result?.ok!==true){feedback(result?.message||t.invalid,true);return false}approved={draft:d,result,revision:stateRevision};submit.disabled=false;feedback(result.message||t.valid);return true}
   catch{if(version===revision)feedback(t.invalid,true);return false}finally{busy=false;check.disabled=false}
  }
  async function submitBuild(){if(busy||!approved)return false;const snapshot=approved;approved=null;submit.disabled=true;if(!sameRevision(snapshot.revision)){load();feedback(t.invalid,true);return false}busy=true;check.disabled=true;
   try{const result=await opts.onSubmitCommand({...snapshot.draft},snapshot.result,{revision:snapshot.revision});feedback(result?.message||(result?.ok===true?t.queued:t.invalid),result?.ok!==true);return result?.ok===true}
   catch{feedback(t.invalid,true);return false}finally{busy=false;check.disabled=false}
  }
  let clearExternalDraft=()=>{},refreshExternal=()=>{},disposeExternal=()=>{};
  if(typeof opts.onEnableExternal==='function'&&typeof opts.onDisableExternal==='function'){
   const ai=make('div','ai-box'),title=make('div','label',t.ai),begin=make('button','edit-toggle',t.aiStart),form=make('div','ai-form'),notice=make('p','ai-note',t.aiNotice),portRow=make('label','edit-row'),tokenRow=make('label','edit-row'),port=make('input'),token=make('input'),prepare=make('button','choice',t.aiPrepare),confirm=make('button','choice ai-confirm',t.aiConfirm),cancel=make('button','choice',t.aiCancel),stop=make('button','choice ai-confirm',t.aiStop),result=make('output','edit-status'),aiActions=make('div','edit-actions');
   port.type='number';port.min='1024';port.max='65535';port.step='1';port.value='37642';port.setAttribute('aria-label',t.aiPort);token.type='password';token.maxLength=128;token.autocomplete='off';token.spellcheck=false;token.setAttribute('aria-label',t.aiToken);token.setAttribute('autocapitalize','off');token.setAttribute('data-lpignore','true');token.setAttribute('data-1p-ignore','true');
   portRow.append(make('span','',t.aiPort),port);tokenRow.append(make('span','',t.aiToken),token);for(const b of [begin,prepare,confirm,cancel,stop])b.type='button';result.setAttribute('aria-live','polite');aiActions.append(prepare,cancel);form.append(notice,portRow,tokenRow,aiActions,confirm);ai.append(title,begin,form,stop,result);body.appendChild(ai);
   let connected=false,reviewed=false,aiBusy=false,localEpoch=0,showForm=false;
   function reportAI(text,bad=false){result.textContent=text;result.toggleAttribute('data-invalid',bad)}
   function redraw(){form.hidden=!showForm||connected;begin.hidden=connected||showForm;confirm.hidden=!reviewed;prepare.disabled=aiBusy;confirm.disabled=aiBusy;cancel.disabled=false;stop.hidden=!connected;stop.disabled=aiBusy;port.disabled=aiBusy;token.disabled=aiBusy}
   function resetDraft(){localEpoch++;token.value='';port.value='37642';reviewed=false;showForm=false;notice.textContent=t.aiNotice;redraw()}
   clearExternalDraft=resetDraft;
   refreshExternal=()=>{if(aiBusy)return;try{const info=opts.getBuildState();if(typeof info?.externalEnabled==='boolean')connected=info.externalEnabled}catch{}redraw()};
   function changed(){reviewed=false;notice.textContent=t.aiNotice;redraw()}
   function validDraft(){const p=Number(port.value);return /^[0-9]+$/.test(port.value)&&Number.isSafeInteger(p)&&p>=1024&&p<=65535&&/^[A-Za-z0-9_-]{32,128}$/.test(token.value)}
   begin.addEventListener('click',()=>{if(!openedEdit||connected||aiBusy)return;showForm=true;reviewed=false;reportAI('');redraw();token.focus()});port.addEventListener('input',changed);token.addEventListener('input',changed);
   prepare.addEventListener('click',()=>{if(!openedEdit||!showForm||aiBusy)return false;if(!validDraft()){reportAI(t.aiInvalid,true);return false}reviewed=true;notice.textContent=t.aiConfirmNotice;reportAI('');redraw();return true});
   cancel.addEventListener('click',()=>{resetDraft();reportAI('')});
   confirm.addEventListener('click',async()=>{if(!openedEdit||!showForm||!reviewed||aiBusy||!validDraft())return false;const p=Number(port.value),secret=token.value,stamp=localEpoch;token.value='';reviewed=false;aiBusy=true;redraw();let ok=false;try{const r=await opts.onEnableExternal({wallpaperToken:secret,port:p},true);ok=r===true||r?.ok===true;if(stamp!==localEpoch&&ok){await opts.onDisableExternal();ok=false}}catch{}finally{aiBusy=false}if(stamp!==localEpoch){connected=false;redraw();return false}connected=ok;resetDraft();reportAI(ok?t.aiConnected:t.aiFailed,!ok);return ok});
   stop.addEventListener('click',async()=>{if(aiBusy||!connected)return false;aiBusy=true;redraw();let ok=false;try{const r=await opts.onDisableExternal();ok=r===true||r?.ok===true}catch{}finally{aiBusy=false}if(ok)connected=false;resetDraft();reportAI(ok?t.aiDisabled:t.aiFailed,!ok);return ok});
   disposeExternal=()=>{resetDraft();if(connected){try{Promise.resolve(opts.onDisableExternal()).catch(()=>{})}catch{}}connected=false};redraw();
  }
  function openEdit(v=true){openedEdit=!!v;body.hidden=!openedEdit;toggle.setAttribute('aria-expanded',String(openedEdit));if(openedEdit){load();refreshExternal()}else{clearExternalDraft();invalidate()}}
  toggle.addEventListener('click',()=>openEdit(!openedEdit));check.addEventListener('click',previewBuild);submit.addEventListener('click',submitBuild);editor={open:openEdit,preview:previewBuild,submit:submitBuild,dispose:disposeExternal,get opened(){return openedEdit},get draft(){return draft()}};
 }
 wrap.append(panel,pet);root.appendChild(wrap);(opts.mount||doc.body).appendChild(host);
 const valid=s=>({speed:SPEEDS.includes(s?.speed)?s.speed:[.25,.5].includes(s?.speed)?1:state.speed,paused:typeof s?.paused==='boolean'?s.paused:state.paused,eventMode:MODES.includes(s?.eventMode)?s.eventMode:state.eventMode});
 function updateControls(){for(const [v,q] of speedButtons)q.setAttribute('aria-pressed',String(v===state.speed));for(const [v,q] of eventButtons)q.setAttribute('aria-pressed',String(v===state.eventMode));pause.setAttribute('aria-pressed',String(state.paused));pause.textContent=state.paused?t.resume:t.pause}
 function markError(){errorUntil=Date.now()+1800;hint.textContent=t.reject;hint.hidden=false;hint.classList.add('error')}
 function applyResult(result,before){if(result===false){state=before;markError()}else if(result&&typeof result==='object')state=valid(result);commandPending=false;updateControls()}
 function command(delta){
  if(commandPending||typeof opts.onCommand!=='function')return false;
  const before={...state};state=valid({...state,...delta});seq++;updateControls();try{const result=opts.onCommand({...state,seq});if(result&&typeof result.then==='function'){commandPending=true;result.then(r=>applyResult(r,before)).catch(()=>applyResult(false,before))}else applyResult(result,before);return true}catch{applyResult(false,before);return false}
 }
 const number=v=>finite(v)?v.toLocaleString(lang,{maximumFractionDigits:1}):'—',count=v=>finite(v)?Math.floor(v).toLocaleString(lang):'—',pair=(a,b)=>number(a)+' / '+number(b);
 function meter(k,a,b,danger=false){const m=values[k],count=finite(a)&&finite(b)&&b>0?Math.max(0,Math.min(8,Math.round(a/b*8))):0;m.meter.toggleAttribute('data-danger',danger);m.cells.forEach((c,i)=>c.toggleAttribute('data-active',i<count))}
 function updateMetrics(s){values.fuel.value.textContent=pair(s.fuel,s.fuelCapacity);values.power.value.textContent=pair(s.generation,s.load);values.buffer.value.textContent=number(s.bufferCapacity);values.cargo.value.textContent=number(s.cargoDelivered)+' / '+count(s.kitsUsed);values.progress.value.textContent=count(s.installed)+(finite(s.cap)?' / '+count(s.cap):'');const k=s.status;values.fault.value.textContent=k?t[k+'State']||'—':'—';values.fault.item.toggleAttribute('data-fault',k!==null&&k!=='normal');values.fault.item.toggleAttribute('data-ok',k==='normal');meter('fuel',s.fuel,s.fuelCapacity,finite(s.fuelCapacity)&&s.fuelCapacity>0&&s.fuel/s.fuelCapacity<.25);meter('power',s.load,s.generation,finite(s.load)&&finite(s.generation)&&s.load>s.generation);meter('progress',s.installed,s.cap)}
 function refresh(){
  if(destroyed)return;let raw;try{raw=opts.getStats()||{}}catch{raw={}}
  const s=normalize(raw);if(last&&((finite(s.installed)&&finite(last.installed)&&s.installed>last.installed)||(finite(s.upgrade)&&finite(last.upgrade)&&s.upgrade>last.upgrade)))celebrateUntil=Date.now()+1800;
  last=s;motion=s.status&&s.status!=='normal'?'repair':Date.now()<celebrateUntil?'celebrate':'idle';
  try{if(typeof opts.getControls==='function'&&!commandPending)state=valid(opts.getControls())}catch{}
  if(opened){updateMetrics(s);updateControls();if(Date.now()>=errorUntil){hint.classList.remove('error');hint.hidden=!(s.status===null&&!finite(s.installed));hint.textContent=hint.hidden?'':t.unavailable}}
  return s
 }
 function setOpen(v){if(destroyed)return;opened=!!v;panel.hidden=!opened;pet.setAttribute('aria-expanded',String(opened));if(opened){refresh();panel.focus({preventScroll:true})}else{editor?.open(false);pet.focus({preventScroll:true})}}
 pet.addEventListener('click',()=>setOpen(!opened));
 const keydown=e=>{if(e.key==='Escape'&&opened){e.preventDefault();setOpen(false)}};doc.addEventListener('keydown',keydown);root.addEventListener('keydown',e=>{if(e.key===' '||e.code==='Space'||e.key==='ArrowLeft'||e.key==='ArrowRight')e.stopPropagation()});
 let tick=0;const loop=()=>{if(destroyed)return;tick++;if(!doc.hidden){if(opened||tick%4===0)refresh();sprite(canvas,motion,frame++%48)}timer=global.setTimeout(loop,200)};
 refresh();sprite(canvas,motion,0);timer=global.setTimeout(loop,200);
 const api={enabled:true,host,editor,openPanel:()=>setOpen(true),closePanel:()=>setOpen(false),refresh,command,get opened(){return opened},get controls(){return {...state}},destroy(){if(destroyed)return;destroyed=true;if(timer!==null)global.clearTimeout(timer);doc.removeEventListener('keydown',keydown);editor?.dispose();host.remove()}};
 return api;
}
global.OrbitWebPet={open,sprite,normalize};
})(typeof window!=='undefined'?window:globalThis);