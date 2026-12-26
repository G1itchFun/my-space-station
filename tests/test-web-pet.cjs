require('fs').mkdirSync(require('path').join(__dirname,'artifacts'),{recursive:true});
const sourcePath=require('./source-path.cjs');
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{createCanvas}=require('@napi-rs/canvas');
const code=fs.readFileSync(sourcePath('web-pet.js'),'utf8');global.window=global;eval(code);
const W=28,H=34,motions=['idle','walk','celebrate','repair'];let rendered=0;
for(const motion of motions)for(let f=0;f<24;f++){
 const a=createCanvas(W,H),b=createCanvas(W,H);OrbitWebPet.sprite(a,motion,f,1);OrbitWebPet.sprite(b,motion,f,-1);
 const x=a.getContext('2d').getImageData(0,0,W,H).data,y=b.getContext('2d').getImageData(0,0,W,H).data;
 let pixels=0;for(let j=0;j<H;j++)for(let i=0;i<W;i++){const p=(j*W+i)*4,q=(j*W+W-1-i)*4;if(x[p+3])pixels++;for(let k=0;k<4;k++)assert.equal(x[p+k],y[q+k]);}
 assert.ok(pixels>180&&pixels<W*H);rendered+=2;
}
const preview=createCanvas(600,460),pc=preview.getContext('2d');pc.fillStyle='#111c29';pc.fillRect(0,0,600,460);pc.imageSmoothingEnabled=false;
pc.fillStyle='#e7eef1';pc.font='bold 18px sans-serif';pc.fillText('ORBIT PET — actual procedural sprite states',20,28);
for(let j=0;j<4;j++){pc.fillStyle='#9fb7c4';pc.font='13px sans-serif';pc.fillText(motions[j].toUpperCase(),12,66+j*96);for(let k=0;k<4;k++){const c=createCanvas(W,H);OrbitWebPet.sprite(c,motions[j],k,1);pc.drawImage(c,128+k*114,47+j*96,W*2.35,H*2.35)}}
fs.writeFileSync(path.join(__dirname,'artifacts','web-pet-v111-sprites.png'),preview.toBuffer('image/png'));
class Elem{
 constructor(tag){this.tagName=tag;this.children=[];this.style={};this.attrs=new Map();this.listeners={};this.className='';this.hidden=false;this.textContent='';this.parent=null;this.classList={add(){},remove(){}};if(tag==='canvas'){this.canvas=createCanvas(W,H);this.getContext=type=>this.canvas.getContext(type)}}
 appendChild(e){e.parent=this;this.children.push(e);return e}append(...a){for(const e of a)this.appendChild(e)}attachShadow(){this.shadowRoot=new Elem('shadow');this.shadowRoot.parent=this;return this.shadowRoot}
 setAttribute(k,v){this.attrs.set(k,String(v))}toggleAttribute(k,v){if(v)this.attrs.set(k,'');else this.attrs.delete(k)}
 addEventListener(k,f){this.listeners[k]=f}focus(){}remove(){if(this.parent)this.parent.children=this.parent.children.filter(e=>e!==this)}
}
const body=new Elem('body'),doc={body,documentElement:{lang:'zh-CN'},hidden:false,createElement:t=>new Elem(t),addEventListener(){},removeEventListener(){}};
global.document=doc;global.setTimeout=()=>1;global.clearTimeout=()=>{};global.ORBIT_DEMO_DEFAULT=false;let requests=0;global.fetch=()=>{requests++;throw Error('network forbidden')};
assert.equal(OrbitWebPet.open({getStats:()=>({})}).enabled,false);assert.equal(body.children.length,0);
let stats={fuel:10,fuelCapacity:12,generation:24,load:3.5,bufferCapacity:18,cargoDelivered:32,kitsUsed:6,installed:29,cap:125,status:'normal'},controls={speed:1,paused:false,eventMode:'normal'},commands=[];
const app=OrbitWebPet.open({enabled:true,getStats:()=>stats,getControls:()=>controls,onCommand:c=>{commands.push(c);controls={speed:c.speed,paused:c.paused,eventMode:c.eventMode};return true}});
assert.equal(body.children.length,1);assert.equal(app.opened,false);app.openPanel();assert.equal(app.opened,true);
function values(e,out=[]){if(e.className==='value')out.push(e.textContent);for(const child of e.children)values(child,out);return out}
assert.deepEqual(values(app.host.shadowRoot),['10 / 12','24 / 3.5','18','32 / 6','29 / 125','正常']);stats={...stats,installed:30,status:'fault',fuel:8};app.refresh();assert.deepEqual(values(app.host.shadowRoot),['8 / 12','24 / 3.5','18','32 / 6','30 / 125','小故障检修']);
app.command({speed:2});app.command({paused:true});app.command({eventMode:'off'});assert.equal(commands.length,3);assert.deepEqual(app.controls,{speed:2,paused:true,eventMode:'off'});assert.deepEqual(controls,app.controls);
const raw=OrbitWebPet.normalize({resource:{fuel:5,capacity:10,generation:20,load:3,buffer:8,cargoDelivered:9,upgrades:{generation:2,load:1,buffer:4,fuelCapacity:3,kits:5}},installed:7,event:{active:true,kind:'impact',phase:'replace'}});
assert.deepEqual(raw,{fuel:5,fuelCapacity:13,generation:22,load:4,bufferCapacity:12,cargoDelivered:9,kitsUsed:5,installed:7,cap:undefined,status:'replace',upgrade:undefined});
app.closePanel();assert.equal(app.opened,false);app.destroy();assert.equal(body.children.length,0);assert.equal(requests,0);
console.log('PASS',rendered,'actual Canvas pixel sprite states, exact mirror symmetry, telemetry, command callback controls, disabled formal mode, close/destroy, no network.');
